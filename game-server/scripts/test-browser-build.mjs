// Isolate failed builds from the checkout and the other test workers.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, readdirSync,
  statSync, rmSync, symlinkSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'nomad-browser-'));
const cwd = join(dir, 'game-server');
const assets = join(cwd, 'public/nomad-browser');
const manifest = join(cwd, 'browser-hash.generated.ts');
const run = () => execFileSync(process.execPath, ['scripts/build-browser.mjs'], {cwd, stdio:'pipe'});
try {
  for (const folder of ['src','scripts','../nostr-auth']) mkdirSync(join(cwd,folder),{recursive:true});
  symlinkSync(join(root,'node_modules'), join(cwd,'node_modules'), 'dir');
  for (const file of ['scripts/build-browser.mjs','src/public.ts','src/guide.ts',
    '../nostr-auth/nip46-bunker.js','src/vault-bundle.js','src/nostr-bundle.js','src/qrcode-bundle.js']) {
    copyFileSync(join(root,file),join(cwd,file));
  }
  run();
  const snapshot = () => [manifest, ...readdirSync(assets).sort().map(f => join(assets,f))].map(f => {
    const st = statSync(f,{bigint:true});
    return [f, st.ino, st.mtimeNs, readFileSync(f)];
  });
  const initial = snapshot();
  run();
  assert.deepEqual(snapshot(), initial);
  const vault = join(cwd,'src/vault-bundle.js'), qr = join(cwd,'src/qrcode-bundle.js');
  appendFileSync(vault,'\n// changed\n');
  writeFileSync(qr,'');
  assert.throws(run,/Empty browser asset qrcode/);
  assert.deepEqual(snapshot(), initial);
  writeFileSync(qr,'// changed too');
  // Block the final asset after the new vault file has been written.
  const blocked = join(assets,'qrcode-'+createHash('sha256').update(readFileSync(qr)).digest('hex')+'.txt');
  mkdirSync(blocked);
  assert.throws(run);
  for (const [path,,, bytes] of initial) assert(readFileSync(path).equals(bytes));
  rmSync(blocked,{recursive:true});
  run();
  assert(!readFileSync(manifest).equals(initial[0][3]));
  assert.equal(readdirSync(assets).length,6);
  for (const [file,ino,time] of initial.slice(1)) {
    if (/\/(vault|qrcode)-/.test(file)) continue;
    const st = statSync(file,{bigint:true});
    assert.equal(st.ino,ino);
    assert.equal(st.mtimeNs,time);
  }
  console.log('PASS validation, interrupted publication, retry and unchanged asset timestamps');
} finally { rmSync(dir,{recursive:true,force:true}); }
