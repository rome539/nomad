// Static world (D1 is truth at rest) + durable player records.
// The zone DO loads this once and keeps hot state in memory.
import { nowSec } from "./util";
import { uniqueName } from "./names";

// An exit only the animals use (mig 295). See World.beastPaths and paths.ts.
export const BEAST_PATH_KEY = "beast-path";

export interface Room {
  id: string;
  zone: string;
  name: string;
  description: string;
  is_entry: number;
  is_safe: number; // a hideaway ("a crack in the wall") no creature will enter
  region: string; // which band it belongs to ('' = derive it the old way, see regionOf)
  is_spawn: number; // players wake here (a gate is a SERVICE; a spawn is a doorway — mig 126)
  is_holding: number; // a roof a nomad can take and live under (mig 162) — see den.ts
  // WHERE THIS ROOM SITS ON THE PAPER (mig 166). Authored, not derived: the map
  // reads these and draws what you've walked. Null on a world older than the
  // bake, which simply draws nothing for that room rather than guessing.
  map_x: number | null;
  map_y: number | null;
  // WHICH FLOOR (mig 365): 1 the overworks, 0 the ground, -1 the halls, -2 the
  // warrens, -3 the deep. A square is unique on its floor, not across them.
  map_z?: number;
}

// The bands of the world. A room either declares its own (the `region` column,
// mig 126) or leaves it blank and gets the old derivation — gate/deep/upper.
// Adding one is this line plus, ideally, a pool in AMBIENCE and a label on the
// map; a room whose region isn't listed here is treated as blank rather than
// trusted, so a typo in a .rooms file can't quietly invent a band the rest of
// the engine has never heard of.
export type Region = "gate" | "out" | "deep" | "upper" | "road" | "wood" | "mountain" | "den" | "crossing" | "cave" | "north" | "goodleave";
export const REGIONS = new Set<string>(["gate", "out", "deep", "upper", "road", "wood", "mountain", "den", "crossing", "cave", "north", "goodleave"]);

export interface Exit {
  room_id: string;
  dir: string;
  to_room: string;
  key_item: string | null;
}

export interface MobTemplate {
  id: string;
  name: string;
  description: string;
  level: number;
  max_hp: number;
  dmg_min: number;
  dmg_max: number;
  respawn_secs: number;
  is_boss: number;
  loot_item: string | null;
  loot_chance: number;
  armor: number; // hide/plate: flat damage turned per hit taken
  gear_item: string | null; // what it visibly wields/wears — droppable on death
  gear_drop: number; // odds the gear survives the fall (it arrives worn)
  bleed: number; // claws/teeth: opens an armor-ignoring wound on the player it hits (0 = clean blow)
  stun: number; // heavy dead things: chance per landing hit to make the player lose their next swing
}

export interface MobSpawn {
  id: string;
  template_id: string;
  room_id: string;
}

export interface ItemTemplate {
  id: string;
  name: string;
  description: string;
  rarity: string;
  edible: number;
  heal: number;
  lure: number; // hungry creatures smell it and eat it
  dmg: number; // weapons add their bite to bare hands (the equipped one counts)
  slot: string; // '' | 'weapon' | 'armor' | 'helm' | 'feet' | 'cloak' | 'shield' — where it goes ON
  armor: number; // worn items subtract this from each hit that lands (armor SUMS across worn slots)
  speed: number; // swings per round (fast steel strikes twice, lighter each)
  sweep: number; // foes caught per swing (a cleaver drags through a crowd)
  weight: number; // mobility cost: worn weight SUMS (incl. weapon+shield); 0 total = quick (dodge, clean flight)
  stun: number; // blunt weapons: chance per landing hit to make the foe skip its next swing
  block: number; // shields: chance to negate an incoming hit whole (works even weighed down)
  bleed: number; // fast weapons: armor-ignoring damage per tick while the wound is fresh
  barter: number; // what the gate keeper credits it at in trade; 0 = he waves it away
  staunch: number; // a dressing: HP it binds back when applied (and it clots the wound); 0 = not a dressing
  // THE TRAIT LEDGER (098): abilities live on the row, like armor and weight —
  // a comma list of tags, valued tags as name:value ("wall,thorns:2"). Parsed
  // once at world-load into traitMap; the code reads tags via trait()/hasTrait()
  // and never keys abilities to item ids again. Blank for most gear.
  traits: string;
  traitMap?: Map<string, number>;
}

// Parse "wall,thorns:2" → Map { wall→1, thorns→2 }. Unvalued tags read as 1.
export function parseTraits(raw: string | null | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const part of (raw ?? "").split(",")) {
    const tag = part.trim();
    if (!tag) continue;
    const at = tag.indexOf(":");
    if (at === -1) m.set(tag, 1);
    else m.set(tag.slice(0, at), Number(tag.slice(at + 1)) || 1);
  }
  return m;
}

// What one copy rolled, or nothing at all: most rows rolled nothing, and a full
// vault does not need thousands of empty Maps. Every reader takes undefined.
export const rolledOf = (raw: string | null | undefined): Map<string, number> | undefined => raw ? parseTraits(raw) : undefined;

// The one read every trait check goes through: 0 when absent (or no template),
// the tag's value when present (plain tags are 1).
export function trait(t: ItemTemplate | null | undefined, name: string): number {
  return t?.traitMap?.get(name) ?? 0;
}

export function hasTrait(t: ItemTemplate | null | undefined, name: string): boolean {
  return trait(t, name) > 0;
}

export interface GroundSpawn {
  item_id: string;
  room_id: string;
  regrows: number; // only the shrine regrows its gifts
}

// A locked box fixed in a room. Its loot pool is rolled per entry on open; the
// key is consumed, and it re-locks/refills after refillSecs.
export interface Cache {
  id: string;
  roomId: string;
  name: string;
  description: string;
  keyItem: string;
  refillSecs: number;
  loot: { itemId: string; chance: number }[];
}

// Which creature drops which key, and how rarely.
export interface MobKey {
  templateId: string;
  keyItem: string;
  chance: number;
}

// A rare bloodline: when a base creature's ground refills, sometimes the
// variant arrives instead (the roll lives in zone.ts).
export interface MobVariant {
  baseId: string;
  variantId: string;
  chance: number;
}

// One entry in the bench's recipe book: scrap (plus maybe a trophy) in,
// fresh gear out.
export interface ForgeRecipe {
  itemId: string;
  scrap: number;
  material: string | null;
  materialQty: number;
}

// One line of the gate keeper's stock: an item and its cost in trade value.
export interface FenceStock {
  itemId: string;
  cost: number;
}

export interface World {
  zone: string;
  entryRoom: string; // canonical gate — the default when one must be named
  entryRooms: Set<string>; // every gate: extract and bank at any of them
  spawnRooms: Set<string>; // where a fresh wanderer wakes, and where the dead wake again
  safeRooms: Set<string>; // hideaways no creature will follow you into
  rooms: Map<string, Room>;
  exits: Map<string, Exit[]>; // room_id -> exits
  // THE ANIMAL PATHS (mig 295): keyed BEAST_PATH_KEY, and kept OUT of `exits` so
  // nothing that lists, draws or pathfinds over exits can ever see one. Only
  // paths.ts reads these: animals walk them, and a wanderer who has watched one
  // used may follow.
  beastPaths: Map<string, Exit[]>;
  mobTemplates: Map<string, MobTemplate>;
  mobSpawns: MobSpawn[];
  itemTemplates: Map<string, ItemTemplate>;
  groundSpawns: GroundSpawn[];
  caches: Cache[];
  mobKeys: MobKey[];
  forgeRecipes: ForgeRecipe[];
  fenceStock: FenceStock[];
  mobVariants: MobVariant[];
}

// A running zone reads this ONCE, when it wakes, and wakes onto a new world only
// when the build changes; the build is made from src/, not from the database. So
// a ship that is only rows (a door taken out, a room reworded) reaches nobody
// until something in src/ changes with it. Mig 413 (2026-11-25) shipped alone and
// sat unseen behind the old map; this note is what carried it.
export async function loadWorld(db: D1Database, zone: string): Promise<World> {
  const rooms = (await db.prepare("SELECT * FROM rooms WHERE zone = ?").bind(zone).all<Room>())
    .results ?? [];
  if (rooms.length === 0) throw new Error(`zone '${zone}' has no rooms — run db:init`);
  const roomIds = new Set(rooms.map((r) => r.id));

  const allExits = (await db.prepare("SELECT * FROM exits").all<Exit>()).results ?? [];
  // ORDER BY, and then a synthesised id for any row that has none (mig 195).
  //
  // mob_spawns.id is a TEXT PRIMARY KEY, and SQLite lets one of those be NULL —
  // as many as you like. The zone keys its LIVE CREATURE MAP by this id, so a
  // batch of nameless rows collapses into a single map entry and the seeder's
  // seededDens set swallows the rest forever. That is exactly what happened to
  // 115 rows across four migrations: the entire Crossing, most of the east
  // road, and the wolf earth, all present and correct in D1 and all alive as
  // one creature between them. Nothing errored, because nothing was wrong with
  // the DATA — every one of those rows points at a real room and a real
  // template, which is all any integrity check thought to ask.
  //
  // So the loader refuses to hand out a nameless spawn. The synthesised id has
  // to be STABLE across loads (seededDens persists by id, and an id that
  // changed shape between deploys would re-seed every den in the world every
  // time), which is why the query is ordered and the index is the tiebreak.
  const allSpawns = (await db.prepare("SELECT * FROM mob_spawns ORDER BY template_id, room_id, id").all<MobSpawn>()).results ?? [];
  allSpawns.forEach((s, i) => { if (!s.id) s.id = `spawn-${s.template_id}@${s.room_id}#${i}`; });
  const allGround = (await db.prepare("SELECT * FROM ground_spawns").all<GroundSpawn>()).results ?? [];
  const templates = (await db.prepare("SELECT * FROM mob_templates").all<MobTemplate>()).results ?? [];
  const items = (await db.prepare("SELECT * FROM item_templates").all<ItemTemplate>()).results ?? [];
  // The trait ledger, parsed once: tags become a Map the combat math reads via
  // trait()/hasTrait(). (A DB from before 098 has no column — parse of
  // undefined yields the empty map, and every item is plain until the mig runs.)
  for (const it of items) it.traitMap = parseTraits(it.traits);

  // Locked caches, their loot pools, and mob key-drops. Guarded: a DB that
  // hasn't run the Phase-C migration yet just has no caches (world still loads).
  let caches: Cache[] = [];
  let mobKeys: MobKey[] = [];
  try {
    const cacheRows = (await db.prepare("SELECT * FROM caches").all<{ id: string; room_id: string; name: string; description: string; key_item: string; refill_secs: number }>()).results ?? [];
    const lootRows = (await db.prepare("SELECT * FROM cache_loot").all<{ cache_id: string; item_id: string; chance: number }>()).results ?? [];
    const keyRows = (await db.prepare("SELECT * FROM mob_keys").all<{ template_id: string; key_item: string; drop_chance: number }>()).results ?? [];
    caches = cacheRows
      .filter((c) => roomIds.has(c.room_id))
      .map((c) => ({
        id: c.id, roomId: c.room_id, name: c.name, description: c.description,
        keyItem: c.key_item, refillSecs: c.refill_secs,
        loot: lootRows.filter((l) => l.cache_id === c.id).map((l) => ({ itemId: l.item_id, chance: l.chance })),
      }));
    mobKeys = keyRows.map((k) => ({ templateId: k.template_id, keyItem: k.key_item, chance: k.drop_chance }));
  } catch { /* pre-Phase-C DB: no cache tables yet */ }

  // The bench's recipe book and the gate keeper's stock. Same guard: a DB
  // that hasn't run the Phase-D/E migrations just has no forge and no fence.
  let forgeRecipes: ForgeRecipe[] = [];
  let fenceStock: FenceStock[] = [];
  try {
    const recipeRows = (await db.prepare("SELECT * FROM forge_recipes").all<{ item_id: string; scrap: number; material: string | null; material_qty: number }>()).results ?? [];
    forgeRecipes = recipeRows.map((r) => ({ itemId: r.item_id, scrap: r.scrap, material: r.material, materialQty: r.material_qty }));
  } catch { /* pre-Phase-D DB: no forge yet */ }
  try {
    const stockRows = (await db.prepare("SELECT * FROM fence_stock").all<{ item_id: string; cost: number }>()).results ?? [];
    fenceStock = stockRows.map((s) => ({ itemId: s.item_id, cost: s.cost }));
  } catch { /* pre-Phase-E DB: no fence yet */ }
  let mobVariants: MobVariant[] = [];
  try {
    const variantRows = (await db.prepare("SELECT * FROM mob_variants").all<{ base_id: string; variant_id: string; chance: number }>()).results ?? [];
    mobVariants = variantRows.map((v) => ({ baseId: v.base_id, variantId: v.variant_id, chance: v.chance }));
  } catch { /* pre-bloodlines DB: variants keep their old fixed dens */ }

  // A DB without the barter column serves undefined — normalize so the engine
  // can trust the number.
  for (const i of items) i.barter = i.barter ?? 0;

  const exits = new Map<string, Exit[]>();
  const beastPaths = new Map<string, Exit[]>();
  for (const e of allExits) {
    if (!roomIds.has(e.room_id)) continue;
    const into = e.key_item === BEAST_PATH_KEY ? beastPaths : exits;
    const list = into.get(e.room_id) ?? [];
    list.push(e);
    into.set(e.room_id, list);
  }

  const gates = rooms.filter((r) => r.is_entry === 1);
  const entry = gates[0] ?? rooms[0];

  // A DB from before mig 126 serves neither column. Normalize both so the
  // engine can trust them: no region is the old derivation, no spawn flag means
  // the gates spawn (which is what they did before the split existed). An
  // unrecognized region name is treated as blank — see REGIONS.
  for (const r of rooms) {
    r.region = REGIONS.has(r.region) ? r.region : "";
    r.is_spawn = r.is_spawn ?? 0;
    r.is_holding = r.is_holding ?? 0;
  }
  const spawns = rooms.filter((r) => r.is_spawn === 1);

  return {
    zone,
    entryRoom: entry.id,
    entryRooms: new Set((gates.length ? gates : [entry]).map((r) => r.id)),
    // No room claims a spawn (pre-126, or someone cleared every flag): fall
    // back to the gates. There must ALWAYS be somewhere to wake.
    spawnRooms: new Set((spawns.length ? spawns : (gates.length ? gates : [entry])).map((r) => r.id)),
    safeRooms: new Set(rooms.filter((r) => r.is_safe === 1).map((r) => r.id)),
    rooms: new Map(rooms.map((r) => [r.id, r])),
    exits,
    beastPaths,
    mobTemplates: new Map(templates.map((t) => [t.id, t])),
    mobSpawns: allSpawns.filter((s) => roomIds.has(s.room_id)),
    itemTemplates: new Map(items.map((i) => [i.id, i])),
    groundSpawns: allGround.filter((g) => roomIds.has(g.room_id)),
    caches,
    mobKeys,
    forgeRecipes,
    fenceStock,
    mobVariants,
  };
}

// ---- durable player records ----

export const PLAYER_MAX_HP = 100;

// Food templates were balanced for 60 player HP and are also eaten by mobs.
// Scale player healing here so their food retains its share of a full bar
// without increasing creature healing. Round each meal before other modifiers.
export function playerFoodHeal(templateHeal: number): number {
  return Math.round(templateHeal * PLAYER_MAX_HP / 60);
}

export interface PlayerRow {
  pubkey: string;
  name: string;
  named: number; // 1 = chosen by the player (or adopted profile), 0 = dungeon-minted
  room_id: string;
  hp: number;
  max_hp: number;
  created_at: number;
  last_seen: number;
  kills: number; // creatures destroyed
  deaths: number;
  boss_kills: number;
  accounts?: number; // full journal accounts this wanderer finished, one per kind (mig 339; the legend board counts them)
  charted?: number; // 1 once this wanderer walked a surveyor's map to every room (mig 379; the legend board counts it)
  pvp_kills: number; // self-publishable only; the world's narration never names killers
  stance: string; // "reckless" | "steady" | "guarded" — persisted play-style
  exhaustion?: string;
  keeper_told: string; // how far through each keeper's telling you are: "muster-clerk:4,the-roadwarden:9"
  pvp_at?: number; // ms the wanderer chose to fight other wanderers; 0 = out of it (mig 359)
  aliases?: string; // the wanderer's own short words, JSON {word: command} (mig 364, aliases.ts)
}

// The choice to fight other wanderers, made at a gate (pvp.cmdPvp).
export async function setPvpAt(db: D1Database, pubkey: string, at: number): Promise<void> {
  await db.prepare("UPDATE players SET pvp_at = ? WHERE pubkey = ?").bind(at, pubkey).run();
}

// A wanderer's own aliases (aliases.ts), packed. Written only when one is made
// or dropped.
export async function setAliases(db: D1Database, pubkey: string, packed: string): Promise<void> {
  await db.prepare("UPDATE players SET aliases = ? WHERE pubkey = ?").bind(packed, pubkey).run();
}

// How far you have got through each region keeper's story (zone-data.KEEPERS).
// It lives on the PLAYER ROW rather than in the zone's own state because it is
// knowledge, and knowledge in this game follows the key: log in from another
// browser next month and the clerk carries on from the line you left him at.
// Written as you hear a line — one small update per ~25s, and only while you
// are actually standing in front of one, which is rare and cheap.
export async function setKeeperTold(db: D1Database, pubkey: string, told: string): Promise<void> {
  await db.prepare("UPDATE players SET keeper_told = ? WHERE pubkey = ?").bind(told, pubkey).run();
}

// Persist the character's fighting stance. Keyed by pubkey, so it follows the
// key across browsers/devices like the rest of the player row.
export async function setStance(db: D1Database, pubkey: string, stance: string): Promise<void> {
  await db.prepare("UPDATE players SET stance = ? WHERE pubkey = ?").bind(stance, pubkey).run();
}

// The tallies feed the publishable sheet, so they live in D1, not just the
// session — a legend survives disconnects.
export async function recordKill(db: D1Database, pubkey: string, boss: boolean): Promise<void> {
  await db
    .prepare(`UPDATE players SET kills = kills + 1${boss ? ", boss_kills = boss_kills + 1" : ""} WHERE pubkey = ?`)
    .bind(pubkey)
    .run();
}

export async function recordPvpKill(db: D1Database, pubkey: string): Promise<void> {
  await db.prepare("UPDATE players SET pvp_kills = pvp_kills + 1 WHERE pubkey = ?").bind(pubkey).run();
}

// A boss ASSIST: your blood was in the fight, so the horror goes on your sheet
// too — but the kill itself stays the killer's (boss_kills only, never kills).
export async function recordBossAssist(db: D1Database, pubkey: string): Promise<void> {
  await db.prepare("UPDATE players SET boss_kills = boss_kills + 1 WHERE pubkey = ?").bind(pubkey).run();
}

export async function recordDeath(db: D1Database, pubkey: string): Promise<void> {
  await db.prepare("UPDATE players SET deaths = deaths + 1 WHERE pubkey = ?").bind(pubkey).run();
}

export async function getOrCreatePlayer(
  db: D1Database,
  pubkey: string,
  entryRoom: string,
): Promise<{ row: PlayerRow; created: boolean }> {
  const row = await db
    .prepare("SELECT * FROM players WHERE pubkey = ?")
    .bind(pubkey)
    .first<PlayerRow>();
  if (row) {
    // Pre-003 players still wearing a pubkey stub get a real name on arrival.
    if (!row.named && /^[0-9a-f]{8}$/.test(row.name)) {
      row.name = await uniqueName(db);
      await db.prepare("UPDATE players SET name = ? WHERE pubkey = ?").bind(row.name, pubkey).run();
    }
    // The world grew tougher, and so did you: anyone on the old cap is raised to
    // the current one — a one-time buff, arriving as a full wind. (Only ever
    // raises; a healthy player mid-run isn't docked.)
    if (row.max_hp < PLAYER_MAX_HP) {
      row.max_hp = PLAYER_MAX_HP;
      row.hp = PLAYER_MAX_HP;
      await db.prepare("UPDATE players SET max_hp = ?, hp = ? WHERE pubkey = ?").bind(PLAYER_MAX_HP, PLAYER_MAX_HP, pubkey).run();
    }
    return { row, created: false };
  }

  const player: PlayerRow = {
    pubkey,
    name: await uniqueName(db),
    named: 0,
    room_id: entryRoom,
    hp: PLAYER_MAX_HP,
    max_hp: PLAYER_MAX_HP,
    created_at: nowSec(),
    last_seen: nowSec(),
    kills: 0,
    deaths: 0,
    boss_kills: 0,
    pvp_kills: 0,
    stance: "steady",
    keeper_told: "", // a new wanderer has heard nobody out; every keeper starts at his first line
  };
  await db
    .prepare(
      "INSERT INTO players (pubkey, name, named, room_id, hp, max_hp, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(player.pubkey, player.name, player.named, player.room_id, player.hp, player.max_hp, player.created_at, player.last_seen)
    .run();
  return { row: player, created: true };
}

// Claim a display name. Returns false if another soul already answers to it.
export async function renamePlayer(
  db: D1Database,
  pubkey: string,
  name: string,
): Promise<boolean> {
  const taken = await db
    .prepare("SELECT pubkey FROM players WHERE name = ? COLLATE NOCASE AND pubkey != ?")
    .bind(name, pubkey)
    .first<{ pubkey: string }>();
  if (taken) return false;
  await db.prepare("UPDATE players SET name = ?, named = 1 WHERE pubkey = ?").bind(name, pubkey).run();
  return true;
}

export async function savePlayer(
  db: D1Database,
  pubkey: string,
  roomId: string,
  hp: number,
  exhaustion?: string,
): Promise<void> {
  if (exhaustion !== undefined) {
    await db.prepare("UPDATE players SET room_id = ?, hp = ?, last_seen = ?, exhaustion = ? WHERE pubkey = ?")
      .bind(roomId, hp, nowSec(), exhaustion, pubkey).run();
    return;
  }
  await db
    .prepare("UPDATE players SET room_id = ?, hp = ?, last_seen = ? WHERE pubkey = ?")
    .bind(roomId, hp, nowSec(), pubkey)
    .run();
}

// One carried thing: its ledger row, what it is, and whether the gate has
// sealed the claim (serial from the mint ledger; null = provisional).
export interface CarriedItem {
  rowId: string;
  itemId: string;
  serial: number | null;
  equipped: boolean; // worn/wielded — at most one per slot
  condition: number; // 0-100; use + rust wear it down (sealed gear is frozen)
  inviteCode?: string; // the standing letter this copy carries
  journalId?: string; // only a journal: the stable id its pages are keyed to
  loreId?: string; // engraved gear: the gate's mark — its deeds-ledger key, enduring past every serial (077)
  acquiredAt?: number; // unix seconds the row was cut/taken — the deep-heart rots against this
  containerAt?: number; // ms epoch this row entered its current container (mig 165) — the den's rust is worked out against it, lazily
  // THE TRAIT LOTTERY (099): what THIS copy rolled when it entered the world —
  // a comma list like the template's, on top of the template's own tags. Blank
  // for most gear. Parsed once into rolledMap; combat reads both (wearsTrait).
  rolledTraits?: string;
  rolledMap?: Map<string, number>;
  fuel?: number; // the hooded lantern only (mig 301): ms of fat in its well
  // Only ever on a keeping read by the stack (stacks.ts), never in a pack: this
  // row speaks for n alike, `laid` of them on the keeper's counter.
  n?: number;
  laid?: number;
}

// Carried = on the body (container ''). What sits in the lockbox or the vault
// is loaded separately and never scatters.
export async function loadInventory(db: D1Database, pubkey: string): Promise<CarriedItem[]> {
  const res = await db
    .prepare("SELECT id, item_id, signed_serial, equipped, condition, journal_id, invite_code, lore_id, acquired_at, rolled_traits, fuel FROM player_items WHERE pubkey = ? AND container = '' ORDER BY acquired_at")
    .bind(pubkey)
    .all<{ id: string; item_id: string; signed_serial: number | null; equipped: number; condition: number; journal_id: string; invite_code: string; lore_id: string; acquired_at: number; rolled_traits: string; fuel: number | null }>();
  return (res.results ?? []).map((r) => ({ rowId: r.id, itemId: r.item_id, serial: r.signed_serial, equipped: !!r.equipped, condition: r.condition ?? 100, journalId: r.journal_id || undefined, inviteCode: r.invite_code || undefined, loreId: r.lore_id || undefined, acquiredAt: r.acquired_at, rolledTraits: r.rolled_traits || undefined, rolledMap: rolledOf(r.rolled_traits), fuel: r.fuel || undefined }));
}

// Persist a gear instance's worn-down condition (rounded to the D1 integer).
// Called lazily — on leave, on seal, and when something breaks — not per tick.
export async function setItemCondition(db: D1Database, rowId: string, condition: number): Promise<void> {
  await db.prepare("UPDATE player_items SET condition = ? WHERE id = ?").bind(Math.max(0, Math.round(condition)), rowId).run();
}
// ...and the wear on many pieces at once: one trip to the database a hundred
// rows, not one a piece (a logout, a rebuilt body, a stiffening).
export async function setItemConditions(db: D1Database, items: { rowId: string; condition: number }[]): Promise<void> {
  if (!items.length) return;
  const st = db.prepare("UPDATE player_items SET condition = ? WHERE id = ?");
  for (let i = 0; i < items.length; i += 100) {
    await db.batch(items.slice(i, i + 100).map((c) => st.bind(Math.max(0, Math.round(c.condition)), c.rowId)));
  }
}
// What is in a lantern's well, in ms of burning (mig 301).
export async function setItemFuel(db: D1Database, rowId: string, fuel: number): Promise<void> {
  await db.prepare("UPDATE player_items SET fuel = ? WHERE id = ?").bind(Math.max(0, Math.round(fuel)), rowId).run();
}

// Rewrite a row's acquired_at (unix seconds). One caller today: the flood
// waterlogging a carried ration (events.wetRations, 2026-08-20) — the food's
// clock is pushed back past spoiling, and D1 must agree or a reload would
// hand the water out of it.
export async function setItemAcquiredAt(db: D1Database, rowId: string, at: number): Promise<void> {
  await db.prepare("UPDATE player_items SET acquired_at = ? WHERE id = ?").bind(at, rowId).run();
}

// Put a pack instance on, or take it off. The engine keeps at most one equipped
// item per slot; this just persists the flag so it survives a reconnect.
export async function setEquipped(db: D1Database, rowId: string, equipped: boolean): Promise<void> {
  await db.prepare("UPDATE player_items SET equipped = ? WHERE id = ?").bind(equipped ? 1 : 0, rowId).run();
}

// Raw rows for containers.ts, which applies the reading zone’s food rules.
// raw() hands the columns back in SELECT order, so a row is built once and not
// twice. KEEP the tuple below in the same order as BOX_COLS.
export const BOX_COLS = "id, item_id, signed_serial, condition, journal_id, invite_code, lore_id, acquired_at, rolled_traits, container_at, fuel";
export type BoxRow = [id: string, item_id: string, signed_serial: number | null, condition: number, journal_id: string, invite_code: string, lore_id: string, acquired_at: number, rolled_traits: string, container_at: number | null, fuel: number | null];
export async function readContainer(db: D1Database, pubkey: string, container: string): Promise<CarriedItem[]> {
  const rows = await db
    .prepare(`SELECT ${BOX_COLS} FROM player_items WHERE pubkey = ? AND container = ? ORDER BY acquired_at`)
    .bind(pubkey, container)
    .raw<BoxRow>();
  return rows.map(boxItem);
}
export const boxItem = (r: BoxRow): CarriedItem => ({ rowId: r[0], itemId: r[1], serial: r[2], equipped: false, condition: r[3] ?? 100, journalId: r[4] || undefined, inviteCode: r[5] || undefined, loreId: r[6] || undefined, acquiredAt: r[7], containerAt: r[9] ?? undefined, rolledTraits: r[8] || undefined, rolledMap: rolledOf(r[8]), fuel: r[10] || undefined });

// Move a pack instance into a gate container, or back onto the body (''). The
// equipped flag is always cleared — nothing stays wielded in a box.
// Claim a withdrawal only if this owner still has the row in that source.
export async function withdrawContainer(db: D1Database, rowId: string, pubkey: string, source: string): Promise<boolean> {
  const changed = await db.prepare("UPDATE player_items SET container = '', equipped = 0, container_at = ? WHERE id = ? AND pubkey = ? AND container = ?")
    .bind(Date.now(), rowId, pubkey, source).run();
  return changed.meta.changes === 1;
}

export async function setContainer(db: D1Database, rowId: string, container: string): Promise<void> {
  // container_at stamps WHEN it went in (mig 165). The den works its rust out
  // against this rather than on a tick, so the stamp has to move every time the
  // row changes hands between keepings — otherwise a piece shuffled box-to-box
  // would carry an old clock and rust for time it spent somewhere else.
  await db.prepare("UPDATE player_items SET container = ?, equipped = 0, container_at = ? WHERE id = ?")
    .bind(container, Date.now(), rowId).run();
}

// The gate seals a claim: one mint row, serial-numbered, and the pack entry
// remembers its number. Returns the serial.
export async function mintClaim(
  db: D1Database,
  rowId: string,
  itemId: string,
  rarity: string,
  pubkey: string,
): Promise<number> {
  const row = await db
    .prepare(
      "INSERT INTO mints (loot_id, item_id, rarity, pubkey, minted_at) VALUES (?, ?, ?, ?, ?) RETURNING serial",
    )
    .bind(rowId, itemId, rarity, pubkey, nowSec())
    .first<{ serial: number }>();
  const serial = row!.serial;
  await db.prepare("UPDATE player_items SET signed_serial = ? WHERE id = ?").bind(serial, rowId).run();
  return serial;
}

export async function setMintEvent(db: D1Database, serial: number, eventId: string): Promise<void> {
  await db.prepare("UPDATE mints SET event_id = ? WHERE serial = ?").bind(eventId, serial).run();
}

// THE RECKONING (mig 101). `lb_published_at` is CONSENT and nothing else.
//
// It used to be consent AND a snapshot: `publish score` froze your two numbers
// into lb_legend/lb_trophies and the board read those columns forever after. So
// the board did not show standings — it showed what people's numbers were
// whenever they last remembered to type the command, and an entry published in
// July still read July's figure in August. Now the numbers are computed LIVE at
// read time (see the boards below) and these columns are kept only as the
// Gamestr broadcast's record of what was last SENT, which is a different job.
export async function recordLeaderboard(db: D1Database, pubkey: string, legend: number, trophies: number): Promise<void> {
  await db
    .prepare("UPDATE players SET lb_legend = ?, lb_trophies = ?, lb_published_at = ? WHERE pubkey = ?")
    .bind(Math.max(0, Math.round(legend)), Math.max(0, Math.round(trophies)), nowSec(), pubkey)
    .run();
}

export interface LbEntry {
  pubkey: string;
  name: string;
  score: number;
}

// LEGEND, LIVE: boss kills and blood are columns on the row, so the whole board
// is one cheap query and can never be stale. Weights are passed in rather than
// imported — world.ts is the data layer and does not read tuning.
function legendExpr(bossPts: number, pvpPts: number, accountPts: number, chartPts: number): string {
  return `(boss_kills * ${bossPts} + pvp_kills * ${pvpPts} + kills + accounts * ${accountPts} + charted * ${chartPts})`;
}

// TROPHIES, LIVE: the barter value of every trophy a wanderer holds, anywhere
// that survives their death — the pack, the lockbox, the vault. Summed with a
// join rather than by loading each player's items, so this stays one query no
// matter how many people are on the board. `trophyIds` comes from the world
// (mob loot that is neither food nor gear); an empty list means the caller has
// no world loaded, and the board simply reads zero rather than throwing.
// THE HUNDRED-PARAMETER CEILING (found 2026-08-19, the boards stopped answering).
// This list used to go in as bound `?` marks, and the expression is used TWICE
// per query (select list and filter), so the trophy board bound 2N+1 parameters.
// D1 REFUSES A QUERY OVER 100 BOUND PARAMETERS, so the statement threw, the
// command threw, and every `leaderboard` came back "the dungeon stumbles."
//
// It had been running one parameter under the wire for a long time: 49 trophies
// in the world before the mountain = 99. The mountain's roster added 21 more and
// took it to 141, and the board has been dead since the morning it shipped.
//
// Fixed by INLINING the ids instead of binding them, which costs zero
// parameters and cannot be outgrown. These are our own template ids out of our
// own tables and never player text — but this builds SQL, so it is not taken on
// trust: anything that is not [a-z0-9_-] is dropped on the floor rather than
// escaped, because a trophy id has never looked like anything else and a
// surprise here should lose a row, not open a hole.
const SAFE_ID = /^[a-z0-9_-]+$/i;
function idList(ids: string[]): string {
  const safe = ids.filter((id) => SAFE_ID.test(id));
  return safe.length ? safe.map((id) => `'${id}'`).join(",") : "''";
}

function trophySumSelect(trophyIds: string[]): string {
  if (!trophyIds.length) return "0";
  const marks = idList(trophyIds);
  // ROUNDED, because barter values are fractional and a board is not the place
  // to show somebody 617.1. Matches the Math.round the publish path has always
  // applied.
  //
  // PACK + LOCKBOX + VAULT, exactly as `publish score` has always counted it —
  // NOT the den shelf. A shelf hoard arguably belongs on a trophy board now
  // that dens exist, but that is a design change nobody asked for, and silently
  // moving people up the board is the wrong way to make it.
  return `(SELECT IFNULL(ROUND(SUM(it.barter)), 0) FROM player_items pi
             JOIN item_templates it ON it.id = pi.item_id
            WHERE pi.pubkey = p.pubkey
              AND IFNULL(pi.container,'') IN ('', 'lockbox', 'vault')
              AND pi.item_id IN (${marks}))`;
}

// THE TROPHY BOARD IN ONE PASS (2026-11-10). The sum above is right for one
// wanderer, but the board used it twice per player (once to show the score,
// once to keep the zeros off), so every board read every entered player's
// items twice over: 18,000 rows a time, and two in every five rows the database
// read in a day. This is the same board as rows: each entered player's trophies
// are read once and added up, and only those worth something come back. The
// same containers, the same ids, the same rounding.
function trophyBoardRows(trophyIds: string[]): string {
  return `SELECT p.pubkey AS pubkey, p.name AS name, ROUND(SUM(it.barter)) AS score
            FROM players p
            JOIN player_items pi ON pi.pubkey = p.pubkey
            JOIN item_templates it ON it.id = pi.item_id
           WHERE p.lb_published_at IS NOT NULL
             AND IFNULL(pi.container,'') IN ('', 'lockbox', 'vault')
             AND pi.item_id IN (${idList(trophyIds)})
           GROUP BY p.pubkey
          HAVING score > 0`;
}

export async function loadLeaderboard(
  db: D1Database,
  board: "legend" | "trophies",
  limit: number,
  opts: { bossPts: number; pvpPts: number; accountPts: number; chartPts: number; trophyIds: string[] },
): Promise<LbEntry[]> {
  if (board === "trophies") {
    const res = await db
      .prepare(`${trophyBoardRows(opts.trophyIds)} ORDER BY score DESC, p.lb_published_at ASC LIMIT ?`)
      .bind(limit)
      .all<LbEntry>();
    return res.results ?? [];
  }
  const expr = legendExpr(opts.bossPts, opts.pvpPts, opts.accountPts, opts.chartPts);
  // The expression appears TWICE (select list and filter). It used to bind its
  // id list on both, which is what broke the board — the ids are inlined now
  // (trophySumSelect), so this binds exactly one parameter, always.
  const res = await db
    .prepare(`SELECT p.pubkey, p.name, ${expr} AS score FROM players p
               WHERE p.lb_published_at IS NOT NULL AND ${expr} > 0
               ORDER BY score DESC, p.lb_published_at ASC LIMIT ?`)
    .bind(limit)
    .all<LbEntry>();
  return res.results ?? [];
}

// A wanderer's own rank on a board (1-based), or null if they've not entered it.
export async function leaderboardRank(
  db: D1Database,
  pubkey: string,
  board: "legend" | "trophies",
  opts: { bossPts: number; pvpPts: number; accountPts: number; chartPts: number; trophyIds: string[] },
): Promise<{ rank: number; score: number } | null> {
  const expr = board === "trophies" ? trophySumSelect(opts.trophyIds) : legendExpr(opts.bossPts, opts.pvpPts, opts.accountPts, opts.chartPts);
  // Same fix as the board above: the ids are inlined, so each of these binds one.
  const me = await db
    .prepare(`SELECT ${expr} AS score, p.lb_published_at AS pub FROM players p WHERE p.pubkey = ?`)
    .bind(pubkey)
    .first<{ score: number; pub: number | null }>();
  if (!me || me.pub === null || me.score <= 0) return null;
  // Who is ahead: the trophy board counts off its one-pass rows, not the sum
  // run again for every player.
  const ahead = await db
    .prepare(board === "trophies"
      ? `SELECT COUNT(*) AS n FROM (${trophyBoardRows(opts.trophyIds)}) WHERE score > ?`
      : `SELECT COUNT(*) AS n FROM players p WHERE p.lb_published_at IS NOT NULL AND ${expr} > ?`)
    .bind(me.score)
    .first<{ n: number }>();
  return { rank: (ahead?.n ?? 0) + 1, score: me.score };
}

// A claim released on purpose (dropped, eaten): the seal cracks, the ledger notes it.
export async function voidMint(db: D1Database, serial: number): Promise<void> {
  await db.prepare("UPDATE mints SET voided_at = ? WHERE serial = ?").bind(nowSec(), serial).run();
}

export async function insertLoot(
  db: D1Database,
  id: string,
  pubkey: string,
  itemId: string,
  eventId: string | null,
  condition = 100, // gear pried off the fallen arrives worn, not fresh
  // A heart lifted off the floor keeps the hour it was CUT, not the hour it was
  // found — otherwise dropping a spent heart and picking it up again would wash
  // it clean, and the ten-minute window would mean nothing.
  acquiredAt = nowSec(),
  // What this copy rolled at mint (099). Blank for keeper stock and anything
  // already-owned; a fresh loot drop fills it. Set at insert so the row is
  // whole in one write, like condition.
  rolledTraits = "",
  journalId = "",
  fuel = 0,
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO player_items (id, pubkey, item_id, acquired_at, event_id, condition, rolled_traits, journal_id, fuel) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(id, pubkey, itemId, acquiredAt, eventId, condition, rolledTraits, journalId, Math.max(0, Math.round(fuel)))
    .run();
}

// Death scatters EVERYTHING carried — sealed included; the seal is title, not
// armor (rome's rule, 2026-07-05). Only the gate containers never stir.
// `exclude`: rows a concurrent settlement (trade.ts) has mid-flight to a new
// owner — this blanket delete runs off the CURRENT pubkey column, not the
// victim's in-memory `items` (already spliced clean of anything settling), so
// without this a row awaiting its `UPDATE pubkey` would still get swept here
// first and the reassignment would land on nothing. Named rows only; empty is
// the overwhelmingly common case and stays a plain unconditional delete.
export async function clearCarriedInventory(db: D1Database, pubkey: string, exclude?: string[]): Promise<void> {
  if (exclude && exclude.length) {
    const placeholders = exclude.map(() => "?").join(",");
    await db
      .prepare(`DELETE FROM player_items WHERE pubkey = ? AND container = '' AND id NOT IN (${placeholders})`)
      .bind(pubkey, ...exclude)
      .run();
    return;
  }
  await db
    .prepare("DELETE FROM player_items WHERE pubkey = ? AND container = ''")
    .bind(pubkey)
    .run();
}

// Removes one specific pack row (drop, eat, a fumbled weapon).
export async function removeItemRow(db: D1Database, rowId: string): Promise<void> {
  await db.prepare("DELETE FROM player_items WHERE id = ?").bind(rowId).run();
}
/** Several at once, in one trip: a box of food that has all turned. */
export async function removeItemRows(db: D1Database, rowIds: string[]): Promise<void> {
  if (rowIds.length) await db.prepare("DELETE FROM player_items WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(rowIds)).run();
}

// A struck deal, settled: every row that changed hands reassigned in ONE
// atomic write (trade.ts) — nothing can land half-sent (one side's rows
// moved, the other's not) even if the worker dies mid-call. Container resets
// to '' regardless of where it came from — you don't inherit someone else's
// lockbox or vault, it lands in your PACK, same as any other acquisition.
// Equipped clears too — worn gear comes off the body it leaves (same rule
// setContainer already applies whenever a piece leaves a body for a box).
export async function transferItems(db: D1Database, moves: { rowId: string; fromPubkey: string; toPubkey: string }[]): Promise<void> {
  if (!moves.length) return;
  if (moves.length > 16 || new Set(moves.map(m => m.rowId)).size !== moves.length) throw new Error("invalid trade rows");
  // One statement changes every owner or none. The ownership predicate is
  // evaluated against the statement's pre-update snapshot (materialized CTE).
  const eligible = moves.map(() => "(id = ? AND pubkey = ?)").join(" OR ");
  const cases = moves.map(() => "WHEN ? THEN ?").join(" ");
  const ids = moves.map(() => "?").join(",");
  const result = await db.prepare(`WITH eligible AS MATERIALIZED (SELECT id FROM player_items WHERE ${eligible})
    UPDATE player_items SET pubkey = CASE id ${cases} END, container = '', equipped = 0
    WHERE id IN (${ids}) AND (SELECT COUNT(*) FROM eligible) = ? RETURNING id`)
    .bind(...moves.flatMap(m => [m.rowId, m.fromPubkey]), ...moves.flatMap(m => [m.rowId, m.toPubkey]), ...moves.map(m => m.rowId), moves.length)
    .all<{ id: string }>();
  if (result.results.length !== moves.length) throw new Error("trade ownership changed");
}

// ---- journals: a bestiary keyed to the book, so it travels when the book does ----

// Stamp a pack row with the journal id it carries (set once, when the book
// first comes into the world; re-stamped onto the fresh row when it's picked
// back up so the pages find their book again).
export async function setItemJournalId(db: D1Database, rowId: string, journalId: string): Promise<void> {
  await db.prepare("UPDATE player_items SET journal_id = ? WHERE id = ?").bind(journalId, rowId).run();
}

// ---- the surveyor's ink: rooms charted onto one particular copy (097) ----
// Keyed by the same instanced identity a journal rides (journal_id on the pack
// row), so the drop/steal/death plumbing carries the ink with the paper.

export async function mapInkLoad(db: D1Database, mapId: string): Promise<string[]> {
  const res = await db
    .prepare("SELECT room_id FROM map_ink WHERE map_id = ?")
    .bind(mapId)
    .all<{ room_id: string }>();
  return (res.results ?? []).map((r) => r.room_id);
}

// Only how many, for a list that shows the number and not the rooms.
export async function mapInkCount(db: D1Database, mapId: string): Promise<number> {
  return (await db.prepare("SELECT COUNT(*) AS n FROM map_ink WHERE map_id = ?").bind(mapId).first<{ n: number }>())?.n ?? 0;
}

// The map walked whole: on the legend board once, and only the first time.
export async function creditChart(db: D1Database, pubkey: string): Promise<boolean> {
  const r = await db.prepare("UPDATE players SET charted = 1 WHERE pubkey = ? AND charted = 0").bind(pubkey).run();
  return !!r.meta?.changes;
}

export async function mapInkAdd(db: D1Database, mapId: string, roomId: string): Promise<void> {
  await db
    .prepare("INSERT OR IGNORE INTO map_ink (map_id, room_id) VALUES (?, ?)")
    .bind(mapId, roomId)
    .run();
}

// ---- the engraving: gear that remembers (077) ----
// The deeds ledger keys on lore_id — the gate's mark, cut at first sealing,
// enduring past every cracked serial and every floor it lies on.

export interface GearDeeds {
  kills: number;
  descents: number;
  owners: number;
  deaths: number;
}

export async function setItemLoreId(db: D1Database, rowId: string, loreId: string): Promise<void> {
  await db.prepare("UPDATE player_items SET lore_id = ? WHERE id = ?").bind(loreId, rowId).run();
}

export async function deedsCreate(db: D1Database, loreId: string, itemId: string, pubkey: string): Promise<void> {
  await db
    .prepare("INSERT OR IGNORE INTO gear_deeds (lore_id, item_id, owners, last_owner, engraved_at) VALUES (?, ?, 1, ?, ?)")
    .bind(loreId, itemId, pubkey, nowSec())
    .run();
}

export async function deedsLoad(db: D1Database, loreId: string): Promise<GearDeeds | null> {
  const row = await db
    .prepare("SELECT kills, descents, owners, deaths FROM gear_deeds WHERE lore_id = ?")
    .bind(loreId)
    .first<GearDeeds>();
  return row ?? null;
}

// One deed, one notch. The columns are closed-set so this stays injection-proof.
export async function deedsBump(db: D1Database, loreId: string, deed: "kills" | "descents" | "deaths"): Promise<void> {
  await db.prepare(`UPDATE gear_deeds SET ${deed} = ${deed} + 1 WHERE lore_id = ?`).bind(loreId).run();
}

// A sealing hand: if it isn't the hand the ledger last knew, the chain grows.
export async function deedsOwner(db: D1Database, loreId: string, pubkey: string): Promise<void> {
  await db
    .prepare("UPDATE gear_deeds SET owners = owners + 1, last_owner = ? WHERE lore_id = ? AND last_owner != ?")
    .bind(pubkey, loreId, pubkey)
    .run();
}

// When a pack row was acquired (epoch SECONDS). Used to tell whether a perishable
// thing (the corpse-key heart) is still fresh enough to be worth anything.
export async function itemAcquiredAt(db: D1Database, rowId: string): Promise<number | null> {
  const row = await db.prepare("SELECT acquired_at FROM player_items WHERE id = ?").bind(rowId).first<{ acquired_at: number }>();
  return row ? row.acquired_at : null;
}

export interface JournalRow {
  templateId: string;
  kills: number;
  studied: boolean;
  seen: string; // the behaviours it has been studied in, comma-packed (study.ts, mig 339)
  met: string;  // the regions the book has met it in (study or kill), comma-packed (mig 339)
}

// Every entry written in a given book.
export async function journalLoad(db: D1Database, journalId: string): Promise<JournalRow[]> {
  const res = await db
    .prepare("SELECT template_id, kills, studied, seen, met FROM journal_logs WHERE journal_id = ?")
    .bind(journalId)
    .all<{ template_id: string; kills: number; studied: number; seen: string | null; met: string | null }>();
  return (res.results ?? []).map((r) => ({ templateId: r.template_id, kills: r.kills, studied: !!r.studied, seen: r.seen ?? "", met: r.met ?? "" }));
}

// Only how many creatures are in it (mapInkCount's twin).
export async function journalCount(db: D1Database, journalId: string): Promise<number> {
  return (await db.prepare("SELECT COUNT(*) AS n FROM journal_logs WHERE journal_id = ?").bind(journalId).first<{ n: number }>())?.n ?? 0;
}

// The same two counts for a whole list of copies, in one trip however many maps
// and books a wanderer keeps. Ids with nothing written in them are left out.
export async function copySizes(db: D1Database, mapIds: string[], bookIds: string[]): Promise<{ maps: Map<string, number>; books: Map<string, number> }> {
  const maps = new Map<string, number>(), books = new Map<string, number>();
  const asks: D1PreparedStatement[] = [], into: Map<string, number>[] = [];
  for (const [ids, sql, out] of [
    [mapIds, "SELECT map_id AS id, COUNT(*) AS n FROM map_ink WHERE map_id IN (?) GROUP BY map_id", maps],
    [bookIds, "SELECT journal_id AS id, COUNT(*) AS n FROM journal_logs WHERE journal_id IN (?) GROUP BY journal_id", books],
  ] as const) {
    for (let i = 0; i < ids.length; i += 100) { // D1 binds a hundred at most
      const some = ids.slice(i, i + 100);
      asks.push(db.prepare(sql.replace("?", some.map(() => "?").join(","))).bind(...some));
      into.push(out);
    }
  }
  if (asks.length) (await db.batch<{ id: string; n: number }>(asks)).forEach((res, i) => { for (const r of res.results ?? []) into[i].set(r.id, r.n); });
  return { maps, books };
}

// Add the region just written (excluded.met) to a row's `met` list, once: left
// alone when it is blank or already there.
const metAdd = "CASE WHEN excluded.met = '' OR instr(',' || met || ',', ',' || excluded.met || ',') > 0 THEN met WHEN met = '' THEN excluded.met ELSE met || ',' || excluded.met END";

// One more kill of a creature, written in the book you were holding when it fell.
// `region` joins the places the book has met it (metAdd: once each, in order).
export async function journalBumpKill(db: D1Database, journalId: string, templateId: string, region = ""): Promise<void> {
  await db
    .prepare(
      "INSERT INTO journal_logs (journal_id, template_id, kills, studied, met) VALUES (?, ?, 1, 0, ?) " +
      "ON CONFLICT(journal_id, template_id) DO UPDATE SET kills = kills + 1, met = " + metAdd,
    )
    .bind(journalId, templateId, region)
    .run();
}

// The traits a journal has marked (studied or killed — the discovery ledger).
export async function journalTraitsLoad(db: D1Database, journalId: string): Promise<string[]> {
  const res = await db.prepare("SELECT trait FROM journal_traits WHERE journal_id = ?").bind(journalId).all<{ trait: string }>();
  return (res.results ?? []).map((r) => r.trait);
}

export async function journalTraitAdd(db: D1Database, journalId: string, trait: string): Promise<void> {
  await db.prepare("INSERT OR IGNORE INTO journal_traits (journal_id, trait, discovered_at) VALUES (?, ?, ?)")
    .bind(journalId, trait, Math.floor(Date.now() / 1000)).run();
}

// A FULL ACCOUNT FINISHED (2026-10-24): written once per kind per wanderer, to
// whoever's own study or kill completed the page, and kept like a kill (losing
// the book does not take it back). True when this was the first time.
// One transaction, counter first: the count moves only when the row is new, so
// a retry after a lost reply can never count the same account twice (settle.ts).
export async function creditAccount(db: D1Database, pubkey: string, templateId: string): Promise<boolean> {
  const [bump] = await db.batch([
    db.prepare("UPDATE players SET accounts = accounts + 1 WHERE pubkey = ? AND NOT EXISTS (SELECT 1 FROM player_accounts WHERE pubkey = ? AND template_id = ?)")
      .bind(pubkey, pubkey, templateId),
    db.prepare("INSERT OR IGNORE INTO player_accounts (pubkey, template_id, at) VALUES (?, ?, ?)")
      .bind(pubkey, templateId, Math.floor(Date.now() / 1000)),
  ]);
  return !!bump?.meta?.changes;
}

// Mark a creature studied in the book (the observation half of a full account),
// with every behaviour it has now been seen in (`seen`, packed by study.ts).
export async function journalStudy(db: D1Database, journalId: string, templateId: string, seen: string, region = ""): Promise<void> {
  await db
    .prepare(
      "INSERT INTO journal_logs (journal_id, template_id, kills, studied, seen, met) VALUES (?, ?, 0, 1, ?, ?) " +
      "ON CONFLICT(journal_id, template_id) DO UPDATE SET studied = 1, seen = excluded.seen, met = " + metAdd,
    )
    .bind(journalId, templateId, seen, region)
    .run();
}

export async function setItemInviteCode(db: D1Database, rowId: string, code: string): Promise<void> {
  await db.prepare("UPDATE player_items SET invite_code = ? WHERE id = ?").bind(code, rowId).run();
}

// Shared by wearing gear and first-entry provisioning; callers handle narration.
export async function equipCarried(db: D1Database, carried: CarriedItem, current?: CarriedItem): Promise<void> {
  if (current) {
    await setEquipped(db, current.rowId, false);
    current.equipped = false;
  }
  await setEquipped(db, carried.rowId, true);
  carried.equipped = true;
}
