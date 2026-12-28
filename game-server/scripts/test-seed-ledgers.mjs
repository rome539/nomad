// THE SEED LEDGERS ACROSS A ROLLBACK (2026-12-01).
//
//   node scripts/test-seed-ledgers.mjs
//
// b057046 moved placedSpawns and seededDens out of b:meta into their own row,
// b:seeded. The build before it (8b7e5d4) does not know that row: its loader
// holds it as a stray and its first save deletes it, and with no ledger it lays
// every ground spawn not on its floor again and fills every den whose creature
// is dead. This runs the REAL storage and world code of both builds - the old
// one straight out of git - on one SQLite sim_kv and a private copy of the local
// world database, and checks:
//   1. the bug, reproduced: an unprepared downgrade re-lays taken loot and
//      refills empty dens, and deletes both rows;
//   2. the fix: the current build run with SIM_LEDGERS_IN_META=1 folds the
//      ledgers into b:meta and deletes both rows in one save, after which the old
//      build lays and fills nothing again;
//   3. the re-upgrade: the current build reads the ledgers back out of b:meta,
//      splits them into two rows, lays a genuinely new floor spawn and fills a
//      genuinely new den exactly once, and keeps b:meta small;
//   4. unchanged ledgers are not rewritten outside a full flush;
//   5. a missing, malformed or conflicting ledger never reads as a fresh world.
import { createRequire } from 'node:module';
import { readFile, mkdtemp, readdir, copyFile, rm } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const OLD = '8b7e5d488f6aac7a773d0d03635dfc4fd78370d5';
// The rollback window's two edges (RUNBOOK.md): d2d5b84 split the floor into a row
// per region and is the oldest build the fold makes safe; f8e4ac2, the build before
// it, reads only the one-row b:ground and sweeps the region rows as strays.
const FLOOR_SPLIT = 'd2d5b84', BEFORE_FLOOR_SPLIT = 'f8e4ac2';
const root = new URL('..', import.meta.url).pathname;
const req = createRequire(join(root, 'package.json'));
const { build } = req('esbuild');
const { DatabaseSync } = req('node:sqlite');
let fail = 0;
const say = console.log;
const t = (name, ok, why = '') => { say((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : '   ' + why)); if (!ok) fail++; };

const dir = await mkdtemp(join(tmpdir(), 'nomad-ledgers-'));
const quiet = { log: console.log, warn: console.warn };
const warnings = [];
try {
  // ---- the two builds ----------------------------------------------------
  execSync(`git -C ${JSON.stringify(root)} archive ${OLD} src | tar -x -C ${JSON.stringify(dir)}`);
  const bundle = async (srcDir, out) => build({
    stdin: { contents: "export {ZoneDO} from './zone'; export * as simstore from './simstore';", resolveDir: srcDir, loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent', external: ['cloudflare:*'],
    nodePaths: [join(root, 'node_modules')],
    plugins: [{ name: 'text', setup(b) { b.onLoad({ filter: /(?:nip46-bunker|(?:vault|nostr|qrcode)-bundle)\.js$/ }, async (a) => ({ contents: await readFile(a.path, 'utf8'), loader: 'text' })); } }],
  });
  await bundle(join(dir, 'src'), join(dir, 'old.mjs'));
  for (const [rev, name] of [[FLOOR_SPLIT, 'edge'], [BEFORE_FLOOR_SPLIT, 'past']]) {
    const d = join(dir, name);
    execSync(`mkdir -p ${JSON.stringify(d)} && git -C ${JSON.stringify(root)} archive ${rev} src | tar -x -C ${JSON.stringify(d)}`);
    await bundle(join(d, 'src'), join(dir, name + '.mjs'));
  }
  await bundle(join(root, 'src'), join(dir, 'new.mjs'));
  let fresh = 0; // a fresh module instance per load, so no world is cached across loads
  const load = async (which) => import(pathToFileURL(join(dir, which + '.mjs')).href + '?n=' + (fresh++));

  // ---- the clock, the world database, the sim storage ----------------------
  const RD = Date; let NOW = RD.UTC(2026, 11, 1, 15);
  globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } };
  const logs = [];
  console.log = (...a) => logs.push(a.join(' '));
  console.warn = (...a) => warnings.push(a.join(' '));
  const d1 = process.env.NOMAD_SIM_DB_DIR || join(root, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
  const dbName = (await readdir(d1)).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  for (const f of (await readdir(d1)).filter((f) => f.startsWith(dbName))) await copyFile(join(d1, f), join(dir, f));
  const world = new DatabaseSync(join(dir, dbName));
  // This scratch copy can predate the gate receipt required at wake.
  world.exec(await readFile(join(root, 'migrations', '435_gate_transfers.sql'), 'utf8'));
  const stmt = (s, args = []) => ({ bind: (...a) => stmt(s, a), all: async () => ({ results: world.prepare(s).all(...args) }), first: async () => world.prepare(s).get(...args) ?? null, run: async () => ({ meta: {} }) });
  const DB = { prepare: (s) => stmt(s), batch: async () => [] };

  const simFile = join(dir, 'sim.sqlite');
  const simDb = new DatabaseSync(simFile);
  const writes = []; // every key written to sim_kv, in order
  const kv = new Map();
  const storage = {
    sql: {
      exec(q, ...args) {
        const st = simDb.prepare(q);
        const rows = /^\s*SELECT/i.test(q) ? st.all(...args) : (st.run(...args), []);
        if (/^\s*INSERT INTO sim_kv/i.test(q)) writes.push(args[0]);
        return { toArray: () => rows, one: () => rows[0] ?? null, [Symbol.iterator]: () => rows[Symbol.iterator]() };
      },
    },
    transactionSync(f) { simDb.exec('BEGIN'); try { const r = f(); simDb.exec('COMMIT'); return r; } catch (e) { simDb.exec('ROLLBACK'); throw e; } },
    get: async (k) => kv.get(k), put: async (k, v) => { kv.set(k, v); }, delete: async (k) => kv.delete(k), list: async () => new Map(),
    setAlarm: async () => {}, getAlarm: async () => null, deleteAlarm: async () => {},
    blockConcurrencyWhile: (f) => f(),
  };
  const rows = () => new Map(simDb.prepare('SELECT k, v FROM sim_kv').all().map((r) => [r.k, r.v]));
  const snapshot = () => [...rows()];
  const restore = (snap) => { simDb.exec('DELETE FROM sim_kv'); for (const [k, v] of snap) simDb.prepare('INSERT INTO sim_kv (k, v) VALUES (?, ?)').run(k, v); };

  // One build waking on the storage, as a deploy does: load, then its first save.
  const wake = async (which, env = {}) => {
    const { ZoneDO } = await load(which);
    const state = { storage, getWebSockets: () => [], blockConcurrencyWhile: (f) => f(), setWebSocketAutoResponse() {}, abort() {}, acceptWebSocket() {} };
    const z = new ZoneDO(state, { DB, ...env });
    z.ensureAlarm = async () => {};
    await z.init('door');
    NOW += 1000;
    await z.persist();
    return z;
  };
  const onFloor = (z, item, room) => (z.ground.get(room) ?? []).filter((i) => i === item).length;
  const meta = () => JSON.parse(rows().get('b:meta'));

  const keys = ['b:placedSpawns','b:seededDens'];
  const split = () => keys.every(k => rows().has(k)) && !rows().has('b:seeded');
  const foldedSeeds = () => keys.every(k => !rows().has(k)) && !rows().has('b:seeded');
  const lists = () => ({placedSpawns: JSON.parse(rows().get(keys[0])), seededDens: JSON.parse(rows().get(keys[1]))});

  // ---- 0. a world on the current build, played a while -----------------------
  const z0 = await wake('new');
  const W = z0.world;
  const fixed = W.groundSpawns.filter((g) => !g.regrows && onFloor(z0, g.item_id, g.room_id) === 1);
  const G1 = fixed[0], G2 = fixed[1];   // G1 is taken, G2 stays on its floor
  const dens = W.mobSpawns.filter((s) => z0.creatures.has(s.id) && !W.mobTemplates.get(s.template_id)?.is_boss);
  const D1 = dens[0], D2 = dens[1];     // D1's creature is killed, D2's lives
  z0.ground.set(G1.room_id, (z0.ground.get(G1.room_id) ?? []).filter((i) => i !== G1.item_id));
  z0.creatures.delete(D1.id);
  NOW += 60_000;
  await z0.persist();
  t('first light records every den it seeded', lists().seededDens.length === W.mobSpawns.length);
  t('the current build keeps its ledgers in separate rows', split() && meta().placedSpawns === undefined);
  const played = snapshot();
  const metaSmall = rows().get('b:meta').length, seededSize = keys.map(k => Buffer.byteLength(rows().get(k)));
  t('each spawn row fits below 64 KiB', seededSize.every(n => n < 65536), seededSize.join(', '));

  // ---- 1. the bug: an unprepared downgrade ----------------------------------
  const zOld = await wake('old');
  t('UNPREPARED (the bug): the old build deletes both rows', foldedSeeds());
  t('UNPREPARED (the bug): taken loot is laid again', onFloor(zOld, G1.item_id, G1.room_id) === 1, String(onFloor(zOld, G1.item_id, G1.room_id)));
  t('UNPREPARED (the bug): an empty den is filled at once', zOld.creatures.has(D1.id));

  // ---- 2. the fix: fold the ledgers into b:meta, then downgrade --------------
  restore(played);
  writes.length = 0;
  logs.length = 0;
  await wake('new', { SIM_LEDGERS_IN_META: '1' });
  t('PREPARED: one save folds the ledgers into b:meta', Array.isArray(meta().placedSpawns) && meta().placedSpawns.includes(`${G1.item_id}@${G1.room_id}`) && meta().seededDens.includes(D1.id));
  t('PREPARED: ...and both rows are gone in the same save', foldedSeeds());
  t('PREPARED: ...and the save says so, once', logs.filter((l) => /SEED LEDGERS FOLDED/.test(l)).length === 1, logs.filter((l) => /FOLDED/.test(l)).join(' | '));
  const folded = snapshot();
  // WHY THE ROLLBACK NAMES ITS VERSION: a build from the split era saving after the
  // fold (a bare `wrangler rollback` lands on one) moves the ledgers straight back out.
  await wake('new');
  t('a split-era save after the fold undoes it (so the rollback names its target)', split() && meta().placedSpawns === undefined);
  restore(folded);
  const floorRows = () => [...rows().keys()].filter((k) => k.startsWith('b:ground:'));
  // The oldest safe target: the first build with the floor in region rows.
  const ze = await wake('edge');
  t(`EDGE (${FLOOR_SPLIT}): a folded world keeps its floor`, onFloor(ze, G2.item_id, G2.room_id) === 1 && floorRows().length > 0, `${onFloor(ze, G2.item_id, G2.room_id)} / ${floorRows().length} rows`);
  t(`EDGE (${FLOOR_SPLIT}): ...and lays no taken loot again`, onFloor(ze, G1.item_id, G1.room_id) === 0 && !ze.creatures.has(D1.id));
  // One build older: the fold is not enough, and the runbook rules it out.
  restore(folded);
  const zp = await wake('past');
  t(`PAST THE EDGE (${BEFORE_FLOOR_SPLIT}, ruled out): it wakes to empty floors`, onFloor(zp, G2.item_id, G2.room_id) === 0);
  t(`PAST THE EDGE (${BEFORE_FLOOR_SPLIT}, ruled out): ...and its first save deletes the floor rows`, floorRows().length === 0, floorRows().length + ' rows');
  restore(folded);
  const z2 = await wake('old');
  t('PREPARED: the old build lays no taken loot again', onFloor(z2, G1.item_id, G1.room_id) === 0, String(onFloor(z2, G1.item_id, G1.room_id)));
  t('PREPARED: ...leaves floor loot single', onFloor(z2, G2.item_id, G2.room_id) === 1, String(onFloor(z2, G2.item_id, G2.room_id)));
  t('PREPARED: ...fills no empty den', !z2.creatures.has(D1.id));
  t('PREPARED: ...keeps the living where they are', z2.creatures.has(D2.id) && z2.creatures.get(D2.id).roomId === z0.creatures.get(D2.id).roomId);
  t('PREPARED: ...and its save keeps the ledgers in b:meta', meta().placedSpawns?.includes(`${G1.item_id}@${G1.room_id}`) && meta().seededDens?.includes(D1.id));

  // ---- 3. the re-upgrade, with genuinely new spawns ----------------------------
  const NEW_ROOM = D2.room_id, NEW_ITEM = G2.item_id, NEW_DEN = 'ledger-test-new-den';
  world.prepare('INSERT INTO ground_spawns (item_id, room_id, regrows) VALUES (?, ?, 0)').run(NEW_ITEM, NEW_ROOM);
  world.prepare('INSERT INTO mob_spawns (id, template_id, room_id) VALUES (?, ?, ?)').run(NEW_DEN, D2.template_id, D2.room_id);
  const before = onFloor(z2, NEW_ITEM, NEW_ROOM);
  const z3 = await wake('new');
  t('RE-UPGRADE: the ledgers come back out of b:meta into separate rows', split() && meta().placedSpawns === undefined);
  t('RE-UPGRADE: taken loot stays taken', onFloor(z3, G1.item_id, G1.room_id) === 0);
  t('RE-UPGRADE: the empty den stays on its clock', !z3.creatures.has(D1.id));
  t('RE-UPGRADE: a new floor spawn is laid once', onFloor(z3, NEW_ITEM, NEW_ROOM) === before + 1, `${before} -> ${onFloor(z3, NEW_ITEM, NEW_ROOM)}`);
  t('RE-UPGRADE: a new den is filled once', z3.creatures.has(NEW_DEN));
  const z4 = await wake('new');
  t('RE-UPGRADE: ...and not again on the next wake', onFloor(z4, NEW_ITEM, NEW_ROOM) === before + 1 && z4.creatures.has(NEW_DEN) && z4.creatures.get(NEW_DEN).hp === z3.creatures.get(NEW_DEN).hp);
  t(`b:meta stays small (${Math.round(rows().get('b:meta').length / 1024)}KB with spawn rows ${seededSize.join(" and ")} bytes beside it)`, rows().get('b:meta').length <= metaSmall * 1.2 + 2048, `${rows().get('b:meta').length} vs ${metaSmall}`);

  // ---- 4. unchanged ledgers are not rewritten ---------------------------------
  writes.length = 0;
  for (let i = 0; i < 5; i++) { NOW += 70_000; await z4.persist(); }
  t('five ordinary saves write b:meta and neither spawn row', writes.includes('b:meta') && keys.every(k => !writes.includes(k)), writes.join(','));
  writes.length = 0;
  NOW += 21 * 60_000; await z4.persist();
  t('...and the full flush writes both', keys.every(k => writes.includes(k)), writes.join(','));

  // ---- 5. missing, malformed, conflicting ------------------------------------
  const settled = snapshot();
  const set = (k, v) => simDb.prepare('INSERT INTO sim_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, v);
  const nothingAgain = (z) => onFloor(z, G1.item_id, G1.room_id) === 0 && !z.creatures.has(D1.id) && onFloor(z, NEW_ITEM, NEW_ROOM) === before + 1;

  restore(settled); simDb.prepare("DELETE FROM sim_kv WHERE k IN ('b:placedSpawns','b:seededDens')").run(); warnings.length = 0;
  const zm = await wake('new');
  t('MISSING: no ledger anywhere lays and fills nothing again', nothingAgain(zm));
  t('MISSING: ...and says so', warnings.some((w) => /could not be read/.test(w)), warnings.join(' | '));

  restore(settled); set(keys[0], '{"placedSpawns": [unreadable'); warnings.length = 0;
  let zb = null; try { zb = await wake('new'); } catch (e) { t('MALFORMED: the world still loads', false, e.message); }
  if (zb) {
    t('MALFORMED: the world still loads', true);
    t('MALFORMED: ...lays and fills nothing again', nothingAgain(zb));
    t('MALFORMED: ...says so', warnings.some((w) => /malformed/.test(w)));
    t('MALFORMED: ...and its save writes the row whole again', (() => { try { return Array.isArray(lists().placedSpawns); } catch { return false; } })());
  }

  restore(settled);
  set(keys[1], JSON.stringify([false]));
  warnings.length = 0;
  const damagedDens = await wake('new');
  t('MALFORMED DEN ROW: taken loot and empty dens stay absent', nothingAgain(damagedDens));
  t('MALFORMED DEN ROW: warned and rebuilt', warnings.some(w => /seededDens is malformed/.test(w)) && lists().seededDens.includes(D1.id));
  restore(settled);
  const full = lists();
  const half = (l, keep) => l.filter((_, i) => i % 2 === keep);
  set(keys[0], JSON.stringify(half(full.placedSpawns, 0)));
  set(keys[1], JSON.stringify(half(full.seededDens, 0)));
  set('b:seeded', JSON.stringify({ placedSpawns: half(full.placedSpawns, 1), seededDens: half(full.seededDens, 0) }));
  const m = meta(); m.placedSpawns = half(full.placedSpawns, 0); m.seededDens = half(full.seededDens, 1); set('b:meta', JSON.stringify(m));
  const zc = await wake('new');
  t('CONFLICTING: split, combined and embedded history is unioned', nothingAgain(zc) && zc.placedSpawns.size === full.placedSpawns.length, `${zc.placedSpawns.size} of ${full.placedSpawns.length}`);
  t('CONFLICTING: ...and the save leaves one copy, in separate rows', split() && meta().placedSpawns === undefined && JSON.stringify(lists()) === JSON.stringify(full));
} finally {
  console.log = quiet.log; console.warn = quiet.warn;
  await rm(dir, { recursive: true, force: true });
}
console.log(fail ? `\n${fail} FAILED` : '\nall good');
process.exit(fail ? 1 : 0);
