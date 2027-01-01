// THE MEN STILL CUTTING STONE FOR GODLEAVE (2026-12-22; new-countries-plan.md, "How they act").
//   haulers         threes, harnessed to a stone, up and down the stone's way. All three standing,
//                   they pull you off your feet. One that falls is dead weight on the rest:
//                   they hit less, and they go nowhere. A head hauler cuts himself free
//   bench-men       drop stones on whoever is under their ledge. From below only a throw
//                   answers, or something long enough to hook one down by the leg
//   candle-eaters   come to a light, and eat it out of your hand. In the dark they cannot find you
//                   until you hit them
//   Quarry Master   puts your light out first. Keeps by the props: a heavy blow that goes wide
//                   of him takes one down, and with the last of them down so is the roof
import type { ZoneDO } from "./zone";
import { notOut } from "./legendary";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem, ItemTemplate, MobTemplate } from "./world";
import { hasTrait } from "./world";
import { chance, pick, randInt } from "./rng";
import { hpLabel } from "./util";
import { nameMatches } from "./zone-util";
import { COMBAT_ROUND_MS } from "./zone-data";
import { takeLight } from "./cave";
import { dust } from "./cough";
import { QUARRY_MINE } from "./north-places";
import { BENCH_MAN, CANDLE_EATER, HAUL, HAULERS, MASTERS_FACE, QUARRY_MASTER, UNDER_LEDGE } from "./works-life";
import { free, kin, mind, Name, people, rush, stepNear, tellRoom, turnOn } from "./wild-step";

type Weapon = { carried: CarriedItem; tmpl: ItemTemplate } | null;
const HAULER = new Set(HAULERS);

// ---- the gangs ---------------------------------------------------------------------------------
const GANG = 3, IN_THE_WAY_MS = 8_000;
const HAUL_MS: [number, number] = [25_000, 40_000], END_MS: [number, number] = [60_000, 120_000];
export const ROPE_ODDS = 0.25, DEAD_WEIGHT = 0.35; // off your feet; blows lost for each man down
const gangOf = (z: ZoneDO, home?: string): Creature[] => home ? kin(z, HAULER).filter((c) => c.home === home).sort((a, b) => (a.id < b.id ? -1 : 1)) : [];
async function haulerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const gang = gangOf(z, c.home), here = gang.filter((g) => g.roomId === c.roomId);
  if (free(c)) {
    const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= IN_THE_WAY_MS);
    if (s) {
      for (const g of here) if (g !== c && free(g)) g.target = s.pubkey;
      return turnOn(z, c, s, here.length > 1 ? "You are standing where the stone goes. The haulers do not go round things. They lean, all together, and come on." : "The hauler looks at you, and at the stone, and it is you that will have to move.", `The haulers come on, over ${s.name}.`, "Men breathe out, all together, right in front of you, and come on.");
    }
  }
  if (gang[0] !== c || gang.some((g) => !free(g))) return; // the first man moves them
  const m = mind(c);
  if (now < (m.stepAt ?? 0)) return;
  if (gang.length < GANG) { m.stepAt = now + 10_000; return; } // harnessed to a dead weight
  const behind = gang.filter((g) => g.roomId !== c.roomId);
  if (behind.length) { m.stepAt = now + 6_000; for (const g of behind) await stepNear(z, g, c.roomId, now); return; }
  const at = HAUL.indexOf(c.roomId), last = HAUL.length - 1;
  if (at < 0) { m.stepAt = now + 6_000; for (const g of gang) await stepNear(z, g, c.home!, now); return; }
  if ((at === last && !m.back) || (at === 0 && m.back !== false)) { m.back = at === last; m.stepAt = now + randInt(...END_MS); return; }
  const to = HAUL[at + (m.back ? -1 : 1)]!;
  m.stepAt = now + randInt(...HAUL_MS);
  tellRoom(z, c.roomId, "The haulers lean into the harness. For a while nothing happens, and then the stone does.", "Men breathe out, all together, and something very heavy grinds along the ground.");
  z.roomSound(c.roomId, "Stone grinds over stone {dir}.", undefined, undefined, false, { mob: "hauler", act: "impact" });
  for (const g of gang) await stepNear(z, g, to, now);
}
/** How many of his gang are standing here with him, himself included. */
const pulling = (z: ZoneDO, c: Creature): number => gangOf(z, c.home).filter((g) => g.roomId === c.roomId).length;

// ---- the ledges ----------------------------------------------------------------------------------
const DROP_MS: [number, number] = [7_000, 10_000];
export const DROP_MISS = 0.45, HOOK_ODDS = 0.5;
const isBench = (c: Creature): boolean => c.templateId === BENCH_MAN && c.hp > 0;
async function benchTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (!free(c)) return;
  const m = mind(c), ledge = UNDER_LEDGE[c.roomId];
  if (!ledge) { // he has been got down, and is a long time getting back
    const s = people(z, c.roomId)[0];
    if (s) return turnOn(z, c, s, "The bench-man picks up a stone, there being plenty.", `The bench-man goes for ${s.name}.`, "Somebody near you picks a stone up off the floor.");
    if (now < (m.stepAt ?? 0) || !c.home) return;
    m.stepAt = now + 9_000;
    return stepNear(z, c, c.home, now);
  }
  const by = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= 1_500);
  if (by) return turnOn(z, c, by, "The bench-man stands up off his heels with a stone in his hand. He has not had anybody up here before.", `The bench-man goes for ${by.name}.`, "Nailed boots scrape on the rock beside you. Somebody has stood up.");
  const under = ledge.flatMap((r) => people(z, r));
  if (!under.length) { m.stepAt = undefined; return; }
  if (m.stepAt === undefined) { m.stepAt = now + randInt(3_000, 5_000); for (const r of ledge) if (people(z, r).length) tellRoom(z, r, "Grit trickles down the rock. Somebody is up on the ledge, on his heels, choosing.", "Grit trickles down the rock, close by. There is somebody above you."); return; }
  if (now < m.stepAt) return;
  m.stepAt = now + randInt(...DROP_MS);
  z.fxPose(c.roomId, c.templateId, "let-it-go", c.id);
  const s = pick(under), t = z.world!.mobTemplates.get(BENCH_MAN)!;
  if (chance(DROP_MISS)) {
    z.roomFeed(s.roomId, "A stone comes down off the ledge and goes to pieces on the floor, very loudly.", undefined, false);
    return z.creatureNoise(s.roomId);
  }
  const dmg = Math.max(1, randInt(t.dmg_min, t.dmg_max) - Math.floor(z.equippedArmor(s) / 4));
  s.hp -= dmg;
  notOut(z, s);
  s.resting = false;
  if (s.hp <= 0) { z.send(s, "You hear it, and look up, which is the wrong thing to do.", "dmgin big"); await z.onPlayerDeath(s, t); return; }
  z.send(s, `A stone comes down off the ledge and hits you, for ${dmg}. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin");
  tellRoom(z, s.roomId, `A stone off the ledge hits ${s.name}.`, "A stone comes down off the rock, and it does not hit the floor. Somebody grunts.", s.pubkey);
  z.sendStatus(s);
}
/** The man on the ledge over this room, by whatever you called him. */
export function above(z: ZoneDO, room: string, arg: string): Creature | null {
  for (const [ledge, under] of Object.entries(UNDER_LEDGE)) {
    if (!under.includes(room)) continue;
    const c = z.creaturesInRoom(ledge).find(isBench);
    if (c && nameMatches(z.world!.mobTemplates.get(BENCH_MAN)!.name, arg)) return c;
  }
  return null;
}
const hooked = new WeakMap<Session, number>();
/** `attack the bench-man` from the floor: only something long will do, and it brings him down to you. */
export function hooks(z: ZoneDO, s: Session, c: Creature, now = Date.now()): void {
  const w = z.equippedItem(s, "weapon");
  if (!w || !hasTrait(w.tmpl, "reach")) return z.send(s, "He is up on the ledge, and you are not. You could throw something.");
  if (now - (hooked.get(s) ?? 0) < COMBAT_ROUND_MS) return z.send(s, "You are still bringing the head of it round.");
  hooked.set(s, now);
  if (!chance(HOOK_ODDS)) return z.send(s, `You reach up along the rock with ${w.tmpl.name} and feel about for a leg. He stands on one foot, and then on the other.`);
  const fall = randInt(4, 8);
  tellRoom(z, c.roomId, "The bench-man goes over the edge, looking surprised.", "Somebody goes over the edge.");
  rush(z, c, s.roomId, now);
  c.hp = Math.max(1, c.hp - fall);
  c.stunned = true;
  c.target = s.pubkey;
  s.target = c.id;
  z.send(s, `You get the head of ${w.tmpl.name} behind his knee, and pull. He comes down past you in a shower of small stones, for ${fall}.`, "dmgout");
  tellRoom(z, s.roomId, `${s.name} hooks a man down off the ledge.`, "Somebody comes down off the rock, close by, in a shower of small stones.", s.pubkey);
  z.refreshRoomCtx(s.roomId);
}
/** A stone from below: he is hit, and he stays where he is. */
export function thrownUp(z: ZoneDO, s: Session, c: Creature): void {
  if (c.templateId !== BENCH_MAN || c.roomId === s.roomId) return;
  c.target = null;
  if (s.target === c.id) s.target = null;
}

// ---- the candle-eaters ------------------------------------------------------------------------------
export const EATS_ODDS = 0.5, CHEWS_MS = 60_000;
const LIGHT_REACH = 4, EATER_STEP_MS = 6_000, EATER_SURE_MS = 2_000, LOST_MS = 12_000;
const MINE = new Set(QUARRY_MINE), lost = new WeakMap<Creature, number>();
const FEELS_MS = 3 * COMBAT_ROUND_MS, struck = new WeakMap<Creature, { by: string; at: number }>(); // a blow tells it where you are, for as long as this
const lit = (z: ZoneDO, s: Session): boolean => z.carriesLight(s);
const findable = (z: ZoneDO, c: Creature): boolean => { const s = c.target ? z.sessions.get(c.target) : undefined; const b = struck.get(c); return !!s && (lit(z, s) || z.roomLit(c.roomId) || (b?.by === s.pubkey && Date.now() - b.at < FEELS_MS)); };
/** Hit it, and it knows where you are, light or no light; and it does not sit there chewing. */
export function hurt(z: ZoneDO, c: Creature, by?: { s: Session }): void {
  if (c.templateId !== CANDLE_EATER || c.hp <= 0 || !by) return;
  struck.set(c, { by: by.s.pubkey, at: Date.now() });
  lost.delete(c);
  if (!c.wild?.has) return;
  c.wild = {};
  c.target = by.s.pubkey;
  tellRoom(z, c.roomId, "The candle-eater swallows what it has, all at once, and gets up.", "Something swallows, all at once, and gets up.");
  z.refreshRoomCtx(c.roomId);
}
async function eaterTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (m.has) { // it has somebody's light in its mouth
    if (now < (m.until ?? 0)) return;
    m.has = undefined;
    m.until = undefined;
    tellRoom(z, c.roomId, "The candle-eater swallows, and lifts its face, and begins to feel about for some more.", "Something swallows, close by, and snuffs the air.");
    return;
  }
  if (c.stunned || c.hp <= 0) return;
  const here = people(z, c.roomId).filter((p) => lit(z, p) && now - (p.movedAt ?? 0) >= EATER_SURE_MS);
  if (c.target) {
    if (findable(z, c)) { lost.delete(c); return; }
    if (here[0]) { lost.delete(c); return turnOn(z, c, here[0], "The candle-eater swings its face round to you, and to what you have in your hand.", `The candle-eater goes for ${here[0].name}.`, "Something snuffs, and swings round toward you."); }
    const since = lost.get(c);
    if (since === undefined) { lost.set(c, now); return tellRoom(z, c.roomId, "The candle-eater stops. It pats the air on one side of you, and then on the other.", "Whatever it was has stopped. Hands pat about on the rock, on one side of you and then the other."); }
    if (now - since < LOST_MS) return;
    lost.delete(c);
    c.target = null;
    c.grudges = [];
    return tellRoom(z, c.roomId, "The candle-eater gives it up, and turns its face to the wall.", "The snuffing goes off along the wall.");
  }
  if (!free(c)) return;
  if (here[0]) return turnOn(z, c, here[0], "Something pale comes along the wall with its hands out and its mouth open, straight at your light.", `The candle-eater goes for ${here[0].name}, and for the light.`, "Big hands come patting along the wall toward you.");
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + EATER_STEP_MS;
  let to: string | undefined, near = LIGHT_REACH + 1;
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || s.roomId === c.roomId || !MINE.has(s.roomId) || s.roomId === MASTERS_FACE || !lit(z, s) || !z.reachable(s) || z.outOfWorld(s)) continue;
    const d = z.roomDist(c.roomId, s.roomId);
    if (d < near) { near = d; to = s.roomId; }
  }
  if (to) await stepNear(z, c, to, now);
}
/** It has got to you: and what it was after was never you. */
function eats(z: ZoneDO, c: Creature, tmpl: MobTemplate, s: Session, now: number): void {
  if (!chance(EATS_ODDS) || !takeLight(z, s, tmpl, true, {
    torch: "It gets both hands round the torch, and puts the whole burning end of it in its mouth, and shuts it.",
    lantern: "It gets its mouth over the lantern and sucks, and the flame lies down flat and goes out.",
  })) return;
  c.hunger = 0;
  c.wild = { has: true, until: now + CHEWS_MS };
  c.target = null;
  c.grudges = [];
  for (const p of z.sessions.values()) if (p.target === c.id) p.target = null;
  z.markSimDirty();
  tellRoom(z, c.roomId, `The candle-eater eats ${s.name}'s light, and sits down with it.`, "Something sits down in the dark, close by, and chews.", s.pubkey);
  z.refreshRoomCtx(c.roomId);
}

// ---- the Quarry Master --------------------------------------------------------------------------------
export const PROPS = 4, PROPS_BACK_MS = 40 * 60_000;
export const PROP_ODDS = 0.25, SNUFF_ODDS = 0.35, ROOF_ON_YOU = 0.4, ROOF_ON_HIM = 0.4;
type Props = { left: number; back?: number };
export function props(z: ZoneDO): Props { try { return JSON.parse(z.events?.get("props")?.data ?? "null") ?? { left: PROPS }; } catch { return { left: PROPS }; } }
function keep(z: ZoneDO, p: Props): void { z.events.set("props", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(p) }); z.markSimDirty(); }
const falling = new WeakMap<ZoneDO, { at: number; by: string }>();
function masterTick(z: ZoneDO, c: Creature, now: number): void {
  if (!free(c)) return;
  if (c.home && c.roomId !== c.home) {
    const m = mind(c);
    if (now >= (m.stepAt ?? 0)) { m.stepAt = now + 7_000; void stepNear(z, c, c.home, now); }
    return;
  }
  const here = people(z, c.roomId).filter((p) => now - (p.movedAt ?? 0) >= 2_000), s = here[0];
  if (!s) return;
  turnOn(z, c, s, "The Quarry Master takes his eye off the wall. He looks you up and down, and across, and seems to come to a figure.", `The Quarry Master goes for ${s.name}.`, "The tapping stops. Somebody breathes in through his nose, slowly, and turns round.");
  const t = z.world!.mobTemplates.get(QUARRY_MASTER)!;
  for (const p of here) if (takeLight(z, p, t, true)) break;
}
/** A heavy blow at him that goes wide goes into a prop. */
function intoProp(z: ZoneDO, s: Session, c: Creature, w: Weapon): string | null {
  if (c.templateId !== QUARRY_MASTER || c.roomId !== MASTERS_FACE || !w || w.tmpl.stun <= 0 || !chance(PROP_ODDS)) return null;
  const p = props(z);
  if (p.left <= 0 || falling.has(z)) return null;
  const left = p.left - 1;
  keep(z, { left, back: Date.now() + PROPS_BACK_MS });
  tellRoom(z, c.roomId, `${s.name} swings wide, and hits a prop.`, "Something heavy hits wood, close by.", s.pubkey);
  if (left > 0) return `He is not there, and what is there is a prop. It jumps out from under its cap and goes over. Something up in the roof says a word. (${left} left)`;
  falling.set(z, { at: Date.now() + 2_500, by: s.pubkey });
  if (!z.litFor(s)) return "He is not there, and what is there is the last prop. It goes over quite slowly, and you hear all of it.";
  return "He is not there, and what is there is the last prop. It goes over quite slowly. The Quarry Master looks up. So does everybody.";
}
/** The roof, on everybody. */
async function roof(z: ZoneDO, by: string): Promise<void> {
  const room = MASTERS_FACE;
  z.roomFeed(room, "The roof of the mine comes down.", undefined, false, "seize big");
  z.roomSound(room, "The whole hill grunts, {dir}, and a wind full of dust comes out of it.", undefined, undefined, true);
  const c = z.creaturesInRoom(room).find((x) => x.templateId === QUARRY_MASTER && x.hp > 0), t = z.world!.mobTemplates.get(QUARRY_MASTER)!;
  const here = people(z, room);
  for (const s of here) {
    const dmg = Math.max(1, Math.round(s.maxHp * ROOF_ON_YOU));
    s.hp -= dmg;
    s.resting = false;
    if (s.hp <= 0) continue;
    z.send(s, `It comes down on your back and your arms and your head, for ${dmg}. You are still here, under some of it. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin big");
    z.sendStatus(s);
  }
  dust(z, room);
  if (c) {
    c.hp -= Math.round(t.max_hp * ROOF_ON_HIM);
    const killer = here.find((s) => s.pubkey === by) ?? here[0];
    if (c.hp <= 0 && killer) await z.onCreatureDeath(killer, c, t, "brings the whole roof down on");
    else { c.hp = Math.max(1, c.hp); c.stunned = true; tellRoom(z, room, "The Quarry Master stands up out of the heap, a block at a time, and looks at what has been done to his face.", "Rock shifts, and somebody under it stands up, a block at a time."); }
  }
  for (const s of here) if (s.hp <= 0) { z.send(s, "It comes down, and it is a hill, and that is all.", "dmgin big"); await z.onPlayerDeath(s, null, "the roof of the mine"); }
  z.refreshRoomCtx(room);
  if (c && c.hp > 0) z.fxPose(room, c.templateId, "rise", c.id);
}
export async function beat(z: ZoneDO, now: number): Promise<void> {
  const f = falling.get(z);
  if (f && now >= f.at) { falling.delete(z); await roof(z, f.by); }
  if (!z.events || !z.world!.rooms?.has(MASTERS_FACE)) return;
  const p = props(z);
  if (p.left < PROPS && !f && now >= (p.back ?? 0) && !people(z, MASTERS_FACE).length) keep(z, { left: PROPS }); // somebody has been in and set them again
}

// ---- all of them -----------------------------------------------------------------------------------------
export const holds = (c: Creature): boolean => HAULER.has(c.templateId) || [BENCH_MAN, QUARRY_MASTER].includes(c.templateId) || (c.templateId === CANDLE_EATER && !!c.wild?.has);
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (HAULER.has(c.templateId)) return haulerTick(z, c, now);
  if (c.templateId === BENCH_MAN) return benchTick(z, c, now);
  if (c.templateId === QUARRY_MASTER) return masterTick(z, c, now);
  if (c.templateId === CANDLE_EATER) return eaterTick(z, c, now);
}
/** A gang with men down swings late, or not at all; and a candle-eater cannot hit what it cannot find. */
export function beforeAttack(z: ZoneDO, c: Creature): boolean {
  if (c.templateId === CANDLE_EATER) return !!c.wild?.has || !findable(z, c);
  return c.templateId === "hauler" && chance(DEAD_WEIGHT * (GANG - Math.min(GANG, pulling(z, c))));
}
/** Once it has had you down, they are out of step, and have it to find again. */
export const ROPE_SLACK_MS = 3 * COMBAT_ROUND_MS;
const roped = new WeakMap<Session, number>();
export function landed(z: ZoneDO, c: Creature, tmpl: MobTemplate, victim: Session, now = Date.now()): void {
  if (c.templateId === QUARRY_MASTER) { if (chance(SNUFF_ODDS)) takeLight(z, victim, tmpl, true); return; }
  if (c.templateId === CANDLE_EATER) return eats(z, c, tmpl, victim, now);
  if (!HAULER.has(c.templateId) || victim.stunned || now - (roped.get(victim) ?? 0) < ROPE_SLACK_MS || pulling(z, c) < GANG || !chance(ROPE_ODDS * (1 - z.poiseOf(victim)))) return;
  victim.stunned = true;
  roped.set(victim, now);
  z.send(victim, "All three of them lean at once. They go through you as if you were a gate, and you are looking at the sky.", "stun");
  tellRoom(z, c.roomId, `The haulers walk ${victim.name} off their feet.`, "Men breathe out, all together, close by, and somebody goes down.", victim.pubkey);
  z.sendStatus(victim);
}
/** Why your swing went nowhere. */
export function wide(z: ZoneDO, s: Session, c: Creature, w: Weapon): string | null {
  return intoProp(z, s, c, w);
}
export function fell(z: ZoneDO, c: Creature, killer: Session, now: number): void {
  if (!HAULER.has(c.templateId)) return;
  const rest = gangOf(z, c.home).filter((g) => g !== c && g.roomId === c.roomId);
  const head = rest.find((g) => g.templateId === "head-hauler");
  if (rest.length) tellRoom(z, c.roomId, rest.length > 1 ? "He goes down in his harness, and the other two lean without him. The stone does not move." : "The last of them has two dead men beside him, and the whole of the stone.", rest.length > 1 ? "Somebody goes down, and leather creaks. The others lean, and nothing moves." : "Somebody goes down, and leather creaks. There is one of them left.");
  if (head && !head.wild?.has) { head.wild = { ...head.wild, has: true }; tellRoom(z, c.roomId, "The head hauler takes the knife off his neck, saws through the strap of his harness, and stands up straight.", "A blade saws through leather, close by, and somebody stands up straight."); z.fxPose(c.roomId, head.templateId, "cut-himself-out", head.id); }
}
export function lookLines(z: ZoneDO, room: string): string[] {
  if (room === MASTERS_FACE) {
    const n = props(z).left;
    return n >= PROPS ? ["Four of the props are doing all the work. You can see which: they are bent."] : n > 0 ? [`${n === 1 ? "One prop is" : `${["", "", "Two", "Three"][n]} props are`} still up, and the roof is talking.`] : [];
  }
  for (const [ledge, under] of Object.entries(UNDER_LEDGE)) if (under.includes(room) && z.creaturesInRoom(ledge).some(isBench)) return ["There is a man up on the ledge over you, sitting on his heels beside a row of stones."];
  return [];
}
export const roomText = (z: ZoneDO, room: string, text: string): string => room === MASTERS_FACE && props(z).left <= 0
  ? text.replace("Oak props as thick as a man stand down both sides.", "Oak props as thick as a man lie about like spilt matches, and a good half of the roof lies on top of them.") : text;
/** Sat down with somebody's light in its mouth (wild-places.posed). */
export const posed = (c: Creature): string | null => c.templateId === CANDLE_EATER && c.wild?.has ? "feed" : null;
export function tell(z: ZoneDO, c: Creature): string | null {
  if (c.templateId === BENCH_MAN && !c.target) return UNDER_LEDGE[c.roomId] ? "sitting on his heels at the edge, looking down" : null;
  if (HAULER.has(c.templateId) && !c.target) return c.wild?.has ? "standing up straight, with nothing pulling on him" : pulling(z, c) < GANG ? "leaning in his harness, and getting nowhere" : "leaning in his harness, with a block of stone behind him as big as a bed";
  if (c.templateId === CANDLE_EATER) return c.wild?.has ? "sitting with both hands over its mouth, and light coming out between the fingers" : c.target ? null : "with its face up, feeling the air for warmth";
  return null;
}
