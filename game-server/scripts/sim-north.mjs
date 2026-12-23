// THE NORTH COUNTRY, RUN FORWARD. The north's twin of sim-wood.mjs: not a test, a
// reading. Runs the real ZoneDO and its real beat on a private copy of the local D1, with
// no players and a false clock, and prints the north's animals at intervals. See
// living-regions.md at the repo root.
//   node --no-warnings scripts/sim-north.mjs new|old|measure [hours]
// new = as written, old = the north's living rules switched off, measure = only the ground
// each line has (homes, and for a hunter the homes with prey in reach), no beats run.
import { createRequire } from 'node:module';
import { readFile, mkdtemp, readdir, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
const [,, scenario = 'new', hoursArg = '48'] = process.argv;
const HOURS = Number(hoursArg), root = new URL('..', import.meta.url).pathname;
const req = createRequire(join(root, 'package.json')); const { build } = req('esbuild'); const { DatabaseSync } = req('node:sqlite');
const dir = await mkdtemp(join(tmpdir(), 'nomad-sim-')); const out = join(dir, 'b.mjs');
await build({ stdin: { contents: "export {ZoneDO} from './zone'; export * as zd from './zone-data'; export * as md from './mountain-ground'; export * as groups from './groups'; export * as ai from './ai'; export * as nl from './north-life'; export * as wl from './works-life';", resolveDir: join(root, 'src'), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent', external: ['cloudflare:*'],
  plugins: [{ name: 'text', setup(b) { b.onLoad({ filter: /(?:nip46-bunker|(?:vault|nostr|qrcode)-bundle)\.js$/ }, async (a) => ({ contents: await readFile(a.path, 'utf8'), loader: 'text' })); } }] });
const { ZoneDO, zd, md, groups, ai, nl, wl } = await import(pathToFileURL(out));
const RD = Date; let NOW = RD.UTC(2026, 11, 23, 17);
globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } };
const log = console.log; console.log = () => {}; console.warn = () => {};
const d1 = process.env.NOMAD_SIM_DB_DIR || join(root, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
const dbName = (await readdir(d1)).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
for (const f of (await readdir(d1)).filter((f) => f.startsWith(dbName))) await copyFile(join(d1, f), join(dir, f));
const sq = new DatabaseSync(join(dir, dbName));
const stmt = (s, args = []) => ({ bind: (...a) => stmt(s, a), all: async () => ({ results: sq.prepare(s).all(...args) }), first: async () => sq.prepare(s).get(...args) ?? null, run: async () => ({ meta: {} }) });
const db = { prepare: (s) => stmt(s), batch: async () => [] };
const kv = new Map();
const storage = { list: async () => new Map(), get: async (k) => kv.get(k), put: async (k, v) => { kv.set(k, v); }, delete: async (k) => kv.delete(k), setAlarm: async () => {}, getAlarm: async () => null, deleteAlarm: async () => {}, transactionSync: (f) => f(), sql: { exec: () => ({ toArray: () => [], one: () => null, [Symbol.iterator]: function* () {} }) } };
const state = { storage, getWebSockets: () => [], blockConcurrencyWhile: (f) => f(), setWebSocketAutoResponse() {}, abort() {}, acceptWebSocket() {} };
const z = new ZoneDO(state, { DB: db });
z.persist = async () => {}; z.ensureAlarm = async () => {};
const ROAMERS = [...nl.NORTH_ROAMERS]; // counted either way: old clears the list itself
if (scenario === 'old') { nl.NORTH_ROAMERS.clear(); nl.NORTH_GROUPS.clear(); }
await z.init('door');
const W = z.world, NORTH = 'north';
const lineOf = (c) => z.variantBase.get(c.templateId) ?? c.templateId;
const rows = {}; for (const s of W.mobSpawns) if (z.regionOf(s.room_id) === NORTH) { const k = z.variantBase.get(s.template_id) ?? s.template_id; rows[k] = (rows[k] ?? 0) + 1; }
const LINES = [...new Set([...ROAMERS, ...Object.keys(wl.WORKS_FORAGE), 'badger', 'cave-bat', 'cave-spider', 'grey-heron'])].filter((l) => rows[l]);
const eatsOf = (l) => new Set([...(zd.PREYS_ON.get(l) ?? []), ...(zd.PACK_PREY.get(l)?.keys() ?? [])]);
const done = async (code = 0) => { sq.close(); await rm(dir, { recursive: true, force: true }); process.exit(code); };

if (scenario === 'measure') {
  for (const line of nl.NORTH_ROAMERS) {
    const homes = ai.livingHomes(z, line, NORTH), eats = eatsOf(line);
    const prey = new Set([...z.creatures.values()].filter((c) => eats.has(c.templateId) && z.regionOf(c.roomId) === NORTH).map((c) => c.roomId));
    const fed = homes.filter((h) => [...z.nearby(h, zd.TERRITORY_RADIUS).keys()].some((r) => prey.has(r))).length;
    const graze = homes.filter((h) => [...z.nearby(h, zd.ROUND_RANGE).keys()].some((r) => ai.forageGround(z, line, r))).length;
    const own = W.mobSpawns.filter((s) => s.template_id === line && z.regionOf(s.room_id) === NORTH);
    log(`  ${line}: ${homes.length} homes for ${own.length} rows (${own.filter((s) => md.settlesOn(line, s.room_id)).length} already on its ground)`
      + (eats.size ? `, ${fed} with prey within 3 rooms` : `, ${graze} with food in reach`));
  }
  await done();
}

const ev = { errors: 0 }, deaths = {}, moved = {}, homes = new Map(), hungry = {}, seen = {}, took = {};
const fell = z.creatures.delete.bind(z.creatures);
z.creatures.delete = (id) => {
  const c = z.creatures.get(id);
  if (c && z.regionOf(c.home ?? c.roomId) === NORTH) { const l = lineOf(c), d = (deaths[l] ??= { starved: 0, other: 0 }); if (c.fullSince !== undefined && NOW - c.fullSince >= zd.STARVE_DEATH_MS) d.starved++; else d.other++; }
  return fell(id);
};
const watch = () => {
  for (const c of z.creatures.values()) {
    if (z.regionOf(c.home ?? c.roomId) !== NORTH) continue;
    const l = lineOf(c), was = homes.get(c.id);
    if (was && was !== c.home) moved[l] = (moved[l] ?? 0) + 1;
    homes.set(c.id, c.home);
    seen[l] = (seen[l] ?? 0) + 1; if (c.hunger >= zd.HUNGRY_AT) hungry[l] = (hungry[l] ?? 0) + 1;
    if (c.holding) { const p = z.creatures.get(c.holding); if (p) { const k = `${l} takes ${lineOf(p)}`; (took[k] ??= new Set()).add(p.id); } }
  }
};
const snap = (h) => {
  const n = {}, rooms = {}, lost = {};
  for (const c of z.creatures.values()) { if (z.regionOf(c.home ?? c.roomId) !== NORTH) continue; const l = lineOf(c); n[l] = (n[l] ?? 0) + 1; (rooms[l] ??= new Set()).add(c.roomId); if (z.regionOf(c.roomId) !== NORTH) lost[l] = (lost[l] ?? 0) + 1; }
  log(`\n[${scenario}] hour ${h}  errors=${ev.errors}`);
  log('  ' + LINES.map((l) => `${l} ${n[l] ?? 0}/${rows[l]} (${rooms[l]?.size ?? 0} rooms${lost[l] ? `, ${lost[l]} out of the north` : ''})`).join(' | '));
  const gs = {}; for (const g of Object.values(z.groups.packs)) if (groups.groupRegion(g) === NORTH) gs[g.line] = (gs[g.line] ?? 0) + 1;
  log('  groups: ' + (Object.entries(gs).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'));
};
const STEP = zd.SLOW_ECOLOGY_MS, steps = HOURS * 3600_000 / STEP, each = Math.round(3600_000 / STEP); let tk = 0, worst = 0; const t0 = RD.now();
snap(0);
for (let i = 1; i <= steps; i++) {
  NOW += STEP; const a = performance.now();
  try { await z.tick(); } catch (e) { ev.errors++; if (ev.errors < 4) log('ERROR', e?.stack?.slice(0, 500)); }
  const d = performance.now() - a; tk += d; if (d > worst) worst = d;
  if (i % 10 === 0) watch();
  if (i % (each * HOURS / 4) === 0) snap(i / each);
}
log(`\n[${scenario}] ran ${steps} beats; avg beat ${(tk / steps).toFixed(1)}ms worst ${worst.toFixed(0)}ms; wall ${((RD.now() - t0) / 1000).toFixed(0)}s`);
log('line: hungry share of the time | starved | died otherwise | homes changed');
for (const l of LINES) log(`  ${l}: ${Math.round(100 * (hungry[l] ?? 0) / (seen[l] || 1))}% | ${deaths[l]?.starved ?? 0} | ${deaths[l]?.other ?? 0} | ${moved[l] ?? 0}`);
log('caught (holds seen): ' + Object.entries(took).sort((a, b) => b[1].size - a[1].size).map(([k, v]) => `${k} ${v.size}`).join(', '));
await done();
