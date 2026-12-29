// THE BRIDGE-HOLDER AND HIS HOOKMEN (2026-12-22; new-countries-plan.md, "How they fight").
//
// THE TOLL. Come to his end of the bridge and he names one thing out of your pack. Pay and
// you cross in peace, that once. Go back the way you came and nothing is said. Try to go
// past him, keep him waiting, or strike anybody there, and it is a fight.
//
// THE FIGHT. Anything swung at him lands at half while one of his men is standing in the
// way; what is long or thrown goes past them. Each man who falls in front of him makes
// him hit harder.
//
// A HOOKMAN with another man in the fight takes hold of you: the hold every other thing has
// (Session.seizedBy), one at a time. A bad enough blow makes him let go. Alone he starts
// nothing, and struck, he gives ground toward the others.
//
// NOW AND THEN HE WALKS (north-events.ts): he and his two leave the bridge and go up the road
// to the East Bar, and back. He asks the toll of anybody he meets, and out there nobody is
// barred: you can always walk away from him.
//
// THE BRIDGE MAY BE SOMEBODY ELSE'S (bridge-hold.ts): the town's, or a nomad's, with men of
// their own at the post. Those are no men of his, and `his` is how the two are told apart.
//
// What he has taken, and who has paid, is saved in the events map under "toll".
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem, ItemTemplate, MobTemplate, Exit } from "./world";
import { hasTrait } from "./world";
import { cap } from "./zone-util";
import { chance, randInt } from "./rng";
import { RARITY_RANK, SLICK_SEIZE_MULT } from "./zone-data";
import { BRIDGE_HOLDER, BRIDGE_ROOMS, HOOKMEN, TOLL_POST, TOWN_MAN } from "./north-life";
import { mintCreature, remembers } from "./ai";
import * as floorstamp from "./floorstamp";
import * as settle from "./settle";
import * as bridge from "./bridge";
import * as hold from "./bridge-hold";
import { stepTo } from "./goodleave";

const HOOKS = new Set(HOOKMEN);
const POST_MEN = 2;
const NOTICE_MS = 1_500;               // you have to have stopped before anybody speaks
const WAIT_MS = 45_000;                // how long he waits to be paid
const NUDGE_MS = 25_000;               // ...and when he says so
export const PAID_MS = 60 * 60_000;           // a crossing not finished in this is another crossing
const STRIDE_MS: [number, number] = [10_000, 15_000]; // between one room of the road and the next, on his walk
const BOX_CAP = 40;                    // the oldest things in the box go first: he has sold them
export const GUARDED_MULT = 0.5;
export const MAN_DOWN_STEP = 0.1;
export const HOOK_ODDS = 0.3;          // as the cave spider's (HOLD_BITE_ODDS)
export const OLD_GRIP_MULT = 0.6;      // the old hookman: you tear loose three times in ten, not five
export const LET_GO_SHARE = 0.25;

type Taken = { i: string; c?: number; l?: string; r?: string; j?: string; v?: string };
type Book = { box: Taken[]; paid: Record<string, number> };
type Asked = { row: string; at: number; nudged?: boolean };
type State = { asked: Map<string, Asked>; from: Map<string, string>; told: Map<string, string>; strideAt: number; civil: Map<string, number>; eased: Map<string, number> };
const states = new WeakMap<ZoneDO, State>();
function st(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) { s = { asked: new Map(), from: new Map(), told: new Map(), strideAt: 0, civil: new Map(), eased: new Map() }; states.set(z, s); }
  return s;
}
function book(z: ZoneDO): Book {
  try {
    const b = JSON.parse(z.events.get("toll")?.data ?? "{}");
    return { box: b.box ?? [], paid: b.paid ?? {} };
  } catch { return { box: [], paid: {} }; }
}
function keep(z: ZoneDO, b: Book): void {
  z.events.set("toll", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(b) });
  z.markSimDirty();
}

export const isTollman = (id: string): boolean => id === BRIDGE_HOLDER || id === TOWN_MAN || HOOKS.has(id);
/** How many of them there are where he is, in words: he may have lost a man, or have a third. */
export const party = (z: ZoneDO, h: Creature): string => ["he goes", "the two of them go", "the three of them go", "the four of them go"][menIn(z, h.roomId, h).length] ?? "they all go";
export const alone = (z: ZoneDO, h: Creature): boolean => !menIn(z, h.roomId, h).length;
const his = (c: Creature): boolean => hold.sideOf(c) === "his";
const ours = isTollman;
const menIn = (z: ZoneDO, room: string, but?: Creature): Creature[] =>
  z.creaturesInRoom(room).filter((c) => c !== but && c.hp > 0 && HOOKS.has(c.templateId) && his(c));
/** The Bridge-Holder, alive. While he is, the bridge is his. */
export function holder(z: ZoneDO): Creature | undefined {
  for (const c of z.creatures.values()) if (c.templateId === BRIDGE_HOLDER && c.hp > 0) return c;
  return undefined;
}
const holderIn = (z: ZoneDO, room: string): Creature | undefined => z.creaturesInRoom(room).find((c) => c.templateId === BRIDGE_HOLDER && c.hp > 0);
/** He stands at the bridge, and so do the two men who live there. */
export function atPost(c: Creature): boolean { return ours(c.templateId) && c.home === TOLL_POST && c.roomId === TOLL_POST; }

// ---- the walk --------------------------------------------------------------------------
const walks = (z: ZoneDO): boolean => z.events?.get("tollwalk")?.phase === "active";
const postMen = (z: ZoneDO): Creature[] => [...z.creatures.values()].filter((c) => HOOKS.has(c.templateId) && his(c) && c.home === TOLL_POST && c.hp > 0);
/** Standing at the bridge, or on the walk with him: they go nowhere of their own accord. */
export function holds(z: ZoneDO, c: Creature): boolean {
  return atPost(c) || (ours(c.templateId) && his(c) && c.home === TOLL_POST && (walks(z) || hold.held(z) || hold.homing(z)) && !!holder(z));
}
/** A stride of the walk. True once he is there, with whoever is still beside him. He waits
 *  for a man behind, for anybody he has asked, and for the end of any fight. */
export async function march(z: ZoneDO, h: Creature, to: string, now: number): Promise<boolean> {
  const t = st(z), out = h.roomId !== TOLL_POST;
  const men = postMen(z).filter((m) => !out || m.roomId !== TOLL_POST || to === TOLL_POST); // one come new to the bridge stays at it
  if ([h, ...men].some((c) => c.target || c.stunned) || t.asked.size) return false;
  const behind = men.filter((m) => m.roomId !== h.roomId && !(to === TOLL_POST && m.roomId === TOLL_POST));
  if (h.roomId === to && !behind.length) return true;
  if (now < t.strideAt) return false;
  t.strideAt = now + randInt(...STRIDE_MS);
  if (behind.length) for (const m of behind) await stepTo(z, m, h.roomId, now);
  else {
    const with_ = men.filter((m) => m.roomId === h.roomId);
    await stepTo(z, h, to, now);
    const at = h.roomId;
    for (const m of with_) if (m.roomId !== at) await stepTo(z, m, at, now);
  }
  z.markSimDirty();
  return false;
}
/** Back at the bridge, all of them, without the walk. False: he is in a fight, and it waits. */
export function goHome(z: ZoneDO, h: Creature): boolean {
  const party = [h, ...postMen(z)];
  if (party.some((c) => c.target)) return false;
  for (const c of party) {
    if (c.roomId === TOLL_POST) continue;
    const from = c.roomId;
    c.roomId = TOLL_POST;
    z.roomFeed(from, `${cap(nameOf(z, c))} goes, back toward the river.`, undefined, false);
    z.refreshRoomCtx(from);
  }
  st(z).asked.clear();
  z.noteCreaturesChanged();
  z.refreshRoomCtx(TOLL_POST);
  z.markSimDirty();
  return true;
}

export function paid(z: ZoneDO, pubkey: string, now = Date.now()): boolean { return (book(z).paid[pubkey] ?? 0) > now; }
export function setPaid(z: ZoneDO, pubkey: string, until: number | null, now = Date.now()): void {
  const b = book(z);
  if (until !== null) st(z).asked.delete(pubkey); // let by, however it came about: he is not waiting on this one any more
  if (until === null && !(pubkey in b.paid)) return;
  b.paid = Object.fromEntries(Object.entries(b.paid).filter(([k, t]) => t > now && k !== pubkey));
  if (until !== null) b.paid[pubkey] = until;
  keep(z, b);
}
export const clearPaid = (z: ZoneDO): void => { const b = book(z); if (Object.keys(b.paid).length) keep(z, { ...b, paid: {} }); };
/** Somebody who has paid is let alone at the bridge, and wherever he is, whatever a man there remembers. */
export function spares(z: ZoneDO, c: Creature, s: Session): boolean {
  return hold.spares(z, c, s) || ours(c.templateId) && (BRIDGE_ROOMS.has(c.roomId) || !!holderIn(z, c.roomId)) && paid(z, s.pubkey);
}

// ---- the toll -----------------------------------------------------------------------
/** What he wants: the best loose thing you carry. Sealed is yours by title, as with any thief. */
function wants(z: ZoneDO, s: Session): CarriedItem | undefined {
  const t = (c: CarriedItem) => z.world!.itemTemplates.get(c.itemId);
  const worth = (c: CarriedItem) => (RARITY_RANK[t(c)?.rarity ?? "common"] ?? 0) * 1000 + (t(c)?.barter ?? 0);
  return s.items.filter((c) => c.serial === null && !c.equipped && t(c)).sort((a, b) => worth(b) - worth(a))[0];
}
const thing = (z: ZoneDO, c: CarriedItem): string => z.gearName(c.itemId);

function ask(z: ZoneDO, h: Creature, s: Session, now: number): void {
  if (hold.friend(z, s.pubkey)) {
    setPaid(z, s.pubkey, now + PAID_MS, now);
    return z.send(s, "The Bridge-Holder looks at you, and at what you have on you, and moves his pole out of the way. \"That's one of mine,\" he says.");
  }
  const want = wants(z, s);
  if (!want) {
    setPaid(z, s.pubkey, now + PAID_MS, now);
    z.send(s, `The Bridge-Holder looks at what you have on you, all of it, slowly. "Go on, then," he says. "There's nothing there I'd stoop for."`);
    return;
  }
  st(z).asked.set(s.pubkey, { row: want.rowId, at: now });
  z.fxPose(h.roomId, h.templateId, "ask-the-toll", h.id);
  if (h.roomId !== TOLL_POST) {
    z.send(s, `The Bridge-Holder stops${alone(z, h) ? "" : ", and his men stop"}. "I've saved you the walk," he says, and points at ${thing(z, want)}. "Toll. That. Same as if you'd come to me."`, "evt");
    z.roomFeed(h.roomId, `The Bridge-Holder stops in front of ${s.name} and holds out his hand.`, s.pubkey, false);
    return z.sendCtx(s);
  }
  z.send(s, `The Bridge-Holder puts the pole across the way without getting in any hurry about it. "It's a toll bridge," he says, and points at ${thing(z, want)}. "${bridge.passable(z) ? "That. Pay it and you cross." : "That. There's no middle to it just now. The toll's for this end."} Or turn round."`, "evt");
  z.roomFeed(h.roomId, `The Bridge-Holder puts his pole across the way in front of ${s.name}.`, s.pubkey, false);
  z.sendCtx(s);
}
/** He is waiting to be paid by this one (the chip reads it). */
export function owes(z: ZoneDO, s: Session): boolean {
  return st(z).asked.has(s.pubkey) && !!holderIn(z, s.roomId);
}

/** `pay`, in front of him. True when it was his to answer. */
export async function pay(z: ZoneDO, s: Session, now = Date.now()): Promise<boolean> {
  const h = holderIn(z, s.roomId), a = st(z).asked.get(s.pubkey);
  if (h?.target === s.pubkey) { z.send(s, "It has gone past that."); return true; }
  if (!h || h.target) return false;
  if (!a) { // nothing asked: he asks now, or there is nothing to pay
    if (paid(z, s.pubkey, now)) z.send(s, `"You're square," says the Bridge-Holder.`);
    else if (remembers(z, h, s.pubkey, now)) return false;
    else ask(z, h, s, now);
    return true;
  }
  const row = s.items.find((c) => c.rowId === a.row && c.serial === null && !c.equipped);
  if (!row) { // put on, put down or sealed since: he names another
    st(z).asked.delete(s.pubkey);
    ask(z, h, s, now);
    const next = st(z).asked.get(s.pubkey);
    if (next) next.at = a.at; // the same wait
    return true;
  }
  const name = thing(z, row);
  st(z).asked.delete(s.pubkey);
  s.items.splice(s.items.indexOf(row), 1); // out of the hand before anything is waited on
  const b = book(z);
  b.box.push({ i: row.itemId, c: z.isGear(row.itemId) ? row.condition : undefined, l: row.loreId, r: row.rolledTraits, j: row.journalId, v: row.inviteCode });
  if (b.box.length > BOX_CAP) b.box.splice(0, b.box.length - BOX_CAP);
  b.paid[s.pubkey] = now + PAID_MS;
  keep(z, b);
  z.send(s, `You hand over ${name}. The Bridge-Holder turns it once to the light, drops it in his box, and ${s.roomId === TOLL_POST ? 'lifts the pole. "Mind the beams," he says.' : 'shuts the lid. "The bridge knows you," he says.'}`);
  z.roomFeed(s.roomId, `${s.name} pays the toll, and ${s.roomId === TOLL_POST ? "the pole goes up" : "the lid of the box goes down"}.`, s.pubkey, false);
  await settle.theft(z, s.pubkey, row.rowId); // the box is saved before the pack's row goes (settle.ts)
  z.sendCtx(s);
  return true;
}

function turnOn(z: ZoneDO, h: Creature, s: Session, line: string): void {
  st(z).asked.delete(s.pubkey);
  setPaid(z, s.pubkey, null);
  h.target = s.pubkey;
  if (!s.target) s.target = h.id;
  z.send(s, line, "dmgin");
  z.roomFeed(h.roomId, `The Bridge-Holder goes for ${s.name}.`, s.pubkey, false);
  joinIn(z, h.roomId, s, "his");
  z.refreshRoomCtx(h.roomId);
}
export function joinIn(z: ZoneDO, room: string, s: Session, side: ReturnType<typeof hold.sideOf>): void {
  for (const c of z.creaturesInRoom(room)) {
    if (!ours(c.templateId) || c.hp <= 0 || c.target || c.stunned || hold.sideOf(c) !== side) continue;
    c.target = s.pubkey;
  }
}

/** Leaving his end by any way but the one you came in by. True when he stops you. */
export function bars(z: ZoneDO, s: Session, to: string, now = Date.now()): boolean {
  if (s.roomId !== TOLL_POST) return false;
  const theirs = hold.bars(z, s, to, st(z).from.get(s.pubkey), now); // the bridge is somebody else's
  if (theirs !== undefined) return theirs;
  const h = holderIn(z, s.roomId);
  if (!h || h.target || st(z).from.get(s.pubkey) === to || paid(z, s.pubkey, now)) return false;
  if (!st(z).asked.has(s.pubkey) && !remembers(z, h, s.pubkey, now)) {
    ask(z, h, s, now);
    return st(z).asked.has(s.pubkey); // nothing on you he wants: on you go
  }
  turnOn(z, h, s, `You go to step past, and the pole is there before you are. "No," says the Bridge-Holder.`);
  return true;
}

/** You have walked from one room into another. */
export function walked(z: ZoneDO, s: Session, from: string): void {
  const t = st(z);
  t.asked.delete(s.pubkey);
  hold.walked(z, s);
  if (s.roomId === TOLL_POST) t.from.set(s.pubkey, from); else t.from.delete(s.pubkey);
  if (BRIDGE_ROOMS.has(from) && !BRIDGE_ROOMS.has(s.roomId)) setPaid(z, s.pubkey, null); // over and off: that crossing is done
}

// ---- a cigarette ----------------------------------------------------------------------
// It buys a few minutes and no more (2026-12-28): they start nothing, and he does not stand
// counting. It is not the toll, and stepping past him is what it always was (`bars`).
const CIVIL_MS = 4 * 60_000, EASED_MS = 45 * 60_000;
export const civil = (z: ZoneDO, pk: string, now: number): boolean => now < (st(z).civil.get(pk) ?? 0);
const grudged = (z: ZoneDO, s: Session, men: Creature[], now: number): boolean => men.some((c) => remembers(z, c, s.pubkey, now));
export function canEase(z: ZoneDO, s: Session, now: number): boolean {
  const men = z.creaturesInRoom(s.roomId).filter((c) => isTollman(c.templateId) && his(c) && c.hp > 0);
  return men.length > 0 && !men.some((c) => c.target) && !hold.contested(z) && now >= (st(z).eased.get(s.pubkey) ?? 0) && !grudged(z, s, men, now);
}
export function ease(z: ZoneDO, s: Session, men: Creature[], now: number): void {
  const t = st(z), c = men.find((m) => m.templateId === BRIDGE_HOLDER) ?? men[0]!, Name = cap(nameOf(z, c));
  if (!his(c)) return z.send(s, `${Name} takes it, and nods, and puts it behind his ear. "Obliged," he says. "When I'm off."`);
  if (men.some((m) => m.target) || hold.contested(z)) return z.send(s, `${Name} does not so much as look at it.`);
  if (grudged(z, s, men, now)) return z.send(s, `${Name} knocks it out of your hand. "I know you," he says.`);
  if (now < (t.eased.get(s.pubkey) ?? 0)) return z.send(s, `${Name} looks at it, and at you. "We're not friends," he says.`);
  for (const [k, at] of t.eased) if (now >= at) { t.eased.delete(k); t.civil.delete(k); }
  t.civil.set(s.pubkey, now + CIVIL_MS);
  t.eased.set(s.pubkey, now + EASED_MS);
  z.send(s, c.templateId === BRIDGE_HOLDER ? "The Bridge-Holder takes it, and has it lit for him, and leans on his pole. \"It's still a toll bridge,\" he says. \"But I'll finish this.\"" : `${Name} takes it, and turns away from the wind with it. For as long as it lasts, you might be anybody.`, "gain");
  z.roomFeed(s.roomId, `${s.name} gives ${c.templateId === BRIDGE_HOLDER ? "the Bridge-Holder" : nameOf(z, c)} a cigarette.`, s.pubkey, false);
  z.sendCtx(s);
}

// ---- every beat -----------------------------------------------------------------------
export const present = (z: ZoneDO, room: string, now: number): Session[] => [...z.sessions.values()].filter((s) =>
  s.roomId === room && s.hp > 0 && z.reachable(s) && !z.outOfWorld(s) && now - (s.movedAt ?? 0) >= NOTICE_MS);

export function tick(z: ZoneDO, c: Creature, now: number): void {
  if (c.hp <= 0 || c.stunned) return;
  if (c.target) { // one of them fights, and they all do
    const s = z.sessions.get(c.target);
    if (s && s.roomId === c.roomId && s.hp > 0) {
      st(z).asked.delete(s.pubkey);
      st(z).civil.delete(s.pubkey);
      if (BRIDGE_ROOMS.has(c.roomId) || holderIn(z, c.roomId)) setPaid(z, s.pubkey, null, now);
      joinIn(z, c.roomId, s, hold.sideOf(c));
      if (!his(c) && s.target === c.id) hold.struck(z, c, s, now);
    }
    return;
  }
  c.standHp = undefined; // that fight is over
  if (!his(c)) return hold.guardTick(z, c, now);
  if (c.templateId === BRIDGE_HOLDER) return holderTick(z, c, now);
  if (holderIn(z, c.roomId)) return;               // they wait on his word
  if (!menIn(z, c.roomId, c).length) return;       // alone he starts nothing
  const s = present(z, c.roomId, now).find((p) => !spares(z, c, p) && !civil(z, p.pubkey, now));
  if (!s) return;
  c.target = s.pubkey;
  if (!s.target) s.target = c.id;
  z.send(s, `${cap(nameOf(z, c))} looks across at the other one, and they come at you from two sides with the poles down.`, "dmgin");
  z.roomFeed(c.roomId, `${cap(nameOf(z, c))} goes for ${s.name}.`, s.pubkey, false);
  joinIn(z, c.roomId, s, "his");
  z.refreshRoomCtx(c.roomId);
}
const nameOf = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name ?? "a man";

function holderTick(z: ZoneDO, h: Creature, now: number): void {
  if (hold.contested(z)) return; // he has not come to be paid (bridge-hold.ts)
  const t = st(z);
  for (const pk of t.asked.keys()) if (z.sessions.get(pk)?.roomId !== h.roomId) t.asked.delete(pk);
  // the fight long over and his two men beside him again: he is as he was
  if (h.menDown && menIn(z, h.roomId).length >= POST_MEN) h.menDown = undefined;
  for (const s of present(z, h.roomId, now)) {
    if (paid(z, s.pubkey, now)) continue;
    if (remembers(z, h, s.pubkey, now)) return turnOn(z, h, s, `"You," says the Bridge-Holder.`);
    const a = t.asked.get(s.pubkey);
    if (civil(z, s.pubkey, now)) { if (a) a.at = now; continue; } // he will finish it first
    if (!a) ask(z, h, s, now);
    else if (now - a.at >= WAIT_MS) return turnOn(z, h, s, `"I've stood here long enough," says the Bridge-Holder, and the pole comes round.`);
    else if (!a.nudged && now - a.at >= NUDGE_MS) {
      a.nudged = true;
      z.send(s, `The Bridge-Holder shifts his grip on the pole. "Well?" he says.`, "evt");
    }
  }
}

// ---- the fight ------------------------------------------------------------------------
/** How much of a swung blow reaches him. Long things and thrown things go past his men. */
export function guarded(z: ZoneDO, s: Session, c: Creature, weapon: { tmpl: ItemTemplate } | null): number {
  if (c.templateId !== BRIDGE_HOLDER || (weapon && hasTrait(weapon.tmpl, "reach"))) return 1;
  const man = menIn(z, c.roomId)[0];
  if (!man) return 1;
  // Said when it begins, and again when it is a different man who is doing it.
  if (st(z).told.get(s.pubkey) !== man.id) {
    st(z).told.set(s.pubkey, man.id);
    z.send(s, `${cap(nameOf(z, man))} gets his pole across in front of the Bridge-Holder, and half the blow goes into the wood.`, "dodge");
  }
  return GUARDED_MULT;
}
/** How hard he hits, for the men he has lost. */
export function angry(c: Creature): number {
  return c.templateId === BRIDGE_HOLDER ? 1 + MAN_DOWN_STEP * (c.menDown ?? 0) : 1;
}

/** One of theirs has landed a blow: a hookman with another man in the fight takes hold. */
export function landed(z: ZoneDO, c: Creature, tmpl: MobTemplate, victim: Session): void {
  if (!HOOKS.has(c.templateId) || victim.seizedBy) return;
  if (!z.creaturesInRoom(c.roomId).some((o) => o !== c && o.hp > 0 && ours(o.templateId) && o.target)) return;
  // slick hide and worn weight against it, as against any other hold
  if (!chance(HOOK_ODDS * Math.min(z.ward(victim, "slick", SLICK_SEIZE_MULT), 1 - z.poiseOf(victim)))) return;
  victim.seizedBy = c.id;
  z.send(victim, `${cap(tmpl.name)} gets the hook round behind you and leans back on the pole. You are not going anywhere. (break free: keep fighting)`, "seize");
  z.roomFeed(c.roomId, `${cap(tmpl.name)} has ${victim.name} on the hook.`, victim.pubkey, false);
  z.fxPose(c.roomId, c.templateId, "take-hold", c.id);
}
/** Your odds of tearing loose of this one's hold, against the usual. */
export function gripMult(grip: Creature): number { return grip.templateId === "the-old-hookman" ? OLD_GRIP_MULT : 1; }

/** A blow has landed on one of them. A quarter of his health in one, and he lets go. */
export function hurt(z: ZoneDO, c: Creature, tmpl: MobTemplate, dmg: number): void {
  if (!HOOKS.has(c.templateId) || c.hp <= 0 || dmg < tmpl.max_hp * LET_GO_SHARE) return;
  for (const s of z.sessions.values()) {
    if (s.seizedBy !== c.id) continue;
    s.seizedBy = undefined;
    z.send(s, `${cap(tmpl.name)} folds over the blow, and the hook drops off you.`);
  }
}

/** Struck, with nobody beside him and others of them living: he steps back toward them. */
export function givesGround(z: ZoneDO, c: Creature): boolean {
  if (!HOOKS.has(c.templateId) || !his(c)) return false; // a nomad's men are paid to stand
  const was = c.standHp;
  c.standHp = c.hp;
  if (was === undefined ? c.hp >= (z.world!.mobTemplates.get(c.templateId)?.max_hp ?? c.hp) : c.hp >= was) return false; // nothing landed on him since
  return !!towards(z, c);
}
/** Walking backwards from you: come after him and he does not get the jump on you. */
export function backing(c: Creature): boolean { return HOOKS.has(c.templateId) && !!c.fled; }
function towards(z: ZoneDO, c: Creature): string | undefined {
  let best: string | undefined, d = Infinity;
  for (const o of z.creatures.values()) {
    if (o === c || o.hp <= 0 || !ours(o.templateId) || !his(o)) continue;
    const n = z.roomDist(c.roomId, o.roomId);
    if (n === 0) return undefined; // not alone
    if (n < d) { d = n; best = o.roomId; }
  }
  return best;
}
/** The ways out he gives ground by: the ones that bring him nearer another man. */
export function towardMen(z: ZoneDO, c: Creature, exits: Exit[]): Exit[] {
  if (!HOOKS.has(c.templateId)) return exits;
  const to = towards(z, c);
  if (!to) return exits;
  const d = z.roomDist(c.roomId, to), near = exits.filter((e) => z.roomDist(e.to_room, to) < d);
  return near.length ? near : exits;
}

// ---- falling, and coming back ------------------------------------------------------------
/** One of them is dead. */
// Both normal deaths and the bridge battle can remove a guard.
export function forgetGuard(z: ZoneDO, c: Creature): void {
  const told = states.get(z)?.told;
  if (!told?.size) return;
  if (c.templateId === BRIDGE_HOLDER) return told.clear();
  if (HOOKS.has(c.templateId)) for (const [pk, id] of told) if (id === c.id) told.delete(pk);
}
export function fell(z: ZoneDO, c: Creature, killer?: Session): void {
  if (!his(c)) { // down at one blow, he is struck all the same, and the other one has seen it
    if (killer) { hold.struck(z, c, killer, Date.now()); if (killer.roomId === c.roomId) joinIn(z, c.roomId, killer, hold.sideOf(c)); }
    return hold.manDown(z);
  }
  if (HOOKS.has(c.templateId)) {
    forgetGuard(z, c);
    const h = holderIn(z, c.roomId);
    if (!h) return;
    h.menDown = (h.menDown ?? 0) + 1;
    z.roomFeed(c.roomId, menIn(z, c.roomId).length
      ? "The Bridge-Holder looks at the man on the ground, and takes a fresh hold on his pole."
      : "There is nobody in front of the Bridge-Holder now. He comes on by himself, and he is angry.", undefined, false);
    return;
  }
  if (c.templateId !== BRIDGE_HOLDER) return;
  hold.holderFell(z);
  const t = st(z), { box } = book(z);
  t.asked.clear();
  t.told.clear();
  keep(z, { box: [], paid: {} });
  if (!box.length) return;
  for (const k of box) {
    if (k.j || k.v) z.dropInstance(c.roomId, k.i, k.j, k.v);
    else {
      z.ground.set(c.roomId, [...(z.ground.get(c.roomId) ?? []), k.i]);
      floorstamp.lay(z, k.i, c.roomId, { c: k.c, l: k.l, r: k.r });
    }
    z.stampFresh(c.roomId, k.i);
  }
  z.armStrayDecay(c.roomId);
  z.roomFeed(c.roomId, "His box goes over with him and the lid comes off, and everything he has ever taken at this bridge is on the ground.", undefined, false);
}

/** The homes a new hookman may take: a place short of its man, and none at the bridge while
 *  nobody holds it (his men come back when he does). Null: this is not a hookman. */
export function openHomes(z: ZoneDO, line: string, homes: string[]): string[] | null {
  if (!HOOKS.has(line)) return null;
  const held = !!holder(z), rows = new Map<string, number>(), at = new Map<string, number>();
  for (const h of homes) rows.set(h, (rows.get(h) ?? 0) + 1);
  for (const c of z.creatures.values()) if (HOOKS.has(c.templateId) && c.home && !c.wild?.squat) at.set(c.home, (at.get(c.home) ?? 0) + 1);
  return [...rows.keys()].filter((h) => (h !== TOLL_POST || held) && (at.get(h) ?? 0) < rows.get(h)!);
}
/** He has come back to the bridge, and brought new men for the ones he lost there. */
export function cameBack(z: ZoneDO, now: number, at = TOLL_POST): void {
  const tmpl = z.world!.mobTemplates.get("hookman");
  if (!tmpl) return;
  let men = [...z.creatures.values()].filter((c) => HOOKS.has(c.templateId) && c.home === TOLL_POST && his(c)).length;
  for (; men < POST_MEN; men++) {
    const c = mintCreature(z, tmpl, TOLL_POST, now, at, true);
    c.nextWanderAt = now + randInt(4_000, 15_000);
  }
}

export const _test = { reminders: (z: ZoneDO) => states.get(z)?.told.size ?? 0 };
