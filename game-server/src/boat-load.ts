// WHAT IS LYING IN THE BOAT (2026-12-29). The open water was a floor like any other: a bar of
// iron let go of out there lay on top of the lake, and stayed when the boat was rowed away.
// Now whatever lies on the water where the boat is, lies in the boat. It goes where the boat
// goes, comes ashore with it, and anything left on open water with no boat under it (the ice
// has gone, or it was there from before) is put up at the landing the boat was last tied to.
// What the lake itself grows in a room (the mussels on the long sill) is not in anybody's boat.
// A stiffened body (body.ts) lies in the boat under the boat's own name, and so is always where
// the boat is.
import type { ZoneDO } from "./zone";
import { isLantern } from "./zone-data";
import * as floorstamp from "./floorstamp";
import * as light from "./light";
import { LAKE_WATER } from "./north-places";

/** What the lake grows, "item@room" -> how many: worked out once for a world, since the water is looked over every beat. */
const grown = new WeakMap<object, Map<string, number>>();
function own(z: ZoneDO, room: string, item: string): number {
  const rows = z.world!.groundSpawns ?? [];
  let m = grown.get(rows);
  if (!m) {
    grown.set(rows, (m = new Map()));
    const lake = new Set(LAKE_WATER);
    for (const g of rows) if (lake.has(g.room_id)) m.set(`${g.item_id}@${g.room_id}`, (m.get(`${g.item_id}@${g.room_id}`) ?? 0) + 1);
  }
  return m.get(`${item}@${room}`) ?? 0;
}
/** A thing the world had put out on the water itself (zone.pickGroundHome did, till now) is still the
 *  world's when it comes ashore, and is owed back when it is taken; where one of the same lies already,
 *  it goes back to turn up somewhere else. True: gone back, and not to be laid. */
function wandered(z: ZoneDO, id: string, from: string, to: string): boolean {
  if (!z.roamed?.delete(`${id}@${from}`)) return false;
  if (!z.roamed.has(`${id}@${to}`)) { z.roamed.add(`${id}@${to}`); return false; }
  z.regrow.push({ itemId: id, roomId: to, at: Date.now() });
  return true;
}

/** Everything somebody left lying in `from` goes to `to`, each piece as it was: its wear, its roll,
 *  its engraving, its lamp's fat, and how long its food has left. True when there was anything. */
export function shift(z: ZoneDO, from: string, to: string): boolean {
  const floor = z.ground.get(from) ?? [], papers = z.groundInstances?.get(from) ?? [], flame = z.groundTorch?.get(from);
  if (from === to || (!floor.length && !papers.length && flame === undefined)) return false;
  let any = false;
  for (const id of new Set(floor)) {
    const lying = floor.filter((i) => i === id).length, n = lying - Math.min(lying, own(z, from, id));
    if (!n) continue;
    const fresh = z.groundFreshAt.get(`${id}@${from}`), stamps: floorstamp.Stamp[] = [];
    for (let i = 0; i < n; i++) {
      const here = z.ground.get(from)!, at = here.lastIndexOf(id);
      z.ground.set(from, here.filter((_, k) => k !== at)); // off the floor first: the lift counts what still lies here
      stamps.push(floorstamp.lift(z, id, from) ?? {});
    }
    if (wandered(z, id, from, to)) stamps.pop(); // the world's own is the one at the bottom
    if (stamps.length) any = true;
    for (const s of stamps.reverse()) { // top copy last, so it is on top again
      z.ground.set(to, [...(z.ground.get(to) ?? []), id]);
      floorstamp.lay(z, id, to, s);
    }
    if (fresh !== undefined) z.groundFreshAt.set(`${id}@${to}`, Math.max(fresh, z.groundFreshAt.get(`${id}@${to}`) ?? 0));
    const kinds = new Map<string, number>(); // one clock of each kind to a copy
    for (let i = z.rot.length - 1; i >= 0; i--) {
      const r = z.rot[i], k = r.kind ?? "";
      if (r.roomId !== from || r.itemId !== id || (kinds.get(k) ?? 0) >= n) continue;
      kinds.set(k, (kinds.get(k) ?? 0) + 1);
      r.roomId = to;
    }
    if (isLantern(id)) {
      const fat = z.groundCond.get(light.fuelKey(from));
      if (fat !== undefined) { z.groundCond.set(light.fuelKey(to), fat); z.groundCond.delete(light.fuelKey(from)); }
    }
  }
  if (!z.ground.get(from)?.length) z.ground.delete(from);
  if (papers.length) {
    any = true;
    z.groundInstances.set(to, [...(z.groundInstances.get(to) ?? []), ...papers]);
    z.groundInstances.delete(from);
  }
  if (flame !== undefined) {
    any = true;
    z.groundTorch.set(to, Math.max(flame, z.groundTorch.get(to) ?? 0));
    z.groundTorch.delete(from);
  }
  z.armStrayDecay(to);
  z.markSimDirty();
  return any;
}

/** Lying in the boat, and not the lake's own: for the room's words. */
export const aboard = (z: ZoneDO, room: string, item: string): boolean => !own(z, room, item);
