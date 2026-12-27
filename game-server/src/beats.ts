// SMALL THINGS THE ANIMALS DO (2026-12-03, from the creature behavior audit).
// Each beat is one small action a wanderer can catch and understand, and its
// outcome belongs to the animal. The rule every beat here keeps: the actor, the
// condition and the place are all real before a word is said; a beat has its own
// cooldown, never a free roll every tick; a beat that changes the world (a trace,
// a walk) happens whether anyone watches, and a beat that is only a pose is only
// played to someone there to see it. No beat makes an item, a buff or a route.
//
// State here is the zone's memory only (WeakMaps): a deploy forgets a cooldown or
// a remembered kill, which costs nothing but a beat played again a little early.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { chance, pick } from "./rng";
import * as events from "./events";
import { isDusk, isDawn } from "./zone-util";
import * as campfire from "./campfire";
import { HUNGRY_AT, SHELTER_ROOMS, INDOOR_ROOMS, CORPSE_TRACES, SEA_ROOMS, BONE_DROP_ODDS, BONE_DROP_LINES, BONE_DROP_SOUND, FISHING_ROOMS, MILKER_GOATS, PREYS_ON } from "./zone-data";
import * as caveShift from "./cave-shift";
import { remembers, playerPresent, eatingNow } from "./ai";

const MIN = 60_000, HOUR = 60 * MIN;

// The sky, asked through one object so the checks can set the weather.
export const wx = {
  raining: (z: ZoneDO, roomId: string) => events.raining(z, roomId),
  wetSky: (z: ZoneDO, roomId: string) => events.wetSky(z, roomId),
  sunOut: (z: ZoneDO, roomId: string, now: number) => events.sunOut(z, roomId, now),
  dusk: (now: number) => isDusk(now),
  seaLevel: (z: ZoneDO) => events.seaLevel(z),
  water: (z: ZoneDO, roomId: string) => events.roomWater(z, roomId),
  poolWater: (z: ZoneDO, roomId: string) => caveShift.waterIn(z, roomId),
  under: (z: ZoneDO, roomId: string) => events.seaUnder(z, roomId),
  snow: (z: ZoneDO, roomId: string) => events.snowed(z, roomId),
  dawn: (now: number) => isDawn(now),
  fire: (z: ZoneDO, roomId: string, now: number) => campfire.burning(z, roomId, now),
};

// ---- shared ------------------------------------------------------------------
const cool = new WeakMap<ZoneDO, Map<string, number>>();
function ready(z: ZoneDO, key: string, now: number): boolean {
  return (cool.get(z)?.get(key) ?? 0) <= now;
}
function rest(z: ZoneDO, key: string, until: number): void {
  let m = cool.get(z);
  if (!m) { m = new Map(); cool.set(z, m); }
  m.set(key, until);
}

/** Awake, unhurt enough to stand, in no fight and in nobody's grip. */
export function idle(c: Creature): boolean {
  return c.hp > 0 && !c.target && !c.asleep && !c.heldBy && !c.holding;
}

// Traces a beat leaves: words on the room for a while, then gone.
type Mark = { text: string; until: number; by: string };
const marks = new WeakMap<ZoneDO, Map<string, Mark[]>>();
function leave(z: ZoneDO, roomId: string, by: string, text: string, until: number): void {
  let m = marks.get(z);
  if (!m) { m = new Map(); marks.set(z, m); }
  const list = (m.get(roomId) ?? []).filter((x) => x.by !== by);
  list.push({ text, until, by });
  m.set(roomId, list);
  z.refreshRoomCtx(roomId);
}
export function lookLines(z: ZoneDO, roomId: string, now = Date.now()): string[] {
  const m = marks.get(z);
  const list = m?.get(roomId);
  if (!list) return [];
  const live = list.filter((x) => x.until > now);
  if (live.length !== list.length) { if (live.length) m!.set(roomId, live); else m!.delete(roomId); }
  return live.map((x) => x.text);
}

const nameOf = (z: ZoneDO, c: Creature) => z.world!.mobTemplates.get(c.templateId)?.name ?? "something";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const roofed = (id: string) => SHELTER_ROOMS.has(id) || INDOOR_ROOMS.has(id);
/** A wanderer standing quiet: here, reachable, and in no fight. */
const still = (z: ZoneDO, s: Session, roomId: string) => s.roomId === roomId && z.reachable(s) && !s.target && !s.pvpTarget && s.hp > 0;
/** The legal doors out of a room for a creature to walk (no locked way, no crawl). */
function waysOut(z: ZoneDO, roomId: string) {
  return (z.world!.exits.get(roomId) ?? []).filter((e) => (!e.key_item || z.openDoors.has(`${roomId}:${e.dir}`)) && !(e as { crawl?: boolean }).crawl);
}

// ---- THE MASTERLESS DOG: in out of the rain -------------------------------------
// Hard rain on the road, a roof next door with a wanderer standing quiet under it,
// and a dog that is fed and alone and holds nothing against them: it comes in, shakes,
// and lies down a pace off looking out. Once a rain. No taming; it is not following
// anyone, and a pack is never talked out of being a pack.
export const DOG = "masterless-dog";
const DOG_REGIONS = new Set(["road", "den"]);
const DOG_STAY_MS = 12 * MIN;
const DOG_AGAIN_MS = 3 * HOUR;
const dogBound = new WeakMap<Creature, string>(); // the roof it set out for
function dogBeat(z: ZoneDO, c: Creature, now: number): void {
  if (c.hunger >= HUNGRY_AT || !ready(z, "dog:" + c.id, now)) return;
  const packHere = z.creaturesInRoom(c.roomId).some((o) => o.id !== c.id && o.roomId === c.roomId && (o.templateId === DOG || o.templateId === "lead-dog") && !o.asleep);
  if (packHere) return;
  const bound = dogBound.get(c);
  if (bound && c.roomId === bound) {
    dogBound.delete(c);
    const s = [...z.sessions.values()].find((x) => still(z, x, c.roomId) && !remembers(z, c, x.pubkey, now));
    if (!s || !wx.wetSky(z, c.roomId)) return;
    rest(z, "dog:" + c.id, now + DOG_AGAIN_MS);
    c.nextWanderAt = Math.max(c.nextWanderAt, now + DOG_STAY_MS);
    z.roomFeed(c.roomId, `${cap(nameOf(z, c))} comes in out of the rain, shakes itself hard, and lies down a pace from ${s.name} with its chin on its paws, looking out at the road.`, undefined, false);
    return;
  }
  if (!wx.raining(z, c.roomId)) return;
  for (const e of waysOut(z, c.roomId)) {
    if (!roofed(e.to_room) || !DOG_REGIONS.has(z.regionOf(e.to_room))) continue;
    const s = [...z.sessions.values()].find((x) => still(z, x, e.to_room) && !remembers(z, c, x.pubkey, now));
    if (!s) continue;
    dogBound.set(c, e.to_room);
    c.curious = e.to_room; // the ordinary walk: one door, the legal way
    return;
  }
}

// ---- THE STONE ADDER: a skin left on the warm rock ------------------------------
// On a stone in the sun an adder now and then sheds, and the skin stays on the rock
// a while after it has gone. The skin is a trace on the room, not a thing to carry.
const ADDERS = new Set(["stone-adder", "the-gravid-adder"]);
const SHED_ODDS = 1 / 400;          // per beat in the sun: a few times a game day across the mountain
const SHED_AGAIN_MS = 24 * HOUR;
const SKIN_MS = 3 * HOUR;
function adderBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.sunOut(z, c.roomId, now) || !ready(z, "shed:" + c.id, now) || !chance(SHED_ODDS)) return;
  rest(z, "shed:" + c.id, now + SHED_AGAIN_MS);
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} rubs its jaw along the warm stone until the old skin splits at the lip, and then crawls forward out of it, new and bright.`, undefined, false);
  leave(z, c.roomId, "skin", "A pale skin lies on the warm stone, shed whole and inside-out, dry as paper, in the long shape of an adder.", now + SKIN_MS);
}

// ---- THE BITTERN: one boom after the tune ---------------------------------------
// At dusk, a bittern awake in the reeds where a harmonica has just played, or in the
// room next to it, booms once into the quiet after. It does not copy the tune. One
// answer a room an hour.
export const BITTERN = "bittern";
const BOOM_AFTER_MS = 6_000;
const BOOM_LATE_MS = 60_000; // an answer not given within a minute is not given (2026-12-06)
const BOOM_AGAIN_MS = HOUR;
type Boom = { at: number; room: string; tune: string };
const booms = new WeakMap<ZoneDO, Map<string, Boom>>(); // bittern id -> its answer, owed
// Unvisited rooms and creatures that never act again cannot clear these on read.
export function pruneExpired(z: ZoneDO, now: number): void {
  const timers = cool.get(z);
  if (timers) for (const [key, until] of timers) if (until <= now) timers.delete(key);
  const rooms = marks.get(z);
  if (rooms) for (const [room, list] of rooms) {
    if (!list.some(m => m.until <= now)) continue;
    const live = list.filter(m => m.until > now);
    if (live.length) rooms.set(room, live);
    else rooms.delete(room);
  }
  const pending = booms.get(z);
  if (pending) for (const [id, answer] of pending) {
    if (now - answer.at > BOOM_LATE_MS || !z.creatures.has(id)) pending.delete(id);
  }
}

// Heard where sound carries: the same room, or next door through a way that is not
// a shut keyed door (roomSound's own rule).
function hears(z: ZoneDO, listener: string, source: string): boolean {
  if (listener === source) return true;
  return (z.world!.exits.get(listener) ?? []).some((e) => e.to_room === source && (!e.key_item || z.openDoors.has(`${listener}:${e.dir}`)));
}
export function tuneHeard(z: ZoneDO, roomId: string, now: number): void {
  if (!wx.dusk(now) || !z.world) return;
  const b = [...z.creatures.values()].find((c) => c.templateId === BITTERN && hears(z, c.roomId, roomId) && idle(c) && ready(z, "boom:" + c.roomId, now));
  if (!b) return;
  rest(z, "boom:" + b.roomId, now + BOOM_AGAIN_MS);
  let m = booms.get(z);
  if (!m) { m = new Map(); booms.set(z, m); }
  m.set(b.id, { at: now + BOOM_AFTER_MS, room: b.roomId, tune: roomId });
}
function bitternBeat(z: ZoneDO, c: Creature, now: number): void {
  const owed = booms.get(z)?.get(c.id);
  if (!owed || owed.at > now) return;
  booms.get(z)!.delete(c.id);
  // AN ANSWER IS NOW OR NEVER (2026-12-06): one owed and not given could come an hour
  // late from another room. Still dusk, still where it heard it, still in earshot.
  if (now - owed.at > BOOM_LATE_MS || !wx.dusk(now) || c.roomId !== owed.room || !hears(z, c.roomId, owed.tune)) return;
  z.roomFeed(c.roomId, "In the quiet the tune leaves, something in the reeds booms once: low and hollow, like breath blown across the mouth of a jar.", undefined, false);
  z.roomSound(c.roomId, "A deep, hollow boom comes {dir}, out of the reeds, once.", undefined, undefined, false, { mob: c.templateId, act: "call" });
}

// ---- THE HEDGEHOG: froth in its spines -----------------------------------------
// An idle hedgehog finds food lying on the floor, noses it, and twists round to work
// froth into its own spines. Nothing is eaten or moved; a hunter coming in shuts it
// up as it always has (the hush). Only played to someone watching.
const HEDGEHOG = "hedgehog";
const ANOINT_ODDS = 1 / 40;
const ANOINT_AGAIN_MS = 6 * HOUR;
function hedgehogBeat(z: ZoneDO, c: Creature, now: number): void {
  if ((c.hushedAt && now - c.hushedAt < 5 * MIN) || !playerPresent(z, c.roomId) || !ready(z, "anoint:" + c.id, now)) return;
  const world = z.world!;
  const scrap = (z.ground.get(c.roomId) ?? []).find((id) => world.itemTemplates.get(id)?.lure);
  if (!scrap || !chance(ANOINT_ODDS)) return;
  rest(z, "anoint:" + c.id, now + ANOINT_AGAIN_MS);
  const what = world.itemTemplates.get(scrap)?.name ?? "something";
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} finds ${what}, noses at it a long time, and then twists itself round and works a white froth from its mouth into its own spines, over and over.`, undefined, false);
}

// ---- THE SCARP RAVEN: back to where the kill was --------------------------------
// A raven that has fed on a body remembers the room. Some hours later, if it is within
// a few rooms of it, it walks back once by the ordinary road; finding the place bare,
// it walks a circle and goes. It never finds anything new.
// THE MEAL IS THE REAL ONE (2026-12-06): it was guessed from hunger falling beside a
// body, so a meal taken before its first beat was never known, and it only turned back
// from next door. The carrion meal the scavenger code books is read now, and the walk
// home is walkingTo, which closes any distance a room a step.
export const RAVENS = new Set(["scarp-raven", "the-old-raven"]);
const RETURN_AFTER_MS = 3 * HOUR;
const FORGET_MS = 12 * HOUR;
const RETURN_RANGE = 6; // rooms: further off than this, it has forgotten the place
type Kill = { room: string; at: number; meal: number; going?: boolean };
const kills = new WeakMap<Creature, Kill>();
function ravenBeat(z: ZoneDO, c: Creature, now: number): void {
  let k = kills.get(c);
  if (c.eatingOn === "carrion" && c.eatingIn && c.eatingUntil && c.eatingUntil !== k?.meal) {
    kills.set(c, { room: c.eatingIn, at: now, meal: c.eatingUntil });
    return;
  }
  if (!k?.room) return;
  if (now - k.at > FORGET_MS) { k.room = ""; return; }
  if (now - k.at < RETURN_AFTER_MS) return;
  if (c.roomId === k.room) {
    const room = k.room;
    k.room = "";
    if (!k.going) return; // never left: nothing to come back to
    if (c.walkingTo === room) c.walkingTo = undefined;
    const body = (z.traces.get(room) ?? []).some((t) => CORPSE_TRACES.has(t.kind) && now - t.at < 2 * HOUR);
    if (body) return; // something died here since: that is a meal, not a memory
    z.roomFeed(c.roomId, `${cap(nameOf(z, c))} drops onto the place where the kill lay, walks a slow circle round bare ground, looks, and goes up again.`, undefined, false);
    return;
  }
  k.going = true;
  if (c.walkingTo) return; // already on its way (here or on some other road)
  const d = z.roomDist(c.roomId, k.room);
  if (d <= RETURN_RANGE) c.walkingTo = k.room;
  else k.room = ""; // flown too far: the place is gone from it
}

// ---- THE MOLE HOUNDS: both stop at the drip ---------------------------------------
// Where water drips or stands, two hounds awake together stop at the same sound: one
// turns its head, then the other. One hound alone stops by itself, said as one. A pose
// for whoever is there to see it; nothing moves because of it.
const HOUNDS = new Set(["mole-hound", "the-lead-hound"]);
const LISTEN_ODDS = 1 / 60;
const LISTEN_AGAIN_MS = 45 * MIN;
function houndBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.water(z, c.roomId) || !playerPresent(z, c.roomId) || !ready(z, "listen:" + c.roomId, now) || !chance(LISTEN_ODDS)) return;
  rest(z, "listen:" + c.roomId, now + LISTEN_AGAIN_MS);
  const other = z.creaturesInRoom(c.roomId).find((o) => o.id !== c.id && HOUNDS.has(o.templateId) && idle(o));
  z.roomFeed(c.roomId, other
    ? `${cap(nameOf(z, c))} stops dead, head cocked at the drip of the water, ears forward. A breath later ${nameOf(z, other)} stops too and turns its head the same way. They hold it, and then go on.`
    : `${cap(nameOf(z, c))} stops dead, head cocked at the drip of the water, listening, and then goes on.`, undefined, false);
}

// ---- THE TIDE WARDEN: the water's height on the stone ---------------------------
// When the sea at the Crossing actually rises or falls, a warden standing by the water
// cuts a notch in the stone at the height it stood. The notch is what was, never what
// will be, and it weathers off in a while.
const WARDEN = "the-tide-warden";
const NOTCH_MS = 2 * HOUR;
const seaSeen = new WeakMap<ZoneDO, number>();
const HEIGHT = ["below the lowest mark", "at the ankle", "at the knee", "at the waist", "at a man's chest", "over a man's head"];
function wardenBeat(z: ZoneDO, c: Creature, now: number): void {
  const level = wx.seaLevel(z);
  const before = seaSeen.get(z);
  if (before === undefined) { seaSeen.set(z, level); return; }
  if (before === level) return;
  seaSeen.set(z, level);
  if (!SEA_ROOMS.has(c.roomId) && !(z.world!.exits.get(c.roomId) ?? []).some((e) => SEA_ROOMS.has(e.to_room))) return;
  const h = HEIGHT[Math.max(0, Math.min(HEIGHT.length - 1, level))];
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} sets its stick against the stone where the water ${level > before ? "has come up to" : "has fallen back to"}, and cuts a notch there with a knife, slow and careful.`, undefined, false);
  leave(z, c.roomId, "notch", `A fresh notch is cut in the stone here, ${h}: where the water stood when it was made.`, now + NOTCH_MS);
}

// ---- THE PALE SALAMANDER: up onto the lip -----------------------------------------
// When the water in its own pool rises it climbs onto a drowned lip of stone and folds
// its gills flat; when the water goes down again it slides back. The rise is the cave's
// real water. A pose, so only for someone there to see it.
const SALAMANDERS = new Set(["pale-salamander", "the-old-white"]);
// THE WATER OF ITS OWN ROOM (2026-12-06): walking from a dry room into a flooded one
// read as the flood rising. A level seen in another room is no "before".
const poolSeen = new WeakMap<Creature, { room: string; level: number }>();
function salamanderBeat(z: ZoneDO, c: Creature): void {
  const level = wx.poolWater(z, c.roomId);
  const seen = poolSeen.get(c);
  poolSeen.set(c, { room: c.roomId, level });
  const before = seen?.room === c.roomId ? seen.level : undefined;
  if (before === undefined || before === level || !playerPresent(z, c.roomId)) return;
  if (level > before) z.roomFeed(c.roomId, `As the water comes up, ${nameOf(z, c)} climbs onto a lip of drowned stone and folds its gills flat against its neck, and waits.`, undefined, false);
  else if (level === 0) z.roomFeed(c.roomId, `With the water gone down, ${nameOf(z, c)} slides off its lip of stone and its gills open out again, pink and feathery.`, undefined, false);
}

// ---- THE POLECAT: gone through the crawl -------------------------------------------
// Startled by a wanderer walking in, a polecat beside a grubbets' crawl goes into it,
// along a way it really fits and that really goes somewhere. With no such way, it backs
// into the corner and chatters instead.
const POLECATS = new Set(["polecat", "the-black-polecat"]);
const BOLT_AGAIN_MS = 20 * MIN;
const bolting = new WeakMap<Creature, string>();
function polecatBeat(z: ZoneDO, c: Creature, now: number): void {
  const going = bolting.get(c);
  if (going) {
    bolting.delete(c);
    if (c.roomId === going) z.roomFeed(c.roomId, `${cap(nameOf(z, c))} comes out of the crawl low and fast, and is still.`, undefined, false);
    return;
  }
  if (!playerPresent(z, c.roomId) || !ready(z, "bolt:" + c.id, now)) return;
  const arrived = [...z.sessions.values()].some((s) => s.roomId === c.roomId && z.reachable(s) && s.movedAt !== undefined && now - s.movedAt < 15_000);
  if (!arrived) return;
  rest(z, "bolt:" + c.id, now + BOLT_AGAIN_MS);
  const crawl = waysOutCrawls(z, c.roomId).find((e) => !caveShift.floodShut(z, e.to_room));
  if (!crawl) {
    z.roomFeed(c.roomId, `${cap(nameOf(z, c))} whips round at you, backs into the angle of the wall, and chatters.`, undefined, false);
    return;
  }
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} flattens itself at the sight of you and pours into the crawl ${crawl.dir}, and is gone.`, undefined, false);
  bolting.set(c, crawl.to_room);
  c.curious = crawl.to_room;
  c.nextWanderAt = now; // the ordinary walk, at once
}
function waysOutCrawls(z: ZoneDO, roomId: string) {
  return (z.world!.exits.get(roomId) ?? []).filter((e) => (e as { crawl?: boolean }).crawl);
}

// ---- THE BONE-BREAKER: a real bone on the rock ------------------------------------
// The lammergeier drops bones to crack them, and the bones it drops are the bones that
// are there: a body lying in its room. It carries one up and lets it fall, the knock is
// heard round about, and the splinters stay on the rock a while. Nothing is made.
const BONE_BREAKERS = new Set(["bone-breaker", "the-bone-dropper"]);
const SPLINTERS_MS = 2 * HOUR;
function boneBeat(z: ZoneDO, c: Creature, now: number): void {
  const bones = (z.traces.get(c.roomId) ?? []).some((t) => t.kind === "remains");
  if (!bones || !chance(BONE_DROP_ODDS)) return;
  z.roomFeed(c.roomId, pick(BONE_DROP_LINES), undefined, false, "amb");
  z.roomSound(c.roomId, BONE_DROP_SOUND, undefined, undefined, false, { act: "impact" });
  leave(z, c.roomId, "splinters", "Splinters of bone lie scattered over the flat rock here, cracked open, and the marrow gone out of them.", now + SPLINTERS_MS);
}

// ---- THE CROSSING'S WATER, as each creature last saw it ---------------------------
// A beat on the sea fires on a real change: the level this creature saw last beat
// against the level now. The first look only learns it.
const seaBy = new WeakMap<Creature, number>();
function seaMoved(z: ZoneDO, c: Creature): [number, number] | null {
  const level = wx.seaLevel(z), before = seaBy.get(c);
  seaBy.set(c, level);
  return before === undefined || before === level ? null : [before, level];
}
const nearSea = (z: ZoneDO, roomId: string) => SEA_ROOMS.has(roomId) || (z.world!.exits.get(roomId) ?? []).some((e) => SEA_ROOMS.has(e.to_room));

// THE DEVIL CRAB: a resident (never one on the march) backs into a crack of its pool
// when the sea comes over it.
function devilCrabBeat(z: ZoneDO, c: Creature): void {
  const moved = seaMoved(z, c);
  if (!moved || events.crabMarching(z, c) || c.marching || moved[1] <= moved[0] || !wx.under(z, c.roomId) || !playerPresent(z, c.roomId)) return;
  z.roomFeed(c.roomId, `As the sea comes in over the pool, ${nameOf(z, c)} backs into a crack of the rock and folds its claws in front of it, and only the eyes stay out.`, undefined, false);
}

// THE FEN VIPER: water over its plank, and a dry room one step off: it goes there.
// With no dry way, it stays where it is; a wanderer's way is never shut by it.
function viperBeat(z: ZoneDO, c: Creature, now: number): void {
  const moved = seaMoved(z, c);
  if (!moved || moved[1] <= moved[0] || !wx.under(z, c.roomId)) return;
  const dry = waysOut(z, c.roomId).find((e) => !wx.under(z, e.to_room));
  if (!dry) return;
  z.roomFeed(c.roomId, `The water comes up over the plank, and ${nameOf(z, c)} pours itself off it ${dry.dir}, onto the dry.`, undefined, false);
  c.curious = dry.to_room;
  c.nextWanderAt = now;
}

// THE MARSH HOUND: on a falling sea, a fresh trail running down to the water: it casts
// along it, finds it ends at the water, and gives it up. It learns nobody's way.
function marshHoundBeat(z: ZoneDO, c: Creature, now: number): void {
  const moved = seaMoved(z, c);
  if (!moved || moved[1] >= moved[0] || !nearSea(z, c.roomId) || !playerPresent(z, c.roomId)) return;
  const trail = (z.traces.get(c.roomId) ?? []).some((t) => (t.kind === "track" || t.kind === "drip") && now - t.at < HOUR);
  if (!trail) return;
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} casts along the trail down to the water's edge, noses the wet ground where it ends, casts again, and gives it up.`, undefined, false);
}

// THE WATER VOLE: it crops a reed, and the bitten ends lie at the water's edge a while.
const VOLES = new Set(["water-vole"]);
const CROP_ODDS = 1 / 80;
function voleBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.water(z, c.roomId) && !nearSea(z, c.roomId)) return;
  if (!ready(z, "crop:" + c.roomId, now) || !chance(CROP_ODDS)) return;
  rest(z, "crop:" + c.roomId, now + 2 * HOUR);
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} sits up and crops a reed stem off at the base, turns it in its paws, and eats it down from the end.`, undefined, false);
  leave(z, c.roomId, "reed-ends", "Bitten reed ends lie at the water's edge, cut off clean at a slant, the way a vole cuts them.", now + 2 * HOUR);
}

// THE BRIDGE MASON: somebody crosses by him, and he taps the nearest joint once; grit
// runs out of it. He mends nothing.
function masonBeat(z: ZoneDO, c: Creature, now: number): void {
  const crossed = [...z.sessions.values()].some((s) => s.roomId === c.roomId && z.reachable(s) && s.movedAt !== undefined && now - s.movedAt < 10_000);
  if (!crossed || !ready(z, "tap:" + c.roomId, now)) return;
  rest(z, "tap:" + c.roomId, now + 20 * MIN);
  z.roomFeed(c.roomId, `When you have gone by, ${nameOf(z, c)} reaches out and taps the nearest joint of the span once. It sounds hollow, and a little grit runs out of it and patters down into the water.`, undefined, false);
  z.roomSound(c.roomId, "A single hollow tap on stone {dir}, and a patter of grit into water.", undefined, undefined, false, { act: "impact" });
}

// THE DROVER: a real goat in his way, and he stops and stands aside to let it by.
function droverBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!playerPresent(z, c.roomId) || !ready(z, "drove:" + c.id, now)) return;
  const goat = z.creaturesInRoom(c.roomId).find((o) => MILKER_GOATS.has(o.templateId) && idle(o));
  if (!goat) return;
  rest(z, "drove:" + c.id, now + HOUR);
  c.nextWanderAt = Math.max(c.nextWanderAt, now + 2 * MIN);
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} stops where he is and stands aside, stick lowered, while ${nameOf(z, goat)} picks its way past him; then he goes on.`, undefined, false);
}

// THE EEL CUTTER: at slack water he lifts a trap. Where the water is fished out it comes
// up empty; where there are fish it comes up moving, and he lets it down again. He takes
// nothing out of anyone's water.
function eelCutterBeat(z: ZoneDO, c: Creature, now: number): void {
  if (wx.seaLevel(z) !== 0 || !FISHING_ROOMS.has(c.roomId) || !playerPresent(z, c.roomId) || !ready(z, "trap:" + c.roomId, now)) return;
  rest(z, "trap:" + c.roomId, now + HOUR);
  const pool = z.fishStock.get(c.roomId);
  const empty = !!pool && pool.left <= 0 && now < pool.at;
  z.roomFeed(c.roomId, empty
    ? `${cap(nameOf(z, c))} hauls up a withy trap on its line. It comes up empty and streaming, and he looks into it a long time, and lets it down again.`
    : `${cap(nameOf(z, c))} hauls up a withy trap on its line. Something moves in it, heavy and turning, and he lets it down again into the water without opening it.`, undefined, false);
}

// THE PILOT: at a real ebb, where a way off this room is out of the water, he checks the
// brass plate and points along it. Under water everywhere, he points at nothing.
function pilotBeat(z: ZoneDO, c: Creature): void {
  const moved = seaMoved(z, c);
  if (!moved || moved[1] >= moved[0] || !playerPresent(z, c.roomId)) return;
  const dry = waysOut(z, c.roomId).find((e) => SEA_ROOMS.has(e.to_room) && !wx.under(z, e.to_room));
  if (!dry) return;
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} takes a little brass plate out of his coat, holds it up to the light over the water, and points with his whole arm ${dry.dir}, where the ground is coming out of the water.`, undefined, false);
}

// THE REFUGE MAN: the water rising, he braces both hands higher up the wall.
function refugeBeat(z: ZoneDO, c: Creature): void {
  const moved = seaMoved(z, c);
  if (!moved || moved[1] <= moved[0] || !playerPresent(z, c.roomId)) return;
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} hears the water come up, and moves both his hands higher up the wall, flat, and braces there.`, undefined, false);
}

// ---- a meal, as each creature last saw its hunger ----------------------------------
const fedBy = new WeakMap<Creature, number>();
const atMeal = new WeakSet<Creature>();
/** True on the beat a creature finishes a meal off a body. Its hunger goes down at the
 *  first bite (ai.ate), so the drop only says a meal is on: the fox was burying the last
 *  scrap of a rat it had just begun (2026-12-27). A meal cut short is not one finished. */
function justAte(z: ZoneDO, c: Creature, now: number): boolean {
  const before = fedBy.get(c);
  fedBy.set(c, c.hunger);
  if (before !== undefined && c.hunger < before
    && (z.traces.get(c.roomId) ?? []).some((t) => CORPSE_TRACES.has(t.kind) && now - t.at < 2 * HOUR)) atMeal.add(c);
  if (!atMeal.has(c) || eatingNow(c, now)) return false;
  atMeal.delete(c);
  return c.eatingUntil !== undefined && now - c.eatingUntil < 10 * MIN; // put off it or walked off, there is no time left on it
}
const huntersOf = new Map<string, Set<string>>();
function hunters(prey: string): Set<string> {
  let h = huntersOf.get(prey);
  if (!h) { h = new Set([...PREYS_ON].filter(([, p]) => p.has(prey)).map(([id]) => id)); huntersOf.set(prey, h); }
  return h;
}
const namesOf = new WeakMap<object, Map<string, { id: string; max_hp: number }>>();
function byName(z: ZoneDO) {
  const tm = z.world!.mobTemplates;
  let m = namesOf.get(tm);
  if (!m) { m = new Map([...tm.values()].map((t) => [t.name, t])); namesOf.set(tm, m); }
  return m;
}

// THE STONE-BROOD: the stone moves in its own room, and it lays its jaw on the flags
// and keeps still until the sound has died.
const exitsSeen = new WeakMap<Creature, string>();
function broodBeat(z: ZoneDO, c: Creature, now: number): void {
  const sig = (z.world!.exits.get(c.roomId) ?? []).map((e) => e.dir + ">" + e.to_room).sort().join(",");
  const before = exitsSeen.get(c);
  exitsSeen.set(c, c.roomId + "|" + sig);
  if (!before || !before.startsWith(c.roomId + "|") || before === c.roomId + "|" + sig) return;
  c.nextWanderAt = Math.max(c.nextWanderAt, now + 2 * MIN);
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `As the stone moves somewhere in the walls, ${nameOf(z, c)} lays its jaw flat on the flags and goes still, and stays so until the last of the grinding has died away.`, undefined, false);
}

// THE STONE-MITES: a light held up in their reach, and the swarm draws back into the joints.
const MITES = new Set(["stone-mites", "red-mites"]);
function mitesBeat(z: ZoneDO, c: Creature, now: number): void {
  const lit = [...z.sessions.values()].some((s) => s.roomId === c.roomId && z.reachable(s) && z.carriesLight(s));
  if (!lit || !ready(z, "mites:" + c.roomId, now)) return;
  rest(z, "mites:" + c.roomId, now + 30 * MIN);
  z.roomFeed(c.roomId, `Where your light falls, ${nameOf(z, c)} draws back off the stone into the joints, a slow grey tide going out, and waits there at the edge of the dark.`, undefined, false);
}

// THE ERMINE AND THE LYNX: fresh tracks of a bigger hunter across the way; it stops, and
// goes another way. It reads the tracks; it does not follow them.
function shiesTracks(z: ZoneDO, c: Creature, now: number, line: (dir: string) => string): void {
  if (!ready(z, "shy:" + c.id, now)) return;
  const me = z.world!.mobTemplates.get(c.templateId);
  const track = (z.traces.get(c.roomId) ?? []).find((t) => {
    if (t.kind !== "track" || now - t.at > HOUR || !t.label) return false;
    const who = byName(z).get(t.label);
    return !!who && who.id !== c.templateId && PREYS_ON.has(who.id) && who.max_hp >= 2 * (me?.max_hp ?? 1);
  });
  if (!track) return;
  const other = waysOut(z, c.roomId).filter((e) => e.dir !== track.dir);
  if (!other.length) return;
  rest(z, "shy:" + c.id, now + HOUR);
  const way = pick(other);
  c.curious = way.to_room;
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, line(way.dir), undefined, false);
}

// THE GLUTTON: after a real meal, it rubs its shoulders on a snag and leaves hair on it.
function gluttonBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!justAte(z, c, now)) return;
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `Fed, ${nameOf(z, c)} gets up off the body and rubs its shoulders hard against a dead snag, one side and then the other.`, undefined, false);
  leave(z, c.roomId, "tuft", "Coarse dark hair is caught on a dead snag here, rubbed off at shoulder height by something heavy.", now + 3 * HOUR);
}

// THE HILL FOX: after a real meal, it scrapes a hole and buries what is left of its share.
function foxBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!justAte(z, c, now)) return;
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `${cap(nameOf(z, c))} carries a last scrap of its meal off a little way, scrapes a hole with its forefeet, drops the scrap in and noses the earth back over it.`, undefined, false);
  leave(z, c.roomId, "fox-scrape", "There is a small scrape of fresh earth here, nosed back flat over something.", now + 2 * HOUR);
}

// THE SNOW FOX: in fresh snow it hears something under it, goes up and dives in head
// first, and comes up with nothing. The hole in the snow stays.
function snowFoxBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.snow(z, c.roomId) || !ready(z, "pounce:" + c.id, now) || !chance(1 / 60)) return;
  rest(z, "pounce:" + c.id, now + 2 * HOUR);
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `${cap(nameOf(z, c))} stops with its head cocked at the snow, goes straight up, and dives into it head first; it comes up with snow on its face and nothing in its mouth.`, undefined, false);
  leave(z, c.roomId, "fox-dive", "A deep, narrow hole is punched into the snow here, head first, the way a fox goes in after something under it.", now + 2 * HOUR);
}

// THE MOUNTAIN HARE: a hunter of hares awake in the next room, and a calm hare thumps the
// ground once and goes still.
function hareBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!ready(z, "thump:" + c.roomId, now) || !playerPresent(z, c.roomId)) return;
  const hunt = hunters(c.templateId);
  const next = new Set((z.world!.exits.get(c.roomId) ?? []).map((e) => e.to_room));
  const near = [...next].some((r) => z.creaturesInRoom(r).some((o) => hunt.has(o.templateId) && !o.asleep && o.hp > 0));
  if (!near) return;
  rest(z, "thump:" + c.roomId, now + 30 * MIN);
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} sits up, ears turning, and thumps the ground once with a hind foot. Then it goes flat and still.`, undefined, false);
}

// THE PTARMIGAN: in fresh snow it tucks itself down into a drift; the hollow stays.
function ptarmiganBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.snow(z, c.roomId) || !ready(z, "drift:" + c.id, now) || !chance(1 / 60)) return;
  rest(z, "drift:" + c.id, now + 3 * HOUR);
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `${cap(nameOf(z, c))} works itself down into the snow of a drift, shuffling, until only its eye and the black of its tail show.`, undefined, false);
  leave(z, c.roomId, "drift-hollow", "A small round hollow is pressed into the drift here, feather-marked, where a bird lay up out of the wind.", now + 2 * HOUR);
}

// THE WILDCAT: a fire burning next door and vermin here: two eyes at the edge of the
// firelight, and gone.
function wildcatBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!ready(z, "eyes:" + c.id, now)) return;
  const vermin = z.creaturesInRoom(c.roomId).some((o) => o.id !== c.id && hunters(o.templateId).has(c.templateId) && o.hp > 0);
  if (!vermin) return;
  const fire = (z.world!.exits.get(c.roomId) ?? []).find((e) => wx.fire(z, e.to_room, now) && playerPresent(z, e.to_room));
  if (!fire) return;
  rest(z, "eyes:" + c.id, now + 2 * HOUR);
  z.roomFeed(fire.to_room, "Out at the edge of the firelight, low down, two eyes catch the light and hold it. When you turn, they are gone.", undefined, false);
}

// THE OTTERS: two together, and one slides into the water next door and the other goes
// after it, by the ordinary way.
const OTTERS = new Set(["otter", "dog-otter"]);
function otterBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!ready(z, "otters:" + c.roomId, now)) return;
  const other = z.creaturesInRoom(c.roomId).find((o) => o.id !== c.id && OTTERS.has(o.templateId) && idle(o));
  if (!other) return;
  const water = waysOut(z, c.roomId).find((e) => wx.water(z, e.to_room) > 0);
  if (!water) return;
  rest(z, "otters:" + c.roomId, now + 3 * HOUR);
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `${cap(nameOf(z, c))} and ${nameOf(z, other)} wrestle a moment on the bank; then one slides off ${water.dir} into the water, and the other goes in after it.`, undefined, false);
  c.curious = water.to_room; other.curious = water.to_room;
  c.nextWanderAt = now; other.nextWanderAt = now;
}

// THE CARRIER: a wanderer standing quiet where he walks, and he waits a beat, touches his
// hat to them, and goes by. His road is his own.
function carrierBeat(z: ZoneDO, c: Creature, now: number): void {
  const s = [...z.sessions.values()].find((x) => still(z, x, c.roomId) && ready(z, "carrier:" + x.pubkey, now));
  if (!s) return;
  rest(z, "carrier:" + s.pubkey, now + HOUR);
  z.roomFeed(c.roomId, (v) => v.pubkey === s.pubkey
    ? `${cap(nameOf(z, c))} waits a beat for you, touches his hat, says "Obliged," and goes by.`
    : `${cap(nameOf(z, c))} waits a beat for ${s.name}, touches his hat, and goes by.`, undefined, false);
}

// THE BAITED BEAR: the chain rattling close, and the bear's head comes up, and it backs
// off the other way if there is another way.
const BEARS = new Set(["the-baited-bear", "the-chain-breaker"]);
function bearBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!ready(z, "chain:" + c.id, now)) return;
  const near = new Map((z.world!.exits.get(c.roomId) ?? []).map((e) => [e.to_room, e.dir]));
  const chain = [c.roomId, ...near.keys()].flatMap((r) => z.creaturesInRoom(r)).find((o) => o.templateId === "the-chainman" && o.hp > 0);
  if (!chain) return;
  rest(z, "chain:" + c.id, now + HOUR);
  const away = waysOut(z, c.roomId).filter((e) => e.to_room !== chain.roomId);
  if (playerPresent(z, c.roomId)) z.roomFeed(c.roomId, `At the sound of the chain ${nameOf(z, c)} goes stiff all over, head up, the old collar-scar showing pale on its neck${away.length ? ", and backs off the other way" : ", and stands its ground, shaking"}.`, undefined, false);
  if (away.length) { c.curious = pick(away).to_room; c.nextWanderAt = now; }
}

// THE CAPERCAILLIE: at dawn, with another of its kind there and calm, the cock displays.
function caperBeat(z: ZoneDO, c: Creature, now: number): void {
  if (!wx.dawn(now) || !playerPresent(z, c.roomId) || !ready(z, "lek:" + c.roomId, now)) return;
  const other = z.creaturesInRoom(c.roomId).find((o) => o.id !== c.id && o.templateId === c.templateId && idle(o));
  if (!other) return;
  rest(z, "lek:" + c.roomId, now + 12 * HOUR);
  z.roomFeed(c.roomId, `In the first light ${nameOf(z, c)} fans its tail up into a wheel, throws its head back, and makes its noise at the other: a knocking, a pop like a cork, and a sound of something being whetted.`, undefined, false);
}

// THE ROOT-THING: just after rain, with water standing in its room, a root tip draws back
// out of the puddle.
function rootBeat(z: ZoneDO, c: Creature, now: number): void {
  if (wx.raining(z, c.roomId) || !wx.wetSky(z, c.roomId) || !wx.water(z, c.roomId) || !playerPresent(z, c.roomId) || !ready(z, "root:" + c.roomId, now)) return;
  rest(z, "root:" + c.roomId, now + 6 * HOUR);
  z.roomFeed(c.roomId, "At the edge of the standing water a pale root tip draws back out of it, slowly, the way a finger comes out of cold water.", undefined, false);
}

// THE SLOTH: just after rain, in the dry pause, it spends the whole of it reaching for one
// low branch.
function slothBeat(z: ZoneDO, c: Creature, now: number): void {
  if (wx.raining(z, c.roomId) || !wx.wetSky(z, c.roomId) || !playerPresent(z, c.roomId) || !ready(z, "reach:" + c.id, now)) return;
  rest(z, "reach:" + c.id, now + 6 * HOUR);
  c.nextWanderAt = Math.max(c.nextWanderAt, now + 10 * MIN);
  z.roomFeed(c.roomId, `With the rain stopped, ${nameOf(z, c)} begins to reach for one low branch, one arm, very slowly; it is still reaching when you look again.`, undefined, false);
}

// ---- THE BEAT ------------------------------------------------------------------
/** Once a beat for each creature (zone tick, beside the other habits). */
export function act(z: ZoneDO, c: Creature, now: number): void {
  if (!z.world || !idle(c)) return;
  const t = c.templateId;
  if (t === DOG) dogBeat(z, c, now);
  else if (ADDERS.has(t)) adderBeat(z, c, now);
  else if (t === BITTERN) bitternBeat(z, c, now);
  else if (t === HEDGEHOG) hedgehogBeat(z, c, now);
  else if (RAVENS.has(t)) ravenBeat(z, c, now);
  else if (HOUNDS.has(t)) houndBeat(z, c, now);
  else if (t === WARDEN) wardenBeat(z, c, now);
  else if (SALAMANDERS.has(t)) salamanderBeat(z, c);
  else if (POLECATS.has(t)) polecatBeat(z, c, now);
  else if (BONE_BREAKERS.has(t)) boneBeat(z, c, now);
  else if (t === "devil-crab") devilCrabBeat(z, c);
  else if (t === "fen-viper") viperBeat(z, c, now);
  else if (t === "marsh-hound" || t === "a-lymer") marshHoundBeat(z, c, now);
  else if (VOLES.has(t)) voleBeat(z, c, now);
  else if (t === "the-bridge-mason") masonBeat(z, c, now);
  else if (t === "the-drover") droverBeat(z, c, now);
  else if (t === "the-eel-cutter") eelCutterBeat(z, c, now);
  else if (t === "the-pilot") pilotBeat(z, c);
  else if (t === "the-refuge-man") refugeBeat(z, c);
  else if (t === "stone-brood" || t === "the-old-brood") broodBeat(z, c, now);
  else if (MITES.has(t)) mitesBeat(z, c, now);
  else if (t === "ermine") shiesTracks(z, c, now, (dir) => `${cap(nameOf(z, c))} comes on the fresh tracks of something big, freezes with one forefoot up, and then turns away ${dir}.`);
  else if (t === "lynx") shiesTracks(z, c, now, (dir) => `${cap(nameOf(z, c))} stops at the fresh tracks of a bigger hunter, looks along them a long moment, and goes off ${dir} instead.`);
  else if (t === "glutton" || t === "the-old-glutton") gluttonBeat(z, c, now);
  else if (t === "hill-fox" || t === "the-raiding-fox") foxBeat(z, c, now);
  else if (t === "snow-fox" || t === "the-blue-fox") snowFoxBeat(z, c, now);
  else if (t === "mountain-hare" || t === "snow-hare") hareBeat(z, c, now);
  else if (t === "ptarmigan") ptarmiganBeat(z, c, now);
  else if (t === "wildcat") wildcatBeat(z, c, now);
  else if (OTTERS.has(t)) otterBeat(z, c, now);
  else if (t === "road-carrier") carrierBeat(z, c, now);
  else if (BEARS.has(t)) bearBeat(z, c, now);
  else if (t === "capercaillie") caperBeat(z, c, now);
  else if (t === "root-thing") rootBeat(z, c, now);
  else if (t === "wood-sloth") slothBeat(z, c, now);
}

export const T = { ready, rest, cool, leave, marks, kills, dogBound, booms, seaSeen, poolSeen, bolting, seaBy, fedBy, exitsSeen, SHED_ODDS, ANOINT_ODDS, SEA_ROOMS, FISHING_ROOMS, PREYS_ON, hunters };
