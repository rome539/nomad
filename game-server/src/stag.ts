// THE TALL STAG (2026-12-22; new-countries-plan.md, "What there is to do"). There is one,
// always somewhere under the hunting forest's trees. Nobody is told where.
//
// HE LEAVES SIGNS where he has stood: bark rubbed, one print, a bed still warm. A plain look
// shows there is something; a close look at it says how old it is and which way he went.
// Water ends the trail: he leaves nothing in it, and what he left before it goes only to the edge.
//
// HE MOVES ON by himself every few minutes, and at once from noise or an open flame near
// him, or anybody on their feet in the room. Somebody crouched and dark he will bear a while.
// He turns only where there is no way out but the one you are standing in.
//
// DRIVEN, HE HAS WAYS OF HIS OWN (2026-12-28): between two rooms close by on the map and a long
// walk apart, through where nothing else in the forest can get. Not an exit and not an animal
// path (paths.ts): nobody learns one by seeing it used. Whoever hunts him goes round. None
// leads into a dead end or out of one, or out of a room he can be driven through into one
// (traps), so there is still ground to corner him on.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { pick, randInt } from "./rng";
import { cap } from "./zone-util";
import { carriesLight } from "./light";
import { allCrouched, carriesFire } from "./ai";
import * as bigHunt from "./big-hunt";
import { FOREST_ROOMS, FOREST_WATER, STAG } from "./places-life";
import { fightIn, free, mind, people, rush, tellRoom, turnOn, waysOut } from "./wild-step";

const MOVE_MS: [number, number] = [4 * 60_000, 9 * 60_000];
const STRIDE_MS: [number, number] = [6_000, 11_000];      // put up, between one room and the next
const HEARS = 2;                                           // rooms off that a fight or a flame moves him on from
const STARTLE_MS: [number, number] = [1_500, 4_000];       // from seeing you to going
const BAY_MS = 4_000;                                       // cornered, before he comes
export const SIGN_LASTS_MS = 3 * 60 * 60_000;
const SIGNS_KEPT = 30;

type Sign = { r: string; k: "bark" | "print" | "bed"; at: number; to?: string; off?: 1 }; // to: the way he went. None: into water. off: by a way of his own
const live = new WeakMap<ZoneDO, { bayAt?: number; seen?: number; run: number }>();
const st = (z: ZoneDO) => { let s = live.get(z); if (!s) { s = { run: 0 }; live.set(z, s); } return s; };

export function signs(z: ZoneDO, now = Date.now()): Sign[] {
  try { return (JSON.parse(z.events?.get("stag")?.data ?? "[]") as Sign[]).filter((s) => now - s.at < SIGN_LASTS_MS); } catch { return []; }
}
function leave(z: ZoneDO, from: string, to: string, now: number, lay: boolean, off?: string): void {
  if (FOREST_WATER.has(from)) return; // nothing is written on water
  const k: Sign["k"] = lay ? "bed" : pick(["bark", "print", "print"] as const);
  const dir = FOREST_WATER.has(to) ? undefined : off ?? z.world!.exits.get(from)?.find((e) => e.to_room === to)?.dir;
  const kept = signs(z, now).filter((s) => s.r !== from);
  kept.push({ r: from, k, at: now, ...(dir ? { to: dir } : {}), ...(dir && off ? { off: 1 as const } : {}) });
  z.events.set("stag", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(kept.slice(-SIGNS_KEPT)) });
  z.markSimDirty();
}

const ways = (z: ZoneDO, room: string): string[] => waysOut(z, room).filter((r) => FOREST_ROOMS.has(r));
const OWN_REACH = 2, OWN_ROUND = 5; // squares off on the map, and the fewest rooms it is to walk round
const ownBy = new WeakMap<object, Map<string, { room_id: string; dir: string; to_room: string; key_item: null }[]>>();
/** Come at from one side, everything left to him here is a dead end. */
function traps(z: ZoneDO, room: string): boolean {
  const all = ways(z, room);
  return all.some((p) => all.every((r) => r === p || ways(z, r).length < 2));
}
/** The ways only he can take out of a room. */
export function ownWays(z: ZoneDO, room: string) {
  const w = z.world!;
  let all = ownBy.get(w.exits);
  if (!all) ownBy.set(w.exits, all = new Map());
  let own = all.get(room);
  if (own) return own;
  all.set(room, own = []);
  const here = w.rooms.get(room);
  if (!FOREST_ROOMS.has(room) || here?.map_x == null || here.map_y == null || traps(z, room)) return own;
  const near = z.nearby(room, OWN_ROUND - 1);
  for (const r of FOREST_ROOMS) {
    const o = w.rooms.get(r);
    if (near.has(r) || o?.map_x == null || o.map_y == null || (o.map_z ?? 0) !== (here.map_z ?? 0)) continue;
    const dx = o.map_x - here.map_x, dy = o.map_y - here.map_y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > OWN_REACH || ways(z, r).length < 2) continue;
    own.push({ room_id: room, dir: (dy < 0 ? "north" : dy > 0 ? "south" : "") + (dx < 0 ? "west" : dx > 0 ? "east" : ""), to_room: r, key_item: null });
  }
  return own;
}
/** Which of them he takes now, if any: never to where somebody is. */
function ownWay(z: ZoneDO, c: Creature) {
  const open = c.templateId === STAG ? ownWays(z, c.roomId).filter((e) => !people(z, e.to_room).length) : [];
  return open.length ? pick(open) : undefined;
}
/** Running from a fight or a flame (ai.ts stepOnce): the way of his own he goes by, his sign left. */
export function bolts(z: ZoneDO, c: Creature, now: number) {
  const e = ownWay(z, c);
  if (e) { leave(z, c.roomId, e.to_room, now, false, e.dir); st(z).run = 3; mind(c).stepAt = now + randInt(...STRIDE_MS); }
  return e;
}
const seenOff = (dir: string): string => `The tall stag goes ${dir}, straight in between the trees where there is no way through, and is gone.`;
const heardOff = (dir: string): string => `Something very big goes ${dir}, and branches break where there is no way through.`;
/** What is told of it, where he was and where he comes out. */
export function boltTold(z: ZoneDO, from: string, to: string, dir: string): void {
  tellRoom(z, from, seenOff(dir), heardOff(dir));
  tellRoom(z, to, "The tall stag comes out from between the trees, where there is no way through, and does not stop to look.", "Branches break, close by, and something very big comes out from between them.");
}
/** One room on, by a way nobody is standing in. False when there is none. */
function goes(z: ZoneDO, c: Creature, now: number, not: Set<string>, lay: boolean): boolean {
  const open = ways(z, c.roomId).filter((r) => !not.has(r) && !people(z, r).length);
  if (!open.length) return false;
  // Quiet, he does not walk into a dead end. Driven, he takes what is there.
  const deep = open.filter((r) => ways(z, r).length > 1);
  const to = pick(deep.length ? deep : open), from = c.roomId;
  leave(z, from, to, now, lay);
  rush(z, c, to, now);
  z.markSimDirty();
  return true;
}

export function walked(z: ZoneDO, s: Session, from: string): void {
  if (!FOREST_ROOMS.has(s.roomId)) return;
  const c = z.creaturesInRoom(s.roomId).find((x) => x.templateId === STAG);
  if (c && !c.target) cameBy.set(c, from);
}
/** The way the person facing him came in by: the one way he will not go. */
const cameBy = new WeakMap<Creature, string>();

export function tick(z: ZoneDO, c: Creature, now: number): void {
  if (bigHunt.hasStag(z)) return; // the whole forest is after him
  const m = mind(c), t = st(z);
  if (c.target) { t.bayAt = undefined; return; }
  if (!free(c)) return;
  const here = people(z, c.roomId);
  if (here.length) {
    // Down in the fern with no light, you are part of the wood.
    if (allCrouched(z, c.roomId) && !here.some(carriesLight) && !fightIn(z, c.roomId, c)) { t.seen = undefined; return; }
    if (t.seen === undefined) {
      t.seen = now + randInt(...STARTLE_MS);
      tellRoom(z, c.roomId, "The tall stag has his head up. He is looking straight at you.", "Close by you something very big was breathing, and it has stopped.");
      return;
    }
    if (now < t.seen) return;
    const behind = cameBy.get(c);
    if (goesWithWords(z, c, now, new Set(behind ? [behind] : []))) { t.seen = undefined; t.bayAt = undefined; t.run = 3; m.stepAt = now + randInt(...STRIDE_MS); return; }
    // Nowhere left.
    if (t.bayAt === undefined) {
      t.bayAt = now + BAY_MS;
      tellRoom(z, c.roomId, "There is no way out of here but the one you are standing in. The tall stag looks at it, and at you, and puts his head down.", "Whatever it is has tried every side of this place but yours. It blows, hard, through its nose, and a hoof scrapes.");
      z.fxPose(c.roomId, c.templateId, "stand-at-bay", c.id);
      return;
    }
    if (now < t.bayAt) return;
    t.bayAt = undefined;
    turnOn(z, c, here[0]!, "The tall stag comes, because there is nowhere else for him to go.", `The tall stag goes for ${here[0]!.name}.`, "Hooves, and then a great deal of breath, coming at you, because there is nowhere else for it to go.");
    return;
  }
  t.seen = undefined;
  t.bayAt = undefined;
  if (m.stepAt === undefined) { m.stepAt = now + randInt(...MOVE_MS); return; }
  const put = t.run > 0 || disturbed(z, c.roomId);
  if (put && t.run === 0) { t.run = 2; m.stepAt = Math.min(m.stepAt, now + randInt(...STRIDE_MS)); }
  if (now < m.stepAt) return;
  goes(z, c, now, new Set(), t.run === 0 && Math.random() < 0.35);
  if (t.run > 0) t.run--;
  m.stepAt = now + (t.run > 0 ? randInt(...STRIDE_MS) : randInt(...MOVE_MS));
}
function goesWithWords(z: ZoneDO, c: Creature, now: number, not: Set<string>): boolean {
  const from = c.roomId, own = ownWay(z, c);
  if (own) {
    leave(z, from, own.to_room, now, false, own.dir);
    rush(z, c, own.to_room, now);
    z.markSimDirty();
    boltTold(z, from, own.to_room, own.dir);
    z.roomSound(c.roomId, "Something very big goes through the trees {dir}.", from, undefined, false, { mob: STAG, act: "flee" });
    return true;
  }
  if (!goes(z, c, now, not, false)) return false;
  const dir = z.world!.exits.get(from)?.find((e) => e.to_room === c.roomId)?.dir;
  tellRoom(z, from, `The tall stag turns, all of him, and goes${dir ? ` ${dir}` : ""} between the trunks, and the branches close.`, `Something very big turns, close by, and goes${dir ? ` ${dir}` : ""}, and branches close behind it.`);
  z.roomSound(c.roomId, "Something very big goes through the trees {dir}.", from, undefined, false, { mob: STAG, act: "flee" });
  return true;
}
function disturbed(z: ZoneDO, room: string): boolean {
  for (const r of z.nearby(room, HEARS).keys()) {
    if (fightIn(z, r) || people(z, r).some(carriesFire)) return true;
  }
  return false;
}

// ---- reading him --------------------------------------------------------------------------
const SHOWS: Record<Sign["k"], string> = {
  bark: "The bark of one oak has been rubbed off, higher up than you can reach.",
  print: "There is one deep print in the leaf mould, as long as a hand.",
  bed: "Something very large has been lying here. The leaves are pressed flat.",
};
export function lookLines(z: ZoneDO, room: string): string[] {
  if (!FOREST_ROOMS.has(room)) return [];
  const s = signs(z).filter((x) => x.r === room).pop();
  return s ? [SHOWS[s.k]] : [];
}
export function look(z: ZoneDO, s: Session, arg: string, now = Date.now()): string | null {
  if (!FOREST_ROOMS.has(s.roomId)) return null;
  const a = arg.trim().replace(/^(at )?(the )?/, "");
  const sign = signs(z, now).filter((x) => x.r === s.roomId).pop();
  if (!sign || !(sign.k === "bark" ? /^(bark|oak|rubbed bark|rubbing|sign)$/ : sign.k === "print" ? /^(print|deep print|prints|hoofprint|track|tracks|leaf mould|sign)$/ : /^(bed|leaves|flat leaves|pressed leaves|sign)$/).test(a)) return null;
  const min = (now - sign.at) / 60_000;
  const age = min < 5 ? { bark: "The sap is still wet, and running", print: "The edges are sharp, and water is still coming up into it", bed: "The leaves are warm" }[sign.k]
    : min < 30 ? { bark: "The sap has gone tacky", print: "The edges have begun to slip", bed: "The leaves are cold on top and not quite cold underneath" }[sign.k]
    : min < 90 ? { bark: "The sap has skinned over", print: "A leaf has blown into it", bed: "The leaves are cold, and starting to lift" }[sign.k]
    : { bark: "The wood under it has dried and gone brown", print: "It has slumped until you could take it for something else", bed: "Only the shape is left" }[sign.k];
  return cap(`${age}. ${sign.to ? `Whatever it was went ${sign.to}${sign.off ? ", in between the trees, where there is no way through" : ""}.` : "It went on from here into water, and there the sign stops."}`);
}
