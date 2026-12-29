// THE LAKE FREEZES (2026-12-23; new-countries-plan.md, "Events"). One cold night does nothing
// to it. Snow lying on the north for long enough does, and then there is a floor from shore to
// shore, and the island is a walk.
//   the boat    is fast in it, wherever it was
//   the ice     holds whoever goes light. Under a load it bends, and somebody who stands
//               about on it with one goes through (the load is the game's own: NOISY_LOAD)
//   the thaw    the snow goes, and for a while nobody is light enough. Then it opens
// Going through costs what a swim costs and a bit less, never the last of you, and you come
// up at a landing. Nothing on you is lost. (boat.ts, lake.ts, wild-places.ts, routes.ts)
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { NOISY_LOAD } from "./zone-data";
import { DUCK, DUCK_PLACES, LAKE_COUNTRY, LAKE_ROOMS, SWIMS } from "./works-life";
import { hpLabel } from "./util";
import { pick } from "./rng";
import { soak } from "./cough";
import { arc, feedRooms, over, phase } from "./arcs";
import { rush } from "./wild-step";
import { boat, inks, LOWER } from "./boat";
import { FAR_ICE } from "./far-ice";

export const SNOW_LIES_MS = 90 * 60_000;     // before there is any ice on it
export const SKIN_MS = 10 * 60_000;           // from the first skin to a floor
export const ROTTEN_MS = 10 * 60_000;         // from the last of the snow to open water
export const STANDS_MS = 7_000;                // how long it takes to give, under somebody it will not hold
export const UNDER_COST = 0.3;                  // of your whole health, and never the last of it
const LANDINGS = ["the-north-landing", "the-south-landing", "the-island-landing", "the-bare-rock", "the-walls-end"];
/** The two boats, which are something to stand in. */
const boats = (z: ZoneDO): Set<string> => new Set([boat(z).at, boat(z, LOWER).at]);
const HOLE_MS = 10 * 60_000;

/** There is ice from shore to shore: good, or going. */
export const iced = (z: ZoneDO): boolean => { const p = phase(z, "lakeice"); return p === "active" || p === "aftermath"; };
export const icedAt = (z: ZoneDO, room: string): boolean => LAKE_ROOMS.has(room) && iced(z);
const rotten = (z: ZoneDO): boolean => phase(z, "lakeice") === "aftermath";

const country = (z: ZoneDO, line: string): void => { feedRooms(z, LAKE_COUNTRY, line); for (const r of LAKE_COUNTRY) z.refreshRoomCtx(r); };
export function tick(z: ZoneDO, now: number): void {
  if (!z.world?.rooms.has("the-north-landing")) return;
  const st = arc(z, "lakeice"), snow = (z.snowLow?.north ?? 0) > now;
  switch (st.phase) {
    case "idle": {
      if (!snow) { st.data = undefined; return; }
      if (!st.data) { st.data = String(now); z.markSimDirty(); return; }
      if (now - Number(st.data) < SNOW_LIES_MS) return;
      st.phase = "telegraph";
      st.until = now + SKIN_MS;
      country(z, "There is a skin on the lake. It ticks, all along the edge, and every little while something under it lets out a long low note.");
      return;
    }
    case "telegraph":
      if (!snow) { over(st); country(z, "The skin on the lake has gone to pieces, and the pieces are knocking together along the edge."); return; }
      if (now < st.until) return;
      st.phase = "active";
      st.until = Number.MAX_SAFE_INTEGER;
      freezes(z, now);
      return;
    case "active":
      under(z, now);
      if (snow) return;
      st.phase = "aftermath";
      st.until = now + ROTTEN_MS;
      country(z, "There is water on top of the ice. A crack goes across the lake from one side to the other, and you hear it start and you hear it arrive.");
      return;
    default:
      if (now < st.until) return under(z, now);
      opens(z, now);
      over(st);
      country(z, "The ice goes. It goes in the middle first, with a noise like a street of doors, and by the time it has finished there is a lake there, moving.");
  }
}
function freezes(z: ZoneDO, now: number): void {
  const dry = DUCK_PLACES.filter((r) => !LAKE_ROOMS.has(r) && z.world!.rooms.has(r));
  if (dry.length) { const to = pick(dry); for (const c of [...z.creatures.values()]) if (c.templateId === DUCK && LAKE_ROOMS.has(c.roomId) && !c.target) rush(z, c, to, now); }
  country(z, "The lake has stopped. It is white from this side to the other, and flat, and there is not a sound off it anywhere.");
}

// ---- who it will not hold --------------------------------------------------------------------------
const bends = new WeakMap<Session, { room: string; at: number }>();
const holes = new WeakMap<ZoneDO, Map<string, number>>();
function under(z: ZoneDO, now: number): void {
  const dry = boats(z); // whoever is by the boat has something to stand in
  for (const s of [...z.sessions.values()]) {
    if (!LAKE_ROOMS.has(s.roomId) || dry.has(s.roomId) || s.hp <= 0 || z.outOfWorld(s) || (!rotten(z) && z.loadOf(s) <= NOISY_LOAD)) { bends.delete(s); continue; }
    const b = bends.get(s);
    if (b?.room !== s.roomId) {
      bends.set(s, { room: s.roomId, at: now });
      z.send(s, rotten(z) ? "The ice is soft on top, and it gives where you put your foot, and comes up again slower than it went." : "The ice bends. It does it without a sound, and then it makes one, and a white line runs out from under each of your feet.", "dmgin");
      continue;
    }
    if (now - b.at < STANDS_MS) continue;
    through(z, s, now);
    const h = holes.get(z) ?? new Map<string, number>();
    holes.set(z, h);
    h.set(b.room, now + HOLE_MS);
  }
}
/** Into the lake, and out of it at the nearest landing. */
function through(z: ZoneDO, s: Session, now: number): void {
  bends.delete(s);
  const from = s.roomId, to = [...LANDINGS].sort((a, b) => z.roomDist(from, a) - z.roomDist(from, b))[0]!;
  s.hp -= Math.min(s.hp - 1, Math.round(s.maxHp * UNDER_COST));
  s.target = null;
  s.resting = false;
  s.seizedBy = undefined;
  for (const c of z.creatures.values()) if (c.target === s.pubkey && c.roomId === from) c.target = null;
  soak(s, now);
  z.roomFeed(from, `The ice opens under ${s.name}, and shuts. There is a hole, with black water in it, and nobody.`, s.pubkey, false);
  z.roomSound(from, "Something cracks {dir}, very loud, and there is a splash under it.", undefined, undefined, true);
  s.roomId = to;
  s.movedAt = now;
  z.sendStatus(s);
  z.send(s, `It opens. You are under it, in the green light, and it is a floor again over your head. You go along it on your hands until there is a place where there is none of it, and that is the landing. [${hpLabel(s.hp, s.maxHp)}]`, "dmgin big");
  z.send(s, z.enterDescribe(s));
  inks(z, s);
  z.roomFeed(to, `${s.name} comes up through the broken ice at the edge, on hands and knees, streaming.`, s.pubkey, false);
  z.refreshRoomCtx(from);
  z.refreshRoomCtx(to);
}
/** Open water again. Whoever is still on it is in it; and nothing that cannot swim is left out there. */
function opens(z: ZoneDO, now: number): void {
  const dry = boats(z);
  for (const s of [...z.sessions.values()]) if (LAKE_ROOMS.has(s.roomId) && !dry.has(s.roomId) && s.hp > 0 && !z.outOfWorld(s)) through(z, s, now);
  for (const c of [...z.creatures.values()]) {
    if (!LAKE_ROOMS.has(c.roomId) || SWIMS.has(c.templateId)) continue;
    c.target = null;
    rush(z, c, [...LANDINGS.slice(0, 2)].sort((a, b) => z.roomDist(c.roomId, a) - z.roomDist(c.roomId, b))[0]!, now);
  }
  holes.delete(z);
}

// ---- what there is to see -----------------------------------------------------------------------------
export const ICE_LINE = " The lake is frozen from shore to shore, and nothing under it is taking a line today.";
export function lookLines(z: ZoneDO, room: string, now = Date.now()): string[] {
  return icedAt(z, room) && (holes.get(z)?.get(room) ?? 0) > now ? ["There is a hole in the ice here, with black water in it, and pieces turning round in the water."] : [];
}
/** The open water's own words are about a boat. These are the same places, walked over. */
export const ON_THE_ICE: Record<string, string> = {
  ...FAR_ICE,
  "the-north-water": "Ice, out past the end of the jetty, grey and thick as a step. Through it the bottom goes down in three, green, then brown, then nothing. From here the shore looks very tidy, like something put out on a shelf.",
  "the-weed-beds": "Long weed is standing up inside the ice, all combed one way, with every bubble that was going up through it stopped where it was. Between the stems there is a dim brown place like the inside of a barn, and you are on its roof.",
  "the-boats-way": "The deep line out from the shore. The ice is darker here, a road's width of it, where the boat has gone up and down all year. The island is a good way off, with its one roof, and the dark road bends away east to reach it. Something goes by underneath, a good way down, and takes its time.",
  "the-cold-water": "The spring in the bed of the lake has kept the ice thin here, and as clear as air. There is a good deal of water under it, and you can see all of it. The bottom is a very long way down, and sharp.",
  "the-lily-water": "Lily pads are frozen into the ice from edge to edge, tilted, each with a rim of white. The stems go down from them as thick as a thumb. A long lane goes through the whole raft, as wide as a man's shoulders, and the ice in it is newer.",
  "the-lee-water": "The island keeps the wind off, and the ice here is black, without a mark on it. The trees stand on their heads in it to the last twig. So do you.",
  "the-dark-water": "The ice is the colour of strong tea, and then of the pot. It is the peat off the moss. You cannot see your own boots' shadow in it. When you stamp it sounds like a cellar door.",
  "the-drop-off": "Under the ice the bed runs along pale and plain, a few feet down, and comes to an edge, and there is no more of it. A chain goes over the edge. Its links are as long as a hand, and it is quite tight.",
  "the-still-water": "The middle of the lake, or it feels like it. It is quite flat, and it is the same in every direction. No sound comes off the shore. When you stand still the ice says one low word, and then something a long way off says it back.",
  "the-far-water": "Stone steps go up out of the ice on the island side, and there is nothing else near. The east shore is a line with dots on it. Down through the ice, at the limit of seeing, a row of straight dark shapes goes along the bottom, evenly, like the stumps of a hedge.",
  "the-drowned-timber": "Old timber lies on the bottom here, criss-cross, furred with weed, and you can look straight down on it. The small fish hang just under the ice, all facing outward. There is a way through among the logs, about as wide as a man, with the weed worn off it.",
  "the-windy-water": "The hills leave a gap on this side. The waves have frozen as they stood, short and steep, and you go up and down them like a ploughed field. An oar is set fast in one, blade up, that does not belong to any boat you have seen.",
  "the-rocking-water": "Two currents meet under here and neither will give way, and the ice has been pushed up between them in plates, one on another, as high as your chest. A pail, a shoe and a wooden spoon are frozen in along the ridge.",
  "the-islands-shadow": "Close in under the back of the island, where the rock goes straight up on one side. Roots hang down and go into the ice. Through it there is a flight of steps, drowned, and coming up to nothing.",
  "the-bright-water": "Pale sand lies not far under the ice, ribbed like the roof of a mouth, and the whole of the floor is lit from beneath by it. Your own shape goes along the bottom. It keeps a little behind.",
  "the-deep-hole": "The ice is dished here, very slightly, over a great many fathoms of nothing. It has gone white in rings, one inside another, and the smallest is about the size of a well. There is a taste of iron in the air above it.",
  "the-south-water": "The bottom comes up brown and soft under the ice, with the old road running out across it from the shore. You can walk along over it, stone by stone. There are wheel tracks in them.",
};
const SHORE: Record<string, [string, string][]> = {
  "the-east-shore": [["coming down to a hand's breadth of pebbles and a neat small lapping.", "coming down to a hand's breadth of pebbles, and then to the edge of the ice."]],
  "the-heron-shallows": [["Flat clear shallows over sand, no deeper than a hand for a long way out.", "Flat clear ice over sand, frozen to the bottom for a long way out."], ["Fish the size of needles hang in the warm part.", "Fish the size of needles are stopped in it, all facing the same way."]],
  "the-north-landing": [["goes out on piles over deep water,", "goes out on piles into the ice,"]],
};
export function roomText(z: ZoneDO, room: string, text: string): string {
  if (!iced(z)) return text;
  return ON_THE_ICE[room] ?? (SHORE[room] ?? []).reduce((t, [was, is]) => t.replace(was, is), text);
}
export const clause = (z: ZoneDO, room: string): string => !LAKE_COUNTRY.has(room) ? ""
  : phase(z, "lakeice") === "telegraph" ? " There is a skin of ice on the lake." : rotten(z) ? " There is water lying on the ice, and it cracks, and cracks." : "";
