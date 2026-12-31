// WHAT IS UP IN GODLEAVE (2026-12-22; new-countries-plan.md, "How they fight").
//
// THE LODGERS lie among the town's real dead and are counted with them. The dust gives them
// away to a close look. Leave the room one lies in and he gets up and comes after you
// (chase.ts; the blow as he catches you is the opening one). A fight in the room, or the
// bell, gets him up at once. When he loses you he lies down where he is. The landlord gets
// the whole level up with him.
//
// THE DOOR-TIERS come in behind you and tie the way you came by, and cannot while somebody
// is swinging at them. Under half health they get out, and tie that way after them.
//
// THE BELLMAN rings when he sees you or hears a fight close by, and every lodger within
// three rooms comes. A blow that lands on him spoils the stroke. Away from the bell he runs
// for it. Anybody may ring it, and it does the same for them. It is heard all over the town,
// and a long way out over the north.
//
// THE ALDERMAN speaks first. Under half health he has the nets up on all four sides of the
// empty council, with you inside, and calls the door-tiers in, two at the most.
//
// NOBODY IS EVER STUCK. A way is tied only while both sides still reach each other inside the
// town another way, a tied way comes loose in twenty minutes, and any of them can be cut,
// broken or picked open from either side. The Alderman's nets are the one place shut with no
// way round, and one round opens them, whatever is in your hand.
//
// NOW AND THEN THE TOWN WAKES (north-events.ts): the lodgers get up and go about an ordinary
// day, and see nobody. A fight in the room, or the bell, and they do. At the end each lies
// down where it has got to.
//
// SOME OF IT MAY BE WON BACK, a part at a time (goodleave-lamps.ts): none of them goes into a part
// with its lamp lit but the ones who come to put it out, and no way in it is tied.
//
// The tied ways are saved in the events map under "goodleave".
import type { ZoneDO } from "./zone";
import { removeItemRow } from "./world";
import type { Creature, Session } from "./zone-types";
import { cap } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import { COMBAT_ROUND_MS } from "./zone-data";
import { SIG } from "./legendary";
import {
  ALDERMAN, BELLMAN, BELL_ROOM, CHAIR, DEAD, DAY_DOING, DAY_ERRANDS, LODGERS, TIERS, TOWNSMEN, TOWN_ROOMS,
} from "./goodleave-life";
import { closeWay, dirOf, openWay, reaches } from "./cave-shift";
import { creatureMoves, remembers, roomFor } from "./ai";
import * as chase from "./chase";
import { routeDist } from "./routes";
import * as lamps from "./goodleave-lamps";

const SLEEPERS = new Set(LODGERS), TYERS = new Set(TIERS), OURS = new Set(TOWNSMEN);
const LANDLORD = "the-landlord", FIRST_TIER = "the-first-tier";

const WAKE_ROOMS = 3;                       // how far the bell and the landlord bring them from
const STEP_MS = 3_000;                      // called, or running for the bell: a room every so often
const STAND_MS: [number, number] = [8_000, 16_000]; // nobody here after all: how long before he lies down
export const TIE_MS = 6_000;                // cord across a way, from the first turn to the knot
const TURN_MS = 4_000;                      // ...and then he sees to you
export const TIE_LASTS_MS = 20 * 60_000;
const TIER_REACH = 2;                       // rooms off that a door-tier knows somebody is about
const TIERS_MAX = 2;                        // ...and how many of them come to one room for him
// Absolute deadlines ride the world save. Idle records do not speed up the beat.
const BELL_REST = "goodleave:bell", BELL_OUTSIDE = "goodleave:outside";
const swinging = (z: ZoneDO, now: number) => now < (z.events.get(BELL_REST)?.until ?? 0);
const STROKE_MS = COMBAT_ROUND_MS + 1_000;  // hauling the great bell up to its stroke
const RING_REST_MS = 12_000;                // between one stroke and the next
const NEAR_BELL = 15, FAR_BELL = 28;        // map squares off, out in the north, that it is heard plainly, and heard at all
const OUTSIDE_MS = 3 * 60_000;              // ...and no oftener than this out there, however long he goes on
const BELL_HEARS = 2;                       // rooms off that he hears a fight
const ALARM_MS = 60_000;                    // how long he stays alarmed with nobody in sight
const SPEAK_MS = 1_500, GRACE_MS = 9_000;   // the Alderman speaks, and gives you this long
export const CALL_MAX = 2;
const CALL_MS = 6_000;                      // between one door-tier called and the next
const NETS_DOWN_MS = 30_000;                // nobody left in there with him: the nets come down

export type Town = {
  up?: boolean;      // lodger: on his feet
  left?: number;     // ...and how many rooms he will still walk after somebody
  pk?: string;       // ...and coming for this one
  to?: string;       // ...or to this room (the bell)
  until?: number;    // ...or about to lie down
  stepAt?: number;   // the next room, for whoever is walking somewhere on purpose
  at?: string;       // door-tier: the room he was in last beat
  tying?: { to: string; pk: string; done: number };
  turnAt?: number;   // ...and when he turns to you
  out?: boolean;     // he has got himself out of a fight once
  alarm?: number;    // bellman: until when
  stroke?: { done: number; hp: number };
  hp?: number;       // the Alderman: his health when he last called
  callAt?: number;
  called?: string;   // a door-tier on his way in to him
  nets?: boolean;    // he has had them up in this fight
  emptyAt?: number;
  day?: boolean;     // lodger: about an ordinary day, and blind to you
  errand?: number;   // ...which of its errands
  goal?: string;     // ...where that is
  goalBy?: number;   // ...and when it gives up on getting there
  pass?: boolean;    // ...changing places with one who comes the other way, so that a full room does not stop him
  lamp?: string;     // come to put out this part's lamp (goodleave-lamps.ts)
  douse?: number;    // ...with his hands on it, and when it is done
  tries?: number;    // ...and how many rooms he has set out for
};
const mind = (c: Creature): Town => (c.town ??= {});

type Tie = { a: string; b: string; by: string; until: number; net?: boolean };
type Cut = { a: string; b: string; at: number; heavy: boolean; from: string };
export const LOCK_UP_KEY = "lock-up-key";
const LOCK_UP = "the-lock-up", GAOLER = "the-gaolers-loft";
const LOCK_UP_MS = 5 * 60_000;              // the bellman never comes to lock it sooner than this
type State = {
  from: Map<string, string>; cuts: Map<string, Cut>; looked: Map<string, string>;
  spoke: Map<string, number>; people: Session[]; peopleAt: number;
  pulls: Map<string, number>; // an unfinished pull belongs to a live session
};
const states = new WeakMap<ZoneDO, State>();
function st(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) { s = { from: new Map(), cuts: new Map(), looked: new Map(), spoke: new Map(), people: [], peopleAt: 0, pulls: new Map() }; states.set(z, s); }
  return s;
}
let parsedFor = "", parsed: Tie[] = [], parsedLock: { key: string; at: number } | undefined;
function ties(z: ZoneDO): Tie[] {
  const data = z.events?.get("goodleave")?.data;
  if (!data) return [];
  if (data !== parsedFor) { parsedFor = data; try { const d = JSON.parse(data); parsed = d.ties ?? []; parsedLock = d.lock; } catch { parsed = []; parsedLock = undefined; } }
  return parsed;
}
/** The lock-up standing open: whose door, and since when. */
function lockOf(z: ZoneDO): { key: string; at: number } | undefined { if (!z.events?.get("goodleave")?.data) return undefined; ties(z); return parsedLock; }
function keep(z: ZoneDO, list: Tie[], lock = lockOf(z)): void {
  z.events.set("goodleave", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify({ ties: list, ...(lock ? { lock } : {}) }) });
  z.markSimDirty();
}

export const isTownsman = (id: string): boolean => OURS.has(id);
/** Down among the dead: not up, not fighting, and nothing in the room says so. */
export function lies(c: Creature): boolean { return SLEEPERS.has(c.templateId) && !c.town?.up && !c.target; }
/** Tying, ringing, or on his way to it: no idle habits meanwhile. */
export function atWork(c: Creature): boolean { return !!(c.town && (c.town.tying || c.town.turnAt || c.town.alarm || c.town.called || c.town.up)); }
/** The lodgers go nowhere of their own accord, and the Alderman never leaves his council. */
export function stays(c: Creature): boolean { return SLEEPERS.has(c.templateId) || c.templateId === ALDERMAN || lamps.comer(c); }
export function holdsHere(z: ZoneDO, c: Creature): boolean {
  if (stays(c)) return true;
  if (TYERS.has(c.templateId)) return !!c.town?.tying || !!c.town?.turnAt || folk(z).some((s) => s.roomId === c.roomId);
  return c.templateId === BELLMAN && !!c.town?.alarm;
}
/** Out of the town, never; and a door-tier keeps to his own level. */
export function keepsIn<E extends { to_room: string }>(z: ZoneDO, c: Creature, ways: E[]): E[] {
  if (!OURS.has(c.templateId)) return ways;
  const comer = lamps.comer(c), floor = TYERS.has(c.templateId) && !comer ? level(z, c.home ?? c.roomId) : undefined;
  if (!comer && c.chase && lamps.closed(z, c.chase.to ?? "")) return []; // as far as the edge of the light, and no further
  const own = ways.filter((e) => TOWN_ROOMS.has(e.to_room) && e.to_room !== CHAIR && (comer || !lamps.closed(z, e.to_room)) && (floor === undefined || level(z, e.to_room) === floor));
  if (c.templateId === BELLMAN && c.town?.alarm && c.chase?.at !== Number.MAX_SAFE_INTEGER) { // running: the way that brings him nearer the rope
    const near = own.filter((e) => z.roomDist(e.to_room, BELL_ROOM) < z.roomDist(c.roomId, BELL_ROOM));
    if (near.length) return near;
  }
  if (own.length) return own;
  // hemmed in, by cord or by light, or off his own level: any way that is still in the town, and if there is none he stands
  const town = ways.filter((e) => TOWN_ROOMS.has(e.to_room) && e.to_room !== CHAIR);
  return lamps.closed(z, c.roomId) ? town : town.filter((e) => !lamps.closed(z, e.to_room));
}
const level = (z: ZoneDO, room: string): number => z.world!.rooms.get(room)?.map_z ?? 0;
export const nameOf = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name ?? "somebody";

/** Everybody in the town who can be got at, read once a beat. */
function folk(z: ZoneDO, now = Date.now()): Session[] {
  const s = st(z);
  if (s.peopleAt !== now) {
    s.peopleAt = now;
    s.people = [...z.sessions.values()].filter((p) => TOWN_ROOMS.has(p.roomId) && p.hp > 0 && z.reachable(p) && !z.outOfWorld(p));
  }
  return s.people.filter((p) => p.hp > 0 && TOWN_ROOMS.has(p.roomId));
}
const inRoom = (z: ZoneDO, room: string, now: number): Session[] => folk(z, now).filter((s) => s.roomId === room);

export function turnOn(z: ZoneDO, c: Creature, s: Session, line: string, seen: string): void {
  c.target = s.pubkey;
  if (!s.target) s.target = c.id;
  // with no light, a voice is still a voice; anything else is feet on the floor
  z.send(s, line.startsWith('"') || z.litFor(s) ? line : "Bare feet turn round on the floor, close by, and come at you.", "dmgin");
  z.roomFeed(c.roomId, (o) => z.litFor(o) ? seen : "Something goes for somebody, close by.", s.pubkey, false);
  z.refreshRoomCtx(c.roomId);
}
/** With some of the town held, every room of it this one can still get to on his feet, and the
 *  first room on the way there. Null: they go where they always went. */
export function openTo(z: ZoneDO, c: Creature): Map<string, string> | null {
  if (!OURS.has(c.templateId) || lamps.comer(c) || !lamps.anyClosed(z)) return null;
  const to = new Map([[c.roomId, c.roomId]]), q = [c.roomId];
  for (const at of q) {
    for (const e of keepsIn(z, { ...c, chase: undefined, town: undefined, roomId: at }, z.world!.exits.get(at) ?? [])) {
      if (to.has(e.to_room) || lamps.closed(z, e.to_room) || e.key_item) continue;
      to.set(e.to_room, at === c.roomId ? e.to_room : to.get(at)!);
      q.push(e.to_room);
    }
  }
  return to;
}
/** The way out that is one room nearer. */
function nextWay(z: ZoneDO, c: Creature, to: string) {
  const here = routeDist(z, c, c.roomId, to), round = openTo(z, c); // by ways this one may take (routes.ts), and round what is held
  return (z.world!.exits.get(c.roomId) ?? []).filter((e) => (!e.key_item || z.openDoors.has(`${c.roomId}:${e.dir}`)) && (round ? to !== c.roomId && round.get(to) === e.to_room : routeDist(z, c, e.to_room, to) < here))[0];
}
/** One room nearer, as a chase goes: past its rounds and its other business. */
export async function stepTo(z: ZoneDO, c: Creature, to: string, now: number): Promise<void> {
  const way = nextWay(z, c, to);
  if (!way) return;
  c.chase = { left: 0, at: Number.MAX_SAFE_INTEGER, since: now, to: way.to_room };
  await creatureMoves(z, c, now, "wander", false);
  c.chase = undefined;
}

// ---- the lodgers ------------------------------------------------------------------------
const lodgersLying = (z: ZoneDO, room: string): Creature[] => z.creaturesInRoom(room).filter((c) => lies(c) && c.hp > 0);
function lost(z: ZoneDO, c: Creature, s: Session): boolean { return z.wearsTrait(s, SIG.unstalked) || !TOWN_ROOMS.has(s.roomId) || z.roomDist(c.roomId, s.roomId) > WAKE_ROOMS + 2; }

/** The picture of what he is doing, sent with the line that tells it, and of him and nobody like him. */
const shows = (z: ZoneDO, c: Creature, pose: string): void => z.fxPose(c.roomId, c.templateId, pose, c.id);
/** On his feet. The landlord's getting up is everybody's. */
function rise(z: ZoneDO, c: Creature, now: number, pk?: string, to?: string): void {
  if (c.town?.up) { if (pk) c.town.pk = pk; if (to) c.town.to = to; if (pk || to) c.town.day = undefined; return; }
  c.town = { up: true, pk, to, stepAt: now + randInt(1_000, STEP_MS), until: now + randInt(...STAND_MS) };
  for (const s of inRoom(z, c.roomId, now)) {
    z.send(s, z.litFor(s) ? `One of the dead gets up. ${cap(nameOf(z, c))} puts one foot to the floor, and pushes himself up off his knee.` : "Somebody close by you gets up in the dark, one foot and then the other.", "seize big");
  }
  z.refreshRoomCtx(c.roomId);
  shows(z, c, "rise"); // after the room is sent: until then he is not in the picture
  if (c.templateId !== LANDLORD) return;
  z.roomSound(c.roomId, "Somebody raps on wood, {dir}, three times, like a man going down a row of doors.");
  for (const o of z.creatures.values()) {
    if (!lies(o) || o.hp <= 0 || level(z, o.roomId) !== level(z, c.roomId)) continue;
    const near = z.roomDist(o.roomId, c.roomId) <= WAKE_ROOMS;
    rise(z, o, now, near ? pk : undefined, near ? to : undefined); // the far ones get up, and stand, and lie down again
  }
}
function lieDown(z: ZoneDO, c: Creature): void {
  c.town = undefined;
  c.chase = undefined;
  z.roomFeed(c.roomId, (s: Session) => z.litFor(s) ? `${cap(nameOf(z, c))} looks about him, lies down where he is, and folds his hands.` : "Somebody lies down, close by, and is quiet.", undefined, false);
  z.refreshRoomCtx(c.roomId);
}
// ---- an ordinary day ---------------------------------------------------------------------
const awake = (z: ZoneDO): boolean => z.events?.get("townwakes")?.phase === "active";
const DAY_STEP_MS: [number, number] = [5_000, 9_000];
const DAY_STAY_MS: [number, number] = [80_000, 160_000];
const DAY_GOAL_MS = 3 * 60_000, DAY_ROOM_MS = 9_000, DAY_CROWD_MS = 2 * 60_000; // to get somewhere: that long, or that much for every room of the way; and what is kept by for a stair with a crowd on it
const DAY_RISE_MS: [number, number] = [0, 45_000], DAY_DOWN_MS: [number, number] = [1_000, 20_000];
/** Up for the day: nobody in the room has anything to do with it. */
function dayRise(z: ZoneDO, c: Creature, now: number): void {
  const t = mind(c);
  if (!t.until) { t.until = now + randInt(...DAY_RISE_MS); return; } // not all at once
  if (now < t.until) return;
  c.town = { up: true, day: true, errand: 0, stepAt: now + randInt(...DAY_STEP_MS) };
  z.roomFeed(c.roomId, (s: Session) => z.litFor(s) ? `One of the dead gets up off one knee, and feels about for his shoes with his foot. ${cap(nameOf(z, c))} looks straight through you.` : "Somebody close by you gets up in the dark, yawns, and feels about on the floor for his shoes.", undefined, false);
  z.refreshRoomCtx(c.roomId);
  shows(z, c, "rise");
}
/** The shops, the market and the church, whichever comes first for this one, and then home. */
export function errand(z: ZoneDO, c: Creature, n: number): string {
  const kinds = DAY_ERRANDS.length, from = [...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % kinds;
  const can = openTo(z, c), home = c.home ?? c.roomId;
  const open = n < kinds ? DAY_ERRANDS[(from + n) % kinds]!.rooms.filter((r) => !can || can.has(r)) : [];
  return open.length ? pick(open) : !can || can.has(home) ? home : c.roomId; // cut off by the light: he stays where he is
}
/** A room on. Where the way is full, he and one who is coming the other way let each other by: there is one stair to a
 *  floor, and two full rooms on it would stand face to face till the day was over. */
async function dayStep(z: ZoneDO, c: Creature, to: string, now: number): Promise<void> {
  const from = c.roomId;
  await stepTo(z, c, to, now);
  if (c.roomId !== from) return;
  const next = nextWay(z, c, to)?.to_room;
  const o = next && z.creaturesInRoom(next).find((x) => x.town?.day && x.town.goal && x.town.goal !== next && !x.target && !x.chase && x.hp > 0 && nextWay(z, x, x.town.goal)?.to_room === from);
  if (!o) return;
  c.town!.pass = o.town!.pass = true;
  await stepTo(z, c, to, now);
  if (c.roomId !== from) await stepTo(z, o, o.town!.goal!, now);
  c.town!.pass = o.town!.pass = undefined;
}
/** Where he goes next: the next of them there is time for, with the way home after it, and then home. */
function dayGoal(z: ZoneDO, c: Creature, now: number): string {
  const t = c.town!, home = c.home ?? c.roomId, left = (z.events.get("townwakes")?.until ?? Infinity) - now;
  for (let n = t.errand ?? 0; n < DAY_ERRANDS.length; n++) {
    const to = errand(z, c, n);
    if ((routeDist(z, c, c.roomId, to) + routeDist(z, c, to, home)) * DAY_ROOM_MS + DAY_STAY_MS[1] + DAY_CROWD_MS > left) continue;
    t.errand = n;
    return to;
  }
  t.errand = DAY_ERRANDS.length;
  return errand(z, c, t.errand);
}
async function dayTick(z: ZoneDO, c: Creature, here: Session[], now: number): Promise<void> {
  const loud = here.find((s) => z.inCombat(s));
  if (loud) { c.town = { up: true }; return turnOn(z, c, loud, `${cap(nameOf(z, c))} stops what he is doing, and sees you.`, `${cap(nameOf(z, c))} stops what he is doing, and goes for ${loud.name}.`); }
  if (!c.town!.day) c.town = { up: true, day: true, errand: 0, stepAt: now + randInt(...DAY_STEP_MS) }; // he has lost whoever it was, and the day goes on
  const t = c.town!;
  if (!awake(z)) { // it is over: down where he stands
    t.until ??= now + randInt(...DAY_DOWN_MS);
    if (now >= t.until) lieDown(z, c);
    return;
  }
  if (now < (t.stepAt ?? 0)) return;
  if (!t.goal) { t.goal = dayGoal(z, c, now); const far = routeDist(z, c, c.roomId, t.goal) * DAY_ROOM_MS; t.goalBy = now + (far < Infinity ? Math.max(DAY_GOAL_MS, far) : DAY_GOAL_MS); }
  if (c.roomId !== t.goal && now < (t.goalBy ?? 0)) {
    t.stepAt = now + randInt(...DAY_STEP_MS);
    if (folk(z, now).length) return dayStep(z, c, t.goal, now);
    if (!roomFor(z, t.goal, c.templateId)) { t.goalBy = 0; return; }
    c.roomId = t.goal; // nobody in the town to see him walk it
    z.noteCreaturesChanged();
    return;
  }
  const doing = DAY_ERRANDS.find((e) => e.rooms.includes(c.roomId))?.kind ?? (c.roomId === (c.home ?? c.roomId) ? "home" : undefined); // stopped short, in some lane: nothing
  if (doing) z.roomFeed(c.roomId, (s: Session) => z.litFor(s) ? `${cap(nameOf(z, c))} ${pick(DAY_DOING[doing]!)}` : "Somebody is busy with something, close by you in the dark, and murmuring.", undefined, false);
  t.goal = undefined;
  t.errand = Math.min((t.errand ?? 0) + 1, DAY_ERRANDS.length);
  t.stepAt = now + randInt(...(doing ? DAY_STAY_MS : DAY_STEP_MS));
}
async function lodgerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (c.target) { c.town = { up: true }; return; }
  const here = inRoom(z, c.roomId, now);
  if (!c.town?.up) {
    const loud = here.find((s) => z.inCombat(s));
    if (loud) { rise(z, c, now, loud.pubkey); turnOn(z, c, loud, `${cap(nameOf(z, c))} comes at you.`, `${cap(nameOf(z, c))} goes for ${loud.name}.`); }
    else if (awake(z)) dayRise(z, c, now);
    else if (c.town) c.town = undefined;
    return;
  }
  const t = c.town;
  if (c.chase) { t.until = undefined; t.pk = undefined; return; } // after somebody (chase.ts): when he has lost them, he has lost them
  if (t.day || (awake(z) && !t.pk && !t.to)) return dayTick(z, c, here, now);
  const s = here.find((p) => p.pubkey === t.pk) ?? here[0];
  if (s) { t.to = undefined; t.until = undefined; turnOn(z, c, s, `${cap(nameOf(z, c))} is up, and comes at you with both hands out.`, `${cap(nameOf(z, c))} goes for ${s.name}.`); return; }
  const wanted = t.pk ? z.sessions.get(t.pk) : undefined;
  const to = wanted && wanted.hp > 0 && !z.outOfWorld(wanted) && !lost(z, c, wanted) ? wanted.roomId : t.to;
  if (to && to !== c.roomId && (t.left ??= WAKE_ROOMS + 2) > 0 && z.roomDist(c.roomId, to) <= WAKE_ROOMS + 2) {
    if (now < (t.stepAt ?? 0)) return;
    t.stepAt = now + STEP_MS;
    t.left--;
    const from = c.roomId;
    await stepTo(z, c, to, now);
    if (c.roomId !== from) { t.until = undefined; return; }
  }
  t.pk = undefined; t.to = undefined;
  t.until ??= now + randInt(...STAND_MS);
  if (now >= t.until) lieDown(z, c);
}

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
/** How many bodies the words count and the picture draws: one number, so nothing on either side says which is which. */
export function laid(z: ZoneDO, room: string): number { return TOWN_ROOMS.has(room) ? (DEAD[room]?.[0] ?? 0) + lodgersLying(z, room).length : 0; }
/** The bodies in the room: the real ones, and whoever is lying among them. */
export function roomLines(z: ZoneDO, room: string): string[] {
  const n = laid(z, room);
  if (!n) return [];
  const where = DEAD[room]?.[1] ?? "on the floor, laid out straight";
  return [n === 1 ? `A body lies ${where}.` : `${COUNT[n] ?? "A great many"} bodies lie ${where}.`];
}
/** In the dark a foot finds them: that there are some, and never how many or which (2026-12-30). */
export function feltUnderfoot(z: ZoneDO, room: string): string | null {
  const n = laid(z, room);
  return !n ? null : n === 1 ? "Your foot finds somebody lying there." : "Your foot finds somebody lying there, and then somebody else.";
}
const BODY = /^(?:the |a |an )?(?:dead )?(?:bod(?:y|ies)|dead|corpses?|sleepers?)$/i;
/** Going along them with a light. Null: this look is about something else. */
export function lookBodies(z: ZoneDO, s: Session, arg: string): string | null {
  if (!TOWN_ROOMS.has(s.roomId) || !BODY.test(arg.trim())) return null;
  const lying = lodgersLying(z, s.roomId).length, dead = DEAD[s.roomId]?.[0] ?? 0;
  if (!lying && !dead) return null;
  if (!z.litFor(s)) return "Your hand finds a sleeve, and an arm in it, dry as a stick. You need a light to see any more than that.";
  st(z).looked.set(s.pubkey, s.roomId);
  const dusty = dead === 1 ? "There is dust on it, thick and even, and the dust has not been touched." : "You go along them. The dust lies thick on every one, and even, and has not been touched.";
  if (!lying) return dusty;
  const clean = lying === 1 ? "there is no dust at all" : `${COUNT[lying]!.toLowerCase()} of them have no dust on them at all`;
  if (!dead) return lying === 1 ? "The dust is thick all round it. On it there is none." : "The dust is thick all round them. On them there is none.";
  return lying === 1 ? `You go along them. The dust lies thick and even on ${dead === 1 ? "one" : "the rest"}. On the ${dead === 1 ? "other" : "last"} ${clean}.`
    : `You go along them. Some lie under dust, thick and even, and ${clean}.`;
}
/** Bringing something down on one of them. The lodger struck, or a line to say, or nothing. */
export function strikeBody(z: ZoneDO, s: Session, arg: string, now = Date.now()): Creature | string | null {
  if (!TOWN_ROOMS.has(s.roomId) || !BODY.test(arg.replace(/\s+\d+$/, "").trim())) return null;
  const lying = lodgersLying(z, s.roomId), dead = DEAD[s.roomId]?.[0] ?? 0;
  if (!lying.length && !dead) return null;
  const known = st(z).looked.get(s.pubkey) === s.roomId && z.litFor(s);
  if (lying.length && (known || chance(lying.length / (lying.length + dead)))) return lying[0]!;
  if (known) return "They are dead, all of them. There is nothing here to do that to.";
  for (const c of lying) rise(z, c, now, s.pubkey);
  return "The blow goes into something that has been dead a very long time, and the dust comes up and hangs.";
}
/** They went along the bodies in this room with a light, and one of them is a lodger lying down. */
export function foundLying(z: ZoneDO, s: Session): boolean {
  return TOWN_ROOMS.has(s.roomId) && z.litFor(s) && st(z).looked.get(s.pubkey) === s.roomId && lodgersLying(z, s.roomId).length > 0;
}

// ---- cord ---------------------------------------------------------------------------------
const joins = (t: { a: string; b: string }, a: string, b: string): boolean => (t.a === a && t.b === b) || (t.a === b && t.b === a);
const tiesOf = (z: ZoneDO, c: Creature): Tie[] => ties(z).filter((t) => t.by === c.id && !t.net);
const mostTies = (c: Creature): number => c.templateId === FIRST_TIER ? 2 : 1;

/** May this way be tied? Only while both sides still reach each other inside the town. */
export function mayTie(z: ZoneDO, a: string, b: string): boolean {
  if (!TOWN_ROOMS.has(a) || !TOWN_ROOMS.has(b) || a === CHAIR || b === CHAIR || a === LOCK_UP || b === LOCK_UP || lamps.closed(z, a) || lamps.closed(z, b)) return false;
  const there = (z.world!.exits.get(a) ?? []).find((e) => e.to_room === b), back = (z.world!.exits.get(b) ?? []).find((e) => e.to_room === a);
  if (!there || !back || there.key_item || back.key_item) return false;
  return reaches(z, a, b, new Set([CHAIR, LOCK_UP]), [a, b], TOWN_ROOMS); // the nets may go up and the lock-up be locked at any time: never count on the way past either
}
function shut(z: ZoneDO, a: string, b: string, by: string, now: number, net = false): void {
  closeWay(z, a, b);
  keep(z, [...ties(z).filter((t) => !joins(t, a, b)), { a, b, by, until: now + TIE_LASTS_MS, ...(net ? { net } : {}) }]);
  for (const r of [a, b]) z.refreshRoomCtx(r);
}
function loose(z: ZoneDO, t: Tie, line?: (dir: string) => string): void {
  const dirs = [[t.a, dirOf(z, t.a, t.b)], [t.b, dirOf(z, t.b, t.a)]] as const;
  openWay(z, t.a, t.b);
  keep(z, ties(z).filter((x) => !joins(x, t.a, t.b)));
  for (const [r, d] of dirs) {
    if (line && d) z.roomFeed(r, line(d), undefined, false);
    z.refreshRoomCtx(r);
  }
}
/** Every way into, out of or inside these rooms, untied. */
export function loosenIn(z: ZoneDO, rooms: Set<string>): void {
  for (const t of ties(z)) if (rooms.has(t.a) || rooms.has(t.b)) loose(z, t, (d) => `The cord across the way ${d} goes slack, and slides off.`);
}
/** The tied way out of a room in this direction. */
function tiedAt(z: ZoneDO, room: string, dir: string): Tie | undefined {
  return ties(z).find((t) => (t.a === room && dirOf(z, room, t.b) === dir) || (t.b === room && dirOf(z, room, t.a) === dir));
}
function tiedDirs(z: ZoneDO, room: string): { dir: string; tie: Tie }[] {
  const out: { dir: string; tie: Tie }[] = [];
  for (const tie of ties(z)) {
    const other = tie.a === room ? tie.b : tie.b === room ? tie.a : null, dir = other && dirOf(z, room, other);
    if (dir) out.push({ dir, tie });
  }
  return out;
}
export const tiedWays = (z: ZoneDO, room: string): string[] => TOWN_ROOMS.has(room) ? tiedDirs(z, room).map((x) => x.dir) : [];
const shutWords = (t: Tie, dir: string): string => t.net
  ? `A net of knotted cord stands up across the way ${dir}, hauled tight.`
  : `The way ${dir} is tied shut, cord over cord, and every turn pulled tight.`;
export function lookLines(z: ZoneDO, room: string): string[] { return TOWN_ROOMS.has(room) ? tiedDirs(z, room).map((x) => shutWords(x.tie, x.dir)) : []; }
const FLAT = " Four nets of knotted cord lie flat on the lead, one on each side.";
/** The room's own words. The nets are not lying flat while they are up. */
export function roomText(z: ZoneDO, room: { id: string; description: string }): string {
  return room.id === CHAIR && ties(z).some((t) => t.net) ? room.description.replace(FLAT, "") : room.description;
}
/** Walking at a tied way, or looking at it. */
export function tiedLine(z: ZoneDO, room: string, dir: string): string | null {
  const t = TOWN_ROOMS.has(room) ? tiedAt(z, room, dir) : undefined;
  return t ? shutWords(t, dir) + " It would have to be cut, or broken." : null;
}

/** `cut east`, `cut the cord`, `break east`. True when it was a tied way that was meant. */
export async function cut(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (!TOWN_ROOMS.has(s.roomId)) return false;
  const here = tiedDirs(z, s.roomId);
  if (!here.length) return false;
  const words = arg.toLowerCase().trim().split(/\s+/).filter((w) => w && !/^(the|a|way|to)$/.test(w));
  const x = here.find((h) => words.includes(h.dir) || words.includes(h.dir[0]!)) ?? (words.every((w) => /^(cords?|ropes?|nets?|knots?|ties?|doors?)$/.test(w)) ? here[0] : undefined);
  if (!x) return false;
  if (s.seizedBy) { z.send(s, "You can't get at it with that hold on you."); return true; }
  const old = st(z).cuts.get(s.pubkey);
  if (old && old.from === s.roomId && joins(old, x.tie.a, x.tie.b)) { z.send(s, "You are at it already."); return true; }
  const w = z.equippedItem(s, "weapon")?.tmpl, heavy = !!w && w.stun > 0;
  const rounds = w || x.tie.net ? 1 : 3;
  st(z).cuts.set(s.pubkey, { a: x.tie.a, b: x.tie.b, at: now + rounds * COMBAT_ROUND_MS - 500, heavy, from: s.roomId });
  z.send(s, heavy ? `You swing ${w!.name} at the cord across the way ${x.dir}, and swing again.` : w ? `You turn to the way ${x.dir} and saw at the cord.` : `You turn to the way ${x.dir} and pick at the knots with your fingers.`);
  z.roomFeed(s.roomId, `${s.name} turns to the way ${x.dir} and goes at the cord.`, s.pubkey, false);
  const him = s.roomId === CHAIR ? z.creaturesInRoom(CHAIR).find((c) => c.templateId === ALDERMAN && c.hp > 0 && c.target) : undefined;
  if (him) { // your back is to him
    z.send(s, "You have to turn your back on the Alderman to do it.", "dmgin");
    await z.creatureFirstStrike(him, z.world!.mobTemplates.get(ALDERMAN)!, s);
  }
  return true;
}
/** Hands on the cord, or on the bell: they are not swinging at anybody this round. */
export function busy(z: ZoneDO, s: Session): boolean { return st(z).cuts.get(s.pubkey)?.from === s.roomId || (st(z).pulls.has(s.pubkey) && s.roomId === BELL_ROOM); }

function cutsTick(z: ZoneDO, now: number): void {
  for (const [pk, c] of st(z).cuts) {
    const s = z.sessions.get(pk);
    if (!s || s.hp <= 0 || s.roomId !== c.from) { st(z).cuts.delete(pk); continue; }
    if (now < c.at) continue;
    st(z).cuts.delete(pk);
    const t = ties(z).find((x) => joins(x, c.a, c.b));
    if (!t) continue; // somebody else had it open first
    const dir = dirOf(z, s.roomId, s.roomId === t.a ? t.b : t.a) ?? "on";
    loose(z, t);
    z.send(s, `The last of the cord parts, and the way ${dir} is open.`);
    z.roomFeed(s.roomId, `${s.name} gets the way ${dir} open.`, pk, false);
    if (!c.heavy) continue;
    z.roomSound(s.roomId, "Wood splinters, {dir}, blow after blow.");
    z.creatureNoise(s.roomId, true);
    for (const o of [...z.creatures.values()]) if (lies(o) && o.hp > 0 && z.roomDist(o.roomId, s.roomId) <= TIER_REACH) rise(z, o, now, pk);
  }
}

// ---- the door-tiers -------------------------------------------------------------------------
/** Under half health a door-tier gets himself out, once; a frightened bellman makes for the bell. */
export function getsOut(z: ZoneDO, c: Creature): boolean {
  if (c.templateId === BELLMAN) return c.roomId !== BELL_ROOM;
  if (!TYERS.has(c.templateId) || c.town?.out || c.roomId === CHAIR) return false;
  if (c.hp >= (z.world!.mobTemplates.get(c.templateId)?.max_hp ?? 0) / 2) return false;
  mind(c).out = true;
  return true;
}
function tierTies(z: ZoneDO, c: Creature, other: string, now: number): void {
  const mine = tiesOf(z, c);
  if (mine.length >= mostTies(c)) loose(z, mine[0]!, (d) => `The cord across the way ${d} goes slack, and slides off.`);
  shut(z, c.roomId, other, c.id, now);
}
const tiersAt = (z: ZoneDO, room: string): number => z.creaturesInRoom(room).filter((c) => TYERS.has(c.templateId) && c.hp > 0).length;
/** The first tier's hands are empty: what he does with them is said his own way. */
const tierSays = (c: Creature, his: string, theirs: string): string => c.templateId === FIRST_TIER ? his : theirs;
async function tierTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const t = mind(c), was = t.at;
  t.at = c.roomId;
  if (t.called) return calledIn(z, c, now);
  if (c.target) { t.tying = undefined; t.turnAt = undefined; return; }
  // out of a fight: that way is tied after him
  if (c.fled && was && was !== c.roomId && t.out && mayTie(z, c.roomId, was)) {
    tierTies(z, c, was, now);
    z.roomFeed(was, (s: Session) => shutWords({ a: "", b: "", by: "", until: 0 }, dirOf(z, was, c.roomId) ?? "out") + ` ${cap(nameOf(z, c))} is on the other side of it.`, undefined, false);
    shows(z, c, "pay-out-the-cord"); // backing in here, with the cord running out behind him
  }
  if (c.hp >= (z.world!.mobTemplates.get(c.templateId)?.max_hp ?? 0)) t.out = undefined;
  if (c.roomId === CHAIR) { // the fight he was called to is over
    if (!inRoom(z, CHAIR, now).length && now >= (t.stepAt ?? 0)) { t.stepAt = now + STEP_MS; await stepTo(z, c, c.home ?? "the-south-walk", now); }
    return;
  }
  const here = inRoom(z, c.roomId, now);
  if (!here.length) {
    t.tying = undefined; t.turnAt = undefined;
    if (t.out || now < (t.stepAt ?? 0)) return;
    const s = folk(z, now).filter((p) => p.roomId !== CHAIR && level(z, p.roomId) === level(z, c.roomId) && !z.wearsTrait(p, SIG.unstalked))
      .map((p) => ({ p, d: z.roomDist(c.roomId, p.roomId) })).filter((x) => x.d <= TIER_REACH && tiersAt(z, x.p.roomId) < TIERS_MAX).sort((a, b) => a.d - b.d)[0]?.p;
    if (!s) return;
    t.stepAt = now + STEP_MS;
    await stepTo(z, c, s.roomId, now);
    return;
  }
  if (t.tying) {
    const s = here.find((p) => p.pubkey === t.tying!.pk);
    if (!s || here.some((p) => p.target === c.id)) { t.tying = undefined; return; } // gone, or somebody is swinging at him
    shows(z, c, "tie-the-way"); // for as long as he is at it, and for the last knot
    if (now < t.tying.done) return;
    const to = t.tying.to;
    t.tying = undefined;
    if (mayTie(z, c.roomId, to)) {
      const dir = dirOf(z, c.roomId, to) ?? "back";
      tierTies(z, c, to, now);
      z.roomFeed(c.roomId, `${cap(nameOf(z, c))} ${tierSays(c, "presses the last knot down with both thumbs", "pulls the last knot closed with his fingertips")}. The way ${dir} is tied shut.`, undefined, false, "dmgin");
      z.roomFeed(to, `Cord goes across the way ${dirOf(z, to, c.roomId) ?? "on"} from the other side, turn over turn, and is pulled tight.`, undefined, false);
      t.turnAt = now + TURN_MS;
    }
    return;
  }
  if (t.turnAt) {
    if (now < t.turnAt) return;
    const s = here[0]!;
    if (z.creaturesInRoom(c.roomId).filter((o) => TYERS.has(o.templateId) && o.target === s.pubkey).length >= TIERS_MAX) return; // two are at it: he waits his turn
    t.turnAt = undefined;
    return turnOn(z, c, s, `${cap(nameOf(z, c))} ${tierSays(c, "opens both his hands", "takes the spike from his neck")}, and turns to you.`, `${cap(nameOf(z, c))} goes for ${s.name}.`);
  }
  if (z.creaturesInRoom(c.roomId).some((o) => o !== c && o.town?.tying)) return; // another has his cord out: he stands and waits for him
  const s = here[0]!, back = st(z).from.get(s.pubkey);
  if (back && tiesOf(z, c).length < mostTies(c) && mayTie(z, c.roomId, back)) {
    t.tying = { to: back, pk: s.pubkey, done: now + TIE_MS };
    z.roomFeed(c.roomId, `${cap(nameOf(z, c))} ${tierSays(c, `goes down on one knee at the way ${dirOf(z, c.roomId, back) ?? "back"}, and there is cord across it,`, `bends to the way ${dirOf(z, c.roomId, back) ?? "back"}, and there is cord across it, knot after knot,`)} and does not look up.`, undefined, false, "dmgin");
    shows(z, c, "tie-the-way");
    return;
  }
  t.turnAt = now + TURN_MS; // nothing here for him to tie
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} looks at the ways out, and at ${tierSays(c, "his empty hands", "the spike at his neck")}, and then at ${s.name}.`, s.pubkey, false);
  z.send(s, `${cap(nameOf(z, c))} looks at the ways out, and at ${tierSays(c, "his empty hands", "the spike at his neck")}, and then at you.`, "dmgin");
}

// ---- the bellman ------------------------------------------------------------------------------
/** Somebody has come in where he is. He is listening more than looking. */
export function footfall(z: ZoneDO, s: Session, loudness: number, now = Date.now()): void {
  if (!TOWN_ROOMS.has(s.roomId)) return;
  for (const c of z.creaturesInRoom(s.roomId)) {
    if (c.templateId !== BELLMAN || c.hp <= 0 || c.target || c.town?.alarm || !chance(loudness)) continue;
    alarm(z, c, now);
    z.send(s, "The bellman's head comes up. He turns round, and sees you.", "dmgin");
    z.roomFeed(c.roomId, `The bellman turns round and sees ${s.name}.`, s.pubkey, false);
  }
}
function alarm(z: ZoneDO, c: Creature, now: number): void { mind(c).alarm = now + ALARM_MS; z.refreshRoomCtx(c.roomId); }
async function bellTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const t = mind(c), near = folk(z, now).filter((s) => z.roomDist(s.roomId, c.roomId) <= BELL_HEARS);
  const fight = near.find((s) => z.inCombat(s));
  if (c.target || fight) t.alarm = now + ALARM_MS;
  if (!t.alarm) return;
  if (now >= t.alarm) { t.alarm = undefined; t.stroke = undefined; return; } // it has gone quiet
  if (c.roomId !== BELL_ROOM) {
    t.stroke = undefined;
    if (c.target || now < (t.stepAt ?? 0)) return; // in a fight he breaks for it himself (getsOut)
    t.stepAt = now + STEP_MS;
    return stepTo(z, c, BELL_ROOM, now);
  }
  if (t.stroke) {
    if (c.hp < t.stroke.hp) { // struck: the rope is out of his hands
      t.stroke = undefined;
      z.roomFeed(c.roomId, "The blow takes the bellman off the rope, and the bell swings back without a sound.", undefined, false);
      return;
    }
    shows(z, c, "ring"); // hauling, and the stroke itself
    if (now < t.stroke.done) return;
    t.stroke = undefined;
    return ring(z, now, inRoom(z, BELL_ROOM, now)[0] ?? fight ?? near[0]);
  }
  const why = c.target ? z.sessions.get(c.target) : inRoom(z, BELL_ROOM, now)[0] ?? fight;
  if (!why || swinging(z, now) || st(z).pulls.size) return;
  t.stroke = { done: now + STROKE_MS, hp: c.hp };
  z.roomFeed(BELL_ROOM, "The bellman has the rope in both hands and is hauling the bell up to its stroke.", undefined, false, "dmgin sfx-haul");
  shows(z, c, "ring");
}
/** `ring`, with the great bell in front of you. It takes as long to haul up as it takes him. True when it was this bell that was meant. */
export function rings(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  if (s.roomId !== BELL_ROOM || (arg && !/^(the )?((great )?bell|clapper|rope|bell rope)$/.test(arg.trim().toLowerCase()))) return false;
  const t = st(z);
  if (s.seizedBy) { z.send(s, "You can't get at it with that hold on you."); return true; }
  if (t.pulls.has(s.pubkey)) { z.send(s, "You are at it already."); return true; }
  if (t.pulls.size) { z.send(s, "Somebody else has it in hand."); return true; }
  if (z.creaturesInRoom(BELL_ROOM).some((c) => c.templateId === BELLMAN && c.hp > 0 && c.town?.stroke)) { z.send(s, "The bellman has the rope, and he does not let go of it."); return true; }
  if (swinging(z, now)) { z.send(s, "It is still swinging from the last stroke, and there is no holding it."); return true; }
  t.pulls.set(s.pubkey, now + STROKE_MS);
  z.send(s, `${lamps.workAt(z, BELL_ROOM, now) ? "The man from Unthank looks at your face, and takes his coat off the clapper. " : ""}You take the rope in both hands and haul. The bell begins to swing.`, "evt sfx-haul");
  z.roomFeed(BELL_ROOM, `${s.name} takes the bell rope in both hands and hauls.`, s.pubkey, false, "sfx-haul");
  return true;
}
function letGo(z: ZoneDO, pk: string): void {
  if (st(z).pulls.delete(pk)) z.roomFeed(BELL_ROOM, "The rope runs loose, and the bell swings back without a sound.", undefined, false);
}
function pullsTick(z: ZoneDO, now: number): void {
  for (const [pk, done] of st(z).pulls) {
    const s = z.sessions.get(pk);
    if (!s || s.hp <= 0 || s.roomId !== BELL_ROOM || s.seizedBy) {
      letGo(z, pk);
      continue;
    }
    if (now < done) continue;
    st(z).pulls.delete(pk);
    for (const c of z.creatures.values()) if (c.templateId === BELLMAN && c.hp > 0) alarm(z, c, now); // that is his to do
    ring(z, now, s);
  }
}
/** Out over the north, as far as a great bell on a hill carries. A sound and no more: nothing out there gets up for it. */
function carries(z: ZoneDO, now: number): void {
  const bell = z.world!.rooms.get(BELL_ROOM);
  if (!bell || now < (z.events.get(BELL_OUTSIDE)?.until ?? 0)) return;
  z.events.set(BELL_OUTSIDE, { phase: "idle", until: now + OUTSIDE_MS });
  const off = (id: string) => { const r = z.world!.rooms.get(id); return r?.map_x == null || r.map_y == null ? Infinity : Math.max(Math.abs(r.map_x - bell.map_x!), Math.abs(r.map_y - bell.map_y!)); };
  const north = new Set(["north"]); // through a gatehouse door as well, like any other bell
  z.roomFeedBands(north, "A great bell rings in Godleave. It comes over the ground slow and heavy, and for a moment nothing else makes a sound.", "evt", true, "bell", undefined, { heardIn: (id) => off(id) <= NEAR_BELL, relay: false });
  z.roomFeedBands(north, "A long way off, a bell rings once, very low.", "evt", true, "faintbell", undefined, { heardIn: (id) => off(id) > NEAR_BELL && off(id) <= FAR_BELL, relay: false });
}
function ring(z: ZoneDO, now: number, s?: Session): void {
  z.events.set(BELL_REST, { phase: "idle", until: now + RING_REST_MS });
  z.markSimDirty();
  for (const p of z.sessions.values()) {
    if (!TOWN_ROOMS.has(p.roomId) || z.outOfWorld(p)) continue;
    z.send(p, p.roomId === BELL_ROOM ? "The great bell of Godleave speaks. It goes through the floor and up through you, and every board in the town takes it up."
      : "The great bell rings, and the whole town hums with it, and afterward it is not as quiet as it was.", "evt sfx-greatbell");
  }
  carries(z, now);
  for (const o of z.creatures.values()) {
    if (!SLEEPERS.has(o.templateId) || o.hp <= 0 || o.target || z.roomDist(o.roomId, BELL_ROOM) > WAKE_ROOMS) continue;
    rise(z, o, now, s?.pubkey, s?.roomId ?? BELL_ROOM);
  }
}

// ---- the Alderman -------------------------------------------------------------------------------
async function aldermanTick(z: ZoneDO, c: Creature, tmplHp: number, now: number): Promise<void> {
  const t = mind(c), here = inRoom(z, CHAIR, now), spoke = st(z).spoke;
  for (const pk of spoke.keys()) if (z.sessions.get(pk)?.roomId !== CHAIR) spoke.delete(pk);
  if (!c.target) {
    if (!here.length) {
      if (!t.nets) return;
      t.emptyAt ??= now;
      if (now - t.emptyAt >= NETS_DOWN_MS) netsDown(z, c, "The cords go slack, and the nets come down on the lead one after another.");
      return;
    }
    t.emptyAt = undefined;
    for (const s of here) {
      if (now - (s.movedAt ?? 0) < SPEAK_MS) continue;
      const at = spoke.get(s.pubkey);
      if (remembers(z, c, s.pubkey, now)) return turnOn(z, c, s, `"This matter has been closed," says the Alderman, and takes up the mace.`, `The Alderman takes up the mace and goes for ${s.name}.`);
      if (at === undefined) {
        spoke.set(s.pubkey, now);
        z.send(s, `The Alderman does not move. "The town is closed," he says. "It was carried. You will go down by the way you came."`);
        z.roomFeed(CHAIR, `The Alderman speaks to ${s.name} without moving.`, s.pubkey, false);
      } else if (now - at >= GRACE_MS) return turnOn(z, c, s, `"Let it be minuted," says the Alderman, and lifts the mace.`, `The Alderman lifts the mace and goes for ${s.name}.`);
    }
    return;
  }
  t.emptyAt = undefined;
  if (c.hp > tmplHp / 2) return;
  if (!t.nets) { netsUp(z, c, now); return; }
  // losing: struck since he last called, and with room for another of them beside him
  if (now < (t.callAt ?? 0) || c.hp >= (t.hp ?? Infinity)) return;
  const men = [...z.creatures.values()].filter((o) => TYERS.has(o.templateId) && o.hp > 0 && level(z, o.home ?? o.roomId) === level(z, CHAIR));
  if (men.filter((o) => o.roomId === CHAIR || o.town?.called).length >= CALL_MAX) return;
  const man = men.filter((o) => o.roomId !== CHAIR && !o.town?.called && !o.target).sort((a, b) => z.roomDist(a.roomId, CHAIR) - z.roomDist(b.roomId, CHAIR))[0];
  if (!man || lamps.alone(z)) return;
  t.callAt = now + CALL_MS;
  t.hp = c.hp;
  const step = Math.max(Math.abs(square(z, man.roomId, "x") - square(z, CHAIR, "x")) + Math.abs(square(z, man.roomId, "y") - square(z, CHAIR, "y")), 1);
  man.town = { called: c.id, stepAt: now + step * STEP_MS };
  z.roomFeed(CHAIR, `"Tie them in," the Alderman calls out over the deck, not to you.`, undefined, false, "dmgin");
  shows(z, c, "call");
}
const square = (z: ZoneDO, room: string, k: "x" | "y"): number => z.world!.rooms.get(room)?.[k === "x" ? "map_x" : "map_y"] ?? 0;
/** A door-tier called to him: over the deck, and in under the net. */
function calledIn(z: ZoneDO, c: Creature, now: number): void {
  const t = c.town!, him = z.creatures.get(t.called!), s = inRoom(z, CHAIR, now)[0];
  if (c.target || !him || him.hp <= 0 || !him.target || !s) { t.called = undefined; return; }
  if (now < (t.stepAt ?? 0)) return;
  const from = c.roomId;
  c.town = { out: true, at: CHAIR };
  c.roomId = CHAIR;
  z.noteCreaturesChanged();
  z.roomFeed(from, `${cap(nameOf(z, c))} goes to the Alderman, ${tierSays(c, "and does not hurry", "his fingers working as he goes")}.`, undefined, false);
  z.refreshRoomCtx(from);
  turnOn(z, c, s, `${cap(nameOf(z, c))} lifts the edge of a net, comes in under it, and ties it down behind him. Then he comes for you.`, `${cap(nameOf(z, c))} comes in under a net and goes for ${s.name}.`);
}
function netsUp(z: ZoneDO, c: Creature, now: number): void {
  const alone = lamps.alone(z); // the church and the market lit: two of the four have nobody to splice them
  const t = mind(c), sides = [...new Set((z.world!.exits.get(CHAIR) ?? []).filter((e) => !e.key_item).map((e) => e.to_room))].slice(0, alone ? 2 : 4);
  t.nets = true;
  t.hp = c.hp;
  t.callAt = now + CALL_MS;
  for (const r of sides) shut(z, CHAIR, r, c.id, now, true);
  z.roomFeed(CHAIR, alone ? "The Alderman throws his weight on the cord at his feet, and two nets come up off the lead and go tight. The other two lie where they are. He looks at them, and hauls again, and looks round for somebody to tell."
    : "The Alderman throws his weight on the cord at his feet, and the four nets come up off the lead all at once, one on every side, and go tight. He is in here with you.", undefined, false, "seize big");
  for (const r of sides) z.roomFeed(r, `A net of knotted cord comes up off the lead across the way ${dirOf(z, r, CHAIR) ?? "in"}, and goes tight.`, undefined, false);
}
function netsDown(z: ZoneDO, c: Creature, line: string): void {
  const t = mind(c);
  t.nets = undefined; t.emptyAt = undefined; t.hp = undefined; t.callAt = undefined;
  const nets = ties(z).filter((x) => x.net);
  for (const n of nets) loose(z, n);
  if (nets.length) z.roomFeed(CHAIR, line, undefined, false);
}

// ---- what the rest of the game calls ----------------------------------------------------------------
/** At the lock-up's iron door. The key turns once and stays in the lock. */
export async function openLockUp(z: ZoneDO, s: Session, doorKey: string, now = Date.now()): Promise<boolean> {
  const key = s.items.find((c) => c.itemId === LOCK_UP_KEY);
  if (!key) { z.send(s, "The iron door is locked. There is a slot in it to look through, and under the slot a small keyhole, bright round the edge."); return false; }
  s.items.splice(s.items.indexOf(key), 1); // out of the hand before the await: one key is never turned twice
  z.openDoors.add(doorKey);
  keep(z, ties(z), { key: doorKey, at: now });
  z.noteExitsChanged();
  await removeItemRow(z.env.DB, key.rowId);
  z.send(s, "The little key goes in and turns as if it had been oiled this morning. The iron door swings, and the key stays in the lock.", "unlock");
  z.roomFeed(s.roomId, `${s.name} unlocks the iron door.`, s.pubkey, false);
  z.sendCtx(s);
  return true;
}
/** `unlock`, `unlock door`, `unlock north`, standing at that door. */
export async function unlocks(z: ZoneDO, s: Session, arg: string): Promise<boolean> {
  const e = s.roomId === GAOLER ? (z.world!.exits.get(GAOLER) ?? []).find((x) => x.key_item === LOCK_UP_KEY) : undefined;
  if (!e || !new RegExp(`^(|the (iron )?door|(iron )?door|(the )?lock-?up|${e.dir})$`, "i").test(arg.trim())) return false;
  const key = `${GAOLER}:${e.dir}`;
  if (z.openDoors.has(key)) z.send(s, "The iron door is open already, with the key in it.");
  else await openLockUp(z, s, key);
  return true;
}
/** The bellman, back on his round, locks it again. Whoever is in there still has the way back and the hatch. */
function lockTick(z: ZoneDO, now: number): void {
  const lock = lockOf(z);
  if (!lock || now - lock.at < LOCK_UP_MS || ![...z.creatures.values()].some((c) => c.templateId === BELLMAN && c.hp > 0 && !c.target)) return;
  z.openDoors.delete(lock.key);
  z.events.set("goodleave", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify({ ties: ties(z) }) });
  z.markSimDirty();
  z.noteExitsChanged();
  for (const r of [GAOLER, LOCK_UP]) {
    z.roomFeed(r, "Somebody pulls the iron door to, turns the key in it, tries the handle twice, and goes away.", undefined, false, "unlock");
    z.refreshRoomCtx(r);
  }
}
/** Every beat, for each of them. */
/** One of them outside the walls (some were let out before 2026-12-24): back where he belongs, once there is nobody by to see him go. */
function backIn(z: ZoneDO, c: Creature): void {
  const home = c.home && TOWN_ROOMS.has(c.home) && !lamps.closed(z, c.home) ? c.home : undefined;
  if (c.target || [...z.sessions.values()].some((s) => s.roomId === c.roomId || s.roomId === home)) return;
  const from = c.roomId;
  c.town = undefined;
  c.chase = undefined;
  if (home) c.roomId = home; else z.creatures.delete(c.id); // his part of it is held, and nobody is counted there
  z.noteCreaturesChanged();
  z.refreshRoomCtx(from);
}
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (c.hp <= 0 || c.stunned) return;
  if (lamps.comer(c)) return lamps.comes(z, c, now);
  if (!TOWN_ROOMS.has(c.roomId)) return backIn(z, c);
  if (SLEEPERS.has(c.templateId)) return lodgerTick(z, c, now);
  if (!folk(z, now).length && !c.town) return; // nobody in the town: they go about as they are
  if (TYERS.has(c.templateId)) return tierTick(z, c, now);
  if (c.templateId === BELLMAN) return bellTick(z, c, now);
  return aldermanTick(z, c, z.world!.mobTemplates.get(ALDERMAN)?.max_hp ?? 125, now);
}
/** Once a beat: the cord itself. */
export function beat(z: ZoneDO, now: number): void {
  if (st(z).cuts.size) cutsTick(z, now);
  if (st(z).pulls.size) pullsTick(z, now);
  lockTick(z, now);
  lamps.beat(z, now);
  for (const t of ties(z)) {
    closeWay(z, t.a, t.b); // a world read fresh from the database has every way open
    if (t.net ? ![...z.creatures.values()].some((c) => c.templateId === ALDERMAN && c.town?.nets) : now >= t.until) {
      loose(z, t, (d) => `The cord across the way ${d} goes slack, and slides off.`);
    }
  }
}
/** At load, before anybody walks: the ways as they were tied. */
export function restore(z: ZoneDO): void { if (z.world) for (const t of ties(z)) closeWay(z, t.a, t.b); lamps.restore(z); }

/** Somebody has walked out of `from`: whoever was lying there gets up and comes after. */
export function walked(z: ZoneDO, s: Session, from: string, now = Date.now()): void {
  const t = st(z);
  t.cuts.delete(s.pubkey);
  letGo(z, s.pubkey);
  t.looked.delete(s.pubkey);
  if (TOWN_ROOMS.has(s.roomId)) t.from.set(s.pubkey, from); else t.from.delete(s.pubkey);
  if (!TOWN_ROOMS.has(from) || !TOWN_ROOMS.has(s.roomId) || z.wearsTrait(s, SIG.unstalked)) return;
  if (awake(z)) return; // they are getting up of their own accord, and have not seen you
  let woke = false;
  for (const c of lodgersLying(z, from)) {
    if (!lies(c)) continue; // up already, with the landlord
    rise(z, c, now, s.pubkey);
    chase.lostYou(z, c, s, now);
    woke = true;
  }
  if (woke) z.roomSound(from, "Cloth drags on the ground {dir}, as if somebody had got up.");
}
/** One of them is dead. */
export function fell(z: ZoneDO, c: Creature): void {
  if (c.templateId === ALDERMAN) netsDown(z, c, "The cord runs out through the rings, and the nets come down on the lead.");
}
/** A new one, come to fill a place: a lodger is only found lying there. */
export function comesUnseen(c: Creature): boolean { return SLEEPERS.has(c.templateId); }
