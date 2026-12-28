// WHERE EACH OF UNTHANK'S PEOPLE TAKES THEMSELVES (2026-12-28; living-regions.md is what was
// done for the animals). They ran on a clock: this room at noon, the alehouse at dusk, bed at
// dark, all of them, every day. Now each of them picks, by chance, tipped by how things stand:
//
//   by day      their own work, mostly; or a call on somebody they like; or the pot, when the
//               town is short. Something about in the fields keeps them near a roof
//   at dusk     the alehouse, their own table or somebody else's. Some evenings it is full and
//               some there are three of them. They come one at a time and go the same way
//   at night    a few sit late, longer in a good week, not at all after a raid. Now and then
//               one of them cannot sleep
//
// NOTHING HERE IS SAVED. Where somebody is comes out of who they are, the hour, and the state
// of the town, by the same sum every time: after a restart they are where they were. A choice
// is made by giving every place a number and taking the highest, so when one thing changes the
// only people who move are those it changes things for.
import type { Person } from "./unthank";
import { DAY_CYCLE_MS } from "./zone-data";

const MIN = 60_000, HALF = DAY_CYCLE_MS / 2, DUSK = HALF * 0.85; // zone-util.skyBand's last
const SLOT = 18 * MIN, HEARTH = "the-alehouse", GREEN = "the-town-green", BAKEHOUSE = "the-bakehouse";
const ALEWIFE = "the-alewife", DROVER = "the-old-drover", WRIGHT = "the-wright", SMITH = "the-smith", BAKER = "the-baker", LAMPLIGHTER = "the-lamplighter", BONESETTER = "the-bonesetter";
const COMES = 12 * MIN;          // the first of them at dusk and the last
const RISES = 12 * MIN;          // ...and in the morning
/** How things stand, as it bears on where a person goes. Worked out every few seconds (unthank.ts). */
export interface Mood {
  short: boolean; plenty: boolean;  // of food
  timber: boolean;                  // something in the yard for the wright to be at
  danger: boolean;                  // something about at the edge of the town, or laid up in the fields
  raided: boolean;                  // the farms, lately
  good: boolean;                    // a town doing well
  hurt?: string;                    // the room somebody badly hurt is in
}
export const CALM: Mood = { short: false, plenty: false, timber: false, danger: false, raided: false, good: false };
export interface Ground {
  mood: Mood; everyone: Person[];
  lives(id: string): boolean; burnt(id: string): boolean; raining(room: string): boolean; roofed(room: string): boolean;
  market: boolean; blood: boolean; lampsOut: boolean;
}
/** Where, and, if it is not one of their own places, what they are doing there (standing: it is the idle frame). */
export interface Spot { room: string; words?: string; who?: string }

// ---- the dice, which are not dice: the same numbers in give the same number out ------------------
const nums = new Map<string, number>();
function num(s: string): number {
  let h = nums.get(s);
  if (h === undefined) { h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); nums.set(s, h); }
  return h;
}
/** 0 to 1, out of a name, a matter and a count. */
export function roll(who: string, what: string, n: number): number {
  let h = num(who) ^ Math.imul(num(what), 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}
const dayOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);

// ---- who they like ---------------------------------------------------------------------------------
export const LIKES: Record<string, string[]> = {
  "the-reeve": [BONESETTER, "the-old-farmer"], "the-skinner": ["the-tanner", DROVER], [BONESETTER]: ["the-reeve", SMITH],
  [ALEWIFE]: [], [DROVER]: ["the-skinner", "the-carter"], [WRIGHT]: [SMITH, "the-ploughwoman"],
  [SMITH]: [WRIGHT, BONESETTER], [BAKER]: [LAMPLIGHTER], [LAMPLIGHTER]: [BAKER, SMITH],
  "the-tanner": ["the-skinner", WRIGHT], "the-carter": [WRIGHT, DROVER], "the-ploughwoman": [WRIGHT, SMITH],
  "the-old-farmer": ["the-widow", "the-young-farmer"], "the-weaver": ["the-widow", "the-young-farmer"],
  "the-young-farmer": ["the-weaver", "the-old-farmer"], "the-widow": ["the-old-farmer", "the-weaver"],
  "the-goat-wife": ["the-goatherd"], "the-goatherd": ["the-goat-wife"], "the-boat-keeper": [], "the-islander": [],
};
/** Two fall out about something, and are two or three days not speaking, and get over it. One pair at a time, a
 *  week of the world's days to each. The words are in town-talk.ts, in this order. */
export const QUARRELS: [string, string][] = [[SMITH, WRIGHT], ["the-reeve", "the-carter"], ["the-skinner", "the-tanner"], ["the-old-farmer", "the-widow"], [LAMPLIGHTER, BAKER], ["the-weaver", "the-young-farmer"], [BONESETTER, "the-ploughwoman"]];
const WEEK = 6;
export type Row = { nth: number; pair: [string, string]; state: "falls" | "cold" | "mends" };
export function row(now: number, lives: (id: string) => boolean): Row | null {
  const day = dayOf(now), week = Math.floor(day / WEEK), d = day - week * WEEK;
  if (d > 4) return null;
  const nth = Math.floor(roll("quarrel", "whose", week) * QUARRELS.length), pair = QUARRELS[nth]!;
  if (!pair.every(lives)) return null;
  return { nth, pair, state: d === 0 ? "falls" : d < 4 ? "cold" : "mends" };
}
const cold = (g: Ground, now: number, a: string, b: string): boolean => { const r = row(now, g.lives); return r?.state === "cold" && r.pair.includes(a) && r.pair.includes(b); };
const likes = (g: Ground, now: number, p: Person): Person[] => (LIKES[p.id] ?? []).filter((id) => g.lives(id) && !cold(g, now, p.id, id)).map((id) => g.everyone.find((x) => x.id === id)!).filter(Boolean);
export const friends = (a: string, b: string): boolean => !!LIKES[a]?.includes(b) || !!LIKES[b]?.includes(a);

// ---- by day ----------------------------------------------------------------------------------------
const dry = (g: Ground, p: Person, room: string): string => !g.roofed(room) && g.raining(room) ? p.dry : room;
/** The highest of them. A place twice as likely as another comes up twice as often. */
export function choose<T extends { room: string; who?: string }>(who: string, n: number, of: [T, number][]): T {
  let best = of[0]![0], top = -1;
  for (const [spot, w] of of) { const v = w <= 0 ? -1 : roll(who, spot.who ?? spot.room, n) ** (1 / w); if (v > top) { top = v; best = spot; } }
  return best;
}
const slotOf = (p: Person, now: number): number => Math.floor(now / SLOT + roll(p.id, "slot", 0)); // no two of them get up together
const work = (g: Ground, p: Person, now: number): [Spot, number][] => p.day.map((r) => {
  const room = dry(g, p, r);
  return [{ room }, g.roofed(room) ? 1 : g.mood.danger ? 0.3 : g.mood.raided ? 0.7 : 1];
});
/** At their own work, whoever they would sooner be with. */
const alone = (g: Ground, p: Person, now: number): Spot => choose(p.id, slotOf(p, now), work(g, p, now));
/** From the road, the nearest that a farmer can stand and see it. */
export const LOOKOUT: Record<string, [string, string]> = {
  "the-old-farmer": ["the-farms-cross", "Northfold"], "the-weaver": ["the-lane-turn", "Nettle"], "the-young-farmer": ["the-south-lane", "Southfold"], "the-widow": ["the-farm-pond", "Endacre"],
};
function byDay(g: Ground, p: Person, now: number): Spot {
  const { mood } = g;
  if (p.id === BONESETTER && mood.hurt && (g.roofed(mood.hurt) || !g.raining(mood.hurt))) return { room: mood.hurt, words: "here to see to whoever is hurt, and looking them over already" };
  if (!p.stays && g.market) return { room: g.raining(GREEN) ? p.dry : GREEN };
  const lost = g.burnt(p.id), of = lost ? [[{ room: HEARTH }, 1] as [Spot, number]] : work(g, p, now);
  if (lost && !g.raining(LOOKOUT[p.id]![0])) of.push([{ room: LOOKOUT[p.id]![0], words: `standing at the side of the way, looking over at ${LOOKOUT[p.id]![1]}`, who: "lookout" }, mood.danger ? 0.1 : 0.7]);
  if (p.id !== ALEWIFE && p.id !== BAKER) for (const f of likes(g, now, p)) if (!g.burnt(f.id)) {
    const { room } = alone(g, f, now);
    if (g.roofed(room) || !g.raining(room)) of.push([{ room, words: calling(f), who: f.id }, mood.danger && !g.roofed(room) ? 0.05 : 0.16]);
  }
  if (!lost && !p.stays && p.id !== ALEWIFE && p.id !== DROVER && (p.doing[HEARTH] || AT_HEARTH[p.id])) of.push([{ room: HEARTH, words: AT_HEARTH[p.id], who: "pot" }, mood.short ? 0.5 : mood.plenty ? 0.03 : 0.1]);
  return choose(p.id, slotOf(p, now), of);
}
const calling = (f: Person): string => `calling on ${f.name}, and in no hurry to go`;
/** Two with nothing of their own to do at the alehouse, till now. */
const AT_HEARTH: Record<string, string> = {
  [SMITH]: "standing by the wall, out of the way of anybody he might knock over", [LAMPLIGHTER]: "standing near the fire, looking up at the beams as if there were a lamp there that wanted doing",
};

// ---- of an evening -----------------------------------------------------------------------------------
type Kind = "pot" | "home" | "call" | "in";
const homeRoom = (p: Person): string | null => p.home && p.doing[p.home] && p.home !== HEARTH ? p.home : null;
/** How many of them are for the alehouse tonight, all told: a few, or everybody. */
const drawOf = (g: Ground, day: number): number => {
  const m = g.mood;
  return (0.25 + roll("alehouse", "draw", day) * 0.7) * (m.raided ? 0.45 : 1) * (m.danger ? 0.7 : 1) + (m.short ? 0.2 : 0) + (m.good ? 0.1 : 0) - (m.plenty ? 0.05 : 0);
};
function kindOf(g: Ground, p: Person, day: number, now: number): Kind {
  if (p.id === ALEWIFE || g.burnt(p.id)) return "pot"; // it is her pot, and they have nowhere else
  if (p.id === BAKER) return "in";
  const farm = !!p.stays && !!p.doing[HEARTH] && p.id !== "the-ploughwoman", draw = drawOf(g, day);
  const pot = p.id === DROVER ? 0.75 : farm ? draw * (g.mood.raided || g.mood.danger ? 0 : 0.35) : p.id === SMITH || p.id === LAMPLIGHTER ? draw * 0.6 : p.stays && !p.doing[HEARTH] ? 0 : draw;
  if (roll(p.id, "out", day) < pot) {
    const r = row(now, g.lives);
    if (!(r?.state === "cold" && r.pair[1] === p.id && roll(r.pair[0], "out", day) < draw)) return "pot"; // not where the other one is sitting
  }
  if (roll(p.id, "call", day) < 0.35) return "call";
  return homeRoom(p) ? "home" : "in";
}
/** Who they are at the table of tonight, if anybody they like is at their own. */
function hostOf(g: Ground, p: Person, day: number, now: number): Person | undefined {
  if (g.mood.danger || g.mood.raided) return undefined;
  return likes(g, now, p).find((f) => homeRoom(f) && g.roofed(homeRoom(f)!) && !f.dusk?.startsWith("the-smithless") && f.id !== LAMPLIGHTER && !g.burnt(f.id) && kindOf(g, f, day, now) === "home");
}
/** When they get up to go: after dark a little, as a rule. */
function goesBase(g: Ground, p: Person, day: number): number {
  const m = g.mood, r = roll(p.id, "go", day);
  if (g.blood || m.raided) return HALF - (2 + r * 6) * MIN; // in, and the bar down, before it is dark
  const late = roll(p.id, "late", day) < (m.good ? 0.35 : 0.18) && !m.danger;
  return HALF + (late ? 25 + r * 50 : -4 + r * (m.good ? 26 : 18)) * MIN;
}
function goes(g: Ground, p: Person, day: number, now: number): number {
  if (p.id === ALEWIFE) { // the last of them, and then the pot off the fire
    let last = HALF;
    for (const o of g.everyone) if (o.id !== ALEWIFE && g.lives(o.id) && kindOf(g, o, day, now) === "pot") last = Math.max(last, goes(g, o, day, now));
    return last + 3 * MIN;
  }
  const f = roll(p.id, "with", day) < 0.5 ? likes(g, now, p)[0] : undefined; // up when the other one gets up, and home together
  if (f && f.id !== ALEWIFE && kindOf(g, f, day, now) === kindOf(g, p, day, now)) return goesBase(g, f, day);
  return goesBase(g, p, day) + (p.id === WRIGHT && g.mood.timber && !g.mood.raided && !g.blood && kindOf(g, p, day, now) === "home" ? 25 * MIN : 0);
}
/** Whoever cannot sleep tonight: one night in three or so, and never when there is anything about. */
const OWLS = ["the-reeve", BONESETTER, "the-skinner", WRIGHT, "the-tanner"];
function owl(g: Ground, day: number): string | null {
  if (g.blood || g.mood.danger || g.mood.raided || g.raining(GREEN) || roll("owl", "tonight", day) >= 0.35) return null;
  const id = OWLS[Math.floor(roll("owl", "who", day) * OWLS.length)]!;
  return g.lives(id) ? id : null;
}
function ofEvening(g: Ground, p: Person, now: number): Spot | null {
  const day = dayOf(now), m = now % DAY_CYCLE_MS, night = m >= HALF;
  const inside = (): Spot | null => p.night && (!g.blood || p.night.startsWith("inside-")) ? { room: p.night } : null; // one room to a hut: there is nowhere further in to go
  if (p.id === BAKER) return night ? inside() : null;
  if (p.id === LAMPLIGHTER && !night) return { room: g.lampsOut ? p.home : p.dusk! };
  if (!night && m < DUSK + roll(p.id, "comes", day) * COMES) return byDay(g, p, now - (m - DUSK) - 1); // finishing what they were at
  const kind = kindOf(g, p, day, now), end = goes(g, p, day, now);
  if (night && g.blood) return inside();
  if (m >= end) {
    const from = HALF + 80 * MIN;
    if (m >= from && m < from + 18 * MIN && end < from - 5 * MIN && owl(g, day) === p.id) return { room: GREEN, words: "still up, standing on the grass, and looking at the hill" };
    if (p.id === LAMPLIGHTER && g.lives(BAKER) && !cold(g, now, p.id, BAKER) && m >= HALF + 40 * MIN && m < HALF + 60 * MIN && !g.mood.danger && end < HALF + 35 * MIN && roll(p.id, "bread", day) < 0.4) return { room: BAKEHOUSE, words: "standing where it is warm, and talking to the baker's back" };
    return inside();
  }
  if (kind === "pot") return { room: HEARTH, words: p.doing[HEARTH] ? undefined : AT_HEARTH[p.id] };
  if (kind === "call") {
    const f = hostOf(g, p, day, now);
    if (f && m < goes(g, f, day, now)) return { room: homeRoom(f)!, words: calling(f), who: f.id };
  }
  const sits = (room: string): boolean => g.roofed(room) || (!night && !g.raining(room)); // nobody sits out on their step in the dark, or the wet
  if (p.dusk && !night && sits(p.dusk)) return { room: p.dusk };
  const own = homeRoom(p);
  return own && sits(own) ? { room: own } : inside();
}

/** Where a person is to be found at this hour, with things as they are. Null: gone in. */
export function spot(g: Ground, p: Person, now: number): Spot | null {
  const m = now % DAY_CYCLE_MS;
  if (m >= DUSK) return ofEvening(g, p, now);
  if (m < roll(p.id, "rises", dayOf(now)) * RISES && (p.stays || !g.market)) return p.night ? { room: p.night } : null;
  return byDay(g, p, now);
}
/** He does not have the harmonica out every evening he is there. */
export const plays = (now: number): boolean => roll(DROVER, "plays", dayOf(now)) < 0.7;
