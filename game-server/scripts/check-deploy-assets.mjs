// Artwork is intentionally Git-ignored but MUST be present in a release.
// Keep this manifest when packaging from Git; never infer completeness from
// the files that happen to be in the release directory.
import { readFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ? resolve(process.argv[2]) : resolve(here, '../public');
const required = JSON.parse(readFileSync(resolve(here, 'deploy-artwork.json'), 'utf8'));
// THE EFFECTS INDEX NAMES ITS OWN FILES (2026-12-05 audit): every plate it lists
// needs its depth map and its picture in the release, listed here or not, so a
// plate added to the index can never ship without them.
try {
  const fx = JSON.parse(readFileSync(resolve(root, 'room-fx/fx.json'), 'utf8'));
  const have = new Set(required);
  for (const k of Object.keys(fx)) for (const f of ['room-fx/' + k + '.png', 'room-bg/' + k + '.webp']) if (!have.has(f)) { have.add(f); required.push(f); }
} catch { /* fx.json is itself in the manifest: its absence is reported below */ }
const missing = required.filter(name => {
  try { const s = statSync(resolve(root, name)); return !s.isFile() || !s.size; }
  catch { return true; }
});
if (missing.length) {
  console.error(`DEPLOY BLOCKED: ${missing.length}/${required.length} required artwork files missing or empty.`);
  console.error(missing.slice(0, 12).join('\n'));
  console.error('Restore the ignored artwork folders from the working copy before deploying.');
  process.exitCode = 1;
} else console.log(`Artwork check passed: ${required.length} required files present.`);
