// What 'look' says against what the room shows (the look audit, 2026-12-07), on
// the real world: a creature hidden from the room list is hidden from a named look
// and its ordinals; a den's inside is the house, not the street; 'look water' needs
// water; a body or a parcel the room names answers to its name; look up and down.
import assert from 'node:assert/strict';
import { rawRows } from './d1-raw.mjs';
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
    stdin: { contents: "export * as unthank from './unthank'; export {BEAST_ACTS as ACTS} from './town-acts'; export {isNight, isDusk} from './zone-util'; export {INDOOR_ROOMS as INDOORS, SHELTER_ROOMS as SHELTERS, DAY_CYCLE_MS as CYCLE} from './zone-data'; export {materialOf as MAT, repairCost as MEND, materialDamp as DAMP} from './zone-data'; export {PLACES_WATER} from './north-places'; export {ZoneDO} from './zone'; export * as verbs from './verbs'; export * as chips from './chips'; export * as den from './den'; export * as sound from './sound'; export {VANTAGE_ROOMS, SEA_INSTRUMENTS} from './zone-data'; export * as gate from './gate'; export * as events from './events'; export * as ai from './ai'; export {parse} from './parser'; export {loadInventory} from './world'; export * as trade from './trade'; export * as inspect from './inspect'; export {LURKERS, REFLECTING_ROOMS, FISHING_ROOMS, JOB_PARCEL, SLOT_WORD, TRAIT_DOES, FOOD_KEEPS, OUTDOOR_ROOMS} from './zone-data'; export {UNTHANK_ROOMS} from './north-life'; export * as stag from './stag'; export {FOREST_ROOMS, FOREST_WATER} from './places-life';", resolveDir: join(root, 'src'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'zone.mjs'), logLevel: 'silent',
  });
  const { stag, FOREST_WATER, FOREST_ROOMS, UNTHANK_ROOMS, ACTS, unthank, isNight, isDusk, INDOORS, SHELTERS, CYCLE, MAT, MEND, DAMP, ZoneDO, trade, inspect, loadInventory, verbs, chips, den, gate, sound, VANTAGE_ROOMS, SEA_INSTRUMENTS, events, ai, parse, LURKERS, REFLECTING_ROOMS, PLACES_WATER, FISHING_ROOMS, JOB_PARCEL, SLOT_WORD, TRAIT_DOES, FOOD_KEEPS, OUTDOOR_ROOMS } = await import(pathToFileURL(join(dir, 'zone.mjs')));
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  for (const file of readdirSync(join(root, 'migrations')).filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync(join(root, 'migrations', file), 'utf8'));
  const statement = (query, args = []) => ({
    bind: (...values) => statement(query, values),
    all: async () => ({ results: db.prepare(query).all(...args) }),
    raw: async () => rawRows(query, db.prepare(query).all(...args)),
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
  const world = z.world; let myDen;

  // 0. AN ANIMAL FAR FROM HOME WALKS HOME, past Unthank or through it: there is a long way
  // round, so the street stayed shut to it, and it paced two fields for good (2026-12-28)
  {
    const now = Date.now(), home = 'the-low-pasture', kept = new Map(z.creatures);
    const walk = async (id, st, hunger) => {
      const t = world.mobTemplates.get(id), c = { id: 'far', templateId: id, roomId: st, home, hp: t.max_hp, maxHp: t.max_hp, hunger, target: null, nextWanderAt: 0, grudges: [] };
      z.creatures.clear(); z.creatures.set('far', c); z.byRoomValid = false;
      let town = 0, n = 0;
      for (; n < 200 && c.roomId !== home; n++) { c.hunger = hunger; c.huntAt = now + 1e9; await ai.creatureMoves(z, c, now, 'wander', true); if (UNTHANK_ROOMS.has(c.roomId)) town++; }
      return { at: c.roomId, n, town };
    };
    for (const id of ['the-raiding-fox', 'the-old-raven', 'the-bone-dropper', 'hill-fox', 'grey-wolf']) for (const st of ['the-turnip-patch', 'the-first-hedge', 'the-orchard-wall', 'the-first-leg']) for (const hunger of [40, 60]) {
      const r = await walk(id, st, hunger);
      assert.equal(r.at, home, `${id} gets home from ${st} at hunger ${hunger}`);
    }
    assert.equal((await walk('footpad', 'the-first-hedge', 40)).town, 0, 'a footpad never comes in');
    // off home on an errand, or running, it stays out of the street
    for (const id of ['red-hind', 'grey-wolf']) for (const [st, water] of [['the-first-hedge', 'the-headland'], ['the-orchard-wall', 'the-bean-rows'], ['the-churchyard-stile', 'the-turnip-patch']]) for (const mode of ['wander', 'flee']) {
      const t = world.mobTemplates.get(id), c = { id: 'far', templateId: id, roomId: st, home, hp: t.max_hp, maxHp: t.max_hp, hunger: 10, target: null, nextWanderAt: 0, grudges: [], wateringTo: water };
      z.creatures.clear(); z.creatures.set('far', c); z.byRoomValid = false;
      for (let n = 0; n < 8; n++) { c.wateringTo = water; await ai.creatureMoves(z, c, now, mode, true); assert.ok(!UNTHANK_ROOMS.has(c.roomId), `${id} at ${st} (${mode}) keeps out of the town`); }
    }
    z.creatures.clear(); for (const [k, v] of kept) z.creatures.set(k, v);
    z.byRoomValid = false;
  }

  // 0b. THE TALL STAG'S OWN WAYS (2026-12-28): off every exit and path, never into or out of a
  // dead end, taken when somebody puts him up or he breaks from a fight, and by him alone
  {
    const now = Date.now(), kept = new Map(z.creatures), dead = (r) => world.exits.get(r).filter((e) => FOREST_ROOMS.has(e.to_room)).length < 2;
    let n = 0, from;
    for (const r of FOREST_ROOMS) for (const e of stag.ownWays(z, r)) {
      n++; if (stag.ownWays(z, r).length > 1) from ??= r;
      assert.ok(FOREST_ROOMS.has(e.to_room) && !dead(r) && !dead(e.to_room), r + ' to ' + e.to_room);
      assert.ok(!world.exits.get(r).some((x) => x.to_room === e.to_room), 'no exit goes there');
      assert.ok(z.roomDist(r, e.to_room) >= 5, 'and it is a walk round');
    }
    assert.ok(n > 60, 'he has ways enough: ' + n);
    // driven at a dead end he still ends in it, and what comes out in water shows no way
    let shut = 0;
    for (const r of FOREST_ROOMS) {
      const on = world.exits.get(r).filter((e) => FOREST_ROOMS.has(e.to_room)).map((e) => e.to_room);
      if (on.length > 1 && on.some((p) => on.every((x) => x === p || dead(x)))) { shut++; assert.equal(stag.ownWays(z, r).length, 0, r + ' lets him out of the trap'); }
    }
    assert.ok(shut >= 4, 'there is ground to corner him on: ' + shut);
    for (const r of FOREST_ROOMS) if (!FOREST_WATER.has(r) && stag.ownWays(z, r).length && stag.ownWays(z, r).every((e) => FOREST_WATER.has(e.to_room))) {
      stag.bolts(z, { id: 'w', templateId: 'the-tall-stag', roomId: r }, now);
      const at = me.roomId; me.roomId = r; assert.match(stag.look(z, me, 'sign', now), /into water/, r); me.roomId = at;
    }
    const put = (id) => {
      const t = world.mobTemplates.get(id), c = { id: 'run', templateId: id, roomId: from, home: from, hp: t.max_hp, maxHp: t.max_hp, hunger: 0, target: null, nextWanderAt: 0, grudges: [] };
      z.creatures.clear(); z.creatures.set('run', c); z.byRoomValid = false; return c;
    };
    const own = new Set(stag.ownWays(z, from).map((e) => e.to_room)), was = me.roomId;
    me.roomId = from; told.length = 0;
    let c = put('the-tall-stag'); c.target = me.pubkey;
    await ai.creatureMoves(z, c, now, 'flee', false, false, true);
    assert.ok(own.has(c.roomId), 'out of a fight he goes his own way');
    assert.equal(told.filter((l) => /tall stag/.test(l)).length, 1, 'told once: ' + told.join(' / '));
    assert.match(told.join(' '), /where there is no way through/);
    assert.match(stag.look(z, me, 'sign', now), /where there is no way through/, 'and a close look at his sign says so');
    c = put('the-tall-stag'); told.length = 0;
    stag.tick(z, c, now); stag.tick(z, c, now + 5_000);
    assert.ok(own.has(c.roomId), 'put up on foot he does the same');
    c = put('red-hind'); c.target = me.pubkey;
    await ai.creatureMoves(z, c, now, 'flee', false);
    assert.ok(!own.has(c.roomId), 'nothing else knows them');
    me.roomId = was; z.events.delete('stag');
    z.creatures.clear(); for (const [k, v] of kept) z.creatures.set(k, v);
    z.byRoomValid = false;
    console.log('stag: ' + n + ' ways of his own, from ' + [...FOREST_ROOMS].filter((r) => stag.ownWays(z, r).length).length + ' of ' + FOREST_ROOMS.size + ' rooms');
  }

  // 0c. NIGHT VISION (2026-12-28): one key's alone, and at night the room's text is the day's
  {
    const real = Date.now, lit = z.litFor, was = me.roomId, key = me.pubkey;
    const beasts = z.creatures; z.creatures = new Map(); z.byRoomValid = false; // a wolf that chance put there is bolder by night, and says so
    delete z.litFor; // the real dark
    try {
      const base = Math.floor(real() / CYCLE) * CYCLE;
      let noon, dark; // an ordinary day, and a night with no moon, half a cycle on
      for (let i = 0; i < 200 && !dark; i++) {
        noon = base + i * CYCLE + CYCLE * 0.15; Date.now = () => noon + CYCLE / 2;
        me.roomId = 'the-long-ride';
        if (/pitch black/i.test(room(me))) dark = noon + CYCLE / 2;
      }
      assert.ok(dark, 'a night with no moon');
      told.length = 0; verbs.cmdNightVision(z, me, 'on'); assert.ok(!me.nightVision && told.length === 1, 'nobody else has it');
      me.pubkey = 'acee4b2c6111c160a8eb3b68da327ea3242b41136cda46d376af762d768db612';
      for (const id of ['the-long-ride', 'the-first-hedge', 'the-road-beeches']) {
        me.roomId = id;
        Date.now = () => noon; const day = room(me);
        Date.now = () => dark; assert.match(room(me), /pitch black/i, 'off, the night is the night');
        told.length = 0; verbs.cmdNightVision(z, me, '');
        assert.ok(me.nightVision && told.length === 2, 'one word turns it on, and shows the room');
        assert.equal(room(me), day, id + ' reads as it does by day');
        assert.equal(z.litFor(me), false, 'and it is as dark as ever for everything else');
        verbs.cmdNightVision(z, me, ''); assert.ok(!me.nightVision); assert.match(room(me), /pitch black/i, 'and off again');
      }
      me.roomId = [...world.rooms.keys()].find((r) => z.regionOf(r) === 'cave' && z.isDark(r) && !z.roomLit(r));
      verbs.cmdNightVision(z, me, 'on'); assert.match(room(me), /pitch dark/i, 'a cave is dark by day too');
    } finally { Date.now = real; z.litFor = lit; me.roomId = was; me.pubkey = key; me.nightVision = undefined; z.creatures = beasts; z.byRoomValid = false; }
    assert.equal(parse('nightvision off').arg, 'off');
  }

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
    z.dens.set('looker', myDen = d);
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
    // the north road's rooms are written and not yet in a migration (2026-12-22): until
    // they are, its two pools are held to their own text; once they are, to the world
    const coming = [...world.rooms.values()].some((r) => r.region === 'north') ? ''
      : readdirSync(join(root, 'regions')).filter((f) => /^(the-north-road|north-|goodleave-)/.test(f)).map((f) => readFileSync(join(root, 'regions', f), 'utf8')).join('\n');
    for (const r of REFLECTING_ROOMS) assert.ok((FISHING_ROOMS.has(r) || PLACES_WATER.includes(r)) && (world.rooms.has(r) || coming.includes('## ' + r + ' |')), r + ' is a real pool');
    const dry = [...world.rooms.values()].filter((r) => !/water|pool|pond|stream|river|beck|brook|mere|sea|tide|ford|puddle|well|spring|marsh|mire|fen|ditch|weir|drip|wet|flood|channel|canal|cistern|sump|leat|race|burn/i.test(r.description) && ['road', 'out', 'upper'].includes(r.region)).slice(0, 25);
    assert.ok(dry.length > 5, 'there are dry rooms to try');
    for (const r of dry) { me.roomId = r.id; const said = await look(me, 'water'); assert.doesNotMatch(said, /Standing water|still|reflection|your own face/i, `no water made up at ${r.id}: ${said}`); }
    me.roomId = 'the-weir';
    for (let i = 0; i < 20; i++) assert.doesNotMatch(await look(me, 'water'), /your own face|your reflection|face back/i, 'the weir pours; no face in it');
    me.roomId = 'the-millpond';
    let faced = false;
    for (let i = 0; i < 5 && !faced; i++) faced = /face|reflection|there you are|better self/i.test(await look(me, 'water'));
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
      // Run the step through the real command queue. Advance only the test
      // clock during the position write or post-dispatch work without sleeping.
      const realNow = Date.now, log = console.log, lines = [];
      let clock = realNow(), writes = 0, checkpoints = 0;
      const prepare = env.DB.prepare;
      Date.now = () => clock;
      console.log = line => { if (String(line).startsWith('SLOWCMD')) lines.push(line); };
      z.hydrateSessions = async () => {};
      z.wsPubkey = () => me.pubkey;
      z.checkpointPlayers = async () => { checkpoints++; clock += 7; };
      z.ensureAlarm = async () => {};
      env.DB.prepare = query => {
        if (query.startsWith('UPDATE players SET room_id')) {
          writes++;
          if (writes === 1) clock += 6273;
        }
        return prepare(query);
      };
      try {
        me.tokens = 5; me.tokensAt = clock;
        told.length = 0;
        await z.webSocketMessage(me.ws, JSON.stringify({ t:'cmd', text:'go ' + back }));
        assert.equal(writes, 1);
        assert.equal(checkpoints, 1);
        assert.equal(lines.length, 1);
        assert.match(lines[0], /^SLOWCMD action=cmd:go wait=0ms work=6280ms hydrate=0 handle=6273 save=7 alarm=0 /);
        assert.match(lines[0], / movePlayerSave=6273 /);
        assert.match(lines[0], / moveInk=0 /);
        assert.match(lines[0], / moveFollow=0 movePost=0$/);
        assert(!lines[0].includes(me.pubkey) && !lines[0].includes(me.roomId));
        await z.webSocketMessage(me.ws, JSON.stringify({ t:'cmd', text:'go ' + dir }));
        assert.equal(lines.length, 1, 'fast blocked move stays quiet');
        assert.equal(writes, 1, 'refusal does not save another position');
        me.roomId = shut;
        await z.webSocketMessage(me.ws, JSON.stringify({ t:'cmd', text:'go ' + back }));
        assert.equal(writes, 2, 'each completed movement writes once');
        assert.equal(lines.length, 1, 'fast completed move stays quiet');

        // The same delay used to count as checks on refusal and disappear
        // from the movement breakdown on success. Test both dispatch paths.
        const sync = z.syncCombatCtx.bind(z);
        z.syncCombatCtx = () => { sync(); clock += 2000; };
        for (const steppedOut of [false, true]) {
          for (const blocked of [true, false]) {
            me.tokens = 5;
            if (!blocked) me.roomId = shut;
            if (steppedOut) me.away = me.stepText = me.sorting = true;
            const beforeWrites = writes, beforeLogs = lines.length, beforeCheckpoints = checkpoints;
            await z.webSocketMessage(me.ws, JSON.stringify({ t:'cmd', text:'go ' + (blocked ? dir : back) }));
            assert.equal(lines.length, beforeLogs + 1);
            const line = lines.at(-1);
            assert.match(line, /handle=2000 save=7 alarm=0 moveChecks=0 /);
            assert.match(line, / movePost=2000$/);
            assert.equal(line.includes('movePlayerSave='), !blocked);
            assert.equal(writes, beforeWrites + (blocked ? 0 : 1));
            assert.equal(checkpoints, beforeCheckpoints + 1);
            assert.equal(me.roomId, from);
          }
        }
      } finally {
        Date.now = realNow; console.log = log; env.DB.prepare = prepare;
        delete z.syncCombatCtx; delete z.hydrateSessions; delete z.wsPubkey; delete z.checkpointPlayers; delete z.ensureAlarm;
      }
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
    const r = crypto.getRandomValues, sure = (a) => { a.fill(0); return a; }; crypto.getRandomValues = sure; // the game's own dice (rng.ts): every roll would go its way
    try {
      for (let i = 0; i < 20; i++) assert.equal(await ai.predation(z, coy, Date.now()), false, 'a fed coyote over its own kill does not run down the next rat');
    } finally { crypto.getRandomValues = r; }
    assert.equal([...z.creatures.values()].filter((c) => c.roomId === at && c.templateId === 'rat').length, 4, 'and the rats are all alive');
    if (before) z.traces.set(at, before); else z.traces.delete(at);
    // ...AND A HUNGRY ONE FINISHES THE RAT IT IS EATING BEFORE IT GOES FOR THE NEXT (2026-12-27)
    {
      const now = Date.now(), fox = mkc('fox', 'hill-fox', { hunger: 95, eatingIn: at, eatingOn: 'kill', eatingUntil: now + 40_000 });
      z.creatures.delete('coy'); z.byRoomValid = false;
      crypto.getRandomValues = sure;
      try {
        for (let i = 0; i < 20; i++) assert.equal(await ai.predation(z, fox, now + i * 1000), false, 'it stays on its meal');
        assert.equal(await ai.predation(z, fox, now + 41_000), true, 'done, and still hungry, it hunts');
      } finally { crypto.getRandomValues = r; }
      z.creatures.delete('fox');
      // ...and a wolf fed by the first bite does not rush you with its head still down
      const wolf = mkc('wolf', 'grey-wolf', { hunger: 10, eatingIn: at, eatingOn: 'kill', eatingUntil: now + 40_000 });
      const was = me.roomId; me.roomId = at; z.byRoomValid = false;
      crypto.getRandomValues = sure;
      try {
        assert.equal(await ai.wolfTests(z, wolf, now), false, 'still eating'); assert.equal(wolf.testing, undefined);
        assert.equal(await ai.wolfTests(z, wolf, now + 41_000), true, 'done, it tests you'); assert.equal(wolf.testing, me.pubkey);
      } finally { crypto.getRandomValues = r; me.roomId = was; }
      z.creatures.delete('wolf');
      for (let i = 0; i < 4; i++) { z.creatures.delete('rat' + i); mkc('rat' + i, 'rat'); }
      z.byRoomValid = false;
    }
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

  // 8. WHICH ONE A LOOK MEANS (2026-12-08): real rows, in every place a thing is kept.
  {
    const was = { room: me.roomId, items: me.items, send: me.ws.send };
    const frames = [];
    me.ws.send = (m) => { const f = JSON.parse(m); frames.push(f); told.push(f.text ?? ''); };
    me.roomId = 'gate'; me.items = [];
    z.sessions.set(me.pubkey, me);
    const now = Math.floor(Date.now() / 1000);
    const put = (id, item, o = {}) => db.prepare('INSERT INTO player_items (id, pubkey, item_id, signed_serial, equipped, condition, lore_id, rolled_traits, container, acquired_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(id, o.pubkey ?? me.pubkey, item, o.serial ?? null, o.equipped ? 1 : 0, o.cond ?? 100, o.lore ?? '', o.rolled ?? '', o.in ?? '', o.at ?? now);
    const load = async () => { me.items = await loadInventory(env.DB, me.pubkey); };
    const wipe = async () => { db.prepare("DELETE FROM player_items WHERE pubkey IN (?, 'stranger')").run(me.pubkey); me.lookPick = undefined; await load(); };
    const fire = async (arg) => { z.inGatehouse.add(me.pubkey); told.length = 0; await gate.handleGatehouse(z, me, 'look ' + arg); return told.join('\n').replace(/\u0001[a-z]+\u0001([^\u0002]*)\u0002/g, '$1'); };
    const out = async (arg) => { z.inGatehouse.delete(me.pubkey); me.away = false; told.length = 0; await verbs.cmdLook(z, me, arg); return told.join('\n').replace(/\u0001[a-z]+\u0001([^\u0002]*)\u0002/g, '$1'); };
    const press = async (source, row) => { frames.length = 0; me.tokens = 50; me.tokensAt = Date.now(); await z.onMessage(me, JSON.stringify({ v: 0, t: 'inspect', source, row, req: 7 })); return frames.find((f) => f.t === 'inspect'); };
    z.wsAttachment = () => ({}); me.ws.serializeAttachment = () => {};

    // a made piece that is on the slate, whose name no other piece shares
    const tmpl = (id) => world.itemTemplates.get(id);
    const bare = (n) => n.toLowerCase().replace(/^(a|an|the) /, '');
    const recipe = world.forgeRecipes.find((r) => tmpl(r.itemId)?.slot === 'armor' && ![...world.itemTemplates.values()].some((t) => t.id !== r.itemId && bare(t.name) === bare(tmpl(r.itemId).name)));
    const A = recipe.itemId, aName = bare(tmpl(A).name);
    // one that is NOT on the slate, so only owned copies answer
    const B = [...world.itemTemplates.values()].find((t) => t.slot === 'weapon' && t.id !== 'loose-rock' && !world.forgeRecipes.some((r) => r.itemId === t.id || bare(tmpl(r.itemId)?.name ?? '').includes(bare(t.name)))
      && [...world.itemTemplates.values()].filter((x) => bare(x.name) === bare(t.name)).length === 1).id, bName = bare(tmpl(B).name);
    const worn = 'It is battered; a mend is overdue.';
    const battered = [...Array(101).keys()].find((n) => z.conditionWord(n) === 'battered');

    // T01 one make, two conditions: asked, and each reads as itself
    await wipe(); put('b1', B, { cond: 100, at: now - 50 }); put('b2', B, { cond: battered, at: now - 40 }); await load();
    let said = await fire(bName);
    assert.match(said, /^Which one\?\n  1\. In your pack: .* — sound\n  2\. In your pack: .* — battered\n/, 'T01 ' + said);
    assert.ok(!(await fire('1')).includes(worn), 'T01 the sound one');
    assert.ok((await fire('2')).includes(worn), 'T01 the battered one');
    assert.match(await fire('3'), /There are 2 to choose from/, 'a number off the end');
    assert.match(await out(bName), /^Which one\?/, 'T01 out of doors too');
    assert.ok((await out('2')).includes(worn));

    // T25 the order rows come in does not change the list or what it picks
    { const one = await fire(bName); me.items.reverse(); assert.equal(await fire(bName), one, 'T25'); me.items.reverse(); }

    // T07 unsealed twins by row, T12's server half: the second row is the second thing
    assert.ok(!(await press('pack', 'b1')).text.includes(worn), 'T07 first');
    assert.ok((await press('pack', 'b2')).text.includes(worn), 'T07 second');
    // T15 pressed and typed say the same, but the window's leaves out where it is (2026-12-09)
    z.inGatehouse.add(me.pubkey);
    { const p = (await press('pack', 'b2')).text; await fire(bName); told.length = 0; await gate.handleGatehouse(z, me, 'look 2'); assert.ok(!/^In your /.test(p), 'T15 the window does not say where: its column does'); const stat = z.itemStat(tmpl(B)); assert.ok(stat && told.join('\n').includes(stat) && !p.includes(stat), 'T15 nor its numbers: its row gives them'); assert.equal(p, told.join('\n').replace(/^In your pack: [^\n]*\n/, '').replace(stat, ''), 'T15'); }

    // T02 worn and in the pack
    await wipe(); put('b1', B, { equipped: true, cond: battered }); put('b2', B); await load();
    assert.match(await fire(bName), /1\. In your hand: .*battered\n  2\. In your pack: .*sound/, 'T02');
    assert.match(await fire('equipped ' + bName), /^In your hand: /); assert.match(await fire('pack ' + bName), /^In your pack: /, 'T02 each by its place');
    assert.match(await out('equipped ' + bName), /It's in your hand\./); assert.match(await out('pack ' + bName), /It's in your pack\./);

    // T03 pack, lockbox and vault; T04 two in the vault still ask
    await wipe(); put('b1', B); put('b2', B, { in: 'lockbox' }); put('b3', B, { in: 'vault', serial: 41 }); put('b4', B, { in: 'vault', serial: 42 }); await load();
    said = await fire(bName);
    for (const w of ['In your pack', 'In your lockbox', 'In your vault']) assert.ok(said.includes(w), 'T03 ' + w + ': ' + said);
    assert.match(await fire('lockbox ' + bName), /^In your lockbox: .*\nYou work the lockbox's latch\. .* Then back it goes\.$/, 'T03 the latch');
    said = await fire('vault ' + bName);
    assert.ok(/^Which one\?/.test(said) && /mint #41/.test(said) && /mint #42/.test(said) && !/lockbox:/.test(said), 'T04 ' + said);
    assert.match(await fire('2'), /^In your vault: .*\nYou swing the vault's door open\. .*mint #42/, 'T04');
    // T05 by its mint, and an unknown one is never a name
    assert.match(await fire('mint 41'), /mint #41/, 'T05'); assert.match(await fire('mint #42'), /mint #42/);
    assert.equal(await fire('mint 999'), 'Nothing of yours in reach is mint #999.', 'T05');

    // T17 the vault is at the gate; away from one nothing of it shows
    me.roomId = [...world.rooms.keys()].find((r) => !world.entryRooms.has(r) && !world.safeRooms.has(r) && !(z.ground.get(r) ?? []).length);
    assert.match(await out('vault ' + bName), /It is not here\.$/, 'T17');
    said = await out(bName); assert.ok(!/vault: |mint/.test(said) && /lockbox: /.test(said), 'T17 no word of it: ' + said);
    assert.match(await out('mint 41'), /^Nothing of yours in reach/, 'T17 nor by mint');
    { const f = await press('vault', 'b3'); assert.ok(!f.ok && !f.stale && !f.text.includes(tmpl(B).description), 'T17 nor by its row'); }
    // T18 the lockbox stays shut in a fight
    const inCombat = z.inCombat; z.inCombat = () => true;
    assert.match(await out('lockbox ' + bName), /^Not while something is trying to kill you/, 'T18');
    assert.match(await out(bName), /It's in your pack\.$/, 'T18 only the pack answers, with no list');
    assert.equal((await press('lockbox', 'b2')).ok, false, 'T18 by row'); z.inCombat = inCombat;

    // T21 a list goes stale: moved, taken, and by another's hand, never its twin
    await out(bName); // 1 pack, 2 lockbox
    db.prepare("UPDATE player_items SET container = 'vault' WHERE id = 'b2'").run();
    assert.equal(await out('2'), 'It is not where it was. Look again.', 'T21');
    assert.equal(me.lookPick, undefined, 'T21 the list is gone');
    // T16 the same for a window's row; the window is drawn again with the word of it
    me.away = true; me.forging = false;
    { const f = await press('lockbox', 'b2'); assert.ok(f.stale && !f.ok, 'T16'); const b = frames.find((x) => x.t === 'bench'); assert.ok(b?.open && /not where it was/.test(b.note), 'T16 redrawn'); }
    me.away = false;
    // T20 nobody else's row
    put('theirs', B, { pubkey: 'stranger', in: 'lockbox' }); put('theirs2', B, { pubkey: 'stranger' });
    for (const [s, r] of [['lockbox', 'theirs'], ['pack', 'theirs2'], ['pack', 'theirs']]) { const f = await press(s, r); assert.ok(!f.ok && !f.text.includes(tmpl(B).description), 'T20'); }

    // T19 the floor needs light, and a floor piece and its twin on you are two things
    await wipe(); put('b1', B, { cond: battered }); await load();
    z.ground.set(me.roomId, [B]); z.groundCond.set(`${B}@${me.roomId}`, 100);
    assert.match(await out(bName), /1\. Lying here: .*sound\n  2\. In your pack: .*battered/, 'floor and pack');
    assert.match(await out('ground ' + bName), /It lies here on /); assert.match(await out(bName) && await out('1'), /It lies here on /);
    z.groundCond.set(`${B}@${me.roomId}`, 55); // another copy lies there now
    assert.equal(await out('1'), 'It is not where it was. Look again.', 'T21 the floor');
    z.litFor = () => false;
    assert.match(await out('ground ' + bName), /^Pitch dark/, 'T19'); assert.match(await out(bName), /It's in your pack\.$/, 'T19 no word of the floor');
    z.litFor = () => true;

    z.ground.delete(me.roomId); me.roomId = 'gate';
    // T24 stacks ask nothing, wherever the rest of them are
    const F = [...world.itemTemplates.values()].find((t) => z.stackable(t.id, null) && !t.edible && t.id !== 'deep-heart' && !world.forgeRecipes.some((r) => bare(tmpl(r.itemId)?.name ?? '').includes(bare(t.name)))).id;
    await wipe(); put('f1', F); put('f2', F); put('f3', F, { in: 'lockbox' }); put('f4', F, { in: 'vault' }); await load();
    assert.match(await fire(bare(tmpl(F).name)), /^In your pack: /, 'T24'); assert.match(await fire('vault ' + bare(tmpl(F).name)), /^In your vault: /, 'T24 but each place can be asked');

    // T06 two ledgers: each piece tells its own
    await wipe(); put('b1', B, { lore: 'lore-one', at: now - 9 }); put('b2', B, { lore: 'lore-two' }); await load();
    const { prepare } = env.DB; const asked = [];
    env.DB.prepare = (q) => { const p = prepare(q); return /item_deeds|gear_deeds|deeds/i.test(q) ? { ...p, bind: (...v) => { asked.push(...v); return p.bind(...v); } } : p; };
    await fire(bName); assert.deepEqual(asked, [], 'T06 no ledger is opened to list them');
    await fire('2'); assert.ok(asked.includes('lore-two') && !asked.includes('lore-one'), 'T06 only its own: ' + asked); env.DB.prepare = prepare;

    // T08 what it rolled reads the same in every place
    const tag = ['quiet', 'padded', 'keen', 'oiled'].find((k) => z.rolledTell(A, new Map([[k, 1]])).trim() !== z.rolledTell(A).trim());
    const tell = z.rolledTell(A, new Map([[tag, 1]])).trim();
    for (const [where, how] of [['', out], ['', fire], ['lockbox', out], ['lockbox', fire], ['vault', fire]]) {
      await wipe(); put('a1', A, { in: where, rolled: tag }); await load();
      assert.ok((await how((where || 'pack') + ' ' + aName)).includes(tell), `T08 ${where || 'pack'}`);
    }
    assert.ok((await fire('vault ' + aName)).startsWith('In your vault: ' + z.displayName({ itemId: A, rolledMap: new Map([[tag, 1]]) })), 'T08 and it wears its own name');

    // T09 owned and on the slate: both are named, and each answers alone
    await wipe(); put('a1', A); await load();
    said = await fire(aName);
    assert.match(said, /In your pack: [^]*On the bench's slate: /, 'T09 ' + said);
    said = await fire('recipe ' + aName);
    assert.ok(said.startsWith("On the bench's slate: ") && said.includes(tmpl(A).description) && /It takes .+\./.test(said) && said.includes(`[${tmpl(A).rarity}]`), 'T09 the recipe: ' + said);
    // T14's server half: the same reading, less the first line, which the row already says (2026-12-09)
    assert.equal((await press('recipe', A)).text, said.split('\n').slice(1).join('\n'), 'T14');
    // what a trait does is read before it is made or bought, typed and pressed alike
    {
      const tagged = (id) => (tmpl(id).traits ?? '').split(',').map((x) => x.trim().split(':')[0]).filter((x) => TRAIT_DOES[x]);
      const made = world.forgeRecipes.find((r) => tmpl(r.itemId).slot && tagged(r.itemId).length);
      assert.ok(made, 'the bench makes something with a trait');
      const pressed = (await press('recipe', made.itemId)).text;
      for (const tag of tagged(made.itemId)) assert.ok(pressed.includes(': ' + TRAIT_DOES[tag]), 'the slate explains ' + tag + ': ' + pressed);
      const keep = world.fenceStock; const sold = { ...(keep[0] ?? {}), itemId: made.itemId, cost: 7 };
      world.fenceStock = [sold]; me.roomId = [...world.entryRooms][0];
      const off = gate.shopKey(gate.shopOf(z, me.roomId), made.itemId); z.fenceOut.delete(off); // this region's shelf (5.1)
      const shelf = (await press('stock', made.itemId)).text;
      assert.match(shelf, /He wants 7 in trade/); assert.doesNotMatch(shelf, /On the keeper's shelf|\[\w+\]/, 'no first line in a window: the row gives name, numbers and rarity');
      for (const tag of tagged(made.itemId)) assert.ok(shelf.includes(': ' + TRAIT_DOES[tag]), 'the shelf explains ' + tag);
      const bare = tmpl(made.itemId).name.replace(/^(a|an|the) /i, '');
      assert.equal((await fire('hatch ' + bare)).split('\n').slice(1).join('\n'), shelf.replace(/\u0001[a-z]+\u0001([^\u0002]*)\u0002/g, '$1'), 'typed by the fire, the same words');
      z.fenceOut.set(off, Date.now() + 60_000);
      assert.doesNotMatch((await press('stock', made.itemId)).text, /He wants 7 in trade/, 'what he has not got is not read'); z.fenceOut.delete(off);
      world.fenceStock = keep;
    }
    // T10 part of a name that several recipes share
    const word = ['mail', 'cap', 'coat', 'sword', 'axe', 'helm', 'shield'].find((w) => world.forgeRecipes.filter((r) => bare(tmpl(r.itemId)?.name ?? '').split(/[ -]/).includes(w)).length > 1);
    said = await fire('recipe ' + word); assert.ok(/^Which one\?/.test(said) && !/In your/.test(said.split('\n(')[0]), 'T10 ' + said);
    assert.match(await fire('2'), /^On the bench's slate: /, 'T10');
    assert.match(await out('recipe ' + aName), /not here/, 'the slate is in the gatehouse');
    // T11 the whole name before part of one
    const [short, long] = (() => { const all = [...world.itemTemplates.values()].filter((t) => t.slot); for (const s of all) for (const l of all) if (s !== l && bare(l.name) !== bare(s.name) && bare(l.name).includes(bare(s.name)) && !world.forgeRecipes.some((r) => r.itemId === s.id)) return [s, l]; return []; })();
    assert.ok(short, 'the world has a name inside another');
    await wipe(); put('l1', long.id); put('s1', short.id, { in: 'vault' }); await load();
    said = await fire(bare(short.name)); assert.ok(said.startsWith('In your vault: ') && said.includes(short.description), 'T11 ' + said);

    // T23 one thing is still just read, by the fire and out of doors
    await wipe(); put('b1', B); await load();
    assert.match(await fire(bName), new RegExp('^In your pack: .* · ' + SLOT_WORD.weapon), 'T23'); assert.match(await out(bName), /It's in your pack\.$/, 'T23');

    // two letters are two letters; one letter is read even with another on the floor
    await wipe(); put('l1', 'invite-letter'); await load(); z.groundInstances.set('gate', [{ itemId: 'invite-letter', inviteCode: 'x' }]);
    assert.equal(await out('letter'), 'The folds have worn the writing away.', 'your own letter is read');
    put('l2', 'invite-letter', { in: 'lockbox' }); assert.match(await fire('letter'), /^Which one\?\n  1\. In your pack: .*\n  2\. In your lockbox: /, 'two are asked about');
    assert.equal(await fire('2'), 'The folds have worn the writing away.', 'and the one picked is read'); z.groundInstances.delete('gate');
    await wipe(); put('b1', B); await load();

    // T22 looking changes nothing
    put('b2', B, { cond: battered, in: 'lockbox' }); put('b3', B, { in: 'vault', serial: 5 });
    const state = () => JSON.stringify([db.prepare('SELECT * FROM player_items ORDER BY id').all(), me.items, me.hp, me.away, [...z.ground], [...z.groundCond]]);
    z.inGatehouse.add(me.pubkey); const before = state();
    for (const a of [bName, '1', '2', 'mint 5', 'vault ' + bName, 'recipe ' + aName, 'mint 9']) await fire(a);
    for (const [s, r] of [['pack', 'b1'], ['lockbox', 'b2'], ['vault', 'b3'], ['recipe', A]]) assert.ok((await press(s, r)).ok, `${s} reads`);
    assert.equal(state(), before, 'T22');
    for (const bad of [{ source: 'floor', row: 'b1' }, { source: 'pack', row: 5 }, { source: 'pack' }]) { frames.length = 0; await inspect.handleInspect(z, me, { ...bad, req: 1 }); assert.equal(frames.length, 0, 'a malformed ask gets nothing'); }

    // 9. WHAT CAN'T BE UNDONE ASKS FIRST (2026-12-08): nothing leaves until the copy is named
    const gone = (id) => !db.prepare('SELECT 1 FROM player_items WHERE id = ?').get(id);
    const run = async (fn, ...a) => { told.length = 0; await fn(z, me, ...a); return told.join('\n'); };
    z.sendCtx = () => {}; z.ensureAlarm = async () => {}; z.refreshRoomCtx = () => {};
    z.inGatehouse.delete(me.pubkey); me.away = false; me.forging = false; me.litUntil = undefined;
    const twinsIn = async () => { await wipe(); z.ground.delete(me.roomId); put('b1', B, { at: now - 9 }); put('b2', B, { cond: battered, at: now - 8 }); await load(); };
    // drop
    await twinsIn();
    assert.match(await run(verbs.cmdDrop, bName), /^Which one\?[^]*\('drop 2' is the second\.\)$/, 'drop asks');
    assert.ok(!gone('b1') && !gone('b2') && me.items.length === 2, 'and nothing left the hand');
    await run(verbs.cmdDrop, '2'); assert.ok(gone('b2') && !gone('b1'), 'the one picked goes');
    assert.match(await run(verbs.cmdDrop, '2'), /not where it was/, 'picked twice, its twin is safe'); assert.ok(!gone('b1'));
    await run(verbs.cmdDrop, bName); assert.ok(gone('b1'), 'one alone is dropped at once');
    await twinsIn(); await run(verbs.cmdDrop, bName); me.lookPick.at -= 6 * 60_000;
    await run(verbs.cmdDrop, '1'); assert.ok(!gone('b1'), 'a number off an old list drops nothing');
    await wipe(); put('b1', B, { equipped: true }); put('b2', B); put('b3', B, { serial: 77 }); await load();
    await run(verbs.cmdDrop, 'pack ' + bName); assert.equal(me.items.length, 3, 'two in the pack still ask');
    await run(verbs.cmdDrop, 'mint 77'); assert.ok(gone('b3') && me.items.length === 2, 'by its mint');
    await run(verbs.cmdDrop, 'mint 78'); assert.equal(me.items.length, 2, 'an unknown mint drops nothing');
    await run(verbs.cmdDrop, 'pack ' + bName); assert.ok(gone('b2') && !gone('b1'), 'the one in the pack, not in the hand');
    await wipe(); put('f1', F); put('f2', F); await load(); await run(verbs.cmdDrop, bare(tmpl(F).name)); assert.equal(me.items.length, 1, 'a stack just gives one');
    // listed in the pack, put on since: the number no longer means it
    await twinsIn(); await run(verbs.cmdDrop, bName); me.items.find((c) => c.rowId === 'b2').equipped = true;
    await run(verbs.cmdDrop, '2'); assert.ok(!gone('b2') && !gone('b1'), 'moved to the hand since, nothing goes');
    // SQLite stand-in for D1's transactional batch. Cut after each
    // statement, then lose the success reply and retry the original ID.
    {
      const normal = env.DB.batch;
      let cut = 0, lost = false;
      env.DB.batch = async statements => {
        const result = [];
        db.exec('BEGIN');
        try {
          for (const st of statements) {
            result.push(await st.all());
            if (cut && --cut === 0) throw Error('cut exchange');
          }
          db.exec('COMMIT');
        } catch(e) { db.exec('ROLLBACK'); throw e; }
        if (lost) throw Error('lost reply');
        return result;
      };
      try {
        for (const from of ['', 'lockbox', 'vault']) {
          await wipe();
          const id = 'vice-'+from;
          const serial = db.prepare("INSERT INTO mints(loot_id,item_id,rarity,pubkey,minted_at) VALUES (?, 'warden-plate','rare',?,?) RETURNING serial").get(id,me.pubkey,now).serial;
          put(id,'warden-plate',{in:from,serial,equipped:!from});
          await load();
          const contents = () => db.prepare("SELECT id,item_id,container,signed_serial,equipped FROM player_items WHERE pubkey=? ORDER BY id").all(me.pubkey);
          const minted = () => db.prepare('SELECT voided_at FROM mints WHERE serial=?').get(serial).voided_at;
          const before = contents();
          const count = ({common:1,uncommon:1,rare:2,epic:4,legendary:5})[tmpl('warden-plate').rarity];
          for(let i=1;i<=count+2;i++){
            cut=i;
            await assert.rejects(gate.benchSalvage(z,me,id),/cut exchange/);
            assert.deepEqual(contents(),before);
            assert.equal(minted(),null);
            if(!from) assert.equal(me.items[0].rowId,id);
          }
          lost=true;
          if(from) await assert.rejects(gate.benchSalvage(z,me,id),/lost reply/);
          else await gate.benchSalvage(z,me,id);
          lost=false;
          const after=contents();
          assert.ok(minted());
          assert.equal(after.length,count);
          assert.ok(after.every(r=>r.item_id==='scrap-iron' && r.container===from));
          if(!from) assert.deepEqual(me.items.map(c=>c.rowId).sort(),after.map(r=>r.id));
          await gate.benchSalvage(z,me,id);
          assert.deepEqual(contents(),after);
        }
        for (const from of ['', 'lockbox']) {
          await wipe();
          const fillers = from ? 7 : 20;
          for (let n = 0; n < fillers; n++) put('fill'+n, 'warden-plate', { in: from });
          put('full', 'mane-lash', { in: from, equipped: !from });
          await load();
          await gate.benchSalvage(z, me, 'full');
          const rows = db.prepare('SELECT item_id,container FROM player_items WHERE pubkey=?').all(me.pubkey);
          assert.equal(rows.filter(r => r.item_id === 'warden-plate').length, fillers);
          assert.ok(gone('full'));
          const output = rows.filter(r => r.item_id !== 'warden-plate');
          assert.deepEqual(output.filter(r => r.item_id === 'scrap-iron').map(r => r.container), ['vault']);
          const rest = output.filter(r => r.item_id !== 'scrap-iron');
          assert.equal(rest.length, ({common:1,uncommon:1,rare:2,epic:4,legendary:5})[tmpl('mane-lash').rarity]);
          assert.ok(rest.every(r => r.container === (from || 'vault')));
          if (!from) assert.equal(me.items.length, fillers);
        }
      } finally { env.DB.batch=normal; await wipe(); }
      console.log('PASS transactional salvage, interruption and lost reply in pack, lockbox and vault');
    }
    // salvage, at the vice; and what the vice can't use is not asked about
    const C = world.forgeRecipes.map((r) => tmpl(r.itemId)).find((t) => t.slot === 'weapon' && t.id !== B && gate.salvageList(z, { items: [{ itemId: t.id }] }).includes('vice could')); const cName = bare(C.name);
    await wipe(); z.inGatehouse.add(me.pubkey); me.away = true; put('c1', C.id); put('c2', C.id, { cond: battered }); await load();
    assert.match(await run(gate.cmdSalvage, cName), /^Which one\?/, 'salvage asks'); assert.ok(!gone('c1') && !gone('c2'));
    await run(gate.cmdSalvage, '2'); assert.ok(gone('c2') && !gone('c1'), 'the one picked goes in the vice');
    // BRONZE DOES NOT COME OUT AS IRON (2026-12-27): the shield gives its board, and the bell is not for the vice
    {
      const S = 'bronze-faced-shield', T = 'the-tenor-bell';
      await wipe(); put('s1', S); put('t1', T); await load();
      assert.match(tmpl(S).description, /wooden board/, 'its words say there is wood in it');
      assert.deepEqual(me.items.map((c) => gate.viceTakes(z, c)), [true, false], 'the bench offers the one and not the other');
      const said = await run(gate.cmdSalvage, 'bronze-faced shield');
      assert.match(said, /2 split wood for the pile\. The bronze is beaten too thin to save\./); assert.doesNotMatch(said, /iron/);
      assert.deepEqual(db.prepare("SELECT item_id, COUNT(*) n FROM player_items WHERE id <> 't1' GROUP BY item_id").all().map((r) => [r.item_id, r.n]), [['split-wood', 2]]);
      assert.match(await run(gate.cmdSalvage, 'tenor bell'), /can make nothing of the Tenor Bell — it was cast in one piece, in bell bronze/); assert.ok(!gone('t1'), 'and it is still yours');
      assert.match(readFileSync(join(root, 'src', 'gate.ts'), 'utf8'), /salv: \(gear \|\| c\.itemId === IRON_ID\) && viceTakes\(z, c\),/, 'the window goes by the same rule');
    }
    // A BAR OF IRON GOES BACK TO THE SCRAP IT WAS (2026-12-28): the same five, in the pack, the box or the vault
    {
      const count = () => Object.fromEntries(db.prepare('SELECT item_id || container k, COUNT(*) n FROM player_items WHERE pubkey = ? GROUP BY k').all(me.pubkey).map((r) => [r.k, r.n])), salvage = (a) => run(gate.cmdSalvage, a);
      await wipe(); put('i1', 'iron'); await load(); assert.ok(gate.viceTakes(z, me.items[0])); assert.match(gate.salvageList(z, me), /\n {2}a bar of forge iron$/);
      assert.match(await salvage('iron'), /^You clamp the bar in the vice and cut it down cold\. 5 scrap iron\.$/); assert.deepEqual(count(), { 'scrap-iron': 5 }); assert.equal(me.items.length, 5);
      assert.doesNotMatch(await salvage('iron'), /clamp/, 'and there is none left'); assert.deepEqual(count(), { 'scrap-iron': 5 }, 'scrap is not a bar');
      await run(gate.cmdSmelt, ''); assert.deepEqual(count(), { iron: 1 }, 'there and back, and nobody is the richer');
      // more than one: the pack's first, then the box and the vault, and the scrap goes back where its bar was
      await wipe(); put('i1', 'iron'); put('b1', 'iron', { in: 'lockbox' }); for (let n = 0; n < 4; n++) put('v' + n, 'iron', { in: 'vault' }); await load();
      assert.match(await salvage('3 iron'), /3 bars, 15 scrap iron\. 2 came out of the lockbox and the vault, and the scrap goes back there\./); assert.deepEqual(count(), { ironvault: 3, 'scrap-iron': 5, 'scrap-ironlockbox': 5, 'scrap-ironvault': 5 });
      assert.match(await salvage('all iron'), /You carry no iron\. Say how many/); assert.equal(count().ironvault, 3, 'all is never the whole vault'); assert.match(await salvage('iron 9'), /3 bars, 15 scrap iron\..*That is all the iron you have\./); assert.equal(count().ironvault, undefined);
      await wipe(); for (let n = 0; n < 3; n++) put('i' + n, 'iron'); await load(); assert.match(await salvage('all bars of iron'), /3 bars, 15 scrap iron\./); assert.deepEqual(count(), { 'scrap-iron': 15 });
      // the button, one at a time, wherever it lies; and what is on the keeper's counter stays there
      for (const from of ['', 'lockbox', 'vault']) { await wipe(); put('i1', 'iron', { in: from }); put('i2', 'iron', { in: from }); await load(); assert.match(await gate.benchSalvage(z, me, 'i1'), /cut it down cold/); assert.deepEqual(count(), { ['iron' + from]: 1, ['scrap-iron' + from]: 5 }); assert.doesNotMatch(await gate.benchSalvage(z, me, 'i1') ?? '', /cold/); }
      const was = me.buying; me.buying = { escrow: [{ row: 'i2' }] }; assert.match(await gate.benchSalvage(z, me, 'i2'), /on the keeper's counter/); assert.doesNotMatch(await salvage('iron'), /cold/); assert.ok(!gone('i2')); me.buying = was;
      // asked for more than there is; and "bar" with a pinch bar beside it is asked about, though three of them can only be iron
      await wipe(); for (let n = 0; n < 3; n++) put('i' + n, 'iron'); await load(); const fifty = await salvage('50 iron'); assert.match(fifty, /3 bars, 15 scrap iron\. That is all the iron you have\./); assert.doesNotMatch(fifty, /go at once/);
      await wipe(); for (let n = 0; n < 23; n++) put('v' + n, 'iron', { in: 'vault' }); await load(); assert.match(await salvage('30 iron'), /20 bars, 100 scrap iron\..*That is as many as go at once\./); assert.deepEqual(count(), { ironvault: 3, 'scrap-ironvault': 100 });
      await wipe(); for (let n = 0; n < 3; n++) put('i' + n, 'iron'); put('p1', 'pinch-bar'); await load(); assert.doesNotMatch(await salvage('bar'), /cold|crank/); assert.deepEqual(count(), { iron: 3, 'pinch-bar': 1 }); me.lookPick = undefined;
      assert.match(await salvage('2 bars'), /2 bars, 10 scrap iron/); assert.deepEqual(count(), { iron: 1, 'pinch-bar': 1, 'scrap-iron': 10 });
      // the lot in one write; lost before it is done it is all still there, and lost after it is done it is done
      { const normal = env.DB.batch; let writes = 0;
        try {
          await wipe(); for (let n = 0; n < 2; n++) { put('i' + n, 'iron'); put('b' + n, 'iron', { in: 'lockbox' }); put('v' + n, 'iron', { in: 'vault' }); } await load();
          env.DB.batch = async () => { throw new Error('cut'); }; await assert.rejects(() => salvage('6 iron'), /cut/); assert.deepEqual(count(), { iron: 2, ironlockbox: 2, ironvault: 2 }); assert.equal(me.items.length, 2, 'back in the pack');
          env.DB.batch = async (l) => { writes++; await normal(l); throw new Error('cut'); }; assert.match(await salvage('6 iron'), /6 bars, 30 scrap iron/); assert.equal(writes, 1); assert.deepEqual(count(), { 'scrap-iron': 10, 'scrap-ironlockbox': 10, 'scrap-ironvault': 10 }); assert.equal(me.items.filter((c) => c.itemId === 'scrap-iron').length, 10);
          // two of the same words on the heels of each other: every bar once
          env.DB.batch = normal; await wipe(); for (let n = 0; n < 4; n++) put('i' + n, 'iron'); await load(); await Promise.all([gate.cmdSalvage(z, me, '4 iron'), gate.cmdSalvage(z, me, '4 iron')]); assert.deepEqual(count(), { 'scrap-iron': 20 }); assert.equal(me.items.length, 20);
        } finally { env.DB.batch = normal; } }
      // no room for all of it: the rest is on the vault shelf
      await wipe(); for (let n = 0; n < 20; n++) put('fill' + n, 'warden-plate'); put('i1', 'iron'); await load(); assert.match(await salvage('iron'), /goes on the vault shelf/); assert.equal((count()['scrap-iron'] ?? 0) + (count()['scrap-ironvault'] ?? 0), 5);
      assert.deepEqual(['iron', '3 iron', 'iron 3', 'all iron', 'a bar of iron', 'bars', 'iron cap', 'scrap iron', '3', 'pinch bar'].map(gate.barsMeant), [1, 3, 3, 'all', 1, 1, null, null, null, null]);
      const page = readFileSync(join(root, 'src', 'public.ts'), 'utf8'); assert.equal(page.match(/it\.salv && !it\.slot.*armBtn\("scrap", "salvage", "scrap", true\);/g)?.length, 2, 'a scrap button on a bar, in the pack and in the keeping, one a press');
    }
    // THE TOWN'S DOGS AND CATS GO WHERE THEY CHOOSE (2026-12-28), on the real map: each place there, in
    // the open, reached on foot by the lanes, and mostly kept to once it is reached
    {
      const feed = z.roomFeed; z.roomFeed = () => {}; const start = Math.ceil(now / CYCLE + 1) * CYCLE;
      const been = new Map(unthank.DOGS.map((d) => [d.id, new Set()])), under = new Set(); let kept = 0, beats = 0;
      try {
        for (let at = start; at < start + 3 * CYCLE; at += 4_000) {
          unthank.tick(z, at);
          for (const d of unthank.DOGS) {
            const room = unthank.whereIs(z, d.id, at);
            if (INDOORS.has(room) || SHELTERS.has(room)) under.add(room);
            beats++; if (room === unthank.dogPlace(z, d, at)) { kept++; been.get(d.id).add(room); }
          }
        }
      } finally { z.roomFeed = feed; }
      for (const [id, rooms] of been) { assert.ok(rooms.size >= 4, id + ' gets about: ' + [...rooms]); for (const r of rooms) assert.ok(world.rooms.has(r) && r !== 'the-skinners-lane', r); }
      assert.deepEqual([...under], [], 'a dog in a house');
      for (const d of unthank.DOGS) assert.doesNotMatch(ACTS['lie-and-watch'].join(' ') + d.at['lie-and-watch'], /street/, 'it may be in a yard');
      assert.ok(kept / beats > 0.8, 'mostly lying somewhere: ' + kept / beats);
    }
    // WHAT EVERY PIECE IS MADE OF, SAID BY SOMEBODY (2026-12-27). A piece on no list is iron, and nine
    // that are not iron broke down into scrap for want of a line. A new piece goes in one of the
    // MATERIAL_ sets (zone-data.ts), or, if it is iron, in here.
    {
      const iron = new Set((
        'abyssal-harpoon barbed-leister barbed-round-shield barbed-warplate bearwards-chain boar-spear bright-spiked-helm bristling-targe burners-billhook burners-hatchet'
      + ' captains-wall cargo-plate chain-lined-mantle chipped-falchion clench-nail-sickle crow-beak-pick crown-guard-pavise deadplate-harness digging-pick felt-'
      + 'backed-cuirass flanged-mace fleshing-knife forged-main-gauche forged-warmaul forged-warspike gaff-hook gilt-helm grave-glaive graveblade greatblade halberd headsman-sword'
      + ' headtaker-axe hook-pole hookbill-cleaver horsemans-pick houndsbane hulks-iron iron-man-catcher ironshod-boots kelp-woven-mail kindling-hatchet kings-guard-blade lamp-'
      + 'mans-hook lash-flail lashed-warcoat last-watch mail-hauberk man-catcher mirror-bright-helm mirror-bright-jack mirror-plate mirror-targe nail-studded-cap nail-studded-jack'
      + ' nail-studded-targe notched-greatsword oyster-knife padded-greathelm paired-cleavers parrying-dagger pinch-bar pitted-spear plated-greaves poleaxe polehammer rat-kings-'
      + 'crown reaping-blade reaver-glaive riding-mace riposte-buckler riveted-coif riveted-cuirass riveted-warplate rust-eaten-cleaver rusted-pick rusted-sallet rusted-sword'
      + ' rusty-billhook sappers-pick shade-wrapped-greaves short-spear smiths-aegis smiths-cleaver smiths-greatplate smiths-ruin spiked-buckler steel-bonnet stiletto stone-breaker'
      + ' sword-breaker tarred-cuirass the-attainder the-due the-harvest the-hedge-bill the-long-shift the-mort toll-hook town-watch-harness two-headed-maul war-pike warden-'
      + 'greathelm warden-maul warden-plate warden-sabatons warden-tower-shield watchmans-kettle-helm widow-maker winter-cuirass woodwards-axe').split(' '));
      const fell = [...world.itemTemplates.values()].filter((t) => t.slot !== '' && MAT(t.id) === 'steel').map((t) => t.id);
      assert.deepEqual(fell.filter((id) => !iron.has(id)), [], 'nobody has said what these are made of'); assert.deepEqual([...iron].filter((id) => !fell.includes(id)), [], 'called iron here and not in the game');
      assert.equal(MAT('the-tenor-bell'), 'bronze'); assert.ok(DAMP('the-tenor-bell') < DAMP('warden-plate') / 5, 'bronze hardly goes'); assert.equal(MEND('the-tenor-bell', 'legendary', 50)[0].id, 'scrap-iron', 'and is mended as it was');
      assert.equal(MAT('cold-edged-sword'), 'grey metal', 'not iron, by its own words'); assert.equal(DAMP('cold-edged-sword'), DAMP('the-tenor-bell')); assert.equal(MEND('cold-edged-sword', 'epic', 50)[0].id, 'scrap-iron');
      await wipe(); put('c1', 'cold-edged-sword'); put('m1', 'pedlars-coat'); await load();
      assert.match(await run(gate.cmdSalvage, 'cold-edged sword'), /not iron, and the jaws do not mark it/); assert.ok(!gone('c1'));
      assert.match(await run(gate.cmdSalvage, 'coat'), /linen/, 'a coat gives cloth');
    }
    // repair by the number on the seal, off the list, and never the wrong one (2026-12-08: 'repair deadplate 857' found nothing)
    {
      const cond = (id) => db.prepare('SELECT condition FROM player_items WHERE id = ?').get(id).condition;
      const stock = async () => { await wipe(); put('c1', C.id, { cond: 80, equipped: true }); put('c2', C.id, { cond: 10, in: 'vault', serial: 857 }); put('c3', C.id, { in: 'vault', serial: 856 });
        for (const id of ['scrap-iron', 'iron', 'split-wood', 'leather', 'linen-strip']) if (tmpl(id)) for (let i = 0; i < 30; i++) put(id + i, id, { in: 'vault' }); await load(); };
      for (const how of [cName + ' 857', cName + ' #857', cName + ' mint 857', 'mint 857', 'mint #857']) {
        await stock(); const r = await run(gate.cmdRepair, how);
        assert.ok(cond('c2') === 100 && me.items.find((c) => c.rowId === 'c1').condition === 80, how + ': ' + r);
      }
      await stock(); assert.match(await run(gate.cmdRepair, cName), /^Which one\?/, 'repair asks'); assert.equal(cond('c2'), 10, 'and mends nothing yet');
      await run(gate.cmdRepair, '2'); assert.equal(cond('c2'), 100, 'the one picked is mended');
      await stock(); await run(gate.cmdRepair, cName + ' 999'); assert.equal(cond('c2'), 10, 'a number that is on no seal mends nothing');
      await fire(cName); await run(gate.cmdRepair, 'vault ' + cName); assert.equal(cond('c2'), 100, 'the one in the vault that wants it');
      assert.match(await run(gate.cmdRepair, cName + ' 857'), /sound already/, 'one mend is the whole of it');
      // short of the price: as much of the mend as there is stuff for (2026-12-26)
      await wipe(); put('c2', C.id, { cond: 5 }); for (const id of ['scrap-iron', 'iron', 'split-wood', 'leather-offcuts', 'linen-strips', 'bone-offcuts']) if (tmpl(id)) put(id + 0, id, { in: 'vault' }); await load();
      const part = await run(gate.cmdRepair, cName); assert.ok(cond('c2') > 5 && cond('c2') < 100, part); assert.match(part, /That is all you had for it \(.+\)\. It is .+, and wants .+ more\.$/);
      const got = cond('c2'); assert.match(await run(gate.cmdRepair, cName), /^The mend wants .+; you have 0 /); assert.equal(cond('c2'), got, 'and nothing for nothing');
      // wear comes in fractions, and 99.6 is sound: it was offered a mend and then refused it (2026-12-26)
      await stock(); me.items.find((c) => c.rowId === 'c1').condition = 99.6; db.prepare("DELETE FROM player_items WHERE id IN ('c2', 'c3')").run();
      const stuff = () => db.prepare("SELECT COUNT(*) n FROM player_items WHERE container = 'vault'").get().n, had = stuff();
      assert.match(await run(gate.cmdRepair, cName), /sound already/, 'a hair off whole is whole'); assert.equal(stuff(), had, 'and takes nothing');
      // what a mend takes goes in one trip a kind, off the pack first (2026-12-26: it was one trip each)
      { await wipe(); for (let i = 0; i < 3; i++) put('p' + i, 'scrap-iron'); for (let i = 0; i < 3; i++) put('l' + i, 'scrap-iron', { in: 'lockbox' }); for (let i = 0; i < 9; i++) put('v' + i, 'scrap-iron', { in: 'vault' }); await load();
        const { prepare } = env.DB; let trips = 0; env.DB.prepare = (q) => { if (/^DELETE FROM player_items/.test(q)) trips++; return prepare(q); };
        try { await z.takeLooseAcross(me, 'scrap-iron', 10); } finally { env.DB.prepare = prepare; }
        const left = (c) => db.prepare("SELECT COUNT(*) n FROM player_items WHERE item_id = 'scrap-iron' AND pubkey = ? AND id GLOB ?").get(me.pubkey, c + '*').n;
        assert.deepEqual([left('p'), left('l'), left('v'), me.items.length, trips], [0, 0, 5, 0, 1]);
        await z.takeLooseAcross(me, 'scrap-iron', 99); assert.equal(left('v'), 0, 'no more than there is'); }
      // a spare: asked first, whole in one, and the least of them goes (2026-12-26)
      await stock(); const two = cName + ' with spare';
      assert.match(await run(gate.cmdRepair, two), /gone for good/); assert.ok(cond('c1') === 80 && !gone('c2') && !gone('c3'), 'nothing yet');
      await run(gate.cmdRepair, two); assert.ok(cond('c1') === 100 && me.items.find((c) => c.rowId === 'c1').condition === 100 && gone('c2') && !gone('c3'), 'the one in your hand, out of the worst of the others');
      assert.match(await run(gate.cmdRepair, two), /sound already/); assert.ok(!gone('c3'), 'and a sound one takes none');
      // a copy saved in a set is the last to go, however bad, and is said to be one; and the forge sounds for a piece in the vault
      await stock(); const none = Object.fromEntries(['weapon', 'shield', 'helm', 'armor', 'cloak', 'feet'].map((s) => [s, null]));
      const sets = z.savedLoadouts; z.savedLoadouts = async () => [{ id: 'l', name: 'Road', slots: { ...none, weapon: { row: 'c2', name: cName } } }];
      await run(gate.cmdRepair, 'vault ' + two); assert.ok(!gone('c2'), 'only asked'); const was = z.gateServes; z.gateServes = () => true;
      const sheet = []; const ws = me.ws; me.ws = { send: (l) => { const f = JSON.parse(l); if (f.t === 'bench') sheet.push(f); } };
      await gate.handleBench(z, me, { action: 'open' }); sheet.length = 0; await gate.handleBench(z, me, { action: 'spare', row: 'c2' });
      assert.ok(!gone('c2') && cond('c2') === 100 && gone('c3'), 'the saved one is mended out of the other'); assert.equal(sheet.at(-1).sfx, 'forge', 'and heard, in the vault');
      await wipe(); put('c1', C.id, { cond: 40 }); put('c2', C.id, { cond: 5 }); await load(); await gate.sendBench(z, me);
      assert.match(sheet.at(-1).pack.find((r) => r.row === 'c1').spare, /in a loadout/, 'nothing else to use: it says what it is');
      // the window's line, the bare list and the finished mend all say what it takes (2026-12-28)
      const stuffs = ['scrap-iron', 'leather-offcuts', 'bone-offcuts', 'split-wood', 'linen-strips'];
      const say = async (arg) => { const w = me.ws; me.ws = ws; const r = await run(gate.cmdRepair, arg); me.ws = w; return r; };
      const button = () => sheet.at(-1).pack.find((r) => r.row === 'c1').mend;
      const bare = button(), price = bare.replace(/ \(you have 0.*\)$/, ''); assert.ok(bare !== price, 'it says you have none of it: ' + bare); assert.match(price, /^\d+ [a-z ]+(, \d+ [a-z ]+)*$/, 'plain numbers: ' + price);
      assert.ok((await say('')).includes(': ' + bare), 'the bare list has the same words: ' + price + ' / ' + told.join(' | '));
      await wipe(); put('c1', C.id, { cond: 40 }); stuffs.forEach((id) => { for (let i = 0; i < 15; i++) put(id + i, id, { in: 'vault' }); }); await load(); await gate.sendBench(z, me);
      assert.equal(button(), price, 'with plenty, the whole price');
      assert.ok((await say(cName)).endsWith(`Sound again. (${price} used)`), told.join(' | ')); assert.equal(cond('c1'), 100);
      await gate.sendBench(z, me); assert.equal(button(), '', 'a sound one has no price');
      // a loose stone is never mended, by any road; worked stone is, in rocks, and never the rock in your hand (2026-12-28)
      await wipe(); put('g1', 'gravestone-shield', { cond: 5 }); put('r0', 'loose-rock', { cond: 20, equipped: true }); put('r1', 'loose-rock', { cond: 20 }); put('r3', 'loose-rock', { in: 'vault', serial: 9001 }); put('t1', 'throwing-shard', { cond: 20 }); put('t2', 'throwing-shard', { cond: 20 }); stuffs.forEach((id) => { for (let i = 0; i < 9; i++) put(id + i, id, { in: 'vault' }); }); await load(); await gate.sendBench(z, me);
      const of = (id) => sheet.at(-1).pack.find((r) => r.row === id);
      for (const id of ['r0', 'r1', 't1']) assert.deepEqual([of(id).fix, of(id).mend, of(id).spare], [false, '', ''], id + ' has no repair and no spare');
      assert.equal(of('g1').mend, '3 loose rocks (you have 2)', 'the held rock is not counted, and the sealed one is');
      assert.doesNotMatch(await say(''), /a loose rock —|shard/, 'not in the bare list');
      assert.match(await say('throwing shard'), /no answer for stone/); assert.match(await say('throwing shard with spare'), /No spare would help that/);
      assert.match(await say('gravestone'), /bed new rock into the gaps.*That is all you had for it \(2 loose rocks\).* wants 1 loose rock more/); assert.ok(!gone('r0') && gone('r1') && gone('r3') && cond('g1') > 60 && cond('g1') < 100, 'two rocks, not the one in hand');
      // what is laid on the keeper's counter is not spent by the vice, out of the pack, a box or a pile (2026-12-28)
      await wipe(); put('g1', 'gravestone-shield', { cond: 5 }); put('r1', 'loose-rock'); put('r2', 'loose-rock', { in: 'lockbox' }); put('r3', 'loose-rock', { in: 'vault' }); put('r4', 'loose-rock', { in: 'vault' }); for (let i = 0; i < 6; i++) put('s' + i, 'scrap-iron', i < 2 ? {} : { in: 'vault' }); await load();
      me.buying = { wants: [], paid: 0, escrow: [['r1', ''], ['r3', 'vault'], ['s0', ''], ['s2', 'vault'], ['s3', 'vault']].map(([row, from]) => ({ row, from })) };
      await gate.sendBench(z, me); assert.equal(of('g1').mend, '3 loose rocks (you have 2)', 'the counter is not counted');
      const storedRows = () => db.prepare('SELECT * FROM player_items WHERE pubkey=? ORDER BY id').all(me.pubkey);
      const beforeRows = storedRows(), beforePack = structuredClone(me.items), beforeFrame = sheet.at(-1);
      for (let i = 0; i < 3; i++) {
        await gate.sendBench(z, me);
        assert.deepEqual(sheet.at(-1), beforeFrame, 'opening again preserves every stack, row and action');
      }
      const offer = me.buying;
      me.buying = undefined;
      await gate.sendBench(z, me);
      assert.equal(of('g1').mend, '3 loose rocks', 'fresh counts include released materials');
      me.buying = offer;
      await gate.sendBench(z, me);
      assert.deepEqual(sheet.at(-1), beforeFrame, 'escrow is read anew');
      assert.deepEqual(storedRows(), beforeRows, 'redraw leaves stored rows unchanged');
      assert.deepEqual(me.items, beforePack, 'redraw leaves carried items unchanged');
      assert.equal(z.countLooseIn(await z.gatePools(me), 'scrap-iron', me), 3, 'nor in a pile');
      await say('gravestone'); assert.ok(!gone('r1') && !gone('r3') && gone('r2') && gone('r4'), 'and what is on it is still there');
      await z.takeLooseAcross(me, 'scrap-iron', 99); assert.deepEqual(['s0', 's1', 's2', 's3', 's4', 's5'].map(gone), [false, true, false, false, true, true]);
      me.buying = undefined;
      await wipe();
      put('plain1', C.id); put('plain2', C.id); put('rolled', C.id, { rolled: 'quiet' });
      put('stored', C.id, { in: 'vault', serial: 9002 });
      await load();
      const heldStat = z.heldStat;
      let plainCalls = 0;
      z.heldStat = function(c) {
        if (c.itemId === C.id && !c.rolledMap?.size) plainCalls++;
        return heldStat.call(this, c);
      };
      try { await gate.sendBench(z, me); } finally { z.heldStat = heldStat; }
      assert.equal(plainCalls, 1, 'plain copies share one stat calculation per window');
      for (const c of me.items) assert.equal(of(c.rowId).stat, z.heldStat(c).replace(/^ \(|\)$/g, ''));
      assert.equal(sheet.at(-1).vault.find(r => r.row === 'stored').stat, of('plain1').stat);
      assert.equal(sheet.at(-1).pack.length, 3, 'distinct gear copies stay distinct');
      me.ws = ws; z.gateServes = was; z.savedLoadouts = sets;
      // a stone going in the hand is not sent to a gate to be mended; a blade is
      for (const [id, cond, to] of [['loose-rock', 90, 30], ['throwing-shard', 90, 5], ['hammerstone', 90, 5], ['gravestone-shield', 90, 5]]) {
        await wipe(); put('w1', id, { cond, equipped: true }); await load(); told.length = 0; await z.wear(me, me.items[0], z.world.itemTemplates.get(id), cond - to);
        assert.ok(told.length, id + ' says it is going'); assert.equal(/repair at a gate/.test(told.join()), id === 'gravestone-shield', told.join(' | '));
      }
      // out in the world it is the pack or nothing, and never what is on you
      z.inGatehouse.delete(me.pubkey); me.away = false; const room = me.roomId, serves = z.gateServes, wasOut = z.outOfWorld; z.gateServes = () => false; z.outOfWorld = () => false;
      await stock(); await run(gate.cmdRepair, two); await run(gate.cmdRepair, two); assert.ok(cond('c1') === 80 && !gone('c2') && !gone('c3'), 'the vault is not out here');
      await wipe(); put('c1', C.id, { cond: 5, equipped: true }); put('c4', C.id, { cond: 3 }); await load();
      assert.match(await run(gate.cmdRepair, cName), /with spare/, 'and the bench says so'); await run(gate.cmdRepair, two); await run(gate.cmdRepair, two); assert.ok(cond('c1') === 100 && gone('c4'), 'two wrecks make one good one');
      z.gateServes = serves; z.outOfWorld = wasOut; me.roomId = room; z.inGatehouse.add(me.pubkey); me.away = true; await stock();
      assert.match(await fire(cName + ' 856'), /^In your vault: [^]*mint #856/, 'look takes the same words');
    }
    // a look's list says what else its numbers are good for, here, and each of them is
    {
      const also = (t) => t.split('\nYou can also: ')[1] ?? '';
      await wipe(); put('c1', C.id, { cond: 80, equipped: true, at: now - 9 }); put('c2', C.id, { at: now - 8 }); put('c3', C.id, { cond: 10, in: 'vault', serial: 857 }); await load();
      assert.equal(also(await fire(cName)), 'repair 1 or 3 · salvage 2 · forge 4', 'by the fire');
      assert.equal(also(await run(gate.cmdSalvage, 'pack ' + cName)), '', 'only a look says so'); await wipe();
      put('c1', C.id, { cond: 80, equipped: true }); put('c2', C.id, { cond: 70 }); put('c3', C.id, { in: 'lockbox' }); await load(); me.roomId = 'the-deer-lawn';
      assert.equal(also(await out(cName)), 'drop 2', 'out of doors there is no bench, and what you wear is not offered up');
      me.roomId = 'gate'; z.inGatehouse.add(me.pubkey); me.away = true;
    }
    // forge: part of a name several recipes share spends nothing
    await wipe(); for (let i = 0; i < 12; i++) put('i' + i, 'iron'); await load(); const held = JSON.stringify(me.items);
    assert.match(await run(gate.cmdForge, word), /^Which one\?|\nWhich one\?/, 'forge asks'); assert.equal(JSON.stringify(me.items), held, 'nothing spent');
    assert.match(await run(gate.cmdForge, 'nosuchthing'), /doesn't know how to make that/);
    // throw never asks: the spare before the hand, the worst first, a sealed one last
    const owned = (place, o) => ({ kind: 'owned', place, item: { condition: 100, serial: null, ...o }, rows: [] });
    const order = [owned('pack', { condition: 5, serial: 3 }), owned('equipped', { condition: 5 }), owned('pack', { condition: 90 }), owned('pack', { condition: 40 })].sort(inspect.leastMissed);
    assert.deepEqual(order.map((c) => [c.place, c.item.condition, c.item.serial]), [['pack', 40, null], ['pack', 90, null], ['equipped', 5, null], ['pack', 5, 3]], 'what a hand throws first');
    z.inGatehouse.delete(me.pubkey); me.away = false; me.forging = false; me.nextThrowAt = 0; me.target = null; me.roomId = [...world.rooms.keys()].find((r) => !world.entryRooms.has(r) && !world.safeRooms.has(r));
    await wipe(); put('b1', B, { equipped: true, cond: 30 }); put('b2', B); put('b3', B, { cond: battered }); await load();
    await z.cmdThrow(me, bName); assert.ok(gone('b3') && !gone('b1') && !gone('b2'), 'the battered spare is thrown: ' + told.join(' | '));

    // THE HATCH TAKES THE COPY MEANT (2026-12-08): two that fetch the same are two rows, and the one pressed is sold
    {
      const S = [...world.itemTemplates.values()].find((t) => t.slot === 'weapon' && t.barter >= 1), sName = bare(S.name);
      const dear = { itemId: S.id, cost: 9999 };
      const deal = () => { me.buying = { wants: [dear], escrow: [], paid: 0 }; };
      me.roomId = [...world.entryRooms][0]; z.inGatehouse.add(me.pubkey); me.away = true;
      const drawn = async () => { const was = me.ws.send; let f; me.ws.send = (m) => { const x = JSON.parse(m); if (x.t === 'trade' && x.open) f = x; }; await gate.sendTrade(z, me); me.ws.send = was; return f.goods.pack.filter((g) => g.id === S.id); };
      await wipe(); put('h1', S.id, { at: now - 9 }); put('h2', S.id, { serial: 857, at: now - 8 }); put('h3', S.id, { at: now - 7 }); await load(); deal();
      const rows = await drawn();
      assert.deepEqual(rows.map((g) => [g.row, g.n, g.tag]), [['h1', 2, ''], ['h2', 1, 'sound, mint #857']], 'the sealed one is its own row, the two alike are one');
      assert.equal(rows[0].w, rows[1].w, 'though they fetch the same');
      me.trading = true;
      await gate.handleTrade(z, me, { action: 'offer', row: S.id, w: rows[0].w, src: '' }); assert.equal(me.buying.escrow.length, 0, 'the make alone is not enough while copies differ');
      await gate.handleTrade(z, me, { action: 'offer', row: S.id, w: rows[1].w, src: '', copy: 'h2' }); assert.deepEqual(me.buying.escrow.map((e) => e.row), ['h2'], 'the copy pressed');
      await gate.handleTrade(z, me, { action: 'offer', row: S.id, w: rows[1].w, src: '', copy: 'h2' }); assert.equal(me.buying.escrow.length, 1, 'pressed twice, its twins stay home');
      await gate.handleTrade(z, me, { action: 'offer', row: S.id, w: rows[0].w, src: '', copy: 'h1' });
      assert.deepEqual((await drawn()).map((g) => [g.row, g.n]), [['h1', 1]], 'the row keeps its place while one of two is down');
      await gate.handleTrade(z, me, { action: 'offer', row: S.id, w: rows[0].w, src: '', copy: 'h1' }); assert.deepEqual(me.buying.escrow.map((e) => e.row), ['h2', 'h1', 'h3'], 'and gives the next alike');
      me.trading = false;
      // typed
      deal(); assert.match(await run(gate.cmdOffer, sName), /^Which one\?|\nWhich one\?/, 'typed, it asks'); assert.equal(me.buying.escrow.length, 0);
      assert.match(await run(gate.cmdOffer, ''), /\[sound, mint #857\]/, 'the typed list tells them apart too');
      await run(gate.cmdOffer, sName + ' 857'); assert.deepEqual(me.buying.escrow.map((e) => e.row), ['h2'], 'by its number');
      await run(gate.cmdOffer, sName); assert.deepEqual(me.buying.escrow.map((e) => e.row), ['h2', 'h1'], 'two alike need no asking');
      const tail = [...world.itemTemplates.values()].find((t) => !t.slot && !t.edible && t.barter > 0 && t.barter <= 0.34 && z.stackable(t.id, null));
      if (tail) { await wipe(); for (let i = 0; i < 12; i++) put('t' + i, tail.id, { at: now - i }); await load(); deal(); await run(gate.cmdOffer, bare(tail.name)); assert.equal(me.buying.escrow.length, gate.bundleSize(tail), 'a stack still goes by the fistful'); }
      me.buying = undefined;
    }
    // FRESH AND ROTTEN ARE TWO THINGS, and what keeps is one
    {
      const meat = [...world.itemTemplates.values()].find((t) => t.edible && !FOOD_KEEPS.has(t.id) && z.stackable(t.id, null)), keeps = world.itemTemplates.get('hardtack');
      const old = now - 400 * 86400;
      await wipe(); put('m1', meat.id, { at: now }); put('m2', meat.id, { at: old }); put('m3', meat.id, { at: now - 1 }); put('k1', keeps.id, { at: now }); put('k2', keeps.id, { at: old }); await load();
      const asked = await fire('pack ' + bare(meat.name)); assert.match(asked, /Which one\?/, asked); assert.match(asked, /rotten/); assert.match(asked, /\(x2\)/);
      assert.doesNotMatch(await fire('pack ' + bare(keeps.name)), /Which one/, 'what keeps is one stack');
      const lines = verbs.keepingLines(z, me.items, 'x', me, 'pack').filter((l) => l.includes(meat.name)); assert.equal(lines.length, 2, 'two lines on the typed list'); assert.ok(lines.some((l) => /rotten/.test(l)));
    }
    // LOOKING TOWARD A WAY OUT, UNDER A ROOF
    {
      await wipe(); z.inGatehouse.delete(me.pubkey); me.away = false;
      const lit = z.litFor; z.litFor = () => true; const sides = ['north', 'south', 'east', 'west'];
      const under = [...world.rooms.values()].filter((r) => !OUTDOOR_ROOMS.has(r.id) && !world.entryRooms.has(r.id));
      const ex = (r) => world.exits.get(r.id) ?? [], sure = (r, e) => sides.includes(e.dir) && !e.key_item && !e.crawl;
      const hall = under.find((r) => ex(r).some((e) => sure(r, e)) && sides.some((d) => !ex(r).some((e) => e.dir === d)) && !(world.beastPaths?.get(r.id)?.length));
      const way = ex(hall).find((e) => sure(hall, e)), blank = sides.find((d) => !ex(hall).some((e) => e.dir === d)); me.roomId = hall.id;
      const open = await out(way.dir);
      assert.match(open, /There is a way out \w+, and it is open/); assert.ok(!open.includes(world.rooms.get(way.to_room).name), 'it never says what is past it');
      assert.match(await out(blank), /looking at a wall/, 'bare wall is still wall'); assert.match(await out('northwest'), /looking at a wall/);
      const had = way.key_item; way.key_item = 'some-key'; assert.match(await out(way.dir), /black iron door bars the way/); z.openDoors.add(`${hall.id}:${way.dir}`); assert.match(await out(way.dir), /stands open/); z.openDoors.delete(`${hall.id}:${way.dir}`); way.key_item = had;
      z.litFor = () => false; assert.doesNotMatch(await out(way.dir), /way out|door|wall/, 'the dark shows none of it'); z.litFor = lit;
      me.roomId = 'the-deer-lawn'; assert.doesNotMatch(await out('north'), /There is a way out/, 'out of doors it is still a bearing'); me.roomId = hall.id;
      // a shield is in the hand out here as by the fire
      const sh = [...world.itemTemplates.values()].find((t) => t.slot === 'shield'); put('sh', sh.id, { equipped: true }); await load();
      assert.match(await out('equipped ' + bare(sh.name)), /It's in your hand/); await wipe();
      me.roomId = [...world.rooms.keys()].find((r) => !world.entryRooms.has(r) && !world.safeRooms.has(r));
    }

    // 10. THE TABLE BETWEEN TWO PLAYERS: the copy pressed is the copy that crosses
    const ally = mk('stranger', 'Ally', me.roomId); z.sessions.set('stranger', ally); ally.hp = 100;
    const seen = { me: [], ally: [] };
    me.ws.send = (m) => { const f = JSON.parse(m); if (f.t === 'swap' && f.open) seen.me.push(f); told.push(f.text ?? ''); }; ally.ws.send = (m) => { const f = JSON.parse(m); if (f.t === 'swap' && f.open) seen.ally.push(f); };
    await wipe(); put('b1', B, { at: now - 9 }); put('b2', B, { cond: battered }); put('f1', F); put('f2', F); await load();
    const table = { id: 'd1', aPk: me.pubkey, bPk: 'stranger', accepted: true, roomId: me.roomId, gatehouse: false, offerA: [], offerB: [], confirmA: false, confirmB: false };
    z.deals.set('d1', table); me.dealId = ally.dealId = 'd1';
    await trade.sendDeal(z, me, table);
    assert.deepEqual(seen.me.at(-1).pack.filter((g) => g.itemId === B).map((g) => [g.row, g.tag, g.n]), [['b1', 'sound', 1], ['b2', 'battered', 1]], 'copies that differ are their own rows');
    const act = (s, action, row = '', pool = '') => trade.handleSwap(z, s, { action, row, pool });
    await act(me, 'offer', B); assert.equal(table.offerA.length, 0, 'the make alone is not enough while copies differ');
    await act(me, 'offer', 'b2'); assert.equal(table.offerA[0].rowId, 'b2'); assert.equal(seen.ally.at(-1).theirOffer[0].tag, 'battered', 'the other side sees which');
    await act(me, 'offer', 'b2'); assert.equal(table.offerA.length, 1, 'pressed twice, its twin stays home');
    await act(me, 'offer', 'f1'); await act(me, 'offer', 'f1'); assert.deepEqual(table.offerA.map((o) => o.rowId), ['b2', 'f1', 'f2'], 'a stack gives the next');
    await act(me, 'unoffer', 'f2'); assert.deepEqual(table.offerA.map((o) => o.rowId), ['b2', 'f1'], 'that one comes back');
    await act(me, 'offer', 'theirs-not-mine'); assert.equal(table.offerA.length, 2, 'no row but your own');
    // it changed after it was laid down: nobody has shaken on that
    me.items.find((c) => c.rowId === 'b2').condition = 3;
    await act(me, 'confirm'); await act(ally, 'confirm');
    assert.ok(!table.confirmA && !table.confirmB && me.items.some((c) => c.rowId === 'b2'), 'the deal waits'); assert.match(seen.ally.at(-1).note, /changed/); assert.notEqual(seen.ally.at(-1).theirOffer[0].tag, 'battered', 'and shows it as it is');
    await act(me, 'confirm'); await act(ally, 'confirm');
    assert.equal(db.prepare("SELECT pubkey FROM player_items WHERE id = 'b2'").get().pubkey, 'stranger', 'the copy offered crossed');
    assert.equal(db.prepare("SELECT pubkey FROM player_items WHERE id = 'b1'").get().pubkey, me.pubkey, 'its twin did not');
    z.sessions.delete('stranger'); z.deals.delete('d1'); me.dealId = undefined;

    await wipe(); z.inGatehouse.delete(me.pubkey); me.roomId = was.room; me.items = was.items; me.ws.send = was.send;
  }

  // 6. LOOK UP, LOOK DOWN
  assert.deepEqual(parse('look up'), { verb: 'look', arg: 'sky' });
  assert.deepEqual(parse('look down'), { verb: 'look', arg: 'ground' });
  assert.equal(parse('go up').arg, 'up', 'going up is still going up');

  // 7. THE DARK AT NOON (2026-12-24): rain at an eclipse was drawn as rain at midday, and
  // the words gave the cave's dark - walls and dripping water - on open ground
  {
    const real = Date.now, cycle = 4 * 3_600_000, era = Math.ceil(real() / (43 * cycle)) * 43 * cycle, at = (min) => () => era + cycle / 4 + min * 60_000;
    const was = z.litFor, ev = new Map(z.events); delete z.litFor;
    const here = 'the-samphire-island'; me.roomId = here; z.inDen.delete('looker');
    const wet = (on) => on ? z.events.set('rain', { phase: 'active', until: Number.MAX_SAFE_INTEGER, bands: [world.rooms.get(here).region] }) : z.events.delete('rain');
    const picture = () => { let f; const send = me.ws.send; me.ws.send = (m) => { const j = JSON.parse(m); if ('nt' in j) f = j; }; z.sendStatus(me); me.ws.send = send; return f; };
    try {
      for (const id of ['rain', 'fog', 'snow', 'cold', 'wind']) z.events.delete(id);
      Date.now = at(0); wet(true);
      assert.ok(z.isDark(here), 'an eclipse is dark, rain or no rain');
      let said = room(me);
      assert.match(said, /^It is pitch black, and you can see nothing under open sky/); assert.match(said, /Rain hisses down/);
      { const lines = said.split('\n'), sun = lines.findIndex((l) => /The sun has gone out/.test(l)), rain = lines.findIndex((l) => /Rain hisses/.test(l)); assert.ok(sun === 1 && rain === sun + 1); assert.equal(lines[sun][0], lines[rain][0], 'the eclipse is told in the story look, as the rain is'); }
      assert.doesNotMatch(said, /no walls|drip of water|black disc|ring of (fire|light)|stars/, 'no cave, and nothing seen through the cloud');
      let f = picture(); assert.equal(f.sky, 'rain'); assert.equal(f.nt, 1, 'the rain is drawn in the dark');
      for (const w of ['sun', 'moon', 'stars']) assert.match(await look(me, w), /Nothing shows through the weather/, w);
      assert.match(await look(me, 'sky'), /as dark as night[^]*the rain comes down/);
      const mate = mk('mate', 'Mate', here); z.sessions.set('mate', mate); z.roomHasBearer = () => true;
      assert.equal(z.nightLitPicture(me), true, 'another hand holding a flame lights the picture as it lights the words'); delete z.roomHasBearer; z.sessions.delete('mate');
      wet(false); said = room(me); assert.match(said, /you can see nothing of the ground/); assert.match(said, /black disc|ring/, 'clear, the black sun is up there'); assert.equal(picture().sky, 'eclipse');
      // the watchers' copy goes out too, and each hears the sky over their own head, roof or no roof
      const relayed = [], roofed = [...world.rooms.values()].find((r) => r.region === world.rooms.get(here).region && !OUTDOOR_ROOMS.has(r.id)).id;
      z.relayFeed = (_tag, t) => relayed.push(t); z.creatures = new Map(); z.events.delete('eclipse'); wet(true);
      const tell = () => { told.length = 0; z.events.delete('eclipse'); events.tickEclipse(z, Date.now()); return told.join(''); };
      assert.match(tell(), /the rain comes down out of the black/); assert.match(relayed[0], /black disc|sun hangs up there black/);
      me.roomId = roofed; assert.match(tell(), /the rain comes down out of the black/, 'no black sun through a roof with the rain on it');
      wet(false); assert.match(tell(), /black disc|hangs up there black/); delete z.relayFeed; me.roomId = here;
      // nothing is read or seen in it: not a tide mark, not the far country; and the day's birds stop
      me.roomId = [...SEA_INSTRUMENTS].find((r) => OUTDOOR_ROOMS.has(r));
      assert.doesNotMatch(room(me), /mark reads|not old weed/); assert.match(room(me), /black disc|ring/);
      me.roomId = here; assert.equal(sound.soundscapeFor(z, me).hour, 'night');
      const high = [...VANTAGE_ROOMS].find((r) => OUTDOOR_ROOMS.has(r)); me.roomId = high;
      told.length = 0; verbs.cmdScan(z, me, ''); assert.match(told.join(''), /black on black in the middle of the day/);
      z.litFor = () => true; assert.match(await look(me, 'north'), /black on black in the middle of the day/); delete z.litFor;
      // the gates' lanterns burn, in the words as in the picture
      for (const g of ['gate', 'unthank-gatehouse']) { assert.equal(z.isDark(g), false, g); me.roomId = g; assert.doesNotMatch(room(me), /pitch black/i); assert.match(room(me), /black disc|ring/); }
      // under a roof the words go dark with the picture, by eclipse and by night, and not by day (2026-12-24)
      const house = (r) => { me.roomId = r; return room(me); }, dark = /it is dark in here too\./;
      assert.match(house('the-boat-keepers-house'), /The sun has gone out, and it is dark in here too\./);
      assert.match(house('the-alehouse'), /there is only the fire and a torch to see by in here\./);
      for (const r of ['the-low-stope', 'the-drip-line', here]) assert.doesNotMatch(house(r), dark, r);
      z.carriesLight = () => true; assert.match(house('the-boat-keepers-house'), /The sun has gone out, and past the light it is dark in here too\./); delete z.carriesLight;
      z.dens.set('looker', myDen); z.inDen.set('looker', 'looker'); me.roomId = myDen.roomId; said = room(me);
      assert.match(said, /Four walls of split timber/, 'your own house is still there in an eclipse'); assert.match(said, dark); z.inDen.delete('looker'); z.dens.delete('looker');
      Date.now = at(120); assert.match(house('the-boat-keepers-house'), /It is night outside, and it is dark in here too\./);
      Date.now = at(-40); assert.doesNotMatch(house('the-boat-keepers-house'), dark);
      me.roomId = here;
      Date.now = at(-40); wet(true); assert.ok(!z.isDark(here)); f = picture(); assert.deepEqual([f.sky, f.nt], ['rain', 0], 'an ordinary wet noon is a wet noon');
    } finally { Date.now = real; z.events = ev; z.litFor = was; me.roomId = 'gate'; }
  }

  console.log('PASS: one rule for who is seen; a den is its house; no water made up; a body and a parcel the room names answer; look up and down; a fed hunter stops at its kill; a full room takes no more, by path too; the forge says what a piece is; a look says where the thing is; more than one is asked about, and a row is only ever itself; drop, salvage and forge ask before they act, a throw spares the hand, and a deal moves the copy pressed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
