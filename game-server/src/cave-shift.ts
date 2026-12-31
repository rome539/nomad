// THE CAVE MOVES (2026-11-26). Three things change which ways are open under the wood:
//
//   THE FALLS. Bad roof in the diggers' props and the upper cave's broken ground
//   comes down now and then and chokes a passage to the roof, two at the most at
//   once. A digger on his round who comes to one digs it out; one the diggers
//   never reach settles open again in time.
//   THE WATER. While it rains on the wood above, the water rises in the cave's wet
//   ways and its river and pool rooms, a level at a time, and drains after. The
//   five low passages fill to the roof at the top and cannot be entered; the rest
//   stand a hand, then a knee deep.
//   THE STONE. The dressed stone of the bottom floor shifts on its own clock: a few
//   of its doorways close and a few that were closed open again, always.
//
// NOTHING IS EVER SHUT IN OR SHUT OUT. A passage falls, a slab closes or a room
// fills only if the two sides still reach each other some other way, and a room
// full of water stops you going in, never coming out. A surveyor's map keeps the
// cave as it was surveyed.
//
// The closed ways live in the in-memory world book, which a deploy rebuilds from
// D1, so every tick re-asserts them (as the breach does); the state rides the
// saved events ("cave-ways").
import { parseCaveWork } from "./cave-work-data";
import * as bridge from "./bridge";
import { WATH } from "./north-life";
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { chance, pick, randInt, rand } from "./rng";
import { cap } from "./zone-util";
import { wxPhase } from "./events";
import { creatureMoves } from "./ai";
import { HOLLOW, SENTINELS, ROOTED, LORE_LINE } from "./zone-data";

type Way = [string, string]; // two rooms that share a passage, both ways

// ---- THE FALLS ---------------------------------------------------------------
export const FALL_WAYS: Way[] = [
  // the diggers' props (on their round, so a digger comes to them)
  ["the-barrow-run", "the-propped-way"], ["the-propped-way", "the-sagging-props"],
  ["the-sagging-props", "the-stone-store"], ["the-cut-through", "the-crushed-props"],
  ["the-crushed-props", "the-dry-gallery"],
  // the upper cave's broken ground, where the words have the roof down already
  ["the-breakdown", "the-north-squeeze"], ["the-breakdown", "the-pawed-sand"],
  ["the-scree-slope", "the-lip"], ["the-fallen-slab", "the-thin-ledge"],
];
export const FALLS_MAX = 2;                                   // never more than this down at once
export const FALL_EVERY_MIN_MS = 40 * 60_000, FALL_EVERY_MAX_MS = 120 * 60_000;
export const FALL_SETTLE_MS = 90 * 60_000;                    // one no digger reaches settles open
export const DIG_OUT_MIN_MS = 2 * 60_000, DIG_OUT_MAX_MS = 5 * 60_000;
// CLEARING A FALL IS THE DIGGERS' FIRST WORK (2026-11-27): while a fall is down and
// nobody is at it, the nearest digger free of a fight leaves his round and walks to
// it, quick, one digger to a fall, anywhere in the cave, the upper cave's broken
// ground too. A step every SENT_STEP_MIN..MAX on the way.
export const SENT_STEP_MIN_MS = 10_000, SENT_STEP_MAX_MS = 20_000;
// THE DIGGING IS SEEN AND HEARD (2026-11-27): a stroke every STRIKE_MIN..MAX while he
// is at it, his swing drawn, the ring of it on both sides of the fall and next door.
export const CLEAR_STRIKE_MIN_MS = 6_000, CLEAR_STRIKE_MAX_MS = 12_000;
const DIGGERS = new Set(["digger", "the-overman"]);

// ---- THE WATER ---------------------------------------------------------------
// The five low ways: full to the roof at the top, and shut.
export const FLOOD_SHUT_ROOMS = new Set(["the-weeping-crawl", "the-silted-pipe", "the-low-roof", "the-under-spring", "the-rising-water"]);
// The rest stand a hand deep, then a knee, and no deeper.
export const FLOOD_RISE_ROOMS = new Set([
  "the-ditch-water", "the-wet-passage", "the-glow-tunnel",
  // the glow river
  "the-falls-pool", "the-ford", "the-glow-reach", "the-narrowing", "the-river-bend", "the-river-shelf", "the-river-shingle", "the-starry-roof",
  // the glow lake
  "the-long-pool", "the-salamander-pools", "the-still-reach", "the-wide-water",
  // the galleries
  "the-dry-sink", "the-listening-floor", "the-old-water-line", "the-ox-bow", "the-pawed-sand", "the-sand-bank", "the-sand-floor", "the-shale-floor", "the-west-gallery",
  // the foxfire props
  "the-foxfire-cut", "the-foxfire-wall",
  // the dripstone
  "the-calcite-crawl", "the-curtains", "the-drip-stones", "the-flowstone", "the-rimstone",
  // the bone floors
  "the-bone-spill", "the-claw-floor", "the-cougars-larder", "the-gnaw-hole", "the-gnawed-floor", "the-kill-hole", "the-rat-run", "the-rat-shelf",
  // the black pools
  "the-deep-pool", "the-sump-mouth", "the-under-pool",
  // the foxfire and its halls, the mouths and the propped ways (rome, 2026-12-05)
  "the-weeping-wall", "the-seep-hall", "the-shaft-foot", "the-wet-ledge", "the-glow-crawl", "the-pale-pools", "the-foxfire-hall",
  "the-blue-passage", "the-lit-steps", "the-spring-gallery",
  "the-ditch-sink", "the-root-fall", "the-heave", "the-break-pool", "the-spring-throat", "the-fern-hole",
  "the-propped-way", "the-sagging-props", "the-crushed-props",
]);
export const WATER_TOP = 3;
export const WATER_RISE_MS = 10 * 60_000;   // a level every ten minutes while it rains
export const WATER_DRAIN_MS = 45 * 60_000;  // and one every three quarters of an hour after
const RAIN_OVER = "the-ferny-bank";           // the wood straight over the cave: its weather is the cave's rain
const BREATHES_WATER = new Set(["cave-crayfish", "the-blue-crayfish", "river-gulper", "the-great-gulper", "pale-salamander", "the-old-white"]);

// ---- THE STONE ---------------------------------------------------------------
export const STONE_ROOMS = new Set([
  "the-ante-room", "the-back-way", "the-black-water-hall", "the-bone-pillars", "the-brood-nests", "the-brood-way", "the-buried-hall",
  "the-carved-rings", "the-cleared-way", "the-cold-cell", "the-cold-passage", "the-cold-pit", "the-cold-road", "the-cracked-flags",
  "the-cross-hall", "the-drowned-flags", "the-east-hall", "the-east-road", "the-east-steps", "the-east-way", "the-first-flags",
  "the-groove", "the-hum", "the-last-heading", "the-long-flags", "the-near-sink", "the-north-steps", "the-pale-steps", "the-pale-walls",
  "the-pillar-hall", "the-pillared-east", "the-pillared-way", "the-quiet-way", "the-ring-door", "the-ring-of-nine", "the-rock-fall",
  "the-sheet-water", "the-side-arch", "the-sink-foot", "the-sleepers-door", "the-south-cell", "the-south-hall", "the-south-road",
  "the-spoil-heaps", "the-stair-foot", "the-straight-way", "the-sunk-flags", "the-west-door", "the-west-hall", "the-worn-hollow",
]);
// THE SLEEPER'S BOX WANDERS THE BOTTOM FLOOR (rome, 2026-12-02). Not in the
// sleeper's hollow: after the fight the key is found and the box is not, and the
// floor has to be walked to find it. It turns up in a new room of the bottom
// floor each time it is opened (zone cacheRoams/cacheEligibleRooms).
export const SLEEPER_BOX = "box-sleeper";
export const SLEEPER_BOX_ROOMS = [...STONE_ROOMS].filter((r) => r !== "the-worn-hollow");
export const STONE_SHUT_MIN = 4, STONE_SHUT_MAX = 10;         // doorways a shift leaves closed (as many as the floor allows)
export const STONE_MOVES = 2;                                 // slabs that draw back at a shift, at the least (half of those shut, if more)
export const HIDDEN_ODDS = 0.5;                               // a hidden passage's chance to open, or to close, at a shift
// THE HIDDEN WAYS (rome, 2026-12-02: the bottom floor still did not look like it
// moved). The floor's own doorways are nearly a tree - 52 of them for 50 rooms,
// three ways round in all - so slabs could only ever shut three of them, and
// every trip down found the same floor. These are passages of the dressed stone
// behind the walls, straight runs between rooms whose sides are both blank that
// way (laid out from the rooms' own doorways); they exist only while the stone
// has drawn back from them. They give the floor ways round, so each shift opens
// half of them, shuts half of the open ones and closes doorways across the rest:
// the floor is laid out differently every time, and always whole.
export const HIDDEN_WAYS: [string, string, string][] = [
  ["the-cold-passage", "east", "the-last-heading"], ["the-cleared-way", "west", "the-quiet-way"],
  ["the-spoil-heaps", "south", "the-west-door"], ["the-last-heading", "south", "the-pillared-way"],
  ["the-west-door", "south", "the-west-hall"], ["the-brood-way", "north", "the-pillared-way"],
  ["the-brood-nests", "south", "the-south-hall"], ["the-brood-nests", "east", "the-long-flags"],
  ["the-rock-fall", "west", "the-south-hall"], ["the-first-flags", "west", "the-north-steps"],
  ["the-cold-road", "west", "the-cracked-flags"], ["the-east-hall", "south", "the-side-arch"],
  ["the-long-flags", "east", "the-sheet-water"], ["the-buried-hall", "west", "the-cold-road"],
  ["the-cold-cell", "west", "the-straight-way"], ["the-drowned-flags", "west", "the-sunk-flags"],
  ["the-east-steps", "north", "the-pillared-east"], ["the-back-way", "east", "the-brood-nests"],
  ["the-pale-steps", "north", "the-sleepers-door"], ["the-carved-rings", "north", "the-pale-walls"],
];
const OPPOSITE_DIR: Record<string, string> = { north: "south", south: "north", east: "west", west: "east", northwest: "southeast", southeast: "northwest", northeast: "southwest", southwest: "northeast" };
export const STONE_EVERY_MIN_MS = 10 * 60_000, STONE_EVERY_MAX_MS = 20 * 60_000;

// ---- STATE -------------------------------------------------------------------
interface Fall { a: string; b: string; at: number; digBy?: string; digDone?: number; sent?: string; strikeAt?: number }
interface Ways { falls: Fall[]; nextFallAt: number; level: number; levelAt: number; shut: string[]; stone: Way[]; nextStoneAt: number; hidden?: Way[]; at?: Record<string, string> }

function state(z: ZoneDO, now: number): Ways {
  let st = z.events.get("cave-ways");
  // "idle" on purpose: an event in any other phase holds the world hot (zone.ts), and this one never ends
  if (!st) { st = { phase: "idle", until: Number.MAX_SAFE_INTEGER }; z.events.set("cave-ways", st); }
  st.phase = "idle";
  let w: Ways | undefined;
  try { w = st.data ? JSON.parse(st.data) as Ways : undefined; } catch { w = undefined; }
  return w ?? { falls: [], nextFallAt: now + randInt(FALL_EVERY_MIN_MS, FALL_EVERY_MAX_MS), level: 0, levelAt: now, shut: [], stone: [], nextStoneAt: now + randInt(STONE_EVERY_MIN_MS, STONE_EVERY_MAX_MS) };
}
function save(z: ZoneDO, w: Ways): void {
  const st = z.events.get("cave-ways")!;
  st.data = JSON.stringify(w);
}

// ---- THE EXITS ---------------------------------------------------------------
type ExitRow = { room_id: string; dir: string; to_room: string; key_item: string | null };
const taken = new Map<string, ExitRow>(); // a closed way's row, kept to put back: "from>to"

// A crawl alongside the doorway cannot stand in for it. A keyed forward
// exit disqualifies the passage even if another parallel exit is unlocked.
function canBlockDoor(z: ZoneDO, a: string, b: string): boolean {
  let found = false;
  for (const e of z.world!.exits.get(a) ?? []) {
    if (e.to_room !== b || (e as { crawl?: boolean }).crawl) continue;
    if (e.key_item) return false;
    found = true;
  }
  if (!found) return false;
  for (const e of z.world!.exits.get(b) ?? []) {
    if (e.to_room === a && !(e as { crawl?: boolean }).crawl) return true;
  }
  return false;
}
/** Shut a passage both ways (idempotent). */
export function closeWay(z: ZoneDO, a: string, b: string): boolean {
  let changed = false;
  for (const [x, y] of [[a, b], [b, a]]) {
    const list = z.world!.exits.get(x) ?? [];
    // Usually the tick is reasserting an already closed way.
    let present = false;
    for (const e of list) {
      if (e.to_room === y && !(e as { crawl?: boolean }).crawl) { present = true; break; }
    }
    if (!present) continue;
    // A grubbets' crawl is never the doorway (2026-12-02): the fall or the slab owns
    // the authored exit, kept here to put back; a crawl beside it is left alone.
    const keep = list.filter((e) => {
      if (e.to_room !== y || (e as { crawl?: boolean }).crawl) return true;
      taken.set(x + ">" + y, e as ExitRow);
      return false;
    });
    if (keep.length !== list.length) { z.world!.exits.set(x, keep); changed = true; }
  }
  if (changed) z.noteExitsChanged();
  return changed;
}
/** Open a passage both ways again, as it was. */
export function openWay(z: ZoneDO, a: string, b: string): void {
  let changed = false;
  for (const [x, y] of [[a, b], [b, a]]) {
    const row = taken.get(x + ">" + y);
    // the doorway comes back whole, and a crawl dug round it (cavework) goes
    const list = (z.world!.exits.get(x) ?? []).filter((e) => !(row && e.to_room === y && (e as { crawl?: boolean }).crawl));
    if (list.length !== (z.world!.exits.get(x) ?? []).length) { z.world!.exits.set(x, list); changed = true; }
    if (row && !list.some((e) => e.to_room === y)) { list.push(row); z.world!.exits.set(x, list); changed = true; }
    taken.delete(x + ">" + y);
  }
  if (changed) z.noteExitsChanged();
}
/** Every passage a fall or a slab has shut now, both ways round ("a>b"). Read
 *  from the saved state, so it holds straight after a deploy as well. */
export function closedWays(z: ZoneDO): Set<string> {
  const out = new Set<string>();
  const data = z.events?.get("cave-ways")?.data;
  if (!data) return out;
  let w: Ways;
  try { w = JSON.parse(data) as Ways; } catch { return out; }
  for (const [a, b] of [...(w.falls ?? []).map((f) => [f.a, f.b] as const), ...(w.stone ?? [])]) { out.add(a + ">" + b); out.add(b + ">" + a); }
  return out;
}
export function dirOf(z: ZoneDO, from: string, to: string): string | undefined {
  return taken.get(from + ">" + to)?.dir ?? (z.world!.exits.get(from) ?? []).find((e) => e.to_room === to)?.dir;
}

// One workspace per synchronous stone check. Every search reads the current
// exits, including doors reopened by an earlier search in the same tick.
class PassageWalk {
  readonly queue: string[] = [];
  readonly seen = new Map<string, number>();
  generation = 0;
  constructor(readonly banned: Set<string>) {}
}

/** Can `a` still reach `b` without the passage between them and without the rooms in `banned`? */
export function reaches(z: ZoneDO, a: string, b: string, banned: Set<string>, without?: Way, within?: Set<string>): boolean {
  return searchPassage(z, a, b, banned, without, within);
}
function searchPassage(z: ZoneDO, a: string, b: string, banned: Set<string>, without?: Way, within?: Set<string>, walk?: PassageWalk): boolean {
  // Single searches need only a Set. Only repeated floor searches benefit
  // from paying for a generation number alongside each visited room.
  const q = walk ? walk.queue : [];
  const mark = walk ? ++walk.generation : 0;
  const visited = walk ? null : new Set<string>();
  if (walk) walk.seen.set(a, mark);
  else visited!.add(a);
  q[0] = a;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const at = q[head];
    const exits = z.world!.exits.get(at);
    if (!exits) continue;
    for (let i = 0; i < exits.length; i++) {
      const e = exits[i];
      if (e.key_item && !z.openDoors.has(`${at}:${e.dir}`)) continue;
      // A CRAWL IS NOT A WAY ROUND (2026-12-02): it falls in when the grubbets leave,
      // so it may never be what makes a fall, a slab or a flood safe.
      if ((e as { crawl?: boolean }).crawl) continue;
      const to = e.to_room;
      if (within && !within.has(to)) continue; // the bottom floor stays whole by its own ways
      if (without && ((at === without[0] && to === without[1]) || (at === without[1] && to === without[0]))) continue;
      if (to === b) return true;
      if (walk) {
        if (walk.seen.get(to) === mark || banned.has(to)) continue;
        walk.seen.set(to, mark);
      } else {
        if (visited!.has(to) || banned.has(to)) continue;
        visited!.add(to);
      }
      q[tail++] = to;
    }
  }
  return false;
}
/** Shutting this passage leaves both sides joined another way. */
function mayClose(z: ZoneDO, a: string, b: string, w: Ways): boolean {
  return canBlockDoor(z, a, b) && reaches(z, a, b, new Set(w.shut), [a, b]);
}
// A path entirely on the bottom floor also proves world connectivity.
// Falls still use mayClose above because they may take a longer way round.
function mayShutStone(z: ZoneDO, way: Way, walk: PassageWalk): boolean {
  const [a, b] = way;
  return canBlockDoor(z, a, b) && searchPassage(z, a, b, walk.banned, way, STONE_ROOMS, walk);
}
/** Filling this room to the roof leaves every room beside it joined without it. */
function mayFill(z: ZoneDO, room: string, w: Ways): boolean {
  const banned = new Set([...w.shut, room]);
  // the rooms beside it that are open: one already full is nobody's way anywhere
  const next = (z.world!.exits.get(room) ?? []).map((e) => e.to_room).filter((r) => !banned.has(r));
  for (let i = 1; i < next.length; i++) if (!reaches(z, next[0], next[i], banned)) return false;
  return true;
}

// ---- TELLING IT ----------------------------------------------------------------
/** Where a way lies, said from the room: "to the north", "overhead", "underfoot". */
function side(dir: string | undefined): string {
  return !dir ? "nearby" : dir === "up" ? "overhead" : dir === "down" ? "underfoot" : "to the " + dir;
}
// Each line plays its own sound in the room (rome, 2026-12-04): the stone's grind
// for the slabs and the shifting rooms, the rockfall for the roof coming down,
// and the water for the water.
function tell(z: ZoneDO, room: string, line: string, sfx: "stoneshift" | "rubble" | "floodrise" | "flooddrain" = "stoneshift"): void {
  z.roomFeed(room, line, undefined, false, `evt sfx-${sfx}`);
}

// ---- A RESTART -----------------------------------------------------------------
/** PUT THE FLOOR BACK AS IT WAS SAVED, AT LOAD (2026-12-02). The world comes up
 *  from the database with every authored way open; the first cave tick used to be
 *  what shut the falls and slabs again and opened the hidden passages, so for the
 *  moments before it a fallen way stood open, a hidden one was gone, and the
 *  movement read a crawl as the doorway. Called while the sim loads, before any
 *  command or room frame: the rooms where they had moved to, then the falls and the
 *  slabs, then the hidden passages (cavework.restore puts the crawls back after).
 *  Only what was saved is laid out again: no timer moves and no die is rolled. */
export function restore(z: ZoneDO): void {
  if (!z.world || !z.world.rooms.has("the-breakdown")) return;
  applyLayout(z);
  const w = read(z);
  if (!w) return;
  for (const f of w.falls ?? []) closeWay(z, f.a, f.b);
  for (const [a, b] of w.stone ?? []) closeWay(z, a, b);
  for (const [a, b] of w.hidden ?? []) openHidden(z, a, b);
}

// ---- THE TICK ----------------------------------------------------------------
export async function tick(z: ZoneDO, now: number): Promise<void> {
  if (!z.world || !z.world.rooms.has("the-breakdown")) return; // a world without the cave
  applyLayout(z); // the rooms that had moved, back on the squares they had moved to
  const w = state(z, now);
  // what a deploy put back, taken away again
  for (const f of w.falls) closeWay(z, f.a, f.b);
  for (const [a, b] of w.stone) closeWay(z, a, b);
  w.hidden = (w.hidden ?? []).filter(([a, b]) => openHidden(z, a, b)); // and the hidden passages it shut, open again
  const fell = falls(z, w, now);
  const before = read(z); // the water as the last saved state showed it
  water(z, w, now);
  stone(z, w, now);
  save(z, w);
  showFlood(z, before);
  if (fell) await scatter(z, fell, now);
}

/** WHAT LIVES THERE RUNS FROM IT (2026-11-26): every living thing in the two rooms a
 *  fall came down between wakes and bolts the other way. The dead do not care. */
async function scatter(z: ZoneDO, rooms: string[], now: number): Promise<void> {
  for (const c of [...z.creatures.values()]) {
    if (!rooms.includes(c.roomId) || c.target || c.holding) continue;
    if (HOLLOW.has(c.templateId) || SENTINELS.has(c.templateId) || ROOTED.has(c.templateId)) continue;
    c.asleep = false; c.sleepUntil = undefined;
    await creatureMoves(z, c, now, "flee", false);
  }
}

function falls(z: ZoneDO, w: Ways, now: number): string[] | undefined {
  // A digger beside a fall digs it out; one no digger reaches settles open.
  for (const f of [...w.falls]) {
    // ONLY A DIGGER STILL AT IT FINISHES IT (2026-12-02): one killed, gone off or
    // fighting before the last stone left the fall cleared all the same, and the
    // room was told he dragged it aside. Now the job is dropped, and the fall goes
    // back to waiting for a digger, or settling on its own.
    if (f.digBy) {
      const d = z.creatures.get(f.digBy);
      if (!d || d.hp <= 0 || d.target || (d.roomId !== f.a && d.roomId !== f.b)) { f.digBy = undefined; f.digDone = undefined; f.strikeAt = undefined; }
    }
    if (f.digBy && f.digDone && now >= f.digDone) { clearFall(z, w, f, "dug"); continue; }
    if (!f.digBy) {
      const d = [...z.creatures.values()].find((c) => DIGGERS.has(c.templateId) && c.hp > 0 && !c.target && (c.roomId === f.a || c.roomId === f.b));
      if (d) {
        f.digBy = d.id; f.digDone = now + randInt(DIG_OUT_MIN_MS, DIG_OUT_MAX_MS); f.strikeAt = now + randInt(2000, 4000);
        d.nextWanderAt = Math.max(d.nextWanderAt, f.digDone);
        const name = cap(z.world!.mobTemplates.get(d.templateId)?.name ?? "a digger");
        z.roomFeed(d.roomId, `${name} sets his pick to the fallen rock and starts to clear it, a stone at a time.`, undefined, false);
      }
    } else {
      const d = z.creatures.get(f.digBy)!; // still at it (checked above)
      if (now >= (f.strikeAt ?? 0)) { strike(z, f, d); f.strikeAt = now + randInt(CLEAR_STRIKE_MIN_MS, CLEAR_STRIKE_MAX_MS); }
    }
    if (!f.digBy) send(z, w, f, now);
    else f.sent = undefined;
    if (now - f.at >= FALL_SETTLE_MS && !f.digBy) clearFall(z, w, f, "settled");
  }
  if (now < w.nextFallAt) return undefined;
  w.nextFallAt = now + randInt(FALL_EVERY_MIN_MS, FALL_EVERY_MAX_MS);
  if (w.falls.length >= FALLS_MAX) return undefined;
  // a weak roof belongs to its square: a room that has moved under it takes its falls
  const at = w.at ?? {};
  const open = FALL_WAYS.map(([a, b]): Way => [at[a] ?? a, at[b] ?? b]).filter(([a, b]) => !w.falls.some((f) => (f.a === a && f.b === b)) && mayClose(z, a, b, w));
  if (!open.length) return undefined;
  const [a, b] = pick(open);
  const dirA = dirOf(z, a, b), dirB = dirOf(z, b, a);
  closeWay(z, a, b);
  w.falls.push({ a, b, at: now });
  for (const [room, dir] of [[a, dirA], [b, dirB]] as const) {
    tell(z, room, `With a crack like a beam going, the roof ${side(dir)} comes down, and rock pours into the way until it is choked to the roof.`, "rubble");
    z.roomSound(room, "Rock comes down {dir}, a long roar of it, and then the grit trickling after.", undefined, undefined, true, { act: "rubble" });
  }
  return [a, b];
}
/** One stroke at the fallen rock: seen where he stands, heard through it and next door. */
function strike(z: ZoneDO, f: Fall, d: Creature): void {
  const name = cap(z.world!.mobTemplates.get(d.templateId)?.name ?? "a digger");
  const far = d.roomId === f.a ? f.b : f.a;
  z.fxPose(d.roomId, d.templateId, "attack");
  z.roomFeed(d.roomId, pick([
    `${name} drives his pick into the fallen rock and drags a stone clear.`,
    `${name} swings his pick into the fallen rock, and broken stone rattles down around his boots.`,
    `${name} levers a slab loose from the fallen rock and lets it fall aside.`,
  ]), undefined, false, "evt sfx-metal");
  z.roomFeed(far, pick([
    "From the far side of the fallen rock comes the ring of a pick, and a stone dragged clear.",
    "Behind the fallen rock a pick strikes stone, and loose rock slides and settles.",
  ]), undefined, false, "evt sfx-rubble");
  z.roomSound(d.roomId, "A pick rings on fallen rock {dir}, and stones are dragged aside.", far, undefined, false, { mob: d.templateId, act: "metal" });
}

/** The nearest free digger goes to a fall nobody is at, and keeps going till he is there. */
function send(z: ZoneDO, w: Ways, f: Fall, now: number): void {
  const free = (c: Creature | undefined): c is Creature => !!c && DIGGERS.has(c.templateId) && !c.target && c.hp > 0;
  let d = f.sent ? z.creatures.get(f.sent) : undefined;
  if (!free(d)) {
    f.sent = undefined;
    const taken = new Set(w.falls.map((x) => x.sent).filter(Boolean));
    let best = Infinity;
    for (const c of z.creatures.values()) {
      if (!free(c) || taken.has(c.id)) continue;
      const dist = Math.min(z.roomDist(c.roomId, f.a), z.roomDist(c.roomId, f.b));
      if (dist < best) { best = dist; d = c; }
    }
    if (!d || best === Infinity) return;
    f.sent = d.id;
  }
  d = z.creatures.get(f.sent!)!;
  d.workingAt = undefined; // off the face: this comes first
  if (d.nextWanderAt > now + SENT_STEP_MAX_MS) d.nextWanderAt = now + randInt(SENT_STEP_MIN_MS, SENT_STEP_MAX_MS);
}

/** The two rooms of the fall this digger has been sent to, or null. */
export function sentTo(z: ZoneDO, c: Creature): [string, string] | null {
  if (!DIGGERS.has(c.templateId)) return null;
  const f = read(z)?.falls?.find((x) => x.sent === c.id && !x.digBy);
  return f ? [f.a, f.b] : null;
}

function clearFall(z: ZoneDO, w: Ways, f: Fall, how: "dug" | "settled"): void {
  openWay(z, f.a, f.b);
  w.falls = w.falls.filter((x) => x !== f);
  for (const room of [f.a, f.b]) {
    const dir = dirOf(z, room, room === f.a ? f.b : f.a);
    tell(z, room, how === "dug"
      ? `The last of the fallen rock is dragged aside, and the way ${dir ?? "through"} is open again.`
      : `The fallen rock ${side(dir)} shifts and settles with a long grinding, and a way opens over the top of it.`);
  }
}

function water(z: ZoneDO, w: Ways, now: number): void {
  const raining = wxPhase(z, "rain", RAIN_OVER) === "active";
  const was = w.level;
  if (raining && w.level < WATER_TOP && now - w.levelAt >= WATER_RISE_MS) { w.level++; w.levelAt = now; }
  else if (!raining && w.level > 0 && now - w.levelAt >= WATER_DRAIN_MS) { w.level--; w.levelAt = now; }
  else if (raining && w.level === WATER_TOP) w.levelAt = now; // the top holds while it rains
  // The low ways fill to the roof at the top, each one only if the cave still joins round it.
  const shut = w.level >= WATER_TOP ? [...FLOOD_SHUT_ROOMS].filter((r) => z.world!.rooms.has(r)) : [];
  const keep: string[] = [];
  for (const r of shut) {
    if (w.shut.includes(r) || mayFill(z, r, { ...w, shut: keep })) keep.push(r);
  }
  const filled = keep.filter((r) => !w.shut.includes(r));
  const drained = w.shut.filter((r) => !keep.includes(r));
  w.shut = keep;
  for (const r of filled) {
    tell(z, r, "The water comes up the last of the way to the roof. There is air only where you came in; the way out is the way you came.", "floodrise");
    for (const c of z.creatures.values()) if (c.roomId === r && !BREATHES_WATER.has(c.templateId)) c.nextWanderAt = Math.min(c.nextWanderAt, now);
  }
  for (const r of drained) tell(z, r, "The water drops away from the roof, and there is air over it again.", "flooddrain");
  if (w.level !== was) {
    // ONLY WHERE IT MOVES (2026-12-01): the wet rooms stop at the knee while the
    // low ways go on up, and every one of them was told rising, then going down,
    // with nothing changed in the words or the picture.
    const line = w.level > was ? "The water is rising. It comes in from the walls and the floor, brown with the wood's rain." : "The water is going down, slowly, leaving a line of silt on the rock where it stood.";
    // A low way below the roof is knee-deep like the rest; the top is only ever told as
    // it fills (2026-12-02: the Silted Pipe, kept open so the cave stays joined, was
    // told the water rose and drew it deeper while its words stayed at the knee).
    const depth = (_r: string, l: number) => Math.min(l, 2);
    for (const r of [...FLOOD_RISE_ROOMS, ...FLOOD_SHUT_ROOMS]) {
      if (filled.includes(r) || drained.includes(r) || depth(r, w.level) === depth(r, was)) continue;
      tell(z, r, line, w.level > was ? "floodrise" : "flooddrain");
    }
  }
}

// THE PICTURE MOVES WITH THE WATER (2026-12-05 audit): the tick told a room the
// water was rising and played the sound, but the depth rides only on the status
// frame, so whoever stood still went on seeing the old water until something
// else sent one. Each room whose depth or shut changed, read from the saved state
// before and after the tick, gets one status for everyone standing in it.
// The sounds stay in water(): one per real change, none for a knee-capped 2->3.
// state() edits a separate parse. Compare the two saved views only in
// occupied rooms, using exactly the same depth rules as the status frame.
function showFlood(z: ZoneDO, before: Ways | null): void {
  const after = read(z);
  if (before === after || !z.sessions) return;
  for (const s of z.sessions.values()) {
    const r = s.roomId;
    if (!FLOOD_SHUT_ROOMS.has(r) && !FLOOD_RISE_ROOMS.has(r)) continue;
    const was = shutAt(before, r), now = shutAt(after, r);
    if (was === now && depthAt(before, was) === depthAt(after, now)) continue;
    if (!z.outOfWorld(s)) z.sendStatus(s);
  }
}

/** Any slab that cuts a room off from the rest of the bottom floor slides back. */
function wholeFloor(z: ZoneDO, w: Ways, walk: PassageWalk): void {
  // Reopening replaces w.stone, leaving the original iteration order intact.
  for (const way of w.stone) {
    const [a, b] = way;
    if (searchPassage(z, a, b, walk.banned, way, STONE_ROOMS, walk)) continue;
    openWay(z, a, b);
    w.stone = w.stone.filter(([x, y]) => !(x === a && y === b));
    for (const room of [a, b]) {
      const dir = dirOf(z, room, room === a ? b : a);
      tell(z, room, `Stone grinds on stone, and the slab across the doorway ${side(dir)} draws back into the wall. The way is open.`);
    }
  }
}

// ---- THE HIDDEN WAYS' ROWS ----------------------------------------------------
type HiddenRow = ExitRow & { hidden: true };
const isHidden = (e: unknown): boolean => !!(e as { hidden?: boolean }).hidden;
/** The hidden passages as they lie now: each runs between two SQUARES of the floor,
 *  so a room that has moved takes the passages of the square it stands on. */
function hiddenWays(z: ZoneDO): [string, string, string][] {
  const at = read(z)?.at ?? {};
  return HIDDEN_WAYS.map(([x, d, y]) => [at[x] ?? x, d, at[y] ?? y]);
}
function hiddenOf(z: ZoneDO, a: string, b: string): [string, string, string] | undefined {
  return hiddenWays(z).find(([x, , y]) => (x === a && y === b) || (x === b && y === a));
}
function hiddenOpen(w: Ways, a: string, b: string): boolean {
  return (w.hidden ?? []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}
/** Draw a hidden passage open: a row each way, only while both sides are blank that way. */
function openHidden(z: ZoneDO, a: string, b: string): boolean {
  const h = hiddenOf(z, a, b);
  if (!h || !z.world!.rooms.has(h[0]) || !z.world!.rooms.has(h[2])) return false;
  const [x, dir, y] = h;
  const back = OPPOSITE_DIR[dir];
  const xs = z.world!.exits.get(x) ?? [], ys = z.world!.exits.get(y) ?? [];
  if (xs.some((e) => e.to_room === y && isHidden(e)) && ys.some((e) => e.to_room === x && isHidden(e))) return true; // already open
  if (xs.some((e) => e.dir === dir) || ys.some((e) => e.dir === back)) return false; // a crawl or a door stands there
  z.world!.exits.set(x, [...xs, { room_id: x, dir, to_room: y, key_item: null, hidden: true } as HiddenRow]);
  z.world!.exits.set(y, [...ys, { room_id: y, dir: back, to_room: x, key_item: null, hidden: true } as HiddenRow]);
  z.noteExitsChanged();
  return true;
}
function closeHidden(z: ZoneDO, a: string, b: string): void {
  let changed = false;
  for (const [x, y] of [[a, b], [b, a]]) {
    const list = z.world!.exits.get(x) ?? [];
    const keep = list.filter((e) => !(e.to_room === y && isHidden(e)));
    if (keep.length !== list.length) { z.world!.exits.set(x, keep); changed = true; }
  }
  if (changed) z.noteExitsChanged();
}
function hiddenDir(z: ZoneDO, room: string, other: string): string | undefined {
  const h = hiddenOf(z, room, other);
  return !h ? undefined : h[0] === room ? h[1] : OPPOSITE_DIR[h[1]];
}

function stone(z: ZoneDO, w: Ways, now: number): void {
  w.hidden ??= [];
  if (!w.stone.length && now < w.nextStoneAt) return;
  const walk = new PassageWalk(new Set(w.shut));
  if (w.stone.length) wholeFloor(z, w, walk);
  if (now < w.nextStoneAt) return;
  w.nextStoneAt = now + randInt(STONE_EVERY_MIN_MS, STONE_EVERY_MAX_MS);
  // THE FLOOR IS LAID OUT AGAIN AT EVERY SHIFT (2026-12-02). Hidden passages draw
  // back first, so the floor has ways round; then the slabs shut longest; then open
  // passages close and doorways shut across the rest, each only while every room on
  // the floor still reaches every other.
  const drawn: Way[] = [];
  for (const [a, , b] of hiddenWays(z)) {
    if (hiddenOpen(w, a, b) || !chance(HIDDEN_ODDS) || !openHidden(z, a, b)) continue;
    w.hidden.push([a, b]); drawn.push([a, b]);
    for (const room of [a, b]) tell(z, room, `Stone grinds on stone, and a slab draws back into the wall ${side(hiddenDir(z, room, room === a ? b : a))} where there was no doorway. A passage of the dressed stone runs on behind it.`);
  }
  // What was closed longest opens first, EVERY SHIFT (2026-12-01), and half of all
  // that is shut when that is more.
  const opening = w.stone.slice(0, Math.min(Math.max(STONE_MOVES, Math.ceil(w.stone.length / 2)), w.stone.length));
  for (const [a, b] of opening) {
    openWay(z, a, b);
    for (const room of [a, b]) {
      const dir = dirOf(z, room, room === a ? b : a);
      tell(z, room, `Stone grinds on stone, and the slab across the doorway ${side(dir)} draws back into the wall. The way is open.`);
    }
  }
  w.stone = w.stone.slice(opening.length);
  wholeFloor(z, w, walk);
  // The passages that were open before this shift close on a coin, each only if the floor stays whole without it.
  for (const [a, b] of [...w.hidden].sort(() => rand() - 0.5)) {
    if (drawn.some(([x, y]) => x === a && y === b) || !chance(HIDDEN_ODDS)) continue;
    if (!searchPassage(z, a, b, walk.banned, [a, b], STONE_ROOMS, walk)) continue;
    const dirs = [hiddenDir(z, a, b), hiddenDir(z, b, a)];
    closeHidden(z, a, b);
    w.hidden = w.hidden.filter(([x, y]) => !(x === a && y === b));
    [a, b].forEach((room, i) => tell(z, room, `Stone grinds on stone, and a slab slides out across the passage ${side(dirs[i])} and stops, flush with the wall. There is only wall there now.`));
  }
  const ways: Way[] = [];
  for (const a of STONE_ROOMS) for (const e of z.world!.exits.get(a) ?? []) {
    if (STONE_ROOMS.has(e.to_room) && a < e.to_room && !e.key_item && !(e as { crawl?: boolean }).crawl && !isHidden(e)) ways.push([a, e.to_room]); // a slab never closes a crawl, nor a hidden passage
  }
  const target = randInt(STONE_SHUT_MIN, STONE_SHUT_MAX);
  while (w.stone.length < target) {
    const free = ways.filter(way => {
      const [a, b] = way;
      return !w.stone.some(([x, y]) => x === a && y === b) && !opening.some(([x, y]) => x === a && y === b) && mayShutStone(z, way, walk);
    });
    if (!free.length) break;
    const [a, b] = pick(free);
    const dirA = dirOf(z, a, b), dirB = dirOf(z, b, a);
    closeWay(z, a, b);
    w.stone.push([a, b]);
    for (const [room, dir] of [[a, dirA], [b, dirB]] as const) {
      tell(z, room, `Stone grinds on stone, and a slab slides out of the wall across the doorway ${side(dir)} and stops, flush. The way is shut.`);
    }
  }
  moveRooms(z, w);
  for (const room of STONE_ROOMS) if (chance(0.3)) z.roomSound(room, "Somewhere {dir} stone moves on stone, long and heavy, and stops.", undefined, undefined, false, { act: "stoneshift" });
}

// ---- THE ROOMS MOVE ----------------------------------------------------------
// THE BOTTOM FLOOR'S ROOMS TRADE PLACES (rome, 2026-12-02: the slabs and passages
// changed the ways, but every room stayed on its square and the map never
// changed). At every shift a few pairs of rooms trade SQUARES: each takes the
// other's place on the map and every way in and out of it, so a room is found
// somewhere else and its neighbours are other rooms. The floor's shape never
// changes, only who stands where, so it stays whole.
//
// Every room on the floor but the three with a way off it (rome: the ways in
// and out stay put; 2026-12-02 he asked for more than the first 27). A move only
// slides a room, never turns it, so a room's own bearings stay true (skulls that
// face west, water running west); its words never place it on the floor, name a
// neighbour, or say where its doorways go. A room a fall, a slab, an open
// passage, silk or a crawl is touching waits for a later shift.
export const FIXED_ROOMS = new Set(["the-stair-foot", "the-sink-foot", "the-ring-of-nine"]);
export const SHIFTING_ROOMS = new Set([...STONE_ROOMS].filter((r) => !FIXED_ROOMS.has(r)));
export const ROOM_SWAPS = 2; // pairs of rooms that trade squares at each shift

/** The square a room stands on now (a square is named for the room first laid there). */
function squareOf(at: Record<string, string>, room: string): string {
  for (const [sq, r] of Object.entries(at)) if (r === room) return sq;
  return room;
}
/** A room nothing else on the floor is holding by its name just now. */
function freeToMove(z: ZoneDO, w: Ways, room: string): boolean {
  const world = z.world!;
  if (!world.rooms.has(room)) return false;
  if (w.stone.some(([a, b]) => a === room || b === room)) return false;
  if (w.falls.some((f) => f.a === room || f.b === room)) return false;
  if ((w.hidden ?? []).some(([a, b]) => a === room || b === room)) return false;
  for (const e of world.exits.get(room) ?? []) {
    if (e.key_item || !STONE_ROOMS.has(e.to_room) || (e as { crawl?: boolean }).crawl || isHidden(e)) return false;
  }
  return true;
}
/** Two rooms trade squares: every way into either now leads to the other, each
 *  takes the other's ways out and its place on the map. */
function swapRooms(z: ZoneDO, a: string, b: string, sources: Set<string>): void {
  const world = z.world!;
  for (const rid of sources) {
    const list = world.exits.get(rid);
    if (!list) continue;
    if (!list.some((e) => e.to_room === a || e.to_room === b)) continue;
    world.exits.set(rid, list.map((e) => e.to_room === a ? { ...e, to_room: b } : e.to_room === b ? { ...e, to_room: a } : e));
  }
  const la = world.exits.get(a) ?? [], lb = world.exits.get(b) ?? [];
  world.exits.set(a, lb.map((e) => ({ ...e, room_id: a })));
  world.exits.set(b, la.map((e) => ({ ...e, room_id: b })));
  const ra = world.rooms.get(a)!, rb = world.rooms.get(b)!;
  [ra.map_x, rb.map_x] = [rb.map_x, ra.map_x];
  [ra.map_y, rb.map_y] = [rb.map_y, ra.map_y];
  z.mapGrid = null;
  z.noteExitsChanged();
}
function moveRooms(z: ZoneDO, w: Ways): void {
  w.at ??= {};
  const data = z.events?.get("cave-work")?.data;
  const held = new Set<string>();
  if (data != null) {
    const work = parseCaveWork(data);
    if (!work) return; // no room moves while its construction record is unreadable
    for (const list of [work.silk, work.crawls]) {
      for (const { a, b } of list) { held.add(a); held.add(b); }
    }
  }
  const free = [...SHIFTING_ROOMS].filter((r) => !held.has(r) && freeToMove(z, w, r)).sort(() => rand() - 0.5);
  // Find incoming ways once, including one-way entries from other floors.
  // Moving rooms can exchange entire exit lists, so always revisit those
  // sources and read their current lists for each successive pair.
  const moving = free.slice(0, Math.min(free.length - free.length % 2, ROOM_SWAPS * 2));
  const sources = new Set(moving);
  if (moving.length) z.world!.exits.forEach((list, id) => {
    for (let i = 0; i < list.length; i++) {
      if (moving.includes(list[i].to_room)) { sources.add(id); break; }
    }
  });
  for (let i = 0; i + 1 < free.length && i < ROOM_SWAPS * 2; i += 2) {
    const a = free[i]!, b = free[i + 1]!;
    const sa = squareOf(w.at, a), sb = squareOf(w.at, b);
    swapRooms(z, a, b, sources);
    w.at[sa] = b; w.at[sb] = a;
    for (const r of [a, b]) {
      tell(z, r, "The floor shudders under you, and the whole room grinds through the stone, long and heavy, and stops. The ways out of it are not where they were.");
      for (const s of z.sessions?.values() ?? []) if (s.roomId === r) z.sendCtx(s);
    }
  }
  for (const [sq, r] of Object.entries(w.at)) if (sq === r) delete w.at[sq];
}
const laidOut = new WeakSet<object>();
/** A world freshly read from the database stands every room on its first square:
 *  put back the rooms that had moved, once, before anything walks the floor. */
export function applyLayout(z: ZoneDO): void {
  const world = z.world;
  if (!world || laidOut.has(world.exits)) return;
  laidOut.add(world.exits);
  const at = read(z)?.at;
  if (!at) return;
  const moved = Object.entries(at).filter(([sq, r]) => sq !== r && SHIFTING_ROOMS.has(sq) && SHIFTING_ROOMS.has(r) && world.rooms.has(sq) && world.rooms.has(r));
  // a saved layout that is not a clean trade of places is dropped, never half laid
  const squares = new Set(moved.map(([sq]) => sq)), rooms = new Set(moved.map(([, r]) => r));
  if (!moved.length || squares.size !== rooms.size || [...squares].some((sq) => !rooms.has(sq))) return;
  const occ = (id: string) => at[id] && squares.has(id) ? at[id]! : id;
  const authored = new Map(moved.map(([sq]) => [sq, world.exits.get(sq) ?? []]));
  const pos = new Map(moved.map(([sq]) => { const r = world.rooms.get(sq)!; return [sq, { x: r.map_x, y: r.map_y }] as const; }));
  for (const [rid, list] of world.exits) {
    if (squares.has(rid) || !list.some((e) => squares.has(e.to_room))) continue;
    world.exits.set(rid, list.map((e) => ({ ...e, to_room: occ(e.to_room) })));
  }
  for (const [sq, r] of moved) {
    world.exits.set(r, authored.get(sq)!.map((e) => ({ ...e, room_id: r, to_room: occ(e.to_room) })));
    const room = world.rooms.get(r)!, p = pos.get(sq)!;
    room.map_x = p.x; room.map_y = p.y;
  }
  z.mapGrid = null;
  z.noteExitsChanged();
}

// ---- WHAT THE REST OF THE GAME ASKS --------------------------------------------

/** Every way a fall or a slab blocks now, with its doorway's direction from each side
 *  (read from the doorway record, not from whatever exit stands there). After a
 *  restart the closures are put back first, so a crawl through one finds it blocked. */
export interface Blocked { a: string; b: string; dirA: string; dirB: string; kind: "fall" | "slab" }
export function blockedWays(z: ZoneDO): Blocked[] {
  const w = read(z);
  if (!w || !z.world) return [];
  for (const f of w.falls ?? []) closeWay(z, f.a, f.b);
  for (const [a, b] of w.stone ?? []) closeWay(z, a, b);
  const out: Blocked[] = [];
  const add = (a: string, b: string, kind: Blocked["kind"]) => {
    const dirA = dirOf(z, a, b), dirB = dirOf(z, b, a);
    if (dirA && dirB) out.push({ a, b, dirA, dirB, kind });
  };
  for (const f of w.falls ?? []) add(f.a, f.b, "fall");
  for (const [a, b] of w.stone ?? []) add(a, b, "slab");
  return out;
}

/** Walking into a slab with no crawl round it: it is shut, said so. */
export function slabLine(z: ZoneDO, roomId: string, dir: string): string | null {
  for (const [a, b] of read(z)?.stone ?? []) {
    const other = a === roomId ? b : b === roomId ? a : null;
    if (other && dirOf(z, roomId, other) === dir) return `A slab of the dressed stone stands across the doorway ${dir}, flush with the wall. There is no way through.`;
  }
  return null;
}

let parsedFor = "", parsed: Ways | null = null;
/** The saved state, read once per change (asked on every creature step). */
function read(z: ZoneDO): Ways | null {
  const data = z.events?.get("cave-ways")?.data;
  if (!data) return null;
  if (data !== parsedFor) { parsedFor = data; try { parsed = JSON.parse(data) as Ways; } catch { parsed = null; } }
  return parsed;
}

/** How deep the risen water stands in a room (0-3), for the picture and the words. */
export function waterIn(z: ZoneDO, roomId: string): number {
  if (!FLOOD_SHUT_ROOMS.has(roomId) && !FLOOD_RISE_ROOMS.has(roomId)) return 0;
  const w = read(z);
  return depthAt(w, shutAt(w, roomId));
}

function depthAt(w: Ways | null, shut: boolean): number {
  const level = w?.level ?? 0;
  // the top only in a low way the water has actually shut (floodShut); one kept open stands at the knee
  return shut ? level : Math.min(level, 2);
}

/** A room full to the roof: nobody goes in (they may always come out). */
export function floodShut(z: ZoneDO, roomId: string): boolean {
  if (!FLOOD_SHUT_ROOMS.has(roomId)) return false;
  return shutAt(read(z), roomId);
}

function shutAt(w: Ways | null, roomId: string): boolean {
  return FLOOD_SHUT_ROOMS.has(roomId) && (w?.shut?.includes(roomId) ?? false);
}

/** The rooms full to the roof just now (routes.ts counts no way through them). */
export function floodShutRooms(z: ZoneDO): string[] {
  const shut = read(z)?.shut ?? [];
  return bridge.wathShut(z, WATH) ? [...shut, WATH] : shut; // ...and the ford the river is over (bridge.ts)
}
/** Whether this creature breathes water, and so may go where it stands to the roof. */
export function breathesWater(c: Creature): boolean { return BREATHES_WATER.has(c.templateId); }
/** May a creature step into this room? (Not into one full of water, unless it breathes it.) */
export function creatureMayEnter(z: ZoneDO, c: Creature, roomId: string): boolean {
  return BREATHES_WATER.has(c.templateId) || !(floodShut(z, roomId) || bridge.wathShut(z, roomId));
}

/** The lines a look adds: a choked way, a closed slab, standing water. */
export function lookLines(z: ZoneDO, roomId: string): string[] {
  const w = read(z);
  if (!w) return [];
  const out: string[] = [];
  for (const f of w.falls ?? []) {
    const other = f.a === roomId ? f.b : f.b === roomId ? f.a : null;
    if (!other) continue;
    const dir = dirOf(z, roomId, other);
    out.push(`${LORE_LINE}The way ${dir ?? "through"} has collapsed on the other side, choked to the roof with fallen rock.`); // the lore look, as the sky and weather wear it
  }
  for (const [a, b] of w.stone ?? []) {
    const other = a === roomId ? b : b === roomId ? a : null;
    if (!other) continue;
    const dir = dirOf(z, roomId, other);
    out.push(`A slab of the dressed stone stands across the doorway ${side(dir)}, flush with the wall.`);
  }
  for (const [a, b] of w.hidden ?? []) {
    const other = a === roomId ? b : b === roomId ? a : null;
    if (other) out.push(`A slab stands drawn back into the wall ${side(hiddenDir(z, roomId, other))}, and a passage of the dressed stone runs on behind it.`);
  }
  // THE WAY ON IS UNDER WATER, AND THE ROOM YOU STAND IN SAYS SO (2026-12-07:
  // Wind Crawl listed north with Silted Pipe full to the roof, and only the step
  // told you). The same test the step uses, said in the room's words; the way
  // stays in the list, because it is still there.
  for (const e of z.world!.exits.get(roomId) ?? []) {
    if (floodShut(z, e.to_room)) out.push(`${LORE_LINE}The way ${e.dir} goes down into black water standing to the roof, with no air over it.`);
  }
  const level = waterIn(z, roomId);
  if (floodShut(z, roomId)) out.push(LORE_LINE + "The water is up to the roof all but a hand's breadth. The only air is where you came in.");
  else if (level >= 2) out.push(LORE_LINE + "The wood's rain has come down into the cave, and the water stands over the floor here above the knee.");
  else if (level === 1) out.push(LORE_LINE + "The wood's rain has come down into the cave, and the water stands over the floor here a hand deep.");
  return out;
}

/** Walking into a choked way: it has collapsed, said so, not "no way" (2026-11-27). */
export function fallenLine(z: ZoneDO, roomId: string, dir: string): string | null {
  for (const f of read(z)?.falls ?? []) {
    const other = f.a === roomId ? f.b : f.b === roomId ? f.a : null;
    if (other && dirOf(z, roomId, other) === dir) return `The way ${dir} has collapsed on the other side. Fallen rock fills it to the roof, and there is no getting through.`;
  }
  return null;
}

/** The line a person gets walking into a room full of water. */
export function shutLine(dir: string): string {
  return `The way ${dir} is under water. It is up to the roof there, and there is no air over it. It will go down when the rain stops.`;
}
