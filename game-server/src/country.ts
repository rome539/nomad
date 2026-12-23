// WHAT PEOPLE HAVE MADE OF A PLACE (2026-12-23; new-countries-plan.md, "Players shaping the
// north"). One saved record of every place players can change: how it stands, whose hands did
// it, and when it last went down. It has a row of its own in the save (simstore.ts, b:country),
// apart from the creatures, so nothing about them can touch it.
//
// TIME HERE IS THE WORLD'S OWN. `ran` only goes on while somebody is on, so a place never
// falls behind the back of an empty world. And it falls a step at a time: never two inside a
// day of that.
import type { ZoneDO } from "./zone";

export interface Place {
  step: number;                 // where it stands
  fell?: number;                // `ran` when it last went down a step
  hands?: [string, string][];   // who did it, the latest last: key, and the name as it was then
  n?: Record<string, number>;   // whatever else it counts
}
export interface Country { ran: number; places: Record<string, Place> }

export const FALL_EVERY_MS = 24 * 3_600_000;
const BEAT_MAX_MS = 20_000;     // the longest one beat can count for: the slow beat of a quiet world (15 s) is time, a sleep is not
const RAN_SAVED_MS = 60_000; // the clock is written this coarsely, so it is not a save on every beat

export const fresh = (): Country => ({ ran: 0, places: {} });
/** What a save holds, read back whole or as much of it as makes sense. */
export function read(saved: unknown): Country {
  const s = (saved ?? {}) as Partial<Country>, out = fresh();
  if (Number.isFinite(s.ran)) out.ran = s.ran!;
  for (const [id, p] of Object.entries(s.places ?? {})) if (p && Number.isFinite(p.step)) out.places[id] = p;
  return out;
}
/** What goes in the save: the clock to the last minute, and every place there is anything to say of. */
export const written = (c: Country): Country => ({ ran: Math.floor(c.ran / RAN_SAVED_MS) * RAN_SAVED_MS, places: c.places });

const beatAt = new WeakMap<ZoneDO, number>();
export function tick(z: ZoneDO, now: number): void {
  const last = beatAt.get(z);
  beatAt.set(z, now);
  if (last === undefined || !z.sessions.size) return;
  z.country.ran += Math.max(0, Math.min(BEAT_MAX_MS, now - last));
}

/** How a place stands. `start` is where it is before anybody has touched it. */
export const step = (z: ZoneDO, id: string, start = 0): number => z.country.places[id]?.step ?? start;
function open(z: ZoneDO, id: string, start: number): Place { return z.country.places[id] ??= { step: start }; }
/** What else a place counts. Whoever changes one says so (markSimDirty). */
export const counts = (z: ZoneDO, id: string, start = 0): Record<string, number> => open(z, id, start).n ??= {};

/** Up a step. False: it was at the top. */
export function up(z: ZoneDO, id: string, top: number, start = 0): boolean {
  if (step(z, id, start) >= top) return false;
  open(z, id, start).step++;
  z.markSimDirty();
  return true;
}
/** Down a step, if it has any to lose and has not lost one inside the day. */
export function down(z: ZoneDO, id: string, start = 0): boolean {
  if (step(z, id, start) <= 0) return false;
  const p = open(z, id, start);
  if (p.fell !== undefined && z.country.ran - p.fell < FALL_EVERY_MS) return false;
  p.step--;
  p.fell = z.country.ran;
  z.markSimDirty();
  return true;
}
const HANDS_KEPT = 200, READ_OUT = 12; // names one place keeps, and how many of them are read out
/** So-and-so had a hand in it. Once each, and whoever did the last of it is last. */
export function hand(z: ZoneDO, id: string, who: { pubkey: string; name: string }, start = 0): void {
  const p = open(z, id, start);
  p.hands = [...(p.hands ?? []).filter(([k]) => k !== who.pubkey), [who.pubkey, who.name] as [string, string]].slice(-HANDS_KEPT);
  z.markSimDirty();
}
export const hands = (z: ZoneDO, id: string): string[] => (z.country.places[id]?.hands ?? []).map(([, name]) => name);
/** All of them, as they are read off a wall: the latest dozen, and that there were more. */
export function roll(z: ZoneDO, id: string): string {
  const all = hands(z, id);
  return all.slice(-READ_OUT).join(", ") + (all.length > READ_OUT ? ", and others before them" : "");
}
/** Those hands, said: three by name, and the rest. */
export function named(z: ZoneDO, id: string): string {
  const all = hands(z, id), some = all.slice(-3);
  if (all.length > 3) some.push(all.length === 4 ? "one more" : "others");
  return some.length < 2 ? some.join("") : `${some.slice(0, -1).join(", ")} and ${some.at(-1)}`;
}
/** Whoever worked at it (`from`) has their name put up where it was done (`to`), for good.
 *  What it says is who did it this time, and not whoever was up there already. */
export function credit(z: ZoneDO, from: string, to: string, start = 0): string {
  const by = named(z, from);
  for (const [pubkey, name] of z.country.places[from]?.hands ?? []) hand(z, to, { pubkey, name }, start);
  forget(z, from);
  return by;
}
/** Done with: a thing that was only for a while (a gate's works). */
export function forget(z: ZoneDO, id: string): void {
  if (!z.country.places[id]) return;
  delete z.country.places[id];
  z.markSimDirty();
}
