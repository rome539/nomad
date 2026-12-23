// WHAT IS BROUGHT IN GOES ON THE SHELF (audit 5.2 and 7.2, 2026-12-23). A keeper's materials
// used to come back on a clock whatever anybody did. Now most of what is on his shelf is what
// was brought to him: a pelt sold is leather, a tusk is bone, a sword is scrap, and what a
// finished job brings in goes there too. The clock is still there, a third as fast, for the
// trade nobody sees (zone-data.ts, FENCE_MATS). One shelf to a country (gate.shopOf).
import type { ZoneDO } from "./zone";
import * as town from "./town";
import { LEATHER_ID, FENCE_MATS, NO_SALVAGE, SHELF_FROM, STUFF_WORD, salvageYield } from "./zone-data";
import { matCap, matLeft, putMat, shopKey } from "./gate";

/** What a thing is to somebody who sells makings. Nothing at all, for most of it. */
export function makings(z: ZoneDO, itemId: string): { id: string; n: number }[] {
  if (FENCE_MATS[itemId]) return [{ id: itemId, n: 1 }];
  const from = SHELF_FROM[itemId];
  if (from) return [{ id: from[0], n: from[1] }];
  if (!z.isGear(itemId) || NO_SALVAGE.has(itemId)) return [];
  return salvageYield(itemId, z.world!.itemTemplates.get(itemId)!.rarity).filter((o) => FENCE_MATS[o.id]);
}
/** What it is called, on a note. */
export const word = (id: string): string => STUFF_WORD[id] ?? "forge iron";
/** So many of a material onto a shelf. What it will not hold is lost to him. */
export function stock(z: ZoneDO, shop: string, id: string, n: number): void {
  if (!FENCE_MATS[id] || n <= 0) return;
  putMat(z, shop, id, n);
  z.fenceOut.delete(shopKey(shop, id)); // he has it in his hands, so he has it to sell
}
/** He has taken this in, over the hatch or off a job. */
export function takeIn(z: ZoneDO, shop: string, itemId: string, n = 1): void {
  for (const o of makings(z, itemId)) stock(z, shop, o.id, o.n * n * (o.id === LEATHER_ID && itemId !== LEATHER_ID && shop === "north" && town.tans(z) ? 2 : 1)); // Unthank has a tanner (town.ts)
}

export const SHORT = 1 / 3, SPARE = 1 / 2; // a shelf this low wants more; one this full can send some
/** What a parcel from one country's shelf to another's should have in it: whatever the far
 *  one is shortest of that the near one can spare. Null: nothing, or it is the same shelf. */
export function wanted(z: ZoneDO, from: string, to: string): [string, number] | null {
  if (from === to) return null;
  let best: { id: string; share: number } | null = null;
  for (const id of Object.keys(FENCE_MATS)) {
    const share = matLeft(z, to, id)! / matCap(to, id);
    if (share > SHORT || matLeft(z, from, id)! / matCap(from, id) < SPARE) continue;
    if (!best || share < best.share) best = { id, share };
  }
  return best && [best.id, Math.max(1, Math.round(FENCE_MATS[best.id]!.cap / 4))];
}
