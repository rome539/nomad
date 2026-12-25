// A HUNGRY DOG GOES TO THE DEAD (2026-12-25). The strays and the foxes were always said to
// live on what they find lying, and they ate it only if they happened to be standing on it: a
// pack at full hunger walked by a dead deer two rooms off. Hungry, they now go to the nearest
// body with meat on it within TERRITORY_RADIUS rooms, as a wolf or a hyena does, before they
// go after anything alive. A pack goes as one: whoever is hungry finds it, and the rest come.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { bodyFor, deadEatsAt, roomFor } from "./ai";
import { routeDist } from "./routes";
import { preyShut } from "./unthank";
import { DEAD_WALKERS, HUNT_RECHECK_MS, PREYS_ON, TERRITORY_RADIUS } from "./zone-data";

const lies = (z: ZoneDO, c: Creature, room: string): boolean => (z.traces.get(room) ?? []).some((t) => bodyFor(t, c));
/** Something is standing over it that would eat this one. */
const watched = (z: ZoneDO, c: Creature, room: string): boolean =>
  z.creaturesInRoom(room).some((o) => o.id !== c.id && !!PREYS_ON.get(o.templateId)?.has(c.templateId));

/** Where a pack, or one alone, is going, kept a minute. Never saved. */
const going = new WeakMap<object, { at: number; room: string | undefined }>();

/** The room with the body it is walking to: its own room, once it is there. */
export function toTheDead(z: ZoneDO, c: Creature, now: number): string | undefined {
  if (!DEAD_WALKERS.has(c.templateId)) return undefined;
  const key = (c.group ? z.groups.packs[c.group] : undefined) ?? c;
  const kept = going.get(key);
  if (kept && kept.at > now && (!kept.room || lies(z, c, kept.room))) return kept.room;
  if ((c.hunger ?? 0) < deadEatsAt(c.templateId)) return undefined;
  const region = z.regionOf(c.roomId);
  let room: string | undefined;
  for (const r of z.nearby(c.roomId, TERRITORY_RADIUS).keys()) { // nearest first
    if (!lies(z, c, r)) continue;
    if (r !== c.roomId && (z.regionOf(r) !== region || c.avoids?.some((a) => a.roomId === r && a.until > now) || preyShut(z, c, r)
      || routeDist(z, c, c.roomId, r) > TERRITORY_RADIUS + 1 || !roomFor(z, r, c.templateId) || watched(z, c, r))) continue;
    room = r;
    break;
  }
  going.set(key, { at: now + HUNT_RECHECK_MS, room });
  return room;
}
