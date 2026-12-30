// THE KEEPER KNOWS HIS OWN DOOR (audit 6.1, rome 2026-12-19).
//
// Behind the hatch he says one thing a stay: the weather on his ground, the news,
// or the next of his region's story (lore.keeperTells). This is a fourth kind:
// what is really going on close by HIS gate, read off the world as it stands.
//   - a man-hunter that has killed one of us, loose in his country
//   - a hunter laid up near his door
//   - thin hunters about his door
//   - the weather wearing at his own house, before it is boarded for works
// Never the cave (the keepers know nothing of it). Said in his voice, with no
// numbers and nothing that explains a rule.

import type { ZoneDO } from "./zone";
import type { Session, Creature } from "./zone-types";
import { pick } from "./rng";
import { plural } from "./zone-util";
import { weatherAt } from "./works";
import {
  KEEPER_DOOR_NEAR, KEEPER_THIN_FLOOR, KEEPER_WEAR_LINES, KEEPER_WORN_LINES, WORKS_WEAR_MS, JOB_FORT_REGIONS,
  STARVING_AT, HOLLOW, SENTINELS, GUARDIANS, ROOTED, STARVE_HUNTERS, AGGRESSIVE, KEEPER_DOOR_DANGER, FOOD_FLIERS,
} from "./zone-data";

const DEAF = "cave";

/** The countries a gate's keeper calls his own: its region, and for the fortress
 *  gates and the smithy under its walls, the fortress's. */
export function homeRegions(z: ZoneDO, gate: string): ReadonlySet<string> {
  const r = z.world?.rooms.get(gate)?.region || "";
  return r === "" || r === "out" ? new Set(["", "out", ...JOB_FORT_REGIONS]) : new Set([r]);
}

const bare = (name: string): string => name.replace(/^(a|an|the)\s+/i, "");
/** "by the Shingle Stair": a room's name mid-sentence. */
function by(z: ZoneDO, room: string): string {
  const n = z.world!.rooms.get(room)?.name ?? "";
  return n ? "by " + n.replace(/^The /, "the ") : "out there";
}
/** "That grey wolf", or a named beast by its own name. */
function that(name: string): string {
  return /^the /i.test(name) ? "The " + name.slice(4) : "That " + bare(name);
}
const inCave = (z: ZoneDO, room: string | undefined): boolean => !!room && z.world!.rooms.get(room)?.region === DEAF;
/** Would go for a man: only that is trouble at his door, never a heron by the ford. */
const dangerous = (id: string): boolean => STARVE_HUNTERS.has(id) || AGGRESSIVE.has(id) || KEEPER_DOOR_DANGER.has(id);
const fixed = (id: string): boolean => HOLLOW.has(id) || SENTINELS.has(id) || GUARDIANS.has(id) || ROOTED.has(id);
/** Held to its post, right now: a guardian that flies out to feed (the eyrie-holder,
 *  2026-12-21) is loose like anything else while it is off its ledge. */
const keepsPost = (c: Creature): boolean => fixed(c.templateId) && !(FOOD_FLIERS.has(c.templateId) && !!c.home && c.roomId !== c.home);

/** Every true thing he could say about his own door right now. */
export function troubles(z: ZoneDO, gate: string, now: number): string[] {
  const world = z.world!;
  const out: string[] = [];
  const home = homeRegions(z, gate);
  const near = z.nearby(gate, KEEPER_DOOR_NEAR);
  const thin = new Map<string, number>();
  let killer: string | undefined;
  const denned: string[] = [];
  for (const c of z.creatures.values() as Iterable<Creature>) {
    if (c.hp <= 0) continue;
    const t = world.mobTemplates.get(c.templateId);
    if (!t || keepsPost(c)) continue;
    // a man-hunter that has killed one of us, in his country or close by his door
    if (!killer && c.manKnown && c.aloft === undefined && !inCave(z, c.roomId)
      && (home.has(z.regionOf(c.home ?? c.roomId)) || near.has(c.roomId))) {
      killer = `"${that(t.name)}'s still loose ${by(z, c.roomId)}. It has had one of us, and it will have another. Don't go out there alone."`;
      continue;
    }
    if (!dangerous(c.templateId) || c.manKnown) continue;
    // a hunter laid up close by
    if (!t.is_boss && !GUARDIANS.has(c.templateId) && c.home && near.has(c.home) && !inCave(z, c.home)) { // a ledge is no lair: only where it is now counts
      denned.push(`"There's a ${bare(t.name)} laid up ${by(z, c.home)}, not an hour from this door. You can hear it at night."`);
    }
    // hunters about the door at the end of their rope
    if (c.hunger >= STARVING_AT && near.has(c.roomId) && !inCave(z, c.roomId)) thin.set(t.name, (thin.get(t.name) ?? 0) + 1);
  }
  if (killer) out.push(killer);
  if (denned.length) out.push(pick(denned)); // any one of them, not always the first
  const lean = [...thin].filter(([, n]) => n >= KEEPER_THIN_FLOOR);
  if (lean.length) {
    const p = plural(pick(lean)[0]);
    out.push(`"The ${p} round here are thin. Thin ${p} come closer to the door."`);
  }
  // his own house, worn by the weather and not yet boarded
  const wear = z.gateWear[gate];
  if (wear && now - wear[1] < WORKS_WEAR_MS && (z.works.get(gate) ?? 0) <= now) {
    const still = !!z.worksPlan && weatherAt(z, z.worksPlan, gate) === wear[0]; // it is remembered for hours after it has gone
    out.push((still ? KEEPER_WEAR_LINES : KEEPER_WORN_LINES)[wear[0]]);
  }
  return out;
}

// Not the same thing twice running to the same wanderer.
const lastSaid = new WeakMap<Session, string>();

/** One thing about his door to say to this wanderer, or none. */
export function troubleLine(z: ZoneDO, session: Session, now: number): string | null {
  const said = troubles(z, session.roomId, now).filter((l) => l !== lastSaid.get(session));
  if (!said.length) return null;
  const line = pick(said);
  lastSaid.set(session, line);
  return line;
}
