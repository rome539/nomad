// THE HUNT IS UP (2026-12-23; new-countries-plan.md, "Events"). By day, now and then:
//   mustering  the horn goes, and every beater there is leaves his walk for the far side of
//              the forest and stands in one long line across it
//   sweeping   they come through the whole of it, all in step, knocking. What can run runs
//              ahead of them, and so does the tall stag
//   running    he breaks out at the Road Beeches and goes the length of the open road, by
//              everybody on it, to the downs
//   abroad     he is on the downs, where there is nothing to stand behind. He runs from you
//              there too, until he has no more running in him, and then he turns round
//   home       it is over, and he goes back the way he came
// No beater ever leaves the trees. The deaths of all of them end it, and so does his.
import type { ZoneDO } from "./zone";
import type { Creature, EventState } from "./zone-types";
import { randInt } from "./rng";
import { halfFrac, isNight } from "./zone-util";
import { BEATERS, DOWN_ROOMS, FOREST_ROOMS, HUNTSMAN, LAIR_ROOMS, STAG } from "./places-life";
import { LAKE_ROOMS } from "./works-life";
import { drive, knocks } from "./huntsman";
import { AFTERMATH_MS, arc, feedRooms, NEVER, nextTime, over, phase, TELEGRAPH_MS } from "./arcs";
import { fightIn, free, kin, people, rush, stepNear, tellRoom, turnOn, waysOut } from "./wild-step";

const NORTH = new Set(["north"]), BEATER = new Set(BEATERS);
export const GAP = "the-road-beeches";             // where the forest comes nearest to the way to the downs
export const FEWEST = 3;                             // beaters it takes to make a line
const START = 20, LAST = 4;                          // rows from the gap: where they form, and where they stop
const MUSTER_MS = 3 * 60_000, WALK_MS = 5_000;
const ROW_MS = 18_000, WAIT_MS = 30_000;             // one row on; the longest they wait for a man
const AHEAD = 4;                                      // rows he keeps between himself and them
const STRIDE_MS: [number, number] = [5_000, 7_500];
const STAND_MS: [number, number] = [25_000, 50_000]; // on the downs with nobody by
const SEES_MS = 2_500, BREATH_MS = 90_000;
export const LEGS = 4;                                // runs from people he has in him, out there
export const ABROAD_MS = 20 * 60_000;
const BAY_MS = 4_000;
const MOST_MS = 60 * 60_000;                          // never longer than this, whatever happens to it

type Leg = "muster" | "sweep" | "run" | "abroad" | "home";
interface Hunt { leg: Leg; since: number; row: number; rowAt: number; walkAt: number; stepAt: number; legs: number; breathAt: number; seenAt?: number; bayAt?: number }
const read = (st: EventState): Hunt => JSON.parse(st.data ?? "null") as Hunt;
export const hunting = (z: ZoneDO): boolean => phase(z, "bighunt") === "active";
/** The beaters have been called off their own walks. */
export const linesOut = (z: ZoneDO): boolean => { const st = z.events?.get("bighunt"); return st?.phase === "active" && !!st.data && ["muster", "sweep"].includes(read(st).leg); };

// ---- the ground it goes over ----------------------------------------------------------------
type Map_ = { rows: Map<string, number>; road: string[] };
const maps = new WeakMap<object, Map_>();
/** How many rooms each part of the forest is from the gap, and the way from the gap to the downs. */
export function ground(z: ZoneDO): Map_ {
  const w = z.world!;
  let m = maps.get(w.exits);
  if (m) return m;
  const rows = new Map([[GAP, 0]]), q = [GAP];
  for (const r of q) for (const to of waysOut(z, r)) if (FOREST_ROOMS.has(to) && !rows.has(to)) { rows.set(to, rows.get(r)! + 1); q.push(to); }
  const from = new Map<string, string | null>([[GAP, null]]), p = [GAP], road: string[] = [];
  for (const r of p) {
    if (DOWN_ROOMS.has(r)) { for (let x: string | null | undefined = r; x; x = from.get(x)) road.unshift(x); break; }
    for (const to of waysOut(z, r)) if (!from.has(to) && !FOREST_ROOMS.has(to) && !LAKE_ROOMS.has(to)) { from.set(to, r); p.push(to); }
  }
  m = { rows, road };
  maps.set(w.exits, m);
  return m;
}
const beaters = (z: ZoneDO): Creature[] => kin(z, BEATER).sort((a, b) => (a.id < b.id ? -1 : 1));
const stag = (z: ZoneDO): Creature | undefined => kin(z, STAG)[0];
/** Where each man stands when the line is at this row. */
export function posts(z: ZoneDO, row: number, men: number): string[] {
  const g = ground(z), here = [...g.rows].filter(([, n]) => n === row).map(([r]) => r).sort();
  return here.length ? Array.from({ length: men }, (_, i) => here[Math.floor((i * here.length) / men)]!) : [];
}

// ---- the arc -----------------------------------------------------------------------------------
const morning = (now: number): boolean => !isNight(now) && halfFrac(now) < 0.5;
export async function tick(z: ZoneDO, now: number): Promise<void> {
  const st = arc(z, "bighunt");
  if (st.phase === "idle") {
    if (now < st.until) return;
    if (!z.world?.rooms.has(GAP) || !ground(z).road.length || !stag(z) || beaters(z).length < FEWEST) { st.until = NEVER; return; }
    if (!morning(now)) { st.until = nextTime(now, morning); return; }
    const s = stag(z)!;
    if (s.target || !FOREST_ROOMS.has(s.roomId)) { st.until = now + TELEGRAPH_MS; return; }
    st.phase = "telegraph";
    st.until = now + TELEGRAPH_MS;
    z.roomFeedBands(NORTH, "Away in the hunting forest a horn goes: three long, and one short. Then another one answers it, from the other side.", "evt");
    for (const c of z.creatures.values()) if (c.templateId === HUNTSMAN && c.hp > 0) z.roomFeed(c.roomId, "The Huntsman lowers the horn, and waits for the others to have heard it.", undefined, false);
    return;
  }
  if (st.phase === "telegraph") {
    if (now < st.until) return;
    st.phase = "active";
    st.until = now + MOST_MS;
    keep(z, st, { leg: "muster", since: now, row: START, rowAt: now, walkAt: 0, stepAt: 0, legs: LEGS, breathAt: now });
    feedRooms(z, FOREST_ROOMS, "Men are going by between the trees on both sides, not talking, all toward the far end of the forest.");
    return;
  }
  if (st.phase === "aftermath") { if (now >= st.until) over(st); return; }
  const h = read(st), s = stag(z);
  if (!h) return over(st);
  if (!s) return ends(z, st, now, "Somewhere a horn starts to blow for a long time on one note, and the hunt is over.");
  if (h.leg !== "home" && now >= st.until) h.leg = "home";
  const was = JSON.stringify(h);
  if (h.leg === "muster" || h.leg === "sweep") await line(z, h, now);
  if (h.leg === "sweep") ahead(z, h, s, now);
  else if (h.leg === "run") along(z, h, s, now);
  else if (h.leg === "abroad") abroad(z, h, s, now);
  else if (h.leg === "home" && await homeward(z, h, s, now)) return ends(z, st, now, "Over in the forest a horn goes twice, and not very loud. They have stopped for the day.");
  if (JSON.stringify(h) !== was) keep(z, st, h);
}
function keep(z: ZoneDO, st: EventState, h: Hunt): void { st.data = JSON.stringify(h); z.markSimDirty(); }
function ends(z: ZoneDO, st: EventState, now: number, line: string): void {
  st.phase = "aftermath";
  st.until = now + AFTERMATH_MS;
  st.data = undefined;
  z.roomFeedBands(NORTH, line, "evt");
  z.markSimDirty();
}

// ---- the line -----------------------------------------------------------------------------------
async function line(z: ZoneDO, h: Hunt, now: number): Promise<void> {
  const men = beaters(z);
  if (!men.length) { h.leg = "home"; return; } // nobody left to knock on anything
  const at = posts(z, h.row, men.length);
  if (now >= h.walkAt) {
    h.walkAt = now + WALK_MS;
    for (const [i, c] of men.entries()) if (free(c) && c.roomId !== at[i]) await stepNear(z, c, at[i]!, now);
  }
  const there = men.every((c, i) => c.roomId === at[i] || !free(c));
  if (h.leg === "muster") {
    if (!there && now - h.rowAt < MUSTER_MS) return;
    h.leg = "sweep";
    h.rowAt = now;
    feedRooms(z, FOREST_ROOMS, "Right across the back of the forest, from one side to the other, wood knocks on wood three times.");
    return;
  }
  if (now - h.rowAt < ROW_MS || (!there && now - h.rowAt < WAIT_MS)) return;
  if (h.row <= LAST) return; // they stand, and let him go
  const rows = ground(z).rows, on = (r: string): string | undefined => waysOut(z, r).find((x) => rows.get(x) === rows.get(r)! - 1);
  for (const r of new Set(men.filter(free).map((c) => c.roomId))) {
    z.roomFeed(r, "The beaters knock on the trees, all together, three times, and walk on. You can hear the same three knocks going away on either side.", undefined, false);
    z.roomSound(r, "Wood knocks on wood {dir}, three times, in more places than one.", undefined, undefined, false, { mob: "beater", act: "impact" });
    knocks(z, r);
  }
  h.row--;
  h.rowAt = now;
  h.walkAt = 0;
  // Half of what is in front of them lets them go by. The rest runs.
  for (const [r, n] of rows) if (n === h.row && n > LAST) { const to = on(r); if (to) drive(z, r, to, now, 0.5); }
}

// ---- the stag --------------------------------------------------------------------------------------
function hooves(z: ZoneDO, s: Creature, to: string, now: number, seen: string): void {
  const from = s.roomId, dir = z.world!.exits.get(from)?.find((e) => e.to_room === to)?.dir;
  tellRoom(z, from, `The tall stag goes${dir ? ` ${dir}` : ""}, at a run.`, `Something very big goes by at a run${dir ? `, ${dir}` : ""}.`);
  rush(z, s, to, now);
  tellRoom(z, to, seen, "Hooves come up out of the dark, very fast, and go round you.");
  z.roomSound(to, "Hooves go by {dir}, one animal, very big, and going hard.", from, undefined, true, { mob: STAG, act: "flee" });
  z.markSimDirty();
}
/** Through the forest, always so far in front of them, and out at the end of it. */
function ahead(z: ZoneDO, h: Hunt, s: Creature, now: number): void {
  if (!free(s)) { if (s.asleep) s.asleep = false; return; }
  const g = ground(z), row = g.rows.get(s.roomId);
  if (now < h.stepAt || (row !== undefined && row > 0 && h.row - row >= AHEAD && h.row > LAST)) return;
  h.stepAt = now + randInt(...STRIDE_MS);
  if (!row) { // at the gap, or somewhere outside it already
    h.leg = "run";
    h.since = now;
    feedRooms(z, FOREST_ROOMS, "The knocking stops. All down the line somebody is shouting, and then everybody is.");
    z.roomFeedBands(NORTH, "The tall stag has broken out of the forest, and is going up the open road.", "evt");
    return;
  }
  const near = waysOut(z, s.roomId).filter((r) => g.rows.get(r) === row - 1);
  const to = near.find((r) => !people(z, r).length) ?? near[0];
  if (to) hooves(z, s, to, now, "The tall stag comes through between the trunks at a run, with his head laid back, and does not so much as look at you.");
}
function along(z: ZoneDO, h: Hunt, s: Creature, now: number): void {
  if (!free(s)) { if (s.asleep) s.asleep = false; return; }
  if (now < h.stepAt) return;
  h.stepAt = now + randInt(...STRIDE_MS);
  const road = ground(z).road, i = road.indexOf(s.roomId);
  if (DOWN_ROOMS.has(s.roomId)) {
    h.leg = "abroad";
    h.since = h.breathAt = now;
    h.legs = LEGS;
    h.stepAt = now + randInt(...STAND_MS);
    feedRooms(z, DOWN_ROOMS, "A stag has come up onto the downs, the biggest anybody has ever seen, and there is not a tree for him to stand behind.");
    return;
  }
  const to = i >= 0 ? road[i + 1] : road[0]; // led off it: he makes for the start of it again
  if (to) hooves(z, s, to, now, "The tall stag comes up at a dead run, blowing, and checks, and looks for the way on.");
}
/** Out where he can be seen from a mile away. */
function abroad(z: ZoneDO, h: Hunt, s: Creature, now: number): void {
  if (now - h.since >= ABROAD_MS && !s.target) { h.leg = "home"; h.stepAt = 0; return; }
  if (!free(s)) { if (s.asleep) s.asleep = false; h.bayAt = h.seenAt = undefined; return; }
  if (h.legs < LEGS && now - h.breathAt >= BREATH_MS) { h.legs++; h.breathAt = now; }
  const here = people(z, s.roomId), open = waysOut(z, s.roomId).filter((r) => DOWN_ROOMS.has(r) && !LAIR_ROOMS.has(r));
  if (!here.length) {
    h.bayAt = h.seenAt = undefined;
    if (now < h.stepAt && !fightIn(z, s.roomId)) return;
    h.stepAt = now + randInt(...STAND_MS);
    const to = open.filter((r) => !people(z, r).length);
    if (to.length) hooves(z, s, to[randInt(0, to.length - 1)]!, now, "The tall stag comes over the turf and stands, with his sides going in and out.");
    return;
  }
  if (h.seenAt === undefined) {
    h.seenAt = now;
    tellRoom(z, s.roomId, h.legs > 0 ? "The tall stag swings round to face you. There is foam down his neck. He is getting ready to go." : "The tall stag swings round to face you. His legs are shaking.", "Close by, something very big is blowing like a bellows, and it has turned toward you.");
    return;
  }
  if (now - h.seenAt < SEES_MS) return;
  const to = open.filter((r) => !people(z, r).length);
  if (h.legs > 0 && to.length) {
    h.legs--;
    h.breathAt = now;
    h.seenAt = undefined;
    h.stepAt = now + randInt(...STAND_MS);
    return hooves(z, s, to[randInt(0, to.length - 1)]!, now, "The tall stag comes over the turf and stands, with his sides going in and out.");
  }
  if (h.bayAt === undefined) {
    h.bayAt = now + BAY_MS;
    tellRoom(z, s.roomId, "He does not run. He looks at the whole width of the downs, and then at you, and puts his head down.", "It does not run. It blows, hard, through its nose, and a hoof scrapes.");
    z.fxPose(s.roomId, s.templateId, "stand-at-bay", s.id);
    return;
  }
  if (now < h.bayAt) return;
  h.bayAt = h.seenAt = undefined;
  turnOn(z, s, here[0]!, "The tall stag comes, because he has run as far as there is.", `The tall stag goes for ${here[0]!.name}.`, "Hooves, and then a great deal of breath, coming at you.");
}
/** Back the way he came. True when there are trees round him again. */
async function homeward(z: ZoneDO, h: Hunt, s: Creature, now: number): Promise<boolean> {
  if (FOREST_ROOMS.has(s.roomId)) return true;
  if (!free(s)) { if (s.asleep) s.asleep = false; return false; }
  if (now < h.stepAt) return false;
  h.stepAt = now + randInt(...STRIDE_MS);
  const road = ground(z).road, i = road.indexOf(s.roomId);
  if (i > 0) hooves(z, s, road[i - 1]!, now, "The tall stag goes by at a trot, the other way, with his head low. He is going home.");
  else await stepNear(z, s, DOWN_ROOMS.has(s.roomId) ? road.at(-1)! : GAP, now);
  return FOREST_ROOMS.has(s.roomId);
}
/** Once they are knocking, he is this file's and not stag.ts's. */
export const hasStag = (z: ZoneDO): boolean => { const st = z.events?.get("bighunt"); return st?.phase === "active" && !!st.data && read(st).leg !== "muster"; };

// ---- what is said of it ---------------------------------------------------------------------------
export function clause(z: ZoneDO, room: string): string {
  const st = z.events?.get("bighunt");
  if (st?.phase === "telegraph") return FOREST_ROOMS.has(room) ? " Horns are answering one another, a long way apart." : "";
  if (st?.phase !== "active" || !st.data) return "";
  const { leg } = read(st);
  if (FOREST_ROOMS.has(room)) return leg === "muster" ? " Men are going by among the trees, all one way." : leg === "sweep" ? " They are knocking on the trees, in a line from one side of the forest to the other." : "";
  return DOWN_ROOMS.has(room) && leg === "abroad" ? " Somewhere up here the tall stag is out in the open." : "";
}
export const news = (z: ZoneDO): string | null => hunting(z) ? "\"They've got the old stag up,\" says the reeve. \"He'll come out on the road. He'll go for the downs, they always do. I should stand well in.\"" : null;
