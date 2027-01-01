// THE DOWNS' OWN (2026-12-22; new-countries-plan.md, "How they act").
//   down ponies    a fight near them and the herd runs, through the next room and out of it,
//                  over whoever is standing there
//   rabbits        one thumps, and every rabbit near goes to ground
//   the Chalk Man  the figure cut in the hill. By night he gets up and walks, and the hill is
//                  bare while he is off it. The grass goes from where he treads. Rain takes
//                  him to pieces, and he is on his hill again, and gets up another night
//   buzzard        hangs over what is small or hurt, and can be seen from the next room
//   mound-keepers  each wants one thing, the thing he was buried with. By night he follows
//                  whoever has it over all the downs. Put it down and he takes it home
//   the grey dam   fights whoever comes to her shelf. While she lives her hounds hunt in twos
import type { ZoneDO } from "./zone";
import { notOut } from "./legendary";
import type { Creature, Session } from "./zone-types";
import type { ItemTemplate } from "./world";
import { chance, pick, randInt } from "./rng";
import { isNight } from "./zone-util";
import { raining } from "./events";
import { hpLabel } from "./util";
import { allCrouched, eatingShown } from "./ai";
import { FLIERS, HOLLOW } from "./zone-data";
import { landFor } from "./works-life";
import * as openMounds from "./open-mounds";
import { GAZE_HOUNDS } from "./north-life";
import { CHALK_MAN, DOWN_ROOMS, GRAVE_GOODS, LONG_HARE, GREY_DAM, KEEPER_LIES, KEEPERS, LAIR_ROOMS, WARREN_ROOMS } from "./places-life";
import { fightIn, free, kin, mind, Name, offMap, onMap, people, rush, stepNear, tellRoom, turnOn, waysOut } from "./wild-step";

const KEEPER = new Set(KEEPERS), HOUND = new Set(GAZE_HOUNDS), PONY = "down-pony";

// ---- the ponies --------------------------------------------------------------------------------
const HOOVES_MS = 3_000;             // from the first head going up to the herd going through
const SETTLED_MS = 90_000;
type Run = { from: string; to: string; at: number };
type State = { run?: Run; pairAt: number; lostAt: number; trod: Map<string, string>; goal?: string }; // trod: where the Chalk Man went from each room, last time he was up
const states = new WeakMap<ZoneDO, State>();
function st(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) { s = { pairAt: 0, lostAt: 0, trod: new Map() }; states.set(z, s); }
  return s;
}
const openDown = (z: ZoneDO, room: string): string[] => waysOut(z, room).filter((r) => DOWN_ROOMS.has(r) && !LAIR_ROOMS.has(r));
function ponyTick(z: ZoneDO, c: Creature, now: number): void {
  if (st(z).run || now - (c.wild?.fright ?? 0) < SETTLED_MS || c.hp <= 0 || !fightIn(z, c.roomId)) return;
  const ways = openDown(z, c.roomId);
  if (!ways.length) return;
  const to = pick(ways);
  st(z).run = { from: c.roomId, to, at: now + HOOVES_MS };
  tellRoom(z, c.roomId, "Every pony's head comes up at the same moment.", "All round you the ponies stop chewing at the same moment.");
  z.roomFeed(to, "The ground has begun to shake, a little. It is hooves, a lot of them, and they are getting louder.", undefined, false, "seize");
}
async function stampede(z: ZoneDO, r: Run, now: number): Promise<void> {
  const herd = z.creaturesInRoom(r.from).filter((c) => c.templateId === PONY && !c.heldBy && !c.stunned);
  if (!herd.length) return;
  const dir = z.world!.exits.get(r.from)?.find((e) => e.to_room === r.to)?.dir;
  tellRoom(z, r.from, `The ponies go, all together, ${dir ?? "away"}, and the turf jumps.`, `Hooves go, all together, all round you, ${dir ?? "away"}, and the turf jumps.`);
  z.roomSound(r.from, "Hooves go over the down {dir}, very fast, a great many of them.", undefined, undefined, true, { mob: PONY, act: "flee" });
  const t = z.world!.mobTemplates.get(PONY)!;
  for (const c of [...z.creaturesInRoom(r.to)]) { // hounds and all
    if (c.templateId === PONY || FLIERS.has(c.templateId) || HOLLOW.has(c.templateId) || WARREN_ROOMS.has(r.to) && c.templateId === "rabbit") continue;
    c.hp = Math.max(1, c.hp - randInt(3, 7));
    c.stunned = true;
    c.chase = undefined;
  }
  for (const s of people(z, r.to)) {
    const dmg = randInt(3, 7);
    s.hp -= dmg;
    notOut(z, s);
    if (s.hp <= 0) { await z.onPlayerDeath(s, t); continue; }
    s.stunned = true;
    s.resting = false;
    z.send(s, `The ponies come through you. One of them hits you square and the rest go over the top, for ${dmg}, and you are on your back looking at the sky. [${hpLabel(s.hp, s.maxHp)}]`, "stun");
    z.sendStatus(s);
  }
  const on = openDown(z, r.to).filter((x) => x !== r.from), end = on.length ? pick(on) : r.to;
  tellRoom(z, r.to, end === r.to ? "The ponies fetch up here, blowing, and turn round to look behind them." : "And then they have gone through, and there is only the dust coming down.", end === r.to ? "The hooves stop, close by, and there is a great deal of blowing and stamping." : "And then they have gone through, and there is only the smell of them.");
  for (const c of herd) {
    for (const s of z.sessions.values()) if (s.target === c.id) s.target = null;
    c.target = null;
    mind(c).fright = now;
    rush(z, c, end, now);
  }
  if (end !== r.to) tellRoom(z, end, "A herd of ponies pulls up all round you, steaming.", "Hooves pull up all round you, and there is a great deal of blowing.");
}

// ---- the rabbits ----------------------------------------------------------------------------------
const UNDER_MS: [number, number] = [45_000, 110_000];
const FEARED = new Set([...GAZE_HOUNDS, "hill-fox", "the-raiding-fox", "buzzard", LONG_HARE, GREY_DAM]);
function rabbitTick(z: ZoneDO, c: Creature, now: number): void {
  if (c.wild?.until !== undefined) { // under the grass: off the map until it comes up
    if (now < c.wild.until) return;
    if (people(z, c.roomId).length && !allCrouched(z, c.roomId)) { c.wild.until = now + 15_000; c.aloft = c.wild.until; return; }
    c.wild = undefined;
    c.aloft = undefined;
    z.noteCreaturesChanged();
    z.refreshRoomCtx(c.roomId);
    return;
  }
  if (!free(c) || !WARREN_ROOMS.has(c.roomId)) return;
  const seen = (people(z, c.roomId).length && !allCrouched(z, c.roomId)) || z.creaturesInRoom(c.roomId).some((o) => FEARED.has(o.templateId) && !o.asleep);
  if (!seen || !chance(0.5)) return;
  tellRoom(z, c.roomId, "One of the rabbits hits the ground with a back foot. It is not loud. There are no rabbits.", "Something hits the ground with a back foot. It is not loud. After it there is nothing moving here at all.");
  z.roomSound(c.roomId, "Something thumps the ground {dir}, twice.", undefined, undefined, false, { mob: "rabbit", act: "impact" });
  z.fxPose(c.roomId, c.templateId, "thump", c.id); // before they are all gone out of the picture
  for (const r of z.nearby(c.roomId, 1).keys()) {
    if (!WARREN_ROOMS.has(r)) continue;
    let gone = false;
    for (const o of [...z.creaturesInRoom(r)]) {
      if (o.templateId !== "rabbit" || !free(o)) continue;
      const until = now + randInt(...UNDER_MS);
      o.wild = { until };
      o.aloft = until;
      gone = true;
    }
    if (!gone) continue;
    z.noteCreaturesChanged();
    if (r !== c.roomId) tellRoom(z, r, "Every rabbit here is suddenly a hole.", "There was a small sound of eating here, and now there is not.");
    z.refreshRoomCtx(r);
  }
}

// ---- the Chalk Man -------------------------------------------------------------------------------
const CHALK_STEP_MS = 14_000, CHALK_SEES_MS = 4_000, WASH_MS = 5_000, WASHED_AWAY_MS = 135 * 60_000; // not again till another night
export const WASH_SHARE = 0.12, WASHED_AT = 0.15, EYES_ODDS = 0.35, BLINDED_MISS = 0.4;
const washing = new WeakMap<Creature, number>();
/** On his hill, and not off it somewhere. */
const onHill = (z: ZoneDO): boolean => !z.world!.mobTemplates.has(CHALK_MAN) || kin(z, CHALK_MAN).some((c) => c.wild?.gone);
function hillChanged(z: ZoneDO): void { for (const r of Object.keys(ON_THE_HILL)) z.refreshRoomCtx(r); }
/** Back to being a drawing of a man. */
function liesDown(z: ZoneDO, c: Creature, seen: string, dark: string, until?: number): void {
  const from = c.roomId;
  if (seen) tellRoom(z, from, seen, dark);
  offMap(z, c);
  c.roomId = c.home ?? from;
  z.noteCreaturesChanged(c, from);
  c.hp = z.world!.mobTemplates.get(CHALK_MAN)?.max_hp ?? c.hp;
  c.grudges = [];
  c.wild = { gone: true, until };
  washing.delete(c);
  st(z).goal = undefined;
  hillChanged(z);
}
async function chalkTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (m.gone) {
    const home = c.home ?? c.roomId;
    if (!isNight(now) || now < (m.until ?? 0) || raining(z, home)) return;
    c.wild = { stepAt: now + CHALK_STEP_MS };
    st(z).trod.clear();
    onMap(z, c);
    hillChanged(z);
    z.fxPose(home, CHALK_MAN, "rise", c.id);
    return tellRoom(z, home, "The hill heaves. A shoulder of broken chalk comes up through the turf, and then a back with flints in it, and he drags himself out of the ground on his knuckles and stands up. The turf has come with him, and hangs off him like a hide. The lines he was lying in are empty.", "The ground heaves, close by, and tears. Something very heavy drags itself up out of it with a long dry crunch, and stands.");
  }
  if (c.aloft !== undefined) return;
  if (!isNight(now) && !m.stepAt) return liesDown(z, c, "", ""); // new, and it is day: he has not been up
  if (!isNight(now)) return liesDown(z, c, "The Chalk Man stops where he is, and lies back, and there is nobody there. There is a white mark on the turf, and the wind has it.", "Something lies down, close by, with a dry crunch, and there is nothing there.");
  if (raining(z, c.roomId)) {
    if (now < (washing.get(c) ?? 0)) return;
    if (!washing.has(c)) tellRoom(z, c.roomId, "The rain runs white off the Chalk Man's shoulders. He puts up a hand to it, and turns the two holes in his face on what is left of the hand.", "The rain is falling on something, close by, that hisses.");
    washing.set(c, now + WASH_MS);
    const t = z.world!.mobTemplates.get(CHALK_MAN)!;
    c.hp -= Math.max(1, Math.round(t.max_hp * WASH_SHARE));
    if (c.hp <= t.max_hp * WASHED_AT) return liesDown(z, c, "The rain takes the last of him down the slope, white as milk. There is one foot left for a moment, with five toes on it, and care taken over each.", "Something slumps, close by, and runs away downhill with the rain.", now + WASHED_AWAY_MS);
  } else washing.delete(c);
  if (!free(c)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= CHALK_SEES_MS);
  if (s) return turnOn(z, c, s, "The Chalk Man turns his gouged face to you. One fist is back behind his shoulder already, with the flints standing out of it.", `The Chalk Man goes for ${s.name}.`, "Something heavy crunches round to face you, and comes on.");
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + CHALK_STEP_MS;
  const t = st(z);
  if (!t.goal || t.goal === c.roomId || !z.world!.rooms.has(t.goal)) t.goal = pick([...DOWN_ROOMS].filter((r) => !LAIR_ROOMS.has(r) && r !== c.roomId));
  const from = c.roomId;
  await stepNear(z, c, t.goal, now);
  if (c.roomId === from) { t.goal = undefined; return; }
  const dir = z.world!.exits.get(from)?.find((e) => e.to_room === c.roomId)?.dir;
  if (dir) t.trod.set(from, dir);
  z.refreshRoomCtx(from);
}
/** Packed chalk: a heavy blow cracks it, and an edge only marks it. */
export const mult = (c: Creature, w: ItemTemplate | undefined): number =>
  c.templateId !== CHALK_MAN ? 1 : w && w.stun > 0 ? 1.4 : w && w.bleed > 0 ? 0.6 : 1;
const blinded = new WeakSet<Session>();
export const died = (s: Session): void => { blinded.delete(s); };
export const isBlinded = (s: Session): boolean => blinded.has(s);
export function landed(z: ZoneDO, c: Creature, victim: Session): void {
  if (c.templateId !== CHALK_MAN || blinded.has(victim) || !chance(EYES_ODDS)) return;
  blinded.add(victim);
  z.send(victim, "White dust comes off him where he hits you, a whole cloud of it, and it is in your eyes. You are swinging at two of everything. (wipe)", "dmgin");
  z.sendCtx(victim);
}
/** `wipe`. True when there was something in your eyes. */
export function wipes(z: ZoneDO, s: Session): boolean {
  if (!blinded.delete(s)) return false;
  z.send(s, "You stop, and wipe your eyes with the back of your wrist, and there is the world again.");
  z.roomFeed(s.roomId, `${s.name} stops to wipe their eyes.`, s.pubkey, false);
  z.sendCtx(s);
  return true;
}
// What the hill's own words say while he is off it.
const ON_THE_HILL: Record<string, [string, string]> = {
  "the-cut-figure": ["Turf has been cut away to the white chalk in long curving lines, too big to be made out from here: a bend that may be a shoulder, a row of short strokes that may be fingers. The edges are crisp. It wants scouring every few years or it closes up.",
    "There are long curving lines on the hill here, too big to be made out: a bend that may be a shoulder, a row of short strokes that may be fingers. They are trenches, cut clean, as wide as a bed, and there is nothing in them, not even chalk."],
  "the-figures-foot": ["The bottom of the great chalk figure, one bare white foot longer than a cart and team, with five toes and care taken over each.",
    "An empty trench in the shape of one bare foot, longer than a cart and team, with five toes and care taken over each."],
  "the-long-view-north": ["Beyond it the great white figure lies out on its hill, and this is the only place it can be seen from whole. It is waving. Or else it is holding up its hand for somebody to stop.",
    "Beyond it is the hill where the great white figure lies, and this is the only place it can be seen from whole. The hill is dark from top to bottom. There is nobody on it."],
};
export function roomText(z: ZoneDO, room: string, text: string): string {
  const w = ON_THE_HILL[room];
  return w && !onHill(z) ? text.replace(w[0], w[1]) : text;
}

// ---- the buzzard ------------------------------------------------------------------------------------
const LOOKS_MS = 25_000, SEES = 3;
/** The country a buzzard living in `home` looks over: the downs, the farms, or its own of the lands round the edges. */
const looksOver = (home: string, room: string): boolean => landFor("buzzard", home) ? landFor("buzzard", room) === landFor("buzzard", home) : DOWN_ROOMS.has(room);
const BUZZARDS = new Set(["oldpark", "meadows", "farms"]);
/** Something in this room worth a buzzard's while. */
function worthIt(z: ZoneDO, room: string): boolean {
  return people(z, room).some((s) => s.hp < s.maxHp * 0.5)
    || z.creaturesInRoom(room).some((c) => c.templateId === "rabbit" || c.templateId === "mountain-hare" || (!HOLLOW.has(c.templateId) && c.hp < (z.world!.mobTemplates.get(c.templateId)?.max_hp ?? 0) * 0.5));
}
function buzzardTick(z: ZoneDO, c: Creature, now: number): void {
  if (!free(c) || isNight(now) || c.awayUntil !== undefined) return;
  const m = mind(c);
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + LOOKS_MS;
  if (worthIt(z, c.roomId)) { c.walkingTo = undefined; return; }
  for (const r of z.nearby(c.roomId, SEES).keys()) {
    if (r === c.roomId || !looksOver(c.home ?? c.roomId, r) || !worthIt(z, r)) continue;
    c.walkingTo = r;
    c.nextWanderAt = Math.min(c.nextWanderAt, now);
    return;
  }
}
const hanging = (z: ZoneDO, room: string, now: number): boolean => !isNight(now) && worthIt(z, room) && z.creaturesInRoom(room).some((c) => c.templateId === "buzzard" && free(c));

// ---- the mound-keepers -------------------------------------------------------------------------------
const KEEPER_STEP_MS = 8_000;
export const GOOD_BACK_MS = 20 * 60 * 60_000; // gone out of the world this long, it is found to be back in the mound
const LOST_LOOK_MS = 60_000;
export const wants = (c: Creature): string | undefined => c.home ? GRAVE_GOODS[c.home] : undefined;
const lying = (z: ZoneDO, room: string, item: string): boolean => (z.ground.get(room) ?? []).includes(item);
const holderOf = (z: ZoneDO, item: string): Session | undefined => {
  for (const s of z.sessions.values()) if (s.hp > 0 && DOWN_ROOMS.has(s.roomId) && z.reachable(s) && !z.outOfWorld(s) && s.items.some((i) => i.itemId === item)) return s;
  return undefined;
};
function offGround(z: ZoneDO, room: string, item: string): void {
  const floor = [...(z.ground.get(room) ?? [])], i = floor.indexOf(item);
  if (i < 0) return;
  floor.splice(i, 1);
  z.ground.set(room, floor);
  z.markSimDirty();
}
function onGround(z: ZoneDO, room: string, item: string): void {
  if (!lying(z, room, item)) z.ground.set(room, [...(z.ground.get(room) ?? []), item]);
  z.markSimDirty();
}
/** Getting up, for the picture: after the room is sent with it no longer lying there. */
const rises = (z: ZoneDO, c: Creature): void => z.fxPose(c.roomId, c.templateId, "rise", c.id);
async function keeperTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const item = wants(c);
  if (!item || c.stunned || c.hp <= 0) return;
  if (openMounds.takes(z, c)) return openMounds.walks(z, c, now);
  const m = mind(c), home = c.home!;
  // Put down in front of him, it is what he came for, and the rest is over.
  if (c.roomId !== home && !m.has && lying(z, c.roomId, item)) {
    offGround(z, c.roomId, item);
    m.has = true;
    for (const s of z.sessions.values()) if (s.target === c.id) s.target = null;
    c.target = null;
    c.grudges = [];
    m.stepAt = now + KEEPER_STEP_MS;
    tellRoom(z, c.roomId, `${Name(z, c)} bends down, all in one piece, and picks up ${z.world!.itemTemplates.get(item)?.name ?? "it"}. He does not look at you again.`, "Somebody bends down, close by, all in one piece, and picks something up off the ground. He does not come any nearer.");
    z.refreshRoomCtx(c.roomId);
    return;
  }
  if (c.target) { m.up = true; return; }
  const abroad = isNight(now) || c.templateId === "black-mound-keeper";
  const holder = !m.has && abroad ? holderOf(z, item) : undefined;
  const dropped = !m.has && !holder && abroad && !lying(z, home, item) ? [...DOWN_ROOMS].find((r) => lying(z, r, item)) : undefined;
  if (holder && holder.roomId === c.roomId) {
    if (now - (holder.movedAt ?? 0) < 1_500) return;
    if (!m.up) tellRoom(z, c.roomId, `${Name(z, c)} gets up off one knee. Earth runs off him.`, "Earth runs off something, close by, as it gets up.");
    const wasUp = m.up; // on his feet already, if he has walked here for it
    m.up = true;
    return turnOn(z, c, holder, `${Name(z, c)} holds out both hands for what you have, and does not wait.`, `${Name(z, c)} goes for ${holder.name}.`, "Hands feel along your arm for what you have, and do not wait."), wasUp ? undefined : rises(z, c);
  }
  const to = holder?.roomId ?? dropped ?? (c.roomId !== home ? home : undefined);
  if (!to) { // home, and nothing to go for
    if (m.has) {
      m.has = m.up = undefined;
      onGround(z, home, item);
      tellRoom(z, home, `${Name(z, c)} puts it back where it was, lies down beside it, and folds his hands.`, "Something is set down, close by, with care, and somebody lies down beside it.");
      z.refreshRoomCtx(home);
    } else if (m.up) {
      m.up = undefined; // before the room is sent: he is drawn lying down
      tellRoom(z, home, `${Name(z, c)} lies down on his back and folds his hands.`, "Somebody lies down, close by, and is quiet.");
      z.refreshRoomCtx(home);
    }
    m.up = undefined;
    return;
  }
  if (!m.up) {
    m.up = true;
    m.stepAt = now + KEEPER_STEP_MS;
    tellRoom(z, c.roomId, `${Name(z, c)} gets up off one knee. Earth runs off him. He feels about beside him with one hand, and it is not there.`, "Earth runs off something, close by, as it gets up. A hand pats about on the ground.");
    if (holder) z.send(holder, "Back the way you came, something that has been lying down for a very long time has got up.", "evt");
    z.refreshRoomCtx(c.roomId);
    rises(z, c);
    return;
  }
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + KEEPER_STEP_MS;
  await stepNear(z, c, to, now);
}
/** What has gone out of the world altogether, sold or sealed or carried off, is back in time. */
function goodsReturn(z: ZoneDO, now: number): void {
  const s = st(z);
  if (now - s.lostAt < LOST_LOOK_MS || !z.events) return;
  s.lostAt = now;
  let lost: Record<string, number> = {};
  try { lost = JSON.parse(z.events.get("mounds")?.data ?? "{}"); } catch { /* begin again */ }
  const before = JSON.stringify(lost), about = new Set<string>();
  const goods = new Set(Object.values(GRAVE_GOODS));
  for (const floor of z.ground.values()) for (const id of floor) if (goods.has(id)) about.add(id);
  for (const p of z.sessions.values()) for (const i of p.items) if (goods.has(i.itemId)) about.add(i.itemId);
  for (const c of z.creatures.values()) if (KEEPER.has(c.templateId) && c.wild?.has) about.add(wants(c)!);
  for (const [room, id] of Object.entries(GRAVE_GOODS)) {
    if (!z.world!.rooms.has(room)) continue;
    if (about.has(id)) { delete lost[id]; continue; }
    lost[id] ??= now;
    if (now - lost[id]! < GOOD_BACK_MS || people(z, room).length) continue;
    delete lost[id];
    onGround(z, room, id);
  }
  if (JSON.stringify(lost) === before) return;
  z.events.set("mounds", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(lost) });
  z.markSimDirty();
}

// ---- the grey dam ---------------------------------------------------------------------------------------
const PAIR_MS = 10_000, PAIR_REACH = 14;
async function damTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (free(c)) {
    if (c.home && c.roomId !== c.home) {
      const m = mind(c);
      if (now >= (m.stepAt ?? 0)) { m.stepAt = now + 7_000; await stepNear(z, c, c.home, now); }
      return;
    }
    const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= 1_000);
    if (s) turnOn(z, c, s, "The grey dam gets up. It takes her some time. Then she comes straight at you, and does not go round.", `The grey dam goes for ${s.name}.`, "Something heavy gets up. It takes some time over it. Then it comes straight at you."), rises(z, c);
  } else c.asleep = false;
  const t = st(z);
  if (now - t.pairAt < PAIR_MS) return;
  t.pairAt = now;
  const [a, b] = [...z.creatures.values()].filter((h) => HOUND.has(h.templateId) && h.hp > 0 && DOWN_ROOMS.has(h.home ?? h.roomId)).sort((x, y) => (x.id < y.id ? -1 : 1));
  if (!a || !b || !free(b) || b.chase || b.gaze) return;
  if (a.roomId !== b.roomId) {
    if (!a.asleep && a.aloft === undefined && z.roomDist(a.roomId, b.roomId) <= PAIR_REACH) await stepNear(z, b, a.roomId, now);
    return;
  }
  const s = a.target ? z.sessions.get(a.target) : undefined;
  if (s && s.roomId === b.roomId && s.hp > 0) turnOn(z, b, s, "The other hound comes in from the other side.", `A second hound goes for ${s.name}.`, "Paws come round you on the other side. There are two of them.");
}

// ---- all of them ------------------------------------------------------------------------------------------
export const isKeeper = (id: string): boolean => KEEPER.has(id);
export function holds(c: Creature): boolean { return KEEPER.has(c.templateId) || c.templateId === GREY_DAM || c.templateId === CHALK_MAN; }
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (KEEPER.has(c.templateId)) return keeperTick(z, c, now);
  switch (c.templateId) {
    case PONY: return ponyTick(z, c, now);
    case "rabbit": return rabbitTick(z, c, now);
    case CHALK_MAN: return chalkTick(z, c, now);
    case "buzzard": return buzzardTick(z, c, now);
    case GREY_DAM: return damTick(z, c, now);
  }
}
export async function beat(z: ZoneDO, now: number): Promise<void> {
  const s = st(z);
  if (s.run && now >= s.run.at) { const r = s.run; s.run = undefined; await stampede(z, r, now); }
  goodsReturn(z, now);
}
export function tell(z: ZoneDO, c: Creature): string | null {
  if (c.templateId === CHALK_MAN && !c.target) return "standing with his great arms hanging, and the turf on his shoulders like a hide";
  if (!KEEPER.has(c.templateId) || c.target) return null;
  const tonight = openMounds.tell(z, c);
  if (tonight) return tonight;
  if (c.wild?.has) return "carrying something against his chest in both hands, going home";
  if (c.wild?.up || c.roomId !== c.home) return "on his feet, with his hands held out in front of him";
  const item = wants(c);
  return item && !lying(z, c.roomId, item) ? "laid out on his back, with his hands folded round the shape of something that is not there" : KEEPER_LIES[c.templateId] ?? null;
}
/** Laid out in its mound, or lying in her lair till somebody comes far enough in (wild-places.posed). */
export function posed(z: ZoneDO, c: Creature): string | null {
  if (c.target || c.roomId !== c.home) return null;
  if (c.templateId === GREY_DAM) return eatingShown(z, c) ? null : "rest"; // head down in a meal, she is drawn at it
  return KEEPER.has(c.templateId) && !c.wild?.up && !c.wild?.has && !openMounds.tell(z, c) ? "lie-in-state" : null;
}
export function lookLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  const went = st(z).trod.get(room), trod = went ? [`A man's bare footprints go ${went}, a long pace apart, and in each of them the grass is gone and the chalk is white.`] : [];
  if (!DOWN_ROOMS.has(room) && !BUZZARDS.has(landFor("buzzard", room))) return trod;
  const dirs = (z.world!.exits.get(room) ?? []).filter((e) => hanging(z, e.to_room, now)).map((e) => e.dir);
  return [...trod, ...openMounds.lookLines(z, room), ...(dirs.length ? [`A buzzard hangs in the air ${dirs.join(" and ")}, over something.`] : [])];
}
/** Killed on his way home with it, he drops it. */
export function fell(z: ZoneDO, c: Creature): void {
  if (!KEEPER.has(c.templateId) || !c.wild?.has) return;
  const item = wants(c);
  if (item) { onGround(z, c.roomId, item); z.stampFresh(c.roomId, item); }
}
