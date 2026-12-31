// THE CAVE'S CREATURES AT WORK ON THE CAVE (rome, 2026-11-28). Two jobs that
// change the ways through it, kept together because both are ways, both are
// saved on one event row (as the falls are, cave-shift.ts) and both are put
// back over the map after a deploy.
//
// SILK. A cave spider spins the doorways of the room it is in, one at a time.
// Anything small that walks into silk is caught in it and dies there, a body for
// the spiders and the scavengers. Anything bigger tears through, and the silk is
// gone. A wanderer is held a moment tearing free, or burns through with a light
// and does not stop. Silk no spider has tended for SILK_ROT_MS falls in rags.
//
// CRAWLS. "They live packed together in the burrows they dig." Where
// CRAWL_GRUBBETS grubbets pack into one room, they may dig a crawl into the room
// next door on the map that has no way to it: the same level if there is one,
// or up or down through the floor. Only small things and wanderers fit through
// it. A crawl no grubbet has been at, either end, for CRAWL_FALLS_MS falls in.
import { parseCaveWork, type Work, type Crawl } from "./cave-work-data";
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { chance, pick } from "./rng";
import { SMALL_PREY } from "./zone-data";
import { preyFalls } from "./ai";
import { closedWays, blockedWays, floodShut, type Blocked } from "./cave-shift";

export const WORK_CHECK_MS = 60_000;
export const SPIDERS = new Set(["cave-spider", "giant-cave-spider"]);
export const SPIN_ODDS = 1 / 30;              // per look, per spider at rest: about one doorway every half hour
export const SILK_CAP = 16;                   // doorways silked in the whole cave, at most
export const SILK_ROT_MS = 2 * 3_600_000;
export const GRUBBETS = new Set(["grubbet", "the-bloated-grubbet"]);
export const CRAWL_GRUBBETS = 4;            // a colony of four, well under a full room (ROOM_HOLDS, by size)
export const DIG_ODDS = 1 / 60;               // per look, per packed room: about an hour of digging
export const CRAWL_CAP = 8;
export const CRAWL_FALLS_MS = 2 * 3_600_000;

const OPPOSITE: Record<string, string> = { north: "south", south: "north", east: "west", west: "east", up: "down", down: "up", northwest: "southeast", southeast: "northwest", northeast: "southwest", southwest: "northeast" };

function state(z: ZoneDO): Work | null {
  let st = z.events.get("cave-work");
  // "idle" on purpose, as cave-ways: an event in any other phase holds the world hot
  if (!st) { st = { phase: "idle", until: Number.MAX_SAFE_INTEGER }; z.events.set("cave-work", st); }
  const work = st.data == null ? { silk: [], crawls: [] } : parseCaveWork(st.data);
  if (work) st.phase = "idle";
  return work;
}
function save(z: ZoneDO, w: Work): void {
  z.events.get("cave-work")!.data = JSON.stringify(w);
}
function read(z: ZoneDO): Work | null {
  const data = z.events?.get("cave-work")?.data;
  return data == null ? null : parseCaveWork(data);
}

// Only observers share this parse. Restore and tick still own private copies.
const views = new WeakMap<ZoneDO, { data: string; work: Work | null }>();
function view(z: ZoneDO): Readonly<Work> | null {
  const data = z.events?.get("cave-work")?.data;
  if (data == null) return null;
  const prior = views.get(z);
  if (prior?.data === data) return prior.work;
  const work = parseCaveWork(data);
  views.set(z, { data, work });
  return work;
}

const same = (s: { a: string; b: string }, x: string, y: string) => (s.a === x && s.b === y) || (s.a === y && s.b === x);
const lineOf = (z: ZoneDO, id: string) => z.variantBase?.get(id) ?? id;
const small = (z: ZoneDO, c: Creature) => SMALL_PREY.has(c.templateId) || SMALL_PREY.has(lineOf(z, c.templateId));
function dirOf(z: ZoneDO, from: string, to: string): string {
  return (z.world!.exits.get(from) ?? []).find((e) => e.to_room === to)?.dir ?? "through";
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Whether the way between two rooms is open now. Silk on a way a fall or a slab
// has shut is behind it and is not seen (it read "across the way through").
const open = (z: ZoneDO, a: string, b: string) => (z.world!.exits.get(a) ?? []).some((e) => e.to_room === b);

// ---- THE CRAWLS ON THE MAP --------------------------------------------------
type Row = { room_id: string; dir: string; to_room: string; key_item: string | null; crawl?: boolean };
function openCrawl(z: ZoneDO, c: Crawl): boolean {
  let changed = false;
  for (const [x, y, d] of [[c.a, c.b, c.dir], [c.b, c.a, c.back ?? OPPOSITE[c.dir]]] as const) {
    const list = (z.world!.exits.get(x) ?? []) as Row[];
    if (list.some((e) => e.to_room === y || e.dir === d)) continue;
    list.push({ room_id: x, dir: d, to_room: y, key_item: null, crawl: true });
    z.world!.exits.set(x, list as never);
    changed = true;
  }
  if (changed) z.noteExitsChanged();
  return changed;
}
function shutCrawl(z: ZoneDO, c: Crawl): void {
  let changed = false;
  for (const [x, y] of [[c.a, c.b], [c.b, c.a]]) {
    const list = (z.world!.exits.get(x) ?? []) as Row[];
    const keep = list.filter((e) => !(e.crawl && e.to_room === y));
    if (keep.length !== list.length) { z.world!.exits.set(x, keep as never); changed = true; }
  }
  if (changed) z.noteExitsChanged();
}

/** The room next door with no way to it: the same level first, then up or down. */
function crawlFrom(z: ZoneDO, roomId: string, w: Work): Crawl | null {
  const world = z.world!;
  const here = world.rooms.get(roomId) as { map_x?: number | null; map_y?: number | null; map_z?: number } | undefined;
  if (!here || here.map_x == null || here.map_y == null) return null;
  const used = new Set((world.exits.get(roomId) ?? []).map((e) => e.dir));
  const linked = new Set((world.exits.get(roomId) ?? []).map((e) => e.to_room));
  // NOT THROUGH A FALL OR A SLAB (2026-11-30): a shut passage is off the map
  // while it is shut, so it looked like rooms with no way between them, and a
  // crawl dug there kept the real passage from coming back when it cleared.
  const shut = closedWays(z);
  const flat: Crawl[] = [], deep: Crawl[] = [];
  for (const [id, r] of world.rooms) {
    if (id === roomId || linked.has(id) || shut.has(roomId + ">" + id) || z.regionOf(id) !== "cave") continue;
    const o = r as { map_x?: number | null; map_y?: number | null; map_z?: number };
    if (o.map_x == null || o.map_y == null) continue;
    const dx = o.map_x - here.map_x, dy = o.map_y - here.map_y, dz = (o.map_z ?? 0) - (here.map_z ?? 0);
    let dir: string | null = null;
    if (dz === 0 && Math.abs(dx) + Math.abs(dy) === 1) dir = dx === 1 ? "east" : dx === -1 ? "west" : dy === 1 ? "south" : "north";
    else if (dx === 0 && dy === 0 && Math.abs(dz) === 1) dir = dz === 1 ? "up" : "down";
    if (!dir || used.has(dir)) continue;
    if ((world.exits.get(id) ?? []).some((e) => e.dir === OPPOSITE[dir!])) continue;
    if (w.crawls.some((c) => same(c, roomId, id))) continue;
    (dz === 0 ? flat : deep).push({ a: roomId, b: id, dir, tended: 0 });
  }
  const list = flat.length ? flat : deep;
  return list.length ? pick(list) : null;
}

// ---- THE TICK -----------------------------------------------------------------
let lastLookAt = 0;

export function tick(z: ZoneDO, now: number): void {
  const world = z.world;
  if (!world || !world.rooms.has("the-silk-hall")) return; // a world without the cave
  const w = state(z);
  if (!w) return;
  const blocked = layCrawls(z, w);
  if (now - lastLookAt < WORK_CHECK_MS) { save(z, w); return; }
  lastLookAt = now;
  tickWork(z, w, now, blocked);
}

/** The crawls put back at load, before any command or room frame (2026-12-02), after
 *  cave-shift.restore has shut the falls and slabs they go round. Nothing rolled. */
export function restore(z: ZoneDO): void {
  if (!z.world || !z.world.rooms.has("the-silk-hall")) return;
  const w = read(z);
  if (!w) return;
  layCrawls(z, w);
  save(z, w);
}

/** THE CRAWLS ROUND A BLOCKED WAY (2026-12-02). The closures first (blockedWays puts
 *  them back after a restart), then the crawls: one round a way that has opened again
 *  goes with it; an older crawl lying across a blocked way is taken as its bypass
 *  rather than standing in for the doorway; one beside a doorway that is open again
 *  is only a second door, and goes. Then every crawl is laid on the map. */
function layCrawls(z: ZoneDO, w: Work): Blocked[] {
  const world = z.world!;
  const blocked = blockedWays(z);
  const blockOf = (c: { a: string; b: string }) => blocked.find((x) => same(x, c.a, c.b));
  const doorway = (c: { a: string; b: string }) => (world.exits.get(c.a) ?? []).some((e) => e.to_room === c.b && !(e as Row).crawl);
  for (const c of [...w.crawls]) {
    const bl = blockOf(c);
    if (bl) {
      if (!c.blocks) { shutCrawl(z, c); Object.assign(c, { dir: bl.a === c.a ? bl.dirA : bl.dirB, back: bl.a === c.a ? bl.dirB : bl.dirA, blocks: bl.kind }); }
    } else if (c.blocks || doorway(c)) {
      w.crawls = w.crawls.filter((x) => x !== c);
      shutCrawl(z, c);
      z.refreshRoomCtx(c.a); z.refreshRoomCtx(c.b);
    }
  }
  for (const c of w.crawls) openCrawl(z, c); // what a deploy took away, put back
  return blocked;
}

function tickWork(z: ZoneDO, w: Work, now: number, blocked: Blocked[]): void {
  const world = z.world!;

  // THE SILK: tended where a spider is, rotted where none has been, spun anew.
  for (const s of [...w.silk]) {
    const tended = [...z.creatures.values()].some((c) => SPIDERS.has(c.templateId) && c.hp > 0 && (c.roomId === s.a || c.roomId === s.b));
    if (tended) { s.tended = now; continue; }
    if (now - s.tended < SILK_ROT_MS) continue;
    w.silk = w.silk.filter((x) => x !== s);
    if (open(z, s.a, s.b)) z.roomFeed(s.a, `The silk across the way ${dirOf(z, s.a, s.b)} has gone grey and slack, and falls in rags.`, undefined, false);
    z.refreshRoomCtx(s.a); z.refreshRoomCtx(s.b);
  }
  // only a spider awake and free spins: not one asleep, nor one in a hunter's grip (2026-12-03)
  for (const c of z.creatures.values()) {
    if (!SPIDERS.has(c.templateId) || c.hp <= 0 || c.target || c.asleep || c.heldBy || w.silk.length >= SILK_CAP || !chance(SPIN_ODDS)) continue;
    const ways = (world.exits.get(c.roomId) ?? []).filter((e) => !e.key_item && !(e as Row).crawl
      && z.regionOf(e.to_room) === "cave" && !w.silk.some((s) => same(s, c.roomId, e.to_room)));
    if (!ways.length) continue;
    const e = pick(ways);
    w.silk.push({ a: c.roomId, b: e.to_room, tended: now });
    const name = world.mobTemplates.get(c.templateId)?.name ?? "a spider";
    z.roomFeed(c.roomId, `${cap(name)} works across the way ${e.dir}, back and forth, and leaves it strung wall to wall with grey silk.`, undefined, false);
    z.refreshRoomCtx(c.roomId); z.refreshRoomCtx(e.to_room);
  }

  // THE CRAWLS: tended where grubbets are, fallen in where none have been, dug anew.
  const packed = new Map<string, number>();
  for (const c of z.creatures.values()) if (GRUBBETS.has(c.templateId) && c.hp > 0) packed.set(c.roomId, (packed.get(c.roomId) ?? 0) + 1);
  for (const c of [...w.crawls]) {
    if (packed.has(c.a) || packed.has(c.b)) { c.tended = now; continue; }
    if (now - c.tended < CRAWL_FALLS_MS) continue;
    w.crawls = w.crawls.filter((x) => x !== c);
    shutCrawl(z, c);
    z.roomFeed(c.a, `The crawl ${c.dir} has fallen in, and there is only loose earth where it was.`, undefined, false);
    z.roomFeed(c.b, `The crawl ${c.back ?? OPPOSITE[c.dir]} has fallen in, and there is only loose earth where it was.`, undefined, false);
    z.refreshRoomCtx(c.a); z.refreshRoomCtx(c.b);
  }
  for (const [roomId, n] of [...packed].sort()) {
    if (n < CRAWL_GRUBBETS || w.crawls.length >= CRAWL_CAP || z.regionOf(roomId) !== "cave" || !chance(DIG_ODDS)) continue;
    // A FALL OR A SLAB BESIDE THE COLONY is dug round first: one crawl to a blocked
    // way, never into a room the water has shut (2026-12-02).
    const round = blocked.find((x) => (x.a === roomId || x.b === roomId) && !w.crawls.some((c) => same(c, x.a, x.b))
      && !floodShut(z, x.a) && !floodShut(z, x.b));
    const c: Crawl | null = round
      ? (round.a === roomId
        ? { a: round.a, b: round.b, dir: round.dirA, back: round.dirB, blocks: round.kind, tended: now }
        : { a: round.b, b: round.a, dir: round.dirB, back: round.dirA, blocks: round.kind, tended: now })
      : crawlFrom(z, roomId, w);
    if (!c) continue;
    c.tended = now;
    if (!openCrawl(z, c)) continue;
    w.crawls.push(c);
    const back = c.back ?? OPPOSITE[c.dir];
    if (c.blocks) {
      const through = c.blocks === "fall" ? "through the loose rock at the foot of the fall" : "round the edge of the slab";
      z.roomFeed(c.a, `The grubbets have dug ${through}: a low crawl opens ${c.dir}, the earth fresh round its mouth.`, undefined, false);
      z.roomFeed(c.b, `Earth spills, and a snout comes through: a low crawl has been dug ${through}, ${back}.`, undefined, false);
    } else {
      z.roomFeed(c.a, `The grubbets have dug through: a low crawl opens ${c.dir}, the earth fresh round its mouth.`, undefined, false);
      z.roomFeed(c.b, `Earth spills, and a snout comes through: a low crawl has been dug through ${back}.`, undefined, false);
    }
    z.refreshRoomCtx(c.a); z.refreshRoomCtx(c.b);
  }
  save(z, w);
}

// ---- WHAT THEY DO TO WHAT PASSES ---------------------------------------------

/** Whether this creature fits a crawl: only the small. */
export function fitsCrawl(z: ZoneDO, c: Creature): boolean { return small(z, c); }

/** A creature stepping into a silked way. True when it is caught and dies in it. */
export function silkCatches(z: ZoneDO, c: Creature, to: string, now: number): boolean {
  const w = view(z);
  if (!w?.silk.length) return false;
  const s = w.silk.find((x) => same(x, c.roomId, to));
  if (!s || SPIDERS.has(c.templateId)) return false;
  z.events.get("cave-work")!.phase = "idle";
  const torn = { ...w, silk: w.silk.filter((x) => !same(x, c.roomId, to)) };
  const name = z.world?.mobTemplates.get(c.templateId)?.name ?? "something";
  if (small(z, c) && c.hp > 0) {
    save(z, torn);
    z.roomFeed(c.roomId, `${cap(name)} goes into the silk across the way ${dirOf(z, c.roomId, to)} and is caught in it, and struggles, and then does not.`, undefined, false);
    const tmpl = z.world!.mobTemplates.get(c.templateId)!;
    preyFalls(z, c, tmpl, "cave-spider");
    void now;
    return true;
  }
  save(z, torn); // big enough to tear through
  z.roomFeed(c.roomId, `${cap(name)} tears through the silk across the way ${dirOf(z, c.roomId, to)} without slowing.`, undefined, false);
  return false;
}

/** A wanderer walking into a silked way. True when the silk holds them this step. */
export function silkStops(z: ZoneDO, session: Session, to: string, lit: boolean): boolean {
  const w = view(z);
  if (!w?.silk.length || !w.silk.some((x) => same(x, session.roomId, to))) return false;
  z.events.get("cave-work")!.phase = "idle";
  const torn = { ...w, silk: w.silk.filter((x) => !same(x, session.roomId, to)) };
  save(z, torn);
  z.refreshRoomCtx(session.roomId); z.refreshRoomCtx(to);
  if (lit) {
    z.send(session, "You put your light to the silk across the way and it shrivels back from the flame in a breath of stink, and you go through.");
    return false;
  }
  z.send(session, "The silk takes you across the face and the arms, thick and clinging. You tear yourself free of it, but it holds you a moment. (go again)");
  z.roomFeed(session.roomId, `${session.name} walks into the silk across the way and tears free of it.`, session.pubkey, false);
  return true;
}

/** The lines a look at this room adds: silk across a way, a crawl's mouth. */
export function lookLines(z: ZoneDO, roomId: string): string[] {
  const w = view(z);
  if (!w) return [];
  const out: string[] = [];
  for (const s of w.silk) {
    const other = s.a === roomId ? s.b : s.b === roomId ? s.a : null;
    if (other && open(z, roomId, other)) out.push(`Silk is strung across the way ${dirOf(z, roomId, other)}, grey and thick, from wall to wall.`);
  }
  for (const c of w.crawls) {
    const dir = c.a === roomId ? c.dir : c.b === roomId ? (c.back ?? OPPOSITE[c.dir]) : null;
    if (!dir) continue;
    // beside the blocked doorway's own line (cave-shift lookLines), the crawl at its foot
    if (c.blocks === "fall") out.push(`A low crawl runs ${dir} through the loose rock at its foot, too small for anything big.`);
    else if (c.blocks === "slab") out.push(`A low crawl runs ${dir} round the edge of the slab, too small for anything big.`);
    else out.push(`A low crawl goes ${dir}, dug fresh, too small for anything big.`);
  }
  return out;
}

