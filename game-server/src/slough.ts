// THE SLOUGHS HUNT (2026-12-25). They lay in one place for ever and ate nothing but whoever
// stood still. A toad that size lives on what comes by: a duck, a vole, a rat, an otter, a
// heron. It takes one from the mud, whole, and lies on it for most of a day. When it is empty
// and nothing has come, it hauls itself out in the dark, drags itself along the shore, and
// lies down where there is more to eat. lake.ts has the rest of it: the tongue, and you.
//
// In the mud it is off the map (wild-step.offMap), and the world's own hunger, starving and
// healing all pass such a creature by, so its hunger is counted here.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import * as beasts from "./beasts";
import { chance, pick } from "./rng";
import { creatureMoves, hungerRate, preyFalls } from "./ai";
import { HUNGER_FLOOR, HUNGER_MAX } from "./zone-data";
import { isNight } from "./zone-util";
import { markHunger } from "./hungerlog";
import { starves } from "./starve";
import { iced } from "./lake-ice";
import { drowned, goUp } from "./lake";
import { MOSS } from "./north-far";
import { DUCK, HOUSES, LAKE_COUNTRY, LAKE_ROOMS, MUD, SLOUGH, SLOUGH_EATS } from "./works-life";
import { free, kin, mind, nameOf, offMap, onMap, people, stepNear, tellRoom, waysOut } from "./wild-step";

/** Emptier than this and it will take what comes. A meal leaves it at HUNGER_FLOOR: about thirteen hours. */
export const EMPTY = 0;
export const GULP_ODDS = 0.04;              // a beat, with something in reach: under a minute, mostly
export const LIES_MS = 60 * 60_000;         // it gives a place this long
export const DRAG_MS = 20_000;              // from one room of the shore to the next
export const GULP_MS = 12_000;              // up to its elbows, swallowing
const GAP_MS = 60_000;                      // longer between two beats than this, and the server was off

/** The lake's own mud is under the ice when the lake is. The moss does not freeze: it is never still enough. */
export const shut = (z: ZoneDO, room: string): boolean => !MOSS.has(room) && iced(z);
/** All the ground one of them goes about on: the lake's country, or the moss. */
const country = (room: string): Set<string> => MOSS.has(room) ? MOSS : LAKE_COUNTRY;

/** Fed. Whole, so it is as full as it can be. */
export function fed(c: Creature): void { c.hunger = HUNGER_FLOOR; c.fullSince = undefined; }

/** What it has got hungrier by, lying there. Not while the server was off, and not under the ice.
 *  True when it has starved. */
export function hungers(z: ZoneDO, c: Creature, from: number | undefined, now: number): boolean {
  if (from === undefined || now <= from || now - from > GAP_MS || shut(z, c.roomId)) return false;
  const before = c.hunger, added = hungerRate(z, c, true, from, now) * (now - from) / 60_000;
  c.hunger = Math.min(HUNGER_MAX, before + added);
  markHunger(c, before, added, from, now);
  if (c.fullSince === undefined || people(z, c.roomId).length) return false;
  const tmpl = z.world!.mobTemplates.get(c.templateId), at = c.aloft;
  if (!tmpl) return false;
  c.aloft = undefined; // starve.ts leaves alone what is off the map
  if (starves(z, c, tmpl, now)) return true;
  c.aloft = at;
  return false;
}

const eats = (z: ZoneDO, c: Creature): boolean => SLOUGH_EATS.has(z.variantBase?.get(c.templateId) ?? c.templateId);
/** Something it could swallow, that nobody is fighting and nothing else has hold of. */
function inReach(z: ZoneDO, c: Creature): Creature | undefined {
  return z.creaturesInRoom(c.roomId).find((p) => p !== c && p.hp > 0 && !p.target && !p.heldBy && eats(z, p)
    && !z.world!.mobTemplates.get(p.templateId)?.is_boss && ![...z.sessions.values()].some((s) => s.target === p.id));
}

/** Everything small in the room goes, when the mud opens. */
export async function scatter(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!MOSS.has(c.roomId)) goUp(z, c.roomId, now);
  for (const p of [...z.creaturesInRoom(c.roomId)]) if (p !== c && p.templateId !== DUCK && eats(z, p) && free(p)) await creatureMoves(z, p, now, "flee", false);
}

/** From the mud: the tongue, and one of them is gone. */
export async function gulps(z: ZoneDO, c: Creature, now: number): Promise<boolean> {
  if (c.hunger < EMPTY) return false;
  const p = inReach(z, c);
  if (!p || !chance(GULP_ODDS)) return false;
  const what = nameOf(z, p), pt = z.world!.mobTemplates.get(p.templateId);
  if (!pt) return false;
  onMap(z, c);
  c.wild = { up: true, has: true, until: now + GULP_MS };
  tellRoom(z, c.roomId, `The mud opens like a trap door, and a tongue comes out of it as thick as your leg, and goes round ${what}. Then there is no ${what.replace(/^(an?|the) /, "")}, and the slough is up to its elbows in the mud, with its mouth shut, swallowing.`,
    "Something wet goes by you, very quick, and there is one small noise, and then a long swallow.");
  z.roomSound(c.roomId, "Something splashes {dir}, and stops in the middle of it.");
  z.fxPose(c.roomId, c.templateId, "attack", c.id);
  preyFalls(z, p, pt, SLOUGH, now, false, true);
  fed(c);
  await scatter(z, c, now);
  return true;
}

/** Every room of the shore it can drag itself to from here, and the first step of the way there: by
 *  land, round the houses, and never off the lake's own ground. */
function shore(z: ZoneDO, from: string): Map<string, string> {
  const first = new Map<string, string>([[from, from]]), q = [from];
  for (const r of q) for (const to of waysOut(z, r)) {
    if (first.has(to) || !country(from).has(to) || LAKE_ROOMS.has(to) || HOUSES.has(to) || drowned(z, to)) continue;
    first.set(to, r === from ? to : first.get(r)!);
    q.push(to);
  }
  return first;
}
/** The soft ground with the most to eat in it and next to it, and no other slough. */
export function bestMud(z: ZoneDO, c: Creature): string | undefined {
  const ways = shore(z, c.roomId), others = kin(z, SLOUGH).filter((o) => o !== c);
  const food = new Map<string, number>();
  for (const p of z.creatures.values()) if (p.hp > 0 && country(c.roomId).has(p.roomId) && eats(z, p)) food.set(p.roomId, (food.get(p.roomId) ?? 0) + 1);
  let most = -1, best: string[] = [];
  for (const r of MUD) {
    if (r === c.roomId || !ways.has(r) || others.some((o) => o.roomId === r || o.wild?.to === r)) continue;
    let n = 2 * (food.get(r) ?? 0);
    for (const e of z.world!.exits.get(r) ?? []) n += food.get(e.to_room) ?? 0;
    if (n > most) { most = n; best = [r]; } else if (n === most) best.push(r);
  }
  return best.length ? pick(best) : undefined;
}

/** Empty, and dark, and nothing has come: out it gets. Never from under somebody's feet. */
export async function leaves(z: ZoneDO, c: Creature, now: number): Promise<boolean> {
  const m = mind(c);
  m.lain ??= now;
  if (c.hunger < EMPTY || !isNight(now) || now - m.lain < LIES_MS || inReach(z, c) || people(z, c.roomId).length) return false;
  const to = bestMud(z, c);
  if (!to) { m.lain = now; return false; }
  onMap(z, c);
  c.wild = { up: true, to, stepAt: now + DRAG_MS };
  tellRoom(z, c.roomId, "The mud heaves, and goes on heaving, and the slough hauls itself out of it on its belly, a piece at a time.", "Mud lets go of something, close by, slowly, and a great deal of it.");
  z.roomSound(c.roomId, "Mud lets go of something {dir}, slowly, and a great deal of it.");
  await scatter(z, c, now);
  return true;
}
/** On its way along the shore. True while it has not got there. */
export async function drags(z: ZoneDO, c: Creature, now: number): Promise<boolean> {
  const m = mind(c);
  if (!m.to && MUD.has(c.roomId)) return false;
  if (now < (m.stepAt ?? 0) || c.stunned) return true;
  m.stepAt = now + DRAG_MS;
  c.target = null; // whoever it was is not here (lake.ts asks first)
  let next = m.to ? shore(z, c.roomId).get(m.to) : undefined;
  if (!next) { m.to = bestMud(z, c); next = m.to ? shore(z, c.roomId).get(m.to) : undefined; } // the way has gone under water
  if (!next || !m.to) return !MUD.has(c.roomId);
  if (next !== c.roomId) await stepNear(z, c, next, now);
  if (c.roomId !== m.to) return true;
  m.to = undefined;
  m.until = now + GULP_MS; // there; and down it goes in a little
  return false;
}
/** Down in the mud again. */
export function settles(z: ZoneDO, c: Creature, now: number, stillMs: number): void {
  c.wild = { stepAt: now + stillMs, lain: now };
  offMap(z, c);
}
