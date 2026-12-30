// THE WIND HAS A HURDLE DOWN (rome, 2026-12-29). Once in a blow it gets one of the farms' hurdles
// flat, and the farmer wants it up again (farm-work.ts): `mend hurdle`, where it lies, with a bundle
// of split wood for the stakes. Left alone, the farm gets round to it in half a day.
// Kept in the saved events under "hurdle".
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { OLD_FARMER, WEAVER, WIDOW, YOUNG_FARMER } from "./farm-folk";
import { pick, randInt } from "./rng";
import * as events from "./events";
import * as farmWork from "./farm-work";
import * as settle from "./settle";
import * as steading from "./steading";

const WOOD = "split-wood", MIN = 60_000, LIES_MS = 12 * 60 * MIN, TAKES: [number, number] = [4 * MIN, 15 * MIN];
/** Where each farm has one to lose, and how the farmer says it. */
export const HURDLES: Record<string, { room: string; by: string }> = {
  [OLD_FARMER]: { room: "northfold-gate", by: "the gate" },
  [WEAVER]: { room: "the-turnip-patch", by: "the turnips" },
  [YOUNG_FARMER]: { room: "the-pear-trees", by: "the pear trees" },
  [WIDOW]: { room: "the-cabbage-rows", by: "the cabbages" },
};
interface Blow { due?: number; farm?: string; at?: number; done?: boolean } // done: that is all for this wind
const read = (z: ZoneDO): Blow | null => { try { return JSON.parse(z.events?.get("hurdle")?.data ?? "null") as Blow | null; } catch { return null; } };
function keep(z: ZoneDO, v: Blow | null): void {
  if (v) z.events.set("hurdle", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(v) }); else z.events.delete("hurdle");
  z.markSimDirty();
}
/** The room this farm's is lying in, if it is down. */
export const down = (z: ZoneDO, farm: string): string | null => read(z)?.farm === farm ? HURDLES[farm]!.room : null;
const here = (z: ZoneDO, room: string): string | null => { const f = read(z)?.farm; return f && HURDLES[f]!.room === room ? f : null; };
export function beat(z: ZoneDO, now: number): void {
  const b = read(z), room = HURDLES[OLD_FARMER]!.room;
  if (!z.world!.rooms.has(room)) return;
  const wind = events.windy(z, room);
  if (b?.farm) {
    if (now - b.at! < LIES_MS && !steading.burnt(z, b.farm)) return;
    keep(z, wind ? { done: true } : null);
    return z.refreshRoomCtx(HURDLES[b.farm]!.room);
  }
  if (!wind) { if (b) keep(z, null); return; }
  if (!b) return keep(z, { due: now + randInt(...TAKES) });
  if (b.done || now < b.due!) return;
  const up = Object.keys(HURDLES).filter((f) => !steading.burnt(z, f));
  if (!up.length) return keep(z, { done: true });
  const farm = pick(up), at = HURDLES[farm]!.room;
  keep(z, { farm, at: now });
  z.roomFeed(at, "The wind gets in behind one of the hurdles, and leans on it, and lays it down flat.", undefined, false);
  z.refreshRoomCtx(at);
}
export const lookLines = (z: ZoneDO, room: string): string[] => here(z, room) ? ["One of the hurdles has blown down here, and lies flat with its stakes snapped off."] : [];
const wood = (s: Session) => s.items.find((c) => c.itemId === WOOD && c.serial === null);
/** `mend hurdle`. True: it was that you meant. */
export async function mends(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  const farm = here(z, s.roomId);
  if (!farm || !/^(up )?(the )?(hurdles?|fences?|stakes?)$/.test(arg.trim().toLowerCase())) return false;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (!z.litFor(s)) { z.send(s, "You cannot see what you would be mending."); return true; }
  const row = wood(s);
  if (!row) { z.send(s, "It wants new stakes, and you have nothing to make them of. A bundle of split wood would do it."); return true; }
  s.items = s.items.filter((c) => c !== row); // out of your pack and into the ground in one step (settle.ts)
  s.resting = false;
  keep(z, { done: true });
  farmWork.hurdled(z, s.pubkey, farm, now);
  z.send(s, "You knock four stakes in with the back of a fifth, stand the hurdle up against them, and tie it. You lean on it. It leans back.", "gain");
  z.roomFeed(s.roomId, `${s.name} stands a hurdle up and stakes it.`, s.pubkey, false);
  z.sendStatus(s);
  z.refreshRoomCtx(s.roomId);
  await settle.thefts(z, s.pubkey, [row.rowId]);
  return true;
}
export const chips = (z: ZoneDO, s: Session): string[] => here(z, s.roomId) && z.litFor(s) && wood(s) ? ["mend hurdle"] : [];
