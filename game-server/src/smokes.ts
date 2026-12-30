// CIGARETTES, IN UNTHANK (2026-12-28). Hold one out to somebody and they take it their own way:
// four of them light it there and then, some put it by, and some will not have it. Whoever has
// one going with you passes on the last thing they heard. Light one of your own with a smoker
// about, and he may come over and ask, the once. He nips his out half way and puts the rest
// behind his ear, and later on, if he is stood with a friend who smokes, they have it between them.
//
// One out of the tin is not the tin, here as when you light one yourself (verbs.cmdSmoke): the
// tin is what a keeper takes. Nothing is given back for it but talk.
//
// Who has had how many off whom is kept in the saved events under "townsmokes", and written
// when one is given. The rest is of the moment. The hookmen take one too (tollmen.ease).
import type { ZoneDO } from "./zone";
import type { Command } from "./parser";
import type { Session } from "./zone-types";
import type { Spot } from "./town-life";
import { friends } from "./town-life";
import { CIGARETTES, DAY_CYCLE_MS } from "./zone-data";
import { UNTHANK_ROOMS, TOLL_POST } from "./north-life";
import { cap } from "./zone-util";
import { chance } from "./rng";
import { loadContainer } from "./containers";
import * as unthank from "./unthank";
import * as tollmen from "./tollmen";
import * as events from "./events";
import * as drover from "./drover";
import * as acts from "./town-acts";
import { fits } from "./town-talk";

export const SMOKE_MS = 4 * 60_000;
const SHARE_MS = 2 * 60_000, SHARE_ODDS = 0.02, LATER_MS = 8 * 60_000; // a beat, once they are stood together, and not on top of the last
const TELLS_MS = 6_000;                                   // lit, and drawn on, before he says anything
const COMES_MS = 3 * 60_000, HANGS_MS = 45_000, COMES_ROOMS = 4, COMES_ODDS = 0.6;
const FEW = 3, REMEMBERS_MS = 14 * 24 * 3_600_000, KEEPS = 120;
const HEARTH = "the-alehouse";

export const SMOKERS = ["the-old-drover", "the-carter", "the-skinner", "the-smith"];
/** What each does with it. `lights` are the smokers; `keeps` puts it by; `no` gives it back. */
export const TAKES: Record<string, { how: "lights" | "keeps" | "no"; line: string; name?: string }> = {
  "the-old-drover": { how: "lights", line: "The old drover takes it, rolls it by his ear, and listens to it. Then he lights it, and shuts his eyes. \"Dry,\" he says. \"Where did you find it dry?\"", name: "\"{N},\" says the old drover, and pats the pocket he keeps nothing in. \"No, no. I'm only pleased to see you.\"" },
  "the-carter": { how: "lights", line: "\"You never have!\" says the carter. He has it lit before you have let go of it. \"I'd stopped looking for these. I'd stopped looking under seats.\"", name: "\"{N}! There's my tobacconist,\" says the carter, much louder than you would like." },
  "the-skinner": { how: "lights", line: "The skinner looks at his hands, and at the cigarette, and takes it with the ends of two fingers. He lights it. \"Now I can't smell a thing,\" he says. He sounds very happy about it.", name: "\"{N},\" says the skinner. He moves up. There was plenty of room before, but he moves up." },
  "the-smith": { how: "lights", line: "In the smith's hand it is about the size of a nail. He lights it as if it might break. \"Thank you,\" he says, and then, a good while after, \"That's kind.\"", name: "\"{N},\" says the smith. He has thought of something to say to you since the last time, and you can see him decide against it." },
  "the-bonesetter": { how: "keeps", line: "\"Those,\" says the bonesetter, \"are half of what I listen to through people's backs.\" He goes on about it for some time. Then he takes it, and puts it in his top pocket. \"You wouldn't have another?\" he says.", name: "\"{N},\" says the bonesetter. \"How is the chest?\" He pats his own top pocket while he says it." },
  "the-tanner": { how: "keeps", line: "The tanner tucks it behind her ear, where it goes slowly brown. \"Not over the pits,\" she says. \"After.\"", name: "\"{N},\" says the tanner. \"I had that one of yours on the step, after. I had it slowly.\"" },
  "the-goatherd": { how: "keeps", line: "The goatherd puts it away inside his coat, a long way in. \"For the winter,\" he says.", name: "The goatherd has seen you a long way off. \"{N},\" he says. \"I've still got it.\"" },
  "the-ploughwoman": { how: "keeps", line: "\"I'll have that when the field's done,\" says the ploughwoman, and puts it behind her ear. She thinks about the field. \"I'll have that in the spring,\" she says.", name: "\"{N}!\" says the ploughwoman. \"I've three of them put by. I'm going to have them all at once.\"" },
  "the-boat-keeper": { how: "keeps", line: "The boat-keeper drops it in a tin with a cork seal, on top of some hooks. \"It'll keep,\" she says. \"Things do, in there.\"", name: "\"{N},\" says the boat-keeper. \"Your tin's getting full.\" She seems to think that it is yours." },
  "the-young-farmer": { how: "no", line: "The young farmer steps back from it, and then is ashamed of himself. \"It's only the end of it,\" he says. \"The lit end. You go on.\"" },
  "the-reeve": { how: "no", line: "\"I gave it up,\" says the reeve. She looks at it for a while longer than that takes to say. \"Put it away, please.\"" },
  "the-alewife": { how: "no", line: "\"Not over my pot,\" says the alewife. \"There's enough goes in it.\"" },
  "the-wright": { how: "no", line: "The wright looks at it, and at the shavings all down her front, and at you. \"No,\" she says. \"Think.\"" },
  "the-baker": { how: "no", line: "\"I'm up to here in smoke,\" says the baker, and shows you where, with a white hand. \"You have it. You enjoy it for me.\"" },
  "the-lamplighter": { how: "no", line: "\"I put flames where they are wanted,\" says the lamplighter, \"and that isn't one of the places.\" But he does look to see how it is made." },
  "the-old-farmer": { how: "no", line: "\"Twist, I'd have had,\" says the old farmer. \"I don't know what that is. It's got paper on it.\"" },
  "the-weaver": { how: "no", line: "\"It gets in the cloth,\" says the weaver. She has already moved her sleeve." },
  "the-widow": { how: "no", line: "\"He had one of those,\" says the widow. \"Every night, at the gate.\" She shakes her head, and closes your hand over it." },
  "the-islander": { how: "no", line: "The islander takes it, and smells it, and says, \"Oh,\" and gives it back quite quickly. \"I should want another one,\" he says. \"And there isn't, out here. There isn't another one.\"" },
  "the-goat-wife": { how: "no", line: "\"The goats would have it off me,\" says the goat-wife. \"They'd have it lit.\"" },
};
const ASKS: Record<string, string> = {
  "the-old-drover": "\"I'd forgotten what that smelled like,\" the old drover says. He waits. \"I'd not say no,\" he says.",
  "the-carter": "\"I'm not asking,\" says the carter. \"I'm only standing here. You couldn't spare one?\"",
  "the-skinner": "The skinner breathes in. \"That's the best thing I've smelled this year,\" he says. \"Is there another?\"",
  "the-smith": "The smith looks at your cigarette, and at his boots. \"If you'd one over,\" he says.",
};
/** ...and one more on the same day. */
const ANOTHER: Record<string, string> = {
  "the-old-drover": "The old drover takes it without looking to see what it is. \"And another,\" he says, and lights it, and moves his hat back.",
  "the-carter": "\"Another?\" says the carter, and has it lit. \"You want to watch who sees you being this kind.\"",
  "the-skinner": "The skinner holds out the same two fingers. He lights it, and breathes in, and smells nothing at all, and nods.",
  "the-smith": "The smith takes it as carefully as he would the first of them, and lights it. He nods at you for some time.",
};
const TOO = "{P} takes the half of one from behind his ear, and lights it off yours.";
const HALF = "{P} nips the end off his cigarette, looks at what is left, and puts it behind his ear.";
const BETWEEN = "{P} finds the half of one behind his ear and lights it, and he and {Q} pass it between them.";
const WET = "{P} looks up at the rain, and puts it behind his ear to have in the dry.";
const HAS = "{P} shows you the one behind his ear. \"I've not had that yet,\" he says.";

// ---- who has had how many off whom -------------------------------------------------------------------
type Given = Record<string, { at: number; n: Record<string, number> }>;
const books = new WeakMap<ZoneDO, { raw: string; g: Given }>();
const short = (pk: string): string => pk.slice(0, 12), ran = (z: ZoneDO): number => z.country?.ran ?? 0;
function book(z: ZoneDO): Given {
  const raw = z.events?.get("townsmokes")?.data ?? "";
  let b = books.get(z);
  if (!b || b.raw !== raw) {
    let g: Given = {};
    try { g = (raw && JSON.parse(raw)) || {}; } catch { /* a fresh one */ }
    books.set(z, b = { raw, g });
  }
  return b.g;
}
function gave(z: ZoneDO, pk: string, id: string): void {
  const at = ran(z), key = short(pk), was = book(z)[key];
  const rest = Object.entries(book(z)).filter(([k, x]) => k !== key && at - x.at < REMEMBERS_MS).sort((a, b) => a[1].at - b[1].at).slice(1 - KEEPS);
  const n = { ...was?.n, [id]: Math.min(9, (was?.n[id] ?? 0) + 1) };
  z.events.set("townsmokes", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(Object.fromEntries([...rest, [key, { at, n }]])) });
  z.markSimDirty?.();
}
/** A word for somebody who has given this one a few. */
export function greets(z: ZoneDO, s: Session, id: string): string | undefined {
  const b = book(z)[short(s.pubkey)];
  return b && (b.n[id] ?? 0) >= FEW && ran(z) - b.at < REMEMBERS_MS ? fits(TAKES[id]?.name ?? "", unthank.stood(z, s.roomId, Date.now()))?.replace("{N}", () => s.name) || undefined : undefined;
}

// ---- of the moment ---------------------------------------------------------------------------------------
interface Lit { room: string; until: number; pk?: string; tellAt?: number; with?: string }
interface Call { pk: string; until: number; asked?: boolean }
interface State { lit: Map<string, Lit>; calls: Map<string, Call>; ear: Map<string, number>; offered: Map<string, number>; asked: Map<string, number> }
const states = new WeakMap<ZoneDO, State>();
function state(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) states.set(z, s = { lit: new Map(), calls: new Map(), ear: new Map(), offered: new Map(), asked: new Map() });
  return s;
}
const dayOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
const open = (room: string): boolean => UNTHANK_ROOMS.has(room) && (room === HEARTH || !unthank.indoors(room));
/** Whether one of them has a cigarette going (the picture and the words both ask). */
export const smoking = (z: ZoneDO, id: string, now: number): boolean => now < (states.get(z)?.lit.get(id)?.until ?? 0);
/** Where that has put him, ahead of anywhere he would have gone. */
export function spot(z: ZoneDO, id: string, now: number): Spot | undefined {
  const st = states.get(z), l = st?.lit.get(id);
  if (l && now < l.until) return { room: l.room, words: l.with ? `having half a cigarette with ${unthank.nameOf(l.with)}` : "smoking a cigarette, and in no hurry" };
  const c = st?.calls.get(id), at = c && z.sessions.get(c.pk)?.roomId;
  return at && now < c.until && open(at) && !(at !== HEARTH && teaching(z, id, now)) ? { room: at, words: "come over to see who is smoking" } : undefined;
}
/** The drover has somebody at the alehouse fire learning his tune: he does not walk out on them for a smoke. */
const teaching = (z: ZoneDO, id: string, now: number): boolean => id === "the-old-drover" && drover.staysUp(z, now);
function lights(z: ZoneDO, id: string, room: string, now: number, more: Partial<Lit> = {}, ms = SMOKE_MS): void {
  const st = state(z);
  st.calls.delete(id);
  st.ear.delete(id);
  st.lit.set(id, { room, until: now + ms, ...more });
  z.refreshRoomCtx(room);
}
/** Everybody has gone in (unthank.strike): nobody is stood about smoking. */
export function putOut(z: ZoneDO): void { const st = state(z); st.lit.clear(); st.calls.clear(); }

/** Once every beat of the town, before any of them takes a step. */
export function tick(z: ZoneDO, now: number): void {
  const st = state(z);
  for (const [id, l] of st.lit) {
    if (l.tellAt && now >= l.tellAt) {
      l.tellAt = undefined;
      const s = l.pk ? z.sessions.get(l.pk) : undefined;
      if (s?.roomId === l.room && s.hp > 0 && !z.inCombat(s) && !z.outOfWorld(s)) unthank.passesOn(z, s, id, now);
    }
    if (now < l.until) continue;
    st.lit.delete(id);
    if (!l.with) { // the two of them have finished theirs
      st.ear.set(id, now);
      if (acts.quiet(z, l.room, now)) { acts.tell(z, l.room, HALF.replace("{P}", cap(unthank.nameOf(id))), "sigh"); acts.broken(z, l.room, now); }
    }
    z.refreshRoomCtx(l.room);
  }
  for (const [id, c] of st.calls) {
    const s = z.sessions.get(c.pk);
    if (now >= c.until || !s || s.hp <= 0 || z.inCombat(s) || z.outOfWorld(s) || !open(s.roomId)) { st.calls.delete(id); continue; }
    if (!c.asked && unthank.whereIs(z, id, now) === s.roomId) { c.asked = true; c.until = now + HANGS_MS; asks(z, s, id, now); }
  }
  // the half of one, between two who like each other
  for (const [id, at] of [...st.ear]) {
    if (now - at < LATER_MS || !st.ear.has(id)) continue;
    const room = unthank.whereIs(z, id, now), q = room && open(room) && !events.raining(z, room) ? SMOKERS.find((o) => o !== id && friends(id, o) && unthank.whereIs(z, o, now) === room) : undefined;
    if (!room || !q || [id, q].some((x) => st.lit.has(x) || st.calls.has(x) || unthank.busy(z, x, now) || !unthank.settled(z, x, now)) || unthank.notSpeaking(z, id, q, now) || !chance(SHARE_ODDS)) continue;
    acts.tell(z, room, BETWEEN.replace("{P}", cap(unthank.nameOf(id))).replace("{Q}", unthank.nameOf(q)), "mutter", "feed");
    acts.broken(z, room, now);
    lights(z, id, room, now, { with: q }, SHARE_MS);
    const kept = st.ear.get(q);
    lights(z, q, room, now, { with: id }, SHARE_MS);
    if (kept !== undefined) st.ear.set(q, kept); // his own he still has
  }
  const day = dayOf(now);
  for (const m of [st.offered, st.asked]) for (const [k, d] of m) if (d !== day) m.delete(k);
}
function asks(z: ZoneDO, s: Session, id: string, now: number): void {
  if (z.litFor(s)) unthank.saysTo(z, s, ASKS[id]!);
  else z.send(s, "Somebody close by breathes in, and says nothing, and stays where they are.", "lore sfx-mutter");
  unthank.speak(z, id, s, now);
  acts.broken(z, s.roomId, now);
}
/** A nomad has lit one of their own (verbs.cmdSmoke). */
export function smelled(z: ZoneDO, s: Session, now = Date.now()): void {
  if (!open(s.roomId) || !unthank.stands(z) || unthank.shunned(z, s.pubkey, now) || z.inCombat(s)) return;
  const st = state(z), free = SMOKERS.filter((id) => !(s.roomId !== HEARTH && teaching(z, id, now)) && !st.lit.has(id) && !st.calls.has(id) && !unthank.busy(z, id, now) && unthank.whereIs(z, id, now) !== null);
  const here = free.filter((id) => unthank.whereIs(z, id, now) === s.roomId), has = here.find((id) => st.ear.has(id));
  if (has && !events.raining(z, s.roomId)) {
    if (z.litFor(s)) z.send(s, TOO.replace("{P}", cap(unthank.nameOf(has))));
    return lights(z, has, s.roomId, now, { pk: s.pubkey, tellAt: now + TELLS_MS });
  }
  if (st.asked.has(s.pubkey)) return; // once, and then you are left alone
  const id = here[0] ?? free.find((x) => z.roomDist(unthank.whereIs(z, x, now)!, s.roomId) <= COMES_ROOMS);
  if (!id || (!here.length && !chance(COMES_ODDS))) return;
  st.asked.set(s.pubkey, dayOf(now));
  st.calls.set(id, { pk: s.pubkey, until: now + COMES_MS });
}

// ---- `give cigarette to the drover` -------------------------------------------------------------------------
const WHAT = "(?:(?:a|an|one|the|my|some) )?(?:(?:(?:dry|hand[- ]rolled) )?(?:cigarettes?|cigs?|smokes?)|tin(?: of (?:dry )?cigarettes)?|(?:crushed )?pack(?: of cigarettes)?|twist(?: of (?:hand[- ]rolled )?cigarettes)?)";
const TO = new RegExp("^(" + WHAT + ")(?: to (?:the )?(.+))?$"), FOR = new RegExp("^(?:the )?(.+?) (" + WHAT + ")$");
export const hasOne = async (z: ZoneDO, s: Session): Promise<boolean> => s.items.some((c) => CIGARETTES.has(c.itemId)) || (await loadContainer(z, s.pubkey, "lockbox")).some((c) => CIGARETTES.has(c.itemId));
/** True: it was a cigarette, and there was somebody here to hold it out to. */
export async function does(z: ZoneDO, s: Session, cmd: Command, now = Date.now()): Promise<boolean> {
  if (cmd.verb !== "offer" || z.outOfWorld(s)) return false;
  const arg = cmd.arg.trim().toLowerCase(), m = TO.exec(arg), f = m ? null : FOR.exec(arg);
  if (!m && !f) return false;
  const word = (m?.[2] ?? f?.[1] ?? "").trim(), said = m?.[1] ?? f![2]!;
  const folk = unthank.idsAt(z, s.roomId, now), men = z.creaturesInRoom(s.roomId).filter((c) => tollmen.isTollman(c.templateId) && c.hp > 0);
  if (!folk.length && !men.length) return false;
  if (!word && tollmen.owes(z, s) && !/cig|smoke/.test(said)) return false; // the whole tin, and it may be what he asked for
  if (z.inCombat(s) || men.some((c) => c.target === s.pubkey)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (!z.litFor(s)) { z.send(s, "You cannot see who you would be giving it to."); return true; }
  const to = men.length && (!folk.length || /\b(hook|man|men|holder)/.test(word)) ? undefined : unthank.meant(z, s, word, now);
  if (!to && !men.length) { z.send(s, "There is nobody like that here."); return true; }
  if (to && !word) { // to nobody by name: whoever has not been asked today, and would like it
    const st = state(z), rank = (id: string): number => (st.offered.has(s.pubkey + "|" + id) ? 10 : 0) + ["lights", "keeps", "no"].indexOf(TAKES[id]?.how ?? "no");
    return hands(z, s, folk.sort((a, b) => rank(a) - rank(b))[0]!, now);
  }
  if (to) return hands(z, s, to, now);
  if (!await hasOne(z, s)) { z.send(s, "You have no cigarettes on you."); return true; }
  tollmen.ease(z, s, men, now);
  return true;
}
async function hands(z: ZoneDO, s: Session, id: string, now: number): Promise<boolean> {
  const st = state(z), t = TAKES[id], name = cap(unthank.nameOf(id)), key = s.pubkey + "|" + id;
  if (unthank.shunned(z, s.pubkey, now)) { z.send(s, `${name} looks at it, and at who is holding it, and turns away.`); unthank.turnAway(z, id, s, now); return true; }
  if (!await hasOne(z, s)) { z.send(s, "You have no cigarettes on you."); return true; }
  if (unthank.whereIs(z, id, now) !== s.roomId || !t) { z.send(s, "They have gone."); return true; }
  if (unthank.busy(z, id, now, "play")) { z.send(s, `${name} has his mouth full of harmonica. He nods at it, to say presently.`); return true; }
  const first = !st.offered.has(key), smoker = t.how === "lights";
  st.offered.set(key, dayOf(now));
  st.calls.delete(id);
  let words = "";
  const later = smoker && (st.lit.has(id) || events.raining(z, s.roomId)), half = st.ear.get(id);
  if (later) {
    if (half !== undefined) { z.send(s, HAS.replace("{P}", name)); return true; }
    st.ear.set(id, now);
    z.send(s, st.lit.has(id) ? `${name} has one going already. He puts yours behind his ear.` : WET.replace("{P}", name));
  } else if (!first && !smoker) {
    z.send(s, t.how === "keeps" ? `${name} puts it with the other one.` : `${name} shakes a head at it, as before.`);
  } else words = first ? fits(t.line, unthank.stood(z, s.roomId, now))! : ANOTHER[id]!;
  unthank.speak(z, id, s, now);
  acts.broken(z, s.roomId, now);
  if (t.how === "no") { if (words) unthank.saysTo(z, s, words); return true; }
  if (first) gave(z, s.pubkey, id);
  z.roomFeed(s.roomId, (o) => z.litFor(o) ? `${s.name} gives ${unthank.nameOf(id)} a cigarette.` : "Somebody says a word of thanks, close by.", s.pubkey, false);
  if (words) unthank.saysTo(z, s, words); // after the others have seen it change hands
  if (smoker && !later) {
    lights(z, id, s.roomId, now, { pk: s.pubkey, tellAt: now + TELLS_MS });
    if (half !== undefined) st.ear.set(id, half); // the half of the last one is still there
  } else z.refreshRoomCtx(s.roomId);
  return true;
}
/** What to press, with some on you and somebody here you have not held one out to today. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  if (z.outOfWorld(s) || z.inCombat(s) || !s.items.some((c) => CIGARETTES.has(c.itemId)) || !z.litFor(s)) return [];
  const st = state(z), folk = unthank.stands(z) && !unthank.shunned(z, s.pubkey, now) ? unthank.idsAt(z, s.roomId, now) : [];
  if (folk.some((id) => TAKES[id] && !st.offered.has(s.pubkey + "|" + id))) return ["give cigarette"];
  return s.roomId === TOLL_POST && tollmen.canEase(z, s, now) ? ["give cigarette"] : [];
}
