// What 'look' says against what the room shows (the look audit, 2026-12-07), on
// the real world: a creature hidden from the room list is hidden from a named look
// and its ordinals; a den's inside is the house, not the street; 'look water' needs
// water; a body or a parcel the room names answers to its name; look up and down.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'nomad-look-'));
const db = new DatabaseSync(':memory:');
const saved = new DatabaseSync(':memory:');
try {
  await build({
    stdin: { contents: "export {ZoneDO} from './zone'; export * as verbs from './verbs'; export * as chips from './chips'; export * as den from './den'; export * as gate from './gate'; export * as events from './events'; export * as ai from './ai'; export {parse} from './parser'; export {LURKERS, REFLECTING_ROOMS, FISHING_ROOMS, JOB_PARCEL, SLOT_WORD} from './zone-data';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'zone.mjs'), logLevel: 'silent',
  });
  const { ZoneDO, verbs, chips, den, gate, events, ai, parse, LURKERS, REFLECTING_ROOMS, FISHING_ROOMS, JOB_PARCEL, SLOT_WORD } = await import(pathToFileURL(join(dir, 'zone.mjs')));
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  for (const file of readdirSync(join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync(join(root, 'migrations', file), 'utf8'));
  const statement = (query, args = []) => ({
    bind: (...values) => statement(query, values),
    all: async () => ({ results: db.prepare(query).all(...args) }),
    first: async () => db.prepare(query).get(...args) ?? null,
    run: async () => ({ meta: db.prepare(query).run(...args) }),
  });
  const storage = {
    sql: { exec(query, ...args) { const rows = saved.prepare(query).all(...args); rows.toArray = () => rows; return rows; } },
    get: async () => undefined, delete: async () => {}, transactionSync: fn => fn(), getAlarm: async () => null, setAlarm: async () => {},
  };
  const env = { DB: { prepare: statement, batch: async rows => Promise.all(rows.map(row => row.all())) }, RELAYS: '' };
  const z = new ZoneDO({ storage, getWebSockets: () => [], waitUntil: () => {} }, env);
  await z.init('door');
  const told = [];
  const mk = (pubkey, name, roomId) => ({ pubkey, name, roomId, items: [], visited: new Set(), away: false, hp: 100, maxHp: 100, ws: { send: (m) => told.push(JSON.parse(m).text ?? '') } });
  const me = mk('looker', 'Looker', 'gate');
  z.sessions.set(me.pubkey, me);
  z.litFor = () => true; // daylight for every look below unless a test says otherwise
  const look = async (s, arg) => { told.length = 0; await verbs.cmdLook(z, s, arg); return told.join('\n'); };
  const room = (s) => { told.length = 0; return z.describeRoom(s, true, true); };
  const world = z.world;

  // 1. ONE RULE FOR WHO IS SEEN: a crawler gone back into the dark mid-fight is in
  // no list, so the visible one beside it is '1' and a named look reads that one
  {
    const id = [...LURKERS].find((t) => world.mobTemplates.has(t));
    const t = world.mobTemplates.get(id);
    const at = 'gate';
    for (const c of [...z.creatures.values()]) if (c.roomId === at) z.creatures.delete(c.id);
    const base = { templateId: id, roomId: at, hp: t.max_hp, maxHp: t.max_hp };
    z.creatures.set('faded', { ...base, id: 'faded', hidden: true, target: 'someone-else', hp: 1 });
    z.creatures.set('shown', { ...base, id: 'shown' });
    z.byRoomValid = false;
    assert.equal(z.findCreatureIn(at, t.name, me)?.id, 'shown', 'the one in the list is the first');
    assert.equal(z.findCreatureIn(at, `2 ${t.name}`, me), null, 'and there is no second');
    assert.ok(z.lurkerUnseen(z.creatures.get('faded'), me), 'the faded one is unseen');
    const said = room(me);
    assert.equal(said.split(new RegExp(t.name.replace(/^(a|an|the) /i, ''), 'i')).length - 1 <= 2, true, 'the room names it once: ' + said);
    z.creatures.delete('faded'); z.creatures.delete('shown');
  }

  // 3. A DEN'S INSIDE IS THE HOUSE
  {
    const site = [...world.rooms.values()].find((r) => r.region === 'den' && !world.entryRooms.has(r.id))?.id
      ?? [...world.rooms.keys()].find((r) => r !== 'gate');
    const d = { roomId: site, holder: 'looker', claimedAt: 0, tendedAt: Date.now(), barred: true, hearth: true, hides: false, rattle: false, rack: false, larder: false, smoke: false, butt: false, whet: false, frame: false, stakes: false, slit: false, cellar: false, bolthole: '', snares: false, snareAt: 0, water: 0, waterAt: 0 };
    z.dens.set('looker', d);
    me.roomId = site;
    z.inDen.set('looker', 'looker');
    const street = mk('streeter', 'Streeter', site);
    z.sessions.set(street.pubkey, street);
    const t = world.mobTemplates.get('rat') ?? [...world.mobTemplates.values()][0];
    z.creatures.set('yard-rat', { id: 'yard-rat', templateId: t.id, roomId: site, hp: t.max_hp, maxHp: t.max_hp });
    z.byRoomValid = false;
    const inside = room(me);
    assert.ok(!/Streeter is here/.test(inside), 'the wanderer in the street is not "here"');
    assert.ok(!new RegExp(`${t.name} is here`, 'i').test(inside), 'nor the beast in the yard');
    assert.match(inside, /Streeter — at your door/, 'the shutter shows who waits at the door');
    assert.match(await look(me, 'shelf'), /plank shelf/, 'the shelf the room names answers');
    assert.match(await look(me, 'hearth'), /ring of stones/, 'and the hearth it has');
    assert.match(await look(me, 'floor'), /rush mat/, "'look floor' is the mat");
    assert.match(await look(me, parse('look down').arg), /rush mat/, "and so is 'look down'");
    assert.doesNotMatch(await look(me, 'larder'), /boxed in/, 'and not a larder it was never given');
    assert.doesNotMatch(await look(me, 'streeter'), /Streeter/, 'the street is not looked at through the wall');
    assert.doesNotMatch(await look(me, t.name), /hp|wounded|unhurt|is here/i, 'nor its beast');
    assert.match(await look(me, 'north'), /wall/, 'no bearing through the walls');
    assert.doesNotMatch(await look(me, 'sky'), /cloud drifting|rain/i, 'the sky is a roof');
    // from the street, the man inside is behind his door
    z.inDen.delete('looker');
    z.inDen.set('looker', 'looker');
    assert.doesNotMatch(await look(street, 'looker'), /Looker/, 'nobody is named through a barred door');
    assert.doesNotMatch(await look(street, 'shelf'), /plank shelf/, 'and the shelf is not seen from the street');
    z.inDen.delete('looker'); z.dens.delete('looker'); z.sessions.delete(street.pubkey); z.creatures.delete('yard-rat');
    me.roomId = 'gate';
  }

  // 4. 'LOOK WATER' NEEDS WATER, AND A REFLECTION A STILL POOL
  {
    for (const r of ['the-weir', 'pocket-of-air', 'the-trap-line', 'the-eel-run']) assert.ok(!REFLECTING_ROOMS.has(r), r + ' throws no face back');
    for (const r of REFLECTING_ROOMS) assert.ok(FISHING_ROOMS.has(r) && world.rooms.has(r), r + ' is a real pool');
    const dry = [...world.rooms.values()].filter((r) => !/water|pool|pond|stream|river|beck|brook|mere|sea|tide|ford|puddle|well|spring|marsh|mire|fen|ditch|weir|drip|wet|flood|channel|canal|cistern|sump|leat|race|burn/i.test(r.description) && ['road', 'out', 'upper'].includes(r.region)).slice(0, 25);
    assert.ok(dry.length > 5, 'there are dry rooms to try');
    for (const r of dry) { me.roomId = r.id; const said = await look(me, 'water'); assert.doesNotMatch(said, /Standing water|still|reflection|your own face/i, `no water made up at ${r.id}: ${said}`); }
    me.roomId = 'the-weir';
    for (let i = 0; i < 20; i++) assert.doesNotMatch(await look(me, 'water'), /your own face|your reflection|face back/i, 'the weir pours; no face in it');
    me.roomId = 'the-millpond';
    let faced = false;
    for (let i = 0; i < 5 && !faced; i++) faced = /face|reflection/i.test(await look(me, 'water'));
    assert.ok(faced, 'the millpond still throws a face back');
    me.roomId = 'gate';
  }

  // 5. WHAT THE ROOM NAMES ANSWERS: a body being eaten, and a parcel on the floor
  {
    const at = [...world.rooms.values()].find((r) => r.region === 'road' && !world.entryRooms.has(r.id)).id;
    me.roomId = at;
    for (const c of [...z.creatures.values()]) if (c.roomId === at) z.creatures.delete(c.id);
    z.traces.delete(at);
    const rat = world.mobTemplates.get('rat') ? 'rat' : [...world.mobTemplates.keys()][0];
    const eaterT = [...world.mobTemplates.values()].find((t) => t.id !== rat && !t.is_boss);
    z.creatures.set('eater', { id: 'eater', templateId: eaterT.id, roomId: at, hp: eaterT.max_hp, maxHp: eaterT.max_hp, eatingOn: 'kill', eatingWhat: rat, eatingIn: at, eatingUntil: Date.now() + 600_000 });
    z.byRoomValid = false;
    const refs = chips.bodyRefs(z, at);
    if (refs.some((b) => b.id === rat)) {
      const name = world.mobTemplates.get(rat).name.replace(/^(a|an|the) /i, '');
      assert.match(room(me), new RegExp(`A dead ${name} lies here`), 'the room names the body being eaten');
      assert.match(await look(me, `dead ${name}`), new RegExp(`A dead ${name} lies on .*is at it`), 'and a close look finds that body');
    } else assert.fail('the meal is drawn');
    z.creatures.delete('eater');
    // a sealed parcel on the floor
    z.dropInstance(at, JOB_PARCEL, 'note-xyz');
    const pName = world.itemTemplates.get(JOB_PARCEL).name;
    assert.match(room(me), /seals unbroken/, 'the room names the parcel');
    const read = await look(me, 'parcel');
    assert.match(read, /It lies here on/, 'and look finds it: ' + read);
    assert.doesNotMatch(read, /note-xyz|keeper's hand/, 'without whose note it is');
    z.groundInstances.delete(at);
    me.roomId = 'gate';
    void pName;
  }

  // 1b. A WAY UNDER WATER IS SAID IN THE ROOM, AND STAYS IN THE LIST (rome, 2026-12-07)
  {
    const pipe = 'the-silted-pipe';
    const from = [...world.exits.entries()].find(([, es]) => es.some((e) => e.to_room === pipe))?.[0];
    assert.ok(from, 'a room leads into the silted pipe');
    const dir = world.exits.get(from).find((e) => e.to_room === pipe).dir;
    const before = z.events.get('cave-ways');
    z.events.set('cave-ways', { ...(before ?? {}), data: JSON.stringify({ shut: [pipe] }) });
    me.roomId = from;
    const said = room(me);
    assert.match(said, new RegExp(`The way ${dir} goes down into black water standing to the roof`), 'the room says the way is under water: ' + said);
    assert.match(said, new RegExp(`Exits:[^\\n]*\\b${dir}\\b`), 'and the way is still in the list');
    told.length = 0; await verbs.cmdGo(z, me, dir);
    assert.match(told.join('\n'), /under water/, 'and the step agrees');
    z.events.set('cave-ways', { ...(before ?? {}), data: JSON.stringify({ shut: [] }) });
    assert.doesNotMatch(room(me), /standing to the roof, with no air/, 'drained, it says nothing');
    if (before) z.events.set('cave-ways', before); else z.events.delete('cave-ways');
    me.roomId = 'gate';
  }

  // 1c. THE COMPASS OFFERS WHAT THE STEP TAKES (2026-12-07): a way under water is
  // no button, by the same test the step uses, cave flood and sea alike, both water
  // states; and a room under water is always walked out of.
  {
    const offers = (s) => { let got = []; const was = s.ws.send; s.ws.send = (m) => { const o = JSON.parse(m); if (o.t === 'ctx') got = o.suggest ?? []; }; chips.sendCtx(z, s); s.ws.send = was; return got; };
    const pairs = [['cave-ways', 'the-silted-pipe', (on) => JSON.stringify({ shut: on ? ['the-silted-pipe'] : [] })]];
    const sea = [...['the-flashes', 'the-drain-cut', 'the-wet-carr']].find((r) => [...world.exits.values()].some((es) => es.some((e) => e.to_room === r)));
    for (const [key, shut, data] of pairs) {
      const from = [...world.exits.entries()].find(([, es]) => es.some((e) => e.to_room === shut))[0];
      const dir = world.exits.get(from).find((e) => e.to_room === shut).dir;
      const before = z.events.get(key);
      me.roomId = from;
      z.events.set(key, { ...(before ?? {}), data: data(true) });
      assert.ok(!offers(me).includes(`go ${dir}`), `flooded, the compass does not offer ${dir}`);
      told.length = 0; await verbs.cmdGo(z, me, dir);
      assert.equal(me.roomId, from, 'and the step refuses it');
      z.events.set(key, { ...(before ?? {}), data: data(false) });
      assert.ok(offers(me).includes(`go ${dir}`), `drained, it offers ${dir} again`);
      // standing in the flooded room, the way back out is offered and taken
      me.roomId = shut;
      z.events.set(key, { ...(before ?? {}), data: data(true) });
      const back = world.exits.get(shut).find((e) => e.to_room === from).dir;
      assert.ok(offers(me).includes(`go ${back}`), 'the way out of the water is offered');
      told.length = 0; await verbs.cmdGo(z, me, back);
      assert.equal(me.roomId, from, 'and walked: ' + told.join(' | '));
      if (before) z.events.set(key, before); else z.events.delete(key);
    }
    {
      const from = [...world.exits.entries()].find(([, es]) => es.some((e) => e.to_room === sea))[0];
      const dir = world.exits.get(from).find((e) => e.to_room === sea).dir;
      const before = z.events.get('sea');
      me.roomId = from;
      z.events.set('sea', { ...(before ?? {}), phase: 'active', data: 'S' });
      assert.ok(events.seaShut(z, sea), 'the sea is over ' + sea);
      assert.ok(!offers(me).includes(`go ${dir}`), `under the sea, the compass does not offer ${dir}`);
      told.length = 0; await verbs.cmdGo(z, me, dir);
      assert.equal(me.roomId, from, 'and the step refuses it');
      me.roomId = sea;
      const back = world.exits.get(sea).find((e) => e.to_room === from)?.dir;
      if (back && !events.seaShut(z, from)) {
        assert.ok(offers(me).includes(`go ${back}`), 'out of the sea is offered');
        told.length = 0; await verbs.cmdGo(z, me, back);
        assert.equal(me.roomId, from, 'and walked out: ' + told.join(' | '));
      }
      me.roomId = from;
      if (before) z.events.set('sea', before); else z.events.delete('sea');
      if (!events.seaShut(z, sea)) assert.ok(offers(me).includes(`go ${dir}`), `the sea out, it offers ${dir} again`);
    }
    me.roomId = 'gate';
  }

  // 6b. THE FOUR BETWEEN: a landmark exactly on a diagonal is seen looking that way
  {
    const { inLookArc, LOOK_DIAGONALS } = verbs;
    assert.ok(!['north', 'south', 'east', 'west'].some((f) => inLookArc(f, -1, -1)), 'a thing exactly northwest is in no compass arc');
    assert.ok(inLookArc('northwest', -1, -1) && inLookArc('northwest', -1, -5) && !inLookArc('northwest', 1, -1), 'northwest takes in its quarter');
    for (const [f, dx, dy] of [['northeast', 2, -2], ['southwest', -2, 2], ['southeast', 2, 2]]) assert.ok(inLookArc(f, dx, dy), f);
    for (const w of ['nw', 'ne', 'sw', 'se', 'northwest']) assert.ok(LOOK_DIAGONALS[w], w + ' is a look');
    const v = readFileSync(join(root, 'src', 'verbs.ts'), 'utf8');
    assert.match(v, /const facing = DIRECTIONS\[arg\] \?\? LOOK_DIAGONALS\[arg\];/, 'look takes the four between');
    // ...AND YOU WALK THEM (mig 432): the Thorn-Court's way to the Weeper's Arch, which lies northwest, is northwest
    assert.deepEqual(parse('go nw'), { verb: 'go', arg: 'northwest' });
    assert.deepEqual(parse('northwest'), parse('go northwest'), 'a bare diagonal walks');
    const nwWay = (world.exits.get('the-thorn-court') ?? []).find((e) => e.to_room === 'weeper-arch');
    assert.equal(nwWay?.dir, 'northwest', 'the way to the arch is called northwest');
    assert.equal((world.exits.get('weeper-arch') ?? []).find((e) => e.to_room === 'the-thorn-court')?.dir, 'southeast', 'and back is southeast');
    // no compass way outside the wood is called straight when its room is drawn exactly on a diagonal, unless a nearer room took that diagonal
    const straight = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
    let wrong = 0;
    for (const [rid, es] of world.exits) for (const e of es) {
      const a = world.rooms.get(rid), b = world.rooms.get(e.to_room);
      if (!straight[e.dir] || !a || !b || a.map_x == null || b.map_x == null || (a.map_z ?? 0) !== (b.map_z ?? 0) || (a.region === 'wood' && b.region === 'wood')) continue;
      const dx = b.map_x - a.map_x, dy = b.map_y - a.map_y;
      if (dx !== 0 && Math.abs(dx) === Math.abs(dy)) wrong++;
    }
    assert.ok(wrong <= 6, 'only the six that lost their diagonal to a nearer room keep a straight word: ' + wrong);
  }

  // 6c. A LOOK AT NOTHING IN THE GATEHOUSE IS TOLD TO YOU, NOT SAID TO THE ROOM
  {
    z.inGatehouse.add(me.pubkey);
    const other = mk('fireside', 'Fireside', 'gate');
    const heard = [];
    other.ws.send = (m) => heard.push(JSON.parse(m).text ?? '');
    z.sessions.set(other.pubkey, other); z.inGatehouse.add(other.pubkey);
    told.length = 0;
    await gate.handleGatehouse(z, me, 'look quince');
    assert.match(told.join('\n'), /You see nothing like that here/, 'told to you');
    assert.ok(!heard.some((h) => /quince/i.test(h)), 'and nobody by the fire hears it');
    z.inGatehouse.delete(me.pubkey); z.inGatehouse.delete(other.pubkey); z.sessions.delete(other.pubkey);
  }

  // 7. A FED HUNTER OVER ITS OWN KILL KILLS NO MORE; A FULL ROOM TAKES NO MORE (2026-12-07)
  {
    const at = 'the-in-field';
    for (const c of [...z.creatures.values()]) if (c.roomId === at) z.creatures.delete(c.id);
    const mkc = (id, templateId, extra = {}) => { const t = world.mobTemplates.get(templateId); z.creatures.set(id, { id, templateId, roomId: at, hp: t.max_hp, maxHp: t.max_hp, hunger: 0, grudges: [], nextWanderAt: 0, target: null, home: at, ...extra }); return z.creatures.get(id); };
    const coy = mkc('coy', 'coyote');
    for (let i = 0; i < 4; i++) mkc('rat' + i, 'rat');
    z.byRoomValid = false;
    const before = z.traces.get(at);
    z.traces.set(at, [{ kind: 'blood', at: Date.now(), label: 'a scabby rat', prey: 'rat' }]);
    const r = Math.random; Math.random = () => 0; // every roll would go its way
    try {
      for (let i = 0; i < 20; i++) assert.equal(await ai.predation(z, coy, Date.now()), false, 'a fed coyote over its own kill does not run down the next rat');
    } finally { Math.random = r; }
    assert.equal([...z.creatures.values()].filter((c) => c.roomId === at && c.templateId === 'rat').length, 4, 'and the rats are all alive');
    if (before) z.traces.set(at, before); else z.traces.delete(at);
    // a brood-mother in a full room gives birth to nothing: by size, she and
    // nine rats fill it (2026-12-07)
    z.creatures.delete('coy');
    const mother = mkc('mum', 'brood-rat', { nextBirthAt: 1 });
    for (let i = 4; i < 9; i++) mkc('rat' + i, 'rat', { home: 'the-wagon-culvert' }); // not her young, so her brood cap does not stop her
    z.byRoomValid = false;
    const n = z.creaturesInRoom(at).length;
    assert.ok(!ai.roomFor(z, at, 'rat') && ai.roomFilled(z, at) === 30, 'the room is full by size: ' + n);
    ai.broodBirths(z, mother, Date.now());
    z.byRoomValid = false;
    assert.equal(z.creaturesInRoom(at).length, n, 'no pup is born into a full room');
    // and one rat out of the room fills it again only when there is room
    z.creatures.delete('rat0'); z.byRoomValid = false;
    mother.nextBirthAt = 1;
    ai.broodBirths(z, mother, Date.now());
    z.byRoomValid = false;
    assert.equal(z.creaturesInRoom(at).length, n, 'with room for one, she has one');
    for (const c of [...z.creatures.values()]) if (c.roomId === at) z.creatures.delete(c.id);
    z.byRoomValid = false;
  }

  // 7b. AN ANIMAL PATH INTO A FULL ROOM IS NOT WALKED, BUT IS FLED DOWN (2026-12-07:
  // a wolf took its path from the deer lawn into a drip line already full)
  {
    const wolfId = 'grey-wolf';
    const from = [...world.beastPaths.keys()].find((r) => !world.safeRooms.has(r) && !world.entryRooms.has(r));
    const ends = world.beastPaths.get(from).map((e) => e.to_room);
    const t = world.mobTemplates.get(wolfId);
    for (const c of [...z.creatures.values()]) if (c.roomId === from || ends.includes(c.roomId)) z.creatures.delete(c.id);
    let k = 0;
    for (const end of ends) for (let i = 0; i < 5; i++) { const id = 'filler' + k++; z.creatures.set(id, { id, templateId: wolfId, roomId: end, hp: t.max_hp, maxHp: t.max_hp, hunger: 0, grudges: [], nextWanderAt: Date.now() + 3_600_000, target: null, home: end, asleep: true }); }
    z.creatures.set('walker', { id: 'walker', templateId: wolfId, roomId: from, hp: t.max_hp, maxHp: t.max_hp, hunger: 0, grudges: [], nextWanderAt: 0, target: null, home: from });
    const walker = z.creatures.get('walker');
    z.byRoomValid = false;
    assert.ok(ends.every((r) => !ai.roomFor(z, r, wolfId)), 'every path end is full');
    let walked = 0, fled = 0;
    const r = Math.random;
    try {
      for (let i = 0; i < 60; i++) {
        let n = i; Math.random = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
        walker.roomId = from; walker.curious = null; z.byRoomValid = false;
        await ai.creatureMoves(z, walker, Date.now(), 'wander', true);
        if (ends.includes(walker.roomId)) walked++;
        walker.roomId = from; z.byRoomValid = false;
        await ai.creatureMoves(z, walker, Date.now(), 'flee', true);
        if (ends.includes(walker.roomId)) fled++;
      }
    } finally { Math.random = r; }
    assert.equal(walked, 0, 'an animal path into a full room is not walked');
    assert.ok(fled > 0, 'but a fleeing animal still bolts down it');
    for (const c of [...z.creatures.values()]) if (c.id === 'walker' || c.id.startsWith('filler')) z.creatures.delete(c.id);
    z.byRoomValid = false;
  }

  // 7c. EVERY WAY OUT IS ASKED THE SAME (2026-12-08): a full door does not hold an
  // animal whose own path is open, and neither fear nor a stale noise crowds a room
  {
    const wolfId = 'grey-wolf', t = world.mobTemplates.get(wolfId);
    const lawn = 'the-deer-lawn', drip = 'the-drip-line', ants = 'the-ant-hills';
    const doors = (r) => [...new Set((world.exits.get(r) ?? []).map((e) => e.to_room))];
    const ours = new Set([lawn, ants, drip, ...doors(lawn), ...doors(ants)]);
    const clear = () => { for (const c of [...z.creatures.values()]) if (ours.has(c.roomId)) z.creatures.delete(c.id); z.byRoomValid = false; };
    const put = (id, roomId, extra = {}) => { const c = { id, templateId: wolfId, roomId, hp: t.max_hp, maxHp: t.max_hp, hunger: 0, grudges: [], nextWanderAt: Date.now() + 3_600_000, target: null, home: roomId, ...extra }; z.creatures.set(id, c); z.byRoomValid = false; return c; };
    let k = 0;
    const fill = (room) => { for (let i = 0; i < 5; i++) put('full' + k++, room, { asleep: true }); };
    const walks = async (from, extra, mode = 'wander') => {
      const went = new Map(), r = Math.random;
      try {
        for (let i = 0; i < 60; i++) {
          let n = i; Math.random = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
          const w = put('walker', from, { nextWanderAt: 0, ...extra() });
          await ai.creatureMoves(z, w, Date.now(), mode, true);
          went.set(w.roomId, (went.get(w.roomId) ?? 0) + 1);
        }
      } finally { Math.random = r; z.creatures.delete('walker'); z.byRoomValid = false; }
      return went;
    };
    assert.ok(doors(lawn).includes(ants) && world.beastPaths.get(lawn).some((e) => e.to_room === drip), 'the ground is as the report had it');
    // every door full, the path open: it takes the path
    clear();
    for (const d of doors(lawn)) fill(d);
    let went = await walks(lawn, () => ({}));
    assert.deepEqual([...went.keys()], [drip], 'the open path is walked, and nothing else: ' + JSON.stringify([...went]));
    // and with the path full too, it waits
    fill(drip);
    went = await walks(lawn, () => ({}));
    assert.deepEqual([...went.keys()], [lawn], 'every way full: it waits');
    assert.ok([...(await walks(lawn, () => ({}), 'flee')).keys()].some((x) => x !== lawn), 'but flight still goes');
    // one open door, feared; the others full: never into a full one
    clear();
    const [open, ...rest] = doors(ants).filter((d) => !world.entryRooms.has(d) && !world.safeRooms.has(d));
    assert.ok(rest.length, 'the ant hills has more than one way out');
    for (const d of rest) fill(d);
    for (const e of world.beastPaths.get(ants) ?? []) if (e.to_room !== open && !rest.includes(e.to_room)) fill(e.to_room);
    went = await walks(ants, () => ({ avoids: [{ roomId: open, until: Date.now() + 600_000 }] }));
    assert.ok([...went.keys()].every((x) => x === open || x === ants), 'fear of the open way never sends it into a full one: ' + JSON.stringify([...went]));
    // a noise from somewhere it cannot step to from here
    const far = [...world.rooms.keys()].find((x) => !ours.has(x) && ai.roomFor(z, x, wolfId));
    went = await walks(ants, () => ({ curious: far }));
    assert.ok([...went.keys()].every((x) => x === open || x === ants), 'nor does a stale noise: ' + JSON.stringify([...went]));
    assert.ok(went.get(open) > 0, 'it drifts by the open way');
    for (const d of rest) assert.equal(ai.roomFilled(z, d), 30, 'the full rooms are as full as they were');
    clear();
  }

  // 8. THE FORGE SAYS WHAT A PIECE IS, IN THE WINDOW AND IN TEXT (2026-12-07)
  {
    const r = world.forgeRecipes.find((x) => world.itemTemplates.get(x.itemId)?.description);
    const t = world.itemTemplates.get(r.itemId);
    const frames = [];
    const was = me.ws.send; me.ws.send = (m) => frames.push(JSON.parse(m));
    me.roomId = 'gate';
    await gate.sendForge(z, me);
    me.ws.send = was;
    const rec = frames.find((f) => f.t === 'forge').recipes.find((x) => x.id === r.itemId);
    assert.equal(rec.description, t.description, 'the window carries what the piece is');
    const recs = frames.find((f) => f.t === 'forge').recipes;
    assert.ok(recs.length && recs.every((x) => x.slot && SLOT_WORD[x.slot] && x.slot === world.itemTemplates.get(x.id).slot), 'every recipe carries its kind (· helm, · weapon) as the pack does');
    told.length = 0;
    await gate.cmdForge(z, me, '');
    const slate = told.join('\n');
    for (const x of recs) assert.ok(slate.includes(x.name.replace(/^(a|an|the) /i, '')) && slate.includes(' · ' + SLOT_WORD[x.slot]), 'the typed slate names the kind too: ' + x.name);
    z.inGatehouse.add(me.pubkey);
    told.length = 0;
    await gate.handleGatehouse(z, me, 'look ' + t.name.replace(/^(a|an|the) /i, ''));
    assert.ok(told.join('\n').includes(t.description), 'and look reads it in text: ' + told.join(' | '));
    assert.match(told.join('\n'), /On the bench's slate/, 'off the slate');
    assert.ok(told.join('\n').includes(' · ' + SLOT_WORD[t.slot]), 'look says the kind as well');
    // WHERE A LOOK IS FROM (rome, 2026-12-07): a rock in the pack and a tin in the
    // lockbox said nothing of where they lay, while the slate named itself.
    const rockRow = { rowId: 'rock-row', itemId: 'loose-rock', serial: null, equipped: false, condition: 80 };
    me.items.push(rockRow);
    told.length = 0;
    await gate.handleGatehouse(z, me, 'look loose rock');
    assert.match(told.join('\n'), /^In your pack: .*loose rock.*\.\n/, 'the pack says so: ' + told.join(' | '));
    rockRow.equipped = true;
    told.length = 0;
    await gate.handleGatehouse(z, me, 'look loose rock');
    assert.match(told.join('\n'), /^In your hand: /, 'a wielded one is in your hand');
    me.items.splice(me.items.indexOf(rockRow), 1);
    await env.DB.prepare("INSERT INTO player_items (id, pubkey, item_id, container, acquired_at) VALUES (?, ?, ?, 'lockbox', ?)").bind('tin-row', me.pubkey, 'dry-cigarettes', Math.floor(Date.now() / 1000)).run();
    told.length = 0;
    await gate.handleGatehouse(z, me, 'look tin');
    assert.match(told.join('\n'), /^In your lockbox: .*\.\nYou work the lockbox's latch\./, 'the lockbox says so: ' + told.join(' | '));
    await env.DB.prepare("DELETE FROM player_items WHERE id = 'tin-row'").run();
    z.inGatehouse.delete(me.pubkey);
  }

  // 6. LOOK UP, LOOK DOWN
  assert.deepEqual(parse('look up'), { verb: 'look', arg: 'sky' });
  assert.deepEqual(parse('look down'), { verb: 'look', arg: 'ground' });
  assert.equal(parse('go up').arg, 'up', 'going up is still going up');

  console.log('PASS: one rule for who is seen; a den is its house; no water made up; a body and a parcel the room names answer; look up and down; a fed hunter stops at its kill; a full room takes no more, by path too; the forge says what a piece is; a look says where the thing is');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
