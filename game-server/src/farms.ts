// UNTHANK'S FARMS AT NIGHT (2026-12-22; new-countries-plan.md, "How they act").
//   pigs       two to a farm. Nobody's blow harms them. In at dusk, out at dawn
//   reivers    three men, some nights: a pig from one of the sties, and fire in the ricks.
//              Drop one and the next man carries him off, and that leaves one to fight
//   straw men  on their poles by day. At night they walk toward people, unless there is a
//              light on them. There is nothing in one to stick a point in, and all of it burns
import { robber } from "./north-far";
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { ItemTemplate } from "./world";
import { hasTrait } from "./world";
import { chance, pick, randInt } from "./rng";
import { isDusk, isNight } from "./zone-util";
import * as hurdles from "./hurdles";
import * as farmWork from "./farm-work";
import * as steading from "./steading";
import * as stonework from "./stonework";
import * as bigRaid from "./big-raid";
import { DAY_CYCLE_MS } from "./zone-data";
import { carriesFire } from "./ai";
import { YOUNG_FARMER } from "./farm-folk";
import { routeDist } from "./routes";
import { NORTH_GROUND } from "./north-ground";
import { FARM_DOORS, FARM_ROOMS, HOUSES, PIG, REIVER, RICK_YARD, STIES, STRAW_MAN } from "./works-life";
import { free, kin, letGo, mind, OFF_MAP, offMap, people, stepNear, tellRoom, turnOn, rush, waysOut, Name } from "./wild-step";

const OFF = OFF_MAP;
const HOUR = 60 * 60_000;
const away = offMap;
function back(z: ZoneDO, c: Creature, room: string, now: number): void {
  c.aloft = undefined;
  if (c.roomId !== room) rush(z, c, room, now); else z.noteCreaturesChanged();
  z.refreshRoomCtx(room);
}
type Kept = { phase: "idle" | "active"; until: number; data?: string };
function read<T>(z: ZoneDO, key: string, none: T): T { try { return (JSON.parse((z.events?.get(key) as Kept | undefined)?.data ?? "null") as T | null) ?? none; } catch { return none; } }
function keep(z: ZoneDO, key: string, v: unknown): void {
  z.events.set(key, { phase: "idle", until: OFF, data: JSON.stringify(v) });
  z.markSimDirty();
}

// ---- the pigs --------------------------------------------------------------------------------
export const PIG_BACK_MS = 12 * HOUR;          // a farm that has lost one buys another
const PIG_STEP_MS = 9_000;
async function pigTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (m.gone) {
    if (now < (m.until ?? 0) || !steading.keeps(z, c)) return;
    c.wild = undefined;
    back(z, c, c.home ?? c.roomId, now);
    return;
  }
  if (!c.home || c.roomId === c.home || !isNight(now) || !free(c) || now < (m.stepAt ?? 0)) return;
  m.stepAt = now + PIG_STEP_MS;
  await stepNear(z, c, c.home, now);
}

// ---- the ricks -----------------------------------------------------------------------------------
export const RICKS = 4, BUCKETS = 3;                // whole ricks; what it takes to put one out
export const BURNS_MS = 10 * 60_000, RICK_BACK_MS = 8 * HOUR;
type Ricks = { left: number; fire?: number; wet?: number; by?: string[]; back?: number }; // by: whose buckets
export const ricks = (z: ZoneDO): Ricks => read(z, "ricks", { left: RICKS });
export const alight = (z: ZoneDO, room: string): boolean => room === RICK_YARD && !!ricks(z).fire;
function ricksBeat(z: ZoneDO, now: number): void {
  const r = ricks(z);
  if (r.fire && now >= r.fire) {
    keep(z, "ricks", { left: r.left - 1, back: now + RICK_BACK_MS });
    if (r.left <= 1) steading.lost(z, YOUNG_FARMER); // that was the last of them
    z.roomFeed(RICK_YARD, "The rick falls in on itself with a sigh, and a tower of sparks goes up, and then there is only a red heap.", undefined, false);
    z.refreshRoomCtx(RICK_YARD);
  } else if (!r.fire && r.left < RICKS && now >= (r.back ?? 0)) keep(z, "ricks", { left: r.left + 1, back: now + RICK_BACK_MS });
}
const doused = new WeakMap<Session, number>();
/** `put out the fire`. True when there is one here to put out. */
export function putOut(z: ZoneDO, s: Session, now = Date.now()): boolean {
  const r = ricks(z);
  if (s.roomId !== RICK_YARD || !r.fire) return false;
  if (now - (doused.get(s) ?? 0) < 2_500) { z.send(s, "You are still getting back to the line of buckets."); return true; }
  doused.set(s, now);
  const wet = (r.wet ?? 0) + 1, by = [...new Set([...(r.by ?? []), s.pubkey])];
  z.roomFeed(RICK_YARD, `${s.name} throws a bucket over the burning rick.`, s.pubkey, false);
  if (wet >= BUCKETS) {
    keep(z, "ricks", { ...r, fire: undefined, wet: undefined, by: undefined });
    farmWork.savedRick(z, by, now);
    z.send(s, "The next bucket goes on, and the last of the flame goes up as steam. The thatch is black down one side. The rick is still standing.", "gain");
    z.roomFeed(RICK_YARD, "The fire is out.", s.pubkey, false);
    z.refreshRoomCtx(RICK_YARD);
  } else {
    keep(z, "ricks", { ...r, wet, by });
    z.send(s, wet === 1 ? "You take the first bucket off the line and throw it. It makes a hole in the fire, and the fire closes it." : "Another bucket. The flame goes down on this side and looks round the other.");
  }
  return true;
}

// ---- the reivers ------------------------------------------------------------------------------------
export const RAID_ODDS = 0.35;                      // of a night
const STEP_MS: [number, number] = [8_000, 12_000], NOTICE_MS = 1_500, AT_IT_MS = 9_000;
/** road: there was nothing to be had on the farms, and they are out on the road (steading.safe). big: one band of the two that come together (big-raid.ts). more: the sties it goes to next. had: pigs from the ones before. lost: pigs over the wall. */
type Raid = { night: number; on: boolean; at?: number; door?: string; sty?: string; pig?: string; done?: boolean; lit?: boolean; workAt?: number; road?: boolean; big?: boolean; more?: string[]; all?: string[]; had?: string[]; lost?: number };
const keyOf = (band: number): string => band ? "reivers2" : "reivers";
const raid = (z: ZoneDO, band = 0): Raid => read(z, keyOf(band), { night: 0, on: false });
export const sends = (z: ZoneDO, band: number, r: Raid): void => keep(z, keyOf(band), r);
const bandOf = (c: Creature): number => c.wild?.band ?? 0;
/** This band has nobody left who is coming, or here. */
export const beaten = (z: ZoneDO, band: number): boolean => !raid(z, band).on || men(z, band).every((c) => c.wild?.gone);
export const carriedOff = (z: ZoneDO, band: number): number => raid(z, band).lost ?? 0;
/** One number to a night: night is the second half of the world's day (zone-util isNight). */
export const nightOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
const dawnOf = (now: number): number => (nightOf(now) + 1) * DAY_CYCLE_MS;
export const men = (z: ZoneDO, band = 0): Creature[] => kin(z, REIVER).filter((c) => bandOf(c) === band && !steading.lodged(c) && !robber(c)).sort((a, b) => (a.id < b.id ? -1 : 1));
const out = (c: Creature): boolean => c.aloft === undefined;
const pigIn = (z: ZoneDO, room: string): Creature | undefined => z.creaturesInRoom(room).find((c) => c.templateId === PIG && c.hp > 0 && !c.target);

/** Over the wall, and that is him for the night. */
function leaves(z: ZoneDO, c: Creature): void { c.wild = { gone: true, band: c.wild?.band, extra: c.wild?.extra }; away(z, c); }
async function reiverTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (steading.lodged(c)) return lodgerTick(z, c, now);
  const b = bandOf(c), r = raid(z, b), m = mind(c), all = men(z, b);
  // New in the world, in the place of one who was killed: he has not come over any wall yet, and nobody has seen him.
  if (out(c) && !m.up) { if (!c.target) return leaves(z, c); m.up = true; }
  if (!r.on || r.night !== nightOf(now) || !isNight(now)) {
    if (!out(c)) return;
    if (c.target) return; // he finishes what he is at
    if (r.road) tellRoom(z, c.roomId, `${Name(z, c)} looks at the sky, and goes down off the road into the ditch, and along it.`, "Somebody goes down off the road, quickly, and away along the ditch.");
    else tellRoom(z, c.roomId, `${Name(z, c)} looks at the sky, and goes over the wall.`, "Somebody goes over a wall, quickly, and drops down on the far side of it.");
    drops(z, r, c, now);
    leaves(z, c);
    return;
  }
  if (!out(c)) {
    if (m.gone || r.done || !r.door || now < (r.at ?? 0)) return;
    c.hp = z.world!.mobTemplates.get(REIVER)?.max_hp ?? c.hp;
    m.up = true;
    back(z, c, r.door, now);
    if (r.road) tellRoom(z, r.door, `${Name(z, c)} comes up out of the ditch, looks both ways along the road, and gets down again beside it.`, "Somebody comes up out of a ditch close by, and keeps still.");
    else tellRoom(z, r.door, `${Name(z, c)} comes in over the top, and crouches down against the wall.`, "Somebody drops down off a wall close by, and keeps still.");
    return;
  }
  if (!free(c)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) return turnOn(z, c, s, `${Name(z, c)} sees you, and comes straight at you, without a word, so as not to wake anybody.`, `${Name(z, c)} goes for ${s.name}.`, "Feet come straight at you, fast, and nobody says a word.");
  if (r.road) return; // they wait for whoever comes along it
  if (c !== all.find(out)) return; // the first of them moves them all
  const band = all.filter(out);
  if (band.some((b) => !free(b)) || now < (m.stepAt ?? 0)) return;
  m.stepAt = now + randInt(...STEP_MS);
  const behind = band.filter((b) => b.roomId !== c.roomId);
  if (behind.length) { for (const x of behind) await stepNear(z, x, c.roomId, now); return; }
  const to = r.done ? r.door! : !r.pig ? r.sty! : !r.lit ? RICK_YARD : r.door!;
  if (c.roomId !== to) { for (const x of band) await stepNear(z, x, to, now); return; }
  if (r.done || (r.pig && r.lit)) { // home, with it
    tellRoom(z, c.roomId, "The reivers go over the wall, one after another, and are gone into the dark.", "Men go over a wall, one after another, and there is nobody there.");
    for (const x of band) leaves(z, x);
    sends(z, b, { night: r.night, on: false, lost: real(r).length });
    return;
  }
  if (r.workAt === undefined) { sends(z, b, { ...r, workAt: now + AT_IT_MS }); m.stepAt = now + AT_IT_MS; return; }
  if (to === r.sty) {
    const p = pigIn(z, to);
    if (p) {
      p.wild = { gone: true, until: now + PIG_BACK_MS };
      away(z, p);
      steading.lostFrom(z, to);
      tellRoom(z, to, "One of the reivers comes out of the sty with a pig across his shoulders and its feet tied. It is complaining to everybody.", "A pig screams, and then goes on screaming from higher up.");
      z.fxPose(to, c.templateId, "shoulder-the-pig", c.id);
      z.roomSound(to, "A pig is screaming {dir}.", undefined, undefined, true);
      z.creatureNoise(to);
    }
    const [next, ...more] = r.more ?? [];
    sends(z, b, next ? { ...r, had: [...(r.had ?? []), ...(p ? [p.id] : [])], sty: next, more, workAt: undefined } : { ...r, pig: p?.id ?? "none", workAt: undefined });
    return;
  }
  const k = ricks(z);
  if (!k.fire && k.left > 0) {
    keep(z, "ricks", { ...k, fire: now + BURNS_MS, wet: undefined, by: undefined });
    tellRoom(z, to, "One of the reivers pushes his brand into the side of a rick, and holds it there. It catches.", "There is a crackle, and a light that was not there before.");
    for (const p of z.sessions.values()) if (p.roomId !== to && FARM_ROOMS.has(p.roomId) && !z.outOfWorld(p)) z.send(p, "There is a red light over the rick yard, and it is getting bigger.", "evt");
    z.refreshRoomCtx(to);
  }
  sends(z, b, { ...raid(z, b), lit: true, workAt: undefined });
}
/** One who lives here now, by day as well as by night. He gets up for nobody but you. */
async function lodgerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!free(c)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) return turnOn(z, c, s, `${Name(z, c)} looks up from somebody else's blanket, and sees you, and gets up with the knife already in his hand.`, `${Name(z, c)} gets up and goes for ${s.name}.`, "Somebody gets up out of straw, close by, and comes at you.");
  const m = mind(c);
  if (c.roomId === c.home || now < (m.stepAt ?? 0)) return;
  m.stepAt = now + randInt(...STEP_MS);
  await stepNear(z, c, c.home!, now);
}
/** The pigs they have with them. */
const real = (r: Raid): string[] => [...(r.had ?? []), ...(r.pig && r.pig !== "none" ? [r.pig] : [])];
/** The pig, if this was the last man with a hand on it, is put down where he is. */
function drops(z: ZoneDO, r: Raid, c: Creature, now: number): void {
  const theirs = real(r), b = bandOf(c);
  if (!theirs.length || men(z, b).some((m) => m !== c && out(m))) return;
  sends(z, b, { ...r, pig: "none", had: undefined, done: true });
  let down = 0;
  for (const id of theirs) {
    const p = z.creatures.get(id);
    if (!p?.wild?.gone) continue;
    p.wild = undefined;
    back(z, p, c.roomId, now);
    z.fxPose(c.roomId, p.templateId, "call", p.id);
    down++;
  }
  if (down) tellRoom(z, c.roomId, down > 1 ? "The pigs land on their feet, shake their heads until their ears slap, and are not at all grateful." : "The pig lands on its feet, shakes its head until its ears slap, and is not at all grateful.", down > 1 ? "Pigs land on their feet, close by, one after another, and are not at all grateful." : "A pig lands on its feet, close by, and is not at all grateful.");
}
/** Where they lie up beside the road, when it is the road they are out for. */
export const LYING_UP = ["the-headland", "the-common-road", "the-burnt-thorn", "the-long-dip", "the-valley-turn", "the-beckside-road", "the-pasture-end"].filter((r) => NORTH_GROUND.road!.includes(r));
function raidBeat(z: ZoneDO, now: number): void {
  const r = raid(z), night = nightOf(now);
  if (r.night === night || !isNight(now) || bigRaid.on(z)) return; // the big one is its own (big-raid.ts)
  const road = steading.safe(z), sties = steading.worthRobbing(z, STIES); // all four well and walled: nothing to be had there
  const on = (road || !!sties.length) && chance(RAID_ODDS * (road ? 1 : stonework.raidMult(z))); // a wall keeps some of them at home
  const at = now + Math.round((dawnOf(now) - now) * randInt(5, 40) / 100);
  keep(z, "reivers", !on ? { night, on } : road ? { night, on, at, road, door: pick(LYING_UP) } : { night, on, at, door: pick(FARM_DOORS), sty: pick(sties) });
  for (const c of men(z)) c.wild = undefined;
}
/** One is down. If there are two more by, the nearer drags him off. */
function reiverFell(z: ZoneDO, c: Creature, killer: Session | undefined, now: number): void {
  if (steading.lodged(c)) return steading.squatterFell(z, c, killer);
  const b = bandOf(c), r = raid(z, b);
  const near = men(z, b).filter((m) => m !== c && out(m) && m.roomId === c.roomId);
  if (near.length >= 2) {
    const m = near.find((x) => !x.target) ?? near[0]!;
    letGo(z, m, "He lets go of you.");
    tellRoom(z, c.roomId, `Another of the reivers gets the fallen man under the arms, looks at you once, and drags him off. That leaves one.`, "Somebody grunts, and something heavy is dragged away. That leaves one.");
    z.fxPose(c.roomId, m.templateId, "drag-him-off", m.id); // before he is gone out of the picture
    leaves(z, m);
  }
  drops(z, raid(z, b), c, now);
  // the last of them, and the pig where it was or put down again: that farm knows who did it
  if (r.on && !men(z, b).some((m) => m !== c && out(m))) for (const sty of r.all ?? [r.sty]) farmWork.drovenOff(z, killer, sty, now);
}

// ---- the straw men -------------------------------------------------------------------------------------
const STRAW_STEP_MS: [number, number] = [18_000, 40_000], STRAW_SEES = 8, STRAW_REACH_MS = 6_000;
export const POINT_ON_STRAW = 0.2, FIRE_ON_STRAW = 60;
const seenByLight = (z: ZoneDO, room: string): boolean => z.roomLit(room) || people(z, room).some((s) => z.carriesLight(s));
async function strawTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c), home = c.home ?? c.roomId;
  if (!isNight(now)) {
    if (m.gone || c.target) return;
    if (c.roomId !== home) {
      if (people(z, c.roomId).length || people(z, home).length) return; // not while anybody is looking
      rush(z, c, home, now);
    }
    m.gone = true;
    away(z, c); // the field's own words have him, on his pole
    return;
  }
  if (m.gone) { m.gone = undefined; m.stepAt = now + randInt(...STRAW_STEP_MS); back(z, c, home, now); return; }
  if (seenByLight(z, c.roomId)) { if (c.target) { c.target = null; z.refreshRoomCtx(c.roomId); } m.stepAt = now + STRAW_REACH_MS; return; }
  if (!free(c) || now < (m.stepAt ?? 0)) return;
  const here = people(z, c.roomId)[0];
  if (here) return turnOn(z, c, here, "Something puts both arms round you from behind. They rustle.", `Something has got hold of ${here.name}, and it rustles.`, "Something puts both arms round you from behind. They rustle."), z.fxPose(c.roomId, c.templateId, "hold", c.id);
  m.stepAt = now + randInt(...STRAW_STEP_MS);
  let best: Session | undefined, d = STRAW_SEES + 1;
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || !FARM_ROOMS.has(s.roomId) || !z.reachable(s) || z.outOfWorld(s)) continue;
    const n = z.roomDist(c.roomId, s.roomId);
    if (n < d) { d = n; best = s; }
  }
  const to = best?.roomId ?? home;
  if (c.roomId === to) return;
  // round the houses, not up against one; nearer all the same when whoever it wants is in one
  const far = (r: string): number => { const d = routeDist(z, c, r, to); return Number.isFinite(d) ? d : 1_000 + z.roomDist(r, to); };
  const on = waysOut(z, c.roomId).find((r) => FARM_ROOMS.has(r) && (!HOUSES.has(r) || r === home) && far(r) < far(c.roomId));
  if (!on || seenByLight(z, on)) return;
  rush(z, c, on, now); // it does not say so
  m.stepAt = now + (on === best?.roomId ? STRAW_REACH_MS : randInt(...STRAW_STEP_MS));
}

// ---- what the ground's words say while things are not where they are written ------------------------------
/** By day the field's own words have him on his pole, and he is nobody to fight. For the picture (chips.ts). */
export const onHisPole = (z: ZoneDO, room: string): Creature | undefined => STANDS[room] ? kin(z, STRAW_MAN).find((c) => c.home === room && c.wild?.gone && !steading.lodged(c)) : undefined;
const STANDS: Record<string, [string, string]> = {
  "the-straw-mans-field": ["In the middle of it stands a pole with a crosspiece, and a sack of straw buttoned into a coat. The arms are straight out and the head is down. The rooks sit on the hedge and look at it, and not one of them goes down into the field.",
    "In the middle of it stands a pole with a crosspiece, and nothing on it. There is a little straw at the foot, and a line of it going away across the rolled earth."],
  "the-other-straw-man": ["A smaller field, with another scarecrow in it, straw in a buttoned coat. It has a sack for a head and somebody has troubled about the face. The pole stands a few yards from the hole it was first put in, and nearer to the house.",
    "A smaller field with a pole in it, and nothing on the pole but a bit of string. The pole stands a few yards from the hole it was first put in, and nearer to the house."],
};
const COUNT = ["none of them left", "one of them left", "two of them left", "three of them left"];
export function roomText(z: ZoneDO, room: string, text: string): string {
  const s = STANDS[room];
  if (s) return kin(z, STRAW_MAN).some((c) => c.home === room && (c.wild?.gone || c.roomId === room)) ? text : text.replace(s[0], s[1]);
  if (room !== RICK_YARD) return steading.roomText(z, room, text);
  const left = ricks(z).left;
  return left >= RICKS ? text : text.replace("thatched and roped, four of them, and a black circle on the ground where there was a fifth. The circle is still soft.", `thatched and roped, ${COUNT[left] ?? COUNT[0]}, and black circles on the ground where the others were. The newest is still warm.`);
}
export const lookLines = (z: ZoneDO, room: string): string[] => !alight(z, room) ? steading.lookLines(z, room) : ["One of the ricks is burning, from the ground to the top, and the whole yard is red with it. The buckets are standing in their line."];

// ---- all of them ---------------------------------------------------------------------------------------------
export const holds = (c: Creature): boolean => c.templateId === REIVER || c.templateId === STRAW_MAN || (c.templateId === PIG && (isNight() || (isDusk() && c.roomId === c.home)));
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  switch (c.templateId) {
    case PIG: return pigTick(z, c, now);
    case REIVER: return reiverTick(z, c, now);
    case STRAW_MAN: return strawTick(z, c, now);
  }
}
export function beat(z: ZoneDO, now: number): void {
  if (!z.world!.rooms?.has(RICK_YARD) || !z.events) return;
  raidBeat(z, now);
  ricksBeat(z, now);
  farmWork.beat(z, now);
  hurdles.beat(z, now); // and the wind among the fences
  steading.beat(z, now);
}
export function fell(z: ZoneDO, c: Creature, killer: Session | undefined, now: number): void { if (robber(c)) return; if (c.templateId === REIVER) reiverFell(z, c, killer, now); else if (steading.lodged(c)) steading.squatterFell(z, c, killer); }
/** Nobody's to hurt. */
export const spared = (c: Creature): string | null => c.templateId === PIG ? "The pig looks up at you with its whole face. You find you have put your hand down again. It belongs to somebody, and there is not a door in Unthank that would open to you after." : null;
export const beforeAttack = (z: ZoneDO, c: Creature): boolean => c.templateId === STRAW_MAN && seenByLight(z, c.roomId); // it stands, the way it was told to
export function mult(s: Session, c: Creature, weapon: ItemTemplate | undefined): number {
  if (c.templateId === PIG) return 0;
  if (c.templateId !== STRAW_MAN) return 1;
  if (carriesFire(s) || (weapon && hasTrait(weapon, "burning"))) return FIRE_ON_STRAW;
  return weapon && weapon.bleed > 0 ? POINT_ON_STRAW : 0.6;
}
/** In its own field, where the words have it on the pole. That picture has the pole drawn in it, so it is shown nowhere else. */
const byPole = (c: Creature): boolean => !!STANDS[c.roomId] && c.roomId === c.home && !steading.lodged(c);
/** Quite still, for as long as there is a light on it (wild-places.posed): on its pole, or only standing where it was caught. */
export const posed = (z: ZoneDO, c: Creature): string | null => c.templateId === STRAW_MAN && !c.target && seenByLight(z, c.roomId) ? byPole(c) ? "keep-the-post" : "idle" : null;
export function tell(z: ZoneDO, c: Creature): string | null {
  if (c.templateId === STRAW_MAN) return c.target ? null : seenByLight(z, c.roomId) ? byPole(c) ? "up on the pole with its arms straight out and its head down, quite still" : "standing with its arms hanging and its head over on one shoulder, quite still" : "standing closer than a scarecrow has any reason to";
  if (steading.lodged(c) && c.templateId === REIVER) return steading.lodgerTell(c);
  if (robber(c)) return null; // the Walled Hill's own, and on nobody's farm (far-north.ts)
  if (c.templateId === REIVER && !c.target && raid(z, bandOf(c)).road) return "down beside the road, watching it";
  if (c.templateId === REIVER && !c.target) return real(raid(z, bandOf(c))).length ? "bent low, with a pig between him and the next man" : "crouched low, with a finger to his lips";
  return null;
}
