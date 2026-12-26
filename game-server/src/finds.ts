// RARE AND EPIC FINDS (rome, 2026-11-13). The mountain lays a dozen rare
// pieces about its floor and the rest of the world laid almost none. Every
// region now keeps a few FINDS: an empty place for one rare or one epic piece,
// not a named item. When the dice put one out, WHICH piece it is gets drawn
// from the gear that region already gives up (its strongboxes, what its people
// and animals wear, what already lies on its ground), and WHERE is any room of
// that region that is not a gate or a safe room. Taken, the place stands empty
// until the dice fill it again with something else, somewhere else.
//
// A find is the world's own, like any wandered piece: it rides z.roamed, so the
// stray sweep and the scavengers leave it alone, and it rusts like the rest of
// the world's own (rustOwn). z.finds marks which of those are finds, so one
// taken or rusted away does not arm a named regrow.

import type { ZoneDO } from "./zone";
import { hasTrait, parseTraits, type ItemTemplate, type World } from "./world";
import { SIG } from "./legendary";
import { chance, randInt } from "./rng";
import { cap, rollGearCondition } from "./zone-util";
import * as floorstamp from "./floorstamp";
import {
  FIND_SLOTS, FIND_ROLL_MIN_MS, FIND_ROLL_MAX_MS, FIND_NEVER, FIND_CHEST_KEYS, FIND_ALSO,
  GEAR_REGROW_ODDS, RARE_REGROW_ODDS, EPIC_REGROW_ODDS,
  FLOOR_RUST_PER_HOUR, GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS, RELIABLE_GEAR, FLOOR_KEEPS, YEW_ROOM, groundWord,
  TEMPERED_WEAR_MULT, GREASED_RUST_MULT,
} from "./zone-data";

type Rank = "rare" | "epic";
const RANKS: Rank[] = ["rare", "epic"];

/** How often a bare spot's check puts a piece back: the better the piece, the longer the odds. */
export function gearRegrowOdds(t: ItemTemplate | undefined): number {
  if (!t || t.slot === "") return GEAR_REGROW_ODDS; // the dice trophies and materials keep their odds
  return t.rarity === "epic" ? EPIC_REGROW_ODDS : t.rarity === "rare" ? RARE_REGROW_ODDS : GEAR_REGROW_ODDS;
}

// THE WORLD'S OWN GEAR RUSTS TOO (rome, 2026-12-26). A piece the world laid used to lie there for
// ever; now it goes at the floor's one rate, and the refill follows as if a hand had taken
// it. z.ownUntil holds the hour each is gone, so nothing is counted down or saved by the minute.
const HOUR = 3_600_000;
type Row = { key: string; itemId: string; roomId: string; t: ItemTemplate; group: string };
type Stock = { keys: Set<string>; rows: Row[]; want: Map<string, { n: number; roomId: string }> };
const regionAt = (world: World, roomId: string): string => world.rooms.get(roomId)?.region ?? "";
const stocks = new WeakMap<World, Stock>();
/** The gear the world lays, worked out once: every row's key, the rows that break down, and how many of each a region should have. */
function stock(world: World): Stock {
  let s = stocks.get(world);
  if (s) return s;
  s = { keys: new Set(), rows: [], want: new Map() };
  for (const g of world.groundSpawns) {
    const t = world.itemTemplates.get(g.item_id);
    if (!t?.slot) continue;
    const key = `${g.item_id}@${g.room_id}`, group = `${g.item_id}|${regionAt(world, g.room_id)}`;
    s.keys.add(key);
    if (RELIABLE_GEAR.has(g.item_id) || FLOOR_KEEPS.has(g.item_id) || g.room_id === YEW_ROOM) continue;
    s.rows.push({ key, itemId: g.item_id, roomId: g.room_id, t, group });
    if (g.regrows) s.want.set(group, { n: (s.want.get(group)?.n ?? 0) + 1, roomId: g.room_id });
  }
  stocks.set(world, s);
  return s;
}

/** Does a piece nobody set down lie here? A copy that was dropped carries its wear (floorstamp.ts); the world's does not. */
function worldCopy(z: ZoneDO, key: string, itemId: string, roomId: string): boolean {
  let bare = 0;
  for (const id of z.ground.get(roomId) ?? []) if (id === itemId) bare++;
  if (!bare) return false;
  if (z.groundCond.has(key)) bare--;
  for (const s of z.groundStack.get(key) ?? []) if (s.c !== undefined) bare--;
  return bare > 0;
}

/** How many of the copies here are the world's, for the sweep that ages the rest (zone.rustFloors). */
export function ownHere(z: ZoneDO, key: string, itemId: string, roomId: string): number {
  const own = (stock(z.world!).keys.has(key) ? 1 : 0) + (z.roamed.has(key) ? 1 : 0);
  if (!own || RELIABLE_GEAR.has(itemId)) return own; // rocks come back on a clock and never go where the world laid them
  return worldCopy(z, key, itemId, roomId) ? 1 : 0;
}

/** What a piece's making saves it on the ground: tempered takes half, greased a quarter, one that never wears takes none. */
export function floorHold(t: ItemTemplate, rolled: string | undefined): number {
  if (hasTrait(t, SIG.unwearing)) return 0;
  const r = rolled ? parseTraits(rolled) : undefined, has = (tag: string) => hasTrait(t, tag) || (r?.get(tag) ?? 0) > 0;
  return (has("tempered") ? TEMPERED_WEAR_MULT : 1) * (has("greased") ? GREASED_RUST_MULT : 1);
}

/** What is left of a piece the world laid, 1 to 100, or nothing if it has not started to go. */
export function ownCondition(z: ZoneDO, key: string, rolled: string | undefined, now = Date.now()): number | undefined {
  const until = z.ownUntil.get(key);
  return until === undefined ? undefined : Math.min(100, Math.max(1, Math.round(((until - now) / HOUR) * FLOOR_RUST_PER_HOUR * floorHold(z.world!.itemTemplates.get(key.slice(0, key.indexOf("@")))!, rolled))));
}

export function rustOwn(z: ZoneDO, now: number, silent: boolean): void {
  const world = z.world!, { rows, keys, want } = stock(world), lying = new Set<string>(), have = new Map<string, number>();
  const one = (key: string, itemId: string, roomId: string, t: ItemTemplate, group: string): void => {
    if (!worldCopy(z, key, itemId, roomId)) { // dragged off, or the tide had it: it is not here to be counted
      if (z.roamed.delete(key)) taken(z, key);
      return;
    }
    const until = z.ownUntil.get(key);
    if (until === undefined || until > now) {
      lying.add(key);
      if (!z.finds.has(key)) have.set(group, (have.get(group) ?? 0) + 1);
      if (until !== undefined) return;
      const rolled = z.groundCond.has(key) ? floorstamp.under(z, itemId, roomId).find((s) => s.c === undefined)?.r : z.groundRolled.get(key);
      const hold = floorHold(t, rolled);
      if (hold) z.ownUntil.set(key, Math.round(now + (rollGearCondition(t.slot, false) / (FLOOR_RUST_PER_HOUR * hold)) * HOUR));
      return;
    }
    const floor = z.ground.get(roomId)!;
    floor.splice(floor.indexOf(itemId), 1);
    // its own stamp goes with it, never the wear of one somebody dropped beside it
    const under = z.groundCond.has(key) ? floorstamp.under(z, itemId, roomId).find((s) => s.c === undefined) : undefined;
    if (under) floorstamp.dropUnder(z, itemId, roomId, under);
    else if (!z.groundCond.has(key)) floorstamp.lift(z, itemId, roomId);
    if (!floor.length) z.ground.delete(roomId);
    z.roamed.delete(key);
    taken(z, key);
    if (silent) return;
    z.roomFeed(roomId, `${cap(t.name)}, left lying on ${groundWord(z.regionOf(roomId), roomId, true)}, has gone to ruin.`, undefined, false);
    z.refreshRoomCtx(roomId);
  };
  for (const r of rows) one(r.key, r.itemId, r.roomId, r.t, r.group);
  for (const key of z.roamed) {
    if (keys.has(key)) continue; // seen above, or a rock
    const at = key.indexOf("@"), itemId = key.slice(0, at), t = world.itemTemplates.get(itemId);
    if (!t?.slot || RELIABLE_GEAR.has(itemId) || FLOOR_KEEPS.has(itemId)) continue;
    const roomId = key.slice(at + 1);
    if (roomId !== YEW_ROOM) one(key, itemId, roomId, t, `${itemId}|${regionAt(world, roomId)}`);
  }
  for (const key of z.ownUntil.keys()) if (!lying.has(key)) z.ownUntil.delete(key); // taken, dragged off, or gone
  // THE REFILL IS OWED BY THE COUNT, not by how a piece went: whatever a region is short of goes on
  // its way back, so a hyena or the tide can never take the last one out of the world for good.
  for (const r of z.regrow) {
    if (!world.itemTemplates.get(r.itemId)?.slot) continue;
    const group = `${r.itemId}|${regionAt(world, r.roomId)}`;
    have.set(group, (have.get(group) ?? 0) + 1);
  }
  for (const [group, w] of want) for (let n = have.get(group) ?? 0; n < w.n; n++) {
    z.regrow.push({ itemId: group.slice(0, group.indexOf("|")), roomId: w.roomId, at: now + randInt(GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS) });
  }
}

const pools = new WeakMap<World, Map<string, string[]>>();
/** The rare (or epic) gear a region already gives up, which is what its finds draw from. */
export function pool(world: World, region: string, rank: Rank): string[] {
  let m = pools.get(world);
  if (!m) {
    m = new Map();
    const sets = new Map<string, Set<string>>();
    const add = (roomId: string, itemId: string | null | undefined) => {
      if (!itemId || FIND_NEVER.has(itemId)) return;
      const t = world.itemTemplates.get(itemId), room = world.rooms.get(roomId);
      if (!t || !room || t.slot === "" || (t.rarity !== "rare" && t.rarity !== "epic")) return;
      const k = `${room.region ?? ""}|${t.rarity}`;
      let s = sets.get(k);
      if (!s) sets.set(k, (s = new Set()));
      s.add(itemId);
    };
    for (const g of world.groundSpawns) add(g.room_id, g.item_id);
    for (const c of world.caches) if (FIND_CHEST_KEYS.has(c.keyItem)) for (const l of c.loot) add(c.roomId, l.itemId);
    for (const s of world.mobSpawns) {
      const t = world.mobTemplates.get(s.template_id);
      if (t && !t.is_boss) add(s.room_id, t.gear_item);
    }
    // the pieces a region's draw is given by name (FIND_ALSO)
    for (const [region, ids] of Object.entries(FIND_ALSO)) for (const id of ids) {
      const t = world.itemTemplates.get(id);
      if (!t || t.slot === "" || (t.rarity !== "rare" && t.rarity !== "epic")) continue;
      const k = `${region}|${t.rarity}`;
      let s = sets.get(k);
      if (!s) sets.set(k, (s = new Set()));
      s.add(id);
    }
    for (const [k, s] of sets) m.set(k, [...s].sort());
    pools.set(world, m);
  }
  return m.get(`${region}|${rank}`) ?? [];
}

/** Any room of the region that is not a door or a bolthole and does not hold this piece already. */
function home(z: ZoneDO, world: World, region: string, itemId: string): string | null {
  const open: string[] = [];
  for (const [id, room] of world.rooms) {
    if ((room.region ?? "") !== region) continue;
    if (world.entryRooms.has(id) || room.is_safe === 1) continue;
    if ((z.ground.get(id) ?? []).includes(itemId) || z.roamed.has(`${itemId}@${id}`)) continue;
    open.push(id);
  }
  return open.length ? open[randInt(0, open.length - 1)]! : null;
}

/** A hand took it: the place stands empty, and no named piece is owed back. */
export function taken(z: ZoneDO, key: string): boolean {
  return z.finds.delete(key);
}

export function tickFinds(z: ZoneDO, now: number): void {
  if (now < z.nextFindAt) return;
  z.nextFindAt = now + randInt(FIND_ROLL_MIN_MS, FIND_ROLL_MAX_MS);
  const world = z.world;
  if (!world) return;
  // What is still lying out. A find that left its floor some other way is
  // forgotten here, so the count can never stick above what is really there.
  const out = new Map<string, number>();
  for (const key of [...z.finds]) {
    const at = key.indexOf("@"), itemId = key.slice(0, at), roomId = key.slice(at + 1);
    const t = world.itemTemplates.get(itemId), room = world.rooms.get(roomId);
    if (!t || !room || !(z.ground.get(roomId) ?? []).includes(itemId)) { z.finds.delete(key); z.roamed.delete(key); continue; }
    const k = `${room.region ?? ""}|${t.rarity}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  for (const [region, slots] of Object.entries(FIND_SLOTS)) {
    for (const rank of RANKS) {
      const from = pool(world, region, rank);
      if (!from.length) continue;
      const odds = rank === "epic" ? EPIC_REGROW_ODDS : RARE_REGROW_ODDS;
      for (let empty = slots[rank] - (out.get(`${region}|${rank}`) ?? 0); empty > 0; empty--) {
        if (!chance(odds)) continue;
        const itemId = from[randInt(0, from.length - 1)]!;
        const roomId = home(z, world, region, itemId);
        if (!roomId) continue;
        const key = `${itemId}@${roomId}`;
        z.ground.set(roomId, [...(z.ground.get(roomId) ?? []), itemId]);
        z.roamed.add(key);
        z.finds.add(key);
        const rolled = z.rollTraits(world.itemTemplates.get(itemId));
        floorstamp.lay(z, itemId, roomId, { r: rolled || undefined }); // its own copy, over any already lying here (B26)
        z.refreshRoomCtx(roomId);
      }
    }
  }
}
