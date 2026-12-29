// THE ROAD BRIDGE (2026-12-22; new-countries-plan.md, "The bridge"). It is down, and
// everybody can put it up again: wood and iron go to the wright in Unthank, and when a
// stage's stack is full and the Bridge-Holder is dead she walks out with it by daylight
// and puts it up. Anything that comes at her sends her home, and it waits for another day.
//
//   0  down        the way over is shut
//   1  shored      still shut
//   2  beams       you can cross, and in a wind you can come off it
//   3  deck        you walk over
//   4  railed      finished; it stands one bad flood
//
// The way round by the low levels is always open, so nobody is ever cut off.
//
// A BAD FLOOD is settled rain over the valley for twelve hours without a break. It takes
// the deck and the rails and leaves the piers and beams. A bridge just finished is safe
// from it for a fortnight, and ten wood while the river is up braces it for that flood.
//
// THE LOW LEVELS go under in any long rain: an hour of it without a break and the river is out
// over them to the knee, and the Wath, the only other way over, is shut. It drains most of an
// hour after the rain stops. The west side still has the road, and the east the shore.
//
// STONE (2026-12-23): twelve cut blocks heaped round the piers, laid by hand at the bridge
// (`lay stone`), and it takes four hours more rain to lift the deck. When it does go, half
// the stone goes with it.
//
// All of it is one saved row of the events ("bridge").
import type { ZoneDO } from "./zone";
import type { Session, Creature } from "./zone-types";
import { cap, isNight, isDusk, nameMatches, halfFrac } from "./zone-util";
import { chance } from "./rng";
import { removeItemRow } from "./world";
import { BEAM_FALL_ODDS, BEAM_FALL_DMG, DAY_CYCLE_MS, CUT_STONE_ID, IRON_ID, WOOD_ID } from "./zone-data";
import { BRIDGE_ROOMS, LOW_LEVELS, TOLL_POST, UNTHANK_ROOMS, WATH } from "./north-life";
import * as events from "./events";
import * as chronicle from "./chronicle";
import * as settle from "./settle";
import * as trades from "./trades";
import * as tollmen from "./tollmen";
import * as hold from "./bridge-hold";
import * as unthank from "./unthank";
import * as town from "./town";
import { closeWay, openWay } from "./cave-shift";

export const SITE = "the-fallen-bridge";
const FAR = "the-east-abutment", YARD = "the-timber-yard", SHOP = "the-wrights-shop", WRIGHT = "the-wright";
export const STAGES = [
  { name: "the shoring", wood: 30, iron: 0 },
  { name: "the beams", wood: 40, iron: 4 },
  { name: "the deck", wood: 40, iron: 0 },
  { name: "the rails and straps", wood: 10, iron: 8 },
];
const BEAMS = 2, DECK = 3, WHOLE = 4;
export const WORK_MS = 20 * 60_000;
export const TRIP_MS = 40 * 60_000;       // the daylight she wants in front of her: the walk, and the work
const DUSK_MS = DAY_CYCLE_MS / 2 * 0.15;   // the day's last band (zone-util.skyBand)
const HAMMER_MS = 150_000;                // how often the work is seen and heard
const GRACE_MS = 12_000;                  // what has seen her, before she goes
export const SAFE_MS = 14 * 86_400_000;
export const FLOOD_MS = 12 * 3_600_000, HIGH_MS = 8 * 3_600_000, TOP_MS = 10 * 3_600_000;
export const LEVELS_MS = 3_600_000, DRAIN_MS = 45 * 60_000;
export const BRACE_WOOD = 10;
export const PIER_STONE = 12, STONE_MS = 4 * 3_600_000;
/** How much rain it takes to have the deck off it. */
export const floodAt = (s: Works): number => FLOOD_MS + ((s.stone ?? 0) >= PIER_STONE ? STONE_MS : 0);
const SAVE_MS = 60_000;

export interface Works {
  stage: number; wood: number; iron: number;
  done?: number;               // of this stage's work, ms
  day?: number;                // the day she last went out
  out?: boolean;               // she is out with it now
  upAt?: number;               // finished
  rain?: number;               // settled rain on the valley without a break, ms
  low?: number;                // the river is out over the low levels until then
  braced?: boolean; hit?: boolean; // this rain's flood: braced against, and already come
  stood?: boolean;             // the one it could stand has been
  fell?: boolean;              // it has been up before
  stone?: number;              // cut blocks round the piers
  pulled?: number;             // straps somebody has had off it
  pullDay?: number; pullN?: number; // the night of the last of them, and how many that night
  seen?: string[];             // who was seen at it
  gave: [string, string][];    // who gave to it: key, and the name as it is cut
}
interface Mem { raw?: string; s: Works; at: number; savedAt: number; threat?: { id: string; at: number }; hammerAt: number }
const mems = new WeakMap<ZoneDO, Mem>();
function mem(z: ZoneDO): Mem {
  const raw = z.events?.get("bridge")?.data;
  let m = mems.get(z);
  if (!m || m.raw !== raw) {
    let s: Works = { stage: 0, wood: 0, iron: 0, gave: [] };
    try { if (raw) s = { ...s, ...JSON.parse(raw) }; } catch { /* as it was at the start */ }
    m = { raw, s, at: 0, savedAt: 0, hammerAt: 0 };
    mems.set(z, m);
  }
  return m;
}
export const state = (z: ZoneDO): Works => mem(z).s;
function keep(z: ZoneDO, now = Date.now()): void {
  const m = mem(z);
  m.raw = JSON.stringify(m.s);
  m.savedAt = now;
  z.events.set("bridge", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: m.raw });
  z.markSimDirty();
}
const stands = (z: ZoneDO): boolean => !!z.world?.rooms.has(SITE);
/** There is something to cross on. */
export const passable = (z: ZoneDO): boolean => state(z).stage >= BEAMS;
/** Planked, railed and strapped. */
export const whole = (z: ZoneDO): boolean => stands(z) && state(z).stage >= WHOLE;

// ---- what it looks like --------------------------------------------------------------
const OLD = "Downstream the beams of the old bridge still stick up out of the brown water, all leaning the same way.";
/** The bridge's own words as it stands now; undefined: as the room was written. */
function words(s: Works): { name: string; text: string } | undefined {
  if (s.stage === 1) return { name: "The Fallen Bridge", text: "Two piers stand in the river, shored on every side with raking timbers, and the bridge that joined them is in the water between. The old beams stick up out of the brown current with weed on them, all leaning downstream. The new wood is very pale against the stone." };
  if (s.stage === BEAMS) return { name: "The Fallen Bridge", text: `Four squared beams go across from pier to pier with nothing laid on them. Each is a foot and a half wide, and the river is a long way under it.${s.fell ? " Along the outer beam a few rail posts are still standing, with names cut in them." : ""} ${OLD}` };
  if (s.stage === DECK) return { name: "The Mended Bridge", text: `New planks run from pier to pier, close laid, and the river goes by under them. There is no rail yet, and nothing at the edge but the edge. ${OLD}` };
  if (s.stage >= WHOLE) return { name: "The Mended Bridge", text: `The bridge goes over from pier to pier, planked and railed, ${s.pulled ? `with iron straps at the joints, and a pale square with nail holes in it where ${s.pulled === 1 ? "one has" : `${COUNT[s.pulled]} have`} been pulled off.` : "with an iron strap at every joint."} The top rail is as wide as a hand, and people have cut their names in it. ${OLD}` };
  return undefined;
}
const written = new WeakMap<object, { name: string; description: string }>(); // the room as it was written, kept to put back
/** The room and the way over, made to match. A deploy rebuilds the world's book as it was written, so every beat asks. */
export function restore(z: ZoneDO): void {
  if (!stands(z)) return;
  const room = z.world!.rooms.get(SITE)!, s = state(z);
  let base = written.get(room);
  if (!base) written.set(room, base = { name: room.name, description: room.description });
  const w = words(s), name = w?.name ?? base.name, text = w?.text ?? base.description;
  if (room.description !== text) { room.name = name; room.description = text; }
  if (passable(z)) openWay(z, SITE, FAR); else closeWay(z, SITE, FAR);
}
/** What a wall-side look, or a step, says where the way over is shut. */
export function gapLine(z: ZoneDO, room: string, dir: string): string | null {
  if (!stands(z)) return null;
  if ((z.world!.exits.get(room) ?? []).some((e) => e.dir === dir && wathShut(z, e.to_room))) return wathLine(dir); // the ford the river is over
  if (passable(z)) return null;
  return (room === SITE && dir === "east") || (room === FAR && dir === "west") ? "The middle of the bridge is gone. There is nothing to cross on." : null;
}
export const stackWords = (wood: number, iron: number): string => [
  ...(wood ? [`${wood} ${wood === 1 ? "bundle" : "bundles"} of split wood`] : []), ...(iron ? [`${iron} ${iron === 1 ? "bar" : "bars"} of forge iron`] : []),
].join(" and ");
/** The stack as it lies in the yard: what she has out with her is not in it. */
function inYard(s: Works): { wood: number; iron: number } {
  const c = s.out ? STAGES[s.stage] : undefined;
  return { wood: s.wood - (c?.wood ?? 0), iron: s.iron - (c?.iron ?? 0) };
}
function riverLine(z: ZoneDO, s: Works, now: number): string {
  const r = s.rain ?? 0;
  if (r < HIGH_MS) return "";
  const line = r < TOP_MS ? "The river has come up brown and loud, and it is climbing the piers." : "The river is up under the timbers, and there are whole trees coming down in it.";
  return line + (s.braced ? " The bracing is holding." : risk(s, now) && !s.hit ? ` (build: ${BRACE_WOOD} split wood would brace it)` : "");
}
/** The lines a look at the room adds. */
export function roomLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  if (!stands(z)) return [];
  const s = state(z), out: string[] = [];
  for (const e of z.world!.exits.get(room) ?? []) if (wathShut(z, e.to_room)) out.push(wathLine(e.dir));
  if (room === YARD) {
    const y = inYard(s), what = stackWords(y.wood, y.iron);
    if (what) out.push(`${cap(what)} ${y.wood + y.iron === 1 ? "is" : "are"} stacked in the chalked space.`);
  }
  if (BRIDGE_ROOMS.has(room)) {
    if (room !== SITE) out.push(!passable(z) ? "The middle of the bridge is gone, and there is no way over it." : s.stage === BEAMS ? "Bare beams go over the river to the far side." : "The bridge is up, and the road goes over it.");
    if (s.stone && (room === SITE || room === FAR)) out.push(s.stone >= PIER_STONE ? "Cut stone is heaped round the feet of the piers, and the river has to go round it." : `There ${s.stone === 1 ? "is a block" : `are ${COUNT[s.stone]} blocks`} of cut stone round the feet of the piers. It would take ${COUNT[PIER_STONE - s.stone]} more to go all the way.`);
    const r = riverLine(z, s, now);
    if (r) out.push(r);
  }
  return out;
}
/** A close look at what changes with it. Null: the room's own look answers. */
export function look(z: ZoneDO, room: string, arg: string): string | null {
  if (!stands(z)) return null;
  const s = state(z), a = arg.trim().toLowerCase().replace(/^(the|a|an) /, "");
  if (room === SITE) {
    if (/^(rails?|names?|posts?|rail posts?)$/.test(a) && (s.stage >= WHOLE || (s.stage >= BEAMS && s.fell))) {
      const names = s.gave.map(([, n]) => n);
      return (s.stage >= WHOLE ? "The names are cut along the top rail, each in its own hand" : "The names are on the posts that are left, each in its own hand")
        + (names.length ? `: ${names.join(", ")}.` : ".") + (s.stood ? " One of the straps has been pulled out of true, and hammered back." : "");
    }
    if (s.stage >= WHOLE && /^(iron )?(straps?|nails?)$/.test(a)) return "Each strap is a bar of iron bent round the joint and held with six nails. The nails are long, and only turned over at the end, and somebody with a night in front of them could have them out." + (s.pulled ? ` ${cap(COUNT[s.pulled]!)} ${s.pulled === 1 ? "has" : "have"} gone. It wants a bar of iron to each.` : "");
    if (s.stage > 0 && /^(beams?|piers?|timbers?|shoring|planks?|deck|straps?|bridge)$/.test(a)) {
      return s.stage === 1 ? "The timbers go down into the river at a slant and are wedged against the stone with oak wedges, driven till they split. Nothing about the piers moves now, however hard the river pushes."
        : s.stage === BEAMS ? "Each beam is let into the pier a hand deep and pinned. They are dressed on top, and dressing does not make them wide."
        : "The planks are pegged, not nailed, with a finger's gap between them for the wet to go through. Under them the beams are squared oak, and under those the piers are shored with timbers as thick as a man.";
    }
  }
  if (room === YARD && /^(space|clear space|chalk|fence|figures?|writing|numbers?|pile|wood pile)$/.test(a)) {
    const y = inYard(s), what = stackWords(y.wood, y.iron);
    const list = STAGES.map((c, i) => `${cap(c.name)}, ${c.wood} wood${c.iron ? ` and ${c.iron} iron` : ""}${i < s.stage ? ", struck through" : ""}.`).join(" ");
    return `It is written on the fence in flat pencil, a line to each. ${list}${what ? ` In the chalked space there ${y.wood === 1 && !y.iron ? "is" : "are"} ${what}.` : " The chalked space is empty."}`;
  }
  if (BRIDGE_ROOMS.has(room) && room !== SITE && /^(bridge|river)$/.test(a)) return [...roomLines(z, room), "The river goes by under it, broad and brown."].join(" ");
  return null;
}

// ---- giving to it -------------------------------------------------------------------
/** What it still wants, over what is stacked. A finished bridge goes on wanting the
 *  deck and the rails: the river will be back for them. */
export function wanted(s: Works): { wood: number; iron: number } {
  const left = s.stage >= WHOLE ? STAGES.slice(BEAMS) : STAGES.slice(s.stage);
  return { wood: Math.max(0, left.reduce((n, c) => n + c.wood, 0) - s.wood), iron: Math.max(0, left.reduce((n, c) => n + c.iron, 0) - s.iron) };
}
const ready = (s: Works): boolean => s.stage < WHOLE && s.wood >= STAGES[s.stage].wood && s.iron >= STAGES[s.stage].iron;
function cutName(s: Works, who: Session): void {
  if (!s.gave.some(([k]) => k === who.pubkey)) s.gave.push([who.pubkey, who.name]);
}
/** What the wright says she wants (`job`, beside her). */
export function wants(z: ZoneDO): string {
  const s = state(z), w = wanted(s), more = stackWords(w.wood, w.iron);
  const stone = PIER_STONE - (s.stone ?? 0), piers = stone ? ` And cut stone round the feet of the piers: ${COUNT[stone]} ${stone === 1 ? "block" : "blocks"} yet, laid there by whoever brings it. The river takes longer to shift stone. ('lay stone', at the bridge)` : "";
  if (s.stage >= WHOLE) return more || piers ? `The bridge is up. The wright lays wood by against the day the river takes the top off it${more ? `: ${more} more. ('give wood for the bridge', 'give iron for the bridge'. It pays nothing.)` : ", and has all of that she wants."}${piers}` : "The bridge is up, and the wright has all she wants laid by.";
  const c = STAGES[s.stage];
  const now = ready(s) ? `She has all she needs for ${c.name}.` : `Next is ${c.name}: ${stackWords(c.wood, c.iron)}, and she has ${stackWords(Math.min(s.wood, c.wood), Math.min(s.iron, c.iron)) || "none of it"}.`;
  return `The wright wants timber and iron for the bridge. ${now}${more ? ` To finish it, ${more} more.` : " She has enough by to finish it."} ('give wood for the bridge', 'give iron for the bridge'. It pays nothing: the bridge is for everyone.)${piers}`;
}
export const takes = (z: ZoneDO, word: string): "wood" | "iron" | null => {
  const name = (id: string) => z.world!.itemTemplates.get(id)?.name ?? id;
  return !word ? null : /^(timber|wood|bundles?|bundles? of split wood)$/.test(word) || nameMatches(name(WOOD_ID), word) ? "wood" : /^(iron|bars?|bars? of iron)$/.test(word) || nameMatches(name(IRON_ID), word) ? "iron" : null;
};
/** What was held out to her, how much of it, and what it was said to be for. Unsaid, it is for the town (town.ts). */
export function meant(z: ZoneDO, arg: string): { many?: string; kind: "wood" | "iron" | "stone"; to?: "bridge" | "town" } | null {
  const m = /^(\d+|all)?\s*(.*)$/.exec(arg.trim().toLowerCase())!;
  const f = /\s+(?:for|to|towards?) (?:the )?(bridge|town|houses?|store)\b/.exec(m[2]!);
  const word = m[2]!.replace(/\s+(?:for|to|towards?) (?:the )?(?:bridge|town|houses?|store)\b/, "").replace(/\s+to (the )?wright$/, "").trim();
  const kind = /^((cut )?stones?|blocks?( of (cut )?stone)?)$/.test(word) ? "stone" : takes(z, word);
  return kind && { many: m[1], kind, to: f ? f[1] === "bridge" ? "bridge" : "town" : undefined };
}
/** Timber held out in her yard or her shop, and she is not there to count it. */
export function leftWithNobody(z: ZoneDO, who: Session, arg: string): boolean {
  if ((who.roomId !== YARD && who.roomId !== SHOP) || !meant(z, arg)) return false;
  const near = [YARD, SHOP].includes(unthank.whereIs(z, WRIGHT) ?? "");
  z.send(who, near ? `The wright is not in ${who.roomId === YARD ? "the yard. You can hear her in the shop" : "the shop. You can hear her out in the yard"}.` : "The wright is not here, and she counts every piece in herself.");
  return true;
}
/** `give wood`, `give 10 wood for the bridge`, `give stone`, with the wright there. True: it was hers to answer. */
export async function give(z: ZoneDO, who: Session, arg: string): Promise<boolean> {
  const held = meant(z, arg);
  if (!held) return false;
  if (who.roomId !== YARD && who.roomId !== SHOP) {
    z.send(who, `"What would I do with it here?" says the wright. "The yard. Put it with the rest."`);
    unthank.speak(z, WRIGHT, who);
    return true;
  }
  const { kind, many, to } = held;
  if (hold.grudge(z, who.pubkey)) { // she has heard about it
    if (kind === "wood" && to !== "bridge") { await town.makesGood(z, who, many); return true; }
    z.send(who, `"No," says the wright. "I know where you've been with a load on your back. ${cap(COUNT[hold.grudge(z, who.pubkey)]!)} bundles of wood, for the town, along that wall. Then I'll talk to you."`);
    unthank.turnAway(z, WRIGHT, who);
    return true;
  }
  if (kind === "stone" && to === "bridge") { z.send(who, "\"That wants laying where it's to lie,\" says the wright. \"Down at the river. ('lay stone', at the bridge)\""); unthank.speak(z, WRIGHT, who); return true; }
  // said to be for the town, or not said, while the town has room for it and the bridge was not meant
  if (kind === "stone" || to === "town" || (!to && town.room(z, kind) >= 1)) { await town.give(z, who, kind, many); return true; }
  const s = state(z), room = wanted(s)[kind], id = kind === "wood" ? WOOD_ID : IRON_ID;
  const mine = who.items.filter((c) => c.itemId === id && c.serial === null);
  if (!mine.length) { z.send(who, `You have no ${kind === "wood" ? "split wood" : "forge iron"} on you.`); return true; }
  if (!room) { z.send(who, `"I've all the ${kind} I want," says the wright. "Keep it dry."`); unthank.speak(z, WRIGHT, who); return true; }
  const rows = mine.slice(0, Math.min(room, /^\d+$/.test(many ?? "") ? Math.max(1, Number(many)) : mine.length));
  // out of the hand and onto the stack in one step, then the pack's rows go (settle.ts)
  const was = ready(s), gone = new Set(rows.map((r) => r.rowId));
  who.items = who.items.filter((c) => !gone.has(c.rowId));
  s[kind] += rows.length;
  cutName(s, who);
  keep(z);
  const what = kind === "wood" ? stackWords(rows.length, 0) : stackWords(0, rows.length);
  z.send(who, `You put ${what} on the stack. The wright counts it, and writes it ${who.roomId === YARD ? "on the fence" : "down for the fence"}.${!was && ready(s) ? ` "That's ${STAGES[s.stage].name}," she says. "That's all of it."` : ""}`, "gain");
  z.roomFeed(who.roomId, `${who.name} puts ${what} on the wright's stack.`, who.pubkey, false);
  z.sendStatus(who);
  unthank.speak(z, WRIGHT, who); // ...and the buttons with it
  z.refreshRoomCtx(YARD);
  await settle.thefts(z, who.pubkey, [...gone]);
  await trades.stacked(z, who, kind, rows.length);
  return true;
}

// ---- crossing on the beams --------------------------------------------------------------
/** A step over bare beams in a wind: the crossing's beam walk (verbs.cmdGo), over water. True: you came off. */
export async function comesOff(z: ZoneDO, s: Session, to: string): Promise<boolean> {
  if (state(z).stage !== BEAMS || !((s.roomId === SITE && to === FAR) || (s.roomId === FAR && to === SITE)) || !events.windy(z, SITE)) return false;
  const cord = s.items.find((c) => c.itemId === "hempen-cord");
  if (cord) {
    s.items.splice(s.items.indexOf(cord), 1);
    await removeItemRow(z.env.DB, cord.rowId);
    z.send(s, "You rope yourself to the beam and go over sitting, a foot at a time, with the wind pulling at you. The cord frays through on the last yard of it, and by then you are over.", "gain");
    return false;
  }
  if (!chance(BEAM_FALL_ODDS)) { z.send(s, "You go over the beam with your arms out, and stop twice, and the wind lets you.", "gain"); return false; }
  s.hp = Math.max(1, s.hp - BEAM_FALL_DMG);
  z.send(s, "The wind gets under you at the middle and you come off the beam. The river has you for a moment, all cold and noise, and then a timber does, and you climb back up it to where you began.", "dmgin");
  z.roomFeed(s.roomId, `${s.name} goes out on the beam in the wind, and comes off it.`, s.pubkey, false);
  z.sendStatus(s);
  return true;
}

// ---- the wright goes out -----------------------------------------------------------------
/** Where the bridge wants her: out at it, or nowhere in particular. */
export function calls(z: ZoneDO): string | null { return state(z).out ? SITE : null; }
const today = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
const light = (now: number): number => isNight(now) ? 0 : (1 - halfFrac(now)) * DAY_CYCLE_MS / 2; // daylight left
function home(z: ZoneDO, s: Works, at: string | null, line: string, now: number): void {
  s.out = false;
  mem(z).threat = undefined;
  keep(z, now);
  if (at) { z.roomFeed(at, line, undefined, false); z.refreshRoomCtx(at); }
  z.refreshRoomCtx(YARD);
}
/** Something here that would go for her, and that nobody is holding off. */
function threat(z: ZoneDO, room: string): Creature | undefined {
  return z.creaturesInRoom(room).find((c) => unthank.barksAt(c) && !(c.target && z.sessions.get(c.target)?.roomId === room));
}
function trip(z: ZoneDO, s: Works, now: number, dt: number): void {
  const at = unthank.whereIs(z, WRIGHT, now), m = mem(z);
  if (!s.out) {
    if (!at || !UNTHANK_ROOMS.has(at) || !ready(s) || s.day === today(now) || unthank.shut(z, now) || tollmen.holder(z)) return;
    if (light(now) - DUSK_MS < TRIP_MS || events.raining(z, YARD) || events.raining(z, TOLL_POST)) return;
    s.out = true;
    s.day = today(now);
    keep(z, now);
    z.roomFeed(at, `The wright has the timber for ${STAGES[s.stage].name} roped on a handcart. She puts her shoulder to it and goes.`, undefined, false);
    return z.refreshRoomCtx(YARD);
  }
  if (isNight(now) || isDusk(now)) return home(z, s, at, "The wright looks at the light, and ropes the load down again. She is going home.", now);
  if (unthank.shut(z, now)) return home(z, s, at, "The wright turns the cart round.", now);
  if (tollmen.holder(z)) return home(z, s, at, "Word has come along the road that the Bridge-Holder is back. The wright turns the cart round.", now);
  if (!at) return;
  const foe = UNTHANK_ROOMS.has(at) ? undefined : threat(z, at);
  if (foe) {
    const name = z.world!.mobTemplates.get(foe.templateId)?.name ?? "something";
    if (m.threat?.id !== foe.id) {
      m.threat = { id: foe.id, at: now };
      return z.roomFeed(at, `${cap(name)} has seen the wright, and comes on. She puts the cart between them.`, undefined, false);
    }
    if (now - m.threat.at >= GRACE_MS) home(z, s, at, `${cap(name)} comes round the cart at the wright. She gives it up, and goes, back toward the town.`, now);
    return;
  }
  m.threat = undefined;
  if (at !== SITE) return;
  s.done = (s.done ?? 0) + dt;
  if (s.done >= WORK_MS) return finish(z, s, now);
  if (now >= m.hammerAt) {
    m.hammerAt = now + HAMMER_MS;
    z.roomFeed(SITE, HAMMER[s.stage][Math.floor(now / HAMMER_MS) % HAMMER[s.stage].length], undefined, false);
    z.roomSound(SITE, "A mallet knocks on timber {dir}, stops, and knocks again.");
    keep(z, now);
  }
}
const HAMMER: string[][] = [
  ["The wright walks a timber down into the river on a rope and leans it in against the pier.", "The wright drives a wedge, and lays her palm on the stone, and drives it again."],
  ["The wright has a beam across on rollers, and moves it the width of a finger.", "The wright stands out on a beam over the water and knocks a pin home."],
  ["The wright lays a plank, stands on it, takes it up and shaves the end.", "The wright pegs a plank down, both ends, and shuffles back along it for the next."],
  ["The wright bends a strap round a joint and hammers it flat.", "The wright sights along the rail with one eye shut, and gives it a knock."],
];
const UP = [
  "The wright knocks the last wedge home and stands back. The piers are shored.",
  "The last beam drops into its slot with a sound you feel in your feet. There is a way over the river, if you are careful.",
  "The wright pegs the last plank and walks over it to the far side, and back. You can walk over the river.",
  "The wright hammers down the last strap, and puts her hand along the rail. The bridge is up.",
];
function finish(z: ZoneDO, s: Works, now: number): void {
  const c = STAGES[s.stage], line = UP[s.stage];
  s.wood -= c.wood; s.iron -= c.iron;
  s.stage++; s.done = 0; s.out = false;
  if (s.stage === WHOLE) {
    s.upAt = now; s.stood = false;
    chronicle.record(z, SITE, "bridge-up", "", "", false, now);
  }
  keep(z, now);
  restore(z);
  show(z, line);
}
function show(z: ZoneDO, line: string, cls?: string): void {
  for (const r of BRIDGE_ROOMS) { z.roomFeed(r, line, undefined, false, cls); z.refreshRoomCtx(r); }
}

// ---- the river ------------------------------------------------------------------------
/** A flood would take something: there is a deck on it, and it is not newly finished. */
function risk(s: Works, now: number): boolean {
  return s.stage === DECK || (s.stage >= WHOLE && now - (s.upAt ?? 0) >= SAFE_MS);
}
function river(z: ZoneDO, s: Works, now: number, dt: number): void {
  if (!(events.raining(z, TOLL_POST) && z.events.get("rain")?.data === "settled")) {
    if (s.rain || s.braced || s.hit) { s.rain = 0; s.braced = s.hit = false; keep(z, now); }
    return;
  }
  const was = s.rain ?? 0, r = s.rain = was + dt;
  if (r >= LEVELS_MS) { // before the drain is asked: rain that went on while the world slept never says it drained
    const up = !!s.low;
    s.low = now + DRAIN_MS;
    if (!up) { keep(z, now); tellLevels(z, "The river comes up over its edges without any noise and lies down across the levels. In a minute there is water between every tussock, and it is moving."); }
  }
  for (const mark of [HIGH_MS, TOP_MS]) if (was < mark && r >= mark) { show(z, riverLine(z, s, now)); keep(z, now); }
  if (r < floodAt(s) || s.hit) return;
  s.hit = true;
  if (!risk(s, now)) return keep(z, now);
  if (s.braced) { keep(z, now); return show(z, "A tree comes down on the flood and hits the bridge broadside. The bracing takes it. The tree goes under, and comes up on the other side."); }
  if (s.stage >= WHOLE && !s.stood) { s.stood = true; keep(z, now); return show(z, "A tree comes down on the flood and hits the bridge broadside. Every strap on it cries out, and one starts. It holds. It would not hold twice."); }
  s.stage = BEAMS; s.fell = true; s.done = 0; s.upAt = undefined;
  if (s.stone) s.stone = Math.floor(s.stone / 2);
  chronicle.record(z, SITE, "bridge-down", "", "", false, now);
  keep(z, now);
  restore(z);
  show(z, "The river lifts the deck off the bridge all in one piece, quite slowly, and takes it away. The beams are still there when the water drops.", "dmgin");
}
function tellLevels(z: ZoneDO, line: string): void {
  for (const r of LOW_LEVELS) { z.roomFeed(r, line, undefined, false, "evt"); z.refreshRoomCtx(r); }
}
function drain(z: ZoneDO, s: Works, now: number): void {
  if (!s.low || now < s.low) return;
  s.low = undefined;
  keep(z, now);
  tellLevels(z, "The water goes off the levels the way it came, and leaves everything combed flat and pointing north. The stakes at the Wath are standing clear.");
}
/** The river is out over this room. */
export function levelsUp(z: ZoneDO, room: string, now = Date.now()): boolean {
  return LOW_LEVELS.has(room) && !!z.events && (state(z).low ?? 0) > now;
}
/** The Wath cannot be gone into. Whoever is in it can always come out. */
export const wathShut = (z: ZoneDO, to: string): boolean => to === WATH && levelsUp(z, to);
export const wathLine = (dir: string): string => `The way ${dir} is all river. The stakes are under to their tips, and whole bushes are going by over the line of them. Nobody could cross there till it drops.`;
export const levelsLine = (room: string): string => room === WATH
  ? " The river is up over the ford and pushing at you, and there is no line of stakes to be seen. Get out of it by either side."
  : " The river is out over the levels, brown and cold and to the knee.";

const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const blocks = (who: Session) => who.items.filter((c) => c.itemId === CUT_STONE_ID && c.serial === null);
/** Stone can go down here: at the foot of it, with the river low enough to stand in. */
const laying = (z: ZoneDO, who: Session): boolean => stands(z) && (who.roomId === SITE || who.roomId === FAR);
/** `lay stone`, `build piers`, or `build` with a block on your back. True: it was the piers that were meant. */
export async function lays(z: ZoneDO, who: Session, arg: string, now = Date.now()): Promise<boolean> {
  const a = arg.trim().toLowerCase();
  if (!laying(z, who) || !(a ? /^(down )?(the |some )?(cut )?(stones?|blocks?( of (cut )?stone)?|piers?)$/.test(a) : blocks(who).length && !wantsBracing(z, who, now))) return false;
  if (z.inCombat(who)) { z.send(who, "Not while something is trying to kill you."); return true; }
  if (!z.litFor(who)) { z.send(who, "You cannot see where the pier ends and the river starts."); return true; }
  const s = state(z), had = s.stone ?? 0;
  if (had >= PIER_STONE) { z.send(who, "There is stone all the way round the piers already, as high as it does any good."); return true; }
  if ((s.rain ?? 0) >= HIGH_MS) { z.send(who, "The river is over the place where it would go, and it would go with it."); return true; }
  const rows = blocks(who).slice(0, PIER_STONE - had);
  if (!rows.length) { z.send(who, "You have no cut stone on you."); return true; }
  const gone = new Set(rows.map((r) => r.rowId));
  who.items = who.items.filter((c) => !gone.has(c.rowId));
  who.resting = false;
  s.stone = had + rows.length;
  cutName(s, who);
  keep(z, now);
  z.send(who, `You climb down to the foot of the pier and lay ${rows.length === 1 ? "the block" : `${COUNT[rows.length]} blocks`} in the river, up against it. ${s.stone >= PIER_STONE ? "That goes all the way round. The water comes up to it, and thinks, and goes by on either side." : `${cap(COUNT[PIER_STONE - s.stone]!)} more would go all the way round.`}`, "gain");
  z.roomFeed(who.roomId, `${who.name} climbs down and lays stone round the foot of the pier.`, who.pubkey, false);
  z.sendStatus(who);
  for (const r of [SITE, FAR]) z.refreshRoomCtx(r);
  await settle.thefts(z, who.pubkey, [...gone]);
  return true;
}
/** `build`, at the bridge with the river up. True: it was the bridge that was meant. */
export async function brace(z: ZoneDO, who: Session, now = Date.now()): Promise<boolean> {
  if (!stands(z) || !BRIDGE_ROOMS.has(who.roomId)) return false;
  const s = state(z);
  if ((s.rain ?? 0) < HIGH_MS || s.hit || s.braced || !risk(s, now)) {
    z.send(who, s.braced ? "It is braced already, as well as it can be." : s.stage < WHOLE ? "This is the wright's work, and she wants her timber brought to the yard in Unthank." : "There is nothing here that wants doing.");
    return true;
  }
  const rows = who.items.filter((c) => c.itemId === WOOD_ID && c.serial === null).slice(0, BRACE_WOOD);
  if (rows.length < BRACE_WOOD) { z.send(who, `It would take ${BRACE_WOOD} bundles of split wood to brace it. You have ${rows.length || "none"}.`); return true; }
  const gone = new Set(rows.map((r) => r.rowId));
  who.items = who.items.filter((c) => !gone.has(c.rowId));
  s.braced = true;
  cutName(s, who);
  keep(z, now);
  z.send(who, "You go down among the piers with the river pulling at your knees and wedge every length you have between the timbers and the stone. When you put your hand on the beam it has stopped shaking.", "gain");
  z.roomFeed(who.roomId, `${who.name} goes down among the piers and braces the bridge against the flood.`, who.pubkey, false);
  z.sendStatus(who);
  z.sendCtx(who);
  await settle.thefts(z, who.pubkey, [...gone]);
  return true;
}
// ---- iron out of the straps ----------------------------------------------------------------
export const STRAPS = 8, PULL_A_NIGHT = 3;
/** `pry strap`, on the finished bridge, by night. True: it was a strap that was meant. */
export async function pulls(z: ZoneDO, who: Session, a: string, now = Date.now()): Promise<boolean> {
  if (who.roomId !== SITE || !/^(off |up |out )?(an? |the )?(iron )?(straps?|iron)( off)?$/.test(a) || !whole(z)) return false;
  const s = state(z), night = Math.floor((now + DAY_CYCLE_MS / 4) / DAY_CYCLE_MS);
  if (z.inCombat(who)) { z.send(who, "Not while something is trying to kill you."); return true; }
  if (!isNight(now)) { z.send(who, "You can be seen from both banks and half a mile of road, and so could anything you did here."); return true; }
  if (s.pullDay === night && (s.pullN ?? 0) >= PULL_A_NIGHT) { z.send(who, "The rest are hammered down flat, and what you had has woken every dog on the river. Not tonight."); return true; }
  if (!z.packRoom(who, IRON_ID)) { z.send(who, "There is no room in your pack for iron."); return true; }
  // counted before it is anybody's, so that two at it never have the same one
  if (s.pullDay !== night) { s.pullDay = night; s.pullN = 0; }
  s.pullN = (s.pullN ?? 0) + 1;
  s.pulled = (s.pulled ?? 0) + 1;
  who.resting = false;
  const near = new Set([...BRIDGE_ROOMS, ...(z.world!.exits.get(FAR) ?? []).map((e) => e.to_room), ...(z.world!.exits.get(TOLL_POST) ?? []).map((e) => e.to_room)]);
  const seen = [...z.sessions.values()].some((o) => o !== who && o.hp > 0 && near.has(o.roomId) && z.reachable(o) && !z.outOfWorld(o)) || hold.watching(z);
  if (seen && !s.seen?.includes(who.name)) s.seen = [...(s.seen ?? []), who.name];
  const last = s.pulled >= STRAPS;
  const by = s.seen?.length ? s.seen.join(" and ") : "somebody, by night";
  if (last) { s.stage = DECK; s.fell = true; s.done = 0; s.upAt = undefined; s.pulled = s.pullN = s.pullDay = undefined; s.seen = undefined; }
  keep(z, now);
  if (seen) hold.grudges(z, who);
  z.send(who, `You get your weight on the end of a strap, and it comes up off the wood a nail at a time, and every nail screams.${seen ? " Somebody has stopped, a little way off, to see who it is." : ""}`, "gain");
  z.roomFeed(SITE, `${who.name} is pulling the iron off the bridge.`, who.pubkey, false);
  z.roomSound(SITE, "Nails are being drawn out of wood {dir}, slowly, one after another.", undefined, undefined, false, { act: "metal" });
  for (const r of near) if (r !== SITE) z.roomFeed(r, "Out on the bridge a strap comes off the wood with a noise like a hurt animal.", who.pubkey, false);
  if (last) chronicle.placeDown(z, SITE, `the rails and straps of the road bridge, pulled off it by ${by}`);
  restore(z);
  if (last) show(z, "With the last strap gone the rail leans out, quite slowly, and goes over, and the river has it.", "dmgin");
  else z.refreshRoomCtx(SITE);
  await z.grantItem(who, IRON_ID, { condition: 100 });
  z.sendStatus(who);
  z.sendCtx(who);
  return true;
}
const irons = (who: Session) => who.items.filter((c) => c.itemId === IRON_ID && c.serial === null);
export const wantsStraps = (z: ZoneDO, who: Session): boolean => who.roomId === SITE && whole(z) && !!state(z).pulled && irons(who).length > 0;
/** `mend straps`, or `build` with a bar on you: iron put back where it was. */
export async function straps(z: ZoneDO, who: Session, a: string, now = Date.now()): Promise<boolean> {
  if (who.roomId !== SITE || !/^((iron )?straps?|bridge|rails?)?$/.test(a) || !whole(z) || !state(z).pulled || wantsBracing(z, who, now)) return false;
  if (z.inCombat(who)) { z.send(who, "Not while something is trying to kill you."); return true; }
  const s = state(z), rows = irons(who).slice(0, s.pulled);
  if (!rows.length) { z.send(who, "It wants iron, a bar to each, and you have none on you."); return true; }
  const gone = new Set(rows.map((r) => r.rowId));
  who.items = who.items.filter((c) => !gone.has(c.rowId));
  s.pulled = s.pulled! - rows.length || undefined;
  if (!s.pulled) s.seen = undefined;
  cutName(s, who);
  keep(z, now);
  z.send(who, `You bend ${rows.length === 1 ? "a bar" : `${COUNT[rows.length]} bars, one after another,`} round the joints and hammer the nails home with a stone. ${s.pulled ? `${cap(COUNT[s.pulled]!)} ${s.pulled === 1 ? "is" : "are"} still wanting.` : "There is a strap at every joint again."}`, "gain");
  z.roomFeed(SITE, `${who.name} hammers iron back on to the bridge.`, who.pubkey, false);
  restore(z);
  z.refreshRoomCtx(SITE);
  z.sendStatus(who);
  await settle.thefts(z, who.pubkey, [...gone]);
  return true;
}
/** The bridge can be braced from here, by this one, now (the chip). */
export function wantsBracing(z: ZoneDO, who: Session, now = Date.now()): boolean {
  if (!BRIDGE_ROOMS.has(who.roomId)) return false;
  const s = state(z);
  return (s.rain ?? 0) >= HIGH_MS && !s.hit && !s.braced && risk(s, now) && who.items.filter((c) => c.itemId === WOOD_ID && c.serial === null).length >= BRACE_WOOD;
}

/** Stone can be laid here, by this one, now (the chip). */
export const wantsStone = (z: ZoneDO, who: Session): boolean => laying(z, who) && z.litFor(who) && (state(z).stone ?? 0) < PIER_STONE && (state(z).rain ?? 0) < HIGH_MS && blocks(who).length > 0;

/** What to press beside the wright. */
export function chips(z: ZoneDO, who: Session): string[] {
  if (who.roomId !== YARD && who.roomId !== SHOP) return [];
  if (hold.grudge(z, who.pubkey)) return who.items.some((c) => c.itemId === WOOD_ID && c.serial === null) ? ["give wood"] : [];
  const w = wanted(state(z)), has = (id: string) => who.items.some((c) => c.itemId === id && c.serial === null);
  return [...town.goodsChips(z, who), ...(w.wood && has(WOOD_ID) ? ["give wood for the bridge"] : []), ...(w.iron && has(IRON_ID) ? ["give iron for the bridge"] : [])];
}

export function tick(z: ZoneDO, now: number): void {
  if (!stands(z)) return;
  const m = mem(z), dt = m.at ? Math.min(10_000, Math.max(0, now - m.at)) : 0; // time the world was running, no more
  m.at = now;
  restore(z);
  river(z, m.s, now, dt);
  drain(z, m.s, now);
  trip(z, m.s, now, dt);
  if ((m.s.rain || m.s.out) && now - m.savedAt >= SAVE_MS) keep(z, now);
}

// ---- what the wright has to say of it ---------------------------------------------------------
export function says(z: ZoneDO, now = Date.now()): string {
  const s = state(z);
  if (s.out) return `"Keep them off me and I'll have it up," says the wright. "That's all I need from anybody."`;
  if ((s.rain ?? 0) >= HIGH_MS && risk(s, now) && !s.braced && !s.hit) return `"Have you looked at that river?" says the wright. "Ten bundles, wedged in at the piers. It has to be while it's up. After's no use."`;
  if (!passable(z) && levelsUp(z, WATH, now)) return `"The levels are under, and that's the road cut in two till they drain," says the wright. "People ask me what a bridge is for."`;
  if (s.stage >= WHOLE) return `"It's up," the wright says. "It's never up for good. People think you build a bridge once."`;
  if (s.fell && s.stage === BEAMS && !ready(s)) return `"It left me the beams," says the wright. "It left me the beams last time as well. I'll want wood."`;
  if (!ready(s)) return `"Wood," says the wright. "Split, and dry, and more of it than you think. And iron, when there's iron."`;
  if (tollmen.holder(z)) return `"It's cut and it's stacked," the wright says. "I'm not wheeling it down there to him."`;
  return `"It's cut and it's stacked," the wright says. "I'll take it out when there's a day in front of me. I'd sooner not go by myself."`;
}
