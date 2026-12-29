// BIRDS FLY OUT TO FEED (rome, 2026-11-06). A bird lives on foot
// around its home like anything else. When it is hungry and nothing it eats is on
// that ground, it takes off, is off the map while it flies (the drake's `aloft`,
// which every room index already honours), and comes down by the nearest food.
// Once down it feeds or hunts by the ordinary rules, then flies home; if it finds
// nothing it goes home hungry and rests before it tries again. A hunter whose prey
// has left does not sit out its time: it flies to the next thing it eats. A bird in a fight,
// held, hurt or asleep does not go, so flying is never an escape.
import { groupsChanged } from "./group-revision";
import type { ZoneDO } from "./zone";
import { searchRooms } from "./room-distances";
import type { Creature } from "./zone-types";
import { forageGround, floodFeeds, floodedHere, hungers, bodyFor, deadEatsAt, eatingNow, roomFor, markArrived } from "./ai";
import { MOUNTAIN_QUARTER_ROOMS } from "./detail";
import { cap, isNight } from "./zone-util";
import * as beasts from "./beasts";
import { iced } from "./lake-ice";
import { LAKE_ROOMS, SWIMS } from "./works-life";
import {
  CARRION_ROOMS, CORPSE_TRACES, CROWD_CAP, FLIGHT_CHECK_MS, FLIGHT_LOOK_MS, FLIGHT_MIN_MS, FLIGHT_MS_PER_ROOM, FLIGHT_RANGE, FLIGHT_REST_MS,
  FLIGHT_STAY_MS, FOOD_FLIERS, GRAZERS, HUNGRY_AT, INDOOR_ROOMS, NOCTURNAL, OUTDOOR_REGIONS, OUTDOOR_ROOMS, PREYS_ON, SCAVENGERS, TERRITORY_RADIUS, WOUNDED_FRACTION,
} from "./zone-data";

const lineOf = (z: ZoneDO, id: string): string => FOOD_FLIERS.has(id) ? id : (z.variantBase.get(id) ?? id);

/** A body lying here with something left on it for this bird: not the third it left as the killer (ai.bodyFor). */
const bodyIn = (z: ZoneDO, c: Creature, room: string): boolean => (z.traces.get(room) ?? []).some((t) => bodyFor(t, c));

/** Whether this room feeds this bird right now. */
export function foodIn(z: ZoneDO, c: Creature, line: string, room: string): boolean {
  const eats = PREYS_ON.get(c.templateId) ?? PREYS_ON.get(line);
  // A SCAVENGER THAT HUNTS FLIES TO THE DEAD TOO (rome, 2026-11-12: the gulls ate
  // bodies only where they stood, so the crossing's dead lay where they fell).
  if ((SCAVENGERS.has(c.templateId) || SCAVENGERS.has(line)) && bodyIn(z, c, room)) return true;
  if (eats?.size && z.creaturesInRoom(room).some((o) => eats.has(o.templateId) && !o.hidden)) return true;
  // A bird that grazes and hunts both (the heron) flies to either (rome, 2026-11-08).
  if (floodFeeds(z, c.templateId, room) || floodFeeds(z, line, room)) return true; // the flood feeds the heron (audit 12.3)
  if (GRAZERS.has(c.templateId) || GRAZERS.has(line)) return forageGround(z, c.templateId, room) && !floodedHere(z, room);
  if (eats?.size) return false;
  return bodyIn(z, c, room); // bodies, never the bone floors (rome, 2026-11-08)
}

/** Run off that room a little while ago, and keeping away from it still. */
const keptOff = (c: Creature, room: string, now: number): boolean => !!c.avoids?.some((a) => a.roomId === room && a.until > now);

/** Open sky over it: a bird does not fly into a cave, a keep or a cellar. */
const underSky = (z: ZoneDO, room: string): boolean => {
  const region = z.regionOf(room);
  if (region === "north" && INDOOR_ROOMS.has(room)) return false; // nor into a house, a barn or the alehouse up there (2026-12-25)
  return OUTDOOR_ROOMS.has(room) || OUTDOOR_REGIONS.has(region);
};

/** Somewhere for this bird to put its feet: not the open lake, unless it is one that goes on the
 *  water (2026-12-29: one flew to a body out there and walked about on the lake). */
const footing = (z: ZoneDO, c: Creature, room: string): boolean => !LAKE_ROOMS.has(room) || SWIMS.has(c.templateId) || iced(z);

/** A full room draws no more birds, the same limit walking animals keep (roomFor, by size). */
const hasSpace = (z: ZoneDO, room: string, templateId: string): boolean => roomFor(z, room, templateId);

/** Where a bird comes down when its own home is full, or it was just run off it: the closest ground with space.
 *  With none near, it comes down at home all the same, over the limit: the one
 *  place a room is let past full, so a bird is never left circling for good. */
function nearHome(z: ZoneDO, c: Creature, home: string, now: number): string {
  const world = z.world!;
  for (const room of z.nearby(home, TERRITORY_RADIUS).keys()) {
    if (z.regionOf(room) !== z.regionOf(home) || !underSky(z, room) || world.entryRooms.has(room) || world.safeRooms.has(room)) continue;
    if (footing(z, c, room) && hasSpace(z, room, c.templateId) && !keptOff(c, room, now)) return room;
  }
  return home;
}

/** The nearest food in the air's reach, unless there is some on the ground it can walk.
 *  `feeds` says what counts: anything it eats, or only the dead (bodyIn). A room it
 *  was just run off is left alone until that wears off (2026-12-08: a raven driven
 *  from a body went next door and flew straight back down onto it). */
function findFood(
  z: ZoneDO, c: Creature, line: string, now: number, nearToo = false,
  feeds: (room: string) => boolean = (room) => foodIn(z, c, line, room),
): { room: string; dist: number } | undefined {
  const world = z.world!;
  const summit = MOUNTAIN_QUARTER_ROOMS.summit ?? [];
  const region = z.regionOf(c.home ?? c.roomId);
  // nearby visits rooms nearest first, in exit order for ties.
  return searchRooms(z, c.roomId, FLIGHT_RANGE, (reach) => {
    for (const room of reach.keys()) {
      if (z.regionOf(room) !== region || !underSky(z, room) || world.entryRooms.has(room) || world.safeRooms.has(room) || summit.includes(room)) continue;
      if (keptOff(c, room, now) || !footing(z, c, room)) continue;
      if (feeds(room) && hasSpace(z, room, c.templateId)) {
        const dist = reach.get(room)!;
        return nearToo || dist > TERRITORY_RADIUS ? { room, dist } : undefined;
      }
    }
    return undefined;
  });
}

/** It eats only the dead (no prey, no grazing): nothing to find on foot on the way, so near bodies are worth the flight (rome, 2026-11-07). */
const eatsOnlyDead = (c: Creature, line: string): boolean =>
  !(PREYS_ON.get(c.templateId) ?? PREYS_ON.get(line))?.size && !GRAZERS.has(c.templateId) && !GRAZERS.has(line);

/** It eats the dead, whatever else it eats: the gulls hunt and scavenge both. */
const eatsDead = (c: Creature, line: string): boolean =>
  eatsOnlyDead(c, line) || SCAVENGERS.has(c.templateId) || SCAVENGERS.has(line);

/** Ready to fly to a body: as hungry as it has to be to eat one at its feet, and at any
 *  hour (2026-12-29: a bird ate the dead at 20 and flew to them only at 50, and never
 *  after dark, so a body lay whole half the day). Live food still waits for HUNGRY_AT
 *  and the bird's own hours. */
const wantsDead = (c: Creature, line: string): boolean =>
  eatsDead(c, line) && hungers(c.templateId) && (c.hunger ?? 0) >= deadEatsAt(c.templateId);
const inHours = (c: Creature, now: number): boolean => NOCTURNAL.has(c.templateId) ? isNight(now) : !isNight(now);
/** A body it can walk to from here, and was not run off. */
const deadNear = (z: ZoneDO, c: Creature, now: number): boolean => {
  for (const room of z.nearby(c.roomId, TERRITORY_RADIUS).keys()) if (bodyIn(z, c, room) && footing(z, c, room) && !keptOff(c, room, now)) return true;
  return false;
};

/** The next meal to fly to: the dead first, for anything that eats them. A gull looked
 *  for the nearest thing it eats, alive or dead, and the crossing always has a rat or a
 *  crab within a walk, so no gull ever flew to a body (2026-12-08). */
function nextMeal(z: ZoneDO, c: Creature, line: string, now: number, nearToo: boolean, live: boolean): { room: string; dist: number } | undefined {
  return (wantsDead(c, line) ? findFood(z, c, line, now, true, (room) => bodyIn(z, c, room)) : undefined)
    ?? (!live || eatsOnlyDead(c, line) ? undefined : findFood(z, c, line, now, nearToo));
}

/** The next body, for a bird that is down and still wants one (one that eats only the dead went
 *  home to rest with others lying about, 2026-12-29). Out feeding, one that hunts and scavenges both does not settle for live prey while
 *  there is a body to fly to: none it can walk to, and one in reach. */
function bodyAfield(z: ZoneDO, c: Creature, line: string, now: number): { room: string; dist: number } | undefined {
  if (!eatsDead(c, line) || !lookedRound(c, now) || now < (c.flightRestUntil ?? 0)) return undefined;
  if (deadNear(z, c, now)) return undefined;
  const body = findFood(z, c, line, now, true, (room) => bodyIn(z, c, room));
  if (!body) c.flightRestUntil = now + FLIGHT_LOOK_MS; // not searched for again every check
  return body;
}

/** A bird down at a meal with nothing left there for it: given a minute on the ground, and not blown from a rush or on a chase.
 *  A hunter's prey walks off; a carrion bird's body is eaten by others before it lands, and it looks again just the same
 *  (rome, 2026-11-08: a vulture starving at 99 sat out its stay twelve rooms from home with bodies a few rooms off). */
function lookedRound(c: Creature, now: number): boolean {
  return now >= c.awayUntil! - FLIGHT_STAY_MS + FLIGHT_LOOK_MS && (c.huntRestUntil ?? 0) <= now && !c.chase;
}
function preyHasLeft(z: ZoneDO, c: Creature, line: string, now: number): boolean {
  if (!(PREYS_ON.get(c.templateId) ?? PREYS_ON.get(line))?.size && !eatsOnlyDead(c, line)) return false;
  if (!lookedRound(c, now)) return false;
  // It walks the ground round where it landed, so prey it can walk to has not left.
  for (const room of z.nearby(c.awayAt ?? c.roomId, TERRITORY_RADIUS).keys()) if (foodIn(z, c, line, room) && footing(z, c, room) && !keptOff(c, room, now)) return false;
  return true;
}

function canGo(z: ZoneDO, c: Creature): boolean {
  if (c.target || c.asleep || c.stunned || c.heldBy || c.holding || c.hidden || c.drift !== undefined || c.waitsOn) return false; // a vulture waiting on the hurt stays
  const t = z.world!.mobTemplates.get(c.templateId);
  if (!t || c.hp < t.max_hp * (1 - WOUNDED_FRACTION)) return false;
  if (c.awayUntil === undefined && !underSky(z, c.roomId)) return false; // indoors it has no way up
  for (const s of z.sessions.values()) if (s.target === c.id) return false;
  return true;
}

/** Why a bird at full hunger is not in the air looking for food, for the hourly hunger
 *  log (hungerlog.ts). Asks the same things tick and canGo ask, in the same order.
 *  A coarse word only: no room, no id. */
export function grounded(z: ZoneDO, c: Creature, now: number): string | undefined {
  const line = lineOf(z, c.templateId);
  if (!FOOD_FLIERS.has(line)) return undefined;
  if (c.aloft !== undefined) return "flying";
  if (c.target || [...z.sessions.values()].some((s) => s.target === c.id)) return "fighting";
  if (c.asleep) return "asleep";
  if (c.stunned || c.heldBy || c.holding || c.hidden || c.drift !== undefined || c.waitsOn) return "held";
  const t = z.world!.mobTemplates.get(c.templateId);
  if (!t || c.hp < t.max_hp * (1 - WOUNDED_FRACTION)) return "wounded";
  if (c.awayUntil === undefined && !underSky(z, c.roomId)) return "indoors";
  if (eatingNow(c, now)) return "eating";
  if (c.awayUntil !== undefined) return "down-away";
  if (now < (c.flightRestUntil ?? 0)) return "resting";
  if (!eatsDead(c, line) && !inHours(c, now)) return "out-of-hours"; // the dead are flown to at any hour
  if (eatsDead(c, line) && bodyIn(z, c, c.roomId)) return "on-a-body";
  return "found-nothing";
}

/** Done with a meal away, and already standing at home: no flight, it is simply home. */
function homeAlready(z: ZoneDO, c: Creature, now: number): boolean {
  if (c.roomId !== (c.home ?? c.roomId)) return false;
  c.awayUntil = undefined; c.awayAt = undefined;
  c.nextWanderAt = now;
  if (wantsDead(c, lineOf(z, c.templateId)) || (hungers(c.templateId) && c.hunger >= HUNGRY_AT)) c.flightRestUntil = now + FLIGHT_REST_MS;
  z.noteCreaturesChanged();
  return true;
}

function takeOff(z: ZoneDO, c: Creature, to: string, dist: number, now: number): void {
  const t = z.world!.mobTemplates.get(c.templateId)!;
  const from = c.roomId;
  z.roomFeed(from, `${cap(t.name)} opens its wings and is gone.`, undefined, false);
  c.home ??= from;
  c.flightTo = to;
  beasts.note(z, "flights", now);
  c.aloft = now + Math.max(FLIGHT_MIN_MS, dist * FLIGHT_MS_PER_ROOM);
  c.awayUntil = undefined; c.awayAt = undefined;
  c.huntFor = undefined;
  z.noteCreaturesChanged();
  z.fxPose(from, c.templateId, "away", c.id); // seen to take off and go up out of the picture (public.ts), before the room drops it
  z.refreshRoomCtx(from);
}

function land(z: ZoneDO, c: Creature, now: number): void {
  const t = z.world!.mobTemplates.get(c.templateId)!;
  const home = c.home ?? c.roomId;
  let to = c.flightTo && z.world!.rooms.has(c.flightTo) ? c.flightTo : home;
  if (!hasSpace(z, to, c.templateId) || !footing(z, c, to)) {
    if (to !== home) { // the room filled while it flew, or the ice went: it turns for home instead
      const dist = z.nearby(to, FLIGHT_RANGE).get(home) ?? FLIGHT_RANGE;
      c.flightTo = home;
      c.aloft = now + Math.max(FLIGHT_MIN_MS, dist * FLIGHT_MS_PER_ROOM);
      return;
    }
    to = nearHome(z, c, home, now);
  }
  // A body in its own home is still one it was run off (2026-12-08): it comes down beside.
  if (to === home && keptOff(c, home, now)) to = nearHome(z, c, home, now);
  c.roomId = to;
  markArrived(c, now); // down out of the air: seen before anything goes for it
  const wentHome = c.flightTo === home;
  c.flightTo = undefined;
  c.aloft = undefined;
  if (wentHome) {
    c.awayUntil = undefined;
    c.awayAt = undefined;
    if (wantsDead(c, lineOf(z, c.templateId)) || (hungers(c.templateId) && c.hunger >= HUNGRY_AT)) c.flightRestUntil = now + FLIGHT_REST_MS;
  } else {
    // DOWN, IT WALKS (rome, 2026-11-07). It was held in the one room it landed
    // in for the whole stay; now it hunts or picks over the rooms round it on
    // foot (ai.creatureMoves anchors it here), and flies when fed or at the end.
    c.awayUntil = now + FLIGHT_STAY_MS;
    c.awayAt = to;
    c.nextWanderAt = now;
  }
  z.noteCreaturesChanged();
  z.roomFeed(to, `${cap(t.name)} comes down out of the sky.`, undefined, false);
  // the picture brings it down too (public.ts): sent BEFORE the room (2026-12-11), or it
  // was drawn standing for a moment, then jumped into the sky to come down
  z.fxPose(to, c.templateId, "landing");
  z.refreshRoomCtx(to);
}

export function tick(z: ZoneDO, now: number): void {
  const state = z.groups;
  if (now - (state.flownAt ?? 0) < FLIGHT_CHECK_MS) return;
  groupsChanged(state);
  state.flownAt = now;
  for (const c of [...z.creatures.values()]) {
    const line = lineOf(z, c.templateId);
    if (!FOOD_FLIERS.has(line)) continue;
    if (c.aloft !== undefined) {
      if (c.flightTo && c.flightTo !== (c.home ?? c.roomId) && eatsDead(c, line) && !foodIn(z, c, line, c.flightTo)) {
        // THE BODY WAS EATEN WHILE IT FLEW (rome, 2026-11-09: one dead vulture
        // brought birds down one after another onto bare bone). It turns for the
        // next body in reach, or for home, rather than coming down on nothing.
        // One that hunts too turns only for another body: with none it comes down
        // where it was going and hunts there, since live prey may only have stepped off.
        const food = findFood(z, c, line, now, true, (room) => bodyIn(z, c, room));
        if (!food && !eatsOnlyDead(c, line)) {
          if (now >= c.aloft) land(z, c, now);
          continue;
        }
        const to = food?.room ?? c.home ?? c.roomId;
        const dist = food?.dist ?? z.nearby(c.flightTo, FLIGHT_RANGE).get(to) ?? FLIGHT_RANGE;
        c.flightTo = to;
        c.aloft = now + Math.max(FLIGHT_MIN_MS, dist * FLIGHT_MS_PER_ROOM);
        z.noteCreaturesChanged();
        continue;
      }
      if (c.flightTo && now >= c.aloft) land(z, c, now);
      continue;
    }
    if (!canGo(z, c)) continue;
    // IT FINISHES ITS MEAL FIRST (rome, 2026-11-09: the scavengers kept flying off
    // the body). The bite takes its hunger under HUNGRY_AT at once, so a bird down
    // at a body went home on the next check with the meal hardly begun.
    if (eatingNow(c, now)) continue;
    const hungry = hungers(c.templateId) && c.hunger >= HUNGRY_AT;
    const dead = wantsDead(c, line);
    if (c.awayUntil !== undefined) {
      const body = dead && now < c.awayUntil ? bodyAfield(z, c, line, now) : undefined;
      if (body) takeOff(z, c, body.room, body.dist, now);
      else if (now >= c.awayUntil || !(hungry || (dead && (deadNear(z, c, now) || !lookedRound(c, now))))) { // come for a body, it stays until it has eaten
        if (homeAlready(z, c, now)) continue;
        const home = c.home ?? c.roomId;
        const dist = z.nearby(c.roomId, FLIGHT_RANGE).get(home) ?? FLIGHT_RANGE;
        takeOff(z, c, home, dist, now);
      } else if (preyHasLeft(z, c, line, now)) {
        // A hunter's meal walks off, where a scavenger's does not: it looks again
        // for what it eats, near or far, and in the wrong hours or with nothing
        // in reach it goes home.
        const food = nextMeal(z, c, line, now, true, inHours(c, now));
        if (food) takeOff(z, c, food.room, food.dist, now);
        else if (!homeAlready(z, c, now)) {
          const home = c.home ?? c.roomId;
          takeOff(z, c, home, z.nearby(c.roomId, FLIGHT_RANGE).get(home) ?? FLIGHT_RANGE, now);
        }
      }
      continue;
    }
    const live = hungry && inHours(c, now); // after live food in its own hours, after the dead at any
    if (!(live || dead) || now < (c.flightRestUntil ?? 0)) continue;
    // A carrion bird already standing on its meal does not fly; one with bodies
    // two or three rooms off flies to them instead of passing them over.
    if (eatsDead(c, line) && bodyIn(z, c, c.roomId)) continue;
    const food = nextMeal(z, c, line, now, false, live);
    if (food) takeOff(z, c, food.room, food.dist, now);
    else c.flightRestUntil = now + FLIGHT_LOOK_MS * (0.75 + Math.random() * 0.5); // spread out, so the birds don't all search on one beat
  }
}
