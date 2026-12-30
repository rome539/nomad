// THE HERDS (rome, 2026-10-25). The land holds the animals, not a timer.
//
// Before this, every line refilled on one clock: kill a deer and a wait started,
// shorter with more players online, longer the emptier the line was, and the
// body walked in at a mouth. Nothing about it answered the hunting, and two
// players could take the wood down to nothing on screen and keep it there.
//
// Now each living line (ECO_LINES) is a herd per REGION. The spawn rows in that
// region are what the land carries and where the herd lives. It comes back
// three ways, all of them owed by the hour and paid as whole bodies:
//
//   BIRTHS   the herd still standing breeds — fastest at half-full, slow near
//            empty or full (logistic). A birth starts beside a living
//            herd-mate that no player can see, and walks to an open home.
//            Predators breed on the prey standing in their region.
//   STRAYS   drift in off the edge of the map at the region's nearest mouth,
//            fastest when the region is empty, nothing when it is full.
//   FLOOR    below a fifth of the limit, one walks in for every hunter
//            standing in the region (one at least), so a crowd thins the
//            ground and never empties it.
//
// Lines that are not herds (the hollow, the road's thieves) keep their timer
// (ai.scheduleArrivals) and get the floor on top of it. Bosses, mothers on
// their nests, the drowned and the posted sentinels are none of this.
import { ratBornBy, ratHole } from "./north-rats";
import type { ZoneDO } from "./zone";
import type { World } from "./world";
import type { Creature } from "./zone-types";
import * as grass from "./grass";
import { preferWays } from "./prefer-ways";
import { isNight, skyBand } from "./zone-util";
import { randInt } from "./rng";
import { mintCreature, forageGround } from "./ai";
import * as groups from "./groups";
import * as flight from "./flight";
import * as conditions from "./conditions";
import { OFF_MAP } from "./wild-step";
import {
  ECO_LINES, HOLLOW, BROODERS, DROWNERS, SENTINELS, PREYS_ON, PACK_PREY, GRAZERS, GRASS_BITES, roamsDens, roamsIn,
  HERD_PACE_SECS, HERD_BIRTH_PER_H, HERD_BIRTH_MIN, HERD_BIRTH_MAX, HERD_STRAY_FRAC,
  HERD_FLOOR_FRAC, HERD_FLOOR_PER_HUNTER_PER_H, HERD_NO_PREY_SHARE,
  ROOTED, NOCTURNAL, SURFACE_FORAGE, ROUND_REGIONS, ROUND_RANGE, HUNT_RECHECK_MS,
  ROUND_BASKERS, WARM_GROUND, trueScavenger, RANGERS, NO_ROUND, NO_ROUND_SIGN, CROPS_NOTHING, PENNED, FLOOD_FEEDERS, CARRION_ROOMS, HUNTS_NOT_CARRION, WARY_STAYS_IN, BROWSERS, CRAG_ROOMS, tiedHome } from "./zone-data";

const AT = "_at"; // the clock, kept in the same saved map as what each herd is owed

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }

/** A line that breeds as a herd rather than refilling on a timer. */
export function isHerd(world: World, id: string): boolean {
  const t = world.mobTemplates.get(id);
  return !!t && !t.is_boss && ECO_LINES.has(id) && !HOLLOW.has(id)
    && !BROODERS.has(id) && !DROWNERS.has(id) && !SENTINELS.has(id);
}

/** A line the floor keeps from ever reaching zero. */
export function floors(world: World, id: string): boolean {
  const t = world.mobTemplates.get(id);
  return !!t && !t.is_boss && !BROODERS.has(id) && !SENTINELS.has(id);
}

/** A line's pace against the 300s line the rates are written for. */
function pace(respawnSecs: number): number {
  return HERD_PACE_SECS / Math.max(1, respawnSecs);
}

/** What one region owes one line, per hour, as [births, strays + floor]. */
export function ratesFor(
  herd: boolean, respawnSecs: number, n: number, k: number, hunters: number, preyShare: number, draw = 1, out: [number, number] = [0, 0],
): [number, number] {
  if (k <= 0 || n >= k) { out[0] = out[1] = 0; return out; }
  const room = 1 - n / k;
  let births = 0, strays = 0;
  if (herd) {
    const r = Math.min(HERD_BIRTH_MAX, Math.max(HERD_BIRTH_MIN, HERD_BIRTH_PER_H * pace(respawnSecs)));
    births = r * n * room * preyShare;
    strays = HERD_STRAY_FRAC * k * room * preyShare * draw;
  }
  const floor = n < k * HERD_FLOOR_FRAC
    ? Math.max(1, hunters) * HERD_FLOOR_PER_HUNTER_PER_H * Math.min(1, pace(respawnSecs))
    : 0;
  out[0] = births;
  out[1] = strays + floor;
  return out;
}

// Spawn rows and the regions they belong to are fixed for a world load.
// Arrival timers and herds use the same limits, but count live animals
// differently (current room versus home): Standing holds both.
interface SpawnCounts {
  rows: World["mobSpawns"];
  size: number;
  capOf: Map<string, number>;
  capsBand: Map<string, Map<string, number>>;
  rowsBy: Map<string, Map<string, number>>;
  beds: { line: string; bands: { band: string; k: number; key: string }[] }[]; // capsBand laid flat, for the beat to walk
}
const spawnCountsByWorld = new WeakMap<World, SpawnCounts>();

export function spawnCounts(z: ZoneDO): SpawnCounts {
  const world = z.world!;
  const cached = spawnCountsByWorld.get(world);
  if (cached && cached.rows === world.mobSpawns && cached.size === world.mobSpawns.length) return cached;
  // What the land carries, by line and region, and where each line's rows are.
  const capOf = new Map<string, number>();
  const capsBand = new Map<string, Map<string, number>>();
  const rowsBy = new Map<string, Map<string, number>>();
  for (const s of world.mobSpawns) {
    capOf.set(s.template_id, (capOf.get(s.template_id) ?? 0) + 1);
    const band = z.regionOf(s.room_id);
    let m = capsBand.get(s.template_id);
    if (!m) { m = new Map(); capsBand.set(s.template_id, m); }
    m.set(band, (m.get(band) ?? 0) + 1);
    let r = rowsBy.get(s.template_id);
    if (!r) { r = new Map(); rowsBy.set(s.template_id, r); }
    r.set(s.room_id, (r.get(s.room_id) ?? 0) + 1);
  }
  const beds = [...capsBand].map(([line, bands]) => ({ line, bands: [...bands].map(([band, k]) => ({ band, k, key: `${line}@${band}` })) }));
  const result = { rows: world.mobSpawns, size: world.mobSpawns.length, capOf, capsBand, rowsBy, beds };
  spawnCountsByWorld.set(world, result);
  return result;
}

/** WHO IS STANDING, read once a beat for the timers and the herds both
 *  (2026-12-24). The maps are kept and set back to nought for the next beat
 *  rather than made again, so a line or a band can be there at 0: ask how many,
 *  never whether it has an entry. Good only until a creature comes or goes. */
export interface Standing {
  alive: Map<string, number>;                  // by line, all of them
  aliveBand: Map<string, Map<string, number>>; // ...and by the region each LIVES in
  timed: Map<string, number>;                  // by line, those a timer counts
  timedBand: Map<string, Map<string, number>>; // ...and by the region each STANDS in
}
const kept = new WeakMap<ZoneDO, { caps: SpawnCounts; standing: Standing }>();
const nought = (_: number, key: string, m: Map<string, number>): void => { m.set(key, 0); };
const noughts = (m: Map<string, number>): void => m.forEach(nought);
function add(by: Map<string, Map<string, number>>, line: string, band: string): void {
  let m = by.get(line);
  if (!m) { m = new Map(); by.set(line, m); }
  m.set(band, (m.get(band) ?? 0) + 1);
}
/** The region a body counts for: where it lives. The coyotes are one pack and take up
 *  a new home every few days, so each is the wood's, where its rows are, wherever they
 *  have got to: or the ground they left would read as emptied, and be filled in a hurry. */
function bandFor(z: ZoneDO, caps: SpawnCounts, c: Creature, line: string): string {
  const ranges = RANGERS.has(c.templateId) ? caps.capsBand.get(line)?.keys().next().value : undefined;
  return ranges ?? z.regionOf(c.home ?? c.roomId);
}
export function count(z: ZoneDO, timer?: (c: Creature) => boolean): Standing {
  const caps = spawnCounts(z);
  let k = kept.get(z);
  if (!k || k.caps !== caps) {
    k = { caps, standing: { alive: new Map(), aliveBand: new Map(), timed: new Map(), timedBand: new Map() } };
    kept.set(z, k);
  }
  const s = k.standing;
  noughts(s.alive); noughts(s.timed);
  s.aliveBand.forEach(noughts); s.timedBand.forEach(noughts);
  z.creatures.forEach((c) => {
    // A variant with its own rows is its own line, a rolled promotion folds into its base.
    const line = caps.capOf.has(c.templateId) ? c.templateId : (z.variantBase.get(c.templateId) ?? c.templateId);
    // An event's animal is taken back when the event ends: it is none of the herd
    // (forty-eight crabs on the march are not a full shore). A timer asks for itself.
    if (!c.arc) s.alive.set(line, (s.alive.get(line) ?? 0) + 1);
    // Herds count it where it LIVES, not where it stands: a stray still walking
    // in from a mouth in the next region is already this region's, or the wood
    // would go on owing deer that are on their way to it.
    if (!c.arc) add(s.aliveBand, line, bandFor(z, caps, c, line));
    if (!timer?.(c)) return;
    s.timed.set(line, (s.timed.get(line) ?? 0) + 1);
    add(s.timedBand, line, z.regionOf(c.roomId));
  });
  return s;
}

/** WHERE THE BREEDING STOPS WHILE NOBODY IS ON (2026-12-25), by "line@region". The
 *  replay of an empty night adds no hunger, so a hunter eats once and stops, and
 *  herds breeding on at the full pace woke hundreds over what the evening held.
 *  A herd makes good the night's dead, and one hunted low comes back to half of
 *  what its region carries; past that it waits for the day. Taken once, before
 *  the replay's first step: a replay that fails starts over from the save. */
export function nightLids(z: ZoneDO): Map<string, number> {
  const { aliveBand } = count(z);
  const lids = new Map<string, number>();
  for (const { line, bands } of spawnCounts(z).beds)
    for (const { band, k, key } of bands) lids.set(key, Math.min(k, Math.max(aliveBand.get(line)?.get(band) ?? 0, Math.ceil(k / 2))));
  return lids;
}

/** Advance every herd to `now`. Live tick and offline catch-up both call it, with
 *  the count the timers have just taken (nothing comes or goes between the two).
 *  `lids` is the catch-up's alone (nightLids): by day a herd grows to what the land carries. */
export function tick(z: ZoneDO, now: number, silent: boolean, standing_?: Standing, lids?: Map<string, number>): void {
  const world = z.world;
  if (!world) return;
  const last = z.herds.get(AT);
  z.herds.set(AT, now);
  if (last === undefined || now <= last) return; // the first beat only starts the clock
  const hours = (now - last) / 3_600_000;

  const caps = spawnCounts(z), { capOf, capsBand, rowsBy, beds } = caps;
  // What is standing, counted the way the timers count it: a variant with its
  // own rows is its own line, a rolled promotion folds into its base.
  const lineOf = (id: string): string => capOf.has(id) ? id : (z.variantBase.get(id) ?? id);
  const { alive, aliveBand } = standing_ ?? count(z);
  // Most beats have no births or arrivals. Take a single snapshot of
  // homes and possible parents only when the first one is due. Newborns
  // occupy homes immediately but cannot parent another birth this beat.
  let homesReady = false;
  const homed = new Map<string, Map<string, number>>();
  const mates = new Map<string, string[]>(); // "line@band" -> rooms its living members stand in
  const countHomes = () => {
    for (const c of z.creatures.values()) {
      if (c.arc) continue; // nor does it mother one, or hold a home
      const line = lineOf(c.templateId);
      const band = bandFor(z, caps, c, line);
      const at = c.home ?? c.roomId;
      let h = homed.get(line);
      if (!h) { h = new Map(); homed.set(line, h); }
      h.set(at, (h.get(at) ?? 0) + 1);
      if ((z.regionOf(c.roomId) === band || RANGERS.has(c.templateId)) && c.aloft !== OFF_MAP) { // a birth starts beside one that is home
        const key = `${line}@${band}`;
        const list = mates.get(key) ?? [];
        list.push(c.roomId);
        mates.set(key, list);
      }
    }
    homesReady = true;
  };
  // Who is out hunting, by region. A player at a gate is not on the ground.
  const hunters = new Map<string, number>();
  for (const s of z.sessions.values()) {
    if (z.outOfWorld(s)) continue;
    const band = z.regionOf(s.roomId);
    hunters.set(band, (hunters.get(band) ?? 0) + 1);
  }
  const watched = new Set<string>();
  for (const s of z.sessions.values()) watched.add(s.roomId);

  const rates: [number, number] = [0, 0]; // local to this beat, never shared between worlds
  for (const { line, bands } of beds) {
    const tmpl = world.mobTemplates.get(line);
    if (!tmpl) continue;
    const herd = isHerd(world, line);
    if (!herd && !floors(world, line)) continue;
    for (const { band, k, key } of bands) {
      const n = aliveBand.get(line)?.get(band) ?? 0;
      if (n >= k || (alive.get(line) ?? 0) >= (capOf.get(line) ?? 0)) { z.herds.delete(key); continue; }
      const lid = lids?.get(key) ?? k;
      if (n >= lid) continue; // as many as the night may make: what it was owed keeps for the day
      ratesFor(herd, tmpl.respawn_secs, n, k, hunters.get(band) ?? 0, herd ? preyShare(z, line, band, capsBand, aliveBand, now, key) : 1, conditions.drawFor(z, line, band), rates);
      const sick = conditions.sickIn(z, line, band);
      const bornHere = sick ? 0 : rates[0]; // the sick do not breed
      const total = bornHere + rates[1];
      if (total <= 0) { z.herds.delete(key); continue; }
      let owed = (z.herds.get(key) ?? 0) + total * hours;
      let standing = n;
      while (owed >= 1 && standing < lid && (alive.get(line) ?? 0) < (capOf.get(line) ?? 0)) {
        if (!homesReady) countHomes();
        // An open home in this region: a room not yet holding as many of the
        // line as it has rows for. Every row full means nowhere to put it.
        // Keep spawn order and recheck occupancy after each birth. Full
        // rooms are only candidates if the entire band has no open row.
        const open: string[] = [], fallback: string[] = [];
        const occupied = homed.get(line);
        rowsBy.get(line)?.forEach((cnt, r) => {
          if (z.regionOf(r) !== band || world.entryRooms.has(r)) return;
          if ((occupied?.get(r) ?? 0) < cnt) open.push(r);
          else if (!open.length) fallback.push(r);
        });
        let homes = open.length ? open : fallback;
        // A roaming line takes fresh ground, but fresh ground IN THIS REGION:
        // rolled across every region it lives in, a deer owed to the road
        // would settle in the wood and the wood would hold one more than it
        // carries.
        if (roamsDens(line, band)) {
          const ground: string[] = [];
          world.rooms.forEach((_, r) => {
            if (z.regionOf(r) === band && !world.entryRooms.has(r) && !world.safeRooms.has(r)) ground.push(r);
          });
          if (ground.length) homes = ground;
        }
        // ...and a living region's line goes where chance and food send it, or to its group.
        // A warren rat's row fills in the warrens first: those rats are the rat king's (tiedHome).
        // Nor does a rat of the town's come up out of the floor under somebody's eyes: another place takes it.
        const seen = (r: string) => watched.has(ROOTED.has(line) ? r : ratHole(line, r) ?? "");
        const tiedOpen = open.filter((r) => tiedHome(line, r) && !seen(r));
        const plan = roamsIn(line, band) && !tiedOpen.length ? groups.plan(z, line, now, band) : undefined;
        if (tiedOpen.length) homes = tiedOpen;
        else if (plan) homes = [plan.home];
        // What never walks begins in its home, so not in one a player is standing in: it waits.
        homes = preferWays(homes, (r) => !seen(r), true);
        if (!homes.length) break;
        const home = homes[randInt(0, homes.length - 1)];
        // Born or walked in, in proportion to what was owed. A birth needs a
        // herd-mate out of sight of every player: nothing appears in a room
        // with someone watching it.
        const candidates = mates.get(key);
        const hidden = bornHere > 0 && candidates
          ? preferWays(candidates, (r) => !watched.has(r) && (!PENNED.has(line) || r === home) && ratBornBy(line, home, r), true)
          : undefined;
        const beside = hidden?.length && Math.random() < bornHere / total
          ? hidden[randInt(0, hidden.length - 1)] : undefined;
        const c = mintCreature(z, tmpl, home, now, beside, true);
        if (plan) groups.join(c, plan);
        owed -= 1;
        standing++;
        alive.set(line, (alive.get(line) ?? 0) + 1);
        let h = homed.get(line);
        if (!h) { h = new Map(); homed.set(line, h); }
        h.set(c.home ?? home, (h.get(c.home ?? home) ?? 0) + 1);
        if (!silent && c.roomId !== beside) { // walked in, or never walks and began at home
          const t = world.mobTemplates.get(c.templateId) ?? tmpl;
          z.roomFeed(c.roomId, `${cap(t.name)} creeps out of the dark.`, undefined, false);
          z.roomSound(c.roomId, "Something stirs {dir}.", undefined, undefined, false, { act: "rustle" });
          z.refreshRoomCtx(c.roomId);
        }
      }
      // Never bank a backlog past the next body: a long sleep is paid in the
      // loop above, and a full region owes nothing (nor one at its night's lid, or
      // every herd held there would drop a body on the first beat of the morning).
      z.herds.set(key, standing >= lid ? 0 : Math.min(owed, 1));
    }
  }
  groups.tick(z, now);
  flight.tick(z, now);
}

/** THE KEEPER'S READ OF IT (audit 7.1): preyShare for any line and region, the
 *  standing counted once for the whole reading (a board's posting asks many). */
export function shareReader(z: ZoneDO, now: number): (line: string, band: string) => number | undefined {
  const caps = spawnCounts(z), { capOf, capsBand } = caps;
  const aliveBand = new Map<string, Map<string, number>>(); // its own, not count()'s: a reading outlives the beat
  for (const c of z.creatures.values()) {
    if (c.arc) continue; // an event's animals are nobody's food supply, as the breeding counts it
    const line = capOf.has(c.templateId) ? c.templateId : (z.variantBase.get(c.templateId) ?? c.templateId);
    add(aliveBand, line, bandFor(z, caps, c, line));
  }
  // A hunter none of whose prey has a home on this ground is not eating it bare:
  // its food lives elsewhere, and there is nothing here to read (undefined).
  return (line, band) => {
    const prey = [...(PREYS_ON.get(line) ?? []), ...(PACK_PREY.get(line)?.keys() ?? [])];
    if (prey.length && !prey.some((p) => capsBand.get(p)?.get(band))) return undefined;
    return preyShare(z, line, band, capsBand, aliveBand, now);
  };
}

const foodOf = new Map<string, Set<string>>(); // what each line eats, alone and in its pack (the tables do not move)
/** How much of what a predator eats is standing in this region (0..1). */
export function preyShare(
  z: ZoneDO, line: string, band: string,
  capsBand: Map<string, Map<string, number>>, aliveBand: Map<string, Map<string, number>>,
  now: number, key?: string,
): number {
  // WHAT IT LIVES ON IS WHAT IT BREEDS ON (2026-12-01 audit), all of it. A
  // hunter counted only the prey it takes alone, so a wolf pack bred as if the
  // stags and the boar it takes together were still there after they were gone:
  // the pack's prey counts too. And a grazer bred at the full rate on ground
  // grazed to the dirt, so the grass running out only ever moved a herd and
  // never thinned one: it breeds on the grass its ground has left.
  let prey = foodOf.get(line);
  if (!prey) foodOf.set(line, (prey = new Set([...(PREYS_ON.get(line) ?? []), ...(PACK_PREY.get(line)?.keys() ?? [])])));
  if (!prey.size) return GRAZERS.has(line) && grass.counts(z, line, "") ? grassShare(z, line, band, now, key) : 1;
  let held = 0, room = 0;
  for (const p of prey) {
    const k = capsBand.get(p)?.get(band) ?? 0;
    if (!k) continue;
    room += k;
    held += Math.min(k, aliveBand.get(p)?.get(band) ?? 0);
  }
  const share = room > 0 ? Math.max(HERD_NO_PREY_SHARE, held / room) : HERD_NO_PREY_SHARE;
  // A heron takes an adder when one comes by, but it lives on the water's edge.
  return FLOOD_FEEDERS.has(line) && GRAZERS.has(line) ? Math.max(share, grassShare(z, line, band, now, key)) : share;
}

/** How much of its grazing a line's ground in this region has left, 0..1 (1 where it grazes nowhere counted). */
const grazedRooms = new WeakMap<World, Map<string, string[]>>(); // "line@band" -> the rooms it grazes there (the ground does not move)
function grassShare(z: ZoneDO, line: string, band: string, now: number, key = `${line}@${band}`): number {
  let byKey = grazedRooms.get(z.world!);
  if (!byKey) grazedRooms.set(z.world!, (byKey = new Map()));
  let rooms = byKey.get(key);
  if (!rooms) {
    // Collect only eligible rooms, in world order. Grass itself stays live.
    const eligible: string[] = [];
    z.world!.rooms.forEach((_, r) => {
      if (z.regionOf(r) === band && forageGround(z, line, r)) eligible.push(r);
    });
    rooms = eligible;
    byKey.set(key, rooms);
  }
  if (!rooms.length) return 1;
  let total = 0;
  for (let i = 0; i < rooms.length; i++) total += grass.left(z, rooms[i], now) / GRASS_BITES;
  return Math.max(HERD_NO_PREY_SHARE, total / rooms.length);
}

// ---- THE DAILY ROUND (rome, 2026-10-25) ----
//
// The same ten rooms should not hold the same animals at noon, at dusk and at
// midnight. A herd animal in the wood, the crossing or the mountain keeps two
// kinds of ground: the FEEDING ground (SURFACE_FORAGE — the lawns and rides,
// the beds and the tideline, the mountain's grass) and everything else, which
// is cover. In its waking hours it goes out to the nearest feeding ground
// within ROUND_RANGE of home and keeps to it; the rest of the time it keeps to
// cover around home. The day's animals wake at dawn and dusk (they are asleep
// at night already, NAPPERS); the night's (NOCTURNAL) wake through the dark.
// It is an errand like the others in creatureMoves' anchor — water, a bear's
// forage, a hunt all come first.

/** Whether this animal keeps the daily round at all. */
export function keepsRound(z: ZoneDO, c: Creature): boolean {
  const world = z.world!;
  if (ROOTED.has(c.templateId) || DROWNERS.has(c.templateId) || NO_ROUND.has(c.templateId) || c.drift !== undefined || c.target) return false;
  const base = z.variantBase.get(c.templateId);
  if (!isHerd(world, c.templateId) && !(base && isHerd(world, base))) return false;
  return ROUND_REGIONS.has(z.regionOf(c.home ?? c.roomId));
}

/** Whether this room is where this kind of animal feeds. */
export function feedsAt(templateId: string, room: string): boolean {
  if (ROUND_BASKERS.has(templateId)) return WARM_GROUND.has(room);
  // A scavenger's round keeps to its roost on the bone ground (rome, 2026-11-08),
  // though the bones feed it nothing now: it eats bodies, and goes out to them.
  if (trueScavenger(templateId) && !HUNTS_NOT_CARRION.has(templateId) && CARRION_ROOMS.has(room)) return true;
  if (BROWSERS.has(templateId) && CRAG_ROOMS.has(room)) return true; // a goat browses the crags
  return SURFACE_FORAGE.has(room);
}

/** Out feeding, or lying up, at this hour. */
export function roundPhase(templateId: string, now: number): "feed" | "rest" {
  const night = isNight(now);
  if (NOCTURNAL.has(templateId)) return night ? "feed" : "rest";
  if (night) return "rest";
  const band = skyBand(now);
  return band === 0 || band === 4 ? "feed" : "rest";
}

// WARY (rome, 2026-10-25). Ground that is being hunted hard (conditions.ts,
// HUNTED) changes its prey: the day's animals give up the dawn and come out
// only in the last light, half of them do not come out at all, and any of them
// bolts when someone walks in on it (ai.waryBolt). The hunters are not wary;
// they are what the prey is wary of. It lasts as long as the condition does.
// Ground THICK with hunters (2026-10-26) makes its prey the same: what is being
// hunted does not ask by whom.

/** Prey on hunted ground. */
export function wary(z: ZoneDO, c: Creature): boolean {
  const line = z.variantBase.get(c.templateId) ?? c.templateId;
  if (!isHerd(z.world!, line) || PENNED.has(line) || PREYS_ON.get(line)?.size || trueScavenger(line)) return false; // a hog that eats the dead besides is still wary prey (2026-12-05)
  const kind = conditions.of(z, z.regionOf(c.home ?? c.roomId))?.kind;
  return kind === "hunted" || kind === "thick";
}

/** Whether this wary animal keeps to cover today: the same answer all day, a new one tomorrow. */
function staysIn(c: Creature, now: number): boolean {
  const key = `${c.id}:${Math.floor(now / 86_400_000)}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296 < WARY_STAYS_IN;
}

/** This animal's hour: its round, as the hunting has bent it. */
export function phaseFor(z: ZoneDO, c: Creature, now: number): "feed" | "rest" {
  const p = roundPhase(c.templateId, now);
  if (p !== "feed" || !wary(z, c)) return p;
  if (!NOCTURNAL.has(c.templateId) && skyBand(now) === 0) return "rest"; // the dawn is given up
  return staysIn(c, now) ? "rest" : "feed";
}

/** A booming herd is out at every waking hour: too many of them to keep to cover (conditions.ts). */
function outInBoom(z: ZoneDO, c: Creature, now: number): boolean {
  return (!isNight(now) || NOCTURNAL.has(c.templateId)) && conditions.booming(z, c);
}

/** The feeding ground to walk to this hour, or undefined to stay on home ground. */
export function roundGround(z: ZoneDO, c: Creature, now: number): string | undefined {
  if (!keepsRound(z, c) || (phaseFor(z, c, now) !== "feed" && !outInBoom(z, c, now)) || !c.home) {
    c.roundFor = undefined;
    return undefined;
  }
  if ((c.roundAt ?? 0) > now && c.roundFor) return c.roundFor;
  c.roundAt = now + HUNT_RECHECK_MS;
  const band = z.regionOf(c.home);
  const out = z.nearby(c.home, ROUND_RANGE);
  let best: string | undefined, bestD = Infinity;
  for (const [room, d] of out) {
    if (d < bestD && feedsAt(c.templateId, room) && z.regionOf(room) === band && grass.has(z, c.templateId, room, now)) { bestD = d; best = room; }
  }
  return (c.roundFor = best);
}

/** Of the steps it may take inside its range, the ones onto the ground this hour wants. */
export function roundExits<E extends { to_room: string }>(z: ZoneDO, c: Creature, exits: E[], now: number): E[] {
  if (!keepsRound(z, c)) return exits;
  const feeding = phaseFor(z, c, now) === "feed" || outInBoom(z, c, now);
  // Feeding: onto feeding ground — but only once it has one to be out on, or
  // an animal with none in reach would be pushed about for nothing.
  if (feeding && !c.roundFor) return exits;
  return preferWays(exits, (e) => feedsAt(c.templateId, e.to_room) === feeding);
}

// THE ROUND'S SIGN (rome, 2026-10-25: the ground shows what happened). A herd
// animal leaving feeding ground has grazed it; one getting up out of cover to
// go and feed has lain there. Neither says what it was — cropped turf and a
// pressed-down bed are read, not named.
const SIGN_EVERY_MS = 30 * 60_000;
export function leaveSign(z: ZoneDO, c: Creature, from: string, now: number): void {
  if (NO_ROUND_SIGN.has(c.templateId) || !keepsRound(z, c)) return;
  const fed = feedsAt(c.templateId, from) && !trueScavenger(c.templateId);
  if (fed && CROPS_NOTHING.has(c.templateId)) return;
  const kind = fed ? "graze"
    : phaseFor(z, c, now) === "feed" ? "lie" : undefined;
  if (!kind) return;
  // ONE of each to a room, freshened in place: a herd that grazes a lawn all
  // day must not crowd the room's twelve traces and push a kill's blood out.
  const had = (z.traces.get(from) ?? []).find((t) => t.kind === kind);
  if (had) { if (now - had.at >= SIGN_EVERY_MS) had.at = now; return; }
  z.addTrace(from, { kind, at: now });
}
