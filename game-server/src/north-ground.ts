// WHAT THE NORTH ROAD AND GODLEAVE ARE MADE OF (2026-12-22). The first new country
// (new-countries-plan.md): each room's kind of ground, and which rooms hold water, food,
// a view, a roof or the dark, all read from the room's own words. The tables in
// zone-data.ts, sound.ts and mountain-ground.ts spread these in, so those files do not grow.
// Every room of both regions is listed; test-regressions fails on a new one that is not.
//   road    the old paving and the made ways: nothing settles on it
//   green   the downs, the common's turf, the drove, the hill pasture
//   heath   the ling, the dyke across it
//   thicket gorse, broom, bracken, birch scrub
//   wood    pines, alders, hazel, the leaf-filled hollow
//   field   the town's plough
//   lane    the banked and walled droves and lanes
//   crag    rock, ledges, boulders and broken stone
//   earth   dug banks and the hounds' hump: where something dens
//   wet     the low levels, the slack, the peat; reed is the reed bank
//   water   becks, springs, ponds, pools and the river
//   dune, shore   the sand, and the strand below it
//   perch   a post or a stone a bird sits on
//   street, built, graves, wall   Unthank, the graves, the foot of Godleave: nothing settles
import {
  PLACES_GROUND, PLACES_WATER, PLACES_FORAGE, PLACES_LEVELS, PLACES_RUN, PLACES_DRIP, PLACES_CREAK, PLACES_VANTAGE, PLACES_FLOOR,
} from "./north-places";
import { FAR_GROUND } from "./north-far"; // the lands round the edges (2026-12-26)
const ROAD_COUNTRY: Record<string, string[]> = {
  green: [
    "the-dry-verge", "the-trampled-down", "the-dropped-shot", "the-armys-wait", "the-supply-halt",
    "the-tent-rings", "the-cook-pits", "the-hare-down", "the-thyme-bank", "the-hind-lawn", "the-track-side",
    "the-south-slope", "the-fallen-coping", "the-buried-flagstones", "the-dew-pan", "the-cairn-track",
    "the-goat-walk", "the-elbow", "the-long-common", "the-dew-hollow", "the-broad-drove", "the-cropped-ground",
    "the-drove-pool", "the-stone-bield", "the-bank-foot", "the-bank-walk", "the-boundary-thorn", "the-owl-post",
    "the-slack-hollow", "the-turf-fold", "the-bank-gap", "the-meeting-of-banks", "the-high-bank",
    "the-harebell-bank", "the-fallen-post", "the-bank-head", "the-bank-stile", "the-herds-way",
    "the-hill-pasture", "the-pasture-wall", "the-wall-stile", "the-little-beck", "the-roe-lawn",
    "the-beck-terrace", "the-long-pasture", "the-flat-stones", "the-valley-path", "the-beck-steps",
    "the-valley-top", "the-empty-fold", "the-beck-rise", "the-upper-pasture", "the-nettle-walk", "the-double-wall", "the-thistle-slope", "the-far-hill-sight",
    "the-east-shoulder", "the-dropped-wall", "the-beckside-stile", "the-north-slope", "the-old-mound",
    "the-downs-top", "the-sky-edge", "the-downs-pond", "the-cut-figure", "the-figures-foot", "the-wind-corner",
    "the-loose-flints", "the-north-path",
    // the ways across (2026-12-25, mig 449)
    "the-goat-lawn", "the-pony-ring", "the-old-bounds", "the-tussocks", "the-swept-stone", "the-low-swell", "the-bee-bank",
    "the-three-trods", "the-dropped-stones", "the-heel-notch", "the-walls-back", "the-hay-shelf", "the-steep-grass",
    "the-lone-gatepost", "the-slant-path", "the-foot-of-the-down",
  ],
  heath: [
    "the-long-dyke", "the-cut-turf", "the-dyke-gap", "the-ling-bank", "the-dyke-head", "the-ling-edge",
    "the-burnt-ling", "the-honey-stand", "the-heath-hollow", "the-turf-seat", "the-white-sand", "the-dry-pan",
    "the-heath-pool", "the-heath-foot", "the-common-gate", "the-ling-trod", "the-cone-ground",
  ],
  thicket: [
    "the-birch-scrub", "the-broom-slope", "the-far-common", "the-whin-bank", "the-gorse-walk",
    "the-bracken-fall", "the-furze-gaps", "the-buckthorn",
  ],
  wood: [
    "the-pine-clump", "the-sheltered-hollow", "the-roe-lawn", "the-valley-corner", "the-alder-shade",
    "the-deer-wallow",
  ],
  field: [
    "the-field-path", "the-old-plough-ridges", "the-field-corner", "the-barley-strips", "the-scarecrow",
    "the-bean-rows", "the-orchard-wall", "the-strip-fields",
  ],
  lane: [
    "the-cairn-track", "the-worn-bank", "the-drovers-halt", "the-bell-wethers-grave", "the-thorn-elbow",
    "the-upper-elbow", "the-stone-row", "the-turned-drove", "the-rowan-post", "the-hoof-worn-stones",
    "the-town-ditch", "the-drove-bar", "the-herds-gate", "the-levels-lane",
  ],
  crag: [
    "the-goat-walk", "the-split-boulder", "the-worn-step", "the-bare-shoulder", "the-grey-boulders",
    "the-stony-foot", "the-rowan-shelf",
  ],
  earth: [
    "the-dug-bank", "the-ling-bank", "the-hound-ground",
  ],
  wet: [
    "the-levels-bank", "the-wet-steps", "the-sedge-turn", "the-middle-levels", "the-boar-wallow",
    "the-vole-banks", "the-willow-stubs", "the-soft-ground", "the-levels-pool", "the-otter-slide",
    "the-wath-landing", "the-flood-fence", "the-silted-ditch", "the-levels-corner", "the-white-tufts",
    "the-duckboards", "the-hound-ground", "the-reed-bank", "the-salt-line", "the-rush-slack", "the-soft-moss",
    "the-turbary", "the-black-cuts", "the-low-corner", "the-rushy-bottom", "the-cross-bank",
    "the-plank-way",
  ],
  reed: [
    "the-reed-bank",
  ],
  water: [
    "the-sandy-spring", "the-road-pond", "the-spring-stones", "the-beck-bridge", "the-reed-ditch",
    "the-fallen-bridge", "the-heath-pool", "the-dew-pan", "the-downs-pond", "the-dew-hollow", "the-drove-pool",
    "the-rush-slack", "the-little-beck", "the-beck-crossing", "the-brackish-pool", "the-rushy-bottom",
    "the-beck-rise", "the-vole-banks", "the-levels-pool", "the-otter-slide", "the-river-edge", "the-wath",
    "the-silted-ditch",
  ],
  dune: [
    "the-back-of-the-dunes", "the-slack-path", "the-marram-corner", "the-blown-fence", "the-sand-shoulder",
    "the-buried-boat", "the-last-dune", "the-low-rise", "the-cut-dune", "the-marram-hollow", "the-old-tideline",
  ],
  shore: [
    "the-shore-path", "the-shell-drift", "the-tern-bank", "the-driftwood-heap", "the-brackish-pool",
  ],
  graves: [
    "the-mule-graves", "unthank-churchyard", "the-named-graves",
  ],
  built: [
    "the-smithless-forge", "the-bonesetters", "unthank-reeves-house", "the-alehouse", "the-wrights-shop",
    "the-bar-loft",
  ],
  street: [
    "the-west-street", "unthank-pound", "the-shut-shops", "the-town-green", "unthank-gatehouse",
    "the-drove-corner", "the-east-street", "the-newer-houses", "the-skin-yard", "the-skinners-lane",
    "the-tenter-ground", "the-town-well", "the-washing-lane", "the-physic-garden", "the-alehouse-yard",
    "the-timber-yard", "the-west-bar", "the-east-bar",
    "the-church-walk", // from the shops down to the churchyard (2026-12-25, mig 448)
  ],
  wall: [
    "the-gate-ramp", "the-dry-ditch", "the-wall-foot", "the-ladder-wall",
    "the-flint-patches", "the-green-stains", "the-shut-windows", "the-turn-of-the-wall", // the west side of the town (2026-12-31)
  ],
  road: [
    "the-elder-road", "the-buried-kerb", "the-root-lifted-stones", "the-last-of-the-trees", "the-sandy-spring",
    "the-heath-turn", "the-heath-climb", "the-heath-corner", "the-ling-road", "the-hives-turn",
    "the-unnumbered-stone", "the-sand-ruts", "the-heath-rejoining", "the-road-pond", "the-dyke-end",
    "the-last-ling", "the-first-chalk", "the-white-road", "the-shallow-cutting", "the-step-in-the-road",
    "the-upper-step", "the-downs-road", "the-windy-mile", "the-yew-stump", "the-ramp-turn",
    "the-townward-stones", "the-walkers-fork", "the-road-under-the-wall", "the-shadowed-mile",
    "the-hoist-stones", "the-hanging-chain", "the-downs-fork", "the-wheelless-cart", "the-armys-turn",
    "the-flint-heap", "the-last-rise", "the-headland", "the-first-hedge", "the-barley-side", "the-common-turn",
    "the-thorn-row", "the-goat-stones", "the-two-posts", "the-bank-turn", "the-common-road", "the-burnt-thorn",
    "the-long-dip", "the-spring-stones", "the-down-road", "the-valley-turn", "the-steep-paving",
    "the-foot-of-the-steep", "the-beckside-road", "the-alder-bend", "the-faced-bank", "the-washed-paving", "the-alder-stools", "the-green-wall", "the-herds-turn",
    "the-beck-bridge", "the-pasture-end", "the-damp-stones", "the-hookmens-thorn", "the-valley-foot",
    "the-falling-road", "the-levels-edge", "the-raised-road", "the-levels-turn", "the-bank-road",
    "the-reed-ditch", "the-west-abutment", "the-east-abutment", "the-far-bank", "the-shore-fork",
    "the-sanded-road", "the-salt-wind", "the-drifted-paving", "the-half-buried-kerb", "the-southward-turn",
    "the-bleached-posts", "the-levels-end", "the-shell-road", "the-gull-stones", "the-sight-of-water",
    "the-ford-stones", "the-ramp-road", "the-worn-ramp", "the-picket-road", "the-deep-ruts", "the-flint-track",
    "the-armys-corner",
  ],
  perch: [
    "the-owl-post", "the-scarecrow", "the-grey-boulders",
  ],
};
/** The road's country and the six places off it (north-places.ts), kind by kind. */
export const NORTH_GROUND: Record<string, string[]> = Object.fromEntries(
  [...new Set([...Object.keys(ROAD_COUNTRY), ...Object.keys(PLACES_GROUND), ...Object.keys(FAR_GROUND)])]
    .map((k) => [k, [...(ROAD_COUNTRY[k] ?? []), ...(PLACES_GROUND[k] ?? []), ...(FAR_GROUND[k] ?? [])]]));

// Godleave has no beast but its rats, and theirs is a short list (north-rats.ts), so nothing
// settles here by its ground: these are only what each room is.
export const GOODLEAVE_GROUND: Record<string, string[]> = {
  gate: [
    "the-town-gate", "the-gate-passage", "the-porters-arch", "the-crouching-arch", "the-inner-gate",
    "the-broken-stair", "the-gate-loft",
    "the-winch-room",
  ],
  street: [
    "the-high-street", "the-tanners-turn", "the-shuttered-row", "the-market-foot", "the-market-stair",
    "the-lamp-brackets", "the-chained-shop", "the-squeezed-shops", "the-ladder-turn", "the-blind-end",
    "the-coopers-door", "the-crooked-stair", "the-coopers-row", "the-lanes-meeting", "the-wall-lane",
    "the-pinch-lane", "the-leaning-fronts", "the-corded-doors", "the-dripping-arch", "the-short-steps",
    "the-north-passage", "the-wall-corner", "the-back-stair",
    "the-top-street", "the-brass-knockers", "the-streets-end",
  ],
  house: [
    "the-ladder-window", "the-box-stair", "the-narrow-kitchen", "the-poors-row", "the-wash-house", "the-tanners-hole", "the-hide-room",
    "the-bakers-oven", "the-flour-room", "the-wall-houses", "the-long-room", "the-sleepers-row",
    "the-weavers-room", "the-broken-loom", "the-bricked-window", "the-corner-tower", "the-guard-room",
    "the-arrow-slits",
    // the top street
    "the-top-landing", "the-tiled-passage", "the-coat-pegs", "the-stopped-clock", "the-window-seat",
    "the-glass-cupboards", "the-covered-chairs", "the-card-room", "the-portraits", "the-sewing-chair",
    "the-small-beds", "the-nursery", "the-panelled-hall", "the-boot-room", "the-bell-wires",
    "the-servants-stair", "the-serving-door", "the-long-table", "the-swept-hearth", "the-painted-room",
    "the-back-kitchen", "the-cold-larder", "the-best-bedroom", "the-linen-presses", "the-washstand",
    "the-clerks-room", "the-ledger-shelves", "the-seal-press", "the-burnt-papers", "the-robing-room",
    "the-tall-hats", "the-show-of-hands", "the-waiting-bench", "the-last-stair", "the-side-door",
    "the-gaolers-stair", "the-barred-door",
  ],
  market: [
    "the-north-stalls", "the-stairhead", "the-charter-stone", "the-corn-side", "the-market-cross",
    "the-weighing-beam", "the-loft-stair", "the-butter-side", "the-empty-stalls", "the-arcade",
    "the-notice-wall", "the-coopers-stair",
  ],
  church: [
    "the-church-door", "the-nave", "the-ringers-arch", "the-vestry",
  ],
  bell: [
    "the-ringers-stair", "the-great-bell", "the-tower-ladder", "the-belfry-hatch",
  ],
  cells: [
    "the-gaolers-loft", "the-lock-up",
  ],
  loft: [
    "the-roof-stair", "the-crossed-beams", "the-pigeon-loft", "the-drying-loft", "the-loft-head",
    "the-low-rafters", "the-plank-walk", "the-store-loft", "the-loft-door", "the-grain-store", "the-far-grain",
    "the-thatch-space", "the-belfry-step", "the-lead-valley", "the-chimney-stacks", "the-cold-flue",
    "the-swallows-loft", "the-attic-beds", "the-rope-loft", "the-slipped-tiles", "the-deck-ladder",
    "the-skylight", "the-knocked-through-wall", "the-hoist-walk", "the-sack-loft", "the-hoist-beam",
    "the-long-drop", "the-hoist-door",
  ],
  chair: [
    "the-aldermans-chair",
  ],
  deck: [
    "the-west-beacon", "the-cracked-lead", "the-lock-up-hatch", "the-flagstaff", "the-long-view-north",
    "the-roof-stairhead", "the-cold-chimneys", "the-north-walk", "the-rain-butts", "the-road-side",
    "the-west-walk", "the-aldermans-table", "the-town-chest", "the-east-walk", "the-downs-side",
    "the-gallery-rail", "the-south-walk", "the-burnt-signals", "unthank-side", "the-south-corner",
    "the-loose-boards", "the-old-banner", "the-rook-stacks", "the-deck-stairhead",
  ],
};

// The rooms with water in them: every animal drinks here, and a hand can be washed.
export const NORTH_WATER: string[] = [
    "the-sandy-spring", "the-road-pond", "the-spring-stones", "the-beck-bridge", "the-reed-ditch",
    "the-fallen-bridge", "the-town-well", "the-dew-hollow", "the-drove-pool", "the-rush-slack",
    "the-little-beck", "the-beck-crossing", "the-brackish-pool", "the-heath-pool", "the-dew-pan",
    "the-downs-pond", "the-rushy-bottom", "the-beck-rise", "the-vole-banks", "the-levels-pool",
    "the-otter-slide", "the-river-edge", "the-wath", "the-silted-ditch", "the-dripping-arch", "the-wash-house",
    "the-rain-butts",
    ...PLACES_WATER, // the six places (north-places.ts)
];

// Where something grows or washes up, by each room's own words. Nothing grows in Godleave.
export const NORTH_FORAGE: string[] = [
    "the-dry-verge", "the-trampled-down", "the-dropped-shot", "the-supply-halt", "the-hare-down",
    "the-thyme-bank", "the-hind-lawn", "the-track-side", "the-fallen-coping", "the-buried-flagstones",
    "the-cairn-track", "the-goat-walk", "the-elbow", "the-long-common", "the-dew-hollow", "the-broad-drove",
    "the-cropped-ground", "the-stone-bield", "the-bank-foot", "the-bank-walk", "the-boundary-thorn",
    "the-owl-post", "the-meeting-of-banks", "the-high-bank", "the-harebell-bank", "the-fallen-post",
    "the-bank-head", "the-herds-way", "the-hill-pasture", "the-pasture-wall", "the-little-beck", "the-roe-lawn",
    "the-beck-terrace", "the-long-pasture", "the-valley-path", "the-beck-steps", "the-valley-top",
    "the-empty-fold", "the-beck-rise", "the-upper-pasture", "the-nettle-walk", "the-double-wall", "the-thistle-slope", "the-far-hill-sight", "the-east-shoulder",
    "the-beckside-stile", "the-north-slope", "the-old-mound", "the-downs-top", "the-sky-edge",
    "the-wind-corner", "the-north-path", "the-long-dyke", "the-ling-bank", "the-dyke-head", "the-ling-edge",
    "the-burnt-ling", "the-honey-stand", "the-heath-hollow", "the-turf-seat", "the-birch-scrub",
    "the-broom-slope", "the-far-common", "the-whin-bank", "the-gorse-walk", "the-bracken-fall",
    "the-field-path", "the-old-plough-ridges", "the-field-corner", "the-barley-strips", "the-scarecrow",
    "the-bean-rows", "the-orchard-wall", "the-strip-fields", "the-alder-shade", "the-rowan-shelf",
    "the-vole-banks", "the-boar-wallow", "the-reed-bank", "the-willow-stubs", "the-shell-drift",
    "the-driftwood-heap", "the-tern-bank", "the-skin-yard", "the-alehouse-yard",
    "the-goat-lawn", "the-furze-gaps", "the-tussocks", "the-low-swell", "the-bee-bank", "the-hay-shelf", "the-steep-grass", "the-buckthorn",
    "the-old-tideline", "the-ling-trod", "the-slant-path",
    ...PLACES_FORAGE, // the six places (north-places.ts)
];

// Wet ground that sounds as the fen does: frogs, and no larks.
export const NORTH_LEVELS: string[] = [
    "the-levels-bank", "the-wet-steps", "the-sedge-turn", "the-middle-levels", "the-boar-wallow",
    "the-vole-banks", "the-willow-stubs", "the-soft-ground", "the-levels-pool", "the-otter-slide",
    "the-flood-fence", "the-silted-ditch", "the-white-tufts", "the-duckboards", "the-hound-ground",
    "the-reed-bank", "the-salt-line", "the-rush-slack", "the-soft-moss", "the-rushy-bottom", "the-low-corner",
    "the-black-cuts", "the-plank-way",
    ...PLACES_LEVELS, // the six places (north-places.ts)
];

// Running water you can hear.
export const NORTH_RUN: string[] = [
    "the-spring-stones", "the-beck-bridge", "the-beckside-road", "the-beck-steps", "the-little-beck",
    "the-beck-crossing", "the-rushy-bottom", "the-fallen-bridge", "the-west-abutment", "the-east-abutment",
    "the-river-edge", "the-wath", "the-wath-landing", "the-washing-lane",
    ...PLACES_RUN, // the six places (north-places.ts)
];

// The sea, close enough to hear.
export const NORTH_SURF: string[] = [
    "the-salt-wind", "the-gull-stones", "the-sight-of-water", "the-ford-stones", "the-sand-shoulder",
    "the-shore-path", "the-shell-drift", "the-tern-bank", "the-driftwood-heap", "the-brackish-pool",
    "the-levels-corner",
];

// Water coming through a ceiling.
export const NORTH_DRIP: string[] = [
    "the-dripping-arch", "the-pinch-lane",
    ...PLACES_DRIP, // the six places (north-places.ts)
];

// Timber, rope or chain that talks.
export const NORTH_CREAK: string[] = [
    "the-hoist-stones", "the-hanging-chain", "the-duckboards", "the-wrights-shop", "the-bar-loft",
    "the-crouching-arch", "the-crooked-stair", "the-box-stair", "the-lanes-meeting", "the-leaning-fronts", "the-weighing-beam",
    "the-loft-stair", "the-ringers-stair", "the-great-bell", "the-tower-ladder", "the-loose-boards",
    "the-roof-stair", "the-crossed-beams", "the-pigeon-loft", "the-drying-loft", "the-loft-head",
    "the-low-rafters", "the-plank-walk", "the-store-loft", "the-loft-door", "the-grain-store", "the-far-grain",
    "the-thatch-space", "the-chimney-stacks", "the-swallows-loft", "the-attic-beds", "the-rope-loft",
    "the-slipped-tiles", "the-deck-ladder", "the-skylight", "the-knocked-through-wall", "the-hoist-walk",
    "the-sack-loft", "the-hoist-beam", "the-long-drop", "the-hoist-door",
    // the top street, where it is boards
    "the-top-landing", "the-tiled-passage", "the-coat-pegs", "the-stopped-clock", "the-window-seat", "the-glass-cupboards",
    "the-covered-chairs", "the-card-room", "the-portraits", "the-sewing-chair", "the-small-beds", "the-nursery",
    "the-panelled-hall", "the-boot-room", "the-bell-wires", "the-servants-stair", "the-serving-door", "the-long-table",
    "the-swept-hearth", "the-painted-room", "the-back-kitchen", "the-best-bedroom", "the-linen-presses", "the-washstand",
    "the-clerks-room", "the-ledger-shelves", "the-seal-press", "the-burnt-papers", "the-robing-room", "the-tall-hats",
    "the-show-of-hands", "the-waiting-bench", "the-last-stair", "the-side-door", "the-gaolers-stair", "the-barred-door",
    ...PLACES_CREAK, // the six places (north-places.ts)
];

// Rooms whose words say you can see from them (scan).
export const NORTH_VANTAGE: string[] = [
    "the-downs-top", "the-sky-edge", "the-far-hill-sight", "the-high-bank", "the-wall-stile", "the-last-dune",
    "the-bar-loft", "the-long-view-north", "the-road-side", "the-downs-side", "unthank-side", "the-low-swell",
    ...PLACES_VANTAGE, // the six places (north-places.ts)
];

// The rooms of Unthank with a roof on.
export const UNTHANK_INDOORS: string[] = [
    "the-smithless-forge", "the-bonesetters", "unthank-reeves-house", "the-alehouse", "the-wrights-shop",
    "the-bar-loft",
];

// The one open floor of Godleave. Everything under it is roofed, and dark at every hour.
export const GOODLEAVE_DECK: string[] = [
    "the-west-beacon", "the-cracked-lead", "the-lock-up-hatch", "the-flagstaff", "the-long-view-north",
    "the-roof-stairhead", "the-cold-chimneys", "the-north-walk", "the-rain-butts", "the-road-side",
    "the-west-walk", "the-aldermans-table", "the-aldermans-chair", "the-town-chest", "the-east-walk",
    "the-downs-side", "the-gallery-rail", "the-south-walk", "the-burnt-signals", "unthank-side",
    "the-south-corner", "the-loose-boards", "the-old-banner", "the-rook-stacks", "the-deck-stairhead",
];

export const GOODLEAVE_INSIDE: string[] = [
    "the-town-gate", "the-gate-passage", "the-porters-arch", "the-crouching-arch", "the-inner-gate",
    "the-broken-stair", "the-gate-loft",
    "the-high-street", "the-tanners-turn", "the-shuttered-row", "the-market-foot", "the-market-stair",
    "the-lamp-brackets", "the-chained-shop", "the-squeezed-shops", "the-ladder-turn", "the-blind-end",
    "the-coopers-door", "the-crooked-stair", "the-coopers-row", "the-lanes-meeting", "the-wall-lane",
    "the-ladder-window", "the-box-stair", "the-narrow-kitchen", "the-pinch-lane", "the-leaning-fronts", "the-corded-doors", "the-poors-row",
    "the-dripping-arch", "the-wash-house", "the-back-stair", "the-tanners-hole", "the-hide-room",
    "the-short-steps", "the-north-passage", "the-bakers-oven", "the-flour-room", "the-wall-corner",
    "the-wall-houses", "the-long-room", "the-sleepers-row", "the-weavers-room", "the-broken-loom",
    "the-bricked-window", "the-corner-tower", "the-guard-room", "the-arrow-slits", "the-winch-room",
    "the-north-stalls", "the-stairhead", "the-charter-stone", "the-corn-side", "the-market-cross",
    "the-weighing-beam", "the-loft-stair", "the-butter-side", "the-empty-stalls", "the-arcade",
    "the-notice-wall", "the-coopers-stair", "the-church-door", "the-nave", "the-ringers-arch",
    "the-ringers-stair", "the-great-bell", "the-tower-ladder", "the-belfry-hatch", "the-vestry",
    "the-roof-stair", "the-crossed-beams", "the-pigeon-loft", "the-drying-loft", "the-loft-head",
    "the-low-rafters", "the-plank-walk", "the-store-loft", "the-loft-door", "the-grain-store", "the-far-grain",
    "the-thatch-space", "the-belfry-step", "the-lead-valley", "the-chimney-stacks", "the-cold-flue",
    "the-swallows-loft", "the-attic-beds", "the-rope-loft", "the-slipped-tiles", "the-deck-ladder",
    "the-skylight", "the-knocked-through-wall", "the-hoist-walk", "the-sack-loft", "the-hoist-beam",
    "the-long-drop", "the-hoist-door", "the-gaolers-loft", "the-lock-up",
    // the top street
    "the-top-landing", "the-tiled-passage", "the-coat-pegs", "the-stopped-clock", "the-window-seat",
    "the-glass-cupboards", "the-top-street", "the-brass-knockers", "the-streets-end", "the-covered-chairs",
    "the-card-room", "the-portraits", "the-sewing-chair", "the-small-beds", "the-nursery", "the-panelled-hall",
    "the-boot-room", "the-bell-wires", "the-servants-stair", "the-serving-door", "the-long-table",
    "the-swept-hearth", "the-painted-room", "the-back-kitchen", "the-cold-larder", "the-best-bedroom",
    "the-linen-presses", "the-washstand", "the-clerks-room", "the-ledger-shelves", "the-seal-press",
    "the-burnt-papers", "the-robing-room", "the-tall-hats", "the-show-of-hands", "the-waiting-bench",
    "the-last-stair", "the-side-door", "the-gaolers-stair", "the-barred-door",
];

// With a whole town on top: no wind and no rain get down to it.
export const GOODLEAVE_BURIED: string[] = [
    "the-town-gate", "the-gate-passage", "the-porters-arch", "the-crouching-arch", "the-inner-gate",
    "the-broken-stair", "the-gate-loft",
    "the-high-street", "the-tanners-turn", "the-shuttered-row", "the-market-foot", "the-market-stair",
    "the-lamp-brackets", "the-chained-shop", "the-squeezed-shops", "the-ladder-turn", "the-blind-end",
    "the-coopers-door", "the-crooked-stair", "the-coopers-row", "the-lanes-meeting", "the-wall-lane", "the-narrow-kitchen",
    "the-pinch-lane", "the-leaning-fronts", "the-corded-doors", "the-poors-row", "the-dripping-arch",
    "the-wash-house", "the-back-stair", "the-tanners-hole", "the-hide-room", "the-short-steps",
    "the-north-passage", "the-bakers-oven", "the-flour-room", "the-wall-corner", "the-wall-houses",
    "the-long-room", "the-sleepers-row", "the-weavers-room", "the-broken-loom", "the-bricked-window",
    "the-corner-tower", "the-guard-room", "the-arrow-slits", "the-winch-room", "the-north-stalls",
    "the-stairhead", "the-charter-stone", "the-corn-side", "the-market-cross", "the-weighing-beam",
    "the-loft-stair", "the-butter-side", "the-empty-stalls", "the-arcade", "the-notice-wall",
    "the-coopers-stair", "the-church-door", "the-nave", "the-ringers-arch", "the-ringers-stair",
    "the-great-bell", "the-tower-ladder", "the-belfry-hatch", "the-vestry",
];

// What a step lands on where the room says it outright (sound.FLOOR_BY_ROOM).
export const NORTH_FLOOR: Record<string, string> = {
    "the-duckboards": "wood", "the-plank-way": "wood", "the-bar-loft": "wood", "the-wet-steps": "wood", "the-loose-boards": "wood", "the-roof-stair": "wood", "the-box-stair": "wood",
    "the-crossed-beams": "wood", "the-pigeon-loft": "wood", "the-drying-loft": "wood", "the-loft-head": "wood", "the-low-rafters": "wood",
    "the-plank-walk": "wood", "the-store-loft": "wood", "the-loft-door": "wood", "the-grain-store": "wood", "the-far-grain": "wood",
    "the-chimney-stacks": "wood", "the-swallows-loft": "wood", "the-attic-beds": "wood", "the-slipped-tiles": "wood", "the-deck-ladder": "wood",
    "the-skylight": "wood", "the-knocked-through-wall": "wood", "the-hoist-walk": "wood", "the-hoist-beam": "wood", "the-long-drop": "wood",
    "the-hoist-door": "wood",
    "the-top-landing": "wood", "the-tiled-passage": "wood", "the-coat-pegs": "wood", "the-stopped-clock": "wood", "the-window-seat": "wood",
    "the-glass-cupboards": "wood", "the-covered-chairs": "wood", "the-card-room": "wood", "the-portraits": "wood",
    "the-sewing-chair": "wood", "the-small-beds": "wood", "the-nursery": "wood", "the-panelled-hall": "wood", "the-boot-room": "wood",
    "the-bell-wires": "wood", "the-servants-stair": "wood", "the-serving-door": "wood", "the-long-table": "wood",
    "the-swept-hearth": "wood", "the-painted-room": "wood", "the-back-kitchen": "wood", "the-best-bedroom": "wood",
    "the-linen-presses": "wood", "the-washstand": "wood", "the-clerks-room": "wood", "the-ledger-shelves": "wood", "the-seal-press": "wood",
    "the-burnt-papers": "wood", "the-robing-room": "wood", "the-tall-hats": "wood", "the-show-of-hands": "wood",
    "the-waiting-bench": "wood", "the-last-stair": "wood", "the-side-door": "wood", "the-gaolers-stair": "wood", "the-barred-door": "wood",
    "the-wath": "wet",
    "the-flint-track": "scree", "the-loose-flints": "scree", "the-stony-foot": "scree", "the-shell-drift": "scree", "the-tern-bank": "scree",
    "the-birch-scrub": "leaves", "the-alder-shade": "leaves", "the-sheltered-hollow": "leaves", "the-pine-clump": "leaves", "the-alder-bend": "leaves", "the-alder-stools": "leaves",
    "the-buried-kerb": "leaves", "the-thatch-space": "leaves",
    "the-town-green": "grass", "the-tenter-ground": "grass",
    "the-deer-wallow": "mud", "the-levels-turn": "mud",
    "the-dry-ditch": "", "the-wall-foot": "", "the-town-ditch": "", "the-hoof-worn-stones": "", "the-worn-step": "",
    "the-bare-shoulder": "",
    // where the room steps on something other than what its picture is mostly made of (2026-12-24)
    "the-far-bank": "", "the-shore-fork": "", "the-sanded-road": "", "the-salt-wind": "", "the-drifted-paving": "", "the-half-buried-kerb": "", "the-southward-turn": "",
    "the-bleached-posts": "", "the-sight-of-water": "", "the-ford-stones": "", "the-reed-ditch": "", "the-beckside-road": "", "the-beck-bridge": "", "the-rowan-shelf": "",
    "the-beck-crossing": "scree", "the-beck-rise": "scree",
    "the-turbary": "mud", "the-black-cuts": "mud", "the-drove-pool": "grass",
    "the-hill-pasture": "grass", "the-wall-stile": "grass", "the-upper-pasture": "grass", "the-nettle-walk": "grass", "the-double-wall": "grass", "the-thistle-slope": "grass", "the-dropped-wall": "grass", "the-beckside-stile": "grass", "the-pasture-wall": "grass", "the-herds-gate": "grass",
    "the-walls-back": "grass", "the-hay-shelf": "grass", "the-steep-grass": "grass", "the-lone-gatepost": "grass", "the-old-tideline": "grass",
    "the-green-wall": "grass", "the-herds-turn": "grass", "the-pasture-end": "grass", "the-long-pasture": "grass", "the-roe-lawn": "grass", "the-split-boulder": "grass",
    ...PLACES_FLOOR, // the six places (north-places.ts)
};
