// WHERE UNTHANK'S DOGS AND CATS TAKE THEMSELVES (2026-12-28). They kept a timetable: each dog
// the same three places in turn and the alehouse yard at dusk, each cat its wall, its step and
// its lane. Now they pick, the way the people do (town-life.ts), by chance, tipped by what is
// going on:
//
//   a dog   has somebody it is with today, and lies near them, or outside whatever door they are
//           behind. It has its own ground as well, and goes where there are a few of them stood
//           about. Of an evening that is the alehouse yard, if the alehouse is full. After
//           something has been at the town's edge it lies on that side of it for a while
//   a cat   has the wall in the sun, a step, wherever there are rats, wherever there is fish
//           hung up, and one person it has taken to this week. Two of the three may not be on
//           terms, and then the one will not sit where the other is
//
// Nothing here is saved: the same hour gives the same places, after a restart too. What they
// remember of a nomad is in pet-friends.ts.
import type { Cat } from "./new-folk";
import type { Dog } from "./unthank";
import { choose, roll, spot, type Ground } from "./town-life";
import { YARD_RATS } from "./north-rats";
import { DAY_CYCLE_MS } from "./zone-data";

const MIN = 60_000, HALF = DAY_CYCLE_MS / 2, DUSK = HALF * 0.85;
const SLOT = 25 * MIN, NIGHT_SLOT = 40 * MIN;
const HEARTH = "the-alehouse", GREEN = "the-town-green", STEP = "the-bakers-step";
const LANE = "the-skinners-lane"; // where the dogs are not allowed
/** Where the fish are split and hung, and where the dogs lie of an evening. */
export const YARD = "the-alehouse-yard";
export const WALL = "the-cats-wall";

export interface PetGround extends Ground {
  /** The place itself, or, if it is under a roof, the street outside its door. Null: it is out of the town. */
  outside(room: string): string | null;
  door(id: string): string;          // where a person goes in at night
  rats(room: string): boolean;       // some of the town's rats live there
  trouble: string | null;            // the edge of the town something was at, a while ago
  farmSide: string;                  // ...and the way out to the farms
}
const dayOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
const slotOf = (id: string, now: number): number => Math.floor(now / SLOT + roll(id, "slot", 0));
const bandOf = (now: number): "day" | "dusk" | "night" => { const m = now % DAY_CYCLE_MS; return m >= HALF ? "night" : m >= DUSK ? "dusk" : "day"; };

/** Everybody's place at this hour, asked once for all five of them. */
const folkAt = new WeakMap<PetGround, { now: number; at: Map<string, string | null>; mood: unknown; market: boolean; blood: boolean }>();
function folk(g: PetGround, now: number): Map<string, string | null> {
  let f = folkAt.get(g);
  if (!f || f.now !== now || f.mood !== g.mood || f.market !== g.market || f.blood !== g.blood) {
    const at = new Map<string, string | null>();
    for (const p of g.everyone) if (g.lives(p.id)) at.set(p.id, spot(g, p, now)?.room ?? null);
    folkAt.set(g, f = { now, at, mood: g.mood, market: g.market, blood: g.blood });
  }
  return f.at;
}
/** In the open, as near as a dog or a cat goes to somebody. Null: they are nowhere in the town. */
function near(g: PetGround, id: string, now: number): string | null {
  const at = folk(g, now);
  if (!at.has(id)) return null;
  const room = at.get(id) ?? g.door(id);
  const out = room === HEARTH ? YARD : room ? g.outside(room) : null;
  return out === LANE ? "the-skin-yard" : out;
}

// ---- the dogs --------------------------------------------------------------------------------------
/** Who each of them might be with, and how often. */
export const DOG_LIKES: Record<string, [string, number][]> = {
  "the-grey-dog": [["the-reeve", 3], ["the-bonesetter", 1], ["the-skinner", 1], ["the-carter", 1]],
  "the-black-dog": [["the-old-drover", 3], ["the-carter", 2], ["the-wright", 1], ["the-tanner", 1], ["the-smith", 1]],
};
/** `with`: whoever it has gone to be near. `rest`: asleep. `guard`: on the side something came from. */
export interface DogSpot { room: string; who?: string; kind: "lie" | "rest" | "guard" }
/** Whose dog it is today. */
export function master(g: PetGround, id: string, now: number): string | undefined {
  const of = DOG_LIKES[id]!.filter(([who]) => g.lives(who)).map(([who, w]): [{ room: string }, number] => [{ room: who }, w]);
  return of.length ? choose(id + "|with", dayOf(now), of).room : undefined;
}
export function dogSpot(g: PetGround, d: Dog, now: number): DogSpot {
  const band = bandOf(now), day = dayOf(now), grey = d.id === "the-grey-dog";
  if (g.trouble) return { room: g.trouble, kind: "guard" };
  const n = band === "day" ? slotOf(d.id, now) : band === "dusk" ? day : Math.floor(now / NIGHT_SLOT);
  const of: [DogSpot, number][] = [];
  const who = master(g, d.id, now), by = who ? near(g, who, now) : null;
  if (by) of.push([{ room: by, who, kind: by === YARD && band !== "day" ? "rest" : "lie" }, grey ? 0.8 : 1.6]);
  if (g.mood.raided) of.push([{ room: g.farmSide, who: "farms", kind: "guard" }, 2]);
  if (band === "day") {
    for (const room of [d.day, ...d.round]) of.push([{ room, kind: "lie" }, grey ? 0.6 : 0.35]);
    if (g.market && !g.raining(GREEN)) of.push([{ room: GREEN, who: "market", kind: "lie" }, 3]);
    // where the most of them are stood about out of doors
    const many = new Map<string, number>();
    for (const room of folk(g, now).values()) if (room && room !== LANE && !g.roofed(room) && g.outside(room) === room) many.set(room, (many.get(room) ?? 0) + 1);
    const [most] = [...many].sort((a, b) => b[1] - a[1]);
    if (most && most[1] > 1) of.push([{ room: most[0], who: "company", kind: "lie" }, 0.2 * most[1]]);
  } else {
    let in_ = 0;
    for (const room of folk(g, now).values()) if (room === HEARTH || room === YARD) in_++;
    if (in_) of.push([{ room: YARD, who: "alehouse", kind: "rest" }, 0.3 * in_]);
    of.push([{ room: d.night, kind: "lie" }, 0.8], [{ room: grey ? "the-west-bar" : "the-east-bar", kind: "lie" }, 0.5]);
  }
  return choose(d.id, n, of);
}

// ---- the cats --------------------------------------------------------------------------------------
/** Who a cat might take to, for a week. */
export const CAT_LIKES: [string, number][] = [["the-baker", 3], ["the-alewife", 2], ["the-lamplighter", 2], ["the-smith", 1], ["the-bonesetter", 1], ["the-old-drover", 1], ["the-tanner", 1]];
const WEEK = 6, FEUD = 5; // days
export type CatKind = "sun" | "step" | "fish" | "with" | "hunt" | "dry";
export interface CatSpot { room: string; who?: string; kind: CatKind }
export function favourite(g: Ground, id: string, now: number): string | undefined {
  const of = CAT_LIKES.filter(([who]) => g.lives(who)).map(([who, w]): [{ room: string }, number] => [{ room: who }, w]);
  return of.length ? choose(id + "|likes", Math.floor(dayOf(now) / WEEK), of).room : undefined;
}
/** Which two are not on terms, by their places in the list, if any two are. The second keeps away from the first. */
export function rivals(now: number): [number, number] | null {
  const n = Math.floor(dayOf(now) / FEUD), r = Math.floor(roll("cats", "rivals", n) * 4);
  const pair = ([[0, 1], [0, 2], [1, 2]] as [number, number][])[r];
  return !pair ? null : roll("cats", "first", n) < 0.5 ? pair : [pair[1], pair[0]];
}
function fancies(g: PetGround, c: Cat, now: number): [CatSpot, number][] {
  const band = bandOf(now), of: [CatSpot, number][] = [];
  const who = favourite(g, c.id, now), by = who ? near(g, who, now) : null;
  if (by) of.push([{ room: by, who, kind: "with" }, band === "night" ? 0.4 : 1.2]);
  of.push([{ room: YARD, who: "fish", kind: "fish" }, band === "day" ? 0.4 : 0.3], [{ room: c.dusk, who: "step", kind: "step" }, band === "dusk" ? 1 : 0.4]);
  if (c.dusk !== STEP && band !== "night") of.push([{ room: STEP, who: "crumbs", kind: "with" }, 0.3]);
  if (band === "day") of.push([{ room: c.day, who: "sun", kind: "sun" }, 1.6]);
  if (band !== "dusk") {
    const often = band === "night" ? 4 : 1;
    of.push([{ room: c.night, who: "hunt", kind: "hunt" }, 0.6 * often]);
    for (const { room } of YARD_RATS) if (g.rats(room)) of.push([{ room, who: "rats", kind: "hunt" }, 0.12 * often]);
  }
  return of;
}
/** All three, since where one is has to do with where the others are. In the order of `cats`. */
export function catSpots(g: PetGround, cats: Cat[], now: number): CatSpot[] {
  const feud = rivals(now), out: CatSpot[] = [];
  const order = cats.map((_, i) => i);
  if (feud) order.sort((a, b) => Number(a === feud[1]) - Number(b === feud[1])); // she chooses last, who has to keep away
  for (const i of order) {
    const c = cats[i]!, n = bandOf(now) === "dusk" ? dayOf(now) : slotOf(c.id, now), not = feud?.[1] === i ? out[feud[0]]?.room : undefined;
    const full = out.filter((s) => s?.kind === "sun").length > 1; // never all three asleep there together
    out[i] = choose(c.id, n, fancies(g, c, now).filter(([s]) => s.room !== not && !(full && s.kind === "sun")));
  }
  return out.map((s, i) => g.raining(s.room) ? { room: cats[i]!.wet, kind: "dry" } : s);
}
