// WHAT THE LANDS ROUND THE EDGES DO TO YOU (2026-12-26; new-countries-plan.md). Called only
// through wild-places.ts, and once by ai.ts for whoever comes at a stranger on sight.
//   the Walled Hill   its robbers want no reason. The Waller fights from behind the men he has
//                     with him, and whistles for more when he is hurt; alone, he comes himself
//   the Black Tarns   a lace-picker keeps pace with whoever walks the bank, from under the
//                     water. Stand still, and it ties your boots together. Go on your toes and
//                     it does not know
//   the Stones        its dead have nothing to keep but the place. The Stander is one of the
//                     stones till somebody has stood there long enough. Then it comes down, at
//                     one, or with a leg round at everybody, if there is more than one
import { healCreature } from "./creature-health";
import { notOut } from "./legendary";
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { randInt } from "./rng";
import { hpLabel } from "./util";
import { allCrouched } from "./ai";
import { FAR_LANDS, landOf, robber } from "./north-far";
import { KEEPERS } from "./places-life";
import { CREATURE_HEAL_PER_MIN } from "./zone-data";
import { LACE_PICKER, STANDER, STONE_ROOMS, TARN_ROOMS, WALLER } from "./far-life";
import { free, kin, mind, Name, offMap, onMap, people, rush, stepNear, tellRoom, turnOn, waysOut } from "./wild-step";

const HILL = new Set(FAR_LANDS.walledhill!), ROBS = new Set(["footpad", "cutthroat", "wayman"]), BAND = new Set([...ROBS, "reiver"]); // the wayman is a footpad's rare blood
const NOTICE_MS = 1_500, STEP_MS: [number, number] = [9_000, 16_000];
const home = (c: Creature): string => landOf(c.home ?? c.roomId);

/** They need no reason, and it is dark or it is day. The ordinary way for a creature that hunts people (ai.ts). */
export const onSight = (c: Creature): boolean => ROBS.has(c.templateId) && home(c) === "walledhill" && HILL.has(c.roomId);
/** One of the Stones' own dead, with no goods of his own to lie down beside. */
export const stonesDead = (c: Creature): boolean => KEEPERS.includes(c.templateId) && home(c) === "stones";

const max = (z: ZoneDO, c: Creature): number => z.world!.mobTemplates.get(c.templateId)?.max_hp ?? c.hp;
/** Out of sight the world's own healing passes it by (zone.ts), so it heals here at everybody's pace. */
const healed = new WeakMap<Creature, number>();
function heals(z: ZoneDO, c: Creature, now: number): void {
  const at = healed.get(c);
  healed.set(c, now);
  c.bleedTicks = 0;
  if (at !== undefined && now > at) {
    const limit = max(z, c);
    if (c.hp < limit) healCreature(c, limit, CREATURE_HEAL_PER_MIN * (now - at) / 60_000);
  }
}
async function goesHome(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (!c.home || c.roomId === c.home || now < (m.stepAt ?? 0)) return;
  m.stepAt = now + randInt(...STEP_MS);
  await stepNear(z, c, c.home, now);
}

// ---- the Walled Hill ------------------------------------------------------------------------------
async function robberTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!free(c)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) return turnOn(z, c, s, `${Name(z, c)} drops off the wall behind you, and has the way out already.`, `${Name(z, c)} drops off the wall and goes for ${s.name}.`, "Somebody drops off a wall behind you, and comes on.");
  await goesHome(z, c, now);
}
export const WHISTLES_AT = 0.5, WHISTLE_REACH = 4;
const band = (z: ZoneDO, room: string): Creature[] => z.creaturesInRoom(room).filter((c) => BAND.has(c.templateId) && c.hp > 0 && home(c) === "walledhill");
const whistled = new WeakSet<Creature>();
async function wallerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const v = c.target ? z.sessions.get(c.target) : undefined;
  if (v && v.roomId === c.roomId && v.hp > 0) {
    if (c.hp >= max(z, c) * WHISTLES_AT) { whistled.delete(c); return; }
    if (whistled.has(c) || c.stunned) return;
    whistled.add(c); // the once, till he is well again
    const near = [...z.nearby(c.roomId, WHISTLE_REACH).keys()].filter((r) => r !== c.roomId && HILL.has(r)).flatMap((r) => band(z, r).filter(free)).slice(0, 2);
    tellRoom(z, c.roomId, "The Waller puts two fingers in his mouth, and whistles, twice.", "Somebody whistles, twice, right beside you.", undefined, "sfx-whistle");
    z.fxPose(c.roomId, c.templateId, "whistle", c.id);
    z.roomSound(c.roomId, "Somebody whistles, twice, {dir}.", undefined, undefined, true, { mob: c.templateId, act: "whistle" });
    for (const b of near) {
      rush(z, b, c.roomId, now);
      turnOn(z, b, v, `${Name(z, b)} comes over the wall.`, `${Name(z, b)} comes over the wall and goes for ${v.name}.`, "Somebody comes over the wall, and at you.");
    }
    return;
  }
  if (!free(c)) return;
  if (c.hp >= max(z, c)) whistled.delete(c);
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) return turnOn(z, c, s, "The Waller sets down the stone he was holding, and draws the long hammer out of his belt. He looks at you to see where you would go.", `The Waller draws the long hammer out of his belt, and goes for ${s.name}.`, "Somebody sets down a stone, close by, and picks up something heavier.");
  await goesHome(z, c, now);
}
/** With men of his in front of him he throws from the back, and it is lighter. Alone, he is not holding back. */
export const WITH_MEN = 0.7, ALONE = 1.2;
export const wallerBlow = (z: ZoneDO, c: Creature): number => c.templateId !== WALLER ? 1 : band(z, c.roomId).some((b) => !!b.target) ? WITH_MEN : ALONE;

// ---- the lace-pickers ----------------------------------------------------------------------------
export const TIES_MS = 9_000, FALLS_MS = 6_000;
const FOLLOWS = 3, SWIMS_MS = 5_000, AGAIN_MS = 90_000, OUT_MS = 20_000;
const shod = (z: ZoneDO, s: Session): boolean => !!z.equippedItem(s, "feet");
const tied = new WeakMap<Session, { by: string; room: string }>();
const under = (z: ZoneDO, c: Creature, until: number): void => { offMap(z, c); c.wild = { until, stepAt: Date.now() + SWIMS_MS }; };
async function pickerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (c.aloft === undefined) {
    if (!m.up) return under(z, c, 0); // where it lives
    if (c.target) { m.until = now + OUT_MS; return; }
    if (now < (m.until ?? 0) || !free(c)) return;
    tellRoom(z, c.roomId, "The lace-picker goes back into the water, and goes on going back into it for some time.", "Something long slides into water, close by, and there is a good deal of it.");
    return under(z, c, now + AGAIN_MS);
  }
  heals(z, c, now);
  const mine = [...z.sessions.values()].find((s) => tied.get(s)?.by === c.id);
  if (mine) {
    if (mine.hp > 0 && mine.roomId === tied.get(mine)!.room && z.reachable(mine)) {
      if (now >= (m.until ?? 0)) await comesOut(z, c, mine, shod(z, mine) ? "Your feet go from under you, both together. Your laces are in one knot, and there is a hand on it. The rest comes up out of the water after the hand." : "Your feet go from under you, both together. There is a hand round each ankle, and the fingers meet. The rest comes up out of the water after the hands.", "Your feet go from under you, both together, and something wet has hold of them.");
      return;
    }
    tied.delete(mine);
  }
  if (now < (m.until ?? 0) || c.hp < max(z, c) * 0.5) return;
  const here = allCrouched(z, c.roomId) ? undefined : people(z, c.roomId).find((p) => !tied.has(p) && !p.target && now - (p.movedAt ?? 0) >= TIES_MS);
  if (here) {
    tied.set(here, { by: c.id, room: c.roomId });
    m.until = now + FALLS_MS;
    return z.send(here, z.litFor(here) ? "There is a line of bubbles against the bank, and it has stopped where you have." : "Something is touching your boot. It is very light, and there is more than one of it.", "evt");
  }
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + SWIMS_MS;
  let to = c.home ?? c.roomId, d = FOLLOWS + 1;
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || s.pose === "crouch" || !TARN_ROOMS.has(s.roomId) || !z.reachable(s) || z.outOfWorld(s)) continue;
    const n = z.roomDist(c.roomId, s.roomId);
    if (n < d) { d = n; to = s.roomId; }
  }
  if (to === c.roomId) return;
  const on = waysOut(z, c.roomId).filter((r) => TARN_ROOMS.has(r)).sort((a, b) => z.roomDist(a, to) - z.roomDist(b, to))[0];
  if (!on || z.roomDist(on, to) >= z.roomDist(c.roomId, to)) return;
  rush(z, c, on, now); // under the water: nobody sees it go
  if (d <= FOLLOWS && people(z, on).length) tellRoom(z, on, "A line of bubbles comes along under the bank, at a walking pace.", "Something small breaks on the water, again and again, coming along the bank.");
}
async function comesOut(z: ZoneDO, c: Creature, s: Session, line: string, dark: string): Promise<void> {
  tied.delete(s);
  onMap(z, c);
  healed.delete(c);
  c.wild = { up: true, until: Date.now() + OUT_MS };
  s.stunned = true;
  s.resting = false;
  turnOn(z, c, s, line, `${s.name} goes down flat, and something black comes up out of the water, a long way of it.`, dark);
  z.fxPose(c.roomId, c.templateId, "come-up", c.id);
}
/** A step, with your laces in one knot. True: you are on your face, and it has come up. */
export function trips(z: ZoneDO, s: Session): boolean {
  const t = tied.get(s);
  if (!t) return false;
  const c = z.creatures.get(t.by);
  tied.delete(s);
  if (!c || c.hp <= 0 || c.roomId !== s.roomId || t.room !== s.roomId || c.aloft === undefined) return false;
  void comesOut(z, c, s, `You take a step, and only one foot comes, and it brings the other. You go down flat. ${shod(z, s) ? "Your laces are in one knot." : "There is a hand round each ankle."} Something long and black is coming up over the bank to see what it has.`, "You take a step, and only one foot comes, and it brings the other. You go down flat. Something wet is coming up over the bank.");
  return true;
}
export const died = (s: Session): void => { tied.delete(s); };

// ---- the Standing Stones ---------------------------------------------------------------------------
async function deadTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (c.target) { m.up = true; return; }
  if (!free(c)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) {
    m.up = true;
    return turnOn(z, c, s, `${Name(z, c)} gets up out of the turf, and there was no mound there. He puts both hands out, to turn you round.`, `${Name(z, c)} gets up out of the turf, and goes for ${s.name}.`, "Earth runs off something, close by, as it gets up. Two hands find your shoulders, and push.");
  }
  if (c.roomId !== c.home) return goesHome(z, c, now);
  if (!m.up) return;
  m.up = undefined;
  tellRoom(z, c.roomId, `${Name(z, c)} lies down on his back in the grass, and folds his hands.`, "Somebody lies down, close by, and is quiet.");
  z.refreshRoomCtx(c.roomId);
}
export const WAKES_MS = 7_000, SWEEP_SHARE = 0.18;
const STANDS_MS: [number, number] = [4 * 60_000, 9 * 60_000], SWEEP_MS = 12_000;
const seenOff = new WeakMap<Creature, number>();
async function standerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (c.aloft !== undefined) { // one more of the stones
    heals(z, c, now);
    const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= WAKES_MS);
    if (s) {
      onMap(z, c);
      healed.delete(c);
      c.wild = { up: true, stepAt: now + SWEEP_MS };
      turnOn(z, c, s, "One of the stones bends down to look at you.", `One of the stones bends down to look at ${s.name}.`, "Something very tall leans over you. You can feel the air move out of its way.");
      z.fxPose(c.roomId, c.templateId, "come-down", c.id);
      return;
    }
    if (now < (m.stepAt ?? 0) || people(z, c.roomId).length) return;
    m.stepAt = now + randInt(...STANDS_MS); // it is never in the same place when you come back
    const on = waysOut(z, c.roomId).filter((r) => STONE_ROOMS.has(r) && !people(z, r).length);
    if (on.length) rush(z, c, on[randInt(0, on.length - 1)]!, now);
    return;
  }
  if (!m.up) { offMap(z, c); c.wild = { stepAt: now + randInt(...STANDS_MS) }; return; }
  const about = people(z, c.roomId);
  if (c.target && about.length) {
    seenOff.delete(c);
    if (c.stunned || about.length < 2 || now < (m.stepAt ?? 0)) return;
    m.stepAt = now + SWEEP_MS;
    return sweep(z, c, about);
  }
  if (!free(c)) return;
  const s = about.find((p) => now - (p.movedAt ?? 0) >= NOTICE_MS);
  if (s) return turnOn(z, c, s, "The Stander turns its head, and has you with the other eye.", `The Stander goes for ${s.name}.`, "Something very tall turns round, slowly, over your head.");
  const since = seenOff.get(c);
  if (since === undefined) { seenOff.set(c, now); return; }
  if (now - since < 15_000) return;
  seenOff.delete(c);
  offMap(z, c);
  c.wild = { stepAt: now + randInt(...STANDS_MS) };
}
/** More than one of you, and it uses the leg. */
async function sweep(z: ZoneDO, c: Creature, about: Session[]): Promise<void> {
  const t = z.world!.mobTemplates.get(STANDER)!;
  tellRoom(z, c.roomId, "The Stander lifts one leg, as if to scratch, and brings it round through everybody.", "Something as thick as a gatepost comes round, low, through everybody.");
  z.fxPose(c.roomId, c.templateId, "sweep", c.id);
  for (const s of about) {
    const dmg = Math.max(1, Math.round(s.maxHp * SWEEP_SHARE) - Math.floor(z.equippedArmor(s) / 3));
    s.hp -= dmg;
    notOut(z, s);
    s.resting = false;
    if (s.hp <= 0) { await z.onPlayerDeath(s, t); continue; }
    z.send(s, `It takes you across the thighs, for ${dmg}. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin");
    z.sendStatus(s);
  }
}

// ---- all of them -------------------------------------------------------------------------------------
const MAY = new Set([LACE_PICKER, STANDER, WALLER, "reiver", ...KEEPERS]); // asked of everything the north has, every beat
export const mayTick = (id: string): boolean => MAY.has(id);
/** True: it is one of these, and nobody else need see to it. */
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<boolean> {
  if (c.templateId === LACE_PICKER) await pickerTick(z, c, now);
  else if (c.templateId === STANDER) await standerTick(z, c, now);
  else if (c.templateId === WALLER) await wallerTick(z, c, now);
  else if (robber(c)) await robberTick(z, c, now);
  else if (stonesDead(c)) await deadTick(z, c, now);
  else return false;
  return true;
}
export const holds = (c: Creature): boolean => c.templateId === LACE_PICKER || c.templateId === STANDER || c.templateId === WALLER;
export function tell(c: Creature): string | null {
  if (c.target) return null;
  if (c.templateId === WALLER) return "standing with a stone in his two hands, turning it over";
  if (robber(c)) return "standing quite still, with his head on one side, listening";
  if (stonesDead(c)) return c.wild?.up || c.roomId !== c.home ? "on his feet, with his hands held out in front of him" : "laid out on his back in the short grass, with his hands folded";
  return null;
}
export const posed = (c: Creature): string | null => stonesDead(c) && !c.target && c.roomId === c.home && !c.wild?.up ? "lie-in-state" : c.target ? null : c.templateId === WALLER ? "weigh-a-stone" : c.templateId === LACE_PICKER ? "untie" : null;
export const lookLines = (z: ZoneDO, room: string): string[] => STONE_ROOMS.has(room) && kin(z, STANDER).some((c) => c.roomId === room && c.aloft !== undefined && c.hp > 0)
  ? ["There is one more stone here than you had counted, narrow, and very upright."] : [];
