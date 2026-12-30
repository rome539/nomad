import type { Session } from "./zone-types";

// SOMEBODY MOVING NEARBY IS TOLD ONCE. A loaded walker makes noise on almost
// every step, and each one used to print and sound again for whoever was next
// door: one person carrying sacks between a field and a barn filled the page.
// A listener hears a walker when they come within hearing, then no more of that
// same walker until they have been out of hearing this long. Creatures are not
// asked: they still hear every step (creatureNoise).
export const WALKER_QUIET_MS = 2 * 60_000;

export function hearsWalker(listener: Session, walker: string, now: number): boolean {
  const heard = (listener.heardWalkers ??= new Map());
  for (const [who, at] of heard) if (now - at >= WALKER_QUIET_MS) heard.delete(who);
  const fresh = !heard.has(walker);
  heard.set(walker, now);
  return fresh;
}
