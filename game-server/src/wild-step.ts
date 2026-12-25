// The few things forest.ts, stag.ts, huntsman.ts and downs.ts all need.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { PLACES_DEAD, STAG, type Wild } from "./places-life";
import { PIG, REIVER, SLOUGH } from "./works-life";
import { cap } from "./zone-util";
import { markArrived, releaseHold } from "./ai";
import { stepTo } from "./goodleave";
import { routeDist } from "./routes";

export const mind = (c: Creature): Wild => (c.wild ??= {});
export const nameOf = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name ?? "something";
export const Name = (z: ZoneDO, c: Creature): string => cap(nameOf(z, c));

/** The people a creature in this room could do something about. */
export function people(z: ZoneDO, room: string): Session[] {
  const out: Session[] = [];
  for (const s of z.sessions.values()) if (s.roomId === room && s.hp > 0 && z.reachable(s) && !z.outOfWorld(s)) out.push(s);
  return out;
}
/** Free to do as it likes: not fighting, held, dazed, asleep or in the air. */
export const free = (c: Creature): boolean =>
  c.hp > 0 && !c.target && !c.stunned && !c.heldBy && !c.holding && !c.asleep && c.aloft === undefined;

/** The ways out of a room anything may take: no locked door, no gate, no refuge. */
export function waysOut(z: ZoneDO, room: string): string[] {
  const w = z.world!;
  return (w.exits.get(room) ?? []).filter((e) => !e.key_item && !w.entryRooms.has(e.to_room) && !w.safeRooms.has(e.to_room)).map((e) => e.to_room);
}

/** Into that room now, whatever else is in it. It says nothing: whoever calls it says it. */
export function rush(z: ZoneDO, c: Creature, to: string, now: number): void {
  if (!z.world!.rooms.has(to) || c.roomId === to) return;
  releaseHold(z, c);
  const from = c.roomId;
  c.roomId = to;
  c.eatingUntil = undefined;
  c.asleep = false;
  c.sleepUntil = undefined;
  markArrived(c, now);
  z.noteCreaturesChanged(c, from);
  z.refreshRoomCtx(from);
  z.refreshRoomCtx(to);
}

// NORTHFOLD'S PIG RUN HAS NO WAY OUT BUT THE FARMHOUSE (2026-12-24), and nothing wild goes
// through a house now. A reiver gets over the hurdles from the drying racks, as he got over
// the wall; a pig goes under them.
const PEN = new Set(["the-pig-run", "the-north-sty"]), HURDLES = ["the-pig-run", "the-drying-racks"] as const;
function overHurdles(z: ZoneDO, c: Creature, to: string, now: number): void {
  const from = c.roomId, how = c.templateId === PIG ? "under the hurdles" : "over the hurdles";
  tellRoom(z, from, `${Name(z, c)} goes ${how}.`, "Hurdles creak, close by, and something goes past them.");
  rush(z, c, to, now);
  tellRoom(z, to, `${Name(z, c)} comes ${how}.`, "Hurdles creak, close by, and something comes past them.");
}

/** One room nearer, walking, with the words a walk has. A full room does not stop it. */
export async function stepNear(z: ZoneDO, c: Creature, to: string, now: number): Promise<void> {
  const from = c.roomId;
  if (PEN.has(from) !== PEN.has(to)) {
    const [near, far] = PEN.has(from) ? HURDLES : [HURDLES[1], HURDLES[0]];
    if (from === near) return overHurdles(z, c, far, now);
    to = near;
  }
  await stepTo(z, c, to, now);
  if (c.roomId !== from || from === to) return;
  // by ways this one may take: not over the lake, nor down a path that is under it (routes.ts)
  const d = routeDist(z, c, from, to), on = waysOut(z, from).find((r) => routeDist(z, c, r, to) < d);
  if (!on) return;
  z.roomFeed(from, `${Name(z, c)} goes on.`, undefined, false);
  rush(z, c, on, now);
  z.roomFeed(on, `${Name(z, c)} comes in.`, undefined, false);
}

/** It turns on this person. */
/** It comes at you. `dark` is what you get of that with no light: what can be heard or felt, and never what it looks like. */
export function turnOn(z: ZoneDO, c: Creature, s: Session, line: string, seen: string, dark = "Something turns, close by, and comes at you."): void {
  c.target = s.pubkey;
  if (!s.target) s.target = c.id;
  z.send(s, z.litFor(s) ? line : dark, "dmgin");
  z.roomFeed(c.roomId, (o) => z.litFor(o) ? seen : "Something goes for somebody, close by.", s.pubkey, false);
  z.refreshRoomCtx(c.roomId);
}

/** Not anywhere on the map till something here says so: under the water, on its pole, lying on its hill. */
export const OFF_MAP = Number.MAX_SAFE_INTEGER;
export function offMap(z: ZoneDO, c: Creature): void {
  if (c.aloft !== undefined) return;
  c.aloft = OFF_MAP;
  c.target = null;
  for (const s of z.sessions.values()) if (s.target === c.id) s.target = null;
  z.noteCreaturesChanged();
  z.refreshRoomCtx(c.roomId);
}
export function onMap(z: ZoneDO, c: Creature): void {
  c.aloft = undefined;
  c.asleep = false;
  z.noteCreaturesChanged();
  z.refreshRoomCtx(c.roomId);
}

/** Let go of whoever it has hold of. */
export function letGo(z: ZoneDO, c: Creature, line: string): void {
  for (const s of z.sessions.values()) {
    if (s.seizedBy !== c.id) continue;
    s.seizedBy = undefined;
    z.send(s, line);
  }
}
/** Somebody or something is fighting in this room. `but`: not counting this one. */
export function fightIn(z: ZoneDO, room: string, but?: Creature): boolean {
  return z.creaturesInRoom(room).some((c) => c !== but && (!!c.target || !!c.holding)) || people(z, room).some((s) => z.inCombat(s) && s.target !== but?.id);
}
/** Told to a room, in one set of words for whoever can see and another for whoever can only hear. */
export function tellRoom(z: ZoneDO, room: string, seen: string, dark: string, except?: string): void {
  z.roomFeed(room, (s) => z.litFor(s) ? seen : dark, except, false);
}

// WHO THERE IS OF A KIND. A line of beaters, a gang on a rope and a band of reivers each want
// to know every beat where the others are, and each used to go through every creature in the
// world to find out. One pass a second is kept for all of them, and gone over again as soon as
// the count of the living changes.
const KEPT = new Set([...PLACES_DEAD, PIG, REIVER, SLOUGH, STAG]);
const kept = new WeakMap<ZoneDO, { of: Map<string, Creature>; size: number; at: number; by: Map<string, Creature[]> }>();
export function kin(z: ZoneDO, ids: string | Iterable<string>): Creature[] {
  const now = Date.now();
  let k = kept.get(z);
  if (!k || k.of !== z.creatures || k.size !== z.creatures.size || now - k.at >= 1_000 || now < k.at) {
    const by = new Map<string, Creature[]>();
    for (const c of z.creatures.values()) if (KEPT.has(c.templateId)) { const l = by.get(c.templateId); if (l) l.push(c); else by.set(c.templateId, [c]); }
    kept.set(z, k = { of: z.creatures, size: z.creatures.size, at: now, by });
  }
  const out: Creature[] = [];
  for (const id of typeof ids === "string" ? [ids] : ids) for (const c of k.by.get(id) ?? []) if (c.hp > 0 && c.templateId === id && z.creatures.get(c.id) === c) out.push(c);
  return out;
}
