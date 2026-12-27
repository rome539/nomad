// Exercise the real world serializer against disposable transactional SQLite.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/simstore.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { ensureTable, loadSim, newCache, saveSim } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

const db = new DatabaseSync(':memory:');
let failAt = 0;
const storage = {
  sql: { exec(sql, ...args) {
    const rows = db.prepare(sql).all(...args);
    if (failAt && /^(INSERT|DELETE)/.test(sql) && --failAt === 0) throw Error('interrupted write');
    return rows;
  } },
  transactionSync(fn) {
    db.exec('BEGIN');
    try { fn(); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  },
};
const rows = () => db.prepare('SELECT rowid,k,v FROM sim_kv ORDER BY rowid').all();
const shard = room => room === 'oak' ? 'wood' : 'deep';
const read = (cache = newCache()) => loadSim(storage, cache);
const save = (state, cache) => saveSim(storage, state, cache, shard);

try {
  ensureTable(storage);
  const thief = { id: 'z', roomId: 'oak', carries: ['knife'], hunger: 5, grudges: [{ pk: 'test', at: 1 }] };
  const state = {
    savedAt: Date.now(), creatures: [thief, { id: 'a', roomId: 'oak' }],
    ground: { oak: ['hood', 'hood'] },
    groundInstances: { oak: [{ itemId: 'hunters-journal', journalId: 'book' }] },
    groundCond: { 'hood@oak': 34 }, groundRolled: { 'hood@oak': 'keen' },
    groundLore: { 'hood@oak': 'top' }, groundStack: { 'hood@oak': [{ c: 80, l: 'bottom' }] },
    groundHeart: { 'heart@pit': 11 }, groundTorch: { pit: 12 },
    traces: { oak: [{ kind: 'blood', at: 13 }] },
    placedSpawns: ['hood@oak'], seededDens: ['a','z'], walked: { test: ['oak'] },
  };
  const cache = newCache();
  save(state, cache);
  assert.deepEqual(state.creatures.map(c => c.id), ['z','a']);
  const first = rows();
  thief.hunger++;
  thief.nextWanderAt = 10;
  thief.hidden = undefined;
  save(state, cache);
  assert.deepEqual(rows(), first, 'clock churn and undefined fields do not rewrite a row');

  // A change inside an existing array must invalidate the committed snapshot.
  thief.grudges[0].at++;
  save(state, cache);
  let loaded = read();
  assert.equal(loaded.creatures[1].grudges[0].at, 2);
  assert.equal(loaded.creatures[1].hunger, 6);
  // Exercise a nested property that shares a name with a top-level clock.
  thief.grudges[0].hunger = 1;
  save(state, cache);
  thief.grudges[0].hunger++;
  save(state, cache);
  assert.equal(read().creatures[1].grudges[0].hunger, 2);

  // Old saves need not be sorted. The order the world sees on wake must
  // survive seeding the comparison cache and the first unchanged save.
  const key = 'b:creatures:wood';
  const shardRow = db.prepare('SELECT v FROM sim_kv WHERE k=?').get(key);
  const reversed = JSON.parse(shardRow.v).reverse();
  db.prepare('UPDATE sim_kv SET v=? WHERE k=?').run(JSON.stringify(reversed), key);
  const hot = newCache();
  loaded = read(hot);
  assert.deepEqual(loaded.creatures, reversed);
  const before = rows();
  save(loaded, hot);
  assert.deepEqual(rows(), before, 'first save after wake preserves rows');
  assert.equal(hot.savedRows, 0);
  const mover = loaded.creatures.find(c => c.id === 'z');
  loaded.ground.oak.push(mover.carries.pop());
  mover.roomId = 'pit';
  loaded.groundStack['hood@oak'][0].c--;
  loaded.gateDelivery = 'test-delivery';
  const priorWrites = hot.savedRows;
  failAt = 2;
  assert.throws(() => save(loaded, hot), /interrupted write/);
  assert.deepEqual(rows(), before);
  assert.equal(hot.savedRows, priorWrites);
  assert.deepEqual(read().creatures[0].carries, ['knife']);

  save(loaded, hot);
  const committed = rows();
  save(loaded, hot);
  assert.deepEqual(rows(), committed);
  const after = read();
  assert.deepEqual(after.creatures.map(c => [c.id,c.roomId]), [['a','oak'],['z','pit']]);
  assert.deepEqual(after.creatures[1].carries, []);
  assert.deepEqual(after.ground.oak, ['hood','hood','knife']);
  assert.equal(after.gateDelivery, 'test-delivery');
  for (const field of ['groundCond','groundRolled','groundLore','groundStack','groundInstances',
    'groundHeart','groundTorch','traces','placedSpawns','seededDens']) {
    assert.deepEqual(after[field], loaded[field], field);
  }

  mover.carries.push(loaded.ground.oak.pop());
  save(loaded, hot);
  assert.deepEqual(read().creatures[1].carries, ['knife']);
  assert.deepEqual(read().ground.oak, ['hood','hood']);
  mover.hunger = 77;
  hot.lastFullFlushAt = 0;
  save(loaded, hot);
  assert.equal(read().creatures[1].hunger, 77);

  // Many identical layouts, then more distinct layouts of the same size
  // than the sharing limit. Every key and container boundary still matters.
  const group = Array.from({length: 24}, (_, n) => ({
    id: 'mob-' + String(n).padStart(2, '0'), roomId: 'oak', carries: [],
    grudges: [{ pk: 'test', at: 1 }], traits: { [n < 12 ? 'common' : 'trait' + n]: 1 },
  }));
  loaded.creatures = group;
  group[0].carries.push(...mover.carries.splice(0));
  const last = group.at(-1);
  const checkGroup = () => {
    save(loaded, hot);
    const disk = read();
    assert.deepEqual(disk.creatures, group);
    assert.equal(JSON.stringify(disk.creatures), JSON.stringify(group), 'including nested key order');
    // The on-disk format omits empty piles.
    const pile = disk.ground.oak ?? [];
    assert.deepEqual(pile, loaded.ground.oak);
    const all = [...pile, ...disk.creatures.flatMap(c => c.carries)];
    assert.deepEqual(all.sort(), ['hood', 'hood', 'knife']);
    const writes = hot.savedRows;
    save(loaded, hot);
    assert.equal(hot.savedRows, writes, 'unchanged layout must stabilize');
  };
  checkGroup();
  last.traits = { other: 1 };
  checkGroup();
  last.grudges = [{ at: 1, pk: 'test' }];
  checkGroup();
  last.grudges[0].hunger = 2;
  checkGroup();
  delete last.grudges[0].hunger;
  checkGroup();
  last.traits = { other: [[1], []] };
  checkGroup();
  last.traits.other = [[], [1]];
  checkGroup();
  // Only the tail changes. Interrupt after both writes and verify that
  // neither the prefix cache nor the transfer advanced before commit.
  const beforeTransfer = rows();
  last.carries.push(loaded.ground.oak.pop(), loaded.ground.oak.pop());
  failAt = 2;
  assert.throws(() => save(loaded, hot), /interrupted write/);
  assert.deepEqual(rows(), beforeTransfer);
  checkGroup();
  loaded.ground.oak.push(...last.carries.splice(0));
  checkGroup();
  group.pop();
  checkGroup();
  group.push(last);
  checkGroup();
  // What players have made of the places (country.ts) keeps a row of its own, and only that row moves.
  loaded.country = { ran: 300000, places: { 'works:gate': { step: 0, hands: [['k', 'Name']] } } };
  save(loaded, hot);
  const others = () => rows().filter((r) => r.k !== 'b:country');
  const still = others();
  assert.deepEqual(read().country, loaded.country, 'read back whole');
  loaded.country.places.farm = { step: 2 };
  save(loaded, hot);
  assert.deepEqual(others(), still, 'nothing else is rewritten for it');
  assert.equal(read().country.places.farm.step, 2);
  db.prepare("UPDATE sim_kv SET v='{oops' WHERE k='b:country'").run();
  assert.equal(read().country, undefined, 'a torn row is an untouched country, not a world that will not load');
  assert.equal(read().creatures.length, loaded.creatures.length);
  // The live path takes maps directly. Move the final floor items, an
  // instanced book and its creature between shards in one transaction.
  db.exec('DELETE FROM sim_kv');
  const metadata = ['groundCond', 'groundLore', 'groundStack', 'groundRolled', 'groundHeart', 'groundTorch'];
  // Compare identical save instants, including the per-shard timestamps.
  const realNow = Date.now, instant = realNow();
  const saveAtInstant = (data, cache) => {
    Date.now = () => instant;
    try { save(data, cache); } finally { Date.now = realNow; }
  };
  saveAtInstant(state, newCache());
  const legacy = rows();
  db.exec('DELETE FROM sim_kv');
  const liveCache = newCache();
  const live = {
    ...state, creatures: new Map(state.creatures.map(c => [c.id, c])),
    ground: new Map(Object.entries(state.ground)),
    groundInstances: new Map(Object.entries(state.groundInstances)),
    traces: new Map(Object.entries(state.traces)),
  };
  for (const field of metadata) live[field] = new Map(Object.entries(state[field]));
  saveAtInstant(live, liveCache);
  assert.deepEqual(rows(), legacy, 'live maps must write identical rows to legacy records');
  const prior = rows();
  const original = read();
  assert.deepEqual([...live.creatures.keys()], ['z','a']);
  for (const map of [live.ground, live.groundInstances, live.traces]) {
    map.set('pit', map.get('oak').splice(0));
  }
  for (const field of ['groundCond', 'groundLore', 'groundStack', 'groundRolled']) {
    live[field].set('hood@pit', live[field].get('hood@oak'));
    live[field].delete('hood@oak');
  }
  live.groundCond.set('hood@pit', 0);
  live.groundHeart.set('heart@pit', 23);
  live.groundTorch.delete('pit');
  live.creatures.get('z').roomId = 'pit';
  live.ground.get('pit').push(live.creatures.get('z').carries.pop());
  live.gateDelivery = 'map-transfer';
  let failures = 0, transferCommitted = false;
  for (let step = 1; step <= 20; step++) {
    failAt = step;
    try { save(live, liveCache); transferCommitted = true; break; }
    catch (error) {
      assert.match(error.message, /interrupted write/);
      failures++;
      assert.deepEqual(rows(), prior);
      assert.deepEqual(read(), original);
    }
  }
  failAt = 0;
  assert.ok(transferCommitted && failures >= 4);
  const done = rows();
  save(live, liveCache);
  assert.deepEqual(rows(), done);
  const recovered = read();
  assert.deepEqual(recovered.ground, { pit: ['hood', 'hood', 'knife'] });
  assert.deepEqual(recovered.groundInstances, { pit: [{ itemId: 'hunters-journal', journalId: 'book' }] });
  assert.deepEqual(recovered.traces, { pit: [{ kind: 'blood', at: 13 }] });
  assert.deepEqual(recovered.creatures.find(c => c.id === 'z').carries, []);
  assert.equal(recovered.gateDelivery, live.gateDelivery);
  for (const field of metadata) assert.deepEqual(recovered[field], Object.fromEntries(live[field]), field);
  // An idle bell deadline is durable even inside the normal meta throttle.
  // Changing just the deadline must not rewrite either side of the transfer.
  const floorAndCreatures = () => rows().filter(r => /^b:(ground|creatures):/.test(r.k));
  const stable = floorAndCreatures();
  live.events = { ...live.events,
    'goodleave:bell': { phase: 'idle', until: instant + 12000 },
    'goodleave:outside': { phase: 'idle', until: instant + 180000 } };
  save(live, liveCache);
  assert.deepEqual(read().events, live.events);
  live.events['goodleave:bell'].until += 17000;
  save(live, liveCache);
  assert.deepEqual(read().events, live.events);
  assert.deepEqual(floorAndCreatures(), stable);
  console.log('PASS live maps across', failures, 'interrupted writes, retry and reload');

  console.log('PASS world serialization, in-place changes, atomic loot transfer, retry and full flush');
} finally {
  db.close();
}
