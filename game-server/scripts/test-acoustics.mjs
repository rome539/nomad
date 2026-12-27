// Fortress acoustics (2026-12-14): the full-moon howl, the bugle, and sound at a
// barred den, run through the production methods on the real world data, with
// captured socket frames and relay lines, a fixed clock and fixed rolls.
import assert from 'node:assert/strict';
import { rawRows } from './d1-raw.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'nomad-acoustics-'));
const db = new DatabaseSync(':memory:');
const saved = new DatabaseSync(':memory:');
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('  ok   ' + name); };

// Every roll the server makes goes through crypto.getRandomValues (rng.ts).
let roll = 0;
crypto.getRandomValues = (a) => { a[0] = Math.floor(roll * 4_294_967_296); return a; };

try {
  await build({
    stdin: { contents: "export {ZoneDO} from './zone'; export {moonHowl, tickBugle, keepRoom} from './events'; export {WOLVES, HOWL_BANDS, FORTRESS_BANDS, SURFACE_BANDS, PACK_CALLERS, BUGLE_SALUTERS, BUGLE_REVEILLE, BUGLE_FAR, BUGLE_EVERY_DAYS, DAY_CYCLE_MS, OUTDOOR_ROOMS, BELL_DOOR_KEY} from './zone-data';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'zone.mjs'), logLevel: 'silent',
  });
  const M = await import(pathToFileURL(join(dir, 'zone.mjs')));
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  for (const file of readdirSync(join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(join(root, 'migrations', file), 'utf8'));
  }
  const statement = (query, args = []) => ({
    bind: (...values) => statement(query, values),
    all: async () => ({ results: db.prepare(query).all(...args) }),
    raw: async () => rawRows(query, db.prepare(query).all(...args)),
    first: async () => db.prepare(query).get(...args) ?? null,
    run: async () => ({ meta: db.prepare(query).run(...args) }),
  });
  const storage = {
    sql: { exec(query, ...args) { const rows = saved.prepare(query).all(...args); rows.toArray = () => rows; return rows; } },
    get: async () => undefined, put: async () => {}, delete: async () => {}, transactionSync: fn => fn(),
    getAlarm: async () => null, setAlarm: async () => {},
  };
  const state = { storage, getWebSockets: () => [], waitUntil: () => {} };
  const env = { DB: { prepare: statement, batch: async rows => Promise.all(rows.map(row => row.all())) }, RELAYS: '' };
  const z = new M.ZoneDO(state, env);
  await z.init('door');
  const world = z.world;

  // ---- the harness: captured sockets, captured relay, a clean slate per case ----
  let relays = [];
  z.relayFeed = (tag, text) => { relays.push({ tag, text }); };
  const frames = new Map(); // pubkey -> frames received
  const reset = () => {
    z.sessions.clear(); z.inGatehouse.clear(); z.inDen.clear(); z.dens.clear();
    z.creatures = new Map(); z.events = new Map();
    frames.clear(); relays = []; roll = 0;
  };
  const player = (pubkey, roomId, extra = {}) => {
    frames.set(pubkey, []);
    const s = { pubkey, name: pubkey, roomId, away: false, ws: { send: (f) => frames.get(pubkey).push(JSON.parse(f)) }, ...extra };
    z.sessions.set(pubkey, s);
    return s;
  };
  let nextId = 1;
  const creature = (templateId, roomId, extra = {}) => {
    const c = { id: 'c' + nextId++, templateId, roomId, asleep: false, target: null, hidden: false, hp: 10, hunger: 0, nextWanderAt: 0, ...extra };
    z.creatures.set(c.id, c);
    return c;
  };
  const got = (pk) => frames.get(pk) ?? [];
  const texts = (pk) => got(pk).map((f) => f.text);
  const snapshot = () => [...z.creatures.values()].map((c) => JSON.stringify(c)).join('\n');

  // ---- the ground: a fortress gate, the surface room through it, and beyond ----
  const unkeyed = (from, to) => (world.exits.get(from) ?? []).some((e) => e.to_room === to && !e.key_item);
  const fortress = (r) => M.FORTRESS_BANDS.has(z.bandOf(r));
  const gates = [...world.entryRooms].filter((r) => z.bandOf(r) === 'gate');
  assert.ok(gates.length >= 2, 'the fortress has its gates');
  let G, X, Y;
  for (const g of gates) for (const x of z.roomsAdjacentTo(g)) {
    if (fortress(x) || !unkeyed(g, x) || !unkeyed(x, g) || !M.HOWL_BANDS.has(z.bandOf(x))) continue;
    const y = [...z.roomsAdjacentTo(x)].find((r) => r !== g && !fortress(r) && M.HOWL_BANDS.has(z.bandOf(r)) && unkeyed(r, x) && !unkeyed(r, g) && !unkeyed(g, r));
    if (y && !G) { G = g; X = x; Y = y; }
  }
  assert.ok(G && X && Y, 'a gate with open ground through it, and ground beyond that');
  const K = [...world.rooms.keys()].find((r) => M.keepRoom(z, r));
  assert.ok(K, 'a room of the keep');
  const wolf = [...M.WOLVES].find((t) => world.mobTemplates.has(t));
  console.log(`Fixture: gate ${G}, outside ${X} (${z.bandOf(X)}), beyond ${Y}; keep ${K}; caller ${wolf}.`);

  // ================= THE FULL-MOON HOWL =================
  check('a howl outside the gate reaches the open ground and its watchers, and nothing of the fortress', () => {
    reset();
    const caller = creature(wolf, X);
    const sleeper = creature(wolf, Y, { asleep: true, sleepUntil: 9e15 });
    const before = snapshot();
    player('here', X); player('beyond', Y); player('atgate', G);
    player('gatehouse', G); z.inGatehouse.add('gatehouse');
    player('pack', G, { away: true });
    player('keep', K);
    M.moonHowl(z);
    assert.deepEqual(texts('here').filter((t) => /howls up at the moon/.test(t)).length, 1, 'the room the caller stands in sees it once');
    const dirLine = got('beyond').filter((f) => /^A howl goes up/.test(f.text));
    assert.equal(dirLine.length, 1, 'the next room hears it once');
    assert.equal(dirLine[0].act, 'call', 'as a call');
    assert.equal(dirLine[0].mob, wolf, 'made by the caller');
    for (const pk of ['here', 'beyond']) assert.equal(got(pk).filter((f) => f.far === 'howl').length, 1, pk + ': the band line once');
    for (const pk of ['atgate', 'gatehouse', 'pack', 'keep']) assert.deepEqual(got(pk), [], pk + ': nothing at all');
    assert.equal(relays.length, 1, 'one relay line for the whole wood');
    assert.match(relays[0].text, /howls, and is answered/);
    assert.equal(snapshot(), before, 'no creature changed: none woken, drawn, moved or fed');
    assert.ok(caller && sleeper);
  });
  check('a caller standing in the fortress does not howl, sing for the band, or reach the relay', () => {
    reset();
    creature(wolf, G); creature(wolf, K);
    player('atgate', G); player('outside', X); player('keep', K);
    M.moonHowl(z);
    for (const pk of ['atgate', 'outside', 'keep']) assert.deepEqual(got(pk), [], pk);
    assert.equal(relays.length, 0);
  });
  check('three rooms singing is the whole wood, still one relay line', () => {
    reset();
    const rooms = [...world.rooms.keys()].filter((r) => z.bandOf(r) === 'wood').slice(0, 4);
    for (const r of rooms) { creature(wolf, r); creature(wolf, r); }
    player('wood', rooms[0]);
    M.moonHowl(z);
    assert.equal(texts('wood').filter((t) => /howls up at the moon/.test(t)).length, 1, 'one caller per room howls');
    assert.equal(got('wood').filter((f) => f.far === 'howl').length, 1);
    assert.equal(relays.length, 1);
    assert.match(relays[0].text, /the whole wood is at it/);
  });
  check('only where there are wolves: Unthank does not hear the wood, a dog does not howl, and the north hears its own within eight squares (2026-12-26)', () => {
    const wood = [...world.rooms.keys()].filter((r) => z.bandOf(r) === 'wood').slice(0, 4), heard = () => got('u').filter((f) => /howl/i.test(f.text)).length;
    reset(); for (const r of wood) creature(wolf, r); player('u', 'unthank-gatehouse'); z.inGatehouse.add('u'); M.moonHowl(z); assert.equal(heard(), 0);
    reset(); creature(wolf, 'the-bare-mile'); player('u', 'unthank-gatehouse'); player('n', 'the-fell-crossroads'); M.moonHowl(z);
    assert.equal(heard(), 0, 'too far off'); assert.equal(got('n').filter((f) => f.far === 'howl').length, 1); assert.doesNotMatch(texts('n').join(), /wood/);
    reset(); creature('coyote', wood[0]); player('u', wood[0]); M.moonHowl(z); assert.equal(heard(), 0); assert.equal(relays.length, 0);
  });
  check('a direct exit cannot carry a howl past eight squares, even in wind', () => {
    for (const [from, to] of [['the-fern-pit', 'the-charcoal-flat'], ['the-lime-kiln', 'the-sunken-ditch']]) {
      assert.ok(unkeyed(to, from));
      reset();
      z.events.set('wind', { phase: 'active', until: 9e15 });
      creature(wolf, from); player('far', to); player('here', from);
      M.moonHowl(z);
      assert.ok(got('here').some(f => f.far === 'howl'));
      assert.deepEqual(got('far'), []);
    }
  });
  check('no roll, no howl', () => {
    reset();
    roll = 0.999999;
    creature(wolf, X); player('here', X);
    M.moonHowl(z);
    assert.deepEqual(got('here'), []); assert.equal(relays.length, 0);
  });
  check('every fortress room that opens onto open ground: a howl next door is not heard in it', () => {
    let boundaries = 0;
    for (const r of world.rooms.keys()) {
      if (!fortress(r)) continue;
      for (const x of z.roomsAdjacentTo(r)) {
        if (fortress(x) || !M.HOWL_BANDS.has(z.bandOf(x)) || !unkeyed(r, x)) continue;
        reset(); boundaries++;
        creature(wolf, x); player('in', r); player('gh', r); if (world.entryRooms.has(r)) z.inGatehouse.add('gh');
        M.moonHowl(z);
        assert.deepEqual(got('in'), [], `${r} hears nothing of ${x}`);
        assert.deepEqual(got('gh'), [], `${r} (behind the door) hears nothing of ${x}`);
        assert.equal(relays.length, 1, 'the watchers still hear it');
      }
    }
    assert.ok(boundaries >= 2, 'the fortress has open ground beside it: ' + boundaries);
  });
  check('in the wind, the howl is carried a room further on open ground, and still not into the fortress', () => {
    // a source two rooms from a gate, through outdoor ground the wind carries over
    let found = null;
    for (const g of gates) for (const mid of z.roomsAdjacentTo(g)) {
      if (fortress(mid) || !M.OUTDOOR_ROOMS.has(mid) || !unkeyed(g, mid)) continue;
      for (const src of z.roomsAdjacentTo(mid)) {
        if (src === g || fortress(src) || !M.OUTDOOR_ROOMS.has(src) || !unkeyed(mid, src) || z.roomsAdjacentTo(src).includes(g) || unkeyed(g, src)) continue;
        const far = [...z.roomsAdjacentTo(mid)].find((r) => r !== src && r !== g && !fortress(r) && unkeyed(r, mid) && !unkeyed(r, src) && !unkeyed(src, r));
        if (far && !found) found = { g, mid, src, far };
      }
    }
    assert.ok(found, 'a wind path past a gate');
    const { g, mid, src, far } = found;
    reset();
    z.events.set('wind', { id: 'wind', phase: 'active', until: 9e15 });
    creature(wolf, src);
    player('mid', mid); player('far', far); player('gate', g);
    M.moonHowl(z);
    assert.equal(got('mid').filter((f) => /^A howl goes up/.test(f.text)).length, 1, 'the first room hears it');
    assert.equal(got('far').filter((f) => /^A howl goes up/.test(f.text)).length, 1, 'the wind carries it a room further');
    assert.equal(got('gate').filter((f) => /howl/i.test(f.text)).length, 0, 'but not into the gate');
  });
  check('any other sound still carries into the fortress gate as before', () => {
    reset();
    player('atgate', G);
    z.roomSound(X, 'Something clatters {dir}.', undefined, undefined, false, { act: 'impact' });
    assert.equal(texts('atgate').filter((t) => /^Something clatters/.test(t)).length, 1);
    reset();
    player('atgate', G);
    z.roomSound(X, 'Something clatters {dir}.', G);
    assert.deepEqual(got('atgate'), [], 'and an excluded room is still excluded');
  });

  // ================= A BARRED DEN =================
  check('a barred den hears what is close by, keeps out its own street, and hears its bunkmate', () => {
    reset();
    z.dens.set('holder', { roomId: Y, holder: 'holder', barred: true });
    player('inside', Y); z.inDen.set('inside', 'holder');
    player('mate', Y); z.inDen.set('mate', 'holder');
    player('street', Y);
    z.roomSound(X, 'Something clatters {dir}.');
    assert.equal(got('inside').length, 1, 'next door carries in');
    assert.equal(got('street').length, 1);
    z.roomFeed(Y, 'mate says hello', 'mate', false, 'say', { name: 'mate', pk: 'mate' });
    assert.deepEqual(texts('inside').slice(1), ['mate says hello'], 'the bunkmate is heard');
    z.roomFeed(Y, 'street says hello', 'street', false, 'say', { name: 'street', pk: 'street' });
    assert.equal(texts('inside').length, 2, 'the street outside the door is not (roomFeed, 2026-08-10)');
  });

  // ================= THE BELL DOOR =================
  check('sound comes through the bell door while the bell holds it open, and not while it is shut', () => {
    let pair = null;
    for (const [from, exits] of world.exits) for (const e of exits) {
      if (e.key_item !== M.BELL_DOOR_KEY || pair) continue;
      const other = (world.exits.get(from) ?? []).some((f) => f.to_room === e.to_room && !f.key_item);
      if (!other) pair = { listener: from, source: e.to_room };
    }
    assert.ok(pair, 'the world has its bell door');
    for (const [phase, heard] of [['idle', 0], ['telegraph', 0], ['active', 1], ['aftermath', 1]]) {
      reset();
      if (phase !== 'idle') z.events.set('bell', { id: 'bell', phase, until: 9e15 });
      player('near', pair.listener);
      z.roomSound(pair.source, 'Something clatters {dir}.');
      assert.equal(got('near').length, heard, 'bell ' + phase);
    }
  });

  // ================= THE BUGLE =================
  const halfMs = M.DAY_CYCLE_MS / 2;
  const bugleAt = (dayIndex) => { // a fresh world each time: the bugle never plays on its first look
    const H = dayIndex * 2;
    return { seed: (H - 1) * halfMs + 1000, now: H * halfMs + 1000 };
  };
  const on = bugleAt(M.BUGLE_EVERY_DAYS * 1000), off = bugleAt(M.BUGLE_EVERY_DAYS * 1000 + 1);
  const saluter = [...M.BUGLE_SALUTERS].find((t) => world.mobTemplates.has(t));
  const S = [...world.rooms.keys()].find((r) => !fortress(r) && !M.keepRoom(z, r) && r !== X && r !== Y);
  // a zone that has never looked at the clock; the off day and the first look both stop before the bugle needs a world
  const freshZone = async () => new M.ZoneDO(state, env);
  check('reveille: once to every fortress gate listener, the keep, and a saluter\'s room; the salute only to those in the room with it', () => {
    reset();
    creature(saluter, G); creature(saluter, S);
    player('atgate', G); player('gatehouse', G); z.inGatehouse.add('gatehouse');
    player('pack', G, { away: true });
    player('keep', K); player('salute', S); player('nowhere', Y);
    z.dens.set('holder', { roomId: S, holder: 'holder', barred: true });
    player('den', S); z.inDen.set('den', 'holder');
    M.tickBugle(z, on.seed);
    for (const pk of frames.keys()) assert.deepEqual(got(pk), [], 'the first look plays nothing: ' + pk);
    M.tickBugle(z, on.now);
    const bugle = (pk) => got(pk).filter((f) => f.far === 'bugle');
    for (const pk of ['atgate', 'gatehouse', 'pack', 'keep']) {
      assert.equal(bugle(pk).length, 1, pk + ': once');
      assert.ok(M.BUGLE_REVEILLE.includes(bugle(pk)[0].text), pk + ': the call itself, saluter or none');
    }
    assert.equal(bugle('salute').length, 1); assert.equal(bugle('salute')[0].text, M.BUGLE_FAR, 'a saluter\'s room hears it far off');
    assert.deepEqual(got('nowhere'), [], 'nowhere: nothing');
    // A barred den hears none of it and sees no salute line. (It is still sent the
    // saluter's pose picture: fxPose skips the gatehouse but not a barred den, for
    // every pose in the game; reported 2026-12-14, not changed here.)
    assert.deepEqual(got('den').filter((f) => f.text !== undefined), [], 'den: no sound, no line');
    const saluteLine = (pk) => got(pk).filter((f) => f.cls === 'amb');
    assert.equal(saluteLine('atgate').length, 1, 'the gate sees its saluter');
    assert.equal(saluteLine('pack').length, 0, 'one crouched over a pack hears the call, and like every room line the salute passes them by (roomFeed)');
    assert.equal(saluteLine('salute').length, 1);
    assert.deepEqual(got('gatehouse').filter((f) => f.far !== 'bugle'), [], 'behind the door: the sound and nothing of what stands outside');
    assert.equal(relays.length, 0, 'the bugle sends nothing to the relays');
  });
  {
    const sent = [];
    const listener = () => ({ pubkey: 'p', name: 'p', roomId: G, away: false, ws: { send: (f) => sent.push(f) } });
    const w = await freshZone(); w.sessions.set('p', listener());
    M.tickBugle(w, off.seed); M.tickBugle(w, off.now);
    const w2 = await freshZone(); w2.sessions.set('p', listener());
    M.tickBugle(w2, on.now);
    check('the bugle keeps its off days, and plays nothing on a world\'s first look (a restart)', () => {
      assert.deepEqual(sent, []);
    });
  }
  console.log(`\n${passed} acoustics checks pass`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
