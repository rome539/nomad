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
import { cap, nameMatches } from "./zone-util";
import { pick, randInt, uuid } from "./rng";
import { SKINNER_BOARD, SKINNER_CHURN_MAX_MS, SKINNER_CHURN_MIN_MS, SKINNER_RATE, TALLOW_ID } from "./zone-data";
import * as jobs from "./jobs";
import * as settle from "./settle";
import * as supply from "./supply";
import { shopOf } from "./gate";
import * as unthank from "./unthank";
import { NEW_IDS } from "./new-folk";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as farmWork from "./farm-work";
import * as town from "./town";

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
function skinLines(z: ZoneDO, s: Session, now: number): string[] {
  const b = skins(z, now), fair = fairPaid(z, b, s.pubkey), done = new Set(had(b, fair, s.pubkey));
  const all = new Set(trophies(z).all.map((t) => t.id));
  const show = fair ? [...new Set([...s.items.filter((c) => all.has(c.itemId)).map((c) => c.itemId)])] : b.up;
  if (fair && !show.length) return ["The skinner is buying anything that came off a beast today, of any kind, and you have nothing like that on you."];
  return [fair ? "The skinner is buying anything that came off a beast today. You have:" : "The skinner is buying:", ...show.map((id) => `  ${cap(nameOf(z, id))}. Pays: ${payWords(z, skinPay(z.world!.itemTemplates.get(id)?.barter ?? 0))}.${done.has(id) ? " (paid)" : !fair && s.items.some((c) => c.itemId === id) ? " (you have one)" : ""}`),
    fair ? "'sell <trophy>' hands one over. He pays each of us once for a kind today." : "'sell <trophy>' hands one over. He pays each of us once for a kind while it is up."];
}
/** Does this word mean a trophy of yours, wanted or not? Wanted ones first. */
function trophyOf(z: ZoneDO, s: Session, word: string, b: Skins): CarriedItem | undefined {
  const { all } = trophies(z), kinds = new Set(all.map((t) => t.id));
  const fair = fairPaid(z, b, s.pubkey), done = had(b, fair, s.pubkey);
  const rank = (c: CarriedItem) => (buying(b, fair, c.itemId) ? 0 : 4) + (done.includes(c.itemId) ? 2 : 0) + (c.serial !== null ? 1 : 0); // a sealed one last
  return s.items.filter((c) => kinds.has(c.itemId) && !c.equipped && nameMatches(nameOf(z, c.itemId), word)).sort((x, y) => rank(x) - rank(y))[0];
}
async function sell(z: ZoneDO, s: Session, word: string, now: number): Promise<string | null> {
  const b = skins(z, now), item = trophyOf(z, s, word, b);
  if (!item) return null;
  const name = nameOf(z, item.itemId), fair = fairPaid(z, b, s.pubkey);
  if (!buying(b, fair, item.itemId)) return `The skinner turns ${name} over and hands it back. "Not today," he says. "Ask me again."`;
  if (had(b, fair, s.pubkey).includes(item.itemId)) return `"I've had one of those off you," says the skinner. "Let somebody else."`;
  // the claim, in one step before anything is waited on; then it is paid as a job is, and
  // a sale that breaks off halfway is finished the next time he is asked (jobs.payOut)
  if (b.up.includes(item.itemId)) b.paid[s.pubkey] = [...(b.paid[s.pubkey] ?? []), item.itemId];
  if (fair) {
    const id = z.events.get("market")!.data!;
    b.fair = { id, paid: { ...(b.fair?.id === id ? b.fair.paid : {}), [s.pubkey]: [...fair, item.itemId] } };
  }
  putSkins(z, b);
  supply.takeIn(z, shopOf(z, s.roomId), item.itemId); // the hide is the town's leather after (5.2)
  const id = "skin-" + uuid();
  z.jobsTaken.set(id, {
    job: { id, by: SKINNER, kind: "gather", region: "north", target: item.itemId, n: 1, pay: "goods", diff: 1 }, at: now, by: s.pubkey,
    settling: {
      to: s.pubkey, bare: true, done: [], take: [{ rowId: item.rowId, serial: item.serial }],
      said: `The skinner takes ${name} to the light, looks at the back of it, and ${s.roomId === "the-skin-yard" || (fair && s.roomId === "the-town-green") ? "hangs it on the wire" : "puts it by to go on his wire"}.`,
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
const wrightLines = (z: ZoneDO, s: Session): string[] => bridgeHold.grudge(z, s.pubkey) ? [`The wright does not put down what she is doing. "Ten bundles of wood, for the town," she says, "is what it costs to be spoken to." (${bridgeHold.grudge(z, s.pubkey)} to give yet: give wood)`] : [bridge.wants(z), town.wants(z)];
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
  if (here.includes(WRIGHT)) lines.push(...wrightLines(z, s));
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
  const word = arg.toLowerCase().replace(/[.,!?]/g, "").trim().replace(/^(to|with)\b\s*/, "").replace(/^the\b\s*/, "").replace(/\s*\b(about|for)\b.*$/, "");
  const id = word || !arg.trim() ? unthank.meant(z, s, word, now) : undefined;
  if (!id) {
    if (how === "ask") z.send(s, "Nobody here has an answer for you. ('say <words>' speaks to everybody in the room.)");
    return how === "ask";
  }
  const no = bar(z, s, now);
  if (no) { z.send(s, no); if (!z.inCombat(s)) unthank.turnAway(z, id, s, now); return true; }
  const answer = unthank.answers(z, s, id, now);
  if (farmWork.answersFor(z, s, id, now)) return farmWork.job(z, s, "", now); // they show themselves speaking
  if (DEALS.has(id)) {
    if (!town.deals(z, id)) { if (!answer.includes("nothing doing")) z.send(s, town.nothingDoing(id)); } // once is enough
    else if (id === SKINNER) { const late = await owed(z, s); z.send(s, [...(late ? [late] : []), ...skinLines(z, s, now)].join("\n")); }
    else if (id === WRIGHT) z.send(s, wrightLines(z, s).join("\n"));
    else z.send(s, [...(id === ALEWIFE ? ["The alewife takes food for the town. ('give <food>') A cake of tallow is one dinner. ('buy tallow')"] : []), await jobs.cmdJob(z, s, "", true, id)].join("\n"));
  }
  unthank.speak(z, id, s, now); // ...and the buttons with it
  return true;
}
/** What to press, beside them. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  const all = unthank.idsAt(z, s.roomId, now);
  if (!all.length || !z.litFor(s) || unthank.shunned(z, s.pubkey, now)) return []; // nobody is named in the dark, by a button either
  const here = all.filter((id) => DEALS.has(id) && town.deals(z, id));
  if (!here.length) return ["talk"];
  const out = ["talk", "job list"];
  if (here.some((id) => id !== SKINNER && id !== WRIGHT)) out.push(...jobs.chips(z, s, now));
  if (here.includes(SKINNER)) {
    const b = skins(z, now), fair = fairPaid(z, b, s.pubkey), done = had(b, fair, s.pubkey), all = new Set(trophies(z).all.map((t) => t.id));
    const mine = [...new Set(s.items.filter((c) => !c.equipped && all.has(c.itemId)).map((c) => c.itemId))].filter((id) => buying(b, fair, id) && !done.includes(id));
    for (const id of mine.slice(0, SELL_CHIPS)) out.push(`sell ${nameOf(z, id).replace(/^(a|an|the) /i, "")}`);
  }
  if (here.includes(WRIGHT)) out.push(...bridge.chips(z, s));
  if (here.includes(ALEWIFE)) out.push(...town.foodChips(z, s), ...(town.tallow(z) >= 1 && town.dinnerOf(z, s) ? ["buy tallow"] : []));
  return out;
}
export const _test = { trophies, skins };
