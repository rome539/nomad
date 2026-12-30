// THE OLD DROVER'S TUNES (2026-12-22; new-countries-plan.md, "the drover's tunes"). At dusk
// he is by the alehouse fire, and he plays: one tune an evening, one of four. Then he holds
// the harmonica out. Play it back to him by its holes and he says how far you had it right.
// Three of the four, over as many evenings as it takes, and he gives you one of your own.
//
// It is judged by ear: a hole that sounds the same note as his is the right one.
//
// Kept in the saved events under "drover": tonight's tune, and who has which so far.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { DAY_CYCLE_MS, DROVER_HARMONICA_ID, DROVER_TUNES, DROVER_TUNES_NEEDED, HARMONICA_TUNES } from "./zone-data";
import { halfFrac, isDusk, isNight } from "./zone-util";
import { pick } from "./rng";
import * as unthank from "./unthank";
import { plays } from "./town-life";

const DROVER = "the-old-drover", HEARTH = "the-alehouse";
const SETTLE_MS = 8_000;         // you have been in the room this long before he starts
const AGAIN_MS = 60_000;         // he does not start over sooner than this for somebody new
const LATE_MS = 3 * 60_000;      // with less of the dusk left than this he does not start, unless he is asked
const UP_MS = 10 * 60_000;       // ...and he sits up this far into the night with somebody who has not played it back
const NOTE_MS = 320;             // about what the page gives each note (ACTION_SOUNDS.harmonica)
const LONGEST = 16;              // more holes than this is not a tune of his
const KEEP = 500;                // how many learners he remembers; the longest away go first

interface Book { eve: number; tune: number; got: Record<string, [mask: number, at: number]> }
interface Evening { eve: number; heard: Set<string>; playedAt: number; abed?: boolean }
const evenings = new WeakMap<ZoneDO, Evening>();

const eveOf = (now: number): number => Math.floor(now / DAY_CYCLE_MS);
function evening(z: ZoneDO, now: number): Evening {
  let e = evenings.get(z);
  if (!e || e.eve !== eveOf(now)) evenings.set(z, e = { eve: eveOf(now), heard: new Set(), playedAt: 0 });
  return e;
}
function book(z: ZoneDO): Book {
  try {
    const b = JSON.parse(z.events.get("drover")?.data ?? "null");
    if (b?.got) return b;
  } catch { /* a fresh one */ }
  return { eve: -1, tune: 0, got: {} };
}
function put(z: ZoneDO, b: Book): void {
  const all = Object.entries(b.got);
  if (all.length > KEEP) b.got = Object.fromEntries(all.sort((x, y) => y[1][1] - x[1][1]).slice(0, KEEP));
  z.events.set("drover", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(b) });
  z.markSimDirty();
}
const count = (mask: number): number => DROVER_TUNES.filter((_, i) => mask & (1 << i)).length;
const owns = (s: Session): boolean => s.items.some((c) => c.itemId === DROVER_HARMONICA_ID);
const HALF_MS = DAY_CYCLE_MS / 2;
/** It is going, or it has gone, and somebody he has played to is still by the fire and has not played it back.
 *  Asked by unthank.placeOf, so it never asks where he is. */
export function staysUp(z: ZoneDO, now: number): boolean {
  if (isNight(now) ? halfFrac(now) * HALF_MS >= UP_MS : !isDusk(now)) return false;
  const e = evenings.get(z);
  if (!e || e.eve !== eveOf(now) || e.abed || !e.heard.size) return false;
  const b = book(z);
  return [...e.heard].some((pk) => {
    const s = z.sessions.get(pk);
    return !!s && s.roomId === HEARTH && s.hp > 0 && !z.outOfWorld(s) && !owns(s) && !unthank.shunned(z, pk, now) && !((b.got[pk]?.[0] ?? 0) & (1 << b.tune));
  });
}
/** He is by the fire with it out, and this one is in the room. */
function beside(z: ZoneDO, s: Session, now: number): boolean {
  return s.roomId === HEARTH && (isDusk(now) || isNight(now)) && unthank.stands(z) && unthank.whereIs(z, DROVER, now) === HEARTH;
}

/** Tonight's tune: the one most of those in the room have still to get. */
function tonight(z: ZoneDO, now: number, here: Session[]): number {
  const b = book(z);
  if (b.eve === eveOf(now)) return b.tune;
  const learners = here.filter((s) => !owns(s));
  const lack = DROVER_TUNES.map((_, i) => learners.filter((s) => !((b.got[s.pubkey]?.[0] ?? 0) & (1 << i))).length);
  const most = Math.max(...lack);
  b.eve = eveOf(now);
  b.tune = pick(lack.flatMap((n, i) => n === most ? [i] : []));
  put(z, b);
  return b.tune;
}
function perform(z: ZoneDO, now: number, here: Session[], again = false): void {
  const n = tonight(z, now, here), tune = DROVER_TUNES[n], e = evening(z, now);
  const cls = `harp-${HARMONICA_TUNES.length + n}`; // the page has his four after the keeper's six
  e.playedAt = now;
  z.roomFeed(HEARTH, again
    ? `The old drover takes the harmonica back, wipes it on his sleeve, and plays it through again: ${tune.what}.`
    : `The old drover knocks the harmonica on his knee, shuts his eyes, and plays: ${tune.what}. "${tune.name}," he says at the end of it.`, undefined, false, `sfx-harmonica ${cls}`);
  z.roomSound(HEARTH, "A harmonica plays {dir}, slow and sure, by somebody who has played it a great many times.", undefined, `feed ${cls}`, false, { act: "harmonica" });
  for (const s of here) {
    if (e.heard.has(s.pubkey)) continue;
    e.heard.add(s.pubkey);
    if (owns(s) || (book(z).got[s.pubkey]?.[0] ?? 0) & (1 << n)) continue;
    const first = tune.tab.split(" ")[0], draw = first.startsWith("-");
    z.send(s, `He holds it out to you. The holes have numbers cut over them, one to ten, and he puts his thumbnail under the ${first.replace("-", "")}. "It starts there, ${draw ? "and you draw" : "and you blow"}," he says. "Now you." ('play ${first} …', hole by hole; a minus is a draw. 'play again' has him play it.)`);
  }
  unthank.show(z, DROVER, "play", tune.tab.split(" ").length * NOTE_MS + 600, now); // ...and the buttons for it
}

export function tick(z: ZoneDO, now: number): void {
  if (isNight(now) && !staysUp(z, now) && unthank.whereIs(z, DROVER, now) !== HEARTH) evening(z, now).abed = true; // once he has gone up, nobody fetches him down
  if (!isDusk(now) || (1 - halfFrac(now)) * HALF_MS < LATE_MS) return;
  if (!plays(now)) return; // not every evening, unless he is asked
  const here = [...z.sessions.values()].filter((s) => beside(z, s, now) && s.hp > 0 && !s.target && z.reachable(s) && !z.outOfWorld(s)
    && now - (s.movedAt ?? 0) >= SETTLE_MS && !unthank.shunned(z, s.pubkey, now));
  const e = evening(z, now);
  if (here.some((s) => !e.heard.has(s.pubkey)) && now - e.playedAt >= AGAIN_MS) perform(z, now, here);
}

// ---- playing it back ------------------------------------------------------------------
// A C harp's ten holes, in semitones over its lowest note.
const BLOW = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36], DRAW = [2, 7, 11, 14, 17, 21, 23, 26, 29, 33];
const pitch = (hole: number): number => (hole < 0 ? DRAW : BLOW)[Math.abs(hole) - 1];
/** The holes somebody typed, or null if any of it is not one. */
export function holes(arg: string): number[] | null {
  const out = arg.replace(/[\u2212\u2013\u2014]/g, "-").split(/[\s,]+/).filter(Boolean).map((w) => /^-?\d{1,2}$/.test(w) ? Number(w) : 0);
  return out.length && out.every((n) => Math.abs(n) >= 1 && Math.abs(n) <= 10) ? out : null;
}
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
/** What he says to it, or null when it was right. */
export function judge(played: number[], tab: string): string | null {
  const his = tab.split(" ").map(Number);
  const off = his.findIndex((h, i) => i >= played.length || pitch(played[i]) !== pitch(h));
  if (off < 0) return played.length > his.length ? "\"It was done,\" says the old drover, \"and you went on.\"" : null;
  if (off >= played.length) return "You stop, and the old drover waits. \"Go on,\" he says. \"That's right as far as it goes, and it goes further.\"";
  return `The old drover puts up a finger at the ${NTH[off]} note. "${pitch(his[off]) > pitch(played[off]) ? "Higher" : "Lower"} than that," he says.`;
}

/** `play 4 5 -5`, beside him from dusk till he goes up. True: it was his to answer. */
export async function play(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (!beside(z, s, now) || owns(s)) return false; // whoever has one plays it
  const word = arg.trim(), bare = !word, again = word === "again";
  if (bare && s.items.some((c) => c.itemId === "harmonica")) return false; // your own, of another make
  if (!bare && !again && !/\d/.test(word)) return false;
  if (z.inCombat(s)) { z.send(s, "You have not the breath for it."); return true; }
  if (unthank.shunned(z, s.pubkey, now)) { z.send(s, "The old drover puts the harmonica away in his breast pocket, and buttons it."); return true; }
  const here = [...z.sessions.values()].filter((o) => o.roomId === HEARTH && !z.outOfWorld(o) && !unthank.shunned(z, o.pubkey, now));
  const e = evening(z, now), n = tonight(z, now, here), tune = DROVER_TUNES[n];
  if (bare || again || !e.heard.has(s.pubkey)) { // to be played back, it has to have been heard
    perform(z, now, here, e.heard.has(s.pubkey));
    return true;
  }
  const mine = holes(word);
  if (!mine || mine.length > LONGEST) { z.send(s, mine ? "The old drover has his hand out for it long before you are done." : "There are ten holes, and a number over each. You blow on one, or draw."); return true; }
  const reed = `reed-${mine.join("_").replace(/-/g, "d")}`;
  z.send(s, `You take the old drover's harmonica and play.\n  ♪ ${mine.join(" ")} ♪`, `sfx-harmonica ${reed}`);
  z.roomFeed(HEARTH, `${s.name} takes the old drover's harmonica and plays.`, s.pubkey, false, `sfx-harmonica ${reed}`);
  z.roomSound(HEARTH, "A harmonica plays {dir}, by somebody feeling for the notes.", undefined, `feed ${reed}`, false, { act: "harmonica" });
  const b = book(z), mask = b.got[s.pubkey]?.[0] ?? 0, wrong = judge(mine, tune.tab);
  if (wrong) { unthank.saysTo(z, s, wrong); unthank.speak(z, DROVER, s, now); return true; }
  const now3 = mask | (1 << n);
  if (count(now3) < DROVER_TUNES_NEEDED) {
    b.got[s.pubkey] = [now3, now];
    put(z, b);
    z.send(s, mask === now3
      ? `"You had that one already," says the old drover. "I've others. Not tonight."`
      : `The old drover has his eyes shut, and he keeps them shut a moment after you have done. "That's ${tune.name}," he says. "That's how it goes." He puts the harmonica back in his breast pocket and pats it. "Come another evening. I've others."`);
    unthank.speak(z, DROVER, s, now);
    return true;
  }
  // The last of them. Taken off his book before the wait, so it is given once.
  delete b.got[s.pubkey];
  put(z, b);
  const back = (): void => { const k = book(z); k.got[s.pubkey] = [mask, now]; put(z, k); };
  let got;
  try { got = await z.grantItem(s, DROVER_HARMONICA_ID, { condition: 100 }); } catch (err) { back(); throw err; }
  if (!got) {
    back();
    z.send(s, "The old drover nods, and feels in his coat for something, and then looks at the size of your pack. \"Put something down,\" he says, \"and play me that again.\"");
    return true;
  }
  z.send(s, `The old drover does not say anything. He feels in the bottom of his coat and brings out another harmonica, in a twist of waxed cloth. "I bought a boxful off a pedlar once," he says. "I was going to have sons." He puts it in your hand and shuts your fingers on it.`, "gain");
  z.roomFeed(HEARTH, `The old drover brings a harmonica out of the bottom of his coat and puts it in ${s.name}'s hand.`, s.pubkey, false);
  z.sendStatus(s);
  unthank.speak(z, DROVER, s, now);
  return true;
}
/** What to press, beside him. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  if (!beside(z, s, now) || owns(s) || unthank.shunned(z, s.pubkey, now) || !evening(z, now).heard.has(s.pubkey)) return [];
  const b = book(z);
  return b.eve === eveOf(now) && (b.got[s.pubkey]?.[0] ?? 0) & (1 << b.tune) ? [] : ["play …", "play again"];
}
