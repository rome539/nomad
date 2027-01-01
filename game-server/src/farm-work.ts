// WORK ON THE FARMS (2026-12-23; new-countries-plan.md, "What there is to do"). Four
// farmers, and what each wants done comes from how the farm stands at that hour:
//   the crop      by day, while it is dry: so many loads from the field to the roof. Rain
//                 on a half-carried crop spoils it for that day. Nothing comes in from under snow
//   the pigs      at dusk, any of the farm's that are still out: get behind them (`drive`)
//   the barn      at night: sit up in it. Something tries the door, and you had better stir
//   the reivers   a man dropped before they had the pig home, or the fire put out
//   a hurdle      the wind has had it down (hurdles.ts)
//   the wall      at Southfold, a gap closed with cut stone (stonework.ts)
//   and what is on their ground that should not be: rats, a nest, a beast (farm-trouble.ts)
// Each writes a note for whoever takes a piece of it on (2026-12-28). They can see what was done, and
// pay whoever did it when asked, note or no note: in
// food, dressings and goods, and through the door if it is night. A farm short of a pig, or
// of a rick, pays less till it has made that good (farms.ts).
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { CarriedItem } from "./world";
import { cap, fullMoonTonight, isDusk, isNight, nameMatches } from "./zone-util";
import { chance, pick, randInt, uuid } from "./rng";
import { FARM_ROOMS, PIG, RICK_YARD } from "./works-life";
import { FARMERS, FARMER_IDS, OLD_FARMER, WEAVER, WIDOW, YOUNG_FARMER } from "./farm-folk";
import { kin, stepNear } from "./wild-step";
import * as events from "./events";
import * as farms from "./farms";
import * as bigRaid from "./big-raid";
import * as jobs from "./jobs";
import * as stonework from "./stonework";
import * as steading from "./steading";
import * as hurdles from "./hurdles";
import * as farmTrouble from "./farm-trouble";
import { ROOM_FEATURES } from "./detail";
import * as unthank from "./unthank";

export type Chore = "crop" | "pigs" | "barn" | "reivers" | "fire" | "wall" | "hurdle" | farmTrouble.Trouble;
interface Crop { word: RegExp; on?: RegExp; chip: string; one: string; many: string; all: string; from: string; to: string; at: string; loose?: string }
interface Farm { by: string; the: string; his: string; sty: string; barn: string; barnName: string; door: string; crop: Crop }
export const FARMS: readonly Farm[] = [
  { by: OLD_FARMER, the: "the old farmer", his: "his", sty: "the-north-sty", barn: "northfold-barn", barnName: "Northfold Barn", door: "The bell on the string by the bed rings, once. Nobody has touched it.",
    crop: { word: /^((bean )?bundles?( of beans)?|beans?)$/, on: /^(frames?|racks?|haulm)$/, chip: "bundle", one: "a bundle of beans", many: "bundles of beans", all: "the beans", from: "the-drying-racks", to: "northfold-barn", at: "the racks to the barn", loose: "field-beans" } },
  { by: WEAVER, the: "the weaver", his: "her", sty: "nettle-sty", barn: "nettle-barn", barnName: "Nettle Barn", door: "The new plank at the bottom of the door bends in, slowly, and stops there.",
    crop: { word: /^((armfuls?|baskets?) of )?turnips?$/, chip: "turnips", one: "an armful of turnips", many: "armfuls of turnips", all: "the turnips", from: "the-turnip-patch", to: "nettle-barn", at: "the patch to the barn" } },
  { by: YOUNG_FARMER, the: "the young farmer", his: "his", sty: "southfold-sty", barn: RICK_YARD, barnName: "the rick yard", door: "One of the buckets along the wall goes over, and rolls, and nobody swears.",
    crop: { word: /^((pear )?baskets?( of pears)?|pears?)$/, chip: "basket", one: "a basket of pears", many: "baskets of pears", all: "the pears", from: "the-pear-trees", to: "southfold-house", at: "the trees to the house", loose: "windfall-pears" } },
  { by: WIDOW, the: "the widow", his: "her", sty: "endacre-sty", barn: "the-long-barn", barnName: "the Long Barn", door: "Down at the far door, a long way off in the dark, a latch lifts and is let down again.",
    crop: { word: /^((oat )?(sheaf|sheaves)( of oats)?|oats?)$/, chip: "sheaf", one: "a sheaf of oats", many: "sheaves of oats", all: "the oats", from: "the-oat-field", to: "the-long-barn", at: "the field to the Long Barn" } },
];
const byId = new Map(FARMS.map((f) => [f.by, f]));
export const LOADS = 6, LIFT_MS = 3_000;
export const WATCH_MS = 15 * 60_000, STIR_MS = 90_000;
const OWED_MS = 72 * 3_600_000; // how long a farmer remembers it
const DRIVE_MS = 4_000, STAY_PUT_MS = 20 * 60_000;

interface Owed { farm: string; chore: Chore; at: number; pay?: [string, number][] } // pay: as the note had it
interface Work {
  day: number;                                  // the world's day this is all about
  in: Record<string, number>;                   // farm -> loads under the roof
  hands: Record<string, Record<string, number>>; // "farm:crop" or "farm:pigs" -> who, and how much of it
  shut: Record<string, "done" | "wet">;         // "farm:chore" -> no more of that today
  watch: Record<string, { farm: string; ok?: boolean }>; // who has said they will sit up, where, and whether they have
  owed: Record<string, Owed[]>;
}
export const work = (z: ZoneDO, now = Date.now()): Work => {
  let w: Work | null = null;
  try { w = JSON.parse(z.events?.get("farmwork")?.data ?? "null") as Work | null; } catch { /* a fresh day */ }
  const day = farms.nightOf(now);
  return w && w.day === day ? w : { day, in: {}, hands: {}, shut: {}, watch: {}, owed: Object.fromEntries(Object.entries(w?.owed ?? {}).map(([who, o]): [string, Owed[]] => [who, o.filter((x) => now - x.at < OWED_MS)]).filter(([, o]) => o.length)) };
};
function keep(z: ZoneDO, w: Work): void {
  z.events.set("farmwork", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(w) });
  z.markSimDirty();
}
/** A farmer has seen it, and will pay for it. Once for each thing in a day, but every gap in a wall, every hurdle, and every note of what was put down. */
function owes(z: ZoneDO, w: Work, pubkey: string, farm: string, chore: Chore, now: number, pay?: [string, number][]): void {
  const mine = (w.owed[pubkey] ?? []).filter((o) => now - o.at < OWED_MS);
  if (chore !== "wall" && chore !== "hurdle" && !farmTrouble.TROUBLES.has(chore) && mine.some((o) => o.farm === farm && o.chore === chore && farms.nightOf(o.at) === w.day)) return;
  w.owed[pubkey] = [...mine, { farm, chore, at: now, ...(pay ? { pay } : {}) }];
  steading.helped(z, farm, pubkey); // and it goes toward how the farm stands
}
const pigsOf = (z: ZoneDO, f: Farm): Creature[] => kin(z, PIG).filter((c) => c.home === f.sty);
const astray = (z: ZoneDO, f: Farm): Creature[] => pigsOf(z, f).filter((c) => c.aloft === undefined && c.roomId !== f.sty);
const stolen = (z: ZoneDO, f: Farm): number => pigsOf(z, f).filter((c) => c.wild?.gone).length;
const burnt = (z: ZoneDO): boolean => farms.ricks(z).left < farms.RICKS;

// ---- the crop --------------------------------------------------------------------------------
const loads = new WeakMap<Session, { farm: string; at: number }>();
/** What was in your arms stays where you fell. */
export const died = (s: Session): void => { loads.delete(s); };
const cropOpen = (z: ZoneDO, w: Work, f: Farm, now: number): boolean => !isNight(now) && !steading.burnt(z, f.by) && !w.shut[`${f.by}:crop`] && !events.raining(z, f.crop.from) && !events.snowed(z, f.crop.from);
/** Two loads is what is paid for, and there are not two left for this one to have carried. */
const tooFew = (w: Work, f: Farm, who: string): boolean => (w.hands[`${f.by}:crop`]?.[who] ?? 0) + LOADS - (w.in[f.by] ?? 0) < 2;
const bare = (arg: string): string => arg.trim().toLowerCase().replace(/^(the|a|an) /, "");
/** "pears", said of a basket of them, is what windfall pears are called too (`loose`). */
const plain = (f: Farm, arg: string): boolean => !!f.crop.loose && /^(beans?|pears?)$/.test(bare(arg));
/** `get bundle`. True when it was the farm's crop you meant. */
export function lifts(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  const f = FARMS.find((x) => x.crop.from === s.roomId), w = f && work(z, now);
  if (!f || !w || !f.crop.word.test(bare(arg)) || !cropOpen(z, w, f, now)) return false;
  // some lying loose, and no note for the crop: it is those that are meant
  if (plain(f, arg) && z.ground?.get(s.roomId)?.includes(f.crop.loose!) && !jobs.notesOf(z, s, f.by).some(([, t]) => t.job.own === "crop")) return false;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (loads.get(s)) { z.send(s, "Your arms are full already."); return true; }
  loads.set(s, { farm: f.by, at: now });
  s.resting = false;
  z.send(s, `You get your arms round ${f.crop.one} and stand up with it.`);
  z.roomFeed(s.roomId, `${s.name} picks up ${f.crop.one}.`, s.pubkey, false);
  z.sendCtx(s);
  return true;
}
/** Asked for in its own field, on a day or at an hour when there is none to be had: why. Null when it was not the crop that was meant. */
export function noneToLift(z: ZoneDO, s: Session, arg: string, now = Date.now()): string | null {
  const f = FARMS.find((x) => x.crop.from === s.roomId);
  return f && f.crop.word.test(bare(arg)) ? whyNone(z, f, now) : null;
}
function whyNone(z: ZoneDO, f: Farm, now: number): string | null {
  const shut = work(z, now).shut[`${f.by}:crop`], all = cap(f.crop.all);
  if (steading.burnt(z, f.by)) return "There is nothing left here worth the carrying.";
  if (shut === "done") return `${all} are in. What is left is for tomorrow.`;
  if (shut === "wet") return `The rain got to ${f.crop.all}. What is out here now will rot, and there is no more to be done with it today.`;
  if (isNight(now)) return `It is too dark to be bringing in ${f.crop.all}. It is a job for daylight.`;
  if (events.snowed(z, f.crop.from)) return `${all} are under snow. They will keep there until it has gone, and not a load will come in before that.`;
  return events.raining(z, f.crop.from) ? `${all} are wet through. They can't go in under a roof like that. It will have to stop raining first.` : null;
}
/** In the field itself: how many loads are waiting, for as long as they can be carried (2027-01-01). */
export function lookLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  const f = FARMS.find((x) => x.crop.from === room), w = f && work(z, now);
  if (!f || !w || !cropOpen(z, w, f, now)) return [];
  const n = LOADS - (w.in[f.by] ?? 0);
  return [n === 1 ? `There is ${f.crop.one} here to be carried in.` : `There are ${COUNT[n]} ${f.crop.many} here to be carried in.`];
}
/** A close look at the crop: what it is like, and how many loads are waiting, or why there are none. */
export function look(z: ZoneDO, room: string, arg: string, now = Date.now()): string | null {
  const f = FARMS.find((x) => x.crop.from === room), a = bare(arg);
  if (!f || steading.burnt(z, f.by) || !(f.crop.word.test(a) || f.crop.on?.test(a))) return null;
  if (plain(f, arg) && z.ground?.get(room)?.includes(f.crop.loose!)) return null; // the loose ones, as `get` has it
  const all = f.crop.all.replace("the ", ""), like = Object.entries(ROOM_FEATURES[room] ?? {}).find(([k]) => k.split("|").includes(all))?.[1];
  return [like, whyNone(z, f, now) ?? lookLines(z, room, now)[0]].filter(Boolean).join(" ") || null;
}
/** `drop bundle`: under the roof it counts, and anywhere else it does not. */
export function sets(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  const l = loads.get(s), f = l && byId.get(l.farm);
  if (!l || !f || !f.crop.word.test(bare(arg).replace(/^(down )/, "").replace(/^(the|a|an) /, ""))) return false;
  if (plain(f, arg) && s.roomId !== f.crop.to && s.items?.some((c) => c.itemId === f.crop.loose)) return false; // the ones in your pack, and not the load, on the way there
  if (now - l.at < LIFT_MS) { z.send(s, "You have only just got it off the ground."); return true; }
  loads.delete(s);
  const w = work(z, now);
  if (s.roomId !== f.crop.to) z.send(s, `You put down ${f.crop.one}, in the wrong place. By the time you look round, something is eating it.`);
  else if (w.shut[`${f.by}:crop`]) z.send(s, w.shut[`${f.by}:crop`] === "wet" ? `You put it down with the rest. It is wet through, and it will be black in a week.` : `You put it down with the rest. That was one more than they needed.`);
  else {
    const n = (w.in[f.by] ?? 0) + 1, hands = w.hands[`${f.by}:crop`] ?? {};
    w.in[f.by] = n;
    hands[s.pubkey] = (hands[s.pubkey] ?? 0) + 1;
    w.hands[`${f.by}:crop`] = hands;
    z.roomFeed(s.roomId, `${s.name} brings in ${f.crop.one}.`, s.pubkey, false);
    if (n < LOADS) z.send(s, `You put down ${f.crop.one} where it is dry. ${cap(LEFT[LOADS - n] ?? "More")} to come.`);
    else {
      w.shut[`${f.by}:crop`] = "done";
      steading.gained(z, f.by);
      for (const [who, k] of Object.entries(hands)) if (k >= 2) owes(z, w, who, f.by, "crop", now);
      z.send(s, `You put down ${f.crop.one}, and that is the last of it. ${cap(f.crop.all)} are in. ${cap(f.the)} will have seen.`, "gain");
    }
    keep(z, w);
  }
  z.sendCtx(s);
  return true;
}
const LEFT = ["none", "one more", "two more", "three more", "four more", "five more"];

// ---- the pigs --------------------------------------------------------------------------------
const drove = new WeakMap<Session, number>();
/** `drive pig`. True: there was one here, or it was plainly a pig you meant. */
export async function drives(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (!/^((a|the) )?(farm )?(pigs?|sow|boar)?( (home|in))?$/.test(arg.trim().toLowerCase())) return false;
  const here = z.creaturesInRoom(s.roomId).filter((c) => c.templateId === PIG && c.hp > 0);
  if (!here.length) return false;
  const c = here.find((x) => x.home !== x.roomId && !x.asleep) ?? here.find((x) => x.home !== x.roomId), f = FARMS.find((x) => x.sty === c?.home);
  if (!c || !f) { z.send(s, "It is in its own sty already, and it looks at you to say so."); return true; }
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (now - (drove.get(s) ?? 0) < DRIVE_MS) { z.send(s, "You are still getting round behind it."); return true; }
  drove.set(s, now);
  c.asleep = false;
  c.sleepUntil = undefined;
  if (chance(0.2)) { z.send(s, pick(["The pig sits down.", "The pig turns round to see what you are pushing at, and wants to help.", "The pig has found something. It would like you to wait."])); return true; }
  const from = c.roomId;
  await stepNear(z, c, f.sty, now);
  if (c.roomId === from) { z.send(s, "The pig leans back against you, and stays where it is."); return true; }
  c.nextWanderAt = Math.max(c.nextWanderAt ?? 0, now + STAY_PUT_MS); // it stops where it was put
  const dir = z.world!.exits.get(from)?.find((e) => e.to_room === c.roomId)?.dir;
  z.send(s, `You get behind the pig and lean, and it goes ${dir ?? "on"}, grunting.`, undefined, undefined, [{ mob: PIG, act: "call", dir: dir ?? "" }]); // and it is heard, going that way
  if (!isDusk(now)) return true;
  const w = work(z, now), key = `${f.by}:pigs`, hands = w.hands[key] ?? {};
  hands[s.pubkey] = (hands[s.pubkey] ?? 0) + 1;
  w.hands[key] = hands;
  if (!astray(z, f).length && !w.shut[key]) {
    w.shut[key] = "done";
    steading.gained(z, f.by);
    for (const who of Object.keys(hands)) owes(z, w, who, f.by, "pigs", now);
    z.send(s, `That is the last of ${f.the}'s pigs in for the night.`, "gain");
  }
  keep(z, w);
  return true;
}

// ---- sitting up ---------------------------------------------------------------------------------
const lastBeat = new WeakMap<ZoneDO, number>();
/** How a watch is going: how long so far, when the noise comes, and since when it has gone unanswered. Not saved: a restart begins it again. */
interface Sat { night: number; ms: number; noise: number; rang?: number }
const sitting = new WeakMap<ZoneDO, Map<string, Sat>>();
const fresh = (night: number): Sat => ({ night, ms: 0, noise: randInt(4, 11) * 60_000 });
export function beat(z: ZoneDO, now: number): void {
  if (!z.world!.rooms?.has(RICK_YARD) || !z.events?.has("farmwork")) return;
  const dt = Math.min(5_000, Math.max(0, now - (lastBeat.get(z) ?? now)));
  lastBeat.set(z, now);
  if (z.activity) z.activity.farmBeats++;
  const w = work(z, now);
  let changed = false;
  for (const f of FARMS) { // rain on a crop with some of it carried
    if (!(w.in[f.by] ?? 0) || w.shut[`${f.by}:crop`] || !events.raining(z, f.crop.from)) continue;
    w.shut[`${f.by}:crop`] = "wet";
    steading.lost(z, f.by);
    changed = true;
    for (const s of z.sessions.values()) if (w.hands[`${f.by}:crop`]?.[s.pubkey] && !z.outOfWorld(s)) z.send(s, `The rain has got to ${f.crop.all} before you did. What is still out will rot now.`, "evt");
  }
  for (const [id, t] of z.jobsTaken ?? []) { // told when it happens, and kept: more may come
    if (t.settling || !ratsOut(z, t)) continue;
    const s = [...z.sessions.values()].find((x) => x.items.some((c) => c.journalId === id));
    if (!s) continue;
    if (changed) keep(z, w);
    finish(z, t, s.pubkey, now);
    z.send(s, `Something else has had the last of the rats. Take the note to ${byId.get(t.job.by)!.the}.`, "gain");
    return; // the day's work is written afresh, and the rest can wait a beat
  }
  if (isNight(now)) for (const s of z.sessions.values()) {
    const v = w.watch[s.pubkey], f = v && byId.get(v.farm);
    if (!v || !f || v.ok || s.roomId !== f.barn || s.hp <= 0 || z.outOfWorld(s)) continue;
    let all = sitting.get(z);
    if (!all) sitting.set(z, all = new Map());
    let m = all.get(s.pubkey);
    if (!m || m.night !== w.day) all.set(s.pubkey, m = fresh(w.day));
    if (m.rang) {
      if (s.lastActiveAt > m.rang) {
        m.rang = undefined;
        m.noise = Number.MAX_SAFE_INTEGER;
        z.send(s, "You get up and let whoever it is hear you do it. There is a silence with somebody in it, and then there is only the silence.");
      } else if (now - m.rang > STIR_MS) {
        all.set(s.pubkey, fresh(w.day));
        z.send(s, "You open your eyes. You had only meant to rest them. The straw has been moved about, and something that was on the hook is not on the hook. You will have to begin again.", "dmgin");
        continue;
      }
    } else if (m.ms >= m.noise) {
      m.rang = now;
      z.send(s, f.door, "evt");
    }
    m.ms += dt;
    if (m.ms >= WATCH_MS && !m.rang) {
      v.ok = changed = true;
      all.delete(s.pubkey);
      owes(z, w, s.pubkey, f.by, "barn", now);
      z.send(s, `You have sat up long enough. Whoever it was has thought better of it. ${cap(f.the)} will want to know. (ask at the house)`, "gain");
    }
  }
  if (changed) keep(z, w);
}

// ---- the reivers, and the fire ---------------------------------------------------------------------
export function drovenOff(z: ZoneDO, killer: Session | undefined, sty: string | undefined, now: number): void {
  const f = FARMS.find((x) => x.sty === sty);
  if (!killer || !f) return;
  const w = work(z, now);
  owes(z, w, killer.pubkey, f.by, "reivers", now);
  steading.gained(z, f.by);
  keep(z, w);
}
export function savedRick(z: ZoneDO, who: string[], now: number): void {
  const w = work(z, now);
  for (const pubkey of who) owes(z, w, pubkey, YOUNG_FARMER, "fire", now);
  keep(z, w);
}
/** A gap in the wall is closed, and these laid the stone. */
export function mended(z: ZoneDO, who: string[], now: number): void {
  const w = work(z, now);
  for (const pubkey of who) owes(z, w, pubkey, YOUNG_FARMER, "wall", now);
  keep(z, w);
}

/** A hurdle is up again, and this one did it. */
export function hurdled(z: ZoneDO, who: string, farm: string, now: number): void {
  const w = work(z, now);
  owes(z, w, who, farm, "hurdle", now);
  steading.gained(z, farm);
  keep(z, w);
}

// ---- asking, and being paid ---------------------------------------------------------------------------
// WHAT IT PAYS TURNS ABOUT (2026-12-29). It was two or three haunches for everything, and a night in a
// barn for two more dinners is nothing. Each piece of work has a round of its own now, a step on every day of the
// world: one thing worth the having (iron, a key, or what the forge wants for good work), and a meal
// with it. The four farms are never on the same step, and on any one farm no two kinds of work have a key up on the same day.
type Round = { goods: [string, number][]; food: [string, number] };
const HARD: Round[] = [
  { goods: [["wardens-key", 1]], food: ["smoked-haunch", 1] },
  { goods: [["iron", 3]], food: ["smoked-haunch", 2] },
  { goods: [["grave-pearl", 2]], food: ["salt-fish", 2] },
  { goods: [["boar-tusk", 3], ["bloodroot-poultice", 1]], food: ["smoked-haunch", 2] },
];
const LIGHT: Round[] = [
  { goods: [["iron", 1]], food: ["dried-meat", 2] },
  { goods: [["wolf-pelt", 1]], food: ["salt-fish", 2] },
  { goods: [["boar-tusk", 2]], food: ["dried-meat", 2] },
  { goods: [["bloodroot-poultice", 1], ["linen-dressing", 2]], food: ["smoked-haunch", 1] },
];
const MENDING: Round[] = [
  { goods: [["iron", 2]], food: ["smoked-haunch", 2] },
  { goods: [["grave-pearl", 1]], food: ["smoked-haunch", 2] },
  { goods: [["boar-tusk", 3]], food: ["salt-fish", 2] },
  { goods: [["iron", 3]], food: ["dried-meat", 2] },
];
const ROUNDS: Record<Chore, { from: number; of: Round[] }> = {
  barn: { from: 0, of: [
    { goods: [["strongbox-key", 1]], food: ["smoked-haunch", 1] },
    { goods: [["iron", 2]], food: ["dried-meat", 2] },
    { goods: [["grave-pearl", 1]], food: ["smoked-haunch", 2] },
    { goods: [["boar-tusk", 3]], food: ["salt-fish", 2] },
  ] },
  nest: { from: 1, of: HARD }, beast: { from: 2, of: HARD }, reivers: { from: 3, of: HARD },
  rats: { from: 0, of: LIGHT }, crop: { from: 1, of: LIGHT }, pigs: { from: 3, of: LIGHT },
  hurdle: { from: 2, of: LIGHT },
  fire: { from: 0, of: MENDING }, wall: { from: 2, of: MENDING },
};
const MEALS = new Set(Object.values(ROUNDS).flatMap((r) => r.of.map((x) => x.food[0])));
const isKey = (r: Round): boolean => r.goods.some(([id]) => id.endsWith("-key"));
/** What a farm hands over for one piece of work, on a day of the world. Going badly, it keeps the food and gives the goods.
 *  `more`: it can spare more (the reivers were kept off, or the farm is doing well). `again`: they have had one of that kind of work today, and it is no key. */
export function payFor(f: Farm, chore: Chore, trouble: number, more = false, day = farms.nightOf(Date.now()), again = false): [string, number][] {
  const { from, of } = ROUNDS[chore], n = of.length, i = (day + FARMS.indexOf(f) + from) % n;
  const r = again && isKey(of[i]!) ? of[(i + 1) % n]! : of[i]!;
  return trouble && !more ? r.goods : [...r.goods, [r.food[0], r.food[1] + (more ? 1 : 0)]];
}
export const trouble = (z: ZoneDO, f: Farm): number => stolen(z, f) + (burnt(z) ? 1 : 0) + (steading.stepOf(z, f.by) < steading.WORKING ? 1 : 0); // a bare farm has less to give
/** It can pay more than it need: they were all kept off, or the farm is doing well. */
const flush = (z: ZoneDO, f: Farm, now: number): boolean => bigRaid.grateful(z, now) || steading.stepOf(z, f.by) === steading.WELL;
const nameOf = (z: ZoneDO, id: string): string => z.world!.itemTemplates.get(id)?.name ?? "something";
/** Paid wherever they are found: nothing here is of what can be seen from the yard. */
export const THANKS: Record<Chore, string> = {
  wall: "has been down to look at the wall, and pushed it", hurdle: "has seen it from the window, and says it is straighter than it was",
  crop: "asks if it is all in, and all dry, and lets a breath go", pigs: "has counted them, and they come out right",
  barn: "asks if anybody came, and hears you out", reivers: "takes hold of your arm for a moment, and lets go of it", fire: "asks how much of the rick is black, and then how much of it is not, and nods at that",
  rats: "asks how big they were, and is sorry to have asked", nest: "asks if you are sure of her, and then asks again", beast: "asks which way it was facing, and finds somewhere to sit down",
};
/** Everything one farmer owes you, claimed in one step and then paid as a job is (jobs.payOut). */
async function settle(z: ZoneDO, s: Session, f: Farm, now: number): Promise<string | null> {
  for (const [id, t] of z.jobsTaken) if (t.job.by === f.by && t.settling?.to === s.pubkey) return jobs.payOut(z, s, id, t); // one that broke off
  const w = work(z, now), mine = (w.owed[s.pubkey] ?? []).filter((o) => now - o.at < OWED_MS), due = mine.filter((o) => o.farm === f.by);
  if (!due.length) return null;
  const left = mine.filter((o) => o.farm !== f.by);
  if (left.length) w.owed[s.pubkey] = left; else delete w.owed[s.pubkey];
  keep(z, w);
  const bad = trouble(z, f), pay = new Map<string, number>();
  // what the note said is what is paid; with no note, what was going on the day it was done
  const promised = (o: Owed): [string, number][] => o.pay ?? jobs.notesOf(z, s, f.by).find(([, t]) => t.job.own === o.chore && o.at >= t.at)?.[1].job.goods ?? payFor(f, o.chore, bad, flush(z, f, now), farms.nightOf(o.at));
  const short = due.some((o) => !promised(o).some(([id]) => MEALS.has(id))); // no meal with it: the farm is going badly
  for (const o of due) for (const [item, n] of promised(o)) pay.set(item, (pay.get(item) ?? 0) + n);
  // the note it was taken on goes with it, in the same step
  const notes = jobs.notesOf(z, s, f.by).filter(([, t]) => due.some((o) => o.chore === t.job.own && o.at >= t.at));
  for (const [c] of notes) z.jobsTaken.delete(c.journalId!);
  const id = "farm-" + uuid();
  z.jobsTaken.set(id, {
    job: { id, by: f.by, kind: "gather", region: "north", target: due[0]!.chore, n: 1, pay: "goods", diff: 1 }, at: now, by: s.pubkey,
    settling: {
      to: s.pubkey, bare: true, done: [], take: notes.map(([c]) => ({ rowId: c.rowId, serial: c.serial })),
      said: `${cap(f.the)} ${THANKS[due.at(-1)!.chore]}.${short ? ` "It's not what it should be," comes the answer, with a look at ${f.his} own boots. "It's what there is."` : ""}${notes.length ? ` The note goes back in ${f.his} pocket.` : ""}`,
      pay: [...pay].map(([itemId, n], i) => ({ itemId, n, verb: i ? "And there is" : "You are given" })),
    },
  });
  z.markSimDirty();
  await z.persist(true);
  const said = await jobs.payOut(z, s, id, z.jobsTaken.get(id)!);
  z.sendStatus(s);
  return said;
}
/** What is offered this one, today: or what their note of it says, if it is one that runs still. */
const offers = (z: ZoneDO, w: Work, f: Farm, c: Chore, who: string, now: number, beast?: string): [string, number][] => {
  const t = jobs.written(z, who, idFor(f, c, beast));
  if (t?.job.goods && (waits(c) || farms.nightOf(t.at) === w.day)) return t.job.goods;
  return payFor(f, c, trouble(z, f), flush(z, f, now), farms.nightOf(now), farmTrouble.TROUBLES.has(c) && !!w.hands[`${f.by}:${c}`]?.[who]);
};
/** What a farm wants done now. `chore`: it can be taken on, and `say` is what the note says; the rest is only told. */
interface Want { line: string; chore?: Chore; say?: string; n?: number; parts?: jobs.JobPart[]; diff?: number }
function wants(z: ZoneDO, s: Session, f: Farm, now: number): Want[] {
  const w = work(z, now), out: Want[] = [], Who = cap(f.the), night = isNight(now), bad = trouble(z, f);
  const pays = (c: Chore, beast?: string): string => {
    const all = new Map<string, number>();
    for (const [id, n] of offers(z, w, f, c, s.pubkey, now, beast)) all.set(id, (all.get(id) ?? 0) + n);
    return ` Pays: ${[...all].map(([id, n]) => n > 1 ? `${nameOf(z, id)} ×${n}` : nameOf(z, id)).join(" and ")}.`;
  };
  // what is wrong on the farm comes before what is wanted of it
  const ill = farmTrouble.seen(z, f.by), farm = steading.stead(f.by).name, part = (c: Creature): jobs.JobPart => ({ id: c.id, tmpl: c.templateId, name: nameOfBeast(z, c), n: 1 });
  if (f.by === YOUNG_FARMER && farms.ricks(z).fire) out.push({ line: `The rick is alight. There are buckets by it, and it wants them thrown.${pays("fire")}` });
  if (ill.men) out.push({ line: `There are men over the wall, by ${ill.men}. ${Who} would be glad to see them go back over it.` });
  if (ill.beast) out.push({ chore: "beast", parts: [part(ill.beast.c)], diff: jobs.fightDiff(z.world!.mobTemplates.get(ill.beast.c.templateId)!, "north"),
    say: `${Who} wants ${ill.beast.name} put down that has been about the farm.`, line: `Put down ${ill.beast.name} that is about the farm. It was seen by ${ill.beast.at}.${pays("beast", ill.beast.c.id)}` });
  if (ill.nest) out.push({ chore: "nest", parts: [part(ill.nest.c)], say: `${Who} wants the nest in ${ill.nest.at} cleared. It is the brood-rat that has to die, and the rest will thin.`, line: `There is a nest in ${ill.nest.at}. Kill the brood-rat, and the rest will thin.${pays("nest", ill.nest.c.id)}` });
  const share = w.hands[`${f.by}:rats`]?.[s.pubkey]; // a nest makes more as fast as they are killed: paid for once in a day
  if (ill.rats && share) out.push({ line: `The rats are thick still, and thickest by ${ill.rats.at}. You have done your share of them today.` });
  else if (ill.rats) out.push({ chore: "rats", n: ill.rats.n, say: `${Who} wants ${COUNT[ill.rats.n]} rats put down, anywhere on ${farm}'s ground. They are thickest by ${ill.rats.at}.`, line: `The rats have got thick, and thickest by ${ill.rats.at}. Put down ${COUNT[ill.rats.n]} of them, anywhere on ${farm}'s ground.${pays("rats")}` });
  const PAID = "Carry two loads or more yourself, and you are paid when all six are in.";
  if (cropOpen(z, w, f, now) && tooFew(w, f, s.pubkey)) out.push({ line: `${cap(f.crop.all)} are in, all but one load. There is no pay in the one.` });
  else if (cropOpen(z, w, f, now)) out.push({ chore: "crop", say: `${Who} wants ${f.crop.all} in before dark, and before it rains, from ${f.crop.at}. ${PAID}`, line: `Get ${f.crop.all} in before dark, and before it rains, ${f.crop.at}: ${LEFT[LOADS - (w.in[f.by] ?? 0)]?.replace(" more", "") ?? "six"} to carry. ${PAID}${pays("crop")}` });
  else if (w.shut[`${f.by}:crop`] === "wet") out.push({ line: `${cap(f.crop.all)} got wet. There is nothing to be done about it today.` });
  else if (!night && !w.shut[`${f.by}:crop`] && events.snowed(z, f.crop.from)) out.push({ line: `${cap(f.crop.all)} are under snow. They can stop there until it has gone.` });
  const down = f.by === YOUNG_FARMER ? stonework.gapsLeft(z) : 0;
  if (down) out.push({ chore: "wall", say: `${Who} wants a gap closed in the wall by the gate, with two blocks of cut stone.`, line: `The wall by the gate is down in ${["no", "one place", "two places", "three places"][down]}. Two blocks of cut stone would close a gap, and it is a pick and a strong back that gets them. ('mend wall', at the gate)${pays("wall")}` });
  const flat = !!hurdles.down(z, f.by), lies = hurdles.HURDLES[f.by]!.by;
  if (flat) out.push({ chore: "hurdle", say: `${Who} wants the hurdle by ${lies} stood up again and staked. A bundle of split wood would make the stakes.`, line: `The wind has had a hurdle down, by ${lies}. It wants standing up, and new stakes: a bundle of split wood would make them. ('mend hurdle', where it lies)${pays("hurdle")}` });
  if (isDusk(now)) { const n = astray(z, f).length; if (n) out.push({ chore: "pigs", say: `${Who} wants the pigs that are still out driven in before dark.`, line: `${n === 1 ? "There is a pig" : "There are pigs"} still out. Get behind and drive ${n === 1 ? "it" : "them"} in, before dark.${pays("pigs")}` }); }
  if (isDusk(now) || night) {
    const v = w.watch[s.pubkey];
    if (v?.farm === f.by) { if (!v.ok) out.push({ line: `You have said you will sit up in ${f.barnName}${night ? "" : ", once it is dark"}.` }); }
    else out.push({ chore: "barn", say: `${Who} wants somebody to sit up in ${f.barnName} tonight.`, line: `Sit up in ${f.barnName} tonight.${pays("barn")}` });
  }
  return out;
}
const farmerAt = (z: ZoneDO, s: Session, now: number): { f: Farm; door: boolean } | null => {
  const id = unthank.idsAt(z, s.roomId, now).find((x) => FARMER_IDS.has(x) && !steading.burnt(z, x)); // one with no farm has no work to give, only something to say
  if (id) return { f: byId.get(id)!, door: false };
  if (!isNight(now)) return null;
  const p = FARMERS.find((x) => x.home === s.roomId);
  return p && !steading.burnt(z, p.id) && unthank.stands(z) && !unthank.shut(z, now) && unthank.whereIs(z, p.id, now) === null ? { f: byId.get(p.id)!, door: true } : null;
};
/** The farmer behind the barred door here, by night: nobody the room shows. */
export const doorOf = (z: ZoneDO, s: Session, now = Date.now()): string | undefined => { const at = farmerAt(z, s, now); return at?.door ? at.f.by : undefined; };
/** A posting by its id. One for an animal is for that animal: with another in its place, the list has changed since it was read. */
const idFor = (f: Farm, c: Chore, beast?: string): string => `${jobs.OWN}${f.by}:${c}${beast ? ":" + beast : ""}`;
const idOf = (f: Farm, w: Want): string => idFor(f, w.chore!, w.parts?.[0]!.id);
/** What the farmer here has to be taken on, as postings (jobs.ts, own work). */
export function posts(z: ZoneDO, s: Session, now = Date.now()): jobs.Job[] {
  const at = farmerAt(z, s, now);
  if (!at || (at.door && fullMoonTonight(now) === "blood")) return [];
  const f = at.f;
  return wants(z, s, f, now).filter((w) => w.chore).map((w) => ({ id: idOf(f, w), by: f.by, kind: "gather", region: "north", own: w.chore, say: w.say, pay: "goods", goods: offers(z, work(z, now), f, w.chore!, s.pubkey, now, w.parts?.[0]!.id), n: w.n, parts: w.parts, diff: w.diff ?? (w.chore === "crop" || w.chore === "pigs" || w.chore === "rats" ? 1 : 2) }));
}
/** How it stands with a piece of work somebody has a note for. */
export function standing(z: ZoneDO, t: jobs.TakenJob, who: string, now = Date.now()): jobs.Stands {
  const f = byId.get(t.job.by)!, chore = t.job.own as Chore, w = work(z, now), key = `${f.by}:${chore}`;
  const lost = (say: string, late = false): jobs.Stands => ({ is: "lost", say: `${say} There is nothing to pay on it.`, late }), open = (say: string): jobs.Stands => ({ is: "open", say });
  if ((w.owed[who] ?? []).some((o) => o.farm === f.by && o.chore === chore && o.at >= t.at)) return { is: "done", say: `It is done. Take the note to ${f.the}.` };
  if (steading.burnt(z, f.by)) return lost("The farm has been burnt out.");
  if (chore === "wall") return stonework.gapsLeft(z) ? open("The wall is down still.") : lost("The wall is up again, and by other hands.");
  if (chore === "hurdle") return hurdles.down(z, f.by) ? open("It is lying there still.") : lost("It is up again, and by other hands.");
  if (lasts(chore)) {
    const n = t.job.n ?? 1, had = t.count ?? 0, more = farmTrouble.left(z, f.by, chore as farmTrouble.Trouble, t.job.parts?.[0]);
    if (chore === "rats") return more ? open(`${cap(COUNT[had]!)} of the ${COUNT[n]} ${had === 1 ? "is" : "are"} down.`) : had ? { is: "done", say: `There is not a rat left on the farm. Take the note to ${f.the}.` } : lost("There is not a rat left on the farm.");
    return more ? open(chore === "nest" ? "She is alive still." : "It is still about.") : lost(chore === "nest" ? "The nest is cleared, and by other hands." : "It is dead, and by other hands.");
  }
  if (w.day !== farms.nightOf(t.at)) return lost(chore === "barn" ? "That night has gone." : "That day has gone.", true);
  if (chore === "crop") return w.shut[key] === "wet" ? lost("The rain got to it first.") : w.shut[key] ? lost("It is all in, and by other hands.") : isNight(now) ? lost("It got dark with some of it still out.", true) : tooFew(w, f, who) ? lost("Other hands have it in, all but one load, and it takes two to be paid.") : open(`${cap(COUNT[w.in[f.by] ?? 0]!)} of the ${COUNT[LOADS]} loads ${w.in[f.by] === 1 ? "is" : "are"} in.${events.snowed(z, f.crop.from) ? " The rest are under snow, and cannot come in until it has gone." : ""}`);
  if (chore === "pigs") return w.shut[key] ? lost("They are all in, and by other hands.") : !isDusk(now) ? lost("It got dark before you had them in.", true) : astray(z, f).length ? open("They are not all in yet.") : lost("They have gone in by themselves.");
  return isDusk(now) || isNight(now) ? open(`A quarter of an hour of the dark in ${f.barnName} will do it.`) : lost("That night has gone.", true);
}
/** Work that does not end with the farm's day: a note for it lasts as any other does. */
export const lasts = (own: string | undefined): boolean => !!own && farmTrouble.TROUBLES.has(own);
/** The work on a farmer's note is done, and it is owed for. */
function finish(z: ZoneDO, t: jobs.TakenJob, who: string, now: number): void {
  const w = work(z, now), by = t.job.by, key = `${by}:${t.job.own}`;
  t.done = true;
  (w.hands[key] ??= {})[who] = 1;
  owes(z, w, who, by, t.job.own as Chore, now, t.job.goods);
  if (!w.shut[key]) { w.shut[key] = "done"; steading.gained(z, by); } // the farm is the better for it, once a day
  keep(z, w);
}
/** Some of the rats on a note put down, and no more to be found: something else had the rest, and it is done. */
const ratsOut = (z: ZoneDO, t: jobs.TakenJob): boolean => t.job.own === "rats" && !t.done && !!t.count && !steading.burnt(z, t.job.by) && !farmTrouble.left(z, t.job.by, "rats");
/** ...and one that stops running while they will not see you to settle it. The wall is no day's work either. */
export const waits = (own: string | undefined): boolean => own === "wall" || own === "hurdle" || lasts(own);
/** Somebody with a farmer's note has killed something. True: it was on the note (jobs.noteKill). */
export function killed(z: ZoneDO, s: Session, t: jobs.TakenJob, id: string, tmpl: string, room: string, now = Date.now()): boolean {
  const f = byId.get(t.job.by), chore = t.job.own, n = t.job.n ?? 1;
  if (!f || !lasts(chore) || t.done || steading.burnt(z, f.by) || !farmTrouble.counts(z, f.by, chore as farmTrouble.Trouble, t.job.parts?.[0], id, tmpl, room)) return false;
  t.count = (t.count ?? 0) + 1;
  if (t.count < n) { z.send(s, `That is ${COUNT[t.count]} of ${COUNT[n]} for ${f.the}.`); z.markSimDirty(); return true; }
  finish(z, t, s.pubkey, now);
  z.send(s, `${chore === "rats" ? `That makes ${COUNT[n]}.` : chore === "nest" ? "That is the end of the nest." : `That was the one on ${f.the}'s note.`} Take the note to ${f.the}.`, "gain");
  return true;
}
const nameOfBeast = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name ?? "a beast";
const COUNT = ["none", "one", "two", "three", "four", "five", "six"];
/** One of them taken on: the note is written, and a barn is sat up in from then. */
export async function takes(z: ZoneDO, s: Session, j: jobs.Job, now = Date.now()): Promise<string> {
  const f = byId.get(j.by)!, w = work(z, now), v = w.watch[s.pubkey];
  if (j.own === "barn" && v && !v.ok && v.farm !== f.by) return `"You've told ${byId.get(v.farm)!.the} you'd sit up over there," says ${f.the}. "I'd not take you off them."`;
  // your word was always enough for the barn, and it is still, with somebody else's note in your pack
  const held = j.own === "barn" && jobs.carrying(z, s);
  let said = held ? `You have a note on you already, so ${f.the} does not write another. "Your word will do."` : await jobs.take(z, s, j);
  const full = j.own === "barn" && said.startsWith(jobs.PACK_FULL);
  if (full) said = `You have no room in your pack for a note, so ${f.the} does not write one. "Your word will do."`;
  if (j.own !== "barn" || (!held && !full && !jobs.owes(z, s.pubkey, f.by, "barn"))) return said;
  const fresh = work(z, now); // read again: the note was waited on
  fresh.watch[s.pubkey] = { farm: f.by };
  sitting.get(z)?.delete(s.pubkey);
  keep(z, fresh);
  return `${said} "Sit where you can see the door," says ${f.the}. "And don't shut your eyes. They know when you've shut your eyes." A quarter of an hour of the dark will do it.`;
}
/** A note of theirs held out: paid if the work is done, put by if it never can be, and handed back if there is some left to do. */
export async function handsIn(z: ZoneDO, s: Session, note: CarriedItem, t: jobs.TakenJob, now = Date.now()): Promise<string> {
  const f = byId.get(t.job.by)!, st = standing(z, t, s.pubkey, now);
  if (ratsOut(z, t)) finish(z, t, s.pubkey, now);
  if (st.is === "done") { const paid = await settle(z, s, f, now); if (paid) return paid; }
  if (st.is !== "lost") return `${cap(f.the)} reads the note and gives it back. ${st.say}`;
  await jobs.doneWith(z, s, note);
  return `${cap(f.the)} reads the note, and puts it away. ${st.say}`;
}
/** Is it this one whose work `job` would be about, here? */
export const answersFor = (z: ZoneDO, s: Session, id: string, now = Date.now()): boolean => { const at = farmerAt(z, s, now); return !!at && !at.door && at.f.by === id; };
/** `job`, beside a farmer or at their door by night. True: it was theirs to answer. */
export async function job(z: ZoneDO, s: Session, arg: string, now = Date.now(), by?: string): Promise<boolean> {
  const at = farmerAt(z, s, now), said = arg.trim().toLowerCase();
  if (!at || (said && !/^(list|here|all|hand in|handin|turn in|done|take\b.*|accept\b.*)$/.test(said))) return false;
  const { f, door } = at;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (unthank.shunned(z, s.pubkey, now)) { z.send(s, "Nobody here will deal with you. They have not forgotten yet."); if (!door) unthank.turnAway(z, f.by, s, now); return true; }
  if (door && fullMoonTonight(now) === "blood") { z.send(s, "You knock. Nobody answers, and somebody has stopped breathing in order to do it."); return true; }
  const paid = await settle(z, s, f, now);
  if (paid) z.send(s, door ? `The bar comes up a hand's breadth. ${paid}` : paid, "gain");
  if (/^(take|accept)/.test(said)) {
    const v = work(z, now).watch[s.pubkey], up = posts(z, s, now);
    const word = said.replace(/^(take|accept)\s*/, ""), which: Chore | undefined = /nest|mother|brood/.test(word) ? "nest" : /\b(rats?|vermin)\b/.test(word) ? "rats" : /\b(beast|animal)\b/.test(word) || up.some((x) => x.own === "beast" && !!word && nameMatches(x.parts![0]!.name, word)) ? "beast" : /barn|sit|watch|night|rick/.test(word) ? "barn" : /pig|sow|boar/.test(word) ? "pigs" : /hurdle|fence|stake/.test(word) ? "hurdle" : /wall|gap|stone/.test(word) ? "wall" : f.crop.word.test(bare(word)) || nameMatches(f.crop.all, bare(word)) ? "crop" : undefined;
    const j = up.find((x) => x.own === which);
    if (j) z.send(s, await takes(z, s, j, now));
    else if (which === "barn" && !isDusk(now) && !isNight(now)) z.send(s, `"It's broad day," says ${f.the}. "Come and ask me when it's going."`);
    else if (which === "barn" && v?.farm === f.by) z.send(s, v.ok ? `"You've done tonight," says ${f.the}. "Go and sleep."` : "You have said you will already.");
    else z.send(s, `"Not that," says ${f.the}. "Not now." ('job' says what is wanted.)`);
  } else if (/^(hand|turn|done)/.test(said) && jobs.stray(z, s)) {
    if (!paid) z.send(s, jobs.stray(z, s)!);
  } else {
    const n = jobs.readHere(z, s, by, now), list = wants(z, s, f, now);
    if (list.length) z.send(s, [door ? `${cap(f.the)} says through the door what is wanted:` : `${cap(f.the)} wants:`, ...list.map((x) => `  ${x.chore ? `${n.get(idOf(f, x))}. ` : ""}${x.line}`),
      ...(list.some((x) => x.chore) ? ["'job take <number>' takes one on, and there is a note of it; 'job hand in' settles it."] : [])].join("\n"));
    else if (!paid) z.send(s, `"Nothing just now," says ${f.the}. "There will be."`);
  }
  if (!door) unthank.speak(z, f.by, s, now);
  z.sendCtx(s);
  return true;
}
/** How matters stand, from the one who has to stand it. */
export function news(z: ZoneDO, id: string, now = Date.now()): string | null {
  const f = byId.get(id);
  if (!f) return null;
  if (steading.burnt(z, id)) return steading.news(z, id);
  const gone = stolen(z, f), w = work(z, now);
  if (farms.ricks(z).fire) return `"The rick's alight," says ${f.the}. "Get a bucket. Don't stand there, get a bucket."`;
  const ill = chance(2 / 3) ? farmTrouble.news(z, id, f.the) : null; // and now and then they talk of something else
  if (ill) return ill;
  if (steading.stepOf(z, id) === steading.BARE) return steading.news(z, id); // before the pig: a bare farm is always one short
  if (!gone && bigRaid.grateful(z, now)) return `"They went home with nothing," says ${f.the}. "The whole pack of them. I've been in to look at the pigs four times."`;
  if (gone) return gone > 1 ? `"They had both the pigs," says ${f.the}. "I still put the water out. I don't know why I do that."` : `"They had one of the pigs," says ${f.the}. "The other one won't eat. It'll be a while before I can buy again."`;
  if (burnt(z)) return `"That was a winter's feed, that rick," says ${f.the}. "We'll all be short till it's built again."`;
  if (w.shut[`${id}:crop`] === "wet") return `"Rain got to ${f.crop.all}," says ${f.the}. "Well. The pigs aren't proud."`;
  if (hurdles.down(z, id)) return `"That wind's had a hurdle down, by ${hurdles.HURDLES[id]!.by}," says ${f.the}. "It wants a stake or two, and somebody to hold the other end."`;
  const stands = steading.news(z, id);
  if (stands) return stands;
  return id === YOUNG_FARMER && w.shut[`${id}:crop`] !== "done" ? stonework.news(z) : w.shut[`${id}:crop`] === "done" ? `"${cap(f.crop.all)} are in," says ${f.the}. "Now it can do what it likes."` : null;
}
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  const l = loads.get(s);
  if (!l && !FARM_ROOMS.has(s.roomId)) return []; // asked for everybody in the world, every time
  const out: string[] = [], w = work(z, now);
  const f = FARMS.find((x) => x.crop.from === s.roomId);
  if (l) { const g = byId.get(l.farm)!; if (g.crop.to === s.roomId) out.push(`drop ${g.crop.chip}`); }
  else if (f && cropOpen(z, w, f, now)) out.push(`get ${f.crop.chip}`);
  if (isDusk(now) && z.creaturesInRoom(s.roomId).some((c) => c.templateId === PIG && c.home !== c.roomId && c.hp > 0)) out.push("drive pig");
  const at = farmerAt(z, s, now);
  if (at && (at.door || z.litFor(s)) && !unthank.shunned(z, s.pubkey, now)) { // a farmer in the dark is not told of; a door is known
    const mine = jobs.chips(z, s, now); // what was read out, by its number, or the note that is in your hand
    out.push("job list", ...mine);
    if (!mine.length && (isDusk(now) || isNight(now)) && (!w.watch[s.pubkey] || (w.watch[s.pubkey]!.ok && w.watch[s.pubkey]!.farm !== at.f.by))) out.push("job take barn");
  }
  return out;
}
