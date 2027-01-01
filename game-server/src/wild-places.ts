// THE ONE DOOR to what lives and happens in the six places of the north (2026-12-22):
// zone.ts, ai.ts, verbs.ts and styles.ts ask here, and nothing else in the game knows which
// of forest.ts, stag.ts, huntsman.ts, downs.ts, farms.ts, lake.ts, boat.ts and quarry.ts
// answers. The names are in places-life.ts and works-life.ts.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem, ItemTemplate, MobTemplate } from "./world";
import { BADGERS, CHALK_MAN, CHALK_WAY, DOWN_ROOMS, FOREST_ROOMS, GREY_DAM, KEEPERS, LAIR_ROOMS, NETMAN, PLACES_ALL, PLACES_DEAD, STAG } from "./places-life";
import { preferWays } from "./prefer-ways";
import { chance } from "./rng";
import * as forest from "./forest";
import * as stag from "./stag";
export { bolts as stagBolts, boltTold as stagTold } from "./stag";
import * as huntsman from "./huntsman";
import * as downs from "./downs";
import * as farms from "./farms";
import * as unthank from "./unthank";
import * as cutter from "./letter-cutter";
import * as petFriends from "./pet-friends";
import * as smokes from "./smokes";
import * as tollmen from "./tollmen";
import * as farmWork from "./farm-work";
import * as lake from "./lake";
import * as lakeIce from "./lake-ice";
import * as lakeWords from "./lake-words";
import * as boat from "./boat";
import * as quarry from "./quarry";
import * as stonework from "./stonework";
import * as hurdles from "./hurdles";
import * as steading from "./steading";
import * as town from "./town";
import * as bridge from "./bridge";
import * as lamps from "./goodleave-lamps";
import { QUARRY_MINE, voiceOf } from "./north-places";
import { CANDLE_EATER, DAM_DROWNS, DUCK, FARM_ROOMS, HEAPER, LAKE_COUNTRY, LAKE_ROOMS, PIG, QUARRYMEN, QUARRY_ROOMS, REIVER, SLOUGH, STRAW_MAN, SWIMS, UNDER_ROWER, WET_PONY, landFor, WORKS_ALL } from "./works-life";
import type { Command } from "./parser";
import { landOf, stretchOf, FAR_LANDS } from "./north-far";
import { UNTHANK_ROOMS } from "./north-life";
import * as farNorth from "./far-north";
import { FAR_NEW, LACE_PICKER, WALLER } from "./far-life";

/** The part of the north a room's creatures and floor are saved under (zone.ts). */
export const shardOf = (room: string): string => voiceOf(room)?.replace("north-", "") ?? (DOWN_ROOMS.has(room) ? "downs" : FARM_ROOMS.has(room) ? "farms" : (landOf(room) || "road"));

const OURS = new Set(PLACES_ALL), OWN_BUSINESS = new Set([...PLACES_DEAD, STAG, REIVER, WET_PONY, SLOUGH, CANDLE_EATER, ...FAR_NEW]);
const WORKS = new Set(WORKS_ALL);
export const isOurs = (id: string): boolean => OURS.has(id);
/** Whose fight they are in is theirs to say: no noise draws them in, and none of the ordinary habits is theirs. */
export const ownBusiness = (id: string): boolean => OWN_BUSINESS.has(id);

export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!OURS.has(c.templateId)) return;
  if (z.activity) z.activity.wildTicks++;
  if (farNorth.mayTick(c.templateId) && await farNorth.tick(z, c, now)) return; // the lands round the edges
  if (c.templateId === STAG) return stag.tick(z, c, now);
  if (huntsman.isHuntsman(c.templateId)) return huntsman.tick(z, c, now);
  if (WORKS.has(c.templateId)) { await farms.tick(z, c, now); await lake.tick(z, c, now); return quarry.tick(z, c, now); }
  await forest.tick(z, c, now);
  await downs.tick(z, c, now);
}
export async function beat(z: ZoneDO, now: number): Promise<void> {
  lakeWords.freeze(lakeIce.iced(z));
  await downs.beat(z, now);
  farms.beat(z, now);
  boat.beat(z, now);
  await quarry.beat(z, now);
  await stonework.beat(z, now);
}
/** It does not wander off from here of its own accord. */
export const holds = (c: Creature): boolean =>
  OURS.has(c.templateId) && (c.templateId === STAG || huntsman.holds(c) || forest.holds(c) || downs.holds(c) || farms.holds(c) || lake.holds(c) || quarry.holds(c) || farNorth.holds(c));

/** ...nor in the hours nobody was here. */
export const stays = (c: Creature): boolean => holds(c) || !!c.wild?.until && c.aloft !== undefined;
/** At something of its own, and not standing about. (A reiver's `up` only says he has come over the wall: farms.ts.) */
export const busy = (c: Creature): boolean => OURS.has(c.templateId) && !!((c.wild?.up && c.templateId !== REIVER) || c.wild?.raid || c.wild?.has);
const UPRIGHT = new Set([...PLACES_DEAD.filter((id) => id !== STRAW_MAN && id !== HEAPER), REIVER, WALLER]);
export const walksUpright = (id: string): boolean => UPRIGHT.has(id);
const MINE = new Set(QUARRY_MINE);
/** The ground each of these never leaves. */
const DEAD_GROUND: Record<string, Set<string>> = {
  ...Object.fromEntries(KEEPERS.map((id) => [id, DOWN_ROOMS])), ...Object.fromEntries(QUARRYMEN.map((id) => [id, QUARRY_ROOMS])),
  [STRAW_MAN]: FARM_ROOMS, [CHALK_MAN]: new Set([...CHALK_WAY, ...DOWN_ROOMS]), [HEAPER]: LAKE_COUNTRY, [UNDER_ROWER]: LAKE_ROOMS,
};
const GROUND = new Map<string, Set<string>>([
  [GREY_DAM, LAIR_ROOMS], [STAG, FOREST_ROOMS], ...PLACES_DEAD.map((id): [string, Set<string>] => [id, DEAD_GROUND[id] ?? FOREST_ROOMS]),
  [PIG, FARM_ROOMS], [REIVER, FARM_ROOMS],
  [DUCK, LAKE_COUNTRY], [CANDLE_EATER, MINE],
  ...["down-pony", "rabbit"].map((id): [string, Set<string>] => [id, DOWN_ROOMS]),
]);
// ...and one that lives in a land round the edges keeps to that instead (2026-12-26).
const LAND_OF_ITS_OWN = new Map(Object.entries(FAR_LANDS).filter(([l]) => l !== "openwater").map(([l, rooms]) => [l, new Set(rooms)]));
export function keepsIn<E extends { to_room: string }>(z: ZoneDO, c: Creature, ways: E[]): E[] {
  if (!SWIMS.has(c.templateId)) { // nothing else goes out on the lake, or down a path that is under it
    ways = preferWays(ways, (e) => (!LAKE_ROOMS.has(e.to_room) || lakeIce.iced(z)) && !(DAM_DROWNS.has(e.to_room) && lake.drowned(z, e.to_room)));
  }
  if (c.templateId === DUCK && lakeIce.iced(z)) { // nor does a duck sit on the ice
    ways = preferWays(ways, (e) => !LAKE_ROOMS.has(e.to_room));
  }
  const land = LAND_OF_ITS_OWN.get(stretchOf(c.home ?? "")), farms = !land && landFor(c.templateId, c.home ?? "").startsWith("farm");
  const ground = land ?? (farms ? FARM_ROOMS : GROUND.get(c.templateId));
  if (!ground || ((land || farms) && c.wateringTo)) return ways; // some of those lands are dry: it goes out for a drink, and home after
  return preferWays(ways, (e) => ground.has(e.to_room)); // never strands
}

/** Which of the waters in reach it goes to (ai.waters). From a land round the edges, or the farms for what
 *  keeps to them (works-life.landFor), the nearest in its own, or with none the nearest outside: never the open lake, or in among the houses. */
export function drinksAt(line: string, home: string, near: ReadonlyMap<string, number>, waters: Iterable<string>, can: (r: string) => boolean = () => true): string | undefined {
  const land = landFor(line, home);
  let best: string | undefined, own = false;
  for (const r of waters) {
    if (!can(r)) continue;
    if (!land) return r;
    if (LAKE_ROOMS.has(r) || UNTHANK_ROOMS.has(r)) continue;
    const its = landFor(line, r) === land;
    if (best === undefined || (its && !own) || (its === own && near.get(r)! < near.get(best)!)) { best = r; own = its; }
  }
  return best;
}

export const beforeAttack = (z: ZoneDO, c: Creature): boolean => forest.beforeAttack(c) || farms.beforeAttack(z, c) || quarry.beforeAttack(z, c);
type Weapon = { carried: CarriedItem; tmpl: ItemTemplate } | null;
export const swing = (z: ZoneDO, s: Session, c: Creature, weapon: Weapon): { miss?: string; mult: number } => {
  const spared = farms.spared(c);
  if (spared) return { miss: spared, mult: 0 };
  return { mult: farms.mult(s, c, weapon?.tmpl) * downs.mult(c, weapon?.tmpl) };
};
/** A blow in a round that goes nowhere: chalk in your eyes, a prop in the way. */
export const wide = (z: ZoneDO, s: Session, c: Creature, weapon: Weapon): string | null =>
  downs.isBlinded(s) && chance(downs.BLINDED_MISS) ? "You hit the one that was not there. (wipe your eyes)" : quarry.wide(z, s, c, weapon);
/** Not for anybody to hurt, by hand or by stone. */
export const spared = (c: Creature): string | null => farms.spared(c);
/** The man on the ledge overhead. */
export const above = quarry.above, hooks = quarry.hooks, thrownUp = quarry.thrownUp;
export const landed = (z: ZoneDO, c: Creature, tmpl: MobTemplate, victim: Session): void => { huntsman.landed(z, c, tmpl, victim); downs.landed(z, c, victim); quarry.landed(z, c, tmpl, victim); };
export function hurt(z: ZoneDO, c: Creature, dmg: number, by?: forest.Blow): void { forest.hurt(z, c, dmg, by); quarry.hurt(z, c, by); }
/** ...and how hard one lands, for who is with it. */
export const blowMult = farNorth.wallerBlow;
/** Too much of it to run away: it fights where it lies. */
export const rooted = (id: string): boolean => id === SLOUGH || id === LACE_PICKER;
export const pricks = forest.pricks, thornLines = forest.thornLines;
export const tell = (z: ZoneDO, c: Creature): string | null => OURS.has(c.templateId) ? farNorth.tell(c) ?? forest.tell(c) ?? downs.tell(z, c) ?? farms.tell(z, c) ?? lake.tell(z, c) ?? quarry.tell(z, c) : null;

/** The one pose its words have it in, for the picture: held till something changes. */
export const posed = (z: ZoneDO, c: Creature): string | null => OURS.has(c.templateId) ? farNorth.posed(c) ?? forest.posed(c) ?? downs.posed(z, c) ?? farms.posed(z, c) ?? lake.posed(z, c) ?? quarry.posed(c) : null;
export const inTheMud = lake.inTheMud, onHisPole = farms.onHisPole;

/** Your odds of getting loose, against the usual. An edge goes through a net. A badger keeps
 *  what it has for as long as you stand there, and opens its mouth the moment you step back. */
export function gripMult(z: ZoneDO, s: Session, grip: Creature, walking: boolean): number {
  if (grip.templateId === NETMAN) return (z.equippedItem(s, "weapon")?.tmpl.bleed ?? 0) > 0 ? 10 : 1;
  if (BADGERS.includes(grip.templateId)) return walking ? 10 : 0.1;
  if (grip.templateId === SLOUGH) return lake.tongueGrip(z.equippedItem(s, "weapon")?.tmpl);
  if (grip.templateId === WET_PONY) return lake.ponyGrip(z.equippedItem(s, "weapon")?.tmpl);
  return 1;
}
/** `break free`: the game says it, so it is answered, whatever has you. It is the fighting that does it. */
function pullsFree(z: ZoneDO, s: Session, arg: string): boolean {
  if (!/^(free|loose|away|its (grip|hold))$/.test(arg.toLowerCase())) return false;
  const c = s.seizedBy ? z.creatures.get(s.seizedBy) : undefined;
  if (!c) { z.send(s, "Nothing has hold of you."); return true; }
  z.send(s, `You pull, and ${tollmen.isTollman(c.templateId) ? "the hook" : gripWord(c.templateId) ?? "whatever has you"} does not give. (keep fighting, and it will)`);
  return true;
}
export const gripWord = (id: string): string | null => id === NETMAN ? "the net" : id === WET_PONY ? "the pony" : id === SLOUGH ? "the tongue" : null;

export function walked(z: ZoneDO, s: Session, from: string): void {
  stag.walked(z, s, from);
  huntsman.walked(z, s);
  boat.walked(z, s, from);
}
/** A new body wakes whole, with nothing in its arms. */
export function died(s: Session): void { downs.died(s); farNorth.died(s); farmWork.died(s); stonework.died(s); }
export function fell(z: ZoneDO, c: Creature, killer: Session): void {
  lamps.fell(z, c);
  unthank.felled(z, c, killer);
  if (!OURS.has(c.templateId)) return;
  huntsman.fell(z, c, killer, Date.now());
  downs.fell(z, c);
  farms.fell(z, c, killer, Date.now());
  lake.fell(z, c);
  quarry.fell(z, c, killer, Date.now());
}
export const lookLines = (z: ZoneDO, room: string): string[] => [...lamps.lookLines(z, room), ...stag.lookLines(z, room), ...forest.lookLines(z, room), ...downs.lookLines(z, room),
  ...farms.lookLines(z, room), ...boat.lookLines(z, room), ...lakeIce.lookLines(z, room), ...lake.lookLines(z, room), ...quarry.lookLines(z, room), ...stonework.lookLines(z, room), ...farmWork.lookLines(z, room), ...hurdles.lookLines(z, room), ...town.lookLines(z, room), ...farNorth.lookLines(z, room)];
export const look = (z: ZoneDO, s: Session, arg: string): string | null => lamps.look(z, s.roomId, arg) ?? stag.look(z, s, arg) ?? forest.look(z, s, arg) ?? boat.look(z, s, arg) ?? stonework.look(z, s, arg) ?? steading.look(z, s.roomId, arg) ?? farmWork.look(z, s.roomId, arg) ?? town.look(z, s.roomId, arg);
/** The room's own words, while something they speak of is not as they say. */
export const roomText = (z: ZoneDO, room: string, text: string, now = Date.now()): string => lamps.roomText(z, room, town.roomText(z, room, quarry.roomText(z, room, lakeIce.roomText(z, room, lake.roomText(z, room, farms.roomText(z, room, downs.roomText(z, room, stonework.roomText(z, room, text))))))), now);
export const alight = farms.alight;

// ---- the water ---------------------------------------------------------------------------------
export const drowned = lake.drowned, drownedLine = lake.drownedLine, fishes = lake.fishes, takesCatch = lake.takesCatch;
/** A step onto the water, or along it. True: refused, and told why. */
export const bars = (z: ZoneDO, s: Session, to: string): boolean => farNorth.trips(z, s) || lake.keelHeld(z, s, to) || boat.bars(z, s, to);
// passed on by name, never copied: a copy taken while the files are still loading is empty
export { noBoat, onWater, lies, bodyKey, bodyRoom } from "./boat";

/** What a wanderer typed, if it is something only these places have an answer to. */
export async function does(z: ZoneDO, s: Session, cmd: Command): Promise<boolean> {
  const arg = cmd.arg.trim();
  if (await lamps.does(z, s, cmd)) return true;
  switch (cmd.verb) {
    case "touch":
      return lake.touches(z, s, arg) || unthank.pats(z, s, arg) || cutter.touched(z, s, arg);
    case "feed": return petFriends.feeds(z, s, arg);
    case "offer": return /\bto\b/i.test(arg) && petFriends.feeds(z, s, arg); // held out to nobody, a cat's skull is something to sell
    case "wash": return downs.wipes(z, s) || await lake.reachesIn(z, s);
    case "dive": return boat.swim(z, s) || await lake.reachesIn(z, s);
    case "salvage": return lake.breaks(z, s, arg) || pullsFree(z, s, arg);
    case "unlock": return stonework.cuts(z, s, arg);
    case "repair": return await stonework.mends(z, s, arg, false) || await hurdles.mends(z, s, arg);
    case "build": return await stonework.mends(z, s, arg, true) || bridge.lays(z, s, arg);
    case "drive": return farmWork.drives(z, s, arg);
    case "douse": return farms.putOut(z, s);
    case "drop": return farmWork.sets(z, s, arg) || /^(out )?(the )?(burning )?(fire|rick|blaze)$/.test(arg) && farms.putOut(z, s); // "put out the fire"
    case "ring": return boat.rings(z, s, arg);
    case "board": return boat.boards(z, s, arg || "a boat");
    case "get": if (farmWork.lifts(z, s, arg)) return true; // ...or it is the boat you want to get into
    // falls through
    case "enter": return /^(in |into |on |onto |aboard )?(the )?(boat|punt)$/.test(arg) && boat.boards(z, s, arg);
    case "exit": return boat.boards(z, s, "boat", true);
    default: return false;
  }
}
export function chips(z: ZoneDO, s: Session): string[] {
  const out = [...lamps.chips(z, s), ...boat.chips(z, s), ...(z.inCombat(s) ? [] : [...farmWork.chips(z, s), ...stonework.chips(z, s), ...hurdles.chips(z, s), ...petFriends.chips(z, s), ...smokes.chips(z, s)])];
  if (downs.isBlinded(s)) out.push("wipe");
  if (farms.alight(z, s.roomId)) out.push("put out fire");
  return out;
}
/** How one goes by next door, where the line its kind has was written for other ground. */
export function stepSound(z: ZoneDO, c: Creature): string | undefined {
  return c.templateId === "marsh-hound" && z.regionOf(c.home ?? c.roomId) === "north" ? "Paws go by {dir} at a working trot, quartering." : undefined;
}
