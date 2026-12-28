import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { browserAssets } from './local-browser-assets.mjs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../src/', import.meta.url));
async function bundle(contents) {
  const result = await build({
    stdin: { contents, resolveDir: root }, bundle: true, format: 'esm',
    write: false, metafile: true, define: { SERVER_REV: '"server-only-change"' },
  });
  return { inputs: Object.keys(result.metafile.inputs), api: await import(
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')) };
}
const { inputs, api: { worker, BUILD_ID, BROWSER_FILES } } = await bundle(
  'export {default as worker} from "./index"; export {BUILD_ID} from "./build";export {BROWSER_FILES} from "../browser-hash.generated"');
assert(!inputs.some(path => /\/(public|guide)\.ts$|(-bundle|nip46-bunker)\.js$/.test(path)));
const { api: original } = await bundle('export * from "./public"; export * from "./guide"');
assert.equal(BUILD_ID, original.BUILD_ID);
const request = (path, method = 'GET') => worker.fetch(new Request('https://local.invalid' + path,
  { method, headers: { Range: 'bytes=0-10' } }), { ASSETS: browserAssets });
let previous;
for (const path of ['/', '/index.html']) {
  const r = await request(path);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const nonce = r.headers.get('content-security-policy-report-only').match(/nonce-([^']+)/)[1];
  assert.notEqual(nonce, previous);
  previous = nonce;
  const html = await r.text();
  assert(html.includes(BUILD_ID));
  assert(!/__BUILD__|__GOOGLE_(CLIENT_ID|PICKER_KEY)__/.test(html));
  assert.equal(html.split('<script nonce="' + nonce + '"').length, original.PAGE.split('<script').length);
}
assert.equal(await (await browserAssets.fetch('https://local.invalid/nomad-browser/' + BROWSER_FILES.page)).text(), original.PAGE);
for (const [path, file] of Object.entries({
  '/guide': null, '/wiki': null, '/nip46-bunker.js': '../../nostr-auth/nip46-bunker.js',
  '/nostr.js': '../src/nostr-bundle.js', '/vault.js': '../src/vault-bundle.js', '/qrcode.js': '../src/qrcode-bundle.js',
})) {
  const r = await request(path);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), file ? await readFile(new URL(file, import.meta.url), 'utf8') : original.GUIDE_PAGE);
  const head = await request(path, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
  assert.equal(head.headers.get('content-type'), r.headers.get('content-type'));
}
assert.equal((await request('/nomad-browser/' + BROWSER_FILES.page)).status, 404);
console.log('PASS browser separation, page hash, nonce, guide and script responses');
for (const path of ['/', '/index.html', '/guide', '/wiki', '/nostr.js', '/vault.js', '/nip46-bunker.js', '/qrcode.js']) {
  const methods = [];
  const response = await worker.fetch(new Request('https://local.invalid' + path, { method: 'HEAD' }), {
    ASSETS: { fetch(url, init) { methods.push(init.method); return browserAssets.fetch(url, init); } },
  });
  assert.deepEqual(methods, ['HEAD']);
  assert.equal(response.status, 200);
  assert.equal(response.body, null);
}
const log = console.error;
try {
  console.error = () => {};
  for (const template of [original.PAGE.slice(0, -1), original.PAGE.replace('__BUILD__', '__BROKE__')]) {
    const r = await worker.fetch(new Request('https://local.invalid/'), {
      ASSETS: { fetch: async () => new Response(template) },
    });
    assert.equal(r.status, 500);
    assert(!(await r.text()).includes('<html'));
  }
} finally { console.error = log; }
