import { WOOD_GROUND } from "./wood-ground";
import { LAKE_FISH } from "./north-places";
import { MOSS } from "./north-far";
import * as lakeIce from "./lake-ice";
import * as lore from "./lore";
import * as chronicle from "./chronicle";
import * as caveShift from "./cave-shift";
import * as bridge from "./bridge";
import * as lake from "./lake";
import * as northEvents from "./north-events";
import * as town from "./town";
import { LOW_LEVELS } from "./north-life";
import { hpLabel } from "./util";
// Room events — the world's weather. The law, for every event this file will
// ever hold: TELEGRAPH -> ACTIVE -> AFTERMATH, nothing hits a player the world
// didn't announce; an active event is a bundle of toggles on rules that
// already exist; creatures are citizens of the weather (moved through verbs
// they already have) and are, as often as possible, the telegraph themselves.
// Events may BIAS each other, never trigger each other.
//
// THE CLOCKS (rome's law, 2026-07-11 — the game is a simulation): two tracks.
// The BELL is scheduled: a keep rings its bell at its own hours, twice a day,
// and a player can learn them. Everything else is ROLLED: one die every few
// hours picks ONE event from the pool — four to six a day, never a schedule.
// An arc that isn't mid-run parks at NEVER; only the roll starts one.
import * as cough from "./cough";
import { MOUNTAIN_QUARTERS } from "./detail";
import type { ZoneDO } from "./zone";
import type { Session, EventState, Creature } from "./zone-types";
import { pick, randInt, uuid, chance } from "./rng";
import * as hazards from "./hazards";
import * as den from "./den";
import * as feverrat from "./feverrat";
import * as grass from "./grass";
import { tickFinds } from "./finds";
import { tickMapRot } from "./maprot";
import { cap, foodState, foodGone, isNight, skyDark, moonPhase, eclipsePhase, isBloodMoon, isFullMoon, moonKind, moonMonth, fullMoonTonight, lidOpen, skyBand, skyClear, skyCovered, isDawn, isDusk, auroraNight, cometNight, terrainOf } from "./zone-util";
import { perishes } from "./containers";
import { setItemAcquiredAt, removeItemRow } from "./world";
import { HOLLOW_ROOMS } from "./sound";
import {
  QUICKSAND_ROOMS, QUICKSAND_GRIP_ODDS, HOBBLE_FLEE_MS,
  OUTDOOR_ROOMS, TOWN_LIT, INDOOR_ROOMS, WARRENS_ROOMS, TRACE_LIFE_MS, SNOW_TRACE_LIFE_MULT, FISHING_SURFACE, HOLLOW,
  ROLL_EVERY_MIN_MS, ROLL_EVERY_MAX_MS, ROLL_FIRST_MIN_MS, ROLL_FIRST_MAX_MS,
  ROLL_GRACE_MS, ROLL_MISSED_MIN_MS, ROLL_MISSED_MAX_MS, SKY_ROLL_MIN_MS, SKY_ROLL_MAX_MS,
  RAIN_TELEGRAPH_MS, RAIN_AFTERMATH_MS,
  LIGHTNING_BURST_ODDS, LIGHTNING_BURST_MIN_MS, LIGHTNING_BURST_MAX_MS, LIGHTNING_LULL_MIN_MS, LIGHTNING_LULL_MAX_MS, LIGHTNING_STRIKE_ODDS, LIGHTNING_STEEL_ODDS_PER_KG,
  STORM_SHOWER_ODDS, STORM_SETTLED_ODDS, STORM_BUILD_MIN_MS, STORM_BUILD_MAX_MS, STORM_PEAK_MIN_MS, STORM_PEAK_MAX_MS,
  LIGHTNING_SPOOK_MS, ROOTED, GUARDIANS, VERMIN,
  STORM_FADE_MIN_MS, STORM_FADE_MAX_MS, STORM_RAINLESS_FADE_MS, STORM_MOVE_ODDS, STORM_RUMBLE_MIN_MS, STORM_RUMBLE_MAX_MS,
  LIGHTNING_BURN, LIGHTNING_STEEL_BURN_PER_KG, RAIN_SETTLED_ODDS, RAIN_SETTLED_AFTERMATH_MULT, RAIN_AFTER_SHARE, RAIN_AFTER_MAX_MS, AFTER_RAIN_CLEARS, RAINBOW_ODDS, RAINBOW_MS, REGION_LABELS,
  WX_GROW_ODDS, WX_SPREAD_ODDS, WX_RETREAT_ODDS, WX_WORLDWIDE_ODDS,
  RAIN_STEP_MS, RAIN_SHOWER_END_ODDS, RAIN_SETS_IN_ODDS, RAIN_SETTLED_END_ODDS,
  BELL_HOURS_UTC, BELL_JITTER_MS, BELL_GRACE_MS,
  BELL_TELEGRAPH_MS, BELL_ACTIVE_MS, BELL_AFTERMATH_MS, BELL_AFTERMATH_WAKE_MULT,
  BOIL_TELEGRAPH_MS, BOIL_STEP_MS, BOIL_AFTERMATH_MS, BOIL_BITE,
  WAKE_TELEGRAPH_MS, WAKE_ACTIVE_MS, WAKE_AFTERMATH_MS, WAKE_FRESH_MS, WAKE_CAP, WAKE_CHARGE_CORPSES, BLOOD_MOON_WAKE_CHARGE,
  WANT_TABLE, WANT_MULT, WANT_TELEGRAPH_MS, WANT_ACTIVE_MS, WANT_AFTERMATH_MS,
  ESCAPE_TMPL, ESCAPE_FIRST_MIN_MS, ESCAPE_FIRST_MAX_MS, ESCAPE_EVERY_MIN_MS, ESCAPE_EVERY_MAX_MS, ESCAPE_TELEGRAPH_MS, ESCAPE_ACTIVE_MS, ESCAPE_AFTERMATH_MS,
  ESCAPE_STRIDE_MIN_MS, ESCAPE_STRIDE_MAX_MS, ESCAPE_ROUSE_MS,
  LIGHTS_ROOMS, LIGHTS_TELEGRAPH_MS, LIGHTS_ACTIVE_MS, LIGHTS_AFTERMATH_MS,
  LIGHTS_STEP_MIN_MS, LIGHTS_STEP_MAX_MS,
  CROWS_TELEGRAPH_MS, CROWS_ACTIVE_MS, CROWS_AFTERMATH_MS, CROWS_THROTTLE_MS,
  EXHALE_TELEGRAPH_MS, EXHALE_ACTIVE_MS, EXHALE_AFTERMATH_MS,
  SONG_TELEGRAPH_MS, SONG_ACTIVE_MS, SONG_AFTERMATH_MS, SONG_AFTER_WAKE_MULT,
  SNOW_TELEGRAPH_MS, SNOW_END_ODDS, SNOW_AFTERMATH_MS, FOG_TELEGRAPH_MS, FOG_END_ODDS, WEATHER_STEP_MS, WEATHER_REPLAY_STEP_MS, FOG_AFTERMATH_MS, FOG_WAKE_MULT,
  COLD_TELEGRAPH_MS, COLD_END_ODDS, COLD_AFTERMATH_MS, COLD_TORCH_MULT, HARD_FROST_ODDS, HARD_FROST_END_ODDS, HARD_FROST,
  WIND_TELEGRAPH_MS, WIND_END_ODDS, WIND_AFTERMATH_MS, WIND_HEED_MULT,
  WIND_TORCH_GUTTER_ODDS, WIND_SEA_CHOP_MULT, WIND_CHILL_TORCH_MULT, WIND_CHILL_REST_SKIP,
  BREACH_PAIRS, BREACH_TELEGRAPH_MS, BREACH_ACTIVE_MS, BREACH_AFTERMATH_MS,
  SEA_ROOMS, SEA_INSTRUMENTS, TIDE_SHUT, SEA_CREST_NORMAL, SEA_CREST_SPRING, SEA_HEARD_BANDS, ROAD_HEARD_BANDS, SEA_BITE, SEA_STATES,
  TIDE_SILT_COURSES, TIDE_SILT_PER_TIDE, TIDE_SILT_MAX,
  FOOD_KEEPS, FOOD_SPOIL_SEC, COOKED_FOODS, COOKED_SPOIL_MULT,
  SEA_TELEGRAPH_MS, SEA_MAKE_MS, SEA_STAND_MIN_MS, SEA_STAND_MAX_MS, SEA_EBB_MS,
  TIDEWAYS_ROOMS, TIDE_LEVELS, TIDE_HIGH_ODDS, TIDE_MOON_SPRING,
  TIDE_EVERY_MIN_MS, TIDE_EVERY_MAX_MS, TIDE_FIRST_MIN_MS, TIDE_FIRST_MAX_MS, TIDE_GRACE_MS,
  TIDE_TELEGRAPH_MS, TIDE_STEP_MS, TIDE_CREST_MS, TIDE_AFTERMATH_MS, TIDE_SILT_ODDS,
  BROODERS, SENTINELS, DROWNERS, DEEP_ROOMS, SUMMIT_BOSSES,
  GLOAM_TELEGRAPH_MS, GLOAM_STEP_MS, GLOAM_ACTIVE_MS, GLOAM_AFTERMATH_MS,
  SPATE_BITE, ROAD_FORDS,
  CARRIER_TELEGRAPH_MS, CARRIER_ACTIVE_MIN_MS, CARRIER_ACTIVE_MAX_MS, CARRIER_AFTERMATH_MS,
  CARRIER_FROM, CARRIER_TO, CARRIER_STRIDE, CARRIER_SLOW_MULT, CARRIER_ESCORT, CARRIER_ESCORT_ROOMS, CARRIER_SATCHEL,
  CRAB_TELEGRAPH_MS, CRAB_ACTIVE_MS, CRAB_RETREAT_MS, CRAB_HORDE, CRAB_WAVE, CRAB_WAVE_MS, CRAB_DEVIL_ODDS, CRAB_STRIDE,
  CRAB_ROAD_MOUTHS, CRAB_ROAD_REACH, CRAB_BANDS,
  FORTRESS_BANDS, SURFACE_BANDS, DEEP_HEARD_BANDS, KEEP_HEARD_BANDS, FEN_HEARD_BANDS, WANT_HEARD_BANDS, GLOAM_HEARD_BANDS, MOUNTAIN_HEARD_BANDS,
  RUT_TELEGRAPH_MS, RUT_ACTIVE_MIN_MS, RUT_ACTIVE_MAX_MS, RUT_AFTERMATH_MS,
  RUT_DEER, RUT_WOLVES, RUT_WOLF_DELAY_MS, RUT_ROAR_EVERY_MS, RUT_ROAR_ODDS,
  WALK_TELEGRAPH_MS, WALK_ACTIVE_MIN_MS, WALK_ACTIVE_MAX_MS, WALK_AFTERMATH_MS,
  WALK_STRIDE_MIN_MS, WALK_STRIDE_MAX_MS, WOODWARD_TMPL,
  QUIET_TELEGRAPH_MS, QUIET_ACTIVE_MIN_MS, QUIET_ACTIVE_MAX_MS, QUIET_AFTERMATH_MS,
  SHADOW_TELEGRAPH_MS, SHADOW_ACTIVE_MIN_MS, SHADOW_ACTIVE_MAX_MS, SHADOW_AFTERMATH_MS,
  OUTDOOR_REGIONS, DARK_ROOMS, ECLIPSE_TELL_LINES, ECLIPSE_TOTAL_LINES, ECLIPSE_WEATHER, ECLIPSE_HIDDEN, ECLIPSE_AFTER_LINES, ECLIPSE_MOUNTAIN_LINES, ECLIPSE_SUN_LINES, ECLIPSE_AMBIENT,
  BLOOD_MOON_LINES, BLOOD_MOON_TOWN, BLOOD_MOON_GATE, GATE_ROOMS, NIGHT_LIT, BLOOD_MOON_AMBIENT, BLOOD_MOON_SKY, BLOOD_MOON_CLOUDS, BLOOD_MOON_STARS, MOON_SKY, MOON_KIND_SKY, GREAT_TIDE_CREST_MULT, MOON_DAY, MOON_ARC, SUN_LOW, SUN_LOW_NIGHT, SUN_HILL, SUN_HILL_NIGHT, STARS_NIGHT, STARS_DAY, SKY_VEILED, SKY_CLEAR, SUN_CLEAR, STARS_CLEAR, SKY_HOURS, SKY_NIGHT, SKY_COVERED, NIGHT_STARS_TURN, NIGHT_AURORA, NIGHT_COMET, DAY_SKY, WEATHER_DAY, ECLIPSE_STARS, ECLIPSE_MOON, ECLIPSE_CLOUDS, STARS_HILL,
  CLOUDDOWN_TELEGRAPH_MS, CLOUDDOWN_END_ODDS, CLOUDDOWN_AFTERMATH_MS, CLOUDDOWN_AMBIENT,
  EEL_RUN_NIGHT, EEL_RUN_AMBIENT,
  MAST_TELEGRAPH_MS, MAST_ACTIVE_MIN_MS, MAST_ACTIVE_MAX_MS, MAST_AFTERMATH_MS, MAST_FORAGE_MULT, MAST_SPAWN_ROOMS, MAST_GROUND_CAP, MAST_AMBIENT,
  SCREEFALL_TELEGRAPH_MS, SCREEFALL_ACTIVE_MIN_MS, SCREEFALL_ACTIVE_MAX_MS, SCREEFALL_AFTERMATH_MS, SCREEFALL_BITE, SCREEFALL_ODDS, SCREE_ROOMS, SCREE_AMBIENT,
  WRACK_FORAGE_MULT,
  SNOW_PERSIST_MS, SNOW_LINES, SNOW_AMBIENT, MELT_LINE, LOW_SNOW_LINES, LOW_SNOW_AMBIENT, LOW_MELT_LINE, ICE_THAW_ODDS, ICE_THAW_BITE, ICE_LINES, FEN_RANKS, FEN_UP_LINE, WOOD_MARSH_UP_LINE, FEN_BITE, WATER_TOLL_MS,
  PACK_TELEGRAPH_MS, PACK_ACTIVE_MIN_MS, PACK_ACTIVE_MAX_MS, PACK_AFTERMATH_MS,
  PACK_DOGS, PACK_WOLVES, PACK_HYENAS, PACK_HEAD_ODDS, PACK_HEADS_BAD,
  PACK_HEAD, PACK_DOG, PACK_WOLF, PACK_HYENA,
  FEVER_TELEGRAPH_MS, FEVER_ACTIVE_MIN_MS, FEVER_ACTIVE_MAX_MS, FEVER_AFTERMATH_MS, FEVER_BANDS, FEVER_GRAVES, FEVER_RISES, FEVER_EVERY_MIN_MS, FEVER_EVERY_MAX_MS, FEVER_FIRST_MIN_MS, FEVER_FIRST_MAX_MS, FEVER_RAIN_SOON_MIN_MS, FEVER_RAIN_SOON_MAX_MS, FEVER_RAT_HOLD_MS, FEVER_RAT_HOME, FEVER_COUGH_RISE_MS, FEVER_COUGH_FADE_MS, FEVER_RAT_AMBIENT, FEVER_RAT_AMBIENT_ODDS,
  DAY_CYCLE_MS, BUGLE_EVERY_DAYS, BUGLE_SALUTERS, BUGLE_REVEILLE, BUGLE_TAPS, BUGLE_FAR, BUGLE_SALUTE_ONE, BUGLE_SALUTE_MANY,
  SHELTER_ROOMS, WARM_ROOMS, CAVE_WARM_ROOMS, CAVE_COLD_LINES, CAVE_SNAP_LINE, BEAR_CAVE_ROOMS, ROOT_ROOMS, FOG_ON_SNOW_LINE,
  PALE_DRAKE, PALE_SNOW_HOLD_MS, CAVE_STANDING_WATER,
  WOLVES, MOON_HOWL_REACH, MOON_HOWL_ODDS, HOWL_BANDS,
} from "./zone-data";

// An idle arc waits here until the roll (or the bell's hours) wakes it.
const NEVER = 9_000_000_000_000_000;

// The pool the roll draws from, weighted: weather stays the commonest sky,
// the loosed Gaunt the rarest. The bell is NOT here — it keeps its own hours.
// ONE ARC AT A TIME PER BAND, NOT PER WORLD (rome, 2026-08-06). The old rule
// was global: any arc mid-run anywhere blocked every other arc everywhere. That
// was right when the world WAS a fortress. It is now five bands over 408 rooms,
// and rain in the wood has nothing whatever to do with the boil in the warrens —
// a player can only ever stand in one of them. Gating globally meant the sky was
// empty almost everywhere, almost always, and adding five arcs would have made
// each one RARER.
//
// So each arc declares the ground it falls on, and the roll draws only from
// arcs whose ground is free. Same die, same cadence, same weights; the world
// simply stops pretending the wood and the deep share a sky. The weather arcs
// (rain, fog, cold, crows) claim "*" — they fall on everything outdoors, which
// includes the wood, the road and the dens, so they still lock those out and
// each other. The bell and the tide keep their own locks, as before.
const ANY = "*";
const POOL: [string, number, string][] = [
  // the crows, on everything out of doors at once (the weather has its own roll
  // now - SKY, below)
  ["crows", 2, ANY],
  // the fortress's own
  ["boil", 2, "warrens"], ["wake", 2, "warrens"],
  ["exhale", 2, "deep"], ["song", 2, "deep"],
  ["gloam", 2, "upper"], ["want", 2, "gate"],
  ["lights", 2, "road"], ["carrier", 2, "road"], // the spate is gone (rome, 2026-11-11): the beck no longer floods the road
  // The escape is not drawn for either (rome, 2026-10-27): at one ticket in 39
  // it came about once in sixty hours of somebody being on, so nobody met it.
  // It keeps its own clock now, about once a day (tickEscape).
  // THE CROSSING - 203 rooms whose whole design is a water that moves.
  ["sea", 3, "crossing"],
  // THE CRAB MIGRATION takes the Crossing AND the roads up from it, so it
  // claims both grounds ("+" joins them) and waits for both to be free.
  ["crabs", 2, "crossing+road"],
  // THE WOOD (mig-less, 2026-08-06) - 170 rooms that had no weather of their own
  ["rut", 2, "wood"], ["walk", 1, "wood"], ["quiet", 2, "wood"], ["mast", 2, "wood"],
  // THE DEN GROUND - 60 rooms, likewise. THE PACK IS RETIRED (rome, 2026-11-01):
  // it was a raid on people's doors, and the dens moved off this ground, so it
  // threatened nobody's home and only landed a second pack on the hamlet's own
  // dogs. It is no longer drawn; tickPack still runs, so one already going when
  // this shipped plays out and ends as it always did.
  // THE FEVER IS NOT DRAWN FOR (rome, 2026-11-04): each of its three graves
  // keeps its own clock now (tickFever), so the three can be up together.
  // THE MOUNTAIN - the shadow is not drawn for (see below); its two WEATHER
  // arcs are the cloud that comes down the hill (8a) and the slope that lets
  // go (8d).
  ["clouddown", 2, "mountain"], ["scree", 2, "mountain"],
  // THE MOUNTAIN - its one arc is a presence, not a weather, and it is NOT DRAWN
  // FOR (rome, 2026-08-26). The shadow used to sit here at weight 2 of 45, which
  // put a passage over the mountain about once every thirty-four hours, on a die
  // that knew nothing about the animal casting it - an apex predator hunting
  // because the sky rolled a two, and never because it was hungry.
  //
  // The animal owns it now. It gets hungry, it decides to fly, and it opens this
  // arc itself (beginShadow, called from ai.drakePassage) - so the shadow is the
  // world's WORD for the drake leaving rather than the reason it left. Nothing
  // else claims the mountain band, so taking it out of the draw costs the pool
  // nothing and frees the roll to spend every ticket on ground that has weather.
  // THE NORTH (2026-12-22, north-events.ts): the toll-men's walk and a market day on the
  // road's ground, and the town that wakes, up in Godleave on its own.
  ["tollwalk", 2, "north"], ["market", 2, "north"], ["townwakes", 2, "goodleave"],
  // ...and three of its places' (2026-12-23): the hunt across the forest, reivers over both
  // walls of the farms, and the mounds open. The lake's ice is the snow's, and is not drawn.
  ["bighunt", 2, "north"], ["bigraid", 2, "north"], ["moundsopen", 2, "north"],
  // ["breach", 1, "upper"], - PARKED (rome, 2026-07-11: "park the breech"). The
  // whole arc (tickBreach, BREACH_PAIRS, the wall prose) stays built and idle;
  // restoring it is uncommenting this ticket.
];

// THE WEATHER IS ITS OWN ROLL (rome, 2026-10-15). It used to sit in POOL on
// "*", which made it block every band and every band block it - harmless while
// a rain lasted minutes, and a frozen world once it could last a day. So the
// sky rolls apart from the world's events: one weather at a time, on a die of
// its own, and a wet day still has the rut, the sea and the warrens going on
// underneath it. "clear" is a ticket too - the roll that brings no weather.
const SKY: [string, number][] = [["rain", 3], ["fog", 2], ["cold", 2], ["snow", 2], ["wind", 2], ["clear", 5]];
const SKY_ARCS = new Set(SKY.map(([id]) => id).filter((id) => id !== "clear"));

// Which grounds are busy right now, so the roll can skip them. An arc on ANY
// blocks every band and is blocked by every band, because that is what weather
// falling on the whole open sky actually means.
function bandsBusy(z: ZoneDO): { any: boolean; bands: Set<string> } {
  const bands = new Set<string>();
  let any = false;
  for (const [id, , band] of POOL) {
    if (phaseOf(z, id) === "idle") continue;
    if (band === ANY) any = true; else for (const b of band.split("+")) bands.add(b);
  }
  return { any, bands };
}

// ---- queries (the hooks elsewhere read these) ----

export function phaseOf(z: ZoneDO, id: string): EventState["phase"] {
  return z.events.get(id)?.phase ?? "idle";
}
// The moon's words for this night of its month, the full moon by its kind
// (zone-data MOON_KIND_SKY) so the words say the moon the picture draws.
function fullMoonSky(phase: number): string | undefined {
  return phase === 0 ? (MOON_KIND_SKY[moonKind()] ?? MOON_SKY[0]) : MOON_SKY[phase];
}

// ---- WEATHER HAS A PLACE (rome, 2026-10-15) ----
// Rain, fog, the cold and the wind no longer fall on the whole map at once. Each
// is over some of the outdoor grounds - one, or a few that touch - and it moves:
// every step it may spread to a ground next door or pull back off one. Two
// weathers can be on at once on different grounds; never two on the same one.
// Everything that asks "is it raining" asks it of a room, and the answer is the
// weather's phase only if that room's ground is under it.
// THE GROUND A ROOM'S WEATHER FALLS ON (rome, 2026-10-25: the fog never came
// to the gates). The fortress's gates have no region of their own, so bandOf
// calls them "gate"; they stand on the open ground, the way the map draws it.
// Godleave's High Floor stands over the north road and has its weather
// (2026-12-22). ONE ROW ON THE SLATE, ONE GROUND (2026-12-30): Assart End is the
// wood's, as the slate always had it. While it and the gates were grounds of their
// own, the wood's row read "rain, snow lying", and rain drawn for the gates alone
// fell nowhere. Weather only: who hears a band's news is still bandOf's.
const WX_PART_OF: Record<string, string> = { gate: "out", den: "wood", goodleave: "north" };
export function wxGround(z: ZoneDO, roomId: string): string {
  const band = z.bandOf(roomId);
  return WX_PART_OF[band] ?? band;
}
// A WORLD SAVED BEFORE THAT, brought over as it loads: weather, wet ground and lying
// snow on a part go to its whole ground. Never two weathers on one ground: where the
// whole already has one, the part's own is dropped.
export function foldGrounds(z: ZoneDO): void {
  const on = new Map<string, string>();
  const arcs = [...SKY_ARCS].flatMap((id) => { const st = z.events.get(id); return st?.bands && st.phase !== "idle" ? [[id, st] as const] : []; });
  for (const [id, st] of arcs) for (const b of st.bands!) if (!WX_PART_OF[b]) on.set(b, id);
  for (const [id, st] of arcs) {
    if (!st.bands!.some((b) => WX_PART_OF[b])) continue;
    const bands = new Set<string>();
    for (const b of st.bands!) {
      const g = WX_PART_OF[b] ?? b;
      if ((on.get(g) ?? id) !== id) continue;
      on.set(g, id); bands.add(g);
      if (g !== b && st.since?.[b] !== undefined) { st.since[g] = Math.min(st.since[g] ?? Infinity, st.since[b]); delete st.since[b]; }
    }
    st.bands = [...bands];
    if (!bands.size) z.events.set(id, { phase: "idle", until: NEVER });
  }
  const storm = z.events.get("storm");
  if (storm?.bands?.some((b) => WX_PART_OF[b])) {
    const g = WX_PART_OF[storm.bands[0]!] ?? storm.bands[0]!;
    if (on.get(g) === "rain") storm.bands = [g]; else z.events.set("storm", { phase: "idle", until: NEVER });
  }
  for (const [part, whole] of Object.entries(WX_PART_OF)) {
    const wet = z.events.get(AFTER_PREFIX + part), had = z.events.get(AFTER_PREFIX + whole);
    if (wet) { z.events.delete(AFTER_PREFIX + part); if (!had || had.until < wet.until) z.events.set(AFTER_PREFIX + whole, wet); }
    const lies = z.snowLow?.[part];
    if (lies) { delete z.snowLow[part]; z.snowLow[whole] = Math.max(z.snowLow[whole] ?? 0, lies); }
  }
}
export function wxCovers(z: ZoneDO, id: string, roomId: string): boolean {
  if (id === "cold" && WARM_ROOMS.has(roomId)) return false; // the cold never reaches a warm room (the summit)
  const st = z.events.get(id);
  if (!st || st.phase === "idle") return false;
  return !st.bands || st.bands.includes(wxGround(z, roomId)); // no list: begun before weather had a place
}
export function wxPhase(z: ZoneDO, id: string, roomId: string): EventState["phase"] {
  // THE RAIN'S AFTER BELONGS TO EACH GROUND, not to the storm: every ground it
  // left keeps its own wet spell (afterRain), as long as the rain sat over it.
  if (id === "rain") {
    const p = phaseOf(z, "rain");
    if ((p === "telegraph" || p === "active") && wxCovers(z, "rain", roomId)) return p;
    return afterRain(z, roomId) ? "aftermath" : "idle";
  }
  return wxCovers(z, id, roomId) ? phaseOf(z, id) : "idle";
}
const AFTER_PREFIX = "after:";
// Has this ground's sky cleared while it is still wet underfoot?
export function afterRainCleared(z: ZoneDO, roomId: string): boolean {
  const e = z.events.get(AFTER_PREFIX + wxGround(z, roomId));
  return !!e && e.until > Date.now() && !!e.data && e.data.startsWith("clear");
}
// ...and is a rainbow standing over it?
export function rainbowOver(z: ZoneDO, roomId: string): boolean {
  const e = z.events.get(AFTER_PREFIX + wxGround(z, roomId)), now = Date.now();
  if (!e || e.until <= now || !e.data || !e.data.startsWith("clear:")) return false;
  return now < Number(e.data.slice(6));
}
// Is this ground still wet from a rain that has moved off or stopped?
export function afterRain(z: ZoneDO, roomId: string): boolean {
  const e = z.events.get(AFTER_PREFIX + wxGround(z, roomId));
  return !!e && e.until > Date.now();
}
// The rain leaves a ground: it stays wet for a share of the time it was rained on.
function rainLeaves(z: ZoneDO, st: EventState, band: string, now: number): string | undefined {
  const sat = now - (st.since?.[band] ?? now);
  const floor = Math.round(RAIN_AFTERMATH_MS * (st.data === "settled" ? RAIN_SETTLED_AFTERMATH_MULT : 1));
  const keep = Math.min(RAIN_AFTER_MAX_MS, Math.max(floor, Math.round(sat * RAIN_AFTER_SHARE)));
  const had = z.events.get(AFTER_PREFIX + band);
  // A wet spell still running keeps its sky; a new one rolls whether it clears
  // (and whether it clears with a rainbow) - see AFTER_RAIN_CLEARS.
  const going = !!had && had.until > now;
  // (no rainbow is rolled in the dark - there is no sun behind you to make one)
  const sky = going ? had!.data
    : chance(AFTER_RAIN_CLEARS) ? (!isNight() && chance(RAINBOW_ODDS) ? "clear:" + (now + RAINBOW_MS) : "clear") : undefined;
  z.events.set(AFTER_PREFIX + band, { phase: "aftermath", until: Math.max(had?.until ?? 0, now + keep), data: sky });
  if (st.since) delete st.since[band];
  // A settled rain loads the die (BIAS, not trigger - the law at the top of
  // this file) on the ground it fell on: it soaks the graves, so the dens' next
  // draws the fever.
  // Charged as it LEAVES that ground, whether it stops there or moves on: it
  // used to charge only where it happened to be when it stopped, and a rain
  // that sat all day on the road and then drifted off left the beck dry.
  if (st.data === "settled") feverSooner(z, band, now); // and soaks the graves on that ground
  return going ? undefined : sky;
}
// THE SKY CLEARING, IN WORDS (rome, 2026-10-20: text players get the same world
// as the picture). Said to the ground the rain just left, once, as it clears;
// a sky that stays grey says nothing more than the rain's own leaving did.
const SKY_CLEARS = "The cloud breaks up behind the rain, and clean sky comes through it. The ground stays wet.";
const SKY_CLEARS_BOW = "The cloud breaks up behind the rain, and a rainbow stands up out of the wet ground, end to end across the sky.";
const RAINBOW_FADES = "The rainbow thins, and fades, and the sky is only sky again.";
function skyClears(z: ZoneDO, band: string, sky: string | undefined): void {
  if (!sky || !sky.startsWith("clear")) return;
  feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === band, sky.startsWith("clear:") ? SKY_CLEARS_BOW : SKY_CLEARS);
}
// ...and the rainbow's going, which the picture shows as a fade: once its time
// is up the wet spell keeps its clear sky without it, and the ground hears so.
function tickRainbows(z: ZoneDO, now: number): void {
  for (const [key, e] of z.events) {
    if (!key.startsWith(AFTER_PREFIX)) continue;
    // The wet ground dried: every reader asks until > now, so the entry is done.
    // Left in, its "aftermath" kept the world on its busy beat forever (B9).
    if (e.until <= now) { z.events.delete(key); continue; }
    if (!e.data || !e.data.startsWith("clear:") || e.until <= now) continue;
    if (now < Number(e.data.slice(6))) continue;
    e.data = "clear";
    const band = key.slice(AFTER_PREFIX.length);
    if (!isNight()) feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === band, RAINBOW_FADES);
  }
}
// RAIN NEXT DOOR: the ground beside one it is raining on, and dry itself. The
// cloud over the rain is the sky here too - grey, and the rain under it in
// plain sight. Returns that ground, or "".
export function rainNearby(z: ZoneDO, roomId: string): string {
  return OUTDOOR_ROOMS.has(roomId) ? rainNextDoor(z, roomId) : "";
}
// ...and the same asked of the ground a roof stands on, for the sky in its window:
// someone under it can't be told about the weather, but can see it (rome, 2026-11-06).
export function rainNextDoor(z: ZoneDO, roomId: string): string {
  if (phaseOf(z, "rain") !== "active" || wxCovers(z, "rain", roomId)) return "";
  const st = z.events.get("rain");
  if (!st?.bands) return "";
  for (const b of weatherGrounds(z).next.get(wxGround(z, roomId)) ?? []) if (st.bands.includes(b)) return b;
  return "";
}
// Is the sky over this room the rain's grey - falling, just gone, or over the
// ground next door? Under it the full moon does not light the ground.
export function wetSky(z: ZoneDO, roomId: string): boolean {
  return wxPhase(z, "rain", roomId) !== "idle" || !!rainNearby(z, roomId);
}
// "The Crossing" -> "the Crossing", for the middle of a sentence.
function groundName(band: string): string {
  const l = REGION_LABELS[band] ?? "nearby";
  return l.startsWith("The ") ? "the " + l.slice(4) : l;
}

// Is the rain ON this room right now? (Active phase only — the toggles hang
// off this: torch-drowning, sound-masking, bold scavengers.)
export function raining(z: ZoneDO, roomId: string): boolean {
  return wxPhase(z, "rain", roomId) === "active" && OUTDOOR_ROOMS.has(roomId);
}

// UNTHANK'S TORCHES ARE OPEN FLAMES, and rain puts them out as it does the one in your hand
// (rome, 2026-12-27). The gatehouse lamp and the lamplighter's are behind glass, and burn on.
const TOWN_TORCHES = new Set(TOWN_LIT);
// The wind takes them too (rome, 2026-12-30), as it takes the one in your hand.
const blownOut = (z: ZoneDO, roomId: string): boolean => raining(z, roomId) || windy(z, roomId);
export function townDoused(z: ZoneDO, roomId: string): boolean { return TOWN_TORCHES.has(roomId) && blownOut(z, roomId); }
// ...for the picture, which has the gatehouse's next-door torch in it as well.
export function townOut(z: ZoneDO, roomId: string): boolean { return (TOWN_TORCHES.has(roomId) || roomId === "unthank-gatehouse") && blownOut(z, roomId); }
/** The red moon, said by what else is burning where you stand. */
export function redMoonLine(z: ZoneDO, roomId: string): string {
  if (TOWN_TORCHES.has(roomId)) return pick(blownOut(z, roomId) ? BLOOD_MOON_LINES : BLOOD_MOON_TOWN);
  if (GATE_ROOMS.has(roomId)) return pick(BLOOD_MOON_GATE);
  return NIGHT_LIT.has(roomId) ? BLOOD_MOON_LINES[1]! : pick(BLOOD_MOON_LINES); // a camp or a hut with its own fire: the first line says there is no other light
}
/** Told where they are, when they go out and when they are lit again; by day they are out anyway. */
function townTorches(z: ZoneDO, was: boolean): void {
  const out = townDoused(z, TOWN_LIT[0]);
  if (out === was) return;
  if (!(isNight() || isDusk() || isDawn())) return;
  feedWhere(z, (r) => TOWN_TORCHES.has(r), !out ? "The town's torches are lit again, one after another."
    : raining(z, TOWN_LIT[0]!) ? "The rain gets into the torches on the walls, and they spit, and go out." : "The wind gets at the torches on the walls, and they stream out flat, and go out.");
}

// The violet announcement line for a rain phase — same text tickRain
// broadcasts live, exported so describeRoom can play catch-up for anyone who
// missed it (rome, 2026-07-24: walked into rain that started before they
// arrived, never got told). Aftermath excluded on purpose: by the time
// you're there to see it, announcing "the sky opens" would be a lie.
export function rainAnnounceLine(phase: EventState["phase"]): string | undefined {
  if (phase === "telegraph") return "The light goes iron-grey. The air smells of rain coming.";
  if (phase === "active") return "The sky opens. Rain comes down in earnest, loud on stone and thorn.";
  return undefined;
}

// The sky is turning or already open — the window where the open ground's
// beasts head for cover (telegraph included: they feel it before you do).
export function rainDrives(z: ZoneDO, roomId: string): boolean {
  const p = wxPhase(z, "rain", roomId);
  return (p === "telegraph" || p === "active") && OUTDOOR_ROOMS.has(roomId);
}

// Mud underfoot: the aftermath, when a fresh print cuts deeper and stays.
export function muddy(z: ZoneDO, roomId: string): boolean {
  return wxPhase(z, "rain", roomId) === "aftermath" && OUTDOOR_ROOMS.has(roomId);
}

// THE WOOD'S STANDING WATER (rome, 2026-12-11). The wood has its own marsh: the
// rooms its ground file reads as wet. Under settled rain it comes up to the knee,
// as the fen does on the road: a small toll, it soaks you, and it never reaches
// the torch in your hand or the pack on your back. Only the rooms drawn on the
// pictures rome has passed flooded flood; the others wait on his look. The
// picture is asked exactly as the page is told it (zone.ts ctx terrain), with
// the room's own words and its drawn region, so the two can never disagree.
const WOOD_WET = new Set<string>(WOOD_GROUND.wet ?? []);
// the pictures rome has seen flooded and passed (2026-12-11): the plain wood and
// the felling are dry ground in their pictures, so their rooms stay dry
const WOOD_FLOOD_PICTURES = new Set(["wet", "wood-osier", "sunken"]);
// Which wet rooms flood, worked out once per world: a room's picture only
// changes with its words, which a new world brings (the cheap checks go first,
// since this is asked on every look, beat, sound and frame).
const woodFloods = new WeakMap<object, Set<string>>();
export function woodMarshUp(z: ZoneDO, roomId: string): boolean {
  const r = z.events.get("rain");
  if (r?.phase !== "active" || r.data !== "settled" || !WOOD_WET.has(roomId) || !z.world) return false;
  let floods = woodFloods.get(z.world);
  if (!floods) {
    floods = new Set();
    for (const id of WOOD_WET) {
      if (z.world.entryRooms.has(id) || !z.world.rooms.has(id)) continue;
      if (WOOD_FLOOD_PICTURES.has(terrainOf(id, z.world.rooms.get(id)?.description, lore.mapRegionOf(z, id)))) floods.add(id);
    }
    woodFloods.set(z.world, floods);
  }
  return floods.has(roomId) && wxCovers(z, "rain", roomId);
}

// A road ford under settled rain: the low crossing is up and running, and it
// costs to wade. Bite-not-block — you can still cross, it just bills you.
export function fordUp(z: ZoneDO, roomId: string): boolean {
  const r = z.events.get("rain");
  return r?.phase === "active" && r.data === "settled" && ROAD_FORDS.has(roomId) && wxCovers(z, "rain", roomId);
}

// The keep's interior: where the bell is law. "Upper" region, under a roof,
// not den-country — the warrens don't hear it, and the deep never does.
export function keepRoom(z: ZoneDO, roomId: string): boolean {
  return z.regionOf(roomId) === "upper" && !OUTDOOR_ROOMS.has(roomId) && !WARRENS_ROOMS.has(roomId);
}

// Is the gloam ON this room right now? The one room it holds is TRUE dark —
// z.isDark ORs this in with DARK_ROOMS, so every blind rule (look, chips,
// torch prose, lurker law) applies without knowing the dark can walk.
// The room rides EventState.data: a deploy mid-drift doesn't blink it out.
export function gloamed(z: ZoneDO, roomId: string): boolean {
  const st = z.events.get("gloam");
  return !!st && st.phase === "active" && st.data === roomId;
}

// Where the gloam may stand or step: the keep's interior halls, never a gate
// room (no fresh key wakes blind), never under the sky, never a hideaway —
// the sanctuary promise ("the dungeon can't reach you") covers the dark too.
function gloamCan(z: ZoneDO, roomId: string): boolean {
  return keepRoom(z, roomId) && !z.world!.entryRooms.has(roomId) && !z.world!.safeRooms.has(roomId);
}

// REVEILLE AND TAPS (see BUGLE_SALUTERS). Fires on the turn of the game's
// half-day — dawn or dusk — and keeps no saved state: the last half it sounded
// for lives in memory only, and a fresh instance takes the current half as
// already sounded, so a restart never blows an extra call. Nothing is caught
// up either: a bugle nobody was in the keep to hear did nothing anyway.
const bugleHalf = new WeakMap<ZoneDO, number>();
export function tickBugle(z: ZoneDO, now: number): void {
  const half = Math.floor(now / (DAY_CYCLE_MS / 2));
  const last = bugleHalf.get(z);
  bugleHalf.set(z, half);
  if (last === undefined || last === half) return;
  if (Math.floor(half / 2) % BUGLE_EVERY_DAYS !== 0) return; // the garrison's off days
  const call = pick(isNight(now) ? BUGLE_TAPS : BUGLE_REVEILLE);
  // WHO SALUTES, found once: the standing, awake, unhidden saluters, by room.
  const saluting = new Map<string, Creature[]>();
  z.creatures.forEach((c) => {
    if (!BUGLE_SALUTERS.has(c.templateId) || c.target || c.asleep || c.hidden) return;
    const here = saluting.get(c.roomId);
    if (here) here.push(c); else saluting.set(c.roomId, [c]);
  });
  // THE SOUND, ONCE TO EACH LISTENER (2026-12-14). The fortress's own gates hear
  // the call itself, whoever stands there and whatever they are doing: in the
  // open, crouched over pack or lockbox, or behind the gatehouse door (the gate is
  // in the keep's wall, and the watchman's call at the same nightfall reaches
  // them too). The keep hears the call; a room where a saluter stands hears it
  // far off; a barred house hears nothing of the street. Nobody else hears it.
  const salutedRooms = new Set<string>();
  // ...and the bugle is heard, as well as read (rome, 2026-11-05): FAR.bugle
  const callFrame = JSON.stringify({ v: 0, kind: 24913, room: "*", text: call, cls: "evt", far: "bugle" });
  const farFrame = JSON.stringify({ v: 0, kind: 24913, room: "*", text: BUGLE_FAR, cls: "evt", far: "bugle" });
  for (const s of z.sessions.values()) {
    const atGate = z.bandOf(s.roomId) === "gate";
    let frame: string;
    if (atGate) frame = callFrame;
    else if (z.outOfWorld(s) || z.shelteredInDen(s.pubkey)) continue;
    else if (keepRoom(z, s.roomId)) frame = callFrame;
    else if (saluting.has(s.roomId)) frame = farFrame;
    else continue;
    try { s.ws.send(frame); } catch {}
    if (!z.outOfWorld(s) && saluting.has(s.roomId)) salutedRooms.add(s.roomId);
  }
  // THE SALUTE, SEEN: only by those standing in the room with the saluters
  // (roomFeed's own rules: not behind the gatehouse door, not behind a bar).
  for (const roomId of salutedRooms) {
    const standing = saluting.get(roomId)!;
    // Counted by what they are called, not their template (two wardens of two
    // kinds are still "two hollow wardens").
    const counts = new Map<string, number>();
    for (const c of standing) {
      const nm = z.world!.mobTemplates.get(c.templateId)?.name ?? c.templateId;
      counts.set(nm, (counts.get(nm) ?? 0) + 1);
    }
    const NUM = ["", "", "two", "three", "four", "five", "six"];
    const parts = [...counts].map(([nm, n]) => n === 1 ? nm : `${NUM[n] ?? n} ${nm.replace(/^(a|an|the) /, "")}s`);
    const who = parts.length === 1 ? parts[0]! : parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1];
    const line = (standing.length === 1 ? BUGLE_SALUTE_ONE : BUGLE_SALUTE_MANY).replace("{a}", cap(who));
    z.roomFeed(roomId, line, undefined, false, "amb");
    for (const t of new Set(standing.map((c) => c.templateId))) z.fxPose(roomId, t, "hold-the-salute");
  }
}

// THE FULL MOON'S HOWL: at moonrise the wolves howl, and it changes nothing at all
// (player hearing only: it moves no creature, wakes none, and draws none). The
// zone's tick calls it once, on the night a full moon rises. Heard only where there
// are wolves: in the howler's own country, within MOON_HOWL_REACH of it.
// NONE OF IT INSIDE THE FORTRESS (2026-12-14): a caller standing in it does not
// howl, and a howl out on the ground does not carry in through a gate.
export function moonHowl(z: ZoneDO): void {
  const rooms = z.world!.rooms;
  const sang = new Map<string, string>();
  let woodCount = 0;
  const inReach = (from: string, id: string): boolean => {
    if (from === id) return true;
    const at = rooms.get(id), f = rooms.get(from);
    return at?.map_x != null && at.map_y != null && f?.map_x != null && f.map_y != null
      && Math.max(Math.abs(at.map_x - f.map_x), Math.abs(at.map_y - f.map_y)) <= MOON_HOWL_REACH;
  };
  for (const c of z.creatures.values()) {
    if (!WOLVES.has(c.templateId) || c.asleep || c.target) continue;
    const band = z.bandOf(c.roomId);
    if (!HOWL_BANDS.has(band) || sang.has(c.roomId) || !chance(MOON_HOWL_ODDS)) continue;
    sang.set(c.roomId, band);
    if (band === "wood") woodCount++;
    z.roomFeed(c.roomId, "It puts its head back and howls up at the moon — long, and not at anything.", undefined, false, "evt");
    z.roomSound(c.roomId, "A howl goes up {dir}, and hangs.", undefined, undefined, false, { mob: c.templateId, act: "call" }, { heardIn: (r) => z.bandOf(r) === band && inReach(c.roomId, r) });
  }
  if (!sang.size) return;
  const one = "Somewhere out under the moon, something howls, and is answered.";
  const chorus = "The howling starts somewhere west and is answered, and answered again, until the whole wood is at it.";
  const wood = woodCount > 2;
  const heardIn = (id: string): boolean => {
    const band = z.bandOf(id);
    for (const from of sang.keys()) if (sang.get(from) === band && inReach(from, id)) return true;
    return false;
  };
  z.roomFeedBands(HOWL_BANDS, wood ? chorus : one, "evt", true, "howl", (id) => wood && z.bandOf(id) === "wood" ? chorus : one, { heardIn });
}

// While the bell rings the keep hears EVERYTHING (a bell outshouts felt
// soles); for a while after, the halls stay unsettled. ai.wakeListeners
// multiplies its odds by this.
export function bellWakeMult(z: ZoneDO, roomId: string): number {
  if (!keepRoom(z, roomId)) return 1;
  const p = phaseOf(z, "bell");
  return p === "active" ? 100 : p === "aftermath" ? BELL_AFTERMATH_WAKE_MULT : 1;
}

// The ringing drives the keep's vermin down into the earth — rat-kind bolts
// for the warrens while it lasts (ai wander bias, same shape as rainDrives).
export function bellDrivesRats(z: ZoneDO, creature: { roomId: string; templateId: string }): boolean {
  return phaseOf(z, "bell") === "active" && keepRoom(z, creature.roomId)
    && creature.templateId.includes("rat") && !BROODERS.has(creature.templateId);
}

// The bell door reads the bell directly: open with the ringing, hold through
// the aftermath — the note leaving the air. The telegraph is the warning,
// never the key. The door itself keeps no state; the bell is the state.
export function bellOpen(z: ZoneDO): boolean {
  const p = z.events.get("bell")?.phase;
  return p === "active" || p === "aftermath";
}

// THE ROOST (2026-09-01): a shout under the crow roost puts the crows in the
// air — the first player-operated bias on the arc system, worked by a voice
// instead of the weather. The charge-map law holds: the crows become LIKELIER,
// the roll still decides, and the weather marks everyone, shouter included.
export function chargeCrows(z: ZoneDO): void {
  chargeBand(z, "any", "crows");
}

// Where the rat-tide is RIGHT NOW (null when no boil runs). The tide itself is
// module-local — a deploy dissolves it and the warrens shrug.
let boilPath: string[] = [];
let boilIdx = -1;
let boilStepAt = 0;
export function boilRoom(z: ZoneDO): string | null {
  return phaseOf(z, "boil") === "active" && boilIdx >= 0 ? boilPath[boilIdx] ?? null : null;
}

// The keeper's want: while the chalk is on the hatch, the named good counts
// double in trade (gate.offerCore reads this at both tallies).
export function wantMult(z: ZoneDO, itemId: string): number {
  const st = z.events.get("want");
  return st?.phase === "active" && st.data === itemId ? WANT_MULT : 1;
}

// Below-ground country: where the exhale blows and the marrow-song carries.
export function deepRoom(z: ZoneDO, roomId: string): boolean {
  return z.regionOf(roomId) === "deep";
}

// Is the deep breathing out on this room? While it does, no open flame lives
// here (torches gutter and won't catch; the shuttered lantern holds).
export function exhaling(z: ZoneDO, roomId: string): boolean {
  return phaseOf(z, "exhale") === "active" && deepRoom(z, roomId);
}

// A torch carried into (or caught by) the exhale: the current takes it. Same
// shape as rainSoaksTorch — the lantern is the answer both times.
export function exhaleSnuffsTorch(z: ZoneDO, session: Session): void {
  if (!exhaling(z, session.roomId)) return;
  if (session.litSource !== "torch" || !z.carriesLight(session)) return;
  session.litUntil = undefined;
  session.litSource = undefined; session.litRow = undefined;
  session.torchWarned = false;
  z.send(session, "The cold current leans on the flame, and takes it — the torch dies without a sound.", "dmgin");
  z.sendStatus(session);
}

// The marrow-song's hold on a hollow listener: entranced bones wake to
// NOTHING while it plays (walk right past them), and to everything for a
// while after. ai.wakeListeners multiplies per-creature odds by this.
export function songWakeMult(z: ZoneDO, creature: { roomId: string; templateId: string }): number {
  if (!deepRoom(z, creature.roomId) || !HOLLOW.has(creature.templateId)) return 1;
  const p = phaseOf(z, "song");
  return p === "active" ? 0 : p === "aftermath" ? SONG_AFTER_WAKE_MULT : 1;
}

// Is the fog on this room? (Outdoors only — it pools on the open ground.)
// THE FOG COMES INTO THE HALLS (rome, 2026-11-19). When the open ground is under
// fog it gets in through every breach and loophole of the keep: each hall is foggy
// while the open ground is (not the Deep, not the Warrens, not the keep's open
// tops, which carry their own sky). It is fog like any other - shapes unreadable,
// sight cut - and the picture lays it over the hall's plate (the page's hf flag).
export function hallFogged(z: ZoneDO, roomId: string): boolean {
  const st = z.events.get("fog"); // the fog first: no fog on the open ground, nothing to ask of the room
  if (!st || st.phase !== "active" || (st.bands && !st.bands.includes("out"))) return false;
  return !OUTDOOR_ROOMS.has(roomId) && !WARRENS_ROOMS.has(roomId) && z.regionOf(roomId) === "upper";
}
export const HALL_FOG_LINE = "Fog has come in off the open ground and lies along the floor of the hall, thicker toward the far end, where the walls go grey and then go.";
export function hallFogLine(z: ZoneDO, roomId: string): string {
  return hallFogged(z, roomId) ? HALL_FOG_LINE : "";
}

export function foggy(z: ZoneDO, roomId: string): boolean {
  return hallFogged(z, roomId)
    || (wxPhase(z, "fog", roomId) === "active" && OUTDOOR_ROOMS.has(roomId))
    // THE CLOUD-DOWN is the mountain's own fog (8a): the cloud base descends and
    // the high tiers white-out. It rides this same chain — spot odds down both
    // ways, unreadable shapes — at altitude instead of under a canopy.
    || (phaseOf(z, "clouddown") === "active" && OUTDOOR_ROOMS.has(roomId) && z.world!.rooms.get(roomId)?.region === "mountain");
}

// THE EEL RUN (8b). The new-moon night is when the eels move — real eel
// behaviour, and the game's moon clock already knows which night that is.
// ONE WATER (the depth audit, 2026-08-29): the eels move with the flood, the
// way the crossing's own prose always claimed everything here does — but the
// flood LEANS on the run, it does not gate it. Gating it on the tide made the
// water a trigger (against the building laws) and cut the arc from two hours a
// month to about six minutes, absent entirely on seven eel nights in ten. The
// run is the night; the making water is the hour within it (eelRunFlooding).
export function eelRunOn(z: ZoneDO, roomId: string): boolean {
  return isNight() && moonPhase() === EEL_RUN_NIGHT
    && z.world!.rooms.get(roomId)?.region === "crossing";
}

/** The run at its height: the eels are moving AND the water is making. */
export function eelRunFlooding(z: ZoneDO, roomId: string): boolean {
  return eelRunOn(z, roomId) && seaAstro(z) > 0;
}

// THE MAST YEAR's boon gate (8c): the wood's floor is full.
export function mastOn(z: ZoneDO): boolean {
  return phaseOf(z, "mast") === "active";
}

// THE WRACK TIDE (8e): wind and sea together bring the wrack in on the strand.
export function wrackIn(z: ZoneDO, roomId: string): boolean {
  return windy(z, roomId) && seaLevel(z) > 0
    && z.world!.rooms.get(roomId)?.region === "crossing";
}

// The fog swallows half of what would spot you (ai.wakeListeners) — and the
// other direction is fogTell: you can't read the shapes either.
export function fogWakeMult(z: ZoneDO, roomId: string): number {
  return foggy(z, roomId) ? FOG_WAKE_MULT : 1;
}

// The other half of "spot odds down both ways": in fog every creature reads
// as the same grey shape — creatureTell returns this instead of its state.
export function fogTell(z: ZoneDO, roomId: string): string | null {
  return foggy(z, roomId) ? "a grey shape in the fog — you cannot read it" : null;
}

// Is the cold on this room? It grips everything the walls don't hold warm:
// the open ground and the deep. (The keep's halls and the warrens' earth
// stay livable — cover is the answer, and the map already says where.)
export function coldBites(z: ZoneDO, roomId: string): boolean {
  if (WARM_ROOMS.has(roomId)) return false; // the summit and the litter chamber: warm whatever the hill is doing
  // The deep is cold whenever the cold is on anywhere: it is under all of it.
  return (phaseOf(z, "cold") === "active" && ((OUTDOOR_ROOMS.has(roomId) && wxCovers(z, "cold", roomId)) || deepRoom(z, roomId)))
    // THE SNOW KEEPS THE COLD (5d): the season outlasts the weather that made
    // it, so the mountain's cold tax holds while the snow lies.
    || (z.snowUntil > Date.now() && OUTDOOR_ROOMS.has(roomId) && z.world!.rooms.get(roomId)?.region === "mountain");
}

// THE HIGH GROUND IS COLD (rome, 2026-11-11: the top of the mountain is cold,
// and only the drake's room is warm). The high tier's open rooms are cold on a
// wanderer all the time, snap or no snap, as their words always said; the
// summit is a warm room. Wanderers only: the animals keep the weather's cold.
export function heightCold(z: ZoneDO, roomId: string): boolean {
  return MOUNTAIN_QUARTERS[roomId] === "high" && OUTDOOR_ROOMS.has(roomId) && !WARM_ROOMS.has(roomId);
}
// THE SNOWY WOOD IS COLD, AND SO ARE THE CAVES IN IT (2026-12-30): while the snow lies in
// the wood its open rooms are cold, as the mountain's are, and the cold goes down into the
// cave under it, the bear caves and the dark under its roots. A cold snap over the wood
// goes down there too. Assart End is the wood's ground, and as cold. Wanderers only, as the height's cold is: the animals keep the weather's own (coldBites).
const WOOD_CAVES = new Set([...BEAR_CAVE_ROOMS, ...ROOT_ROOMS]);
export function inWoodCave(z: ZoneDO, roomId: string): boolean {
  return z.world?.rooms?.get(roomId)?.region === "cave" || WOOD_CAVES.has(roomId);
}
export function snowCold(z: ZoneDO, roomId: string): boolean {
  const lies = (z.snowLow?.wood ?? 0) > Date.now();
  if (inWoodCave(z, roomId)) {
    if (CAVE_WARM_ROOMS.has(roomId)) return false;
    const snap = z.events.get("cold");
    return lies || (snap?.phase === "active" && (!snap.bands || snap.bands.includes("wood")));
  }
  return lies && OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === "wood";
}
// The wood's cold in the caves: felt, so it is said in the dark there too (zone.describeRoom).
export function caveColdLine(z: ZoneDO, roomId: string): string {
  return inWoodCave(z, roomId) && snowCold(z, roomId) ? pick(CAVE_COLD_LINES) : "";
}
// The cold on a wanderer where they stand: the weather's, the height's, or the snowy wood's.
export function coldOnYou(z: ZoneDO, roomId: string): boolean {
  return coldBites(z, roomId) || heightCold(z, roomId) || snowCold(z, roomId);
}

// Is snow lying on this room's ground right now? The mountain's is its own
// season (snowUntil); every other ground keeps what the snow weather laid there
// as it fell (snowLow, 2026-12-18) - the fortress walls included - and only on
// open ground: a roof keeps it off, as it keeps off the rain and the fog.
export function snowed(z: ZoneDO, roomId: string): boolean {
  return snowedUntil(z, roomId) > Date.now();
}
// A ROOM SHUT IN STONE HAS NONE ON ITS FLOOR (2026-12-24): the mountain's season lay in
// the Kept Room too, and slowed you and told of prints there. An overhang is not such a
// room (INDOOR_ROOMS leaves those out), and a gate is its outside.
export function snowedUntil(z: ZoneDO, roomId: string): number {
  if (z.world!.rooms.get(roomId)?.region === "mountain") return INDOOR_ROOMS.has(roomId) && !z.world!.entryRooms?.has(roomId) ? 0 : z.snowUntil;
  const low = z.snowLow;
  if (!low || !OUTDOOR_ROOMS.has(roomId)) return 0;
  return low[wxGround(z, roomId)] ?? 0;
}
// SNOW COVERS WHAT WAS LEFT ON THE GROUND in half the time, and only while it lies. `now`
// may be past the melt (a world just woken): what the snow had covered by then is gone,
// and what was left since, or lately enough, is not (2026-12-24).
export function snowCovers(z: ZoneDO, roomId: string, t: { kind: string; at: number }, now: number): boolean {
  return Math.min(now, snowedUntil(z, roomId)) - t.at >= (TRACE_LIFE_MS[t.kind] ?? 0) * SNOW_TRACE_LIFE_MULT;
}
// The melt, told of `until` when it lay: once it is forgotten nobody can ask it what it
// covered, and a replayed night lays and melts snow after its own footprints were gone over.
function coverAtMelt(z: ZoneDO, lay: (roomId: string) => boolean): void {
  for (const [roomId, list] of z.traces ?? []) {
    if (!lay(roomId)) continue;
    const left = list.filter((t) => !snowCovers(z, roomId, t, Infinity));
    if (!left.length) z.traces.delete(roomId);
    else if (left.length !== list.length) z.traces.set(roomId, left);
  }
}
// Snow on a ground that is not the mountain: its own lines, which do not name the hill.
function lowSnowed(z: ZoneDO, roomId: string): boolean {
  return z.world!.rooms.get(roomId)?.region !== "mountain" && snowed(z, roomId);
}

// FOG OVER LYING SNOW (2026-12-30): the snow outranks the fog in the picture and the hour's
// line, so the fog that hides who is in front of you is said here.
function fogOnSnow(z: ZoneDO, roomId: string): boolean {
  return snowed(z, roomId) && foggy(z, roomId);
}

// WHAT THE SKY OVER THIS ROOM IS DOING, WITHOUT ASKING WHETHER IT LANDS ON YOU.
// raining() and foggy() gate on OUTDOOR_ROOMS, which is exactly right for the
// question they were written for — you do not get rained on under a roof. It is
// the wrong question for a PICTURE of a roofed place: a gate scene is shot from
// outside looking at the building, and a hollow on the mountain is a photograph
// of a mountainside. The far half of both frames is weather. So the art asks
// this, and the room's own shelter still decides whether you get wet.
//
// Same three answers, same sources, minus the one test: the snow is the
// mountain's own season (snowed, which never had a shelter test to drop), the
// fog keeps its cloud-down branch, and the rain is the rain.
export function weatherNow(z: ZoneDO, roomId: string): "snow" | "fog" | "rain" | "" {
  if (snowed(z, roomId) || (z.world!.rooms.get(roomId)?.region === "mountain" && z.snowUntil > Date.now())) return "snow";
  if (wxPhase(z, "fog", roomId) === "active"
    || (phaseOf(z, "clouddown") === "active" && z.world!.rooms.get(roomId)?.region === "mountain")) return "fog";
  if (wxPhase(z, "rain", roomId) === "active") return "rain";
  return "";
}

// THE ICE (5a): cold freezes the still fishing waters solid.
export function frozen(z: ZoneDO, roomId: string): boolean {
  if (LAKE_FISH.has(roomId)) return lakeIce.iced(z); // the lake is too big for one cold night, and freezes in its own time
  return wxPhase(z, "cold", roomId) === "active" && FISHING_SURFACE.has(roomId);
}

// THE FEN WATER TABLE (5b): the fen's channels flood by rank, reading the
// same sum the sea reads — high water is where the short ways are not.
// Every room that can flood (the fen's channels and the wood's marsh), for a
// hungry otter or eel looking for one up.
let floodable: string[] | undefined;
export function floodRooms(): string[] {
  return (floodable ??= [...Object.keys(FEN_RANKS), ...WOOD_WET]);
}
// ...and every room the standing water bites in: those, and the road's fords.
let tollRooms: string[] | undefined;
export function waterTollRooms(): string[] {
  return (tollRooms ??= [...new Set([...ROAD_FORDS, ...floodRooms(), ...LOW_LEVELS])]);
}
export function fenUp(z: ZoneDO, roomId: string): boolean {
  const rank = FEN_RANKS[roomId];
  return rank !== undefined && seaLevel(z) >= rank;
}

// The wind is up on this room (outdoors only — it pools on the open ground).
export function windy(z: ZoneDO, roomId: string): boolean {
  return wxPhase(z, "wind", roomId) === "active" && OUTDOOR_ROOMS.has(roomId);
}

// The cold's window (telegraph included): the living head for cover — their
// retreat IS the telegraph. The HOLLOW don't feel it; that's the free tell:
// whatever's still walking out there was never alive.
export function coldDrives(z: ZoneDO, creature: { roomId: string; templateId: string }): boolean {
  const p = phaseOf(z, "cold");
  return (p === "telegraph" || p === "active") && !HOLLOW.has(creature.templateId)
    && ((OUTDOOR_ROOMS.has(creature.roomId) && wxCovers(z, "cold", creature.roomId)) || deepRoom(z, creature.roomId));
}

// A torch lit while the cold bites burns half as long (light.cmdLight reads
// this); torches already burning lose half their remainder on the first beat.
// ---- the new ground's queries (the hooks elsewhere read these) ----

// THE RUT is on this room: the wood, and only while it runs.
export function rutting(z: ZoneDO, roomId: string): boolean {
  return phaseOf(z, "rut") === "active" && z.world!.rooms.get(roomId)?.region === "wood";
}

// THE QUIET. Nothing wanders, and everything hears further — both ways.
export function quieted(z: ZoneDO, roomId: string): boolean {
  return phaseOf(z, "quiet") === "active" && z.world!.rooms.get(roomId)?.region === "wood";
}

// THE FEVER is on this ground: the old village and the wood beside it (rome,
// 2026-11-01: with the dens gone out onto open ground, a fever kept to the
// village bit nobody), and only while it runs.
export function fevered(z: ZoneDO, roomId: string): boolean {
  return feverPhase(z, z.bandOf(roomId)) === "active";
}
// WHICH GRAVES SIT OVER THIS GROUND (rome, 2026-11-04): each graves has a fever
// of its own, and each ground is under at most one of them.
export function feverGravesOf(region: string): string | undefined {
  for (const [g, f] of Object.entries(FEVER_GRAVES)) if (f.bands.includes(region)) return g;
  return undefined;
}
// ...and where its fever has got to: idle, coming, on, or lifting.
export function feverPhase(z: ZoneDO, region: string): EventState["phase"] {
  const g = feverGravesOf(region);
  return g ? phaseOf(z, FEVER_GRAVES[g]!.key) : "idle";
}
const feverBandsOf = (graves: string): Set<string> => new Set(FEVER_GRAVES[graves]?.bands ?? FEVER_BANDS);
// A RAIN SETTLING ON A GRAVES' GROUND SOAKS THEM: its next fever comes on soon.
// Bias, never a trigger - a fever already coming or running is untouched.
function feverSooner(z: ZoneDO, band: string, now: number): void {
  const g = feverGravesOf(band);
  const st = g ? z.events.get(FEVER_GRAVES[g]!.key) : undefined;
  if (st && st.phase === "idle") st.until = Math.min(st.until, now + randInt(FEVER_RAIN_SOON_MIN_MS, FEVER_RAIN_SOON_MAX_MS));
}
// Does the fever cut this wanderer's mending where they stand? Not through the
// fever rat's grave-cloth (feverrat.ts).
export function feverBites(z: ZoneDO, s: Session): boolean {
  return fevered(z, s.roomId) && !feverrat.spared(z, s);
}
// ...and HOW THICK THE FEVER IS IN THE AIR where they stand, 0 to 1, for the
// cough (zone-data FEVER_COUGH_PER_MIN): building over FEVER_COUGH_RISE_MS from
// when it settled, and after it lifts thinning over FEVER_COUGH_FADE_MS. A fever
// already on from before this has no onAt and is at full. Nothing through the
// grave-cloth, and nothing behind a gatehouse door, where the keeper's fire and
// walls keep the air off you.
export function feverCoughs(z: ZoneDO, s: Session, now = Date.now()): number {
  if (z.inGatehouse.has(s.pubkey) || feverrat.spared(z, s)) return 0;
  const g = feverGravesOf(z.bandOf(s.roomId));
  const st = g ? z.events.get(FEVER_GRAVES[g]!.key) : undefined;
  if (!st) return 0;
  if (st.phase === "active") return st.onAt ? Math.min(1, Math.max(0, (now - st.onAt) / FEVER_COUGH_RISE_MS)) : 1;
  const since = now - (st.liftedAt ?? 0);
  return st.liftedAt && since < FEVER_COUGH_FADE_MS ? 1 - since / FEVER_COUGH_FADE_MS : 0;
}
// The graves a room's rat belongs to: the room itself, or the graves whose
// rises it is one of (the fortress's three).
export function feverGravesAt(roomId: string | undefined): string {
  if (roomId && FEVER_GRAVES[roomId]) return roomId;
  for (const g of Object.keys(FEVER_GRAVES)) if (roomId && FEVER_RISES(g).includes(roomId)) return g;
  return FEVER_RAT_HOME;
}
// THE FEVER RAT IS KILLED, and the fever off ITS graves lifts with it, then
// and there; the others run on. Given the rat's home or the graves itself.
export function feverLifts(z: ZoneDO, home: string = FEVER_RAT_HOME, now = Date.now()): void {
  const graves = feverGravesAt(home);
  const st = z.events.get(FEVER_GRAVES[graves]?.key ?? "fever");
  if (!st || st.phase !== "active") return;
  st.phase = "aftermath";
  st.until = now + FEVER_AFTERMATH_MS;
  st.data = undefined;
  st.liftedAt = now;   // the cough fades from here (feverCoughs)
  z.roomFeedBands(feverBandsOf(graves), "The wind comes round, cold and clean, all at once, and the ground lets go of the fever as if it had been holding it in its teeth.", "evt");
  chronicle.fever(z, feverRoom(z, graves), true);
}
// The room a fever is on record at: where its rat came up.
function feverRoom(z: ZoneDO, graves: string): string {
  const w = z.events.get(FEVER_GRAVES[graves]?.key ?? "")?.where;
  return w && FEVER_RISES(graves).includes(w) ? w : FEVER_RISES(graves)[0]!;
}

// THE SHADOW is over the mountain: the drake's passage, and only while it runs.
export function shadowing(z: ZoneDO, roomId: string): boolean {
  return phaseOf(z, "shadow") === "active" && z.world!.rooms.get(roomId)?.region === "mountain";
}

// ...and when it lifts. The passage (ai.drakePassage) spaces its legs to fit
// whatever is left of this, so the animal is on the rock again the beat the
// shadow ends. The shadow IS the animal; the two of them finishing at different
// times is the exact lie the passage was built to close.
export function shadowUntil(z: ZoneDO): number {
  const st = z.events.get("shadow");
  return st && st.phase === "active" ? st.until : 0;
}

/**
 * THE ANIMAL OPENS ITS OWN ARC. Called by ai.drakePassage when the summit's
 * animal is hungry enough to fly — the one arc in this file that is not drawn
 * for (see the POOL note where the shadow's ticket used to be).
 *
 * IT STILL TELEGRAPHS. The law at the top of this file is that nothing hits a
 * player the world didn't announce, and being decided by an appetite rather than
 * a die does not buy an exemption: this opens the TELEGRAPH, and the ordinary
 * clock below carries it into active SHADOW_TELEGRAPH_MS later, which is when
 * the drake actually lifts. That gap is the mountain feeling it coming.
 *
 * Returns false if an arc is already mid-run, so a hungry animal cannot stack
 * two passages or restart its own.
 */
export function beginShadow(z: ZoneDO, now: number): boolean {
  let st = z.events.get("shadow");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("shadow", st); }
  if (st.phase !== "idle") return false;
  st.phase = "telegraph";
  st.until = now + SHADOW_TELEGRAPH_MS;
  z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "A shadow crosses the slope ahead — long, and nothing overhead to have cast it. The rock is cold underfoot for one heartbeat.", "evt");
  return true;
}

// Under a roof the cold leaves your flame alone, as the rain does (rainSoaksTorch): the
// gatehouse, your den, a shelter (2026-12-30).
function flameRoofed(z: ZoneDO, s: Session): boolean {
  return z.outOfWorld(s) || !!z.inDen?.has(s.pubkey) || SHELTER_ROOMS.has(s.roomId);
}
export function coldTorchMult(z: ZoneDO, s: Session): number {
  const roomId = s.roomId;
  if (flameRoofed(z, s) || !coldOnYou(z, roomId)) return 1;
  // Wind rides the cold: the already-halved burn becomes a quarter.
  return windy(z, roomId) ? COLD_TORCH_MULT * WIND_CHILL_TORCH_MULT : COLD_TORCH_MULT;
}

// ---- the tide's water table ----
// How deep a room sits in the flood order: rank 0 drowns first, -1 never
// drowns (the approach stays a road). The water stands at tideRank while the
// tide is in; a room is flooded when its rank is at or below the water.
let tideRank = -1;
let tideStepAt = 0;
export function floodRank(roomId: string): number {
  for (let i = 0; i < TIDE_LEVELS.length; i++) {
    if (TIDE_LEVELS[i].includes(roomId)) return i;
  }
  return -1;
}

export function tideFlooded(z: ZoneDO, roomId: string): boolean {
  if (phaseOf(z, "tide") !== "active" || tideRank < 0) return false;
  const r = floodRank(roomId);
  return r >= 0 && r <= tideRank;
}

// The window where everything living climbs (telegraph included — their
// flight up past you IS the warning). Drowners don't climb; it's their hour.
export function tideDrives(z: ZoneDO, creature: { roomId: string; templateId: string }): boolean {
  const p = phaseOf(z, "tide");
  return (p === "telegraph" || p === "active")
    && TIDEWAYS_ROOMS.has(creature.roomId) && !DROWNERS.has(creature.templateId);
}

// Wading into the tide with an open flame: the water takes it. Same shape as
// the rain and the exhale — the lantern survives a wade (shuttered, held high).
// The sea is the same water (2026-08-20): a crossing under flood douses a
// carried torch exactly as the tideways do, and a burning brand with it.
// WATERTIGHT gear (2026-08-20) keeps the flame and the pack both dry.
export function tideSoaksTorch(z: ZoneDO, session: Session): void {
  if (!tideFlooded(z, session.roomId) && !seaUnder(z, session.roomId)) return;
  if (!z.carriesLight(session) || session.litSource === "lantern") return;
  if (z.wearsTrait(session, "watertight")) return;
  session.litUntil = undefined;
  session.litSource = undefined; session.litRow = undefined;
  session.torchWarned = false;
  z.send(session, "The black water climbs past your waist and takes the torch with a slap.", "dmgin");
  z.sendStatus(session);
}

// The flood gets into the pack (2026-08-20): standing in the tide or the sea
// waterlogs carried food one ration at a time — spoiled on the spot, still
// food, half as far. WATERTIGHT gear keeps the pack dry and the rations whole.
// One ration per beat, the first unspoiled one; keeping food (FOOD_KEEPS) is
// sealed against this the way it is against the damp.
export async function wetRations(z: ZoneDO, s: Session): Promise<void> {
  if (z.wearsTrait(s, "watertight")) return;
  const ration = s.items.find((c) => {
    const t = z.world!.itemTemplates.get(c.itemId);
    return !!t?.edible && !FOOD_KEEPS.has(c.itemId) && foodState(c.acquiredAt, c.itemId) !== "spoiled";
  });
  if (!ration) return;
  // COOKED FOOD KEEPS TWICE AS LONG, and the clock has to know it: foodState
  // measures a cooked ration against FOOD_SPOIL_SEC * COOKED_SPOIL_MULT, so
  // pushing every ration back by the PLAIN window left cooked food merely "on
  // the turn" — a tier that costs nothing. The line said waterlogged and the
  // ration was fine, the same unspoiled ration was picked again every beat,
  // and an OLD cooked haunch had its clock wound BACKWARD to the plain window:
  // standing in the sea preserved your dinner. Push to this ration's own
  // spoiling line, and never make anything younger than it already is.
  const now = Math.floor(Date.now() / 1000);
  const mult = COOKED_FOODS.has(ration.itemId) ? COOKED_SPOIL_MULT : 1;
  const target = now - FOOD_SPOIL_SEC * mult - 1;
  const at = Math.min(ration.acquiredAt ?? target, target);
  ration.acquiredAt = at;
  await setItemAcquiredAt(z.env.DB, ration.rowId, at);
  const t = z.world!.itemTemplates.get(ration.itemId)!;
  z.send(s, `The water gets into ${t.name} — waterlogged. It will still fill you, but not as far.`, "dmgin");
}

export async function tickFoodRot(z: ZoneDO): Promise<void> {
  for (const s of z.sessions.values()) {
    const gone = s.items.filter((c) => perishes(z, c.itemId) && foodGone(c.acquiredAt, c.itemId));
    if (!gone.length) continue;
    for (const c of gone) {
      s.items.splice(s.items.indexOf(c), 1);
      await removeItemRow(z.env.DB, c.rowId);
    }
    const names = [...new Set(gone.map((c) => z.world!.itemTemplates.get(c.itemId)?.name ?? c.itemId))];
    z.send(s, `${cap(names.join(", "))} ${gone.length === 1 ? "has" : "have"} rotted to nothing in your pack, and you shake ${gone.length === 1 ? "it" : "them"} out.`, "dmgin");
    z.sendStatus(s);
    z.sendCtx(s);
  }
}

// Which wall is (or is about to be) down — null when no breach runs.
export function breachPairOf(z: ZoneDO): { a: string; aDir: string; b: string; bDir: string } | null {
  const st = z.events.get("breach");
  if (!st || st.phase === "idle" || st.data === undefined) return null;
  return BREACH_PAIRS[Number(st.data)] ?? null;
}

// The event clause for a room description — legibility first: standing in it,
// you always know what the world is doing around you.
// The weather's own standing lines, named so the room can tell them from news.
const RAIN_ON_LINE = " Rain hammers the open ground.";
const FOG_ON_LINE = " Fog stands thick on the open ground. Everything past arm's reach is a rumor.";
const CLOUD_DOWN_LINE = " The cloud lies down over the mountain, and the hill stops being a place you can see.";
// ONE LINE FOR THE WEATHER IN THE AIR (2026-11-10: "The mountain is under snow"
// and then "Dusk, and snow coming down", two lines saying the one thing). While
// the hour line carries the snow, rain or fog (weatherSky), the clause that only
// says the same weather is not printed as well; any other news still is.
export function saysWeather(clause: string, wx: "snow" | "rain" | "fog" | ""): boolean {
  if (wx === "snow") return SNOW_LINES.includes(clause) || LOW_SNOW_LINES.includes(clause);
  if (wx === "rain") return clause === RAIN_ON_LINE;
  if (wx === "fog") return clause === FOG_ON_LINE || clause === CLOUD_DOWN_LINE;
  return false;
}
// THE WEATHER YOU FEEL IN THE DARK (rome, 2026-11-15): with nothing to see, the snow
// and the fog and the hard cold still reach you, as the rain and the wind do.
export function feltInTheDark(z: ZoneDO, roomId: string): string {
  const parts: string[] = [];
  if (snowed(z, roomId)) parts.push(" Snow is coming down out of the black, settling cold on your face and hands.");
  if (foggy(z, roomId)) parts.push(" The fog is in: it is wet on your face, and the black is thicker for it.");
  switch (wxPhase(z, "cold", roomId)) {
    case "telegraph": parts.push(" The air is turning bitter."); break;
    case "active": parts.push(" The cold has settled in hard, and it bites at every part of you the air can reach."); break;
    case "aftermath": parts.push(" The worst of the cold is lifting."); break;
  }
  return parts.join("");
}
// THE WIND, said alone where the dark leaves only what you can hear and feel (zone.ts,
// the pitch-black line: rome, 2026-11-15) and inside skyClause everywhere else.
export function windClause(z: ZoneDO, roomId: string): string {
  switch (wxPhase(z, "wind", roomId)) {
    case "telegraph": return " The wind is getting up, and every loose thing is starting to talk.";
    case "active": return " The wind is up and it never lets off. Nothing you carry is quiet, and no open flame is safe out in it.";
    case "aftermath": return " The wind drops, and the open ground settles back to its own noise.";
  }
  return "";
}
// THE SUN GONE OUT, as this room has it: the black sun, or the weather over it. A roofed
// room takes the weather of the ground it stands on (2026-12-24: it was told of a black
// sun with the rain coming down outside).
export function eclipseLine(z: ZoneDO, roomId: string, clear?: string): string {
  const over = weatherSky(z, roomId) || weatherNow(z, roomId);
  return over ? ECLIPSE_WEATHER[over] : clear ?? pick(z.world!.rooms.get(roomId)?.region === "mountain" ? ECLIPSE_MOUNTAIN_LINES : ECLIPSE_TOTAL_LINES);
}
// UNDER A ROOF THE PICTURE GOES DARK WITH THE SKY, and the words never said so
// (2026-12-24). Not below ground: the caves and the dark rooms have their own dark.
export const FIRELIT: Record<string, string> = { "the-alehouse": "the fire and a torch", "the-bakehouse": "the oven and a torch", "the-lamplighters-house": "one torch", "the-shared-house": "the torchlight",
  ...Object.fromEntries(["the-smithless-forge", "the-bonesetters", "unthank-reeves-house", "the-wrights-shop", "the-bar-loft", "the-smiths-house"].map((id) => [id, "the torchlight"])) }; // burning in their night pictures
// Roofs open enough to stand in the day's light at dawn; every other roof is dark until day (public.ts SHELTERED).
const OPEN_ROOFS = new Set(["the-drowned-mill", "the-mine-mouth", "the-culver-house", "the-tally-hut"]);
// ...and a grey day is too dark for a shut roof, whose picture is its night one then (public.ts WEATHER_FROM_INSIDE).
const GREY_OUTSIDE: Record<string, string> = { rain: "The rain has taken the light outside", fog: "The fog has shut the day out", snow: "The snow has taken the light outside", "after-rain": "The sky is low and grey outside" };
export function roofDark(z: ZoneDO, s: Session, inDen: boolean): string {
  const roomId = s.roomId, region = z.world!.rooms.get(roomId)?.region ?? "";
  if (!inDen && (OUTDOOR_ROOMS.has(roomId) || !OUTDOOR_REGIONS.has(region) || region === "wood" || DARK_ROOMS.has(roomId))) return "";
  // DAWN AND DUSK ARE DARK UNDER A ROOF TOO, just where the picture is (2026-12-25): a den and
  // an open roof have the light by dawn, and falling weather at dusk leaves them their grey picture.
  const night = skyDark(), dawn = !night && isDawn(), open = inDen || OPEN_ROOFS.has(roomId);
  const sky = night ? "" : z.skyFor(roomId), grey = night || dawn || isDusk() ? "" : GREY_OUTSIDE[sky];
  if (grey === undefined) return "";
  if (!night && open) {
    if (dawn || grey || sky === "snow" || (inDen && (sky === "rain" || sky === "fog"))) return "";
  }
  const out = eclipsePhase() === "active" ? "The sun has gone out" : night ? "It is night outside" : grey || (dawn ? "The day is only just coming up outside" : "The day is going outside");
  const fire = inDen ? undefined : FIRELIT[roomId], dark = night ? "it is dark in here too" : grey ? "it is dark in here" : dawn ? "it is still dark in here" : "it is already dark in here";
  const lit = z.pictureLit(s) > 0; // the picture's own answer, and no other
  return lit ? `${out}, and past the light ${dark}.` : fire ? `${out}, and there is only ${fire} to see by in here.` : `${out}, and ${dark}.`;
}
export function skyClause(z: ZoneDO, roomId: string, asDay = false): string {
  if (roomId === boilRoom(z)) return " The floor is a river of rats, pouring through.";
  const water = waterHere(z, roomId); // the one water check (12.1)
  if (water.ford) {
    return " The rain has the ford up — brown water running over the gravel and pushing at your legs. Wade it and pay, or go round by the bridge.";
  }
  const bp = breachPairOf(z);
  if (bp && (roomId === bp.a || roomId === bp.b)) {
    switch (phaseOf(z, "breach")) {
      case "telegraph": return " The wall here is groaning — a long grinding complaint, dust sifting from the joints.";
      case "active": return " A ragged breach stands open in the wall, dust still hanging in it.";
      case "aftermath": return " Fresh rubble chokes a raw scar in the wall, where for a while there was a way through.";
      default: break;
    }
  }
  // THE FORTRESS'S FEVER (2026-11-04), in and out, ahead of the keep's own: the
  // warning only. Once it has settled the cough tells you (cough.ts).
  const fortBand = z.bandOf(roomId);
  if (fortBand === "upper" || fortBand === "gate" || fortBand === "out") {
    switch (feverPhase(z, fortBand)) {
      case "telegraph": return " A warm breath has got into the stone from somewhere below, off the old burials, and it smells faintly of the pit.";
      default: break;
    }
  }
  if (keepRoom(z, roomId)) {
    const gst = z.events.get("gloam");
    if (gst && gst.data === roomId) {
      if (gst.phase === "active") return " The dark owns this room — a black no window argues with, and it moves like it means to stay.";
      if (gst.phase === "telegraph") return " The light here has gone thin and brown, like water with something in it.";
    }
    switch (phaseOf(z, "bell")) {
      case "telegraph": return " The echo of a bell-note hangs in the halls.";
      case "active": return " The bell is ringing, iron on iron; the keep is awake.";
      case "aftermath": return " The bell has stopped. The halls are listening.";
      default: return "";
    }
  }
  if (WARRENS_ROOMS.has(roomId)) {
    switch (phaseOf(z, "wake")) {
      case "telegraph": return " The hollow things have gone still, listening to something under the floor.";
      case "active": return " The dead are not staying down tonight.";
      default: return "";
    }
  }
  if (z.world!.entryRooms.has(roomId) && phaseOf(z, "want") === "active") {
    const t = z.world!.itemTemplates.get(z.events.get("want")?.data ?? "");
    if (t) return ` Chalked on the keeper's hatch: wanted tonight — ${t.name}, double in trade.` + (eclipsePhase() === "active" ? " " + eclipseLine(z, roomId) : "");
  }
  // THE SEA. Three tiers of information, and which one you get is a fact about
  // where you are standing rather than a difficulty setting:
  //   IN THE WATER      — you are in it, and the room says so first.
  //   AT AN INSTRUMENT  — the tide marks, the marked post, the half-tide post,
  //                       the two Partings. These give the EXACT reading, which
  //                       is the entire reason the institution put them there.
  //   ANYWHERE ELSE     — you can see the water and no more than that.
  if (SEA_ROOMS.has(roomId) || SEA_INSTRUMENTS.has(roomId)) {
    if (seaUnder(z, roomId)) {
      return " The sea is over this. The road is somewhere under your feet and you are taking it on trust.";
    }
    if (SEA_INSTRUMENTS.has(roomId)) {
      const covered = seaWillCover(z, roomId) ? " Before this tide turns, the water will be over where you are standing." : "";
      return ` The mark reads ${seaReading(z)}${covered}`;
    }
    if (seaWillCover(z, roomId)) return " Dry, for now. The weed on the stones here is not old weed.";
  }
  if (TIDEWAYS_ROOMS.has(roomId)) {
    switch (phaseOf(z, "tide")) {
      case "telegraph": return " The drips have quickened to a patter, and the water below sounds hungry.";
      case "active": return tideFlooded(z, roomId)
        ? " Black water owns this room — waist-high, cold, and moving."
        : " The tide is in: somewhere below you, rooms are drowned.";
      case "aftermath": return " Silt lies in ropes across the stone, still draining away.";
      default: break; // no tide: the wing reads like any deep room
    }
  }
  if (deepRoom(z, roomId)) {
    switch (phaseOf(z, "exhale")) {
      case "telegraph": return " The drips have stopped. Every flame leans, pulled toward the dark below.";
      case "active": return " The deep is breathing out — a cold current no open flame survives.";
      case "aftermath": return " The air has settled; somewhere, the drips are coming back.";
    }
    switch (phaseOf(z, "song")) {
      case "telegraph": return " A single held note hums up through the stone.";
      case "active": return " The bone-song fills the dark. Every hollow thing stands entranced, swaying.";
      case "aftermath": return " The song has died. The bones are remembering themselves.";
    }
    switch (phaseOf(z, "cold")) {
      case "telegraph": return " The damp is sharpening into real cold.";
      case "active": return " The cold down here has teeth. Only the dead would linger.";
      case "aftermath": return " The bitter edge is going out of the air.";
      default: return "";
    }
  }
  // THE WOOD AND THE DEN GROUND. Both bands are outdoor, so without this they
  // fall clean through the sky chain below and come out with nothing — which
  // left five arcs (the rut, the walk, the quiet, the pack, the fever) legible
  // only to whoever was standing there when the line went out. Their ambient
  // pools cover the ACTIVE phase and land at the pool's own leisure; nothing at
  // all covered the telegraph. The den ground makes that worst: the roll rarely
  // fires with anybody standing in it, so the warning usually lands on nobody.
  //
  // NO PRECEDENCE PROBLEM WITH THE SKY, which is why these sit above it rather
  // than below: an ANY arc locks every band and every band locks ANY (see
  // bandsBusy), so the rain and the rut can never both be running, and two arcs
  // of one band never overlap either. Every switch here therefore BREAKS when
  // idle rather than returning — a wood with no wood arc on it still has to be
  // told it is raining, and closing early here would silently take the weather
  // off two hundred and thirty rooms.
  //
  // Aftermath is deliberately absent from all five. Unlike the rain's mud, none
  // of them leave anything the world reads: their hooks at the top of this file
  // key on "active" alone and aftermath is only the cooldown before the arc can
  // roll again, so a clause there would describe a state that is not.
  const region = z.world!.rooms.get(roomId)?.region;
  // THE ROOF COMES FIRST, and the two rare skies immediately after it — the same
  // order skyLook has always used, and for the same two reasons.
  //
  // The roof, because a sky clause has no business under one. This check used to
  // sit BELOW the three band blocks, so the Shieling and the Stell were told the
  // cloud was down and the snow lay while their wanderer sat indoors at the fire.
  //
  // The rare skies, because they were unreachable behind those same blocks: the
  // mountain returns on shadow, cloud-down, scree OR lying snow, so on the one
  // band with its own eclipse lines written for it, an eclipse could almost
  // never be the thing the sky said. The sun failing and the moon bleeding
  // outrank any weather under them, which is what the note below always claimed
  // and what this order finally makes true.
  const north = northEvents.clause(z, roomId, region); // Godleave hears its own through its roofs
  if (!OUTDOOR_ROOMS.has(roomId)) return north || caveColdLine(z, roomId);
  const ecl = eclipsePhase();
  if (ecl !== "idle") {
    // A leading space, like every other clause here: these are appended to the
    // room, not returned on their own (skyLook is the one that returns bare).
    if (ecl === "telegraph") return " " + pick(ECLIPSE_TELL_LINES);
    if (ecl === "active") return " " + eclipseLine(z, roomId);
    return " " + pick(ECLIPSE_AFTER_LINES);
  }
  // the moon only when it can be seen, as the ambient and the picture (B14)
  if (!asDay && isBloodMoon() && !weatherNow(z, roomId)) return " " + redMoonLine(z, roomId);
  if (north) return north;
  if (region === "wood") {
    switch (phaseOf(z, "rut")) {
      case "telegraph": return " Somewhere off through the trees a stag is roaring, and being answered.";
      case "active": return " The wood is full of deer, and the stags are giving no ground.";
      default: break;
    }
    switch (phaseOf(z, "walk")) {
      case "telegraph": return " Birds are up off every ride at once, and something big is moving out from the middle of the wood.";
      case "active": return " Whatever the maze keeps in the middle of it is not in the middle of it. It is walking.";
      default: break;
    }
    switch (phaseOf(z, "quiet")) {
      case "telegraph": return " The birds have stopped — all of them, together — and the silence has an edge on it.";
      case "active": return " Nothing moves in the whole wood. Your own gear sounds louder than you would like.";
      default: break;
    }
    switch (phaseOf(z, "mast")) {
      case "telegraph": return " A pattering starts high in the wood, like small rain that never reaches the ground — the mast is coming in.";
      case "active": return " The wood's floor is full — beechnuts everywhere, and everything that eats them knows.";
      case "aftermath": return " The mast is picked over now — the floor goes back to being the floor.";
      default: break;
    }
    // The fever reaches the wood too (FEVER_BANDS): the warning only, as elsewhere.
    switch (feverPhase(z, "wood")) {
      case "telegraph": return " The wind through the trees is coming off the old village's graves, warm and wrong.";
      default: break;
    }
  }
  if (region === "den") {
    switch (phaseOf(z, "pack")) {
      case "telegraph": return " Dogs out on the Waste, a long way off and getting closer, and a lot of them.";
      case "active": return " There are dogs in among the houses, working the ground in a body.";
      default: break;
    }
    // The one of the five with teeth in it: rest, food and dressings are all cut
    // to FEVER_MEND_MULT on this ground. Once it has settled the room text says
    // nothing (rome, 2026-11-06): the cough is what tells you (cough.ts).
    switch (feverPhase(z, "den")) {
      case "telegraph": return " The wind is off the graves, warm and wrong, and this ground smells faintly of the pit.";
      default: break;
    }
  }
  // ...AND THE HAMLETS' GROUND, when the fever is off their graves (2026-11-04).
  if (region === "crossing" || region === "mountain") {
    switch (feverPhase(z, region)) {
      case "telegraph": return " The wind is off the old hamlet's graves, warm and wrong, and this ground smells faintly of the pit.";
      default: break;
    }
  }
  if (region === "mountain") {
    switch (phaseOf(z, "shadow")) {
      case "telegraph": return " A shadow crosses the slope ahead — long, and nothing overhead to have cast it.";
      case "active": return " Something very large is moving the air above the mountain. The living have gone to ground; the rock has not.";
      case "aftermath": return " Whatever it was has passed. The birds are slow to come back up.";
      default: break;
    }
    switch (phaseOf(z, "clouddown")) {
      case "telegraph": return " The cloud begins to come down the hill — the line of it walking the slope toward you, slow and grey.";
      case "active": return CLOUD_DOWN_LINE;
      case "aftermath": return " The cloud lifts back up the hill, and the mountain comes back room by room.";
      default: break;
    }
    switch (phaseOf(z, "scree")) {
      case "telegraph": return " Loose stone runs somewhere up the slope, and takes a while to stop.";
      case "active": return " The scree is coming down — fans of it, gullies of it — and the whole hill is on the move.";
      case "aftermath": return " The slope has settled, and fresh fans of stone lie where the old ground was.";
      default: break;
    }
    // The season, under the weather: the snow lies even when nothing is moving.
    if (fogOnSnow(z, roomId)) return FOG_ON_SNOW_LINE;
    if (z.snowUntil > Date.now()) return pick(SNOW_LINES);
  }
  // (The roof and the two rare skies are answered at the top of this function.)
  // The crossing's two gifts: the eels run the channels on the new-moon night,
  // and wind plus water brings the wrack in on the strand.
  // The run is visible all night; the making water is when it is worth being
  // here, so the room SAYS which of the two you are standing in rather than
  // hiding the difference in a multiplier.
  const crabs = crabsOn(z, roomId);
  if (crabs !== "idle") return " " + CRAB_LINES[crabs];
  if (region === "crossing" && eelRunOn(z, roomId)) {
    return eelRunFlooding(z, roomId)
      ? " The water is full of eels — silver, moving, all of them going the same way — and the flood is under them and pushing. This is the hour of it."
      : " The water is full of eels — silver, moving, all of them going the same way. The channels are alive with them.";
  }
  if (wrackIn(z, roomId)) return " The wrack is fresh on the strand — wind and water have brought it in, and the crabs are feeding on it.";
  if (frozen(z, roomId)) return LAKE_FISH.has(roomId) ? lakeIce.ICE_LINE : pick(ICE_LINES);
  if (water.fen) return FEN_UP_LINE;
  if (bridge.levelsUp(z, roomId)) return bridge.levelsLine(roomId);
  if (water.marsh) return WOOD_MARSH_UP_LINE;
  // The snow lies here as it lies on the mountain, ahead of the weather over it.
  if (fogOnSnow(z, roomId)) return FOG_ON_SNOW_LINE;
  if (lowSnowed(z, roomId)) return pick(LOW_SNOW_LINES);
  const nearRain = rainNearby(z, roomId);
  if (nearRain) return ` The sky is low and grey toward ${groundName(nearRain)}, and it is raining there.`;
  switch (wxPhase(z, "rain", roomId)) {
    case "telegraph": return " The light has gone iron-grey, and the air smells of coming rain.";
    case "active": return RAIN_ON_LINE;
    case "aftermath": return " The ground is churned to mud, still dripping.";
  }
  switch (wxPhase(z, "fog", roomId)) {
    case "telegraph": return " A milky haze is creeping up from the low ground.";
    case "active": return FOG_ON_LINE;
    case "aftermath": return " The fog is thinning to rags.";
  }
  if (wxPhase(z, "snow", roomId) === "telegraph") return " The sky has gone heavy and yellow-grey, and the air smells of snow.";
  switch (wxPhase(z, "cold", roomId)) {
    case "telegraph": return " The air is going glass-clear and bitter.";
    case "active": return " The cold has settled in hard. Nothing living wants to be out in it.";
    case "aftermath": return " The worst of the cold is lifting.";
  }
  const wind = windClause(z, roomId);
  if (wind) return wind;
  if (LIGHTS_ROOMS.has(roomId)) {
    switch (phaseOf(z, "lights")) {
      case "telegraph": return " The dark out over the water has gone attentive.";
      case "active": return " Pale lights stand out over the water, where nothing should be walking.";
      default: break;
    }
  }
  switch (phaseOf(z, "crows")) {
    case "telegraph": return " Crows are settling on every high thing, in numbers.";
    case "active": return " Crows crowd the sky here, watching everything that moves.";
    default: return "";
  }
}

// What the SKY answers to, for `look sky` / `look cloud` / `look weather`.
// skyClause above is a fragment the room appends to its own description; this is
// the same truth as a complete sentence, and null when the sky is doing nothing
// specific — the caller falls through to the region's own static sky rather than
// say "nothing here". Indoor rooms have no sky, so they get null exactly as
// skyClause gives them "".
// WHAT IS BETWEEN A WANDERER AND THE SKY, or null for a sky you can actually
// read. Ordered most-specific first: the cloud you are standing inside beats the
// snow falling through it beats the fog beats the rain. Only the states that
// genuinely blind you — a rain TELEGRAPH is a smell in the air and an iron
// colour, not a roof, and the cold and the wind do not hide anything at all.
// The night's three readings off the day's five: just gone, deep, coming back.
function nightBand(band: 0 | 1 | 2 | 3 | 4): 0 | 1 | 2 {
  return band === 0 ? 0 : band === 4 ? 2 : 1;
}

function skyVeil(z: ZoneDO, roomId: string): string | null {
  const mountain = z.world!.rooms.get(roomId)?.region === "mountain";
  if (mountain && phaseOf(z, "clouddown") === "active") return SKY_VEILED.cloud!;
  if (snowed(z, roomId)) return SKY_VEILED.snow!;
  const fog = wxPhase(z, "fog", roomId);
  if (fog === "active") return SKY_VEILED.fog!;
  // Thinning to rags: you get that something is up there and not which thing.
  if (fog === "aftermath") return SKY_VEILED.rags!;
  if (wxPhase(z, "rain", roomId) === "active") return SKY_VEILED.rain!;
  // The grey the rain left, and the grey over the rain next door: the picture
  // shows a shut sky, so the words do too.
  if (wxPhase(z, "rain", roomId) === "aftermath" || rainNearby(z, roomId)) return SKY_VEILED.grey!;
  // ...AND THE ORDINARY CLOUD, with no arc behind it (rome, 2026-08-31). Most
  // nights the lid is simply shut, because that is what the lid does. lidOpen is
  // a function of the clock and not a die, so asking again gets the same answer
  // and the sky cannot be farmed for one.
  //
  // A ROOM THE MOON IS ACTUALLY LIGHTING IS EXEMPT, and it has to be: moonlit()
  // says there is light enough out here to do without a torch, and a sky that
  // told you it was shut while you stood reading by it would be the simulation
  // arguing with itself. If the ground is lit by the moon, you can see the moon.
  const moonOnTheGround = OUTDOOR_ROOMS.has(roomId) && isNight() && isFullMoon() && !z.isDark(roomId);
  if (!moonOnTheGround && !lidOpen()) return SKY_VEILED.lid!;
  return null;
}

export function skyLook(z: ZoneDO, roomId: string, arg?: string): string | null {
  // THE ROOF COMES FIRST, and OUTDOOR_ROOMS is the right test even for the
  // band-wide arcs: a band's rooms are folded into it at world load minus its
  // genuine interiors (zone.ts, the OUTDOOR_REGIONS fold), so this one line
  // covers a mine gallery, a mill and a sea cave alike. The mountain used to
  // have twenty-one rooms caught by this and should never have had one — an
  // overhang is not a roof — and they are out of INDOOR_ROOMS now, so the whole
  // band answers about its own sky.
  if (!OUTDOOR_ROOMS.has(roomId)) return null;
  // THE TWO RARE SKIES answer first. `look sun` during totality gets the eaten
  // sun itself — the one day this world lets you see what the lid has been
  // hiding; every other probe gets the phase the sky is in.
  const ecl = eclipsePhase();
  if (ecl !== "idle") {
    // rain, snow or fog over it: none of them can be seen (2026-12-24)
    const over = ecl === "active" ? weatherSky(z, roomId) : "";
    if (over) return /\b(sun|moon|moonlight|stars?)\b/i.test(arg ?? "") ? ECLIPSE_HIDDEN : ECLIPSE_WEATHER[over];
    if (ecl === "active" && /sun/.test(arg ?? "")) return pick(ECLIPSE_SUN_LINES);
    // each word its own answer in totality (rome, 2026-11-05); either side of it
    // the stars and the moon are the day's, and the sky and clouds the dimming
    if (/\bstars?\b/i.test(arg ?? "")) return ecl === "active" ? ECLIPSE_STARS : STARS_DAY;
    if (/moon/i.test(arg ?? "")) return ecl === "active" ? ECLIPSE_MOON : MOON_DAY;
    if (ecl === "active" && /^(the )?clouds?$/i.test((arg ?? "").trim())) return ECLIPSE_CLOUDS;
    if (ecl === "telegraph") return pick(ECLIPSE_TELL_LINES);
    if (ecl === "active") return z.world!.rooms.get(roomId)?.region === "mountain" ? pick(ECLIPSE_MOUNTAIN_LINES) : pick(ECLIPSE_TOTAL_LINES);
    return pick(ECLIPSE_AFTER_LINES);
  }
  // THE RED NIGHT answers what you looked at (rome, 2026-11-05: sky, clouds,
  // stars and moon all gave the same moon line). The moon is the moon's line;
  // the rest say what the picture shows under it. The sun falls through to its own.
  if (isNight() && isBloodMoon() && !weatherNow(z, roomId)) {
    const w = (arg ?? "").trim().toLowerCase().replace(/^the /, "");
    if (/^(stars?)$/.test(w)) return BLOOD_MOON_STARS;
    if (/^(clouds?)$/.test(w)) return BLOOD_MOON_CLOUDS;
    if (/^(sky|weather|lid|overcast)?$/.test(w)) return BLOOD_MOON_SKY;
    if (!/^sun$/.test(w)) return redMoonLine(z, roomId);
  }
  // ASKING AFTER A BODY GETS THE BODY, ahead of the weather — every other probe
  // below is the sky doing something to YOU (rain, cloud, cold) while these are
  // questions about the hour and the month, which the weather does not stop.
  //
  // BUT IT DOES STOP YOU SEEING THEM (rome, 2026-08-31). "Rain does not stop the
  // month" was the old defence of this jump, and it is true about the calendar
  // and false about the act: looking up is an observation, and you cannot read a
  // phase through fog. So the veil is checked first and it names what is in the
  // way rather than what is behind it. The month runs on; you do not get to read
  // it tonight. (The eclipse and the red nights answer above this — set pieces
  // that darken the world on their own terms outrank a shower.)
  const body = /\b(sun|moon|moonlight|stars?)\b/i.test(arg ?? "");
  if (body) {
    const veil = skyVeil(z, roomId);
    if (veil) return veil;
  }
  if (/moon/i.test(arg ?? "")) {
    if (!isNight()) return MOON_DAY;
    const phase = isFullMoon() ? 0 : moonPhase(); // the blood moon's second night is still full
    // The phase is WHAT it is; the arc is where it has got to. No arc on the
    // dark of the month — a moon that is not there is not climbing anywhere.
    return (fullMoonSky(phase) ?? MOON_SKY[6]!) + (phase === 6 ? "" : MOON_ARC[skyBand()] ?? "");  // 6 is the dark of the month
  }
  // AND THE SUN AND THE STARS, for the same reason and the same way. Both are
  // questions about the hour rather than about the weather, so they outrank it —
  // and both were falling through every arc to a COMMON_FEATURES line that
  // denied the moon this function had just answered for.
  //
  // THE SUN, AND WHERE IT HAS GOT TO. The hill reads a real one; the low
  // country reads the lid for it — same five bands, two different truths. The
  // mountain's own written line about its sun is band 2 of its own table now,
  // rather than a REGION_FEATURES entry that could never move.
  const highGround = z.world!.rooms.get(roomId)?.region === "mountain";
  if (/\bsun\b/i.test(arg ?? "")) {
    const band = skyBand();
    if (highGround) return isNight() ? SUN_HILL_NIGHT[nightBand(band)]! : SUN_HILL[band]!;
    if (!isNight() && skyClear()) return SUN_CLEAR[band]!; // the lid is off: a real sun, for once
    return isNight() ? SUN_LOW_NIGHT[nightBand(band)]! : SUN_LOW[band]!;
  }
  if (/\bstars?\b/i.test(arg ?? "")) return isNight() ? (highGround ? STARS_HILL : skyClear() ? STARS_CLEAR : STARS_NIGHT) : STARS_DAY;
  // WHAT IS ON THE GROUND IS NOT THE SKY (rome, 2026-11-05: look clouds in the wood
  // answered with beechnuts). The scree, the mast, the crabs, the eels, the wrack,
  // the ice and the fen answer `look weather` only; the sky and the clouds go on
  // to what is actually overhead.
  const groundAsk = /^(the )?weather$/i.test((arg ?? "").trim());
  // The mountain's two weather arcs, then its presence.
  if (z.world!.rooms.get(roomId)?.region === "mountain") {
    switch (phaseOf(z, "clouddown")) {
      case "telegraph": return "The cloud begins to come down the hill — the line of it walking the slope toward you, slow and grey.";
      case "active": return "The cloud lies down over the mountain, and the hill stops being a place you can see.";
      case "aftermath": return "The cloud lifts back up the hill, and the mountain comes back room by room.";
      default: break;
    }
    if (groundAsk) switch (phaseOf(z, "scree")) {
      case "telegraph": return "Loose stone runs somewhere up the slope, and takes a while to stop.";
      case "active": return "The scree is coming down — fans of it, gullies of it — and the whole hill is on the move.";
      case "aftermath": return "The slope has settled, and fresh fans of stone lie where the old ground was.";
      default: break;
    }
    // TRIMMED, and so are the ice and the fen below. These three tables are
    // written the way skyClause wants them — with the leading space that lets a
    // clause be appended to a room — while every line skyLook returns stands on
    // its own as the answer to a question. Same strings, two shapes; the probe
    // takes the space off rather than the tables being duplicated.
    if (fogOnSnow(z, roomId)) return FOG_ON_SNOW_LINE.trimStart();
    if (z.snowUntil > Date.now()) return pick(SNOW_LINES).trimStart();
  }
  // The mountain's one arc is a presence in the air, not on the ground — it is
  // the thing the sky does up there.
  if (z.world!.rooms.get(roomId)?.region === "mountain") {
    switch (phaseOf(z, "shadow")) {
      case "telegraph": return "A shadow crosses the slope ahead — long, and nothing overhead to have cast it.";
      case "active": return "Something very large is moving the air above the mountain, and the sky has gone still and small under it. The living have gone to ground; the rock has not.";
      case "aftermath": return "Whatever it was has passed. The sky is its own colour again, and the birds are slow to come back up.";
      default: break;
    }
  }
  // The wood's mast year and the crossing's two gifts.
  if (z.world!.rooms.get(roomId)?.region === "wood") {
    if (groundAsk) switch (phaseOf(z, "mast")) {
      case "telegraph": return "A pattering starts high in the wood, like small rain that never reaches the ground — the mast is coming in.";
      case "active": return "The wood's floor is full — beechnuts everywhere, and everything that eats them knows.";
      case "aftermath": return "The mast is picked over now — the floor goes back to being the floor.";
      default: break;
    }
  }
  const crabs = crabsOn(z, roomId);
  if (groundAsk && crabs !== "idle") return CRAB_LINES[crabs];
  if (groundAsk && z.world!.rooms.get(roomId)?.region === "crossing" && eelRunOn(z, roomId)) {
    return eelRunFlooding(z, roomId)
      ? "The water is full of eels — silver, moving, all of them going the same way — and the flood is under them and pushing. This is the hour of it."
      : "The water is full of eels — silver, moving, all of them going the same way. The channels are alive with them.";
  }
  if (groundAsk && wrackIn(z, roomId)) return "The wrack is fresh on the strand — wind and water have brought it in, and the crabs are feeding on it.";
  if (groundAsk && frozen(z, roomId)) return (LAKE_FISH.has(roomId) ? lakeIce.ICE_LINE : pick(ICE_LINES)).trimStart();
  const water = groundAsk ? waterHere(z, roomId) : undefined; // the one water check (12.1)
  if (water?.fen) return FEN_UP_LINE.trimStart();
  if (water?.marsh && bridge.levelsUp(z, roomId)) return bridge.levelsLine(roomId).trimStart();
  if (water?.marsh) return WOOD_MARSH_UP_LINE.trimStart();
  if (fogOnSnow(z, roomId)) return FOG_ON_SNOW_LINE.trimStart();
  if (lowSnowed(z, roomId)) return pick(LOW_SNOW_LINES).trimStart(); // as the mountain's snow is said in its own block
  const nearRain = rainNearby(z, roomId);
  if (nearRain) return `Low grey cloud stands over ${groundName(nearRain)}, and the rain is coming down under it. Here the sky is only grey, and holding.`;
  switch (wxPhase(z, "rain", roomId)) {
    case "telegraph": return "The sky has gone iron-grey, and the air smells of coming rain.";
    case "active": return "Rain hammers down out of a sky the colour of iron, and the open ground is already giving way under it.";
    case "aftermath": return rainbowOver(z, roomId) && !isNight()
      ? "The rain has passed, and a rainbow stands across the cleared sky, its feet down in the wet ground."
      : afterRainCleared(z, roomId)
        ? "The rain has passed and the sky has cleared behind it, but the ground under it is churned to mud."
        : "The rain has stopped, but the sky is still low and grey, and the ground under it is churned to mud.";
  }
  switch (wxPhase(z, "fog", roomId)) {
    case "telegraph": return "A milky haze is creeping up from the low ground, and the sky is going soft at its edges.";
    case "active": return "Fog stands thick over the open ground, and the sky is gone behind it — everything past arm's reach is a rumour.";
    case "aftermath": return "The fog is thinning to rags, and the grey sky is coming back through it.";
  }
  switch (wxPhase(z, "cold", roomId)) {
    case "telegraph": return "The sky has gone glass-clear and bitter, and the cold is not even fully here yet.";
    case "active": return "The cold has settled in hard under a pale, flat sky, and nothing living wants to be out under it.";
    case "aftermath": return "The worst of the cold is lifting, and the sky no longer looks like it is waiting to bite.";
  }
  switch (wxPhase(z, "wind", roomId)) {
    case "telegraph": return "The wind is getting up, and the clouds are beginning to hurry across the sky.";
    case "active": return "The wind is up and it never lets off. The sky streams with it, grey and hurrying, and nothing you carry is quiet.";
    case "aftermath": return "The wind drops, and the clouds go back to drifting slowly over.";
  }
  if (LIGHTS_ROOMS.has(roomId)) {
    switch (phaseOf(z, "lights")) {
      case "telegraph": return "The dark out over the water has gone attentive.";
      case "active": return "Pale lights stand out over the water against the dark sky, where nothing should be walking.";
      default: break;
    }
  }
  switch (phaseOf(z, "crows")) {
    case "telegraph": return "Crows are settling on every high thing, in numbers, and the sky is filling with them.";
    case "active": return "Crows crowd the sky here, watching everything that moves.";
    default: break;
  }
  // AND WHEN THE SKY IS DOING NOTHING ELSE, at night, it is still doing the
  // moon. Last, so no arc ever loses its line to it — a wanderer asking after
  // the sky in the rain gets the rain, which is the sky's most urgent news. On
  // a quiet night the news is the month, and that is worth having.
  // ...with the night's own sky in front of it (rome, 2026-11-05), so the words
  // describe the clouds and the stars the picture is showing.
  // A COVERED SPELL is the after-rain sky in the picture, and says so here: no
  // sun, no moon, no stars (zone-util skyCovered), at whatever hour it is.
  if (skyCovered() && /^(the )?(sky|cloud|clouds|weather|lid|overcast)?$/i.test((arg ?? "").trim()))
    return SKY_COVERED[isNight() ? 3 : isDawn() ? 0 : isDusk() ? 2 : 1]!;
  if (isNight()) return `${SKY_NIGHT} ${fullMoonSky(isFullMoon() ? 0 : moonPhase()) ?? MOON_SKY[6]}` + (skyCovered() ? "" : " " + nightExtras());
  // THE CLEAR DAY says so: the picture has no cloud in it today, so neither do the words.
  if (skyClear()) return SKY_CLEAR + (cometNight() ? " " + NIGHT_COMET : "");
  // AND ANY OTHER HOUR SAYS WHICH HOUR IT IS (rome, 2026-11-05: at dusk this fell
  // through to a line about an ordinary grey day while the picture burned orange).
  // An open sky only - a sky asked by name (sun, moon, stars) was answered above.
  if (/^(the )?(sky|cloud|clouds|weather|lid|overcast)?$/i.test((arg ?? "").trim())) return SKY_HOURS[skyBand()]! + (cometNight() ? " " + NIGHT_COMET : "");
  return null;
}

// THE NIGHT'S EXTRAS, said as the page draws them (public.ts SKY_FX): the stars
// turning and falling on every night they show, the northern lights and the
// comet on their own nights (zone-util auroraNight, cometNight).
export function nightExtras(now = Date.now(), stars = true): string {
  const day = Math.floor(now / DAY_CYCLE_MS);
  return [stars ? NIGHT_STARS_TURN : "", auroraNight(day) ? NIGHT_AURORA : "", cometNight(day) ? NIGHT_COMET : ""].filter(Boolean).join(" ");
}
// THE PART OF THE DAY, said under a room's words as the night line is at night
// (rome, 2026-11-08). The same grey the picture uses (zone artSkyFor): covered,
// the after-rain cloud not yet cleared, rain next door, or weather overhead.
// Nothing at night (the night line has it) or in the eclipse (its own sky).
export function dayLine(z: ZoneDO, roomId: string, now = Date.now()): string {
  if (isNight(now) || eclipsePhase(now) === "active") return "";
  const grey = skyCovered(now) || raining(z, roomId) || foggy(z, roomId) || snowed(z, roomId)
    || (wxPhase(z, "rain", roomId) === "aftermath" && !afterRainCleared(z, roomId)) || !!rainNearby(z, roomId);
  // Weather in the air: the line says it, as the picture draws it.
  const wx = weatherSky(z, roomId);
  const part = Math.min(2, Math.max(0, skyBand(now) - 1));
  if (wx) return WEATHER_DAY[wx][isDawn(now) ? 0 : isDusk(now) ? 4 : part + 1]!;
  if (isDawn(now)) return grey ? DAY_SKY.dawnGrey : DAY_SKY.dawn;
  if (isDusk(now)) return grey ? DAY_SKY.duskGrey : DAY_SKY.dusk;
  return (grey ? DAY_SKY.grey : skyClear(now) ? DAY_SKY.clear : DAY_SKY.open)[part]!;
}

// IS THE SUN OUT over this room: day, no eclipse, no cover, nothing in the air.
export function sunOut(z: ZoneDO, roomId: string, now = Date.now()): boolean {
  return OUTDOOR_ROOMS.has(roomId) && !isNight(now) && eclipsePhase(now) !== "active" && !skyCovered(now) && !weatherNow(z, roomId);
}

// WHAT THE PICTURE HAS IN THE AIR over an open room, in its own order (zone
// artSkyFor): snow, then fog, then rain. The hour line and the night line say it.
export function weatherSky(z: ZoneDO, roomId: string): "snow" | "fog" | "rain" | "" {
  return snowed(z, roomId) ? "snow" : foggy(z, roomId) ? "fog" : raining(z, roomId) ? "rain" : "";
}

// Ambience while the sky is doing something (zone's ambientLine reads this
// first for outdoor rooms; null falls through to the normal pools).
// The crab migration in the room text and the sky probe (crabsOn says where).
const CRAB_LINES: Record<string, string> = {
  telegraph: "Out on the strand the weed is clicking, in more places than you can count, and it does not stop.",
  active: "The ground is moving. Crabs, everywhere you look, all of them sideways and all of them going inland.",
  aftermath: "The crabs are going back, all of them the one way, toward the water.",
};
const CRAB_AMBIENT = [
  "A crab comes over the stones at your feet, sideways, and three more behind it.",
  "The clicking is everywhere, claws on stone, the whole ground at it.",
  "Something nips at your boot and is gone sideways before you can look.",
  "The crabs go on past, inland, as if you were a rock they had to go round.",
];
const RAIN_AMBIENT = [
  "Rain runs off everything that still has an edge.",
  "The downpour flattens the briars and drums on the open ground.",
  "Somewhere near, water has found a new way downhill, and is taking it.",
  "The rain comes harder for a breath, then settles back to its work.",
  "A squall moves across the ground like a curtain, and is gone.",
];
const RAINBOW_AMBIENT = [
  "The rainbow holds over the wet ground, faint where its feet go down.",
  "Light runs along the rainbow's arc as the cloud thins behind it.",
  "Under the rainbow, water still drips from every edge.",
];
// What the picture flies over each ground (SKY_LIFE in public.ts), in words.
const SKY_BIRDS_ODDS = 0.25;
const SKY_BIRDS: Record<string, string[]> = {
  crossing: [
    "Gulls go over high, crying, and are gone down the coast.",
    "A string of oystercatchers flicks low across the far water, piping.",
    "A single gull hangs on the wind out over the sand, its wings not moving at all.",
  ],
  mountain: [
    "Choughs tumble along the ridge above, calling to each other.",
    "Far up, something broad-winged turns slow circles over the high ground.",
    "A raven goes over, croaking once, about its own business.",
  ],
  north: [
    "Crows go over in a loose straggle, all talking at once.",
    "A raven crosses the sky, croaking, with somewhere to be.",
    "Gulls come over from the coast, high up and in no hurry.",
  ],
  road: [
    "Crows go over in a loose straggle, arguing.",
    "High over the road a vulture turns, and turns, and does not come down.",
    "A raven crosses the sky over the road, croaking.",
  ],
  wood: [
    "Crows lift out of the far trees and settle again, complaining.",
    "Something broad-winged circles high over the canopy.",
  ],
  den: [
    "Crows cross over the dens in a ragged line.",
    "A vulture hangs in the high air over the dens, turning.",
  ],
};
// ...and the one the picture flies rarely over the high ground and the roads.
const SKY_FAR_SHAPE_ODDS = 0.04;
const SKY_FAR_SHAPE: Record<string, string> = {
  mountain: "Something very large crosses the sky a long way off, slow-winged, and is gone behind the tops.",
  road: "Something very large crosses the sky a long way off, slow-winged, and is gone.",
  den: "Something very large crosses the sky a long way off over the dens, slow-winged, and is gone.",
};
const MUD_AMBIENT = [
  "The mud pulls at every step.",
  "Water still drips from the thorn and the leaf.",
];
const LIGHTS_AMBIENT = [
  "A light shows out over the water — steady, like a carried torch. It doesn't move like a man's.",
  "The light out on the water gutters, and reappears somewhere it shouldn't be.",
  "Two pale lights now, keeping pace with each other out in the dark.",
  "The light stands still out there, as if whoever carries it is watching you back.",
];
// ---- the new ground's ambience ----
const RUT_AMBIENT = [
  "A stag roars somewhere off through the trees, and something answers it much closer.",
  "Two of them are going at it in a thicket nearby — antler on antler, a sound like dry wood breaking.",
  "A roe crosses the ride ahead at a walk, and does not hurry, and does not look at you.",
  "The wood smells of them: musk and trampled bracken and something sharper under it.",
];
const RUT_WOLF_AMBIENT = [
  "Something is moving parallel to you, keeping the thicket between, matching your pace.",
  "The roaring stops for a moment, all of it at once, and then starts again further off.",
];
const WALK_AMBIENT = [
  "Every bird in this part of the wood goes up at once, and none of them come back down.",
  "A tree comes down somewhere behind you. Nothing was cutting it.",
  "The ride ahead is empty, and the ride behind is empty, and you are certain that a moment ago one of them was not.",
];
const QUIET_AMBIENT = [
  "Nothing. Not a bird, not a branch, not water. Your own breathing sounds borrowed.",
  "Your gear speaks every time you shift your weight, and there is nothing to cover it.",
  "The silence has a shape to it, and the shape is listening.",
];
const PACK_AMBIENT = [
  "Dogs somewhere among the houses — three or four of them, working out from a doorway.",
  "Something goes through the nettles at the run, low and fast, and does not come out the other side.",
  "A chorus starts up two streets over, and cuts off all together.",
];
const FEVER_AMBIENT = [
  "The air off the graves is warm and sweetish and sits at the back of your throat.",
  "Flies, in numbers, on a day with no cause for them.",
  "You are sweating, and the wind is cold, and those two things are not agreeing.",
];
// ...and IN THE RAIN the fever says so (2026-12-16): flies and a cold wind with no
// word of the downpour read as if it were dry.
const FEVER_RAIN_AMBIENT = [
  "The rain is cold on your face, and you are sweating under it.",
  "The rain does not wash the air. It comes off the graves warm and sweetish all the same.",
];
const feverLine = (z: ZoneDO, roomId: string): string => pick(raining(z, roomId) ? FEVER_RAIN_AMBIENT : FEVER_AMBIENT);
// ...the first two need the sun to be out (rome, 2026-11-11: the shape crossed
// the sun in a snowfall); under snow, rain, fog, cover or night only the rest.
const SHADOW_AMBIENT_SUN = 2;
const SHADOW_AMBIENT = [
  "The shadow crosses again, lower, and the wind goes with it.",
  "Far above, a shape crosses the sun, and there is no bird in the world that big.",
  "Every living thing on the slope is holding its breath. The rock is not.",
  "Somewhere up the height, loose stone lets go — a thing is moving, and the mountain knows it before you do.",
];
const CROWS_AMBIENT = [
  "A crow turns its head, following you.",
  "Wings resettle on the stone above, unhurried.",
  "One crow calls, once, and the rest go quiet.",
];
const EXHALE_AMBIENT = [
  "The cold current moves through the room like something walking slowly past.",
  "The dark leans in. Nothing drips.",
  "Somewhere near, a draught finds a gap in the stone and moans through it, low.",
];
const SONG_AMBIENT = [
  "The held note swells for a moment, and the dust on the stone shivers with it.",
  "The bone-song turns over on itself — the same note, from more throats.",
  "Under the song, faintly: the click of teeth keeping time.",
];
const FOG_AMBIENT = [
  "Something crosses somewhere ahead — a smudge in the white, gone before it has a shape.",
  "The fog eddies, as if something passed just out of reach.",
  "Sound comes through the fog wrong — near things far, far things near.",
];
const COLD_AMBIENT = [
  "Your breath hangs in the air, and takes its time leaving.",
  "The cold works its way in at every seam.",
  "Frost is creeping white along the north side of everything.",
  "The cold smells of iron and of nothing growing.",
];
const WIND_AMBIENT = [
  "The wind gets under everything and finds the gaps in it.",
  "A gust slams through the open ground, and something loose goes rattling off with it.",
  "The wind comes in off the open country with nothing in the way of it, and you lean into it.",
  "A long note hangs in the wind — a wire, or a stone lip, or the world's own teeth.",
];
const TIDE_FLOOD_AMBIENT = [
  "The water shoulders past you, patient and cold.",
  "Something moves through the flood without hurrying, somewhere out of the light.",
  "The current tugs at everything you carry, testing the knots.",
];
const TIDE_WING_AMBIENT = [
  "Water works through the stone below, hollow and enormous.",
  "The drips have all gone quiet — drowned under one long, low sound of water.",
];
export function eventAmbient(z: ZoneDO, roomId: string): string | null {
  // The two rare skies sound over everything: while the day is failing or the
  // moon is bleeding, the ordinary weather keeps its voice down.
  if (OUTDOOR_ROOMS.has(roomId)) {
    if (eclipsePhase() === "active") return pick(ECLIPSE_AMBIENT);
    // ...the moon only when it can be seen (2026-11-11): snow, rain or fog hide it
    if (isNight() && isBloodMoon() && !weatherNow(z, roomId)) return pick(BLOOD_MOON_AMBIENT);
  }
  if (TIDEWAYS_ROOMS.has(roomId) && phaseOf(z, "tide") === "active") {
    return tideFlooded(z, roomId) ? pick(TIDE_FLOOD_AMBIENT) : pick(TIDE_WING_AMBIENT);
  }
  // the fortress under its fever, in and out (2026-11-04)
  const fortBand = z.bandOf(roomId);
  if ((fortBand === "upper" || fortBand === "gate" || fortBand === "out") && feverPhase(z, fortBand) === "active") {
    return feverrat.rat(z, "the-fortress") && chance(FEVER_RAT_AMBIENT_ODDS) ? pick(FEVER_RAT_AMBIENT) : feverLine(z, roomId);
  }
  if (deepRoom(z, roomId)) {
    if (phaseOf(z, "exhale") === "active") return pick(EXHALE_AMBIENT);
    if (phaseOf(z, "song") === "active") return pick(SONG_AMBIENT);
    if (phaseOf(z, "cold") === "active") return pick(COLD_AMBIENT);
    return null;
  }
  // THE NEW GROUND'S OWN WEATHER, ahead of the sky's — an arc that belongs to
  // exactly this band should speak before the general outdoor weather does,
  // or the wood would report fog while the woodward walked through it.
  const region = z.world!.rooms.get(roomId)?.region;
  // Under a roof (a bear cave, the charcoal hut, the Kept Room) the ground's
  // weather and seasons stay outside; only a fever reaches in (B13).
  const open = OUTDOOR_ROOMS.has(roomId);
  const north = northEvents.ambient(z, roomId, region);
  if (north) return north;
  if (!open) {
    const fb = region === "wood" || region === "den" || region === "crossing" || region === "mountain" ? region : "";
    if (fb && feverPhase(z, fb) === "active") {
      const graves = fb === "wood" ? "" : fb === "den" ? FEVER_RAT_HOME : feverGravesOf(fb);
      return graves && feverrat.rat(z, graves) && chance(FEVER_RAT_AMBIENT_ODDS) ? pick(FEVER_RAT_AMBIENT) : feverLine(z, roomId);
    }
    return null;
  }
  if (region === "wood") {
    if (phaseOf(z, "walk") === "active") return pick(WALK_AMBIENT);
    if (phaseOf(z, "quiet") === "active") return pick(QUIET_AMBIENT);
    if (phaseOf(z, "rut") === "active") {
      return rutWolvesOut(z, Date.now()) && chance(0.3) ? pick(RUT_WOLF_AMBIENT) : pick(RUT_AMBIENT);
    }
    if (phaseOf(z, "mast") === "active") return pick(MAST_AMBIENT);
    if (feverPhase(z, "wood") === "active") return feverLine(z, roomId);
  } else if (region === "den") {
    if (phaseOf(z, "pack") === "active") return pick(PACK_AMBIENT);
    if (feverPhase(z, "den") === "active") {
      // the fever rat up in the graves: the old village sounds of it
      return feverrat.rat(z, FEVER_RAT_HOME) && chance(FEVER_RAT_AMBIENT_ODDS) ? pick(FEVER_RAT_AMBIENT) : feverLine(z, roomId);
    }
  } else if ((region === "crossing" || region === "mountain") && feverPhase(z, region) === "active") {
    // the hamlets' ground, under a fever off their own graves (2026-11-04)
    return feverrat.rat(z, feverGravesOf(region)) && chance(FEVER_RAT_AMBIENT_ODDS) ? pick(FEVER_RAT_AMBIENT) : feverLine(z, roomId);
  } else if (region === "mountain") {
    if (phaseOf(z, "shadow") === "active") return pick(sunOut(z, roomId) ? SHADOW_AMBIENT : SHADOW_AMBIENT.slice(SHADOW_AMBIENT_SUN));
    if (phaseOf(z, "clouddown") === "active") return pick(CLOUDDOWN_AMBIENT);
    if (phaseOf(z, "scree") === "active") return pick(SCREE_AMBIENT);
    if (snowed(z, roomId)) return pick(SNOW_AMBIENT);
  }
  if (OUTDOOR_ROOMS.has(roomId) && lowSnowed(z, roomId)) return pick(LOW_SNOW_AMBIENT);
  if (crabsOn(z, roomId) === "active") return pick(CRAB_AMBIENT);
  if (region === "crossing" && eelRunOn(z, roomId)) return pick(EEL_RUN_AMBIENT);
  const p = wxPhase(z, "rain", roomId);
  if (p === "active") return pick(RAIN_AMBIENT);
  if (p === "aftermath") {
    if (rainbowOver(z, roomId) && !isNight() && chance(0.6)) return pick(RAINBOW_AMBIENT);
    // the picture's birds fly after the rain too, so the words do
    const birds = !isNight() && region ? SKY_BIRDS[region] : undefined;
    if (birds && chance(SKY_BIRDS_ODDS)) return pick(birds);
    return pick(MUD_AMBIENT);
  }
  if (wxPhase(z, "fog", roomId) === "active") return pick(FOG_AMBIENT);
  if (wxPhase(z, "cold", roomId) === "active") return pick(COLD_AMBIENT);
  if (wxPhase(z, "wind", roomId) === "active") return pick(WIND_AMBIENT);
  if (LIGHTS_ROOMS.has(roomId) && phaseOf(z, "lights") === "active") return pick(LIGHTS_AMBIENT);
  if (phaseOf(z, "crows") === "active") return pick(CROWS_AMBIENT);
  // THE FAR BIRDS (rome, 2026-10-20). The picture flies distant birds over every
  // open sky by day (skyLife in public.ts); a player reading text gets the same
  // sky, now and then, in words - the same birds for the same ground, and none
  // at night or in weather, which every line above has already taken.
  if (!isNight() && region && SKY_BIRDS[region] && chance(SKY_BIRDS_ODDS)) {
    return chance(SKY_FAR_SHAPE_ODDS) && SKY_FAR_SHAPE[region] ? SKY_FAR_SHAPE[region] : pick(SKY_BIRDS[region]);
  }
  return null;
}

// An open flame under open rain: the torch drowns. Called on the downpour's
// first beat (sweep) and again whenever someone carries one out into it.
// The hooded lantern is the point of the trade — it does not care.
export function rainSoaksTorch(z: ZoneDO, session: Session): void {
  if (!raining(z, session.roomId)) return;
  if (z.outOfWorld(session) || z.inDen?.has(session.pubkey)) return; // under a roof (B11)
  if (session.litSource !== "torch" || !z.carriesLight(session)) return;
  session.litUntil = undefined;
  session.litSource = undefined; session.litRow = undefined;
  session.torchWarned = false;
  z.send(session, "The rain finds the flame and takes it — the torch dies with a hiss.", "dmgin");
  z.sendStatus(session);
}

// The crows call out whoever crosses the open ground: every player under the
// sky hears where you moved (verbs.cmdGo hooks this on arrival). Throttled so
// a sprint reads as one cry, not a siren.
const crowSeen = new Map<string, number>();
// THE QUICKSAND FLAT TAKES YOUR LEG (2026-09-30). The ground itself, not a
// creature on it: walk onto the flat and the sand may have you to the knee.
// Hobbled, and held for one round where you stand; after that you can haul
// clear, and the bad leg goes with you until you rest. Nothing here to fight.
export function quicksandTakes(z: ZoneDO, session: Session): void {
  if (!QUICKSAND_ROOMS.has(session.roomId) || !chance(QUICKSAND_GRIP_ODDS)) return;
  session.miredUntil = Date.now() + HOBBLE_FLEE_MS;
  session.hobbled = true;
  session.limpingSince = undefined;
  const bog = MOSS.has(session.roomId);
  z.send(session, bog ? "There was moss there, and now there is your leg, down to the thigh in something cold. It does not mean to give it back." : "The ground goes out from under one foot and closes over it — the sand has your leg to the knee, and it does not mean to give it back.", "dmgin");
  z.sendStatus(session); // light the 'hobbled' pill the instant the leg goes
  z.roomFeed(session.roomId, bog ? `${session.name} goes through the moss with one leg.` : `${session.name} sinks to the knee in the flat.`, session.pubkey, false);
}
// ...and while it has you, you are not walking anywhere. True = the step was
// refused and the player was told.
export function quicksandHolds(z: ZoneDO, session: Session): boolean {
  if (!session.miredUntil) return false;
  if (session.miredUntil <= Date.now() || !QUICKSAND_ROOMS.has(session.roomId)) {
    session.miredUntil = undefined;
    return false;
  }
  z.send(session, MOSS.has(session.roomId) ? "You haul at your leg. It comes up an inch, with a noise, and goes down again." : "You haul at your leg. The sand gives a little, and takes it back.", "dmgin");
  return true;
}

export function crowsMark(z: ZoneDO, session: Session): void {
  if (phaseOf(z, "crows") !== "active" || !OUTDOOR_ROOMS.has(session.roomId)) return;
  const now = Date.now();
  if (now < (crowSeen.get(session.pubkey) ?? 0)) return;
  crowSeen.set(session.pubkey, now + CROWS_THROTTLE_MS);
  const room = z.world!.rooms.get(session.roomId);
  if (!room) return;
  z.send(session, "Overhead, the crows lift and wheel, crying it out — you are marked.");
  for (const s of z.sessions.values()) {
    if (s === session || !OUTDOOR_ROOMS.has(s.roomId) || z.outOfWorld(s)) continue;
    z.send(s, `The crows lift and wheel over ${room.name}.`);
  }
}

// ---- the arcs ----

function feedOutdoors(z: ZoneDO, line: string): void {
  feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId), line);
}
// ...and a weather's own lines go only to the open ground it is over.
function feedWeather(z: ZoneDO, id: string, line: string): void {
  feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxCovers(z, id, roomId), line);
}

// THE GROUNDS WEATHER FALLS ON, and which of them touch: every band with open
// ground in it, joined wherever an exit runs from one band's open ground to
// another's. Worked out once per world - the map does not move.
const wxMap = new WeakMap<ZoneDO, { bands: string[]; next: Map<string, Set<string>> }>();
export function weatherGrounds(z: ZoneDO): { bands: string[]; next: Map<string, Set<string>> } {
  const had = wxMap.get(z);
  if (had) return had;
  const next = new Map<string, Set<string>>();
  for (const roomId of OUTDOOR_ROOMS) {
    if (!z.world!.rooms.has(roomId)) continue;
    const a = wxGround(z, roomId);
    if (!next.has(a)) next.set(a, new Set());
    for (const e of z.world!.exits.get(roomId) ?? []) {
      if (!OUTDOOR_ROOMS.has(e.to_room) || !z.world!.rooms.has(e.to_room)) continue;
      const b = wxGround(z, e.to_room);
      if (b === a) continue;
      next.get(a)!.add(b);
      if (!next.has(b)) next.set(b, new Set());
      next.get(b)!.add(a);
    }
  }
  const built = { bands: [...next.keys()], next };
  wxMap.set(z, built);
  return built;
}
// Grounds no weather is over right now (the one being moved may count its own).
function wxFree(z: ZoneDO, except?: string): Set<string> {
  const free = new Set(weatherGrounds(z).bands);
  for (const id of SKY_ARCS) {
    if (id === except) continue;
    const st = z.events.get(id);
    if (!st || st.phase === "idle") continue;
    if (!st.bands) return new Set(); // an all-over weather from before: nothing is free
    for (const b of st.bands) free.delete(b);
  }
  return free;
}
// Where a new weather lands: one free ground, and from it, now and then, the
// free grounds next to it - so it is sometimes one place and sometimes a spread
// of them, and only rarely the whole map.
export function wxPlace(z: ZoneDO): string[] {
  const free = [...wxFree(z)];
  if (!free.length) return [];
  // ...AND NOW AND THEN, ALL OF IT (rome, 2026-10-15): a weather big enough to
  // lie over every ground at once - when nothing else is anywhere to stop it.
  if (free.length === weatherGrounds(z).bands.length && chance(WX_WORLDWIDE_ODDS)) return free;
  const { next } = weatherGrounds(z);
  const placed = [free[Math.floor(Math.random() * free.length)]];
  for (let i = 0; i < placed.length; i++) {
    for (const b of next.get(placed[i]) ?? []) {
      if (free.includes(b) && !placed.includes(b) && chance(WX_GROW_ODDS)) placed.push(b);
    }
  }
  return placed;
}
const WX_ARRIVE: Record<string, string> = {
  rain: "The rain reaches here from somewhere else, and in a moment it is coming down on everything.",
  fog: "Fog drifts in from somewhere else and settles, low and white, and the far side of everything goes.",
  cold: "The cold reaches here on a clear, hard air, and your breath starts to show.",
  snow: "The snow reaches here from somewhere else, coming down thick and quiet, and the ground starts to whiten.",
  wind: "The wind reaches here, and every loose thing starts to talk.",
};
const WX_LEAVE: Record<string, string> = {
  rain: "The rain moves off somewhere else, and everything here is left dripping.",
  fog: "The fog drifts off, and the far side of things comes back.",
  cold: "The worst of the cold moves off, and the air here eases.",
  snow: "The snow stops falling here and moves off. What came down lies where it fell.",
  wind: "The wind moves off, and everything here settles back to its own noise.",
};
// A WEATHER MOVES. Each step it holds, it may reach a ground next door or pull
// back off one of its own - never its last: that is the weather ending, and the
// step's own roll decides that.
export function wxMove(z: ZoneDO, id: string, st: EventState, now: number): void {
  if (!st.bands) return;
  const { next } = weatherGrounds(z);
  if (chance(WX_SPREAD_ODDS)) {
    const free = wxFree(z, id), near: string[] = [];
    for (const b of st.bands) for (const n of next.get(b) ?? []) if (free.has(n) && !st.bands.includes(n) && !near.includes(n)) near.push(n);
    if (near.length) {
      const b = near[Math.floor(Math.random() * near.length)];
      st.bands.push(b);
      if (id === "rain") (st.since ??= {})[b] = now;
      feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === b, WX_ARRIVE[id]);
      return;
    }
  }
  // ...and never off the ground a live storm is over: the storm keeps its rain.
  const storm = z.events.get("storm");
  const keep = id === "rain" && storm && (storm.phase === "telegraph" || storm.phase === "active") ? storm.bands?.[0] : undefined;
  const can = st.bands.filter((x) => x !== keep);
  if (st.bands.length > 1 && can.length && chance(WX_RETREAT_ODDS)) {
    const b = can[Math.floor(Math.random() * can.length)];
    feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === b, WX_LEAVE[id]);
    if (id === "rain") skyClears(z, b, rainLeaves(z, st, b, now));
    st.bands = st.bands.filter((x) => x !== b);
  }
}

// THE SKY SPEAKS TO THE WATCHERS TOO. Weather can't be a band — "outdoors" cuts
// across every region there is — so it goes out per-room like any local news,
// and then once more to the feed, because a spectator is watching the world
// rather than standing in a room of it. Use this for the sky's arcs and nothing
// else: a line that is only true of one corridor has no business in the feed.
function feedSky(z: ZoneDO, inRoom: (roomId: string) => boolean, line: string): void {
  feedWhere(z, inRoom, line);
  z.feedWatchers(line);
}

// A line to everyone standing in rooms the event can reach. Every line through
// here is the WORLD speaking — the "evt" tag colors it apart from creatures
// and scenery (the omen voice, rome 2026-07-13).
function feedWhere(z: ZoneDO, inRoom: (roomId: string) => boolean, line: string, far?: string): void {
  const seen = new Set<string>();
  for (const s of z.sessions.values()) {
    if (seen.has(s.roomId) || !inRoom(s.roomId)) continue;
    seen.add(s.roomId);
    z.roomFeed(s.roomId, line, undefined, false, "evt", undefined, undefined, far); // events are local news
  }
}

export async function tickEvents(z: ZoneDO, now: number): Promise<void> {
  const wasDoused = townDoused(z, TOWN_LIT[0]);
  tickRoll(z, now);
  tickSkyRoll(z, now);
  await tickRain(z, now);
  tickRainbows(z, now);
  await tickBell(z, now);
  tickBugle(z, now);
  await tickBoil(z, now);
  await tickWake(z, now);
  await tickWant(z, now);
  await tickEscape(z, now);
  await tickLights(z, now);
  z.events.delete("spate"); // the spate is gone (rome, 2026-11-11): a beck left up by an older build drains at once
  await tickCarrier(z, now);
  await tickCrabs(z, now);
  await tickCrows(z, now);
  await tickExhale(z, now);
  await tickSong(z, now);
  await tickFog(z, now);
  await tickSnow(z, now);
  await tickCold(z, now);
  await tickWind(z, now);
  townTorches(z, wasDoused); // after the rain and the wind have both had their say
  await tickGloam(z, now);
  await tickBreach(z, now);
  await caveShift.tick(z, now); // the cave moves: falls, the water, the bottom floor's stone (cave-shift.ts)
  tickMoon(z, now);
  tickFinds(z, now);
  tickMapRot(z, now);
  await tickTide(z, now);
  await tickSea(z, now);
  await tickRut(z, now);
  await tickWalk(z, now);
  await tickQuiet(z, now);
  await tickPack(z, now);
  await tickFever(z, now);
  await tickShadow(z, now);
  await tickClouddown(z, now);
  await tickMast(z, now);
  await tickScree(z, now);
  await northEvents.tick(z, now); // the toll-men's walk, market day, the town that wakes (north-events.ts)
  tickEclipse(z, now);
  rutWolves(z, now);
  rutRoars(z, now);
}

// THE SKY WHILE NOBODY WAS OUT IN IT (see WEATHER_REPLAY_STEP_MS). Only the
// weather: the sky's roll and the rain (its storm and its wet ground with it),
// the fog, the snow, the cold, the wind and the mountain's cloud. Run by catchUp, so the
// world is empty - nobody hears any of it - and z.replaying keeps the lines off
// the watchers' feed, which would otherwise get a night of weather in a burst.
export async function replayWeather(z: ZoneDO, from: number, to: number, progress?: { weatherStep: number }): Promise<void> {
  z.replaying = true;
  try {
    for (let t = from + WEATHER_REPLAY_STEP_MS; ; t += WEATHER_REPLAY_STEP_MS) {
      const at = Math.min(t, to);
      if (progress) progress.weatherStep++;
      tickSkyRoll(z, at);
      await tickRain(z, at);
      await tickFog(z, at);
      await tickSnow(z, at);
      await tickCold(z, at);
      await tickWind(z, at);
      await tickClouddown(z, at);
      if (at >= to) break;
    }
  } finally {
    z.replaying = false;
  }
}

// ---- THE ECLIPSE'S VOICE ----
// The eclipse itself is astronomy, not an arc: eclipsePhase() reads it straight
// off the clock and nothing rolls for it. But that left it MUTE. It was read in
// four places — the sky clause, the sky probe, the ambient and isDark — and
// every one of them needs the wanderer to do something: walk into a room, look
// up, or wait on an ambient beat that only fires at totality. Someone standing
// still outdoors got no telegraph and no explanation, and since isDark turns
// every outdoor room dark at totality, the first news they had of the sun going
// out was going blind in it.
//
// So the sky speaks, once per phase, to every surface band. It keeps its place
// in z.events like the shadow does — an entry that no POOL draw can pick (this
// arc is not drawn for, it is on the calendar) and that phaseOf reads by id.
// The stored phase is the last one ANNOUNCED, which is what makes this idempotent
// across a restart: a wake mid-totality says nothing, because totality was
// already spoken for.
export function tickEclipse(z: ZoneDO, now: number): void {
  const phase = eclipsePhase(now);
  let st = z.events.get("eclipse");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("eclipse", st); }
  if (st.phase === phase) return;
  st.phase = phase;
  st.until = NEVER; // nothing times this out; the clock alone moves it on
  const line = phase === "telegraph" ? pick(ECLIPSE_TELL_LINES)
    : phase === "active" ? pick(ECLIPSE_TOTAL_LINES)
    : phase === "aftermath" ? pick(ECLIPSE_AFTER_LINES)
    : null;
  if (!line) return;
  // the black sun only where it can be seen; the watchers' copy is the clear one
  z.roomFeedBands(SURFACE_BANDS, line, "evt", true, undefined, phase === "active" ? (roomId) => eclipseLine(z, roomId, line) : undefined);
}

// THE ROARING, as a thing the world can hear. Every room holding a rutting
// stag speaks, at most every RUT_ROAR_EVERY_MS: it carries to the neighbours
// like any other sound (roomSound) and it PULLS what hunts (creatureNoise), so
// the wolves converging on the deer is a consequence and not a script.
const ROAR_LINES = [
  "A stag roars {dir} — a long, cracked bellow with nothing of the deer in it.",
  "Something bellows {dir}, and is answered further off.",
  "Antlers go together {dir}, hard, like dry wood breaking.",
];
function rutRoars(z: ZoneDO, now: number): void {
  const st = z.events.get("rut");
  if (!st || st.phase !== "active") return;
  const seen = new Set<string>();
  // THE WOOD'S OWN STAGS FIRST, which is what a rut is (rome, 2026-10-17: the
  // stag was built for this arc and stood through it silent). They roar where
  // they stand, in their own voice, so the noise has an animal at the end of it,
  // and a room with a stag in it is his to speak for.
  const roarers = [...z.creatures.values()]
    .filter((c) => c.templateId === "wood-stag" && !c.asleep && z.world!.rooms.get(c.roomId)?.region === "wood");
  for (const id of held(st)) {
    const c = z.creatures.get(id);
    if (c && (c.templateId === "roe-deer" || c.templateId === "white-roe")) roarers.push(c);
  }
  for (const c of roarers) {
    if (seen.has(c.roomId)) continue; // one voice a room, however many stand in it
    seen.add(c.roomId);
    if ((z.rutRoarAt.get(c.roomId) ?? 0) + RUT_ROAR_EVERY_MS > now) continue;
    z.rutRoarAt.set(c.roomId, now);
    if (!chance(RUT_ROAR_ODDS)) continue;
    // `loud`: the roar is the din, so the din does not get to swallow it.
    z.roomSound(c.roomId, pick(ROAR_LINES), undefined, undefined, true,
      c.templateId === "wood-stag" ? { mob: c.templateId, act: "call" } : undefined);
    // It calls, and things come. The same pull a fight makes, from an animal
    // that is advertising itself on purpose — which is what a rut IS.
    z.creatureNoise(c.roomId, true);
  }
}

// ---- the new ground's arcs: three for the wood, two for the dens ----

// Which rooms a band actually owns, minus the places nothing is ever born in.
function bandRooms(z: ZoneDO, band: string): string[] {
  return [...z.world!.rooms.keys()].filter(
    (r) => z.world!.rooms.get(r)!.region === band && !z.world!.safeRooms.has(r) && !z.world!.entryRooms.has(r),
  );
}

// Put a creature on the ground, the way the escaped Gaunt is put on it.
function hatch(z: ZoneDO, templateId: string, roomId: string, now: number, stride: [number, number]): string | null {
  const tmpl = z.world!.mobTemplates.get(templateId);
  if (!tmpl) return null;
  const id = uuid();
  z.creatures.set(id, {
    id, templateId, roomId, hp: tmpl.max_hp, hunger: randInt(20, 60),
    grudges: [], nextWanderAt: now + randInt(stride[0], stride[1]), target: null,
    // AN ARC'S ANIMAL IS NOT THE GROUND'S (2026-11-17): the dogs that come into Assart
    // End, the deer and the wolf the wood's arcs put down, are taken back when the arc
    // ends, so none of them joins a pack or draws a home (groups.ts tick).
    arc: true,
  });
  z.noteCreaturesChanged();
  z.refreshRoomCtx(roomId);
  return id;
}

// Take back everything an arc put down that is still standing. A creature a
// player KILLED is simply not here to clear — the world keeps that.
function recall(z: ZoneDO, ids: string[]): void {
  for (const id of ids) {
    const c = z.creatures.get(id);
    if (!c) continue;
    z.creatures.delete(id);
    z.noteCreaturesChanged();
    for (const s of z.sessions.values()) {
      if (s.target === id) s.target = null;
      if (s.seizedBy === id) s.seizedBy = undefined;
    }
    z.refreshRoomCtx(c.roomId);
  }
}

// The ids an arc is holding, parked in its own state so a hibernation or a
// deploy cannot orphan a wolf on the ground forever.
function held(st: EventState): string[] {
  if (!st.data) return [];
  // The rut parks its wolf-due time after a pipe; everything before it is ids.
  const bar = st.data.indexOf("|");
  return (bar < 0 ? st.data : st.data.slice(0, bar)).split(",").filter(Boolean);
}
function hold(st: EventState, ids: (string | null)[]): void {
  st.data = ids.filter(Boolean).join(",");
}

// ---- THE RUT (wood) ----
// Game everywhere, stags that will not run, and the wolves in behind the noise.
async function tickRut(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("rut");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("rut", st); }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + RUT_TELEGRAPH_MS;
      z.roomFeedBands(new Set(["wood"]), "Somewhere off through the trees a stag roars — a sound with nothing of the deer about it — and is answered, and answered again.", "evt", true, "stag");
      break;
    }
    case "telegraph": {
      const rooms = bandRooms(z, "wood");
      const ids: (string | null)[] = [];
      for (let i = 0; i < RUT_DEER && rooms.length; i++) {
        ids.push(hatch(z, chance(0.15) ? "white-roe" : "roe-deer", pick(rooms), now, [20_000, 60_000]));
      }
      hold(st, ids);
      st.phase = "active";
      st.until = now + randInt(RUT_ACTIVE_MIN_MS, RUT_ACTIVE_MAX_MS);
      // The wolves are LATE on purpose. The window opens as a hunting window and
      // turns into something else while you are still in it — that gap is the
      // entire shape of this arc, and it is why the deer arrive alone.
      st.data = (st.data ?? "") + "|" + (now + RUT_WOLF_DELAY_MS);
      z.roomFeedBands(new Set(["wood"]), "The wood is full of them. Roe break across the rides in twos and threes, and the stags do not give way.", "evt", true, "hooves");
      break;
    }
    case "active": {
      recall(z, held(st));
      st.data = undefined;
      st.phase = "aftermath";
      st.until = now + RUT_AFTERMATH_MS;
      z.roomFeedBands(new Set(["wood"]), "The roaring thins out and stops. What is left in the wood is what lives here.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// The rut parks the wolves' due time after a pipe: "id,id,id|<when>". Once it
// is past, they are on the ground and the wood knows it.
function rutWolvesDue(st: EventState | undefined): number | null {
  const bar = st?.data?.indexOf("|") ?? -1;
  if (!st?.data || bar < 0) return null;
  const at = Number(st.data.slice(bar + 1));
  return Number.isFinite(at) ? at : null;
}
function rutWolvesOut(z: ZoneDO, now: number): boolean {
  const st = z.events.get("rut");
  if (!st || st.phase !== "active") return false;
  const due = rutWolvesDue(st);
  return due === null || now >= due; // no pipe left = they have already come in
}

// The wolves' late arrival, checked every tick while the rut runs.
function rutWolves(z: ZoneDO, now: number): void {
  const st = z.events.get("rut");
  if (!st || st.phase !== "active") return;
  const due = rutWolvesDue(st);
  if (due === null || now < due) return; // not yet, or already in
  const rooms = bandRooms(z, "wood");
  const ids = st.data!.slice(0, st.data!.indexOf("|")).split(",").filter(Boolean);
  for (let i = 0; i < RUT_WOLVES && rooms.length; i++) {
    const id = hatch(z, "grey-wolf", pick(rooms), now, [15_000, 45_000]);
    if (id) ids.push(id);
  }
  st.data = ids.join(",");
  z.roomFeedBands(new Set(["wood"]), "The roaring has been going on long enough now that other things have heard it. Somewhere west, a wolf answers a stag.", "evt", true, "howl");
}

// ---- THE SHADOW (mountain) ----
// The mountain's one arc, and it is a presence rather than a weather: the thing
// the band pool keeps hinting at — "a shadow crosses the slope, and nothing
// overhead to have cast it" — made real. It is not a fight. While it holds, the
// living go to ground (ai.ts) and the summit's animal is awake: everything on
// the mountain goes still except the thing that cast the shadow.
async function tickShadow(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("shadow");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("shadow", st); }
  // The summit's animal is up under the shadow (a presence, not a sleeper).
  if (st.phase === "active") {
    for (const c of z.creatures.values()) {
      if (!SUMMIT_BOSSES.has(c.templateId)) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
    }
  }
  if (now < st.until) return;
  switch (st.phase) {
    // NO `idle` CASE, and its absence is the change: every other arc in this
    // file opens here when the roll hands it a ticket, and this one is opened by
    // the ANIMAL instead (beginShadow, from ai.drakePassage). An idle shadow
    // parks at NEVER like all the rest, so a branch here would be unreachable
    // code pretending the die still owns this.
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(SHADOW_ACTIVE_MIN_MS, SHADOW_ACTIVE_MAX_MS);
      // THE ANIMAL SPEAKS FOR ITSELF NOW (2026-08-26). This used to announce a
      // passage that never happened — see the ruling above DRAKE_RANGE. The
      // passage is real from here (ai.drakePassage runs later in this same
      // tick), and it says its own departure to the whole mountain, so a line
      // here would be the same news twice.
      //
      // THE FALLBACK IS FOR THE ARC WITHOUT AN ANIMAL: it can be dead, or hurt,
      // or in a fight it will not leave. The conditions below MIRROR the
      // departure gate in drakePassage exactly, so the mountain is never both
      // silent and empty-skied — if nothing is going to fly, the old line runs.
      let flying = false;
      for (const c of z.creatures.values()) {
        if (!SUMMIT_BOSSES.has(c.templateId)) continue;
        const t = z.world!.mobTemplates.get(c.templateId);
        if (t && !c.target && !c.asleep && c.hp >= t.max_hp) { flying = true; break; }
      }
      if (!flying) z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "Something very large is moving the air above the mountain. Every living thing has gone to ground, and you can feel it waiting to come back up.", "evt", true, "wings");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + SHADOW_AFTERMATH_MS;
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "Whatever it was has passed. The birds are slow to come back up.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE CLOUD-DOWN (mountain, 8a) ----
// The mountain's own fog: the cloud base descends and the high tiers white-out.
// The bite rides foggy() — spot odds down both ways, unreadable shapes — and
// the cold of it is the cold that already lives up there. It is not the
// lowland's fog; it is the mountain's sky coming down to meet you.
async function tickClouddown(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("clouddown");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("clouddown", st); }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + CLOUDDOWN_TELEGRAPH_MS;
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "The cloud begins to come down the hill — the line of it walking the slope toward you, slow and grey.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + WEATHER_STEP_MS; // no set length: weatherHolds rolls each step
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "The cloud lies down over the mountain, and the hill stops being a place you can see.", "evt");
      break;
    }
    case "active": {
      if (!chance(CLOUDDOWN_END_ODDS)) { st.until = now + WEATHER_STEP_MS; break; }
      st.phase = "aftermath";
      st.until = now + CLOUDDOWN_AFTERMATH_MS;
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "The cloud lifts back up the hill, and the mountain comes back room by room.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE MAST YEAR (wood, 8c) ----
// The forest's own event: the beech-mast falls and the floor fills. Forage pays
// double (ai.ts), mast lies on the floor to be picked up (real food, placed
// once per fall), and the wood is briefly generous — the one event the wood has
// that gives rather than takes.
// ---- THE FULL MOON'S KIND (rome, 2026-11-13; zone-data MOON_KINDS) ----
// Once a full moon, the first beat of its night, the moon's kind sets its one
// thing going. Kept on the events (data = the month) so a restart or a world
// asleep at moonrise still gets it the first beat it is awake under that moon.
// Each one starts an arc that already exists; none is a new kind of weather.
// The pale moon's rare blood and the harvest moon's bigger meals are read
// where they happen (ai.rollBloodline, ai's grazing), all night long.
export function tickMoon(z: ZoneDO, now: number): void {
  const kind = fullMoonTonight(now);
  if (!kind || kind === "blood") return;
  const month = String(moonMonth(now));
  const st = z.events.get("moonkind") ?? { phase: "idle" as const, until: NEVER };
  if (st.data === month) return;
  st.data = month;
  z.events.set("moonkind", st);
  // Bring an idle arc in this beat (its own ticker telegraphs it as ever).
  const bring = (id: string, extra?: Partial<EventState>): void => {
    const ev = z.events.get(id) ?? { phase: "idle" as const, until: NEVER };
    if (ev.phase !== "idle") return;
    ev.until = now;
    Object.assign(ev, extra);
    z.events.set(id, ev);
  };
  switch (kind) {
    case "great": bring("tide"); break;
    case "harvest": bring("mast"); grass.regrowAll(z); break;
    case "ash":
      for (const graves of Object.keys(FEVER_GRAVES)) bring(FEVER_GRAVES[graves]!.key);
      break;
    case "pale": break;
  }
}

async function tickMast(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("mast");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("mast", st); }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + MAST_TELEGRAPH_MS;
      z.roomFeedBands(new Set(["wood"]), "A pattering starts high in the wood, like small rain that never reaches the ground — the mast is coming in.", "evt", true, "patter");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(MAST_ACTIVE_MIN_MS, MAST_ACTIVE_MAX_MS);
      // THE FLOOR FILLS: mast lies where it fell, real food, one fall's worth.
      // COUNTED FIRST, like the hammerstone and the brand. Mast keeps (it is in
      // NATURAL_KEEPS, so no rot timer takes it and the floor law leaves food
      // alone), which means anything still lying from the last mast year is
      // still lying there — and without this the wood accrued another eight
      // every fall, for good. What is already down counts against the fall.
      const rooms = bandRooms(z, "wood");
      let loose = 0;
      for (const r of rooms) loose += (z.ground.get(r) ?? []).filter((id) => id === "beech-mast").length;
      const fall = Math.min(MAST_SPAWN_ROOMS, Math.max(0, MAST_GROUND_CAP - loose));
      for (let i = 0; i < fall && rooms.length; i++) {
        const r = rooms.splice(randInt(0, rooms.length - 1), 1)[0];
        const g = z.ground.get(r);
        if (g) g.push("beech-mast"); else z.ground.set(r, ["beech-mast"]);
      }
      z.roomFeedBands(new Set(["wood"]), "The wood's floor is full — beechnuts everywhere, and everything that eats them knows.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + MAST_AFTERMATH_MS;
      z.roomFeedBands(new Set(["wood"]), "The mast is picked over now — the floor goes back to being the floor.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE SCREEFALL (mountain, 8d) ----
// The mountain's ground, moving: in the scree rooms the slope lets go. A sound
// that carries, a bruise if you are under it, and then the slope settles back
// to pretending it is ground. The shadow is the mountain's sky; this is its
// ground.
async function tickScree(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("scree");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("scree", st); }
  // The bite runs every beat while the slope is moving — a bruise, never a
  // sentence: the scree takes a little of you, the way it takes a little of
  // everything, and it is never the thing that kills you.
  if (st.phase === "active") {
    for (const s of [...z.sessions.values()]) {
      if (s.hp <= 0 || z.outOfWorld(s) || z.inDen?.has(s.pubkey) || !SCREE_ROOMS.has(s.roomId)) continue;
      if (!chance(SCREEFALL_ODDS)) continue;
      s.hp = Math.max(1, s.hp - SCREEFALL_BITE);
      z.send(s, "The slope lets go under you — stone comes down, and the bruise of it stays.", "dmgin");
      z.sendStatus(s);
    }
    hazards.hurtAnimals(z, { rooms: SCREE_ROOMS, bite: (r) => SCREE_ROOMS.has(r) ? SCREEFALL_BITE : 0, odds: SCREEFALL_ODDS,
      line: "Stone comes down the slope onto {a}, and it scrambles clear." }, now); // and on the animals in it (1.3)
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + SCREEFALL_TELEGRAPH_MS;
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "Loose stone runs somewhere up the slope, and takes a while to stop. The mountain is shifting.", "evt", true, "scree");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(SCREEFALL_ACTIVE_MIN_MS, SCREEFALL_ACTIVE_MAX_MS);
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "The scree is coming down — fans of it, gullies of it — and the whole hill is on the move.", "evt", true, "scree");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + SCREEFALL_AFTERMATH_MS;
      z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "The slope settles, and fresh fans of stone lie where the old ground was.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE CARRIER'S RUN (the east road) ----
// The first arc in this world that is an OPPORTUNITY rather than a hazard —
// see zone-data CARRIER_SATCHEL for why that matters. A man with a full bag
// walks the paving, the word has already gone out to everybody, and the danger
// is the road filling up behind him.
async function tickCarrier(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("carrier");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("carrier", st); }

  // HE KEEPS WALKING. `curious` is the world's existing drift-toward-a-room
  // machinery (the same wire the pack call and the hoarder's trail use), and it
  // clears when he arrives — so while the window is open we simply keep pointing
  // him east and keep his stride brisk. If something has him by the throat he
  // stops walking, which is the whole of the fight: he is not going to run.
  if (st.phase === "active" && st.data) {
    const carrier = z.creatures.get(st.data.split(",")[0]);
    if (carrier && !carrier.target && carrier.roomId !== CARRIER_TO) {
      carrier.walkingTo = CARRIER_TO;
      // Weather taxes the run (exposure economy): rain and mud stretch his
      // stride, and high water over the road stops him until it drops. He does
      // not run; he is not in a hurry to die for the bag.
      const blocked = seaUnder(z, carrier.roomId);
      if (blocked) {
        carrier.nextWanderAt = Math.max(carrier.nextWanderAt, now + 30_000);
      } else {
        const slowed = raining(z, carrier.roomId) || muddy(z, carrier.roomId);
        const stride: [number, number] = slowed
          ? [Math.round(CARRIER_STRIDE[0] * CARRIER_SLOW_MULT), Math.round(CARRIER_STRIDE[1] * CARRIER_SLOW_MULT)]
          : CARRIER_STRIDE;
        carrier.nextWanderAt = Math.min(carrier.nextWanderAt, now + randInt(stride[0], stride[1]));
      }
    }
    // ARRIVING ENDS THE RUN. He walks it in about a third of the window, and a
    // carrier who has got where he was going and then stands there for another
    // quarter of an hour is not a moving target, he is a bag on a post. The
    // window is a ceiling on how long he is out, not a duration he must serve.
    if (carrier && carrier.roomId === CARRIER_TO && !carrier.target) st.until = now;
  }

  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + CARRIER_TELEGRAPH_MS;
      z.roomFeedBands(ROAD_HEARD_BANDS, "Word runs the length of the roads before the man does: there is a carrier on the east paving tonight, and the bag is full.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(CARRIER_ACTIVE_MIN_MS, CARRIER_ACTIVE_MAX_MS);
      const ids: string[] = [];
      const carrier = hatch(z, "road-carrier", CARRIER_FROM, now, CARRIER_STRIDE);
      if (!carrier) { st.phase = "idle"; st.until = NEVER; break; }
      ids.push(carrier);
      // The bag goes ON him, not in a drop table: visible before you commit.
      const c = z.creatures.get(carrier);
      if (c) { c.carries = [...CARRIER_SATCHEL]; c.walkingTo = CARRIER_TO; }
      // ...and the word reached the road's own people first.
      const posts = [...CARRIER_ESCORT_ROOMS];
      for (let i = 0; i < CARRIER_ESCORT && posts.length; i++) {
        const at = posts.splice(randInt(0, posts.length - 1), 1)[0];
        const w = hatch(z, "wayman", at, now, [20_000, 60_000]);
        if (w) ids.push(w);
      }
      st.data = ids.join(",");
      feedWhere(z, (roomId) => roomId === CARRIER_FROM, "A carrier comes through the thorn gap at a walking pace, satchel buckled, both hands free, and does not stop to talk.");
      z.roomFeedBands(ROAD_HEARD_BANDS, "He is on the road. So, by now, is everybody who heard.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + CARRIER_AFTERMATH_MS;
      const ids = (st.data ?? "").split(",").filter(Boolean);
      const carrier = z.creatures.get(ids[0]);
      // Recall takes back only what is still standing — a thing a player killed
      // is not here to clear, and the world keeps that.
      recall(z, ids);
      st.data = undefined;
      z.roomFeedBands(ROAD_HEARD_BANDS, carrier
        ? "The carrier got through. Whatever was in the bag went east with him, and the road is a road again."
        : "Word comes back down the east road: the carrier did not get through, and somebody is better off tonight.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE CRAB MIGRATION (the Crossing and the roads) ----
// See zone-data CRAB_* for the shape. The march is real crabs, so everything
// the world already does to a crab (a fight, a gull, a fox) it does to these;
// the arc only puts them down, points them somewhere, and takes back what is
// left at the end.

// The ground the march covers: all of the Crossing, and the road up from each
// of its two mouths as far as CRAB_ROAD_REACH. Built once per world.
const crabGroundOf = new WeakMap<object, Set<string>>();
function crabGround(z: ZoneDO): Set<string> {
  const world = z.world!;
  let ground = crabGroundOf.get(world);
  if (ground) return ground;
  ground = new Set<string>();
  for (const [id, r] of world.rooms) if (r.region === "crossing") ground.add(id);
  const dist = new Map<string, number>();
  const queue = CRAB_ROAD_MOUTHS.filter((r) => world.rooms.has(r));
  for (const r of queue) dist.set(r, 0);
  while (queue.length) {
    const at = queue.shift()!;
    ground.add(at);
    const d = dist.get(at)!;
    if (d >= CRAB_ROAD_REACH) continue;
    for (const e of world.exits.get(at) ?? []) {
      if (e.key_item || dist.has(e.to_room) || world.rooms.get(e.to_room)?.region !== "road") continue;
      dist.set(e.to_room, d + 1);
      queue.push(e.to_room);
    }
  }
  for (const r of world.safeRooms) ground.delete(r);
  for (const r of world.entryRooms) ground.delete(r);
  crabGroundOf.set(world, ground);
  return ground;
}

// The shores the coast's own crabs come from: where the march comes up.
function crabShores(z: ZoneDO): string[] {
  const ground = crabGround(z);
  const shores = new Set<string>();
  for (const s of z.world!.mobSpawns) {
    if ((s.template_id === "wrack-crab" || s.template_id === "devil-crab") && ground.has(s.room_id)) shores.add(s.room_id);
  }
  return [...shores];
}

// Is this room under the march? (the room text, the ambient)
export function crabsOn(z: ZoneDO, roomId: string): EventState["phase"] {
  const p = phaseOf(z, "crabs");
  if (p === "idle") return p;
  if (p === "telegraph") return z.world!.rooms.get(roomId)?.region === "crossing" ? p : "idle";
  return crabGround(z).has(roomId) ? p : "idle";
}

// A crab on the march goes for anyone it shares a room with (ai.ts reads this
// on your entry and on its arrival). Once the march turns it only wants the sea.
export function crabMarching(z: ZoneDO, creature: { marching?: string }): boolean {
  return !!creature.marching && phaseOf(z, "crabs") === "active";
}

function crabTo(z: ZoneDO): string {
  const ground = [...crabGround(z)];
  return ground[randInt(0, ground.length - 1)];
}

function crabWave(z: ZoneDO, st: EventState, now: number): void {
  const ids = held(st);
  const shores = crabShores(z);
  if (!shores.length) return;
  for (let i = 0; i < CRAB_WAVE && ids.length < CRAB_HORDE; i++) {
    const shore = shores[randInt(0, shores.length - 1)];
    const id = hatch(z, chance(CRAB_DEVIL_ODDS) ? "devil-crab" : "wrack-crab", shore, now, CRAB_STRIDE);
    if (!id) continue;
    const c = z.creatures.get(id)!;
    c.marching = shore;
    c.walkingTo = crabTo(z);
    ids.push(id);
  }
  hold(st, ids);
  st.moveAt = ids.length < CRAB_HORDE ? now + CRAB_WAVE_MS : undefined; // the next lot up out of the sea
}

export async function tickCrabs(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("crabs");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("crabs", st); }
  const inCrossing = (roomId: string) => z.world!.rooms.get(roomId)?.region === "crossing";
  const onGround = (roomId: string) => crabGround(z).has(roomId);

  // THEY KEEP WALKING. Each crab is pointed at a room of the march's ground and,
  // arriving, is pointed at another; when the march turns, each is pointed home.
  if (st.phase === "active" || st.phase === "aftermath") {
    if (st.phase === "active" && st.moveAt && now >= st.moveAt) crabWave(z, st, now);
    for (const id of held(st)) {
      const c = z.creatures.get(id);
      if (!c || !c.marching || c.target || (c.eatingIn === c.roomId && (c.eatingUntil ?? 0) > now)) continue; // a crab at a meal finishes it
      if (st.phase === "aftermath") c.walkingTo = c.roomId === c.marching ? undefined : c.marching;
      else if (!c.walkingTo) c.walkingTo = crabTo(z);
      if (c.walkingTo) c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(CRAB_STRIDE[0], CRAB_STRIDE[1]));
    }
  }

  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + CRAB_TELEGRAPH_MS;
      feedWhere(z, inCrossing, "Out on the strand the weed starts to click, in one place and then in a hundred, and it does not stop.");
      z.roomFeedBands(new Set(["road"]), "Every gull on the coast has gone down to the shore at once, screaming, and stayed there.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + CRAB_ACTIVE_MS;
      st.data = undefined;
      crabWave(z, st, now);
      if (!held(st).length) { st.phase = "idle"; st.until = NEVER; st.moveAt = undefined; break; }
      feedWhere(z, inCrossing, "The crabs are coming up out of the sea. Not some of them. All of them, sideways, over the weed and the stones, and they are coming inland.");
      z.roomFeedBands(new Set(["road"]), "Word comes up the road from the shore: the crabs are out of the sea, the whole coast of them, and they are on the road.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + CRAB_RETREAT_MS;
      st.moveAt = undefined;
      feedWhere(z, onGround, "The march turns. Every crab on the move stops where it is, and then they are all going back the way they came, toward the water.");
      break;
    }
    case "aftermath": {
      // What is still out goes into the water and the weed. A crab somebody
      // killed is not here to take back, and the world keeps that.
      const left = new Set<string>();
      for (const id of held(st)) { const c = z.creatures.get(id); if (c) left.add(c.roomId); }
      recall(z, held(st));
      for (const roomId of left) z.roomFeed(roomId, "The last of the crabs go down into the weed and the water, and are gone.", undefined, false, "evt");
      feedWhere(z, onGround, "The ground is still again. The crabs have gone back to the sea.");
      st.data = undefined;
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- THE WOODWARD WALKS (wood) ----
async function tickWalk(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("walk");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("walk", st); }
  // While he walks, he strides. A patrol's pace is slow; this is not a patrol.
  // ...AND HIS DEATH ENDS IT (2026-12-01 audit): he was looked for only before
  // the walk began, so a woodward killed mid-walk still had the wood announce
  // him walking and then "gone back to the middle of it".
  if ((st.phase === "telegraph" || st.phase === "active")
      && ![...z.creatures.values()].some((c) => c.templateId === WOODWARD_TMPL)) {
    st.phase = "idle";
    st.until = NEVER;
    return;
  }
  if (st.phase === "active") {
    for (const c of z.creatures.values()) {
      if (c.templateId !== WOODWARD_TMPL) continue;
      if (c.nextWanderAt > now + WALK_STRIDE_MAX_MS) {
        c.nextWanderAt = now + randInt(WALK_STRIDE_MIN_MS, WALK_STRIDE_MAX_MS);
      }
    }
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      // No woodward standing, no walk. He is not conjured for this.
      if (![...z.creatures.values()].some((c) => c.templateId === WOODWARD_TMPL)) { st.until = NEVER; break; }
      st.phase = "telegraph";
      st.until = now + WALK_TELEGRAPH_MS;
      z.roomFeedBands(new Set(["wood"]), "The wood goes wrong all at once — birds up off every ride, and something big moving out from the middle of it that has not moved in a long while.", "evt", true, "birds");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(WALK_ACTIVE_MIN_MS, WALK_ACTIVE_MAX_MS);
      z.roomFeedBands(new Set(["wood"]), "He is not where he was. Whatever the maze was keeping in its middle is walking it end to end.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + WALK_AFTERMATH_MS;
      z.roomFeedBands(new Set(["wood"]), "The wood settles, one ride at a time. Something has gone back to the middle of it.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE QUIET (wood) ----
async function tickQuiet(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("quiet");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("quiet", st); }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + QUIET_TELEGRAPH_MS;
      z.roomFeedBands(new Set(["wood"]), "The birds stop. Not one at a time — all of them, together, and the silence they leave has an edge on it.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(QUIET_ACTIVE_MIN_MS, QUIET_ACTIVE_MAX_MS);
      z.roomFeedBands(new Set(["wood"]), "Nothing moves in the whole wood. You can hear your own gear from further away than you would like.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + QUIET_AFTERMATH_MS;
      z.roomFeedBands(new Set(["wood"]), "A wood pigeon goes off somewhere, clattering, and the wood remembers how to make noise.", "evt", true, "pigeon");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE PACK COMES IN (dens) ----
// It has a HEAD. Kill it and the pack breaks and the arc ends early: an event
// with a move in it, and the one place in the world where clearing a room
// changes the weather.
async function tickPack(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("pack");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("pack", st); }
  if (st.phase === "active") {
    const ids = held(st);
    const headId = ids[0];
    if (headId && !z.creatures.get(headId)) {
      // Somebody put the head down. The rest go.
      recall(z, ids.slice(1));
      st.data = undefined;
      st.phase = "aftermath";
      st.until = now + PACK_AFTERMATH_MS;
      z.roomFeedBands(new Set(["den"]), "The pack comes apart the moment the big one goes down — dogs breaking for the Waste in every direction, and nothing left on the ground but what you did to it.", "evt", true, "dogs");
      return;
    }
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + PACK_TELEGRAPH_MS;
      z.roomFeedBands(new Set(["den"]), "Dogs, out on the Waste, a long way off and getting closer — a lot of them, and none of them hunting anything they have found yet.", "evt", true, "dogs");
      break;
    }
    case "telegraph": {
      const rooms = bandRooms(z, "den");
      if (!rooms.length) { st.phase = "idle"; st.until = NEVER; break; }
      // The head first: its id is the one held at the front, because everything
      // this arc does afterwards is measured against whether it is still alive.
      const headTmpl = chance(PACK_HEAD_ODDS) ? pick(PACK_HEADS_BAD) : PACK_HEAD;
      const ids: (string | null)[] = [hatch(z, headTmpl, pick(rooms), now, [25_000, 60_000])];
      for (let i = 0; i < PACK_DOGS; i++) ids.push(hatch(z, PACK_DOG, pick(rooms), now, [20_000, 50_000]));
      for (let i = 0; i < PACK_WOLVES; i++) ids.push(hatch(z, PACK_WOLF, pick(rooms), now, [20_000, 50_000]));
      for (let i = 0; i < PACK_HYENAS; i++) ids.push(hatch(z, PACK_HYENA, pick(rooms), now, [30_000, 70_000]));
      hold(st, ids);
      st.phase = "active";
      st.until = now + randInt(PACK_ACTIVE_MIN_MS, PACK_ACTIVE_MAX_MS);
      const headName = z.world!.mobTemplates.get(headTmpl)?.name ?? "something at the head of them";
      z.roomFeedBands(new Set(["den"]), `They are in among the houses. ${headName[0].toUpperCase()}${headName.slice(1)} is at the head of it, and the rest read off it.`, "evt", true, "dogs");
      // If you LIVE here you are owed the specific: you would know the sound.
      for (const s of z.sessions.values()) {
        if (z.regionOf(s.roomId) === "den") continue; // they can hear it themselves
        const mine = den.myDen(z, s.pubkey);
        if (mine && z.world!.rooms.get(mine.roomId)?.region === "den") {
          z.send(s, `Word travels the way it does out here: there are dogs in the houses at ${z.world!.rooms.get(mine.roomId)!.name}, and ${headName} at the head of them. Your door is out there.`, "evt");
        }
      }
      break;
    }
    case "active": {
      recall(z, held(st));
      st.data = undefined;
      st.phase = "aftermath";
      st.until = now + PACK_AFTERMATH_MS;
      z.roomFeedBands(new Set(["den"]), "Whatever the dogs came for, they have stopped looking for it here. They go off west in a loose string and the ground is quiet again.", "evt");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- THE FEVER (dens, and the two hamlets) ----
// Each of the three graves keeps a fever of its own on its own clock (rome,
// 2026-11-04), so one, two or all three can be up at once: one tick apiece.
export async function tickFever(z: ZoneDO, now: number): Promise<void> {
  for (const graves of Object.keys(FEVER_GRAVES)) if (FEVER_RISES(graves).some((r) => z.world!.rooms.has(r))) tickOneFever(z, now, graves);
}
function tickOneFever(z: ZoneDO, now: number, graves: string): void {
  const key = FEVER_GRAVES[graves]!.key, bands = feverBandsOf(graves);
  let st = z.events.get(key);
  if (!st) { st = { phase: "idle", until: now + randInt(FEVER_FIRST_MIN_MS, FEVER_FIRST_MAX_MS) }; z.events.set(key, st); }
  // A save from when the roll owned it has it parked forever: give it its clock.
  if (st.phase === "idle" && st.until >= NEVER) st.until = now + randInt(FEVER_FIRST_MIN_MS, FEVER_FIRST_MAX_MS);
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + FEVER_TELEGRAPH_MS;
      // THE GRAVES EDGE (the depth audit, 2026-08-29): the fever is "wind off
      // the graves" and the wake is the graves answering. A fever beginning
      // loads the warrens' die — bias, never a trigger.
      chargeBand(z, "warrens", "wake");
      z.roomFeedBands(bands, "The wind turns and comes off the graves, and it is warm, and it is wrong. Everything on this ground smells faintly of the pit.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + randInt(FEVER_ACTIVE_MIN_MS, FEVER_ACTIVE_MAX_MS);
      st.data = String(now + FEVER_RAT_HOLD_MS); // the latest the rat can hold it
      st.onAt = now; st.liftedAt = undefined;   // the cough builds from here (feverCoughs)
      st.where = pick(FEVER_RISES(graves).filter((r) => z.world!.rooms.has(r))); // where its rat comes up
      z.roomFeedBands(bands, FEVER_GRAVES[graves]!.rise ?? "It settles over the whole ground. Sleep will not take, food does you no good, and a dressing may as well be a rag. Out in the old village, among the graves, something is digging its way up.", "evt");
      feverrat.comes(z, now, st.where);
      chronicle.fever(z, st.where, false);
      break;
    }
    case "active": {
      // THE RAT HOLDS IT: while this graves' rat lives its fever does not lift,
      // until its long course runs out and it goes back down (feverrat.ts). A
      // rat in a fight is not sent back mid-fight: look again in a minute.
      if (feverrat.rat(z, graves) && (now < Number(st.data ?? 0) || !feverrat.goesBack(z, graves))) {
        st.until = now + 60_000;
        break;
      }
      st.data = undefined;
      st.phase = "aftermath";
      st.until = now + FEVER_AFTERMATH_MS;
      st.liftedAt = now;   // and the cough fades from here
      z.roomFeedBands(bands, "The wind comes round again, cold and clean, and the ground lets go of it.", "evt");
      chronicle.fever(z, feverRoom(z, graves), true);
      break;
    }
    // ...and its clock starts again for the next one.
    case "aftermath": { st.phase = "idle"; st.until = now + randInt(FEVER_EVERY_MIN_MS, FEVER_EVERY_MAX_MS); break; }
  }
}

// BIASES, not triggers (the law at the top of this file). Other arcs load the
// die here — a settled rain banks water (spate, fever), a massacre stirs the
// dead (wake) — and the next roll with that band free draws the named arc,
// then the charge is spent. band -> arc id.
//
// KEPT IN z.events, NOT IN A MODULE-LEVEL OBJECT, because of the timescales
// involved. A charge is laid the moment a rain settles and cashed at the NEXT
// ROLL, which is hours away; module state does not survive a deploy or a DO
// eviction, and this world ships several times a day. A bank that empties every
// time we push is a bank that is empty whenever anybody looks in it — the
// feature would have read as never firing rather than as firing rarely.
//
// z.events is in the sim blob (simstore's key list), so a charge laid before a
// deploy is still there after it. The `charge:` keys are inert to everything
// else: bandsBusy walks POOL, and phaseOf is looked up by arc id, so nothing
// mistakes a charge for a running arc.
const CHARGE_PREFIX = "charge:";
function chargeBand(z: ZoneDO, band: string, arcId: string): void {
  z.events.set(CHARGE_PREFIX + band, { phase: "idle", until: NEVER, data: arcId });
}

// ---- the roll (the world's dice) ----
// One clock, one die: every few hours it picks ONE arc from the pool and
// starts it. The tick only runs with an audience, so a roll slept long past
// simply happened unobserved — the next lands mid-cycle, never login-o'clock.
function tickRoll(z: ZoneDO, now: number): void {
  let st = z.events.get("roll");
  if (!st) {
    st = { phase: "idle", until: now + randInt(ROLL_FIRST_MIN_MS, ROLL_FIRST_MAX_MS) };
    z.events.set("roll", st);
    // Older saves gave each arc its own clock; park any idle ones — the roll
    // owns the sky now. (The bell re-anchors to its hours the same way.)
    for (const [id] of POOL) {
      const ev = z.events.get(id);
      if (ev && ev.phase === "idle") ev.until = NEVER;
    }
    const bell = z.events.get("bell");
    if (bell && bell.phase === "idle") z.events.delete("bell");
  }
  if (now < st.until) return;
  if (now - st.until > ROLL_GRACE_MS) {
    st.until = now + randInt(ROLL_MISSED_MIN_MS, ROLL_MISSED_MAX_MS);
    return;
  }
  st.until = now + randInt(ROLL_EVERY_MIN_MS, ROLL_EVERY_MAX_MS);
  // One thing at a time PER GROUND. The bell and the tide still stop the world
  // — they are the two arcs that are events in the whole keep's life rather than
  // weather on one band. Everything else only has to find its own ground free,
  // and if nothing's ground is free this roll passes: quiet is a result too.
  if (phaseOf(z, "bell") !== "idle" || phaseOf(z, "tide") !== "idle") return;
  const busy = bandsBusy(z);
  // A charged band draws its arc the next roll it is free (bias, not trigger).
  for (const [key, held] of z.events) {
    if (!key.startsWith(CHARGE_PREFIX) || !held.data) continue;
    const band = key.slice(CHARGE_PREFIX.length);
    if (busy.any || busy.bands.has(band)) continue; // band busy — the charge waits
    const arcId = held.data;
    z.events.delete(key);
    const ev = z.events.get(arcId) ?? { phase: "idle" as const, until: 0 };
    ev.phase = "idle";
    ev.until = now;
    z.events.set(arcId, ev);
    return;
  }
  const open = POOL.filter(([, , band]) => band === ANY ? (!busy.any && !busy.bands.size) : (!busy.any && !band.split("+").some((b) => busy.bands.has(b))));
  if (!open.length) return;
  const odds = (id: string, w: number): number => id === "market" ? w * town.marketOdds(z) : w; // a busy town has them oftener (town.ts)
  const total = open.reduce((sum, [id, w]) => sum + odds(id, w), 0);
  let n = randInt(1, total);
  let picked = open[0][0];
  for (const [id, w] of open) {
    n -= odds(id, w);
    if (n <= 0) { picked = id; break; }
  }
  const ev = z.events.get(picked) ?? { phase: "idle" as const, until: 0 };
  ev.phase = "idle";
  ev.until = now; // its ticker fires the telegraph this very tick
  z.events.set(picked, ev);
}

// ---- the sky's roll ----
// Every SKY_ROLL_MIN..MAX it looks up and draws a weather that is not already on
// (or "clear", and the dry spell goes on), and places it on open ground. The bell and the tide do not stop the
// weather - nothing in the keep stops the rain. Slept past, it lands mid-cycle
// like the world's roll, never on login.
function tickSkyRoll(z: ZoneDO, now: number): void {
  let st = z.events.get("skyroll");
  if (!st) {
    st = { phase: "idle", until: now + randInt(ROLL_FIRST_MIN_MS, ROLL_FIRST_MAX_MS) };
    z.events.set("skyroll", st);
  }
  if (now < st.until) return;
  if (now - st.until > ROLL_GRACE_MS) {
    st.until = now + randInt(ROLL_MISSED_MIN_MS, ROLL_MISSED_MAX_MS);
    return;
  }
  st.until = now + randInt(SKY_ROLL_MIN_MS, SKY_ROLL_MAX_MS);
  // Any weather not already on can be drawn, onto ground no other weather is
  // over: rain on the mountain and fog on the crossing, but never both on one.
  const draw = SKY.filter(([id]) => id === "clear" || phaseOf(z, id) === "idle");
  const total = draw.reduce((sum, [, w]) => sum + w, 0);
  let n = randInt(1, total), picked = draw[0][0];
  for (const [id, w] of draw) { n -= w; if (n <= 0) { picked = id; break; } }
  if (picked === "clear") return;
  const bands = wxPlace(z);
  if (!bands.length) return; // every ground already has its weather
  const ev = z.events.get(picked) ?? { phase: "idle" as const, until: 0 };
  ev.phase = "idle";
  ev.until = now; // its ticker fires the telegraph this very tick
  ev.bands = bands;
  if (picked === "rain") ev.since = Object.fromEntries(bands.map((b) => [b, now + RAIN_TELEGRAPH_MS]));
  z.events.set(picked, ev);
}

// LIGHTNING (see zone-data). When the next bolt is due is held per world, in
// memory: a restart mid-storm just rolls a fresh gap, which nobody can tell.
// STILL HERE? The weather that has no set length rolls this every step: if it
// holds, it books the next roll and the caller stays where it is.
function weatherHolds(z: ZoneDO, id: string, st: EventState, now: number, endOdds: number): boolean {
  if (chance(endOdds)) return false;
  st.until = now + WEATHER_STEP_MS;
  wxMove(z, id, st, now);
  return true;
}

// ---- THE STORM (see zone-data: STORM_*) ----
// One cell at a time, over one ground (bands[0]). Its phases are its life:
// telegraph = building (thunder only), active = the peak (the bolts),
// aftermath = fading (the bolts few and far between). moveAt is when it next
// rolls to drift. When the next bolt or rumble is due is held per world in
// memory: a restart mid-storm just rolls a fresh gap, which nobody can tell.
const nextBolt = new WeakMap<ZoneDO, number>();
// How long until the next bolt: close behind this one, or a long lull. Fading,
// it is only ever the lull.
function boltGap(fading = false): number {
  return !fading && chance(LIGHTNING_BURST_ODDS)
    ? randInt(LIGHTNING_BURST_MIN_MS, LIGHTNING_BURST_MAX_MS)
    : randInt(LIGHTNING_LULL_MIN_MS, LIGHTNING_LULL_MAX_MS);
}
// Is the rain over this ground right now?
function rainOn(z: ZoneDO, band: string): boolean {
  const r = z.events.get("rain");
  return !!r && r.phase === "active" && (!r.bands || r.bands.includes(band));
}
// How many grounds away each ground is from this one, along the open ground.
function groundsFrom(z: ZoneDO, band: string): Map<string, number> {
  const { next } = weatherGrounds(z);
  const dist = new Map<string, number>([[band, 0]]);
  const queue = [band];
  for (let i = 0; i < queue.length; i++) {
    for (const b of next.get(queue[i]) ?? []) {
      if (dist.has(b)) continue;
      dist.set(b, dist.get(queue[i])! + 1);
      queue.push(b);
    }
  }
  return dist;
}
// The open rooms of a ground, the places a bolt can come down. The map does not move.
const openOf = new WeakMap<ZoneDO, Map<string, string[]>>();
function openRooms(z: ZoneDO, band: string): string[] {
  let m = openOf.get(z);
  if (!m) {
    m = new Map();
    for (const roomId of OUTDOOR_ROOMS) {
      if (!z.world!.rooms.has(roomId)) continue;
      const b = wxGround(z, roomId);
      if (!m.has(b)) m.set(b, []);
      m.get(b)!.push(roomId);
    }
    openOf.set(z, m);
  }
  return m.get(band) ?? [];
}
// Under the open sky (the picture may still roof it: the page decides the flash).
function underSky(z: ZoneDO, s: Session): boolean {
  return !z.outOfWorld(s) && !z.inDen?.has(s.pubkey) && OUTDOOR_ROOMS.has(s.roomId);
}
// A STORM IS BORN, now and then, out of the rain over one of its grounds.
function stormMaybe(z: ZoneDO, rain: EventState, now: number): void {
  if (phaseOf(z, "storm") !== "idle") return;
  if (!chance(rain.data === "settled" ? STORM_SETTLED_ODDS : STORM_SHOWER_ODDS)) return;
  const wet = (rain.bands ?? weatherGrounds(z).bands).filter((b) => openRooms(z, b).length);
  if (!wet.length) return;
  const band = wet[Math.floor(Math.random() * wet.length)];
  z.events.set("storm", { phase: "telegraph", until: now + randInt(STORM_BUILD_MIN_MS, STORM_BUILD_MAX_MS), bands: [band], moveAt: now + RAIN_STEP_MS });
  nextBolt.set(z, now + randInt(15_000, 60_000));
  stormSays(z, band, "The air under the rain goes close and heavy, and somewhere up in the cloud the thunder starts to mutter.");
}
// A storm's own lines go to the open ground it is over.
function stormSays(z: ZoneDO, band: string, line: string): void {
  feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === band, line);
}
async function tickStorm(z: ZoneDO, now: number): Promise<void> {
  const st = z.events.get("storm");
  if (!st || st.phase === "idle" || !st.bands?.length) { nextBolt.delete(z); return; }
  let band = st.bands[0];
  // THE RAIN UNDER IT STOPS, and so does it - quickly, not on its own clock.
  if (!rainOn(z, band) && st.phase !== "aftermath") {
    st.phase = "aftermath";
    st.until = Math.min(st.until, now + STORM_RAINLESS_FADE_MS);
    stormSays(z, band, "The thunder draws off with the rain, and comes less often, and longer after each flash.");
  }
  // IT MOVES, now and then, onto raining ground next door.
  if (now >= (st.moveAt ?? 0)) {
    st.moveAt = now + RAIN_STEP_MS;
    const near = [...(weatherGrounds(z).next.get(band) ?? [])].filter((b) => rainOn(z, b) && openRooms(z, b).length);
    if (near.length && chance(STORM_MOVE_ODDS)) {
      const to = near[Math.floor(Math.random() * near.length)];
      stormSays(z, band, "The thunder moves off toward somewhere else, and each flash comes a longer count before it.");
      st.bands = [to];
      band = to;
      stormSays(z, band, "Thunder comes on from somewhere else, nearer with every roll, and the light under the rain starts to jump.");
    }
  }
  if (now >= st.until) {
    switch (st.phase) {
      case "telegraph":
        st.phase = "active";
        st.until = now + randInt(STORM_PEAK_MIN_MS, STORM_PEAK_MAX_MS);
        nextBolt.set(z, now + randInt(2000, 10_000));
        stormSays(z, band, "The storm breaks overhead: the sky goes white, and white again, and the thunder is right on top of it.");
        break;
      case "active":
        st.phase = "aftermath";
        st.until = now + randInt(STORM_FADE_MIN_MS, STORM_FADE_MAX_MS);
        stormSays(z, band, "The thunder draws off, and comes less often, and longer after each flash.");
        break;
      default:
        stormSays(z, band, "The last of the thunder grumbles away to nothing, and there is only the sound of the water.");
        z.events.set("storm", { phase: "idle", until: NEVER });
        nextBolt.delete(z);
        return;
    }
  }
  const due = nextBolt.get(z);
  if (due === undefined) { nextBolt.set(z, now + (st.phase === "telegraph" ? randInt(STORM_RUMBLE_MIN_MS, STORM_RUMBLE_MAX_MS) : boltGap(st.phase === "aftermath"))); return; }
  if (now < due) return;
  if (st.phase === "telegraph") {
    nextBolt.set(z, now + randInt(STORM_RUMBLE_MIN_MS, STORM_RUMBLE_MAX_MS));
    stormRumble(z, band);
    return;
  }
  nextBolt.set(z, now + boltGap(st.phase === "aftermath"));
  await stormBolt(z, band, now);
}
// THE BOLT SCATTERS WHAT IT LANDS AMONG (LIGHTNING_SPOOK_MS): woken, off
// within seconds by the same legs any fright uses, and shy of the room after.
function lightningSpooks(z: ZoneDO, roomId: string, now: number): void {
  for (const c of z.creatures.values()) {
    if (c.roomId !== roomId || c.target) continue;
    const id = c.templateId;
    if (SENTINELS.has(id) || ROOTED.has(id) || DROWNERS.has(id) || GUARDIANS.has(id) || BROODERS.has(id) || HOLLOW.has(id)) continue;
    if (z.world!.mobTemplates.get(id)?.is_boss) continue;
    hazards.flee(c, roomId, now, LIGHTNING_SPOOK_MS); // the same flight every hazard sends an animal on (hazards.ts)
  }
}
// THUNDER WITH NOTHING SEEN: the storm building, heard out to two grounds away.
function stormRumble(z: ZoneDO, band: string): void {
  const dist = groundsFrom(z, band);
  for (const s of z.sessions.values()) {
    const d = dist.get(wxGround(z, s.roomId));
    if (d === undefined || d > 2 || !underSky(z, s)) continue;
    try { s.ws.send(JSON.stringify({ v: 0, t: "rumble" })); } catch {}
  }
}
// A BOLT COMES DOWN in one open room of the storm's ground. d on the frame is
// how far you are from it: 0 the same room, 1 the same ground, 2 the ground
// next door (a dim flicker, the thunder long after); two grounds off it is a
// "rumble" and nothing seen. Under a roof it is the thunder alone, out to the
// next ground, with the same d.
export async function stormBolt(z: ZoneDO, band: string, now: number): Promise<void> {
  const rooms = openRooms(z, band);
  if (!rooms.length) return;
  // WHO IT TAKES, if anyone: everyone out under this ground carries the odds,
  // and steel worn draws it. Whoever it takes is where it came down.
  const pull = new Map<string, number>();
  let struck: Session | null = null;
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || !underSky(z, s) || wxGround(z, s.roomId) !== band) continue;
    const draw = 1 + z.wornSteelWeight(s) * LIGHTNING_STEEL_ODDS_PER_KG;
    pull.set(s.roomId, (pull.get(s.roomId) ?? 0) + draw - 1);
    if (!struck && chance(LIGHTNING_STRIKE_ODDS * draw)) struck = s;
  }
  // ...and if no one, WHERE IT COMES DOWN: any open room of the ground, pulled
  // toward the steel standing in one.
  // ...and if no one, an animal out on this ground, at the odds of a person with no steel on them (1.3).
  let beast: Creature | undefined;
  if (!struck) {
    find: for (const r of rooms) for (const c of z.creaturesInRoom(r)) {
      if (!hazards.spared(z, c) && chance(LIGHTNING_STRIKE_ODDS)) { beast = c; break find; }
    }
  }
  let at = struck ? struck.roomId : beast ? beast.roomId : rooms[rooms.length - 1];
  if (!struck && !beast) {
    let total = rooms.length;
    for (const w of pull.values()) total += w;
    let roll = Math.random() * total;
    for (const r of rooms) { roll -= 1 + (pull.get(r) ?? 0); if (roll <= 0) { at = r; break; } }
  }
  lightningSpooks(z, at, now);
  const dist = groundsFrom(z, band);
  let saidHere = false;
  if (beast) {
    beast.hp = Math.max(1, beast.hp - LIGHTNING_BURN); // never kills, as it never kills a person with no steel on
    const name = z.world!.mobTemplates.get(beast.templateId)?.name ?? "something";
    if ([...z.sessions.values()].some((s) => s.roomId === at && underSky(z, s))) {
      z.roomFeed(at, `Lightning comes down on ${name}, and the crack of it is the loudest thing you have ever heard.${hazards.staysPut(beast.templateId) ? "" : " It is up again and running before the light has gone."}`, undefined, false, "evt"); // a brooder keeps her nest, the drowned their water
      saidHere = true;
    }
  }
  for (const s of [...z.sessions.values()]) {
    const d = dist.get(wxGround(z, s.roomId));
    if (d === undefined) continue; // off the open ground altogether: under the hill
    if (!underSky(z, s)) {
      // UNDER A ROOF THE THUNDER STILL REACHES YOU, out to the next ground: no
      // flash and no strike. Not underground: the keep, the deep and the
      // warrens are too far down for weather of any kind, and so are the rooms cut
      // into the ground elsewhere: Godleave's streets, the quarry's mine.
      if (d <= 1 && SURFACE_BANDS.has(z.bandOf(s.roomId)) && !HOLLOW_ROOMS.has(s.roomId)) {
        const rain = d === 0 && rainOn(z, band) ? 1 : undefined; // whether the words may speak of it: the last of a storm outlives its rain
        try { s.ws.send(JSON.stringify({ v: 0, t: "thunder", d: d + 1, rain })); } catch {}
      }
      continue;
    }
    if (d >= 2) {
      if (d === 2) { try { s.ws.send(JSON.stringify({ v: 0, t: "rumble" })); } catch {} }
      continue;
    }
    if (s.roomId !== at) { try { s.ws.send(JSON.stringify({ v: 0, t: "bolt", d: d === 0 ? 1 : 2 })); } catch {} continue; }
    // IT CAME DOWN WHERE YOU STAND, and on you.
    if (s === struck) {
      const steel = z.wornSteelWeight(s);
      try { s.ws.send(JSON.stringify({ v: 0, t: "bolt", hit: true, d: 0 })); } catch {}
      z.roomFeed(s.roomId, `Lightning comes down on ${s.name}, and the crack of it is the loudest thing you have ever heard.`, s.pubkey, false);
      saidHere = true;
      const burn = LIGHTNING_BURN + Math.round(steel * LIGHTNING_STEEL_BURN_PER_KG);
      if (steel > 0 && s.hp - burn <= 0) {
        s.hp = 0;
        z.send(s, "The world goes white. The bolt comes down through the steel on you, and there is nothing left to feel it.", "death big");
        await z.onPlayerDeath(s, null);
        continue;
      }
      s.hp = Math.max(1, s.hp - burn);
      z.send(s, steel > 0
        ? `The world goes white and the steel on you burns. You are on your back in the mud with no memory of falling, your ears ringing, and the rain still coming down. [${hpLabel(s.hp, s.maxHp)}]`
        : `The world goes white. You are on your back in the mud with no memory of falling, every hair on you standing, the rain coming down into your open eyes. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin big");
      z.sendStatus(s);
      continue;
    }
    try { s.ws.send(JSON.stringify({ v: 0, t: "bolt", d: 0 })); } catch {}
  }
  // A bolt down in your own room is news, said once to everyone standing there.
  if (!saidHere && [...z.sessions.values()].some((s) => s.roomId === at && underSky(z, s))) {
    z.roomFeed(at, pick([
      "Lightning comes down a stone's throw from you, and the crack of it is inside your head before the light has gone.",
      "The bolt comes down right here - white, and the smell of it, and the ground jumping under your feet.",
      "Lightning strikes so close the thunder and the flash are one thing, and your ears ring with it.",
    ]), undefined, false, "evt");
  }
}

// Standing water (the ford, the fen, the wood's marsh) bites a wanderer who is
// out in it: not behind the gate's door, not in their den, not dead, and only
// once every WATER_TOLL_MS, whatever the tick's speed.
export function waterBites(z: ZoneDO, s: Session, now: number): boolean {
  if (z.outOfWorld(s) || z.inDen?.has(s.pubkey) || s.hp <= 0) return false;
  if (now - (s.waterTollAt ?? 0) < WATER_TOLL_MS) return false;
  s.waterTollAt = now;
  return true;
}

async function tickRain(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("rain");
  if (!st) {
    st = { phase: "idle", until: NEVER }; // the roll brings the weather
    z.events.set("rain", st);
  }
  // THE FORD BITE works while the settled rain stands (the sea and spate
  // shape): the rain has the low crossings up, and they cost to wade — never a
  // wall, just a toll. The water is to the knee (rome, 2026-12-11): it does not
  // reach the torch in your hand or the pack on your back. It bites on its own clock (WATER_TOLL_MS).
  // ONE PASS (2026-12-19): each wanderer's water is asked once a tick, and the
  // ford and the fen share the one clock, so a fen that is a ford bites once.
  if (st.phase === "active" && st.data === "settled") {
    for (const s of [...z.sessions.values()]) {
      const water = waterHere(z, s.roomId), fen = water.fen; // the one water check (12.1)
      if (!(water.ford || fen || water.marsh) || !waterBites(z, s, now)) continue;
      if (water.ford) {
        s.hp = Math.max(1, s.hp - SPATE_BITE); // a toll, never a wall: it stops at 1, as the fen does (B16)
        z.send(s, pick([
          `The rain has the ford up — brown water to the knee, running, and pushing at you. [${hpLabel(s.hp, s.maxHp)}]`,
          `The ford is a river under this rain, and every step is a guess. [${hpLabel(s.hp, s.maxHp)}]`,
          `Cold water over the gravel, deeper than the name allows. [${hpLabel(s.hp, s.maxHp)}]`,
        ]), "dmgin");
        z.sendStatus(s);
        continue;
      }
      // THE FEN WATER TABLE (5b): the flooded fen is a toll, never a wall — a
      // small bite, and the long way round stays dry. The water is to the KNEE
      // (rome, 2026-12-11): it soaks your legs (cough.weather.inWater) but never
      // reaches the torch in your hand or the pack on your back, as the tide past
      // the waist does.
      s.hp = Math.max(1, s.hp - FEN_BITE);
      z.send(s, fen
        ? `The fen's channels are up — water to the knee, and every short way is drowned under it. [${hpLabel(s.hp, s.maxHp)}]`
        : LOW_LEVELS.has(s.roomId) ? `The river pulls at your legs, brown and cold, and there is no telling what is under it. [${hpLabel(s.hp, s.maxHp)}]`
        : `The standing water is up under the trees — to the knee, black and cold, and every low way is under it. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin");
      z.sendStatus(s);
    }
    // ...and on the animals standing in it, on the same clock (1.3).
    if (hazards.tollDue(z, now, WATER_TOLL_MS)) {
      hazards.hurtAnimals(z, { rooms: waterTollRooms(), water: true, bite: (r) => {
        const w = waterHere(z, r);
        return w.ford ? SPATE_BITE : w.fen || w.marsh ? FEN_BITE : 0;
      }, line: "{a} flounders in the water to the knee and makes for higher ground." }, now);
    }
  }
  await tickStorm(z, now);
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + RAIN_TELEGRAPH_MS;
      // WHICH KIND, decided now rather than when it breaks — so the two minutes
      // of warning are worth something. A shower you shelter out; settled rain
      // you plan around. The sky tells you which, and you get to act on it.
      const settled = chance(RAIN_SETTLED_ODDS);
      st.data = settled ? "settled" : "shower";
      feedWeather(z, "rain", settled
        ? "The whole sky goes one flat colour, edge to edge, and the light dies with it. This is not a shower coming."
        : "The light goes iron-grey. The air smells of rain coming.");
      // The beasts feel it first: everything under the open sky stirs now —
      // their run for cover IS the telegraph (see rainDrives in ai.ts).
      for (const c of z.creatures.values()) {
        if (OUTDOOR_ROOMS.has(c.roomId) && wxCovers(z, "rain", c.roomId)) {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 12_000));
        }
      }
      break;
    }
    case "telegraph": {
      st.phase = "active";
      const settled = st.data === "settled";
      st.until = now + RAIN_STEP_MS; // no length: each step it rolls whether it stops
      feedWeather(z, "rain", settled
        ? "The rain arrives all at once and does not ease — a steady, vertical, settled downpour with no end in the look of it."
        : "The sky opens. Rain comes down in earnest, loud on stone and thorn.");
      for (const s of z.sessions.values()) rainSoaksTorch(z, s);
      stormMaybe(z, st, now); // a shower breaking is the likeliest moment for one
      // Fresh water wakes the still pools: the surface waters forget every
      // angler at once (the storm bite is real, not just faster misses).
      for (const roomId of FISHING_SURFACE) z.fishStock.delete(roomId);
      break;
    }
    case "active": {
      // DOES IT STOP? Rolled every step, at the odds of the rain it is.
      const setIn = st.data === "settled";
      // A STORM BRINGS ITS OWN DOWNPOUR: while it is building or at its height
      // the rain under it does not stop. It is the storm fading that lets it.
      const stormHolds = ["telegraph", "active"].includes(phaseOf(z, "storm"));
      if (stormHolds || !chance(setIn ? RAIN_SETTLED_END_ODDS : RAIN_SHOWER_END_ODDS)) {
        if (!setIn && chance(RAIN_SETS_IN_ODDS)) {
          st.data = "settled";
          feedWeather(z, "rain", "The shower does not pass. The sky behind it is the same flat grey all the way back, and the rain settles in to stay.");
        }
        st.until = now + RAIN_STEP_MS;
        wxMove(z, "rain", st, now);
        stormMaybe(z, st, now);
        break;
      }
      const settled = st.data === "settled";
      // (The settled rain's charges - the beck, the fever - are laid by
      // rainLeaves below, for each ground it was over.)
      st.phase = "aftermath";
      // A long soaking leaves the ground wrong for longer — the mud outlasts
      // the weather that made it, and by more when there was more of it: each
      // ground it was over keeps its own wet spell (rainLeaves), and the storm's
      // own aftermath runs until the longest of them is dry.
      const wet = st.bands ?? weatherGrounds(z).bands;
      const cleared: [string, string | undefined][] = wet.map((b) => [b, rainLeaves(z, st, b, now)]);
      st.until = Math.max(now + RAIN_AFTERMATH_MS, ...wet.map((b) => z.events.get(AFTER_PREFIX + b)?.until ?? 0));
      st.data = undefined; // the kind belonged to that storm; the next one rolls its own
      feedWeather(z, "rain", settled
        ? "The rain thins at last, and stops, and the quiet after it is enormous. Everything underfoot has turned to mud, and it will be mud for a long while."
        : "The rain slackens, and stops. What blood and tracks the ground held have run off into the mud.");
      for (const [b, sky] of cleared) skyClears(z, b, sky);
      // The wash: the open ground forgets — blood, remains, camps, passage —
      // all but what was cut into stone. (The murderer's weather, one day.)
      for (const roomId of OUTDOOR_ROOMS) {
        const held = z.traces.get(roomId);
        if (!held?.length) continue;
        const kept = held.filter((t) => t.kind === "carve");
        if (kept.length) z.traces.set(roomId, kept); else z.traces.delete(roomId);
        // AND THE PICTURE HAS TO HEAR IT. The prose above says the ground has
        // run clean; a body left painted on it would contradict the line the
        // player just read. Only rooms that actually lost something, and the
        // refresh costs nothing where nobody is standing.
        if (kept.length !== held.length) z.refreshRoomCtx(roomId);
      }
      // And the ground drinks: outdoor forage comes back sooner.
      for (const r of z.regrow) {
        if (OUTDOOR_ROOMS.has(r.roomId) && r.at > now) {
          r.at = now + Math.floor((r.at - now) / 2);
        }
      }
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER; // the mud dries; the next sky is the roll's business
      break;
    }
  }
}

// Mud remembers (the aftermath's gift): a print pressed into wet ground reads
// fresh far longer. Called by addTrace — the future-dated stamp is the cheap
// way to say "this one cuts deeper" with the aging the traces already do.
export function mudDeepens(z: ZoneDO, roomId: string, kind: string): number {
  return muddy(z, roomId) && (kind === "passage" || kind === "rest") ? (TRACE_LIFE_MS[kind] ?? 0) : 0;
}

// ---- the bell (keep, SCHEDULED) ----
// Something in the bell-cote rings at the keep's own hours — twice a day,
// near the same times, never to the minute. One warning note hangs; then the
// ringing — ninety seconds where every listener in the keep hears EVERYTHING
// and the vermin bolt for the warrens (which makes a boil likelier in the way
// events are allowed to: bias, never a trigger). Then the worse part: the
// silence after, with the halls still listening.
// THE WATCHMAN RINGS IT (rome, 2026-07-24): nextBellAt still picks roughly
// when, but idle no longer fires on the clock alone — it waits for the last
// watchman's patrol to actually reach the-watch-turret, directly under the
// cote, before it tolls. He loops back to the turret every lap of his route
// (a matter of minutes, not hours), so this is a short wait, not a stall —
// and if he's mid-respawn, it waits for that too. The bell-cote itself STAYS
// off his patrol (PATROLS["last-watchman"], zone-data.ts) — he rings it from
// below, the cote stays the one perch the watch never checks.
// ONE RINGING TO AN HOUR (rome, 2026-11-02: heard it twice in one night). This
// runs again the moment a ringing settles, and it used to roll a fresh jitter
// for the very hour that had just rung: ring twenty minutes early, settle ten
// minutes later, and the same hour rolled again could still lie ahead, so the
// bell rang a second time. A slot whose hour is within one jitter of now has
// either just rung or is too close to be the next one, so it is skipped.
export function nextBellAt(now: number): number {
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  let best = NEVER;
  for (const d of [0, 1, 2]) {
    for (const h of BELL_HOURS_UTC) {
      const slot = day + d * 86_400_000 + h * 3_600_000;
      if (slot <= now + BELL_JITTER_MS) continue;
      const t = slot + randInt(-BELL_JITTER_MS, BELL_JITTER_MS);
      if (t < best) best = t;
    }
  }
  return best;
}

async function tickBell(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("bell");
  if (!st) {
    st = { phase: "idle", until: nextBellAt(now) };
    z.events.set("bell", st);
  }
  if (now < st.until) return;
  const inKeep = (roomId: string) => keepRoom(z, roomId);
  switch (st.phase) {
    case "idle": {
      // Slept past the hour (the tick needs an audience): it rang unobserved.
      if (now - st.until > BELL_GRACE_MS) {
        st.until = nextBellAt(now);
        break;
      }
      // Due, but he isn't at his post yet (mid-route, or mid-respawn) — wait
      // for him. Doesn't burn the grace window; it just checks again next tick.
      const watchman = [...z.creatures.values()].find((c) => c.templateId === "last-watchman");
      if (!watchman || watchman.roomId !== "the-watch-turret") return;
      st.phase = "telegraph";
      st.until = now + BELL_TELEGRAPH_MS;
      // Standing at the source gets its own line — "somewhere above" is a lie
      // if you're the one under the bell (rome, 2026-07-24).
      // AND HEARD INSIDE THE KEEP TOO (rome, 2026-10-25: no bell in the halls).
      // The keep only ever got the line; the sound went to the bands outside
      // its walls, so the one place the bell is law was the one place it was
      // silent.
      feedWhere(z, (roomId) => inKeep(roomId) && roomId !== "the-bell-cote" && roomId !== "the-issue-room", "Somewhere above, a single bell-note rolls through the halls — then silence.", "bell");
      // A fortress bell is heard from the road, and through the floor. It is the
      // one SCHEDULED thing in this world — a player can learn its hours — and
      // until now you could only know that by standing inside the keep for it.
      z.roomFeedBands(KEEP_HEARD_BANDS, "One bell-note comes off the fortress and rolls out over everything, and then nothing.", "evt", true, "bell");
      z.roomFeed("the-bell-cote", "The bell shudders under your hand before it even sounds — one note, so close it isn't sound anymore, just impact.", undefined, false, "evt", undefined, undefined, "bell");
      z.roomFeed("the-issue-room", "The note comes down through the stone and every racked blade in the room answers it at once, one thin hum out of two hundred edges. The dust stands up off them.", undefined, false, "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + BELL_ACTIVE_MS;
      feedWhere(z, (roomId) => inKeep(roomId) && roomId !== "the-bell-cote" && roomId !== "the-issue-room", "The bell begins to RING — over and over, iron on iron, and the keep is waking around you.", "bells");
      z.roomFeedBands(KEEP_HEARD_BANDS, "The fortress bell is RINGING — on and on, iron on iron, and whatever is inside those walls is waking to it.", "evt", true, "bells");
      z.roomFeed("the-bell-cote", "The bell is RINGING inches from you — iron on iron, filling your skull, drowning every other sense you have.", undefined, false, "evt", undefined, undefined, "bells");
      z.roomFeed("the-issue-room", "The bell is RINGING, a long way up and coming down through every stone of the fortress into this room. The racks sing with it. This is the sound they were stacked here for, and it is two centuries late.", undefined, false, "evt", undefined, undefined, "bells");
      // Everything under the keep's roof stirs at once; the rats are already
      // running for the earth (see bellDrivesRats) — and a warren full of
      // bolted rats is a warren nearer to boiling over. The bell loads the
      // warrens' die, which is the file's own old promise finally kept:
      // bias, never a trigger.
      chargeBand(z, "warrens", "boil");
      for (const c of z.creatures.values()) {
        if (keepRoom(z, c.roomId)) {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 10_000));
        }
      }
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + BELL_AFTERMATH_MS;
      feedWhere(z, (roomId) => inKeep(roomId) && roomId !== "the-bell-cote" && roomId !== "the-issue-room", "The bell stops. The silence after is worse — the halls are still listening.");
      z.roomFeedBands(KEEP_HEARD_BANDS, "The bell stops. The fortress goes back to being quiet, which is worse.", "evt");
      z.roomFeed("the-bell-cote", "The bell goes still under your palm — the ringing's out of the air, but not out of your bones yet.", undefined, false, "evt");
      z.roomFeed("the-issue-room", "The note goes out of the stone and the dust settles back onto the racks. The room is still, and every weapon in it is listening for the next one.", undefined, false, "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = nextBellAt(now);
      break;
    }
  }
}

// ---- the boil (warrens) ----
// A den overflows: the squeaking swells, then a tide of rats pours room to
// room down one corridor — a moving hazard you stand aside from (it bites
// what it flows around; flee, climb, or bleed). Creatures scatter ahead of
// it; brood-mothers and sentinels hold their posts and let it break around
// them. It gnaws its path clean and is gone.
async function tickBoil(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("boil");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("boil", st);
  }
  const inWarrens = (roomId: string) => WARRENS_ROOMS.has(roomId);
  // The tide moves on its own clock while active — steps happen mid-phase.
  if (st.phase === "active" && now >= boilStepAt && boilIdx >= 0) {
    const leaving = boilPath[boilIdx];
    boilIdx += 1;
    if (boilIdx >= boilPath.length) {
      // The tide spends itself: straight to aftermath.
      boilIdx = -1;
      st.phase = "aftermath";
      st.until = now + BOIL_AFTERMATH_MS;
      feedWhere(z, inWarrens, "The squeaking fades, down into the earth. The warrens breathe again.");
      z.roomFeedBands(FORTRESS_BANDS, "The scratching under the floors thins out and goes back down. The warrens have taken their own back.", "evt");
      return;
    }
    const entering = boilPath[boilIdx];
    boilStepAt = now + BOIL_STEP_MS;
    z.roomFeed(leaving, "The rat-tide pours on and is gone, the last of them dragging their tails through the filth.", undefined, false, "evt");
    z.roomFeed(entering, "A tide of rats bursts through — a river of teeth and tails, wall to wall.", undefined, false, "evt");
    z.addTrace(entering, { kind: "scraps", at: now }); // a gnawed path
    // Everything standing there scatters ahead of it (the posted stay posted).
    // The tide of teeth wakes anything dozing in its path.
    for (const c of [...z.creatures.values()]) {
      if (c.roomId !== entering || BROODERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
      const tmpl = z.world!.mobTemplates.get(c.templateId)!;
      if (tmpl.is_boss) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
      c.nextWanderAt = now; // it moves the moment the tick lets it
    }
  }
  // The tide gnaws what stands in it: a point of blood per beat, and the
  // room text says why (see skyClause). Flee or climb clear.
  const tideRoom = boilRoom(z);
  if (tideRoom) {
    for (const s of z.sessions.values()) {
      if (s.roomId !== tideRoom || z.outOfWorld(s) || s.hp <= 0) continue;
      s.hp -= BOIL_BITE;
      if (s.hp <= 0) {
        z.send(s, "The tide takes your feet from under you, and then it simply keeps going, over you.", "death big");
        await z.onPlayerDeath(s, z.world!.mobTemplates.get("rat") ?? null);
        continue;
      }
      z.send(s, `The river of rats breaks around your legs, biting as it goes. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin");
      z.sendStatus(s);
    }
    // ...and on any animal caught in it, the rats' own kind aside (1.3).
    hazards.hurtAnimals(z, { rooms: [tideRoom], bite: (r) => r === tideRoom ? BOIL_BITE : 0, kills: true, spare: (id) => VERMIN.has(id),
      line: "The rats break over {a}, biting as they go.", death: "The rats pull {a} down, and go on over it." }, now);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + BOIL_TELEGRAPH_MS;
      feedWhere(z, inWarrens, "A thin squeaking swells somewhere in the warrens — hundreds of small voices, coming closer.");
      // ...and the rest of the fortress hears it come up through the floors.
      z.roomFeedBands(FORTRESS_BANDS, "Under the floors of the keep something is moving in numbers — a thin scratching that comes up through the stone and does not stop.", "evt", true, "scratch");
      break;
    }
    case "telegraph": {
      // Lay the tide's path: from a random den-country room, a walk through
      // the warrens only (rats don't open doors), as far as it reaches. Never
      // a hideaway — the tide breaks around a sanctuary like everything else.
      const world = z.world!;
      const starts = [...WARRENS_ROOMS].filter((r) => world.rooms.has(r) && !world.safeRooms.has(r));
      const start = starts[randInt(0, starts.length - 1)];
      const path = [start];
      const seen = new Set(path);
      let at = start;
      while (path.length < 7) {
        const steps = (world.exits.get(at) ?? []).filter(
          (e) => !e.key_item && WARRENS_ROOMS.has(e.to_room) && !world.safeRooms.has(e.to_room) && !seen.has(e.to_room),
        );
        if (!steps.length) break;
        at = steps[randInt(0, steps.length - 1)].to_room;
        seen.add(at);
        path.push(at);
      }
      if (path.length < 2) {
        // Nowhere to flow this time; the dens settle back down.
        st.phase = "idle";
        st.until = NEVER;
        break;
      }
      boilPath = path;
      boilIdx = 0;
      boilStepAt = now + BOIL_STEP_MS;
      st.phase = "active";
      st.until = now + BOIL_STEP_MS * (path.length + 2); // a hard ceiling; the tide usually spends itself first
      z.roomFeed(start, "The den mouths open at once and the rats POUR OUT — a tide of them, taking the corridor.", undefined, false, "evt");
      z.roomFeedBands(FORTRESS_BANDS, "The warrens are emptying themselves. Whatever is down there is coming up in a body, and the whole keep can hear it run.", "evt", true, "scratch");
      z.addTrace(start, { kind: "scraps", at: now });
      break;
    }
    case "active": {
      // Ceiling reached with the tide still out: it drains where it stands.
      boilIdx = -1;
      st.phase = "aftermath";
      st.until = now + BOIL_AFTERMATH_MS;
      feedWhere(z, inWarrens, "The squeaking fades, down into the earth. The warrens breathe again.");
      z.roomFeedBands(FORTRESS_BANDS, "The scratching under the floors thins out and goes back down. The warrens have taken their own back.", "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- corpse-wake (warrens) ----
// "The dead don't stay down tonight." Fresh death-litter is the beacon: where
// something fell lately, the warrens' own buried dead pull themselves up
// through the floor — the ground closing over the blood that called them (the
// beacon-trace is consumed; one corpse sends for company once). Whatever rose
// and still stands when the window shuts drops where it is, bones again.
// Camp your killing floor and your kills answer. No fresh dead, no wake.
async function tickWake(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("wake");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("wake", st);
  }
  // MASS DEATH CHARGES THE WAKE (bias, not trigger): enough fresh blood and
  // remains in the warrens, and the next roll with the warrens free draws the
  // wake instead of the boil. A couple of kills is not a massacre; three is —
  // and on the blood moon two is, because the dead's moon has the graves
  // stirring before anyone dies at all (the depth audit, 2026-08-29).
  if (st.phase === "idle") {
    let fresh = 0;
    for (const roomId of WARRENS_ROOMS) {
      const held = z.traces.get(roomId);
      if (!held) continue;
      for (const t of held) {
        if ((t.kind === "blood" || t.kind === "remains") && now - t.at < WAKE_FRESH_MS) fresh++;
      }
    }
    const need = isBloodMoon() ? BLOOD_MOON_WAKE_CHARGE : WAKE_CHARGE_CORPSES;
    if (fresh >= need) chargeBand(z, "warrens", "wake");
  }
  if (now < st.until) return;
  const inWarrens = (roomId: string) => WARRENS_ROOMS.has(roomId);
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + WAKE_TELEGRAPH_MS;
      // THE GRAVES EDGE RUNS ONE WAY ONLY (2026-08-29). A wake charging the
      // fever was drafted here to answer the fever charging the wake, and the
      // pair closed a loop: fever loads the warrens, the wake fires and loads
      // the den, the fever fires and loads the warrens again, forever. Each
      // band holds one charge slot so it cannot stack, and the rolls are hours
      // apart so it is slow — but those two arcs would have gone on calling
      // each other and crowding everything else out of both bands.
      //
      // So the edge keeps the direction that ADDS something. Nothing charged
      // the wake before but mass death, and "wind off the graves, then the
      // graves answer" is the forward reading of it. The den already has an
      // outside hand on its die — a settled rain soaks the graves and charges
      // the fever (tickRain's active case) — so the return leg was not the
      // fever's only caller, only its loop.
      feedWhere(z, inWarrens, "Every hollow thing in the warrens stops at once — heads cocked, listening to something under the floor.");
      z.roomFeedBands(FORTRESS_BANDS, "The floor of the warrens is being opened from underneath, and what is coming up through it was buried a long time before anything else here died.", "evt", true, "dig");
      // The stillness IS the telegraph: the hollow hold where they stand.
      for (const c of z.creatures.values()) {
        if (WARRENS_ROOMS.has(c.roomId) && HOLLOW.has(c.templateId)) {
          c.nextWanderAt = Math.max(c.nextWanderAt, now + WAKE_TELEGRAPH_MS + 30_000);
        }
      }
      break;
    }
    case "telegraph": {
      // Rise where fresh death lies. The trace that called is consumed.
      const tmpl = z.world!.mobTemplates.get("twice-dead");
      let risen = 0;
      if (tmpl) {
        for (const roomId of WARRENS_ROOMS) {
          if (risen >= WAKE_CAP) break;
          // A death INSIDE a hideaway (a bleed-out behind the latch) never
          // raises anything there — nothing stands up where nothing can enter.
          if (z.world!.safeRooms.has(roomId)) continue;
          const held = z.traces.get(roomId);
          if (!held) continue;
          const idx = held.findIndex((t) => (t.kind === "blood" || t.kind === "remains") && now - t.at < WAKE_FRESH_MS);
          if (idx === -1) continue;
          const beacon = held[idx];
          held.splice(idx, 1); // the ground closes over what called it up
          if (!held.length) z.traces.delete(roomId);
          // The corpse does not stay lying there while the thing that came out
          // of it walks about: this is the one removal where leaving the picture
          // alone would show both at once.
          z.refreshRoomCtx(roomId);
          const id = uuid();
          z.creatures.set(id, {
            id,
            templateId: "twice-dead",
            roomId,
            hp: tmpl.max_hp,
            hunger: 0,
            grudges: [],
            nextWanderAt: now + randInt(15_000, 40_000),
            target: null,
            risen: true,
          });
          z.noteCreaturesChanged();
          z.roomFeed(roomId, beacon.label
            ? `Where ${beacon.label} fell, the floor gives — and something older pulls itself up through it, dry and wrong.`
            : "The floor gives, and something long-buried pulls itself up through it, dry and wrong.", undefined, false, "evt");
          z.roomSound(roomId, "Stone shifts {dir}, and something drags itself over it.", undefined, undefined, false, { act: "stoneshift" });
          z.refreshRoomCtx(roomId);
          risen++;
        }
      }
      if (!risen) {
        // Nothing fresh-dead down here: the listening passes.
        st.phase = "idle";
        st.until = NEVER;
        feedWhere(z, inWarrens, "Whatever was listening under the floor loses interest. The hollow ones move again.");
      z.roomFeedBands(FORTRESS_BANDS, "Whatever was under the warrens loses interest, and the keep's dead go back to their own business.", "evt");
        break;
      }
      st.phase = "active";
      st.until = now + WAKE_ACTIVE_MS;
      feedWhere(z, inWarrens, "The dead are not staying down tonight.");
      z.roomFeedBands(FORTRESS_BANDS, "Something under the warrens has the attention of the dead. Every hollow thing in the keep has stopped where it stands and is listening down.", "evt");
      break;
    }
    case "active": {
      // The window shuts: whatever rose and still stands drops where it is.
      for (const c of [...z.creatures.values()]) {
        if (!c.risen) continue;
        z.creatures.delete(c.id);
        z.noteCreaturesChanged();
        for (const s of z.sessions.values()) {
          if (s.target === c.id) s.target = null;
          if (s.seizedBy === c.id) s.seizedBy = undefined;
        }
        z.roomFeed(c.roomId, "The risen thing stops mid-stride and drops — loose bones again, all at once.", undefined, false, "evt");
        z.addTrace(c.roomId, { kind: "remains", at: now });
        z.refreshRoomCtx(c.roomId);
      }
      st.phase = "aftermath";
      st.until = now + WAKE_AFTERMATH_MS;
      feedWhere(z, inWarrens, "The warrens settle. The dead lie still again — those that still can.");
      z.roomFeedBands(FORTRESS_BANDS, "Whatever was under the warrens loses interest, and the keep's dead go back to their own business.", "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- the keeper's want (gate) ----
// Chalk on the hatch: one named good counts double in trade for the
// window. No hazard at all — the only weather that gives you somewhere to GO,
// and it points every wanderer at the same corner of the map at once.
async function tickWant(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("want");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("want", st);
  }
  if (now < st.until) return;
  const inGate = (roomId: string) => z.world!.entryRooms.has(roomId);
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + WANT_TELEGRAPH_MS;
      st.data = pick(WANT_TABLE);
      const t = z.world!.itemTemplates.get(st.data);
      feedWhere(z, inGate, `Word passes along the road: the keeper is asking after ${t?.name ?? "something"} tonight, and paying like he means it.`);
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + WANT_ACTIVE_MS;
      const t = z.world!.itemTemplates.get(st.data ?? "");
      feedWhere(z, inGate, `Chalk scrapes on wood: the keeper marks his want on the hatch — ${t?.name ?? "something"}, double in trade, while the chalk lasts.`);
      // ...and word travels OUT, to the ground where the thing is actually found.
      z.roomFeedBands(WANT_HEARD_BANDS, `Word comes up from the gate: the keeper is asking after ${t?.name ?? "something"} tonight, double in trade, and paying like he means it.`, "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + WANT_AFTERMATH_MS;
      feedWhere(z, inGate, "The keeper wipes the chalk from his hatch. Whatever he wanted it for, the moment has passed.");
      z.roomFeedBands(WANT_HEARD_BANDS, "Word comes up from the gate: the keeper has wiped his chalk. Whatever he wanted it for, he has stopped wanting it.", "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      st.data = undefined;
      break;
    }
  }
}

// ---- the escaped thing ----
// The Gaunt gets loose from under the keep: one named, starved, LOOTABLE
// wanderer walking the world for the window. The whole zone hears it get out;
// after that the telegraph is everything else — rooms emptying ahead of it,
// its long breathing through the walls (MOVE_SOUNDS). It shares no room
// peaceably: it fixes on you, winds up, and springs — the wind-up is the
// warning (get out, or hit first). Put it down for its pelt; leave it and it
// answers some call and pours back into the dark.
function findGaunt(z: ZoneDO) {
  for (const c of z.creatures.values()) {
    if (c.templateId === ESCAPE_TMPL) return c;
  }
  return null;
}

export async function tickEscape(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("escape");
  if (!st) {
    st = { phase: "idle", until: now + randInt(ESCAPE_FIRST_MIN_MS, ESCAPE_FIRST_MAX_MS) };
    z.events.set("escape", st);
  }
  // A save from when the roll owned it has it parked forever: give it its clock.
  if (st.phase === "idle" && st.until >= NEVER) st.until = now + randInt(ESCAPE_FIRST_MIN_MS, ESCAPE_FIRST_MAX_MS);
  // While it walks: it strides (no grazing cadence), and a shared room turns
  // into the rouse-and-spring — telegraphed, escapable, then committed.
  if (st.phase === "active") {
    const gaunt = findGaunt(z);
    if (!gaunt) {
      // Someone put it down. The world can exhale.
      st.phase = "aftermath";
      st.until = now + ESCAPE_AFTERMATH_MS;
      z.roomFeedBands(FORTRESS_BANDS, "Far off, a long starving cry cuts short — and does not come again.", "evt", false, "cry"); // a boss line: never by the gatehouse fire
    } else {
      if (gaunt.nextWanderAt > now + ESCAPE_STRIDE_MAX_MS) {
        gaunt.nextWanderAt = now + randInt(ESCAPE_STRIDE_MIN_MS, ESCAPE_STRIDE_MAX_MS);
      }
      if (!gaunt.target) {
        const prey = [...z.sessions.values()].filter(
          (s) => s.roomId === gaunt.roomId && !z.outOfWorld(s) && s.hp > 0,
        );
        if (!prey.length) {
          gaunt.rouseAt = undefined;
        } else if (gaunt.rouseAt === undefined) {
          gaunt.rouseAt = now + ESCAPE_ROUSE_MS;
          for (const s of prey) {
            z.send(s, "The gaunt thing goes very still, and fixes on you — it has not sprung yet. (get out, or hit first)");
          }
        } else if (now >= gaunt.rouseAt) {
          const s = prey[randInt(0, prey.length - 1)];
          const tmpl = z.world!.mobTemplates.get(ESCAPE_TMPL)!;
          gaunt.rouseAt = undefined;
          gaunt.target = s.pubkey;
          if (!s.target) s.target = gaunt.id;
          await z.creatureFirstStrike(gaunt, tmpl, s);
        }
      }
    }
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      // The template rides migration 068; a world without it can't loose it.
      if (!z.world!.mobTemplates.has(ESCAPE_TMPL)) {
        st.until = NEVER;
        break;
      }
      // Due while nobody was on (the tick needs an audience): it got out
      // unobserved, so the next lands a while after someone comes, never on login.
      if (now - st.until > ROLL_GRACE_MS) {
        st.until = now + randInt(ROLL_MISSED_MIN_MS, ROLL_MISSED_MAX_MS);
        break;
      }
      // The bell and the tide stop the world; it waits for them to finish.
      if (phaseOf(z, "bell") !== "idle" || phaseOf(z, "tide") !== "idle") return;
      st.phase = "telegraph";
      st.until = now + ESCAPE_TELEGRAPH_MS;
      z.roomFeedBands(FORTRESS_BANDS, "From somewhere far under the keep, a long, starving cry rolls up through the stone — and then the sound of something giving way.", "evt", false, "cry"); // a boss line: never by the gatehouse fire
      break;
    }
    case "telegraph": {
      const tmpl = z.world!.mobTemplates.get(ESCAPE_TMPL)!;
      // Never born inside a hideaway (the deep holds two; the fallback set one).
      const deep = [...z.world!.rooms.keys()].filter((r) => z.regionOf(r) === "deep" && !z.world!.safeRooms.has(r));
      const start = deep.length ? deep[randInt(0, deep.length - 1)] : pick([...WARRENS_ROOMS].filter((r) => !z.world!.safeRooms.has(r)));
      const id = uuid();
      z.creatures.set(id, {
        id,
        templateId: ESCAPE_TMPL,
        roomId: start,
        hp: tmpl.max_hp,
        hunger: 100, // starved is what it IS
        grudges: [],
        nextWanderAt: now + randInt(ESCAPE_STRIDE_MIN_MS, ESCAPE_STRIDE_MAX_MS),
        target: null,
      });
      z.noteCreaturesChanged();
      z.roomFeed(start, "Something comes up out of the dark — tall past reason, starved down to cords, moving like it owns every room it enters.", undefined, false, "evt");
      z.refreshRoomCtx(start);
      st.phase = "active";
      st.until = now + ESCAPE_ACTIVE_MS;
      break;
    }
    case "active": {
      // The window closes with it still walking: it answers some call home.
      const gaunt = findGaunt(z);
      if (gaunt) {
        z.creatures.delete(gaunt.id);
        z.noteCreaturesChanged();
        for (const s of z.sessions.values()) {
          if (s.target === gaunt.id) s.target = null;
          if (s.seizedBy === gaunt.id) s.seizedBy = undefined;
        }
        z.roomFeed(gaunt.roomId, "The gaunt thing lifts its head as if called — then turns, and pours itself back down into the dark.", undefined, false, "evt");
        z.refreshRoomCtx(gaunt.roomId);
      }
      st.phase = "aftermath";
      st.until = now + ESCAPE_AFTERMATH_MS;
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = now + randInt(ESCAPE_EVERY_MIN_MS, ESCAPE_EVERY_MAX_MS);
      break;
    }
  }
}

// ---- marsh lights (the wet ground) ----
// Pale lights out over the water that read exactly like a carried torch, and
// careful footsteps next door that read exactly like a player keeping to the
// water's edge. Nothing attacks; nothing is there. The event is doubt.
let nextFalseStepAt = 0;
async function tickLights(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("lights");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("lights", st);
  }
  // The false walker: while the lights are out, the fen's edges hear slow,
  // careful footsteps that nobody is taking (roomSound — the same channel a
  // real neighbor leaks through, which is the whole lie).
  if (st.phase === "active" && now >= nextFalseStepAt) {
    nextFalseStepAt = now + randInt(LIGHTS_STEP_MIN_MS, LIGHTS_STEP_MAX_MS);
    const rooms = [...LIGHTS_ROOMS].filter((r) => z.world!.rooms.has(r));
    if (rooms.length) {
      z.roomSound(rooms[randInt(0, rooms.length - 1)], "Slow, careful footsteps {dir}, keeping to the water's edge.");
    }
  }
  if (now < st.until) return;
  const inFen = (roomId: string) => LIGHTS_ROOMS.has(roomId);
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + LIGHTS_TELEGRAPH_MS;
      feedWhere(z, inFen, "The air over the water goes greasy and still, and the dark out there gets... attentive.");
      z.roomFeedBands(FEN_HEARD_BANDS, "The air over the fen has gone greasy and still. Anybody who works that water knows what usually comes next.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + LIGHTS_ACTIVE_MS;
      nextFalseStepAt = now + randInt(LIGHTS_STEP_MIN_MS, LIGHTS_STEP_MAX_MS);
      feedWhere(z, inFen, "A light shows out over the water — steady, like a carried torch. It doesn't move like a man's.");
      z.roomFeedBands(FEN_HEARD_BANDS, "There are lights out over the fen tonight — steady, carried, and moving like nothing that has legs.", "evt");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + LIGHTS_AFTERMATH_MS;
      feedWhere(z, inFen, "The lights go out — all at once, like a breath blown out over a candle.");
      z.roomFeedBands(FEN_HEARD_BANDS, "The fen's lights go out together, and the water out there is only water again.", "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- fog (outdoors) ----
// The anti-rain: rain is loud and washes the ground clean; fog is silent and
// keeps every print. Spot odds fall BOTH ways — the world half-misses you
// (fogWakeMult in ai.wakeListeners) and you can't read the shapes either
// (fogTell blanks every creature's tell). Scavengers hunt in it
// (ai.scavengerBold). The stalker's weather.
async function tickFog(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("fog");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("fog", st);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + FOG_TELEGRAPH_MS;
      feedWeather(z, "fog", "A milky haze creeps up from the low ground, and the far walls lose their edges.");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + WEATHER_STEP_MS; // no set length: weatherHolds rolls each step
      feedWeather(z, "fog", "The fog closes in. Everything past arm's reach is a rumor now.");
      break;
    }
    case "active": {
      if (weatherHolds(z, "fog", st, now, FOG_END_ODDS)) break;
      st.phase = "aftermath";
      st.until = now + FOG_AFTERMATH_MS;
      feedWeather(z, "fog", "The fog thins to rags, and the open ground comes back — along with everything that was moving through it.");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- cold snap (outdoors + deep) ----
// Clear and bitter, everywhere the walls don't hold warmth. Torches burn
// half as long (lit ones lose half their remainder on the first beat; the
// lantern's oil doesn't care), rest barely holds (zone's heal tick), and the
// living den up — their retreat is the telegraph. The HOLLOW keep walking:
// nothing in them feels it, and that's the free tell. A quiet, safe-LOOKING
// window that taxes your supplies.
// THE SNOW LIES WHERE THE COLD IS, AND FOR AS LONG. It was stamped once, as
// the cold set in, to outlast it by SNOW_PERSIST_MS - which was right while a
// cold had a length, and wrong once it rolled on step by step (rome,
// 2026-10-15): the snow ran out fifty minutes into a cold that went on for
// hours, the melt spoke into the frost, and every false melt charged the beck.
// So it is renewed on every step the cold holds over the mountain, and a cold
// somewhere else lays none there.
function coldSnows(z: ZoneDO, st: EventState): void {
  if (st.bands && !st.bands.includes("mountain")) return;
  if (z.snowUntil < st.until + SNOW_PERSIST_MS) z.snowUntil = st.until + SNOW_PERSIST_MS;
}
// ---- SNOW (its own weather, 2026-12-18) ----
// It lies where it falls: every step it holds over a ground, that ground's snow
// is stamped to outlast the step by SNOW_PERSIST_MS - the mountain's own season
// clock up there, every other ground's own (snowLow), the walls too - so a ground it moves
// off keeps its snow a while, and thaws on its own.
function snowFalls(z: ZoneDO, st: EventState): void {
  const until = st.until + SNOW_PERSIST_MS;
  const low = (z.snowLow ??= {});
  for (const g of st.bands ?? weatherGrounds(z).bands) {
    if (g === "mountain") { if (z.snowUntil < until) z.snowUntil = until; continue; }
    if ((low[g] ?? 0) < until) low[g] = until;
  }
}
async function tickSnow(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("snow");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("snow", st);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + SNOW_TELEGRAPH_MS;
      feedWeather(z, "snow", "The sky goes heavy and yellow-grey, and the air has the smell of snow in it.");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + WEATHER_STEP_MS; // no set length: weatherHolds rolls each step
      snowFalls(z, st);
      feedWeather(z, "snow", "Snow starts to come down, thick and quiet, and the ground begins to whiten.");
      break;
    }
    case "active": {
      if (weatherHolds(z, "snow", st, now, SNOW_END_ODDS)) { snowFalls(z, st); break; }
      st.phase = "aftermath";
      st.until = now + SNOW_AFTERMATH_MS;
      feedWeather(z, "snow", "The snow stops falling. What came down lies where it fell.");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}
// THE PALE DRAKE'S SNOW (PALE_SNOW_HOLD_MS): while it lives, the mountain stays
// under snow; when it dies the hold runs out and the melt comes as usual.
const PALE_LOOK_MS = 60_000; // shorter than the hold, so its snow never lapses while it lives
const paleSeen = new WeakMap<ZoneDO, { at: number; alive: boolean }>();
function paleDrakeAlive(z: ZoneDO, now: number): boolean {
  const had = paleSeen.get(z);
  if (had && Math.abs(now - had.at) < PALE_LOOK_MS) return had.alive;
  const alive = [...z.creatures.values()].some((c) => c.templateId === PALE_DRAKE && c.hp > 0);
  paleSeen.set(z, { at: now, alive });
  return alive;
}
export function paleDrakeSnows(z: ZoneDO, now: number): void {
  if (z.snowUntil >= now + PALE_SNOW_HOLD_MS) return;
  if (paleDrakeAlive(z, now)) z.snowUntil = now + PALE_SNOW_HOLD_MS;
}
// RAIN TAKES THE SNOW (2026-12-30: the keeper's slate had rain and lying snow over one
// ground, and the picture there showed only the snow). Rain falling on snow ends it there and
// then, and the melt below says so. The pale drake's snow is held: rain does not shift it.
export function rainMelts(z: ZoneDO, now: number): void {
  const rain = z.events.get("rain");
  if (rain?.phase !== "active") return;
  const under = (g: string) => !rain.bands || rain.bands.includes(g);
  for (const g of Object.keys(z.snowLow ?? {})) if (under(g) && z.snowLow[g]! >= now) z.snowLow[g] = now - 1;
  if (z.snowUntil >= now && under("mountain") && !paleDrakeAlive(z, now)) z.snowUntil = now - 1;
}
async function tickCold(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("cold");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("cold", st);
  }
  paleDrakeSnows(z, now);
  rainMelts(z, now);
  // THE MELT (8f), checked every beat, not just on the arc's clock: when the
  // mountain's snow runs out, the burns rise. The season ends loudly.
  if (z.snowUntil && z.snowUntil < now) {
    coverAtMelt(z, (roomId) => z.world!.rooms.get(roomId)?.region === "mountain");
    z.snowUntil = 0;
    z.roomFeedBands(MOUNTAIN_HEARD_BANDS, MELT_LINE, "evt");
  }
  // ...and each lower ground's snow goes when its own time is up, said there.
  for (const g of Object.keys(z.snowLow ?? {})) {
    if (z.snowLow[g]! >= now) continue;
    coverAtMelt(z, (roomId) => z.world!.rooms.get(roomId)?.region !== "mountain" && OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === g);
    delete z.snowLow[g];
    feedSky(z, (roomId) => OUTDOOR_ROOMS.has(roomId) && wxGround(z, roomId) === g, LOW_MELT_LINE.trimStart());
  }
  // THE THAW (5a): while the cold is coming out of the ground, the ice is
  // rotting — a chance to go through, and it is never the ice's fault.
  if (st.phase === "aftermath") {
    for (const s of [...z.sessions.values()]) {
      if (s.hp <= 0 || z.outOfWorld(s) || z.inDen?.has(s.pubkey) || !FISHING_SURFACE.has(s.roomId) || LAKE_FISH.has(s.roomId)) continue; // the lake never froze for it (lake-ice.ts)
      if (!chance(ICE_THAW_ODDS)) continue;
      s.hp = Math.max(1, s.hp - ICE_THAW_BITE);
      z.send(s, "The ice gives under you — you go through to the knee, and the water is a shock that stays with you.", "dmgin");
      z.sendStatus(s);
    }
    hazards.hurtAnimals(z, { rooms: FISHING_SURFACE, bite: (r) => FISHING_SURFACE.has(r) && !LAKE_FISH.has(r) ? ICE_THAW_BITE : 0, odds: ICE_THAW_ODDS, water: true,
      line: "The ice goes under {a}, and it scrambles out onto the bank." }, now); // and under the animals on it (1.3)
  }
  if (now < st.until) return;
  const inCold = (roomId: string) => (OUTDOOR_ROOMS.has(roomId) && wxCovers(z, "cold", roomId)) || deepRoom(z, roomId);
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + COLD_TELEGRAPH_MS;
      // Which cold this is, decided as it comes (HARD_FROST_ODDS) and kept on
      // the state, so a restart mid-frost is still a frost.
      st.data = chance(HARD_FROST_ODDS) ? HARD_FROST : undefined;
      feedSky(z, inCold, "The air goes glass-clear and bitter, sharpening by the breath.");
      // The living feel it first and head for cover (coldDrives in ai.ts);
      // the hollow don't so much as pause.
      for (const c of z.creatures.values()) {
        if (inCold(c.roomId) && !HOLLOW.has(c.templateId)) {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 12_000));
        }
      }
      break;
    }
    case "telegraph": {
      // the wood's caves, unless its snow had them cold already; and a torch the snow
      // already pinched, there or in the wood, is not pinched again
      const snowHad = new Set([...z.sessions.values()].filter((s) => snowCold(z, s.roomId)));
      const cavesHad = (z.snowLow?.wood ?? 0) > now;
      const caveSnap = (roomId: string) => !cavesHad && inWoodCave(z, roomId) && snowCold(z, roomId);
      st.phase = "active";
      st.until = now + WEATHER_STEP_MS; // no set length: weatherHolds rolls each step
      feedSky(z, inCold, st.data === HARD_FROST
        ? "The cold sets in hard, and goes on setting. The ground rings underfoot and the breath freezes on your lip. This one is not going anywhere."
        : "The cold settles in hard. Flames pinch small, and everything living goes to ground.");
      feedWhere(z, caveSnap, CAVE_SNAP_LINE);
      // THE MOUNTAIN GAINS ITS SEASON (5d): the cold stamps the snow, and the
      // snow outlasts the cold — persisted, so the hill holds its winter after
      // the weather has moved on.
      coldSnows(z, st);
      // The first bite eats the flame: a burning torch out in it loses half
      // of whatever it had left. (The lantern's oil doesn't care.) Only where this
      // cold has come: a snap on the road took torches on the high mountain (2026-12-30).
      for (const s of z.sessions.values()) {
        if ((inCold(s.roomId) || caveSnap(s.roomId)) && !snowHad.has(s) && !flameRoofed(z, s) && s.litSource === "torch" && s.litUntil && s.litUntil > now) {
          s.litUntil = now + Math.floor((s.litUntil - now) * COLD_TORCH_MULT);
        }
      }
      break;
    }
    case "active": {
      if (weatherHolds(z, "cold", st, now, st.data === HARD_FROST ? HARD_FROST_END_ODDS : COLD_END_ODDS)) { coldSnows(z, st); break; }
      st.phase = "aftermath";
      st.until = now + COLD_AFTERMATH_MS;
      feedSky(z, inCold, "The bitter edge goes out of the air, slowly, like something unclenching.");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- the wind (outdoors) ----
// Exposure, made a weather. Sound carries, open flame gutters, and the cold it
// rides in with is worse than the cold alone. The lantern is the answer, as it
// always is. A quiet, legible hazard that costs you light and attention rather
// than blood.
async function tickWind(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("wind");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("wind", st); }
  // The wind works every beat it blows: an open torch gutters, sometimes out.
  if (st.phase === "active") {
    for (const s of [...z.sessions.values()]) {
      if (!windy(z, s.roomId) || z.outOfWorld(s)) continue;
      if (s.litSource !== "torch" || !z.carriesLight(s)) continue;
      // HOODED IS THE WORN ANSWER, exactly as it is for rain (light.ts refuses
      // to light a bare torch in a downpour and lets a hooded kit through). A
      // hood that keeps a flame alive in falling water and not in moving air
      // would be a hood that only reads the weather's name.
      if (z.wearsTrait(s, "hooded")) continue;
      if (!chance(WIND_TORCH_GUTTER_ODDS)) continue;
      s.litUntil = undefined; s.litSource = undefined; s.litRow = undefined; s.torchWarned = false;
      z.send(s, "The wind gets under the flame and takes it — the torch gutters and dies.", "dmgin");
      z.sendStatus(s);
    }
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + WIND_TELEGRAPH_MS;
      feedWeather(z, "wind", "The wind is getting up — loose things begin to talk, and the air has a bite in it that wasn't there.");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + WEATHER_STEP_MS; // no set length: weatherHolds rolls each step
      feedWeather(z, "wind", "The wind is up and it means to stay up. Every sound carries further than it should, and no open flame is safe out in it.");
      break;
    }
    case "active": {
      if (weatherHolds(z, "wind", st, now, WIND_END_ODDS)) break;
      st.phase = "aftermath";
      st.until = now + WIND_AFTERMATH_MS;
      feedWeather(z, "wind", "The wind drops as suddenly as it came up, and the open ground is loud with its own stillness again.");
      break;
    }
    case "aftermath": { st.phase = "idle"; st.until = NEVER; break; }
  }
}

// ---- the breach ----
// The map itself is the event: stone groans in two rooms that share a wall in
// the fiction, then the wall GIVES — an exit exists that isn't supposed to,
// both ways, for the window — then the rubble settles and it's gone. No map
// or journal shows it; the only people who know are the ones who heard the
// stone come down. Exits are just data, so creatures pour through it too.
function breachExitOpen(z: ZoneDO, roomId: string, dir: string, toRoom: string): void {
  const exits = z.world!.exits.get(roomId) ?? [];
  if (exits.some((e) => e.dir === dir)) return; // already open (or the world is stranger than we thought)
  exits.push({ room_id: roomId, dir, to_room: toRoom, key_item: null });
  z.world!.exits.set(roomId, exits);
  z.noteExitsChanged();
}

function breachExitClose(z: ZoneDO, roomId: string, dir: string, toRoom: string): void {
  const exits = z.world!.exits.get(roomId);
  if (!exits) return;
  z.world!.exits.set(roomId, exits.filter((e) => !(e.dir === dir && e.to_room === toRoom)));
  z.noteExitsChanged();
}

// ---- the gloam (the keep) ----
// The dark itself gets up and walks the halls: one interior room at a time is
// TRUE dark (z.isDark ORs it in with DARK_ROOMS), taken and left on the
// gloam's own clock. A carried flame still holds it off — this is a moving
// dark room, not the exhale. The living flee the room it takes; the HOLLOW
// keep walking inside it, because bones don't need eyes — hearing that
// measured tread continue in the black IS the event. Its room rides
// EventState.data, so a deploy mid-drift doesn't blink the dark out; only
// the step clock is module-local (a lost beat, nothing more).
let gloamStepAt = 0;

// The dark descends on a room: the lines, the blind warning, and the scatter
// of everything living that can leave. Shared by the first fall and each step.
function gloamTakes(z: ZoneDO, room: string, now: number, first: boolean): void {
  z.roomFeed(room, first
    ? "The light goes out of the room all at once — not snuffed, TAKEN. The dark that stands in its place is total."
    : "The light dies. The dark comes down over the room like water closing, and it is total.", undefined, false, "evt");
  for (const s of z.sessions.values()) {
    if (s.roomId === room && !z.outOfWorld(s) && !z.carriesLight(s)) {
      z.send(s, "The dark takes the room with you in it. Your own hands are gone. (a carried flame would hold it off)", "dmgin");
    }
  }
  // The living clear out ahead of it; the hollow do not care. The dark
  // arriving wakes a sleeper — nothing dozes through the light being taken.
  for (const c of [...z.creatures.values()]) {
    if (c.roomId !== room || HOLLOW.has(c.templateId) || BROODERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
    if (z.world!.mobTemplates.get(c.templateId)!.is_boss) continue;
    c.asleep = false;
    c.sleepUntil = undefined;
    c.nextWanderAt = now;
  }
  z.refreshRoomCtx(room);
}

// Every way the walk can end comes through here — the dead end, the ceiling, and
// the healed case — so this is the one place the world gets told, and it gets
// told once. The band-wide line was the step's until 2026-08-17; see the note in
// tickGloam for why it belongs to the ending and not to the middle.
function endGloam(z: ZoneDO, st: EventState, now: number, room: string | null): void {
  st.phase = "aftermath";
  st.until = now + GLOAM_AFTERMATH_MS;
  st.data = undefined;
  z.roomFeedBands(GLOAM_HEARD_BANDS, "The dark that was sitting in the halls lets go. Somewhere a room has its light back, thin and grey.", "evt");
  if (room) {
    z.roomFeed(room, "The dark thins, pales, and is only shadow again. The room does not feel finished with.", undefined, false, "evt");
    z.refreshRoomCtx(room);
  }
}

async function tickGloam(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("gloam");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("gloam", st);
  }
  // Mid-phase: the drift. It slides to an adjacent hall on its own clock.
  if (st.phase === "active" && now >= gloamStepAt) {
    if (!st.data) { endGloam(z, st, now, null); return; } // healed: active with no room (shouldn't happen — data persists)
    const leaving = st.data;
    const steps = (z.world!.exits.get(leaving) ?? []).filter(
      (e) => !e.key_item && gloamCan(z, e.to_room),
    );
    if (!steps.length) {
      // Cornered in a dead end: it spends itself where it stands.
      endGloam(z, st, now, leaving);
      return;
    }
    const entering = steps[randInt(0, steps.length - 1)].to_room;
    st.data = entering;
    gloamStepAt = now + GLOAM_STEP_MS;
    // A STEP IS LOCAL NEWS ONLY (rome, 2026-08-17, watching the arena feed carry
    // the same sentence seventeen times in forty minutes). The band-wide line
    // used to fire from here — once every GLOAM_STEP_MS, so up to eighteen times
    // in one gloam, since the walk's ceiling is GLOAM_ACTIVE_MS. It was not a
    // loop; it was one line on a 2.5-minute metronome, which is worse, because it
    // taught anyone reading the feed that the sentence means nothing.
    //
    // It also read backwards. "The dark that was sitting in the halls lets go" is
    // how a thing ENDS, and it was wired to the middle of the walk. It lives in
    // endGloam now, where all three endings pass through it exactly once. What a
    // step is, to somebody standing elsewhere, is nothing — the dark is still in
    // the halls, it is simply in a different room, and no one outside can tell.
    z.roomFeed(leaving, "The dark lifts off this room like a held breath let go — the light comes back thin and grey.", undefined, false, "evt");
    z.refreshRoomCtx(leaving);
    gloamTakes(z, entering, now, false);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      // Pick where the light fails first.
      const starts = [...z.world!.rooms.keys()].filter((r) => gloamCan(z, r));
      if (!starts.length) { st.until = NEVER; return; }
      st.data = starts[randInt(0, starts.length - 1)];
      st.phase = "telegraph";
      st.until = now + GLOAM_TELEGRAPH_MS;
      z.roomFeed(st.data, "The light in this room is going wrong — thin and brown, like water with something in it.", undefined, false, "evt");
      z.roomFeedBands(GLOAM_HEARD_BANDS, "Somewhere in the halls the light has gone out of a room — not snuffed, taken — and it has not come back on.", "evt");
      z.roomSound(st.data, "From {dir}, small quick feet — everything little is leaving a room at once.", undefined, undefined, false, { act: "scurry" });
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + GLOAM_ACTIVE_MS;
      gloamStepAt = now + GLOAM_STEP_MS;
      gloamTakes(z, st.data!, now, true);
      break;
    }
    case "active": {
      // The ceiling: the walk ends wherever it stands.
      endGloam(z, st, now, st.data ?? null);
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      st.data = undefined;
      break;
    }
  }
}

async function tickBreach(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("breach");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("breach", st);
  }
  // The transient exits live in the in-memory world book, which a deploy or
  // reload rebuilds from D1 — so while the breach is open, re-assert them
  // every tick (idempotent). The wall stays down until the arc says otherwise.
  const pair = breachPairOf(z);
  if (st.phase === "active" && pair) {
    breachExitOpen(z, pair.a, pair.aDir, pair.b);
    breachExitOpen(z, pair.b, pair.bDir, pair.a);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      // Pick a wall whose rooms both exist in this world build.
      const world = z.world!;
      const legal = BREACH_PAIRS.map((p, i) => ({ p, i }))
        .filter(({ p }) => world.rooms.has(p.a) && world.rooms.has(p.b));
      if (!legal.length) {
        st.until = NEVER;
        break;
      }
      const { p, i } = legal[randInt(0, legal.length - 1)];
      st.data = String(i);
      st.phase = "telegraph";
      st.until = now + BREACH_TELEGRAPH_MS;
      for (const roomId of [p.a, p.b]) {
        z.roomFeed(roomId, "The wall lets out a long, grinding groan. Dust sifts from the joints in the stone.", undefined, false, "evt sfx-stoneshift");
        z.roomSound(roomId, "Stone grinds against stone {dir}, complaining.", undefined, undefined, false, { act: "stoneshift" });
      }
      break;
    }
    case "telegraph": {
      const p = breachPairOf(z);
      if (!p) { st.phase = "idle"; st.until = NEVER; break; }
      st.phase = "active";
      st.until = now + BREACH_ACTIVE_MS;
      breachExitOpen(z, p.a, p.aDir, p.b);
      breachExitOpen(z, p.b, p.bDir, p.a);
      for (const [roomId, dir] of [[p.a, p.aDir], [p.b, p.bDir]] as const) {
        z.roomFeed(roomId, `The wall GIVES — stone comes down in a roar, and when the dust thins a ragged passage stands open ${dir}, where no passage was.`, undefined, false, "evt sfx-rubble");
        z.roomSound(roomId, "Somewhere {dir}, a wall comes down in a long roar of stone.", undefined, undefined, false, { act: "rubble" });
        cough.dust(z, roomId); // whoever was standing under it coughs on the dust (cough.ts)
        z.refreshRoomCtx(roomId);
      }
      break;
    }
    case "active": {
      const p = breachPairOf(z);
      if (p) {
        breachExitClose(z, p.a, p.aDir, p.b);
        breachExitClose(z, p.b, p.bDir, p.a);
        for (const roomId of [p.a, p.b]) {
          z.roomFeed(roomId, "With a grinding sigh the rubble shifts, settles, and chokes the gap shut. The wall has decided to be a wall again.", undefined, false, "evt");
          z.refreshRoomCtx(roomId);
        }
      }
      st.phase = "aftermath";
      st.until = now + BREACH_AFTERMATH_MS;
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      st.data = undefined;
      break;
    }
  }
}

// ---- the exhale (deep) ----
// The deep breathes out: a cold current rolls through every below-ground
// room, and no open flame lives in it — carried torches die on the first
// beat, and none will catch until the air settles (light.cmdLight refuses;
// the hooded lantern's shuttered bead holds — its second argument, after the
// storm). No new teeth on purpose: a lightless deep is ambush weather the
// LURKERS already know how to use, and the pitch-dark rooms simply win.
async function tickExhale(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("exhale");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("exhale", st);
  }
  if (now < st.until) return;
  const inDeep = (roomId: string) => deepRoom(z, roomId);
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + EXHALE_TELEGRAPH_MS;
      feedWhere(z, inDeep, "The drips stop, all at once. A cold breath is rising from somewhere below, and every flame leans away from it.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "Far below, the drip of the deep stops all at once. Something down there is drawing breath.", "evt");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + EXHALE_ACTIVE_MS;
      feedWhere(z, inDeep, "The deep breathes OUT — a cold current takes the room, and the dark comes with it.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "A cold current comes up out of the deep and moves through the whole fortress, and every flame in it leans away.", "evt");
      for (const s of z.sessions.values()) exhaleSnuffsTorch(z, s);
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + EXHALE_AFTERMATH_MS;
      feedWhere(z, inDeep, "The current dies away. Somewhere, one drip falls — then another. The deep has finished its breath.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "The current dies. Far down, the water starts falling again — the deep has finished its breath.", "evt", true, "drip");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- the marrow-song (deep) ----
// A bone-voice hums one note, held past any breath, and every hollow thing
// below stands entranced — feet still, wake odds ZERO (songWakeMult): walk
// right past the bone-country's whole garrison. The loot corridor nobody
// trusts, because the flesh-things (drowners, crawlers) are agitated by the
// song instead — and because the bones wake up twitchy when it dies.
async function tickSong(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("song");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("song", st);
  }
  // THE SINGER DIES, THE SONG STOPS (2026-12-01 audit). The cantor was looked
  // for only before the hum began, so a cantor cut down mid-hum still "opened"
  // the song and held every hollow thing in the deep swaying with nobody
  // singing. Now its death ends it there, and the hollow are let go at once.
  if ((st.phase === "telegraph" || st.phase === "active")
      && ![...z.creatures.values()].some((c) => c.templateId === "marrow-cantor")) {
    if (st.phase === "active") {
      for (const c of z.creatures.values()) {
        if (HOLLOW.has(c.templateId) && deepRoom(z, c.roomId)) c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 12_000));
      }
    }
    st.phase = "idle";
    st.until = NEVER;
    return;
  }
  if (now < st.until) return;
  const inDeep = (roomId: string) => deepRoom(z, roomId);
  switch (st.phase) {
    case "idle": {
      // NO CHOIR, NO SONG (the watchman's law, told in bone — the depth
      // audit, 2026-08-29): the marrow-song is the cantor's voice, and the
      // cantor is a killable thing. While none stands, a drawn song goes
      // unplayed — the deep's one music dies with the choir, and returns
      // when it does. Same shape as the woodward's walk: never conjured.
      if (![...z.creatures.values()].some((c) => c.templateId === "marrow-cantor")) { st.until = NEVER; break; }
      st.phase = "telegraph";
      st.until = now + SONG_TELEGRAPH_MS;
      feedWhere(z, inDeep, "Somewhere below, a bone-voice starts to hum — one note, held long past any breath.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "A note comes up through the floor from somewhere very deep — one voice, held far past any breath a living thing has.", "evt", true, "song");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + SONG_ACTIVE_MS;
      feedWhere(z, inDeep, "The song opens into the dark, and every hollow thing goes still at once — entranced, swaying where it stands.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "The song is in the stone now. Everything hollow that can hear it has stopped moving and is swaying where it stands.", "evt", true, "song");
      for (const c of z.creatures.values()) {
        if (!deepRoom(z, c.roomId)) continue;
        if (HOLLOW.has(c.templateId)) {
          c.nextWanderAt = Math.max(c.nextWanderAt, now + SONG_ACTIVE_MS); // rooted while it plays
        } else {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 12_000)); // the flesh can't stand it
        }
      }
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + SONG_AFTERMATH_MS;
      feedWhere(z, inDeep, "The song thins, and dies. The bones remember themselves — and they remember badly.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "The song thins out and stops, and the deep's dead remember themselves — badly.", "evt");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}

// ---- the tide (the Tideways — the crown) ----
// Four times a day, the wing below the water country drowns from the bottom
// up. Telegraph: the drips quicken and everything living climbs — their
// flight up past you IS the warning. Rising: the water takes one level per
// step (cradle first), snuffing torches and scattering what can't swim; a
// high tide (1 in 4) reaches even the breathing-hall. It holds at the crest,
// then lets go all at once — and what it carried washes down toward the low
// rooms, which is why the cradle's floor is a midden. Tides keep their own
// clock, like the bell: the moon does not roll dice.
function tideWingFeed(z: ZoneDO, line: string): void {
  feedWhere(z, (roomId) => TIDEWAYS_ROOMS.has(roomId) || roomId === "the-undertow" || roomId === "the-weir", line);
}

async function floodLevel(z: ZoneDO, rank: number, now: number): Promise<void> {
  for (const roomId of TIDE_LEVELS[rank] ?? []) {
    z.roomFeed(roomId, "The water comes UP — black and fast, over your knees, your waist, and still rising.", undefined, false, "evt");
    z.roomSound(roomId, "A great rush of water somewhere {dir}.");
    // What can't swim runs ahead of it (the posted and the drowned stay).
    for (const c of [...z.creatures.values()]) {
      if (c.roomId !== roomId || DROWNERS.has(c.templateId) || BROODERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
      if (z.world!.mobTemplates.get(c.templateId)?.is_boss) continue;
      c.nextWanderAt = now;
    }
    for (const s of z.sessions.values()) {
      if (s.roomId === roomId) { tideSoaksTorch(z, s); await wetRations(z, s); }
    }
    z.refreshRoomCtx(roomId);
  }
}

// ---- THE SEA ---------------------------------------------------------------
//
// A CLOCK, not an event (see SEA_ROOMS in zone-data). It is always at one of
// four states and it never stops, so unlike every other arc in the world there
// is no "idle" that means nothing is happening — idle here means SLACK LOW,
// which is a state you plan a crossing around.
//
// The EventState phases carry it: idle = slack low, telegraph = the flood
// rising, active = high water holding, aftermath = the ebb falling. Level and
// crest live in `data` as "level:crest" so a deploy mid-tide comes back to the
// same water rather than dropping the sea on somebody's head.
// THE SEA IS THE SAME WATER AS THE TIDEWAYS (rome, 2026-08-11: the first cut
// "changes too fast" — and it did, because I gave it a clock of its own when
// the world already had exactly the right one).
//
// The deep's tide and the Crossing's sea are ONE TIDE, and they always were:
// the Tideways is a wing hanging below the water country and it floods because
// the sea outside floods. So there is no second clock. The sea reads the tide
// event and nothing else, which buys three things at once:
//
//   CADENCE   — one tide every 5-7 hours instead of a 30-minute metronome. The
//               causeway is a road you cross, and twice a day it stops being
//               one. That is what a causeway IS; the old cycle made it a
//               traffic light.
//   WARNING   — the deep's 3-minute telegraph is now the sea's. The water turns
//               and makes before it covers anything.
//   THE SPRING— TIDE_HIGH_ODDS is 0.25 and my invented SEA_SPRING_ODDS was
//               0.25. They were the same number describing the same night. A
//               high tide that takes the Breathing Hall below is now, on the
//               surface, the spring that takes the half-tide post and the weed
//               flat. One roll, two regions, and a player who learns the deep's
//               water has learned the Crossing's for free.
//
// A TIDE IS TWO THINGS, AND I ONLY BUILT ONE (rome, 2026-08-11: "what about
// every other event like RAIN"). The moon sets the hour and the WEATHER sets
// the height, and anybody who has stood on a coast knows the second one is the
// half that actually gets people killed. The first cut read the tide event and
// stopped there, which is how the causeway ended up open 95% of the time: an
// astronomical tide alone is a small, regular, forgettable thing.
//
// So the sea reads BOTH arcs the world already runs, and neither of them is
// new:
//   THE ASTRONOMICAL PART — the tide event (below). Sets the hour: one every
//                           5-7 hours, with its own 3-minute telegraph.
//   THE SURGE             — SETTLED RAIN. Not a shower; the 1-in-4 sky that
//                           "goes one flat colour, edge to edge" and stands for
//                           twenty to forty minutes. That weather pushes the
//                           water up a whole level, and it is the reason a
//                           crossing is dangerous on a bad afternoon at an hour
//                           that would be perfectly safe on a good one.
//
// The surge is also the DURATION the tide alone could not give. Settled rain
// runs for hours against the tide's 15, from an existing arc with an
// existing telegraph, instead of another constant of mine arguing with the
// world's clock.
//
// And it stacks: rain on a spring tide is the worst water this country has.
// Rain at slack low is still a level, which is enough to shut the ford and the
// causeway's low ground — so "it has been raining all afternoon" becomes a
// reason to take the bridge, with no tide involved at all.
function seaSurge(z: ZoneDO): number {
  const r = z.events.get("rain");
  // The kind is cleared when the rain breaks (tickRain drops st.data going into
  // aftermath), so the surge is the standing-rain window and nothing after it.
  // ...and only rain that is over the crossing fills the crossing.
  return r?.phase === "active" && r.data === "settled" && (!r.bands || r.bands.includes("crossing")) ? 1 : 0;
}

// Sea level maps off the deep's rank: the surface stands one level higher than
// the wing below it, so a normal tide crests at half flood and the deep's high
// tide is the surface's spring — plus whatever the sky is adding.
function seaAstro(z: ZoneDO): number {
  const st = z.events.get("tide");
  if (!st) return 0;
  const deepCrest = st.data !== undefined ? Number(st.data) : 1;
  const crest = Math.min(SEA_CREST_SPRING, deepCrest + 1);
  switch (st.phase) {
    case "telegraph": return 1;                                   // it turns, and makes
    case "active": return Math.max(1, Math.min(crest, tideRank + 1));
    case "aftermath": return 1;                                   // and takes off again
    default: return 0;                                            // slack low
  }
}

// THE WATER IS THREE THINGS ADDED TOGETHER, and every one of them is an arc
// this world already runs:
//   THE SEA ARC   — the Crossing's own weather, a POOL entry on its own band
//                   exactly like the wood's rut. Rises to half flood and STANDS
//                   there for fourteen to twenty-six minutes, which is what a
//                   sea does and what a flooding cave never could.
//   THE TIDE      — the deep's, +1 while it is in. One water: the night the
//                   Tideways drown is a bad night to be on the causeway.
//   SETTLED RAIN  — the sky's, +1 while it stands. Not a shower.
// Alone, each is survivable and legible. Two together is the spring, and three
// is the worst water in the country — and all three arrive on clocks a player
// can already read from anywhere in the world.
export function seaLevel(z: ZoneDO): number {
  const st = z.events.get("sea");
  const arc = st?.phase === "active"
    ? (st.data === "S" ? SEA_CREST_NORMAL : Math.min(SEA_CREST_NORMAL, Number(st.data ?? "1") || 1))
    : st?.phase === "aftermath" ? 1
    : 0;
  const tide = seaAstro(z) > 0 ? 1 : 0;
  return Math.min(SEA_CREST_SPRING, arc + tide + seaSurge(z));
}

/** The height this water is making for, so a mark can warn about ground that is
 *  dry now and will not be. The sea arc always makes for half flood; whatever
 *  else is running on top of it is already in the sum. */
function seaCrest(z: ZoneDO): number {
  const st = z.events.get("sea");
  const arc = st && st.phase !== "idle" ? SEA_CREST_NORMAL : 0;
  const tide = seaAstro(z) > 0 ? 1 : 0;
  return Math.min(SEA_CREST_SPRING, Math.max(arc + tide + seaSurge(z), seaLevel(z)));
}

/** Is this room under water at the moment? */
export function seaUnder(z: ZoneDO, roomId: string): boolean {
  const rank = SEA_ROOMS.get(roomId);
  return rank !== undefined && seaLevel(z) >= rank;
}

/**
 * HOW MUCH WATER STANDS IN THIS ROOM ON SCREEN, 0-3, from whichever of the two
 * floods has it: the crossing's sea (ranked by how far over the room's own mark
 * the water is) and the tideways' tide (likewise, by the room's level). The page draws the
 * water over the dry plate at this depth; 0 draws nothing.
 */
export function roomWater(z: ZoneDO, roomId: string): number {
  const standing = CAVE_STANDING_WATER[roomId]; // the cave's drowned stone, never dry (2026-11-22)
  if (standing) return standing;
  const risen = caveShift.waterIn(z, roomId); // the wood's rain come down into the cave (2026-11-26)
  if (risen) return risen;
  if (seaUnder(z, roomId)) return Math.min(3, Math.max(1, seaLevel(z) - (SEA_ROOMS.get(roomId) ?? 1) + 1));
  if (tideFlooded(z, roomId)) return Math.min(3, tideRank - floodRank(roomId) + 1);
  return 0;
}

// ONE WATER CHECK (2026-12-19, world audit 12.1). Every water a room can hold,
// asked in one place: the sea, the tide, the fen's channels, the wood's marsh,
// a road ford up under settled rain, and the depth the picture draws. The
// readers that used to list the waters they knew - the soaking, the water's
// toll, the sound, the room's words and the picture - all read this now, so a
// new water is added here once and every one of them hears of it. A room can
// hold more than one (four fen rooms are fords as well), so each is its own flag.
// The campfire asks it too: no fire in any of it. (The drowners' grip, the
// lights and the dives keep their own short lists on purpose: only water over
// the head counts for them.) The depth the picture draws is not worked out here
// - only the picture wants it, and it costs the most (drawnWater).
export type WaterHere = { sea: boolean; tide: boolean; fen: boolean; marsh: boolean; ford: boolean; cave: boolean };
export function waterHere(z: ZoneDO, roomId: string): WaterHere {
  return {
    sea: seaUnder(z, roomId), tide: tideFlooded(z, roomId), fen: fenUp(z, roomId),
    marsh: woodMarshUp(z, roomId) || bridge.levelsUp(z, roomId), ford: fordUp(z, roomId),
    cave: !!CAVE_STANDING_WATER[roomId] || caveShift.waterIn(z, roomId) > 0, // the cave's drowned stone, and the wood's rain come down into it
  };
}
// Water that soaks you through, the rust and the chill after it: the sea and
// the tide past the waist, the fen, the marsh and a ford up to the knee, and
// the cave's water (rome, 2026-12-19: the ford and the cave wet you as the fen does).
export function soaksYou(w: WaterHere): boolean {
  return w.tide || w.sea || w.fen || w.marsh || w.ford || w.cave;
}
// Water you hear running past your legs.
export function runsHere(w: WaterHere): boolean {
  return w.ford || w.fen || w.marsh;
}
// The depth the picture draws, 0-3: the floods' own (roomWater: the sea, the
// tide, the cave), and the fen and the marsh as the shallowest. A ford is not
// drawn: the road does not flood.
export function drawnWater(z: ZoneDO, roomId: string, w: WaterHere): number {
  return roomWater(z, roomId) || (w.fen || w.marsh ? 1 : 0);
}

/**
 * Is this room not merely under water but IMPASSABLE? The salting way only —
 * soft ground with no road beneath it, where the sea takes the way rather than
 * just standing on it. Everywhere else the risen water is a toll, not a wall.
 */
export function seaShut(z: ZoneDO, roomId: string): boolean {
  return TIDE_SHUT.has(roomId) && seaUnder(z, roomId);
}

/**
 * A WAY YOU CANNOT TAKE FOR WATER: the room it goes to is full to the roof
 * (cave-shift), the sea is over it (seaShut), the river is over the Wath (bridge.ts), or
 * the heapers' dam has put the lake over it (lake.ts). ONE TEST for the step and the
 * compass (2026-12-07: the compass offered a flooded way the step refused). It
 * tests the room you go to, never the one you stand in, so a flooded room is
 * always walked out of.
 */
export function wayUnderWater(z: ZoneDO, toRoom: string): boolean {
  return caveShift.floodShut(z, toRoom) || seaShut(z, toRoom) || bridge.wathShut(z, toRoom) || lake.drowned(z, toRoom);
}

/** Will it be, before this tide turns? The tide marks read this. */
export function seaWillCover(z: ZoneDO, roomId: string): boolean {
  const rank = SEA_ROOMS.get(roomId);
  return rank !== undefined && seaCrest(z) >= rank;
}

/** What the posts say. The region's only instrument, and it never lies. */
export function seaReading(z: ZoneDO): string {
  const st = z.events.get("tide");
  const name = SEA_STATES[seaLevel(z)] ?? "slack low";
  const going = st?.phase === "telegraph" ? " and making"
    : st?.phase === "aftermath" ? " and taking off"
    : st?.phase === "active" ? " and standing"
    : "";
  const spring = seaCrest(z) >= SEA_CREST_SPRING && st?.phase !== "idle" ? " It is a spring tide." : "";
  // The post cannot read the sky, but a person standing at it can, and the
  // water being a level higher than the hour accounts for is the single most
  // useful thing this region ever tells anybody.
  const surge = seaSurge(z) ? " The rain is standing on it and it is higher than the hour says." : "";
  return `${name}${going}.${spring}${surge}`;
}

/** Everything alive that cannot breathe water leaves a room the sea is taking. */
function seaDrives(z: ZoneDO, now: number, roomId: string): void {
  for (const c of z.creatures.values()) {
    if (c.roomId !== roomId || DROWNERS.has(c.templateId)) continue;
    if (BROODERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
    if (z.world!.mobTemplates.get(c.templateId)?.is_boss) continue;
    c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(1000, 8000));
  }
}

// The last level the surface was SHOWN at, so the room feeds fire once on each
// change rather than every beat. Module-local like tideRank, and rebuilt from
// the tide's own state after a deploy — the water is wherever the tide says.
let seaShown = -1;

async function tickSea(z: ZoneDO, now: number): Promise<void> {
  // No Crossing in this world build, no sea. (The region ships in mig 190.)
  if (!z.world!.rooms.has("the-refuge")) return;
  let st = z.events.get("sea");
  if (!st) { st = { phase: "idle", until: NEVER }; z.events.set("sea", st); }  // NEVER: the roll owns the sky

  if (now >= st.until) {
    switch (st.phase) {
      case "idle":
        st.phase = "telegraph";
        st.until = now + SEA_TELEGRAPH_MS;
        st.data = "0";
        z.roomFeedBands(SEA_HEARD_BANDS, "Out on the crossing the water turns. It stops going out, stands a moment, and starts to make.", "evt");
        break;
      case "telegraph":
        st.phase = "active";
        st.data = "1";
        st.until = now + SEA_MAKE_MS;
        break;
      case "active": {
        // `data` carries the rise: "1", "2", then "S" for the stand at the top.
        // EventState has four phases and a sea needs five states, so the stand
        // lives inside `active` rather than borrowing a phase that means
        // something else everywhere in this file.
        const at = st.data ?? "1";
        if (at === "S") { st.phase = "aftermath"; st.until = now + SEA_EBB_MS; break; }
        const rank = Number(at) || 1;
        if (rank < SEA_CREST_NORMAL) {
          st.data = String(rank + 1);
          st.until = now + SEA_MAKE_MS;
        } else {
          st.data = "S";
          st.until = now + randInt(SEA_STAND_MIN_MS, SEA_STAND_MAX_MS);
        }
        break;
      }
      case "aftermath":
        st.phase = "idle";
        st.until = NEVER;
        st.data = undefined;
        // No "Slack low" line here (2026-08-20): the level-change reporter
        // below owns that announcement — the moment `level` first reads 0 —
        // and this case fired it AGAIN on the same drain, so every cycle
        // broadcast the identical line twice.
        break;
    }
  }
  const level = seaLevel(z);

  // THE WATER WORKS EVERY BEAT IT IS UP, exactly as the spate does. Cold and
  // depth rather than current — the sea does not sweep you anywhere, it simply
  // takes the road away and keeps taking it. Every flooded room keeps all its
  // exits, so this can never pen anybody in: wade on, wade back, or make the
  // refuge, and all three are always available.
  if (level > 0) {
    for (const s of [...z.sessions.values()]) {
      if (z.outOfWorld(s) || s.hp <= 0 || !seaUnder(z, s.roomId)) continue;
      s.hp -= SEA_BITE * (windy(z, s.roomId) ? WIND_SEA_CHOP_MULT : 1);
      if (s.hp <= 0) {
        z.send(s, "The water closes over the road and then over you, and it is very cold, and there is a great deal of it.", "death big");
        await z.onPlayerDeath(s, null);
        continue;
      }
      tideSoaksTorch(z, s);
      await wetRations(z, s); // the flood gets into the pack, one ration a beat — unless the pack is watertight
      z.send(s, pick([
        `The water is over the road here and pushing, steady and cold, and you cannot see your own feet. [${hpLabel(s.hp, s.maxHp)}]`,
        `Sea to the thigh, and moving, and the stone under it is exactly as wide as it was and no help at all. [${hpLabel(s.hp, s.maxHp)}]`,
        `Cold gets in under everything and stays there. The road is somewhere below this. [${hpLabel(s.hp, s.maxHp)}]`,
      ]), "dmgin");
      z.sendStatus(s);
    }
    // ...and on the animals caught on the road under it (1.3).
    hazards.hurtAnimals(z, { rooms: SEA_ROOMS.keys(), bite: (r) => seaUnder(z, r) ? SEA_BITE * (windy(z, r) ? WIND_SEA_CHOP_MULT : 1) : 0, kills: true, water: true,
      line: "{a} is in the sea to the shoulder, and fighting it toward the high ground.", death: "The sea goes over {a}, and it does not come up." }, now);
  }

  if (level === seaShown) return;
  const was = seaShown;
  seaShown = level;
  if (was < 0) return;  // first tick after a load: adopt the water, announce nothing

  for (const [roomId, rank] of SEA_ROOMS) {
    if (!z.world!.rooms.has(roomId)) continue;
    const wasUnder = was >= rank, nowUnder = level >= rank;
    if (wasUnder === nowUnder) continue;
    if (nowUnder) {
      z.roomFeed(roomId, "The water comes over — not fast, not a wave, just the road going away under it.", undefined, false, "evt");
      z.roomSound(roomId, "Water goes over stone {dir}, and keeps going.");
      seaDrives(z, now, roomId);
      for (const s of z.sessions.values()) if (s.roomId === roomId) tideSoaksTorch(z, s);
      // The sea re-buries the tide door's sill every time it comes in — and
      // whoever dug it last watches the water take the work back (witnessed:
      // the reset is announced in the room, never silent).
      // IT ADDS, it does not reset. A flat reset gave the same sill to the
      // wanderer who dug it out last tide and the one who has never touched it,
      // so keeping the door clear bought nothing for anybody. Now neglect
      // accrues and upkeep is worth something — capped, because a door nobody
      // can open is a wall, and the doors in this world are windows.
      if (roomId === "the-deep-mark" && z.tideSilt < TIDE_SILT_MAX) {
        // What was left, plus this tide's courses, and never less than a fresh
        // burial. Written this way so DIGGING ALWAYS PAYS: leave it half done
        // and you come back to a fresh sill, not to the deeper one you would
        // have had for doing nothing. Only an untouched sill actually climbs.
        const was = z.tideSilt;
        z.tideSilt = Math.min(TIDE_SILT_MAX, Math.max(was + TIDE_SILT_PER_TIDE, TIDE_SILT_COURSES));
        z.roomFeed(roomId, z.tideSilt > TIDE_SILT_COURSES
          ? "The water comes over the sill and lays another course down on top of what was already there. The sea buries its door deeper every tide nobody works it."
          : "The water comes over the sill and takes the digging back. The sea buries its door every time it comes in.", undefined, false, "evt");
      }
    } else {
      z.roomFeed(roomId, "The water goes off the stone and leaves it running and black and walkable again.", undefined, false, "evt");
    }
    z.refreshRoomCtx(roomId);
  }

  if (level > was) {
    z.roomFeedBands(SEA_HEARD_BANDS, level === 1
      ? "Out on the crossing the water turns and starts to make. The low ground is going first."
      : level >= SEA_CREST_SPRING
      ? "The crossing is at high water and it is a spring — the half-tide post is under, and so is the weed flat."
      : "Half flood on the crossing. The causeway is under from the middle out, and the ford is gone.", "evt", true, "water");
  } else if (level === 0) {
    z.roomFeedBands(SEA_HEARD_BANDS, "Slack low on the crossing. The causeway is a road again.", "evt");
  } else {
    z.roomFeedBands(SEA_HEARD_BANDS, "The crossing turns. The water stops standing and starts to go.", "evt");
  }
}

async function tickTide(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("tide");
  if (!st) {
    st = { phase: "idle", until: now + randInt(TIDE_FIRST_MIN_MS, TIDE_FIRST_MAX_MS) };
    z.events.set("tide", st);
  }
  // A deploy mid-tide dissolves the water table (module-local): rebuild it at
  // the crest — the state says the tide is in, so the tide is in.
  const crest = st.data !== undefined ? Number(st.data) : 1;
  if (st.phase === "active" && tideRank < 0) {
    tideRank = crest;
    tideStepAt = 0;
  }
  // The rise: one level per step, until the crest.
  if (st.phase === "active" && tideRank < crest && now >= tideStepAt) {
    tideRank += 1;
    tideStepAt = now + TIDE_STEP_MS;
    await floodLevel(z, tideRank, now);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      // The wing has to exist in this world build (069 shipped) to drown.
      if (!z.world!.rooms.has("the-still-cradle")) {
        st.until = now + TIDE_EVERY_MAX_MS;
        break;
      }
      // Slept past the hour: it rose and fell unobserved.
      if (now - st.until > TIDE_GRACE_MS) {
        st.until = now + randInt(TIDE_EVERY_MIN_MS, TIDE_EVERY_MAX_MS);
        break;
      }
      st.phase = "telegraph";
      st.until = now + TIDE_TELEGRAPH_MS;
      // THE MOON SETS THE HOUR (the depth audit, 2026-08-29): the spring used
      // to be a flat roll, and the prose claimed the moon. Now the die reads
      // the sky — fullest at the full and the dark, sleeping through the
      // quarters. Still a die; the moon leans on it, never forces it.
      // ...and under the great moon it is the biggest water there is (tickMoon).
      st.data = String(fullMoonTonight(now) === "great" || chance(Math.min(1, TIDE_HIGH_ODDS * (TIDE_MOON_SPRING[moonPhase()] ?? 1))) ? TIDE_LEVELS.length - 1 : Math.max(0, TIDE_LEVELS.length - 2));
      tideWingFeed(z, "The drips quicken, everywhere at once — a patter, then a drumming. Below, something vast is inhaling.");
      // The wing gets the water; the rest of the fortress gets the news of it.
      // An arc that drowns a whole region and is inaudible one floor up was the
      // starkest hole in the world's voice (rome, 2026-08-10).
      z.roomFeedBands(DEEP_HEARD_BANDS, "Far below the keep the dripping quickens into a drumming. Something vast down there is drawing water in.", "evt", true, "drum");
      // Everything living starts climbing (tideDrives biases their walk up).
      for (const c of z.creatures.values()) {
        if (TIDEWAYS_ROOMS.has(c.roomId) && !DROWNERS.has(c.templateId)) {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 10_000));
        }
      }
      break;
    }
    case "telegraph": {
      st.phase = "active";
      const crestRank = Number(st.data ?? "1");
      tideRank = 0;
      tideStepAt = now + TIDE_STEP_MS;
      st.until = now + TIDE_STEP_MS * (crestRank + 1) + TIDE_CREST_MS * (fullMoonTonight(now) === "great" ? GREAT_TIDE_CREST_MULT : 1);
      tideWingFeed(z, "The tide comes in. Below you, stone starts to drown.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "The tide is in. A whole wing of the deep is going under, and the water is still climbing.", "evt", true, "water");
      await floodLevel(z, 0, now);
      // The drowners' hour: everything of theirs in the deep ranges wide.
      for (const c of z.creatures.values()) {
        if (DROWNERS.has(c.templateId) && DEEP_ROOMS.has(c.roomId)) {
          c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 10_000));
        }
      }
      break;
    }
    case "active": {
      // The water lets go all at once — and what it carried settles low.
      const crestRank = Math.max(0, tideRank);
      for (let rank = crestRank; rank >= 1; rank--) {
        for (const roomId of TIDE_LEVELS[rank] ?? []) {
          const floor = z.ground.get(roomId);
          if (!floor?.length) continue;
          const kept: string[] = [];
          const below = TIDE_LEVELS[rank - 1];
          for (const id of floor) {
            if (chance(TIDE_SILT_ODDS) && below?.length) {
              const to = below[randInt(0, below.length - 1)];
              z.ground.set(to, [...(z.ground.get(to) ?? []), id]);
            } else {
              kept.push(id);
            }
          }
          if (kept.length) z.ground.set(roomId, kept); else z.ground.delete(roomId);
          z.refreshRoomCtx(roomId);
        }
      }
      for (const roomId of TIDE_LEVELS[0]) z.refreshRoomCtx(roomId);
      tideRank = -1;
      // Fresh water, fresh appetites: the wing's pools forget every angler.
      z.fishStock.delete("the-eel-run");
      z.fishStock.delete("the-breathing-hall");
      st.phase = "aftermath";
      st.until = now + TIDE_AFTERMATH_MS;
      tideWingFeed(z, "The water lets go all at once, sucking down through the stone. What it carried, it leaves — low.");
      z.roomFeedBands(DEEP_HEARD_BANDS, "The water lets go, all at once, and drains back down out of the deep.", "evt", true, "water");
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = now + randInt(TIDE_EVERY_MIN_MS, TIDE_EVERY_MAX_MS);
      st.data = undefined;
      break;
    }
  }
}

// ---- the crows (outdoors) ----
// Carrion birds settle on every high thing and call out whatever crosses the
// open ground: every player under the sky hears where the others move
// (crowsMark, hooked from cmdGo). Anti-stealth, fully diegetic.
async function tickCrows(z: ZoneDO, now: number): Promise<void> {
  let st = z.events.get("crows");
  if (!st) {
    st = { phase: "idle", until: NEVER };
    z.events.set("crows", st);
  }
  if (now < st.until) return;
  switch (st.phase) {
    case "idle": {
      st.phase = "telegraph";
      st.until = now + CROWS_TELEGRAPH_MS;
      feedOutdoors(z, "Crows come in over the walls — dozens of them, wheeling, dropping onto every high thing to watch.");
      break;
    }
    case "telegraph": {
      st.phase = "active";
      st.until = now + CROWS_ACTIVE_MS;
      feedOutdoors(z, "The crows settle, and go quiet. Nothing crosses the open ground unremarked now.");
      break;
    }
    case "active": {
      st.phase = "aftermath";
      st.until = now + CROWS_AFTERMATH_MS;
      feedOutdoors(z, "As one, the crows rise — a black sheet of wings — scatter, and are gone beyond the walls.");
      crowSeen.clear();
      break;
    }
    case "aftermath": {
      st.phase = "idle";
      st.until = NEVER;
      break;
    }
  }
}
