import { creaturePass } from "./creature-pass";
import { healCreature } from "./creature-health";
import { hpLabel, wholeHp } from "./util";
import * as northRats from "./north-rats";
import { BUILD_ID } from "./build";
const BUILD_RESTART_EVERY_MS = 120_000;
// THE WORLD'S COPY OF A BODY NEVER OUTRANKS A NEWER SAVE (rome, 2026-11-05: a
// deploy's rebuild put him back where he had stood the day before, and a
// refresh put him right). The copy is written every beat, so a live one is
// within moments of the player row (the row is written just after it, and a
// slow save can take a while); one well older than the row's last save is
// left over, and building the wanderer from it moves them back in time. A
// minute of slack covers the slowest save and nothing a left-over copy is.
const BODY_SAVE_SLACK_MS = 60_000;
export function bodyNewerThanSave<B extends { savedAt: number }>(body: B | undefined, row: { last_seen?: number | null }): B | undefined {
  if (!body) return undefined;
  return body.savedAt + BODY_SAVE_SLACK_MS >= (row.last_seen ?? 0) * 1000 ? body : undefined;
}
import * as exhaustion from "./exhaustion";
import * as legendary from "./legendary";
import { SIG, SIG_BLEED_TICKS, SIG_GUARDED_ATK, SIG_DOGPILE, SIG_AMBUSH_MULT, SIG_CRIT_CHANCE, SIG_HARVEST_BLEED_TICKS, SIG_DEAD_ROLLS, sigOf } from "./legendary";
import * as herds from "./herds";
import * as groups from "./groups";
import * as beasts from "./beasts";
import * as conditions from "./conditions";
import * as chase from "./chase";
// One Durable Object per zone: the authoritative simulation — who's where,
// creature state, what lies on which floor.
//
// The world is a simulation, not a theme park. Creatures live: they wander,
// hunger, eat what smells good, flee when badly hurt, and hold grudges.
// The dead stay dead until something new migrates in. Wounds close only
// with rest or food. What you drop stays where you dropped it; what you
// carry scatters where you fall.
//
// Nothing ticks in an empty dungeon: the whole simulation (plus timestamp)
// persists in DO storage, and catchUp() fast-forwards what happened since
// the world was last observed. An idle dungeon costs nothing; a returning
// player finds a world that kept going without them.
//
// Wire shapes mirror the future protocol (NOMAD-PLAN.md) so step 4 is a
// transport swap, not a rewrite:
//   in  : { v:0, t:"cmd", text }              (becomes kind 24911)
//   out : { v:0, kind:24912, text }           personal view
//   out : { v:0, kind:24913, room, text }     public room feed
//   out : { v:0, t:"status", ... }            client UI helper, not protocol
//   out : { v:0, t:"ctx", suggest }           client UI helper, not protocol
import type { Env } from "./env";
import { closedCargo, perishes } from "./containers";
import { loadHeld, kindRows, many, escrowRows, looseCount, isStuff } from "./stacks";
import {
  loadWorld,
  getOrCreatePlayer,
  type PlayerRow,
  recordLeaderboard,
  recordDeath,
  savePlayer,
  loadInventory,
  setEquipped,
  setItemCondition, setItemConditions,
  insertLoot,
  removeItemRow,
  removeItemRows,
  clearCarriedInventory,
  voidMint,
  deedsBump,
  type World,
  type MobTemplate,
  type ItemTemplate,
  type CarriedItem,
  type Cache,
  type Region,
  trait,
  hasTrait,
  parseTraits,
  rolledOf,
  loadLeaderboard,
} from "./world";
import * as invites from "./invites";
import { RoomDistances } from "./room-distances";
import { clearRoutes, routeMemoryStats } from "./routes";
import { parse, HELP_TEXT, type Command } from "./parser";
import { randInt, chance, uuid, pick } from "./rng";
import { saveMark, cap, dirPhrase, nameMatches, parseOrdinal, rollGearCondition, shortName, isNight, isFullMoon, isDusk, isDawn, terrainOf, moonPhase, moonriseLine, worldDay, nightHuntMult, eclipsePhase, skyDark, isBloodMoon, fullMoonTonight, hashSeed, skyCovered, cometNight, moonKind } from "./zone-util";
import type { Stance, Session, Creature, Regrow, Trace, RotEntry, GroundInstance, SimState, EventState } from "./zone-types";
import * as floorstamp from "./floorstamp";
import type { Stamp } from "./floorstamp";
import { isGameKeyConfigured, signLootEvent, signSheetEvent, signFeedEvent, signScoreEvent, gamePubkey } from "./signing";
import { publishEvent, publishScore, relayList } from "./relay";
import * as gate from "./gate";
import * as inspect from "./inspect";
import * as ai from "./ai";
import * as quiet from "./quiet";
import * as hungerlog from "./hungerlog";
import * as starve from "./starve";
import { groupRevision } from "./group-revision";
import * as simstore from "./simstore";
import { recoverGate, type Spill } from "./gate-ledger";
import * as light from "./light";
import * as grass from "./grass";
import * as finds from "./finds";
import * as trail from "./trail";
import * as lore from "./lore";
import { soundscapeFor, soundKey } from "./sound";
import * as chips from "./chips";
import * as paths from "./paths";
import * as ways from "./ways";
import * as clues from "./clues";
import * as keys from "./keys";
import * as events from "./events";
import * as verbs from "./verbs";
import * as pvp from "./pvp";
import * as trade from "./trade";
import * as den from "./den";
import * as carving from "./carving";
import * as manhunter from "./manhunter";
import * as chronicle from "./chronicle";
import * as aliases from "./aliases";
import * as follow from "./follow";
import * as campfire from "./campfire";
import * as finale from "./goodleave-won";
import * as body from "./body";
import * as ratking from "./ratking";
import * as whiteroe from "./whiteroe";
import * as feverrat from "./feverrat";
import * as rising from "./rising";
import * as cough from "./cough";
import * as dice from "./dice";
import * as works from "./works";
import * as country from "./country";
import * as jobs from "./jobs";
import * as wanderer from "./wanderer";
import type { TownNoise } from "./town-acts";
import * as unthank from "./unthank";
import * as cutter from "./letter-cutter";
import * as posters from "./market-posters";
import * as trades from "./trades";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as smokes from "./smokes";
import * as town from "./town";
import * as tollmen from "./tollmen";
import * as goodleave from "./goodleave";
import { rollBox } from "./box-roll";
import * as lamps from "./goodleave-lamps";
import { BOX_GROUND } from "./box-ground";
import { groundNow, groundTurn } from "./ground-now";
import { STANDER } from "./far-life";
import * as wildPlaces from "./wild-places";
import * as notBone from "./not-bone";
import { LAKE_ROOMS } from "./works-life";
import { HUNTSMAN } from "./places-life";
import * as styles from "./styles";
import * as cave from "./cave";
import * as settle from "./settle";
import * as slowlog from "./slowlog";
import * as caveShift from "./cave-shift";
import * as ratnest from "./ratnest";
import * as worldwork from "./worldwork";
import * as cavework from "./cavework";
import * as beats from "./beats";
import * as badges from "./badges";
import * as wildTraits from "./wild-traits";
import type { WorksPlan } from "./works";
import type { WorksWear } from "./zone-data";
import { wordsOf, voiceOf, PLACE_VOICES, PLACE_DARK } from "./north-places";
import { heardAs } from "./heard-lines";
import { MAP_QUARTERS, QUARTER_AMBIENCE, QUARTER_DARK, DOOR_ARC_LINES, DOOR_BOARD_TOP, SIGNPOSTS, WAYSTONES, waystoneLine, wayFar } from "./detail";
import { FORGE_STOCK, SMELTS,
  TURNING_BOARS,
  TICK_MS, TICK_SIM_FLUSH_MS, TICK_SLOW_LOG_MS, IDLE_TICK_MS, IDLE_MIDPOINT_MS, HOT_WINDOW_MS, IDLE_TIMEOUT_MS, COMBAT_ROUND_MS, PLAYER_DMG_MIN, PLAYER_DMG_MAX, CRIT_CHANCE, FUMBLE_CHANCE,
  GROUND_ROOTED,
  ARMOR_WEAR, SEALED_WEAR_MULT, GEAR_WORN_AT, GEAR_FAILING_AT, ARMOR_K, RUST_PER_TICK, PACK_RUST_FLOOR, FLOOR_RUST_PER_HOUR, FLOOR_RUST_STEP_MS, materialDamp, MATERIAL_STONE, MATERIAL_BONE, MATERIAL_WOOD, MATERIAL_HIDE, MATERIAL_CLOTH, MATERIAL_BRONZE, MATERIAL_GREY, isMetal, WOUNDED_FRACTION, WOUNDED_DMG_MULT,
  WOUNDED_FUMBLE_BONUS, WOUNDED_DROP_ODDS, AUTO_EAT_FRACTION, AMBUSH_MULT, THROW_DMG_MIN, THROW_DMG_MAX,
  THROW_COOLDOWN_MS, THROW_SHATTER, THROW_SHATTER_HOLLOW, THROW_TOUGH, PAST_MENDING, strikeWear, DODGE_MAX, DODGE_ZERO_AT, POISE_PER_WEIGHT, POISE_CAP, PACK_WEIGHT_SHARE, PACK_QUIET_KG, QUICK_LOAD, BALANCE_KG,
  STANCE, RECKLESS_MISS, SHIELD_DRAG_FREE, SHIELD_DRAG_PER_BLOCK, GUARDED_BLOCK_BONUS, GUARDED_WOUND_ODDS, STAGGER_BONUS, PACK_CAP, PACK_FOOD_CAP, PADDED_STUN_MULT, WARDHIDE_WOUND_ODDS, wardAt, BLEED_ODDS,
  TRIP_ODDS, TRIP_HOLD_MS, POCKETED_BONUS,
  HOBBLE_ODDS, HOBBLE_FLEE_MS, VITALS_PVE, VITALS_ARMOR_FULL, findsVitals, BIG_VITALS, BODY_HOLD_MS, VITALS_CREATURE, RAT_KING,
  VITALS_HOUND, VITALS_KILLS, VITALS_KICKER, VITALS_DARK,
  SLICK_SEIZE_MULT, SLICK_BREAK_BONUS, CORRODERS, CORRODE_WEAR,
  CACHE_EMPTY_ODDS, ROCK_SMASH_ODDS, HAMMERSTONE_SMASH_ODDS, LATCH_GIVE_STEP, LATCH_GIVE_MAX, ROCK_LATCH_WEAR,
  HAMMERSTONE_HAUNTS, STONE_GROUND_CAP, STONE_ROLL_MIN_MS, STONE_ROLL_MAX_MS, STONE_MINT_ODDS, STONE_WEAR,
  BRAND_ITEM, BRAND_HAUNTS, BRAND_GROUND_CAP, BRAND_ROLL_MIN_MS, BRAND_ROLL_MAX_MS, BRAND_MINT_ODDS,
  GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS, RELIABLE_GEAR, FLOOR_KEEPS, DICE_REGROW, STRAY_DECAY, WILT_LINES,
  MAP_ITEMS, JOB_NOTE, JOB_FIND, JOB_PARCEL, JOURNAL_ITEM, RATE_CAPACITY, RATE_REFILL_PER_SEC, REST_REGEN_PER_TICK, FIRE_REST_REGEN_PER_TICK, COLD_REST_SKIP, WIND_HEED_MULT, WIND_CHILL_REST_SKIP, FEVER_MEND_MULT, MOB_BLOODTHIRSTY_FLEE_MULT, MOB_BUTTERFINGERS_MULT, MOB_WEAKGRIP_MULT, MOB_SKITTISH_FLEE_MULT, MOB_MARKED_FLEE_MULT, MOB_KEEPS_DROP_MULT, MOB_SHADOW_DMG_MULT, MOB_PATIENT_MULT, MOB_UNDERTOW_MULT, RUT_NOISE_MASK, FLUSH_INTERVAL_MS, PLAYER_SAVE_MAX_MS, SIM_STEP_MS, CATCHUP_CAP_MS, CATCHUP_MAX_STEPS,
  FOOD_LOCKBOX_STACK, FLOOR_ITEMS_BRIEF,
  CREATURE_HEAL_PER_MIN, HUNGER_MAX, HUNGRY_AT, WANDER_MIN_MS, WANDER_MAX_MS, 
  FLEE_BELOW, FLEE_CHANCE, COMBAT_NOISE_EVERY_MS, NOISE_HEED_ODDS, DOGPILE_CAP, CROWD_CAP, LINKDEAD_MS, RAIN_NOISE_MASK,
  huntRareBloodsAsBase, ARMOR_SLOTS, BLEED_TICKS, BLEED_STACK_CAP, BLEED_KILL_ODDS, BANDAGE_FRACTION, TRACE_LIFE_MS, TRACE_CAP, CARVE_CAP, ROT_MS, PICKED_CLEAN_MS, LORE_LINE,
  WEATHER_NIGHT, NIGHT_COMET, DAY_CYCLE_MS, SUMMIT_BOSSES, SUN_LINES, HOLLOW, BLOODLESS, GRAVE_FLESH, DROWNED_GOD, GOD_ROUSE_MS, KING_WORDS, THIEVES, RUNNERS, BROODERS, SENTINELS, AGGRESSIVE, HOUND_WAKE_MS, HOUND_HEADS,
  BLOOD_MOON_EYES_ROOM, BLOOD_MOON_EYES_DARK,
  SNOW_NOISE_MULT,
  RING_KEY, RING_LAST_KEY_ODDS, UNFORCED_KEYS, MOON_DOOR_KEY, TIDE_DOOR_KEY, RIDDLE_DOOR_KEY, MOON_DOOR_OPEN, MOON_DOOR_OPEN_BLOOD, MOON_DOOR_SHUT, TIDE_DOOR_OPEN, TIDE_DOOR_SHUT, TIDE_DOOR_SILT, DOOR_PRIZE_BOXES, STAYS_HOME_BOXES, PRIZE_EMPTY_ODDS, PRIZE_EMPTY_LINES,
  BELL_DOOR_KEY, BELL_DOOR_SHUT, BELL_DOOR_TREMBLE, BELL_DOOR_OPEN,
  TIDE_SILT_COURSES, TIDE_PRY_MS, TIDE_DIGGING_TOOLS, tideSiltLine, TIDE_PRY_WET, TIDE_PRY_SETTLE, TIDE_PRY_TOOL_HINT, TIDE_PRY_MAKING, TIDE_PRY_OPEN,
  HABIT_ODDS, HABIT_COOLDOWN_MS, HABITS, HABIT_SKY, HABIT_NIGHT, HABIT_FIRE, HABIT_DEEP, HABIT_GRAVES, QUIRK_ODDS, QUIRK_COOLDOWN_MS, TREASURE_QUIRKS,
  BOLT_TIRE_MS, BOLT_HOLD_ODDS, BOLT_HOLD,
  SHELTER_ROOMS, YEW_ROOM, GIBBET_ROOM,
  WAKE_NOISE, RARITY_RANK,
  HOARDERS, HOARD_CARRY_CAP, HOARD_KEEP, feastCostume,
  SCAVENGERS, trueScavenger, eatsCarrion, haulsLoot, VERMIN, DIRE_ROUSE_MS, STARVE_HUNTS_ODDS, WOUNDED_PREY_ODDS, THIEF_ROB_ODDS, MOON_THIEF_MULT, THIEF_LIFT_ODDS, THIEF_LIFT_DEFAULT, thiefWords, thiefSay, type ThiefWords, SEIZE_WORDS, BOLD_DMG_MULT, DROWNERS, SEIZE_ODDS, SEIZE_BREAK_ODDS, SEIZE_DMG_MULT, SEIZE_DROWN_ODDS, SEIZE_DROWN_FRACTION, LURKERS, ROOTED, FIREKEEPERS, MOON_KIND_ROOM, WATCH_CALLS, CANTOR_CUT_LINES, REVENANTS,
  CHAINMAN_TMPL, CHAINMAN_ROLL_MIN_MS, CHAINMAN_ROLL_MAX_MS, CHAINMAN_ODDS, CHAINMAN_STAY_MIN_MS, CHAINMAN_STAY_MAX_MS, CHAINMAN_LEAVES,
  BAD_TRAIT_POOL, BAD_TRAIT_SHARE, SECOND_TRAIT_ODDS, TEMPERED_WEAR_MULT, BRITTLE_WEAR_MULT, GREASED_RUST_MULT, PITTED_RUST_MULT, FLEECED_COLD_MULT, SODDEN_COLD_MULT, CHILL_MEND_MULT,
  REVIVE_FRAC, RISE_LIMIT, PLAYER_HIT, WEAPON_VERBS, PIERCE_TELL, PIERCE_TELL_FLESH, BLUNT_TELL, BLUNT_TELL_BONE, BLEED_TELL, BONE_DRY_TELL, CRIT_FLOURISH, CREATURE_HIT, CREATURE_VITALS, BITERS, BEAKS, COILS, SMALL_BITE, KILL_SMALL, KILL_BIG, MOB_HIT, MOB_VITALS,
  BLUNT_ARMOR_IGNORE, STAGGER_WINDOW_MS, STAGGER_STUN_BONUS, STAGGER_ARMOR_BONUS, STAGGER_CLEAVE_DMG_BONUS, STAGGER_EDGE_TELL,
  ECLIPSE_DARK, REGION_LABELS, NIGHT_LIT, GATE_ROOMS,
  DEEP_ROOMS, WARRENS_ROOMS, AMBIENCE, ROOM_AMBIENCE, MOTES, MOTES_ODDS, AMBIENT_COOLDOWN_MS, AMBIENT_ODDS, RECONNECT_GRACE_MS, SEAMLESS_RECONNECT_MS,
  GATEHOUSE_AMBIENT_COOLDOWN_MS, GATEHOUSE_AMBIENT_ODDS, GATEHOUSE_AMBIENT_CEILING_MS, KEEPER_DELAY_MIN_MS, KEEPER_DELAY_MAX_MS,
  DEEP_HEART, DEEP_DOOR_KEY, SURFACE_INTERVAL_MS, HEART_ROT_SEC, ALTAR_ROOMS,
  SIM_RADIUS, SLOW_ECOLOGY_MS, ESCAPE_TMPL, PACK_HUNT_RANGE,
  LB_GENRES, LB_BOSS_PTS, LB_PVP_PTS, LB_ACCOUNT_PTS, LB_CHART_PTS,
  TRAIT_POOL, STAT_SAYS, STAT_WORD, TRAIT_COUNTED, TRAIT_ROLL_ODDS, KEEN_BARE_BLEED_ODDS, WEAPON_CLASS_TRAIT, TRAIT_MATERIAL, materialOf, traitAdj, traitTell, playerBleedOdds,
  poseAtRoom, GUARD_SPOIL_ODDS, GUARD_SPOIL,
  STARVING_AT, WHITE_ROE, WALKING_DEAD, FEVER_RAT, bossStands, drakeSky, DARK_ROOMS, seesArt, ART_ROOMS, OUTDOOR_ROOMS, OUTDOOR_REGIONS, INDOOR_ROOMS, ROOF_SHOWS_OUTSIDE, CAVE_MOUTHS, MOUTH_WEATHER, FORAGE_ROOMS, FORAGE_REGIONS, FORTRESS_BANDS, SURFACE_BANDS, MOUNTAIN_HEARD_BANDS, DARK_TOUCH, PATROLS, CURE_RECIPES, COOK_RECIPES, SMOKEHOUSE_ROOM, FOOD_KEEPS, SCRAP_ID, SMELT_SCRAP_PER_IRON,
  SMOKE_TORCH_ROLL_MIN_MS, SMOKE_TORCH_ROLL_MAX_MS, SMOKE_TORCH_MINT_ODDS, SMOKE_TORCH_GROUND_CAP,
  CARRION_ROLL_MIN_MS, CARRION_ROLL_MAX_MS, CARRION_MINT_ODDS, CORPSE_TRACES,
  LANTERN_ITEM, LANTERN_FAT_MS, FAT_ITEM, FAT_DROPS, isLantern, lumpMs, LEATHER_DROPS, BONE_DROPS, LEATHER_ID, BONE_BITS_ID, TORCH_ITEM, PACK_TORCH_CAP, PACK_DRESSING_CAP,
  FEED_KILL, FEED_VITAL, FEED_STUN, FEED_BLEED, FEED_HOBBLE, FEED_PVP_KILL, FEED_PVP_VITAL, FEED_REST_CAUGHT,
  MARKERS, MARK_MS, MARK_HEED_MULT, MARK_CALL_ODDS, SWEEPERS,
  FERRY_DRAG_ROOM, FERRY_DRAG_ODDS, FERRY_DRAG_MAX, SLOW_TO_NOTICE, CROWS, CROW_ROUSE_RADIUS, CROW_CALL_ODDS, RAVEN_NEST_ROOMS, RAVEN_SCOOPERS,
  groundWord, carveMedium, REST_TRACE, throwLand, metalFall,
  PRICKLY, PRICK_LINES, MOSS_SPOT, MOSS_SPOT_SLOT_MS, OWN_FORAGE_GROUNDS, OWN_FORAGE_ROOMS,
} from "./zone-data";

import { PrivateMessages } from "./private-messages";
import { EventQueue, MAX_FRAME_BYTES, MAX_COMMAND_CHARS, MAX_BATCH_ROWS, SECRET_INPUT, cleanCommand, dialId } from "./security";

// Per-save dictionaries have different keys and ordering as creatures leave
// tracks and items move. Copy directly without an intermediate pair per key.
function saveRecord<T>(source: ReadonlyMap<string, T>): Record<string, T> {
  const out: Record<string, T> = Object.create(null);
  source.forEach((value, key) => { out[key] = value; });
  return out;
}

function explorationRecord(source: ReadonlyMap<string, Set<string>>): Record<string, string[]> {
  const out: Record<string, string[]> = Object.create(null);
  source.forEach((rooms, pk) => { if (rooms.size) out[pk] = [...rooms]; });
  return out;
}

function creatureInPlayerCombat(c: Creature, players: readonly Session[]): boolean {
  if (c.target) return true;
  for (const s of players) if (s.target === c.id && s.roomId === c.roomId) return true;
  return false;
}

// One line of something heard next door, as the wire carries it. The noise's
// own kind and maker ride along when the line has them, with the way it came.
function heardFrame(room: string, text: string, cls: string | undefined,
  snd: { mob?: string; act: string } | undefined, dir: string): string {
  const f: Record<string, unknown> = { v: 0, kind: 24913, room, text };
  if (cls) f.cls = cls;
  if (snd) { f.act = snd.act; f.dir = dir; if (snd.mob) f.mob = snd.mob; }
  return JSON.stringify(f);
}

// FOOTPRINTS READ THE GROUND THEY ARE IN (Luna, 2026-10-20: "footprints disturb
// the dust here" just after a rain). The line was written when the keep's halls
// were all there was: dust indoors, "the ground" outside, and no weather. It went
// by region, so an open courtyard of the keep had dust under the rain. It goes by
// the ROOM now - dust only under a roof - and an open room reads its own sky:
// prints filling with rain while it falls, pressed into mud while the ground is
// wet (the same spell that makes them last: mudDeepens), broken into snow on a
// snowed mountain.
function passageLine(z: ZoneDO, roomId: string, region: string, age: number): string {
  const fresh = age < 10 * 60_000;
  const open = OUTDOOR_ROOMS.has(roomId);
  if (open && events.snowed(z, roomId)) return fresh
    ? "The snow is freshly broken — someone passed this way minutes ago."
    : "Footprints break the snow here, softening at their edges.";
  if (events.raining(z, roomId)) return fresh
    ? "Fresh prints in the wet ground are filling with rain — someone passed this way minutes ago."
    : "Rain-blurred footprints mark the ground here.";
  if (events.muddy(z, roomId)) return fresh
    ? "The mud is freshly churned — someone passed this way minutes ago."
    : "Footprints are pressed deep into the mud here.";
  // cap(track), not "The " + track: the phrase carries its own article, so the
  // literal produced "The the ground is freshly disturbed" in every outdoor
  // band. Caught on the mountain, live, an hour after it shipped.
  const track = !open && (region === "upper" || region === "deep" || region === "gate" || region === "cave") ? "the dust" : "the ground";
  return fresh ? `${cap(track)} is freshly disturbed — someone passed this way minutes ago.` : `Footprints disturb ${track} here.`;
}

// Dawn 1, dusk 2, any other hour 0: the low light the fog has to be graded for.
function lowLight(now = Date.now()): number {
  return isDawn(now) ? 1 : isDusk(now) ? 2 : 0;
}

// KILL SIGN READS IN MORE THAN ONE WAY (rome, 2026-10-28: give the text more
// variety). Each kill picks its wording from its own time of death, so the
// same kill reads the same on every look and the next one reads differently.
function killPick<T>(pool: T[], at: number, salt = ""): T {
  return pool[(Math.imul(hashSeed(salt + ":" + at), 2654435761) >>> 16) % pool.length];
}
const KILL_ONE_FRESH = [
  (g: string) => `Something was killed here and eaten where it fell: hair, ${g} torn up, and not much left.`,
  (g: string) => `A kill, not long since: ${g} gouged, hair everywhere, and only scraps where it was eaten.`,
  (g: string) => `Something was pulled down and eaten here. The blood on ${g} is still dark and wet, and there is hair in it.`,
  (g: string) => `Fresh kill sign: hair, ${g} scuffed and bloodied, and a few gnawed scraps where something was eaten in a hurry.`,
];
const KILL_ONE_OLD = [
  (g: string) => "A kill, a while back: tufts of hair and a dark patch where something was eaten.",
  (g: string) => `An old kill: a stain gone dark on ${g}, and hair caught in it. Nothing else is left.`,
  (g: string) => "Something was eaten here a while ago. A dark patch and a few tufts of hair are all that remain.",
];
// The count line, when every kill is one size.
const KILL_MANY_FRESH = [
  (n: string, g: string) => `${cap(n)} kills here, eaten where they fell: hair, ${g} torn up, and not much left of any of them.`,
  (n: string, g: string) => `${cap(n)} kills on this ground, all of them recent: blood and hair everywhere, ${g} churned.`,
  (n: string, g: string) => `Something has been killing here: ${n} kills, all fresh, with hair and scraps all over ${g}.`,
];
const KILL_MANY_OLD = [
  (n: string, g: string) => `${cap(n)} kills here, a while back: tufts of hair and dark patches where things were eaten.`,
  (n: string, g: string) => `${cap(n)} old kills on this ground: dark patches and dry hair, nothing worth the taking.`,
  (n: string, g: string) => `This ground has seen ${n} kills, none of them recent: stains gone dark on ${g}, and hair.`,
];
const KILL_MANY_MIXED = [
  (n: string, f: string, o: string, g: string, oneOld: boolean) => `${cap(n)} kills here, eaten where they fell: ${f} fresh, with hair and ${g} torn up, and ${o} older, just tufts of hair and ${oneOld ? "a dark patch" : "dark patches"}.`,
  (n: string, f: string, o: string, g: string) => `${cap(n)} kills on this ground: ${f} still wet, ${o} long gone dark, and hair on all of it.`,
  (n: string, f: string, o: string, g: string) => `Something keeps killing here. ${cap(n)} kills: ${f} fresh, blood still on ${g}, and ${o} older, gone to dark stains.`,
];
// What each size leaves, fresh and old, for one kill and for several.
type KillLeft = (fur: string, g: string) => string;
const KILL_LEFT: Record<"small" | "middling" | "big", { fresh: KillLeft[]; old: KillLeft[]; freshMany: KillLeft[]; oldMany: KillLeft[] }> = {
  small: {
    fresh: [(f) => `a smear of blood and a scrap of ${f}`, (f) => `a bloodied tuft of ${f} and little else`, (f) => `a few drops of blood and some ${f}`],
    old: [(f) => `a dry smear and a scrap of ${f}`, (f) => `a scrap of ${f} stuck to a dark spot`],
    freshMany: [(f) => `smears of blood and scraps of ${f}`, (f) => `bloodied tufts of ${f} here and there`],
    oldMany: [(f) => `dry smears and scraps of ${f}`, (f) => `scraps of ${f} stuck to dark spots`],
  },
  middling: {
    fresh: [(f, g) => `hair and ${g} torn up`, () => "blood, hair and gnawed scraps", (f, g) => `torn ${g} and hair in the blood`],
    old: [() => "tufts of hair and a dark patch", () => "a dark stain and dry hair"],
    freshMany: [(f, g) => `hair and ${g} torn up`, () => "blood, hair and gnawed scraps"],
    oldMany: [() => "tufts of hair and dark patches", () => "dark stains and dry hair"],
  },
  big: {
    fresh: [(f, g) => `${g} torn up wide and bones cracked open`, () => "a great dark pool and split bones", () => "cracked bones and hair everywhere"],
    old: [() => "cracked bones and a wide dark patch", () => "bones picked clean and a broad stain"],
    freshMany: [(f, g) => `${g} torn up wide and bones cracked open`, () => "great dark pools and split bones"],
    oldMany: [() => "cracked bones and wide dark patches", () => "bones picked clean and broad stains"],
  },
};
// SEVERAL KILLS OF DIFFERENT SIZES ON ONE GROUND (traceLines). One short
// sentence per size, smallest first: how many, how old, what is left. From
// five kills up it is a tally. Never what they were or what killed them. Null
// when every kill is one size, which keeps the plain count line.
function mixedKillsLine(kills: Trace[], now: number, ground: string, num: (k: number) => string): string | null {
  const size = (t: Trace) => KILL_SMALL.has(t.prey!) ? 0 : KILL_BIG.has(t.prey!) ? 2 : 1;
  const groups = [0, 1, 2].map((z) => kills.filter((t) => size(t) === z));
  if (groups.filter((g) => g.length).length < 2) return null;
  const isFresh = (t: Trace) => now - t.at < 3_600_000;
  const fur = (g: Trace[]) => { const p = g[0].prey!; return BEAKS.has(p) || p === "oystercatcher" ? "feathers" : COILS.has(p) ? "scales" : p.endsWith("-crab") ? "broken shell" : "fur"; };
  const words = ["small", "middling", "big"] as const;
  const n = num(kills.length), at = kills[0].at;
  if (kills.length >= 5) {
    const tally = groups.map((g, z) => g.length ? `${num(g.length)} ${words[z]}` : "").filter(Boolean);
    const left = groups.map((g, z) => !g.length ? "" : z === 0 ? fur(g) : z === 1 ? "hair" : "cracked bones").filter(Boolean);
    const list = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0];
    const newest = isFresh(kills[0]) ? "the newest still fresh" : "all of them a while back";
    return killPick([
      () => `${cap(n)} kills here: ${list(tally)}, ${newest}. ${cap(list(left))} all over ${ground}.`,
      () => `This ground has become a killing floor: ${n} kills, ${list(tally)}, ${newest}. ${cap(list(left))} everywhere.`,
      () => `${cap(n)} kills on this one stretch of ground: ${list(tally)}. ${cap(list(left))}, ${newest}.`,
    ], at, "tally")();
  }
  const parts = groups.map((g, z) => {
    if (!g.length) return "";
    const f = g.filter(isFresh).length;
    const w = words[z];
    const who = g.length === 1 ? `A ${w} one` : `${cap(num(g.length))} ${w} ones`;
    const age = f === g.length ? (g.length === 1 ? "fresh" : g.length === 2 ? "both fresh" : "all fresh")
      : f === 0 ? (g.length === 1 ? "older" : g.length === 2 ? "both older" : "all older")
      : `${num(f)} still fresh`;
    const pool = KILL_LEFT[w][(f ? "fresh" : "old") + (g.length > 1 ? "Many" : "") as "fresh" | "old" | "freshMany" | "oldMany"];
    return `${who}, ${age}: ${killPick(pool, g[0].at, w)(fur(g), ground)}.`;
  }).filter(Boolean);
  return `${killPick([`${cap(n)} kills here.`, `${cap(n)} kills on this ground.`, `Something has made ${n} kills here.`], at, "open")} ${parts.join(" ")}`;
}

// Readers can still be iterating a room when a creature moves or dies.
// Keep the old list until its first difference, then copy the matching prefix.
type RoomBucket = { list: Creature[]; seen: number; writing: boolean };
type RoomLists = Map<string, RoomBucket>;
type ReplayPosition = { c: Creature; key: string | undefined; seq: number; gen: number };

function reconcileRooms(creatures: Map<string, Creature>, rooms: RoomLists,
    positions?: Map<string, ReplayPosition>, gen = 0, order?: WeakMap<Creature, number>): void {
  let seq = 0;
  creatures.forEach((c) => {
    const key = c.aloft === undefined ? c.roomId : undefined;
    if (order) order.set(c, seq++);
    if (positions) {
      // Map.set on an existing id keeps its place. Delete + insert moves it
      // to the end. Take the order directly from the map, including fliers.
      const entry = positions.get(c.id);
      if (entry) {
        entry.c = c;
        entry.key = key;
        entry.seq = seq;
        entry.gen = gen;
      } else positions.set(c.id, { c, key, seq, gen });
      seq++;
    }
    if (key === undefined) return;
    const room = rooms.get(key);
    if (!room) {
      rooms.set(key, { list: [c], seen: 1, writing: true });
      return;
    }
    if (!room.writing && room.list[room.seen] !== c) {
      room.list = room.list.slice(0, room.seen);
      room.writing = true;
    }
    if (room.writing) room.list.push(c);
    room.seen++;
  });
  rooms.forEach((room, key) => {
    if (!room.seen) { rooms.delete(key); return; }
    if (room.seen < room.list.length) room.list = room.list.slice(0, room.seen);
    room.seen = 0;
    room.writing = false;
  });
  if (positions && positions.size > seq) {
    for (const entry of positions.values()) {
      if (entry.gen !== gen) positions.delete(entry.c.id);
    }
  }
}

// A known step changes at most two lists. A lone creature can carry its
// entire list to an empty room without changing anything a reader holds.
function moveBetweenRooms(rooms: RoomLists, c: Creature, from: string | undefined,
    to: string | undefined, insertAt: number): boolean {
  if (from === to) return from === undefined || rooms.get(from)?.list.includes(c) === true;
  const dest = to === undefined ? undefined : rooms.get(to);
  if (from !== undefined) {
    const source = rooms.get(from);
    if (!source) return false;
    const i = source.list.indexOf(c);
    if (i < 0) return false;
    if (source.list.length === 1) {
      rooms.delete(from);
      if (to !== undefined && !dest) { rooms.set(to, source); return true; }
    } else {
      const next = source.list.slice();
      next.splice(i, 1);
      source.list = next;
    }
  }
  if (dest) {
    const next = dest.list.slice();
    next.splice(insertAt, 0, c);
    dest.list = next;
  } else if (to !== undefined) rooms.set(to, { list: [c], seen: 0, writing: false });
  return true;
}

// Only catch-up keeps per-creature positions across its many thousands of moves.
class ReplayRoomIndex {
  private byRoomValid = false;
  private readonly byRoomMap: RoomLists = new Map();
  private readonly byRoomAt = new Map<string, ReplayPosition>();
  private byRoomGen = 0;
  constructor(readonly creatures: Map<string, Creature>) {}

  // Report the existing index, even if dirty. Sampling must never rebuild it.
  get listCount(): number { return this.byRoomMap.size; }
  get positionCount(): number { return this.byRoomAt.size; }

  public changed(moved?: Creature): void {
    if (moved && this.byRoomValid && this.byRoomAt.size === this.creatures.size &&
        this.creatures.get(moved.id) === moved) {
      const entry = this.byRoomAt.get(moved.id);
      if (entry?.c === moved) {
        const key = moved.aloft === undefined ? moved.roomId : undefined;
        const dest = key === undefined ? undefined : this.byRoomMap.get(key)?.list;
        let i = dest?.length ?? 0;
        while (dest && i > 0 && (this.byRoomAt.get(dest[i - 1].id)?.seq ?? Infinity) > entry.seq) i--;
        if (moveBetweenRooms(this.byRoomMap, moved, entry.key, key, i)) {
          entry.key = key;
          return;
        }
      }
    }
    this.byRoomValid = false;
  }

  public inRoom(roomId: string): Creature[] {
    if (!this.byRoomValid) {
      reconcileRooms(this.creatures, this.byRoomMap, this.byRoomAt, ++this.byRoomGen);
      this.byRoomValid = true;
    }
    return this.byRoomMap.get(roomId)?.list ?? [];
  }
}

// Scalars only. Distinguish a reload on the same object from another object
// constructed in the same module, without storing a reference to either.
let firstZoneAt: number | undefined;
let zoneSequence = 0;
type MemoryPhase = "loaded" | "beforeReplay" | "replay" | "caughtUp" | "minute" | "empty" | "wakeFailed" | "replayFailed";
const MEMORY_INTERVAL_MS = 60_000;
const LONG_REPLAY_MS = 5 * 60_000;

interface ReplayProgress {
  now: number;
  from: number;
  step: number;
  weatherStep: number;
  stage: "world" | "cleanup" | "weather";
  exploration?: { walked: number; paths: number; wall: number; trail: number };
  failedIndex?: { roomLists: number; replayPositions: number; replayRooms: number };
}

function countLists(lists: ReadonlyMap<string, readonly unknown[]>): number {
  let n = 0;
  for (const list of lists.values()) n += list.length;
  return n;
}

function countRooms(sets: ReadonlyMap<string, Set<string>>): number {
  let n = 0;
  for (const rooms of sets.values()) n += rooms.size;
  return n;
}

export class ZoneDO implements DurableObject {
  private readonly eventQueue = new EventQueue();
  public gateToken = "";
  private gateDelivery?: string;
  // What a final kill still owes and what a thief has not yet taken out of D1,
  // saved with the world (settle.ts).
  public deathsOwed: settle.DeathReceipt[] = [];
  public theftsOwed: settle.TheftReceipt[] = [];
  public giftsOwed: settle.GiftReceipt[] = [];

  public deferGateRecovery(recover: () => Promise<void>): void {
    this.eventQueue.recover = recover;
  }

  public async finishGateDelivery(token: string, spill: Spill): Promise<void> {
    try {
      await this.deliverGate(token, spill);
    } catch (error) {
      this.deferGateRecovery(() => this.deliverGate(token, spill));
      throw error;
    }
  }

  // Only a floor spill needs a second store. The receipt is stable metadata
  // in the same transaction as the room. A later pickup keeps that receipt.
  public async deliverGate(token: string, spill: Spill, waking = false): Promise<void> {
    if (this.gateDelivery !== token) {
      const { room, items } = spill;
      const previous = this.gateDelivery;
      const floor = this.ground.get(room);
      const instances = this.groundInstances.get(room);
      const rot = this.rot.length;
      const stamps = new Map<string, number | undefined>();
      try {
        if (instances) this.groundInstances.set(room, instances.slice());
        const pile = floor?.slice() ?? [];
        for (const { id, jid } of items) {
          if (jid) this.dropInstance(room, id, jid);
          else {
            pile.push(id);
            this.ground.set(room, pile);
          }
          const key = id + "@" + room;
          if (!stamps.has(key)) stamps.set(key, this.groundFreshAt.get(key));
          this.stampFresh(room, id);
          this.armStrayDecay(room);
        }
        this.gateDelivery = token;
        await this.persist(waking);
      } catch (error) {
        // A failed world transaction cannot leave a partial pile in memory.
        this.gateDelivery = previous;
        if (floor) this.ground.set(room, floor); else this.ground.delete(room);
        if (instances) this.groundInstances.set(room, instances); else this.groundInstances.delete(room);
        this.rot.length = rot;
        for (const [key, at] of stamps) {
          if (at === undefined) this.groundFreshAt.delete(key); else this.groundFreshAt.set(key, at);
        }
        throw error;
      }
    }
    // Do not let another transfer replace the D1 receipt before the durable
    // write lands. A sync retry must never add the pile a second time.
    await this.state.storage.sync();
    // Retire the payload so even a later intentional world reset cannot
    // reissue a completed purchase. On a lost reply the floor receipt
    // still protects the retry, including a retry in a new instance.
    await this.env.DB.prepare("UPDATE gate_transfers SET delivery=NULL WHERE zone=? AND token=?")
      .bind(this.world!.zone, this.gateToken).run();
  }

  private readonly privateMessages = new PrivateMessages();
  private readonly socketPending = new Map<WebSocket, number>();
  public world: World | null = null;
  public sessions = new Map<string, Session>(); // pubkey -> session
  // WHO LIVES WHERE (mig 162). Room id -> the hold on it. Loaded whole at world
  // load and written through to D1 on every change - six rows today, a few
  // hundred at the arc's full size, and every read of it is a room lookup.
  public dens = new Map<string, den.Den>();
  public carvings = new Map<string, carving.PlacedCarving[]>(); // set down, by room (carving.ts, mig 358)
  // Who has spilled blood under which roof, and is barred from it for good
  // (mig 171). Outlives the hold that was standing at the time, so it is kept
  // apart from `dens` and never cleared by a lapse or an abandon.
  public denBlood = new Map<string, Set<string>>();
  // Who has stepped through a den's door: pubkey -> the HOLDER of the den they
  // are inside (the room is their session's room). The street outside stays
  // public; a BARRED door is what actually puts you out of the world's reach
  // (mig 172). Persisted, so a dropped socket does not put you out in the open.
  public inDen = new Map<string, string>();
  // Per-room throttle on the rut's roaring, so a ride with three stags in it
  // does not shout three times a beat. Ephemeral - a restart just starts quiet.
  public rutRoarAt = new Map<string, number>();
  // The last time the keeper acknowledged the door. One room, one gesture at a
  // time - ephemeral, so a restart just means the next arrival gets his eye.
  public keeperNodAt = 0;
  // Open player-to-player trades (trade.ts) - dealId -> Deal. In-memory only,
  // same as `buying`: a DO wake never restores one, and it needs no D1 row of
  // its own (settlement is the only part that touches D1, and it's atomic).
  public deals = new Map<string, trade.Deal>();
  // player_items rowIds a settlement (trade.ts) currently has mid-flight to a
  // new owner - the DEATH cleanup below (clearCarriedInventory) must not
  // sweep these out from under the pending UPDATE. Set right before that
  // await, cleared right after, always in trade.ts's settleDeal.
  public tradeLocked = new Set<string>();
  // cacheId -> ms an unlock on it is mid-flight (cmdUnlock's double-frame
  // guard, 2026-08-20): two fast `unlock` frames could otherwise both roll
  // the box's loot - one key AND a rock spent, two payouts from one chest.
  // Timestamps rather than a bare set so a frame killed mid-flight by a
  // thrown error can never leave the latch blocked forever.
  private cacheOpening = new Map<string, number>();
  // How many failed blows a box's latch has taken since it last opened (LATCH_GIVE_STEP).
  private cacheBent = new Map<string, number>();
  private leftAt = new Map<string, number>(); // pubkey -> ms it last disconnected (a quick return is a reconnect, not an arrival)
  // The durable alarm always names the actual gameplay tick. Only the
  // optional midpoint timer is disposable on a restart.
  private alarmArmedAt = 0;
  private idleTimer: number | null = null;
  public creatures = new Map<string, Creature>();
  public ground = new Map<string, string[]>(); // roomId -> item template ids
  // Items on the floor that carry per-instance state a bare template id can't:
  // a dropped journal keeps the id its pages are keyed to, so whoever picks it
  // up inherits the logs. Everything else stays in the plain `ground` above.
  public groundInstances = new Map<string, GroundInstance[]>(); // public: chips.ts reads the floor for `get` chips
  public regrow: Regrow[] = [];
  // WHERE THE WANDERING ROCKS ARE RIGHT NOW. The fortress's non-gate rocks have
  // no fixed home any more (rome, 2026-08-09: the fortress rocks all sat at the
  // gates, and should turn up at random instead) - each one turns up somewhere else in the ruin every
  // time it renews, so its whereabouts is live state rather than a spawn row.
  // WHERE A WANDERED THING IS LYING RIGHT NOW, as "itemId@roomId". It has no
  // spawn row where it lies, so without this the stray-decay sweep would take it
  // for litter somebody dropped and crumble it away - the world would hand you a
  // torch and then rot its own copy. Was `roamRocks`, a bare room list, when the
  // rock was the only thing in the game that moved.
  // THE WANDERED FLOOR, as a Set. It is read inside the per-tick stray sweep and
  // inside pickGroundHome's walk of every room in the world, so an array with
  // .includes was an O(n) scan in both hot paths - ~280k string compares per
  // wander pick alone once the whole floor roams. Persisted as an array (see
  // save/load); a Set is only the in-memory shape.
  public roamed = new Set<string>();
  public finds = new Set<string>(); // which of those are rare or epic finds (finds.ts)
  public nextFindAt = 0;
  public ownUntil = new Map<string, number>(); // "itemId@roomId" -> when a piece the world laid has rusted away (finds.rustOwn)
  // The shrine's kept hearts - pubkeys with a still-cold heart on the stone,
  // one promise per wanderer, cold until they come for it. Persisted with the
  // sim; a sleeping world still keeps what was laid on its altars.
  public altarHearts = new Set<string>();
  // The gibbet's rope, once cut, stays cut. PERSISTED, and it has to be: left
  // to the wake, the world re-hung its dead every time it went quiet - which is
  // nightly - and the same man paid out another cord, another roll at a
  // toll-token and another roll at a tin of cigarettes. Cigarettes are the hard
  // currency; a currency on a nightly timer is a mint.
  public gibbetCut = false;
  private lastCombatRound = 0; // ms of the last tick blows actually landed (see COMBAT_ROUND_MS)
  // WHAT THE PICTURE NEEDS TO KNOW ABOUT A FIGHT. The creatures were drawn with
  // an attack pose and a recoil, and the client cannot use either from prose -
  // it would have to read the log, which is a parser waiting to break. So the
  // two moments are recorded as they happen and flushed once per combat round:
  // who swung at you, and who you landed on. Ids only, no damage, no names; the
  // log still carries everything a player actually reads.
  // One entry PER CREATURE, named by its template (the sprites are), so a pack
  // of five where one was hit says "coyote" once and not five times (rome,
  // 2026-10-28: hitting one coyote made all of them recoil): the client
  // consumes each entry once, as it does deaths.
  // ...and WHICH ONE, by its id, beside it (sw/st): with two of a kind in the room the
  // picture moved whichever came first in the row, the one standing aside included
  // (rome, 2026-11-07). The client matches the id to the slot the ctx gave it.
  private combatFx = new Map<string, { swung: string[]; struck: string[]; sw: string[]; st: string[]; seen: Set<string> }>();
  private openedThisTick = new Set<string>(); // creature ids that landed an opening blow this tick: no round swing on top of it (B41)
  private blowsThisTick = new Map<string, number>(); // pubkey -> blows landed on them this tick (DOGPILE_CAP), across swings AND entry first-strikes
  public arrivals = new Map<string, number>();
  public conditions = new Map<string, conditions.Condition>(); // what is going on in each region (conditions.ts)
  public condTrack = new Map<string, number>(); // its clocks
  public herds = new Map<string, number>(); // what each region's herd is owed, and the herds' clock (herds.ts)
  public groups: import("./groups").GroupsState = { at: 0, packs: {}, gone: {} }; // the mountain's groups and the ground they lost (groups.ts)
  public openDoors = new Set<string>();
  public wanderer: wanderer.Wanderer | null = null; // the one other nomad (wanderer.ts)
  public doorCloseAt = new Map<string, number>(); // "roomId:dir" -> ms epoch the iron remembers its shape (the deep door's timer)
  // "itemId@roomId" -> ms it hit the floor. Fresh-fallen gear is safe from
  // scavengers a while (ai.scavengerScoops reads this): the kill site is hot,
  // and whoever dropped it is likely coming back. Transient by design - a
  // deploy forgetting a 90s grace costs nothing.
  public groundFreshAt = new Map<string, number>();
  // itemId -> ms the keeper restocks it. A bare shelf is a bare shelf for
  // everyone (gate.ts owns the churn); survives hibernation.
  public fenceOut = new Map<string, number>();
  public glut = new Map<string, number>(); // the keeper's stack of each kind he has bought (gate.glutMult)
  public nextGlutAt = 0;
  public country = country.fresh(); // what players have made of the places they can change (country.ts)
  public fenceMats = new Map<string, { n: number; at: number }>(); // the keeper's materials (gate.matLeft)
  // THE WORK ON THE BOARD (jobs.ts): what is posted, and who is doing what
  public jobBoards = new Map<string, jobs.Board>(); // country -> the board its gates share (jobs.boardKeyAt, 2026-12-07)
  public legacyCargoChecked = false;
  public jobsTaken = new Map<string, jobs.TakenJob>(); // keyed by the keeper's note (its journalId): the note is the job
  // The hatch's shelf-rotation clock (gate.tickFence). Lived at module scope
  // until 2026-08-20, which reset it on every isolate/eviction - the shelf
  // could sit unrotated forever. Persisted with the rest of the sim meta now.
  public nextFenceChurnAt = 0;
  // THE BONES (dice.ts). Games in flight are EPHEMERAL - nothing leaves a pack
  // until the last bone is down, so a wake mid-game costs nobody a trophy. The
  // keeper's bowl is not: it is the house's winnings and it belongs to the world.
  public diceGames = new Map<string, dice.DiceGame>();
  public keeperBowl: string[] = [];
  public bloodOn = new Map<string, number[]>(); // pubkey -> pvp-kill times; the evidence walks around on the murderer (pvp.ts)
  // ms the world next mints a hammerstone into a random haunt (corpse-key
  // pattern - no farmable spot). 0 = schedule on first tick.
  private nextStoneAt = 0;
  private nextBrandAt = 0;
  private nextSmokeTorchAt = 0; // the world next rolls a plain torch into the smokehouse (dice, capped - a find, not a refill)
  private nextCarrionAt = 0; // the world next rolls a carcass into a random deep room (dice - feeds the pale hunters, one body at a time)
  // THE GATEHOUSE CLOSES FOR WORKS (works.ts). `works` is gate roomId -> ms its
  // door reopens; the gate ROOM stays open and walkable throughout. The plan is
  // measured off the live map at init and deliberately NOT persisted - a map
  // that grew must be re-read, never remembered.
  public works = new Map<string, number>();
  public nextWorksAt = 0;
  public gateWear: Record<string, [WorksWear, number]> = {}; // gate -> the last bad weather that hit it (works.watchWeather)
  private nextChainmanAt = 0; // the world next rolls whether the chainman turns up (0 = schedule on first tick)
  public worksPlan: WorksPlan | null = null;
  public traces = new Map<string, Trace[]>();
  public rot: RotEntry[] = [];
  private placedSpawns = new Set<string>(); // ground spawns already laid once
  private seededDens = new Set<string>(); // mob_spawn ids already populated once - new dens fill on the load that adds them, not on the migration clock
  public groundCond = new Map<string, number>(); // "itemId@roomId" -> condition of gear on the floor, so wear survives a drop/pickup
  public campfires = new Map<string, number>(); // roomId -> ms epoch a campfire burns until (campfire.ts)
  public groundTorch = new Map<string, number>(); // roomId -> ms epoch a torch dropped/fallen onto the floor keeps burning until; while now < it the room is lit for EVERYONE in it, and it's an open flame (fire-fear flees, lurkers can't spring). Burns its remaining life down, then guts out.
  public groundLore = new Map<string, string>(); // "itemId@roomId" -> the engraving on floor gear, so the mark survives the stones (077)
  public groundRolled = new Map<string, string>(); // "itemId@roomId" -> what this copy rolled (099), so a lottery trait survives a drop/pickup like the engraving does
  public groundStack = new Map<string, Stamp[]>(); // "itemId@roomId" -> the stamps of the copies lying under the top one (floorstamp.ts, B26)
  public groundHeart = new Map<string, number>(); // "itemId@roomId" -> a dropped heart's cut-time: the stones don't make it fresh again
  // Who is INSIDE. A session is rebuilt from nothing on every connect, so without
  // this a dropped socket threw you out the gatehouse door and into the dungeon -
  // the one place the room is supposed to protect you from. You left the world by
  // walking through a door; only walking back through it puts you outside again.
  public inGatehouse = new Set<string>();
  // The wall chart: the players' own map of the shallow ring, carved one walk at
  // a time. Server-verified testimony, never freehand - a room goes on the wall
  // only when someone who actually stood in it sets it down (see gate.wallCarve),
  // so the wall cannot lie. It also cannot reach the deep: that stays the paid
  // map's territory, forever. That fence is gone (2026-08-11): the wall takes
  // any room somebody walked and came back from - gate.wallGround.
  // ONE WALL, MANY HANDS, AND NOBODY READS ANOTHER'S (rome, 2026-08-11: tie it
  // to the npub so everyone draws their own instead of getting it free).
  // Keyed by pubkey: your chalk, your chart. The plaster is communal furniture;
  // what is written on it is not.
  public wallMarks = new Map<string, Set<string>>();
  public snowUntil = 0; // ms the mountain's snow lasts to - the season, persisted like the walk
  public snowLow: Record<string, number> = {}; // the same, for every other ground the snow weather has fallen on (events.snowFalls)
  public riddleWrong = new Map<string, number>(); // the riddle door's patience, keyed "room:dir|pubkey" - PER WANDERER, so one person's wrong guesses never hand the hint to everybody (not persisted; the door forgets when the world sleeps)
  // THE TIDE DOOR'S SILL. The door's own state, witnessed by everyone: courses
  // of silt left, the beat between pries (per wanderer, so a crew digs faster
  // than a lone hand - the door is one door, but the work is the work), and
  // who has already been told a pick digs two courses where hands dig one.
  // Not persisted: a sleeping world wakes with the sea's latest burial.
  public tideSilt = TIDE_SILT_COURSES;
  public tidePryAt = new Map<string, number>();
  public tideToolHint = new Set<string>();
  // RINGING (the depth audit, 2026-08-29): the bells share one cooldown, the
  // world's ear settling between rings. Not persisted - silence is the
  // default a sleeping world wakes to.
  public ringAt = 0;
  public trail = new Map<string, Set<string>>();    // rooms each player has stood in since their last gatehouse (trail.ts)
  public walked = new Map<string, Set<string>>();   // rooms each player has crossed - the wall's evidence (walkedOf)
  private wallLoaded = new Set<string>();          // pubkeys whose marks have been read up out of D1 this wake
  public knownPaths = new Map<string, Set<string>>(); // the animal paths each wanderer has seen used (paths.ts)
  public pathsLoaded = new Set<string>();              // ...read up out of D1 this wake
  // The gatehouse board, oldest first. The only place a player's words outlive
  // the session they were said in (zone-data BOARD_*).
  public board: { name: string; words: string; at: number }[] = [];
  // The road's own record, and a different thing from the wall: the wall holds
  // HALLS, this holds PEOPLE. Milestone roomId -> names cut into it, oldest
  // first (see MILESTONES; lore.milestoneCarve writes it).
  public stoneNames = new Map<string, { name: string; at: number }[]>();
  private cacheSpent = new Map<string, number>(); // cacheId -> ms it re-locks/refills
  private sim = simstore.newCache(); // what the sim rows last held, so persist() only writes the dirt (simstore.ts)
  private lastTickFlushAt = 0; // Last timer or combat world flush. Explicit dirty flags still take priority.
  private lastTickAt = 0; // ms of the previous tick - per-tick appetite/heal increments scale by the REAL gap (the beat runs slow when idle), not the nominal TICK_MS
  // When this object started. A world that has only just started is already on
  // the newest code, so a build that disagrees with it is the OLD Worker still
  // draining, never a newer one (see fetch's build check).
  private readonly bornAt = Date.now();
  // The frame the event queue is running now (slowlog.ts): a fixed label and
  // phase times for SLOWCMD, never the words. One at a time, like the queue.
  private slow = slowlog.begin();
  // Cumulative numbers only. No command strings, identifiers or per-player buckets.
  public readonly activity = {
    moveFrames: 0, inventoryFrames: 0, combatFrames: 0, mapFrames: 0, otherFrames: 0,
    benchDraws: 0, benchChars: 0, movedRooms: 0, creatureMoveCalls: 0,
    fightingRounds: 0, townBeats: 0, farmBeats: 0, farmScans: 0, wildTicks: 0,
    herdTicks: 0, contextDraws: 0, nearHits: 0, nearMisses: 0, nearBypass: 0,
    nearRoomsBuilt: 0, nearRotations: 0,
  };
  private readonly memory = {
    runtimeAt: firstZoneAt ??= this.bornAt, instance: ++zoneSequence, wake: 0, seq: 0,
    nextMinute: 0, nextEmpty: 0, ticks: 0, fastTicks: 0, frames: 0, saves: 0, maxTickMs: 0, maxWaitMs: 0,
  };
  private lastNightPhase: boolean | undefined; // the day/night world-clock's phase as of the last tick - undefined until first observed, so a cold wake never fires a false transition line
  private lastCommandAt = 0; // ms of the last player frame or connect - the world beats at TICK_MS while it's fresh (HOT_WINDOW_MS), stretches to IDLE_TICK_MS when quiet (see worldIsHot)
  private cacheRoom = new Map<string, string>(); // cacheId -> its CURRENT room; roaming chests relocate on refill
  private nextSurfaceAt = 0; // ms epoch the deep next coughs a dweller up (only while the deep door is sealed)
  public events = new Map<string, EventState>(); // room events mid-arc (events.ts owns the arcs; the spine just keeps the clock)
  public fishStock = new Map<string, { left: number; at: number; by?: string }>(); // per-water catch budget (verbs.cmdFish spends it; rain refreshes the surface)
  public nests = new Map<string, string[]>(); // corvid nests: nest roomId -> gear the raven carried home (ABSTRACT, off the floor - the only way in is feeding the bird)
  private savedAt = 0;
  public replaying = false; // events.replayWeather is walking a gap: nothing it says goes to the relays
  private lastFlushAt = 0; // last time live sessions' hp/room were flushed to D1 (restart-durability)

  constructor(
    private state: DurableObjectState,
    public env: Env,
  ) {}

  // Scratch space for this awake world's dialogue only. Keep it separate
  // from both sim_kv and the player records. Open only on overflow.
  private dialogueCacheOpen = false;
  public openDialogueCache(): SqlStorage {
    const sql = this.state.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS town_dialogue_cache (speaker TEXT PRIMARY KEY, progress TEXT NOT NULL)");
    this.dialogueCacheOpen = true;
    return sql;
  }

  public async savedLoadouts(pubkey: string): Promise<import("./loadouts").Loadout[]> {
    return await this.state.storage.get<import("./loadouts").Loadout[]>("loadouts:" + pubkey) ?? [];
  }

  public async saveLoadouts(pubkey: string, sets: import("./loadouts").Loadout[]): Promise<void> {
    await this.state.storage.put("loadouts:" + pubkey, sets);
  }

  // A FLAME IN HAND, kept where a deploy cannot put it out (light.keepFlames).
  public async savedFlame(pubkey: string): Promise<light.Flame | undefined> {
    return await this.state.storage.get<light.Flame>("flame:" + pubkey);
  }
  public saveFlame(pubkey: string, f: light.Flame | null): void {
    void (f ? this.state.storage.put("flame:" + pubkey, f) : this.state.storage.delete("flame:" + pubkey)).catch(() => {});
  }

  // The census's hourly readings (verbs.recordCensus).
  public async censusHistory(): Promise<verbs.CensusSnap[]> {
    return await this.state.storage.get<verbs.CensusSnap[]>("census:hist") ?? [];
  }

  public async saveCensusHistory(hist: verbs.CensusSnap[]): Promise<void> {
    await this.state.storage.put("census:hist", hist);
  }

  // You wake at a random SPAWN, so no death sends you back to a route you
  // already know cold. Spawns are not the same thing as gates any more (mig
  // 126): a gatehouse far out on a road is somewhere to bank, not somewhere the
  // world hands you a fresh wanderer. Falls back to the canonical gate.
  private randomGate(): string {
    const world = this.world;
    if (!world) return "gate";
    // AT A GATE, OR OUT ON THE ROAD (rome, 2026-11-02; zone-data "WAKING").
    // Every gate in the world is one slot, and the whole road is one more: that
    // slot wakes you in any road room but a gate or a hideaway.
    const slots = [...world.entryRooms, "@road"];
    const pick = slots[randInt(0, slots.length - 1)];
    if (pick !== "@road") return pick;
    const road = [...world.rooms.keys()].filter((r) => this.regionOf(r) === "road" && !world.safeRooms.has(r));
    return road[randInt(0, road.length - 1)] ?? world.entryRoom;
  }


  public readonly roomDists = new RoomDistances();
  public variantBase = new Map<string, string>();
  // The canonical map grid, laid out once from the whole world graph so two
  // disconnected islands on somebody's chart still sit where they really are
  // relative to each other (lore.worldGrid). Static world, so never invalidated.
  public mapGrid: import("./lore").WorldGrid | null = null;

  /** From any room: one step toward the nearest door, and how far that door is.
   *  Rebuilt with the world, so a migration can never strand a stale arm. */
  public wayHome: Map<string, lore.WayHome> = new Map();

  private buildWorldMaps(world: World): void {
    // noteExitsChanged below invalidates old paths without disabling the first alarm's cache.
    this.northSaveKeys.clear();
    this.mountainSaveKeys.clear();
    this.wayHome = lore.buildWayHome(world);
    this.variantBase.clear();
    this.mapGrid = null;
    this.noteExitsChanged();
    for (const v of world.mobVariants) this.variantBase.set(v.variantId, v.baseId);
    huntRareBloodsAsBase(world.mobVariants); // a rare blood is prey to whatever hunts its line (zone-data)
  }

  // A night's steps revisit the same dens. Keep only short walks, bounded by
  // total room entries. Longer searches (birds, forage) can span the whole map.
  private static readonly REPLAY_ROOM_LIMIT = 32768;
  private replayWalks: { version: number; rooms: number; byDepth: Map<number, { rooms: number; walks: Map<string, ReadonlyMap<string, number>> }> } | null = null;

  // Keep topology only, across alarms until an exit changes. A full cache
  // rotates on demand so a busy sweep cannot block later searches.
  private static readonly DAY_ROOM_LIMIT = 4096;
  private dayWalks: ZoneDO["replayWalks"] = null;

  // Every room within maxDepth steps, and no further. For the "is this near?"
  // questions - the sim bubble, crowding - where walking the whole map to throw
  // away all but a dozen rooms is pure waste.
  public nearby(src: string, maxDepth: number): ReadonlyMap<string, number> {
    const world = this.world!;
    const cache = this.replayWalks
      ? (maxDepth <= 5 ? this.replayWalks : null)
      : (maxDepth <= 5 || maxDepth === PACK_HUNT_RANGE ? this.dayWalks : null);
    if (cache && cache.version !== this.exitsVersion) {
      cache.byDepth.clear();
      cache.rooms = 0;
      cache.version = this.exitsVersion;
    }
    let bucket = cache?.byDepth.get(maxDepth);
    const hit = bucket?.walks.get(src);
    if (hit) { this.activity.nearHits++; return hit; }
    if (cache) this.activity.nearMisses++; else this.activity.nearBypass++;
    const dist = new Map<string, number>();
    dist.set(src, 0);
    // Map.forEach visits newly appended entries in insertion order. The map
    // itself is the BFS queue, including the exit order used to break ties.
    dist.forEach((d, at) => {
      if (d >= maxDepth) return;
      const exits = world.exits.get(at);
      if (!exits) return;
      for (const e of exits) if (!dist.has(e.to_room)) dist.set(e.to_room, d + 1);
    });
    this.activity.nearRoomsBuilt += dist.size;
    const limit = cache === this.dayWalks ? ZoneDO.DAY_ROOM_LIMIT : ZoneDO.REPLAY_ROOM_LIMIT;
    if (cache && cache === this.dayWalks && dist.size <= limit && cache.rooms + dist.size > limit) {
      // Evict oldest depth buckets only until this walk fits. Other
      // radii can keep their maps. Never mutate a map held by a caller.
      for (const [depth, oldest] of cache.byDepth) {
        cache.byDepth.delete(depth);
        cache.rooms -= oldest.rooms;
        if (cache.rooms + dist.size <= limit) break;
      }
      if (!cache.byDepth.size) cache.rooms = 0;
      this.activity.nearRotations++;
      bucket = cache.byDepth.get(maxDepth);
    }
    if (cache && cache.rooms + dist.size <= limit) {
      if (!bucket) cache.byDepth.set(maxDepth, bucket = { rooms: 0, walks: new Map() });
      bucket.walks.set(src, dist);
      bucket.rooms += dist.size;
      cache.rooms += dist.size;
    }
    return dist;
  }

  // "Is b within max steps of a?" - the shape of most distance questions here,
  // and the ONLY shape of the hottest one (every wandering creature checking its
  // territory, every beat). Answering these through full-map distances is what
  // made the cache thrash: hundreds of dens, each wanting its own map, none of
  // them reused. A capped walk touches ~30 rooms.
  public withinRadius(a: string, b: string, max: number): boolean {
    if (a === b) return true;
    return this.nearby(a, max).has(b);
  }

  public roomDist(a: string, b: string): number {
    return this.roomDists.distance(this.world!.exits, a, b);
  }

  // THE BUBBLE: the set of rooms within SIM_RADIUS of anyone's boots - the only
  // rooms where the full per-beat simulation runs. Every session projects one
  // (gatehouse-sitters keep the gate's surroundings warm for the moment they
  // step out; a linkdead body is still a body, and what's chewing it must keep
  // chewing). Rebuilt each tick from the precomputed all-pairs distances, so
  // it's a handful of map reads. Returns null when SIM_RADIUS is Infinity -
  // the old whole-world tick, and the rollback switch.
  // ms of the last slow-world advance (not persisted: a restart skips one slow beat, harmless)
  private lastEcologyAt = 0;
  private nextCleanupAt = 0;

  private explorationCounts() {
    return {
      walked: countRooms(this.walked), paths: countRooms(this.knownPaths),
      wall: countRooms(this.wallMarks), trail: countRooms(this.trail),
    };
  }

  private roomIndexCounts() {
    return {
      roomLists: this.replayRooms?.listCount ?? this.byRoomMap.size,
      replayPositions: this.replayRooms?.positionCount ?? 0,
      replayRooms: this.replayWalks?.rooms ?? 0,
    };
  }

  // Match NOMAD_MEM timestamps with the dashboard's isolate samples. Never
  // stringify the world, player data or errors. No new alarms or storage reads.
  private logMemory(phase: MemoryPhase, gapMs = 0, progress?: ReplayProgress): void {
    try {
      const m = this.memory, now = Date.now();
      if (phase === "minute" && now < m.nextMinute) return;
      if (phase === "empty") {
        if (now < m.nextEmpty) return;
        m.nextEmpty = now + MEMORY_INTERVAL_MS;
      }
      if (phase === "loaded" || phase === "minute") m.nextMinute = now + MEMORY_INTERVAL_MS;
      // Player exploration cannot change during the serialized creature replay.
      // Keep just four numbers locally for its checkpoints. Live samples stay fresh.
      const exploration = phase === "replay" && progress
        ? (progress.exploration ??= this.explorationCounts()) : this.explorationCounts();
      let simChars = 0, activeEvents = 0, packItems = 0;
      for (const v of this.sim.vals.values()) simChars += v.length;
      for (const e of this.events.values()) if (e.phase !== "idle") activeEvents++;
      for (const s of this.sessions.values()) packItems += s.items.length;
      console.log({
        message: "NOMAD_MEM", build: BUILD_ID, phase, at: now, seq: ++m.seq,
        runtimeAt: m.runtimeAt, instance: m.instance, wake: m.wake, ageMs: now - this.bornAt,
        gapMs, step: progress?.step ?? 0, weatherStep: progress?.weatherStep ?? 0, replayStage: progress?.stage ?? null,
        sockets: this.state.getWebSockets?.().length ?? null, sessions: this.sessions.size,
        // The queue includes this running event in the admission limit.
        ticks: m.ticks, fastTicks: m.fastTicks, frames: m.frames, queued: Math.max(0, this.eventQueue.pending - 1),
        maxTickMs: m.maxTickMs, maxWaitMs: m.maxWaitMs, alarmInMs: Math.max(0, this.alarmArmedAt - now),
        creatures: this.creatures.size, items: countLists(this.ground), traces: countLists(this.traces),
        rot: this.rot.length, regrow: this.regrow.length, activeEvents,
        rain: this.events.get("rain")?.phase === "active", fog: this.events.get("fog")?.phase === "active",
        packItems, journalBodies: this.bodyJournal.size, dirtyPlayers: this.dirtySaves.size,
        ...exploration, ...this.activity, ...this.sim.volume,
        nearDayRooms: this.dayWalks?.rooms ?? 0, ...this.roomDists.usage,
        simRows: this.sim.vals.size, simChars, saves: m.saves, savedRows: this.sim.savedRows,
        savedChars: this.sim.savedChars, fullFlushes: this.sim.fullFlushes,
        ...(progress?.failedIndex ?? this.roomIndexCounts()),
        exitsVersion: this.exitsVersion, ...routeMemoryStats(this), ...this.roomDists.memoryStats(),
      });
      m.maxTickMs = m.maxWaitMs = 0;
    } catch { /* A failed diagnostic must never interrupt a wake, save or tick. */ }
  }

  // Share the live tick. An independent timer would keep a sleeping world awake.
  private pruneExpired(now: number): void {
    if (now < this.nextCleanupAt) return;
    this.nextCleanupAt = now + 60_000;
    for (const [key, at] of this.leftAt) if (now - at >= RECONNECT_GRACE_MS) this.leftAt.delete(key);
    beats.pruneExpired(this, now);
    ai.pruneGodMemory(now);
    legendary.pruneColdSaves(this, now);
    chronicle.pruneExpired(this, now);
  }

  // ms of the last floor-rust charge. Not persisted either, and it doesn't need
  // to be: catchUp seeds it from savedAt and walks it to now, so the gap a
  // restart leaves is charged there rather than lost.
  private lastFloorRustAt = 0;
  private liveRooms(): Set<string> | null {
    if (!Number.isFinite(SIM_RADIUS)) return null;
    const live = new Set<string>();
    for (const s of this.sessions.values()) {
      if (!this.world?.rooms.has(s.roomId)) { live.add(s.roomId); continue; }
      // A bounded walk, not a scan of every distance from here: this runs every
      // tick for every session, and the old form read the whole map (all 1,110
      // rooms at the target size) just to keep the dozen within SIM_RADIUS.
      for (const rid of this.nearby(s.roomId, SIM_RADIUS).keys()) live.add(rid);
    }
    return live;
  }



  // ONE WAKE AT A TIME (2026-12-03). init awaits the database, and `world` is set
  // only once loadWorld is back, so every request that came in meanwhile (each
  // wanderer at the door, each reconnect, each door page) started its own whole
  // world load. On the morning of 2026-12-03 a slow wake piled those loads up
  // until the database refused everyone, logins too. Whoever comes during a wake
  // now waits on the one already running; a wake that fails lets the next try.
  private waking: Promise<World> | null = null;
  // THE WHOLE WORLD OR NONE OF IT (2026-12-03). `world` is set as soon as the
  // map is read, before the dens, the record and the saved creatures and floor
  // are restored. A wake that failed in between (a database error) left the map
  // set, so the next comer and the tick took the world as awake: the tick ran a
  // world with nothing restored and saved it, and an empty floor ledger lays
  // every ground spawn again at the next wake. Awake now means the wake
  // FINISHED; a failed wake drops the half-built world and the next one starts
  // over from the save.
  private worldReady = false;

  // A retry may fail before it ever gets to buildWorldMaps. Drop the old
  // indexes here, while leaving player state and durable saves alone.
  private discardWorld(): void {
    this.world = null;
    this.worldReady = false;
    this.replayWalks = null;
    this.dayWalks = null;
    this.resetRoomIndex("live");
    this.noteExitsChanged();
    this.mapGrid = null;
    this.wayHome.clear();
    this.variantBase.clear();
    this.spawnKeptMemo = undefined;
    chronicle.clearNews(this);
  }

  private init(zone: string): Promise<World> {
    if (this.waking) return this.waking;
    if (this.world && this.worldReady) return Promise.resolve(this.world);
    this.worldReady = false;
    const wokeFrom = Date.now();
    this.memory.wake++;
    const wake = this.wakeWorld(zone)
      .then((w) => {
        this.worldReady = true;
        console.log(`world woke in ${Date.now() - wokeFrom}ms, ${this.creatures.size} creatures`);
        this.logMemory("loaded", Math.max(0, wokeFrom - this.savedAt));
        return w;
      }, (e) => {
        this.logMemory("wakeFailed");
        this.discardWorld();
        throw e;
      })
      .finally(() => { if (this.waking === wake) this.waking = null; });
    this.waking = wake;
    return wake;
  }

  private async wakeWorld(zone: string): Promise<World> {
    // A failed replay or reseed can leave an index of the previous population.
    // Release its references before loading the replacement, even on an in-place reset.
    this.resetRoomIndex("live");
    // One line per cold start, with the build it woke on, so a deploy can be
    // watched landing in the logs (rome, 2026-10-13: updates stopped showing).
    console.log("world wakes", zone, "build", BUILD_ID, "sockets", this.state.getWebSockets().length);
    const world = await loadWorld(this.env.DB, zone);
    this.world = world;
    this.spawnKeptMemo = undefined; // the world's spawn rows just changed under it (reset + reload takes this path too)
    this.dens = await den.loadDens(this);
    this.carvings = await carving.loadCarvings(this);
    await chronicle.load(this); // what the keeper might still be telling (chronicle.ts)
    this.denBlood = await den.loadDenBlood(this);
    this.buildWorldMaps(world);
    // LURKERS THAT PREDATE THEIR OWN LAW. `hidden` is stamped at CREATION, so a
    // creature that joined LURKERS in a migration stays visible for the rest of
    // its life — and a ROOTED one never wanders off or gets replaced, so the
    // root-things already standing in the wood would have stayed plainly in the
    // room forever (rome, 2026-08-08: "A root-thing is here, restless with
    // hunger" — it should not have been there to read). One sweep at load
    // brings the standing population under the current law. Never touches one
    // mid-fight: a lurker that has struck is unseen no longer, and re-hiding it
    // in front of the person it is biting would be a ghost, not an ambush.
    for (const c of this.creatures.values()) {
      if (LURKERS.has(c.templateId) && !c.target && c.hidden === undefined) c.hidden = true;
    }

    // MEASURE THE MAP FOR THE WORKS. One BFS per gate over the graph as it is
    // right now, so which door is worth shutting is re-derived every load and a
    // map that grew is never judged on yesterday's distances (works.ts).
    this.worksPlan = works.planWorks(world);
    // WHAT COUNTS AS OUTDOORS, assembled rather than hardcoded (2026-08-01).
    // Rain, fog, cold, crows, the night dark and the night hunt multiplier all
    // ask OUTDOOR_ROOMS, which was a static set of the fortress's 20 grounds and
    // overworks ids. A road that never gets rained on and never gets dark isn't
    // a road. New bands declare themselves outdoors as a REGION (see
    // OUTDOOR_REGIONS) and their rooms are folded in here, once, at world load.
    // It stays a Set of ids on purpose — one caller iterates it to walk every
    // outdoor room, so a predicate wouldn't do. Idempotent: a re-init re-adds
    // the same ids. A room that is outdoors DESPITE its band (or indoors within
    // one) is a per-room exception and still belongs in the static sets.
    for (const room of world.rooms.values()) {
      // ...minus the rooms inside those bands that have a ROOF (INDOOR_ROOMS).
      // The dens are the first outdoor band that is partly buildings, and rain
      // falling on someone sitting in a mill with the door shut is simply wrong.
      // Same fix reaches back and covers the wood's two huts, which have been
      // rained on since it shipped.
      // Gate rooms are the exterior approach. Only entering the gatehouse
      // puts the session under cover, even when the gate is named for a building.
      if (world.entryRooms.has(room.id)) OUTDOOR_ROOMS.add(room.id);
      else if (INDOOR_ROOMS.has(room.id)) OUTDOOR_ROOMS.delete(room.id);
      else if (OUTDOOR_REGIONS.has(room.region)) OUTDOOR_ROOMS.add(room.id);
      // Same fold for the larder: a band that declares itself forage ground
      // (FORAGE_REGIONS) feeds the things that graze it. Without this the wood
      // was two hundred rooms of trees that a deer could starve in.
      if (FORAGE_REGIONS.has(room.region)) FORAGE_ROOMS.add(room.id);
      // ...and the few animals that only eat certain ground (OWN_FORAGE_GROUNDS).
      for (const [id, grounds] of Object.entries(OWN_FORAGE_GROUNDS)) {
        if (!grounds.has(terrainOf(room.id, room.description, room.region))) continue;
        const set = OWN_FORAGE_ROOMS.get(id) ?? new Set<string>();
        set.add(room.id);
        OWN_FORAGE_ROOMS.set(id, set);
      }
    }
    // THE MATERIAL AUDIT. Gear decays by what it is made of now, and an id that
    // is misspelt in one of the MATERIAL_* sets fails silently in the worst
    // direction: the piece is simply absent from every set and defaults to
    // steel, so a bone crown quietly starts rusting like plate and nothing
    // anywhere says why. One pass at load, naming the ghosts.
    for (const set of [MATERIAL_STONE, MATERIAL_BONE, MATERIAL_WOOD, MATERIAL_HIDE, MATERIAL_CLOTH, MATERIAL_BRONZE, MATERIAL_GREY]) {
      for (const id of set) {
        const t = world.itemTemplates.get(id);
        if (!t || t.slot === "") console.log("MATERIAL: '" + id + "' is listed but is not a piece of gear");
      }
    }

    // The sim sleeps in rows now (simstore.ts — out of the one-blob 128KiB
    // ceiling). Rows first; a world with none falls back to the legacy blob
    // once, hydrates from it unchanged, and is written to rows at the end of
    // init (the blob deleted only after, so a crash between keeps the backup).
    simstore.ensureTable(this.state.storage);
    // No previous instance's dialogue survives a wake. An in-place world
    // reload can still have live conversation state in this instance.
    if (!this.dialogueCacheOpen) this.state.storage.sql.exec("DROP TABLE IF EXISTS town_dialogue_cache");
    // Independent rollback preparations. Neither is enabled in normal operation.
    this.sim.walksTogether = this.env?.SIM_WALKS_TOGETHER === "1";
    this.sim.groupsInMeta = this.env?.SIM_GROUPS_IN_META === "1";
    this.sim.ledgersInMeta = this.env?.SIM_LEDGERS_IN_META === "1";
    let saved = simstore.loadSim(this.state.storage, this.sim);
    let legacyBlob = false;
    if (!saved) {
      saved = (await this.state.storage.get<SimState>("sim")) ?? null;
      if (saved?.groups != null) simstore.validateGroups(saved.groups);
      legacyBlob = !!saved;
    }
    this.gateDelivery = saved?.gateDelivery;
    this.deathsOwed = saved?.deathsOwed ?? [];
    this.theftsOwed = saved?.theftsOwed ?? [];
    this.giftsOwed = saved?.giftsOwed ?? [];
    if (saved) {
      // Coerce grudges from the old string[] shape (pubkey only) to the
      // timestamped form, starting the forget-clock now for any legacy memory.
      const loadNow = Date.now();
      this.creatures = new Map(saved.creatures.map((c) => [c.id, {
        ...c,
        target: null,
        grudges: ((c as any).grudges ?? []).map((g: any) =>
          typeof g === "string" ? { pk: g, at: loadNow } : g),
      }]));
      this.ground = new Map(Object.entries(saved.ground));
      this.groundInstances = new Map(Object.entries(saved.groundInstances ?? {}));
      this.regrow = saved.regrow;
      // The old save carried a bare room list, and every entry in it was a rock
      // by definition — that is the only thing that could wander. Key them and
      // the live world keeps every stone it has already moved.
      this.roamed = new Set((saved.roamedGround as string[] | undefined)
        ?? ((saved.roamRocks as string[] | undefined) ?? []).map((r) => `loose-rock@${r}`));
      this.finds = new Set(saved.finds ?? []);
      this.nextFindAt = saved.nextFindAt ?? 0;
      this.ownUntil = new Map(Object.entries(saved.ownUntil ?? {}));
      this.altarHearts = new Set(saved.altarHearts ?? []);
      this.gibbetCut = saved.gibbetCut ?? false;
      this.arrivals = new Map(Object.entries(saved.arrivals));
      this.herds = new Map(Object.entries(saved.herds ?? {}));
      this.groups = saved.groups ?? { at: 0, packs: {}, gone: {} };
      this.conditions = new Map(Object.entries(saved.conditions ?? {}));
      this.condTrack = new Map(Object.entries(saved.condTrack ?? {}));
      this.openDoors = new Set(saved.openDoors);
      this.doorCloseAt = new Map(Object.entries(saved.doorCloseAt ?? {}));
      // keyed "shop:item" since one shop per region (5.1); the old world-wide bare keys are dropped
      const shopKeyed = <T,>(o: Record<string, T> | undefined) => new Map(Object.entries(o ?? {}).filter(([k]) => k.includes(":")));
      const oldShelf = Object.keys(saved.fenceOut ?? {}).some((k) => !k.includes(":"));
      this.fenceOut = shopKeyed(saved.fenceOut);
      this.country = country.read(saved.country);
      this.fenceMats = shopKeyed(saved.fenceMats);
      this.glut = shopKeyed(saved.glut);
      this.nextGlutAt = saved.nextGlutAt ?? 0;
      this.jobBoards = new Map(Object.entries(saved.jobBoards ?? {}).filter(([, b]) => b.v === jobs.BOARD_V));
      this.legacyCargoChecked = !!saved.legacyCargoChecked;
      this.jobsTaken = new Map(Object.entries(saved.jobsTaken ?? {}));
      settle.recordJobs(this);
      jobs.payUp(this);
      this.nextFenceChurnAt = oldShelf ? 1 : saved.nextFenceChurnAt ?? 0; // the old one shelf was dropped: every region's turns at the first tick, not 20-45 min later
      this.keeperBowl = saved.keeperBowl ?? [];
      this.bloodOn = new Map(Object.entries(saved.bloodOn ?? {}));
      this.nextStoneAt = saved.nextStoneAt ?? 0;
      this.nextBrandAt = saved.nextBrandAt ?? 0;
      this.nextSmokeTorchAt = saved.nextSmokeTorchAt ?? 0;
      this.nextCarrionAt = saved.nextCarrionAt ?? 0;
      this.works = new Map(Object.entries(saved.works ?? {}));
      this.nextWorksAt = saved.nextWorksAt ?? 0;
      this.nextChainmanAt = saved.nextChainmanAt ?? 0;
      this.traces = new Map(Object.entries(saved.traces ?? {}));
      this.rot = saved.rot ?? [];
      // A LEDGER THAT CANNOT BE READ IS UNKNOWN, NOT EMPTY (2026-12-01). A rollback
      // to a build from before the seed split deleted b:seeded, and an empty list
      // then laid every ground spawn not on its floor again: loot taken long ago
      // came back with fresh rolls, and dens on the respawn clock filled at once.
      // With no readable ledger nothing already in the world is laid or filled
      // again: every spawn this build knows counts as laid down once. A spawn new
      // in the same deploy waits for the ordinary clocks instead (a den) or is
      // missed (a floor item), which the warning says.
      const ledgersLost = saved.placedSpawns === undefined || saved.seededDens === undefined;
      if (ledgersLost && !legacyBlob) console.warn(`zone: the seed ledgers could not be read (placedSpawns ${saved.placedSpawns === undefined ? "missing" : "ok"}, seededDens ${saved.seededDens === undefined ? "missing" : "ok"}); nothing already in the world is laid down again`);
      this.placedSpawns = new Set(saved.placedSpawns ?? world.groundSpawns.map((g) => `${g.item_id}@${g.room_id}`));
      this.seededDens = new Set(saved.seededDens ?? world.mobSpawns.map((sp) => sp.id));
      this.groundCond = new Map(Object.entries(saved.groundCond ?? {}));
      // Older saves had one well per room. Assign it to just one lamp.
      for (const [key, fuel] of this.groundCond) if (key.startsWith(light.fuelKey(""))) {
        const room = key.slice(light.fuelKey("").length), pile = this.ground.get(room);
        if (pile?.includes("hooded-lantern")) continue;
        const lamp = pile?.find(isLantern);
        this.groundCond.delete(key);
        if (lamp && !this.groundCond.has(light.fuelKey(room, lamp))) this.groundCond.set(light.fuelKey(room, lamp), fuel);
      }
      this.groundTorch = new Map(Object.entries(saved.groundTorch ?? {}));
      this.campfires = new Map(Object.entries(saved.campfires ?? {}));
      this.groundLore = new Map(Object.entries(saved.groundLore ?? {}));
      this.groundRolled = new Map(Object.entries(saved.groundRolled ?? {}));
      this.groundHeart = new Map(Object.entries(saved.groundHeart ?? {}));
      this.groundStack = new Map(Object.entries(saved.groundStack ?? {}));
      this.inGatehouse = new Set(saved.inGatehouse ?? []);
      this.inDen = new Map(saved.inDen ?? []);
      // Two shapes: the old communal ARRAY, and the per-pubkey record that
      // replaced it. A legacy array has no author recorded anywhere — there is
      // no way to say whose walking it was — and handing it to everybody is
      // exactly the free ride this change ends, so it is dropped. The rooms are
      // still out there; they get re-walked in a day.
      const savedWall = saved.wallMarks as unknown;
      this.wallMarks = new Map(
        savedWall && !Array.isArray(savedWall)
          ? Object.entries(savedWall as Record<string, string[]>).map(([pk, rooms]) => [pk, new Set(rooms)] as const)
          : [],      );
      this.walked = new Map(
        Object.entries(saved.walked ?? {}).map(([pk, rooms]) => [pk, new Set(rooms)] as const),
      );
      this.trail = new Map(
        Object.entries(saved.trail ?? {}).map(([pk, rooms]) => [pk, new Set(rooms)] as const),
      );
      this.snowUntil = (saved.snowUntil as number) ?? 0;
      this.snowLow = { ...((saved.snowLow as Record<string, number> | undefined) ?? {}) };
      this.gateWear = { ...((saved.gateWear as Record<string, [WorksWear, number]> | undefined) ?? {}) };
      this.board = saved.board ?? [];
      this.stoneNames = new Map(Object.entries(saved.stoneNames ?? {}));
      this.cacheSpent = new Map(Object.entries(saved.cacheSpent ?? {}));
      this.cacheRoom = new Map(Object.entries(saved.cacheRoom ?? {}));
      this.nextSurfaceAt = saved.nextSurfaceAt ?? 0;
      this.events = new Map(Object.entries(saved.events ?? {}));
      events.foldGrounds(this); // weather saved on the gates or Assart End alone (events.ts)
      bridge.restore(this); // the road bridge as it stands (bridge.ts)
      goodleave.restore(this); // the ways tied in Godleave (goodleave.ts)
      caveShift.restore(this); // the cave as it was saved: rooms moved, falls, slabs, hidden ways (cave-shift.ts)
      cavework.restore(this);  // ...and the grubbets' crawls round them (cavework.ts)
      this.fishStock = new Map(Object.entries(saved.fishStock ?? {}));
      this.nests = new Map(Object.entries(saved.nests ?? {}));
      this.savedAt = saved.savedAt;
      // A WORLD LOADED FROM ITS SAVE OWES THE GAP (B47): the time since that save
      // passed with nothing in memory to run it, parked sockets or not. And the
      // creatures' own clocks can be older than savedAt (B50): each shard's time.
      this.owesCatchUp = true;
      this.creaturesAt = saved.creaturesAt ?? null;
      // Territory backfill: pre-territory saves carry no den. Tie each creature
      // to its bloodline's NEAREST den — which repatriates any deep-dweller
      // that drifted upstairs (it now walks home). Den-less stock (an evicted
      // variant, a nest pup) homes where it stands and lives out its days there.
      for (const c of this.creatures.values()) {
        if (c.home) continue;
        const line = this.variantBase.get(c.templateId) ?? c.templateId;
        let best: string | undefined;
        let bestD = Number.POSITIVE_INFINITY;
        for (const s of world.mobSpawns) {
          if (s.template_id !== c.templateId && s.template_id !== line) continue;
          const d = this.roomDist(c.roomId, s.room_id);
          if (d < bestD) { bestD = d; best = s.room_id; }
        }
        c.home = best ?? c.roomId;
        // Coerce the old one-rise boolean into the new rise counter.
        if ((c as any).risen && c.rises == null) { c.rises = 1; delete (c as any).risen; }
      }
      // Trim any bloodline the saved state overstocks (retired dens' creatures,
      // brood pups from an evicted nest) back to what the spawn table allows.
      const culled = ai.reconcilePopulation(this, world);
      // ...and a king rolled before the kings had rooms of their own goes to his.
      const rehomed = ai.rehomeVariants(this) + ai.moveDens(this);
      // Content added since this world's first light (e.g. new gear in a
      // migration) gets laid down once: any ground spawn we've never placed and
      // that isn't already on its floor. Keeps a live world from needing a reset.
      let addedSpawn = culled > 0 || rehomed > 0;
      for (const g of world.groundSpawns) {
        const key = `${g.item_id}@${g.room_id}`;
        if (this.placedSpawns.has(key)) continue;
        const floor = this.ground.get(g.room_id) ?? [];
        if (!floor.includes(g.item_id)) {
          this.ground.set(g.room_id, [...floor, g.item_id]);
          const newT = world.itemTemplates.get(g.item_id);
          // ...and gear arriving from a migration rolls on its way down, so a
          // shipment of new floor gear is not a shipment of plain gear.
          if (newT && newT.slot !== "") {
            const rolled = this.rollTraits(newT);
            if (rolled) floorstamp.lay(this, g.item_id, g.room_id, { r: rolled });
          }
          if (newT?.edible && !FOOD_KEEPS.has(g.item_id)) {
            this.rot.push({ itemId: g.item_id, roomId: g.room_id, at: Date.now() + ROT_MS });
          }
        }
        this.placedSpawns.add(key);
        addedSpawn = true;
      }
      // NEW DENS GET FILLED ONCE (2026-08-02). The line above does exactly this
      // for ground spawns — "content added since this world's first light gets
      // laid down once" — and nothing did it for MOB dens, so a migration that
      // adds a region left every den in it empty and waited on the migration
      // clock to trickle them in. That clock is per-TEMPLATE and holds one
      // pending arrival at a time (ai.scheduleArrivals), at respawn_secs ×
      // MIGRATION_FACTOR: the wood's 30 roe-deer dens would have filled at one
      // deer per ~50 minutes. A region shipped on Tuesday would still be
      // half-empty on Thursday. Found by walking the wood and finding nothing
      // in it (rome, 2026-08-02: "okay how do we look?").
      //
      // So: any den this world has never seeded gets its creature now, at full
      // health, at home. Tracked by SPAWN ID, so it happens exactly once per
      // den for the life of the world — a den whose creature is later killed
      // goes back to the ordinary migration clock, which is the behaviour we
      // want everywhere except the moment new content lands.
      const freshDens = world.mobSpawns.filter((s) => !this.seededDens.has(s.id) && !this.creatures.has(s.id));
      for (const spawn of freshDens) {
        const base = world.mobTemplates.get(spawn.template_id);
        if (!base) continue;
        // A roaming line takes fresh ground even on its first placement.
        const rolledDen = ai.rollDen(this, spawn.template_id, spawn.room_id);
        const tmpl = ai.rollBloodline(this, base, rolledDen);
        const den = ai.bloodlineHome(this, tmpl, rolledDen);
        const traits = ai.rollMobTraits(tmpl, this.regionOf(den) === "cave");
        this.creatures.set(spawn.id, {
          id: spawn.id,
          templateId: tmpl.id,
          roomId: den,
          hp: Math.max(1, Math.round(tmpl.max_hp * ai.mobHpMult(traits))),
          hunger: randInt(0, HUNGER_MAX), // the WHOLE range: capped under HUNGRY_AT, every spawn and respawn put the population back below the line together, so nothing was ever hungry when you met it
          grudges: [],
          nextWanderAt: Date.now() + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
          target: null,
          carries: this.rollCarry(tmpl),
          hidden: LURKERS.has(tmpl.id) || undefined,
          home: den,
          traits: traits.length ? traits : undefined,
          manHunter: manhunter.bornManHunter(tmpl.id, Date.now()),
        });
      }
      // ...AND ONLY DENS (2026-10-25). A world saved before this list existed
      // seeded it with every CREATURE id standing at the time, about seven
      // hundred uuids that were never den ids and meant nothing to it, and
      // nothing ever took them out: 56KB of b:meta, more than half of it dead.
      // Rebuilt from the dens that exist, every one of which has just been
      // filled above if it was not already standing.
      this.seededDens = new Set(world.mobSpawns.map((s) => s.id));
      // THE TRAIT BACKFILL LIVED HERE AND IS GONE ON PURPOSE (2026-08-25).
      //
      // The mob trait lottery rolls at SPAWN, so every animal already standing
      // when it shipped could never carry a mark. A one-pass backfill over the
      // living fixed that, guarded by a saved flag so it could only run once.
      //
      // It ran, and the world came back over-marked: about 79 marked against
      // the ~51 that 1-in-12 allows across 617 creatures — half again too many,
      // which is not variance at that count. The likeliest reading is that the
      // pass ran on more than one world load before its flag stuck, and each
      // pass rolls again over whoever is still unmarked.
      //
      // A ONE-SHOT MIGRATION SHOULD NOT LIVE IN THE HOT PATH WAITING TO BE
      // TRUSTED. Its work is done — the marks are out there — so the code is
      // deleted rather than re-guarded, because deletion is the only guarantee
      // that does not depend on the flag having saved. The marks stay where
      // they are; taking one back off a living animal would be worse than
      // leaving the world a few over, and the excess washes out on its own as
      // creatures die and are replaced at the ordinary odds.
      //
      // Anything like this again belongs in a migration, run once, by hand.
      northRats.settle(this); // the farms' rats back to their barns (north-rats.ts)
      if (addedSpawn || freshDens.length) await this.persist(true); // the night is not replayed yet: its clock stays
    } else {
      // First light: seed the world from D1 templates.
      const now = Date.now();
      this.creatures.clear();
      // EVERY DEN IS SEEDED AT FIRST LIGHT, and the ledger says so (2026-12-01): it
      // was left empty here, so the first wake after first light filled again every
      // den whose creature had died in between.
      this.seededDens = new Set(world.mobSpawns.map((s) => s.id));
      for (const spawn of world.mobSpawns) {
        const base = world.mobTemplates.get(spawn.template_id);
        if (!base) continue;
        // Even at first light, rare blood: a den is usually the ordinary
        // version, once in a while the mean cousin.
        const rolledDen = ai.rollDen(this, spawn.template_id, spawn.room_id);
        const tmpl = ai.rollBloodline(this, base, rolledDen);
        const den = ai.bloodlineHome(this, tmpl, rolledDen);
        const traits = ai.rollMobTraits(tmpl, this.regionOf(den) === "cave");
        this.creatures.set(spawn.id, {
          id: spawn.id,
          templateId: tmpl.id,
          roomId: den,
          hp: Math.max(1, Math.round(tmpl.max_hp * ai.mobHpMult(traits))),
          hunger: randInt(0, HUNGER_MAX), // the WHOLE range: capped under HUNGRY_AT, every spawn and respawn put the population back below the line together, so nothing was ever hungry when you met it
          grudges: [],
          nextWanderAt: now + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
          target: null,
          carries: this.rollCarry(tmpl),
          hidden: LURKERS.has(tmpl.id) || undefined,
          home: den,
          traits: traits.length ? traits : undefined,
          manHunter: manhunter.bornManHunter(tmpl.id, Date.now()),
        });
      }
      this.ground.clear();
      for (const g of world.groundSpawns) {
        this.ground.set(g.room_id, [...(this.ground.get(g.room_id) ?? []), g.item_id]);
        this.placedSpawns.add(`${g.item_id}@${g.room_id}`);
        // Floor gear rolls its lottery at first light, same as a renewal does
        // (see applyRegrow): the world's own gear is world-loot too.
        const seedT = world.itemTemplates.get(g.item_id);
        if (seedT && seedT.slot !== "") {
          const rolled = this.rollTraits(seedT);
          if (rolled) floorstamp.lay(this, g.item_id, g.room_id, { r: rolled });
        }
        // The larder starts its clock at first light.
        if (world.itemTemplates.get(g.item_id)?.edible && !FOOD_KEEPS.has(g.item_id)) {
          this.rot.push({ itemId: g.item_id, roomId: g.room_id, at: now + ROT_MS });
        }
      }
      this.savedAt = now;
      await this.persist();
    }
    // A pre-rows world: it hydrated off the legacy blob above — write the rows
    // now (the empty cache makes every key dirty, so this is the full world),
    // THEN drop the blob. A crash between the two leaves both, and the next
    // wake prefers the rows.
    if (legacyBlob) {
      await this.persist(true); // the night is not replayed yet: its clock stays (as the wake's own save)
      await this.state.storage.delete("sim");
    }
    await recoverGate(this);
    // A death or a theft a restart cut off is finished before any pack is read.
    await settle.finishOwed(this, true);
    if (saved && zone === "door") await jobs.legacyCargo(this);
    return world;
  }

  // While nobody watched, time still passed: fast-forward the world from
  // savedAt to now in coarse steps. No players were here, so no combat -
  // creatures healed, got hungry, wandered, ate what was lying around,
  // and the dungeon slowly refilled.
  // ONE REPLAY, WHOLE OR NOT AT ALL (2026-12-04). The replay awaits each move now,
  // so it is no longer one synchronous stretch: anything that comes in while it runs
  // (a second login, the alarm's tick) waits on the one replay instead of starting
  // its own or ticking a world that is half way through the night. A replay that
  // fails part way has already changed the world but not moved its clock, so a
  // retry would replay the same hours again on top of what is already there: the
  // half-replayed world is dropped, and the next comer wakes it again from the save.
  private catchingUp: Promise<void> | null = null;
  private owesCatchUp = false; // set when init loads a saved world (B47)
  private creaturesAt: Record<string, number> | null = null; // shard -> when its creatures were saved, for the first catch-up (B50)
  // Only the two partitioned regions build composite storage keys.
  // Their subdivisions are static room data. Recheck the region every
  // time and share the computed string only for the same room and band.
  private readonly northSaveKeys = new Map<string, string>();
  private readonly mountainSaveKeys = new Map<string, string>();
  private readonly saveShardOf = (id: string): string => {
    const band = this.bandOf(id);
    const keys = band === "north" ? this.northSaveKeys : band === "mountain" ? this.mountainSaveKeys : undefined;
    if (!keys) return band;
    let key = keys.get(id);
    if (key === undefined) {
      key = this.shardOf(id);
      keys.set(id, key);
    }
    return key;
  };
  // The shard a room's creatures and floor are filed under (simstore).
  private shardOf(roomId: string): string {
    const band = this.bandOf(roomId);
    if (band === "north") return band + ":" + wildPlaces.shardOf(roomId); // one country, and too much of it for one row
    return band === "mountain" ? band + ":" + (MAP_QUARTERS[roomId] ?? "0") : band;
  }
  // Run the catch-up a reloaded world owes, or the one an unwatched world wakes to.
  private async catchUpIfOwed(unwatched: boolean): Promise<void> {
    if (this.catchingUp) return this.catchingUp;
    if (!this.owesCatchUp && !unwatched) return;
    await this.runCatchUp();
  }

  private replayStart(): ReplayProgress {
    const now = Date.now();
    return { now, from: Math.max(this.savedAt, now - CATCHUP_CAP_MS), step: 0, weatherStep: 0, stage: "world" };
  }

  // The weather mutates the same world. Keep it inside the same promise and
  // failure path so no caller can observe a successful half-replay.
  private runCatchUp(): Promise<void> {
    if (this.catchingUp) return this.catchingUp;
    const loaded = this.owesCatchUp;
    this.owesCatchUp = false;
    const savedAt = this.savedAt;
    const progress = this.replayStart();
    const { now, from } = progress;
    const gap = Math.max(0, now - from);
    if (!loaded && gap >= LONG_REPLAY_MS) this.logMemory("beforeReplay", gap);
    const run = this.catchUp(progress)
      .then(async () => {
        const ran = Date.now();
        progress.stage = "weather";
        if (this.world && from < now) await events.replayWeather(this, from, now, progress);
        if (loaded || gap >= LONG_REPLAY_MS) this.logMemory("caughtUp", gap, progress);
        console.log(`catch-up ${Math.round((now - from) / 60000)}min away: ${ran - now}ms, weather ${Date.now() - ran}ms, ${this.creatures.size} creatures`);
      })
      .catch((e) => {
        this.logMemory("replayFailed", gap, progress);
        this.savedAt = savedAt;
        this.discardWorld();
        throw e;
      })
      .finally(() => { if (this.catchingUp === run) this.catchingUp = null; });
    this.catchingUp = run;
    return run;
  }

  private async catchUp(progress = this.replayStart()): Promise<void> {
    const world = this.world;
    if (!world) return;
    const now = progress.now;
    let t = progress.from;
    for (const c of this.creatures.values()) {
      exhaustion.recoverCreature(c, this.savedAt, false);
      exhaustion.recoverCreature(c, now, false);
    }
    // THE HUNGER A RESTART LOST (B50). A creature shard is written when it
    // changes or on the 20-minute flush, savedAt every minute: so its hunger
    // can be older than savedAt by up to the flush. Those minutes are charged
    // first, each shard from its own save, on the same rules as the replay below.
    const owed = this.creaturesAt;
    this.creaturesAt = null;
    if (owed) for (const c of this.creatures.values()) {
      const at = owed[this.shardOf(c.roomId)];
      if (at === undefined || at >= this.savedAt || c.aloft !== undefined) continue;
      const tmpl = world.mobTemplates.get(c.templateId);
      if (!tmpl) continue;
      const mins = Math.min(this.savedAt - at, CATCHUP_CAP_MS) / 60_000;
      if (!c.bleedTicks) healCreature(c, tmpl.max_hp, CREATURE_HEAL_PER_MIN * mins);
      if (ai.hungers(c.templateId)) { const before = c.hunger, added = ai.hungerRate(this, c, true, at, at + mins * 60_000) * mins; c.hunger = Math.min(HUNGER_MAX, before + added); hungerlog.markHunger(c, before, added, at, this.savedAt); }
    }
    starve.pauseWaits(this, now - this.savedAt); // nobody was on: no starving wait counts the gap, all of it, past the cap too
    // Replaying every minute of a sleeping world made the first login exhaust
    // the DO's CPU budget. Reset then restored the same old save, so every
    // retry replayed the same gap and crashed again. Bound the number of world
    // sweeps, not elapsed time: long sleeps sample fewer walks and meals, while
    // time-based changes and due timers still advance across the whole gap.
    const replayGap = now - t;
    const stepMs = Math.max(SIM_STEP_MS, Math.ceil((now - t) / CATCHUP_MAX_STEPS));
    // Floor rust is charged ONCE for the whole gap, after the loop, not stepped
    // through it. The law is linear in elapsed time so the arithmetic is
    // identical either way — but a sweep walks every floor in the world, and
    // running it per 60s step would mean up to 20,000 full sweeps on a wake from
    // a long sleep, on the one thread the whole zone shares. This is the clock it
    // charges from.
    this.lastFloorRustAt = t;
    // WHAT THE CATCH-UP DID, COUNTED (2026-12-13). The Workers clock stands still
    // while code runs, so timing this read 0ms and named nothing; the heavy part is
    // found by counting the work and the creatures each phase added or took away.
    const items = () => countLists(this.ground);
    const traceN = () => countLists(this.traces);
    const W = { steps: 0, tries: 0, moves: 0, sweep: 0, regrow: 0, arrivals: 0, herds: 0, conditions: 0 };
    const startN = this.creatures.size, startItems = items(), startTraces = traceN();
    const lids = herds.nightLids(this); // where each herd stops breeding while nobody is on
    let standing: herds.Standing | undefined; // one count of the living serves the timers and the herds
    const counted = (key: "regrow" | "arrivals" | "herds" | "conditions", f: () => void) => { const n = this.creatures.size; f(); W[key] += this.creatures.size - n; };

    this.replayWalks = { version: this.exitsVersion, rooms: 0, byDepth: new Map() };
    this.replaying = true; // the night's hunts are said to empty rooms; none of it goes to the relays
    try {
    this.resetRoomIndex("catchUp");
    while (t < now) {
      const step = Math.min(stepMs, now - t);
      t += step;
      progress.step = ++W.steps;
      const sweepN = this.creatures.size;

      // ONE SET OF RULES, LIVE AND OVERNIGHT (2026-12-19, audit 12.2): the same
      // quiet life the slow clock runs (quiet.ts), on the replay's clock, in the
      // slow clock's own beats - so the night dozes, drinks and hunts as the far
      // world does by day (10.1), and walks one step a stretch, as it always did.
      for (const c of this.creatures.values()) {
        const tmpl = world.mobTemplates.get(c.templateId)!;
        if (c.hp <= 0 || !this.creatures.has(c.id)) continue; // killed earlier in this sweep
        await quiet.quietLife(this, c, tmpl, t - step, t, true, W);
      }
      W.sweep += this.creatures.size - sweepN;
      this.applyRot(t, true);
      this.sweepSpoiledHearts(t, true);
      finds.rustOwn(this, t, true); // stepped, not one pass at the end: what goes in the gap must have its chance to come back in it
      counted("regrow", () => this.applyRegrow(t, true));
      counted("arrivals", () => { ai.applyArrivals(this, t, true); standing = ai.scheduleArrivals(this, t); });
      counted("herds", () => herds.tick(this, t, true, standing, lids)); // the herds breed and drift in through the gap too, up to the night's lid
      counted("conditions", () => conditions.tick(this, t, true)); // and the ground goes on doing whatever it was doing
      ai.rangePack(this, t); // the coyotes keep choosing ground while the world sleeps, and the wander above walks them to it
      if (replayGap >= LONG_REPLAY_MS && (W.steps === 1 || W.steps % 15 === 0 || t >= now)) {
        this.logMemory("replay", replayGap, progress);
      }
      verbs.noteCensus(this, t); // the census's hourly reading, through the gap too (saved by the next live tick)
    }
    } catch (e) {
      // Preserve counts only. The maps must still be released by finally.
      progress.failedIndex = this.roomIndexCounts();
      throw e;
    } finally {
      this.replaying = false;
      this.replayWalks = null;
      this.resetRoomIndex("live");
    }
    progress.stage = "cleanup";
    const sg = (n: number) => (n >= 0 ? "+" : "") + n;
    console.log(`catch-up work: ${W.steps} steps of ${Math.round(stepMs / 60_000)}min, ${W.tries} hunt tries, ${W.moves} wanders; creatures ${startN}->${this.creatures.size} (hunts+wanders ${sg(W.sweep)}, regrow ${sg(W.regrow)}, arrivals ${sg(W.arrivals)}, herds ${sg(W.herds)}, conditions ${sg(W.conditions)}); ground items ${startItems}->${items()}, traces ${startTraces}->${traceN()}`);
    this.rustFloors(now, true); // the gap's whole weather on the floors, in one pass
    this.pruneTraces(now);
    this.noteCreaturesChanged(); // the whole world just moved, offline
    this.savedAt = now;
    // The catch-up just advanced EVERYONE to now — the slow clock restarts from
    // here, or it would replay the same gap onto the frozen world. So does the
    // beat's own step, or its first tick bills up to 30s of hunger again (B50).
    this.lastEcologyAt = now;
    this.lastTickAt = now;
  }

  // THE SLOW CLOCK: everything outside the bubbles, advanced by real elapsed
  // time on a coarse beat. Same quiet-life arithmetic as catchUp - heal, hunger,
  // grudges fading, eating, a due wander step - plus the population beats the
  // live loop runs (brood births, predation, survival feeding), so the far
  // world genuinely breeds, culls and starves while nobody watches; only the
  // choreography coarsens, never the outcomes. Every send here is silent or
  // lands in rooms that by definition hold no one: frozen rooms sit beyond
  // SIM_RADIUS, and sound carries one room - the ring in between is empty.
  private async slowEcology(now: number, elapsedMs: number, liveRooms: Set<string>): Promise<void> {
    const world = this.world!;
    for (const c of this.creatures.values()) {
      if (liveRooms.has(c.roomId)) continue;
      const tmpl = world.mobTemplates.get(c.templateId)!;
      if (tmpl.is_boss || c.templateId === ESCAPE_TMPL) continue; // always-live: the fast beat owns them
      if (c.hp <= 0 || !this.creatures.has(c.id)) continue; // killed earlier this sweep
      await quiet.quietLife(this, c, tmpl, now - elapsedMs, now, false); // the one set of rules (quiet.ts)
    }
  }

  // THE DIRTY FLAG (2026-08-22). persist() is a synchronous full-world
  // serialize + SQLite write on the shared thread; it used to run on 34 call
  // sites, including every `go`, drop and death. Now the hot paths only mark
  // the sim dirty, and the tick's own flush (TICK_SIM_FLUSH_MS, honoring this
  // flag) is the one writer - the same 6-second bound the ambient churn has
  // always accepted. The rare high-stakes sites (cache opens, init, the board)
  // still persist immediately, and onLeave keeps its own write.
  private simDirty = false;
  public markSimDirty(): void { this.simDirty = true; }

  private shouldFlushSim(now: number): boolean {
    return this.simDirty || now - this.lastTickFlushAt >= TICK_SIM_FLUSH_MS;
  }

  // keepClock: a save made while waking, before the night is replayed, keeps the
  // world's clock where the save left it (2026-12-04): stamping it now told the
  // replay that follows there was no night to replay.
  public async persist(keepClock = false): Promise<void> {
    const { walked, wallMarks, trail } = this;
    const state: simstore.SaveState = {
      savedAt: keepClock ? this.savedAt : Date.now(),
      gateDelivery: this.gateDelivery,
      deathsOwed: this.deathsOwed.length ? this.deathsOwed : undefined,
      theftsOwed: this.theftsOwed.length ? this.theftsOwed : undefined,
      giftsOwed: this.giftsOwed.length ? this.giftsOwed : undefined,
      creatures: this.creatures,
      ground: this.ground,
      groundInstances: this.groundInstances,
      regrow: this.regrow,
      roamedGround: [...this.roamed],
      finds: [...this.finds],
      nextFindAt: this.nextFindAt,
      ownUntil: saveRecord(this.ownUntil),
      altarHearts: [...this.altarHearts],
      gibbetCut: this.gibbetCut,
      arrivals: saveRecord(this.arrivals),
      herds: saveRecord(this.herds),
      groups: this.groups,
      conditions: saveRecord(this.conditions),
      condTrack: saveRecord(this.condTrack),
      openDoors: [...this.openDoors],
      doorCloseAt: saveRecord(this.doorCloseAt),
      fenceOut: saveRecord(this.fenceOut),
      country: country.written(this.country),
      fenceMats: saveRecord(this.fenceMats),
      glut: saveRecord(this.glut),
      nextGlutAt: this.nextGlutAt,
      jobBoards: saveRecord(this.jobBoards),
      legacyCargoChecked: this.legacyCargoChecked || undefined,
      jobsTaken: saveRecord(this.jobsTaken),
      nextFenceChurnAt: this.nextFenceChurnAt,
      keeperBowl: this.keeperBowl,
      bloodOn: saveRecord(this.bloodOn),
      nextStoneAt: this.nextStoneAt,
      nextBrandAt: this.nextBrandAt,
      nextSmokeTorchAt: this.nextSmokeTorchAt,
      nextCarrionAt: this.nextCarrionAt,
      works: saveRecord(this.works),
      nextWorksAt: this.nextWorksAt,
      nextChainmanAt: this.nextChainmanAt,
      traces: this.traces,
      rot: this.rot,
      placedSpawns: this.placedSpawns,
      seededDens: this.seededDens,
      groundCond: this.groundCond,
      groundTorch: this.groundTorch,
      campfires: saveRecord(this.campfires),
      groundLore: this.groundLore,
      groundRolled: this.groundRolled,
      groundHeart: this.groundHeart,
      groundStack: this.groundStack,
      inGatehouse: [...this.inGatehouse],
      inDen: [...this.inDen],
      // Only walkedBlobs reads these, after the throttle or full-flush
      // check. No cached copies or dirty flags to invalidate after a retry.
      get wallMarks() { return explorationRecord(wallMarks); },
      get walked() { return explorationRecord(walked); },
      get trail() { return explorationRecord(trail); },
      board: this.board,
      stoneNames: saveRecord(this.stoneNames),
      cacheSpent: saveRecord(this.cacheSpent),
      cacheRoom: saveRecord(this.cacheRoom),
      nextSurfaceAt: this.nextSurfaceAt,
      events: saveRecord(this.events),
      fishStock: saveRecord(this.fishStock),
      snowUntil: this.snowUntil,
      snowLow: Object.keys(this.snowLow).length ? { ...this.snowLow } : undefined,
      gateWear: Object.keys(this.gateWear).length ? { ...this.gateWear } : undefined,
      nests: saveRecord(this.nests),
    };
    // Rows, not the blob (simstore.ts): only what changed since the last save
    // is written, in one transaction. The 128KiB one-value ceiling is gone.
    //
    // ...and creatures are written PER BAND. simstore owns the storage shape
    // and knows nothing about rooms, so the band lookup is handed to it from
    // here — the same bandOf the feed uses, so a creature is filed under the
    // ground a player standing next to it would say they were on. A wolf
    // crossing out of the wood dirties the wood and the road, and leaves the
    // deep, the warrens and the fortress untouched on disk.
    // ...EXCEPT THE MOUNTAIN, WHICH SHARDS BY TIER. A band is the right grain
    // for every ground built so far — the biggest is the Crossing at 97 bodies,
    // comfortably inside the 64KB-per-shard warn simstore prints, which at
    // ~330 bytes a creature lands near 200. The mountain is planned at ~300 in
    // one band, so it would arrive already over the line, and the answer is the
    // one simstore has named in its own header since the rows shipped: a finer
    // shard, not a new mechanism. Five tiers puts it back around 60 a blob.
    //
    // Done NOW, before the ground exists, because the alternative is doing it
    // to a live world that is already too big — and it costs nothing until the
    // first mountain room lands: no other band has a mountain tier, so every
    // existing shard key is byte-for-byte what it was.
    // ...and the floor shards by the same rooms (2026-11-27), so a creature and
    // the ground it stands on are filed under the same key.
    simstore.saveSim(this.state.storage, state, this.sim, this.saveShardOf, groupRevision(this.groups));
    settle.recordJobs(this);
    this.memory.saves++;
    // A failed transaction must leave the clock and any pending dirty flag intact.
    this.savedAt = state.savedAt;
    this.simDirty = false;
  }

  // Blow away the whole world sim and rebuild it from first light. Drops the
  // saved "sim" blob and every in-memory shard of it, reloads the world book
  // from D1, and re-seeds creatures/ground fresh off the (migrated) spawn tables.
  // D1 is untouched - players, packs, lockboxes, vaults, sealed loot all survive.
  // The deep re-seals (openDoors cleared), so the corpse-key is needed again.
  private async reseed(zone: string): Promise<number> {
    simstore.clearSim(this.state.storage, this.sim); // the rows go the way the blob went
    await this.state.storage.delete("sim");
    this.discardWorld(); // force a fresh load before first light
    this.creatures.clear();
    this.ground.clear();
    this.groundInstances.clear();
    this.regrow = [];
    this.roamed.clear();
    this.finds.clear();
    this.nextFindAt = 0;
    this.ownUntil.clear();
    this.trail.clear();
    this.altarHearts.clear();
    this.gibbetCut = false;
    this.arrivals.clear();
    this.herds.clear();
    this.groups = { at: 0, packs: {}, gone: {} };
    this.conditions.clear();
    this.condTrack.clear();
    this.openDoors.clear();
    this.doorCloseAt.clear();
    this.fenceOut.clear();
    this.fenceMats.clear();
    this.glut.clear();
    this.nextGlutAt = 0;
    this.jobBoards.clear();
    this.legacyCargoChecked = false;
    this.jobsTaken.clear();
    this.nextFenceChurnAt = 0;
    this.keeperBowl = [];
    this.diceGames.clear();
    this.bloodOn.clear();
    this.nextStoneAt = 0;
    this.nextBrandAt = 0;
    this.nextSmokeTorchAt = 0;
    this.nextCarrionAt = 0;
    this.works.clear();
    this.nextWorksAt = 0;
    this.nextChainmanAt = 0;
    this.traces.clear();
    this.rot = [];
    this.placedSpawns.clear();
    this.seededDens.clear();
    this.groundCond.clear();
    this.groundTorch.clear();
    this.campfires.clear();
    this.groundLore.clear();
    this.groundRolled.clear();
    this.groundHeart.clear();
    this.groundStack.clear();
    // THE WALL IS NOT THE WORLD'S (2026-08-12). Both of these were cleared
    // here, so a reseed — a thing meant to touch mobs and floor litter and
    // nothing a player owns — took every chart in the game with it. A player's
    // walking is theirs. Dead room ids filter out on read, so a re-cut world
    // needs no help from a bulldozer.
    //
    // THE BOARD AND THE STONES AREN'T EITHER (2026-08-20). The same principle
    // reaches them: posts are people's words, the milestone registers are
    // people's names — and a reseed (the one admin lever for a wedged world)
    // used to take all of both in a single request. A busy board emptied, and
    // nobody had torn a thing. They survive the reseed now, like the wall.

    this.cacheSpent.clear();
    this.cacheRoom.clear();
    this.nextSurfaceAt = 0;
    this.events.clear(); // a fresh world gets a fresh sky
    this.fishStock.clear();
    await this.init(zone); // "sim" is gone now → seeds the world fresh at first light
    // The world changed under everyone's feet. Each connected wanderer's log
    // still shows the pre-reseed room (old mobs, old floor litter), and a
    // reseed must never be the thing that walks somebody out of the gatehouse
    // or leaves them staring at a room that no longer exists. Re-describe
    // where they stand and re-assert their chips and inside-ness.
    // The same test the reconnect uses, and NOT outOfWorld(): that also reads
    // true for `away` at a gate, which is the lockbox crouch — a thing done
    // standing in the gate room, never through the door (the crouch's own note
    // in gate.ts: opening your pack is not a step in). Asking the loose
    // question would hand the gatehouse's interior to somebody kneeling
    // outside it.
    for (const s of this.sessions.values()) {
      const inside = this.inGatehouse.has(s.pubkey) && this.world!.entryRooms.has(s.roomId);
      this.sendStatus(s);
      if (inside) this.send(s, gate.describeGatehouse(this, s, true));
      else this.send(s, this.describeRoom(s, false));
      this.sendCtx(s);
    }
    return this.creatures.size;
  }

  // ---- transport: the direct door ----

  async fetch(req: Request): Promise<Response> {
    // A NEWER BUILD IS KNOCKING (rome, 2026-10-19). After a deploy Cloudflare
    // serves the new page at once but leaves this object running the old code
    // for a while, so a refreshed page sat on the old rules until its socket
    // happened to drop. The Worker stamps every request with its build; one
    // that is not ours means a newer deploy is live, so the world saves what it
    // holds and restarts onto it now — the same state-safe blip as a deploy,
    // just on time. Once per two minutes at most, so a request from an old
    // Worker still draining can never bounce the world back and forth.
    const want = req.headers.get("x-build");
    // ...BUT NOT FROM A WORLD THAT HAS ONLY JUST STARTED (2026-10-21: the thread
    // frayed twice on one deploy). The deploy itself restarts the world onto the
    // new code; for a few seconds after, the old Worker is still answering some
    // requests, stamped with the OLD build, and the world read that mismatch as
    // a newer deploy and restarted a second time for nothing.
    if (want && want !== BUILD_ID && Date.now() - this.bornAt > BUILD_RESTART_EVERY_MS) {
      const last = (await this.state.storage.get<number>("buildRestartAt")) ?? 0;
      if (Date.now() - last > BUILD_RESTART_EVERY_MS) {
        await this.state.storage.put("buildRestartAt", Date.now());
        console.log("restarting onto build", want, "from", BUILD_ID);
        await this.eventQueue.run(async () => {
          if (this.world) {
            await this.persist();
            await Promise.all([...this.sessions.values()].map((s) => this.trySavePlayer(s.pubkey, s.roomId, s.hp)));
          }
        });
        this.state.abort("a newer build is live");
      }
      if (req.headers.get("x-build-check") === "1") return new Response("ok");
    }
    if (req.headers.get("x-build-check") === "1") return new Response("ok");
    if (this.eventQueue.pending >= 64) return new Response("busy", { status: 503 });
    return this.eventQueue.run(() => this.handleFetch(req));
  }

  private async handleFetch(req: Request): Promise<Response> {
    // Admin: wipe the world SIM (creatures, ground, arrivals, world state) and
    // re-seed fresh from the spawn tables. Does NOT touch D1 — every player's
    // character, inventory, vault and sealed loot survive. Gated by ADMIN_TOKEN
    // in index.ts. For clearing a piled-up or wedged world without nuking anyone.
    if (req.headers.get("x-admin") === "reseed") {
      const n = await this.reseed(req.headers.get("x-zone") ?? "door");
      return new Response(JSON.stringify({ reseeded: true, creatures: n }), { headers: { "content-type": "application/json" } });
    }
    // THE DOOR'S OWN NEWS (2026-08-07). What the threshold prints under the
    // keys, and what the reckoning modal shows. It lives on the DO because only
    // the DO knows who is awake and which arc is running; the boards come off
    // D1 live. Everything in here is ALREADY PUBLIC — the boards are opt-in,
    // boss falls and arcs ride the zone feed, and `who` prints the count
    // in-game — so this leaks nothing that isn't on a relay already.
    if (req.headers.get("x-world") === "1") {
      // THE WORLD HAS TO BE LOADED FIRST, and this is the one path that can
      // arrive before anybody has ever connected — a stranger on the threshold
      // hits it with no session behind them. Without this, lbOpts() finds no
      // itemTemplates, hands the trophy board an empty id list, and the board
      // reads zero for everyone: caught locally with a wanderer holding 61
      // trophies and an empty board (2026-08-07). The legend board hid it,
      // because legend is pure player columns and needs no world at all.
      await this.init(req.headers.get("x-zone") ?? "door");
      return new Response(JSON.stringify(await this.worldSnapshot()), {
        headers: { "content-type": "application/json" },
      });
    }
    if (req.headers.get("Upgrade") !== "websocket") {
      return new Response("expected websocket", { status: 426 });
    }
    const pubkey = req.headers.get("x-pubkey");
    if (!pubkey) return new Response("unauthorized", { status: 401 });
    const zone = req.headers.get("x-zone") ?? "door";
    // A FULL PAGE RELOAD wiped the client's scroll — so it needs the room text
    // resent even when this looks (to us) like a fast reweave. A websocket reweave
    // keeps its scroll and passes no flag; a fresh page passes fresh=1. Without
    // this, a refresh inside the 45s seamless window lands you on a blank pane —
    // the HUD says where you are, but nothing paints it (rome, 2026-07-17: the
    // gatehouse came back empty on refresh).
    const qs = new URL(req.url).searchParams;
    const fresh = qs.get("fresh") === "1";
    // WHICH PAGE IS DIALLING, AND WHICH OF ITS DIALS THIS IS. `pid` is minted
    // once per page load, `att` counts that page's dials. Together they let the
    // one-body-per-soul close below tell a genuinely new window from this
    // window's own abandoned handshake. Absent on an older cached client, in
    // which case the guard simply doesn't fire and displacement behaves as it
    // always did.
    // (Bounded, security.ts dialId: an over-long pid used to be stored on the
    // socket, where it overran the attachment limit and threw after the
    // wanderer's old socket had already been closed.)
    const { pid, att } = dialId(qs.get("pid"), qs.get("att"));

    // A ZOMBIE HANDSHAKE MUST NOT EVICT THE LIVE WIRE (2026-08-28). The client
    // gives up on a handshake that stalls past CONNECT_STALL_MS, nulls its
    // handlers, closes its end and dials again — but closing a socket that never
    // opened cannot recall an upgrade already on its way here. That request can
    // still land, seconds after the replacement wire is up and painting, and the
    // one-body-per-soul close below would read it as "another client" and shut
    // the socket the wanderer is actually looking at. Their page then prints
    // that their spirit is called to another window and goes still — and since
    // nothing on that page ever cleared the flag, it refused to dial again until
    // a reload. One window, locked out of the world by its own abandoned dial.
    //
    // The page says who it is and which of its dials this is, so an arrival can
    // be ordered against what is already here. SAME page, and not a later dial
    // than the one already holding the socket, means this request lost a race
    // with itself: it is the stale one, and it is refused rather than served.
    // A DIFFERENT page is a genuine second window and still takes the body, so
    // opening this wanderer on a phone works exactly as before — no clock is
    // compared across devices, only a counter within one page.
    //
    // Answered before init/catchUp/D1, because a dead dial should cost nothing.
    if (pid && att !== null) {
      for (const other of this.state.getWebSockets()) {
        if (this.wsPubkey(other) !== pubkey) continue;
        const a = this.wsAttachment(other);
        if (a?.pid !== pid || typeof a.att !== "number") continue;
        if (att <= a.att) return new Response("stale connection", { status: 409 });
      }
    }

    await this.init(zone);
    await this.hydrateSessions(); // include parked occupants before describing the shared gatehouse
    // The first observer in a while collapses the elapsed time. "Observed" now
    // means a live socket, hibernated or not (getWebSockets) — while any socket
    // is parked the alarm keeps ticking the world, so it was never truly dark.
    // A world just loaded from its save owes the gap whoever is parked here (B47).
    await this.catchUpIfOwed(this.state.getWebSockets().length === 0 && this.sessions.size === 0);

    const { row, created } = await getOrCreatePlayer(this.env.DB, pubkey, this.randomGate());
    const invited = created && qs.has("invite") && await invites.claim(this, pubkey, qs.get("invite")!);
    const items = this.unstolen(await loadInventory(this.env.DB, pubkey));

    // One body per soul: a second connection displaces the first. With
    // hibernation the old socket may be parked (in getWebSockets), not only in
    // this.sessions — close any socket already bearing this key.
    // A linkdead body still standing in a fight: the return steps back INTO it
    // — its chewed-down hp, its room, its foes — not into the stale D1 copy.
    //
    // THE DISPLACED BODY IS THE SAME BODY (2026-08-20). The old socket's close
    // event lands AFTER this.sessions already points at the new session, so
    // onLeave's "displaced, already handled" guard skips it — and its cleanup
    // used to never run: open deals stayed live for the counterparty, dice
    // games stayed on the bench, and the new session was built from the stale
    // D1 row — a free heal and a free escape from any fight, the exact thing
    // LINKDEAD exists to prevent. So the cleanup runs HERE, and the old body's
    // live state is carried into the new session below the same way a linkdead
    // return carries it.
    const displaced = this.sessions.get(pubkey) ?? null;
    if (displaced) {
      trade.cancelDealForSession(this, displaced);
      dice.endGamesFor(this, displaced.pubkey);
    }
    for (const other of this.state.getWebSockets()) {
      if (this.wsPubkey(other) !== pubkey) continue;
      const prev = this.sessions.get(pubkey);
      if (prev && !prev.linkdeadUntil) this.send(prev, "Your spirit is called elsewhere. (connected from another client)");
      try { other.close(1000, "reconnected"); } catch {}
    }
    this.sessions.delete(pubkey);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    // Hibernatable accept: the socket survives DO eviction and deploys. The
    // pubkey rides on the socket itself (serializeAttachment), so a woken DO can
    // rebuild the session from the parked socket alone.
    this.state.acceptWebSocket(server);
    // la = lastActiveAt, the idle-sweep stamp: it rides the attachment so a
    // hibernation rebuild (hydrateSessions) doesn't read a parked socket as fresh.
    // pid/att ride the socket too, so the staleness guard above still works after
    // a hibernation wake, when the only thing left of a connection is its socket.
    server.serializeAttachment({ pubkey, la: Date.now(), pid, att, sealedTell: qs.get("tell") === "1", arenaOff: qs.get("arena") === "0", cid: crypto.randomUUID() });
    // Answer pings without waking the DO — keeps parked sockets warm for cheap.
    this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));

    const session = this.buildSession(server, row, items);
    // Read this wanderer's chart up out of D1 before anything can ask for it
    // (mig 210). Cached for the wake, so a rebuild costs nothing.
    await this.loadWall(session.pubkey);
    await paths.loadKnownPaths(this, session.pubkey);
    // Step back into the still-standing body: everything the fight did to it
    // while the eyes were empty carries over. buildSession's D1 read would
    // otherwise revert hp/wounds to the last flush — a free heal for loggers.
    // Same for a displaced body (a second tab opened mid-fight): the wanderer
    // is still standing exactly where the old session left them.
    if (displaced) {
      session.exhaustion = displaced.exhaustion;
      session.healingDue = displaced.healingDue;
      session.pvpTarget = displaced.pvpTarget;
      session.nextThrowAt = displaced.nextThrowAt;
      session.openedHeavy = displaced.openedHeavy;
      session.staggered = displaced.staggered;
      session.resting = displaced.resting;
      session.nightVision = displaced.nightVision;
      session.hp = displaced.hp;
      session.roomId = displaced.roomId;
      session.target = displaced.target;
      session.stance = displaced.stance;
      session.bleedTicks = displaced.bleedTicks;
      session.bleedDmg = displaced.bleedDmg;
      session.stunned = displaced.stunned;
      session.hobbled = displaced.hobbled;
      session.limpingSince = displaced.limpingSince;
      session.litUntil = displaced.litUntil;
      session.litSource = displaced.litSource;
      session.litRow = displaced.litRow;
      session.torchWarned = displaced.torchWarned;
      // ...and what has hold of it, what the road knows of it, and how warm and
      // wet it is: a second tab is the same body, never a way out of a grip (B48)
      session.seizedBy = displaced.seizedBy;
      session.draggedRooms = displaced.draggedRooms;
      session.miredUntil = displaced.miredUntil;
      session.markedUntil = displaced.markedUntil;
      session.warmUntil = displaced.warmUntil;
      session.wetUntil = displaced.wetUntil;
      session.chilled = displaced.chilled;
      session.chillMs = displaced.chillMs;
      session.chillBiteAt = displaced.chillBiteAt;
      session.waterTollAt = displaced.waterTollAt;
      session.linkdeadUntil = undefined;
      // ...and the wear on what it carries, which D1 has not heard of yet.
      const worn = new Map(displaced.items.map((c) => [c.rowId, c.condition]));
      for (const c of session.items) { const w = worn.get(c.rowId); if (w !== undefined) c.condition = w; }
    }
    // ...and a flame still burning when the server last went down (a deploy) is
    // handed back with the time it had left (rome, 2026-11-11: an update put his
    // torch out, and the torch is spent into the flame when it is lit).
    if (!displaced) await light.restoreFlame(this, session);
    this.sessions.set(pubkey, session);
    badges.welcome(this, pubkey, (p) => this.state.waitUntil(p)); // every wanderer holds Old Blood (badges.ts)
    this.syncExhaustion(session);
    await this.checkpointBody(session);
    this.refreshRoomCtx(session.roomId); // the room sees a nomad step in
    await lore.refreshStudied(this, session); // the sync chip builder can't read D1; prime the studied-cache so no redundant `study` chip shows before the first journal open
    this.lastCommandAt = Date.now(); // an arrival is activity — the world beats fast for fresh footsteps
    // buildSession never carries a dealId across — any deal this player was
    // in is already cancelled server-side (the displacement cleanup above ran
    // cancelDealForSession on the displaced body, though its closeFrame died
    // with it, unsent). The client doesn't know that: force its swap UI shut
    // so a reweave never leaves "wave it off" stuck talking to nothing.
    trade.forceCloseSwapUI(session);
    gate.forceCloseGateUI(session); // and the four gatehouse panels, for the same reason

    // A dropped connection that comes back within the grace window is a
    // re-weave, not an arrival: no fanfare, no re-reading the intro, and the
    // room comes back brief. A genuine return (or a first arrival) gets the
    // full welcome and the full room.
    const left = this.leftAt.get(pubkey);
    const reconnecting = !created && left !== undefined && Date.now() - left < RECONNECT_GRACE_MS;
    // A very fast reweave (a wifi hop, a tunnel) is made INVISIBLE: the HUD is
    // resynced (status + ctx, below) but nothing is written to the scroll — no
    // greeting, no room reprint. You never notice you dropped. Slower returns
    // still get the welcome. The client suppresses its own "frays" line to match.
    const seamless = !fresh && reconnecting && left !== undefined && Date.now() - left < SEAMLESS_RECONNECT_MS;
    this.leftAt.delete(pubkey);

    if (reconnecting) {
      if (!seamless) this.send(session, "— you take up the thread of the Door again —");
    } else {
      this.send(session, `NOMAD. You are ${session.name}.`);
      if (created) {
        if (invited) this.send(session, invites.arrivalLine(this, items));
        // A new soul came in carrying a letter: the page may let it go now.
        if (qs.has("invite")) { try { session.ws.send(JSON.stringify({ v: 0, t: "invite-used" })); } catch {} }
        this.send(
          session,
          [
            // WHEREVER THEY LANDED. This used to open "you wake at a broken
            // gate", which randomGate makes false two times in five: the
            // Waystation is a spawn and not a gate, and the road slot resolves
            // to a random road room that is never a gate on purpose (rome,
            // 2026-08-02 - the road hatches you out ON the road). The keys are
            // the part that is true wherever you woke, so the line keeps those.
            "You wake with keys in your pocket and no memory of the road.",
            "This dungeon is shared and it is alive: the other names are real people,",
            "and the creatures keep living whether or not anyone is watching.",
            "Wounds do not close on their own — rest, or eat.",
            "",
            // THE GATES, SAID AT THE START. The first walk did not name one
            // until its fifth lesson, and even then only as somewhere to claim
            // and stash - never as a door you step THROUGH, never that nothing
            // follows you in. Written so it holds for a wanderer who woke a
            // day's walk from the nearest one.
            "Ten gates stand in the world, and they are doors: 'in' steps through one.",
            "Behind every gate is the same warm room — nothing in the dungeon follows",
            "you in, you mend there, and the keeper's hatch, the bench and the brazier",
            "are all in it. Your goods answer to your key, not to the door: bank at",
            "one, collect at any.",
            "If no gate is in sight, the way to the nearest is on the room bar while",
            "this walk lasts, and the milestones carry it after that.",
            "",
            "Leaving is free: log off anywhere and come back exactly as you left.",
            "DYING is what costs you — everything you carry drops where you fall.",
            "What is still yours tomorrow is what you left in the lockbox or the vault.",
            "",
            "The suggestions under the input line are real commands — tap one, or type it.",
            `Pick what the dungeon calls you with: name <yourname>`,
            "And mind your keys ('keys' shows them): save the secret somewhere safe —",
            "it is the only way back to this wanderer from another door or device.",
            // ...and the one place the rest of it is written down. Only the
            // RETURNING branch below said this, so the player who most needed
            // to know 'help' exists was the only one never told.
            "'help' has the rest of it.",
          ].join("\n"),
        );
      } else {
        this.send(session, "Type 'help' if you're lost.");
      }
      this.actorFeed(session, session.roomId, `${session.name} blinks into being.`, "who");
    }
    // A letter followed by a wanderer who has walked before: a line and a ration,
    // once per character (invites.returning).
    if (!created && qs.has("invite")) await invites.returning(this, session, qs.get("invite")!);
    // YOU WERE INSIDE. A fresh Session is built with away = false, so a frayed
    // socket used to fling you out of the gatehouse and into the dungeon — out of
    // the one room whose whole job is that nothing can do that to you. The door
    // holds across a reconnect: only walking out puts you outside.
    if (this.inGatehouse.has(pubkey) && this.world!.entryRooms.has(session.roomId)) {
      // A DOOR BOARDED WHILE YOU WERE GONE DOES NOT PUT YOU OUT. inGatehouse is
      // the durable truth precisely so a frayed socket cannot fling you out of
      // the one safe room, and the works are a one-way door, not an eviction
      // (works.tickWorks) — so you come back exactly where you were, and the
      // boards are only news about the way out. Barring the reweave here would
      // do by accident the very thing rome ruled out on purpose: turn a dropped
      // connection into the works throwing you into the open.
      if (works.shutForWorks(this, session.roomId)) {
        this.send(session, "You come back to the sound of sawing, and boards going up over the door from the outside. Nobody has moved you — but that door is shut for good now, until the works are done.", "evt");
      }
      session.away = true;
      session.stepText = true;
      this.markWalked(session);
      // The rebuilt session has no open stance (sorting/trading/forging default
      // false), but the client may still be showing a modal it had open when the
      // socket dropped. Dismiss it so the view matches the restored state — else
      // a stale bench frame lingers over the gatehouse until the next click.
      try { session.ws.send(JSON.stringify({ v: 0, t: "bench", open: false })); } catch {}
      this.sendStatus(session);
      if (!seamless) this.send(session, gate.describeGatehouse(this, session, true));
      this.sendCtx(session);
      this.markSimDirty();
      await this.ensureAlarm();
      return new Response(null, { status: 101, webSocket: client });
    }
    // Either way, mark the wake room known and show it: full on a real arrival,
    // brief on a re-weave (you never left). Status goes first so the client
    // knows the room's name in time to paint it gold.
    this.markWalked(session);
    this.sendStatus(session);
    if (!seamless) this.send(session, this.describeRoom(session, !reconnecting));
    this.sendCtx(session);
    await ai.provokeGrudges(this, session, false); // reconnect grace: no free first strike
    this.markSimDirty();
    await this.ensureAlarm();

    return new Response(null, { status: 101, webSocket: client });
  }

  // A wrapped savePlayer: D1 briefly overloads under real concurrent load
  // ("D1_ERROR: D1 DB is overloaded. Requests queued for too long.") - a real
  // Cloudflare-side thing, not something code alone prevents. The danger was
  // never the failed write itself (this row gets saved again on the next
  // flush/event); it was that tick() is one long sequential function, and an
  // uncaught throw ANYWHERE in it aborts everything still queued after it -
  // one player's save hiccup was silently killing that whole tick's work for
  // every OTHER connected player and creature too (rome, 2026-07-22/23,
  // traced live via Workers Logs: "tick threw Error: D1_ERROR..." at
  // savePlayer). Swallow and log; the state is provisional in memory either
  // way and the next successful save catches it up.
  // Pubkeys whose last save did not land. A lost save used to be invisible and
  // self-correcting-in-theory ("retry next flush") - but that only holds while
  // the session lives. Lose the DEATH save and the next rebuild reads a stale
  // D1 row: the player is standing at a gate in memory while D1 still says the
  // deep, and hydrateSessions believes D1 (rome, 2026-07-30 - died in the
  // Drowned Court, respawned at the Sally Port, and was put back in the Cold
  // Hearth, the dead-end one room from his corpse, at full hp: exactly the
  // room of his last good flush). The tick drains this, so a failure can never
  // outlive the beat that caused it.
  private dirtySaves = new Set<string>();
  // What each player's database row was last written as, and when (saveMark):
  // the slow flush skips a row that would be written the same again.
  private savedMark = new Map<string, { mark: string; at: number }>();
  private bodiesLoaded = false;
  private bodyJournal = new Map<string, ReturnType<ZoneDO["bodySnapshot"]>>();

  public recoveryMode(s: Session): exhaustion.RecoveryMode {
    if (this.inCombat(s)) return "combat";
    if (den.hearthWarm(this, s)) return "fire"; // a den's own hearth mends like the gatehouse's
    if (this.outOfWorld(s)) return s.resting ? "fire" : "shelter";
    return s.resting ? "rest" : "passive";
  }

  public syncExhaustion(s: Session, now = Date.now()): void {
    const e = s.exhaustion ??= exhaustion.readExhaustion(undefined, now);
    const nextMode = this.recoveryMode(s);
    const hearth = (e.mode === "rest" || e.mode === "shelter") && this.wearsTrait(s, SIG.hearth); // SIGNATURE: the pale-scale mantle
    const healingRate = e.mode === "fire" || hearth ? FIRE_REST_REGEN_PER_TICK * 1000 / TICK_MS : (e.mode === "rest" || e.mode === "shelter") ? REST_REGEN_PER_TICK * 1000 / TICK_MS : 0;
    s.healingDue = nextMode === "combat" ? 0 : (s.healingDue ?? 0) + Math.max(0, now - e.at) * healingRate / 1000;
    exhaustion.recover(e, now, nextMode);
    // A fight interrupts deliberate rest even when the first blow misses.
    if (e.mode === "combat") s.resting = false;
  }

  private bodySnapshot(s: Session, offlineAt?: number) {
    return {
      pubkey: s.pubkey, hp: s.hp, roomId: s.roomId,
      exhaustion: s.exhaustion, healingDue: s.healingDue, target: s.target, pvpTarget: s.pvpTarget,
      resting: s.resting, nightVision: s.nightVision, away: s.away, linkdeadUntil: s.linkdeadUntil,
      // A parked WebSocket keeps its browser panels through hibernation. Keep
      // their command state alongside the body so waking does not dismiss them
      // or leave their buttons talking to a forgotten stance. Fresh connections
      // still start with closed panels; hydrateSessions alone restores this.
      gateUI: offlineAt === undefined ? structuredClone({
        away: s.away, stepText: s.stepText, sorting: s.sorting,
        trading: s.trading, forging: s.forging, bountying: s.bountying,
        buying: s.buying,
      }) : undefined,
      bleedTicks: s.bleedTicks, bleedDmg: s.bleedDmg, stunned: s.stunned,
      nextThrowAt: s.nextThrowAt, staggered: s.staggered, openedHeavy: s.openedHeavy, hobbled: s.hobbled,
      limpingSince: s.limpingSince, seizedBy: s.seizedBy,
      // THE WEAR RIDES THE BODY (2026-11-30 audit). Rust and blows wear carried
      // gear in memory only; D1 hears of it when you leave. A deploy, a wake or
      // a second tab rebuilt the wanderer from D1 and every scratch since login
      // was gone: a free repair with each update. Kept here, where the body is
      // written after every command and every beat, a rebuild puts it back.
      wear: Object.fromEntries(s.items.filter((c) => this.isGear(c.itemId)).map((c) => [c.rowId, c.condition])) as Record<string, number>,
      savedAt: Date.now(), roundAt: this.lastCombatRound, offlineAt,
    };
  }

  private async checkpointBody(s: Session, offlineAt?: number): Promise<void> {
    const body = this.bodySnapshot(s, offlineAt);
    await this.state.storage.put("body:" + s.pubkey, body);
    this.bodyJournal.set(s.pubkey, body);
  }

  private async checkpointPlayers(): Promise<void> {
    const now = Date.now();
    for (const s of this.sessions.values()) this.syncExhaustion(s, now);
    await Promise.all([...this.sessions.values()].map(s => this.checkpointBody(s)));
    this.updateCreatureEffort(now, [...this.sessions.values()]);
  }

  // Check both ends of a tick. A fleeing creature can clear both targets
  // before the final checkpoint. A prey hold alone never forces a save.
  private updateCreatureEffort(now: number, players: readonly Session[]): void {
    for (const c of this.creatures.values()) {
      if (!c.exertion) continue;
      const playerCombat = creatureInPlayerCombat(c, players);
      exhaustion.recoverCreature(c, now, playerCombat || !!c.holding);
      if (playerCombat && (c.exertion.fighting || c.exertion.effort > 0)) this.markSimDirty();
    }
  }

  private async trySavePlayer(pubkey: string, roomId: string, hp: number, leaving?: Session): Promise<void> {
    const s = leaving ?? this.sessions.get(pubkey);
    if (s) await this.checkpointBody(s, leaving ? s.exhaustion?.at : undefined);
    const fatigue = s?.exhaustion ? JSON.stringify(s.exhaustion) : undefined;
    // D1 overload is transient (it's a queue, not an outage), so a couple of
    // immediate retries close most of the window on their own.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await savePlayer(this.env.DB, pubkey, roomId, hp, fatigue);
        if (leaving) {
          await this.state.storage.delete("body:" + pubkey);
          this.bodyJournal.delete(pubkey);
          this.savedMark.delete(pubkey);
        } else this.savedMark.set(pubkey, { mark: saveMark(roomId, hp, s?.exhaustion), at: Date.now() });
        this.dirtySaves.delete(pubkey);
        return;
      } catch (e) {
        if (attempt === 2) {
          this.dirtySaves.add(pubkey); // the tick keeps trying with LIVE state
          console.error(`savePlayer failed for ${pubkey} after 3 tries, queued dirty:`, e);
        }
      }
    }
  }

  // The slow flush, for one player. The body journal is kept every time, as it
  // always was; the database row is written only when the room, health or
  // tiredness differs from what it already holds, or it has not been written
  // for PLAYER_SAVE_MAX_MS (2026-11-10: the unchanged rewrites were most of the
  // database's writes). A save that failed is retried by drainDirtySaves.
  private async flushPlayer(s: Session, now: number): Promise<void> {
    const last = this.savedMark.get(s.pubkey);
    if (last && now - last.at < PLAYER_SAVE_MAX_MS && last.mark === saveMark(s.roomId, s.hp, s.exhaustion)) {
      return this.checkpointBody(s);
    }
    await this.trySavePlayer(s.pubkey, s.roomId, s.hp);
  }

  // Retry whatever didn't land, from the session's CURRENT state - never a
  // stale snapshot, so this can only ever move D1 toward the truth.
  private async drainDirtySaves(): Promise<void> {
    if (!this.dirtySaves.size) return;
    for (const pubkey of [...this.dirtySaves]) {
      const s = this.sessions.get(pubkey);
      if (!s) {
        const body = this.bodyJournal.get(pubkey);
        if (body?.offlineAt !== undefined) {
          try {
            await savePlayer(this.env.DB, pubkey, body.roomId, body.hp, JSON.stringify(body.exhaustion));
            await this.state.storage.delete("body:" + pubkey);
            this.bodyJournal.delete(pubkey);
            this.dirtySaves.delete(pubkey);
          } catch {} // journal remains authoritative until D1 accepts it
        }
        continue;
      }
      await this.trySavePlayer(pubkey, s.roomId, s.hp);
    }
  }

  private async onLeave(session: Session): Promise<void> {
    if (this.sessions.get(session.pubkey) !== session) return; // displaced, already handled
    // Whichever branch below runs, this player isn't reading the wire anymore
    // — a deal they had open can't wait for them (the counterparty needs to
    // know now, not whenever they might reconnect).
    trade.cancelDealForSession(this, session);
    dice.endGamesFor(this, session.pubkey); // and any bones in the air (dice.ts)
    // The world stays real when your eyes close (rome, 2026-07-10): a LIVE
    // fight holds the body here for LINKDEAD_MS — standing, auto-fighting,
    // killable — so pulling the plug is never an escape. With nothing hunting
    // you, the fade below is instant and free, same as ever. The tick lets the
    // body go when the fight ends or the window closes.
    const fightLive = this.inCombat(session);
    // A repeated close/error must neither release the body early nor renew its
    // deadline. Keep an expired deadline until the fade below has consumed it.
    if (fightLive && session.linkdeadUntil !== undefined && Date.now() < session.linkdeadUntil) return;
    if (fightLive && session.linkdeadUntil === undefined) {
      session.linkdeadUntil = Date.now() + LINKDEAD_MS;
      this.leftAt.set(session.pubkey, Date.now()); // a return inside the window re-weaves
      // Their own beat, their own key (actorFeed) — though the client that would
      // sign it is the one that just frayed, so in practice the relay rarely
      // hears this. Good: a broadcast "body standing, nobody home" is a loot
      // beacon. The room's witnesses get their fair shot; the network doesn't.
      this.actorFeed(session, session.roomId, `${session.name} goes slack — eyes empty, body still standing.`, "who");
      await this.trySavePlayer(session.pubkey, session.roomId, session.hp);
      // Gear condition too — a fray mid-fight is exactly when armor is taking
      // wear, and this branch used to leave it unflushed ("the flush keeps
      // chasing"). If the DO ever cold-wakes before a later flush caught up,
      // that wear was lost outright: condition rewound to its last-saved
      // value, and the next hit re-crossed the SAME "about to fail" threshold
      // as if for the first time — the same warning firing over and over
      // across repeated frays (rome, 2026-07-22, reported live).
      await setItemConditions(this.env.DB, session.items.filter((c) => this.isGear(c.itemId))); // one trip, not one a piece
      await this.ensureAlarm(); // the last socket may already be closed
      return;
    }
    // Their own beat, their own key (actorFeed) — and, as with the linkdead line
    // above, the signer is the client that's leaving, so the relay usually never
    // hears it. Deliberate: a named logout broadcast tells the network exactly
    // when you stopped watching your own body. The room sees it; that's enough.
    this.actorFeed(session, session.roomId, `${session.name} fades from the world.`, "who");
    light.saveWell(this, session); // a burning lantern keeps what it had not burned, as a shutter does
    const fadeAt = Math.min(Date.now(), session.linkdeadUntil ?? Date.now());
    const e = session.exhaustion ??= exhaustion.readExhaustion(undefined, fadeAt);
    if (e.mode === "combat") e.at = Math.min(e.at, fadeAt);
    exhaustion.recover(e, fadeAt, "passive");
    session.resting = false;
    session.healingDue = 0;
    session.linkdeadUntil = undefined;
    this.sessions.delete(session.pubkey);
    this.refreshRoomCtx(session.roomId); // ...and the nomad gone from the picture
    this.leftAt.set(session.pubkey, Date.now()); // so a quick return reads as a reconnect
    for (const c of this.creatures.values()) {
      if (c.target === session.pubkey) c.target = null;
    }
    session.target = null;
    session.pvpTarget = null;
    for (const other of this.sessions.values()) {
      if (other.pvpTarget === session.pubkey) other.pvpTarget = null;
    }
    this.noteCreaturesChanged(); // targetedBy must not still hold a name that left
    // Flush the worn-down condition of the gear, sealed too (rust ticks live in
    // memory; D1 catches up here). Sealed gear wears, only slower (B25). BEFORE the
    // save below, which drops the body journal that is the wear's other copy.
    await setItemConditions(this.env.DB, session.items.filter((c) => this.isGear(c.itemId))); // one trip, not one a piece
    await this.trySavePlayer(session.pubkey, session.roomId, session.hp, session);
    await this.checkpointPlayers();
    await this.persist();
    // Leave the final alarm in place if an offline save still needs a retry.
    if (this.sessions.size === 0 && this.state.getWebSockets().length === 0) {
      this.logMemory("empty");
      this.clearIdleTimer();
      if (!this.dirtySaves.size && this.alarmArmedAt > Date.now()) {
        await this.state.storage.deleteAlarm();
        this.alarmArmedAt = 0;
      }
    }
  }

  private async releaseLinkdead(now: number): Promise<void> {
    for (const session of [...this.sessions.values()]) {
      if (session.linkdeadUntil === undefined) continue;
      if (!this.inCombat(session) || now >= session.linkdeadUntil) {
        await this.onLeave(session);
      }
    }
  }

  // ---- hibernation: sockets that outlive the DO ----
  // The DO can be evicted (a deploy, or Cloudflare reclaiming memory) while its
  // WebSockets stay parked. On wake, this.sessions is empty but the sockets live
  // on, each carrying its owner's pubkey - so a session is rebuilt from durable
  // state (D1 + the sim), and a player never sees a disconnect.

  // Build a Session from a player row, their D1 inventory, and a live socket.
  // Shared by a fresh connect and a post-wake rehydrate: everything here is
  // loaded from D1 or a safe transient default. hydrateSessions overlays the
  // body journal to preserve fatigue, recovery mode and an unfinished fight.
  private buildSession(ws: WebSocket, row: PlayerRow, items: CarriedItem[]): Session {
    const world = this.world!;
    const pending = bodyNewerThanSave(this.bodyJournal.get(row.pubkey), row);   // never a copy older than the save
    if (pending?.offlineAt !== undefined) row = { ...row, hp: pending.hp, room_id: pending.roomId, exhaustion: JSON.stringify(pending.exhaustion) };
    if (pending?.wear) for (const c of items) { const w = pending.wear[c.rowId]; if (typeof w === "number") c.condition = w; } // the wear since the last flush (bodySnapshot)
    const roomId = world.rooms.has(row.room_id) ? row.room_id : this.randomGate();
    const fatigue = exhaustion.readExhaustion(row.exhaustion, Date.now());
    if (fatigue.mode !== "combat") fatigue.mode = "passive";
    exhaustion.recover(fatigue, Date.now());
    return {
      ws,
      exhaustion: fatigue,
      sealedTell: this.wsAttachment(ws)?.sealedTell === true,
      arenaOff: this.wsAttachment(ws)?.arenaOff === true,
      pubkey: row.pubkey,
      name: row.name,
      named: row.named === 1,
      roomId,
      hp: Math.max(1, row.hp),
      maxHp: row.max_hp,
      target: null,
      stance: (["reckless", "steady", "guarded"].includes(row.stance) ? row.stance : "steady") as Stance,
      items,
      staggered: false,
      resting: false,
      away: false,
      ctxCombat: false,
      born: row.created_at,
      kills: row.kills ?? 0,
      deaths: row.deaths ?? 0,
      bossKills: row.boss_kills ?? 0,
      accounts: row.accounts ?? 0,
      charted: row.charted ?? 0,
      pvpKills: row.pvp_kills ?? 0,
      pvpAt: row.pvp_at ?? 0,
      tokens: RATE_CAPACITY,
      tokensAt: Date.now(),
      nextThrowAt: 0,
      visited: new Set<string>(),
      keeperTold: lore.keeperTold(row.keeper_told),
      aliases: aliases.unpack(row.aliases),
      lastAmbientAt: Date.now(),
      habitAt: Date.now(), // the body does not perform the moment you arrive - the cooldown starts with you
      quirkAt: Date.now(),
      lastActiveAt: Date.now(), // a fresh body is present; hydrateSessions overwrites this from the socket's `la` for a rebuilt one
    };
  }

  // The socket's attachment: the owner's key, stashed at accept-time, plus
  // `la` - the idle stamp (see Session.lastActiveAt).
  private wsAttachment(ws: WebSocket): { pubkey?: string; la?: number; pid?: string | null; att?: number | null; cid?: string; sealedTell?: boolean; arenaOff?: boolean } | null {
    try {
      return ws.deserializeAttachment() as { pubkey?: string; la?: number; pid?: string | null; att?: number | null; cid?: string; sealedTell?: boolean; arenaOff?: boolean } | null;
    } catch { return null; }
  }

  private wsPubkey(ws: WebSocket): string | null {
    const a = this.wsAttachment(ws);
    return a && typeof a.pubkey === "string" ? a.pubkey : null;
  }

  // Rebuild any session missing from memory for a still-connected socket. A
  // no-op while the DO is warm (sessions already present); does its D1 reads
  // only once per socket per cold wake.
  private async hydrateSessions(): Promise<void> {
    // A failed replay drops the world but keeps connected players. A message
    // or close can arrive before the next alarm. A public snapshot may have
    // already reloaded the save without replaying its gap.
    if (this.sessions.size && (!this.worldReady || this.owesCatchUp)) {
      await this.init("door");
      await this.catchUpIfOwed(false);
    }
    const sockets = this.state.getWebSockets();
    if (!this.bodiesLoaded) {
      const saved = await this.state.storage.list<ReturnType<ZoneDO["bodySnapshot"]>>({ prefix: "body:" });
      for (const body of saved.values()) this.bodyJournal.set(body.pubkey, body);
      this.bodiesLoaded = true;
    }
    for (const ws of sockets) {
      const pubkey = this.wsPubkey(ws);
      if (!pubkey || this.sessions.has(pubkey)) continue;
      if (!this.worldReady) await this.init("door"); // the whole world, not just its map
      const { row } = await getOrCreatePlayer(this.env.DB, pubkey, this.randomGate());
      const items = this.unstolen(await loadInventory(this.env.DB, pubkey));
      const rebuilt = this.buildSession(ws, row, items);
      const body = bodyNewerThanSave(this.bodyJournal.get(pubkey), row);
      if (body && body.offlineAt === undefined) {
        const { wear: _wear, ...rest } = body; // the wear went onto the items in buildSession
        Object.assign(rebuilt, rest);
        this.lastCombatRound = Math.max(this.lastCombatRound, body.roundAt);
      }
      const gateUI = body?.offlineAt === undefined ? body?.gateUI : undefined;
      if (gateUI) {
        Object.assign(rebuilt, structuredClone(gateUI));
      } else {
        // Older journals have no panel state. Dismiss that stale UI and clear
        // its crouch together, so the old invisible-lockbox trap stays fixed.
        rebuilt.away = this.inGatehouse.has(pubkey) && this.world!.entryRooms.has(rebuilt.roomId);
        rebuilt.stepText = rebuilt.away;
      }
      await this.loadWall(rebuilt.pubkey); // a hibernation rebuild must not read an empty wall
      await light.restoreFlame(this, rebuilt); // the flame in hand outlives the wake, as it does a reconnect (B46)
      await paths.loadKnownPaths(this, rebuilt.pubkey);
      // buildSession stamps lastActiveAt = now, which would read a long-parked
      // socket as JUST arrived and dodge the idle sweep across every eviction —
      // the true stamp rides the socket.
      const la = this.wsAttachment(ws)?.la;
      rebuilt.lastActiveAt = typeof la === "number" ? la : Date.now();
      this.sessions.set(pubkey, rebuilt);
      await lore.refreshStudied(this, rebuilt); // same as a fresh connect: a wake rebuild starts with an empty cache
      // A cold wake means the WHOLE DO reset — z.deals is gone, and this
      // fresh session carries no dealId — but the client's browser doesn't
      // know that and may still be showing a swap modal/popup with dead
      // buttons. Force it closed so a reweave never strands someone unable
      // to wave off a trade that no longer exists server-side.
      trade.forceCloseSwapUI(rebuilt);
      if (!gateUI) gate.forceCloseGateUI(rebuilt);
      // TELL THE PAGE WHAT BUILD IT IS TALKING TO, NOW (rome, 2026-10-11: the
      // update notice came twenty minutes after a deploy). The socket survives a
      // deploy, so the open page never reconnects; it only compares builds when a
      // room frame arrives, and someone sitting still in the gatehouse gets none
      // until something moves them. A wake is exactly when the build may have
      // changed, so every live page gets its frame on the spot. It is the
      // ordinary room frame, so a page from before this change reads it too.
      this.sendCtx(rebuilt);
    }
    // Closed sockets are not returned after hibernation. Their journaled bodies
    // still owe the same disconnect deadline; a restart cannot free them early.
    for (const body of [...this.bodyJournal.values()]) {
      if (this.sessions.has(body.pubkey)) continue;
      if (!this.worldReady) await this.init("door"); // the whole world, not just its map
      const { row } = await getOrCreatePlayer(this.env.DB, body.pubkey, this.randomGate());
      // A copy older than the last real save is not this body any more: drop it
      // rather than stand it up and write its old room back over the save.
      if (!bodyNewerThanSave(body, row)) {
        this.bodyJournal.delete(body.pubkey);
        await this.state.storage.delete("body:" + body.pubkey);
        continue;
      }
      const items = this.unstolen(await loadInventory(this.env.DB, body.pubkey));
      const absent = { send() {}, close() {} } as unknown as WebSocket;
      const s = this.buildSession(absent, row, items);
      const { wear: _wear, ...rest } = body; // the wear went onto the items in buildSession
      Object.assign(s, rest);
      this.lastCombatRound = Math.max(this.lastCombatRound, body.roundAt);
      if (body.offlineAt !== undefined) {
        await setItemConditions(this.env.DB, s.items.filter((c) => this.isGear(c.itemId))); // its wear, before the journal goes
        await this.trySavePlayer(s.pubkey, s.roomId, s.hp, s);
        continue;
      }
      s.linkdeadUntil ??= body.savedAt + (body.exhaustion?.mode === "combat" || this.inCombat(s) ? LINKDEAD_MS : 0);
      this.sessions.set(s.pubkey, s);
    }
    await this.releaseLinkdead(Date.now());
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string" || message.length > MAX_FRAME_BYTES || new TextEncoder().encode(message).length > MAX_FRAME_BYTES) {
      try { ws.close(1009, "frame too large or not text"); } catch {}
      return;
    }
    const pending = this.socketPending.get(ws) ?? 0;
    if (pending >= 6 || this.eventQueue.pending >= 64) return;
    this.socketPending.set(ws, pending + 1);
    const queuedAt = Date.now();
    try {
      await this.eventQueue.run(async () => {
        const startedAt = Date.now();
        const slow = this.slow = slowlog.begin();
        try { await this.handleWebSocketMessage(ws, message); }
        finally {
          const wait = startedAt - queuedAt, work = Date.now() - startedAt;
          this.memory.frames++;
          switch (slow.action) {
            case "cmd:go": this.activity.moveFrames++; break;
            case "bench": case "cmd:inventory": case "cmd:equip": case "cmd:remove":
              this.activity.inventoryFrames++; break;
            case "cmd:attack": case "arena": this.activity.combatFrames++; break;
            case "cmd:map": case "cmd:carve": this.activity.mapFrames++; break;
            default: this.activity.otherFrames++;
          }
          this.memory.maxWaitMs = Math.max(this.memory.maxWaitMs, wait);
          // No command text, keys or tickets: a fixed action label (slowlog.ts)
          // and where the time went, so a stall names its kind of work.
          if (wait + work >= TICK_SLOW_LOG_MS) console.log(slowlog.line(slow, wait, work));
        }
      });
    }
    finally {
      const left = (this.socketPending.get(ws) ?? 1) - 1;
      if (left) this.socketPending.set(ws, left); else this.socketPending.delete(ws);
    }
  }

  private async handleWebSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    let session: Session | undefined;
    const slow = this.slow;
    let at = Date.now();
    const lap = (phase: slowlog.Phase) => { const t = Date.now(); slowlog.mark(slow, phase, t - at); at = t; };
    try {
      await this.hydrateSessions();
      lap("hydrate");
      const pubkey = this.wsPubkey(ws);
      if (!pubkey) return;
      session = this.sessions.get(pubkey);
      if (!session || (session.ws !== ws && this.wsAttachment(session.ws)?.cid !== this.wsAttachment(ws)?.cid)) return;
      session.ws = ws; // a woken socket is a fresh object — keep the session on it
      let admitted = false;
      try {
        await this.onMessage(session, typeof message === "string" ? message : "", () => {
          admitted = true;
          for (const s of this.sessions.values()) this.syncExhaustion(s);
          // A command may end the sender's fight before the checkpoint.
          if (session?.exhaustion?.mode === "combat") this.markSimDirty();
        });
      } finally {
        lap("handle");
        if (slow.moving) slowlog.move(slow, undefined, at);
        // Even a partially completed command must be durable. Rejected input
        // must never trigger world-wide player writes or creature work.
        if (admitted) { await this.checkpointPlayers(); lap("save"); }
      }
      if (!admitted) return;
      // A command can open a fight while a quiet-length alarm is still
      // pending — pull the beat in (ensureAlarm re-arms early when hot).
      await this.ensureAlarm();
      lap("alarm");
    } catch (e) {
      // A thrown command used to vanish here (a bare `catch {}`) — leaving the
      // player able to see the world's ambient lines but unable to ACT, a silent
      // soft-lock with nothing recorded. Now: log the pubkey and stack
      // (visible in `wrangler tail`) so the next occurrence names its
      // own cause, and tell the player it stumbled so they know to retry rather
      // than stare. Raw input is omitted because it can contain private words or keys.
      // One bad command no longer eats the whole session.
      console.error("onMessage threw", this.wsPubkey(ws), (e as Error)?.stack ?? String(e));
      if (session) {
        try { this.send(session, "The dungeon stumbles — that didn't take. Try again, or type 'look'."); } catch {}
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    return this.eventQueue.run(() => this.handleWebSocketClose(ws));
  }

  private async handleWebSocketClose(ws: WebSocket): Promise<void> {
    await this.hydrateSessions();
    const pubkey = this.wsPubkey(ws);
    if (pubkey) {
      const session = this.sessions.get(pubkey);
      if (session && session.ws === ws) {
        await this.onLeave(session).catch(() => {});
      } else {
        // Parked socket closed before it was ever rehydrated: its state was
        // already flushed durably, so just note the departure for reconnect grace.
        this.leftAt.set(pubkey, Date.now());
        if (this.leftAt.size > 200) {
          for (const k of [...this.leftAt.keys()].slice(0, 100)) this.leftAt.delete(k);
        }
      }
    }
    try { ws.close(); } catch {}
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    return this.eventQueue.run(() => this.handleWebSocketError(ws));
  }

  private async handleWebSocketError(ws: WebSocket): Promise<void> {
    await this.hydrateSessions();
    const pubkey = this.wsPubkey(ws);
    if (!pubkey) return;
    const session = this.sessions.get(pubkey);
    if (session && session.ws === ws) await this.onLeave(session).catch(() => {});
  }

  // ---- messages in ----

  private async onMessage(session: Session, raw: string, onAdmitted?: () => void): Promise<void> {
    let frame: any;
    try {
      frame = JSON.parse(raw);
    } catch {
      return;
    }
    if (!frame || typeof frame !== "object" || Array.isArray(frame)) return;
    if (frame.t === "cmd" && (typeof frame.text !== "string" || frame.text.length > MAX_COMMAND_CHARS)) return;
    if (frame.t === "cmd") frame.text = cleanCommand(frame.text); // nothing typed carries control marks (security.ts)
    if (frame.t === "cmd" && (SECRET_INPUT.test(frame.text) || /^\s*login(?:\s|$)/i.test(frame.text))) {
      this.send(session, "Login and private keys must stay in your browser. Refresh before signing in.");
      return;
    }
    if (frame.rows !== undefined && (!Array.isArray(frame.rows) || frame.rows.length > MAX_BATCH_ROWS
        || frame.rows.some((r: unknown) => typeof r !== "string" || r.length > 128))) return;
    if (frame.row !== undefined && (typeof frame.row !== "string" || frame.row.length > 128)) return;
    if (frame.t === "bench" && frame.n !== undefined && (!Number.isInteger(frame.n) || frame.n < 1 || frame.n > MAX_BATCH_ROWS)) return;
    if (frame.action !== undefined && (typeof frame.action !== "string" || frame.action.length > 32)) return;
    const isTell = frame.t === "tell-key" || frame.t === "sealed-tell";
    const isBench = frame?.t === "bench";
    const isTrade = frame?.t === "trade";
    const isForge = frame?.t === "forge";
    const isBounty = frame?.t === "bounty";
    const isSwap = frame?.t === "swap";
    const isInspect = frame?.t === "inspect"; // a window's Look, by row (inspect.ts)
    const isJournal = frame?.t === "journal"; // the journal chip: the book opens as its modal
    const isArena = frame?.t === "arena"; // the arena switch, answered below once it has paid its token
    if (!isArena && !isInspect && !isTell && !isBench && !isTrade && !isForge && !isBounty && !isSwap && !isJournal && (frame?.t !== "cmd" || typeof frame.text !== "string")) return;
    if (frame.t === "cmd") slowlog.route(this.slow, "miss"); else slowlog.frame(this.slow, frame.t);

    // Token bucket per pubkey — castr's daily-cast pattern, compressed.
    const now = Date.now();
    session.tokens = Math.min(
      RATE_CAPACITY,
      session.tokens + ((now - session.tokensAt) / 1000) * RATE_REFILL_PER_SEC,
    );
    session.tokensAt = now;
    // A stack is paid for by the pieces it moves: a keeping's stack names one row and a count.
    const cost = isBench ? Math.max(1, Math.ceil(Math.max(frame.rows?.length ?? 1, frame.n ?? 0) / 4)) : 1;
    if (session.tokens < cost) {
      if (!isArena && !isInspect && !isBench && !isTrade && !isForge && !isBounty && !isSwap) this.send(session, "You're moving faster than the dungeon can watch. Slow down.");
      return;
    }
    session.tokens -= cost;
    // THE ARENA SWITCH (rome, 2026-10-31): a player may take themselves out of
    // the spectator feed. On by default; the setting rides the socket so a
    // hibernation wake keeps it. It pays a token like any frame (it used to be
    // answered above the bucket, free), but it is not a command: it wakes
    // nothing and saves nobody.
    if (isArena) {
      session.arenaOff = frame.on === false;
      try {
        const a = this.wsAttachment(session.ws);
        session.ws.serializeAttachment({ ...(a ?? {}), pubkey: session.pubkey, arenaOff: session.arenaOff });
      } catch {}
      return;
    }
    onAdmitted?.();
    // Presence: any real frame re-stamps the player and heats the world. The
    // stamp rides the socket too, so a hibernation rebuild keeps it.
    session.lastActiveAt = now;
    this.lastCommandAt = now;
    // Re-stamping the idle clock must CARRY the dial's identity, not drop it:
    // rewriting the attachment with pubkey+la alone would strip pid/att off the
    // socket on the wanderer's very first command, and the staleness guard would
    // be blind again a second after it was armed.
    try {
      const a = this.wsAttachment(session.ws);
      session.ws.serializeAttachment({ pubkey: session.pubkey, la: now, pid: a?.pid ?? null, att: a?.att ?? null, cid: a?.cid, sealedTell: a?.sealedTell, arenaOff: !!session.arenaOff });
    } catch {}

    // The gatehouse bench (storage modal) and the keeper's hatch (trade
    // modal): each its own little protocol.
    if (isTell) return this.privateMessages.handle(this, session, frame);
    if (isInspect) return inspect.handleInspect(this, session, frame);
    if (isBench) return gate.handleBench(this, session, frame);
    if (isTrade) return gate.handleTrade(this, session, frame);
    if (isForge) return gate.handleForge(this, session, frame);
    if (isBounty) return gate.handleBounty(this, session, frame);
    // The wanderer-to-wanderer deal (trade.ts): unlike the three above, this
    // one never sets `away` — it works whether you're in the gatehouse or
    // standing in the dark, so it's routed here rather than behind the
    // outOfWorld() gate below.
    if (isSwap) return trade.handleSwap(this, session, frame);
    // The journal chip opens the book as a modal; typed 'journal' reads it in
    // the log. Reading works anywhere, the gatehouse included.
    if (isJournal) return lore.cmdJournal(this, session, "", true);

    // A wanderer's own short words (aliases.ts): made, listed and dropped here,
    // and expanded before anything reads the line, so an alias works the same
    // in the gatehouse, at the counter and out on the ground.
    if (await aliases.handle(this, session, frame.text)) return slowlog.route(this.slow, "alias");
    frame.text = aliases.expand(session, frame.text);
    frame.text = verbs.inventoryAnswer(session, frame.text); // 'all', to inv's own question

    // IN THE GATEHOUSE (away, at a gate): the sanctuary is a ROOM now, not a
    // switch. The dungeon can't reach you and you can still be heard — known
    // verbs command, the dungeon-facing ones are refused, and anything else you
    // type is spoken to everyone by the fire. Off the wire entirely. Only 'out'
    // (or closing the modal you're in) puts you back in the world.
    if (this.outOfWorld(session)) {
      slowlog.route(this.slow, "gatehouse");
      await gate.handleGatehouse(this, session, frame.text);
      this.syncCombatCtx();
      return;
    }

    // Stepped out of the world with a TYPED barter/forge/inventory: a safe
    // stance at the counter/brazier/keeping. That stance's own work keeps you
    // out and untouchable; ANY other act walks you back into the world first,
    // then runs — so a command-player is never exposed mid-fiddle, and needs no
    // special "leave" verb ('look' is the natural way back).
    if (session.away && session.stepText) {
      const stepCmd = parse(frame.text);
      slowlog.route(this.slow, "away");
      if (stepCmd && !("miss" in stepCmd)) slowlog.verb(this.slow, stepCmd.verb);
      if (!stepCmd || "miss" in stepCmd) {
        return this.send(session, session.trading
          ? "The keeper waits across the counter. 'buy'/'offer' to deal, or 'look' to step back into the world."
          : session.forging
            ? "The brazier's hot. 'forge <thing>' to work one, or 'look' to step back into the world."
            : "Your kit's laid out. 'stash'/'unstash'/'vault' to sort, or 'look' to step back into the world.");
      }
      // Each stance keeps its own work safe; anything else (a 'look', a step, a
      // swing) walks you back into the world first. 'say' is quiet enough to
      // stay in any stance; a foreign keeping-command (e.g. 'forge' at the hatch)
      // cleanly switches stances by leaving this one, then entering that one.
      const v = stepCmd.verb;
      const stay = session.trading
        ? (v === "barter" || v === "buy" || v === "offer" || v === "say")
        : session.forging
          ? (v === "forge" || v === "say")
          : session.bountying
            ? (v === "bounty" || v === "job" || v === "say")
            : (v === "inventory" || v === "stash" || v === "unstash" || v === "vault" || v === "unvault" || v === "say");
      if (v === "go") slowlog.move(this.slow, "moveChecks");
      if (!stay) await this.leaveStep(session); // anything else rejoins the world first
      await this.dispatch(session, stepCmd);
      if (v === "go") slowlog.move(this.slow, "movePost");
      this.syncCombatCtx();
      return;
    }

    // Stepped out via a modal (chip path)? The typed world is on hold — use the
    // modal, or close it.
    if (session.away) {
      slowlog.route(this.slow, "away");
      return this.send(session, session.trading
        ? "You're at the keeper's hatch. Close the trade to step back into the world."
        : session.forging
          ? "You're at the forge. Close it to step back into the world."
          : session.bountying
            ? "You're at the keeper's board. Close it to step back into the world."
            : this.world!.entryRooms.has(session.roomId)
              ? "You're sorting your kit at the gatehouse. Close the bench to step back into the world."
              : "You're crouched over your lockbox. Close it to get your head up and act.");
    }

    const text: string = frame.text;
    const cmd = parse(text);
    if (!cmd) return;
    if (!("miss" in cmd)) slowlog.verb(this.slow, cmd.verb);
    if ("miss" in cmd) {
      this.send(
        session,
        cmd.suggestion
          ? `The dungeon doesn't understand. Did you mean '${cmd.suggestion}'? ('help' lists everything.)`
          : `The dungeon doesn't understand that. Type 'help' for what it does.`,
      );
      return;
    }
    if (cmd.verb === "go") slowlog.move(this.slow, "moveChecks");
    const folkRoom = session.roomId, folkBefore = chips.folkState(this, session); // what the room sees of you
    // Effort ends rest; watching and talking do not.
    const effort = cmd.verb === "go" || cmd.verb === "attack" || cmd.verb === "throw" || cmd.verb === "get" || cmd.verb === "drop" || cmd.verb === "burn";
    if (session.resting && effort) {
      session.resting = false;
      this.send(session, "You rise.");
      this.sendStatus(session); // the 'resting' pill must clear the instant you rise, not linger until the first combat round pushes the next status
    }
    // A POSTURE DROPS TO THE SAME LAW (rome, 2026-08-30). A hand held out toward
    // a door cannot survive its owner walking through it, and a man crouched
    // over the ground is not crouched once he is swinging. Silent, unlike the
    // rest: rising from a crouch is not news, and the room already sees what you
    // did instead. A gesture is not spoken over, so it needs no line of its own.
    if (session.pose && (effort || cmd.verb === "rest")) {
      session.pose = undefined;
      session.poseAt = undefined;
      session.poseRef = undefined;
      this.sendStatus(session);
    }
    await this.dispatch(session, cmd);
    // Both refused and completed steps return here before panel updates.
    if (cmd.verb === "go") slowlog.move(this.slow, "movePost");
    chips.noteEmote(session, cmd.verb);
    // the room watches you sit, crouch, point, wave: redraw it when that changes
    if (session.roomId === folkRoom && chips.folkState(this, session) !== folkBefore) this.refreshRoomCtx(folkRoom);
    this.syncCombatCtx();
  }

  // Ceremony needs calm. While something wants your blood, the careful acts -
  // chiseling stone, the gate's sealing rite, the lockbox, speaking to the
  // relays, choosing a name - are beyond you. (Also the future anti-PvP-cheat:
  // you can't insta-seal your pack the moment someone jumps you.)
  private static readonly NEEDS_CALM = new Set<Command["verb"]>([
    "carve", "claim", "stash", "unstash", "vault", "unvault", "publish", "name", "unlock",
    "listen", "dive", // an ear to the wall or a head under water: not with steel out
    "stow", "fetch", // a shelf, the cold, the dead: no saving your kit from your death mid-fight (2026-11-30)
  ]);

  public async dispatch(session: Session, cmd: Command): Promise<void> {
    if (await smokes.does(this, session, cmd)) return; // a cigarette, to somebody (smokes.ts)
    if (await bridgeHold.does(this, session, cmd)) return; // the pole, the post and the box at the bridge (bridge-hold.ts)
    if (await wildPlaces.does(this, session, cmd)) return; // the boat, the dam, the ricks, the wet pony (wild-places.ts)
    if ((cmd.verb === "unlock" || cmd.verb === "salvage") && await goodleave.cut(this, session, cmd.arg)) return; // cord across a way: a fight is when it wants cutting
    if (ZoneDO.NEEDS_CALM.has(cmd.verb) && this.inCombat(session)) {
      return this.send(session, "Not while something is trying to kill you.");
    }
    switch (cmd.verb) {
      case "invite": return invites.command(this, session, cmd.arg);
      case "help": return this.send(session, HELP_TEXT);
      case "look": return verbs.cmdLook(this, session, cmd.how === "read" && posters.here(this, session) ? "poster" : cmd.arg);
      case "go": return verbs.cmdGo(this, session, cmd.arg, false, this.slow);
      case "say": if (cmd.how && cmd.how !== "read" && await trades.talk(this, session, cmd.arg, cmd.how)) return; return verbs.cmdSay(this, session, cmd.arg);
      case "shout": return verbs.cmdShout(this, session, cmd.arg);
      case "ring": return verbs.cmdRing(this, session, cmd.arg);
      case "attack": return this.cmdAttack(session, cmd.arg);
      case "throw": return this.cmdThrow(session, cmd.arg);
      case "drive": return this.send(session, "There is nothing here that would go.");
      case "touch": return this.send(session, "You put a hand on it. Nothing comes of that.");
      case "stance": return verbs.cmdStance(this, session, cmd.arg);
      case "get": return verbs.cmdGet(this, session, cmd.arg);
      case "drop": return verbs.cmdDrop(this, session, cmd.arg);
      case "burn": return verbs.cmdBurn(this, session, cmd.arg);
      case "equip": return verbs.cmdEquip(this, session, cmd.arg);
      case "remove": return verbs.cmdRemove(this, session, cmd.arg);
      case "unlock": if (await goodleave.unlocks(this, session, cmd.arg)) return; return this.cmdUnlock(session, cmd.arg);
      case "salvage": return gate.cmdSalvage(this, session, cmd.arg);
      case "forge": return gate.cmdForge(this, session, cmd.arg);
      case "scan": return verbs.cmdScan(this, session, cmd.arg);
      case "smelt": return gate.cmdSmelt(this, session, cmd.arg);
      case "repair": return gate.cmdRepair(this, session, cmd.arg);
      case "barter": return gate.cmdBarter(this, session);
      case "bounty": return gate.cmdJobs(this, session, cmd.arg); // the old word for the board
      case "job": return gate.cmdJobs(this, session, cmd.arg);
      case "dice": return dice.cmdDice(this, session, cmd.arg);
      case "roll": return dice.cmdRoll(this, session);
      case "stand": if (cmd.arg && cave.pryRing(this, session, cmd.arg, Date.now())) return; return dice.cmdStand(this, session); // stand on a ring stone (cave.ts)
      case "buy": if (await trades.buys(this, session, cmd.arg)) return; return gate.cmdBuy(this, session, cmd.arg);
      case "offer": if (await tollmen.pay(this, session) || await works.haul(this, session, cmd.arg) || await trades.offer(this, session, cmd.arg)) return; return gate.cmdOffer(this, session, cmd.arg);
      case "inventory": return verbs.cmdInventory(this, session, cmd.arg);
      case "who": return verbs.cmdWho(this, session);
      case "census": return verbs.cmdCensus(this, session);
      case "beasts": return verbs.cmdBeasts(this, session, cmd.arg);
      case "skies": return verbs.cmdSkies(this, session);
      case "nightvision": return verbs.cmdNightVision(this, session, cmd.arg);
      case "name": return verbs.cmdName(this, session, cmd.arg);
      case "rest": return verbs.cmdRest(this, session);
      case "guard": case "lean": case "crouch": return verbs.cmdPose(this, session, cmd.verb);
      case "point": return verbs.cmdPoint(this, session, cmd.arg);
      case "beckon": return verbs.cmdBeckon(this, session, cmd.arg);
      case "emote": return verbs.cmdEmote(this, session, cmd.arg);
      case "follow": return follow.cmdFollow(this, session, cmd.arg);
      case "whistle": return verbs.cmdWhistle(this, session);
      case "play": return verbs.cmdPlay(this, session, cmd.arg);
      case "wave": case "nod": case "brow": return verbs.cmdCourtesy(this, session, cmd.verb, cmd.arg);
      case "dance": return verbs.cmdDance(this, session, cmd.arg);
      case "keen": return verbs.cmdKeen(this, session, cmd.arg);
      case "sing": return verbs.cmdSing(this, session, cmd.arg);
      case "eat": return verbs.cmdEat(this, session, cmd.arg);
      case "feed": return /^(the )?(camp|bon)?fire$/i.test(cmd.arg.trim()) ? campfire.cmdCampfire(this, session) : verbs.cmdFeed(this, session, cmd.arg);
      case "bandage": return verbs.cmdBandage(this, session, cmd.arg);
      case "light": return /^(a |the )?(camp|bon)?fire$/i.test(cmd.arg.trim()) ? campfire.cmdCampfire(this, session) : light.cmdLight(this, session, cmd.arg);
      case "fill": return light.cmdFill(this, session, cmd.arg);
      case "douse": return light.cmdDouse(this, session);
      case "sheet": return verbs.cmdSheet(this, session);
      case "leaderboard": return verbs.cmdLeaderboard(this, session);
      case "carve": return verbs.cmdCarve(this, session, cmd.arg);
      case "place": return carving.cmdPlace(this, session, cmd.arg);
      case "pvp": return pvp.cmdPvp(this, session, cmd.arg);
      // The board hangs in the gatehouse and nowhere else. Out here these three
      // point at the door rather than failing silently - a player who learned
      // 'post' inside will try it outside exactly once.
      case "slate":
        return this.send(session, this.world!.entryRooms.has(session.roomId)
          ? "The slate is inside, by the keeper's hatch. ('in' through the door.)"
          : "The slate hangs in the gatehouse, at any gate.");
      case "board": case "post": case "tear":
        return this.send(session, this.world!.entryRooms.has(session.roomId)
          ? "The board is inside, by the keeper's hatch. ('in' through the door.)"
          : "Nothing to pin anything to out here. The board hangs in the gatehouse, at any gate.");
      case "claim": return gate.cmdClaim(this, session, cmd.arg);
      case "stash": return gate.counted(this, session, cmd.arg, (a) => gate.cmdStore(this, session, a, "lockbox"));
      case "unstash": return gate.counted(this, session, cmd.arg, (a) => gate.cmdRetrieve(this, session, a, "lockbox"));
      case "vault": return gate.counted(this, session, cmd.arg, (a) => gate.cmdStore(this, session, a, "vault"));
      case "unvault": return gate.counted(this, session, cmd.arg, (a) => gate.cmdRetrieve(this, session, a, "vault"));
      case "publish": return this.cmdPublish(session, cmd.arg);
      case "map": return lore.cmdMap(this, session, cmd.arg);
      case "trail": return trail.cmdTrail(this, session);
      case "study": return lore.cmdStudy(this, session, cmd.arg);
      case "journal": return lore.cmdJournal(this, session, cmd.arg);
      case "fish": return verbs.cmdFish(this, session);
      case "listen": return verbs.cmdListen(this, session, cmd.arg);
      case "dive": return verbs.cmdDive(this, session, cmd.arg);
      case "wash": return verbs.cmdWash(this, session);
      // 'in' and 'out' mean the nearest door. On a den site that is somebody's
      // own door off a public street (mig 172); everywhere else it is the gate's,
      // as it always was. den.cmdEnterDen returns false when no door here opens
      // to you, so the gatehouse keeps every case it ever had.
      case "enter":
        if (await den.cmdEnterDen(this, session, cmd.arg)) return;
        return gate.enterGatehouse(this, session);
      case "exit":
        if (den.cmdLeaveDen(this, session)) return;
        return this.leaveGatehouse(session);
      case "tell": return gate.cmdTell(this, session, cmd.arg);
      case "deal": return trade.cmdDeal(this, session, cmd.arg);
      // THE DENS (mig 162) - living somewhere, which is its own module.
      case "settle": return den.cmdSettle(this, session, cmd.arg);
      case "abandon": return den.cmdAbandon(this, session);
      case "bar": return den.cmdBar(this, session);
      case "build": if (await bridge.brace(this, session)) return; return den.cmdBuild(this, session, cmd.arg);
      case "stretch": return den.cmdStretch(this, session, cmd.arg);
      case "draw": return den.cmdDraw(this, session, cmd.arg);
      case "bolt": return den.cmdBolt(this, session);
      case "bunk": return den.cmdBunk(this, session, cmd.arg);
      case "unbunk": return den.cmdUnbunk(this, session, cmd.arg);
      case "den": return den.cmdDen(this, session);
      case "stow": return gate.counted(this, session, cmd.arg, (a) => den.cmdStow(this, session, a));
      case "fetch": return gate.counted(this, session, cmd.arg, (a) => den.cmdFetch(this, session, a));
      case "smoke": return verbs.cmdSmoke(this, session, cmd.arg);
      case "cure": return verbs.cmdCure(this, session, cmd.arg);
      case "cook": return verbs.cmdCook(this, session, cmd.arg);
      case "campfire": return campfire.cmdCampfire(this, session);
      case "squink": return verbs.cmdSquink(this, session);
      case "xyzzy": return verbs.cmdXyzzy(this, session);
    }
  }







  // Fire and light live in light.ts; this is the one read the spine keeps hot
  // (ai.carriesFire reads the same litUntil, so the two never disagree).
  public carriesLight(session: Session): boolean {
    return light.carriesLight(session);
  }

  // Is this room dark RIGHT NOW? The one choke-point every blind rule reads:
  // the born-dark rooms (DARK_ROOMS) plus wherever the gloam is standing -
  // so the dark that walks obeys every law the dark that stays already has.
  public isDark(roomId: string): boolean {
    // ...and a handful of places out there are still burning after dark
    // (NIGHT_LIT — three lamps the world keeps lit and the light around every
    // gatehouse door). A gloamed sky still puts them out: the gloam is a thing
    // that takes the light, and a lamp is exactly what it comes for.
    if (DARK_ROOMS.has(roomId) || events.gloamed(this, roomId)) return true;
    // THE ECLIPSE (2026-08-25). Totality takes the day itself, so the dark at
    // noon owns the mountain too — the band's night-blindness exemption below
    // was written for the ordinary clock, not for the sun being eaten. Like
    // the gloam, this comes for every lamp and every open slope. All but the gates'
    // lanterns (2026-12-24): their pictures burn at any hour, and so do the words.
    if (OUTDOOR_ROOMS.has(roomId) && eclipsePhase() === "active") return !GATE_ROOMS.has(roomId);
    // THE MOUNTAIN GOES DARK LIKE EVERYWHERE ELSE OUTSIDE (rome, 2026-09-06).
    // A whole-band exemption used to sit here, on the argument that a bare
    // hillside under an open sky with snow on it holds more light than a wood or
    // a valley floor. It is a nice argument and it is the wrong one, because it
    // makes the mountain the single place in the world where being outdoors at
    // night costs you nothing — no torch, no fire, no reason to be anywhere by
    // dark. The band that is MOST exposed had the least to fear from the hour.
    //
    // So it takes the ordinary rule now: outdoors and night and no full moon is
    // dark, up there the same as on the road and the open ground. The full moon
    // still lights it, a lit torch still answers it, and the eclipse above still
    // takes the day itself.
    // ...and the full moon lights the ground only where it can get through: under
    // the rain's grey - falling, just gone, or over the ground next door - the
    // moon is behind the cloud the picture shows, and the night is a night.
    if (!OUTDOOR_ROOMS.has(roomId) || !isNight() || (isFullMoon() && !events.wetSky(this, roomId))) return false;
    if (NIGHT_LIT.has(roomId)) return false;
    // A HOUSE WITH SOMEBODY IN IT HAS A FIRE IN IT. The only hearths still lit on
    // this ground are the ones wanderers moved into, so the settlement lights up
    // as it fills and goes dark again when the last holder lapses — the one
    // light on the surface that answers to the players rather than to the world.
    for (const d of this.dens.values()) if (d.roomId === roomId) return false;
    return true;
  }

  // A torch burning on the FLOOR (dropped by a hand, or fallen from a dead one):
  // while it lasts it lights the room for EVERYONE standing in it - light on the
  // stone is shared, unlike the torch you carry - and it's an open flame like any
  // other (fire-fear breaks from it, a lurker can't spring in its glow). It burns
  // its remaining life down and guts out (tickLights), and the dark returns.
  public roomLit(roomId: string): boolean {
    if (this.flameDown(roomId)) return true;
    if (unthank.lit(this, roomId)) return true; // the town's one lamp, and the baker's oven (unthank.ts)
    if (wildPlaces.alight(this, roomId)) return true; // a rick on fire (farms.ts)
    // A FIREKEEPER'S CLAMP burns while he does. Not a torch on the floor with a
    // clock on it — a banked mound that has been alight for days and will be
    // alight tomorrow. Kill him and the wood takes its dark back.
    return this.roomHasFirekeeper(roomId);
  }

  /** A torch burning on the floor here, or a campfire, which is the same open flame, bigger (campfire.ts). */
  private flameDown(roomId: string): boolean {
    return this.torchDown(roomId) || campfire.burning(this, roomId);
  }
  /** A torch on the floor here, burning, that somebody could take up: no oven, no lamp and no fire. */
  public torchDown(roomId: string): boolean {
    return Date.now() < (this.groundTorch.get(roomId) ?? 0);
  }

  /** Is somebody's fire burning here? (A living firekeeper, tending it.) */
  public roomHasFirekeeper(roomId: string): boolean {
    for (const c of this.creatures.values()) {
      // THE CLAMP IS AT HIS HOME, NOT UNDER HIS FEET (rome, 2026-08-08, asking
      // whether the burner's fire lights a dark room). It does — but the first
      // cut read `c.roomId === roomId`, which made the fire follow the man
      // around the wood. A clamp is a turfed earth mound banked over days. It
      // does not walk. So it burns at the den he keeps, whether he is standing
      // in it or off fetching wood a room away, and it goes out when he does.
      //
      // Which is the better mechanic anyway: the fire is a PLACE. Six of them,
      // at rooms you can learn and come back to, in a region that is otherwise
      // pitch dark half of every cycle. Kill him and the wood takes one back.
      if (FIREKEEPERS.has(c.templateId) && (c.home ?? c.roomId) === roomId) return true;
    }
    return false;
  }

  // CAN THIS PERSON SEE, RIGHT HERE, RIGHT NOW (rome, 2026-08-03, standing in
  // the pitch dark next to another wanderer who had just kindled a torch:
  // "when another player has a torch, they should be able to light the room for
  // everyone in it"). He is right, and light in a shared room was only ever
  // half-wired: your OWN flame counted, and a torch set down on the FLOOR
  // counted for everyone, but a torch in another wanderer's hand lit nothing
  // for anybody but them. Two people could stand in the same dark, one of them
  // holding fire, and the other saw "you can see nothing under open sky".
  //
  // Three ways a room is lit for you, and they all end here now: your own hand,
  // the floor, or somebody else's hand. A lantern counts the same as a torch -
  // this is about SIGHT. (Fire is a different question with a different answer:
  // carriesFire/roomLit still decide what a beast will not walk up to, and the
  // hooded lantern is not fire for that purpose.)
  //
  // Someone standing INSIDE a gatehouse is out of the world and lights nothing
  // out in it, same as they can't be hit from out there.
  public litFor(session: Session): boolean {
    if (!this.isDark(session.roomId)) return true;
    // an eclipse comes for the ground a den stands on, not the inside of it
    if (this.inDen.has(session.pubkey) && !DARK_ROOMS.has(session.roomId) && eclipsePhase() === "active") return true;
    if (this.carriesLight(session)) return true;
    if (this.roomLit(session.roomId)) return true;
    if (cave.lampLights(this, session.roomId) || lamps.lit(this, session.roomId)) return true; // the lamp-man's open lamp (cave.ts); a held part of Godleave
    return this.roomHasBearer(session.roomId, session);
  }

  // LIT AT NIGHT BY SOMETHING NOT IN YOUR HAND (rome, 2026-10-21). The room
  // text has long shown every one of these whole after dark - a charcoal clamp,
  // a torch on the floor, another wanderer's flame, a lived-in den's hearth, and
  // the NIGHT_LIT ground (foxfire, marsh light, corpse candles, the houses and
  // camps, every gatehouse doorway) - while the picture stayed the plain dark.
  // Exactly the open-ground night isDark would call dark, and something here
  // answering it; a moonlit night is already its own picture.
  public nightLitPicture(session: Session): boolean {
    // BEHIND YOUR OWN DOOR NONE OF THIS REACHES YOU (rome, 2026-10-22: his new
    // den showed its torch-lit picture at night with no torch and no fire). The
    // den ground lights up outside because somebody lives there, and the inside
    // stood on that same room id, so it lit too. Inside, only the light you
    // carry and the hearth you rest by count, and both are asked for already.
    if (this.inDen.has(session.pubkey)) return false;
    const roomId = session.roomId;
    if (GATE_ROOMS.has(roomId)) return false; // the gate's own picture has its lantern lit (zone-data GATE_ROOMS)
    // in an eclipse every standing lamp is out (isDark), and a flame still lights the room
    if (OUTDOOR_ROOMS.has(roomId) && eclipsePhase() === "active") return this.roomLit(roomId) || this.roomHasBearer(roomId, session);
    if (!OUTDOOR_ROOMS.has(roomId) || !isNight() || (isFullMoon() && !events.wetSky(this, roomId))) return false;
    if (DARK_ROOMS.has(roomId) || events.gloamed(this, roomId)) return this.roomLit(roomId) || this.roomHasBearer(roomId, session);
    if (NIGHT_LIT.has(roomId) || this.roomLit(roomId) || this.roomHasBearer(roomId, session)) return true;
    for (const d of this.dens.values()) if (d.roomId === roomId) return true;
    return false;
  }

  // UNDER A ROOF THE SAME LIGHTS COUNT (2026-12-01 audit). In a dark room
  // indoors - the cave, the deep, the halls - the words already read the room by
  // a torch burning on the floor, a fire, or somebody else's light in hand, and
  // the picture stayed black because it only asked about your own. The same
  // lights nightLitPicture counts outside, counted in here.
  public indoorLitPicture(session: Session): boolean {
    if (this.inGatehouse.has(session.pubkey)) return false;
    const roomId = session.roomId, door = this.inDen.get(session.pubkey);
    if (door !== undefined) { // behind a den's door: a light in the hand of somebody behind it with you, and none from outside
      for (const s of this.sessions.values()) if (s !== session && s.roomId === roomId && this.inDen.get(s.pubkey) === door && this.carriesLight(s)) return true;
      return false;
    }
    if (OUTDOOR_ROOMS.has(roomId)) return false;
    // A HOUSE IS NO DARK ROOM, and at night its picture is as black as one (2026-12-29: somebody
    // else's torch lit the words in a farmhouse and not the picture). A flame brought in counts as
    // your own does, and the page knows the hours it shows at. What burns there always is in the picture.
    return (this.isDark(roomId) ? this.roomLit(roomId) : this.flameDown(roomId)) || this.roomHasBearer(roomId, session);
  }

  /** The picture's `torch`: 1 when the plate is drawn lit (sendStatus, and the tick's re-send). */
  // In a held part of Godleave it is 1 by the lamps alone, and 2 with a flame there besides (2026-12-28).
  public pictureLit(session: Session): number {
    return (this.carriesLight(session) || den.hearthWarm(this, session) || campfire.warmsYou(this, session) || this.nightLitPicture(session) || this.indoorLitPicture(session) || cave.lampLights(this, session.roomId) || lamps.lit(this, session.roomId)) ? lamps.lit(this, session.roomId) && this.flameBy(session) ? 2 : 1 : 0;
  }

  /** A torch or a fire by you, whoever's it is: not a lamp that belongs to the place. */
  private flameBy(session: Session): boolean {
    return this.carriesLight(session) || campfire.warmsYou(this, session) || this.roomLit(session.roomId) || this.roomHasBearer(session.roomId, session);
  }

  // Is anyone else standing here with a light in hand? Split out because the
  // room-description path needs to name it ("someone's torch throws your shadow
  // up the wall") as well as test it.
  public roomHasBearer(roomId: string, except?: Session): boolean {
    for (const s of this.sessions.values()) {
      if (s === except || s.roomId !== roomId || this.outOfWorld(s)) continue;
      if (this.carriesLight(s)) return true;
    }
    return false;
  }



  // Pack animals: strike one hyena and the rest of the pack in the room turns on
  // you as one. (The dire already hunts on sight, so this mostly gives the
  // grave-hyenas their teeth - the lesson is never fight just one.)
  private rousePack(session: Session, struck: Creature): void {
    // A scavenger's pack, both ends (2026-12-05): strike a spider that eats the dead
    // and the hyenas in the room are not its pack, nor it theirs.
    if (!trueScavenger(struck.templateId)) return;
    let roused = 0;
    for (const other of this.creatures.values()) {
      if (other.id === struck.id || other.roomId !== session.roomId) continue;
      if (!trueScavenger(other.templateId) || other.target) continue;
      other.target = session.pubkey;
      ai.addGrudge(this, other, session.pubkey);
      roused++;
    }
    if (roused > 0) {
      this.send(session, "The pack turns on you as one — hackles up, all teeth.", "dmgin");
      this.roomFeed(session.roomId, `${session.name} has the whole pack now.`, session.pubkey, false);
    }
  }

  // THE MURDER. Strike a crow and the sky takes a side: every idle corvid
  // within CROW_ROUSE_RADIUS rooms hears it and turns on the same face, closing
  // one step at a time on the normal curious-walk. Same room = immediate (they
  // turn like the hyena pack); next room = the call draws them in (they come
  // looking). The struck bird's kin all hate the same hand, so a murder is one
  // thing with many wings - kill fast, or answer the whole sky.
  private rouseCrows(session: Session, struck: Creature): void {
    if (!CROWS.has(struck.templateId)) return;
    let roused = 0;
    for (const other of this.creatures.values()) {
      if (other.id === struck.id || !CROWS.has(other.templateId)) continue;
      if (other.target || other.asleep) continue;
      const d = this.roomDist(other.roomId, session.roomId);
      if (d === Number.POSITIVE_INFINITY || d > CROW_ROUSE_RADIUS) continue;
      // Same room: it turns on you at once. Nearby: the call draws it — odds
      // gated so a lone crow is dealable and a murder is not.
      if (d === 0 || chance(CROW_CALL_ODDS)) {
        other.target = session.pubkey;
        other.asleep = false;
        other.sleepUntil = undefined;
        ai.addGrudge(this, other, session.pubkey);
        roused++;
      }
    }
    // AND EVERY CROW KNOWS YOUR FACE (rome, 2026-10-06). Real crows do this:
    // fight one and the rest of them learn who you are. Every other crow in the
    // world holds the grudge now, so the next one you walk in on comes for you
    // on sight (provokeGrudges), for as long as a crow remembers (FORGET_MS).
    for (const other of this.creatures.values()) {
      if (other.id !== struck.id && CROWS.has(other.templateId)) ai.addGrudge(this, other, session.pubkey);
    }
    if (roused > 0) {
      this.send(session, "A murder of crows turns on you as one — every wing in earshot is coming.", "dmgin");
      this.roomFeed(session.roomId, `${session.name} strikes a crow — and the whole murder takes it up.`, session.pubkey, false);
      this.roomSound(session.roomId, "Caws, from every direction, closing {dir}.");
    }
  }

  private async cmdAttack(session: Session, arg: string): Promise<void> {
    if (!arg) return this.send(session, "Attack what?");
    const barred = this.behindTheDoor(session);
    if (barred) return this.send(session, barred);
    const found = this.findCreatureIn(session.roomId, arg, session);
    // You cannot swing at what hasn't shown itself: an unseen lurker is not a
    // target, and naming it must not confirm it's there.
    const lain = found && !this.lurkerUnseen(found, session) ? null : goodleave.strikeBody(this, session, arg); // one of Godleave's dead
    if (typeof lain === "string") return this.send(session, lain);
    const creature = lain ?? (found && this.lurkerUnseen(found, session) ? null : found);
    const over = creature ? null : wildPlaces.above(this, session.roomId, arg); // a man on the ledge overhead (quarry.ts)
    if (over) return wildPlaces.hooks(this, session, over);
    if (!creature) {
      // No beast by that name — but a wanderer's name reaches for steel too.
      const other = verbs.findPlayerIn(this, session.roomId, arg);
      if (other) return pvp.attackPlayer(this, session, other);
      if (wanderer.named(this, session.roomId, arg)) return this.send(session, wanderer.UNTOUCHED_TEXT);
      if (cutter.struck(this, session, arg)) return;
      const local = unthank.named(this, session.roomId, arg);
      if (local) return unthank.strike(this, session, local);
      return this.send(session, "Nothing by that name is here to fight.");
    }
    const tmpl = this.world!.mobTemplates.get(creature.templateId)!;
    // ...and it must refuse HERE too. The round's guard (tickCombat) only covers
    // the automatic beat; without this, typing `attack` at the summit's animal
    // while it is in the air swings anyway, and the ambush-opener path would
    // even pay the heavy first blow for it. Same hole the stun rule had.
    if (ai.airborne(creature)) {
      // A REACH WEAPON still finds it: a polearm's length, not a swing's arc.
      // Everything else swings at empty air (the round's guard does the same).
      if (!hasTrait(this.equippedItem(session, "weapon")?.tmpl, "reach")) {
        return this.send(session, `${cap(tmpl.name)} is somewhere above you. There is nothing there to hit.`, "dmgin");
      }
    }
    const outOfReach = wildPlaces.swing(this, session, creature, this.equippedItem(session, "weapon")).miss; // a farmer's pig
    if (outOfReach) return this.send(session, outOfReach);
    // Rung senseless: the swing is gone, whether the tick asked for it or YOU
    // did. The combat round (tickCombat) and the steel exchange (tickPvp) both
    // pay this debt, and the two VERBS never did — so a stunned player could
    // type `attack` and swing anyway, and if the thing hadn't marked them yet
    // they collected the AMBUSH_MULT opening blow for it. The stun was real the
    // whole time; it just cost nothing to anyone who kept typing.
    // Spent AFTER the target resolves, so a fumbled name doesn't eat the debt,
    // and BEFORE initiative, so the free heavy blow is what you lose.
    if (session.stunned) {
      session.stunned = false;
      this.send(session, "Your head still rings — the moment to swing slips past you.", "stun");
      this.sendStatus(session);
      return;
    }
    // Initiative: strike something that hasn't marked you — no fight on, no
    // grudge held — and the first blow lands heavy, before it can answer.
    // A SLEEPER is unaware by definition (grudge or not: it's asleep) — the
    // one heavy blow is what sleep grants, and the blow ends the sleep. Never
    // a coup de grace: it wakes swinging (the sentinel rouse law, reused).
    const wasAsleep = !!creature.asleep;
    // A WARY creature is never caught off guard (mob trait lottery).
    const unaware = !creature.traits?.includes("wary") && (wasAsleep || (!creature.target && !ai.remembers(this, creature, session.pubkey, Date.now())));
    creature.asleep = false;
    creature.sleepUntil = undefined;
    session.target = creature.id;
    creature.hidden = false; // a lurker you've struck is unseen no longer — reveal it (room, chip, study)
    if (SENTINELS.has(creature.templateId)) creature.wakeUntil = Date.now() + HOUND_WAKE_MS; // a blow rouses a sleeping guardian
    this.rousePack(session, creature); // hyenas: strike one and the pack turns on you
    this.rouseCrows(session, creature); // crows: strike one and the murder rises
    if (unaware) {
      const weapon = this.equippedItem(session, "weapon");
      let dmg = Math.round(
        (randInt(PLAYER_DMG_MIN, PLAYER_DMG_MAX) + (weapon ? this.effDmg(weapon) + (this.itemRolled(weapon, "honed") ? 1 : 0) : 0)) * // honed: +1 to every blow that lands (2026-12-01)
          this.stanceAtk(session) * this.wallDrag(session) * (this.itemRolled(weapon, SIG.attaint) ? SIG_AMBUSH_MULT : AMBUSH_MULT) * tollmen.guarded(this, session, creature, weapon) * wildPlaces.swing(this, session, creature, weapon).mult, // SIGNATURE: the attainder
      );
      if (session.hp < session.maxHp * WOUNDED_FRACTION) { dmg = Math.round(dmg * WOUNDED_DMG_MULT); this.tellWounded(session); }
      // No crit on top: the surprise IS the crit. (Stacked, a pebble
      // one-shots skeletons; unstacked, an ambush is strong, not a cannon.)
      // A point slips plate, a blunt weapon caves it: both ignore that much armor.
      dmg = Math.max(1, dmg - Math.max(0, ai.mobArmor(tmpl, creature) - this.armorIgnore(weapon)));
      dmg = exhaustion.playerDamage(dmg, session.exhaustion);
      creature.hp -= dmg;
      this.fxStruck(creature.roomId, creature.templateId, creature.id);   // and it is SEEN to take it
      wildPlaces.hurt(this, creature, dmg, { s: session, weapon: weapon?.tmpl }); // the opener is a blow like any other: the hare drops the meat, the thorns catch
      const thorns = wildPlaces.pricks(creature, weapon?.tmpl); // ...and they are as sharp the first time
      const costs = async (): Promise<void> => {
        if (!thorns) return;
        this.pricked(session, thorns, wildPlaces.thornLines(weapon?.tmpl));
        if (session.hp <= 0) await this.onPlayerDeath(session, tmpl);
      };
      // ...and the opener can find the throat like any other landed blow. The
      // vitals line REPLACES the "one heavy blow" report rather than following
      // it: "it never wakes" and "you open its throat" are two accounts of the
      // same second, and only one of them is what happened.
      const avitals = this.playerVitals(creature, tmpl, weapon);
      if (avitals) creature.hp = 0;
      this.markHurt(creature, tmpl, session.pubkey);
      ai.addGrudge(this, creature, session.pubkey);
      this.actorFeed(session, session.roomId, wasAsleep
        ? `${session.name} falls on ${tmpl.name} in its sleep!`
        : `${session.name} falls on ${tmpl.name} without warning!`);
      this.combatNoise(session.roomId);
      if (weapon) await this.wear(session, weapon.carried, weapon.tmpl, strikeWear(weapon.tmpl.stun, tmpl.id));
      if (creature.hp <= 0) {
        if (!avitals) this.send(session, wasAsleep
          ? `You fall on ${tmpl.name} in its sleep — one heavy blow, for ${dmg}. It never wakes.`
          : `You fall on ${tmpl.name} before it marks you — one heavy blow, for ${dmg}.`, "dmgout big");
        await this.onCreatureDeath(session, creature, tmpl,
          avitals ? this.playerVitalsVerb(weapon, tmpl) : undefined, avitals);
        await costs();
        await this.ensureAlarm();
        return;
      }
      creature.target = session.pubkey;
      this.send(session, wasAsleep
        ? `You fall on ${tmpl.name} in its sleep — the blow lands heavy for ${dmg}, and it comes awake SWINGING. (${this.condition(creature)})`
        : `You fall on ${tmpl.name} before it marks you — the first blow lands heavy for ${dmg}. (${this.condition(creature)})`, "dmgout big");
      // A BLUNT opener spends your whole beat: the heavy head takes its time coming
      // back up, so the foe answers before you swing again. A finesse weapon (edged
      // or piercing) recovers quick and keeps its opener-plus-swing (rome, 2026-07-17).
      if ((weapon?.tmpl.stun ?? 0) > 0) session.openedHeavy = true;
      if (tmpl.is_boss) ai.bossPhase(this, creature, tmpl, session);
      await costs();
      await this.ensureAlarm();
      return;
    }
    if (!creature.target) creature.target = session.pubkey;
    ai.addGrudge(this, creature, session.pubkey);
    this.send(session, pick([
      `You square up against ${tmpl.name}.`,
      `You set your feet and turn on ${tmpl.name}.`,
      `You close on ${tmpl.name}, blood up.`,
      `You round on ${tmpl.name} and ready yourself.`,
    ]));
    this.actorFeed(session, session.roomId, `${session.name} attacks ${tmpl.name}!`);
    // A fight is loud: a lurker or a bone-sleeper in the room may strike at the din (WAKE_NOISE).
    await ai.wakeListeners(this, session, session.roomId, WAKE_NOISE, "clatters awake at the noise and turns on you!", true);
    await this.ensureAlarm();
  }



  /** What it costs to hit something with spines or thorns on it. */
  private pricked(session: Session, got: number, lines: string[]): void {
    session.hp -= got;
    this.send(session, `${pick(lines)} — ${got}. [${hpLabel(session.hp, session.maxHp)}]`, "dmgin");
    this.sendStatus(session);
  }

  // A thrown thing: its own bite plus the arm behind it - resolved on the spot,
  // not on the tick. Then it lies where the fight is, anyone's to take back.
  private async cmdThrow(session: Session, arg: string): Promise<void> {
    const barred = this.behindTheDoor(session);
    if (barred) return this.send(session, barred);
    if (!arg) return this.send(session, "Throw what? (throw <item> at <creature>)");
    const world = this.world!;
    let itemArg = arg;
    let targetArg = "";
    const atIdx = arg.indexOf(" at ");
    if (atIdx >= 0) {
      itemArg = arg.slice(0, atIdx).trim();
      targetArg = arg.slice(atIdx + 4).trim();
    }
    // A fight does not wait on a question: of several, the one least worth keeping
    // goes, never the one in your hand while a spare will do (2026-12-08).
    const chosen = await inspect.choose(this, session, itemArg, "throw", ["pack", "equipped"], { keep: inspect.leastMissed });
    if (!chosen) return;
    if (chosen === "none" || chosen.kind !== "owned") return this.send(session, "You carry nothing like that.");
    const carried = chosen.item;
    if (carried.serial !== null) {
      return this.send(session, "You will not cast away what the gate has sealed. Drop it first, if you must.");
    }
    const itmpl = world.itemTemplates.get(carried.itemId)!;
    let creature = targetArg
      ? this.findCreatureIn(session.roomId, targetArg, session)
      : session.target
        ? this.creatures.get(session.target) ?? null
        : null;
    // Same law as the blade: you can't hurl a stone at a thing you haven't seen.
    if (creature && this.lurkerUnseen(creature, session)) creature = null;
    if (creature && creature.roomId !== session.roomId) creature = null;
    if (!creature && targetArg) creature = wildPlaces.above(this, session.roomId, targetArg); // up on the ledge (quarry.ts)
    const spared = creature && wildPlaces.spared(creature);
    if (spared) return this.send(session, spared);
    // Named a foe that isn't here: that's a miss of the tongue, not the arm.
    if (!creature && targetArg) return this.send(session, "Nothing by that name is here.");
    // No foe to hit: this is a NOISE-throw. Hurl something hard into the room to
    // clatter and draw what's listening nearby (a distraction, a lure, a way to
    // pull one thing off a pack). Soft things just thud and carry nothing.
    if (!creature) return this.throwForNoise(session, carried, itmpl);
    const tmpl = world.mobTemplates.get(creature.templateId)!;

    // Rung senseless: the arm owes the same debt the blade does. Placed BELOW
    // the noise-throw, deliberately — the daze costs you the AIMED throw, not
    // the ability to fling something into a corner and listen. You can still be
    // clever while your head rings; you just can't hit anything with it.
    if (session.stunned) {
      session.stunned = false;
      this.send(session, "Your head still rings — your arm won't find the line.", "stun");
      this.sendStatus(session);
      return;
    }

    // One throw per round: the arm owes its follow-through. (Without this, a
    // recycled rock out-damages a graveblade — the machine-gun, not the sling.)
    const nowMs = Date.now();
    if (nowMs < session.nextThrowAt) {
      return this.send(session, "Your arm is still following through — a beat, then throw again.");
    }
    session.nextThrowAt = nowMs + THROW_COOLDOWN_MS;

    // A sleeper never sees it coming, grudge or no; the impact ends the sleep.
    const unaware = !creature.traits?.includes("wary") && (!!creature.asleep || (!creature.target && !ai.remembers(this, creature, session.pubkey, Date.now())));
    creature.asleep = false;
    creature.sleepUntil = undefined;
    creature.hidden = false; // hurling at a lurker outs it too — reveal it (room, chip, study)
    if (SENTINELS.has(creature.templateId)) creature.wakeUntil = Date.now() + HOUND_WAKE_MS; // a thrown stone rouses a sleeping guardian too
    this.rousePack(session, creature); // hyenas: a thrown blow turns the pack too
    this.rouseCrows(session, creature); // crows: a thrown stone rouses the murder too
    // Every attack is a gamble — thrown ones too. A wild throw still leaves
    // your hand (and still wakes what it nearly hit).
    if (chance(FUMBLE_CHANCE + (session.hp < session.maxHp * WOUNDED_FRACTION && !this.wearsTrait(session, SIG.steadyHands) ? WOUNDED_FUMBLE_BONUS : 0))) { // SIGNATURE: the marrow crown
      session.items.splice(session.items.indexOf(carried), 1);
      await removeItemRow(this.env.DB, carried.rowId);
      if (carried.serial !== null) await voidMint(this.env.DB, carried.serial);
      if (carried.inviteCode) this.dropInstance(session.roomId, carried.itemId, undefined, carried.inviteCode);
      else this.ground.set(session.roomId, [...(this.ground.get(session.roomId) ?? []), carried.itemId]);
      this.stampFresh(session.roomId, carried.itemId);
      if (itmpl.edible && !FOOD_KEEPS.has(carried.itemId)) this.rot.push({ itemId: carried.itemId, roomId: session.roomId, at: Date.now() + ROT_MS });
      if (!creature.target) creature.target = session.pubkey;
      ai.addGrudge(this, creature, session.pubkey);
      session.target = creature.id;
      this.send(session, `Your throw sails wide — ${throwLand(wordsOf(session.roomId, this.regionOf(session.roomId)) as Region, this.gearName(itmpl.id), session.roomId)}. ${cap(tmpl.name)} turns on you.`);
      this.actorFeed(session, session.roomId, `${session.name} hurls ${this.gearName(itmpl.id)} — and misses.`);
      this.combatNoise(session.roomId);
      wildPlaces.thrownUp(this, session, creature);
      this.refreshRoomCtx(session.roomId);
      this.markSimDirty();
      await this.ensureAlarm();
      return;
    }
    // THE SAME BLADE IN THE AIR (2026-12-01 audit): a thrown point still slips
    // armour and a thrown weight still caves it, as they do in the hand, and a
    // honed edge is still +1. Thrown, they paid full armour like a stone.
    const thrown = { tmpl: itmpl, carried };
    let dmg = randInt(THROW_DMG_MIN, THROW_DMG_MAX) + this.effStat(itmpl.dmg, carried.condition) + (this.itemRolled(thrown, "honed") ? 1 : 0);
    dmg = Math.round(dmg * this.stanceAtk(session) * this.wallDrag(session));
    if (session.hp < session.maxHp * WOUNDED_FRACTION) dmg = Math.round(dmg * WOUNDED_DMG_MULT);
    // Surprise IS the crit: an ambush throw never double-dips a crit roll.
    let flourish = unaware ? " — it never saw it coming!" : ".";
    if (unaware) dmg = Math.round(dmg * AMBUSH_MULT);
    else if (chance(CRIT_CHANCE)) {
      dmg *= 2;
      flourish = " — a savage throw!";
    }
    dmg = Math.max(1, dmg - Math.max(0, ai.mobArmor(tmpl, creature) - this.armorIgnore(thrown)));

    // It leaves your hands for good. Whether it survives the landing is the
    // stone's business: impact can shatter it — near-certain against bone
    // and old iron (the hollow) — and gone is gone.
    session.items.splice(session.items.indexOf(carried), 1);
    await removeItemRow(this.env.DB, carried.rowId);
    if (carried.serial !== null) await voidMint(this.env.DB, carried.serial); // the ground keeps no seals
    const shattered = THROW_TOUGH.has(carried.itemId)
      ? false // the hammerstone survives every landing — dense past its size
      : chance(HOLLOW.has(tmpl.id) ? THROW_SHATTER_HOLLOW : THROW_SHATTER);
    if (!shattered) {
      if (carried.inviteCode) this.dropInstance(session.roomId, carried.itemId, undefined, carried.inviteCode);
    else this.ground.set(session.roomId, [...(this.ground.get(session.roomId) ?? []), carried.itemId]);
      this.stampFresh(session.roomId, carried.itemId);
      // a thrown blade (or stone) keeps its wear, engraving and roll where it lands, as its own copy (B26)
      floorstamp.lay(this, carried.itemId, session.roomId, { c: this.isGear(carried.itemId) ? carried.condition : undefined, l: carried.loreId, r: carried.rolledTraits });
      if (itmpl.edible && !FOOD_KEEPS.has(carried.itemId)) this.rot.push({ itemId: carried.itemId, roomId: session.roomId, at: Date.now() + ROT_MS });
      // A thrown consumable lies off its spawn floor now — the stray law applies
      // the same as a drop (this landing was the gap that let thrown copies
      // litter forever while dropped ones spoiled).
      this.armStrayDecay(session.roomId);
    }

    dmg = exhaustion.playerDamage(dmg, session.exhaustion);
    creature.hp -= dmg;
    this.fxStruck(creature.roomId, creature.templateId, creature.id);
    // A thrown point can find the heart too. Gated on the THROWN item, not on
    // whatever is still in your hand — see playerVitals.
    tollmen.hurt(this, creature, tmpl, dmg);
    wildPlaces.hurt(this, creature, dmg, { s: session, weapon: itmpl, thrown: true }); // a burning brand burns where it lands, too
    const tvitals = this.playerVitals(creature, tmpl, { tmpl: itmpl });
    if (tvitals) creature.hp = 0;
    this.markHurt(creature, tmpl, session.pubkey);
    ai.addGrudge(this, creature, session.pubkey);
    session.target = creature.id;
    this.actorFeed(session, session.roomId, `${session.name} hurls ${this.gearName(itmpl.id)} at ${tmpl.name}!`);
    this.combatNoise(session.roomId);
    const landing = shattered ? " It shatters on impact." : ` It lands on ${groundWord(this.regionOf(session.roomId), session.roomId, true)}.`;
    if (creature.hp > 0) {
      if (!creature.target) creature.target = session.pubkey;
      this.send(session, `You hurl ${this.gearName(itmpl.id)} — it strikes ${tmpl.name} for ${dmg}${flourish} (${this.condition(creature)})${landing}`);
      // A blunt throw — a rock off the skull — can ring it senseless for a beat.
      // Same rule as a melee stun: not the boss, and no chaining a reeling thing.
      if (itmpl.stun > 0 && !tmpl.is_boss && !creature.stunned && chance(itmpl.stun)) {
        creature.stunned = true;
        this.send(session, `${cap(tmpl.name)} reels, stunned.`, "stun");
        this.roomFeed(session.roomId, `${cap(tmpl.name)} staggers where it stands.`, session.pubkey, false); // local: mob reaction
      }
      // A bird hit while it is up: enough of these knock it out of the air (styles.ts).
      styles.thrownAt(this, creature, tmpl, session, Date.now());
      if (tmpl.is_boss) ai.bossPhase(this, creature, tmpl, session);
      wildPlaces.thrownUp(this, session, creature); // he stays on his ledge
    } else {
      // Where the thing you threw ended up is still news, so the landing is
      // reported either way — but on a vitals hit the killing line comes from
      // the throw, not from the damage roll.
      if (tvitals) this.send(session, `You hurl ${this.gearName(itmpl.id)} at ${tmpl.name}.${landing}`);
      else this.send(session, `You hurl ${this.gearName(itmpl.id)} — it strikes ${tmpl.name} for ${dmg}${flourish}${landing}`);
      await this.onCreatureDeath(session, creature, tmpl,
        tvitals ? this.playerVitalsVerb({ tmpl: itmpl }, tmpl) : undefined, tvitals);
    }
    this.refreshRoomCtx(session.roomId);
    this.markSimDirty();
    await this.ensureAlarm();
  }

  // A throw with no foe to hit: hurl something hard to make NOISE. It clatters
  // off the stone, lies where it falls (yours to take back), and the sound
  // carries - heard next door and drawing the idle curious your way. It can also
  // rouse a lurker lying in wait right here, so it's a lure that can bite back.
  private async throwForNoise(session: Session, carried: CarriedItem, itmpl: ItemTemplate): Promise<void> {
    if (itmpl.edible) {
      return this.send(session, `${this.gearName(itmpl.id, cap(itmpl.name))} would land with a soft, wet thud — too quiet to draw anything. Throw something hard.`);
    }
    const nowMs = Date.now();
    if (nowMs < session.nextThrowAt) {
      return this.send(session, "Your arm is still following through — a beat, then throw again.");
    }
    session.nextThrowAt = nowMs + THROW_COOLDOWN_MS;
    // It leaves your hand and lies where it falls — no target, so no shatter roll.
    session.items.splice(session.items.indexOf(carried), 1);
    await removeItemRow(this.env.DB, carried.rowId);
    if (carried.serial !== null) await voidMint(this.env.DB, carried.serial);
    if (carried.inviteCode) this.dropInstance(session.roomId, carried.itemId, undefined, carried.inviteCode);
    else this.ground.set(session.roomId, [...(this.ground.get(session.roomId) ?? []), carried.itemId]);
    this.stampFresh(session.roomId, carried.itemId);
    // wear, engraving and roll ride the landing, as its own copy (B26)
    floorstamp.lay(this, carried.itemId, session.roomId, { c: this.isGear(carried.itemId) ? carried.condition : undefined, l: carried.loreId, r: carried.rolledTraits });
    // The noise-throw's landing obeys the stray law too — a lure you retrieve
    // in minutes never notices; only the abandoned copy spoils.
    this.armStrayDecay(session.roomId);
    this.send(session, `You hurl ${this.gearName(itmpl.id)} — ${throwLand(wordsOf(session.roomId, this.regionOf(session.roomId)) as Region, "it", session.roomId)} — the sound carries.`);
    this.roomFeed(session.roomId, `${session.name} sends ${this.gearName(itmpl.id)} clattering across the room.`, session.pubkey, false);
    // The clatter: players next door hear it (WS-only, no relay flood), the idle
    // curious drift in to look, and any lurker here may drop on the noise.
    this.roomSound(session.roomId, "Something clatters {dir}.");
    this.creatureNoise(session.roomId);
    await ai.wakeListeners(this, session, session.roomId, WAKE_NOISE, "drops from the dark, roused by the clatter!", true);
    this.refreshRoomCtx(session.roomId);
    this.markSimDirty();
    await this.ensureAlarm();
  }




  // A locked cache: spend the right key to open it, take what it holds. The key
  // is consumed and the box springs empty, refilling on a slow clock. A key is
  // The bell door's answer to anyone trying to force it, in both its states.
  private bellDoorRefusal(session: Session): void {
    this.send(session, events.bellOpen(this)
      ? "The hatch overhead stands open already — the bell's note is in the iron of it. Go up."
      : "The hatch overhead will not move. It has no lock to force and no latch to turn, and it does not answer to any hand.", "dmgin");
  }

  // never wasted - a spent lock always gives up at least one thing.
  private async cmdUnlock(session: Session, arg: string): Promise<void> {
    const world = this.world!;
    if (cave.pryRing(this, session, arg, Date.now())) return; // the breathing stone (cave.ts)
    // THE TIDE DOOR'S SILL (2026-08-28). 'pry'/'unlock'/'open' at the deep
    // mark works the tide door — the one lock in the world with no lock on it.
    // Naming the door always means the door; a bare pry means the door when
    // the room has no chest in it (a roaming chest that lands here keeps the
    // bare verb for itself).
    const doorHere = world.exits.get(session.roomId)?.some((e) => e.key_item === TIDE_DOOR_KEY);
    if (doorHere && arg && /^(tide )?door$|^sill$/.test(arg)) {
      return this.cmdTideDoorPry(session);
    }
    // THE BELL DOOR has no lock to force — 'open door' in the cote gets the
    // door's own refusal, teaching the bell's law instead of a shrug about
    // nothing to unlock. It takes the BELL's words: the pattern here was the
    // tide door's, copied, which meant "open bell door" — the phrasing the
    // room's own text teaches — fell through to "there's nothing here to
    // unlock", while "open sill" and "open tide door" answered in a belfry.
    const bellHere = world.exits.get(session.roomId)?.some((e) => e.key_item === BELL_DOOR_KEY);
    if (bellHere && arg && /^(bell |black )?door$|^hatch$|^trap ?door$/.test(arg)) {
      return this.bellDoorRefusal(session);
    }
    // THE GIBBET (2026-09-01). The cord was cut through cleanly once before —
    // somebody did this before you. Cut the hanged man down: the cord is the
    // prize, his leavings are his own, and where he falls he leaves remains —
    // evidence on the road, for every passer to read. A crime scene you make,
    // with your own hands, and nothing forces it.
    if (session.roomId === GIBBET_ROOM && arg && /^(gibbet|rope|noose|body|hanged)/.test(arg)) {
      if (this.gibbetCut) {
        return this.send(session, "The rope is already cut. The gibbet is empty now, and the road is one dead man lighter.");
      }
      if (!this.packRoom(session, "hempen-cord")) {
        return this.send(session, "Your pack is full — make room, and then cut him down. The gibbet will keep him a while longer.");
      }
      this.gibbetCut = true;
      this.addTrace(session.roomId, { kind: "remains", at: Date.now() });
      await this.grantItem(session, "hempen-cord", { kept: true });
      let leavings = "";
      if (chance(0.25) && this.packRoom(session, "toll-token")) {
        await this.grantItem(session, "toll-token", { kept: true });
        leavings = " In his coat: a toll-token, unpaid.";
      } else if (chance(0.2) && this.packRoom(session, "dry-cigarettes")) {
        await this.grantItem(session, "dry-cigarettes", { kept: true });
        leavings = " In his coat: a tin of cigarettes, dry still.";
      }
      this.send(session, `You saw through the rope, and it parts with a dry sound. The body comes down heavy, and the ground takes it the way ground takes everything. The cord is cut cleanly at one end — it would hold your weight today.${leavings}`, "gain");
      this.roomFeed(session.roomId, `${session.name} cuts the hanged man down from the gibbet, and the road sees it.`, session.pubkey, false);
      this.roomSound(session.roomId, "Rope parts {dir}, and something heavy comes down.");
      this.refreshRoomCtx(session.roomId); // the one-use cut chip disappears for everyone here
      return;
    }
    // THE WETHER'S BELL (the depth audit, 2026-08-29). Its clapper is bound up
    // in wire — "somebody stopped it ringing on purpose" — and the glassed
    // stone's own text always promised an edge sharp enough to open a hand.
    // Unbinding is the two near-orphans paying each other off: the stone is
    // spent, the bell gets its voice back.
    // THE WORDS A PLAYER ACTUALLY TYPES (2026-08-30). This matched /^wether/ and
    // nothing else, so `cut the wire`, `unlock bell` and `cut clapper` — every
    // phrasing the hint itself suggests — fell through to "there's nothing here
    // to unlock". It now answers to the bell, the wire and the clapper, and it
    // is gated on HOLDING one rather than erroring: somebody without a wether's
    // bell typing `unlock bell` in a room with a chest in it should get the
    // chest, not a lecture about a bell they have never seen.
    const wether = session.items.find((c) => c.itemId === "wether-bell");
    if (wether && arg && /wether|wire|clapper|^(the )?bell$/.test(arg)) {
      const glass = session.items.find((c) => c.itemId === "glassed-stone");
      if (!glass) {
        return this.send(session, "The clapper is bound up in wire — somebody stopped it ringing on purpose, and it makes no sound. The wire would take a glass edge. (with a glassed stone in hand: cut the wire)", "dmgin");
      }
      // The cut spends the stone, so the bell must have somewhere to land
      // BEFORE the wire parts — a full pack would eat the stone and drop
      // nothing for it.
      if (!this.packRoom(session, "wether-bell-free")) {
        return this.send(session, "Your pack is full. Make room before you cut the wire — the stone is spent either way.", "dmgin");
      }
      await removeItemRow(this.env.DB, glass.rowId);
      session.items.splice(session.items.indexOf(glass), 1);
      await removeItemRow(this.env.DB, wether.rowId);
      session.items.splice(session.items.indexOf(wether), 1);
      await this.grantItem(session, "wether-bell-free", { kept: true });
      this.send(session, "You work the glass edge under the wire and it parts with a dry sound, like a stitch giving. The clapper swings free. The bell answers the first shake of it — flat and plain, a sheep-bell's note, and glad of it.", "unlock");
      this.roomFeed(session.roomId, `${session.name} cuts something free with a shard of glass, and a small bell rings for the first time in a long while.`, session.pubkey, false);
      return;
    }
    // THE POUR (the depth audit, 2026-08-29). The bellfounder has been waiting
    // two centuries for a pour that never came — "there is no pour," and the
    // waiting has kept the pit warm. While he lives, the mould will take
    // bell-metal and give the cast. Bias, never a trigger — the pour was
    // always optional.
    //
    // KILLING HIM SHUTS THE POUR FOR AS LONG AS HE IS DOWN, and no longer: his
    // respawn is 1500s. The drafted line here said the pour was over forever
    // and so did the refusal the player read, which was simply not true —
    // twenty-five minutes later he is back at the mould. A room that lies to
    // you about a consequence is worse than one that has none.
    // A BARE `pour` IS THE POUR (2026-08-30). The refusal says "a lump of it, and
    // the pour", so `pour` on its own is the obvious thing to type and it was the
    // one phrasing that missed. It only claims the bare verb when the room has no
    // chest in it — the same courtesy the tide door gets, so a roaming strongbox
    // that lands in the pit keeps `unlock` for itself.
    if (session.roomId === "the-bell-pit"
      && (arg ? /mould|mold|pour|cast|metal|^(the )?pit$/.test(arg)
              : !world.caches.some((c) => this.cacheRoomId(c) === session.roomId))) {
      const founder = [...this.creatures.values()].find((c) => c.templateId === "the-bellfounder");
      if (!founder) {
        return this.send(session, "The casting pit is going cold. The founder is not here to tap the mould, and nothing runs without him — whatever is waiting in it goes on waiting until somebody stands over it again.", "dmgin");
      }
      if (founder.roomId !== session.roomId) {
        return this.send(session, "The pit is warm, but the founder is not here to tap the mould. The pour waits for him.", "dmgin");
      }
      const metal = session.items.find((c) => c.itemId === "bell-metal");
      if (!metal) {
        return this.send(session, "The mould is still waiting, and the pit is warm because the founder has never let it go cold. It wants bell-metal — a lump of it, and the pour.", "dmgin");
      }
      // The pour spends the metal, so the cast must have somewhere to land
      // BEFORE the run — a full pack would drink the metal and drop nothing
      // for it.
      if (!this.packRoom(session, "cast-clapper")) {
        return this.send(session, "Your pack is full. Make room before the pour — the metal goes into the mould either way.", "dmgin");
      }
      await removeItemRow(this.env.DB, metal.rowId);
      session.items.splice(session.items.indexOf(metal), 1);
      await this.grantItem(session, "cast-clapper", { kept: true });
      this.send(session, "You lay the bell-metal in the pour. The founder watches it run, taps the side of the mould, and listens — and this time the note comes back true. Two centuries late, the cast is finally in.", "unlock");
      this.roomFeed(session.roomId, `${session.name} pours the bell-pit, and the founder stands over the mould listening to a note that is finally right.`, session.pubkey, false);
      return;
    }
    const here = world.caches.filter((c) => this.cacheRoomId(c) === session.roomId);
    if (!here.length) {
      // A bare verb goes to the door only when the room has no chest to claim
      // it — the same courtesy the tide door gets, and for the same reason: a
      // roaming chest that lands in the cote keeps the bare verb for itself.
      if (doorHere && !arg) return this.cmdTideDoorPry(session);
      if (bellHere && !arg) return this.bellDoorRefusal(session);
      return this.send(session, "There's nothing here to unlock.");
    }
    // TWO CHESTS CAN SHARE A ROOM (rome, 2026-08-13: he found a strongbox and a
    // meal-chest in the same hollow). That is the roaming law working — each
    // chest picks its refill room independently, so now and then two land
    // together — but this line took whichever sat first in the table, locked or
    // not, keyed or not. Standing over a sprung strongbox and a locked
    // meal-chest, a bare 'unlock' answered "hangs open and empty" and the second
    // chest could not be reached at all. So the verb picks the one it can
    // actually do something with: a chest you hold the key to first, then any
    // still-locked chest, then whatever is left to give the honest refusal
    // about. The same ranking runs inside a name match, so 'unlock strongbox'
    // with a spent one and a full one beside it reaches for the full one.
    const rank = (c: Cache) =>
      (this.cacheLocked(c) ? 2 : 0) + (keys.keyFor(session, c.keyItem) ? 1 : 0);
    const best = (pool: Cache[]) =>
      pool.reduce((a, b) => (rank(b) > rank(a) ? b : a), pool[0]);
    const named = arg ? here.filter((c) => nameMatches(c.name, arg)) : [];
    const cache = named.length ? best(named) : best(here);
    const keyT = world.itemTemplates.get(cache.keyItem);
    if (!this.cacheLocked(cache)) {
      return this.send(session, `${cap(cache.name)} hangs open and empty. Give it time to be worth forcing again.`);
    }
    // ONE OPENING AT A TIME (2026-08-20). Two fast `unlock` frames could both
    // roll the same box's loot — a key AND a rock spent, two payouts from one
    // chest. A mid-flight marker (timestamped, so a frame killed by a throw
    // can't block the latch forever) turns the second frame away at the door.
    const working = this.cacheOpening.get(cache.id);
    if (working !== undefined && Date.now() - working < 30_000) {
      return this.send(session, "That latch is already being worked — hold on.");
    }
    const key = keys.keyFor(session, cache.keyItem); // its own key first, else a great ring (keys.ts)
    // AN UNKEYED PRIZE BOX opens to the hand: the door was the lock (see
    // DOOR_PRIZE_BOXES), so there is nothing here to force and nothing to
    // spend. The refill clock starts BEFORE the grant awaits below, exactly
    // like the keyed path — a racing second frame reads cacheLocked() false
    // and turns away instead of re-opening the same box.
    if (cache.keyItem === "") {
      this.cacheSpent.set(cache.id, Date.now() + cache.refillSecs * 1000);
      this.placeCache(cache);
      this.send(session, `There is no lock on ${cache.name}. You lift the lid, and it gives like a thing that has been waiting.`, "unlock");
      this.roomFeed(session.roomId, `${session.name} opens ${cache.name}.`, session.pubkey, false);
    } else if (!key) {
      // No key — then the old way: a rock against the latch (rome, 2026-07-11).
      // Any strongbox latch gives to stone — notched-key shallow or warden-key
      // deep (086 split the keys, not the latches); only the reliquary's iron
      // takes a king's key, not geology. Both stones wear on a latch, the plain
      // rock fast (two swings) and the hammerstone slow (five).
      // The rock you SWING is the rock in your hand: prefer the equipped stone
      // within each tier, so the one that shatters is the one you were wielding —
      // not some spare deeper in the pack while your weapon sails through untouched
      // (rome, 2026-07-17: "it said it crumbled but I still have it in my hand").
      // Hammerstone still beats a loose rock (the better tool answers first).
      const stone = session.items.find((c) => c.itemId === "hammerstone" && c.equipped)
        ?? session.items.find((c) => c.itemId === "hammerstone")
        ?? session.items.find((c) => c.itemId === "loose-rock" && c.equipped)
        ?? session.items.find((c) => c.itemId === "loose-rock");
      if (!stone || UNFORCED_KEYS.has(cache.keyItem)) {
        return this.send(session, `${cap(cache.name)} is locked. You'd need ${keyT?.name ?? "the right key"}${!UNFORCED_KEYS.has(cache.keyItem) ? " — or a rock, and no respect for latches" : ""}.`);
      }
      const hammer = stone.itemId === "hammerstone";
      // Claim the latch synchronously, before any await — the double-frame
      // guard above keys on this marker. A failed smash lets go of it the
      // moment the swing is done: the box stays locked and honestly retryable.
      this.cacheOpening.set(cache.id, Date.now());
      // Hammering iron is a dinner bell: everything in earshot hears it.
      this.roomSound(session.roomId, "Stone rings on iron {dir}, again and again.");
      // ...and it wakes what sleeps in the room with you (rome, 2026-11-08: two
      // hinds slept through a rock on a latch), as loud as a fight.
      await ai.wakeListeners(this, session, session.roomId, WAKE_NOISE, "comes awake at the ringing iron and turns on you!", true);
      this.creatureNoise(session.roomId);
      const bent = this.cacheBent.get(cache.id) ?? 0;
      const opened = chance(Math.min(LATCH_GIVE_MAX, (hammer ? HAMMERSTONE_SMASH_ODDS : ROCK_SMASH_ODDS) + bent * LATCH_GIVE_STEP));
      // Every latch takes its toll on the stone (rome: like the lantern, and
      // nothing mends it) — win or lose, the blow costs. Spent, it cracks
      // through and is gone.
      // A plain rock wears the same way, only faster (ROCK_LATCH_WEAR).
      let stoneSpent = false;
      stone.condition -= hammer ? STONE_WEAR : ROCK_LATCH_WEAR;
      if (stone.condition <= 0) {
        stoneSpent = true;
        session.items.splice(session.items.indexOf(stone), 1);
        await removeItemRow(this.env.DB, stone.rowId);
      } else {
        await setItemCondition(this.env.DB, stone.rowId, stone.condition);
      }
      if (!opened) {
        this.cacheBent.set(cache.id, bent + 1);
        this.send(session, hammer
          ? "You bring the hammerstone down on the latch. It RINGS — the whole floor hears it — but the latch holds."
          : `You bring the rock down on the latch. ${stoneSpent ? "The rock comes apart in your hands; the latch holds" : "A piece of the rock flies off; the latch holds"}${bent > 0 ? ", but it sits crooked now." : "."}`, "dmgin");
        if (stoneSpent && hammer) this.send(session, "And the hammerstone cracks through, dead down its middle. It falls away in halves — spent.", "dmgin");
        // The swing is over and the latch held: let go of it now, so the next
        // stone can be tried at once. Left to age out, it turned every retry
        // away for thirty seconds with a full pack of rocks.
        this.cacheOpening.delete(cache.id);
        this.sendCtx(session);
        return;
      }
      this.send(session, hammer
        ? `You bring the hammerstone down on the latch, twice, and the second blow tears it off whole. ${cap(cache.name)} swings open.`
        : stoneSpent
          ? `You bring the rock down and both give at once — the rock in pieces, the latch in half. ${cap(cache.name)} swings open.`
          : `You bring the rock down and the latch snaps in half. ${cap(cache.name)} swings open.`, "unlock");
      if (stoneSpent && hammer) this.send(session, "The hammerstone gave its last argument to that latch — it cracks through and falls away in halves.", "dmgin");
      this.roomFeed(session.roomId, `${session.name} smashes ${cache.name} open.`, session.pubkey, false);
      this.cacheBent.delete(cache.id); // a new latch where it turns up next
      this.cacheSpent.set(cache.id, Date.now() + cache.refillSecs * 1000);
      this.placeCache(cache); // looted: it will refill somewhere new in its tier (hidden here until then)
    } else {
      // Spend the key and start the refill clock. The clock starts BEFORE the
      // D1 await (the double-frame guard, 2026-08-20): a racing second frame
      // reads cacheLocked() on entry and turns away instead of re-opening the
      // same box.
      this.cacheSpent.set(cache.id, Date.now() + cache.refillSecs * 1000);
      // A GREAT RING gives up one key to the lock, and might have had only the
      // one left. The ring itself goes only when that was its last.
      const ring = key.itemId === RING_KEY;
      const lastOnRing = ring && chance(RING_LAST_KEY_ODDS);
      if (!ring || lastOnRing) {
        session.items.splice(session.items.indexOf(key), 1);
        await removeItemRow(this.env.DB, key.rowId);
      }
      this.placeCache(cache); // looted: it will refill somewhere new in its tier (hidden here until then)
      if (ring) this.send(session, lastOnRing
        ? `You try the keys on the ring one after another until one turns, and it stays in the lock. It was the last one. ${cap(cache.name)} swings open, and you let the empty ring fall.`
        : `You try the keys on the ring one after another until one turns, and it stays in the lock. ${cap(cache.name)} swings open.`, lastOnRing ? "unlock sfx-lastkey" : "unlock sfx-keyunlock");
      else this.send(session, `You work ${keyT?.name ?? "the key"} into the lock. It gives with a groan, and ${cache.name} swings open.`, "unlock");
      this.roomFeed(session.roomId, `${session.name} forces ${cache.name} open.`, session.pubkey, false);
    }
    // Now and then the box is a lie: forced open on nothing. The key's already
    // spent and the refill clock's already running, so a dud costs you the same
    // as a haul — that's the sting. The prize boxes are exempt: each one's
    // price was paid at its DOOR (a boss and the black key; a riddle; a full
    // moon; the tide), and a dud would be too bitter on top of that.
    // (Save the bell's own box, which refills for every ringing and sometimes on
    // nothing: PRIZE_EMPTY_ODDS.)
    if (DOOR_PRIZE_BOXES.has(cache.id) && chance(PRIZE_EMPTY_ODDS[cache.id] ?? 0)) {
      this.send(session, PRIZE_EMPTY_LINES[cache.id] ?? "The lid comes up on bare iron. Nothing.");
      this.sendCtx(session);
      await this.persist();
      return;
    }
    if (!DOOR_PRIZE_BOXES.has(cache.id) && chance(CACHE_EMPTY_ODDS)) {
      this.send(session, pick([
        "Inside: nothing. Picked clean long before you, or never worth the forcing. The key's spent all the same.",
        "The lid comes up on bare iron and cold air. Empty. Someone was here first, or nothing ever was.",
        "Nothing. Cobwebs, grit, and a lock you'll have to feed another key to try again.",
        "Empty — whatever it held is long gone. You forced it for the smell of old dust.",
      ]));
      this.sendCtx(session);
      await this.persist();
      return;
    }
    const won = rollBox(cache.loot, (id) => this.isKey(id)); // a key always yields something (box-roll.ts)
    for (const entry of won) {
      const item = world.itemTemplates.get(entry.itemId);
      if (!item) continue;
      // Into the pack if it fits; if you're full, it spills to the floor rather
      // than vanish — pick it up when you've made room. Coffer gear is `kept` —
      // stored and preserved, so it comes out better than corpse-stripped gear.
      const rolled = this.rollTraits(item); // one roll, used whichever way it lands (099)
      if (await this.grantItem(session, item.id, { kept: true, rolledTraits: rolled })) {
        this.send(session, `Inside: ${this.gearName(item.id)}.${this.itemStat(item)}${this.rarityTag(item)} ${this.lootSuffix(item)}`);
      } else {
        this.ground.set(session.roomId, [...(this.ground.get(session.roomId) ?? []), item.id]);
        this.stampFresh(session.roomId, item.id);
        floorstamp.lay(this, item.id, session.roomId, { c: item.slot !== "" ? rollGearCondition(item.slot, true) : undefined, r: rolled || undefined });
        this.send(session, `Inside: ${this.gearName(item.id)}.${this.itemStat(item)}${this.rarityTag(item)} — but your pack is full, so it falls at your feet.`);
      }
    }
    this.refreshRoomCtx(session.roomId);
    this.sendCtx(session);
    await this.persist();
  }

  // THE TIDE DOOR'S SILL (2026-08-28). Pry it clear while the water is out.
  // The sea buries the sill every tide; the door takes a beat between courses;
  // a pick takes two courses where bare hands take one; and the water's turn
  // is the clock you are racing. No failure state but time - the bite is the
  // tide, never the door.
  private async cmdTideDoorPry(session: Session): Promise<void> {
    const world = this.world!;
    const dir = world.exits.get(session.roomId)?.find((e) => e.key_item === TIDE_DOOR_KEY)?.dir ?? "south";
    if (events.seaLevel(this) > 0) {
      // A FLOOR, never an assignment. The tide's own hook (events, the water
      // coming over the sill) owns the burial and ADDS to it now, so setting the
      // count here would hand a wanderer a way to shave a long-neglected sill
      // back down to a fresh one by prying at high water — undoing everybody
      // else's neglect with a wasted verb. This only guarantees the water has
      // buried it at all; it can never lower what the sea has laid down.
      this.tideSilt = Math.max(this.tideSilt, TIDE_SILT_COURSES);
      return this.send(session, TIDE_PRY_WET, "dmgin");
    }
    if (this.tideSilt <= 0) {
      return this.send(session, `The sill is clear and the door stands open. The way ${dir} is dry — go ${dir}.`, "study");
    }
    const at = this.tidePryAt.get(session.pubkey);
    const now = Date.now();
    if (at !== undefined && now < at) {
      return this.send(session, TIDE_PRY_SETTLE, "dmgin");
    }
    this.tidePryAt.set(session.pubkey, now + TIDE_PRY_MS);
    // The tool you DIG with: the one in your hand first, then anything in the
    // pack — a pick is a pick whether it is swung or carried.
    const tool = session.items.find((c) => c.equipped && TIDE_DIGGING_TOOLS.has(c.itemId))
      ?? session.items.find((c) => TIDE_DIGGING_TOOLS.has(c.itemId));
    const toolT = tool ? world.itemTemplates.get(tool.itemId) : undefined;
    const courses = tool ? 2 : 1;
    this.tideSilt = Math.max(0, this.tideSilt - courses);
    const worked = tool
      ? `You lean into the sill with ${toolT?.name ?? "your pick"} and take two courses of silt out.`
      : "You work the sill with your hands and take a course of silt out.";
    const making = this.events.get("sea")?.phase === "telegraph" ? TIDE_PRY_MAKING : "";
    if (this.tideSilt <= 0) {
      this.send(session, `${worked} ${TIDE_PRY_OPEN.replace("{dir}", dir)}`, "unlock");
      this.roomFeed(session.roomId, `${session.name} works the last of the silt from the tide door, and it grinds open.`, session.pubkey, false);
      this.roomSound(session.roomId, "Iron grinds up out of the silt, {dir}.");
      this.creatureNoise(session.roomId);
    } else {
      let hint = "";
      if (!tool && !this.tideToolHint.has(session.pubkey)) {
        this.tideToolHint.add(session.pubkey);
        hint = TIDE_PRY_TOOL_HINT;
      }
      this.send(session, `${worked} ${tideSiltLine(this.tideSilt)}.${hint}${making}`, "dmgin");
    }
    this.refreshRoomCtx(session.roomId);
  }

  // ---- the bench's other trades: salvage, forge, repair (gate only) ----

  // How many unsealed copies of an item ride in the pack (tender and materials;
  // a sealed copy is title, and the bench and the keeper both leave it alone).
  public countLoose(session: Session, itemId: string): number {
    return session.items.filter((c) => c.itemId === itemId && c.serial === null).length;
  }

  // Consume n unsealed copies out of the pack (rows deleted for good).
  public async takeLoose(session: Session, itemId: string, n: number): Promise<void> {
    for (let i = 0; i < n; i++) {
      const idx = session.items.findIndex((c) => c.itemId === itemId && c.serial === null);
      if (idx === -1) return;
      const [row] = session.items.splice(idx, 1);
      await removeItemRow(this.env.DB, row.rowId);
    }
  }

  // The gate's keeping is within reach at the bench: what you carry PLUS what's
  // in the lockbox and vault. Count unsealed copies across preloaded pools (the
  // caller loads the containers once and reuses them).
  public countLooseIn(pools: CarriedItem[][], itemId: string, session: Session): number {
    // A fungible material (scrap iron, a trophy) carries no title — count every
    // copy, seal or not. A stray seal on a fungible (an old barter bug) must not
    // hide it from the forge or the vice. Non-fungibles still count unsealed.
    const fungible = isStuff(this, itemId), laid = escrowRows(session);
    let n = 0;
    for (const pool of pools) {
      for (const c of pool) if (c.itemId === itemId) n += looseCount(this, c, laid, fungible);
    }
    return n;
  }

  // Consume n copies from the pack first, then the lockbox, then the vault - the
  // deep keep spent last. Fungibles spend seal-agnostically (a sealed one's mint
  // is voided as it's used up, keeping supply honest). Pack rows leave
  // session.items; container rows are deleted. (Single-threaded DO: consistent.)
  public async takeLooseAcross(session: Session, itemId: string, n: number): Promise<void> {
    const fungible = isStuff(this, itemId);
    const laid = session.buying?.escrow.map((e) => e.row) ?? []; // on the keeper's counter: not to be spent
    const match = (c: CarriedItem) => c.itemId === itemId && !c.equipped && (fungible || c.serial === null) && !laid.includes(c.rowId);
    // Picked out first and cleared in one trip: a mend or a melt can take a good many.
    const spent: CarriedItem[] = [];
    while (spent.length < n) {
      const idx = session.items.findIndex(match);
      if (idx === -1) break;
      spent.push(...session.items.splice(idx, 1));
    }
    for (const key of ["lockbox", "vault"] as const)
      if (spent.length < n) spent.push(...await kindRows(this, session.pubkey, key, itemId, n - spent.length, laid));
    for (const c of spent) if (c.serial !== null) await voidMint(this.env.DB, c.serial);
    await removeItemRows(this.env.DB, spent.map((c) => c.rowId));
  }

  // The three keepings within reach at a gate, loaded once (pack is live in
  // memory; lockbox and vault come from D1). Shared by forge affordability and
  // consumption so what the modal shows and what the bench spends never drift.
  // The keepings come by the STACK (stacks.ts): count with countLooseIn, not length.
  public async gatePools(session: Session, only?: string[]): Promise<CarriedItem[][]> {
    return [session.items, ...await loadHeld(this, session.pubkey, ["lockbox", "vault"], { only, laid: session.buying?.escrow.map((e) => e.row) })];
  }

  // Snapshot whether the smelt/cure chips have anything to act on, counted the
  // way the verbs actually spend - ACROSS pack + lockbox + vault (smelt melts
  // scrap from any of them; cure hangs raw meat from any of them). The chip
  // builder (sendCtx) is sync and runs hot, so it can't load the containers
  // itself; this async refresh writes two booleans it reads. Called at every
  // gate seam that can change the stock (entry + after each gatehouse command),
  // and since nothing but the player's own hand touches their keeping, the cache
  // stays true between those seams.
  public async refreshGateStock(session: Session): Promise<void> {
    if (!this.outOfWorld(session)) { session.gateSmeltable = false; session.gateCureName = undefined; session.gateCookName = undefined; return; }
    // only what those three can use, not the whole keeping (this runs after every word in the gatehouse)
    const pools = await this.gatePools(session, [...SMELTS, ...Object.keys(CURE_RECIPES), ...Object.keys(COOK_RECIPES)]);
    session.gateSmeltable = SMELTS.reduce((n, id) => n + this.countLooseIn(pools, id, session), 0) >= SMELT_SCRAP_PER_IRON;
    // Name a curable raw (from ANY pool — the cure verb hangs it from pack,
    // lockbox or vault alike) so the chip can be 'cure <meat>' and actually hang
    // it on click, not bare 'cure' that only reads the racks. Undefined = nothing
    // to hang.
    const raw = pools.flat().find((c) => CURE_RECIPES[c.itemId] && c.serial === null);
    session.gateCureName = raw ? shortName(this.world!.itemTemplates.get(raw.itemId)!.name) : undefined;
    // ...and the same for the brazier, which cooks a catch instead of keeping it.
    const catch_ = pools.flat().find((c) => COOK_RECIPES[c.itemId] && c.serial === null);
    session.gateCookName = catch_ ? shortName(this.world!.itemTemplates.get(catch_.itemId)!.name) : undefined;
  }

  // Refresh the gate-stock cache, then push chips - the one call a gate flow makes
  // when it wants the smelt/cure chips to reflect what the player now holds.
  public async sendGateCtx(session: Session): Promise<void> {
    await this.refreshGateStock(session);
    this.sendCtx(session);
  }

  public benchGuard(session: Session, work: string): string | null {
    if (!this.gateServes(session)) return this.gateRefusal(session, `That's ${work} — the vice and the brazier live at the gates.`);
    if (this.inCombat(session)) return "Not while something is trying to kill you.";
    return null;
  }

  // Typed barter/forge steps you out of the world just like opening the modal -
  // untouchable at the counter/brazier - but keeps you in text. Idempotent, so
  // a run of typed sub-commands (buy, offer, forge) doesn't re-announce it.
  public enterStep(session: Session, mode: "trading" | "forging" | "bountying" | "sorting" | "gatehouse"): void {
    const atGate = this.world!.entryRooms.has(session.roomId);
    if (session.away) {
      // Already out of the world. At a gate that means STANDING IN THE GATEHOUSE
      // — and the hatch, the brazier and the bench are all fixtures of this room,
      // so stepping to one is a LATERAL move, not a second step-out. Swap the
      // stance flags, sweep any unfinished trade, announce nothing to the gate
      // outside (they heard the door shut). Mid-dungeon (crouched over the
      // lockbox) the old law holds: one stance at a time.
      if (!atGate) return;
      session.buying = mode === "trading" ? session.buying : undefined; // an unfinished trade sweeps back unless you stay at the counter
      session.trading = mode === "trading";
      session.forging = mode === "forging";
      session.bountying = mode === "bountying";
      session.sorting = mode === "sorting";
      session.stepText = true;
      return;
    }
    session.away = true;
    session.stepText = true;
    session.trading = mode === "trading";
    session.forging = mode === "forging";
    session.bountying = mode === "bountying";
    session.sorting = mode === "sorting";
    // Rest survives a typed step-out (inventory/barter/forge) — healing pauses
    // while away, resumes when you 'look' back into the world.
    session.target = null;
    // At a gate you step clean out of sight; sorting mid-dungeon (lockbox only)
    // you crouch in the open, still in reach. (trading/forging are gate-only.)
    if (atGate) {
      this.inGatehouse.add(session.pubkey); // you are INSIDE now, and a dropped socket won't undo it
      trail.wipe(this, session.pubkey); // and the way you came is gone
      // The keeper gets round to one line of the region's story this visit, and
      // one only — armed here, spent when he uses it (lore.keeperTells). Not at
      // the instant the door shuts: he finishes what he was doing first, and a
      // duck-in-and-out gets nothing, which is correct.
      session.keeperDueAt = Date.now() + randInt(KEEPER_DELAY_MIN_MS, KEEPER_DELAY_MAX_MS);
      // The door shutting starts the room's own clock fresh: whatever the
      // outside was about to say stays outside.
      session.lastAmbientAt = Date.now();
      for (const c of this.creatures.values()) {
        if (c.target === session.pubkey) c.target = null;
      }
    }
    const msg = mode === "trading"
      ? `${session.name} steps up to the keeper's hatch.`
      : mode === "forging"
        ? `${session.name} steps to the bench and stirs the brazier to life.`
        : mode === "bountying"
          ? `${session.name} steps up to the keeper's board and studies the work he has posted.`
          : mode === "gatehouse"
            ? `${session.name} pulls the gatehouse door shut behind them.`
            : atGate
            ? `${session.name} steps into the gatehouse to sort their kit.`
            : `${session.name} crouches to dig through a lockbox.`;
    this.roomFeed(session.roomId, msg, session.pubkey, false);
    this.refreshRoomCtx(session.roomId);
  }

  // Out through the door: back into the dungeon, where it can all reach you
  // again. The room by the fire hears you go.
  public async leaveGatehouse(session: Session): Promise<void> {
    // outOfWorld, not bare `away`: if the flags drifted (inGatehouse=true /
    // away=false) you must still be able to walk out — leaveStep clears BOTH.
    // But bare `away` alone still counts here too (rome, 2026-07-26): the
    // inventory CHIP crouches you over your lockbox mid-dungeon (enterBench,
    // away=true, never inGatehouse, never at a gate) — outOfWorld is false
    // there by design, so 'out' hit this guard and said "you're already out"
    // without closing anything. leaveStep already knows how to close whatever
    // frame is actually open; just let it.
    const wasOutOfWorld = this.outOfWorld(session);
    if (!wasOutOfWorld && !session.away) return this.send(session, "You're already out in the world.");
    session.resting = false; // the door wakes you — nobody sleepwalks into the dungeon
    session.pose = undefined; session.poseAt = undefined; session.poseRef = undefined; // and no posture survives the threshold
    dice.endGamesFor(this, session.pubkey); // you cannot walk out of the room and keep playing in it
    // The door-shutting line is the GATEHOUSE'S own — a lockbox crouch mid-dungeon
    // never went through any door, and leaveStep already sends the right local
    // "steps back from the bench" line for that case.
    if (wasOutOfWorld) gate.gatehouseFeed(this, `${session.name} shoulders the door open and goes back out.`, session.pubkey, "who");
    await this.leaveStep(session);
    // leaveStep clears `away`, so the HUD title must be re-sent or the top bar
    // stays reading "The Gatehouse" while the log shows the gate room. Status
    // FIRST (it carries the room name the client paints gold), then the room.
    this.sendStatus(session);
    this.send(session, this.describeRoom(session, false));
    this.sendCtx(session);
  }

  // Step a text-stance player back into the world (any command that isn't part
  // of the current stance, or a 'look'). Mirrors leaveTrade/leaveForge; the
  // close frame is a no-op with no modal open. An unfinished trade sweeps back.
  private async leaveStep(session: Session): Promise<void> {
    const wasTrading = !!session.trading;
    // Not at a counter, not at a brazier, not over a box — then you were simply
    // INSIDE, and what the gate sees is a door opening.
    const fromGatehouse = this.outOfWorld(session)
      && !session.trading && !session.forging && !session.sorting && !session.bountying;
    const frame = session.trading ? "trade" : session.forging ? "forge" : session.bountying ? "bounty" : "bench";
    session.away = false;
    this.inGatehouse.delete(session.pubkey); // out through the door — the only way out
    session.keeperDueAt = 0; // whatever he had left to say keeps until you're back
    session.trading = false;
    session.forging = false;
    session.bountying = false;
    session.sorting = false;
    session.stepText = false;
    session.buying = undefined;
    try { session.ws.send(JSON.stringify({ v: 0, t: frame, open: false })); } catch {}
    this.roomFeed(session.roomId, fromGatehouse
      ? `${session.name} comes out of the gatehouse, pulling the door to behind them.`
      : `${session.name} steps back from the ${wasTrading ? "keeper's hatch" : "bench"}.`, session.pubkey, false);
    this.refreshRoomCtx(session.roomId);
  }

  // Gear stat tag for the inventory line, e.g. " (+4 dmg)", " (+1 dmg, x2 swings)",
  // " (+2 dmg, sweeps 3)", " (2 armor, heavy)".
  // JUST THE READINGS, for the bench's sheet. itemStat mixes numbers and bare
  // trait tags into one parenthetical ("+2 dmg, bleeds 1, reach"), which is
  // right for a one-line floor glance and wrong for a sheet that lists the
  // traits properly underneath with what each of them does. Same numbers, same
  // order, no tags: the sheet would otherwise say "reach" twice and explain it
  // once. itemStat is untouched; every other caller reads exactly as before.
  public itemNumbers(t: ItemTemplate | undefined): string {
    if (!t) return "";
    const bits: string[] = [];
    if (t.dmg > 0) bits.push(`+${t.dmg} dmg`);
    if (t.speed > 1) bits.push(`x${t.speed} swings`);
    if (t.sweep > 1) bits.push(`sweeps ${t.sweep}`);
    if (t.bleed > 0) bits.push(`bleeds ${t.bleed}`);
    if (t.stun > 0) bits.push(`${Math.round(t.stun * 100)}% stun`);
    if (t.block > 0) bits.push(`${Math.round(t.block * 100)}% block`);
    if (t.armor > 0) bits.push(`${t.armor} armor`);
    if (t.weight > 0) bits.push(`${t.weight} kg`);
    // The shield's drag is a NUMBER, not a tag, so it belongs here — and it is
    // the cost half of the block figure directly above it.
    if (t.slot === "shield" && t.block > SHIELD_DRAG_FREE) {
      bits.push(`\u2212${Math.round((t.block - SHIELD_DRAG_FREE) * SHIELD_DRAG_PER_BLOCK * 100)}% to your swing`);
    }
    return bits.join(", ");
  }

  public itemStat(t: ItemTemplate | undefined): string {
    if (!t) return "";
    const bits: string[] = [];
    if (t.dmg > 0) bits.push(`+${t.dmg} dmg`);
    if (t.speed > 1) bits.push(`x${t.speed} swings`);
    if (t.sweep > 1) bits.push(`sweeps ${t.sweep}`);
    if (t.bleed > 0) bits.push(`bleeds ${t.bleed}`);
    if (t.stun > 0) bits.push(`${Math.round(t.stun * 100)}% stun`);
    if (t.block > 0) bits.push(`${Math.round(t.block * 100)}% block`);
    if (t.armor > 0) bits.push(`${t.armor} armor`);
    if (t.weight > 0) bits.push(`${t.weight} kg`); // every kilo costs footwork and wind
    // Gear traits (045): a one-word tag so the piece teaches its own trick.
    if (hasTrait(t, "reach")) bits.push("reach");
    const pierce = trait(t, "pierce");
    if (pierce) bits.push(`pierces ${pierce}`);
    if (hasTrait(t, "two-handed")) bits.push("two-handed");
    // A shield drags your swing in proportion to its guard (wallDrag): show the
    // real cost on anything past the free buckler floor, and keep "a wall" for the
    // biggest ones' identity.
    if (t.slot === "shield" && t.block > SHIELD_DRAG_FREE) {
      const drag = Math.round((t.block - SHIELD_DRAG_FREE) * SHIELD_DRAG_PER_BLOCK * 100);
      bits.push(`${hasTrait(t, "wall") ? "a wall — " : ""}−${drag}% to your swing`);
    }
    if (hasTrait(t, "padded")) bits.push("wards stun");
    if (hasTrait(t, "wardhide")) bits.push("wards wounds");
    if (hasTrait(t, "mailward")) bits.push("wards bleeds");
    if (hasTrait(t, "staunched")) bits.push("staunched");
    if (hasTrait(t, "hooded")) bits.push("hooded");
    if (hasTrait(t, "quiet")) bits.push("quiet");
    if (hasTrait(t, "slick")) bits.push("slick");
    if (hasTrait(t, "strapped")) bits.push("strapped-down");
    const spike = trait(t, "thorns");
    if (spike) bits.push(`spiked ${spike}`);
    if (hasTrait(t, "riposte")) bits.push("riposte");
    if (hasTrait(t, "mancatcher")) bits.push("mancatcher");
    if (isLantern(t.id)) bits.push("long steady light — a tame flame, nothing fears it");
    return bits.length ? ` (${bits.join(", ")})` : "";
  }

  // A PIECE YOU HOLD, ALL ITS TRAITS IN ONE PLACE (2026-12-27). What every one of its
  // make has, a legendary's own trait, and what this copy rolled: the rolled ones used
  // to be printed apart, after the wear, and read as a second list of the same thing.
  // The pack window and the typed lists both print this.
  public heldStat(c: CarriedItem): string {
    const t = this.world!.itemTemplates.get(c.itemId);
    const bits = this.itemStat(t).replace(/^ \(|\)$/g, "").split(", ").filter(Boolean);
    const more = [...(t?.traitMap ?? [])].filter(([k]) => !STAT_SAYS.has(k) && !k.startsWith("sig-")).map(([k, n]) => TRAIT_COUNTED.has(k) ? `${k} ${n}` : k);
    const sig = sigOf(t?.traits);
    if (sig) more.push(legendary.SIG_WORD[sig]!);
    for (const k of c.rolledMap?.keys() ?? []) more.push(STAT_WORD[k] ?? k);
    for (const w of more) if (!bits.includes(w)) bits.push(w);
    return bits.length ? ` (${bits.join(", ")})` : "";
  }

  // Is this a plain carryable (food, trophy, key) that can safely stack, or gear
  // that must be listed on its own (its wear and slot differ per instance)?
  // The lantern is slotless (it lights like a torch, it doesn't equip) but it
  // IS gear: it wears with every lighting and has its own well, so each lists alone.
  // The hammerstone is the same shape: its condition meters the latches left
  // in it (STONE_WEAR per smash) - and unlike the lantern, NOTHING refills it.
  public isGear(itemId: string): boolean {
    if (isLantern(itemId) || THROW_TOUGH.has(itemId)) return true;
    const t = this.world!.itemTemplates.get(itemId);
    return !!t && t.slot !== "";
  }

  // A fungible pack item - trophies, food, scrap, keys, cigarettes. Many share
  // one slot. Gear (has a slot), sealed items (own serial), journals (own pages),
  // and maps (own reading) are each their own slot and never stack.
  // The pickup tag must not promise what the gate refuses (cmdClaim turns
  // trophies away - no title on fungibles), so a stackable's tag talks trade.
  // The rarity bracket on a loot line, and ONLY where the word means what the
  // player will read into it (rome, 2026-08-21, on an eyrie talon announcing
  // itself as epic). Every template carries a rarity, but it does two different
  // jobs: on gear it grades the PIECE, and on a fungible it is the value ladder
  // the keeper pays against (talon epic/10, summit scale legendary/40, goat horn
  // common/5). Printing it on a trophy borrows gear's word for a thing you
  // cannot wear, and hands over the keeper's own price ladder on the floor of a
  // dungeon - the gate is where a thing's worth is supposed to be learned.
  //
  // The keeper's counter keeps its brackets (gate.ts): that IS the institution,
  // and everything on it is gear.
  private rarityTag(item: ItemTemplate): string {
    return this.isGear(item.id) ? ` [${item.rarity}]` : "";
  }

  private lootSuffix(item: ItemTemplate): string {
    if (!this.stackable(item.id, null)) return "(unclaimed — the gate can seal it)";
    return item.edible ? "(unclaimed — good, fresh food)" : "(no title to seal — the keeper trades in these, or the lockbox keeps them)";
  }

  public stackable(itemId: string, serial: number | null, journalId?: string): boolean {
    if (serial !== null || journalId) return false;
    if (itemId === "invite-letter" || MAP_ITEMS.has(itemId) || itemId === JOURNAL_ITEM) return false;
    return !this.isGear(itemId);
  }

  // A TROPHY is a thing cut off a body: some creature's loot_item, and not food.
  // Not a key, not a map, not a ration, not scrap, not a tin of cigarettes -
  // those are tools and tender. The world's own drop table defines the set, so
  // it stays true as the bestiary changes.
  private trophyIds: Set<string> | null = null;
  // Everything the threshold needs, in one object. Facts only - the door's own
  // wording lives in public.ts with the rest of the client copy, except the arc
  // phrase, which is world prose and belongs with world prose (detail.ts).
  public async worldSnapshot(): Promise<{
    awake: number;
    boards: { legend: { name: string; score: number }[]; trophies: { name: string; score: number }[] };
    fell: { name: string; ago: number } | null;
    arc: string | null;
    ledger: { name: string; cause: string; ago: number } | null;
    sky: { night: boolean; moon: string | null };
    king: { name: string; standing: boolean } | null;
    alive: number;
  }> {
    const opts = this.lbOpts();
    const [legend, trophies] = await Promise.all([
      loadLeaderboard(this.env.DB, "legend", DOOR_BOARD_TOP, opts).catch(() => []),
      loadLeaderboard(this.env.DB, "trophies", DOOR_BOARD_TOP, opts).catch(() => []),
    ]);
    // The npub never leaves: the door needs a name and a number, and nothing
    // about the boards should hand a scraper a key-to-name directory.
    const strip = (rows: { name: string; score: number }[]) => rows.map((e) => ({ name: e.name, score: e.score }));
    // Whichever arc is actually running. Only arcs with a door line are named —
    // a bell tolling under the keep means nothing to somebody who has never
    // been inside, and the door is written for people who have not.
    let arc: string | null = null;
    for (const [id, st] of this.events) {
      if (st.phase !== "active") continue;
      const line = DOOR_ARC_LINES[id];
      if (line) { arc = line; break; }
    }
    return {
      awake: this.sessions.size,
      boards: { legend: strip(legend), trophies: strip(trophies) },
      fell: this.lastBossFall ? { name: this.lastBossFall.name, ago: Date.now() - this.lastBossFall.at } : null,
      arc,
      // THE DOOR CONTROLLER'S LEDGER AND SKY (rome, 2026-11-15): the last wanderer to
      // die (only one seen in the arena feed, which already told the world) and what
      // is over the grounds now, which anyone stepping inside sees at once.
      ledger: this.lastDeath ? { name: this.lastDeath.name, cause: this.lastDeath.cause, ago: Date.now() - this.lastDeath.at } : null,
      sky: { night: isNight(), moon: fullMoonTonight() },
      king: this.doorKing(),
      // every creature alive in the world right now, for the door controller (rome, 2026-11-15)
      alive: [...this.creatures.values()].filter((c) => c.hp > 0).length,
    };
  }

  // The last boss to go down, for the door. In memory on purpose: it is worth a
  // line while the world is warm, and a cold DO simply has nothing to say about
  // it rather than carrying a stale one - "the woodward fell" is only news if it
  // is news.
  public lastBossFall: { name: string; at: number } | null = null;
  public lastDeath: { name: string; cause: string; at: number } | null = null; // the door controller's ledger (worldSnapshot)
  // ONE KING, DRAWN AT RANDOM, for the door controller (rome, 2026-11-15): any boss
  // with a place in the world, and whether it stands right now.
  private doorKing(): { name: string; standing: boolean } | null {
    const world = this.world;
    if (!world) return null;
    const ids = [...new Set(world.mobSpawns.map((s) => s.template_id))].filter((id) => world.mobTemplates.get(id)?.is_boss);
    if (!ids.length) return null;
    const id = ids[randInt(0, ids.length - 1)]!;
    return { name: world.mobTemplates.get(id)!.name, standing: [...this.creatures.values()].some((c) => c.templateId === id && c.hp > 0) };
  }

  // What the boards need to compute a score in SQL: the two weights, and the
  // set of item ids that count as trophies. One place, so the in-game board,
  // `publish score` and the door outside all reckon the same way.
  public lbOpts(): { bossPts: number; pvpPts: number; accountPts: number; chartPts: number; trophyIds: string[] } {
    const ids: string[] = [];
    if (this.world) for (const id of this.world.itemTemplates.keys()) if (this.isTrophy(id)) ids.push(id);
    return { bossPts: LB_BOSS_PTS, pvpPts: LB_PVP_PTS, accountPts: LB_ACCOUNT_PTS, chartPts: LB_CHART_PTS, trophyIds: ids };
  }

  public isTrophy(itemId: string): boolean {
    if (!this.trophyIds) {
      this.trophyIds = new Set<string>();
      for (const m of this.world!.mobTemplates.values()) {
        const t = m.loot_item ? this.world!.itemTemplates.get(m.loot_item) : undefined;
        if (t && !t.edible && !this.isGear(t.id) && !FORGE_STOCK.has(t.id)) this.trophyIds.add(t.id);
      }
    }
    return this.trophyIds.has(itemId) && !this.isKey(itemId);
  }

  // A KEY opens something: any cache's key_item, plus the still-cold heart (the
  // deep door's perishable key). The world's own locks define the set.
  private keyIds: Set<string> | null = null;
  public isKey(itemId: string): boolean {
    if (!this.keyIds) {
      this.keyIds = new Set<string>([DEEP_HEART, RING_KEY]);
      for (const c of this.world!.caches) {
        if (c.keyItem) this.keyIds.add(c.keyItem);
      }
    }
    return this.keyIds.has(itemId);
  }

  // How many slots a set of carried items fills, by STORE - each store charges
  // differently and the `store` arg says which. Common to all: what you WEAR
  // rides on your body, so equipped gear costs no slot (arming up never eats your
  // carrying room, stripping down never strands you). Then:
  //   pack   - non-food stacks one slot per KIND; FOOD is free (a count cap of
  //            its own governs it, PACK_FOOD_CAP); TROPHIES are free; loose gear one each.
  //   lockbox- non-food stacks one slot per KIND; FOOD is one slot EACH (no
  //            fungible stacking), so the small box holds at most its cap in
  //            rations; loose gear one each.
  //   vault  - the bank is deep: it charges NOTHING for fungibles (trophies,
  //            food, scrap, keys, cigs, any kind, any depth). Its 50 slots are
  //            for SEALED GEAR alone (rome, 2026-07-13 / food rule 2026-07-14).
  public slotsUsed(items: CarriedItem[], store: "pack" | "lockbox" | "vault" = "pack"): number {
    const kinds = new Set<string>();
    const foodByKind = new Map<string, number>(); // lockbox rations: counted per kind to stack 8-deep
    let loose = 0;
    for (const c of items) {
      if (c.equipped) continue; // worn/wielded — on the body, not in the pack
      if (this.world!.itemTemplates.get(c.itemId)?.edible) {
        // Food's slot cost is the store's business: FREE in the pack (a COUNT cap
        // governs it there) and FREE in the vault. In the lockbox rations now
        // STACK by kind (rome, 2026-07-20): a kind rides one slot up to
        // FOOD_LOCKBOX_STACK deep, then spills to a second slot — so several
        // stacks of food can share the box, not one slot per ration.
        if (store === "lockbox") foodByKind.set(c.itemId, (foodByKind.get(c.itemId) ?? 0) + many(c));
        continue;
      }
      // TROPHIES RIDE FREE IN THE PACK (rome, 2026-11-14): what you cut off a kill is
      // carried for barter, not packed, and it took a slot a kind. (They do weigh, at
      // half, since 2026-12-04: packWeight.)
      if (store === "pack" && this.isTrophy(c.itemId)) continue;
      if (this.stackable(c.itemId, c.serial, c.journalId)) {
        if (store !== "vault") kinds.add(c.itemId); // one slot per KIND; free in the deep keep
      } else loose++; // loose gear, maps, journals — and sealed gear in the vault
    }
    let foodSlots = 0;
    for (const n of foodByKind.values()) foodSlots += Math.ceil(n / FOOD_LOCKBOX_STACK); // 8 to a stack, then a new slot
    return loose + kinds.size + foodSlots;
  }

  // Room for one more of itemId in a given store (default the pack)? A stacking
  // kind you already hold always fits - it joins the pile; otherwise you need a
  // free slot under the cap. Where stacks are free (the vault), any fungible
  // always fits.
  public hasRoom(items: CarriedItem[], itemId: string, cap: number, store: "pack" | "lockbox" | "vault" = "pack"): boolean {
    if (this.world!.itemTemplates.get(itemId)?.edible) {
      // Food takes no slot in the pack or the vault, so there's always room for
      // it there (the pack's own COUNT cap is enforced in packRoom). In the
      // lockbox a ration joins its kind's open stack if that stack isn't full
      // (FOOD_LOCKBOX_STACK deep); only a fresh stack needs a free slot.
      if (store === "pack" || store === "vault") return true;
      const have = items.reduce((n, c) => n + (!c.equipped && c.itemId === itemId ? many(c) : 0), 0);
      if (have % FOOD_LOCKBOX_STACK !== 0) return true; // room in the current stack
      return this.slotsUsed(items, store) < cap;
    }
    if (store === "pack" && this.isTrophy(itemId)) return true; // a trophy takes no slot in the pack
    if (this.stackable(itemId, null)) {
      if (store === "vault") return true;
      if (items.some((c) => c.itemId === itemId && this.stackable(c.itemId, c.serial, c.journalId))) return true;
    }
    return this.slotsUsed(items, store) < cap;
  }

  // WOULD THIS CHANGE OF GEAR OVERFILL THE PACK (B28)? A piece taken off goes into
  // the pack, and pockets taken off shrink it: the change is tried in memory and
  // undone, and true means the pack would ride over its cap.
  public gearSwapOverfills(session: Session, on: CarriedItem | undefined, off: CarriedItem | undefined): boolean {
    // Only a change that leaves it fuller than it was: someone already over can
    // still swap like for like (a blade mid-fight).
    const excess = () => this.slotsUsed(session.items, "pack") - this.packCap(session);
    const before = excess();
    const was = [on?.equipped, off?.equipped];
    if (on) on.equipped = true;
    if (off) off.equipped = false;
    const after = excess();
    if (on) on.equipped = was[0]!;
    if (off) off.equipped = was[1]!;
    return after > 0 && after > before;
  }

  public packRoom(session: Session, itemId: string): boolean {
    // Food is capped in the pack by COUNT, on top of the slot cap: it free-stacks
    // (a kind is one slot however deep), so without this a run could carry endless
    // rations = bottomless healing. The ceiling makes healing a supply decision.
    if (this.foodCapped(session, itemId)) return false;
    // Torches share food's problem: one slot however deep, plus a regrowing floor
    // spawn feeding it. Same cure — a hard count ceiling on spare torches.
    if (this.torchCapped(session, itemId)) return false;
    // Dressings share food's problem: one slot however deep. Same count ceiling,
    // so a stack of bandages can't make bleeds a non-issue.
    if (this.dressingCapped(session, itemId)) return false;
    return this.hasRoom(session.items, itemId, this.packCap(session), "pack");
  }

  // How many rations ride in the pack right now (all edibles; food is never worn).
  public packFood(session: Session): number {
    let n = 0;
    for (const c of session.items) if (this.world!.itemTemplates.get(c.itemId)?.edible) n++;
    return n;
  }

  // Would taking one more of itemId break the food ceiling? (Only edibles count;
  // everything else answers false and rides the ordinary slot rules.)
  public foodCapped(session: Session, itemId: string): boolean {
    return !!this.world!.itemTemplates.get(itemId)?.edible && this.packFood(session) >= PACK_FOOD_CAP;
  }

  // The one line every food-entry point speaks when the ceiling stops it.
  public foodFullNote(): string {
    return `You're carrying all the food you can (${PACK_FOOD_CAP}). Eat something, or bank the rest at a gate.`;
  }

  // How many spare torches ride in the pack right now (a lit torch is spent out
  // of the pack the moment it catches, so only unlit reserves count).
  public packTorches(session: Session): number {
    let n = 0;
    for (const c of session.items) if (c.itemId === TORCH_ITEM) n++;
    return n;
  }

  // Would taking one more torch break the light ceiling? (Only torches count;
  // everything else answers false and rides the ordinary slot rules.)
  public torchCapped(session: Session, itemId: string): boolean {
    return itemId === TORCH_ITEM && this.packTorches(session) >= PACK_TORCH_CAP;
  }

  // The one line every torch-entry point speaks when the ceiling stops it.
  public torchFullNote(): string {
    return `You're carrying all the torches you can (${PACK_TORCH_CAP}). Light one, or bank the rest at a gate.`;
  }

  // How many dressings ride in the pack right now - anything that binds a wound
  // (staunch > 0) that ISN'T also food. A dressing that doubles as a ration
  // (grave-moss) rides the FOOD cap instead, so it's excluded here - one thing,
  // one ceiling.
  public packDressings(session: Session): number {
    let n = 0;
    for (const c of session.items) {
      const t = this.world!.itemTemplates.get(c.itemId);
      if (t && (t.staunch ?? 0) > 0 && !t.edible) n++;
    }
    return n;
  }

  // Would taking one more of itemId break the dressing ceiling? (Only non-food
  // dressings count; everything else answers false and rides the ordinary rules.)
  public dressingCapped(session: Session, itemId: string): boolean {
    const t = this.world!.itemTemplates.get(itemId);
    return !!t && (t.staunch ?? 0) > 0 && !t.edible && this.packDressings(session) >= PACK_DRESSING_CAP;
  }

  // The one line every dressing-entry point speaks when the ceiling stops it.
  public dressingFullNote(): string {
    return `You're carrying all the dressings you can (${PACK_DRESSING_CAP}). Bind a wound, or bank the rest at a gate.`;
  }

  // Mint one item into the pack, if there's room. Returns the row, or null when
  // the pack is full (the caller decides: refuse, or spill to the ground). The
  // single doorway for loot onto the body - cap enforcement lives here.
  public async grantItem(session: Session, itemId: string, opts?: { condition?: number; kept?: boolean; journalId?: string; rolledTraits?: string; fuel?: number; rowId?: string; acquiredAt?: number }): Promise<CarriedItem | null> {
    const carried = this.reserveItem(session, itemId, opts);
    if (!carried) return null;
    // Whole in the one write, its paper and its fat with it (2026-12-24): written after,
    // a break between the two left a note with no work on it.
    await insertLoot(this.env.DB, carried.rowId, session.pubkey, itemId, null, carried.condition, carried.acquiredAt!, carried.rolledTraits ?? "", carried.journalId ?? "", carried.fuel ?? 0);
    return carried;
  }

  // The pack half of grantItem: the row is named and carried, and nothing is
  // written. A death's settlement writes its rows in one batch (settle.ts).
  public reserveItem(session: Session, itemId: string, opts?: { condition?: number; kept?: boolean; journalId?: string; rolledTraits?: string; fuel?: number; rowId?: string; acquiredAt?: number }): CarriedItem | null {
    if (!this.packRoom(session, itemId)) return null;
    const rowId = opts?.rowId ?? uuid(); // a caller that must not pay twice names the row (jobs.ts)
    // Gear arrives already used — pristine is rare. `kept` gear (a sealed coffer's)
    // is better preserved than what's stripped off the dead. Non-gear rolls 100.
    const slot = this.world!.itemTemplates.get(itemId)?.slot ?? "";
    const condition = opts?.condition ?? rollGearCondition(slot, opts?.kept ?? false);
    // The lottery trait comes from the caller (a fresh mint rolls; a pickup off
    // the floor hands its stored roll back). grantItem never rolls on its own —
    // that keeps quest/gift grants and keeper stock plain unless told otherwise.
    const rolledTraits = opts?.rolledTraits ?? "";
    const carried: CarriedItem = { rowId, itemId, serial: null, equipped: false, condition, journalId: opts?.journalId, acquiredAt: opts?.acquiredAt ?? Math.floor(Date.now() / 1000), rolledTraits: rolledTraits || undefined, rolledMap: rolledOf(rolledTraits) };
    // A lantern that comes from a box, a body or the keeper has a lump of fat in
    // its well - enough to find out what it is for.
    if (isLantern(itemId)) carried.fuel = opts?.fuel ?? lumpMs(itemId);
    session.items.push(carried);
    return carried;
  }












  // Claws and teeth open a wound the mail can't turn: armor-ignoring bleed that
  // ticks until it clots (BLEED_TICKS) or you bind it. A fresh cut resets the
  // clock and takes the worse dmg. Mirrors the mob-side wound, pointed at you.
  public openWound(victim: Session, tmpl: MobTemplate, creature?: Creature): void {
    // PLAGUE-BEARER carries filth in its mouth, and this is the whole of what
    // that means: the bite always opens, and it opens even on a thing whose
    // teeth are not otherwise worth a wound. Both halves are needed — a rat's
    // bleed is small or nothing, so skipping the odds roll alone would have
    // been a trait that did nothing on the very animal it was written for, and
    // floored at 1 it is a real wound off a creature nobody respects. That is
    // the point of putting it on vermin: the cheapest body in the world becomes
    // the one you have to stop and dress for.
    const plague = !!creature?.traits?.includes("plague-bearer");
    if (!plague && !(tmpl.bleed > 0)) return; // undefined/NaN (unmigrated column) or 0: no wound — never leak NaN
    if (plague) tmpl = { ...tmpl, bleed: Math.max(tmpl.bleed || 0, 1) };
    // Bleed is a per-hit CHANCE, not a certainty (BLEED_ODDS, tiered by threat):
    // roll it first, and on a miss it's just an ordinary bite — no message, since
    // most hits don't open a wound. A bleeder with no entry falls back to every
    // hit, so a future one is never silently declawed.
    const bleedOdds = BLEED_ODDS.get(tmpl.id);
    if (bleedOdds !== undefined && !chance(bleedOdds)) return;
    // Guarded is the skill answer to claws: behind your guard, a cut that
    // would open you only finds flesh half the time (GUARDED_WOUND_ODDS).
    // Told as what the hit just did, not a new blow, and in what it hit with (rome, 2026-11-07: a raven "dragged claws").
    const by = BEAKS.has(tmpl.id) ? "beak" : BITERS.has(tmpl.id) ? "teeth" : "blow";
    if (victim.stance === "guarded" && !chance(GUARDED_WOUND_ODDS)) {
      this.send(victim, `Your guard turns the worst of the ${by} — no wound opens.`, "block");
      return;
    }
    // The wound wards are the gear answer, and they roll separately — hide (or
    // mail) under a guard stacks (0.5 × 0.5): the full turtle bleeds a quarter
    // as often. Mail turns edges too: that's what the rings are FOR.
    if (this.wearsTrait(victim, "wardhide") && !chance(this.ward(victim, "wardhide", WARDHIDE_WOUND_ODDS))) {
      this.send(victim, `Your thick hide turns the ${by} — no wound opens.`, "block");
      return;
    }
    if (this.wearsTrait(victim, "mailward") && !chance(this.ward(victim, "mailward", WARDHIDE_WOUND_ODDS))) {
      this.send(victim, `The ${by} skates across your rings — no wound opens.`, "block");
      return;
    }
    const fresh = !victim.bleedTicks;
    victim.bleedTicks = this.bleedTicksFor(victim);
    victim.bleedDmg = Math.max(victim.bleedDmg ?? 0, tmpl.bleed);
    if (fresh) {
      this.send(victim, `${cap(tmpl.name)} tears you open — the wound won't stop on its own. (bind it, or bleed)`, "dmgin");
      this.actorFeed(victim, victim.roomId, this.feedProc(FEED_BLEED, tmpl.name, victim.name), "bleed");
    }
  }

  // Leg-goers can hamstring you on a hit: a per-hit chance (HOBBLE_ODDS, tiered
  // by threat) that leaves you limping - you can still flee, but only after
  // dragging clear (see cmdGo), and rest mends it. One affliction instance,
  // sibling of openWound; the HUD's "hobbled" tag reads it. No-op once hobbled.
  private maybeHobble(victim: Session, tmpl: MobTemplate): void {
    if (victim.hobbled) return;
    const odds = HOBBLE_ODDS.get(tmpl.id);
    if (odds === undefined || !chance(odds)) return;
    // The ward covers the whole wound family (rome, 2026-07-10): hide thick
    // enough to turn a bleed turns the leg-rake too. Its own roll, same odds
    // as the bleed ward, so the two afflictions read as one defense.
    if (this.wearsTrait(victim, "wardhide") && !chance(this.ward(victim, "wardhide", WARDHIDE_WOUND_ODDS))) {
      this.send(victim, `${cap(tmpl.name)} rakes for your leg — the thick hide takes it, and your stride holds.`, "block");
      return;
    }
    // Worn MASS plants you: a leg-rake can't sweep out from under a load. Poise
    // as its own save (light builds lean on WARDHIDE above instead).
    if (chance(this.poiseOf(victim))) {
      this.send(victim, `${cap(tmpl.name)} rakes for your leg — but you're too planted under the weight to be swept, and your stride holds.`, "block");
      return;
    }
    victim.hobbled = true;
    victim.limpingSince = undefined; // a fresh wound — the drag-clear clock starts on your next flee
    this.send(victim, `${cap(tmpl.name)} rakes your leg out from under you — it won't carry you clean now. (rest to mend it)`, "dmgin");
    this.sendStatus(victim); // light the 'hobbled' HUD pill the instant the leg goes — same fix as stun/rest
    this.actorFeed(victim, victim.roomId, this.feedProc(FEED_HOBBLE, tmpl.name, victim.name), "hobble");
  }

  // THE TOLL CLERK BRANDS YOU. The road remembers your face for MARK_MS: while
  // the mark holds, creatureNoise heeds you twice as hard (MARK_HEED_MULT on
  // the per-ear heed-roll) and a hungry ear may come straight to look
  // (MARK_CALL_ODDS, the same curious-draw a noise pulls). Renewed on each
  // landed blow, so the longer you fight the institution, the more the country
  // knows you. Scrubbed by resting at a gate (the threshold is the one place
  // the road forgets).
  public markBrand(victim: Session, tmpl: MobTemplate): void {
    const now = Date.now();
    const fresh = !(victim.markedUntil && victim.markedUntil > now);
    victim.markedUntil = now + MARK_MS;
    if (!fresh) return; // already branded — a renewal is silent, like a fresh wound
    this.send(victim, `${cap(tmpl.name)} strikes you — and where its hand touched, you feel the weight of being looked at. The road knows your face now. (it fades, but the gate will scrub it)`, "dmgin");
    this.sendStatus(victim);
  }

  // THE SWEEPER'S SECOND ARC. A mallet swinging for the stone at the end of a
  // bridge does not stop at the first body it finds: a landed primary blow also
  // drags through every OTHER wanderer standing in the room, at half weight and
  // with no afflictions beyond the raw hit (no new stun/bleed/hobble/mark -
  // the arc is a side-effect, not a fresh attack). Rolled per extra body so a
  // crowded bridge is where you bleed. A body already at 0 hp is skipped; the
  // arc can never be the killing blow: it leaves at least 1.
  public async sweepArc(roomId: string, attacker: Creature, tmpl: MobTemplate, exceptPubkey?: string): Promise<void> {
    if (!SWEEPERS.has(tmpl.id)) return;
    for (const other of this.sessions.values()) {
      if (other.hp <= 0 || other.roomId !== roomId || !this.reachable(other)) continue;
      if (other.pubkey === exceptPubkey) continue; // the primary already took the full blow — the arc is the BACK half, for everyone else
      // THE ARC OBEYS THE PRESS. One swing reaching several bodies is still
      // blows landing on people, and the dogpile budget is what stops a crowd
      // being an execution (canLandBlow — the same gate the ordinary round and
      // every opening blow go through). Without this the mason lands its
      // primary AND an uncapped hit on everyone else, every round, which is the
      // exact hole creatureFirstStrike was closed against this morning. Held
      // back, the arc simply misses that body this beat.
      if (!this.canLandBlow(other.pubkey)) continue;
      const arc = exhaustion.creatureDamage(attacker, Math.max(1, Math.round(randInt(tmpl.dmg_min, tmpl.dmg_max) / 2)));
      const arcWorn = Math.max(1, Math.round(arc * ARMOR_K / (this.equippedArmor(other) + ARMOR_K)));
      const arcDef = Math.max(1, Math.round(arcWorn * STANCE[other.stance].def));
      // the arc is never the killing blow: it stops at 1, as its note says (B43)
      other.hp = Math.max(1, other.hp - arcDef);
      this.send(other, `${cap(tmpl.name)} swings on through — the arc of the blow catches you for ${arcDef}. [${hpLabel(other.hp, other.maxHp)}]`, "dmgin");
      this.sendStatus(other);
    }
  }

  // The vitals lottery - the Tarkov headshot. A rare, RANDOM killing hit that
  // ignores hp and gear: on any landed hit it may find the throat/heart. Armor
  // over the vitals only buys the odds DOWN toward `base` (never to zero) - naked
  // doubles it, VITALS_ARMOR_FULL armor reaches the floor. Deliberately random:
  // the randomness is the equalizer that lets a fresh player kill a geared one.
  // Shared by PvE (VITALS_PVE) and, when PvP is built, PvP (VITALS_PVP).
  public vitalsLottery(armor: number, base: number): boolean {
    const mult = 2 - Math.min(1, Math.max(0, armor) / VITALS_ARMOR_FULL); // 2× naked → 1× fully covered
    return chance(base * mult);
  }

  // THE PLAYER SIDE OF THE LOTTERY, asked once for every way a player lands a
  // blow (rome, 2026-08-17). This used to be written out inline in the combat
  // round and NOWHERE else, so two of the three attacks in the game could not
  // find a throat: the ambush opener and the thrown weapon rolled nothing.
  // Both read backwards - falling on a sleeping animal is the one moment you
  // would expect to cut a throat, and a point through the heart is what a
  // thrown spear IS - and neither was a decision: the opener's comment rules
  // out the CRIT ("the surprise is the crit") and never mentions vitals at all.
  //
  // The exclusions below are the real ones. The bosses, the bears and the
  // cave lion keep their own odds and weapon (BIG_VITALS); any boss not in it
  // is the designed wall. The three-hound falls only to a point driven
  // through its throat, and rarely. A HOLLOW thing has no throat to open and
  // no heart to pierce, so only a blunt weapon that shatters the skull ends it
  // outright - except the wights, whose dry flesh is still a BODY (GRAVE_FLESH).
  //
  // `weapon` is whatever did the hitting: the equipped weapon in melee, and the
  // THROWN item on a throw - which is the honest read, and gives the rule teeth
  // in both directions. A hurled rock is blunt and can shatter a skeleton's
  // skull; a hurled knife is not and cannot.
  public playerVitals(creature: Creature, tmpl: MobTemplate, weapon: { tmpl: ItemTemplate } | null | undefined): boolean {
    if (creature.hp <= 0) return false;
    // The big ones (BIG_VITALS): their own odds, and only the right kind of weapon.
    const big = BIG_VITALS[creature.templateId];
    if (big) {
      const t = weapon?.tmpl;
      const kind = !t ? "" : hasTrait(t, "piercing") ? "point" : t.stun > 0 ? "blunt" : "edge";
      return kind === big.by && chance(1 / big.oneIn);
    }
    if (tmpl.is_boss) return false;
    if (creature.templateId === "three-hound") return hasTrait(weapon?.tmpl, "piercing") && chance(VITALS_HOUND);
    if (HOLLOW.has(creature.templateId) && !GRAVE_FLESH.has(creature.templateId)) {
      return (weapon?.tmpl.stun ?? 0) > 0 && this.vitalsLottery(ai.mobArmor(tmpl, creature), VITALS_PVE);
    }
    return this.vitalsLottery(ai.mobArmor(tmpl, creature), VITALS_PVE);
  }




  public dropInstance(roomId: string, itemId: string, journalId?: string, inviteCode?: string): void {
    const here = this.groundInstances.get(roomId) ?? [];
    here.push({ itemId, journalId, inviteCode });
    this.groundInstances.set(roomId, here);
  }

  // Mark a floor item freshly fallen (player-relevant drops only - seeded
  // world stock is fair game for the scavengers from the start).
  public stampFresh(roomId: string, itemId: string): void {
    this.groundFreshAt.set(`${itemId}@${roomId}`, Date.now());
  }

  // Speak this wanderer's standing to the Gamestr leaderboards (kind 30762, signed
  // by the DUNGEON's key so it shows as VERIFIED). ONLY on the player's say-so -
  // `publish score`, the same opt-in law as the sheet ("the world doesn't snitch";
  // nothing about a wanderer reaches a public directory unless they ask). Two
  // boards: `trophies` = the barter value of every trophy they hold (pack + the
  // gate's lockbox + vault), `legend` = lifetime combat prestige. Addressable -
  // one current score per (player, board) - so a re-publish just overwrites.
  public async publishScores(session: Session): Promise<void> {
    if (!isGameKeyConfigured(this.env) || !this.world) return;
    const trophyValue = (items: CarriedItem[]): number =>
      items.reduce((sum, c) => sum + (this.isTrophy(c.itemId) ? many(c) * (this.world!.itemTemplates.get(c.itemId)?.barter ?? 0) : 0), 0);
    const [lockbox, vault] = await loadHeld(this, session.pubkey, ["lockbox", "vault"]);
    const trophies = Math.round(trophyValue(session.items) + trophyValue(lockbox) + trophyValue(vault));
    const legend = session.bossKills * LB_BOSS_PTS + session.pvpKills * LB_PVP_PTS + session.kills + (session.accounts ?? 0) * LB_ACCOUNT_PTS + (session.charted ?? 0) * LB_CHART_PTS;
    if (trophies <= 0 && legend <= 0) {
      return this.send(session, "You've nothing to put on the boards yet — no trophies, no kills to your name. Go earn a place.");
    }
    // Snapshot to D1 first — this is the opt-in the in-game `leaderboard` reads;
    // the Gamestr broadcast below is the same numbers, sent beyond the walls.
    await recordLeaderboard(this.env.DB, session.pubkey, legend, trophies);
    const emit = (board: string, score: number, content: string): void => {
      const ev = signScoreEvent(this.env, { player: session.pubkey, board, score, content, genres: LB_GENRES });
      this.state.waitUntil(publishScore(this.env, ev));
    };
    emit("trophies", trophies, `${session.name} — ${trophies} in trophies, all told.`);
    emit("legend", legend, `${session.name}: ${session.bossKills} bosses down, ${session.pvpKills} felled in blood, ${session.kills} slain in all${session.accounts ? `, ${session.accounts} creature${session.accounts === 1 ? "" : "s"} known cold` : ""}${session.charted ? ", the whole land walked and charted" : ""}.`);
    this.send(session, `The dungeon speaks your standing to the boards: ${trophies} in trophies, a legend of ${legend}. (the leaderboard hears you)`);
  }



  // Maps + the journal live in lore.ts; the region read stays here (chest
  // tiers and ambience lean on it too).
  // A gate reads as a gate wherever it stands - the waystation sits out in the
  // open ground, but you bank there, so its band is "gate" and the map draws it
  // gold. Under that, a room's OWN declared region wins (mig 126); rooms that
  // declare nothing - the original 110 - fall back to the derivation this
  // function was born as.
  public regionOf(roomId: string): Region {
    if (this.world!.entryRooms.has(roomId)) return "gate";
    const own = this.world!.rooms.get(roomId)?.region;
    if (own) return own as Region;
    return DEEP_ROOMS.has(roomId) ? "deep" : "upper";
  }

  // Truly out of the world - untouchable, unseen, beyond reach - only at a gate
  // with a modal open. A wanderer sorting a lockbox mid-dungeon has a modal open
  // (`away`, so the bench actions work) but is still crouched in the room, in
  // reach of everything standing there. `away` means "a modal is up"; THIS means
  // "safe." Keep the two apart. (Same gate condition as `sheltered` healing.)
  public outOfWorld(s: Session): boolean {
    // inGatehouse is the DURABLE "behind the door" truth — persisted, and the one
    // the reconnect trusts. `away` can drift FALSE under it: a seamless reweave
    // rebuilds the session away=false, and if the restore misses you end up
    // inGatehouse=true / away=false — which leaked the whole dungeon's roomSound
    // into the gatehouse and made 'in'/'out' lose track of you (rome, 2026-07-19,
    // twice). Trust inGatehouse FIRST so that drift can never un-insulate you;
    // `away && at-a-gate` still covers the pack-crouch at a gate (never inGatehouse).
    return this.inGatehouse.has(s.pubkey) || (s.away && this.gateServes(s));
  }

  // DOES THIS GATE SERVE YOU (2026-12-05 audit)? A gate boarded for works was shut
  // to `in` and nothing else: the typed vault, the pack window's vault and seal,
  // the typed salvage and repair all read "at a gate" off the room alone, and the
  // pack crouch at a boarded gate counted as behind the door. One answer for all
  // of them: at a gate whose door is open, or already inside when the boards went
  // up (they keep the house until they step out). Outside a boarded door the pack
  // still opens, as anywhere in the world, and is no shelter.
  public gateServes(s: Session): boolean {
    if (!this.world!.entryRooms.has(s.roomId)) return false;
    return this.inGatehouse.has(s.pubkey) || !works.shutForWorks(this, s.roomId);
  }
  /** Why a gate does not serve you: the boards, or not being at one. */
  public gateRefusal(s: Session, absent: string): string {
    return this.world!.entryRooms.has(s.roomId) ? works.worksRefusal() : absent;
  }

  // BEHIND A BARRED DOOR (mig 172). Not the same as outOfWorld - you are still
  // in the room, you can still be shouted at, and the chip row is the den's, not
  // the gatehouse's. What it means is that nothing out on the ground can put a
  // hand on you: creatures do not see you, steel cannot find you, and you are not
  // listed among the people standing there. An UNBARRED door gives none of this,
  // which is the whole of the den's founding rule.
  public shelteredInDen(pubkey: string): boolean {
    return den.shelteredInDen(this, pubkey);
  }

  /**
   * ...AND THE DOOR WORKS BOTH WAYS. The rule above was written entirely from
   * the outside in - nothing on the ground can put a hand on you - and never
   * said the obvious other half, so it was not enforced: from behind a barred
   * door you could still swing at, throw at and pick up things out in the
   * street, while the street could not answer. A free shot through a wall.
   *
   * Found alongside the deer (rome, 2026-08-10): the same missing law let the
   * ground's business into his house and his hands out of it.
   *
   * SIGHT IS NOT REACH. Looking and studying still work - a house has windows
   * (den.windowLine), and watching something out of one is the whole charm of
   * it. What you cannot do is touch.
   */
  public behindTheDoor(session: Session): string | null {
    if (!this.shelteredInDen(session.pubkey)) return null;
    return "Not from in here — the bar is across your door, and your arms are the wrong side of it. ('out' puts you back on the ground.)";
  }

  // Can the world reach this wanderer at all, right now?
  public reachable(s: Session): boolean {
    return !this.outOfWorld(s) && !this.shelteredInDen(s.pubkey);
  }

  // The dogpile cap, shared across every blow-landing path in a tick: swings in
  // the fight AND creatures that storm in and get the jump. Returns true and
  // claims a slot if this player still has room to be hit this tick; false when
  // they're already fully pressed (the attacker keeps its target and waits).
  public canLandBlow(pubkey: string): boolean {
    const n = this.blowsThisTick.get(pubkey) ?? 0;
    if (n >= this.dogpileCap(this.sessions.get(pubkey))) return false;
    this.blowsThisTick.set(pubkey, n + 1);
    return true;
  }

  // HOW MANY ALREADY HAVE THEIR TEETH IN YOU. The blow budget above counts
  // BLOWS IN A TICK, which is not the same question as HOW MANY ARE ON YOU -
  // and the difference is a hole you can be killed through (rome, 2026-08-11).
  // The budget is cleared every tick (2s) while a combat round is 4s, so on the
  // in-between tick it is empty; three things can be locked on you, none of
  // them having swung yet this tick, and a fourth walks in and opens with a
  // free ambush blow at AMBUSH_MULT weight. Then a fifth. Every arrival buys
  // its own opening hit no matter how thick the press already is.
  //
  // So the press is counted by BODIES as well: a creature arriving on a player
  // who already has DOGPILE_CAP things engaged marks them and takes its place,
  // and swings when a slot opens - the same queue the regular round uses.
  public engagedOn(pubkey: string, roomId: string, except?: string): number {
    let n = 0;
    for (const c of this.creatures.values()) {
      if (c.roomId !== roomId || c.id === except) continue;
      if (c.target === pubkey) n++;
    }
    return n;
  }

  // Nothing is ever published unless the player asks (NIP.md: certificates,
  // not broadcasts). The dungeon signs; the wanderer decides who sees.
  private async cmdPublish(session: Session, arg: string): Promise<void> {
    const a = arg.trim().toLowerCase();
    // 'publish kind 1' (aka 'note'/'post'): a readable brag under the WANDERER'S
    // OWN key — kind 1, permanent, the one published thing that lands in a normal
    // Nostr timeline in front of their followers. Their client signs and posts it
    // to their OWN relays (like speech), so it needs neither the dungeon's key nor
    // the dungeon's relays — it runs before both guards. It carries an `a`-tag to
    // the dungeon-signed 31573 so a reader can verify the numbers against the
    // dungeon's signature. Deliberately its own act: publishing your sheet does
    // NOT post to your feed (rome, 2026-07-15) — this, and only this, does.
    // 'publish profile' (aka 'kind 0'): the name the wanderer chose, put on Nostr
    // as their own profile, signed in their own browser with their own key (2026-12-03).
    // Only ever asked for; the page itself refuses any key the game did not make, so a
    // real Nostr profile is never written over.
    if (a === "profile" || a === "kind 0" || a === "kind0") {
      if (!session.named) return this.send(session, "Choose your name first: name <yourname>.");
      try { session.ws.send(JSON.stringify({ v: 0, t: "ppub", name: session.name })); } catch {}
      return;
    }
    if (a === "kind 1" || a === "kind1" || a === "note" || a === "post") {
      // The published brag IS the in-game ledger, verbatim (verbs.ledgerLines),
      // minus the "days under this name" clause — then just #nomad. When the
      // card lands, the picture already carries the numbers, so the note keeps
      // ONLY the name line (rome, 2026-08-07): printing the tally twice under
      // its own portrait read like a bug. `text` stays the full ledger for the
      // case the picture never happens; `alt` puts the numbers back on the
      // image itself, for readers and clients that don't render pictures.
      const led = verbs.ledgerLines(session, false);
      const text = led.join("\n") + "\n\n#nomad";
      const short = led[0] + "\n\n#nomad";
      const alt = led.slice(1).map((l) => l.trim()).join(" · ");
      const dpk = gamePubkey(this.env);
      const atag = dpk ? `31573:${dpk}:${session.pubkey}` : "";
      // THE CARD'S NUMBERS, STRUCTURED (2026-08-07). The brag draws itself onto
      // an image client-side, and a card wants FIELDS to lay out — not a block
      // of prose to unpick with regexes. The text above is unchanged and still
      // carries the post on its own if the image never happens.
      const days = Math.max(0, Math.floor((Date.now() / 1000 - session.born) / 86_400));
      const card = {
        name: session.name,
        kills: session.kills,
        bosses: session.bossKills,
        pvp: session.pvpKills,
        deaths: session.deaths,
        days,
      };
      try { session.ws.send(JSON.stringify({ v: 0, t: "npost", text, short, alt, atag, card })); } catch {}
      return this.send(session, `You speak your own name beyond the walls — ${session.name}, in your own hand, to your own feed. ('publish sheet' backs it with the dungeon's signature.)`);
    }
    if (!isGameKeyConfigured(this.env)) {
      return this.send(session, "The dungeon has not yet found its voice. (no signing key configured)");
    }
    if (relayList(this.env).length === 0) {
      return this.send(session, "The dungeon's voice does not reach beyond these walls yet. (no relays configured)");
    }
    if (!arg) {
      return this.send(session, "Publish what? 'publish sheet' speaks who you are, 'publish score' posts your standing to the leaderboards, 'publish kind 1' posts your wanderer to your own feed, 'publish profile' puts your name on Nostr, 'publish <sealed item>' proclaims what you own.");
    }
    const world = this.world!;
    if (a === "score" || a === "scores" || a === "leaderboard" || a === "rank") {
      return this.publishScores(session);
    }
    if (arg === "sheet" || arg === "me" || arg === "self") {
      const ev = signSheetEvent(this.env, {
        pubkey: session.pubkey,
        name: session.name,
        hp: session.hp,
        maxHp: session.maxHp,
        zone: world.zone,
        born: session.born,
        kills: session.kills,
        deaths: session.deaths,
        bossKills: session.bossKills,
        pvpKills: session.pvpKills,
      });
      this.state.waitUntil(publishEvent(this.env, ev));
      return this.send(
        session,
        `The dungeon speaks your name beyond the walls: ${session.name}, as you stand. (event ${ev.id.slice(0, 16)}…)`,
      );
    }
    const carried = this.findCarried(session, arg);
    if (!carried) return this.send(session, "You carry nothing like that.");
    if (carried.serial === null) {
      return this.send(session, "The dungeon only proclaims what it has sealed. Claim it at the gate first.");
    }
    const tmpl = world.itemTemplates.get(carried.itemId)!;
    const ev = signLootEvent(this.env, {
      pubkey: session.pubkey,
      lootId: carried.rowId,
      itemId: carried.itemId,
      name: tmpl.name,
      rarity: tmpl.rarity,
      zone: world.zone,
      serial: carried.serial,
    });
    this.state.waitUntil(publishEvent(this.env, ev));
    this.send(
      session,
      `The dungeon proclaims your claim on ${tmpl.name}, mint #${carried.serial}. (event ${ev.id.slice(0, 16)}…)`,
    );
  }

  // ---- the tick (only while someone is watching) ----

  // The alarm is the world's heartbeat - and it was UNARMORED: any throw
  // anywhere in the tick (a rare world-state bug, or a transient D1/storage
  // error, which prod throws now and then no matter how correct the code is)
  // became an uncaught exception, and an uncaught exception ABORTS the DO -
  // dropping every connected socket at once. That was rome's "the connection
  // frays at the most random of times": one bad tick taking the whole room's
  // wire down, self-healing seconds later, nothing visible anywhere. Now the
  // tick is wrapped: a throw is logged with its stack (wrangler tail / CF
  // observability will name the next one), the players stay connected, and the
  // next beat is always scheduled.
  async alarm(): Promise<void> {
    return this.eventQueue.run(() => this.handleAlarm());
  }

  private async handleAlarm(): Promise<void> {
    // Consume the deadline here, inside the queue. A command ahead of a
    // delivered alarm must never move an overdue tick into the future.
    this.alarmArmedAt = 0;
    this.clearIdleTimer();
    this.dayWalks ??= { version: this.exitsVersion, rooms: 0, byDepth: new Map() };
    try {
      await this.tick();
    } catch (e) {
      this.dayWalks = null;
      console.error("tick threw", (e as Error)?.stack ?? String(e));
    } finally {
      // The tick's own tail persists + reschedules; this is the backstop for
      // the tick that never reached its tail. ensureAlarm is idempotent.
      if (!this.alarmArmedAt) {
        try { await this.ensureAlarm(); } catch {}
      }
    }
  }

  private async tick(): Promise<void> {
    // THE BEAT TIMES ITSELF (2026-08-15). A freeze that shows up only in
    // production, only sometimes, and never in CPU is not a thing reasoning
    // from the outside has been able to name: the object sat 22-36 seconds on
    // a beat while spending 3-75ms of processor, which says "waiting" and not
    // waiting on WHAT. Three theories died against that gap. So the beat
    // carries a stopwatch and, when it runs long, prints where the time went.
    // A Date.now() per phase on a beat that already does far more, and it
    // prints NOTHING on a healthy world — only past TICK_SLOW_LOG_MS.
    const t0 = Date.now();
    const marks: string[] = [];
    let lastMark = t0;
    const mark = (name: string) => {
      const at = Date.now();
      marks.push(name + "=" + (at - lastMark));
      lastMark = at;
    };
    // A cold start with a pending alarm rebuilds the world first.
    if (this.catchingUp) { try { await this.catchingUp; } catch {} } // never tick a world half way through its night (runCatchUp)
    if (!this.worldReady) { await this.init("door"); mark("init"); } // never tick a half-woken world
    // The alarm can wake a hibernated DO whose sessions are gone but whose
    // sockets live on — rebuild them so the tick sees the connected players
    // (and doesn't mistake a full world for an empty one).
    await this.hydrateSessions();
    mark("hydrate");
    // A cold start under parked sockets used to stamp the gap since the save as
    // done and skip it (B47): the far world and floor rust stood still across it.
    if (this.owesCatchUp) { await this.catchUpIfOwed(false); mark("catchup"); }
    await settle.finishOwed(this); // anything a death or a theft still owes (settle.ts)
    const world = this.world!;
    const now = Date.now();

    // Blows land on the combat heartbeat, not every tick — so a fight reads at
    // a human pace. Off-beat ticks still run everything else (regen, movement,
    // aggro drift, atmosphere); only the exchange of swings waits for the beat.
    const combatRound = now - this.lastCombatRound >= COMBAT_ROUND_MS;
    if (combatRound) this.lastCombatRound = now;
    for (const s of this.sessions.values()) this.syncExhaustion(s, now);
    const playersAtStart = [...this.sessions.values()];
    const fightingBodies = new Map(playersAtStart.map(s => [s.pubkey, {
      fighting: this.inCombat(s), deaths: s.deaths, weight: this.wornWeight(s),
    }]));
    this.updateCreatureEffort(now, playersAtStart);
    // Fresh dogpile budget each tick: no player takes more than DOGPILE_CAP blows
    // in one tick, whether from swings in the fight or creatures storming the room.
    this.blowsThisTick.clear();
    this.openedThisTick.clear();
    this.noteCreaturesChanged(); // reconcile on the first room read of the beat

    // Players swing first — the living get initiative. You FOCUS one foe and
    // turn to the next the moment it falls (or the moment something new is on
    // you) — never idle, but a swarm trades several-for-one against you: they
    // all hit back, you answer one at a time. Gear bends the rule: fast steel
    // swings more than once a round, and sweeping steel drags through a crowd.
    if (combatRound) for (const session of this.sessions.values()) {
      // A wanderer behind a BARRED door swings at nothing (2026-08-20): the bar
      // is the whole of the den's security, and it works both ways — nothing
      // reaches in, and nothing reaches out (the same law behindTheDoor
      // enforces for typed attacks). Any fight ends at the threshold.
      if (this.shelteredInDen(session.pubkey)) {
        if (session.target) session.target = null;
        if (session.pvpTarget) session.pvpTarget = null;
        continue;
      }
      const foes: Creature[] = [];
      for (const c of this.creaturesInRoom(session.roomId)) {
        if (c.id === session.target || c.target === session.pubkey) foes.push(c);
      }
      if (foes.length === 0) {
        if (session.target) session.target = null;
        // The daze wears off outside the fight too — fled or left standing
        // alone, the flag must not stick to the HUD until a refresh.
        if (session.stunned && !session.pvpTarget) { session.stunned = false; this.sendStatus(session); }
        // a heavy-opener that never resolved (fled, or the foe fell to
        // something else) must not eat a swing in the next fight — but a PvP
        // exchange is still a fight: tickPvp owns the flag there (2026-08-20).
        if (!session.pvpTarget) session.openedHeavy = false;
        continue;
      }
      // THE GAP CLOSING IS AN EVENT. Announced the beat it happens rather than
      // left for you to find by walking into it — the whole value of the pack
      // taking the doors is that you can watch it happen and decide early.
      const heldNow = ai.heldExits(this, session).size;
      if (heldNow > (session.wolvesHeld ?? 0)) {
        this.send(session, heldNow === 1
          ? "One of the wolves breaks off, trots wide, and plants itself in a gap. It has stopped trying to bite you."
          : `Another one peels away and takes a second way out. ${heldNow} of the doors are theirs now.`, "dmgin");
      }
      session.wolvesHeld = heldNow;

      // Rung senseless last beat: your swing is gone. It clears now — one hit,
      // one lost round, same as when you stun a mob.
      if (session.stunned) {
        session.stunned = false;
        this.send(session, "Your head still rings — the moment to swing slips past you.", "stun");
        this.sendStatus(session); // clear the pill as the lost swing is paid, not a beat later
        continue;
      }
      if (goodleave.busy(this, session)) continue; // both hands on the cord (goodleave.ts)
      // A heavy blunt opener was your whole beat: the head is slow to rise, so the
      // foe answers before you come round again (edged/pierce never set this).
      if (session.openedHeavy) {
        session.openedHeavy = false;
        this.send(session, "You put it all into that opening blow; the heavy head is slow to rise again.", "dmgout");
        continue;
      }
      // NOTHING SWUNG REACHES SOMETHING THAT IS NOT ON THE GROUND (mig 237) —
      // EXCEPT A REACH WEAPON, which still finds it: a polearm's length, not a
      // swing's arc. The summit's animal goes up in its last third and the fight
      // stops being a fight for three beats; the out is the THROW, which still
      // reaches it (cmdThrow), and it is the one place in this game where
      // carrying something to throw is not a luxury.
      const airborneFoes = foes.filter((c) => ai.airborne(c, now));
      const hasReach = hasTrait(this.equippedItem(session, "weapon")?.tmpl, "reach");
      if (airborneFoes.length && foes.every((c) => ai.airborne(c, now)) && !hasReach) {
        if (!session.toldAirborne) {
          session.toldAirborne = true;
          this.send(session, "It is somewhere above you and you are swinging at air. Throw something, or get out.", "dmgin");
        }
        continue;
      }
      session.toldAirborne = false;
      const atkMult = this.stanceAtk(session) * this.wallDrag(session);
      const alive = (c: Creature) => this.creatures.has(c.id);
      let primary = foes.find((c) => c.id === session.target && alive(c)) ?? foes.find(alive);
      const speed = Math.max(1, this.equippedItem(session, "weapon")?.tmpl.speed ?? 1);
      let prickedBy: MobTemplate | null = null; // spines that finished you (PRICKLY)

      for (let swing = 0; swing < speed && primary && session.hp > 0; swing++) {
        // Re-fetch each swing: a fumble can fling the blade mid-round, and a
        // blade can wear through mid-arc. The rest of the round is bare-handed.
        const weapon = this.equippedItem(session, "weapon");
        // cleaving (099-weapon): one more foe caught per landed swing, on top
        // of the template's own sweep.
        const sweepN = Math.max(1, (weapon?.tmpl.sweep ?? 1) + (weapon && this.itemRolled(weapon, "cleaving") ? 1 : 0));
        const targets = [primary, ...foes.filter((c) => c !== primary && alive(c)).slice(0, sweepN - 1)];

        // Wounds are felt: below a third of your blood, your hands shake
        // (more fumbles) and your blows soften.
        const hurt = session.hp < session.maxHp * WOUNDED_FRACTION;
        const shaky = hurt && !this.wearsTrait(session, SIG.steadyHands); // SIGNATURE: the marrow crown
        if (!this.itemRolled(weapon, SIG.sureGrip) && chance(FUMBLE_CHANCE + (shaky ? WOUNDED_FUMBLE_BONUS : 0))) { // SIGNATURE: the long tooth
          // The whole arc goes wide either way — but the blade only flies from
          // your grip when your blood's low, your hands are shaking, AND the luck
          // runs against you (WOUNDED_DROP_ODDS). Hale you just whiff; hurt you
          // usually just whiff too, and only rarely actually lose the sword. You
          // never drop it at full strength, and not on most shaky swings either.
          const dropsIt = shaky && weapon && chance(WOUNDED_DROP_ODDS);
          await this.playerFumble(session, dropsIt ? weapon : null);
        } else if (session.stance === "reckless" && !this.itemRolled(weapon, SIG.sureSwing) && chance(RECKLESS_MISS)) { // SIGNATURE: the long crossing
          // The reckless tax: a wild swing carries you wide. Keep your grip
          // (never a drop), but you've left yourself open — playerFumble(null)
          // whiffs and staggers you.
          await this.playerFumble(session, null);
        } else {
          for (const creature of targets) {
            if (session.hp <= 0) break;
            if (!alive(creature)) continue;
            const tmpl = world.mobTemplates.get(creature.templateId)!;
            // A bear still to give its warning is not in your fight yet (styles.ts).
            if (styles.bluffPending(this, creature, tmpl, session.pubkey, now)) continue;
            if (!creature.target) creature.target = session.pubkey;
            ai.addGrudge(this, creature, session.pubkey);
            // Its own way of fighting (styles.ts): a striker too quick for slow
            // steel, a bird overhead, a lurker gone back into the dark.
            const how = styles.playerSwing(this, session, creature, tmpl, weapon, now);
            if (how.miss) { this.send(session, how.miss, "dodge"); continue; }
            // Only the first cut has your shoulder behind it — follow-up swings
            // from fast steel carry the blade's edge alone (no body roll), so
            // speed multiplies the blade, never your whole arm. Slow heavy
            // steel lands fewer, bigger blows; both are real choices.
            const body = swing === 0 ? randInt(PLAYER_DMG_MIN, PLAYER_DMG_MAX) : 0;
            const honed = weapon && this.itemRolled(weapon, "honed") ? 1 : 0;
            // The stagger-punish window (STAGGER_WINDOW_MS, set above on the
            // creature's own overreach): one landed hit only, consumed the
            // instant it's read here, whichever bonus below fits this
            // weapon's class. isEdge/isPierce/isCleave read the WEAPON'S
            // base class, same tests WEAPON_CLASS_TRAIT uses for the roll.
            const staggered = creature.staggerUntil !== undefined && now < creature.staggerUntil;
            if (staggered) creature.staggerUntil = undefined;
            const isEdge = !!weapon && weapon.tmpl.bleed > 0;
            const isPierce = !!weapon && (trait(weapon.tmpl, "pierce") ?? 0) > 0;
            const isCleave = !!weapon && weapon.tmpl.sweep > 1;
            const staggerDmg = staggered && isCleave ? STAGGER_CLEAVE_DMG_BONUS : 0;
            let dmg = Math.round((body + (weapon ? this.effDmg(weapon) + honed + staggerDmg : 0)) * atkMult);
            if (hurt) { dmg = Math.round(dmg * WOUNDED_DMG_MULT); this.tellWounded(session); }
            let flourish = ".";
            const crit = chance(this.itemRolled(weapon, SIG.killingPoint) ? SIG_CRIT_CHANCE : CRIT_CHANCE); // SIGNATURE: houndsbane
            if (crit) {
              dmg *= 2;
              flourish = pick(CRIT_FLOURISH);
            }
            // Their hide or plate turns what it can; a blow always bites. A pick's
            // point slips plate, a blunt weapon caves it — both ignore that armor,
            // each with its own tell (pierce takes precedence if a weapon had both).
            // needling/weighted (099-weapon): +1 armor-ignore each, on top of
            // the template's own pierce value / the flat blunt constant.
            const pierceVal = weapon ? (trait(weapon.tmpl, "pierce") ?? 0) + (this.itemRolled(weapon, "needling") ? 1 : 0) + (staggered && isPierce ? STAGGER_ARMOR_BONUS : 0) : 0;
            const bluntVal = weapon && weapon.tmpl.stun > 0 ? BLUNT_ARMOR_IGNORE + (this.itemRolled(weapon, "weighted") ? 1 : 0) : 0;
            // edge has no PERMANENT armor-ignore at all (bleed is its usual
            // answer to armor, never the direct hit) — this is the one
            // moment it gets one, same size as blunt's own baseline.
            const edgeVal = staggered && isEdge ? STAGGER_ARMOR_BONUS : 0;
            const mobArm = ai.mobArmor(tmpl, creature);
            const pierced = pierceVal > 0 && mobArm > 0; // the point beat armor
            const crushed = bluntVal > 0 && pierceVal === 0 && mobArm > 0; // the weight beat armor
            const opened = edgeVal > 0 && pierceVal === 0 && bluntVal === 0 && mobArm > 0; // the stagger bonus, edge's one-off
            dmg = Math.max(1, dmg - Math.max(0, mobArm - Math.max(pierceVal, bluntVal, edgeVal)));
            dmg = Math.max(1, Math.round(dmg * how.mult)); // a spent charger, bone against an edge, a guard, a pinned arm
            dmg = exhaustion.playerDamage(dmg, session.exhaustion);
            creature.hp -= dmg;
            tollmen.hurt(this, creature, tmpl, dmg); // a bad blow makes a hookman let go
            wildPlaces.hurt(this, creature, dmg, { s: session, weapon: weapon?.tmpl }); // ...and a long hare drop what it took (forest.ts)
            this.noteFx(session.pubkey, "struck", creature);   // it takes the recoil
            this.markHurt(creature, tmpl, session.pubkey);
            // A landed blow on a crow is a stone in the pond: the murder rises.
            this.rouseCrows(session, creature);
            // THE SPINES (rome, 2026-10-21): hitting a hedgehog hurts the one who
            // hits it - more with a bare fist. Flat, no armor, and it can kill.
            const thorns = wildPlaces.pricks(creature, weapon?.tmpl); // not from the end of a pole, nor once they are burnt (forest.ts)
            const prick = thorns || PRICKLY[tmpl.id];
            if (prick) {
              this.pricked(session, prick + (weapon || thorns ? 0 : 1), thorns ? wildPlaces.thornLines(weapon?.tmpl) : PRICK_LINES);
              if (session.hp <= 0) prickedBy = tmpl;
            }
            // The vitals lottery, PLAYER side (playerVitals holds the rules, and
            // the opener and the throw ask it too). Drops to 0 so the kill runs
            // the normal death path with a weapon-aware killing line.
            const pvitals = this.playerVitals(creature, tmpl, weapon);
            if (pvitals) creature.hp = 0;
            if (creature.hp > 0) {
              // The telling reports what fired THIS beat: a crit shout trumps,
              // else the point through the plate, else a fresh wound that won't
              // clot — or, on a bloodless HOLLOW thing, the edge finding nothing
              // to open (sometimes, so it teaches without nagging). A landed stun
              // keeps its own line below, for the thud.
              const hollow = HOLLOW.has(tmpl.id);
              // keen (099-weapon): +1 effective bleed on an already-edged blade —
              // the lottery only ever rolls it there (WEAPON_CLASS_TRAIT), but the
              // bare-chance branch below stays live for a hand-authored exception.
              const keen = weapon ? this.itemRolled(weapon, "keen") : false;
              // Bleed is a per-hit CHANCE now (playerBleedOdds), derived from the
              // weapon's own dmg/bleed ratio — was unconditional before this tune.
              const effBleed = weapon
                ? weapon.tmpl.bleed > 0
                  ? chance(playerBleedOdds(weapon.tmpl.dmg, weapon.tmpl.bleed)) ? weapon.tmpl.bleed + (keen ? 1 : 0) : 0
                : keen && chance(KEEN_BARE_BLEED_ODDS) ? 1 : 0
                : 0;
              // WICKED (2026-08-20): a crit on a wicked edge opens the wound
              // wide — no roll between the luck and the blood. Folds into the
              // same wound below, so it never stacks past the blade's own bleed.
              const wickedWound = !!(weapon && crit && this.itemRolled(weapon, "wicked") && !hollow)
                ? (weapon!.tmpl.bleed > 0 ? weapon!.tmpl.bleed : 1)
                : 0;
              const wound = Math.max(effBleed, wickedWound);
              const freshBleed = !!(weapon && wound > 0 && !hollow && !creature.bleedTicks);
              const bleedDry = !!(weapon && effBleed > 0 && hollow);
              // The wights (GRAVE_FLESH) split the voices: a point still slips
              // between ribs (a corpse has them), but a blunt blow cracks dry —
              // and their bleed immunity speaks through BONE_DRY_TELL like bone.
              const tail = flourish !== "." ? flourish
                : pierced ? ` — ${pick(notBone.tell(tmpl.id, "point") ?? (hollow && !GRAVE_FLESH.has(tmpl.id) ? PIERCE_TELL : PIERCE_TELL_FLESH))}.`
                : crushed ? ` — ${pick(notBone.tell(tmpl.id, "blunt") ?? (hollow ? BLUNT_TELL_BONE : BLUNT_TELL))}.`
                : opened ? ` — ${pick(notBone.tell(tmpl.id, "edge") ?? STAGGER_EDGE_TELL)}.`
                : freshBleed ? ` — ${pick(BLEED_TELL)}.`
                : bleedDry && chance(0.3) ? ` — ${pick(notBone.tell(tmpl.id, "edge") ?? BONE_DRY_TELL)}.`
                : ".";
              this.send(session, `${this.playerHit(weapon, tmpl.name)} for ${dmg}${tail} (${this.condition(creature)})`, flourish === "." ? "dmgout" : "dmgout big");
              // A blunt blow can ring it senseless — it loses its next swing.
              // The boss never reels, and a thing already reeling can't be
              // stun-chained deeper (one hit, one lost beat). Still off-balance
              // from its own overreach (staggered) makes that harder to shake.
              // SET-FAST takes the blunt answer away. A maul is the standing
              // reply to armoured bone — it ignores the plate and it rattles
              // what is inside it — and this one is seated too solidly in its
              // own frame to rattle. It still takes the damage; it just never
              // loses the beat.
              if (weapon && weapon.tmpl.stun > 0 && !tmpl.is_boss && !creature.traits?.includes("set-fast") && !creature.stunned && chance(weapon.tmpl.stun + (staggered ? STAGGER_STUN_BONUS : 0))) {
                creature.stunned = true;
                this.send(session, `${cap(tmpl.name)} reels, stunned.`, "stun");
                this.actorFeed(session, session.roomId, this.feedProc(FEED_STUN, session.name, tmpl.name), "stun");
              }
              // A fast, cutting edge opens a wound that keeps weeping — damage
              // over time that no armor turns. Fresh hits keep it open. But the
              // HOLLOW don't bleed (dry bone, old iron): the DoT finds no blood.
              // `wound`, not effBleed: a wicked crit opens its wound even when
              // the ordinary bleed roll missed (2026-12-02, as the duel does).
              if (weapon && wound > 0 && !hollow && !BLOODLESS.has(tmpl.id)) {
                creature.bleedTicks = this.itemRolled(weapon, SIG.longBleed) ? SIG_HARVEST_BLEED_TICKS : BLEED_TICKS; // SIGNATURE: the harvest
                creature.bleedDmg = Math.max(creature.bleedDmg ?? 0, wound);
                if (freshBleed) this.actorFeed(session, session.roomId, this.feedProc(FEED_BLEED, session.name, tmpl.name), "bleed");
              }
              // TRIPPING (2026-08-20): a chain or lash takes the legs — the
              // snare rides windedUntil, the chase's own latch, so the thing
              // cannot flee for TRIP_HOLD_MS whatever roll it wins.
              if (weapon && (trait(weapon.tmpl, "tripping") ?? 0) > 0 && !creature.windedUntil && (this.itemRolled(weapon, SIG.legTaker) || chance(TRIP_ODDS))) { // SIGNATURE: the lash flail
                creature.windedUntil = Date.now() + TRIP_HOLD_MS;
                this.send(session, `${cap(tmpl.name)} is caught around the legs — it thrashes, but it is not running anywhere.`, "stun");
              }
              this.combatNoise(session.roomId);
              if (tmpl.is_boss) ai.bossPhase(this, creature, tmpl, session);
            } else {
              await this.onCreatureDeath(session, creature, tmpl,
                pvitals ? `${this.playerVitalsVerb(weapon, tmpl)}` : undefined, pvitals);
            }
            // Every landed strike grinds the blade (a sweep grinds it per
            // foe) — and bone or old iron grinds it far faster than flesh.
            if (weapon) {
              await this.wear(session, weapon.carried, weapon.tmpl, strikeWear(weapon.tmpl.stun, tmpl.id));
              if (!this.equippedItem(session, "weapon")) break; // wore through mid-arc
            }
          }
        }
        // Auto-advance: the moment your foe falls, you turn on the next.
        if (!alive(primary)) primary = foes.find(alive);
        session.target = primary ? primary.id : null;
      }
      if (prickedBy) { await this.onPlayerDeath(session, prickedBy); continue; }
      if (session.target && !this.creatures.has(session.target)) {
        const left = foes.find(alive);
        session.target = left ? left.id : null;
      }
    }

    mark("swings");

    // Wanderers with steel out against each other exchange blows on the same
    // round clock (pvp.ts) — after they've answered the beasts, before the
    // beasts answer them.
    if (combatRound) await pvp.tickPvp(this);

    // A seized player works free over time (and is freed the moment the thing
    // holding them is gone) — runs before the creatures swing, so the grip is a
    // tense beat, never a lock.
    if (combatRound) for (const s of this.sessions.values()) {
      if (!s.seizedBy) continue;
      const grip = this.creatures.get(s.seizedBy);
      // The ferryman's grip rides the ROPE, not the room: he hauls you toward
      // the mid-channel and holds you on the line across the rooms between —
      // the grip only dies when he does, or you wrench free.
      const onRope = !!grip && grip.templateId === "the-drowned-ferryman";
      if (!grip || (!onRope && grip.roomId !== s.roomId)) { s.seizedBy = undefined; s.draggedRooms = 0; continue; }
      // SLICK hide slips a grip easier, too (the eel was never held).
      // WEAK-GRIPPED is undertow's mirror: that one multiplies the odds it takes
      // hold, this one multiplies the odds you tear out of it. Wired at BOTH
      // break sites — this one and the typed break in verbs — because a grip you
      // could shrug off only when you thought to type at it would be a property
      // of the interface rather than of the animal.
      const breakOdds = SEIZE_BREAK_ODDS * (grip.traits?.includes("weak-gripped") ? MOB_WEAKGRIP_MULT : 1) * tollmen.gripMult(grip) * wildPlaces.gripMult(this, s, grip, false)
        + (this.wearsTrait(s, "slick") ? SLICK_BREAK_BONUS : 0);
      if (chance(breakOdds)) {
        s.seizedBy = undefined;
        s.draggedRooms = 0;
        this.send(s, `You tear loose of ${tollmen.isTollman(grip.templateId) ? "the hook" : wildPlaces.gripWord(grip.templateId) ?? "its grip"}.`);
        this.refreshRoomCtx(s.roomId); // the picture has it holding you, and it is not
        continue;
      }
      // THE FERRYMAN TAKES YOU ACROSS. He holds the grip — and this beat he
      // wins it — so he hauls you one room down the rope toward the mid-channel
      // (his home), up to FERRY_DRAG_MAX rooms per grip. Relocation, not
      // damage: the fight moves, and the deep channel is where he is strongest.
      // He himself never leaves the mid-channel — he is the rope, not a thing
      // that walks — so the grip persists across rooms (you are both ON the
      // rope) and the boss keeps his post. Never strands: he only ever moves
      // you ALONG the rope toward home, so the way back is the way you came.
      if (grip.templateId === "the-drowned-ferryman"
          && (s.draggedRooms ?? 0) < FERRY_DRAG_MAX && chance(FERRY_DRAG_ODDS)) {
        const home = grip.home ?? FERRY_DRAG_ROOM;
        const exits = (this.world!.exits.get(s.roomId) ?? [])
          .filter((e) => !e.key_item || this.openDoors.has(`${s.roomId}:${e.dir}`));
        // Only ALONG the rope toward home, and never onto a gate — the drag is
        // a fair fight, not a way to strand you at a threshold.
        const closer = exits.filter((e) =>
          !this.world!.entryRooms.has(e.to_room)
          && this.roomDist(e.to_room, home) < this.roomDist(s.roomId, home),
        );
        if (closer.length) {
          const dest = closer[randInt(0, closer.length - 1)].to_room;
          const gtmpl = this.world!.mobTemplates.get(grip.templateId)!;
          s.draggedRooms = (s.draggedRooms ?? 0) + 1;
          this.roomFeed(s.roomId, `${cap(gtmpl.name)} hauls on the rope — ${s.name} is dragged out of the room.`, s.pubkey, false);
          this.send(s, `${cap(gtmpl.name)} hauls on the rope with both white hands — you are dragged ${(s.draggedRooms ?? 0) >= FERRY_DRAG_MAX ? "one more room" : "closer to the deep channel"}. (break free, or it keeps taking you across)`, "seize");
          this.sendStatus(s);
          s.roomId = dest;
          this.actorFeed(s, s.roomId, `${s.name} arrives, dragged.`, "who", false);
          // A DRAGGED MAN STILL HAS EYES. enterDescribe is the arrival print AND
          // the only thing that writes session.visited — skip it and you are
          // hauled into the dark with no room name, no exits and no idea where
          // the fight now is, and the room never counts as walked (so it can
          // never go on the wall chart or a surveyor's copy, though you were
          // physically in it). Being moved against your will is not the same as
          // being blindfolded.
          this.sendStatus(s);
          this.send(s, this.enterDescribe(s));
          this.combatNoise(s.roomId);
          // The grip stays with him (the rope connects you); he does not.
          this.refreshRoomCtx(s.roomId);
          this.refreshRoomCtx(grip.roomId);
        }
      }
    }

    mark("seize");

    // Creatures act: flee if badly hurt, otherwise fight back. Only so many can
    // reach one player in a tick (DOGPILE_CAP) — the rest press at the edges and
    // wait their turn, so a crowd is deadly but never an instant, unwinnable
    // grind. The blow budget is `canLandBlow` (shared with entry strikes this
    // tick); `heldBack` remembers whose victims felt the crush, for a line after.
    // THE BUBBLE: one live-set per tick. A creature outside it (and outside the
    // always-live few) skips the whole beat — no behavior, no writes — and lives
    // on the slow clock instead. The boss and the loosed Gaunt never freeze:
    // their dramas are map-scale, and they must keep unfolding unwatched.
    const liveRooms = this.liveRooms();
    // ...WITH ONE THING THAT IS NEITHER FROZEN NOR HERE. A creature off the map
    // (aloft — ai.drakePassage) skips the ordinary round entirely: it is not in
    // the room it names, so it must not sleep in it, hunt in it, perform a habit
    // line into it, or be bled by a wound in it. Its whole beat is the passage,
    // which the spine runs separately. This gate gets it because BOTH per-
    // creature loops read it, which is the only reason it belongs here rather
    // than at seven call sites.
    const live = (c: Creature) =>
      c.aloft === undefined
      && (!liveRooms || liveRooms.has(c.roomId)
        || c.templateId === ESCAPE_TMPL
        || world.mobTemplates.get(c.templateId)!.is_boss);
    const heldBack = new Set<string>();
    if (combatRound) for (const creature of this.creatures.values()) {
      if (!live(creature)) {
        // A wind-up that lost its prey to a death-warp (the one way a player
        // leaves a room without crossing the ring) must not hang loaded — the
        // spring resets when the room goes cold, same as when the room empties.
        if (creature.rouseAt !== undefined) creature.rouseAt = undefined;
        continue;
      }
      const tmpl = world.mobTemplates.get(creature.templateId)!;
      styles.keepAloft(this, creature, tmpl, now); // a bird up stays up until a line brings it down
      // Rung senseless by a blunt blow: it loses this whole action, then clears.
      if (creature.stunned) {
        styles.dazed(this, creature, tmpl, now);
        continue;
      }
      // SLOW TO NOTICE (mig 321): a sloth goes on chewing for its first beats of
      // a fight, and only then turns and answers. Clears when the fight does.
      const slow = SLOW_TO_NOTICE[tmpl.id];
      if (slow && !creature.target) creature.noticeAt = undefined;
      if (slow && creature.target) {
        if (creature.noticeAt === undefined) creature.noticeAt = now + slow * COMBAT_ROUND_MS;
        if (now < creature.noticeAt) {
          const s = this.sessions.get(creature.target);
          if (s && s.roomId === creature.roomId) this.send(s, `${cap(tmpl.name)} goes on chewing. It has not noticed yet.`);
          continue;
        }
      }
      // A dire-hyena guarding a meal turns on anyone standing in the room with
      // it — whether they walked in, the meal came to them, or it went bold. No
      // grudge required; proximity to its kill is enough. But it doesn't spring
      // in a blink: it lifts its head, hackles up, and takes DIRE_ROUSE_MS to
      // commit — a wind-up you can back out of the room to escape, or preempt by
      // striking first (which puts it in a normal fight and cancels the tell).
      if (!creature.target && !creature.asleep && ai.hyenaGuardsMeal(this, creature)) { // a sleeper guards nothing and hunts no one (B53)
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s) && !wildTraits.lightShy(this, creature, s));
        if (!prey) {
          creature.rouseAt = undefined; // the room emptied — it drops back to its meal
        } else if (creature.rouseAt === undefined) {
          creature.rouseAt = now + DIRE_ROUSE_MS; // first sight: begin the wind-up, no strike yet
          const told = ai.guardTells(this, creature);
          this.send(prey, told.lifts, told.cls);
          this.roomFeed(creature.roomId, told.seen, prey.pubkey, false, told.cls); // local: mob reaction
          this.fxPose(creature.roomId, creature.templateId, told.pose, creature.id);
        } else if (now >= creature.rouseAt) {
          creature.rouseAt = undefined;
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          this.send(prey, ai.guardTells(this, creature).springs);
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} springs at ${prey.name}.`, prey.pubkey, false);
        }
      }
      ai.windsUp(this, creature, tmpl, now); // the boar's and the capercaillie's wind-up (WINDS_UP)
      // The food web reaches UP: a predator starved past mere hunger, with no
      // easier prey in the room, turns on the lone delver sharing it — you're the
      // nearest meat. Like the meal-guard it WINDS UP (DIRE_ROUSE_MS) rather than
      // springing blind — the 'gaunt and ravenous, eyes fixed on you' tell was
      // the warning, this is the coil, and you can still back out a door or strike
      // first. A low per-tick roll BEGINS it (the threshold + no-prey gate already
      // make it rare); once wound up it commits. Not for meal-guarders — those own
      // the block above. See ai.starvingHunts for the guardrails.
      // ...and never with its head in a meal (2026-11-25: a starving cave cougar fed on
      // a kill and wound up on a player in the same breath). It finishes eating first.
      if (!creature.target && !creature.asleep && !ai.hyenaGuardsMeal(this, creature) && !ai.eatingNow(creature, now) && ai.starvingHunts(this, creature)) {
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s) && !wildTraits.lightShy(this, creature, s));
        if (!prey) {
          creature.rouseAt = undefined; // no one to hunt — the hunger settles back
        } else if (creature.rouseAt === undefined) {
          const springs = chance(STARVE_HUNTS_ODDS * nightHuntMult(creature.templateId, creature.roomId, now) * ai.moonHuntMult(this, creature, now));
          if (springs && styles.stalksInstead(creature, prey, now, this)) {
            // a cat stalks rather than winding up (styles.ts)
          } else if (springs && ai.hushed(creature)) {
            // The owl at night gives no warning at all: the strike is the first
            // you know of it (SILENT_HUNTERS).
            creature.target = prey.pubkey;
            if (!prey.target) prey.target = creature.id;
            await this.creatureFirstStrike(creature, tmpl, prey);
          } else if (springs) {
            creature.rouseAt = now + DIRE_ROUSE_MS;
            // A LURKER should have been foiled by your light — a lit room or a
            // torch in hand spoils its ambush (ai.wakeListeners). Naming that the
            // hunger OVERRIDES the light is the whole point of the deep's danger.
            const lurker = LURKERS.has(creature.templateId);
            if (lurker) creature.hidden = false; // it uncoils to wind up — unseen no longer
            this.send(prey, lurker
              ? `${cap(tmpl.name)} uncoils from the dark${this.litFor(prey) ? " despite your light" : ""} — starved past caring, it fixes on you. It hasn't sprung yet. (get out, or hit first)`
              : creature.hunger < STARVING_AT
              ? `${cap(tmpl.name)}, hungry, fixes on you — not a guard's warning but a predator's appetite. It hasn't sprung yet. (get out, or hit first)`
              : `${cap(tmpl.name)}, gaunt and starving, fixes on you — not a guard's warning but a predator's hunger. It hasn't sprung yet. (get out, or hit first)`);
            this.roomFeed(creature.roomId, `${cap(tmpl.name)}, ${creature.hunger < STARVING_AT ? "hungry" : "starving"}, sizes up ${prey.name}.`, prey.pubkey, false);
          }
        } else if (now >= creature.rouseAt) {
          creature.rouseAt = undefined;
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          manhunter.packFollows(this, creature, prey);
          this.send(prey, `${cap(tmpl.name)} lunges — hunger drives it straight onto you.`, "dmgin");
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} runs at ${prey.name}, ${creature.hunger < STARVING_AT ? "hungry" : "starving"}.`, prey.pubkey, false);
        }
      }
      // The food web reads WOUNDS too, independent of the predator's OWN
      // hunger: a badly hurt wanderer (< WOUNDED_FRACTION hp — the same "hurt"
      // threshold that already softens their own blows) reads as easier meat
      // than whatever else is around, even to a predator that isn't starving.
      // Excludes anything the block above already claimed (a genuinely
      // starving predator's own hunger is reason enough — this is the
      // separate case of a fed one smelling blood on someone stumbling).
      if (!creature.target && !creature.asleep && !ai.hyenaGuardsMeal(this, creature) && !ai.eatingNow(creature, now) && !ai.starvingHunts(this, creature) && ai.woundedPreyHunts(this, creature)) {
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s) && s.hp < s.maxHp * WOUNDED_FRACTION && !wildTraits.lightShy(this, creature, s));
        if (!prey) {
          creature.rouseAt = undefined; // healed up, left, or died — the interest settles
        } else if (creature.rouseAt === undefined) {
          const springs = chance(WOUNDED_PREY_ODDS * nightHuntMult(creature.templateId, creature.roomId, now) * ai.moonHuntMult(this, creature, now));
          if (springs && styles.stalksInstead(creature, prey, now, this)) {
            // a cat stalks rather than winding up (styles.ts)
          } else if (springs && ai.hushed(creature)) {
            creature.target = prey.pubkey; // the owl, silent (as above)
            if (!prey.target) prey.target = creature.id;
            await this.creatureFirstStrike(creature, tmpl, prey);
          } else if (springs) {
            creature.rouseAt = now + DIRE_ROUSE_MS;
            const lurker = LURKERS.has(creature.templateId);
            if (lurker) creature.hidden = false;
            this.send(prey, lurker
              ? `${cap(tmpl.name)} uncoils from the dark, drawn by the blood on you — it hasn't sprung yet. (get out, or hit first)`
              : `${cap(tmpl.name)} goes still, then fixes on you — it's caught the blood on you, and you're the easier meal here. It hasn't sprung yet. (get out, or hit first)`);
            this.roomFeed(creature.roomId, `${cap(tmpl.name)} goes still, sizing up ${prey.name}'s wounds.`, prey.pubkey, false);
          }
        } else if (now >= creature.rouseAt) {
          creature.rouseAt = undefined;
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          manhunter.packFollows(this, creature, prey);
          this.send(prey, `${cap(tmpl.name)} lunges for the wound already open in you.`, "dmgin");
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} runs at ${prey.name}, straight for the hurt.`, prey.pubkey, false);
        }
      }
      // A hungry thief doesn't wait to be wronged: restless with an empty belly,
      // it sidles up to anyone sharing its room and goes for the pack (rome,
      // 2026-07-18: "more aggressive while hungry"). Hands already full (mid-steal)
      // or asleep, it doesn't. Like the other unprovoked strikes it WINDS UP — a
      // beat to back out a door or hit first — and it's a ROB, not a kill: it
      // grabs a meal (steal-food-first in the combat block) and bolts. Its own
      // whistle-fear (avoids) keeps it from working the same mark over and over.
      if (!creature.target && !creature.stole && !creature.asleep
          && THIEVES.has(creature.templateId) && creature.hunger >= HUNGRY_AT) {
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s));
        if (!prey) {
          creature.rouseAt = undefined; // no mark — the itch settles
        } else if (creature.rouseAt === undefined) {
          // A footpad's whole trade is not being seen. On a lit night he mostly
          // does not work the open road at all — the same roll, cut hard, so a
          // full moon is a thing worth planning a journey around rather than a
          // flavor line at nightfall (rome, 2026-08-10).
          if (chance(THIEF_ROB_ODDS * (ai.moonlit(this, creature.roomId, now) ? MOON_THIEF_MULT : 1))) {
            creature.rouseAt = now + DIRE_ROUSE_MS;
            this.send(prey, `${cap(tmpl.name)} eyes your pack, hungry, and edges closer — it hasn't sprung yet. (get out, or hit first)`);
            this.roomFeed(creature.roomId, `${cap(tmpl.name)} sidles toward ${prey.name}, eyeing the pack.`, prey.pubkey, false);
          }
        } else if (now >= creature.rouseAt) {
          creature.rouseAt = undefined;
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          this.send(prey, `${cap(tmpl.name)} darts in — going for your pack.`, "dmgin");
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} darts at ${prey.name}.`, prey.pubkey, false);
        }
      }
      // A SENTINEL sleeps at its post until roused (someone slips past, or a blow
      // lands). Asleep it does nothing — you can tiptoe by. Awake it takes anyone
      // in the room, like a drowned thing, and holds the door until it's put down
      // or its wake-clock runs out and it drops back to sleep.
      if (SENTINELS.has(creature.templateId)) {
        if (!this.sentinelAwake(creature)) {
          creature.target = null; // dead to the world while it sleeps
          continue;
        }
        if (!creature.target) {
          const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s));
          if (prey) {
            creature.target = prey.pubkey;
            if (!prey.target) prey.target = creature.id;
            this.send(prey, `${cap(tmpl.name)} fixes ${HOUND_HEADS.get(creature.templateId) ?? "all three heads"} on you.`, "dmgin");
            this.roomFeed(creature.roomId, `${cap(tmpl.name)} turns on ${prey.name}.`, prey.pubkey, false);
          }
        }
      }
      // A drowned thing takes anyone who wades into its water — no grudge needed.
      // THE GOD LOOKS BEFORE IT RISES (rome, 2026-10-27). It took you on the beat
      // you came in, so nobody was ever out of a fight in its pool and its page
      // could never be written. Now it fixes on you for GOD_ROUSE_MS first: long
      // enough to watch it, leave, or strike first. A wind-up left over from a
      // fight that started early is dropped.
      // IT REMEMBERS YOU (rome, 2026-11-02): spoken to or fought in the last
      // GOD_REMEMBERS_MS, there is no second speech and no second wind-up.
      if (creature.target && creature.templateId === DROWNED_GOD) { creature.rouseAt = undefined; ai.godMet.set(creature.target, now); }
      if (!creature.target && creature.templateId === DROWNED_GOD) {
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s));
        if (!prey) {
          creature.rouseAt = undefined;
        } else if (creature.rouseAt === undefined && !ai.godRemembers(prey.pubkey, now)) {
          ai.godMet.set(prey.pubkey, now);
          creature.rouseAt = now + GOD_ROUSE_MS;
          // Still crouched on the rim while it speaks: no pose sent, so the
          // picture keeps its seat until it rises.
          this.send(prey, pick(KING_WORDS[DROWNED_GOD]));
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} speaks to ${prey.name} from the rim of the pool.`, prey.pubkey, false);
        } else if (creature.rouseAt === undefined || now >= creature.rouseAt) {
          creature.rouseAt = undefined;
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          this.send(prey, `The water heaves — ${tmpl.name} stands up off the rim and comes for you.`);
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} stands up and comes for ${prey.name}.`, prey.pubkey, false);
          this.fxPose(creature.roomId, creature.templateId, "alert");
        }
      } else if (!creature.target && DROWNERS.has(creature.templateId)) {
        const prey = [...this.sessions.values()].find((s) => s.roomId === creature.roomId && this.reachable(s));
        if (prey) {
          creature.target = prey.pubkey;
          if (!prey.target) prey.target = creature.id;
          this.send(prey, `The water heaves — ${tmpl.name} turns toward you.`);
          this.roomFeed(creature.roomId, `${cap(tmpl.name)} turns toward ${prey.name}.`, prey.pubkey, false);
        }
      }
      // A wolf goes for the weakest in the room (styles.ts).
      styles.pickTarget(this, creature, tmpl);
      if (creature.target) {
        const victim = this.sessions.get(creature.target);
        // The ferryman holds his prey ON THE ROPE across rooms — the drag's
        // whole point is that the fight follows the line, so his target doesn't
        // lapse when the haul moves them apart.
        const onRope = creature.templateId === "the-drowned-ferryman"
          && !!victim && victim.seizedBy === creature.id;
        // A wanderer behind a BARRED den door is out of reach even from here —
        // the bar is the whole of the den's security (den.ts) — so the fight
        // lapses like any other lost prey. The ferryman's rope-hold is the one
        // reach that outlives a room change, so only it skips the room check.
        if (!victim || !this.reachable(victim) || (victim.roomId !== creature.roomId && !onRope)) {
          styles.lostPrey(this, creature, victim, now); // a cat follows instead of losing you
          chase.lostYou(this, creature, victim, now); // a runner comes after you (chase.ts)
          creature.target = null;
          creature.rouseAt = undefined; // lost its prey — a dire-hyena winds up fresh next time
          continue;
        }
        // Keep a valid primary target for the UI: an attacker draws your focus
        // if you had none. (You already swing at every foe on you in the players'
        // phase — this is just bookkeeping, so it's silent.)
        if (!victim.target || !this.creatures.has(victim.target)) {
          victim.target = creature.id;
        }
        // It has hold of somebody — so it calls. Rolled every round it is still
        // in the fight, which is what makes a slow kill expensive: the pack is
        // the price of taking too long (ai.packCall).
        ai.packCall(this, creature, now);
        // its opening blow this beat was its swing: the owl out of the dark does
        // not strike again in the same breath (B41)
        if (this.openedThisTick.has(creature.id)) continue;
        // THE SUMMIT'S ANIMAL acts before it swings, and sometimes instead of
        // swinging: a drawn breath, a body in the air, and the landing are each
        // a whole beat (ai.drakeBeat). Everything else in this loop is the
        // ordinary round and it does not apply while one of those is running.
        if (await ai.drakeBeat(this, creature, tmpl, now)) continue;
        // ...unless the cantor has it. A held thing does not swing: the song
        // outranks the fight, which is exactly what makes the cantor a lever.
        if (ai.heldBySong(creature, now)) continue;
        // A runner bolts the instant it has the initiative — every time, at any
        // health. You already swung this tick (the living go first), so your
        // blow lands as it breaks for the door; then it's gone and you give
        // chase. Brooders are the opposite: they never leave the nest.
        // A fire-fearing thing ROLLS to break from a flame-bearer each round it
        // stands there, at any health (ai.dreadsFire, FIRE_FLEE_CHANCE) — a
        // chance, not a certainty, since 2026-08-03: it used to bolt on sight,
        // which made a torch a no-fight button over most of the wood. Now the
        // fire argues with it round after round and usually wins by the third.
        // A lantern never triggers it at all (the shutter tames the flame).
        // Note what still holds them: the MANCATCHER below catches a fire-flinch
        // like any other bolt, so a torch and a barbed collar together mean the
        // wood can't run from you either.
        // Empty bone knows no fear: the hollow fight until they come apart.
        // A HOARDER doesn't run either, and that's a fairness rule as much as a
        // flavor one: it is a 100 hp grind, and a version of it that broke for
        // the dark at low health would carry the entire prize out of a fight you
        // had already spent your weapon's edge on. It is laden and slow. It
        // stands.
        // A MANEATER does not run — from fire, from wounds, from anything. A
        // BLOODTHIRSTY one runs only when it is truly nearly dead. (mob trait
        // lottery)
        if (ai.drakeBreaksOff(this, creature, tmpl, now)) continue; // hurt away from home, it may fly home
        const fleeAt = tmpl.max_hp * FLEE_BELOW * (creature.traits?.includes("bloodthirsty") ? MOB_BLOODTHIRSTY_FLEE_MULT
          : creature.traits?.includes("skittish") ? MOB_SKITTISH_FLEE_MULT
          : creature.traits?.includes("marked") ? MOB_MARKED_FLEE_MULT : 1) * ratking.fleeMult(this, creature);
        const nerve = !wildPlaces.rooted(tmpl.id) && !creature.traits?.includes("maneater") && !creature.traits?.includes("hind-mother");
        const fireScare = nerve && ai.dreadsFire(this, creature, victim);
        const wantsFlee = nerve && (
          fireScare
          || RUNNERS.has(tmpl.id)
          || ai.packBroken(this, creature)
          || goodleave.getsOut(this, creature) // a door-tier under half health; the bellman, for his bell
          || tollmen.givesGround(this, creature) // a hookman alone steps back toward the others
          || (!tmpl.is_boss && !HOLLOW.has(tmpl.id) && !BROODERS.has(tmpl.id) && !DROWNERS.has(tmpl.id) && !SENTINELS.has(tmpl.id) && !HOARDERS.has(tmpl.id) && !TURNING_BOARS.has(tmpl.id) && creature.hp < fleeAt && chance(FLEE_CHANCE)));
        // A BLOWN ANIMAL CANNOT RUN, whatever it wants. It has spent the rout
        // it had in it (ai.creatureMoves), so the roll it just won is worth
        // nothing and it fights where it stands — which is the whole point of
        // chasing one down rather than following it forever.
        if (wantsFlee && !tmpl.is_boss && !ratking.bold(this, creature) && !ai.scavengerBold(this, creature) && !ai.winded(creature, now)) {
          // MANCATCHER: the barbed collar in your shield hand holds what tries to
          // run — the bolt it just rolled becomes a wrench against the pole, and
          // the fight goes on. (PvP rule when that day comes: against PLAYERS the
          // barbs hobble — route through hobbled + HOBBLE_FLEE_MS — never a hard
          // hold. Flee is the victim's only out; see zone-data's MANCATCHER note.)
          const offhand = this.equippedItem(victim, "shield");
          if (offhand && hasTrait(offhand.tmpl, "mancatcher")) {
            this.send(victim, pick([
              `${cap(tmpl.name)} wrenches for the dark — the barbs of ${offhand.tmpl.name} hold it fast.`,
              `${cap(tmpl.name)} throws itself away from you and comes up short, caught in the collar.`,
              `${cap(tmpl.name)} strains against the pole, feet scrabbling — it is not going anywhere.`,
            ]), "block");
          } else {
            if (this.wearsTrait(victim, SIG.runDown)) creature.windAt = 1; // SIGNATURE: the mort
            await ai.creatureMoves(this, creature, now, "flee", false, false, fireScare);
            continue;
          }
        }
        // A wolf standing in a doorway is not also at your throat. It keeps its
        // target (so it holds the gap for as long as the fight lasts, and steps
        // back in the moment a packmate falls and the count drops) — it simply
        // doesn't swing. This is the pack's whole trade, and until now only the
        // announcement of it was true (ai.holdsExit).
        if (ai.holdsExit(this, creature, victim)) continue;
        // A bird that stays up, a lurker gone back into the dark (styles.ts).
        if (wildPlaces.beforeAttack(this, creature)) continue; // off with your meat, or it has lost you in the dark (wild-places.ts)
        if (styles.beforeAttack(this, creature, tmpl, victim, now)) {
          if (ai.airborne(creature, now)) exhaustion.creatureAttempt(creature, now);
          continue;
        }
        // The dogpile cap: if this player already has a full press on them this
        // tick, this one can't get a blow in — it snarls at the edge and waits.
        // (It keeps its target, so it steps up the moment a slot opens.)
        if (!this.canLandBlow(victim.pubkey)) { heldBack.add(victim.pubkey); continue; }
        // Quick feet: a light load adds to the foe's miss chance, scaling down
        // as the kit gets heavier (dodgeBonus) — real evasion in cloth, nothing
        // in plate. And a wounded creature fights diminished — softer blows.
        exhaustion.creatureAttempt(creature, now);
        this.noteFx(victim.pubkey, "swung", creature); // it swings, whether it lands, is caught or goes wide (2026-12-30)
        const dodge = this.dodgeBonus(victim);
        const quick = this.loadOf(victim) < QUICK_LOAD; // light enough to read as nimble
        const cHurt = creature.hp < tmpl.max_hp * WOUNDED_FRACTION;
        if (chance(FUMBLE_CHANCE + dodge + (cHurt ? WOUNDED_FUMBLE_BONUS : 0))) {
          if (!quick) {
            // It overreached, not just missed — genuinely off-balance, not
            // just beaten by your footwork (the `quick` branch is YOU being
            // nimble, not IT erring). Your very next landed hit punishes it.
            creature.staggerUntil = now + STAGGER_WINDOW_MS;
          }
          this.send(victim, quick
            ? pick([
                `${cap(tmpl.name)} lunges — you slip aside, nothing weighing you down.`,
                `${cap(tmpl.name)} comes at you and you sway clear of it, light on your feet.`,
                `${cap(tmpl.name)} strikes where you were — you're already gone.`,
              ])
            : pick([
                `${cap(tmpl.name)} lunges past you and crashes on, nothing to stop it.`,
                `${cap(tmpl.name)} swings wide and its blow finds only air.`,
                `${cap(tmpl.name)} overreaches, and the stroke goes past you.`,
              ]), "dodge");
          this.combatNoise(victim.roomId);
          continue;
        }
        // A shield can catch the blow whole — and unlike footwork, it holds up
        // even under a full load of plate (block is the heavy build's evasion).
        // A parrying blade (block on a weapon) counts toward the same catch.
        const caught = this.rollCatch(victim);
        if (caught) {
          const catcher = caught.item;
          const shield = caught.shield ? catcher : null;
          const sh = catcher.tmpl.name;
          this.send(victim, pick([
            `You catch it on ${sh}.`,
            `You take the blow on ${sh}; it jars up your arm and holds.`,
            `${sh} turns the stroke aside.`,
            `You get ${sh} up in time — the blow rings off it.`,
          ]), "block");
          await this.wear(victim, catcher.carried, catcher.tmpl, ARMOR_WEAR);
          // The buckler's spike answers: what it catches, it costs (THORNS).
          const spike = shield ? trait(shield.tmpl, "thorns") : undefined;
          if (spike) {
            creature.hp -= spike;
            this.fxStruck(creature.roomId, creature.templateId, creature.id);
            this.markHurt(creature, tmpl, victim.pubkey);
            if (creature.hp <= 0) {
              await this.onCreatureDeath(victim, creature, tmpl);
            } else {
              this.send(victim, `${cap(tmpl.name)} drives itself onto the spike — ${spike} back.`, "dmgout");
            }
          }
          // The parrying blade answers down the line of the turn: a caught blow
          // opens a bleed on the attacker (PARRY_RIPOSTE). Announced only when
          // the wound is fresh — refreshes are silent, like the weapon bleeds.
          // Dry bone doesn't bleed: the HOLLOW shrug the riposte off.
          const rip = shield ? trait(shield.tmpl, "riposte") : undefined;
          if (rip && !HOLLOW.has(tmpl.id) && !BLOODLESS.has(tmpl.id) && creature.hp > 0) {
            const fresh = !creature.bleedTicks;
            creature.bleedTicks = BLEED_TICKS;
            // The riposte is its OWN wound — it STACKS on top of the weapon's
            // bleed (capped), rather than the weaker one being lost to a max().
            creature.bleedDmg = Math.min(BLEED_STACK_CAP, (creature.bleedDmg ?? 0) + rip);
            if (fresh) this.send(victim, `You answer over the turned blow — the point nicks deep, and ${tmpl.name} starts to bleed.`, "dmgout");
          }
          this.combatNoise(victim.roomId);
          continue;
        }
        let dmg = randInt(tmpl.dmg_min, tmpl.dmg_max) + (tmpl.is_boss ? (creature.phase ?? 0) * 3 : 0);
        // A snag-toothed hunter's bite lands soft (mob trait lottery); a blood
        // moon puts teeth in the dead (the hollow hit half again as hard).
        dmg = Math.round(dmg * ai.mobDmgMult(creature.traits) * ai.bloodMoonHollowMult(creature.templateId));
        // shadow-born hits harder under the shadow; patient's first blow — before
        // you've marked it — lands heavy.
        if (creature.traits?.includes("shadow-born") && events.shadowing(this, creature.roomId)) dmg = Math.round(dmg * MOB_SHADOW_DMG_MULT);
        // PATIENT SPENDS ITSELF ON ONE BLOW. The test used to be only "you are
        // not targeting it", which is not "the first blow" — it stays true for
        // the whole fight in the two cases that matter: a dogpile where your
        // target is something else, and any fight you are running from rather
        // than swinging back in. A patient lurker you never turn on was landing
        // half again as hard every round, forever. It gets the one heavy opener
        // the trait is written for, and then it is an ordinary animal.
        if (creature.traits?.includes("patient") && !creature.patientSpent && victim.target !== creature.id) {
          dmg = Math.round(dmg * MOB_PATIENT_MULT);
          creature.patientSpent = true;
        }
        if (ai.scavengerBold(this, creature)) dmg = Math.round(dmg * BOLD_DMG_MULT);
        // A drowned thing that already has hold of you drags harder.
        if (victim.seizedBy === creature.id) dmg = Math.round(dmg * SEIZE_DMG_MULT);
        if (cHurt) dmg = Math.max(1, Math.round(dmg * WOUNDED_DMG_MULT));
        // Its own way of fighting (styles.ts): a charge, a fresh heavy, a pack
        // coming in from the side.
        const way = styles.creatureBlow(this, creature, tmpl, victim, now);
        dmg = Math.max(1, Math.round(dmg * way.mult));
        if (way.line) this.send(victim, way.line, "dmgin");
        let flourish = way.flourish ?? ".";
        if (!this.wearsTrait(victim, SIG.glancing) && chance(CRIT_CHANCE)) { // SIGNATURE: the mirror plate
          dmg *= 2;
          flourish = pick(CRIT_FLOURISH);
        }
        if (victim.staggered && this.wearsTrait(victim, SIG.unshaken)) victim.staggered = false; // SIGNATURE: the tenor bell
        if (victim.staggered) {
          dmg += STAGGER_BONUS;
          victim.staggered = false;
          flourish = ", catching you off balance" + (flourish === "." ? "." : flourish);
        }
        // Worn armor thins the blow — but never closes it; a hit always bites.
        // Then your stance: guarded soaks more, reckless leaves you open.
        dmg = exhaustion.creatureDamage(creature, dmg);
        const worn = this.equippedItem(victim, "armor");
        dmg = Math.max(1, Math.round(dmg * ARMOR_K / (this.equippedArmor(victim) + ARMOR_K))); // % mitigation, never immunity
        dmg = Math.max(1, Math.round(dmg * STANCE[victim.stance].def));
        victim.hp -= dmg;
        // The vitals lottery — the Tarkov headshot. Any creature but the small
        // things (findsVitals) may find the gap on any landed hit: instant, ignoring what hp
        // you had left; armor over the vitals only bought the odds down. Drops to
        // 0 so the killing blow runs through the same death path below.
        let vitals = false;
        if (victim.hp > 0 && findsVitals(tmpl)
            && this.vitalsLottery(this.equippedArmor(victim), VITALS_CREATURE)
            && !hasTrait(this.shieldRaised(victim)?.tmpl, SIG.unfound)) { // SIGNATURE: the sleeper's flag, only while it is held over you (2026-12-02)
          victim.hp = 0;
          vitals = true;
        }
        // While a drowned thing has you under, it can drag you deeper — a lungful
        // of black water no armor turns, a share of your very life, and it can be
        // the end of you. The only answer is to break the grip. (Folds into the
        // hp check below, so a fatal pull runs death like any killing blow.)
        let drowned = 0;
        if (victim.seizedBy === creature.id && DROWNERS.has(creature.templateId) && !this.wearsTrait(victim, SIG.heldBreath) // SIGNATURE: the swallowed hood
            && chance(SEIZE_DROWN_ODDS)) {
          drowned = Math.max(1, Math.round(victim.maxHp * SEIZE_DROWN_FRACTION));
          victim.hp -= drowned;
          this.fxPose(creature.roomId, creature.templateId, "lift-you-clear"); // only the drowned god is drawn doing it
        }
        if (victim.hp <= 0 && legendary.notOut(this, victim, now)) vitals = false; // SIGNATURE: the freedom of Godleave, from the blow and the water both
        victim.pose = undefined; victim.poseAt = undefined; victim.poseRef = undefined; // teeth end a posture, as they end a rest
        if (victim.resting) {
          victim.resting = false;
          this.send(victim, "You are dragged from your rest.");
          this.actorFeed(victim, victim.roomId, this.feedProc(FEED_REST_CAUGHT, tmpl.name, victim.name), "fight");
        }
        if (victim.hp > 0) {
          this.send(victim, `${cap(tmpl.name)} ${this.creatureHit(tmpl.id)} for ${dmg}${flourish} [${hpLabel(victim.hp, victim.maxHp)}]`, flourish === "." ? "dmgin" : "dmgin big");
          if (drowned) {
            this.send(victim, `${cap(tmpl.name)} drags you under — black water fills your lungs for ${drowned}. (break free, or drown)`, "dmgin big");
            cough.swallowedWater(victim); // and you will be coughing it up for a while (cough.ts)
          }
          tollmen.landed(this, creature, tmpl, victim); // the hook (tollmen.ts)
          wildPlaces.landed(this, creature, tmpl, victim); // the net (huntsman.ts)
          cave.landed(this, creature, tmpl, victim); // what the cave's own do on a landed blow (cave.ts)
          wildTraits.landed(this, creature, tmpl, victim); // lamp-breaker (wild-traits.ts)
          // light-snuffing: a landed blow puts your flame out (mob trait lottery).
          if (creature.traits?.includes("light-snuffing") && victim.litSource === "torch" && this.carriesLight(victim)) {
            victim.litUntil = undefined; victim.litSource = undefined; victim.litRow = undefined; victim.torchWarned = false;
            this.send(victim, "It reaches through the light and closes on it — your torch goes out without a sound.", "dmgin");
            this.sendStatus(victim);
          }
          this.sendStatus(victim);
          // THE BODY BITES BACK (2026-08-20): spiked armor (spiked:N) returns a
          // point of pain to whatever lands a blow on it — the pavise's thorns,
          // worn all over. Flat, unmitigated, and it can finish the thing.
          const spikes = this.wornTrait(victim, "spiked");
          if (spikes > 0 && creature.hp > 0) {
            creature.hp -= spikes;
            this.fxStruck(creature.roomId, creature.templateId, creature.id);
            if (creature.hp <= 0) {
              await this.onCreatureDeath(victim, creature, tmpl, `${cap(tmpl.name)} drives home on ${victim.name} — and the spikes take it through.`);
              continue;
            }
            this.send(victim, `The spikes of your armor bite back — ${cap(tmpl.name)} takes ${spikes}.`, "dmgout");
          }
          this.combatNoise(victim.roomId);
          // The mallet's arc doesn't stop at the first body: everyone else in the
          // room catches the sweep's back-half at half weight (see sweepArc).
          await this.sweepArc(victim.roomId, creature, tmpl, victim.pubkey);
          // A drowned thing that lands a blow can take hold — you're seized,
          // can't flee, and it drags harder until you wrench free or kill it.
          // SLICK hide (eel-skin) gives cold arms half as much to hold; worn MASS
          // (poise) plants you so it can't drag — strongest-wins, never stacked.
          const seizeMult = Math.min(this.ward(victim, "slick", SLICK_SEIZE_MULT), 1 - this.poiseOf(victim));
          const seizeOdds = SEIZE_ODDS * seizeMult * (creature.traits?.includes("undertow") ? MOB_UNDERTOW_MULT : 1);
          // LAND-BOUND cannot take hold out of the water, and the reason this is
          // worth a trait rather than a footnote is WHERE it fires. In its own
          // flood a drowner is in its element and nothing about it is lesser.
          // But the drowned SURFACE into the dungeon — they drag themselves up
          // out of a black crack in the floor, onto dry stone — and that is the
          // moment this one is shown up: it comes up, it swings, and the arms
          // close on nothing. It is also the one drowner flaw a player can use
          // on purpose, by backing onto dry ground.
          const inWater = events.tideFlooded(this, victim.roomId) || events.seaUnder(this, victim.roomId);
          const landBound = creature.traits?.includes("land-bound") && !inWater;
          if (DROWNERS.has(creature.templateId) && !landBound && !victim.seizedBy && chance(seizeOdds)) {
            victim.seizedBy = creature.id;
            this.fxPose(creature.roomId, creature.templateId, "take-hold");
            this.fxPose(creature.roomId, creature.templateId, "hold"); // the river-gulper's own frame
            this.send(victim, thiefSay(SEIZE_WORDS[creature.templateId] ?? "{N} closes cold arms around you — you're held fast.", tmpl.name) + " (break free: keep fighting, or it drags you under)", "seize");
          }
          // Claws and teeth open a wound the mail can't turn.
          this.openWound(victim, tmpl, creature);
          // The leg-goers go low — a hit can hamstring you.
          this.maybeHobble(victim, tmpl);
          // The toll clerk brands you. A landed blow is the road's tax: while the
          // mark holds, earshot heeds you twice as hard and hungry ears come to
          // look — the institution remembering your face costs you the quiet.
          if (MARKERS.has(creature.templateId)) this.markBrand(victim, tmpl);
          // A heavy dead blow can ring YOUR skull — you lose your next swing.
          // One hit, one lost beat; you can't be stun-chained deeper. PADDING
          // (cushion) takes the ring out of a share; worn MASS (poise) shrugs the
          // stagger — strongest-wins, so heavy resists by mass and a LIGHT build
          // buys the same by slotting a padded piece (no double-dip).
          const stunMult = Math.min(this.ward(victim, "padded", PADDED_STUN_MULT), 1 - this.poiseOf(victim));
          const stunOdds = tmpl.stun * stunMult;
          if (tmpl.stun > 0 && !victim.stunned && chance(stunOdds)) {
            victim.stunned = true;
            this.send(victim, `${cap(tmpl.name)} lands like a falling stone — your skull rings and the room tilts.`, "stun");
            this.actorFeed(victim, victim.roomId, this.feedProc(FEED_STUN, tmpl.name, victim.name), "stun");
            this.sendStatus(victim); // light the stun pill the instant it lands — the flag was set but never pushed (rome, 2026-07-17)
          }
          // A great crab's claw takes an arm: the seize hold, weaker blows.
          if (way.pin && !victim.seizedBy) {
            victim.seizedBy = creature.id;
            this.send(victim, `${cap(tmpl.name)} closes a claw on your arm and holds it. (break free: keep fighting)`, "seize");
          }
          // A cutthroat's feint: you bite on it and it is inside your guard.
          if (way.feint && !victim.staggered) {
            victim.staggered = true;
            this.send(victim, `${cap(tmpl.name)} feints, you go for it, and it is inside your guard.`, "dmgin");
          }
          // A fresh heavy knocks you off your feet: the same lost swing as a
          // stun, and worn mass plants you against it the same way.
          if (way.knock && !victim.stunned && chance(1 - this.poiseOf(victim))) {
            victim.stunned = true;
            this.send(victim, `${cap(tmpl.name)} knocks you clean off your feet. You lose your next swing getting up.`, "stun");
            this.actorFeed(victim, victim.roomId, `${cap(tmpl.name)} knocks ${victim.name} off their feet.`, "stun");
            this.sendStatus(victim);
          }
          // Eating a blow thins the mail a hair (provisional gear only).
          if (worn) await this.wear(victim, worn.carried, worn.tmpl, ARMOR_WEAR);
          // The verdigris-thing's blows eat your KIT, not your blood (soft).
          if (CORRODERS.has(creature.templateId)) await this.corrodeTouch(victim, tmpl);
          // A cutpurse doesn't fight to win — it fights to grab. One good hit,
          // one unsealed thing off your back (it goes for the richest), and gone.
          // Sealed loot is TITLE the dungeon marked as yours; its fingers slide off.
          // STRAPPED (the baldric) lashes everything down — nothing to lift.
          const tw = thiefWords(creature.templateId);
          // ...and it tries a strapped pack ONCE a fight (2026-11-26): it used to
          // try again on every blow that landed, the same line each time.
          if (THIEVES.has(creature.templateId) && !creature.stole && this.wearsTrait(victim, "strapped")) {
            if (!creature.strapTried?.includes(victim.pubkey)) {
              (creature.strapTried ??= []).push(victim.pubkey);
              this.send(victim, thiefSay(tw.strapped, tmpl.name));
            }
          } else if (THIEVES.has(creature.templateId) && !creature.stole) {
            const takeable = victim.items.filter((c) => c.serial === null && !c.equipped);
            const byRarity = (a: typeof takeable[number], b: typeof takeable[number]) =>
              (RARITY_RANK[world.itemTemplates.get(b.itemId)?.rarity ?? "common"] ?? 0)
              - (RARITY_RANK[world.itemTemplates.get(a.itemId)?.rarity ?? "common"] ?? 0);
            // A hungry thief grabs a MEAL before the shiny thing — food off your
            // pack first when its belly's talking (rome, 2026-07-18). Well-fed,
            // it goes for the richest as ever. (Richest food if you carry several.)
            // CHOOSY ignores its own belly. A hungry thief taking your bread is
            // the merciful version of this fight — the food is cheap and it is
            // eaten on the run, so nothing you cared about left with it. This one
            // walks past the meal it needs and lifts the best thing you own,
            // which is the outcome you actually mind, and it means hunger stops
            // being a thing you can hope for.
            const foodFirst = tw.eat && creature.hunger >= HUNGRY_AT && !creature.traits?.includes("choosy")
              ? takeable.filter((c) => world.itemTemplates.get(c.itemId)?.edible).sort(byRarity)[0]
              : undefined;
            const loot = foodFirst ?? [...takeable].sort(byRarity)[0];
            // ...and the hand still has to find the buckle. A landed blow used to
            // be a guaranteed lift, which made a thief a tax instead of a fight.
            // The miss is loud on purpose: you get a round to decide whether to
            // back out, and it keeps trying every hit, so standing there still
            // costs you (zone-data THIEF_LIFT_ODDS).
            // BUTTER-FINGERED is light-fingered's exact mirror: that one skips
            // this roll entirely, this one halves it. It keeps trying and keeps
            // fumbling, and every fumble is a round you get to decide in.
            const liftOdds = (THIEF_LIFT_ODDS.get(creature.templateId) ?? THIEF_LIFT_DEFAULT)
              * (creature.traits?.includes("butter-fingered") ? MOB_BUTTERFINGERS_MULT : 1);
            if (loot && !creature.traits?.includes("light-fingered") && !chance(liftOdds)) {
              this.send(victim, thiefSay(tw.miss, tmpl.name));
              this.roomFeed(victim.roomId, thiefSay(tw.missFeed, tmpl.name, "", victim.name), victim.pubkey, false);
            } else if (loot) {
              await this.liftLoot(creature, tmpl, victim, loot, tw);
              await ai.creatureMoves(this, creature, now, "flee", false);
              continue;
            }
          }
        } else {
          if (vitals) {
            this.send(victim, `${cap(tmpl.name)} ${this.creatureVitals(tmpl.id)} — ${pick(VITALS_DARK)}`, "dmgin big vital");
            this.roomFeed(victim.roomId, `${cap(tmpl.name)} drops ${victim.name} with one terrible strike.`, victim.pubkey, false);
          }
          await this.onPlayerDeath(victim, tmpl, undefined, vitals);
        }
      }
    }
    // AND THE PICTURE IS TOLD, once, at the end of the round that made it true -
    // AFTER the creatures have answered, or a blow landed on you this round would
    // not be drawn until the next one and the last blow of a fight never at all.
    // Flushed rather than sent per blow: a dogpile lands four times in a beat and
    // the creatures should each move once, not four times.
    if (this.combatFx.size) this.flushCombatFx();
    // THE HOUR TURNS UNDER PEOPLE WHO ARE NOT DOING ANYTHING (rome, 2026-09-08).
    // Status frames ride behind commands, so a player sitting still kept the
    // night sky over them through daybreak — the world said so in the prose and
    // the picture went on disagreeing until they typed. One string compare per
    // watching player per beat, and it catches every cause at once rather than
    // each of them needing to remember: the hour, dusk and dawn opening and
    // closing, the moon, an eclipse, weather arriving or lifting.
    const turn = groundTurn(this); // ...and the lake freezing, or the bridge going up
    for (const s of this.sessions.values()) {
      if (!seesArt(s.pubkey)) continue;
      // ...and night falling or lifting re-sends for everyone, not only the dens:
      // a rain that runs on into the dark has to turn its picture to night too.
      if (this.artSkyFor(s) !== s.artSky || this.artBowFor(s) !== (s.artBow ?? 0) || this.drakeOverFor(s) !== (s.artDrake ?? "") || (skyDark() ? 1 : 0) !== s.artNight || lowLight() !== (s.artLow ?? 0) || (events.hallFogged(this, s.roomId) ? 1 : 0) !== (s.artHallFog ?? 0) || this.pictureLit(s) !== (s.artTorch ?? 0) || (events.townOut(this, s.roomId) ? 1 : 0) !== (s.artTownOut ?? 0) || turn !== (s.artGround ?? 0)) this.sendStatus(s); // ...and a light that is not yours coming or going
    }
    // ...and the soundscape the same way: the rain is heard arriving.
    for (const s of this.sessions.values()) {
      if (soundKey(soundscapeFor(this, s)) !== s.ambKey) this.sendStatus(s);
    }
    mark("creatures");

    // Surrounded but shielded by the crush: a single line so the player reads
    // why not everything lands, without spamming it every tick.
    for (const pk of heldBack) {
      const v = this.sessions.get(pk);
      if (v && v.hp > 0 && chance(0.25)) this.send(v, "The press around you is too thick — only so many can reach you at once.");
    }

    if (combatRound) for (const s of this.sessions.values()) {
      const start = fightingBodies.get(s.pubkey);
      if (start?.fighting) this.activity.fightingRounds++;
      if (start && start.deaths === s.deaths && (start.fighting || this.inCombat(s))) {
        exhaustion.exert(s.exhaustion!, start.weight, this.wearsTrait(s, SIG.longShift) ? legendary.SIG_SWING_MULT : 1); // SIGNATURE: the long shift
        this.sendStatus(s);
      }
    }

    // Wounds weep between blows: armor-ignoring bleed, ticking down until it
    // clots. A cut that would drop you SOMETIMES kills outright (BLEED_KILL_ODDS);
    // otherwise you cling on at 1 hp — one beat to bind it or run, but the next
    // tick rolls again. Gear turns a blow, never a wound.
    if (combatRound) for (const session of this.sessions.values()) {
      if (!session.bleedTicks || session.bleedTicks <= 0) continue;
      if (this.outOfWorld(session)) { session.bleedTicks = 0; session.bleedDmg = 0; continue; } // safe at the gate; you bind it there
      session.bleedTicks -= 1;
      const bd = session.bleedDmg ?? 1;
      if (session.hp - bd <= 0 && chance(BLEED_KILL_ODDS)) {
        this.send(session, "The wound won't close. The dark comes up fast.", "death big");
        await this.onPlayerDeath(session, null);
        continue;
      }
      // Rounded, always. Every bleed value in the game is an integer, so this
      // costs nothing — but a fractional one (mig 140: I wrote seven of them as
      // odds by mistake) put 49.400000000000006 on a player's screen, because
      // 0.3 has no exact binary form and three ticks of it drift. A hit point
      // total is the most-read number in the game and it must never show that.
      session.hp = Math.max(1, Math.round((session.hp - bd) * 100) / 100);
      if (session.bleedTicks <= 0) { session.bleedTicks = 0; session.bleedDmg = 0; }
      this.send(session, `Your wound bleeds — ${bd}.${session.bleedTicks ? "" : " It clots."} [${hpLabel(session.hp, session.maxHp)}]`, "dmgin");
      this.sendStatus(session);
    }

    // Auto-bandage: a bleeding wanderer who drops to half binds a wound on
    // reflex — if they carry a dressing. Clots the bleed, staunches a little.
    // Out of dressings in the deep and the leaking just keeps on.
    for (const session of this.sessions.values()) {
      if (session.hp <= 0 || !session.bleedTicks) continue;
      if (session.hp >= session.maxHp * BANDAGE_FRACTION) continue;
      const dressing = verbs.carriedBandages(this, session)[0];
      if (dressing) await verbs.applyBandage(this, session, dressing, true);
    }

    // Auto-eat: the blows have landed for this tick — anyone still on their feet
    // but bled below the line grabs a bite from the pack without being told to,
    // if there's food to grab. A reflex, not a turn: it doesn't leave an opening.
    for (const session of this.sessions.values()) {
      if (session.hp <= 0 || session.hp >= session.maxHp * AUTO_EAT_FRACTION) continue;
      if (!this.inCombat(session)) continue;
      const food = verbs.carriedFoodAuto(this, session)[0];
      if (!food) continue;
      const { before, tmpl } = await verbs.consumeFood(this, session, food);
      this.send(session, session.hp > before
        ? `Your hand goes to the pack on its own — you tear into ${tmpl.name}. [${hpLabel(session.hp, session.maxHp)}]`
        : `Your hand goes to the pack on its own — you tear into ${tmpl.name}.`, "gain");
      this.roomFeed(session.roomId, `${session.name} snatches a bite mid-fight.`, session.pubkey, false);
      this.sendStatus(session);
      this.sendCtx(session);
      await this.trySavePlayer(session.pubkey, session.roomId, session.hp);
    }

    // A linkdead body lets go when its fight ends or the window closes — only
    // then does the normal fade run (creature targets cleared, state flushed).
    await this.releaseLinkdead(now);

    mark("recovery");

    // Lights burn down (light.ts): low-flame warnings, burnout, the dark
    // closing back over, and a lantern's last burn spending the lantern.
    await light.tickLights(this, now);
    mark("lights");
    await legendary.tickColdLining(this, now, (id) => perishes(this, id)); // SIGNATURE: the cold lining
    await events.tickFoodRot(this); // rotten food goes to nothing (events.ts)

    // The sky turns (events.ts): rain telegraphs, falls, and leaves mud —
    // and its kin to come. The spine just winds the clock.
    await events.tickEvents(this, now);
    mark("events");

    // The other nomad takes its next step, or puts its hand out (wanderer.ts).
    wanderer.tickWanderer(this, now);
    unthank.tick(this, now); // the town goes about its day
    // The vultures come to wait on whoever is badly hurt (ai.vulturesWait).
    ai.vulturesWait(this, now);
    // A man-hunter, hungry, goes looking for a nomad (manhunter.ts).
    manhunter.seek(this, now);
    // The bear decides about its warning; the cats follow and spring (styles.ts).
    await styles.tickHabits(this, now);
    // ...and whatever is running something down follows it (chase.ts).
    await chase.tick(this, now);
    // ...and a shuttered lamp opens again somewhere in the cave (cave.ts).
    cave.tick(this, now);

    // The day/night world-clock flips: tell whoever's standing outside to
    // see it (same courtesy the weather events already extend on their own
    // onset/lift). Silent for anyone indoors — the deep/warrens/keep don't
    // care what hour it is, and isDark()/scavengerBold() already read the
    // clock directly without needing this announcement at all.
    const nightNow = isNight(now);
    if (this.lastNightPhase !== undefined && this.lastNightPhase !== nightNow) {
      // A full-moon nightfall gets its own line — isDark() already skips the
      // outdoor-night check on these nights, so the grounds genuinely stay
      // lit; the announcement has to say so, not just that dark "settles".
      // THE SKY NAMES ITS MOON (rome, 2026-08-10). Nightfall used to have two
      // states, full or not, when the moon has always ridden a six-night modulo
      // underneath — so five different nights all read "full dark settles" and
      // the full moon arrived out of nowhere every sixth. Now the line says
      // which night of the month this is, and the waxing half counts you down
      // to the one night the grounds stay lit (zone-data MOON_NIGHTS).
      const line = nightNow
        ? moonriseLine(now)
        : "Dawn breaks over the grounds — the dark thins and lifts.";
      for (const s of this.sessions.values()) {
        if (this.outOfWorld(s) || !OUTDOOR_ROOMS.has(s.roomId)) continue;
        this.send(s, line, "evt");
      }
      // ...and the watchers get it too. The per-session sends above are gated on
      // standing OUTDOORS under the actual sky, which no broadcast can express —
      // but a spectator is watching the world, not standing in a room of it, so
      // the sky's own news belongs in the feed (rome: "its still showing in the
      // spectator feed right?").
      this.relayFeed("mudzone-" + (this.world?.zone ?? "door"), line);
    }
    // ...and on a full moon the wood answers it. Only at moonrise, only from
    // things with a voice, and it changes nothing at all.
    if (this.lastNightPhase !== undefined && this.lastNightPhase !== nightNow && nightNow && isFullMoon(now)) {
      events.moonHowl(this);
    }
    // THE LAST WATCHMAN CALLS THE HOUR. He has walked the high circuit since
    // before anything here died, and at nightfall he reports the watch — to a
    // fortress with nobody left in it to be reassured. Only while he lives, and
    // only to the fortress: the wood has its own voice for the dark (the howl
    // above), and this one is a man's, and worse for it.
    if (this.lastNightPhase !== undefined && this.lastNightPhase !== nightNow && nightNow) {
      const watch = [...this.creatures.values()].find((c) => c.templateId === "last-watchman" && !c.target);
      if (watch) this.roomFeedBands(FORTRESS_BANDS, pick(WATCH_CALLS), "evt", true); // a voice, not the bugle (rome, 2026-11-05)
    }
    this.lastNightPhase = nightNow;

    // The keeper's shelves breathe: restocks come in, and every few hours an
    // off-screen customer buys him out of some one thing.
    gate.tickFence(this, now);
    jobs.tickJobs(this, now); // and the work board beside it (jobs.ts)

    // A gatehouse shuts for works now and then, and opens again when they're
    // done. The gate ROOM is never touched — only what's behind the door.
    country.tick(this, now); // the places' own clock: only while somebody is on
    works.tickWorks(this, now);

    // ---- THE CHAINMAN COMES, AND THE CHAINMAN GOES ----
    // A world-roll rather than a den, because he can turn up ANYWHERE. Same
    // shape as the hammerstone: check every few hours, and mostly nothing.
    if (!this.nextChainmanAt) {
      this.nextChainmanAt = now + randInt(CHAINMAN_ROLL_MIN_MS, CHAINMAN_ROLL_MAX_MS);
    } else if (now >= this.nextChainmanAt) {
      this.nextChainmanAt = now + randInt(CHAINMAN_ROLL_MIN_MS, CHAINMAN_ROLL_MAX_MS);
      const already = [...this.creatures.values()].some((c) => c.templateId === CHAINMAN_TMPL);
      const tmpl = world.mobTemplates.get(CHAINMAN_TMPL);
      if (!already && tmpl && chance(CHAINMAN_ODDS)) {
        // Anywhere at all — every room in the world is a candidate. He is
        // measuring the place; he does not care which part of it he is in.
        const ids = [...world.rooms.keys()];
        const roomId = ids[randInt(0, ids.length - 1)];
        const c: Creature = {
          id: uuid(),
          templateId: CHAINMAN_TMPL,
          roomId,
          hp: tmpl.max_hp,
          hunger: 0,
          grudges: [],
          nextWanderAt: now + randInt(20_000, 60_000),
          target: null,
          carries: this.rollCarry(tmpl),
          home: roomId,
          // THE THING NOTHING ELSE HAS: a time he is done here.
          leavesAt: now + randInt(CHAINMAN_STAY_MIN_MS, CHAINMAN_STAY_MAX_MS),
        };
        this.creatures.set(c.id, c);
        this.noteCreaturesChanged();
        this.refreshRoomCtx(roomId);
      }
    }
    // ...and anything with somewhere else to be, goes. Not killed, not
    // despawned in front of you if it can be helped: it walks off, and the line
    // only prints for whoever was standing there to watch it happen.
    for (const c of creaturePass(this.creatures, c => !!c.leavesAt && now >= c.leavesAt && !c.target)) {
      if (!c.leavesAt || now < c.leavesAt || c.target) continue;
      const seen = [...this.sessions.values()].some((s) => s.roomId === c.roomId && !this.outOfWorld(s));
      if (seen) this.roomFeed(c.roomId, pick(CHAINMAN_LEAVES), undefined, false, "amb");
      this.creatures.delete(c.id);
      this.noteCreaturesChanged();
      this.refreshRoomCtx(c.roomId);
    }

    // The hammerstone is DICE now (the floor-renewal law): the world checks
    // itself every few hours and only sometimes coughs one up, into a random
    // haunt — graves, scree, mine-throats, the tide's midden. No spot to farm,
    // no clock to farm either; the cadence × odds keeps rome's ~twice-a-day
    // tune. Capped: misses and empty weeks don't pile stones up.
    if (now >= this.nextStoneAt) {
      this.nextStoneAt = now + randInt(STONE_ROLL_MIN_MS, STONE_ROLL_MAX_MS);
      if (chance(STONE_MINT_ODDS)) {
        let loose = 0;
        for (const roomId of HAMMERSTONE_HAUNTS) {
          loose += (this.ground.get(roomId) ?? []).filter((id) => id === "hammerstone").length;
        }
        if (loose < STONE_GROUND_CAP) {
          const haunts = HAMMERSTONE_HAUNTS.filter((r) => world.rooms.has(r));
          if (haunts.length) {
            const roomId = haunts[randInt(0, haunts.length - 1)];
            this.ground.set(roomId, [...(this.ground.get(roomId) ?? []), "hammerstone"]);
            this.refreshRoomCtx(roomId);
          }
        }
      }
    }

    // The longbrand rolls on the same law — the rare torch turning up in
    // fire-keeping country (hearths, watch posts, the garrison's light-rooms).
    // Same dice-not-schedule shape as the stone; capped at one unfound.
    if (now >= this.nextBrandAt) {
      this.nextBrandAt = now + randInt(BRAND_ROLL_MIN_MS, BRAND_ROLL_MAX_MS);
      if (chance(BRAND_MINT_ODDS)) {
        let loose = 0;
        for (const roomId of BRAND_HAUNTS) {
          loose += (this.ground.get(roomId) ?? []).filter((id) => id === BRAND_ITEM).length;
        }
        if (loose < BRAND_GROUND_CAP) {
          const haunts = BRAND_HAUNTS.filter((r) => world.rooms.has(r));
          if (haunts.length) {
            const roomId = haunts[randInt(0, haunts.length - 1)];
            this.ground.set(roomId, [...(this.ground.get(roomId) ?? []), BRAND_ITEM]);
            this.refreshRoomCtx(roomId);
          }
        }
      }
    }

    // A plain torch rolls into the smokehouse on the same dice-not-schedule law —
    // kindling left by the old fire, for whoever comes to cure. Capped at one
    // lying unfound: a lucky find that saves you a torch, never a refill you can
    // lean on or farm (rome, 2026-07-17).
    if (now >= this.nextSmokeTorchAt) {
      this.nextSmokeTorchAt = now + randInt(SMOKE_TORCH_ROLL_MIN_MS, SMOKE_TORCH_ROLL_MAX_MS);
      if (chance(SMOKE_TORCH_MINT_ODDS) && world.rooms.has(SMOKEHOUSE_ROOM)) {
        const loose = (this.ground.get(SMOKEHOUSE_ROOM) ?? []).filter((id) => id === TORCH_ITEM).length;
        if (loose < SMOKE_TORCH_GROUND_CAP) {
          this.ground.set(SMOKEHOUSE_ROOM, [...(this.ground.get(SMOKEHOUSE_ROOM) ?? []), TORCH_ITEM]);
          this.refreshRoomCtx(SMOKEHOUSE_ROOM);
        }
      }
    }

    // The deep eats its own: a strayed rat dies in the dark and rots where it
    // fell, and the pale hunters scavenge it (their feed cycle). Same dice-not-
    // schedule law — one carcass every several hours, into a deep room that
    // doesn't already hold a body, so it never piles up into a larder. A carcass
    // is a corpse trace (what scavengerFeeds eats); it reads in the room and ages
    // out like any death. This is what keeps a crawler's hunger a GRADIENT rather
    // than a permanent starve — a quiet enough stretch still finds nothing.
    if (now >= this.nextCarrionAt) {
      this.nextCarrionAt = now + randInt(CARRION_ROLL_MIN_MS, CARRION_ROLL_MAX_MS);
      if (chance(CARRION_MINT_ODDS)) {
        const rooms = [...DEEP_ROOMS].filter((r) =>
          world.rooms.has(r) && !(this.traces.get(r) ?? []).some((t) => CORPSE_TRACES.has(t.kind)),
        );
        if (rooms.length) {
          const room = rooms[randInt(0, rooms.length - 1)];
          this.addTrace(room, { kind: "blood", at: now, label: "a strayed rat" });
          this.refreshRoomCtx(room);
        }
      }
    }

    // The black door remembers its shape: a heart buys a WINDOW, not a
    // thoroughfare. It only ever bars the way down (the-descent's way up is
    // unkeyed — nobody is sealed in); shutting restarts the corpse-key mint.
    for (const [key, at] of this.doorCloseAt) {
      if (now < at) continue;
      this.doorCloseAt.delete(key);
      if (!this.openDoors.delete(key)) continue;
      if (key === cave.RING_DOOR) { cave.ringSettles(this); continue; } // the breathing stone lies down again
      this.roomFeedBands(FORTRESS_BANDS, "Deep below, iron grinds slowly shut. The dark has taken back its door.", undefined, false, "grind"); // a boss line: never by the gatehouse fire
    }

    // Bodies and appetites advance by WALL-CLOCK elapsed, not the nominal
    // TICK_MS — because the beat now stretches to IDLE_TICK_MS when the world
    // is quiet, and a fixed 2s-per-tick increment would starve and heal the
    // world ~7.5x too slow on the slow beat (the hunger ecology mutes itself the
    // moment nobody's fighting). Real elapsed keeps the rates true at any beat
    // speed. First tick of a fresh DO (lastTickAt 0) uses the nominal step, and
    // an abnormal gap (a cold wake with parked sockets, before catchUp's own
    // fast-forward) is capped so it can't dump one giant appetite jump.
    mark("world");
    const sinceTick = this.lastTickAt ? now - this.lastTickAt : TICK_MS;
    this.lastTickAt = now;
    const stepMs = Math.min(sinceTick, IDLE_TICK_MS * 2); // capped real elapsed — see note above
    const tickMins = stepMs / 60_000;
    const beatMul = stepMs / TICK_MS; // 1 at the fast beat, ~7.5 at the idle beat: scales the other fixed per-2s-tick rates (rust) to wall-clock
    for (const creature of this.creatures.values()) {
      // Outside the bubble the beat doesn't reach: appetite, healing, feeding
      // and wandering all advance on the slow clock (slowEcology) instead, by
      // real elapsed time — so freezing here never starves or fattens anything,
      // it only coarsens WHEN the same arithmetic runs. (A bleed pauses frozen —
      // combat's own refugee, it resumes with the room. Rare, and kinder than
      // letting an unwatched wound tick a creature down to a corpse nobody cut.)
      if (!live(creature)) continue;
      const tmpl = world.mobTemplates.get(creature.templateId)!;
      // A fresh wound weeps: armor-ignoring damage each tick until it clots. It
      // wears a thing down but never lands the kill — your own strike does that.
      if (combatRound && creature.bleedTicks && creature.bleedTicks > 0) {
        creature.bleedTicks -= 1;
        const bd = creature.bleedDmg ?? 1;
        creature.hp = Math.max(1, Math.round((creature.hp - bd) * 100) / 100); // same rounding law as the player's wound

        if (creature.bleedTicks <= 0) { creature.bleedTicks = 0; creature.bleedDmg = 0; }
        const watcher = [...this.sessions.values()].find(
          (s) => s.roomId === creature.roomId && (s.target === creature.id || creature.target === s.pubkey),
        );
        if (watcher) this.send(watcher, `${cap(tmpl.name)} bleeds — ${bd}. (${this.condition(creature)})`);
      }
      if (ai.hungers(creature.templateId)) {
        const before = creature.hunger, added = ai.hungerRate(this, creature, false, now - tickMins * 60_000, now) * tickMins;
        creature.hunger = Math.min(HUNGER_MAX, before + added);
        hungerlog.markHunger(creature, before, added, now - stepMs, now); // for the hourly measure (hungerlog.ts)
        if (starve.starves(this, creature, tmpl, now)) continue; // six hours at full hunger (starve.ts)
        ai.digest(this, creature, now);
      } else creature.hunger = 0;
      // Time wears grudges away, each kind at its own pace (the boss never lets go).
      if (creature.grudges.length && !tmpl.is_boss) {
        const ms = ai.forgetMs(this, tmpl);
        creature.grudges = creature.grudges.filter((g) => now - g.at < ms);
      }
      // A meal starting or ending changes the picture, with no other event to carry it.
      const eatingSeen = ai.eatingShown(this, creature, now);
      const eatingWas = creature.eatingSeen ?? "";
      if (eatingSeen !== (creature.eatingSeen ?? "")) { creature.eatingSeen = eatingSeen; this.refreshRoomCtx(creature.roomId); }
      if (creature.dazedUntil) styles.shakesOff(this, creature, tmpl, now);
      // ...and so does any pose that runs out on a clock (chips.timedPose).
      const poseSeen = chips.timedPose(creature, now);
      if (poseSeen !== (creature.poseSeen ?? "")) { creature.poseSeen = poseSeen || undefined; this.refreshRoomCtx(creature.roomId); }
      ai.mealWords(this, creature, tmpl.name, eatingWas, eatingSeen, now);
      if (!creature.target) {
        // Asleep: dead to the world — no feeding, no hunting, no wandering.
        // It wakes to its own clock here; a footfall (wakeListeners), a noise
        // (combatNoise), or a blow wakes it early.
        if (creature.asleep) {
          if (now >= (creature.sleepUntil ?? 0)) {
            creature.asleep = false;
            creature.sleepUntil = undefined;
            creature.nextWanderAt = Math.min(creature.nextWanderAt, now + randInt(4000, 15_000));
          } else continue;
        }
        // A still-bleeding thing doesn't knit up; the wound has to clot first.
        if (!creature.bleedTicks) creature.hp = Math.min(tmpl.max_hp, creature.hp + CREATURE_HEAL_PER_MIN * tickMins);
        if (creature.hp >= tmpl.max_hp) quiet.wholeAgain(creature); // seated again, and the old wounds forgotten
        if (goodleave.lies(creature)) continue; // lying among the dead: nothing shows him
        // A scavenger standing on the dead eats first of all — and drags off
        // any gear left lying where a body fell.
        if (eatsCarrion(creature.templateId)) { ai.feedsOnDead(this, creature, false); if (haulsLoot(creature.templateId)) ai.scavengerScoops(this, creature); ai.mourns(this, creature, now); }
        // The hoarder does the scoop and nothing else in this block: no feeding
        // (it has no appetite — see hungers), no mourning. Just the floor.
        else if (HOARDERS.has(creature.templateId)) ai.scavengerScoops(this, creature);
        // Vermin eat the dead only to survive: a hungry rat gnaws a corpse to sate
        // (no loot-hauling, no mourning, no gorging bold — that's SCAVENGERS only).
        else if (VERMIN.has(creature.templateId)) ai.feedsOnDead(this, creature, false); // hungry only (scavengerFeeds' own gate: HUNGRY_AT for these)
        // The pale hunters feed the same way to survive — a fresh kill in their
        // stretch of dark resets the hunger that would otherwise drive them off
        // their ambush and onto your torchlight. A LONG-quiet corridor (no death
        // near) is what starves one desperate enough to come anyway. (Feed only:
        // no gear-scooping, no going bold — they're hunters, not looters.)
        // STAYS IN THE CHAIN. The `else` is the guard: nothing may take two
        // feeds in one tick, and today nothing is in two of these sets — but
        // the exclusivity is enforced HERE, not by the sets remembering to stay
        // apart. Break the chain and the day a lurker joins VERMIN it silently
        // heals twice a beat.
        else if (LURKERS.has(creature.templateId)) ai.feedsOnDead(this, creature, false);
        // A corvid works the sack on TOP of whatever it just ate — carrying is
        // not feeding, so this is deliberately its own statement and not part
        // of the chain above. Gated at the call site like its neighbours (the
        // function self-guards too, but it was the one call in this loop that
        // ran for every creature in the world, every tick).
        if (RAVEN_SCOOPERS.has(creature.templateId)) ai.ravenScoops(this, creature);
        ai.ratHoards(this, creature); // the warren rats' pile (self-guards on the rat kinds)
        // (The drowned used to feed here too, added 2026-07-26 — removed
        // 2026-07-31 when they came off the hunger clock entirely: sessile, no
        // prey map, and a carrion supply ~200x too slow to ever satisfy them.
        // See ai.hungers. The branch was gated on being hungry, so keeping it
        // would have been code that could never fire.)
        // A rat that finds you resting may decide you're warm furniture.
        ai.ratCuddles(this, creature, now);
        // The small lives: warm blood dozes off in the quiet...
        ai.naps(this, creature, now, beatMul); // rolled for the real time since the last beat, as the far world rolls it (2026-12-19)
        // ...the deer bark at a person crossing open ground under a full moon...
        ai.alarmWatch(this, creature, now);
        // ...the hyenas pad to water on their own clocks...
        ai.waters(this, creature, now);
        // ...and the unseen things shift their ambushes to where the feet go.
        ai.lurkerDrifts(this, creature, now);
        // ...and the cave's own: a kill dragged home, a lamp coming back, the bats' flight (cave.ts).
        cave.act(this, creature, now);
        // Near the white roe the followers come for you, and nothing stays in
        // its room (whiteroe.ts).
        await whiteroe.follows(this, creature, now);
        await whiteroe.makesWay(this, creature, now, (c) => ai.creatureMoves(this, c, now, "flee", !!c.hidden));
        // The cantor opens its jaw and the dead stop where they stand.
        ai.cantorSings(this, creature, now);
        // Two crawlers in one room fight for it (RAT_RIVALS).
        await ai.rivalsFight(this, creature, now);
        // The crossing's dead go through the last motion of the job they died at.
        ai.deadAtWork(this, creature, now);
        // (The lammergeier's bone drop is in beats.ts now: it drops a bone that is there.)
        // The summer people keep a flock that is not there.
        ai.ghostFlock(this, creature, now);
        // The chainman counts the chain.
        ai.chainmanCount(this, creature, now);
        // The summer people dance the last night's circle, on some nights.
        ai.summerDance(this, creature, now);
        // ...and everything else performs the one habit it has, when watched.
        if (!goodleave.atWork(creature) && !wildPlaces.busy(creature)) ai.mobHabit(this, creature, now);
        // ...and, now and then, what it is about while you stand there.
        if (!goodleave.isTownsman(creature.templateId) && !wildPlaces.busy(creature)) ai.mobPresence(this, creature, now); // they have their own business (goodleave.ts)
        // ...and the small things the animals do (beats.ts).
        beats.act(this, creature, now);
        // ...and the rag-and-bone man decides he likes the look of your pack.
        ai.hoarderCovets(this, creature, now);
        // A brood-mother swells the nest while she's left alone.
        if (BROODERS.has(creature.templateId)) ai.broodBirths(this, creature, now);
        // A thief out of its fight forgets whose straps it tried.
        if (!creature.target && creature.strapTried) creature.strapTried = undefined;
        // The bone-country remembers its dead: a hollow thing, idle with a living
        // ear near, breathes a name off the room's bloodstain.
        if (HOLLOW.has(creature.templateId)) ai.deadRemembers(this, creature, now);
        if (creature.hunger >= ai.eatsAt(creature.templateId)) ai.creatureEatsHere(this, creature, false);
        // The food web: a predator turns on weaker prey sharing its room. If it
        // strikes, that's its action this tick — it doesn't also wander.
        // A grip already taken outranks looking for a fresh one — it worries
        // what it has until that kills or slips (ai.worryPrey).
        const hunted = (await ai.worryPrey(this, creature, now)) || await ai.predation(this, creature, now)
          || await groups.holdGround(this, creature, now) // a pack wolf runs the small hunters off its ground
          || await groups.holdBody(this, creature, now) || await groups.mobEagle(this, creature, now) // the bigger one at a body; ravens push an eagle out
          || await groups.holdLand(this, creature, now) // a hunter runs rivals off its land
          || await ai.wolfTests(this, creature, now); // a fed wolf testing a lone wanderer holds its ground
        // A HELD ANIMAL IS NOT A RUNNER GETTING ITS BREATH (rome, 2026-11-09):
        // pinned in a grip it read "ready to run and not running". Its line is
        // the grip's, and the bolt branch leaves it alone.
        if (!hunted && creature.heldBy) {
          // held: worryPrey, on the holder's turn, decides how this ends
        } else if (!hunted && RUNNERS.has(creature.templateId) && ai.playerPresent(this, creature.roomId)
            && !ai.allCrouched(this, creature.roomId)) {
          // Never settles while there's someone to run from — it keeps moving,
          // room to room, and you only land a blow the tick you have it cornered.
          //
          // ...UNLESS EVERY PERSON IN THE ROOM IS ON THEIR HEELS (rome,
          // 2026-08-31). This one condition is the whole of stalking: a shape
          // down in the heather is not a man walking in, and the animal stops
          // running from it. Stand up, or swing and miss, and the posture drops
          // (dispatch's effort rule) and this line takes it away again.
          //
          // ...AND UNLESS IT HAS NOTHING LEFT (rome, 2026-09-03). Blown, it does
          // not run: it stands at bay for FLEE_WIND_MS and you finish it or you
          // let it go. Before that it slows — each room it has already given up
          // pushes the next bolt out by BOLT_TIRE_MS, so the chase visibly runs
          // down instead of ending on a wall. `chased` is what makes the wander
          // path count as the rout it is.
          if (ai.winded(creature, now)) {
            if (chance(BOLT_HOLD_ODDS)) {
              this.roomFeed(creature.roomId, pick(BOLT_HOLD).replace("{a}", cap(tmpl.name)), undefined, false);
            }
          } else if ((creature.boltAt ?? 0) <= now) {
            const spent = creature.fled ?? 0;
            await ai.creatureMoves(this, creature, now, "wander", false, true);
            // Read AFTER the move: creatureMoves may have blown it on this very
            // step, and a blown animal's next bolt is the wind clock's business,
            // not this one.
            creature.boltAt = ai.winded(creature, now) ? 0 : now + (creature.fled ?? spent) * BOLT_TIRE_MS;
          } else if (chance(BOLT_HOLD_ODDS)) {
            this.roomFeed(creature.roomId, pick(BOLT_HOLD).replace("{a}", cap(tmpl.name)), undefined, false);
          }
        } else if (!hunted && RUNNERS.has(creature.templateId) && ai.allCrouched(this, creature.roomId)) {
          // Only when the crouch is what held it — `hunted` also lands here, and
          // a deer that just ate something is not being calmed by anybody.
          ai.crouchHolds(this, creature); // it holds, and now and then it says so
        } else if (!hunted && !creature.rouseAt && creature.nextWanderAt <= now && (!bossStands(tmpl) || ai.drakeAfield(creature) !== undefined) && !BROODERS.has(creature.templateId) && (!DROWNERS.has(creature.templateId) || WALKING_DEAD.has(creature.templateId)) && !SENTINELS.has(creature.templateId) && (!AGGRESSIVE.has(creature.templateId) || ai.walksAnyway(creature)) && !ROOTED.has(creature.templateId) && !ai.waitingHere(this, creature)) {
          // Mid-wind-up (rouseAt) it holds its ground — a thing that's telegraphed
          // a lunge doesn't stroll off before it commits (keeps the thief's rob,
          // the meal-guard's spring, and the starve-lunge from fizzling out).
          await ai.creatureMoves(this, creature, now, "wander", !!creature.hidden); // a lurking lion walks unheard
        }
      }
    }

    // The far world's heartbeat: past the bubbles, time advances in slow whole
    // strides instead of beats. (First beat after a restart just stamps the
    // clock — the gap before it isn't this world's to replay.)
    mark("beasts");
    if (liveRooms && now - this.lastEcologyAt >= SLOW_ECOLOGY_MS) {
      const elapsed = this.lastEcologyAt ? Math.min(now - this.lastEcologyAt, CATCHUP_CAP_MS) : 0;
      this.lastEcologyAt = now;
      if (elapsed > 0) await this.slowEcology(now, elapsed, liveRooms);
    }

    ratnest.tick(this, now); // rats gathered long enough make a nest (ratnest.ts)
    worldwork.tick(this, now); // the creatures at their work (worldwork.ts)
    cavework.tick(this, now); // the cave's spiders silk its ways, its grubbets dig crawls (cavework.ts)
    mark("ecology");
    // The damp works on carried steel: provisional weapons and armor rust a
    // hair each tick (very slowly). Sealed gear is held out of the dungeon's
    // reach. Iterate a copy — a piece can rust through and splice itself out.
    // NO RUST IN THE GATEHOUSE, NOTHING RUSTS THROUGH IN A PACK (rome,
    // 2026-11-29, after a player's kit rusted through while they sat at the
    // fire). Behind the door, or crouched at a gate's hatch, the damp does not
    // reach what you carry at all. Out in the world a piece in the pack still
    // rusts, but stops at PACK_RUST_FLOOR: it can rust right down, never
    // through. What you wear or wield has no floor; use breaks things.
    for (const session of this.sessions.values()) {
      if (this.outOfWorld(session)) continue; // the gatehouse is dry
      let wet: number | undefined; // what you wear and wield, soaked or standing in the water (cough.rustWet), asked once and only if something worn can rust
      for (const c of [...session.items]) {
        const floorAt = c.equipped ? 0 : PACK_RUST_FLOOR;
        if (c.serial !== null) continue; // sealed: frozen whole
        const t = world.itemTemplates.get(c.itemId);
        if (!t || t.slot === "") continue; // food, keys, trophies and cigarettes keep their own clocks
        // WHAT IT IS MADE OF, not what slot it goes in (see MATERIAL_* in
        // zone-data). Stone comes out at zero and leaves the loop entirely —
        // a headstone shield is the one thing in the world the damp cannot
        // touch, and multiplying zero every tick forever is just a slower way
        // of saying so.
        const stuff = materialDamp(t.id);
        if (stuff === 0 || this.wearsTrait(session, SIG.dryPack)) continue; // SIGNATURE: the still-water shroud
        // Oiled kit barely notices the damp; pitted kit is where the next rust
        // starts. Neither is immunity — greased steel still goes, slowly.
        // Same fold-in as wear(): the template counts too, not only the roll.
        const oiled = (tag: string) => hasTrait(t, tag) || (c.rolledMap?.get(tag) ?? 0) > 0;
        const damp = oiled("greased") ? GREASED_RUST_MULT
          : oiled("pitted") ? PITTED_RUST_MULT : 1;
        if (floorAt && c.condition <= floorAt) continue; // as low as the pack lets it go
        await this.wear(session, c, t, RUST_PER_TICK * beatMul * damp * stuff * (c.equipped ? (wet ??= cough.rustWet(this, session, now)) : 1)); // wall-clock rust, not per-beat — a slow idle beat mustn't spare steel
        if (floorAt && c.condition < floorAt) c.condition = floorAt;
      }
    }

    mark("rust");
    // Players heal only on purpose: resting, or sheltered in a gatehouse
    // (bench or hatch open AT a gate — out of the world, mending). Ducking
    // aside mid-dungeon with the lockbox is hiding, not healing.
    for (const session of this.sessions.values()) {
      // Whole enough again: re-arm the wounded-swing tell so a later wounding
      // warns afresh (however you healed — rest, food, a bandage).
      if (session.woundedTold && session.hp >= session.maxHp * WOUNDED_FRACTION) session.woundedTold = false;
      this.syncExhaustion(session, now);
      const healingDue = session.healingDue ?? 0;
      session.healingDue = 0;
      const sheltered = this.outOfWorld(session); // gatehouse/gate-crouch mends; trusts inGatehouse so a flag-drift still heals
      // Rest heals wherever you're still IN REACH — including the inventory modal
      // in the dungeon, where you're crouched in the open and can be hit (just
      // like reading a map or journal). Only a gate truly takes you out of the
      // world, and there the gatehouse mends you whether you meant to rest or not.
      // Off your feet and safe, the leg gets bound and braced — the hobble mends
      // (independent of hp, so a full-health limp still clears).
      if (session.resting && !this.inCombat(session) && session.hp >= session.maxHp && !session.exhaustion?.units) {
        session.resting = false;
        this.send(session, "Your breath is steady and your wounds are closed. You rise.");
        this.sendStatus(session);
      }
      if ((session.resting || sheltered) && !this.inCombat(session) && session.hobbled) {
        session.hobbled = false;
        session.limpingSince = undefined;
        this.send(session, "Off your feet at last, you bind and brace the wounded leg. It will carry you again.");
        this.sendStatus(session);
      }
      if ((session.resting || sheltered) && !this.inCombat(session) && session.hp < session.maxHp) {
        // Resting out in a cold snap barely holds: half the ticks close
        // nothing. (The gatehouse is warm ground - see `indoors` below.)
        // Unless a rat has curled up against you: a small warm weight is REAL
        // warmth, and the cold's penalty waives while it sleeps there.
        const warmed = [...this.creatures.values()].some(
          (c) => c.cuddling === session.pubkey && c.roomId === session.roomId,
        );
        // The fire's rest: dozing INSIDE the gatehouse mends at double time —
        // warm, safe, deliberate. Standing shelter and the dungeon's cold-stone
        // rest both keep the slow rate. (And the cold never reaches the fire.)
        const byFire = session.resting && (this.outOfWorld(session) || den.hearthWarm(this, session));
        // A fleeced lining keeps the cold off your rest; a sodden one holds it
        // against you. A second fleeced piece halves it again (STACKED). And
        // the RAIN is the same thief for everyone (5c): real rain holds the
        // cold against you like a sodden coat, and the wind and the dry
        // weather after it is the drying.
        const coldMult = this.wearsTrait(session, "fleeced") ? this.ward(session, "fleeced", FLEECED_COLD_MULT)
          : (this.wearsTrait(session, "sodden") || cough.isWet(session)) ? SODDEN_COLD_MULT : 1;
        // Wind rides the cold: a rest that was already chancy is chancier.
        const inWind = events.windy(this, session.roomId);
        // THE SHELTERS (2026-09-01): a roof that holds and walls that break
        // the wind — the wayside shelter and the withy hut keep the cold and
        // the gale outside, and a rest under them closes as if it were fair.
        const restSkip = SHELTER_ROOMS.has(session.roomId) ? 0 : (inWind ? WIND_CHILL_REST_SKIP : COLD_REST_SKIP);
        // ...and the keeper's soup is the same warmth from the inside, for a while.
        const souped = (session.warmUntil ?? 0) > Date.now();
        // ...and NOT BEHIND THE DOOR AT ALL (rome, 2026-10-18). The note above
        // said coldBites never reads there, and it did: the gatehouse stands in
        // the gate room, which is open ground, so anyone inside who was not
        // dozing by the fire had the cold taking their rest through the walls.
        // The pack crouch at a gate is still out in it.
        const indoors = this.inGatehouse.has(session.pubkey) || den.hearthWarm(this, session) // ...nor by a den's lit hearth
          || campfire.warmsYou(this, session); // ...nor at a campfire
        if (!byFire && !indoors && !warmed && !souped && events.coldOnYou(this, session.roomId) && !campfire.clampWarms(this, session) && chance(restSkip * coldMult)) {
          // A silent tax is a lie: tell them, once in a while, why the rest is
          // closing nothing. (Throttled — not a line every skipped tick.)
          //
          // And NAME THE RIGHT THIEF. In wind the odds being paid are
          // WIND_CHILL_REST_SKIP (0.75), not COLD_REST_SKIP (0.5) — three rests
          // in four instead of one in two — so blaming the cold alone told a
          // man in a gale that the weaker of the two things on him was the one
          // doing it.
          const nowMs = Date.now();
          if (nowMs - (session.coldToldAt ?? 0) > 20_000) {
            session.coldToldAt = nowMs;
            this.send(session, inWind ? pick([
              "The wind finds every seam and takes the rest with it — the wound stays open.",
              "You cannot rest in this: the wind strips off whatever warmth the sitting earns you.",
              "The cold gets in on the wind, and this rest closes nothing.",
            ]) : pick([
              "The cold steals this rest from you — the wound stays open.",
              "The cold has its teeth in you: this rest closes nothing.",
              "You rest, and the cold eats what the rest would have mended.",
            ]), "amb");
          }
          continue;
        }
        // THE CHILL (rome, 2026-10-29): once it is in your chest, rest mends at
        // CHILL_MEND_MULT until you are warm. Warmth clears it on the minute (cough.ts).
        const chillMult = session.chilled && !byFire && !indoors ? CHILL_MEND_MULT : 1;
        // THE FEVER (2026-08-06). On bad ground sleep will not take: an hour
        // off your feet is worth a fraction of an hour. The answers are to
        // leave, to kill the fever rat that holds it, or to wear its grave-cloth
        // (feverrat.ts, 2026-11-01). The gate's fire is unreachable by it.
        const feverMult = events.feverBites(this, session) ? FEVER_MEND_MULT : 1;
        session.hp = Math.min(session.maxHp, Math.round((session.hp + healingDue * feverMult * chillMult) * 100) / 100);
        this.sendStatus(session);
        if (session.hp >= session.maxHp) {
          // Fully healed: save it now so a restart can't revert a finished rest.
          await this.trySavePlayer(session.pubkey, session.roomId, session.hp);
          if (session.resting && !session.exhaustion?.units) {
            session.resting = false;
            this.send(session, byFire
              ? "You come out of the doze slow and easy, the fire low beside you. You are whole."
              : session.away ? "Your wounds have closed — you are whole." : "You feel whole again, and rise.");
          } else if (sheltered) {
            this.send(session, "In the gatehouse quiet, your wounds close. You are whole.");
          } else if (session.resting) {
            // Whole, but still winded: you stay down until the breath comes back
            // too, and rise then. This used to fall through to the gatehouse's
            // line out on an open verge (rome, 2026-11-02).
            this.send(session, "Your wounds have closed. You stay down a while longer, waiting on your breath.");
          }
        }
      }
    }

    // Standing in the open rain runs a killing off your hands, a layer each
    // tick — slower than a deliberate wash at the water, but it finds you
    // wherever the sky is open (rome: blood washes in the rain). Runs whether
    // or not you're fighting; the sky doesn't wait for a lull.
    for (const session of this.sessions.values()) {
      // A hand held out at something that has walked off is worse than no
      // posture at all — the room would go on telling people you were pointing
      // at a hind that left. Checked on the world's beat, dropped on its own,
      // and checked at the fire too: somebody you had a hand toward may have
      // stepped back out through the door.
      if (session.pose === "point" && !verbs.pointStillThere(this, session)) {
        verbs.dropPoint(this, session, (line) => this.outOfWorld(session)
          ? gate.gatehouseFeed(this, line, session.pubkey)
          : this.roomFeed(session.roomId, line, session.pubkey, false));
      }
      if (this.outOfWorld(session)) continue;
      if (events.raining(this, session.roomId)) pvp.rainThinsBlood(this, session);
    }

    // THE OLD "saves" MARK COVERED ALL OF THIS (2026-11-05): beats of 8-14s were
    // logged as saves while the span also held every creature's turn, the slow
    // ecology, rust and mending. Each now has its own name, so a slow beat says
    // which part waited.
    mark("mend");
    // Flush every live session's mutable state (hp, room) to D1 on a slow clock,
    // so a DO restart — a deploy or a Cloudflare eviction — is a reconnect blip,
    // not a revert. Combat/move/eat already write through; this catches the
    // in-memory-only heals (chiefly rest) that would otherwise vanish on the
    // next cold start and snap a rested player back to stale HP.
    // CONCURRENT, not sequential (2026-08-22): the old loop awaited one D1
    // round-trip per player, so a full zone paid 10-20 stacked awaits in one
    // beat. The writes are per-player and independent; the beat now waits for
    // the slowest, not the sum.
    if (now - this.lastFlushAt >= FLUSH_INTERVAL_MS) {
      this.lastFlushAt = now;
      await Promise.all([...this.sessions.values()].map((s) => this.flushPlayer(s, now)));
    }
    // Every beat, not just every flush: a lost save must not survive long
    // enough for a hibernation wake to rebuild the player from the stale row.
    await this.drainDirtySaves();
    mark("saves");

    // The dungeon breathes: an idle wanderer catches a line of atmosphere now
    // and then, drawn from where they stand. Never in a fight, never at the
    // bench, and never faster than the cooldown — quiet, not chatter.
    for (const session of this.sessions.values()) {
      // The gatehouse breathes too — its own quiet, warm pool. (Crouched over a
      // lockbox mid-dungeon you're still outside: the weather finds you there.)
      const inGatehouse = this.outOfWorld(session);
      if ((session.away && !inGatehouse) || this.inCombat(session)) continue;
      // Behind the door, the keeper talking outranks the room's own quiet: he
      // is the one thing in here actually saying something, and a line of the
      // region's story and the fire settling must never land on the same
      // breath. Which story is which door you came in by (lore.keeperTells).
      // And it takes the room's turn with it (rome, 2026-10-18): the story
      // resets the same clock the fire and the shutter wait on, so nothing
      // in here speaks within three minutes of him.
      if (inGatehouse && lore.keeperTells(this, session, now)) { session.lastAmbientAt = now; continue; }
      // THE WANDERER'S OWN HABITS, and the treasures'. These are SIBLINGS of the
      // room's breath, never passengers on it — the two used to sit under the
      // ambient send, which meant a habit could only ever fire on a beat the
      // room had already spoken, arriving welded to the back of a weather line
      // in the same voice. That is the exact thing the keeper's guard above
      // exists to prevent, and it also quietly divided the rate by thirty-three:
      // 0.03 was not 3% of a beat, it was 3% of the ambience's 2.7 minutes, so
      // a body performed its tells once every ninety minutes and the quirks
      // never fired at all. Up here the dials mean what they say, and a habit
      // takes the beat instead of sharing it — the room keeps its peace when
      // your body is the one talking.
      if (!inGatehouse && now - session.habitAt >= HABIT_COOLDOWN_MS && chance(HABIT_ODDS)) {
        const habit = this.drawHabit(session);
        if (habit) {
          session.habitAt = now;
          session.habitLine = habit.line;
          this.send(session, habit.line, "amb");
          if (habit.room) this.roomFeed(session.roomId, habit.room.replace("{name}", session.name), session.pubkey, false);
          continue;
        }
      }
      if (!inGatehouse && now - session.quirkAt >= QUIRK_COOLDOWN_MS && chance(QUIRK_ODDS)) {
        const quirk = this.drawQuirk(session);
        if (quirk) {
          session.quirkAt = now;
          this.send(session, quirk, "amb");
          continue;
        }
      }
      // The gatehouse keeps its own, slower clock: it's a room where people sit
      // and talk, and the walls shouldn't keep interrupting them.
      const cool = inGatehouse ? GATEHOUSE_AMBIENT_COOLDOWN_MS : AMBIENT_COOLDOWN_MS;
      const odds = inGatehouse ? GATEHOUSE_AMBIENT_ODDS : AMBIENT_ODDS;
      if (now - session.lastAmbientAt < cool) continue;
      // A STEADY ROOM (rome, 2026-10-18): the roll alone has a long tail, and
      // a gatehouse that goes quiet for nine minutes and then speaks twice
      // reads as broken, not slow. Past the ceiling the line comes regardless,
      // so the room keeps a 3-5 minute breath.
      if (!(inGatehouse && now - session.lastAmbientAt >= GATEHOUSE_AMBIENT_CEILING_MS) && !chance(odds)) continue;
      const line = inGatehouse
        ? gate.gatehouseAmbient(this, session.lastAmbientLine, session.roomId)
        : this.ambientLine(session.roomId, session.lastAmbientLine, this.carriesLight(session));
      if (!line) continue;
      session.lastAmbientAt = now;
      session.lastAmbientLine = line;
      this.send(session, line, inGatehouse ? "amb" : heardAs(line)); // tagged so the client's tutorial can hush the weather
    }

    ai.hearthDraws(this, now); // a den's fire after dark pulls on the hungry next door
    den.fillButts(this, now);  // the rain off a den roof fills its butt
    await body.sweep(this, now); // a stiffened body past its hold lets go (body.ts)
    rising.tick(this, now);      // the dead that only seemed to fall get up (rising.ts)
    ratking.roll(this, now);     // about once a day, a rat king comes to the warrens (ratking.ts)
    whiteroe.roll(this, now);    // about once a day, a white roe comes into the wood (whiteroe.ts)
    cough.tick(this, now);       // the drowned's water, a chill, smoke: what sets you coughing (cough.ts)
    light.keepFlames(this, now); // every flame in hand, saved where a deploy cannot put it out
    this.applyRot(now, false);
    this.rustFloors(now, false); // and the slower drain, on gear, which nothing else touches
    this.sweepSpoiledHearts(now, false);
    // Every armStrayDecay caller is an EVENT (a drop, a throw, a spill), so a
    // pile that predates its timers would sit there forever with nothing to
    // arm it — exactly the undercroft's 11 torches, which accumulated while
    // spawn floors were wholly exempt. Sweeping the floors the world is
    // already holding costs a filter over the few rooms that have any items,
    // and guarantees a historical pile drains without waiting on a passer-by.
    // THE HOLLOW YEW (2026-09-01) keeps what is put in it — the tree is the
    // world's dead-drop, and the decay sweep has no business in it.
    for (const roomId of this.ground.keys()) {
      if (roomId === YEW_ROOM) continue;
      this.armStrayDecay(roomId);
    }
    this.applyRegrow(now, false);
    ai.applyArrivals(this, now, false);
    const standing = ai.scheduleArrivals(this, now);
    herds.tick(this, now, false, standing); // the land holds the animals (herds.ts)
    this.activity.herdTicks++;
    conditions.tick(this, now, false); // and what is going on in each region (conditions.ts)
    // THE PASSAGE: the summit's animal leaves its mountain on the shadow and
    // hunts the world. Once a tick and world-level, not per creature — it is
    // one animal doing one thing to every band at once (ai.drakePassage).
    ai.drakePassage(this, now);
    ai.rangePack(this, now); // the coyotes go where the world is fullest
    await verbs.recordCensus(this, now); // an hourly reading of every count, for the census's trend
    // While the deep door is SEALED, the deep coughs one of its own up into the
    // shallows on a slow clock — the world minting the corpse-key. Once someone's
    // heart opens the door (or the King's death re-seals it), the clock just idles.
    if (!this.openDoors.has(DEEP_DOOR_KEY)) {
      if (this.nextSurfaceAt === 0) this.nextSurfaceAt = now + SURFACE_INTERVAL_MS; // start the clock the first sealed tick
      else if (now >= this.nextSurfaceAt) {
        ai.surfaceDeepKin(this, now);
        this.nextSurfaceAt = now + SURFACE_INTERVAL_MS + randInt(0, SURFACE_INTERVAL_MS / 2); // jittered, so it's never on a countable beat
      }
    } else {
      this.nextSurfaceAt = 0; // door's open — reset so a fresh seal starts a fresh clock
    }
    this.pruneTraces(now);
    this.pruneExpired(now);
    this.syncCombatCtx();
    await this.checkpointPlayers();
    for (const s of this.sessions.values()) if (s.exhaustion) this.sendStatus(s);

    // Batch the tick's disk flush: the sim ticked (creatures acted this beat),
    // but writing the delta every 2s is what runs up rows_written. Flush the
    // ambient churn at most every TICK_SIM_FLUSH_MS; whatever changed since the
    // last flush lands in one write (the delta captures it all). Player-driven
    // saves already persisted immediately from their own handlers, so this only
    // delays ambient world state — bounded by the interval, re-simmable on crash.
    // The simDirty flag (2026-08-22) pulls the flush forward when a command
    // marked the sim: the hot paths no longer serialize per keystroke, and the
    // whole world still lands within one TICK_SIM_FLUSH_MS of the last change.
    if (this.shouldFlushSim(now)) {
      await this.persist();
      this.lastTickFlushAt = now;
      mark("persist");
    }
    // Put parked souls to sleep: a socket silent past IDLE_TIMEOUT_MS isn't a
    // player, it's a meter running — its connection alone keeps the alarm
    // chain billing rows. The close runs the normal leave path (webSocketClose
    // -> onLeave), so a body mid-fight still stands linkdead: sleep is never
    // an escape hatch. Bodies already linkdead are the tick's own affair.
    for (const session of [...this.sessions.values()]) {
      if (session.linkdeadUntil) continue;
      if (now - session.lastActiveAt < IDLE_TIMEOUT_MS) continue;
      // A socket that vanished without a close never answers the close below, and
      // its session stood in the world for good (B49): a minute on, it leaves anyway.
      if (session.idleClosedAt !== undefined) {
        if (now - session.idleClosedAt >= 60_000 && this.sessions.get(session.pubkey) === session) await this.onLeave(session).catch(() => {});
        continue;
      }
      session.idleClosedAt = now;
      this.send(session, "You drift where you stand, and the Door sets you gently down. (idle — reconnect anytime)");
      try { session.ws.close(1000, "idle"); } catch {}
    }
    await this.ensureAlarm();
    mark("alarm");
    const spent = Date.now() - t0;
    this.memory.ticks++;
    if (sinceTick < IDLE_TICK_MS / 2) this.memory.fastTicks++;
    this.memory.maxTickMs = Math.max(this.memory.maxTickMs, spent);
    if (Date.now() >= this.memory.nextMinute) this.logMemory("minute");
    hungerlog.logHunger(this, Date.now(), BUILD_ID); // how long the hungry stay hungry, hourly (hungerlog.ts)
    if (spent >= TICK_SLOW_LOG_MS) console.log("SLOWTICK " + spent + "ms " + marks.join(" "));
  }

  // One atmosphere line for where you stand: a signature room's own pool if it
  // has one, else the region it belongs to (the gates, the flooded deep, or the
  // ring between). Meant to grow - add lines to AMBIENCE / ROOM_AMBIENCE freely.
  private ambientLine(roomId: string, avoid?: string, lit?: boolean): string | null {
    // Never the same breath twice running. Every pool holds at least two lines,
    // so dropping the last one always leaves something to say; the fallback is
    // there only so a one-line pool could never fall silent forever.
    const draw = (pool: string[]): string | null => {
      if (!pool.length) return null;
      const fresh = pool.filter((l) => l !== avoid);
      const from = fresh.length ? fresh : pool;
      return from[randInt(0, from.length - 1)];
    };
    // A sky doing something outranks the standing pools (rain drums, mud pulls).
    // The weather's passing line wears the lore look too (rome, 2026-11-08), as
    // the weather line in the room's words does: marked here, drawn by the page.
    const said = events.eventAmbient(this, roomId);
    const sky = said ? LORE_LINE + said : null;
    if (sky) return sky === avoid ? null : sky; // weather repeating itself just holds its tongue a beat
    // ...and then whatever the ground is going through (conditions.ts).
    const going = conditions.ambient(this, roomId);
    if (going && going !== avoid) return going;
    // (a room's line that needs the sun out waits for it: SUN_LINES)
    const own = ROOM_AMBIENCE[roomId]?.filter((l) => !SUN_LINES.has(l) || events.sunOut(this, roomId));
    if (own?.length) return draw(own);
    // No voice of its own — the band speaks. But if YOU carried light into a
    // room the dark has kept, sometimes it's the dust your flame just woke,
    // instead (never in a room that already has its own atmosphere to lose).
    if (lit && this.isDark(roomId) && chance(MOTES_ODDS)) {
      const m = draw(MOTES);
      if (m && m !== avoid) return m;
    }
    // A REGION SPEAKS AS ITS QUARTER, NOT AS ITSELF (2026-08-06, generalised
    // 2026-08-10). Was keyed on WOOD_QUARTERS, so the layer the wood was given
    // could never reach the east road or the Crossing however many quarters
    // they declared. MAP_QUARTERS is the table that holds all of them, and a
    // region with no pool for its quarter falls straight through to its band
    // exactly as before — so this costs nothing anywhere it is not wanted.
    //
    // The original argument, which applies harder to the Crossing than it ever
    // did to the wood: 170 rooms
    // shared one ten-line regional pool — a line per seventeen rooms — so the
    // biggest region in the game was also the one that repeated itself fastest
    // and told you least about where you were standing. A quarter (detail.ts)
    // is a real place inside the wood with its own voice; it sits between the
    // room's own pool and the band's, so a signature room still wins and the
    // wood at large stops sounding like one undifferentiated green mass.
    const quarter = MAP_QUARTERS[roomId];
    if (quarter) {
      const q = draw(QUARTER_AMBIENCE[quarter] ?? []);
      if (q) return q;
    }
    const voice = voiceOf(roomId); // the forest, the lake, the quarry and the mine up the north road
    if (voice) return draw(PLACE_VOICES[voice]!);
    // A region with no pool of its own simply has nothing to say — better a
    // quiet band than the dungeon's drips leaking into a wood. Add lines to
    // AMBIENCE and it starts breathing.
    return draw(AMBIENCE[this.regionOf(roomId)] ?? []);
  }

  // THE WANDERER'S OWN HABITS (2026-08-29). The body's tells, drawn from
  // where the wanderer stands - the same conditional pools the mob habits
  // use, pointed at the player. Avoids repeating the last line, so the same
  // tell never lands twice in a row.
  private drawHabit(session: Session): { line: string; room?: string } | null {
    const pool: { line: string; room?: string }[] = [...HABITS];
    if (!this.outOfWorld(session) && OUTDOOR_ROOMS.has(session.roomId)) {
      pool.push(...HABIT_SKY);
      if (isNight()) pool.push(...HABIT_NIGHT);
    }
    if (this.roomHasFirekeeper(session.roomId) || this.roomLit(session.roomId)) pool.push(...HABIT_FIRE);
    if (DEEP_ROOMS.has(session.roomId)) pool.push(...HABIT_DEEP);
    if (WARRENS_ROOMS.has(session.roomId)) pool.push(...HABIT_GRAVES);
    const avoid = session.habitLine;
    const fresh = pool.filter((h) => h.line !== avoid);
    return pick(fresh.length ? fresh : pool);
  }

  // Where a treasure's quirk may perform - the item's own nature meeting the
  // world that made it. Every one of these is a place the item's text already
  // claims; the code only lets it happen.
  private quirkWhere(session: Session, where: string): boolean {
    const room = session.roomId;
    switch (where) {
      case "bell": return events.bellOpen(this);
      case "water": return this.regionOf(room) === "crossing";
      case "keep": return events.keepRoom(this, room);
      case "snow": return events.snowed(this, room);
      case "warrens": return WARRENS_ROOMS.has(room);
      case "mountain-night": return this.regionOf(room) === "mountain" && isNight();
      case "crossing": return this.regionOf(room) === "crossing";
      default: return false;
    }
  }

  private drawQuirk(session: Session): string | null {
    const candidates: string[] = [];
    for (const q of TREASURE_QUIRKS) {
      const held = session.items.some((c) => c.itemId === q.item && (!q.worn || c.equipped));
      if (held && this.quirkWhere(session, q.where)) candidates.push(...q.lines);
    }
    return candidates.length ? pick(candidates) : null;
  }

  // ---- creature behavior (shared by live tick and catch-up) ----













  // ---- traces: the world's memory ----

  // Returns the trace as it was laid - a COPY of the one passed in (the mud's
  // stamp is added to it), so anything that must find it again later keeps this.
  public addTrace(roomId: string, trace: Trace): Trace {
    let list = this.traces.get(roomId);
    if (!list) { list = []; this.traces.set(roomId, list); }
    // Mud remembers: a print pressed into rain-wet ground reads fresh far
    // longer (the future-dated stamp rides the aging traces already do).
    trace = { ...trace, at: trace.at + events.mudDeepens(this, roomId, trace.kind) };
    if (trace.kind === "passage") {
      // One set of footprints per room; new passage refreshes it.
      const i = list.findIndex((t) => t.kind === "passage");
      if (i !== -1) list.splice(i, 1);
    }
    if (trace.kind === "track") {
      // One set of prints per kind of animal per room, the freshest (clues.ts).
      const i = list.findIndex((t) => t.kind === "track" && t.id === trace.id);
      if (i !== -1) list.splice(i, 1);
    }
    if (trace.kind === "drip") {
      // One trail per room, refreshed — a bleeder pacing a room doesn't stack
      // twelve trails and shove the older story out of the cap.
      const i = list.findIndex((t) => t.kind === "drip");
      if (i !== -1) list.splice(i, 1);
    }
    if (trace.kind === "carve") {
      const carvings = list.filter((t) => t.kind === "carve");
      if (carvings.length >= CARVE_CAP) {
        // The wall is full; the oldest words wear away.
        const oldest = carvings.reduce((a, b) => (a.at < b.at ? a : b));
        list.splice(list.indexOf(oldest), 1);
      }
    }
    list.push(trace);
    // A BODY IS NOT PUSHED OUT BY TRACKS (rome, 2026-11-07: a body went from the
    // picture as an animal walked in to eat it - its prints were the thirteenth
    // thing in the room). The dead stay until they are eaten or rot, like words.
    while (list.length > TRACE_CAP) {
      const i = list.findIndex((t) => t.kind !== "carve" && !CORPSE_TRACES.has(t.kind));
      if (i === -1) break;
      list.splice(i, 1);
    }
    return trace;
  }

  private pruneTraces(now: number): void {
    // Every beat asks this of every room and most have nothing to let go, so
    // the list is only remade for a room where something has faded (2026-12-24).
    const lies = (t: Trace, roomId: string) => now - t.at < (TRACE_LIFE_MS[t.kind] ?? 0) && !events.snowCovers(this, roomId, t, now)
      && !(t.meat === 0 && now > (t.eatenTill ?? 0) + PICKED_CLEAN_MS);
    this.traces.forEach((list, roomId) => {
      // FRESH SNOW COVERS THE RECORD (5d): the mountain under snow lets its
      // prints go twice as fast — the season hides what walked it.
      // Any ground under snow, not the mountain alone (2026-12-18), and for as long as it
      // lay, though it melted while nobody was on (events.snowCovers).
      // ...and a body picked clean goes once its last meal is done (ai.scavengerFeeds).
      let i = 0;
      while (i < list.length && lies(list[i], roomId)) i++;
      if (i && i === list.length) return;
      const alive = list.filter((t) => lies(t, roomId));
      if (alive.length === 0) this.traces.delete(roomId);
      else this.traces.set(roomId, alive);
      if (list.some((t) => t.meat === 0 && !alive.includes(t))) this.refreshRoomCtx(roomId); // the picture lets it go too
    });
  }

  // Evidence, rendered fuzzily by age - the reader does the detective work.
  private traceLines(roomId: string, now: number): string[] {
    const list = this.traces.get(roomId);
    if (!list || list.length === 0) return [];
    const lines: string[] = [];
    // Evidence reads the ground it lies on (flavor audit): a pool of blood in
    // the wood is not "on the stones", and a carving is not always in a wall.
    const region = this.regionOf(roomId);
    const ground = groundWord(region, roomId);
    const carvings = list.filter((t) => t.kind === "carve" && now - t.at < TRACE_LIFE_MS.carve);
    // The round's sign (graze, lie) is common and quiet: it is read after
    // everything else, so a herd's comings and goings never push a kill out
    // of the three things the ground has to say.
    const quiet = (t: Trace) => (t.kind === "graze" || t.kind === "lie" ? 1 : 0);
    const live = list
      .filter((t) => t.kind !== "carve" && now - t.at < (TRACE_LIFE_MS[t.kind] ?? 0))
      .sort((a, b) => quiet(a) - quiet(b) || b.at - a.at);
    // TWO KILLS OR MORE ARE ONE LINE THAT SAYS HOW MANY (rome, 2026-10-28: a
    // fresh kill and an old one read as the same thing said twice). Every kill
    // still on the ground is counted, fresh told from old, and the line takes
    // one of the ground's three places however many there are.
    const kills = live.filter((t) => t.kind === "blood" && t.prey && !t.sick);
    const killLine = kills.length > 1;
    // The newest kill holds the line's place among the signs; the others fold into it.
    const rest = (killLine ? live.filter((t) => !kills.includes(t) || t === kills[0]) : live).slice(0, 3);
    for (const t of rest) {
      if (killLine && t === kills[0]) {
        const fresh = kills.filter((k) => now - k.at < 3_600_000).length, old = kills.length - fresh;
        const num = (k: number) => ["no", "one", "two", "three", "four", "five", "six"][k] ?? "many";
        const mixed = mixedKillsLine(kills, now, ground, num);
        if (mixed) { lines.push(mixed); continue; }
        const k = num(kills.length);
        lines.push(fresh === kills.length ? killPick(KILL_MANY_FRESH, kills[0].at, roomId)(k, ground)
          : fresh === 0 ? killPick(KILL_MANY_OLD, kills[0].at, roomId)(k, ground)
          : killPick(KILL_MANY_MIXED, kills[0].at, roomId)(k, num(fresh), num(old), ground, old === 1));
        continue;
      }
      const age = now - t.at;
      // WHAT KIND OF DEATH, NOT WHOSE (rome, 2026-10-25: don't get too specific).
      // A body nothing touched reads as one; a predator's kill, eaten where it
      // fell, reads as one. Neither says what it was or what did it.
      if (t.kind === "blood" && t.sick) {
        if (age < 3 * 3_600_000) lines.push(`Something lay down on ${ground} here and died, and nothing has been at it. There is no wound, and hardly any blood.`);
        else lines.push("Something died here without a mark on it, a while ago.");
      } else if (t.kind === "blood" && t.prey) {
        lines.push(killPick(age < 3_600_000 ? KILL_ONE_FRESH : KILL_ONE_OLD, t.at, roomId)(ground));
      } else if (t.kind === "graze") {
        if (age < 3_600_000) lines.push("The ground here has been grazed, and not long since: cropped short, trodden, and dunged.");
        else lines.push("Old grazing sign: the turf cropped and the droppings gone dry.");
      } else if (t.kind === "lie") {
        if (age < 3_600_000) lines.push("A flattened lie in the cover, the stems still pressed down, where something bedded and got up again.");
        else lines.push("A flattened lie where something bedded down, a while back.");
      } else if (t.kind === "blood") {
        if (age < 10 * 60_000) lines.push(`Fresh blood pools on ${ground} — something died here moments ago.`);
        else if (age < 3_600_000) lines.push(`Blood on ${ground}, still wet.`);
        else lines.push(`A drying bloodstain darkens ${ground}.`);
      } else if (t.kind === "drip") {
        // The walking wound: something crossed this room bleeding. The trail
        // never says WHO — you follow it to find out.
        if (age < 10 * 60_000) lines.push(`A trail of blood drops crosses ${ground}, bright and fresh — something wounded passed through, and not long ago.`);
        else lines.push(`A dotted line of blood, going dark, crosses ${ground} — something wounded passed this way.`);
      } else if (t.kind === "remains") {
        const own = notBone.left(t.id, age < 3 * 3_600_000);
        if (own) lines.push(own);
        else if (age < 10 * 60_000) lines.push(`Broken remains litter ${ground}, still settling.`);
        else if (age < 3 * 3_600_000) lines.push("Broken remains lie scattered here.");
        else lines.push("Old remains, long picked over.");
      } else if (t.kind === "scraps") {
        if (age < 3_600_000) lines.push(`Fresh gnawed scraps litter ${ground}.`);
        else lines.push("Gnawed scraps rot quietly where they fell.");
      } else if (t.kind === "rest") {
        if (age < 3_600_000) lines.push(pick(REST_TRACE[wordsOf(roomId, region) as Region] ?? REST_TRACE.upper!));
        else lines.push("Someone rested here, a while back.");
      } else if (t.kind === "track") {
        lines.push(clues.trackLine(t, age));
      } else if (t.kind === "den") {
        // A bear's bed in a cave it has given up (mig 319), read by its age.
        if (age < 6 * 3_600_000) lines.push("A bear has lain up here, and not long since: the bracken bed is pressed flat and still smells of it, and the claw marks are pale and new.");
        else if (age < 36 * 3_600_000) lines.push("Old bear sign: a trodden bed of bracken gone flat and dry, dung darkening by it, and claw marks scored deep.");
        else lines.push("A bear used this place a while ago. The bed has sprung back; the claw marks have not.");
      } else if (t.kind === "passage") {
        if (LAKE_ROOMS.has(roomId)) continue; // a boat leaves no prints
        lines.push(passageLine(this, roomId, region, age));
      }
    }
    for (const t of carvings.sort((a, b) => a.at - b.at)) {
      const age = now - t.at;
      const wear = age < 3_600_000 ? ", the marks fresh" : age > 7 * 24 * 3_600_000 ? ", half-worn" : "";
      lines.push(`"${t.words}" is scratched into ${carveMedium(region, roomId)}${wear}.`);
    }
    return lines;
  }

  // Food left on the floor goes foul on its own clock.
  private applyRot(now: number, silent: boolean): void {
    this.rot = this.rot.filter((r) => {
      // Gate-smokehouse cures live in `rot` for the free persistence but never
      // touch a floor — they're collected lazily at the gate (cureAtGate). Keep
      // them regardless of maturity; the owner's visit is what resolves them.
      if (r.kind === "gatecure" || r.kind === "dencure") return true;
      if (r.at > now) return true;
      const here = this.ground.get(r.roomId) ?? [];
      const idx = here.indexOf(r.itemId);
      if (idx !== -1) {
        here.splice(idx, 1);
        // A stamp with no item is a ghost (2026-08-22): groundFreshAt only ever
        // let go through scavenger scoops, so anything that ROTTED off the floor
        // left its freshness stamp behind for the life of the world, and every
        // scoop since has been skipping over a corpse. The rot is the item's
        // true exit — its stamp goes with it.
        this.groundFreshAt.delete(`${r.itemId}@${r.roomId}`);
        // The rot clock run backward: raw meat hung in the smokehouse racks has
        // cured through. The raw is gone from the floor; its keeping form takes
        // its place, hanging there for whoever's hand comes for it (yours, if you
        // beat the scavengers and the other delvers back to it).
        if (r.kind === "cure") {
          const out = CURE_RECIPES[r.itemId] ?? "smoked-haunch";
          here.push(out);
          this.stampFresh(r.roomId, out);
          if (!silent) {
            this.roomFeed(r.roomId, `On the smoke-racks, ${this.world!.itemTemplates.get(out)?.name ?? "a haunch"} has cured through — gone black and hard, and keeping now.`, undefined, false); // housekeeping — off the relay; names what actually cured (fish cure here too since 119)
            this.refreshRoomCtx(r.roomId);
          }
          return false;
        }
        // A crumbling rock leaves nothing — no scraps trace (that lures
        // scavengers), no "gone foul" (it didn't rot, it's just rubble again).
        // A sodden torch goes the same quiet way: the damp took the pitch.
        if (r.kind === "crumble" || r.kind === "sodden" || r.kind === "wilt") {
          if (!silent) {
            this.roomFeed(r.roomId,
              r.kind === "sodden" ? "A torch left on the wet stone has drunk the damp — rag and black sludge now, no light left in it."
              : r.kind === "wilt" ? (WILT_LINES[r.itemId] ?? WILT_LINES.bloodwort!)
              : "A loose rock, kicked among the rubble, is lost in it.", undefined, false); // housekeeping — off the relay
            this.refreshRoomCtx(r.roomId);
          }
        } else {
          this.addTrace(r.roomId, { kind: "scraps", at: r.at });
          if (!silent) {
            const t = this.world!.itemTemplates.get(r.itemId);
            this.roomFeed(r.roomId, `${cap(t?.name ?? "something")} has gone foul.`, undefined, false); // housekeeping stays off the relay
            this.refreshRoomCtx(r.roomId);
          }
        }
      }
      return false;
    });
  }

  // The world's own regrowing rows, counted once per wake and keyed
  // "itemId@roomId". groundSpawns is static for the life of a world load, so
  // re-filtering all ~317 of it inside a per-tick, per-room, per-kind loop was
  // pure repetition. Built lazily: the first sweep after a world load pays for
  // it, every sweep after that is a Map hit.
  private spawnKeptMemo?: Map<string, number>;
  private spawnKeptCount(): Map<string, number> {
    if (!this.spawnKeptMemo) {
      const m = new Map<string, number>();
      for (const g of this.world!.groundSpawns) {
        if (!g.regrows) continue;
        const k = `${g.item_id}@${g.room_id}`;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      this.spawnKeptMemo = m;
    }
    return this.spawnKeptMemo;
  }

  // The one stray-decay sweep for EVERY growing consumable (rome, 2026-07-17,
  // generalizing the rock/torch laws): call it wherever a renewable thing can
  // pile onto a floor the world didn't grow it on - a drop, a throw, a body's
  // spill, a thief's spill. For each consumable in STRAY_DECAY it skips the
  // floors where that thing is the world's OWN regrowing spawn (the reliable
  // supply is left alone) and, anywhere else, arms enough spoil-timers to
  // eventually take EVERY stray copy lying here off the floor (never more timers
  // than copies, so none are wasted). This is the drain that stops the reliable
  // rock/torch/physic from only ever accumulating. Cheap; a no-op unless a stray
  // is actually present. Add a growing consumable to STRAY_DECAY and it's covered.
  public armStrayDecay(roomId: string): void {
    const floor = this.ground.get(roomId);
    if (!floor || !floor.length) return;
    for (const itemId in STRAY_DECAY) {
      if (!Object.hasOwn(STRAY_DECAY, itemId)) continue;
      const d = STRAY_DECAY[itemId];
      // The world's OWN copies are exempt — but only that many. This used to
      // skip the room entirely, which made a spawn floor immortal: the
      // undercroft grows a torch, so every torch ever dropped there could
      // never rot, and the pile only grew (rome, 2026-07-30: 11 on one floor).
      // Protect one copy per regrowing spawn row and let every stray above
      // that spoil like it would anywhere else.
      // A wandering rock is the world's own copy too, even though no row says so
      // — without this the ruin would hand you a rock and then crumble it back
      // into the rubble as if a player had left it lying.
      // PRESENCE FIRST. The header promises this is a no-op unless a stray is
      // actually present, and it was not: `kept` was computed before anything
      // asked whether the room holds one of these at all. This sweep runs over
      // every floor in the world every tick, so those four filters over the
      // whole spawn table were being paid ~300 rooms x 4 kinds a tick for the
      // ~5% of (room, kind) pairs that could ever do anything. Count the floor
      // first — it is an array of a handful of ids — and leave early.
      let here = 0;
      for (let i = 0; i < floor.length; i++) if (floor[i] === itemId) here++;
      if (!here) continue;
      const key = `${itemId}@${roomId}`;
      const kept = (this.spawnKeptCount().get(key) ?? 0) + (this.roamed.has(key) ? 1 : 0);
      const n = here - kept;
      if (n <= 0) continue;
      let pending = 0;
      for (const r of this.rot) if (r.kind === d.kind && r.roomId === roomId && r.itemId === itemId) pending++;
      for (let i = pending; i < n; i++) {
        this.rot.push({ itemId, roomId, at: Date.now() + randInt(d.min, d.max), kind: d.kind });
      }
    }
  }

  // THE GROUND TAKES IT (rome, 2026-08-27, on a gate floor sixteen pieces deep:
  // gear should be degrading out of the floor). Loose gear loses condition on
  // the wall clock wherever it lies, and at zero it is gone. This is the drain
  // the world never had: STRAY_DECAY covers four growing consumables, so a
  // dropped blade was immortal and a gate floor could only ever grow.
  //
  // Charged off ELAPSED TIME, never per-call, which is what lets the two callers
  // differ: the live tick sweeps at most once a minute, and catchUp charges a
  // whole offline gap in a single pass. The law is linear in time, so both land
  // on the same number. FLOOR_RUST_PER_HOUR is the whole dial.
  private rustFloors(now: number, silent: boolean): void {
    if (!this.lastFloorRustAt) { this.lastFloorRustAt = now; return; } // first call just starts the clock; the gap before it isn't ours to charge
    const elapsed = Math.min(now - this.lastFloorRustAt, CATCHUP_CAP_MS);
    if (elapsed < FLOOR_RUST_STEP_MS) return; // a floor sweep is cheap, but not 30 times a minute
    this.lastFloorRustAt = now;
    finds.rustOwn(this, now, silent); // the world's own pieces, which owe a refill when they go
    const amount = (elapsed / 3_600_000) * FLOOR_RUST_PER_HOUR;
    if (amount <= 0) return;
    // THE WORLD'S OWN STOCK IS COUNTED APART: every ground_spawns copy, and
    // every wandered one. A renewal is armed by a hand taking the piece, or by
    // finds.rustOwn when it rusts away; drained here it would arm nothing, and
    // the floors would strip themselves one room at a time.
    const green = worldwork.verdigrisRooms(this); // steel goes green where the verdigris-thing stands (worldwork.ts)
    for (const [roomId, floor] of [...this.ground]) {
      if (roomId === YEW_ROOM) continue; // the tree keeps what is put in it
      if (!floor.length) continue;
      // SLOT GEAR ONLY — the things whose condition genuinely means wear, which
      // is narrower than isGear(): a lantern's is a fuel gauge. The hammerstone
      // and the longbrand do have a slot, so they are left out by name
      // (FLOOR_KEEPS): the world puts out one or two a day by its own dice, and a
      // stone's condition is the latches left in it.
      const counts = new Map<string, number>();
      for (const id of floor) {
        if (!this.world!.itemTemplates.get(id)?.slot || FLOOR_KEEPS.has(id)) continue;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      let changed = false;
      for (const [itemId, n] of counts) {
        const strays = n - finds.ownHere(this, `${itemId}@${roomId}`, itemId, roomId);
        if (strays <= 0) continue;
        const t = this.world!.itemTemplates.get(itemId);
        if (!t) continue;
        const key = `${itemId}@${roomId}`;
        // Un-stamped gear rolls the scavenged condition a pickup would have given
        // it anyway (verbs.cmdTake), so a piece starts rusting from where it
        // actually stands rather than from a free 100.
        const before = this.groundCond.get(key) ?? rollGearCondition(t.slot, false);
        // THREE DECIMALS, not the shelf's one. rustShelf can round hard because it
        // charges a whole stay in a single subtraction; this charges a minute at a
        // time, a third of a point and less for a tempered or greased piece, and
        // rounding that hard would bill well off what the dial says.
        const corroding = green.has(roomId) && isMetal(itemId);
        const bite = amount * (corroding ? worldwork.VERDIGRIS_FLOOR_MULT : 1);
        const ruined = (): void => {
          const idx = floor.indexOf(itemId);
          if (idx !== -1) { floor.splice(idx, 1); changed = true; }
          if (silent) return;
          if (corroding) this.roomFeed(roomId, `${cap(t.name)}, left lying where the verdigris-thing has been, has bloomed green and flaked away to nothing.`, undefined, false);
          else this.roomFeed(roomId, `${cap(t.name)}, left lying on ${groundWord(this.regionOf(roomId), roomId, true)}, has gone to ruin — the ground takes what nobody comes back for.`, undefined, false); // housekeeping stays off the relay, like every other decay
        };
        // The copies lying under the top one rust on their own wear (B26), and
        // one that rusts through leaves the stones by itself.
        // Every one of them rusts; one only leaves while a stray is left to go.
        let left = strays;
        for (const u of [...floorstamp.under(this, itemId, roomId)]) {
          if (u.c === undefined) continue;
          u.c = Math.round((u.c - bite * finds.floorHold(t, u.r)) * 1000) / 1000;
          if (u.c > 0 || left <= 0) continue;
          floorstamp.dropUnder(this, itemId, roomId, u);
          left--;
          ruined();
        }
        if (left <= 0) continue; // the strays are gone: what is left is the world's own
        const after = Math.round((before - bite * finds.floorHold(t, this.groundRolled.get(key))) * 1000) / 1000;
        if (after > 0) { this.groundCond.set(key, after); continue; }
        // Gone: ONE copy leaves the stones, its own stamp with it, and the next
        // copy's own stamp comes up (floorstamp.ts). A copy here with no stamp of
        // its own starts its own life rather than inheriting a corpse's zero: a
        // pile drains a piece at a time, which is also how it should read.
        ruined(); // off the floor first: the lift keeps only what still lies here
        floorstamp.lift(this, itemId, roomId);
        if (left > 1) { if (!this.groundCond.has(key)) this.groundCond.set(key, rollGearCondition(t.slot, false)); }
        // The last stray is out. The lift took its stamps, and every stamp here if
        // nothing is left lying; a world's piece beside it keeps what it rolled.
        else this.groundFreshAt.delete(key);
      }
      if (!changed) continue;
      if (!floor.length) this.ground.delete(roomId);
      if (!silent) this.refreshRoomCtx(roomId);
    }
  }

  // A heart left on the stones keeps its cut-hour (groundHeart), so it spoils on
  // the same clock it would in a hand - and a while past spoiling, the slime
  // seeps away rather than littering the floor forever (rome, 2026-07-15). Runs
  // off groundHeart itself, so it also clears any spoiled heart already lying
  // around when this ships - no drop-hook needed.
  private sweepSpoiledHearts(now: number, silent: boolean): void {
    const nowSec = now / 1000;
    for (const [key, cutAt] of [...this.groundHeart]) {
      if (nowSec - cutAt < HEART_ROT_SEC) continue;
      const at = key.indexOf("@");
      const itemId = key.slice(0, at), roomId = key.slice(at + 1);
      const floor = this.ground.get(roomId);
      const idx = floor ? floor.indexOf(itemId) : -1;
      if (idx !== -1) {
        floor!.splice(idx, 1);
        if (!silent) {
          this.roomFeed(roomId, "The spoiled heart sinks into a smear of slime, and is gone.", undefined, false); // housekeeping — off the relay
          this.refreshRoomCtx(roomId);
        }
      }
      floorstamp.lift(this, itemId, roomId); // that heart's stamp goes; a second heart here keeps its own hour (B26)
    }
    // ...and a heart lying under another one spoils on its own hour too.
    for (const [key, st] of [...this.groundStack]) {
      const at = key.indexOf("@");
      const itemId = key.slice(0, at), roomId = key.slice(at + 1);
      for (const u of [...st]) {
        if (u.h === undefined || nowSec - u.h < HEART_ROT_SEC) continue;
        floorstamp.dropUnder(this, itemId, roomId, u);
        const floor = this.ground.get(roomId);
        const idx = floor ? floor.indexOf(itemId) : -1;
        if (idx === -1) continue;
        floor!.splice(idx, 1);
        if (!silent) {
          this.roomFeed(roomId, "The spoiled heart sinks into a smear of slime, and is gone.", undefined, false);
          this.refreshRoomCtx(roomId);
        }
      }
    }
  }

  // The shrine keeps its promises.
  private applyRegrow(now: number, silent: boolean): void {
    this.regrow = this.regrow.filter((g) => {
      if (g.at > now) return true;
      if (!town.regrows(this, g.itemId, g.roomId)) return true; // nobody there to put it out
      // THE RUBBLE SHIFTS. A wandering fortress rock does not come back where it
      // was taken from — the ruin coughs one up somewhere else entirely, and
      // that room becomes its home until somebody takes it again. Resolved here,
      // at the moment of renewal, rather than when it was picked up: the world
      // decides where the stone is when the stone appears, and a room only holds
      // one, so the four of them drift apart rather than piling up.
      const wanders = this.groundWanders(g.itemId);
      // Never over-fill: if the room got one back some other way (a dropped or
      // thrown rock landed here), this regrow just resolves to nothing. A
      // wanderer's destination is not known yet, so its own check is below.
      if (!wanders && (this.ground.get(g.roomId) ?? []).includes(g.itemId)) return false;
      const t = this.world!.itemTemplates.get(g.itemId);
      // The floor-renewal law: renewable GEAR is dice, not a schedule. Its
      // check came up — roll whether the world coughs one back. A miss leaves
      // the spot bare and re-arms the next roll; only consumables and the
      // starter rock restore on the clock.
      const gear = !!t && (t.slot !== "" || DICE_REGROW.has(g.itemId)) && !RELIABLE_GEAR.has(g.itemId);
      if (gear && !chance(finds.gearRegrowOdds(t))) {
        g.at = now + randInt(GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS);
        return true;
      }
      // AFTER the die, never before: pickGroundHome walks every room in the
      // world, the die throws away four rolls in five, and picking first meant
      // paying for a full scan on every miss — a few hundred wasted walks an
      // hour once the whole floor roams. The world only needs to decide where
      // the thing is at the moment it actually puts one there.
      const home = (wanders ? this.pickGroundHome(g.itemId, g.roomId) : null) ?? g.roomId;
      const floor = this.ground.get(home) ?? [];
      if (floor.includes(g.itemId)) return false;
      this.ground.set(home, [...floor, g.itemId]);
      // THE FLOOR ROLLS TOO (rome, 2026-08-13, saying he had never seen a rolled
      // trait — he had not, and this is most of why). The lottery only ever ran
      // on chest loot, a mob's gear drop and the raven's nest. Ninety-eight
      // pieces of gear live in ground_spawns and NONE of them had ever rolled
      // anything, at seed or at renewal — which is the gear a player actually
      // walks past, and every piece the world puts out to arm new wanderers.
      // A renewed piece is a fresh piece, so it gets a fresh roll.
      if (t && t.slot !== "") {
        const rolled = this.rollTraits(t);
        floorstamp.lay(this, g.itemId, home, { r: rolled || undefined }); // a renewed piece, its own copy (B26)
      }
      // It has a new address. Remembered so the stray-decay sweep knows this one
      // is the world's own (it has no spawn row where it now lies, and without
      // this it would crumble away as litter), and so the next pickup there can
      // arm a fresh wander instead of ending the stone's life.
      if (wanders) {
        const key = `${g.itemId}@`;
        // Its OLD address was struck off when it left. Striking it again here forgot
        // whatever other copy had wandered into that room since, and that one was never owed back.
        this.roamed.add(`${key}${home}`);
      }
      if (!silent) {
        const rock = g.itemId === "loose-rock";
        const edible = !!t?.edible;
        // The altar line (and its chime) is for the few rooms that actually HAVE
        // an altar — a bloodwort sprig back on the chapel's stone reads as a
        // returned offering. Everywhere else this same "else" branch just means a
        // torch/bandage/bone turned up on the floor again, so say exactly that.
        const onAltar = !rock && !gear && !edible && ALTAR_ROOMS.has(home);
        this.roomFeed(home, rock
          ? "The rubble shifts — a loose rock lies within reach again."
          : gear
            ? `${cap(this.rarityName(g.itemId, t?.rarity ?? "common"))} turns up among the litter, where there was nothing before.`
            : edible
              ? `${cap(t?.name ?? "something")} lies here — the stores are not empty yet.`
              : onAltar
                ? `${cap(t?.name ?? "something")} lies on the altar, as if it had never left.`
                : `${cap(t?.name ?? "something")} lies here again, where there was nothing before.`,
          undefined, false); // regrow is housekeeping — off the relay
        this.roomSound(home, rock ? "Stone grinds on stone {dir}." : gear ? "Metal scrapes softly on stone {dir}." : onAltar ? "A faint chime sounds {dir}." : "Something settles {dir}.");
        this.refreshRoomCtx(home);
      }
      return false;
    });
  }




  /**
   * IS THIS ROCK ONE OF THE WANDERING ONES? Every rock in the fortress is
   * (rome, 2026-08-09: no rock at the gates, and none of them fixed). No door
   * hands you a weapon on your way out - you walk into the ruin with what you
   * brought, and the first stone is a thing you find.
   *
   * Rocks out on the road, in the wood and at the dens are untouched: this is
   * the ruin's rubble, not the world's stones.
   */
  // DOES THE NEXT ONE TURN UP SOMEWHERE ELSE (rome, 2026-09-01). This was
  // `rockWanders` and it answered for exactly one item. The question is not
  // about rocks: it is whether the thing GREW there. What has roots in that
  // floor comes back to that floor. What somebody made or carried in has no
  // reason to reappear in the same room, and every reason not to - a floor you
  // can memorise is a list of addresses, not a world.
  private groundWanders(itemId: string): boolean {
    return !GROUND_ROOTED.has(itemId);
  }

  /**
   * WHERE THE NEXT ONE TURNS UP. Anywhere in its own band that isn't a door,
   * isn't one of the boltholes people hide in, and hasn't got one already - so
   * the copies spread rather than stacking, and no room is ever worth returning
   * to for one. Returns null if the band is somehow full, in which case the
   * caller renews it where it lay.
   */
  private pickGroundHome(itemId: string, from: string): string | null {
    const world = this.world!;
    // Its own BAND, which is what keeps this honest: a fortress torch turns up
    // somewhere else in the fortress, not on a beach. This is the chests' rule —
    // never a gate, never a bolthole, so everything on the floor carries risk —
    // plus one of its own: never a room that already holds one, so the copies
    // spread instead of stacking and no room is worth returning to for it.
    const band = world.rooms.get(from)?.region ?? "";
    const pool: string[] = [];
    for (const [id, room] of world.rooms) {
      if ((room.region ?? "") !== band) continue;
      if (world.entryRooms.has(id) || room.is_safe === 1 || wildPlaces.onWater(id)) continue; // nor out on open water (2026-12-29)
      if ((this.ground.get(id) ?? []).includes(itemId)) continue;
      if (this.roamed.has(`${itemId}@${id}`)) continue;
      pool.push(id);
    }
    return pool.length ? pool[randInt(0, pool.length - 1)] : null;
  }

  // A swing gone wide. A provisional weapon leaves your hand - it is on the
  // stones now, mid-fight, anyone's to take. A sealed weapon is held to your
  // grip by its mark; bare hands just stumble. Fumbling is loud either way.
  // One-time tell the moment your swings go soft - crossing under a third of
  // your HP drops your damage to WOUNDED_DMG_MULT, and nothing used to say so.
  // Fires once per wounding; the tick clears the flag when you're whole enough
  // again, so a later wounding warns you afresh. (rome, 2026-07-12.)
  public tellWounded(session: Session): void {
    if (session.woundedTold) return;
    session.woundedTold = true;
    this.send(session, "The wound drags at your arms — there's less behind your blows now.", "dmgin");
  }

  public async playerFumble(
    session: Session,
    weapon: { carried: CarriedItem; tmpl: ItemTemplate } | null,
  ): Promise<void> {
    if (weapon) {
      // Any wielded weapon can leave your hand — the seal is title, not a
      // grip. A sealed one cracks its claim as it hits the stones.
      session.items.splice(session.items.indexOf(weapon.carried), 1);
      await removeItemRow(this.env.DB, weapon.carried.rowId);
      if (weapon.carried.serial !== null) await voidMint(this.env.DB, weapon.carried.serial);
      this.ground.set(session.roomId, [...(this.ground.get(session.roomId) ?? []), weapon.carried.itemId]);
      this.stampFresh(session.roomId, weapon.carried.itemId);
      // a dropped blade keeps its wear, its mark and its roll when you snatch it back, as its own copy (B26)
      floorstamp.lay(this, weapon.carried.itemId, session.roomId, { c: weapon.carried.condition, l: weapon.carried.loreId, r: weapon.carried.rolledTraits });
      // TWO CLAUSES, NOT ONE. throwLand's lines carry their own subject ("{w}
      // cracks against the stone"), so appending one after "and" produced "the
      // axe spins from your grip and IT cracks against the stone". Cut at the
      // full stop instead, and compute the landing ONCE so the room and the
      // fumbler are told about the same event in the same words.
      const land = cap(throwLand(wordsOf(session.roomId, this.regionOf(session.roomId)) as Region, "it", session.roomId));
      this.send(session, `Your swing goes wide — ${weapon.tmpl.name} spins from your grip. ${land}.`
        + (weapon.carried.serial !== null ? " The seal cracks where it lands." : ""), "fumble");
      this.roomFeed(session.roomId, `${session.name}'s weapon spins from their grip. ${land}.`, session.pubkey, false);
      this.roomSound(session.roomId, metalFall(wordsOf(session.roomId, this.regionOf(session.roomId)) as Region, session.roomId));
      this.creatureNoise(session.roomId);
      this.refreshRoomCtx(session.roomId);
    } else {
      session.staggered = true;
      this.send(session, pick([
        "You overreach and stumble — an opening.",
        "Your blow goes wild and you lurch off balance — an opening.",
        "You swing at nothing and your footing slips — an opening.",
        "You misjudge it and stagger past — an opening.",
      ]), "fumble");
    }
  }

  // BOSS BLOOD: note every hand that wounds a king (bosses only, so the sim
  // blob never fattens on rat brawls). When it falls, everyone on the list
  // shares the horror on their sheet - see the assist pass in onCreatureDeath.
  public fxDied(roomId: string, templateId: string): void { this.fxOne(roomId, templateId, "died"); }
  public fxFed(roomId: string, templateId: string): void { this.fxOne(roomId, templateId, "fed"); }
  // ...AND EATING THE GROUND IS NOT EATING A KILL (2026-09-21). Both were sent
  // as "fed", so the client took the first eating pose the creature owned - and
  // an animal drawn with BOTH, which every rat and both bears now are, showed
  // itself tearing at a carcass while the prose said it was nosing fungus out of
  // the muck. Five finished cells of art that nothing could ever select. The
  // server is the only thing that knows which of the two this is, so it says.
  public fxGrazed(roomId: string, templateId: string): void { this.fxOne(roomId, templateId, "grazed"); }
  // A BLOW LANDED OUTSIDE THE ROUND. The combat round buffers its blows and
  // flushes them together, which is right for a dogpile - but the opener, the
  // throw and the spikes all resolve the instant they happen, and buffering
  // those meant the first blow of a fight was drawn up to four seconds late or,
  // if it ended the fight, never at all. Walking in and striking first showed
  // nothing whatsoever.
  public fxStruck(roomId: string, templateId: string, who?: string): void { this.fxOne(roomId, templateId, "struck", who); }
  // ONE ANIMAL GOING FOR ANOTHER (rome, 2026-10-22: a dire wolf ran down a
  // stag and neither picture moved). A hunt resolves outside the combat round,
  // so its bites were told in prose and never drawn: the hunter shows its
  // attack, and the hunted recoils if the bite landed.
  public fxClash(roomId: string, swung: Creature, struck?: Creature): void {
    for (const s of this.sessions.values()) {
      if (s.roomId !== roomId || !seesArt(s.pubkey) || this.outOfWorld(s)) continue;
      try { s.ws.send(JSON.stringify({ v: 0, t: "beat", swung: [swung.templateId], sw: [swung.id], struck: struck ? [struck.templateId] : [], st: struck ? [struck.id] : [] })); } catch {}
    }
  }
  // A DRAWN BEHAVIOUR, SENT WHEN IT HAPPENS (rome, 2026-09-25). The salute, the
  // rise, the grip, the king leaving his seat: each has a pose in the strip, and
  // the client used to cut to them on an idle clock, so a hollow soldier saluted
  // an empty hall every few seconds. They are events now and the picture waits
  // for the world: the pose goes out the same tick as the line that tells it.
  // `who`, the creature's own id, says WHICH of its kind did it (2026-12-11: with two
  // of a kind in the room, the one staying was drawn flying off).
  public fxPose(roomId: string, templateId: string, pose: string, who?: string): void {
    for (const s of this.sessions.values()) {
      if (s.roomId !== roomId || !seesArt(s.pubkey) || this.outOfWorld(s)) continue;
      try { s.ws.send(JSON.stringify({ v: 0, t: "beat", posed: [templateId], pose, pw: who })); } catch {}
    }
  }

  // One creature, one thing, told to everyone standing there who has pictures.
  // Sent immediately rather than buffered with the blows: these are announced in
  // prose the same tick, and the picture should not lag the line.
  private fxOne(roomId: string, templateId: string, kind: "died" | "fed" | "struck" | "grazed", who?: string): void {
    for (const s of this.sessions.values()) {
      if (s.roomId !== roomId || !seesArt(s.pubkey) || this.outOfWorld(s)) continue;
      try { s.ws.send(JSON.stringify({ v: 0, t: "beat", [kind]: [templateId], st: who ? [who] : undefined })); } catch {}
    }
  }

  // Keep the parallel template and ID lists aligned. A creature that
  // died or left the room cannot pass its animation to a surviving twin.
  private visibleBlows(room: string, ids: string[], templates: string[]): void {
    let kept = 0;
    for (let i = 0; i < ids.length; i++) {
      const c = this.creatures.get(ids[i]);
      if (!c || c.roomId !== room || c.templateId !== templates[i]) continue;
      ids[kept] = ids[i];
      templates[kept++] = templates[i];
    }
    ids.length = templates.length = kept;
  }

  private flushCombatFx(): void {
    for (const [pubkey, e] of this.combatFx) {
      let s: Session | undefined;
      for (const candidate of this.sessions.values()) if (candidate.pubkey === pubkey) { s = candidate; break; }
      if (!s) continue;
      this.visibleBlows(s.roomId, e.sw, e.swung);
      this.visibleBlows(s.roomId, e.st, e.struck);
      if (!e.sw.length && !e.st.length) continue;
      try { s.ws.send(JSON.stringify({ v: 0, t: "beat", swung: e.swung, struck: e.struck, sw: e.sw, st: e.st })); } catch {}
    }
    this.combatFx.clear();
  }

  private noteFx(pubkey: string, kind: "swung" | "struck", creature: Creature): void {
    if (!seesArt(pubkey)) return;   // nobody without pictures needs this
    let e = this.combatFx.get(pubkey);
    if (!e) { e = { swung: [], struck: [], sw: [], st: [], seen: new Set() }; this.combatFx.set(pubkey, e); }
    const key = kind + ":" + creature.id;   // once per creature a round, however often it landed
    if (e.seen.has(key)) return;
    e.seen.add(key);
    e[kind].push(creature.templateId);
    (kind === "swung" ? e.sw : e.st).push(creature.id);
  }

  public markHurt(creature: Creature, tmpl: MobTemplate, pubkey: string): void {
    if (!tmpl.is_boss) return;
    // ...and the hill hears the first one land. Every path that wounds a boss
    // already comes through here — the swing, the opener, the throw — so this is
    // the one place a fight with one can be said to have STARTED.
    ai.bossRouse(this, creature, tmpl);
    if (!creature.hurtBy) creature.hurtBy = [];
    if (!creature.hurtBy.includes(pubkey)) creature.hurtBy.push(pubkey);
  }

  // The line a fall reads as: the hollow come apart, the living fall and bleed,
  // the deep things sink, and the boss earns its own weight. Shared with the
  // dead that only seem to fall (rising.ts), which must read exactly the same.
  public killVerbOf(tmpl: MobTemplate): string {
    return tmpl.is_boss
      ? pick([`You put ${tmpl.name} down. The stone itself seems to let out a breath.`,
              `${cap(tmpl.name)} falls — and does not rise. It is over.`,
              `You end ${tmpl.name}. The weight of the deep shifts, somewhere far below.`])
      : HOLLOW.has(tmpl.id)
      ? pick(notBone.falls(tmpl.id, tmpl.name) ?? [`${cap(tmpl.name)} comes apart in a clatter of loose bone.`,
              `You shatter ${tmpl.name}; the pieces go still.`,
              `${cap(tmpl.name)} folds, and is only bones again.`,
              `The light goes out of ${tmpl.name} and it drops in a heap.`])
      : DROWNERS.has(tmpl.id)
      ? pick([`${cap(tmpl.name)} sinks, and the black water closes over it.`,
              `You finish ${tmpl.name}; it slides under and is gone.`,
              `${cap(tmpl.name)} goes limp and the flood takes it down.`])
      : pick([`You kill ${tmpl.name}.`,
              `${cap(tmpl.name)} drops and does not move.`,
              `You put ${tmpl.name} down for good.`,
              `${cap(tmpl.name)} falls, and the fight goes out of it.`,
              `You finish ${tmpl.name}.`]);
  }

  // A thief's hand closes on something in the pack. A hungry one eats a meal
  // on the run; otherwise it holds the thing until it is killed. Either way the
  // thief's side is saved before the pack row goes (settle.ts).
  public async liftLoot(creature: Creature, tmpl: MobTemplate, victim: Session, loot: CarriedItem, tw: ThiefWords): Promise<void> {
    const it = this.world!.itemTemplates.get(loot.itemId)!;
    victim.items.splice(victim.items.indexOf(loot), 1);
    if (tw.eat && tw.eatFeed && it.edible && creature.hunger >= HUNGRY_AT) {
      // A hungry thief that grabs FOOD doesn't fence it — it crams it
      // down on the run. THAT is how a cutpurse feeds (rome, 2026-07-18:
      // "we have to feed them"): the meal sates it (hunger clears, a
      // little heal) and is GONE — no "kill it to get it back". Gear it
      // still pockets to drop on death; only food it eats.
      creature.hunger = 0;
      healCreature(creature, tmpl.max_hp, Math.max(it.heal, 3));
      this.markSimDirty();
      this.send(victim, thiefSay(tw.eat, tmpl.name, it.name));
      this.roomFeed(victim.roomId, thiefSay(tw.eatFeed, tmpl.name, "", victim.name), victim.pubkey, false);
    } else {
      creature.stole = loot.itemId;
      creature.stoleJournal = loot.journalId;
      creature.stoleInvite = loot.inviteCode;
      this.markSimDirty();
      this.send(victim, thiefSay(tw.take, tmpl.name, it.name));
      this.roomFeed(victim.roomId, thiefSay(tw.takeFeed, tmpl.name, "", victim.name), victim.pubkey, false);
    }
    // The thief's hold (or the meal) is saved before the pack row goes,
    // and before it can flee and clear both targets (settle.ts).
    await settle.theft(this, victim.pubkey, loot.rowId);
    this.sendCtx(victim);
  }

  // Count this full save toward the normal interval. Later changes in the
  // same tick can still request another write by marking the world dirty.
  private async flushCombatWorld(): Promise<void> {
    await this.persist();
    this.lastTickFlushAt = this.savedAt;
  }

  // The world save, and the storage's word that it is down - what a settlement
  // waits on before it touches D1 (settle.ts).
  public async durableSave(): Promise<void> {
    await this.flushCombatWorld();
    await this.state.storage.sync();
  }
  public defer(p: Promise<unknown>): void { this.state.waitUntil(p); }
  // A pack read from D1 leaves out any row a thief holds that D1 has not let go of.
  private unstolen(items: CarriedItem[]): CarriedItem[] {
    if (this.giftsOwed.length) items = items.filter(c => !closedCargo(this, c));
    if (!this.theftsOwed.length) return items;
    const held = settle.stolenRows(this);
    return items.filter((c) => !held.has(c.rowId));
  }

  public async onCreatureDeath(killer: Session, creature: Creature, tmpl: MobTemplate, killLine?: string, vital = false): Promise<void> {
    // KILL THE SINGER MID-SONG AND THE SONG DOES NOT END — it stops, and the
    // things standing to it are never told. They hold the pose they were in,
    // facing a silence, until something else moves them. (The held clock is
    // left exactly where it was on purpose: it runs out on its own eventually,
    // the way everything down here does, without anyone deciding it should.)
    ai.releaseHold(this, creature); // whatever had it, or what it had, lets go
    if (creature.templateId === "marrow-cantor" && creature.singUntil && Date.now() < creature.singUntil) {
      creature.singUntil = undefined;
      this.roomFeed(creature.roomId, pick(CANTOR_CUT_LINES), undefined, false, "evt");
    }
    // A revenant doesn't die the first time, but it LOOKS like it does (rome,
    // 2026-10-24): it drops, the fight ends, the body lies there, and a little
    // later it gets up and comes again (rising.ts), up to its limit (most rise
    // once; the cairn-wight twice). Only the final fall is real: no kill, no
    // loot, no page in the book until then.
    if (REVENANTS.has(creature.templateId) && (creature.rises ?? 0) < (RISE_LIMIT[creature.templateId] ?? 1)) {
      rising.fall(this, killer, creature, tmpl, killLine ?? this.killVerbOf(tmpl), vital);
      this.markSimDirty();
      return;
    }
    // (`splits-on-death` stood here and was cut — a trait may change a creature,
    // it may not create one. See the note above reconcilePopulation in ai.ts.)
    this.fxDied(creature.roomId, creature.templateId);
    beasts.noteKill(this, creature, "wanderers");
    ai.offTheBody(this, creature); // killed at a meal: what it had not eaten goes back on the body (B57)
    this.creatures.delete(creature.id);
    this.markSimDirty();
    goodleave.fell(this, creature);
    wildPlaces.fell(this, creature, killer); // a doe or a beater, and the Huntsman hears of it (wild-places.ts)
    tollmen.fell(this, creature, killer); // a man of the bridge, or its holder and his box (tollmen.ts)
    if (creature.templateId === RAT_KING) ratking.fell(this); // its rats go leaderless (ratking.ts)
    if (creature.templateId === WHITE_ROE) whiteroe.slain(this, killer); // the wood turns on its killer (whiteroe.ts)
    if (creature.templateId === FEVER_RAT) events.feverLifts(this, creature.home); // its graves' fever goes with it (feverrat.ts)
    jobs.noteKill(this, killer, creature.id, creature.templateId, creature.roomId); // a hunt or a cull the better for it (jobs.ts)
    this.noteCreaturesChanged(); // a throw can kill between beats
    for (const s of this.sessions.values()) {
      if (s.target === creature.id) s.target = null;
      if (s.seizedBy === creature.id) s.seizedBy = undefined; // its grip dies with it
    }
    // A cutpurse that died with your loot spills it here — chase it, catch it,
    // and it's on the floor where it fell. (Ground items land fresh, no seal.)
    const stolen = creature.stole && this.world!.itemTemplates.get(creature.stole);
    if (creature.stole) {
      if (creature.stoleJournal || creature.stoleInvite) {
        // A stolen journal lands INSTANCED — its pages ride the book to whoever
        // loots it (same door a death-drop uses; a plain spill was a blank book).
        this.dropInstance(creature.roomId, creature.stole, creature.stoleJournal, creature.stoleInvite);
      } else {
        this.ground.set(creature.roomId, [...(this.ground.get(creature.roomId) ?? []), creature.stole]);
        this.stampFresh(creature.roomId, creature.stole);
      }
      // The thief's spill obeys the stray law like any other landing.
      this.armStrayDecay(creature.roomId);
      creature.stole = undefined;
      creature.stoleJournal = undefined;
      creature.stoleInvite = undefined;
    }
    this.addTrace(creature.roomId, {
      kind: HOLLOW.has(tmpl.id) ? "remains" : "blood",
      at: Date.now(),
      label: tmpl.name,
      id: tmpl.id,
      ...(creature.traits?.length ? { traits: [...creature.traits] } : {}),
    });
    conditions.noteKill(this, this.regionOf(creature.roomId), Date.now()); // hunted ground (conditions.ts)
    // THE DEATH IS SETTLED WHOLE (2026-12-18, settle.ts). Everything it pays is
    // decided here and written on a receipt: the kill and the boss assists, the
    // book in the pack (a map shares the journalId rail but is NOT a book), the
    // engraved steel's count, the badge, and every item below with its roll.
    // The receipt is saved with the removal and the floor in one world save,
    // and only then paid, once, in one D1 batch. A restart anywhere in between
    // finishes it; it never brings the creature back and never pays twice.
    const owed = settle.openDeath(this, killer, creature, tmpl);
    chronicle.slain(this, killer, tmpl, creature.roomId); // a boss, or one of the named few, goes on the record
    // BOSS ASSISTS: a king goes down under many hands — everyone whose blow drew
    // its blood (markHurt) shares the horror on their sheet, not just the one who
    // landed the last cut. The KILL stays the killer's; the assist writes
    // boss_kills only. Credited to live sessions — if you fought and fell, your
    // respawned self still collects.
    for (const pk of owed.assists) {
      const ally = this.sessions.get(pk);
      if (ally) this.send(ally, `${cap(tmpl.name)} is down — and your blood helped buy it. Another king put down, written to your name.`, "kill big");
    }
    // How a thing goes down depends on what it was: the hollow come apart, the
    // living fall and bleed, the deep things sink. The boss earns its own weight.
    const killVerb = this.killVerbOf(tmpl);
    this.send(killer, killLine ?? killVerb, vital ? "kill big vital" : "kill big");
    // A kill that finishes a journal account is said beside it, read from the
    // book before anything is paid; the credit itself lands with the payment.
    if (await settle.readBook(this, owed)) this.send(killer, `That one completes your account of ${tmpl.name}.`, "study");
    // The crowd's copy: the same fall retold in the third person, and marked big
    // (fx "vital") when a throat/heart/skull ended it — the colosseum sizes it.
    this.actorFeed(killer, creature.roomId, this.feedKill(killer.name, tmpl, vital), vital ? "vital" : "kill");
    this.roomSound(creature.roomId, "Something falls {dir}, and is still.");
    this.creatureNoise(creature.roomId);
    if (stolen) this.roomFeed(creature.roomId, `${cap(stolen.name)} spills from the dead ${tmpl.name.replace(/^an? /, "")}.`, undefined, false); // local: loot on the ground is a shopping-list beacon
    this.refreshRoomCtx(creature.roomId);
    if (tmpl.is_boss) {
      // The world announces the FALL, never the faller-of — the world key does
      // not speak a wanderer's name. The killer keeps their credit on the arena
      // feed, under their own key (the actorFeed kill line above).
      // WHERE IT FELL DECIDES WHO HEARS, AND IN WHAT WORDS. "A cry rolls through
      // the stone" is a line about a buried keep; the woodward dies under open
      // sky forty rooms west of any stone at all.
      // The door outside wants to know (worldSnapshot): a boss going down is
      // the best news the threshold ever has to print.
      this.lastBossFall = { name: tmpl.name, at: Date.now() };
      // THE MOUNTAIN IS ITS OWN COUNTRY, AND IT IS NOT WOODED (rome, 2026-08-21).
      // "mountain" is a SURFACE band, so the drake was dying under trees that do
      // not grow within fifty rooms of it, and the news was going to all fourteen
      // doors — including three at the bottom of a fortress on the far side of
      // the world. It falls on the hill that kept it, in the hill's own words,
      // to the hill (MOUNTAIN_HEARD_BANDS, the same reach as its roar).
      // THE GATEHOUSE DOES NOT HEAR A BOSS (rome, 2026-10-15): not its fall and
      // not its call. carries=false stops each line at the door.
      const band = this.regionOf(creature.roomId);
      if (band === "mountain") {
        this.roomFeedBands(MOUNTAIN_HEARD_BANDS, `High up, something stops — a sound the mountain has always made ends, and the quiet that comes after it is a different quiet: ${tmpl.name} has fallen.`, undefined, false);
      } else if (creature.templateId === HUNTSMAN) {
        this.roomFeedBands(new Set(["north"]), `Away under the trees a horn starts, and stops in the middle: ${tmpl.name} has fallen.`, undefined, false, "fall");
      } else if (creature.templateId === STANDER) {
        this.roomFeedBands(new Set(["north"]), `Something very tall comes down, a long way off over the fells, and takes its time about it: ${tmpl.name} has fallen.`, undefined, false, "fall");
      } else if (band === "north") {
        this.roomFeedBands(new Set(["north"]), `Down at the river somebody shouts, and then nobody does: ${tmpl.name} has fallen.`, undefined, false, "fall");
      } else if (band === "goodleave") {
        this.roomFeedBands(new Set(["goodleave"]), finale.fallLine(creature.roomId, tmpl.name) ?? `Something heavy goes down on the lead of the High Floor, and after it there is no sound up there at all: ${tmpl.name} has fallen.`, undefined, false, "fall");
      } else if (SURFACE_BANDS.has(band)) {
        this.roomFeedBands(SURFACE_BANDS, `Somewhere out under the trees, a cry goes up and is not answered: ${tmpl.name} has fallen.`, undefined, false, "fall");
      } else {
        this.roomFeedBands(FORTRESS_BANDS, `A cry rolls through the stone: ${tmpl.name} has fallen.`, undefined, false, "fall");
      }
    }
    ai.scheduleArrivals(this, Date.now());

    // A thing the deep surfaced carries a still-cold heart — the corpse-key. Cut
    // it on the kill, always. It's stamped fresh (acquired_at) and rots in minutes,
    // so the run to the black door is the game; dawdle and it's grey slime.
    if (creature.surfaced) {
      const heart = this.reserveItem(killer, DEEP_HEART);
      if (heart) settle.owe(owed, heart);
      if (heart) this.send(killer, `You cut the still-cold heart from ${tmpl.name}. It steams in the cold air. [the deep door will take it — while it's fresh]`, "gain big");
      else {
        // A FULL PACK DROPS IT, it is not lost (rome, 2026-12-14): the heart goes on
        // the floor where the thing fell, cut now, and rots on the stones on the
        // same clock as in a hand (groundHeart, sweepSpoiledHearts).
        this.ground.set(creature.roomId, [...(this.ground.get(creature.roomId) ?? []), DEEP_HEART]);
        this.markSimDirty();
        this.stampFresh(creature.roomId, DEEP_HEART);
        floorstamp.lay(this, DEEP_HEART, creature.roomId, { h: Math.floor(Date.now() / 1000) });
        this.send(killer, `You cut the still-cold heart from ${tmpl.name}, but your pack is full, and it drops to the stones at your feet. It steams in the cold air. [the deep door will take it — while it's fresh]`, "gain big");
        this.refreshRoomCtx(creature.roomId);
      }
    }

    // Drops are provisional: the dungeon signs nothing here. The seal waits
    // at the gate — that walk is the game.
    // A keeps-its-bones hollow gives up less of itself (mob trait lottery).
    if (tmpl.loot_item && (creature.traits?.includes("the-kept") || chance(tmpl.loot_chance * (creature.traits?.includes("keeps-its-bones") ? MOB_KEEPS_DROP_MULT : 1)))) {
      const item = this.world!.itemTemplates.get(tmpl.loot_item);
      if (item) {
        const rolled = this.rollTraits(item); // one roll, whichever way it lands (099)
        const got = this.reserveItem(killer, item.id, { rolledTraits: rolled });
        if (got) {
          settle.owe(owed, got);
          // The name wears its rarity colour, like every other place gear is
          // named (rome, 2026-08-14: the hood dropped and was not coloured).
          // These four loot lines were the last ones still printing a raw name:
          // the kill drop, the room feed beside it, and both chest lines.
          this.send(killer, `${this.gearName(item.id, cap(item.name))} falls into your hands.${this.rarityTag(item)} ${this.lootSuffix(item)}`);
        } else {
          this.ground.set(creature.roomId, [...(this.ground.get(creature.roomId) ?? []), item.id]);
          this.markSimDirty();
          this.stampFresh(creature.roomId, item.id);
          floorstamp.lay(this, item.id, creature.roomId, { r: rolled || undefined }); // its own copy (B26)
          this.send(killer, `${cap(this.floorLootName(item.id, creature.roomId))} falls from ${tmpl.name} — your pack is full, so it lies here.${this.rarityTag(item)}`);
        }
        // Same rule as a pickup off the floor: junk stays in the room. Only a
        // rare+ find is worth the wire — nobody outside needs to hear that
        // someone pocketed a finger-bone.
        this.roomFeed(creature.roomId, `${killer.name} claims ${this.gearName(item.id)}.`, killer.pubkey, false); // loot stays LOCAL: even a legendary claim is nobody's business (see verbs takes)
        this.sendCtx(killer);
      }
    }

    // FAT, for the lantern's well (zone-data FAT_DROPS), and the den's leather
    // and bone (LEATHER_DROPS, BONE_DROPS), each on top of the rest.
    for (const [cutId, odds] of [[FAT_ITEM, FAT_DROPS[tmpl.id]], [LEATHER_ID, LEATHER_DROPS[tmpl.id]], [BONE_BITS_ID, BONE_DROPS[tmpl.id]]] as const) {
      if (!odds || !chance(odds)) continue;
      const ft = this.world!.itemTemplates.get(cutId);
      if (ft) {
        const got = this.reserveItem(killer, ft.id);
        if (got) {
          settle.owe(owed, got);
          this.send(killer, `You cut ${ft.name} from ${tmpl.name}.`);
        } else {
          this.ground.set(creature.roomId, [...(this.ground.get(creature.roomId) ?? []), ft.id]);
          this.markSimDirty();
          this.stampFresh(creature.roomId, ft.id);
          this.send(killer, `${cap(ft.name)} could be cut from ${tmpl.name} — your pack is full, so it lies here.`);
        }
        this.sendCtx(killer);
      }
    }

    // A rare key off the dead — the elites and the King carry the keys to the
    // locked caches. Straight to hand; spend it on a strongbox.
    for (const mk of this.world!.mobKeys) {
      // The great ring is not rolled here: it was decided when it first jingled.
      if (mk.templateId !== tmpl.id) continue;
      if (mk.keyItem === RING_KEY ? !keys.carriesRing(this, creature) : !chance(mk.chance)) continue;
      const kt = this.world!.itemTemplates.get(mk.keyItem);
      if (!kt) continue;
      const got = this.reserveItem(killer, kt.id);
      if (got) {
        settle.owe(owed, got);
        this.send(killer, `${cap(kt.name)} falls from the dead ${tmpl.name.replace(/^an? /, "")}.${this.rarityTag(kt)} (unclaimed)`);
      } else {
        this.ground.set(creature.roomId, [...(this.ground.get(creature.roomId) ?? []), kt.id]);
        this.markSimDirty();
        this.stampFresh(creature.roomId, kt.id);
        this.send(killer, `${cap(kt.name)} falls from the dead ${tmpl.name.replace(/^an? /, "")} — pack full, it lies here.${this.rarityTag(kt)}`);
      }
      this.sendCtx(killer);
    }

    // What it visibly bore — its gear, or something it scavenged off the dead —
    // spills to the floor where it fell. No random roll: if you could see it on
    // the thing, killing it drops it. Pick it up (ground gear lands fresh, no
    // seal; the gate does the sealing). (A corvid never carries — its takings
    // go straight into the nest pool, so a killed raven is worth nothing but
    // its own worn gear, which spills like any other's below.)
    if (creature.carries?.length) {
      const floor = this.ground.get(creature.roomId) ?? [];
      this.ground.set(creature.roomId, floor); // in place first, so each copy's stamp counts the copies lying here (B26)
      for (const id of creature.carries) {
        const g = this.world!.itemTemplates.get(id);
        floor.push(id);
        this.stampFresh(creature.roomId, id);
        if (g) {
          // Gear off the dead is battered — it fought in this, and lost. Stamp it
          // scavenged so its wear sticks when the killer stoops for it.
          // A fresh piece off the dead is world-loot: it may have rolled a trait
          // (099). Set it before the message so the name reads what it rolled.
          const rolled = this.rollTraits(g);
          floorstamp.lay(this, id, creature.roomId, { c: g.slot !== "" ? rollGearCondition(g.slot, false) : undefined, r: rolled || undefined }); // its own copy (B26)
          const shown = cap(this.floorLootName(id, creature.roomId));
          this.send(killer, `${shown} clatters free of the fallen — it lies here.${this.rarityTag(g)}`);
          this.roomFeed(creature.roomId, `${shown} spills from the dead ${tmpl.name.replace(/^an? /, "")}.`, killer.pubkey, false); // local: loot on the ground is a shopping-list beacon
        }
      }
      this.ground.set(creature.roomId, floor);
      creature.carries = undefined;
      this.markSimDirty();
      this.refreshRoomCtx(creature.roomId);
    }
    // Saved with the removal and every floor drop above, then paid.
    await settle.closeDeath(this, owed);
  }

  // The mirror of a player's ambush: something that remembers you doesn't wait
  // its turn. The instant you're in reach it's on you - one heavy blow at
  // AMBUSH_MULT, before the round begins, before you can set your feet. No miss,
  // no crit; the surprise IS the punch. Armor and stance still turn what they
  // can, and a wounded attacker still hits softer.
  public async creatureFirstStrike(creature: Creature, tmpl: MobTemplate, victim: Session, quiet = false): Promise<void> {
    // THE PRESS IS FULL. One gate for every path that lands an opening blow —
    // a grudge-holder storming in, a lurker dropping out of the dark, a
    // listener's reflex, the loosed Gaunt — because the free ambush hit was
    // the one blow in the game that never asked whether there was room to
    // throw it (see engagedOn). Bodies first, then the tick's blow budget;
    // the || short-circuits so a refusal never spends a slot.
    //
    // It keeps its target. It is in the fight, it is at your shoulder, and it
    // swings the moment one of the three in front of it goes down or misses
    // its own beat. What it does not get is a free opener through a crowd it
    // cannot physically reach you through.
    // A BACK TO THE WALL (rome, 2026-08-31). This is the one gate every opening
    // blow passes through — the grudge-holder storming in, the lurker out of the
    // dark, the listener's reflex, the loosed Gaunt — so the posture is answered
    // HERE and only here, and cannot be double-rolled by a caller.
    //
    // What it buys is the twitchy outcome: the thing arrives, it commits, and
    // the fight starts even, from the front. That is the worst trade an ambusher
    // can make, and standing with your eyes on the way in earns it on a coin.
    // HALVED, not denied, because an open flame already spoils a drop outright
    // and a posture must never be strictly better than carrying fire.
    //
    // It cannot protect a man who is walking: `go` drops the posture before
    // dispatch runs, so the entry and exit ambushes are untouched. It answers
    // what comes to YOU while you stand there — which is exactly what a guard is.
    if ((victim.pose === "guard" || legendary.roomWatched(this, victim.roomId)) && chance(GUARD_SPOIL_ODDS)) { // SIGNATURE: the captain's wall
      this.send(victim, pick(GUARD_SPOIL));
      this.roomFeed(victim.roomId, `${cap(tmpl.name)} comes at ${victim.name} and finds them already turned.`, victim.pubkey, false);
      return;
    }
    if (this.engagedOn(victim.pubkey, victim.roomId, creature.id) >= this.dogpileCap(victim) || !this.canLandBlow(victim.pubkey)) {
      if (!quiet) {
        this.send(victim, `${cap(tmpl.name)} shoulders in — and cannot get at you through the press. It waits at your shoulder.`, "dmgin");
      }
      return;
    }
    exhaustion.creatureAttempt(creature, Date.now());
    this.openedThisTick.add(creature.id);
    const cHurt = creature.hp < tmpl.max_hp * WOUNDED_FRACTION;
    let dmg = randInt(tmpl.dmg_min, tmpl.dmg_max) + (tmpl.is_boss ? (creature.phase ?? 0) * 3 : 0);
    if (ai.scavengerBold(this, creature)) dmg = Math.round(dmg * BOLD_DMG_MULT);
    if (ai.bloodMoonHollowMult(creature.templateId) > 1) dmg = Math.round(dmg * ai.bloodMoonHollowMult(creature.templateId));
    // its own traits, as the round's blow has them (B44): the snag-tooth's soft
    // bite, and the shadow-born harder under the shadow
    dmg = Math.round(dmg * ai.mobDmgMult(creature.traits));
    if (creature.traits?.includes("shadow-born") && events.shadowing(this, creature.roomId)) dmg = Math.round(dmg * MOB_SHADOW_DMG_MULT);
    // REACH blunts the rush: a haft held at length means the thing arrives on
    // the point first — the blow still lands, but without the ambush's weight.
    const weapon = this.equippedItem(victim, "weapon");
    const atLength = weapon !== null && hasTrait(weapon.tmpl, "reach");
    if (!atLength) dmg = Math.round(dmg * AMBUSH_MULT);
    if (cHurt) dmg = Math.max(1, Math.round(dmg * WOUNDED_DMG_MULT));
    dmg = exhaustion.creatureDamage(creature, dmg);
    const worn = this.equippedItem(victim, "armor");
    dmg = Math.max(1, Math.round(dmg * ARMOR_K / (this.equippedArmor(victim) + ARMOR_K))); // % mitigation, never immunity
    dmg = Math.max(1, Math.round(dmg * STANCE[victim.stance].def));
    victim.hp -= dmg;
    legendary.notOut(this, victim); // SIGNATURE: the freedom of Godleave
    // AN OPENING BLOW IS SEEN SWINGING (rome, 2026-10-17). The picture plays a
    // creature's attack frames off the round's beat (noteFx), and this blow is
    // in no round - the listener's reflex, the lurker out of the dark, the
    // grudge-holder storming in, the loosed Gaunt all land before one starts.
    // So it is told now, alone - as `one`, which the picture spends on ONE of
    // that kind in the room, not every one of them standing there.
    if (seesArt(victim.pubkey)) {
      try { victim.ws.send(JSON.stringify({ v: 0, t: "beat", one: [creature.templateId] })); } catch {}
    }
    styles.entryStrike(creature, Date.now()); // the rush in IS a charger's charge: it is spent, and the next round is no second one
    victim.pose = undefined; victim.poseAt = undefined; victim.poseRef = undefined; // a blow ends a posture; nobody keeps a hand out through this
    if (victim.resting) {
      victim.resting = false;
      this.send(victim, "You are torn from your rest.");
    }
    if (!quiet) this.combatNoise(victim.roomId); // a listener's reflex smack makes no din that draws the room
    if (victim.hp > 0) {
      this.send(victim, atLength
        ? `${cap(tmpl.name)} rushes you — but it meets ${weapon!.tmpl.name} held at length, and the worst of the charge dies on the point. A first blow for ${dmg}. [${hpLabel(victim.hp, victim.maxHp)}]`
        : `${cap(tmpl.name)} is on you before you're set — a first blow for ${dmg}. [${hpLabel(victim.hp, victim.maxHp)}]`, "dmgin big");
      this.sendStatus(victim);
      this.openWound(victim, tmpl, creature); // an ambush by something with claws cuts deep
      this.maybeHobble(victim, tmpl); // and it can take the leg out from under you
      if (worn) await this.wear(victim, worn.carried, worn.tmpl, ARMOR_WEAR);
      if (CORRODERS.has(creature.templateId)) await this.corrodeTouch(victim, tmpl); // rust doesn't wait its turn either
    } else {
      await this.onPlayerDeath(victim, tmpl);
    }
  }

  // ONE fall per death. Two triggers can co-fire in a single beat - a bleed tick
  // and a fresh room's ambush as you step across a threshold - and the inner
  // handler used to run twice: the pack is only emptied AFTER the scatter's D1
  // awaits (which don't hold the DO's input gate), so the second call still saw a
  // full pack and scattered the set onto a SECOND floor. Picking both spills up
  // minted real duplicate rows (rome, 2026-07-20: a sealed set duped, death text
  // in BOTH rooms). The guard drops any co-fired second call; `finally` clears it
  // so a death that throws mid-way can't leave you permanently unkillable.
  // EVERYTHING carried, onto the floor where it fell: the ground copy, its
  // wear, its roll, its scar, its rot, a cracked seal. A death does this, and so
  // does a stiffened body when its hold runs out (body.ts).
  public async spillCarried(fell: string, scattered: CarriedItem[]): Promise<void> {
    // The ledger first, then the whole spill in one go, with no wait in the middle of it:
    // somebody rowing off (or picking up) between two pieces cost them their wear and
    // engraving (2026-12-29). It lands where the boat has got to by then.
    for (const c of scattered) if (c.serial !== null) await voidMint(this.env.DB, c.serial);
    fell = wildPlaces.bodyRoom(this, fell);
    // Journals fall instanced (their pages ride the book to whoever loots it);
    // everything else spills as plain loot.
    this.ground.set(fell, [...(this.ground.get(fell) ?? []), ...scattered.filter((c) => !c.journalId && !c.inviteCode).map((c) => c.itemId)]);
    for (const c of scattered) if (!c.journalId && !c.inviteCode) this.stampFresh(fell, c.itemId);
    for (const c of scattered) {
      if (c.journalId || c.inviteCode) { this.dropInstance(fell, c.itemId, c.journalId, c.inviteCode); continue; }
      if (this.world!.itemTemplates.get(c.itemId)?.edible && !FOOD_KEEPS.has(c.itemId)) {
        this.rot.push({ itemId: c.itemId, roomId: fell, at: Date.now() + ROT_MS });
      }
      // EACH PIECE ITS OWN STAMP (B26), so two of a kind in one death come back
      // up as what they were: the spill keeps its wear, whatever it rolled (the
      // looter inherits the roll, 099), its engraving, and a heart the hour it
      // was cut (whoever pries it off your body inherits what's LEFT of it).
      floorstamp.lay(this, c.itemId, fell, {
        c: this.isGear(c.itemId) ? c.condition : undefined, l: c.loreId, r: c.rolledTraits,
        h: c.itemId === DEEP_HEART ? c.acquiredAt : undefined,
        f: isLantern(c.itemId) ? c.fuel ?? 0 : undefined,
      });
      // The scar: an engraved piece writes its owner's death into the ledger,
      // and the mark rides the stones for whoever takes it up next. Your gear
      // loses you — and carries you.
    }
    this.armStrayDecay(fell); // rock, torch, physic — anything renewable spilled where you fell spoils, unless this is its spawn floor
    for (const c of scattered) if (c.loreId && !c.journalId && !c.inviteCode) await deedsBump(this.env.DB, c.loreId, "deaths");
  }

  public async onPlayerDeath(victim: Session, tmpl: MobTemplate | null, slayerName?: string, vital = false): Promise<void> {
    if (victim.dying) return;
    victim.dying = true;
    try {
      await this.onPlayerDeathInner(victim, tmpl, slayerName, vital);
    } finally {
      victim.dying = false;
    }
  }

  private async onPlayerDeathInner(victim: Session, tmpl: MobTemplate | null, slayerName?: string, vital = false): Promise<void> {
    const slayer = slayerName ?? (tmpl ? tmpl.name : "their own wounds"); // tmpl null = bled out (or a wanderer's steel), no beast on the blow
    chronicle.died(this, victim, tmpl, slayerName); // every death goes on the record where it fell, before the body is moved
    trail.wipe(this, victim.pubkey); // the dead do not remember the way
    if (!slayerName) manhunter.learned(this, victim, tmpl?.id); // the animal that took them has the taste now (manhunter.ts)
    // the door's ledger: never one who keeps off the arena feed, and never naming the wanderer who did it
    if (!victim.arenaOff) this.lastDeath = { name: victim.name, cause: slayerName ? "another wanderer" : slayer, at: Date.now() };
    for (const c of this.creatures.values()) {
      if (c.target === victim.pubkey) c.target = null;
    }
    victim.target = null;
    // Steel goes down with the body — every exchange pointed here ends.
    victim.pvpTarget = null;
    for (const s of this.sessions.values()) {
      if (s.pvpTarget === victim.pubkey) s.pvpTarget = null;
    }
    victim.resting = false;
    victim.pose = undefined;
    victim.poseAt = undefined;
    victim.poseRef = undefined;
    victim.staggered = false;
    victim.stunned = false;
    victim.hobbled = false; victim.limpingSince = undefined; // a new body walks whole
    victim.woundedTold = false; // a whole body swings full-weight — re-arm the tell
    victim.bleedTicks = 0; victim.bleedDmg = 0; // the gate returns you whole — no wound rides back
    // A TORCH burning in a dead hand falls to the stone and keeps burning where
    // the body dropped (grounded below, once `fell` is known) — the gate gives
    // back breath, not fire, so the flame stays behind with everything else you
    // were carrying. A lantern's light just goes out (it isn't shared this way).
    const fallenFlame = (victim.litSource === "torch" && victim.litUntil && Date.now() < victim.litUntil) ? victim.litUntil : 0;
    light.saveWell(this, victim); // a lantern falls shuttered, with what it had not burned
    victim.litUntil = undefined; victim.litSource = undefined; victim.litRow = undefined; victim.torchWarned = undefined;
    victim.buying = undefined; // death ends any open trade; the counter clears
    wildPlaces.died(victim); // nor chalk in the eyes, or an armful of beans (wild-places.ts)
    victim.seizedBy = undefined; victim.draggedRooms = 0; // no grip holds the dead: the gate is not on the rope (B40)
    trade.cancelDealForSession(this, victim); // and any open deal with another wanderer
    dice.endGamesFor(this, victim.pubkey); // a dead hand plays no bones — nothing staked changes hands
    victim.deaths += 1;
    await recordDeath(this.env.DB, victim.pubkey);

    // EVERYTHING carried scatters where you fall — sealed included. The seal
    // is title, not armor: it cracks as it leaves your hands (claim voided),
    // and the thing lies on the stones for anyone, or anything, to find.
    // Only the lockbox protects (rome's rule, 2026-07-05).
    const fell = victim.roomId;
    // The torch that was in your hand lands on the stone and burns on, lighting
    // the room over your body until it guts out (keep the longest flame if one's
    // already there).
    if (fallenFlame) {
      this.groundTorch.set(fell, Math.max(this.groundTorch.get(fell) ?? 0, fallenFlame));
      this.roomFeed(fell, "A torch falls from a dead hand and burns on where it lands, throwing long shadows.", victim.pubkey, false);
    }
    // THE DYING HAND (gate.deathStash): the chart and the book go into the
    // lockbox on the way down, if the box has a slot for them. Runs BEFORE the
    // spill is taken, so what it saves is never in `scattered` — everything
    // else still falls exactly as it did.
    const kept = await gate.deathStash(this, victim);
    if (kept.length) {
      this.roomFeed(
        fell,
        `${victim.name} gets a hand to their lockbox on the way down, and shoves something into it.`,
        victim.pubkey,
        false,
      );
    }
    // A CREATURE'S VITAL SHOT STIFFENS THE BODY (body.ts): the kit stays in its
    // hands where it fell, for its owner alone, until the hold runs out. Rows
    // locked in a trade elsewhere fall the ordinary way.
    const stiff = vital && !!tmpl && !slayerName;
    const onBody = stiff ? victim.items.filter((c) => !this.tradeLocked.has(c.rowId)) : [];
    if (onBody.length) await body.stiffen(this, victim, onBody, fell);
    // rows mid-trade are the other side's now: never spilled as well (B42)
    const scattered = victim.items.filter((c) => !onBody.includes(c) && !this.tradeLocked.has(c.rowId));
    const hadSealed = scattered.some((c) => c.serial !== null);
    if (scattered.length > 0) {
      await this.spillCarried(fell, scattered);
      await clearCarriedInventory(this.env.DB, victim.pubkey, this.tradeLocked.size ? [...this.tradeLocked] : undefined);
    }
    victim.items = [];
    // Dying puts you out of whatever door you were behind (mig 172). You wake at
    // a gate; nothing of yours is left inside — a shelf was never carried — and
    // the flag must not survive you, or a corpse would respawn "indoors" in a
    // room it is no longer standing in.
    den.leaveDen(this, victim.pubkey);
    // The relay hears that someone died — never who did it. The killer's name
    // is spoken only into the room itself (witnesses are eyes, not feeds);
    // everywhere else the evidence is the blood on their hands (pvp.bloodClause).
    // For a PvP kill the KILLER publishes the credited line (pvpKill → feedPvpKill),
    // so the victim's own death line stays off the feed — no bland doubled "is
    // slain." An environmental/creature death still narrates itself here, naming
    // the beast that did it (a creature is not a wanderer — no anti-snitch owed).
    if (!slayerName) this.actorFeed(
      victim,
      fell,
      onBody.length > 0
        ? `${victim.name} is slain by ${slayer}. The body stiffens where it falls, the hands locked round everything it carried.`
        : scattered.length > 0
        ? `${victim.name} is slain by ${slayer}. Their pack scatters across ${groundWord(this.regionOf(fell), fell, true)}${hadSealed ? " — cracked seals glitter among the spill" : ""}.`
        : `${victim.name} is slain by ${slayer}.`,
    );
    if (slayerName) this.roomFeed(fell, `${slayerName} stands over the body.`, victim.pubkey, false);
    if (onBody.length) this.send(victim, `Your body stiffens where it fell in ${this.world!.rooms.get(fell)?.name ?? "the place you fell"}, the hands locked round your kit. Nobody can take it from you there.${body.inBoat(this, fell) ? " It lies in the boat, and goes where the boat goes." : ""} Get back to it within ${Math.round(BODY_HOLD_MS / 60_000)} minutes and 'fetch' it, before it lets go.`);
    this.roomSound(fell, "A scream, cut short, {dir}.");
    this.creatureNoise(fell);
    this.addTrace(fell, { kind: "blood", at: Date.now(), label: victim.name, id: "nomad" }); // the picture lays a nomad there

    // A small chance the dark gives you back at your own door instead of a gate
    // (den.wakeAtDen sets the room and puts you behind it). Rolled AFTER
    // leaveDen above, so the flag it sets is the one that survives.
    const home = den.wakeAtDen(this, victim);
    if (!home) victim.roomId = this.randomGate();
    victim.hp = victim.maxHp;
    victim.exhaustion = exhaustion.readExhaustion(undefined, Date.now());
    victim.healingDue = 0;
    const fate =
      scattered.length > 0
        ? hadSealed
          ? "Everything you carried lies where you fell — the gate's seals cracked as they left your hands. Only the lockbox and vault keep."
          : "Everything you carried lies where you fell."
        : kept.length ? "Nothing else was left to scatter." : "You carried nothing worth scattering.";
    // What the dying hand got into the box, named — so it is never a thing the
    // player has to go and check for.
    const keptClause = kept.length
      ? `\nYour hand found the lockbox before the dark did: ${kept.length > 1 ? `${kept[0]} and ${kept[1]}` : kept[0]} — still yours.`
      : "";
    // Woken at home, the gate is never mentioned — you didn't come through one.
    // The killing clause is kept; only where you surface changes, and the bar
    // (or the empty sockets) is the first thing you'd know about the room.
    const end = home ? [
      slayerName ? `${slayerName} kills you.`
        : tmpl ? `${cap(tmpl.name)} kills you.`
        : "The bleeding doesn't stop.",
      pick([
        "Darkness. Then your own roof over you, and no memory of the walk.",
        "The dark takes you — and gives you back at your own door.",
        "Some while later: your own floor under your back, and the smell of home.",
      ]) + (home.barred ? " The bar is in its sockets." : " There is no bar in the sockets, and the doorway is a doorway."),
    ].join("\n") : slayerName ? pick([
      `${slayerName} kills you.\nDarkness. Then the gate, again.`,
      `${slayerName} puts you down on ${groundWord(this.regionOf(fell), fell, true)}.\nThe dark takes you — and gives you back at the gate.`,
      `The last thing you see is ${slayerName}, already stooping for your pack.\nThen cold air, and the gate, and breath again.`,
    ]) : tmpl ? pick([
      `${cap(tmpl.name)} kills you.\nDarkness. Then the gate, again.`,
      `${cap(tmpl.name)} puts you down.\nThe dark takes you — and gives you back at the gate.`,
      `${cap(tmpl.name)} is the last thing you see.\nThen cold air, and the gate, and breath again.`,
      `You fall to ${tmpl.name}.\nSome while later — the gate, and you standing in it, whole and emptied.`,
    ]) : pick([
      `The bleeding doesn't stop.\nDarkness. Then the gate, again.`,
      `You fold, the wound still weeping.\nThe dark takes you — and gives you back at the gate.`,
      `The stones go red beneath you, then grey.\nThen cold air, and the gate, and breath again.`,
    ]);
    this.send(victim, `${end} ${fate}${keptClause}`, "death big");
    // Nobody watches you arrive when you wake behind your own door — the street
    // outside sees a shut door, the same as it did a moment ago.
    if (!home) this.roomFeed(victim.roomId, `${victim.name} staggers back through the gate, pale.`, victim.pubkey, false);
    this.send(victim, this.describeRoom(victim));
    this.sendStatus(victim);
    this.refreshRoomCtx(fell);
    this.refreshRoomCtx(victim.roomId);
    await this.trySavePlayer(victim.pubkey, victim.roomId, victim.hp);
    this.markSimDirty();
  }

  public inCombat(session: Session): boolean {
    if (session.target) return true;
    if (session.pvpTarget) return true;
    // A LIVE SCAN, ON PURPOSE (2026-08-23). This was briefly served off a
    // cached target index, but a creature ACQUIRING a target changes no room,
    // so the cache could not see it and "am I in combat" ran up to a beat
    // behind the world — and that is a rule the game reads, not a hint. The
    // scan is ~300 map steps on a keystroke; what the lag work went after was
    // 4-6 FULL scans per creature per combat round, and that is gone either
    // way. Exactness wins here.
    for (const c of this.creatures.values()) {
      if (c.target === session.pubkey) return true;
    }
    for (const s of this.sessions.values()) {
      if (s.pvpTarget === session.pubkey && s.roomId === session.roomId) return true;
    }
    return false;
  }

  // Live, or holding its breath? The tick's speed rides on this (ensureAlarm).
  // Live means: a fight anywhere - either direction, steel drawn on another
  // wanderer, or a drowner's grip; someone RESTING (heals land per beat - a
  // slow beat makes rest crawl); an event arc mid-motion; or any frame inside
  // HOT_WINDOW_MS, because fresh footsteps deserve a quick world. Creature
  // clocks are timestamps and the sim fast-forwards, so a quiet world loses
  // nothing by beating slow.
  private worldIsHot(now: number): boolean {
    if (now - this.lastCommandAt < HOT_WINDOW_MS) return true;
    // An event mid-ARC keeps the beat quick (its per-tick effects want 2s
    // resolution while a player might be standing in the weather). But most of
    // the ~16 tracked events sit PARKED in `idle` (until = NEVER) — the roll
    // runs one arc at a time, every few hours — and idle events must NOT hold
    // the world hot, or the beat never slows and the whole saving is lost.
    for (const ev of this.events.values()) {
      if (ev.phase !== "idle") return true;
    }
    for (const s of this.sessions.values()) {
      if (s.target || s.pvpTarget || s.seizedBy || s.resting || (s.exhaustion?.units ?? 0) > 0 || (s.hp < s.maxHp && this.outOfWorld(s))) return true;
    }
    for (const c of this.creatures.values()) {
      if (c.target) return true;
    }
    return false;
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  public async ensureAlarm(): Promise<void> {
    // The tick runs while any socket is connected — hibernated or not; a parked
    // socket is still a player in the world. Disconnected combat bodies also
    // need ticks until they fade, even after the last socket closes.
    const connected = this.state.getWebSockets().length > 0;
    if (!connected) {
      this.clearIdleTimer();
      if (![...this.sessions.values()].some((s) => s.linkdeadUntil !== undefined)) return;
    }

    const now = Date.now();
    // Only this object writes the alarm. A pending fast or overdue alarm
    // already satisfies any request, including a command ahead of its tick.
    if (this.alarmArmedAt && this.alarmArmedAt <= now + TICK_MS) return;
    const current = this.alarmArmedAt || await this.state.storage.getAlarm();
    const deadline = now + (this.worldIsHot(now) ? TICK_MS : IDLE_TICK_MS);
    const at = current === null ? deadline : Math.min(current, deadline);
    if (current !== at) await this.state.storage.setAlarm(at);
    this.alarmArmedAt = at;
    // Cloudflare can hibernate a quiet object after 10s with no pending
    // callbacks. One local timer splits the idle gap without a storage
    // write, world scan or gameplay tick. Losing it cannot advance the game.
    if (!connected || at - now <= IDLE_MIDPOINT_MS) this.clearIdleTimer();
    else if (this.idleTimer === null) {
      this.idleTimer = setTimeout(() => { this.idleTimer = null; }, IDLE_MIDPOINT_MS);
    }
  }

  // ---- rendering & lookup ----

  // THE SOUND INDEX (2026-08-22). Reverse adjacency: roomId -> every room with
  // an exit INTO it. roomSound used to scan all of world.exits per noise event;
  // this is built once on first sound, and the breach arc - the only thing that
  // mutates exits after load - clears it through noteExitsChanged.
  private soundAdj: Map<string, string[]> | null = null;
  public exitsVersion = 0; // bumped on every change to the ways (routes.ts keys its creature routes on it)
  public noteExitsChanged(): void {
    this.soundAdj = null;
    this.roomDists.clear();
    clearRoutes(this);
    this.exitsVersion++;
    // Keep an active daytime cache usable for the rest of this tick.
    // Drop only the index: callers may still be walking a previous result.
    const walks = this.dayWalks;
    if (walks) {
      if (walks.byDepth.size) walks.byDepth.clear();
      walks.rooms = 0;
      walks.version = this.exitsVersion;
    }
  }
  private adjacentTo(roomId: string): string[] {
    if (!this.soundAdj) {
      const adj = new Map<string, string[]>();
      for (const [rid, exits] of this.world!.exits) {
        for (const e of exits) {
          const list = adj.get(e.to_room) ?? [];
          list.push(rid);
          adj.set(e.to_room, list);
        }
      }
      this.soundAdj = adj;
    }
    return this.soundAdj.get(roomId) ?? [];
  }
  public roomsAdjacentTo(roomId: string): string[] { return this.adjacentTo(roomId); }

  // THE ROOM INDEX (2026-08-22). The combat and ctx paths used to scan ALL
  // creatures per room-scoped question - 4-6 full scans per live creature per
  // combat round. A step updates the two rooms and bulk changes reconcile
  // lazily on the next read.
  //
  // INVALIDATION IS THE WHOLE CORRECTNESS STORY. A beat is not the unit: the
  // world moves DURING a tick (wander, flee, migration, the dark stepping) and
  // bodies are born and eaten mid-tick, and the index is then read straight
  // off the message path - chips, packGaps, creaturesIn - for the whole 2-15s
  // to the next beat. So every mutation of a creature's ROOM, and every add or
  // delete, calls noteCreaturesChanged: creatureMoves, the lurker's step,
  // surfaceDeepKin, the culls, predation's kill, brood/summon/arrival births,
  // the event spawns and sweeps, the chainman, catchUp, and a throw's kill
  // between beats. Supply the previous room only for a single known move.
  // ADD A CALL WITH ANY NEW MUTATOR, or it will serve a room that has moved on.
  private byRoomValid = false;
  private readonly byRoomMap: RoomLists = new Map();
  // Copy insertion ranks during the existing reconciliation pass. Weak
  // keys let deleted bodies go, and never become part of a creature save.
  private readonly liveOrder = new WeakMap<Creature, number>();
  private byRoomCount = 0;
  private byRoomOf: Map<string, Creature> | null = null;
  private replayRooms: ReplayRoomIndex | null = null;

  // Weather replay also sets replaying. Only the creature loop needs per-id
  // tracking. Drop the previous cache before switching modes or loading a save.
  private resetRoomIndex(mode: "live" | "catchUp"): void {
    this.byRoomValid = false;
    this.byRoomOf = null;
    this.byRoomCount = 0;
    this.byRoomMap.clear();
    this.replayRooms = mode === "catchUp" ? new ReplayRoomIndex(this.creatures) : null;
  }

  public noteCreaturesChanged(moved?: Creature, from?: string): void {
    if (this.replayRooms) { this.replayRooms.changed(moved); return; }
    if (moved && from !== undefined && this.byRoomValid && this.byRoomOf === this.creatures &&
        this.byRoomCount === this.creatures.size && this.creatures.get(moved.id) === moved) {
      const to = moved.aloft === undefined ? moved.roomId : undefined;
      const dest = to === undefined ? undefined : this.byRoomMap.get(to)?.list;
      // Compare only the occupants. If the index cannot account for any
      // participant, let the next read rebuild from the authoritative map.
      let i = 0;
      if (dest && from !== to) {
        const rank = this.liveOrder.get(moved);
        if (rank === undefined) { this.byRoomValid = false; return; }
        while (i < dest.length) {
          const other = this.liveOrder.get(dest[i]);
          if (other === undefined) { this.byRoomValid = false; return; }
          if (other >= rank) break;
          i++;
        }
      }
      if (moveBetweenRooms(this.byRoomMap, moved, from, to, i)) return;
    }
    this.byRoomValid = false;
  }

  public creaturesInRoom(roomId: string): Creature[] {
    if (this.replayRooms) {
      if (this.replayRooms.creatures !== this.creatures) this.replayRooms = new ReplayRoomIndex(this.creatures);
      return this.replayRooms.inRoom(roomId);
    }
    if (!this.byRoomValid || this.byRoomOf !== this.creatures) {
      if (this.byRoomOf !== this.creatures) this.byRoomMap.clear();
      reconcileRooms(this.creatures, this.byRoomMap, undefined, 0, this.liveOrder);
      this.byRoomOf = this.creatures;
      this.byRoomCount = this.creatures.size;
      this.byRoomValid = true;
    }
    return this.byRoomMap.get(roomId)?.list ?? [];
  }

  // The room, entered: full prose the first time you see it (and on `look`),
  // brief on every re-entry after - just the name, the ways out, and whatever
  // is actually THERE now. Marks the room known. The whole reason you don't
  // re-read the same paragraph every time you cross a room you've crossed all day.
  // A wanderer's own chalk on the wall. Created on first carve; empty for
  // anyone who has never picked up a nail.
  public wallOf(pubkey: string): Set<string> {
    let mine = this.wallMarks.get(pubkey);
    if (!mine) { mine = new Set(); this.wallMarks.set(pubkey, mine); }
    return mine;
  }

  // THE WALL LIVES IN D1 NOW (mig 210). The map above is a read cache so every
  // sync caller is unchanged; this fills it from the truth, once per session.
  // Marks are APPEND-ONLY down there - one row per hall, nothing deletes one -
  // so the worst a failed write can do is cost a re-carve, where a bad blob
  // used to cost the whole chart.
  public async loadWall(pubkey: string): Promise<void> {
    if (this.wallLoaded.has(pubkey)) return;
    this.wallLoaded.add(pubkey);
    try {
      const rows = await this.env.DB.prepare("SELECT room_id FROM wall_marks WHERE pubkey = ?")
        .bind(pubkey).all<{ room_id: string }>();
      const mine = this.wallOf(pubkey);
      // What D1 already holds, kept apart from what the cache holds, because the
      // difference between those two sets is the only thing worth writing.
      const known = new Set<string>();
      for (const r of rows.results ?? []) { known.add(r.room_id); mine.add(r.room_id); }
      // THE CARRY-ACROSS IS A DIFFERENCE, NOT A REWRITE (2026-08-14). Marks that
      // were still only in the sim blob have to be moved down here on the first
      // read after mig 210 — but this wrote back the WHOLE set, including the
      // rows it had just read out of D1, and it did it on every load forever.
      //
      // The cost was not the SQL. INSERT OR IGNORE made all of it a silent
      // no-op, 0.03ms apiece, which is exactly why it hid: nothing was slow and
      // nothing was wrong in the data. The cost was that loadWall sits on the
      // CONNECT PATH and on the hibernation rebuild, the ZoneDO is
      // single-threaded, and each call parked it on a batch of one statement per
      // hall a player had ever walked — a 246-statement transaction, awaited,
      // with the tick and every other player's commands queued behind it. It
      // fired about once a minute across a day: 251,109 writes, ninety per cent
      // of every query the game made, all of them changing nothing.
      //
      // In steady state this now writes nothing at all, because a wall loaded
      // out of D1 has nothing D1 has not seen.
      const carry = [...mine].filter((r) => !known.has(r));
      if (carry.length) await this.saveWall(pubkey, carry);
    } catch { this.wallLoaded.delete(pubkey); } // a failed read must not cache "empty"
  }

  /** Write marks down. INSERT OR IGNORE: carving the same hall twice is free. */
  public async saveWall(pubkey: string, rooms: string[]): Promise<void> {
    if (!rooms.length) return;
    const now = Date.now();
    const stmt = this.env.DB.prepare("INSERT OR IGNORE INTO wall_marks (pubkey, room_id, at) VALUES (?, ?, ?)");
    await this.env.DB.batch(rooms.map((r) => stmt.bind(pubkey, r, now)));
  }

  // WHAT YOU HAVE WALKED, AND STILL REMEMBER (rome, 2026-08-12: hundreds of
  // halls walked, and the wall would take TWO).
  //
  // `carve` sets down what the server saw you stand in - testimony, not
  // hearsay, and that law is right. It read session.visited, which is built
  // fresh in buildSession... and buildSession runs on every reconnect AND on
  // every DO rebuild. A Durable Object hibernating is not an event a player
  // can see, consent to, or avoid; it happens because nobody has spoken for a
  // few minutes. So a walk of three hundred rooms was silently cut back to
  // whatever you had crossed since the last time the server happened to go to
  // sleep, and you carried two halls to the wall having earned three hundred.
  //
  // The walk is a fact about the PLAYER, so it is kept where the other facts
  // about a player are kept - beside their chalk, in the world's own state,
  // riding the same save. session.visited stays exactly as it was and still
  // governs the prose (full scene once, brief after), because that one really
  // is per-connection: a reconnect earning you the long description of the
  // room you woke in is not a bug.
  //
  // NOTHING CLEARS IT. A first pass had death spend the record - and that was
  // an invention: the old session.visited survived dying perfectly well (the
  // session is not rebuilt by a death), so "you lose your walk when you fall"
  // would have been a NEW penalty smuggled in under a bug fix, and a worse
  // version of the very complaint this fixes. The record is every room the
  // server has seen you stand in, and it keeps until the world itself is
  // reseeded. Carving is idempotent - rooms already on your wall are filtered
  // out - so it can only ever be re-read, never double-spent.
  public walkedOf(pubkey: string): Set<string> {
    let mine = this.walked.get(pubkey);
    if (!mine) { mine = new Set(); this.walked.set(pubkey, mine); }
    return mine;
  }

  /** One room, marked known: the session's prose memory AND the walk record. */
  public markWalked(session: Session): void {
    session.visited.add(session.roomId);
    this.walkedOf(session.pubkey).add(session.roomId);
    trail.note(this, session);
  }

  public enterDescribe(session: Session): string {
    const full = !session.visited.has(session.roomId);
    this.markWalked(session);
    return this.describeRoom(session, full);
  }

  // How many floor copies of each itemId in a room are CURING (hanging in the
  // smokehouse racks), not loose loot. Cure entries only ever exist in the
  // smokehouse, so this is empty everywhere else. Used to render a curing haunch
  // as "hangs in the racks" and to withhold its 'get' chip - a hung haunch read
  // as a dropped one and tempted you into cancelling your own cure (rome, 2026-07-17).
  public curingCount(roomId: string): Record<string, number> {
    const m: Record<string, number> = {};
    for (const r of this.rot) if (r.kind === "cure" && r.roomId === roomId) m[r.itemId] = (m[r.itemId] ?? 0) + 1;
    return m;
  }

  // full=false is the brief view: the static scene-setting (the prose, the
  // keeper who is always there) is dropped, leaving only what's live.
  // itemized=true lists every loose item on the floor (a deliberate `look`);
  // walking in leaves it false, so a littered floor condenses to a count
  // instead of a wall of "X lies here" lines (rome, 2026-07-20).
  public describeRoom(session: Session, full = true, itemized = false): string {
    const world = this.world!;
    const room = world.rooms.get(session.roomId)!;
    // Irongate's night vision (verbs.cmdNightVision): after dark the text is the day's. What is
    // dark at noon too, a cave or a gloamed hall, is dark still.
    const asDay = !!session.nightVision && isNight() && !DARK_ROOMS.has(room.id) && !events.gloamed(this, room.id), night = isNight() && !asDay;
    // Catch-up: the world only announces a phase change ONCE, live, to
    // whoever's in an outdoor room at that exact tick. Walk in after rain's
    // already started and you'd never be told at all — the violet line here
    // plays for you the first time YOUR view of the room crosses into a
    // phase you haven't been shown yet, dark or lit either way. Never repeats
    // a phase already announced to this session; resets naturally once the
    // phase moves past telegraph/active (idle, aftermath).
    if (OUTDOOR_ROOMS.has(room.id)) {
      const phase = events.wxPhase(this, "rain", room.id); // walking out from under it counts as it ending
      if (phase !== session.rainPhaseSeen) {
        const line = events.rainAnnounceLine(phase);
        if (line) this.send(session, line, "evt");
        session.rainPhaseSeen = phase;
      }
    }
    // The lightless deep: without a flame you see nothing here — not the room,
    // not its exits, not what shares it with you. Any flame resolves it all:
    // yours, one on the floor, or one in a companion's hand (litFor).
    if (!this.litFor(session) && !asDay) {
      // The one generic line read identically whether you were in the deep's
      // permanent dark or an outdoor courtyard the night-clock just shrouded —
      // no telling the two apart (rome, 2026-07-22: "not really much telling
      // me it's night time"). Outdoor + night, with no OTHER reason it'd be
      // dark (a gloamed sky, or a room that's dark regardless of hour), gets
      // its own line — no cave, no water-drip, open sky instead.
      // ...and the dark at noon says it is the eclipse (2026-12-24): it was answering
      // with the cave's line, walls and dripping water, on open ground in the rain.
      const eclipsed = eclipsePhase() === "active";
      if (OUTDOOR_ROOMS.has(room.id) && (isNight() || eclipsed) && !DARK_ROOMS.has(room.id) && !events.gloamed(this, room.id)) {
        // Blind, you still hear it: rain doesn't need light to reach you, so the
        // one weather line the dark can't take away (rome, 2026-07-24 — a fight
        // that started dry and ended with "the rain slackens, and stops," never
        // once telling him it had started).
        const wet = events.raining(this, room.id) ? " Rain hisses down out of the black, cold on your skin." : "";
        // Blind isn't blank: a distinctive room still has touch, sound, smell
        // to give even with nothing to see (DARK_TOUCH, zone-data.ts). Failing
        // its own line, the wood answers as its QUARTER (detail.ts) — 170 rooms
        // used to give one identical generic line in the dark, so the region you
        // get lost in was also the one where being blind told you nothing at all
        // about which part of it you were blind in.
        const own = DARK_TOUCH[room.id] ?? QUARTER_DARK[MAP_QUARTERS[room.id] ?? ""] ?? PLACE_DARK[voiceOf(room.id) ?? ""];
        const touch = own ? ` ${own}` : "";
        // THE NORTHERN LIGHTS STILL SHOW (rome, 2026-11-15: pitch black, and the picture
        // had the aurora in it). On the sky the page draws them in (a clear night,
        // skyFor "night"), the aurora and the comet are said, and the dark is the ground's.
        const overhead = this.skyFor(room.id) === "night" ? events.nightExtras(Date.now(), false) : "";
        // ...the wind only when it is up (rome, 2026-11-15): "and the wind" was said on a still night.
        // ...AND SO DO THE LIGHTS OF GODLEAVE, once it is won (rome, 2027-01-01): the picture had them and the dark said nothing.
        const town = lamps.seenFrom(this, room.id, false);
        const blind = overhead || town ? "No moon tonight — you can see nothing of the ground, only your own breath." : "No moon tonight — you can see nothing under open sky, only your own breath.";
        // ...and the weather the dark does not take away (rome, 2026-11-15): the wind
        // heard, the snow and the fog and the cold felt, as the rain always was.
        const windy = events.windClause(this, room.id);
        const felt = events.feltInTheDark(this, room.id);
        // IN THE LORE LOOK, AS A LIT ROOM SAYS THEM (rome, 2026-11-15: the dark said its
        // weather and its sky in the plain white of the room's words, while a lit room
        // draws them as tellings). The room's own dark line stays plain; the weather is
        // one telling and what is overhead another, as they are under a torch.
        const weather = `${wet}${felt}${windy}`.trim();
        if (eclipsed) {
          const hid = events.weatherSky(this, room.id); // clear, the black sun and the stars are up there to see; under weather nothing is
          const sun = hid ? ECLIPSE_DARK : events.eclipseLine(this, room.id); // not skyClause: a tide mark or a ford is not read in the dark
          return `It is pitch black, and you can see nothing ${hid && !town ? "under open sky" : "of the ground"}, only your own breath.${touch} A light would show it. (light a torch, or feel your way back the way you came)`
            + `\n${LORE_LINE}${sun}` + (weather ? `\n${LORE_LINE}${weather}` : "") + (town ? `\n${LORE_LINE}${town}` : "") + this.shapesInTheDark(session);
        }
        return `Night, pitch black outside.\n${blind}${touch} A light would show it. (light a torch, or feel your way back the way you came)`
          + (weather ? `\n${LORE_LINE}${weather}` : "") + (overhead ? `\n${LORE_LINE}${overhead}` : "") + (town ? `\n${LORE_LINE}${town}` : "") + this.shapesInTheDark(session);
      }
      // On a blood moon the hollow things are lit from inside — the one light
      // the dark cannot take, and the one thing you can still see in it.
      const redEyesInDark = isBloodMoon() && [...this.creatures.values()]
        .some((c) => c.roomId === room.id && HOLLOW.has(c.templateId))
        ? BLOOD_MOON_EYES_DARK : "";
      const caveCold = events.caveColdLine(this, room.id); // the wood's cold, felt in its caves
      return `Pitch dark.\nYou can see nothing — no walls, no way on, only your own breath and, somewhere, the drip of water.${redEyesInDark} A light would show it. (light a torch, or feel your way back the way you came)` + (caveCold ? `\n${LORE_LINE}${caveCold.trim()}` : "") + this.shapesInTheDark(session);
    }
    const title = den.roomTitle(this, session, room.name);
    // BEHIND YOUR DOOR THE ROOM IS THE HOUSE (rome, 2026-10-22). The den stands
    // on the site's room id, so every line below that describes the ground -
    // its words, the post, the weather, the night sky, the ways on, the tracks,
    // what lies on it - was being read out indoors. Inside, the house speaks
    // instead, and the ground's lines wait for 'out'.
    const indoors = den.interiorDescription(this, session);
    const seenAt = asDay ? Date.now() - DAY_CYCLE_MS / 2 : Date.now(); // by night vision, the same hour of the day just gone
    const lines = full ? [title, indoors || wildPlaces.roomText(this, room.id, goodleave.roomText(this, room), seenAt)] : [title];
    // WHO LIVES HERE (mig 162). A holding says how it stands as part of the room
    // rather than as something you have to ask for — an empty roof advertises
    // itself, an occupied one names its holder, and a barred door is visible
    // from the doorway. This is the whole discovery mechanic for the dens.
    if (full) {
      const dl = den.denRoomLine(this, room.id, session);
      if (dl) lines.push(dl);
      // And from inside your own barred house, what is waiting outside it.
      const wl = den.windowLine(this, session);
      if (wl) lines.push(wl);
      const sl = den.slitLine(this, session);
      if (sl) lines.push(sl);
    }
    // THE FINGERPOST, where there is one (detail.SIGNPOSTS). The room says the
    // post is there; reading the arms is a `look`, because a sign you have to
    // walk up to is a sign, and one that recites itself at you is a menu. This
    // sits past the pitch-dark return above on purpose — nobody reads a
    // signpost in the black, and the dark is the one thing that beats it.
    const sign = full && !indoors ? SIGNPOSTS[room.id] : undefined;
    if (sign) lines.push(`${sign.post} (look at the sign)`);
    // What wanderers have carved and set down here (carving.ts).
    if (full) lines.push(...carving.roomLines(this, session));
    // THE WAYSTONES (rome, 2026-08-15). The fingerpost above says where the
    // ROADS go; this says where the DOOR is, which is the thing a person who is
    // lost actually needs and the one question the world could never answer.
    // Same doctrine, same institution: whoever cut the milestones and set the
    // toll stones marked the way to their own gates, because a road nobody can
    // navigate collects nothing.
    //
    // The direction is COMPUTED (lore.buildWayHome), never written down, so it
    // cannot rot when the world grows — and it names the nearest door from THIS
    // stone, which is not always the one you came in by.
    if (full && !indoors && WAYSTONES.has(room.id)) {
      const w = this.wayHome.get(room.id);
      if (w) lines.push(`${waystoneLine(room.id)} The arm cut into it points ${w.dir}: ${wayFar(w.dist)}.`);
    }
    // The sky's phase, spoken where the sky can reach you: coming rain, rain,
    // or the mud it left. Legibility rule — you always know what weather
    // you're standing in.
    // THE WEATHER AND THE SKY WEAR THE LORE LOOK (rome, 2026-11-07), as the last
    // hand on storied gear does: LORE_LINE at the head of a line tells the page
    // to draw it so, and the page takes the mark off.
    const sky = indoors ? "" : events.skyClause(this, room.id, asDay);
    // ...said once: the hour line below carries the weather in the air, so the
    // clause that says only that weather again is left out (events.saysWeather).
    const hourSaysWx = !indoors && OUTDOOR_ROOMS.has(room.id) && (night || eclipsePhase() !== "active") ? events.weatherSky(this, room.id) : "";
    let skyAt = -1;
    if (sky && !events.saysWeather(sky, hourSaysWx)) { lines.push(LORE_LINE + sky.trim()); skyAt = lines.length - 1; }
    // The night-clock itself gets a line too, same legibility rule as
    // weather — this only runs past the pitch-dark return above, so it's
    // either a torch holding the dark at bay or a full moon lighting the
    // grounds outright; either way, say which (rome, 2026-07-22).
    // skyClause already describes a blood moon; do not repeat it here.
    // ...BUT WEATHER IN THE AIR IS WHAT THE NIGHT IS (2026-11-10): snow, fog or
    // rain in the picture, and the words said an open black sky or the moon.
    const nightWx = !indoors && OUTDOOR_ROOMS.has(room.id) && night ? events.weatherSky(this, room.id) : "";
    // THE STARS TURNING AND FALLING are the sky as it is, so they are said in
    // this same line wherever the page draws them (2026-11-11).
    const starSky = !indoors && OUTDOOR_ROOMS.has(room.id) && night ? this.skyFor(room.id) : "";
    const starry = starSky === "night" || starSky === "moon";
    const nightAt = lines.length;
    if (nightWx) lines.push(LORE_LINE + WEATHER_NIGHT[nightWx]);
    else if (!indoors && OUTDOOR_ROOMS.has(room.id) && night && !isBloodMoon()) {
      // the full moon by its kind, so the words say the moon the sky is drawing
      const [moonIs, groundIs] = MOON_KIND_ROOM[moonKind()] ?? MOON_KIND_ROOM.plain!;
      lines.push(LORE_LINE + (isFullMoon()
        ? (starry ? `${moonIs} among the slowly wheeling stars, and now and then one falls — ${groundIs}`
          : `${moonIs} — ${groundIs}`)
        // Whose light it is matters here: this line runs for anyone the room is
        // lit FOR, and telling a man he can see past "your light" when the
        // flame is in his companion's fist is the same small lie as the rest of
        // this (rome, 2026-08-03).
        // AND IT SAYS WHICH ROOM THIS IS (rome, 2026-08-21). "Out here" assumed
        // you knew you were under sky, which on a mountain you do not: a notch
        // in a crest, a slot, a gully and a walled bowl all read as enclosed,
        // and the roofed rooms three paces away are enclosed. The line names
        // the open sky, so the one signal that separates the two kinds of room
        // is in the sentence that only ever fires in one of them.
        : events.townDoused(this, room.id) && !this.flameBy(session) // no light to be standing in: the wind has had them all
          ? (starry
            ? "Night's fully down and the sky over you is open and black, the stars wheeling slowly round in it and now and then one falling, and there is not a torch burning on any wall."
            : "Night's fully down and the sky over you is open and black, and there is not a torch burning on any wall.")
        : starry
          ? (this.carriesLight(session)
            ? "Night's fully down and the sky over you is open and black, the stars wheeling slowly round in it and now and then one falling — past your light, so is everything else."
            : "Night's fully down and the sky over you is open and black, the stars wheeling slowly round in it and now and then one falling — past the light you're standing in, so is everything else.")
          : this.carriesLight(session)
          ? "Night's fully down and the sky over you is open and black — past your light, so is everything else."
          : "Night's fully down and the sky over you is open and black — past the light you're standing in, so is everything else."));
    }
    // THE NIGHT AND THE WEATHER, ONE LINE (rome, 2026-11-15): the wind said on a line
    // of its own and the night on the next read as two skies; the night comes first
    // and the weather after it, in the one line.
    if (skyAt >= 0 && lines.length > nightAt && skyAt === nightAt - 1) {
      const night = lines.splice(nightAt, 1)[0]!;
      lines[skyAt] = night + " " + lines[skyAt]!.slice(LORE_LINE.length);
    }
    // THE NIGHT'S EXTRAS (2026-11-11): the northern lights and the comet, on a
    // line of their own, under exactly the skies the page draws them in (the
    // clear night, the full moon, the red moon). The red moon has no night line
    // above, so its stars are said here.
    if (starry || starSky === "blood") { const ex = events.nightExtras(Date.now(), !starry); if (ex) lines.push(LORE_LINE + ex); }
    const townLights = indoors ? "" : lamps.seenFrom(this, room.id, full, seenAt); // Godleave, won, from outside
    if (townLights) lines.push(LORE_LINE + townLights);
    const hallFog = events.hallFogLine(this, room.id); // the fog come into the halls (events.hallFogged)
    if (hallFog) lines.push(LORE_LINE + hallFog);
    const roofDark = asDay ? "" : events.roofDark(this, session, !!indoors);
    if (roofDark) lines.push(LORE_LINE + roofDark);
    // ...AND THE WOOD'S WEATHER AT A CAVE MOUTH (2026-12-01), as its picture shows it (skyFor reads the wood outside).
    if (CAVE_MOUTHS.has(room.id)) {
      const mouthWx = MOUTH_WEATHER[this.skyFor(room.id)];
      if (mouthWx) lines.push(LORE_LINE + mouthWx);
    }
    // ...AND EVERY OTHER PART OF THE DAY (rome, 2026-11-08), the same look.
    if (!indoors && OUTDOOR_ROOMS.has(room.id) && !night) {
      const at = asDay ? Date.now() - DAY_CYCLE_MS / 2 : Date.now(); // by night vision, the same hour of the day just gone
      const day = events.dayLine(this, room.id, at);
      if (day) lines.push(LORE_LINE + day);
      // THE COMET BY DAY (rome, 2026-11-11), under the open skies that draw it.
      const daySky = this.skyFor(room.id);
      if ((asDay ? events.sunOut(this, room.id, at) : daySky === "day" || daySky === "dawn" || daySky === "dusk") && cometNight(worldDay(at))) lines.push(LORE_LINE + NIGHT_COMET);
    }

    const exits = world.exits.get(room.id) ?? [];
    for (const e of exits) { const door = ways.doorLine(this, room.id, e); if (door) lines.push(door); } // the doors that keep their own hours (ways.ts)
    // THE PACK'S GAPS ARE MARKED. A refusal you only discover by walking into it
    // is a trap; a line that shows you which ways are shut is a DECISION. You
    // can see the shape of what they have done to the room before you commit.
    const heldWays = ai.heldExits(this, session);
    // ...and the animal paths this wanderer has seen used, named for what they are.
    const known = paths.knownPathsHere(this, session).map((e) => `${e.dir} (animal path)`);
    if (!indoors) lines.push(exits.length
      ? `Exits: ${[...exits.map((e) => heldWays.has(e.dir) ? `${e.dir} (held)` : (e as { crawl?: boolean }).crawl ? `${e.dir} (crawl)` : e.dir), ...known].join(", ")}.`
      : "There is no way out.");
    if (heldWays.size) {
      lines.push(heldWays.size === 1
        ? "One of them has put itself in a gap and stopped moving. They are closing the ways out."
        : `They have taken ${heldWays.size} of the ways out and are working on the rest.`);
    }

    if (!indoors) lines.push(...this.traceLines(room.id, Date.now()));
    // A grazing room eaten bare says so, as the grazing sign does (grass.ts).
    const bare = indoors ? "" : grass.bareLine(this, room.id, Date.now()); // outdoors, or the cave's own feeding ground (grass.groundOf)
    if (bare) lines.push(bare);
    // Crows coming down over a death somewhere in sight (clues.ts).
    const crows = indoors ? "" : clues.crowsLine(this, room.id);
    if (crows) lines.push(crows);
    // A great ring of keys is heard before it is seen, and it is never still (keys.ts).
    // BEHIND YOUR DOOR, THE STREET IS NOT IN THE ROOM (2026-12-07): the den
    // stands on the site's room id, so what stands and lies outside was being said
    // to be "here". Inside, only the house and who is in it with you; the shutter
    // (den.windowLine) shows the rest, when the bar is down.
    if (!indoors) for (const c of this.creaturesInRoom(room.id)) {
      if (c.hidden || !keys.carriesRing(this, c)) continue;
      const name = world.mobTemplates.get(c.templateId)?.name.replace(/^(a|an|the)\s+/i, "") ?? "it";
      lines.push(`Keys clink at the ${name}'s belt every time it shifts - a great ring of them.`);
    }

    // THE WORKS (works.ts). Boards over the door, and the keeper is not behind
    // it — this REPLACES his line rather than sitting beside it, or the room
    // would advertise a hatch nobody can reach. It rides the plain look, not
    // just the full one: whether the bank is open is the single most important
    // fact about a gate room, and you must not have to walk into the door to
    // learn it.
    if (world.entryRooms.has(room.id) && works.shutForWorks(this, room.id)) {
      lines.push(works.worksBlurb(this, room.id));
    } else if (full && world.entryRooms.has(room.id) && world.fenceStock.length > 0) {
      // Every gate keeps a keeper: a fence at a shuttered hatch, dealing in kind.
      // (Static, so it's part of the full look only — you know he's there.)
      lines.push("A keeper waits at a shuttered hatch in the gatehouse wall, dealing in kind.");
    }

    // The cave as it is now: a choked way, a closed slab, the wood's rain standing in it (cave-shift.ts).
    if (!indoors) {
      lines.push(...caveShift.lookLines(this, room.id), ...goodleave.lookLines(this, room.id), ...goodleave.roomLines(this, room.id), ...wildPlaces.lookLines(this, room.id));
      // ...and the sea over the way on, by the same test the step uses (2026-12-07)
      for (const e of world.exits.get(room.id) ?? []) if (events.seaShut(this, e.to_room)) lines.push(`${LORE_LINE}The way ${e.dir} is under the sea, moving, with the reed tops combing through it.`);
      lines.push(...worldwork.lookLines(this, room.id)); // the bear's marks, the boars' rooting (worldwork.ts)
      lines.push(...cavework.lookLines(this, room.id)); // silk across a way, a crawl's mouth (cavework.ts)
      lines.push(...beats.lookLines(this, room.id)); // a shed skin, and the other things animals leave (beats.ts)
    }
    // A tide-drowned room keeps its floor to itself: whatever lies here lies
    // under black water, unseen until someone goes down after it (cmdDive).
    if (indoors) {
      // What lies on the ground outside is outside; the shelf is 'den'.
    } else if (events.tideFlooded(this, room.id)) {
      lines.push("The floor is gone under the water; whatever lies here is down there with it.");
    } else {
      // A torch someone set (or dropped) on the stone, still burning — the room's
      // own light while it lasts.
      if (this.roomHasFirekeeper(room.id)) lines.push("A charcoal clamp stands smouldering under its turf, a low red seam breathing at the foot of it — banked days ago, and warm the whole way round.");
      else if (campfire.burning(this, room.id)) lines.push("A campfire burns here, crackling low, and the warmth of it reaches a good way out.");
      else if (room.id === "the-lantern-stump" && this.roomLit(room.id)) lines.push("The lantern stump is burning — the road has its light back, for as long as the torch in it lasts.");
      else if (this.torchDown(room.id)) lines.push("A torch burns on the floor here, throwing the dark back off the walls.");
      // Or the light is in somebody's hand. Say whose work you're seeing by —
      // in the dark it is the difference between the room being lit and you
      // wondering why you can suddenly see (rome, 2026-08-03).
      // A house after dark is the same (2026-12-29), but for one with torches of its own burning.
      else if (!asDay && (this.isDark(room.id) ? !this.roomLit(room.id) : roofDark && !events.FIRELIT[room.id]) && !this.carriesLight(session) && !lamps.lit(this, room.id) && this.roomHasBearer(room.id, session)) {
        lines.push("Somebody else's light holds the dark off this room.");
      }
      else if (!asDay && this.isDark(room.id) && !this.carriesLight(session) && cave.lampLights(this, room.id)) {
        lines.push("The lamp-man's lamp is open, and its yellow light lies over everything here.");
      }
      if (room.id === cave.RING_ROOM && this.openDoors.has(cave.RING_DOOR)) lines.push("The tenth stone in the middle stands up on its edge, and steps go down under it into the cold.");
      const curing = this.curingCount(room.id);
      const shownCure: Record<string, number> = {};
      // Loose loot is COLLECTED, not spilled line-by-line: on entry a big pile
      // condenses to a count; a deliberate `look` (itemized) lists it in full.
      // Curing racks show either way — they're your process, not scatter.
      const loose: string[] = [];
      for (const itemId of this.ground.get(room.id) ?? []) {
        const t = world.itemTemplates.get(itemId);
        if (!t) continue;
        shownCure[itemId] = (shownCure[itemId] ?? 0) + 1;
        // The first N copies (N = curing timers) hang in the racks; the rest are loose.
        // A lottery piece reads its rolled adjective on the stone (099) — the
        // find is visible before you stoop, which is the whole thrill.
        const shown = cap(this.floorLootName(itemId, room.id));
        if (shownCure[itemId] <= (curing[itemId] ?? 0)) lines.push(`${shown} hangs in the smoke-racks, curing.`);
        else loose.push(`${shown} ${wildPlaces.lies(this, room.id, itemId)}.`);
      }
      // A body a creature's vital shot stiffened, its owner's alone (body.ts).
      lines.push(...body.roomLines(this, room.id, session.pubkey));
      // A dropped journal (or an unrolled map) lies here too — someone's spilled
      // hunting. A map isn't a book: it doesn't read "pages open to the dark".
      for (const inst of this.groundInstances.get(room.id) ?? []) {
        const t = world.itemTemplates.get(inst.itemId);
        if (!t) continue;
        const paper = inst.itemId === JOB_NOTE ? jobs.noteName(this, inst.journalId) ?? t.name : "";
        loose.push(MAP_ITEMS.has(inst.itemId)
          ? `${cap(t.name)} lies here, unrolled and going soft in the damp.`
          : paper ? `${cap(paper)} lies here, folded small.`
          : inst.itemId === JOB_FIND ? `${cap(t.name)} lies here, wrapped tight and tied off.`
          : inst.itemId === JOB_PARCEL ? `${cap(t.name)} lies here, its seals unbroken.`
          : `${cap(t.name)} lies here, its pages open to the dark.`);
      }
      // The wall of loot becomes a glance you can act on: a count and a nudge to
      // look. Below the threshold it just reads out — a couple of things is no wall.
      if (itemized || loose.length <= FLOOR_ITEMS_BRIEF) {
        for (const l of loose) lines.push(l);
      } else if (loose.length) {
        lines.push(`Loot lies scattered across ${groundWord(this.regionOf(room.id), room.id, true)} — ${loose.length} things in all. ('look' to pick them out.)`);
      }
      // A CORVID NEST, and what is in it. Only the THREE fixed pools (RAVEN_NEST_ROOMS)
      // can hold a nest — every corvid in the world carries to the nearest of
      // them, so the high road, the grave ground and the far rise each have
      // their own shared pile. The hoard lives here — hidden, off the floor,
      // unreachable by hand (it is a nest, not a spill). The room only says a
      // nest IS here, and that it is kept or bare: the way in is feeding the
      // raven that works this pool, which parts with a piece sometimes and
      // never a certainty. The tell is the whole discovery mechanic — you learn
      // a raven is worth feeding by standing where its nest is.
      // A BARE NEST IS STILL A NEST, and it has to say so — learning that a
      // raven is worth feeding is the whole discovery, and a pool that goes
      // silent whenever it happens to be empty teaches nobody anything. Kept
      // or bare, the room names it; only the second half changes.
      if (RAVEN_NEST_ROOMS.includes(room.id)) {
        lines.push(this.nests.get(room.id)?.length
          ? "High above, wedged where the light hardly reaches, a raven's nest is tucked in — and something in it glints. (feed the raven here, and it may fetch you a piece)"
          : "High above, wedged where the light hardly reaches, a raven's nest is tucked in — sticks and wire and nothing else in it today. (the birds keep what they find here)");
      }
      // THE SHRINE KEEPS THE COLD (2026-09-01). Your own promise, named in the
      // room — per wanderer, so one person's bank never reads as another's.
      if (ALTAR_ROOMS.has(room.id) && this.altarHearts.has(session.pubkey)) {
        lines.push("A still-cold heart lies on the altar, kept for you. (take it when you come for it)");
      }
      for (const cache of world.caches) {
        if (this.cacheRoomId(cache) !== room.id) continue;
        const locked = this.cacheLocked(cache);
        // A roaming chest, once looted, is hidden until it refills elsewhere — no
        // empty husk left behind to teleport. A fixed chest still shows its husk.
        if (!locked && this.cacheRoams(cache)) continue;
        lines.push(locked
          ? (cache.keyItem === ""
            ? `${cap(cache.name)} sits here, waiting to be opened.`
            : `${cap(cache.name)} sits here, locked.`)
          : `${cap(cache.name)} sits here, sprung and empty.`);
      }
    }
    for (const creature of this.creatures.values()) {
      if (indoors || creature.roomId !== room.id) continue;
      // OFF THE MAP is not "hidden": the summit's animal is out over the world
      // and the ring is genuinely empty (ai.drakePassage). It keeps the summit
      // as its roomId because that is where it lands, so this scan — which reads
      // the creature table rather than the room index — has to say so itself.
      // The empty bowl IS the prize; printing the animal into it would hand back
      // the whole passage.
      if (creature.aloft !== undefined) continue;
      const t = world.mobTemplates.get(creature.templateId)!;
      // A lurker lying in wait is unseen — it isn't in the room at all, until it
      // strikes. UNLESS you carry a flame: torchlight finds it pressed into its
      // crevice before it can spring, and the ambush is spoiled (wakeListeners).
      if (this.mossUnseen(creature, session)) continue; // a still sloth in its moss
      // Gone back into the dark mid-fight with nowhere to go (styles.ts): it waits
      // to come again, and the picture holds it faint with no chip, so the words
      // do not name it standing here either.
      if (LURKERS.has(creature.templateId) && creature.hidden && creature.target && !creature.joinedOpenly) continue;
      const hiddenLurker = LURKERS.has(creature.templateId) && creature.hidden && !creature.target;
      const foundBy = hiddenLurker ? ai.lurkerFoundBy(this, session) : ""; // only what spoils its drop finds it (ai.lurkerFoundBy)
      if (hiddenLurker && !foundBy) continue;
      if (hiddenLurker) {
        lines.push(`${cap(t.name)} is here, caught in ${foundBy} before it could spring — pressed into a crevice, watching.${creature.hp < t.max_hp ? ` (${this.condition(creature)})` : ""}`);
        continue;
      }
      // A sentinel reads by its state: asleep and steppable, or awake and barring the stair.
      if (SENTINELS.has(creature.templateId)) {
        const heads = HOUND_HEADS.get(creature.templateId) ?? "all three heads";
        lines.push(this.sentinelAwake(creature)
          ? `${cap(t.name)} is awake, ${heads} up and barring the way down.${creature.hp < t.max_hp ? ` (${this.condition(creature)})` : ""}`
          : `${cap(t.name)} sprawls across the stair, ${heads} asleep. For now.`);
        continue;
      }
      const tell = ai.creatureTell(this, creature, session.pubkey);
      // In fog the tell already says "you cannot read it" — so the glance must
      // not then hand over its exact wounds and its haul in the same breath.
      const fogged = events.foggy(this, room.id);
      const redEyes = !asDay && isBloodMoon() && HOLLOW.has(creature.templateId) && !notBone.blank(creature.templateId) ? BLOOD_MOON_EYES_ROOM : "";
      lines.push(`${cap(t.name)} is here${fogged ? "" : this.bearsClause(creature)}${tell ? `, ${tell}` : ""}${fogged ? "" : redEyes}.${!fogged && creature.hp < t.max_hp ? ` (${this.condition(creature)})` : ""}`);
    }
    // THE DEAD ON THE GROUND, named (2026-11-10: a look said only that something
    // was killed here, while 'look rat' found the rat). The same bodies the
    // picture lays (chips.bodiesIn); look at one to read how it died.
    for (const id of indoors ? [] : chips.bodiesIn(this, room.id)) {
      const it = id === "nomad" ? "wanderer" : (world.mobTemplates.get(id)?.name ?? "").replace(/^(an?|the) /i, "");
      if (it) lines.push(HOLLOW.has(id) ? `What is left of the ${it} lies here.` : `A dead ${it} lies here.`);
    }
    // Blood on a stranger's hands is a CLOSE read: the fog swallows it and the
    // rain runs it off them. The room glance only carries the mark in weather
    // that lets you see it — same law as the look (verbs.describePlayer).
    const canReadStains = !events.foggy(this, room.id) && !events.raining(this, room.id);
    for (const s of this.sessions.values()) {
      // Somebody behind a barred door is not standing on the ground with you
      // (mig 172) — you cannot see them, name them, or put steel in them. The
      // doors themselves are counted by denRoomLine, without names.
      // ...and inside a house, only who is in that house with you.
      const withYou = indoors ? den.insideOf(this, s.pubkey) === den.insideOf(this, session.pubkey) : this.reachable(s);
      if (s.pubkey !== session.pubkey && s.roomId === room.id && withYou) {
        // THE ONE BIT A PERSON USED TO CARRY (rome, 2026-08-30). "X is here,
        // resting." was the whole of it, against a creature line that hangs six
        // things off a beast. A posture is read the same way a bearing is: it is
        // here because whoever struck it is still in it, and it says what they
        // are doing without saying a word.
        const pose = s.pose ? poseAtRoom(s.roomId, s.pose) : undefined;
        const poseClause = pose ? `, ${pose.read.replace("{what}", s.poseAt ?? "something")}` : s.resting ? ", resting" : "";
        lines.push(`${s.name} is here${poseClause}.${canReadStains ? pvp.bloodClause(this, s.pubkey) : ""}`);
      }
    }
    const other = indoors ? "" : wanderer.roomLine(this, room.id);
    if (other) lines.push(other);
    if (!indoors) lines.push(...bridge.roomLines(this, room.id), ...bridgeHold.roomLines(this, room.id), ...unthank.roomLines(this, room.id), ...cutter.roomLines(this, session)); // the bridge, and the people of Unthank
    return lines.join("\n");
  }

  // A sentinel is awake (and barring the way down) while its wake-clock runs.
  public sentinelAwake(creature: Creature): boolean {
    return !!creature.wakeUntil && Date.now() < creature.wakeUntil;
  }

  public condition(creature: Creature): string {
    const tmpl = this.world!.mobTemplates.get(creature.templateId)!;
    const f = creature.hp / tmpl.max_hp;
    // Bone doesn't scratch or bleed toward death — it chips, cracks, and comes
    // apart. The HOLLOW read their damage in their own material.
    const own = notBone.state(tmpl.id, f); // ...and mud, straw and drowned flesh in theirs
    if (own) return own;
    if (HOLLOW.has(tmpl.id)) {
      if (f >= 1) return "whole";
      if (f > 0.66) return "chipped";
      if (f > 0.33) return "cracked";
      return "coming apart";
    }
    if (f >= 1) return "unhurt";
    if (f > 0.66) return "scratched";
    if (f > 0.33) return "wounded";
    return "near death";
  }

  // "You hack at a scabby rat" - the verb varies by the weapon in your hand,
  // then the caller tacks on " for N" and the rest. A cutting edge cuts, a
  // maul cracks, a spear drives, a bare fist clouts, a plain blade just hits.
  public playerHit(weapon: { tmpl: ItemTemplate } | null | undefined, name: string): string {
    const t = weapon?.tmpl;
    // The weapon's own voice first (by id); fall back to the family register
    // (edge/blunt/spear/fist/plain) for anything without a bespoke pool.
    const pool = t && WEAPON_VERBS[t.id]
      ? WEAPON_VERBS[t.id]
      : PLAYER_HIT[!t
        ? "fist"
        : t.bleed > 0 ? "edge"
        : t.stun > 0 ? "blunt"
        : t.sweep > 1 || t.speed > 1 ? "spear"
        : "plain"];
    return "You " + pick(pool).replace(/\{n\}/g, name);
  }

  // "A scabby rat sinks its teeth into you" - the register follows the kind of
  // thing swinging: teeth for the living beasts, cold weight for the drowned,
  // a thin knife for the cutpurses, dead bone for the hollow, a plain blow else.
  // A named boss outranks every register - the six of them are hand-written.
  // Inside BITERS the pool splits by anatomy: a beak stabs, a coiled thing
  // fastens and rolls, small vermin nip, and everything left keeps its jaws.
  private creatureHit(templateId: string): string {
    const boss = MOB_HIT[templateId];
    if (boss) return pick(boss);
    // COILS before DROWNERS, and only here: the congers sit in DROWNERS for the
    // seize-and-drown MECHANIC, but every other member of that Set is a drowned
    // dead man and the water voice was written for them. A conger is a live
    // animal with its teeth raked backward — it should speak in its own register
    // and still drown you by the same rule.
    const pool = COILS.has(templateId) ? CREATURE_HIT.coils
      : DROWNERS.has(templateId) ? CREATURE_HIT.water
      : THIEVES.has(templateId) ? CREATURE_HIT.knife
      : BITERS.has(templateId)
        ? (BEAKS.has(templateId) ? CREATURE_HIT.beak
          : COILS.has(templateId) ? CREATURE_HIT.coils
          : SMALL_BITE.has(templateId) ? CREATURE_HIT.vermin
          : CREATURE_HIT.teeth)
      : HOLLOW.has(templateId) ? CREATURE_HIT.bone
      : CREATURE_HIT.plain;
    return pick(pool);
  }

  // The vitals-lottery killing blow, in the same register as creatureHit - so the
  // headshot reads like the thing that landed it (jaws to the throat, iron to the
  // heart), not one generic line.
  private creatureVitals(templateId: string): string {
    const boss = MOB_VITALS[templateId];
    if (boss) return pick(boss);
    const pool = COILS.has(templateId) ? CREATURE_VITALS.coils // see creatureHit
      : DROWNERS.has(templateId) ? CREATURE_VITALS.water
      : THIEVES.has(templateId) ? CREATURE_VITALS.knife
      : BITERS.has(templateId)
        ? (BEAKS.has(templateId) ? CREATURE_VITALS.beak
          : COILS.has(templateId) ? CREATURE_VITALS.coils
          : SMALL_BITE.has(templateId) ? CREATURE_VITALS.vermin
          : CREATURE_VITALS.teeth)
      : HOLLOW.has(templateId) ? CREATURE_VITALS.bone
      : CREATURE_VITALS.plain;
    return pick(pool);
  }

  // The vitals-lottery killing blow, PLAYER side - the weapon type finds the vital
  // it's made for (pierce -> the throat/skull driven through, edge -> the throat
  // opened, blunt -> the skull, thrust -> the heart). Pierce is checked before the
  // stat registers so a pick reads as a point, not a "plain" blow.
  // How much armor a weapon's blow ignores: a pick's narrow point (per
  // weapon) or a blunt weapon's crushing weight (BLUNT_ARMOR_IGNORE, any stun>0),
  // whichever is greater. The single source for both damage paths. The rolled
  // needling/weighted traits (099) add their +1 each here too, so the ambush
  // opener and the PvP round read them the same way the PvE round's inline
  // math always has.
  public armorIgnore(weapon: { tmpl: ItemTemplate; carried?: CarriedItem } | null | undefined): number {
    if (!weapon) return 0;
    const pierce = (trait(weapon.tmpl, "pierce") ?? 0) + (weapon.carried && this.itemRolled(weapon as { tmpl: ItemTemplate; carried: CarriedItem }, "needling") ? 1 : 0);
    const blunt = weapon.tmpl.stun > 0
      ? BLUNT_ARMOR_IGNORE + (weapon.carried && this.itemRolled(weapon as { tmpl: ItemTemplate; carried: CarriedItem }, "weighted") ? 1 : 0)
      : 0;
    return Math.max(pierce, blunt);
  }

  // Pick ONE killing wound for this weapon - the pair (killer's account and the
  // victim's) travels together, so the two never contradict each other about
  // where the blow landed. Every caller of a vitals kill picks here, once.
  public pickVitals(weapon: { tmpl: ItemTemplate } | null | undefined): { hit: string; taken: string } {
    const t = weapon?.tmpl;
    const reg = !t ? "fist"
      : hasTrait(t, "piercing") ? "pierce"
      : t.bleed > 0 ? "edge"
      : t.stun > 0 ? "blunt"
      : t.sweep > 1 || t.speed > 1 ? "spear"
      : "plain";
    return pick(VITALS_KILLS[reg]);
  }

  // The killer's line for a picked wound: "You <hit>" + a varied finality.
  public vitalsHit(kill: { hit: string }, name: string): string {
    return "You " + kill.hit.replace(/\{n\}/g, name) + pick(VITALS_KICKER);
  }

  // PvE convenience: the mob has no client, so only the killer's side is read.
  public playerVitalsVerb(weapon: { tmpl: ItemTemplate } | null | undefined, tmpl: MobTemplate): string {
    const own = notBone.ends(tmpl.id); // chalk has no throat (not-bone.ts)
    return this.vitalsHit(own ? { hit: pick(own) } : this.pickVitals(weapon), tmpl.name);
  }

  // Carried loot lives ON the holder. An elite spawns bearing its gear (or not)
  // by a roll - so the prize is visible before the fight, and killing an armed
  // one always spills it. Fodder and pups bear nothing.
  public rollCarry(tmpl: MobTemplate): string[] | undefined {
    if (tmpl.gear_item && chance(tmpl.gear_drop)) return [tmpl.gear_item];
    return undefined;
  }


  // Locked & full (openable) until the moment it's looted, then sprung and
  // empty until its refill clock runs out.
  public cacheLocked(cache: Cache): boolean {
    const back = this.cacheSpent.get(cache.id) ?? 0;
    return Date.now() >= back && !lamps.boxStaysEmpty(this, this.cacheRoomId(cache), back); // Godleave's, while its part is held
  }

  // Roaming chests (rome, 2026-07-10): a chest is no longer nailed to one room.
  // Its config room in the `caches` table now only fixes its TIER (gate/upper/
  // deep via regionOf); on each refill it relocates to a random room of that
  // tier - never a safe hideaway or a gate, so all chest loot carries risk (this
  // is what pulled box-bone/box-crack out of the safe rooms). The King's Hoard
  // is the one exception: the boss's treasure stays put. The secret doors'
  // prize boxes are the same exception, for a sharper reason - the DOOR is the
  // lock, and a box that roamed away would leave the door guarding nothing.
  // Finding a chest becomes exploration + luck; the supply (chest COUNT) is
  // unchanged, so scarcity holds.
  public cacheRoams(cache: Cache): boolean {
    if (cache.id === caveShift.SLEEPER_BOX) return true; // the bottom floor, never its hollow
    return !DOOR_PRIZE_BOXES.has(cache.id) && !STAYS_HOME_BOXES.has(cache.id);
  }

  // Rooms a chest may roam to: its own tier, minus every gate and hideaway.
  // A row set on a gate takes the tier of the country that gate stands in:
  // regionOf calls every gate "gate", and with gates barred that left an empty
  // pool, so the mountain's three gate chests came back to the doorstep at every
  // refill.
  private cacheEligibleRooms(cache: Cache): string[] {
    const world = this.world!;
    if (cache.id === caveShift.SLEEPER_BOX) return caveShift.SLEEPER_BOX_ROOMS.filter((r) => world.rooms.has(r) && !world.safeRooms.has(r) && !world.entryRooms.has(r));
    const own = BOX_GROUND[cache.id]; // the north's, each on its own ground
    if (own) return own.filter((r) => world.rooms.has(r) && !world.safeRooms.has(r) && !world.entryRooms.has(r));
    const tier = world.rooms.get(cache.roomId)?.region || this.regionOf(cache.roomId);
    const out: string[] = [];
    for (const r of world.rooms.values()) {
      if (world.safeRooms.has(r.id) || world.entryRooms.has(r.id)) continue;
      if (this.regionOf(r.id) === tier) out.push(r.id);
    }
    return tier === "goodleave" ? lamps.boxRooms(this, out) : out;
  }

  // Drop the chest into a fresh eligible room (or hold at its config room if a
  // fixed chest, or if - impossibly - its tier has no risky rooms).
  private placeCache(cache: Cache): void {
    if (!this.cacheRoams(cache)) { this.cacheRoom.set(cache.id, cache.roomId); return; }
    let pool = this.cacheEligibleRooms(cache);
    // the sleeper's box turns up somewhere NEW each time (2026-12-02: a roll put it
    // back in the room it had just been opened in)
    const was = this.cacheRoom.get(cache.id);
    if (cache.id === caveShift.SLEEPER_BOX && was && pool.some((r) => r !== was)) pool = pool.filter((r) => r !== was);
    this.cacheRoom.set(cache.id, pool.length ? pool[randInt(0, pool.length - 1)] : cache.roomId);
  }

  // Where the chest is right now - placed on first ask (so a warm world scatters
  // its chests the moment this ships, no reseed).
  public cacheRoomId(cache: Cache): string {
    // A door box is where its row says, always: a saved spot would outlive a
    // migration that moves it (the casket sat in the Grey Lie ten days after
    // mig 333 put it back in the glade).
    if (!this.cacheRoams(cache)) return cache.roomId;
    let room = this.cacheRoom.get(cache.id);
    // A saved spot on a gate is the old doorstep bug: it moves off at once.
    // ...and the sleeper's box, saved in its hollow while it kept that room, or
    // anywhere off the bottom floor, moves at once (rome, 2026-12-02).
    const offFloor = !!room && cache.id === caveShift.SLEEPER_BOX && !caveShift.SLEEPER_BOX_ROOMS.includes(room);
    const shutIn = !!room && lamps.held(this, room) && lamps.boxShutIn(this, room, this.cacheSpent.get(cache.id) ?? 0);
    if (!room || this.world!.entryRooms.has(room) || offFloor || shutIn) { this.placeCache(cache); room = this.cacheRoom.get(cache.id)!; }
    return room;
  }


  // The room-line clause for what a creature visibly bears: "clad in warden's
  // plate", "wielding a graveblade", "dragging a bone shiv". No leading article.
  // The close read of a hoarder: every piece it has taken, counted, so you can
  // price the fight before you start it. Empty string for anything that isn't a
  // hoarder (or a hoarder that hasn't found anything yet), so the caller falls
  // back to the ordinary bears clause.
  public hoardManifest(creature: Creature): string {
    if (!HOARDERS.has(creature.templateId) || !creature.carries?.length) return "";
    const names = creature.carries
      .map((id) => this.world!.itemTemplates.get(id)?.name)
      .filter((n): n is string => !!n);
    if (!names.length) return "";
    return ` Hung on it, lashed and knotted and swinging: ${names.join(", ")}.`
      + ` (${names.length} ${names.length === 1 ? "piece" : "pieces"} — all of it falls where it falls.)`;
  }

  // What it carries, and first what it is dressed in for a feast (zone-data FEAST_COSTUMES).
  public bearsClause(creature: Creature): string {
    return feastCostume(creature.templateId) + this.carriesClause(creature);
  }
  private carriesClause(creature: Creature): string {
    if (!creature.carries?.length) return "";
    // A hoarder can be wearing eight things, and eight "and"s would bury the
    // room line. It gets a WEIGHT instead of a manifest — you can see it's laden
    // and roughly how badly, and the two most recent pieces (the top of the
    // pile) are the ones that read. `look` at it for the full inventory.
    if (HOARDERS.has(creature.templateId)) {
      const n = creature.carries.length;
      const top = creature.carries.slice(-2).map((id) => this.world!.itemTemplates.get(id)?.name).filter(Boolean);
      const heft = n >= HOARD_CARRY_CAP ? "hung to the point of staggering with"
        : n >= HOARD_KEEP ? "hung about with"
        : "carrying";
      if (!top.length) return "";
      const rest = n - top.length;
      return `, ${heft} ${top.join(" and ")}${rest > 0 ? ` and ${rest} more dead men's things` : ""}`;
    }
    // ONE VERB, AND A PAIR IS A PAIR (rome, 2026-11-14: a dire hyena was "dragging a
    // tattered cloak and dragging a tattered cloak"). Each verb is said once with all it
    // covers, and two of the same thing are counted, not named twice.
    const byVerb = new Map<string, Map<string, number>>();
    for (const id of creature.carries) {
      const t = this.world!.itemTemplates.get(id);
      if (!t) continue;
      // A beast drags everything in its jaws; only something with hands wields or wears.
      const verb = haulsLoot(creature.templateId) ? "dragging"
        : t.slot === "weapon" ? "wielding" : isLantern(t.id) ? "holding up" : t.slot === "" ? "dragging" : "clad in";
      const names = byVerb.get(verb) ?? new Map<string, number>();
      names.set(t.name, (names.get(t.name) ?? 0) + 1);
      byVerb.set(verb, names);
    }
    const clauses = [...byVerb].map(([verb, names]) =>
      `${verb} ${[...names].map(([name, n]) => countedName(name, n)).join(" and ")}`);
    return clauses.length ? `, ${clauses.join(" and ")}` : "";
  }

  public findCreatureIn(roomId: string, arg: string, viewer?: Session): Creature | null {
    // "attack second hyena" / "look hyena 2": duplicates count in the same
    // order the room glance lists them, so what you read is what you address.
    // WITH A VIEWER, only what that viewer's room list shows is counted
    // (2026-12-07): a faded crawler ahead of a visible one made the visible one '2'.
    const { nth, rest } = parseOrdinal(arg);
    let seen = 0;
    for (const creature of this.creatures.values()) {
      if (creature.roomId !== roomId) continue;
      if (viewer && this.lurkerUnseen(creature, viewer)) continue;
      // ...AND SO IS A THING THAT IS OFF THE MAP. This scan reads the creature
      // table directly rather than the room index, so it does not get the aloft
      // filter for free (ai.drakePassage) — and the summit's animal keeps the
      // summit as its roomId the whole time it is out over the world, because
      // that is where it comes home to. Without this line you could stand in an
      // empty bowl and open a fight with something a hundred miles west of you.
      // Exactly the lurker's rule below, for the opposite reason.
      if (creature.aloft !== undefined) continue;
      const tmpl = this.world!.mobTemplates.get(creature.templateId)!;
      if (nameMatches(tmpl.name, rest) && ++seen === nth) return creature;
    }
    return null;
  }

  // A lurker lying in wait ISN'T THERE until it springs - the room glance says
  // so, and every lookup that addresses a creature by name has to agree, or the
  // ambush is a fiction. Naming it (look/attack/throw) used to find it and hand
  // back its description, so a player who knew the roster could sweep every room
  // and never be jumped again - the whole archetype, defeated by typing a word
  // (rome, 2026-07-12). Torchlight is the honest counter: carry a flame and the
  // room shows it pressed into its crevice, so it becomes addressable.
  // WHAT THE PICTURE SHOWS STANDING IN THE DARK, said quietly (rome, 2026-11-15): the
  // picture draws the creatures in a pitch-black room (chips.sendCtx), so the words
  // name them too, in the lore look under the dark's own line. The same set the
  // picture stands up: a sloth in its moss is not there, and a lurker lying in wait
  // is only its faint shape, never named.
  public shapesInTheDark(session: Session): string {
    const world = this.world!;
    const counts = new Map<string, number>();
    for (const c of this.creaturesInRoom(session.roomId)) {
      if (this.mossUnseen(c, session)) continue;
      if (LURKERS.has(c.templateId) && c.hidden && !c.joinedOpenly) continue;
      const name = world.mobTemplates.get(c.templateId)?.name;
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const pale = cutter.roomLines(this, session).map((l) => "\n" + l).join(""); // the dark does not hide the letter-cutter
    const felt = goodleave.feltUnderfoot(this, session.roomId), floor = felt ? `\n${LORE_LINE}${felt}` : "";
    if (!counts.size) return floor + pale;
    const said = [...counts].map(([name, n]) => countedName(name, n));
    const list = said.length === 1 ? said[0]! : `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}`;
    return `\n${LORE_LINE}Something is standing in it with you, close: ${list}.${floor}${pale}`;
  }

  /** Not in this viewer's room list (2026-12-07: ONE RULE for the list, a
   *  named look, an attack, a throw and the ordinals): off over the world, a sloth
   *  in its moss, a lurker gone back into the dark mid-fight, or one lying in wait
   *  that nothing has caught in its light (ai.lurkerFoundBy, as the list has it). */
  public lurkerUnseen(creature: Creature, session: Session): boolean {
    if (creature.aloft !== undefined) return true;
    if (this.mossUnseen(creature, session)) return true;
    if (!LURKERS.has(creature.templateId) || !creature.hidden) return false;
    if (creature.target) return !creature.joinedOpenly;
    return !ai.lurkerFoundBy(this, session);
  }

  // THE MOSSED SLOTH (MOSS_SPOT): it is usually not seen at all - no line, no
  // chip, no picture, no name to address it by - and its slowness is how it
  // stays that way, so walking does not give it away (rome, 2026-10-21). A torch
  // in your hand finds it; so does a fight. The roll is per player and per ten
  // minutes, so two looks agree with each other.
  public mossUnseen(creature: Creature, session: Session): boolean {
    if (goodleave.lies(creature)) return true; // among the dead, and counted with them (goodleave.ts)
    const spot = MOSS_SPOT[creature.templateId];
    if (spot === undefined || creature.target || this.carriesLight(session)) return false;
    const now = Date.now();
    const slot = Math.floor(now / MOSS_SPOT_SLOT_MS);
    return hashSeed(creature.id + "|" + session.pubkey + "|" + slot) % 1000 >= spot * 1000;
  }


  public findCarried(session: Session, arg: string): CarriedItem | null {
    for (const c of session.items) {
      // Match the name as SHOWN — a rolled piece reads "a muffled coat", so
      // "muffled" must target it, and a rolled copy must be distinguishable from
      // a plain one by its adjective (099). displayName == template name when
      // nothing rolled, so this is identical for all existing gear.
      if (this.world!.itemTemplates.get(c.itemId) && nameMatches(this.displayName(c), arg)) return c;
    }
    return null;
  }

  // The sharpest thing in the pack does the biting - no wield verb needed.
  // The item worn/wielded in a given slot, or null. At most one per slot.
  public equippedItem(session: Session, slot: string): { carried: CarriedItem; tmpl: ItemTemplate } | null {
    for (const c of session.items) {
      if (!c.equipped) continue;
      const t = this.world!.itemTemplates.get(c.itemId);
      if (t && t.slot === slot) return { carried: c, tmpl: t };
    }
    return null;
  }

  // A stat scaled by how worn the gear is: a dull blade bites softer, thinned
  // mail turns less. Rounds up, so a piece keeps a sliver of use until it breaks.
  private effStat(base: number, condition: number): number {
    if (base <= 0) return 0;
    return Math.max(0, Math.ceil(base * Math.max(0, condition) / 100));
  }
  public effDmg(g: { carried: CarriedItem; tmpl: ItemTemplate }): number {
    return this.effStat(g.tmpl.dmg, g.carried.condition);
  }

  // Every equipped piece, so armor and weight can sum across the whole kit.
  private *equippedAll(session: Session): Generator<{ carried: CarriedItem; tmpl: ItemTemplate }> {
    for (const c of session.items) {
      if (!c.equipped) continue;
      const t = this.world!.itemTemplates.get(c.itemId);
      if (t) yield { carried: c, tmpl: t };
    }
  }

  // Total damage the worn kit turns away from each hit that lands - the SUM of
  // every armor-bearing slot (body, helm, feet, cloak), each scaled by its wear.
  public equippedArmor(session: Session): number {
    let total = 0;
    for (const g of this.equippedAll(session)) {
      if (ARMOR_SLOTS.has(g.tmpl.slot) && g.tmpl.armor > 0) total += this.effStat(g.tmpl.armor, g.carried.condition);
    }
    return total;
  }

  // The burden you carry: the SUM of every equipped piece's weight - armor,
  // shield, AND the weapon in your hand. 0 total = quick on your feet (dodge,
  // clean flight); a heavy blade costs you your footwork same as heavy plate.
  public wornWeight(session: Session): number {
    let total = 0;
    for (const g of this.equippedAll(session)) total += this.effectiveWeight(g);
    return total;
  }

  // Use the same per-piece load for exhaustion, mobility and noise flavor.
  // Template and rolled traits each count once; opposing traits cancel.
  private effectiveWeight(g: { carried: CarriedItem; tmpl: ItemTemplate }): number {
    const swing = (this.itemRolled(g, "balanced") ? BALANCE_KG : 0) - (this.itemRolled(g, "cumbersome") ? BALANCE_KG : 0);
    return Math.max(0, g.tmpl.weight - swing);
  }

  // Just the ARMOR the body wears (helm/body/cloak/feet) - NOT the weapon and
  // shield in your hands. wornWeight lumps all of it for the load math; this
  // splits out real armor so the noise flavor can tell "plate rings" from "the
  // rock and shield in your hands knock" - the sound has to match what's heavy.
  public wornArmorWeight(session: Session): number {
    let total = 0;
    for (const g of this.equippedAll(session)) if (ARMOR_SLOTS.has(g.tmpl.slot)) total += this.effectiveWeight(g);
    return total;
  }

  // The steel on you, worn and in hand - what a lightning bolt looks for.
  public wornSteelWeight(session: Session): number {
    let total = 0;
    for (const g of this.equippedAll(session)) if (isMetal(g.tmpl.id)) total += this.effectiveWeight(g);
    return total;
  }

  // Fighting from behind a shield drags every blow you deal, in PROPORTION to how
  // much it guards: a buckler's-worth of block is free, everything above it costs
  // offense on a smooth slope (SHIELD_DRAG_FREE / SHIELD_DRAG_PER_BLOCK). Off the
  // shield's own block - the guarded stance pays its own offense through STANCE.
  public wallDrag(session: Session): number {
    const block = this.shieldRaised(session)?.tmpl.block ?? 0;
    return 1 - Math.max(0, block - SHIELD_DRAG_FREE) * SHIELD_DRAG_PER_BLOCK;
  }

  // THE PACK WEIGHS HALF (2026-12-04): everything carried and not worn, gear and
  // trophies alike, at PACK_WEIGHT_SHARE of its own kilos (a balanced or cumbersome
  // piece as it would wear). Food is free. Lockbox and vault are not on you.
  public packWeight(session: Session): number {
    let kg = 0;
    for (const c of session.items) {
      if (c.equipped) continue;
      const tmpl = this.world!.itemTemplates.get(c.itemId);
      if (!tmpl || tmpl.edible) continue;
      kg += this.effectiveWeight({ carried: c, tmpl });
    }
    return kg * PACK_WEIGHT_SHARE;
  }
  // WHAT THE PACK'S WEIGHT IS (2026-12-04): iron when spare gear is most of its
  // kilos, a haul (pelts, bell metal, salt, the spoils) when the rest is. Since
  // trophies weigh, a pack of furs must not be told it clanks.
  public packIsIron(session: Session): boolean {
    let gear = 0, rest = 0;
    for (const c of session.items) {
      if (c.equipped) continue;
      const tmpl = this.world!.itemTemplates.get(c.itemId);
      if (!tmpl || tmpl.edible) continue;
      if (tmpl.slot !== "") gear += this.effectiveWeight({ carried: c, tmpl }); else rest += this.effectiveWeight({ carried: c, tmpl });
    }
    return gear >= rest;
  }
  // A pack loading you past PACK_QUIET_KG rides heavy and loud - the mule's tax.
  public burdened(session: Session): boolean {
    return this.packWeight(session) > PACK_QUIET_KG;
  }
  // THE LOAD LAW, one number (2026-07-19): worn armor/weapon/shield weight + the
  // pack at half its kilos. Dodge, noise, and the parting-cut all read this -
  // light is quick/quiet/free-to-leave, heavy is none of those.
  public loadOf(session: Session): number {
    return this.wornWeight(session) + this.packWeight(session);
  }
  // Poise rides WORN mass alone (a loaded pack doesn't help you keep your feet):
  // the fraction (0..POISE_CAP) a control effect is reduced by. Combined with the
  // resist traits STRONGEST-WINS (see the CC sites), never stacked.
  public poiseOf(session: Session): number {
    if (this.wearsTrait(session, SIG.upright)) return POISE_CAP; // SIGNATURE: the last watch
    return Math.min(POISE_CAP, this.wornWeight(session) * POISE_PER_WEIGHT);
  }
  // The quick-foot dodge added to a foe's miss chance: real evasion when light,
  // scaling to nothing as the load climbs to DODGE_ZERO_AT.
  // Your stance's share of your blow. The Last Bear's guard keeps more of it (SIGNATURE).
  public stanceAtk(session: Session): number {
    return session.stance === "guarded" && this.wearsTrait(session, SIG.bearGuard) ? SIG_GUARDED_ATK : STANCE[session.stance].atk;
  }
  // How many blows can land on you a tick. The Turnpike lets two past the bar (SIGNATURE).
  public dogpileCap(session: Session | undefined): number {
    return session && this.wearsTrait(session, SIG.twoAbreast) ? SIG_DOGPILE : DOGPILE_CAP;
  }
  public dodgeBonus(session: Session): number {
    if (this.wearsTrait(session, SIG.unburdened)) return DODGE_MAX; // SIGNATURE: the bounds hood
    return Math.max(0, DODGE_MAX * (1 - this.loadOf(session) / DODGE_ZERO_AT));
  }

  // The verdigris-thing's touch is rust: a landed blow blooms green on ONE
  // random worn piece - armor slots and shield, never the weapon in your moving
  // hand. Soft and steady (CORRODE_WEAR), aimed at your equity, not your blood;
  // the seal's slower wear applies inside wear(), so sealed kit resists.
  // Nothing worn = nothing to eat; the naked player shrugs.
  private async corrodeTouch(victim: Session, tmpl: MobTemplate): Promise<void> {
    const pieces = [...this.equippedAll(victim)].filter((g) => g.tmpl.slot !== "" && g.tmpl.slot !== "weapon");
    if (pieces.length === 0) return;
    const g = pick(pieces);
    await this.wear(victim, g.carried, g.tmpl, CORRODE_WEAR);
    // Not every touch gets a line (it'd drown the fight); enough to teach.
    if (this.equippedItem(victim, g.tmpl.slot) && chance(0.35)) {
      this.fxPose(victim.roomId, tmpl.id, "lay-on-the-hand");
      this.send(victim, `Green bloom spreads where ${tmpl.name} touched — ${g.tmpl.name} pits and flakes.`, "dmgin");
    }
  }

  // Does THIS carried instance carry the tag - its template's OR its own roll
  // (099)? Unlike wearsTrait (whole-kit, boolean-only fold), keen/balanced/honed
  // are properties of the specific weapon in hand, not the whole body, so they
  // read off one item, not every equipped slot.
  public itemRolled(g: { carried: CarriedItem; tmpl: ItemTemplate } | null, tag: string): boolean {
    if (!g) return false;
    return hasTrait(g.tmpl, tag) || (g.carried.rolledMap?.get(tag) ?? 0) > 0;
  }

  // Does any EQUIPPED piece carry this trait? (Gear traits - reach, padded,
  // quiet, slick, strapped - are worn, not carried: a spear in the pack blunts
  // nothing.) Worn or not is asked here; how MANY is wornCount/ward, below.
  // Does anything equipped carry this trait tag? (The trait ledger, 098: tags
  // live on the item row - "padded", "quiet", "slick" - not in code sets.)
  // STAUNCHED (2026-08-03, the wood's answer to its own worst habit): moss-packed
  // linings and boiled hide don't stop a wound opening - wardhide and mailward
  // already do that - they stop it running. One tick less, every wound, from any
  // source. It is the FIRST thing in the game that touches bleed damage after
  // the fact: armour cannot, because a bleed is subtracted raw (see mig 151),
  // which is exactly why the two surface bosses hurt so much more than their
  // damage column said. A floor of one tick - nothing makes a cut free.
  public bleedTicksFor(session: Session): number {
    if (this.wearsTrait(session, SIG.clotting)) return SIG_BLEED_TICKS; // SIGNATURE: hulk's iron
    return Math.max(1, BLEED_TICKS - (this.wearsTrait(session, "staunched") ? 1 : 0));
  }

  public wearsTrait(session: Session, tag: string): boolean {
    for (const c of session.items) {
      if (!c.equipped) continue;
      // A worn piece carries the tag if its TEMPLATE has it (098) OR THIS copy
      // rolled it (099) — the two layers read as one, so a felt-lined boot is as
      // quiet as one the smith made quiet. This is the single fold-in point:
      // every mechanical trait consumed off worn gear routes through here.
      if (hasTrait(this.world!.itemTemplates.get(c.itemId), tag)) return true;
      if ((c.rolledMap?.get(tag) ?? 0) > 0) return true;
    }
    return false;
  }

  /** How many worn pieces carry `tag` (template or rolled), and what the ward is worth at that many (zone-data STACKED). */
  public wornCount(session: Session, tag: string): number {
    let n = 0;
    for (const c of session.items) {
      if (c.equipped && (hasTrait(this.world!.itemTemplates.get(c.itemId), tag) || (c.rolledMap?.get(tag) ?? 0) > 0)) n++;
    }
    return n;
  }
  public ward(session: Session, tag: string, one: number): number {
    return wardAt(tag, this.wornCount(session, tag), one);
  }

  // The COUNTED form of wearsTrait: the highest value of `tag` across equipped
  // pieces (template + rolled). 0 = absent. For traits whose number is the
  // point - thorns' cousin spiked:1, spiked:2 (2026-08-20).
  public wornTrait(session: Session, tag: string): number {
    let best = 0;
    for (const c of session.items) {
      if (!c.equipped) continue;
      best = Math.max(best, trait(this.world!.itemTemplates.get(c.itemId), tag), c.rolledMap?.get(tag) ?? 0);
    }
    return best;
  }

  // The pack's ceiling for THIS wanderer: PACK_CAP, plus what any worn
  // POCKETED piece lends (POCKETED_BONUS per tag - pocketed:1). The cap lives
  // in one place so every check, message and modal reads the same number
  // (2026-08-20).
  public packCap(session: Session): number {
    return PACK_CAP + POCKETED_BONUS * Math.max(0, this.wornTrait(session, "pocketed"));
  }

  // THE TRAIT LOTTERY (099). A fresh piece of world-loot may enter carrying one
  // rolled trait from its slot's pool - most roll nothing, and the roll never
  // duplicates what the template already grants (no double-quiet, no god-roll).
  // Returns a comma list (one tag, or ""). Keeper stock and already-owned gear
  // never call this - only fresh mints do.
  public rollTraits(tmpl: ItemTemplate | undefined): string {
    if (!tmpl || tmpl.slot === "") return "";
    const pool = TRAIT_POOL[tmpl.slot];
    // A LEGENDARY ALWAYS ROLLS (2026-11-17): its soft bonuses came off in mig
    // 402, so the lottery is how one copy differs from the next, flaws and all.
    if (!pool || (tmpl.rarity !== "legendary" && !chance(TRAIT_ROLL_ODDS))) return "";
    const dead = SIG_DEAD_ROLLS[sigOf(tmpl.traits) ?? ""] ?? []; // a roll its signature makes pointless
    // Class-locked weapon traits (weighted/needling/cleaving) only enter the
    // draw for a weapon of their own class — no wasted rolls on a mace that
    // can never use needling.
    // ...and the same guard on the OTHER axis a trait can be wasted on: what
    // the piece is made of. A river cobble cannot be oiled against rust and a
    // headstone cannot pit, so neither draw is offered there (TRAIT_MATERIAL).
    const stuff = materialOf(tmpl.id);
    const fits = (t: string) => !hasTrait(tmpl, t) && !dead.includes(t)
      && (WEAPON_CLASS_TRAIT[t]?.(tmpl) ?? true)
      && (TRAIT_MATERIAL[t]?.(stuff) ?? true);
    const options = pool.filter(fits);
    if (!options.length) return "";
    // THE DRAW IS OPEN (rome, 2026-08-13). Virtue is not the default and a flaw
    // is not a rider on one: every trait a piece rolls is drawn independently
    // from the good pool or the bad one, so all five shapes are reachable — one
    // good, one bad, two good, two bad, or one of each. A piece can simply be
    // badly made, the way things in the world are, and that is what makes
    // finding a good one worth anything.
    const bad = (BAD_TRAIT_POOL[tmpl.slot] ?? []).filter((t) => !hasTrait(tmpl, t) && !dead.includes(t));
    const goodLeft = [...options];
    const badLeft = [...bad];
    const out: string[] = [];
    const rolls = chance(SECOND_TRAIT_ODDS) ? 2 : 1;
    for (let i = 0; i < rolls; i++) {
      // Weighted, not a coin-flip: BAD_TRAIT_SHARE of draws come off the flaw
      // pool. Either pool falling empty hands the draw to the other rather than
      // wasting it, so a slot with no flaws defined still rolls normally.
      const useBad = badLeft.length > 0 && (goodLeft.length === 0 || chance(BAD_TRAIT_SHARE));
      const from = useBad ? badLeft : goodLeft;
      if (!from.length) break;
      out.push(from.splice(randInt(0, from.length - 1), 1)[0]);
    }
    return out.join(",");
  }

  // An item's name as it reads on the shelf and the floor, with its rolled trait
  // worn as an adjective ("a muffled cloak"). The paperdoll spells out what the
  // trait DOES once the piece is worn; the name just advertises that it's there.
  public displayName(c: CarriedItem): string {
    const base = this.world!.itemTemplates.get(c.itemId)?.name ?? c.itemId;
    if (c.itemId === JOB_NOTE) return jobs.noteName(this, c.journalId) ?? base; // whose it is
    return this.rolledName(c.itemId, base, c.rolledMap);
  }

  // What `look` appends for a rolled piece - the flavor + mechanic of whatever it
  // rolled (099). itemStat reads the TEMPLATE, so it never sees an instance roll;
  // this fills that in. Empty for plain gear. Leading space, sentence per trait.
  // The itemId is not decoration: the same trait says a different true thing
  // depending on what the piece is made of, and traitTell picks (zone-data).
  public rolledTell(itemId: string, rolled?: Map<string, number>): string {
    // A legendary's signature speaks first, every copy alike (legendary.ts).
    const sig = sigOf(this.world?.itemTemplates.get(itemId)?.traits);
    const own = sig ? legendary.SIG_TELL[sig] ?? "" : "";
    if (!rolled?.size) return own ? " " + own : "";
    const tells: string[] = own ? [own] : [];
    for (const tag of rolled.keys()) { const s = traitTell(tag, itemId); if (s) tells.push(s); }
    return tells.length ? " " + tells.join(" ") : "";
  }

  // The same, for a template id + a rolled string sitting on the floor (glance).
  public floorName(itemId: string, roomId: string): string {
    const base = this.world!.itemTemplates.get(itemId)?.name ?? itemId;
    const rolled = this.groundRolled.get(`${itemId}@${roomId}`);
    return rolled ? this.rolledName(itemId, base, parseTraits(rolled)) : base;
  }

  // Fold the first rolled tag's adjective into a name, after the article:
  // "a scavenger's coat" + quiet -> "a muffled scavenger's coat". The a/an
  // article re-agrees with the adjective now leading ("an oiled wrap", "a
  // quilted cap"); "the" and article-less names ("boots") are left alone.
  private rolledName(itemId: string, base: string, rolled?: Map<string, number>): string {
    if (!rolled?.size) return base;
    // ...UNLESS THE NAME ALREADY SAYS IT. A smith who names a thing the pitted
    // spear and then rolls it pitted gets "a pitted pitted spear", and there
    // were six of these reachable — four of them (boiled boiled-leather,
    // packed moss-packed, quilted quilted coif, pitted pitted spear) sitting in
    // the game long before the damp went material-aware. A piece that draws
    // twice falls through to its other adjective; a piece with nothing else to
    // say wears its plain name, which is the honest outcome — the roll still
    // happened and `look` still tells you about it.
    let adj = "";
    for (const tag of rolled.keys()) {
      const a = traitAdj(tag, itemId);
      if (a && !new RegExp("\\b" + a + "\\b", "i").test(base)) { adj = a; break; }
    }
    if (!adj) return base;
    const m = base.match(/^(an? |the )/i);
    if (!m) return `${adj} ${base}`;
    const rest = base.slice(m[0].length);
    const article = /^the /i.test(m[0]) ? m[0] : (/^[aeiou]/i.test(adj) ? "an " : "a ");
    return `${article}${adj} ${rest}`;
  }

  // A RARITY-COLOURED NAME for the wire. Plain text can't carry colour, so the
  // server wraps the item name in a tiny marker the client parses: 
  //   \u0001epic\u0001A black sword\u0002   -> the name is coloured epic.
  // The client strips it before it ever reaches textContent, so it is as safe
  // as the rest of the prose (no markup ever becomes HTML). The marker is
  // dropped wherever the client doesn't know it (a foreign renderer just sees
  // the bare name - the first char is a control char it will ignore or the
  // name is still readable between the controls). Gear and weapons carry their
  // rarity; food, keys, trophies and the free rock read plain.
  public rarityName(itemId: string, rarity: string): string {
    const t = this.world!.itemTemplates.get(itemId);
    if (!t || t.slot === "" || t.id === "loose-rock") return t?.name ?? itemId;
    return `\u0001${rarity || "common"}\u0001${cap(t.name)}\u0002`;
  }

  // ...AND THE MARKER'S ERASER, which lives here beside the two writers on
  // purpose: whoever changes the marker's shape has to walk past the one thing
  // that undoes it.
  //
  // The claim in the note above - that a foreign renderer "just sees the bare
  // name" - is FALSE and was found false in the arena (rome, 2026-08-15): the
  // Colosseum drew three .notdef boxes through the middle of every gear name,
  // because a browser renders U+0001 and U+0002 as tofu rather than skipping
  // them. Anything crossing out of this server to a reader we do not control
  // gets stripped, and both publish paths now do it at the boundary rather than
  // trusting every caller upstream to remember.
  private static plain(s: string): string {
    return s.indexOf("\u0001") === -1 ? s
      : s.replace(/\u0001[a-z]+\u0001([^\u0002]*)\u0002/g, "$1");
  }

  // THE ONE WAY TO NAME A PIECE OF GEAR IN PROSE. Wrap any already-built name
  // string in its rarity marker - for the many lines that have a name in hand
  // (a displayName with its rolled adjective, a template name, a floor read)
  // and want it coloured wherever it happens to sit in the sentence. The
  // client's painter scans, so the name does NOT have to lead the line.
  // Non-gear passes straight through: food, keys, trophies, journals, maps and
  // the free rock are never coloured, which is the whole signal - a colour on
  // the floor means a piece worth stooping for.
  public gearName(itemId: string, shown?: string): string {
    const t = this.world!.itemTemplates.get(itemId);
    const base = shown ?? t?.name ?? itemId;
    if (!t || t.slot === "" || t.id === "loose-rock") return base;
    return `\u0001${t.rarity || "common"}\u0001${base}\u0002`;
  }

  // The floor read: "A rusted sword lies here." with the item's name rarity-
  // coloured. Rolled adjectives fold in first (099), so a lottery piece reads
  // its rolled adjective AND its rarity in the same breath. The name inside
  // the marker is already capped (the marker's control char is cap-stable, so
  // a caller may safely cap the whole string and the name keeps its case).
  public floorLootName(itemId: string, roomId: string): string {
    const t = this.world!.itemTemplates.get(itemId);
    const base = t?.name ?? itemId;
    const rolled = this.groundRolled.get(`${itemId}@${roomId}`);
    const shown = rolled ? this.rolledName(itemId, base, parseTraits(rolled)) : base;
    if (!t || t.slot === "" || t.id === "loose-rock") return shown;
    return `\u0001${t.rarity || "common"}\u0001${cap(shown)}\u0002`;
  }

  // The wanderer, taken in at a glance: everything the combat math derives from
  // what you wear and hold, served as one structure for the bench modal's
  // paperdoll (rome's Achaea-style visualizer). Numbers here mirror the real
  // formulas - mitigation is the curved ARMOR_K share, block includes parry and
  // the guarded-behind-a-shield bonus, damage reads through condition.
  public sheetFor(session: Session): object {
    const slots = ["weapon", "shield", "helm", "armor", "cloak", "feet"].map((slot) => {
      const g = this.equippedItem(session, slot);
      return {
        slot,
        name: g?.tmpl.name ?? null,
        // Every slot on the figure is gear by definition, so the doll can
        // colour every name it shows - it just needs the tier to do it with.
        rarity: g?.tmpl.rarity ?? "",
        cond: g ? (this.conditionWord(g.carried.condition) || "sound") : "",
      };
    });
    const weapon = this.equippedItem(session, "weapon");
    const t = weapon?.tmpl;
    const style = !t ? "bare hands"
      : hasTrait(t, "piercing") ? "piercing"
      : t.bleed > 0 ? "edged"
      : t.stun > 0 ? "blunt"
      : t.sweep > 1 || t.speed > 1 ? "polearm"
      : "plain steel";
    const armor = this.equippedArmor(session);
    const traits: string[] = [];
    if (this.wearsTrait(session, "padded")) traits.push("wards stun (odds halved)");
    if (this.wearsTrait(session, "wardhide")) traits.push("wards wounds (bleeds and leg-rakes turned)");
    if (this.wearsTrait(session, "staunched")) traits.push("staunched (a wound clots a tick sooner)");
    if (this.wearsTrait(session, "hooded")) traits.push("hooded (a flame catches in the rain)");
    if (this.wearsTrait(session, "mailward")) traits.push("wards bleeds (edges skate off the rings)");
    if (this.wearsTrait(session, "quiet")) traits.push("quiet (soft-footed)");
    if (this.wearsTrait(session, "slick")) traits.push("slick (hard to seize)");
    if (this.wearsTrait(session, "strapped")) traits.push("strapped (theft-proof)");
    if (this.wearsTrait(session, "thorns")) traits.push("thorns (blocks bite back)");
    if (t && hasTrait(t, "reach")) traits.push("reach (blunts the rush; still finds what's off the ground)");
    // A worn legendary's signature, in its own words (legendary.ts).
    for (const c of session.items) {
      const sig = c.equipped ? sigOf(this.world!.itemTemplates.get(c.itemId)?.traits) : undefined;
      if (sig && legendary.SIG_DOES[sig]) traits.push(legendary.SIG_DOES[sig]);
    }
    return {
      hp: wholeHp(session.hp), maxHp: wholeHp(session.maxHp), stance: session.stance,
      slots,
      atk: {
        name: t?.name ?? "your bare hands",
        style,
        dmg: t ? this.effStat(t.dmg, weapon!.carried.condition) : 1,
        swings: Math.max(1, t?.speed ?? 1),
        sweep: Math.max(1, t?.sweep ?? 1),
        bleed: t?.bleed ?? 0,
        stun: t?.stun ?? 0,
        ignore: this.armorIgnore(weapon),
        twoHanded: !!t && hasTrait(t, "two-handed"),
      },
      def: {
        armor,
        mitigate: Math.round((100 * armor) / (armor + ARMOR_K)),
        block: Math.round(100 * this.equippedBlock(session)),
        weight: Math.round(this.loadOf(session) * 10) / 10, // "kg on you": the whole load, pack at half (2026-12-04)
      },
      traits,
      lit: this.carriesLight(session),
      // The braggart's ledger rides the doll too - the figure knows its history.
      tally: { kills: session.kills, deaths: session.deaths, boss: session.bossKills, pvp: session.pvpKills, born: session.born },
    };
  }

  // The wound a fleeing thing runs with remembers the weapon that beat it
  // (ai's FLEE_TELL): the sheet's six styles collapsed to four flee voices.
  public fleeStyleOf(pubkey: string): string {
    const foe = [...this.sessions.values()].find((s) => s.pubkey === pubkey && !this.outOfWorld(s));
    const t = foe ? this.equippedItem(foe, "weapon")?.tmpl : null;
    if (!t) return "plain";
    return hasTrait(t, "piercing") ? "pierce" : t.stun > 0 ? "blunt" : "edge";
  }

  // The shield on your arm gives its block chance (scaled by wear) - and a
  // parrying blade (a weapon with a block stat: sword-breaker, king's-guard)
  // adds its own catch on top. The turtle's weapon is part of the wall.
  public equippedBlock(session: Session): number {
    const p = this.blockParts(session);
    return p.shield + p.parry;
  }

  // The shield is RAISED only when it is on the arm, the weapon leaves a hand
  // for it, and no flame fills that hand. A lowered shield blocks nothing,
  // drags nothing and is never the thing that caught a blow (2026-12-02).
  public shieldRaised(session: Session) {
    const w = this.equippedItem(session, "weapon");
    const s = this.equippedItem(session, "shield");
    if (!s || (!!w && hasTrait(w.tmpl, "two-handed")) || light.handFlame(session)) return null;
    return s;
  }

  // One roll at the summed odds, then the catch goes to whichever piece did
  // it, in proportion to its share - so the total never changes, but a parry
  // blade's catch wears the blade and never fires the shield's spikes.
  public rollCatch(session: Session) {
    const p = this.blockParts(session);
    const total = p.shield + p.parry;
    if (!chance(total)) return null;
    if (p.shield > 0 && (p.parry <= 0 || chance(p.shield / total))) return { item: p.shieldItem!, shield: true };
    return p.parryItem ? { item: p.parryItem, shield: false } : null;
  }

  private blockParts(session: Session) {
    let block = 0;
    const w = this.equippedItem(session, "weapon");
    const s = this.equippedItem(session, "shield");
    // Both hands are full of a two-handed weapon — there's no arm free for a
    // shield, whatever the row says. Belt-and-suspenders: equip already
    // refuses this combination going forward, but combat itself should never
    // trust `equipped=1` alone for something the fiction can't support (rome,
    // 2026-07-22 — a leftover from before the equip guard existed still had
    // one live and was genuinely blocking, not just showing wrong).
    const twoHanded = !!w && hasTrait(w.tmpl, "two-handed");
    // A hand full of fire holds no shield up: a burning torch or lantern takes
    // the shield hand, so the shield gives no block while a light burns (it
    // STAYS on your arm the whole time — never unequipped, never a loose thing
    // to drop; 'equip shield' lowers the flame and brings the guard back).
    // A burning BRAND is the exception (2026-08-20): the flame lives in the
    // WEAPON hand, the shield hand is free, and the guard stands while it burns.
    const handFlame = light.handFlame(session); // not a brand (weapon hand), not a belt lamp (no hand)
    if (s && s.tmpl.block > 0 && !twoHanded && !handFlame) {
      block += s.tmpl.block * Math.max(0, s.carried.condition) / 100;
      // Guarded means fighting BEHIND the shield — it catches a shade more.
      // (Stance only sweetens a shield you actually carry; bare guarded gets nothing.)
      if (session.stance === "guarded") block += GUARDED_BLOCK_BONUS * (hasTrait(s.tmpl, SIG.setWall) ? 2 : 1); // SIGNATURE: the drake-scale shield
    }
    const parry = w && w.tmpl.block > 0 ? w.tmpl.block * Math.max(0, w.carried.condition) / 100 : 0;
    return { shield: block, parry, shieldItem: block > 0 ? s : null, parryItem: parry > 0 ? w : null };
  }

  // A one-word read on how worn a piece is, for the inventory line.
  // In whole numbers, as it is saved and priced: a maul at 34.6 was "failing" in the
  // pack and "battered" the moment it was put away, which rounds it (2027-01-01).
  public conditionWord(wear: number): string {
    const cond = Math.round(wear);
    if (cond >= 85) return "";        // pristine — no tag
    if (cond >= 60) return "worn";
    if (cond >= 35) return "battered";
    if (cond >= 15) return "failing";
    return "nearly broken";
  }

  // Grind a piece down. Sealed gear wears SLOWER, not never (SEALED_WEAR_MULT -
  // the mark holds the dungeon off, it doesn't stop time), and it can be mended
  // at the bench like anything else. At 0 a piece is gone - worn through, mid-life.
  public async wear(session: Session, carried: CarriedItem, tmpl: ItemTemplate, amount: number): Promise<void> {
    if (hasTrait(tmpl, SIG.unwearing)) return; // SIGNATURE: the filed edge
    if (carried.serial !== null) amount *= SEALED_WEAR_MULT; // sealed: protected, not immortal — the mark slows the wear
    // Tempered steel takes punishment; a brittle piece is already going. Every
    // wear path in the game funnels through here — strikes landed, blows turned,
    // the idle damp, the corroder's touch, a latch smashed with a stone — so the
    // pair needs no other site.
    // Template OR rolled, never just rolled: hasTrait reads what the smith made
    // it, rolledMap reads what THIS copy turned out to be, and the trait ledger
    // says the two layers are one. (Caught 2026-08-14 while authoring a
    // legendary that is tempered on its template — as written, it would have
    // worn like anything else.)
    const temper = (tag: string) => hasTrait(tmpl, tag) || (carried.rolledMap?.get(tag) ?? 0) > 0;
    if (temper("tempered")) amount *= TEMPERED_WEAR_MULT;
    else if (temper("brittle")) amount *= BRITTLE_WEAR_MULT;
    const before = carried.condition;
    carried.condition -= amount;
    if (carried.condition > 0) {
      // The heads-up, so wear is never a silent surprise-break. One-shot crossings
      // (the decrement passes each mark once); urgent checked first so a single big
      // bite — a corrode, a stone-smash — that leaps both marks speaks the louder line.
      // A piece in the PACK is being eaten by the damp, not by use: it says so,
      // and names the pack (2026-11-17: a spare rusted through in a pack and read
      // as the weapon in hand coming apart "in your grip").
      const weap = tmpl.slot === "weapon" && carried.equipped;
      const packed = !carried.equipped && tmpl.slot !== ""; // a lantern or a hammerstone wears from use, never "equipped"
      const mend = (how: string) => PAST_MENDING.has(carried.itemId) ? "" : ` (${how})`; // nothing mends a loose stone, so it is not sent to a gate
      if (before > GEAR_FAILING_AT && carried.condition <= GEAR_FAILING_AT) {
        this.send(session, packed
          ? `${cap(tmpl.name)}, in your pack, has rusted nearly through — it will not last much longer. (repair at a gate, or seal it)`
          : `${cap(tmpl.name)} is about to fail — ${weap ? "one more hard blow could finish it" : "it's barely holding together"}.${mend("repair at a gate, or find another")}`, "wear");
      } else if (before > GEAR_WORN_AT && carried.condition <= GEAR_WORN_AT) {
        this.send(session, packed
          ? `${cap(tmpl.name)}, in your pack, is going to rust — the damp is getting into it. (repair at a gate to hammer it out)`
          : `${cap(tmpl.name)} is ${weap ? "notched and loose in your grip" : "battered and thinning"} — it's taken hard wear.${mend("repair at a gate to hammer it out")}`, "wear");
      }
      return;
    }
    const idx = session.items.indexOf(carried);
    if (idx >= 0) session.items.splice(idx, 1);
    await removeItemRow(this.env.DB, carried.rowId);
    if (carried.serial !== null) await voidMint(this.env.DB, carried.serial); // gone is gone, seal and all
    this.send(session, carried.equipped || tmpl.slot === ""
      ? `${cap(tmpl.name)} is worn through — it comes apart in your ${tmpl.slot === "weapon" ? "grip" : "hands"} and is gone.`
      : `${cap(tmpl.name)} has rusted through in your pack — it falls to pieces, and you shake them out.`, "wear");
    this.sendStatus(session); // the pill goes with the piece, not on the next beat
    this.refreshRoomCtx(session.roomId);
  }


  // A line to one wanderer. `cls` is an optional semantic tag (dmgin, dmgout,
  // kill, fumble, death, gain - with "big" for the loud ones) so the client
  // colors combat by MEANING, not by matching prose. This is what lets the
  // dialogue vary freely without the coloring ever falling out of step.
  public send(session: Session, text: string, cls?: string, speaker?: { name: string; pk: string }, sounds?: { mob?: string; act: string; dir: string }[]): void {
    try {
      const frame: Record<string, unknown> = { v: 0, kind: 24912, text };
      if (cls) frame.cls = cls;
      if (sounds?.length) frame.sounds = sounds;
      // A speech line can name its speaker: the client paints that name in the
      // speaker's own key-colour (bitchat-style), so voices read apart.
      if (speaker) { frame.who = speaker.name; frame.sp = speaker.pk; }
      session.ws.send(JSON.stringify(frame));
    } catch {}
  }

  public sendStatus(session: Session): void {
    const room = this.world?.rooms.get(session.roomId);
    // Active effects, most urgent first — the HUD shows these as glanceable tags
    // so a wound is never an invisible debuff (the affliction layer reads here).
    const fx: string[] = [];
    if (session.seizedBy) fx.push("seized");
    if (session.stunned) fx.push("stunned");
    if (session.hobbled) fx.push("hobbled");
    if (session.bleedTicks && session.bleedTicks > 0) fx.push("bleeding");
    // THE COLD AND THE WET (rome, 2026-10-31): each was told once in the scroll
    // and then said nothing. Chilled is the worse and says the wet with it.
    if (session.chilled) fx.push("chilled");
    else if (cough.isWet(session)) fx.push("wet");
    if (!session.chilled && cough.cold(this, session)) fx.push("cold"); // cold ground, out of the warmth (2026-11-10)
    if (session.resting) fx.push("resting");
    if (session.pose) fx.push(session.pose === "point" ? "pointing" : session.pose);
    // A flame in the shield hand is a real debuff and it was the only invisible
    // one left: the shield stays equipped (so it can't be lost loose in the
    // pack), equippedBlock quietly returns 0, and every surface but the sheet's
    // block figure went on saying you were guarded. Now it says so on the bar.
    if (light.handFlame(session) && light.guardingShield(this, session)) fx.push("guard-down");
    // KIT THAT WILL NOT LAST (rome, 2026-08-22). Wear's only signals were two
    // one-shot lines in combat scroll — a tell as the bar crossed 35, another as
    // it crossed 12 — and from that second one a weapon has ~48 landed blows
    // left in it (WEAPON_WEAR 0.25): two or three fights of nothing being said.
    // Corpse-stripped gear rolls in at 32-78 besides, so a looted piece can
    // START below 35 and never print the first tell at all.
    //
    // ONE PILL, not one per slot. The #fx row is budgeted at three and says a
    // fourth runs off the edge, and this must never crowd out bleeding or
    // seized — those kill you faster. So it reads the worst piece you have on
    // and says only that something is going; the bench's figure names WHICH,
    // in the wound colour, which is the surface you go to when this catches
    // your eye.
    let worst = 101;
    for (const c of session.items) {
      if (!c.equipped) continue;
      const t = this.world!.itemTemplates.get(c.itemId);
      if (!t || t.slot === "") continue;
      worst = Math.min(worst, c.condition);
    }
    if (worst <= GEAR_FAILING_AT) fx.push("kit-failing");
    else if (worst <= GEAR_WORN_AT) fx.push("kit-worn");
    try {
      session.ws.send(
        JSON.stringify({
          v: 0,
          t: "status",
          rid: session.roomId, // as the ctx frame has it: whose row of creatures the page is holding
          name: session.name,
          named: session.named ? 1 : 0,
          hp: wholeHp(session.hp),
          max_hp: wholeHp(session.maxHp),
          fatigue: Math.floor((session.exhaustion?.units ?? 0) / 2) / 10,
          fatigue_penalty: exhaustion.playerPenalty(session.exhaustion),
          recovery: this.recoveryMode(session),
          // Inside, the HUD must say INSIDE. You are not at the Broken Gate -
          // you are behind its door, and the bar saying otherwise was the visible
          // face of a deeper lie: the world still had you standing in the gate room.
          room: this.inGatehouse.has(session.pubkey) ? "The Gatehouse" : den.roomTitle(this, session, room?.name ?? session.roomId),
          // AND WHAT COUNTRY THAT ROOM IS IN (rome, 2026-08-12). The bar named
          // the room and nothing else, so "The Broken Gate" told you where you
          // were standing and never which of the world's bands you were standing
          // in. Behind a door it still answers: the gatehouse belongs to the gate
          // it is built into, so the bar reads the ground outside rather than
          // going blank the moment you step in out of the cold.
          region: REGION_LABELS[lore.mapRegionOf(this, session.roomId)] ?? "",
          // WHAT THE PLACE LOOKS LIKE, for a client painting it rather than
          // reading it. `band` is the region SLUG (the line above is a display
          // label and cannot be looked up); `sky` is the one condition that
          // most decides the light. Both are strings the client matches against
          // its own fixed tables and drops on a miss - never a path, never
          // anything concatenated into a URL.
          //
          // Ordered by what your eye would settle on first: a roof beats all
          // weather, then snow (it LIES there, it outlasts its own storm), then
          // the two that erase distance, then the dark, then the edges of the
          // light. A room can be several of these at once and only reports the
          // loudest, because a picture can only be one.
          // Shut unless this key is on the art list: no band, no terrain, no sky,
          // and no `art` flag to unlock the toggle with. The picture set is
          // half-built, and half-built is not a thing to show the world.
          art: seesArt(session.pubkey) ? 1 : undefined,
          band: seesArt(session.pubkey) ? lore.mapRegionOf(this, session.roomId) : undefined,
          // BEHIND A DOOR IS ITS OWN GROUND. The gatehouse is not the room whose
          // id the session still carries - you are out of the world, in a small
          // warm room with the hatch shut - so it names itself rather than being
          // classified from a hillside it is no longer standing on.
          // A GATE IS NOT ITS GROUND EITHER. Every one of the fourteen is a
          // specific built thing with a specific keeper's hatch in it, and no
          // terrain rule could ever tell one from the hillside it stands on.
          // So a gate names itself by id and the client keeps the mapping; a
          // gate with no plate cut yet falls back to its terrain like any room.
          terrain: !seesArt(session.pubkey) ? undefined
            : this.inGatehouse.has(session.pubkey) ? "gatehouse"   // behind the door, not the pack crouch at it (artSkyFor)
            : this.world!.entryRooms.has(session.roomId) ? "gate:" + session.roomId
            : groundNow(this, terrainOf(session.roomId, room?.description, lore.mapRegionOf(this, session.roomId)), session.roomId),
          // AND A ROOM THAT IS ONE OF ONE, beside its terrain rather than
          // instead of it. A client with no picture for this id falls through to
          // the ground rules and paints what it always painted, so naming a room
          // here is free and reversible - unlike the gate prefix, which replaces
          // the terrain outright and can only be used once the plate is cut.
          //
          // EMPTY RATHER THAN ABSENT, the same law as `torch` below and for the
          // same reason (2026-09-14). JSON.stringify DROPS an undefined field,
          // so a frame for ordinary ground carried no `place` key at all - and
          // the client only clears on `place !== undefined`. The last singular
          // room you stood in therefore followed you: walk out of the Deep Mark
          // into the sea cave and the depth post was still painted on every room
          // after it, which is exactly what the client's own comment said must
          // never happen ("or the summit follows you down the hill"). It could
          // always happen; it went unseen because the mountain's art rooms sit
          // in a cluster and mostly hand off to each other. The Deep Mark is the
          // first one standing on a route out into rooms that have no plate.
          // INSIDE A DEN IS ITS OWN PLACE (2026-10-19): every den is the same
          // room drawn once, wherever on the map it stands, like the gatehouse.
          place: !seesArt(session.pubkey) ? undefined
            : this.inDen.has(session.pubkey) ? "den"
            : ART_ROOMS.has(session.roomId) ? session.roomId : "",
          // AND HOW MUCH WATER IS OVER THIS ROOM, 0-3. The tide is the one
          // thing on the crossing that changes a room without changing the
          // room: the prose already says the causeway is under from the middle
          // out, and the picture went on showing a dry road. This is the whole
          // of what the client needs to draw the sheet - the ranked depth, not
          // the tide's phase, because a room three ranks under is not the same
          // picture as one just awash. Absent (and so nothing drawn) for any
          // room the sea does not reach, which is most of the world.
          // The tideways' tide and the river in spate are sent the same way
          // (events.roomWater), now the water is drawn over the dry plate.
          // The flooded fen is knee-deep water and is drawn as the shallowest
          // (rome, 2026-12-11: its words said flooded and its picture stayed
          // dry). Picture only: roomWater stays as the creatures read it.
          sea: seesArt(session.pubkey) ? events.drawnWater(this, session.roomId, events.waterHere(this, session.roomId)) || undefined : undefined, // the one water check (events.waterHere, 12.1)
          // Lighting and visible sky are separate: a roof can admit daylight.
          sky: (session.artGround = groundTurn(this), session.artSky = this.artSkyFor(session)),
          // A RAINBOW over a sky that cleared off the rain (events.rainbowOver); the
          // page draws it only where the sky is open and lit.
          bow: (session.artBow = this.artBowFor(session)) || undefined,
          dk: (session.artDrake = this.drakeOverFor(session)) || undefined,
          // What the place sounds like, for the page's own synth (sound.ts).
          amb: (() => { const a = soundscapeFor(this, session); session.ambKey = soundKey(a); return a; })(),
          // Light through a doorway can follow the hour without exposing sky.
          covered: this.inGatehouse.has(session.pubkey) || this.inDen.has(session.pubkey) || !OUTDOOR_ROOMS.has(session.roomId),
          // WHETHER IT IS NIGHT, as a plain fact. `sky` says rain or fog or snow
          // at any hour, and a room you cannot see out of still has to know a
          // wet noon from a wet midnight: the den's picture is overcast for one
          // and dark for the other (2026-10-19).
          nt: !seesArt(session.pubkey) ? undefined : (session.artNight = skyDark() ? 1 : 0),
          // ...AND THE LOW LIGHT, the same way (rome, 2026-10-25: fog at dawn was
          // drawn as a bright noon). 1 dawn, 2 dusk, 0 otherwise. "fog" names the
          // weather at any hour, and the fog plate is a daylit photograph.
          lo: !seesArt(session.pubkey) ? undefined : (session.artLow = lowLight()),
          // THE RED NIGHT IS NOT A SKY SLOT. `sky` above picks which photograph
          // to paint, and weather wins that contest - correctly, because a
          // blood moon behind fog is a foggy picture. But the hollow ones'
          // eyes are not a picture of the sky, they are a fact about the moon,
          // and they were being read off the same value: any weather at all on
          // a blood-moon night and the crossing's dead stayed cold-eyed, which
          // on a coast is most of them. Two questions, two fields.
          red: (isNight() && isBloodMoon()) ? 1 : 0,
          // THE FOG IN THE HALLS (events.hallFogged): a hall has no sky to carry it,
          // so it rides here and the page lays it over the hall's own plate.
          to: !seesArt(session.pubkey) ? undefined : (session.artTownOut = events.townOut(this, session.roomId) ? 1 : 0) || undefined, // Unthank's torches are out
          hf: !seesArt(session.pubkey) ? undefined : (session.artHallFog = events.hallFogged(this, session.roomId) ? 1 : 0) || undefined,
          // ...and the eclipse the same way, for the same reason (rome,
          // 2026-10-18: under a roof the sky reads "in" and the hollow's eyes
          // never went white). A fact about the sun, not a picture of it.
          ecl: eclipsePhase() === "active" ? 1 : 0,
          // A FLAME IN YOUR HAND IS GROUND WEATHER. The whole architecture
          // rests on one split: what happens in the AIR is the sky changing
          // behind an unchanged scene, and what happens on the GROUND is a
          // different photograph. A torch is as on-the-ground as it gets - the
          // night sky over you does not move, and the stone at your feet is
          // suddenly orange - so this rides beside `sky` rather than in it, and
          // the client swaps the plate while leaving the sky alone.
          // Only your OWN carried flame. A lit socket or another wanderer's
          // torch lights the room for the rules; this is the picture, and the
          // picture is of light falling from something you are holding.
          // 0 rather than absent when the key is on the art list: the client has
          // to be able to tell "not lit" from "this frame says nothing about it".
          // ...and a den's hearth, burning while you rest by it, lights the room
          // the way your own torch would (the den has no hearth picture of its own).
          // ...AND A ROOM THAT IS LIT ANYWAY (rome, 2026-10-21): wherever the text
          // shows you the whole room after dark, the picture shows it lit too,
          // not the plain dark. See nightLitPicture.
          // ...and a campfire burning where you stand (rome, 2026-10-29: he lit
          // one in a dark room and the picture stayed dark).
          torch: !seesArt(session.pubkey) ? undefined : (session.artTorch = this.pictureLit(session)),
          // WHICH SKY, WHEN AN HOUR OWNS MORE THAN ONE. Not a choice made here:
          // just the day count, handed over so the client can index its own
          // table with it. The server stays out of the art the way it does with
          // band and terrain - it reports the world, never a filename.
          //
          // The day count and not a random number, because every player must
          // get the SAME sky. One sky over the world is the claim the two-layer
          // scheme is built on, and a per-session roll would quietly break it:
          // two wanderers standing in one room, describing two different nights.
          skyroll: !seesArt(session.pubkey) ? undefined : worldDay(),
          fx,
        }),
      );
    } catch {}
  }

  // WHAT SKY IS OVER THIS PLAYER RIGHT NOW. Lifted out of the status frame so
  // that the frame is no longer the only thing that can ask (rome, 2026-09-08:
  // sat in a room, the hour turned to dawn, and the sky did not).
  //
  // The picture learns the hour from a status frame and nothing sends one on a
  // clock - they go out behind commands. So a player standing still watched the
  // world announce daybreak in the prose while the night sky stayed over them
  // until they happened to type. The tick compares this against what it last
  // sent and pushes a frame when it differs, which covers every reason the sky
  // can change at once: the hour turning, dusk and dawn opening and closing,
  // the moon, an eclipse, weather arriving or lifting, and walking under a roof.
  // THE DRAKE IN THE SKY IS THE REAL ONE (rome, 2026-11-11: one flew over him
  // while it lay asleep in front of him). Which leg of a drake's flight is over
  // this player's band right now, as "id:leg", or "" for none: the page flies one
  // drake across the sky for each leg, and none at any other time.
  public drakeOverFor(session: Session): string {
    if (!seesArt(session.pubkey) || this.inGatehouse.has(session.pubkey)) return "";
    const band = drakeSky(this.bandOf(session.roomId));
    for (const c of this.creatures.values()) {
      if (!SUMMIT_BOSSES.has(c.templateId) || c.aloft === undefined || !c.flightPlan) continue;
      if (c.flightPlan[c.flightIdx ?? 0] === band) return c.id + ":" + (c.flightIdx ?? 0);
    }
    return "";
  }
  public artBowFor(session: Session): number {
    const sky = this.artSkyFor(session);
    return (sky === "day" || sky === "dawn" || sky === "dusk") && events.rainbowOver(this, session.roomId) ? 1 : 0;
  }
  public artSkyFor(session: Session): string | undefined {
    if (!seesArt(session.pubkey)) return undefined;
    // BEHIND THE DOOR, not crouched at it (rome, 2026-10-18: opening the pack at
    // a gate showed him the gatehouse). The crouch is still insulated like the
    // gatehouse is (outOfWorld), but the picture, the bar and the chips are of
    // where you actually are: at the gate, on your heels over your kit.
    if (this.inGatehouse.has(session.pubkey)) return "in";
    return this.skyFor(session.roomId);
  }
  /** The room outside a cave mouth: the first way out of it that is not the cave's. */
  public mouthOpensOn(roomId: string): string {
    const up = (r: string) => (this.world!.exits.get(r) ?? []).find((e) => this.regionOf(e.to_room) !== "cave")?.to_room;
    // the Root Fall and the Break Pool lie under the Heave's hole, with no way up of their own
    const next = (this.world!.exits.get(roomId) ?? []).find((e) => CAVE_MOUTHS.has(e.to_room) && up(e.to_room));
    return up(roomId) ?? (next && up(next.to_room)) ?? roomId;
  }
  // THE SKY OVER A ROOM, as the picture draws it, for anyone (the words read it
  // too: the night's extras are said only under a sky that draws them).
  public skyFor(roomId: string): string {
    const openSkyForArt = this.world!.entryRooms.has(roomId) || ROOF_SHOWS_OUTSIDE.has(roomId);
    // A ROOF IN OPEN COUNTRY IS NOT A FORTRESS INTERIOR (rome, 2026-09-20: the
    // Carter's Rest showing him daylight on a night the rest of the world was
    // dark).
    //
    // "in" means there is no sky over this room at all, and SKY_BASE maps it to
    // the DAY slot - which is right for the sealed places it was written for,
    // and badly wrong for a three-walled cart shelter beside a road. The room is
    // in INDOOR_ROOMS because it keeps the rain off you, which it does; but you
    // can stand in it and see the hour perfectly well, and it was painting a
    // sunlit road at midnight.
    //
    // It is the same split the plate book already draws for SHELTERED, one level
    // out: what stops at the stone is the PICTURE OF THE WEATHER, not the hour.
    // So a roofed room standing in an outdoor region keeps its shelter - the
    // weather branches below are skipped for it, no rain plate, no snow - and
    // takes the hour like everything around it. Only the genuinely sunless
    // places, the keep and the warrens and the deep, still answer "in".
    //
    // EVERY ROOF IN OPEN COUNTRY, AND THE WEATHER TOO (rome, 2026-10-26: the
    // Lodge Loft's window showed no dawn, no dusk, no rain). This was the road
    // only, and the hour only, while the other bands had no pictures; they all
    // have them now, and a window is a window. So a roofed room anywhere under
    // the open sky is sent the sky as it is outside - the hour, the moon, the
    // rain, the fog - beside the covered flag, and the CLIENT keeps the weather
    // off the floor (paintScene: a roof shows the weather in its sky and keeps
    // its ground dry). Only the genuinely sunless places still answer "in".
    const roofed = !OUTDOOR_ROOMS.has(roomId) && !openSkyForArt
      && (OUTDOOR_REGIONS.has(this.world!.rooms.get(roomId)?.region ?? "") || CAVE_MOUTHS.has(roomId)); // ...and the cave's mouths (2026-11-22)
    const seesOut = openSkyForArt || roofed;
    // A CAVE MOUTH'S WEATHER IS THE WOOD'S IT OPENS ON (rome, 2026-12-01: rain in the
    // wood, and the Heave stood in clear day). The mouth is a cave room, where no rain
    // falls, so it read its own dry weather; it reads the room outside the hole.
    const out = CAVE_MOUTHS.has(roomId) ? this.mouthOpensOn(roomId) : roomId;
    // grey while the ground is wet, unless its sky cleared off the rain (AFTER_RAIN_CLEARS);
    // rain next door is grey whatever, its cloud is overhead
    // ...and the covered spells, which are the same grey sky without the rain
    // (zone-util skyCovered: no sun, no moon, no stars; `look sky` says so too)
    const wet = (events.wxPhase(this, "rain", out) === "aftermath" && !events.afterRainCleared(this, out))
      || !!(seesOut ? events.rainNextDoor(this, out) : events.rainNearby(this, out)) || skyCovered();
    return (!OUTDOOR_ROOMS.has(roomId) && !seesOut) ? "in"
    : (seesOut ? events.weatherNow(this, out) === "snow" : events.snowed(this, out)) ? "snow"
    : (seesOut ? events.weatherNow(this, out) === "fog" : events.foggy(this, out)) ? "fog"
    : (seesOut ? events.weatherNow(this, out) === "rain" : events.raining(this, out)) ? "rain"
    // A BLOOD MOON IS ITS OWN NIGHT. It was collapsing into plain dark,
    // so the one night in the calendar the whole world changes colour —
    // red eyes in the hollow ones, the moon door lit red — looked
    // exactly like every other night in the picture.
    // ...AND UNDER THE RAIN'S GREY it is the after-rain cloud at any hour
    // (rome, 2026-10-15): darkened for the night, warmed for the low hours.
    // Only the blood moon and the eclipse, set pieces of their own, come
    // through it.
    : isNight() ? (isBloodMoon() ? "blood" : wet ? "wet-night" : isFullMoon() ? "moon" : "night")
    // TOTALITY IS ITS OWN SKY. eclipsePhase has been in this file for
    // months and never once reached the picture: the one midday the sun
    // goes out looked like every other midday.
    : eclipsePhase() === "active" ? "eclipse"
    : isDusk() ? (wet ? "wet-dusk" : "dusk")
    : isDawn() ? (wet ? "wet-dawn" : "dawn")
    // THE HOUR AFTER THE RAIN, and the rain next door: the grey by day.
    : wet ? "after-rain"
    : "day";
  }

  // The chip builders live in chips.ts; these delegates keep the many call
  // sites (every command, every tick, gate.ts, ai.ts) unchanged.
  public sendCtx(session: Session): void {
    chips.sendCtx(this, session);
  }

  public refreshRoomCtx(roomId: string): void {
    chips.refreshRoomCtx(this, roomId);
  }

  private syncCombatCtx(): void {
    chips.syncCombatCtx(this);
    trade.sweepCombatDeals(this); // a deal is not a shield — steel out ends it
    trade.sweepStrandedDeals(this); // and a handshake doesn't reach between rooms
  }

  // ---- sound: text renders it better than graphics render anything ----
  // A noisy event in one room is heard, degraded and directional, in every
  // room with an open exit toward it. Closed iron blocks sound. "{dir}" in
  // the template becomes "to the east" / "from below" for each listener.
  // `loud` = this sound IS the din, so the din must not swallow it. The rut's
  // roaring is the only thing that sets it: masking a stag's bellow behind the
  // noise of stags bellowing would be circular, and worse, it would mute the
  // creatureNoise pull that makes the wolves a consequence instead of a script.
  // snd, when given, says what made the noise and what kind of noise it was, so
  // the client can play it as well as print it - from the way it came, through
  // the wall. Only lines that name a creature or a plain kind of noise carry it;
  // the rest stay words alone.
  // opts.heardIn, when given, is the only ground the sound may be made in or
  // carried through: a room it rejects neither sends the sound, hears it, nor
  // passes it on to the wind's second hop (the full-moon howl keeps out of the
  // fortress this way, 2026-12-14). Without it, sound carries as it always has.
  // opts.hears, when given, is asked once for each listener the sound reaches, and
  // a no leaves that one out (footsteps.ts).
  // This is player hearing only: creatures hear through creatureNoise, never here.
  public roomSound(sourceRoomId: string, template: string, excludeRoomId?: string, cls?: string, loud = false,
    snd?: { mob?: string; act: "echo" | "pipe" | "idle" | "footstep" | "rustle" | "wings" | "bigwings" | "metal" | "impact" | "murmur" | "scream" | "move" | "flee" | "feed" | "fight" | "clash" | "call" | "keys" | "whistle" | "harmonica" | "bell" | "wetbell" | "rubble" | "stoneshift" | "scurry" | "cough" | "platenear" | "mailnear" | TownNoise },
    opts?: { heardIn?: (roomId: string) => boolean; hears?: (s: Session) => boolean }): void {
    const world = this.world;
    if (!world) return;
    const heardIn = opts?.heardIn;
    if (heardIn && !heardIn(sourceRoomId)) return;
    // A downpour eats sound made under it — half of what happens in the rain
    // simply never carries. (Hunting weather.)
    if (events.raining(this, sourceRoomId) && chance(RAIN_NOISE_MASK)) return;
    // THE RUT MASKS TOO, for the opposite reason: not because the sky is loud
    // but because the WOOD is, and none of it is yours. The one window where a
    // heavy pack costs you nothing to carry — bought at the price of every
    // predator in the wood already walking toward the same noise.
    if (!loud && events.rutting(this, sourceRoomId) && chance(RUT_NOISE_MASK)) return;
    const heard = new Set<string>();
    const firstHop = new Set<string>(); // rooms that carried the sound — the wind's second hop
    // ADJACENCY, NOT THE WHOLE WORLD (2026-08-22). Sound used to scan every
    // room in world.exits (~500-1,100 rows) per noise event, and noise events
    // fire per combat blow. The reverse index maps a room to the rooms with an
    // exit INTO it — built once, cleared by the breach arc (the one thing that
    // changes exits after load, via noteExitsChanged). Keyed doors still mute
    // below, unless open: opened by hand, or the bell door while the bell holds it
    // (bellDoorOpen).
    for (const rid of this.adjacentTo(sourceRoomId)) {
      if (rid === sourceRoomId || rid === excludeRoomId || (heardIn && !heardIn(rid))) continue;
      const toward = (world.exits.get(rid) ?? []).find(
        (e) => e.to_room === sourceRoomId && (!e.key_item || this.openDoors.has(`${rid}:${e.dir}`) || this.bellDoorOpen(e)),
      );
      if (!toward) continue;
      firstHop.add(rid);
      const line = template.replace("{dir}", dirPhrase(toward.dir));
      // A shout heard through a wall is still a HUMAN — it carries the speech
      // color next door too, so it never reads as one more thing scraping in
      // the dark. (Everything else that carries — claws, water, bone — has no
      // class and stays the world's grey.)
      const frame = heardFrame(rid, line, cls, snd, toward.dir);
      for (const s of this.sessions.values()) {
        if (s.roomId !== rid || heard.has(s.pubkey)) continue;
        // Behind the door, you hear the gatehouse and nothing else. I'd left this
        // carrying, thinking distant claws through the wall were good atmosphere —
        // they aren't, they're a lie: the room promises "the dungeon is on the
        // other side of a very old door, and it stays there," and then let the
        // dungeon keep talking. (Their own room has its own quiet; see
        // gate.gatehouseAmbient.)
        if (this.outOfWorld(s)) continue;
        heard.add(s.pubkey);
        if (opts?.hears && !opts.hears(s)) continue;
        try { s.ws.send(frame); } catch {}
      }
    }
    // Wind carries sound a room further on the open ground (exposure): a sprint
    // is heard two rooms out, and the direction reads from the middle room.
    if (events.windy(this, sourceRoomId) && OUTDOOR_ROOMS.has(sourceRoomId)) {
      for (const mid of firstHop) {
        for (const rid of this.adjacentTo(mid)) {
          if (rid === mid || rid === sourceRoomId || rid === excludeRoomId || firstHop.has(rid) || (heardIn && !heardIn(rid))) continue;
          const toward = (world.exits.get(rid) ?? []).find(
            (e) => e.to_room === mid && (!e.key_item || this.openDoors.has(`${rid}:${e.dir}`) || this.bellDoorOpen(e)),
          );
          if (!toward) continue;
          const line = template.replace("{dir}", dirPhrase(toward.dir));
          const frame = heardFrame(rid, line, cls, snd, toward.dir);
          for (const s of this.sessions.values()) {
            if (s.roomId !== rid || heard.has(s.pubkey)) continue;
            if (this.outOfWorld(s)) continue;
            heard.add(s.pubkey);
            if (opts?.hears && !opts.hears(s)) continue;
            try { s.ws.send(frame); } catch {}
          }
        }
      }
    }
  }

  // THE BELL DOOR STANDS OPEN WHILE THE BELL RINGS (2026-12-14), and sound comes
  // through it then, as `listen` has always heard it (verbs.ts). A method, not a
  // closure in roomSound: that runs on every blow and step.
  private bellDoorOpen(e: { key_item?: string | null }): boolean {
    return e.key_item === BELL_DOOR_KEY && events.bellOpen(this);
  }

  // A fight is continuous noise; ring out at most once per window per room.
  private combatNoiseAt = new Map<string, number>();
  public combatNoise(roomId: string): void {
    const now = Date.now();
    if ((this.combatNoiseAt.get(roomId) ?? 0) + COMBAT_NOISE_EVERY_MS > now) return;
    this.combatNoiseAt.set(roomId, now);
    if (verbs.steelFight(this, roomId)) this.roomSound(roomId, "Steel rings on steel {dir}.", undefined, undefined, false, { act: "clash" });
    else this.roomSound(roomId, "The sounds of a fight echo {dir}.", undefined, undefined, false, { act: "fight" });
    // A fight in the room is almost unmissable — sleepers here roll the noise
    // odds and mostly come awake (the same WAKE_NOISE law the bones obey).
    for (const c of this.creaturesInRoom(roomId)) {
      if (!c.asleep || !chance(WAKE_NOISE)) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 8000));
    }
    // Creatures ALREADY in the room pile onto the fight, same as the ones the
    // noise draws in from next door (rome, 2026-07-13) — same exemptions, rolled
    // once per ring so the room joins in a stagger, not all at once.
    ai.joinSameRoomFight(this, roomId);
    if (!legendary.fightMuffled(this, roomId)) {
      this.creatureNoise(roomId); // SIGNATURE: the bearded cowl
      cave.fightHeard(this, roomId); // ...and the mole hounds hear it further (cave.ts)
      wildTraits.fightHeard(this, roomId); // ...and a long-eared thing three rooms off (wild-traits.ts)
    }
  }

  // Creatures have ears too. Player-made noise makes everything idle in
  // earshot curious - it comes to look, soon. Creature-made sounds never
  // attract (no feedback loops); quiet players attract nothing.
  public creatureNoise(sourceRoomId: string, loud = false): void {
    const world = this.world;
    if (!world) return;
    // The rain masks creature-ward too: what the downpour swallows, nothing
    // comes to investigate.
    if (events.raining(this, sourceRoomId) && chance(RAIN_NOISE_MASK)) return;
    if (!loud && events.rutting(this, sourceRoomId) && chance(RUT_NOISE_MASK)) return; // ...and so does the roaring
    const now = Date.now();
    // What runs FROM noise — the hoarder, and every RUNNER — is handled before
    // the crowd guard below: that guard exists to stop a busy room pulling in
    // yet more bodies, and applying it here would mute the very creatures that
    // want to LEAVE — deafened by a crowd, in the exact moment a crowd is the
    // thing worth fleeing.
    ai.spookFromNoise(this, sourceRoomId, now);
    // A room already full of the curious doesn't pull in more — that's what
    // turned the central hub into a black hole that swallowed the whole zone.
    if (!ai.roomForAny(this, sourceRoomId)) return;
    for (const c of this.creatures.values()) {
      if (c.target || c.roomId === sourceRoomId) continue;
      if (!ai.roomFor(this, sourceRoomId, c.templateId)) continue; // too big for what space is left
      if (goodleave.isTownsman(c.templateId)) continue; // they go by their own ears (goodleave.ts)
      if (wildPlaces.ownBusiness(c.templateId)) continue; // so do these (wild-places.ts)
      if (c.asleep) continue; // a sleeper doesn't hear the next room over (same-room noise has its own wake roll)
      if (c.traits?.includes("stone-deaf")) continue; // hears nothing (wild-traits.ts)
      const tmpl = world.mobTemplates.get(c.templateId)!;
      if (tmpl.is_boss) continue; // the King waits; the noise comes to him
      if (DROWNERS.has(c.templateId)) continue; // it holds its water; noise doesn't move it
      if (SENTINELS.has(c.templateId) || AGGRESSIVE.has(c.templateId)) continue; // a guardian holds its post; noise doesn't draw it off the door
      if (ROOTED.has(c.templateId)) continue; // it IS the ground here; a noise elsewhere is nothing to it
      if (trueScavenger(c.templateId)) continue; // hyenas track the scent of the dead, not the din of the living (one that eats the dead besides still comes to look, 2026-12-05)
      if (HOARDERS.has(c.templateId)) continue; // it already ran the other way (spookFromNoise, above) — never also draw it in
      // A RUNNER is not one of the "good majority" whose ears prick up. Its whole
      // nature is bolting, and a deer that walks toward a fight is not a deer
      // (rome, 2026-08-02). spookFromNoise has already sent it the other way.
      if (ai.shiesNoise(c.templateId)) continue; // ...nor the prey that stands only when cornered (NOISE_SHY)
      // Not every ear pricks up. A good majority come to look; the rest keep
      // to their own business — so a fight draws a crowd, not the whole zone.
      // A MARKED wanderer (the toll clerk's brand) is the exception: the road
      // knows that face, so every ear in earshot heeds twice as hard, and each
      // rolls its own chance to be pulled straight over (MARK_CALL_ODDS) — the
      // brand working like a noise it can smell rather than hear.
      const marked = [...this.sessions.values()].some(
        (s) => s.roomId === sourceRoomId && (s.markedUntil ?? 0) > now,
      );
      // Wind carries the noise (exposure): the open ground's curious come
      // looking that much harder.
      const windHeed = events.windy(this, sourceRoomId) && OUTDOOR_ROOMS.has(sourceRoomId) ? WIND_HEED_MULT : 1;
      const heed = Math.min(1, (marked ? Math.min(1, NOISE_HEED_ODDS * MARK_HEED_MULT) : NOISE_HEED_ODDS) * windHeed);
      if (!chance(heed) && !(marked && chance(MARK_CALL_ODDS))) continue;
      const exits = world.exits.get(c.roomId) ?? [];
      const toward = exits.find(
        (e) => e.to_room === sourceRoomId && (!e.key_item || this.openDoors.has(`${c.roomId}:${e.dir}`)),
      );
      if (!toward) continue;
      c.curious = sourceRoomId;
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(3000, 8000));
    }
  }

  // The spectator feed, kind 24913: to everyone standing in the room, and -
  // when the relay door is open - to anyone anywhere watching t=mudregion-<region> (the region, never the room).
  //
  // THE ARENA LAW (rome, 2026-07-15): the public feed is moves, fights, kills,
  // deaths - and those ride out under the ACTOR's own key (actorFeed), 15s
  // behind. The world key relays only impersonal world lines; it never speaks
  // a player's name. Any line that names a wanderer and isn't one of those four
  // beats passes toRelay=false and stays in the room - banking, trading,
  // claims, loot, respawns, a body gone slack: witnesses see it, the network
  // doesn't. If you add a line naming a player, route it or ground it.
  // `except2` is the second person a line must skip: a gesture aimed at someone
  // tells them in the second person ("...toward you") and the room in the third,
  // and without it the target got both (rome, 2026-08-30). Optional and last, so
  // every existing caller is untouched.
  // `text` may be a function of the viewer, for a line that reads differently
  // to each (a creature walking in, told as the look tells it: "fixed on you").
  public roomFeed(roomId: string, text: string | ((s: Session) => string), exceptPubkey?: string, toRelay = true, cls?: string, speaker?: { name: string; pk: string }, except2?: string, far?: string): void {
    const base: Record<string, unknown> = { v: 0, kind: 24913, room: roomId, text: typeof text === "string" ? text : "" };
    if (cls) base.cls = cls;
    if (far) base.far = far; // a sound the client plays with the line (FAR in public.ts)
    // Speech carries its speaker so the client can key-colour the name; only the
    // local socket copy gets it — the relay text (below) never does.
    if (speaker) { base.who = speaker.name; base.sp = speaker.pk; }
    const frame = JSON.stringify(base);
    for (const s of this.sessions.values()) {
      if (s.roomId !== roomId || s.pubkey === exceptPubkey || (except2 && s.pubkey === except2)) continue;
      // Someone in the GATEHOUSE shares the gate's roomId but is not in the room:
      // they're behind the door. The gate's noise — a rat skittering below, a
      // wanderer blinking in, a bench being closed — doesn't carry through it.
      // (Their own room has its own feed; see gate.gatehouseFeed.)
      if (this.outOfWorld(s)) continue;
      // AND THE SAME IS TRUE OF A BARRED HOUSE DOOR (rome, 2026-08-10, reporting
      // a deer in his den). He was sitting behind his own bar, which the
      // room had just told him nothing outside could reach through, and the
      // street's roe deer walked across his feed as though it were in the room
      // with him. The gatehouse has skipped its own door's noise since the day
      // it was built; the den — much newer — never got the rule.
      //
      // Only what happens on the OTHER side of the door is cut. A creature has
      // no pubkey and is always out on the ground, so its noise never carries
      // in; a bunkmate sharing the same barred room is on your side of it and
      // still speaks to you normally.
      if (this.shelteredInDen(s.pubkey) && !den.sameSide(this, speaker?.pk ?? exceptPubkey, s.pubkey)) continue;
      try { s.ws.send(typeof text === "string" ? frame : JSON.stringify({ ...base, text: text(s) })); } catch {}
    }
    // Players standing here always see it (a cheap in-memory send). The relay,
    // though, only carries what a distant watcher would care about — a fight, a
    // death, an arrival. Idle creature wandering stays LOCAL: it was flooding the
    // relays two ephemeral events per step (leave + enter) with rats pacing empty
    // rooms nobody watches. That noise never leaves the box now.
    if (toRelay && typeof text === "string") this.relayFeed("mudregion-" + this.regionOf(roomId), text); // the region, not the room (actorFeed)
  }

  // A WORLD-WIDE LINE THAT IS NOT ACTUALLY WORLD-WIDE (rome, 2026-08-02: "I'm
  // hearing the deep close but the gatehouse I'm in is from the Timber Stack").
  //
  // Every roomFeedAll in the game speaks fortress - "deep below", "through the
  // stone", "far under the keep" - because the fortress WAS the world when they
  // were written. They now reach two hundred rooms of open road and wood, and
  // every gatehouse whichever door it belongs to. A man sitting behind a hut in
  // the wood should not hear the black door grind shut forty rooms away.
  //
  // So a line can name the bands it carries to. A gatehouse sitter keeps their
  // GATE as roomId while they are behind the door (outOfWorld leaves it alone),
  // so this puts them with the band they actually came in from, which is the
  // whole point. The relay copy still goes out whole - the arena watches the
  // world, not one band of it.
  /**
   * WHICH BAND'S NEWS A ROOM HEARS. Not regionOf, and the difference is the
   * whole point: regionOf checks entryRooms FIRST and collapses every gate to
   * "gate", which was right while all three doors were in the fortress. Since
   * the gates spread, the wood's Timber Stack and Withy Hut and Gate Arch and
   * the road's First Milestone have all been sitting in the FORTRESS's band -
   * so the last watchman calling the hour off a battlement ten rooms and a
   * whole region away was heard by anyone standing at a gatehouse in the wood
   * (rome, 2026-08-10).
   *
   * lore.mapRegionOf was written to fix exactly this for the MAP, and this is
   * the same fix for the FEED, by the same rule: a room that carries its own
   * region is in that region, gate or not. Only the original 110, which carry
   * no region column at all, still collapse to "gate" - and those three doors
   * genuinely are the fortress.
   */
  public bandOf(roomId: string): string {
    const own = this.world!.rooms.get(roomId)?.region;
    if (own) return own;
    if (this.world!.entryRooms.has(roomId)) return "gate";
    return DEEP_ROOMS.has(roomId) ? "deep" : "upper";
  }

  /**
   * A line for a whole band or several, and the gatehouses in it HEAR IT: the
   * fortress bell, the tide, the beck, the deep's breath, all of it, through the
   * door (the default, carries = true; see the note below, 2026-08-31).
   *
   * (An earlier rule, 2026-08-21, stopped these at the gatehouse door and called
   * false the default. It was turned round ten days later and no longer holds:
   * pass carries = false only for a line that truly must not reach a gatehouse.)
   *
   * The relay copy is never gated: a watcher is watching the world, not sitting
   * in a room of it.
   */
  // A BAND LINE IS HEARD EVERYWHERE IN THE BAND, GATEHOUSES INCLUDED (rome,
  // 2026-08-31). This channel exists to say a thing to a whole region at once -
  // the bell over the fortress, the beck up along the east road, the cloud
  // coming down the hill, the tide turning on the crossing. Every one of those
  // is heard a map away by definition, and every one of them was being withheld
  // from the one room in the band with a roof and a fire and people sitting in
  // it waiting to hear exactly that.
  //
  // `carries` was written the other way round - default deaf, with a flag for
  // the rare line that got through - and in the whole game exactly ONE caller
  // ever set it. That default was right for roomFeed, which is a room's own
  // local noise and genuinely stops at the door (a rat below, a bench closing),
  // and wrong for this one, which is regional news. The flag stays, inverted,
  // for anything that truly must not reach through: pass false for it.
  // far, when given, names the sound the line describes - a bell, a roar, a
  // cry - so the client can play it as well as print it, a long way off.
  public roomFeedBands(bands: Set<string>, text: string, cls?: string, carries = true, far?: string, textFor?: (roomId: string) => string, only?: { heardIn: (roomId: string) => boolean; relay?: boolean }): void {
    const f: Record<string, unknown> = { v: 0, kind: 24913, room: "*", text };
    if (cls) f.cls = cls;
    if (far) f.far = far;
    const frame = JSON.stringify(f);
    for (const s of this.sessions.values()) {
      if (!bands.has(this.bandOf(s.roomId)) || (only && !only.heardIn(s.roomId))) continue; // `only`: a sound with a reach, not the whole band
      // BEHIND THE DOOR, not merely stepped-out: outOfWorld() is also true for
      // the lockbox crouch at a gate (gate.ts sets `away` for it and says so —
      // opening your pack is not a step inside), and a wanderer kneeling over a
      // box in the open air should hear the bell like anyone else standing there.
      const behindTheDoor = this.inGatehouse.has(s.pubkey) && this.world!.entryRooms.has(s.roomId);
      if (!carries && behindTheDoor) continue; // sound does not reach through it
      try { s.ws.send(textFor ? JSON.stringify({ ...f, text: textFor(s.roomId) }) : frame); } catch {}
    }
    if (only?.relay !== false) this.relayFeed("mudzone-" + (this.world?.zone ?? "door"), text);
  }

  /**
   * A line for the WATCHERS only - no socket sends, just the relay copy.
   *
   * The sky's arcs (rain, fog, cold, crows) reach everyone standing outdoors,
   * which is a condition no band can express: "outdoors" cuts across every
   * region there is. So they went out per-room and stopped there, and a
   * spectator never once saw it rain. That was already inconsistent with
   * itself - the moon's nightfall lines DO reach the feed - and a watcher is
   * watching the world rather than standing in a room of it, so the weather is
   * exactly the kind of thing they should have (rome, 2026-08-10).
   */
  public feedWatchers(text: string): void {
    this.relayFeed("mudzone-" + (this.world?.zone ?? "door"), text);
  }

  public roomFeedAll(text: string, cls?: string): void {
    const frame = JSON.stringify(cls ? { v: 0, kind: 24913, room: "*", text, cls } : { v: 0, kind: 24913, room: "*", text });
    for (const s of this.sessions.values()) {
      try { s.ws.send(frame); } catch {}
    }
    this.relayFeed("mudzone-" + (this.world?.zone ?? "door"), text);
  }

  // A line that is one wanderer's OWN deed - a step taken, a swing thrown, a kill
  // earned, their own death. The room hears it live over the socket (minus the
  // actor, who already read their first-person view). But the RELAY copy is not
  // signed by the dungeon: it is handed back to the actor's own client (frame
  // "fpub"), which signs kind 24913 under THEIR key, tags it for the arena feed,
  // and puts it on the relays after a short hold. So the gladiator feed authors
  // itself, spread across every player's connection - no single npub firehoses
  // the relays (rome, 2026-07-15). If the actor's client is gone, the beat simply
  // doesn't reach the relay: the room already heard it, and the books in D1 - not
  // this feed - are the truth of who did what.
  // toRelay=false keeps a deed LOCAL - the room still sees it live, but the actor's
  // client is NOT handed the fpub, so it never rides the wire to the colosseum. Used
  // for the redundant "arrives" (the "leaves <dir>" line already tells the move, with
  // a direction) - halves movement traffic without dimming in-room awareness.
  // alsoSkip drops a SECOND person from the in-room echo (never the relay): a PvP
  // narration line ("X catches Y square") is a spectator's third-person account -
  // both fighters already read the blow in their own first/second-person combat, so
  // echoing it back to the DEFENDER just doubles their log. Bystanders still see it.
  public actorFeed(actor: Session, roomId: string, text: string, cls?: string, toRelay = true, alsoSkip?: string): void {
    const frame = JSON.stringify(cls ? { v: 0, kind: 24913, room: roomId, text, cls } : { v: 0, kind: 24913, room: roomId, text });
    for (const s of this.sessions.values()) {
      if (s.roomId !== roomId || s.pubkey === actor.pubkey || s.pubkey === alsoSkip) continue;
      if (this.outOfWorld(s)) continue;
      try { s.ws.send(frame); } catch {}
    }
    // Nobody who switched the arena off goes out on it: not their own deed, and
    // not a line that names them (alsoSkip is the other player a line names).
    const hidden = actor.arenaOff || (alsoSkip ? this.sessions.get(alsoSkip)?.arenaOff : false);
    // THE REGION, NOT THE ROOM (rome, 2026-11-15): the public copy says what stretch of
    // country a deed happened in, so it cannot pin a wanderer to one room on a map.
    if (toRelay && !hidden) try { actor.ws.send(JSON.stringify({ v: 0, t: "fpub", region: this.regionOf(roomId), text, fx: cls })); } catch {}
  }

  // The arena feed's third-person voice - a kill or a status proc retold for the
  // crowd, capitalized to open a line. feedKill picks by HOW the thing goes down
  // (hollow shatter / drowned sink / plain fall), or a vitals line when it earned
  // one. feedProc points a status pool either way: {a} does it, {t} takes it.
  public feedKill(killer: string, tmpl: MobTemplate, vital: boolean): string {
    if (vital) return cap(pick(FEED_VITAL).replaceAll("{k}", killer).replaceAll("{n}", tmpl.name));
    const kind = HOLLOW.has(tmpl.id) ? "hollow" : DROWNERS.has(tmpl.id) ? "drowner" : "plain";
    return cap(pick(notBone.crowd(tmpl.id) ?? FEED_KILL[kind]).replaceAll("{k}", killer).replaceAll("{n}", tmpl.name));
  }
  public feedProc(pool: string[], actor: string, target: string): string {
    return cap(pick(pool).replaceAll("{a}", actor).replaceAll("{t}", target)); // replaceAll: a pool line may name {t} twice
  }
  // Wanderer-on-wanderer kill, retold for the crowd (person pronouns). Named:
  // the arena feed credits the victor (rome, 2026-07-16). {k} kills, {v} falls.
  public feedPvpKill(killer: string, victim: string, vital: boolean): string {
    return cap(pick(vital ? FEED_PVP_VITAL : FEED_PVP_KILL).replaceAll("{k}", killer).replaceAll("{v}", victim));
  }

  // Outbound relay door: fire-and-forget, only when something happened -
  // an idle dungeon publishes nothing and costs nothing.
  // The dungeon's own key still signs the WORLD's lines - ambient beats, boss
  // falls, creature deaths, the linkdead body going slack. These are rare and
  // impersonal, so one npub carrying them never looks like a firehose. A
  // wanderer's OWN deeds go out under the wanderer's key instead (actorFeed).
  private relayFeed(roomTag: string, text: string): void {
    if (this.replaying || !this.world || !isGameKeyConfigured(this.env) || relayList(this.env).length === 0) return;
    try {
      // PLAIN TEXT LEAVES THIS BUILDING. The rarity marker is an agreement
      // between this server and its own client and NOTHING else; a relay copy
      // is read by renderers that never made that agreement (see plainNames).
      const ev = signFeedEvent(this.env, roomTag, this.world.zone, ZoneDO.plain(text));
      this.state.waitUntil(publishEvent(this.env, ev));
    } catch {}
  }

  // THE GATE'S KEY DOES NOT SPEAK FOR PLAYERS (rome, 2026-07-13).
  //
  // The dungeon's key signs what the DUNGEON says - drops, deaths, arrivals, the
  // room feed. It has no business signing a person's words. So no line a wanderer
  // speaks - in the tavern or in the dark - is published by this server at all.
  // We hand it back to the speaker's own client (frame "gpub"); THAT signs it with
  // THAT player's key, obfuscates it, and puts it on the relays itself. Kind 24914,
  // ephemeral: no relay keeps a word of it.
  //
  // The trade is worth naming plainly: the WORDS are now hidden (base64) where
  // they used to ride out in the clear, but the AUTHOR is now named (their npub
  // signs it) where the old feed said only "A wanderer". Speech stops being
  // anonymous and starts being private. That is the swap rome chose.
  public speechOut(session: Session, line: string, tag: "nomad-say" | "nomad-shout" | "nomad-gatehouse"): void {
    try {
      session.ws.send(JSON.stringify({ v: 0, t: "gpub", text: line, tag }));
    } catch {}
  }

  // (The relay feed once scrubbed every player name to "a wanderer" to foil a
  // stream-sniper. That wall came down on 2026-07-15: names now ride out in the
  // clear so the world can be watched from outside - a wanderer's own deeds under
  // their own key (actorFeed), the world's lines under the dungeon's. The trade
  // is deliberate; see the arena-broadcast notes in actorFeed and public.ts.)
}

const COUNT_WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "a tattered cloak" x2 -> "two tattered cloaks"; "a pair of boots" x2 -> "two pairs of boots". */
export function countedName(name: string, n: number): string {
  if (n <= 1) return name;
  const bare = name.replace(/^(?:a|an|the|some)\s+/i, "");
  const plural = (w: string): string => /(?:s|x|z|ch|sh)$/i.test(w) ? w + "es"
    : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + "ies"
    : /fe$/i.test(w) ? w.slice(0, -2) + "ves" : w + "s";
  const of = bare.indexOf(" of ");
  const head = of > 0 ? bare.slice(0, of) : bare, tail = of > 0 ? bare.slice(of) : "";
  const words = head.split(" ");
  words[words.length - 1] = plural(words[words.length - 1]);
  return `${COUNT_WORDS[n] ?? String(n)} ${words.join(" ")}${tail}`;
}
