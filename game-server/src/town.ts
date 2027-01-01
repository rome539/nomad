// HOW UNTHANK STANDS (2026-12-23; new-countries-plan.md, "Unthank grows or shrinks"). Five
// steps, saved with the other places (country.ts). It starts at the second:
//
//   0  shut up    the lamp unlit, the baker and the smith gone, half the doors boarded, and
//                 nobody dealing but the alewife and the wright
//   1  as it was
//   2  filling    somebody has the last door in the Strangers' Row: a tanner, and hides go
//                 twice as far on the shelf (supply.ts)
//   3  busy       a new front on the Newcomers' Street, a carter, and market twice as often
//   4  full       the Shared House's table made longer again, and two men at each bar all
//                 night, so that no hunter comes in however hungry it is
//
// ITS STORE is one stock of food, timber, iron and stone. The wright keeps the last three in
// her yard and the alewife the first, and anybody can give to it. The farms send what they can
// spare (steading.SENDS) and the town eats and burns by the hour, more for every step.
//
//   up     food for three days, and enough laid by to build with and still have three days'
//          timber after, and the place quiet, for three days together: no big raid that got what
//          it came for, no big hunter living in the fields. An hour without any one of them, or
//          such a raid, and the three days begin again
//   down   two days of hours when there was not the food or the timber it wanted (hours, not
//          an empty shelf: what comes in may be all it needs), or two such raids inside a week.
//          Those hours are only forgotten while there is a day's worth of both laid by
//
// Days here are days the world is running with somebody on it. Four working farms keep it as it
// was at the start for as long as they work; more than that is up to people. Full, with all
// four doing well, it wants four meals and four timber a day from somebody, and left alone it
// comes back down to where it began in about five weeks (scripts/town-economy.mjs, 2026-12-24).
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem } from "./world";
import { cap, foodState, nameMatches } from "./zone-util";
import { CUT_STONE_ID, FOOD_KEEPS, HOLLOW, IRON_ID, SMALL_HUNTERS, STARVE_HUNTERS, WOOD_ID, type JobAsk } from "./zone-data";
import { UNTHANK_ROOMS } from "./north-life";
import { NORTH_GROUND } from "./north-ground";
import { FARM_ROOMS } from "./works-life";
import { BADGERS } from "./places-life";
import { BAKER, CARTER, SMITH, TANNER } from "./new-folk";
import { ROOM_FEATURES } from "./detail";
import * as bridgeHold from "./bridge-hold";
import * as lamps from "./goodleave-lamps";
import * as chronicle from "./chronicle";
import * as country from "./country";
import * as settle from "./settle";
import * as steading from "./steading";
import * as unthank from "./unthank";
import * as talk from "./town-talk";
import type { Job } from "./jobs";

const ID = "unthank", NOW = "unthank:now", FED = "unthank:fed", GAVE = "unthank:gave", START = 1;
export const SHUT = 0, FILLING = 2, BUSY = 3, FULL = 4;
type Kind = "food" | "wood" | "iron" | "stone";
export const KEEPS: Record<Kind, number> = { food: 160, wood: 120, iron: 24, stone: 24 };
const FIRST: Record<Kind, number> = { food: 48, wood: 24, iron: 0, stone: 0 };
/** What it gets through in a day, by step: meals, and bundles of timber. */
export const EATS = [4, 10, 16, 22, 28], BURNS = [2, 4, 5, 6, 8];
/** Timber that comes in by itself, off the drove and the shore. */
export const DRIFTS_IN = 4;
/** What each step up is built out of. The food is not used, only there; and it wants LEFT_DAYS of timber besides (needs). */
export const RISE: Record<Kind, number>[] = [
  { food: 0, wood: 0, iron: 0, stone: 0 }, { food: 30, wood: 12, iron: 0, stone: 0 }, { food: 48, wood: 24, iron: 2, stone: 0 },
  { food: 66, wood: 32, iron: 4, stone: 6 }, { food: 84, wood: 40, iron: 6, stone: 6 },
];
/** Tallow, from the farms, on a board at the alehouse: what each sends in a day, by its step, and the most there is a place for. */
export const RENDERS = [0, 0.5, 1, 2], TALLOW_KEEPS = 24, TALLOW_FIRST = 8;
/** What comes down in a day from each part of Godleave that is held and being cleared (goodleave-lamps.ts). */
export const BROUGHT_DOWN = { wood: 2, iron: 1 / 3 };
export const MEAL = 8;                                  // of healing
const HOUR = 3_600_000;
export const HELD_H = 72, SHORT_H = 48, LEFT_DAYS = 3, QUIET_MS = 72 * HOUR, WEEK_MS = 168 * HOUR;

export const stepOf = (z: ZoneDO): number => country.step(z, ID, START);
function store(z: ZoneDO): Record<string, number> {
  const c = country.counts(z, ID, START);
  if (c.food === undefined) { Object.assign(c, FIRST); c.at = z.country.ran; }
  return c;
}
const has = (z: ZoneDO, k: Kind): number => z.country.places[ID]?.n?.[k] ?? FIRST[k];
// An hour of any of these is so many whole parts in 18000, and so is an eighth of a meal and a
// store saved in thousandths. So a day's hours add up to the day, however many of them there are.
const PARTS = 18_000, exact = (n: number): number => Math.round(n * PARTS) / PARTS;
const put = (z: ZoneDO, k: Kind, n: number): void => { const c = store(z); c[k] = exact(Math.max(0, Math.min(KEEPS[k], c[k]! + n))); z.markSimDirty(); };
/** An hour of what comes in, and what goes, out of a day of each. True: there was not enough of it for the hour. */
function hour(z: ZoneDO, k: Kind, comes: number, goes: number): boolean {
  const lack = exact(has(z, k) + (comes - goes) / 24) < 0;
  put(z, k, (comes - goes) / 24);
  return lack;
}
/** How much more of it there is a place for. */
export const room = (z: ZoneDO, k: Kind): number => Math.max(0, KEEPS[k] - has(z, k));
/** Cakes of it on the board. */
export const tallow = (z: ZoneDO): number => z.country.places[ID]?.n?.tallow ?? TALLOW_FIRST;
export function putTallow(z: ZoneDO, n: number): void { const c = store(z); c.tallow = Math.max(0, Math.min(TALLOW_KEEPS, tallow(z) + n)); z.markSimDirty(); }
/** How the town is off, as it bears on where its people take themselves (town-life.ts). */
export function faring(z: ZoneDO): { short: boolean; plenty: boolean; timber: boolean; raided: boolean; good: boolean } {
  const n = z.country?.places[ID]?.n, food = z.country ? daysOf(z, "food") : 2;
  return { short: (n?.short ?? 0) > 0 || food < 1, plenty: food >= 6, timber: z.country ? has(z, "wood") >= 24 : false, raided: n?.hit !== undefined && z.country.ran - n.hit < RAID_TOLD_MS, good: z.country ? stepOf(z) >= BUSY : false };
}
const RAID_TOLD_MS = 8 * HOUR; // two of the world's days of keeping in
const daysOf = (z: ZoneDO, k: "food" | "wood"): number => has(z, k) / (k === "food" ? EATS : BURNS)[stepOf(z)]!;

// ---- who is here ---------------------------------------------------------------------------------
const FROM: Record<string, number> = { [BAKER]: 1, [SMITH]: 1, [TANNER]: FILLING, [CARTER]: BUSY };
/** Everybody with work out on a note. Asked for every one of them on every beat, so one count
 *  a second does for all, and a new one as soon as a note is taken or handed in. */
const owing = new WeakMap<ZoneDO, { of: unknown; size: number; at: number; by: Set<string> }>();
function owesWork(z: ZoneDO, id: string): boolean {
  if (!z.jobsTaken?.size) return false;
  const now = Date.now();
  let o = owing.get(z);
  if (!o || o.of !== z.jobsTaken || o.size !== z.jobsTaken.size || now - o.at >= 1_000 || now < o.at) owing.set(z, o = { of: z.jobsTaken, size: z.jobsTaken.size, at: now, by: new Set([...z.jobsTaken.values()].map((t) => t.job.by)) });
  return o.by.has(id);
}
/** They live here now. Nobody leaves with work of theirs still out on a note. */
export const lives = (z: ZoneDO, id: string): boolean => FROM[id] === undefined || stepOf(z) >= FROM[id]! || owesWork(z, id);
/** The heel of bread on the baker's step is hers, and goes with her. */
export const regrows = (z: ZoneDO, item: string, at: string): boolean => at !== "the-bakers-step" || item !== "heel-of-bread" || lives(z, BAKER);
const SHUTS = new Set(["the-reeve", "the-bonesetter", "the-skinner", "the-lamplighter", BAKER, SMITH, TANNER, CARTER]);
/** In a town shut up, two of them deal; the rest only settle what is owed. */
export const deals = (z: ZoneDO, id: string): boolean => stepOf(z) > SHUT || !SHUTS.has(id) || owesWork(z, id);
export const posts = (z: ZoneDO, id: string): boolean => stepOf(z) > SHUT || !SHUTS.has(id);
export const lampsOut = (z: ZoneDO): boolean => stepOf(z) === SHUT;
/** A watch at both bars, all night. */
export const watched = (z: ZoneDO): boolean => stepOf(z) >= FULL;
export const tans = (z: ZoneDO): boolean => stepOf(z) >= FILLING;
export const marketOdds = (z: ZoneDO): number => stepOf(z) >= BUSY ? 2 : 1;

// ---- the hours -------------------------------------------------------------------------------------
const FIELDS = new Set([...FARM_ROOMS, ...NORTH_GROUND.field!, ...UNTHANK_ROOMS]);
/** A big hunter with its den inside the fields. A badger is none, unless it has got the taste for people: they farm round it. */
export function denned(z: ZoneDO): Creature | undefined {
  for (const c of z.creatures.values()) if (c.hp > 0 && c.home && FIELDS.has(c.home) && STARVE_HUNTERS.has(c.templateId) && !SMALL_HUNTERS.has(c.templateId) && !HOLLOW.has(c.templateId) && (c.manHunter || !BADGERS.includes(c.templateId))) return c;
  return undefined;
}
const quiet = (z: ZoneDO): boolean => { const hit = store(z).hit; return hit === undefined || z.country.ran - hit >= QUIET_MS; };
/** What there must be of it before the town can come to this step. */
export const needs = (to: number, k: Kind): number => RISE[to]![k] + (k === "wood" ? BURNS[to]! * LEFT_DAYS : 0);
const enough = (z: ZoneDO): boolean => { const to = stepOf(z) + 1; return to <= FULL && (Object.keys(KEEPS) as Kind[]).every((k) => has(z, k) >= needs(to, k)); };
export function tick(z: ZoneDO): void {
  if (!z.sessions.size || !unthank.stands(z)) return;
  const c = store(z);
  const since = z.country.ran - (c.at ?? 0);
  if (since < HOUR) return;
  c.at = since < 2 * HOUR ? c.at! + HOUR : z.country.ran; // what is over goes to the next hour; one hour at a time, whatever has happened
  if (!c.v) { c.v = 1; c.held = c.short = 0; } // both were counted another way before 2026-12-24, and nobody is to be shut up for it
  const step = stepOf(z);
  const hungry = hour(z, "food", steading.STEADS.reduce((n, s) => n + steading.SENDS[steading.stepOf(z, s.by)]!, 0), EATS[step]!);
  const hill = step > SHUT ? lamps.settled(z) : 0; // there is nobody to fetch it for a town shut up
  const cold = hour(z, "wood", DRIFTS_IN + hill * BROUGHT_DOWN.wood, BURNS[step]!);
  if (hill) put(z, "iron", hill * BROUGHT_DOWN.iron / 24);
  c.tallow = Math.min(TALLOW_KEEPS, Math.round((tallow(z) + steading.STEADS.reduce((n, s) => n + RENDERS[steading.stepOf(z, s.by)]!, 0) / 24) * 1000) / 1000);
  c.held = enough(z) && !denned(z) ? Math.min(HELD_H, (c.held ?? 0) + 1) : 0; // three days together: an hour short of anything, or a beast in the fields, and they begin again
  if (hungry || cold) c.short = Math.min(SHORT_H, (c.short ?? 0) + 1);
  else if (daysOf(z, "food") >= 1 && daysOf(z, "wood") >= 1) c.short = Math.max(0, (c.short ?? 0) - 1); // a stick on the pile is not a town out of trouble
  if ((hungry || cold) && step > SHUT && c.short! >= SHORT_H) return falls(z, hungry ? "for want of anything to eat" : "for want of timber");
  if (c.held >= HELD_H && quiet(z)) rises(z); // the quiet after a raid is the same three days: it set `held` to nothing (raided)
}
/** The big raid got what it came for (big-raid.ts). */
export function raided(z: ZoneDO): void {
  if (!z.sessions.size) return;
  const c = store(z), was = c.hit;
  c.hit = z.country.ran;
  c.held = 0;
  z.markSimDirty();
  talk.hear(z, "raid", "", "", "the-farms-cross");
  if (was !== undefined && z.country.ran - was < WEEK_MS) falls(z, "after two raids in a week");
}
function rises(z: ZoneDO): void {
  const to = stepOf(z) + 1, c = store(z);
  if (!country.up(z, ID, FULL, START)) return;
  for (const k of ["wood", "iron", "stone"] as const) put(z, k, -RISE[to]![k]);
  c.held = c.short = 0;
  chronicle.placeUp(z, "the-town-green", UP[to]![0], country.credit(z, NOW, `${ID}:${to}`, 1));
  tell(z, UP[to]![1]);
}
function falls(z: ZoneDO, why: string): void {
  if (!country.down(z, ID, START)) return;
  const c = store(z);
  c.held = c.short = 0;
  if (stepOf(z) === SHUT) { // and what the baker had put out for anybody goes too
    const step = z.ground.get("the-bakers-step") ?? [], heel = step.indexOf("heel-of-bread");
    if (heel >= 0) z.ground.set("the-bakers-step", step.filter((_, i) => i !== heel));
  }
  chronicle.placeDown(z, "the-town-green", `Unthank, a smaller town, ${why}`);
  tell(z, DOWN[stepOf(z)]!);
}
function tell(z: ZoneDO, line: string): void { for (const r of UNTHANK_ROOMS) { z.roomFeed(r, line, undefined, false, "evt"); z.refreshRoomCtx(r); } }
const UP: [string, string][] = [["", ""],
  ["Unthank, with its doors open again", "All along the street boards are being pulled off doors. Somebody has come up the road with an anvil's worth of tongs on their back, and there is flour being carried in."],
  ["Unthank, and somebody behind the last door in the Strangers' Row", "Somebody is being shown to the last door in the Strangers' Row, with most of the town behind, helping. There is a moment while the key is found."],
  ["Unthank, and another front on the Newcomers' Street", "A roof tree goes up over the Newcomers' Street, and there is a cheer. Somebody who came up the road with a cart has asked where the carts go."],
  ["Unthank, and not a bed to spare in it", "They have taken the end wall out of the Shared House kitchen to get the table to go in longer. Two men with staves are being walked out to each of the bars, and told what to shout."]];
const DOWN = [
  "Nails are going in, all along the street, one door and then the next. The baker goes by with a bundle, and the smith after, with what he can carry, and they go out by the West Bar and down the road.",
  "The tanner locks the last door in the Strangers' Row, and tries it, and goes off down the road with the key.",
  "The carter goes by with everything roped on, going west. One of the fronts on the Newcomers' Street has its shutters up.",
  "The men have been called in from the bars. The Shared House table is being sawn shorter, and nobody is saying much over it."];

// ---- giving to it --------------------------------------------------------------------------------------
const ITEM: Record<Exclude<Kind, "food">, string> = { wood: WOOD_ID, iron: IRON_ID, stone: CUT_STONE_ID };
const WHAT: Record<Exclude<Kind, "food">, [string, string]> = { wood: ["a bundle of split wood", "bundles of split wood"], iron: ["a bar of forge iron", "bars of forge iron"], stone: ["a block of cut stone", "blocks of cut stone"] };
const loose = (s: Session, id: string) => s.items.filter((c) => c.itemId === id && c.serial === null && !c.equipped);
/** Whose doing it was, and, if it was food, who the alewife speaks of. */
function gave(z: ZoneDO, s: Session, k: Kind): void {
  country.hand(z, NOW, s);
  const c = country.counts(z, GAVE);
  for (const [pk, at] of Object.entries(c)) if (z.country.ran - at >= WEEK_MS) delete c[pk];
  c[s.pubkey] = z.country.ran;
  talk.hear(z, k === "food" ? "fed" : "stores", s.name, { food: "", wood: "timber", iron: "iron", stone: "stone" }[k], s.roomId);
  if (k !== "food") return;
  country.forget(z, FED); // she has the one name in her head
  country.hand(z, FED, s);
}
/** Has this one given to the town this week? */
export const gaveLately = (z: ZoneDO, pk: string): boolean => { const at = z.country.places[GAVE]?.n?.[pk]; return at !== undefined && z.country.ran - at < WEEK_MS; };
/** Out of the hand and into the store in one step, then the pack's rows go (settle.ts). */
async function hands(z: ZoneDO, s: Session, rows: { rowId: string }[], k: Kind, n: number): Promise<void> {
  const gone = new Set(rows.map((r) => r.rowId));
  s.items = s.items.filter((c) => !gone.has(c.rowId));
  put(z, k, n);
  gave(z, s, k);
  z.sendStatus(s);
  await settle.thefts(z, s.pubkey, [...gone]);
}
/** Timber from somebody the wright has not forgiven yet (bridge-hold.ts): it is the one thing she takes off them. */
export async function makesGood(z: ZoneDO, s: Session, many: string | undefined): Promise<void> {
  const owed = bridgeHold.grudge(z, s.pubkey), mine = loose(s, WOOD_ID), rows = mine.slice(0, Math.min(owed, many && /^\d+$/.test(many) ? Math.max(1, Number(many)) : mine.length));
  if (!rows.length) return z.send(s, "You have no split wood on you.");
  const left = bridgeHold.amends(z, s.pubkey, rows.length);
  await hands(z, s, rows, "wood", rows.length);
  z.send(s, `You put ${rows.length === 1 ? WHAT.wood[0] : `${rows.length} ${WHAT.wood[1]}`} along the wall, with the town's. ${left ? `The wright watches you do it. "${cap(NUMBER[left]!)} more," she says.` : "The wright looks along it for some time. \"All right,\" she says. \"That's that, then. What did you want?\""}`, "gain");
  z.roomFeed(s.roomId, `${s.name} puts wood along the wall for the town, and nobody thanks them for it.`, s.pubkey, false);
  unthank.speak(z, "the-wright", s);
  z.refreshRoomCtx("the-timber-yard");
}
const NUMBER = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** Timber, iron or stone put by for the town, with the wright there to count it (bridge.give). */
export async function give(z: ZoneDO, s: Session, k: Exclude<Kind, "food">, many: string | undefined): Promise<void> {
  const mine = loose(s, ITEM[k]), left = Math.floor(room(z, k));
  if (!mine.length) return z.send(s, `You have no ${k === "stone" ? "cut stone" : k === "wood" ? "split wood" : "forge iron"} on you.`);
  if (!left) { z.send(s, `"The town has all the ${k} it can keep," says the wright. "Come back when it's burnt some."`); return unthank.speak(z, "the-wright", s); }
  const rows = mine.slice(0, Math.min(left, many && /^\d+$/.test(many) ? Math.max(1, Number(many)) : mine.length));
  const what = rows.length === 1 ? WHAT[k][0] : `${rows.length} ${WHAT[k][1]}`;
  await hands(z, s, rows, k, rows.length);
  z.send(s, `You put ${what} along the wall, with the town's. The wright knocks on ${rows.length === 1 ? "it" : "the nearest of them"}, and listens, and nods.`, "gain");
  z.roomFeed(s.roomId, `${s.name} puts ${what} along the wall for the town.`, s.pubkey, false);
  unthank.speak(z, "the-wright", s);
  z.refreshRoomCtx("the-timber-yard");
}
const WATER = new Set(["well-water", "melt-water"]);
/** Something on this one that would do for a meal: the least of what will, or the most of what nearly will. */
export function mealOf(z: ZoneDO, s: Session): CarriedItem | undefined {
  const all = s.items.filter((c) => c.serial === null && !c.equipped && !rotten(c)).map((c) => ({ c, n: mealsIn(z, c.itemId) })).filter((x) => x.n > 0).sort((a, b) => a.n - b.n);
  return (all.find((x) => x.n >= 1) ?? all.at(-1))?.c;
}
/** One whole dinner off this one: a thing that is a meal, or two of a thing that is half of one. */
export function dinnerOf(z: ZoneDO, s: Session): CarriedItem[] | undefined {
  const one = mealOf(z, s);
  if (!one || mealsIn(z, one.itemId) >= 1) return one && [one];
  const by = new Map<string, CarriedItem[]>();
  for (const c of s.items) if (c.serial === null && !c.equipped && !rotten(c) && mealsIn(z, c.itemId)) by.set(c.itemId, [...(by.get(c.itemId) ?? []), c]);
  return [...by.values()].filter((l) => l.length > 1).map((l) => l.slice(0, 2)).sort((a, b) => mealsIn(z, a[0]!.itemId) - mealsIn(z, b[0]!.itemId))[0];
}
/** Food named, or just `food`: every one of that kind that is fit to eat, and what each is worth in meals. */
export function mealsMeant(z: ZoneDO, s: Session, word: string): { rows: CarriedItem[]; each: number } | undefined {
  const w = word.trim().toLowerCase().replace(/^(\d+|all)\s+/, "").replace(/\s+to (the )?(men|man|hookm[ea]n)$/, "");
  const first = /^(food|a meal|meal|meals)$/.test(w) ? mealOf(z, s) : w ? s.items.find((c) => c.serial === null && !c.equipped && !rotten(c) && mealsIn(z, c.itemId) > 0 && nameMatches(z.world!.itemTemplates.get(c.itemId)?.name ?? "", w)) : undefined;
  return first && { rows: loose(s, first.itemId).filter((c) => !rotten(c)), each: mealsIn(z, first.itemId) };
}
/** A meal taken in toll at the bridge (bridge-hold.ts). */
export const tollIn = (z: ZoneDO, itemId: string): void => put(z, "food", mealsIn(z, itemId));
const mealsIn = (z: ZoneDO, itemId: string): number => { const t = z.world!.itemTemplates.get(itemId); return t?.edible && !WATER.has(itemId) && t.heal >= MEAL / 2 ? t.heal / MEAL : 0; };
/** Gone off. She will not put it in front of anybody. */
export const rotten = (c: { itemId: string; acquiredAt?: number }): boolean => !FOOD_KEEPS.has(c.itemId) && foodState(c.acquiredAt, c.itemId) === "spoiled";
/** Where the alewife has the pot, the shelf and the board: not when she is out walking (2026-12-31). */
export const atPot = (z: ZoneDO, room: string, now = Date.now()): boolean => room === "the-alehouse" || room === "the-alehouse-yard" || (room === "the-town-green" && unthank.trading(z, now));
/** `give hardtack`, `give 3 hardtack`, to the alewife. True: it was food you meant. */
export async function feed(z: ZoneDO, s: Session, word: string): Promise<boolean> {
  const m = /^(\d+|all)?\s*(.*)$/.exec(word.trim().toLowerCase())!, name = (id: string) => z.world!.itemTemplates.get(id)?.name ?? "";
  const meant = m[2] ? s.items.filter((c) => c.serial === null && z.world!.itemTemplates.get(c.itemId)?.edible && nameMatches(name(c.itemId), m[2]!)) : [];
  if (!meant.length) return false;
  if (!atPot(z, s.roomId)) { z.send(s, "\"Not out here,\" says the alewife. \"I've nowhere to put it down. Bring it to the alehouse.\""); unthank.speak(z, "the-alewife", s); return true; }
  const first = meant.find((c) => !rotten(c));
  if (!first) { z.send(s, `The alewife smells ${name(meant[0]!.itemId)} before you have it all the way out. "No," she says. "Not even in the pot."`); unthank.speak(z, "the-alewife", s); return true; }
  const each = mealsIn(z, first.itemId);
  if (!each) { z.send(s, `The alewife looks at ${name(first.itemId)}, and then at you. "That's not a dinner," she says. "You have it."`); unthank.speak(z, "the-alewife", s); return true; }
  const left = Math.floor(room(z, "food") / each);
  if (!left) { z.send(s, "\"I've nowhere to put it,\" says the alewife. \"I never thought I'd say that. Eat it yourself, you look as if you should.\""); unthank.speak(z, "the-alewife", s); return true; }
  const all = loose(s, first.itemId).filter((c) => !rotten(c)), rows = all.slice(0, Math.min(left, m[1] === "all" ? all.length : Math.max(1, Number(m[1] ?? 1))));
  if (!rows.length) return false;
  await hands(z, s, rows, "food", rows.length * each);
  const what = name(first.itemId) + (rows.length === 1 ? "" : rows.length === 2 ? ", and another," : `, and ${rows.length - 1} more like it,`);
  z.send(s, `The alewife takes ${what} and goes and puts ${rows.length === 1 ? "it" : "them"} on the larder shelf, and comes back, and has a good look at you, so as to know you again.`, "gain");
  z.roomFeed(s.roomId, `${s.name} gives the alewife something for the larder.`, s.pubkey, false);
  unthank.speak(z, "the-alewife", s);
  return true;
}
/** What to press: beside the alewife, and beside the wright. */
export function foodChips(z: ZoneDO, s: Session): string[] {
  if (room(z, "food") < 1) return [];
  const kinds = [...new Set(s.items.filter((c) => c.serial === null && mealsIn(z, c.itemId) && !rotten(c)).map((c) => c.itemId))];
  return kinds.slice(0, 3).map((id) => `give ${z.world!.itemTemplates.get(id)!.name.replace(/^(a|an|the) /i, "")}`);
}
export const goodsChips = (z: ZoneDO, s: Session): string[] => (["wood", "iron", "stone"] as const).filter((k) => room(z, k) >= 1 && loose(s, ITEM[k]).length).map((k) => `give ${k}`);
/** Work done for one of them that was for the town. True: it is in the store, and not on the shelf.
 *  `good`: how many of what was brought had not gone off. */
export function brought(z: ZoneDO, j: Job, s: Session, good = j.n ?? 1): boolean {
  if (j.by !== "the-reeve" && j.by !== "the-alewife" && j.by !== BAKER) return false;
  const k = (["wood", "iron", "stone"] as const).find((x) => ITEM[x] === j.target), n = j.n ?? 1, meals = mealsIn(z, j.target ?? "");
  if (j.by === "the-reeve" ? !k : !meals) return false;
  put(z, k ?? "food", k ? n : good * meals);
  if (k || good) gave(z, s, k ?? "food");
  return true;
}
/** There is a house waiting on iron. */
const wantsIron = (z: ZoneDO): boolean => { const to = stepOf(z) + 1; return to <= FULL && has(z, "iron") < needs(to, "iron"); };
/** What the reeve would have brought, just now: whatever the town is nearest to being without. */
export function asks(z: ZoneDO): (JobAsk & { why: string })[] {
  const step = stepOf(z), to = Math.min(FULL, step + 1), builds = step < FULL, out: (JobAsk & { why: string })[] = [];
  if (has(z, "wood") < needs(to, "wood")) out.push({ item: WOOD_ID, n: 4, say: "four bundles of split wood", diff: 2, pays: [["iron", 1], ["smoked-haunch", 2]], why: builds && daysOf(z, "wood") >= 4 ? "There is a house pegged out with string, and not the timber to put it up." : "There is not timber enough in the yard to see the town through." });
  if (wantsIron(z)) out.push({ item: IRON_ID, n: 2, say: "two bars of forge iron", diff: 2, pays: [["wardens-key", 1], ["bloodroot-poultice", 1], ["smoked-haunch", 2]], why: "There is a house wants straps, and none to put on it." });
  if (builds && has(z, "stone") < needs(to, "stone")) out.push({ item: CUT_STONE_ID, n: 2, say: "two blocks of cut stone", diff: 3, pays: [["iron", 2], ["smoked-haunch", 3]], why: "There is a house wants a doorstep, and something under it." });
  return out;
}

// ---- what it can pay ----------------------------------------------------------------------------------------
export type Fare = "hungry" | "cold" | "lean" | "good";
const DINNERS = new Set(["hardtack", "dried-meat", "smoked-haunch", "salt-fish"]), SMALL = new Set(["linen-dressing", "torch"]);
/** What a town job pays, by how the town is off (2026-12-29). Short of anything: what it is really for, and no dinner
 *  with it. Doing well: a dinner more, then one more of the thing itself, and at the full a torch or a dressing. A key
 *  is one key however well they do, and it is another dinner that goes with it. Shut up, it is as it always was.
 *  And the reeve hands out no iron with a house waiting on it: it is pelts till there is enough. */
export function pays(z: ZoneDO, base: [string, number][], by = ""): { goods: [string, number][]; fare?: Fare } {
  const step = stepOf(z), none = by === "the-reeve" && step !== SHUT && wantsIron(z), goods = base.map(([id, n]): [string, number] => [none && id === IRON_ID ? "wolf-pelt" : id, n]);
  if (step === SHUT || !goods.length) return { goods };
  const more = (id: string): void => { const at = goods.find(([x]) => x === id); if (at) at[1]++; else goods.push([id, 1]); };
  const fare: Fare | undefined = daysOf(z, "food") < 1 ? "hungry" : daysOf(z, "wood") < 1 ? "cold" : faring(z).short ? "lean" : undefined;
  if (fare) {
    if (!DINNERS.has(goods[0]![0])) return { goods: goods.filter(([id]) => !DINNERS.has(id)), fare };
    goods[0]![1] = Math.max(1, goods[0]![1] - 1); // a dinner is what it pays, so it is one the less
    return { goods, fare };
  }
  if (step < FILLING) return { goods };
  const dinner = goods.find(([id]) => DINNERS.has(id))?.[0] ?? "dried-meat";
  more(dinner);
  if (step >= BUSY) {
    const thing = goods.some(([id]) => id.endsWith("-key")) ? undefined : goods.find(([id]) => !DINNERS.has(id) && !SMALL.has(id))?.[0] ?? goods[0]![0];
    more(thing ?? dinner);
  }
  if (step >= FULL) more(goods.some(([id]) => id === "torch") ? "torch" : "linen-dressing");
  return { goods, fare: "good" };
}
/** ...and with some of it done by other hands: no dinner, or the last thing off the end of it. */
export function less(goods: [string, number][]): [string, number][] {
  const [first, ...rest] = goods;
  if (!first) return goods;
  if (DINNERS.has(first[0])) return [[first[0], Math.max(1, first[1] - 1)], ...rest];
  return goods.some(([id]) => DINNERS.has(id)) ? goods.filter(([id]) => !DINNERS.has(id)) : rest.length ? goods.slice(0, -1) : [[first[0], Math.max(1, first[1] - 1)]];
}
/** ...and what is said with it, of the day the note was written: the town may be off some other way by now. */
const WHY: Record<Exclude<Fare, "good">, string> = { hungry: "There was hardly one for us.", cold: "There wasn't the wood to cook our own.", lean: "We'd been going without, ourselves." };
export const fareSaid = (fare: Fare, goods: [string, number][], he: string): string =>
  fare === "good" ? ` "There's a bit over what it used to be," ${he} says. "We were doing well enough for it when I wrote that out."`
    : ` "${goods.some(([id]) => DINNERS.has(id)) ? "I had to make it a dinner less" : "I'd no dinner to put with it"}," ${he} says. "${WHY[fare]}"`;

// ---- what there is to see of it ----------------------------------------------------------------------------
const swap = (text: string, a: string, b: string): string => text.replace(a, b);
/** Rooms that read another way with nobody in them, and what is in them then. */
const EMPTY: Record<string, { text: string; look: [RegExp, string] }> = {
  "the-bakehouse": { text: "An oven like a cave takes up one whole wall, and it is cold to the back. The table has been scrubbed white and left. One loaf is on the shelf, as hard as a brick, marked with a thumb and put where it can be seen.",
    look: [/^(loaf|thumb|oven|table|shelf)$/, "It is the same thumb. There is a note under the loaf, and it says BACK SOON, and it has been there long enough to curl."] },
  "the-bakers-step": { text: "The step outside the bakehouse, wide, cold underfoot, with a dip worn in the middle where people used to stand and pretend to be passing. The sparrows have had the crumbs out of the cracks. The board on the sill has been turned on its face.",
    look: [/^(step|cracks?|board|sill|dip)$/, "On the underneath of the board somebody small has drawn a loaf, with rays coming off it, as you would draw the sun."] },
  "the-smiths-house": { text: "A front room with a bedstead and nothing on it, and through a leather curtain a back one with a dead hearth and a stump. There are pegs along the wall for tongs, in order of size, and no tongs. A sword is over the door, rusted into its nails.",
    look: [/^(pegs?|tongs|sword|stump|hearth|bedstead|curtain)$/, "He has drawn round each of the tongs with a burnt stick, so that they could be hung up right again by anybody."] },
};
const BOARDED: Record<string, string> = {
  "the-strangers-row": "Three of the five doors have a board nailed across.", "the-newcomers-street": "About half of the fronts have been boarded, and the step in front of each has moss on it.",
  "the-newer-houses": "Three of the six have boards on the windows.", "the-lamp-court": "There is a cobweb over the little glass door of the lamp, and it has not been broken for some time.",
  "the-anvil-yard": "The anvil has gone the same brown all over, and nobody has struck it lately.",
};
const LAST = "By each is a nail with a key on it, and by the last, two nails, and no key.";
export function roomText(z: ZoneDO, at: string, text: string): string {
  if (!UNTHANK_ROOMS.has(at)) return text;
  const step = stepOf(z);
  if (step === SHUT && EMPTY[at]) return EMPTY[at]!.text;
  switch (at) {
    case "the-west-bar": return step === SHUT ? swap(text, "between painted doors, and there is a smell of bread.", "between painted doors, and a good many of them have a board across.") : text;
    case "the-strangers-row": return step >= FILLING ? swap(text, LAST, "By each is a nail with a key on it. By the last there are two nails, and the key is on the second, on a new piece of string.") : text;
    case "the-newcomers-street": return step >= BUSY ? `${text} The newest front has its shutters painted already, and its doorstep is in, with the clay still yellow round it.` : text;
    case "the-shared-house": return step >= FULL ? swap(text, "The kitchen table has been made longer three times.", "The kitchen table has been made longer four times, and goes out through a gap in the wall into what was a shed.") : text;
    case "the-skin-yard": return step >= FILLING ? `${text} The far half of it has been let to a tanner, and there are twice the frames there were.` : text;
    default: return text;
  }
}
const NAMED: Record<string, [number, string]> = { "the-strangers-row": [2, "over the last door"], "the-newcomers-street": [3, "over the newest of the doors"], "the-shared-house": [4, "along the edge of the table, on the new part"] };
const named = (z: ZoneDO, at: string): string => { const h = NAMED[at]; return h && stepOf(z) >= h[0] ? country.roll(z, `${ID}:${h[0]}`) : ""; };
const LARDER = ["The larder door is standing open, and there is nothing on the shelves in there but the paper they were lined with.", "Through the larder door there are a few things on the lowest shelf, set well apart, to look like more.",
  "Through the larder door the shelves are about half full, and somebody has written on the edge of each what day it is for.", "The larder door will not shut, for what is in there."];
const STACK = ["The place along the wall where the town's own timber goes is bare, down to the laths.", "There are a few bundles along the wall, where the town's own timber goes.",
  "The town's own timber is stacked along the wall, as high as a waist.", "The town's own timber is stacked along the wall to the top of the fence, and has been roped."];
const BOARD = ["There is a board by the door with TALLOW chalked over it, and rings of grease where some has been.", "A few cakes of tallow stand on a board by the door, with ONE DINNER EACH chalked over them.",
  "Cakes of tallow stand on a board by the door, in stacks, with ONE DINNER EACH chalked over them."];
const heap = (days: number): number => days <= 0.2 ? 0 : days < 3 ? 1 : days < 8 ? 2 : 3;
export function lookLines(z: ZoneDO, at: string): string[] {
  if (!UNTHANK_ROOMS.has(at) || !unthank.stands(z)) return [];
  const out: string[] = [], step = stepOf(z);
  if (step === SHUT && BOARDED[at]) out.push(BOARDED[at]!);
  if (at === "the-alehouse") out.push(LARDER[heap(daysOf(z, "food"))]!, BOARD[tallow(z) < 1 ? 0 : tallow(z) < 8 ? 1 : 2]!);
  if (at === "the-timber-yard") {
    const by = [has(z, "iron") >= 1 ? "iron in the rack" : "", has(z, "stone") >= 1 ? "cut stone laid on sleepers" : ""].filter(Boolean);
    out.push(STACK[heap(daysOf(z, "wood"))]! + (by.length ? ` There is ${by.join(", and ")} beside it.` : ""));
  }
  if (step >= FULL && at === "the-town-green") out.push("There is smoke from every chimney in the town. You could count them, and people do.");
  if (named(z, at)) out.push(`There are names cut ${NAMED[at]![1]}.`);
  return out;
}
/** The watch, by night: they keep out of the light, so as to see further. */
export const barLine = (z: ZoneDO, at: string, out = false): string | null => watched(z) && (at === "the-west-bar" || at === "the-east-bar") ? "Two men with staves are sitting up by the bar, back to back, " + (out ? "with every torch by them out." : "just outside the light of the torches.") : null;
/** A close look at what is not as it was written. Null: the room's own look answers. */
export function look(z: ZoneDO, at: string, arg: string): string | null {
  if (!UNTHANK_ROOMS.has(at)) return null;
  const a = arg.trim().toLowerCase().replace(/^(the|a|an) /, ""), step = stepOf(z), empty = step === SHUT ? EMPTY[at] : undefined;
  if (empty) return empty.look[0].test(a) ? empty.look[1] : Object.keys(ROOM_FEATURES[at] ?? {}).some((k) => k.split("|").includes(a)) ? "That is not here now." : null;
  if (/^(names?|lintel)$/.test(a) && named(z, at)) return `They are not chalk. They have been cut, and cut deep: ${named(z, at)}.`;
  if (at === "the-strangers-row" && step >= FILLING && /^(nails?|doors?|keys?|string)$/.test(a)) return "The key was made for that lock by somebody who had only the lock to go by. It has been filed, and tried, and filed. The other nail has been left where it is. Nobody seems to know what it was for, and nobody has liked to pull it out.";
  if (at === "the-newcomers-street" && step >= BUSY && /^(stones?|doorsteps?|shutters?|clay)$/.test(a)) return "Next after the square of brick there is a piece of hearthstone, with the black still on one side of it. It has been carried a long way in somebody's arms. You can tell, because the corners are not chipped.";
  if (at === "the-alehouse" && /^(larder|shelves|shelf)$/.test(a)) return LARDER[heap(daysOf(z, "food"))]!;
  return null;
}

// ---- what is said of it ----------------------------------------------------------------------------------------
const last = (z: ZoneDO): string | undefined => country.hands(z, FED).at(-1); // the last to bring food
/** What the wright adds, when she is asked what she wants. */
export function wants(z: ZoneDO): string {
  const builds = stepOf(z) < FULL, more = (["iron", "stone"] as const).filter((k) => builds && has(z, k) < needs(stepOf(z) + 1, k)).map((k) => k === "stone" ? "cut stone" : k);
  const wood = ["The town has no timber left at all.", "The town has timber for a day or two.", builds ? "The town has timber enough for now, and would build with more." : "The town has timber enough for now.", "The town has all the timber it could ask for."][heap(daysOf(z, "wood"))]!;
  return `She keeps the town's store as well. ${wood}${more.length ? ` There is a house waiting on ${more.join(" and ")}.` : ""} ('give wood', 'give iron' and 'give stone' are for the town. 'give wood for the bridge' is for the bridge.)`;
}
/** One of them, when there is something to say of the town. */
export function news(z: ZoneDO, id: string): string | null {
  const step = stepOf(z), food = heap(daysOf(z, "food")), wood = heap(daysOf(z, "wood")), who = last(z);
  if (id === "the-alewife") return food === 0 ? "\"There's the one pot,\" says the alewife, \"and that's what there is. I've put more water in it than I'd like my mother to know. If you've anything on you that a person could eat, I'll take it.\""
    : food === 1 ? "\"I've two days on my shelves,\" says the alewife. \"I keep moving it about. I'd be glad of anything. I'm not proud.\""
    : who ? `"${who}'s fed people here that never saw ${who}'s face," says the alewife. "I tell them the name."` : null;
  if (id === "the-wright") return wood === 0 ? "\"They've started on the fences,\" says the wright. \"I've had a man in the shop looking at my bench. The town wants wood, never mind the bridge.\"" : null;
  if (id === "the-reeve") {
    const c = z.country.places[ID]?.n, near = denned(z), beast = near && z.world!.mobTemplates.get(near.templateId)?.name;
    if (step === SHUT) return "\"Half of them went back down the road,\" says the reeve. \"I've kept the pages. Wood, and something to eat, and a quiet week. I don't think it's a great deal to ask for.\"";
    if ((c?.short ?? 0) >= SHORT_H / 2) return `"People are packing," the reeve says. "They haven't said. You hear them being quiet about it. We want ${food === 0 ? "food" : "wood"}, and we want it now."`;
    if (beast) return `"There's ${beast} laid up in the fields," says the reeve. "Living there. Nobody'll build at that end while it does."`;
    if (c?.hit !== undefined && z.country.ran - c.hit < WEEK_MS) return "\"They had what they came for, that time,\" the reeve says of the reivers. \"If they do it again this week, there's people here won't stop to see the third.\"";
    return (c?.held ?? 0) > 0 && step < FULL ? "\"There's been somebody asking on the road if we've room,\" says the reeve. \"I said, give us a few days. Keep it like this and I'll say yes.\"" : null;
  }
  return step === SHUT && SHUTS.has(id) ? `"There's nothing doing," says ${unthank.nameOf(id)}. "There's nobody to do it for. Ask the alewife, if you've something to eat, or the wright, if you've wood."` : null;
}
export const nothingDoing = (id: string): string => `${cap(unthank.nameOf(id))} shakes ${id === "the-reeve" || id === BAKER || id === TANNER ? "her" : "his"} head. There is no work here just now, and nothing to pay for it with.`;
