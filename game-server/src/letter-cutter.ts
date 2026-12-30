// THE LETTER-CUTTER (2026-12-29). The words of the Named Graves always said that somebody goes
// over the letters. She was Unthank's stone cutter, she has been dead a long time, and it is her.
//
// She goes about as the living of the town do (town-life.ts): each night she picks where to be,
// tipped by how things stand, and walks there room by room, and nothing of it is a timetable.
// Some nights she does not come. When a nomad has died in the north country she always does,
// and cuts the name on the end stone of the row, where anybody can go and read it.
//
//   seen      only where nothing is burning: no flame in a hand or on the ground, and none on the
//             walls, and there is a torch on every wall in Unthank. So she is seen in the rain
//             and in a wind, which put them out, and on a still dry night she is only heard
//   dry       out on the nights she comes, oftenest at the graves, and through the town
//   heard     wet or dry, seen or not: tapping at the stones, and the noises in NOISES
//   rain, wind out, any night, and all through the town (and a name that is owed is cut first)
//   a blow    goes through her. She is no creature: nothing hunts her and nothing can hurt her
//   the dogs  will not be in a room with her, or go through one (unthank.ts asks `room`)
//   the cats  now and then go and sit where she is, and watch
//
// Saved in the events under "letter-cutter": the names still to cut and the last few cut.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { chance, pick, randInt } from "./rng";
import { DAY_CYCLE_MS, NIGHT_LIT, PRESENCE_ODDS, PRESENCE_ROOM_MS } from "./zone-data";
import { carriesLight } from "./light";
import { NORTH_LOOKS } from "./north-looks";
import { roll, score } from "./town-life";
import * as acts from "./town-acts";
import * as events from "./events";
import * as unthank from "./unthank";
import * as stirs from "./stirs";

export const LETTER_CUTTER = "the-letter-cutter", NAME = "the letter-cutter";
const GRAVES = "the-named-graves", YARD = "unthank-churchyard", WALK = "the-church-walk", SHOPS = "the-shut-shops", GREEN = "the-town-green";
const WEST = "the-west-street", CORNER = "the-drove-corner", EAST = "the-east-street", NEWER = "the-newer-houses";
const MIN = 60_000, HALF = DAY_CYCLE_MS / 2, SLOT = 9 * MIN, WET_SLOT = 4 * MIN; // in the rain or the wind she does not stop long anywhere
const COMES_ODDS = 0.6;
const DRY_GRAVES = 4;                   // on a dry night she is at the stones about one time in three
const CUT_MS = 3 * MIN;                 // at the stone this long to a name
const STEP_MS: [number, number] = [12_000, 24_000]; // as the living walk (unthank.ts)
const STOOD_MS = 8_000, LOOK_MS = 6_000, TALK_MS = 4_000, LOOKS_AGAIN_MS = 6 * MIN;
const OWES = 12, KEEPS = 8;

// ---- the names -------------------------------------------------------------------------------------
interface Book { owed: string[]; cut: [name: string, times: number][]; day?: number } // newest first; `day`: the last night she cut one
const books = new WeakMap<ZoneDO, { raw: string; b: Book }>();
function book(z: ZoneDO): Book {
  const raw = z.events?.get("letter-cutter")?.data ?? "";
  let c = books.get(z);
  if (!c || c.raw !== raw) {
    let b: Book = { owed: [], cut: [] };
    try { const x = raw && JSON.parse(raw); if (x?.owed && x.cut) b = x; } catch { /* a fresh one */ }
    books.set(z, c = { raw, b });
  }
  return c.b;
}
function keep(z: ZoneDO, b: Book): void {
  const raw = JSON.stringify(b);
  books.set(z, { raw, b });
  z.events.set("letter-cutter", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: raw });
  z.markSimDirty?.();
}
const LANDS = new Set(["north", "goodleave"]);
/** A nomad has died (chronicle.ts). In her country, she has a name to cut. */
export function owes(z: ZoneDO, name: string, region: string): void {
  if (!LANDS.has(region) || !z.events || !unthank.stands(z)) return;
  const b = book(z);
  if (!b.owed.includes(name)) keep(z, { ...b, owed: [...b.owed, name].slice(-OWES) });
}
/** What a close look at the stones adds: the names on the last of them. `feature` is what the look answered with. */
export function under(z: ZoneDO, room: string, feature: string): string {
  if (room !== GRAVES || !Object.values(NORTH_LOOKS[GRAVES]!).includes(feature)) return "";
  const { cut } = book(z);
  if (!cut.length) return "";
  const names = cut.map(([n]) => n), list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
  const again = cut.filter(([, n]) => n > 1).map(([who, n]) => ` ${who} has been gone over ${n > 2 ? "again and again, and is deeper than the rest" : "a second time"}.`).join("");
  return ` The end stone of the row was left smooth. It has ${cut.length > 1 ? "names" : "a name"} on it now, and the cuts are still white: ${list}.${again}`;
}

// ---- where she is ----------------------------------------------------------------------------------
interface Act { frame: string; at: number; until: number }
interface State {
  at?: string | null; step: number; next: number; told: number; since: number;
  looks: Map<string, number>; said: Map<string, number>; // by nomad: not again until, and how many of her lines
  sees: Map<string, boolean>;                            // who is in the room with her, and whether they see her
  acts: Map<string, Act>; frame?: string;
}
const states = new WeakMap<ZoneDO, State>();
function state(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) states.set(z, s = { step: 0, next: 0, told: 0, since: 0, looks: new Map(), said: new Map(), sees: new Map(), acts: new Map() });
  return s;
}
/** The room she is in, if she is anywhere. */
export const room = (z: ZoneDO): string | null => states.get(z)?.at ?? null;
/** Are the town's torches out here, in the rain or the wind? The words and the picture both go by this. */
const doused = (z: ZoneDO, r: string): boolean => events.townDoused(z, r);
const ROUND = [[GRAVES, 0.8], [YARD, 0.8], [WALK, 0.8], [SHOPS, 1], [GREEN, 1], [WEST, 1], [CORNER, 1], [EAST, 1], [NEWER, 1]] as const;
/** Where she would be: null is not about at all. The same sum gives the same answer after a restart. */
export function goes(z: ZoneDO, now: number): string | null {
  const day = Math.floor(now / DAY_CYCLE_MS), into = now % DAY_CYCLE_MS - HALF;
  if (into < 0 || into > HALF - (5 + roll(LETTER_CUTTER, "to", day) * 25) * MIN) return null;
  const b = book(z), owed = b.owed.length > 0, work = owed || b.day === day; // work: something to cut tonight, or cut already
  const dry = !doused(z, GRAVES);
  if (dry && !((work || roll(LETTER_CUTTER, "comes", day) < COMES_ODDS) && into >= roll(LETTER_CUTTER, "from", day) * (work ? 12 : 40) * MIN)) return null;
  if (owed) return GRAVES;
  const n = Math.floor(now / WET_SLOT);
  let best: string = GRAVES, top = -1;
  for (const [r, w] of ROUND) {
    const v = score(LETTER_CUTTER, r, n, dry && r === GRAVES ? DRY_GRAVES : w);
    if (v > top) { top = v; best = r; }
  }
  return best;
}
/** Nothing burning by them: not on the walls, nor in their own hand, nor another's, nor on the ground. */
const flameless = (z: ZoneDO, s: Session): boolean => (!NIGHT_LIT.has(s.roomId) || doused(z, s.roomId)) && !carriesLight(s) && !z.roomLit(s.roomId) && !z.roomHasBearer(s.roomId, s);
/** Is she there to this one's eyes? The dark hides everybody else, and not her. */
export const seenBy = (z: ZoneDO, s: Session): boolean => room(z) === s.roomId && !z.outOfWorld(s) && !z.inDen?.has(s.pubkey) && flameless(z, s);
const present = (z: ZoneDO, s: Session, r: string): boolean => s.roomId === r && s.hp > 0 && !z.outOfWorld(s) && !z.inDen?.has(s.pubkey);
/** One line for whoever sees her and another for whoever does not. An empty one is not said. The noise in `cls` is heard by both. */
function tell(z: ZoneDO, r: string, seen: string, heard: string, cls: string, except?: string, visibility?: ReadonlyMap<string, boolean>): void {
  for (const s of z.sessions.values()) {
    if (!present(z, s, r)) continue;
    const line = s.pubkey === except ? "" : (visibility?.get(s.pubkey) ?? flameless(z, s)) ? seen : heard;
    if (line) z.send(s, line, cls);
  }
}

// ---- what she is at --------------------------------------------------------------------------------
interface Doing { frame: string; words: string; lines: string[]; taps: boolean }
const TAPPING = ["Something taps close by, lightly, metal on metal on stone, and stops, and goes on.", "There is a tapping, a few blows and a breath, and nobody at any of the stones."];
// Her own noises (public.ts, ACTION_SOUNDS). Two more go with what happens: she comes on a breath, and goes with a tap turned backwards.
const NOISES: { sfx: string; seen: string; heard: string }[] = [
  { sfx: "herbreath", seen: "The letter-cutter draws a long breath, as if she had only now remembered to.", heard: "Somebody draws a breath, close to your ear, and does not let it out." },
  { sfx: "herhum", seen: "The letter-cutter hums two notes, the second one lower, and gets no further with it.", heard: "Somebody hums two notes, an old woman by the sound of it, and gets no further. There is nobody it could be." },
  { sfx: "herchisel", seen: "The letter-cutter tries the chisel on a stone, once, and listens to it ring.", heard: "A chisel touches stone, once, close by, and the ring of it takes its time dying away." },
  { sfx: "herjar", seen: "A low note comes from where the letter-cutter is, like breath across the neck of a jar.", heard: "There is a low note close by, like breath across the neck of a jar, and then there is not." },
];
const STANDS = (frame: string, words: string, ...lines: string[]): Doing => ({ frame, words, lines, taps: false });
const CUTS: Doing = { frame: "cut-the-letters", words: "down on her knees at one of the stones, going over the letters with a mallet and a chisel", taps: true,
  lines: ["The letter-cutter sets the chisel in the foot of a letter, and taps, and it goes in as if the stone were waiting.", "The letter-cutter runs her thumb down a stroke she has cut, and goes back to the top of it."] };
const NEW: Doing = { frame: "cut-the-letters", words: "down on her knees at the end stone of the row, cutting a name that was not there before", taps: true,
  lines: ["The letter-cutter says a letter under her breath, and cuts it, and says the next.", "The letter-cutter blows along the stone. No dust comes off it."] };
const PICKS: Doing = { frame: "clean-the-letters", words: "bent close to a stone, picking the moss out of a name with a bent pin", taps: false,
  lines: ["The letter-cutter works the pin round the inside of a letter, and out comes the moss, all in one piece.", "The letter-cutter reads a name through with one finger, and her lips move."] };
const AT: Record<string, Doing[]> = {
  [GRAVES]: [CUTS, CUTS, PICKS],
  [YARD]: [PICKS, STANDS("idle", "standing over the stone with the space left on it, with the chisel ready in her hand", "The letter-cutter looks at the smooth place on the stone, and waits, as if somebody were going to tell her.")],
  [WALK]: [STANDS("clean-the-letters", "bent to the warm part of the wall with her hands held out to it, not quite touching", "The letter-cutter turns one hand over in front of the wall, the way people do at a fire.")],
  [SHOPS]: [STANDS("turn-the-back", "standing at the shop front that says ASK with her back to you, reading the chalk", "The letter-cutter follows the chalk with the point of the chisel, a hair off the board. She does not think much of the K.")],
  [GREEN]: [STANDS("idle", "standing on the grass by herself, turning a chisel over in her fingers", "The letter-cutter looks at one door on the green, and then the next, all the way round. She might be counting.")],
  [WEST]: [STANDS("idle", "standing in the middle of the street with the rain coming down through her, looking from window to window", "The letter-cutter looks in at a window from where she stands, and then in at the next one.")],
  [CORNER]: [STANDS("clean-the-letters", "bent to the stones along the foot of the corner house, feeling for the dents in them", "The letter-cutter puts a finger in one of the dents, and shakes her head over it. It is not how she would have done it.")],
  [EAST]: [STANDS("idle", "standing in the gutter, and the water runs through the hem of her and out the other side", "The letter-cutter watches the water go down the channel, and looks up the way it came.")],
  [NEWER]: [STANDS("clean-the-letters", "bent to the row of little marks beside one of the doors", "The letter-cutter goes along the marks with one finger, and gets to the end, and waits, as if there might be more.")],
};
// Two of those have the rain in them. On a windy night, with none falling:
const WINDY: Record<string, Doing[]> = {
  [WEST]: [STANDS("idle", "standing in the middle of the street with the wind going straight through her, looking from window to window", "The letter-cutter looks in at a window from where she stands, and then in at the next one.")],
  [EAST]: [STANDS("idle", "standing in the gutter with the wind blowing down the street, and not a thread of her moves in it", "The letter-cutter looks down the street the way the wind is going, and then up the way it came.")],
};
const WALKS: Doing = { frame: "walk", words: "going by, with a mallet in one hand and a chisel in the other, and no sound to her feet", lines: [], taps: false };
function doing(z: ZoneDO, now: number, want = goes(z, now)): Doing {
  const at = room(z)!;
  if (want !== at) return WALKS;
  if (at === GRAVES && book(z).owed.length) return NEW;
  if (at === GRAVES && !doused(z, at)) return CUTS; // there is nothing of her on a dry night but the sound of it
  const windy = WINDY[at];
  const all = windy && !events.raining(z, at) ? windy : AT[at]!;
  return all[Math.floor(roll(LETTER_CUTTER, "at", Math.floor(now / SLOT)) * all.length)]!;
}

const redraw = (z: ZoneDO, r: string): void => z.refreshRoomCtx(r);
function comes(z: ZoneDO, r: string, st: State, now: number): void {
  const dog = unthank.dogNameAt(z, r, now);
  st.sees.clear();
  for (const s of z.sessions.values()) {
    if (!present(z, s, r)) continue;
    if (dog && z.litFor(s)) z.send(s, `${dog} is on its feet with all its hair up, looking at one place, and going backwards.`, "amb");
    st.sees.set(s.pubkey, flameless(z, s));
  }
}
/** Once every beat of the town (unthank.tick). */
export function tick(z: ZoneDO, now: number): void {
  const st = state(z), want = goes(z, now);
  if (st.at === undefined) { st.at = want; st.since = now; } // the first look after a restart: she is where she would be
  for (const [k, a] of st.acts) if (now >= a.until) st.acts.delete(k);
  for (const [k, t] of st.looks) if (now >= t) st.looks.delete(k);
  // Keep the conversation through a short reconnect, then forget departed speakers.
  for (const k of st.said.keys()) if (!st.looks.has(k) && !z.sessions.has(k)) st.said.delete(k);
  const previous = st.at;
  if (st.at !== want && now >= st.step) walk(z, st, want, now);
  const at = st.at;
  if (!at) { if (st.sees.size) st.sees.clear(); return; }
  // Arrival already checked visibility for the arrival lines. Reuse that
  // result only within this synchronous pass, never across beats.
  const arrived = previous !== at, as = doing(z, now, want);
  const refresh = arrived || st.frame !== as.frame;
  // Only compare consecutive observations in this room.
  for (const key of st.sees.keys()) if (!z.sessions.has(key)) st.sees.delete(key);
  let fighting = false, notice: Session | undefined;
  for (const s of z.sessions.values()) {
    if (!present(z, s, at)) { st.sees.delete(s.pubkey); continue; }
    const did = st.sees.get(s.pubkey), sees = arrived && did !== undefined ? did : flameless(z, s);
    if (!fighting && z.inCombat(s)) fighting = true;
    if (!notice && sees && now - (s.movedAt ?? 0) >= STOOD_MS && now >= (st.looks.get(s.pubkey) ?? 0)) notice = s;
    if (did !== sees) st.sees.set(s.pubkey, sees);
    if (did === undefined || did === sees) continue;
    z.send(s, sees ? "The light goes, and the letter-cutter is there, as if she had been all the time." : `The light falls on the letter-cutter, and through her, and there is nobody there.${as.taps ? " The tapping goes on." : ""}`, sees ? "amb sfx-herbreath" : "amb sfx-herback");
    if (!refresh) z.sendCtx(s);
  }
  const stirred = [...st.sees.values()].some(Boolean) && stirs.beat(z, LETTER_CUTTER, at, "stands", as.frame === "walk" || st.acts.size > 0 || fighting, now); // she does not stand in one place either
  if (refresh || stirred) { st.frame = as.frame; redraw(z, at); }
  if (at === GRAVES && as === NEW) { if (now - st.since >= CUT_MS) cuts(z, st, now); } else st.since = now;
  if (fighting) return;
  if (notice && notices(z, st, notice, now)) return;
  // she is heard from as often as any one of the living is, and never on the heels of one of them
  if (!st.sees.size || !as.lines.length || now - st.told < PRESENCE_ROOM_MS || !acts.quiet(z, at, now) || !chance(PRESENCE_ODDS)) return;
  st.told = now;
  acts.broken(z, at, now);
  if (as.taps && chance(0.5)) return tell(z, at, pick(as.lines), pick(TAPPING), "amb sfx-tap", undefined, st.sees);
  if (!as.taps && chance(0.4) && [...st.sees.values()].some(Boolean)) return tell(z, at, pick(as.lines), "", "amb", undefined, st.sees);
  const own = pick(NOISES);
  tell(z, at, own.seen, own.heard, `amb sfx-${own.sfx}`, undefined, st.sees);
}
function walk(z: ZoneDO, st: State, want: string | null, now: number): void {
  st.step = now + randInt(...STEP_MS);
  const at = st.at ?? null;
  if (at === null) { // no door opens
    st.at = GRAVES; st.since = now;
    comes(z, GRAVES, st, now);
    tell(z, GRAVES, "There is an old woman at the end of the row. You did not see her come.", "Close by, something begins to tap, lightly, on stone.", "feed sfx-tap", undefined, st.sees);
    return;
  }
  const day = now % DAY_CYCLE_MS < HALF;
  if (at === (want ?? GRAVES) || day) {
    st.at = null;
    tell(z, at, day ? "It is getting light, and the letter-cutter is harder to see, and then she is only where you were looking." : "The letter-cutter lays her mallet down by the stone, and there is no mallet, and nobody there.", at === GRAVES ? "The tapping has stopped." : "", "feed sfx-herback");
    return redraw(z, at);
  }
  const e = unthank.stepToward(z, at, want ?? GRAVES, true);
  if (!e) { st.at = null; return redraw(z, at); }
  tell(z, at, `The letter-cutter goes ${e.dir}, and leaves no print${events.raining(z, at) ? " in the wet" : ""}.`, at === GRAVES && st.frame === "cut-the-letters" ? "The tapping has stopped." : "", "feed");
  st.at = e.to_room; st.since = now;
  comes(z, e.to_room, st, now);
  tell(z, e.to_room, "The letter-cutter comes along, an old woman in a long apron, and what is behind her shows through.", "It is colder, all at once, and then it is only the night again.", "feed sfx-herbreath", undefined, st.sees);
  redraw(z, at);
}
function cuts(z: ZoneDO, st: State, now: number): void {
  const b = book(z), [who, ...owed] = b.owed, times = b.cut.find(([n]) => n === who)?.[1] ?? 0;
  if (!who) return;
  st.since = now;
  keep(z, { owed, cut: [[who, times + 1], ...b.cut.filter(([n]) => n !== who)].slice(0, KEEPS) as Book["cut"], day: Math.floor(now / DAY_CYCLE_MS) });
  for (const s of z.sessions.values()) {
    if (!present(z, s, GRAVES)) continue;
    const mine = s.name === who, sees = st.sees.get(s.pubkey);
    z.send(s, sees ? mine ? "The letter-cutter blows along the end stone, and leans back to see it. It is your name." : `The letter-cutter blows along the end stone, and leans back to see it. It says ${who}.`
      : "The tapping stops. There is something on the end stone of the row that was not on it before.", "lore sfx-tap");
  }
}
const mine = (z: ZoneDO, s: Session): number => book(z).cut.find(([n]) => n === s.name)?.[1] ?? 0;
/** She has seen that there is somebody there. */
function notices(z: ZoneDO, st: State, s: Session, now: number): boolean {
  if (!acts.quiet(z, s.roomId, now)) return false;
  st.looks.set(s.pubkey, now + LOOKS_AGAIN_MS);
  acts.broken(z, s.roomId, now);
  st.told = now;
  z.send(s, mine(z, s) ? "The letter-cutter looks up at you, and nods, as you would to somebody you had done a job for."
    : "The letter-cutter looks up at you, and her lips move. She might be trying how you are spelled.", "amb");
  show(z, s, "look-at-you", LOOK_MS, now);
  return true;
}

// ---- what a person can do about her --------------------------------------------------------------------
function show(z: ZoneDO, s: Session, frame: string, ms: number, now: number): void {
  state(z).acts.set(s.pubkey, { frame, at: now, until: now + ms });
  z.sendCtx(s);
}
const named = (arg: string): boolean => /^(?:the\s+)?(?:letter(?:-|\s+))?cutter$/i.test(arg.trim());
export const isHer = named;
const means = (z: ZoneDO, s: Session, arg: string): boolean => named(arg) && seenBy(z, s);
/** For the picture, as the living are sent (unthank.drawn). */
export function drawn(z: ZoneDO, s: Session, now = Date.now(), out: { id: string; state: string }[] = []) {
  if (!seenBy(z, s)) return out;
  const a = state(z).acts.get(s.pubkey);
  out.push({ id: LETTER_CUTTER, state: `as:${doing(z, now).frame}${a && now < a.until ? `|${a.frame}:${a.at}:${((a.until - now) / 1000).toFixed(1)}` : stirs.steps(z, LETTER_CUTTER, s.roomId, now)}` });
  return out;
}
/** The lines a look at the room adds, to this one's eyes, in the light or the dark. */
export function roomLines(z: ZoneDO, s: Session, now = Date.now()): string[] {
  const out: string[] = [];
  if (s.roomId === GRAVES && book(z).cut.length && z.litFor(s)) out.push("There is new cutting on the end stone of the row, and the edges of it are white.");
  if (room(z) !== s.roomId) return out;
  const as = doing(z, now);
  const a = state(z).acts.get(s.pubkey), steps = !(a && now < a.until) && stirs.steps(z, LETTER_CUTTER, s.roomId, now); // as she is drawn
  if (flameless(z, s)) out.push(`The letter-cutter is here, ${steps ? "going a few steps off and coming back" : as.words}.`);
  else if (as.taps) out.push("Something is tapping, close by, lightly, on stone. It is not coming from anybody.");
  return out;
}
export function look(z: ZoneDO, s: Session, arg: string, now = Date.now()): string | null {
  if (!means(z, s, arg)) return null;
  show(z, s, "look-at-you", LOOK_MS, now);
  return "A thin old woman in a hood and a long stone-cutter's apron, grey with dust that does not come off on anything. She has a mallet in one hand and a chisel in the other, and there is no colour in her at all, and where she is thinnest you can see what is behind her. You cannot see much of her face under the hood, but it is turned to you, and she is reading you.";
}
const SAYS = [
  "\"How is it spelled?\" says the letter-cutter. You tell her. She says it over, a letter at a time, and nods.",
  "\"They wear,\" the letter-cutter says. \"You'd not think it. It's only rain.\"",
  "\"I've done one of them eleven times,\" says the letter-cutter. \"I never met her.\"",
  "\"You can put down a letter wrong,\" the letter-cutter says. \"You can't take it up again. So you ask.\"",
];
const SAYS_CUT = [
  "\"I've done yours,\" says the letter-cutter. \"It came out well. It's a good name to cut.\"",
  "\"You keep getting up,\" the letter-cutter says. \"That's all right. I don't mind doing them twice.\"",
];
const AFTER_CUT = [...SAYS_CUT, ...SAYS.slice(1)];
/** `talk`. True: she was who was meant. */
export function talked(z: ZoneDO, s: Session, word: string, now = Date.now()): boolean {
  if (word && !named(word)) return false;
  if (!seenBy(z, s)) return false;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  const st = state(z), all = mine(z, s) ? AFTER_CUT : SAYS, n = st.said.get(s.pubkey) ?? 0;
  st.said.set(s.pubkey, n + 1);
  st.looks.set(s.pubkey, now + LOOKS_AGAIN_MS);
  unthank.saysTo(z, s, all[n % all.length]!, (o) => seenBy(z, o));
  show(z, s, "talk", TALK_MS, now);
  return true;
}
export function touched(z: ZoneDO, s: Session, arg: string): boolean {
  if (!means(z, s, arg)) return false;
  z.send(s, "Your hand goes in up to the wrist, and it is like a hand put into a well. The letter-cutter waits, quite patiently, for you to take it back.", "sfx-herjar");
  return true;
}
/** A blow. True: it was meant for her, and has gone through. */
export function struck(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  if (!means(z, s, arg)) return false;
  z.send(s, "It goes through her, and you very nearly go after it. The letter-cutter looks at where it went, and at you, and is not put out in the least.", "sfx-herjar");
  tell(z, s.roomId, `${s.name} strikes at the letter-cutter, and it goes through her.`, `${s.name} strikes at nothing.`, "feed sfx-herjar", s.pubkey);
  show(z, s, "look-at-you", LOOK_MS, now);
  return true;
}
/** What an ear against the way in makes of her (`listen`). */
export const heardAt = (z: ZoneDO, r: string, now = Date.now()): string | null => room(z) === r && doing(z, now).taps ? "something tapping, light and even, metal on stone" : null;
/** One she is in sight of has somebody to talk to. */
export function chips(z: ZoneDO, s: Session, out: string[] = []): string[] {
  if (seenBy(z, s)) out.push("talk letter-cutter");
  return out;
}

// ---- the animals ----------------------------------------------------------------------------------------
/** Next to where she is: a dog on its way through here has stopped. */
export const near = (z: ZoneDO, r: string): boolean => { const at = room(z); return !!at && at !== r && !!z.world!.exits.get(r)?.some((e) => e.to_room === at); };
/** A cat that has gone to sit where she is, for this one of her slots. */
export function watchedBy(z: ZoneDO, cat: string, now: number, want = goes(z, now)): string | undefined {
  const at = room(z);
  return at && want === at && roll(cat, "watches her", Math.floor(now / SLOT)) < 0.25 ? at : undefined;
}
export const _test = { doused, book, state, doing, AT, NOISES, SAYS, SAYS_CUT, GRAVES, WINDY };
