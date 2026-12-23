// The few things every arc of the north needs (north-events.ts, big-hunt.ts, big-raid.ts,
// lake-ice.ts, open-mounds.ts).
import type { ZoneDO } from "./zone";
import type { EventState } from "./zone-types";
import { isDusk } from "./zone-util";

export const NEVER = 9_000_000_000_000_000; // as events.ts parks an idle arc
export const TELEGRAPH_MS = 90_000, AFTERMATH_MS = 10 * 60_000; // as the woodward's walk
const LOOK_MS = 5 * 60_000;

export function arc(z: ZoneDO, id: string): EventState {
  let st = z.events.get(id);
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set(id, st); }
  return st;
}
export function over(st: EventState): void { st.phase = "idle"; st.until = NEVER; st.data = undefined; }
export const phase = (z: ZoneDO, id: string): EventState["phase"] => z.events?.get(id)?.phase ?? "idle";
/** The next time the sky says so, looked for five minutes at a time. */
export function nextTime(now: number, when: (t: number) => boolean): number {
  let t = now + LOOK_MS;
  for (let i = 0; i < 100 && !when(t); i++) t += LOOK_MS;
  return t;
}
export const nextDusk = (now: number): number => nextTime(now, isDusk);
/** Said in every one of these rooms. */
export function feedRooms(z: ZoneDO, rooms: Iterable<string>, line: string): void { for (const r of rooms) z.roomFeed(r, line, undefined, false, "evt"); }
