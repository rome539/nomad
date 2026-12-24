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

type Sign = { r: string; k: "bark" | "print" | "bed"; at: number; to?: string }; // to: the way he went. None: into water
const live = new WeakMap<ZoneDO, { bayAt?: number; seen?: number; run: number }>();
const st = (z: ZoneDO) => { let s = live.get(z); if (!s) { s = { run: 0 }; live.set(z, s); } return s; };

export function signs(z: ZoneDO, now = Date.now()): Sign[] {
  try { return (JSON.parse(z.events?.get("stag")?.data ?? "[]") as Sign[]).filter((s) => now - s.at < SIGN_LASTS_MS); } catch { return []; }
}
function leave(z: ZoneDO, from: string, to: string, now: number, lay: boolean): void {
  if (FOREST_WATER.has(from)) return; // nothing is written on water
  const k: Sign["k"] = lay ? "bed" : pick(["bark", "print", "print"] as const);
  const dir = FOREST_WATER.has(to) ? undefined : z.world!.exits.get(from)?.find((e) => e.to_room === to)?.dir;
  const kept = signs(z, now).filter((s) => s.r !== from);
  kept.push({ r: from, k, at: now, ...(dir ? { to: dir } : {}) });
  z.events.set("stag", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(kept.slice(-SIGNS_KEPT)) });
  z.markSimDirty();
}

const ways = (z: ZoneDO, room: string): string[] => waysOut(z, room).filter((r) => FOREST_ROOMS.has(r));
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
  const from = c.roomId;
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
  return cap(`${age}. ${sign.to ? `Whatever it was went ${sign.to}.` : "It went on from here into water, and there the sign stops."}`);
}
