// WHAT THE TOWN'S DOGS AND CATS REMEMBER OF YOU (2026-12-28). Feed a cat raw fish and it knows
// you again: when you are next about the town it comes and finds you. And a dog that has seen
// enough of you, or seen you feed the town, will now and then get up and walk with you as far
// as the edge of it, and no farther.
//
// Who fed which cat is kept in the saved events under "towncats", and written only when a cat
// is fed. The rest is of the moment.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { CATS, RAW_FISH, type Cat } from "./new-folk";
import { cap, nameMatches } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import { DAY_CYCLE_MS } from "./zone-data";
import { UNTHANK_ROOMS } from "./north-life";
import * as unthank from "./unthank";
import * as gab from "./town-talk";
import * as town from "./town";
import * as settle from "./settle";
import * as catHunt from "./cat-hunt";
import * as events from "./events";
import * as cutter from "./letter-cutter";

const REMEMBERS_MS = 7 * 24 * 3_600_000, KEEPS = 120;
const STOOD_MS = 8_000;                                    // you have stopped, before either takes it up
const COMES_ROOMS = 7, COMING_MS = 4 * 60_000, SITS_MS = 90_000, CAT_AGAIN_MS = 40 * 60_000;
const WALK_MS = 8 * 60_000, WALK_ODDS = 0.4, WALK_AGAIN_MS = 25 * 60_000, LEFT_MS = 40_000;

// ---- who fed which -----------------------------------------------------------------------------------
type Fed = Record<string, [cats: number, at: number]>; // first of the key -> a bit to each cat, and when, by the world's clock
const books = new WeakMap<ZoneDO, { raw: string; fed: Fed }>();
const short = (pk: string): string => pk.slice(0, 12), ran = (z: ZoneDO): number => z.country?.ran ?? 0;
function book(z: ZoneDO): Fed {
  const raw = z.events?.get("towncats")?.data ?? "";
  let b = books.get(z);
  if (!b || b.raw !== raw) {
    let fed: Fed = {};
    try { fed = (raw && JSON.parse(raw)) || {}; } catch { /* a fresh one */ }
    books.set(z, b = { raw, fed });
  }
  return b.fed;
}
/** Has this one fed that cat lately? */
export function knows(z: ZoneDO, c: Cat, pk: string): boolean {
  const f = book(z)[short(pk)];
  return !!f && ran(z) - f[1] < REMEMBERS_MS && !!(f[0] & (1 << CATS.indexOf(c)));
}
function fed(z: ZoneDO, c: Cat, pk: string): void {
  const at = ran(z), all = Object.entries(book(z)).filter(([, f]) => at - f[1] < REMEMBERS_MS), was = all.find(([k]) => k === short(pk))?.[1][0] ?? 0;
  const next = [...all.filter(([k]) => k !== short(pk)).sort((a, b) => a[1][1] - b[1][1]).slice(1 - KEEPS), [short(pk), [was | (1 << CATS.indexOf(c)), at]]];
  z.events.set("towncats", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(Object.fromEntries(next)) });
  z.markSimDirty?.();
}

// ---- of the moment -------------------------------------------------------------------------------------
interface Going { pk: string; until: number; there?: boolean; last?: string; balks?: boolean }
interface State { cats: Map<string, Going>; dogs: Map<string, Going>; next: Map<string, number> }
const states = new WeakMap<ZoneDO, State>();
function state(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) states.set(z, s = { cats: new Map(), dogs: new Map(), next: new Map() });
  return s;
}
const open = (room: string): boolean => UNTHANK_ROOMS.has(room) && !unthank.indoors(room);
const about = (z: ZoneDO, s: Session | undefined): s is Session => !!s && s.hp > 0 && !z.inCombat(s) && z.reachable(s) && !z.outOfWorld(s);
/** Where a cat is off to, if it is on its way to somebody. */
export function catGoes(z: ZoneDO, c: Cat): string | undefined {
  const g = state(z).cats.get(c.id);
  return g && z.sessions.get(g.pk)?.roomId;
}
/** Where a dog is off to, if it is walking with somebody. */
export const dogGoes = (z: ZoneDO, id: string): string | undefined => state(z).dogs.get(id)?.last;
export function walksWith(z: ZoneDO, id: string, room: string): Session | undefined {
  const g = state(z).dogs.get(id), s = g && z.sessions.get(g.pk);
  return s?.roomId === room && !z.outOfWorld(s) ? s : undefined; // gone in at a gatehouse or a den, they are not there to sit by
}

/** Once every beat of the town, before any of them takes a step. */
export function tick(z: ZoneDO, now: number): void {
  const st = state(z);
  for (const [k, t] of st.next) if (now >= t) st.next.delete(k);
  for (const [id, g] of st.cats) {
    const s = z.sessions.get(g.pk), c = CATS.find((x) => x.id === id)!;
    if (now >= g.until || !about(z, s) || !open(s.roomId) || events.raining(z, s.roomId) || (g.there && unthank.whereIs(z, id, now) !== s.roomId)) { drop(z, st.cats, id, now); continue; }
    if (!g.there && unthank.whereIs(z, id, now) === s.roomId) {
      g.there = true; g.until = now + SITS_MS;
      z.send(s, z.litFor(s) ? pick(FINDS).replace("{C}", cap(c.name)) : "Something small and warm walks once round your legs, and sits down.");
      z.refreshRoomCtx(s.roomId);
    }
  }
  for (const [id, g] of st.dogs) walks(z, st, id, g, now);
  for (const s of z.sessions.values()) {
    if (!open(s.roomId) || !about(z, s) || now - (s.movedAt ?? 0) < STOOD_MS || unthank.shunned(z, s.pubkey, now)) continue;
    catComes(z, st, s, now);
    dogComes(z, st, s, now);
  }
}
function drop(z: ZoneDO, from: Map<string, Going>, id: string, now: number): void {
  from.delete(id);
  const at = unthank.whereIs(z, id, now);
  if (at) z.refreshRoomCtx(at);
}
const FINDS = [
  "{C} comes straight to you, as if there were nobody else about, and sits down in front of you.",
  "{C} walks once round you, to be sure, and sits down and looks up. It has not forgotten the fish.",
];
function catComes(z: ZoneDO, st: State, s: Session, now: number): void {
  const key = s.pubkey + "|cat";
  if (now < (st.next.get(key) ?? 0) || events.raining(z, s.roomId)) return;
  const c = CATS.find((x) => knows(z, x, s.pubkey) && !st.cats.has(x.id) && !catHunt.yardOf(z, x) && unthank.whereIs(z, x.id, now) !== x.wet && z.roomDist(unthank.whereIs(z, x.id, now) ?? "", s.roomId) <= COMES_ROOMS);
  if (!c) return;
  st.next.set(key, now + CAT_AGAIN_MS);
  st.cats.set(c.id, { pk: s.pubkey, until: now + COMING_MS });
}

// ---- a walk with a dog ------------------------------------------------------------------------------------
const UP: Record<string, string> = {
  "the-grey-dog": "The grey dog gets up, a leg at a time, and comes and stands by you, and looks where you are going to go.",
  "the-black-dog": "The black dog is up, and by you, and looking from your face to the way on, and back.",
};
const PARTS: Record<string, string> = {
  "the-grey-dog": "Behind you the grey dog has stopped, where the houses do, and sat down. That is as far as it goes.",
  "the-black-dog": "Behind you the black dog has stopped, all at once, as if there were a line on the ground, and is watching to see how far you mean to go.",
};
const BALKS: Record<string, string> = {
  "the-grey-dog": "The grey dog has stopped behind you with all its hair up. It looks past you, and whines once, and will not come.",
  "the-black-dog": "The black dog has stopped behind you as if it had come to a wall. It looks from your face to something that is not your face, and will not come.",
};
function dogComes(z: ZoneDO, st: State, s: Session, now: number): void {
  const key = s.pubkey + "|dog";
  if (now < (st.next.get(key) ?? 0) || [...st.dogs.values()].some((g) => g.pk === s.pubkey)) return;
  if (!gab.familiar(z, s.pubkey) && !town.gaveLately(z, s.pubkey)) return;
  const d = unthank.idleDog(z, s.roomId, now);
  if (!d || st.dogs.has(d.id)) return;
  const goes = chance(WALK_ODDS);
  st.next.set(key, now + (goes ? DAY_CYCLE_MS : WALK_AGAIN_MS));
  if (!goes) return;
  st.dogs.set(d.id, { pk: s.pubkey, until: now + WALK_MS, last: s.roomId });
  z.send(s, z.litFor(s) ? UP[d.id]! : "Something on four feet has got up, and is standing against your leg.");
  z.refreshRoomCtx(s.roomId);
}
function walks(z: ZoneDO, st: State, id: string, g: Going, now: number): void {
  const s = z.sessions.get(g.pk);
  if (now >= g.until || !s || s.hp <= 0) return drop(z, st.dogs, id, now);
  const her = cutter.room(z); // even a dog seeing someone off will leave when she comes
  if (her && g.last === her) return drop(z, st.dogs, id, now);
  if (g.there) return; // it has stopped, and is seeing them off
  if (z.inCombat(s) || unthank.shunned(z, s.pubkey, now)) return drop(z, st.dogs, id, now);
  if (her && s.roomId === her) {
    if (!g.balks && about(z, s)) z.send(s, z.litFor(s) ? BALKS[id]! : "Behind you, the feet that were coming along have stopped, all at once.");
    g.balks = true;
    return;
  }
  g.balks = false;
  if (UNTHANK_ROOMS.has(s.roomId)) { if (open(s.roomId)) g.last = s.roomId; return; } // it waits for them outside a door
  g.there = true; g.until = now + LEFT_MS; // out of the town, and it is not coming: it goes to where they were last, and looks after them
  if (about(z, s)) z.send(s, z.litFor(s) ? PARTS[id]! : "Behind you, the feet that were coming along have stopped.");
}

// ---- `feed the tabby` ---------------------------------------------------------------------------------------
const TAKES: Record<string, string> = {
  "the-ginger-cat": "The ginger cat takes {F} out of your hand before you have quite decided, turns his back on you, and eats all of it, and then comes and looks in the hand.",
  "the-tabby": "The tabby snatches {F}, drags it as far as the wall, and eats it growling. When it is gone she comes back and sits closer than she was.",
  "the-white-cat": "The white cat smells {F} from one end to the other, and eats it slowly, purring so loudly that she has to stop to breathe.",
};
const CALLED: [string, RegExp][] = [["the-ginger-cat", /\b(the )?ginger( cat| tom)?\b/], ["the-tabby", /\b(the )?tabby( cat)?\b/], ["the-white-cat", /\b(the )?white cat\b/]];
const fishOn = (s: Session) => s.items?.filter((i) => RAW_FISH.has(i.itemId) && i.serial === null && !i.equipped) ?? [];
/** `feed <cat> <fish>`, `give <fish> to <cat>`. True: it was one of these cats that was meant. */
export async function feeds(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  if (!UNTHANK_ROOMS.has(s.roomId)) return false;
  const said = arg.trim().toLowerCase(), hit = CALLED.find(([, re]) => re.test(said)), any = !hit && /\b(the |a )?cat\b/.test(said);
  if (!hit && !any) return false;
  const c = CATS.find((x) => (any || x.id === hit![0]) && unthank.whereIs(z, x.id, now) === s.roomId);
  if (!c || !z.litFor(s)) { z.send(s, z.litFor(s) ? "There is no such cat here." : "You cannot see one to feed."); return true; }
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  const word = said.replace(hit ? hit[1] : /\b(the |a )?cat\b/, " ").replace(/\b(to|with|some|a|an|the|raw|my)\b/g, " ").replace(/\s+/g, " ").trim();
  const name = (id: string): string => z.world!.itemTemplates.get(id)?.name ?? "a fish";
  const mine = fishOn(s).filter((i) => !word || word === "fish" || nameMatches(name(i.itemId), word)), row = mine.find((i) => !town.rotten(i));
  if (!row) {
    const other = word && s.items.some((i) => nameMatches(name(i.itemId), word));
    z.send(s, mine.length || other ? `${cap(c.name)} smells what you are holding out, and looks at you, and sits down with its back to it.` : word && word !== "fish" ? "You have nothing like that to hold out." : `${cap(c.name)} looks in your empty hand, on both sides.`);
    return true;
  }
  s.items = s.items.filter((i) => i.rowId !== row.rowId);
  fed(z, c, s.pubkey);
  state(z).next.set(s.pubkey + "|cat", now + randInt(CAT_AGAIN_MS / 2, CAT_AGAIN_MS)); // it is here already
  z.send(s, TAKES[c.id]!.replace("{F}", () => name(row.itemId).replace(/^an? /, "the ")));
  z.roomFeed(s.roomId, (o) => z.litFor(o) ? `${s.name} gives ${c.name} a fish.` : "Something is being eaten, close by, by something small.", s.pubkey, false);
  z.sendStatus(s);
  z.refreshRoomCtx(s.roomId);
  await settle.thefts(z, s.pubkey, [row.rowId]);
  return true;
}
/** What to press, with a fish on you and a cat there. */
export function chips(z: ZoneDO, s: Session, now = Date.now()): string[] {
  if (!UNTHANK_ROOMS.has(s.roomId) || !z.litFor(s) || !fishOn(s).some((i) => !town.rotten(i))) return [];
  return CATS.filter((c) => unthank.whereIs(z, c.id, now) === s.roomId).map((c) => `feed ${c.name.replace(/^the /, "")}`);
}
