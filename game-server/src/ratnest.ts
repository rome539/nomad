// RATS MAKE THEIR OWN NESTS (rome, 2026-11-28). The brood-rat used to spawn in
// two set rooms and come as a one-in-twenty roll of any rat anywhere, with no
// count on how many mothers the world could hold. Now no brood-rat spawns at
// all: she comes only where rats have gathered. A room with NEST_RATS rats in
// it has a NEST_FORM_ODDS chance each NEST_CHECK_MS that one of them becomes a
// mother, and the room is her nest from then on. She stays in it and breeds it
// up to BROOD_CAP living young (ai.broodBirths), and when she is killed the
// nest is done.
//
// CAPPED: one mother for every RATS_PER_MOTHER rats the world spawns (78 rat
// rows makes 8; before this the two set mothers and the one-in-twenty roll came
// to about 6 on average, with no ceiling at all). Never two in one room, never
// a nest within NEST_APART steps of another. reconcilePopulation (ai.ts) holds the same cap
// on every load.
//
// Stateless on purpose, like the lid and the moon: a chance per check, so a
// deploy loses nothing and nothing needs saving.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { chance, randInt } from "./rng";
import { WANDER_MIN_MS, WANDER_MAX_MS } from "./zone-data";
import * as chronicle from "./chronicle";

export const BROOD_RAT = "brood-rat";
export const RATS_PER_MOTHER = 10;           // one mother allowed for every this many rat spawns
export const NEST_RATS = 4;                  // rats in one room before a nest can form there
export const NEST_CHECK_MS = 60_000;         // the world looks once a minute
export const NEST_FORM_ODDS = 1 / 30;        // per look, per crowded room: about half an hour of rats gathered
// The rats a nest gathers from: the common lines, not the king's or the fever's own.
export const NESTING_RATS = new Set(["rat", "fleet-rat", "albino-rat"]);
// NESTS STAND APART (rome, 2026-12-07: seven of the world's eight mothers in the
// mountain hamlet). A nest's young keep within three rooms of it and crowd them,
// and the next nest formed two rooms over, so each nest seeded the next. A new
// nest is at least NEST_APART walking steps from every living one: the hamlet's
// 29 rooms hold four at most, and a nest's young never stand where one can form.
export const NEST_APART = 6;
const NEST_LINE = "The rats have been gathering here a long while, and now one of them is not leaving: a swollen mother drags herself into the thick of them and settles, and the room is her nest.";
const NEST_SOUND = "A wet, many-voiced squealing {dir}, settling.";

let lastLookAt = 0;

/** Where a mother may make her nest: not a gate, a hideaway, or within NEST_APART - 1 steps of another nest. */
export function mayNest(z: ZoneDO, roomId: string, nests: Set<string>): boolean {
  const world = z.world!;
  if (world.entryRooms.has(roomId) || world.safeRooms.has(roomId)) return false;
  if (!nests.size) return true;
  for (const r of z.nearby(roomId, NEST_APART - 1).keys()) if (nests.has(r)) return false;
  return true;
}

/** Most mothers the world may hold: one per RATS_PER_MOTHER rat spawns, at least one. */
export function motherCap(z: ZoneDO): number {
  let rats = 0;
  for (const s of z.world?.mobSpawns ?? []) if (s.template_id === "rat") rats++;
  return Math.max(1, Math.ceil(rats / RATS_PER_MOTHER));
}

export function mothers(z: ZoneDO): Creature[] {
  return [...z.creatures.values()].filter((c) => c.templateId === BROOD_RAT);
}

/** Once a minute: maybe a nest forms where the rats are thickest. */
export function tick(z: ZoneDO, now: number): void {
  if (now - lastLookAt < NEST_CHECK_MS) return;
  lastLookAt = now;
  const world = z.world;
  if (!world) return;
  const tmpl = world.mobTemplates.get(BROOD_RAT);
  if (!tmpl) return;
  const living = mothers(z);
  if (living.length >= motherCap(z)) return;
  const nests = new Set(living.map((c) => c.roomId));
  const crowd = new Map<string, Creature[]>();
  for (const c of z.creatures.values()) {
    if (!NESTING_RATS.has(c.templateId) || c.target || c.hp <= 0) continue;
    crowd.set(c.roomId, [...(crowd.get(c.roomId) ?? []), c]);
  }
  const rooms = [...crowd].filter(([r, rats]) => rats.length >= NEST_RATS && mayNest(z, r, nests)).map(([r]) => r).sort();
  for (const roomId of rooms) {
    if (!chance(NEST_FORM_ODDS)) continue;
    // ONE OF THE RATS BECOMES HER (2026-12-08): she was made beside them, an
    // eleventh body in a room ten rats had filled. Same animal, same id, with its
    // hunger, its grudges and whatever it had picked up. Not one in a hunter's
    // grip or one somebody is fighting.
    const rat = crowd.get(roomId)!.find((c) => !c.heldBy && ![...z.sessions.values()].some((s) => s.target === c.id));
    if (!rat) continue;
    // whatever it had by the throat goes free: the mother is a new body and holds nothing (B54)
    if (rat.holding) {
      const held = z.creatures.get(rat.holding);
      if (held && held.heldBy === rat.id) held.heldBy = undefined;
    }
    z.creatures.set(rat.id, {
      id: rat.id,
      templateId: BROOD_RAT,
      roomId,
      hp: tmpl.max_hp,
      hunger: rat.hunger,
      grudges: rat.grudges,
      carries: rat.carries,
      nextWanderAt: now + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
      target: null,
      home: roomId,
    });
    z.noteCreaturesChanged();
    z.roomFeed(roomId, NEST_LINE, undefined, false);
    z.roomSound(roomId, NEST_SOUND, undefined, undefined, false, { mob: BROOD_RAT, act: "call" });
    z.refreshRoomCtx(roomId);
    chronicle.nest(z, roomId); // the region's record keeps it
    return; // one nest a look, so the cap and the spacing hold
  }
}
