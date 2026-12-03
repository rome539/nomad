// THE WAY A CREATURE CAN ACTUALLY GO (2026-12-02). Steering by plain room distance
// counted ways the creature may not take: a locked door it cannot open, a cave way
// full of water to the roof, a grubbets' crawl too small for it. At the top of the
// rain a migrating wolf aimed down the flooded Weeping Crawl, the step toward it was
// barred, and it went back and forth between two rooms with a dry way round open the
// whole time. A walk toward a place now counts only the ways this creature could
// walk: the same rules its steps use (ai.ts stepOnce).
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { fitsCrawl } from "./cavework";
import { breathesWater, floodShutRooms } from "./cave-shift";

type Row = { room_id: string; dir: string; to_room: string; key_item: string | null; crawl?: boolean };
interface Cache { stamp: string; exits: unknown; rev: Map<string, [string, Row][]>; dists: Map<string, Map<string, number>> }
const caches = new WeakMap<ZoneDO, Cache>();
const MAX_KEPT = 400;

function cacheFor(z: ZoneDO): Cache {
  const world = z.world!;
  // anything that changes which ways are open: the exits themselves, a door left
  // open or shut, a cave way flooding or draining
  const stamp = `${z.exitsVersion}|${[...(z.openDoors ?? [])].sort().join(",")}|${floodShutRooms(z).join(",")}`;
  let c = caches.get(z);
  if (!c || c.stamp !== stamp || c.exits !== world.exits) {
    const rev = new Map<string, [string, Row][]>();
    for (const [from, list] of world.exits) for (const e of list as Row[]) {
      const l = rev.get(e.to_room) ?? [];
      l.push([from, e]);
      rev.set(e.to_room, l);
    }
    c = { stamp, exits: world.exits, rev, dists: new Map() };
    caches.set(z, c);
  }
  return c;
}

/** Steps from `a` to `b` by ways this creature may take (Infinity if none). */
export function routeDist(z: ZoneDO, creature: Creature, a: string, b: string): number {
  if (a === b) return 0;
  const fits = fitsCrawl(z, creature), swims = breathesWater(creature);
  const cache = cacheFor(z);
  const key = `${fits ? 1 : 0}${swims ? 1 : 0}|${b}`;
  let dist = cache.dists.get(key);
  if (!dist) {
    const flooded = new Set(swims ? [] : floodShutRooms(z));
    // walked backwards from the target: every room that has a legal step into one
    // already counted is one further
    dist = new Map([[b, 0]]);
    if (!flooded.has(b)) {
      const q = [b];
      for (let h = 0; h < q.length; h++) {
        const to = q[h], d = dist.get(to)!;
        for (const [from, e] of cache.rev.get(to) ?? []) {
          if (dist.has(from) || flooded.has(from)) continue; // no way through a room full to the roof
          if (e.key_item && !z.openDoors?.has(`${from}:${e.dir}`)) continue;
          if (e.crawl && !fits) continue;
          dist.set(from, d + 1);
          q.push(from);
        }
      }
    }
    cache.dists.set(key, dist);
    if (cache.dists.size > MAX_KEPT) cache.dists.delete(cache.dists.keys().next().value!);
  }
  const d = dist.get(a);
  if (d !== undefined) return d;
  // standing in a flooded room itself: it may always come out, so count from the ways out
  if (!swims && floodShutRooms(z).includes(a)) {
    let best = Number.POSITIVE_INFINITY;
    for (const e of (z.world!.exits.get(a) ?? []) as Row[]) {
      if ((e.key_item && !z.openDoors?.has(`${a}:${e.dir}`)) || (e.crawl && !fits)) continue;
      best = Math.min(best, (dist.get(e.to_room) ?? Number.POSITIVE_INFINITY) + 1);
    }
    return best;
  }
  return Number.POSITIVE_INFINITY;
}
