// JOBS ON THE BOARD (2026-12-06). The bounty board only ever paid for a trophy you
// happened to bring home; it gave nobody a reason to set out. Alongside it now the
// keeper posts WORK: go there, bring this back, see that, carry this, thin those
// out. Each posting is built from what the world is doing right now (the living
// creatures, what lies on the ground, the tide, the moon, the snow), so no two
// boards are alike, and the board answers the world rather than a fixed list.
//
// WHO WANTS WHAT is data (JOB_WANTS): an NPC names the kinds of work it posts, the
// country it cares about and what it pays in, and the generator fills its board
// from that. The keeper is the first; every new country and every new NPC comes
// with a want list of its own (rome, 2026-12-06).
//
// The keeper names the place and the job, never the way there or what waits on
// it (information has a toll). The cave is work like anywhere else; he still says
// nothing of its water or its falls. Job items (the find, the parcel, the note)
// are ordinary things: they go in the lockbox like anything else (rome, 2026-12-06).
//
// THE NOTE IS THE JOB (rome, 2026-12-06). Taking work gets you the keeper's note,
// and the job lives on the paper, not on your name: whoever holds the note does
// the work and is paid for it, and the keeper burns it when it is settled. Die
// with it and it lies with everything else you carried, for anyone to pick up and
// finish; lose it and the work is lost. It rides the same instanced identity as a
// journal or a map (journalId), so dropping, thieves, death and the lockbox all
// carry it. jobsTaken is keyed by that id.
//
// THE PAY IS GROUNDED: each kind of work pays in what it is, never a menu. A find
// is cut open and you take your share of what was in it; a hunt or a cull is paid
// out of the keeper's stores and the trophy stays yours; a parcel is paid for by
// the keeper it was carried to; what you gathered he keeps and pays your cut in
// food; a place seen is paid in a map of that country.

import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { type CarriedItem, type MobTemplate, insertLoot, loadContainer, removeItemRow, setContainer, voidMint, setItemJournalId } from "./world";
import { randInt, pick, chance, uuid } from "./rng";
import * as events from "./events";
import { cap, nameMatches, isNight, isFullMoon } from "./zone-util";
import {
  DETAILED_MAP, VAULT_CAP, JOB_NOTE, SEA_ROOMS, INDOOR_ROOMS, DARK_ROOMS, PREYS_ON, HOLLOW,
  JOB_KINDS, JOB_WANTS, JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS, JOB_KEEP_MS, JOB_FIND, JOB_PARCEL,
  JOB_REGION_WORD, JOB_REGION_DANGER, JOB_FOOD_PAY, JOB_FIND_SHARE, JOB_CULL_FLOOR, JOB_FIND_WHY,
  JOB_WALK_TOP, JOB_FIGHT_BARS, JOB_KIT_PAY,
  type JobKind, type JobPay, type JobWants,
} from "./zone-data";

export type JobCond = "night" | "low-water" | "full-moon" | "snow";
export interface Job {
  id: string;            // short, unique on the board
  by: string;            // the NPC who posted it (JOB_WANTS id)
  kind: JobKind;
  region: string;
  room?: string;         // fetch / witness: the place
  also?: string;         // witness wager: a second place, for more
  target?: string;       // hunt: the creature's id; cull: the template; gather: the item
  name?: string;         // hunt: what it is called, kept for when it is gone
  n?: number;            // cull / gather: how many
  from?: string;         // carry: the gate the parcel is taken up at
  to?: string;           // carry: the gate it goes to
  bonusTo?: string;      // fetch wager: the farther gate that pays more
  cond?: JobCond;        // witness: when (none in the cave: no sky down there)
  diff: number;          // 1-5
  pay: JobPay;           // what it is paid in
}
/** WHAT A HAND-IN OWES, fixed in one step before anything is taken or paid, and
 *  saved, so a hand-in that breaks off halfway (a failed write, a restart) is
 *  finished on the next try exactly as it was promised, and paid once. */
export interface Settling {
  to: string;                                          // who handed it in, and is paid
  said: string;                                        // the keeper's line
  take: { rowId: string; serial: number | null }[];    // the note and what it was for
  pay: { itemId: string; n: number; verb: string }[];  // in order
  map?: string;                                        // a country drawn onto a surveyor's map (notes from before the word)
  word?: boolean;                                      // word of a strongbox, spoken
  done: number[];                                      // units of pay already given
}
export interface TakenJob {
  job: Job;
  at: number;            // when it was taken
  by: string;            // who took it (the note may be in other hands by now)
  done?: boolean;        // hunt: killed; witness: seen
  also?: boolean;        // witness wager: the second place seen too
  count?: number;        // cull: how many so far
  settling?: Settling;   // handed in: what is owed, fixed before anything is taken or paid
}

const DAY_MS = 24 * 3_600_000;

// ---- WHERE THINGS ARE ----------------------------------------------------------
function gates(z: ZoneDO): string[] {
  return [...z.world!.entryRooms].filter((g) => (z.works.get(g) ?? 0) <= Date.now()); // a gate boarded for works pays nothing
}
/** The nearest working gate to a room and how far, or null if none reaches it. */
function nearestGate(z: ZoneDO, room: string, among = gates(z)): { gate: string; d: number } | null {
  let best: { gate: string; d: number } | null = null;
  for (const g of among) {
    const d = z.roomDist(g, room);
    if (Number.isFinite(d) && (!best || d < best.d)) best = { gate: g, d };
  }
  return best;
}
function roomName(z: ZoneDO, id: string | undefined): string {
  return (id && z.world!.rooms.get(id)?.name) || "somewhere";
}
function regionWord(region: string): string { return JOB_REGION_WORD[region] ?? "the open country"; }
/** A place and the country it lies in, for whoever does not know where it is
 *  (rome, 2026-12-06): "The Shepherd's Ford, on the crossing". */
function placed(z: ZoneDO, id: string | undefined): string {
  const region = id ? z.world!.rooms.get(id)?.region : undefined;
  return region && JOB_REGION_WORD[region] ? `${roomName(z, id)}, on ${regionWord(region)},` : roomName(z, id);
}
function distTier(d: number): number { return d <= 8 ? 1 : d <= 16 ? 2 : d <= 26 ? 3 : d <= 40 ? 4 : 5; }
function clampDiff(n: number): number { return Math.max(1, Math.min(5, Math.round(n))); }
/** A walk is never past JOB_WALK_TOP dots, however far or wild the ground. */
function walkDiff(n: number): number { return Math.min(JOB_WALK_TOP, clampDiff(n)); }
/** How hard a beast is to kill: health times average bite, armor counted, on the bars. */
function fightTier(t: MobTemplate): number {
  const weight = t.max_hp * (1 + t.armor / 4) * (t.dmg_min + t.dmg_max) / 2;
  return 1 + JOB_FIGHT_BARS.filter((b) => weight >= b).length;
}
/** Underground a fight is one harder: the dark, and nowhere to run. */
function fightDanger(region: string): number { return (JOB_REGION_DANGER[region] ?? 0) >= 2 ? 1 : 0; }
/** The rooms of a region a job may send you to: not a gate, not a safe room. */
function openRooms(z: ZoneDO, region: string): string[] {
  const w = z.world!;
  const out: string[] = [];
  for (const [id, r] of w.rooms) {
    if (r.region !== region || w.entryRooms.has(id) || w.safeRooms?.has(id)) continue;
    out.push(id);
  }
  return out;
}
// ---- A BOARD FOR EACH COUNTRY'S GATES (rome, 2026-12-06) ---------------------------
// Every country's gates keep their own board, the same for everyone who stands at
// one of them: the wood's keepers want different work from the mountain's. Half of
// a country's work is on its own ground and the rest sends you out to the others,
// and a parcel is always taken up at one of its own gates. The two fortress gates
// are a country of their own here ("fort"), with no ground of their own to favour.
// It is still one board among everyone at those gates: a hunt goes to whoever
// kills the beast first. `done` is who has taken what off it; `seen` is the list
// as each wanderer last read it typed, so 'job take 1' means the first of THAT.
export type Board = { jobs: Job[]; next: number; done: Record<string, string[]>; seen: Record<string, string[]> };
const FORT = "fort";
/** Whose board a gate keeps: its country's, the fortress's for the two old gates. */
export function boardKeyAt(z: ZoneDO, roomId: string): string {
  return z.world!.rooms.get(roomId)?.region || FORT;
}
let building: Job[] = []; // the board being written, so its own makers can see it
function allPosted(z: ZoneDO): Job[] {
  const out = [...building];
  for (const b of z.jobBoards.values()) out.push(...b.jobs);
  return out;
}
function newId(z: ZoneDO): string {
  const posted = allPosted(z);
  for (;;) {
    const id = Math.random().toString(36).slice(2, 6);
    if (!posted.some((j) => j.id === id)) return id;
  }
}
/** When the next full-moon night begins, within `within` ms of now, or null. */
function fullMoonWithin(now: number, within: number): number | null {
  for (let t = now; t <= now + within; t += 10 * 60_000) if (isNight(t) && isFullMoon(t)) return t;
  return null;
}

// ---- WHAT EACH KIND OF JOB IS BUILT FROM -----------------------------------------
type Maker = (z: ZoneDO, w: JobWants, region: string, now: number) => Job | null;
const MAKERS: Record<JobKind, Maker> = {
  fetch(z, w, region) {
    const rooms = openRooms(z, region).filter((r) => (nearestGate(z, r)?.d ?? 0) >= 6);
    if (!rooms.length) return null;
    const room = pick(rooms);
    const near = nearestGate(z, room)!;
    // THE WAGER: a farther gate pays more, one not too far past the nearest
    let bonusTo: string | undefined, far = -1;
    for (const g of gates(z)) {
      if (g === near.gate) continue;
      const d = z.roomDist(g, room);
      if (Number.isFinite(d) && d <= near.d + 15 && d > far) { far = d; bonusTo = g; }
    }
    const danger = JOB_REGION_DANGER[region] ?? 0;
    return { id: newId(z), by: w.id, kind: "fetch", region, room, bonusTo, pay: w.pays.fetch, diff: walkDiff(distTier(near.d) + danger) };
  },
  hunt(z, w, region) {
    const world = z.world!;
    const taken = new Set(allPosted(z).filter((j) => j.kind === "hunt").map((j) => j.target)); // one beast on one board
    // ONE RACE PER BEAST (dot, 2026-12-07): a board that came down left its notes
    // out there; while any is live its beast is still theirs, and no other board posts it.
    for (const t of z.jobsTaken.values()) if (t.job.kind === "hunt") taken.add(t.job.target);
    const live = [...z.creatures.values()].filter((c) => {
      const t = world.mobTemplates.get(c.templateId);
      return !!t && !t.is_boss && c.hp > 0 && c.aloft === undefined && z.variantBase.has(c.templateId)
        && z.regionOf(c.roomId) === region && !taken.has(c.id);
    });
    if (!live.length) return null;
    const c = pick(live);
    const near = nearestGate(z, c.roomId);
    if (!near) return null;
    const t = world.mobTemplates.get(c.templateId)!;
    const diff = clampDiff(fightTier(t) + fightDanger(region));
    return { id: newId(z), by: w.id, kind: "hunt", region, target: c.id, name: t.name, pay: w.pays.hunt, diff };
  },
  carry(z, w, region) {
    // a parcel taken up at a gate of this country, to any gate a fair walk off
    const here = gates(z).filter((g) => z.regionOf(g) === region || z.world!.rooms.get(g)?.region === region);
    const from = here.length ? pick(here) : null;
    if (!from) return null;
    const to = gates(z).filter((g) => g !== from && Number.isFinite(z.roomDist(from, g)) && z.roomDist(from, g) >= 10 && z.roomDist(from, g) <= 70);
    if (!to.length) return null;
    const dest = pick(to);
    return { id: newId(z), by: w.id, kind: "carry", region, from, to: dest, pay: w.pays.carry, diff: walkDiff(distTier(z.roomDist(from, dest)) - 1 + (JOB_REGION_DANGER[region] ?? 0)) };
  },
  witness(z, w, region, now) {
    const rooms = openRooms(z, region).filter((r) => (nearestGate(z, r)?.d ?? 0) >= 4);
    if (!rooms.length) return null;
    const room = pick(rooms);
    // underground there is no sky and no tide to wait on: you only have to get there
    const under = region === "cave";
    const sky = !under && !INDOOR_ROOMS.has(room) && !DARK_ROOMS.has(room);
    const conds: (JobCond | undefined)[] = under ? [undefined] : ["night"];
    if (!under && SEA_ROOMS.has(room)) conds.push("low-water", "low-water");
    if (sky && fullMoonWithin(now, JOB_KEEP_MS / 2) !== null) conds.push("full-moon");
    if (region === "mountain" && z.snowUntil > now + 3_600_000) conds.push("snow");
    const cond = pick(conds);
    const others = rooms.filter((r) => r !== room);
    const also = others.length && chance(0.5) ? pick(others) : undefined;
    const d = nearestGate(z, room)!.d;
    return { id: newId(z), by: w.id, kind: "witness", region, room, also, cond, pay: w.pays.witness, diff: walkDiff(distTier(d) + (JOB_REGION_DANGER[region] ?? 0) + (cond === undefined || cond === "night" ? 0 : 1)) };
  },
  gather(z, w, region) {
    const world = z.world!;
    // what lies on this country's ground right now, by kind, and where
    const lying = new Map<string, string[]>();
    for (const r of openRooms(z, region)) {
      for (const id of z.ground.get(r) ?? []) {
        const t = world.itemTemplates.get(id);
        if (!t || t.slot !== "" || t.lure || id === JOB_FIND || id === JOB_PARCEL) continue;
        if (!(world.groundSpawns ?? []).some((g) => g.item_id === id)) continue; // things the ground gives, not things dropped
        lying.set(id, [...(lying.get(id) ?? []), r]);
      }
    }
    const kinds = [...lying].filter(([, at]) => at.length >= 2);
    if (!kinds.length) return null;
    const [item, at] = pick(kinds);
    const n = Math.min(3, at.length);
    const far = Math.max(...at.map((r) => nearestGate(z, r)?.d ?? 0));
    return { id: newId(z), by: w.id, kind: "gather", region, target: item, n, pay: w.pays.gather, diff: walkDiff(distTier(far) + (JOB_REGION_DANGER[region] ?? 0)) };
  },
  cull(z, w, region) {
    const world = z.world!;
    const counts = new Map<string, number>();
    for (const c of z.creatures.values()) {
      const t = world.mobTemplates.get(c.templateId);
      if (!t || t.is_boss || c.hp <= 0 || z.variantBase.has(c.templateId) || HOLLOW.has(c.templateId) || !PREYS_ON.has(c.templateId)) continue;
      if (z.regionOf(c.roomId) !== region) continue;
      counts.set(c.templateId, (counts.get(c.templateId) ?? 0) + 1);
    }
    const many = [...counts].filter(([, n]) => n >= JOB_CULL_FLOOR).sort((a, b) => b[1] - a[1]);
    if (!many.length) return null;
    const [target] = many[0];
    const t = world.mobTemplates.get(target)!;
    const n = randInt(2, 3);
    const diff = clampDiff(fightTier(t) + fightDanger(region) + (n - 2));
    return { id: newId(z), by: w.id, kind: "cull", region, target, n, pay: w.pays.cull, diff };
  },
};

// ---- THE BOARD ---------------------------------------------------------------------
/** Write a country's gates a fresh board, every NPC that wants work done on it. */
export function postBoard(z: ZoneDO, key: string, now: number): Job[] {
  z.jobBoards.delete(key); // the old one comes down first: its beasts are free again
  const home = key !== FORT && JOB_REGION_WORD[key] ? key : null;
  const board: Job[] = [];
  building = board; // ids and beasts are checked against the board being built
  for (const w of JOB_WANTS) {
    const usedKinds = new Set<JobKind>(), usedRegions = new Map<string, number>();
    let homeMisses = 0;
    for (let tries = 0; board.filter((j) => j.by === w.id).length < w.board && tries < 80; tries++) {
      const kinds = JOB_KINDS.filter((k) => (w.kinds[k] ?? 0) > 0 && !usedKinds.has(k));
      if (!kinds.length) usedKinds.clear();
      const pool = (kinds.length ? kinds : JOB_KINDS.filter((k) => (w.kinds[k] ?? 0) > 0)).flatMap((k) => Array(w.kinds[k]).fill(k) as JobKind[]);
      const kind = pick(pool);
      // half the board on its own ground while its ground has work, the rest out
      const atHome = !!home && board.filter((j) => j.region === home).length < Math.ceil(w.board / 2) && homeMisses < 12;
      const out = w.regions.filter((r) => r !== home);
      const regions = atHome ? [home!] : out.filter((r) => (usedRegions.get(r) ?? 0) === Math.min(...out.map((x) => usedRegions.get(x) ?? 0)));
      // a parcel is taken up here, at one of this board's own gates
      const region = kind === "carry" ? (key === FORT ? "" : key) : pick(regions);
      const job = MAKERS[kind](z, w, region, now);
      if (!job) {
        if (atHome && kind !== "carry") homeMisses++;
        else usedRegions.set(region, (usedRegions.get(region) ?? 0) + 0.25);
        continue; // that country has none of that just now
      }
      board.push(job);
      usedKinds.add(kind);
      usedRegions.set(region, (usedRegions.get(region) ?? 0) + 1);
    }
  }
  building = [];
  z.jobBoards.set(key, { jobs: board, next: now + randInt(JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS), done: {}, seen: {} });
  z.markSimDirty();
  return board;
}
/** A country's board, written fresh when it has none or its time is up. */
export function boardOf(z: ZoneDO, key: string, now = Date.now()): Job[] {
  const b = z.jobBoards.get(key);
  return b && now < b.next ? b.jobs : postBoard(z, key, now);
}
/** The board of the gate this wanderer stands at. */
export function boardHere(z: ZoneDO, s: Session, now = Date.now()): Job[] {
  return boardOf(z, boardKeyAt(z, s.roomId), now);
}

export function tickJobs(z: ZoneDO, now: number): void {
  if (!z.world) return;
  // A board whose time is up comes down, so its beasts are free again; its gates
  // are written a new one the next time anyone looks.
  for (const [key, b] of z.jobBoards) if (now >= b.next) { z.jobBoards.delete(key); z.markSimDirty(); }
  // A job held too long lapses: the note is only paper now, and he will burn it.
  for (const [id, t] of z.jobsTaken) {
    if (now - t.at > JOB_KEEP_MS && !t.settling) { z.jobsTaken.delete(id); z.markSimDirty(); } // what is owed is never forgotten
  }
  // A witness sees what it came to see: whoever stands there holding the note.
  for (const s of z.sessions.values()) {
    if (z.outOfWorld(s)) continue;
    for (const [, t] of liveNotes(z, s.items)) {
      if (t.job.kind !== "witness" || !condHolds(z, t.job.cond, now)) continue;
      if (s.roomId === t.job.room && !t.done) {
        t.done = true; z.markSimDirty();
        z.send(s, `You stand a while at ${at(z, t.job.room, t.job.cond)} and take it all in, enough to tell it again at a gate.`);
      } else if (s.roomId === t.job.also && !t.also) {
        t.also = true; z.markSimDirty();
        z.send(s, `You take in ${at(z, t.job.also, t.job.cond)} as well.`);
      }
    }
  }
}

// ---- THE NOTES -------------------------------------------------------------------------
/** The keeper's notes among these things that still hold live work, with their jobs. */
function liveNotes(z: ZoneDO, items: CarriedItem[]): [CarriedItem, TakenJob][] {
  const out: [CarriedItem, TakenJob][] = [];
  for (const c of items) {
    if (c.itemId !== JOB_NOTE || !c.journalId) continue;
    const t = z.jobsTaken.get(c.journalId);
    if (t && !t.settling) out.push([c, t]);
  }
  return out;
}

function condHolds(z: ZoneDO, cond: JobCond | undefined, now: number): boolean {
  if (cond === undefined) return true;
  if (cond === "low-water") return events.seaLevel(z) === 0;
  if (cond === "full-moon") return isNight(now) && isFullMoon(now);
  if (cond === "snow") return z.snowUntil > now;
  return isNight(now);
}
/** "the place by night", or just "the place" where there is no sky to wait on. */
function at(z: ZoneDO, room: string | undefined, cond: JobCond | undefined, hint = false): string {
  const c = condPhrase(cond);
  const where = hint ? placed(z, room) : roomName(z, room);
  return c ? `${where} ${c}` : where.replace(/,$/, "");
}
function condPhrase(cond: JobCond | undefined): string {
  return cond === undefined ? "" : cond === "low-water" ? "at slack low water" : cond === "full-moon" ? "under the full moon" : cond === "snow" ? "in the snow" : "by night";
}

// ---- KILLS ---------------------------------------------------------------------------
/** A wanderer killed a creature: a hunt or a cull may be the better for it. */
export function noteKill(z: ZoneDO, killer: Session, creatureId: string, templateId: string, roomId: string): void {
  for (const [, t] of liveNotes(z, killer.items)) {
    if (t.job.kind === "hunt" && t.job.target === creatureId && !t.done) {
      t.done = true; z.markSimDirty();
      z.send(killer, `That was the one on the keeper's note. Take it to a gate.`);
    } else if (t.job.kind === "cull" && t.job.target === templateId && z.regionOf(roomId) === t.job.region && (t.count ?? 0) < (t.job.n ?? 1)) {
      t.count = (t.count ?? 0) + 1; z.markSimDirty();
      if (t.count >= (t.job.n ?? 1)) z.send(killer, `That makes ${t.job.n}. Take the note to a gate.`);
    }
  }
}

// ---- WORDS -----------------------------------------------------------------------------
export function jobLine(z: ZoneDO, j: Job): string {
  const world = z.world!;
  switch (j.kind) {
    case "fetch":
      return `Something lies at ${roomName(z, j.room)}, on ${regionWord(j.region)}: ${JOB_FIND_WHY[j.region]?.[Number.parseInt(j.id, 36) % (JOB_FIND_WHY[j.region]?.length || 1)] ?? "left there, and wanted back"}. Bring it to any gate${j.bonusTo ? `, and more for it at ${roomName(z, j.bonusTo)}` : ""}.`;
    case "hunt":
      return `${cap(j.name ?? "a beast")} is loose on ${regionWord(j.region)}. He wants it dead.`;
    case "carry":
      return `A sealed parcel, taken up at ${roomName(z, j.from)} and handed in at ${roomName(z, j.to)}.`;
    case "witness":
      return `Stand at ${at(z, j.room, j.cond, true)} and tell him what you saw${j.also ? `, and ${placed(z, j.also)} as well, for more` : ""}.`;
    case "gather":
      return `${j.n} of ${world.itemTemplates.get(j.target!)?.name ?? "something"}, from ${regionWord(j.region)}.`;
    case "cull": {
      const t = world.mobTemplates.get(j.target!);
      return `Too many of ${t?.name ?? "them"} on ${regionWord(j.region)}. Thin them by ${j.n}.`;
    }
  }
}
function pips(d: number): string { return "●".repeat(d) + "○".repeat(5 - d); }
/** What the pay is, said on the board before you take it. */
function kitOf(j: Job): [string, number][] { return JOB_KIT_PAY[Math.min(j.diff, JOB_KIT_PAY.length) - 1] ?? JOB_KIT_PAY[0]; }
function payWord(z: ZoneDO, j: Job): string {
  if (j.pay === "share") return "your share of what is in it";
  if (j.pay === "word") return "word of where a strongbox sits";
  if (j.pay === "kit") {
    const names = kitOf(j).map(([id, n]) => { const nm = z.world!.itemTemplates.get(id)?.name ?? id; return n > 1 ? `${nm} ×${n}` : nm; });
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}, from the keeper there`;
  }
  if (j.pay === "map") return `a map of ${regionWord(j.region)}`;
  return j.kind === "carry" ? "food, from the keeper there" : j.kind === "gather" ? "your cut, in food" : "food from his stores";
}

/** How far along a taken job is, said plainly. */
export function progressLine(z: ZoneDO, t: TakenJob): string {
  const j = t.job;
  if (t.settling) return "Handed in, and the keeper still owes you for it.";
  if (j.kind === "hunt") return t.done ? "It is dead. Take the note to a gate." : !z.creatures.has(j.target!) ? "Word is it is dead, and not by the hand that held this note." : "It is still out there.";
  if (j.kind === "cull") return `${t.count ?? 0} of ${j.n} so far.`;
  if (j.kind === "witness") return t.done ? (j.also && !t.also ? "Seen. The second place is still to see, if you want the more." : "Seen. Take the note to a gate.") : "Not seen yet.";
  return "";
}

// ---- TAKING, HANDING IN, DROPPING -------------------------------------------------------
/** Where you hold these, pack then lockbox; `bound` keeps only the ones bound to that note. */
async function heldRows(z: ZoneDO, s: Session, itemId: string, bound?: string): Promise<{ item: CarriedItem; boxed: boolean }[]> {
  const mine = (c: CarriedItem) => c.itemId === itemId && (bound === undefined || c.journalId === bound);
  const out = s.items.filter(mine).map((item) => ({ item, boxed: false }));
  for (const c of await loadContainer(z.env.DB, s.pubkey, "lockbox")) if (mine(c)) out.push({ item: c, boxed: true });
  return out;
}
async function takeAway(z: ZoneDO, s: Session, row: { item: CarriedItem; boxed: boolean }): Promise<void> {
  if (!row.boxed) { const i = s.items.indexOf(row.item); if (i !== -1) s.items.splice(i, 1); }
  if (row.item.serial !== null) await voidMint(z.env.DB, row.item.serial);
  await removeItemRow(z.env.DB, row.item.rowId);
}

/** A posting by its number on the list you last read, its id, or its words.
 *  "stale": the list you read has come down since, so the number means nothing. */
export function findJob(z: ZoneDO, s: Session, arg: string, now = Date.now()): Job | "stale" | undefined {
  const a = arg.trim().toLowerCase();
  const n = Number.parseInt(a, 10);
  if (Number.isFinite(n) && String(n) === a) {
    // THE NUMBER IS THE ONE YOU READ (2026-12-06): a board that turned over between
    // reading and taking gave 'take 1' to whatever was first on the new one.
    const b = z.jobBoards.get(boardKeyAt(z, s.roomId));
    const seen = b?.seen[s.pubkey];
    if (!b || now >= b.next || !seen) return "stale";
    const id = seen[n - 1];
    return id ? b.jobs.find((j) => j.id === id) : undefined;
  }
  const board = boardHere(z, s, now);
  return board.find((j) => j.id === a) ?? board.find((j) => nameMatches(jobLine(z, j), a));
}
function doneOf(z: ZoneDO, s: Session): string[] { return z.jobBoards.get(boardKeyAt(z, s.roomId))?.done[s.pubkey] ?? []; }

export async function take(z: ZoneDO, s: Session, job: Job): Promise<string> {
  if (liveNotes(z, s.items).length) return "You are already carrying a note of his. Finish that work, or drop it, first.";
  if (!boardHere(z, s).some((j) => j.id === job.id)) return "That job has come off the board.";
  if (doneOf(z, s).includes(job.id)) return "You have taken that one already. It stands for someone else.";
  if (crossedOff(z, job)) return "He has crossed that one off. It is dead already.";
  if (job.kind === "carry" && s.roomId !== job.from) return `The parcel is taken up at ${roomName(z, job.from)}, not here.`;
  if (!z.packRoom(s, JOB_NOTE)) return "Your pack is full. Make room for his note first.";
  const noteId = "job-" + uuid();
  const note = await z.grantItem(s, JOB_NOTE, { condition: 100, journalId: noteId });
  if (!note) return "Your pack is full. Make room for his note first.";
  if (job.kind === "carry") {
    if (!(await z.grantItem(s, JOB_PARCEL, { condition: 100, journalId: noteId }))) { // this parcel, for this note
      await takeAway(z, s, { item: note, boxed: false });
      return "Your pack is full. Make room for the parcel and his note first.";
    }
  }
  if (job.kind === "fetch") {
    // each taker's own find, laid where the job says, bound to this note
    z.dropInstance(job.room!, JOB_FIND, noteId);
    z.refreshRoomCtx(job.room!);
  }
  z.jobsTaken.set(noteId, { job: { ...job }, at: Date.now(), by: s.pubkey, count: job.kind === "cull" ? 0 : undefined });
  const tb = z.jobBoards.get(boardKeyAt(z, s.roomId));
  if (tb) tb.done[s.pubkey] = [...(tb.done[s.pubkey] ?? []), job.id]; // one taking of a posting each
  z.markSimDirty();
  return job.kind === "carry"
    ? `The keeper writes it out on a scrap of paper and hands you that and a sealed parcel. "${roomName(z, job.to)}. Nowhere else."`
    : `The keeper writes it out on a scrap of paper and hands it you. ${jobLine(z, job)}`;
}

/** Tear up a note: the work is let go. With no note named it is the one in your
 *  pack; a named one (the window's row) is that note and no other, boxed or not. */
export async function drop(z: ZoneDO, s: Session, noteId?: string): Promise<string> {
  const rows = noteId === undefined
    ? s.items.filter((c) => c.itemId === JOB_NOTE).map((item) => ({ item, boxed: false }))
    : (await heldRows(z, s, JOB_NOTE, noteId));
  const jobOn = (c: CarriedItem) => (c.journalId ? z.jobsTaken.get(c.journalId) : undefined);
  if (noteId !== undefined && z.jobsTaken.get(noteId)?.settling?.to === s.pubkey) return STILL_OWED;
  if (!rows.length) return noteId === undefined ? "You are not carrying a note of his." : "You are not holding that note.";
  const free = rows.filter((r) => !jobOn(r.item)?.settling); // what is owed is never torn up
  const row = free.find((r) => jobOn(r.item)) ?? free[0];
  if (!row) return STILL_OWED;
  if (row.item.journalId) z.jobsTaken.delete(row.item.journalId);
  z.markSimDirty();
  await takeAway(z, s, row);
  return "You tear the keeper's note across and across, and let the pieces go.";
}

function lostHunt(z: ZoneDO, t: TakenJob): boolean { return t.job.kind === "hunt" && !t.done && !z.creatures.has(t.job.target!); }
/** Can this job be handed in here, now? Returns the refusal, or null. */
async function readyHere(z: ZoneDO, s: Session, t: TakenJob, id: string): Promise<string | null> {
  const j = t.job;
  if (j.kind === "carry") {
    if (s.roomId !== j.to) return `The parcel goes to ${roomName(z, j.to)}.`;
    if (!(await heldRows(z, s, JOB_PARCEL, id)).length) return "You haven't got the parcel this note is for.";
    return null;
  }
  if (j.kind === "fetch") return (await heldRows(z, s, JOB_FIND, id)).length ? null : `You haven't brought it. It lies at ${roomName(z, j.room)}.`;
  if (j.kind === "gather") {
    const have = (await heldRows(z, s, j.target!)).length;
    return have >= (j.n ?? 1) ? null : `He wants ${j.n}. You have ${have}.`;
  }
  if (j.kind === "cull") return (t.count ?? 0) >= (j.n ?? 1) ? null : `He wants ${j.n}. You have put down ${t.count ?? 0}.`;
  if (j.kind === "hunt") return t.done ? null : !z.creatures.has(j.target!) ? "It is dead, and not by the hand that held this note. There is nothing to pay." : "It is still out there.";
  return t.done ? null : `You have not stood at ${at(z, j.room, j.cond, true)} yet.`; // witness
}

/** Settle a note. With none named, whichever you hold is ready; a named one (the
 *  window's row) is that note and no other (2026-12-08: the window
 *  showed one job and handed in another). */
export async function handIn(z: ZoneDO, s: Session, noteId?: string): Promise<string> {
  // a hand-in that broke off is finished first, exactly as it was promised
  for (const [id, t] of z.jobsTaken) if (t.settling?.to === s.pubkey && (noteId === undefined || id === noteId)) return payOut(z, s, id, t);
  const rows = await heldRows(z, s, JOB_NOTE, noteId);
  if (!rows.length) return noteId === undefined ? "You have no note of his to hand in." : "You are not holding that note.";
  // old paper first: work that lapsed is only kindling
  const dead = rows.filter((r) => !r.item.journalId || !z.jobsTaken.has(r.item.journalId));
  for (const r of dead) await takeAway(z, s, r);
  const burnt = dead.length ? `He reads the old note${dead.length > 1 ? "s" : ""}, shakes his head and drops ${dead.length > 1 ? "them" : "it"} in the brazier. That work is long done. ` : "";
  const live = rows.filter((r) => !dead.includes(r));
  if (!live.length) return burnt.trim();
  let first: string | null = null;
  for (const row of live) {
    const id = row.item.journalId!;
    const t = z.jobsTaken.get(id);
    if (!t || t.settling) continue;
    if (lostHunt(z, t)) {
      // SOMEONE ELSE GOT THERE FIRST (dot, 2026-12-07): the keeper closes the note
      // unpaid, so the hand that lost the race is free for other work.
      if (z.jobsTaken.get(id) !== t) continue;
      z.jobsTaken.delete(id); z.markSimDirty();
      await takeAway(z, s, row);
      return burnt + "He reads the note and shakes his head. That one is dead, and not by your hand. He crosses it off and drops the note in the brazier. There is nothing to pay.";
    }
    const bar = await readyHere(z, s, t, id);
    if (bar) { first ??= bar; continue; }
    const j = t.job;
    const cargo = j.kind === "fetch" ? (await heldRows(z, s, JOB_FIND, id)).slice(0, 1)
      : j.kind === "carry" ? (await heldRows(z, s, JOB_PARCEL, id)).slice(0, 1)
      : j.kind === "gather" ? (await heldRows(z, s, j.target!)).slice(0, j.n ?? 1) : [];
    // THE CLAIM, in one synchronous step after the last await: what is owed is fixed
    // here, so two hand-ins race to one payment and a broken one resumes as promised
    if (z.jobsTaken.get(id) !== t || t.settling) continue;
    t.settling = owe(z, s, t, [row, ...cargo].map((r) => ({ rowId: r.item.rowId, serial: r.item.serial })));
    z.markSimDirty();
    await z.persist(true);
    return burnt + await payOut(z, s, id, t);
  }
  return burnt + (first ?? "The keeper has nothing to say to that note.");
}

function owe(z: ZoneDO, s: Session, t: TakenJob, take: Settling["take"]): Settling {
  const world = z.world!;
  const j = t.job;
  // the wager: the farther gate, or the second place seen; paid on top, from his stores
  const bonus = (j.kind === "fetch" && !!j.bonusTo && s.roomId === j.bonusTo) || (j.kind === "witness" && !!j.also && !!t.also);
  const said = j.kind === "witness" ? "You tell the keeper what you saw. He listens to all of it."
    : j.kind === "hunt" || j.kind === "cull" ? "The keeper hears you out and nods."
    : j.kind === "carry" ? "The keeper here takes the parcel, looks at the seal and puts it away."
    : j.kind === "gather" ? "The keeper takes what you gathered and counts it."
    : "The keeper cuts the cord, opens the oilskin and takes his part.";
  const pay: Settling["pay"] = [];
  let map: string | undefined;
  let word = false;
  if (j.pay === "word") word = true;
  else if (j.pay === "map") map = j.region;
  else if (j.pay === "share") {
    const [item, n] = pick(JOB_FIND_SHARE[j.diff - 1] ?? JOB_FIND_SHARE[0])!;
    pay.push({ itemId: item, n, verb: "You keep" });
  } else if (j.pay === "kit") {
    kitOf(j).forEach(([item, n], i) => pay.push({ itemId: item, n, verb: i === 0 ? "He kits you out for the road:" : "He adds" }));
  } else {
    const [food, n] = JOB_FOOD_PAY[j.diff - 1] ?? JOB_FOOD_PAY[0];
    pay.push({ itemId: food, n, verb: "He pays you" });
  }
  if (bonus) {
    const [food, n] = JOB_FOOD_PAY[Math.max(0, j.diff - 2)];
    pay.push({ itemId: food, n, verb: j.kind === "fetch" ? "For the farther walk he adds" : "For the second place he adds" });
  }
  return { to: s.pubkey, said, take, pay, map, word, done: [] };
}

const paying = new Set<string>(); // hand-ins being paid out right now, so a second frame waits

/** Take what the job was for and pay what is owed. Every step can be run again:
 *  rows taken are deleted by id, and every unit of pay has its own named row, so a
 *  retry gives only what the broken try did not. */
async function payOut(z: ZoneDO, s: Session, id: string, t: TakenJob): Promise<string> {
  if (paying.has(id)) return "The keeper is still counting it out.";
  paying.add(id);
  try {
    const st = t.settling!;
    for (const r of st.take) {
      const i = s.items.findIndex((c) => c.rowId === r.rowId);
      if (i !== -1) s.items.splice(i, 1);
      if (r.serial !== null) await voidMint(z.env.DB, r.serial);
      await removeItemRow(z.env.DB, r.rowId);
    }
    const lines: string[] = [];
    if (st.map) lines.push(await payMap(z, s, id, st.map));
    if (st.word) lines.push(boxWord(z));
    let unit = 0;
    for (const p of st.pay) {
      const first = unit;
      unit += p.n;
      lines.push(await give(z, s, p.itemId, p.n, p.verb, id, first, st));
    }
    z.jobsTaken.delete(id);
    z.markSimDirty();
    return `${st.said} He drops his note in the brazier. ${lines.join(" ")}`;
  } finally {
    paying.delete(id);
  }
}

/** A WORD OF THE BOXES: the room a roaming strongbox sits in right now, a locked
 *  one when any is. The keeper sells it at the hatch, and pays it for word
 *  brought in. Spoken, so it is true only now and never piles up. */
export function boxWord(z: ZoneDO): string {
  const world = z.world!;
  const roamers = world.caches.filter((c) => z.cacheRoams(c));
  if (!roamers.length) return "He has no word of the boxes just now, and says so.";
  const lockedOnes = roamers.filter((c) => z.cacheLocked(c));
  const mark = lockedOnes.length ? pick(lockedOnes) : pick(roamers);
  const rn = world.rooms.get(z.cacheRoomId(mark))?.name ?? "a room he won't name twice";
  const set = z.cacheLocked(mark);
  return `The keeper leans to the hatch, voice dropped low: "${cap(mark.name)} sits in ${rn}${set ? ", lock still set" : " — sprung and bare just now, but iron rests, and it fills where it hides"}. You didn't hear it here."`;
}

/** Which of these rows are already written. */
async function rowsThere(z: ZoneDO, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const res = await z.env.DB.prepare(`SELECT id FROM player_items WHERE id IN (${ids.map(() => "?").join(", ")})`).bind(...ids).all<{ id: string }>();
  return new Set((res.results ?? []).map((r) => r.id));
}

/** A surveyor's copy with every room of a country inked on it, the ink written in batches. */
async function payMap(z: ZoneDO, s: Session, id: string, region: string): Promise<string> {
  const rooms = [...z.world!.rooms].filter(([, r]) => r.region === region).map(([rid]) => rid);
  const journalId = "map-" + id, rowId = id + ":map";
  const ink = z.env.DB.prepare("INSERT OR IGNORE INTO map_ink (map_id, room_id) VALUES (?, ?)");
  for (let i = 0; i < rooms.length; i += 100) await z.env.DB.batch(rooms.slice(i, i + 100).map((r) => ink.bind(journalId, r)));
  const drawn = `He draws ${regionWord(region)} onto a surveyor's map`;
  if ((await rowsThere(z, [rowId])).has(rowId) || z.groundInstances.get(s.roomId)?.some((g) => g.journalId === journalId)) return `${drawn} and gives it you.`;
  if (await z.grantItem(s, DETAILED_MAP, { condition: 100, journalId, rowId })) return `${drawn} and gives it you. It is in your pack.`;
  // no room in the pack: it goes in the vault, ink and all
  const vault = await loadContainer(z.env.DB, s.pubkey, "vault");
  if (z.hasRoom(vault, DETAILED_MAP, VAULT_CAP, "vault")) {
    await insertLoot(z.env.DB, rowId, s.pubkey, DETAILED_MAP, null, 100);
    await setItemJournalId(z.env.DB, rowId, journalId);
    await setContainer(z.env.DB, rowId, "vault");
    return `${drawn}. Your pack is full, so it goes in the vault.`;
  }
  z.dropInstance(s.roomId, DETAILED_MAP, journalId);
  z.refreshRoomCtx(s.roomId);
  return `${drawn}. Pack and vault are full, and it is on the stones at your feet.`;
}

/** Into the pack; what the pack will not take goes in the vault; past that, the
 *  floor. Unit k of a settlement is the row "<note>:<k>", so a unit already given
 *  (written, or marked done) is never given again. */
async function give(z: ZoneDO, s: Session, itemId: string, n: number, verb: string, id: string, first: number, st: Settling): Promise<string> {
  const name = z.world!.itemTemplates.get(itemId)?.name ?? "it";
  let packed = 0, banked = 0, spilled = 0;
  const ids = Array.from({ length: n }, (_, i) => `${id}:${first + i}`);
  const there = await rowsThere(z, ids);
  const vault = await loadContainer(z.env.DB, s.pubkey, "vault");
  for (let i = 0; i < n; i++) {
    const k = first + i, rowId = ids[i];
    if (st.done.includes(k) || there.has(rowId)) { packed++; continue; }
    if (await z.grantItem(s, itemId, { condition: 100, rowId })) packed++;
    else if (z.hasRoom(vault, itemId, VAULT_CAP, "vault")) {
      await insertLoot(z.env.DB, rowId, s.pubkey, itemId, null, 100);
      await setContainer(z.env.DB, rowId, "vault");
      vault.push({ rowId, itemId, serial: null, equipped: false, condition: 100 } as CarriedItem);
      banked++;
    } else {
      const floor = z.ground.get(s.roomId) ?? [];
      floor.push(itemId); z.ground.set(s.roomId, floor); z.stampFresh(s.roomId, itemId); z.armStrayDecay(s.roomId);
      spilled++;
    }
    st.done.push(k);
    z.markSimDirty();
  }
  if (spilled) z.refreshRoomCtx(s.roomId);
  const what = n > 1 ? `${name} ×${n}` : name;
  if (!banked && !spilled) return `${verb} ${what}. It is in your pack.`;
  if (!spilled) return packed ? `${verb} ${what}. What your pack would not take is in the vault.` : `${verb} ${what}, and it goes in the vault for you.`;
  return `${verb} ${what}. Pack and vault are full, and the rest is on the stones at your feet.`;
}

// ---- WHAT THE BOARD SHOWS, IN TEXT AND IN THE WINDOW ----------------------------------------
export function boardLines(z: ZoneDO, s: Session): string[] {
  const done = new Set(doneOf(z, s));
  const board = boardHere(z, s);
  const b = z.jobBoards.get(boardKeyAt(z, s.roomId));
  if (b) b.seen[s.pubkey] = board.map((j) => j.id); // 'job take 1' is the first of THESE
  const lines = board.map((j, i) => `  ${i + 1}. ${jobLine(z, j)} ${pips(j.diff)} Pays: ${payWord(z, j)}.${crossedOff(z, j) ? " (crossed off)" : done.has(j.id) ? " (taken)" : ""}`);
  return lines.length ? ["Work the keeper wants done:", ...lines] : ["The keeper has no work posted just now."];
}
/** A hunt whose beast is dead: it stays where it stands on the board, so the numbers
 *  under it do not move, but it can no longer be taken (dot, 2026-12-07). */
function crossedOff(z: ZoneDO, j: Job): boolean { return j.kind === "hunt" && !z.creatures.has(j.target!); }
const STILL_OWED = "You have handed that one in, and the keeper still owes you for it. Hand it in again and he will finish paying.";
/** Your notes by their ids, in the pack and (at a gate) the lockbox; at a gate also
 *  one handed in whose pay broke off, though its paper is already burnt. */
async function heldNotes(z: ZoneDO, s: Session, box: boolean): Promise<[string, TakenJob][]> {
  const items = box ? (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) : s.items;
  const held = liveNotes(z, items).map(([c, t]): [string, TakenJob] => [c.journalId!, t]);
  return box ? [...[...z.jobsTaken].filter(([, t]) => t.settling?.to === s.pubkey), ...held] : held;
}
/** Which note the typed words mean: the posting's number, or words off the note.
 *  No id and no refusal: none was named. */
async function whichNote(z: ZoneDO, s: Session, words: string, box: boolean): Promise<{ id?: string; say?: string }> {
  const a = words.trim().toLowerCase();
  if (/^((the|his|my) )?(it|that|note|job|work|parcel|find)?$/.test(a)) return {};
  const notes = await heldNotes(z, s, box);
  let of = notes.filter(([, t]) => nameMatches(jobLine(z, t.job), a));
  if (box && /^\d+$/.test(a)) {
    const job = findJob(z, s, a);
    if (job === "stale") return { say: "The board has turned over since you read it. 'job' shows it as it is now." };
    of = notes.filter(([, t]) => t.job.id === job?.id);
  }
  if (!of.length) return { say: "You have no note of his for that." };
  if (of.some(([, t]) => t.job.id !== of[0][1].job.id)) return { say: "More than one of your notes says that. Use a word that is only on the one you mean." };
  return { id: of[0][0] };
}
function noteLine(z: ZoneDO, t: TakenJob): string {
  const left = Math.max(0, JOB_KEEP_MS - (Date.now() - t.at));
  const hours = Math.max(1, Math.round(left / 3_600_000));
  const prog = progressLine(z, t);
  return `${jobLine(z, t.job)}${prog ? " " + prog : ""} (${hours} hour${hours === 1 ? "" : "s"} left to do it)`;
}
export async function mineLines(z: ZoneDO, s: Session, box = false): Promise<string[]> {
  return (await heldNotes(z, s, box)).map(([, t]) => `The keeper's note: ${noteLine(z, t)}`);
}
export async function boardFrame(z: ZoneDO, s: Session) {
  const board = boardHere(z, s);
  const done = new Set(doneOf(z, s));
  const held = await heldNotes(z, s, true);
  return {
    jobs: board.map((j) => ({ id: j.id, line: jobLine(z, j), diff: j.diff, pay: payWord(z, j), done: done.has(j.id), gone: crossedOff(z, j), note: held.find(([, h]) => h.job.id === j.id)?.[0] ?? null })),
    // every note you hold is its own row, and its buttons name it
    notes: held.map(([id, t]) => ({ id, line: jobLine(z, t.job), progress: progressLine(z, t), pay: payWord(z, t.job) })),
    carrying: liveNotes(z, s.items).length > 0, // as take() asks: a note set aside in the lockbox does not stop you
  };
}

/** `read note`: the keeper's words, and how far along the work is. */
export async function readNote(z: ZoneDO, s: Session, arg: string): Promise<boolean> {
  if (!arg) return false;
  let item = z.findCarried(s, arg);
  if (!item && z.outOfWorld(s)) item = z.findCarried({ ...s, items: (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) }, arg);
  if (item?.itemId !== JOB_NOTE) return false;
  z.send(s, noteRead(z, item));
  return true;
}
/** What a note says when read: the work on it, or that it has lapsed. The pack
 *  window shows the same words (gate.sendBench, 2026-12-06). */
export function noteRead(z: ZoneDO, item: CarriedItem): string {
  const t = item.journalId ? z.jobsTaken.get(item.journalId) : undefined;
  return t ? `In the keeper's hand: ${noteLine(z, t)}` : "In the keeper's hand, but the work on it has lapsed. He will only burn it now.";
}

// ---- THE TYPED COMMAND ---------------------------------------------------------------------
/** `job` anywhere says what you are doing; at a gate that serves you it is the board. */
export async function cmdJob(z: ZoneDO, s: Session, arg: string, atBoard: boolean): Promise<string> {
  const a = arg.trim();
  const m = /^(take|accept|do)\s+(.+)$/i.exec(a);
  const d = /^(drop|abandon|quit|give up)(?:\s+(.*))?$/i.exec(a);
  if (d) {
    const w = await whichNote(z, s, d[2] ?? "", atBoard);
    return w.say ?? drop(z, s, w.id);
  }
  if (!atBoard) {
    const mine = await mineLines(z, s);
    return mine.length ? mine.join("\n") : "You are not carrying a note of his. The keeper posts work at the gates.";
  }
  if (m) {
    const job = findJob(z, s, m[2]);
    if (job === "stale") return ["The board has turned over since you read it. Here is what he wants now; choose again.", ...boardLines(z, s)].join("\n");
    if (!job) return "That isn't on the board. 'job' shows what he wants done.";
    return take(z, s, job);
  }
  const h = /^(hand in|handin|turn in|deliver|done|finish|claim)\s*(.*)$/i.exec(a);
  if (h) {
    const w = await whichNote(z, s, h[2], true);
    return w.say ?? handIn(z, s, w.id);
  }
  const mine = await mineLines(z, s, true);
  return [...boardLines(z, s), ...mine, "'job take <number>' takes one on; 'job hand in' settles it at a gate; 'job drop' lets it go.",
    ...(mine.length > 1 ? ["With more than one note, say which: 'job hand in' or 'job drop', then its number on the board or a word off the note."] : [])].join("\n");
}

export const _test = { MAKERS, nearestGate, condHolds, DAY_MS };
