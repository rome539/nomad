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
import { DAM_DROWNS, HOUSES, LAKE_ROOMS, SWIMS } from "./works-life";
import { damStands } from "./lake";
import { iced } from "./lake-ice";
import { goesRound, NO_RATS } from "./north-rats";

type Row = { room_id: string; dir: string; to_room: string; key_item: string | null; crawl?: boolean };
// A kept route is one small number per room (Int16Array by room index), not a Map
// of room names: 400 Maps of 1,831 rooms held about 23 MB, and the world server
// went over its 128 MB and was reset over and over (2026-12-03, 7:00 to 7:24 AM).
// Keep cumulative allocation counts across invalidations, without keeping old graphs.
type RouteTotals = { builds: number; allocated: number; reused: number };
const totals = new WeakMap<ZoneDO, RouteTotals>();
// A way in: the room it comes from, its door's name in openDoors if it is locked, and whether it is a crawl.
// Read once per map, not off the exit's row at every search (2026-12-24).
interface Way { fi: number; lock: string | undefined; crawl: boolean }
interface Cache {
  totals: RouteTotals;
  // what the ways stood at when this was drawn: the exits themselves, the doors
  // left open, the rooms full of water
  version: number;
  doors: string[];
  flood: string[];
  exits: unknown;
  rev: Way[][]; // by room number: the ways into it
  index: Map<string, number>;
  dists: Map<number, Int16Array>; // by target room and what the walker can do (routeDist)
  rowBytes: number;
  queue: number[];   // room numbers, not names (2026-12-24): looking each name up was most of a search
  shut: Uint8Array;  // 1 where this search may not pass; wiped after each
}
const caches = new WeakMap<ZoneDO, Cache>();
const MAX_KEPT = 400;
const UNREACHED = -1;

// Drop obsolete distances and the old graph even if no creature asks for another route.
export function clearRoutes(z: ZoneDO): void { caches.delete(z); }

// Asked before every route, so nothing is made to answer it (2026-12-24): a label
// written out of every open door and wet room was thrown away each time.
function sameDoors(was: readonly string[], now: ReadonlySet<string> | undefined): boolean {
  if (was.length !== (now?.size ?? 0)) return false;
  for (let i = 0; i < was.length; i++) if (!now!.has(was[i])) return false;
  return true;
}
function sameRooms(was: readonly string[], now: readonly string[]): boolean {
  if (was.length !== now.length) return false;
  for (let i = 0; i < was.length; i++) if (was[i] !== now[i]) return false;
  return true;
}

function cacheFor(z: ZoneDO): Cache {
  const world = z.world!;
  const flood = floodShutRooms(z);
  let c = caches.get(z);
  if (!c || c.exits !== world.exits || c.version !== z.exitsVersion || !sameDoors(c.doors, z.openDoors) || !sameRooms(c.flood, flood)) {
    const index = new Map<string, number>();
    const at = (id: string) => { if (!index.has(id)) index.set(id, index.size); };
    for (const id of world.rooms?.keys() ?? []) at(id);
    for (const [from, list] of world.exits) for (const e of list as Row[]) { at(from); at(e.to_room); }
    const rev: Cache["rev"] = Array.from({ length: index.size }, () => []);
    for (const [from, list] of world.exits) for (const e of list as Row[]) rev[index.get(e.to_room)!].push({ fi: index.get(from)!, lock: e.key_item ? `${from}:${e.dir}` : undefined, crawl: !!e.crawl });
    let counts = totals.get(z);
    if (!counts) { counts = { builds: 0, allocated: 0, reused: 0 }; totals.set(z, counts); }
    counts.builds++;
    c = { version: z.exitsVersion, doors: [...(z.openDoors ?? [])], flood: flood.slice(), exits: world.exits, rev, index, dists: new Map(), rowBytes: index.size * Int16Array.BYTES_PER_ELEMENT, queue: [], shut: new Uint8Array(index.size), totals: counts };
    caches.set(z, c);
  }
  return c;
}

function steps(ix: Map<string, number>, arr: Int16Array, id: string): number {
  const i = ix.get(id);
  return i === undefined || arr[i] === UNREACHED ? Number.POSITIVE_INFINITY : arr[i];
}

/** Steps from `a` to `b` by ways this creature may take (Infinity if none). */
export function routeDist(z: ZoneDO, creature: Creature, a: string, b: string): number {
  if (a === b) return 0;
  const fits = fitsCrawl(z, creature), swims = breathesWater(creature), lake = SWIMS.has(creature.templateId) || iced(z), // on the lake: only what lives on it, till it freezes
    path = SWIMS.has(creature.templateId) || !damStands(z); // ...and the path the heapers' dam has put under it
  const cache = cacheFor(z);
  const ix = cache.index, bi = ix.get(b);
  if (bi === undefined) return Number.POSITIVE_INFINITY; // no way leads to a place that is not there
  const rat = goesRound(creature.templateId, b); // round Unthank's houses, as its steps go
  const key = bi * 32 + (rat ? 16 : 0) + (fits ? 8 : 0) + (swims ? 4 : 0) + (lake ? 2 : 0) + (path ? 1 : 0);
  let arr = cache.dists.get(key);
  if (!arr) {
    // Only numbers escape this synchronous walk. Reuse the oldest buffer
    // once it drops out of the cache, and the same queue for every target.
    if (cache.dists.size >= MAX_KEPT) {
      const oldest = cache.dists.keys().next().value!;
      arr = cache.dists.get(oldest)!;
      cache.dists.delete(oldest);
      cache.totals.reused++;
    } else {
      arr = new Int16Array(ix.size);
      cache.totals.allocated += arr.byteLength;
    }
    arr.fill(UNREACHED);
    // walked backwards from the target: every room that has a legal step into one
    // already counted is one further
    const { queue: q, shut, rev } = cache;
    const close = (r: string): void => { const i = ix.get(r); if (i !== undefined) shut[i] = 1; };
    if (!swims) cache.flood.forEach(close); // no way through a room full to the roof
    if (!lake) LAKE_ROOMS.forEach(close);
    if (!path) DAM_DROWNS.forEach(close);
    HOUSES.forEach(close); // round a house, never through it
    if (rat) NO_RATS.forEach(close);
    arr[bi] = 0;
    if (!shut[bi]) {
      q[0] = bi;
      let tail = 1;
      for (let h = 0; h < tail; h++) {
        const to = q[h], next = arr[to] + 1, ways = rev[to];
        for (let i = 0; i < ways.length; i++) {
          const way = ways[i], fi = way.fi;
          if (arr[fi] !== UNREACHED || shut[fi]) continue;
          if ((way.crawl && !fits) || (way.lock !== undefined && !z.openDoors?.has(way.lock))) continue;
          arr[fi] = next;
          q[tail++] = fi;
        }
      }
    }
    shut.fill(0);
    cache.dists.set(key, arr);
  }
  const d = steps(ix, arr, a);
  if (d !== Number.POSITIVE_INFINITY) return d;
  // standing in a flooded room itself: it may always come out, so count from the ways out
  if (HOUSES.has(a) || (rat && NO_RATS.has(a)) || (!lake && LAKE_ROOMS.has(a)) || (!path && DAM_DROWNS.has(a)) || (!swims && cache.flood.includes(a))) {
    let best = Number.POSITIVE_INFINITY;
    for (const e of (z.world!.exits.get(a) ?? []) as Row[]) {
      if ((e.key_item && !z.openDoors?.has(`${a}:${e.dir}`)) || (e.crawl && !fits)) continue;
      best = Math.min(best, steps(ix, arr, e.to_room) + 1);
    }
    return best;
  }
  return Number.POSITIVE_INFINITY;
}

/** What the kept routes hold, in bytes (the memory test reads it). */
export function routeCacheBytes(z: ZoneDO): number {
  // Every row is sized from the same immutable graph index.
  const c = caches.get(z);
  return c ? c.dists.size * c.rowBytes : 0;
}

export function routeMemoryStats(z: ZoneDO) {
  const t = totals.get(z);
  return {
    routeRows: caches.get(z)?.dists.size ?? 0, routeBytes: routeCacheBytes(z),
    routeBuilds: t?.builds ?? 0, routeAllocBytes: t?.allocated ?? 0, routeReuses: t?.reused ?? 0,
  };
}
