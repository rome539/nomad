// Cold-login regression: real world data, synthetic simulation, no network.
import assert from 'node:assert/strict';
import { rawRows } from './d1-raw.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'nomad-catchup-'));
const db = new DatabaseSync(':memory:');
const saved = new DatabaseSync(':memory:');
try {
  await build({
    stdin: { contents: "export {ZoneDO} from './zone'; export {replayWeather} from './events'; export {CATCHUP_MAX_STEPS, SIM_STEP_MS, CATCHUP_CAP_MS, RAIN_SETTLED_END_ODDS, WEATHER_STEP_MS} from './zone-data';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'zone.mjs'), logLevel: 'silent',
  });
  const { ZoneDO, replayWeather, CATCHUP_MAX_STEPS, SIM_STEP_MS, CATCHUP_CAP_MS, RAIN_SETTLED_END_ODDS, WEATHER_STEP_MS } = await import(pathToFileURL(join(dir, 'zone.mjs')));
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
    get: async () => undefined, delete: async () => {}, transactionSync: fn => fn(),
    getAlarm: async () => null, setAlarm: async () => {},
  };
  const state = { storage, getWebSockets: () => [], waitUntil: () => {} };
  const env = { DB: { prepare: statement, batch: async rows => Promise.all(rows.map(row => row.all())) }, RELAYS: '' };
  const z = new ZoneDO(state, env);
  await z.init('door');
  assert.ok(z.world.rooms.size > 1200);
  assert.ok(z.creatures.size > 600); // a full world, not a broken load (659 after the 2026-10-20 thinning, migs 315-318)
  console.log(`World fixture: ${z.world.rooms.size} rooms, ${z.creatures.size} creatures.`);
  const realNow = Date.now, output = console.log;
  const now = realNow();
  Date.now = () => now;
  try {
    let steps = 0;
    const checkpoints = [];
    console.log = (...args) => {
      if (args[0]?.message === 'NOMAD_MEM') checkpoints.push(args[0]);
      output(...args);
    };
    const applyRot = z.applyRot.bind(z);
    z.applyRot = (...args) => { steps++; return applyRot(...args); };
    for (const gap of [0, 30_000, 5 * SIM_STEP_MS, 8 * 3_600_000, CATCHUP_CAP_MS, 2 * CATCHUP_CAP_MS]) {
      // Age the wander clocks too: a fresh seed with future clocks barely moves
      // during replay and concealed the cost of waking an actual sleeping world.
      z.savedAt = now - gap;
      // A bird still in the air sits the catch-up out, so it is not stamped or
      // asked about. One always is: flying birds take off during these replays
      // and stay up past the frozen clock, which made this fail now and then.
      const inAir = new Set();
      for (const c of z.creatures.values()) {
        if (c.aloft !== undefined) { inAir.add(c.id); continue; }
        c.nextWanderAt = z.savedAt;
        c.hp = 1;
        c.target = 'synthetic-offline-target';
      }
      const bird = [...z.creatures.values()].find((c) => c.aloft === undefined && !z.world.mobTemplates.get(c.templateId).is_boss);
      bird.aloft = now + 3_600_000;
      inAir.add(bird.id);
      // SLEEPERS (2026-12-04): one wakes part way through the gap, one sleeps past it.
      const sleepers = new Map(), sleptIn = new Map();
      const plain = [...z.creatures.values()].filter((c) => !inAir.has(c.id) && !z.world.mobTemplates.get(c.templateId).is_boss);
      for (const [c, due] of [[plain[1], true], [plain[2], false]]) {
        c.asleep = true;
        c.sleepUntil = due ? z.savedAt + Math.floor(gap / 2) : now + 3_600_000;
        sleepers.set(c.id, { due, until: c.sleepUntil }); sleptIn.set(c.id, c.roomId);
      }
      steps = 0;
      checkpoints.length = 0;
      const started = performance.now();
      await z.catchUp();
      assert.equal(steps, Math.min(Math.ceil(gap / SIM_STEP_MS), CATCHUP_MAX_STEPS));
      if (gap < 300_000) assert.deepEqual(checkpoints, []);
      else {
        assert.equal(checkpoints[0].step, 1);
        assert.equal(checkpoints.at(-1).step, steps);
        assert.ok(checkpoints.every(c => c.phase === 'replay' && c.roomLists > 0 && c.replayPositions > 0),
          'checkpoints report the actual replay index');
        assert.ok(checkpoints.length <= 5, 'bounded diagnostics even after a long sleep');
      }
      assert.equal(z.savedAt, now);
      assert.equal(z.lastEcologyAt, now);
      let healed = 0, hurt = 0;
      for (const c of z.creatures.values()) {
        assert.ok(z.world.rooms.has(c.roomId));
        if (gap > 0 && !inAir.has(c.id)) { assert.equal(c.target, null); if (c.hp > 1) healed++; else hurt++; }
      }
      for (const [id, { due, until }] of sleepers) {
        const c = z.creatures.get(id);
        if (!c || gap === 0) continue;
        // it may doze off again later in the gap, as unwatched animals do now (2026-12-19), but never on the old sleep
        if (due) assert.ok(!c.asleep || c.sleepUntil !== until, `a sleeper whose sleep ran out in the gap wakes (${c.templateId})`);
        else { assert.ok(c.asleep, 'a sleeper still due to sleep stays asleep'); assert.equal(c.roomId, sleptIn.get(id), 'and does not walk in its sleep'); }
      }
      // the night replay hunts and fights now (2026-12-04), so a few end it hurt
      if (gap > 0) assert.ok(healed > 0.9 * (healed + hurt), `the gap heals the world: ${healed} healed, ${hurt} still hurt`);
      bird.aloft = undefined;
      console.log(`PASS: ${gap / 3_600_000}h offline, ${steps} sweeps, ${Math.round(performance.now() - started)}ms; clock and creatures valid.`);
    }
    const explored = [...z.world.rooms.keys()];
    const chalk = explored.slice().reverse();
    z.walked.set('test-walker', new Set(explored));
    z.wallMarks.set('test-walker', new Set(chalk));
    z.trail.set('test-walker', new Set(explored.slice(0, 600)));
    z.sim.walkedWroteAt = 0;
    z.seededDens.add('00000000-dead-creature-id-not-a-den'); // what an old world carried
    await z.persist();
    const groupsRow = saved.prepare("SELECT v FROM sim_kv WHERE k='b:groups'").get().v;
    const metaRow = saved.prepare("SELECT v FROM sim_kv WHERE k='b:meta'").get().v;
    assert.equal(groupsRow, JSON.stringify(z.groups));
    assert.ok(!Object.hasOwn(JSON.parse(metaRow), 'groups'));
    const restored = new ZoneDO(state, env);
    await restored.init('door');
    assert.equal(restored.savedAt, now);
    assert.deepEqual([...restored.walked.get('test-walker')], explored);
    assert.deepEqual([...restored.wallMarks.get('test-walker')], chalk);
    assert.deepEqual([...restored.trail.get('test-walker')], explored.slice(0, 600));
    const parts = saved.prepare("SELECT count(*) AS n, max(length(v)) AS largest FROM sim_kv WHERE k LIKE 'b:walk%:test-walker'").get();
    assert.ok(parts.n > 1 && parts.largest < 65536);
    console.log('PASS: restart restored exploration in order', explored.length, parts.n, parts.largest);
    assert.equal(JSON.stringify(restored.groups), groupsRow, 'group state and pack order survive zone restart');
    console.log('PASS: restarted zone restored groups separately from metadata.', groupsRow.length, metaRow.length);
    // THE DEN LIST HOLDS DENS (2026-10-25): what is not a den is dropped on load.
    assert.ok(!restored.seededDens.has('00000000-dead-creature-id-not-a-den'), 'a dead entry does not survive a load');
    assert.equal(restored.seededDens.size, restored.world.mobSpawns.length, 'one entry per den, no more');
    console.log('PASS: the den list carries dens and nothing else.');
    assert.ok(restored.creatures.size > 0);
    restored.applyRot = () => assert.fail('A saved catch-up must not replay after restart');
    await restored.catchUp();
    console.log('PASS: completed catch-up survives restart without replaying the gap.');

    // A REPLAY THAT FAILS PART WAY (2026-12-04). The replay awaits each move now; one
    // that throws on sweep two has already changed the world without moving its
    // clock, so a retry on that world would replay sweep one twice. The half-replayed
    // world is dropped, the retry wakes from the save, and the gap is replayed once.
    {
      const GAP = 8 * 3_600_000;
      delete restored.applyRot;
      // the save is written a minute on (its meta row is written at most once a
      // minute, simstore), and the next comer arrives eight hours after it
      const saveAt = now + 61_000, wakeAt = saveAt + GAP;
      Date.now = () => saveAt;
      await restored.persist();
      Date.now = () => wakeAt;
      const snap = (w) => [...w.creatures.values()].map((c) => `${c.id}@${c.roomId}:${Math.round(c.hp)}:${Math.round(c.hunger)}`).sort().join('|');
      const a = new ZoneDO(state, env);
      await a.init('door');
      const before = snap(a);
      assert.equal(a.savedAt, saveAt);
      const room = [...a.creatures.values()].find(c => c.aloft === undefined).roomId;
      const liveList = a.creaturesInRoom(room);
      assert.ok(liveList.length);
      assert.equal(a.replayRooms, null);
      const rot = a.applyRot.bind(a);
      let sweeps = 0;
      a.applyRot = (...x) => {
        if (++sweeps === 2) throw new Error('forced failure on sweep two');
        assert.equal(a.byRoomMap.size, 0, 'catch-up drops the live room lists');
        assert.equal(a.byRoomOf, null);
        assert.notEqual(a.creaturesInRoom(room), liveList);
        assert.equal(a.replayRooms.byRoomAt.size, a.creatures.size);
        return rot(...x);
      };
      checkpoints.length = 0;
      await assert.rejects(a.runCatchUp(), /sweep two/);
      const failure = checkpoints.at(-1);
      assert.equal(failure.phase, 'replayFailed');
      assert.equal(failure.replayStage, 'world');
      assert.equal(failure.gapMs, GAP);
      assert.equal(failure.step, 2);
      assert.ok(failure.roomLists > 0 && failure.replayPositions > 0 && failure.replayRooms > 0);
      assert.equal(checkpoints.filter(c => c.phase === 'replayFailed').length, 1);
      assert.equal(a.replayWalks, null, 'failure releases the replay walks');
      assert.equal(a.replayRooms, null, 'failure releases the entire incremental room index');
      assert.equal(a.byRoomMap.size, 0);
      assert.equal(a.world, null, 'the half-replayed world is dropped');
      assert.equal(a.worldReady, false, 'and is not taken as awake');
      delete a.applyRot;
      await a.init('door');
      assert.equal(a.savedAt, saveAt, 'the retry starts from the save\'s clock');
      assert.equal(snap(a), before, 'and from the save\'s creatures, not the half-replayed ones');
      let n = 0;
      const rot2 = a.applyRot.bind(a);
      a.applyRot = (...x) => {
        if (++n === 1) assert.ok(a.replayRooms, 'the retry starts a new incremental index');
        return rot2(...x);
      };
      const p1 = a.runCatchUp(), p2 = a.runCatchUp();
      assert.equal(p1, p2, 'a second comer waits on the one replay');
      await p1;
      const done = checkpoints.at(-1);
      assert.equal(done.phase, 'caughtUp');
      assert.equal(done.replayRooms + done.replayPositions, 0);
      assert.ok(done.weatherStep > 0);
      assert.equal(a.replayWalks, null, 'success releases the replay walks');
      assert.equal(a.replayRooms, null, 'success releases the entire incremental room index');
      const expected = [...a.creatures.values()].filter(c => c.roomId === room && c.aloft === undefined);
      assert.deepEqual(a.creaturesInRoom(room), expected, 'live queries use the final population');
      assert.equal(a.replayRooms, null, 'live reads leave tracking off');
      assert.equal(n, Math.min(Math.ceil(GAP / SIM_STEP_MS), CATCHUP_MAX_STEPS), 'the gap is replayed once');
      assert.equal(a.savedAt, wakeAt);
      Date.now = () => now;
      console.log(`PASS: a replay failing on sweep two is thrown away; the retry starts from the save and replays the gap once (${n} sweeps).`);
    }

    // THE SKY MOVES WHILE THE WORLD SLEEPS. A settled rain over the road and
    // ten hours with nobody on: it should still be falling about as often as
    // ten hours of its own rolls allow - never every time, which is what a
    // sleeping world used to do.
    const FAR = Number.MAX_SAFE_INTEGER, gap = 10 * 3_600_000, trials = 300;
    // The real relay, asked to speak mid-replay, stops before it reads anything.
    const relayFeed = ZoneDO.prototype.relayFeed;
    relayFeed.call({ replaying: true, get world() { throw new Error('relayed during a replay'); } }, 'mudzone-door', 'x');
    let heard = 0;
    restored.relayFeed = function (tag, text) { if (this.replaying) heard++; return relayFeed.call(this, tag, text); };
    let still = 0;
    for (let i = 0; i < trials; i++) {
      const from = now - gap;
      restored.events.set('rain', { phase: 'active', until: from + WEATHER_STEP_MS, data: 'settled', bands: ['road'], since: { road: from } });
      restored.events.set('storm', { phase: 'idle', until: FAR });
      restored.events.set('skyroll', { phase: 'idle', until: FAR }); // no new weather: this rain alone
      await replayWeather(restored, from, now);
      assert.equal(restored.replaying, false);
      if (restored.events.get('rain').phase === 'active') still++;
    }
    const expect = Math.pow(1 - RAIN_SETTLED_END_ODDS, gap / WEATHER_STEP_MS);
    const share = still / trials;
    assert.ok(share < 0.95, `the rain must end while nobody is on (${share})`);
    assert.ok(Math.abs(share - expect) < 0.12, `still raining ${share}, its own odds say ${expect.toFixed(2)}`);
    assert.ok(heard > 0, 'the replay does speak - the relay is what keeps it in');
    console.log(`PASS: settled rain, 10h asleep: still falling ${Math.round(share * 100)}% (odds ${Math.round(expect * 100)}%); ${heard} lines held off the feed.`);
    // ...and it starts weather too, over the longest gap, inside the budget.
    restored.events.set('rain', { phase: 'idle', until: FAR });
    restored.events.set('skyroll', { phase: 'idle', until: now - CATCHUP_CAP_MS + 60_000 });
    const t0 = performance.now();
    await replayWeather(restored, now - CATCHUP_CAP_MS, now);
    assert.ok(restored.events.get('skyroll').until > now, 'the sky roll is booked past the gap');
    console.log(`PASS: 14 days asleep: the sky rolled on through it, ${Math.round(performance.now() - t0)}ms.`);

    // THE REPLAY FEEDS AS THE SLOW CLOCK DOES (2026-12-05 audit): a sleeper ate the bait
    // without waking, and nothing ate carrion in the gap at all. One polecat at a time,
    // alone in the world, so nothing else eats or fights it.
    {
      const proto = [...restored.creatures.values()].find((c) => c.templateId === 'polecat');
      assert.ok(proto, 'the world has a polecat to copy');
      const lure = [...restored.world.itemTemplates.values()].find((t) => t.lure);
      assert.ok(lure, 'the world has a lure');
      const room = proto.roomId, kept = restored.creatures;
      const keptTraces = restored.traces.get(room), keptGround = restored.ground.get(room);
      const run = async (gap, set) => {
        const c = { ...structuredClone(proto), id: 'test-polecat', roomId: room, hp: restored.world.mobTemplates.get('polecat').max_hp,
          hunger: 90, asleep: false, sleepUntil: undefined, meal: undefined, eatingUntil: undefined, eatingIn: undefined, fed: 3, target: null, holding: undefined, heldBy: undefined, nextWanderAt: FAR, aloft: undefined };
        restored.creatures = new Map([[c.id, c]]);
        restored.traces.set(room, []); restored.ground.set(room, []);
        restored.savedAt = now - gap;
        set(c);
        await restored.catchUp();
        return c;
      };
      const body = (at) => ({ kind: 'remains', at, prey: 'red-hind', label: 'a red hind', meat: 20 });
      try {
        const STEP = SIM_STEP_MS;
        // awake, one body: it eats once, on the gap's clock
        let tr; let c = await run(STEP, (c) => { tr = body(now - STEP - 1000); restored.traces.get(room).push(tr); });
        assert.equal(c.fed, 4, 'the awake polecat eats the body once');
        assert.ok(tr.meat < 20, 'and takes meat off it: ' + tr.meat);
        assert.ok(c.meal && c.meal.from >= now - STEP && c.meal.from <= now, 'its meal is stamped on the replay\'s clock');
        const fedOnce = c.fed, meatOnce = tr.meat;
        restored.savedAt = now; await restored.catchUp();
        assert.equal(c.fed, fedOnce, 'a replay with no gap eats nothing more'); assert.equal(tr.meat, meatOnce);
        // a body laid after the gap, or rotted before it, is not there to eat
        c = await run(STEP, (c) => { restored.traces.get(room).push(body(now + 60_000), body(now - STEP - 13 * 3_600_000)); });
        assert.equal(c.fed, 3, 'no meal off a body that was not lying there at the time');
        // asleep past the gap, the bait on the floor: it stays asleep and the bait stays
        c = await run(STEP, (c) => { c.asleep = true; c.sleepUntil = now + 3_600_000; restored.ground.get(room).push(lure.id); restored.traces.get(room).push(body(now - STEP - 1000)); });
        assert.ok(c.asleep, 'the sleeper sleeps on');
        assert.ok(restored.ground.get(room).includes(lure.id), 'and the bait is still on the floor');
        assert.equal(c.fed, 3, 'and nothing was eaten in its sleep');
        assert.ok(c.hunger >= 90, 'its hunger only climbed: ' + c.hunger);
        // waking part way through: it eats after it wakes, not before
        let wake; c = await run(2 * STEP, (c) => { c.asleep = true; wake = now - 2 * STEP + Math.floor(STEP * 1.5); c.sleepUntil = wake; restored.traces.get(room).push(body(now - 2 * STEP - 1000)); });
        assert.ok(!c.asleep || c.sleepUntil !== wake, 'it woke in the gap'); // and may doze off again after its meal (2026-12-19)
        assert.equal(c.fed, 4, 'and ate once it was up');
        assert.ok(c.meal && c.meal.from >= wake, 'at a time after it woke');
      } finally {
        restored.creatures = kept;
        if (keptTraces) restored.traces.set(room, keptTraces); else restored.traces.delete(room);
        if (keptGround) restored.ground.set(room, keptGround); else restored.ground.delete(room);
      }
      console.log('PASS: the replay feeds only the awake, eats the dead on its own clock, once, and leaves a sleeper\'s bait.');
    }
  } finally { Date.now = realNow; console.log = output; }
} finally {
  db.close(); saved.close(); rmSync(dir, { recursive: true, force: true });
}
