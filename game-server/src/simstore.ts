// The sim's bed: a handful of category blobs (rome, 2026-07-18).
//
// THIRD SHAPE. First the whole world slept in ONE storage value ("sim") —
// killed by the storage.put 128KiB single-value cap. Then one row per
// creature / per floor-room / per meta singleton (the SQL-rows ship,
// e1537f7) — which broke the OTHER ceiling: Cloudflare bills rows_written
// by ROW COUNT, not bytes, so a living world writing a handful of changed
// rows every flush blew the daily allowance. The blob was cheap on the
// billed metric; the rows were scalable. This is the middle path that is
// both: category rows in the same sim_kv table —
//   b:creatures — every creature, one JSON array (sorted by id)
//   b:ground    — every room's floor state, one JSON object (sorted rooms)
//   b:walk:<pk> — one player's recent exploration, older blocks in b:walkpart: (was
//                 b:walked, every player in one object, until 2026-11-05)
//   b:groups    — pack territories, lost ground and group tallies
//   b:meta      — the remaining world fields, including settlement receipts
// A save re-serializes each category and writes ONLY the dirty blobs: a
// beat of creature churn is 1 row written, not one per mob. Steady state
// lands at ~1-2 rows a flush + a size that no longer matters (each blob
// sits ~2-25KB; sql.exec rows take far more than storage.put's 128KiB ever
// did, we warn loudly at 64KB, and the designed escape — splitting
// b:creatures by zone — lands long before any wall).
//
// Shape discipline: this file converts SimState <-> storage and NOTHING
// else. zone.ts builds the exact same SimState it always built and hydrates
// from the exact same shape — only where it sleeps changed. MIGRATION IS
// IN PLACE, NO RESEED: loadSim prefers the b:* blobs; finding only the old
// per-row keys (c:/r:/m:) it hydrates from those, and the FIRST save writes
// the four blobs and deletes every stale per-row key in the same
// transaction — so the conversion commits whole or not at all, and a crash
// before it leaves the old rows loadable. (The ancient one-blob "sim" value
// is still upstream of us: zone.ts falls back to it when loadSim returns
// null, and the first save converts that world the same way.)
//
// Write economics (rows_written is the billed metric): a naive diff would
// rewrite b:creatures every tick (hunger creeps each beat) and b:meta every
// save (savedAt moves by definition). So:
//   • Creature dirt is judged on a STABLE serialization that ignores the
//     churn fields (hunger, wander/thirst/sleep clocks) — the blob writes
//     when something that MATTERS moved (room, hp, wounds, target kin,
//     carried loot), and every creature's churn rides along whenever it
//     does.
//   • Meta dirt likewise ignores savedAt and arrivals (they move every
//     beat by nature); those ride along on any real meta change, and a
//     60s throttle writes them anyway so savedAt staleness stays ≤~1min —
//     catch-up re-sims from savedAt at the sim's own granularity.
//   • A full flush every 20 minutes writes all four anyway, so nothing
//     stays stale past that whatever the diff thinks.
import type { SimState, Creature, Trace, GroundInstance } from "./zone-types";
import { hashSeed } from "./zone-util";

// saveSim consumes live maps synchronously. Hydration and legacy callers
// continue to use SimState. Only the private buckets are ever sorted.
type SpawnList = string[] | Set<string>;
type FloorMetadata = "groundCond" | "groundTorch" | "groundLore" | "groundRolled" | "groundHeart" | "groundStack";
type Entries<T> = Map<string, T> | Record<string, T>;
export type SaveState = Omit<SimState, "creatures" | "ground" | "groundInstances" | "traces" | FloorMetadata | SeedField> & {
  [K in FloorMetadata]?: Entries<NonNullable<SimState[K]>[string]>;
} & {
  placedSpawns?: SpawnList;
  seededDens?: SpawnList;
  creatures: Creature[] | Map<string, Creature>;
  ground: SimState["ground"] | Map<string, string[]>;
  groundInstances?: SimState["groundInstances"] | Map<string, GroundInstance[]>;
  traces: SimState["traces"] | Map<string, Trace[]>;
};

const META_THROTTLE_MS = 60_000; // churn (savedAt/arrivals, and the walk blob) lands at most once a minute (riding sooner on any real change)
const FULL_FLUSH_MS = 20 * 60_000; // all four blobs land at least this often — the safety net under the diff

// The creature churn fields: real state, but drifting every beat — excluded
// from the dirt judgement, carried along in every actual write, and never
// stale past the full flush. (Restart staleness is repaired by catchUp
// anyway: hunger and wander clocks re-advance from savedAt.)
const VOLATILE = new Set(["hunger", "nextWanderAt", "thirstAt", "forageFrom", "huntRestUntil", "refusedWater", "sleepUntil", "repositionAt", "murmuredAt", "danceUntil", "lastBlowAt", "blownUntil", "dazedUntil", "fatigue", "openUntil", "turnHp", "groundedUntil", "roundFor", "roundAt", "flightRestUntil", "eatSayAt"]);
// The meta churn fields: same idea at the singleton level. savedAt moves
// every save by definition; arrivals shifts every beat.
const CHURN_META = new Set(["savedAt", "creaturesAt", "arrivals", "herds", "condTrack", "deathsOwed", "theftsOwed", "giftsOwed"]);
// THE SETTLEMENT RECEIPTS (settle.ts) are churn in one direction only. A receipt
// ARRIVING must be on disk before its D1 payment, so a new one always writes meta
// (owedNew below). One LEAVING never writes on its own: it rides the next meta
// write, and a restart before that replays it against its guard and pays nothing
// twice. Its retry counters never need the disk at all.
function owedIds(state: SaveState): string[] {
  return [...(state.deathsOwed ?? []).map((d) => "d:" + d.id), ...(state.theftsOwed ?? []).map((t) => "t:" + t.row), ...(state.giftsOwed ?? []).map((g) => "g:" + g.id)];
}

// The blob keys. Everything else found in sim_kv is a stale row from an
// older shape, swept on the first save.
// b:creatures was ONE row holding every creature in the world, which meant one
// wolf changing rooms in the wood rewrote the fortress, the deep and the
// warrens along with it. That was correct while the world was 110 rooms and it
// stopped being correct at 512: measured, a creature carrying a grudge, a home
// and a thirst clock serialises to ~330 bytes, so the 64KB warn below lands
// near 270 creatures and the world already stands at ~224 — with the Crossing
// (~100 mobs) and the mountain (~300) still to come.
//
// THE SPLIT, which this file has been promising in its own header since the
// rows ship: one blob PER SHARD, keyed b:creatures:<shard>. The caller decides
// what a shard is (zone.ts hands over its band) — this file still knows nothing
// about rooms or regions, which is the shape discipline it has always kept.
//
// Check every shard against its committed fields. Only changed shards need
// a new snapshot and a serialized row, except during a full flush.
const B_CREATURES = "b:creatures";           // the pre-split single blob: read once at the crossover, then swept
const B_CREATURES_PREFIX = "b:creatures:";   // ...and this is what replaces it
const B_GROUND = "b:ground";                 // the pre-split single floor blob: read once at the crossover, then swept
// THE FLOOR SPLIT (2026-11-27). b:ground held every room's floor in one row,
// 105KB on prod, so a hare's tracks in the wood rewrote the cave's, the
// mountain's and every dropped stick in the world, and a beat that wrote it
// beside an 82KB b:meta was caught at 3.1s. Start with the caller's room
// shard and split only the Wood's floor further. Its creatures and their
// catch-up clocks keep their single "wood" shard.
const B_GROUND_PREFIX = "b:ground:";
// Keep slot zero at the original rowid. Across regions an equal-distance
// clue goes to the first room scanned, so moving the Wood changes the clue.
const WOOD_FLOOR = B_GROUND_PREFIX + "wood";
const WOOD_KEYS = [WOOD_FLOOR, WOOD_FLOOR + ":1", WOOD_FLOOR + ":2", WOOD_FLOOR + ":3"];
const isWoodFloor = (k: string) => WOOD_KEYS.includes(k);
const isGroundShard = (k: string) => k.startsWith(B_GROUND_PREFIX);
// The high two bits give four stable buckets even as rooms fill and empty.
function groundKey(shard: string, roomId: string): string {
  return shard === "wood" ? WOOD_KEYS[hashSeed(roomId) >>> 30] : B_GROUND_PREFIX + shard;
}

const B_META = "b:meta";
const B_GROUPS = "b:groups";
// THE WALK SPLIT (2026-08-25). walked/wallMarks are the two per-player room
// sets — every room a player has been SEEN to stand in, and the gatehouse
// wall's evidence. Neither is ever pruned (that is the design: the record
// keeps until the world reseeds), so they grow toward the size of the world
// PER PLAYER. Left inside b:meta they made every step into new ground rewrite
// the whole singleton blob — measured ~126KB, serialised twice, at p90 900ms
// against a 2s tick. They now live in their own blob, written churn-throttled
// like savedAt (at most once a minute, riding sooner on the full flush). A
// crash inside that window loses at most a minute of the walk — testimony,
// re-earned by re-walking, the same law arrivals already keeps.
//
// ROLLBACK NOTE, deliberate: unlike the creatures split there is NO shadow
// for the walk. A rollback across this ship loses the walk records (the old
// build reads b:meta and no longer finds them there once the first save
// strips them). That is a known, accepted cost — the walk feeds only the
// wall's carve, nothing mechanical — and the shadow's own header says to
// remove it as soon as rollback is not a thing; a second shadow for lore is
// weight, not safety.
const B_WALKED = "b:walked";
// Keep the original key and insertion order for each player's recent rooms.
// Each list spills independently so clearing a trail cannot shift the wall.
const B_WALK_PREFIX = "b:walk:", B_PART = "b:walkpart:";
const WALK_BLOCK = 512; // persisted format; full blocks precede the tail
const WALK_FIELDS = ["walked", "wallMarks", "trail"] as const;
type WalkField = typeof WALK_FIELDS[number];
const walkPart = (pk: string, field: WalkField, index: number) => B_PART + field + ":" + index + ":" + pk;
const isWalkShard = (k: string) => k.startsWith(B_WALK_PREFIX) || k.startsWith(B_PART);
const rowLabel = (k: string) => isWalkShard(k) ? (k.startsWith(B_PART) ? "b:walkpart" : "b:walk") : k;
const isCreatureShard = (k: string) => k.startsWith(B_CREATURES_PREFIX);
// A row this store owns and must never sweep as a stray. b:walked is not one
// any more: it is the pre-split shape, swept at the crossover.
// b:ground is not one either since the floor split: swept at its crossover.
// Permanent spawn history. The combined predecessor is read once and
// swept as a legacy key in the transaction that stores both arrays.
const B_SEEDED = "b:seeded";
const SEEDS = { placedSpawns: "b:placedSpawns", seededDens: "b:seededDens" } as const;
const seedFields = ["placedSpawns", "seededDens"] as const;
type SeedField = typeof seedFields[number];
// EACH COUNTRY'S JOB BOARD, A ROW EACH (2026-12-06): b:jobs:<country>, written only
// when that board changes, so who took what off it never rewrites the world's meta.
const B_JOBS_PREFIX = "b:jobs:";
const isJobShard = (k: string) => k.startsWith(B_JOBS_PREFIX);
function jobBlobs(state: SaveState): Map<string, string> {
  const boards = (state.jobBoards ?? {}) as Record<string, unknown>;
  const out = new Map<string, string>();
  for (const key of Object.keys(boards).sort()) out.set(B_JOBS_PREFIX + key, JSON.stringify(boards[key]));
  return out;
}
/** What players have made of the places they can change (country.ts), a row to itself. */
const B_COUNTRY = "b:country";
const isOurs = (k: string) => k === B_COUNTRY || k === B_GROUPS || k === B_META || k === SEEDS.placedSpawns || k === SEEDS.seededDens || isWalkShard(k) || isCreatureShard(k) || isGroundShard(k) || isJobShard(k);
// Where a creature with no shard goes. Only reachable if a caller passes no
// sharder at all (tests, or a future caller that does not care) — the world
// then behaves exactly as it did before the split, in one blob.
const SHARD_FALLBACK = "world";
// THE ROLLBACK SHADOW IS GONE (2026-11-10). From the creature split (July)
// until now the whole population was also written under the old single key on
// every full flush, about 292KB every twenty minutes, so that a build from
// before the split could be redeployed and still find its creatures. Nobody
// rolls back that far any more. The old key is now a stray like any other: the
// first save after a load sweeps it. A build from before the split, redeployed
// against this storage, would wake to no creatures: that is a re-seed.

// Every field of SimState that isn't creatures or per-room floor state must
// be listed here — the meta blob holds exactly these. COMPLETENESS IS
// COMPILE-CHECKED: the guards below refuse to build if a SimState field is
// neither ground/creature-handled nor in this list — so "we added a sim
// field and the store silently forgets it on restart" is a tsc error, not a
// haunting.
type PerBlobField = "creatures" | "ground" | "groundInstances" | "groundCond"
  | "groundLore" | "groundRolled" | "groundHeart" | "groundStack" | "groundTorch" | "traces"
  | "walked" | "wallMarks" | "trail" | "placedSpawns" | "seededDens" | "jobBoards" | "country" | "groups";
type MetaField = Exclude<keyof SimState, PerBlobField>;
const META_FIELDS = [
  "gateDelivery", "deathsOwed", "theftsOwed", "giftsOwed",
  "savedAt", "creaturesAt", "regrow", "roamRocks", "roamedGround", "finds", "nextFindAt", "ownUntil", "altarHearts", "gibbetCut", "arrivals", "herds", "conditions", "condTrack", "openDoors", "doorCloseAt", "fenceOut", "fenceMats", "glut", "nextGlutAt",
  "bloodOn", "nextStoneAt", "nextBrandAt", "nextSmokeTorchAt", "nextCarrionAt", "rot", "inGatehouse", "inDen", "board", "stoneNames",
  "campfires", "cacheSpent", "cacheRoom", "nextSurfaceAt", "events", "fishStock", "works", "nextWorksAt", "gateWear", "nextChainmanAt", "snowUntil", "snowLow",
  "nests", "nextFenceChurnAt", "keeperBowl",
  "legacyCargoChecked", "jobsTaken",
] as const satisfies readonly MetaField[];
// Errors when a MetaField is missing from META_FIELDS (the type collapses to
// the missing names instead of `true`, and `true` no longer assigns).
type MissingMeta = Exclude<MetaField, (typeof META_FIELDS)[number]>;
const _metaComplete: MissingMeta extends never ? true : MissingMeta = true;
void _metaComplete;

// Counts UTF-16 code units of newly encoded row payloads, including clean
// comparisons and retries. Never keep the JSON, a row key or a player ID.
function volumeCounters() {
  return {
    jsonCreatureChars: 0, jsonGroundChars: 0, jsonMetaChars: 0, jsonGroupChars: 0,
    jsonSpawnChars: 0, jsonExploreChars: 0, jsonJobChars: 0, jsonCountryChars: 0,
    wroteCreatureChars: 0, wroteGroundChars: 0, wroteMetaChars: 0, wroteGroupChars: 0,
    wroteSpawnChars: 0, wroteExploreChars: 0, wroteJobChars: 0, wroteCountryChars: 0,
  };
}

export interface SimCache {
  volume: ReturnType<typeof volumeCounters>;
  // Local counters only. No extra serialization, reads or persisted fields.
  savedRows: number;
  savedChars: number;
  fullFlushes: number;
  // One comparison value per committed row. Snapshots report the
  // committed JSON length (including creature clocks) for the size counter.
  vals: Map<string, string | FieldSnapshot>;
  metaWroteAt: number; // ms b:meta last landed — the savedAt/arrivals churn throttle
  walkedWroteAt: number; // ms b:walked last landed — the walk churn throttle (0 = never, so a crossover's first write is never swallowed)
  lastFullFlushAt: number;
  // ROLLBACK COMPATIBILITY (2026-12-01). True only while preparing a downgrade to a
  // build from before the seed split (b057046): the ledgers ride inside b:meta,
  // where that build reads them, and all standalone rows are deleted in the same transaction,
  // so its stray sweep has nothing to take. Set from env SIM_LEDGERS_IN_META=1.
  ledgersInMeta?: boolean;
  damagedWalks?: Set<string>; // keep every on-disk row of these players untouched
  walksTogether?: boolean; // temporary downgrade to the single-row format
  walksFolded?: boolean;
  groupsInMeta?: boolean;
  groupsFolded?: boolean;
  checkedGroups?: SimState["groups"];
  checkedRevision?: number;
  foldTold?: boolean; // the fold's line has been logged for this load (once is enough)
  // WHEN EACH CREATURE SHARD LAST LANDED (B50). A shard's hunger and clocks are
  // churn, written only when the shard changes or on the 20-minute flush, while
  // savedAt lands every minute: so a restart could hydrate creatures up to 20
  // minutes stale and replay only the last minute. Meta carries these times, and
  // the catch-up charges each shard from its own.
  creaturesAt?: Record<string, number>;
  creatureOrder?: Map<string, CreatureOrder>;
  floor?: FloorEntries; // each room's floor entry, kept between saves (groundBuckets)
  laidOnDisk?: Partial<Record<SeedField, string[]>>; // input order of committed lists
  owedOnDisk?: Set<string>; // the settlement receipts the last meta write held (owedIds)
}

export function newCache(): SimCache {
  return { volume: volumeCounters(), vals: new Map(), metaWroteAt: 0, walkedWroteAt: 0, lastFullFlushAt: 0, savedRows: 0, savedChars: 0, fullFlushes: 0 };
}

export function ensureTable(storage: DurableObjectStorage): void {
  storage.sql.exec("CREATE TABLE IF NOT EXISTS sim_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
}

// ---- serialization: SimState -> the four blobs ----
// Everything is written in a canonical order (creatures sorted by id, rooms
// and their item maps sorted by key, meta in META_FIELDS order) so the same
// world always serializes to the same string — the dirt judgement is a plain
// string compare, and a mere Map-insertion-order shuffle never buys a write.

function byId(a: Creature, b: Creature): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Bucket the population by shard. Deterministic: the same world always
 *  produces the same buckets, and each bucket serialises in id order, so the
 *  comparison follows the same order as the committed shard. */
function shardCreatures(creatures: SaveState["creatures"], shardOf?: (c: Creature) => string): Map<string, Creature[]> {
  const out = new Map<string, Creature[]>();
  creatures.forEach(c => {
    const key = (shardOf ? shardOf(c) : SHARD_FALLBACK) || SHARD_FALLBACK;
    let list = out.get(key);
    if (!list) { list = []; out.set(key, list); }
    list.push(c);
  });
  return out;
}

// Only retain IDs and positions. Never reuse a creature or infer that its
// contents are unchanged. Recompute membership on every save, including
// moves across shard boundaries, and preserve the input order of equal IDs.
interface CreatureOrder { ids: string[]; positions: number[] }
function sortedPositions(list: Creature[], orders: Map<string, CreatureOrder>, shard: string): number[] {
  const old = orders.get(shard);
  if (old && old.ids.length === list.length) {
    let i = 0;
    while (i < list.length && old.ids[i] === list[i].id) i++;
    if (i === list.length) return old.positions;
  }
  const ids = list.map(c => c.id);
  const positions = list.map((_, i) => i).sort((a, b) => byId(list[a], list[b]));
  orders.set(shard, { ids, positions });
  return positions;
}

// One room's floor, bundled: items, instanced journals, wear/lore/heart-age
// (their "itemId@roomId" keys split per room), the burning ground torch, and
// the room's traces. Absent when the room holds nothing at all.
interface RoomBundle {
  g?: string[]; // plain ground items
  i?: GroundInstance[]; // instanced (journals)
  c?: Record<string, number>; // itemId -> condition
  l?: Record<string, string>; // itemId -> loreId
  r?: Record<string, string>; // itemId -> rolled_traits (099)
  h?: Record<string, number>; // itemId -> heart cut-time
  s?: Record<string, { c?: number; l?: string; r?: string; h?: number }[]>; // itemId -> the copies under the top one (B26)
  t?: number; // a torch burning on the floor, until (ms)
  tr?: Trace[]; // traces
}

// Scratch only, never a committed comparison. Reuse the sorted room maps
// while the complete sequence of source keys matches. Refresh EVERY value,
// including replacement stacks and zero condition, before exposing any map.
interface ItemGrouping<T> {
  slots: { key: string; item: string; target: Record<string, T> }[];
  rooms: Map<string, Record<string, T>>;
}
function byRoom<T>(rec: Entries<T> | undefined, prior?: ItemGrouping<T>): ItemGrouping<T> | undefined {
  if (!rec || (rec instanceof Map && !rec.size)) return;
  if (prior) {
    let i = 0, matches = true;
    eachEntry(rec, (value, key) => {
      if (!matches) return;
      const slot = prior.slots[i++];
      if (!slot || slot.key !== key) { matches = false; return; }
      slot.target[slot.item] = value;
    });
    if (matches && i === prior.slots.length) return prior;
  }
  const rooms = new Map<string, Record<string, T>>();
  const slots: ItemGrouping<T>["slots"] = [];
  eachEntry(rec, (value, key) => {
    const at = key.lastIndexOf("@");
    if (at < 0) return;
    const id = key.slice(at + 1), item = key.slice(0, at);
    let target = rooms.get(id);
    if (!target) rooms.set(id, target = Object.create(null) as Record<string, T>);
    target[item] = value;
    slots.push({ key, item, target });
  });
  if (!slots.length) return;
  // Keep the same target objects as the slots. Canonicalize once per
  // membership change, including when source insertion order changes.
  rooms.forEach(target => {
    const keys = Object.keys(target);
    if (keys.length < 2) return;
    for (const item of keys.sort()) {
      const value = target[item];
      delete target[item];
      target[item] = value;
    }
  });
  return { slots, rooms };
}

// Track and item fields mutate in place. Compare primitive values with the
// last committed row, never object identities or a potentially colliding hash.
// Arrays are delimited by symbols. Objects start with their ordered list of
// keys, followed by exactly that many values. No live containers are retained.
const ARRAY_START = Symbol(), END = Symbol();
interface FieldSnapshot {
  length: number;
  fields: readonly unknown[]; // for floors, the ordered room keys
  blocks?: readonly FieldSnapshot[]; // ordered floor or creature blocks
}

function sameKeys(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Keep one scratch key list per nesting depth. Share exact layouts across
// shards built in this load/save, not across worlds. Limit the search for
// unusual records: missing a reuse costs space but never changes equality.
class Layouts {
  scratch: string[][] = [];
  private bySize = new Map<number, string[][]>();

  intern(keys: string[], prior: unknown): string[] {
    // A value-only change can keep the same layout across many saves.
    if (Array.isArray(prior) && sameKeys(keys, prior)) return prior;
    let choices = this.bySize.get(keys.length);
    if (!choices) this.bySize.set(keys.length, choices = []);
    for (const layout of choices) if (sameKeys(keys, layout)) return layout;
    const layout = keys.slice();
    if (choices.length < 8) choices.push(layout);
    return layout;
  }
}

// Use the previous block as a sizing and key-layout hint.
// Copy privately: a failed transaction must leave every prior field intact.
function snapshot(data: Creature[] | Record<string, unknown> | NonNullable<SimState["groups"]>, length: number,
    layouts: Layouts, previous?: FieldSnapshot, first = 0, roomIds?: readonly string[], positions?: readonly number[]): FieldSnapshot {
  const fields = previous?.fields.slice() ?? [];
  let at = 0;
  function append(value: unknown, depth: number, creature = false): void {
    if (value === null || typeof value !== "object") { fields[at++] = value; return; }
    if (Array.isArray(value)) {
      fields[at++] = ARRAY_START;
      for (let i = 0; i < value.length; i++) append(value[i], depth + 1);
      fields[at++] = END;
      return;
    }
    const record = value as Record<string, unknown>;
    const slot = at++;
    const keys = layouts.scratch[depth] ??= [];
    let count = 0;
    for (const key in record) {
      if ((creature && VOLATILE.has(key)) || !Object.hasOwn(record, key)) continue;
      const child = record[key];
      if (child === undefined) continue;
      keys[count++] = key;
      append(child, depth + 1);
    }
    if (keys.length !== count) keys.length = count;
    fields[slot] = layouts.intern(keys, fields[slot]);
  }
  // Only a creature's own clock fields are volatile. Its nested records
  // and the entire floor (including item stacks) compare every field.
  if (Array.isArray(data)) {
    const end = Math.min(first + CREATURE_BLOCK, data.length);
    for (let i = first; i < end; i++) append(data[positions ? positions[i] : i], 0, true);
  } else if (roomIds) {
    const end = Math.min(first + FLOOR_BLOCK, roomIds.length);
    for (let i = first; i < end; i++) append((data as Record<string, unknown>)[roomIds[i]], 0);
  } else append(data, 0);
  // This array is private to the pending write. Drop stale references
  // directly instead of copying every field again when the row changes size.
  fields.length = at;
  return { length, fields };
}

// Walk the live fields without allocating a second snapshot. Stop at the
// first difference. Optional properties set to undefined are absent on disk.
function matchFields(fields: readonly unknown[], at: number, value: unknown, creature = false): number {
  if (value === null || typeof value !== "object") return fields[at] === value || (value !== value && fields[at] !== fields[at]) ? at + 1 : -1; // NaN is itself, or it would be written every save
  if (Array.isArray(value)) {
    if (fields[at++] !== ARRAY_START) return -1;
    for (let i = 0; i < value.length; i++) {
      at = matchFields(fields, at, value[i]);
      if (at < 0) return -1;
    }
    return fields[at] === END ? at + 1 : -1;
  }
  const keys = fields[at++];
  if (!Array.isArray(keys)) return -1;
  const record = value as Record<string, unknown>;
  let count = 0;
  for (const key in record) {
    if ((creature && VOLATILE.has(key)) || !Object.hasOwn(record, key)) continue;
    const child = record[key];
    if (child === undefined) continue;
    if (keys[count++] !== key) return -1;
    if (child === fields[at]) at++;
    else {
      at = matchFields(fields, at, child);
      if (at < 0) return -1;
    }
  }
  return count === keys.length ? at : -1;
}

// Keep the on-disk shard whole. Rebuild only changed stretches of its
// comparison data, checking every field even when the IDs are unchanged.
const CREATURE_BLOCK = 16;
function creatureSnapshot(list: Creature[], layouts: Layouts, prior?: FieldSnapshot, positions?: readonly number[]): FieldSnapshot {
  const count = Math.ceil(list.length / CREATURE_BLOCK);
  const old = prior?.blocks;
  let next = old?.length === count ? undefined : old?.slice(0, count) ?? [];
  for (let index = 0; index < count; index++) {
    const start = index * CREATURE_BLOCK;
    const block = old?.[index];
    if (block) {
      let at = 0;
      const end = Math.min(start + CREATURE_BLOCK, list.length);
      for (let i = start; i < end && at >= 0; i++) at = matchFields(block.fields, at, list[positions ? positions[i] : i], true);
      if (at === block.fields.length) continue;
    }
    next ??= old!.slice();
    next[index] = snapshot(list, 0, layouts, block, start, undefined, positions);
  }
  return next ? { length: 0, fields: [], blocks: next } : prior!;
}

// Read live maps and legacy records without copying. Zero is a valid gear condition.
function eachEntry<T>(source: Entries<T> | undefined, visit: (value: T, id: string) => void): void {
  if (!source) return;
  if (source instanceof Map) source.forEach(visit);
  else for (const id in source) if (Object.hasOwn(source, id)) visit(source[id], id);
}

/** The floor as the last save laid it out, to be filled in again by the next. */
interface FloorEntries {
  conditions?: ItemGrouping<number>;
  lore?: ItemGrouping<string>;
  rolls?: ItemGrouping<string>;
  hearts?: ItemGrouping<number>;
  stacks?: ItemGrouping<NonNullable<RoomBundle["s"]>[string]>;
  save: number;
  rooms: Map<string, { save: number; shard: string; key: string; b: RoomBundle }>;
  buckets: Map<string, Record<string, RoomBundle>>;
}
const newFloor = (): FloorEntries => ({ save: 0, rooms: new Map(), buckets: new Map() });

// A bucket's own room keys never change after construction. Membership
// changes replace the bucket. Cache JS enumeration order (including numeric
// keys), but always compare every live bundle and its nested values.
const bucketKeys = new WeakMap<Record<string, RoomBundle>, string[]>();
function roomKeys(rooms: Record<string, RoomBundle>): string[] {
  let keys = bucketKeys.get(rooms);
  if (!keys) bucketKeys.set(rooms, keys = Object.keys(rooms));
  return keys;
}

// Keep the disk row intact. Split only the in-memory comparison into
// small immutable blocks so a single footprint needn't copy a whole shard.
// The first mismatch gets a private block list, published only on commit.
const FLOOR_BLOCK = 16;
function floorSnapshot(rooms: Record<string, RoomBundle>, layouts: Layouts, prior?: FieldSnapshot): FieldSnapshot {
  const ids = roomKeys(rooms);
  const old = prior?.blocks && sameKeys(ids, prior.fields as string[]) ? prior.blocks : undefined;
  let next: FieldSnapshot[] | undefined = old ? undefined : [];
  for (let start = 0, index = 0; start < ids.length; start += FLOOR_BLOCK, index++) {
    const block = old?.[index];
    if (block) {
      let at = 0;
      const end = Math.min(start + FLOOR_BLOCK, ids.length);
      for (let i = start; i < end && at >= 0; i++) at = matchFields(block.fields, at, rooms[ids[i]]);
      if (at === block.fields.length) continue;
    }
    next ??= old!.slice();
    next[index] = snapshot(rooms, 0, layouts, block, start, ids);
  }
  return next ? { length: 0, fields: ids, blocks: next } : prior!;
}

function groundBuckets(state: SaveState, floor: FloorEntries, shardOfRoom?: (roomId: string) => string): Map<string, Record<string, RoomBundle>> {
  // EVERY ROOM KEEPS ITS ENTRY from save to save and is filled in again
  // (2026-12-24): most saves find the same rooms holding something, and laying
  // every floor in the world out afresh was half of what a save threw away.
  // The entries are the live world, never what is on disk; that is compared
  // with the committed rows as before. Every field is always there, in this
  // order, and an empty one is undefined, which neither the row nor the
  // comparison sees.
  const n = ++floor.save;
  const at = (roomId: string): RoomBundle => {
    let s = floor.rooms.get(roomId);
    if (!s) floor.rooms.set(roomId, s = { save: 0, shard: "", key: "", b: { g: undefined, i: undefined, c: undefined, l: undefined, r: undefined, h: undefined, s: undefined, t: undefined, tr: undefined } });
    if (s.save !== n) {
      s.save = n;
      const b = s.b;
      b.g = b.i = b.c = b.l = b.r = b.h = b.s = b.t = b.tr = undefined;
      const shard = shardOfRoom?.(roomId) || SHARD_FALLBACK;
      if (s.shard !== shard) { s.shard = shard; s.key = groundKey(shard, roomId); }
    }
    return s.b;
  };
  eachEntry(state.ground, (v, id) => { if (v?.length) at(id).g = v; });
  eachEntry(state.groundInstances, (v, id) => { if (v?.length) at(id).i = v; });
  (floor.conditions = byRoom(state.groundCond, floor.conditions))?.rooms.forEach((v, id) => { at(id).c = v; });
  (floor.lore = byRoom(state.groundLore, floor.lore))?.rooms.forEach((v, id) => { at(id).l = v; });
  (floor.rolls = byRoom(state.groundRolled, floor.rolls))?.rooms.forEach((v, id) => { at(id).r = v; });
  (floor.hearts = byRoom(state.groundHeart, floor.hearts))?.rooms.forEach((v, id) => { at(id).h = v; });
  (floor.stacks = byRoom(state.groundStack, floor.stacks))?.rooms.forEach((v, id) => { at(id).s = v; });
  eachEntry(state.groundTorch, (v, id) => { if (v) at(id).t = v; });
  eachEntry(state.traces, (v, id) => { if (v?.length) at(id).tr = v; });

  // A row whose rooms are the ones it had is left as it lies. One that gained
  // or lost a room is laid out again, in room order.
  // First verify membership against the actual buckets. Only count rooms
  // by shard when membership changed. The total detects removals even
  // after an interrupted save, and the identity test catches replacements.
  let changed = false;
  floor.rooms.forEach((s, roomId) => {
    if (s.save !== n) { floor.rooms.delete(roomId); return; } // bare now: its row comes up short below
    if (floor.buckets.get(s.key)?.[roomId] !== s.b) changed = true;
  });
  let priorCount = 0;
  floor.buckets.forEach(rooms => { priorCount += roomKeys(rooms).length; });
  if (!changed && priorCount === floor.rooms.size) return floor.buckets;

  const held = new Map<string, number>(), stale = new Set<string>();
  floor.rooms.forEach((s, roomId) => {
    held.set(s.key, (held.get(s.key) ?? 0) + 1);
    if (floor.buckets.get(s.key)?.[roomId] !== s.b) stale.add(s.key);
  });
  floor.buckets.forEach((rooms, key) => {
    const had = roomKeys(rooms).length;
    if (had !== (held.get(key) ?? 0)) stale.add(key);
  });
  const ids = new Map<string, string[]>();
  floor.rooms.forEach((s, roomId) => {
    if (!stale.has(s.key)) return;
    const l = ids.get(s.key);
    if (l) l.push(roomId); else ids.set(s.key, [roomId]);
  });
  const rows: { key: string; first: string; rooms: Record<string, RoomBundle> }[] = [];
  const first = (rooms: Record<string, RoomBundle>): string => roomKeys(rooms)[0] ?? "";
  held.forEach((_, key) => {
    let rooms = floor.buckets.get(key);
    if (!rooms || stale.has(key)) {
      rooms = Object.create(null) as Record<string, RoomBundle>;
      for (const id of ids.get(key)!.sort()) rooms[id] = floor.rooms.get(id)!.b;
    }
    rows.push({ key, first: first(rooms), rooms });
  });
  // The rows go in the order of their first rooms. Reserve the Wood's original
  // position even when its first occupied room is in another slot, and drop its
  // base row only when the entire Wood empties.
  const wood = rows.filter((r) => isWoodFloor(r.key));
  if (wood.length) {
    let base = wood.find((r) => r.key === WOOD_FLOOR);
    if (!base) rows.push(base = { key: WOOD_FLOOR, first: wood[0].first, rooms: Object.create(null) });
    for (const r of wood) if (r.first < base.first) base.first = r.first;
  }
  rows.sort((a, b) => a.first < b.first ? -1 : a.first > b.first ? 1 : a.key === WOOD_FLOOR ? -1 : b.key === WOOD_FLOOR ? 1 : 0);
  floor.buckets = new Map(rows.map((r) => [r.key, r.rooms]));
  return floor.buckets;
}

function metaBlob(state: SaveState, withLedgers = false, withGroups = false): string {
  const out: Record<string, unknown> = {};
  for (const f of META_FIELDS) {
    out[f] = (state as unknown as Record<string, unknown>)[f] ?? null;
  }
  if (withGroups) out.groups = state.groups ?? null;
  if (withLedgers) Object.assign(out, ledgerLists(state));
  return JSON.stringify(out);
}

// Leave space for three tails and their block lengths in a 64 KiB row.
// Ordinary room IDs are ASCII. Count escaped UTF-8 for everything else.
const WALK_BYTES = 16 * 1024;
const walkEncoder = new TextEncoder();
const simpleRoom = /^[a-zA-Z0-9_-]+$/;
function roomBytes(id: string): number {
  return simpleRoom.test(id) ? id.length + 3 : walkEncoder.encode(JSON.stringify(id)).length + 1;
}

// Compare a complete block directly against its committed JSON. No array
// slice, second serialization or retained copy for an unchanged block.
function sameWalkBlock(raw: string, list: string[], start: number, end: number): boolean {
  if (raw[0] !== "[") return false;
  let pos = 1;
  for (let i = start; i < end; i++) {
    const id = list[i];
    if (i > start && raw[pos++] !== ",") return false;
    if (simpleRoom.test(id)) {
      if (raw[pos++] !== '"' || !raw.startsWith(id, pos)) return false;
      pos += id.length;
      if (raw[pos++] !== '"') return false;
    } else {
      const encoded = JSON.stringify(id);
      if (!raw.startsWith(encoded, pos)) return false;
      pos += encoded.length;
    }
  }
  return raw[pos] === "]" && pos + 1 === raw.length;
}

function walkOwner(key: string): string {
  return key.startsWith(B_PART) ? key.slice(key.indexOf(":", key.indexOf(":", B_PART.length) + 1) + 1)
    : key.slice(B_WALK_PREFIX.length);
}

function walkedBlobs(state: SaveState, cache: SimCache): Map<string, string> {
  const maps = { walked: state.walked ?? {}, wallMarks: state.wallMarks ?? {}, trail: state.trail ?? {} };
  const out = new Map<string, string>();
  for (const pk of [...new Set(WALK_FIELDS.flatMap(field => Object.keys(maps[field])))].sort()) {
    if (cache.damagedWalks?.has(pk)) continue;
    const tail: Partial<Record<WalkField, string[]>> = {};
    let parts: Partial<Record<WalkField, number[]>> | undefined;
    for (const field of WALK_FIELDS) {
      const list = maps[field][pk] ?? [];
      if (field === "trail" && !list.length) continue;
      let start = 0, bytes = 1;
      if (!cache.walksTogether) for (let i = 0; i < list.length; i++) {
        const size = roomBytes(list[i]);
        if (i > start && (i - start === WALK_BLOCK || bytes + size > WALK_BYTES)) {
          const lengths = ((parts ??= {})[field] ??= []);
          const key = walkPart(pk, field, lengths.length), prior = cache.vals.get(key);
          if (typeof prior === "string" && sameWalkBlock(prior, list, start, i)) out.set(key, prior);
          else {
            const json = JSON.stringify(list.slice(start, i));
            cache.volume.jsonExploreChars += json.length;
            out.set(key, json);
          }
          lengths.push(i - start);
          start = i;
          bytes = 1;
        }
        bytes += size;
      }
      tail[field] = start ? list.slice(start) : list;
    }
    const json = JSON.stringify(parts ? { ...tail, parts } : tail);
    cache.volume.jsonExploreChars += json.length;
    out.set(B_WALK_PREFIX + pk, json);
  }
  return out;
}

function readWalks(rows: Map<string, string>, cache: SimCache) {
  const maps: Record<WalkField, Record<string, string[]>> = { walked: {}, wallMarks: {}, trail: {} };
  const unused = new Set<string>(), damaged = new Set<string>();
  let oversized = false;
  for (const k of rows.keys()) if (k.startsWith(B_PART)) unused.add(k);
  const rooms = (v: unknown): v is string[] => Array.isArray(v) && v.every(id => typeof id === "string");
  const parse = (raw: string | undefined) => {
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  };
  for (const [k, v] of rows) {
    if (!k.startsWith(B_WALK_PREFIX)) continue;
    const pk = k.slice(B_WALK_PREFIX.length), tail = parse(v);
    if (!tail || typeof tail !== "object" || Array.isArray(tail)) { damaged.add(pk); continue; }
    const parts = tail.parts;
    if (parts !== undefined && (!parts || typeof parts !== "object" || Array.isArray(parts) ||
        Object.keys(parts).some(f => !WALK_FIELDS.some(field => field === f)))) {
      damaged.add(pk);
      continue;
    }
    if (v.length > WALK_BYTES && walkEncoder.encode(v).length >= 65536) oversized = true;
    for (const field of WALK_FIELDS) {
      const last = tail[field] === undefined ? [] : tail[field];
      if (!rooms(last)) { damaged.add(pk); continue; }
      if (!parts || !Object.hasOwn(parts, field)) {
        if (last.length > WALK_BLOCK) oversized = true;
        if (last.length) maps[field][pk] = last;
        continue;
      }
      // The first format counted fixed-size blocks. New manifests record
      // each length because long room IDs can fill a block sooner.
      const spec = parts[field], count = Array.isArray(spec) ? spec.length : spec;
      if (!Number.isSafeInteger(count) || count < 1 || count > rows.size || !last.length || last.length > WALK_BLOCK) {
        damaged.add(pk);
        continue;
      }
      const list: string[] = [];
      for (let i = 0; i < count; i++) {
        const key = walkPart(pk, field, i), block = parse(rows.get(key));
        const length = Array.isArray(spec) ? spec[i] : WALK_BLOCK;
        unused.delete(key);
        if (!rooms(block) || block.length !== length || !length || length > WALK_BLOCK) {
          damaged.add(pk);
          continue;
        }
        list.push(...block);
      }
      list.push(...last);
      maps[field][pk] = list;
    }
  }
  for (const key of unused) damaged.add(walkOwner(key));
  cache.damagedWalks = damaged.size ? damaged : undefined;
  if (damaged.size) console.warn("simstore: exploration records isolated; writes and rollback fold blocked for affected records", damaged.size);
  return { maps, oversized };
}

// Combined layout only for a prepared downgrade.
function ledgerLists(state: SaveState): { placedSpawns: string[]; seededDens: string[] } {
  return {
    placedSpawns: Array.from(state.placedSpawns ?? []).sort(),
    seededDens: Array.from(state.seededDens ?? []).sort(),
  };
}

function listSize(list?: SpawnList): number {
  return list instanceof Set ? list.size : list?.length ?? 0;
}

// A same-size Set can still have had an entry replaced. Compare every key
// against the last committed copy, without materializing the live list.
function sameList(saved: string[] | undefined, live: SpawnList): boolean {
  if (!saved || saved.length !== listSize(live)) return false;
  if (Array.isArray(live)) return sameKeys(saved, live);
  let i = 0;
  for (const key of live) if (key !== saved[i++]) return false;
  return true;
}

/** Meta without its churn, to compare: the live fields themselves, nothing copied. */
function stableMeta(state: SaveState, withLedgers = false, withGroups = false): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of META_FIELDS) {
    if (!CHURN_META.has(f)) out[f] = (state as unknown as Record<string, unknown>)[f] ?? null;
  }
  if (withGroups) out.groups = state.groups ?? null;
  if (withLedgers) Object.assign(out, ledgerLists(state));
  return out;
}

/** What a row held when it last landed, field by field. */
function committed(cache: SimCache, key: string): FieldSnapshot | undefined {
  const v = cache.vals.get(key);
  return typeof v === "string" ? undefined : v;
}

// Union every readable generation independently. A missing ledger is
// unknown, never empty: ZoneDO must not respawn taken loot or dead dens.
type Ledgers = { placedSpawns?: string[]; seededDens?: string[]; metaHas: boolean };
const isStrList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
function readLedgers(rows: Map<string, string>, meta: Record<string, unknown> | null): Ledgers {
  const placed: string[][] = [], dens: string[][] = [];
  for (const field of seedFields) {
    const raw = rows.get(SEEDS[field]);
    if (raw === undefined) continue;
    let list: unknown;
    try { list = JSON.parse(raw); } catch { list = null; }
    if (isStrList(list)) (field === "placedSpawns" ? placed : dens).push(list);
    else console.warn(`simstore: ${SEEDS[field]} is malformed; checking legacy copies`);
  }
  const sd = rows.get(B_SEEDED);
  if (sd !== undefined) {
    let p: unknown = null;
    try { p = JSON.parse(sd); } catch { p = null; }
    const o = p && typeof p === "object" ? p as Record<string, unknown> : null;
    if (o && isStrList(o.placedSpawns) && isStrList(o.seededDens)) {
      placed.push(o.placedSpawns); dens.push(o.seededDens);
    } else {
      if (o && isStrList(o.placedSpawns)) placed.push(o.placedSpawns);
      if (o && isStrList(o.seededDens)) dens.push(o.seededDens);
      console.warn(`simstore: ${B_SEEDED} is malformed; reading what of it is whole, with b:meta's copy if it has one`);
    }
  }
  const metaHas = !!meta && (isStrList(meta.placedSpawns) || isStrList(meta.seededDens));
  if (meta && isStrList(meta.placedSpawns)) placed.push(meta.placedSpawns);
  if (meta && isStrList(meta.seededDens)) dens.push(meta.seededDens);
  const union = (lists: string[][]) => {
    if (!lists.length) return undefined;
    const keys = new Set(lists[0]);
    for (let i = 1; i < lists.length; i++) for (const key of lists[i]) keys.add(key);
    return lists.length === 1 && keys.size === lists[0].length ? lists[0] : [...keys];
  };
  const out = { placedSpawns: union(placed), seededDens: union(dens), metaHas };
  if (!out.placedSpawns || !out.seededDens) console.warn(`simstore: no readable ${!out.placedSpawns ? "placedSpawns" : "seededDens"} ledger in any row; the world treats it as unknown, not empty`);
  return out;
}

// ---- hydration: rows -> the exact SimState shape zone.ts always hydrated from ----

function emptyState(): Record<string, unknown> {
  return {
    creatures: [] as Creature[],
    ground: {} as Record<string, string[]>,
    groundInstances: {} as Record<string, GroundInstance[]>,
    groundCond: {} as Record<string, number>,
    groundLore: {} as Record<string, string>,
    groundRolled: {} as Record<string, string>,
    groundHeart: {} as Record<string, number>,
    groundStack: {} as Record<string, { c?: number; l?: string; r?: string; h?: number }[]>,
    groundTorch: {} as Record<string, number>,
    traces: {} as Record<string, Trace[]>,
    regrow: [],
    arrivals: {},
    openDoors: [],
    savedAt: 0,
  };
}

// Expand one room's bundle into the flat state maps.
function expandBundle(state: Record<string, unknown>, roomId: string, b: RoomBundle): void {
  if (b.g) (state.ground as Record<string, string[]>)[roomId] = b.g;
  if (b.i) (state.groundInstances as Record<string, GroundInstance[]>)[roomId] = b.i;
  for (const [itemId, cond] of Object.entries(b.c ?? {})) (state.groundCond as Record<string, number>)[`${itemId}@${roomId}`] = cond;
  for (const [itemId, lore] of Object.entries(b.l ?? {})) (state.groundLore as Record<string, string>)[`${itemId}@${roomId}`] = lore;
  for (const [itemId, roll] of Object.entries(b.r ?? {})) (state.groundRolled as Record<string, string>)[`${itemId}@${roomId}`] = roll;
  for (const [itemId, at] of Object.entries(b.h ?? {})) (state.groundHeart as Record<string, number>)[`${itemId}@${roomId}`] = at;
  for (const [itemId, st] of Object.entries(b.s ?? {})) (state.groundStack as Record<string, unknown>)[`${itemId}@${roomId}`] = st;
  if (b.t) (state.groundTorch as Record<string, number>)[roomId] = b.t;
  if (b.tr) (state.traces as Record<string, Trace[]>)[roomId] = b.tr;
}

// Use the same checks before migration, on wake and before committing a
// replacement. A damaged legacy value must never become an unreadable row.
export function validateGroups(value: unknown): asserts value is NonNullable<SimState["groups"]> {
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const invalid = (): never => { throw new Error("simstore: invalid b:groups, refusing to overwrite the world"); };
  if (!record(value) || !Number.isFinite(value.at) || !record(value.packs) || !record(value.gone)) return invalid();
  for (const id in value.packs) {
    const g = value.packs[id];
    if (!record(g) || typeof g.home !== "string" || typeof g.line !== "string" ||
        !Number.isFinite(g.size) || !Number.isFinite(g.peak)) invalid();
  }
  for (const id in value.gone) if (!Number.isFinite(value.gone[id])) invalid();
  for (const tally of [value.tally, value.lastTally]) {
    if (tally === undefined) continue;
    if (!record(tally) || !Number.isFinite(tally.since) || !record(tally.kills)) return invalid();
    for (const field in tally) {
      const v = tally[field];
      if (v === undefined) continue;
      if (!field.toLowerCase().endsWith("kills")) { if (!Number.isFinite(v)) invalid(); continue; }
      if (!record(v)) return invalid();
      for (const line in v) {
        const row = v[line];
        if (!record(row)) return invalid();
        for (const by in row) if (!Number.isFinite(row[by])) invalid();
      }
    }
  }
}

function unshardBlobs(rows: Map<string, string>, cache: SimCache) {
  const state = emptyState();
  const walkSplit = [...rows.keys()].some(isWalkShard);
  // Every shard, plus the pre-split single blob if this world has not crossed
  // over yet. Reading both is what makes the crossover a non-event: a world
  // mid-migration (which cannot exist — one transaction — but be thorough)
  // still hydrates whole.
  // SHARDS WIN. A world can still hold the pre-split b:creatures beside its
  // shards (the old rollback copy, until the first save sweeps it), and reading
  // both would hydrate every creature TWICE. The shards are the live copy; the single blob is only ever
  // read by a world that has not crossed over yet.
  const creatures = state.creatures as Creature[];
  const layouts = new Layouts();
  let sharded = false;
  for (const [k, v] of rows) {
    if (!isCreatureShard(k)) continue;
    const shard = JSON.parse(v) as Creature[];
    // Preserve disk order for gameplay before sorting this private array.
    creatures.push(...shard);
    cache.vals.set(k, { ...creatureSnapshot(shard.sort(byId), layouts), length: v.length });
    sharded = true;
  }
  const single = rows.get(B_CREATURES);
  if (!sharded && single) creatures.push(...(JSON.parse(single) as Creature[]));
  // THE FLOOR SHARDS WIN, as the creature shards do; the single b:ground is
  // read only by a world that has not crossed over to them yet.
  const floors = [...rows.keys()].filter(isGroundShard);
  const wood = floors.filter(isWoodFloor);
  const woodAt = wood.includes(WOOD_FLOOR) ? WOOD_FLOOR : wood[0];
  function readFloor(key: string) {
    const json = rows.get(key)!;
    const rooms = JSON.parse(json) as Record<string, RoomBundle>;
    if (isGroundShard(key)) cache.vals.set(key, { ...floorSnapshot(rooms, layouts), length: json.length });
    return Object.entries(rooms);
  }
  for (const k of floors.length ? floors : rows.has(B_GROUND) ? [B_GROUND] : []) {
    // Restore the old room order for creatures that scan tracks in map order.
    // Only the Wood needs merging, and only on load.
    if (wood.length > 1 && isWoodFloor(k)) {
      if (k !== woodAt) continue;
      const rooms = wood.flatMap(readFloor);
      rooms.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
      for (const [roomId, b] of rooms) expandBundle(state, roomId, b);
      continue;
    }
    for (const [roomId, b] of readFloor(k)) {
      expandBundle(state, roomId, b);
    }
  }
  const m = rows.get(B_META);
  let metaParsed: Record<string, unknown> | null = null;
  if (m) {
    const parsed = JSON.parse(m) as Record<string, unknown>;
    metaParsed = parsed;
    for (const f of META_FIELDS) {
      if (parsed[f] !== null && parsed[f] !== undefined) state[f] = parsed[f];
    }
    // The walk split: a world saved before it keeps the two player maps inside
    // b:meta. Read them from there exactly once — the first save writes
    // b:walked and strips them from meta in one transaction, after which
    // b:walked is the only copy and wins below.
    if (!rows.has(B_WALKED) && !walkSplit) {
      if (parsed.walked !== null && parsed.walked !== undefined) state.walked = parsed.walked;
      if (parsed.wallMarks !== null && parsed.wallMarks !== undefined) state.wallMarks = parsed.wallMarks;
    }
  }
  // Merge the split rows with any surviving combined or embedded history.
  const led = readLedgers(rows, metaParsed);
  if (led.placedSpawns) state.placedSpawns = led.placedSpawns;
  if (led.seededDens) state.seededDens = led.seededDens;
  // A separate row is authoritative. Never merge a stale embedded copy:
  // doing so could bring back a pack that has since disappeared.
  const groupRow = rows.get(B_GROUPS);
  if (groupRow !== undefined) {
    const groups = JSON.parse(groupRow);
    validateGroups(groups);
    state.groups = groups;
    cache.vals.set(B_GROUPS, snapshot(groups, groupRow.length, layouts));
  } else if (metaParsed?.groups != null) {
    validateGroups(metaParsed.groups);
    state.groups = metaParsed.groups;
  }
  // THE PLAYER ROWS WIN; the old one-row b:walked is read only by a world that
  // has not crossed over to them yet.
  let oversized = false;
  if (walkSplit) {
    const walks = readWalks(rows, cache);
    Object.assign(state, walks.maps);
    oversized = walks.oversized;
  } else {
    const w = rows.get(B_WALKED);
    if (w) {
      const parsed = JSON.parse(w) as Record<string, unknown>;
      if (parsed.walked !== null && parsed.walked !== undefined) state.walked = parsed.walked;
      if (parsed.wallMarks !== null && parsed.wallMarks !== undefined) state.wallMarks = parsed.wallMarks;
    }
  }
  // each country's job board, a row each
  const boards: Record<string, unknown> = {};
  for (const [k, v] of rows) if (isJobShard(k)) boards[k.slice(B_JOBS_PREFIX.length)] = JSON.parse(v);
  state.jobBoards = boards;
  // a row that cannot be read is an untouched country, never a world that will not load
  if (rows.has(B_COUNTRY)) try { state.country = JSON.parse(rows.get(B_COUNTRY)!); } catch { console.warn(`simstore: ${B_COUNTRY} is malformed; the places start untouched`); }
  return { state: state as unknown as SimState, led, oversized, embeddedGroups: !!metaParsed && Object.hasOwn(metaParsed, "groups") };
}

// The old per-row shape (c:<id> / r:<roomId> / m:<field>), read once at the
// crossover and never written again.
function unshardLegacy(rows: Map<string, string>): SimState {
  const state = emptyState();
  for (const [k, v] of rows) {
    if (k.startsWith("c:")) {
      (state.creatures as Creature[]).push(JSON.parse(v) as Creature);
    } else if (k.startsWith("r:")) {
      expandBundle(state, k.slice(2), JSON.parse(v) as RoomBundle);
    } else if (k.startsWith("m:")) {
      const parsed = JSON.parse(v);
      if (parsed !== null) state[k.slice(2)] = parsed;
    }
  }
  return state as unknown as SimState;
}

// Read the whole sim out of storage. Null when nothing exists (a first
// light, or a pre-rows world whose one-blob "sim" the caller should try
// next). Seeds the cache so the first save after a load only writes what
// actually changed — except after a LEGACY load, where the blob keys are
// left unseeded on purpose: the first save then writes all four blobs and
// sweeps every stale per-row key, one transaction, and the migration is done.
export function loadSim(storage: DurableObjectStorage, cache: SimCache): SimState | null {
  const rows = new Map<string, string>();
  for (const row of storage.sql.exec<{ k: string; v: string }>("SELECT k, v FROM sim_kv ORDER BY rowid")) {
    rows.set(row.k, row.v);
  }
  if (rows.size === 0) return null;
  console.log(sizeReport(rows));
  cache.vals.clear();
  cache.laidOnDisk = undefined;
  cache.foldTold = false;
  cache.creatureOrder = undefined;
  cache.floor = undefined;
  cache.checkedGroups = undefined;
  cache.groupsFolded = false;
  cache.walksFolded = false;
  cache.damagedWalks = undefined;
  const now = Date.now();
  // A groups row is only ever committed alongside metadata. Do not treat
  // an incomplete table as a legacy world and sweep its remaining rows.
  if (!rows.has(B_META) && seedFields.some(f => rows.has(SEEDS[f]))) throw new Error("simstore: spawn rows without b:meta");
  if (rows.has(B_GROUPS) && !rows.has(B_META)) throw new Error("simstore: b:groups without b:meta");
  const hasBlobs = rows.has(B_CREATURES) || rows.has(B_GROUND) || rows.has(B_META)
    || rows.has(B_WALKED) || [...rows.keys()].some((k) => isCreatureShard(k) || isWalkShard(k) || isGroundShard(k));
  let state: SimState;
  if (hasBlobs) {
    const loaded = unshardBlobs(rows, cache);
    state = loaded.state;
    // The loader seeded creature and floor shards while parsing them.
    // Legacy single blobs stay unseeded for the atomic migration.
    for (const [k, v] of rows) if (isJobShard(k)) cache.vals.set(k, v); // each board as it lies on disk
    if (rows.has(B_COUNTRY)) cache.vals.set(B_COUNTRY, rows.get(B_COUNTRY)!);
    // Compare against disk, never the merged history. The first save
    // must persist any legacy-only entries before the old rows disappear.
    const led = loaded.led;
    for (const field of seedFields) {
      const key = SEEDS[field];
      if (rows.has(key)) cache.vals.set(key, rows.get(key)!);
    }
    // THE WALK SPLIT, crossover discipline. A world whose b:walked row exists
    // has already crossed: seed it and b:meta and judge dirt normally. A world
    // without it still keeps the two player maps inside b:meta — leave B_WALKED
    // and B_META unseeded so the first save writes the stripped meta and the
    // new walk blob in one transaction, and set both write-stamps to 0 so the
    // throttles cannot swallow that first write.
    // THE PLAYER ROWS, same discipline: a world that has them seeds each from
    // the loaded state and judges dirt normally. A world with only the old
    // b:walked has crossed the first split (meta is stripped, so seed it) but
    // not this one: its player rows stay unseeded and the walk stamp at 0, so
    // the first save writes every player's row and sweeps b:walked (a stray
    // now) in the same transaction.
    if ([...rows.keys()].some(isWalkShard)) {
      // Seed actual disk rows, never the desired layout. A conversion must
      // commit the tail, its blocks and any obsolete deletions atomically.
      for (const [k, v] of rows) if (isWalkShard(k)) cache.vals.set(k, v);
      const migrate = cache.walksTogether || loaded.oversized;
      cache.vals.set(B_META, snapshot(stableMeta(state), rows.get(B_META)?.length ?? 0, new Layouts()));
      cache.walkedWroteAt = migrate ? 0 : now;
      cache.metaWroteAt = now;
    } else if (rows.has(B_WALKED)) {
      cache.vals.set(B_META, snapshot(stableMeta(state), rows.get(B_META)?.length ?? 0, new Layouts()));
      cache.walkedWroteAt = 0;
      cache.metaWroteAt = now;
    } else {
      cache.walkedWroteAt = 0;
      cache.metaWroteAt = 0;
    }
    // Force meta on layout changes, including mixed saves during rollback.
    if (loaded.embeddedGroups || led.metaHas || cache.ledgersInMeta) {
      cache.vals.delete(B_META); cache.metaWroteAt = 0;
    }
    // Anything else in the table is a stray from an older shape (a crashed
    // half-migration can't exist — same transaction — but be thorough):
    // hold it for the delete sweep.
    for (const k of rows.keys()) {
      if (!isOurs(k)) cache.vals.set(k, "");
    }
  } else {
    // LEGACY per-row world. Hydrate from it; seed the cache with ONLY the
    // legacy keys (values never compared — they exist to be swept). The blob
    // keys stay unseeded, so the first save finds all four "dirty", writes
    // them, and deletes every legacy row in the same transaction. Crash
    // before that save: these rows are still here, still loadable.
    state = unshardLegacy(rows);
    if (state.groups != null) validateGroups(state.groups);
    for (const k of rows.keys()) cache.vals.set(k, "");
    cache.metaWroteAt = 0;
    cache.walkedWroteAt = 0;
  }
  cache.lastFullFlushAt = now;
  cache.creaturesAt = { ...(state.creaturesAt ?? {}) }; // what the disk says, until a shard lands again
  cache.owedOnDisk = new Set(owedIds(state));
  return state;
}

// Write the sim: the dirty blobs, and any pending stale-key sweep, in one
// transaction — a crash mid-save never leaves half a world.
export function saveSim(storage: DurableObjectStorage, state: SaveState, cache: SimCache, shardOfRoom?: (roomId: string) => string, revision?: number): void {
  const now = Date.now();
  const fullFlush = now - cache.lastFullFlushAt >= FULL_FLUSH_MS;

  // Finish serialization before opening the transaction. All row changes
  // still commit together, and a JSON error cannot start a partial save.
  const puts: [string, string][] = [];
  // Count by family while staging. Publish only after the transaction succeeds.
  let wroteCreature = 0, wroteGround = 0, wroteGroup = 0, stagedMeta = 0, wroteSpawn = 0, wroteExplore = 0, wroteJob = 0, wroteCountry = 0;
  const cacheAs: [string, string | FieldSnapshot][] = []; // applied ONLY after the disk commits

  // The dirt judgement, per blob. NOTE the cache is not touched here: if the
  // transaction below throws, the cache must keep believing the OLD blobs
  // are on disk (they are), so the next save retries the same dirt.
  // CREATURES, PER SHARD. Only the shards whose population actually changed
  // are serialised for real and written; the rest are judged and dropped. A
  // creature crossing a border correctly dirties BOTH shards, because both
  // buckets come out different.
  const shards = shardCreatures(state.creatures, shardOfRoom && ((c) => shardOfRoom(c.roomId)));
  let layouts: Layouts | undefined;
  // Reuse one scratch array for dirty shards in this save. Only the
  // JSON and primitive snapshot survive each pass. Never sort the live map.
  const ordered: Creature[] = [];
  const orders = cache.creatureOrder ??= new Map<string, CreatureOrder>();
  for (const shard of orders.keys()) if (!shards.has(shard)) orders.delete(shard);
  const shardAt: Record<string, number> = { ...(cache.creaturesAt ?? {}) };
  for (const [shard, list] of shards) {
    const key = B_CREATURES_PREFIX + shard;
    const positions = sortedPositions(list, orders, shard);
    const saved = committed(cache, key);
    const pending = creatureSnapshot(list, layouts ??= new Layouts(), saved, positions);
    if (!fullFlush && pending === saved) continue;
    for (let i = 0; i < list.length; i++) ordered[i] = list[positions[i]];
    ordered.length = list.length;
    const json = JSON.stringify(ordered);
    cache.volume.jsonCreatureChars += json.length;
    wroteCreature += json.length; puts.push([key, json]);
    cacheAs.push([key, { ...pending, length: json.length }]);
    shardAt[shard] = now;
  }
  for (const k of Object.keys(shardAt)) if (!shards.has(k)) delete shardAt[k];
  state.creaturesAt = shardAt; // rides meta (churn: it never dirties meta alone)
  const floors = groundBuckets(state, cache.floor ??= newFloor(), shardOfRoom);
  for (const [key, rooms] of floors) {
    const prior = committed(cache, key);
    const pending = floorSnapshot(rooms, layouts ??= new Layouts(), prior);
    if (!fullFlush && pending === prior) continue;
    const json = JSON.stringify(rooms);
    cache.volume.jsonGroundChars += json.length;
    wroteGround += json.length; puts.push([key, json]);
    cacheAs.push([key, { ...pending, length: json.length }]);
  }
  // Only the live zone supplies a revision. Compare arbitrary callers and
  // replacement worlds structurally. Never advance the hint on a failed write.
  const groups = state.groups;
  const fold = !!cache.groupsInMeta;
  const checked = revision !== undefined && cache.checkedRevision === revision && cache.checkedGroups === groups;
  if (groups != null && !fold) {
    const prior = committed(cache, B_GROUPS);
    if (fullFlush || !prior || (!checked && matchFields(prior.fields, 0, groups) !== prior.fields.length)) {
      validateGroups(groups);
      const json = JSON.stringify(groups);
      cache.volume.jsonGroupChars += json.length;
      wroteGroup += json.length; puts.push([B_GROUPS, json]);
      cacheAs.push([B_GROUPS, snapshot(groups, json.length, layouts ??= new Layouts(), prior)]);
    }
  }
  // Meta: a real (non-churn) change writes now; otherwise the churn throttle
  // lets savedAt/arrivals land once a minute. Either way the write carries
  // the whole blob, churn included — savedAt on disk is never staler than
  // the throttle.
  const inMeta = !!cache.ledgersInMeta;
  if (inMeta && seedFields.some(f => state[f] === undefined)) {
    throw new Error("simstore: cannot fold incomplete spawn history");
  }
  const mStable = stableMeta(state, inMeta, fold);
  let wroteMeta = false;
  const owed = owedIds(state);
  const owedNew = owed.some((id) => !cache.owedOnDisk?.has(id));
  const metaWas = committed(cache, B_META);
  const metaSame = !!metaWas && matchFields(metaWas.fields, 0, mStable) === metaWas.fields.length;
  if (fullFlush || owedNew || !metaSame || now - cache.metaWroteAt >= META_THROTTLE_MS) {
    if (fold && groups != null) validateGroups(groups);
    const json = metaBlob(state, inMeta, fold);
    cache.volume.jsonMetaChars += json.length;
    stagedMeta += json.length; puts.push([B_META, json]);
    // a write for the churn alone has nothing new to compare against
    cacheAs.push([B_META, metaSame ? { length: json.length, fields: metaWas!.fields } : snapshot(mStable, json.length, layouts ??= new Layouts(), metaWas)]);
    wroteMeta = true;
  }
  // Independently compare each list to its committed input. Both still
  // ride every full flush. Old b:seeded is removed by the legacy sweep.
  const seededDel: string[] = [];
  let laid: SimCache["laidOnDisk"];
  for (const field of seedFields) {
    const key = SEEDS[field];
    if (inMeta) {
      if (cache.vals.has(key)) seededDel.push(key);
      continue;
    }
    const list = state[field];
    // ZoneDO reconstructs unknown history before saving. A storage-only
    // round trip must never turn unknown into permission to spawn again.
    if (list === undefined) continue;
    if (!fullFlush && cache.vals.has(key) && sameList(cache.laidOnDisk?.[field], list)) continue;
    const copy = Array.from(list);
    const json = JSON.stringify(copy.slice().sort());
    cache.volume.jsonSpawnChars += json.length;
    (laid ??= { ...cache.laidOnDisk })[field] = copy;
    if (fullFlush || cache.vals.get(key) !== json) {
      wroteSpawn += json.length; puts.push([key, json]);
      cacheAs.push([key, json]);
    }
  }

  // Exploration is checked once a minute or on a full flush.
  // THE THROTTLE IS ASKED FIRST, and that ordering is the whole point of it.
  // Built the blob before the throttle and the walk was still serialised on
  // EVERY beat — thirty ~100KB stringifies a minute to produce a string thrown
  // away twenty-nine times. That is the same work the split was made to stop
  // paying, moved off the disk and onto the CPU. Nothing is lost by asking
  // late: the write is throttled either way, so comparing more often than once
  // a minute cannot change what lands.
  // Only changed rows
  // are written - the full flush included, since the cache only ever believes
  // what the disk took. A player whose maps are gone loses their row.
  let wroteWalked = false;
  const walkDels: string[] = [];
  if (fullFlush || now - cache.walkedWroteAt >= META_THROTTLE_MS) {
    const blobs = walkedBlobs(state, cache);
    for (const [k, v] of blobs) {
      if (cache.vals.get(k) !== v) {
        wroteExplore += v.length; puts.push([k, v]);
        cacheAs.push([k, v]);
      }
    }
    for (const k of cache.vals.keys()) if (isWalkShard(k) && !blobs.has(k) && !cache.damagedWalks?.has(walkOwner(k))) walkDels.push(k);
    wroteWalked = true;   // checked: the next look is a minute off whether or not anything moved
  }

  // The job boards: a row each, written when that board changed, gone when it did.
  const jobs = jobBlobs(state);
  for (const [k, v] of jobs) {
    cache.volume.jsonJobChars += v?.length ?? 0;
    if (cache.vals.get(k) !== v) { wroteJob += v.length; puts.push([k, v]); cacheAs.push([k, v]); }
  }
  for (const k of cache.vals.keys()) if (isJobShard(k) && !jobs.has(k)) walkDels.push(k);

  const country = state.country && JSON.stringify(state.country);
  if (country) cache.volume.jsonCountryChars += country.length;
  if (country && cache.vals.get(B_COUNTRY) !== country) { wroteCountry += country.length; puts.push([B_COUNTRY, country]); cacheAs.push([B_COUNTRY, country]); }

  // Anything cached outside the known row families is a stale row from an
  // older shape (the per-row keys after a legacy load) — sweep it with the
  // write, same transaction.
  // Strays: the per-row keys after a legacy load, the pre-split b:creatures
  // after a crossover, and any shard that has EMPTIED. That last one matters —
  // a region whose creatures all died or walked out would otherwise leave its
  // last population on disk forever, and the next load would hydrate ghosts.
  const dels: string[] = [...walkDels, ...seededDel];
  const live = new Set([...shards.keys()].map((s) => B_CREATURES_PREFIX + s));
  for (const k of cache.vals.keys()) {
    if (!isOurs(k) || (k === B_GROUPS && (fold || groups == null))) dels.push(k);
    else if (isCreatureShard(k) && !live.has(k)) dels.push(k);
    else if (isGroundShard(k) && !floors.has(k)) dels.push(k);   // a region whose floor is bare now: no old floor left to hydrate
  }

  if (!puts.length && !dels.length && !(wroteWalked && cache.walksTogether && !cache.walksFolded)) {
    cache.checkedGroups = revision === undefined ? undefined : groups;
    cache.checkedRevision = revision;
    if (laid) cache.laidOnDisk = laid; // reordered lists matched disk
    if (wroteWalked) cache.walkedWroteAt = now;   // looked and found nothing to write: still a minute to the next look
    return;
  }
  // Keep only size and a first-time summary for diagnostics. A failed
  // write must neither emit a warning nor suppress the next successful one.
  let chars = 0;
  let oversized: Map<string, { sizes: number[]; summary?: string }> | undefined;
  for (const [key, json] of puts) {
    chars += json.length;
    if (json.length <= 64 * 1024) continue;
    const label = rowLabel(key);
    oversized ??= new Map();
    let warning = oversized.get(label);
    if (!warning) {
      warning = { sizes: [], summary: sizedBlobs.has(label) ? undefined : biggestFields(json) };
      oversized.set(label, warning);
    }
    warning.sizes.push(Math.round(json.length / 1024));
  }
  storage.transactionSync(() => {
    for (const row of puts) {
      storage.sql.exec("INSERT INTO sim_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", row[0], row[1]);
    }
    for (const k of dels) {
      storage.sql.exec("DELETE FROM sim_kv WHERE k = ?", k);
    }
  });
  // The disk took it — NOW the cache may believe it.
  cache.checkedGroups = revision === undefined ? undefined : groups;
  cache.checkedRevision = revision;
  cache.savedRows += puts.length;
  puts.length = 0; // release serialized rows before any diagnostics
  cache.savedChars += chars;
  if (fullFlush) { cache.lastFullFlushAt = now; cache.fullFlushes++; }
  const volume = cache.volume;
  volume.wroteCreatureChars += wroteCreature;
  volume.wroteGroundChars += wroteGround;
  volume.wroteGroupChars += wroteGroup;
  volume.wroteMetaChars += stagedMeta;
  volume.wroteSpawnChars += wroteSpawn;
  volume.wroteExploreChars += wroteExplore;
  volume.wroteJobChars += wroteJob;
  volume.wroteCountryChars += wroteCountry;
  for (const [k, v] of cacheAs) cache.vals.set(k, v);
  if (inMeta) cache.laidOnDisk = undefined;
  else if (laid) cache.laidOnDisk = laid;
  if (wroteMeta) { cache.metaWroteAt = now; cache.owedOnDisk = new Set(owed); }
  if (wroteWalked) cache.walkedWroteAt = now;
  cache.creaturesAt = shardAt;
  for (const k of dels) cache.vals.delete(k);
  if (cache.walksTogether && !cache.damagedWalks && wroteWalked && !cache.walksFolded) {
    cache.walksFolded = true;
    console.log("simstore: EXPLORATION FOLDED, b:walkpart rows absent");
  }
  if (fold && groups && wroteMeta && !cache.groupsFolded && !cache.vals.has(B_GROUPS)) {
    cache.groupsFolded = true;
    console.log("simstore: GROUPS FOLDED into b:meta, b:groups absent");
  }
  // THE FOLD SAYS WHEN IT HAS LANDED (2026-12-01): the rollback waits for this line,
  // logged by the prep version (wrangler tail's scriptVersion), before switching.
  // Only after the commit, and only once standalone rows are gone and meta holds the ledgers.
  if (inMeta && !cache.foldTold && wroteMeta && !cache.vals.has(B_SEEDED) && seedFields.every(f => !cache.vals.has(SEEDS[f]))) {
    cache.foldTold = true;
    console.log(`simstore: SEED LEDGERS FOLDED into b:meta, standalone rows deleted (${listSize(state.placedSpawns)} floor spawns, ${listSize(state.seededDens)} dens): check job board and save compatibility before rollback`);
  }

  if (oversized) for (const [label, { sizes, summary }] of oversized) {
    for (const kb of sizes) console.warn(`simstore: ${label} at ${kb}KB — shard this one finer`);
    if (summary !== undefined) {
      sizedBlobs.add(label);
      console.warn(`simstore: ${label} biggest — ${summary}`);
    }
  }
}

const sizedBlobs = new Set<string>();
/** The three largest top-level fields of a JSON blob, by serialized size. */
// One line per wake: how much the saved world weighs as it comes off disk,
// and its six heaviest rows, so a memory spike on the Metrics chart can be
// laid against what the wake had to read (the logs carry no memory figures).
export function sizeReport(rows: Map<string, string>): string {
  let total = 0;
  const sized: [string, number][] = [];
  for (const [k, v] of rows) { total += v.length; sized.push([rowLabel(k), v.length]); }
  sized.sort((a, b) => b[1] - a[1]);
  const kb = (n: number) => Math.round(n / 1024);
  return `simstore: wake reads ${rows.size} rows, ${kb(total)}KB — ` + sized.slice(0, 6).map(([k, n]) => `${k} ${kb(n)}KB`).join(", ");
}

export function biggestFields(json: string): string {
  try {
    const o = JSON.parse(json) as Record<string, unknown>;
    if (!o || typeof o !== "object") return "not an object";
    return Object.entries(o)
      .map(([f, x]) => [f, JSON.stringify(x ?? null).length] as const)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([f, n]) => `${f} ${Math.round(n / 1024)}KB`)
      .join(", ");
  } catch { return "unreadable"; }
}

// Blow it all away (reseed's half of the job — the caller drops the ancient
// one-blob "sim" key alongside).
export function clearSim(storage: DurableObjectStorage, cache: SimCache): void {
  storage.sql.exec("DELETE FROM sim_kv");
  cache.vals.clear();
  cache.laidOnDisk = undefined;
  cache.foldTold = false;
  cache.creatureOrder = undefined;
  cache.floor = undefined;
  cache.checkedGroups = undefined;
  cache.groupsFolded = false;
  cache.walksFolded = false;
  cache.damagedWalks = undefined;
  cache.metaWroteAt = 0;
  cache.walkedWroteAt = 0;
  cache.lastFullFlushAt = 0;
}
