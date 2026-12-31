// Exercise the real world serializer against disposable transactional SQLite.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/simstore.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { ensureTable, loadSim, newCache, saveSim, sizeReport } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

const db = new DatabaseSync(':memory:');
let failAt = 0, transactions = 0;
const storage = {
  sql: { exec(sql, ...args) {
    const rows = db.prepare(sql).all(...args);
    if (failAt && /^(INSERT|DELETE)/.test(sql) && --failAt === 0) throw Error('interrupted write');
    return rows;
  } },
  transactionSync(fn) {
    transactions++;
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
  {
    // Start on the last combined-row writer. Preserve live creatures,
    // possessions and the history of a taken item and an empty den.
    const srcDir = fileURLToPath(new URL('../src/', import.meta.url));
    const previous = await build({
      stdin: { contents: execFileSync('git', ['show', 'e4939463e55dc2f08a32c9b791880401fa5871c8:game-server/src/simstore.ts'],
        { cwd: srcDir, encoding: 'utf8' }), resolveDir: srcDir, loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'node',
    });
    const old = await import('data:text/javascript;base64,' + Buffer.from(previous.outputFiles[0].contents).toString('base64'));
    old.saveSim(storage, {
      savedAt: Date.now(), ground: { oak: ['hood'] }, traces: {},
      creatures: [{ id: 'alive', roomId: 'oak', carries: ['knife'] }],
      placedSpawns: ['hood@oak','knife@oak'], seededDens: ['alive','empty'],
      deathsOwed: [{ id:'d', at:1, owner:'a', rows:['old'] }],
      theftsOwed: [{ row:'r', at:2, owner:'b' }],
      giftsOwed: [{ id:'g', at:3, owner:'b', grants:[{ row:'new', item:'bread' }] }],
      jobsTaken: { n:{ at:1, settling:{ done:[0] } } },
      walked: { test: ['oak'] },
    }, old.newCache(), shard);
    const legacy = rows(), memo = newCache(), state = read(memo);
    assert.ok(legacy.some(r => r.k === 'b:seeded'));
    for (const cut of [1,2,3]) {
      failAt = cut;
      assert.throws(() => save(state,memo), /interrupted write/);
      assert.deepEqual(rows(), legacy);
      assert.deepEqual(read(), state);
      assert.equal(memo.savedRows, 0);
      assert.equal(memo.volume.wroteSpawnChars, 0);
      assert.ok(memo.volume.jsonSpawnChars > 0);
    }
    save(state,memo);
    assert.equal(memo.savedRows, 2);
    assert.equal(memo.volume.wroteSpawnChars, memo.savedChars);
    assert.ok(memo.volume.jsonSpawnChars > memo.volume.wroteSpawnChars);
    assert.ok(!rows().some(r => r.k === 'b:seeded'));
    assert.deepEqual(read(), state);
    const split = rows();
    memo.ledgersInMeta = true;
    for (const cut of [1,2,3]) {
      failAt = cut;
      assert.throws(() => save(state,memo), /interrupted write/);
      assert.deepEqual(rows(), split);
      assert.ok(!memo.foldTold);
    }
    save(state,memo);
    assert.ok(memo.foldTold);
    const oldCache = old.newCache(), back = old.loadSim(storage,oldCache);
    assert.deepEqual(back,state);
    old.saveSim(storage, back, oldCache, shard);
    assert.deepEqual(read(),state);
    db.exec('DELETE FROM sim_kv');
    console.log('PASS atomic spawn split, retry, rollback and re-upgrade');
  }
  {
    const ids = Array.from({ length: 2350 }, (_, i) => 'old-road-room-' + i);
    const data = { walked: ids, wallMarks: ids.slice().reverse(), trail: ids.slice(0, 513) };
    const seed = db.prepare('INSERT INTO sim_kv(k,v) VALUES (?,?)');
    seed.run('b:meta', '{"savedAt":123,"creaturesAt":{}}');
    seed.run('b:walk:private-test', JSON.stringify(data));
    seed.run('b:walk:other', JSON.stringify({ walked: ids.slice(0,512), wallMarks: [] }));
    seed.run('b:seeded', '{"placedSpawns":[],"seededDens":[]}');
    const initial = rows(), cache = newCache(), state = read(cache);
    const player = 'private-test', head = 'b:walk:' + player;
    const blocks = () => rows().filter(r => r.k.startsWith('b:walkpart:'));
    const size = key => rows().find(r => r.k === key).v.length;
    assert.doesNotMatch(sizeReport(new Map(rows().map(r => [r.k,r.v]))), /private-test/);
    const originalSize = size(head);
    for (let cut=1;cut<=10;cut++) {
      failAt = cut;
      assert.throws(() => save(state, cache), /interrupted write/);
      assert.deepEqual(rows(),initial);
      assert.equal(cache.walkedWroteAt,0);
    }
    save(state,cache);
    assert.equal(blocks().length,9);
    assert.ok(rows().every(r=>r.v.length<65536));
    assert.deepEqual(read(),state);
    const before = rows(), resumed = newCache(), walk = read(resumed);
    walk.walked[player].push('new-place');
    save(walk,resumed);
    assert.deepEqual(rows(),before,'one-minute throttle');
    resumed.walkedWroteAt = 0;
    const stringify = JSON.stringify;
    let encodedBlocks = 0;
    JSON.stringify = (obj,...rest) => {
      if (Array.isArray(obj) && obj.length === 512) encodedBlocks++;
      return stringify(obj,...rest);
    };
    try { save(walk,resumed); } finally { JSON.stringify = stringify; }
    assert.equal(encodedBlocks,0,'unchanged exploration blocks reused');
    assert.equal(resumed.savedRows,1);
    assert.deepEqual(rows().filter(r=>r.k!==head),before.filter(r=>r.k!==head));
    assert.deepEqual(read(),walk);
    console.log('PASS exploration bytes before split / ordinary append',originalSize,size(head));
    const block = blocks()[0];
    db.prepare('DELETE FROM sim_kv WHERE k=?').run(block.k);
    const isolated = newCache(), partial = read(isolated);
    assert.ok(isolated.damagedWalks.has(player));
    assert.deepEqual(partial.walked.other,walk.walked.other);
    const protectedRows = () => rows().filter(r=>r.k.endsWith(player));
    const intact = protectedRows();
    isolated.walksTogether = true;
    isolated.walkedWroteAt = 0;
    partial.walked[player].push('cannot-overwrite');
    save(partial,isolated);
    assert.ok(!isolated.walksFolded);
    assert.deepEqual(protectedRows(),intact);
    seed.run(block.k,block.v);
    assert.deepEqual(read(),walk,'physical row order cannot change discovery order');
    seed.run('b:walkpart:trail:1:orphan',block.v);
    const orphan = newCache();
    assert.deepEqual(read(orphan),walk);
    assert.ok(orphan.damagedWalks.has('orphan'));
    db.exec("DELETE FROM sim_kv WHERE k='b:walkpart:trail:1:orphan'");
    const prior = rows();
    delete walk.trail[player];
    walk.walked.other.push('room-513');
    resumed.walkedWroteAt = 0;
    failAt = 4;
    assert.throws(()=>save(walk,resumed),/interrupted write/);
    assert.deepEqual(rows(),prior);
    save(walk,resumed);
    assert.deepEqual(read(),walk);
    assert.ok(!blocks().some(r=>r.k.includes(':trail:')));
    const folded = newCache();
    folded.walksTogether = true;
    folded.ledgersInMeta = true;
    const back = read(folded), splitRows = rows();
    failAt = 3;
    assert.throws(()=>save(back,folded),/interrupted write/);
    assert.deepEqual(rows(),splitRows);
    assert.ok(!folded.walksFolded);
    save(back,folded);
    assert.equal(blocks().length,0);
    const srcDir = fileURLToPath(new URL('../src/', import.meta.url));
    const previous = await build({
      stdin: { contents: execFileSync('git', ['show', 'f39fe44d4b5e86ef5e53b86aff803f2857139348:game-server/src/simstore.ts'],
        { cwd: srcDir, encoding: 'utf8' }), resolveDir: srcDir, loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'node',
    });
    const old = await import('data:text/javascript;base64,' + Buffer.from(previous.outputFiles[0].contents).toString('base64'));
    const oldCache = old.newCache(), oldState = old.loadSim(storage,oldCache);
    assert.deepEqual(oldState,walk);
    oldState.walked.other.push('after-rollback');
    oldCache.walkedWroteAt = 0;
    old.saveSim(storage,oldState,oldCache,shard);
    const again = newCache(), upgraded = read(again);
    save(upgraded,again);
    assert.deepEqual(read(),oldState);
    delete upgraded.walked[player];
    delete upgraded.wallMarks[player];
    again.lastFullFlushAt = 0;
    save(upgraded,again);
    assert.ok(!rows().some(r=>r.k.endsWith(player)));
    assert.deepEqual(read(),upgraded);
    db.exec('DELETE FROM sim_kv');
    const long = Array.from({length:512}, (_,i) => 'a-room-with-a-particularly-long-name-here-'+i+'-雪-"');
    const big = { walked: long, wallMarks: long, trail: long };
    seed.run('b:meta','{"creaturesAt":{}}');
    seed.run('b:seeded','{"placedSpawns":[],"seededDens":[]}');
    seed.run('b:walk:long',JSON.stringify(big));
    const longCache = newCache(), huge = read(longCache);
    assert.ok(size('b:walk:long')>65536);
    save(huge,longCache);
    assert.ok(rows().every(r=>Buffer.byteLength(r.v)<65536));
    assert.deepEqual(read(),huge);
    const damaged = blocks()[0];
    db.prepare('UPDATE sim_kv SET v=? WHERE k=?').run('{',damaged.k);
    const broken = newCache(), safe = read(broken);
    assert.ok(broken.damagedWalks.has('long'));
    const kept = rows();
    broken.walkedWroteAt = 0;
    save(safe,broken);
    assert.deepEqual(rows(),kept);
    db.exec('DELETE FROM sim_kv');
    console.log('PASS exploration block boundaries, interrupted saves, reset, rollback and removal');
  }
  // Live spawn sets are never copied into the committed cache by reference.
  // Replace one entry in place, fail a write, then retry and prepare rollback.
  {
    const memo = newCache(), data = {
      savedAt: Date.now(), creatures: [], ground: { oak: ['hood'] }, traces: {},
      placedSpawns: new Set(['hood@oak','knife@pit']), seededDens: new Set(['wolf','bear']),
    };
    save(data, memo);
    const before = rows(), count = memo.savedRows;
    data.seededDens.delete('wolf');
    data.seededDens.add('fox');
    data.ground.oak.push('axe');
    data.placedSpawns.add('axe@oak');
    failAt = 3;
    assert.throws(() => save(data, memo), /interrupted write/);
    assert.deepEqual(rows(), before);
    save(data, memo);
    assert.equal(memo.savedRows, count + 3);
    const disk = read();
    assert.deepEqual(disk.ground, data.ground);
    assert.deepEqual(disk.seededDens, ['bear','fox']);
    assert.deepEqual(disk.placedSpawns, ['axe@oak','hood@oak','knife@pit']);
    data.placedSpawns.delete('hood@oak');
    data.placedSpawns.add('hood@oak');
    save(data, memo);
    assert.equal(memo.savedRows, count + 3, 'order alone changes no rows');
    memo.ledgersInMeta = true;
    save(data, memo);
    assert.deepEqual(read(), disk);
    db.exec('DELETE FROM sim_kv');
  }
  // Reuse only ordering, never object identity. Replace a creature under
  // the same ID and move its item into a different room of the same shard.
  {
    db.exec('DELETE FROM sim_kv');
    const memo = newCache();
    const data = {
      savedAt: Date.now(),
      creatures: new Map([['z', { id: 'z', roomId: 'pit', carries: ['knife'] }],
                          ['a', { id: 'a', roomId: 'pit', carries: [] }]]),
      ground: new Map([['10', ['hood']], ['2', ['ring']]]), traces: {},
    };
    save(data, memo);
    const written = () => Object.entries(memo.volume).reduce((sum,[k,v]) => k.startsWith('wrote') ? sum+v : sum,0);
    const before = rows(), writes = memo.savedRows, chars = memo.savedChars;
    assert.equal(written(), chars);
    data.creatures.set('z', { id: 'z', roomId: 'pit', carries: [] });
    data.ground.set('cave', [...data.ground.get('10'), 'knife']);
    data.ground.delete('10');
    // A later serialization error must leave the entire batch unstarted.
    const stringify = JSON.stringify, priorTransactions = transactions;
    try {
      JSON.stringify = (value, ...args) => {
        if (value?.cave?.g) throw Error('interrupted serialization');
        return stringify(value, ...args);
      };
      assert.throws(() => save(data, memo), /interrupted serialization/);
    } finally { JSON.stringify = stringify; }
    assert.equal(transactions, priorTransactions);
    assert.deepEqual(rows(), before);
    assert.equal(memo.savedRows, writes);
    assert.equal(memo.savedChars, chars);
    assert.equal(written(), chars);
    save(data, memo);
    assert.equal(written(), memo.savedChars);
    const restored = read();
    assert.deepEqual(restored.ground, { '2': ['ring'], cave: ['hood', 'knife'] });
    assert.deepEqual(restored.creatures.map(c => [c.id,c.carries]), [['a',[]],['z',[]]]);
    const committedWrites = memo.savedRows;
    data.creatures = new Map([...data.creatures].reverse());
    save(data, memo);
    assert.equal(memo.savedRows, committedWrites, 'insertion order alone must not cause a write');
    data.ground.get('cave').pop();
    data.creatures.get('a').carries.push('knife');
    save(data, memo);
    const next = read();
    assert.deepEqual(next.creatures[0].carries, ['knife']);
    assert.deepEqual(next.ground.cave, ['hood']);
    db.exec('DELETE FROM sim_kv');
  }
  // A shorter shard follows a longer one. A failed transaction must not
  // publish warnings, consume the first summary or advance the cache.
  {
    const memo = newCache(), warnings = [];
    const data = {
      savedAt: Date.now(), ground: {}, traces: {},
      creatures: [
        { id: 'z', roomId: 'oak', carries: ['shield'] },
        { id: 'a', roomId: 'oak', carries: ['axe'] },
        { id: 'b', roomId: 'pit', carries: ['lamp'], note: 'x'.repeat(66000) },
      ],
    };
    const warn = console.warn, stringify = JSON.stringify;
    try {
      console.warn = msg => warnings.push(msg);
      JSON.stringify = (...args) => {
        assert.equal(db.isTransaction, false, 'no serialization inside a transaction');
        return stringify(...args);
      };
      failAt = 2;
      assert.throws(() => save(data, memo), /interrupted write/);
      assert.deepEqual(rows(), []);
      assert.deepEqual(warnings, []);
      save(data, memo);
      data.creatures[2].carries.push(data.creatures[0].carries.pop());
      save(data, memo);
    } finally { console.warn = warn; JSON.stringify = stringify; }
    assert.equal(warnings.filter(msg => msg.includes('b:creatures:deep at ')).length, 2);
    assert.equal(warnings.filter(msg => msg.includes('b:creatures:deep biggest')).length, 1);
    assert.deepEqual(read().creatures.map(c => [c.id, c.carries]), [
      ['a', ['axe']], ['z', []], ['b', ['lamp', 'shield']],
    ]);
    db.exec('DELETE FROM sim_kv');
  }
  {
    // Three blocks within one row. A failed transfer must not publish even
    // the first block, and untouched blocks should survive the retry by reference.
    const memo = newCache();
    const data = {
      savedAt: Date.now(), creatures: [], traces: {}, walked: { test: ['r00'] },
      ground: new Map(Array.from({ length: 35 }, (_, i) => ['r' + String(i).padStart(2, '0'), ['hood']])),
      groundCond: new Map([['ring@r15', 1], ['hood@r15', 2], ['hood@r16', 3]]),
      groundStack: new Map([['hood@r16', [{ c: 5 }]]]),
    };
    data.ground.get('r15').push('ring');
    data.ground.get('r16').push('hood');
    save(data, memo);
    const disk = rows(), blocks = memo.vals.get('b:ground:deep').blocks;
    assert.equal(blocks.length, 3);
    data.ground.get('r16').push(data.ground.get('r15').pop());
    data.groundCond.delete('ring@r15');
    data.groundCond.set('ring@r16', 0);
    data.groundStack.get('hood@r16')[0].c--;
    failAt = 1;
    assert.throws(() => save(data, memo), /interrupted write/);
    assert.deepEqual(rows(), disk);
    assert.equal(memo.vals.get('b:ground:deep').blocks, blocks);
    save(data, memo);
    const after = memo.vals.get('b:ground:deep').blocks;
    assert.notEqual(after[0], blocks[0]);
    assert.notEqual(after[1], blocks[1]);
    assert.equal(after[2], blocks[2]);
    const verify = () => {
      const restored = read();
      for (const id of ['ground','groundCond','groundStack']) assert.deepEqual(restored[id], Object.fromEntries(data[id]));
    };
    verify();
    const writes = memo.savedRows;
    data.groundCond = new Map([...data.groundCond].reverse());
    save(data, memo);
    assert.equal(memo.savedRows, writes);
    data.groundCond.set('ring@r16', 7);
    data.groundStack.set('hood@r16', [{ c: 0, l: 'bottom' }]);
    save(data, memo);
    verify();
    data.groundCond.delete('hood@r15'); // remove the last slot in the reversed map
    data.ground.delete('r15');
    save(data, memo);
    verify();
    const fresh = newCache();
    save(read(fresh), fresh);
    assert.equal(fresh.savedRows, 0);
    db.exec('DELETE FROM sim_kv');
    console.log('PASS floor block reuse, interrupted transfer, metadata replacement and removal');
  }
  {
    const memo = newCache(), key = 'b:creatures:wood';
    const creatures = Array.from({ length: 33 }, (_, i) => ({
      id: 'c' + (100 + i), roomId: 'oak', carries: i === 15 ? ['ring'] : [],
    }));
    const data = { savedAt: Date.now(), creatures, ground: {}, traces: {}, walked: { test: ['oak'] } };
    save(data, memo);
    const disk = rows(), prior = memo.vals.get(key).blocks;
    creatures.reverse();
    save(data, memo);
    assert.deepEqual(rows(), disk, 'reordered input keeps every clean block');
    assert.equal(memo.vals.get(key).blocks, prior);
    creatures.reverse();
    assert.equal(prior.length, 3);
    creatures[16].carries.push(creatures[15].carries.pop());
    failAt = 1;
    assert.throws(() => save(data, memo), /interrupted write/);
    assert.deepEqual(rows(), disk);
    assert.equal(memo.vals.get(key).blocks, prior);
    save(data, memo);
    const next = memo.vals.get(key).blocks;
    assert.notEqual(next[0], prior[0]);
    assert.notEqual(next[1], prior[1]);
    assert.equal(next[2], prior[2]);
    assert.deepEqual(read().creatures, creatures);
    const last = creatures.pop();
    save(data, memo);
    assert.deepEqual(read().creatures, creatures);
    creatures.push(last);
    save(data, memo);
    assert.deepEqual(read().creatures, creatures);
    const fresh = newCache();
    save(read(fresh), fresh);
    assert.equal(fresh.savedRows, 0);
    db.exec('DELETE FROM sim_kv');
    console.log('PASS creature block transfer, interrupted save, retry, tail removal and regrowth');
  }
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
  // Recreate a pre-split save. The first real save also moves items across
  // shards below. Every interrupted write must leave this exact world intact.
  const row = key => db.prepare('SELECT v FROM sim_kv WHERE k=?').get(key)?.v;
  const replaceRow = (key, v) => db.prepare('UPDATE sim_kv SET v=? WHERE k=?').run(JSON.stringify(v), key);
  const groups = {
    at: 13, flownAt: 11, gone: { old: 12 },
    packs: { west: { line: 'grey-wolf', home: 'oak', size: 3, peak: 4, quarry: 'hind' } },
    tally: { since: 1, flights: 2, chases: 3, caught: 1, stolen: 0, kills: { wolf: { hind: 1 } } },
  };
  replaceRow('b:meta', { ...JSON.parse(row('b:meta')), groups });
  const prior = rows();
  const original = read(liveCache);
  assert.deepEqual(original.groups, groups);
  live.groups = structuredClone(original.groups);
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
  assert.deepEqual(JSON.parse(row('b:groups')), groups);
  assert.ok(!Object.hasOwn(JSON.parse(row('b:meta')), 'groups'));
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
  // Force a split with no other change, even inside the metadata throttle.
  const beforeGroups = rows().filter(r => r.k !== 'b:meta' && r.k !== 'b:groups');
  // Approximate the observed 73 KiB metadata row, including pending receipts.
  const large = structuredClone(groups);
  for (let i = 0; i < 310; i++) large.packs['pack-' + i] = { ...groups.packs.west };
  const meta = JSON.parse(row('b:meta'));
  meta.events.fixture = { phase: 'idle', until: instant, data: 'x'.repeat(47 * 1024) };
  meta.deathsOwed = [{ id: 'death-test' }];
  meta.theftsOwed = [{ row: 'theft-test' }];
  meta.giftsOwed = [{ id: 'gift-test' }];
  replaceRow('b:meta', { ...meta, groups: large });
  const oldSize = row('b:meta').length;
  assert.ok(oldSize > 64 * 1024);
  db.exec("DELETE FROM sim_kv WHERE k='b:groups'");
  const splitCache = newCache(), oldSave = read(splitCache);
  const oldRows = rows();
  for (const point of [1, 2]) {
    failAt = point;
    assert.throws(() => save(oldSave, splitCache), /interrupted write/);
    assert.deepEqual(rows(), oldRows);
    assert.deepEqual(read(), oldSave);
  }
  save(oldSave, splitCache);
  assert.equal(splitCache.savedRows, 2);
  assert.ok(row('b:meta').length < 64 * 1024 && row('b:groups').length < 64 * 1024);
  console.log('PASS metadata split', oldSize, 'into', row('b:meta').length, 'and', row('b:groups').length);
  assert.deepEqual(read(), oldSave);
  assert.ok(!Object.hasOwn(JSON.parse(row('b:meta')), 'groups'));
  assert.deepEqual(rows().filter(r => r.k !== 'b:meta' && r.k !== 'b:groups'), beforeGroups);
  const resumed = newCache(), world = read(resumed);
  save(world, resumed);
  assert.equal(resumed.savedRows, 0);
  const untouched = rows().filter(r => r.k !== 'b:groups');
  world.groups.tally.kills.wolf.hind++;
  delete world.groups.packs.west.quarry;
  save(world, resumed);
  assert.equal(resumed.savedRows, 1);
  assert.deepEqual(rows().filter(r => r.k !== 'b:groups'), untouched);
  assert.deepEqual(read().groups, world.groups);
  const groupJson = row('b:groups');
  world.events['goodleave:bell'].until++;
  save(world, resumed);
  assert.equal(resumed.savedRows, 2);
  assert.equal(row('b:groups'), groupJson);
  // A stale inline copy cannot resurrect deleted packs on a mixed-format wake.
  replaceRow('b:meta', { ...JSON.parse(row('b:meta')), groups });
  const mixed = newCache(), winner = read(mixed);
  assert.deepEqual(winner.groups, world.groups);
  winner.groups.packs = {};
  save(winner, mixed);
  assert.ok(!Object.hasOwn(JSON.parse(row('b:meta')), 'groups'));
  assert.deepEqual(read().groups.packs, {});
  assert.deepEqual(read().ground, recovered.ground);
  assert.deepEqual(read().groundInstances, recovered.groundInstances);
  mixed.lastFullFlushAt = 0;
  save(winner, mixed);
  assert.deepEqual(read().groups, winner.groups);
  {
    // The live revision may skip traversal only after a successful check.
    const tracked = newCache(), active = read(tracked);
    let scans = 0;
    active.groups.packs = new Proxy(active.groups.packs, { ownKeys(o) { scans++; return Reflect.ownKeys(o); } });
    const persist = rev => saveSim(storage, active, tracked, shard, rev);
    persist(0);
    assert.ok(scans > 0);
    scans = 0;
    persist(0);
    assert.equal(scans, 0);
    active.groups.tally.kills.wolf.hind++;
    failAt = 1;
    assert.throws(() => persist(1), /interrupted write/);
    assert.deepEqual(read().groups, winner.groups);
    persist(1);
    assert.deepEqual(read().groups, active.groups);
    active.groups = structuredClone(winner.groups);
    persist(1);
    assert.deepEqual(read().groups, winner.groups, 'replacement with same revision must be checked');

    // Run the actual pre-split serializer on the same scratch SQLite table.
    const srcDir = fileURLToPath(new URL('../src/', import.meta.url));
    const previous = await build({
      stdin: { contents: execFileSync('git', ['show', '6dcc6f209573346f40d4bdaa4f2113f367c59f4e:game-server/src/simstore.ts'],
        { cwd: srcDir, encoding: 'utf8' }), resolveDir: srcDir, loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'node',
    });
    const old = await import('data:text/javascript;base64,' + Buffer.from(previous.outputFiles[0].contents).toString('base64'));
    const prep = newCache(), before = read(prep), splitRows = rows();
    prep.groupsInMeta = true;
    prep.ledgersInMeta = true;
    for (const point of [1, 2]) {
      failAt = point;
      assert.throws(() => save(before, prep), /interrupted write/);
      assert.deepEqual(rows(), splitRows);
      assert.ok(!prep.groupsFolded);
    }
    save(before, prep);
    assert.ok(prep.groupsFolded);
    assert.equal(row('b:groups'), undefined);
    assert.deepEqual(JSON.parse(row('b:meta')).groups, before.groups);
    before.groups.tally.flights++;
    save(before, prep);
    assert.equal(row('b:groups'), undefined);
    const past = old.newCache(), back = old.loadSim(storage, past);
    assert.deepEqual(back, before);
    back.groups.at++;
    past.lastFullFlushAt = 0;
    old.saveSim(storage, back, past, shard);
    const upgraded = newCache(), returned = read(upgraded);
    assert.deepEqual(returned, back);
    const goodMeta = JSON.parse(row('b:meta'));
    for (const bad of [false, [], { ...groups, packs: [] }, { ...groups, gone: null },
        { ...groups, packs: { bad: null } }, { ...groups, tally: { since: 1, kills: { wolf: null } } }]) {
      replaceRow('b:meta', { ...goodMeta, groups: bad });
      const untouchedRows = rows();
      assert.throws(() => read(), /invalid b:groups/);
      assert.deepEqual(rows(), untouchedRows);
    }
    replaceRow('b:meta', goodMeta);
    save(returned, upgraded);
    assert.deepEqual(read(), back);
    assert.deepEqual(JSON.parse(row('b:groups')), back.groups);
    console.log('PASS rollback through 6dcc6f2, interruption, invalid legacy data and revision checks');
  }
  replaceRow('b:groups', null);
  const broken = rows();
  assert.throws(() => read(), /invalid b:groups/);
  assert.deepEqual(rows(), broken);
  console.log('PASS group split, independent writes, retry, stale metadata and reload');
  console.log('PASS live maps across', failures, 'interrupted writes, retry and reload');

  console.log('PASS world serialization, in-place changes, atomic loot transfer, retry and full flush');
} finally {
  db.close();
}
