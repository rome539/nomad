// WHAT IS IN A BOX, once it is open and not empty (zone.ts). Each thing in it has its own chance,
// and a box always gives something: when nothing hits, one of its likeliest, any of them when
// several tie (2026-12-02: the stone box's six even chances gave the first-listed sword every
// time). A key comes on top of what is in there and never instead of it (2026-12-30).
import { chance, pick } from "./rng";

export function rollBox<T extends { itemId: string; chance: number }>(loot: readonly T[], isKey: (itemId: string) => boolean): T[] {
  const won = loot.filter((e) => chance(e.chance)), things = loot.filter((e) => !isKey(e.itemId));
  if (things.length && won.every((e) => isKey(e.itemId))) {
    const top = Math.max(...things.map((e) => e.chance));
    won.push(pick(things.filter((e) => e.chance === top)));
  }
  return won;
}
