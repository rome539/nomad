import { healCreature } from "./creature-health";
import * as gaze from "./gaze";
import * as notBone from "./not-bone";
import * as unthank from "./unthank";
import * as tollmen from "./tollmen";
import * as bridgeHold from "./bridge-hold";
import * as goodleave from "./goodleave";
import * as lamps from "./goodleave-lamps";
import * as wildPlaces from "./wild-places";
import { ALDERMAN } from "./goodleave-life";
import { GREY_DAM, HUNTSMAN } from "./places-life";
import * as farNorth from "./far-north";
import { STANDER } from "./far-life";
import { FED_APART, WORKS_FEEDS } from "./works-life";
import { BRIDGE_HOLDER } from "./north-life";
import { ratHole, ratMeal, ratScraps, ratWays } from "./north-rats";
import { manHuntsAt, bornManHunter } from "./manhunter";
import { hpLabel } from "./util";
import * as exhaustion from "./exhaustion";
import { SIG } from "./legendary";
import * as legendary from "./legendary";
// Creature AI: how the dungeon's animals think between alarms — grudges and
// memory, waking to noise, hunting and wandering, scavenging and breeding, the
// boss's rage, and the migration that refills the world. Free functions over a
// ZoneDO (its tick and combat live in zone.ts and call in here).
import type { ZoneDO } from "./zone";
import { searchRooms } from "./room-distances";
import * as den from "./den";
import * as herds from "./herds";
import * as conditions from "./conditions";
import * as grass from "./grass";
import * as chase from "./chase";
import { shelteredInDen, rattle, hearthWarm } from "./den";
import type { Creature, Session, Trace } from "./zone-types";
import type { MobTemplate, World } from "./world";
import { hasTrait, BEAST_PATH_KEY } from "./world";
import * as paths from "./paths";
import * as clues from "./clues";
import * as keys from "./keys";
import { randInt, chance, uuid, pick } from "./rng";
import * as ratking from "./ratking";
import { MOUNTAIN_QUARTER_ROOMS } from "./detail";
import { settlesOn, GROUND_OF } from "./mountain-ground";
import * as beasts from "./beasts";
import { toTheDead } from "./to-the-dead";
import { preferWays } from "./prefer-ways";
import { cap, isNight, isFullMoon, isBloodMoon, fullMoonTonight, morphOf } from "./zone-util";
import * as events from "./events";
import * as styles from "./styles";
import * as cave from "./cave";
import * as caveShift from "./cave-shift";
import * as ratnest from "./ratnest";
import * as worldwork from "./worldwork";
import * as cavework from "./cavework";
import { routeDist } from "./routes";
import * as wildTraits from "./wild-traits";
import * as whiteroe from "./whiteroe";
import * as groups from "./groups";
import * as squads from "./squads";
import { underCover, MAP_QUARTERS } from "./detail";
import * as floorstamp from "./floorstamp";
import {
  tiedHome, FORGET_MS, FORGET_DEFAULT, GRUDGE_MAX, SCAVENGERS, CARRION_TOO, trueScavenger, boldFromKills, eatsCarrion, haulsLoot, HYENA_LINE, DRINKERS, AGGRO_SCAVENGERS, SCAVENGER_BOLD_AT, SCAVENGER_CARRY_CAP, SCOOP_GRACE_MS, SCOOP_NOSE_MS, SCENT_FRESH_MS, SCENT_HEED_ODDS,
  HOARDERS, HOARD_CARRY_CAP, HOARD_KEEP, HOARD_DEN_MS, HOARD_TRAIL_MS, HOARD_SPOOK_MS,
  CUDDLE_ODDS, CUDDLE_COLD_MULT, MOURN_FRESH_MS, MOURN_VIGIL_MS, MURMUR_ODDS, MURMUR_BLOOD_ODDS, MURMUR_COOLDOWN_MS,
  BLOOD_MOON_HOLLOW_DMG_MULT, BLOOD_MOON_EYES_READ, BLOOD_MOON_EYES_ROOM, BLOOD_MOON_WAKERS, BLOOD_MOON_WAKE_TELLS,
  RANGERS, RANGE_BANDS, RANGE_CHECK_MS, RANGE_STAY_MS, RANGE_THINNED, RANGE_CRASHED, CULLERS, RANGE_BREAK_LOST,
  HOARD_COVET_RARITY, HOARD_COVET_ODDS, HOARD_COVET_MS, HOARD_COVET_LINES, RARITY_RANK,
  PACK_HOLDERS, PREY_BREAK_ODDS, PREY_WORRY_MULT, HOLD_LINES, BREAK_LINES,
  CANTOR_SING_ODDS, CANTOR_SONG_MS, CANTOR_SONG_LINES, CANTOR_HELD_LINES, CANTOR_END_LINES,
  DRILL_ODDS, DRILL_RANK, DRILL_SOLDIERS, DRILL_LINES, DRILL_RANK_LINES, DEAD_WORK_ODDS, DEAD_WORK_LINES, GHOST_FLOCK_ODDS, GHOST_FLOCK_LINES, MILKER_GOATS, MILKING_ODDS, MILKING_LINES, MILKED_GOAT_LINES, CHAINMAN_COUNT_ODDS, CHAINMAN_LINES,
  SUMMER_PEOPLE, SUMMER_DANCE_ODDS, SUMMER_DANCE_MS, SUMMER_DANCE_BEGIN_LINES, SUMMER_DANCE_JOIN_LINES, SUMMER_DANCE_DOG_LINE, SUMMER_DANCE_END_LINES, SUMMER_DANCE_SOUNDS, WITNESSED_ODDS, WITNESSED_LINES, PAIR_LINES, PRESENCE_ODDS, PRESENCE_ROOM_MS, PRESENCE_LINES, PRESENCE_OWN, PRESENCE_HANGING, FOLK, CUTTHROATS,
  ALARM_CALLERS, ALARM_CALL_WORDS, ALARM_HEEDS, WINDS_UP, WINDUP_MS, LORE_LINE, ALARM_AVOID_MS, ALARM_DRAW_ODDS, PACK_CALLERS, PACK_CALL_ODDS,
  CROUCH_SETTLE_ODDS, CROUCH_SETTLE,
  MEAL_GRAZE, MEAL_ITEM, MEAL_CORPSE, SMALL_PREY, HUNGER_MAX, HUNGER_FLOOR, STOMACH_MEAL, mealOf, FORAGE_FIND_MS, HUNT_SUCCESS, HUNT_SUCCESS_DEFAULT, PREY_SETTLE_MS, HUNT_REST_MIN, HUNT_REST_MAX, CHASE_RUSH_MS, DARK_HUNT_MULT, DAY_BLIND_HUNTERS, DAY_BLIND_MULT, SIGHT_HUNTERS, SIGHT_DARK_MULT,
  NAPPERS, NOCTURNAL, REST_LINES, FLEE_WIND_MIN, FLEE_WIND_MAX, FLEE_WIND_MS, FLEE_SHOWN_MS, NAP_ODDS, NAP_MIN_MS, NAP_MAX_MS, GORGE_NAP_ODDS, NAP_ODDS_DAY_OUT, NAP_ODDS_NIGHT_OUT, NAP_ODDS_MOON_OUT,
  MOON_PACK_HUNT_MULT, MOON_PACK_CALL_MULT, ALARM_MOON_ODDS,
  WATER_ROOMS, THIRST_MIN_MS, THIRST_MAX_MS, THIRST_RADIUS, THIRST_LATE_MS,
  RAT_AVOID_MS, WHISTLE_AVOID_MS, DINNER_LAUGH_ODDS, LURKER_DRIFT_MS, SUN_LINES, OPEN_LURKERS, AMBUSH_ONLY, LURKER_HUNT_RADIUS, LURKER_HUNT_DRIFT_MS, LURKER_CROWD, RAT_RIVALS, RIVAL_AVOID_MS, RIVAL_REST_MS, DARK_ROOMS, THIEVES,
  PREYS_ON, PACK_PREY, PREDATION_ODDS, STARVE_HUNTERS, SMALL_HUNTERS, ECO_LINES, ECO_SLOWEST, CARRION_ROOMS, HUNTS_NOT_CARRION,
  SUMMIT_BOSS, SUMMIT_BOSSES, DRAKE_ROUSED_MS, DRAKE_WINDUP_MS, DRAKE_BREATH_EVERY_MS, DRAKE_BREATH_MIN, DRAKE_BREATH_MAX,
  DRAKE_AIR_MS, DRAKE_AIR_EVERY_MS, DRAKE_AIR_AT, DRAKE_DIVE_MIN, DRAKE_DIVE_MAX, ARMOR_K,
  DRAKE_RANGE, DRAKE_NORTH, DRAKE_NORTH_ODDS, DRAKE_FLIES, drakeRoute, drakeSky, drakeStands, DRAKE_TURN_MIN, DRAKE_PREY_MIN_HP, DRAKE_OVER, DRAKE_HUNT_WAIT_MS, DRAKE_HUNGER_MULT, SLOW_EATERS, DRAKE_AFIELD_MS, DRAKE_HOME_LEG_MS, LIVING_PEOPLE,
  STANCE, WOUNDED_FRACTION, WOUNDED_DMG_MULT, DEEP_HEART, KINGS_ROOMS_DEEP,
  WARY_BOLT_ODDS, SCAVENGER_HEAL, bodyOf, CORPSE_TRACES, DEN_MOVES, CROWS, CROW_ROUSE_RADIUS, CROW_CALL_ODDS, KILL_TAKERS, KILL_FRESH_MS, MOBBED_OWLS, OWL_MOB_REARM_MS, NOISE_COVER, CAVE_DWELLERS, DEFENDS_CAVE, HUNTS_WHEN_HUNGRY, CAVE_HOLD_MIN_MS, CAVE_HOLD_MAX_MS, DIRE_ROUSE_MS, HOLLOW, CORRODERS, LISTENERS, LURKERS, ROOTED, PROVISIONED, DROWNERS, VERMIN, FORAGE_ROOMS, FORAGE_HEAL, FORAGE_RAIN_MULT, MAST_FORAGE_MULT, WRACK_FORAGE_MULT, GRAZERS, MOB_TRAIT_ODDS, MOB_BAD_SHARE, FLIGHT_BATS, NOT_UNDERGROUND, MOB_ARMOR_TOP, MOB_TRAIT_HP, MOB_TRAIT_DMG, MOB_BRINE_SLOW_MULT, MOB_TRAIT_TELL, MOB_TRAITS, MOB_HELD_RECHECK_MS, MOB_STARVELING_MULT, MOB_BONE_CRACKER_MULT, MOB_BOLTHOLE_MULT, MOB_HALFBLIND_MULT,
  HEARTH_DRAW_EVERY_MS, HEARTH_DRAW_ODDS,
  FLIERS, RUNNERS, NOISE_SHY, BROWSERS, CRAG_ROOMS, BROODERS, SENTINELS, AGGRESSIVE, GUARDIANS, roamsDens, roamsIn, groupOf, WALKING_DEAD, CAVE_WALKERS, DIGGER_GAP, DIGGER_WAIT_MIN_MS, DIGGER_WAIT_MAX_MS, FOOD_FLIERS, BIRD_CATCH_MULT, REED_COVER, REED_COVER_MULT, SETTLES_BY_GRAZING, SETTLES_BY_SCRAPS, ROUND_RANGE, SURFACE_FORAGE, SENTINEL_ROOMS, FEARS_FIRE, FIRE_ITEMS, FIRE_FLEE_CHANCE, SURFACERS, SURFACE_ROOMS, PATROLS, DIGGERS_ROUND, HUNTS_OFF_GROUND, patrolRoute, HUNGRY_AT, GRAZE_AT, STARVING_AT, TERRITORY_RADIUS, CROWD_CAP, ROOM_HOLDS, roomTaken, NOISE_HEED_ODDS,
  SHADOWS, SHADOW_PACE_ODDS, SHADOW_REACH, SHADOW_KEEP,
  RAVEN_SCOOPERS, RAVEN_NEST_ROOMS, RAVEN_NEST_CAP,
  WAITING_VULTURES, VULTURE_SMELL_ROOMS, VULTURE_LOSE_AT, VULTURE_CHECK_MS, SILENT_HUNTERS,
  MIGRATION_FACTOR, MIGRATION_MIN_FACTOR, BROOD_CAP, BROOD_INTERVAL_MS, BROOD_NESTS, BROOD_BIRTH, HURT_STYLE, FLEE_TELL, FIRE_FLEE_OUT,
  QUIET_WANDER_MULT, QUIET_HEED_MULT, SHADOW_WANDER_MULT, MIGRANTS, MIGRATE_BANDS, CAVE_CROSSERS, MIGRATE_QUARTERS, MIGRATE_ODDS, PITS_ROOMS, MIGRATE_KEEP, DRIFT_SETTLE_MIN, DRIFT_GIVES_UP,
  MOVE_SOUNDS, WANDER_MIN_MS, WANDER_MAX_MS, SLOW_WALKERS, MOUTHS, QUIET_WAKE_MULT, NOISY_LOAD,
  HUNGER_PER_MIN, COLD_HUNGER_MULT, HUDDLE_NAP_MULT, SLEEP_HUNGER_MULT,
  DEEP_ROOMS, SURFACED_STALE_MS, OUTDOOR_ROOMS, WARRENS_ROOMS, ESCAPE_TMPL, FORTRESS_BANDS, SURFACE_BANDS,
  HUNT_RANGE, HUNT_RECHECK_MS, MORPHS, MOUNTAIN_HEARD_BANDS, BOSS_ROUSE_ODDS, BEAKS, COILS,
  VARIANT_HOMES,
  groundWord,
  TURNING_BOARS, PRICKLY, MOSS_HIDDEN, OWN_FORAGE_ROOMS, OWN_FORAGE_RANGE, BODY_ERRANDS, BODY_ERRAND_RANGE, BIG_GAME_FIRST, PACK_QUARRY, OWN_FORAGE_MEAL_LEFT,
  SURPLUS_KILLERS, SURPLUS_ODDS, SURPLUS_REARM_MS, WOLF_TESTERS, TEST_START_ODDS, TEST_GAP_MIN_MS, TEST_GAP_MAX_MS,
  TEST_FEINTS, TEST_FORGET_MS, TEST_RUSH_LINES,
  RAT_KING, MUCK_EATERS, KILL_LEFT_SHARE, KILL_LEFT_MIN_BODY, WHITE_ROE, FEVER_RAT, bossStands, FEVER_GRAVES, RAT_KING_RATS, HOARD_HOLE, HOARD_HOLE_CAP,
  EAT_SHOW_MS, MEAL_MIN_MS, EAT_SAY_MIN_MS, EAT_SAY_MAX_MS, EAT_WORDS,
  RIVAL_LINES, DROWNED_GOD, KING_WORDS, GOD_REMEMBERS_MS, HARVEST_MEAL_MULT, FLOOD_FEEDERS, FLOOD_MEAL_MULT, FLOOD_WALKERS, FLOOD_WALK_RANGE, PALE_RARE_MULT,
  TRACE_LIFE_MS,
} from "./zone-data";

  // Roll a spawn's bloodline: usually the ordinary version, rarely the mean
  // cousin. Shared by first-light seeding and migration refills.
export function rollBloodline(z: ZoneDO, tmpl: MobTemplate, room?: string): MobTemplate {
    const world = z.world!;
    for (const v of world.mobVariants) {
      // Under the pale moon the rare blood comes far more often (zone-data MOON_KINDS).
      if (v.baseId !== tmpl.id || !chance(v.chance * (fullMoonTonight() === "pale" ? PALE_RARE_MULT : 1))) continue;
      // The white roe is the wood's: a roe born anywhere else stays a plain roe.
      if (v.variantId === WHITE_ROE && (!room || z.regionOf(room) !== "wood")) continue;
      // A nester is immortal and sessile, so every extra mother is forever.
      // Her law (rome, 2026-07-10): mothers may spread across the dungeon, but
      // only into a den of her line, and never two to a room — a promotion
      // needs a known destination that's a vacant nest.
      if (BROODERS.has(v.variantId)) {
        if (!room) continue;
        const denRooms = new Set(BROOD_NESTS[v.variantId] ??
          world.mobSpawns.filter((s) => s.template_id === tmpl.id || s.template_id === v.variantId).map((s) => s.room_id),
        );
        if (!denRooms.has(room)) continue;
        let occupied = false;
        for (const c of z.creatures.values()) {
          if (c.templateId === v.variantId && c.roomId === room) { occupied = true; break; }
        }
        if (occupied) continue;
      }
      const vt = world.mobTemplates.get(v.variantId);
      if (vt) return vt;
    }
    return tmpl;
  }

// Where a rolled bloodline lives: its own room if it has one (VARIANT_HOMES),
// else the den it was rolled for. Every place that rolls a bloodline passes its
// den through here, so the Drowned God is never seated on the Forgotten King's
// throne.
export function bloodlineHome(z: ZoneDO, tmpl: MobTemplate, den: string): string {
  const own = VARIANT_HOMES.get(tmpl.id);
  return own && z.world!.rooms.has(own) ? own : den;
}

// A king rolled before the kings had rooms of their own is still sitting on the
// old throne in the saved state. On load, send each one home. They are bosses
// and would never walk there on their own. Returns how many moved.
// WHAT THE WOOD'S NEW ANIMALS DO WHEN THEY WALK IN SOMEWHERE (mig 321). One
// hook on every step, each habit gated on its own set, so it costs nothing for
// a creature none of them name.
export async function arrivalHabits(z: ZoneDO, creature: Creature, tmpl: MobTemplate, now: number, silent: boolean): Promise<void> {
  const here = creature.roomId;
  const world = z.world!;
  // A DEN'S STAKES (mig 327): the first thing onto staked ground after dark
  // runs onto them, once a night, and is hurt but never killed by it.
  const staked = den.stakesBite(z, here, { name: tmpl.name, hp: creature.hp, maxHp: tmpl.max_hp }, silent);
  if (staked) creature.hp -= staked;
  // Off the list of who is in the room (2026-12-24): asking every creature in the
  // world at every step into a room was 29% of a night's catch-up. Same creatures,
  // same order, but for one in the air: it is in no room, and a raven that had
  // flown off was told as one of "the other crows here".
  const others = z.creaturesInRoom(here).filter((c) => c.id !== creature.id);
  // The bear takes the wolves' kill.
  const gives = KILL_TAKERS.get(tmpl.id);
  if (gives && !creature.target) {
    const kill = (z.traces.get(here) ?? []).find((t) => t.kind === "blood" && t.prey && now - t.at < KILL_FRESH_MS && edibleBody(t)); // a kill picked clean is not worth taking
    const wolves = others.filter((c) => gives.has(c.templateId) && !c.target);
    if (kill && wolves.length) {
      if (!silent) {
        // the hush's kill is named as the hush's (2026-11-19); the wolves' reads as it always did
        const hush = wolves.every((w) => w.templateId === "the-hush"), one = hush && wolves.length === 1;
        z.roomFeed(here, `${cap(tmpl.name)} comes in on ${hush ? (one ? "the hush at its" : "the hushes at their") : "the wolves at their"} kill and does not slow down. ${one ? "It gives it up to it and goes" : "They give it up to it and go"}, and it puts its head down to what ${one ? "it leaves" : "they leave"}.`, undefined, false);
        z.roomSound(here, "Snarling {dir}, and then a deep cough that ends it.", undefined, undefined, false, { mob: tmpl.id, act: "fight" });
      }
      for (const w of wolves) offTheBody(z, w, now); // what they had not eaten goes back on the kill
      for (const w of wolves) await creatureMoves(z, w, now, "flee", silent);
      const kb = eatsOffKill(z, creature, kill.prey!, now, Math.min(0, creature.hunger)); // eats what they left, not a fresh kill
      ate(creature, now, undefined, kb.drop, kb.body, kill.prey);
      keepTillEaten(creature, kb.trace);
      healCreature(creature, tmpl.max_hp, 8);
      if (!silent) { z.fxFed(here, tmpl.id); z.refreshRoomCtx(here); }
    }
  }
  // The crows mob the owl, by day.
  if (CROWS.has(tmpl.id) && !creature.target && !isNight(now)) {
    const owl = others.find((c) => MOBBED_OWLS.has(c.templateId) && !c.target && (!c.mobbedAt || now - c.mobbedAt > OWL_MOB_REARM_MS));
    if (owl) {
      owl.mobbedAt = now;
      owl.asleep = false;
      owl.sleepUntil = undefined;
      const ot = world.mobTemplates.get(owl.templateId)!;
      // A CROWD ONLY OF REAL CROWS (2026-12-03): one crow alone once raised "crows
      // from every side". The crowd is the crows awake here; the ones called from
      // off are only heard answering; and the owl goes only if it has somewhere to go.
      const crowsHere = others.filter((c) => CROWS.has(c.templateId) && !c.target && !c.asleep).length;
      let called = 0;
      for (const c of z.creatures.values()) {
        if (c.id === creature.id || !CROWS.has(c.templateId) || c.target || c.asleep || c.aloft !== undefined) continue;
        const d = z.roomDist(c.roomId, here);
        if (d === 0 || d > CROW_ROUSE_RADIUS || !chance(CROW_CALL_ODDS)) continue;
        // The curious walk follows one door, so aim it at the next room on the
        // way: a crow next door arrives, one further off closes the distance.
        const step = (world.exits.get(c.roomId) ?? []).find((e) => z.roomDist(e.to_room, here) < d);
        if (step) { c.curious = step.to_room; called++; }
      }
      if (!silent) {
        const crowd = crowsHere > 0
          ? `, and the other crows here go up with it${called ? " and more come shouting in from off in the trees" : ""}`
          : called ? ", and somewhere off in the trees other crows answer it" : ", alone, over and over";
        z.roomFeed(here, `${cap(tmpl.name)} finds ${ot.name} on its roost and goes up shouting${crowd}. The owl sits it out as long as it can.`, undefined, false);
        z.roomSound(here, crowsHere > 0 ? "Crows {dir}, a great many of them, all shouting at the same tree." : "A crow {dir}, shouting and shouting at one tree.", undefined, undefined, false, { mob: tmpl.id, act: "call" });
      }
      await creatureMoves(z, owl, now, "flee", silent);
      if (!silent && owl.roomId === here && owl.hp > 0) z.roomFeed(here, `${cap(ot.name)} hunches deeper on its roost and stays where it is; there is nowhere it means to go.`, undefined, false);
    }
  }
  // A hunter coming in shuts the hedgehog up, and the quiet is a tell.
  if (PREYS_ON.has(tmpl.id) && !NOISE_COVER[tmpl.id]) {
    for (const h of others) {
      if (!NOISE_COVER[h.templateId] || h.asleep || (h.hushedAt && now - h.hushedAt < 5 * 60_000)) continue;
      h.hushedAt = now;
      if (!silent) z.roomFeed(here, "The snuffling in the leaves stops dead.", undefined, false);
    }
  }
}

// Is a noise cover rooting in this room, with nothing that hunts in there to
// shut it up? Then what a wanderer makes here is that much harder to hear.
export function noiseCover(z: ZoneDO, roomId: string): number {
  return roomNoiseCover(z, roomId) ?? 1;
}

// An empty room has no sleepers or listeners either. Include airborne
// creatures just as the original scan did, unlike the ground room index.
function roomNoiseCover(z: ZoneDO, roomId: string): number | undefined {
  let mult = 1, hunter = false, occupied = false;
  z.creatures.forEach(c => {
    if (c.roomId !== roomId) return;
    occupied = true;
    if (NOISE_COVER[c.templateId] && !c.asleep) mult = Math.min(mult, NOISE_COVER[c.templateId]);
    else if (PREYS_ON.has(c.templateId)) hunter = true;
  });
  return occupied ? (hunter ? 1 : mult) : undefined;
}

// When a cave dweller's spell is up it takes a cave no other of its kind holds
// (never the one it is in) and makes that home; the walking is the territory
// pull's. It leaves its sign in the cave it gave up. A first look only starts
// the clock, so a bear loaded mid-spell does not move house on its first step.
export function caveTurn(z: ZoneDO, creature: Creature, now: number): void {
  const caves = (CAVE_DWELLERS.get(creature.templateId) ?? []).filter((r) => z.world!.rooms.has(r));
  if (!caves.length) return;
  const spell = () => now + randInt(CAVE_HOLD_MIN_MS, CAVE_HOLD_MAX_MS);
  if (creature.caveUntil === undefined) { creature.caveUntil = spell(); return; }
  if (now < creature.caveUntil) return;
  const held = new Set<string>();
  for (const c of z.creatures.values()) if (c.id !== creature.id && c.templateId === creature.templateId && c.home) held.add(c.home);
  const free = caves.filter((r) => r !== creature.home && !held.has(r));
  creature.caveUntil = spell();
  if (!free.length) return;
  const was = creature.home;
  creature.home = free[randInt(0, free.length - 1)];
  if (was && caves.includes(was)) z.addTrace(was, { kind: "den", at: now });
}

// A moved den takes its standing creature with it (zone-data DEN_MOVES), on
// load, never one in a fight. Returns how many went.
export function moveDens(z: ZoneDO): number {
  let moved = 0;
  for (const s of z.world!.mobSpawns) {
    const was = DEN_MOVES.get(s.id);
    if (!was || !z.world!.rooms.has(s.room_id)) continue;
    const c = z.creatures.get(s.id)
      ?? [...z.creatures.values()].find((k) => k.templateId === s.template_id && k.home === was);
    if (!c || c.home === s.room_id || c.target) continue;
    c.home = s.room_id;
    c.roomId = s.room_id;
    moved++;
  }
  return moved;
}

export function rehomeVariants(z: ZoneDO): number {
  let moved = 0;
  for (const c of z.creatures.values()) {
    const own = VARIANT_HOMES.get(c.templateId);
    if (!own || !z.world!.rooms.has(own) || c.home === own) continue;
    c.home = own;
    c.roomId = own;
    c.target = null;
    moved++;
  }
  return moved;
}

  // Never carry more of a bloodline than its dens allow. A deploy that retires
  // spawn rows (as the variant dens were) leaves their creatures alive in the
  // saved state — and a brood-mother that lost her nest keeps birthing into it.
  // This trims each overstocked bloodline back to its base cap on load, shedding
  // the STRAYS first: whatever stands off any den, farthest out (an evicted
  // fixture, a nest pup), and a variant before the plain stock. Den-standing
  // population is untouched, so a healthy world no-ops. Returns the cull count.
// MOB TRAIT LOTTERY — a spawn rolls a trait off its FAMILY's pool (never a
// global pool; a deer doesn't roll "bloodthirsty"). A trait can be a boon or a
// flaw (MOB_BAD_SHARE). The pool only lists WIRED traits — a trait that rolls
// but does nothing is a lie.
function mobFamily(tmpl: MobTemplate): string | null {
  if (HOLLOW.has(tmpl.id)) return "hollow";
  if (DROWNERS.has(tmpl.id)) return "drowner";
  if (LURKERS.has(tmpl.id)) return "lurker";
  if (THIEVES.has(tmpl.id)) return "thief";
  if (trueScavenger(tmpl.id)) return "scavenger"; // the ones that eat the dead besides keep their own kind
  if (GRAZERS.has(tmpl.id) || RUNNERS.has(tmpl.id)) return "runner";
  if (PREYS_ON.has(tmpl.id)) return "hunter"; // the toothed things that prey on others
  // VERMIN AND COILS LAST, and they catch FAR less than the size of those sets
  // suggests — measured, not assumed, because assuming is how this went wrong
  // the first time. Almost everything in both is already claimed above: the rats
  // are GRAZERS, the vultures are SCAVENGERS, the ravens are THIEVES, the congers
  // are DROWNERS, the eels and most adders come out with the grazers. Three
  // animals in the whole roster reach these two lines. They are here so those
  // three can roll at all, and for no larger reason than that.
  if (VERMIN.has(tmpl.id)) return "vermin";
  if (COILS.has(tmpl.id)) return "coil";
  // There is deliberately NO fallback past this point. A creature that reaches
  // the end rolls nothing, and the ones that do are listed in zone-data above
  // MOB_TRAITS — the provisioned men, the sentinels, the corroder, the Gaunt.
  return null;
}

// WHO IN A FAMILY MAY ROLL WHICH (2026-11-25, the eight from the cave): a family
// is broad, and a trait that cannot do anything on the body that rolls it is a
// lie. Walking to a sound or a light needs a thing that leaves its ground (an
// AGGRESSIVE one at home never takes the first step); shying from a fight needs
// a thing that starts them; staying home from the roost needs a roost that goes.
const walksOff = (id: string): boolean =>
  !SENTINELS.has(id) && !ROOTED.has(id) && !BROODERS.has(id) && !GUARDIANS.has(id)
  && (!DROWNERS.has(id) || WALKING_DEAD.has(id))
  && (!AGGRESSIVE.has(id) || WALKING_DEAD.has(id) || OPEN_LURKERS.has(id) || CAVE_WALKERS.has(id));
const startsFights = (id: string): boolean =>
  AGGRESSIVE.has(id) || LURKERS.has(id) || DEFENDS_CAVE.has(id)
  || (STARVE_HUNTERS.has(id) && !SMALL_HUNTERS.has(id) && !HOLLOW.has(id));
const TRAIT_FITS: Record<string, (id: string) => boolean> = {
  "long-eared": walksOff,
  "flame-drawn": walksOff,
  "light-shy": startsFights,
  "roost-bound": (id) => FLIGHT_BATS.has(id),
};

/** `underground` = it spawns in the cave, where there is no tide and no bell. */
export function rollMobTraits(tmpl: MobTemplate, underground = false): string[] {
  if (tmpl.is_boss) return [];
  const fam = mobFamily(tmpl);
  const pool = fam ? MOB_TRAITS[fam] : undefined;
  if (!pool) return [];
  if (!chance(MOB_TRAIT_ODDS)) return [];
  const fits = (t: string) => (TRAIT_FITS[t]?.(tmpl.id) ?? true) && !(underground && NOT_UNDERGROUND.has(t));
  const good = pool.good.filter(fits), bad = pool.bad.filter(fits);
  // A boon or a flaw; a family with only one side falls through to the side it
  // has (a runt-only runner must not halve its odds for the lack of a boon).
  const side = good.length && bad.length
    ? (chance(MOB_BAD_SHARE) ? bad : good)
    : (good.length ? good : bad);
  if (!side.length) return [];
  return [pick(side)];
}

// Spawn-time hp multiplier for the rolled traits (runt, thin). Nothing else
// touches this: the stat lives here, the behavior checks live at their own
// levers (flee, drop, hit).
export function mobHpMult(traits: string[] | undefined): number {
  let m = 1;
  for (const t of traits ?? []) m = Math.min(m, MOB_TRAIT_HP[t] ?? 1);
  return m;
}

// Hit-time damage multiplier (snag-toothed) — same shape, at the damage lever.
export function mobDmgMult(traits: string[] | undefined): number {
  let m = 1;
  for (const t of traits ?? []) m = Math.min(m, MOB_TRAIT_DMG[t] ?? 1);
  return m;
}

// WHAT THIS THING IS WEARING. `still-harnessed` is a skeleton that never got
// stripped — it is still in the kit it died in — and armor in this world is a
// FLAT subtraction, so one point is worth most against a fast weapon and least
// against a maul, which is exactly the right shape for a body in a cuirass.
//
// Every site that reads a creature's armor for damage reads it through here:
// the typed attack, the throw, the automatic round, and the vitals lottery
// (a covered throat is a harder throat to find). Splitting that — arming it on
// one path and not another — is how a trait becomes a thing players cannot
// learn, because it would only be true when they attacked a particular way.
export function mobArmor(tmpl: MobTemplate, creature: Creature): number {
  const base = tmpl.armor + (creature.traits?.includes("still-harnessed") ? 1 : 0);
  // stone-skinned: a hard hide, never past the mob ceiling (wild-traits.ts).
  return creature.traits?.includes("stone-skinned") && base < MOB_ARMOR_TOP ? base + 1 : base;
}

// NO TRAIT IN THIS LOTTERY ADDS A BODY (rome, 2026-08-24). `pair-bonded` and
// `splits-on-death` were both cut here, and the reason is the same for both:
// the world's population cap is derived from mob_spawns, one row one creature
// (reconcilePopulation), so anything that puts a second body on a spawn's ledger
// is over cap the moment it exists. The cull runs at world load — every DO
// restart, which is every deploy — and it takes the surplus back, tie-breaking
// on distance-to-den, which for two animals standing in the same room is a coin
// toss. So a pair was reliably becoming a single, and it could just as easily be
// the traited one that went.
//
// That could have been fixed by teaching the cap to count them. It was cut
// instead: a trait whose whole claim is "there are two of it" has to be able to
// promise that, and the ledger this world runs on is not built to hold it.
//
// The rule that falls out, and the one to keep: A TRAIT MAY CHANGE A CREATURE.
// IT MAY NOT CREATE ONE. Everything left in MOB_TRAITS changes what a body does
// — how hard it hits, when it runs, what it leaves, what it will not walk past.
// Population belongs to the ecology, and the ecology has one door.
export function reconcilePopulation(z: ZoneDO, world: World): number {
    const caps = new Map<string, number>();
    const dens = new Map<string, string[]>(); // bloodline base -> its den rooms
    for (const s of world.mobSpawns) {
      caps.set(s.template_id, (caps.get(s.template_id) ?? 0) + 1);
      const list = dens.get(s.template_id) ?? [];
      list.push(s.room_id);
      dens.set(s.template_id, list);
    }
    const byLine = new Map<string, Creature[]>();
    for (const c of z.creatures.values()) {
      if (c.wild?.squat) continue; // counted by the farm he is in (steading.ts)
      // Same own-row rule as scheduleArrivals: a variant with its own dens is
      // its own line here, so a warren that piled up seeded mothers sheds them
      // on the next load instead of hiding them inside the rat count.
      // The white roe is its own line too, whatever it is a variant of: it
      // comes by its own roll (whiteroe.ts), and is never counted as a spare roe.
      // ...and the brood-rat, which has no spawn row since she comes only from a nest (ratnest.ts).
      const line = caps.has(c.templateId) || c.templateId === WHITE_ROE || c.templateId === FEVER_RAT || c.templateId === ratnest.BROOD_RAT ? c.templateId : (z.variantBase.get(c.templateId) ?? c.templateId);
      const list = byLine.get(line) ?? [];
      list.push(c);
      byLine.set(line, list);
    }
    let culled = 0;
    const named = new Set<string>();
    const noteJob = (j: { target?: string; parts?: { id?: string }[] }) => { if (j.target) named.add(j.target); for (const p of j.parts ?? []) if (p.id) named.add(p.id); };
    for (const t of z.jobsTaken.values()) noteJob(t.job);
    for (const b of z.jobBoards.values()) for (const j of b.jobs) noteJob(j);
    for (const [line, list] of byLine) {
      // Mothers keep their own law (rome, 2026-07-10): one to a room, dens of
      // her line only. Anything stacked or off-den sheds; the spread ones stay.
      // The brood-rat's nest is wherever she made it, one to a room, and never
      // more than one for every ten rats the world spawns (ratnest.motherCap).
      if (line === ratnest.BROOD_RAT) {
        const seated = new Set<string>(), most = ratnest.motherCap(z);
        for (const c of list) {
          if (seated.has(c.roomId) || seated.size >= most) { z.creatures.delete(c.id); culled++; }
          else seated.add(c.roomId);
        }
        continue;
      }
      if (BROODERS.has(line)) {
        const base = z.variantBase.get(line) ?? line;
        const denRooms = new Set(BROOD_NESTS[line] ??
          world.mobSpawns.filter((s) => s.template_id === line || s.template_id === base).map((s) => s.room_id),
        );
        const seated = new Set<string>();
        for (const c of list) {
          if (!denRooms.has(c.roomId) || seated.has(c.roomId)) { z.creatures.delete(c.id); culled++; }
          else seated.add(c.roomId);
        }
        continue;
      }
      // THE RAT KING has no spawn row: it comes by a roll (ratking.ts). Without
      // this every deploy would cull it as an overstock of nothing. One, never more.
      // The white roe is the same: no row, one at most. And the fever rat
      // (feverrat.ts), which comes up with the fever.
      const cap = line === RAT_KING || line === WHITE_ROE ? 1 : line === FEVER_RAT ? Object.keys(FEVER_GRAVES).length : caps.get(line) ?? 0; // one fever rat to each graves
      if (list.length <= cap) continue;
      const homes = dens.get(line) ?? [];
      const distToDen = (c: Creature) => homes.length
        ? Math.min(...homes.map((h) => z.roomDist(c.roomId, h)))
        : Number.POSITIVE_INFINITY;
      // Most-removable first: farthest from a den, then variants before base.
      // A beast a keeper's note names, taken or posted, goes last of all (B61).
      const doomed = [...list].sort((a, b) => {
        const na = named.has(a.id) ? 1 : 0, nb = named.has(b.id) ? 1 : 0;
        if (na !== nb) return na - nb;
        const da = distToDen(a), db = distToDen(b);
        if (da !== db) return db - da;
        const va = z.variantBase.has(a.templateId) ? 0 : 1;
        const vb = z.variantBase.has(b.templateId) ? 0 : 1;
        return va - vb;
      }).slice(0, list.length - cap);
      for (const c of doomed) { z.creatures.delete(c.id); culled++; }
    }
    if (culled) z.noteCreaturesChanged();
    return culled;
  }

  // How long this creature holds a grudge. The boss never forgets.
export function forgetMs(z: ZoneDO, tmpl: MobTemplate): number {
    return tmpl.is_boss ? Infinity : (FORGET_MS[tmpl.id] ?? FORGET_DEFAULT);
  }

  // Does it still remember (and still hate) this pubkey? Expired grudges don't
  // count even if they haven't been pruned from the array yet.
export function remembers(z: ZoneDO, creature: Creature, pubkey: string, now: number): boolean {
  if (creature.town?.day) return false; // one of Godleave's about an ordinary day: he sees nobody (goodleave.ts)
    const ms = forgetMs(z, z.world!.mobTemplates.get(creature.templateId)!);
    return creature.grudges.some((g) => g.pk === pubkey && now - g.at < ms);
  }

export function addGrudge(z: ZoneDO, creature: Creature, pubkey: string): void {
    const now = Date.now();
    const existing = creature.grudges.find((g) => g.pk === pubkey);
    if (existing) { existing.at = now; return; } // fresh blood renews the memory
    creature.grudges.push({ pk: pubkey, at: now });
    if (creature.grudges.length > GRUDGE_MAX) creature.grudges.shift();
  }

  // THE DEN REMEMBERS (rome, 2026-07-17): a routed survivor carries its grudge
  // home. When a fleeing creature arrives among its own bloodline, the kin in
  // that room inherit every grudge it holds — BACKDATED to half their forget
  // window, so a told fear fades twice as fast as a felt one. No new
  // bookkeeping: the contagion rides the same {pk, at} decay that already
  // governs memory, and `remembers()` does the rest (an inheritor greets the
  // grudge-bearer on sight, exactly as if it had been hit itself). Farm one
  // den and the third rat already hates you — reputation with a bloodline,
  // emergent. An empty bolt-hole teaches no one; the fear needs kin to hear it.
export function shareGrudges(z: ZoneDO, fled: Creature, now: number): void {
    if (!fled.grudges.length) return;
    const line = z.variantBase.get(fled.templateId) ?? fled.templateId;
    let told = false;
    for (const kin of z.creatures.values()) {
      if (kin.id === fled.id || kin.roomId !== fled.roomId) continue;
      if ((z.variantBase.get(kin.templateId) ?? kin.templateId) !== line) continue;
      const kinTmpl = z.world!.mobTemplates.get(kin.templateId);
      const window = kinTmpl ? forgetMs(z, kinTmpl) : FORGET_DEFAULT;
      // (A boss's window is Infinity — it never forgets, so nothing to halve:
      // an inherited grudge lands full-fresh on it. Fitting for a king.)
      const inheritedAt = Number.isFinite(window) ? now - Math.floor(window / 2) : now;
      for (const g of fled.grudges) {
        const existing = kin.grudges.find((k) => k.pk === g.pk);
        // A memory it already holds fresher stays its own; a told one never
        // lands fresher than half-spent (and never fresher than the source).
        if (existing) { if (existing.at < Math.min(g.at, inheritedAt)) existing.at = Math.min(g.at, inheritedAt); continue; }
        kin.grudges.push({ pk: g.pk, at: Math.min(g.at, inheritedAt) });
        if (kin.grudges.length > GRUDGE_MAX) kin.grudges.shift();
        told = true;
      }
    }
    if (told) {
      const tmpl = z.world!.mobTemplates.get(fled.templateId)!;
      // Local color only — the den's whisper is not the relay's business.
      z.roomFeed(fled.roomId, `${cap(tmpl.name)} arrives at a panic, and the others take it in. Something passes between them.`, undefined, false);
    }
  }

// A fight breaking out in a room pulls in the creatures ALREADY standing in it,
// not just the ones drawn from next door by the noise (rome, 2026-07-13). No
// "arrives" beat — they were here; they just turn on you. Same exemptions as
// the noise-draw so behaviour stays one law: the scary rat (fleet-rat) watches
// and never scrums, the bone-sleepers (LISTENERS) stay dormant till you MOVE,
// the brood-mother spawns rather than brawls, and the posted / water-holding /
// carrion kinds keep to their own business. Fired from combatNoise, so it rolls
// NOISE_HEED_ODDS once per ring — the room piles on in a stagger, not at once.
export function joinSameRoomFight(z: ZoneDO, roomId: string): void {
    for (const creature of z.creatures.values()) {
      if (creature.roomId !== roomId || creature.target || creature.asleep || creature.hidden) continue;
      const tmpl = z.world!.mobTemplates.get(creature.templateId);
      if (!tmpl) continue;
      if (tmpl.is_boss) continue;                                   // the king waits; he doesn't scrum
      if (packBroken(z, creature)) continue;                        // what is left of a broken pack keeps out of it
      if (DROWNERS.has(tmpl.id) || SENTINELS.has(tmpl.id) || ROOTED.has(tmpl.id)) continue; // holds its water / its post / its ground
      // Carrion-followers track the dead, not the din — UNLESS they hunt in a
      // pack. This line read a bare `SCAVENGERS.has` and it was written when
      // that set was hyenas; the wolves were added to it later for their
      // feeding, and silently inherited a hyena's indifference to a brawl
      // (rome, 2026-08-09: "when theres 2 wolves in a room and i start fighting
      // one, that second wolf doesnt join in the fight, they only join when
      // their one room away"). Exactly inverted: the noise-draw next door has
      // no such exemption, so the far wolf came and the one standing at your
      // elbow watched. PACK_CALLERS ∩ SCAVENGERS is precisely the two wolves —
      // the dogs aren't carrion, the hyenas don't call — so the hyena keeps its
      // rule and the wolf gets a wolf's.
      if (trueScavenger(tmpl.id) && !PACK_CALLERS.has(tmpl.id)) continue; // (and those that only eat the dead besides set on a fight as they did)
      // ...and nothing walks away from a kill it already has in its teeth. A
      // wolf with a deer down keeps the deer; the fight in the room is not its
      // business (creature-on-creature holds don't set `target`, so the guard
      // above never saw them).
      if (creature.holding) continue;
      if (BROODERS.has(tmpl.id)) continue;                          // the brood-mother spawns; her young do the fighting
      if (LISTENERS.has(tmpl.id)) continue;                         // the bone-sleeper stays dormant till you move
      // Nothing that bolts for a living joins a scrum. This was `tmpl.id ===
      // "fleet-rat"` (rome's standing rule: the scary rat watches, never
      // scrums) — RUNNERS is that same rule stated as a family, and it now also
      // covers the wood's roe deer, which were "throwing themselves into the
      // fight" and then immediately fleeing it (2026-08-02).
      if (bolts(z, tmpl.id, creature.roomId)) continue;
      if (goodleave.isTownsman(tmpl.id)) continue; // ...and goodleave.ts's
      if (wildPlaces.ownBusiness(tmpl.id)) continue; // ...and wild-places.ts's
      if (tollmen.isTollman(tmpl.id)) continue; // who the bridge's men fight is tollmen.ts's to say
      if (NOISE_SHY.has(tmpl.id)) continue; // a stag or a goat does not join a fight it is not in (rome, 2026-11-08)
      // ...and in the QUIET a great deal more of them do: there is nothing else
      // to hear. The silence is not safety, it is a better microphone.
      if (!chance(NOISE_HEED_ODDS * (events.quieted(z, creature.roomId) ? QUIET_HEED_MULT : 1))) continue;
      for (const s of z.sessions.values()) {
        if (s.roomId === roomId && z.inCombat(s) && z.reachable(s)) {
          creature.target = s.pubkey;
          addGrudge(z, creature, s.pubkey);
          z.send(s, `${cap(tmpl.name)} throws itself into the fight!`);
          z.roomFeed(roomId, `${cap(tmpl.name)} joins the fight!`, s.pubkey, false); // local: mob reaction in a fight the player already broadcasts
          break;
        }
      }
    }
  }

// THE CLOSE READ of a creature: its prose, its own markings, how it fares, what
// it is doing, and what it is carrying. This is what `look <creature>` prints
// — and now what `study` prints under its own line, because setting a thing
// down in the journal without ever saying what the thing looked like told the
// player only that they had written something (rome, 2026-08-21).
//
// It lives here rather than in verbs.ts so the two callers cannot drift: a
// creature's live state is read in ONE place, and every clause that ever gets
// added to a close read reaches the journal too, for free.
// THE KEEPER'S READ (rome, 2026-11-08): his key, looking at an animal, gets
// what the sim holds on it under the look - for him, never for players.
export function keeperRead(z: ZoneDO, c: Creature, now = Date.now()): string {
  const world = z.world!;
  const tmpl = world.mobTemplates.get(c.templateId)!;
  const name = (id?: string) => (id ? world.mobTemplates.get(id)?.name ?? id : "something").replace(/^(an?|the) /i, "");
  const span = (ms: number): string => {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
  };
  const who = (pk: string) => [...z.sessions.values()].find((x) => x.pubkey === pk)?.name ?? pk.slice(0, 8);
  let doing: string;
  if (c.aloft !== undefined) doing = `in the air, comes down ${c.flightTo ? `at ${c.flightTo} ` : ""}in ${span(c.aloft - now)}`;
  else if (c.asleep) doing = `sleeping, wakes in ${span((c.sleepUntil ?? now) - now)}`;
  else if (c.target) doing = `fighting ${who(c.target)}`;
  else if (c.holding) doing = `has ${name(z.creatures.get(c.holding)?.templateId)} by the throat`;
  else if (eatingNow(c, now)) {
    const left = span((c.eatingUntil ?? now) - now);
    doing = c.eatingOn === "graze" ? `grazing, ${left} left`
      : c.eatingOn === "scraps" ? `eating scraps, ${left} left`
      : `eating ${c.eatingWhat ? name(c.eatingWhat) : "something"} (${c.eatingOn === "carrion" ? "a carcass" : "its kill"}), ${left} left`;
  } else if (c.fledAt && now - c.fledAt < 60_000) doing = "fleeing";
  else if (c.stalks) doing = `stalking ${who(c.stalks)}`;
  else if (c.chase) doing = `chasing ${c.chase.mob ? name(z.creatures.get(c.chase.mob)?.templateId) : c.chase.pubkey ? who(c.chase.pubkey) : "something"}`;
  else if (c.wateringTo) doing = `going for water at ${c.wateringTo}`;
  else if (c.huntFor) doing = `walking to ${c.huntFor} to hunt, nothing to eat here`;
  else if (c.forageFor) doing = `walking to its feeding ground at ${c.forageFor}`;
  else if (c.roundFor) doing = `out on its feeding ground at ${c.roundFor}`;
  else if (c.curious && c.curious !== c.roomId) doing = `following a sound toward ${c.curious}`;
  else if (c.walkingTo) doing = `walking to ${c.walkingTo}`;
  else if (c.drift) doing = `wandering loose, ${c.drift} rooms out from ${c.driftFrom ?? "?"}`;
  else doing = "standing (nothing on)";
  const pack = c.group ? z.groups.packs[c.group] : undefined;
  const home = pack?.home ?? c.home;
  const far = home ? (home === c.roomId ? "here" : `${z.roomDist(c.roomId, home)} rooms off`) : "";
  const kin = c.group ? [...z.creatures.values()].filter((o) => o.group === c.group).length : 0;
  const group = c.group ? `group of ${kin}` : c.lone ? "alone" : "none";
  const wander = c.nextWanderAt > now ? `in ${span(c.nextWanderAt - now)}` : "now";
  const flight = c.flightTo ? `to ${c.flightTo}` : "none";
  const base = z.variantBase.get(c.templateId);
  const row = world.mobSpawns.some((s) => s.id === c.id) ? `spawn row ${c.id}` : "came in later";
  return [
    `  keeper: ${c.templateId} #${c.id} · hp ${Math.round(c.hp)}/${tmpl.max_hp} · hunger ${Math.round(hungerAsEaten(c, now))} · ${c.asleep ? "asleep" : "awake"}`,
    `  doing: ${doing}`,
    `  home: ${home ? `${home}, ${far}` : "none"} · ${group}`,
    `  next move: ${wander} · flight: ${flight}`,
    `  born: ${row}, bloodline ${base ? `variant of ${base}` : "plain"} · traits: ${c.traits?.length ? c.traits.join(", ") : "none"}${c.manHunter ? " · man-hunter" : ""}`,
  ].join("\n");
}

export function creatureRead(z: ZoneDO, creature: Creature, viewer: string): string {
  const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
  // The fog takes the close read the same way it takes it off a wanderer: you
  // can see WHAT it is, and nothing of how it fares or what it carries. (It
  // used to print the full description and exact condition, then finish with
  // "you cannot read it" — the sentence argued with itself.)
  if (events.foggy(z, creature.roomId)) {
    return `${tmpl.description} It is a grey shape in the fog — you can read nothing off it: not its wounds, not what it carries.`;
  }
  const tell = creatureTell(z, creature, viewer);
  const bears = z.bearsClause(creature); // the burdened one shows what it took
  // The close read is where a hoard becomes a decision: the room line only says
  // it's laden, but standing in front of it you can count the pile and work out
  // whether that fight is worth what it will cost you.
  const hoard = z.hoardManifest(creature);
  // Its own markings, if it is the kind of animal that has any (MORPHS). Set
  // before the condition, because this is what the thing IS and the condition
  // is what has happened to it since.
  const mark = morphOf(creature.id, creature.templateId, MORPHS);
  // A traited creature reads as MARKED, but a glance never names the mark — that
  // is what study and the journal are for (mob trait lottery).
  const marked = creature.traits?.length ? pick([
    " There is something off about it — a mark the eye cannot name.",
    " There is something wrong with it that you cannot quite put your finger on.",
    " It is marked somehow — the eye sees it, and the mind will not name it.",
  ]) : "";
  // On a blood moon the hollow read by their eyes before anything else.
  const redEyes = isBloodMoon() && HOLLOW.has(creature.templateId) && !notBone.blank(creature.templateId) ? BLOOD_MOON_EYES_READ : "";
  // WHAT IT IS DOING WEARS THE LORE LOOK (rome, 2026-11-19), on a line of its own
  // under the description, as the sky does under a room: "It is head down in the
  // carcass of a capercaillie, tearing at it with its bill."
  return `${tmpl.description}${mark ? ` ${mark}` : ""}${marked}${redEyes} (${z.condition(creature)})`
    + (hoard || (bears ? ` It is ${bears.slice(2)}.` : ""))
    + (tell ? `\n${LORE_LINE}${wildPlaces.walksUpright(tmpl.id) ? "He" : "It"} is ${tell}.` : "");
}

// THE PACK WITH NO TERRITORY (RANGERS). World-level, once a tick beside
// drakePassage. The pack's choice lives on its lead (lowest id alive) and is
// copied to the rest - including a refill that has just walked in from a mouth
// - as their `home`, so the ordinary territory walk is what carries them across
// the map and the ordinary hunt is what thins the ground when they get there.
export function rangePack(z: ZoneDO, now: number): void {
  const world = z.world;
  if (!world) return;
  const pack = [...z.creatures.values()].filter((c) => RANGERS.has(c.templateId) && c.hp > 0)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!pack.length) return;
  const lead = pack[0];
  if ((lead.rangeAt ?? 0) <= now) chooseGround(z, lead, now);
  for (const c of pack) {
    // one pack, with no group of a region's making (rome, 2026-11-18): the wood's
    // bands once split it, and a coyote left in one walks with the lead again
    const strayed = !!(c.group || c.lone);
    if (strayed) { c.group = undefined; c.lone = undefined; }
    if (c === lead || (!strayed && c.rangeSince === lead.rangeSince)) continue;
    c.rangeBand = lead.rangeBand;
    c.rangeSince = lead.rangeSince;
    c.home = lead.home;
  }
}

// Is this ranger's pack broken - RANGE_BREAK_LOST or more of it dead?
export function packBroken(z: ZoneDO, creature: Creature): boolean {
  if (!RANGERS.has(creature.templateId)) return false;
  let rows = 0, alive = 0;
  for (const s of z.world!.mobSpawns) if (s.template_id === creature.templateId) rows++;
  for (const c of z.creatures.values()) if (c.templateId === creature.templateId && c.hp > 0) alive++;
  return rows - alive >= RANGE_BREAK_LOST;
}

// A CULLER leaves what is scarce: this kind's living count in the band against
// its spawn rows there. No rows (a rare form) is as scarce as it gets.
function scarceHere(z: ZoneDO, templateId: string, roomId: string): boolean {
  const band = z.regionOf(roomId);
  let cap = 0, alive = 0;
  for (const s of z.world!.mobSpawns) if (s.template_id === templateId && z.regionOf(s.room_id) === band) cap++;
  if (!cap) return true;
  for (const c of z.creatures.values()) if (c.templateId === templateId && z.regionOf(c.roomId) === band) alive++;
  return alive / cap < RANGE_CRASHED;
}

function chooseGround(z: ZoneDO, lead: Creature, now: number): void {
  const world = z.world!;
  lead.rangeAt = now + RANGE_CHECK_MS;
  const eats = new Set<string>([...(PREYS_ON.get(lead.templateId) ?? []), ...(PACK_PREY.get(lead.templateId)?.keys() ?? [])]);
  // Where can it walk at all: no keyed door, nothing below the deep door.
  const reach = new Set<string>([lead.roomId]);
  const queue = [lead.roomId];
  while (queue.length) {
    const at = queue.pop()!;
    for (const e of world.exits.get(at) ?? []) {
      if (e.key_item || reach.has(e.to_room) || DEEP_ROOMS.has(e.to_room)) continue;
      reach.add(e.to_room);
      queue.push(e.to_room);
    }
  }
  const capOf = new Map<string, number>(), aliveOf = new Map<string, number>(), huntersOf = new Map<string, number>();
  const preyIn = new Map<string, number>();
  for (const s of world.mobSpawns) {
    if (!eats.has(s.template_id)) continue;
    const band = z.regionOf(s.room_id);
    if (RANGE_BANDS.has(band)) capOf.set(band, (capOf.get(band) ?? 0) + 1);
  }
  for (const c of z.creatures.values()) {
    const band = z.regionOf(c.roomId);
    if (!RANGE_BANDS.has(band) || RANGERS.has(c.templateId)) continue;
    if (eats.has(c.templateId)) {
      aliveOf.set(band, (aliveOf.get(band) ?? 0) + 1);
      if (reach.has(c.roomId)) preyIn.set(c.roomId, (preyIn.get(c.roomId) ?? 0) + 1);
    } else if ([...(PREYS_ON.get(c.templateId) ?? [])].some((p) => eats.has(p))) {
      huntersOf.set(band, (huntersOf.get(band) ?? 0) + 1);
    }
  }
  const fullness = (band: string) => (aliveOf.get(band) ?? 0) / Math.max(1, capOf.get(band) ?? 0);
  // Staying: the ground still has meat on it and the stay is not up.
  const here = lead.rangeBand;
  if (here && now - (lead.rangeSince ?? 0) < RANGE_STAY_MS && fullness(here) >= RANGE_THINNED) return;
  let best: string | undefined, bestScore = -1;
  for (const band of capOf.keys()) {
    if (band === here) continue;
    const full = fullness(band);
    if (full < RANGE_CRASHED) continue;
    const score = full / (1 + (huntersOf.get(band) ?? 0) / Math.max(1, aliveOf.get(band) ?? 0));
    if (score > bestScore) { bestScore = score; best = band; }
  }
  if (!best) return; // nowhere better: keep the ground it has
  let room: string | undefined, most = 0;
  for (const [id, n] of preyIn) {
    if (z.regionOf(id) !== best || world.safeRooms.has(id) || world.entryRooms.has(id)) continue;
    if (n > most || (n === most && chance(0.5))) { most = n; room = id; }
  }
  if (!room) return;
  lead.rangeBand = best;
  lead.rangeSince = now;
  lead.rangeScore = bestScore;
  lead.home = room;
}

// THE BLOOD MOON PUTS TEETH IN THE DEAD. On the red nights the hollow things
// hit half again as hard — the one night the dead are stronger than the
// living, and the deep knows it even where the moon is not visible.
export function bloodMoonHollowMult(templateId: string): number {
  return (isBloodMoon() && HOLLOW.has(templateId)) ? BLOOD_MOON_HOLLOW_DMG_MULT : 1;
}

  // The legible deep sim (Qud's lesson): a creature's live state reads in the
  // prose, so a wound, a hunt, or a hungry eye on a rival is visible in the
  // room — not a hidden number you only learn from a combat line. Returns the
  // single most-telling clause (phrased to read after "is" OR after a comma),
  // or "" when there's nothing worth saying. `viewer` is the looking player's
  // pubkey, so "fixed on you" only fires for the one being hunted.
// The walk-in line, built as the room look builds "X is here, ...": the same
// load, tell, red eyes and condition, so arriving and being found read alike.
/** People of the north, on their feet: they walk, they do not creep (2026-12-22). */
const walksAsPeople = (id: string): boolean => tollmen.isTollman(id) || goodleave.isTownsman(id) || wildPlaces.walksUpright(id);
export function arrivalLine(z: ZoneDO, creature: Creature, tmpl: MobTemplate, viewer: string, jingle: (l: string) => string = (l) => l): string {
  const tell = creatureTell(z, creature, viewer);
  const fogged = events.foggy(z, creature.roomId);
  const redEyes = isBloodMoon() && HOLLOW.has(creature.templateId) && !notBone.blank(creature.templateId) ? BLOOD_MOON_EYES_ROOM : "";
  // a drake does not creep anywhere (2026-12-10)
  const comes = SUMMIT_BOSSES.has(creature.templateId) ? "comes in on foot with its wings folded, and the room is suddenly too small for it" : walksAsPeople(creature.templateId) ? "comes in" : "creeps in";
  const line = `${cap(tmpl.name)} ${comes}${fogged ? "" : z.bearsClause(creature)}${tell ? `, ${tell}` : ""}${fogged ? "" : redEyes}.`;
  return jingle(line) + (!fogged && creature.hp < tmpl.max_hp ? ` (${z.condition(creature)})` : "");
}

export function creatureTell(z: ZoneDO, creature: Creature, viewer: string): string {
    // In fog, every state is the same state: unreadable. The other half of
    // "spot odds down both ways" — the world half-misses you, and you can't
    // read the shapes either.
    const fogged = events.fogTell(z, creature.roomId);
    if (fogged) return fogged;
    if (creature.cuddling) {
      return creature.cuddling === viewer
        ? "curled against you, fast asleep — a small warm weight"
        : "curled up against someone, fast asleep";
    }
    // The sleeper reads plainly (legibility law): what you do with the window
    // is your call — walk past soft, or spend the one heavy blow it grants.
    if (creature.heldBy) return "down and thrashing, with something's teeth in it";
    if (creature.holding) {
      const v = z.creatures.get(creature.holding);
      const vt = v && z.world!.mobTemplates.get(v.templateId);
      return vt ? `stood over ${vt.name}, killing it` : "killing something on the ground";
    }
    if (creature.asleep) {
      // THE HEAP. Things that den together sleep together — walk into the Wolf
      // Earth and it is not three wolves, it is one animal with several heads.
      // Read from the room rather than the template, so it is true wherever it
      // happens and nowhere it doesn't: two of a kind, asleep, same floor.
      const line = z.variantBase.get(creature.templateId) ?? creature.templateId;
      let alsoDown = 0;
      for (const c of z.creatures.values()) {
        if (c.id === creature.id || c.roomId !== creature.roomId || !c.asleep || c.wild?.gone) continue;
        if ((z.variantBase.get(c.templateId) ?? c.templateId) === line) alsoDown++;
      }
      if (alsoDown > 0) {
        return alsoDown > 1
          ? "asleep in the heap, so tangled together you cannot tell where one stops"
          : "asleep back-to-back with the other, breathing in the same slow time";
      }
      // THE BONES ARE A CLAIM, AND IT HAS TO BE TRUE (mob audit, 2026-08-30).
      // This branch read a bare `SCAVENGERS.has`, which was written when the
      // gorge was the only way a scavenger ever went down. It isn't any more —
      // the mountain's wolves and gluttons are NAPPERS, so they lie up on the
      // clock, in a scree gully, with nothing dead for a mile, and read as
      // "asleep beside the stripped bones of its meal". `gorged` is set by the
      // gorge and cleared by every other route into sleep, so the line is now
      // only ever printed over a meal it actually ate.
      if (creature.gorged) return "stretched out asleep beside the stripped bones of its meal, flank rising slow";
      // Its own way of lying up, where the animal has one — a crab does not
      // curl nose-to-tail and a bittern does not lie down at all. A rare blood
      // falls back to its base's line: the old raven roosts the way a raven
      // roosts, and every variant minted after this one does too, without
      // anybody remembering to copy a line across.
      const own = REST_LINES[creature.templateId] ?? REST_LINES[line];
      if (own) return own;
      // AND THE SHAPE, WHERE THE ANIMAL HAS NO LINE OF ITS OWN. "Curled
      // nose-to-tail" is a mammal on a floor, and it was the fallback for the
      // whole roster — so the owl, the eagle and the adders all curled up like
      // dogs. The taxonomy that fixed the drinking line fixes this one: a bird
      // roosts, a snake coils, and only what has legs and fur curls.
      // Read through the variant here too (`line`, as the heap does), so a rare
      // blood is the same shape of animal as the thing it came out of.
      if (BEAKS.has(creature.templateId) || BEAKS.has(line)) return "roosting with its head turned back into its feathers, entirely still";
      if (COILS.has(creature.templateId) || COILS.has(line)) return "coiled in on itself and gone slack, holding the warmth of the stone";
      return "curled nose-to-tail, fast asleep";
    }
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    // The key-bearer reads first: a deep-thing in the shallows is an OPPORTUNITY,
    // not an unfair spawn — its heart opens the descent while it's fresh.
    if (creature.surfaced) return "still streaked with the deep's black water — its cold heart is a key, while it beats";
    // THE WORDS SAY WHAT THE PICTURE DRAWS (2026-11-21): a text player reads
    // every pose the page draws (chips.ts sendCtx), in the same order it
    // wins there. Up, run in, knocked down, off-balance, nosing at the floor,
    // listening: each was drawn with nothing said.
    const now = Date.now();
    const caveSays = cave.doing(z, creature); // a kill being dragged down, a bat at the roof (cave.ts)
    if (caveSays) return caveSays;
    if (FLIERS.has(creature.templateId) && airborne(creature, now)) {
      return creature.target ? "wheeling overhead, out of reach" : "up off the ground, out of reach";
    }
    if (!creature.target && winded(creature, now)) return "blown, sides going like a bellows, out of running";
    if (!creature.target && creature.fled && creature.fledAt && now - creature.fledAt < FLEE_SHOWN_MS) return "only just come in at speed, and still on the move";
    if (FLIERS.has(creature.templateId) && creature.groundedUntil && now < creature.groundedUntil) return "knocked out of the air, floundering on the ground";
    if (creature.stunned || (creature.dazedUntil && now < creature.dazedUntil)) return "reeling and dazed";
    if (creature.staggerUntil && now < creature.staggerUntil) return "thrown off-balance by its own wild swing";
    if (creature.bleedTicks && creature.bleedTicks > 0) return "bleeding freely, dark spatter on the stone";
    if (creature.rouseAt && Date.now() < creature.rouseAt && WINDS_UP[creature.templateId]) return WINDS_UP[creature.templateId].state;
    if (creature.rouseAt && Date.now() < creature.rouseAt) return creature.templateId === DROWNED_GOD ? "risen to the head in the black water, looking at you, not yet coming" : "winding up to spring, hackles high";
    if (creature.waitsOn && creature.waitSettled && !creature.target) {
      return creature.waitsOn === viewer ? "settled a little way off, watching you, waiting"
        : "settled a little way off, watching somebody who is bleeding";
    }
    const way = styles.tell(z, creature, viewer);
    if (way) return way;
    if (creature.target === viewer) return "fixed on you";
    if (creature.target) {
      const mark = [...z.sessions.values()].find((s) => s.pubkey === creature.target && !z.outOfWorld(s));
      return mark ? `fixed on ${mark.name}` : "on the hunt";
    }
    // THE CRAB MIGRATION: one of the march, going where they are all going.
    if (creature.marching && !eatingNow(creature)) {
      const p = events.phaseOf(z, "crabs");
      if (p === "active") return "on the march with all the others, sideways and inland, claws up";
      if (p === "aftermath") return "going back toward the water with all the others, sideways and quick";
    }
    // A MEAL TAKES TIME (EAT_SHOW_MS): the animal over its food reads as eating,
    // in the body it has, and that is what a study catches as "feeding".
    // WHAT IT IS EATING (rome, 2026-10-28: "head down, eating" never said what).
    // The kind of meal, in the body it has - never what the kill was.
    // ...AND NOW WHAT THE KILL WAS (rome, 2026-11-08: an owl on its kill and
    // the look never said what it was eating), when the meal is a body.
    if (eatingNow(creature)) {
      const on = creature.eatingOn ?? "kill";
      const what = creature.eatingWhat ? z.world!.mobTemplates.get(creature.eatingWhat)?.name : undefined;
      const kill = what ? `${what}, its kill,` : "its kill,";
      const carcass = what ? `the carcass of ${what}` : "a carcass";
      if (COILS.has(creature.templateId)) return on === "kill" ? `working ${what ?? "its kill"} slowly down its throat` : "working a meal slowly down its throat";
      if (BEAKS.has(creature.templateId)) return on === "kill" ? `standing on ${kill} tearing at it with its bill`
        : on === "carrion" ? `head down in ${carcass}, tearing at it with its bill`
        : "pecking at something on the ground and swallowing it";
      return on === "kill" ? `head down over ${kill} eating`
        : on === "carrion" ? `head down in ${carcass}, tearing at what is left`
        : on === "graze" ? "head down, grazing"
        : "nosing through scraps on the ground and eating them";
    }
    // Nothing has it fixed on a fight — so read what it's actually DOING. The
    // legibility law covers peace too: a scavenger tearing a body, a hyena
    // making for water, a nose down after a scent it caught all read in the look
    // instead of the beast standing there like it's waiting for you.
    // A SCAVENGER BESIDE A BODY IS NOT EATING IT (rome, 2026-11-08: a fed hill
    // wolf read as lapping at the blood and was drawn feeding). It
    // reads as eating only while a meal is on (eatingNow, above), as anything does.
    // THIRST, IN THE RIGHT BODY (rome, 2026-08-22, on a carrion vulture with a
    // lolling tongue). This line was written for the deep's hyenas and then
    // handed to every DRINKER in the world — so the mountain's vultures, ravens,
    // choughs, eagles and owls all padded and lolled, and the stone adder did
    // it on no legs at all. The taxonomy to fix it already exists, because the
    // combat layer has always known a bird has a bill and a snake has neither:
    // BEAKS and COILS.
    if (creature.eyeing) {
      const it = z.world!.itemTemplates.get(creature.eyeing)?.name;
      return it ? `nosing at ${it} on the ground` : "nosing at something on the ground";
    }
    if (creature.wateringTo) {
      return BEAKS.has(creature.templateId) ? "making for water on foot, in that awkward walk a big bird has"
        : COILS.has(creature.templateId) ? "pouring itself downhill toward water"
        : "padding toward water, tongue lolling";
    }
    if (creature.curious && creature.curious !== creature.roomId) {
      return trueScavenger(creature.templateId)
        ? "casting after a scent, nose to the ground"
        : "moving toward something only it has heard";
    }
    if (creature.curious) return "gone still, listening to something it heard";
    // The food web made visible: a hungry predator eyes a weaker thing sharing
    // its room — the tell that lets a player USE predation (bait a scrap, slip past).
    if (creature.hunger >= HUNGRY_AT && !HOLLOW.has(tmpl.id)) {
      const preySet = preyHere(z, creature);
      if (preySet) {
        const prey = [...z.creatures.values()].find(
          (c) => c.id !== creature.id && c.roomId === creature.roomId && preySet.has(c.templateId) && !packmates(creature, c),
        );
        if (prey) {
          const pt = z.world!.mobTemplates.get(prey.templateId)!;
          return `eyeing the ${pt.name.replace(/^(a|an|the) /i, "")} across the room`;
        }
      }
      // Nothing weaker in the room. Past STARVING_AT that hunger has nowhere to
      // go but you — the louder tell, the warning before it might spring (see
      // starvingHunts + the wind-up in the tick loop).
      if (creature.hunger >= manHuntsAt(creature, huntsAt(creature.templateId)) && starvingHunts(z, creature)) {
        return creature.hunger >= STARVING_AT ? "gaunt and ravenous, its eyes fixed on you" : "hungry, and its eyes fixed on you";
      }
      return "restless with hunger";
    }
    if (scavengerBold(z, creature)) return "bold and unafraid, fat on the dead";
    return "";
  }

  // Sound wakes the blind sentinels. A dormant listener (a skeleton) in the
  // room may catch your movement or your noise and lurch into a swing — one
  // first strike, like being jumped. Grudge-holders are skipped (they wake on
  // their own); a still, silent wanderer rolls nothing and is walked right past.
  // Returns true if one woke (so a caller mid-exit can check for a killing blow).
export async function wakeListeners(z: ZoneDO, session: Session, roomId: string, odds: number, tell: string, _fromNoise = false): Promise<boolean> {
    if (session.away) return false;
    if (!z.reachable(session)) return false; // behind a barred door, nothing outside wakes onto you (2026-12-12)
    // QUIET gear (felt soles, the grave-shroud) halves what the bones hear —
    // your footfall, your slip past, your reach for the door. Worn, not carried.
    odds *= z.ward(session, "quiet", QUIET_WAKE_MULT);
    // A hedgehog rooting in the room covers you (NOISE_COVER, mig 321).
    const cover = roomNoiseCover(z, roomId);
    if (cover === undefined) return false;
    odds *= cover;
    // The bell outshouts felt soles: while it rings the keep hears everything,
    // and for a while after, the halls stay unsettled (events.bellWakeMult).
    odds = Math.min(1, odds * events.bellWakeMult(z, roomId));
    // The fog swallows half of what would spot you (the stalker's weather).
    odds *= events.fogWakeMult(z, roomId);
    const now = Date.now();
    // The same footfall that wakes the bone-sleepers disturbs the warm ones:
    // a dozing rat or hyena rolls the same odds (quiet soles work on fur as
    // well as bone). A woken grudge-holder remembers you the moment its eyes
    // open; anything else just wakes, and deals with you the normal way.
    for (const c of z.creatures.values()) {
      if (c.roomId !== roomId || !c.asleep) continue;
      if (c.traits?.includes("stone-deaf")) continue; // hears nothing (wild-traits.ts)
      if (!chance(Math.min(1, odds))) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
      const ct = z.world!.mobTemplates.get(c.templateId)!;
      if (remembers(z, c, session.pubkey, now)) {
        c.target = session.pubkey;
        if (!session.target) session.target = c.id;
        z.send(session, `${cap(ct.name)} starts awake — and it remembers you.`, "dmgin");
      } else {
        // A loud kit names itself as the culprit — the load law's noise, made
        // legible where it bites (rome, 2026-07-19). A light tread keeps the old
        // impersonal line; only NOISY_LOAD and up blames the armor.
        z.send(session, z.loadOf(session) >= NOISY_LOAD
          ? `Your armor gives you away — ${ct.name} stirs and comes awake.`
          : `${cap(ct.name)} stirs at the sound of you and comes awake.`);
      }
      z.refreshRoomCtx(roomId);
    }
    for (const c of z.creatures.values()) {
      if (c.roomId !== roomId || c.target) continue;
      // ONLY A HIDDEN LURKER DROPS OUT OF THE DARK (rome, 2026-10-30). One out
      // in the open - drawn by a noise, or already revealed - was listed in the
      // room plain as day, and still got the ambush and its free blow as you
      // walked out past it. The room shows a lurker only while it is hidden
      // (lurkerUnseen); the strike asks the same question now.
      const lurker = LURKERS.has(c.templateId) && !!c.hidden;
      if (!LISTENERS.has(c.templateId) && !lurker) continue;
      // A torch spoils the ambush: a lurker caught in your light can't drop from
      // the dark (it shows in the room instead, revealed — see describeRoom).
      // A torch burning on the FLOOR spoils it the same way — the glow is the
      // glow, whoever's hand it left. So is a full moon: light is light, and the
      // room description has ALWAYS shown an outdoor lurker on a lit night
      // (lurkerUnseen reads litFor, which reads isDark) — this is the strike
      // side finally agreeing with it, instead of a thing you can plainly see
      // dropping on you out of a dark that isn't there. Outdoors only, so the
      // deep's crawlers and stalkers are untouched: they have never seen a sky.
      // GLINTING (2026-08-20) is the same answer by daylight's other shape:
      // polished steel gives a waiting lurker nowhere to hide, like the flame.
      if (lurker && lurkerFoundBy(z, session, now)) continue;
      // NOISE WAKES THE BONE-SLEEPERS TOO (2026-12-15). A skeleton is blind and it
      // HEARS: a fight, a clatter, ringing iron, a whistle or a tune in its room
      // gets its one swing, the same as moving past it (no target, no fight).
      // Stone-deaf hears nothing to spring at; light-shy will not come at a light (wild-traits.ts).
      if (c.traits?.includes("stone-deaf") || wildTraits.lightShy(z, c, session)) continue;
      if (remembers(z, c, session.pubkey, now)) continue;
      // The marrow-song: an entranced bone wakes to NOTHING while it plays,
      // and to everything for a while after (per-creature — only the deep's
      // hollow hear it).
      // HALF-BLIND misses its cue. Note what this flaw actually is: an ambush
      // that never happens. The player is never told, and never can be — you
      // cannot notice the thing that did not drop on you — so it is worth
      // being clear that this one is priced in the aggregate rather than felt
      // in the moment. It is honest (a real halving of a real roll), it just
      // lives on the world's side of the ledger, not the player's.
      const halfBlind = c.traits?.includes("half-blind") ? MOB_HALFBLIND_MULT : 1;
      if (!chance(Math.min(1, odds * events.songWakeMult(z, c) * halfBlind * whiteroe.wakeMult(z, c, session, now)))) continue;
      const tmpl = z.world!.mobTemplates.get(c.templateId)!;
      // TWITCHY breaks cover too early. The ambush in this game is not a damage
      // bonus, it is the free extra blow itself (creatureFirstStrike), so the
      // whole of this flaw is losing that: it reveals, it commits, it takes its
      // target — and the fight starts even, from the front, which for a thing
      // whose entire design is the drop out of the dark is the worst trade it
      // could make. The player watches it happen, which is the point.
      const twitchy = lurker && !!c.traits?.includes("twitchy");
      c.hidden = false; // a lurker that strikes is unseen no longer
      // (A guarded back is answered inside creatureFirstStrike, which is the one
      // gate every opening blow in the game passes through — see there.)
      // The ambush announcement is the most dangerous line in any log — it
      // bleeds red (and trembles) instead of reading like scenery.
      z.send(session, twitchy
        ? `${cap(tmpl.name)} comes out of the dark a beat too early — the drop goes wide of you, and it comes up facing you with nothing gained.`
        : lurker ? `${cap(tmpl.name)} drops out of the dark and is on you!` : `${cap(tmpl.name)} ${tell}`,
        twitchy ? undefined : lurker ? "seize big" : undefined); // a wasted ambush is not the log's most dangerous line
      z.roomFeed(roomId, `${cap(tmpl.name)} ${twitchy ? "breaks cover early and lands short" : lurker ? "uncoils from the dark" : "lurches awake"}.`, session.pubkey, false); // local: mob reaction
      // A LURKER commits to the kill — it locks on and the fight is joined. A
      // blind LISTENER (a skeleton) only lashes out at the sound and then settles
      // back into its stillness: one annoying blow, no rounds, and no din to draw
      // the room. Swing back and YOU start the fight — that noise is what wakes
      // the others. So the listener's reflex strikes quiet and takes no target.
      if (lurker) {
        c.target = session.pubkey;
        if (!session.target) session.target = c.id;
      }
      // ...and the twitchy one has already spent its chance getting here. It is
      // in the fight and it has you; it simply does not get the blow that being
      // unseen was worth.
      if (c.templateId === worldwork.CANTOR) worldwork.cantorSings(z, c, now, session.pubkey); // and the choir comes to it (worldwork.ts)
      if (!twitchy) await z.creatureFirstStrike(c, tmpl, session, !lurker);
      return true;
    }
    return false;
  }

  // A player walks in (or connects): anything here that remembers them attacks.
  // `ambush` = the player just stepped into this room (their choice, their
  // exposure), so a grudge-holder gets the first strike. On a reconnect
  // (blinking back into being) it's false — no free hit for the reconnection.
export async function provokeGrudges(z: ZoneDO, session: Session, ambush: boolean): Promise<void> {
    // Out of the world at a gate, or behind your own barred door (2026-12-12: closing the
    // pack in a barred den set a drove master outside on him through the bar): nothing can mark you.
    if (!z.reachable(session)) return;
    // Only grounded residents can act. Keep the original traversal when
    // occupied, including its ordering and behavior across awaits.
    if (z.creaturesInRoom?.(session.roomId).length === 0) return;
    const now = Date.now();
    const deathsBefore = session.deaths; // a death resets hp to full, so it is read off the count (B39)
    let struck = false;
    for (const creature of z.creatures.values()) {
      if (creature.roomId !== session.roomId || creature.target) continue;
      // A grudge needs the thing holding it to BE HERE. A boss never forgets
      // (forgetMs returns Infinity for one), so without this the summit's animal
      // would remember you from a hundred miles west and open a fight from the
      // sky it is currently in — walk into the empty ring it left behind and it
      // "comes for you" out of nowhere (ai.drakePassage).
      if (creature.aloft !== undefined) continue;
      // A sleeping grudge-holder sleeps through your entry — unless the
      // entry-noise roll (wakeListeners) wakes it, and THEN it remembers you.
      // SENTINELS (the deep's hound) don't use the generic asleep flag at all —
      // their sleep is a separate wake-clock (wakeUntil/sentinelAwake), and the
      // room's own "sprawls across the stair, asleep" line reads THAT. Without
      // this check a grudge-holding hound could ambush you the same beat the
      // room told you it was asleep — the flag this loop actually checked never
      // applied to it, so a standing grudge went straight through.
      if (SENTINELS.has(creature.templateId) ? !z.sentinelAwake(creature) : creature.asleep) continue;
      if (heldBySong(creature, now)) continue; // standing to the note; it will not come for you until it ends
      const holdsGrudge = remembers(z, creature, session.pubkey, now);
      const guards = hyenaGuardsMeal(z, creature);
      // A hostile guardian (AGGRESSIVE) needs no grudge — it bars its post to
      // everyone. It's never a hyena-meal-guard, so it falls straight through to
      // the target-and-strike below with a guardian's line, not a hyena wind-up.
      // THE WATCH WAKES (2026-08-25). On blood-moon nights the hollow soldiers
      // need no grudge either — they attack any living person on sight. The
      // working dead stay at work; the soldiers do not.
      const bloodWake = isBloodMoon() && BLOOD_MOON_WAKERS.has(creature.templateId);
      // THE RAT KING'S RATS go for anyone on sight while it lives (ratking.ts),
      // and no rat comes for the one who wears its crown, whatever it remembers.
      // A bear awake in one of its own caves comes at whoever walks in (DEFENDS_CAVE).
      const cave = defendsCave(creature);
      if (tollmen.spares(z, creature, session)) continue; // paid at the bridge (tollmen.ts)
      if (ratking.spares(z, creature, session)) continue;
      const hostile = AGGRESSIVE.has(creature.templateId) || bloodWake || ratking.bold(z, creature) || events.crabMarching(z, creature) || cave || farNorth.onSight(creature); // the robbers on the Walled Hill; a crab on the march goes for whoever is in its way
      // A king with no quarrel with you speaks as you come in (KING_WORDS); the
      // Drowned God speaks in its own pause before it rises (zone.ts).
      if (ambush && !holdsGrudge && !hostile && KING_WORDS[creature.templateId] && creature.templateId !== DROWNED_GOD) {
        const kingName = z.world!.mobTemplates.get(creature.templateId)?.name ?? "the king";
        z.send(session, pick(KING_WORDS[creature.templateId]));
        z.roomFeed(session.roomId, `${cap(kingName)} speaks to ${session.name}.`, session.pubkey, false);
      }
      if (!holdsGrudge && !guards && !hostile) continue;
      // Light-shy: it settles an old score, but starts no new one with a light in your hand (wild-traits.ts).
      if (!holdsGrudge && wildTraits.lightShy(z, creature, session)) continue;
      const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
      // A dire-hyena guarding its kill no longer jumps you the instant you walk
      // in — it winds up (DIRE_ROUSE_MS; the act loop commits it), and the tell
      // fires now so the warning is immediate. Only a real grudge strikes on
      // sight. (A hyena that both remembers you AND guards falls through to the
      // grudge path below and comes straight for you.)
      if (guards && !holdsGrudge) {
        if (creature.rouseAt === undefined) {
          creature.rouseAt = now + DIRE_ROUSE_MS;
          const told = guardTells(z, creature);
          z.send(session, told.rises, told.cls);
          z.roomFeed(session.roomId, told.seen, session.pubkey, false, told.cls); // local: mob reaction
          z.fxPose(session.roomId, creature.templateId, told.pose, creature.id);
        }
        continue;
      }
      // A bear in its cave rushes you and stops short: the warning comes first,
      // as it does everywhere a bear bluffs, and it is not a free opening blow.
      // Inside the rearm, or with you on its books, it is no bluff.
      if (cave && !holdsGrudge && styles.bluffPending(z, creature, tmpl, session.pubkey, now)) {
        styles.beforeAttack(z, creature, tmpl, session, now);
        continue;
      }
      // The boar and the capercaillie face you first (WINDS_UP); windsUp brings it in.
      const wind = WINDS_UP[creature.templateId];
      if (wind && hostile && !holdsGrudge && !bloodWake) {
        if (creature.rouseAt === undefined) {
          creature.rouseAt = now + WINDUP_MS;
          if (wind.pose) z.fxPose(session.roomId, creature.templateId, wind.pose);
        }
        z.send(session, wind.tell.replace("{A}", cap(tmpl.name)));
        z.roomFeed(session.roomId, wind.seen.replace("{A}", cap(tmpl.name)).replace("{name}", session.name), session.pubkey, false);
        continue;
      }
      creature.target = session.pubkey;
      if (!session.target) session.target = creature.id;
      const onSight = hostile && !holdsGrudge; // comes for you unprovoked, rather than settling an old score
      // AND ONLY A GUARDIAN STANDING ON ITS OWN GROUND BARS A DOOR. Two things
      // were wrong with saying it for every AGGRESSIVE creature: most of them
      // guard nothing (GUARDIANS, zone-data, says which do), and "its post"
      // claims the thing is at HOME — which fifteen of the sixteen are not,
      // most of the time, because only the brooding vulture is ROOTED and the
      // rest walk the world on the ordinary wander clock. A gull that drifted
      // in ten minutes ago has no post here to cross into.
      const barring = onSight && GUARDIANS.has(creature.templateId) && creature.roomId === creature.home;
      z.send(session, !onSight
        ? `${cap(tmpl.name)} remembers you — and comes for you.`
        : barring
        ? `${cap(tmpl.name)} fixes on you the moment you cross into its post — and moves to bar the way.`
        : bloodWake
        ? pick(BLOOD_MOON_WAKE_TELLS).replace("{a}", cap(tmpl.name))
        : events.crabMarching(z, creature)
        ? `${cap(tmpl.name)} comes over the stones at you sideways, claws up.`
        : `${cap(tmpl.name)} has you, and does not wait to see what you mean by it.`);
      z.roomFeed(session.roomId, !onSight
        ? `${cap(tmpl.name)} goes for ${session.name}.`
        : barring
        ? `${cap(tmpl.name)} moves to bar ${session.name}'s way.`
        : `${cap(tmpl.name)} comes straight at ${session.name}.`, session.pubkey, false);
      // The first one to reach you gets the jump; the rest merely engage.
      if (ambush && !struck && !AMBUSH_ONLY.has(creature.templateId) && !tollmen.backing(creature)) {
        struck = true;
        await z.creatureFirstStrike(creature, tmpl, session);
        if (session.deaths !== deathsBefore || session.hp <= 0) return; // felled by the ambush — already moved to a gate
      }
    }
  }

// WARY GROUND (rome, 2026-10-25): on hunted ground the prey do not wait to see
// what you are. Walk in on one and it may be gone before you can lift a hand,
// out by the same door a chase would take. A light tread gets closer.
export async function waryBolt(z: ZoneDO, session: Session, stealthMult: number): Promise<void> {
  if (z.outOfWorld(session)) return;
  // The room index preserves population order and replaces its list on
  // movement. Keep the original list across awaits as each animal flees.
  const residents = z.creaturesInRoom(session.roomId);
  if (!residents.length) return;
  const now = Date.now();
  const odds = WARY_BOLT_ODDS * (0.5 + 0.5 * stealthMult);
  for (const c of residents) {
    if (c.roomId !== session.roomId || c.target || c.asleep || c.aloft !== undefined || c.heldBy) continue;
    if (heldBySong(c, now) || winded(c, now) || !herds.wary(z, c) || !chance(odds)) continue;
    await creatureMoves(z, c, now, "flee", false);
  }
}

// A THRESHOLD IS CROSSED, NOT OCCUPIED (2026-08-11).
//
// A hideaway and a gate are both rooms nothing will step into: creatureMoves
// drops them from the exit list unless there is no other way to turn. That is
// right for what it was written for — nothing follows you into a bolthole, and
// nothing camps a doorway — and it had a consequence nobody measured. A room
// nothing will step into is a WALL, and a wall on a through-line cuts the
// world in half.
//
// Measured against the live map, treating safe+gate rooms as walls: the world
// is not one place but TEN islands. The largest holds the fortress, the wood,
// the west road, the dens and the open ground; a second holds the Crossing;
// a third holds the east road. Nothing could ever migrate between them.
// The single worst cut was not even a gate — the Shelter Stone, the halfway
// house on the scarp climb, severed 210 rooms on its own, because the climb is
// the only way east. The Crossing House sealed the whole far strand (17), the
// Gate Arch the Lost Holding (8).
//
// THE FIX IS NOT TO LET THINGS IN. It is to let them ACROSS. A creature walking
// home that finds its way blocked steps THROUGH the threshold room and out the
// far side in the same beat: it is never resident there, so it cannot take a
// target there, cannot camp the doorway, and cannot follow anybody into a
// bolthole. It crosses, the way a doorway is meant to be crossed, and the room
// sees it pass.
//
// Deliberately narrow. Only a creature OUTSIDE its territory and walking home
// with no ordinary way to close the distance may do it — an idle thing inside
// its own range never transits, so gates and hideaways stay as empty as they
// have always been. A sentinel's post is never crossed.
//
// AND A DRIFT IS THE OTHER DIRECTION THROUGH THE SAME DOOR (2026-08-12). A
// walkabout that could not cross a threshold could never leave the island it
// started on — and the islands ARE the hideaways, so an animal would have been
// free to "migrate" only as far as the nearest crack in the wall. The rule is
// unchanged in every way that matters (never resident, never a target there,
// never a sentinel's post); only the test the far side has to pass is inverted:
// homeward wants a room CLOSER to the den, a drift wants one FURTHER from the
// ground it left. Hence `want`, and the two callers that supply it.
function thresholdStep(
  z: ZoneDO,
  creature: Creature,
  here: string,
  mark: string,
  open: { dir: string; to_room: string; key_item?: string | null }[],
  want: "closer" | "further" = "closer",
): { dir: string; to_room: string; through: string } | null {
  const world = z.world!;
  const blocked = (r: string) => world.safeRooms.has(r) || world.entryRooms.has(r);
  const far = z.roomDist(here, mark);
  if (!isFinite(far)) return null;
  for (const leg of open) {
    const mid = leg.to_room;
    if (!blocked(mid) || SENTINEL_ROOMS.has(mid)) continue;
    for (const out of world.exits.get(mid) ?? []) {
      if (out.key_item && !z.openDoors.has(`${mid}:${out.dir}`)) continue;
      const to = out.to_room;
      if (to === here || blocked(to) || SENTINEL_ROOMS.has(to)) continue;
      const d = z.roomDist(to, mark);
      if (want === "closer" ? d < far : d > far) return { dir: leg.dir, to_room: to, through: mid };
    }
  }
  return null;
}

// ---- THE HUNGRY RANGE: a hunter with an empty larder goes looking ----------
//
// A predator's territory is TERRITORY_RADIUS rooms of ground around its den,
// and until now that was an absolute: a wolf whose range held no deer stayed in
// that range and starved in it forever. Measured across the live map, that is
// not a hypothetical — it is most of the surface's broken webs. Three otters on
// the beck with no rat inside twenty rooms. Five bitterns in a reed maze whose
// eels are all out in the channels. Three wolves and one deer sealed in a
// two-room pocket behind a hideaway. Every one of them was doing exactly what
// the territory rule said and slowly reaching the end of the hunger clock.
//
// Migration used to make this worse rather than better — it named an address in
// another band and the animal took up residence there whether or not the ground
// could feed it. That is gone (the drift, at beginDrift below, settles an animal
// only where it can eat), so this rule now catches the OTHER case: ground that
// could feed it once and cannot any more, because the prey was hunted out, or
// wandered off, or a player cleared the room.
//
// So: HUNGER MOVES THE ANCHOR, not the rules. A hunter that is genuinely hungry
// and has nothing it eats inside its own range re-aims the ordinary territory
// walk at the nearest room that does hold its prey, and walks there one room a
// beat, by the same steps, past the same walls, crossing a threshold where it
// must. Nothing teleports and nothing is exempted; it is the walk it would take
// anyway, aimed somewhere else. The moment it eats (hunger resets on any kill,
// corpse or graze) the anchor snaps back to the den, so this is what an animal
// does at the end of a lean week — not a new permanent behaviour.
//
// HUNT_RANGE is the honest limit of "an animal knows where the food is." Past
// it, it does not: a creature with nothing inside that radius keeps its ground
// and goes hungry, which is the state the ecology is supposed to be able to
// reach. The recheck cadence keeps this off the hot path — the search is one
// capped BFS, at most once a minute, only for a hungry hunter, and the answer
// is held until it goes stale.
// THE WOLVES TEST YOU (WOLF_TESTERS). Called on a fed wolf's live turn. True
// when the test took its turn (it holds its ground rather than wandering off).
export async function wolfTests(z: ZoneDO, c: Creature, now: number): Promise<boolean> {
  if (packBroken(z, c)) return false; // a broken pack tests nobody
  if (!WOLF_TESTERS.has(c.templateId) || c.asleep || c.heldBy || c.holding) return false;
  const tmpl = z.world!.mobTemplates.get(c.templateId)!;
  // YOU TURNED ON IT before it committed: it breaks off and goes. (Your blow
  // gave it a grudge, so the next meeting is no test.)
  if (c.testing && c.hp < (c.testHp ?? c.hp)) {
    if (c.target === c.testing) c.target = null;
    c.testing = undefined;
    z.roomFeed(c.roomId, `${cap(tmpl.name)} breaks off, and is gone.`, undefined, false);
    await creatureMoves(z, c, now, "flee", false);
    return true;
  }
  if (c.target) return false;
  if (eatingNow(c, now)) return false; // its hunger drops at the first bite: it finishes before it is a fed wolf (2026-12-27)
  if ((c.hunger ?? 0) >= HUNGRY_AT) { c.testing = undefined; return false; } // hungry: the old rules
  if (c.testing && now - (c.testAt ?? now) > TEST_FORGET_MS) c.testing = undefined;
  const here = [...z.sessions.values()].filter((s) => s.roomId === c.roomId && !z.outOfWorld(s) && s.hp > 0);
  if (here.length !== 1) return false; // only a lone wanderer is tested
  const s = here[0];
  if (c.testing !== s.pubkey) {
    if (z.wearsTrait(s, SIG.unstalked)) return false; // SIGNATURE: the white roe
    if (!chance(TEST_START_ODDS)) return false;
    c.testing = s.pubkey;
    c.testFeints = 0;
    c.testAt = now;
  }
  c.nextWanderAt = Math.max(c.nextWanderAt, now + TEST_GAP_MIN_MS); // it stays on you
  if (now < (c.testAt ?? 0)) return true;
  c.testAt = now + randInt(TEST_GAP_MIN_MS, TEST_GAP_MAX_MS);
  c.testHp = c.hp;
  c.testFeints = (c.testFeints ?? 0) + 1;
  if (c.testFeints > TEST_FEINTS || s.hp < s.maxHp * WOUNDED_FRACTION) {
    c.testing = undefined;
    c.target = s.pubkey;
    z.send(s, `${cap(tmpl.name)} comes at you again, and this time it does not stop.`, "seize big");
    z.refreshRoomCtx(c.roomId);
    return true;
  }
  z.send(s, pick(TEST_RUSH_LINES).replace("{a}", cap(tmpl.name)), "dmgin");
  z.refreshRoomCtx(c.roomId);
  return true;
}

// ...AND FOLLOWS WHEN YOU GO: a wolf testing you takes the way you took, a beat
// behind. Called from the move, after you are through.
export function shadowFollow(z: ZoneDO, session: Session, from: string, to: string, now: number): void {
  for (const c of z.creatures.values()) {
    if (c.roomId !== from || c.testing !== session.pubkey || c.target) continue;
    c.curious = to;
    c.nextWanderAt = now + randInt(4_000, 15_000);
  }
}

// THE BEAR'S WALK TO FOOD (OWN_FORAGE_ROOMS). Hungry and not standing on its own
// feeding ground, it is pulled toward the nearest one; standing on it, it stays
// there to eat; fed, the errand ends and the den pulls it home.
// THE OTTER'S AND THE EEL'S WALK TO THE FLOOD (FLOOD_WALKERS) is the same walk:
// hungry, to the nearest fen or marsh room with its water up; it ends when the
// water goes down.
export function forageErrand(z: ZoneDO, creature: Creature, now: number): string | undefined {
  const own = OWN_FORAGE_ROOMS.get(creature.templateId);
  const flood = !own && FLOOD_WALKERS.has(creature.templateId);
  if ((!own && !flood) || (creature.hunger ?? 0) < HUNGRY_AT) {
    creature.forageFor = undefined;
    return undefined;
  }
  const feeds = (room: string): boolean => own ? own.has(room) : floodedHere(z, room);
  if (feeds(creature.roomId)) return (creature.forageFor = creature.roomId);
  if ((creature.forageAt ?? 0) > now && creature.forageFor && feeds(creature.forageFor)) return creature.forageFor;
  creature.forageAt = now + HUNT_RECHECK_MS;
  const goal: Iterable<string> = own ?? events.floodRooms().filter((room) => floodedHere(z, room));
  if (!own && !(goal as string[]).length) return (creature.forageFor = undefined); // no water up anywhere: no walk to look for one
  return (creature.forageFor = searchRooms(z, creature.roomId, own ? OWN_FORAGE_RANGE : FLOOD_WALK_RANGE, (out) => {
    let best: string | undefined, bestD = Infinity;
    for (const id of goal) { const d = out.get(id); if (d !== undefined && d < bestD) { bestD = d; best = id; } }
    return best;
  }));
}

/** The follower, hungry: the nearest body with meat on it within BODY_ERRAND_RANGE (BODY_ERRANDS). */
export function bodyErrand(z: ZoneDO, creature: Creature): string | undefined {
  if (!BODY_ERRANDS.has(creature.templateId) || (creature.hunger ?? 0) < deadEatsAt(creature.templateId)) return undefined;
  // ...only in its own region (rome, 2026-11-18: one walked out of the wood to a
  // body in the fortress and attacked a wanderer there)
  const own = z.regionOf(creature.home ?? creature.roomId);
  return searchRooms(z, creature.roomId, BODY_ERRAND_RANGE, (out) => {
    for (const room of out.keys()) {
      if (z.regionOf(room) === own && z.traces.get(room)?.some((t) => bodyFor(t, creature))) return room;
    }
    return undefined;
  });
}

/** The cave lion, hungry: the nearest room on its own ground with something it eats. */
export function lionStalks(z: ZoneDO, creature: Creature): string | undefined {
  if (!OPEN_LURKERS.has(creature.templateId) || (creature.hunger ?? 0) < HUNGRY_AT) return undefined;
  const prey = PREYS_ON.get(creature.templateId);
  if (!prey?.size) return undefined;
  const ground = z.nearby(creature.home ?? creature.roomId, TERRITORY_RADIUS);
  let best: string | undefined, bestD = Infinity;
  z.creatures.forEach((c) => {
    if (!prey.has(c.templateId) || c.hp <= 0 || c.aloft !== undefined || !ground.has(c.roomId)) return;
    const d = c.roomId === creature.roomId ? 0 : z.roomDist(creature.roomId, c.roomId);
    if (d < bestD) { bestD = d; best = c.roomId; }
  });
  return best;
}

// A HUNGRY LONE HUNTER GOES TO ITS MEAL (2026-12-22). Before, prey anywhere on
// its own ground left it wandering that ground at random, and a walk to prey
// further off went back to wandering once within TERRITORY_RADIUS of it - so a
// lynx with twenty hares in reach starved. Now it closes on the nearest one,
// into its room, as the lion and the packs do (the stalk anchor). Packs keep
// their quarry, lurkers their own drift. Rechecked on the hunt's cadence, held
// off the save.
const stalkFor = new WeakMap<Creature, { at: number; room: string | undefined }>();
export function hunterStalks(z: ZoneDO, creature: Creature, now: number): string | undefined {
  if (creature.group || LURKERS.has(creature.templateId) || OPEN_LURKERS.has(creature.templateId)) return undefined;
  // A forager keeps its order (its own ground first, forageErrand), and a bird
  // down away from home keeps to where it landed (flight.ts).
  if (OWN_FORAGE_ROOMS.has(creature.templateId) || FLOOD_WALKERS.has(creature.templateId) || creature.awayUntil !== undefined) return undefined;
  const prey = PREYS_ON.get(creature.templateId);
  if (!prey?.size || (creature.hunger ?? 0) < HUNGRY_AT) return undefined;
  const held = stalkFor.get(creature);
  // Held a minute, unless it has got there and the meal has gone (eaten, or run).
  if (held && held.at > now && !(held.room === creature.roomId && !z.creaturesInRoom(creature.roomId).some((c) => c.id !== creature.id && prey.has(c.templateId) && c.hp > 0))) return held.room;
  let barred: Set<string> | undefined;
  for (const a of creature.avoids ?? []) if (a.until > now) (barred ??= new Set()).add(a.roomId);
  const ground = z.nearby(creature.home ?? creature.roomId, TERRITORY_RADIUS);
  const deepSide = DEEP_ROOMS.has(creature.home ?? creature.roomId);
  // Distances off one short cached walk from where it stands (nearby caches to depth 5);
  // past it, one full-map lookup home and the prey's steps from home on top.
  const home = creature.home ?? creature.roomId;
  const fromHere = z.nearby(creature.roomId, 5);
  let toHome: number | undefined;
  let room: string | undefined, bestD = Infinity;
  z.creatures.forEach((c) => {
    if (c.id === creature.id || !prey.has(c.templateId) || c.hp <= 0 || c.aloft !== undefined || !ground.has(c.roomId)) return;
    if (barred?.has(c.roomId) || DEEP_ROOMS.has(c.roomId) !== deepSide) return;
    const d = fromHere.get(c.roomId) ?? (toHome ??= z.roomDist(creature.roomId, home)) + ground.get(c.roomId)!;
    if (d < bestD && !unthank.preyShut(z, creature, c.roomId)) { bestD = d; room = c.roomId; }
  });
  // Nothing on its own ground: the nearest meal further off (huntGround), closed on all the way.
  room ??= huntGround(z, creature, now);
  stalkFor.set(creature, { at: now + HUNT_RECHECK_MS, room });
  return room;
}

function huntGround(z: ZoneDO, creature: Creature, now: number): string | undefined {
  const prey = withPeople(creature, PREYS_ON.get(creature.templateId));
  if (!prey?.size || (creature.hunger ?? 0) < HUNGRY_AT) {
    creature.huntFor = undefined;
    return undefined;
  }
  // The cadence caches BOTH answers — the errand and the decision to stay home.
  // Caching only the errand would leave a hungry hunter standing next to its
  // dinner running the whole search every single beat.
  if ((creature.huntAt ?? 0) > now) return creature.huntFor;
  creature.huntAt = now + HUNT_RECHECK_MS;
  // A room it was just run out of is not a meal to it (RAT_RIVALS).
  // Only built when it holds something (2026-12-13): two lists and a set per call,
  // for animals that mostly avoid nothing, were ~245 MB over a night's catch-up.
  let barred: Set<string> | undefined;
  for (const a of creature.avoids ?? []) if (a.until > now) (barred ??= new Set()).add(a.roomId);
  // Anything it eats already standing on its own ground: stay home and hunt it.
  const range = z.nearby(creature.home ?? creature.roomId, TERRITORY_RADIUS);
  // forEach, not for-of, over the whole world (2026-12-13): see arrivalHabits.
  let atHome = false;
  z.creatures.forEach((c) => { if (!atHome && prey.has(c.templateId) && range.has(c.roomId) && !barred?.has(c.roomId) && !unthank.preyShut(z, creature, c.roomId)) atHome = true; });
  if (atHome) {
    creature.huntFor = undefined;
    return undefined;
  }
  // Nothing at home. The nearest room that holds a meal, out to the limit of
  // what an animal can be said to know about.
  // ...ON ITS OWN SIDE OF THE DEEP DOOR (rome, 2026-10-18: the pale crawlers
  // were piling up in the room under the undercroft). The distance here is the
  // bare map's, and the bare map runs straight up the stair - so with the
  // deep's own rats eaten, the nearest meal was in the fortress overhead, and
  // every hungry crawler walked to the foot of the hound's stair and stood
  // there, because nothing ordinary may cross the hound's post. A deep thing
  // hunts the deep; a thing of the upper world hunts the upper world.
  const deepSide = DEEP_ROOMS.has(creature.home ?? creature.roomId);
  const best = searchRooms(z, creature.roomId, HUNT_RANGE, (out) => {
    let room: string | undefined, bestD = Infinity;
    z.creatures.forEach((c) => {
      if (!prey.has(c.templateId)) return;
      if (DEEP_ROOMS.has(c.roomId) !== deepSide || barred?.has(c.roomId)) return;
      const d = out.get(c.roomId);
      if (d !== undefined && d < bestD && !unthank.preyShut(z, creature, c.roomId)) { bestD = d; room = c.roomId; }
    });
    return room;
  });
  creature.huntFor = best;
  return best;
}

/** How many live things it hunts stand within HUNT_RANGE of it, on its own side of
 *  the deep door (huntGround's own reach), or undefined if it keeps no prey map.
 *  A bird in the air is in no room and nobody's catch. byRoom: who stands where,
 *  built once by the caller (preyByRoom) so a line of many hunters scans the world
 *  once. For the hourly hunger line only (hungerlog.ts). */
export function preyByRoom(z: ZoneDO): Map<string, Creature[]> {
  const out = new Map<string, Creature[]>();
  z.creatures.forEach((c) => {
    if (c.hp <= 0 || c.aloft !== undefined) return;
    const list = out.get(c.roomId);
    if (list) list.push(c); else out.set(c.roomId, [c]);
  });
  return out;
}
export function preyInReach(z: ZoneDO, creature: Creature, byRoom: Map<string, Creature[]> = preyByRoom(z)): number | undefined {
  const prey = PREYS_ON.get(creature.templateId);
  if (!prey?.size) return undefined;
  const deepSide = DEEP_ROOMS.has(creature.home ?? creature.roomId);
  let n = 0;
  for (const room of z.nearby(creature.roomId, HUNT_RANGE).keys()) {
    if (DEEP_ROOMS.has(room) !== deepSide || !byRoom.has(room) || unthank.preyShut(z, creature, room)) continue;
    for (const c of byRoom.get(room) ?? []) if (c.id !== creature.id && prey.has(c.templateId)) n++;
  }
  return n;
}

  // Move one room: wandering or fleeing. Creatures can't open locked doors,
  // but walk through any door the players have left open. Wandering picks,
  // in order: a noise worth investigating, a room that smells of food, the
  // next stop on a patrol route, or wherever.
/** Blown: it has run its legs out and will not run again until it recovers. */
export function winded(creature: Creature, now: number): boolean {
  return (creature.windedUntil ?? 0) > now;
}

/** Where the other diggers stand on the round (a post each), those at their post and free. */
function diggersOnRound(z: ZoneDO, me: Creature): number[] {
  const len = DIGGERS_ROUND.length, out: number[] = [];
  z.creatures.forEach(o => {
    if (o === me || o.patrolIdx === undefined || o.target || patrolRoute(o.templateId, o.home) !== DIGGERS_ROUND) return;
    const at = ((o.patrolIdx - 1) % len + len) % len;
    if (DIGGERS_ROUND[at] === o.roomId && !caveShift.sentTo(z, o)) out.push(at);
  });
  return out;
}

export async function creatureMoves(z: ZoneDO, creature: Creature, now: number, mode: "wander" | "flee", silent: boolean, chased = false, fromFire = false): Promise<void> {
  if (z.activity) z.activity.creatureMoveCalls++;
  // A SQUAD WALKS TOGETHER (squads.ts): a skeleton with its captain waits for him to
  // step, and when the captain steps, the ones that were with him come after.
  if (mode === "wander" && squads.staysWithCaptain(z, creature)) return;
  const from = creature.roomId;
  await stepOnce(z, creature, now, mode, silent, chased, fromFire);
  if (mode === "wander") await squads.fallIn(z, creature, from, creature.roomId, (c) => stepOnce(z, c, now, "wander", silent));
}

async function stepOnce(z: ZoneDO, creature: Creature, now: number, mode: "wander" | "flee", silent: boolean, chased = false, fromFire = false): Promise<void> {
    // HELD MEANS HELD (rome, 2026-11-06). A grip only pushed the wander clock back
    // a minute, so big prey, which takes longer to kill, strolled out of it most of
    // the time. It leaves by breaking the grip (worryPrey) or being driven off.
    if (mode === "wander" && creature.heldBy) return;
    if (mode === "flee" && wildPlaces.rooted(creature.templateId)) return; // it has its mud (lake.ts)
    const world = z.world!;
    const tmpl = world.mobTemplates.get(creature.templateId)!;
    // its walks toward a place count only the ways it can take (routes.ts)
    const walk = (a: string, b: string) => routeDist(z, creature, a, b);
    let exits = (world.exits.get(creature.roomId) ?? []).filter(
      (e) => (!e.key_item || z.openDoors.has(`${creature.roomId}:${e.dir}`))
        && (!(e as { crawl?: boolean }).crawl || cavework.fitsCrawl(z, creature)), // a grubbets' crawl takes only the small (cavework.ts)
    );
    // Whether there is room for it there (roomFor, by size). Flight never asks.
    const fits = (e: { to_room: string }) => mode === "flee" || !!creature.town?.pass || roomFor(z, e.to_room, creature.templateId);
    // Every unlocked way out of this room, kept before the filters narrow it —
    // the threshold step needs to see the doors the walk is not allowed to use.
    const allWays = exits;
    // Set when the homeward walk is walled in and crosses a threshold room in
    // one beat (thresholdStep): the room it passes through, for the feed.
    let through: string | null = null;
    // Hideaways — a crack in the wall — let nothing in, not even the King. A
    // fled foe who folds into one is out of reach until they step back out.
    // A DEN WITH ITS BAR UP IS A HIDEAWAY SOMEBODY MADE (mig 162). Same rule,
    // different reason: the crack in the wall is safe because the world built it
    // that way, a den is safe because a nomad carried iron out here and hung a
    // door on it. An unbarred den is an ordinary room and things walk straight
    // in, which is the whole point of the upgrade.
    // (A den no longer makes its ROOM unenterable — it is a door off a public
    // site now, mig 172 — so only the world's own safe rooms steer a wanderer.
    // What a barred door does is put the person behind it out of reach, which is
    // enforced where creatures choose a target, not where they choose a step.)
    if (world.safeRooms.size) {
      exits = preferWays(exits, (e) => !world.safeRooms.has(e.to_room)); // never strand (creatures are never inside one)
    }
    // Nothing that breathes air walks into a cave way full to the roof (cave-shift.ts).
    {
      exits = preferWays(exits, (e) => caveShift.creatureMayEnter(z, creature, e.to_room)); // never strand
    }
    if (mode === "flee") exits = tollmen.towardMen(z, creature, exits); // a hookman gives ground toward the others
    exits = goodleave.keepsIn(z, creature, exits); // Godleave's own never leave it
    exits = wildPlaces.keepsIn(z, creature, exits); // nor do the forest's or the downs', and nothing walks out on the lake
    const beforeTown = exits; // the street with them, for a walk home (unthank.homeByStreet)
    exits = unthank.wildWays(z, creature, exits); // the north: not up into Godleave, not into the town off the fields
    exits = ratWays(creature, exits); // the town's own rats, and Godleave's (north-rats.ts)
    // Every gate is the dungeon's threshold — cold air and the way out. No
    // ordinary creature holds a doorway, so a respawn is never spawn-camped
    // where it appears. (The boss may go anywhere; it fears nothing.)
    if (!bossStands(tmpl) || drakeAfield(creature) !== undefined) {
      exits = preferWays(exits, (e) => !world.entryRooms.has(e.to_room)); // never strand a creature with no exits
    }
    // A sentinel's post (the hound's undercroft) belongs to it alone — nothing
    // ordinary wanders across, and not even a boss shares the guarded doorway.
    // The sentinel never wanders out (it can't target its own room), so this
    // only ever turns others away. Never strands.
    if (SENTINEL_ROOMS.size) {
      exits = preferWays(exits, (e) => !SENTINEL_ROOMS.has(e.to_room));
    }
    // THE WHITE ROE'S ROOM is nobody else's (whiteroe.ts): nothing steps into
    // it. Never strands. And the roe itself walks the wood's open ground.
    exits = preferWays(exits, (e) => !whiteroe.shuns(z, creature, e.to_room, now));
    if (whiteroe.roams(creature)) exits = whiteroe.woodSteps(z, exits);
    // ON A CHASE (chase.ts) it takes the way its quarry took, past every pull
    // below, or - the way barred to it, a gate or a safe room - it does not move.
    const chaseTo = mode === "wander" ? creature.chase?.to : undefined;
    if (chaseTo) {
      const after = exits.find((e) => e.to_room === chaseTo);
      if (!after) return;
      exits = [after];
      creature.curious = chaseTo;
    }
    // A CAVE DWELLER CHANGES CAVES (mig 319): before the territory pull, so the
    // step it takes after choosing is already a step toward the new one.
    if (mode === "wander" && !creature.target && CAVE_DWELLERS.has(tmpl.id)) caveTurn(z, creature, now);
    // MIGRATION. Before the territory pull is applied, the rare roll that moves
    // where "home" even is — so a creature that takes it spends this very step
    // walking the new way instead of the old. It is deliberately the smallest
    // die in the game (MIGRATE_ODDS): under one an hour across the whole
    // surface, so nobody ever watches it happen, and the thing you notice is
    // that there are wolves on the road this month and there were not before.
    if (mode === "wander" && creature.home && !tmpl.is_boss && !patrolRoute(tmpl.id, creature.home)
        && MIGRANTS.has(tmpl.id) && !PITS_ROOMS.has(creature.home) && creature.drift === undefined && chance(MIGRATE_ODDS)) {
      beginDrift(z, creature, tmpl.id);
    }
    // WALKABOUT. An unmoored animal has no territory to be pulled back into: it
    // walks away from where it set out and keeps walking until it finds ground
    // that can keep it (driftArrives, after the step). Two rails only — it stays
    // on the surface bands, and it prefers a step that puts distance behind it,
    // so a drift travels instead of milling about in the same four rooms. Both
    // "never strand" like every other filter here.
    if (mode === "wander" && creature.drift !== undefined) {
      const crosses = CAVE_CROSSERS.has(tmpl.id);
      const onward = exits.filter((e) => (MIGRATE_BANDS.has(z.regionOf(e.to_room)) || (crosses && z.regionOf(e.to_room) === "cave")) && !DEEP_ROOMS.has(e.to_room));
      if (onward.length) exits = onward;
      else { // walked itself into a corner of the map it may not settle on: turn back
        creature.home = creature.driftFrom ?? creature.home;
        creature.drift = undefined;
        creature.driftFrom = undefined;
      }
    }
    const underWood = mode === "wander" && creature.drift !== undefined && CAVE_CROSSERS.has(tmpl.id) && z.regionOf(creature.roomId) === "cave";
    if (mode === "wander" && creature.drift !== undefined && creature.driftFrom && !underWood) {
      const behind = walk(creature.roomId, creature.driftFrom);
      const away = exits.filter((e) => walk(e.to_room, creature.driftFrom!) > behind);
      if (away.length) exits = away;
      else {
        // Every ordinary way on is a way back. The country ahead is behind a
        // threshold — the Shepherd's Bothy, the Shelter Stone, a gate — and
        // this is the one crossing that opens the rest of the map to a walking
        // animal. Without it a drift can never leave the island it began on.
        const t = thresholdStep(z, creature, creature.roomId, creature.driftFrom, allWays, "further");
        if (t) { exits = [{ dir: t.dir, to_room: t.to_room } as typeof exits[number]]; through = t.through; }
      }
    }
    // UNDER THE WOOD IT CROSSES, IT DOES NOT WANDER: a wolf or bear that took the
    // cave on a migration makes for the far way out (caveCrossing). Never strands.
    if (underWood) {
      const out = caveCrossing(z, creature);
      if (out) {
        const d = walk(creature.roomId, out);
        const closer = exits.filter((e) => walk(e.to_room, out) < d);
        if (closer.length) exits = closer;
      }
    }
    // Every way it may take before its ground narrows them: the place-fear below
    // falls back on these, so a feared room is never its only way home.
    const unanchored = exits;
    // Territory: idle wandering keeps to the ground around the den. Beyond the
    // edge (fled, or freshly walked in from a dark mouth), every idle step is
    // a step home instead — this is what keeps the deep in the deep, and what
    // carries a migrant from the mouth to its range. Fleeing ignores the edge
    // (survival first; the next calm step starts the walk back). Patrollers
    // are exempt — their route is their territory. Never strands.
    // The lamp-man walks the whole cave: no ground pulls him home, and no step takes him out of it.
    if (mode === "wander" && CAVE_WALKERS.has(tmpl.id)) {
      const inside = exits.filter((e) => z.regionOf(e.to_room) === "cave");
      if (inside.length) exits = inside;
    }
    // THE DRAKE DOWN FROM THE SKY keeps to the country it landed in (rome, 2026-12-05).
    if (mode === "wander" && drakeAfield(creature) !== undefined) {
      const here = exits.filter((e) => z.regionOf(e.to_room) === z.regionOf(creature.roomId) && OUTDOOR_ROOMS.has(e.to_room) && drakeStands(e.to_room));
      if (here.length) exits = here;
    }
    if (mode === "wander" && !CAVE_WALKERS.has(tmpl.id) && !whiteroe.roams(creature) && creature.home && (!bossStands(tmpl) || drakeAfield(creature) !== undefined) && !patrolRoute(tmpl.id, creature.home) && creature.drift === undefined && !chaseTo) {
      // A HUNGRY THING LEAVES. Where the territory pull is anchored: normally
      // the den, but a hunter whose own ground has nothing left to eat walks to
      // where the food is instead (huntGround). Everything below is unchanged —
      // it just closes on a different room for as long as the hunger lasts.
      // A THIRSTY THING LEAVES TOO, and it outranks the rest: a watering run is
      // a journey already begun, so the ground it is pulled toward is the hole
      // (rome, 2026-08-22). Without this the radius below is the whole errand —
      // the territory filter runs first and keeps only exits that stay near the
      // den, then the watering filter finds none of those closes on the water
      // and clears wateringTo ("the habit passes"). So an animal set out, hit
      // the edge of its range and gave up, every time, for any hole further off
      // than TERRITORY_RADIUS. Same shape as the hungry re-anchor below it,
      // which is the precedent this follows.
      // A BEAR GOES OUT TO FEED (forageErrand) before it goes after prey: its
      // food is ground it knows, not an animal that might not be there.
      // A HUNGRY PACK closes on its quarry (groups.packQuarry), all the way into its room.
      // A HUNGRY DOG OR FOX GOES TO THE DEAD FIRST (to-the-dead.ts), its pack with it.
      const dead = creature.wateringTo ? undefined : toTheDead(z, creature, now);
      if (dead === creature.roomId) return;
      const quarry = dead || creature.wateringTo ? undefined : groups.packQuarry(z, creature, now);
      if (quarry === creature.roomId) return; // there: it stays with the pack's kill
      // THE LION STALKS WHEN HUNGRY (rome, 2026-11-12): it closes on the nearest
      // meal on its ground, and stays when it is there.
      const stalk = dead || quarry || creature.wateringTo ? undefined : (lionStalks(z, creature) ?? hunterStalks(z, creature, now));
      if (stalk === creature.roomId) return;
      // THE FOLLOWER WALKS TO THE DEAD (BODY_ERRANDS), and stays on the body to eat.
      const carrion = dead ?? (quarry || stalk || creature.wateringTo ? undefined : bodyErrand(z, creature));
      if (carrion === creature.roomId) return;
      // A bird down from the sky walks the ground round where it landed (flight.ts).
      const landed = creature.awayUntil !== undefined && creature.aloft === undefined ? creature.awayAt : undefined;
      // A walk to somewhere is the ground it keeps to until it gets there: the edge
      // of its home range no longer holds a man-hunter, a vulture or the cantor's
      // dead back from where they are going (B52).
      const anchor = (mode === "wander" ? creature.walkingTo : undefined) ?? creature.wateringTo ?? quarry ?? stalk ?? carrion ?? landed ?? forageErrand(z, creature, now) ?? huntGround(z, creature, now) ?? herds.roundGround(z, creature, now) ?? creature.home;
      // ONE capped walk out from the den answers both halves — am I inside my
      // range, and which of these exits are. This is the hottest distance query
      // in the game (every wandering creature, every beat); routing it through
      // full-map distances meant a distance map per den per beat, and with
      // hundreds of dens no cache can hold them. Radius+1 so the "which exit is
      // closer" comparison can still see one step past the edge.
      const near = z.nearby(anchor, TERRITORY_RADIUS + 1);
      const d = near.get(creature.roomId);
      if (d === undefined) {
        // Genuinely off the map's edge of its range — the long walk in from a
        // dark mouth, or back from a rout. Rare enough to pay for true
        // distances, and the only case that actually needs them.
        const far = walk(creature.roomId, anchor);
        const closer = exits.filter((e) => walk(e.to_room, anchor) < far);
        const street = closer.length || anchor !== creature.home ? [] : unthank.homeByStreet(z, creature, beforeTown, walk);
        if (closer.length) exits = closer;
        else if (street.length) exits = street;
        // Walled in: every way that closes on home goes through a hideaway or a
        // gate. Cross it in one step rather than turn round forever.
        else {
          const t = thresholdStep(z, creature, creature.roomId, anchor, allWays);
          if (t) { exits = [{ dir: t.dir, to_room: t.to_room } as typeof exits[number]]; through = t.through; }
        }
      } else if (d > TERRITORY_RADIUS) {
        const closer = exits.filter((e) => (near.get(e.to_room) ?? Infinity) < d);
        const street = closer.length || anchor !== creature.home ? [] : unthank.homeByStreet(z, creature, beforeTown, walk);
        if (closer.length) exits = closer;
        else if (street.length) exits = street;
        else {
          const t = thresholdStep(z, creature, creature.roomId, anchor, allWays);
          if (t) { exits = [{ dir: t.dir, to_room: t.to_room } as typeof exits[number]]; through = t.through; }
        }
      } else {
        exits = quarry || stalk || carrion
          ? preferWays(exits, (e) => (near.get(e.to_room) ?? Infinity) < d)
          : preferWays(exits, (e) => (near.get(e.to_room) ?? Infinity) <= TERRITORY_RADIUS);
        // ...and inside its range, the hour decides which ground it keeps to:
        // out on the feeding ground in its waking hours, back in cover after.
        // Of the rooms with space: a liking for full ground does not hold it beside an open way.
        if (!quarry && !stalk && !carrion) exits = herds.roundExits(z, creature, preferWays(exits, fits), now);
      }
    }
    // A patroller's route IS its territory. It leaves the circuit sometimes — it
    // turns to a noise, or chases a wanderer down a stair — and once off-route
    // the patrol logic below can't find its next post adjacent and falls to
    // random steps. Nothing reeled it back, so the walls' watchman walked clean
    // down into the keep (rome, 2026-07-14: the last watchman in the Vaulted
    // Hall). Off its route, every idle step now closes on the nearest post —
    // the rounds always find the wall again. Never strands.
    // A DIGGER SENT TO A FALL goes straight to it, round or no round (cave-shift.ts send).
    const fallAt = mode === "wander" ? caveShift.sentTo(z, creature) : null;
    if (fallAt) {
      const far = (r: string) => Math.min(walk(r, fallAt[0]), walk(r, fallAt[1]));
      const here = far(creature.roomId);
      const closer = exits.filter((e) => far(e.to_room) < here);
      if (closer.length) exits = closer;
    }
    if (mode === "wander" && !fallAt && patrolRoute(tmpl.id, creature.home) && !squads.ledBy(z, creature)) {
      const route = patrolRoute(tmpl.id, creature.home)!;
      if (!route.includes(creature.roomId)) {
        let best = Infinity, near = route[0];
        for (const r of route) {
          const d = walk(creature.roomId, r);
          if (d < best) { best = d; near = r; }
        }
        const closer = exits.filter((e) => walk(e.to_room, near) < best);
        if (closer.length) exits = closer;
        // WALLED IN BY A GATE (rome, 2026-10-30): the surface warden stood in the
        // Crypt Steps for good, because the one way up to his round is through
        // the Collapsed Sally Port and no creature stands in a gate. Every step
        // left led back into the catacombs. He crosses it in one beat instead,
        // the way a homeward animal does (thresholdStep): never resident there.
        else {
          const t = thresholdStep(z, creature, creature.roomId, near, allWays);
          if (t) { exits = [{ dir: t.dir, to_room: t.to_room } as typeof exits[number]]; through = t.through; }
        }
      }
    }
    // THE RAT KING KEEPS TO THE WARRENS (rome, 2026-10-31). No round: any door
    // he likes, so long as it opens on warren. Whatever moves him, he does not
    // follow it up into the halls. Never strands (one stray outside walks back in).
    if (creature.templateId === RAT_KING) {
      const own = exits.filter((e) => WARRENS_ROOMS.has(e.to_room));
      if (own.length) exits = own;
    }
    // THE NOSE: fresh blood next door pulls an idle scavenger. A drip trail (a
    // wounded thing that walked through) or a kill's pool, younger than
    // SCENT_FRESH_MS, and the hyena drifts toward it instead of wandering blind
    // — odds-gated so it's a drift, not a magnet. Sets `curious`, and the
    // curious walk below does the moving: one sniff is one look, like a noise.
    if (mode === "wander" && !creature.curious && !creature.target && trueScavenger(creature.templateId)) { // the nose is a scavenger's own; eating the dead besides does not give it (2026-12-05)
      const bloody = exits.filter((e) => {
        const list = z.traces.get(e.to_room) ?? [];
        return list.some((t) => (t.kind === "drip" || t.kind === "blood") && now - t.at < SCENT_FRESH_MS);
      });
      if (bloody.length && chance(SCENT_HEED_ODDS)) {
        creature.curious = bloody[randInt(0, bloody.length - 1)].to_room;
      }
    }
    // Idle drift avoids an already-packed room, so wandering doesn't stack the
    // whole zone into one hub. (Answering a noise or fleeing still goes where it
    // must; and we never strand a creature with no other way to turn.)
    // A noise, a scent or a hearth does not pull it into a full room either
    // (2026-12-07: eleven rats at one fight; the noise went out while the room
    // had space, and every ear that heard it walked in). It forgets and drifts.
    if (creature.curious && mode !== "flee" && !roomFor(z, creature.curious, creature.templateId)) creature.curious = null;
    // Asked of every way out, its own paths with the doors, and whatever it is
    // after: a noise it can no longer walk to is no leave to crowd a room (2026-12-08).
    const ownPaths = paths.walksPaths(tmpl.id) ? paths.pathsFrom(z, creature.roomId).filter(fits) : [];
    if (mode === "wander") {
      const uncrowded = preferWays(exits, fits, true);
      // Every way on full: it waits where it is this beat rather than make a
      // sixth (2026-12-07: nine rats in one room). The next beat tries again.
      // With an animal path still open it takes that, unless it is on a chase
      // or on its way somewhere: then it waits for the way it wants.
      if (!uncrowded.length && exits.length && (!ownPaths.length || chaseTo || creature.walkingTo || creature.wateringTo)) return;
      exits = uncrowded;
    }
    // Place-fear: a room this one has bad news about (a squeal, a whistle, its
    // own escape) gets steered around while the memory lasts. Home is exempt —
    // everything may always go home — and fear never strands (all-feared =
    // fear ignored). The memory dies with the creature; migrants arrive naive.
    if (mode === "wander" && creature.avoids?.length) {
      creature.avoids = creature.avoids.filter((a) => a.until > now);
      if (!creature.avoids.length) creature.avoids = undefined;
      else {
        const feared = new Set(creature.avoids.map((a) => a.roomId));
        // HOME IS NO REFUGE WHILE A FIGHT IS ON IN IT, and a feared room is
        // never taken because it was the only way toward its ground (rome,
        // 2026-11-08: a hind walked back into a fight again and again, because
        // its daily round and its home both ran through that room). Fear is
        // still never a cage: with every way feared, it goes where it must.
        const ok = (e: { to_room: string }) => !feared.has(e.to_room) || (e.to_room === creature.home && !fightIn(z, e.to_room));
        const safe = exits.filter(ok);
        const anyWay = safe.length ? safe : unanchored.filter(ok).filter(fits); // never into a full room for fear of an open one
        if (exits.length && anyWay.length) exits = anyWay;
      }
    }
    // Ash-marked: it was burned once — it will not cross a lit room (mob trait
    // lottery). Lit = any flame; the dark is its home, and it steers back to it.
    if (mode === "wander" && creature.traits?.includes("ash-marked")) {
      const unlit = exits.filter((e) => !z.roomLit(e.to_room));
      if (unlit.length) exits = unlit;
    }
    // A THING THAT IS GOING SOMEWHERE goes there. `curious` was never this — it
    // looks for an exit that IS the room it wants and clears after one look, so
    // it can only ever reach next door. This closes real distance, one room a
    // step, the way the watering run below already does, and it is what any arc
    // that puts a traveller on a road needs (the carrier's run, 2026-08-10).
    if (mode === "wander" && creature.walkingTo) {
      if (creature.walkingTo === creature.roomId) creature.walkingTo = undefined; // arrived
      else {
        const d = walk(creature.roomId, creature.walkingTo);
        const closer = exits.filter((e) => walk(e.to_room, creature.walkingTo!) < d);
        if (closer.length) exits = closer;
        else creature.walkingTo = undefined; // no way on from here — the journey ends where it stops
      }
    }
    // A watering run walks with purpose: each step closes on the hole.
    if (mode === "wander" && creature.wateringTo) {
      const d = walk(creature.roomId, creature.wateringTo);
      const closer = exits.filter((e) => walk(e.to_room, creature.wateringTo!) < d);
      if (closer.length) exits = closer;
      else creature.wateringTo = undefined; // no way to close on it — the habit passes
    }
    // Rain sends the open ground's beasts under cover — and their run for the
    // tree-line IS the storm's telegraph: watch the grounds empty and you know
    // what's coming before the first drop. (Scavengers stay out in it; the
    // downpour is their hunting weather — see scavengerBold.)
    if (mode === "wander" && events.rainDrives(z, creature.roomId) && !trueScavenger(tmpl.id)) {
      // Indoors, or under a closed canopy. The canopy half is new (2026-08-08):
      // every wood room is OUTDOOR_ROOMS, so out here this filter matched
      // nothing at all and the wood's game stood in the rain because there was
      // nowhere the code would let it go. Now the deepwood and the sunken wood
      // count, and bad weather pushes the game into the thick stuff — where you
      // can also strike a light, and where the wolves already know to look.
      const covered = exits.filter((e) => !OUTDOOR_ROOMS.has(e.to_room) || underCover(e.to_room));
      if (covered.length) exits = covered;
    }
    // The bell drives the keep's vermin down into the earth: while it rings,
    // rat-kind runs for den-country — and their flight IS the alarm spreading.
    if (mode === "wander" && events.bellDrivesRats(z, creature)) {
      const downward = exits.filter((e) => WARRENS_ROOMS.has(e.to_room) || MOUTHS.includes(e.to_room));
      if (downward.length) exits = downward;
    }
    // The cold sends the LIVING to warm ground (keep walls, warrens earth) —
    // and what's still out walking in it was never alive: the free tell.
    if (mode === "wander" && events.coldDrives(z, creature)) {
      // Same blind spot as the rain: out in the wood there was no warm ground to
      // send anything to. Canopy is not a wall, but it is the difference between
      // a frost and a hard frost, and it is what the wood has.
      const warm = exits.filter((e) => (!OUTDOOR_ROOMS.has(e.to_room) || underCover(e.to_room)) && !events.deepRoom(z, e.to_room));
      if (warm.length) exits = warm;
    }
    // THE HUDDLE (kinIn): in the cold, or under the mountain's snow, the living
    // go where their own kind already is, and stay with it once there. Never in
    // a bolt (chased) or on a chase: a running animal runs. And never hungry: the
    // food and the hunt below choose first, so hunger sends it out, not to its kind.
    // Nor on its way somewhere (2026-12-10 audit): a walk to water or to a place it
    // remembers (wateringTo, walkingTo) was steered above, and the huddle threw that
    // way away for its kind's; it goes on, and huddles where it gets to.
    const huddleHungry = hungers(tmpl.id) && creature.hunger >= Math.min(eatsAt(tmpl.id), HUNGRY_AT);
    if (mode === "wander" && !chased && !creature.chase?.to && !huddleHungry && !creature.walkingTo && !creature.wateringTo && !HOLLOW.has(tmpl.id)
      && (events.coldDrives(z, creature) || events.coldBites(z, creature.roomId))) {
      // ...but a pair standing out in the open still goes for cover first.
      const sheltered = (r: string) => (!OUTDOOR_ROOMS.has(r) || underCover(r)) && !events.deepRoom(z, r);
      if (kinIn(z, creature, creature.roomId, false)
        && (sheltered(creature.roomId) || !exits.some((e) => sheltered(e.to_room)))) return;
      const toKin = exits.filter((e) => kinIn(z, creature, e.to_room, false));
      if (toKin.length) exits = toKin;
    }
    // The tide sends everything living in the Tideways CLIMBING — up toward
    // ground the water can't reach. Their flight past you is the warning.
    if (mode === "wander" && events.tideDrives(z, creature)) {
      const here = events.floodRank(creature.roomId);
      const drier = exits.filter((e) => {
        const there = events.floodRank(e.to_room);
        return there === -1 || (here !== -1 && there > here);
      });
      if (drier.length) exits = drier;
    }
    // THE ANIMAL PATHS (paths.ts): an animal knows its own ways, and takes one as
    // readily as any other way out - walking, or bolting into cover.
    // A path into a full room is not taken either, except in flight (2026-12-07: a
    // wolf walked its path into a room already full by size).
    if (ownPaths.length) exits = [...exits, ...ownPaths];
    if (exits.length === 0) return;

    // THE TALL STAG RUNS BY WAYS OF HIS OWN, where nothing can follow (stag.ts).
    const stagWay = mode === "flee" ? wildPlaces.stagBolts(z, creature, now) : undefined;
    if (stagWay) exits = [stagWay];
    let exit = exits[randInt(0, exits.length - 1)];
    let investigating = false;
    let deadWay: typeof exits[number] | undefined; // the way to the dead, asked at most once (below)
    // A ROAD SQUAD CROSSES ITS GATE IN ONE STEP (2026-11-13): each road's round runs
    // through a gate no creature stands in, so the step to the room beyond it is
    // taken through it, as a walled-in animal goes home (thresholdStep). Squads only.
    const squadCross = (mark: string): typeof exits[number] | undefined => {
      if (!squads.captainOf(z, creature)) return undefined;
      const t = thresholdStep(z, creature, creature.roomId, mark, allWays);
      if (!t) return undefined;
      through = t.through;
      return { dir: t.dir, to_room: t.to_room } as typeof exits[number];
    };
    if (mode === "flee") {
      creature.curious = null;
    } else if (creature.curious && creature.curious !== creature.roomId) {
      const toward = exits.find((e) => e.to_room === creature.curious) ?? (squads.ledBy(z, creature) ? squadCross(creature.curious) : undefined);
      if (toward) { exit = toward; investigating = true; }
      creature.curious = null; // one look is all it owes the noise
    } else if (trueScavenger(tmpl.id) || (CARRION_TOO.has(tmpl.id) && (deadWay = deadScent(z, creature, tmpl, exits)))) {
      // Follows the scent of the dead: toward a room that holds corpse-litter.
      // A SCAVENGER WALKS BY IT ALWAYS; ONE THAT EATS THE DEAD BESIDES ONLY WHEN
      // THERE IS A WAY TO ONE (2026-12-05). With none, the spider, the polecat, the
      // hog and the crayfish go on below as they always did: hunger, the larder,
      // their own ways. (This read `!GRAZERS || deadScent`, so a spider or a polecat
      // with no body near took this branch, went nowhere in particular, and never
      // reached its hunger.) The scent is asked once, here, and only by those.
      const scent = CARRION_TOO.has(tmpl.id) ? deadWay : deadScent(z, creature, tmpl, exits);
      if (scent) exit = scent;
      creature.curious = null;
    } else if (creature.hunger >= HUNGRY_AT && !HOLLOW.has(tmpl.id)) {
      const grazer = GRAZERS.has(tmpl.id);
      // A hungry thief hunts a MARK first — empty-handed and restless, it edges
      // toward a room where someone's standing, a pocket to pick (rome,
      // 2026-07-18). Hands full (mid-steal), it just flees as ever.
      const mark = THIEVES.has(tmpl.id) && !creature.stole
        ? exits.find((e) => playerPresent(z, e.to_room))
        : undefined;
      // A grazer with no mark walks toward the LARDER — the muck-country the
      // dungeon regrows (warrens/carrion/gate) — so hunger leads it to food
      // instead of drifting blind and starving. Its place-fear (avoids) already
      // steered the exits, so it won't loop back into a room it just fled.
      const larder = !mark && grazer
        ? exits.find((e) => floodFeeds(z, tmpl.id, e.to_room)) ?? exits.find((e) => !floodedHere(z, e.to_room) && forageGround(z, tmpl.id, e.to_room) && grass.has(z, tmpl.id, e.to_room, now))
        : undefined;
      const smells = mark ?? larder ?? exits.find((e) =>
        (z.ground.get(e.to_room) ?? []).some((id) => world.itemTemplates.get(id)?.lure),
      );
      if (smells) exit = smells;
      creature.curious = null;
    } else if (SHADOWS.has(tmpl.id) && !creature.target) {
      // THE SHADOW KEEPS PACE (mig 191). The reed walker's whole description is
      // staying with you — "one cut over from yours, at your pace, on your
      // side". On an idle beat, an unengaged shadow that knows where a wanderer
      // is within SHADOW_REACH closes one step of that distance (odds-gated, so
      // it's a presence, not an inescapable tail) — but it stops at SHADOW_KEEP
      // rooms' clearance: it never crowds into the room with you, so it can
      // never block an exit or turn a corner into an ambush. It is the dread of
      // being followed, which is worse than being fought.
      const prey = [...z.sessions.values()].find(
        (s) => s.roomId !== creature.roomId && !z.outOfWorld(s)
          && walk(creature.roomId, s.roomId) <= SHADOW_REACH,
      );
      if (prey) {
        const d = walk(creature.roomId, prey.roomId);
        if (d > SHADOW_KEEP && chance(SHADOW_PACE_ODDS)) {
          const closer = exits.filter((e) => walk(e.to_room, prey.roomId) < d);
          if (closer.length) exit = closer[randInt(0, closer.length - 1)];
        }
      }
      creature.curious = null;
    } else {
      creature.curious = null;
      const route = patrolRoute(tmpl.id, creature.home);
      const lead = squads.ledBy(z, creature);
      const toLead = squads.towardCaptain(z, creature, exits) ?? (lead && lead.roomId !== creature.roomId ? squadCross(lead.roomId) : undefined);
      if (toLead) exit = toLead; // fallen behind its captain: back to him first
      else if (route && !fallAt && !squads.ledBy(z, creature)) {
        // A digger takes up the round where it stands (2026-11-26): all of them
        // starting from the first post walked the mine in one file.
        // THEY KEEP THEIR SPACING (2026-11-27): diggers sharing a camp took up the same
        // stretch and walked it as a file. A digger takes the place in his room furthest
        // from the rest, and waits while another stands within DIGGER_GAP posts ahead.
        const len = route.length;
        const spaced = route === DIGGERS_ROUND ? diggersOnRound(z, creature) : [];
        if (creature.patrolIdx === undefined && route === DIGGERS_ROUND) {
          const at = route.flatMap((r, i) => (r === creature.roomId ? [i] : []));
          const gapTo = (i: number) => spaced.reduce((m, p) => Math.min(m, Math.abs(((p - i) % len + len) % len), Math.abs(((i - p) % len + len) % len)), len);
          creature.patrolIdx = at.length ? at.reduce((b, i) => (gapTo(i) > gapTo(b) ? i : b), at[randInt(0, at.length - 1)]) : randInt(0, len - 1);
        }
        let idx = creature.patrolIdx ?? 0;
        if (route[idx % len] === creature.roomId) idx++;
        if (spaced.some((p) => ((p - (idx % len)) % len + len) % len < DIGGER_GAP)) {
          creature.nextWanderAt = now + randInt(DIGGER_WAIT_MIN_MS, DIGGER_WAIT_MAX_MS);
          return; // one close ahead: he lets the gap open
        }
        const targetRoom = route[idx % len];
        const toward = exits.find((e) => e.to_room === targetRoom) ?? squadCross(targetRoom);
        if (toward) { exit = toward; if (fits(toward)) creature.patrolIdx = idx + 1; } // a full post is still his next one
        // off-route: random steps until the rounds find it again
      }
    }

    // However it was chosen (a squad's step through a gate is picked after the ways
    // were counted), a full room is not walked into. Only flight ignores it.
    if (!fits(exit)) return;
    // Silk across the way: the small are caught and die in it, the big tear through (cavework.ts).
    if (cavework.silkCatches(z, creature, exit.to_room, now)) return;
    const from = creature.roomId;
    // What beat it colors how it runs — read before the flee clears the target.
    const fledFrom = mode === "flee" ? creature.target : null;
    creature.roomId = exit.to_room;
    markArrived(creature, now); // just in: nothing rushes it before it has been seen (PREY_SETTLE_MS)
    creature.eatingUntil = undefined; // it has walked off its meal (eatingNow)
    z.noteCreaturesChanged(creature, from); // only this creature changed rooms
    if (!creature.hidden) rattle(z, creature.roomId); // a bone rattle on a den door here hears it come
    clues.leaveTracks(z, creature, from, exit.dir, now); // under snow or in mud, it leaves prints going this way
    herds.leaveSign(z, creature, from, now); // and the round leaves its sign: where it fed, where it lay
    // A wounded thing on the move drips where it walks — a fled survivor bleeds
    // a line straight to wherever it holes up, and anyone (or anything) can
    // read the stones and follow. Same law as the player's trail (verbs.cmdGo).
    if ((creature.bleedTicks ?? 0) > 0) {
      // It bleeds across BOTH stones: the room it just crossed on the way out
      // (the red line the flee line describes — where the hunter is standing)
      // AND the room it holes up in. The per-room drip cap dedupes a pacer.
      z.addTrace(from, { kind: "drip", at: now, label: tmpl.name });
      z.addTrace(creature.roomId, { kind: "drip", at: now, label: tmpl.name });
    }
    // A drifter counts the room it just walked into, and asks whether this is
    // the place. This is the only thing that ever ends a walkabout.
    if (mode === "wander") driftArrives(z, creature, now);
    await arrivalHabits(z, creature, tmpl, now, silent);
    creature.nextWanderAt = now + randInt(WANDER_MIN_MS, WANDER_MAX_MS) * (SLOW_WALKERS[tmpl.id] ?? 1);
    // THE QUIET (2026-08-06): nothing in the wood moves. Not frozen — a step it
    // would have taken in a minute it now takes in six, so the wood goes still
    // without a single creature being taken off the board.
    if (events.quieted(z, creature.roomId)) {
      creature.nextWanderAt = now + (creature.nextWanderAt - now) * QUIET_WANDER_MULT;
    }
    // THE SHADOW (mountain): the living go to ground while the drake passes —
    // the mountain goes still, and the one thing still moving is the thing that
    // cast the shadow. The dead don't feel it; the summit's animal is exempt.
    if (events.shadowing(z, creature.roomId) && !HOLLOW.has(tmpl.id) && !SUMMIT_BOSSES.has(tmpl.id)) {
      creature.nextWanderAt = now + (creature.nextWanderAt - now) * SHADOW_WANDER_MULT;
    }
    // Bell-tuned: the bell's ringing holds this hollow still (mob trait lottery).
    if (creature.traits?.includes("bell-tuned") && events.phaseOf(z, "bell") === "active") {
      creature.nextWanderAt = now + MOB_HELD_RECHECK_MS; // it stands and sways while the bell rings
    }
    // Brine-slow: out of the water it drags (mob trait lottery).
    if (creature.traits?.includes("brine-slow")) {
      creature.nextWanderAt = now + (creature.nextWanderAt - now) * MOB_BRINE_SLOW_MULT;
    }
    // Tide-called: it rises with the tide, and only with the tide.
    if (creature.traits?.includes("tide-called") && events.phaseOf(z, "tide") !== "active") {
      creature.nextWanderAt = now + MOB_HELD_RECHECK_MS; // inert under the water
    }
    // Mimic: a false footstep where no one stands.
    if (creature.traits?.includes("mimic") && chance(0.05)) {
      z.roomSound(creature.roomId, "A footstep falls {dir} — and no one is there to have made it.", undefined, undefined, false, { mob: creature.templateId, act: "footstep" });
    }
    // Beyond its territory a creature travels with purpose — the walk in from
    // a dark mouth (or back from a rout) is minutes, not an afternoon.
    if (creature.home && !tmpl.is_boss && !z.withinRadius(creature.roomId, creature.home, TERRITORY_RADIUS)) {
      creature.nextWanderAt = now + randInt(8000, 25_000);
    }
    // A RUNNER'S BOLT IS A ROUT, whatever path it took to get here. It moves on
    // the wander branch (zone's runner rule), so every step used to fall into the
    // `else` below and hand the animal its breath straight back — a deer walked
    // down across half a band never spent a single room of its wind.
    if (mode === "flee" || chased) {
      // A lame thing can't help what it leaves (mob trait lottery): a trail to follow.
      if (creature.traits?.includes("lame")) z.addTrace(creature.roomId, { kind: "drip", at: now });
      if (mode === "flee") {
        creature.target = null;
        for (const s of z.sessions.values()) {
          if (s.target === creature.id) s.target = null;
        }
      }
      // The den remembers: a rout that ends among kin spreads the grudge.
      shareGrudges(z, creature, now);
      // AND THE RUNNING COSTS IT. The length of this rout was decided when it
      // started and is never announced — the chase is a bet on how much it has
      // left. Spend it and the animal is blown where it stands.
      creature.windAt ??= randInt(FLEE_WIND_MIN, FLEE_WIND_MAX);
      creature.fled = (creature.fled ?? 0) + 1;
      creature.fledAt = now;
      if (creature.fled >= creature.windAt) {
        creature.windedUntil = now + FLEE_WIND_MS;
        creature.fled = 0;
        creature.windAt = undefined;
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} pulls up short, sides going, and turns to face the way it came. It has nothing left to run on.`, undefined, false);
        z.roomSound(creature.roomId, "Something stops running, somewhere {dir}.", undefined, undefined, false, { mob: creature.templateId, act: "scurry" });
      }
    } else {
      // It walked instead of bolting, so the rout is over and it got clean
      // away — the next one starts from nothing, at a standing start. (The blown
      // clock runs on by itself; getting away does not give the breath back any
      // sooner.)
      creature.fled = 0;
      creature.windAt = undefined;
      creature.boltAt = undefined;
    }
    // A summoned hyena that walks OFF the dinner floor may laugh again someday;
    // while it stood there, it never re-called (a call must not trigger a call).
    if (creature.calledTo && from === creature.calledTo) creature.calledTo = undefined;
    // Arriving where another of the watch already stands: the drill fires.
    drill(z, creature, now);
    // A watering run keeps a brisk pace — minutes to the hole, not an afternoon.
    if (creature.wateringTo) creature.nextWanderAt = now + randInt(8000, 25_000);
    // The calls: breaking from a PLAYER, prey squeals the warren away and a
    // thief whistles the network wary — and both remember the room themselves.
    // The dead tell no one (kill it before it runs and nothing learns).
    if (fledFrom) {
      if (creature.templateId.includes("rat") && !BROODERS.has(creature.templateId)) {
        creature.avoids = [
          ...(creature.avoids ?? []).filter((a) => a.until > now && a.roomId !== from),
          { roomId: from, until: now + RAT_AVOID_MS },
        ];
        ratSqueal(z, from, now, creature);
      } else if (THIEVES.has(creature.templateId)) {
        // BOLT-HOLE has somewhere to be. The steal message promises "kill it to
        // get it back", and the running half of that promise is what makes the
        // chase a real window rather than a formality — a warned thief normally
        // keeps clear of the room for ten minutes, and this one is gone for the
        // best part of an hour. You get one pursuit, not several tries.
        const clear = WHISTLE_AVOID_MS * (creature.traits?.includes("bolt-hole") ? MOB_BOLTHOLE_MULT : 1);
        creature.avoids = [
          ...(creature.avoids ?? []).filter((a) => a.until > now && a.roomId !== from),
          { roomId: from, until: now + clear },
        ];
        thiefWhistle(z, from, now, creature);
      } else if (ALARM_CALLERS.has(creature.templateId)) {
        creature.avoids = [
          ...(creature.avoids ?? []).filter((a) => a.until > now && a.roomId !== from),
          { roomId: from, until: now + ALARM_AVOID_MS },
        ];
        alarmBark(z, from, now, creature);
      }
    }
    // A LURKER WALKS UNHEARD, NOT UNSEEN (2026-11-25: a cave cougar a torch had
    // found walked out of the room without a word, and the picture and the chips
    // went on showing it there, so a look at it found nothing). Nobody hears it go;
    // whoever's light has it in view sees it go, and every picture is redrawn.
    if (silent) {
      let watched = false;
      for (const s of z.sessions.values()) {
        if (!z.reachable(s) || z.lurkerUnseen(creature, s)) continue;
        if (s.roomId === from) { watched = true; z.send(s, `${cap(tmpl.name)} slips away ${exit.dir}.`); }
        else if (s.roomId === creature.roomId) { watched = true; z.send(s, `${cap(tmpl.name)} creeps in.`); }
      }
      if (watched || [...z.sessions.values()].some((s) => s.roomId === from || s.roomId === creature.roomId)) {
        z.refreshRoomCtx(from);
        z.refreshRoomCtx(creature.roomId);
      }
    }
    if (!silent) {
      // The hollow don't bleed — they come apart in their own way. A runner
      // isn't wounded at all: it just darts, whole and gone.
      const hurt = HURT_STYLE[tmpl.id];
      const runner = bolts(z, tmpl.id, creature.roomId);
      const fleeFam = FLEE_TELL[fledFrom ? z.fleeStyleOf(fledFrom) : "plain"] ?? FLEE_TELL.plain;
      const outLine = mode !== "flee"
        ? (SUMMIT_BOSSES.has(tmpl.id) ? `${cap(tmpl.name)} goes ${exit.dir} on foot, wings folded, and the ground takes every step of it.`
          : `${cap(tmpl.name)} ${walksAsPeople(tmpl.id) ? "goes" : tmpl.is_boss ? "moves" : "slips away"} ${exit.dir}.`)
        : fromFire ? `${cap(tmpl.name)} ${pick(FIRE_FLEE_OUT).replace("{dir}", exit.dir)}`
        : runner ? `${cap(tmpl.name)} darts ${exit.dir} and is gone.`
        : hurt ? `${cap(tmpl.name)} ${hurt.out.replace("{dir}", exit.dir)}`
        // `from`, NOT creature.roomId — the creature was already moved (its
        // roomId is reassigned the moment the exit is chosen, well above this),
        // so reading it here described the ground of the room it had just left
        // for, to the people standing in the room it left. A wolf breaking out
        // of the wood told the wood it was bleeding across the shingle.
        : `${cap(tmpl.name)} ${pick(fleeFam.out).replace("{dir}", exit.dir).replace("{ground}", groundWord(z.regionOf(from), from))}`;
      // Idle wandering stays LOCAL (off the relay) — that was the flood. A
      // creature FLEEING is a beat in a fight a watcher's following, so that one
      // still reaches the relay.
      // Only a flee FROM A PLAYER is a beat a relay-watcher could be following;
      // a rat breaking from a hyena is the ecosystem's business (rome's trim,
      // 2026-07-10 — creature-only churn stays off the wire, like idle wander).
      // Creatures never relay their own movement — idle wander AND a flee from a
      // player both stay local now. The fight itself is on the player's own key;
      // the mob's footwork is room-only detail (rome, 2026-07-15).
      void fledFrom;
      // The owl at night comes and goes without a sound (SILENT_HUNTERS).
      const hush = hushed(creature);
      // Through an animal path, the line says so - and whoever saw it has seen the way.
      const viaPath = !hush && exit.key_item === BEAST_PATH_KEY ? paths.animalTookPath(z, creature, from, exit) : null;
      // A GREAT RING OF KEYS is never quiet (keys.ts): it is in every line it walks.
      const ring = !hush && keys.carriesRing(z, creature);
      const jingle = (line: string) => ring ? line.replace(/\.$/, ", keys clinking at its belt.") : line;
      if (stagWay) wildPlaces.stagTold(z, from, creature.roomId, exit.dir);
      if (!hush && !stagWay) z.roomFeed(from, jingle(viaPath?.out ?? outLine), undefined, false);
      const inLine = mode !== "flee" ? (walksAsPeople(tmpl.id) ? "comes in." : "creeps in.")
        : runner ? "skitters in, already looking for the next way out."
        : hurt ? hurt.in_.replace(/ \{dir\}/g, "") : pick(fleeFam.in_).replace("{ground}", groundWord(z.regionOf(creature.roomId), creature.roomId));
      // A walk-in is told whole, as the look tells the animal standing there
      // (its load, its hunger or what it is about, its wounds), read by each viewer.
      // ...AND IN THE LOOK'S OWN STYLE (rome, 2026-11-11): the bold of an animal in
      // the room's look ("arrive" in the page), not a faded feed line.
      if (!hush && !stagWay) z.roomFeed(creature.roomId, viaPath || mode === "flee"
        ? jingle(viaPath?.in_ ?? `${cap(tmpl.name)} ${inLine}`)
        : (s: Session) => arrivalLine(z, creature, tmpl, s.pubkey, jingle), undefined, false, "arrive");
      if (!hush) z.roomSound(
        creature.roomId,
        mode === "flee"
          ? (runner ? "Something small scrabbles away {dir}, fast." : HOLLOW.has(tmpl.id) ? "Something clatters away {dir}, broken." : "Something crashes away {dir}, wounded.")
          : ring ? "Keys clink {dir} - a great many of them, on one ring, coming or going."
          : (wildPlaces.stepSound(z, creature) ?? MOVE_SOUNDS[tmpl.id] ?? "Something moves {dir}."),
        from, undefined, false, { mob: tmpl.id, act: ring && mode !== "flee" ? "keys" : mode === "flee" ? "flee" : "move" },
      );
      z.refreshRoomCtx(from);
      z.refreshRoomCtx(creature.roomId);
      // IT CROSSED A THRESHOLD, and nothing is said in it (rome, 2026-11-18). A
      // gate or a hideaway is never entered: the step goes past it, from the
      // room on one side to the room on the other. Whoever shelters there hears
      // it in those rooms, as any neighbour does (the roomSound above), and is
      // never told a beast came through the room they are standing in.
      if (through) z.refreshRoomCtx(through);
      // The loosed Gaunt empties every room it enters: what can run, runs —
      // and those emptying rooms ARE its telegraph, spreading a step ahead of
      // it. (The posted and the brood stand; they are nobody's prey.)
      if (creature.templateId === ESCAPE_TMPL) {
        for (const c of z.creatures.values()) {
          if (c.roomId !== creature.roomId || c.id === creature.id) continue;
          if (BROODERS.has(c.templateId) || SENTINELS.has(c.templateId)) continue;
          if (world.mobTemplates.get(c.templateId)?.is_boss) continue;
          c.asleep = false; // the Gaunt's arrival wakes anything dozing in its path
          c.sleepUntil = undefined;
          c.nextWanderAt = now;
        }
      }
      // Walking into a room full of people it hates — it marks the first and
      // (unless it's fleeing) gets the jump on them, same as when you walk in.
      // A dire-hyena dragging its kill in among them does NOT jump: it winds up
      // instead (the act loop's rouse handles it next tick), so a grudge is the
      // only thing that strikes on arrival here.
      for (const s of z.sessions.values()) {
        if (s.roomId === creature.roomId && z.reachable(s) && !creature.target
            && (remembers(z, creature, s.pubkey, now) || ratking.bold(z, creature) || events.crabMarching(z, creature))
            && !ratking.spares(z, creature, s)
            && !styles.stalking(creature) // a stalking cat waits for you to stand still (styles.ts)
            && !creature.chase?.to) { // a chaser coming through after someone says so itself (chase.ts)
          creature.target = s.pubkey;
          z.send(s, events.crabMarching(z, creature) && !remembers(z, creature, s.pubkey, now)
            ? `${cap(tmpl.name)} comes over the stones at you sideways, claws up.`
            : `${cap(tmpl.name)} remembers you — and comes for you.`);
          // It gets the jump only if there is room to reach the player at all —
          // creatureFirstStrike owns that gate now (bodies engaged AND the
          // tick's blow budget), so this no longer spends a blow slot of its
          // own before the strike decides whether it lands.
          if (mode !== "flee" && !AMBUSH_ONLY.has(creature.templateId)) await z.creatureFirstStrike(creature, tmpl, s);
          break;
        }
      }
      // Came to investigate and found a fight: it joins. Noise has a price —
      // except for the bone-sleepers. A skeleton drawn by the din still walks
      // in, but it does NOT throw itself into the fight; it arrives dormant and
      // strikes only if you MOVE while it's there (wakeListeners) or it already
      // holds a grudge (handled just above). Creepier, and truer to what it is.
      // RUNNERS are exempt (rome's fleet-rat ruling, generalised 2026-08-02 when
      // a roe deer threw itself into a boar fight). A thing whose whole nature
      // is bolting does not join a brawl between bigger things. This was written
      // as a hardcoded `tmpl.id !== "fleet-rat"` back when the fleet-rat was the
      // only runner in the game; the sibling site in joinSameRoomFight was
      // generalised earlier today and this one was missed. Every other
      // investigator — the scabby rat very much included — still pays the price.
      if (investigating && !creature.target && !LISTENERS.has(tmpl.id) && !tollmen.isTollman(tmpl.id) && !wildPlaces.ownBusiness(tmpl.id) // the bridge's men on their walk: whose fight they are in is theirs to say (tollmen.ts)
          && !bolts(z, tmpl.id, creature.roomId)) {
        for (const s of z.sessions.values()) {
          if (s.roomId === creature.roomId && z.inCombat(s)) {
            creature.target = s.pubkey;
            addGrudge(z, creature, s.pubkey);
            // IT WALKED IN WHERE YOU COULD SEE IT (rome, 2026-10-14: the pale
            // crawler joined in the log and showed up in the picture only when
            // it first struck). The text says it is here, so the picture does
            // too; a lurker keeps its hidden first strike all the same.
            creature.joinedOpenly = true;
            z.send(s, `${cap(tmpl.name)} joins the fight, drawn by the noise!`);
            z.roomFeed(creature.roomId, `${cap(tmpl.name)} joins the fight!`, s.pubkey, false); // local: mob reaction
            z.refreshRoomCtx(creature.roomId);
            break;
          }
        }
      }
    }
  }

  // Hungry creature eats the most fragrant thing on the floor.
/** The hunger at which this animal looks to eat what is underfoot: a grazer long before it is hungry. */
// A BODY WITHIN ITS GROUND DRAWS IT (rome, 2026-11-08: the dead lay a few rooms
// from hungry scavengers that only ever noticed the room next door). A scavenger
// ready to eat walks toward the nearest body with meat on it within
// TERRITORY_RADIUS rooms, of any age, one step a wander; the grave-hyena still
// passes over its own kind.
/** The way toward the dead from here: a room next door with a body in it, or, hungry, the nearest one. */
function deadScent<E extends { to_room: string }>(z: ZoneDO, creature: Creature, tmpl: MobTemplate, exits: E[]): E | undefined {
  return exits.find((e) => (z.traces.get(e.to_room) ?? []).some((t) => bodyFor(t, creature)))
    ?? (creature.hunger >= deadEatsAt(tmpl.id) ? towardBody(z, creature, tmpl, exits) : undefined);
}
export function towardBody<E extends { to_room: string }>(z: ZoneDO, c: Creature, tmpl: MobTemplate, exits: E[]): E | undefined {
  const spareKin = c.templateId === "grave-hyena";
  for (const [room, d] of z.nearby(c.roomId, TERRITORY_RADIUS)) {
    if (d < 2) continue;
    if (!(z.traces.get(room) ?? []).some((t) => edibleBody(t) && !killersShare(t, c) && !(spareKin && t.label === tmpl.name))) continue;
    const step = exits.find((e) => z.roomDist(e.to_room, room) === d - 1);
    if (step) return step;
  }
  return undefined;
}

/** When an animal eats the dead lying in its room: a scavenger eats as it goes,
 *  at GRAZE_AT, as a grazer does (rome, 2026-11-08: bodies lay uneaten until
 *  something was already starving); vermin and lurkers still wait to be hungry. */
export function deadEatsAt(templateId: string): number {
  return eatsCarrion(templateId) ? GRAZE_AT : HUNGRY_AT;
}

export function eatsAt(templateId: string): number {
  return GRAZERS.has(templateId) ? GRAZE_AT : HUNGRY_AT;
}

// `replay` is catchUp's unwatched hours: the sim keeps no weather history, so
// today's cold must not shut the grazing for the whole gap (the hunger there
// runs at the sheltered rate for the same reason).
export function creatureEatsHere(z: ZoneDO, creature: Creature, silent: boolean, at = Date.now(), replay = false): void {
    if (HOLLOW.has(creature.templateId)) return; // nothing inside to feed
    if (fightIn(z, creature.roomId)) return; // ...and no meal starts in the middle of a fight
    const world = z.world!;
    const here = z.ground.get(creature.roomId) ?? [];
    const idx = here.findIndex((id) => world.itemTemplates.get(id)?.lure);
    if (idx !== -1) {
      const item = world.itemTemplates.get(here[idx])!;
      const eaten = here[idx];
      here.splice(idx, 1);
      // The meal is the ecology and stays exactly as it was — but if this was a
      // wandered copy, the register stops claiming it lies here. Most of the
      // world's floor food roams now, so this is the third mouth (with the
      // hyena and the raven) that can carry one of these off an address that has
      // no spawn row for it.
      z.roamed.delete(`${eaten}@${creature.roomId}`);
      const tmpl = world.mobTemplates.get(creature.templateId)!;
      const fedFrom2 = creature.hunger;
      creature.hunger = Math.min(creature.hunger, Math.max(0, creature.hunger - MEAL_ITEM)); // scraps never eat into a banked meal
      ate(creature, at, "scraps", fedFrom2 - creature.hunger); // on the caller's clock (the replay's in a catch-up)
      healCreature(creature, tmpl.max_hp, Math.max(item.heal, 3));
      z.addTrace(creature.roomId, { kind: "scraps", at });
      if (!silent) {
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} tears into ${item.name}.`, undefined, false);
        z.roomSound(creature.roomId, "Wet tearing sounds drift {dir}.", undefined, undefined, false, { mob: creature.templateId, act: "feed" });
        z.refreshRoomCtx(creature.roomId);
      }
      return;
    }
    // Nothing lying to eat — but the dungeon feeds its own. A hungry rat or thief
    // in muck-country (warrens/carrion/gate thresholds) gnaws the ROOM itself:
    // no item, a nibble's heal. THIS is the food web's floor that keeps it alive
    // with no players around, and it rides catch-up (rome, 2026-07-18). Grazers
    // only — a carnivore keeps to corpses and prey. The HUNGRY_AT gate at the
    // call site is the rate limit: it grazes the beat it crosses hungry, resets,
    // and won't be back for it until the appetite returns.
    const grazer = GRAZERS.has(creature.templateId) || MUCK_EATERS.has(creature.templateId); // the rat king gnaws the muck too (MUCK_EATERS)
    // THE BONE FLOORS FED SCAVENGERS FOREVER, once (mig 232/233), and no longer
    // (rome, 2026-11-08): the vultures and bone-breakers ate the fan and never
    // left it for the real dead elsewhere. A scavenger lives on bodies now.
    // ...and on the mountain the grass is eaten down: a bare room feeds nothing (grass.ts).
    // A flooded fen or marsh shuts the grazing, and feeds the heron, the otter and the eel (floodFeeds).
    // Not in the night replay: a flood standing at the wake is not the whole night's (as the cold, above).
    const flood = !replay && floodedHere(z, creature.roomId), floodMeal = flood && FLOOD_FEEDERS.has(creature.templateId);
    const grazeHere = floodMeal || (grazer && !flood && forageGround(z, creature.templateId, creature.roomId) && grass.has(z, creature.templateId, creature.roomId, at));
    // WEATHER KEYS THE FORAGE: a hard cold freezes the ground (nothing to
    // graze), and the mud after a good rain brings up more than the ground
    // usually gives. Carrion is carrion whatever the sky does.
    if (grazeHere && (replay || !events.coldBites(z, creature.roomId))) {
      // SCRAPS HAVE TO BE FOUND (FORAGE_FIND_MS). The odds grow with the time
      // spent looking since the last try, so a 2s beat and an hour of catch-up
      // ask the same question at their own scale. The first hungry beat only
      // starts the search.
      const from = creature.forageFrom;
      creature.forageFrom = at;
      if (from === undefined || from > at || Math.random() >= 1 - Math.exp(-(at - from) / FORAGE_FIND_MS)) return;
      creature.forageFrom = undefined;
      const tmpl = world.mobTemplates.get(creature.templateId)!;
      // The edge off, and no more. This is the food web's FLOOR — a mouthful of
      // ground, or a picked-over bone yard — and zeroing on it bought the animal
      // the same hundred minutes a deer would have. It comes back to the ground
      // within the hour now, which is what a thing living on scraps does.
      // A bear on its own feeding ground eats a real meal (OWN_FORAGE_MEAL_LEFT).
      const fedFrom3 = creature.hunger;
      // Under the harvest moon the ground gives more: a bigger meal, and more good of it.
      const harvest = grazeHere && fullMoonTonight(at) === "harvest";
      creature.hunger = grazeHere && OWN_FORAGE_ROOMS.has(creature.templateId) ? Math.min(creature.hunger, OWN_FORAGE_MEAL_LEFT) : Math.min(creature.hunger, Math.max(0, creature.hunger - MEAL_GRAZE * (floodMeal ? FLOOD_MEAL_MULT : harvest ? HARVEST_MEAL_MULT : 1))); // a graze never eats into a banked meal
      ate(creature, at, grazeHere && !floodMeal ? "graze" : "scraps", fedFrom3 - creature.hunger); // an otter in the flood is not grazing
      if (grazeHere && !floodMeal) grass.crop(z, creature.templateId, creature.roomId, at); // the flood's food is not the grass
      healCreature(creature, tmpl.max_hp, (harvest ? Math.round(FORAGE_HEAL * Math.max(HARVEST_MEAL_MULT, events.mastOn(z) ? MAST_FORAGE_MULT : 1))
        : grazeHere && events.mastOn(z) ? Math.round(FORAGE_HEAL * MAST_FORAGE_MULT)
        : grazeHere && events.wrackIn(z, creature.roomId) ? Math.round(FORAGE_HEAL * WRACK_FORAGE_MULT)
        : grazeHere && events.muddy(z, creature.roomId) ? Math.round(FORAGE_HEAL * FORAGE_RAIN_MULT)
        : FORAGE_HEAL));
      if (!silent) {
        z.roomFeed(creature.roomId, THIEVES.has(creature.templateId)
          ? `${cap(tmpl.name)} crouches in a corner, gnawing at something it has scavenged.`
          : WORKS_FEEDS[creature.templateId] ?? ratMeal(creature.templateId, creature.roomId)?.replace("{M}", cap(tmpl.name)) ?? `${cap(tmpl.name)} noses through the muck, gnawing at fungus and scraps.`, undefined, false);
        // AND THE PICTURE IS TOLD, which it was not until now. The line above
        // has always said the animal is eating; only the scavenger's version of
        // this moment ever reached the sprite, so every grazer in the game fed
        // in text while standing idle on screen. Same beat, same signal.
        z.fxGrazed(creature.roomId, creature.templateId);
        z.refreshRoomCtx(creature.roomId);
      }
    }
  }

  // The food web reaching UP to the player: a predator starved past mere hunger,
  // with no easier prey in the room, treats the lone delver sharing it as meat.
  // The guardrails that make an unprovoked strike FAIR live here — a predator
  // (PREYS_ON), not a bloodless hollow, genuinely STARVING (not merely peckish),
  // and only when there's nothing weaker to run down first (predation eats that).
  // Already-hostile kinds (sentinels bar their post, drowners take the water,
  // the watchman its door) keep their own aggro and are excluded. The tick loop
  // rolls the odds and runs the telegraphed wind-up; this is just the predicate.
// The hunger at which a predator turns on a lone wanderer: the end of the rope
// for most, mere hunger for a few (HUNTS_WHEN_HUNGRY).
export function huntsAt(templateId: string): number {
  return HUNTS_WHEN_HUNGRY.has(templateId) ? HUNGRY_AT : STARVING_AT;
}

// Awake in one of its own caves, so whoever walks in is walking into it.
export function defendsCave(creature: Creature): boolean {
  return DEFENDS_CAVE.has(creature.templateId) && !creature.asleep
    && (CAVE_DWELLERS.get(creature.templateId) ?? []).includes(creature.roomId);
}

export function starvingHunts(z: ZoneDO, creature: Creature): boolean {
    if (gaze.circles(creature.templateId)) return false; // hungry or not, it circles first (gaze.ts)
    if (!STARVE_HUNTERS.has(creature.templateId) || SMALL_HUNTERS.has(creature.templateId) || HOLLOW.has(creature.templateId)) return false;
    if (SENTINELS.has(creature.templateId) || DROWNERS.has(creature.templateId) || AGGRESSIVE.has(creature.templateId)) return false;
    if ((creature.hunger ?? 0) < manHuntsAt(creature, huntsAt(creature.templateId))) return false;
    if (creature.manHunter) return true; // a man-hunter is not put off by an easier animal (manhunter.ts)
    // A hunter that DOES keep a prey map (the surface pack) runs down the easier
    // animal first — it only comes for you when there's nothing weaker in the room.
    // The deep's pale hunters have no prey map, so this never spares you: you're it.
    const prey = PREYS_ON.get(creature.templateId);
    if (prey) {
      for (const c of z.creaturesInRoom(creature.roomId)) {
        if (c.id !== creature.id && prey.has(c.templateId)) return false;
      }
    }
    return true;
  }

  // The food web reads WOUNDS too, not just its own belly: the same eligible
  // predators, independent of their own hunger — a fed hyena still knows a
  // stumbling, bleeding thing when it smells one. Every other guardrail is
  // identical to starvingHunts (same set, same hollow/sentinel/drowner/
  // aggressive exclusions, same "an easier animal in the room spares you"
  // rule) — this predicate only swaps the trigger from the CREATURE's hunger
  // to the VICTIM's own wounds (checked by the caller against WOUNDED_FRACTION,
  // the same "hurt" threshold that already softens a wounded player's own
  // blows and worsens their fumbles — one meaningful number, one more reason
  // to fear it).
export function woundedPreyHunts(z: ZoneDO, creature: Creature): boolean {
    if (gaze.circles(creature.templateId)) return false; // hungry or not, it circles first (gaze.ts)
    if (!STARVE_HUNTERS.has(creature.templateId) || SMALL_HUNTERS.has(creature.templateId) || HOLLOW.has(creature.templateId)) return false;
    if (SENTINELS.has(creature.templateId) || DROWNERS.has(creature.templateId) || AGGRESSIVE.has(creature.templateId)) return false;
    if (creature.manHunter) return true; // a man-hunter is not put off by an easier animal (manhunter.ts)
    const prey = PREYS_ON.get(creature.templateId);
    if (prey) {
      for (const c of z.creaturesInRoom(creature.roomId)) {
        if (c.id !== creature.id && prey.has(c.templateId)) return false;
      }
    }
    return true;
  }

  // The food web: a predator sharing a room with prey it outranks may turn on it
  // — when it's hungry, or when there's a kill/bait to fight over. Emergent
  // culling (predators thin the herds the brood-mothers swell) and real tactics
  // (throw offal to start a scrap and slip past). Stays LOCAL, off the relay,
  // like idle wandering — it's world-life, not a fight a watcher is following.
  // Only idle creatures reach this (the tick guards on !target); a struck predator
  // (stunned/bleeding) has other problems. Returns true if it struck, so the tick
  // skips this creature's wander.
// What this creature may take IN THIS ROOM: its ordinary prey, plus anything
// PACK_PREY lets it take once enough of its own line is standing here. The pack
// is counted by LINE (variantBase), so a dire wolf counts toward the greys —
// see PACK_PREY for why that is the whole point of it.
// NO ONE EATS ITS OWN PACK (2026-11-13). The lead dog, the masterless dog's rare
// blood, eats masterless dogs ("the mean cousin drives off the plain"), and since the
// road's dogs live in packs it is born into theirs and ate its own packmates, 8 to 15
// a day in the road sim. A hunter never takes one of its own group; a stray of its
// line outside the pack is still fair game.
export function packmates(a: Creature, b: Creature): boolean {
  return !!a.group && a.group === b.group;
}
/** What it eats, and the living people besides when it carries the man-eater's mark (rome, 2026-12-05). */
function withPeople(creature: Creature, eats: Set<string> | null | undefined): Set<string> | null {
  if (!creature.manHunter) return eats ?? null;
  return new Set([...(eats ?? []), ...LIVING_PEOPLE]);
}
function preyHere(z: ZoneDO, creature: Creature): Set<string> | null {
  // THE DRAKE ON THE GROUND HUNTS ON FOOT (rome, 2026-12-05): anything in the room it
  // would have stooped on, until it is fed.
  if (drakeAfield(creature) !== undefined) {
    const here = new Set(z.creaturesInRoom(creature.roomId).map((c) => c.templateId).filter((id) => drakeEats(z, id, !!creature.manHunter)));
    return here.size ? here : null;
  }
  const solo = withPeople(creature, PREYS_ON.get(creature.templateId));
  const pack = PACK_PREY.get(creature.templateId);
  if (!pack) return solo ?? null;
  const line = z.variantBase.get(creature.templateId) ?? creature.templateId;
  let strength = 0;
  for (const c of z.creaturesInRoom(creature.roomId)) {
    if ((z.variantBase.get(c.templateId) ?? c.templateId) === line) strength++;
  }
  // Most checks have no eligible pack prey. Copy the shared diet only
  // when adding an actual extra target, and never mutate the base set.
  let set: Set<string> | undefined;
  pack.forEach((need, prey) => {
    if (strength < need || solo?.has(prey)) return;
    (set ??= new Set(solo ?? [])).add(prey);
  });
  return set ?? (solo?.size ? solo : null);
}

// A STRAY IS ANYBODY'S (rome, 2026-10-17, after an otter turned up in the
// deep). The prey lists are each ground's own food web, so an animal standing
// off its ground - a migrant partway through its walk, or one that slipped
// through a door left open - is on no list where it stands, and nothing there
// would ever take it. Any hunter of that ground may, when it outranks it.
// Off its ground means another band than its home, or the other side of the
// deep door from it. Bosses and the hollow are no one's meal.
function huntsStrays(templateId: string): boolean {
  return hungers(templateId) && (PREYS_ON.has(templateId) || PACK_PREY.has(templateId) || STARVE_HUNTERS.has(templateId));
}
function strayFor(z: ZoneDO, hunter: Creature, c: Creature): boolean {
  if (!c.home || c.id === hunter.id || HOLLOW.has(c.templateId)) return false;
  if (z.regionOf(c.roomId) === z.regionOf(c.home) && DEEP_ROOMS.has(c.roomId) === DEEP_ROOMS.has(c.home)) return false;
  const world = z.world!;
  const vt = world.mobTemplates.get(c.templateId), ht = world.mobTemplates.get(hunter.templateId);
  return !!vt && !!ht && !vt.is_boss && vt.level < ht.level;
}

// Two of a kind in one room (RAT_RIVALS): they fight for it. Odds by strength, a
// real bite, never a kill; the loser runs and stays off this room for
// RIVAL_AVOID_MS, and both take RIVAL_REST_MS before the next. Neither one is
// busy with a player. While a player stands in the room and either of them is
// still hidden it waits - a fight is not allowed to give away the dark.
// WHO COULD EVEN TRY (2026-12-13). Each beat below is an async call that says no on
// its first line for almost every animal, and the night's catch-up asks it ~680,000
// times: each ask still made a promise and its await, ~2.5 GB of throwaway memory in
// one wake-up (the 12-13 allocation profile). These are those first lines, by kind,
// asked plainly first; a beat a creature could never take is not called at all.
export function mayWorry(creature: Creature): boolean { return !!creature.holding; }
export function mayHunt(creature: Creature): boolean {
  const t = creature.templateId;
  return !!creature.manHunter || drakeAfield(creature) !== undefined || PREYS_ON.has(t) || PACK_PREY.has(t) || huntsStrays(t);
}
export function mayRival(creature: Creature): boolean { return RAT_RIVALS.has(creature.templateId); }
export async function rivalsFight(z: ZoneDO, creature: Creature, now: number): Promise<boolean> {
  if (!RAT_RIVALS.has(creature.templateId) || creature.target || creature.stunned) return false;
  if ((creature.rivalRestUntil ?? 0) > now) return false;
  const rival = z.creaturesInRoom(creature.roomId).find((c) => c.id !== creature.id && !justArrived(c, now) && c.templateId === creature.templateId
    && !c.target && !c.stunned && (c.rivalRestUntil ?? 0) <= now);
  if (!rival) return false;
  if ((creature.hidden || rival.hidden) && playerPresent(z, creature.roomId)) return false;
  const world = z.world!;
  const tmpl = world.mobTemplates.get(creature.templateId)!;
  const roomId = creature.roomId;
  const won = chance(creature.hp / Math.max(1, creature.hp + rival.hp));
  const [winner, loser] = won ? [creature, rival] : [rival, creature];
  exhaustion.creatureAttempt(creature, now);
  exhaustion.creatureAttempt(rival, now);
  const bite = Math.max(1, exhaustion.creatureDamage(winner, randInt(tmpl.dmg_min, tmpl.dmg_max)) - tmpl.armor);
  loser.hp = Math.max(1, loser.hp - bite);
  rival.asleep = false;
  rival.sleepUntil = undefined;
  creature.rivalRestUntil = rival.rivalRestUntil = now + RIVAL_REST_MS;
  loser.avoids = [
    ...(loser.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
    { roomId, until: now + RIVAL_AVOID_MS },
  ];
  loser.huntAt = 0;
  loser.huntFor = undefined;
  const lines = RIVAL_LINES[creature.templateId] ?? RIVAL_LINES["pale-crawler"];
  z.roomFeed(roomId, lines.feed.replace("{A}", cap(tmpl.name)), undefined, false);
  z.roomSound(roomId, lines.sound, undefined, undefined, false, { mob: creature.templateId, act: "fight" });
  await creatureMoves(z, loser, now, "flee", !!loser.hidden);   // the dark moving, if it was the dark
  return true;
}

// A flying bird is harder to catch than anything on foot (rome, 2026-11-06). Every
// other animal's odds are untouched.
export function catchMult(z: ZoneDO, victim: Creature): number {
  const line = z.variantBase.get(victim.templateId) ?? victim.templateId;
  const bird = FOOD_FLIERS.has(line) ? BIRD_CATCH_MULT : 1;
  return REED_COVER.has(line) && GROUND_OF.get(victim.roomId)?.includes("reed") ? bird * REED_COVER_MULT : bird;
}

// WHEN EACH ANIMAL CAME INTO ITS ROOM. Held beside the creature, never on it: on it,
// every animal that ever walked carried the stamp into the save (2026-12-12 audit).
// Forgotten with the animal, and on a restart, which costs nothing but a 6 s grace.
const ARRIVED = new WeakMap<Creature, number>();
export function markArrived(c: Creature, now: number): void { ARRIVED.set(c, now); }
/** Just in, it is seen before anything goes for it (PREY_SETTLE_MS). */
export function justArrived(c: Creature, now: number): boolean {
  const at = ARRIVED.get(c);
  return at !== undefined && now - at < PREY_SETTLE_MS;
}

// An empty hunt is the common case during catch-up. Only a real encounter
// needs a promise, since a fleeing victim can move before the next beat.
export function predation(z: ZoneDO, creature: Creature, now: number): false | Promise<boolean> {
    // ONE MEAL AT A TIME (2026-12-27): a small kill leaves a hunter hungry, and it left
    // the rat it was eating to run down the next. It finishes, and then it may go again.
    if (eatingNow(creature, now)) return false;
    const prey = preyHere(z, creature);
    const strays = huntsStrays(creature.templateId);
    if ((!prey && !strays) || creature.stunned || creature.bleedTicks) return false;
    if ((creature.huntRestUntil ?? 0) > now) return false; // still blown from the last rush that missed
    const world = z.world!;
    // DOWN AFIELD IT HUNTS UNTIL IT IS FULL (2026-12-10): a drake is a mouthful
    // fed by a hind, so short of full it is still hunting down there.
    const hungry = creature.hunger >= HUNGRY_AT || (drakeAfield(creature) !== undefined && creature.hunger > 0);
    const traces = z.traces.get(creature.roomId);
    // A body in the room sets a fed hunter off, but not one a hunter killed and is
    // eating (2026-12-07): a coyote that ran down one rat in a room of them stood
    // over its own kill and ran down the next, and the next, never fed.
    const corpseHere = !!traces && traces.some((t) => edibleBody(t) && !t.prey);
    const floor = z.ground.get(creature.roomId);
    const baitHere = !!floor && floor.some((id) => world.itemTemplates.get(id)?.lure);
    // A FED FOX MAY KILL FOR NOTHING (SURPLUS_KILLERS) - decided below, once
    // there is something in the room to kill.
    const sport = !hungry && !corpseHere && !baitHere;
    // ON A CHASE it has already decided: the one it ran after is the one it rushes.
    const chased = chase.chasedHere(z, creature);
    if (!chased && sport && (!SURPLUS_KILLERS.has(creature.templateId) || (creature.sportAt ?? 0) > now)) return false;
    if (!chased && !chance(PREDATION_ODDS)) return false;
    // A target in the room; prefer one not already busy with a player (the easy meal).
    let victim: Creature | null = chased ?? null;
    // THE PACK KEEPS TO ITS BIG GAME (BIG_GAME_FIRST): on the way to its pick it
    // passes the rest by until it is starving, and big game in the room comes first.
    const lineOfIt = (id: string) => z.variantBase.get(id) ?? id;
    const bigFirst = !!creature.group && BIG_GAME_FIRST.has(lineOfIt(creature.templateId));
    const onQuarry = bigFirst && creature.hunger < STARVING_AT ? groups.packQuarryId(z, creature) : undefined;
    const inRoom = chased ? [] : z.creaturesInRoom(creature.roomId);
    const order = bigFirst ? [...inRoom].sort((a, b) => Number(PACK_QUARRY.has(lineOfIt(b.templateId))) - Number(PACK_QUARRY.has(lineOfIt(a.templateId)))) : inRoom;
    for (const c of order) {
      if (onQuarry && c.id !== onQuarry) continue;
      if (c.id === creature.id || packmates(creature, c) || !(prey?.has(c.templateId) || (strays && strayFor(z, creature, c)))) continue;
      // JUST IN, IT IS SEEN FIRST (2026-12-12: a rat crept in and was rushed out of
      // the room in the same second, too fast to read). A hunter on a chase is not held.
      if (justArrived(c, now)) continue;
      // THE MOSS (rome, 2026-10-21): a sloth is a green-grey lump moving too
      // slowly to catch the eye, and a hunter often looks straight past it - no
      // rush, no miss, it never knew.
      const moss = MOSS_HIDDEN[c.templateId];
      if (moss && chance(moss)) continue;
      if (!cave.catchesHere(z, creature, c)) continue; // the spider takes a bat only in its web
      // A CULLER takes the weakest in the room, not the first: the hurt, the
      // slow and the old are what it is for (CULLERS).
      if (CULLERS.has(creature.templateId)) {
        if (scarceHere(z, c.templateId, creature.roomId)) continue;
        const ratio = (x: Creature) => x.hp / (world.mobTemplates.get(x.templateId)?.max_hp ?? x.hp);
        if (!victim || ratio(c) < ratio(victim)) victim = c;
        continue;
      }
      victim = c;
      if (!c.target) break;
    }
    if (!victim) return false;
    if (sport && !chased) {
      creature.sportAt = now + SURPLUS_REARM_MS;
      if (!chance(SURPLUS_ODDS)) return false;
    }
    return resolveHunt(z, creature, victim, now, sport);
}

async function resolveHunt(z: ZoneDO, creature: Creature, victim: Creature, now: number, sport: boolean): Promise<boolean> {
    const world = z.world!;
    const tmpl = world.mobTemplates.get(creature.templateId)!;
    const vt = world.mobTemplates.get(victim.templateId)!;
    // MOST HUNTS FAIL (HUNT_SUCCESS). The rush is the whole of it: a miss and the
    // prey is gone into the next room, and the hunter has spent its wind.
    // ...and the hour decides how often (DARK_HUNT_MULT and its neighbours).
    const dark = isNight(now) || z.isDark(creature.roomId);
    const hour = dark
      ? (NOCTURNAL.has(creature.templateId) ? DARK_HUNT_MULT : SIGHT_HUNTERS.has(creature.templateId) ? SIGHT_DARK_MULT : 1)
      : (DAY_BLIND_HUNTERS.has(creature.templateId) ? DAY_BLIND_MULT : 1);
    const odds = (HUNT_SUCCESS[creature.templateId] ?? HUNT_SUCCESS_DEFAULT) * (victim.asleep ? 2 : 1) * hour * catchMult(z, victim);
    if (!chance(Math.min(0.9, odds))) {
      exhaustion.creatureAttempt(creature, now);
      victim.asleep = false;
      victim.sleepUntil = undefined;
      z.fxClash(creature.roomId, creature);
      // A blown animal has nothing to run on: it is missed, and it stands there.
      if (winded(victim, now)) {
        creature.huntRestUntil = now + CHASE_RUSH_MS;
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} goes for ${vt.name}, and misses, and ${vt.name} stands its ground, blown.`, undefined, false);
        return true;
      }
      const after = chase.onMiss(creature, victim, now); // a runner goes after it (chase.ts)
      if (!after) creature.huntRestUntil = now + randInt(HUNT_REST_MIN, HUNT_REST_MAX) * 60_000;
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} goes for ${vt.name}, and misses, and ${vt.name} is gone${after ? `, and ${tmpl.name} after it` : ""}.`, undefined, false);
      z.roomSound(creature.roomId, after ? "Something breaks cover {dir}, and something else goes after it, running." : "Something breaks cover {dir}, and something else goes after it, and stops.", undefined, undefined, false, { mob: creature.templateId, act: "scurry" });
      await creatureMoves(z, victim, now, "flee", false);
      return true;
    }
    chase.caught(creature);
    victim.asleep = false; // teeth wake anything
    victim.sleepUntil = undefined;
    // Same physics as every other blow: the prey's own armor soaks some of the
    // bite (flat, floored at 1 — the player-swing model). Before 2026-08-20 a
    // bone-knight being torn at took the raw roll whole.
    exhaustion.creatureAttempt(creature, now);
    victim.hp -= Math.max(1, exhaustion.creatureDamage(creature, randInt(tmpl.dmg_min, tmpl.dmg_max)) - vt.armor);
    z.fxClash(creature.roomId, creature, victim);
    if (spined(z, creature, tmpl, victim, vt)) return true;
    // THE HENHOUSE KILL: it does not eat it, and it does not hold on to it.
    if (sport) {
      if (victim.hp <= 0) {
        preyFalls(z, victim, vt, creature.templateId, now);
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} kills ${vt.name}, and leaves it lying, and does not eat.`, undefined, false);
        z.roomSound(creature.roomId, "A short, wet scuffle ends somewhere {dir}.", undefined, undefined, false, { mob: creature.templateId, act: "fight" });
        z.refreshRoomCtx(creature.roomId);
      } else {
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} worries ${vt.name} and lets it go, bleeding, for no reason it could give.`, undefined, false);
        await creatureMoves(z, victim, now, "flee", false);
      }
      return true;
    }
    if (victim.hp <= 0) {
      preyFalls(z, victim, vt, creature.templateId, now); // on the replay's clock, not the wall's (B51)
      const k4 = eatsOffKill(z, creature, victim.templateId, now); // by body (BODY_SIZE), off the body it killed
      // ...unless it takes it home: the cave cougar drags its kill down (cave.ts).
      const dragged = cave.dragsKill(z, creature, k4.drop);
      if (dragged) creature.prey = vt.name;
      else { ate(creature, now, undefined, k4.drop, k4.body, victim.templateId); keepTillEaten(creature, k4.trace); }
      healCreature(creature, tmpl.max_hp, Math.max(2, Math.round(vt.max_hp / 6)));
      if (boldFromKills(creature.templateId)) creature.fed = (creature.fed ?? 0) + 1;
      const drake4 = SUMMIT_BOSSES.has(tmpl.id); // its own words for a kill on foot (2026-12-10)
      z.roomFeed(creature.roomId, dragged ? `${cap(tmpl.name)} runs down ${vt.name}, takes it by the neck, and starts to drag it away.`
        : drake4 ? `${cap(tmpl.name)} comes down on ${vt.name} with its whole weight, and puts its head down and eats where it stands.`
        : `${cap(tmpl.name)} runs down ${vt.name} and tears into it.`, undefined, false);
      z.roomSound(creature.roomId, drake4 ? "Something very large comes down hard {dir}, and then there is the sound of bone going." : "A short, wet scuffle ends somewhere {dir}.", undefined, undefined, false, { mob: creature.templateId, act: drake4 ? "feed" : "fight" });
      z.fxFed(creature.roomId, creature.templateId);   // "tears into it" — so show it
      z.refreshRoomCtx(creature.roomId);
    } else {
      // IT LIVED — SO IT IS HELD. This used to bolt (a scrap, not a slaughter),
      // which is precisely why nothing bigger than a rat ever died out here.
      // The grip keeps them both in this room until it kills or it slips.
      creature.holding = victim.id;
      victim.heldBy = creature.id;
      victim.nextWanderAt = Math.max(victim.nextWanderAt, now + 60_000);
      creature.nextWanderAt = Math.max(creature.nextWanderAt, now + 60_000);
      z.roomFeed(creature.roomId,
        pick(HOLD_LINES).replace("{a}", cap(tmpl.name)).replace("{b}", vt.name), undefined, false);
      z.roomSound(creature.roomId, "Something is being killed {dir}, and taking its time about it.", undefined, undefined, false, { mob: creature.templateId, act: "fight" });
    }
    return true;
  }

/** Let go, whatever the reason — death, escape, or the pair being separated. */
/** Can this animal graze HERE? Its own grounds if it has them (OWN_FORAGE_ROOMS),
 *  else the band's forage ground and the gate thresholds, as it always was. */
export function forageGround(z: ZoneDO, templateId: string, roomId: string): boolean {
  const own = OWN_FORAGE_ROOMS.get(templateId);
  if (own) return own.has(roomId);
  if (BROWSERS.has(templateId) && CRAG_ROOMS.has(roomId)) return true; // a goat browses the crags
  return FORAGE_ROOMS.has(roomId) || ratScraps(templateId, roomId) || z.world!.entryRooms.has(roomId);
}

/** A fen or wood-marsh room with its water up (audit 12.3). Kept out of
 *  forageGround on purpose: that answer is cached per world (herds.ts), and a flood comes and goes. */
export function floodedHere(z: ZoneDO, roomId: string): boolean {
  return events.fenUp(z, roomId) || events.woodMarshUp(z, roomId);
}
/** The flood feeds this animal here, now. */
export function floodFeeds(z: ZoneDO, templateId: string, roomId: string): boolean {
  return FLOOD_FEEDERS.has(templateId) && floodedHere(z, roomId);
}

export function releaseHold(z: ZoneDO, creature: Creature): void {
  if (creature.holding) {
    const v = z.creatures.get(creature.holding);
    if (v && v.heldBy === creature.id) v.heldBy = undefined;
    creature.holding = undefined;
  }
  if (creature.heldBy) {
    const p = z.creatures.get(creature.heldBy);
    if (p && p.holding === creature.id) p.holding = undefined;
    creature.heldBy = undefined;
  }
}

  // WORRYING IT. A predator with hold of something keeps killing it where it
  // stands, and the held thing keeps trying the grip. One room, no pursuit —
  // and a wanderer can walk in on the middle of it.
export async function worryPrey(z: ZoneDO, creature: Creature, now: number): Promise<boolean> {
    if (!creature.holding) return false;
    const victim = z.creatures.get(creature.holding);
    // Lost it: dead, gone, or something dragged one of them elsewhere.
    if (!victim || victim.roomId !== creature.roomId || creature.target) {
      releaseHold(z, creature);
      return false;
    }
    const world = z.world!;
    const tmpl = world.mobTemplates.get(creature.templateId)!;
    const vt = world.mobTemplates.get(victim.templateId)!;
    // It tries the grip first — the bite it is about to take is the one it
    // escapes, or doesn't.
    if (chance(PREY_BREAK_ODDS)) {
      releaseHold(z, creature);
      z.roomFeed(creature.roomId,
        pick(BREAK_LINES).replace("{a}", tmpl.name).replace("{b}", cap(vt.name)), undefined, false);
      await creatureMoves(z, victim, now, "flee", false);
      return true;
    }
    exhaustion.creatureAttempt(creature, now);
    victim.hp -= Math.max(1, exhaustion.creatureDamage(creature, Math.round(randInt(tmpl.dmg_min, tmpl.dmg_max) * PREY_WORRY_MULT)) - vt.armor);
    z.fxClash(creature.roomId, creature, victim);
    if (spined(z, creature, tmpl, victim, vt)) return true;
    if (victim.hp > 0) return true;
    releaseHold(z, creature);
    preyFalls(z, victim, vt, creature.templateId, now); // on the replay's clock (B51)
    const k5 = eatsOffKill(z, creature, victim.templateId, now); // by body (BODY_SIZE), off the body it killed
    const dragged = cave.dragsKill(z, creature, k5.drop); // the cave cougar takes it home (cave.ts)
    if (dragged) creature.prey = vt.name;
    else { ate(creature, now, undefined, k5.drop, k5.body, victim.templateId); keepTillEaten(creature, k5.trace); }
    healCreature(creature, tmpl.max_hp, Math.max(2, Math.round(vt.max_hp / 6)));
    if (boldFromKills(creature.templateId)) creature.fed = (creature.fed ?? 0) + 1;
    const drake5 = SUMMIT_BOSSES.has(tmpl.id);
    z.roomFeed(creature.roomId, dragged ? `${cap(tmpl.name)} finishes it, takes it by the neck, and starts to drag it away.`
      : drake5 ? `${cap(tmpl.name)} finishes it, and puts its head down and eats, bones and all.`
      : `${cap(tmpl.name)} finishes it, and stands over what is left.`, undefined, false);
    z.roomSound(creature.roomId, drake5 ? "Something very large is eating {dir}, and the bones are going one at a time." : "A short, wet scuffle ends somewhere {dir}.", undefined, undefined, false, { mob: creature.templateId, act: drake5 ? "feed" : "fight" });
    z.fxFed(creature.roomId, creature.templateId);   // it is standing over a kill; show it
    z.refreshRoomCtx(creature.roomId);
    return true;
  }

  // THE SPINES BITE BACK (rome, 2026-10-21): whatever bites a hedgehog gets a
  // mouthful of them, the same flat PRICKLY hurt a player's blow takes. True
  // when the spines killed the biter - it lies where it fell, the hedgehog
  // goes free (unless the same bite killed it too), and the caller stops.
function spined(z: ZoneDO, creature: Creature, tmpl: MobTemplate, victim: Creature, vt: MobTemplate): boolean {
    const prick = PRICKLY[vt.id];
    if (!prick) return false;
    creature.hp -= prick;
    if (creature.hp > 0) return false;
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} lets go of ${vt.name} with its mouth full of spines, and goes down, and does not get up.`, undefined, false);
    preyFalls(z, creature, tmpl);
    if (victim.hp <= 0) preyFalls(z, victim, vt, creature.templateId); // the bite that took it took them both
    z.refreshRoomCtx(creature.roomId);
    return true;
  }

  // A creature killed by another creature, not a player: no kill credit, no
  // corpse-key, no revenant rise — just a body. Its spoils drop where it fell
  // (emergent loot to recover), a corpse trace feeds the scavengers, and
  // migration refills it like any other death.
  // `unmarked`: nothing touched it (it starved), and the body reads that way.
export function preyFalls(z: ZoneDO, victim: Creature, vt: MobTemplate, by?: string, at = Date.now(), unmarked = false, whole = false): void { // whole: swallowed, and no body (slough.ts)
    if (by) beasts.noteKill(z, victim, by);
    releaseHold(z, victim); // it may have had something by the throat itself
    for (const s of z.sessions.values()) {
      if (s.target === victim.id) s.target = null;
      if (s.seizedBy === victim.id) s.seizedBy = undefined;
    }
    const spoils = [...(victim.carries ?? [])];
    // A stolen journal spills INSTANCED so its pages survive this hand-off too
    // — a hyena that kills the cutpurse must not eat the book's identity.
    if (victim.stole && (victim.stoleJournal || victim.stoleInvite)) {
      z.dropInstance(victim.roomId, victim.stole, victim.stoleJournal, victim.stoleInvite);
    } else if (victim.stole) spoils.push(victim.stole);
    if (spoils.length) {
      z.ground.set(victim.roomId, [...(z.ground.get(victim.roomId) ?? []), ...spoils]);
      for (const id of spoils) z.stampFresh(victim.roomId, id); // a fresh kill site stays hot a while
    }
    if (!whole) z.addTrace(victim.roomId, { kind: HOLLOW.has(victim.templateId) ? "remains" : "blood", at, label: vt.name, prey: victim.templateId, ...(unmarked ? { sick: true } : {}), ...(victim.traits?.length ? { traits: [...victim.traits] } : {}) });
    if (!whole) z.fxDied(victim.roomId, victim.templateId);
    offTheBody(z, victim, at); // killed at a meal: what it had not eaten goes back on the body (B57)
    z.creatures.delete(victim.id);
    z.noteCreaturesChanged(); // eaten between beats: nothing may still find it in the room
    scheduleArrivals(z, Date.now());
  }

/** ONE KILL, ONE BODY (2026-12-10): a fox ate its hare whole while a bone-breaker
 *  and then a wolf ate the same hare whole again, because the killer's meal took
 *  nothing off the body. The killer's share now comes off the body it lies on: it
 *  takes what fills it (to `to`, the floor by default) or all there is, and the
 *  next mouth gets only what is left. Returns what the meal is worth to it and the
 *  body it came off, for ate(), so a meal cut short gives its meat back (digest). */
export function eatsOffKill(z: ZoneDO, creature: Creature, preyId: string, now = Date.now(), to = HUNGER_FLOOR, roomId = creature.roomId):
  { drop: number; body?: { roomId: string; prey?: string; label?: string; meat: number; key?: string; id?: string }; trace?: Trace } {
  const world = z.world!;
  const tmpl = world.mobTemplates.get(creature.templateId)!;
  const pt = world.mobTemplates.get(preyId);
  const full = pt ? bodyOf(pt.id, pt.max_hp) : 0;
  const size = bodyOf(tmpl.id, tmpl.max_hp);
  const list = z.traces.get(roomId) ?? [];
  let tr: Trace | undefined;
  for (const t of list) if (CORPSE_TRACES.has(t.kind) && t.prey === preyId && edibleBody(t) && (!tr || t.at >= tr.at)) tr = t;
  const onIt = tr ? (tr.meat ?? full) : full;
  const needed = Math.ceil(Math.max(0, creature.hunger - to) * size / STOMACH_MEAL);
  // the scavengers' share stays on it (KILL_LEFT_SHARE); with no body lying, there is none to keep
  const left = tr && full >= KILL_LEFT_MIN_BODY ? Math.ceil(full * KILL_LEFT_SHARE) : 0;
  const taken = Math.min(Math.max(0, onIt - left), needed);
  const fedFrom = creature.hunger;
  creature.hunger = Math.max(Math.min(to, creature.hunger), creature.hunger - mealOf(size, taken));
  if (!tr) return { drop: fedFrom - creature.hunger };
  tr.meat = Math.max(0, onIt - taken);
  // ...and it, and its pack, do not come back for that share as carrion (killersShare)
  const by = creature.group ?? creature.id;
  if (left && !tr.ateAsKiller?.includes(by)) (tr.ateAsKiller ??= []).push(by);
  return { drop: fedFrom - creature.hunger, trace: tr,
    body: { roomId, prey: preyId, label: tr.label, meat: taken, key: bodyKey(tr), id: tr.id } };
}
/** ...and the body picked clean stays until the last meal on it is done. */
function keepTillEaten(creature: Creature, tr: Trace | undefined): void {
  if (tr && tr.meat === 0 && creature.meal) tr.eatenTill = Math.max(tr.eatenTill ?? 0, creature.meal.to);
}
/** One mouth is put off a body: its meal stops and what it had not eaten goes back on it. */
export function offTheBody(z: ZoneDO, c: Creature, now = Date.now()): void {
  if (!c.meal && c.eatingUntil === undefined) return;
  c.eatingUntil = undefined;
  digest(z, c, now);
}

  // A scavenger that has eaten enough of the dead loses its nerve: it stops
  // fleeing and swings harder. The dungeon's own corpses arm it. And rain is
  // hunting weather: under a downpour every outdoor scavenger turns bold —
  // the hyenas love the storm (rome's living-world layer, 067).
export function scavengerBold(z: ZoneDO, creature: Creature): boolean {
    if (!eatsCarrion(creature.templateId)) return false;
    if ((creature.fed ?? 0) >= SCAVENGER_BOLD_AT) return true;
    // Hunting weather, all three kinds: the rain's noise, the fog's blindness,
    // and the dark itself — an outdoor scavenger is bolder at night same as
    // under a storm (the world-clock, isNight; deep/warrens are already dark
    // regardless of the hour, so this only ever adds anything outdoors).
    // ...and the moon takes the third one back. isDark() is the honest read of
    // "is it actually dark here" — it already knows the full moon lights the
    // grounds — so on that one night in six the dark is not there to be bold in,
    // and the boldness goes with it. Rain and fog are their own weather and are
    // untouched: a storm under a full moon is still hunting weather.
    // The mountain used to need a clause of its own here, because the band was
    // exempt from night-blindness and so never satisfied the isDark test — the
    // hour was read directly for it instead. That exemption is gone (zone.ts
    // isDark: the mountain goes dark like everywhere else outside), so the
    // ordinary outdoor test covers it and the extra clause would only say the
    // same thing twice.
    // ...and the weather is a scavenger's own: one that eats the dead besides goes
    // bold on what it ate and nothing else (2026-12-05).
    if (!trueScavenger(creature.templateId)) return false;
    return events.raining(z, creature.roomId) || events.foggy(z, creature.roomId)
      || (OUTDOOR_ROOMS.has(creature.roomId) && z.isDark(creature.roomId));
  }

// IS THIS ROOM UNDER THE MOON RIGHT NOW — the single gate every full-moon
// behaviour reads (rome, 2026-08-10). Outdoors, at night, and genuinely lit:
// isDark() is false out here only when the moon is full, so this is the full
// moon stated as a question about a ROOM rather than about the calendar. That
// matters because the gloam blots out a sky (events.gloamed feeds isDark), and
// a room the dark is standing in gets none of this no matter what the moon is.
/** WHAT FINDS A LURKER LYING IN WAIT, named, or "" when nothing does (2026-11-19).
 *  One rule for the ambush, the room text and the picture: a flame you carry, a fire
 *  in the room, the moon, or glinting steel. Daylight is not one of them: by day a
 *  follower in its crevice was printed "caught in the torchlight" with no torch
 *  anywhere, and then dropped on the wanderer it was said to have been caught by. */
export function lurkerFoundBy(z: ZoneDO, session: Session, now = Date.now()): string {
  if (carriesFire(session)) return "your torchlight";
  if (z.roomLit(session.roomId)) return "the firelight";
  if (moonlit(z, session.roomId, now)) return "the moonlight";
  if (z.wearsTrait(session, "glinting")) return "the flash of your polished steel";
  return "";
}

export function moonlit(z: ZoneDO, roomId: string, now = Date.now()): boolean {
  // ...AND IT HAS TO ASK THE CALENDAR NOW, not just the room (2026-08-19). The
  // "!isDark" trick was exact while the only lit outdoor night was a full moon.
  // The mountain broke that: it is exempt from the night dark entirely (a bare
  // hillside under open sky does not go blind), so every mountain room read as
  // moonlit EVERY night — which would have handed the hill wolves the full
  // moon's hunting and calling multipliers permanently. Ask the moon directly
  // and the room's own dark second; both must agree.
  return OUTDOOR_ROOMS.has(roomId) && isNight(now) && isFullMoon(now) && !z.isDark(roomId);
}

// The pack's share of the moon: on top of the night multiplier, never instead
// of it. Only the callers — the wolves and the dogs — get it. Everything else
// hunting outdoors keeps night's plain 1.6, because this is about a pack that
// can SEE its ground, not about predators in general.
export function moonHuntMult(z: ZoneDO, creature: Creature, now: number): number {
  return PACK_CALLERS.has(creature.templateId) && moonlit(z, creature.roomId, now) ? MOON_PACK_HUNT_MULT : 1;
}

// DOES THIS THING RUN, RIGHT NOW. RUNNERS is a permanent fact about a template
// — except in the rut, when the roe stop being deer that run and become deer
// that stand (events.rutting, 2026-08-06). One place to ask, so the flee prose,
// the fight-joining and the scrum rule all change together and cannot drift.
// EVERYBODY IN THE ROOM IS ON THEIR HEELS. False if nobody is there at all —
// an empty room does not calm anything. One person standing spoils it for all
// of them, which is what makes stalking together a thing you have to agree to.
export function allCrouched(z: ZoneDO, roomId: string): boolean {
  let any = false;
  for (const s of z.sessions.values()) {
    if (s.roomId !== roomId || !z.reachable(s)) continue;
    if (s.pose !== "crouch") return false;
    any = true;
  }
  return any;
}

// THE TELL, occasionally, when a runner holds ground it would have given up.
// Rolled rather than fired once, because the thing it is describing is a state
// and not an event: it is still deciding you are a rock, every beat you stay down.
export function crouchHolds(z: ZoneDO, creature: Creature): void {
  if (!chance(CROUCH_SETTLE_ODDS)) return;
  const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
  z.roomFeed(creature.roomId, pick(CROUCH_SETTLE).replace("{a}", cap(tmpl.name)), undefined, false);
}

// A THING THAT HOLDS ITS GROUND HOLDS IT AT ITS GROUND (rome, 2026-08-31: the
// bell was not ringing, and the last watchman was standing in the Open Grounds).
//
// AGGRESSIVE is excluded from every wander gate in the game, which is right for
// a boar in its rooting ground: it does not stroll. It is dead wrong for the one
// AGGRESSIVE creature in the roster that has a PATROLS ROUTE.
//
// THE WATCHMAN HAS WALKED A CIRCUIT SINCE MIG 076 — turret, wall-walk, broken
// battlement, leaning spire, rotted scaffold, the weeper's crown, and back down
// it — and he has never once walked a step of it, because the wander gate threw
// him out for being AGGRESSIVE before the route was ever consulted. The gate
// already carves out patrollers from the BOSS exclusion on the same line
// (`!tmpl.is_boss || PATROLS[tmpl.id]`) for exactly this reason, and this one
// case was missed. The homing code two hundred lines down says it outright: a
// patroller's route IS its territory.
//
// So the bell asked whether he was on the turret. A respawn put him in at a
// MOUTH, his route never ran, and he stood in the grounds for good — the
// fortress bell stopped the first time anybody killed him, permanently, and the
// bell door with it, since that hatch opens on the ringing and nothing else.
//
// The second clause covers the other eight GUARDIANS, which hold a post rather
// than walk a round: an eyrie holder or a salt widow put in at a mouth had the
// same trap waiting, with no route to carry it home. Displaced, it walks back —
// on the world's own legs, through the homing pull in creatureMoves, which
// already filters every step to the ones that close on home. On its ground it
// holds its ground, as before.
export function walksAnyway(creature: Creature): boolean {
  if (patrolRoute(creature.templateId, creature.home)) return true;              // its route is its ground (the road squads walk theirs by home)
  // THE CAVE LION WALKS ITS GROUND (rome, 2026-11-12), lurking or not: aggressive
  // and at home, it stood in the Dry Bones for good (lurkerDrifts).
  if (OPEN_LURKERS.has(creature.templateId)) return true;
  if (WALKING_DEAD.has(creature.templateId)) return true; // the crossing's dead walk their ground (zone-data)
  if (CAVE_WALKERS.has(creature.templateId)) return true; // the lamp-man walks the cave
  if (HUNTS_OFF_GROUND.has(creature.templateId) && (creature.hunger ?? 0) >= HUNGRY_AT) return true; // hungry, the brood goes hunting
  if (drakeAfield(creature) !== undefined) return true; // the drake down where it killed walks that ground (rome, 2026-12-05)
  return !!creature.home && creature.roomId !== creature.home;           // displaced: it goes back
}

/** A fight is going on in this room: a wanderer in it is fighting. */
export function fightIn(z: ZoneDO, roomId: string): boolean {
  if (!z.sessions) return false; // no wanderers known here, so no fight
  for (const s of z.sessions.values()) if (s.roomId === roomId && z.inCombat(s)) return true;
  return false;
}

/** Shy of a fight's noise: a runner, or prey that stands only when cornered (NOISE_SHY). */
export function shiesNoise(templateId: string): boolean {
  return RUNNERS.has(templateId) || NOISE_SHY.has(templateId);
}

export function bolts(z: ZoneDO, templateId: string, roomId: string): boolean {
  if (!RUNNERS.has(templateId)) return false;
  if (templateId === "roe-deer" && events.rutting(z, roomId)) return false;
  return true;
}

// ---- MIGRATION IS A WALK (rome, 2026-08-12: build the drift) ---------------
//
// It used to be an ADDRESS. A rare die picked a band the animal could live on,
// then a room inside it, and that room became home; the creature then walked
// there over the following hours. The walk was always real — nothing ever
// teleported — but the destination was chosen by fiat, out of a menu, before a
// single step was taken. Everything that was wrong with migration was wrong in
// that one line, and it showed up as a grey wolf standing on the east road:
//
//   * A BAND IS ONE LABEL OVER SEVERAL WORLDS. Measured on the live map,
//     "road" is four disconnected pieces (80 + 71 + 7 + 3 rooms) and "wood" is
//     five, because a hideaway on a through-line is a wall to anything that
//     walks. "There is prey on the road" can be true about the west road while
//     the die drops the animal on the east one.
//   * ONE STRAY GRAZER OPENED THE GATE FOR EVERY HUNTER. Nothing a wolf eats is
//     seeded on the road at all — but a roe deer may graze any foraging band,
//     and the moment one wandered out there, every wolf in the wood was cleared
//     to "live on the road", all 161 rooms of it.
//
// So there is no menu now, and no address. A migrating animal simply UNMOORS:
// it drops the territory pull, walks — one room a beat, away from where it set
// out, through the ordinary exits, past the ordinary walls — and SETTLES ON THE
// FIRST GROUND THAT CAN FEED IT. Where it ends up is not chosen anywhere; it is
// wherever the walking took it. The ecology enforces itself, because a room
// that cannot feed the animal is a room it does not stop in, and no table has
// to be kept in step with where the prey actually stands.
//
// It costs something honest: a drifter is loose for a while and can be met
// anywhere it can walk. That is the point — it is a real animal crossing real
// country, and you can kill it on the way. The leash is what keeps it from
// being nonsense: surface bands only (nothing drifts into the deep or the
// keep), the Crossing's own quarter rule still applies, and an animal that has
// walked DRIFT_GIVES_UP rooms without finding anything turns round and goes
// back to the ground it came from.

// How many of this line are living on a given band right now.
function countOn(z: ZoneDO, templateId: string, band: string): number {
  let n = 0;
  for (const c of z.creatures.values()) {
    if (c.templateId === templateId && z.regionOf(c.roomId) === band) n++;
  }
  return n;
}

/** May this animal STOP here — is this ground it could actually live on? */
function settlesHere(z: ZoneDO, templateId: string, roomId: string): boolean {
  const band = z.regionOf(roomId);
  if (!MIGRATE_BANDS.has(band)) return false;
  // The Crossing keeps settlers off the water and the reed (MIGRATE_QUARTERS) —
  // the same rule the address roll had, asked of one room instead of a pool.
  const allow = MIGRATE_QUARTERS[band];
  if (allow && !allow.has(MAP_QUARTERS[roomId] ?? "")) return false;
  if (z.world!.safeRooms.has(roomId) || z.world!.entryRooms.has(roomId)) return false;
  // A grazer needs ground that grows something — THIS ROOM, not this band. The
  // band test was the same shortcut the migration rewrite above spent four
  // paragraphs killing everywhere else: "there is food on the road" asked of a
  // label instead of the floor the animal is standing on. It read identically
  // for road/wood/den/crossing (init folds every room of a forage band into
  // FORAGE_ROOMS, so band membership and room membership are the same fact
  // there), and it was wrong for the outworks, where only part of the ground
  // grows anything — a blanket band would have settled a goat on the Battery.
  if (GRAZERS.has(templateId) && !THIEVES.has(templateId)) return OWN_FORAGE_ROOMS.get(templateId)?.has(roomId) ?? FORAGE_ROOMS.has(roomId);
  // A hunter needs something it hunts standing within its OWN range of here —
  // not "somewhere in the band", which is the lie the old gate told. This is
  // the same radius its territory will have the moment it settles, so the test
  // and the life it is about to live are the same measurement.
  const prey = PREYS_ON.get(templateId);
  if (prey?.size) {
    const range = z.nearby(roomId, TERRITORY_RADIUS);
    for (const c of z.creatures.values()) if (prey.has(c.templateId) && range.has(c.roomId)) return true;
    return false;
  }
  // People follow people, and any ground out here has a road on it somewhere.
  return true;
}

/** Cut the tether: this one is going walkabout. */
// The wood's ways down into the cave, found once per world from its exits.
const caveDoors = new WeakMap<object, string[]>();
function woodDoors(z: ZoneDO): string[] {
  const world = z.world!;
  let doors = caveDoors.get(world);
  if (!doors) {
    doors = [];
    for (const [roomId, list] of world.exits) {
      if (z.regionOf(roomId) === "cave") continue;
      if (list.some((e) => !e.key_item && z.regionOf(e.to_room) === "cave")) doors.push(roomId);
    }
    doors.sort();
    caveDoors.set(world, doors);
  }
  return doors;
}
/** Where a wolf or bear crossing the cave on a migration comes up: the way out
 *  into the wood furthest from where it set out, that it can still reach. The
 *  same answer every step, so it keeps one heading with nothing stored. */
export function caveCrossing(z: ZoneDO, creature: Creature): string | null {
  const from = creature.driftFrom ?? creature.home;
  if (!from) return null;
  let best: string | null = null, far = -1;
  for (const r of woodDoors(z)) {
    const d = z.roomDist(from, r);
    if (!Number.isFinite(d) || !Number.isFinite(routeDist(z, creature, creature.roomId, r))) continue; // a way out it can reach (routes.ts)
    if (d > far) { far = d; best = r; }
  }
  return best;
}

export function beginDrift(z: ZoneDO, creature: Creature, templateId: string): void {
  const here = z.regionOf(creature.home ?? creature.roomId);
  // Never strip a band bare. The wood can lose wolves; it cannot be emptied of
  // them, and no amount of dice may do what a migration file would not.
  if (countOn(z, templateId, here) <= MIGRATE_KEEP) return;
  creature.drift = 0;
  creature.driftFrom = creature.home ?? creature.roomId;
  // A migrant walks off alone: it leaves its group as it goes, so the group is
  // never kept for it, nor its new ground pulled back to the group's (B55).
  if (creature.group) { creature.group = undefined; creature.lone = true; }
}

/**
 * One room of a drift, resolved AFTER the step is taken: count it, and decide
 * whether this is the place. Settling is what ends a drift — the animal takes
 * the room it is standing in as home and its ordinary territory closes around
 * it. DRIFT_SETTLE_MIN stops it "migrating" three rooms and stopping on its own
 * doorstep, which every wolf in the wood would otherwise do instantly, since
 * the wood is full of deer.
 */
function driftArrives(z: ZoneDO, creature: Creature, now: number): void {
  if (creature.drift === undefined) return;
  creature.drift++;
  if (creature.drift >= DRIFT_SETTLE_MIN && settlesHere(z, creature.templateId, creature.roomId)) {
    creature.home = creature.roomId;
    creature.drift = undefined;
    creature.driftFrom = undefined;
    creature.huntAt = undefined; // the larder question is worth asking again from here
    return;
  }
  if (creature.drift >= DRIFT_GIVES_UP) {
    // It walked a long way and found nothing it could keep. Animals do this and
    // then they go home; the territory pull below does the walking back.
    creature.home = creature.driftFrom ?? creature.home;
    creature.drift = undefined;
    creature.driftFrom = undefined;
  }
  void now;
}


export function playerPresent(z: ZoneDO, roomId: string): boolean {
    // Somebody behind a barred den door is IN the room and out of reach of
    // everything in it (mig 172) — a creature neither smells them, waits for
    // them, nor counts them as company.
    for (const s of z.sessions.values()) if (s.roomId === roomId && z.reachable(s)) return true;
    return false;
  }

  // Does this wanderer bear an open flame in hand? The single wire-up point for
  // FEARS_FIRE, now LIVE (057): a lit torch is fire while it burns (litUntil), so
  // a fire-fearing creature bolts from anyone carrying one. A hooded LANTERN is
  // light but not fire — the shutter and the horn pane tame it (065), so the
  // fear sleeps through it: that's the torch's edge over the longer burn.
  // FIRE_ITEMS is the separate hook for a hypothetical ever-burning brand.
export function carriesFire(session: Session): boolean {
    if (session.litUntil && Date.now() < session.litUntil && session.litSource !== "lantern") return true;
    return session.items.some((c) => FIRE_ITEMS.has(c.itemId));
  }

  // A fire-fearing thing does not want to be near an open flame — but wanting
  // and doing are different, and this used to skip straight past the difference.
  // It broke on the FIRST round it could see a flame, every time, which turned a
  // torch into a no-fight button over most of the wood (rome, 2026-08-03: "the
  // woods mobs are running away too much... it should be a chance they run away
  // during the rounds"). Now the fear is rolled every round it stands there —
  // FIRE_FLEE_CHANCE, the same shape as the wounded-flee roll — so a wolf comes
  // in at you and the fire is the thing arguing with it, round after round,
  // until it wins. It usually wins. Not immediately.
  //
  // Live since torches landed (057); most of the wood since 2026-08-03 (the
  // deer, the wolves, the boars and the root-things — FEARS_FIRE, zone-data.ts).
  // Returns true only on the round it actually breaks, and says so then.
export function dreadsFire(z: ZoneDO, creature: Creature, victim: Session): boolean {
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    // FIRE-HARDENED has been burned and came back anyway. The flame is the
    // wood's standing answer — FEARS_FIRE covers 63 of its 87 bodies, and the
    // note on FIRE_FLEE_CHANCE calls a torch a no-fight button — so the one
    // animal it does not work on is worth more than any number it could change.
    // You find out which one it is at the point where the argument usually ends.
    if (creature.traits?.includes("fire-hardened")) return false;
    if (!FEARS_FIRE.has(tmpl.id)) return false;
    // The fear answers the FLAME, not the hand: a torch burning on the floor
    // holds the room the same as one held up.
    const inHand = carriesFire(victim);
    if (!inHand && !z.roomLit(creature.roomId)) return false;
    // A WIELDED BURNING BRAND is not an argument, it is the end of the
    // argument (2026-08-20): the fire is IN the hand that is swinging at it,
    // so the nerve fails outright — no roll, no rounds of holding. Everything
    // else is still the roll below.
    const weapon = z.equippedItem(victim, "weapon");
    const burningBrand = !!weapon && hasTrait(weapon.tmpl, "burning") && carriesFire(victim);
    // Nerve fails on a roll, not on sight. The rounds it holds are silent — a
    // line every four seconds for a thing that is still standing there would be
    // its own kind of noise.
    if (!burningBrand && !chance(FIRE_FLEE_CHANCE)) return false;
    // Name the fire that actually did it — a banked charcoal mound is not a
    // torch on the floor, and the line reads as a bug when it says otherwise.
    const flame = burningBrand ? "the burning brand" : inHand ? "your flame" : z.roomHasFirekeeper(creature.roomId) ? "the burner's fire" : "the burning torch";
    z.send(victim, `${cap(tmpl.name)} shrinks from ${flame} and breaks away.`);
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} shrinks from the flame.`, victim.pubkey, false);
    return true;
  }

  // A brood-mother births one of her own line (a scabby rat, a cave bat) on a slow clock, up to a cap on her
  // LIVING BROOD — a living spawn source. She only breeds while unbothered (no
  // target), so engaging her IS the way to stem the tide; leave her and the
  // nest grows. The cap counts her whole brood by nest (pups are stamped
  // home = her room), NOT just who's standing in the room — otherwise pups
  // wandering out (they're not nest-bound; only the mother is) frees the counter
  // and she breeds without limit, quietly infesting her whole territory.
export function broodBirths(z: ZoneDO, mother: Creature, now: number): void {
    if (!mother.nextBirthAt) { mother.nextBirthAt = now + BROOD_INTERVAL_MS; return; }
    if (now < mother.nextBirthAt) return;
    mother.nextBirthAt = now + BROOD_INTERVAL_MS;
    // A SICK NEST DOES NOT BREED (rome, 2026-11-09: Assart End's murrain stood
    // 97 hours). The murrain stops the herd's births, but a mother replaced
    // every pup it killed within 90 seconds, so the sick herd never fell to
    // where the murrain ends. Her clock keeps running; she breeds again when
    // the ground is well.
    const young = z.variantBase?.get(mother.templateId) ?? "rat";
    if (conditions.sickIn(z, young, z.regionOf(mother.home ?? mother.roomId))) return;
    const youngTmpl = z.world!.mobTemplates.get(young);
    if (!youngTmpl) return;
    let count = 0;
    for (const c of z.creatures.values()) {
      if (c.templateId === young && c.home === mother.roomId) count++;
    }
    if (count >= BROOD_CAP) return;
    // NOT INTO A FULL ROOM (2026-12-07): a nest room held the mother and eight of
    // her young. She waits until some have gone out.
    if (!roomFor(z, mother.roomId, young)) return;
    const pupId = uuid();
    z.creatures.set(pupId, {
      id: pupId,
      templateId: young,
      roomId: mother.roomId,
      hp: youngTmpl.max_hp,
      hunger: randInt(0, HUNGER_MAX), // the WHOLE range: capped under HUNGRY_AT, every spawn and respawn put the population back below the line together, so nothing was ever hungry when you met it
      grudges: [],
      nextWanderAt: now + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
      target: null,
      home: mother.roomId, // born to the nest; its ground is its mother's
    });
    z.noteCreaturesChanged();
    const mtmpl = z.world!.mobTemplates.get(mother.templateId)!;
    const birth = BROOD_BIRTH[mother.templateId] ?? BROOD_BIRTH["brood-rat"];
    z.roomFeed(mother.roomId, birth.feed.replace("{M}", cap(mtmpl.name)), undefined, false);
    z.roomSound(mother.roomId, birth.sound, undefined, undefined, false, { mob: mother.templateId, act: "call" });
    z.refreshRoomCtx(mother.roomId);
  }

  // The mean subtype is guarding a meal when it's standing on a corpse, or it's
  // already gorged bold. While guarding, it turns on anyone who walks in on it —
  // no grudge needed. Disturb its dinner and you are the next course.
export function hyenaGuardsMeal(z: ZoneDO, creature: Creature): boolean {
    // JEALOUS stands over a body whatever it is. Guarding a meal is normally the
    // privilege of the AGGRO_SCAVENGERS — the hyenas, the things with the nerve
    // for it — and this is a crow with that nerve. It turns walking up to your
    // own kill into a decision, because the thing already on it does not read
    // as something that would argue, and it argues.
    if (!creature.traits?.includes("jealous") && !AGGRO_SCAVENGERS.has(creature.templateId)) return false;
    if (scavengerBold(z, creature)) return true;
    const list = z.traces.get(creature.roomId);
    return !!list && list.some(edibleBody);
  }

/** What a guard of its meal is told to do, by whether there is a meal (2026-12-30): one that has eaten its fill, or
 *  has the dark or the weather for it, turns on you with nothing under it. The dire hyena laughs as it rises. */
export function guardTells(z: ZoneDO, creature: Creature): { rises: string; lifts: string; seen: string; springs: string; pose: string; cls?: string } {
  const Name = cap(z.world!.mobTemplates.get(creature.templateId)!.name), dire = creature.templateId === "dire-hyena";
  const body = !!z.traces.get(creature.roomId)?.some(edibleBody);
  const laughs = dire ? ", and laughs, low and broken" : "", wait = " — it hasn't sprung yet. (get out, or hit first)";
  const turns = `${Name} swings its head round and fixes on you, hackles up${laughs}${wait}`;
  return {
    rises: body ? `${Name} rises over its kill, hackles up and fixed on you${laughs}${wait}` : turns,
    lifts: body ? `${Name} lifts its bloodied muzzle and fixes on you, hackles rising${laughs}${wait}` : turns,
    seen: body ? `${Name} rises from its kill, hackles up${laughs}.` : `${Name} swings its head round, hackles up${laughs}.`,
    springs: body ? `${Name} springs from its kill — it's on you.` : `${Name} springs — it's on you.`,
    pose: body ? "guard-the-kill" : "alert", cls: dire ? "sfx-direlaugh" : undefined,
  };
}

  // Eat one corpse (blood/remains litter) in the room: heal, sate, and grow
  // bolder. Leaving the dead lying is what fattens a hyena into a real threat.
/** What a body-eater takes off a body in one meal (half its body), and its body. */
export function biteOf(templateId: string, maxHp: number): { bite: number; size: number } {
  const size = bodyOf(templateId, maxHp);
  return { bite: Math.ceil(size / 2), size };
}

/** WHO EATS THE DEAD, ASKED ONE WAY BY EVERY CLOCK (2026-12-05). The live beat and the
 *  slow clock each wrote their own gate, and the slow one barred the gorge (a
 *  scavenger's first SCAVENGER_BOLD_AT bodies, taken hungry or not) that the live one
 *  allowed. The hunger rule lives in scavengerFeeds; this only says who comes to it:
 *  the eaters of the dead, the vermin and the lurkers. The replay calls it with the
 *  sweep's time (`at`, 2026-12-05 audit), so its meals are stamped on the gap's clock
 *  and it eats only bodies that were lying there, still whole, at that time. */
export function feedsOnDead(z: ZoneDO, creature: Creature, silent: boolean, at?: number): void {
  const id = creature.templateId;
  if (eatsCarrion(id) || VERMIN.has(id) || LURKERS.has(id)) scavengerFeeds(z, creature, silent, at);
}

export function scavengerFeeds(z: ZoneDO, creature: Creature, silent: boolean, at?: number): void {
    if (fightIn(z, creature.roomId)) return; // no meal starts in the middle of a fight
    // ...nor while it is still eating the last one (rome, 2026-11-18: a raven took a
    // fresh bite every beat, and each one said it tore into the dead again).
    if (eatingNow(creature, at ?? Date.now())) return;
    // NOTHING EATS WITH A FULL BELLY, and this is the one place in the ecology
    // that did (rome, 2026-08-25: a grave-hyena stripped a room of bodies).
    //
    // A meal here sets hunger to ZERO, and hunger climbs at HUNGER_PER_MIN — so
    // one corpse buys an animal HUNGRY_AT/HUNGER_PER_MIN minutes, and the next
    // corpse cost it one beat. A meal was worth a hundred minutes and took two
    // seconds to repeat, so a scavenger standing on a battlefield ate all of it
    // at TICK_MS and healed SCAVENGER_HEAL off every body.
    //
    // The far world already knew better: slowEcology gates all three feeders on
    // hunger, and the live tick gated the vermin and the lurkers and not the
    // scavengers — so the one path where a player could WATCH it was the only
    // one that was wrong. The rule lives in here now rather than at the call
    // sites, for the same reason the feeding chain's exclusivity does: a law
    // four callers have to remember is a law that gets forgotten once.
    //
    // THE GORGE SURVIVES, because it is the design and not the bug: leaving the
    // dead lying is what fattens a scavenger into a real threat, so it may take
    // its first SCAVENGER_BOLD_AT bodies whenever it finds them — the third is
    // what turns it bold. `fed` only ever climbs and dies with the animal, so
    // that is three corpses in a lifetime, not three per battlefield. After
    // that it eats like everything else in the world: when it is hungry.
    const gorging = eatsCarrion(creature.templateId) && (creature.fed ?? 0) < SCAVENGER_BOLD_AT;
    if (creature.hunger < deadEatsAt(creature.templateId) && !gorging) return;
    const list = z.traces.get(creature.roomId);
    if (!list) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    // The grave-hyena will not eat its own kind — it keens over them instead
    // (see mourns). It will still strip any other corpse to the bone.
    const spareKin = creature.templateId === "grave-hyena";
    // on the replay's clock: a body laid after this time, or rotted away by it, is not there
    const lay = (tr: Trace) => at === undefined || (tr.at <= at && at - tr.at < (TRACE_LIFE_MS[tr.kind] ?? 0) && !events.snowCovers(z, creature.roomId, tr, at));
    const idx = list.findIndex((tr) => edibleBody(tr) && lay(tr) && !killersShare(tr, creature) && !(spareKin && tr.label === tmpl.name));
    if (idx === -1) return;
    const eaten = list[idx];
    // A SMALL THING DOES NOT EAT A BIG BODY WHOLE (rome, 2026-11-07: rats were
    // finishing a wolf). The dead thing has as much on it as it had hit points;
    // a feeder smaller than it takes its own size off and leaves the rest for
    // the next. One as big or bigger takes all of it, as before.
    const deadT = eaten.prey ? z.world!.mobTemplates.get(eaten.prey)
      : eaten.label ? [...z.world!.mobTemplates.values()].find((t) => t.name === eaten.label) : undefined;
    // A BIG BODY FEEDS MORE MOUTHS (rome, 2026-11-10: a cave lion should feed
    // many). A feeder takes half its own size off it, not all of it, so a lion
    // goes four ways among great vultures and six among hill wolves.
    // ...by its body, not its health (BODY_SIZE): a raven is not half a wolf.
    const { bite, size } = biteOf(creature.templateId, tmpl.max_hp);
    const onIt = eaten.meat ?? (deadT ? bodyOf(deadT.id, deadT.max_hp) : 0);
    // ONE SITTING (rome, 2026-11-18). It takes bite after bite until it is no
    // longer hungry or the body is bare, as one meal with one line, where it used
    // to take one bite a beat and say so every time.
    const whole = !deadT || size >= bodyOf(deadT.id, deadT.max_hp);
    let taken = whole ? onIt : 0;
    if (!whole) {
      let hungerAfter = creature.hunger;
      do {
        const b = Math.min(bite, onIt - taken);
        taken += b;
        hungerAfter = Math.max(HUNGER_FLOOR, hungerAfter - mealOf(size, b));
      } while (taken < onIt && hungerAfter >= deadEatsAt(creature.templateId));
    }
    // THE BODY STAYS WHILE IT IS EATEN (rome, 2026-11-07): a meal takes its
    // time now, so the last of a body is spoken for at the bite, nothing is
    // left on it for another mouth, and it lies there until the last meal on
    // it is done (digest takes it off the floor).
    eaten.meat = Math.max(0, onIt - taken);
    const fedFrom6 = creature.hunger;
    creature.hunger = Math.max(HUNGER_FLOOR, creature.hunger - mealOf(size, taken)); // what it took off the body, against its own size
    // A body it took whole, or the share of one it took, goes back if it is cut short.
    ate(creature, at, "carrion", fedFrom6 - creature.hunger, { roomId: creature.roomId, prey: eaten.prey ?? deadT?.id, label: eaten.label, meat: taken, key: bodyKey(eaten), id: eaten.id }, eaten.prey ?? eaten.id);
    // A body picked clean goes once the last meal on it is done, even if the
    // one eating it is killed or wanders off before digest can see it finish.
    if (eaten.meat === 0 && creature.meal) eaten.eatenTill = Math.max(eaten.eatenTill ?? 0, creature.meal.to);
    // WHAT THE CORPSE IS WORTH TO THIS ONE. A bone-cracker gets through to the
    // marrow and takes double; a sour-gutted thing eats and is no better for it.
    // Both make the FLOOR of a fight tactical rather than scenery: with bodies
    // down, a bone-cracker tops itself back up between exchanges and has to be
    // denied them or finished quickly. The hunger is cleared either way — it ate,
    // whatever the eating did for it.
    const meal = creature.traits?.includes("sour-gutted") ? 0
      : creature.traits?.includes("bone-cracker") ? SCAVENGER_HEAL * MOB_BONE_CRACKER_MULT
      : SCAVENGER_HEAL;
    healCreature(creature, tmpl.max_hp, meal);
    const before = creature.fed ?? 0;
    creature.fed = before + 1;
    // AND THE BODY IS GONE FROM THE PICTURE, NOT JUST FROM THE WORLD (rome,
    // 2026-09-08). The splice above is the whole of the cleanup as far as the
    // simulation is concerned — the trace is out of the room and every rule that
    // reads it agrees the corpse is eaten. But the picture learns what is on the
    // floor from the ctx frame, and the tick does not send one: it sends the beat
    // below, which carries the meal and nothing else. So a scavenger would tear
    // into a body, the world would forget it, and it would go on lying there in
    // the picture until the player happened to type something.
    //
    // Outside the silent path deliberately: `silent` is the far world catching
    // up on hours of ecology nobody watched, and there is nobody standing in
    // that room to repaint for.
    if (!silent) {
      // ...and it is SEEN doing it. The line below has always said so; the
      // picture never did, because nothing on the wire carried the meal.
      z.fxFed(creature.roomId, creature.templateId);
      // The dire-hyena feeding on a fallen hyena — its own included — is a colder
      // thing than gnawing a rat. Name it when it happens.
      // ...its own: the hyenas and their rare bloods, by line (2026-12-05). This read
      // every scavenger's name, so a spider or a hog became the dire hyena's kin.
      const ownDead = creature.templateId === "dire-hyena" && !!deadT && HYENA_LINE.has(z.variantBase?.get(deadT.id) ?? deadT.id);
      // A drowned thing doesn't tear at a body — it takes it under, and the
      // water does the rest. Its own line, and its own quieter sound.
      const drowner = DROWNERS.has(creature.templateId);
      z.roomFeed(creature.roomId, ownDead
        ? pick([
            `${cap(tmpl.name)} drags the fallen ${eaten.label!.replace(/^(a|an|the)\s+/i, "")} close and feeds. The pack is nothing to it.`,
            `${cap(tmpl.name)} sets to its own dead without a pause — it does not care what it was.`,
          ])
        : drowner
        ? pick([
            `${cap(tmpl.name)} gathers the dead in and sinks with it. The water closes over them both.`,
            `${cap(tmpl.name)} draws the body down under the black water and does not come up for a while.`,
          ])
        : `${cap(tmpl.name)} tears into the dead, feeding.`, undefined, false);
      z.roomSound(creature.roomId, drowner ? "Water turns over heavily, {dir}, and settles." : "Wet, cracking sounds drift {dir}.", undefined, undefined, false, { mob: creature.templateId, act: "feed" });
      if (before < SCAVENGER_BOLD_AT && creature.fed >= SCAVENGER_BOLD_AT) {
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} lifts its head, gorged and unafraid.`, undefined, false);
      }
      const now = Date.now();
      // The dinner-bell: a feeding grave-hyena sometimes laughs ONE adjacent
      // packmate in. The dire is a loner and calls no one; a hyena that was
      // itself called here never re-calls (a call must not trigger a call).
      // You hear it through the wall — a warning, and a bait you can set.
      if (creature.templateId === "grave-hyena" && creature.calledTo !== creature.roomId && chance(DINNER_LAUGH_ODDS)) {
        const packmate = [...z.creatures.values()].find(
          (c) => c.id !== creature.id && c.templateId === "grave-hyena"
            && !c.target && !c.asleep && !c.calledTo
            && (z.world!.exits.get(c.roomId) ?? []).some((e) => !e.key_item && e.to_room === creature.roomId),
        );
        if (packmate) {
          z.roomFeed(creature.roomId, `${cap(tmpl.name)} throws back its head over the meal and laughs — short, carrying, summoning.`, undefined, false);
          z.fxPose(creature.roomId, creature.templateId, "laugh"); // drawn on the redrawn sheet (rome, 2026-10-29)
          z.roomSound(creature.roomId, "A hyena's laugh rolls {dir} — short, and answered by footfalls.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
          packmate.calledTo = creature.roomId;
          packmate.curious = creature.roomId;
          packmate.nextWanderAt = Math.min(packmate.nextWanderAt, now + randInt(3000, 8000));
        }
      }
      // A full belly pulls it down onto the bones — but never with a stranger
      // standing over it. You only ever FIND a hyena sleeping on its kill.
      if (!playerPresent(z, creature.roomId) && chance(GORGE_NAP_ODDS)) fallAsleep(z, creature, now, true);
      z.refreshRoomCtx(creature.roomId);
    }
  }

  // The grave-hyena's grief: it finds one of its own kind dead, throws its head
  // back, and LAUGHS — a high, broken keening with no mirth in it — and holds
  // over the body a while before it drifts off. It never eats its own (that skip
  // lives in scavengerFeeds); the dire-hyena, which does, gets no such moment.
  // Pure flavor — no grudge, no mechanic — just the sound of a thing that mourns
  // like it's mocking. Each body is keened once.
export function mourns(z: ZoneDO, creature: Creature, now: number): void {
    if (creature.templateId !== "grave-hyena" || creature.target) return;
    const list = z.traces.get(creature.roomId);
    if (!list) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    const kin = list.find(
      (tr) => CORPSE_TRACES.has(tr.kind) && tr.label === tmpl.name && now - tr.at < MOURN_FRESH_MS && !creature.mourned?.includes(tr.at),
    );
    if (!kin) return;
    // EVERY BODY IT HAS STOOD OVER (2026-12-06): it kept only the last, so two dead
    // kin in one room pulled it from one to the other, a vigil a beat, for good.
    creature.mourned = [...(creature.mourned ?? []).filter((t) => now - t < MOURN_FRESH_MS), kin.at];
    creature.nextWanderAt = Math.max(creature.nextWanderAt, now + MOURN_VIGIL_MS); // holds its vigil
    const dead = tmpl.name.replace(/^(a|an|the)\s+/i, "");
    // ONE KEENING A BODY (2026-12-03): the record was on each hyena, so two kin each
    // gave the whole grief over one body. The body keeps it now; the next only stands by.
    if (kin.keened) {
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} comes to the dead ${dead} and stands over it a while, head low, and makes no sound.`, undefined, false);
      return;
    }
    kin.keened = true;
    z.fxPose(creature.roomId, creature.templateId, "laugh");
    z.roomFeed(creature.roomId, pick([
      `${cap(tmpl.name)} noses at the dead ${dead}, throws its head back, and laughs — a high, broken sound with no mirth anywhere in it.`,
      `${cap(tmpl.name)} circles the fallen ${dead} and keens, that awful laugh climbing and cracking apart.`,
      `${cap(tmpl.name)} stands over its own dead and laughs, low and wet, like something coming loose.`,
    ]), undefined, false);
    z.roomSound(creature.roomId, "A high, broken laughing carries {dir}, and stops all at once.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
    z.refreshRoomCtx(creature.roomId);
  }

  // The dead remember their own. A hollow thing, idle in a room where a wanderer
  // truly fell, works its jaw and breathes the name off the bloodstain. A player
  // death stamps a blood trace labelled with the fallen's name (zone's death
  // handler); a creature death labels with its TEMPLATE name — so a blood label
  // that matches no creature is a person who died here. If nobody has, the dead
  // reach for a name of their own, too worn to catch. And on the rare, terrible
  // occasion the name it breathes is the listener's OWN — you died in this room
  // once — it says it to your face. Pure flavor: no grudge, no mechanic. It only
  // speaks when something living is there to hear, and only in the quiet (no
  // target) — a wight mid-lunge does not reminisce. One name, then a long hush.
export function deadRemembers(z: ZoneDO, creature: Creature, now: number): void {
    if (!HOLLOW.has(creature.templateId) || notBone.blank(creature.templateId) || creature.target) return;
    if (creature.murmuredAt && now - creature.murmuredAt < MURMUR_COOLDOWN_MS) return;
    const ears = [...z.sessions.values()].filter(
      (s) => s.roomId === creature.roomId && z.reachable(s) && s.hp > 0,
    );
    if (ears.length === 0 || !chance(isBloodMoon() ? MURMUR_BLOOD_ODDS : MURMUR_ODDS)) return;
    const world = z.world!;
    const tmpl = world.mobTemplates.get(creature.templateId)!;
    const beast = tmpl.name.replace(/^(a|an|the)\s+/i, "");
    // A blood trace whose label names no creature is a fallen wanderer.
    const creatureNames = new Set([...world.mobTemplates.values()].map((t) => t.name));
    const fallen = (z.traces.get(creature.roomId) ?? []).filter(
      (tr) => tr.kind === "blood" && !!tr.label && !creatureNames.has(tr.label),
    );
    creature.murmuredAt = now;
    if (fallen.length > 0) {
      const name = pick(fallen).label!;
      const you = ears.find((s) => s.name === name);
      if (you) {
        // The gut-punch: it breathes the name of your own last death, to your face.
        z.send(you, pick([
          `${cap(tmpl.name)} turns its blind skull toward you, works its jaw, and breathes a name into the dark — YOUR name. Something died in this room once, wearing it.`,
          `The ${beast} shapes a word, dry and soft, the way the dead name the dead — and the name it says is yours. You died here once.`,
        ]), "seize");
        for (const s of ears) if (s !== you) z.send(s, `${cap(tmpl.name)} breathes a name into the dark — ${name} — and ${you.name} goes very still.`);
      } else {
        z.roomFeed(creature.roomId, pick([
          `${cap(tmpl.name)} works its jaw and breathes a name into the dark — ${name} — soft, the way you'd call for someone who isn't coming.`,
          `The ${beast} shapes a word, dry as old paper: ${name}. Someone fell in this room wearing it.`,
        ]), undefined, false);
      }
    } else {
      // No one has died here of late — it reaches for a name of its own.
      z.roomFeed(creature.roomId, pick([
        `${cap(tmpl.name)} works its jaw around a name too worn to catch — its own, once, perhaps.`,
        `The ${beast} breathes a name into the dark. No one by it is here to answer, and it does not seem to expect one.`,
      ]), undefined, false);
    }
    z.roomSound(creature.roomId, "A dry voice shapes a word {dir}, and lets it go.", undefined, undefined, false, { mob: creature.templateId, act: "murmur" });
  }

  // ---- the small lives (rome, 2026-07-13): sleep, thirst, and fear ----

  // Warm blood dozes. Rats curl up anywhere quiet; the cutpurse catnaps only
  // in his own crack; hyenas drop off on a full belly (scavengerFeeds rolls
  // that one). Nothing falls asleep with a stranger standing over it — you
  // only ever WALK IN on a sleeper. Waking is wakeListeners' law; a blow
  // wakes instantly (the striker's hit rides the existing unaware/ambush
  // multiplier — one heavy blow, never a coup de grace). The dead never
  // sleep: watch what still moves in the quiet hours and you know what it is.
// ticks: how many live beats (TICK_MS) this roll stands for - one in sight of
// someone, a whole slow-clock beat's worth out of it (quiet.ts), so the odds of
// lying up over the same minutes come out the same. sheltered: the night replay,
// which bills no huddle off today's cold.
export function naps(z: ZoneDO, creature: Creature, now: number, ticks = 1, sheltered = false): void {
    // SLEEPLESS never lies up. Walking in on a sleeper is the one free heavy
    // blow this world hands out — it is why the summit's animal was allowed to
    // sleep at all — and this is the one that is never there for it. Nothing
    // says so in advance: you simply keep finding it awake.
    if (creature.traits?.includes("sleepless")) return;
    if (!NAPPERS.has(creature.templateId) || creature.asleep || creature.target || creature.cuddling) return;
    if (ratking.bold(z, creature)) return; // the king's rats keep awake while it walks
    // The cutpurse only ever dozes in his own crack, and so does the cutthroat
    // he sometimes turns out to be — read through the variant so the rare blood
    // inherits the habit instead of catnapping in the open like nothing else
    // in the game does.
    if ((z.variantBase.get(creature.templateId) ?? creature.templateId) === "cutpurse"
        && creature.roomId !== creature.home) return;
    if (playerPresent(z, creature.roomId)) return;
    // Outdoors, the hour decides: the wood's game grazes by day and lies up
    // after dark, which is what the wolves' night surge is FOR. Indoors keeps
    // the old flat rate — the deep and the warrens do not have an hour.
    //
    // And the moon is a third hour. On a lit night it is light enough to feed,
    // so the game stays up and out in the open instead of bedding down — which
    // is the other half of the wolves' full moon: they hunt harder AND there is
    // something out there to hunt.
    // ...and a NOCTURNAL animal reads the same two rates the other way round: the
    // day column after dark, the night column in the daylight. One xor, no third
    // number to drift out of step with the other two.
    // The moon is untouched by this. A lit night keeps the game up and out, and
    // it keeps the night shift out too — a hunting otter has no reason to go to
    // bed because the moon came up.
    const nocturnal = NOCTURNAL.has(creature.templateId);
    const odds = OUTDOOR_ROOMS.has(creature.roomId)
      ? (moonlit(z, creature.roomId, now) ? NAP_ODDS_MOON_OUT
        : isNight(now) !== nocturnal ? NAP_ODDS_NIGHT_OUT : NAP_ODDS_DAY_OUT)
      : NAP_ODDS;
    // THE HUDDLE: in the cold, beside its own kind, it beds down sooner.
    const huddle = !sheltered && events.coldBites(z, creature.roomId) && kinIn(z, creature, creature.roomId, false);
    const each = huddle ? Math.min(1, odds * HUDDLE_NAP_MULT) : odds;
    if (!chance(ticks <= 1 ? each : 1 - Math.pow(1 - each, ticks))) return;
    fallAsleep(z, creature, now);
  }

// Still hurt, or struck within DRAKE_ROUSED_MS: a drake in that state stays up.
export function drakeRoused(z: ZoneDO, creature: Creature, now: number): boolean {
    const max = z.world!.mobTemplates.get(creature.templateId)?.max_hp ?? 0;
    return creature.hp < max || creature.grudges.some((g) => now - g.at < DRAKE_ROUSED_MS);
  }

export function fallAsleep(z: ZoneDO, creature: Creature, now: number, gorged = false): void {
    if (SUMMIT_BOSSES.has(creature.templateId) && drakeRoused(z, creature, now)) return; // the fight is not over (DRAKE_ROUSED_MS)
    // NOTHING SLEEPS WITH ITS TEETH IN SOMETHING (rome, 2026-11-09: a hill wolf
    // lay asleep in the picture while the words had it killing a hind, and the
    // hind stood held under it going nowhere). A kill in progress is finished
    // or lost before the killer lies down.
    if (creature.holding) return;
    creature.asleep = true;
    // Default false, so every route that is NOT the gorge clears a stale flag
    // on its way in — the bones line can never outlive the meal.
    creature.gorged = gorged || undefined;
    creature.sleepUntil = now + randInt(NAP_MIN_MS, NAP_MAX_MS);
    creature.nextWanderAt = Math.max(creature.nextWanderAt, creature.sleepUntil);
  }

  // Only the hyenas drink — a destination habit, never a meter. On its clock
  // a hyena pads to the nearest water INSIDE its tether (a den with no water
  // in reach simply doesn't have the habit — the territory-leak law), drinks,
  // and heads home. One drinker at a hole at a time, and rain IS water.
  // Players who learn the rhythm own the ambush; so do the hyenas.
// span: how long the beat asking is (0 in sight of someone, a slow-clock or
// replay beat's length out of it, quiet.ts), so a beat longer than the minute's
// grace below still finds the animal on time. sheltered: the night replay, whose
// hours are not under today's rain.
export function waters(z: ZoneDO, creature: Creature, now: number, span = 0, sheltered = false): void {
    if (!DRINKERS.has(creature.templateId) || creature.target || creature.asleep) return;
    if (creature.wateringTo) {
      if (creature.roomId === creature.wateringTo) {
        const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
        creature.wateringTo = undefined;
        // THE BAD WATER (clues.ts): it comes all this way, smells what is in it,
        // and will not drink. It tries another water before long.
        if (clues.refusesWater(z, creature, creature.roomId)) {
          creature.thirstAt = now + randInt(10, 30) * 60_000;
          z.roomFeed(creature.roomId, BEAKS.has(creature.templateId)
            ? `${cap(tmpl.name)} comes down to the water's edge, tips its head at it, and lifts away without drinking.`
            : `${cap(tmpl.name)} comes to the water and lowers its head - then stops, and backs away from it without drinking.`, undefined, false);
          return;
        }
        creature.refusedWater = undefined;
        creature.thirstAt = now + randInt(THIRST_MIN_MS, THIRST_MAX_MS);
        // A boar at water is not drinking politely, it is getting in.
        const wallows = TURNING_BOARS.has(creature.templateId);
        z.roomFeed(creature.roomId, wallows
          ? `${cap(tmpl.name)} walks straight into the shallows and lies down in it, and the water goes brown around it.`
          : BEAKS.has(creature.templateId)
            ? `${cap(tmpl.name)} dips its beak to the water, then tips its head back to swallow.`
            : `${cap(tmpl.name)} lowers its muzzle to the water and drinks, long and unhurried.`, undefined, false);
      }
      return;
    }
    if (creature.thirstAt === undefined) {
      // First light: stagger the habit so the pack never queues at the hole.
      creature.thirstAt = now + randInt(0, THIRST_MAX_MS);
      return;
    }
    if (creature.thirstAt > now) return;
    if (now - creature.thirstAt > THIRST_LATE_MS + span) {
      creature.thirstAt = now + randInt(0, THIRST_MAX_MS); // overdue from an empty stretch: spread out, not all at once
      return;
    }
    if (!sheltered && events.raining(z, creature.roomId)) {
      creature.thirstAt = now + randInt(THIRST_MIN_MS, THIRST_MAX_MS);
      return;
    }
    const home = creature.home ?? creature.roomId;
    // ONE walk out from the den, then ask the holes — not one walk per hole.
    // withinRadius builds a fresh BFS every call and WATER_ROOMS has 34 entries,
    // so the old shape did 34 searches per thirst roll. At radius 3 that was
    // 34 tiny ones; at 10 each covers a few hundred rooms, and this runs on the
    // single thread the whole zone shares.
    const near = z.nearby(home, THIRST_RADIUS);
    const dest = wildPlaces.drinksAt(creature.templateId, home, near, WATER_ROOMS, (r) => near.has(r) && z.world!.rooms.has(r) && r !== creature.refusedWater);
    if (!dest) {
      creature.thirstAt = now + randInt(THIRST_MIN_MS, THIRST_MAX_MS);
      return;
    }
    // One at the hole: if a packmate is drinking or already padding over, wait.
    const busy = [...z.creatures.values()].some(
      (c) => c.id !== creature.id && trueScavenger(c.templateId)
        && (c.wateringTo === dest || (c.roomId === dest && !c.target)),
    );
    if (busy) {
      creature.thirstAt = now + 15 * 60_000;
      return;
    }
    creature.wateringTo = dest;
    creature.nextWanderAt = Math.min(creature.nextWanderAt, now + randInt(3000, 10_000));
  }

  // Prey calls AWAY: a rat that breaks from a fight squeals, and rat-kind in
  // the rooms around fear-marks the place and moves off. The warren flows
  // away from a hunter like a real warren. The alarm wakes sleepers — but a
  // call never triggers another call, so the scatter is silent.
export function ratSqueal(z: ZoneDO, roomId: string, now: number, squealer: Creature): void {
    z.roomSound(roomId, "A shrill squeal cuts off {dir}, and small feet scatter.", undefined, undefined, false, { mob: squealer.templateId, act: "call" });
    for (const c of z.creatures.values()) {
      if (c.id === squealer.id || !c.templateId.includes("rat") || BROODERS.has(c.templateId) || c.target) continue;
      const near = c.roomId === roomId
        || (z.world!.exits.get(c.roomId) ?? []).some((e) => e.to_room === roomId);
      if (!near) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
      c.avoids = [
        ...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
        { roomId, until: now + RAT_AVOID_MS },
      ];
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 8000));
    }
  }

  // THE ALARM BARK. A roe deer that breaks from a PERSON barks once, and the
  // sound does two opposed things: the game hears a warning, and the hunters
  // hear an address. It is the only call in the game with two audiences, and
  // the second one is not on your side.
/** The boar's and the capercaillie's wind-up (WINDS_UP): it comes at whoever is still
 *  in its room once WINDUP_MS is up, lets it go if the room empties, and drops it
 *  for an ordinary fight if it is struck first. Run each combat round. */
export function windsUp(z: ZoneDO, creature: Creature, tmpl: { name: string }, now: number): void {
  const wind = WINDS_UP[creature.templateId];
  if (!wind || creature.rouseAt === undefined) return;
  if (creature.target) { creature.rouseAt = undefined; return; } // struck first: an ordinary fight
  const prey = [...z.sessions.values()].find((s) => s.roomId === creature.roomId && z.reachable(s));
  if (!prey) { creature.rouseAt = undefined; return; } // gone: it lets them go
  if (now < creature.rouseAt) return;
  creature.rouseAt = undefined;
  creature.target = prey.pubkey;
  if (!prey.target) prey.target = creature.id;
  z.send(prey, wind.go.replace("{A}", cap(tmpl.name)));
  z.roomFeed(creature.roomId, `${cap(tmpl.name)} goes for ${prey.name}.`, prey.pubkey, false);
}

export function alarmBark(z: ZoneDO, roomId: string, now: number, caller: Creature): void {
    const tmpl = z.world!.mobTemplates.get(caller.templateId)!;
    const own = ALARM_CALL_WORDS[caller.templateId];
    z.roomFeed(roomId, own ? `${cap(tmpl.name)} ${own.line}` : `${cap(tmpl.name)} barks once — a flat, carrying cough of a sound, nothing like an animal in pain.`, undefined, false);
    z.roomSound(roomId, own ? own.sound : "A deer barks {dir}, once, and does not repeat it.", undefined, undefined, false, { mob: caller.templateId, act: "call" });
    if (own?.pose) z.fxPose(roomId, caller.templateId, own.pose);
    const exitsOf = (id: string) => (z.world!.exits.get(id) ?? []);
    for (const c of z.creatures.values()) {
      if (c.id === caller.id || c.target) continue;
      const adjacent = exitsOf(c.roomId).some((e) => !e.key_item && e.to_room === roomId);
      if (c.roomId !== roomId && !adjacent) continue;
      // THE GAME TAKES THE WARNING and keeps off that ground for a while —
      // which is what makes the bark worth having if you are a deer.
      if (ALARM_HEEDS.has(c.templateId)) {
        c.asleep = false;               // bedded game gets up: the whole value of the call
        c.sleepUntil = undefined;
        c.avoids = [
          ...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
          { roomId, until: now + ALARM_AVOID_MS },
        ];
        c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 8000));
        continue;
      }
      // THE HUNTERS TAKE AN ADDRESS. Adjacent only, odds-gated, and never a
      // creature that was itself summoned — a call must not trigger a call.
      if (STARVE_HUNTERS.has(c.templateId) && adjacent && !c.calledTo && !c.asleep && chance(ALARM_DRAW_ODDS)) {
        c.calledTo = roomId;
        c.curious = roomId;
        c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(3000, 9000));
      }
    }
  }

  // THE DEER SEE YOU COMING. The bark has always been a thing you CAUSE: put a
  // deer to flight and it barks on the way out, which means the wood only ever
  // learns about you after you have already touched it. On a lit night that is
  // backwards — a roe deer's whole living is seeing first, and on open moonlit
  // ground it can see a room further than you can move quietly.
  //
  // So it calls before you get there. Both rooms have to be under the moon
  // (it is looking ACROSS open ground, not around a corner into a dark one),
  // and the bark itself is the one the game already has — the same two
  // audiences, the warning and the address, one of which is not on your side.
  // Its own avoids double as the cooldown: a caller that has barked here is
  // leaving here, and will not bark this ground again until it comes back.
export function alarmWatch(z: ZoneDO, creature: Creature, now: number): void {
    if (!ALARM_CALLERS.has(creature.templateId) || creature.target || creature.asleep) return;
    if (!moonlit(z, creature.roomId, now)) return;
    if ((creature.avoids ?? []).some((a) => a.until > now && a.roomId === creature.roomId)) return;
    // Someone in the room is the flee rule's business (RUNNERS never settle with
    // a person standing there); this is the room BEYOND, which nothing else has
    // ever reacted to.
    if (playerPresent(z, creature.roomId)) return;
    const seen = (z.world!.exits.get(creature.roomId) ?? [])
      .some((e) => !e.key_item && moonlit(z, e.to_room, now) && playerPresent(z, e.to_room));
    if (!seen || !chance(ALARM_MOON_ODDS)) return;
    creature.avoids = [
      ...(creature.avoids ?? []).filter((a) => a.until > now && a.roomId !== creature.roomId),
      { roomId: creature.roomId, until: now + ALARM_AVOID_MS },
    ];
    alarmBark(z, creature.roomId, now, creature);
  }

  // HE WANTS IT. A hoarder sharing a room with somebody carrying something rare
  // fixes on it and follows for a while. He never takes it — he is not a thief
  // and he is not hostile — he just comes along, which in a full-loot game is
  // its own kind of pressure. Reuses `curious` (the drift-toward machinery) so
  // he trails rather than teleports, and `calledTo` so nothing else calls him.
export function hoarderCovets(z: ZoneDO, creature: Creature, now: number): void {
    if (!HOARDERS.has(creature.templateId) || creature.target || creature.asleep) return;
    // Already following someone: keep on while the clock runs and they're near.
    if (creature.covetUntil && now < creature.covetUntil) {
      const mark = [...z.sessions.values()].find((s) => s.pubkey === creature.covets);
      if (mark && !z.outOfWorld(mark) && mark.roomId !== creature.roomId) {
        creature.curious = mark.roomId;
        creature.nextWanderAt = Math.min(creature.nextWanderAt, now + randInt(3000, 9000));
      }
      return;
    }
    creature.covetUntil = undefined;
    creature.covets = undefined;
    const here = [...z.sessions.values()].find(
      (s) => s.roomId === creature.roomId && z.reachable(s) && s.hp > 0
        && s.items.some((c) => (RARITY_RANK[z.world!.itemTemplates.get(c.itemId)?.rarity ?? "common"] ?? 0) >= HOARD_COVET_RARITY),
    );
    if (!here) return;
    if (!chance(HOARD_COVET_ODDS)) return;
    creature.covets = here.pubkey;
    creature.covetUntil = now + HOARD_COVET_MS;
    z.send(here, pick(HOARD_COVET_LINES), "amb");
  }

  // THE CANTOR'S SONG. Rolled on an idle cantor; holds every hollow thing in the
  // room and the rooms next door. Nothing else in the deep can stop a bone-knight
  // mid-stride, including you.
export function cantorSings(z: ZoneDO, creature: Creature, now: number): void {
    if (creature.templateId !== "marrow-cantor" || creature.asleep) return;
    if (creature.singUntil && now < creature.singUntil) return;   // mid-verse
    if (creature.singUntil && now >= creature.singUntil) {        // just finished
      creature.singUntil = undefined;
      z.roomFeed(creature.roomId, pick(CANTOR_END_LINES), undefined, false, "evt");
      return;
    }
    if (!chance(CANTOR_SING_ODDS)) return;
    creature.singUntil = now + CANTOR_SONG_MS;
    z.roomFeed(creature.roomId, pick(CANTOR_SONG_LINES), undefined, false, "evt");
    z.roomSound(creature.roomId, "One held note comes {dir}, and does not waver.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
    let held = 0;
    for (const c of z.creatures.values()) {
      if (c.id === creature.id || !HOLLOW.has(c.templateId)) continue;
      const near = c.roomId === creature.roomId
        || (z.world!.exits.get(c.roomId) ?? []).some((e) => e.to_room === creature.roomId);
      if (!near) continue;
      c.heldUntil = creature.singUntil;
      c.nextWanderAt = Math.max(c.nextWanderAt, creature.singUntil);
      held++;
    }
    if (held) z.roomFeed(creature.roomId, pick(CANTOR_HELD_LINES), undefined, false, "evt");
  }

/** Is this thing frozen to the cantor's note right now? */
// SONG-DEAF hears the note and does not stop. The marrow-song is the deep's one
// safety net — a cantor's note stands every hollow in the room still, and a
// player who has learned that trick has learned to walk through the dark behind
// it. This is the one that keeps coming, and it is the whole reason the trait is
// worth having: the tactic still works, it just stops being a guarantee, and
// nothing announces which one it will be until the others stop and it doesn't.
//
// Read here rather than at the cantor, deliberately. The song is still SUNG at
// it — heldUntil is still stamped — it simply does not answer, so a later reader
// of that field still sees a room the song reached.
export function heldBySong(creature: Creature, now: number): boolean {
  if (creature.traits?.includes("song-deaf")) return false;
  return !!creature.heldUntil && now < creature.heldUntil;
}

  // THE DRILL. Two hollow soldiers in a room together do what they were trained
  // to do, at each other, forever. Rolled when one ARRIVES somewhere the other
  // already is, so it reads as a meeting rather than a thing the room does.
  // Silent unless somebody is standing there to see it — the fortress does not
  // perform for an empty hall (it just goes on doing it).
export function drill(z: ZoneDO, creature: Creature, now: number): void {
    void now;
    if (!DRILL_SOLDIERS.has(creature.templateId) || creature.target) return;
    if (!playerPresent(z, creature.roomId)) return;
    const other = [...z.creatures.values()].find(
      (c) => c.id !== creature.id && c.roomId === creature.roomId && !c.target && !c.asleep
        && DRILL_SOLDIERS.has(c.templateId),
    );
    if (!other) return;
    if (!chance(DRILL_ODDS)) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    const ot = z.world!.mobTemplates.get(other.templateId)!;
    // Rank is answered, not exchanged: the lesser one gives way.
    const iAmRank = DRILL_RANK.has(creature.templateId);
    const theyAreRank = DRILL_RANK.has(other.templateId);
    const line = iAmRank !== theyAreRank
      ? pick(DRILL_RANK_LINES)
          .replace("{a}", cap(theyAreRank ? tmpl.name : ot.name))
          .replace("{b}", theyAreRank ? ot.name : tmpl.name)
      : pick(DRILL_LINES).replace("{a}", cap(tmpl.name)).replace("{b}", ot.name);
    z.roomFeed(creature.roomId, line, undefined, false, "amb");
    z.fxPose(creature.roomId, creature.templateId, "hold-the-salute");
    if (other.templateId !== creature.templateId) z.fxPose(creature.roomId, other.templateId, "hold-the-salute");
  }

  // THE CROSSING'S DEAD AT WORK. One idle roll, one worker, its own two lines —
  // the last motion of the job it died at, performed forever, when somebody is
  // there to see it. The drill's law, told wet: nothing changes but the room.
  //
  // AND AN IDLE BEHAVIOUR IS IDLE, which is why every one of these opens on
  // `creature.target` the way drill does. Four of the performers are AGGRESSIVE
  // — the mason, the salt-widow, the miller and the one who stayed — so without
  // it a man swinging at you also stops to dress a stone, and "the work is done,
  // he is not" lands while he is very much working on you. The rule holds for
  // all of them and not just the four, because which set a creature sits in is
  // not something this function should have to know.
  export function deadAtWork(z: ZoneDO, creature: Creature, now: number): void {
    void now;
    const lines = DEAD_WORK_LINES[creature.templateId];
    if (!lines || creature.asleep || creature.target) return;
    if (!playerPresent(z, creature.roomId)) return;
    if (!chance(DEAD_WORK_ODDS)) return;
    z.roomFeed(creature.roomId, pick(lines), undefined, false, "amb");
  }

  // THE GHOST-FLOCK. The summer people tend a flock that is not there, and the
  // dog herds nothing around a fold with no sheep in it. One idle roll each,
  // witnessed only — the mountain's first people, still keeping their end of it.
  export function ghostFlock(z: ZoneDO, creature: Creature, now: number): void {
    void now;
    const lines = GHOST_FLOCK_LINES[creature.templateId];
    if (!lines || creature.asleep || creature.target) return;
    if (!playerPresent(z, creature.roomId)) return;
    // THE MILKER GETS A REAL ANIMAL SOMETIMES, and when she does the rehearsal
    // is off — she is not milking air any more, so the ghost-work line would be
    // a lie standing next to the thing itself. This takes the tick instead of
    // sharing it. Every other summer person falls straight through.
    if (milking(z, creature)) return;
    if (!chance(GHOST_FLOCK_ODDS)) return;
    z.roomFeed(creature.roomId, pick(lines), undefined, false, "amb");
  }

  // SHE ACTUALLY MILKS IT. The one thing any of the summer people do that lands
  // on something real: a feral goat off the same ground her people kept walks
  // into the fold and stands for her, and two centuries of practising the motion
  // at nothing finally has an animal under it.
  //
  // The goat must be AWAKE and not fighting — a sleeping goat is not standing
  // for anybody and a goat in a fight has other business — and she must not be
  // fighting either. Told from both sides in one beat, hers and then the
  // animal's, because the whole point is that neither of them finds it strange.
  // Returns whether it fired, so the ghost-work above can stand down.
  function milking(z: ZoneDO, creature: Creature): boolean {
    if (creature.templateId !== "the-milker") return false;
    let goat: Creature | null = null;
    for (const c of z.creaturesInRoom(creature.roomId)) {
      if (c.id === creature.id || !MILKER_GOATS.has(c.templateId)) continue;
      if (c.asleep || c.target) continue;
      goat = c; break;
    }
    if (!goat) return false;
    if (!chance(MILKING_ODDS)) return true;   // a goat is here: her tick is spent either way
    z.roomFeed(creature.roomId, pick(MILKING_LINES), undefined, false, "amb");
    z.roomFeed(creature.roomId, pick(MILKED_GOAT_LINES), undefined, false, "amb");
    return true;
  }

  // THE CHANGE OF GUARD IS NOT HERE, and the reason is worth keeping so nobody
  // writes it a second time. It wanted two sentinels sharing a room. There is
  // ONE sentinel den in the world — the three-hound at the Undercroft — and
  // `two-hound` is that den's 10% variant rather than a second animal, so the
  // two hounds are the same dog wearing different odds. Sentinels are also
  // excluded from wandering, so nothing can ever walk into the other's room.
  // It could not fire, once, ever.
  //
  // rome's ruling (2026-08-25): the hound is fine asleep at its post, and the
  // world does not need a second sentinel to justify a handover line. So the
  // behaviour goes rather than sitting inert looking like a feature — the same
  // call the empty `beak` trait pool got.

  // THE CHAINMAN'S COUNT. He carries the flail and works the chain — the last
  // motion of the ferry's own trade, counted link by link, witnessed only.
  export function chainmanCount(z: ZoneDO, creature: Creature, now: number): void {
    void now;
    if (creature.templateId !== "the-chainman" || creature.asleep || creature.target) return;
    if (!playerPresent(z, creature.roomId)) return;
    if (!chance(CHAINMAN_COUNT_ODDS)) return;
    z.roomFeed(creature.roomId, pick(CHAINMAN_LINES), undefined, false, "amb");
  }

  // THE SUMMER DANCE. On the last night before going down, the whole household
  // danced a circle on the summer ground, the dog lying at the edge. They are
  // dead, the season never ended for them, and on some nights whoever is left
  // still dances it — the circle wide for the missing, the pipe going in a head
  // that will not stop. Held for a verse, then back to the flock that is not
  // there. The cantor's shape: begin, hold, end — one roll, witnessed only.
  export function summerDance(z: ZoneDO, creature: Creature, now: number): void {
    if (!SUMMER_PEOPLE.has(creature.templateId) || creature.asleep || creature.target) return;
    if (creature.danceUntil && now < creature.danceUntil) return;          // mid-dance
    if (creature.danceUntil && now >= creature.danceUntil) {               // the verse just ended
      for (const c of z.creatures.values()) {
        if (c.roomId === creature.roomId && c.danceUntil !== undefined) c.danceUntil = undefined;
      }
      z.roomFeed(creature.roomId, pick(SUMMER_DANCE_END_LINES), undefined, false, "evt");
      return;
    }
    if (!isNight(now) || !playerPresent(z, creature.roomId)) return;
    // A circle already turning in this room must not be started a second time.
    const turning = [...z.creatures.values()].some(
      (c) => c.id !== creature.id && c.roomId === creature.roomId && c.danceUntil && now < c.danceUntil,
    );
    if (turning || !chance(SUMMER_DANCE_ODDS)) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    creature.danceUntil = now + SUMMER_DANCE_MS;
    creature.nextWanderAt = Math.max(creature.nextWanderAt, creature.danceUntil);
    z.roomFeed(creature.roomId, pick(SUMMER_DANCE_BEGIN_LINES).replace("{a}", cap(tmpl.name)), undefined, false, "evt");
    z.roomSound(creature.roomId, pick(SUMMER_DANCE_SOUNDS), undefined, undefined, false, { act: "pipe" });
    let dog = false;
    for (const c of z.creatures.values()) {
      if (c.id === creature.id || c.roomId !== creature.roomId || c.asleep) continue;
      if (SUMMER_PEOPLE.has(c.templateId)) {
        c.danceUntil = creature.danceUntil;
        c.nextWanderAt = Math.max(c.nextWanderAt, c.danceUntil);
        const ot = z.world!.mobTemplates.get(c.templateId)!;
        z.roomFeed(creature.roomId, pick(SUMMER_DANCE_JOIN_LINES).replace("{b}", ot.name).replace("{a}", tmpl.name), undefined, false, "evt");
      } else if (c.templateId === "the-last-dog") {
        dog = true;
      }
    }
    if (dog) z.roomFeed(creature.roomId, SUMMER_DANCE_DOG_LINE, undefined, false, "evt");
  }

  // THE WITNESSED HABITS. Every family in the new regions that had only
  // mechanics has one habit it performs for no reason, when somebody is there
  // to see it — one table, one function, the drill's law. The AGGRESSIVE
  // performers (the lion, the gulls, the boars, the tom, the brooding vulture)
  // fight on sight, so theirs are caught only in the moment before they notice
  // you; that rarity is the fiction, not a defect.
  // a habit that takes two needs a real second animal of the kind beside it
  function pairHere(z: ZoneDO, creature: Creature, line: string): boolean {
    const kin = PAIR_LINES.get(line);
    if (!kin) return true;
    for (const c of z.creatures.values()) {
      if (c.id !== creature.id && c.roomId === creature.roomId && kin.has(c.templateId) && !c.asleep && !c.target && c.hp > 0) return true;
    }
    return false;
  }
  export function mobHabit(z: ZoneDO, creature: Creature, now: number): void {
    void now;
    // a habit that needs the sun out waits for it (SUN_LINES, 2026-11-11)
    const lines = WITNESSED_LINES[creature.templateId]?.filter((l) => (!SUN_LINES.has(l) || events.sunOut(z, creature.roomId)) && pairHere(z, creature, l));
    if (!lines?.length || creature.asleep || creature.target || bridgeHold.busy(z, creature)) return;
    if (!playerPresent(z, creature.roomId)) return;
    if (!chance(WITNESSED_ODDS)) return;
    z.roomFeed(creature.roomId, pick(lines), undefined, false, "amb");
  }

  // WHAT IT IS DOING WHILE YOU STAND THERE (PRESENCE_LINES, zone-data). Only
  // with somebody to see it, awake, idle, not eating, not in a fight; one line
  // in a room at a time. The text a player reading the room would otherwise
  // never get: the picture poses all along, the log said nothing.
  const presenceRoomAt = new WeakMap<ZoneDO, Map<string, number>>();
  export function presenceLine(creature: Creature, tmpl: MobTemplate, hungry: boolean): string | null {
    const own = PRESENCE_OWN[creature.templateId];
    const hang = PRESENCE_HANGING[creature.templateId]; // a bat on the roof: never the lines for a thing on its legs
    const kind = HOLLOW.has(creature.templateId) ? "hollow" : FOLK.has(creature.templateId) || CUTTHROATS.has(creature.templateId) ? "folk" : "animal";
    if (!own && notBone.blank(creature.templateId)) return null; // no head to turn; its own doings are told elsewhere
    const set = PRESENCE_LINES[kind];
    let lines: string[];
    if (hang) lines = creature.hp < tmpl.max_hp * 0.5 ? hang.hurt : hungry && chance(0.5) ? hang.hungry : hang.calm;
    else if (creature.hp < tmpl.max_hp * 0.5 && set.hurt) lines = set.hurt;
    else if (hungry && set.hungry && chance(0.5)) lines = set.hungry;
    else lines = own ?? set.calm;
    return pick(lines).replace("{A}", cap(tmpl.name));
  }
  export function mobPresence(z: ZoneDO, creature: Creature, now: number): void {
    if (creature.asleep || creature.target || creature.hidden || creature.heldBy || creature.holding || creature.rouseAt || bridgeHold.busy(z, creature)) return;
    if ((creature.eatingUntil ?? 0) > now) return;
    if (!playerPresent(z, creature.roomId)) return;
    if (!chance(PRESENCE_ODDS)) return;
    let rooms = presenceRoomAt.get(z);
    if (!rooms) { rooms = new Map(); presenceRoomAt.set(z, rooms); }
    if (now - (rooms.get(creature.roomId) ?? 0) < PRESENCE_ROOM_MS) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId);
    if (!tmpl || tmpl.is_boss) return;
    const line = presenceLine(creature, tmpl, hungers(creature.templateId) && creature.hunger >= HUNGRY_AT);
    if (!line) return;
    rooms.set(creature.roomId, now);
    z.roomFeed(creature.roomId, line, undefined, false, "amb");
  }

/**
 * WHICH WAYS OUT THE PACK HAS TAKEN. Every wolf in the room BEYOND THE FIRST
 * puts itself in a gap: two wolves hold one exit, three hold two, and so on.
 * Capped at one short of the room's exits so a way out always exists.
 *
 * Assignment is stable, not random — exits sorted, wolves sorted by id — so the
 * same gaps stay held for the length of a fight instead of shuffling under you
 * every time you look. Only wolves ENGAGED with you count; a wolf asleep in the
 * corner is not blocking anything.
 */
export function heldExits(z: ZoneDO, session: Session): Map<string, string> {
  const out = new Map<string, string>();
  const { holders, exits, take } = packGaps(z, session);
  for (let i = 0; i < take; i++) {
    const tmpl = z.world!.mobTemplates.get(holders[i].templateId)!;
    out.set(exits[i], tmpl.name);
  }
  return out;
}

// The shared reckoning behind heldExits: WHICH wolves are in the gaps, in the
// same stable order, so the two questions ("what's shut" and "who shut it")
// can never disagree.
function packGaps(z: ZoneDO, session: Session): { holders: Creature[]; exits: string[]; take: number } {
  const holders: Creature[] = [];
  for (const c of z.creaturesInRoom(session.roomId)) {
    if (!PACK_HOLDERS.has(c.templateId)) continue;
    if (c.target !== session.pubkey || c.asleep || c.heldBy) continue;
    holders.push(c);
  }
  const exits = (z.world!.exits.get(session.roomId) ?? []).map((e) => e.dir).sort();
  // Fewer than two wolves is not a pack, and a dead end has nothing to take.
  const take = holders.length < 2 || exits.length < 2
    ? 0
    : Math.min(holders.length - 1, exits.length - 1);
  holders.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { holders, exits, take };
}

/**
 * IS THIS WOLF IN A GAP RATHER THAN IN THE FIGHT? A wolf that has taken a door
 * is not also biting you — the whole design sentence for the pack is "not more
 * teeth, fewer ways out" (zone-data PACK_HOLDERS), and the beat that announces
 * it says in as many words that it has stopped trying to bite you. Only the
 * announcement was ever wired: the holder went on swinging anyway, so the pack
 * scaled BOTH ways and the line the player read was a lie.
 *
 * The trade is now real, and it is the counterweight to the same-room join
 * above: two wolves used to mean one biting and one idle, and now mean one
 * biting and one door gone.
 */
export function holdsExit(z: ZoneDO, creature: Creature, session: Session): boolean {
  if (!PACK_HOLDERS.has(creature.templateId)) return false;
  const { holders, take } = packGaps(z, session);
  for (let i = 0; i < take; i++) if (holders[i].id === creature.id) return true;
  return false;
}

  // THE PACK CALL. A wolf with hold of somebody throws its head up and calls,
  // and one packmate next door comes. Rolled every round it is still fighting,
  // so the pack is the price of a slow kill (zone-data.ts PACK_CALL_ODDS).
export function packCall(z: ZoneDO, creature: Creature, now: number): void {
    if (!PACK_CALLERS.has(creature.templateId)) return;
    if (creature.calledTo === creature.roomId) return; // a call must never trigger a call
    // Under a full moon the pack gathers faster — the same call, thrown more
    // often, because it can see who is coming and from where.
    if (!chance(Math.min(1, PACK_CALL_ODDS * (moonlit(z, creature.roomId, now) ? MOON_PACK_CALL_MULT : 1)))) return;
    const line = z.variantBase.get(creature.templateId) ?? creature.templateId;
    // Walked in creature order, not adjacency order, and deliberately: the two
    // reach the same set of wolves (the exit filter below is the real gate),
    // but they pick a DIFFERENT one out of it, and which body answers a call is
    // the world's business, not the index's.
    const mate = [...z.creatures.values()].find(
      (c) => c.id !== creature.id && !c.target && !c.asleep && !c.calledTo
        && (z.variantBase.get(c.templateId) ?? c.templateId) === line
        && (z.world!.exits.get(c.roomId) ?? []).some((e) => !e.key_item && e.to_room === creature.roomId),
    );
    if (!mate) return;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} throws its head up and calls — one long note, and it is not calling to you.`, undefined, false);
    z.roomSound(creature.roomId, "A long call goes up {dir}, and something answers it.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
    mate.calledTo = creature.roomId;
    mate.curious = creature.roomId;
    mate.nextWanderAt = Math.min(mate.nextWanderAt, now + randInt(3000, 9000));
  }

  // Thieves warn: a cutpurse that gets AWAY whistles, and the others shun the
  // room he fled for a while. The dead tell no one — kill him clean and the
  // network learns nothing (and your shroud-hood odds stay honest).
export function thiefWhistle(z: ZoneDO, roomId: string, now: number, runner: Creature): void {
    z.roomSound(roomId, "A sharp two-note whistle, quick and low, {dir}.", undefined, undefined, false, { mob: runner.templateId, act: "whistle" });
    for (const c of z.creatures.values()) {
      if (c.id === runner.id || !THIEVES.has(c.templateId)) continue;
      c.avoids = [
        ...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
        { roomId, until: now + WHISTLE_AVOID_MS },
      ];
    }
  }

  // The lurkers read the traffic: every few hours an UNSEEN one shifts its
  // ambush to the born-dark room in its territory with the freshest
  // footprints. Your habitual corridor stops being safe because you use it —
  // vary the route. It never moves under an eye (either end), it stays
  // hidden, and torchlight still reveals it the same as ever.
export function lurkerDrifts(z: ZoneDO, creature: Creature, now: number): void {
    // THE CAVE LION WALKS ITS GROUND, LURKING OR NOT (rome, 2026-11-12): it does
    // not jump about unseen like the dark's lurkers; it walks its territory step by
    // step (walksAnyway), unheard while it lurks. Seen, it goes back to lurking
    // the moment nobody is left in the room with it and it is not fighting.
    if (OPEN_LURKERS.has(creature.templateId)) {
      if (!creature.hidden && !creature.target && !playerPresent(z, creature.roomId)) { creature.hidden = true; z.noteCreaturesChanged(); }
      return;
    }
    if (!LURKERS.has(creature.templateId) || creature.target || !creature.hidden) return;
    // A rat-hunter (a lurker that keeps a prey map) that's HUNGRY leaves its lurk
    // and ranges toward the rat-runs — wider, and far more often than the idle
    // 3h drift. Fed, it falls back to the slow territorial drift below.
    const prey = PREYS_ON.get(creature.templateId);
    const hunting = !!prey && (creature.hunger ?? 0) >= HUNGRY_AT;
    const interval = hunting ? LURKER_HUNT_DRIFT_MS : LURKER_DRIFT_MS;
    if (creature.repositionAt === undefined) {
      creature.repositionAt = now + randInt(Math.round(interval / 2), interval);
      return;
    }
    if (creature.repositionAt > now) return;
    creature.repositionAt = now + randInt(interval, interval * 2);
    const home = creature.home ?? creature.roomId;
    const shunned = new Set((creature.avoids ?? []).filter((a) => a.until > now).map((a) => a.roomId));   // run out of it (rivalsFight)
    let best: string | null = null;
    if (hunting) {
      // Toward the nearest food in reach: a live rat it preys on, or a carcass to
      // scavenge. Failing either, hang toward the rat-runs and wait for one. Ranges
      // out to LURKER_HUNT_RADIUS from home; steps toward the closest such room.
      let bestDist = Infinity;
      const consider = (roomId: string) => {
        if (roomId === creature.roomId || !DARK_ROOMS.has(roomId) || shunned.has(roomId)) return;
        if (!z.withinRadius(home, roomId, LURKER_HUNT_RADIUS)) return;
        if (lurkersIn(z, roomId, creature.id) >= LURKER_CROWD) return; // that stretch of dark is taken
        const d = z.roomDist(creature.roomId, roomId);
        if (d < bestDist) { bestDist = d; best = roomId; }
      };
      for (const c of z.creatures.values()) if (prey!.has(c.templateId)) consider(c.roomId); // meat on the hoof
      for (const [roomId, list] of z.traces) if (list.some(edibleBody)) consider(roomId); // carrion
      if (!best) for (const roomId of WARRENS_ROOMS) consider(roomId); // nothing yet — drift toward where rats run
    } else {
      // FULL: the old aimless drift — shift the ambush to the freshest-trafficked
      // born-dark room in its own territory (your habitual corridor stops being safe).
      let bestAt = 0;
      for (const [roomId, list] of z.traces) {
        if (roomId === creature.roomId || !DARK_ROOMS.has(roomId) || shunned.has(roomId)) continue;
        if (!z.withinRadius(home, roomId, TERRITORY_RADIUS)) continue;
        if (lurkersIn(z, roomId, creature.id) >= LURKER_CROWD) continue; // another one already lies in wait there
        for (const tr of list) {
          if (tr.kind === "passage" && tr.at > bestAt) { bestAt = tr.at; best = roomId; }
        }
      }
    }
    if (!best) return;
    if (playerPresent(z, creature.roomId) || playerPresent(z, best)) return;
    creature.roomId = best; // silent — it IS the dark, moving
    z.noteCreaturesChanged();
  }

  // The soft beat: a rat that finds you resting may decide you are furniture —
  // warm furniture — and curl up against you. It stays as long as you stay
  // down (its wander clock held), and springs off affronted the moment you
  // rise. A rat with a grudge never cuddles; grudges attack on arrival like
  // always, and this only reaches idle, targetless rats. In a cold snap the
  // odds triple — everything warm looks like a bed — and the warm weight
  // against your ribs waives the cold's rest penalty (zone's heal tick).
const CUDDLERS = new Set(["rat"]); // only the plain scabby rat: the albino hunts rats, the fleet rat runs (2026-12-03)
export function ratCuddles(z: ZoneDO, creature: Creature, now: number): void {
    if (!CUDDLERS.has(creature.templateId)) return; // the plain rats; never the rat king or the fever rat
    // Already settled: hold on as long as the bed holds still.
    if (creature.cuddling) {
      const bed = [...z.sessions.values()].find((s) => s.pubkey === creature.cuddling);
      if (bed && bed.resting && bed.roomId === creature.roomId && !creature.target) {
        creature.nextWanderAt = Math.max(creature.nextWanderAt, now + 30_000); // asleep; going nowhere
        return;
      }
      creature.cuddling = undefined;
      if (bed && bed.roomId === creature.roomId) {
        const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
        z.send(bed, pick([
          `${cap(tmpl.name)} startles awake, gives you a look of profound betrayal, and flows off into the dark.`,
          `${cap(tmpl.name)} springs off you and retreats to a corner, affronted.`,
          `${cap(tmpl.name)} tumbles from your lap, shakes itself, and pretends this never happened.`,
        ]));
        creature.nextWanderAt = now + randInt(4000, 12_000);
        z.refreshRoomCtx(creature.roomId);
      }
      return;
    }
    if (creature.target) return;
    // choose among the resters it holds no grudge against (a grudge is not a bed)
    const beds = [...z.sessions.values()].filter(
      (s) => s.roomId === creature.roomId && s.resting && z.reachable(s) && s.hp > 0 && !remembers(z, creature, s.pubkey, now),
    );
    if (!beds.length) return;
    const rester = pick(beds);
    const odds = CUDDLE_ODDS * (events.coldBites(z, creature.roomId) ? CUDDLE_COLD_MULT : 1);
    if (!chance(odds)) return;
    creature.cuddling = rester.pubkey;
    creature.nextWanderAt = now + 60_000;
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    z.send(rester, pick([
      `${cap(tmpl.name)} noses at your boot, thinks it over, and curls up against your side — a small, warm weight.`,
      `${cap(tmpl.name)} circles twice, tucks its tail over its nose, and settles into the crook of your arm as if it has always slept there.`,
      `Small claws on stone, closer — then ${tmpl.name} presses itself against your ribs and goes still, warm as a coal.`,
    ]));
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} lies curled against ${rester.name}, fast asleep.`, rester.pubkey, false);
    z.refreshRoomCtx(creature.roomId);
  }

  // A scavenger alone in a room drags off gear left on the floor (a body's
  // spoils) and carries it — recover it by running the thing down and killing
  // it. It won't snatch loot from a player's feet: only an empty room is fair
  // game, so your own fresh kill is safe while you're standing over it.
  // And the theft is paced (rome, 2026-07-11): fresh-fallen gear stays safe
  // for the grace — the kill site is hot, someone's likely coming back — and
  // even then the thief noses at its prize a beat before the snatch, with the
  // snuffling leaking through the walls. Step back in and it abandons the try.
export function scavengerScoops(z: ZoneDO, creature: Creature): void {
    const hoarder = HOARDERS.has(creature.templateId);
    if (!hoarder && !haulsLoot(creature.templateId)) return;
    // Standing in its own den with a full enough pocket, a hoarder sheds one
    // piece onto the pile before it goes looking for more. This runs BEFORE the
    // cap check: a hoarder at capacity is exactly the one that should be
    // unloading, and it's what keeps the lair silting up over days.
    if (hoarder) hoarderSheds(z, creature);
    if ((creature.carries?.length ?? 0) >= (hoarder ? HOARD_CARRY_CAP : SCAVENGER_CARRY_CAP)) return;
    if (playerPresent(z, creature.roomId)) {
      creature.eyeing = undefined; // caught in the act: it slinks back and waits
      creature.eyeingAt = undefined;
      return;
    }
    const floor = z.ground.get(creature.roomId);
    if (!floor?.length) return;
    const now = Date.now();
    // A hyena takes real gear only — it has no use for food (it eats that) or
    // the free rock. A hoarder takes ANYTHING but the rock: it isn't feeding
    // and it isn't equipping, it's keeping, and a trophy or a tin of scraps is
    // as good to it as a blade. (The rock stays exempt everywhere — it's the
    // free weapon the world always leaves lying around, and a thing that
    // pocketed those would quietly disarm the poorest players.)
    // Fresh-fallen pieces don't tempt either of them yet; stale ones are fair game.
    const idx = floor.findIndex((id) => {
      const t = z.world!.itemTemplates.get(id);
      if (!t || t.id === "loose-rock") return false;
      if (!hoarder && t.slot === "") return false;
      // A hoarder takes LITTER, not FURNITURE. Because it takes everything, it
      // would otherwise strip the world's renewable floors — the torch that
      // belongs in the undercroft, the food that regrows in a larder — and the
      // floor-renewal law would dutifully put them back for it to take again,
      // forever. What a room is configured to hold is that room's, not its.
      // ROAMING MOVED THE ADDRESS, NOT THE OWNERSHIP (2026-09-01). This asked
      // whether the room has a spawn ROW for the piece, which was the same
      // question as "is this the world's own" only while every spawn sat on its
      // authored floor forever. Now that the floor roams, a wandered piece is at
      // a room with no row for it — so without the second half of this test the
      // hoards would quietly vacuum up the world's own gear the moment it moved,
      // and the floors this feature exists to keep interesting would go bare.
      // z.roamed is the register of exactly that, and the stray-decay sweep
      // already reads it for the same question.
      if (hoarder && (z.world!.groundSpawns.some((g) => g.room_id === creature.roomId && g.item_id === id)
        || z.roamed.has(`${id}@${creature.roomId}`))) return false;
      const fell = z.groundFreshAt.get(`${id}@${creature.roomId}`);
      if (fell !== undefined) {
        if (now - fell < SCOOP_GRACE_MS) return false;
        z.groundFreshAt.delete(`${id}@${creature.roomId}`); // grace spent; forget the stamp
      }
      return true;
    });
    if (idx === -1) {
      creature.eyeing = undefined;
      creature.eyeingAt = undefined;
      return;
    }
    const targetId = floor[idx];
    // The nose-first beat: it declares intent, and the sound carries — a
    // chaser one room over has this long to come back and interrupt.
    if (creature.eyeing !== targetId || creature.eyeingAt === undefined) {
      creature.eyeing = targetId;
      creature.eyeingAt = now + SCOOP_NOSE_MS;
      z.roomSound(creature.roomId, hoarder
        ? "Something stops {dir}, and a load of hanging metal stops with it — one beat late."
        : "Something snuffles over dropped metal {dir}, unhurried.", undefined, undefined, false, { mob: creature.templateId, act: "idle" });
      return;
    }
    if (now < creature.eyeingAt) return;
    creature.eyeing = undefined;
    creature.eyeingAt = undefined;
    floor.splice(idx, 1);
    z.ground.set(creature.roomId, floor);
    // The beast doesn't read: a dragged-off engraving is LOST (its ledger ends
    // in a hyena's jaws — a fate the steel records by simply going silent).
    // The key must go with it, or a later plain drop would wear a dead man's mark.
    floorstamp.lift(z, targetId, creature.roomId); // that copy's whole stamp goes with it, and the next copy's comes up (B26)
    // If this was a wandered copy, the register stops claiming it lies here. A
    // hyena is the one scavenger with no spawn guard (it takes gear off floors
    // by design), so it is the one that can carry one of these off — and a stale
    // entry would exempt a phantom from the rust forever and strike that room
    // off the wander pool for the life of the world.
    z.roamed.delete(`${targetId}@${creature.roomId}`);
    (creature.carries ??= []).push(targetId);
    const g = z.world!.itemTemplates.get(targetId);
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    if (g) z.roomFeed(creature.roomId, hoarder
      ? `${cap(tmpl.name)} stoops, takes up ${g.name}, and hangs it with the rest.`
      : `${cap(tmpl.name)} snatches up ${g.name} and drags it off into the dark.`, undefined, false);
    z.roomSound(creature.roomId, hoarder
      ? "Something is added to a great deal of something else {dir}, and the whole load resettles."
      : "Metal scrapes over stone {dir}, dragged away.", undefined, undefined, false, { mob: creature.templateId, act: "metal" });
    z.refreshRoomCtx(creature.roomId);
  }

  // THE RAVEN'S NEST. An idle corvid alone in a room with unguarded spoils
  // (gear dropped where somebody fell, and not the free rock or the room's own
  // regrowing stock) takes ONE piece and bears it to its nest — one of the
  // fixed pools (RAVEN_NEST_ROOMS), chosen as the nearest to its own
  // ground. The piece lands in the pool the moment it is taken (the flight is
  // flavour; the pool is where it ends up), hidden off the floor, never on the
  // bird and never takeable by walking in. It never scoops while a player is
  // watching (a raven is a thief, not a mugger) and it never takes food off
  // the floor — that is what the dead are for. A pool holds up to
  // RAVEN_NEST_CAP pieces before the birds stop carrying to it. The only way
  // to get a piece out is to feed it (verbs.cmdFeed), which it does not always
  // honour — a raven does not let you root through its nest.
  // Which pool a corvid works: the nearest to its own ground, so the high-road
  // ravens share one nest, the grave crows another, the hill's birds keep to the
  // hill, and nobody flies across the whole world for a perch.
  export function ravenNestFor(z: ZoneDO, creature: Creature): string {
    let best = RAVEN_NEST_ROOMS[0], bestD = Number.POSITIVE_INFINITY;
    for (const r of RAVEN_NEST_ROOMS) {
      const d = z.roomDist(creature.home ?? creature.roomId, r);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  export function ravenScoops(z: ZoneDO, creature: Creature): void {
    if (!RAVEN_SCOOPERS.has(creature.templateId)) return;
    const nest = ravenNestFor(z, creature);
    // AT A FULL NEST: no room to put anything, so it stops fetching.
    if ((z.nests.get(nest)?.length ?? 0) >= RAVEN_NEST_CAP) return;
    if (playerPresent(z, creature.roomId)) return; // a watched raven leaves the floor alone
    const floor = z.ground.get(creature.roomId);
    if (!floor?.length) return;
    const now = Date.now();
    const idx = floor.findIndex((id) => {
      const t = z.world!.itemTemplates.get(id);
      if (!t || t.id === "loose-rock") return false;
      if (t.slot === "" || t.edible) return false; // trophies and meals stay — the raven takes useful things
      // Not the room's own stock — including a wandered piece, which is the
      // world's own gear standing at an address it has no spawn row for.
      if (z.world!.groundSpawns.some((g) => g.room_id === creature.roomId && g.item_id === id)
        || z.roamed.has(`${id}@${creature.roomId}`)) return false;
      const fell = z.groundFreshAt.get(`${id}@${creature.roomId}`);
      if (fell !== undefined) {
        if (now - fell < SCOOP_GRACE_MS) return false; // the kill site is hot
        z.groundFreshAt.delete(`${id}@${creature.roomId}`);
      }
      return true;
    });
    if (idx === -1) return;
    const targetId = floor[idx];
    floor.splice(idx, 1);
    z.ground.set(creature.roomId, floor);
    floorstamp.lift(z, targetId, creature.roomId); // a taken engraving goes silent, like the hyena's; the next copy keeps its own (B26)
    z.roamed.delete(`${targetId}@${creature.roomId}`); // guarded above, but the register never outlives the thing
    // Straight into the pool: the piece is home the moment it is taken.
    const pool = z.nests.get(nest) ?? [];
    pool.push(targetId);
    z.nests.set(nest, pool);
    const g = z.world!.itemTemplates.get(targetId);
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    if (g) z.roomFeed(creature.roomId, `${cap(tmpl.name)} alights, snatches up ${g.name}, and bears it away toward its nest.`, undefined, false);
    z.roomSound(creature.roomId, "A wingbeat, {dir}, and something small being carried.", undefined, undefined, false, { mob: creature.templateId, act: "wings" });
    z.refreshRoomCtx(creature.roomId);
  }

  // THE HOARD-HOLE (rome, 2026-10-31). The raven's way, on the warren floor: a
  // warren rat alone with something nobody is watching takes it, and the piece
  // lands on the Hoard-Hole's floor the moment it is taken (the run down the
  // tunnels is flavour; the pile is where it ends up). Unlike a nest it is in
  // plain sight there, and anyone who gets to it can take it. Its wear and what
  // it rolled go with it; an engraving goes silent, as in a hyena's jaws.
  export function ratHoards(z: ZoneDO, creature: Creature): void {
    if (!RAT_KING_RATS.has(creature.templateId) || creature.target || creature.asleep) return;
    if (!WARRENS_ROOMS.has(creature.roomId) || creature.roomId === HOARD_HOLE) return;
    const pile = z.ground.get(HOARD_HOLE) ?? [];
    if (pile.length >= HOARD_HOLE_CAP) return;
    if (playerPresent(z, creature.roomId)) return; // not with anyone watching
    const floor = z.ground.get(creature.roomId);
    if (!floor?.length) return;
    const now = Date.now();
    const idx = floor.findIndex((id) => {
      const t = z.world!.itemTemplates.get(id);
      if (!t || t.id === "loose-rock" || t.edible) return false; // food it eats; the rock it leaves
      if (z.world!.groundSpawns.some((g) => g.room_id === creature.roomId && g.item_id === id)
        || z.roamed.has(`${id}@${creature.roomId}`)) return false; // the room's own stock
      const fell = z.groundFreshAt.get(`${id}@${creature.roomId}`);
      if (fell !== undefined && now - fell < SCOOP_GRACE_MS) return false; // the kill site is hot
      return true;
    });
    if (idx === -1) return;
    const id = floor[idx];
    const from = `${id}@${creature.roomId}`, to = `${id}@${HOARD_HOLE}`;
    floor.splice(idx, 1);
    z.ground.set(creature.roomId, floor);
    const st = floorstamp.lift(z, id, creature.roomId); // this copy's own stamp, the next one's comes up (B26)
    z.groundFreshAt.delete(from); z.roamed.delete(from);
    z.ground.set(HOARD_HOLE, [...pile, id]);
    floorstamp.lay(z, id, HOARD_HOLE, { c: st?.c, r: st?.r }); // wear and roll go into the hole; the engraving does not
    z.stampFresh(HOARD_HOLE, id);
    z.armStrayDecay(HOARD_HOLE);
    const g = z.world!.itemTemplates.get(id);
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    if (g) z.roomFeed(creature.roomId, `${cap(tmpl.name)} gets its teeth into ${g.name} and drags it off down the runs.`, undefined, false);
    z.roomSound(creature.roomId, "Something small is dragged away {dir}, scraping, a long way down.", undefined, undefined, false, { mob: creature.templateId, act: "metal" });
    z.refreshRoomCtx(creature.roomId);
    z.refreshRoomCtx(HOARD_HOLE);
  }

  // The shed beat, in two flavors. Over the keep line it lets ONE piece go —
  // always the oldest thing it picked up, so its pile reads as strata and what
  // it still wears is what it took most recently.
  //
  //   AT THE DEN  — deliberate, and frequent enough that the lair silts up into
  //                 a tell: something big walks here, and it has been busy.
  //   ON THE ROAD — rare, and not a choice: a lashing gives and the piece falls
  //                 wherever it happened to be standing. This is what makes the
  //                 hoarder a CURRENT rather than a drain — it lifts loot out of
  //                 rooms that have it and leaves it in rooms that don't, so the
  //                 deep's litter keeps moving instead of pooling where it fell.
  //
  // Either way the piece lands like any other drop and obeys the stray law, so
  // neither the lair nor a corridor grows forever: the deep takes back what
  // nobody comes for.
export function hoarderSheds(z: ZoneDO, creature: Creature): void {
    if ((creature.carries?.length ?? 0) <= HOARD_KEEP) return;
    if (playerPresent(z, creature.roomId)) return; // it won't unload while watched
    const atDen = !!creature.home && creature.roomId === creature.home;
    const now = Date.now();
    // A wall-clock gate, NOT a per-beat roll: this function is called from both
    // the 2s live tick and the 30s slow clock, so odds would run 15x hot for
    // anyone standing inside the bubble. The threshold is read against wherever
    // it is right now, so walking home genuinely speeds its unloading and
    // walking out slows it, without either rate depending on who is watching.
    if (creature.lastShedAt === undefined) { creature.lastShedAt = now; return; } // fresh: start the clock, don't shed on arrival
    if (now - creature.lastShedAt < (atDen ? HOARD_DEN_MS : HOARD_TRAIL_MS)) return;
    creature.lastShedAt = now;
    const shed = creature.carries!.shift()!;
    z.ground.set(creature.roomId, [...(z.ground.get(creature.roomId) ?? []), shed]);
    z.stampFresh(creature.roomId, shed);
    z.armStrayDecay(creature.roomId);
    const g = z.world!.itemTemplates.get(shed);
    const tmpl = z.world!.mobTemplates.get(creature.templateId)!;
    if (g) {
      z.roomFeed(creature.roomId, atDen
        ? `${cap(tmpl.name)} works ${g.name} loose and lets it fall on the pile.`
        : `A lashing gives somewhere in the load, and ${g.name} drops from ${tmpl.name} into the dark.`,
        undefined, false);
    }
    z.roomSound(creature.roomId, atDen
      ? "Something is set down {dir}, onto a heap of other things."
      : "Something falls and rings on stone {dir}, and whatever dropped it walks on.", undefined, undefined, false, { mob: creature.templateId, act: "metal" });
    z.refreshRoomCtx(creature.roomId);
  }

  // THE HOARDER GOES THE OTHER WAY (rome, 2026-08-01: "when he hears noise he
  // runs away from it"). Everything else in the deep comes to LOOK at a noise —
  // creatureNoise makes the idle curious and walks them toward it. This one
  // wants no part of whatever is making that sound: it marks the room and
  // shuffles off, and keeps clear of it for HOARD_SPOOK_MS.
  //
  // Two useful things fall out of that for free. It never joins a fight it
  // could not win anyway (2-4 damage), so hunting it stays a decision rather
  // than an ambush. And because it flees noise, the loot it scatters drifts
  // AWAY from wherever the fighting is — you find its leavings in the quiet
  // parts of the deep, which is exactly where nobody was looking.
  //
  // Handles both the room it's standing in and the rooms next door: a thing
  // that fled the racket next door but stood in the racket itself would read as
  // deaf. Its den stays exempt from the shunning by the ordinary avoids law —
  // everything may always go home.
// WHAT RUNS FROM A NOISE, RATHER THAN TOWARD IT (was hoardersSpook; widened to
// the RUNNERS 2026-08-02 — rome: "why is a deer jumping in fights? they should
// be running away when they hear noise").
//
// The hoarder already had this exactly right and it was written for one
// creature. A deer and a hoarder want the same thing from a din two rooms away:
// to be somewhere else. So a runner now marks the source as a room to AVOID and
// moves off soon, instead of being one of the "good majority" whose ears prick
// up in creatureNoise.
export function spookFromNoise(z: ZoneDO, sourceRoomId: string, now: number): void {
    const world = z.world;
    if (!world) return;
    for (const c of z.creatures.values()) {
      if (!(HOARDERS.has(c.templateId) || shiesNoise(c.templateId)) || c.target) continue;
      const here = c.roomId === sourceRoomId;
      const adjacent = !here && (world.exits.get(c.roomId) ?? []).some(
        (e) => e.to_room === sourceRoomId && (!e.key_item || z.openDoors.has(`${c.roomId}:${e.dir}`)),
      );
      if (!here && !adjacent) continue;
      c.avoids = [
        ...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== sourceRoomId),
        { roomId: sourceRoomId, until: now + HOARD_SPOOK_MS },
      ];
      c.eyeing = undefined; // whatever it was nosing at, it isn't finishing that now
      c.eyeingAt = undefined;
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(2000, 6000));
    }
  }

  // The dead stay dead — but the dungeon refills. When a population is below
  // its cap, a migrant is already on its way; it arrives here.
// How far each room is from the nearest gate, walking through open ways only.
// A room behind a keyed door has no entry, so nothing is ever homed behind one,
// EXCEPT THE DEEP (2026-11-17): the whole deep lies behind the deep-heart door, so
// measured from the gates it had no rooms and nothing there ever drew a home. The
// deep's animals were born behind that door; it is the wanderer's lock, not theirs.
const gateSteps = new WeakMap<object, Map<string, number>>();
function stepsFromGates(world: NonNullable<ZoneDO["world"]>): Map<string, number> {
  let dist = gateSteps.get(world);
  if (dist) return dist;
  dist = new Map();
  const queue = [...world.entryRooms];
  for (const g of queue) dist.set(g, 0);
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    for (const e of world.exits.get(at) ?? []) {
      if ((e.key_item && e.key_item !== DEEP_HEART) || dist.has(e.to_room)) continue;
      dist.set(e.to_room, dist.get(at)! + 1);
      queue.push(e.to_room);
    }
  }
  gateSteps.set(world, dist);
  return dist;
}

// Every room a roaming line may call home: its own living region (LIVING_REGIONS)
// within the reach of its own rows, off the gates, the hideaways and, on the
// mountain, the drake's ground, on the kind of ground it belongs on
// (mountain-ground.ts, crossing-ground.ts).
export function livingHomes(z: ZoneDO, templateId: string, inRegion?: string): string[] {
  // the region asked for: a line can live in more than one (the goat, mountain and road)
  const region = inRegion ?? roamsIn(templateId) ?? "mountain";
  const world = z.world!;
  const dist = stepsFromGates(world);
  let near = Infinity;
  for (const s of world.mobSpawns) {
    if (s.template_id !== templateId || z.regionOf(s.room_id) !== region) continue;
    const d = dist.get(s.room_id);
    if (d === undefined) continue;
    if (d < near) near = d;
  }
  // RARE BLOOD WITH NO ROWS OF ITS OWN (2026-12-01): the dire hyena lost its one row
  // (mig 399) and is only born among the grave hyenas now, so it drew no home at all
  // and never moved house. It reads the rows of the line it is born on.
  const base = z.variantBase?.get(templateId);
  if (near === Infinity && base) for (const s of world.mobSpawns) {
    if (s.template_id !== base || z.regionOf(s.room_id) !== region) continue;
    const d = dist.get(s.room_id);
    if (d !== undefined && d < near) near = d;
  }
  near = Math.min(near, groupOf(templateId, region)?.near ?? near);
  // THE TERRITORY IS OPEN (rome, 2026-11-09: everything gathered on the high bone
  // ground and the top stood empty). Tier five took no homes, so the crag and bone
  // animals were squeezed onto the five bone rooms below it; only the summit is shut.
  // In the deep the kings' own rooms stay theirs: nothing draws a home where the
  // Forgotten King sits or where the drowned hulk lies (KINGS_ROOMS_DEEP).
  const barred = new Set(region === "mountain" ? MOUNTAIN_QUARTER_ROOMS.summit ?? [] : region === "deep" ? KINGS_ROOMS_DEEP : []);
  const homes: string[] = [];
  world.rooms.forEach((_, r) => {
    const d = dist.get(r);
    // NO CEILING (rome, 2026-11-08: every goat and hind lived low). A home was held
    // between the nearest and the furthest of the line's spawn rows, so nothing
    // ever lived higher than its highest row; now only the nearest bounds it, and
    // the ground and the food decide the rest. A goat counts the crags it browses.
    if (d !== undefined && d >= near && z.regionOf(r) === region
      && !world.entryRooms.has(r) && !world.safeRooms.has(r) && !barred.has(r) && settlesOn(templateId, r)
      && (!SETTLES_BY_GRAZING.has(templateId) || [...z.nearby(r, ROUND_RANGE).keys()].some((n) => SURFACE_FORAGE.has(n) || (BROWSERS.has(templateId) && CRAG_ROOMS.has(n))))
      && (!SETTLES_BY_SCRAPS.has(templateId) || [...z.nearby(r, ROUND_RANGE).keys()].some((n) => FORAGE_ROOMS.has(n)))) homes.push(r);
  });
  return homes;
}

// Where a creature of this line should wake. Normally its den — one of the
// rooms the spawn table gave it. For a ROAMING_DENS line the den is re-rolled
// across the whole band instead, so the road never has fixed addresses. Falls
// back to the given room if the band somehow yields nothing.
export function rollDen(z: ZoneDO, templateId: string, fallback: string): string {
  const world = z.world!;
  // THE SANCTUARY LAW, APPLIED AT THE DOOR (2026-08-20). A spawn row whose
  // home is a hideaway (is_safe) never gets its creature there — the world's
  // promise is that nothing lives in the boltholes, and the seeder used to
  // trust the table blindly. That let invisible rooted lurkers be seeded INTO
  // the fern pit and the under-roots (mig 250 moved the rows; this is the
  // fence so no future row can slip again). The creature wakes one room out,
  // on open ground in its own band, preferring a neighbour of the bolthole.
  if (world.safeRooms.has(fallback)) {
    const band = z.regionOf(fallback);
    const ok = (r: string) => world.rooms.has(r) && !world.safeRooms.has(r) && !world.entryRooms.has(r);
    const neighbours = (world.exits.get(fallback) ?? []).map((e) => e.to_room).filter(ok);
    const sameBand = neighbours.filter((r) => z.regionOf(r) === band);
    const pick = (sameBand.length ? sameBand : neighbours);
    if (pick.length) return pick[randInt(0, pick.length - 1)];
    const anywhere = [...world.rooms.keys()].filter((r) => ok(r) && z.regionOf(r) === band);
    if (anywhere.length) return anywhere[randInt(0, anywhere.length - 1)];
  }
  if (roamsIn(templateId, z.regionOf(fallback)) && !tiedHome(templateId, fallback) && !BROODERS.has(templateId)) {
    const pool = livingHomes(z, templateId, z.regionOf(fallback));
    return pool.length ? pool[randInt(0, pool.length - 1)] : fallback;
  }
  if (!roamsDens(templateId, z.regionOf(fallback))) return fallback;
  const bands = new Set(
    world.mobSpawns.filter((s) => s.template_id === templateId).map((s) => z.regionOf(s.room_id)).filter((b) => roamsDens(templateId, b)),
  );
  const pool = [...world.rooms.keys()].filter((r) =>
    bands.has(z.regionOf(r)) && !world.entryRooms.has(r) && !world.safeRooms.has(r));
  return pool.length ? pool[randInt(0, pool.length - 1)] : fallback;
}

export function scheduleArrivals(z: ZoneDO, now: number): herds.Standing {
    const world = z.world!;
    const { capOf: caps, capsBand } = herds.spawnCounts(z);
    const shut = lamps.barred(z); // the parts of Godleave nobody gets up in just now: neither their places nor who is left of them count
    // Timers count a creature where it stands, herds where it lives. One sweep
    // reads both (herds.count); these are the ones no timer counts.
    const standing = herds.count(z, (c) => {
      if (shut && goodleave.isTownsman(c.templateId) && shut(c.home ?? c.roomId)) return false;
      // A variant with its own den rows (the seeded brood-mother, the grounds'
      // fleet-rats) counts against ITS cap; only rolled promotions fold into
      // the base line. Folding everything made the designed mother invisible
      // to her own cap — the warren minted mothers forever.
      // A crab on the march is the sea's, not the shore's: the shore's own
      // crabs keep their count and their refill while the march is out.
      if (c.wild?.squat) return false; // nor is a man living in a lost farm one of those who come over the wall (steading.ts)
      return !c.marching;
    });
    const { timed: alive, timedBand: aliveBand } = standing;
    for (const [templateId, cap_] of caps) {
      // A herd breeds and drifts in on its own (herds.ts); it has no timer.
      if (herds.isHerd(world, templateId)) { z.arrivals.delete(templateId); continue; }
      // How many dens of this line are standing empty. A pending arrival has not
      // landed yet, so its den is still one of them — it is the one with a clock
      // on it, and the others are what that clock is racing.
      const short = cap_ - (shut ? lamps.fewer(z, templateId, shut) : 0) - (alive.get(templateId) ?? 0);
      if (short > 0) {
        const tmpl = world.mobTemplates.get(templateId)!;
        // Fodder refills faster the busier the zone; the boss keeps its clock.
        const factor = tmpl.is_boss
          ? MIGRATION_FACTOR
          : Math.max(MIGRATION_MIN_FACTOR, MIGRATION_FACTOR / Math.max(1, z.sessions.size));
        // ...and then the food web has its say: how long this den stays empty
        // depends on what is left to breed, or what is left to eat.
        //
        // EVERY EMPTY DEN RUNS ITS OWN CLOCK (rome, 2026-08-17: three days with
        // no deer in the wood). This map keeps ONE pending arrival per line, and
        // the wait was the wait for a SINGLE den — so thirty-five empty deer dens
        // refilled no faster than one did. A line cut to the bone was therefore
        // slowest to come back in the arithmetic AND queued single-file on top of
        // it: 300s * factor 10 * drag 3.92 is one deer every three hours and a
        // quarter, against a fed pack that takes each arrival as it walks in. The
        // wolves were doing exactly what they were built to do; the recovery side
        // was a trickle with a bottleneck in it.
        //
        // Each empty den pulls the wait DOWN, because they are filling at the
        // same time rather than in a queue. One pending arrival at a time still
        // holds: the queue is walked one fire at a time and re-measured after
        // each, so the shape of the recovery is in this divisor.
        //
        // THE DIVISOR IS THE ROOT OF THE SHORTFALL, NOT THE SHORTFALL (rome,
        // 2026-08-17, two hours after the first version went out and the wood was
        // already full of deer). Dividing by `short` outright treats thirty-five
        // empty dens as thirty-five independent clocks, which is arithmetically
        // the honest reading of "each den has its own timer" and is a faucet in
        // practice: a head every 5.6 minutes off the floor, the whole herd back
        // inside six hours. Nothing in a wood breeds like that, and worse, the two
        // sides of the web stopped being able to oscillate — deer filled in 6h and
        // the wolves needed 8.6h AFTER the deer were standing, so the system
        // slammed to prey-max and parked instead of swinging.
        //
        // The root keeps the principle — a gutted line still comes back faster
        // than a nearly-full one, which is the whole fix — and gives overhunting
        // the long tail the ecology has always claimed to have:
        //
        //     deer, cap 36:   first head 33 min · half back in 9h · full in 18h
        //     wolves, cap 19: first head 91 min · full in 24h
        //
        // A hunted-out wood is now most of a day of consequence rather than an
        // afternoon, and the wolves are close enough behind the deer that the loop
        // can actually turn over. Single-den lines and every boss are untouched:
        // `short` is 1 for them and so is its root.
        //
        // A PENDING TIMER IS RE-MEASURED, NEVER JUST LEFT (rome, 2026-08-17, an
        // hour after the change above went live and the wood still held one deer).
        // This map is PERSISTED, and the old guard skipped any line that already
        // had a timer — so a wait banked under the previous arithmetic survived
        // the deploy and the new arithmetic did not apply until it expired, which
        // for the deer was up to another three and a quarter hours. A shipped
        // change to the refill law that takes effect at some unknowable later
        // hour is not a shipped change.
        //
        // So the wait is recomputed against the world as it stands, and a timer
        // is pulled IN when the current reading is shorter. Only ever inward:
        // recomputing in both directions every beat would push the deadline
        // away as fast as it approached and nothing would ever arrive. That
        // makes this self-healing for the cases that matter — a retune, a long
        // offline stretch, a den emptied since the clock was set — and it can
        // only ever err toward the world refilling, never toward it stalling.
        const drag = ecologyDrag(z, templateId, caps, alive, capsBand, aliveBand);
        const wait = (tmpl.respawn_secs * 1000 * factor * drag) / Math.sqrt(short);
        const pending = z.arrivals.get(templateId);
        if (pending === undefined || pending > now + wait) z.arrivals.set(templateId, now + wait);
      }
    }
    return standing;
  }

/**
 * How much longer an empty den takes to fill, given the state of the food web.
 * 1 = no drag (a healthy line refilling normally); ECO_SLOWEST = the hardest
 * case. Never returns Infinity — a line can be driven down to a trickle but
 * never to nothing, which is the safety rail on a system that runs for days
 * unattended in the offline sim.
 */
function ecologyDrag(
  z: ZoneDO, templateId: string, caps: Map<string, number>, alive: Map<string, number>,
  capsBand: Map<string, Map<string, number>>, aliveBand: Map<string, Map<string, number>>,
): number {
  if (templateId === SUMMIT_BOSS) return drakeDrag(z, capsBand, aliveBand);
  if (!ECO_LINES.has(templateId) || HOLLOW.has(templateId)) return 1;
  const share = (line: string): number => {
    const cap = caps.get(line) ?? 0;
    return cap > 0 ? Math.min(1, (alive.get(line) ?? 0) / cap) : 1;
  };
  // A PREDATOR refills on what there is to eat: the standing stock of
  // everything it hunts, as a share of what this world can hold. No prey, no
  // wolves — they come back behind the game, not ahead of it.
  //
  // ON THE GROUND IT IS ACTUALLY STANDING ON (rome, 2026-08-15: the world was
  // down to one deer and the wolves would not let up). The rule was right and
  // the arithmetic was global, which quietly cancelled it. A grey wolf hunts
  // roe-deer, otter, hyena, and — because MIGRANTS lets it drift to the shore
  // and the migration gate will not send an animal where nothing can feed it —
  // wrack-crab, devil-crab and oystercatcher. Legitimate food, every one.
  //
  // But all nineteen wolves live in the WOOD, and migration fires under once an
  // hour across the entire world, so in practice not one of them is ever on the
  // beach. The old sum credited every wolf everywhere with all 22 head of shore
  // animals regardless: with the deer wiped to one, the wood's wolves still read
  // 38 of 73 head standing and refilled at drag 2.44 — barely half the penalty
  // they had earned — while the deer sat at 3.92 and got taken faster than they
  // could breed. The crabs were feeding the wolves on paper and the wood paid
  // for it.
  //
  // So the basket is now drawn from the bands the LIVING predators occupy. A
  // wolf that really does drift to the Crossing counts crabs, correctly, from
  // the moment it stands there; the ones in the wood count deer, and when the
  // deer are gone they stop coming back. Migration is untouched.
  const prey = PREYS_ON.get(templateId);
  if (prey?.size) {
    // Where this line actually is. With none alive, fall back to the ground it
    // is seeded on — a wiped-out predator is judged on its home range, not on
    // an empty set (which would read as "nowhere", and feed it nothing).
    const here = new Set<string>();
    aliveBand.get(templateId)?.forEach((n, band) => { if (n > 0) here.add(band); }); // a kept count holds bands it has left, at nought
    if (!here.size) for (const b of capsBand.get(templateId)?.keys() ?? []) here.add(b);
    let held = 0, room = 0;
    for (const line of prey) {
      const lineCaps = capsBand.get(line);
      if (!lineCaps) continue;
      const lineAlive = aliveBand.get(line);
      for (const band of here) {
        const cap = lineCaps.get(band) ?? 0;
        if (!cap) continue;
        room += cap;
        held += Math.min(cap, lineAlive?.get(band) ?? 0);
      }
    }
    if (room > 0) return 1 + (1 - held / room) * (ECO_SLOWEST - 1);
    // Its own ground holds nothing it eats: the slowest refill there is. Capped,
    // never stopped — the line still trickles back, which is the standing rail
    // that keeps the offline sim from emptying a band for good.
    if (here.size) return ECO_SLOWEST;
  }
  // PREY breeds from what survived. A line cut to the bone is slow to come
  // back; one barely touched refills at its own pace. This is what gives
  // overhunting a tail longer than the afternoon that caused it.
  return 1 + (1 - share(templateId)) * (ECO_SLOWEST - 1);
}

/** THE DRAKE COMES BACK ON WHAT IT EATS (rome, 2026-12-06). It was a fixed 20
 *  hours. Now it is the hunters' rule, on its own table: everything it would
 *  stoop on (drakeEats, people aside) over every country it flies, standing
 *  against what those countries hold. A world as it usually is (two thirds
 *  standing) brings it back in about 10 hours; a full one in 5, a bare one 20. */
function drakeDrag(z: ZoneDO, capsBand: Map<string, Map<string, number>>, aliveBand: Map<string, Map<string, number>>): number {
  let held = 0, room = 0;
  for (const [line, byBand] of capsBand) {
    if (LIVING_PEOPLE.has(line) || !drakeEats(z, line, false)) continue;
    for (const band of DRAKE_FLIES) {
      const cap_ = byBand.get(band) ?? 0;
      if (!cap_) continue;
      room += cap_;
      held += Math.min(cap_, aliveBand.get(line)?.get(band) ?? 0);
    }
  }
  return room > 0 ? 1 + (1 - held / room) * (ECO_SLOWEST - 1) : ECO_SLOWEST;
}

/**
 * Makes one body of a line and puts it in the world: a roaming line takes fresh
 * ground, the rare blood is rolled, and a walker surfaces at the mouth nearest
 * its den and walks home. `startRoom` is for a body that begins somewhere it
 * was not born to — a herd's young, beside a living herd-mate (herds.ts).
 * `homeFixed` keeps the home the caller chose (a herd places its own, inside
 * its region) instead of letting a roaming line re-roll it across them all.
 * The caller owns every cap check and every announcement.
 */
export function mintCreature(z: ZoneDO, baseTmpl: MobTemplate, home: string, now: number, startRoom?: string, homeFixed = false): Creature {
  const world = z.world!;
  // A roaming line ignores its den rows entirely and takes fresh ground.
  if (!homeFixed) home = rollDen(z, baseTmpl.id, home);
  // Rare blood, rolled with the den known: what refills the ground is
  // usually the ordinary version, once in a while the mean cousin — and a
  // brood promotion only lands on a vacant nest of her line.
  const tmpl = rollBloodline(z, baseTmpl, home);
  home = bloodlineHome(z, tmpl, home);
  // Migration is a walk, not a materialization: a walker surfaces at the
  // dark mouth nearest its den and makes its way in (territory homing does
  // the walking). The sessile — mothers, the drowned — and the boss simply
  // are where they live. A DEEP den only ever refills through a DEEP mouth:
  // roomDist ignores the sealed descent, so a surface mouth could read
  // "nearest" to a deep home — and the migrant would strand above the
  // locked door forever, milling around the hall wing (rome's wight flood,
  // 2026-07-10). The deep is below the mouths; its things crawl up from
  // further down, never in through the front door.
  const hole = ratHole(tmpl.id, home); // one that lives behind a gate comes up inside it (north-rats.ts)
  let roomId = hole ?? home;
  if (!hole && !tmpl.is_boss && !BROODERS.has(tmpl.id) && !DROWNERS.has(tmpl.id) && !SENTINELS.has(tmpl.id) && !ROOTED.has(tmpl.id)) {
    const deepHome = DEEP_ROOMS.has(home);
    let bestD = Number.POSITIVE_INFINITY;
    for (const m of MOUTHS) {
      if (!world.rooms.has(m) || DEEP_ROOMS.has(m) !== deepHome) continue;
      const d = z.roomDist(m, home);
      if (d < bestD) { bestD = d; roomId = m; }
    }
  }
  const traits = rollMobTraits(tmpl, z.regionOf(home) === "cave");
  const creature: Creature = {
    id: uuid(),
    templateId: tmpl.id,
    roomId,
    hp: Math.max(1, Math.round(tmpl.max_hp * mobHpMult(traits))),
    hunger: randInt(HUNGRY_AT - 20, HUNGRY_AT + 20), // travel works up an appetite
    grudges: [],
    // A fresh migrant starts its walk in promptly; the settled keep their idle clock.
    nextWanderAt: now + (roomId === home ? randInt(WANDER_MIN_MS, WANDER_MAX_MS) : randInt(4000, 15_000)),
    target: null,
    carries: z.rollCarry(tmpl),
    hidden: LURKERS.has(tmpl.id) || undefined,
    home,
    traits: traits.length ? traits : undefined,
    manHunter: bornManHunter(tmpl.id, now),
  };
  z.creatures.set(creature.id, creature);
  z.noteCreaturesChanged();
  if (startRoom && world.rooms.has(startRoom) && !ROOTED.has(tmpl.id)) { // what never walks begins where it lives
    creature.roomId = startRoom;
    creature.nextWanderAt = now + randInt(4000, 15_000);
  }
  return creature;
}

export function applyArrivals(z: ZoneDO, now: number, silent: boolean): void {
    const world = z.world!;
    // The ceiling, and what is standing under it — see the guard in the loop.
    // Built once and only when something is actually due, so a tick with no
    // arrival pays nothing for this.
    let capOf: Map<string, number> | null = null;
    let standing: Map<string, number> | null = null;
    // Per LINE: how many rows each room was written for, and how many bodies are
    // currently homed to it. Both built once, in the walks above.
    let rowsBy: Map<string, Map<string, number>> | null = null;
    const homedBy = new Map<string, Map<string, number>>();
    const homedBand = new Map<string, Map<string, number>>(); // line -> region of home -> bodies
    let shut: ReturnType<typeof lamps.barred> = null; // Godleave's held parts (goodleave-lamps.ts), asked when something is due
    const tallies = (): void => {
      if (capOf) return;
      capOf = new Map();
      shut = lamps.barred(z);
      for (const s of world.mobSpawns) if (!shut?.(s.room_id)) capOf.set(s.template_id, (capOf.get(s.template_id) ?? 0) + 1);
      standing = new Map();
      for (const c of z.creatures.values()) {
        if (c.wild?.squat) continue; // over and above the count (steading.ts)
        if (shut && goodleave.isTownsman(c.templateId) && shut(c.home ?? c.roomId)) continue;
        const line = capOf.has(c.templateId) ? c.templateId : (z.variantBase.get(c.templateId) ?? c.templateId);
        standing.set(line, (standing.get(line) ?? 0) + 1);
        // ...and WHERE that line's bodies are homed, for the per-room ceiling
        // below. Built in the same walk: this used to be a fresh scan of every
        // creature AND every spawn row per arrival, and with 692 rows over 90
        // lines a tick that owed several bodies paid for it in wall time.
        const at = c.home ?? c.roomId;
        let m = homedBy!.get(line);
        if (!m) { m = new Map(); homedBy!.set(line, m); }
        m.set(at, (m.get(at) ?? 0) + 1);
        const band = z.regionOf(at);
        let b = homedBand.get(line);
        if (!b) { b = new Map(); homedBand.set(line, b); }
        b.set(band, (b.get(band) ?? 0) + 1);
      }
      rowsBy = new Map();
      for (const sp of world.mobSpawns) {
        let m = rowsBy.get(sp.template_id);
        if (!m) { m = new Map(); rowsBy.set(sp.template_id, m); }
        m.set(sp.room_id, (m.get(sp.room_id) ?? 0) + 1);
      }
    };
    for (const [templateId, at] of z.arrivals) {
      if (at > now) continue;
      z.arrivals.delete(templateId);
      const baseTmpl = world.mobTemplates.get(templateId);
      if (!baseTmpl || herds.isHerd(world, templateId)) continue; // a timer banked before the herds came is void
      // THE CEILING IS CHECKED WHERE THE BODY IS MADE (rome, 2026-08-17, eleven
      // "something heavy settles back onto ground it has always kept" in a row).
      // This is the only place in the game that mints a creature, and it trusted
      // the timer absolutely: due means spawn, whatever is already standing.
      // scheduleArrivals guards the SCHEDULING side and nothing guarded this one,
      // so any path that ever put a second timer on a line — a double schedule, a
      // stale timer persisted through a deploy, a re-entrant tick — minted a real
      // extra body, and for a cap-of-one boss that is a second Woodward and a
      // second announcement to the whole surface.
      //
      // Counted the same way scheduleArrivals counts, which is the point: a
      // variant with its own spawn rows is its own line, and a rolled promotion
      // folds into the base. Anything else would let a promoted body slip the cap
      // it was promoted out of. The load-time cull (creatureCull) has always
      // repaired an over-cap world on the next wake; this stops it happening.
      //
      // The two tallies are built ONCE per call, above the loop, and not per
      // arrival — this is the DO's tick thread, and a nested walk of every
      // creature against every spawn row is exactly the shape of thing that
      // stalls a single-threaded world.
      tallies();
      if ((standing!.get(templateId) ?? 0) >= (capOf!.get(templateId) ?? 0)) continue;
      const taken = templateId === BRIDGE_HOLDER && bridgeHold.held(z); // somebody else has his bridge: he comes up the road for it (bridge-hold.ts)
      if (taken && !bridgeHold.mayCome(z)) { z.arrivals.set(templateId, now + 5 * 60_000); continue; }
      // Migrants respect the threshold too: nothing ordinary arrives AT a
      // gate (same rule as wandering), or a rat could materialize on top
      // of a respawn. Boss homes are wherever they are.
      let homes = world.mobSpawns.filter((s) => s.template_id === templateId && !shut?.(s.room_id)).map((s) => s.room_id);
      if (!baseTmpl.is_boss) {
        const inner = homes.filter((r) => !world.entryRooms.has(r));
        if (inner.length) homes = inner;
      }
      // One mother to a room: a nest with two fountains is a meat grinder. Steer
      // a respawning designed mother to a nest that hasn't already got one (fall
      // back to her homes if every nest is taken).
      if (BROODERS.has(baseTmpl.id)) {
        const taken = new Set<string>();
        for (const c of z.creatures.values()) {
          if (c.templateId === baseTmpl.id) taken.add(c.roomId);
        }
        const open = homes.filter((r) => !taken.has(r));
        if (open.length) homes = open;
      } else {
        // AND NO ROOM HOLDS MORE THAN IT WAS WRITTEN TO HOLD (rome, 2026-08-22,
        // standing in front of six birds on a ledge built for three).
        //
        // The cap is per LINE across the whole world, and the home above is
        // picked at RANDOM from that line's rows — so a room holding two of a
        // line's four rows wins the roll half the time. For anything that walks
        // that evens out; for a nest-bound bird it never does, because nothing
        // ever wanders back out. Kill the ledge a few times and the world's
        // whole supply accumulates in whichever room the dice favoured, standing
        // there for good. The Nest Shelf is written for two vultures and one
        // holder and had four and two.
        //
        // So a room's OWN row count is its ceiling: prefer homes that are not
        // already full. Falls back to the whole list if every one of them is —
        // the body is owed and must land somewhere. (Bodies are counted by the
        // home they were given, not where they happen to be standing, or a
        // hunter three rooms out on an errand would read as a free slot.)
        const rows = rowsBy!.get(templateId) ?? new Map<string, number>();
        const homed = homedBy.get(templateId) ?? new Map<string, number>();
        // A LIVING REGION'S LINE IS SHORT BY REGION, NOT BY ROOM (2026-11-17: the wood held
        // eighteen ravens on eight rows). Its homes are drawn away from its rows, so nearly
        // every row read as empty and a raven killed on the mountain came back in the wood,
        // over the wood's count. It lands only in a region holding fewer than its rows there,
        // counted by where each lives, as the herds already refill (herds.ts).
        if (roamsIn(templateId)) {
          const inBand = new Map<string, number>();
          for (const [r, n] of rows) inBand.set(z.regionOf(r), (inBand.get(z.regionOf(r)) ?? 0) + n);
          const living = homedBand.get(templateId) ?? new Map<string, number>();
          const short = homes.filter((r) => (living.get(z.regionOf(r)) ?? 0) < (inBand.get(z.regionOf(r)) ?? 0));
          if (!short.length) continue; // every region it lives in is full: nothing is owed anywhere
          homes = short;
        } else {
          const open = homes.filter((r) => (homed.get(r) ?? 0) < (rows.get(r) ?? 1));
          if (open.length) homes = open;
        }
      }
      const places = tollmen.openHomes(z, templateId, world.mobSpawns.filter((s) => s.template_id === templateId).map((s) => s.room_id));
      if (places) {
        if (!places.length) continue; // his men wait for him (tollmen.ts)
        homes = places;
      }
      let home = homes[randInt(0, Math.max(0, homes.length - 1))] ?? world.entryRoom;
      const creature = mintCreature(z, baseTmpl, home, now, taken ? bridgeHold.COMES_FROM : undefined);
      markArrived(creature, now); // come onto the map: seen before it is rushed
      const tmpl = world.mobTemplates.get(creature.templateId)!;
      const roomId = creature.roomId;
      home = creature.home!;
      standing!.set(templateId, (standing!.get(templateId) ?? 0) + 1); // this call's own tally stays true
      // ...and so does the per-room one, or two arrivals in one tick would both
      // read the same room as open and both land in it.
      {
        let m = homedBy.get(templateId);
        if (!m) { m = new Map(); homedBy.set(templateId, m); }
        m.set(home, (m.get(home) ?? 0) + 1);
        let b = homedBand.get(templateId);
        if (!b) { b = new Map(); homedBand.set(templateId, b); }
        b.set(z.regionOf(home), (b.get(z.regionOf(home)) ?? 0) + 1);
      }
      if (tmpl.id === BRIDGE_HOLDER) {
        tollmen.cameBack(z, now, taken ? bridgeHold.COMES_FROM : undefined);
        if (taken) bridgeHold.setsOut(z);
        else if (!silent) z.roomFeedBands(new Set(["north"]), "Down at the river somebody is knocking a post in, and somebody else laughs. The bridge has a holder again.", undefined, false, "thud");
        z.refreshRoomCtx(roomId);
      } else if (tmpl.id === HUNTSMAN) {
        if (!silent) z.roomFeedBands(new Set(["north"]), "Somebody under the trees tries a horn, twice, to see whether it still blows. It does.", undefined, false, "thud");
        z.refreshRoomCtx(roomId);
      } else if (tmpl.id === STANDER) {
        if (!silent) z.roomFeedBands(new Set(["north"]), "Up on the hill beyond the tarns there are as many stones as there were.", undefined, false);
        z.refreshRoomCtx(roomId);
      } else if (tmpl.id === ALDERMAN) { // told in his own town and nowhere else
        if (!silent) z.roomFeedBands(new Set(["goodleave"]), "Up on the High Floor nailed boots walk out to the middle of the deck and stop, and the lead creaks under them. The town is closed.", undefined, false, "thud");
        z.refreshRoomCtx(roomId);
      } else if (tmpl.is_boss) {
        // What lives behind the black door has reformed — and the door knows.
        let closedDoor = false;
        for (const [rid, exits] of world.exits) {
          for (const e of exits) {
            if (e.to_room !== roomId || !e.key_item) continue;
            const key = `${rid}:${e.dir}`;
            if (z.openDoors.delete(key)) closedDoor = true;
            z.doorCloseAt.delete(key);
          }
        }
        // The black door is a fortress thing; the wood's keeper reforming under
        // the trees is not something the deep announces (see roomFeedBands).
        if (!silent && (closedDoor || SURFACE_BANDS.has(z.regionOf(roomId)))) {
          const bands = SURFACE_BANDS.has(z.regionOf(roomId)) ? SURFACE_BANDS : FORTRESS_BANDS;
          z.roomFeedBands(bands, SURFACE_BANDS.has(z.regionOf(roomId))
            ? "Out west, something heavy settles back onto ground it has always kept."
            : "Deep below, iron grinds shut. Something remembers its shape.",
            undefined, false, SURFACE_BANDS.has(z.regionOf(roomId)) ? "thud" : "grind"); // a boss line: never by the gatehouse fire
        }
      } else if (goodleave.comesUnseen(creature)) {
        z.refreshRoomCtx(roomId); // one more lying among the dead (goodleave.ts)
      } else if (!silent) {
        z.roomFeed(roomId, `${cap(tmpl.name)} creeps out of the dark.`, undefined, false);
        z.roomSound(roomId, "Something stirs {dir}.", undefined, undefined, false, { act: "rustle" });
        z.refreshRoomCtx(roomId);
      }
    }
  }

  // The deep coughs one of its own up through the cracks. Called on a slow clock
  // while the deep door is SEALED (the tick gates it): the world mints the
  // corpse-key by surfacing a mobile deep-dweller into the shallows, where a
  // player can kill it and cut its still-cold heart. One at a time — if something's
  // already up, we wait. If no mobile deep-kin is alive right now, we simply try
  // again next interval (arrivals keep the deep stocked, so it's never a soft-lock).
export function surfaceDeepKin(z: ZoneDO, now: number): boolean {
    const world = z.world!;
    // One horror up at a time — but an unkilled one can't hold the door forever.
    // It can't walk home (the descent is sealed against it too), so a surfaced
    // dweller nobody harvests slinks back down the way it came after a while,
    // heart and all, freeing the next surfacing. No more soft-locked key, no
    // more deep-kin squatting the shallows.
    for (const c of z.creatures.values()) {
      if (!c.surfaced) continue;
      if (now - (c.surfacedAt ?? now) < SURFACED_STALE_MS) return false;
      const t = world.mobTemplates.get(c.templateId)!;
      z.roomFeed(c.roomId, `${cap(t.name)} finds its crack in the floor and drags itself back down into the dark, taking its cold heart with it.`, undefined, false);
      c.roomId = c.home && world.rooms.has(c.home) ? c.home : c.roomId;
      z.noteCreaturesChanged();
      c.surfaced = false;
      c.surfacedAt = undefined;
      c.target = null;
      return false; // the deep takes a beat before it coughs up the next
    }
    const candidates = [...z.creatures.values()].filter((c) => SURFACERS.has(c.templateId) && !c.surfaced);
    if (candidates.length === 0) return false;
    const rooms = SURFACE_ROOMS.filter((r) => world.rooms.has(r));
    if (rooms.length === 0) return false;
    const c = candidates[randInt(0, candidates.length - 1)];
    const dest = rooms[randInt(0, rooms.length - 1)];
    const tmpl = world.mobTemplates.get(c.templateId)!;
    c.roomId = dest;
    markArrived(c, now);
    z.noteCreaturesChanged();
    c.surfaced = true;
    c.surfacedAt = now;
    c.hidden = false;   // it's up in the open, filth-streaked and desperate — no lurking
    c.target = null;
    c.nextWanderAt = now + randInt(WANDER_MIN_MS, WANDER_MAX_MS);
    z.roomFeed(dest, `${cap(tmpl.name)} drags itself up out of a black crack in the floor, streaming filth — something that belongs to the deep, thrown up into the light. Cut the heart from it while it's cold.`);
    z.roomSound(dest, "Something scrabbles up out of the dark {dir}, wet and wrong.", undefined, undefined, false, { act: "scurry" });
    z.refreshRoomCtx(dest);
    return true;
  }

  // ---------------------------------------------------------------------------
  // THE SUMMIT (mig 236/237). The three things the drake does that no row in a
  // table could express. Called once per creature beat from the tick, BEFORE the
  // ordinary round, and it returns true when it has spent the beat — a drawn
  // breath and a body in the air are both things that happen INSTEAD of a swing,
  // not as well as one.
  //
  // Everything here is arranged so the player is never hit by something they
  // were not told about first: the breath is announced a full beat and a half
  // ahead, in the room and to every person in it, and the room has one exit.
export async function drakeBeat(z: ZoneDO, creature: Creature, tmpl: MobTemplate, now: number): Promise<boolean> {
    // SUMMIT_BOSSES, not SUMMIT_BOSS: the pale drake (mig 247) is a second
    // individual on the same summit and it gets the arc, the breath and the air
    // or it is not a drake at all.
    if (!SUMMIT_BOSSES.has(creature.templateId)) return false;
    // AWAY FROM THE SUMMIT IT IS NOT THE SUMMIT (2026-12-10): the bowl, the rock and
    // the way out west are the ring's; down afield the words are the room's own.
    const afield = drakeAfield(creature) !== undefined;
    // ---- the breath lands ----
    if (creature.breathAt !== undefined && now >= creature.breathAt) {
      exhaustion.creatureAttempt(creature, now);
      creature.breathAt = undefined;
      creature.nextBreathAt = now + DRAKE_BREATH_EVERY_MS;
      z.roomFeed(creature.roomId, afield ? `${cap(tmpl.name)} lets it go, and the whole room goes white.` : `${cap(tmpl.name)} lets it go, and the whole bowl of the summit goes white.`);
      z.roomSound(creature.roomId, "A sound like a sail taking wind, very large, {dir}.", undefined, undefined, false, { mob: creature.templateId, act: "bigwings" });
      for (const s of [...z.sessions.values()]) {
        if (s.roomId !== creature.roomId || s.hp <= 0 || !z.reachable(s)) continue;
        // ARMOR THINS IT AND NOTHING STOPS IT. Heat, not a curse — so the same
        // mitigation every blow gets (armor, the defender's stance, and the
        // drake's own wounded state — a near-dead animal breathes weak), and
        // then it is on you. Deliberately NOT gated on canLandBlow: the dogpile
        // cap exists so a crowd cannot be executed by a press of bodies, and
        // this is one event from one animal that does not care how many of you
        // there are. The telegraph is the fairness, not the cap.
        const raw = exhaustion.creatureDamage(creature, randInt(DRAKE_BREATH_MIN, DRAKE_BREATH_MAX));
        const hurtDrake = creature.hp < tmpl.max_hp * WOUNDED_FRACTION;
        const dmg = Math.max(1, Math.round(
          Math.round(raw * ARMOR_K / (z.equippedArmor(s) + ARMOR_K))
          * STANCE[s.stance].def * (hurtDrake ? WOUNDED_DMG_MULT : 1)));
        s.hp -= dmg;
        legendary.notOut(z, s, now);
        z.send(s, `The heat comes over you for ${dmg}. There was nowhere in this room to be. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin big");
        z.sendStatus(s);
        if (s.hp <= 0) await z.onPlayerDeath(s, tmpl);
      }
      z.refreshRoomCtx(creature.roomId);
      return true;
    }

    // ---- it is holding one ----
    // A drawn breath COSTS IT THE BEAT. That is the trade the wind-up is: for
    // one and a half beats it is not swinging at anybody, which is the window
    // you either spend running for the west door or spend hitting it for free.
    // Sits above the air deliberately — without it the fall-through would let
    // the animal launch mid-draw, and (worse) take an ordinary swing while the
    // room had been told it was busy drawing.
    if (creature.breathAt !== undefined) { exhaustion.creatureAttempt(creature, now); return true; }

    // ---- the air ----
    // ORDER MATTERS HERE, and it is the one thing in this function that was
    // wrong first time: the breath used to be tested before the air, so a drawn
    // breath could start while the animal was already up, the hold-branch would
    // eat the beats, and the airborne window would expire unnoticed — three
    // beats off the ground delivering ONE dive instead of three. Traced on the
    // state machine before it ever ran live. The air is the more exclusive
    // state, so the air is asked first, and it does not breathe from up there.
    if (creature.airborneUntil !== undefined && now < creature.airborneUntil) {
      exhaustion.creatureAttempt(creature, now);
      // It is up. It takes somebody on the way through and there is nothing to
      // swing at — see the melee refusal in zone.ts, and the throw that still
      // reaches it, which is the whole answer to this window.
      const here = [...z.sessions.values()].filter((s) => s.roomId === creature.roomId && s.hp > 0 && z.reachable(s));
      if (!here.length) return true; // everyone left or died under it — it is circling an empty bowl
      const mark = here[randInt(0, here.length - 1)];
      const raw = exhaustion.creatureDamage(creature, randInt(DRAKE_DIVE_MIN, DRAKE_DIVE_MAX));
      // Same pipeline as the breath: armor, stance, and the wounded drake.
      const hurtDrake = creature.hp < tmpl.max_hp * WOUNDED_FRACTION;
      const dmg = Math.max(1, Math.round(
        Math.round(raw * ARMOR_K / (z.equippedArmor(mark) + ARMOR_K))
        * STANCE[mark.stance].def * (hurtDrake ? WOUNDED_DMG_MULT : 1)));
      mark.hp -= dmg;
      legendary.notOut(z, mark, now);
      z.send(mark, `It comes through low and you are on the ground before you hear it, for ${dmg}. [${hpLabel(mark.hp, mark.maxHp)}]`, "dmgin big");
      z.sendStatus(mark);
      if (mark.hp <= 0) await z.onPlayerDeath(mark, tmpl);
      return true;
    }
    if (creature.airborneUntil !== undefined) {
      exhaustion.creatureAttempt(creature, now);
      creature.airborneUntil = undefined;
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} comes down on the ${afield ? "ground" : "rock"} hard enough to feel through your boots, and turns round.`);
      z.refreshRoomCtx(creature.roomId);
      return true;
    }
    if (creature.hp <= tmpl.max_hp * DRAKE_AIR_AT && now >= (creature.nextAirAt ?? 0) && creature.target) {
      creature.airborneUntil = now + DRAKE_AIR_MS;
      creature.nextAirAt = now + DRAKE_AIR_EVERY_MS;
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} opens out and goes up, and takes the light with it. Nothing you are holding reaches it now.`);
      z.creatureNoise(creature.roomId);
      exhaustion.creatureAttempt(creature, now);
      return true;
    }

    // ---- it draws ----
    if (creature.breathAt === undefined && (creature.phase ?? 0) >= 1
        && now >= (creature.nextBreathAt ?? 0) && creature.target) {
      creature.breathAt = now + DRAKE_WINDUP_MS;
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} plants its feet, and draws a breath that goes on far too long.${afield ? "" : " (the way out is west)"}`);
      z.creatureNoise(creature.roomId);
      exhaustion.creatureAttempt(creature, now);
      return true;
    }
    return false;
  }

  /** Is the summit's animal off the ground right now? Nothing swung reaches it. */
export function airborne(creature: Creature, now = Date.now()): boolean {
    return creature.airborneUntil !== undefined && now < creature.airborneUntil;
  }

// ---------------------------------------------------------------------------
// THE PASSAGE. The design ruling and the geography are in zone-data above
// DRAKE_RANGE; this is the machine. Called once a tick from the spine, not per
// creature, because it is one animal doing one thing to the whole world.
//
// OFF THE MAP IS THE WHOLE TRICK. While `aloft` is set, creaturesInRoom skips
// the creature — so the bowl is genuinely empty to the room description, to the
// chips, to targeting, to every count the ecology takes. One filter, one place,
// and nothing else in the game had to learn a new state. The creature is still
// in z.creatures (it must be: this function is what brings it home), which is
// exactly why the only paths that may read it directly are the ones below.

/**
 * A wanderer with sky over them, in this band, watching it go by. `except` is
 * the room that is getting the close-up instead — the ring it lifts out of, the
 * room the stoop happens in — so nobody is told the same thing twice, once from
 * underneath it and once from a mile off.
 */
function skySight(z: ZoneDO, band: string, text: string, except?: string): void {
  for (const s of z.sessions.values()) {
    if (s.roomId === except) continue;
    if (drakeSky(z.regionOf(s.roomId)) !== band || !OUTDOOR_ROOMS.has(s.roomId)) continue;
    if (z.outOfWorld(s) || z.shelteredInDen(s.pubkey)) continue;
    z.send(s, text, "evt");
  }
}

function overhead(z: ZoneDO, band: string, west: boolean, home: string): void {
  const line = DRAKE_OVER[band];
  if (line) skySight(z, band, line.replace("{way}", west ? "west" : "east"), home);
}

// WHAT IT TAKES. Not a template list — those rot the moment a region ships —
// but the ecology's own answer to "is this an animal": it has a FAMILY. That
// excludes the provisioned men, the sentinels and the Gaunt (mobFamily returns
// null for all of them, deliberately), and the two exclusions below cut the
// families a thing hunting from the air could not take: the hollow are not meat
// and the drowners are under the water. A boss is not prey to another boss, a
// hidden lurker is hidden from above as well as from you, and something already
// held in another animal's jaws is somebody else's kill.
function stoopTarget(z: ZoneDO, band: string, manEater = false): Creature | null {
  const found: Creature[] = [];
  for (const c of z.creatures.values()) {
    if (c.aloft !== undefined || c.hidden || c.heldBy) continue;
    if (z.regionOf(c.roomId) !== band || !OUTDOOR_ROOMS.has(c.roomId) || !drakeStands(c.roomId)) continue;
    if (drakeEats(z, c.templateId, manEater)) found.push(c);
  }
  return found.length ? found[randInt(0, found.length - 1)] : null;
}

/** What the drake takes: an animal worth the trouble (never a boss, the hollow or a drowner), and people if it is a man-eater. */
function drakeEats(z: ZoneDO, templateId: string, manEater: boolean): boolean {
  const t = z.world!.mobTemplates.get(templateId);
  if (!t || t.is_boss) return false;
  if (LIVING_PEOPLE.has(templateId)) return manEater; // a man-eater takes people too
  if (t.max_hp < DRAKE_PREY_MIN_HP) return false;
  if (templateId === GREY_DAM || wildPlaces.ownBusiness(templateId)) return false; // the north's one-of-a-kinds, whose end is somebody's doing: the tall stag is hunted, not picked up
  const fam = mobFamily(t);
  return !!fam && fam !== "hollow" && fam !== "drowner";
}

// THE DRAKE LOG (2026-12-10): what each drake did and when, for the census, so where it
// went is read off the record instead of guessed. Its last DRAKE_LOG_KEEP moves.
const DRAKE_LOG_KEEP = 20;
// WHAT KEEPS IT DOWN PAST ITS TIME (2026-12-12: one stayed down 81 minutes against
// the usual 20, and the log could not say why). One line each time the reason
// changes; held beside the drake, never saved.
const DRAKE_HELD = new WeakMap<Creature, string>();
function drakeHeldDown(z: ZoneDO, creature: Creature, why: string, now: number): void {
  if (DRAKE_HELD.get(creature) === why) return;
  DRAKE_HELD.set(creature, why);
  drakeNote(z, creature, `kept down at ${placeOf(z, creature.roomId)} past its time: ${why} (hunger ${Math.round(creature.hunger ?? 0)})`, now);
}
export function drakeNote(z: ZoneDO, creature: Creature, line: string, now = Date.now()): void {
  if (!SUMMIT_BOSSES.has(creature.templateId)) return;
  (creature.drakeLog ??= []).push([now, line]);
  if (creature.drakeLog.length > DRAKE_LOG_KEEP) creature.drakeLog.splice(0, creature.drakeLog.length - DRAKE_LOG_KEEP);
}
const placeOf = (z: ZoneDO, roomId: string): string => `${z.world?.rooms?.get(roomId)?.name ?? roomId} (${(typeof z.regionOf === "function" && z.regionOf(roomId)) || "under"})`; // a log line never breaks the drake
export function drakePassage(z: ZoneDO, now: number): void {
  const world = z.world;
  if (!world) return;
  for (const creature of z.creatures.values()) {
    if (!SUMMIT_BOSSES.has(creature.templateId)) continue;
    const tmpl = world.mobTemplates.get(creature.templateId);
    if (!tmpl) continue;

    // ---- it is down where it killed, walking that ground ----
    if (drakeAfield(creature) !== undefined) {
      // FULL, IT GOES HOME (2026-12-10: a fed drake was still walking the road with six
      // minutes of its time left). It stays out only to hunt; full (hunger at nothing or
      // banked) and the meal finished, it flies back, and does not lie down out there
      // first. Only just under hungry is not full: one hind and home, it was hungry
      // again within the half hour, so short of full it hunts on until its time is up.
      const fed = (creature.hunger ?? 0) <= 0;
      if (!fed && now < (creature.awayUntil ?? 0)) continue; // its time down: hunting on foot
      // NOR OUT OF A KILL (2026-12-05 audit): the time ran out while it had a deer by the
      // throat and it let go and flew. A grip on a live animal in the same room, held
      // from both ends, is finished first; a grip whose other end is gone or dead or
      // elsewhere is stale and does not keep it on the ground (going home lets it go).
      const held = creature.holding ? z.creatures.get(creature.holding) : undefined;
      const why = creature.target || [...z.sessions.values()].some((s) => s.target === creature.id) ? "in a fight" // never out of a fight
        : creature.heldBy ? "caught by something"
        : eatingNow(creature, now) ? "eating"
        : !fed && creature.asleep ? "asleep, not full"
        : held && held.hp > 0 && held.roomId === creature.roomId && held.heldBy === creature.id ? "holding its kill"
        : "";
      if (why) {
        if (now >= (creature.awayUntil ?? 0)) drakeHeldDown(z, creature, why, now);
        continue;
      }
      if (creature.asleep) { creature.asleep = false; creature.sleepUntil = undefined; }
      drakeGoesHome(z, creature, tmpl, now);
      continue;
    }

    // ---- it is out ----
    if (creature.aloft !== undefined) {
      if (now >= creature.aloft) { drakeLands(z, creature, tmpl, now); continue; }
      if (now < (creature.flightAt ?? 0)) continue;
      const plan = creature.flightPlan ?? [];
      const idx = (creature.flightIdx ?? 0) + 1;
      creature.flightIdx = idx;
      creature.flightAt = now + strideOf(creature, now);
      if (idx >= plan.length) continue; // the last leg is home; the landing owns it
      const turn = (plan.length - 1) / 2; // the plan is out-and-back, so the far end is the middle
      // THE TURN LEG IS STILL OUTBOUND (`idx <= turn`, not `<`): it is arriving
      // at the far end when it stoops, and only the leg AFTER that is the way
      // home. Written `<` first, which told the band it was going east while it
      // was still coming in.
      //
      // IT HUNTS THE WHOLE WAY HOME, not only at the far end. Measured off the
      // spawn table: the bands are nothing like evenly stocked — the crossing
      // carries 80 bodies over the size bar and the den carries ONE, because a
      // den is a settlement and settlements keep dogs, not game. A turn that
      // could only stoop at its far end would come home empty most times it
      // turned over the dens, which is not an apex predator, it is a dice roll
      // about which band it picked. So the turn gets first refusal and every
      // homeward leg gets a try after it — a thing that crossed a world eats on
      // the way back if the far end was bare. Once it has something in its jaws
      // (`prey`) it stops looking, because it is carrying with both of them.
      // ...BUT NEVER OVER ITS OWN MOUNTAIN, which is the ruling this whole
      // feature was built around: there is nowhere up there to put a body that
      // size down except the ring it nests in, and the mountain is home ground
      // that was eaten bare long ago. The last homeward leg is always the
      // mountain, so without this the hungry return would hunt it.
      const hunting = !creature.homeward && idx >= turn && creature.prey === undefined && plan[idx] !== DRAKE_RANGE[0];
      // A band gets ONE event, and the stoop is the better one: it only merely
      // passes over if there was nothing down there worth taking.
      if (!(hunting && drakeStoops(z, creature, plan[idx]))) {
        overhead(z, plan[idx], !creature.homeward && idx <= turn, creature.roomId);
      }
      continue;
    }

    // ---- can it go at all ----
    // Only whole, and NEVER out of a fight: a thing that vanished into the sky
    // with your blood on it would be an escape mechanic, and this world does not
    // let a boss leave a fight it is losing. A sleeping animal is not hunting.
    const able = !creature.target && !creature.asleep && creature.hp >= tmpl.max_hp;

    // ---- it gets hungry, and THAT is what puts it in the air ----
    // The arc used to be the cause and the appetite was pinned at zero by
    // PROVISIONED, which made an apex predator fly because the weather die came
    // up two. Hunger is the cause now (rome, 2026-08-26) and the shadow is only
    // the mountain's word for it: crossing HUNGRY_AT opens the arc, the arc
    // telegraphs for SHADOW_TELEGRAPH_MS, and the lift happens below when that
    // telegraph turns active. The rest between flights is DRAKE_HUNT_WAIT_MS —
    // without it an animal that came home empty is still hungry on landing and
    // would open the next arc in the same breath.
    if (able && creature.hunger >= HUNGRY_AT && now >= (creature.nextHuntAt ?? 0)
        && events.phaseOf(z, "shadow") === "idle") {
      if (events.beginShadow(z, now)) creature.nextHuntAt = now + DRAKE_HUNT_WAIT_MS;
      continue;
    }

    // ---- it goes ----
    if (events.phaseOf(z, "shadow") !== "active" || !able) continue;
    const until = events.shadowUntil(z);
    if (until <= now + 60_000) continue; // not enough arc left to make the trip
    const north = !!world.rooms && chance(DRAKE_NORTH_ODDS) && [...world.rooms.values()].some((r) => r.region === "north");
    const out = north ? [...DRAKE_NORTH] : DRAKE_RANGE.slice(0, randInt(DRAKE_TURN_MIN, DRAKE_RANGE.length - 1) + 1);
    creature.flightPlan = [...out, ...out.slice(0, -1).reverse()];
    creature.flightIdx = 0;
    drakeNote(z, creature, `took off from ${placeOf(z, creature.roomId)} to hunt, out as far as the ${out[out.length - 1]}`, now);
    creature.aloft = until;
    creature.flightAt = now + strideOf(creature, now);
    creature.prey = undefined;
    releaseHold(z, creature);
    for (const s of z.sessions.values()) if (s.target === creature.id) s.target = null;
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} opens out, and the ring of run stone is suddenly a much smaller place than it was. It goes up off the rim without looking at you at all, and west. You are standing in an empty bowl.`);
    z.roomSound(creature.roomId, "A sound like a sail filling {dir}, very large, and then wind going up and away west.", undefined, undefined, false, { mob: creature.templateId, act: "bigwings" });
    skySight(z, "mountain", "Something comes up off the summit, and keeps coming up, and then it is over you and going west. Every living thing on this mountain has gone into the rock.", creature.roomId);
    z.creatureNoise(creature.roomId);
    z.noteCreaturesChanged(); // it is off the map from this instant: no room holds it
    z.fxPose(creature.roomId, creature.templateId, "away", creature.id); // the picture takes off and goes up out of it (public.ts), before the room drops it
    z.refreshRoomCtx(creature.roomId);
  }
}

// The legs are spaced to fit whatever is left of the arc, so it is always home
// on the beat the shadow lifts — the shadow IS the animal, and the two of them
// ending at different times would put the lie straight back.
function strideOf(creature: Creature, now: number): number {
  const legs = Math.max(1, (creature.flightPlan?.length ?? 1) - (creature.flightIdx ?? 0));
  return Math.max(4_000, Math.round(((creature.aloft ?? now) - now) / legs));
}

// THE STOOP, AND IT COMES DOWN (rome, 2026-12-05). It used to take the animal
// without ever touching the ground and carry it home. Now it lands on it: the
// kill is made in that room (preyFalls, the ordinary creature-killed-by-creature
// path, so the body is there for the scavengers after it), it eats there, and it
// stays DRAKE_AFIELD_MS walking the ground round it, hunting on foot, before it
// flies home (drakeGoesHome). The summit is empty all that time.
function drakeStoops(z: ZoneDO, creature: Creature, band: string): boolean {
  const victim = stoopTarget(z, band, !!creature.manHunter);
  if (!victim) return false; // an empty band is an empty band; it goes home hungry
  const world = z.world!;
  const vt = world.mobTemplates.get(victim.templateId)!;
  const tmpl = world.mobTemplates.get(creature.templateId)!;
  const roomId = victim.roomId;
  const now = Date.now();
  z.roomFeed(roomId, `The whole room goes dark at once, and then something enormous comes down out of it onto ${vt.name}, and the ground takes the weight. ${cap(tmpl.name)} stands over what it killed and eats, and it does not go back up.`);
  z.roomSound(roomId, "Something screams once {dir}, and then there is a sound like a sail coming down, very large, and then the sound of something very big eating.", undefined, undefined, false, { act: "scream" });
  skySight(z, band, "Something comes down out of the sky a long way off, and does not go back up.", roomId);
  // THE LANDING GOES OUT FIRST (2026-12-11): sent after the kill and the room, the
  // picture had already dropped the hind dead by itself and thrown the landing away
  // (the drake was not drawn yet), so it stood there without ever coming down. The
  // page keeps a landing for one not drawn yet, and holds the kill's death to touchdown.
  z.fxPose(roomId, creature.templateId, "landing");
  preyFalls(z, victim, vt, creature.templateId, now);
  // ONE KILL DOES NOT FILL IT (rome, 2026-12-05): it eats what it took by size,
  // like any hunter (mealOf), and a deer is a mouthful to it, so it is still
  // hungry on the ground and goes on killing there until it is fed.
  healCreature(creature, tmpl.max_hp, SCAVENGER_HEAL);
  creature.home ??= creature.roomId; // the ring it lifted out of: home
  creature.roomId = roomId;
  creature.aloft = undefined;
  creature.flightPlan = undefined;
  creature.flightIdx = undefined;
  creature.flightAt = undefined;
  creature.prey = undefined;
  creature.awayAt = roomId;
  creature.awayUntil = now + DRAKE_AFIELD_MS;
  creature.breakRolled = undefined; // a new time down afield, a new roll if it is hurt
  drakeNote(z, creature, `came down at ${placeOf(z, roomId)} and killed ${vt.name}`, now);
  // ...and it eats down there, where it now is: a meal booked before it was moved
  // was booked in the sky, and the next beat cut it and gave its hunger back.
  const kd = eatsOffKill(z, creature, victim.templateId, now);
  ate(creature, now, undefined, kd.drop, kd.body, victim.templateId);
  keepTillEaten(creature, kd.trace);
  creature.nextWanderAt = Math.max(creature.nextWanderAt, now + randInt(WANDER_MIN_MS, WANDER_MAX_MS)); // not off before it has eaten
  z.creatureNoise(roomId);
  z.noteCreaturesChanged(); // on the map again, a long way from home
  z.refreshRoomCtx(roomId);
  return true;
}

/** The summit's animal down on the ground where it killed: the room it landed in, while its time there lasts. */
export function drakeAfield(creature: Creature): string | undefined {
  return SUMMIT_BOSSES.has(creature.templateId) && creature.awayUntil !== undefined && creature.aloft === undefined ? creature.awayAt : undefined;
}

// ITS TIME ON THE GROUND IS UP, AND IT GOES HOME. Off the map from this beat
// (aloft), back over every band between here and the mountain, and down into
// the ring when the last leg is flown (drakeLands).
// HURT AWAY FROM HOME, IT GOES HOME (2026-12-10): a wanderer killed the drake on the
// Crossing, where it stood and fought to the death like it does in its own ring. Down
// afield, the first time a fight takes it under half, it rolls once: three times in
// four it breaks off and flies home to heal; the fourth, it stays and fights it out.
// At home it never runs. The roll is spent until its next time down afield.
export const DRAKE_BREAK_ODDS = 0.75;
export function drakeBreaksOff(z: ZoneDO, creature: Creature, tmpl: MobTemplate, now: number): boolean {
  if (!SUMMIT_BOSSES.has(creature.templateId) || drakeAfield(creature) === undefined) return false;
  if (creature.breakRolled || creature.hp >= tmpl.max_hp / 2) return false;
  creature.breakRolled = true;
  if (!chance(DRAKE_BREAK_ODDS)) { drakeNote(z, creature, `hurt at ${placeOf(z, creature.roomId)} (${Math.round(creature.hp)}/${tmpl.max_hp}), and stayed to fight`, now); return false; }
  drakeNote(z, creature, `hurt at ${placeOf(z, creature.roomId)} (${Math.round(creature.hp)}/${tmpl.max_hp}), and broke off the fight`, now);
  creature.target = null;
  drakeGoesHome(z, creature, tmpl, now, true);
  return true;
}

function drakeGoesHome(z: ZoneDO, creature: Creature, tmpl: MobTemplate, now: number, hurt = false): void {
  const from = creature.roomId;
  const band = z.regionOf(from);
  const route = drakeRoute(band), at = route.indexOf(band);
  const downMin = creature.awayUntil !== undefined ? Math.round((now - (creature.awayUntil - DRAKE_AFIELD_MS)) / 60_000) : undefined;
  DRAKE_HELD.delete(creature);
  const plan = at > 0 ? route.slice(0, at + 1).reverse() : [band, DRAKE_RANGE[0]];
  creature.awayUntil = undefined;
  creature.awayAt = undefined;
  creature.homeward = true;
  creature.flightPlan = plan;
  creature.flightIdx = 0;
  creature.aloft = now + plan.length * DRAKE_HOME_LEG_MS;
  creature.flightAt = now + DRAKE_HOME_LEG_MS;
  creature.roomId = creature.home ?? from;
  drakeNote(z, creature, `took off from ${placeOf(z, from)} for home, ${placeOf(z, creature.roomId)}${downMin !== undefined ? `, after ${downMin}m down` : ""} (hunger ${Math.round(creature.hunger ?? 0)})`, now);
  releaseHold(z, creature);
  for (const s of z.sessions.values()) if (s.target === creature.id) s.target = null;
  z.roomFeed(from, hurt
    ? `${cap(tmpl.name)} breaks off, bleeding, and opens out, and the room is all wind at once. It goes up off the ground heavily, leaving you standing there, and east, home.`
    : `${cap(tmpl.name)} opens out, and the room is all wind at once. It goes up off the ground without looking at you, and east, home.`);
  z.roomSound(from, "A sound like a sail filling {dir}, very large, and then wind going up and away east.", undefined, undefined, false, { mob: creature.templateId, act: "bigwings" });
  skySight(z, band, "Something huge comes up off the ground a long way off and goes east, toward the mountain.", from);
  z.creatureNoise(from);
  z.noteCreaturesChanged(); // off the map from this instant
  z.fxPose(from, creature.templateId, "away", creature.id); // seen to take off, not gone between two frames
  z.refreshRoomCtx(from);
}

// IT COMES BACK, and if you are still in the ring you are in the ring with it.
// Nothing here makes that happen: it is AGGRESSIVE, so the next ordinary beat
// sets it on whoever is standing there. You were told it was coming — you
// watched it go the other way.
function drakeLands(z: ZoneDO, creature: Creature, tmpl: MobTemplate, now = Date.now()): void {
  const prey = creature.prey;
  creature.aloft = undefined;
  creature.flightPlan = undefined;
  creature.flightIdx = undefined;
  creature.flightAt = undefined;
  creature.prey = undefined;
  // ...and one that broke off a fight comes home hurt, and says so (2026-12-10)
  const hurtHome = creature.homeward && creature.hp < tmpl.max_hp / 2;
  const fedAfield = creature.homeward && creature.hunger < HUNGRY_AT;
  // "FED" IS FULL (2026-12-12): it read "fed" anywhere under hungry, and came home
  // part-eaten and out again within the hour under that word.
  const h = Math.round(creature.hunger ?? 0);
  const homeWord = creature.hunger <= 0 ? ", fed" : fedAfield ? `, part-fed (hunger ${h})` : `, still hungry (hunger ${h})`;
  drakeNote(z, creature, `landed at ${placeOf(z, creature.roomId)}${hurtHome ? `, hurt (${Math.round(creature.hp)}/${tmpl.max_hp})` : ""}${creature.homeward ? homeWord : prey ? " with its kill" : ", nothing caught"}`);
  creature.homeward = undefined;
  // THE REST RUNS FROM THE LANDING (2026-12-12: it was counted from the take-off, so
  // after a long trip it had run out on the way, and the drake came home hungry and
  // went straight out again two minutes later).
  creature.nextHuntAt = Math.max(creature.nextHuntAt ?? 0, now + DRAKE_HUNT_WAIT_MS);
  creature.nextWanderAt = Date.now();
  if (hurtHome) {
    skySight(z, "mountain", "It comes back over the mountain low and labouring, one wing beating short, and goes down into the summit.", creature.roomId);
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} comes down into the ring badly, bleeding, and the floor takes the weight unevenly. It folds itself up against the rock with its head low.`);
  } else if (fedAfield) {
    skySight(z, "mountain", "It comes back over the mountain slow and heavy, and goes down into the summit.", creature.roomId);
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} comes down into the ring heavy and slow, fed, and the whole floor takes the weight at once.`);
  } else if (prey) {
    const fedFrom7 = creature.hunger;
    creature.hunger = 0;
    ate(creature, undefined, undefined, fedFrom7 - creature.hunger);
    healCreature(creature, tmpl.max_hp, SCAVENGER_HEAL);
    z.addTrace(creature.roomId, { kind: "remains", at: Date.now(), label: prey });
    skySight(z, "mountain", "It comes back over the mountain lower and slower than it went, and it is carrying something. Whatever it took was not small.", creature.roomId);
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} comes down into the ring with ${prey} hanging out of its jaws, and the whole floor takes the weight at once.`);
  } else {
    skySight(z, "mountain", "It comes back over the mountain empty-handed, and it comes back fast.", creature.roomId);
    z.roomFeed(creature.roomId, `${cap(tmpl.name)} drops back into the ring with nothing in its jaws. It stands over the swept rock for a while and does not settle.`);
  }
  z.roomSound(creature.roomId, "Wind comes down {dir}, very large, and the ground jars under something landing.", undefined, undefined, false, { mob: creature.templateId, act: "bigwings" });
  z.creatureNoise(creature.roomId);
  z.noteCreaturesChanged(); // it is on the map again — the bowl has its animal back
  // ...and seen to come down into it, as the words have it (2026-12-11: it was simply
  // standing there). Before the room, so it is never drawn on the floor first.
  z.fxPose(creature.roomId, creature.templateId, "landing");
  z.refreshRoomCtx(creature.roomId);
}

// THE HILL IS TOLD (rome, 2026-08-21). The King answers a fight out loud — his
// phase line rolls through the whole fortress on FORTRESS_BANDS — and the drake
// said nothing past the room it was standing in. A thing that size being set
// upon is the loudest event the mountain has, and the mountain could not hear it.
//
// A ROLL PER BLOW, not a latch at the door (rome, 2026-08-21): BOSS_ROUSE_ODDS
// on every blow that draws blood, so the hill hears the fight go on rather than
// hearing it begin and then nothing. A long fight roars several times and a
// short one may roar not at all, which is the honest version — the mountain
// learns how badly it is going, not merely that it started.
//
// SOUND, not word, so a keeper's door still stops it. And the summit's own room
// is deliberately left to its existing lines: standing in front of the thing you
// do not need to be told it noticed.
export function bossRouse(z: ZoneDO, creature: Creature, tmpl: MobTemplate): void {
  if (!SUMMIT_BOSSES.has(creature.templateId) || !chance(BOSS_ROUSE_ODDS)) return;
  z.roomFeed(creature.roomId, `${cap(tmpl.name)} answers — and the sound of it comes off the rock on every side at once.`);
  z.roomSound(creature.roomId, "Something enormous is roaring {dir}, and it is not a warning.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
  z.roomFeedBands(MOUNTAIN_HEARD_BANDS, "Far up the mountain something roars, long and level, and does not stop when it should — and then the sound of it comes back off the crags a second time. Somebody is fighting the thing at the top.", undefined, false, "roar"); // a boss line: never by the gatehouse fire
  z.creatureNoise(creature.roomId);
}

// THE TOOTH IS IN THE RING (rome, 2026-08-23). Two good rulings made a hole
// between them. 237 put the shed tooth on the FLOOR of the ring of run stone,
// deliberately — it is inside the fight, and picking it up is a beat you spent
// not swinging. Then the animal was allowed to sleep (zone-data, 2026-08-22),
// on the grounds that an eagle sleeps and this is an animal. Both are right.
// Together they meant you could climb five tiers, find it down, lift the only
// epic on the mountain off the ground a body-length from its head, and walk
// back out having never been in a fight at all — the one prize in this region
// that was supposed to cost the whole climb AND the thing standing on it,
// bought with the climb alone.
//
// NOT A ROLL. wakeListeners' odds are for a footfall crossing a room; this is a
// hand closing on something inside the nest of a sleeping animal, and there is
// no version of that it sleeps through. It wakes, it has you, and you are still
// bent over it: the same `staggered` opening cmdGet already charges for stooping
// under a swing, charged here for stooping in front of one about to start.
//
// Scoped by the SLEEPER, not by the item — anything lifted out of the ring does
// it, which is the honest shape of the rule and in practice is the tooth (the
// summit has no hoard and that spawn does not regrow).
export function nestRobbed(z: ZoneDO, session: Session): void {
  for (const c of z.creatures.values()) {
    if (c.roomId !== session.roomId || !c.asleep) continue;
    if (!SUMMIT_BOSSES.has(c.templateId)) continue;
    c.asleep = false;
    c.sleepUntil = undefined;
    c.target = session.pubkey;
    if (!session.target) session.target = c.id;
    session.staggered = true;
    const tmpl = z.world!.mobTemplates.get(c.templateId)!;
    z.send(session, `The weight of it comes off the stone — and the whole floor of the ring moves with it. ${cap(tmpl.name)} has its head up and its eye on you before you are upright again.`, "seize big");
    z.roomFeed(session.roomId, `${cap(tmpl.name)} comes awake all at once: ${session.name} has taken something out of the ring.`, session.pubkey, false);
    z.creatureNoise(session.roomId);
    z.refreshRoomCtx(session.roomId);
    return;
  }
}

  // The King does not mind that you came — until you make him stand.
export function bossPhase(z: ZoneDO, creature: Creature, tmpl: MobTemplate, foe: Session): void {
    if (creature.templateId === HUNTSMAN) return; // what makes him worse is catching you on the move (huntsman.ts)
    if (creature.templateId === ALDERMAN) return; // his turn comes at half (goodleave.ts)
    if (creature.templateId === BRIDGE_HOLDER) return; // he gets worse as his men fall, not as he does (tollmen.ts)
    const ratio = creature.hp / tmpl.max_hp;
    const newPhase = ratio <= 1 / 3 ? 2 : ratio <= 2 / 3 ? 1 : 0;
    if (newPhase <= (creature.phase ?? 0)) return;
    creature.phase = newPhase;
    // THE THEATRE BELOW IS THE KING'S, AND ONLY THE KING'S (found 2026-08-19,
    // building the summit). This function is called for EVERY is_boss — so the
    // woodward, out in his wood, has been announcing that he "rises from the
    // throne" and then calling a RAT out of "the dark beneath the throne", and
    // so have the keeper, the ferryman and the marrow king. The phase itself is
    // general and correct (it is what makes a boss hit harder as it goes down,
    // dmg + phase*3 in the round); the words and the summon were written for one
    // room in the fortress and never gated.
    //
    // Gated now. Anything without its own script climbs the phase silently,
    // which is the right default — a thing getting worse is already legible in
    // the damage — and the two that DO have a script say their own.
    if (SUMMIT_BOSSES.has(creature.templateId)) {
      if (newPhase === 1) {
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} gets its feet under it properly for the first time, and the size of it changes.`);
        z.creatureNoise(creature.roomId);
      } else {
        z.roomFeed(creature.roomId, `${cap(tmpl.name)} is bleeding onto its own doorstep, and it has stopped being careful.`);
        z.roomSound(creature.roomId, "Something very large is being hurt {dir}, and is angry about it.", undefined, undefined, false, { mob: creature.templateId, act: "call" });
        z.creatureNoise(creature.roomId);
      }
      return;
    }
    if (creature.templateId === RAT_KING) {
      // Hurt, it screams for its subjects, and they come out of the walls.
      const n = newPhase === 1 ? 1 : 2;
      z.roomFeed(creature.roomId, newPhase === 1
        ? `${cap(tmpl.name)} rears up and screams, and something answers it from inside the walls.`
        : `${cap(tmpl.name)} screams again, ragged, and the walls empty: rats pour out of every crack.`);
      z.fxPose(creature.roomId, creature.templateId, "call-the-rats");
      for (let i = 0; i < n; i++) {
        const id = uuid();
        z.creatures.set(id, {
          id, templateId: "rat", roomId: creature.roomId, hp: z.world!.mobTemplates.get("rat")?.max_hp ?? 11,
          hunger: HUNGRY_AT, grudges: [{ pk: foe.pubkey, at: Date.now() }],
          nextWanderAt: Date.now() + randInt(WANDER_MIN_MS, WANDER_MAX_MS), target: null,
        });
      }
      z.noteCreaturesChanged();
      z.refreshRoomCtx(creature.roomId);
      z.creatureNoise(creature.roomId);
      return;
    }
    if (creature.templateId !== "forgotten-king") return; // phase climbs; the words stay in the throne room
    if (newPhase === 1) {
      z.roomFeed(creature.roomId, `${cap(tmpl.name)} rises from the throne. The dark rises with him.`);
      z.send(foe, `${cap(tmpl.name)} rises from the throne. The dark rises with him.`);
      z.roomSound(creature.roomId, "Stone scrapes {dir}; something vast has stood up.", undefined, undefined, false, { mob: creature.templateId, act: "stoneshift" });
      z.fxPose(creature.roomId, creature.templateId, "stand-from-the-throne");
      z.creatureNoise(creature.roomId);
    } else {
      z.roomFeedBands(FORTRESS_BANDS, `A voice rolls through the stone: ${cap(tmpl.name)} calls — and the dark answers.`, undefined, false, "boom"); // a boss line: never by the gatehouse fire
      z.fxPose(creature.roomId, creature.templateId, "call-the-dark");
      const summoned: Creature = {
        id: uuid(),
        templateId: "rat",
        roomId: creature.roomId,
        hp: z.world!.mobTemplates.get("rat")?.max_hp ?? 8,
        hunger: HUNGRY_AT,
        grudges: [{ pk: foe.pubkey, at: Date.now() }],
        nextWanderAt: Date.now() + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
        target: foe.pubkey,
        home: creature.roomId, // called out of the throne's dark; it stays near it
      };
      z.creatures.set(summoned.id, summoned);
      z.noteCreaturesChanged();
      z.roomFeed(creature.roomId, "Something scabby pours out of the dark beneath the throne.");
      z.send(foe, "Something scabby pours out of the dark beneath the throne — and comes for you.");
      z.refreshRoomCtx(creature.roomId);
      z.creatureNoise(creature.roomId);
    }
  }

  // How many creatures stand in a room right now (for crowd/convergence caps).
// Who is on the hunger clock at all — ONE predicate, because the three places
// that advance hunger (catchUp, slowEcology, the live tick) had already drifted
// apart: the CORRODERS exemption added 2026-07-26 only ever landed in
// slowEcology, so a verdigris-thing kept getting hungry on the other two paths.
//
//   HOLLOW    — nothing inside to feed.
//   CORRODERS — want your gear, not your blood; no food source at all.
//   DROWNERS  — sessile ambushers (they hold their water and never move), with
//               no prey map. Hunger reaches "restless" in 25 MINUTES, and the
//               only supplier a corpse system could give them is the carrion
//               mint: one body per ~10h across 43 deep rooms, so a given
//               drowned thing would eat about once every 18 days. That gap is
//               unclosable by tuning, and hunger does nothing for them anyway —
//               they're already excluded from starvingHunts ("drowners take the
//               water", they keep their own aggro). It only ever printed a
//               "restless with hunger" line that was a lie. (rome, 2026-07-31.)
//   HOARDERS  — it collects; it doesn't eat. Its whole drive is the floor, not
//               the corpse on it, and it has no feeding path of any kind — the
//               same trap the drowners were in. Keep it off the clock rather
//               than give it a mouth with nothing to put in it.
// A meal holds the animal over it for EAT_SHOW_MS: it stays put, and reads as
// eating (creatureTell; the study's "feeding").
// ...BUT ONLY WHERE THE MEAL IS (rome, 2026-10-28: a hyena read "head down,
// eating" in every room it walked into afterwards). Only wandering waits for
// the meal; thirst, scent and the rest still move it, and the food stays
// behind. So it is eating only while it is still in the room it ate in.
export function eatingNow(c: Creature, now = Date.now()): boolean {
  if (c.eatingIn !== c.roomId) c.eatingUntil = undefined; // moved some other way: the meal stays behind for good
  return (c.eatingUntil ?? 0) > now;
}
// WHAT THE PICTURE SHOWS WHILE THE WORDS SAY IT IS EATING (rome, 2026-11-05: a
// vulture read "head down in a carcass" standing upright). The feed frame used to
// play once, at the bite, and the words go on for EAT_SHOW_MS; this is the same
// question creatureTell asks, for the sprite. "" = not eating.
export function eatingShown(z: ZoneDO, c: Creature, now = Date.now()): "" | "eat" | "graze" {
  if (c.target || fightIn(z, c.roomId)) return ""; // nothing is drawn eating in a fight
  if (eatingNow(c, now)) return c.eatingOn === "graze" ? "graze" : "eat";
  // Only a meal that is on: a scavenger standing by a body it is not eating is
  // drawn standing (rome, 2026-11-08), as the words say.
  return "";
}

// What someone in the room reads while an animal eats, and when it stops. `was` and
// `shown` are eatingShown before and after this beat.
export function mealWords(z: ZoneDO, c: Creature, name: string, was: string, shown: string, now: number): void {
  if (shown && !was) c.eatSayAt = now + randInt(EAT_SAY_MIN_MS, EAT_SAY_MAX_MS);
  if (c.asleep || c.target || c.aloft !== undefined) return;
  const body = BEAKS.has(c.templateId) ? "beak" : COILS.has(c.templateId) ? "coil" : "body";
  const on = eatingNow(c, now) || c.eatingIn === c.roomId ? c.eatingOn ?? "kill" : "carrion";
  const say = (line: string): void => z.roomFeed(c.roomId, line.replace("{name}", cap(name)), undefined, false);
  if (shown && now >= (c.eatSayAt ?? 0)) {
    c.eatSayAt = now + randInt(EAT_SAY_MIN_MS, EAT_SAY_MAX_MS);
    say(EAT_WORDS[body][on].on);
  } else if (was && !shown && c.eatingIn === c.roomId) {
    say(EAT_WORDS[body][on].done);
  }
}

// A MEAL TAKES ITS TIME (rome, 2026-11-07). It used to land whole at the first
// bite and the eating after was only shown. Now the animal is owed the meal it
// started (`drop`, the hunger it takes off) and eats it down across the meal:
// a full body takes EAT_SHOW_MS, a mouthful MEAL_MIN_MS. Its hunger reads the
// finished meal from the first bite, so a feeding animal does not go looking
// for another; but stopped part way (walked off, fought, driven off) it gets
// back the part it never ate, and what it was eating goes back on the floor.
export function ate(c: Creature, now = Date.now(), on: Creature["eatingOn"] = "kill", drop = 0,
  body?: { roomId: string; prey?: string; label?: string; meat: number; key?: string; id?: string }, what?: string): void {
  c.eatingWhat = what;
  const dur = drop > 0 ? Math.min(EAT_SHOW_MS, Math.max(MEAL_MIN_MS, EAT_SHOW_MS * drop / MEAL_CORPSE)) : EAT_SHOW_MS;
  c.eatingOn = on;
  c.eatingUntil = now + dur;
  c.eatingIn = c.roomId;
  c.nextWanderAt = Math.max(c.nextWanderAt, c.eatingUntil);
  if (drop > 0) c.meal = { owed: drop, from: now, to: now + dur, body };
  else c.meal = undefined;
}

// THE HUNGER AS FAR AS IT HAS EATEN (rome, 2026-11-11: a vulture read hunger 0
// with half its meal still to eat). The meal is booked from the first bite so a
// feeder does not go looking for another, and a meal cut short gives back what
// was not eaten (digest); this is the number as the meal has gone so far,
// falling to the booked one as it is eaten. What a look reads.
export function hungerAsEaten(c: Creature, now = Date.now()): number {
  const m = c.meal;
  if (!m || now >= m.to) return c.hunger;
  const left = Math.max(0, Math.min(1, (m.to - now) / Math.max(1, m.to - m.from)));
  return Math.min(HUNGER_MAX, c.hunger + m.owed * left);
}

/** The meal goes on, or stops: finished, it is done; cut short, the uneaten part is given back. */
export function digest(z: ZoneDO, c: Creature, now: number): void {
  const m = c.meal;
  if (!m) return;
  if (now >= m.to) { c.meal = undefined; clearEaten(z, m.body); return; }
  // NO MEAL GOES ON THROUGH A FIGHT (rome, 2026-11-18): a wolf ate on beside its
  // pack while they fought a wanderer, and one that turned to fight kept its head
  // down in the picture. A fight in the room ends every meal in it, and an ended
  // meal ends the eating the picture and the words show (eatingUntil).
  const cut = c.eatingIn !== c.roomId || c.eatingUntil === undefined || !!c.target || c.hp <= 0 || fightIn(z, c.roomId);
  if (!cut) return;
  c.meal = undefined;
  c.eatingUntil = undefined;
  const left = Math.max(0, Math.min(1, (m.to - now) / Math.max(1, m.to - m.from)));
  if (left > 0) c.hunger = Math.min(HUNGER_MAX, c.hunger + m.owed * left);
  // What it was eating stays where it lay, for the next mouth.
  const meat = m.body ? Math.round(m.body.meat * left) : 0;
  if (m.body && meat > 0) {
    const lying = bodyLying(z, m.body);
    if (lying) lying.meat = (lying.meat ?? 0) + meat;
    else z.addTrace(m.body.roomId, { kind: "remains", at: now, prey: m.body.prey, label: m.body.label, id: m.body.id, meat });
  }
  clearEaten(z, m.body);
}

/** A body something can still eat from: one picked clean and only being finished is not. */
/** The share a killer left on its own kill (KILL_LEFT_SHARE): not for it or its pack to eat as carrion. */
export function killersShare(t: Trace, c: Creature): boolean {
  if ((c.hunger ?? 0) >= STARVING_AT) return false; // starving, it goes back to what it left (2026-12-25)
  return !!t.ateAsKiller && (t.ateAsKiller.includes(c.id) || (!!c.group && t.ateAsKiller.includes(c.group)));
}
/** A body THIS animal may eat: meat on it, and not the share it left as the killer.
 *  Everything that draws a scavenger to the dead asks this, not edibleBody alone
 *  (2026-12-21: a bird stood on its own kill's third, would not fly for other food,
 *  and could not eat what it stood on). */
export function bodyFor(t: Trace, c: Creature): boolean {
  return edibleBody(t) && !killersShare(t, c);
}
export function edibleBody(t: Trace): boolean {
  // the hollow have nothing on them to eat (BODY_SIZE)
  if ((t.prey && HOLLOW.has(t.prey)) || (t.id && HOLLOW.has(t.id))) return false;
  return CORPSE_TRACES.has(t.kind) && (t.meat === undefined || t.meat > 0);
}

type MealBody = NonNullable<NonNullable<Creature["meal"]>["body"]>;
// Which body a trace is, the same way every time: a body laid by a death has
// its name and template but no prey, so prey-or-label alone never matched it.
function bodyKey(t: { prey?: string; label?: string; id?: string }): string | undefined {
  return t.prey ?? t.label ?? t.id;
}
function mealKey(b: MealBody): string | undefined {
  return b.key ?? b.prey ?? b.label;
}
// THE KEEPER'S READ OF A BODY (rome, 2026-11-11): how much has been eaten off it,
// to the hit point, and what is at it now - for his key, never for players.
export function keeperBodyRead(z: ZoneDO, roomId: string, tr: Trace, id: string, now = Date.now()): string {
  const fullT = z.world!.mobTemplates.get(id);
  const full = fullT ? bodyOf(fullT.id, fullT.max_hp) : 0;
  const left = tr.meat === undefined ? full : Math.max(0, tr.meat);
  const eaten = Math.max(0, full - left);
  const at: string[] = [];
  for (const c of z.creatures.values()) {
    const m = c.meal;
    if (!m?.body || m.body.roomId !== roomId || now >= m.to || !sameBody(tr, m.body)) continue;
    const share = Math.round(m.body.meat * Math.max(0, Math.min(1, (m.to - now) / Math.max(1, m.to - m.from))));
    at.push(`${c.templateId} (${share} still on its share, ${Math.ceil((m.to - now) / 1000)}s)`);
  }
  const age = Math.round((now - tr.at) / 60_000);
  // ...and its marks, if it died with any (2026-12-12), as the living read lists them
  return `  keeper: body ${id} · meat ${left}/${full} left · ${eaten} eaten (${full ? Math.round(100 * eaten / full) : 0}%) · lying ${age}m · traits: ${tr.traits?.length ? tr.traits.join(", ") : "none"}`
    + (at.length ? `\n  eating it: ${at.join(", ")}` : "\n  eating it: nothing");
}
function sameBody(t: Trace, b: MealBody): boolean {
  return CORPSE_TRACES.has(t.kind) && bodyKey(t) === mealKey(b);
}
// The body a meal came off, the one being finished first.
function bodyLying(z: ZoneDO, b: MealBody): Trace | undefined {
  const list = z.traces.get(b.roomId) ?? [];
  return list.find((t) => sameBody(t, b) && t.meat === 0) ?? list.find((t) => sameBody(t, b) && t.meat !== undefined);
}
// A body with nothing left on it leaves the floor once no one is still eating it.
function clearEaten(z: ZoneDO, b: MealBody | undefined): void {
  if (!b) return;
  const list = z.traces.get(b.roomId);
  const idx = list ? list.findIndex((t) => sameBody(t, b) && t.meat === 0) : -1;
  if (!list || idx === -1) return;
  for (const o of z.creatures.values()) {
    const ob = o.meal?.body;
    if (ob && ob.roomId === b.roomId && mealKey(ob) === mealKey(b) && o.hp > 0) return;
  }
  list.splice(idx, 1);
  if (list.length === 0) z.traces.delete(b.roomId);
  z.refreshRoomCtx(b.roomId);
}

// NOTHING FEEDS THESE (2026-12-01 audit): the crabs that march, the Gaunt, the
// chainman and the fever rat counted hunger up and nothing in the world ever fed
// them or acted on it, so they stood "restless with hunger" for nothing.
const NEVER_FED = new Set(["the-great-crab", "the-great-devil-crab", "the-gaunt", "the-chainman", "fever-rat",
  "the-grey-dam", // her hounds bring it to her (downs.ts)
  ...FED_APART, // the wet pony and the reivers (works-life.ts)
]);

export function hungers(templateId: string): boolean {
  // A CREATURE THE SIM GIVES NO WAY TO EAT MUST NOT DISPLAY HUNGER (rome,
  // 2026-08-08, reading "A root-thing is here, restless with hunger"). The rule
  // was already here for the drowners and the rest; the wood's non-eaters were
  // simply never added, so seven of its thirteen banked hunger to the cap and
  // sat there advertising it. Note the callers all do `else hunger = 0`, so
  // adding a line here CLEARS what the old rules already banked — the live
  // world repairs itself on the next tick with no reseed.
  //
  // ROOTED is earth and root and does not eat (the root-thing already has
  // bleed 0 — nothing in it pumps). PROVISIONED are men with camps and larders.
  // Anything with a real feeding route — graze, corpse, prey, or you — is not
  // on this list and hungers exactly as it always did.
  //
  // SENTINELS too (rome, 2026-10-24: the hounds were not actually eating). Their
  // only route was prey walking in, and the wander rule turns everything away
  // from a sentinel's post, and a sentinel never leaves it. So nothing ever
  // came, and the hunger banked to the cap behind a door nobody passed.
  return !HOLLOW.has(templateId) && !CORRODERS.has(templateId) && !DROWNERS.has(templateId)
    && !HOARDERS.has(templateId) && !ROOTED.has(templateId) && !PROVISIONED.has(templateId)
    && !SENTINELS.has(templateId) && !NEVER_FED.has(templateId);
}

// HOW FAST IT BURNS — the companion to hungers(), and here for the same reason
// that predicate is: there are THREE places creature hunger accrues, and the
// last rule written by hand at one of them was written at one of them only.
//
// HUNGER_PER_MIN is the sheltered rate. A hard cold costs a warm body more than
// it denies it (zone-data COLD_HUNGER_MULT has the measurement), so the same
// weather that shuts the grazing also spends the animal faster while it waits.
// The two halves are what make the rule bite; either alone is a rounding error.
//
// coldBites is the same predicate the forage block reads, so the ground that
// refuses a meal is exactly the ground that charges for the wait — no third
// definition of "cold enough" to drift. Anything that does not hunger at all
// never reaches here: the callers gate on hungers() first.
// from..to: the stretch being billed, so only the part of it spent asleep is
// billed at the sleeper's rate (a nap is minutes; one offline bill can be hours).
// Left out, a sleeper is taken as asleep throughout.
export function hungerRate(z: ZoneDO, creature: Creature, sheltered = false, from?: number, to?: number): number {
  // STARVELING burns it faster than its kind does, always — so it reaches
  // HUNGRY_AT sooner, hunts sooner, scavenges bolder, and is far likelier to be
  // at STARVING_AT when you meet it, which is where the behaviour tables start
  // treating a lone wanderer as meat. It stacks with the cold, deliberately: a
  // starveling in a cold snap is the animal that comes at you.
  const starving = creature.traits?.includes("starveling") ? MOB_STARVELING_MULT : 1;
  // ...and the summit's animal burns it far slower than anything else alive: it
  // eats seldom and enormously, and its appetite is now the ONLY thing that puts
  // it in the air (drakePassage), so this constant is the passage's cadence.
  const big = SUMMIT_BOSSES.has(creature.templateId) ? DRAKE_HUNGER_MULT : 1;
  const slow = SLOW_EATERS[creature.templateId] ?? 1;
  // A HEAP KEEPS ITS WARMTH (huddled): kin asleep together pay the sheltered rate.
  // sheltered: the replay of hours already gone, whose weather nobody kept (zone.catchUp)
  const cold = !sheltered && events.coldBites(z, creature.roomId) && !huddled(z, creature);
  // ASLEEP, IT BURNS LESS (2026-12-21): a sleeper's hunger climbs at SLEEP_HUNGER_MULT.
  const sleep = 1 - asleepShare(creature, from, to) * (1 - SLEEP_HUNGER_MULT);
  return (cold ? HUNGER_PER_MIN * COLD_HUNGER_MULT : HUNGER_PER_MIN) * starving * big * slow * sleep;
}

/** How much of from..to it sleeps through: none awake, up to its wake time asleep. */
export function asleepShare(c: Creature, from?: number, to?: number): number {
  if (!c.asleep) return 0;
  if (from === undefined || to === undefined) return 1;
  if (to <= from) return 1;
  const until = Math.min(c.sleepUntil ?? from, to);
  return Math.max(0, Math.min(1, (until - from) / (to - from)));
}

// THE HUDDLE (2026-12-09). The rat that curls against a resting wanderer is
// warmth; so is its own kind. In the cold, the living of one line go where
// their kind already is (stepOnce), lie down together sooner (naps), and a
// heap of them asleep on one floor burns hunger at the sheltered rate instead
// of the cold's (hungerRate). A stray caught alone pays the whole of it.
// Kin is the line, read through the variant, as the heap's words read it. The
// hollow feel no cold and keep no warmth: they never huddle.
export function kinIn(z: ZoneDO, creature: Creature, roomId: string, asleep: boolean): boolean {
  if (HOLLOW.has(creature.templateId)) return false;
  const line = z.variantBase.get(creature.templateId) ?? creature.templateId;
  for (const c of z.creaturesInRoom(roomId)) {
    if (c.id === creature.id || c.hp <= 0 || (asleep && !c.asleep)) continue;
    if ((z.variantBase.get(c.templateId) ?? c.templateId) === line) return true;
  }
  return false;
}
// Asleep, with kin asleep beside it: the heap.
export function huddled(z: ZoneDO, creature: Creature): boolean {
  return !!creature.asleep && kinIn(z, creature, creature.roomId, true);
}

// THE HEARTH'S LIGHT (HEARTH_DRAW_ODDS). Once every HEARTH_DRAW_EVERY_MS, at
// night, every den with a fire burning in it pulls on the hungry next door —
// through an exit they could actually walk, never past a shut door, and never
// into a room already crowded (the noise law's own guard). It draws; it never
// aims. What comes is curious, and what it finds is up to the bar and the
// rattle and whoever is resting there.
const hearthDrawAt = new WeakMap<object, number>();
export function hearthDraws(z: ZoneDO, now: number): void {
  if (!isNight(now)) return;
  if (now - (hearthDrawAt.get(z) ?? 0) < HEARTH_DRAW_EVERY_MS) return;
  hearthDrawAt.set(z, now);
  const lit = new Set<string>();
  for (const s of z.sessions.values()) if (hearthWarm(z, s)) lit.add(s.roomId);
  if (!lit.size) return;
  const world = z.world!;
  for (const roomId of lit) {
    if (!roomForAny(z, roomId)) continue;
    for (const c of z.creatures.values()) {
      if (c.target || c.asleep || c.roomId === roomId || c.aloft !== undefined) continue;
      if (!roomFor(z, roomId, c.templateId)) continue;
      if ((c.hunger ?? 0) < HUNGRY_AT) continue;
      const tmpl = world.mobTemplates.get(c.templateId);
      if (!tmpl || tmpl.is_boss) continue;
      if (FEARS_FIRE.has(c.templateId) || HOLLOW.has(c.templateId)) continue;
      if (DROWNERS.has(c.templateId) || SENTINELS.has(c.templateId) || AGGRESSIVE.has(c.templateId)
        || ROOTED.has(c.templateId) || RUNNERS.has(c.templateId) || HOARDERS.has(c.templateId)) continue;
      const toward = (world.exits.get(c.roomId) ?? []).find(
        (e) => e.to_room === roomId && (!e.key_item || z.openDoors.has(`${c.roomId}:${e.dir}`)),
      );
      if (!toward || !chance(HEARTH_DRAW_ODDS)) continue;
      c.curious = roomId;
      c.nextWanderAt = Math.min(c.nextWanderAt, now + randInt(3000, 10_000));
    }
  }
}

export function creaturesIn(z: ZoneDO, roomId: string): number {
    return z.creaturesInRoom(roomId).length;
  }

/** How much of a room its creatures fill, in sixths of a place (roomTaken). */
export function roomFilled(z: ZoneDO, roomId: string): number {
  const world = z.world!;
  let n = 0;
  for (const c of z.creaturesInRoom(roomId)) n += roomTaken(c.templateId, world.mobTemplates.get(c.templateId)?.max_hp ?? 0);
  return n;
}
/** Whether one more of this kind fits in the room (ROOM_HOLDS, by size). */
export function roomFor(z: ZoneDO, roomId: string, templateId: string): boolean {
  return roomFilled(z, roomId) + roomTaken(templateId, z.world!.mobTemplates.get(templateId)?.max_hp ?? 0) <= ROOM_HOLDS;
}
/** Whether even the smallest thing fits: a room this full calls nothing in. */
export function roomForAny(z: ZoneDO, roomId: string): boolean {
  return roomFilled(z, roomId) + roomTaken(undefined, 1) <= ROOM_HOLDS;
}

// Lurkers only — the crowd rule for an ambush (see LURKER_CROWD). Counting
// every creature would read a room full of RATS as crowded, which is the one
// place a hungry stalker most wants to be.
export function lurkersIn(z: ZoneDO, roomId: string, exceptId: string): number {
    let n = 0;
    for (const c of z.creatures.values()) {
      if (c.id !== exceptId && c.roomId === roomId && LURKERS.has(c.templateId)) n++;
    }
    return n;
  }

// THE OWL HUNTS IN SILENCE: at night, no footfall, no wind-up.
export function hushed(creature: Creature): boolean {
  return (SILENT_HUNTERS.has(creature.templateId) && isNight()) || styles.stalking(creature);
}

// THE VULTURES WAIT (WAITING_VULTURES). Somebody badly hurt within a few rooms
// draws them; they walk in, settle a little way off and watch. They never
// attack for it - they are waiting, which is worse. Mend past half and they
// go; die, and they are first at the body, because the scavenger's own meal
// rules take over from there.
const vultureCheck = new WeakMap<ZoneDO, number>();
export function vulturesWait(z: ZoneDO, now: number): void {
  if ((vultureCheck.get(z) ?? 0) > now) return;
  vultureCheck.set(z, now + VULTURE_CHECK_MS);
  const hurt = [...z.sessions.values()].filter((s) => s.hp > 0 && s.hp < s.maxHp * WOUNDED_FRACTION && z.reachable(s) && !z.outOfWorld(s));
  for (const c of z.creatures.values()) {
    if (!WAITING_VULTURES.has(c.templateId) || c.target || c.asleep || c.aloft !== undefined) continue;
    if (c.waitsOn) {
      const s = z.sessions.get(c.waitsOn);
      if (!s || s.hp <= 0 || s.hp >= s.maxHp * VULTURE_LOSE_AT || z.outOfWorld(s) || !z.reachable(s)
          || z.roomDist(c.roomId, s.roomId) > VULTURE_SMELL_ROOMS * 2) {
        const lost = c.waitSettled && s && s.hp > 0 && s.roomId === c.roomId;
        c.waitsOn = undefined; c.waitSettled = undefined; c.walkingTo = undefined;
        if (lost) {
          const t = z.world!.mobTemplates.get(c.templateId)!;
          z.roomFeed(c.roomId, `${cap(t.name)} loses interest in you.`, undefined, false);
          c.nextWanderAt = now; // and walks off on its next step
        }
        continue;
      }
    } else {
      const s = hurt.find((p) => z.roomDist(c.roomId, p.roomId) <= VULTURE_SMELL_ROOMS);
      if (!s) continue;
      c.waitsOn = s.pubkey;
    }
    const s = z.sessions.get(c.waitsOn)!;
    if (c.roomId === s.roomId) {
      c.walkingTo = undefined;
      if (!c.waitSettled) {
        c.waitSettled = true;
        const t = z.world!.mobTemplates.get(c.templateId)!;
        z.send(s, `${cap(t.name)} comes down a little way off and settles. It does not come at you. It is waiting.`);
        z.roomFeed(c.roomId, `${cap(t.name)} comes down near ${s.name} and settles to wait.`, s.pubkey, false);
        z.refreshRoomCtx(c.roomId);
      }
    } else {
      c.waitSettled = false;
      c.walkingTo = s.roomId;
      c.nextWanderAt = Math.min(c.nextWanderAt, now); // it goes now, not on its idle clock
    }
  }
}

// A vulture beside the one it is waiting on does not wander off.
export function waitingHere(z: ZoneDO, c: Creature): boolean {
  if (styles.holdsHere(z, c)) return true;
  if (!c.waitsOn) return false;
  const s = z.sessions.get(c.waitsOn);
  return !!s && s.roomId === c.roomId;
}

// Who the Drowned God has spoken to or fought, and when (pubkey -> ms). Kept in
// memory like the keeper's own (ratking.keeperSaid): a deploy forgets it.
export const godMet = new Map<string, number>();
export function pruneGodMemory(now: number): void {
  for (const [key, at] of godMet) if (now - at >= GOD_REMEMBERS_MS) godMet.delete(key);
}
export function godRemembers(pubkey: string, now: number): boolean {
  const at = godMet.get(pubkey);
  if (at !== undefined && now - at < GOD_REMEMBERS_MS) return true;
  godMet.delete(pubkey);
  return false;
}
