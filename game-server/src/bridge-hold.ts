// WHO HOLDS THE BRIDGE (2026-12-23; new-countries-plan.md, "Who holds the bridge"). Somebody
// may. The Bridge-Holder does while he stands at it (tollmen.ts), and besides him:
//
//   the town   he is dead, the bridge is whole and Unthank is filling: two men come down the
//              road. Free to whoever has given to the town this week. One meal from the rest,
//              and it goes in the store. They stop nobody by force.
//   a nomad    with nobody left at the post, take up the pole and stand there an hour. Two
//              hookmen come over, and take what they are told to: a meal, wood, iron or
//              leather. It goes in a box only the holder can open. They want feeding.
//
// Nobody is asked for what they have not got: a meal will do, and with no meal they go over.
//
// HE COMES BACK FOR IT with his men, up the west road, and it is fought out at the post. Never
// with nobody on, and never within a day of it changing hands. A day here, as anywhere in the
// north, is a day the world is running (country.ts).
//
// AGAINST THE TOWN. He takes timber: enough of it and he lets you by for a week, and after a
// second load he has a third man on and walks further. And the straps come off the bridge by
// night. The wright does not forget either for three days, or until the town has ten wood off you.
//
// All of it is one saved row of the events ("hold").
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem } from "./world";
import type { Command } from "./parser";
import { cap, isNight } from "./zone-util";
import { pick, randInt, uuid } from "./rng";
import { IRON_ID, LEATHER_ID, WOOD_ID } from "./zone-data";
import { BRIDGE_HOLDER, BRIDGE_ROOMS, TOLL_POST, TOWN_MAN, UNTHANK_ROOMS } from "./north-life";
import { mintCreature, remembers } from "./ai";
import * as bridge from "./bridge";
import * as chronicle from "./chronicle";
import * as country from "./country";
import * as floorstamp from "./floorstamp";
import * as settle from "./settle";
import * as tollmen from "./tollmen";
import * as town from "./town";
import * as unthank from "./unthank";

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const STAND_MS = HOUR, STEP_OFF_MS = 10 * 60_000;
export const FED_MS = 3 * DAY, WEEK_MS = 7 * DAY, GRUDGE_MS = 3 * DAY, QUIET_MS = DAY;
export const MEN = 2, MEALS = 2;               // what it takes to keep two men three days
export const TOWN_WAITS_MS = HOUR;             // nobody at the post for this long, and the town sends
export const GATHER_MS = 4 * 60_000;           // from the first anybody hears of him to his setting off
const LATE_MS = 45 * 60_000;                   // ...and never longer than this about it
export const COMES_FROM = "the-hookmens-thorn";
const BLOW_MS = 12_000;                        // the men at the post and his, going at one another
const DRIVEN_OFF = 0.25;                       // of his health, and he has had enough of poles
const WAIT_MS = 45_000;
const BOX_CAP = 40;
export const LOAD = 10, THIRD_MAN = 20, AMENDS = 10;

export type Toll = "meal" | "wood" | "iron" | "leather";
const TOLLS: Record<Toll, { item?: string; one: string; sign: string }> = {
  meal: { one: "something to eat", sign: "A MEAL" }, wood: { item: WOOD_ID, one: "a bundle of wood", sign: "ONE WOOD" },
  iron: { item: IRON_ID, one: "a bar of iron", sign: "ONE IRON" }, leather: { item: LEATHER_ID, one: "a piece of leather", sign: "ONE LEATHER" },
};
interface Hold {
  who?: string;                    // "town", or a pubkey; unset, it is the Bridge-Holder's if he is alive, and nobody's if not
  name?: string; toll?: Toll;
  since?: number;                  // country time it last changed hands
  fed?: number;                    // ...and until when a nomad's men are fed
  manAt?: number;                  // ...and when a new man last came to them
  lost?: number;                   // ...and when the town's men were last beaten off it
  box: { id?: string; i: string; a?: number; c?: number }[]; // `id`: the pack row it will be, whoever takes it out
  stand?: { pk: string; name: string; ms: number; away: number; told: number };
  idle?: number;                   // how long nobody has been there, ms
  came?: number;                   // how long he has been about coming back, ms
  met?: boolean;                   // ...and he is there, and has said what he came for
  gave: Record<string, number>;    // timber carried to him, by whom
  timber?: number;                 // ...and all of it, since he last fell
  friend: Record<string, number>;  // who he lets by, until when
  grudge: Record<string, { until: number; wood: number }>; // the wright's
}
interface Mem { raw?: string; h: Hold; at: number; savedAt: number; blowAt: number; homing?: number; asked: Map<string, { row: string; at: number }> }
const mems = new WeakMap<ZoneDO, Mem>();
function mem(z: ZoneDO): Mem {
  const raw = z.events?.get("hold")?.data;
  let m = mems.get(z);
  if (!m || m.raw !== raw) {
    let h: Hold = { box: [], gave: {}, friend: {}, grudge: {} };
    try { if (raw) h = { ...h, ...JSON.parse(raw) }; } catch { /* as if nobody had touched it */ }
    for (const k of h.box) k.id ??= uuid(); // put in before they were named
    m = { raw, h, at: 0, savedAt: 0, blowAt: 0, asked: new Map() };
    mems.set(z, m);
  }
  return m;
}
export const state = (z: ZoneDO): Hold => mem(z).h;
function keep(z: ZoneDO, now = Date.now()): void {
  const m = mem(z), t = ran(z);
  for (const [pk, until] of Object.entries(m.h.friend)) if (until <= t) delete m.h.friend[pk]; // run out, and not carried about
  for (const [pk, g] of Object.entries(m.h.grudge)) if (g.until <= t) delete m.h.grudge[pk];
  m.raw = JSON.stringify(m.h);
  m.savedAt = now;
  z.events.set("hold", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: m.raw });
  z.markSimDirty();
}
const ran = (z: ZoneDO): number => z.country?.ran ?? 0;
const stands = (z: ZoneDO): boolean => !!z.world?.rooms.has(TOLL_POST);

// ---- who has it ---------------------------------------------------------------------------
/** The town, or a nomad: somebody besides the Bridge-Holder has it. */
export const held = (z: ZoneDO): boolean => !!state(z).who;
const owns = (z: ZoneDO, pk: string): boolean => state(z).who === pk;
/** Whose man he is. */
export const sideOf = (c: Creature): "his" | "town" | "nomad" => c.templateId === TOWN_MAN ? "town" : c.wild?.side ?? "his";
const guards = (z: ZoneDO): Creature[] => z.creaturesInRoom(TOLL_POST).filter((c) => c.hp > 0 && tollmen.isTollman(c.templateId) && sideOf(c) !== "his");
/** Everybody with a pole, found in one walk of the world: him, his (and him among them), and the men of whoever holds it. */
interface Poles { him?: Creature; his: Creature[]; guards: Creature[] }
function poles(z: ZoneDO): Poles {
  const p: Poles = { his: [], guards: [] };
  for (const c of z.creatures.values()) {
    if (!tollmen.isTollman(c.templateId) || c.hp <= 0) continue;
    if (sideOf(c) !== "his") p.guards.push(c);
    else {
      if (c.templateId === BRIDGE_HOLDER) p.him ??= c;
      if (c.home === TOLL_POST) p.his.push(c);
    }
  }
  return p;
}
const allGuards = (z: ZoneDO): Creature[] => poles(z).guards;
/** He is back, and somebody else has his bridge. */
export const coming = (z: ZoneDO): boolean => held(z) && !!tollmen.holder(z);
/** ...and he is at the post, and it is being fought out. */
export const contested = (z: ZoneDO): boolean => held(z) && z.creaturesInRoom(TOLL_POST).some((c) => c.templateId === BRIDGE_HOLDER && c.hp > 0);
/** He is one of those with their hands full: nobody whittles in the middle of that. */
export const busy = (z: ZoneDO, c: Creature): boolean => c.roomId === TOLL_POST && tollmen.isTollman(c.templateId) && contested(z);
/** The men at the post would see what went on out on the bridge, and say so. His would see, and not. */
export const watching = (z: ZoneDO): boolean => held(z) && guards(z).length > 0;
/** The holder's own men do not turn on the holder. */
export const spares = (z: ZoneDO, c: Creature, s: Session): boolean => sideOf(c) === "nomad" && owns(z, s.pubkey);
/** May he come for it yet? */
export const mayCome = (z: ZoneDO): boolean => z.sessions.size > 0 && ran(z) - (state(z).since ?? 0) >= QUIET_MS && !allGuards(z).some((c) => c.target);

const north = (z: ZoneDO, line: string): void => z.roomFeedBands(new Set(["north"]), line, "evt");
function mint(z: ZoneDO, id: string, side: "town" | "nomad" | undefined, now: number): Creature | undefined {
  const t = z.world!.mobTemplates.get(id);
  if (!t) return undefined;
  const c = mintCreature(z, t, TOLL_POST, now, TOLL_POST, true);
  c.templateId = id; // and nobody rarer
  c.hp = t.max_hp;
  c.wild = side === "nomad" ? { squat: true, side } : { squat: true };
  z.noteCreaturesChanged();
  return c;
}
function send(z: ZoneDO, men: Creature[]): void {
  for (const c of men) {
    for (const s of z.sessions.values()) { if (s.target === c.id) s.target = null; if (s.seizedBy === c.id) s.seizedBy = undefined; }
    tollmen.forgetGuard(z, c);
    z.creatures.delete(c.id);
  }
  z.noteCreaturesChanged();
  z.markSimDirty();
}
function changes(z: ZoneDO, who: string | undefined, now: number, name?: string): void {
  const h = state(z);
  h.who = who; h.name = name; h.since = ran(z);
  h.toll = who && who !== "town" ? "meal" : undefined;
  h.fed = who && who !== "town" ? ran(z) + FED_MS : undefined;
  h.stand = h.idle = h.came = h.met = h.manAt = undefined;
  mem(z).asked.clear();
  tollmen.clearPaid(z);
  keep(z, now);
  for (const r of BRIDGE_ROOMS) z.refreshRoomCtx(r);
}
/** The box goes over. Whatever was in it is anybody's. */
function spills(z: ZoneDO): void {
  const h = state(z);
  if (!h.box.length) return;
  for (const { i } of h.box) {
    z.ground.set(TOLL_POST, [...(z.ground.get(TOLL_POST) ?? []), i]);
    floorstamp.lay(z, i, TOLL_POST, {});
    z.stampFresh(TOLL_POST, i);
  }
  h.box = [];
  z.armStrayDecay(TOLL_POST);
  z.roomFeed(TOLL_POST, "The toll box goes over, and the lid comes off, and what was in it is on the ground.", undefined, false);
}
function nobodys(z: ZoneDO, now: number): void { spills(z); changes(z, undefined, now); }

// ---- standing for it ------------------------------------------------------------------------
/** There is a pole lying at the post, and nobody to say whose it is. */
const free = (z: ZoneDO): boolean => stands(z) && !held(z) && !tollmen.holder(z) && !z.creaturesInRoom(TOLL_POST).some((c) => c.hp > 0 && tollmen.isTollman(c.templateId));
function takesPole(z: ZoneDO, s: Session, now: number): void {
  const h = state(z);
  if (z.inCombat(s)) return z.send(s, "Not while something is trying to kill you.");
  if (h.stand?.pk === s.pubkey) return z.send(s, "You have it already. You shift your hands on it, and go on standing there.");
  if (h.stand && z.sessions.get(h.stand.pk)?.roomId === TOLL_POST) return z.send(s, `${h.stand.name} has hold of that, and is not putting it down.`);
  h.stand = { pk: s.pubkey, name: s.name, ms: 0, away: 0, told: 0 };
  h.idle = undefined;
  s.resting = false;
  keep(z, now);
  z.send(s, "You get your hands round the pole, and it is heavier than it looked. You set the foot of it on the stones at the end of the bridge, and stand there. Nobody has told you to put it down.", "gain");
  z.roomFeed(TOLL_POST, `${s.name} takes up the pole, and stands at the end of the bridge with it.`, s.pubkey, false);
  z.refreshRoomCtx(TOLL_POST);
}
const STANDING: [number, string][] = [
  [20 * 60_000, "You have stood long enough to know which of the stones rocks. Somebody a good way up the road has stopped, and gone back the way they came."],
  [40 * 60_000, "Your hands have found the worn places on the pole. There is somebody in the reeds, quite still, and has been for some time, waiting to see if you go."],
];
function standBeat(z: ZoneDO, dt: number, now: number): void {
  const m = mem(z), h = m.h, st = h.stand;
  if (!st) return;
  const s = z.sessions.get(st.pk);
  if (held(z) || tollmen.holder(z)) { h.stand = undefined; return keep(z, now); }
  if (!s || s.hp <= 0 || s.roomId !== TOLL_POST || !z.reachable(s) || z.outOfWorld(s)) {
    if ((st.away += dt) < STEP_OFF_MS) return;
    h.stand = undefined;
    keep(z, now);
    if (s) z.send(s, "You have been too long away from the bridge. Whoever wants that pole now can pick it up.");
    return z.refreshRoomCtx(TOLL_POST);
  }
  st.away = 0;
  if (z.inCombat(s)) return;
  st.ms += dt;
  const say = STANDING[st.told];
  if (say && st.ms >= say[0]) { st.told++; z.send(s, say[1]); keep(z, now); }
  if (st.ms >= STAND_MS) takes(z, s, now);
}
function takes(z: ZoneDO, s: Session, now: number): void {
  changes(z, s.pubkey, now, s.name);
  for (let i = 0; i < MEN; i++) mint(z, "hookman", "nomad", now);
  country.hand(z, "bridge", s);
  chronicle.placeUp(z, TOLL_POST, "a new name on the toll post at the road bridge", s.name);
  z.send(s, "Two men come in off the road with hooks on their shoulders. They look at you, and at the pole, and one of them holds out his hand for it. \"That's settled, then,\" he says. \"Somebody has to have it. We eat, mind. Every third day, the pair of us. What's it to be, to go over?\" (toll meal, toll wood, toll iron, toll leather)", "gain big");
  z.roomFeed(TOLL_POST, `Two hookmen come in off the road, and take the pole from ${s.name}, and stand where they are told.`, s.pubkey, false);
  north(z, `Word goes along the road that the bridge is ${s.name}'s.`);
  z.refreshRoomCtx(TOLL_POST);
}
/** `toll wood`, from whoever has the bridge, at the post. */
function sets(z: ZoneDO, s: Session, arg: string): boolean {
  const k = (Object.keys(TOLLS) as Toll[]).find((t) => new RegExp(`^(one |a )?${t}s?$`).test(arg.trim().toLowerCase()));
  if (s.roomId !== TOLL_POST || !k || !owns(z, s.pubkey) || !guards(z).length) return false;
  const h = state(z);
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  h.toll = k;
  mem(z).asked.clear();
  keep(z);
  z.send(s, `"${cap(TOLLS[k].one)}," says the hookman, and scratches it on the post with the point of his hook. "Them that haven't got it can give us a dinner. Them that haven't got that can go over and be ashamed of themselves."`);
  z.roomFeed(TOLL_POST, "One of the hookmen scratches something out on the post, and puts something else.", s.pubkey, false);
  z.refreshRoomCtx(TOLL_POST);
  return true;
}

// ---- the toll ----------------------------------------------------------------------------------
const loose = (s: Session): CarriedItem[] => s.items.filter((c) => c.serial === null && !c.equipped);
/** What this one would be asked for: what the toll is, or a meal, or nothing at all. */
function wants(z: ZoneDO, s: Session): { row: CarriedItem; what: string } | undefined {
  const h = state(z), t = h.who === "town" ? "meal" : h.toll ?? "meal", id = TOLLS[t].item;
  const row = id && loose(s).find((c) => c.itemId === id);
  if (row) return { row, what: TOLLS[t].one };
  const meal = town.mealOf(z, s);
  return meal && { row: meal, what: z.gearName(meal.itemId) };
}
const manName = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name.replace(/^an? /, "the ") ?? "the man";
/** One of the men at the post is waiting to be paid by this one. */
export const owes = (z: ZoneDO, s: Session): boolean => s.roomId === TOLL_POST && held(z) && mem(z).asked.has(s.pubkey) && guards(z).length > 0;
function ask(z: ZoneDO, c: Creature, s: Session, now: number): void {
  const h = state(z);
  if (h.who === "town" && town.gaveLately(z, s.pubkey) && !unthank.shunned(z, s.pubkey, now)) {
    tollmen.setPaid(z, s.pubkey, now + tollmen.PAID_MS, now);
    return z.send(s, `"You're all right," says the man from Unthank. "You've done your bit up there. Go on over."`);
  }
  const want = wants(z, s);
  if (!want) {
    tollmen.setPaid(z, s.pubkey, now + tollmen.PAID_MS, now);
    return z.send(s, h.who === "town" ? `"Nothing to eat on you at all?" says the man from Unthank. "Go on, then. Ask at the alehouse."` : `"You've nothing," says ${manName(z, c)}, as if it had been done to him. "Go on. Go over."`);
  }
  mem(z).asked.set(s.pubkey, { row: want.row.rowId, at: now });
  z.send(s, h.who === "town" ? `A staff comes down across the way, not hard. "It's the town's bridge just now," says the man from Unthank. "${cap(want.what)} to go over, and it goes in the pot. Them that give to the town go free."`
    : `A pole comes down across the way in front of you. "This is ${h.name}'s bridge," says ${manName(z, c)}. "${cap(want.what)} to go over it. Or turn round."`, "evt");
  z.roomFeed(TOLL_POST, `${cap(manName(z, c))} puts his pole across the way in front of ${s.name}.`, s.pubkey, false);
  z.sendCtx(s);
}
async function pays(z: ZoneDO, s: Session, now: number): Promise<boolean> {
  const c = guards(z)[0], a = mem(z).asked.get(s.pubkey);
  if (!held(z) || s.roomId !== TOLL_POST || !c || contested(z) || owns(z, s.pubkey)) return false;
  if (c.target === s.pubkey) { z.send(s, "It has gone past that."); return true; }
  if (c.target) return false;
  if (!a) {
    if (tollmen.paid(z, s.pubkey, now)) z.send(s, `"You're square," says ${manName(z, c)}.`); else ask(z, c, s, now);
    return true;
  }
  const row = loose(s).find((r) => r.rowId === a.row);
  mem(z).asked.delete(s.pubkey);
  if (!row) { // eaten, or put down: something else, and the same wait
    ask(z, c, s, now);
    const next = mem(z).asked.get(s.pubkey);
    if (next) next.at = a.at;
    return true;
  }
  const h = state(z), name = z.gearName(row.itemId);
  s.items.splice(s.items.indexOf(row), 1); // out of the hand before anything is waited on
  if (h.who === "town") town.tollIn(z, row.itemId);
  else { h.box.push({ id: uuid(), i: row.itemId, a: row.acquiredAt, ...(row.condition < 100 ? { c: row.condition } : {}) }); if (h.box.length > BOX_CAP) h.box.shift(); keep(z, now); }
  tollmen.setPaid(z, s.pubkey, now + tollmen.PAID_MS, now);
  z.send(s, h.who === "town" ? `You hand over ${name}. It goes in a sack with a good deal else, and the staff goes up. "Mind how you go," says the man from Unthank.` : `You hand over ${name}. It goes in the box, and the lid goes down on it, and the pole goes up.`);
  z.roomFeed(TOLL_POST, `${s.name} pays the toll, and the pole goes up.`, s.pubkey, false);
  z.sendStatus(s);
  await settle.theft(z, s.pubkey, row.rowId);
  z.sendCtx(s);
  return true;
}
/** Over the bridge, past the men at it. Undefined: it is not theirs to say. */
export function bars(z: ZoneDO, s: Session, to: string, cameFrom: string | undefined, now: number): boolean | undefined {
  if (!held(z)) return undefined;
  const c = guards(z)[0];
  if (!c || c.target || contested(z) || owns(z, s.pubkey) || cameFrom === to || tollmen.paid(z, s.pubkey, now)) return false;
  if (!mem(z).asked.has(s.pubkey) && !(sideOf(c) === "nomad" && remembers(z, c, s.pubkey, now))) {
    ask(z, c, s, now);
    return mem(z).asked.has(s.pubkey);
  }
  if (sideOf(c) === "town") { z.send(s, `The staff stays where it is. "One meal," says the man from Unthank. "Or go round by the levels. I'm not going to fight you about it."`); return true; }
  turnOn(z, c, s, `You go to step past, and the pole is there before you are. "It's not that sort of a bridge," says ${manName(z, c)}.`);
  return true;
}
function turnOn(z: ZoneDO, c: Creature, s: Session, line: string): void {
  mem(z).asked.delete(s.pubkey);
  c.target = s.pubkey;
  if (!s.target) s.target = c.id;
  z.send(s, line, "dmgin");
  z.roomFeed(TOLL_POST, `${cap(manName(z, c))} goes for ${s.name}.`, s.pubkey, false);
  tollmen.joinIn(z, TOLL_POST, s, sideOf(c));
  z.refreshRoomCtx(TOLL_POST);
}
/** The first of the men at the post, every beat: he does the asking. */
export function guardTick(z: ZoneDO, c: Creature, now: number): void {
  if (c.roomId !== TOLL_POST || !held(z) || guards(z)[0] !== c || contested(z)) return;
  const asked = mem(z).asked;
  for (const pk of asked.keys()) if (z.sessions.get(pk)?.roomId !== TOLL_POST) asked.delete(pk);
  for (const s of tollmen.present(z, TOLL_POST, now)) {
    if (owns(z, s.pubkey) || tollmen.paid(z, s.pubkey, now)) continue;
    const mine = sideOf(c) === "nomad", a = asked.get(s.pubkey);
    if (mine && remembers(z, c, s.pubkey, now)) return turnOn(z, c, s, `"That's the one," says ${manName(z, c)}.`);
    if (!a) ask(z, c, s, now);
    else if (mine && now - a.at >= WAIT_MS) return turnOn(z, c, s, `"We've been civil," says ${manName(z, c)}, and the pole comes round.`);
  }
}
/** One of the men has been struck. A town man is the town's; and a holder who beats his own men has none. */
export function struck(z: ZoneDO, c: Creature, s: Session, now: number): void {
  if (sideOf(c) === "town") { if (!unthank.shunned(z, s.pubkey, now)) unthank.remember(z, s.pubkey, now); return; }
  if (!owns(z, s.pubkey)) return;
  z.send(s, "\"Right,\" says the hookman, and spits, and picks up the box. \"Hold it yourself.\" They go off along the road, and the box goes with them.", "dmgin");
  state(z).box = [];
  send(z, allGuards(z));
  nobodys(z, now);
}
export function walked(z: ZoneDO, s: Session): void { mem(z).asked.delete(s.pubkey); }

// ---- what a nomad does for the men, and what is in the box ------------------------------------------
async function feeds(z: ZoneDO, s: Session, arg: string, now: number): Promise<boolean> {
  if (!owns(z, s.pubkey) || s.roomId !== TOLL_POST || !guards(z).length) return false;
  const h = state(z), got = town.mealsMeant(z, s, arg);
  if (!got) return false;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  const short = Math.ceil(((ran(z) + FED_MS - (h.fed ?? 0)) / FED_MS) * MEALS - 0.05);
  if (short <= 0) { z.send(s, "\"We've eaten,\" says the hookman. \"Bring it when we haven't.\""); return true; }
  const rows: CarriedItem[] = [];
  let meals = 0;
  for (const r of got.rows) { if (meals >= short) break; rows.push(r); meals += got.each; }
  const gone = new Set(rows.map((r) => r.rowId));
  s.items = s.items.filter((c) => !gone.has(c.rowId));
  h.fed = Math.min(ran(z) + FED_MS, Math.max(ran(z), h.fed ?? 0) + (meals / MEALS) * FED_MS);
  const come = guards(z).length < MEN && ran(z) - (h.manAt ?? -DAY) >= DAY;
  if (come) { mint(z, "hookman", "nomad", now); h.manAt = ran(z); }
  keep(z, now);
  z.send(s, `You give the hookmen ${z.gearName(rows[0]!.itemId)}${rows.length > 1 ? ", and more like it" : ""}. ${h.fed! >= ran(z) + FED_MS * 0.9 ? "They eat it standing. \"That'll do us three days,\" says one." : "They eat it standing. \"That's a start,\" says one."}${come ? " Another comes in off the road at the smell of it, and is given a pole." : ""}`, "gain");
  z.roomFeed(TOLL_POST, `${s.name} feeds the hookmen.`, s.pubkey, false);
  z.sendStatus(s);
  z.refreshRoomCtx(TOLL_POST);
  await settle.thefts(z, s.pubkey, [...gone]);
  return true;
}
async function opens(z: ZoneDO, s: Session): Promise<void> {
  const h = state(z);
  if (!owns(z, s.pubkey)) return z.send(s, h.who === "town" ? "It is a sack, and it is going up to the alehouse." : "The lock on it is new, and it is not your lock.");
  if (z.inCombat(s)) return z.send(s, "Not while something is trying to kill you.");
  if (!h.box.length) return z.send(s, "You open the box. There is nothing in it but the smell of what was in it before.");
  // Out of the box, all there is room for, in one step; and the box as it is then is one
  // save with who is owed what was in it (settle.gift). So it is in one or the other, always.
  const out: CarriedItem[] = [];
  for (let c; h.box.length && (c = z.reserveItem(s, h.box[0]!.i, { condition: h.box[0]!.c ?? 100, acquiredAt: h.box[0]!.a, rowId: h.box[0]!.id })); h.box.shift()) out.push(c);
  if (!out.length) return z.send(s, "You open the box. There is plenty in it, and no room in your pack.");
  const had = out.map((c) => c.itemId), more = h.box.length;
  keep(z);
  const got = await settle.gift(z, s, out);
  z.sendStatus(s);
  z.sendCtx(s);
  const n = new Map<string, number>();
  for (const i of had) n.set(i, (n.get(i) ?? 0) + 1);
  z.send(s, `You open the box and take out ${[...n].map(([i, k]) => z.gearName(i) + (k > 1 ? ` (${k})` : "")).join(", ")}.${more ? " There is more in there than you can carry." : ""}${got ? "" : " It will take you a moment to get it all stowed."}`, "gain");
  z.roomFeed(TOLL_POST, `${s.name} unlocks the toll box, and empties it.`, s.pubkey, false);
}

// ---- carrying for the Bridge-Holder -----------------------------------------------------------------
/** Timber, to him, at the bridge. */
async function carries(z: ZoneDO, s: Session, arg: string, now: number): Promise<boolean> {
  const h = tollmen.holder(z), k = bridge.meant(z, arg);
  if (!h || h.roomId !== s.roomId || s.roomId !== TOLL_POST || held(z) || k?.kind !== "wood" || k.to) return false;
  if (h.target || z.inCombat(s)) return false;
  const st = state(z), was = st.gave[s.pubkey] ?? 0, before = st.timber ?? 0;
  // a load at a time: a week is all that any more of it would buy, and the rest stays on your back
  const all = loose(s).filter((c) => c.itemId === WOOD_ID), rows = all.slice(0, Math.min(LOAD - was, /^\d+$/.test(k.many ?? "") ? Math.max(1, Number(k.many)) : all.length));
  if (!rows.length) { z.send(s, "You have no split wood on you."); return true; }
  const gone = new Set(rows.map((r) => r.rowId));
  s.items = s.items.filter((c) => !gone.has(c.rowId));
  let now_ = was + rows.length;
  st.timber = before + rows.length;
  const enough = now_ >= LOAD;
  if (enough) {
    now_ = 0;
    st.friend[s.pubkey] = ran(z) + WEEK_MS;
    tollmen.setPaid(z, s.pubkey, now + tollmen.PAID_MS, now);
    grudges(z, s);
  }
  if (now_) st.gave[s.pubkey] = now_; else delete st.gave[s.pubkey];
  const third = before < THIRD_MAN && st.timber >= THIRD_MAN;
  if (third) mint(z, "hookman", undefined, now);
  keep(z, now);
  z.send(s, `You put ${bridge.stackWords(rows.length, 0)} down by the hut. The Bridge-Holder turns the top one over with his foot. ${enough ? "\"I know you now,\" he says. \"You walk over this as if it was yours. And you never saw me with any of that.\"" : "\"There's a winter in that,\" he says, \"if there was more of it.\""}`, "gain");
  z.roomFeed(TOLL_POST, `${s.name} puts timber down in front of the Bridge-Holder.`, s.pubkey, false);
  if (enough) for (const r of UNTHANK_ROOMS) z.roomFeed(r, `Word has come up the road that ${s.name} is carrying timber to the Bridge-Holder.`, undefined, false, "evt");
  if (third) { z.roomFeed(TOLL_POST, "Another hookman comes round the side of the hut with his coat still open, and is given a place to stand.", undefined, false); north(z, "Down by the river somebody is driving posts. The Bridge-Holder has another man on."); }
  z.sendStatus(s);
  z.refreshRoomCtx(TOLL_POST);
  await settle.thefts(z, s.pubkey, [...gone]);
  return true;
}
/** He lets this one by. */
export const friend = (z: ZoneDO, pk: string): boolean => (state(z).friend[pk] ?? 0) > ran(z);
/** Timber enough that he goes further than the bar on his walk. */
export const walksFar = (z: ZoneDO): boolean => (state(z).timber ?? 0) >= THIRD_MAN;

// ---- the wright's memory --------------------------------------------------------------------------------
export function grudges(z: ZoneDO, s: Session): void { state(z).grudge[s.pubkey] = { until: ran(z) + GRUDGE_MS, wood: AMENDS }; keep(z); }
export function grudge(z: ZoneDO, pk: string): number { const g = state(z).grudge[pk]; return g && g.until > ran(z) ? g.wood : 0; }
/** That much more of it made good. What is left. */
export function amends(z: ZoneDO, pk: string, n: number): number {
  const h = state(z), g = h.grudge[pk];
  if (!g) return 0;
  g.wood -= n;
  if (g.wood <= 0) delete h.grudge[pk];
  keep(z);
  return Math.max(0, g.wood);
}

// ---- falling, and going ---------------------------------------------------------------------------------------
const HIS_AGAIN = "Down by the river somebody is knocking a post in, and somebody else laughs. The Bridge-Holder has his bridge again.";
/** One of the men at the post is down, and by whose hand if it was anybody's. */
export function manDown(z: ZoneDO, now = Date.now()): void {
  if (!held(z) || allGuards(z).length) return;
  const h = state(z), town_ = h.who === "town", name = h.name;
  const back = tollmen.holder(z);
  if (town_) h.lost = ran(z);
  nobodys(z, now);
  chronicle.placeDown(z, TOLL_POST, back?.roomId === TOLL_POST ? "the road bridge, taken back by the Bridge-Holder" : town_ ? "the town's men, beaten off the road bridge" : `${name}'s men, beaten off the road bridge`);
  if (back && back.roomId === TOLL_POST) { h.idle = undefined; north(z, HIS_AGAIN); } // still on the road, he has it when he gets there (walksHome)
  else north(z, town_ ? "Word goes along the road that the town's men have been beaten off the bridge." : `Word goes along the road that ${name} has lost the bridge.`);
  z.refreshRoomCtx(TOLL_POST);
}
/** The Bridge-Holder is dead: what was carried to him is nobody's business now. */
export function holderFell(z: ZoneDO): void {
  const h = state(z);
  h.timber = undefined; h.gave = {}; h.friend = {}; h.came = h.met = undefined;
  keep(z);
}
function leaves(z: ZoneDO, now: number, line: string, heard: string): void {
  z.roomFeed(TOLL_POST, line, undefined, false);
  send(z, allGuards(z));
  changes(z, undefined, now);
  north(z, heard);
}

// ---- him, coming back for it ----------------------------------------------------------------------------------------
/** He is back in the world, and somebody has his bridge: he gathers his men up the road. */
export function setsOut(z: ZoneDO): void {
  state(z).came = 0;
  state(z).met = undefined;
  keep(z);
  north(z, "Along the west road iron is knocking on stone, a good many of them, not walking yet. The Bridge-Holder has come back for his bridge.");
}
async function comes(z: ZoneDO, p: Poles, dt: number, now: number): Promise<void> {
  const m = mem(z), h = m.h, him = p.him;
  if (!him) { // he is dead, and they were only there for him
    const left = p.his.filter((c) => !c.target);
    if (left.length) { for (const c of left) z.roomFeed(c.roomId, `${cap(manName(z, c))} looks round for the Bridge-Holder, and there is not one. He goes, and he does not go slowly.`, undefined, false); send(z, left); }
    return;
  }
  h.came = (h.came ?? 0) + dt;
  if (h.came < GATHER_MS) return;
  if (!h.met) { // the last stride of the walk is a beat before he is known to be there: `met`, and not the room, says it has been said
    const begun = him.roomId === TOLL_POST && !!him.target; // somebody was at him before he could open his mouth
    if (h.came >= LATE_MS) tollmen.goHome(z, him);
    else if (!begun && !await tollmen.march(z, him, TOLL_POST, now)) return;
    if (him.roomId !== TOLL_POST) return;
    h.met = true;
    keep(z, now);
    z.roomFeed(TOLL_POST, "The Bridge-Holder comes down the road with his men on either side of him. \"That's mine,\" he says, not loudly, and the poles go down.", undefined, false, "evt");
    m.blowAt = now + BLOW_MS / 2;
    for (const s of tollmen.present(z, TOLL_POST, now)) if (owns(z, s.pubkey) && !him.target) { him.target = s.pubkey; if (!s.target) s.target = him.id; z.send(s, "\"And you,\" says the Bridge-Holder.", "dmgin"); }
    return z.refreshRoomCtx(TOLL_POST);
  }
  if (now < m.blowAt) return;
  m.blowAt = now + BLOW_MS;
  blows(z, p, him, now);
}
/** The bridge was lost to nobody while he was still on the road to it: he and his men go on down, and it is his. */
export const homing = (z: ZoneDO): boolean => mem(z).homing !== undefined;
async function walksHome(z: ZoneDO, him: Creature | undefined, dt: number, now: number): Promise<void> {
  const m = mem(z);
  if (!him || z.events.get("tollwalk")?.phase === "active") { m.homing = undefined; return; } // out collecting, he comes back by himself
  if (m.homing === undefined && tollmen.atPost(him)) return;
  m.homing = (m.homing ?? 0) + dt;
  if (!(m.homing >= LATE_MS && tollmen.goHome(z, him)) && !await tollmen.march(z, him, TOLL_POST, now)) return;
  m.homing = undefined;
  north(z, HIS_AGAIN);
  z.refreshRoomCtx(TOLL_POST);
}
const BLOWS = [
  "Poles crack together, and somebody grunts, and somebody is down on one knee and up again.",
  "Two of them have their hooks locked and are walking round and round, breathing.",
  "A hook goes home, and there is a shout, and the iron foot of a pole comes round at the height of a head.",
];
/** The men at the post and his men go at one another. Whoever has a nomad to deal with deals with that. */
function blows(z: ZoneDO, p: Poles, him: Creature, now: number): void {
  const mine = guards(z), theirs = p.his.filter((c) => c.roomId === TOLL_POST);
  if (!mine.length) return manDown(z, now);
  const tmpl = (c: Creature) => z.world!.mobTemplates.get(c.templateId)!;
  const strike = (c: Creature, at: Creature[]): void => {
    if (c.target || c.stunned || c.hp <= 0) return;
    const foe = pick(at.filter((o) => o.hp > 0 && o !== him).length ? at.filter((o) => o.hp > 0 && o !== him) : at.filter((o) => o.hp > 0));
    if (!foe) return;
    foe.hp -= Math.max(1, randInt(tmpl(c).dmg_min, tmpl(c).dmg_max) - tmpl(foe).armor);
    if (foe === him) him.hp = Math.max(1, him.hp); // they drive him off, or a nomad kills him: he is not dragged away by the heels
  };
  for (const c of theirs) strike(c, mine);
  for (const c of mine) strike(c, theirs);
  z.roomFeed(TOLL_POST, pick(BLOWS), undefined, false);
  z.roomSound(TOLL_POST, "Poles are cracking together {dir}, and men are shouting.");
  const down = [...mine, ...theirs].filter((c) => c.hp <= 0 && c !== him);
  for (const c of down) z.roomFeed(TOLL_POST, `${cap(manName(z, c))} goes down, and is dragged off the road by the heels, and does not come back.`, undefined, false);
  if (down.length) send(z, down);
  if (him.hp <= tmpl(him).max_hp * DRIVEN_OFF && !him.target) {
    z.roomFeed(TOLL_POST, "The Bridge-Holder steps back, and looks at what is left of his men, and at the bridge. \"Keep it warm,\" he says. He goes, walking backwards as far as the ditch.", undefined, false, "evt");
    send(z, p.his.filter((c) => c.hp > 0));
    state(z).came = state(z).met = undefined;
    keep(z, now);
    north(z, "The knocking down by the river has stopped. The Bridge-Holder has been turned back.");
  } else if (!guards(z).length) manDown(z, now);
  z.markSimDirty();
  z.refreshRoomCtx(TOLL_POST);
}

// ---- every beat ---------------------------------------------------------------------------------------------------------
function townSends(z: ZoneDO, him: Creature | undefined, dt: number, now: number): void {
  const h = state(z);
  const may = !him && free(z) && !h.stand && bridge.whole(z) && town.stepOf(z) >= town.FILLING && (h.lost === undefined || ran(z) - h.lost >= QUIET_MS) && z.world!.mobTemplates.has(TOWN_MAN);
  if (!may) { h.idle = undefined; return; }
  h.idle = (h.idle ?? 0) + dt;
  if (h.idle < TOWN_WAITS_MS || isNight(now)) return;
  changes(z, "town", now);
  for (let i = 0; i < MEN; i++) mint(z, TOWN_MAN, "town", now);
  chronicle.placeUp(z, TOLL_POST, "the road bridge, held by the town");
  z.roomFeed(TOLL_POST, "Two men come down the road from Unthank with staves and a sack, and look at the river, and at each other, and take up the pole.", undefined, false, "evt");
  for (const r of UNTHANK_ROOMS) z.roomFeed(r, "The reeve has sent two men down to stand at the bridge. They were not the first two she asked.", undefined, false, "evt");
  z.refreshRoomCtx(TOLL_POST);
}
export async function tick(z: ZoneDO, now: number): Promise<void> {
  if (!stands(z)) return;
  const m = mem(z), dt = m.at ? Math.min(20_000, Math.max(0, now - m.at)) : 0; // as the country's own clock: a sleep is not time
  m.at = now;
  if (!z.sessions.size) return;
  const h = m.h;
  standBeat(z, dt, now);
  if (!held(z)) {
    const him = tollmen.holder(z);
    await walksHome(z, him, dt, now);
    townSends(z, him, dt, now);
  } else {
    const p = poles(z), men = p.guards;
    m.homing = undefined;
    if (!men.length) manDown(z, now);
    else {
      await comes(z, p, dt, now);
      if (!held(z)) return;
      if (men.some((c) => c.target) || p.him) { /* not in the middle of that */ }
      else if (h.who === "town" && (!bridge.whole(z) || town.stepOf(z) < town.FILLING)) leaves(z, now, "The two men from Unthank put the pole down across the stones, and pick up their sack, and go back up the road.", "The town has called its men home from the bridge.");
      else if (h.who !== "town" && (h.fed ?? 0) < ran(z)) {
        h.box = [];
        leaves(z, now, "\"Three days,\" says one of the hookmen. They put the pole down, and pick the box up, and go.", `Word goes along the road that ${h.name} did not feed the men at the bridge, and has no men at the bridge.`);
      }
    }
  }
  if ((h.stand || h.came !== undefined) && now - m.savedAt >= 60_000) keep(z, now);
}

// ---- what there is to see -------------------------------------------------------------------------------------------------
export function roomLines(z: ZoneDO, room: string): string[] {
  if (room !== TOLL_POST || !stands(z)) return [];
  const h = state(z);
  if (h.stand) return [`${h.stand.name} has the toll pole.`];
  return held(z) ? [h.who === "town" ? "Unthank's mark is chalked on the toll post." : `The toll post has ${h.name}'s name on it.`] : free(z) ? ["The toll pole is lying across the stones, and nobody has hold of it."] : [];
}
/** A close look at the post, the pole or the box. Null: the room's own look answers. */
export function look(z: ZoneDO, room: string, arg: string): string | null {
  if (room !== TOLL_POST || !stands(z)) return null;
  const a = arg.trim().toLowerCase().replace(/^(the|a|an) /, ""), h = state(z), old = country.roll(z, "bridge");
  if (/^((toll )?post|signs?|marks?|names?)$/.test(a)) {
    const now = h.who === "town" ? "It says, in chalk, in the reeve's square hand: THE TOWN'S. FREE TO THEM THAT GIVE. A MEAL FROM THE REST."
      : h.who ? `It says ${h.name}, cut with the point of a hook, and under that: ${TOLLS[h.toll ?? "meal"].sign}.`
      : tollmen.holder(z) ? "There is a hook cut in it, and nothing else. He did not think it wanted explaining." : "It has been scraped down to clean wood, and nobody has put anything on it yet.";
    return `A post as thick as a leg, let into the end of the bridge. ${now}${old ? ` Down the side, small, are the names of whoever has had it: ${old}.` : ""}`;
  }
  if (/^(toll )?pole$/.test(a) && free(z)) return "It is a bridge timber cut down, as long as the road is wide, with an iron foot. The middle of it is worn to the shape of hands. It has been put down, and it could be taken up.";
  if (/^((toll )?box|sack)$/.test(a) && held(z)) return h.who === "town" ? "It is a flour sack, with a good deal in it, and tied at the neck. Somebody has written ALEHOUSE on it." : `A box with a rope handle and a new lock. ${h.box.length ? h.box.length > 10 ? "It takes both hands to shift it." : "Something moves about in it when it is tipped." : "It sounds empty."}`;
  return null;
}
export function chips(z: ZoneDO, s: Session): string[] {
  if (s.roomId !== TOLL_POST || !stands(z) || z.inCombat(s)) return [];
  const h = state(z);
  if (owes(z, s)) return ["pay the toll"];
  if (free(z) && h.stand?.pk !== s.pubkey) return ["take the pole"];
  if (owns(z, s.pubkey) && guards(z).length) {
    const meal = town.mealOf(z, s);
    return [...(h.box.length ? ["open the box"] : []), ...(meal && (h.fed ?? 0) - ran(z) < FED_MS / 2 ? [`give ${z.gearName(meal.itemId).replace(/^(a|an|the) /i, "")}`] : []), ...(Object.keys(TOLLS) as Toll[]).filter((t) => t !== h.toll).map((t) => `toll ${t}`)];
  }
  const him = tollmen.holder(z);
  return him?.roomId === TOLL_POST && !him.target && !held(z) && loose(s).some((c) => c.itemId === WOOD_ID) ? ["give wood"] : [];
}
/** What was typed, if it is the bridge's to answer. */
export async function does(z: ZoneDO, s: Session, cmd: Command, now = Date.now()): Promise<boolean> {
  if (!stands(z)) return false;
  const arg = cmd.arg.trim(), a = arg.toLowerCase().replace(/^(up |the |a )+/, "");
  if (cmd.verb === "salvage" || cmd.verb === "unlock") if (await bridge.pulls(z, s, a, now)) return true;
  if ((cmd.verb === "build" || (cmd.verb === "repair" && a)) && await bridge.straps(z, s, a, now)) return true;
  if (s.roomId !== TOLL_POST) return false;
  switch (cmd.verb) {
    case "get": if (!/^(toll )?pole$/.test(a) || !free(z)) return false; takesPole(z, s, now); return true;
    case "ring": return sets(z, s, a);
    case "unlock": if (!(state(z).who === "town" ? /^(toll )?(box|sack|flour sack)$/ : /^(toll )?box$/).test(a) || !held(z)) return false; await opens(z, s); return true;
    case "offer": return await feeds(z, s, arg, now) || await carries(z, s, arg, now) || await pays(z, s, now);
    default: return false;
  }
}
/** What the reeve says of whoever has it. Null: it is as it always was. */
export function reeveSays(z: ZoneDO): string | null {
  const h = state(z);
  if (coming(z)) return "\"He's back, and he wants it back,\" says the reeve. \"I'd not be on that road just now. Or I would, if I were any good at it.\"";
  if (h.who === "town") return "\"That's our bridge,\" the reeve says, \"with our two men on it. I keep saying it to hear how it sounds.\"";
  return h.who ? `"${h.name} has the bridge," says the reeve. "I've written it down. I've left room under it."` : null;
}

