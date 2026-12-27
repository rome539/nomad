// THE QUIET LIFE: ONE UNWATCHED ANIMAL THROUGH A STRETCH OF TIME (2026-12-19,
// world audit 12.2). The far world's slow clock (every 30s, while anyone is on)
// and the night replay (steps of minutes to hours, while nobody is) used to keep
// two copies of these rules, and the copies drifted apart three times (B1-B3:
// the hunger rate, healing a bleeder, the bird in the air). Both call this now,
// so an animal nobody is watching lives the same life either way.
//
// The stretch is split into the slow clock's own beats (SLOW_ECOLOGY_MS): the
// slow clock's 30s is one beat, a 10-minute replay step is twenty. Each beat the
// animal may wake, doze off (10.1), go for water (10.1), and hunt or fight; it
// takes one wander step at the stretch's end when one is due, as the replay
// always did. The beats are capped (CATCHUP_HUNT_BEATS_MAX), so the first login
// after weeks away stays bounded.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import type { MobTemplate } from "./world";
import * as tollmen from "./tollmen";
import * as goodleave from "./goodleave";
import * as wildPlaces from "./wild-places";
import * as ai from "./ai";
import * as groups from "./groups";
import { markHunger } from "./hungerlog";
import { starves } from "./starve";
import {
  bossStands, PATROLS, BROODERS, DROWNERS, WALKING_DEAD, SENTINELS, AGGRESSIVE, ROOTED, FLEE_BELOW,
  CREATURE_HEAL_PER_MIN, HUNGER_MAX, ESCAPE_TMPL, HOARDERS, haulsLoot, SLOW_ECOLOGY_MS, CATCHUP_HUNT_BEATS_MAX, TICK_MS,
} from "./zone-data";

// What a stretch did, for the catch-up's work line.
export type QuietWork = { tries: number; moves: number };

// How many of the slow clock's beats a stretch holds.
export function beatsIn(ms: number): number {
  return Math.max(1, Math.min(CATCHUP_HUNT_BEATS_MAX, Math.round(ms / SLOW_ECOLOGY_MS)));
}

// May this animal take an idle wander step at all? The same "stays put" rules
// the live tick keeps: brooders keep the nest, the drowned hold their water,
// sentinels their post, the rooted their room, a boss its lair unless it walks
// a route, and the hurt don't stroll.
function mayWander(c: Creature, tmpl: MobTemplate): boolean {
  return (!bossStands(tmpl) || !!PATROLS[tmpl.id]) && c.hp >= tmpl.max_hp * FLEE_BELOW
    && !BROODERS.has(c.templateId) && (!DROWNERS.has(c.templateId) || WALKING_DEAD.has(c.templateId))
    && !tollmen.atPost(c) && !goodleave.stays(c) && !wildPlaces.stays(c) && !SENTINELS.has(c.templateId) && (!AGGRESSIVE.has(c.templateId) || ai.walksAnyway(c)) && !ROOTED.has(c.templateId);
}

// Healed right through: a boss sits back down, and the fight it was hurt in is over.
// Nobody who bled it then has any part in its death now (2026-12-26: a wound kept its
// assist for as long as the boss lived, days and restarts included).
export function wholeAgain(c: Creature): void {
  c.phase = 0;
  if (c.hurtBy) c.hurtBy = undefined;
}

// One animal from `from` to `to`. `replay` is the night replay: its hours have
// already happened, so the hunger is billed at the sheltered rate (today's
// weather is not that night's) and the loot scoop, whose grace runs on the real
// clock, stays out. The caller leaves out what it does not own: the slow clock
// skips bosses and the loosed thing (the fast beat has them), the replay keeps
// them for healing, hunger and a boss's patrol, but never for a hunt.
export async function quietLife(z: ZoneDO, c: Creature, tmpl: MobTemplate, from: number, to: number, replay: boolean, work?: QuietWork): Promise<void> {
  if (c.aloft !== undefined) return; // a bird in the air is in no room (B3): it comes down when the world runs
  c.target = null; // nobody out here to fight
  const mins = (to - from) / 60_000;
  // THE BODY GOES ON, ASLEEP OR AWAKE. A bleed pauses unwatched and an open
  // wound does not close (B2); the hunger is the animal's own rate (B1).
  if (!c.bleedTicks) c.hp = Math.min(tmpl.max_hp, c.hp + CREATURE_HEAL_PER_MIN * mins);
  if (c.hp >= tmpl.max_hp) wholeAgain(c);
  if (ai.hungers(c.templateId)) {
    // NO HUNGER WHILE THE SERVER IS OFF (2026-12-22): the replay of hours nobody
    // was on adds none - the night walks one step a stretch, too few to hunt by, so
    // it must not starve by them. The starving wait skips them too (starve.pauseWaits).
    const before = c.hunger, added = replay ? 0 : ai.hungerRate(z, c, replay, from, to) * mins;
    c.hunger = Math.min(HUNGER_MAX, before + added);
    if (!replay) {
      markHunger(c, before, added, from, to); // when it reached full hunger (hungerlog.ts)
      if (starves(z, c, tmpl, to)) return; // six hours at full hunger (starve.ts)
    }
    ai.digest(z, c, to); // a meal already begun goes on, asleep or not
  } else c.hunger = 0; // clears whatever older rules banked, so a drowner isn't stuck restless
  if (c.grudges.length) {
    const ms = ai.forgetMs(z, tmpl);
    c.grudges = c.grudges.filter((g) => to - g.at < ms);
  }
  const hunts = !tmpl.is_boss && c.templateId !== ESCAPE_TMPL;
  const beats = beatsIn(to - from);
  const span = (to - from) / beats; // one beat's length
  const napTicks = Math.max(1, Math.round(span / TICK_MS));
  let fed = false;
  for (let k = 0; k < beats; k++) {
    if (c.hp <= 0 || !z.creatures.has(c.id)) return; // killed in this sweep
    const at = from + Math.round((k + 1) * (to - from) / beats);
    // A sleeper sleeps its beats out, and wakes before it walks.
    if (c.asleep) {
      if (at < (c.sleepUntil ?? 0)) continue;
      c.asleep = false;
      c.sleepUntil = undefined;
    }
    // Only the living and awake start a meal, the dead first, then the floor:
    // once a stretch, since its hunger was billed once above.
    if (!fed) {
      fed = true;
      ai.feedsOnDead(z, c, true, at);
      if (ai.hungers(c.templateId) && c.hunger >= ai.eatsAt(c.templateId)) ai.creatureEatsHere(z, c, true, at, replay);
    }
    if (BROODERS.has(c.templateId)) ai.broodBirths(z, c, at);
    if (!replay && (HOARDERS.has(c.templateId) || haulsLoot(c.templateId))) ai.scavengerScoops(z, c);
    // THE SMALL LIVES OUT HERE TOO (10.1): it dozes by the hour, as it does in
    // sight of someone, and the drinkers keep their clock to the water.
    ai.naps(z, c, at, napTicks, replay);
    if (c.asleep) continue;
    ai.waters(z, c, at, span, replay); // a long beat still finds it on time, and the night's water is not under today's rain
    let hunted = false;
    if (hunts) {
      if (work) work.tries++;
      hunted = (ai.mayWorry(c) && await ai.worryPrey(z, c, at))
        || (ai.mayHunt(c) && await ai.predation(z, c, at))
        || (ai.mayRival(c) && await ai.rivalsFight(z, c, at))
        || (groups.mayHoldGround(z, c) && await groups.holdGround(z, c, at))
        || (groups.mayHoldBody(z, c) && await groups.holdBody(z, c, at))
        || (groups.mayMobEagle(z, c) && await groups.mobEagle(z, c, at))
        || (groups.mayHoldLand(z, c) && await groups.holdLand(z, c, at));
      c.target = null;
    }
    // ONE WANDER STEP A STRETCH, at its end, as the replay always walked (rome,
    // 2026-12-19): walking every beat doubled the morning's wake, so the night
    // walks as it did and only the dozing, the water and the hunts keep the pace.
    if (!hunted && k === beats - 1 && c.nextWanderAt <= at && mayWander(c, tmpl) && c.hp > 0 && z.creatures.has(c.id)) {
      if (work) work.moves++;
      // AWAITED, one creature at a time (2026-12-04): a parked move per animal
      // per sweep held ~165 MB at the first login after a long night.
      await ai.creatureMoves(z, c, at, "wander", true);
    }
  }
}
