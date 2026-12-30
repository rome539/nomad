// NOBODY STANDS IN ONE DRAWING FOR TWENTY MINUTES (rome, 2026-12-29). Each of Unthank's people, and
// its dogs and cats, was drawn at what they were at for as long as they were at it. Now, while
// somebody is there to see, each of them breaks off when they feel like it, takes a few steps, stands
// about, and goes back to it. One who is sitting does it less, and one asleep less again.
//
// Never on a beat of the clock and never two together: every wait is drawn afresh. Nothing is
// kept, nothing makes a noise, and nobody is told of it: it is for the eye, and for the words of a look.
import type { ZoneDO } from "./zone";
import { randInt } from "./rng";

export type How = "works" | "sits" | "sleeps" | "stands";
const FOR: Record<How, readonly [number, number]> = { works: [30_000, 80_000], sits: [90_000, 200_000], sleeps: [120_000, 260_000], stands: [18_000, 50_000] };
const OFF: Record<How, readonly [number, number]> = { works: [9_000, 20_000], sits: [12_000, 26_000], sleeps: [20_000, 45_000], stands: [0, 0] };
/** A few steps out and back, as the page draws them (public.ts, poseAt): it comes home on its last step. */
export const STROLL_MS = 3_700;
const GONE_MS = 10_000; // nobody has been looking for this long: it starts again from the beginning
interface Stir { room: string; how: How; seen: number; next: number; until: number; walk: number }
const books = new WeakMap<ZoneDO, Map<string, Stir>>();
const book = (z: ZoneDO): Map<string, Stir> => { let b = books.get(z); if (!b) books.set(z, b = new Map()); return b; };

/** Asked on every beat for each of them that somebody can see. `still`: they are in the middle of something. True: they have just moved. */
export function beat(z: ZoneDO, id: string, room: string, how: How, still: boolean, now: number): boolean {
  const b = book(z), s = b.get(id);
  if (!s || s.room !== room || s.how !== how || now - s.seen > GONE_MS) { b.set(id, { room, how, seen: now, next: now + randInt(...FOR[how]), until: 0, walk: 0 }); return false; }
  s.seen = now;
  if (still) { s.next = Math.max(s.next, now + 5_000); return false; }
  if (now < s.next) return false;
  s.until = now + randInt(...OFF[how]);
  s.walk = how === "sleeps" ? 0 : now + STROLL_MS;
  s.next = Math.max(s.until, s.walk) + randInt(...FOR[how]);
  return true;
}
/** They have broken off from what they are at in this room. */
export const off = (z: ZoneDO, id: string, room: string, now: number): boolean => { const s = books.get(z)?.get(id); return !!s && s.room === room && now < s.until && now - s.seen <= GONE_MS; };
/** The steps, for the picture: over the frame, and gone when they are done. */
export function steps(z: ZoneDO, id: string, room: string, now: number): string {
  const s = books.get(z)?.get(id);
  return s && s.room === room && now < s.walk ? `|stroll:${s.walk - STROLL_MS}:${((s.walk - now) / 1000).toFixed(1)}` : "";
}
