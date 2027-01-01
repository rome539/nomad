// WHAT YOU WOULD HEAR STANDING HERE (rome, 2026-10-13). The page makes every
// sound itself, out of oscillators and filtered noise; all it needs from the
// world is a few plain facts about the place, and this is where they are
// decided. It rides the status frame as `amb`, and the tick pushes a fresh
// frame whenever it changes under someone standing still - the same way the
// sky does - so the rain is heard arriving, not on the next command.
//
// Nothing here is news. Every field is something the room's prose or the
// weather lines already say out loud; the sound only says it again.
import { iced, icedAt } from "./lake-ice";
import { PLACES_LAP, QUARRY_MINE, inForest } from "./north-places";
import * as lamps from "./goodleave-lamps";
import { NORTH_CREAK, NORTH_RUN, NORTH_DRIP, NORTH_SURF, NORTH_LEVELS, NORTH_FLOOR, GOODLEAVE_BURIED, GOODLEAVE_DECK } from "./north-ground";
import { airOf } from "./place-airs";
import { LAKE_COUNTRY } from "./works-life";
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import {
  OUTDOOR_ROOMS, SCREE_ROOMS, SPATE_ROOMS, ROAD_FORDS, FEN_ROOMS, SEA_ROOMS,
  GROUNDS_ROOMS, OVERWORKS_ROOMS, WARRENS_ROOMS, DEEP_ROOMS, INDOOR_ROOMS, OUTDOOR_REGIONS,
} from "./zone-data";
import * as events from "./events";
import * as lore from "./lore";
import * as den from "./den";
import { skyDark, isDusk, isDawn, terrainOf } from "./zone-util";

// THE PLACES THAT CREAK: built of timber, and saying so. Picked from the room
// ids and the prose (hulls, piers, lofts, huts, gibbets, scaffolds). A stand
// in the wood is only listed when it is a built one; the wood's living trees
// creak through the wind rule below instead. Add a room here and it creaks.
const LEVELS = new Set<string>(NORTH_LEVELS), DECK = new Set<string>(GOODLEAVE_DECK);
export const CREAK_ROOMS = new Set<string>([
  "the-rotted-scaffold", "the-bell-cote", "the-undermine",
  "the-crooked-gibbet", "the-hanging-hill", "the-gibbet-field",
  "the-tithe-barn",
  "the-charcoal-hut", "the-withy-hut", "the-hunters-stand", "the-fish-house",
  "the-reeves-loft", "the-lodge-loft", "the-mill", "the-black-hut",
  "the-plank-bridge", "the-carters-rest", "the-mill-loft", "the-drowned-mill",
  "the-plank-crossing", "the-herds-hut", "the-winding-house", "the-ditch-end",
  "the-rush-shore",
  "the-ferry-house", "the-ferry-boat", "the-wreck-ribs", "the-boat-graves",
  "the-boat-house", "the-first-pier", "the-second-pier", "the-third-pier",
  "the-fourth-pier", "the-pier-foot", "the-plank-span", "the-plank-run",
  "the-rope-bridge", "the-scaffold-stub", "the-gap", "the-signal-mast",
  "the-oar-store", "the-hurdle-store", "the-hook-hut", "the-eel-hut",
  "the-net-loft", "the-cart-shed", "the-tar-shed", "the-salt-store",
  "the-drying-frames", "the-starling", "the-creek-crossing",
  ...NORTH_CREAK,
]);

// WATER AND FIRE, ROOM BY ROOM, from what each room's own description says.
// Every id below was read, not matched: a dry stream bed, a "river of blocks",
// a wind that "streams" and a cold hearth full of nettles are all left out.
// A rule by band was tried first and was wrong both ways - every room of the
// deep dripped (a dry burrow, the king's hoard) and thirty-three rooms with a
// beck in them were silent.
//
// Running water you can hear. The spate, ford and fen sets are added to this.
export const RUN_ROOMS = new Set<string>([
  // the road's beck, mill and gill
  "the-shallow-ford", "the-plank-bridge", "the-broken-culvert", "the-drowned-ford", "the-postern-ditch",
  "the-drain-mouth", "the-culvert", "the-beck-mouth", "the-trap-line", "the-mill-leat", "the-drowned-mill",
  "the-tail-race", "the-osier-island", "the-hatchpool", "the-plank-crossing", "the-gill-pot", "the-rowan-gill", "the-white-race", "the-hand-ledge", "the-slack-below",
  "the-shepherds-ford", "the-beck-head", "the-beck-lane", "the-otter-holt", "the-flood-mead", "the-spring-line",
  "the-beck-stair", "the-well-house", "the-spring-head",
  // the dens' mill
  "the-mill-dam", "the-mill", "the-wheel-pit",
  // the mountain's burns
  "the-lower-beck", "the-alder-thicket", "the-clapper", "the-beck-narrows", "the-water-slide", "the-gravel-race",
  "the-fallen-birch", "the-force-pool", "the-glacier-mouth", "the-hidden-burn", "the-cut", "the-pothole", "the-sink",
  "the-water-notch", "the-valley-mouth", "the-far-shore-high", "the-valley-head", "the-braided-flats", "the-till",
  "the-step-in-the-floor", "the-blue-wall", "the-lower-fan", "the-moulin", "the-beck-fork", "the-water-lip",
  "the-melt-runnel", "the-melt-run",
  // the crossing's inland drainage
  "the-drain-cut", "the-outfall",
  // the deep's moving water
  "the-eel-run",
  // the cave under the wood (2026-11-22): its river, the streams in it, and the river heard through the floor
  "the-sump-mouth", "the-black-water", "the-glow-reach", "the-starry-roof", "the-river-shingle",
  "the-river-bend", "the-diggers-bridge", "the-foxfire-wall", "the-deep-run", "the-ford", "the-long-pool",
  "the-river-shelf", "the-narrowing", "the-rapids", "the-river-turn", "the-low-roof", "the-silt-banks",
  "the-glow-tunnel", "the-rising-water", "the-under-spring", "the-spring-foot", "the-spring-throat",
  "the-ditch-water", "the-wet-passage", "the-listening-floor", "the-fern-hole", "the-cold-sand",
  "the-bridge-end", "the-wet-ledge", "the-spring-gallery", "the-wet-cut", "the-salamander-pools",
  ...NORTH_RUN,
]);
// ...and water that is ALWAYS loud: falls, races, an open sluice.
export const FALLS_ROOMS = new Set<string>([
  "the-force", "the-lower-force", "the-upper-force", "the-dam-walk", "the-hanging-wood", "the-gill-narrows",
  "the-gill-foot", "the-stepping-stones", "the-resurgence", "the-weir",
  // the cave under the wood (2026-11-22): the falls, and the hole the falls roar up
  "the-falls-foot", "the-falls-pool", "the-sound-hole",
]);
// THE WIND KEPT DOWN (rome, 2026-11-11: in the Resurgence the snow raised the
// wind to a gale over the falls, and the two rang like an echo). Here the wind
// never goes past the mountain's ordinary wind; the snow and the water are as
// they were.
export const WIND_KEPT_DOWN = new Set<string>(["the-resurgence"]);
// Standing pools and inland gravel do not make breaking surf or river hiss.
export const QUIET_WATER_ROOMS = new Set<string>([
  "the-flashes", "the-wet-carr", "the-burn-flats", "the-peat-cuts",
  // the cave under the wood (2026-11-22): its still pools and standing water
  "the-under-pool", "the-wide-water", "the-still-reach", "the-deep-pool", "the-glass-pool", "the-pale-pools",
  "the-black-water-hall", "the-drowned-flags",
]);
// The sea, beyond the crossing.
export const SHORE_ROOMS = new Set<string>(["the-burn-mouth", "the-cobble-bank",
  ...NORTH_SURF,
]);
// Surfaces and water are explicit where the prose distinguishes them.
export const WOOD_FLOOR_ROOMS = new Set<string>(["the-plank-bridge", "the-rope-bridge", "the-plank-crossing", "the-first-pier", "the-second-pier", "the-third-pier", "the-fourth-pier"]);
export const LEAF_FLOOR_ROOMS = new Set<string>(["the-holly-brake", "the-close-dark", "the-turned-ground", "the-heart-of-it", "the-sunken-ditch", "the-deer-fence", "the-crooked-stand"]);
export const GRASS_FLOOR_ROOMS = new Set<string>(["the-first-clearing"]);
export const LAP_ROOMS = new Set<string>(["the-open-water", "the-salt-pool", "the-wet-hollow",
  ...PLACES_LAP, // the north country's lake (2026-12-22)
]);
export const CAVE_SURF_ROOMS = new Set<string>(["the-sea-cave", "the-blowhole"]);
// Water in the dark: dripping, standing, sweating out of the walls.
export const DRIP_ROOMS = new Set<string>([
  "sewer", "weeper-hall", "scullery", "well",
  "the-descent", "drowned-nave", "black-canal", "sunken-gallery", "weeping-cells", "sunken-throne",
  "drowned-barracks", "leech-pools", "tide-vault", "the-cistern", "drowned-court", "the-tide-gate",
  "the-under-weir", "the-breathing-hall", "the-tide-throat", "the-silt-chapel", "the-still-cradle",
  "the-sluice-walk", "the-chain-well", "the-flooded-cloister", "the-sunk-bell", "the-silt-bank",
  "the-drowned-kitchens", "the-sluice-gear",
  "the-choir-drain", "the-drain-run", "the-kings-stair", "the-waiting-hall", "the-gods-pool",
  "the-dripping-gallery", "the-sewer-slip", "pocket-of-air", "the-long-swallow", "the-sump",
  // the crossing's sea cave: the tide is in there, but what you hear inside
  // is it dripping off the roof (rome, 2026-10-13)
  "the-sea-cave", "the-sand-crawl", "the-drowned-chamber", "the-weed-gallery", "the-blowhole",
  "the-fallen-roof", "the-salt-pool",
  // the cave under the wood (2026-11-22): where its words say water drips, seeps or weeps
  "the-drip-stones", "the-dripping-ledge", "the-wet-step", "the-ditch-sink", "the-bears-wallow",
  "the-weeping-crawl", "the-seep-hall", "the-weeping-wall", "the-shaft-foot", "the-glow-crawl",
  "the-foxfire-hall", "the-blue-passage", "the-sheet-water",
  ...NORTH_DRIP,
]);
// UNDER STONE, with or without water: the hollow tone of a room with a great
// deal of rock around it. The deep, the warrens and the keep's own halls have
// it by band; these are the rooms elsewhere that are cut into the ground.
export const HOLLOW_ROOMS = new Set<string>(["the-kept-room", "the-mine-gallery", "the-camouflet", "the-last-shelter",
  ...GOODLEAVE_BURIED, ...QUARRY_MINE,
]);
// A fire actually burning. Twenty-five rooms have a hearth; this is the one
// whose prose says it is lit. The gatehouse's own hearth is `inside`.
export const FIRE_ROOMS = new Set<string>([
  "the-shieling",
  // and the cave's deep camp (2026-11-22), whose fire is kept
  "the-deep-camp",
  "the-alehouse", // Unthank's long fire, with the pot over it (2026-12-22)
]);

// WHAT EVERY OTHER STEP LANDS ON (rome, 2026-11-02: the Heart of It crunched
// in leaves and the Listening Stand beside it thudded like a flagged floor).
// The lists above were hand-picked and covered a few dozen rooms; everything
// else stepped on the plain floor. So every room now has a floor: its own
// entry here when the prose says it outright, else what its ground (terrainOf,
// the same reading that picks its picture) is made of, else a plain word in
// its text, else the plain step. A roof over you is always the plain step.
// Rain, snow, a ford in spate and the hand lists above still come first.
export const FLOOR_BY_ROOM: Record<string, string> = {
  ...NORTH_FLOOR, // the north road and Godleave (2026-12-22)
  // boards and planks you stand on
  "the-rotted-scaffold": "wood", "the-hunters-stand": "wood", "the-rush-shore": "wood",
  "the-rope-stage": "wood", "the-plank-span": "wood", "the-plank-run": "wood",
  "the-eel-hut": "wood", "the-net-loft": "wood", "the-eel-staithe": "wood",
  // standing in the water itself
  "the-shallow-ford": "wet", "the-drowned-ford": "wet", "the-far-south-turning": "wet",
  "the-flooded-ride": "wet", "the-brown-water": "wet", "the-standing-water": "wet",
  "the-sunk-fence": "wet", "the-osier-landing": "wet", "the-wet-ride": "wet",
  "the-third-channel": "wet", "the-fifth-channel": "wet",
  // laid stone underfoot, on ground whose kind would say otherwise
  "the-gate-arch": "", "the-hall-floor": "", "the-reeves-yard": "", "the-thorn-gap": "",
  "the-hawthorn-narrows": "", "the-hard": "", "the-capstan-stone": "", "the-far-hard": "",
  "the-marsh-hard": "", "the-well-yard": "", "the-shingle-stair": "", "the-paved-road": "",
  "the-turning-bay": "", "the-street": "", "the-cart-turn": "",
};
// ...by the kind of ground. "" is the plain step: rock, laid stone, beaten earth.
const FLOOR_OF_TERRAIN: Record<string, string> = {
  scree: "scree", boulder: "scree", gully: "scree", beck: "scree", shell: "scree", "road-gill": "scree",
  snow: "snow", glacier: "snow",
  cairn: "grass", fold: "grass", "corrie-floor": "grass", heath: "grass", glade: "grass",
  common: "grass", fields: "grass", eyot: "grass", "marsh-dyke": "grass", "road-moor": "grass",
  "road-hedges": "grass", "wood-bailey": "grass",
  wood: "leaves", "wood-holly": "leaves", "wood-birch": "leaves", "wood-felling": "leaves",
  "under-roots": "leaves", sunken: "leaves", "road-oaks": "leaves",
  wet: "mud", "wood-osier": "mud", marsh: "mud", "marsh-carr": "mud", "marsh-samphire": "mud",
  reed: "mud", alder: "mud",
  downs: "grass", "goodleave-far-downs": "grass", "unthank-churchyard": "grass", "unthank-green": "grass", levels: "mud",
  "hunting-oaks": "leaves", barrow: "grass", "hounds-lair": "grass", "lake-shore": "grass", // the six places (2026-12-22)
  ford: "wet",
};
// ...and ground that is no one kind (an unnamed hillside, a corrie's rim, the
// fortress grounds, a village) goes by the first plain word its text gives.
const FLOOR_MIXED = new Set(["", "corrie-rim", "the-dens"]);
const FLOOR_SAYS: [string, RegExp][] = [
  ["mud", /\b(mud|mire|bog|fen|peat|sodden|standing water)\b/i],
  ["scree", /\b(scree|gravel|shingle|loose stone)\b/i],
  ["grass", /\b(turf|grass|heather|moss)\b/i],
];
// THE CAVE HAS FLOORS TOO (2026-12-04). Under a roof every step was the plain
// one, so the whole cave sounded alike. Its grounds (zone-data CAVE_RULES) say
// what is underfoot: loose stone and rubble, sand, the wet, guano, roots and
// leaf-fall at the mouths, silk. Dressed stone and dry rock keep the plain step.
export const CAVE_FLOOR: Record<string, string> = {
  "cave-mouths": "leaves", "cave-roots": "grass", "cave-gallery": "grass", "cave-silk": "grass",
  "cave-rough": "scree", "cave-bones": "scree", "cave-ledge": "scree", "cave-hollow": "scree",
  "cave-workings": "scree", "stone-buried": "scree",
  "cave-wet": "mud", "cave-roost": "mud",
  "cave-dripstone": "wet", "cave-dark-river": "wet", "cave-glow-river": "wet", "stone-drowned": "wet",
};
const floorSeen = new Map<string, string>();
export function floorOf(roomId: string, desc: string, band: string, open: boolean): string {
  if (roomId in FLOOR_BY_ROOM) return FLOOR_BY_ROOM[roomId];
  if (!open) return band === "cave" ? CAVE_FLOOR[terrainOf(roomId, desc, band)] ?? "" : "";
  let f = floorSeen.get(roomId);
  if (f !== undefined) return f;
  const t = terrainOf(roomId, desc, band);
  f = FLOOR_OF_TERRAIN[t] ?? "";
  if (!f && FLOOR_MIXED.has(t)) for (const [g, re] of FLOOR_SAYS) if (re.test(desc)) { f = g; break; }
  floorSeen.set(roomId, f);
  return f;
}

export interface Soundscape {
  leaves: number;  // wind moving a wooded canopy
  rain: number;    // 0 none, 1 a shower, 2 settled rain
  roof: number;    // 1 = the rain is on a roof over you, not on you
  shut: number;    // 1 = walls around you: the wind is heard through them
  wind: number;    // 0 still air .. 3 a gale
  creak: number;   // 1 = timber around you that talks
  fire: number;    // 1 = a hearth in the room
  fireSide: number; // where that hearth is heard, -1 left .. 1 right
  water: string;   // "" | "surf" | "run" | "drip" | "falls" | "lap" | "cave"
  loud: number;    // 1 = that water is up (the sea over the road, the ford in spate)
  ground: string;  // what a footstep lands in: "" | "mud" | "snow" | "scree" | "wet"
  hollow: number;  // 1 = under stone: the low tone of a buried room
  // THE SMALL LIFE OF A PLACE (rome, 2026-10-16): the things that sing and
  // chirp and croak that you never meet - songbirds, a lark, crickets, frogs.
  // Nothing in it is a creature on the roster: the owl, the gulls, the crows,
  // the bittern and the rest are heard as themselves (VOICES), so the shore
  // and the mountain get nothing here, and the deep keeps its silence.
  life: string;    // "" | "wood" | "open" | "fen"
  hour: string;    // "day" | "low" (dusk and dawn) | "night"
  fog: number;     // 1 = fog over this ground: everything that sings is quieter
  cold: number;    // 1 = the cold snap here: nothing with six legs calls
  // THE CAVE'S OWN AIR (2026-11-25): what the place under the wood sounds like
  // where no water or fire is heard, by its ground (CAVE_AIR). Empty everywhere else.
  won: number;     // 1 = nobody of Godleave is left here to cough or knock (2026-12-30)
  // ...and since 2026-12-31 everywhere else has one too (place-airs.ts)
  under: string;   // "" | "draught" | "roots" | "gallery" | "dripstone" | "roost" | "silk" | "glow" | "works" | "stone"
}

// THE PLACE AND ITS WEATHER, as plain facts. Split from the world on purpose:
// the local preview (scripts/serve-preview.mjs) runs this same function off
// the room table, so what plays there is what a player standing in that room
// hears, not a copy of the rules.
export interface Place {
  roomId: string;
  band: string;    // the map region (lore.mapRegionOf)
  open: boolean;   // under the sky (OUTDOOR_ROOMS)
  inside: boolean; // behind the gatehouse door
  den?: boolean;   // behind your own den door: a roof and four walls, the ground's weather outside them
  floor?: string;  // what a step lands on when nothing else says (floorOf)
  air?: string;    // what is heard a way off from here (place-airs.ts)
}
export interface Weather {
  dripsStopped?: boolean; // the deep drawing breath
  iced?: boolean;  // the water here has a floor on it (lake-ice.ts)
  rain: number;    // 0 none, 1 a shower, 2 settled - the world's, before any roof
  windUp: boolean; // the wind event is blowing
  snow: boolean;   // snow lies here
  mud: boolean;    // the ground is mud after rain
  seaUp: boolean;  // the sea is over this room
  runUp: boolean;  // this ford, beck or fen is in spate
  hour?: string;   // "day" | "low" | "night" - the world's clock
  fog?: boolean;   // fog lies here
  cold?: boolean;  // the cold snap is on this ground
  won?: boolean;   // a part of Godleave with its lamp lit: nobody of the town is left in it
  hush?: boolean;  // the wood has gone quiet: not a bird, not a branch (events.quieted)
  hearth?: boolean; // your den's fire is lit and you are by it (den.hearthWarm)
}

// THE CAVE'S OWN AIR, by ground (2026-11-25). Before this most of the cave was the
// deep's hum and nothing else. The draught in the cracks and the rough ways; earth and
// roots that talk under the wood; the great dry galleries, where a stone settling far
// off comes back to you; the calcite rooms, where every drop rings; a breath of air
// up in the roost roofs; the silk, whose strands thrum in it; the glow rooms, hushed;
// the diggers' props and the grit off their roofs; and the dressed stone, dead still,
// where a knock comes back off flat walls. A room on no listed ground has the draught.
export const CAVE_AIR: Record<string, string> = {
  "cave-mouths": "draught", "cave-rough": "draught", "cave-wet": "draught", "cave": "draught", "cave-passage": "draught",
  "cave-roots": "roots",
  "cave-gallery": "gallery", "cave-dry-dark": "gallery", "cave-hollow": "gallery", "cave-ledge": "gallery", "cave-bones": "gallery", "cave-dark-river": "gallery",
  "cave-dripstone": "dripstone",
  "cave-roost": "roost",
  "cave-silk": "silk",
  "cave-glow-river": "glow", "cave-foxfire": "glow",
  "cave-workings": "works", "cave-camp": "works", "cave-stopping": "works", "cave-deep-camp": "works",
  "stone-way": "stone", "stone-buried": "stone", "stone-pillars": "stone", "stone-ring": "stone", "stone-scraped": "stone",
  "stone-hollow": "stone", "stone-drowned": "stone", "under-stone": "stone",
};
export function caveAirOf(roomId: string, band: string, inside: boolean): string {
  if (inside || band !== "cave") return "";
  return CAVE_AIR[terrainOf(roomId, "", band)] ?? "draught";
}

export function soundscapeOf(p: Place, w: Weather): Soundscape {
  // BEHIND YOUR OWN DOOR IS UNDER A ROOF (2026-12-01 audit). The den played the
  // open ground: rain on you, the full wind, leaves and birds, mud underfoot,
  // while the picture showed the roofed room and the words the roof over you.
  // Now the rain is on the roof, the wind comes through the walls, the life
  // outside goes quiet, and the hearth crackles when it is lit.
  const { roomId, band, inside } = p;
  const den = !inside && !!p.den;
  const open = p.open && !den;
  const wooded = band === "wood" || inForest(roomId); // the hunting forest is the north's (2026-12-22)
  const sunless = band === "deep" || band === "warrens" || band === "cave"; // the cave under the wood (2026-11-22)
  const buried = !inside && !open && (sunless || band === "upper" || HOLLOW_ROOMS.has(roomId));
  // no rain is heard through solid rock: the deep, the warrens, and a room cut
  // into the hill (an open hole like the Last Shelter still hears it)
  const rain = sunless || buried ? 0 : w.rain;
  let wind = 0;
  if (open) {
    wind = band === "mountain" || band === "sky" || band === "goodleave" ? 2 : 1; // goodleave: its open deck
    if (w.windUp) wind = 3;
    else if (rain || w.snow) wind = Math.min(3, wind + 1);
  } else if (!sunless && !buried && w.windUp) {
    wind = 1; // a gale outside is still heard through the walls
  }
  if (WIND_KEPT_DOWN.has(roomId)) wind = Math.min(wind, 2);
  const seaUp = !inside && w.seaUp;
  const runUp = !inside && w.runUp;
  const falls = FALLS_ROOMS.has(roomId);
  const water = inside || den ? ""
    : LAP_ROOMS.has(roomId) ? (w.iced ? "" : "lap")
    : CAVE_SURF_ROOMS.has(roomId) ? "cave"
    : QUIET_WATER_ROOMS.has(roomId) ? ""
    : DRIP_ROOMS.has(roomId) ? (w.dripsStopped ? "" : "drip")
    : falls ? "falls"
    : RUN_ROOMS.has(roomId) ? "run"
    : SEA_ROOMS.has(roomId) || SHORE_ROOMS.has(roomId) || (open && band === "crossing") ? "surf"
    : SPATE_ROOMS.has(roomId) || ROAD_FORDS.has(roomId) || FEN_ROOMS.has(roomId) ? "run"
    : "";
  return {
    leaves: !inside && open && wooded && !w.hush ? 1 : 0, // (open is false behind a den door)
    rain,
    roof: rain && !open ? 1 : 0,
    shut: open ? 0 : 1,
    wind,
    creak: inside || den || CREAK_ROOMS.has(roomId) || (open && wooded && wind >= 2) ? 1 : 0,
    fire: inside || (den && w.hearth) || FIRE_ROOMS.has(roomId) ? 1 : 0, // a den's lit hearth, heard centred
    // the gatehouse hearth is on the LEFT of its picture, so it is heard there
    // (rome, 2026-10-14); a fire with no picture to place it by sits centred
    fireSide: inside ? -0.6 : 0,
    water,
    loud: !den && (seaUp || runUp || (falls && !inside)) ? 1 : 0,
    ground: inside || den ? ""
      : seaUp || runUp ? "wet"
      : w.snow ? "snow"
      : SCREE_ROOMS.has(roomId) ? "scree"
      : WOOD_FLOOR_ROOMS.has(roomId) ? "wood"
      // boards, water, loose stone and snow do not go to mud in the rain
      : p.floor === "wood" || p.floor === "wet" || p.floor === "scree" || p.floor === "snow" ? p.floor
      : w.mud || (rain && open) || roomId === "the-black-mud" ? "mud"
      : roomId === "the-white-ground" ? "quiet"
      : LEAF_FLOOR_ROOMS.has(roomId) ? "leaves"
      : GRASS_FLOOR_ROOMS.has(roomId) ? "grass"
      : p.floor ?? "",
    hollow: !inside && !den && (HOLLOW_ROOMS.has(roomId) || (!open && (sunless || band === "upper"))) ? 1 : 0,
    // A hut in the wood still hears the wood, through its walls (shut); a room
    // cut into stone hears none of it.
    life: inside || den || sunless || buried || w.hush ? ""
      : FEN_ROOMS.has(roomId) || LEVELS.has(roomId) ? "fen"
      : wooded ? "wood"
      : band === "road" || band === "out" || band === "den" || band === "gate" || band === "north" ? "open"
      : "",
    hour: w.hour === "low" || w.hour === "night" ? w.hour : "day",
    fog: w.fog ? 1 : 0,
    cold: w.cold ? 1 : 0,
    won: w.won && band === "goodleave" ? 1 : 0,
    // Godleave has its own: the dark streets, and everything roofed above them (2026-12-30)
    under: band === "goodleave" && !open && !inside && !den ? (HOLLOW_ROOMS.has(roomId) ? "streets" : "lofts") : inside || den || w.hush ? ""
      : p.air === "lake" && w.iced ? "lakeice" : p.air || caveAirOf(roomId, band, false),
  };
}

// A PLACE FROM A BARE ROOM ROW, for tools with no world running (the preview).
// It repeats two readings the world makes at load: lore.mapRegionOf for the
// band, and the OUTDOOR_ROOMS fold in zone.ts init() for the sky. If either of
// those changes, change this with it.
export function placeOfRow(row: { id: string; region?: string | null; is_entry?: number | null; description?: string | null }): Place {
  const id = row.id, region = row.region || "", entry = row.is_entry === 1;
  const band = region || (entry ? "gate"
    : GROUNDS_ROOMS.has(id) ? "out" : OVERWORKS_ROOMS.has(id) ? "sky" : WARRENS_ROOMS.has(id) ? "warrens"
    : DEEP_ROOMS.has(id) ? "deep" : "upper");
  const open = entry || (!INDOOR_ROOMS.has(id) && (OUTDOOR_REGIONS.has(region) || GROUNDS_ROOMS.has(id) || OVERWORKS_ROOMS.has(id) || DECK.has(id)));
  return { roomId: id, band, open, inside: false, floor: floorOf(id, row.description || "", band, open), air: airOf(id, band, open, terrainOf(id, row.description || "", band)) };
}

const airSeen = new Map<string, string>(); // a room's ground does not change, and this is asked every beat
function airHere(roomId: string, desc: string, band: string, open: boolean): string {
  let a = airSeen.get(roomId);
  if (a === undefined) airSeen.set(roomId, a = airOf(roomId, band, open, terrainOf(roomId, desc, band)));
  return a;
}
export function soundscapeFor(z: ZoneDO, s: Session): Soundscape {
  const roomId = s.roomId;
  // Behind the door, not crouched at it (rome, 2026-10-18): the pack opened at a
  // gate keeps the gate's own sound round you, the same as its picture.
  const inside = z.inGatehouse.has(s.pubkey);
  const rainState = z.events.get("rain");
  const band = lore.mapRegionOf(z, roomId), open = !inside && OUTDOOR_ROOMS.has(roomId);
  const water = events.waterHere(z, roomId);
  return soundscapeOf(
    { roomId, band, open, inside, den: z.inDen.has(s.pubkey), floor: icedAt(z, roomId) ? "wet" : floorOf(roomId, z.world?.rooms.get(roomId)?.description ?? "", band, OUTDOOR_ROOMS.has(roomId)), air: airHere(roomId, z.world?.rooms.get(roomId)?.description ?? "", band, OUTDOOR_ROOMS.has(roomId)) }, // under its snow, that is snow
    {
      dripsStopped: !inside && events.deepRoom(z, roomId) && ["telegraph", "active"].includes(events.phaseOf(z, "exhale")),
      iced: LAKE_COUNTRY.has(roomId) && iced(z), // heard from the bank of it too
      rain: rainState?.phase !== "active" || !events.wxCovers(z, "rain", roomId) ? 0 : rainState.data === "settled" ? 2 : 1,
      windUp: events.wxPhase(z, "wind", roomId) === "active",
      snow: events.snowed(z, roomId),
      mud: events.muddy(z, roomId),
      seaUp: water.sea,
      runUp: events.runsHere(water), // the one water check (events.waterHere, 12.1)
      hour: skyDark() ? "night" : isDusk() || isDawn() ? "low" : "day",
      fog: events.wxPhase(z, "fog", roomId) === "active",
      // where the cold actually bites (events.coldBites): open ground under it,
      // the deep beneath all of it, the mountain and the wood under their snow, the
      // wood's caves with it - never a roof
      cold: !inside && events.coldOnYou(z, roomId),
      hush: events.quieted(z, roomId),
      hearth: den.hearthWarm(z, s),
      won: lamps.held(z, roomId),
    });
}

// One short string per soundscape, so the tick can tell a change with a compare.
export function soundKey(a: Soundscape): string {
  return `${a.leaves}${a.rain}${a.roof}${a.shut}${a.wind}${a.creak}${a.fire}${a.fireSide}${a.water}${a.loud}${a.ground}${a.hollow}${a.life}${a.hour}${a.fog}${a.cold}${a.won}${a.under}`;
}
