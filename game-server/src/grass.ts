// GRASS IS EATEN DOWN (rome, 2026-11-07). On the mountain a grazing room holds
// GRASS_BITES mouthfuls; a meal there takes one, and they grow back one every
// GRASS_REGROW_MS. A room grazed bare feeds nothing until it grows, so a herd
// that stays put goes hungry and moves on: the hungry step looks for grass next
// door, the daily round for the nearest grass, and a herd hungry long enough
// draws a new home (groups.ts).
// ...AND EVERYWHERE (rome, 2026-11-28: it is part of the living regions, and the
// rest of the map never ran dry). Every room a grazer feeds in is eaten down the
// same way: the wood, the road, Assart End and the Crossing's shore, and the
// cave's grazers on their own ground. The words fit the ground: grass, the
// saltings, or the cave floor picked over.
//
// Kept in memory: a restart grows every room back, which two hours would do anyway.

import { NORTH_GROUND } from "./north-ground";
import { LAKE_ROOMS } from "./works-life";
import type { ZoneDO } from "./zone";
import { FORAGE_ROOMS, GRASS_BITES, GRASS_REGROW_MS, OWN_FORAGE_ROOMS, OUTDOOR_ROOMS, THIEVES, VERMIN } from "./zone-data";

type Patch = { left: number; at: number };
// ROOTED GROUND (rome, 2026-11-28): where boars have turned the earth over the grass
// comes back twice as fast, until ROOTED_MS after the last rooting.
export const ROOTED_MS = 6 * 3_600_000;
const rootedAt = new WeakMap<ZoneDO, Map<string, number>>();
function rooted(z: ZoneDO): Map<string, number> {
  let m = rootedAt.get(z);
  if (!m) rootedAt.set(z, (m = new Map()));
  return m;
}
/** A boar has turned this room's earth over just now. */
export function root(z: ZoneDO, roomId: string, now: number): void { rooted(z).set(roomId, now); }
/** Whether this room's earth is turned over now. */
export function isRooted(z: ZoneDO, roomId: string, now: number): boolean {
  const at = rooted(z).get(roomId);
  if (at === undefined) return false;
  if (now - at < ROOTED_MS) return true;
  rooted(z).delete(roomId);
  return false;
}
function regrowMs(z: ZoneDO, roomId: string, now: number): number {
  return isRooted(z, roomId, now) ? GRASS_REGROW_MS / 2 : GRASS_REGROW_MS;
}
const patches = new WeakMap<ZoneDO, Map<string, Patch>>();
function of(z: ZoneDO): Map<string, Patch> {
  let m = patches.get(z);
  if (!m) patches.set(z, (m = new Map()));
  return m;
}

/** Whether this animal's meal in this room comes out of the grass: everywhere now. */
export function counts(z: ZoneDO, templateId: string, roomId: string): boolean {
  void z; void roomId;
  return !VERMIN.has(templateId) && !THIEVES.has(templateId); // muck and scraps, not grass
}

/** Mouthfuls left in this room now, grown back since it was last eaten. */
export function left(z: ZoneDO, roomId: string, now: number): number {
  const m = of(z), p = m.get(roomId);
  if (!p) return GRASS_BITES;
  const step = regrowMs(z, roomId, now);
  const grown = now > p.at ? Math.floor((now - p.at) / step) : 0;
  if (grown <= 0) return p.left;
  p.left = Math.min(GRASS_BITES, p.left + grown);
  p.at += grown * step;
  if (p.left >= GRASS_BITES) { m.delete(roomId); return GRASS_BITES; }
  return p.left;
}

/** Whether this animal can graze this room now (anything off the mountain always can). */
export function has(z: ZoneDO, templateId: string, roomId: string, now: number): boolean {
  return !counts(z, templateId, roomId) || left(z, roomId, now) > 0;
}

/** Every room's grass back at once (the harvest moon, events.tickMoon). */
export function regrowAll(z: ZoneDO): void {
  of(z).clear();
}

/** A meal taken here: one mouthful less. */
export function crop(z: ZoneDO, templateId: string, roomId: string, now: number): void {
  if (!counts(z, templateId, roomId)) return;
  const n = left(z, roomId, now), m = of(z), p = m.get(roomId);
  if (p) p.left = Math.max(0, n - 1);
  else m.set(roomId, { left: n - 1, at: now });
}

// THE GRASS CAN BE LOOKED AT (rome, 2026-11-08: no way to tell whether the
// grazers had eaten a room down). `look grass` in a grazing room says how much
// is left; a room eaten bare says so under its words; the keeper's key gets the
// count and the clock.

/** What a room's grazing is, to be spoken of: grass, the shore's saltings, the cave's floor, or none. */
export type Ground = "grass" | "shore" | "cave" | null;
export function groundOf(z: ZoneDO, roomId: string): Ground {
  if (z.world?.entryRooms.has(roomId)) return null;
  const own = [...OWN_FORAGE_ROOMS.values()].some((set) => set.has(roomId));
  const region = z.regionOf(roomId);
  if (region === "cave") return own ? "cave" : null;
  if (region === "north" && (LAKE_ROOMS.has(roomId) || !FORAGE_ROOMS.has(roomId))) return null; // weed under water; a trough, or a mine's flies
  if (!OUTDOOR_ROOMS.has(roomId) || !(FORAGE_ROOMS.has(roomId) || own)) return null;
  return region === "crossing" || (region === "north" && NORTH_GROUND.shore.includes(roomId)) ? "shore" : "grass";
}

/** A room whose grass is counted and can be looked at: grazing ground under the sky. */
export function isGrassRoom(z: ZoneDO, roomId: string): boolean {
  const g = groundOf(z, roomId);
  return g === "grass" || g === "shore";
}

const WORDS: Record<"grass" | "shore" | "cave", [string, string, string, string]> = {
  grass: ["The grass here is thick and untouched.",
    "The grass here has been cropped down in places, but there is plenty left on it.",
    "The grass here is eaten down nearly to the roots, and there is not much left on it.",
    "The grass here is eaten down to the dirt. There is nothing left on it to graze."],
  shore: ["The saltings here are thick and ungrazed.",
    "The saltings here have been grazed in places, but there is plenty left on them.",
    "The saltings here are grazed down nearly to the mud, and there is not much left on them.",
    "The saltings here are grazed down to the mud. There is nothing left on them."],
  cave: ["The floor here has not been picked over.",
    "The floor here has been picked over in places, but there is food enough left on it.",
    "The floor here is picked over nearly clean, and there is not much left on it.",
    "The floor here is picked clean. There is nothing left on it to eat."],
};

/** How much grass there is, said by somebody standing on it. */
export function words(n: number, ground: "grass" | "shore" | "cave" = "grass"): string {
  const w = WORDS[ground];
  return n >= GRASS_BITES ? w[0] : n >= GRASS_BITES - 2 ? w[1] : n > 0 ? w[2] : w[3];
}

/** The line under a room's words, only when it is grazed bare. */
export function bareLine(z: ZoneDO, roomId: string, now: number): string {
  const g = groundOf(z, roomId);
  if (!g || left(z, roomId, now) > 0) return "";
  return g === "grass" ? "The grass here is eaten down to the dirt." : g === "shore" ? "The saltings here are grazed down to the mud." : "The floor here is picked clean.";
}

/** The keeper's count: mouthfuls left and when the next grows back. */
export function keeperLine(z: ZoneDO, roomId: string, now: number): string {
  const n = left(z, roomId, now);
  const p = of(z).get(roomId);
  const next = p ? Math.max(0, p.at + GRASS_REGROW_MS - now) : 0;
  return `  keeper: grass ${n}/${GRASS_BITES}${n < GRASS_BITES ? ` · next grows back in ${Math.ceil(next / 60_000)}m` : ""}`;
}

/** For tests: forget every patch. */
export function resetForTest(z: ZoneDO): void { patches.delete(z); }
