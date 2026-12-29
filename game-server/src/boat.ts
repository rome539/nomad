// THE LAKE'S BOAT (2026-12-22; new-countries-plan.md, "What there is to do"). There is
// one, it takes four, and it is wherever it was left. The open water can only be crossed in it,
// and it is the only way onto the island dry. The second water, below the dam, has one of its
// own (2026-12-26): nobody has carried a boat over the bank between them. Each keeps to its water.
//
//   going    step onto the water where the boat is, and it takes you. Whoever is rowing
//            picks the way; everybody else aboard goes too
//   aboard   on land you say so (`board`) and wait for somebody to row
//   ashore   step off at a landing and the boat stays there
//   no boat  from the island or the Bare Rock you can swim for it. It costs, and never kills
//   adrift   nobody in it: it comes back by itself to where it was last tied up
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { hpLabel } from "./util";
import { LAKE_WATER, PLACES_GROUND } from "./north-places";
import { soak } from "./cough";
import * as lore from "./lore";
import { iced } from "./lake-ice"; // frozen over, it is ground, and the boat is fast in it
import { drowned } from "./lake";
import { LOWER_LAKE } from "./north-far";
import * as load from "./boat-load"; // what is lying in the bottom of it

const WATER = new Set(LAKE_WATER);
const ISLAND = new Set([...PLACES_GROUND.island!].filter((r) => r !== "the-bare-rock"));
const HOME = "the-north-landing";
/** A water and the boat that is on it. `shore`: where it can be tied up. */
export interface Lake { key: string; home: string; water: Set<string>; shore: Set<string> }
const LOW = new Set(LOWER_LAKE);
export const MIDDLE: Lake = { key: "boat", home: HOME, water: new Set(LAKE_WATER.filter((r) => !LOW.has(r))), shore: new Set([...ISLAND, "the-bare-rock", HOME, "the-south-landing", "the-boat-keepers-house"]) };
export const LOWER: Lake = { key: "boat-low", home: "the-walls-end", water: LOW, shore: new Set(["the-walls-end", "the-south-landing", "below-the-dam"]) };
const LAKES = [MIDDLE, LOWER];
/** The water a room is in or on; the South Landing has one on each side of it, and is the first's. */
export const lakeOf = (room: string): Lake => LOWER.water.has(room) || (LOWER.shore.has(room) && !MIDDLE.shore.has(room)) ? LOWER : MIDDLE;
export const SEATS = 4;
export const ADRIFT_MS = 3 * 60_000;        // empty on the water, before it fetches up
export const LEFT_OUT_MS = 10 * 60_000;     // empty at the island with nobody there to want it
const SURE_MS = 30_000;                       // to say `swim` a second time
export const SWIM_COST = 0.4;                 // of your whole health, and never the last of it

type Boat = { at: string; tied: string; empty?: number }; // tied: the last landing. empty: since when nobody has had it
const aboard = new WeakMap<ZoneDO, Map<Lake, Set<string>>>();          // sitting in it on land, waiting
const swims = new WeakMap<Session, number>();
const crew = (z: ZoneDO, l: Lake): Set<string> => { let m = aboard.get(z); if (!m) { m = new Map(); aboard.set(z, m); } let c = m.get(l); if (!c) { c = new Set(); m.set(l, c); } return c; };

/** What it is called: the second water's is a punt. */
const named = (l: Lake): string => l === LOWER ? "punt" : "boat";
export const onWater = (room: string): boolean => WATER.has(room);
export function boat(z: ZoneDO, l: Lake = MIDDLE): Boat {
  try { const b = JSON.parse(z.events?.get(l.key)?.data ?? "null") as Boat | null; if (b && z.world!.rooms?.has(b.at)) return b; } catch { /* as it was at the start */ }
  return { at: l.home, tied: l.home };
}
/** The boat that is in this room, if one is: out on its water, or tied up here. `arg`: which of two is meant. */
export const boatIn = (z: ZoneDO, room: string, arg = ""): Lake | undefined => {
  const here = LAKES.filter((l) => boat(z, l).at === room);
  if (/\bpunt\b/.test(arg)) return here.find((l) => l === LOWER);
  if (/\bthe boat\b|^boat$/.test(arg) && here.includes(MIDDLE)) return MIDDLE;
  return here.find((l) => inBoat(z, l).length) ?? here[0]; // of two at one landing, the one with somebody in it
};
function keep(z: ZoneDO, l: Lake, b: Boat): void {
  z.events.set(l.key, { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(b) });
  z.markSimDirty();
}
const lakeThere = (z: ZoneDO): boolean => z.world!.rooms?.has(HOME);
const present = (z: ZoneDO, room: string): Session[] => [...z.sessions.values()].filter((s) => s.roomId === room && !z.outOfWorld(s));
/** How a loose thing lies in this room: in the bottom of the boat, out on the water in it. */
export const lies = (z: ZoneDO, room: string, item: string): string => {
  if (!WATER.has(room) || iced(z) || boat(z, lakeOf(room)).at !== room || !load.aboard(z, room, item)) return "lies here";
  return `lies in the bottom of the ${named(lakeOf(room))}`;
};
/** Where a body is kept (body.ts), and where that is now. On the water it is the boat it lies in,
 *  by the boat's own name; one that fell on the ice, and the ice has gone, is in at the landing. */
export const bodyKey = (z: ZoneDO, room: string): string => WATER.has(room) && !iced(z) && boat(z, lakeOf(room)).at === room ? lakeOf(room).key : room;
export const bodyRoom = (z: ZoneDO, key: string): string => {
  const l = LAKES.find((k) => k.key === key);
  if (l) return boat(z, l).at;
  return WATER.has(key) && !iced(z) && boat(z, lakeOf(key)).at !== key ? dock(z, lakeOf(key)) : key;
};
/** The landing this boat goes home to: where it was last tied, unless that is under the lake again. */
const dock = (z: ZoneDO, l: Lake): string => { const { tied } = boat(z, l); return drowned(z, tied) ? l.home : tied; };
/** Who is in it: everybody, on the water; on land, those who have said so. */
export function inBoat(z: ZoneDO, l: Lake = MIDDLE): Session[] {
  const at = boat(z, l).at, here = present(z, at);
  if (onWater(at)) return here;
  const c = crew(z, l);
  for (const pk of [...c]) if (!here.some((s) => s.pubkey === pk)) c.delete(pk); // they got out and walked off
  return here.filter((s) => c.has(s.pubkey));
}

/** That way is water, and there is no boat here to take you. */
export const noBoat = (z: ZoneDO, from: string, to: string): boolean => WATER.has(to) && !iced(z) && boat(z, lakeOf(to)).at !== from;

/** A step onto the water. True: refused, and told why. */
export function bars(z: ZoneDO, s: Session, to: string): boolean {
  if (!WATER.has(to) || iced(z)) return false;
  const from = s.roomId, l = lakeOf(to);
  if (noBoat(z, from, to)) {
    z.send(s, `That way is the lake, and the ${named(l)} is not here.${ISLAND.has(from) || from === "the-bare-rock" ? " (you could swim)" : ""}`, "dmgin");
    return true;
  }
  if (!WATER.has(from) && !inBoat(z, l).includes(s) && inBoat(z, l).length >= SEATS) {
    z.send(s, "There are four in it already, and the water is an inch off the top board. It will not take you as well.");
    return true;
  }
  return false;
}

/** Somebody has stepped: if it was the boat that took them, it and everybody in it come too. */
export function walked(z: ZoneDO, s: Session, from: string): void {
  const to = s.roomId;
  if (iced(z) || (!WATER.has(from) && !WATER.has(to))) { for (const l of LAKES) crew(z, l).delete(s.pubkey); return; }
  const l = lakeOf(WATER.has(to) ? to : from), b = boat(z, l);
  if (b.at !== from) return;
  const others = (WATER.has(from) ? present(z, from) : inBoat(z, l)).filter((o) => o !== s);
  const ashore = !WATER.has(to);
  if (ashore || !others.length) crew(z, l).clear();
  keep(z, l, { at: to, tied: ashore ? to : WATER.has(from) ? b.tied : from });
  const brought = WATER.has(from) && load.shift(z, from, to);
  z.send(s, WATER.has(from) ? (ashore ? `The ${named(l)} comes in and touches. You step out, and make it fast.${brought ? ONTO_BANK : ""}` : "You lean on the oars, and the lake goes by.") : `You step down into the ${named(l)}, push off, and take the oars.`);
  for (const o of others) carry(z, o, s, from, to, ashore, l, brought);
  z.refreshRoomCtx(from);
  z.refreshRoomCtx(to);
}
/** A map goes on being drawn, whoever has the oars, and whether or not there is a boat. */
export const inks = (z: ZoneDO, s: Session): void => { lore.inkRooms(z, s).catch((e) => console.error("ink", e)); };
const ONTO_BANK = " What was lying in the bottom of it is put up on the bank.";
/** Taken along, as the ferryman takes a man: moved, and shown where he is. */
function carry(z: ZoneDO, o: Session, rower: Session, from: string, to: string, ashore: boolean, l: Lake, brought: boolean): void {
  o.target = null;
  for (const c of z.creatures.values()) if (c.target === o.pubkey && c.roomId === from) c.target = null; // what was after them is behind them
  o.roomId = to;
  o.movedAt = Date.now();
  z.sendStatus(o);
  z.send(o, ashore ? `${rower.name} brings the ${named(l)} in, and you all get out.${brought ? ONTO_BANK : ""}` : `${rower.name} rows.`);
  z.send(o, z.enterDescribe(o));
  inks(z, o);
}

/** `board`, `get in the boat`, and getting out again. True when it was the boat that was meant. */
export function boards(z: ZoneDO, s: Session, arg: string, out = false): boolean {
  if (!lakeThere(z)) return false;
  const mine = LAKES.find((k) => crew(z, k).has(s.pubkey) && boat(z, k).at === s.roomId);
  const l = out && mine ? mine : boatIn(z, s.roomId, arg), asked = /\b(boat|punt)\b/.test(arg);
  if (!l) {
    if (!asked || !LAKESIDE.has(s.roomId)) return false;
    z.send(s, /\bpunt\b/.test(arg) ? "The punt is not here." : "The boat is not here.");
    return true;
  }
  const at = s.roomId;
  if (iced(z)) { z.send(s, `The ${named(l)} is fast in the ice, right up to the second board. It would be a place to sit.`); return true; }
  if (onWater(at)) { z.send(s, out ? "There is nothing under you but the lake. Row to a landing." : "You are in it."); return true; }
  const c = crew(z, l);
  if (out) {
    if (!c.delete(s.pubkey)) return false;
    z.send(s, `You get out of the ${named(l)} again.`);
    z.roomFeed(at, `${s.name} gets out of the ${named(l)}.`, s.pubkey, false);
    return true;
  }
  if (inBoat(z, l).includes(s)) { z.send(s, "You are sitting in it already. It goes when somebody rows."); return true; }
  if (inBoat(z, l).length >= SEATS) { z.send(s, "There are four in it already."); return true; }
  if (mine) crew(z, mine).delete(s.pubkey); // out of the one and into the other
  c.add(s.pubkey);
  z.send(s, `You get down into the ${named(l)} and find a seat. It goes when somebody rows out.`);
  z.roomFeed(at, `${s.name} gets into the ${named(l)} and sits down.`, s.pubkey, false);
  z.refreshRoomCtx(at);
  return true;
}
const LAKESIDE = new Set([...MIDDLE.shore, ...LOWER.shore]);

/** `swim`, from the island or the rock, with no boat to be had. True when it was that. */
export function swim(z: ZoneDO, s: Session, now = Date.now()): boolean {
  const rock = s.roomId === "the-bare-rock";
  if (!lakeThere(z) || (!rock && !ISLAND.has(s.roomId))) return false;
  if (s.roomId === "the-island-house") return false; // not off the hearthrug
  if (iced(z)) { z.send(s, "There is nothing to swim in. It is ice from here to the shore."); return true; }
  if (boat(z).at === s.roomId) { z.send(s, "The boat is tied up right in front of you."); return true; }
  if (z.inCombat(s)) { z.send(s, "Not with something trying to kill you."); return true; }
  if (now - (swims.get(s) ?? 0) > SURE_MS) {
    swims.set(s, now);
    z.send(s, "It is a long way, and the lake is as cold as a key. You could do it. You would not be good for much at the other end. (swim again to go)");
    return true;
  }
  swims.delete(s);
  const to = rock ? "the-south-landing" : HOME, from = s.roomId;
  const lost = Math.min(s.hp - 1, Math.round(s.maxHp * SWIM_COST));
  s.hp -= lost;
  s.resting = false;
  soak(s, now);
  z.roomFeed(from, `${s.name} wades out off the rocks, and swims.`, s.pubkey, false);
  land(z, s, to, `You go in. After a while there is no island behind you and no shore in front, only the next stroke. Then there are stones under your hands. [${hpLabel(s.hp, s.maxHp)}]`);
  z.roomFeed(to, `${s.name} comes up out of the lake on hands and knees.`, s.pubkey, false);
  return true;
}
function land(z: ZoneDO, s: Session, to: string, line: string): void {
  const from = s.roomId;
  s.target = null;
  s.roomId = to;
  s.movedAt = Date.now();
  z.sendStatus(s);
  z.send(s, line);
  z.send(s, z.enterDescribe(s));
  inks(z, s);
  z.refreshRoomCtx(from);
  z.refreshRoomCtx(to);
}

const lookedAt = new WeakMap<ZoneDO, number>();
export function beat(z: ZoneDO, now: number): void {
  if (now - (lookedAt.get(z) ?? 0) < 2_000 || !z.events || !lakeThere(z) || iced(z)) return;
  lookedAt.set(z, now);
  for (const l of LAKES) if (z.world!.rooms.has(l.home)) adrift(z, l, now);
}
function adrift(z: ZoneDO, l: Lake, now: number): void {
  const b = boat(z, l);
  if (drowned(z, b.at)) { keep(z, l, { at: l.home, tied: l.home }); z.refreshRoomCtx(l.home); return; } // the dam is mended, and that landing is under the lake
  // Out on the lake with no boat under you: it went on without you while you were away.
  for (const s of [...z.sessions.values()]) {
    if (!l.water.has(s.roomId) || s.roomId === b.at || s.hp <= 0 || !z.reachable(s)) continue;
    soak(s, now);
    land(z, s, dock(z, l), `The ${named(l)} has gone from under you. You swim, and it is further than it looked, and you come up on the stones at the landing.`);
  }
  // Nothing lies on open water: what has no boat under it comes in to the landing.
  const bank = dock(z, l);
  for (const room of l.water) if (room !== b.at && load.shift(z, room, bank)) {
    z.roomFeed(bank, "The lake has brought something in, and left it along the edge.", undefined, false);
    z.refreshRoomCtx(room);
    z.refreshRoomCtx(bank);
  }
  const out = ISLAND.has(b.at) || b.at === "the-bare-rock";
  if (!WATER.has(b.at) && !out) return;                                        // tied up at the shore: it stays
  const wanted = present(z, b.at).length > 0 || (ISLAND.has(b.at) && [...ISLAND].some((r) => present(z, r).length > 0));
  if (wanted) { if (b.empty !== undefined) keep(z, l, { ...b, empty: undefined }); return; }
  if (b.empty === undefined) { keep(z, l, { ...b, empty: now }); return; }
  if (now - b.empty < (out ? LEFT_OUT_MS : ADRIFT_MS)) return;
  const to = out ? HOME : bank, was = b.at;
  keep(z, l, { at: to, tied: to });
  if (WATER.has(was)) load.shift(z, was, to); // and whatever is lying in it
  if (out) z.roomFeed(was, "The boat has worked its rope off the ring. It is a good way out, and going.", undefined, false);
  z.roomFeed(to, `The ${named(l)} comes in off the lake with nobody in it, and knocks against the stones, and stays.`, undefined, false);
  z.refreshRoomCtx(was);
  z.refreshRoomCtx(to);
}

export function lookLines(z: ZoneDO, room: string): string[] {
  if (!LAKESIDE.has(room) && !WATER.has(room)) return [];
  const here = LAKES.filter((l) => boat(z, l).at === room), low = here.includes(LOWER);
  if (iced(z)) return here.map((l) => `${l === LOWER ? "The punt" : "The boat"} is here, held fast in the ice, a little on one side.`);
  if (WATER.has(room)) return !here.length ? [] : low ? ["The punt is under you, square at both ends, with a pair of oars and a bailing tin."] : ["The boat is under you, black and broad, with two oars and a lead line."];
  const tied = here.map((l) => { const n = inBoat(z, l).length; return `${l === LOWER ? "The lower water's boat, a square old punt," : "The boat"} is tied up here${n ? `, with ${n === 1 ? "somebody" : `${n} people`} sitting in it` : ""}.`; });
  if (!here.includes(MIDDLE) && (room === HOME || room === "the-south-landing")) tied.push("The boat is not here.");
  if (!low && room === LOWER.home) tied.push("The punt is not here. There is a wet rope end where it was.");
  return tied;
}
export function look(z: ZoneDO, s: Session, arg: string): string | null {
  if (!/^(at )?(the )?(boat|punt|oars?|lead line|bailing tin)$/.test(arg.trim()) || (!LAKESIDE.has(s.roomId) && !WATER.has(s.roomId))) return null;
  const l = boatIn(z, s.roomId, arg);
  if (!l) return s.roomId === "the-boat-keepers-house" ? null : "It is not here. It will be wherever the last person left it.";
  if (l === LOWER) return "It was made to stand still in while somebody cut reeds. It is flat underneath and square at the ends, and it has been patched with the lid of a box, and the box had soap in it. Four can sit in it, if none of them is lively.";
  return "It is tarred black inside and out, as broad as a cart, with four thwarts and a place worn in each. It would take four people and no more. The oars have been mended with copper. There is a line in the bow with forty knots in it, and a tin for baling, and the tin is dry.";
}
export const chips = (z: ZoneDO, s: Session): string[] =>
  !LAKESIDE.has(s.roomId) || iced(z) ? [] : // asked for everybody in the world, every time
    boatIn(z, s.roomId) && !onWater(s.roomId) && !LAKES.some((l) => inBoat(z, l).includes(s)) && present(z, s.roomId).length > 1 ? (LAKES.every((l) => boat(z, l).at === s.roomId) ? ["board boat", "board punt"] : ["board"])
    : (s.roomId === "the-island-landing" || s.roomId === "the-bare-rock") && boat(z).at !== s.roomId ? ["swim"] : [];

/** The landing bells: they call to whoever has the boat, and nobody else is obliged to come. */
export function rings(z: ZoneDO, s: Session, arg: string): boolean {
  if ((s.roomId !== HOME && s.roomId !== "the-bell-post") || (arg && !/\bbell\b/.test(arg)) || !lakeThere(z)) return false;
  z.send(s, "You ring the bell. It goes out flat over the water, and you can hear it get there.", "unlock sfx-bell");
  z.roomFeed(s.roomId, `${s.name} rings the bell for the boat.`, s.pubkey, false, "sfx-bell");
  for (const o of z.sessions.values()) {
    if (o !== s && o.roomId !== s.roomId && (WATER.has(o.roomId) || LAKESIDE.has(o.roomId)) && !z.outOfWorld(o)) z.send(o, `A bell goes over the water, from the ${s.roomId === HOME ? "north" : "south"} shore. Somebody wants the boat.`, "evt");
  }
  z.creatureNoise(s.roomId);
  return true;
}
/** What its keeper has to say of it, when it is not at home. */
export function news(z: ZoneDO): string | null {
  if (!lakeThere(z)) return null;
  const at = boat(z).at;
  if (iced(z)) return "\"She's froze in,\" says the boat-keeper. \"You can walk it. People do. Go over light, and don't stop to look at anything.\"";
  if (at === HOME) return null;
  if (at === "the-south-landing") return "\"It's over on the south side,\" says the boat-keeper. \"Ring the bell. If there's anybody over there with manners, they'll bring it.\"";
  return ISLAND.has(at) ? "\"It's at the island,\" says the boat-keeper. \"I can see it from here. I can always see it from here.\"" : "\"It's out on the water,\" the boat-keeper says, and does not take her eyes off it.";
}
