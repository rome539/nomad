// GODLEAVE WON BACK (2026-12-24; new-countries-plan.md). The town is in ten parts
// (goodleave-parts.ts), and each has one lamp.
//
//   winning   put down everybody in the part, light its lamp (a lit torch does it, or two of tallow or fat and two of linen),
//             and it is won there and then: nobody has to wait by it (2026-12-30). Whoever has
//             been put down in a part stays down half an hour, so that a big one can be cleared.
//   held      lit, its ways untied, nobody of the town in it, and its boxes stay empty. After
//             two days there are people from Unthank at work in it by day.
//   keeping   a full lamp burns three days, and anybody may fill it. Twice a day some of them
//             come for one held part that has an unheld one beside it, more of them the more is
//             held. Each that gets to the lamp burns six hours off it, and never the last two.
//   the tenth  is fought over, and is the winning of the town (goodleave-won.ts).
//   losing    the lamp goes out, and that night they walk back in and lie down.
//
// With all ten held there is nobody left to come from next door, and the ones who come get
// up from under the dust.
//
// WHO COMES are the ones missing from the held parts, over and above the count while they are
// about (`wild.squat`), and gone when they are done. There are never more in the town than there were.
//
// Time is the world's own, as everywhere in the north (country.ts): nothing here moves with
// nobody on. All of it is one saved row of the events ("lamps"); the names are country.ts's.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { Command } from "./parser";
import { cap, eclipsePhase, isDawn, isDusk, isNight, terrainOf } from "./zone-util";
import { chance, pick } from "./rng";
import { carriesLight } from "./light";
import { COMBAT_ROUND_MS, FAT_ITEM, LINEN_ID, TALLOW_ID } from "./zone-data";
import { ALDERMAN, CHAIR, DEAD, LODGERS, TIERS, TOWNSMEN } from "./goodleave-life";
import { LIT_AMBIENT, LAST_AMBIENT, LIT_TEXT, PART, PARTS, PART_OF, THROUGH_AMBIENT, WON_FROM, WON_TEXT, type Part } from "./goodleave-parts";
import { GOODLEAVE_DECK } from "./north-ground";
import { UNTHANK_ROOMS } from "./north-life";
import { mintCreature } from "./ai";
import * as chronicle from "./chronicle";
import * as country from "./country";
import { weatherSky } from "./events";
import * as goodleave from "./goodleave";
import * as finale from "./goodleave-won";
import * as settle from "./settle";
import * as town from "./town";

const MIN = 60_000, HOUR = 60 * MIN;
export const DOWN_MS = 30 * MIN;
export const BURNS_MS = 72 * HOUR, PAIRS = 2;      // a full lamp: so many of tallow or fat and as many of linen
const PAIR_MS = BURNS_MS / PAIRS;
export const COME_EVERY_MS = 12 * HOUR, WARNED_MS = 5 * MIN;
export const DOUSE_MS = 6 * HOUR, LEAST_MS = 2 * HOUR;
export const COME = [0, 2, 2, 3, 3, 5, 5, 6, 8, 8, 8]; // by how many parts are held
export const SETTLED_MS = 48 * HOUR;
const REACH_MS = 12_000, STEP_MS = 4_000, TRIES = 150; // hands on the lamp; a room nearer; and after so many he is let off the walking
const CORD_MS = 10 * COMBAT_ROUND_MS, NEAR_MS = 30_000, TURNS = 43; // the whole of it; this side of the doors, and its turns: the rest is what is tied beyond them
const GATE_IN = "the-town-gate", GATE_OUT = "the-gate-ramp";

interface Lamps extends finale.Finale {
  lit: Record<string, { until: number; since: number; at: number; by?: string[] }>; // `until`, `since`: the country's clock; `at`: the wall's; `by`: who lit it
  stand?: Record<string, unknown>; // lamps that were being waited by, from when that was wanted: won on the first beat
  down: Record<string, number>;   // a part where somebody has been put down: until when nobody gets up in it
  back: string[];                 // dark again, and its people not in yet
  next?: number; coming?: { p: string; n: number; at: number };
  lost?: number;
  cord?: { in?: true; out?: true }; // the great gate, cut open: both of them. One alone is from before it was one job (2026-12-30), and is made both
}
interface Mem { raw?: string; h: Lamps; cutting: Map<string, { since: number; from: string; told: number }> }
const mems = new WeakMap<ZoneDO, Mem>();
function mem(z: ZoneDO): Mem {
  const raw = z.events?.get("lamps")?.data;
  let m = mems.get(z);
  if (!m || m.raw !== raw) {
    let h: Lamps = { lit: {}, down: {}, back: [] };
    try { if (raw) h = { ...h, ...JSON.parse(raw) }; } catch { /* as if nobody had lit one */ }
    m = { raw, h, cutting: new Map() };
    mems.set(z, m);
  }
  return m;
}
export const state = (z: ZoneDO): Lamps => mem(z).h;
export function keep(z: ZoneDO, now = Date.now()): void {
  const m = mem(z);
  for (const [p, until] of Object.entries(m.h.down)) if (until <= ran(z)) delete m.h.down[p];
  m.raw = JSON.stringify(m.h);
  z.events.set("lamps", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: m.raw });
  z.markSimDirty();
}
const ran = (z: ZoneDO): number => z.country?.ran ?? 0;

// ---- what stands how --------------------------------------------------------------------
const heldPart = (z: ZoneDO, id: string): boolean => !!state(z).lit[id];
/** Is this room in a part of the town that somebody holds? */
export function held(z: ZoneDO, room: string): boolean { const p = PART_OF.get(room); return !!p && heldPart(z, p.id); }
/** Nobody of the town's comes into it of his own accord. */
export const closed = held;
/** Has any part of it a light in it that they keep out of? */
export const anyClosed = (z: ZoneDO): boolean => Object.keys(state(z).lit).length > 0;
export const count = (z: ZoneDO): number => Object.keys(state(z).lit).length;
/** All ten of them, and the last one fought for: the town is won... */
export const won = (z: ZoneDO): boolean => count(z) === PARTS.length && !state(z).last;
/** ...and it shows from outside, as soon as the lanterns have all come up. */
export const shines = (z: ZoneDO): boolean => won(z) && !state(z).dim;
/** ...by its windows, in the dark and in the snow. By plain day they are shut, in the pictures and in the words. */
const windowsLit = (z: ZoneDO, room: string, now: number): boolean => shines(z) && (isNight(now) || isDusk(now) || eclipsePhase(now) === "active" || weatherSky(z, room) === "snow");
/** What is seen of it from a room outside, light or no light: they are seen out of the dark. Not through fog, which has the
 *  whole hill. `told`: the room's own words have just said it. Empty: nothing. */
export function seenFrom(z: ZoneDO, room: string, told: boolean, now = Date.now()): string {
  if (!shines(z) || (told && WON_TEXT[room])) return "";
  const line = WON_FROM[terrainOf(room, "", "north")];
  return line && weatherSky(z, room) !== "fog" && windowsLit(z, room, now) ? line : "";
}
/** Held long enough that people have come up from Unthank to it. */
// The town collects before the lamp sweep on the same beat.
export function settled(z: ZoneDO): number {
  const now = ran(z);
  return Object.values(state(z).lit).filter(l => now < l.until && now - l.since >= SETTLED_MS).length;
}
/** Held, and its lanterns down to nothing while the last lamp is fought over. */
const dimmed = (z: ZoneDO, room: string): boolean => { const d = state(z).dim; return !!d && d.includes(PART_OF.get(room)?.id ?? ""); };
/** By lamplight. */
export const lit = (z: ZoneDO, room: string): boolean => held(z, room) && !dimmed(z, room);
/** What is lit and whether the great gate is open, as one number: when it moves, the pictures are sent again (ground-now.ts). */
export function turn(z: ZoneDO): number {
  const h = state(z);
  let n = gateOpen(z) ? 1 : 0;
  PARTS.forEach((p, i) => { if (h.lit[p.id] && !h.dim?.includes(p.id)) n += 2 << i; });
  return h.last ? n + (2 << PARTS.length) : n;
}
/** With both of these held the Alderman has nobody to call, and does not come back. */
export const alone = (z: ZoneDO): boolean => heldPart(z, "church") && heldPart(z, "market");
const theirs = (z: ZoneDO, id: string): boolean => { const h = state(z); return !!h.lit[id] || h.back.includes(id) || (h.down[id] ?? 0) > ran(z); };
/** The rooms where nobody of the town gets up just now. Null: anywhere, as it always was. */
export function barred(z: ZoneDO): ((room: string) => boolean) | null {
  const h = state(z);
  if (!Object.keys(h.lit).length && !h.back.length && !Object.keys(h.down).length) return null;
  const shut = new Set(PARTS.filter((p) => theirs(z, p.id)).map((p) => p.id)), chair = alone(z);
  return (room) => { const p = PART_OF.get(room); return !!p && (shut.has(p.id) || (chair && room === CHAIR)); };
}
/** How many of this line's places are in those rooms. */
export function fewer(z: ZoneDO, templateId: string, shut: (room: string) => boolean): number {
  if (!goodleave.isTownsman(templateId)) return 0;
  let n = 0;
  for (const s of z.world!.mobSpawns) if (s.template_id === templateId && shut(s.room_id)) n++;
  return n;
}
/** A box that was emptied after its part was lit stays empty for as long as it is. */
export function boxStaysEmpty(z: ZoneDO, room: string, back: number): boolean {
  const p = PART_OF.get(room), l = p && state(z).lit[p.id];
  return !!l && back > l.at;
}
/** ...so one that walks the town fills again in a part nobody holds, while there is one. Any other country's rooms come back as they went in. */
export function boxRooms(z: ZoneDO, rooms: string[]): string[] {
  const town = rooms.filter((r) => PART_OF.has(r)), open = town.filter((r) => !held(z, r));
  return open.length ? open : town.length ? town : rooms;
}
/** Emptied, and its new part lit before it filled: it must go somewhere else. */
export const boxShutIn = (z: ZoneDO, room: string, back: number): boolean => count(z) < PARTS.length && boxStaysEmpty(z, room, back);
/** One of those who come for a lamp: he has business of his own, past every rule of the others. */
export const comer = (c: Creature): boolean => !!c.town?.lamp;

export const comers = (z: ZoneDO, id: string): Creature[] => [...z.creatures.values()].filter((c) => c.town?.lamp === id && c.hp > 0);
const about = (z: ZoneDO, p: Part): Creature[] => p.rooms.flatMap((r) => z.creaturesInRoom(r)).filter((c) => c.hp > 0 && goodleave.isTownsman(c.templateId));
export const here = (z: ZoneDO, p: Part): Session[] => [...z.sessions.values()].filter((s) => s.hp > 0 && PART_OF.get(s.roomId) === p && z.reachable(s) && !z.outOfWorld(s));
export const hill = (z: ZoneDO, line: string): void => z.roomFeedBands(new Set(["goodleave"]), line, "evt");
export const redraw = (z: ZoneDO, p: Part): void => { for (const r of p.id === "gate" ? [...p.rooms, GATE_OUT] : p.rooms) z.refreshRoomCtx(r); }; // the great gate's cord is its business on both sides
const lampName = (z: ZoneDO, p: Part): string => (z.world!.rooms.get(p.lamp)?.name ?? "the lamp").replace(/^The /, "the ");
const NOW = (id: string): string => `lamp:${id}:now`, EVER = (id: string): string => `lamp:${id}`;

// ---- lighting it, and filling it ------------------------------------------------------------
const loose = (s: Session, id: string) => s.items.filter((c) => c.itemId === id && c.serial === null && !c.equipped);
/** What it burns: a cake of tallow, or a lump of fat off a boar or a seal, one for one (2026-12-27). The tallow
 *  goes first, for a lantern can use the fat. */
const fuel = (s: Session) => [...loose(s, TALLOW_ID), ...loose(s, FAT_ITEM)];
async function burns(z: ZoneDO, s: Session, pairs: number): Promise<void> {
  const gone = new Set([...fuel(s).slice(0, pairs), ...loose(s, LINEN_ID).slice(0, pairs)].map((c) => c.rowId));
  s.items = s.items.filter((c) => !gone.has(c.rowId)); // out of the hand before anything is waited on
  z.sendStatus(s);
  await settle.thefts(z, s.pubkey, [...gone]);
  z.sendCtx(s);
}
async function lights(z: ZoneDO, s: Session, p: Part, now: number): Promise<void> {
  const h = state(z);
  if (z.inCombat(s)) return z.send(s, "Not while something is trying to kill you.");
  if (h.lit[p.id]) return z.send(s, "It is lit.");
  // Another lamp may expire during the fight. Never replace the active wave.
  if (h.last) return z.send(s, "They are still fighting over the last lamp. Wait until the fighting is over.");
  if (about(z, p).length) return z.send(s, "You have the flint in your hand when a board speaks, not very far off, under a foot. You put the flint away. There is somebody about yet in this part of the town.");
  const flameIn = carriesLight(s); // a flame in the hand is all it wants, and nothing is used up (2026-12-30)
  if (!flameIn && (fuel(s).length < PAIRS || loose(s, LINEN_ID).length < PAIRS)) return z.send(s, "The old fat in it is as hard as a stone, and will not take from a spark. A lit torch would do it, or two cakes of tallow or two lumps of fat, and two handfuls of linen.");
  h.back = h.back.filter((x) => x !== p.id);
  if (!h.under || ran(z) >= h.under.until) country.forget(z, NOW(p.id)); // the last one, put out and lit again: whoever fought for it before still did
  country.hand(z, NOW(p.id), s);
  s.resting = false;
  z.send(s, `${flameIn ? `You hold your ${s.litSource ?? "torch"} to the wick until the old fat runs, and it takes.` : "You press the fat down into the lamp, and lay the linen in it, and it takes."} The light goes along the walls and finds corners. A long way off somebody who has been murmuring all this time leaves off.`, "gain");
  z.roomFeed(s.roomId, `${s.name} lights the lamp.`, s.pubkey, false);
  hill(z, `Somebody has lit a lamp in ${p.name}. All over the town the boards have gone quiet, listening to it.`);
  if (count(z) === PARTS.length - 1) finale.begins(z, p, now); else wins(z, p, now);
  if (!flameIn) await burns(z, s, PAIRS);
}
async function fills(z: ZoneDO, s: Session, p: Part, now: number): Promise<void> {
  const l = state(z).lit[p.id];
  if (!l) return lights(z, s, p, now);
  if (z.inCombat(s)) return z.send(s, "Not while something is trying to kill you.");
  const left = l.until - ran(z), room = Math.ceil((BURNS_MS - left) / PAIR_MS - 0.2), n = Math.min(room, fuel(s).length, loose(s, LINEN_ID).length);
  if (room <= 0) return z.send(s, "It is full, or as near as makes no matter.");
  if (!n) return z.send(s, "It would take tallow or fat, and linen for the wick, a handful to each lump. You have not got both.");
  l.until = Math.min(ran(z) + BURNS_MS, l.until + n * PAIR_MS);
  country.hand(z, EVER(p.id), s);
  keep(z, now);
  z.send(s, `You press ${n === 1 ? "a lump" : "two lumps"} of fat down into the lamp and trim the linen in after ${n === 1 ? "it" : "them"}. It dips, and comes up yellow, and a good deal taller.`, "gain");
  z.roomFeed(s.roomId, `${s.name} fills the lamp.`, s.pubkey, false);
  redraw(z, p);
  await burns(z, s, n);
}

// ---- winning it ---------------------------------------------------------------------------------
/** The lamp is lit. */
export function takes(z: ZoneDO, p: Part, now: number): void {
  const h = state(z);
  delete h.down[p.id];
  h.lit[p.id] = { until: ran(z) + BURNS_MS, since: ran(z), at: now };
  h.next ??= ran(z) + COME_EVERY_MS;
  leaveOff(z, p);
  goodleave.loosenIn(z, new Set(p.rooms));
}
export function wins(z: ZoneDO, p: Part, now: number): void {
  const h = state(z), at = here(z, p);
  takes(z, p, now);
  h.lit[p.id]!.by = (z.country.places[NOW(p.id)]?.hands ?? []).map(([k]) => k);
  for (const s of at) country.hand(z, NOW(p.id), s);
  const by = country.credit(z, NOW(p.id), EVER(p.id));
  keep(z, now);
  chronicle.placeUp(z, p.lamp, `${p.name} of Godleave, with a lamp lit in it`, by);
  const n = count(z), won = n === PARTS.length ? "Every lamp in Godleave is lit. The town is won." : `${cap(p.name)} ${p.id === "north" || p.id === "east" || p.id === "coopers" || p.id === "west" || p.id === "lofts" ? "are" : "is"} won. ${cap(turns(n))} of the ten lamps of Godleave ${n === 1 ? "is" : "are"} lit.`;
  for (const s of at) z.send(s, won, "gain big");
  for (const r of UNTHANK_ROOMS) z.roomFeed(r, "Somebody says there is a light up in Godleave. Somebody else says there is not, and goes to look, and does not come back in for a while.", undefined, false, "evt");
  redraw(z, p);
}
/** Those still on their way to it have no more business there. */
export function leaveOff(z: ZoneDO, p: Part): void {
  const up = comers(z, p.id);
  const go = up.filter((c) => !c.target);
  for (const c of up) if (c.target) c.town!.lamp = "done"; // he finishes what he has begun
  for (const c of go) away(z, c, `${cap(goodleave.nameOf(z, c))} looks about, and goes off the way they all go, without hurrying.`);
}
function away(z: ZoneDO, c: Creature, line: string): void {
  z.roomFeed(c.roomId, (s: Session) => z.litFor(s) ? line : "Bare feet go off, not hurrying.", undefined, false);
  for (const s of z.sessions.values()) { if (s.target === c.id) s.target = null; if (s.seizedBy === c.id) s.seizedBy = undefined; }
  z.creatures.delete(c.id);
  z.noteCreaturesChanged();
  z.markSimDirty();
  z.refreshRoomCtx(c.roomId);
}

// ---- those who come for it --------------------------------------------------------------------------
/** The rooms next to a part that nobody holds. */
function edge(z: ZoneDO, p: Part): string[] {
  const out = new Set<string>();
  for (const r of p.rooms) for (const e of z.world!.exits.get(r) ?? []) {
    const q = PART_OF.get(e.to_room);
    if (q && q !== p && !heldPart(z, q.id) && e.to_room !== CHAIR && !e.key_item) out.add(e.to_room);
  }
  return [...out];
}
/** ...and where they get up from when there is nobody next door: under the dust, as far from the lamp as it goes. */
function dust(z: ZoneDO, p: Part): string[] {
  const from = p.rooms.filter((r) => DEAD[r] && r !== p.lamp), all = from.length ? from : p.rooms.filter((r) => r !== p.lamp && r !== CHAIR);
  return all.sort((a, b) => z.roomDist(b, p.lamp) - z.roomDist(a, p.lamp)).slice(0, 3);
}
function send(z: ZoneDO, p: Part, n: number, now: number): void {
  const next = edge(z, p), from = next.length ? next : dust(z, p);
  for (let i = 0; i < n; i++) {
    const id = i % 3 === 2 ? TIERS[0]! : LODGERS[0]!, tmpl = z.world!.mobTemplates.get(id);
    if (!tmpl) return;
    const c = mintCreature(z, tmpl, p.lamp, now, from[i % from.length], true);
    c.templateId = id; // and nobody rarer
    c.hp = tmpl.max_hp;
    c.wild = { squat: true };
    c.town = { up: true, out: true, lamp: p.id, stepAt: now + STEP_MS * (i + 1) };
    z.creatures.set(c.id, c);
  }
  z.noteCreaturesChanged();
  z.markSimDirty();
  for (const r of new Set(from.slice(0, n))) {
    if (!next.length) z.roomFeed(r, (s: Session) => z.litFor(s) ? "One of those who have been lying under the dust gets up, and it comes off him in one piece, like a sheet." : "Something that has not moved for a very long time moves, close by you.", undefined, false, "dmgin");
    z.refreshRoomCtx(r);
    const up = next.length ? undefined : z.creaturesInRoom(r).find((c) => c.town?.lamp === p.id && c.templateId === LODGERS[0]);
    if (up) z.fxPose(r, up.templateId, "rise", up.id);
  }
  for (const r of p.rooms) z.roomFeed(r, "Bare feet are coming, more than one pair, in step.", undefined, false, "evt");
}
/** One of them, every beat. */
export async function comes(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!z.sessions.size) return; // nobody on: he stands where he is
  const t = c.town!, p = PART.get(t.lamp!);
  if (c.target) { t.douse = undefined; return; }
  if (c.chase) return;
  if (!p || !heldPart(z, p.id)) return away(z, c, `${cap(goodleave.nameOf(z, c))} looks about, and goes off the way they all go, without hurrying.`);
  if (c.roomId !== p.lamp) {
    t.douse = undefined;
    if (now < (t.stepAt ?? 0)) return;
    t.stepAt = now + STEP_MS;
    t.tries = (t.tries ?? 0) + 1;
    if (t.tries < TRIES) return goodleave.stepTo(z, c, p.lamp, now);
    const from = c.roomId;
    c.roomId = p.lamp;
    z.noteCreaturesChanged(c, from);
    z.refreshRoomCtx(from);
    z.refreshRoomCtx(p.lamp);
    return;
  }
  // at the lamp: one of them to everybody who is there, and the others see to it
  const busy = new Set(z.creaturesInRoom(c.roomId).map((o) => o.target).filter(Boolean));
  const last = state(z).last?.p === p.id, s = last ? finale.facing(z, c.roomId, here(z, p)) : here(z, p).find((x) => x.roomId === c.roomId && !busy.has(x.pubkey));
  if (s) return goodleave.turnOn(z, c, s, `${cap(goodleave.nameOf(z, c))} was going to the lamp. You are in front of it.`, `${cap(goodleave.nameOf(z, c))} was going to the lamp, and goes for ${s.name}.`);
  if (!t.douse) {
    t.douse = now + REACH_MS;
    z.roomFeed(c.roomId, `${cap(goodleave.nameOf(z, c))} gets both hands round the lamp.`, undefined, false, "dmgin");
    return;
  }
  if (now >= t.douse) { if (last) finale.goesOut(z, p, now); else douses(z, p, c, now); }
}
function douses(z: ZoneDO, p: Part, c: Creature, now: number): void {
  const l = state(z).lit[p.id];
  if (l) { const left = l.until - ran(z); l.until -= Math.max(0, Math.min(DOUSE_MS, left - LEAST_MS)); }
  away(z, c, `${cap(goodleave.nameOf(z, c))} tips the lamp until it runs over his hands, and puts it back, and wipes his hands down himself, and goes. The flame is a good deal lower.`);
  keep(z, now);
  redraw(z, p);
}
/** Twice a day, for one of the held parts: a warning, and then them. */
function push(z: ZoneDO, now: number): void {
  const h = state(z);
  if (h.last || h.dim) return; // they are all up already
  if (h.coming) {
    if (ran(z) < h.coming.at) return;
    const { p, n } = h.coming;
    h.coming = undefined;
    if (heldPart(z, p)) send(z, PART.get(p)!, n, now);
    return keep(z, now);
  }
  if (h.next === undefined || ran(z) < h.next) return;
  const mine = PARTS.filter((p) => heldPart(z, p.id));
  if (!mine.length) { h.next = undefined; return keep(z, now); }
  const open = mine.filter((p) => edge(z, p).length), p = pick(open.length ? open : mine);
  h.next = ran(z) + COME_EVERY_MS;
  h.coming = { p: p.id, n: COME[mine.length]!, at: ran(z) + WARNED_MS };
  keep(z, now);
  hill(z, open.length ? `Next to ${p.name} somebody is going along a row of doors, knocking on each. Behind them, one after another, feet are being put to the floor.` : `In ${p.name} the dust is moving, though there is no draught.`);
  z.roomFeedBands(new Set(["north"]), `Up on the hill, behind the wall of Godleave, somebody is knocking on doors. It sounds to be near ${p.name}.`, "evt");
}

// ---- losing it ------------------------------------------------------------------------------------------
function loses(z: ZoneDO, p: Part, now: number): void {
  const h = state(z);
  delete h.lit[p.id];
  if (h.last?.p === p.id) { h.last = undefined; h.dim = undefined; }
  if (h.dim) { h.dim = h.dim.filter((x) => x !== p.id); if (!h.dim.length) h.dim = undefined; }
  h.back.push(p.id);
  h.lost = ran(z);
  if (p.id === "gate" && h.cord) tiesGate(z);
  if (!Object.keys(h.lit).length) { h.next = undefined; h.coming = undefined; }
  leaveOff(z, p);
  keep(z, now);
  chronicle.placeDown(z, p.lamp, `${p.name} of Godleave, with the lamp burnt out`);
  for (const r of p.rooms) z.roomFeed(r, "The lamp burns blue, and goes to a red thread, and goes out.", undefined, false, "evt");
  hill(z, `The light has gone out in ${p.name}.`);
  redraw(z, p);
}
/** The first night after: they come back in and lie down, each where he always did. */
function comeHome(z: ZoneDO, p: Part, now: number): void {
  const h = state(z), mine = new Set(p.rooms), came = new Set<string>();
  h.back = h.back.filter((x) => x !== p.id);
  const homed = new Map<string, number>();
  for (const c of z.creatures.values()) if (!c.wild?.squat && c.home && goodleave.isTownsman(c.templateId)) homed.set(c.home, (homed.get(c.home) ?? 0) + 1);
  for (const s of z.world!.mobSpawns) {
    if (!mine.has(s.room_id) || s.template_id === ALDERMAN || !TOWNSMEN.includes(s.template_id)) continue;
    const n = homed.get(s.room_id) ?? 0;
    if (n > 0) { homed.set(s.room_id, n - 1); continue; }
    const tmpl = z.world!.mobTemplates.get(s.template_id);
    if (!tmpl) continue;
    const c = mintCreature(z, tmpl, s.room_id, now, s.room_id, true);
    z.creatures.set(c.id, c);
    came.add(s.room_id);
  }
  z.noteCreaturesChanged();
  keep(z, now);
  for (const r of came) z.roomFeed(r, "Somebody goes by you in bare feet, and lies down.", undefined, false);
  hill(z, `Bare feet are going home to ${p.name}. After a while there is not one of them to be heard.`);
  redraw(z, p);
}

// ---- the great gate ----------------------------------------------------------------------------------------
export const gateOpen = (z: ZoneDO): boolean => { const c = state(z).cord; return !!c?.in && !!c.out; };
const side = (room: string): "in" | "out" | undefined => room === GATE_IN ? "in" : room === GATE_OUT ? "out" : undefined;
/** The way through is not one the world was drawn with: it is there while the cord is cut. */
function hangGate(z: ZoneDO): void {
  const ways = z.world?.exits, open = gateOpen(z);
  if (!ways?.has(GATE_IN) || !ways.has(GATE_OUT)) return;
  let changed = false;
  for (const [from, dir, to] of [[GATE_IN, "west", GATE_OUT], [GATE_OUT, "east", GATE_IN]] as const) {
    const list = ways.get(from)!, there = list.some((e) => e.to_room === to);
    if (there === open) continue;
    ways.set(from, open ? [...list, { room_id: from, dir, to_room: to, key_item: null }] : list.filter((e) => e.to_room !== to));
    changed = true;
  }
  if (changed) { z.noteExitsChanged(); for (const r of [GATE_IN, GATE_OUT]) z.refreshRoomCtx(r); }
}
function tiesGate(z: ZoneDO): void {
  state(z).cord = undefined;
  hangGate(z);
  for (const r of [GATE_IN, GATE_OUT]) z.roomFeed(r, "The great doors come together, without a hand on them that you can see, and cord goes through the rings, and round.", undefined, false, "evt");
}
const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const turns = (n: number): string => n < 20 ? ONES[n]! : ["twenty", "thirty", "forty"][Math.floor(n / 10) - 2]! + (n % 10 ? "-" + ONES[n % 10] : "");
/** How many turns are off after so long at it, on the side he stands. */
const off = (ms: number): number => Math.min(TURNS, Math.floor(TURNS * ms / NEAR_MS));
function cutsGate(z: ZoneDO, s: Session, now: number): void {
  const k = side(s.roomId)!, h = state(z), m = mem(z);
  if (gateOpen(z)) return z.send(s, "There is nothing left of it here to cut.");
  if (z.inCombat(s)) return z.send(s, "Not while something is trying to kill you.");
  if (!z.equippedItem(s, "weapon")) return z.send(s, "You would want something in your hand for that. It is forty turns.");
  if (!heldPart(z, "gate")) return z.send(s, `You get through a turn of it, and another, and stop. ${k === "in" ? "Behind you, up the passage," : "Behind the doors, up the passage,"} the big lamp at the Inner Gate hangs on its chain, dark. As long as it does, whatever you cut they will only come and tie again.`);
  const at = m.cutting.get(s.pubkey);
  if (at) {
    const n = off(now - at.since), left = TURNS - n;
    return z.send(s, !n ? "You have only just started on it. The first turn is the tightest."
      : left ? `You are at it already. ${cap(turns(n))} ${n === 1 ? "turn is" : "turns are"} off, and there ${left === 1 ? "is one" : "are " + turns(left)} to go on this side.`
      : "You are at it already. This side is done, and you are working through the gap at what is tied beyond it.");
  }
  m.cutting.set(s.pubkey, { since: now, from: s.roomId, told: 0 });
  s.resting = false;
  z.send(s, "You set to at the cord, turn by turn, and count them as they drop.");
  z.roomFeed(s.roomId, `${s.name} sets to at the cord on the great doors.`, s.pubkey, false);
}
/** ONE CUT OPENS IT, FROM EITHER SIDE (2026-12-30): the doors give, and the cord beyond is cut through the gap. */
function gateBeat(z: ZoneDO, now: number): void {
  const m = mem(z);
  for (const [pk, c] of m.cutting) {
    const s = z.sessions.get(pk), ms = now - c.since;
    if (!s || s.hp <= 0 || s.roomId !== c.from || z.inCombat(s) || gateOpen(z) || !heldPart(z, "gate")) {
      m.cutting.delete(pk);
      if (s && s.hp > 0 && !gateOpen(z)) z.send(s, "You have left off the cord with it half cut through. It will want starting again.");
      continue;
    }
    if (ms < CORD_MS) {
      const step = Math.floor(ms / 10_000);
      if (step <= c.told) continue;
      c.told = step;
      if (ms >= NEAR_MS) {
        z.send(s, "Forty-three. That is the last of it on this side. The doors give a finger's width and stop. There is more tied beyond them, and you put your arm to the gap and start on that.");
        z.roomFeed(s.roomId, `The great doors give a finger's width. ${s.name} starts on the cord beyond them, through the gap.`, s.pubkey, false);
      } else z.send(s, `${cap(turns(off(ms)))}. ${step === 1 ? "The cord is as hard as wood, and it drops in short lengths round your feet." : "It comes easier now, and there is a heap of it to stand clear of."}`);
      continue;
    }
    m.cutting.delete(pk);
    z.roomFeed(s.roomId, `${s.name} cuts the last of the cord, and the great doors go.`, s.pubkey, false);
    country.hand(z, "leave-gate", s);
    z.send(s, "The last of it drops. You put your shoulder to the door, and it goes, and goes on going, and air comes down the passage and gets in under the sheets on the handcarts.", "gain big");
    opensGate(z, s.name, now);
  }
}
function opensGate(z: ZoneDO, by: string, now: number): void {
  state(z).cord = { in: true, out: true };
  keep(z, now);
  hangGate(z);
  chronicle.placeUp(z, GATE_IN, "the great gate of Godleave, open", by);
  hill(z, "A long way off, at the end of the High Street, something very heavy is moving that has not moved for a long time. Then there is air.");
  z.roomFeedBands(new Set(["north"]), "The great gate of Godleave is open. You can see it from the road: there is a hole in the hill, with a street in it.", "evt");
}

// ---- every beat ----------------------------------------------------------------------------------------------
export function beat(z: ZoneDO, now: number): void {
  if (!z.world?.rooms?.has(CHAIR)) return;
  const m = mem(z), h = m.h;
  hangGate(z);
  if (!z.sessions.size) return;
  if (Object.values(h.down).some((until) => until <= ran(z))) keep(z, now); // which lets go of it: `barred` is asked on every beat
  if (h.stand) { const ids = Object.keys(h.stand); delete h.stand; for (const id of ids) if (!h.lit[id] && PART.has(id)) wins(z, PART.get(id)!, now); }
  if (h.cord && !gateOpen(z)) opensGate(z, "", now); // one side of it, cut when it wanted both
  if (m.cutting.size) gateBeat(z, now);
  for (const [id, l] of Object.entries(h.lit)) if (ran(z) >= l.until) loses(z, PART.get(id)!, now);
  if (h.back.length && isNight(now)) for (const id of [...h.back]) comeHome(z, PART.get(id)!, now);
  push(z, now);
  finale.beat(z, now);
}
/** At load, before anybody walks. */
export const restore = (z: ZoneDO): void => { if (z.world) hangGate(z); };

/** One of the town's is dead: nobody gets up in his place there for half an hour. */
export function fell(z: ZoneDO, c: Creature): void {
  if (!goodleave.isTownsman(c.templateId)) return;
  finale.fell(z, c);
  const p = PART_OF.get(comer(c) ? c.roomId : c.home ?? c.roomId), h = state(z);
  if (!p) return;
  if (comer(c) || h.lit[p.id]) return;
  h.down[p.id] = ran(z) + DOWN_MS;
  keep(z);
}

// ---- what there is to see ------------------------------------------------------------------------------------------
const HOW = ["It has burnt very low, and the light goes in and out with it.", "It has burnt a good way down.", "It is burning well."];
/** What the flame says of itself. */
const flame = (z: ZoneDO, id: string): string => HOW[low(z, id)]!;
const low = (z: ZoneDO, id: string): number => { const l = state(z).lit[id]; return !l ? 2 : l.until - ran(z) < 12 * HOUR ? 0 : l.until - ran(z) < 40 * HOUR ? 1 : 2; };
const OPEN = new Set(GOODLEAVE_DECK);
/** The lanterns in each picture of the town by its own lamps, in words (2026-12-28). */
const LANTERNS: Record<string, string> = {
  "goodleave-gate": "The lanterns along both walls are lit", "goodleave-street": "The lanterns on the house fronts are lit", "goodleave-house": "The lantern that hangs from the beam is lit",
  "goodleave-market": "The lanterns on the posts are lit", "goodleave-church": "The lantern that hangs from the roof is lit", "goodleave-bell": "The lantern on the bell's frame is lit",
  "goodleave-loft": "The lanterns on the posts are lit", "goodleave-lock-up": "The lanterns on the two side walls are lit",
  "goodleave-deck": "The lanterns on the chimneys and along the rail are lit", "goodleave-chair": "The seven lanterns at the feet of the posts are lit",
};
const ONE_LAMP = new Set(["the-nave", "the-lamp-brackets"]); // where the big lamp is itself the one in the picture
/** Is it dark enough up on the roof for the picture to have them lit? */
const lanternHour = (now: number): boolean => isNight(now) || isDusk(now) || isDawn(now) || eclipsePhase() === "active";
const byDay = (now: number): boolean => !isNight(now) && !isDusk(now);
const working = (z: ZoneDO, p: Part, now: number): boolean => { const l = state(z).lit[p.id]; return !!l && (ran(z) - l.since >= SETTLED_MS || finale.atWork(z, p)) && byDay(now) && town.stepOf(z) > town.SHUT && !comers(z, p.id).length && !about(z, p).length; };
/** Is one of Unthank's people at the work told of in this room, just now? */
export function workAt(z: ZoneDO, room: string, now = Date.now()): boolean { const p = PART_OF.get(room); return !!p && p.work.some(([r]) => r === room) && working(z, p, now); }
export function lookLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  const p = PART_OF.get(room), out: string[] = [];
  if (!p) return out;
  const on = lit(z, room);
  if (room === p.lamp) out.push(on ? `A big lamp ${p.hangs} is lit. ${flame(z, p.id)}` : dimmed(z, room) ? `There is a big lamp ${p.hangs}. It is down to a blue bead, and gives no light at all.` : `There is a big lamp ${p.hangs}, and it is out.`);
  if (on && !ONE_LAMP.has(room) && (!OPEN.has(room) || lanternHour(now))) out.push(`${LANTERNS[terrainOf(room, "", "goodleave")]}, from ${room === p.lamp ? "the big one" : `the lamp at ${lampName(z, p)}`}.`);
  if (room === "the-charter-stone" && PARTS.some((q) => country.hands(z, EVER(q.id)).length)) out.push("Under the last line of the charter there are names, new ones, cut with a knife.");
  const at = p.work.find(([r]) => r === room);
  if (at && working(z, p, now)) out.push(at[1]);
  return out;
}
/** A close look at a lamp, the names or the cord. Null: the room's own look answers. */
export function look(z: ZoneDO, room: string, arg: string): string | null {
  const a = arg.trim().toLowerCase().replace(/^(the|a|an) /, "").replace(/^big /, ""), p = PART_OF.get(room);
  if (p?.lamp === room && /^(lamps?|light|wick)$/.test(a)) {
    if (dimmed(z, room)) return "There is oil and wick enough in it. It has gone down to a blue bead all the same, and no light comes off it.";
    if (!lit(z, room)) return "It holds as much as a bucket. There is old fat set hard in the bottom of it, and a stub of wick standing in the fat. A lit torch held to it would do it. So would two cakes of tallow, or two lumps of fat off anything that carries it, with two handfuls of linen.";
    const l = state(z).lit[p.id];
    return `It is lit. ${flame(z, p.id)}${l && l.until - ran(z) < BURNS_MS - PAIR_MS / 2 ? " There is room in it for more tallow or fat, and the wick wants linen." : ""}`;
  }
  if (room === "the-charter-stone" && /^(names?|new names?|knife)$/.test(a)) {
    const by = PARTS.map((q): [Part, string] => [q, country.roll(z, EVER(q.id))]).filter(([, r]) => r);
    if (by.length) return "AND NONE GO OUT, it says, in gold, and under that, not in gold, somebody has gone on: " + by.map(([q, r]) => `${q.name}, by ${r}`).join("; ") + ".";
  }
  if (room === "the-shut-windows" && windowsLit(z, room, Date.now()) && /^(windows?|shutters?)$/.test(a)) return "The shutters are folded back flat against the boards. One of them had a thread shut in it, white, a yard long. The thread has come down, and lies in the grass.";
  const k = side(room);
  if (k && gateOpen(z) && /^(ropes?|cords?|turns?|knots?|bar|rings?|doors?|tar)$/.test(a)) return `The cord lies where it dropped, in a heap as high as a knee, and people have walked a way through the middle of it.${country.hands(z, "leave-gate").length ? ` On the edge of one door, at the height of a hand, is cut: ${country.roll(z, "leave-gate")}.` : ""}`;
  return null;
}
const GATE_TEXT: Record<string, string> = { // open
  [GATE_IN]: "The inside of the great gate. Both leaves stand back against the walls, and there is a drift of cut cord on either side of the way. West there is a slope, and a road at the bottom of it. A stair comes down beside them from the room over the gate. South the passage goes in under the town, and the sheets on the handcarts lift a little and settle.",
  [GATE_OUT]: "The ramp comes up to the town gate of Godleave and goes in. The great doors stand open, with cut rope lying to each side of them, and east of them there is a street with a roof on it. Beside them a little postern has rotted off its hinges, and a broken stair goes up inside the wall.",
};
/** The room's own words, where they are not so any more. */
export function roomText(z: ZoneDO, room: string, text: string, now = Date.now()): string {
  if (side(room) && gateOpen(z)) return GATE_TEXT[room]!;
  const w = WON_TEXT[room];
  if (w) return windowsLit(z, room, now) ? text.replace(w[0], w[1]) : text;
  const l = LIT_TEXT[room];
  return l && lit(z, room) ? text.replace(l[0], l[1]) : text;
}
/** What is heard in a held part. Null: it is not one. */
export function ambient(z: ZoneDO, room: string, now = Date.now()): string | null {
  const p = PART_OF.get(room);
  if (!p || !heldPart(z, p.id)) return null;
  if (state(z).last) return pick(LAST_AMBIENT);
  return p.id === "gate" && gateOpen(z) && byDay(now) && chance(0.5) ? pick(THROUGH_AMBIENT) : pick(LIT_AMBIENT);
}
/** At Unthank's bars, the night after a light goes out up there. Said to be heard: whoever it is keeps out of the light. */
export const barLine = (z: ZoneDO, room: string, now = Date.now()): string | null => {
  const at = state(z).lost;
  return (room === "the-west-bar" || room === "the-east-bar") && at !== undefined && ran(z) - at < 24 * HOUR && isNight(now)
    ? "Somebody is standing on the far side of the bar. You can hear cord going through a hand, over and over." : null;
};
const lately = (z: ZoneDO): boolean => { const at = state(z).lost; return at !== undefined && ran(z) - at < 24 * HOUR; };
const failing = (z: ZoneDO): Part | undefined => PARTS.find((p) => heldPart(z, p.id) && low(z, p.id) === 0);
/** One has just gone out up there, or is about to. */
export const pressing = (z: ZoneDO): boolean => lately(z) || !!failing(z);
export function reeveSays(z: ZoneDO): string | null {
  const n = count(z), near = failing(z);
  if (lately(z)) return "\"There was somebody at the bar last night,\" says the reeve. \"Standing. He had a rope. He went away when it got light. They've let a lamp go out up there, haven't they?\"";
  if (near) return `"You can hardly see ${near.name} from here now," the reeve says. "The light, I mean. It was yellow on Tuesday."`;
  if (won(z)) return "\"My mother used to draw us a town with all its windows lit,\" says the reeve. \"We thought she'd made it up. I can see it from my desk.\"";
  if (gateOpen(z)) return "\"There's people walking through Godleave,\" says the reeve. \"In at one side and out at the other. I went up and did it myself. I didn't stop, mind.\"";
  return n ? `"${n === 1 ? "There's a light in Godleave" : "There's lights in Godleave"}," says the reeve. "We don't go up there. Nobody goes up there. Some of them have gone up there."` : null;
}
export function chips(z: ZoneDO, s: Session): string[] {
  const p = PART_OF.get(s.roomId), k = side(s.roomId);
  if ((!k && p?.lamp !== s.roomId) || z.inCombat(s)) return [];
  const h = state(z);
  if (k && !gateOpen(z) && heldPart(z, "gate") && z.equippedItem(s, "weapon")) return ["cut the cord"]; // only when it can be (2026-12-28)
  if (p?.lamp !== s.roomId) return [];
  const l = h.lit[p.id];
  if (!l && carriesLight(s)) return ["light the lamp"];
  // Suggestions only count available pairs. Consumption still uses fuel()
  // so tallow goes first and the selected inventory rows stay unchanged.
  let fuels = 0, linen = 0;
  for (const c of s.items) {
    if (c.serial !== null || c.equipped) continue;
    if (c.itemId === TALLOW_ID || c.itemId === FAT_ITEM) fuels++;
    else if (c.itemId === LINEN_ID) linen++;
    if (fuels >= PAIRS && linen >= PAIRS) break;
  }
  const pairs = Math.min(fuels, linen);
  if (!pairs) return [];
  return !l ? pairs >= PAIRS ? ["light the lamp"] : [] : // a dry one wants the whole of it, one that is lit takes what there is
     BURNS_MS - (l.until - ran(z)) >= PAIR_MS / 2 ? ["fill the lamp"] : [];
}
/** What was typed, if it is about a lamp or the great gate. */
export async function does(z: ZoneDO, s: Session, cmd: Command, now = Date.now()): Promise<boolean> {
  if (cmd.verb !== "light" && cmd.verb !== "fill" && cmd.verb !== "unlock" && cmd.verb !== "salvage") return false;
  const a = cmd.arg.trim().toLowerCase().replace(/^(up |the |a |big )+/, "").replace(/ (with|using|from) .*$/, "");
  if (cmd.verb === "unlock" || cmd.verb === "salvage") {
    if (!side(s.roomId) || !/^(ropes?|cords?|knots?|turns?|gate|great gate|great doors?|doors?)$/.test(a) || !z.world?.rooms.has(GATE_IN)) return false;
    cutsGate(z, s, now);
    return true;
  }
  const p = PART_OF.get(s.roomId);
  if (p?.lamp !== s.roomId || a !== "lamp") return false;
  await (cmd.verb === "light" ? lights : fills)(z, s, p, now);
  return true;
}
