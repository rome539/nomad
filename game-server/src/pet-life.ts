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
import { person, score, roll, spot, type Ground } from "./town-life";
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
  ratHomes(): Pick<ReadonlySet<string>, "has">;       // some of the town's rats live there
  trouble: string | null;            // the edge of the town something was at, a while ago
  farmSide: string;                  // ...and the way out to the farms
}
const dayOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
const slotOf = (id: string, now: number): number => Math.floor(now / SLOT + roll(id, "slot", 0));
const bandOf = (now: number): "day" | "dusk" | "night" => { const m = now % DAY_CYCLE_MS; return m >= HALF ? "night" : m >= DUSK ? "dusk" : "day"; };

// A crowd belongs to one synchronous decision pass. Weather or residents
// can change between reads even when the game clock has not advanced.
export interface Crowd {
  at: Map<string, string | null>;
  most: string;
  count: number;
}
export function crowd(g: PetGround, now: number): Crowd {
  const at = new Map<string, string | null>();
  const many = bandOf(now) === "day" ? new Map<string, number>() : undefined;
  let most = "", count = 0;
  for (const p of g.everyone) if (g.lives(p.id)) {
    const room = spot(g, p, now)?.room ?? null;
    at.set(p.id, room);
    if (many) {
      if (room && room !== LANE && !g.roofed(room) && g.outside(room) === room) many.set(room, (many.get(room) ?? 0) + 1);
    } else if (room === HEARTH || room === YARD) count++;
  }
  // Final counts in insertion order retain the first room on a tie.
  many?.forEach((people, room) => { if (people > count) { most = room; count = people; } });
  return { at, most, count };
}
function near(g: PetGround, id: string, now: number, group?: Crowd): string | null {
  const p = person(g, id);
  if (!p || !g.lives(id)) return null;
  const room = (group ? group.at.get(id) : spot(g, p, now)?.room) ?? g.door(id);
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
// Roll directly over living candidates, without building temporary
// people, tuples or filtered lists. The order also settles ties.
function preferred(g: Ground, key: string, n: number, likes: [string, number][]): string | undefined {
  let best: string | undefined, top = -1;
  for (const [id, weight] of likes) if (g.lives(id)) {
    const v = score(key, id, n, weight);
    if (v > top) { best = id; top = v; }
  }
  return best;
}
/** Whose dog it is today. */
export function master(g: PetGround, id: string, now: number): string | undefined {
  return preferred(g, id + "|with", dayOf(now), DOG_LIKES[id]!);
}
export function dogSpot(g: PetGround, d: Dog, now: number, group?: Crowd): DogSpot {
  const band = bandOf(now), day = dayOf(now), grey = d.id === "the-grey-dog";
  if (g.trouble) return { room: g.trouble, kind: "guard" };
  const n = band === "day" ? slotOf(d.id, now) : band === "dusk" ? day : Math.floor(now / NIGHT_SLOT);
  let best: DogSpot, top = -1;
  function offer(room: string, kind: DogSpot["kind"], weight: number, who?: string): void {
    const v = score(d.id, who ?? room, n, weight);
    if (v > top) { top = v; best = who === undefined ? { room, kind } : { room, who, kind }; }
  }
  group ??= crowd(g, now);
  const who = master(g, d.id, now), by = who ? near(g, who, now, group) : null;
  if (by && by !== WALL) offer(by, by === YARD && band !== "day" ? "rest" : "lie", grey ? 0.8 : 1.6, who);
  if (g.mood.raided) offer(g.farmSide, "guard", 2, "farms");
  if (band === "day") {
    offer(d.day, "lie", grey ? 0.6 : 0.35);
    for (const room of d.round) offer(room, "lie", grey ? 0.6 : 0.35);
    if (g.market && !g.raining(GREEN)) offer(GREEN, "lie", 3, "market");
    if (group.count > 1) offer(group.most, "lie", 0.2 * group.count, "company");
  } else {
    if (group.count) offer(YARD, "rest", 0.3 * group.count, "alehouse");
    offer(d.night, "lie", 0.8);
    offer(grey ? "the-west-bar" : "the-east-bar", "lie", 0.5);
  }
  return best!;
}

// ---- the cats --------------------------------------------------------------------------------------
/** Who a cat might take to, for a week. */
export const CAT_LIKES: [string, number][] = [["the-baker", 3], ["the-alewife", 2], ["the-lamplighter", 2], ["the-smith", 1], ["the-bonesetter", 1], ["the-old-drover", 1], ["the-tanner", 1]];
const WEEK = 6, FEUD = 5; // days
export type CatKind = "sun" | "step" | "fish" | "with" | "hunt" | "dry";
export interface CatSpot { room: string; who?: string; kind: CatKind }
export function favourite(g: Ground, id: string, now: number): string | undefined {
  return preferred(g, id + "|likes", Math.floor(dayOf(now) / WEEK), CAT_LIKES);
}
/** Which two are not on terms, by their places in the list, if any two are. The second keeps away from the first. */
export function rivals(now: number): [number, number] | null {
  const n = Math.floor(dayOf(now) / FEUD), r = Math.floor(roll("cats", "rivals", n) * 4);
  const pair = ([[0, 1], [0, 2], [1, 2]] as [number, number][])[r];
  return !pair ? null : roll("cats", "first", n) < 0.5 ? pair : [pair[1], pair[0]];
}
function fancied(g: PetGround, c: Cat, now: number, avoid: string | undefined, full: boolean, homes: PetGround["ratHomes"], group?: Crowd): CatSpot {
  const band = bandOf(now), n = band === "dusk" ? dayOf(now) : slotOf(c.id, now);
  let best: CatSpot, top = -1;
  function offer(room: string, who: string, kind: CatKind, weight: number): void {
    if (room === avoid) return;
    const v = score(c.id, who, n, weight);
    if (v > top) { top = v; best = { room, who, kind }; }
  }
  const who = favourite(g, c.id, now), by = who ? near(g, who, now, group) : null;
  if (by && who) offer(by, who, "with", band === "night" ? 0.4 : 1.2);
  offer(YARD, "fish", "fish", band === "day" ? 0.4 : 0.3);
  offer(c.dusk, "step", "step", band === "dusk" ? 1 : 0.4);
  if (c.dusk !== STEP && band !== "night") offer(STEP, "crumbs", "with", 0.3);
  if (band === "day" && !full) offer(c.day, "sun", "sun", 1.6);
  if (band !== "dusk") {
    const often = band === "night" ? 4 : 1;
    offer(c.night, "hunt", "hunt", 0.6 * often);
    // Every yard rolls the same score. Only the first eligible yard can
    // win a tie, and we need no population scan when they all lose.
    if (score(c.id, "rats", n, 0.12 * often) > top) {
      const live = homes();
      for (const { room } of YARD_RATS) {
        if (room !== avoid && live.has(room)) return { room, who: "rats", kind: "hunt" };
      }
    }
  }
  return best!;
}
/** All three, since where one is has to do with where the others are. In the order of `cats`. */
export function catSpots(g: PetGround, cats: Cat[], now: number, group?: Crowd): CatSpot[] {
  const feud = rivals(now), out: CatSpot[] = [];
  let live: ReturnType<PetGround["ratHomes"]> | undefined;
  const homes = () => live ??= g.ratHomes();
  let sun = 0;
  // The avoider chooses last. Apply rain only after all three choices, and snow, which one
  // that is after something goes out in.
  for (let i = 0; i < cats.length; i++) {
    if (i === feud?.[1]) continue;
    out[i] = fancied(g, cats[i], now, undefined, sun >= 2, homes, group);
    if (out[i].kind === "sun") sun++;
  }
  if (feud && feud[1] < cats.length) out[feud[1]] = fancied(g, cats[feud[1]], now, out[feud[0]]?.room, sun >= 2, homes, group);
  for (let i = 0; i < out.length; i++) if (g.raining(out[i].room) || (out[i].kind !== "hunt" && g.snow(out[i].room))) out[i] = { room: cats[i].wet, kind: "dry" };
  return out;
}
