// ASKING ONE OF THEM ABOUT ANOTHER (rome, 2026-12-29). `ask reeve about widow`. Finding somebody
// is asked for a step at a time, and never handed over: somebody from another part knows only
// which part, and who there to ask, and the way to that one's door (2026-12-30: being sent to a
// part and told to ask there was being sent to an empty field). A neighbour knows the way to the
// house, and what they are likely at if they are not in it; a friend knows which of the two it is. Only one who can
// see them says where they are. The map looks a place up by its name, so outside of that nobody
// names where it is you are going, only the turnings on the way.
//
// One who is lost in the fog is not found by asking (late-home.ts), and nobody has a word to say
// about the letter-cutter (letter-cutter.ts).
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { cap, isDusk, isNight } from "./zone-util";
import { pick, chance } from "./rng";
import { LAKE_WATER } from "./north-places";
import { CATS } from "./new-folk";
import { FARMER_IDS } from "./farm-folk";
import { UNTHANK_ROOMS } from "./north-life";
import * as finale from "./goodleave-won";
import * as cutter from "./letter-cutter";
import * as events from "./events";
import * as lateHome from "./late-home";
import * as life from "./town-life";
import * as town from "./town";
import * as unthank from "./unthank";

import { lakeOf, noBoat } from "./boat";
import { heldExits } from "./ai";

const HEARTH = "the-alehouse";
const WATER: ReadonlySet<string> = new Set(LAKE_WATER);
const HE = new Set(["the-skinner", "the-bonesetter", "the-old-drover", "the-smith", "the-lamplighter", "the-carter", "the-islander", "the-goatherd", "the-old-farmer", "the-young-farmer", "the-ginger-cat"]);

// ---- what was asked ----------------------------------------------------------------------------
export interface Question { who: string; of: string; where: boolean } // who: of whom it is asked; where: it was put so, and is about somebody
const BEFORE = /^(?:(?:is|are|s|does|do|did|can|could|might|would|will|has|i|we|you|find|the|a|to|be|that|get)\s+)+/, AFTER = /(?:\s+(?:is|are|live|lives|stay|stays|sleep|sleeps|be|gone|go|goes|got|at|to|now|please|found|work|works|may|might|usually))+$/;
const bare = (x: string): string => ` ${x.trim()}`.replace(/^ /, "").replace(BEFORE, "").replace(AFTER, "").trim();
/** What is being asked about, if it is asked about something. The words are what followed talk or ask. */
export function question(arg: string): Question | null {
  const text = arg.toLowerCase().replace(/[.,!?]/g, "").replace(/['\u2019]s\b/g, " s").replace(/ s (house|farm|shop|place)$/, "").replace(/\s+/g, " ").trim();
  const w = /^(.*?)\s*(?:\babout\s+)?\bwhere\b\s*(.*)$/.exec(text), a = w ?? /^(.*?)\s*\babout\b\s*(.+)$/.exec(text);
  return a ? { who: a[1]!.replace(/^(to|with)\b\s*/, "").replace(/^the\b\s*/, "").trim(), of: bare(a[2]!), where: !!w } : null;
}
interface Known { id: string; name: string }
const words = (x: string): string[] => x.toLowerCase().split(/[\s-]+/).filter((w) => w && w !== "the");
/** Everybody a word could mean: by whole words of the name, for "cart" is not the carter. */
export function meant(of: string): Known[] {
  const said = words(of).flatMap((w) => w === "boatkeeper" ? ["boat", "keeper"] : w === "goatwife" ? ["goat", "wife"] : w === "cats" || w === "dogs" ? [w.slice(0, -1)] : [w]);
  if (!said.length) return [];
  return [...unthank.allOfThem(), ...unthank.DOGS, ...CATS].filter((p) => said.every((w) => words(p.name).includes(w) || (w === "cat" && CATS.some((c) => c.id === p.id))));
}

// ---- saying where ------------------------------------------------------------------------------
const PLACE: Record<string, string> = { "unthank-reeves-house": "the reeve's house", "the-skinners-lane": "the skinner's lane", "unthank-gatehouse": "the gatehouse", "inside-the-middle-hut": "the middle hut", "inside-the-far-hut": "the far hut", "inside-the-cheese-hut": "the cheese hut", "the-pump-court": "the pump court" };
/** A room as one of them would say it. */
export function place(z: ZoneDO, room: string): string {
  const name = PLACE[room] ?? z.world!.rooms.get(room)?.name ?? "somewhere about";
  return /^the /i.test(name) ? name.toLowerCase() : name;
}
const at = (z: ZoneDO, room: string): string => {
  const p = place(z, room), on = /\b(green|landing|road|down|ridge)$/i.test(p), into = /\b(street|lane|yard|garden|shop|barn|sty|trees|row|rows|hut|field|patch|plots)$/i.test(p) || (/house$/.test(p) && /^the /.test(p));
  return `${room === HEARTH || room.startsWith("unthank-") && !into ? "at" : on ? "on" : into ? "in" : "at"} ${p}`;
};
const either = (list: string[]): string => list.length < 2 ? list[0] ?? "" : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`;

type Leg = { dir: string; to: string };
// Read only. Once aboard, the boat follows the traveller across the same lake.
function passable(z: ZoneDO, start: string, from: string, to: string): boolean {
  if (events.wayUnderWater(z, to)) return false;
  if (!WATER.has(to)) return true;
  if (from !== start && WATER.has(from) && lakeOf(from) === lakeOf(to)) return true;
  return !noBoat(z, from, to);
}
/** The way there on foot, by the open air (the alehouse has a door each side), and over the water only if there is no other. */
export function way(z: ZoneDO, a: string, b: string, held?: ReadonlyMap<string, string>): Leg[] | null {
  if (a === b) return [];
  for (const strict of [2, 1, 0]) {
    const from = new Map<string, { back: string; dir: string } | null>([[a, null]]), queue = [a];
    for (const r of queue) {
      if (r === b) break;
      for (const e of z.world!.exits.get(r) ?? []) {
        const to = e.to_room;
        if (e.key_item || from.has(to) || (strict > 1 && WATER.has(to)) || (strict > 0 && to !== b && to !== HEARTH && unthank.indoors(to))) continue;
        if ((r === a && held?.has(e.dir)) || !passable(z, a, r, to)) continue;
        from.set(to, { back: r, dir: e.dir });
        queue.push(to);
      }
    }
    if (!from.has(b)) continue;
    const legs: Leg[] = [];
    for (let r = b; from.get(r); r = from.get(r)!.back) legs.unshift({ dir: from.get(r)!.dir, to: r });
    return legs;
  }
  return null;
}
/** ...and as much of it as anybody would be told: how to set off, and the turnings, two of them at the most. Where it ends is
 *  not named. `upto`: only as far as the first room of these. */
export function wayWords(z: ZoneDO, a: string, b: string, upto?: (room: string) => boolean, held?: ReadonlyMap<string, string>): string {
  let legs = way(z, a, b, held);
  if (!legs) return "I can’t tell you a clear way there just now.";
  if (legs && upto) { const n = legs.findIndex((l) => upto(l.to)); if (n >= 0) legs = legs.slice(0, n + 1); }
  if (!legs?.length) return "";
  const runs: Leg[] = [];
  for (const l of legs) if (runs.at(-1)?.dir === l.dir) runs.at(-1)!.to = l.to; else runs.push({ ...l });
  const over = legs.some((l) => WATER.has(l.to)) ? " It's over the water." : "", [one, two] = runs;
  if (legs.length === 1) return `${cap(one!.dir)} from here, and that's it.`;
  if (runs.length === 1) return `Straight ${one!.dir} from here.${over}`;
  const start = `${cap(one!.dir)} as far as ${place(z, one!.to)}, then ${two!.dir}`;
  return `${start}${runs.length === 2 ? "" : ` to ${place(z, two!.to)}, and on from there`}.${over}`;
}

// ---- who knows ---------------------------------------------------------------------------------
type Part = "farms" | "huts" | "lake" | "town";
export const partOf = (id: string): Part => FARMER_IDS.has(id) ? "farms" : id === "the-goat-wife" || id === "the-goatherd" ? "huts" : id === "the-boat-keeper" || id === "the-islander" ? "lake" : "town";
const LOT: Record<Part, (He: string) => string> = { farms: (He) => `${He}'s one of the farm lot.`, huts: (He) => `${He}'s up with the goats.`, lake: (He) => `${He}'s one of the lake lot.`, town: (He) => `${He}'s one of the town lot.` };
/** They are where this one can see them, or next door to it. */
function nextDoor(z: ZoneDO, here: string, room: string, held: ReadonlyMap<string, string>): string | undefined {
  for (const e of z.world!.exits.get(here) ?? []) {
    if (e.to_room === room && !e.key_item && !held.has(e.dir) && passable(z, here, here, room))
      return cap(e.dir) + " from here, and that's it.";
  }
}
// What they are likely at, if they are not in. The work, and not the name of the place it is done.
const AT_WORK: Record<string, string> = {
  "the-reeve": "she'll be out straightening her notices", "the-skinner": "he'll be scraping something", "the-bonesetter": "he'll be on his knees in a herb bed",
  "the-alewife": "she'll be out the back, turning the fish", "the-old-drover": "he'll be asleep on a stool, or leaning on his stick", "the-wright": "she'll be in amongst the timber",
  "the-smith": "he'll be out in front with the shoes", "the-baker": "she'll be on the step, getting some air", "the-lamplighter": "he'll be seeing to a lamp",
  "the-boat-keeper": "she'll be down by the water", "the-islander": "he'll be weeding, or sat looking at the water", "the-tanner": "she'll be up to the elbows in a pit, or sat scraping it off",
  "the-carter": "he'll be under a cart", "the-goat-wife": "she'll be milking, or turning cheeses", "the-goatherd": "he'll be up high, where he can see all of them",
  "the-ploughwoman": "she'll be out on the ploughed ground, in the mud", "the-old-farmer": "he'll be with his pigs, or at the gate", "the-weaver": "she'll be out cutting nettles, or feeding a pig",
  "the-young-farmer": "he'll be up a ladder in the fruit, or stacking", "the-widow": "she'll be at her cabbages, or sharpening something",
};

// A thing each of them might do about being asked. True wherever they are stood.
const MANNER: Record<string, string> = {
  "the-reeve": "She will remember that you asked.", "the-skinner": "He looks at your boots, to see if they are up to it.", "the-bonesetter": "He looks to see if you are limping.",
  "the-alewife": "She has said all of it without stopping what she is at.", "the-old-drover": "He nods along to it, as if he were walking it.", "the-wright": "She measures it out for you between two fingers.",
  "the-smith": "It is a lot, for him.", "the-baker": "She wipes her hands, and points, and wipes them again.", "the-lamplighter": "He says it over again, quietly, to be sure of it.",
  "the-boat-keeper": "She looks at the sky while she says it.", "the-islander": "He seems surprised to have been asked.", "the-tanner": "She points with her elbow.",
  "the-carter": "He points, thinks about it, points the other way, and goes back to the first.", "the-goat-wife": "She looks you up and down, and seems to think you will manage it.", "the-goatherd": "It takes him some time.",
  "the-ploughwoman": "She turns you round by the shoulders to face it.", "the-old-farmer": "He has already gone back to what he was looking at.", "the-weaver": "She draws it in the air with one finger, corner by corner.",
  "the-young-farmer": "He goes a little red.", "the-widow": "She has not turned her back to you to say it.",
};

const houseOf = (z: ZoneDO, id: string): string => { const p = unthank.personOf(id); return (p && unthank.homeOf(z, p)) || "the-skinners-lane"; };
/** Where one of them is worth looking for just now: their house by day, for they are in it or their work is said; of an
 *  evening wherever they have got to. Undefined: gone in, and nobody comes to the door. */
function found(z: ZoneDO, id: string, now: number): string | undefined {
  const room = unthank.whereIs(z, id, now);
  return !room ? undefined : isNight(now) || isDusk(now) ? room : unthank.outWalking(z, id, now) ?? houseOf(z, id);
}
/** What anybody makes of one who is out walking: which way they went, and not their door. Undefined: they are not out. */
function walkingWords(z: ZoneDO, id: string, here: string, now: number, held: ReadonlyMap<string, string>): string | undefined {
  const He = HE.has(id) ? "He" : "She";
  if (finale.visits(z, id, now)) return `${He}'s gone up the hill with the others. ${He}'ll not be back before tomorrow.`;
  const to = unthank.outWalking(z, id, now);
  if (!to) return undefined;
  return to === here ? `${He}'s out walking. ${He}'ll be by here in a minute, I'd think.` : `${He}'s out walking, I think. ${wayWords(z, here, to, undefined, held)}`;
}
/** Who to go and ask about `of`, by somebody who does not know: one of their own part, living, not lost, and speaking to
 *  them. Whoever is in the room, or the next one, before anybody; somebody who is about before one who has gone in; a friend
 *  before a neighbour; then the nearest. Nobody the far side of the water, unless `of` is too. Undefined: there is nobody but `of`. */
export function guide(z: ZoneDO, by: string, of: string, here: string, now: number, held?: ReadonlyMap<string, string>): string | undefined {
  const pet = !unthank.personOf(of), part = pet ? "town" : partOf(of);
  const wet = (legs: Leg[]): boolean => legs.some((l) => WATER.has(l.to));
  const direct = pet ? null : way(z, here, houseOf(z, of), held), over = !!direct && wet(direct);
  let best: { id: string; far: number } | undefined;
  for (const { id } of unthank.allOfThem()) {
    if (id === of || id === by || partOf(id) !== part || !town.lives(z, id) || lateHome.missing(z, id) || unthank.notSpeaking(z, id, of, now)) continue;
    const room = unthank.whereIs(z, id, now), to = found(z, id, now);
    if (room === here) return id;
    const beside = !!room && !!held && !!nextDoor(z, here, room, held), legs = way(z, here, beside ? room : to ?? houseOf(z, id), held);
    if (!legs || (wet(legs) && !over)) continue;
    const far = legs.length + (life.friends(id, of) ? 0 : 1000) + (to ? 0 : 10000) - (beside ? 100000 : 0);
    if (!best || far < best.far) best = { id, far };
  }
  return best?.id;
}
/** ...and that said: who, the way to their door, and what they are likely at if they are not in. */
function sendTo(z: ZoneDO, id: string, here: string, now: number, held: ReadonlyMap<string, string>): string {
  const he = HE.has(id) ? "he" : "she", him = he === "he" ? "him" : "her", house = houseOf(z, id), room = unthank.whereIs(z, id, now);
  if (room === here) return `Ask ${unthank.nameOf(id)}, there. ${cap(he)}'d know.`;
  const who = `Ask ${unthank.nameOf(id)}, ${he}'d know.`, near = room && nextDoor(z, here, room, held);
  if (near) return `${who} ${cap(he)}'s ${at(z, room)}. ${near}`;
  const walk = walkingWords(z, id, here, now, held);
  if (walk) return `${who} ${walk}`;
  const to = found(z, id, now), late = isNight(now) || isDusk(now), door = to ?? house;
  const home = here === door ? `${cap(he)} lives here.` : wayWords(z, here, door, undefined, held);
  if (!to) return `Ask ${unthank.nameOf(id)}, but not now. Nobody there'd come to the door till ${late ? "morning" : "later on"}. ${home}`;
  if (late) return `${who} ${to === house ? "" : to === HEARTH ? `${cap(he)}'ll be at the alehouse by now. ` : `${cap(he)}'ll not have gone in yet. `}${home}`;
  return `${who} ${home} ${unthank.personOf(id)!.day.some((r) => events.raining(z, r)) ? `You'll find ${him} in, I'd think.` : `If ${he}'s not in, ${AT_WORK[id]!}.`}`;
}

/** What `id` says to somebody who has asked about `of`. */
export function answer(z: ZoneDO, s: Session, id: string, of: Known, now: number): string {
  const by = unthank.nameOf(id), here = s.roomId, p = unthank.personOf(of.id);
  const said = (a: string, b = ""): string => {
    const does = z.litFor(s) && chance(0.3) ? ` ${MANNER[id] ?? ""}` : "";
    return `"${/[.?!]$/.test(a) ? a.replace(/\.$/, ",") : a + ","}" says ${by}.${b.trim() ? ` "${b.trim()}"` : ""}${does.trimEnd()}`;
  };
  if (of.id === id) return `"That's me," says ${by}. "You've found ${HE.has(id) ? "him" : "her"}."`;
  if (!p) return pet(z, said, id, here, of, now, s);
  const he = HE.has(of.id) ? "he" : "she", him = he === "he" ? "him" : "her", his = he === "he" ? "his" : "her", He = cap(he);
  if (!town.lives(z, of.id)) return said("There's nobody of that trade here.");
  const lost = lateHome.missing(z, of.id);
  if (lost) return said(`${He} went out by ${lost}, and ${he}'s not come in.`, "There's fog on the road. I'd not like to say more than that.");
  if (unthank.notSpeaking(z, id, of.id, now)) return `"${cap(him)}?" says ${by}. "Find ${him} yourself."`;
  const room = unthank.whereIs(z, of.id, now);
  if (room === here) return said(pick([`That's ${him}, there.`, `Behind you.`, `${He}'s right here.`]));
  const held = heldExits(z, s), near = room && nextDoor(z, here, room, held);
  if (room && near) return said(`${He}'s ${at(z, room)}.`, near);
  const part = partOf(of.id), friend = life.friends(id, of.id), house = houseOf(z, of.id), walk = walkingWords(z, of.id, here, now, held);
  if (!friend && partOf(id) !== part) {
    const who = guide(z, id, of.id, here, now, held);
    if (who) return said(LOT[part](He), sendTo(z, who, here, now, held));
    // nobody else there to ask: their own door, if there is a way to it, and what they are at if they are not in
    if (walk) return said(LOT[part](He), walk);
    const about = !way(z, here, house, held) || isNight(now) || isDusk(now) || p.day.some((r) => events.raining(z, r)) ? "" : ` If ${he}'s not in, ${AT_WORK[of.id]!}.`;
    return said(LOT[part](He), `${here === house ? `${He} lives here.` : wayWords(z, here, house, undefined, held)}${about}`);
  }
  if (walk) { const [first, ...rest] = walk.split(/(?<=\.) /); return said(first!, rest.join(" ")); }
  const home = friend && room || here === house ? "" : wayWords(z, here, house, undefined, held), work = AT_WORK[of.id]!;
  if (isNight(now) || isDusk(now)) {
    if (friend && room) return said(room === house ? `${He}'ll be at home.` : `${He}'s not at home, I know that.`, wayWords(z, here, room, undefined, held));
    return said(isNight(now) ? `${He}'ll be in ${his} bed, I'd think.` : `${He}'ll be stopping work about now.`, home || `${He} lives here.`);
  }
  if (friend && room) return said(room === house ? `${He}'ll be in.` : p.day.includes(room) ? `${cap(work)}.` : `${He}'s not at home, I know that.`, wayWords(z, here, room, undefined, held));
  if (p.day.some((r) => events.raining(z, r))) return said(`${He}'ll be in out of the wet.`, home || `${He} lives here.`);
  return said(home ? `I know the house.` : `${He} lives here.`, `${home} ${home ? `If ${he}'s not in, ${work}` : cap(work)}.`);
}
function pet(z: ZoneDO, said: (a: string, b?: string) => string, id: string, here: string, of: Known, now: number, s: Session): string {
  const cat = CATS.some((c) => c.id === of.id), it = !cat ? "it" : HE.has(of.id) ? "he" : "she", It = cap(it), room = unthank.whereIs(z, of.id, now);
  if (room === here) return said(pick([`${It}'s right here.`, "Look down."]));
  const held = heldExits(z, s), near = room && nextDoor(z, here, room, held);
  if (room && near) return said(`${It}'s ${at(z, room)}.`, near);
  if (partOf(id) !== "town") {
    const who = guide(z, id, of.id, here, now, held);
    return said(LOT.town(It), who ? sendTo(z, who, here, now, held) : wayWords(z, here, "the-town-green", (r) => UNTHANK_ROOMS.has(r), held));
  }
  return said(cat ? `${It} goes where ${it} likes.` : `${It} goes its rounds.`, room ? wayWords(z, here, room, undefined, held) : "");
}

/** Somebody has asked `id` about somebody. True: it was about one of them, and is answered. */
export function asked(z: ZoneDO, s: Session, id: string, q: Question, now: number): boolean {
  if (cutter.isHer(q.of)) { unthank.tells(z, s, id, `"No," says ${unthank.nameOf(id)}, and talks about something else.`, now); return true; }
  let who = meant(q.of);
  if (who.length > 1) who = who.filter((p) => p.id !== id && town.lives(z, p.id));
  if (!who.length && !q.where) return false; // about something else: whatever they have to say
  unthank.tells(z, s, id, !who.length ? `"I don't know who you mean," says ${unthank.nameOf(id)}.` : who.length > 1 ? `"Which?" says ${unthank.nameOf(id)}. "${cap(either(who.map((p) => p.name)))}?"` : answer(z, s, id, who[0]!, now), now);
  return true;
}
