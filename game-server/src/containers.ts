import type { ZoneDO } from "./zone";
import { readContainer, removeItemRows, type CarriedItem } from "./world";
import { COLD_CONTAINER, DEEP_HEART, FOOD_KEEPS, JOB_CARRIED } from "./zone-data";
import { foodGone } from "./zone-util";

// D1 may still contain paper for a closure committed in the world.
export function closedCargo(z: ZoneDO, c: CarriedItem): boolean {
  return JOB_CARRIED.has(c.itemId) && !!c.journalId && (z.giftsOwed?.some(g => g.closure?.note === c.journalId) || !!z.theftsOwed?.some(t => t.row === c.rowId));
}

export function perishes(z: ZoneDO, itemId: string): boolean {
  return itemId !== DEEP_HEART && !FOOD_KEEPS.has(itemId) && !!z.world?.itemTemplates.get(itemId)?.edible;
}
// Cold storage stops the clock. Den shelves apply their own slower clock in rustShelf.
export function rottedAway(z: ZoneDO, itemId: string, at: number | undefined, container: string): boolean {
  if (container === COLD_CONTAINER || container.startsWith("den:")) return false;
  return perishes(z, itemId) && foodGone(at, itemId);
}

// Use only the calling zone for this read. A module-level callback captured the
// last zone to wake, keeping it alive and applying its templates to other zones.
export async function loadContainer(z: ZoneDO, pubkey: string, container: string): Promise<CarriedItem[]> {
  const db = z.env.DB;
  const held = await readContainer(db, pubkey, container);
  // readContainer returns a fresh array. Only move rows after the first deletion.
  let kept = 0;
  const gone: string[] = [];
  for (let i = 0; i < held.length; i++) {
    const c = held[i];
    if (closedCargo(z, c)) continue;
    if (rottedAway(z, c.itemId, c.acquiredAt, container)) {
      gone.push(c.rowId);
      continue;
    }
    if (kept !== i) held[kept] = c;
    kept++;
  }
  if (kept !== held.length) held.length = kept;
  await removeItemRows(db, gone);
  return held;
}
