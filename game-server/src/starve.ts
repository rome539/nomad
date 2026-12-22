// STARVING TO DEATH (2026-12-22). An animal that has stood at full hunger for
// STARVE_DEATH_MS without a meal dies where it is, and leaves a body with no mark
// on it (ai.preyFalls): the carrion eaters get it, and its line refills it the
// way it refills any death. The hourly hunger line (hungerlog.ts) is where the
// six hours came from: most lines replace one in three to five hours, so a
// ground that cannot feed its hunters thins them and gets them back as the prey
// comes back.
//
// Never a boss, never in a fight or a hold (either end of the jaws), never a
// bird in the air or just down at its food, and never in front of anyone: like
// the murrain's dead, it goes where nobody is looking, and waits until nobody
// is. The hours the server is off are not counted (pauseWaits).
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import type { MobTemplate } from "./world";
import { preyFalls } from "./ai";
import { STARVE_DEATH_MS } from "./zone-data";

/** True when the animal starved to death just now (it is gone from the world). */
export function starves(z: ZoneDO, c: Creature, tmpl: MobTemplate, now: number): boolean {
  if (c.fullSince === undefined || now - c.fullSince < STARVE_DEATH_MS) return false;
  if (tmpl.is_boss || c.target || c.hp <= 0 || !z.creatures.has(c.id)) return false;
  if (c.holding || c.heldBy) return false; // prey in its jaws is a meal coming; in another's jaws it is that one's kill
  if (c.aloft !== undefined || now < (c.awayUntil ?? 0)) return false; // it flew to food: it gets its stay on that ground first
  for (const s of z.sessions.values()) if (s.roomId === c.roomId || s.target === c.id) return false;
  preyFalls(z, c, tmpl, undefined, now, true);
  return true;
}

/** The world was off for `ms`: every starving wait moves on by all of it, once,
 *  before the replay. Here and not in the replay's own steps, which leave out a
 *  bird in the air and stop at the replay's cap. */
export function pauseWaits(z: ZoneDO, ms: number): void {
  if (ms <= 0) return;
  for (const c of z.creatures.values()) if (c.fullSince !== undefined) c.fullSince += ms;
}
