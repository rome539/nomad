// Wrangler runs this before bundling. Only the page hash belongs in the isolate.
// Keep public.ts and guide.ts as the single sources used by the preview and tests.
import { readFileSync, mkdirSync, writeFileSync, renameSync, rmSync, readdirSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { transformSync } from 'esbuild';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
function template(file) {
  const source = readFileSync(new URL(file, root), 'utf8');
  const module = { exports: {} };
  runInNewContext(transformSync(source, { loader: 'ts', format: 'cjs' }).code, { module });
  return module.exports;
}
const { PAGE, BUILD_ID } = template('src/public.ts');
const { GUIDE_PAGE } = template('src/guide.ts');
const files = {
  page: PAGE, guide: GUIDE_PAGE,
  bunker: readFileSync(new URL('../nostr-auth/nip46-bunker.js', root)),
  vault: readFileSync(new URL('src/vault-bundle.js', root)),
  nostr: readFileSync(new URL('src/nostr-bundle.js', root)),
  qrcode: readFileSync(new URL('src/qrcode-bundle.js', root)),
};
const assets = new URL('public/nomad-browser/', root);
// Validate the entire batch before publishing anything. An asset's URL is
// immutable. One atomic manifest rename switches the Worker to the new set.
const paths = {};
for (const [name, data] of Object.entries(files)) {
  if (!data?.length) throw Error('Empty browser asset ' + name);
  const digest = createHash('sha256').update(data).digest('hex');
  paths[name] = name + '-' + digest + '.txt';
}
for (const token of ['__BUILD__', '__GOOGLE_CLIENT_ID__', '__GOOGLE_PICKER_KEY__']) {
  if (PAGE.split(token).length !== 2) throw Error('Invalid page placeholder ' + token);
}
if (!PAGE.startsWith('<!doctype html>') || !PAGE.trimEnd().endsWith('</html>') ||
    !PAGE.includes('<script type="module">')) throw Error('Incomplete page template');

function publish(url, data) {
  try {
    if (readFileSync(url).equals(Buffer.from(data))) return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  // Temporary files stay outside the public directory.
  const tmp = new URL('.browser-' + randomUUID() + '.tmp', root);
  try {
    writeFileSync(tmp, data, { flag: 'wx' });
    renameSync(tmp, url);
  } finally {
    rmSync(tmp, { force: true });
  }
}
mkdirSync(assets, { recursive: true });
const previous = readdirSync(assets);
for (const [name, file] of Object.entries(paths)) publish(new URL(file, assets), files[name]);
publish(new URL('browser-hash.generated.ts', root),
  'export const PAGE_HASH = ' + parseInt(BUILD_ID, 36) + ';\n' +
  'export const BROWSER_FILES = ' + JSON.stringify(paths) + ' as const;\n');

// Only retire generated files after all replacements are available.
const current = new Set(Object.values(paths));
for (const file of previous) {
  if (!current.has(file) && /^(page|guide|bunker|vault|nostr|qrcode)(-[a-f0-9]{64})?\.txt$/.test(file)) {
    rmSync(new URL(file, assets), { force: true });
  }
}
