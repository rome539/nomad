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
import { type CarriedItem, insertLoot, loadContainer, removeItemRow, setContainer, voidMint, mapInkAdd, setItemJournalId } from "./world";
import { randInt, pick, chance, uuid } from "./rng";
import * as events from "./events";
import { cap, nameMatches, isNight, isFullMoon } from "./zone-util";
import {
  DETAILED_MAP, VAULT_CAP, JOB_NOTE, SEA_ROOMS, INDOOR_ROOMS, DARK_ROOMS, PREYS_ON, HOLLOW,
  JOB_KINDS, JOB_WANTS, JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS, JOB_KEEP_MS, JOB_FIND, JOB_PARCEL,
  JOB_REGION_WORD, JOB_REGION_DANGER, JOB_FOOD_PAY, JOB_FIND_SHARE, JOB_CULL_FLOOR, JOB_FIND_WHY,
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
export interface TakenJob {
  job: Job;
  at: number;            // when it was taken
  by: string;            // who took it (the note may be in other hands by now)
  done?: boolean;        // hunt: killed; witness: seen
  also?: boolean;        // witness wager: the second place seen too
  count?: number;        // cull: how many so far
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
function distTier(d: number): number { return d <= 8 ? 1 : d <= 16 ? 2 : d <= 26 ? 3 : d <= 40 ? 4 : 5; }
function clampDiff(n: number): number { return Math.max(1, Math.min(5, Math.round(n))); }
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
function newId(z: ZoneDO): string {
  for (;;) {
    const id = Math.random().toString(36).slice(2, 6);
    if (!z.jobBoard.some((j) => j.id === id)) return id;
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
    return { id: newId(z), by: w.id, kind: "fetch", region, room, bonusTo, pay: w.pays.fetch, diff: clampDiff(distTier(near.d) + danger) };
  },
  hunt(z, w, region) {
    const world = z.world!;
    const live = [...z.creatures.values()].filter((c) => {
      const t = world.mobTemplates.get(c.templateId);
      return !!t && !t.is_boss && c.hp > 0 && c.aloft === undefined && z.variantBase.has(c.templateId)
        && z.regionOf(c.roomId) === region && !z.jobBoard.some((j) => j.target === c.id);
    });
    if (!live.length) return null;
    const c = pick(live);
    const near = nearestGate(z, c.roomId);
    if (!near) return null;
    const t = world.mobTemplates.get(c.templateId)!;
    const tough = t.max_hp < 30 ? 0 : t.max_hp < 60 ? 1 : 2;
    return { id: newId(z), by: w.id, kind: "hunt", region, target: c.id, name: t.name, pay: w.pays.hunt, diff: clampDiff(distTier(near.d) + tough) };
  },
  carry(z, w, region) {
    // a parcel taken up at a gate of this country, to any gate a fair walk off
    const here = gates(z).filter((g) => z.regionOf(g) === region || z.world!.rooms.get(g)?.region === region);
    const from = here.length ? pick(here) : null;
    if (!from) return null;
    const to = gates(z).filter((g) => g !== from && Number.isFinite(z.roomDist(from, g)) && z.roomDist(from, g) >= 10 && z.roomDist(from, g) <= 70);
    if (!to.length) return null;
    const dest = pick(to);
    return { id: newId(z), by: w.id, kind: "carry", region, from, to: dest, pay: w.pays.carry, diff: clampDiff(distTier(z.roomDist(from, dest)) - 1 + (JOB_REGION_DANGER[region] ?? 0)) };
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
    return { id: newId(z), by: w.id, kind: "witness", region, room, also, cond, pay: w.pays.witness, diff: clampDiff(distTier(d) + (JOB_REGION_DANGER[region] ?? 0) + (cond === undefined || cond === "night" ? 0 : 1)) };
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
    return { id: newId(z), by: w.id, kind: "gather", region, target: item, n, pay: w.pays.gather, diff: clampDiff(distTier(far) + (JOB_REGION_DANGER[region] ?? 0)) };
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
    return { id: newId(z), by: w.id, kind: "cull", region, target, n, pay: w.pays.cull, diff: clampDiff(1 + (t.max_hp < 30 ? 0 : t.max_hp < 60 ? 1 : 2) + (JOB_REGION_DANGER[region] ?? 0) + (n - 2)) };
  },
};

// ---- THE BOARD ---------------------------------------------------------------------
/** Post a fresh board for every NPC that wants work done: kinds and countries spread. */
export function postBoard(z: ZoneDO, now: number): void {
  const board: Job[] = [];
  z.jobBoard = board; // ids are checked against the board being built
  for (const w of JOB_WANTS) {
    const usedKinds = new Set<JobKind>(), usedRegions = new Map<string, number>();
    for (let tries = 0; board.filter((j) => j.by === w.id).length < w.board && tries < 60; tries++) {
      const kinds = JOB_KINDS.filter((k) => (w.kinds[k] ?? 0) > 0 && !usedKinds.has(k));
      if (!kinds.length) usedKinds.clear();
      const pool = (kinds.length ? kinds : JOB_KINDS.filter((k) => (w.kinds[k] ?? 0) > 0)).flatMap((k) => Array(w.kinds[k]).fill(k) as JobKind[]);
      const kind = pick(pool);
      const regions = w.regions.filter((r) => (usedRegions.get(r) ?? 0) === Math.min(...w.regions.map((x) => usedRegions.get(x) ?? 0)));
      const region = pick(regions);
      const job = MAKERS[kind](z, w, region, now);
      if (!job) { usedRegions.set(region, (usedRegions.get(region) ?? 0) + 0.25); continue; } // that country has none of that just now
      board.push(job);
      usedKinds.add(kind);
      usedRegions.set(region, (usedRegions.get(region) ?? 0) + 1);
    }
  }
  z.jobDone.clear(); // a fresh board: what you did off the old one is done with
}

export function tickJobs(z: ZoneDO, now: number): void {
  if (!z.world) return;
  if (now >= z.nextJobChurnAt) {
    z.nextJobChurnAt = now + randInt(JOB_CHURN_MIN_MS, JOB_CHURN_MAX_MS);
    postBoard(z, now);
    z.markSimDirty();
  }
  // A job held too long lapses: the note is only paper now, and he will burn it.
  for (const [id, t] of z.jobsTaken) {
    if (now - t.at > JOB_KEEP_MS) { z.jobsTaken.delete(id); z.markSimDirty(); }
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
    if (t) out.push([c, t]);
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
function at(z: ZoneDO, room: string | undefined, cond: JobCond | undefined): string {
  const c = condPhrase(cond);
  return c ? `${roomName(z, room)} ${c}` : roomName(z, room);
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
      return `Stand at ${at(z, j.room, j.cond)} and tell him what you saw${j.also ? `, and ${roomName(z, j.also)} as well, for more` : ""}.`;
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
function payWord(j: Job): string {
  if (j.pay === "share") return "your share of what is in it";
  if (j.pay === "map") return `a map of ${regionWord(j.region)}`;
  return j.kind === "carry" ? "food, from the keeper there" : j.kind === "gather" ? "your cut, in food" : "food from his stores";
}

/** How far along a taken job is, said plainly. */
export function progressLine(z: ZoneDO, t: TakenJob): string {
  const j = t.job;
  if (j.kind === "hunt") return t.done ? "It is dead. Take the note to a gate." : !z.creatures.has(j.target!) ? "Word is it is dead, and not by the hand that held this note." : "It is still out there.";
  if (j.kind === "cull") return `${t.count ?? 0} of ${j.n} so far.`;
  if (j.kind === "witness") return t.done ? (j.also && !t.also ? "Seen. The second place is still to see, if you want the more." : "Seen. Take the note to a gate.") : "Not seen yet.";
  return "";
}

// ---- TAKING, HANDING IN, DROPPING -------------------------------------------------------
async function heldRows(z: ZoneDO, s: Session, itemId: string): Promise<{ item: CarriedItem; boxed: boolean }[]> {
  const out = s.items.filter((c) => c.itemId === itemId).map((item) => ({ item, boxed: false }));
  for (const c of await loadContainer(z.env.DB, s.pubkey, "lockbox")) if (c.itemId === itemId) out.push({ item: c, boxed: true });
  return out;
}
async function takeAway(z: ZoneDO, s: Session, row: { item: CarriedItem; boxed: boolean }): Promise<void> {
  if (!row.boxed) { const i = s.items.indexOf(row.item); if (i !== -1) s.items.splice(i, 1); }
  if (row.item.serial !== null) await voidMint(z.env.DB, row.item.serial);
  await removeItemRow(z.env.DB, row.item.rowId);
}

export function findJob(z: ZoneDO, arg: string): Job | undefined {
  const a = arg.trim().toLowerCase();
  const n = Number.parseInt(a, 10);
  if (Number.isFinite(n) && String(n) === a) return z.jobBoard[n - 1];
  return z.jobBoard.find((j) => j.id === a) ?? z.jobBoard.find((j) => nameMatches(jobLine(z, j), a));
}

export async function take(z: ZoneDO, s: Session, job: Job): Promise<string> {
  if (liveNotes(z, s.items).length) return "You are already carrying a note of his. Finish that work, or drop it, first.";
  if (z.jobDone.get(s.pubkey)?.includes(job.id)) return "You have taken that one already. It stands for someone else.";
  if (job.kind === "hunt" && !z.creatures.has(job.target!)) return "He crosses that one off. It is dead already.";
  if (job.kind === "carry" && s.roomId !== job.from) return `The parcel is taken up at ${roomName(z, job.from)}, not here.`;
  if (!z.packRoom(s, JOB_NOTE)) return "Your pack is full. Make room for his note first.";
  const noteId = "job-" + uuid();
  const note = await z.grantItem(s, JOB_NOTE, { condition: 100, journalId: noteId });
  if (!note) return "Your pack is full. Make room for his note first.";
  if (job.kind === "carry") {
    if (!(await z.grantItem(s, JOB_PARCEL, { condition: 100 }))) {
      await takeAway(z, s, { item: note, boxed: false });
      return "Your pack is full. Make room for the parcel and his note first.";
    }
  }
  if (job.kind === "fetch") {
    // each taker's own find, laid where the job says
    const floor = z.ground.get(job.room!) ?? [];
    floor.push(JOB_FIND);
    z.ground.set(job.room!, floor);
    z.stampFresh(job.room!, JOB_FIND);
    z.refreshRoomCtx(job.room!);
  }
  z.jobsTaken.set(noteId, { job: { ...job }, at: Date.now(), by: s.pubkey, count: job.kind === "cull" ? 0 : undefined });
  z.jobDone.set(s.pubkey, [...(z.jobDone.get(s.pubkey) ?? []), job.id]); // one taking of a posting each
  z.markSimDirty();
  return job.kind === "carry"
    ? `The keeper writes it out on a scrap of paper and hands you that and a sealed parcel. "${roomName(z, job.to)}. Nowhere else."`
    : `The keeper writes it out on a scrap of paper and hands it you. ${jobLine(z, job)}`;
}

/** Tear up the note in your pack: the work is let go. */
export async function drop(z: ZoneDO, s: Session): Promise<string> {
  const notes = s.items.filter((c) => c.itemId === JOB_NOTE);
  if (!notes.length) return "You are not carrying a note of his.";
  const live = liveNotes(z, notes)[0];
  const c = live?.[0] ?? notes[0];
  if (c.journalId) z.jobsTaken.delete(c.journalId);
  z.markSimDirty();
  await takeAway(z, s, { item: c, boxed: false });
  return "You tear the keeper's note across and across, and let the pieces go.";
}

/** Can this job be handed in here, now? Returns the refusal, or null. */
async function readyHere(z: ZoneDO, s: Session, t: TakenJob): Promise<string | null> {
  const j = t.job;
  if (j.kind === "carry") {
    if (s.roomId !== j.to) return `The parcel goes to ${roomName(z, j.to)}.`;
    if (!(await heldRows(z, s, JOB_PARCEL)).length) return "You haven't got the parcel.";
    return null;
  }
  if (j.kind === "fetch") return (await heldRows(z, s, JOB_FIND)).length ? null : `You haven't brought it. It lies at ${roomName(z, j.room)}.`;
  if (j.kind === "gather") {
    const have = (await heldRows(z, s, j.target!)).length;
    return have >= (j.n ?? 1) ? null : `He wants ${j.n}. You have ${have}.`;
  }
  if (j.kind === "cull") return (t.count ?? 0) >= (j.n ?? 1) ? null : `He wants ${j.n}. You have put down ${t.count ?? 0}.`;
  if (j.kind === "hunt") return t.done ? null : !z.creatures.has(j.target!) ? "It is dead, and not by the hand that held this note. There is nothing to pay." : "It is still out there.";
  return t.done ? null : `You have not stood at ${at(z, j.room, j.cond)} yet.`; // witness
}

export async function handIn(z: ZoneDO, s: Session): Promise<string> {
  const rows = await heldRows(z, s, JOB_NOTE);
  if (!rows.length) return "You have no note of his to hand in.";
  // old paper first: work that lapsed is only kindling
  const dead = rows.filter((r) => !r.item.journalId || !z.jobsTaken.has(r.item.journalId));
  for (const r of dead) await takeAway(z, s, r);
  const burnt = dead.length ? `He reads the old note${dead.length > 1 ? "s" : ""}, shakes his head and drops ${dead.length > 1 ? "them" : "it"} in the brazier. That work is long done. ` : "";
  const live = rows.filter((r) => !dead.includes(r));
  if (!live.length) return burnt.trim();
  let first: string | null = null;
  for (const row of live) {
    const t = z.jobsTaken.get(row.item.journalId!);
    if (!t) continue;
    const bar = await readyHere(z, s, t);
    if (bar) { first ??= bar; continue; }
    // settled in one synchronous step after the last check, so two hand-ins race to one payment
    if (z.jobsTaken.get(row.item.journalId!) !== t) continue;
    z.jobsTaken.delete(row.item.journalId!);
    z.markSimDirty();
    return burnt + await settle(z, s, row, t);
  }
  return burnt + (first ?? "The keeper has nothing to say to that note.");
}

async function settle(z: ZoneDO, s: Session, note: { item: CarriedItem; boxed: boolean }, t: TakenJob): Promise<string> {
  const j = t.job;
  // the wager: the farther gate, or the second place seen
  const bonus = (j.kind === "fetch" && !!j.bonusTo && s.roomId === j.bonusTo) || (j.kind === "witness" && !!j.also && !!t.also);
  await takeAway(z, s, note);
  if (j.kind === "fetch") await takeAway(z, s, (await heldRows(z, s, JOB_FIND))[0]);
  if (j.kind === "carry") await takeAway(z, s, (await heldRows(z, s, JOB_PARCEL))[0]);
  if (j.kind === "gather") for (const row of (await heldRows(z, s, j.target!)).slice(0, j.n ?? 1)) await takeAway(z, s, row);
  const tier = Math.min(5, j.diff + (bonus ? 1 : 0));
  const said = j.kind === "witness" ? "You tell the keeper what you saw. He listens to all of it."
    : j.kind === "hunt" || j.kind === "cull" ? "The keeper hears you out and nods."
    : j.kind === "carry" ? "The keeper here takes the parcel, looks at the seal and puts it away."
    : j.kind === "gather" ? "The keeper takes what you gathered and counts it."
    : "The keeper cuts the cord, opens the oilskin and takes his part.";
  const paid = await pay(z, s, j, tier, bonus);
  return `${said} He drops his note in the brazier. ${paid}`;
}

async function pay(z: ZoneDO, s: Session, j: Job, tier: number, bonus: boolean): Promise<string> {
  const world = z.world!;
  if (j.pay === "map") {
    // a surveyor's copy with that country inked on it; the wager's second place
    // is paid on top, out of his stores
    const got = await giveMap(z, s, j.region);
    if (!bonus) return got;
    const [food, n] = JOB_FOOD_PAY[Math.max(0, j.diff - 2)];
    return `${got} ${await give(z, s, food, n)}`;
  }
  if (j.pay === "share") {
    const roll = pick(JOB_FIND_SHARE[tier - 1] ?? JOB_FIND_SHARE[0])!;
    if (roll !== "gear") return give(z, s, roll[0], roll[1], "You keep");
    const stock = world.fenceStock.map((f) => world.itemTemplates.get(f.itemId)).filter((t) => !!t && t.slot !== "" && t.rarity === "uncommon");
    const t = stock.length ? pick(stock)! : null;
    if (!t) return give(z, s, "smoked-haunch", 5, "You keep");
    return give(z, s, t.id, 1, "You keep");
  }
  const [food, n] = JOB_FOOD_PAY[tier - 1] ?? JOB_FOOD_PAY[0];
  return give(z, s, food, n);
}

/** A surveyor's copy with every room of a country inked on it. */
async function giveMap(z: ZoneDO, s: Session, region: string): Promise<string> {
  const rooms = [...z.world!.rooms].filter(([, r]) => r.region === region).map(([id]) => id);
  const journalId = "map-" + uuid();
  for (const r of rooms) await mapInkAdd(z.env.DB, journalId, r);
  const got = await z.grantItem(s, DETAILED_MAP, { condition: 100, journalId });
  if (got) return `He draws ${regionWord(region)} onto a surveyor's map and gives it you. It is in your pack.`;
  // no room in the pack: it goes in the vault, ink and all
  const vault = await loadContainer(z.env.DB, s.pubkey, "vault");
  if (z.hasRoom(vault, DETAILED_MAP, VAULT_CAP, "vault")) {
    const rowId = uuid();
    await insertLoot(z.env.DB, rowId, s.pubkey, DETAILED_MAP, null, 100);
    await setItemJournalId(z.env.DB, rowId, journalId);
    await setContainer(z.env.DB, rowId, "vault");
    return `He draws ${regionWord(region)} onto a surveyor's map. Your pack is full, so it goes in the vault.`;
  }
  z.dropInstance(s.roomId, DETAILED_MAP, journalId);
  z.refreshRoomCtx(s.roomId);
  return `He draws ${regionWord(region)} onto a surveyor's map. Pack and vault are full, and it is on the stones at your feet.`;
}

/** Into the pack; what the pack will not take goes in the vault; past that, the floor. */
async function give(z: ZoneDO, s: Session, itemId: string, n: number, verb = "He pays you"): Promise<string> {
  const name = z.world!.itemTemplates.get(itemId)?.name ?? "it";
  let packed = 0, banked = 0, spilled = 0;
  const vault = await loadContainer(z.env.DB, s.pubkey, "vault");
  for (let i = 0; i < n; i++) {
    if (await z.grantItem(s, itemId, { condition: 100 })) { packed++; continue; }
    if (z.hasRoom(vault, itemId, VAULT_CAP, "vault")) {
      const rowId = uuid();
      await insertLoot(z.env.DB, rowId, s.pubkey, itemId, null, 100);
      await setContainer(z.env.DB, rowId, "vault");
      vault.push({ rowId, itemId, serial: null, equipped: false, condition: 100 } as CarriedItem);
      banked++; continue;
    }
    const floor = z.ground.get(s.roomId) ?? [];
    floor.push(itemId); z.ground.set(s.roomId, floor); z.stampFresh(s.roomId, itemId); z.armStrayDecay(s.roomId);
    spilled++;
  }
  if (spilled) z.refreshRoomCtx(s.roomId);
  const what = n > 1 ? `${name} ×${n}` : name;
  if (!banked && !spilled) return `${verb} ${what}. It is in your pack.`;
  if (!spilled) return packed ? `${verb} ${what}. What your pack would not take is in the vault.` : `${verb} ${what}, and it goes in the vault for you.`;
  return `${verb} ${what}. Pack and vault are full, and the rest is on the stones at your feet.`;
}

// ---- WHAT THE BOARD SHOWS, IN TEXT AND IN THE WINDOW ----------------------------------------
export function boardLines(z: ZoneDO, s: Session): string[] {
  const done = new Set(z.jobDone.get(s.pubkey) ?? []);
  const lines = z.jobBoard.map((j, i) => `  ${i + 1}. ${jobLine(z, j)} ${pips(j.diff)} Pays: ${payWord(j)}.${done.has(j.id) ? " (taken)" : ""}`);
  return lines.length ? ["Work the keeper wants done:", ...lines] : ["The keeper has no work posted just now."];
}
/** The notes you hold, in the pack and (at a gate) the lockbox. */
async function heldNotes(z: ZoneDO, s: Session, box: boolean): Promise<[CarriedItem, TakenJob][]> {
  return liveNotes(z, box ? (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) : s.items);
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
  const done = new Set(z.jobDone.get(s.pubkey) ?? []);
  const held = await heldNotes(z, s, true);
  const t = held[0]?.[1];
  return {
    jobs: z.jobBoard.map((j) => ({ id: j.id, line: jobLine(z, j), diff: j.diff, pay: payWord(j), done: done.has(j.id), mine: held.some(([, h]) => h.job.id === j.id) })),
    mine: t ? { id: t.job.id, line: jobLine(z, t.job), progress: progressLine(z, t), pay: payWord(t.job) } : null,
  };
}

/** `read note`: the keeper's words, and how far along the work is. */
export async function readNote(z: ZoneDO, s: Session, arg: string): Promise<boolean> {
  if (!arg) return false;
  let item = z.findCarried(s, arg);
  if (!item && z.outOfWorld(s)) item = z.findCarried({ ...s, items: (await heldRows(z, s, JOB_NOTE)).map((r) => r.item) }, arg);
  if (item?.itemId !== JOB_NOTE) return false;
  const t = item.journalId ? z.jobsTaken.get(item.journalId) : undefined;
  z.send(s, t ? `In the keeper's hand: ${noteLine(z, t)}` : "In the keeper's hand, but the work on it has lapsed. He will only burn it now.");
  return true;
}

// ---- THE TYPED COMMAND ---------------------------------------------------------------------
/** `job` anywhere says what you are doing; at a gate that serves you it is the board. */
export async function cmdJob(z: ZoneDO, s: Session, arg: string, atBoard: boolean): Promise<string> {
  const a = arg.trim();
  const m = /^(take|accept|do)\s+(.+)$/i.exec(a);
  if (/^(drop|abandon|quit|give up)$/i.test(a)) return drop(z, s);
  if (!atBoard) {
    const mine = await mineLines(z, s);
    return mine.length ? mine.join("\n") : "You are not carrying a note of his. The keeper posts work at the gates.";
  }
  if (m) {
    const job = findJob(z, m[2]);
    if (!job) return "That isn't on the board. 'job' shows what he wants done.";
    return take(z, s, job);
  }
  const h = /^(hand in|handin|turn in|deliver|done|finish|claim)\s*(.*)$/i.exec(a);
  if (h) return handIn(z, s);
  return [...boardLines(z, s), ...(await mineLines(z, s, true)), "'job take <number>' takes one on; 'job hand in' settles it at a gate; 'job drop' lets it go."].join("\n");
}

export const _test = { MAKERS, nearestGate, condHolds, DAY_MS };
