// CREATURES CHANGE THE WORLD (rome, 2026-11-28; the list, creature by creature,
// is mobs-change-the-world.md at the repo root). Each job here changes
// something the world already keeps, and killing the creature stops it.
//
// THE FISH. Every fishing water holds FISH_POOL_CATCHES catches and rests
// FISH_POOL_REST_MS once emptied (verbs.cmdFish). The heron, the seal, the
// conger and the ford-eel live on some of those waters and fish them too: while
// one is there, its catches go, and the water empties sooner for whoever brings
// a line. Kill it, or drive it off, and the water is yours again.
import type { ZoneDO } from "./zone";
import { chance } from "./rng";
import { FISHING_ROOMS, FISH_POOL_CATCHES, FISH_POOL_REST_MS, WALKING_DEAD, DROWNERS, SENTINELS, BEAR_CAVES, OUTDOOR_ROOMS } from "./zone-data";
import { randInt } from "./rng";
import * as events from "./events";
import * as grass from "./grass";

export const WORK_CHECK_MS = 60_000;      // the world looks once a minute
export const FISH_TAKE_ODDS = 1 / 8;      // per look, per fish-eater on a water: a catch about every eight minutes
// What each one looks like taking a fish, for whoever is standing there.
export const FISH_EATERS: Record<string, string> = {
  "grey-heron": "The heron's head goes down into the water like a dropped spear, and comes up with a fish held crosswise in its bill. It swallows it whole.",
  "grey-seal": "The seal goes under without a ripple and comes up a little way off with a fish, and eats it with its head back.",
  "conger": "The conger's head comes out of the stone, the water swirls once, and the head goes back in with something silver.",
  "ford-eel": "The eel turns in the shallows after something small and silver, and has it.",
  // their rare bloods fish the same waters (2026-12-03): a rare one never leaves a pool richer
  "bull-seal": "The bull seal goes under heavily and comes up a little way off with a fish crosswise in its jaws, and eats it with its head back.",
  "old-conger": "The old conger's head comes out of the stone, the water swirls once, and the head goes back in with something silver.",
  "silver-eel": "The silver eel turns in the shallows after something small and bright, and has it.",
};

// THE VERDIGRIS. "Where it touches, metal blooms and flakes." Steel left lying
// on the floor of a room the verdigris-thing is standing in rusts this many times
// the floor's own rate (zone.rustFloors, FLOOR_RUST_PER_HOUR). Killed, the floor
// goes back to the ordinary rust.
export const VERDIGRIS = "verdigris-thing";
export const VERDIGRIS_FLOOR_MULT = 6;

/** The rooms a living verdigris-thing is standing in now. */
export function verdigrisRooms(z: ZoneDO): Set<string> {
  const out = new Set<string>();
  for (const c of z.creatures.values()) if (c.templateId === VERDIGRIS && c.hp > 0) out.add(c.roomId);
  return out;
}

// THE CANTOR'S SONG. "The choir was never meant to sing alone." When a
// marrow-cantor wakes to you it sings, and the walking dead within
// CANTOR_CALL_STEPS rooms on the same ground come to the song: they walk to its
// room (walkingTo) and take you up when they get there. Not the drowned (they
// hold their water), the guards or the kings. Arriving, each one takes up the
// fight with whoever the song was for, if they are still there; the call is
// forgotten after CANTOR_CALL_MS. Killed, the deep stays quiet.
export const CANTOR = "marrow-cantor";
export const CANTOR_CALL_STEPS = 4;
export const CANTOR_CALL_MS = 3 * 60_000;
// Who each called one is coming for. In memory: a deploy forgets a song, as it should.
const answering = new Map<string, { roomId: string; pubkey: string; until: number }>();
const CANTOR_SINGS = "Its jaw works, and a note comes out of the open wire of it, thin and high, and holds. Somewhere off in the dark, something answers.";
const CANTOR_HEARD = "A single high note is sung {dir}, and held, and something else answers it.";

/** The song: the dead within earshot walk to the cantor's room. How many came. */
export function cantorSings(z: ZoneDO, cantor: { id: string; roomId: string; target?: string | null }, now: number, forPubkey?: string): number {
  const world = z.world;
  if (!world) return 0;
  const band = z.bandOf(cantor.roomId);
  const near = z.nearby(cantor.roomId, CANTOR_CALL_STEPS);
  let came = 0;
  for (const c of z.creatures.values()) {
    if (c.id === cantor.id || c.target || c.hp <= 0 || c.roomId === cantor.roomId) continue;
    if (!WALKING_DEAD.has(c.templateId) || DROWNERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
    if (world.mobTemplates.get(c.templateId)?.is_boss) continue;
    if (!near.has(c.roomId) || z.bandOf(c.roomId) !== band) continue;
    c.walkingTo = cantor.roomId;
    const pk = forPubkey ?? cantor.target ?? undefined;
    if (pk) answering.set(c.id, { roomId: cantor.roomId, pubkey: pk, until: now + CANTOR_CALL_MS });
    c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(1000, 4000));
    came++;
  }
  z.roomFeed(cantor.roomId, CANTOR_SINGS, undefined, false);
  z.roomSound(cantor.roomId, CANTOR_HEARD, undefined, undefined, false, { mob: CANTOR, act: "call" });
  return came;
}

// THE BEAR'S MARKS. The trees just outside a bear cave are clawed while a living
// brown bear has that cave for its home. Bears change caves, and the marks go
// with them: a cave with no bear in it has none. Only words, by rome's choice.
export const BEAR = "brown-bear";
export const CLAW_LINE = "Long claw marks score the bark of the trees here, four to a stroke and higher than you can reach, and the wood in them is pale and fresh.";

/** The bear caves a living brown bear calls home now. */
function bearHomes(z: ZoneDO): Set<string> {
  const out = new Set<string>();
  for (const c of z.creatures.values()) if (c.templateId === BEAR && c.hp > 0 && c.home && BEAR_CAVES.includes(c.home)) out.add(c.home);
  return out;
}

/** The lines a look at this room adds for the creatures' work. */
export function lookLines(z: ZoneDO, roomId: string): string[] {
  const world = z.world;
  if (!world || !OUTDOOR_ROOMS.has(roomId)) return [];
  const out: string[] = [];
  if (grass.isGrassRoom(z, roomId) && grass.isRooted(z, roomId, Date.now())) out.push(ROOTED_LINE);
  const homes = bearHomes(z);
  if (homes.size && (world.exits.get(roomId) ?? []).some((e) => homes.has(e.to_room))) out.push(CLAW_LINE);
  return out;
}

// THE COOK. "Lays out what nobody will eat." In the Drowned Kitchens he lays a strip
// of salt-fish out, never more than COOK_LAID on the floor. It is food the rats
// and the crawlers will come to eat off the stones, and a wanderer can take it.
// Killed, nothing more is laid, and what draws the rats is gone.
export const COOK = "the-cook";
export const COOK_ROOM = "the-drowned-kitchens";
export const COOK_DISH = "salt-fish";
export const COOK_LAID = 2;
export const COOK_ODDS = 1 / 10;          // per look while he is in the kitchens
const COOK_LINE = "The cook sets his pot down and lays a strip of salt-fish out on the edge of the trough, square and neat, for a garrison that is not coming.";

// THE GULL. "A bill built for opening things." Food left lying where a great gull is
// does not stay there: it comes down on it and has it, hungry or not.
export const GULL = "great-gull";
export const GULLS = new Set([GULL, "black-backed-gull"]); // the black-back comes down on it too (2026-12-03)
export const GULL_ODDS = 1 / 3;

// THE BOARS. "It stops rooting." Where a boar feeds on a grazing room under the
// sky it turns the earth over, and the grass there comes back twice as fast for
// the next six hours (grass.root). Hunted out, the furrows go back to sward.
export const BOARS = new Set(["wild-boar", "old-boar"]);
export const ROOT_ODDS = 1 / 6;
export const ROOTED_LINE = "The ground here has been rooted up, the earth turned over in long rough furrows, and the grass is coming back green through it.";

let lastLookAt = 0;

/** One catch out of a water, as a cast line takes one. False when the water is fished out. */
export function takeCatch(z: ZoneDO, roomId: string, now: number): boolean {
  let pool = z.fishStock.get(roomId);
  if (!pool || (pool.left <= 0 && now >= pool.at)) pool = { left: FISH_POOL_CATCHES, at: 0 };
  if (pool.left <= 0) return false;
  pool.left -= 1;
  if (pool.left <= 0) pool.at = now + FISH_POOL_REST_MS;
  z.fishStock.set(roomId, pool);
  return true;
}

/** Every beat: the dead that came to a song join its fight when they get there. */
function answerSongs(z: ZoneDO, now: number): void {
  for (const [id, a] of answering) {
    const c = z.creatures.get(id);
    if (!c || now > a.until || c.hp <= 0) { answering.delete(id); continue; }
    if (c.roomId !== a.roomId || c.target) continue;
    const s = [...z.sessions.values()].find((x) => x.pubkey === a.pubkey);
    answering.delete(id);
    if (!s || s.roomId !== c.roomId || !z.reachable(s)) continue;
    c.target = s.pubkey;
    if (!s.target) s.target = c.id;
    const name = z.world?.mobTemplates.get(c.templateId)?.name ?? "something";
    z.send(s, `${name.charAt(0).toUpperCase() + name.slice(1)} comes in out of the dark to the song, and turns on you.`);
    z.roomFeed(c.roomId, `${name.charAt(0).toUpperCase() + name.slice(1)} comes in to the song and turns on ${s.name}.`, s.pubkey, false);
  }
}

/** The creatures at their work: the song's answer every beat, the rest once a minute. */
export function tick(z: ZoneDO, now: number): void {
  if (answering.size) answerSongs(z, now);
  if (now - lastLookAt < WORK_CHECK_MS) return;
  lastLookAt = now;
  if (!z.world) return;
  for (const c of z.creatures.values()) {
    const line = FISH_EATERS[c.templateId];
    // a bird up in the air is in no room and takes nothing from one (B56)
    if (!line || !FISHING_ROOMS.has(c.roomId) || c.target || c.asleep || c.hp <= 0 || c.aloft !== undefined) continue;
    if (events.frozen(z, c.roomId) || !chance(FISH_TAKE_ODDS)) continue;
    if (takeCatch(z, c.roomId, now)) z.roomFeed(c.roomId, line, undefined, false);
  }
  for (const c of z.creatures.values()) {
    if (c.hp <= 0 || c.target || c.asleep || c.aloft !== undefined) continue;
    if (c.templateId === COOK) cookLays(z, c.roomId);
    else if (GULLS.has(c.templateId)) gullTakes(z, c.roomId, c.templateId);
    else if (BOARS.has(c.templateId) && grass.isGrassRoom(z, c.roomId) && chance(ROOT_ODDS)) grass.root(z, c.roomId, now);
  }
}

/** The cook at the trough: salt-fish laid out, never more than COOK_LAID. */
export function cookLays(z: ZoneDO, roomId: string): boolean {
  if (roomId !== COOK_ROOM || !chance(COOK_ODDS)) return false;
  const floor = z.ground.get(roomId) ?? [];
  if (floor.filter((id) => id === COOK_DISH).length >= COOK_LAID) return false;
  z.ground.set(roomId, [...floor, COOK_DISH]);
  z.stampFresh(roomId, COOK_DISH);
  z.roomFeed(roomId, COOK_LINE, undefined, false);
  z.refreshRoomCtx(roomId);
  return true;
}

/** The gull at food left lying: it comes down on it and has it. */
export function gullTakes(z: ZoneDO, roomId: string, gull: string = GULL): boolean {
  if (!chance(GULL_ODDS)) return false;
  const world = z.world!;
  const floor = z.ground.get(roomId) ?? [];
  const idx = floor.findIndex((id) => world.itemTemplates.get(id)?.lure);
  if (idx === -1) return false;
  const [taken] = floor.splice(idx, 1);
  z.roamed.delete(`${taken}@${roomId}`);
  const name = world.itemTemplates.get(taken)?.name ?? "it";
  z.roomFeed(roomId, `${gull === GULL ? "A great gull" : "A black-backed gull"} comes down on ${name}, opens it with two blows of its bill, and has it.`, undefined, false);
  z.refreshRoomCtx(roomId);
  return true;
}
