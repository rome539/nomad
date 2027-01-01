// Knowledge-as-loot, out of the spine: the copyist's maps and the hunter's
// journal (study + blood fill the bestiary). zone.ts keeps the instanced-floor
// plumbing (journals dropping/lifting rides the get/drop/death paths); this
// file owns what the knowledge SAYS and how it reaches the client.
import { GATE_HOUSES, saidAt } from "./gate-houses";
import * as chronicle from "./chronicle";
import * as doortalk from "./doortalk"; // what is going on close by his own gate (6.1)
import * as carving from "./carving";
import type { ZoneDO } from "./zone";
import type { Region, World, Exit } from "./world";
import type { Session } from "./zone-types";
import type { CarriedItem, JournalRow } from "./world";
import { loadHeld } from "./stacks";
import { journalLoad, journalStudy, creditAccount, creditChart, journalTraitsLoad, deedsLoad, setItemJournalId, mapInkLoad, mapInkCount, mapInkAdd, copySizes, setKeeperTold } from "./world";
import { cap, hashSeed, isNight, mulberry32, nameMatches } from "./zone-util";
import { pick, chance } from "./rng";
import { uuid } from "./rng";
import * as den from "./den";
import * as ai from "./ai"; // the close read a `study` prints under its own line
import * as study from "./study"; // what a study writes: the behaviour it caught the animal in
import * as events from "./events"; // the keeper speaks of what is actually running on his ground
import { WOOD_QUARTERS, MAP_QUARTERS, MOB_LORE } from "./detail";
import { LAST_HAND, LAST_HAND_END, UNMADE, REGION_LABELS } from "./zone-data";
import { KEEPER_DOOR_ODDS } from "./zone-data";
import {
  MAP_ITEMS, NOT_A_BOOK, DETAILED_MAP, CRUDE_MAP, FULL_MAP, CRUDE_FILL_MIN, CRUDE_FILL_MAX,
  GROUNDS_ROOMS, OVERWORKS_ROOMS, WARRENS_ROOMS, JOURNAL_ITEM, MOB_TRAIT_DOES, MOB_TRAITS, MOB_FAMILY_NAME,
  THIEVES, RUNNERS, BROODERS, SENTINELS, DROWNERS, LURKERS, ROOTED, FIREKEEPERS, CORRODERS,
  REVENANTS, AGGRO_SCAVENGERS, SCAVENGERS, trueScavenger, PATROLS, LISTENERS, HOLLOW,
  MILESTONES, MILESTONE_CAP, MILESTONE_SHOW, MAP_BAND_OF, HAMLET_ROOMS, HAMLET_CAPTIONS,
  GATE_TELLINGS, DOOR_TELLINGS, DOOR_TELLING_ODDS, ARC_TELLINGS, ARC_TELLING_ODDS, ARC_BAND,
} from "./zone-data";

// ---- the milestones: the road's register of who walked it ----
//
// Distinct from both of its neighbours in the codebase, deliberately. The
// gatehouse wall (gate.wallCarve) records HALLS — shared map knowledge, and it
// only takes rooms you personally walked this session. `carve <words>`
// (verbs.cmdCarve) records ANYTHING, anywhere, and weathers off inside a day.
// A milestone records PEOPLE, permanently, and only your own name: you cannot
// write someone else onto the road, and you cannot write yourself onto a stone
// you are not standing at.

export async function milestoneCarve(z: ZoneDO, session: Session): Promise<void> {
  const stone = MILESTONES.get(session.roomId);
  if (!stone) return;
  const cut = z.stoneNames.get(session.roomId) ?? [];
  if (cut.some((c) => c.name === session.name)) {
    return z.send(session, `Your name is already on ${stone.stone}, in your own hand. Once is what it's for.`, "study");
  }
  cut.push({ name: session.name, at: Date.now() });
  // The stone is finite. New names crowd the oldest off the bottom, which is
  // the only weathering this register has — everything else about it is
  // permanent, and a name that falls off was cut a very long time ago.
  const weathered = cut.length > MILESTONE_CAP ? cut.splice(0, cut.length - MILESTONE_CAP) : [];
  z.stoneNames.set(session.roomId, cut);
  z.send(session, `You work your name into ${stone.stone} under the others: ${session.name}.` +
    (weathered.length ? ` The oldest name on it goes under your chisel to make the room — ${weathered[0].name}, whoever that was.` : ""), "study");
  z.roomFeed(session.roomId, `${session.name} cuts a name into the stone, slowly.`, session.pubkey, false);
  z.roomSound(session.roomId, "Steel worrying at stone, {dir} — slow, patient, going on a while.");
  z.creatureNoise(session.roomId); // it takes a long time and it carries: a road is a bad place to make noise
  z.markSimDirty();
}

export async function milestoneRead(z: ZoneDO, session: Session): Promise<void> {
  const stone = MILESTONES.get(session.roomId)!;
  const cut = z.stoneNames.get(session.roomId) ?? [];
  // THE ROAD'S RECORD is cut on the same stone (chronicle.ts): read it with the names.
  const record = (await chronicle.recordAt(z, session.roomId)).trim();
  if (!cut.length) {
    // THE DROWNED STONE KEEPS ITS OLD NAMES (2026-12-07): its own words have
    // names above the waterline, scratched over older ones, so its read cannot call it bare.
    const old = session.roomId === "the-drowned-milestone"
      ? "Above the waterline the old names are scratched shallow, one over another, none of them anybody you could ask after. Nobody living has set a name down among them."
      : "The old cut has weathered past reading, and below it the stone is bare. Nobody has set their name down here.";
    return z.send(session, `${old} (carve)` + (record ? `\n${record}` : ""), "lore");
  }
  // The whole point of there being TWO stones: a name on both is somebody who
  // went on. Nothing tracks that — the comparison IS the record.
  const far = new Set((z.stoneNames.get(stone.other) ?? []).map((c) => c.name));
  const newestFirst = [...cut].reverse();
  const lines = newestFirst.slice(0, MILESTONE_SHOW)
    .map((c) => `  ${c.name}${far.has(c.name) ? ` — ${stone.also}` : ""}`);
  const rest = newestFirst.length - lines.length;
  const both = newestFirst.filter((c) => far.has(c.name)).length;
  z.send(session, `Names, crowded into the lee of ${stone.stone}, the newest cut over the oldest:\n${lines.join("\n")}` +
    (rest > 0 ? `\n  …and ${rest} more, cut deeper and read harder.` : "") +
    `\n${both} of the ${newestFirst.length} are on both stones.` + (record ? `\n${record}` : ""), "lore");
}

// ---- maps: open a chart you carry (the modal draws it) ----

// THE SURVEYOR'S BLANK (rome, 2026-07-19): a surveyor's map charts what its
// CARRIER walks — the ink lives with the COPY, riding the same instanced
// identity as the hunter's journal (journalId), so drop/steal/death carry the
// charted work with the paper. A dead surveyor's filled map is loot; a fresh
// copy is blank but the gates; and a grown world stays dark until walked.
// Called from every room-change (and on unroll): mint the copy's identity if
// it never got one, warm the ink cache, and set down the room underfoot.
export async function inkRooms(z: ZoneDO, session: Session): Promise<void> {
  const here = session.roomId; // the room this step came into: in a boat you may be in the next before the ink is loaded
  for (const carried of session.items) {
    // A crude copy takes ink the same way (rome, 2026-10-23): what you walk with
    // it is set down true on top of whatever the copyist drew.
    if (carried.itemId !== DETAILED_MAP && carried.itemId !== CRUDE_MAP) continue;
    if (!carried.journalId) {
      // A copy that never got a name (bought, found, or owned from before the
      // blank) starts its ink here.
      carried.journalId = "map-" + uuid();
      await setItemJournalId(z.env.DB, carried.rowId, carried.journalId);
    }
    session.mapInk ??= new Map();
    let ink = session.mapInk.get(carried.journalId);
    if (!ink) {
      const kept = await mapInkLoad(z.env.DB, carried.journalId);
      ink = session.mapInk.get(carried.journalId) ?? new Set(kept); // two steps at once: one ink
      session.mapInk.set(carried.journalId, ink);
    }
    if (!ink.has(here)) {
      ink.add(here);
      await mapInkAdd(z.env.DB, carried.journalId, here);
      // THE LAST ROOM GOES DOWN (rome, 2026-11-09: a walked map scores). Only a
      // surveyor's copy, and only the step that finishes it: a map picked up
      // already whole was somebody else's walking.
      if (carried.itemId === DETAILED_MAP && !session.charted && chartWhole(z.world!, ink)
          && await creditChart(z.env.DB, session.pubkey)) {
        session.charted = 1;
        z.send(session, "The last room goes down on the paper. There is nothing left on it to walk.", "study");
      }
    }
  }
}

/** Every room in the world is on this ink. */
export function chartWhole(world: { rooms: Map<string, unknown> }, ink: Set<string>): boolean {
  if (ink.size < world.rooms.size) return false;
  for (const id of world.rooms.keys()) if (!ink.has(id)) return false;
  return true;
}

// HOW FULL EACH COPY IS, NEXT TO ITS NAME (rome, 2026-10-26: so a player with
// three maps does not get lost, and can open the one they want). Every map and
// every journal is its own copy under the same name, so the pack listed three
// identical "a surveyor's map" lines and `map` opened whichever it liked. The
// count is what tells them apart: the rooms on the paper (what `map` will
// actually draw, less the ground you stand on), the creatures in the book.
export async function chartRooms(z: ZoneDO, session: Session | undefined, carried: CarriedItem): Promise<number> {
  const world = z.world!;
  if (carried.itemId === FULL_MAP) return world.rooms.size;
  const id = carried.journalId;
  const held = id ? session?.mapInk?.get(id) : undefined;
  if (carried.itemId === DETAILED_MAP) return held ? held.size : id ? mapInkCount(z.env.DB, id) : 0;
  const ink = held ?? new Set(id ? await mapInkLoad(z.env.DB, id) : []); // a crude copy's count needs the rooms themselves
  const copy = id ?? carried.rowId;
  const fill = CRUDE_FILL_MIN + crudeHand(copy) * (CRUDE_FILL_MAX - CRUDE_FILL_MIN);
  let n = 0;
  for (const room of world.rooms.keys()) if (ink.has(room) || mulberry32(hashSeed(copy + ":" + room))() < fill) n++;
  return n;
}

/** " (42 rooms)" / " (9 creatures)" after each map and journal in these lists, by row. */
export async function copyCounts(z: ZoneDO, session: Session | undefined, ...lists: CarriedItem[][]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const maps = new Set<string>(), books = new Set<string>();
  for (const list of lists) for (const c of list) {
    if (!c.journalId) continue;
    if (c.itemId === JOURNAL_ITEM) books.add(c.journalId);
    else if (c.itemId === DETAILED_MAP && !session?.mapInk?.has(c.journalId)) maps.add(c.journalId);
  }
  const sizes = await copySizes(z.env.DB, [...maps], [...books]); // every count in one trip
  for (const list of lists) for (const c of list) {
    if (MAP_ITEMS.has(c.itemId)) {
      const n = c.itemId === DETAILED_MAP && c.journalId && maps.has(c.journalId) ? sizes.maps.get(c.journalId) ?? 0 : await chartRooms(z, session, c);
      out.set(c.rowId, ` (${n} room${n === 1 ? "" : "s"})`);
    } else if (c.itemId === JOURNAL_ITEM) {
      const n = sizes.books.get(c.journalId ?? "") ?? 0;
      out.set(c.rowId, ` (${n} creature${n === 1 ? "" : "s"})`);
    }
  }
  return out;
}

export async function cmdMap(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const maps = session.items.filter((c) => MAP_ITEMS.has(c.itemId));
  if (!maps.length) {
    return z.send(session, "You carry no map. The keeper sells the surveyor's blank, and it is dear.");
  }
  if (session.mapInk === undefined || maps.some((c) => !c.journalId)) await inkRooms(z, session); // every copy named and its ink in hand, so the counts are the map's own
  const counts = new Map<CarriedItem, number>();
  for (const c of maps) counts.set(c, await chartRooms(z, session, c));
  const label = (c: CarriedItem) => `${z.world!.itemTemplates.get(c.itemId)!.name} (${counts.get(c)} room${counts.get(c) === 1 ? "" : "s"})`;
  // BY ITS COUNT: 'map 42' (or 'map 42 rooms') opens the copy with 42 rooms on it.
  const byCount = /^(\d+)(\s*rooms?)?$/i.exec(arg.trim());
  let carried: CarriedItem | null | undefined = null;
  if (byCount) {
    carried = maps.find((c) => counts.get(c) === +byCount[1]);
    if (!carried) return z.send(session, `None of your maps has ${byCount[1]} rooms on it. You carry ${maps.map(label).join(", ")}.`);
  }
  // Name one, or default to the best you hold (a true map over a crude one).
  // 'map find <place>', or a name that is no map you carry: look for the place on it.
  const findArg = /^find\s+(.+)$/i.exec(arg.trim());
  let place = findArg ? findArg[1] : "";
  if (!carried && arg && !byCount && !findArg) carried = maps.find((c) => nameMatches(z.world!.itemTemplates.get(c.itemId)!.name, arg));
  if (!carried && arg && !byCount && !findArg) place = arg.trim();
  // The finished chart outranks everything — there is nothing a surveyor's
  // blank can tell you that it does not already say. Then the fullest.
  const fullest = (list: CarriedItem[]) => list.reduce<CarriedItem | undefined>((a, c) => (!a || counts.get(c)! > counts.get(a)! ? c : a), undefined);
  if (!carried) carried = maps.find((c) => c.itemId === FULL_MAP)
    ?? fullest(maps.filter((c) => c.itemId === DETAILED_MAP)) ?? fullest(maps)!;
  // More than one: after the unroll, which others there are and how to open them.
  const others = maps.filter((c) => c !== carried);
  const also = others.length
    ? `\nYou also carry ${others.map(label).join(", ")}. ('map ${counts.get(others[0])}' opens ${others.length === 1 ? "it" : "that one"})`
    : "";
  const whole = carried.itemId === FULL_MAP;
  const detailed = whole || carried.itemId === DETAILED_MAP;
  // A chart records nothing: it was finished before you were born, and walking
  // around holding it does not teach it anything.
  if (!whole) await inkRooms(z, session);
  const found = sendMap(z, session, carried, detailed, undefined, place || undefined);
  if (place) return z.send(session, foundLine(z, found, place) + also);
  if (whole) {
    return z.send(session, "You unfold the finished chart. All of it, at once — every hall and ride and stair, in one hand. Somebody walked this whole place with a chain and wrote down what they found, and then, apparently, stopped." + also);
  }
  if (detailed) {
    const inked = session.mapInk?.get(carried.journalId!)?.size ?? 1;
    return z.send(session, (inked <= 1
      ? "You unroll the surveyor's blank — empty but for the ground underfoot. It charts what its carrier walks, set down true."
      : `You unroll the surveyor's map. ${inked} halls are set down true, walked in by the hands that carried it.`) + also);
  }
  // The unfold reads the hand that drew this copy: how much of the world the
  // copyist got down. What is drawn is true; the rest is yours to walk in.
  const hand = crudeHand(carried.journalId ?? carried.rowId);
  z.send(session, (hand >= 0.75
    ? "You unfold the crude map. Whoever copied it got a good deal of the world down, roughly but true. The gaps are yours to walk in."
    : hand < 0.3
      ? "You unfold the crude map. Scraps of the world, set down true, with wide blanks between. What you walk, it takes."
      : "You unfold the crude map. Patches of the world drawn in, true as far as they go, and blank between. What you walk, it takes.") + also);
}

// The hand that drew a given copy, rolled off the copy's own identity (its
// journalId once it has one, which rides it through drops and deaths), so this
// scrap was always this full, or this bare.
function crudeHand(id: string): number {
  return mulberry32(hashSeed(id + ":hand"))();
}

// ---- THE CANONICAL WORLD GRID ---------------------------------------------
//
// rome, 2026-08-02: "when I map the gatehouses for the different regions it's
// all just clusters in the center and it's not real with how it looks on a map."
//
// He is right, and the clusters are REAL, which is the bug. The wall chart only
// ever holds what has been carved, and the surveyor's map only what has been
// walked, so both routinely hold several disconnected islands — the shallow ring
// around eight gates in three bands is eight separate neighbourhoods that do not
// touch. The client laid each island out on its own little grid and then PACKED
// the islands into rows to fill the band. That is correct for a crude map, which
// is a shattered pack of lies by design. It is wrong for a true one, where the
// islands are real places with real positions relative to each other.
//
// The client cannot fix this: it only ever receives the rooms you know, so it
// has no idea how far apart two islands are. The SERVER has the whole graph. So
// the world gets ONE canonical grid, laid out from the true map, and every true
// frame ships the coordinates of the rooms you are allowed to see. Nothing leaks
// — an unwalked room sends no name, no exit and no coordinate; there is simply a
// gap in the paper where you have not been, which is exactly what a real
// surveyor's sheet looks like.
//
// Computed once per world and cached: the map is static, and this is a few
// hundred cheap steps.
export interface WorldGrid {
  at: Map<string, { x: number; y: number; z: number }>; // absolute square, and its floor (mig 365)
  bands: { region: string; x: number; y: number; z: number }[]; // where each REGION's caption hangs, fixed forever
}

export function worldGrid(z: ZoneDO): WorldGrid {
  if (z.mapGrid) return z.mapGrid;
  const world = z.world!;
  // THE MAP IS LAID OUT FLAT, AND THIS JUST READS IT (rome, 2026-08-03: "HAVE
  // the map laid out flat, with the rooms filled in as they are explored).
  //
  // What used to be here: two hundred lines that walked the whole graph at load,
  // dropped every room onto a shared plane, and resolved the collisions — by
  // shoving rooms aside, then by shoving whole regions aside, then by evicting
  // the few rooms in the way. Every version failed identically, because they all
  // shared one assumption: that a room's place is something to WORK OUT. It
  // isn't. A collision anywhere moves a room, a moved room drags everything
  // placed through it, and the answer changes every time the world grows — so a
  // square you learned last week is somewhere else this week. That is the
  // opposite of a map.
  //
  // A room's place on the paper is a FACT about the room, like its name. It
  // lives in the row (map_x / map_y, mig 166), baked once. Nothing is derived,
  // nothing collides, nothing moves, and adding a region cannot disturb a single
  // room that was already drawn. The client fills in what you have walked.
  const at = new Map<string, { x: number; y: number; z: number }>();
  for (const room of world.rooms.values()) {
    if (room.map_x === null || room.map_x === undefined) continue;
    at.set(room.id, { x: room.map_x, y: room.map_y ?? 0, z: room.map_z ?? 0 });
  }
  // EVERY REGION IS NAMED, NOT EVERY STRATUM (rome, 2026-08-06: "make it so on
  // the map all regions are labled (like it is with overworks, warrens, etc)").
  //
  // The captions used to be one per BAND, which meant the five strata got names
  // and the surface — 311 of 408 rooms — got exactly one: "THE SURFACE",
  // covering the keep's own ground, a 68-room road, a 170-room wood and the den
  // hamlet all at once. The underground was better labelled than the half of the
  // world people actually walk.
  //
  // So a caption belongs to a REGION now. Each hangs at the top-left of its own
  // rooms, which needs no spine and no measuring: the regions are separate
  // places on the sheet, so their own corners are the honest anchors. The one
  // exception is `gate` — the fortress's three doors stand ON its open ground
  // and would print a second caption inside the first. They need no label; a
  // gate is already the loudest tile on the paper.
  //
  // AND A CORNER IS NOT ALWAYS THE REGION'S OWN GROUND (rome, 2026-08-07: "the
  // west road is inside of the dens"). The anchor was the BOUNDING BOX's corner,
  // which is only honest when regions are rectangles that don't interleave. They
  // aren't: the road's westmost room sits three rows below the den block's top,
  // so min_x from the road and min_y from the road met at a point standing in
  // the middle of the hamlet, and "THE WEST ROAD" printed across the dens.
  // Anchors are chosen off REAL ROOMS now, and only where the caption has room
  // to be read — see anchorFor.
  // A caption is placed among the rooms of its OWN FLOOR (mig 365): the halls
  // lie under the fortress now, and a ground room above one is not in its way.
  // So a region is captioned once per floor it has rooms on: the sewer and the
  // well are halls rooms down on the warrens' floor, and get their own name
  // there rather than one hung over the halls a floor above them.
  const pts = new Map<string, { x: number; y: number; z: number }[]>();
  const owner = new Map<string, string>(); // "z:x,y" -> the region drawn on that cell
  for (const [id, p] of at) {
    let region = mapRegionOf(z, id);
    if (region === "gate") region = "out"; // a door is drawn on the ground it stands on
    // AND THE WOOD IS CAPTIONED BY QUARTER (2026-08-06). One name over 170 rooms
    // — 42% of the world — while the fortress's 110 carried five. The quarters
    // (detail.ts) are caption-only: mapRegionOf still says "wood", so the colour,
    // the gate telling, the spawn tables and every rule keyed on region are
    // untouched. Nothing here moves a square either; a room's place is baked in
    // its row and this only decides what gets written above it.
    const quarter = HAMLET_CAPTIONS[id] ?? MAP_QUARTERS[id];
    if (quarter) region = quarter;
    const key = `${region}|${p.z}`;
    (pts.get(key) ?? pts.set(key, []).get(key)!).push(p);
    owner.set(`${p.z}:${p.x},${p.y}`, region);
  }
  // A caption is 11px type in a 108px cell, so the longest of them ("THE OLD
  // ENCLOSURE") runs about a cell and a half — it touches the cell it starts in
  // and the one after it, and nothing further.
  const CAPTION_CELLS = 2;
  // Hang the name over a room the region actually owns, in the first place along
  // its top edge where the line has clear paper to sit on. Strict first (empty
  // cells), then over the region's own rooms if that's all there is, and only
  // then the old bounding-box corner — a caption somewhere imperfect still beats
  // no caption at all.
  // Every room in a list is on one floor (the key above), so the first says it.
  const anchorFor = (region: string, list: { x: number; y: number; z: number }[]) => {
    const fl = list[0].z;
    const cands = [...list].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const ownOk of [false, true]) {
      for (const c of cands) {
        let clear = true;
        for (let dx = 0; dx < CAPTION_CELLS && clear; dx++) {
          const o = owner.get(`${fl}:${c.x + dx},${c.y - 1}`);
          if (o !== undefined && !(ownOk && o === region)) clear = false;
        }
        if (clear) return { x: c.x - 0.35, y: c.y - 1.05, z: fl };
      }
    }
    return {
      x: Math.min(...list.map((p) => p.x)) - 0.35,
      y: Math.min(...list.map((p) => p.y)) - 1.05,
      z: fl,
    };
  };
  const bands = [...pts.entries()]
    .sort((a, b) => Math.min(...a[1].map((p) => p.y)) - Math.min(...b[1].map((p) => p.y)))
    .map(([key, list]) => {
      const region = key.slice(0, key.lastIndexOf("|"));
      return { region, ...anchorFor(region, list) };
    });
  z.mapGrid = { at, bands };
  return z.mapGrid;
}

// Display grouping only — the sim's regionOf (chest tiers etc.) still reads
// these blocks as "upper". The map just names where you're standing honestly.
// (Shared with the gatehouse wall chart, which draws the same frame.)
// THE WAY BACK (rome, 2026-08-15: a new player must not end up endlessly lost,
// and must be able to find a gate).
//
// One multi-source breadth-first walk outward from EVERY entry room at world
// load. It answers, for any room in the world, two things: which single step
// takes you closer to the nearest way out, and how many steps that way out is.
//
// Multi-source is the whole trick — seeding the queue with all ten doors at
// once means each room settles on its OWN nearest gate rather than a fixed one,
// so a waystone on the far shore points east to the Crossing House and one on
// the drove points west, and neither has to know the other exists.
//
// It is recomputed whenever the world is (buildWorldMaps), so a migration that
// adds sixteen rooms or moves a door can never leave a stale arm pointing at
// nothing — which hand-written sign text could, and did nearly get away with.
export type WayHome = { dir: string; dist: number };
export function buildWayHome(world: World): Map<string, WayHome> {
  const dist = new Map<string, number>();
  const queue: string[] = [];
  for (const id of world.entryRooms) { dist.set(id, 0); queue.push(id); }
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    const d = dist.get(here)!;
    // Walk the graph BACKWARDS: an exit runs from -> to, and we want everything
    // that can REACH a gate, so we follow arrivals rather than departures. In a
    // world of two-way doors these agree; where they ever stop agreeing, this is
    // the one that is still telling the truth.
    for (const [from, exits] of world.exits) {
      if (dist.has(from)) continue;
      if (exits.some((e) => e.to_room === here)) { dist.set(from, d + 1); queue.push(from); }
    }
  }
  // ...and now the step itself: from each room, the neighbour standing closest
  // to a door, and the direction you would walk to reach it.
  const way = new Map<string, WayHome>();
  for (const [id, exits] of world.exits) {
    const mine = dist.get(id);
    if (mine === undefined || mine === 0) continue; // unreachable, or already a door
    let best: WayHome | null = null;
    for (const e of exits as Exit[]) {
      const d = dist.get(e.to_room);
      if (d === undefined || d >= mine) continue;
      if (!best || d + 1 < best.dist) best = { dir: e.dir, dist: d + 1 };
    }
    if (best) way.set(id, best);
  }
  return way;
}

export function mapRegionOf(z: ZoneDO, id: string): string {
  // A GATE IS DRAWN ON THE GROUND IT STANDS ON, and coloured as a gate by the
  // `gate` flag the frame carries (rome, 2026-08-02: "the gates are broken and
  // showing up in the middle of the fortress").
  //
  // regionOf checks entryRooms FIRST and collapses every gate to "gate", which
  // was right while all three doors were in the fortress. Since they spread,
  // it put the wood's Timber Stack and the road's First Milestone in the
  // FORTRESS's stratum — a wood room drawn among the fortress's own ground,
  // disconnected from everything, floating. So: a room that carries its own
  // region is drawn in that region, gate or not.
  const own = z.world!.rooms.get(id)?.region;
  if (own) return own; // road / wood / mountain — their gates included
  // The original 110 carry no region column and keep the derived reading, where
  // "gate" is still the right stratum: those three doors ARE the fortress.
  return z.regionOf(id) === "gate" ? "gate"
    : GROUNDS_ROOMS.has(id) ? "out" : OVERWORKS_ROOMS.has(id) ? "sky" : WARRENS_ROOMS.has(id) ? "warrens" : z.regionOf(id);
}

// Build and send the map frame. A surveyor's map is what its carriers walked
// and lights its rooms 'known' on the HUD; a crude map is a true scatter of the
// world the copyist got down, plus what its carriers walked, and lights nothing.
/** The way you came (trail.ts): the same window, drawn from memory instead of a copy's ink. */
export function sendTrailMap(z: ZoneDO, session: Session, rooms: Set<string>): void {
  sendMap(z, session, null, true, rooms);
}

// THE MAP TRAVELS LIGHT (2026-12-04: a full map took seconds to open). The frame
// was ~690 KB for the whole world, sent each time it is unrolled: every exit
// carried the far room's name, which the page never reads, and every room every
// flag even at 0. A flag the page reads as false, a floor of 0 and the halls'
// band (1) are left off; the page already reads a missing one that way.
export function mapRow(r: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k in r) {
    const v = r[k];
    if (k === "band") { if (v !== 1 && v !== undefined) out.band = v; continue; } // the sky's band is 0, and a missing one reads as 1
    if (v === undefined || v === null || v === 0 || v === false || v === "") continue;
    out[k] = v;
  }
  if (r.x === 0) out.x = 0; // a square on the zero line is still a square
  if (r.y === 0) out.y = 0;
  return out;
}

function sendMap(z: ZoneDO, session: Session, carried: CarriedItem | null, detailed: boolean, trail?: Set<string>, find?: string): string[] {
  const world = z.world!;
  // A FINISHED CHART IS ALREADY EVERYWHERE. It carries no ink of its own — the
  // rooms are not something it learns, they are what it IS — so it draws the
  // whole grid and keeps drawing it as the world grows (mig 182). Everything
  // below this line is the machinery for a map that has to be earned; a chart
  // that was earned by somebody else, a long time ago, skips all of it.
  const complete = carried?.itemId === FULL_MAP;
  // A CRUDE COPY IS TRUE AS FAR AS IT GOES (rome, 2026-10-23). The copyist got
  // some share of the world down (its hand, CRUDE_FILL_*), picked room by room
  // off the copy's own identity, so the same copy always shows the same rooms
  // and a second copy shows different ones; whatever its carriers walked is
  // inked on top. Nothing on it lies.
  const copy = carried?.journalId ?? carried?.rowId ?? "";
  const hand = detailed ? 1 : crudeHand(copy);
  const fill = CRUDE_FILL_MIN + hand * (CRUDE_FILL_MAX - CRUDE_FILL_MIN);
  const drawn = (id: string) => mulberry32(hashSeed(copy + ":" + id))() < fill;
  const roomIds = [...world.rooms.keys()];
  // Which rooms make it onto the paper. A SURVEYOR'S copy holds exactly its own
  // ink — the halls its carriers walked while holding it — plus the gates
  // (communal signposts; the map must never hide the bank) and the ground
  // underfoot. A CRUDE map shows the gates, where you stand, and a coin-weighted
  // scatter of everything else, right or not.
  const ink = complete
    ? new Set<string>(roomIds)   // all of it, and it stays all of it
    : trail ?? (session.mapInk?.get(carried?.journalId ?? "") ?? new Set<string>());
  const shown = new Set<string>();
  for (const id of roomIds) {
    if (detailed) {
      // A DOOR YOU HAVE NEVER WALKED TO IS NOT ON YOUR PAPER (rome, 2026-08-02).
      // This used to pre-ink every gate as a communal signpost — "the map must
      // never hide the bank" — which was harmless while all three doors were in
      // the fortress you start in. With eight of them spread across three bands
      // it hands a fresh wanderer the wood's three doors and the road's two
      // before he has taken a step outside, which is both a lie about what the
      // copy has charted and the whole of the exploration given away on a blank
      // sheet. A surveyor's map holds EXACTLY what its carriers walked.
      if (ink.has(id) || id === session.roomId) shown.add(id);
    } else if (ink.has(id) || id === session.roomId || drawn(id)) {
      shown.add(id);
    }
  }
  const regions: Record<string, { key: string; label: string; rooms: any[] }> = {
    gate: { key: "gate", label: "The Gates", rooms: [] },
    out: { key: "out", label: "The Open Ground", rooms: [] },
    sky: { key: "sky", label: "The Overworks", rooms: [] },
    upper: { key: "upper", label: "The Halls", rooms: [] },
    warrens: { key: "warrens", label: "The Warrens", rooms: [] },
    deep: { key: "deep", label: "The Deep", rooms: [] },
    road: { key: "road", label: "The Roads", rooms: [] },
    wood: { key: "wood", label: "The Wood", rooms: [] },
    den: { key: "den", label: "Assart End", rooms: [] }, // the old village (rome, 2026-11-04: renamed from the Dens)
    mountain: { key: "mountain", label: "The Mountain", rooms: [] },
    // THIS TABLE IS THE MAP'S REAL REGION LIST and a new band is not on the map
    // until it is in here (rome, 2026-08-11: the Crossing still drew gold). The
    // `?? regions.upper` below is a guard against a room with no band, and it
    // silently swallowed a whole region: mapRegionOf returned "crossing", no key
    // matched, and all 203 rooms were filed under the Halls - so they carried
    // the halls' key to the client, drew the halls' gold, and captioned THE
    // HALLS. The colour, the label and the palette entry were all correct at the
    // far end and never saw a crossing room. Whoever adds the mountain: here.
    crossing: { key: "crossing", label: "The Crossing", rooms: [] },
    // ...and the cave under the wood (2026-11-22), or its rooms file under the Halls.
    cave: { key: "cave", label: "The Cave", rooms: [] },
    north: { key: "north", label: "The North Road", rooms: [] }, // the first new country (2026-12-22)
    goodleave: { key: "goodleave", label: "Godleave", rooms: [] },
  };
  for (const id of shown) {
    const room = world.rooms.get(id)!;
    const realExits = world.exits.get(id) ?? [];
    const exits: { dir: string; to: string }[] = [];
    for (const e of realExits) {
      // Either kind of copy draws only passages between halls it holds — a door
      // into somewhere not on the paper mustn't leak the far room's name. (The
      // room's own prose still names its exits.)
      if (!shown.has(e.to_room)) continue;
      exits.push({ dir: e.dir, to: e.to_room }); // (the far room's name rode here too, unread: 2026-12-04)
    }
    // A band with no frame of its own falls in with the halls rather than
    // throwing the whole map away over one unlabelled room.
    // Every copy carries the room's canonical position (worldGrid), so islands
    // sit where they really are: a crude map is true now, as far as it goes.
    const at = worldGrid(z).at.get(id);
    (regions[mapRegionOf(z, id)] ?? regions.upper).rooms.push(mapRow({
      id, name: room.name, exits, here: id === session.roomId ? 1 : 0,
      gate: world.entryRooms.has(id) ? 1 : 0,
      // A HIDEAWAY IS THE OTHER KIND OF SAFETY, and the map was silent about it
      // (rome, 2026-08-06). A gate is where you BANK; a bolthole is where you
      // stop being followed. Both are worth steering for and only one of them
      // was drawn. Sent per-room, so it can only ever appear on ground your copy
      // has actually charted.
      safe: world.safeRooms.has(id) && !world.entryRooms.has(id) ? 1 : 0,
      // YOUR ROOF IS FINDABLE ON THE PAPER (rome, 2026-08-04: "on the map your
      // den should be easily noticed"). A den is a fixed point you have to be
      // able to steer for from anywhere - that is most of what makes the walk
      // home a thing you plan - and it was drawn as one more plate among four
      // hundred. It gets a gate's weight now, in gold, with a roof on it.
      // Somebody ELSE's house is never marked: the map would become the
      // directory of who sleeps where that the room prose refuses to be.
      home: den.homeMark(z, id, session.pubkey),
      // GROUND YOU COULD BUILD ON, which the paper has never once said (rome,
      // 2026-08-15: the new den country reads as more road). Somebody else's
      // house stays unmarked and always will - the map is not the directory of
      // who sleeps where. But the SITE is not a secret: it is a standing ruin
      // with room for a door, and the whole point of the holdings is choosing
      // between them, which you cannot do from a map that draws them as verge.
      // Since dens went up anywhere far enough out (rome, 2026-10-19) this is
      // the ground that would take one, never where one stands: a room with a
      // stranger's den in it is marked exactly like the empty ground beside it.
      hold: den.canBuildHere(z, id) ? 1 : 0,
      // a hamlet is drawn in the village's green, whatever region it is in
      hamlet: HAMLET_ROOMS.has(id) ? 1 : 0,
      band: MAP_BAND_OF[mapRegionOf(z, id)] ?? 1,
      // Which quarter of the wood this square belongs to, so the client can hold
      // a quarter's caption back until you have walked some of it - same law the
      // region captions already keep: a name floating over ground your copy has
      // never charted would be telling you a place exists.
      q: HAMLET_CAPTIONS[id] ?? MAP_QUARTERS[id],
      x: at?.x, y: at?.y, z: at?.z,
    }));
  }
  const found = find ? findOnPaper(z, shown, find) : [];
  try {
    session.ws.send(JSON.stringify({
      v: 0, t: "map", detailed: detailed ? 1 : 0, trail: trail ? 1 : 0, here: session.roomId,
      // 'map find <place>': the page goes to the first one found
      find: found[0],
      // A true map is knowledge you keep: its rooms light gold on the HUD. A
      // crude one reveals nothing it can be trusted on.
      // The trail is not kept, so it lights nothing.
      // (every room on the paper, so the page reads their names off the rooms it
      // was sent instead of a second list of them: 2026-12-04)
      revealAll: detailed && !trail ? 1 : 0,
      bands: worldGrid(z).bands,
      regions: Object.values(regions).filter((r) => r.rooms.length),
    }));
  } catch {}
  return found;
}

/** A region's name on the paper, as the map captions it. */
const MAP_REGION_LABEL: Record<string, string> = {
  gate: "The Gates", out: "The Open Ground", sky: "The Overworks", upper: "The Halls", warrens: "The Warrens", deep: "The Deep",
  road: "The Roads", wood: "The Wood", den: "Assart End", mountain: "The Mountain", crossing: "The Crossing", cave: "The Cave",
  north: "The North Road", goodleave: "Godleave",
};
/** A place on the paper by name (rome, 2026-12-06): whole name first, then any
 *  name it starts, then any it is in. Only the rooms this copy shows. */
/** What the search found, said in words: the same list the map's box shows. */
export function foundLine(z: ZoneDO, found: string[], place: string): string {
  if (!found.length) return `Nothing on this map by the name "${place}". It shows only what has been walked onto it.`;
  const named = found.slice(0, 8).map((id) => {
    const label = MAP_REGION_LABEL[mapRegionOf(z, id)];
    return `${z.world!.rooms.get(id)!.name}${label ? ` (${label})` : ""}`;
  });
  return `On the map: ${named.join(", ")}${found.length > 8 ? `, and ${found.length - 8} more` : ""}.`;
}
export function findOnPaper(z: ZoneDO, shown: Set<string>, q: string): string[] {
  const want = q.trim().toLowerCase().replace(/^the\s+/, "");
  if (!want) return [];
  const names = [...shown].map((id) => [id, (z.world!.rooms.get(id)?.name ?? "").toLowerCase().replace(/^the\s+/, "")] as const);
  // every match, best first, as the map's search box lists them (2026-12-12)
  const rank = (n: string): number => (n === want ? 0 : n.startsWith(want) ? 1 : n.includes(want) ? 2 : 3);
  return names.filter(([, n]) => rank(n) < 3)
    .sort((a, b) => rank(a[1]) - rank(b[1]) || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
    .map(([id]) => id);
}

// ---- the journal: study + blood fill in the bestiary ----

// A short read of what a creature IS, from the behaviour families it belongs
// to — the observation half of an account, available once you've studied it.
function creatureNature(id: string): string {
  if (THIEVES.has(id)) return "A cutpurse. It fights to rob, not to win — one grab and it bolts.";
  if (RUNNERS.has(id)) return "It never stands and fights; it bolts the instant it can. Catch it on the break.";
  if (BROODERS.has(id)) return "A brood-mother. Nest-bound, and while it lives the room keeps filling with young.";
  if (SENTINELS.has(id)) return "A sentinel. It guards one door and never leaves it — deaf to lures, it sleeps until the deep is opened, then wakes and bars the way. Getting past means going through.";
  // Not "a drowned thing" any more — the mire-walker is one of these and is no
  // such thing. What the family actually IS: it holds water and takes hold.
  if (DROWNERS.has(id)) return "It holds its patch of water and never leaves it. It will not come to you — but wade in, and it takes hold.";
  // Before LURKERS: a rooted lurker is not drawn by anything, because it cannot
  // go anywhere. Same unseen waiting, opposite reason.
  if (FIREKEEPERS.has(id)) return "A collier, and the mound beside him is his work — turf over a slow burn, days in the making. It will not come at you. The fire it keeps holds off everything in this wood that fears one, and it will take a flame in weather that would drown a torch.";
  if (ROOTED.has(id)) return "It does not move, ever — it is part of the ground until it is not, and you will not see it until it is. It cannot follow, and it cannot be lured. It burns.";
  if (LURKERS.has(id)) return "It waits unseen and drops on the careless. Noise and movement draw it.";
  if (CORRODERS.has(id)) return "It does not want your blood. Its touch is rust — every blow blooms green on what you WEAR, and it will patiently eat you out of your kit. Fight it naked or fight it fast.";
  if (REVENANTS.has(id)) return "It does not stay down — put it to nothing and it rises again, weaker, to come once more.";
  if (AGGRO_SCAVENGERS.has(id)) return "A scavenger that guards its kills — walk in on one feeding and it turns on you.";
  if (trueScavenger(id)) return "A scavenger. It roams the dark eating the dead, and grows bold as it gorges.";
  if (PATROLS[id]) return "It walks an endless round of the halls and never breaks stride.";
  if (LISTENERS.has(id)) return "Hollow and blind, but it HEARS — a still, quiet wanderer it lets pass.";
  if (HOLLOW.has(id)) return "Hollow — nothing inside. It does not bleed, hunger, or tire.";
  return "A living thing of the dark, and hungry.";
}

// WHAT A FULL ACCOUNT COSTS, and it is not a flat number any more (rome,
// 2026-08-06: "make lvl 6 3 and then scale up from there").
//
// Every creature in the game used to want the same three kills, which charged
// the LEAST for the things hardest to meet. A scabby rat and the Gaunt cost the
// same page — and the Gaunt respawns once a day, so its account was a three-day
// project while the rat's filled off the first one you tripped over. Killing a
// thing designed not to be farmed three times is not difficulty, it is waiting.
//
// So the price runs the other way, on the creature's own level, which is the
// design's existing statement of how heavy a thing is:
//
//   level 6 (and the bosses) .. 3    the Gaunt, the Woodward, the drowned god
//   level 5 ................... 4
//   level 4 ................... 5
//   level 3 ................... 6    the bulk of the world
//   level 2 ................... 7
//   level 1 ................... 8    the small stuff you kill by the dozen
//
// A rat's page becomes a record that you really did hunt them. A boss's page is
// the trophy of having got there at all.
export function killsForAccount(level: number): number {
  return 9 - Math.max(1, Math.min(6, level || 1));
}

// The full account wants every behaviour the animal has (study.required) seen,
// and its kills. One kill is still a rough read; any study at all, the habits.
function journalTier(kills: number, seen: Set<string>, templateId: string, level: number): number {
  if (!study.missing(templateId, seen as Set<study.Behaviour>).length && kills >= killsForAccount(level)) return 3;
  if (kills >= 1) return 2;
  if (seen.size) return 1;
  return 0;
}

// Is this page a full account? (The kill side asks before it names a mark.)
export function accountFull(row: JournalRow | undefined, templateId: string, level: number): boolean {
  return !!row && journalTier(row.kills, study.parseSeen(row.seen), templateId, level) === 3;
}

/** The books in the lockbox, then the vault, without reading anything else in them. */
const storedJournals = async (z: ZoneDO, session: Session): Promise<CarriedItem[]> =>
  (await loadHeld(z, session.pubkey, ["lockbox", "vault"], { only: [JOURNAL_ITEM] })).flat();

// A journal must be IN HAND to write in — its pages, not your memory, do the
// remembering. It's safe to leave it in the lockbox between hunts; you just
// can't log a thing while it's locked away. Returns where the nearest one is.
async function whereIsJournal(z: ZoneDO, session: Session): Promise<"hand" | "stored" | "none"> {
  // A surveyor-map carries a journalId (its ink-rail, 097) but is not a book —
  // a real journal is a journalId that isn't a map, or the base journal item.
  if (session.items.some((c) => (c.journalId && !NOT_A_BOOK.has(c.itemId)) || c.itemId === JOURNAL_ITEM)) return "hand";
  return (await storedJournals(z, session)).length ? "stored" : "none";
}

// Every journal IN HAND, ids guaranteed: a book that lost its name somewhere
// (a hyena's haul, an old full-pack spill at the counter) gets a fresh one on
// first open — without it the row is invisible to both read and write.
async function carriedJournals(z: ZoneDO, session: Session): Promise<CarriedItem[]> {
  // Maps share the journalId rail (097) but are not books — exclude them, or
  // `study`/journal-read would operate on a map.
  const books = session.items.filter((c) => (c.journalId && !NOT_A_BOOK.has(c.itemId)) || c.itemId === JOURNAL_ITEM);
  for (const b of books) {
    if (!b.journalId) {
      b.journalId = "jrn-" + uuid();
      await setItemJournalId(z.env.DB, b.rowId, b.journalId);
    }
  }
  return books;
}

// Re-read which creatures are already studied across every carried journal into
// session.studied. The chip builder (chips.ts) is SYNCHRONOUS — sendCtx runs on
// every combat round — so it cannot ask D1 whether a `study` chip would be
// redundant; it reads this cache instead. Same shape as session.mapInk: a
// per-session cache over a journal table. Refreshed on connect/wake, on study,
// and on a journal read.
// NEVER throws: it runs on the connect/wake path, and a D1 hiccup (the
// overload that used to abort whole ticks) must not cost anyone a login over a
// chip hint. On failure the cache stays unhydrated and the chip just shows.
// Which books the cache was read from: the rows of every journal in hand.
// The chip builder compares it with what is in hand NOW, so a journal taken
// out of the lockbox after connecting (rome, 2026-10-24: the drove dog's chip
// kept offering a page already written) re-reads the cache instead of
// trusting one read from an empty pack.
export function journalKey(session: Session): string {
  return session.items.filter((c) => (c.journalId && !NOT_A_BOOK.has(c.itemId)) || c.itemId === JOURNAL_ITEM)
    .map((c) => c.rowId).sort().join(",");
}

export async function refreshStudied(z: ZoneDO, session: Session): Promise<void> {
  session.studiedTriedAt = Date.now();
  const key = journalKey(session);
  try {
    const ids = (await carriedJournals(z, session)).map((b) => b.journalId!);
    const seen = new Map<string, Set<string>>();
    for (const id of ids) {
      for (const r of await journalLoad(z.env.DB, id)) {
        const got = seen.get(r.templateId) ?? new Set<string>();
        for (const b of study.parseSeen(r.seen)) got.add(b);
        seen.set(r.templateId, got);
      }
    }
    session.studied = seen;
    session.studiedKey = key;
  } catch (e) {
    console.error("refreshStudied threw", (e as Error)?.stack ?? String(e));
  }
}

export async function cmdStudy(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const journal = (await carriedJournals(z, session))[0];
  if (!journal?.journalId) {
    const where = await whereIsJournal(z, session);
    return z.send(session, where === "stored"
      ? "Your journal's in the lockbox. You need it in hand to write in it — fetch it out first."
      : "You've nothing to write in. Buy a journal from the keeper first.");
  }
  if (!arg) return z.send(session, "Study what?");
  // NOT MID-FIGHT (rome, 2026-08-22). This used to be allowed and merely
  // expensive — it staggered you and handed the thing an opening — which made
  // it a decision nobody sane took twice and a trap for anyone who took it once.
  // Watching something closely enough to write it down is a crouch, not a
  // glance: it is the same crouch `cook`, `fish` and `inventory` all refuse
  // with steel in the room. Kill it and study the next one.
  if (z.inCombat(session)) {
    return z.send(session, "Not with it swinging at you. Watching a thing closely enough to set it down means taking your eyes off it — do that later, or not at all.");
  }
  // THE DEAD ARE ASKED FOR BY NAME ("study dead wolf", "study body"), so a
  // living wolf in the room is never mistaken for the one on the floor; and
  // with nothing living by that name here, the body answers anyway.
  const ask = study.asksForDead(arg);
  const living = ask.dead ? null : z.findCreatureIn(session.roomId, arg, session);
  // You can't study what you can't see — a hidden lurker isn't there yet,
  // unless a light has caught it, as the look shows (ai.lurkerFoundBy).
  // ...AND ONE GONE BACK INTO THE DARK MID-FIGHT is not there to anyone (2026-12-02:
  // a bystander could study it by name while it waited on someone else), exactly
  // as the look and the chips have it.
  const lurking = !!living && LURKERS.has(living.templateId) && !!living.hidden && !living.joinedOpenly;
  const visible = living && !(lurking && (living.target || !ai.lurkerFoundBy(z, session))) && !z.mossUnseen(living, session) ? living : null;
  const corpse = visible ? null : study.findCorpse(z, session.roomId, ask.dead ? ask.rest : arg);
  if (!visible && !corpse) return z.send(session, "Nothing by that name is here to study.");
  // A body something is eating is its meal, not your page.
  const eater = corpse ? study.eaterOf(z, session.roomId, corpse.tmpl.id) : undefined;
  if (eater) return z.send(session, `${cap(z.world!.mobTemplates.get(eater.templateId)?.name ?? "something")} is eating it.`);
  const tmpl = visible ? z.world!.mobTemplates.get(visible.templateId)! : corpse!.tmpl;
  const doing: study.Behaviour = visible ? study.behaviourNow(z, visible) : "dead";
  const rows = await journalLoad(z.env.DB, journal.journalId);
  const row = rows.find((r) => r.templateId === tmpl.id);
  const seen = study.parseSeen(row?.seen);
  // Across every book in hand: a behaviour already written in any of them is
  // nothing new (the journal reads them all as one).
  const known = new Set<string>([...seen, ...(session.studied?.get(tmpl.id) ?? [])]);
  const adds = study.writes(tmpl.id, doing).filter((b) => !known.has(b));
  if (!adds.length) {
    // The book already has it, so the chip's cache should too.
    const c = (session.studied ??= new Map<string, Set<string>>());
    c.set(tmpl.id, new Set([...(c.get(tmpl.id) ?? []), ...seen]));
    z.sendCtx(session);
    return z.send(session, doing === "dead"
      ? `You have already set down what a dead ${tmpl.name.replace(/^(a|an|the) /i, "")} has to teach. The body can lie.`
      : `You have already set down ${tmpl.name} ${study.DOING[doing]}. Watching it now adds nothing.`, "study");
  }
  const wasFull = journalTier(row?.kills ?? 0, known, tmpl.id, tmpl.level) === 3;
  for (const b of adds) seen.add(b);
  await journalStudy(z.env.DB, journal.journalId, tmpl.id, study.packSeen(seen), z.regionOf(session.roomId));
  const cache = (session.studied ??= new Map<string, Set<string>>());
  const mine = cache.get(tmpl.id) ?? new Set<string>();
  for (const b of seen) mine.add(b);
  cache.set(tmpl.id, mine); // the chip for this behaviour goes quiet from here on
  const kills = row?.kills ?? 0;
  const tier = journalTier(kills, mine, tmpl.id, tmpl.level);
  const want = killsForAccount(tmpl.level) - kills;
  const still = study.stillLine(tmpl.id, mine as Set<study.Behaviour>);
  const owed = [still, want > 0 ? `${want} more kill${want === 1 ? "" : "s"}` : ""].filter(Boolean).join("; ");
  const tail = tier === 3 ? " Its account is complete." : owed ? ` (Its full account: ${owed}.)` : "";
  // THIS study finished the page: it goes to the legend board (creditAccount,
  // once per kind). A book picked up already full never counts for you.
  if (tier === 3 && !wasFull && await creditAccount(z.env.DB, session.pubkey, tmpl.id)) session.accounts = (session.accounts ?? 0) + 1;
  if (corpse) {
    // THE READING USES THE BODY UP (rome, 2026-10-24): turned over, opened
    // and gone through, there is nothing left of it for the crows or the next
    // pair of hands.
    study.useUp(z, session.roomId, corpse.tr);
    z.send(session, `You kneel over the dead ${tmpl.name.replace(/^(a|an|the) /i, "")} and go through it, hide to bone, setting down what you find. When you stand there is nothing left of it worth the name.${tail}`, "study");
    // What you found is the world speaking: the lore look (rome, 2026-11-07).
    const found = study.line(z, tmpl, "dead");
    if (found) z.send(session, found, "lore");
    z.roomFeed(session.roomId, `${session.name} kneels over the dead ${tmpl.name.replace(/^(a|an|the) /i, "")} and takes it apart, taking notes.`, session.pubkey, false);
  } else {
    // AND SAY WHAT YOU SAW (rome, 2026-08-21): the close read is the same one
    // `look` gives (ai.creatureRead), so a clause added to a close look reaches
    // the journal too.
    z.send(session, `You watch ${tmpl.name} ${study.DOING[doing]} a while and set down what you see.${tail}`, "study");
    // What you saw is the world speaking: the lore look (rome, 2026-11-07).
    z.send(session, [ai.creatureRead(z, visible!, session.pubkey),
      // What it eats is for the journal to tell, not the room's text (rome, 2026-11-06).
      ...adds.filter((b) => b !== "feeding").map((b) => study.line(z, tmpl, b))].filter(Boolean).join("\n"), "lore");
    z.roomFeed(session.roomId, `${session.name} watches ${tmpl.name}, taking notes.`, session.pubkey, false);
  }
  z.sendCtx(session); // drop the now-redundant `study` chip without waiting for the next refresh
}

export async function cmdJournal(z: ZoneDO, session: Session, arg = "", modal = false): Promise<void> {
  const ids = (await carriedJournals(z, session)).map((b) => b.journalId!);
  // At a gate the lockbox and vault are within reach (the gatehouse is where you
  // sit and READ), so pull the pages straight out of storage if it's not in the
  // pack. Writing still wants it in hand — see cmdStudy; this is a read only.
  if (!ids.length && z.world!.entryRooms.has(session.roomId)) {
    const stored = (await storedJournals(z, session)).find((c) => c.journalId);
    if (stored?.journalId) ids.push(stored.journalId);
  }
  if (!ids.length) {
    const where = await whereIsJournal(z, session);
    return z.send(session, where === "stored"
      ? "Your journal's in the lockbox. Fetch it out to read or write in it."
      : "You carry no journal. The keeper sells them, fairly priced.");
  }
  // Every book you hold opens at once — the best account of a creature wins,
  // whichever cover it's written in (someone else's hunting, now yours).
  // The books read as one: what any of them has seen, and the most kills any
  // of them counts.
  const byMob = new Map<string, { templateId: string; kills: number; seen: Set<string>; met: Set<string> }>();
  for (const id of ids) {
    for (const r of await journalLoad(z.env.DB, id)) {
      const cur = byMob.get(r.templateId) ?? { templateId: r.templateId, kills: 0, seen: new Set<string>(), met: new Set<string>() };
      cur.kills = Math.max(cur.kills, r.kills);
      for (const b of study.parseSeen(r.seen)) cur.seen.add(b);
      for (const m of r.met.split(",")) if (m) cur.met.add(m);
      byMob.set(r.templateId, cur);
    }
  }
  const rows = [...byMob.values()];
  session.studied = new Map(rows.map((r) => [r.templateId, new Set(r.seen)])); // free refresh of the chip cache — the rows are already in hand
  if (ids.length && (await carriedJournals(z, session)).length) session.studiedKey = journalKey(session); // read from the books in hand, not from storage
  const world = z.world!;
  const entries = rows
    .map((r) => {
      const tmpl = world.mobTemplates.get(r.templateId);
      if (!tmpl) return null;
      const tier = journalTier(r.kills, r.seen, tmpl.id, tmpl.level);
      const e: any = { id: tmpl.id, name: tmpl.name, tier, kills: r.kills, studied: r.seen.size ? 1 : 0, want: killsForAccount(tmpl.level) };
      if (tier >= 1) { e.nature = creatureNature(tmpl.id); e.note = tmpl.description; }
      // ONE LINE PER BEHAVIOUR SEEN (study.ts), in the order the book keeps
      // them, and nothing at all for the ones it has not, or the animal lacks.
      e.seen = study.BEHAVIOURS.filter((b) => r.seen.has(b)).map((b) => ({ k: b, text: study.line(z, tmpl, b) })).filter((x) => x.text);
      // WHAT IT SOUNDS LIKE AND WHAT IT LEAVES (rome, 2026-10-24), once you have
      // watched it going about its business: after that, the noise through
      // the wall and the prints in the muck mean something.
      if (r.seen.has("about")) {
        const sound = study.soundLine(z, tmpl.id);
        const tracks = study.trackLine(z, tmpl.id);
        if (sound) e.sound = sound;
        if (tracks) e.tracks = tracks;
      }
      // Where this book has met it, in the order it did.
      if (tier >= 1) {
        const met = [...r.met].map((m) => REGION_LABELS[m]).filter(Boolean);
        if (met.length) e.met = `Met in ${study.listOf(met)}.`;
        // A rare blood is a form of something; the base names the forms met.
        const base = z.variantBase.get(tmpl.id);
        if (base && world.mobTemplates.get(base)) e.formOf = `A rare blood of ${world.mobTemplates.get(base)!.name}.`;
        const forms = rows.filter((o) => z.variantBase.get(o.templateId) === tmpl.id)
          .map((o) => world.mobTemplates.get(o.templateId)?.name).filter(Boolean) as string[];
        if (forms.length) e.forms = `Its rarer forms you have met: ${study.listOf(forms)}.`;
      }
      // What the page still wants, said by the server so the client holds no rule.
      if (tier < 3) {
        const need = killsForAccount(tmpl.level) - r.kills;
        const still = study.stillLine(tmpl.id, r.seen as Set<study.Behaviour>);
        const parts = [still ? still.charAt(0).toUpperCase() + still.slice(1) : "", need > 0 ? `${need} more kill${need === 1 ? "" : "s"}` : ""].filter(Boolean);
        e.lock = parts.length ? `${parts.join("; and ")} for the full account.` : "";
      }
      if (tier >= 3) {
        // WHAT THE FULL ACCOUNT IS ACTUALLY FOR (2026-08-06). Tier 3 is the most
        // expensive text in the game — study, then three kills on a boss and
        // eight on a rat — and until now it paid out in NUMBERS plus the same
        // creatureNature() sentence tier 1 already gave you, shared between 47
        // templates and 14 behaviour families. So the page you worked for said
        // exactly what every other scavenger's page said.
        //
        // MOB_LORE (detail.ts) is the third thing and the only one of the three
        // that is knowledge: where the creature came from, what it wants, and
        // what the world did to make it. It is the one place the history is
        // allowed to be stated plainly, because you wrote it yourself, in your
        // own book, after learning the animal properly.
        e.lore = MOB_LORE[tmpl.id];
        e.level = tmpl.level;
        e.hp = tmpl.max_hp;
        e.dmg = `${tmpl.dmg_min}–${tmpl.dmg_max}`;
        e.armor = tmpl.armor;
        e.boss = tmpl.is_boss ? 1 : 0;
        const loot = tmpl.loot_item ? world.itemTemplates.get(tmpl.loot_item) : null;
        if (loot) e.loot = loot.name;
      }
      return e;
    })
    .filter(Boolean)
    .sort((a: any, b: any) => (b.tier - a.tier) || a.name.localeCompare(b.name));
  // The marks ledger: what these books have SEEN — studied or killed. Read only,
  // and it never lists a trait you have not met wearing it.
  //
  // THE MARKS GO IN THE BOOK, NOT IN THE ROOM (rome, 2026-08-25). They used to
  // be appended to the sentence that OPENS the journal, so the one part of the
  // page a player earns by studying and killing scrolled past in the chat while
  // the modal beside it — the thing that IS the journal — had no idea they
  // existed. That also meant this load ran after the payload had already gone
  // out; it happens first now, and the marks ride with the entries.
  //
  // GROUPED BY WHAT WEARS THEM. A flat alphabetical list told you what `jealous`
  // does and never that it is a carrion-eater's mark, which is the half that
  // says where to go looking. A trait belonging to more than one kind is listed
  // under EACH — bone-cracker is worn by scavengers AND by vermin, and a book
  // that picked one of them would be lying about where to look. Flaws are
  // flagged: the pools already know which side of the lottery a mark came off,
  // and that is exactly the sort of thing a hunter's book carries.
  const traitSet = new Set<string>();
  for (const id of ids) for (const t of await journalTraitsLoad(z.env.DB, id)) traitSet.add(t);
  const marks: { kind: string; traits: { name: string; does: string; flaw: boolean }[] }[] = [];
  for (const [fam, pool] of Object.entries(MOB_TRAITS)) {
    const seen = (list: string[], flaw: boolean) => list
      .filter((t) => traitSet.has(t) && MOB_TRAIT_DOES[t])
      .map((t) => ({ name: t, does: MOB_TRAIT_DOES[t], flaw }));
    const rows = [...seen(pool.good, false), ...seen(pool.bad, true)];
    if (rows.length) marks.push({ kind: MOB_FAMILY_NAME[fam] ?? fam, traits: rows });
  }
  const many = ids.length > 1;
  // THE TEXT JOURNAL (rome, 2026-10-24): the book reads in the log too, word
  // for word what the modal shows. 'journal <creature>' turns to one page and
  // reads it out; bare 'journal' opens the book and lists its pages.
  if (arg) {
    const e = entries.find((x: any) => nameMatches(x.name, arg.toLowerCase()));
    return z.send(session, e ? journalPageText(e) : "Nothing by that name is written in your journal.", "study");
  }
  // THE CHIP OPENS THE BOOK, THE WORD READS IT (rome, 2026-10-24), the same as
  // the inventory: the chip pops the modal, typed 'journal' prints the text.
  if (modal) {
    try {
      session.ws.send(JSON.stringify({ v: 0, t: "journal", entries, marks }));
    } catch {}
    return;
  }
  if (!entries.length) {
    return z.send(session, `You open the journal${many ? "s" : ""}. ${many ? "Their" : "Its"} pages are blank — study a thing, and kill a few, and ${many ? "they" : "it"} will fill.`);
  }
  const list = entries.map((e: any) => `  ${e.name} — ${JOURNAL_TIER[e.tier] ?? "noted"}, ${e.kills} kill${e.kills === 1 ? "" : "s"}`);
  const markLines = marks.flatMap((g) => [`  ${g.kind}:`, ...g.traits.map((t) => `    ${t.name}${t.flaw ? " (a flaw)" : ""} — ${t.does}`)]);
  z.send(session, [`You open the journal${many ? "s" : ""}. ${entries.length} creature${entries.length === 1 ? "" : "s"} written down:`, ...list,
    ...(markLines.length ? ["Marks you have met:", ...markLines] : []),
    "('journal <creature>' to read its page)"].join("\n"), "study");
}

// The page names of the book's tiers (the modal's own JTIER says the same).
const JOURNAL_TIER: Record<number, string> = { 1: "sighted", 2: "hunted", 3: "known cold" };
const SEEN_WORD: Record<string, string> = { asleep: "Asleep", feeding: "Feeding", hungry: "Hungry", dead: "Dead" };

// One page of the book as text: the same fields, in the same order, the modal
// lays out (public.ts renderJournal).
export function journalPageText(e: any): string {
  const out: string[] = [`${e.name}${e.boss ? " (throne)" : ""} — ${JOURNAL_TIER[e.tier] ?? "noted"}, ${e.kills} kill${e.kills === 1 ? "" : "s"}`];
  for (const k of ["formOf", "nature", "note"]) if (e[k]) out.push(e[k]);
  for (const sn of e.seen ?? []) out.push(`${SEEN_WORD[sn.k] ?? sn.k}. ${sn.text}`);
  if (e.sound) out.push(`Its sound. ${e.sound}`);
  if (e.tracks) out.push(`Its prints. ${e.tracks}`);
  if (e.met) out.push(e.met);
  if (e.forms) out.push(e.forms);
  if (e.lore) out.push(e.lore);
  if (e.tier >= 3) out.push(`level ${e.level} · hp ${e.hp} · damage ${e.dmg} · armour ${e.armor}${e.loot ? ` · drops ${e.loot}` : ""}`);
  else if (e.lock) out.push(e.lock);
  return out.join("\n");
}

// ---- the engraving: what the steel remembers (077) ----
// The ledger line for a marked piece, read off gear_deeds. Counts framed as
// prose, never a stat block — the dungeon attests it, so it can't be faked,
// farmed, or inflated. A fresh mark reads short; a storied one reads like a
// warning. ("This notched greatsword has 214 kills, went past the black door
// twice, and its last three owners died holding it.")
export async function gearLedger(z: ZoneDO, loreId: string): Promise<string> {
  // A carving rides the same key, and says how it was cut and by whom (358).
  const cut = await carving.carriedLine(z, loreId);
  if (cut !== null) return cut;
  const d = await deedsLoad(z.env.DB, loreId);
  if (!d) return "";
  const bits: string[] = [];
  if (d.kills > 0) bits.push(`${d.kills} kill${d.kills === 1 ? "" : "s"}`);
  if (d.descents > 0) bits.push(d.descents === 1 ? "one descent past the black door" : `${d.descents} descents past the black door`);
  bits.push(d.owners === 1 ? "one owner" : `${d.owners} owners`);
  if (d.deaths > 0) bits.push(d.deaths === 1 ? "one of them died holding it" : `${d.deaths} died holding it`);
  return ` The gate's mark is cut into it — the ledger reads: ${bits.join("; ")}.`;
}

// ---- what the keeper tells you: the region's story, across the hatch -------
//
// The stories live in zone-data.GATE_TELLINGS, keyed by the REGION OF THE GATE
// ROOM — so the door you ran for decides what you find out. See that block for
// why this is the gatehouse's job and not a set of NPCs standing out in the
// dark, which is where I put it the first time and was wrong.

// Your place in each telling, off the player row: "gate:4,wood:9". Unparseable
// junk decays to "not started", which is the only safe way to fail: a corrupt
// cell costs somebody the top of a story, never a 500.
export function keeperTold(packed: string | null | undefined): Map<string, number> {
  const told = new Map<string, number>();
  for (const part of (packed ?? "").split(",")) {
    const at = part.lastIndexOf(":");
    if (at <= 0) continue;
    const band = part.slice(0, at);
    const n = Number(part.slice(at + 1));
    if ((GATE_TELLINGS[band as Region] || GATE_HOUSES[band]) && Number.isFinite(n) && n >= 0) told.set(band, Math.floor(n));
  }
  return told;
}

function packKeeperTold(told: Map<string, number>): string {
  return [...told].map(([band, n]) => `${band}:${n}`).join(",");
}

// WHO IS TALKING (rome, 2026-10-18): most tellings open straight on the quote,
// written as if you were already looking at him, and in the log a bare quote
// is just a voice from nowhere. So the keeper is named on the way out, not in
// the data: after the first sentence he speaks ("Twice a day," the keeper
// says. "It has been..."), or, for a one-sentence quote, on the "He" that
// follows it. A line that already names him is left alone.
// "Tonight" said by daylight (rome, 2026-11-12: "hard cold tonight" in the
// morning): these turns run at any hour, so by day he says today.
export function byDay(line: string, now = Date.now()): string {
  return isNight(now) ? line : line.replace(/\bTonight\b/g, "Today").replace(/\btonight\b/g, "today");
}
export function keeperVoiced(line: string): string {
  if (/keeper/i.test(line)) return line;
  if (line.startsWith("He ")) return "The keeper " + line.slice(3);
  const open = line.indexOf('"');
  const close = open < 0 ? -1 : line.indexOf('"', open + 1);
  if (close < 0) return line;
  const inner = line.slice(open + 1, close);
  const after = line.slice(close + 1);
  if (/^ he (says|said)\b/.test(after)) return line.slice(0, close + 1) + " the keeper" + after.slice(3);
  const lead = (s: string) => s.endsWith(".") ? s.slice(0, -1) + "," : s;
  const m = /[.?!](?=\s+["A-Z])/.exec(inner);
  if (m) {
    const first = inner.slice(0, m.index + 1), rest = inner.slice(m.index + 1).trimStart();
    return line.slice(0, open) + '"' + lead(first) + '" the keeper says. "' + rest + '"' + after;
  }
  if (after.startsWith(" He ")) return line.slice(0, close + 1) + " The keeper " + after.slice(4);
  return line.slice(0, open) + '"' + lead(inner) + '" the keeper says.' + after;
}

// One line of the local story for somebody sitting behind the door. Returns true
// if the keeper spoke, which the caller uses to hold the gatehouse's own
// atmosphere back for that beat — a man talking and the fire settling should
// never arrive on the same breath.
//
// Caller guarantees they are in the gatehouse. session.roomId is still the GATE
// they came in by while they are behind the door (outOfWorld leaves it alone),
// which is exactly the key we want.
export function keeperTells(z: ZoneDO, session: Session, now: number): boolean {
  // Exactly one line per stay behind the door: armed when you come in, spent the
  // moment he uses it. See KEEPER_DELAY_MIN_MS for why this is not a drip.
  if (!session.keeperDueAt || now < session.keeperDueAt) return false;
  // WHICH STORY IS WHICH DOOR (2026-08-20). regionOf() reads "gate" for EVERY
  // entry room — it checks entryRooms before the room's own region column — so
  // keying the telling on it made every gatehouse in the world (road, wood,
  // mountain, crossing) tell the FORTRESS story, and GATE_TELLINGS["road" |
  // "wood" | "mountain"] were unreachable dead content. The telling keys on the
  // gate ROOM'S OWN region, as the design note in zone-data always said: the
  // door you ran for decides what you find out. The old fortress gates declare
  // no region, so they fall back to "gate" exactly as they always did. (The
  // crossing got its telling 2026-08-29; the `lines` check below still stands
  // for any band that gets a gate before it gets a story.)
  // THE OPEN GROUND IS THE FORTRESS'S OWN (mig 366): the Village Smithy stands
  // under its walls, so its keeper tells the garrison's story and keeps your
  // place in it with the other fortress doors.
  const own = z.world!.rooms.get(session.roomId)?.region;
  const band = (own === "out" ? "gate" : own as Region | undefined) || "gate";
  const house = GATE_HOUSES[session.roomId]; // three in the north are nowhere near Unthank, and have a story each (gate-houses.ts)
  const lines = house?.tells ?? GATE_TELLINGS[band as Region];
  if (!lines?.length) return false; // a band with no telling written yet keeps its own quiet
  // THE RARE ASIDE (2026-08-29): now and then he says the other thing instead —
  // the story with a door inside it, from his own ground. It deliberately does
  // NOT touch keeperTold: the region's telling is eleven lines and stays eleven
  // lines, and this is a night he talked about something else rather than a page
  // torn out of it. Keyed like the telling, so no keeper knows a door that is
  // not on his ground, and the road knows none because the road has none.
  // THE WEATHER FIRST, WHEN THERE IS ANY (rome, 2026-08-31). Thirty arcs run in
  // this world and every one of them was learned by being caught in it. The man
  // who has sat behind this hatch for two centuries knows them all, and he is
  // the institution the information toll is supposed to be paid to — so if
  // something is happening on HIS ground he will generally say so, because it is
  // the more useful thing to say than the next line of a story he has told a
  // thousand times.
  //
  // COUPLED: only an arc that is actually live, telegraph through aftermath. You
  // learn the tide by asking on a day the tide is out. And only his own band,
  // plus the sky, which is everybody's — no keeper knows another man's weather.
  //
  // Like the door aside, this does NOT touch keeperTold: the region's telling is
  // eleven lines and stays eleven lines. A night he talked about the fog is not
  // a page torn out of it.
  // HIS OWN GROUND'S WEATHER, AS HIS SLATE HAS IT (rome, 2026-11-12): the rain,
  // fog, cold and wind lie on some grounds and not others, and every keeper told
  // the Halls' hard frost to a gate standing clear. Weather that names its grounds
  // is told only where it lies; the rest of the sky (crows, eclipse) is everyone's.
  const ground = events.wxGround(z, session.roomId);
  const live = Object.keys(ARC_TELLINGS).filter((id) => {
    const owner = ARC_BAND[id];
    if (owner !== null && owner !== band) return false;
    const st = z.events.get(id);
    if (owner === null && st?.bands?.length && (!st.bands.includes(ground) || st.phase === "aftermath")) return false; // gone off the slate, gone from his mouth
    return events.phaseOf(z, id) !== "idle" && saidAt(session.roomId, ARC_TELLINGS[id]!).length > 0;
  });
  if (live.length && chance(ARC_TELLING_ODDS)) {
    session.keeperDueAt = 0;
    z.send(session, keeperVoiced(byDay(pick(saidAt(session.roomId, ARC_TELLINGS[pick(live)]!)), now)), "lore");
    return true;
  }
  // HIS OWN DOOR (audit 6.1): a man-hunter loose in his country, a hunter laid up
  // close by, thin hunters about, the weather at his own house (doortalk.ts).
  const door = doortalk.troubleLine(z, session, now);
  if (door && chance(KEEPER_DOOR_ODDS)) {
    session.keeperDueAt = 0;
    z.send(session, keeperVoiced(byDay(door, now)), "lore");
    return true;
  }
  // NEWS (rome, 2026-11-02): what has happened lately, from anywhere, as he
  // heard it and as well as he still remembers it (chronicle.ts). His own
  // country's first (6.1).
  if (chronicle.keeperNews(z, session, now)) { session.keeperDueAt = 0; return true; }
  const aside = DOOR_TELLINGS[band as Region];
  if (aside?.length && chance(DOOR_TELLING_ODDS)) {
    session.keeperDueAt = 0;
    z.send(session, keeperVoiced(pick(aside)), "lore");
    return true;
  }
  const story = house ? session.roomId : band, heard = session.keeperTold.get(story) ?? 0;
  // Past the last line he begins again from the top. Not a fallback for running
  // out of content — it is the truest thing about him. He has told this to every
  // wanderer who ever sat here and he will tell it to the next one.
  session.keeperDueAt = 0;
  session.keeperTold.set(story, heard + 1);
  // NOT the "amb" class, even though this rides the ambience beat: the client
  // DROPS every "amb" line while the tutorial guide is up (public.ts), and the
  // index advances server-side either way — a new player at the bench would lose
  // the opening of a story and never know.
  //
  // AND NOT "study" ANY MORE EITHER (rome, 2026-08-31). That was the knowledge
  // channel and it was honest, but it carries no styling of its own, so every
  // telling printed in the log's ordinary grey — the same grey as dry bones
  // clattering somewhere below. The single highest-value text in the game, from
  // the one man who explains anything, read as scenery. "lore" is the same
  // never-hushed channel with a face: bone-coloured, italic, and ruled down the
  // left, which nothing else in the log wears. It keeps study's sound.
  z.send(session, keeperVoiced(lines[heard % lines.length]!), "lore");
  // Written as it is heard: one small update per VISIT, which is as cold as a
  // write gets.
  void setKeeperTold(z.env.DB, session.pubkey, packKeeperTold(session.keeperTold))
    .catch(() => { /* a lost place in a story is not worth a thrown tick */ });
  return true;
}

/**
 * THE LAST HAND. One line about what is ON a piece of gear the world laid down,
 * printed as you lift it — evidence, never a conclusion. See LAST_HAND for the
 * law; the short of it is that the band says who dies in this country and the
 * wear says how they stopped, and the player does the rest of the arithmetic.
 *
 * Callers must have already established that this piece has no history anybody
 * SAW: not stamped onto the floor by a drop, a corpse or a coffer, and not
 * carrying a loreId — an engraved piece has a real ledger of owners, and
 * inventing a dead man for it would argue with the ledger.
 *
 * Derived from itemId@roomId, so it holds still for as long as this piece lies
 * in this room and the next one the world puts down elsewhere is somebody else.
 * Returns "" for a band with no pool, which is a silence, not a bug.
 */
export function lastHand(itemId: string, roomId: string, band: string, condition: number): string {
  if (UNMADE.has(itemId)) return ""; // a rock had no owner to lose it
  const pools = LAST_HAND[band];
  if (!pools) return "";
  // The same cut the gear sheet reads: it failed somebody / it served somebody /
  // they never got the good out of it. rollGearCondition's scavenged roll is
  // 32-78 with a rare 90+, so all three tiers are reachable off the floor.
  const tier = condition >= 90 ? 2 : condition >= 58 ? 1 : 0;
  const pool = pools[tier];
  if (!pool.length) return "";
  const line = pool[hashSeed(`${itemId}@${roomId}`) % pool.length];
  // The verdict, on its own salt — so whether this piece carries one is as fixed
  // as which line it carries — and on its own bits off that hash for the pick, so
  // the two draws cannot walk in step.
  //
  // A PRIMARY THAT IS ALREADY TWO SENTENCES NEVER TAKES ONE. A third of the pool
  // closes on its own second sentence — "It has taken exactly one bad blow. That
  // is the whole of its history." — which IS a verdict, and hanging another on it
  // gave three sentences that all landed the same punch. Gating on raw length
  // instead was the first try and it was the wrong cut: it went after long lines
  // rather than finished ones, and cost a sixth of the variety to do it.
  if (/[.!?] [A-Z]/.test(line)) return line;
  const h = hashSeed(`${itemId}@${roomId}|end`);
  const ends = LAST_HAND_END[tier];
  if (h % 20 >= 13) return line;
  const end = ends[(h >>> 5) % ends.length];
  // A cap on the PAIR, not on the primary. Long line plus long verdict is the
  // only combination that actually reads as a paragraph, and cutting on the
  // primary alone to prevent it threw away a sixth of the variety to catch a
  // handful of cases. This drops the tail only where the two together would run
  // over, so every short line keeps every verdict it could have had.
  return line.length + end.length > 148 ? line : `${line} ${end}`;
}