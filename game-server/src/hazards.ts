// HAZARDS HURT ANIMALS (audit 1.3, 2026-12-19). The scree, the bolt, the rotting
// ice, the water up at the ford, the fen and the marsh, the sea over the road and
// the rat-tide only ever hurt people; an animal stood through all of it untouched.
// Now each hazard asks this one rule for the animals where it strikes, with the
// player's own bite, odds and floor: what stops at 1 for a person stops at 1 for
// an animal, and only what kills a person (the sea, the rat-tide) kills one. A
// hurt animal does what a person would: it gets off that ground, and keeps off it
// a while. One that dies leaves its body for the scavengers like any other death.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { chance, randInt } from "./rng";
import { cap } from "./zone-util";
import { HOLLOW, SENTINELS, GUARDIANS, ROOTED, BROODERS, DROWNERS, FLOOD_FEEDERS, HAZARD_SHY_MS } from "./zone-data";
import { FISH_EATERS } from "./worldwork";
import { preyFalls } from "./ai";

export interface Hazard {
  rooms: Iterable<string>;         // the only rooms it can reach: their animals are all it looks at (the room index), never the whole world's
  bite: (roomId: string) => number; // what it takes from anything standing in this room, 0 where it is not
  odds?: number;                   // per beat, as the player's (the scree, the ice); none = every time it bites
  kills?: boolean;                 // the sea and the rat-tide kill; everything else stops at 1
  water?: boolean;                 // water: what lives in it does not feel it
  spare?: (templateId: string) => boolean; // the rat-tide's own kind
  line: string;                    // what anyone standing there sees, {a} the animal
  death?: string;                  // ...and when it dies of it
}

// WHAT LIVES IN THE WATER does not drown in a flood, a ford or the tide: the
// waders, the otters and eels, the seals and congers, the drowned things, the
// crabs, the water-vole and the shore birds that swim.
let waterBorn: Set<string> | undefined; // built on first use: the sets it reads sit across an import cycle
export function livesInWater(templateId: string): boolean {
  waterBorn ??= new Set([...FLOOD_FEEDERS, ...DROWNERS, ...Object.keys(FISH_EATERS),
    "wrack-crab", "devil-crab", "the-great-crab", "the-great-devil-crab", "water-vole", "great-gull", "black-backed-gull", "oystercatcher"]);
  return waterBorn.has(templateId);
}

// Out of every hazard's reach: anything in the air (in no room), the dead, the
// hollow (nothing living in them to hurt), the sentinels and the guardians on
// their posts, what is rooted into the ground, and the bosses.
export function spared(z: ZoneDO, c: Creature): boolean {
  if (c.hp <= 0 || c.aloft !== undefined) return true;
  const id = c.templateId;
  if (HOLLOW.has(id) || SENTINELS.has(id) || GUARDIANS.has(id) || ROOTED.has(id)) return true;
  return !!z.world!.mobTemplates.get(id)?.is_boss;
}

// OFF THAT GROUND: woken, moving within seconds, and shy of the room after (the
// bolt's scatter, and every hazard's). A brooder sits her nest, and the drowned
// keep to their water.
export function staysPut(templateId: string): boolean {
  return BROODERS.has(templateId) || DROWNERS.has(templateId);
}
export function flee(c: Creature, roomId: string, now: number, ms = HAZARD_SHY_MS): void {
  if (staysPut(c.templateId)) return;
  c.asleep = false;
  c.sleepUntil = undefined;
  c.eyeing = undefined;
  c.eyeingAt = undefined;
  c.avoids = [...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId), { roomId, until: now + ms }];
  c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(1000, 4000));
}

/** The hazard on every animal where it strikes. Returns how many it hurt. */
export function hurtAnimals(z: ZoneDO, h: Hazard, now: number): number {
  let hurt = 0;
  for (const roomId of h.rooms) for (const c of [...z.creaturesInRoom(roomId)]) { // a copy: a death takes it out of the room's list
    if (spared(z, c) || (h.water && livesInWater(c.templateId)) || h.spare?.(c.templateId)) continue;
    const bite = h.bite(c.roomId);
    if (bite <= 0 || (h.odds !== undefined && !chance(h.odds))) continue;
    const tmpl = z.world!.mobTemplates.get(c.templateId);
    if (!tmpl) continue;
    hurt++;
    const name = cap(tmpl.name);
    if (h.kills && c.hp - bite <= 0) {
      z.roomFeed(c.roomId, (h.death ?? h.line).replace("{a}", name), undefined, false);
      preyFalls(z, c, tmpl, undefined, now); // a body on the ground, as any death
      continue;
    }
    c.hp = Math.max(1, c.hp - bite);
    z.roomFeed(c.roomId, h.line.replace("{a}", name), undefined, false);
    flee(c, c.roomId, now);
  }
  return hurt;
}

// The standing water bites on its own clock (WATER_TOLL_MS), the animals' as the
// players' — one clock for the world's animals, not one each.
const tollAt = new WeakMap<object, number>();
export function tollDue(z: ZoneDO, now: number, ms: number): boolean {
  if (now - (tollAt.get(z) ?? 0) < ms) return false;
  tollAt.set(z, now);
  return true;
}
