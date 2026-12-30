// WHAT THE SKY AND THE GROUND ARE DOING MAKES WORK (rome, 2026-12-29). A board was written
// out of what lived on a country's ground and what lay on it, and took next to no notice of
// what was happening there. These go up on top of a board while a thing is so, and come down
// when it is not:
//   fever          its ground's gates want rats put down; the gates round about send clean linen
//   blood moon     so many things that hunt, put down while the moon is red
//   the rut        a stag, while they are roaring
//   the eel run    eels, on the one night they run
//   hard cold      Unthank wants wood in before dark (the reeve)
//   fog            one of Unthank has not come in off the road (late-home.ts, the alewife)
// The wind's work is on a farm, and is the farmer's to give (hurdles.ts, farm-work.ts).
//
// A note already written outlives its posting, as any note does, but for the two with an end
// to them (Job.until) and the one who is found by somebody else, or comes in.
import type { ZoneDO } from "./zone";
import type { Board, Job, TakenJob } from "./jobs";
import { DAY_CYCLE_MS, JOB_FORT_REGIONS, JOB_KILLER_WEIGHT, JOB_REGION_DANGER, JOB_REGION_WORD, JOB_WANTS } from "./zone-data";
import { isBloodMoon, isNight } from "./zone-util";
import * as events from "./events";
import * as jobs from "./jobs";
import * as lateHome from "./late-home";
import * as town from "./town";

const GREEN = "the-town-green", MIN = 60_000;
const RATS = ["rat", "fleet-rat"], STAG = "wood-stag";
const LINEN_FROM = 10, LINEN_TO = 45; // rooms between the gate that sends it and the one that wants it
/** The end of this day of the world, and of the night after it. */
const nightfall = (now: number): number => now - (now % DAY_CYCLE_MS) + DAY_CYCLE_MS / 2, morning = (now: number): number => now - (now % DAY_CYCLE_MS) + DAY_CYCLE_MS;
const WOOD_N = 4;
/** What a red moon's work pays, by how hard it is. */
const RED_PAY: [string, number][][] = [
  [["iron", 2], ["smoked-haunch", 2]],
  [["wardens-key", 1], ["smoked-haunch", 2]],
  [["wardens-key", 1], ["grave-pearl", 1], ["smoked-haunch", 3]],
  [["wardens-key", 1], ["grave-pearl", 2], ["smoked-haunch", 4]],
];
const regionOf = (z: ZoneDO, gate?: string): string => (gate && z.world!.rooms.get(gate)?.region) || "";
const coldOn = (z: ZoneDO): boolean => events.wxPhase(z, "cold", GREEN) === "active";
const feverOn = (z: ZoneDO, region: string): boolean => events.feverPhase(z, region) === "active";

interface Want { ev: string; make: () => Omit<Job, "id" | "ev"> | null; still?: (j: Job) => boolean } // still: one that is up already is as true as it was
/** What there is to want at this board just now. Asked at every look, so each is a word of the sky's and no more. */
function wanted(z: ZoneDO, key: string, now: number): Want[] {
  const out: Want[] = [];
  if (key === "at:the-reeve") {
    const until = nightfall(now);
    if (!isNight(now) && until - now > 20 * MIN && coldOn(z) && town.room(z, "wood") >= WOOD_N) out.push({ ev: "cold", make: () => ({
      by: "the-reeve", kind: "gather", region: "north", target: "split-wood", n: WOOD_N, say: "four bundles of split wood brought in before dark", until,
      pay: "goods", goods: [["wardens-key", 1], ["smoked-haunch", 2]], diff: 2, why: "It is freezing hard, and every fire in the town is eating wood." }) });
  }
  if (key === "at:the-alewife") {
    const late = lateHome.wanted(z, now);
    if (late) out.push({ ev: "late", make: () => ({ by: "the-alewife", kind: "witness", region: "north", who: late.who, say: late.say, pay: "goods", goods: [["iron", 2], ["smoked-haunch", 2]], diff: 2 }) });
  }
  if (!JOB_REGION_WORD[key]) return out;
  const w = JOB_WANTS[0]!, where = jobs.inRegion(key), danger = JOB_REGION_DANGER[key] ?? 0;
  if (feverOn(z, key)) out.push({ ev: "fever", make: () => {
    const region = key === "wood" ? "den" : key, there = region === "den" ? "at Assart End" : where; // the wood is under the village's fever, and has no rats of its own
    let alive = 0;
    for (const c of z.creatures.values()) if (c.hp > 0 && RATS.includes(c.templateId) && z.regionOf(c.roomId) === region) alive++;
    const n = Math.min(6, Math.floor(alive / 2));
    return n < 2 ? null : { by: w.id, kind: "cull", region, any: RATS, n, say: `He wants ${jobs.COUNT[n]} rats put down ${there}.`, why: "There is fever on that ground, and the rats are thick wherever it is.",
      pay: "goods", goods: [["bloodroot-poultice", 2], ["iron", 1], ["smoked-haunch", 2]], diff: 2 };
  } });
  else {
    // linen, to the nearest gate of a ground that has it; from a gate of this one
    if (["wood", "crossing", "mountain", "out"].some((r) => feverOn(z, r))) out.push({ ev: "linen", still: (j) => feverOn(z, regionOf(z, j.to)) && [j.from, j.to].every((g) => (z.works.get(g!) ?? 0) <= Date.now()), make: () => {
      let best: { from: string; to: string; d: number } | null = null;
      const all = jobs.gates(z), of = (g: string): string => regionOf(z, g);
      for (const from of all) if (of(from) === key) for (const to of all) {
        if (!feverOn(z, of(to))) continue;
        const d = z.roomDist(from, to);
        if (d >= LINEN_FROM && d <= LINEN_TO && (!best || d < best.d)) best = { from, to, d };
      }
      return best && { by: w.id, kind: "carry", region: key, from: best.from, to: best.to, why: "It is clean linen. There is fever there, and they are down to tearing up shirts.",
        pay: "kit", diff: jobs.walkDiff(jobs.distTier(best.d) - 1 + danger) };
    } });
  }
  if (isBloodMoon(now) && morning(now) - now > 20 * MIN) out.push({ ev: "blood", make: () => {
    const kinds = jobs.kindsOf(z, key, w).filter((k) => jobs.weightOf(k.t) >= JOB_KILLER_WEIGHT), alive = kinds.reduce((a, k) => a + k.alive, 0);
    if (!alive) return null;
    const n = alive >= 6 ? 3 : 2, names = kinds.map((k) => jobs.namesOf(z, k.id)), each = kinds.reduce((a, k) => a + jobs.weightOf(k.t) * k.alive, 0) / alive;
    const diff = jobs.rate(1, each * n, n);
    return { by: w.id, kind: "cull", region: key, any: kinds.map((k) => k.id), n, cond: "blood-moon", until: morning(now), diff,
      say: `The moon is red. He wants ${jobs.COUNT[n]} ${names.length > 1 ? `of what hunts ${where} put down before it sets, any mix of ${jobs.listed(names)}` : `${names[0]} put down ${where} before it sets`}.`,
      pay: "goods", goods: RED_PAY[Math.min(diff, RED_PAY.length) - 1]! };
  } });
  if (key === "wood" && events.phaseOf(z, "rut") === "active") out.push({ ev: "rut", make: () => {
    const up = [...z.creatures.values()].some((c) => c.hp > 0 && c.templateId === STAG && z.regionOf(c.roomId) === key);
    return up ? { by: w.id, kind: "cull", region: key, any: [STAG], n: 1, say: "He wants a wood stag put down in the wood.", why: "They are roaring, all of them, and nobody at the gate has slept.",
      pay: "goods", goods: [["iron", 2], ["smoked-haunch", 2]], diff: 3 } : null;
  } });
  if (key === "crossing" && events.eelRunOn(z, "the-ferry-house")) out.push({ ev: "eels", make: () => ({ by: w.id, kind: "gather", region: key, target: "pale-eel", n: 4, say: "four pale eels", why: "There is no moon, and tonight they run.",
    pay: "goods", goods: [["strongbox-key", 1], ["dried-meat", 2]], diff: 2 }) });
  return out;
}

// ONCE EACH, WHILE IT LASTS. A board is written afresh every hour or two, and what is happening goes on for
// longer than that: it went up again as if nobody had done it. Who has taken which, till it is over.
const TAKEN = "eventjobs";
const taken = (z: ZoneDO): Record<string, string[]> => { try { return (JSON.parse(z.events.get(TAKEN)?.data ?? "null") as Record<string, string[]> | null) ?? {}; } catch { return {}; } };
function keep(z: ZoneDO, all: Record<string, string[]>): void {
  if (Object.keys(all).length) z.events.set(TAKEN, { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(all) }); else z.events.delete(TAKEN);
  z.markSimDirty();
}
/** Whose board it was off, which work, and for linen, where to. */
const tag = (z: ZoneDO, key: string, j: Omit<Job, "id">): string => `${key}|${j.ev}|${j.ev === "linen" ? regionOf(z, j.to) : ""}`;
export function took(z: ZoneDO, job: Job, who: string): void {
  if (!job.ev) return;
  const key = [...z.jobBoards].find(([, b]) => b.jobs.some((j) => j.id === job.id))?.[0];
  if (!key) return;
  const all = taken(z), t = tag(z, key, job);
  if (!all[t]?.includes(who)) keep(z, { ...all, [t]: [...(all[t] ?? []), who] });
}
function forget(z: ZoneDO, now: number): void {
  if (!z.events.has(TAKEN)) return;
  const all = taken(z), left = Object.entries(all).filter(([t]) => {
    const [key, ev, to] = t.split("|") as [string, string, string];
    // the cold goes on over a night when no wood is asked for, and over a store that is full: it is the one cold
    return ev === "cold" ? coldOn(z) : ev === "linen" ? feverOn(z, to) : ev === "fever" ? feverOn(z, key) : ev === "blood" ? isBloodMoon(now) : wanted(z, key, now).some((w) => w.ev === ev);
  });
  if (left.length !== Object.keys(all).length) keep(z, Object.fromEntries(left));
}

/** The board as it was written, with what is wanted because of what is happening. The jobs again if they changed. */
export function sync(z: ZoneDO, key: string, b: Board, now: number): Job[] | undefined {
  if (!z.events || JOB_FORT_REGIONS.has(key)) return undefined;
  const want = wanted(z, key, now);
  let list = b.jobs.filter((j) => !j.ev || want.some((w) => w.ev === j.ev && (!w.still || w.still(j)))), changed = list.length !== b.jobs.length;
  for (const w of want) {
    if (list.some((j) => j.ev === w.ev)) continue;
    const made = w.make();
    if (!made) continue;
    if (w.ev === "cold") list = list.filter((j) => j.target !== made.target); // not the same wood asked for twice, for less
    const up: Job = { id: jobs.newId(z), ev: w.ev, ...made };
    list.push(up);
    for (const who of taken(z)[tag(z, key, up)] ?? []) b.done[who] = [...(b.done[who] ?? []), up.id];
    changed = true;
  }
  if (!changed) return undefined;
  b.jobs = list.sort((x, y) => x.diff - y.diff);
  z.markSimDirty();
  return b.jobs;
}

const ENDS: Record<string, string> = {
  cold: "It has got dark, and what wood there was to come has come. The reeve's note is only paper now.",
  blood: "The moon has gone down, and nothing you kill now will count. The keeper's note is only paper now.",
};
/** Work with an end to it, when that has come. What was done in time is paid whenever it is handed in. */
export function tick(z: ZoneDO, now: number): void {
  if (!z.events) return;
  for (const [id, t] of z.jobsTaken) {
    if (!t.job.until || now < t.job.until || t.settling || (t.job.kind === "cull" && (t.count ?? 0) >= (t.job.n ?? 1))) continue;
    lapse(z, id, t, ENDS[t.job.ev ?? ""]);
  }
  forget(z, now);
  lateHome.tick(z, now);
}
/** A note there is no more to be done about, and whoever has it on them told. */
export function lapse(z: ZoneDO, id: string, t: TakenJob, line?: string): void {
  if (t.settling) return;
  jobs.closeNote(z, id);
  const s = [...z.sessions.values()].find((x) => x.items.some((c) => c.journalId === id));
  if (!s || z.outOfWorld(s)) return;
  if (line) z.send(s, line);
  z.sendCtx(s);
}
