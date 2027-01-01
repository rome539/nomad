// WORK IN UNTHANK (2026-12-22; new-countries-plan.md, "Unthank's jobs"). Each of the
// town's people deals where they stand, by daylight, and all of them in the alehouse at
// dusk; at night their doors are shut. The reeve, the bonesetter and the alewife post
// jobs, and those are the keeper's kind of job in every way but whose they are (jobs.ts).
// The wright wants timber for the bridge (bridge.ts). The skinner's trade is here: he
// buys trophies, a few kinds at a time, each paid once a posting to each of us, in food.
// On a market day (north-events.ts) he takes every kind there is, once each that day.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import type { CarriedItem, ItemTemplate } from "./world";
import { cap, fullMoonTonight, nameMatches } from "./zone-util";
import { pick, randInt, uuid } from "./rng";
import { SKINNER_BOARD, SKINNER_CHURN_MAX_MS, SKINNER_CHURN_MIN_MS, SKINNER_RATE, TALLOW_ID } from "./zone-data";
import { FARM_ROOMS } from "./works-life";
import * as jobs from "./jobs";
import * as settle from "./settle";
import * as supply from "./supply";
import { shopOf } from "./gate";
import * as unthank from "./unthank";
import * as cutter from "./letter-cutter";
import { NEW_IDS } from "./new-folk";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as farmWork from "./farm-work";
import * as town from "./town";
import * as whereabouts from "./whereabouts";

const ALEWIFE = "the-alewife", SKINNER = "the-skinner", WRIGHT = "the-wright";
const SELL_CHIPS = 6; // on a market day a full pack is a long row
const DEALS = new Set(["the-reeve", "the-bonesetter", "the-alewife", SKINNER, WRIGHT, ...NEW_IDS]);
const dealers = (z: ZoneDO, s: Session): string[] => unthank.idsAt(z, s.roomId).filter((id) => DEALS.has(id) && town.deals(z, id));
/** One who would deal, if the town were not shut up (town.ts). */
const idle = (z: ZoneDO, s: Session): string | undefined => unthank.idsAt(z, s.roomId).find((id) => DEALS.has(id) && !town.deals(z, id));

// ---- the skinner -------------------------------------------------------------------
interface Skins { up: string[]; next: number; paid: Record<string, string[]>; fair?: { id: string; paid: Record<string, string[]> } }
/** Everything a creature is killed for, and which of it comes off this country's own. */
const known = new WeakMap<object, { all: ItemTemplate[]; here: Set<string> }>();
function trophies(z: ZoneDO): { all: ItemTemplate[]; here: Set<string> } {
  const world = z.world!;
  let k = known.get(world);
  if (!k) {
    const ids = new Set<string>(), here = new Set<string>();
    const north = new Set(world.mobSpawns.filter((p) => ["north", "goodleave"].includes(world.rooms.get(p.room_id)?.region ?? "")).map((p) => p.template_id));
    for (const t of world.mobTemplates.values()) {
      if (!t.loot_item) continue;
      ids.add(t.loot_item);
      if (north.has(t.id)) here.add(t.loot_item);
    }
    const all = [...ids].map((id) => world.itemTemplates.get(id)).filter((t): t is ItemTemplate => !!t && z.isTrophy(t.id) && !t.edible && t.barter >= 2);
    known.set(world, k = { all, here });
  }
  return k;
}
/** What a trophy fetches: food that keeps, by its worth. A stack is eight; past that, a second kind. */
export function skinPay(worth: number): [string, number][] {
  const heal = worth * SKINNER_RATE;
  const [food, each] = worth <= 3 ? ["hardtack", 4] as const : worth <= 4 ? ["dried-meat", 8] as const : worth <= 10 ? ["smoked-haunch", 12] as const : ["salt-fish", 14] as const;
  const n = Math.max(1, Math.min(8, Math.round(heal / each)));
  const over = Math.round((heal - n * each) / 12);
  return over >= 1 && n === 8 ? [[food, n], ["smoked-haunch", Math.min(8, over)]] : [[food, n]];
}
function skins(z: ZoneDO, now: number): Skins {
  let b: Skins | undefined;
  try { b = JSON.parse(z.events.get("skins")?.data ?? "null") ?? undefined; } catch { /* a fresh one */ }
  if (b && now < b.next) return b;
  // one off this country's own, one that anybody might have, and the rest as they come
  const { all, here } = trophies(z), up: string[] = [];
  const add = (from: ItemTemplate[]) => { const left = from.filter((t) => !up.includes(t.id)); if (left.length) up.push(pick(left).id); };
  add(all.filter((t) => here.has(t.id)));
  add(all.filter((t) => t.barter <= 6));
  while (up.length < Math.min(SKINNER_BOARD, all.length)) add(all);
  b = { up, next: now + randInt(SKINNER_CHURN_MIN_MS, SKINNER_CHURN_MAX_MS), paid: {}, ...(b?.fair ? { fair: b.fair } : {}) };
  putSkins(z, b);
  return b;
}
function putSkins(z: ZoneDO, b: Skins): void {
  z.events.set("skins", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(b) });
  z.markSimDirty();
}
/** What he has had off this one today, on a market day; undefined on any other. */
function fairPaid(z: ZoneDO, b: Skins, pubkey: string): string[] | undefined {
  const m = z.events.get("market");
  if (m?.phase !== "active" || !unthank.trading(z)) return undefined;
  return b.fair?.id === m.data ? b.fair!.paid[pubkey] ?? [] : [];
}
/** Would he buy this kind now, and has he had one off this one already? */
const buying = (b: Skins, fair: string[] | undefined, id: string): boolean => !!fair || b.up.includes(id);
const had = (b: Skins, fair: string[] | undefined, pubkey: string): string[] => [...(b.paid[pubkey] ?? []), ...(fair ?? [])];
const nameOf = (z: ZoneDO, id: string): string => z.world!.itemTemplates.get(id)?.name ?? "something";
const payWords = (z: ZoneDO, pay: [string, number][]): string => pay.map(([id, n]) => n > 1 ? `${nameOf(z, id)} ×${n}` : nameOf(z, id)).join(" and ");
// THE SKINNER AND THE WRIGHT WRITE IT DOWN TOO (2026-12-28). His is one trophy, and it is good after
// the wire has changed; hers is a load for the bridge, and pays what the bridge pays, which is nothing.
const LOAD = { wood: 5, iron: 2 } as const;
export function posts(z: ZoneDO, s: Session, now = Date.now()): jobs.Job[] {
  const here = unthank.shunned(z, s.pubkey, now) ? [] : dealers(z, s), out: jobs.Job[] = [];
  if (here.includes(SKINNER)) {
    const b = skins(z, now), fair = fairPaid(z, b, s.pubkey), done = had(b, fair, s.pubkey);
    if (!fair) for (const id of b.up) if (!done.includes(id)) out.push({ id: `${jobs.OWN}${SKINNER}:${id}`, by: SKINNER, kind: "gather", region: "north", own: "skin", target: id, n: 1, say: `The skinner wants ${nameOf(z, id)}.`, pay: "goods", goods: skinPay(z.world!.itemTemplates.get(id)?.barter ?? 0), diff: 2 });
  }
  if (here.includes(WRIGHT) && !bridgeHold.grudge(z, s.pubkey)) {
    const w = bridge.wanted(bridge.state(z));
    for (const k of ["wood", "iron"] as const) if (w[k]) {
      const n = Math.min(w[k], LOAD[k]);
      out.push({ id: `${jobs.OWN}${WRIGHT}:${k}`, by: WRIGHT, kind: "gather", region: "north", own: k, target: k, n, say: `The wright wants ${k === "wood" ? bridge.stackWords(n, 0) : bridge.stackWords(0, n)} for the bridge, on the stack in her yard.`, pay: "goods", diff: 1 });
    }
  }
  return out;
}
/** How it stands with one of those, for whoever holds the note. */
export function standing(z: ZoneDO, t: jobs.TakenJob, who: string, now = Date.now()): jobs.Stands {
  const j = t.job;
  if (j.by === SKINNER) {
    const b = skins(z, now), held = z.sessions.get(who)?.items.some((c) => c.itemId === j.target && !c.equipped);
    if (had(b, fairPaid(z, b, who), who).includes(j.target!)) return { is: "lost", say: "He has had one of those off you already." };
    return held ? { is: "done", say: "You have one on you. Take it to the skinner, and the note." } : { is: "open", say: "You have not got one on you yet." };
  }
  const n = t.count ?? 0;
  if (!bridge.wanted(bridge.state(z))[j.own as "wood" | "iron"]) return { is: "lost", say: `She has all the ${j.own} she wants for it now.` };
  return { is: "open", say: `${n ? n : "None"} of the ${j.n} ${n === 1 ? "is" : "are"} on the stack.` };
}
/** So much has gone on the stack: it comes off the note of whoever put it there, and she has the note back when it is all there. */
export async function stacked(z: ZoneDO, s: Session, k: "wood" | "iron", n: number): Promise<void> {
  for (const [c, t] of jobs.notesOf(z, s, WRIGHT)) if (t.job.own === k) {
    t.count = (t.count ?? 0) + n;
    z.markSimDirty();
    if (t.count < (t.job.n ?? 1)) continue;
    await jobs.doneWith(z, s, c);
    z.send(s, "\"That's what I asked for,\" says the wright. She has her note back off you, and it goes on the nail with the others.", "gain");
    z.sendCtx(s); // nothing left to hand in
    return;
  }
}
const asked = (z: ZoneDO, s: Session, by: string, n: Map<string, number>, now: number): string[] => posts(z, s, now).filter((j) => j.by === by).map((j) => `  ${n.get(j.id)}. ${j.say} It pays nothing.`);
/** Taking it on by its number, or by a word of it, whoever here it belongs to; and a note handed to whoever wrote it.
 *  Asked before anybody answers `job`: a farmer at the alehouse used to answer for the whole room. True: it was dealt with. */
export async function takesOrHands(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (z.world!.entryRooms?.has(s.roomId)) return false;
  const a = arg.trim(), take = /^(take|accept|do)\s+(.+)$/i.exec(a), hand = /^(hand in|handin|turn in|deliver|done|finish|claim)\s*(.*)$/i.exec(a);
  if (!take && !hand) return false;
  const off = take && jobs.walkedOff(z, s, a, now);
  if (off) { z.send(s, off); return true; }
  const here = jobs.present(z, s, now);
  if (!here.length || (farmWork.doorOf(z, s, now) && fullMoonTonight(now) === "blood")) return false; // nobody comes to a door on that night
  const no = bar(z, s, now);
  if (no) { if (farmWork.doorOf(z, s, now)) return false; z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, here[0]!, s, now); return true; }
  if (hand) {
    const notes = jobs.notesHere(z, s, hand[2]!, now);
    if (!notes.length) return false;
    const [note, t] = notes.find(([, x]) => jobs.ready(z, x)) ?? notes[0]!, by = t.job.by;
    if (!t.job.own) return job(z, s, a, now); // off a board, and settled as all of those are, and by nobody else who is here
    z.send(s, by === SKINNER ? await skinNote(z, s, note, t, now) : by === WRIGHT ? await wrightNote(z, s, note, t) : await farmWork.handsIn(z, s, note, t, now));
    if (!farmWork.doorOf(z, s, now)) unthank.speak(z, by, s, now);
    z.sendCtx(s);
    return true;
  }
  const j = jobs.findJob(z, s, take![2]!, now);
  if (!j && !/^\d+$/.test(take![2]!)) return false; // a word that is nobody's posting: whoever is here says so
  if (!j) { z.send(s, "That is not one of them. 'job' shows what is wanted."); return true; }
  if (j === "stale") {
    z.send(s, "That has changed since you read it. Here is what is wanted now; choose again.");
    await everybody(z, s, now);
    return true;
  }
  if (DEALS.has(j.by) && !town.deals(z, j.by)) { z.send(s, town.nothingDoing(j.by)); return true; }
  z.send(s, j.own && j.by !== SKINNER && j.by !== WRIGHT ? await farmWork.takes(z, s, j, now) : await jobs.take(z, s, j));
  if (!farmWork.doorOf(z, s, now)) unthank.speak(z, j.by, s, now);
  z.sendCtx(s);
  return true;
}
/** `job`: what everybody here wants, a farmer and the town's own. True: there was somebody. */
export async function everybody(z: ZoneDO, s: Session, now = Date.now()): Promise<boolean> {
  const farm = await farmWork.job(z, s, "", now), rest = (!farm || dealers(z, s).length > 0) && await job(z, s, "", now);
  return farm || rest;
}
async function skinNote(z: ZoneDO, s: Session, note: CarriedItem, t: jobs.TakenJob, now: number): Promise<string> {
  const st = standing(z, t, s.pubkey, now);
  if (st.is === "done") return await sell(z, s, nameOf(z, t.job.target!), now) ?? st.say;
  if (st.is === "open") return `The skinner reads his note and gives it back. ${st.say}`;
  await jobs.doneWith(z, s, note);
  return `The skinner reads his note, and puts it in his apron. ${st.say}`;
}
async function wrightNote(z: ZoneDO, s: Session, note: CarriedItem, t: jobs.TakenJob): Promise<string> {
  const st = standing(z, t, s.pubkey), k = t.job.own!;
  if (st.is === "lost") { await jobs.doneWith(z, s, note); return `The wright reads her note, and has it back off you. ${st.say}`; }
  return `The wright reads her note and gives it back. ${st.say} ('give ${k} for the bridge', in her yard.)`;
}
function skinLines(z: ZoneDO, s: Session, now: number, by?: string): string[] {
  const b = skins(z, now), fair = fairPaid(z, b, s.pubkey), done = new Set(had(b, fair, s.pubkey));
  const all = new Set(trophies(z).all.map((t) => t.id));
  const n = jobs.readHere(z, s, by, now), num = (id: string): string => { const k = n.get(`${jobs.OWN}${SKINNER}:${id}`); return k ? `${k}. ` : ""; };
  const show = fair ? [...new Set([...s.items.filter((c) => all.has(c.itemId)).map((c) => c.itemId)])] : b.up;
  if (fair && !show.length) return ["The skinner is buying anything that came off a beast today, of any kind, and you have nothing like that on you."];
  return [fair ? "The skinner is buying anything that came off a beast today. You have:" : "The skinner is buying:", ...show.map((id) => `  ${num(id)}${cap(nameOf(z, id))}. Pays: ${payWords(z, skinPay(z.world!.itemTemplates.get(id)?.barter ?? 0))}.${done.has(id) ? " (paid)" : !fair && s.items.some((c) => c.itemId === id) ? " (you have one)" : ""}`),
    fair ? "'sell <trophy>' hands one over. He pays each of us once for a kind today." : "'sell <trophy>' hands one over. He pays each of us once for a kind while it is up. 'job take <number>' has him write it down, and he keeps to what he has written."];
}
/** Does this word mean a trophy of yours, wanted or not? Wanted ones first. */
function trophyOf(z: ZoneDO, s: Session, word: string, b: Skins): CarriedItem | undefined {
  const { all } = trophies(z), kinds = new Set(all.map((t) => t.id));
  const fair = fairPaid(z, b, s.pubkey), done = had(b, fair, s.pubkey);
  const noted = new Set(jobs.notesOf(z, s, SKINNER).map(([, t]) => t.job.target));
  const rank = (c: CarriedItem) => (noted.has(c.itemId) || buying(b, fair, c.itemId) ? 0 : 4) + (done.includes(c.itemId) ? 2 : 0) + (c.serial !== null ? 1 : 0); // a sealed one last
  return s.items.filter((c) => kinds.has(c.itemId) && !c.equipped && nameMatches(nameOf(z, c.itemId), word)).sort((x, y) => rank(x) - rank(y))[0];
}
async function sell(z: ZoneDO, s: Session, word: string, now: number): Promise<string | null> {
  const b = skins(z, now), item = trophyOf(z, s, word, b);
  if (!item) return null;
  const name = nameOf(z, item.itemId), fair = fairPaid(z, b, s.pubkey);
  const note = jobs.notesOf(z, s, SKINNER).find(([, t]) => t.job.target === item.itemId); // he keeps to what he has written, whatever is on the wire now
  if (!note && !buying(b, fair, item.itemId)) return `The skinner turns ${name} over and hands it back. "Not today," he says. "Ask me again."`;
  if (had(b, fair, s.pubkey).includes(item.itemId)) return `"I've had one of those off you," says the skinner. "Let somebody else."`;
  // the claim, in one step before anything is waited on; then it is paid as a job is, and
  // a sale that breaks off halfway is finished the next time he is asked (jobs.payOut)
  if (note || b.up.includes(item.itemId)) b.paid[s.pubkey] = [...(b.paid[s.pubkey] ?? []), item.itemId];
  if (fair) {
    const id = z.events.get("market")!.data!;
    b.fair = { id, paid: { ...(b.fair?.id === id ? b.fair.paid : {}), [s.pubkey]: [...fair, item.itemId] } };
  }
  putSkins(z, b);
  supply.takeIn(z, shopOf(z, s.roomId), item.itemId); // the hide is the town's leather after (5.2)
  const id = "skin-" + uuid();
  if (note) z.jobsTaken.delete(note[0].journalId!);
  z.jobsTaken.set(id, {
    job: { id, by: SKINNER, kind: "gather", region: "north", target: item.itemId, n: 1, pay: "goods", diff: 1 }, at: now, by: s.pubkey,
    settling: {
      to: s.pubkey, bare: true, done: [], take: [...(note ? [note[0]] : []), item].map((c) => ({ rowId: c.rowId, serial: c.serial })),
      said: `The skinner takes ${name} to the light, looks at the back of it, and ${s.roomId === "the-skin-yard" || (fair && s.roomId === "the-town-green") ? "hangs it on the wire" : "puts it by to go on his wire"}.${note ? " His note goes in his apron." : ""}`,
      pay: skinPay(z.world!.itemTemplates.get(item.itemId)?.barter ?? 0).map(([itemId, n], i) => ({ itemId, n, verb: i ? "He adds" : "He pays you" })),
    },
  });
  z.markSimDirty();
  await z.persist(true);
  const said = await jobs.payOut(z, s, id, z.jobsTaken.get(id)!);
  z.sendStatus(s);
  z.sendCtx(s);
  return said;
}
/** A sale of his that broke off: finished before anything else is done with him. */
async function owed(z: ZoneDO, s: Session): Promise<string | null> {
  for (const [id, t] of z.jobsTaken) if (t.job.by === SKINNER && t.settling?.to === s.pubkey) return jobs.payOut(z, s, id, t);
  return null;
}

// ---- asking, and handing over --------------------------------------------------------------
/** Why nobody here will deal with you just now, or null. */
function bar(z: ZoneDO, s: Session, now: number): string | null {
  if (z.inCombat(s)) return "Not while something is trying to kill you.";
  return unthank.shunned(z, s.pubkey, now) ? "Nobody here will deal with you. They have not forgotten yet." : null;
}
/** What the wright wants, or what she wants first of one who took the bridge. */
const wrightLines = (z: ZoneDO, s: Session, now: number, by?: string): string[] => bridgeHold.grudge(z, s.pubkey) ? [`The wright does not put down what she is doing. "Ten bundles of wood, for the town," she says, "is what it costs to be spoken to." (${bridgeHold.grudge(z, s.pubkey)} to give yet: give wood)`] : [bridge.wants(z), town.wants(z), ...asked(z, s, WRIGHT, jobs.readHere(z, s, by, now), now), ...(posts(z, s, now).some((j) => j.by === WRIGHT) ? ["'job take <number>' has her write it down."] : [])];
/** `job`, beside one of them. True: it was theirs to answer. */
export async function job(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  const here = dealers(z, s), none = here.length ? undefined : idle(z, s);
  if (none && !/^(drop|abandon|quit|give up)\b/i.test(arg.trim())) { z.send(s, town.nothingDoing(none)); return true; }
  if (!here.length || /^(drop|abandon|quit|give up)\b/i.test(arg.trim())) return false;
  const no = bar(z, s, now);
  if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, here[0], s, now); return true; }
  const boards = here.some((id) => id !== SKINNER && id !== WRIGHT);
  if (here.includes(SKINNER)) {
    const late = await owed(z, s);
    if (late) z.send(s, late);
    const m = /^(?:hand in|handin|turn in|deliver)\s+(.+)$/i.exec(arg.trim());
    const said = m ? await sell(z, s, m[1], now) : null;
    if (said) { z.send(s, said); unthank.speak(z, SKINNER, s); return true; }
  }
  if (boards && arg.trim() && !/^(list|here|all)$/i.test(arg.trim())) { z.send(s, await jobs.cmdJob(z, s, arg, true)); unthank.speak(z, here.find((id) => id !== SKINNER && id !== WRIGHT)!, s, now); return true; }
  const lines: string[] = [];
  if (here.includes(SKINNER)) lines.push(...skinLines(z, s, now));
  if (here.includes(WRIGHT)) lines.push(...wrightLines(z, s, now));
  if (boards) lines.push(await jobs.cmdJob(z, s, "", true));
  z.send(s, lines.join("\n"));
  unthank.speak(z, here[0], s, now); // ...and the buttons with it
  return true;
}
/** `sell pelt`, `give wood`: something held out to one of them. True: one of them answered. */
export async function offer(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  const here = dealers(z, s);
  if (!here.includes(WRIGHT) && bridge.leftWithNobody(z, s, arg)) return true;
  if (!here.length) return false;
  const no = bar(z, s, now);
  if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, here[0], s, now); return true; }
  if (here.includes(WRIGHT) && bridge.meant(z, arg) && await bridge.give(z, s, arg)) return true; // before what it is for is cut off the end
  const word = arg.trim().toLowerCase().replace(/\s+to (the )?\w+$/, "");
  if (here.includes(ALEWIFE) && await town.feed(z, s, word)) return true;
  if (here.includes(SKINNER)) {
    const late = await owed(z, s);
    if (late) { z.send(s, late); unthank.speak(z, SKINNER, s); return true; }
    if (word) {
      const said = await sell(z, s, word, now);
      if (said) { z.send(s, said); unthank.speak(z, SKINNER, s); return true; }
    }
  }
  if (word && !s.items.some((c) => nameMatches(nameOf(z, c.itemId), word))) { z.send(s, "You have nothing like that to hold out."); return true; }
  if (word) unthank.speak(z, here.includes(SKINNER) ? SKINNER : here.includes(WRIGHT) ? WRIGHT : here[0], s, now);
  z.send(s, !word ? "Hold out what?" : here.includes(SKINNER) ? "The skinner looks at what you are holding out. \"That's no use to me,\" he says." : here.includes(WRIGHT) ? "\"Timber,\" says the wright. \"Or iron, or cut stone. That's all I've a use for.\"" : "They would sooner you did the work that is asked for. ('job' says what.)");
  return true;
}
/** `buy tallow`, of the alewife: a dinner for the larder, and a cake off the board. True: that is what was meant. */
export async function buys(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (!/^((a|the|some) )?((cake|lump)s? of )?tallow$/i.test(arg.trim())) return false;
  if (!dealers(z, s).includes(ALEWIFE)) {
    if (s.roomId !== "the-alehouse") return false;
    z.send(s, `The alewife is ${unthank.whereIs(z, ALEWIFE, now) === "the-alehouse-yard" ? "out in the yard" : "not here"}, and it is hers to sell.`); // her board, and no keeper's
    return true;
  }
  const no = bar(z, s, now);
  if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, ALEWIFE, s, now); return true; }
  unthank.speak(z, ALEWIFE, s);
  if (!town.atPot(z, s.roomId, now)) { z.send(s, "\"Do I look as if I've a cake of tallow on me?\" says the alewife. \"It's at the alehouse. Ask me there.\""); return true; }
  const meal = town.dinnerOf(z, s);
  if (town.tallow(z) < 1) { z.send(s, "\"It comes up from the farms,\" says the alewife, \"and it hasn't. Ask me tomorrow.\""); return true; }
  if (!meal) { z.send(s, "\"One dinner,\" says the alewife. \"I don't mind what. You've not got one on you.\""); return true; }
  // The dinner out of the hand, the cake off the board, and who is owed it: one step and one save (settle.swap).
  const had = s.items;
  s.items = had.filter((c) => !meal.includes(c));
  const cake = z.reserveItem(s, TALLOW_ID, { condition: 100 });
  if (!cake) { s.items = had; z.send(s, "You have no room in your pack for it."); return true; }
  for (const c of meal) town.tollIn(z, c.itemId);
  town.putTallow(z, -1);
  const got = await settle.swap(z, s, meal.map((c) => c.rowId), [cake]);
  z.send(s, `The alewife takes ${nameOf(z, meal[0]!.itemId)}${meal.length > 1 ? ", and another," : ""} off you, and ${got ? "hands you a cake of tallow in a dock leaf" : "goes to find a dock leaf to put a cake of tallow in"}. "Mind your sleeves," she says.`, "gain");
  z.sendStatus(s);
  z.sendCtx(s);
  return true;
}
/** `talk`, `talk reeve`, `ask the smith`: one of them answers there and then, and says what work or trade they have.
 *  True: that is what was meant. Anything else that is `talk`ed is said to the room, as ever (zone.ts). */
export async function talk(z: ZoneDO, s: Session, arg: string, how: "talk" | "ask", now = Date.now()): Promise<boolean> {
  const q = whereabouts.question(arg);
  if (q) { // about one of the others
    const here = q.who ? [] : unthank.idsAt(z, s.roomId, now);
    if (here.length > 1 && how === "ask" && q.of) { z.send(s, `Ask which of them? ('ask ${unthank.nameOf(here[0]!).replace(/^the /, "")} about ${q.of}')`); return true; }
    const id = q.who ? unthank.meant(z, s, q.who, now) : how === "ask" ? here[0] : undefined;
    const no = id && bar(z, s, now);
    if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, id, s, now); return true; }
    if (id && q.of && whereabouts.asked(z, s, id, q, now)) return true;
  }
  const word = arg.toLowerCase().replace(/[.,!?]/g, "").trim().replace(/^(to|with)\b\s*/, "").replace(/^the\b\s*/, "").replace(/\s*\b(about|for)\b.*$/, "");
  const targeted = !!word || !arg.trim();
  const id = targeted ? unthank.meant(z, s, word, now) : undefined;
  if (!id) {
    if (targeted && cutter.talked(z, s, word, now)) return true; // the one who does the letters
    if (how === "ask") z.send(s, "Nobody here has an answer for you. ('say <words>' speaks to everybody in the room.)");
    return how === "ask";
  }
  const no = bar(z, s, now);
  if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, id, s, now); return true; }
  const answer = unthank.answers(z, s, id, now);
  if (farmWork.answersFor(z, s, id, now)) return farmWork.job(z, s, "", now, id); // they show themselves speaking
  if (DEALS.has(id)) {
    if (!town.deals(z, id)) { if (!answer.includes("nothing doing")) z.send(s, town.nothingDoing(id)); } // once is enough
    else if (id === SKINNER) { const late = await owed(z, s); z.send(s, [...(late ? [late] : []), ...skinLines(z, s, now, id)].join("\n")); }
    else if (id === WRIGHT) z.send(s, wrightLines(z, s, now, id).join("\n"));
    else z.send(s, [...(id === ALEWIFE && town.atPot(z, s.roomId, now) ? ["The alewife takes food for the town. ('give <food>') A cake of tallow is one dinner. ('buy tallow')"] : []), await jobs.cmdJob(z, s, "", true, id)].join("\n"));
  }
  unthank.speak(z, id, s, now); // ...and the buttons with it
  return true;
}
/** What to press, beside them. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  const all = unthank.idsAt(z, s.roomId, now);
  if (!all.length || !z.litFor(s) || unthank.shunned(z, s.pubkey, now)) return []; // nobody is named in the dark, by a button either
  const here = all.filter((id) => DEALS.has(id) && town.deals(z, id));
  if (!here.length) return ["talk", ...(!FARM_ROOMS.has(s.roomId) && jobs.present(z, s, now).some((id) => !DEALS.has(id)) ? ["job list", ...jobs.chips(z, s, now)] : [])]; // a farmer, down for the evening: on the farms farm-work.ts has these
  const out = ["talk", "job list"];
  out.push(...jobs.chips(z, s, now));
  if (here.includes(SKINNER)) {
    const b = skins(z, now), fair = fairPaid(z, b, s.pubkey), done = had(b, fair, s.pubkey), all = new Set(trophies(z).all.map((t) => t.id));
    const mine = [...new Set(s.items.filter((c) => !c.equipped && all.has(c.itemId)).map((c) => c.itemId))].filter((id) => buying(b, fair, id) && !done.includes(id));
    for (const id of mine.slice(0, SELL_CHIPS)) out.push(`sell ${nameOf(z, id).replace(/^(a|an|the) /i, "")}`);
  }
  if (here.includes(WRIGHT)) out.push(...bridge.chips(z, s));
  if (here.includes(ALEWIFE) && town.atPot(z, s.roomId, now)) out.push(...town.foodChips(z, s), ...(town.tallow(z) >= 1 && town.dinnerOf(z, s) ? ["buy tallow"] : []));
  return out;
}
export const _test = { trophies, skins };
