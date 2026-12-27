import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(root + 'schema.sql', 'utf8'));
for (const f of readdirSync(root + 'migrations').filter(f => f.endsWith('.sql')).sort())
  db.exec(readFileSync(root + 'migrations/' + f, 'utf8'));
const rooms = new Map(db.prepare('SELECT * FROM rooms').all().map(r => [r.id, r]));
const mobs = db.prepare('SELECT * FROM mob_spawns').all();
const itemTemplates = new Map(db.prepare('SELECT * FROM item_templates').all().map(r => [r.id, r]));
const mobTemplates = new Map(db.prepare('SELECT * FROM mob_templates').all().map(r => [r.id, r]));
db.close();

const result = await build({
  stdin: { resolveDir: root, contents: `
    export { parse } from './src/parser';
    export { handleGatehouse, gatehouseHeard } from './src/gate';
    export { ZoneDO } from './src/zone';
    export { provokeGrudges } from './src/ai';
  ` },
  bundle: true, write: false, format: 'esm', platform: 'node',
  plugins: [{ name: 'text', setup(b) {
    b.onLoad({ filter: /(?:nip46-bunker|(?:vault|nostr|qrcode)-bundle)\.js$/ },
      a => ({ contents: readFileSync(a.path, 'utf8'), loader: 'text' }));
  } }],
});
const v = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
for (const word of ['squink', 'xyzzy', 'plugh', 'plover', 'frotz']) {
  assert.equal(v.parse(word).verb, word === 'squink' ? word : 'xyzzy');
  assert.doesNotMatch(v.parse(word + 'x').suggestion ?? '', /squink|xyzzy|plugh|plover|frotz/);
}
assert.equal(v.parse('squeek').suggestion, null);
assert.equal(v.parse('attak rat').suggestion, 'attack rat');
const own = [], others = [];
const z = Object.assign(new v.ZoneDO({}, {}), {
  world: { rooms, itemTemplates, mobTemplates, entryRooms: new Set() }, events: new Map(),
  sessions: new Map(), creatures: new Map(), variantBase: new Map(),
  groundTorch: new Map(), campfires: new Map(), inDen: new Map(), traces: new Map(),
  reachable: s => !s.away, fxPose() {},
  sendStatus() {}, creatureNoise() {},
  send: (_, line) => own.push(line), roomFeed: (_, line) => others.push(line),
  roomSound: (_, line, exclude, cls, loud, cue) => {
    if (line.includes('faint, odd noise')) {
      assert.equal(cls, undefined);
      assert.deepEqual(cue, { act: 'echo' });
    }
    others.push(line);
  },
});
// Exercise actual socket routing on both sides of the gatehouse door.
{
  const roomId = 'the-rail-bed', next = 'the-wagon-cutting';
  const zone = Object.assign(Object.create(v.ZoneDO.prototype), {
    world: { ...z.world, exits: new Map([[next, [{dir: 'west', to_room: roomId}]]]) },
    sessions: new Map(), inGatehouse: new Set(['ash', 'bee']), inDen: new Map(),
    events: new Map(), creatureNoise() {},
  });
  function connect(pubkey, room = roomId) {
    const frames = [];
    const s = { pubkey, roomId: room, frames, ws: { readyState: 1, send: raw => frames.push(JSON.parse(raw)) } };
    zone.sessions.set(pubkey, s);
    return s;
  }
  const ash = connect('ash'), bee = connect('bee'), outside = connect('oak'), nearby = connect('elm', next);
  await v.handleGatehouse(zone, ash, 'squink');
  assert.equal(ash.frames.length, 1);
  assert.match(ash.frames.pop().text, /saucer/);
  assert.equal(bee.frames.length, 1);
  assert.equal(bee.frames[0].cls, 'sfx-echo');
  assert.doesNotMatch(bee.frames.pop().text, /squink|saucer|ash/i);
  assert.equal(outside.frames.length + nearby.frames.length, 0);
  zone.inGatehouse.delete('ash');
  await zone.dispatch(ash, v.parse('squink'));
  assert.equal(ash.frames.length, 1);
  assert.equal(bee.frames.length, 0);
  assert.equal(outside.frames.length, 1);
  assert.equal(outside.frames[0].cls, 'sfx-echo');
  assert.equal(nearby.frames.length, 1);
  assert.equal(nearby.frames[0].act, 'echo');
  assert.equal(nearby.frames[0].dir, 'west');
  assert.doesNotMatch(JSON.stringify([outside.frames, nearby.frames]), /squink/i);
}
for (const line of ['squink is what I meant', 'Squink please', 'hello everyone'])
  assert.deepEqual(v.gatehouseHeard(line), { say: line });
assert.deepEqual(v.parse('attak rat', false), { miss: true, suggestion: null });

async function run(id, input, state = {}) {
  assert.ok(rooms.has('the-' + id), id);
  const s = { name: 'Ash', pubkey: 'ash', items: [], roomId: 'the-' + id, ...state };
  z.creatures.clear();
  z.events.clear();
  if (state.light === false) z.events.set('gloam', {phase: 'active', data: s.roomId});
  else if (state.light || id !== 'echo-gallery') s.litUntil = Date.now() + 60000;
  for (const m of mobs.filter(m => m.room_id === s.roomId)) {
    z.creatures.set(m.id, { id: m.id, roomId: s.roomId, templateId: m.template_id, hp: 10, grudges: [] });
  }
  if (s.attacker) z.creatures.set('visitor', { id: 'visitor', roomId: s.roomId, templateId: s.attacker,
    hp: 10, grudges: s.attacker === 'grey-wolf' ? [{pk: s.pubkey, at: Date.now()}] : [] });
  z.noteCreaturesChanged(); // each case replaces the room population above
  await v.provokeGrudges(z, s, false);
  if (s.attacker) assert.equal(z.creatures.get('visitor').target, s.pubkey);
  own.length = others.length = 0;
  for (const line of input.split(';')) await z.dispatch(s, v.parse(line));
  return own.join(' ');
}
for (const [room, input, clue, state] of [
  ['four-ways', 'plugh', /three passages/],
  ['passing-loop', 'lean', /loaded axle/],
  ['passing-loop', 'lean;whistle', /Right away/],
  ['rail-bed', 'whistle', /Hoofbeats/],
  ['gnaw-hole', 'crouch', /left ear/],
  ['weigh-house', 'dance', /Still one/],
  ['weigh-house', 'dance', /Two journeys/, { items: [{itemId: [...itemTemplates.values()].find(t => t.weight > 6 && !t.edible).id}] }],
  ['green', 'dance', /another couple/],
  ['lochan', 'wave', /reflection/],
  ['ferryman-stone', 'nod', /wet cap/],
  ['signal-mast', 'wave', /red diamond/],
  ['staithe-road', 'wave', /wrack line/],
  ['echo-gallery', 'emote claps once.', /hands draw apart/, { light: true }],
  ['boundary-oak', 'emote knock on the trunk', /Come in/],
]) {
  assert.match(await run(room, input, state), clue, room);
  assert.doesNotMatch(others.join(' '), clue);
}
assert.doesNotMatch(await run('passing-loop', 'whistle'), /Right away/);
assert.doesNotMatch(await run('lochan', 'wave Ash'), /reflection/);
assert.doesNotMatch(await run('lochan', 'wave', { light: false }), /reflection/);
assert.doesNotMatch(await run('echo-gallery', 'emote clap'), /hands draw apart/);
assert.doesNotMatch(await run('passing-loop', 'lean;lean;whistle'), /Right away|wall/);
for (const attacker of ['great-gull', 'black-backed-gull']) {
  assert.doesNotMatch(await run('staithe-road', 'wave', { attacker }), /wrack line|gull/i);
}
assert.doesNotMatch(await run('boundary-oak', 'emote knock', { attacker: 'grey-wolf' }), /Come in/);
for (const [id, reply] of [['sunk-bell', /bell|bronze/], ['bell-pit', /runner|metal/],
  ['wreck-ribs', /ribs|hull/], ['withy-drain', /boards|bubble/]]) {
  assert.match(await run(id, 'squink'), reply);
  assert.doesNotMatch(others.join(' '), /squink/i);
}
console.log('Hidden commands, private replies and landmark conditions passed.');
