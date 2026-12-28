// Test the real planner without starting a world or touching persistence.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const result = await build({
  entryPoints: [fileURLToPath(new URL('../src/works.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm',
});
const { planWorks, safeToShut } = await import('data:text/javascript;base64,' +
  Buffer.from(result.outputFiles[0].contents).toString('base64'));

const world = {
  rooms: new Map(['a', 'b', 'c', 'island', 'shared', 'unreachable'].map(id => [id, {}])),
  entryRooms: new Set(['a', 'b', 'c', 'missing']),
  exits: new Map(Object.entries({
    a: ['shared', 'shared'], b: ['shared'], shared: ['a', 'b'],
    c: ['bridge'], bridge: ['island'], island: ['c'],
  }).map(([id, targets]) => [id, targets.map(to_room => ({ to_room }))])),
};
const plan = planWorks(world);
assert.deepEqual(plan.gates, ['a', 'b', 'c']);
assert.deepEqual([...plan.strands], ['c']);
for (const gate of plan.gates) {
  const distances = new Map([[gate, 0]]);
  for (const [room, d] of distances) {
    for (const { to_room } of world.exits.get(room) ?? []) {
      if (!distances.has(to_room)) distances.set(to_room, d + 1);
    }
  }
  for (const room of [...world.rooms.keys(), 'bridge', 'missing']) {
    assert.equal(plan.reach.get(gate).get(room), distances.get(room));
  }
}
for (let mask = 0; mask < 8; mask++) {
  const shut = plan.gates.filter((_, i) => mask & (1 << i));
  assert.equal(safeToShut(world, plan, shut), mask < 3);
}
// The distance plus one must not wrap to zero beyond 65,535 rooms.
const long = { rooms: new Map(), exits: new Map(), entryRooms: new Set(['0']) };
for (let i = 0; i <= 65535; i++) {
  long.rooms.set(String(i), {});
  if (i) long.exits.set(String(i - 1), [{ to_room: String(i) }]);
}
assert.equal(planWorks(long).reach.get('0').get('65535'), 65535);
console.log('PASS gate distances, disconnected rooms, closure veto and wide distances');
