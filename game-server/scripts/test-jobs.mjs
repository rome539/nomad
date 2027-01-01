// The keeper's work board (jobs.ts), on the real world: every kind of job is built
// from what the world holds, each one can be done, and each one is settled once.
import assert from 'node:assert/strict';
import { rawRows } from './d1-raw.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'nomad-jobs-'));
const db = new DatabaseSync(':memory:');
const saved = new DatabaseSync(':memory:');
try {
  await build({
    stdin: { contents: "export {ZoneDO} from './zone'; export * as settle from './settle'; export * as jobs from './jobs'; export * as lateHome from './late-home'; export * as whereabouts from './whereabouts'; export * as trades from './trades'; export {parse} from './parser'; export {gatehouseHeard} from './gate'; export * as hurdles from './hurdles'; export * as farmWork from './farm-work'; export * as unthank from './unthank'; export * as townMod from './town'; export {isBloodMoon, moonPhase} from './zone-util'; export {OUTDOOR_ROOMS} from './zone-data'; export * as gateMod from './gate'; export {northPlace, NORTH_CAPTION_ROOMS, NORTH_PLACE_WORDS} from './north-names'; export {LAKE_WATER} from './north-places'; export {JOB_KINDS, JOB_FIND, JOB_PARCEL, JOB_NOTE, JOB_KEEP_MS, JOB_WANTS, JOB_KEEPER_PAY, JOB_FOOD_PAY, JOB_CULL_FLOOR, DETAILED_MAP} from './zone-data'; export {isNight, isFullMoon} from './zone-util';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'zone.mjs'), logLevel: 'silent',
  });
  const { settle, ZoneDO, jobs, lateHome, whereabouts, trades, parse, gatehouseHeard, hurdles, farmWork, unthank, townMod, isBloodMoon, moonPhase, OUTDOOR_ROOMS, gateMod, northPlace, NORTH_CAPTION_ROOMS, NORTH_PLACE_WORDS, LAKE_WATER, JOB_KINDS, JOB_FIND, JOB_PARCEL, JOB_NOTE, JOB_KEEP_MS, JOB_WANTS, JOB_KEEPER_PAY, JOB_FOOD_PAY, JOB_CULL_FLOOR, DETAILED_MAP, isNight } = await import(pathToFileURL(join(dir, 'zone.mjs')));
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  for (const file of readdirSync(join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync(join(root, 'migrations', file), 'utf8'));
  const faults = { failPay: null, batches: 0 }; // failPay: a row id prefix whose next insert fails
  const statement = (query, args = []) => ({
    query, bind: (...values) => statement(query, values),
    all: async () => ({ results: db.prepare(query).all(...args) }),
    raw: async () => rawRows(query, db.prepare(query).all(...args)),
    first: async () => db.prepare(query).get(...args) ?? null,
    run: async () => {
      if (faults.failPay && /^INSERT INTO player_items/i.test(query.trim()) && String(args[0]).startsWith(faults.failPay)) { faults.failPay = null; throw new Error('D1 went away'); }
      return { meta: db.prepare(query).run(...args) };
    },
  });
  const storage = {
    sql: { exec(query, ...args) { const rows = saved.prepare(query).all(...args); rows.toArray = () => rows; return rows; } },
    get: async () => undefined, delete: async () => {}, sync: async () => {}, transactionSync: fn => fn(), getAlarm: async () => null, setAlarm: async () => {},
  };
  const state = { storage, getWebSockets: () => [], waitUntil: () => {} };
  const env = { DB: { prepare: statement, batch: async rows => { if (rows[0].query.includes("map_ink")) faults.batches++;
    db.exec('BEGIN');
    try { const result = []; for (const row of rows) result.push(await row.run()); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; } } }, RELAYS: '' };
  const z = new ZoneDO(state, env);
  await z.init('door');
  const now = Date.now();
  const told = [];
  const me = { pubkey: 'jobber', name: 'Jobber', roomId: [...z.world.entryRooms][0], items: [], away: false, hp: 100, maxHp: 100, ws: { send: (m) => told.push(m) } };
  z.sessions.set(me.pubkey, me);

  // THEY GO FOR WALKS (2026-12-31): the old drover was on the same corner every time anybody passed it
  { const MIN = 60_000, DAY = 240 * MIN, from = Math.floor(now / DAY) * DAY;
    for (const p of unthank.allOfThem().filter((x) => townMod.lives(z, x.id))) {
      const at = new Map();
      let n = 0;
      for (let t = from; t < from + 60 * DAY; t += 3 * MIN) {
        if (t % DAY < 15 * MIN || t % DAY >= 100 * MIN) continue; // up, and not yet stopping work
        const r = unthank.placeOf(z, p, t);
        n++; at.set(r, (at.get(r) ?? 0) + 1);
      }
      assert.ok([...at.keys()].every((r) => r === null || z.world.rooms.has(r)), p.id);
      assert.ok(at.size >= (p.id === 'the-islander' ? 4 : 10), `${p.id} gets about: ${at.size} rooms`);
      assert.ok(Math.max(...at.values()) / n < 0.45, `${p.id} is not always in the one place`);
      assert.ok(p.day.reduce((k, r) => k + (at.get(r) ?? 0), 0) / n > 0.35, p.id + ' still does some work');
    }
  }

  // ...and whoever is asked about one of them says what they are at, and the way they went (2026-12-31)
  { const MIN = 60_000, DAY = 240 * MIN, from = Math.floor(now / DAY) * DAY, held = new Set();
    for (let t = from; t < from + 20 * DAY && held.size < 4; t += 7 * MIN) {
      if (t % DAY < 15 * MIN || t % DAY >= 100 * MIN) continue;
      for (const [by, of] of [['the-skinner', 'the-old-drover'], ['the-reeve', 'the-smith'], ['the-old-farmer', 'the-reeve'], ['the-weaver', 'the-young-farmer']]) {
        const here = unthank.whereIs(z, by, t), to = unthank.outWalking(z, of, t), at = unthank.whereIs(z, of, t);
        me.roomId = here;
        if (!here || at === here) continue;
        const line = whereabouts.answer(z, me, by, { id: of, name: '' }, t);
        if (!to && !/Ask the/.test(line)) { assert.doesNotMatch(line, /out walking/, 'at work, or in: ' + line); held.add('in'); }
        if (to && !/^"(He|She)'s (at|by|in|on|out on|out in) /.test(line) && !/Ask the/.test(line)) { assert.match(line, /out walking/, line); assert.doesNotMatch(line, /not in,/, 'nobody is sent to an empty house'); held.add(to === here ? 'coming' : by); }
      }
    }
    me.roomId = [...z.world.entryRooms][0];
    assert.ok(held.has('in') && held.has('the-skinner') && held.has('the-weaver'), [...held].join());
  }
  // The alewife takes food and sells tallow where her shelf is, and not out in a field (2026-12-31)
  { const real = unthank.allOfThem().find((p) => p.id === 'the-alewife').id, was = z.sessions.get(me.pubkey).items, where = townMod.atPot;
    for (const r of ['the-alehouse', 'the-alehouse-yard']) assert.ok(where(z, r, now), r);
    for (const r of ['the-wet-pasture', 'the-east-street']) assert.ok(!where(z, r, now), r);
    me.items = [{ id: 'fed1', itemId: 'hardtack', serial: null, condition: 100, equipped: false, acquiredAt: now }];
    me.roomId = 'the-wet-pasture'; told.length = 0;
    assert.equal(await townMod.feed(z, me, 'hardtack'), true);
    assert.match(told.join(), /Not out here/); assert.equal(me.items.length, 1, 'and it is still in the pack: ' + real);
    me.items = was; me.roomId = [...z.world.entryRooms][0]; told.length = 0;
  }
  // THE BOARD: many boards, every kind turns up, every posting can be done
  const seen = new Map(), regions = new Set();
  let fights = 0;
  // WHAT THE KEEPER PAYS (2026-12-31): one of the lots for its dots, and torches with a parcel; scouting is a word
  const paysRight = (j) => {
    if (j.kind === 'witness') return assert.equal(j.goods, undefined);
    const goods = j.kind === 'carry' ? j.goods.slice(1) : j.goods;
    if (j.kind === 'carry') assert.deepEqual(j.goods[0], ['torch', j.diff + 1]);
    assert.ok(JOB_KEEPER_PAY[j.diff - 1].some((g) => JSON.stringify(g) === JSON.stringify(goods)), j.kind + ' ' + j.diff + ': ' + JSON.stringify(j.goods));
    for (const [id] of j.goods) assert.equal(z.world.itemTemplates.get(id)?.slot, '', 'never gear: ' + id);
  };
  for (let i = 0; i < 120; i++) {
    const posted = jobs.postBoard(z, jobs.boardKeyAt(z, me.roomId), now + i * 1000);
    assert.equal(posted.length, 4, 'the keeper posts four');
    assert.equal(new Set(posted.map((j) => j.id)).size, 4, 'each with its own id');
    for (const j of posted) {
      seen.set(j.kind, (seen.get(j.kind) ?? 0) + 1);
      assert.ok(j.diff >= 1 && j.diff <= 5, 'difficulty 1-5');
      if (!['hunt', 'cull', 'several'].includes(j.kind) && !j.lair) assert.ok(j.diff <= 3, 'a walk is never past three dots: ' + j.kind + ' ' + j.diff);
      if (j.diff >= 4) fights++;
      regions.add(j.region);
      assert.equal(j.pay, JOB_WANTS[0].pays[j.kind], 'each kind pays in its own way');
      paysRight(j);
      if (j.kind !== 'carry') assert.ok(!['den', ''].includes(j.region) && (!['deep', 'upper'].includes(j.region) || (j.kind === 'hunt' && j.diff >= 4)), 'only the countries he wants work in: ' + j.region);
      const line = jobs.jobLine(z, j);
      assert.ok(line.length > 20 && !/undefined|somewhere|\b(a|an|the) (a|an|the) |wolfs|foxs/.test(line), 'it says what it wants: ' + line);
      if (j.room) assert.ok(Number.isFinite(jobs._test.nearestGate(z, j.room)?.d), 'its place can be reached');
      if (j.kind === 'hunt') assert.ok(z.creatures.has(j.target), 'the beast is alive');
      if (j.kind === 'carry') assert.ok(z.world.entryRooms.has(j.from) && z.world.entryRooms.has(j.to) && j.from !== j.to, 'gate to gate');
      if (j.kind === 'gather') assert.ok(j.n >= 2, 'a few of something');
    }
  }
  for (const k of JOB_KINDS) assert.ok(seen.get(k) > 0, 'every kind is posted at some time: ' + k + ' ' + JSON.stringify([...seen]));
  assert.ok(regions.has('cave'), 'the cave has work too');
  assert.ok(fights > 0, 'some fights are hard enough for four dots');
  // WHERE A JOB SAYS IT IS (2026-12-29): the Red Shallows were "on the north road", and are out on the lower lake
  {
    assert.deepEqual(Object.keys(NORTH_CAPTION_ROOMS).filter((k) => !NORTH_PLACE_WORDS[k]), [], 'every place on the map has its words');
    const north = (kind, room, more = {}) => ({ id: 'abc', by: 'keeper', kind, region: 'north', room, pay: 'find', diff: 2, ...more });
    const says = (room, words) => assert.ok(jobs.jobLine(z, north('fetch', room)).startsWith(`Something lies at ${z.world.rooms.get(room).name}, ${words}: `), jobs.jobLine(z, north('fetch', room)));
    says('the-red-shallows', 'out on the lower lake'); says('the-sett', 'in the hunting forest'); says('the-far-water', 'out on the lake'); says('the-east-shore', 'by the lake'); says('the-island-garden', "on the lake's island");
    const road = [...z.world.rooms.values()].filter((r) => r.region === 'north' && northPlace(r.id) === 'on the north road'); assert.ok(road.length > 20 && road.length < 300, 'the road is the road: ' + road.length); says(road[0].id, 'on the north road');
    assert.match(jobs.jobLine(z, north('witness', 'the-sett')), /^Stand at [^,]+, in the hunting forest,? and tell/);
    assert.match(jobs.jobLine(z, north('hunt', undefined, { name: 'a gaze-hound' })), /loose in the north country/);
    // and nothing is put down, or seen, from open water, nor left up on a board that has it already
    const wet = new Set(LAKE_WATER); assert.equal(wet.size, LAKE_WATER.length); assert.ok(wet.has('the-red-shallows') && LAKE_WATER.every((r) => z.world.rooms.has(r)));
    let found = 0; for (let i = 0; i < 80; i++) for (const j of jobs.postBoard(z, 'north', now + i * 1000)) { if (j.region === 'north' && j.room) found++; assert.ok(!wet.has(j.room) && !wet.has(j.also), j.room); } assert.ok(found > 5, String(found));
    const b = z.jobBoards.get('north'); b.jobs.push(north('fetch', 'the-red-shallows')); const left = jobs.boardOf(z, 'north', now + 79_500); assert.ok(left.length && !left.some((j) => wet.has(j.room)));
    z.jobBoards.delete('north');
  }
  // NOTHING BEHIND A SHUT DOOR (2026-12-29): the moon, the tide, the riddle and the nine stones
  {
    const { shut, moon, by } = jobs._test.doorsOf(z);
    for (const r of ['the-grey-lie', 'the-salt-pool', 'the-kept-room', 'the-under-steps']) assert.ok(shut.has(r), r);
    assert.deepEqual([...moon].sort(), ['the-gnawed-stand', 'the-grey-lie', 'the-moon-glade', 'the-picked-bones', 'the-white-ride']);
    const job = (kind, region, room, more = {}) => ({ id: 'abc', by: 'keeper', kind, region, room, pay: 'share', diff: 2, ...more });
    let sent = 0;
    for (const key of ['wood', 'crossing', 'mountain', 'cave']) {
      for (let i = 0; i < 60; i++) for (const j of jobs.postBoard(z, key, now + i * 1000)) { if (j.room) sent++; assert.ok(!shut.has(j.room) && !shut.has(j.also), key + ' ' + j.room); }
    }
    assert.ok(sent > 50, String(sent));
    jobs.postBoard(z, 'wood', now); z.jobBoards.get('wood').jobs.push(job('witness', 'wood', 'the-ring-of-hazels', { also: 'the-moon-glade' }), job('fetch', 'wood', 'the-white-ride'));
    assert.ok(!jobs.boardOf(z, 'wood', now + 1000).some((j) => shut.has(j.room) || shut.has(j.also)), 'one already up comes down');
    // the old grey is hunted only when the moon will let somebody in to it
    const cycle = 4 * 3_600_000, times = Array.from({ length: 60 }, (_, i) => Math.floor(now / cycle) * cycle + i * cycle);
    const open = times.find((t) => jobs._test.moonComes(t)), closed = times.find((t) => !jobs._test.moonComes(t));
    assert.ok(open && closed, 'some days it does and some it does not');
    const grey = [...z.creatures.values()].find((c) => c.templateId === 'the-old-grey'); assert.ok(grey, 'the old grey is alive');
    const wanted = (t) => jobs._test.beastsOf(z, 'wood', t).some((b) => b.c === grey);
    z.jobBoards.clear(); assert.ok(wanted(open)); assert.ok(!wanted(closed));
    const hunt = job('hunt', 'wood', undefined, { id: 'grey', target: grey.id, name: 'the Old Grey', great: true });
    for (const [t, up] of [[open, true], [closed, false]]) { jobs.postBoard(z, 'wood', t); const b = z.jobBoards.get('wood'); b.jobs = [hunt]; assert.equal(jobs.boardOf(z, 'wood', t + 1000).some((j) => j.id === 'grey'), up); }
    // what comes down is made up for, and the rest of the board stays as it was
    { const b = { v: 0, ...(jobs.postBoard(z, 'wood', closed), z.jobBoards.get('wood')) }, stay = b.jobs.slice(0, 3), next = b.next; z.jobBoards.set('wood', b); b.jobs = [...stay, hunt]; b.done = { me: [stay[0].id] };
      const up = jobs.boardOf(z, 'wood', closed + 1000).filter((j) => !j.ev), after = z.jobBoards.get('wood'); assert.equal(up.length, 4); assert.ok(stay.every((j) => up.includes(j))); assert.equal(new Set(up.map((j) => j.id)).size, 4); assert.equal(after.next, next); assert.deepEqual(after.done, { me: [stay[0].id] }); assert.deepEqual(up.map((j) => j.diff), up.map((j) => j.diff).sort()); }
    // it goes by where a beast stands: out from behind the door, it can be hunted
    { const was = grey.roomId; grey.roomId = 'the-birdless-acre'; z.jobBoards.clear(); assert.ok(wanted(closed)); grey.roomId = was; }
    // the sea cave's own crabs are behind the tide door and are never called loose; the great one keeps its place, and one out on the shore is fair
    { const crabs = [...z.creatures.values()].filter((c) => c.templateId === 'devil-crab' && shut.has(c.roomId)); assert.equal(crabs.length, 4);
      const named = () => jobs._test.beastsOf(z, 'crossing', closed).map((b) => b.c); z.jobBoards.clear(); assert.ok(!crabs.some((c) => named().includes(c))); assert.ok(named().some((c) => /^the-great(-devil)?-crab$/.test(c.templateId)));
      const was = crabs[0].roomId; crabs[0].roomId = 'the-crab-pools'; assert.ok(named().includes(crabs[0])); crabs[0].roomId = was; }
    z.jobBoards.delete('wood');
    // two places of one name are told apart, wherever a job names them
    const names = new Map(); for (const r of z.world.rooms.values()) if (['road', 'out', 'wood', 'crossing', 'mountain', 'cave', 'north'].includes(r.region)) names.set(r.region + r.name, [...(names.get(r.region + r.name) ?? []), r]);
    const pairs = [...names.values()].filter((x) => x.length > 1); assert.equal(pairs.length, 4);
    for (const same of pairs) for (const kind of ['fetch', 'witness']) {
      const lines = same.map((r) => jobs.jobLine(z, job(kind, r.region, r.id)));
      assert.equal(new Set(lines).size, same.length, lines.join(' / ')); for (const [i, l] of lines.entries()) assert.ok(l.includes(`${same[i].name}, by ${by.get(same[i].id)}, on the road`), l);
    }
    assert.equal(by.size, 8);
  }
  console.log('PASS: 120 boards, every kind posted:', JSON.stringify(Object.fromEntries(seen)));

  // A BOARD FOR EACH COUNTRY'S GATES (2026-12-06): one country's gates share one
  // board, another country's is different, half of it is home ground and the rest
  // sends you out, a parcel starts at its own gates, and it is still a race
  let slain; // the beast the race kills, put back before the hard boards are drawn
  {
    const key = (g) => jobs.boardKeyAt(z, g);
    const byKey = new Map();
    for (const g of z.world.entryRooms) byKey.set(key(g), [...(byKey.get(key(g)) ?? []), g]);
    assert.ok(byKey.size >= 5, 'the gates make several countries: ' + [...byKey.keys()]);
    z.jobBoards.clear();
    const two = [...byKey.values()].find((gs) => gs.length >= 2);
    assert.equal(jobs.boardOf(z, key(two[0]), now), jobs.boardOf(z, key(two[1]), now), 'two gates of one country keep one board');
    const ids = new Map();
    for (const k of byKey.keys()) for (const j of jobs.boardOf(z, k, now)) { assert.ok(!ids.has(j.id), 'no posting on two countries\' boards'); ids.set(j.id, k); }
    let home = 0, out = 0;
    const wood = 'wood';
    for (let i = 0; i < 40; i++) {
      for (const j of jobs.postBoard(z, wood, now)) {
        if (j.kind === 'carry') { assert.equal(z.world.rooms.get(j.from).region, wood, 'a parcel is taken up at one of its own gates'); continue; }
        if (j.region === wood) home++; else out++;
      }
    }
    assert.ok(home > out * 0.5 && out > 0, `the wood's board is mostly its own ground and still sends you out (home ${home}, out ${out})`);
    // the race: two at one gate read one board and may take the same posting
    const them = { pubkey: 'other-jobber', name: 'Other', roomId: me.roomId, items: [], away: false, hp: 100, maxHp: 100, ws: { send: () => {} } };
    z.sessions.set(them.pubkey, them);
    let h; for (let i = 0; i < 400 && !h; i++) h = jobs.postBoard(z, key(me.roomId), now).find((j) => j.kind === 'hunt' && [...z.creatures.values()].filter((c) => c.templateId === j.tmpl).length === 1); // the only one of its name
    assert.match(await jobs.take(z, me, h), /writes it out/, 'one takes the hunt');
    assert.match(await jobs.take(z, them, h), /writes it out/, 'and another the same one: whoever kills it first');
    // ONE RACE PER BEAST (2026-12-07): its board comes down, the notes are still
    // out, and no country's next board posts the same beast as new work
    const hBoard = z.jobBoards.get(key(me.roomId));
    z.jobBoards.clear();
    for (let i = 0; i < 60; i++) for (const k of byKey.keys()) assert.ok(!jobs.postBoard(z, k, now).some((j) => j.kind === 'hunt' && j.target === h.target), 'a beast a live note is on is posted nowhere else');
    z.jobBoards.clear(); z.jobBoards.set(key(me.roomId), hBoard);
    const c = z.creatures.get(h.target);
    jobs.noteKill(z, me, c.id, c.templateId, c.roomId);
    z.creatures.delete(c.id); slain = c;
    const theirNote = them.items.find((x) => x.itemId === JOB_NOTE);
    const theirs = z.jobsTaken.get(theirNote.journalId);
    assert.ok(!theirs.done, 'the other note is not done by my kill');
    // a dead beast's posting is crossed off where it stands, and the numbers under it stay
    const lines = jobs.boardLines(z, them);
    const n = hBoard.jobs.findIndex((j) => j.id === h.id);
    assert.match(lines[n + 1], new RegExp('^  ' + (n + 1) + '\\. .*\\(crossed off\\)$'), 'crossed off in its own place: ' + lines[n + 1]);
    assert.equal(lines.length, hBoard.jobs.length + 1, 'nothing comes off the list');
    assert.ok((await jobs.boardFrame(z, them)).jobs.find((j) => j.id === h.id).gone, 'the window shows it crossed off too');
    assert.match(await jobs.take(z, { ...them, pubkey: 'third', items: [] }, h), /crossed that one off/, 'and nobody can take it');
    // the one who lost the race hands the note in: closed, unpaid, and free for new work
    const before = them.items.length;
    assert.match(await jobs.handIn(z, them), /not by your hand.*nothing to pay/, 'the keeper closes the losing note');
    assert.ok(!them.items.some((x) => x.itemId === JOB_NOTE) && !z.jobsTaken.has(theirNote.journalId), 'the note is burnt');
    assert.equal(them.items.length, before - 1, 'and nothing paid');
    await jobs.drop(z, me);
    // 'JOB TAKE 1' IS THE FIRST OF WHAT YOU READ: the board turns over, and it asks again
    z.jobBoards.clear();
    const read = await jobs.cmdJob(z, me, '', true);
    const firstRead = z.jobBoards.get(key(me.roomId)).jobs[0];
    assert.ok(read.includes(jobs.jobLine(z, firstRead)), 'the list was read');
    z.jobBoards.get(key(me.roomId)).next = Date.now() - 1; // it turns over before the taking
    const asked = await jobs.cmdJob(z, me, 'take 1', true);
    assert.match(asked, /^The board has turned over since you read it/, 'no job is taken off a board you never read');
    assert.ok(!me.items.some((x) => x.itemId === JOB_NOTE), 'and no note given');
    z.sessions.delete(them.pubkey);
    z.jobBoards.clear();
  }

  // the board of the gate the taking is done at (each country keeps its own); paid as
  // its kind always is, the shelf has checks of its own
  const board = (kind) => { for (let i = 0; i < 400; i++) { const j = jobs.postBoard(z, jobs.boardKeyAt(z, gate), now).find((x) => x.kind === kind); if (j) return j; } throw new Error('no ' + kind); };
  const at = (room) => { me.roomId = room; };
  const has = (id) => me.items.filter((c) => c.itemId === id).length;
  const myNote = () => me.items.find((c) => c.itemId === JOB_NOTE);
  const myJob = () => z.jobsTaken.get(myNote()?.journalId);
  const owned = () => db.prepare("SELECT count(*) n FROM player_items WHERE pubkey = ? AND item_id NOT IN ('job-note', 'job-find')").get(me.pubkey).n;
  const gate = [...z.world.entryRooms].find((g) => (z.works.get(g) ?? 0) <= now);

  // FETCH: the find is laid where it says, carried home, and handed in once
  {
    const j = board('fetch');
    at(gate);
    assert.match(await jobs.take(z, me, j), /writes it out on a scrap of paper/);
    assert.equal(has(JOB_NOTE), 1, 'his note is in the pack');
    assert.equal(myJob()?.job.id, j.id, 'and the job is on it');
    assert.ok((z.groundInstances.get(j.room) ?? []).some((g) => g.itemId === JOB_FIND && g.journalId === myNote().journalId), 'the find lies at its place, bound to the note');
    assert.match(await jobs.take(z, me, j), /already carrying a note/, 'one job at a time');
    assert.match(await jobs.handIn(z, me), /haven't brought it/);
    await z.grantItem(me, JOB_FIND, { condition: 100, journalId: myNote().journalId });
    const before = owned();
    assert.match(await jobs.handIn(z, me), /cuts the cord[\s\S]*drops his note in the brazier[\s\S]*You keep/);
    assert.equal(has(JOB_NOTE), 0, 'the note is burnt');
    assert.equal(has(JOB_FIND), 0, 'the find is taken');
    assert.ok(owned() > before, 'and your share of what was in it is yours');
    assert.match(await jobs.handIn(z, me), /no note of his/, 'paid once');
    assert.match(await jobs.take(z, me, j), /taken that one already/, 'and not twice off one board');
  }
  // CARRY: taken up at its gate only, handed in at its gate only
  {
    const j = board('carry');
    at(j.to);
    assert.match(await jobs.take(z, me, j), /taken up at|come off the board/, 'not at its far end (another country\'s board, or the parcel is not here)');
    const sib = [...z.world.entryRooms].find((g) => g !== j.from && jobs.boardKeyAt(z, g) === jobs.boardKeyAt(z, j.from));
    if (sib) { at(sib); assert.match(await jobs.take(z, me, j), /taken up at/, 'nor at another gate of its own country'); }
    at(j.from);
    assert.match(await jobs.take(z, me, j), /sealed parcel/);
    assert.equal(has(JOB_NOTE), 1, 'with his note');
    assert.equal(has(JOB_PARCEL), 1, 'the parcel is in the pack');
    assert.match(await jobs.handIn(z, me), /goes to/, 'not at the gate it came from');
    // the lockbox carries it as well as the pack
    const row = me.items.find((c) => c.itemId === JOB_PARCEL);
    me.items.splice(me.items.indexOf(row), 1);
    db.prepare("UPDATE player_items SET container = 'lockbox' WHERE id = ?").run(row.rowId);
    at(j.to);
    assert.match(await jobs.handIn(z, me), /keeper here takes the parcel[\s\S]*He kits you out for the road: a pitch-soaked torch[\s\S]*He adds [\s\S]*He adds /, 'handed in from the lockbox, kitted out by the keeper it went to');
    assert.equal(db.prepare("SELECT count(*) n FROM player_items WHERE id = ?").get(row.rowId).n, 0, 'the parcel is gone');
  }
  // CARRY KIT: the board says it all; a break mid-payment finishes once; an old note keeps its food
  {
    const j = board('carry');
    assert.equal(j.pay, 'kit');
    assert.ok(j.diff <= 3, 'a carry is a walk');
    const kit = j.goods;
    at(gate); // read at the gate whose board it is
    const line = jobs.boardLines(z, me).find((l) => l.includes(jobs.jobLine(z, j)));
    assert.match(line, /Pays: .*torch.* and .*, from the keeper there\./, 'the board names the kit: ' + line);
    at(j.from);
    await jobs.take(z, me, j);
    const id = myNote().journalId;
    faults.failPay = id + ':3'; // breaks off partway through the kit
    at(j.to);
    await assert.rejects(jobs.handIn(z, me), /D1 went away/);
    await z.persist();
    const back = new ZoneDO(state, env); await back.init('door');
    assert.match(await jobs.handIn(back, me), /He kits you out/, 'finished on the next try');
    const units = db.prepare("SELECT count(*) n FROM player_items WHERE id LIKE ?").get(id + ':%').n;
    const spilled = kit.reduce((a, [, n]) => a + n, 0) - units;
    assert.ok(units > 0 && spilled >= 0, 'paid, and never more than the kit');
    assert.equal(back.jobsTaken.has(id), false);
    for (const k of back.jobsTaken.keys()) if (!z.jobsTaken.has(k)) back.jobsTaken.delete(k);
    z.jobsTaken.delete(id);
    const o = board('carry');
    at(o.from);
    await jobs.take(z, me, o);
    myJob().job.pay = 'food'; delete myJob().job.goods; // a note written before the kit
    at(o.to);
    assert.match(await jobs.handIn(z, me), /He pays you/, 'an old note pays what it promised');
  }
  // HUNT: the kill by the one who took it; anyone else's leaves nothing to pay
  {
    const j = board('hunt');
    at(gate);
    await jobs.take(z, me, j);
    assert.match(await jobs.handIn(z, me), /still out there/);
    const c = z.creatures.get(j.target);
    jobs.noteKill(z, me, c.id, c.templateId, c.roomId);
    assert.match(await jobs.handIn(z, me), /hears you out/);
    const k = board('hunt');
    await jobs.take(z, me, k);
    const saved = [...z.creatures.values()].filter((c) => c.id === k.target || c.templateId === k.tmpl); for (const c of saved) z.creatures.delete(c.id); // and every other of its name
    assert.match(await jobs.handIn(z, me), /not by your hand.*nothing to pay/, 'someone else killed it: closed unpaid');
    for (const c of saved) z.creatures.set(c.id, c);
    assert.equal(has(JOB_NOTE), 0, 'burnt');
  }
  // CULL: counted kills of that kind in that country
  {
    let j; do j = board('cull'); while (j.any); // one kind; any mix has checks of its own
    at(gate);
    await jobs.take(z, me, j);
    const one = [...z.creatures.values()].find((c) => c.templateId === j.target && z.regionOf(c.roomId) === j.region);
    for (let i = 0; i < j.n - 1; i++) jobs.noteKill(z, me, 'x' + i, j.target, one.roomId);
    assert.match(await jobs.handIn(z, me), /He wants/);
    jobs.noteKill(z, me, 'elsewhere', j.target, gate); // not in its country: does not count
    assert.match(await jobs.handIn(z, me), /He wants/);
    jobs.noteKill(z, me, 'last', j.target, one.roomId);
    assert.match(await jobs.handIn(z, me), /hears you out/);
  }
  // GATHER: n of the thing, from pack and lockbox together
  {
    // (not one the keeper pays in, or the count after his pay reads wrong)
    let j; for (let i = 0; i < 400 && !(j && !['hardtack', 'dried-meat', 'smoked-haunch', 'salt-fish', 'gull-egg', 'torch', 'linen-dressing', 'bloodroot-poultice'].includes(j.target)); i++) j = board('gather');
    at(gate);
    await jobs.take(z, me, j);
    for (let i = 0; i < j.n; i++) {
      if (await z.grantItem(me, j.target, { condition: 100 })) continue;
      const id = 'g' + i; // the pack will not take it (food has its limit): the lockbox does
      db.prepare("INSERT INTO player_items (id, pubkey, item_id, acquired_at, condition, container) VALUES (?, ?, ?, ?, 100, 'lockbox')").run(id, me.pubkey, j.target, Math.floor(Date.now() / 1000)); // fresh, or food rots away in the box
    }
    assert.match(await jobs.handIn(z, me), /He pays you/);
    assert.equal(has(j.target), 0, 'all of them taken');
    assert.equal(db.prepare("SELECT count(*) n FROM player_items WHERE pubkey = ? AND item_id = ? AND container = 'lockbox'").get(me.pubkey, j.target).n, 0, 'from the lockbox too');
  }
  // WITNESS: seen only there, only when the condition holds; the second place pays more
  {
    let j; for (let i = 0; i < 400 && !(j && j.cond === 'night' && j.also); i++) j = board('witness');
    assert.ok(j.cond === 'night' && j.also, 'a night witness with a second place');
    // each place says the country it lies in, for whoever does not know it (2026-12-06)
    assert.match(jobs.jobLine(z, j), /^Stand at .+, (?:out on|on|in|by|at) (?:the [a-z ]+|the lake's island), by night and tell him what you saw\. See .+, (?:out on|on|in|by|at) (?:the [a-z ]+|the lake's island), by night as well, for more\.$/, 'both places carry their country');
    at(gate);
    await jobs.take(z, me, j);
    let day = now; while (isNight(day)) day += 60_000;
    let night = now; while (!isNight(night)) night += 60_000;
    at(j.room);
    jobs.tickJobs(z, day);
    at(gate); // where the keeper is: any of the town may be out walking at the other
    assert.match(await jobs.handIn(z, me), /not stood at/, 'by day it is not seen');
    at(j.room); jobs.tickJobs(z, night);
    at(j.also); jobs.tickJobs(z, night);
    at(gate);
    const food = () => db.prepare("SELECT count(*) n FROM player_items WHERE pubkey = ? AND item_id IN ('smoked-haunch','dried-meat','hardtack')").get(me.pubkey).n;
    const maps = () => db.prepare("SELECT journal_id FROM player_items WHERE pubkey = ? AND item_id = ?").all(me.pubkey, DETAILED_MAP);
    const before = food(), mapsBefore = maps().length;
    assert.equal(j.pay, 'word', 'word for word');
    assert.match(await jobs.handIn(z, me), /voice dropped low: "[^"]+ sits in [^"]+You didn't hear it here\."[\s\S]*For the second place he adds/, 'where a strongbox sits, and food for the second place');
    assert.ok(food() > before, 'the food in the pack or the vault');
    assert.equal(maps().length, mapsBefore, 'no map: nothing to pile up');
  }
  // THE CAVE: no sky to wait on, seen any time; a hard find holds gear; a job lapses
  {
    let j; for (let i = 0; i < 400 && !(j && j.region === 'cave'); i++) j = board('witness');
    assert.equal(j.region, 'cave', 'a cave witness');
    assert.equal(j.cond, undefined, 'with no condition');
    assert.ok(!/ by night| undefined|  /.test(jobs.jobLine(z, j)), 'said plainly: ' + jobs.jobLine(z, j));
    at(gate);
    await jobs.take(z, me, j);
    at(j.room); jobs.tickJobs(z, now);
    at(gate);
    assert.match(await jobs.handIn(z, me), /You didn't hear it here/);
    const g = board('fetch');
    await jobs.take(z, me, g);
    myJob().job = jobs.priced({ ...myJob().job, diff: 5, goods: undefined }); // the top of the table: a key, never gear
    assert.equal(myJob().job.goods[0][0], 'reliquary-key');
    await z.grantItem(me, JOB_FIND, { condition: 100, journalId: myNote().journalId });
    const gear = () => db.prepare("SELECT count(*) n FROM player_items p JOIN item_templates t ON t.id = p.item_id WHERE p.pubkey = ? AND t.slot != ''").get(me.pubkey).n;
    const gearBefore = gear();
    assert.match(await jobs.handIn(z, me), /You keep/);
    assert.equal(gear(), gearBefore, 'the world has gear enough: a job never pays it');
    const k = board('witness');
    await jobs.take(z, me, k);
    const id = myNote().journalId;
    told.length = 0; jobs.tickJobs(z, Date.now() + JOB_KEEP_MS + 1); await settle.finishOwed(z);
    assert.equal(z.jobsTaken.has(id), false, 'a job held too long lapses');
    assert.ok(!me.items.some((c) => c.itemId === JOB_NOTE), 'and the note burns itself');
    assert.ok(told.some((m) => /"Your time is up\. The keeper's note catches light by itself and burns away to nothing\."/.test(m)), told.join(' | '));
    assert.equal(has(JOB_NOTE), 0);
    assert.match(await jobs.handIn(z, me), /You have no note of his/);
  }
  // IT SURVIVES A RESTART: the board and the job in hand
  {
    const j = board('fetch');
    at(gate);
    await jobs.take(z, me, j);
    await z.persist();
    const back = new ZoneDO(state, env);
    await back.init('door');
    assert.equal(back.jobBoards.get(jobs.boardKeyAt(z, gate))?.jobs.length, 4, 'the board comes back');
    const rows = new Map(saved.prepare("SELECT k, v FROM sim_kv").all().map((r) => [r.k, r.v]));
    assert.ok(rows.has('b:jobs:' + jobs.boardKeyAt(z, gate)), 'in a row of its own');
    assert.ok(!('jobBoards' in JSON.parse(rows.get('b:meta'))), 'not in the world\'s shared metadata');
    assert.equal(back.jobsTaken.get(myNote().journalId)?.job.id, j.id, 'and the job on the note');
  }
  // THE TYPED COMMAND AND THE WINDOW SAY THE SAME
  {
    at(gate);
    const txt = await jobs.cmdJob(z, me, '', true);
    const frame = await jobs.boardFrame(z, me);
    for (const job of frame.jobs) assert.ok(txt.includes(job.line), 'the window\'s posting is in the text');
    assert.ok(frame.notes.length === 1 && txt.includes(frame.notes[0].line), 'and the job in hand');
    assert.match(await jobs.cmdJob(z, me, '', false), /^The keeper's note:/, 'away from a gate: the note you hold');
    told.length = 0;
    assert.equal(await jobs.readNote(z, me, 'note'), true);
    assert.match(told.join(' '), /In the keeper's hand: .*hours? left/, 'read note says what it asks');
    const held = me.items.find((c) => c.itemId === 'job-note');
    assert.equal(jobs.noteRead(z, held), told.join(' ').match(/In the keeper's hand: [^\n"]*left to do it\)/)[0], 'the pack window reads the same words');
  }
  // THE NOTE IS THE JOB: whoever holds it is paid; it is not a journal
  {
    const other = { pubkey: 'finder', name: 'Finder', roomId: gate, items: [], away: false, hp: 100, maxHp: 100, ws: { send: (m) => told.push(m) } };
    z.sessions.set(other.pubkey, other);
    // the taker still holds the fetch note from the restart check: it changes hands
    const note = myNote();
    const t = myJob();
    me.items.splice(me.items.indexOf(note), 1);
    db.prepare("UPDATE player_items SET pubkey = ? WHERE id = ?").run(other.pubkey, note.rowId);
    other.items.push(note);
    await z.grantItem(other, JOB_FIND, { condition: 100, journalId: note.journalId }); // the note and its find change hands together
    assert.match(await jobs.handIn(z, me), /no note of his/, 'the taker without it has nothing to hand in');
    assert.match(await jobs.handIn(z, other), /You keep/, 'whoever holds it is paid');
    assert.equal(z.jobsTaken.has(note.journalId), false, 'and it is settled');
    assert.equal(t.by, me.pubkey, 'though the keeper wrote it for the one who took it');
    // a hunt note's kill counts for whoever carries it at the kill
    const h = board('hunt');
    await jobs.take(z, other, h);
    const hn = other.items.find((c) => c.itemId === JOB_NOTE);
    other.items.splice(other.items.indexOf(hn), 1); me.items.push(hn);
    db.prepare("UPDATE player_items SET pubkey = ? WHERE id = ?").run(me.pubkey, hn.rowId);
    const c = z.creatures.get(h.target);
    jobs.noteKill(z, other, c.id, c.templateId, c.roomId);
    assert.equal(z.jobsTaken.get(hn.journalId).done, undefined, 'not by the one without the note');
    jobs.noteKill(z, me, c.id, c.templateId, c.roomId);
    assert.equal(z.jobsTaken.get(hn.journalId).done, true, 'by the one holding it');
    // instanced paper, never a book
    assert.equal(z.stackable(JOB_NOTE, null, hn.journalId), false, 'each note its own');
    const src = readFileSync(join(root, 'src', 'settle.ts'), 'utf8'); // the kill's book is chosen where the kill is settled
    assert.match(src, /killer\.items\.find\(\(c\) => c\.journalId && !NOT_A_BOOK\.has\(c\.itemId\)\)/, 'the kill-logger does not take a note for a journal');
    z.sessions.delete(other.pubkey);
  }
  // THE CARGO IS BOUND TO ITS NOTE: two jobs side by side, the wrong parcel or find refused
  {
    while (me.items.some((c) => c.itemId === JOB_NOTE)) await jobs.drop(z, me); // empty hands to start
    const take = async (kind, test = () => true) => { for (let i = 0; i < 400; i++) { const j = board(kind); if (test(j)) { if (kind === 'carry') at(j.from); else at(gate); const said = await jobs.take(z, me, j); if (/scrap of paper/.test(said)) return j; } } throw new Error('could not take ' + kind); };
    // an abandoned carry's parcel does not settle another carry
    const a = await take('carry');
    const parcelA = me.items.find((c) => c.itemId === JOB_PARCEL);
    await jobs.drop(z, me);
    const b = await take('carry');
    const parcelB = me.items.find((c) => c.itemId === JOB_PARCEL && c !== parcelA);
    me.items.splice(me.items.indexOf(parcelB), 1);
    db.prepare("DELETE FROM player_items WHERE id = ?").run(parcelB.rowId);
    at(b.to);
    assert.match(await jobs.handIn(z, me), /haven't got the parcel this note is for/, 'an old parcel is not this one');
    await jobs.drop(z, me);
    // a find from one fetch does not settle another, even in the lockbox
    const f1 = await take('fetch');
    const id1 = myNote().journalId;
    const note1 = myNote();
    me.items.splice(me.items.indexOf(note1), 1);
    db.prepare("UPDATE player_items SET container = 'lockbox' WHERE id = ?").run(note1.rowId); // set aside, still live
    const f2 = await take('fetch', (j) => j.room !== f1.room);
    await z.grantItem(me, JOB_FIND, { condition: 100, journalId: id1 }); // the first job's find
    at(gate);
    const paidBefore = owned();
    const said = await jobs.handIn(z, me);
    assert.match(said, /You keep/, 'the first job is settled by its own find: ' + said);
    assert.equal(z.jobsTaken.has(id1), false, 'the first job, from the lockbox note');
    assert.equal(z.jobsTaken.get(myNote().journalId)?.job.id, f2.id, 'the second still open: its find was never brought');
    assert.match(await jobs.handIn(z, me), /haven't brought it/, 'the first find did not settle the second');
    assert.ok(owned() > paidBefore);
    // the bound find survives a restart lying where it was laid
    await z.persist();
    const back = new ZoneDO(state, env); await back.init('door');
    assert.ok((back.groundInstances.get(f2.room) ?? []).some((g) => g.itemId === JOB_FIND && g.journalId === myNote().journalId), 'the find is still there after a restart');
    await jobs.drop(z, me);
  }
  // A FAILED PAYOUT IS FINISHED ON THE NEXT TRY, ONCE, EVEN ACROSS A RESTART
  {
    const j = board('cull');
    at(gate);
    await jobs.take(z, me, j);
    const id = myNote().journalId;
    myJob().count = j.n;
    faults.failPay = id + ':1'; // the second unit of pay fails
    await assert.rejects(jobs.handIn(z, me), /D1 went away/);
    assert.equal(has(JOB_NOTE), 0, 'the note was taken');
    const units = () => db.prepare("SELECT count(*) n FROM player_items WHERE id LIKE ?").get(id + ':%').n;
    assert.equal(units(), 0, 'all of it is paid or none: one that fails takes the rest back with it');
    await z.persist();
    const back = new ZoneDO(state, env); await back.init('door');
    assert.ok(back.jobsTaken.get(id)?.settling, 'what is owed survives the restart');
    const said = await jobs.handIn(back, me);
    assert.match(said, /He pays you/, 'the retry pays: ' + said);
    const owedN = j.goods.reduce((a, [, n]) => a + n, 0);
    assert.equal(units(), owedN, 'exactly what was owed, no more');
    assert.equal(back.jobsTaken.has(id), false, 'and it is settled');
    assert.match(await jobs.handIn(back, me), /no note of his/, 'nothing left to pay');
    z.jobsTaken.delete(id); // the world before the restart is gone; this test goes on with its copy
  }
  // THE MAP IS INKED IN BATCHES; THE FARTHER GATE PAYS MORE AT FIVE STARS TOO
  {
    let j; for (let i = 0; i < 400 && !(j && j.region === 'mountain'); i++) j = board('witness');
    at(gate);
    await jobs.take(z, me, j);
    myJob().done = true;
    myJob().job.pay = 'map'; // a note written before the word still pays its map
    faults.batches = 0;
    assert.match(await jobs.handIn(z, me), /draws the mountain onto a surveyor's map/);
    const rooms = [...z.world.rooms.values()].filter((r) => r.region === 'mountain').length;
    assert.equal(faults.batches, Math.ceil(rooms / 100), 'the ink in batches, not one write a room');
    let f; for (let i = 0; i < 400 && !(f && f.bonusTo); i++) f = board('fetch');
    await jobs.take(z, me, f);
    myJob().job.diff = 5;
    await z.grantItem(me, JOB_FIND, { condition: 100, journalId: myNote().journalId });
    at(f.bonusTo);
    assert.match(await jobs.handIn(z, me), /You keep[\s\S]*For the farther walk he adds/, 'the longer walk is paid on top');
  }
  // TWO NOTES, TWO ROWS (2026-12-08: a done hunt set aside in the lockbox and a fresh
  // gather in the pack; both rows read as the gather, and hand in paid the hunt)
  {
    for (const c of me.items.filter((x) => x.itemId === JOB_NOTE)) await jobs.drop(z, me, c.journalId);
    db.prepare("DELETE FROM player_items WHERE pubkey = ? AND item_id = ?").run(me.pubkey, JOB_NOTE);
    z.jobsTaken.clear();
    at(gate);
    const key = jobs.boardKeyAt(z, gate);
    const box = (note) => { me.items.splice(me.items.indexOf(note), 1); db.prepare("UPDATE player_items SET container = 'lockbox' WHERE id = ?").run(note.rowId); };
    const press = async (zone, action, row) => {
      told.length = 0; me.bountying = true;
      await gateMod.handleBounty(zone, me, { v: 0, t: 'bounty', action, row });
      return told.map((m) => { try { return JSON.parse(m); } catch { return {}; } }).find((f) => f.t === 'bounty');
    };
    const pair = async () => {
      let hunt, gather;
      for (let i = 0; i < 3000 && !(hunt && gather); i++) { const b = jobs.postBoard(z, key, now); hunt = b.find((j) => j.kind === 'hunt'); gather = b.find((j) => j.kind === 'gather'); }
      assert.ok(hunt && gather, 'a board with both');
      z.jobBoards.get(key).next = Date.now() + 3_600_000;
      await jobs.take(z, me, hunt);
      const hn = myNote(); z.jobsTaken.get(hn.journalId).done = true; box(hn);
      const before = await press(z, 'job-take', gather.id);
      assert.match(before.note, /scrap of paper/, 'work set aside in the lockbox does not stop you taking more');
      db.prepare("DELETE FROM player_items WHERE pubkey = ? AND item_id = ?").run(me.pubkey, gather.target); // none of it yet, whatever earlier work paid
      me.items = me.items.filter((c) => c.itemId !== gather.target);
      return { hunt, gather, h: hn.journalId, g: myNote().journalId };
    };
    const rows = (f) => Object.fromEntries(f.notes.map((n) => [n.id, n.line]));
    for (const how of ['as posted', 'after the board turns over', 'after a restart']) {
      const p = await pair();
      let zone = z;
      if (how === 'after the board turns over') {
        for (let i = 0; i < 50; i++) if (!jobs.postBoard(z, key, now).some((j) => [p.hunt.id, p.gather.id].includes(j.id))) break;
        z.jobBoards.get(key).next = Date.now() + 3_600_000;
      }
      if (how === 'after a restart') { await z.persist(true); zone = new ZoneDO(state, env); await zone.init('door'); zone.sessions.set(me.pubkey, me); }
      const f = await jobs.boardFrame(zone, me);
      assert.deepEqual(rows(f), { [p.h]: jobs.jobLine(zone, p.hunt), [p.g]: jobs.jobLine(zone, p.gather) }, how + ': each note reads as its own work');
      if (how !== 'after the board turns over') {
        assert.equal(f.jobs.find((j) => j.id === p.hunt.id).note, p.h, how + ': the hunt posting is the hunt note');
        assert.equal(f.jobs.find((j) => j.id === p.gather.id).note, p.g, how + ': the gather posting is the gather note');
      } else assert.ok(f.jobs.every((j) => !j.note), how + ': neither is posted, both are still rows');
      const no = await press(zone, 'job-hand', p.g);
      assert.match(no.note, /He wants/, how + ': handing in the unfinished gather is refused');
      assert.ok(zone.jobsTaken.has(p.h) && zone.jobsTaken.has(p.g), how + ': and the hunt is not touched');
      const yes = await press(zone, 'job-hand', p.h);
      assert.match(yes.note, /hears you out/, how + ': the hunt row pays the hunt');
      assert.deepEqual(Object.keys(rows(yes)), [p.g], how + ': and the gather is still yours');
      assert.match((await press(zone, 'job-hand', p.h)).note, /not holding that note/, how + ': paid once');
      assert.match((await press(zone, 'job-drop', p.g)).note, /tear/, how + ': the gather row drops the gather');
      assert.equal(zone.jobsTaken.size, 0);
      z.jobsTaken.clear();
    }
    // drop on the boxed row tears up the boxed note only; nothing named does nothing
    {
      const p = await pair();
      assert.match((await press(z, 'job-drop', '')).note, /not holding that note/);
      assert.match((await press(z, 'job-drop', p.h)).note, /tear/);
      assert.ok(!z.jobsTaken.has(p.h) && z.jobsTaken.has(p.g), 'the boxed hunt only');
      assert.equal(db.prepare("SELECT count(*) n FROM player_items WHERE pubkey = ? AND item_id = ?").get(me.pubkey, JOB_NOTE).n, 1, 'and only its paper');
      await jobs.drop(z, me);
    }
    // a payment that broke off keeps its own row: the other note neither finishes it nor is paid for it
    {
      const p = await pair();
      faults.failPay = p.h + ':0';
      await assert.rejects(jobs.handIn(z, me, p.h), /D1 went away/);
      await z.persist(true);
      const back = new ZoneDO(state, env); await back.init('door'); back.sessions.set(me.pubkey, me);
      const f = await jobs.boardFrame(back, me);
      assert.match(f.notes.find((n) => n.id === p.h).progress, /still owes you/, 'what is owed is still on the board');
      assert.match((await press(back, 'job-hand', p.g)).note, /He wants/, 'the gather row is the gather');
      assert.ok(back.jobsTaken.get(p.h).settling, 'and the hunt is still owed');
      assert.match((await press(back, 'job-drop', p.h)).note, /still owed for it/, 'what is owed cannot be torn up');
      assert.match((await press(back, 'job-hand', p.h)).note, /hears you out[\s\S]*(pays you|Off his shelf he hands you)/, 'the hunt row finishes the hunt');
      assert.ok(!back.jobsTaken.has(p.h) && back.jobsTaken.has(p.g), 'once, and the gather still open');
      z.jobsTaken.clear();
      db.prepare("DELETE FROM player_items WHERE pubkey = ? AND item_id = ?").run(me.pubkey, JOB_NOTE);
      me.items = me.items.filter((c) => c.itemId !== JOB_NOTE);
    }
    // typed, the same choice: by the posting's number or a word off the note
    {
      const p = await pair();
      const txt = await jobs.cmdJob(z, me, '', true);
      assert.match(txt, /With more than one note, say which/);
      for (const bare of ['hand in', 'hand in note', 'drop']) { // 2026-12-08: bare, it settled whichever was ready
        const asked = await jobs.cmdJob(z, me, bare, true);
        assert.ok(/say which/.test(asked) && asked.includes(jobs.jobLine(z, p.hunt)) && asked.includes(jobs.jobLine(z, p.gather)), bare + ' asks which of the two: ' + asked);
        assert.ok(z.jobsTaken.has(p.h) && z.jobsTaken.has(p.g), 'and touches neither');
      }
      const num = (j) => z.jobBoards.get(key).jobs.findIndex((x) => x.id === j.id) + 1;
      assert.match(await jobs.cmdJob(z, me, 'hand in ' + num(p.gather), true), /He wants/, 'by number: the gather');
      assert.ok(z.jobsTaken.has(p.h));
      assert.match(await jobs.cmdJob(z, me, 'hand in zzz', true), /no note for that/);
      assert.match(await jobs.cmdJob(z, me, 'hand in dead', true), /hears you out/, 'by a word: the hunt');
      assert.match(await jobs.cmdJob(z, me, 'hand in', true), /He wants/, 'with one left it needs no naming');
      assert.match(await jobs.cmdJob(z, me, 'drop ' + num(p.gather), true), /tear/);
      assert.equal(z.jobsTaken.size, 0);
    }
  }
  // HARD MEANS HARD, AND THERE IS MORE THAN ONE WAY TO IT (2026-12-08): the old bars
  // gave a dire wolf four dots, and no boss was ever posted
  {
    const wipe = () => {
      z.jobsTaken.clear(); z.jobBoards.clear();
      db.prepare("DELETE FROM player_items WHERE pubkey = ?").run(me.pubkey); me.items = [];
      for (const list of z.groundInstances.values()) for (let i = list.length - 1; i >= 0; i--) if (list[i].itemId === JOB_FIND) list.splice(i, 1);
    };
    // the race above kills whatever beast it drew, the king too: the hard boards need the world whole
    if (slain) { z.creatures.set(slain.id, slain); z.noteCreaturesChanged(); }
    wipe(); at(gate);
    const keys = [...new Set([...z.world.entryRooms].map((g) => jobs.boardKeyAt(z, g)))];
    const T = (id) => z.world.mobTemplates.get(id);
    const spawn = (templateId, roomId) => { const c = { id: 't-' + templateId, templateId, roomId, home: roomId, hp: T(templateId).max_hp, hunger: 0, grudges: [], target: null, nextWanderAt: now + 9e9 }; z.creatures.set(c.id, c); z.noteCreaturesChanged(); return c; };
    const added = [spawn('dire-wolf', 'the-deer-lawn'), spawn('the-chain-breaker', 'the-boar-ground'), spawn('rat-king', 'the-deer-lawn')];
    const ways = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() }, hunted = new Map(), sample = new Map();
    let boards = 0, spread = 0, hard = 0, keyed = 0;
    for (let i = 0; i < 90; i++) for (const k of keys) {
      const b = jobs.postBoard(z, k, now);
      boards++;
      assert.deepEqual(b.map((j) => j.diff), b.map((j) => j.diff).sort(), 'easiest first');
      if (b.some((j) => j.diff === 1) && b.some((j) => j.diff >= 4) && b.filter((j) => j.diff === 2 || j.diff === 3).length === 2) spread++;
      const named = [...z.jobBoards.values()].flatMap((x) => x.jobs).flatMap((j) => [...(j.kind === 'hunt' ? [j.target] : []), ...(j.parts ?? []).flatMap((p) => p.id ?? [])]);
      assert.equal(new Set(named).size, named.length, 'no beast is named on two postings, alone or with others');
      const alive = (id, region) => [...z.creatures.values()].filter((c) => c.hp > 0 && c.templateId === id && z.regionOf(c.roomId) === region).length;
      for (const j of b) {
        const how = j.lair ? 'lair' : j.any ? 'any' : j.kind;
        ways[j.diff].add(how);
        if (!sample.has(how + j.diff)) sample.set(how + j.diff, jobs.jobLine(z, j));
        if (j.kind === 'hunt') { const c = z.creatures.get(j.target); hunted.set(c.templateId, j.diff); if (T(c.templateId).is_boss) assert.equal(j.diff, 5, 'a boss is five'); else assert.ok(j.diff <= 4, 'and nothing else alone is'); }
        if (j.kind === 'cull' && !j.any) assert.ok(j.n >= 2 && j.n <= alive(j.target, j.region) / 2, 'never more than half of what is alive');
        if (j.any) assert.ok(j.any.length > 1 && j.n <= j.any.reduce((a, id) => a + alive(id, j.region), 0) / 2, 'nor of all of them together');
        for (const p of j.parts ?? []) if (p.tmpl && !p.id) assert.ok(p.n <= alive(p.tmpl, j.region) / 2, 'nor on a note of several');
        paysRight(j); if (j.kind !== 'witness' && j.diff >= 3) { hard++; if (j.goods.some(([id]) => id.endsWith('-key'))) keyed++; }
        if (j.parts?.some((p) => p.id && T(z.creatures.get(p.id).templateId).is_boss)) assert.ok(j.twice && j.parts.length === 2, 'a boss shares a note only with its equals');
        if (j.lair) assert.ok([...z.creatures.values()].some((c) => c.home === j.room && c.roomId === j.room), 'something is at home in the lair');
      }
    }
    if (process.env.SHOW) { for (const [k, v] of [...sample].sort((a, b) => a[0].slice(-1) - b[0].slice(-1))) console.log(k.slice(-1), k.slice(0, -1).padEnd(8), v); console.log(Object.fromEntries(hunted), { boards, spread, hard, keyed }); }
    assert.equal(hunted.get('dire-wolf'), 3, 'a dire wolf is a three');
    assert.equal(hunted.get('the-chain-breaker'), 4, 'the chain-breaker is a four');
    assert.ok(!hunted.has('rat-king'), 'what an event brings is not posted: it goes when the event does');
    assert.ok([...hunted.keys()].filter((id) => T(id).is_boss).length >= 4, 'bosses are hunted: ' + [...hunted.keys()]);
    assert.ok(hunted.has('forgotten-king') || hunted.has('drowned-god') || hunted.has('marrow-king'), 'the old fortress too');
    for (const d of [1, 2, 3, 4, 5]) assert.ok(ways[d].size >= 3, d + ' dots can be had more than one or two ways: ' + [...ways[d]]);
    assert.ok(ways[5].has('lair') && ways[5].has('any') && ways[5].has('several') && ways[5].has('hunt'), 'five dots by a boss, by numbers, by several or into a lair: ' + [...ways[5]]);
    assert.ok(spread > boards * 0.9, `nearly every board has an easy one, a hard one and two between (${spread} of ${boards})`);
    assert.ok(keyed > hard * 0.7, `the hard ones mostly pay a key (${keyed} of ${hard})`);

    // HIS STOCK IS PUT BY FOR THE NOTE (2026-12-08: one bar set aside for a posting was
    // paid to two who did it, and a note torn up never gave its bar back)
    const bKey = jobs.boardKeyAt(z, gate);
    const shop = gateMod.shopOf(z, gate); // this gate's region shop (5.1)
    const iron = () => gateMod.matLeft(z, shop, 'iron');
    const up = (job) => { const j = { id: 'ir', by: 'keeper', kind: 'cull', region: 'wood', target: 'grey-wolf', n: 2, diff: 1, pay: 'shelf', goods: [['iron', 1]], ...job }; z.jobBoards.set(bKey, { v: jobs.BOARD_V, jobs: [j], next: Date.now() + 9e6, done: {}, seen: {} }); return j; };
    const stock = (n) => z.fenceMats.set(gateMod.shopKey(shop, 'iron'), { n, at: Date.now() });
    const wolves = (who) => { for (const id of ['w1', 'w2']) jobs.noteKill(z, who, id, 'grey-wolf', 'the-deer-lawn'); };
    const bars = (who) => db.prepare("SELECT count(*) n FROM player_items WHERE pubkey = ? AND item_id = 'iron'").get(who.pubkey).n;
    const boardPay = async (who = me) => [jobs.boardLines(z, who)[1], (await jobs.boardFrame(z, who)).jobs[0].pay];
    const pal = { pubkey: 'pal', name: 'Pal', roomId: gate, items: [], away: false, hp: 100, maxHp: 100, ws: { send: () => {} } };
    z.sessions.set(pal.pubkey, pal);
    wipe(); stock(2);
    let ij = up();
    for (const said of await boardPay()) assert.match(said, /forge iron, off his shelf/, 'text and window both name it');
    assert.equal(iron(), 2, 'a posting alone takes nothing off the shelf');
    await jobs.take(z, me, ij); assert.equal(iron(), 1, 'the first note puts one by');
    await jobs.take(z, pal, ij); assert.equal(iron(), 0, 'the second its own');
    for (const said of await boardPay()) assert.match(said, /forge iron, off his shelf/, 'whoever has it on a note reads what the note says');
    const third = { ...pal, pubkey: 'third', items: [] }; z.sessions.set(third.pubkey, third);
    for (const said of await boardPay(third)) assert.match(said, /food from his stores/, 'none left: it now offers food');
    assert.match(await jobs.take(z, third, ij), /gone off the shelf, so it pays food/, 'and says so to the third');
    for (const who of [me, pal, third]) wolves(who);
    assert.match(await jobs.handIn(z, me), /Off his shelf he hands you a bar of forge iron/);
    assert.match(await jobs.handIn(z, pal), /Off his shelf he hands you a bar of forge iron/);
    assert.match(await jobs.handIn(z, third), /He pays you/);
    assert.deepEqual([bars(me), bars(pal), bars(third), iron()], [1, 1, 0, 0], 'two bars off the shelf, two bars paid');
    // every way a note ends unpaid gives it back, once
    for (const how of ['dropped', 'lapsed', 'dropped after a restart', 'lost']) {
      wipe(); stock(2); z.creatures.set(added[0].id, added[0]);
      ij = up(how === 'lost' ? { kind: 'hunt', target: added[0].id, name: 'a dire wolf' } : {});
      await jobs.take(z, me, ij); assert.equal(iron(), 1);
      let zone = z;
      z.jobBoards.get(bKey).next = now - 1; jobs.tickJobs(z, now);
      assert.equal(iron(), 1, how + ': the board coming down leaves the note its own');
      if (how === 'dropped') await Promise.all([jobs.drop(z, me), jobs.drop(z, me)]);
      if (how === 'lapsed') jobs.tickJobs(z, Date.now() + JOB_KEEP_MS + 1);
      if (how === 'lost') { z.creatures.delete(added[0].id); assert.match(await jobs.handIn(z, me), /nothing to pay/); }
      if (how === 'dropped after a restart') { await z.persist(true); zone = new ZoneDO(state, env); await zone.init('door'); zone.sessions.set(me.pubkey, me); await jobs.drop(zone, me); }
      assert.equal(gateMod.matLeft(zone, shop, 'iron'), 2, how + ': back on the shelf');
      assert.equal(bars(me), 0);
    }
    // a payment that breaks off is finished once, and the shelf is charged once
    wipe(); stock(3);
    ij = up({ diff: 2, goods: [['iron', 2]] });
    await jobs.take(z, me, ij); wolves(me);
    const iid = myNote().journalId;
    faults.failPay = iid + ':1';
    await assert.rejects(jobs.handIn(z, me), /D1 went away/);
    await z.persist(true);
    { const back = new ZoneDO(state, env); await back.init('door'); back.sessions.set(me.pubkey, me);
      jobs.tickJobs(back, Date.now() + JOB_KEEP_MS + 1);
      assert.match(await jobs.drop(back, me, iid), /still owed for it/);
      assert.equal(bars(me), 0, 'neither, when one of them broke');
      assert.match(await jobs.handIn(back, me), /Off his shelf he hands you/);
      assert.match(await jobs.handIn(back, me), /no note of his/);
      assert.deepEqual([bars(me), gateMod.matLeft(back, shop, 'iron')], [2, 1], 'two paid, two off the shelf'); }
    z.sessions.delete('pal'); z.sessions.delete('third'); z.creatures.set(added[0].id, added[0]);

    // WORK DONE CHANGES THE SHELF (audit 7.2, 2026-12-23): a parcel comes off one shelf and goes on the other
    { const far = [...z.world.entryRooms].find((g) => gateMod.shopOf(z, g) !== shop), there = gateMod.shopOf(z, far);
      const wood = (sh) => gateMod.matLeft(z, sh, 'split-wood'), set = (sh, n) => z.fenceMats.set(gateMod.shopKey(sh, 'split-wood'), { n, at: Date.now() });
      const parcel = () => up({ kind: 'carry', target: undefined, n: undefined, from: gate, to: far, pay: 'food', goods: undefined, load: ['split-wood', 3] });
      wipe(); at(gate); set(shop, 10); set(there, 1);
      await jobs.take(z, me, parcel()); assert.deepEqual([wood(shop), wood(there)], [7, 1], 'packed off this shelf');
      await jobs.drop(z, me); assert.deepEqual([wood(shop), wood(there)], [10, 1], 'torn up: back where it was, once');
      wipe(); await jobs.take(z, me, parcel()); at(far);
      assert.match(await jobs.handIn(z, me), /puts split wood on a shelf that had next to none/);
      assert.deepEqual([wood(shop), wood(there)], [7, 4], 'delivered: on the far shelf');
      wipe(); at(gate); set(shop, 2);
      await jobs.take(z, me, parcel()); assert.equal(wood(shop), 2, 'nothing to pack: only a sealed parcel'); at(far);
      assert.match(await jobs.handIn(z, me), /looks at the seal/); assert.equal(wood(there), 4);
      // ...and what was gathered goes on the shelf of whoever asked for it
      wipe(); at(gate); set(shop, 2);
      await jobs.take(z, me, up({ kind: 'gather', target: 'split-wood', n: 2, pay: 'food', goods: undefined }));
      for (let i = 0; i < 2; i++) await z.grantItem(me, 'split-wood', { condition: 100 });
      assert.match(await jobs.handIn(z, me), /takes what you gathered/); assert.equal(wood(shop), 4, 'on the shelf, once');
      wipe(); at(gate); }

    // a board saved under the old ratings does not come back
    { const k = jobs.boardKeyAt(z, gate); jobs.postBoard(z, k, Date.now()); delete z.jobBoards.get(k).v; await z.persist(true);
      const back = new ZoneDO(state, env); await back.init('door'); assert.ok(!back.jobBoards.has(k), 'the old board is down'); }

    // SEVERAL ON ONE NOTE, written by hand so each case is the one meant
    const note = async (job) => { wipe(); const j = { id: 'zz', by: 'keeper', region: 'wood', pay: 'food', ...job }; z.jobBoards.set(jobs.boardKeyAt(z, gate), { jobs: [j], next: Date.now() + 9e6, done: {}, seen: {} }); assert.match(await jobs.take(z, me, j), /writes it out/); return j; };
    const wolf = z.creatures.get('t-dire-wolf'), bear = z.creatures.get('t-the-chain-breaker');
    const mixed = { kind: 'several', diff: 3, parts: [{ id: wolf.id, name: 'a dire wolf', n: 1 }, { tmpl: 'grey-wolf', name: 'a grey wolf', n: 2 }] };
    const m = await note(mixed);
    assert.equal(jobs.jobLine(z, m), 'He wants these put down in the wood: a dire wolf and 2 grey wolves.');
    jobs.noteKill(z, me, 'g1', 'grey-wolf', 'the-deer-lawn');
    jobs.noteKill(z, me, 'g2', 'grey-wolf', gate);
    assert.match(await jobs.handIn(z, me), /not all of it\. A dire wolf: still to do\. Grey wolves: 1 of 2\./, 'counted in its own country only');
    jobs.noteKill(z, me, 'g3', 'grey-wolf', 'the-deer-lawn');
    jobs.noteKill(z, me, 'g4', 'grey-wolf', 'the-deer-lawn');
    await z.persist(true);
    { const back = new ZoneDO(state, env); await back.init('door'); assert.deepEqual(back.jobsTaken.get(myNote().journalId).tally, [0, 2], 'the count survives a restart'); }
    jobs.noteKill(z, me, wolf.id, 'dire-wolf', 'the-deer-lawn'); z.creatures.delete(wolf.id);
    const three = JOB_FOOD_PAY[2];
    assert.match(await jobs.handIn(z, me), new RegExp('hears you out and nods\\. He drops[\\s\\S]*×' + three[1]), 'all of them: paid in full');
    // someone else kills the named one: the rest still pays, a dot less, and never the goods
    z.creatures.set(wolf.id, wolf);
    stock(2); await note({ ...mixed, pay: 'shelf', goods: [['iron', 1]] }); assert.equal(iron(), 1);
    z.creatures.delete(wolf.id);
    assert.match(await jobs.handIn(z, me), /A dire wolf: dead, and not by the hand/, 'the rest is still to do');
    for (const id of ['g5', 'g6']) jobs.noteKill(z, me, id, 'grey-wolf', 'the-deer-lawn');
    const less = await jobs.handIn(z, me);
    assert.match(less, /pays a little less for it/);
    assert.ok(less.includes(z.world.itemTemplates.get(JOB_FOOD_PAY[1][0]).name) && !/iron/.test(less), 'two dots of food: ' + less);
    assert.equal(iron(), 2, 'and the bar it would have paid is back on the shelf');
    // ...and off his own list it is a dot less of the same (2026-12-31); a dinner note still out when the pay went up is worth the new pay
    z.creatures.set(wolf.id, wolf); await note({ ...mixed, pay: 'goods', goods: JOB_KEEPER_PAY[2][2] }); z.creatures.delete(wolf.id);
    for (const id of ['g7', 'g8']) jobs.noteKill(z, me, id, 'grey-wolf', 'the-deer-lawn');
    { const said = await jobs.handIn(z, me); assert.match(said, /pays a little less for it[\s\S]*He pays you a bar of forge iron ×2[\s\S]*He adds a bloodroot poultice[\s\S]*He adds [^.]+×2/, said); }
    z.jobsTaken.set('job-old', { job: { id: 'old', by: 'keeper', kind: 'hunt', region: 'wood', target: bear.id, diff: 5, pay: 'food' }, at: Date.now(), by: me.pubkey });
    z.jobsTaken.set('job-owed', { job: { id: 'owd', by: 'keeper', kind: 'hunt', region: 'wood', target: bear.id, diff: 5, pay: 'food' }, at: Date.now(), by: me.pubkey, settling: { to: me.pubkey, said: '', take: [], pay: [], done: [] } });
    await z.persist(true);
    { const back = new ZoneDO(state, env); await back.init('door'); assert.deepEqual([back.jobsTaken.get('job-old').job.pay, back.jobsTaken.get('job-old').job.goods], ['goods', JOB_KEEPER_PAY[4][0]]); assert.equal(back.jobsTaken.get('job-owed').job.pay, 'food', 'what is owed already is as it was promised'); }
    z.jobsTaken.delete('job-old'); z.jobsTaken.delete('job-owed');
    // both named ones lost and nothing done: closed unpaid; a posting with a dead one cannot be taken
    z.creatures.set(wolf.id, wolf);
    const two = { kind: 'several', diff: 4, parts: [{ id: wolf.id, name: 'a dire wolf', n: 1 }, { id: bear.id, name: 'the chain-breaker', n: 1 }] };
    const tj = await note(two);
    z.creatures.delete(wolf.id);
    assert.match(await jobs.take(z, { ...me, pubkey: 'late', items: [] }, tj), /crossed that one off/);
    z.creatures.delete(bear.id);
    assert.match(await jobs.handIn(z, me), /They are dead, and not by your hand.*nothing to pay/);
    assert.equal(has(JOB_NOTE), 0, 'the note is burnt');
    // two great beasts: more for the second
    z.creatures.set(wolf.id, wolf); z.creatures.set(bear.id, bear);
    await note({ ...two, diff: 5, twice: true });
    jobs.noteKill(z, me, wolf.id, 'dire-wolf', 'x'); jobs.noteKill(z, me, bear.id, 'the-chain-breaker', 'x');
    assert.match(await jobs.handIn(z, me), /He pays you[\s\S]*For the second of them he adds/);
    // ANY OF THAT NAME, IN THAT COUNTRY (2026-12-29): a hunt that said "a snow hare" meant one hare of eight, and never said which
    const lawn = 'the-deer-lawn', twin = (id) => z.creatures.set(id, { ...wolf, id, roomId: lawn, home: lawn }), rid = [...z.creatures.values()].filter((c) => c.templateId === 'dire-wolf' && c.id !== wolf.id);
    for (const c of rid) z.creatures.delete(c.id);
    const one = { kind: 'hunt', diff: 3, target: wolf.id, tmpl: 'dire-wolf', name: 'a dire wolf' };
    twin('tw1'); const hj = await note(one); z.creatures.delete(wolf.id);
    assert.match(jobs.progressLine(z, myJob()), /still out there/, 'the one it was posted for is dead, and there is another');
    jobs.noteKill(z, me, 'tw1', 'dire-wolf', gate); assert.ok(!myJob().done, 'not one killed somewhere else');
    jobs.noteKill(z, me, 'tw1', 'dire-wolf', lawn); assert.ok(myJob().done); z.creatures.delete('tw1');
    assert.match(await jobs.handIn(z, me), /hears you out/);
    z.creatures.set(wolf.id, wolf); await note(one); z.creatures.delete(wolf.id); assert.match(await jobs.handIn(z, me), /That one is dead, and not by your hand/, 'none left');
    z.creatures.set(wolf.id, wolf); twin('tw1'); await note({ ...one, tmpl: undefined, manHunter: true }); jobs.noteKill(z, me, 'tw1', 'dire-wolf', lawn); assert.ok(!myJob().done, 'a man-hunter is that one and no other');
    const pair = { kind: 'several', diff: 4, parts: [wolf.id, 'tw1'].map((id) => ({ id, tmpl: 'dire-wolf', name: 'a dire wolf', n: 1 })) };
    // one of the two dead by another hand, and one alive: it said the rest were dead
    await note(pair); z.creatures.delete('tw1'); assert.match(jobs.progressLine(z, myJob()), /^Dire wolves: 0 of 2, and one is dead by another hand\.$/); twin('tw1');
    // two notes in the pack: the beast one of them names is that note's kill, whichever was written first
    await note(one); const loose = myJob(); { const { id, ...held } = one; z.jobsTaken.set('mh-note', { job: { ...held, id: 'mh', by: 'keeper', region: 'wood', pay: 'food', tmpl: undefined, manHunter: true }, at: Date.now(), by: me.pubkey }); }
    me.items.push({ rowId: 'mh-row', itemId: JOB_NOTE, serial: null, equipped: false, journalId: 'mh-note' });
    jobs.noteKill(z, me, wolf.id, 'dire-wolf', lawn); assert.ok(z.jobsTaken.get('mh-note').done && !loose.done, 'the man-hunter first'); me.items = me.items.filter((c) => c.rowId !== 'mh-row'); z.jobsTaken.delete('mh-note');
    for (const [a, b] of [['the old hookman', 'old hookmen'], ['a strand thief', 'strand thieves'], ['a roe deer', 'roe deer'], ['a cave crayfish', 'cave crayfish'], ['a swarm of red mites', 'swarms of red mites'], ['the Chalk Man', 'Chalk Men'], ['a man from Unthank', 'men from Unthank'], ['a grey wolf', 'grey wolves']])
      assert.equal(jobs.jobLine(z, { kind: 'several', by: 'keeper', region: 'wood', parts: [{ tmpl: 'x', name: a, n: 2 }] }), `He wants these put down in the wood: 2 ${b}.`);
    twin('tw2'); assert.equal(jobs.jobLine(z, await note(pair)), 'He wants these put down in the wood: 2 dire wolves.');
    jobs.noteKill(z, me, 'tw2', 'dire-wolf', lawn); z.creatures.delete('tw2'); assert.match(jobs.progressLine(z, myJob()), /^Dire wolves: 1 of 2\.$/);
    z.creatures.delete('tw1'); assert.match(jobs.progressLine(z, myJob()), /^Dire wolves: 1 of 2\.$/, 'the other will do'); 
    z.creatures.delete(wolf.id); assert.match(await jobs.handIn(z, me), /pays a little less/, 'one, and no more to be had');
    z.creatures.set(wolf.id, wolf); for (const c of rid) z.creatures.set(c.id, c);
    // what is wanted is said in words, and the second place says when
    for (const [name, n, said] of [['a handful of scrap iron', 3, 'three handfuls of scrap iron'], ['a few limpets', 2, 'two lots of limpets'], ['windfall pears', 2, 'two lots of windfall pears'], ['a knucklebone rosary', 2, 'two knucklebone rosaries'], ['a tooth off the summit', 2, 'two teeth off the summit'], ['a hoof fungus', 3, 'three hoof funguses'], ["a crab's claw", 2, "two crab's claws"], ['a bundle of split wood', 1, 'a bundle of split wood']]) assert.equal(jobs.manyOf(name, n), said);
    assert.match(jobs.jobLine(z, { kind: 'witness', by: 'keeper', region: 'wood', room: lawn, also: lawn, cond: 'night' }), /, by night and tell him what you saw\. See .*, in the wood, by night as well, for more\.$/);
    // THE LAKE IS SHUT: nobody asks for a fish that is only caught off the boat, and one already asked for comes down (2026-12-29)
    { const key = 'at:the-boat-keeper', asks = () => { const got = new Set(); for (let i = 0; i < 60; i++) for (const j of jobs.postBoard(z, key, Date.now())) got.add(j.target); return got; };
      const had = z.jobBoards.get(key), ice = z.events.get('lakeice'); z.events.delete('lakeice');
      assert.ok(asks().has('lake-char'), 'open water');
      let up2; do up2 = jobs.postBoard(z, key, Date.now()); while (!up2.some((j) => j.target === 'lake-char'));
      z.events.set('lakeice', { phase: 'active', until: Number.MAX_SAFE_INTEGER });
      const now2 = jobs.boardOf(z, key); assert.ok(now2.length && !now2.some((j) => j.target === 'lake-char'), 'down, and something else up');
      assert.ok(!asks().has('lake-char'));
      if (ice) z.events.set('lakeice', ice); else z.events.delete('lakeice'); if (had) z.jobBoards.set(key, had); else z.jobBoards.delete(key); }
    // ANY KIND: rare blood counts with its line, other things do not
    await note({ kind: 'cull', diff: 5, any: ['grey-wolf', 'coyote'], n: 3 });
    jobs.noteKill(z, me, 'a', 'dire-wolf', 'the-deer-lawn'); jobs.noteKill(z, me, 'b', 'coyote', 'the-deer-lawn'); jobs.noteKill(z, me, 'c', 'roe-deer', 'the-deer-lawn');
    assert.equal(myJob().count, 2);
    assert.match(jobs.progressLine(z, myJob()), /2 of 3/);
    jobs.noteKill(z, me, 'd', 'grey-wolf', 'the-deer-lawn');
    assert.match(await jobs.handIn(z, me), /hears you out/);
    // WHAT IS HAPPENING MAKES WORK (event-jobs.ts, 2026-12-29): up while it is so, down when it is not, and paid
    {
      const real = Date.now, H = 3_600_000, day = Math.floor(real() / (4 * H)) * 4 * H, wasEv = new Map(z.events), boards = new Map(z.jobBoards), wasRoom = me.roomId; let t = day + H / 2;
      const on = (id, bands, phase = 'active') => z.events.set(id, { phase, until: Number.MAX_SAFE_INTEGER, ...(bands ? { bands } : {}) }), off = (...ids) => { for (const id of ids) z.events.delete(id); };
      const ev = (key, which) => jobs.boardOf(z, key, Date.now()).find((j) => j.ev === which), all = () => ['road', 'out', 'wood', 'crossing', 'mountain', 'north'].flatMap((k) => jobs.boardOf(z, k, Date.now()).filter((j) => j.ev).map((j) => [k, j]));
      const fresh = () => { z.jobBoards.clear(); };
      const hold = async (j) => { me.roomId = gate; await note({ ...j, id: 'zz', by: 'keeper', ev: undefined }); const h = myJob(); h.job.ev = j.ev; h.job.by = j.by; return h; };
      Date.now = () => t;
      try {
        off('fever', 'fever-strand', 'fever-hill', 'fever-fortress', 'cold', 'fog', 'wind', 'rut', 'latehome', 'hurdle', 'rain', 'snow'); fresh();
        assert.deepEqual(all(), [], 'a plain day: nothing but the boards'); assert.equal(ev('at:the-reeve', 'cold'), undefined);
        // the fever
        on('fever'); const rats = ev('wood', 'fever'); assert.ok(rats, 'rats wanted'); assert.equal(jobs.jobLine(z, rats), `${rats.say} ${rats.why}`); assert.ok(!all().some(([k, j]) => j.ev === 'fever' && k !== 'wood'), 'on its own ground only');
        const linen = all().filter(([, j]) => j.ev === 'linen'); assert.ok(linen.length, 'and linen sent'); for (const [k, j] of linen) { assert.equal(z.world.rooms.get(j.from).region, k); assert.equal(z.world.rooms.get(j.to).region, 'wood'); assert.match(jobs.jobLine(z, j), /^A sealed parcel, taken up at .* and handed in at .*\. It is clean linen\./); }
        const same = ev('wood', 'fever'); assert.equal(same.id, rats.id, 'one posting, not one a look');
        // the fever is somewhere else now: the linen goes there, and not to where it was
        off('fever'); on('fever-hill'); for (const [, j] of all().filter(([, x]) => x.ev === 'linen')) assert.equal(z.world.rooms.get(j.to).region, 'mountain'); assert.ok(all().some(([, j]) => j.ev === 'linen')); off('fever-hill'); on('fever'); ev('wood', 'fever');
        // once each while it lasts, however often the board is written; and again the next time there is one
        { const turn = () => { z.jobBoards.delete('wood'); const j = ev('wood', 'fever'); return [j, (z.jobBoards.get('wood').done[me.pubkey] ?? []).includes(j.id)]; };
          const [first, had] = turn(); assert.ok(!had); me.roomId = 'the-withy-hut'; z.jobsTaken.clear(); me.items = []; assert.match(await jobs.take(z, me, first), /writes it out/); const [next, now3] = turn(); assert.notEqual(next.id, first.id); assert.ok(now3, 'written again, and taken already'); z.jobsTaken.clear(); me.items = []; assert.match(await jobs.take(z, me, next), /taken that one already/);
          jobs.tickJobs(z, t); assert.ok(turn()[1], 'still on'); off('fever'); jobs.tickJobs(z, t); on('fever'); assert.ok(!turn()[1], 'another fever, and another chance'); me.roomId = wasRoom; }
        off('fever'); assert.ok(!ev('wood', 'fever') && !all().some(([, j]) => j.ev === 'linen'), 'down when it lifts');
        // the rut
        on('rut'); const stag = ev('wood', 'rut'); assert.ok(stag); await hold(stag); jobs.noteKill(z, me, 'x1', 'wood-stag', 'the-deer-lawn'); assert.match(await jobs.handIn(z, me), /pays you a warden's key[\s\S]*a bar of forge iron/); off('rut'); assert.ok(!ev('wood', 'rut'));
        // the red moon: only what is killed under it, and nothing once it is down
        const cyc = (f) => { for (let i = 0; i < 4000; i++) if (f(day + i * 4 * H)) return day + i * 4 * H; throw new Error('never'); };
        const red = cyc((x) => isBloodMoon(x + 2.5 * H)); t = red + 1.9 * H; fresh(); assert.ok(!ev('mountain', 'blood'), 'not by day'); t = red + 2.5 * H; fresh();
        const blood = ev('mountain', 'blood'); assert.ok(blood && blood.until === red + 4 * H); assert.match(jobs.jobLine(z, blood), /^The moon is red\. He wants (two|three) of what hunts on the mountain put down before it sets, any mix of .+ and .+\.$/); assert.ok(blood.diff >= 1 && blood.diff <= 5);
        await hold(blood); const bn = myJob(), hill = [...z.world.rooms.values()].find((r) => r.region === 'mountain').id; jobs.noteKill(z, me, 'x2', blood.any[0], hill); assert.equal(bn.count, 1);
        let reds = 0; for (const k of ['road', 'out', 'wood', 'crossing', 'mountain', 'north']) { const j = ev(k, 'blood'); if (!j) continue; reds++; const kinds = j.any.length, line = jobs.jobLine(z, j); assert.equal(/any mix of/.test(line), kinds > 1, line); assert.equal(j.goods.some(([id]) => id.endsWith('-key')), j.diff > 1, 'a key is not for a one'); } assert.ok(reds >= 3, 'most countries ask: ' + reds);
        t = red + 4 * H + 1000; jobs.noteKill(z, me, 'x3', blood.any[0], hill); assert.equal(bn.count, 1, 'the sun is up'); told.length = 0; jobs.tickJobs(z, t); assert.ok(![...z.jobsTaken.values()].includes(bn)); assert.ok(told.some((m) => /"The moon has gone down.+The keeper's note catches light by itself/.test(m)), 'and they are told');
        t = red + 2.5 * H; await hold(blood); for (let i = 0; i < blood.n; i++) jobs.noteKill(z, me, 'y' + i, blood.any[0], hill); t = red + 5 * H; jobs.tickJobs(z, t); assert.match(await jobs.handIn(z, me), /hears you out/, 'done in time is paid whenever');
        // the eels, on their one night
        const dark = cyc((x) => moonPhase(x + 2.5 * H) === 6); t = dark + 2.5 * H; fresh(); const eels = ev('crossing', 'eels'); assert.ok(eels); assert.equal(jobs.jobLine(z, eels), 'He wants four pale eels. There is no moon, and tonight they run.'); t = dark + 4.1 * H; assert.ok(!ev('crossing', 'eels'));
        // a hard cold: wood, before dark
        t = day + H / 2; fresh(); on('cold', ['north']); { townMod.putTallow(z, 0); const st = z.country.places.unthank.n; st.wood = townMod.KEEPS.wood; assert.ok(!ev('at:the-reeve', 'cold'), 'no room for it, and none asked for'); st.wood = 10; assert.ok(ev('at:the-reeve', 'cold')); fresh(); } const wood = ev('at:the-reeve', 'cold'); assert.ok(wood && wood.until === day + 2 * H); assert.equal(z.jobBoards.get('at:the-reeve').jobs.filter((j) => j.target === 'split-wood').length, 1, 'not asked for twice');
        await hold(wood); const wn = myJob(); t = day + 2 * H + 1; assert.ok(!ev('at:the-reeve', 'cold')); jobs.tickJobs(z, t); assert.ok(![...z.jobsTaken.values()].includes(wn)); off('cold');
        // the fog: somebody walks out in it, is found, and walks home
        t = day + 5 * 60_000; fresh(); on('fog', ['north']); let gone = null; const beat = () => { t += 3000; unthank.tick(z, t); lateHome.tick(z, t); }; me.roomId = 'the-deer-lawn';
        for (let i = 0; i < 1500 && !gone; i++) { beat(); if (JSON.parse(z.events.get('latehome')?.data ?? '{}').over) { z.events.delete('latehome'); t = day + 5 * 60_000; } gone = lateHome.wanted(z, t); } // not every fog has one: ask again
        assert.ok(gone, 'he went, and got there'); const at = unthank.whereIs(z, gone.who, t); assert.ok(!/unthank|bar$/.test(at)); assert.ok(OUTDOOR_ROOMS.has(at)); assert.match(gone.say, /^The (old drover|carter|skinner) went out by the (west|east) bar and has not come in, and there is fog on the road\. She wants him found\.$/);
        assert.ok(unthank.roomLines(z, at, t).some((l) => /standing quite still in the fog/.test(l)));
        { const line = whereabouts.answer(z, me, 'the-alewife', { id: gone.who, name: '' }, t); assert.match(line, /went out by the (west|east) bar, and he's not come in/); assert.ok(!line.includes(whereabouts.place(z, at)), 'where he is, is for whoever goes to look'); }
        const find = ev('at:the-alewife', 'late'); assert.ok(find); await hold({ ...find }); const fnote = myJob(); assert.match(jobs.progressLine(z, fnote), /still out there/); me.roomId = at;
        beat(); assert.ok(fnote.done, 'standing where he is does it'); for (const [r, line] of [['the-alehouse', /has the door open/], ['the-wet-pasture', /seen your face before/]]) { me.roomId = r; assert.match(jobs._test.owe(z, me, fnote, []).said, line, 'told at ' + r); } me.roomId = at; assert.ok(!ev('at:the-alewife', 'late'), 'and it comes off her board'); me.roomId = 'the-deer-lawn';
        for (let i = 0; i < 400 && lateHome.spot(z, gone.who) === null && !JSON.parse(z.events.get('latehome').data).over; i++) beat(); assert.ok(JSON.parse(z.events.get('latehome').data).over, 'he walked in'); off('fog'); beat(); assert.ok(!z.events.has('latehome'));
        // the wind: one hurdle a blow
        on('wind', ['north']); let flat = null; for (let i = 0; i < 400 && !flat; i++) { t += 5000; hurdles.beat(z, t); flat = Object.keys(hurdles.HURDLES).find((f) => hurdles.down(z, f)); } assert.ok(flat, 'it had one down'); for (const h of Object.values(hurdles.HURDLES)) assert.ok(z.world.rooms.has(h.room) && OUTDOOR_ROOMS.has(h.room), h.room);
        me.roomId = hurdles.HURDLES[flat].room; assert.match(hurdles.lookLines(z, me.roomId).join(), /blown down/); assert.ok(!(await hurdles.mends(z, me, 'boots', t))); assert.ok(await hurdles.mends(z, me, 'hurdle', t)); assert.ok(hurdles.down(z, flat), 'not without the wood');
        me.items.push({ rowId: 'hw', itemId: 'split-wood', serial: null, equipped: false }); assert.ok(await hurdles.mends(z, me, 'the hurdle', t)); assert.ok(!me.items.some((c) => c.rowId === 'hw')); assert.ok(!hurdles.down(z, flat)); assert.ok(farmWork.work(z, t).owed[me.pubkey].some((o) => o.farm === flat && o.chore === 'hurdle'), 'and is owed for');
        farmWork.hurdled(z, me.pubkey, flat, t); assert.equal(farmWork.work(z, t).owed[me.pubkey].filter((o) => o.farm === flat && o.chore === 'hurdle').length, 2, 'a second one that day is owed for too');
        t += H; hurdles.beat(z, t); assert.ok(!Object.keys(hurdles.HURDLES).some((f) => hurdles.down(z, f)), 'one a blow');
      } finally { Date.now = real; me.roomId = wasRoom; z.events.clear(); for (const [k, v] of wasEv) z.events.set(k, v); z.jobBoards.clear(); for (const [k, v] of boards) z.jobBoards.set(k, v); }
    }
    for (const c of added) z.creatures.delete(c.id);
    wipe();
    console.log(`PASS: a dire wolf is a three and a boss a five; every dot can be earned several ways; ${spread} of ${boards} boards run easy to hard; ${keyed} of ${hard} hard ones pay a key`);
  }
  { // NOBODY IN THE TOWN ASKS FOR THE SAME THING TWICE RUNNING, IF THEY WANT ANYTHING ELSE (rome, 2026-12-29)
    const had = new Map(z.jobBoards), board = (id) => jobs.boardOf(z, 'at:' + id, Date.now()), seen = new Set();
    for (const id of ['the-boat-keeper', 'the-carter', 'the-smith', 'the-baker', 'the-lamplighter']) {
      let last; z.jobBoards.delete('at:' + id);
      for (let i = 0; i < 25; i++) {
        const j = board(id).find((x) => x.kind === 'gather'), b = z.jobBoards.get('at:' + id);
        if (j && last && id !== 'the-lamplighter') assert.notEqual(j.target, last, id);
        if (j) { last = j.target; if (id === 'the-boat-keeper') { seen.add(j.target); assert.ok(!j.goods.some(([g]) => /key/.test(g)), 'and no key for it'); assert.match(jobs.jobLine(z, j), /^She wants (two|four|a) /); } }
        if (id === 'the-lamplighter') assert.ok(j, 'one who only ever wants one thing still wants it');
        b.next = 0; if (i % 2) { jobs.tickJobs(z, Date.now()); assert.ok(!z.jobBoards.has('at:' + id), 'its time is up: it comes down before anybody asks for the next'); }
      }
    }
    assert.ok(seen.size >= 5, [...seen].join());
    z.jobBoards.clear(); for (const [k, v] of had) z.jobBoards.set(k, v);
  }
  { // ASKING ONE OF THEM ABOUT ANOTHER (rome, 2026-12-29)
    const H = 3600000, real = Date.now, wasRoom = me.roomId, wasSend = z.send, wasEv = new Map(z.events), said = [], names = (id) => unthank.nameOf(id), W = whereabouts;
    let t = Date.UTC(2026, 11, 31, 1); Date.now = () => t; const wasAt = new Map(unthank._test.town(z).at); unthank._test.town(z).at.clear(); // nobody is still where an earlier hour left them
    z.send = (_s, l) => said.push(l); z.events.clear();
    try {
      assert.deepEqual(parse('ask reeve about widow'), { verb: 'say', arg: 'reeve about widow', how: 'ask' }); assert.ok('miss' in parse('where is the widow', false), 'it is asked of somebody');
      for (const [l, who, of] of [['ask the reeve about the widow', 'reeve', 'widow'], ['ask reeve where the widow lives', 'reeve', 'widow'], ["ask reeve where's the widow's house", 'reeve', 'widow'], ['talk to the reeve about the old farmer', 'reeve', 'old farmer'], ['ask about widow', '', 'widow']]) { const q = W.question(parse(l).arg); assert.equal(q.who, who, l); assert.equal(q.of, of, l); }
      assert.equal(W.question('reeve'), null); assert.deepEqual(W.meant('cart'), []); assert.equal(W.meant('farmer').length, 2); assert.equal(W.meant('boatkeeper')[0].id, 'the-boat-keeper'); assert.equal(W.meant('cat').length, 3);
      const ask = async (by, line) => { me.roomId = unthank.whereIs(z, by, t); said.length = 0; const c = parse(line); assert.ok(await trades.talk(z, me, c.arg, c.how, t), line); return said.filter((l) => l[0] !== '{').join('\n'); };
      const tell = (by, of) => { me.roomId = unthank.whereIs(z, by, t); return W.answer(z, me, by, { id: of, name: '' }, t); };
      {
        const exits = new Map([['start', [
          {dir:'east', to_room:'the-wath'}, {dir:'up', to_room:'locked', key_item:'key'},
          {dir:'west', to_room:'the-north-water'}, {dir:'south', to_room:'dry'}
        ]], ['dry', [{dir:'north', to_room:'end'}]], ['the-wath', [{dir:'east', to_room:'end'}]]]);
        const testZone = {world:{exits,rooms:new Map()}, events:new Map()};
        assert.equal(W.way(testZone,'start','end')[0].dir,'east');
        testZone.events.set('bridge',{data:JSON.stringify({low:t+H})});
        assert.equal(W.way(testZone,'start','end')[0].dir,'south');
        assert.equal(W.way(testZone,'start','the-wath'),null);
        assert.equal(W.way(testZone,'start','locked'),null);
        assert.equal(W.way(testZone,'start','the-north-water'),null);
        assert.equal(W.way(testZone,'start','end',new Map([['south','wolf']])),null);
        assert.match(W.wayWords(testZone,'start','locked'),/clear way/);
      }
      const all = () => unthank.allOfThem().filter((p) => unthank.whereIs(z, p.id, t)), near = (a, b) => (W.way(z, a, b)?.length ?? 99) <= 1;
      let named = 0, work = 0, sent = 0;
      for (const off of [0, 0.85, 1.9]) { const was = t; t += off * H; for (const by of all()) for (const of of [...all(), ...unthank.DOGS]) {
        const line = tell(by.id, of.id).replace(/ (?:He|She)'ll be at the alehouse by now\./, ''), here = me.roomId, at = unthank.whereIs(z, of.id, t);
        assert.match(line, /^"/); assert.doesNotMatch(line, /undefined|null|somewhere about|\.,|,,| {2}|\bthe the\b|tonight|this morning/, line);
        if (by === of || unthank.notSpeaking(z, by.id, of.id, t)) continue;
        const first = /(?:^|")(North|South|East|West|Up|Down|In|Out) (?:as far as|from here)|"Straight (\w+)/.exec(line);
        if (first) assert.ok(z.world.exits.get(here).some((e) => e.dir === (first[1] ?? first[2]).toLowerCase()), line);
        if (near(here, at)) { if (at !== here) { named++; assert.ok(line.toLowerCase().includes(W.place(z, at).toLowerCase()), line); } continue; } // they can see them
        for (const r of new Set([at, of.home].filter(Boolean))) if (r !== 'the-town-green' && r !== here) assert.ok(!line.toLowerCase().includes(W.place(z, r).toLowerCase()) || /as far as .*, and on from there|as far as .*, then/.test(line) && !line.toLowerCase().endsWith(W.place(z, r).toLowerCase() + '."') && W.way(z, here, r).at(-1).to === r, 'the place is not named: ' + line);
        if (/one of the|up with the goats/.test(line)) sent++; if (/she'll be at her cabbages/i.test(line)) work++;
      } t = was; }
      assert.ok(named && work && sent > 100);
      for (const p of all()) assert.ok(W.way(z, 'the-town-green', p.home || 'the-skinners-lane'), p.id + ' can be got to');
      for (const l of W.way(z, 'the-town-green', 'endacre-house')) assert.ok(!unthank.indoors(l.to) || ['the-alehouse', 'endacre-house'].includes(l.to), 'not through anybody\'s kitchen');
      // from the town: which part, and the way to it, and to ask again. From the next farm: nearer
      const far = tell('the-reeve', 'the-widow'); assert.match(far, /^"She's one of the farm lot," says the reeve\. "Ask the (old farmer|weaver), (there\. S?He'd know\.|s?he'd know\. (Straight (north|south|east|west)|(North|South|East|West) as far as|S?He's ))/, 'from wherever the reeve is today'); assert.doesNotMatch(far, /cabbage|Endacre/i);
      // whoever does not know says who would, and that one does: two asks, wherever you begin, and never an empty field (2026-12-30)
      let asks = 0, late = 0, beside = 0; for (const off of [0, 0.85, 1.9, 24, 48, 5.9, 9.9, 13.9, 17.9, 4.85, 8.85, 12.85, 16.85, 20.85, 24.85]) { // several nights: who is up late, and beside whom, is different every one
        const was = t; t += off * H; for (const by of all()) for (const of of [...all(), ...unthank.DOGS]) {
        const line = tell(by.id, of.id), to = /Ask (the [a-z -]+?), (?:s?he'd know|there|but not now)/.exec(line); assert.doesNotMatch(line, /when you get there|one of them/, line);
        if (!to) continue;
        const g = W.meant(to[1].slice(4)).find((p) => p.name === to[1]); assert.ok(g && g.id !== of.id && g.id !== by.id && townMod.lives(z, g.id), line);
        const about = unthank.whereIs(z, g.id, t); assert.equal(/but not now/.test(line), about === null, 'only of one who has gone in: ' + line + about);
        if (/clear way/.test(line)) assert.doesNotMatch(line, /not in/, line);
        if (/alehouse by now/.test(line)) assert.notEqual(unthank.homeOf(z, g), 'the-alehouse', 'she lives there: ' + line);
        { const knows = all().filter((q) => q.id !== of.id && q.id !== by.id && unthank.whereIs(z, q.id, t) === me.roomId && W.guide(z, by.id, of.id, me.roomId, t) && W.partOf(q.id) === (unthank.personOf(of.id) ? W.partOf(of.id) : 'town') && !unthank.notSpeaking(z, q.id, of.id, t)); if (knows.length) { beside++; assert.ok(knows.some((q) => q.id === g.id), 'nobody is sent past one who knows: ' + line); } }
        if (about === null) { late++; continue; }
        const then = tell(g.id, of.id); assert.doesNotMatch(then, /Ask the |one of the|Find (him|her) yourself|clear way/, line + ' -> ' + then); asks++;
        if (of.id === 'the-boat-keeper') assert.doesNotMatch(line, /islander/, 'nobody is sent over the water to ask after somebody on this side');
      } t = was; }
      assert.ok(asks > 400 && late && beside, [asks, late, beside].join());
      { const lost = W.guide(z, 'the-reeve', 'the-widow', me.roomId = 'the-town-green', t); assert.ok(['the-old-farmer', 'the-weaver'].includes(lost), 'a friend first: ' + lost); }
      let warm = 0, cold = 0; for (let d = 0; d < 80 && !(warm && cold); d++) { t += 4 * H; if (near(unthank.whereIs(z, 'the-old-farmer', t), unthank.whereIs(z, 'the-widow', t))) continue; const l = await ask('the-old-farmer', 'ask old farmer about widow'); if (unthank.notSpeaking(z, 'the-old-farmer', 'the-widow', t)) { cold++; assert.equal(l, '"Her?" says the old farmer. "Find her yourself."'); } else { warm++; assert.match(l, /^"She'(ll be|s not at home|s out walking)/); assert.doesNotMatch(l, /Endacre/); } }
      assert.ok(warm && cold);
      assert.match(await ask('the-widow', 'ask widow about widow'), /^"That's me," says the widow/); assert.match(await ask('the-reeve', 'ask reeve about farmer'), /^"Which\?" says the reeve\. "The old farmer or the young farmer\?"/);
      assert.match(await ask('the-reeve', 'ask reeve where Bo is'), /don't know who you mean/); assert.equal(await ask('the-reeve', 'ask reeve about the letter-cutter'), '"No," says the reeve, and talks about something else.');
      assert.doesNotMatch(await ask('the-reeve', 'ask reeve about the bridge'), /know who you mean/, 'anything else is what it always was');
      me.roomId = 'the-deer-lawn'; said.length = 0; assert.ok(await trades.talk(z, me, 'about widow', 'ask', t)); assert.match(said[0], /Nobody here/); assert.equal(await trades.talk(z, me, 'about widow', 'talk', t), false, 'said to the room');
      t = Math.floor(t / (4 * H)) * 4 * H + H; z.events.set('rain', { phase: 'active', until: 9e15, bands: ['north'] }); const wet = [...['the-weaver', 'the-young-farmer', 'the-old-farmer'].map((id) => tell(id, 'the-widow'))].join(); assert.doesNotMatch(wet, /cabbages/, 'nobody is out at their work in it');
    } finally { Date.now = real; me.roomId = wasRoom; z.send = wasSend; for (const [k, v] of wasAt) unthank._test.town(z).at.set(k, v); z.events.clear(); for (const [k, v] of wasEv) z.events.set(k, v); }
  }
  console.log('PASS: two notes are two rows, and hand in and drop touch only the one named; fetch, carry, hunt, cull, gather and witness each taken, done and paid once; each pays in its own way; the cave has work; jobs lapse and survive a restart; text and window agree; the note is the job; cargo is bound to its note; a broken payout resumes and pays once.');
} finally {
  db.close(); saved.close(); rmSync(dir, { recursive: true, force: true });
}
