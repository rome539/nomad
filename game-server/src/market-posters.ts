// THE MARKET PAPERS (2026-12-28): words only, there is no picture of one. When a market is
// settled on (north-events.ts) the town pins up a paper in five places, says so in each, and
// takes them down when the trestles come in. `read poster`, or the "read" button, reads it.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { NEVER } from "./arcs";

const GREEN = "the-town-green";
/** Where one is pinned, and how. The Green's is said with its trestles (north-events.greenLine). */
const PINNED: Record<string, string> = {
  [GREEN]: "A fresh notice is pinned over the others",
  "the-west-bar": "A paper is tied round the pole at the height of your eyes",
  "the-east-bar": "A paper hangs on the nail behind the horn",
  "the-alehouse": "A paper is pinned to the edge of the shelf of mugs",
  "unthank-gatehouse": "A paper is pinned to the wall beside the hatch",
};
export const ROOMS = Object.keys(PINNED);
const POSTED = "posted"; // the arc's own note that they are up, until the market opens

/** What the papers say of when: tomorrow's market, or today's. Null: there are none up. */
function when(z: ZoneDO): "IN THE MORNING" | "TODAY, TILL DUSK" | null {
  const st = z.events?.get("market");
  if (!st) return null;
  if (st.phase === "telegraph" || st.phase === "active") return "TODAY, TILL DUSK";
  return st.phase === "idle" && st.until < NEVER ? "IN THE MORNING" : null;
}
/** The line a room with one in it carries. */
export function line(z: ZoneDO, room: string): string | null {
  const at = when(z);
  return at && Object.hasOwn(PINNED, room) ? `${PINNED[room]}: MARKET, ${at}.` : null;
}
const PAPER = /^(the )?(market )?(poster|paper|notice|flyer|flier)$/i;
/** `read poster`: what is on it, or null if that is not what was meant. */
export function read(z: ZoneDO, room: string, arg: string): string | null {
  const at = when(z);
  if (!at || !Object.hasOwn(PINNED, room) || !PAPER.test(arg.trim())) return null;
  return `MARKET, on the Green, ${at === "TODAY, TILL DUSK" ? "today" : "in the morning"}. Eggs. Cloth. Split fish. Loaves. One cheese. The skinner buys, whatever it came off. We pack up at dusk.\n`
    + "Under that, in a different hand: The cheese is the price it is.";
}
/** Is there one here for this wanderer to read? */
export const here = (z: ZoneDO, s: Session): boolean => line(z, s.roomId) !== null && z.litFor(s);

/** They go up once for each market, whichever tick first finds it settled on. */
export function putUp(z: ZoneDO): void {
  const st = z.events.get("market")!;
  if (st.data === POSTED) return;
  st.data = POSTED;
  tell(z, "Somebody puts up a paper here, stands back from it, and goes on to the next place with the rest under their arm.");
}
export function takeDown(z: ZoneDO): void {
  tell(z, "Somebody takes the market paper down, and folds it up small to use the back of.");
}
function tell(z: ZoneDO, words: string): void {
  for (const r of ROOMS) z.roomFeed(r, words, undefined, false, "evt");
  z.markSimDirty();
  for (const s of z.sessions.values()) if (Object.hasOwn(PINNED, s.roomId)) z.sendCtx(s); // the button comes and goes with it
}
