// THE HUNT GOODLEAVE FORGOT (2026-12-22; new-countries-plan.md, "How they act"). Its
// huntsmen were out when the gates were tied, and went on with the work.
//
// THE BEATERS walk in a line of three, knocking on trees, down their walk to the nets
// (places-life.BEATS). Whatever is in the next room runs on ahead of them. The others keep time
// with the man in the middle: kill him and the line is over, and they come for you. Kill one
// of the others and it goes on without him. A master beater's line is five.
//
// THE NETMAN sits at the end of the drive and goes for whatever comes into the gap. His net
// holds as the hookman's hook does; an edge in your hand has you out of it in a round.
//
// THE HUNTSMAN keeps the lodge until somebody kills a doe or a beater under his trees. Then
// he takes up their trail where the body is and follows it, room by room, along the way they
// really went. In water he loses it, and casts about. He does not come out from under the
// trees. Caught still walking, you take his first blow before you are round; turned to face
// him, it is a straight fight.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { MobTemplate } from "./world";
import { chance, randInt } from "./rng";
import { HOLLOW, ROOTED, SENTINELS } from "./zone-data";
import { addGrudge, mintCreature, preyFalls } from "./ai";
import { BADGERS, BEATERS, BEATS, DOES, FOREST_ROOMS, FOREST_WATER, HUNTSMAN, HUNTSMEN, NETMAN, NETS, PLACES_PREY, STAG } from "./places-life";
import * as bigHunt from "./big-hunt";
import { free, kin, letGo, mind, Name, people, rush, stepNear, tellRoom, turnOn } from "./wild-step";

const OURS = new Set(HUNTSMEN), BEATER = new Set(BEATERS), DOE = new Set(DOES);
export const isHuntsman = (id: string): boolean => OURS.has(id);

// ---- the beaters ------------------------------------------------------------------------
const LINE = 3, MASTERS_LINE = 5;
const BEAT_MS: [number, number] = [14_000, 22_000];      // from one stand of trees to the next
const REST_MS: [number, number] = [90_000, 200_000];     // at each end
const MEN_BACK_MS = 20 * 60_000;                          // before a master calls in men for the ones he has lost
export const NET_CATCH_MS = 30 * 60_000;                  // the nets take one animal, and no more for this long
const caughtAt = new WeakMap<ZoneDO, Map<string, number>>();

const lineOf = (z: ZoneDO, home: string): Creature[] => kin(z, BEATER).filter((c) => c.home === home);

async function beaterTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const home = c.home, walk = home ? BEATS[home] : undefined;
  if (!walk || bigHunt.linesOut(z)) return; // called off it, into the one long line
  const men = lineOf(z, home!), mid = men.find((m) => m.wild?.mid);
  if (!mid) return forming(z, c, men, home!, now);
  if (mid !== c) return; // the middle man moves them all
  if (men.some((m) => m.target || m.stunned || m.heldBy)) return;
  const m = mind(mid);
  if (mid.templateId === "master-beater" && men.length < MASTERS_LINE && now >= (m.until ?? 0)) {
    m.until = now + MEN_BACK_MS;
    const t = z.world!.mobTemplates.get("beater");
    for (let n = men.length; t && n < MASTERS_LINE; n++) {
      const x = mintCreature(z, t, home!, now, mid.roomId, true);
      x.templateId = "beater"; // his men, and never another master
    }
    z.refreshRoomCtx(mid.roomId);
    return;
  }
  if (now < (m.stepAt ?? 0)) return;
  const behind = men.filter((x) => x.roomId !== mid.roomId);
  if (behind.length) {
    m.stepAt = now + 5_000;
    for (const x of behind) await stepNear(z, x, mid.roomId, now);
    return;
  }
  const at = walk.indexOf(mid.roomId);
  if (at < 0) { m.stepAt = now + 6_000; for (const x of men) await stepNear(z, x, home!, now); return; } // led off it: back to the head of the walk
  const last = walk.length - 1;
  if (at === last && !m.back) { m.back = true; m.stepAt = now + randInt(...REST_MS); return; }
  if (at === 0 && m.back) { m.back = false; m.stepAt = now + randInt(...REST_MS); return; }
  const to = walk[at + (m.back ? -1 : 1)]!;
  m.stepAt = now + randInt(...BEAT_MS);
  if (!m.back) {
    z.roomFeed(mid.roomId, "The beaters knock on the trees, all together, three times, and listen, and walk on.", undefined, false);
    z.roomSound(mid.roomId, "Wood knocks on wood {dir}, three times.", undefined, undefined, false, { mob: "beater", act: "impact" });
    knocks(z, mid.roomId);
    drive(z, to, walk[at + 2] ?? NETS[to], now);
  }
  for (const x of men) await stepNear(z, x, to, now);
}
/** Every beater standing here, with his stick to a trunk. */
export const knocks = (z: ZoneDO, room: string): void => { for (const id of BEATER) z.fxPose(room, id, "knock"); };
/** No middle man: they go back to the head of the walk, and wait there until they are three. */
async function forming(z: ZoneDO, c: Creature, men: Creature[], home: string, now: number): Promise<void> {
  if (!free(c)) return;
  if (c.roomId !== home) {
    const m = mind(c);
    if (now < (m.stepAt ?? 0)) return;
    m.stepAt = now + 6_000;
    return stepNear(z, c, home, now);
  }
  if (men.length < LINE || men[0] !== c || men.some((m) => m.roomId !== home || !free(m))) return;
  const mid = men.find((m) => m.templateId === "master-beater") ?? men[1]!;
  mid.wild = { mid: true, stepAt: now + randInt(...BEAT_MS) };
  z.markSimDirty();
}
/** What runs ahead of a line of men with sticks: anything alive with legs or wings to go on. */
const runs = (c: Creature): boolean => free(c) && !HOLLOW.has(c.templateId) && !ROOTED.has(c.templateId) && !SENTINELS.has(c.templateId)
  && !BADGERS.includes(c.templateId) && c.templateId !== STAG;
export function drive(z: ZoneDO, room: string, on: string | undefined, now: number, odds = 1): void {
  if (!on) return;
  const herd = z.creaturesInRoom(room).filter((c) => runs(c) && !z.world!.mobTemplates.get(c.templateId)?.is_boss && (odds >= 1 || chance(odds)));
  if (!herd.length) return;
  const dir = z.world!.exits.get(room)?.find((e) => e.to_room === on)?.dir;
  tellRoom(z, room, `Something is coming that knocks on trees, and everything in here that can run is running${dir ? ` ${dir}` : ""}.`, `Feet go past you in the dark, small and large, all of them running${dir ? ` ${dir}` : ""}, and something behind them knocks on wood.`);
  for (const c of herd) rush(z, c, on, now);
  tellRoom(z, on, herd.length > 1 ? "They come through all at once, not looking at you or at each other." : `${Name(z, herd[0]!)} comes through at a run, not looking at anything.`, herd.length > 1 ? "Feet go by all round you, a good many, and do not stop." : "Something goes by you at a run.");
  const man = z.creaturesInRoom(on).find((c) => c.templateId === NETMAN && !c.target);
  const taken = caughtAt.get(z) ?? new Map<string, number>();
  caughtAt.set(z, taken);
  const prey = herd.find((c) => PLACES_PREY.includes(c.templateId) || c.templateId === "roe-deer");
  if (!man || !prey || now - (taken.get(on) ?? 0) < NET_CATCH_MS) return;
  taken.set(on, now);
  const t = z.world!.mobTemplates.get(prey.templateId);
  if (!t) return;
  tellRoom(z, on, `The net comes down on ${t.name}. The netman walks over to it, and it is quick. Then he sets the net again.`, "Something goes down close by in a tangle of rope, and kicks. Then somebody walks over to it, and it is quick.");
  preyFalls(z, prey, t, man.templateId, now);
  z.refreshRoomCtx(on);
  z.fxPose(on, man.templateId, "throw-the-net", man.id);
}

// ---- the netman -------------------------------------------------------------------------
export const NET_ODDS = 0.35;
const NOTICE_MS = 1_500;
function netTick(z: ZoneDO, c: Creature, now: number): void {
  if (!free(c)) return;
  if (c.home && c.roomId !== c.home) { void homeward(z, c, now); return; }
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) turnOn(z, c, s, "Something was going to come through that gap, and it was you. The netman gets up.", `The netman gets up and goes for ${s.name}.`, "Somebody gets up out of the leaves, close by, with a rope dragging.");
}
async function homeward(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + 7_000;
  await stepNear(z, c, c.home!, now);
}
export function landed(z: ZoneDO, c: Creature, tmpl: MobTemplate, victim: Session): void {
  if (c.templateId !== NETMAN || victim.seizedBy || !chance(NET_ODDS * z.ward(victim, "slick", 0.5))) return;
  victim.seizedBy = c.id;
  z.send(victim, "The net goes over you and draws in at the feet. You are not going anywhere. (break free: keep fighting)", "seize");
  tellRoom(z, c.roomId, `${Name(z, c)} has ${victim.name} in the net.`, "Somebody is fighting a rope, close by.", victim.pubkey);
  z.fxPose(c.roomId, c.templateId, "throw-the-net", c.id);
}

// ---- the Huntsman -------------------------------------------------------------------------
const PACE_MS: [number, number] = [6_500, 9_000];
const HORN_EVERY_MS = 20_000;
const CAST_MS = 60_000;
const CAST_ROOMS = 4;                 // casting about, he finds you again only this near the water
const CAST_ODDS = 0.5;
const HUNT_MS = 20 * 60_000;          // and he goes home
const TRAIL_MAX = 80;
export const CAUGHT_MOVING_MS = 5_000;
type Hunt = { pk: string; trail: string[]; since: number; cast?: number; on?: boolean }; // on: he has reached the start of it
const horn = new WeakMap<ZoneDO, number>();
export function hunt(z: ZoneDO): Hunt | undefined {
  try { return JSON.parse(z.events?.get("huntsman")?.data ?? "null") ?? undefined; } catch { return undefined; }
}
function keep(z: ZoneDO, h: Hunt | undefined): void {
  z.events.set("huntsman", { phase: h ? "active" : "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(h ?? null) });
  z.markSimDirty();
}
const huntsman = (z: ZoneDO): Creature | undefined => { for (const c of z.creatures.values()) if (c.templateId === HUNTSMAN && c.hp > 0) return c; return undefined; };

/** Somebody has killed a doe or a beater. In his forest, it is his business. */
function begins(z: ZoneDO, killer: Session, room: string, now: number): void {
  const c = huntsman(z);
  if (!c || c.target || !FOREST_ROOMS.has(room) || hunt(z)) return;
  keep(z, { pk: killer.pubkey, trail: killer.roomId === room ? [room] : [room, killer.roomId], since: now });
  z.roomSound(c.roomId, "A long way off, {dir}, somebody blows a horn, once, and waits to hear if he was right.", undefined, undefined, true, { mob: HUNTSMAN, act: "call" });
  z.fxPose(c.roomId, c.templateId, "blow-the-horn", c.id);
  z.send(killer, "Somewhere under the trees a horn goes, once. It does not sound like a question.", "evt");
}
export function walked(z: ZoneDO, s: Session): void {
  const h = hunt(z);
  if (!h || h.pk !== s.pubkey) return;
  // Back over your own tracks, the newer ones are the ones he goes by.
  const at = h.trail.indexOf(s.roomId);
  if (at >= 0) h.trail.length = at + 1; else h.trail.push(s.roomId);
  if (h.trail.length > TRAIL_MAX) h.trail.splice(0, h.trail.length - TRAIL_MAX);
  keep(z, h);
}
async function huntTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (c.stunned || c.hp <= 0) return;
  const h = hunt(z);
  if (c.target) return;
  if (!h) { if (c.home && c.roomId !== c.home) await homeward(z, c, now); return; }
  const s = z.sessions.get(h.pk), m = mind(c);
  if (!s || s.hp <= 0 || now - h.since > HUNT_MS) return over(z, c, undefined);
  if (s.roomId === c.roomId && z.reachable(s) && !z.outOfWorld(s)) {
    if (now - (s.movedAt ?? 0) < 700) return;
    const moving = now - (s.movedAt ?? 0) < CAUGHT_MOVING_MS;
    addGrudge(z, c, s.pubkey);
    turnOn(z, c, s, moving ? "The Huntsman is there, at your back, before you have stopped walking." : "The Huntsman comes out of the trees along the way you came. You have turned round, and he sees that you have, and draws the sword.", `The Huntsman has found ${s.name}.`, moving ? "Somebody is there, at your back, before you have stopped walking." : "A blade comes out of its sheath, on the way you came, and not far off.");
    if (moving) await z.creatureFirstStrike(c, z.world!.mobTemplates.get(HUNTSMAN)!, s);
    return;
  }
  if (h.cast !== undefined) {
    if (now < h.cast) return;
    if (z.roomDist(c.roomId, s.roomId) <= CAST_ROOMS && FOREST_ROOMS.has(s.roomId) && chance(CAST_ODDS)) {
      tellRoom(z, c.roomId, "The Huntsman stops, on the far side of the water, and puts two fingers to the ground.", "Somebody stops, on the far side of the water, and is quiet.");
      blow(z, c, now);
      return keep(z, { ...h, cast: undefined, trail: [s.roomId] });
    }
    return over(z, c, "The Huntsman looks at the water a while longer, and turns round.", "Somebody stands by the water a while longer, and goes away.");
  }
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + randInt(...PACE_MS);
  if (c.roomId === h.trail[0]) {
    h.trail.shift();
    h.on = true;
    if (FOREST_WATER.has(c.roomId) && h.trail.length) {
      tellRoom(z, c.roomId, "The Huntsman comes to the edge of the water, and stops, and looks up it and down it.", "Somebody comes to the edge of the water, close by, and stops.");
      return keep(z, { ...h, cast: now + CAST_MS });
    }
    blow(z, c, now);
    keep(z, h);
  }
  const to = h.trail[0] ?? s.roomId;
  if (!FOREST_ROOMS.has(to)) return over(z, c, "The Huntsman comes as far as the last tree, and looks out from behind it, and does not come any further.", "Somebody stops, a little way off, and does not come any further.");
  await stepNear(z, c, to, now);
  if (!FOREST_ROOMS.has(c.roomId)) return over(z, c, undefined); // the straight way there left the trees
}
function blow(z: ZoneDO, c: Creature, now: number): void {
  if (now - (horn.get(z) ?? 0) < HORN_EVERY_MS) return;
  horn.set(z, now);
  tellRoom(z, c.roomId, "The Huntsman looks at the ground, and blows the horn.", "A horn blows, so near that you feel it.");
  z.fxPose(c.roomId, c.templateId, "blow-the-horn", c.id);
  z.roomSound(c.roomId, "A horn {dir}. He has it.", undefined, undefined, true, { mob: HUNTSMAN, act: "call" });
}
function over(z: ZoneDO, c: Creature, line: string | undefined, dark = ""): void {
  if (line) tellRoom(z, c.roomId, line, dark);
  keep(z, undefined);
}

// ---- all of them ----------------------------------------------------------------------------
/** They go where the work takes them, and nowhere of their own accord. */
export const holds = (c: Creature): boolean => OURS.has(c.templateId);

export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (BEATER.has(c.templateId)) return beaterTick(z, c, now);
  if (c.templateId === NETMAN) return netTick(z, c, now);
  return huntTick(z, c, now);
}

export function fell(z: ZoneDO, c: Creature, killer: Session, now: number): void {
  if (c.templateId === HUNTSMAN) return keep(z, undefined);
  if (c.templateId === NETMAN) return letGo(z, c, "The net goes slack, and you kick out of it.");
  if (BEATER.has(c.templateId)) {
    const men = c.home ? lineOf(z, c.home).filter((m) => m !== c) : [];
    if (c.wild?.mid && men.length) {
      tellRoom(z, c.roomId, "The knocking stops. There is nobody in the middle now, and the others turn round.", "The knocking stops. Nobody takes it up again. Feet turn round.");
      for (const m of men) {
        m.wild = undefined;
        if (m.roomId === c.roomId && !m.target && killer.roomId === c.roomId && z.reachable(killer)) { m.target = killer.pubkey; if (!killer.target) killer.target = m.id; }
      }
    }
  }
  if (DOE.has(c.templateId) || BEATER.has(c.templateId)) begins(z, killer, c.roomId, now);
}
