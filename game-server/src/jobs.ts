// JOBS ON THE BOARD (2026-12-06). The bounty board only ever paid for a trophy you
// happened to bring home; it gave nobody a reason to set out. Alongside it now the
// keeper posts WORK: go there, bring this back, see that, carry this, thin those
// out. Each posting is built from what the world is doing right now (the living
// creatures, what lies on the ground, the tide, the moon, the snow), so no two
// boards are alike, and the board answers the world rather than a fixed list.
//
// WHO WANTS WHAT is data (JOB_WANTS): an NPC names the kinds of work it posts, the
// country it cares about and what it pays in, and the generator fills its board
// from that. The keeper is the first; every new country and every new NPC comes
// with a want list of its own (rome, 2026-12-06).
//
// The keeper names the place and the job, never the way there or what waits on
// it (information has a toll). The cave is work like anywhere else; he still says
// nothing of its water or its falls. Job items (the find, the parcel, the note)
// are ordinary things: they go in the lockbox like anything else (rome, 2026-12-06).
//
// THE NOTE IS THE JOB (rome, 2026-12-06). Taking work gets you the keeper's note,
// and the job lives on the paper, not on your name: whoever holds the note does
// the work and is paid for it, and the keeper burns it when it is settled. Die
// with it and it lies with everything else you carried, for anyone to pick up and
// finish; lose it and the work is lost. It rides the same instanced identity as a
// journal or a map (journalId), so dropping, thieves, death and the lockbox all
// carry it. jobsTaken is keyed by that id.
//
// THE PAY IS GROUNDED: each kind of work pays in what it is, never a menu. A find
// is cut open and you take your share of what was in it; a hunt or a cull is paid
// out of the keeper's stores and the trophy stays yours; a parcel is paid for by
// the keeper it was carried to; what you gathered he keeps and pays your cut in
// food; a place seen is paid in word of a strongbox. One in four of the jobs that
// pay food pays in goods off his shelf instead, and the board names them.

import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { loadContainer } from "./containers";
import { loadHeld } from "./stacks";
import { loadInventory, type CarriedItem, type MobTemplate, type World, removeItemRow, voidMint } from "./world";
import { randInt, pick, chance, uuid } from "./rng";
import * as events from "./events";
import * as lakeIce from "./lake-ice";
import { cap, nameMatches, isBloodMoon, isNight, isFullMoon, plural } from "./zone-util";
import {
  DETAILED_MAP, VAULT_CAP, JOB_NOTE, SEA_ROOMS, INDOOR_ROOMS, DARK_ROOMS, PREYS_ON, HOLLOW, FLIERS,
  JOB_KINDS, JOB_WANTS, JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS, JOB_KEEP_MS, JOB_CARRIED, JOB_FIND, JOB_PARCEL,
  JOB_REGION_WORD, JOB_REGION_DANGER, JOB_FOOD_PAY, JOB_KEEPER_PAY, JOB_CARRY_TORCHES, JOB_CULL_FLOOR, JOB_FIND_WHY,
  JOB_WALK_TOP, JOB_FIGHT_BARS, JOB_KIT_PAY, REEVE_KIT_PAY, JOB_FORT_REGIONS, JOB_TOTAL_BARS, JOB_MANY, JOB_HORDE, JOB_BEASTS, JOB_LAIR_BEASTS,
  JOB_THIN_TOO, JOB_KILLER_WEIGHT, JOB_ANY_MIN, JOB_ANY_MAX, JOB_BANDS,
  JOB_CAUSE_WEIGHT, JOB_STARVED_SHARE, JOB_NEAR_GATE, MOON_DOOR_KEY,
  type JobKind, type JobPay, type JobWants,
} from "./zone-data";
import { only } from "./inspect";
import { inStock, matLeft, takeMat, putMat, sendBench, shopKey, shopOf } from "./gate";
import * as floorstamp from "./floorstamp";
import * as settle from "./settle";
import * as supply from "./supply";
import * as town from "./town";
import * as rising from "./rising";
import * as herds from "./herds";
import * as unthank from "./unthank";
import { FARMERS, WEAVER, WIDOW } from "./farm-folk";
import { UNTHANK_ROOMS } from "./north-life";
import { LAKE_WATER } from "./north-places";
import { northPlace } from "./north-names";
import * as farmWork from "./farm-work";
import * as trades from "./trades";
import * as eventJobs from "./event-jobs";

export type JobCond = "night" | "low-water" | "full-moon" | "snow" | "blood-moon";
/** One line of a job that names several: a beast by its own id, or so many of a kind. */
/** Both, on a beast by name: any other of that name in that country is as good (2026-12-29). */
export interface JobPart { id?: string; tmpl?: string; name: string; n: number }
export interface Job {
  id: string;            // short, unique on the board
  by: string;            // the NPC who posted it (JOB_WANTS id)
  kind: JobKind;
  region: string;
  room?: string;         // fetch / witness: the place
  also?: string;         // witness wager: a second place, for more
  target?: string;       // hunt: the creature's id; cull: the template; gather: the item
  name?: string;         // hunt: what it is called, kept for when it is gone
  tmpl?: string;         // hunt: its kind; any of that name in that country is as good as the one it was posted for. None on a man-hunter's: that one and no other
  n?: number;            // cull / gather: how many
  from?: string;         // carry: the gate the parcel is taken up at
  to?: string;           // carry: the gate it goes to
  load?: [string, number]; // carry: what is in the parcel, off one shelf and for another (supply.ts)
  bonusTo?: string;      // fetch wager: the farther gate that pays more
  cond?: JobCond;        // witness: when (none in the cave: no sky down there); cull: only what is killed then
  ev?: string;           // up only while something is happening, and which (event-jobs.ts)
  until?: number;        // ...and done by then, or not at all
  who?: string;          // witness: one of Unthank, to be found (late-home.ts)
  lair?: boolean;        // fetch: it lies on something's own ground
  great?: boolean;       // hunt: a boss or a named beast, that keeps to its place
  any?: string[];        // cull: any of these kinds, n in all
  parts?: JobPart[];     // several: everything on the note
  twice?: boolean;       // several: two great beasts, and more pay for the second
  diff: number;          // 1-5
  pay: JobPay;           // what it is paid in
  goods?: [string, number][]; // shelf, goods: what it pays; kit: what the town could spare, on a note taken of it
  fare?: town.Fare;      // on a town's note: how the town was off when it was written, if that changed the pay
  say?: string;          // gather: what is wanted, in their words; any other work of an event's: the whole line
  why?: string;          // the trouble it answers, in a few words (7.1); none for work with no cause
  own?: string;          // on nobody's board: which of a farmer's, the skinner's or the wright's pieces of work it is
  manHunter?: boolean;   // hunt: a man-hunter, posted while it lives and taken down when it dies (12.4)
}
/** WHAT A HAND-IN OWES, fixed in one step before anything is taken or paid, and
 *  saved, so a hand-in that breaks off halfway (a failed write, a restart) is
 *  finished on the next try exactly as it was promised, and paid once. */
export interface Settling {
  to: string;                                          // who handed it in, and is paid
  said: string;                                        // the keeper's line
  take: { rowId: string; serial: number | null }[];    // the note and what it was for
  pay: { itemId: string; n: number; verb: string; shelf?: boolean }[]; // in order
  map?: string;                                        // a country drawn onto a surveyor's map (notes from before the word)
  word?: boolean;                                      // word of a strongbox, spoken
  done: number[];                                      // units of pay already given
  bare?: boolean;                                      // there was no note: a trophy sold (trades.ts)
}
export interface TakenJob {
  job: Job;
  at: number;            // when it was taken
  wait?: number;         // a farmer's: time it did not run, while they would not see you (unthank.remember)
  by: string;            // who took it (the note may be in other hands by now)
  done?: boolean;        // hunt: killed; witness: seen
  also?: boolean;        // witness wager: the second place seen too
  count?: number;        // cull: how many so far
  tally?: number[];      // several: how many of each part so far
  held?: [string, number][]; // shelf: what is put by for this note, until it is paid or given back
  shop?: string;         // shelf: whose shelf it was put by from (one shop per region, 5.1); none = the Door's
  load?: [string, number]; // carry: what came off that shelf and is in the parcel, till it is delivered or given back
  loadShop?: string;     // carry: ...and whose shelf
  settling?: Settling;   // handed in: what is owed, fixed before anything is taken or paid
}

const DAY_MS = 24 * 3_600_000;

// ---- WHOSE WORK IT IS ------------------------------------------------------------
// A keeper's work is taken at a gate and settled at any gate. One of Unthank's people
// (JobWants.town) posts their own, where they stand, and only they settle it.
interface Voice { the: string; he: string; him: string; his: string; to: string }
const KEEPER: Voice = { the: "the keeper", he: "he", him: "him", his: "his", to: "a gate" };
const TOWN = new Map(JOB_WANTS.filter((w) => w.town).map((w): [string, Voice] => [w.id, { the: w.name, ...w.town!, to: w.name }]));
const FARM = new Map(FARMERS.map((p): [string, Voice] => { const she = p.id === WEAVER || p.id === WIDOW; return [p.id, { the: p.name, he: she ? "she" : "he", him: she ? "her" : "him", his: she ? "her" : "his", to: p.name }]; }));
const TRADE = new Map<string, Voice>([["the-skinner", { the: "the skinner", he: "he", him: "him", his: "his", to: "the skinner" }], ["the-wright", { the: "the wright", he: "she", him: "her", his: "her", to: "the wright" }]]);
export const voiceOf = (by: string): Voice => TOWN.get(by) ?? FARM.get(by) ?? TRADE.get(by) ?? KEEPER;
const nobodysKeeper = (by: string): boolean => voiceOf(by) !== KEEPER;
export const OWN = "own:"; // the id of work on nobody's board: this, whose it is, and which
const AT = "at:"; // a townsman's board is kept under this and who they are
const atGate = (z: ZoneDO, s: Session): boolean => !!z.world?.entryRooms?.has(s.roomId);
/** Whoever is here with a board of their own. */
const posters = (z: ZoneDO, s: Session): string[] => atGate(z, s) ? [] : unthank.idsAt(z, s.roomId).filter((id) => TOWN.has(id));
/** Whoever is here who has work of any kind to give, a farmer behind a barred door too. */
export function present(z: ZoneDO, s: Session, now = Date.now()): string[] {
  if (atGate(z, s)) return [];
  const door = farmWork.doorOf(z, s, now);
  return [...unthank.idsAt(z, s.roomId, now).filter(nobodysKeeper), ...(door ? [door] : [])];
}
/** Whose boards can be read from here: the gate's, or those of the people standing here. */
function keysHere(z: ZoneDO, s: Session): string[] {
  const here = posters(z, s);
  return here.length ? here.map((id) => AT + id) : present(z, s).length ? [] : [boardKeyAt(z, s.roomId)];
}
// THE NUMBERS GO WITH WHOEVER READ THEM (2026-12-28). In Unthank the list was kept on the board of whoever
// stood first in the room, and they come and go: somebody walked in, and "2" was no job, or some other one.
// One list to a wanderer, the last they read off anybody but a keeper: a restart loses it, and they read it again.
const lists = new WeakMap<ZoneDO, Map<string, string[]>>();
const townList = (z: ZoneDO, s: Session): string[] | undefined => lists.get(z)?.get(s.pubkey);
/** Everything wanted by whoever is here, read and numbered: the boards first, then what is on nobody's board. */
export function readHere(z: ZoneDO, s: Session, by?: string, now = Date.now()): Map<string, number> {
  const ids = [...(posters(z, s).length ? boardHere(z, s, now) : []), ...ownPosts(z, s, now)].map((j) => j.id);
  let all = lists.get(z);
  if (!all) lists.set(z, all = new Map());
  all.set(s.pubkey, ids);
  for (const [k, b] of z.jobBoards) if (k.startsWith(AT)) delete b.seen[s.pubkey]; // a list saved on one of their boards, from before this
  if (by) readOf.set(s, by); else readOf.delete(s);
  return new Map(ids.map((id, i): [string, number] => [id, i + 1]));
}
// WORK ON NOBODY'S BOARD (2026-12-28): what a farmer wants comes of how the farm stands, the skinner buys
// and the wright builds. None of the six wrote anything down, so there was no telling you had taken it on.
// Each is a posting like any other now, `own` saying which: made fresh whenever it is asked for.
const ownPosts = (z: ZoneDO, s: Session, now = Date.now()): Job[] => atGate(z, s) ? [] : [...trades.posts(z, s, now), ...farmWork.posts(z, s, now)];
/** How a piece of own work stands, for whoever holds the note. */
export interface Stands { is: "open" | "done" | "lost"; say: string; late?: boolean } // late: lost because its time ran out
function standing(z: ZoneDO, t: TakenJob, now = Date.now()): Stands {
  let who = t.by; // the note may have changed hands, and it is the hand that holds it that does the work
  for (const s of z.sessions.values()) if (s.items.some((c) => c.itemId === JOB_NOTE && !!c.journalId && z.jobsTaken.get(c.journalId) === t)) who = s.pubkey;
  return FARM.has(t.job.by) ? farmWork.standing(z, t, who, now) : trades.standing(z, t, who);
}
/** The notes of one of them in this pack, by id. */
export const notesOf = (z: ZoneDO, s: Session, by: string): [CarriedItem, TakenJob][] => liveNotes(z, s.items).filter(([, t]) => t.job.by === by);
/** The notes in this pack that somebody here wrote, all of them or those the words mean. */
export function notesHere(z: ZoneDO, s: Session, words: string, now = Date.now()): [CarriedItem, TakenJob][] {
  const here = present(z, s, now), a = words.trim().toLowerCase(), any = /^((the|his|her|my) )?(it|that|note|job|work)?$/.test(a), listed = /^\d+$/.test(a) ? townList(z, s)?.[Number(a) - 1] : undefined;
  return liveNotes(z, s.items).filter(([, t]) => here.includes(t.job.by) && (any || (listed ? t.job.id === listed : nameMatches(jobWords(z, t.job), a))));
}
/** Own work that is done, and only wants handing in. */
export const ready = (z: ZoneDO, t: TakenJob): boolean => !!t.job.own && standing(z, t).is === "done";
/** A note of own work is finished with: the work, and the paper. */
export async function doneWith(z: ZoneDO, s: Session, note: CarriedItem): Promise<void> {
  closeNote(z, note.journalId!);
  await settle.finishOwed(z);
  z.sendStatus(s);
}
export const PACK_FULL = "Your pack is full.";
/** Whose the note in this pack is, when nobody here wrote it. */
export function stray(z: ZoneDO, s: Session): string | undefined {
  const mine = liveNotes(z, s.items), here = present(z, s);
  if (!mine.length || mine.some(([, t]) => here.includes(t.job.by))) return undefined;
  const w = voiceOf(mine[0]![1].job.by);
  return `That note is ${w.the}'s. Take it to ${w.to}.`;
}
/** Somebody's note is in this pack already, with work on it. */
export const carrying = (z: ZoneDO, s: Session): boolean => liveNotes(z, s.items).length > 0;
/** Has this one a note for that, written or on its way? */
export const owes = (z: ZoneDO, who: string, by: string, own: string): boolean => [...z.jobsTaken.values()].some((t) => t.by === who && t.job.by === by && t.job.own === own && !t.settling);
/** What a note is called: whose it is (2026-12-28). One whose work has lapsed is only paper. */
export function noteName(z: ZoneDO, noteId: string | undefined): string | undefined {
  const t = noteId ? z.jobsTaken.get(noteId) : undefined;
  return t && `a note from ${voiceOf(t.job.by).the}`;
}
/** Work of one of the town's that is posted still, whether they are here or not. */
function townJob(z: ZoneDO, s: Session, id: string, now: number): Job | undefined {
  if (id.startsWith(OWN)) {
    const by = id.split(":")[1]!;
    return present(z, s, now).includes(by) ? ownPosts(z, s, now).find((j) => j.id === id) : { id, by, kind: "gather", region: "north", pay: "goods", diff: 1, own: id };
  }
  for (const [k, b] of z.jobBoards) if (k.startsWith(AT) && now < b.next) { const j = b.jobs.find((x) => x.id === id); if (j) return j; }
  return undefined;
}
const notHere = (by: string): string => { const w = voiceOf(by); return `That is ${w.the}'s work, and ${w.the} is not here now. Find ${w.him}, and ask again.`; };
/** 'job take 2' in the town, when it is the work of somebody who has walked off: says whose. */
export function walkedOff(z: ZoneDO, s: Session, arg: string, now = Date.now()): string | null {
  const m = /^(?:take|accept|do)\s+(\d+)$/i.exec(arg.trim());
  if (!m || atGate(z, s)) return null;
  const id = townList(z, s)?.[Number(m[1]) - 1], j = id ? townJob(z, s, id, now) : undefined;
  return j && !present(z, s, now).includes(j.by) ? notHere(j.by) : null;
}
/** Can this work be settled here? */
const settledHere = (z: ZoneDO, s: Session, j: Job): boolean => nobodysKeeper(j.by) ? present(z, s).includes(j.by) : !present(z, s).length;
/** Who is reading the paper you put down here. */
const voiceHere = (z: ZoneDO, s: Session): Voice => voiceOf(present(z, s)[0] ?? "keeper");

// ---- WHERE THINGS ARE ----------------------------------------------------------
export function gates(z: ZoneDO): string[] {
  return [...z.world!.entryRooms].filter((g) => (z.works.get(g) ?? 0) <= Date.now()); // a gate boarded for works pays nothing
}
/** HOW FAR A GATE IS FROM A ROOM. While a board is being written every gate's
 *  distances are walked once and kept (2026-12-08: asking room by room pushed each
 *  other's answers out of the world's small cache, and one board took a second). */
let gateMaps: Map<string, ReadonlyMap<string, number>> | null = null;
function gateDist(z: ZoneDO, gate: string, room: string): number {
  if (!gateMaps) return z.roomDist(gate, room);
  let m = gateMaps.get(gate);
  if (!m) gateMaps.set(gate, m = z.nearby(gate, Number.POSITIVE_INFINITY));
  return m.get(room) ?? Number.POSITIVE_INFINITY;
}
/** The nearest working gate to a room and how far, or null if none reaches it. */
function nearestGate(z: ZoneDO, room: string, among = gates(z)): { gate: string; d: number } | null {
  let best: { gate: string; d: number } | null = null;
  for (const g of among) {
    const d = gateDist(z, g, room);
    if (Number.isFinite(d) && (!best || d < best.d)) best = { gate: g, d };
  }
  return best;
}
function roomName(z: ZoneDO, id: string | undefined): string {
  return (id && z.world!.rooms.get(id)?.name) || "somewhere";
}
function regionWord(region: string): string { return JOB_REGION_WORD[region] ?? (JOB_FORT_REGIONS.has(region) ? "the old fortress" : "the open country"); }
/** "in the wood", "on the mountain". */
export function inRegion(region: string): string { return `${region === "wood" || region === "cave" || region === "north" || JOB_FORT_REGIONS.has(region) ? "in" : "on"} ${regionWord(region)}`; }
/** Where one room is. The north country is too big for its own name to be any help, so it goes by the map's (north-names.ts). */
function whereabouts(region: string, room: string | undefined): string { return region === "north" && room ? northPlace(room) : inRegion(region); }
/** A place by its name, and by what is next to it when the same country has another of that name. */
function spot(z: ZoneDO, id: string | undefined): string {
  const by = id && doorsOf(z).by.get(id);
  return by ? `${roomName(z, id)}, by ${by}` : roomName(z, id);
}
/** "a grey wolf" and 3: "3 grey wolves". */
function some(name: string, n: number): string { return n === 1 ? name : `${n} ${plural(name)}`; }
export const COUNT = ["none", "one", "two", "three", "four", "five", "six"];
/** "a handful of scrap iron" and 3: "three handfuls of scrap iron". What is many already goes by the lot. */
export function manyOf(name: string, n: number): string {
  if (n === 1) return name;
  const many = COUNT[n] ?? String(n), few = /^a few (.+)$/i.exec(name)?.[1] ?? (/^(a|an|the) /i.test(name) ? undefined : name);
  if (few) return `${many} lots of ${few}`;
  const [, head, rest] = /^(.+?)( (?:of|off) .+)?$/.exec(name)!;
  return `${many} ${plural(head)}${rest ?? ""}`;
}
/** What is on a note of several, two of one name put together; `of`, which of its lines those are. */
function byName(j: Job): { name: string; n: number; of: number[] }[] {
  const out: { name: string; n: number; of: number[] }[] = [];
  j.parts!.forEach((p, i) => { const same = out.find((x) => x.name === p.name); if (same) { same.n += p.n; same.of.push(i); } else out.push({ name: p.name, n: p.n, of: [i] }); });
  return out;
}
/** "wolves", for a line that names them. */
export const namesOf = (z: ZoneDO, id: string): string => plural(z.world!.mobTemplates.get(id)?.name ?? "a beast");
export function listed(words: string[], last = "and"): string { return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`; }
/** A place and the country it lies in, for whoever does not know where it is
 *  (rome, 2026-12-06): "The Shepherd's Ford, on the crossing". */
function placed(z: ZoneDO, id: string | undefined): string {
  const region = id ? z.world!.rooms.get(id)?.region : undefined;
  return region && JOB_REGION_WORD[region] ? `${spot(z, id)}, ${whereabouts(region!, id)},` : roomName(z, id);
}
export function distTier(d: number): number { return d <= 8 ? 1 : d <= 16 ? 2 : d <= 26 ? 3 : d <= 40 ? 4 : 5; }
function clampDiff(n: number): number { return Math.max(1, Math.min(5, Math.round(n))); }
/** A walk is never past JOB_WALK_TOP dots, however far or wild the ground. */
export function walkDiff(n: number): number { return Math.min(JOB_WALK_TOP, clampDiff(n)); }
/** How much fight is in a beast: health times average bite, armor counted. */
export function weightOf(t: MobTemplate): number { return t.max_hp * (1 + t.armor / 4) * (t.dmg_min + t.dmg_max) / 2; }
/** How hard one beast is to kill. Underground a fight is one harder (the dark, and
 *  nowhere to run), but the ground alone never makes a four of it. */
export function fightDiff(t: MobTemplate, region: string): number {
  if (t.is_boss) return 5;
  const tier = 1 + JOB_FIGHT_BARS.filter((b) => weightOf(t) >= b).length;
  return tier < 3 && (JOB_REGION_DANGER[region] ?? 0) >= 2 ? tier + 1 : tier;
}
/** How hard it is to kill all of these: never less than the worst of them. */
export function rate(worst: number, weight: number, bodies: number): number {
  const top = bodies >= JOB_HORDE ? 5 : bodies >= JOB_MANY ? 4 : 3;
  return Math.max(worst, Math.min(top, 1 + JOB_TOTAL_BARS.filter((b) => weight >= b).length));
}
// WHAT A COUNTRY HOLDS, WORKED OUT ONCE A BOARD (2026-12-10 audit). Every try at
// every slot walked every creature or every room again (up to 160 tries a slot),
// inside the command of whoever found the board out of date. Nothing moves while a
// board is written (it is one synchronous stretch), so each country's lists are
// kept for the writing and thrown away after it. Outside a writing, asked fresh.
let memo: Map<string, unknown> | null = null;
function kept<T>(key: string, make: () => T): T {
  if (!memo) return make();
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}
/** The rooms of a region a job may send you to: not a gate, not a safe room. */
// ...AND NOWHERE ON OPEN WATER (2026-12-29): nobody puts a bundle down on a lake, or stands on one.
const AFLOAT = new Set(LAKE_WATER);
// ...NOR BEHIND A SHUT DOOR (2026-12-29): the walks here take no notice of a lock, and a note says nothing
// of a riddle, a tide or a moon. `shut` is what no gate reaches through open ways alone; `moon` is what
// only the moon door lets you into. Both are walked once for a world: the cave shifts its rooms about, but
// never cuts one off, and what lies under the nine stones never moves.
type Doors = { shut: Set<string>; moon: Set<string>; by: Map<string, string> };
const doors = new WeakMap<object, Doors>();
function doorsOf(z: ZoneDO): Doors {
  const w = z.world!;
  let out = doors.get(w);
  if (!out) doors.set(w, out = { shut: beyond(w, (key) => !key), moon: beyond(w, (key) => key !== MOON_DOOR_KEY), by: twins(w) });
  return out;
}
/** Every room no gate reaches by the ways `open` allows. */
function beyond(w: World, open: (key: string | null | undefined) => boolean): Set<string> {
  const reached = new Set(w.entryRooms);
  for (const at of reached) for (const e of w.exits.get(at) ?? []) if (open(e.key_item)) reached.add(e.to_room);
  return new Set([...w.rooms.keys()].filter((id) => !reached.has(id)));
}
/** TWO PLACES OF ONE NAME in one country (the road has four such pairs): each goes by a neighbour the other has not got. */
function twins(w: World): Map<string, string> {
  const named = new Map<string, string[]>(), by = new Map<string, string>();
  for (const [id, r] of w.rooms) if (JOB_REGION_WORD[r.region]) named.set(`${r.region}|${r.name}`, [...(named.get(`${r.region}|${r.name}`) ?? []), id]);
  const beside = (id: string): string[] => (w.exits.get(id) ?? []).filter((e) => !e.key_item).map((e) => w.rooms.get(e.to_room)?.name ?? "").filter(Boolean);
  for (const same of named.values()) if (same.length > 1) for (const id of same) {
    const others = new Set(same.filter((x) => x !== id).flatMap(beside));
    const mark = beside(id).find((n) => n !== w.rooms.get(id)!.name && !others.has(n));
    if (mark) by.set(id, mark);
  }
  return by;
}
const MOON_LEFT_MS = 45 * 60_000; // enough of the night to get in and do it
/** Will the moon door stand open long enough, inside the life of a note taken now? */
function moonComes(now: number): boolean {
  for (let t = now; t <= now + JOB_KEEP_MS - MOON_LEFT_MS; t += 10 * 60_000) if ([t, t + MOON_LEFT_MS].every((x) => isNight(x) && isFullMoon(x))) return true;
  return false;
}
/** A beast a note may not name, for where it stands: behind the moon door with no moon coming, or behind any
 *  other shut door, which its note would call "loose". A boss there keeps its place, and its note says so. */
function outOfReach(z: ZoneDO, c: Creature, now: number): boolean {
  const { moon, shut } = doorsOf(z);
  if (moon.has(c.roomId)) return !moonComes(now);
  return shut.has(c.roomId) && !!JOB_REGION_WORD[z.regionOf(c.roomId)] && !z.world!.mobTemplates.get(c.templateId)?.is_boss;
}
/** Nobody asks for the same thing twice running, if there is anything else they want (2026-12-29). */
const another = <A extends { item: string }>(all: A[]): A[] => { const other = all.filter((a) => !askedLast.has(a.item)); return other.length ? other : all; };
/** Caught nowhere but off the boat, and the boat is fast in the ice. */
const iceHas = (z: ZoneDO, item?: string): boolean => item === "lake-char" && lakeIce.iced(z);
/** A posting that cannot be done, or not any longer. */
function cannotBe(z: ZoneDO, j: Job, now: number): boolean {
  if (j.kind === "gather" && iceHas(z, j.target)) return true;
  const { shut } = doorsOf(z);
  if ([j.room, j.also].some((r) => r && (AFLOAT.has(r) || shut.has(r)))) return true;
  return [j.kind === "hunt" ? j.target : undefined, ...(j.parts ?? []).map((p) => p.id)].some((id) => { const c = id ? z.creatures.get(id) : undefined; return !!c && outOfReach(z, c, now); });
}
function openRooms(z: ZoneDO, region: string): string[] {
  return kept("open:" + region, () => openRoomsNow(z, region));
}
function openRoomsNow(z: ZoneDO, region: string): string[] {
  const w = z.world!;
  const out: string[] = [], { shut } = doorsOf(z);
  for (const [id, r] of w.rooms) {
    if (r.region !== region || w.entryRooms.has(id) || w.safeRooms?.has(id) || UNTHANK_ROOMS.has(id) || AFLOAT.has(id) || shut.has(id)) continue;
    out.push(id);
  }
  return out;
}
// ---- A BOARD FOR EACH COUNTRY'S GATES (rome, 2026-12-06) ---------------------------
// Every country's gates keep their own board, the same for everyone who stands at
// one of them: the wood's keepers want different work from the mountain's. Half of
// a country's work is on its own ground and the rest sends you out to the others,
// and a parcel is always taken up at one of its own gates. The two fortress gates
// are a country of their own here ("fort"), with no ground of their own to favour.
// It is still one board among everyone at those gates: a hunt goes to whoever
// kills the beast first. `done` is who has taken what off it; `seen` is the list
// as each wanderer last read it typed, so 'job take 1' means the first of THAT.
export const BOARD_V = 3; // 3: what the keeper pays (2026-12-31); a saved board rated the old way comes down when the world loads (zone.init)
export type Board = { v?: number; jobs: Job[]; next: number; done: Record<string, string[]>; seen: Record<string, string[]> };
const FORT = "fort";
/** Whose board a gate keeps: its country's, the fortress's for the two old gates. */
export function boardKeyAt(z: ZoneDO, roomId: string): string {
  return z.world!.rooms.get(roomId)?.region || FORT;
}
const askedBooks = new WeakMap<ZoneDO, Map<string, string[]>>(); // by board: what it last asked for, though it has come down since (tickJobs) or had other work on it
function asked(z: ZoneDO, key: string, b = z.jobBoards.get(key)): string[] {
  let book = askedBooks.get(z); if (!book) askedBooks.set(z, book = new Map());
  const now = (b?.jobs ?? []).flatMap((j) => j.kind === "gather" && j.target ? [j.target] : []);
  if (now.length) book.set(key, now);
  return book.get(key) ?? [];
}
let askedLast: ReadonlySet<string> = new Set(); // ...and what was asked for on the one it takes the place of
let building: Job[] = []; // the board being written, so its own makers can see it
function allPosted(z: ZoneDO): Job[] {
  const out = [...building];
  for (const b of z.jobBoards.values()) out.push(...b.jobs);
  return out;
}
// GOODS OFF HIS SHELF ARE SET ASIDE FOR THE NOTE, NOT THE POSTING (2026-12-08). One
// posting can be taken, done and paid by several, so a bar put by as it went up was
// paid out twice, and one put by for a note torn up never came back. The board only
// offers what is on the shelf as you read it; taking the work puts it by for that
// note, and a note that ends any other way than paid in goods gives it back.
// Each board pays off its own region's shelf (one shop per region, 5.1); the
// fortress board off the Door's.
const shopOfBoard = (key: string): string => key === FORT ? "door" : key;
function onShelf(z: ZoneDO, shop: string, goods: [string, number][]): boolean {
  return goods.every(([id, n]) => z.world!.fenceStock.some((f) => f.itemId === id) && inStock(z, shop, id) && (matLeft(z, shop, id) ?? n) >= n);
}
// Her find still pays one share from the original food table.
const ALEWIFE_SHARE: [string, number][][] = [
  [["hardtack", 2], ["gull-egg", 2], ["torch", 1]],
  [["dried-meat", 2], ["salt-fish", 2], ["torch", 1]],
  [["smoked-haunch", 3], ["salt-fish", 3]],
  [["smoked-haunch", 5]],
  [["smoked-haunch", 8]],
];
/** One of the keeper's, with what it pays written on it, chosen once as it goes up. Scouting is paid in a word. */
export function priced(j: Job): Job {
  if (j.by === "the-alewife" && j.pay === "share" && !j.goods?.length) {
    const choices = ALEWIFE_SHARE[j.diff - 1] ?? ALEWIFE_SHARE[0]!;
    return { ...j, goods: [pick(choices)] };
  }
  if (j.by !== "keeper" || j.goods?.length || j.pay === "word" || j.pay === "map") return j;
  const goods = pick(JOB_KEEPER_PAY[Math.min(j.diff, JOB_KEEPER_PAY.length) - 1] ?? JOB_KEEPER_PAY[0]!);
  if (j.kind === "carry") return { ...j, pay: "kit", goods: [["torch", JOB_CARRY_TORCHES[Math.min(j.diff, JOB_CARRY_TORCHES.length) - 1]!], ...goods] };
  return { ...j, pay: j.kind === "fetch" ? "share" : "goods", goods };
}
/** Notes already out when his pay went up are worth what the new ones are (zone.init). */
export function payUp(z: ZoneDO): void {
  for (const b of z.jobBoards.values()) b.jobs = b.jobs.map(priced);
  for (const t of z.jobsTaken.values()) if (!t.settling) t.job = priced(t.job);
}
/** A dot less of it for each on the note that was lost to other hands, and of the same sort where there is one. */
function dotsLess(j: Job, diff: number): [string, number][] {
  if (j.by !== "keeper" || diff >= j.diff) return town.less(j.goods!);
  const of = JOB_KEEPER_PAY[Math.min(diff, JOB_KEEPER_PAY.length) - 1]!;
  return of.find((g) => g[0]![0] === j.goods![0]![0]) ?? of.at(-1)!;
}
/** The posting as it stands now: goods that have gone off the shelf since are food instead. */
function offered(z: ZoneDO, shop: string, j: Job): Job {
  if (TOWN.has(j.by) && (j.pay === "goods" || j.pay === "kit")) { // ...and what the town can spare for it (town.pays)
    const { goods, fare } = town.pays(z, j.pay === "kit" ? kitOf(j) : j.goods ?? [], j.by);
    return { ...j, goods, fare };
  }
  return j.pay === "shelf" && !onShelf(z, shop, j.goods ?? []) ? { ...j, pay: "food", goods: undefined } : j;
}
/** The note this one took of a posting, while it runs. */
export function written(z: ZoneDO, who: string, id: string): TakenJob | undefined {
  let last: TakenJob | undefined;
  for (const t of z.jobsTaken.values()) if (t.by === who && t.job.id === id && !t.settling && t.at >= (last?.at ?? 0)) last = t;
  return last;
}
/** What the board says it pays: as it stands, or as it was written for whoever has it on a note. */
const standsAt = (z: ZoneDO, s: Session, j: Job): Job => written(z, s.pubkey, j.id)?.job ?? offered(z, shopOf(z, s.roomId), j);
/** Whose shelf a note's goods came off: its own word, else the board still carrying
 * (or remembering) the posting, else the Door's (a note taken before 5.1). */
export function heldShop(z: ZoneDO, t: TakenJob): string {
  if (t.shop) return t.shop;
  for (const [key, b] of z.jobBoards) {
    if (b.jobs.some((j) => j.id === t.job.id) || (b.done[t.by] ?? []).includes(t.job.id)) return shopOfBoard(key);
  }
  return "door";
}
function giveBack(z: ZoneDO, t: TakenJob): void {
  if (!t.held?.length) { t.held = undefined; return; }
  const shop = heldShop(z, t);
  for (const [id, n] of t.held) for (let i = 0; i < n; i++) putMat(z, shop, id);
  t.held = undefined;
}
/** A note that ends unpaid: the work is gone, the paper with it wherever it is, and what was put by for it goes back. */
export function closeNote(z: ZoneDO, id: string): void {
  const t = z.jobsTaken.get(id);
  if (!id || !t || t.settling) return;
  settle.closeJob(z, id, t.by);
  z.jobsTaken.delete(id);
  giveBack(z, t);
  if (t.load) supply.stock(z, t.loadShop ?? "door", ...t.load); // the parcel never got there
  clearCargo(z, id);
  // ...and the note, the parcel or the find in a pack, the lockbox or the vault goes too, not
  // only one on a floor (B59): in hand at once, and every saved row of it.
  for (const s of z.sessions.values()) {
    let took = false;
    for (let i = s.items.length - 1; i >= 0; i--) {
      const c = s.items[i]!;
      if (JOB_CARRIED.has(c.itemId) && c.journalId === id) { s.items.splice(i, 1); took = true; }
    }
    if (!took) continue;
    z.sendStatus(s); // the load it was
    if (s.sorting) void sendBench(z, s).catch(() => {}); // and an open pack window shows it gone
  }
  z.markSimDirty();
}
// WHAT A DEAD NOTE WAS FOR GOES WITH IT (2026-12-10 audit). Taking a fetch lays its
// bundle on the ground, bound to the note; a note torn up or lapsed left the bundle
// lying for good (nothing on a floor rots it), and every fetch left undone added
// one to the world and its save. A parcel dropped once its note was gone did the
// same. The bundle and the parcel on any floor whose note holds no work any more are
// taken away: at once when the note closes, and by a sweep for any put down after.
function clearCargo(z: ZoneDO, noteId?: string): void {
  for (const [roomId, here] of [...z.groundInstances]) {
    const left = here.filter((g) => !JOB_CARRIED.has(g.itemId) || (noteId === undefined ? !!g.journalId && z.jobsTaken.has(g.journalId) : g.journalId !== noteId));
    if (left.length === here.length) continue;
    if (left.length) z.groundInstances.set(roomId, left); else z.groundInstances.delete(roomId);
    z.refreshRoomCtx(roomId);
    z.markSimDirty();
  }
}
/** THE TIME IS UP (2026-12-30): the note burns itself, wherever it is, and whoever has it on them is told why. */
export function burn(z: ZoneDO, id: string, t: TakenJob, why = "Your time is up."): void {
  if (t.settling) return; // what is owed is never forgotten
  const s = [...z.sessions.values()].find((x) => x.items.some((c) => c.itemId === JOB_NOTE && c.journalId === id));
  closeNote(z, id);
  if (!s) return;
  z.send(s, `${why} ${noteOf(t)} catches light by itself and burns away to nothing.`);
  if (!z.outOfWorld(s)) z.sendCtx(s);
}
/** A farmer's note or the skinner's is crossed off a moment before it leaves the pack: what is owed on it is not old paper. */
function beingPaid(z: ZoneDO, rowId: string): boolean {
  for (const t of z.jobsTaken.values()) if (t.settling?.take.some((r) => r.rowId === rowId)) return true;
  return false;
}
// Only after loading a saved Door. Older builds could leave job rows in
// offline packs or boxes. Remove exactly those rows, never a whole posting.
export async function legacyCargo(z: ZoneDO): Promise<void> {
  if (z.legacyCargoChecked) return;
  try {
    const rows = await z.env.DB.prepare("SELECT id, pubkey, journal_id FROM player_items WHERE item_id IN (?, ?, ?) AND journal_id != ''")
      .bind(...JOB_CARRIED).all<{ id: string; pubkey: string; journal_id: string }>();
    for (const r of rows.results ?? []) {
      if (z.jobsTaken.has(r.journal_id) || beingPaid(z, r.id) || z.giftsOwed.some(g => g.closure?.note === r.journal_id || g.grants.some(x => x.row === r.id))) continue;
      if (z.theftsOwed.some(t => t.row === r.id)) continue;
      z.theftsOwed.push({ owner: r.pubkey, row: r.id, at: Date.now() });
      z.markSimDirty();
    }
    // Saved with the pending deletions. A failed scan or save retries on wake.
    z.legacyCargoChecked = true;
    z.markSimDirty();
  } catch { console.warn("job cleanup: legacy scan unavailable, retry next wake"); }
}
/** Paper with no work on it, from before notes burned or out of a box: it goes as soon as it is in a pack. */
function burnOld(z: ZoneDO, s: Session): void {
  let old: CarriedItem[] | undefined; // asked on every beat: nothing is made till there is one
  for (const c of s.items) if (JOB_CARRIED.has(c.itemId) && !(c.journalId && z.jobsTaken.has(c.journalId)) && !beingPaid(z, c.rowId)) (old ??= []).push(c);
  if (!old) return;
  for (const item of old) void takeAway(z, s, { item, boxed: false }).catch(() => {}); // out of the pack at once, and the row after
  z.send(s, `The time ran out on ${old.length > 1 ? "the old notes" : "an old note"} in your pack. ${old.length > 1 ? "They catch" : "It catches"} light by ${old.length > 1 ? "themselves and burn" : "itself and burns"} away to nothing.`);
  z.sendStatus(s);
  if (s.sorting) void sendBench(z, s).catch(() => {});
}
const CARGO_SWEEP_MS = 5 * 60_000;
const cargoSwept = new WeakMap<ZoneDO, number>(), farmsAsked = new WeakMap<ZoneDO, number>();
export function newId(z: ZoneDO): string {
  const posted = allPosted(z);
  for (;;) {
    const id = Math.random().toString(36).slice(2, 6);
    if (!posted.some((j) => j.id === id)) return id;
  }
}
/** When the next full-moon night begins, within `within` ms of now, or null. */
function fullMoonWithin(now: number, within: number): number | null {
  for (let t = now; t <= now + within; t += 10 * 60_000) if (isNight(t) && isFullMoon(t)) return t;
  return null;
}

// ---- WHAT THERE IS TO FIGHT --------------------------------------------------------
type Band = [number, number]; // the dots a posting is wanted at
const inBand = (d: number, b: Band): boolean => d >= b[0] && d <= b[1];
/** A boss or other beast with a place of its own in the world, not one an event brings. */
function settled(z: ZoneDO, id: string): boolean {
  const line = z.variantBase.get(id) ?? id;
  return z.world!.mobSpawns.some((s) => s.template_id === id || s.template_id === line);
}
type Beast = { c: Creature; t: MobTemplate; diff: number; great: boolean; near?: string };
/** The living beasts of a country that can be hunted by name: rare blood, the named
 *  few, and the bosses. ONE RACE PER BEAST (2026-12-07): a board that came down
 *  left its notes out there; while any is live its beast is still theirs, and no
 *  other posting names it. */
function namedTaken(z: ZoneDO): Set<string | undefined> {
  const named = (j: Job) => [...(j.kind === "hunt" ? [j.target] : []), ...(j.parts ?? []).map((p) => p.id)];
  return new Set([...allPosted(z), ...[...z.jobsTaken.values()].map((t) => t.job)].flatMap(named));
}
function beastsOf(z: ZoneDO, region: string, now: number): Beast[] {
  const taken = namedTaken(z);
  return kept("beasts:" + region, () => beastsNow(z, region, now)).filter((b) => !taken.has(b.c.id) && b.c.hp > 0);
}
function beastsNow(z: ZoneDO, region: string, now: number): Beast[] {
  const out: Beast[] = [];
  for (const c of z.creatures.values()) {
    const t = z.world!.mobTemplates.get(c.templateId);
    if (!t || c.hp <= 0 || c.aloft !== undefined || c.manKnown || z.regionOf(c.roomId) !== region || outOfReach(z, c, now)) continue; // a known man-hunter has its own posting (manHunts)
    const great = !!t.is_boss || JOB_BEASTS.has(c.templateId) || JOB_BEASTS.has(z.variantBase.get(c.templateId) ?? "");
    if (t.is_boss ? !settled(z, c.templateId) : !great && !z.variantBase.has(c.templateId)) continue;
    const diff = fightDiff(t, region);
    if (JOB_FORT_REGIONS.has(region) && diff < 4) continue;
    const gate = nearestGate(z, c.roomId);
    if (gate) out.push({ c, t, diff, great, near: gate.d <= JOB_NEAR_GATE ? gate.gate : undefined });
  }
  return out;
}
/** What a town wants put down: a hunter that walks, or the boar, rare blood or not. Never a hare. */
export function hunterAfoot(z: ZoneDO, id: string): boolean {
  const base = z.variantBase.get(id) ?? id;
  return !FLIERS.has(id) && !FLIERS.has(base) && (PREYS_ON.has(id) || PREYS_ON.has(base) || JOB_THIN_TOO.has(base));
}
/** A pick where each choice with a cause counts JOB_CAUSE_WEIGHT times (7.1). */
function weighed<T>(xs: T[], caused: (x: T) => boolean): T {
  return pick(xs.flatMap((x) => caused(x) ? Array<T>(JOB_CAUSE_WEIGHT).fill(x) : [x]));
}
/** The trouble a kind is making in a country, in a few words, or none: outrunning
 *  its food, or denned close by a gate. Never a cave event (the standing rule). */
function kindTrouble(z: ZoneDO, k: Kind, region: string): string | undefined {
  const share = kept("shares", () => herds.shareReader(z, Date.now()));
  const held = share(k.id, region); // undefined: nothing it eats belongs on this ground, so nothing here to eat bare
  if (held !== undefined && held < JOB_STARVED_SHARE) return `The ${plural(k.t.name)} are taking more than ${regionWord(region)} has.`;
  const gate = kept("denned:" + k.id + "@" + region, () => {
    for (const c of z.creatures.values()) {
      if (c.templateId !== k.id || c.hp <= 0 || !c.home || z.regionOf(c.home) !== region) continue;
      const g = nearestGate(z, c.home);
      if (g && g.d <= JOB_NEAR_GATE) return g.gate;
    }
    return undefined;
  });
  return gate ? `They are denned close by ${roomName(z, gate)}.` : undefined;
}
type Kind = { id: string; t: MobTemplate; alive: number };
/** The kinds a country has enough of to thin: those that hunt, and the boar. He never
 *  asks for more than half of what is alive. */
export function kindsOf(z: ZoneDO, region: string, w: JobWants): Kind[] {
  const all = kept("kinds:" + region, () => kindsNow(z, region)).filter((k) => k.alive >= (w.floor ?? JOB_CULL_FLOOR));
  return w.town ? all.filter((k) => !FLIERS.has(k.id)) : all; // what a town wants thinned walks
}
function kindsNow(z: ZoneDO, region: string): Kind[] {
  const counts = new Map<string, number>();
  for (const c of z.creatures.values()) {
    const t = z.world!.mobTemplates.get(c.templateId);
    if (!t || t.is_boss || c.hp <= 0 || z.variantBase.has(c.templateId) || HOLLOW.has(c.templateId)) continue;
    if (!PREYS_ON.has(c.templateId) && !JOB_THIN_TOO.has(c.templateId)) continue;
    if (/^the /i.test(t.name) || z.regionOf(c.roomId) !== region) continue;
    counts.set(c.templateId, (counts.get(c.templateId) ?? 0) + 1);
  }
  return [...counts].map(([id, alive]) => ({ id, alive, t: z.world!.mobTemplates.get(id)! }));
}
/** A bundle on the ground something keeps for its own, while it is at home. */
function lairIn(z: ZoneDO, region: string, band: Band): { room: string; diff: number } | null {
  const out = kept("lairs:" + region, () => lairsNow(z, region)).filter((x) => inBand(x.diff, band));
  return out.length ? pick(out) : null;
}
function lairsNow(z: ZoneDO, region: string): { room: string; diff: number }[] {
  const open = new Set(openRooms(z, region));
  const out: { room: string; diff: number }[] = [];
  for (const c of z.creatures.values()) {
    const t = z.world!.mobTemplates.get(c.templateId);
    if (!t || c.hp <= 0 || c.aloft !== undefined || !c.home || c.roomId !== c.home || !open.has(c.home)) continue;
    if (t.is_boss ? !settled(z, c.templateId) : !JOB_LAIR_BEASTS.has(c.templateId) && !JOB_LAIR_BEASTS.has(z.variantBase.get(c.templateId) ?? "")) continue;
    const diff = fightDiff(t, region);
    if (nearestGate(z, c.home)) out.push({ room: c.home, diff });
  }
  return out;
}

// ---- WHAT EACH KIND OF JOB IS BUILT FROM -----------------------------------------
type Maker = (z: ZoneDO, w: JobWants, region: string, now: number, band: Band) => Job | null;
const MAKERS: Record<JobKind, Maker> = {
  fetch(z, w, region, _now, band) {
    const lair = band[0] > JOB_WALK_TOP || (band[0] > 1 && chance(0.4)) ? lairIn(z, region, band) : null;
    const rooms = lair || band[0] > JOB_WALK_TOP ? [] : kept("far6:" + region, () => openRooms(z, region).filter((r) => (nearestGate(z, r)?.d ?? 0) >= 6));
    if (!lair && !rooms.length) return null;
    const room = lair?.room ?? pick(rooms);
    const near = nearestGate(z, room)!;
    // THE WAGER: a farther gate pays more, one not too far past the nearest
    let bonusTo: string | undefined, far = -1;
    if (!w.town) for (const g of gates(z)) {
      if (g === near.gate) continue;
      const d = gateDist(z, g, room);
      if (Number.isFinite(d) && d <= near.d + 15 && d > far) { far = d; bonusTo = g; }
    }
    const danger = JOB_REGION_DANGER[region] ?? 0;
    return { id: newId(z), by: w.id, kind: "fetch", region, room, bonusTo, lair: lair ? true : undefined, pay: w.pays.fetch, diff: lair?.diff ?? walkDiff(distTier(near.d) + danger) };
  },
  hunt(z, w, region, now, band) {
    const live = beastsOf(z, region, now).filter((x) => inBand(x.diff, band));
    if (!live.length) return null;
    const { c, t, diff, great, near } = weighed(live, (x) => !!x.near); // one seen near a gate weighs heavier (7.1)
    return { id: newId(z), by: w.id, kind: "hunt", region, target: c.id, tmpl: c.templateId, name: t.name, great: great || undefined, pay: w.pays.hunt, diff,
      why: near ? `It has been seen close by ${roomName(z, near)}.` : undefined };
  },
  carry(z, w, region) {
    // a parcel taken up at a gate of this country, to any gate a fair walk off
    const here = gates(z).filter((g) => z.regionOf(g) === region || z.world!.rooms.get(g)?.region === region);
    const from = here.length ? pick(here) : null;
    if (!from) return null;
    const to = gates(z).filter((g) => g !== from && Number.isFinite(gateDist(z, from, g)) && gateDist(z, from, g) >= 10 && gateDist(z, from, g) <= 70);
    if (!to.length) return null;
    // a gate whose shelf is short of something this one can spare is likelier, and the note says so (7.1, 7.2)
    const load = (g: string) => supply.wanted(z, shopOf(z, from), shopOf(z, g));
    const dest = weighed(to, (g) => !!load(g)), full = load(dest);
    return { id: newId(z), by: w.id, kind: "carry", region, from, to: dest, pay: w.pays.carry, diff: walkDiff(distTier(gateDist(z, from, dest)) - 1 + (JOB_REGION_DANGER[region] ?? 0)),
      load: full ?? undefined, why: full ? `They are short of ${supply.word(full[0])} there.` : undefined };
  },
  witness(z, w, region, now) {
    const rooms = kept("far4:" + region, () => openRooms(z, region).filter((r) => (nearestGate(z, r)?.d ?? 0) >= 4));
    if (!rooms.length) return null;
    const room = pick(rooms);
    // underground there is no sky and no tide to wait on: you only have to get there
    const under = region === "cave";
    const sky = !under && !INDOOR_ROOMS.has(room) && !DARK_ROOMS.has(room);
    const conds: (JobCond | undefined)[] = under ? [undefined] : ["night"];
    if (!under && SEA_ROOMS.has(room)) conds.push("low-water", "low-water");
    if (sky && fullMoonWithin(now, JOB_KEEP_MS / 2) !== null) conds.push("full-moon");
    if (region === "mountain" && z.snowUntil > now + 3_600_000) conds.push("snow");
    const cond = pick(conds);
    const others = rooms.filter((r) => r !== room);
    const also = others.length && chance(0.5) ? pick(others) : undefined;
    const d = nearestGate(z, room)!.d;
    return { id: newId(z), by: w.id, kind: "witness", region, room, also, cond, pay: w.pays.witness, diff: walkDiff(distTier(d) + (JOB_REGION_DANGER[region] ?? 0) + (cond === undefined || cond === "night" ? 0 : 1)) };
  },
  gather(z, w, region) {
    const world = z.world!;
    const town_ = w.id === "the-reeve" ? another(town.asks(z).filter((a) => world.itemTemplates.has(a.item) && !building.some((j) => j.target === a.item))) : null;
    if (town_) { // the town's own wants, and nothing when it has none
      if (!town_.length) return null;
      const a = pick(town_);
      return { id: newId(z), by: w.id, kind: "gather", region, target: a.item, n: a.n, say: a.say, goods: a.pays, pay: w.pays.gather, diff: walkDiff(a.diff), why: a.why };
    }
    if (w.asks) { // they want what they want, wherever it comes from; never the same thing twice at once
      const open = another(w.asks.filter((a) => world.itemTemplates.has(a.item) && !iceHas(z, a.item) && !building.some((j) => j.target === a.item)));
      if (!open.length) return null;
      const a = pick(open);
      return { id: newId(z), by: w.id, kind: "gather", region, target: a.item, n: a.n, say: a.say, goods: a.pays, pay: w.pays.gather, diff: walkDiff(a.diff) };
    }
    // what lies on this country's ground right now, by kind, and where
    const lying = kept("lying:" + region, () => {
      const out = new Map<string, string[]>();
      for (const r of openRooms(z, region)) {
        for (const id of z.ground.get(r) ?? []) {
          const t = world.itemTemplates.get(id);
          if (!t || t.slot !== "" || t.lure || id === JOB_FIND || id === JOB_PARCEL) continue;
          if (!(world.groundSpawns ?? []).some((g) => g.item_id === id)) continue; // things the ground gives, not things dropped
          out.set(id, [...(out.get(id) ?? []), r]);
        }
      }
      return out;
    });
    const kinds = [...lying].filter(([, at]) => at.length >= 2);
    if (!kinds.length) return null;
    const [item, at] = pick(kinds);
    const n = Math.min(3, at.length);
    const far = Math.max(...at.map((r) => nearestGate(z, r)?.d ?? 0));
    return { id: newId(z), by: w.id, kind: "gather", region, target: item, n, pay: w.pays.gather, diff: walkDiff(distTier(far) + (JOB_REGION_DANGER[region] ?? 0)) };
  },
  cull(z, w, region, _now, band) {
    const kinds = kindsOf(z, region, w).filter((k) => !JOB_THIN_TOO.has(k.id));
    const asks: { target?: string; any?: string[]; n: number; diff: number; why?: string }[][] = [];
    for (const k of kinds) {
      const of = [], why = kindTrouble(z, k, region); // the trouble it makes, if any, weighs the pick and goes on the note (7.1)
      for (let n = 2; n <= Math.floor(k.alive / 2); n++) of.push({ target: k.id, n, diff: rate(fightDiff(k.t, region), weightOf(k.t) * n, n), why });
      asks.push(of);
    }
    // WHATEVER HUNTS THERE, ANY KIND: so many in all, and you need not look for one animal
    const killers = kinds.filter((k) => weightOf(k.t) >= JOB_KILLER_WEIGHT);
    const alive = killers.reduce((a, k) => a + k.alive, 0);
    if (killers.length > 1) {
      const each = killers.reduce((a, k) => a + weightOf(k.t) * k.alive, 0) / alive;
      const of = [];
      for (let n = JOB_ANY_MIN; n <= Math.min(JOB_ANY_MAX, Math.floor(alive / 2)); n++) of.push({ any: killers.map((k) => k.id), n, diff: rate(1, each * n, n) });
      asks.push(of);
    }
    const fit = asks.map((of) => of.filter((x) => inBand(x.diff, band))).filter((of) => of.length);
    if (!fit.length) return null;
    return { id: newId(z), by: w.id, kind: "cull", region, ...pick(weighed(fit, (of) => !!of[0].why)), pay: w.pays.cull };
  },
  several(z, w, region, now, band) {
    const beasts = beastsOf(z, region, now).filter((b) => !w.town || hunterAfoot(z, b.c.templateId)), kinds = kindsOf(z, region, w);
    const few = (k: Kind, least: number): number => randInt(least, Math.max(least, Math.min(5, Math.floor(k.alive / 2))));
    for (let i = 0; i < 40; i++) {
      const named: Beast[] = [], thin: { k: Kind; n: number }[] = [];
      const shape = randInt(0, 2);
      if (shape === 0 && kinds.length > 1) { // two kinds
        const a = pick(kinds), b = pick(kinds.filter((k) => k !== a));
        thin.push({ k: a, n: few(a, 2) }, { k: b, n: few(b, 1) });
      } else if (shape === 1 && beasts.length && kinds.length) { // one by name, and its own kind round it when there are enough
        const a = pick(beasts);
        if (a.t.is_boss) continue;
        const k = kinds.find((x) => x.id === z.variantBase.get(a.c.templateId)) ?? pick(kinds);
        named.push(a); thin.push({ k, n: few(k, 2) });
      } else if (shape === 2 && beasts.length > 1) { // two by name
        const a = pick(beasts), rest = beasts.filter((x) => x !== a && (!a.t.is_boss || x.diff >= 4) && (!x.t.is_boss || a.diff >= 4)); // a boss goes with its equals
        if (!rest.length) continue;
        named.push(a, pick(rest));
      } else continue;
      const bodies = named.length + thin.reduce((a, x) => a + x.n, 0);
      const weight = named.reduce((a, x) => a + weightOf(x.t), 0) + thin.reduce((a, x) => a + weightOf(x.k.t) * x.n, 0);
      const diff = rate(Math.max(...named.map((x) => x.diff), ...thin.map((x) => fightDiff(x.k.t, region))), weight, bodies);
      if (!inBand(diff, band)) continue;
      const parts: JobPart[] = [...named.map((x) => ({ id: x.c.id, tmpl: x.c.templateId, name: x.t.name, n: 1 })), ...thin.map((x) => ({ tmpl: x.k.id, name: x.k.t.name, n: x.n }))];
      return { id: newId(z), by: w.id, kind: "several", region, parts, twice: named.filter((x) => x.diff >= 4).length > 1 || undefined, pay: w.pays.several, diff };
    }
    return null;
  },
};

// ---- THE BOARD ---------------------------------------------------------------------
/** Write a country's gates a fresh board, every NPC that wants work done on it. */
export function postBoard(z: ZoneDO, key: string, now: number): Job[] {
  gateMaps = new Map();
  memo = new Map();
  try { return writeBoard(z, key, now); } finally { gateMaps = null; memo = null; building = []; askedLast = new Set(); }
}
function writeBoard(z: ZoneDO, key: string, now: number): Job[] {
  askedLast = new Set(asked(z, key));
  z.jobBoards.delete(key); // the old one comes down first: its beasts are free again
  const home = key !== FORT && JOB_REGION_WORD[key] ? key : null;
  const wants = JOB_WANTS.filter((w) => key.startsWith(AT) ? AT + w.id === key : !w.town);
  const board: Job[] = [];
  building = board; // ids and beasts are checked against the board being built
  for (const w of wants) {
    const usedKinds = new Set<JobKind>(), usedRegions = new Map<string, number>();
    let homeMisses = 0;
    for (let slot = 0; slot < w.board; slot++) {
      // one hard, one easy, the rest between; a slot the world cannot fill takes what there is
      for (let tries = 0; tries < 160; tries++) {
        const band: Band = tries < 100 ? (w.bands ?? JOB_BANDS)[slot % (w.bands ?? JOB_BANDS).length] : [1, w.bands ? JOB_WALK_TOP : 5];
        const can = JOB_KINDS.filter((k) => (w.kinds[k] ?? 0) > 0 && (band[0] <= JOB_WALK_TOP || k === "hunt" || k === "cull" || k === "several" || k === "fetch"));
        const fresh = can.filter((k) => !usedKinds.has(k));
        const pool = (fresh.length ? fresh : can).flatMap((k) => Array(w.kinds[k]).fill(k) as JobKind[]);
        const kind = pick(pool);
        // half the board on its own ground while its ground has work, the rest out
        const atHome = !!home && board.filter((j) => j.region === home).length < Math.ceil(w.board / 2) && homeMisses < 12;
        const out = [...w.regions, ...(kind === "hunt" && band[0] > JOB_WALK_TOP ? JOB_FORT_REGIONS : [])].filter((r) => r !== home);
        const least = Math.min(...out.map((x) => usedRegions.get(x) ?? 0));
        // the fortress gates have no country, but what rules the fortress is theirs to want dead
        const own = key === FORT && kind === "hunt" && band[0] > JOB_WALK_TOP && chance(0.5);
        const regions = atHome ? [home!] : own ? [...JOB_FORT_REGIONS] : out.filter((r) => (usedRegions.get(r) ?? 0) === least);
        // a parcel is taken up here, at one of this board's own gates
        const region = kind === "carry" ? (key === FORT ? "" : key) : pick(regions);
        const job = MAKERS[kind](z, w, region, now, band);
        if (!job || !inBand(job.diff, band)) {
          if (atHome && kind !== "carry") homeMisses++;
          else usedRegions.set(region, (usedRegions.get(region) ?? 0) + 0.25);
          continue; // that country has none of that just now
        }
        board.push(priced(job));
        usedKinds.add(kind);
        usedRegions.set(region, (usedRegions.get(region) ?? 0) + 1);
        break;
      }
      homeMisses = 0; // the next slot wants other work, and home may have that
    }
  }
  board.sort((a, b) => a.diff - b.diff); // easiest first
  building = [];
  z.jobBoards.set(key, { v: BOARD_V, jobs: board, next: now + randInt(JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS), done: {}, seen: {} });
  z.markSimDirty();
  return board;
}
/** Take down what cannot be done and put as many others up, out of a fresh writing, as near as hard. The rest of
 *  the board, who has done what off it and when it is next written all stay as they were. */
function putRight(z: ZoneDO, key: string, b: Board, now: number): void {
  const gone = b.jobs.filter((j) => cannotBe(z, j, now)), kept = b.jobs.filter((j) => !gone.includes(j));
  const beasts = (j: Job) => [...(j.kind === "hunt" ? [j.target] : []), ...(j.parts ?? []).map((p) => p.id)].filter(Boolean);
  const same = (x: Job, y: Job): boolean => x.id === y.id || beasts(x).some((id) => beasts(y).includes(id)) || (x.kind === y.kind && x.region === y.region && x.room === y.room && x.target === y.target);
  let fresh = postBoard(z, key, now);
  for (const g of gone) {
    fresh = fresh.filter((j) => !cannotBe(z, j, now) && !kept.some((k) => same(j, k)));
    if (!fresh.length) break;
    kept.push(fresh.reduce((best, j) => Math.abs(j.diff - g.diff) < Math.abs(best.diff - g.diff) ? j : best));
  }
  b.jobs = kept.sort((x, y) => x.diff - y.diff);
  z.jobBoards.set(key, b);
  z.markSimDirty();
}
/** A country's board, written fresh when it has none or its time is up. */
export function boardOf(z: ZoneDO, key: string, now = Date.now()): Job[] {
  if (key.startsWith(AT) && !town.posts(z, key.slice(AT.length))) return []; // the town is shut up, and has no work to give
  const b = z.jobBoards.get(key);
  if (b && now < b.next && b.jobs.some((j) => cannotBe(z, j, now))) putRight(z, key, b, now); // put up before it was asked, or the moon has gone
  const jobs = b && now < b.next ? b.jobs : postBoard(z, key, now);
  const up = manHunts(z, key, now) ?? jobs, board = z.jobBoards.get(key);
  return board ? eventJobs.sync(z, key, board, now) ?? up : up;
}
/** THE MAN-HUNTER'S HUNT (audit 12.4): while a man-hunter that has killed one of us
 *  lives, its country's board posts a hunt for it by name; when it dies the posting
 *  comes down. One that was born to it and has killed nobody is not known, and not
 *  posted. Returns the board when it changed. */
function manHunts(z: ZoneDO, key: string, now: number): Job[] | undefined {
  const b = z.jobBoards.get(key);
  if (!b || !JOB_REGION_WORD[key]) return undefined;
  let changed = false;
  const alive = b.jobs.filter((j) => !j.manHunter || (z.creatures.get(j.target!)?.hp ?? 0) > 0);
  if (alive.length !== b.jobs.length) { b.jobs = alive; changed = true; }
  const w = JOB_WANTS.find((x) => (x.kinds.hunt ?? 0) > 0 && x.regions.includes(key));
  let taken: Set<string | undefined> | undefined;
  for (const c of z.creatures.values()) {
    if (!c.manKnown || c.hp <= 0 || !w || z.regionOf(c.home ?? c.roomId) !== key || outOfReach(z, c, now)) continue; // in the air or not, it is posted
    if (b.jobs.some((j) => j.target === c.id)) continue; // up already: this board first, before the whole world's list
    if ((taken ??= namedTaken(z)).has(c.id)) continue; // one race per beast: on a board or a note already
    const t = z.world!.mobTemplates.get(c.templateId);
    if (!t) continue;
    b.jobs.push(priced({ id: newId(z), by: w.id, kind: "hunt", region: key, target: c.id, name: t.name, manHunter: true, pay: w.pays.hunt, diff: fightDiff(t, key) }));
    taken.add(c.id);
    changed = true;
  }
  if (!changed) return undefined;
  b.jobs.sort((x, y) => x.diff - y.diff);
  z.markSimDirty();
  return b.jobs;
}
/** The board of the gate this wanderer stands at. */
export function boardHere(z: ZoneDO, s: Session, now = Date.now()): Job[] {
  return keysHere(z, s).flatMap((k) => boardOf(z, k, now));
}
const boardsHere = (z: ZoneDO, s: Session): Board[] => keysHere(z, s).map((k) => z.jobBoards.get(k)).filter((b): b is Board => !!b);

export function tickJobs(z: ZoneDO, now: number): void {
  if (!z.world) return;
  // A board whose time is up comes down, so its beasts are free again; its gates
  // are written a new one the next time anyone looks.
  for (const [key, b] of z.jobBoards) if (now >= b.next) { asked(z, key, b); z.jobBoards.delete(key); z.markSimDirty(); }
  // Bundles and parcels lying for notes that hold no work any more go.
  if (now - (cargoSwept.get(z) ?? 0) >= CARGO_SWEEP_MS) { cargoSwept.set(z, now); clearCargo(z); }
  // A job held too long is over, and so is a farm's when its day has gone (asked twice a minute).
  const farms = now - (farmsAsked.get(z) ?? 0) >= 30_000;
  if (farms) farmsAsked.set(z, now);
  for (const [id, t] of z.jobsTaken) {
    if (now - t.at - (t.wait ?? 0) > JOB_KEEP_MS) burn(z, id, t);
    else if (farms && t.job.own && FARM.has(t.job.by) && !t.settling) { const st = standing(z, t, now); if (st.late) burn(z, id, t, st.say); }
  }
  eventJobs.tick(z, now); // work with an end to it, and whoever is out in the fog
  // A witness sees what it came to see: whoever stands there holding the note.
  for (const s of z.sessions.values()) {
    burnOld(z, s);
    if (z.outOfWorld(s)) continue;
    for (const [, t] of liveNotes(z, s.items)) {
      if (t.job.kind !== "witness" || t.job.who || !condHolds(z, t.job.cond, now)) continue;
      if (s.roomId === t.job.room && !t.done) {
        t.done = true; z.markSimDirty();
        z.send(s, `You stand a while at ${at(z, t.job.room, t.job.cond)} and take it all in, enough to tell it again ${voiceOf(t.job.by) === KEEPER ? "at a gate" : "to " + voiceOf(t.job.by).the}.`);
      } else if (s.roomId === t.job.also && !t.also) {
        t.also = true; z.markSimDirty();
        z.send(s, `You take in ${at(z, t.job.also, t.job.cond)} as well.`);
      }
    }
  }
}

// ---- THE NOTES -------------------------------------------------------------------------
/** The keeper's notes among these things that still hold live work, with their jobs. */
function liveNotes(z: ZoneDO, items: CarriedItem[]): [CarriedItem, TakenJob][] {
  const out: [CarriedItem, TakenJob][] = [];
  for (const c of items) {
    if (c.itemId !== JOB_NOTE || !c.journalId) continue;
    const t = z.jobsTaken.get(c.journalId);
    if (t && !t.settling) out.push([c, t]);
  }
  return out;
}

function condHolds(z: ZoneDO, cond: JobCond | undefined, now: number): boolean {
  if (cond === undefined) return true;
  if (cond === "low-water") return events.seaLevel(z) === 0;
  if (cond === "full-moon") return isNight(now) && isFullMoon(now);
  if (cond === "snow") return z.snowUntil > now;
  if (cond === "blood-moon") return isBloodMoon(now);
  return isNight(now);
}
/** "the place by night", or just "the place" where there is no sky to wait on. */
function at(z: ZoneDO, room: string | undefined, cond: JobCond | undefined, hint = false): string {
  const c = condPhrase(cond);
  const where = hint ? placed(z, room) : roomName(z, room);
  return c ? `${where} ${c}` : where.replace(/,$/, "");
}
function condPhrase(cond: JobCond | undefined): string {
  return cond === undefined ? "" : cond === "low-water" ? "at slack low water" : cond === "full-moon" ? "under the full moon" : cond === "snow" ? "in the snow" : cond === "blood-moon" ? "under the red moon" : "by night";
}

// ---- KILLS ---------------------------------------------------------------------------
/** A wanderer killed a creature: a hunt or a cull may be the better for it. */
export function noteKill(z: ZoneDO, killer: Session, creatureId: string, templateId: string, roomId: string): void {
  // One kill is one tick on one note: several notes in hand never make one
  // body pay several times over (B58).
  // The note that names this one beast comes first, and a man-hunter's before that: no other will do for it.
  const names = (j: Job): number => j.kind === "hunt" && j.target === creatureId ? (j.tmpl ? 1 : 2) : j.parts?.some((p) => p.id === creatureId) ? 1 : 0;
  for (const [, t] of liveNotes(z, killer.items).sort((a, b) => names(b[1].job) - names(a[1].job))) {
    if (t.job.own && FARM.has(t.job.by) && farmWork.killed(z, killer, t, creatureId, templateId, roomId)) return;
    if (t.job.kind === "hunt" && (t.job.target === creatureId || (!!t.job.tmpl && t.job.tmpl === templateId && z.regionOf(roomId) === t.job.region)) && !t.done) {
      t.done = true; z.markSimDirty();
      z.send(killer, `That was the one on ${voiceOf(t.job.by).the}'s note. Take it to ${voiceOf(t.job.by).to}.`);
      return;
    } else if (t.job.kind === "cull" && (t.job.any ? t.job.any.includes(templateId) || t.job.any.includes(z.variantBase.get(templateId) ?? "") : t.job.target === templateId)
        && z.regionOf(roomId) === t.job.region && (t.count ?? 0) < (t.job.n ?? 1) && condHolds(z, t.job.cond, Date.now())) {
      t.count = (t.count ?? 0) + 1; z.markSimDirty();
      z.send(killer, t.count >= (t.job.n ?? 1) ? `That makes ${t.job.n}. Take the note to ${voiceOf(t.job.by).to}.` : `That is ${t.count} of ${t.job.n} for ${voiceOf(t.job.by).the}.`);
      return;
    } else if (t.job.kind === "several") {
      const parts = t.job.parts!, tally = (t.tally ??= parts.map(() => 0));
      const i = parts.findIndex((p, k) => tally[k] < p.n && ((!!p.id && p.id === creatureId) || (!!p.tmpl && p.tmpl === templateId && z.regionOf(roomId) === t.job.region)));
      if (i === -1) continue;
      tally[i]++; z.markSimDirty();
      z.send(killer, partsLeft(z, t).length ? `That one was on ${voiceOf(t.job.by).the}'s note. ${progressLine(z, t)}` : `That is the last of them on ${voiceOf(t.job.by).the}'s note. Take it to ${voiceOf(t.job.by).to}.`);
      return;
    }
  }
}
const there = (z: ZoneDO, id: string): boolean => z.creatures.has(id) || rising.isFallen(z, id); // a revenant down is not gone (B60)
/** How many of a beast's name there are to be had in a country, the one it was posted for or any other. */
function alike(z: ZoneDO, tmpl: string | undefined, region: string, now = Date.now()): number {
  let n = 0;
  if (tmpl) for (const c of z.creatures.values()) if (c.templateId === tmpl && c.hp > 0 && z.regionOf(c.roomId) === region && !outOfReach(z, c, now)) n++;
  return n;
}
/** A beast by name that is gone, with none of its name left there to do instead. */
const goneFor = (z: ZoneDO, j: Job): boolean => !there(z, j.target!) && !alike(z, j.tmpl, j.region);
/** A beast named on a note of several that died, and not by the hand that held it. Two of one name want two alive. */
function lostPart(z: ZoneDO, t: TakenJob, i: number): boolean {
  const p = t.job.parts![i];
  if (!p.id || t.tally?.[i] || there(z, p.id)) return false;
  const before = t.job.parts!.filter((q, k) => k !== i && q.id && q.tmpl === p.tmpl && !t.tally?.[k] && (k < i || there(z, q.id))).length;
  return alike(z, p.tmpl, t.job.region) <= before;
}
/** What on a note of several is still to be done, the lost ones left out. */
function partsLeft(z: ZoneDO, t: TakenJob): number[] {
  return t.job.parts!.map((_, i) => i).filter((i) => (t.tally?.[i] ?? 0) < t.job.parts![i].n && !lostPart(z, t, i));
}

// ---- WORDS -----------------------------------------------------------------------------
export function jobLine(z: ZoneDO, j: Job): string {
  const line = jobLineBare(z, j);
  return j.why ? `${line} ${j.why}` : line; // the trouble it answers, when there is one (7.1)
}
function jobLineBare(z: ZoneDO, j: Job): string {
  const world = z.world!;
  const w = voiceOf(j.by), He = cap(w.he);
  if (j.own || (j.ev && j.say && j.kind !== "gather")) return j.say ?? "";
  switch (j.kind) {
    case "fetch":
      return `Something lies at ${spot(z, j.room)}, ${whereabouts(j.region, j.room)}: ${j.lair ? "a bundle, and whoever carried it in there did not come out" : JOB_FIND_WHY[j.region]?.[Number.parseInt(j.id, 36) % (JOB_FIND_WHY[j.region]?.length || 1)] ?? "left there, and wanted back"}. Bring it to ${w === KEEPER ? "any gate" : w.him}${j.bonusTo ? `, and more for it at ${roomName(z, j.bonusTo)}` : ""}.`;
    case "hunt":
      if (j.manHunter) return `${cap(j.name ?? "a beast")} ${inRegion(j.region)} has killed one of us, and it will again. ${He} wants it dead.`;
      return j.great ? `${He} wants ${j.name} dead. It keeps its place ${inRegion(j.region)}.` : `${cap(j.name ?? "a beast")} is loose ${inRegion(j.region)}. ${He} wants it dead.`;
    case "several":
      return `${He} wants these put down ${inRegion(j.region)}: ${listed(byName(j).map(({ name, n }) => some(name, n)))}.`;
    case "carry":
      return `A sealed parcel, taken up at ${roomName(z, j.from)} and handed in at ${roomName(z, j.to)}.`;
    case "witness":
      return `Stand at ${at(z, j.room, j.cond, true)} and tell ${w.him} what you saw.${j.also ? ` See ${at(z, j.also, j.cond, true)}${j.cond ? "" : ","} as well, for more.` : ""}`;
    case "gather":
      if (j.say) return `${He} wants ${j.say}.`;
      return `${cap(manyOf(world.itemTemplates.get(j.target!)?.name ?? "something", j.n ?? 1))}, from ${regionWord(j.region)}.`;
    case "cull": {
      const name = (id: string) => plural(world.mobTemplates.get(id)?.name ?? "a beast");
      if (j.any) return `Too much hunts ${inRegion(j.region)}. Put down ${j.n}, any mix of ${listed(j.any.map(name))}.`;
      return `Too many ${name(j.target!)} ${inRegion(j.region)}. Put down ${j.n} of them.`;
    }
  }
}
function pips(d: number): string { return "●".repeat(d) + "○".repeat(5 - d); }
/** What the pay is, said on the board before you take it. */
function kitOf(j: Job): [string, number][] {
  if (j.goods?.length) return j.goods; // as it was written on the note
  if (j.by === "the-reeve") { const two = REEVE_KIT_PAY[Math.min(j.diff, REEVE_KIT_PAY.length) - 1] ?? REEVE_KIT_PAY[0]!; return two[Number.parseInt(j.id, 36) % 2 || 0]!; }
  return JOB_KIT_PAY[Math.min(j.diff, JOB_KIT_PAY.length) - 1] ?? JOB_KIT_PAY[0];
}
function payWord(z: ZoneDO, j: Job): string {
  if (j.own && !j.goods?.length) return "nothing: it is for everyone";
  const more = j.twice ? ", and more for the second" : "";
  if (j.pay === "shelf") return `${goodsWord(z, j.goods ?? [])}, off his shelf${more}`;
  if (j.pay === "share") return `${goodsWord(z, j.goods ?? [])}, your share of what is in it`;
  if (j.pay === "word") return "word of where a strongbox sits";
  if (j.pay === "goods") return goodsWord(z, j.goods ?? []) + more;
  if (j.pay === "kit") {
    return `${goodsWord(z, kitOf(j))}, ${TOWN.has(j.by) ? "out of the town's store" : "from the keeper there"}`;
  }
  if (j.pay === "map") return `a map of ${regionWord(j.region)}`;
  return j.kind === "carry" ? "food, from the keeper there" : j.kind === "gather" ? "your cut, in food" : `food from his stores${more}`;
}
function goodsWord(z: ZoneDO, goods: [string, number][]): string {
  return listed(goods.map(([id, n]) => { const nm = z.world!.itemTemplates.get(id)?.name ?? id; return n > 1 ? `${nm} ×${n}` : nm; }));
}

/** How far along a taken job is, said plainly. */
export function progressLine(z: ZoneDO, t: TakenJob): string {
  const j = t.job, to = voiceOf(j.by).to;
  if (t.settling) return `Handed in, and ${voiceOf(j.by).the} still owes you for it.`;
  if (j.own) return standing(z, t).say;
  if (j.kind === "hunt") return t.done ? `It is dead. Take the note to ${to}.` : goneFor(z, j) ? "Word is it is dead, and not by the hand that held this note." : "It is still out there.";
  if (j.kind === "cull") return `${t.count ?? 0} of ${j.n} so far.`;
  if (j.kind === "several") {
    const said = byName(j).map(({ name, n, of }) => {
      const done = of.reduce((a, i) => a + (t.tally?.[i] ?? 0), 0), gone = of.filter((i) => lostPart(z, t, i)).length;
      if (n === 1) return `${cap(name)}: ${gone ? "dead, and not by the hand that held this note" : done ? "done" : "still to do"}.`;
      return `${cap(plural(name))}: ${done} of ${n}${!gone ? "" : done + gone < n ? `, and ${COUNT[gone] ?? gone} ${gone === 1 ? "is" : "are"} dead by another hand` : `, and the ${gone === 1 ? "other is" : "rest are"} dead by another hand`}.`;
    }).join(" ");
    return partsLeft(z, t).length || lostHunt(z, t) ? said : `${said} Take the note to ${to}.`;
  }
  if (j.who) return t.done ? `He is found. Take the note to ${to}.` : "He is still out there somewhere.";
  if (j.kind === "witness") return t.done ? (j.also && !t.also ? "Seen. The second place is still to see, if you want the more." : `Seen. Take the note to ${to}.`) : "Not seen yet.";
  return "";
}

// ---- TAKING, HANDING IN, DROPPING -------------------------------------------------------
/** Where you hold these, pack then lockbox; `bound` keeps only the ones bound to that note. */
async function heldRows(z: ZoneDO, s: Session, itemId: string, bound?: string): Promise<{ item: CarriedItem; boxed: boolean }[]> {
  const mine = (c: CarriedItem) => c.itemId === itemId && (bound === undefined || c.journalId === bound);
  const out = s.items.filter(mine).map((item) => ({ item, boxed: false }));
  if (present(z, s).length) return out; // the lockbox is at the gates
  for (const c of await loadContainer(z, s.pubkey, "lockbox")) if (mine(c)) out.push({ item: c, boxed: true });
  return out;
}
async function takeAway(z: ZoneDO, s: Session, row: { item: CarriedItem; boxed: boolean }): Promise<void> {
  if (!row.boxed) { const i = s.items.indexOf(row.item); if (i !== -1) s.items.splice(i, 1); }
  if (row.item.serial !== null) await voidMint(z.env.DB, row.item.serial);
  await removeItemRow(z.env.DB, row.item.rowId);
}

/** A posting by its number on the list you last read, its id, or its words.
 *  "stale": the list you read has come down since, so the number means nothing. */
export function findJob(z: ZoneDO, s: Session, arg: string, now = Date.now()): Job | "stale" | undefined {
  const a = arg.trim().toLowerCase();
  const n = Number.parseInt(a, 10);
  if (Number.isFinite(n) && String(n) === a) {
    // THE NUMBER IS THE ONE YOU READ (2026-12-06): a board that turned over between
    // reading and taking gave 'take 1' to whatever was first on the new one.
    if (present(z, s, now).length) {
      const list = townList(z, s), id = list?.[n - 1];
      return !list ? "stale" : id ? townJob(z, s, id, now) ?? "stale" : undefined;
    }
    const bs = keysHere(z, s).map((k) => z.jobBoards.get(k));
    const seen = bs[0]?.seen[s.pubkey];
    if (bs.some((b) => !b || now >= b.next) || !seen) return "stale";
    const id = seen[n - 1];
    return id ? bs.flatMap((b) => b!.jobs).find((j) => j.id === id) : undefined;
  }
  const board = [...boardHere(z, s, now), ...ownPosts(z, s, now).filter((j) => !FARM.has(j.by))]; // a farmer has words of their own for theirs (farm-work.ts)
  return board.find((j) => j.id === a) ?? board.find((j) => nameMatches(jobWords(z, j), a));
}
/** What a job answers to when typed: its line, and its beasts one at a time ("wolf", not only "wolves"). */
function jobWords(z: ZoneDO, j: Job): string {
  const kinds = [...(j.kind === "cull" && j.target ? [j.target] : []), ...(j.any ?? [])].map((id) => z.world!.mobTemplates.get(id)?.name ?? "");
  return [jobLine(z, j), ...kinds, ...(j.parts ?? []).map((p) => p.name)].join(" ");
}
function doneOf(z: ZoneDO, s: Session): string[] { return boardsHere(z, s).flatMap((b) => b.done[s.pubkey] ?? []); }

// ONE TAKING AT A TIME (2026-12-10 audit). The checks below run, then the note is
// written to the database, and only then is the work recorded; a second press that
// came in while the note was being written passed every check, and gave two notes,
// two bundles, and the keeper's goods put by twice. A wanderer's taking now holds
// until it is done.
const takingNow = new Set<string>();
export async function take(z: ZoneDO, s: Session, job: Job): Promise<string> {
  if (takingNow.has(s.pubkey)) return `${cap(voiceOf(job.by).the)} is still writing out the last one.`;
  takingNow.add(s.pubkey);
  try { return await takeOne(z, s, job); } finally { takingNow.delete(s.pubkey); }
}
async function takeOne(z: ZoneDO, s: Session, job: Job): Promise<string> {
  const have = liveNotes(z, s.items)[0]?.[1].job.by, w = voiceOf(job.by), He = cap(w.he);
  if (have) return `You are already carrying a note of ${voiceOf(have) === KEEPER ? "his" : voiceOf(have).the + "'s"}. Finish that work, or drop it, first.`;
  if (nobodysKeeper(job.by) && !present(z, s).includes(job.by)) return notHere(job.by);
  if (!(job.own ? ownPosts(z, s) : boardHere(z, s)).some((j) => j.id === job.id)) return "That job has come off the board.";
  if (doneOf(z, s).includes(job.id)) return "You have taken that one already. It stands for someone else.";
  if (crossedOff(z, job)) return `${He} has crossed that one off. It is dead already.`;
  if (job.kind === "carry" && s.roomId !== job.from) return `The parcel is taken up at ${roomName(z, job.from)}, not here.`;
  if (settle.owedTo(z, s.pubkey).some((g) => g.item === JOB_NOTE)) return `${cap(voiceOf(job.by).the)} is still writing out the last one.`;
  // FROM HERE TO THE SAVE NOTHING IS WAITED ON (2026-12-24 audit). The note was written to
  // the database first and the work recorded after, and a restart between left paper with no
  // work on it, or goods gone off a shelf for nobody. Now the work, the shelf and the board
  // are one save with who is owed the note and the parcel (settle.gift), and the rows come after.
  const shop = shopOf(z, s.roomId);
  const mine = offered(z, shop, job); // what he can put by for this note, asked and done in one step
  const noteId = "job-" + uuid();
  const note = z.reserveItem(s, JOB_NOTE, { condition: 100, journalId: noteId });
  if (!note) return `${PACK_FULL} Make room for ${w.his} note first.`;
  const paper = [note];
  if (job.kind === "carry") {
    const parcel = z.reserveItem(s, JOB_PARCEL, { condition: 100, journalId: noteId }); // this parcel, for this note
    if (!parcel) {
      s.items.splice(s.items.indexOf(note), 1);
      return "Your pack is full. Make room for the parcel and his note first.";
    }
    paper.push(parcel);
  }
  if (job.kind === "fetch") {
    // each taker's own find, laid where the job says, bound to this note
    z.dropInstance(job.room!, JOB_FIND, noteId);
    z.refreshRoomCtx(job.room!);
  }
  const held = mine.pay === "shelf" ? mine.goods : undefined;
  for (const [id, n] of held ?? []) for (let i = 0; i < n; i++) takeMat(z, shop, id);
  // the parcel is packed off his shelf now, if he still has it to pack
  const load = job.load && (matLeft(z, shop, job.load[0]) ?? 0) >= job.load[1] ? job.load : undefined;
  if (load) for (let i = 0; i < load[1]; i++) takeMat(z, shop, load[0]);
  z.jobsTaken.set(noteId, { job: { ...mine }, held, shop: held ? shop : undefined, load, loadShop: load ? shop : undefined, at: Date.now(), by: s.pubkey, count: job.kind === "cull" || job.own ? 0 : undefined, tally: job.parts?.map(() => 0) });
  const tb = boardsHere(z, s).find((b) => b.jobs.some((j) => j.id === job.id));
  if (tb) tb.done[s.pubkey] = [...(tb.done[s.pubkey] ?? []), job.id]; // one taking of a posting each
  eventJobs.took(z, job, s.pubkey); // ...and one of an event's, however often the board is written while it lasts
  const got = await settle.gift(z, s, paper);
  z.sendStatus(s);
  const less = mine.pay !== job.pay ? " What he was going to pay for it has gone off the shelf, so it pays food." : "";
  if (!got) return `${cap(w.the)} finds a scrap of paper and begins to write it out. ${He} has it down as yours, and you will have the note when ${w.he} is done.${less}`;
  return job.kind === "carry"
    ? `The keeper writes it out on a scrap of paper and hands you that and a sealed parcel. "${roomName(z, job.to)}. Nowhere else."`
    : `${cap(w.the)} writes it out on a scrap of paper and hands it you. ${jobLine(z, job)}${less}`;
}

/** Tear up a note: the work is let go. With no note named it is the one in your
 *  pack; a named one (the window's row) is that note and no other, boxed or not. */
export async function drop(z: ZoneDO, s: Session, noteId?: string): Promise<string> {
  const rows = noteId === undefined
    ? s.items.filter((c) => c.itemId === JOB_NOTE).map((item) => ({ item, boxed: false }))
    : (await heldRows(z, s, JOB_NOTE, noteId));
  const jobOn = (c: CarriedItem) => (c.journalId ? z.jobsTaken.get(c.journalId) : undefined);
  if (noteId !== undefined && z.jobsTaken.get(noteId)?.settling?.to === s.pubkey) return STILL_OWED;
  if (!rows.length) return noteId === undefined ? "You are not carrying anybody's note." : "You are not holding that note.";
  const free = rows.filter((r) => !jobOn(r.item)?.settling); // what is owed is never torn up
  const row = free.find((r) => jobOn(r.item)) ?? free[0];
  if (!row) return STILL_OWED;
  const whose = voiceOf((row.item.journalId && z.jobsTaken.get(row.item.journalId)?.job.by) || "keeper").the;
  if (row.item.journalId && jobOn(row.item)) {
    closeNote(z, row.item.journalId);
    await settle.finishOwed(z);
  } else await takeAway(z, s, row);
  return `You tear ${whose}'s note across and across, and let the pieces go.`;
}

/** Nothing on it can be done any more, and nothing was: someone else got there first. */
function lostHunt(z: ZoneDO, t: TakenJob): boolean {
  if (t.job.kind === "several") return t.job.parts!.every((_, i) => lostPart(z, t, i));
  return t.job.kind === "hunt" && !t.done && goneFor(z, t.job);
}
/** Can this job be handed in here, now? Returns the refusal, or null. */
async function readyHere(z: ZoneDO, s: Session, t: TakenJob, id: string): Promise<string | null> {
  const j = t.job;
  if (j.kind === "carry") {
    if (s.roomId !== j.to) return `The parcel goes to ${roomName(z, j.to)}.`;
    if (!(await heldRows(z, s, JOB_PARCEL, id)).length) return "You haven't got the parcel this note is for.";
    return null;
  }
  if (j.kind === "fetch") return (await heldRows(z, s, JOB_FIND, id)).length ? null : `You haven't brought it. It lies at ${at(z, j.room, undefined, true)}.`;
  if (j.kind === "gather") {
    const have = (await heldRows(z, s, j.target!)).length;
    return have >= (j.n ?? 1) ? null : `${cap(voiceOf(j.by).he)} wants ${j.n}. You have ${have}.`;
  }
  if (j.kind === "cull") return (t.count ?? 0) >= (j.n ?? 1) ? null : `${cap(voiceOf(j.by).he)} wants ${j.n}. You have put down ${t.count ?? 0}.`;
  if (j.kind === "several") return partsLeft(z, t).length ? `That is not all of it. ${progressLine(z, t)}` : null;
  if (j.kind === "hunt") return t.done ? null : goneFor(z, j) ? "It is dead, and not by the hand that held this note. There is nothing to pay." : "It is still out there.";
  if (j.who) return t.done ? null : "He is still out there somewhere.";
  return t.done ? null : `You have not stood at ${at(z, j.room, j.cond, true)} yet.`; // witness
}

/** Settle a note. With none named, whichever you hold is ready; a named one (the
 *  window's row) is that note and no other (2026-12-08: the window
 *  showed one job and handed in another). */
export async function handIn(z: ZoneDO, s: Session, noteId?: string): Promise<string> {
  // not while he is still writing one out: the new note is not old paper (B62)
  if (takingNow.has(s.pubkey)) return "The keeper is still writing out the last one.";
  // a hand-in that broke off is finished first, exactly as it was promised
  for (const [id, t] of z.jobsTaken) if (t.settling?.to === s.pubkey && (noteId === undefined || id === noteId)) return payOut(z, s, id, t);
  const rows = await heldRows(z, s, JOB_NOTE, noteId);
  if (!rows.length) return noteId === undefined ? `You have no note of ${voiceHere(z, s).his} to hand in.` : "You are not holding that note.";
  // old paper first: work that lapsed is only kindling
  const dead = rows.filter((r) => !r.item.journalId || !z.jobsTaken.has(r.item.journalId));
  for (const r of dead) await takeAway(z, s, r);
  const burnt = dead.length ? `${cap(voiceHere(z, s).he)} reads the old note${dead.length > 1 ? "s" : ""}, shakes ${voiceHere(z, s).his} head and drops ${dead.length > 1 ? "them" : "it"} in the ${posters(z, s).length ? "fire" : "brazier"}. That work is long done. ` : "";
  const live = rows.filter((r) => !dead.includes(r));
  if (!live.length) return burnt.trim();
  let first: string | null = null;
  for (const row of live) {
    const id = row.item.journalId!;
    const t = z.jobsTaken.get(id);
    if (!t || t.settling) continue;
    const w = voiceOf(t.job.by);
    if (t.job.own && settledHere(z, s, t.job)) { first ??= progressLine(z, t); continue; } // theirs to settle (trades.handsIn)
    if (!settledHere(z, s, t.job)) { first ??= `That note is ${w.the}'s. Take it to ${w.to}.`; continue; }
    if (lostHunt(z, t)) {
      // SOMEONE ELSE GOT THERE FIRST (dot, 2026-12-07): the keeper closes the note
      // unpaid, so the hand that lost the race is free for other work.
      if (z.jobsTaken.get(id) !== t) continue;
      closeNote(z, id);
      await settle.finishOwed(z);
      return burnt + `${cap(w.he)} reads the note and shakes ${w.his} head. ${t.job.kind === "several" ? "They are dead" : "That one is dead"}, and not by your hand. ${cap(w.he)} crosses it off and drops the note in the ${w === KEEPER ? "brazier" : "fire"}. There is nothing to pay.`;
    }
    const bar = await readyHere(z, s, t, id);
    if (bar) { first ??= bar; continue; }
    const j = t.job;
    const cargo = j.kind === "fetch" ? (await heldRows(z, s, JOB_FIND, id)).slice(0, 1)
      : j.kind === "carry" ? (await heldRows(z, s, JOB_PARCEL, id)).slice(0, 1)
      : j.kind === "gather" ? (await heldRows(z, s, j.target!)).slice(0, j.n ?? 1) : [];
    // THE CLAIM, in one synchronous step after the last await: what is owed is fixed
    // here, so two hand-ins race to one payment and a broken one resumes as promised
    if (z.jobsTaken.get(id) !== t || t.settling) continue;
    t.settling = owe(z, s, t, [row, ...cargo].map((r) => ({ rowId: r.item.rowId, serial: r.item.serial })));
    // WORK DONE IS WORK THAT WAS WANTED (7.2): what it brought goes on the shelf here, in the same step
    if (t.load) { supply.stock(z, shopOf(z, s.roomId), ...t.load); t.load = undefined; }
    if (j.kind === "gather" && !town.brought(z, j, s, cargo.filter((r) => !town.rotten(r.item)).length)) { // ...or in the town's own store, if it was for that (town.ts)
      supply.takeIn(z, shopOf(z, s.roomId), j.target!, j.n ?? 1);
      z.fenceOut.delete(shopKey(shopOf(z, s.roomId), j.target!)); // a thing he sells and had none of
    }
    if (t.settling.pay.some((p) => p.shelf)) t.held = undefined; else giveBack(z, t); // gone to whoever is paid it, or back on the shelf
    z.markSimDirty();
    await z.persist(true);
    return burnt + await payOut(z, s, id, t);
  }
  return burnt + (first ?? `${cap(voiceHere(z, s).the)} has nothing to say to that note.`);
}

function owe(z: ZoneDO, s: Session, t: TakenJob, take: Settling["take"]): Settling {
  const world = z.world!;
  const j = t.job;
  // the wager: the farther gate, or the second place seen; paid on top, from his stores
  const bonus = (j.kind === "fetch" && !!j.bonusTo && s.roomId === j.bonusTo) || (j.kind === "witness" && !!j.also && !!t.also);
  // a beast on the note that someone else killed: the rest still pays, a dot less for each
  const lost = j.parts?.filter((_, i) => lostPart(z, t, i)).length ?? 0;
  const w = voiceOf(j.by), The = cap(w.the), He = cap(w.he);
  const diff = Math.max(1, j.diff - lost);
  const said = lost ? `${The} hears you out and nods. Not all of them were yours, and ${w.he} pays a little less for it.`
    : j.who ? s.roomId === "the-alehouse" ? `${The} has the door open before you have said it. ${He} looks past you up the street, and then at you.`
      : `${The} has seen your face before you have said it. ${He} looks past you, the way you came, and then at you.` // out of doors, or out walking
    : j.kind === "witness" ? `You tell ${w.the} what you saw. ${He} listens to all of it.`
    : j.kind === "hunt" || j.kind === "cull" || j.kind === "several" ? `${The} hears you out and nods.`
    : j.kind === "carry" ? t.load ? `The keeper here cuts the string on the parcel, and puts ${supply.word(t.load[0])} on a shelf that had next to none.` : "The keeper here takes the parcel, looks at the seal and puts it away."
    : j.kind === "gather" ? `${The} takes what you gathered and counts it.`
    : `${The} cuts the cord, opens the oilskin and takes ${w.his} part.`;
  const pay: Settling["pay"] = [], whole = j.pay === "kit" ? kitOf(j) : j.goods ?? [], given = !lost ? whole : j.pay === "goods" ? dotsLess(j, diff) : town.less(whole);
  let map: string | undefined;
  let word = false;
  if (j.pay === "word") word = true;
  else if (j.pay === "map") map = j.region;
  else if (j.pay === "share") {
    given.forEach(([item, n], i) => pay.push({ itemId: item, n, verb: i === 0 ? "You keep" : "And" }));
  } else if (j.pay === "kit") {
    given.forEach(([item, n], i) => pay.push({ itemId: item, n, verb: i === 0 ? `${He} kits you out for the road:` : `${He} adds` }));
  } else if (j.pay === "goods") {
    given.forEach(([item, n], i) => pay.push({ itemId: item, n, verb: `${He} ${i === 0 ? "pays you" : "adds"}` }));
  } else if (j.pay === "shelf" && !lost) {
    j.goods!.forEach(([item, n], i) => pay.push({ itemId: item, n, verb: i === 0 ? "Off his shelf he hands you" : "He adds", shelf: true }));
  } else {
    const [food, n] = JOB_FOOD_PAY[diff - 1] ?? JOB_FOOD_PAY[0];
    pay.push({ itemId: food, n, verb: "He pays you" });
  }
  if (j.twice && !lost) {
    const [food, n] = JOB_FOOD_PAY[j.diff - 2];
    pay.push({ itemId: food, n, verb: "For the second of them he adds" });
  }
  if (bonus) {
    const [food, n] = JOB_FOOD_PAY[Math.max(0, j.diff - 2)];
    pay.push({ itemId: food, n, verb: j.kind === "fetch" ? "For the farther walk he adds" : `For the second place ${w.he} adds` });
  }
  return { to: s.pubkey, said: said + (j.fare && !(lost && j.fare === "good") ? town.fareSaid(j.fare, given, w.he) : ""), take, pay, map, word, done: [] };
}

const paying = new Set<string>(); // hand-ins being paid out right now, so a second frame waits

/** Take what the job was for and pay what is owed. Every step can be run again:
 *  rows taken are deleted by id, and every unit of pay has its own named row, so a
 *  retry gives only what the broken try did not. */
export async function payOut(z: ZoneDO, s: Session, id: string, t: TakenJob): Promise<string> {
  if (paying.has(id)) return `${cap(voiceOf(t.job.by).the)} is still counting it out.`;
  paying.add(id);
  try {
    const st = t.settling!;
    if (!settle.recordedJob(st)) await z.persist(true);
    for (const r of st.take) {
      const i = s.items.findIndex((c) => c.rowId === r.rowId);
      if (i !== -1) s.items.splice(i, 1);
      if (r.serial !== null) await voidMint(z.env.DB, r.serial);
      await removeItemRow(z.env.DB, r.rowId);
    }
    const lines: string[] = [];
    const units: string[] = [];
    if (st.map) units.push(id + ":map");
    let count = 0;
    for (const p of st.pay) for (let i = 0; i < p.n; i++) units.push(id + ":" + count++);
    const delivery: Delivery = { floor: [], paid: await rowsThere(z, s, units) };
    if (st.map && !st.done.includes(-1)) {
      lines.push(await payMap(z, s, id, st.map, delivery));
      if (!delivery.map) st.done.push(-1);
      z.markSimDirty();
    }
    if (st.word) lines.push(boxWord(z));
    lines.push(...await giveAll(z, s, id, st, delivery));
    if (delivery.floor.length || delivery.map) await landRewards(z, s.roomId, id, t, delivery);
    else {
      z.jobsTaken.delete(id);
      z.markSimDirty();
    }
    const w = voiceOf(t.job.by);
    if (st.bare) return `${st.said} ${lines.join(" ")}`;
    return `${st.said} ${cap(w.he)} drops ${w === KEEPER ? "his note in the brazier" : "the note in the fire"}. ${lines.join(" ")}`;
  } finally {
    paying.delete(id);
  }
}

/** A WORD OF THE BOXES: the room a roaming strongbox sits in right now, a locked
 *  one when any is. The keeper sells it at the hatch, and pays it for word
 *  brought in. Spoken, so it is true only now and never piles up. */
export function boxWord(z: ZoneDO): string {
  const world = z.world!;
  const roamers = world.caches.filter((c) => z.cacheRoams(c));
  if (!roamers.length) return "He has no word of the boxes just now, and says so.";
  const lockedOnes = roamers.filter((c) => z.cacheLocked(c));
  const mark = lockedOnes.length ? pick(lockedOnes) : pick(roamers);
  const rn = world.rooms.get(z.cacheRoomId(mark))?.name ?? "a room he won't name twice";
  const set = z.cacheLocked(mark);
  return `The keeper leans to the hatch, voice dropped low: "${cap(mark.name)} sits in ${rn}${set ? ", lock still set" : " — sprung and bare just now, but iron rests, and it fills where it hides"}. You didn't hear it here."`;
}

interface Delivery {
  paid: Set<string>;
  vault?: CarriedItem[];
  floor: string[];
  map?: string;
}

/** Room for it in the vault, counted against everything else this payout puts there. */
async function vaultTakes(z: ZoneDO, s: Session, d: Delivery, itemId: string, rowId: string, journalId = ""): Promise<boolean> {
  const vault = d.vault ??= (await loadHeld(z, s.pubkey, ["vault"]))[0]!;
  if (!z.hasRoom(vault, itemId, VAULT_CAP, "vault")) return false;
  vault.push({ rowId, itemId, serial: null, equipped: false, condition: 100, journalId });
  return true;
}

// Nothing reaches the floor during D1 work. Commit the entire spill and
// retirement of the claim in one synchronous world transaction before redraw.
async function landRewards(z: ZoneDO, room: string, id: string, t: TakenJob, d: Delivery): Promise<void> {
  const floor = z.ground.get(room), papers = z.groundInstances.get(room), rot = z.rot.length;
  const stamps = new Map<string, number | undefined>();
  const pile = floor?.slice() ?? [];
  const initial = pile.length;
  try {
    if (d.map) z.groundInstances.set(room, [...(papers ?? []), { itemId: DETAILED_MAP, journalId: d.map, pay: 1 }]);
    if (d.floor.length) {
      z.ground.set(room, pile);
      for (const item of d.floor) {
        pile.push(item);
        floorstamp.lay(z, item, room, { pay: 1 });
      }
      for (const item of new Set(d.floor)) {
        const key = item + "@" + room;
        stamps.set(key, z.groundFreshAt.get(key));
        z.stampFresh(room, item);
      }
      z.armStrayDecay(room);
    }
    z.jobsTaken.delete(id);
    z.markSimDirty();
    await z.persist(true);
  } catch (e) {
    z.jobsTaken.set(id, t);
    while (pile.length > initial) floorstamp.lift(z, pile.pop()!, room);
    if (floor) z.ground.set(room, floor); else z.ground.delete(room);
    if (papers) z.groundInstances.set(room, papers); else z.groundInstances.delete(room);
    z.rot.length = rot;
    for (const [key, at] of stamps) {
      if (at === undefined) z.groundFreshAt.delete(key); else z.groundFreshAt.set(key, at);
    }
    throw e;
  }
  z.refreshRoomCtx(room);
}

/** Which of these rows are already written. */
async function rowsThere(z: ZoneDO, s: Session, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const json = JSON.stringify(ids);
  const res = await z.env.DB.prepare(`SELECT id, pubkey, container FROM player_items WHERE id IN (SELECT value FROM json_each(?))
    UNION ALL SELECT substr(id,5), NULL, NULL FROM settlements WHERE id IN (SELECT 'pay:' || value FROM json_each(?))`)
    .bind(json, json).all<{ id: string; pubkey: string | null; container: string | null }>();
  const paid = new Set<string>(), missing = new Set<string>();
  for (const row of res.results ?? []) {
    paid.add(row.id);
    if (row.pubkey === s.pubkey && row.container === "" && !s.items.some(c => c.rowId === row.id)) missing.add(row.id);
  }
  // A grant may have committed despite a lost reply and failed guard lookup.
  // Reconcile before any more capacity checks, without replacing live gear.
  if (missing.size) {
    for (const c of await loadInventory(z.env.DB, s.pubkey)) if (missing.has(c.rowId)) s.items.push(c);
  }
  return paid;
}

/** A surveyor's copy with every room of a country inked on it, the ink written in batches. */
async function payMap(z: ZoneDO, s: Session, id: string, region: string, delivery: Delivery): Promise<string> {
  const rooms = [...z.world!.rooms].filter(([, r]) => r.region === region).map(([rid]) => rid);
  const journalId = "map-" + id, rowId = id + ":map";
  if (delivery.paid.has(rowId)) return "He has already given you the map.";
  const ink = z.env.DB.prepare("INSERT OR IGNORE INTO map_ink (map_id, room_id) VALUES (?, ?)");
  for (let i = 0; i < rooms.length; i += 100) await z.env.DB.batch(rooms.slice(i, i + 100).map((r) => ink.bind(journalId, r)));
  const drawn = `He draws ${regionWord(region)} onto a surveyor's map`;
  // Already given, wherever it is now: written to anyone (picked up off a floor it
  // is a new row with the same ink), or lying on any floor, not only this gate's (B62).
  const given = await z.env.DB.prepare("SELECT 1 AS x FROM player_items WHERE id = ? OR journal_id = ? LIMIT 1").bind(rowId, journalId).first();
  if (given || [...z.groundInstances.values()].some((here) => here.some((g) => g.journalId === journalId))) return `${drawn} and gives it you.`;
  const map: settle.Reward = { item: DETAILED_MAP, row: rowId, journal: journalId, held: settle.holdReward(z, s, DETAILED_MAP, rowId, journalId) };
  settle.letGo(s, [map]);
  if (map.held || await vaultTakes(z, s, delivery, DETAILED_MAP, rowId, journalId)) {
    await settle.jobRewards(z, s, [map]);
    return map.held ? `${drawn} and gives it you. It is in your pack.` : `${drawn}. Your pack is full, so it goes in the vault.`;
  }
  delivery.map = journalId;
  return `${drawn}. Pack and vault are full, and it is on the stones at your feet.`;
}

/** Into the pack; what the pack will not take goes in the vault; past that, the
 *  floor. Unit k of a settlement is the row "<note>:<k>", so a unit already given
 *  (written, or marked done) is never given again. All of it is one trip to D1
 *  (2026-12-31): it was one for every piece, and a hard job pays a dozen. */
async function giveAll(z: ZoneDO, s: Session, id: string, st: Settling, delivery: Delivery): Promise<string[]> {
  const far = !atGate(z, s); // no vault out here: what the pack will not take goes at your feet
  const units = st.pay.flatMap((p, of) => Array.from({ length: p.n }, () => ({ of, item: p.itemId }))).map((u, k) => ({ ...u, k, row: `${id}:${k}` }));
  const got = st.pay.map(() => ({ packed: 0, banked: 0, spilled: 0 }));
  const packs: settle.Reward[] = [], vaults: settle.Reward[] = [], over: typeof units = [], given: number[] = [];
  // the pack is asked for all of it in one step, with nothing waited on
  for (const u of units) {
    if (st.done.includes(u.k) || delivery.paid.has(u.row)) { got[u.of]!.packed++; continue; }
    const held = settle.holdReward(z, s, u.item, u.row);
    if (!held) { over.push(u); continue; }
    packs.push({ item: u.item, row: u.row, held }); given.push(u.k); got[u.of]!.packed++;
  }
  settle.letGo(s, packs);
  for (const u of over) {
    if (!far && await vaultTakes(z, s, delivery, u.item, u.row)) { vaults.push({ item: u.item, row: u.row, held: null }); given.push(u.k); got[u.of]!.banked++; }
    else { delivery.floor.push(u.item); got[u.of]!.spilled++; } // no completion marker until landRewards commits
  }
  await settle.jobRewards(z, s, [...packs, ...vaults]);
  if (given.length) { st.done.push(...given); z.markSimDirty(); }
  return st.pay.map((p, i) => givenWord(z, p, got[i]!, far));
}
function givenWord(z: ZoneDO, { itemId, n, verb }: Settling["pay"][number], { packed, banked, spilled }: { packed: number; banked: number; spilled: number }, far: boolean): string {
  const name = z.world!.itemTemplates.get(itemId)?.name ?? "it";
  const what = n > 1 ? `${name} ×${n}` : name;
  if (!banked && !spilled) return `${verb} ${what}. It is in your pack.`;
  if (!spilled) return packed ? `${verb} ${what}. What your pack would not take is in the vault.` : `${verb} ${what}, and it goes in the vault for you.`;
  if (far) return `${verb} ${what}. ${packed ? "What your pack would not take" : "Your pack is full, and it"} is on the ground at your feet.`;
  return `${verb} ${what}. Pack and vault are full, and the rest is on the stones at your feet.`;
}

// ---- WHAT THE BOARD SHOWS, IN TEXT AND IN THE WINDOW ----------------------------------------
/** Whose work alone was last read out to them, if it was one of several's (`talk`): the buttons are for that. */
const readOf = new WeakMap<Session, string>();
/** `by`: only the work of this one of those standing here, under the numbers it has on the whole of the board. */
export function boardLines(z: ZoneDO, s: Session, by?: string): string[] {
  const done = new Set(doneOf(z, s));
  const board = boardHere(z, s); // first of what readHere numbers, so its numbers are these
  if (present(z, s).length) readHere(z, s, by);
  else { readOf.delete(s); const b = boardsHere(z, s)[0]; if (b) b.seen[s.pubkey] = board.map((j) => j.id); } // 'job take 1' is the first of THESE
  const lines = board.map((j, i) => `  ${i + 1}. ${jobLine(z, j)} ${pips(j.diff)} Pays: ${payWord(z, standsAt(z, s, j))}.${crossedOff(z, j) ? " (crossed off)" : done.has(j.id) ? " (taken)" : ""}`);
  if (posters(z, s).length) return board.flatMap((j, i) => by && j.by !== by ? [] : i && board[i - 1].by === j.by ? [lines[i]] : [`Work ${voiceOf(j.by).the} wants done:`, lines[i]]);
  return lines.length ? ["Work the keeper wants done:", ...lines] : ["The keeper has no work posted just now."];
}
/** A hunt whose beast is dead: it stays where it stands on the board, so the numbers
 *  under it do not move, but it can no longer be taken (dot, 2026-12-07). */
function crossedOff(z: ZoneDO, j: Job): boolean {
  return j.kind === "hunt" ? goneFor(z, j) : !!j.parts?.some((p, i) => p.id && lostPart(z, { job: j, at: 0, by: "" }, i));
}
const STILL_OWED = "You have handed that one in, and you are still owed for it. Hand it in again and the paying will be finished.";
/** Your notes by their ids, in the pack and (at a gate) the lockbox; at a gate also
 *  one handed in whose pay broke off, though its paper is already burnt. */
async function heldNotes(z: ZoneDO, s: Session, box: boolean): Promise<[string, TakenJob][]> {
  const items = box ? (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) : s.items;
  const held = liveNotes(z, items).map(([c, t]): [string, TakenJob] => [c.journalId!, t]);
  return box ? [...[...z.jobsTaken].filter(([, t]) => t.settling?.to === s.pubkey), ...held] : held;
}
const SAY_WHICH = "With more than one note, say which: 'job hand in' or 'job drop', then its number on the board or a word off the note.";
/** Which note the typed words mean: the posting's number, or words off the note.
 *  No id and no refusal: none was named. */
async function whichNote(z: ZoneDO, s: Session, words: string, box: boolean): Promise<{ id?: string; say?: string }> {
  const a = words.trim().toLowerCase();
  const notes = await heldNotes(z, s, box);
  if (/^((the|his|my) )?(it|that|note|job|work|parcel|find)?$/.test(a)) {
    // ONE NOTE NEEDS NO NAMING; MORE THAN ONE DOES (2026-12-08: it settled whichever was ready)
    return notes.length > 1 ? { say: [...notes.map(([, t]) => `${noteOf(t)}: ${noteLine(z, t)}`), SAY_WHICH].join("\n") } : {};
  }
  let of = notes.filter(([, t]) => nameMatches(jobWords(z, t.job), a));
  if (box && /^\d+$/.test(a)) {
    const listed = present(z, s).length ? townList(z, s)?.[Number(a) - 1] : undefined;
    const job = listed ? { id: listed } : findJob(z, s, a);
    if (job === "stale") return { say: "The board has turned over since you read it. 'job' shows it as it is now." };
    of = notes.filter(([, t]) => t.job.id === job?.id);
  }
  if (!of.length) return { say: "You have no note for that." };
  if (of.some(([, t]) => t.job.id !== of[0][1].job.id)) return { say: "More than one of your notes says that. Use a word that is only on the one you mean." };
  return { id: of[0][0] };
}
const noteOf = (t: TakenJob): string => `${cap(voiceOf(t.job.by).the)}'s note`;
function noteLine(z: ZoneDO, t: TakenJob): string {
  const left = Math.max(0, JOB_KEEP_MS + (t.wait ?? 0) - (Date.now() - t.at));
  const hours = Math.max(1, Math.round(left / 3_600_000));
  const prog = progressLine(z, t);
  if (t.job.own && FARM.has(t.job.by) && !farmWork.waits(t.job.own)) return `${jobLine(z, t.job)}${prog ? " " + prog : ""}`; // the day is what it has, and the farm says when that has gone
  return `${jobLine(z, t.job)}${prog ? " " + prog : ""} (${hours} hour${hours === 1 ? "" : "s"} left to do it)`;
}
export async function mineLines(z: ZoneDO, s: Session, box = false): Promise<string[]> {
  return (await heldNotes(z, s, box)).map(([, t]) => `${noteOf(t)}: ${noteLine(z, t)}`);
}
export async function boardFrame(z: ZoneDO, s: Session) {
  const board = boardHere(z, s);
  const done = new Set(doneOf(z, s));
  const held = await heldNotes(z, s, true);
  return {
    jobs: board.map((j) => ({ id: j.id, line: jobLine(z, j), diff: j.diff, pay: payWord(z, standsAt(z, s, j)), done: done.has(j.id), gone: crossedOff(z, j), note: held.find(([, h]) => h.job.id === j.id)?.[0] ?? null })),
    // every note you hold is its own row, and its buttons name it
    notes: held.map(([id, t]) => ({ id, line: jobLine(z, t.job), progress: progressLine(z, t), pay: payWord(z, t.job) })),
    carrying: liveNotes(z, s.items).length > 0, // as take() asks: a note set aside in the lockbox does not stop you
  };
}

/** `read note`: the keeper's words, and how far along the work is. */
export async function readNote(z: ZoneDO, s: Session, arg: string): Promise<boolean> {
  if (!arg) return false;
  let item = z.findCarried(s, arg);
  if (!item && z.outOfWorld(s)) item = z.findCarried({ ...s, items: (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) }, arg);
  if (item?.itemId !== JOB_NOTE || !await only(z, s, arg, item.rowId)) return false; // two notes: the look asks which (inspect.ts)
  z.send(s, noteRead(z, item));
  return true;
}
/** What a note says when read: the work on it, or that it has lapsed. The pack
 *  window shows the same words (gate.sendBench, 2026-12-06). */
export function noteRead(z: ZoneDO, item: CarriedItem): string {
  const t = item.journalId ? z.jobsTaken.get(item.journalId) : undefined;
  return t ? `In ${voiceOf(t.job.by).the}'s hand: ${noteLine(z, t)}` : "The work on it has lapsed. It is only good for burning now.";
}

// ---- THE TYPED COMMAND ---------------------------------------------------------------------
/** `job` anywhere says what you are doing; at a gate that serves you it is the board. */
export async function cmdJob(z: ZoneDO, s: Session, arg: string, atBoard: boolean, by?: string): Promise<string> {
  const a = arg.trim();
  const m = /^(take|accept|do)\s+(.+)$/i.exec(a);
  const d = /^(drop|abandon|quit|give up)(?:\s+(.*))?$/i.exec(a);
  if (d) {
    const w = await whichNote(z, s, d[2] ?? "", atBoard);
    return w.say ?? drop(z, s, w.id);
  }
  if (!atBoard) {
    const mine = await mineLines(z, s);
    return mine.length ? mine.join("\n") : "You are not carrying anybody's note. The keeper posts work at the gates.";
  }
  if (m) {
    const job = findJob(z, s, m[2]);
    if (job === "stale") return ["The board has turned over since you read it. Here is what is wanted now; choose again.", ...boardLines(z, s)].join("\n");
    if (!job) return "That isn't on the board. 'job' shows what is wanted.";
    return take(z, s, job);
  }
  const h = /^(hand in|handin|turn in|deliver|done|finish|claim)\s*(.*)$/i.exec(a);
  if (h) {
    const w = await whichNote(z, s, h[2], true);
    return w.say ?? handIn(z, s, w.id);
  }
  const mine = await mineLines(z, s, true), up = boardLines(z, s, by);
  if (by && !up.length) { up.push(`${cap(voiceOf(by).the)} has no work to give just now.`); if (!mine.length) return up[0]!; }
  return [...up, ...mine, `'job take <number>' takes one on; 'job hand in' settles it${posters(z, s).length ? " with whoever's note it is" : " at a gate"}; 'job drop' lets it go.`,
    ...(mine.length > 1 ? [SAY_WHICH] : [])].join("\n");
}

/** What to press beside whoever here has a board, once it has been read: the first few to
 *  take, or the note of theirs that is in your hand. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  const mine = liveNotes(z, s.items);
  if (mine.length) return mine.some(([, t]) => settledHere(z, s, t.job)) ? ["job hand in"] : [];
  const by = readOf.get(s), bs = boardsHere(z, s), list = (present(z, s, now).length ? townList(z, s) : bs[0]?.seen[s.pubkey]) ?? [];
  if (!list.length) return []; // nothing read, and this is asked on every beat
  const done = new Set(doneOf(z, s)), up = [...bs.filter((b) => now < b.next).flatMap((b) => b.jobs), ...(list.some((id) => id.startsWith(OWN)) ? ownPosts(z, s, now) : [])];
  return list.flatMap((id, i) => done.has(id) || !up.some((j) => j.id === id && (!by || j.by === by) && !crossedOff(z, j)) ? [] : [`job take ${i + 1}`]);
}

export const _test = { standsAt, offered, owe, payWord, MAKERS, nearestGate, condHolds, DAY_MS, doorsOf, moonComes, beastsOf };
