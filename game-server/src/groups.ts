// THE MOUNTAIN'S GROUPS (rome, 2026-11-06). Where an animal settles is chance,
// with food tipping the odds, so the mountain is laid out differently as animals
// die and move. Some lines live in company (MOUNTAIN_GROUPS): a group shares one
// home, new animals join it while it has room, and a share of the line goes alone.
//
// A group broken down to one or none is finished: the last one left goes on as a
// loner and nothing new settles on that ground for a while, so the next group is
// somewhere else. Hunger moves them too: a group, or a loner, that has been hungry
// for GROUP_LEAN_MS gives up its ground and picks again. It walks there by the
// ordinary territory walk; nothing teleports.
import { groupsChanged } from "./group-revision";
import { landFor } from "./works-life";
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { chance, randInt, uuid } from "./rng";
import { cap } from "./zone-util";
import * as beasts from "./beasts";
import * as grass from "./grass";
import { ate, bodyFor, creatureMoves, deadEatsAt, eatingNow, eatsOffKill, edibleBody, hungers, justArrived, livingHomes, offTheBody, preyFalls } from "./ai";
import {
  CARRION_ROOMS, BODY_HOLD_SOUND, GROUND_CHASE_ODDS, GROUND_DRIVEN, GROUND_DRIVEN_LEAVES, GROUND_HOLDERS, GROUND_KILL_ODDS, KILL_FRESH_MS,
  DAY_CYCLE_MS, HOME_FED_EXTRA_DAYS, HOME_MAX_DAYS, HOME_MIN_DAYS, HUNGER_FLOOR, mealOf, RIVAL_AVOID_MS, RIVAL_REST_MS, SMALL_PREY, GROUP_GONE_MS, GROUP_LEAN_MS, GROUP_SWEEP_MS, HUNGRY_AT, roamsIn, groupOf,
  PACK_PREY, PREYS_ON, SCAVENGERS, GRAZERS, SETTLES_BY_PREY, SURFACE_FORAGE, TERRITORY_RADIUS, BROWSERS, CRAG_ROOMS, GRASS_BITES, FLOCKS, SPREAD_ROOSTS,
  WHITE_ROE, PACK_QUARRY, PACK_HUNTERS, PACK_STAG_ODDS, PACK_STAGS, PACK_HUNT_RANGE, HUNT_RECHECK_MS, LAND_HOLDERS, LAND_BITE_ODDS, FOOD_PULL, LEAN_AGAIN_MS,
  BODY_HOLDERS, FORAGE_ROOMS, OWN_FORAGE_ROOMS, bodyOf, MOBBERS, MOB_AT, BODY_CHASE_ODDS, MOB_ODDS, BODY_AVOID_MS, BODY_REST_MS, BROODERS, FLIERS, tiedHome } from "./zone-data";

export interface Group { line: string; region?: string; home: string; size: number; peak: number; leanSince?: number; leanMovedAt?: number; moveAt?: number; kept?: boolean; quarry?: string; quarryAt?: number }
export interface GroupsState { at: number; flownAt?: number; packs: Record<string, Group>; gone: Record<string, number>; tally?: beasts.Tally; lastTally?: beasts.Tally }
export interface Plan { home: string; group?: string; lone?: boolean }

function lineOf(z: ZoneDO, templateId: string): string {
  return roamsIn(templateId) ? templateId : (z.variantBase.get(templateId) ?? templateId);
}

/** The living region a group belongs to. Groups made before the road joined carry no
 *  region; theirs is the one region their line roamed in then. */
export function groupRegion(g: Group): string {
  return g.region ?? roamsIn(g.line) ?? "mountain";
}

/** Where this line's food is in its own region, as room -> how much of it. */
function foodRooms(z: ZoneDO, line: string, now: number, region: string): Map<string, number> {
  const food = new Map<string, number>();
  const eats = new Set<string>([...(PREYS_ON.get(line) ?? []), ...(PACK_PREY.get(line)?.keys() ?? [])]);
  if (eats.size) {
    for (const c of z.creatures.values()) {
      if (c.aloft === undefined && eats.has(c.templateId) && z.regionOf(c.roomId) === region) food.set(c.roomId, (food.get(c.roomId) ?? 0) + 1);
    }
    return food;
  }
  // OFF THE MOUNTAIN THE GRASS RUNS OUT TOO (rome, 2026-11-28), so a grazing room
  // there pulls by what is left on it, the same as the mountain's: every room of
  // the region its line feeds in.
  if (region !== "mountain") {
    if (SCAVENGERS.has(line) && !GRAZERS.has(line)) return food; // a hog that eats the dead besides still homes by its grass (2026-12-04)
    const own = OWN_FORAGE_ROOMS.get(line);
    for (const r of z.world!.rooms.keys()) {
      if (z.regionOf(r) !== region || z.world!.entryRooms.has(r)) continue;
      if (own ? own.has(r) : FORAGE_ROOMS.has(r)) food.set(r, grass.left(z, r, now) / GRASS_BITES);
    }
    return food;
  }
  // A scavenger homes by its roost, the bone ground, though the bones feed it
  // nothing now; a goat by the crags it browses as well as the grass (rome, 2026-11-08).
  const ground = SCAVENGERS.has(line) && !GRAZERS.has(line) ? CARRION_ROOMS : BROWSERS.has(line) ? new Set([...SURFACE_FORAGE, ...CRAG_ROOMS]) : SURFACE_FORAGE;
  // BY THE GRASS LEFT, NOT THE ROOMS (rome, 2026-11-08: the herds all slid to the
  // foot, which has most of the grazing rooms, eaten bare or not). A grazing room
  // counts for the mouthfuls still on it, so ground the herds have eaten down
  // stops pulling them and the uneaten grass higher up draws the next home.
  for (const r of ground) {
    if (z.world!.rooms.has(r) && z.regionOf(r) === "mountain") food.set(r, SCAVENGERS.has(line) && !GRAZERS.has(line) ? 1 : grass.left(z, r, now) / GRASS_BITES);
  }
  return food;
}

/** Two lines after the same food. */
function sharesFood(a: string, b: string): boolean {
  const A = PREYS_ON.get(a), B = PREYS_ON.get(b);
  if (!A || !B) return false;
  for (const p of A) if (B.has(p)) return true;
  return false;
}

/** Does a holder of `owner`'s line keep one of `other`'s off its land: its own kind, or a smaller hunter after its food. */
export function keepsOff(z: ZoneDO, owner: string, other: string): boolean {
  if (owner === other) return true;
  const size = (l: string) => z.world!.mobTemplates.get(l)?.max_hp ?? 0;
  return sharesFood(owner, other) && size(owner) > size(other);
}

/** A home drawn at random across every fit room, each counting for more the more food is in reach of it. */
export function pickHome(z: ZoneDO, line: string, now: number, leaving?: string, inRegion?: string, land = leaving === undefined ? undefined : landFor(line, leaving)): string | undefined {
  const state = z.groups;
  // A LINE MAY LIVE IN MORE THAN ONE REGION (2026-11-13: the goat and the raven on
  // the road as well as the mountain). The caller says which; with none, the first.
  const region = inRegion ?? roamsIn(line) ?? "mountain";
  const barred = new Set<string>();
  // Land already held by its own kind or a bigger hunter after its food (LAND_HOLDERS):
  // how many hold each room, its own kind counting three times over.
  const heldBy = new Map<string, number>();
  if (LAND_HOLDERS.has(line)) {
    const held = new Map<string, number>();
    for (const c of z.creatures.values()) {
      const other = lineOf(z, c.templateId);
      if (!c.home || held.has(c.home) || !(LAND_HOLDERS.has(other) || GROUND_HOLDERS.has(other))) continue;
      if (z.regionOf(c.home) === region && keepsOff(z, other, line)) held.set(c.home, other === line ? 3 : 1);
    }
    for (const [h, w] of held) for (const r of z.nearby(h, TERRITORY_RADIUS).keys()) heldBy.set(r, (heldBy.get(r) ?? 0) + w);
  } else if (SPREAD_ROOSTS.has(line)) {
    // Every home of a big carrion bird crowds the ground round it, so the least crowded
    // is drawn. ALL OF THEM TOGETHER (rome, 2026-11-09: a vulture, two bone-breakers and
    // the bone-dropper in one room): a vulture counts the bone-breakers' and the ravens'
    // homes as well as its own kind's, and so do they.
    for (const c of z.creatures.values()) {
      if (!c.home || !SPREAD_ROOSTS.has(lineOf(z, c.templateId)) || z.regionOf(c.home) !== region) continue;
      for (const r of z.nearby(c.home, TERRITORY_RADIUS).keys()) heldBy.set(r, (heldBy.get(r) ?? 0) + 1);
    }
  }
  for (const [room, until] of Object.entries(state.gone)) {
    if (until <= now) { groupsChanged(state); delete state.gone[room]; continue; }
    for (const r of z.nearby(room, TERRITORY_RADIUS).keys()) barred.add(r);
  }
  if (leaving) for (const r of z.nearby(leaving, TERRITORY_RADIUS).keys()) barred.add(r);
  // THE NORTH IS A GOOD MANY LANDS (2026-12-26): a line of the Fells takes its next home on the
  // Fells, though the road's heath would do as well (north-far.ts).
  const fits = livingHomes(z, line, region), own = land === undefined || region !== "north" ? fits : fits.filter((r) => landFor(line, r) === land);
  const all = own.length ? own : fits;
  // HERDS KEEP APART (rome, 2026-11-08: every herd of a line ended up packed into
  // two or three homes at the foot). A group's home is drawn at least 4 rooms from
  // every other group of its line, as hunters keep their land, while there is
  // such ground; with none, anywhere it fits.
  const apart = new Set<string>();
  const herd = !!groupOf(line, region) && (!PREYS_ON.has(line) || FLOCKS.has(line)); // herds and flocks, not the packs
  if (herd) for (const g of Object.values(state.packs)) {
    if (g.line === line && groupRegion(g) === region) for (const r of z.nearby(g.home, TERRITORY_RADIUS).keys()) apart.add(r);
  }
  const spaced = all.filter((r) => !barred.has(r) && !apart.has(r));
  const unbarred = spaced.length ? spaced : all.filter((r) => !barred.has(r));
  // The least-held ground it can have: free land if there is any, and with none,
  // where the fewest rivals hold it rather than anywhere at all.
  let least = Infinity;
  for (const r of unbarred) least = Math.min(least, heldBy.get(r) ?? 0);
  const open = unbarred.filter((r) => (heldBy.get(r) ?? 0) === least);
  const pool = open.length ? open : all;
  if (!pool.length) return undefined;
  // FOOD TIPS THE ODDS, IT DOES NOT DECIDE THEM (rome, 2026-11-10: about two packs
  // in every three settled in the Shieling, and the grazers all lived at the
  // foot). A room counted one more for every prey animal or grazing room in reach,
  // so the hamlet's dozen rats in a few rooms pulled a wolf many times harder
  // than open ground, and the foot's thick grass did the same to a hind. Now a
  // room with food in reach counts for FOOD_PULL more at the most, however much
  // food it is; grass half eaten still pulls by what is left of it.
  const reach = new Map<string, number>();
  for (const [room, n] of foodRooms(z, line, now, region)) {
    for (const r of z.nearby(room, TERRITORY_RADIUS).keys()) reach.set(r, (reach.get(r) ?? 0) + n);
  }
  // The pool contains unique rooms in world order. Sum in that same
  // order and draw once, without building a weight map and entry arrays.
  const preferFed = SETTLES_BY_PREY.has(line);
  let total = 0, fed = 0;
  for (const r of pool) {
    const w = 1 + Math.min(FOOD_PULL, reach.get(r) ?? 0);
    total += w;
    if (preferFed && w > 1) fed += w;
  }
  let roll = Math.random() * (fed || total);
  for (const r of pool) {
    const w = 1 + Math.min(FOOD_PULL, reach.get(r) ?? 0);
    if (fed && w <= 1) continue;
    roll -= w;
    if (roll < 0) return r;
  }
  return pool[pool.length - 1];
}

function memberCounts(z: ZoneDO): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of z.creatures.values()) if (c.group) counts.set(c.group, (counts.get(c.group) ?? 0) + 1);
  return counts;
}

/** How many of a line the spawn rows put in each land of the north: gone through once for as long as the rows are the same. */
const landRows = new WeakMap<object, Map<string, Map<string, number>>>();
function rowsByLand(z: ZoneDO, line: string): ReadonlyMap<string, number> {
  const spawns = z.world!.mobSpawns;
  let all = landRows.get(spawns);
  if (!all) {
    landRows.set(spawns, all = new Map());
    for (const s of spawns) {
      if (z.regionOf(s.room_id) !== "north") continue;
      let of = all.get(s.template_id);
      if (!of) all.set(s.template_id, of = new Map());
      const l = landFor(s.template_id, s.room_id);
      of.set(l, (of.get(l) ?? 0) + 1);
    }
  }
  return all.get(line) ?? new Map();
}

/** The land of the north a newcomer of this line is for: the one furthest short of what its spawn rows put there. */
export function shortLand(z: ZoneDO, line: string): string {
  const rows = rowsByLand(z, line), short = new Map(rows);
  if (short.size < 2) return short.keys().next().value ?? "";
  for (const c of z.creatures.values()) {
    if (c.arc || lineOf(z, c.templateId) !== line) continue;
    const at = c.home ?? c.roomId;
    if (z.regionOf(at) === "north") { const l = landFor(line, at); if (short.has(l)) short.set(l, short.get(l)! - 1); }
  }
  let best = "", most = -Infinity;
  for (const [l, n] of short) { const share = n / rows.get(l)!; if (share > most) { most = share; best = l; } }
  return best;
}

/** Decide where a new animal of this line goes: alone, into a group with room, or starting one. */
export function plan(z: ZoneDO, line: string, now: number, inRegion?: string, inLand?: string): Plan | undefined {
  const region = inRegion ?? roamsIn(line) ?? "mountain";
  const land = region === "north" ? inLand ?? shortLand(z, line) : undefined;
  const cfg = groupOf(line, region);
  if (cfg && !chance(cfg.lone)) {
    const counts = memberCounts(z);
    // A herd with one place left takes no more newcomers: the next starts a herd of
    // its own on fresh ground (rome, 2026-11-08). A pack still fills to its size.
    const spare = PREYS_ON.has(line) && !FLOCKS.has(line) ? 0 : 1;
    const open = Object.entries(z.groups.packs).filter(([id, g]) => g.line === line && groupRegion(g) === region && (land === undefined || landFor(line, g.home) === land) && (counts.get(id) ?? 0) < g.size - spare);
    if (open.length) {
      const [id, g] = open[randInt(0, open.length - 1)];
      return { home: g.home, group: id };
    }
    const home = pickHome(z, line, now, undefined, region, land);
    if (!home) return undefined;
    const id = uuid();
    groupsChanged(z.groups);
    z.groups.packs[id] = { line, region, home, size: randInt(cfg.min, cfg.max), peak: 0 };
    return { home, group: id };
  }
  const home = pickHome(z, line, now, undefined, region, land);
  return home ? { home, lone: cfg ? true : undefined } : undefined;
}

/** Put an animal where its plan says. */
export function join(c: Creature, p: Plan): void {
  c.home = p.home;
  c.group = p.group;
  c.lone = p.lone;
}

/** Look every living region's groups over: break the finished, move the starving, sort out the undecided. */
export function tick(z: ZoneDO, now: number): void {
  const state = z.groups;
  if (now - state.at < GROUP_SWEEP_MS) return;
  groupsChanged(state);
  state.at = now;
  const members = new Map<string, Creature[]>();
  let undecided: Creature | undefined;
  for (const c of z.creatures.values()) {
    const line = lineOf(z, c.templateId);
    if (!roamsIn(line) || c.drift !== undefined || c.arc) continue; // an event arc's animal is taken back when the arc ends
    // a brood mother is nest-bound whatever its line (BROODERS), and a warren rat is the rat king's (tiedHome)
    if (BROODERS.has(c.templateId) || tiedHome(line, c.home ?? c.roomId)) continue;
    // the white roe walks the whole wood with no home of its own (whiteroe.ts), roe's rare blood or not
    if (c.templateId === WHITE_ROE) continue;
    // each animal answers to the region its home is in, if its line lives there
    const region = roamsIn(line, z.regionOf(c.home ?? c.roomId));
    if (!region || (c.group && z.groups.packs[c.group] && groupRegion(z.groups.packs[c.group]) !== region)) {
      if (c.group) { c.group = undefined; c.lone = true; } // it has left its region, and the group
      continue;
    }
    if (c.group) {
      const list = members.get(c.group) ?? [];
      list.push(c);
      members.set(c.group, list);
    } else if (groupOf(line, region) && !c.lone) {
      if (!undecided && !c.target) undecided = c;
    } else {
      const move = (home: string): void => { c.home = home; c.moveAt = undefined; c.kept = undefined; };
      moveIfLean(z, [c], line, region, now, c, move);
      moveIfDue(z, [c], line, region, now, c, move);
    }
  }
  for (const [id, g] of Object.entries(state.packs)) {
    const list = members.get(id) ?? [];
    g.peak = Math.max(g.peak, list.length);
    if (list.length <= 1 && g.peak >= 2) {
      state.gone[g.home] = now + GROUP_GONE_MS;
      for (const c of list) { c.group = undefined; c.lone = true; }
      delete state.packs[id];
    } else if (!list.length) {
      delete state.packs[id];
    } else {
      for (const c of list) c.home = g.home;
      const move = (home: string): void => {
        g.home = home;
        g.moveAt = undefined;
        g.kept = undefined;
        for (const c of list) c.home = home;
      };
      moveIfLean(z, list, g.line, groupRegion(g), now, g, move);
      moveIfDue(z, list, g.line, groupRegion(g), now, g, move);
    }
  }
  // Animals alive from before there were groups take their place one at a time,
  // so the mountain does not get up and walk all at once.
  if (undecided) {
    const at = undecided.home ?? undecided.roomId;
    const p = plan(z, lineOf(z, undecided.templateId), now, z.regionOf(at), landFor(lineOf(z, undecided.templateId), at));
    if (p) join(undecided, p);
  }
}

/** Time up on this home: draws a new one, once a well-fed one has had its extra game day. */
function moveIfDue(
  z: ZoneDO, animals: Creature[], line: string, region: string, now: number,
  clock: { moveAt?: number; kept?: boolean }, move: (home: string) => void,
): void {
  if (clock.moveAt === undefined) {
    clock.moveAt = now + randInt(HOME_MIN_DAYS * DAY_CYCLE_MS, HOME_MAX_DAYS * DAY_CYCLE_MS);
    return;
  }
  if (now < clock.moveAt || animals.some((c) => c.target || c.heldBy || c.holding)) return;
  const hungry = animals.filter((c) => hungers(c.templateId) && c.hunger >= HUNGRY_AT).length;
  if (!clock.kept && hungry * 2 <= animals.length) {
    clock.kept = true;
    clock.moveAt = now + HOME_FED_EXTRA_DAYS * DAY_CYCLE_MS;
    return;
  }
  const home = pickHome(z, line, now, animals[0].home ?? animals[0].roomId, region);
  if (!home) return;
  move(home);
  beasts.note(z, "moved", now);
}

function moveIfLean(
  z: ZoneDO, animals: Creature[], line: string, region: string, now: number,
  clock: { leanSince?: number; leanMovedAt?: number }, move: (home: string) => void,
): void {
  const hungry = animals.filter((c) => hungers(c.templateId) && c.hunger >= HUNGRY_AT).length;
  if (hungry * 2 <= animals.length) { clock.leanSince = undefined; return; }
  if (clock.leanSince === undefined) { clock.leanSince = now; return; }
  if (now - clock.leanSince < GROUP_LEAN_MS) return;
  // HUNGER MOVES IT ONCE, THEN IT GIVES THE NEW GROUND A DAY (rome, 2026-11-10:
  // most of the mountain is hungry most of the time, so a hungry loner drew a
  // new home every two hours, about 640 homes given up a day, and no home lasted
  // its 2-5 game days). Still hungry, it goes again a game day after the last.
  if (clock.leanMovedAt !== undefined && now - clock.leanMovedAt < LEAN_AGAIN_MS) return;
  const home = pickHome(z, line, now, animals[0].home ?? animals[0].roomId, region);
  if (!home) return;
  clock.leanSince = undefined;
  clock.leanMovedAt = now;
  move(home);
  beasts.note(z, "moved", now); // a home left through hunger is a home given up, as one that ran out its time is
}

/** A wolf's beat on a smaller hunter sharing its room. True when it took the wolf's turn. */
// The holds' first lines, by kind, asked plainly before the async call (ai.mayHunt).
export function mayHoldGround(z: ZoneDO, c: Creature): boolean { return GROUND_HOLDERS.has(lineOf(z, c.templateId)); }
export function mayHoldBody(z: ZoneDO, c: Creature): boolean { return !!(BODY_HOLDERS.get(c.templateId) ?? BODY_HOLDERS.get(lineOf(z, c.templateId))); }
export function mayMobEagle(z: ZoneDO, c: Creature): boolean { return MOBBERS.has(lineOf(z, c.templateId)); }
export function mayHoldLand(z: ZoneDO, c: Creature): boolean { return !!c.home && LAND_HOLDERS.has(lineOf(z, c.templateId)); }
export async function holdGround(
  z: ZoneDO, wolf: Creature, now: number,
  flee: (c: Creature) => Promise<unknown> = (c) => creatureMoves(z, c, now, "flee", false),
): Promise<boolean> {
  if (!GROUND_HOLDERS.has(lineOf(z, wolf.templateId)) || wolf.target || wolf.asleep || wolf.stunned || wolf.holding || wolf.heldBy) return false;
  if ((wolf.rivalRestUntil ?? 0) > now) return false;
  const roomId = wolf.roomId;
  const rival = z.creaturesInRoom(roomId).find((c) => c.id !== wolf.id && GROUND_DRIVEN.has(lineOf(z, c.templateId))
    && !c.target && !c.hidden && !c.heldBy && !c.holding && !justArrived(c, now));
  if (!rival) return false;
  const kill = (z.traces.get(roomId) ?? []).find((t) => t.kind === "blood" && t.prey && now - t.at < KILL_FRESH_MS && edibleBody(t)); // a kill picked clean is not worth taking
  const group = wolf.group ? z.groups.packs[wolf.group] : undefined;
  const onGround = !!group && z.withinRadius(roomId, group.home, TERRITORY_RADIUS);
  if ((!onGround && !kill) || !chance(GROUND_CHASE_ODDS)) return false;
  const world = z.world!;
  const wt = world.mobTemplates.get(wolf.templateId)!, rt = world.mobTemplates.get(rival.templateId)!;
  wolf.rivalRestUntil = now + RIVAL_REST_MS;
  rival.asleep = false;
  rival.sleepUntil = undefined;
  // It eats off the body that is lying there (eatsOffKill): a kill it takes from a
  // smaller hunter is what that one left, and that one's meal stops (offTheBody).
  const feed = (from: string): void => {
    const k = eatsOffKill(z, wolf, from, now);
    ate(wolf, now, undefined, k.drop, k.body, from);
    if (k.trace && k.trace.meat === 0 && wolf.meal) k.trace.eatenTill = Math.max(k.trace.eatenTill ?? 0, wolf.meal.to);
    z.fxFed(roomId, wolf.templateId);
  };
  if (onGround && chance(GROUND_KILL_ODDS)) {
    preyFalls(z, rival, rt, wolf.templateId);
    beasts.note(z, "caught", now);
    feed(rival.templateId);
    z.roomFeed(roomId, `${cap(wt.name)} catches ${rt.name} before it can turn, and that is the end of it.`, undefined, false);
    z.roomSound(roomId, "A snarl {dir}, a thin scream, and then nothing.", undefined, undefined, false, { mob: wolf.templateId, act: "fight" });
    z.refreshRoomCtx(roomId);
    return true;
  }
  if (kill) { offTheBody(z, rival, now); feed(kill.prey!); beasts.note(z, "stolen", now); } else beasts.note(z, "chases", now);
  z.roomFeed(roomId, kill
    ? `${cap(wt.name)} comes at ${rt.name} over its kill. ${cap(rt.name)} gives it up and runs, and the wolf puts its head down to what it left.`
    : `${cap(wt.name)} goes for ${rt.name}. ${cap(rt.name)} does not wait for it, and runs.`, undefined, false);
  z.roomSound(roomId, "A snarl {dir}, and something small going away fast.", undefined, undefined, false, { mob: wolf.templateId, act: "fight" });
  rival.avoids = [
    ...(rival.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
    { roomId, until: now + RIVAL_AVOID_MS },
  ];
  rival.huntAt = 0;
  rival.huntFor = undefined;
  if (onGround && (rival.drivenOff = (rival.drivenOff ?? 0) + 1) >= GROUND_DRIVEN_LEAVES) {
    rival.drivenOff = undefined;
    const home = pickHome(z, lineOf(z, rival.templateId), now, group!.home, z.regionOf(rival.home ?? rival.roomId), landFor(lineOf(z, rival.templateId), rival.home ?? rival.roomId));
    if (home) { rehome(z, rival, home); beasts.note(z, "moved", now); }
  }
  await flee(rival);
  // The chase: a stolen meal holds it here; otherwise it runs after, a beat behind.
  if (!kill && rival.roomId !== roomId) {
    wolf.curious = rival.roomId;
    wolf.nextWanderAt = now + randInt(4_000, 15_000);
  }
  z.refreshRoomCtx(roomId);
  return true;
}

// Off a room for a while, the way a rival is kept off it (holdGround).
function keepOff(c: Creature, roomId: string, now: number): void {
  c.avoids = [...(c.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId), { roomId, until: now + BODY_AVOID_MS }];
  c.huntAt = 0;
  c.huntFor = undefined;
}
function ravensIn(z: ZoneDO, roomId: string, eagle: string): number {
  let n = 0;
  for (const c of z.creaturesInRoom(roomId)) if (MOBBERS.get(lineOf(z, c.templateId)) === eagle && !c.heldBy && !c.holding) n++;
  return n;
}

/** A bigger animal at a body runs a smaller scavenger off it (BODY_HOLDERS). True when it took the turn. */
export async function holdBody(
  z: ZoneDO, holder: Creature, now: number,
  flee: (c: Creature) => Promise<unknown> = (c) => creatureMoves(z, c, now, "flee", false),
): Promise<boolean> {
  // RARE BLOOD IS ITS LINE AT A BODY (2026-11-10): the old raven and the great
  // vulture were never run off, the bone-dropper never took a body, and an old
  // raven did not count as a raven against the eagle, because these matched on
  // the animal's own name. A line with its own row (the lead wolf) keeps it.
  const holderLine = lineOf(z, holder.templateId);
  const driven = BODY_HOLDERS.get(holder.templateId) ?? BODY_HOLDERS.get(holderLine);
  if (!driven || holder.target || holder.asleep || holder.stunned || holder.holding || holder.heldBy) return false;
  if ((holder.rivalRestUntil ?? 0) > now) return false;
  const roomId = holder.roomId;
  // At its meal, or a scavenger hungry enough for the body lying here.
  const atMeal = eatingNow(holder, now) && (holder.eatingOn === "kill" || holder.eatingOn === "carrion");
  const wants = atMeal || (SCAVENGERS.has(holder.templateId) && (holder.hunger ?? 0) >= deadEatsAt(holder.templateId)
    && (z.traces.get(roomId) ?? []).some((t) => bodyFor(t, holder))); // never guarding the third it left as the killer (2026-12-21)
  if (!wants) return false;
  // Several ravens are not run off: they push the eagle out instead (mobEagle).
  if ([...MOBBERS.values()].includes(holderLine) && ravensIn(z, roomId, holderLine) >= MOB_AT) return false;
  const rival = z.creaturesInRoom(roomId).find((c) => c.id !== holder.id && (driven.has(c.templateId) || driven.has(lineOf(z, c.templateId)))
    && !c.target && !c.hidden && !c.heldBy && !c.holding && !justArrived(c, now));
  if (!rival || !chance(BODY_CHASE_ODDS)) return false;
  const world = z.world!;
  const ht = world.mobTemplates.get(holder.templateId)!, rt = world.mobTemplates.get(rival.templateId)!;
  holder.rivalRestUntil = now + BODY_REST_MS;
  rival.asleep = false;
  rival.sleepUntil = undefined;
  const wasEating = eatingNow(rival, now);
  keepOff(rival, roomId, now);
  beasts.note(z, wasEating ? "stolen" : "chases", now);
  z.roomFeed(roomId, wasEating
    ? `${cap(ht.name)} comes at ${rt.name} over the body. ${cap(rt.name)} gives it up and goes.`
    : `${cap(ht.name)} goes for ${rt.name}, and ${rt.name} gets out of its way.`, undefined, false);
  z.roomSound(roomId, BODY_HOLD_SOUND[holder.templateId] ?? "A snarl and a beat of wings {dir}, and something going away.", undefined, undefined, false, { mob: holder.templateId, act: "fight" });
  await flee(rival);   // its meal, cut short, goes back on the body (digest)
  z.refreshRoomCtx(roomId);
  return true;
}

/** Ravens together push an eagle out of the room (MOBBERS). True when it took the turn. */
export async function mobEagle(
  z: ZoneDO, raven: Creature, now: number,
  flee: (c: Creature) => Promise<unknown> = (c) => creatureMoves(z, c, now, "flee", false),
): Promise<boolean> {
  const eagleId = MOBBERS.get(lineOf(z, raven.templateId));
  if (!eagleId || raven.target || raven.asleep || raven.stunned || raven.holding || raven.heldBy) return false;
  if ((raven.rivalRestUntil ?? 0) > now) return false;
  const roomId = raven.roomId;
  const eagle = z.creaturesInRoom(roomId).find((c) => lineOf(z, c.templateId) === eagleId && !c.target && !c.heldBy && !c.holding && !justArrived(c, now));
  if (!eagle || ravensIn(z, roomId, eagleId) < MOB_AT || !chance(MOB_ODDS)) return false;
  const world = z.world!;
  const et = world.mobTemplates.get(eagle.templateId)!;
  for (const c of z.creaturesInRoom(roomId)) if (MOBBERS.get(lineOf(z, c.templateId)) === eagleId) c.rivalRestUntil = now + BODY_REST_MS;
  eagle.asleep = false;
  eagle.sleepUntil = undefined;
  keepOff(eagle, roomId, now);
  beasts.note(z, "chases", now);
  z.roomFeed(roomId, `The ravens go up at ${et.name} together, calling, diving at it two and three at a time, and ${et.name} gives the place up to them.`, undefined, false);
  z.roomSound(roomId, "Ravens calling {dir}, a lot of them at once, angry.", undefined, undefined, false, { mob: raven.templateId, act: "fight" });
  await flee(eagle);
  z.refreshRoomCtx(roomId);
  return true;
}

/** Where a hungry pack wolf is going: the room its pack's quarry stands in, or
 *  nothing. A pack hunts when two or more of it are hungry; it keeps one animal
 *  until that one is dead or out of reach, then picks the nearest other. */
/** The big game this creature's pack has picked, if it is still alive (packQuarry). */
export function packQuarryId(z: ZoneDO, c: Creature): string | undefined {
  const g = c.group ? z.groups.packs[c.group] : undefined;
  const q = g?.quarry ? z.creatures.get(g.quarry) : undefined;
  return q && q.hp > 0 ? q.id : undefined;
}

export function packQuarry(z: ZoneDO, c: Creature, now: number): string | undefined {
  const g = c.group ? z.groups.packs[c.group] : undefined;
  if (!g || !PACK_HUNTERS.has(g.line) || (c.hunger ?? 0) < HUNGRY_AT) return undefined;
  let hungry = 0, alive = 0;
  // Scan current membership in insertion order without allocating iterator
  // results. Earlier creatures can eat, move or die during this same pass.
  z.creatures.forEach(m => {
    if (m.group === c.group && m.hp > 0) { alive++; if ((m.hunger ?? 0) >= HUNGRY_AT) hungry++; }
  });
  if (hungry < 2) {
    if (g.quarry !== undefined) groupsChanged(z.groups);
    g.quarry = undefined;
    return undefined;
  }
  const reach = z.nearby(g.home, PACK_HUNT_RANGE);
  // a stag only for a pack big enough to take it (PACK_STAG_ODDS)
  const stagOdds = PACK_STAG_ODDS[Math.min(5, alive)] ?? 0;
  // ONLY WHAT THE PACK CAN KILL (rome, 2026-11-11: five wolves walked to an old
  // billy, the goats' rare blood, which no hill wolf could take, and turned on
  // him instead). Judged by the animal itself, not its line: the stag is the
  // hind's rare blood and the billy the goat's, and each is its own fight.
  const canTake = (q: Creature): boolean => !!PREYS_ON.get(g.line)?.has(q.templateId)
    || (PACK_PREY.get(g.line)?.get(q.templateId) ?? Infinity) <= alive;
  const fit = (q: Creature | undefined): q is Creature =>
    !!q && q.hp > 0 && q.aloft === undefined && reach.has(q.roomId) && PACK_QUARRY.has(lineOf(z, q.templateId))
    && canTake(q) && (!PACK_STAGS.has(q.templateId) || stagOdds > 0);
  let q = g.quarry ? z.creatures.get(g.quarry) : undefined;
  if (!fit(q)) {
    q = undefined;
    if (g.quarry !== undefined) groupsChanged(z.groups);
    g.quarry = undefined;
    if ((g.quarryAt ?? 0) > now) return undefined; // looked a moment ago and found none
    groupsChanged(z.groups);
    g.quarryAt = now + HUNT_RECHECK_MS;
    // the nearest stag and the nearest of the rest; the bigger the pack, the
    // likelier it goes for the stag
    let stag: Creature | undefined, other: Creature | undefined, ds = Infinity, dr = Infinity;
    z.creatures.forEach(o => {
      if (!fit(o)) return;
      const d = reach.get(o.roomId)!;
      if (PACK_STAGS.has(o.templateId)) { if (d < ds) { ds = d; stag = o; } }
      else if (d < dr) { dr = d; other = o; }
    });
    q = stag && (!other || chance(stagOdds)) ? stag : other;
    if (!q) return undefined;
    g.quarry = q.id;
  }
  return q.roomId;
}

/** One run off its home draws a new one. One of a group (the hush's pairs, 2026-11-19)
 *  takes the group with it: the group's home is every member's, and tick() would put
 *  the one alone straight back on the old ground. */
export function rehome(z: ZoneDO, rival: Creature, home: string): void {
  const g = rival.group ? z.groups.packs[rival.group] : undefined;
  if (g) {
    groupsChanged(z.groups);
    g.home = home; g.moveAt = undefined; g.kept = undefined;
    for (const c of z.creatures.values()) if (c.group === rival.group) c.home = home;
  }
  rival.home = home; rival.moveAt = undefined; rival.kept = undefined;
}

/** A land holder's beat on an intruder in its room on its own land. True when it took its turn. */
export function holdLand(
  z: ZoneDO, holder: Creature, now: number,
  flee?: (c: Creature) => Promise<unknown>,
): false | Promise<boolean> {
  const line = lineOf(z, holder.templateId);
  if (!LAND_HOLDERS.has(line) || !holder.home || holder.target || holder.asleep || holder.stunned || holder.holding || holder.heldBy || holder.hidden) return false;
  if ((holder.rivalRestUntil ?? 0) > now) return false;
  const roomId = holder.roomId;
  if (!z.withinRadius(roomId, holder.home, TERRITORY_RADIUS)) return false;
  const rival = z.creaturesInRoom(roomId).find((c) => c.id !== holder.id && c.home !== holder.home && LAND_HOLDERS.has(lineOf(z, c.templateId))
    && keepsOff(z, line, lineOf(z, c.templateId)) && !c.target && !c.hidden && !c.heldBy && !c.holding && !justArrived(c, now));
  if (!rival || !chance(GROUND_CHASE_ODDS)) return false;
  return driveOffLand(z, holder, rival, now, flee);
}

async function driveOffLand(
  z: ZoneDO, holder: Creature, rival: Creature, now: number,
  flee: (c: Creature) => Promise<unknown> = (c) => creatureMoves(z, c, now, "flee", false),
): Promise<boolean> {
  const roomId = holder.roomId;
  const world = z.world!;
  const ht = world.mobTemplates.get(holder.templateId)!, rt = world.mobTemplates.get(rival.templateId)!;
  holder.rivalRestUntil = now + RIVAL_REST_MS;
  rival.asleep = false;
  rival.sleepUntil = undefined;
  const bit = chance(LAND_BITE_ODDS);
  if (bit) rival.hp = Math.max(1, rival.hp - Math.max(1, randInt(ht.dmg_min, ht.dmg_max) - rt.armor));
  beasts.note(z, "chases", now);
  z.roomFeed(roomId, bit
    ? `${cap(ht.name)} goes for ${rt.name} and gets its ${FLIERS.has(holder.templateId) ? "claws" : "teeth"} in before ${rt.name} tears loose and runs.`
    : `${cap(ht.name)} goes for ${rt.name}. ${cap(rt.name)} does not wait for it, and runs.`, undefined, false);
  z.roomSound(roomId, FLIERS.has(holder.templateId) ? "A scream {dir}, and something going away fast." : "A snarl {dir}, and something going away fast.", undefined, undefined, false, { mob: holder.templateId, act: "fight" });
  if (bit) z.fxClash(roomId, holder.templateId, rival.templateId);
  rival.avoids = [
    ...(rival.avoids ?? []).filter((a) => a.until > now && a.roomId !== roomId),
    { roomId, until: now + RIVAL_AVOID_MS },
  ];
  rival.huntAt = 0;
  rival.huntFor = undefined;
  // Only one LIVING on the land gives up its home; one passing through is just run off.
  const livesHere = !!rival.home && z.withinRadius(rival.home, holder.home!, TERRITORY_RADIUS);
  if (livesHere && (rival.drivenOff = (rival.drivenOff ?? 0) + 1) >= GROUND_DRIVEN_LEAVES) {
    rival.drivenOff = undefined;
    const home = pickHome(z, lineOf(z, rival.templateId), now, holder.home, z.regionOf(rival.home ?? rival.roomId), landFor(lineOf(z, rival.templateId), rival.home ?? rival.roomId));
    if (home) { rehome(z, rival, home); beasts.note(z, "moved", now); }
  }
  await flee(rival);
  if (rival.roomId !== roomId) {
    holder.curious = rival.roomId;
    holder.nextWanderAt = now + randInt(4_000, 15_000);
  }
  z.refreshRoomCtx(roomId);
  return true;
}
