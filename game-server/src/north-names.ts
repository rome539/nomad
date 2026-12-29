import { FAR_LANDS, OPEN_WATER } from "./north-far";
import { LAKE_ISLAND, LAKE_WATER } from "./north-places";
// THE NAMES OF THE NORTH'S PLACES ON THE MAP (2026-12-25). The whole country wore
// one name, THE NORTH ROAD, so coming in close told you nothing of the town, the
// forest or the lake. Caption only, joined into zone-data.HAMLET_CAPTIONS: no
// sound, no weather and no animal reads this. The road itself is in none of
// these and keeps the country's name. A test checks every room exists.
const { openwater: _same, ...FAR } = FAR_LANDS; // the open water is the lake
export const NORTH_CAPTION_ROOMS: Record<string, string[]> = {
  ...FAR, // the lands round the edges, each under its own name (2026-12-26)
  unthank: [
    "the-church-walk",
    "the-west-street", "unthank-pound", "the-shut-shops", "the-town-green", "unthank-gatehouse", "the-drove-corner",
    "the-east-street", "the-newer-houses", "the-skin-yard", "the-skinners-lane", "the-tenter-ground", "the-town-well",
    "the-washing-lane", "the-physic-garden", "the-alehouse-yard", "the-timber-yard", "the-west-bar", "the-east-bar",
    "the-herb-gate", "the-garden-lane", "the-timber-lane", "the-pump-court", "the-bakers-step", "the-lamp-court",
    "the-strangers-row", "the-linen-lines", "the-little-green", "the-cats-wall", "the-north-lane", "the-cabbage-ends",
    "the-newcomers-street", "the-anvil-yard", "the-carters-halt", "the-posts-lane", "the-smithless-forge",
    "the-bonesetters", "unthank-reeves-house", "the-alehouse", "the-wrights-shop", "the-bar-loft", "the-bakehouse",
    "the-lamplighters-house", "the-shared-house", "the-smiths-house", "unthank-churchyard", "the-named-graves",
  ],
  forest: [
    "the-stub-oak", "the-grown-over-ride", "the-wicket", "the-broken-paling", "the-bramble-edge", "the-road-beeches",
    "the-leaning-hornbeam", "the-two-beeches", "the-squirrel-oak", "the-root-step", "the-ivy-gate", "the-kerb-oaks",
    "the-dark-hollies", "the-crossed-boughs", "the-long-ride", "the-horn-post", "the-harts-water",
    "the-bracken-floor", "the-wind-thrown-oak", "the-mossed-trunk", "the-dyke-wood", "the-fallen-ivy",
    "the-thick-holly", "the-badger-bank", "the-night-path", "the-worn-threshold", "the-crossing-stones",
    "the-dug-roots", "the-bank-oaks", "the-rooted-stair", "the-black-leaves", "the-sett", "the-beaters-line",
    "the-knocked-trees", "the-cold-dip", "the-deer-slots", "the-fraying-stock", "the-doe-lawn", "the-long-shadows",
    "the-damp-hollow", "the-knotted-thorns", "the-drive-head", "the-beaten-path", "the-sunk-stream",
    "the-young-ashes", "the-hazel-stools", "the-nutting-ground", "the-drive", "the-stop-stand", "the-funnel",
    "the-netted-gap", "the-stinging-oak", "the-hidden-lawn", "the-warm-bed", "the-stripped-logs",
    "the-mouldered-rack", "the-hurdle-line", "the-hanging-nets", "the-alder-pool", "the-deers-drink",
    "the-trodden-mud", "the-thorn-screen", "the-winter-hay", "the-kennel-yard", "the-hounds-beds",
    "the-hunting-lodge", "the-cut-bough", "the-wet-alders", "the-cast-antler", "the-twisted-oak", "the-deer-leap",
    "the-hounds-graves", "the-green-ride", "the-leaf-bank", "the-high-seat", "the-fungus-log", "the-far-sett",
    "the-soft-leaves", "the-humming-beech", "the-last-beeches",
  ],
  lingheath: [
    "the-ling-edge", "the-burnt-ling", "the-honey-stand", "the-heath-hollow", "the-turf-seat", "the-white-sand",
    "the-birch-scrub", "the-dry-pan", "the-heath-pool", "the-heath-foot",
    "the-ling-trod", "the-cone-ground", "the-broom-house",
  ],
  highdowns: [
    "the-north-slope", "the-old-mound", "the-downs-top", "the-sky-edge", "the-downs-pond", "the-cut-figure",
    "the-figures-foot", "the-wind-corner", "the-loose-flints", "the-north-path",
    "the-slant-path", "the-foot-of-the-down",
  ],
  downs: [
    "the-hills-skirt", "the-chalk-scar", "the-wind-bent-thorn", "the-worn-turf", "the-lark-ground",
    "the-cropped-bowl", "the-grass-terraces", "the-pale-ridge", "the-butterfly-bank", "the-broken-chalk",
    "the-lone-mound", "the-mound-side", "the-hare-forms", "the-open-down", "the-long-view", "the-white-path",
    "the-cowslip-slope", "the-crossing-paths", "the-blind-combe", "the-barrow-path", "the-long-mound",
    "the-rutted-edge", "the-stance-bank", "the-short-cut", "the-ring-ditch", "the-sunning-stones", "the-grass-sea",
    "the-lower-slope", "the-combe-floor", "the-combe-mouth", "the-mound-foot", "the-yellow-turf", "the-quaking-grass",
    "the-rabbit-banks", "the-warren", "the-nibbled-green", "the-ringed-mound", "the-far-side", "the-pony-ground",
    "the-pony-path", "the-chalk-pool", "the-trampled-edge", "the-burnet-slope", "the-graves-edge", "the-lower-warren",
    "the-loose-burrows", "the-sand-scrape", "the-standing-flint", "the-middle-down", "the-dust-bath",
    "the-bare-prints", "the-stubbed-thorns", "the-buzzards-post", "the-dry-dip", "the-west-slope", "the-stone-litter",
    "the-narrow-shelf", "the-sunk-mound", "the-harrow-marks", "the-old-field-lines", "the-long-grass",
    "the-quiet-hollow", "the-twice-dug-mound", "the-last-thistles", "the-bone-litter", "the-flattened-grass",
    "the-hound-paths", "the-chewed-thorn", "the-scratched-bank", "the-marked-stone", "the-slopes-end",
    "the-bald-turf", "the-low-thorns", "under-the-bank", "the-clean-bones", "the-whelping-hole", "the-dams-shelf",
    "the-pups-ground", "the-loose-chalk", "the-raw-earth",
  ],
  townfields: [
    "the-field-path", "the-old-plough-ridges", "the-field-corner", "the-barley-strips", "the-scarecrow",
    "the-bean-rows", "the-orchard-wall",
  ],
  farms: [
    "the-pig-run", "the-drying-racks", "the-churchyard-stile", "the-kitchen-rows", "the-yard-lane", "the-north-sty",
    "northfold-house", "northfold-barn", "the-turnip-patch", "nettle-house", "northfold-gate", "nettle-barn",
    "nettle-sty", "nettle-yard", "the-track-gate", "the-stubble", "the-straw-mans-field", "the-farms-cross",
    "the-middle-lane", "the-muddy-ford", "the-lane-turn", "the-south-lane", "the-farm-pond", "the-rick-yard",
    "the-threshing-floor", "southfold-gate", "the-long-barn", "the-barn-end", "the-oat-field", "southfold-sty",
    "the-pear-trees", "the-other-straw-man", "the-cabbage-rows", "the-drove-stile", "the-slop-trough",
    "southfold-house", "the-wood-stack", "the-whetstone", "endacre-house", "endacre-sty",
    // the rest of their fields (2026-12-29)
    "the-picked-stones", "the-vetch-field", "the-wind-hedge", "the-mustard-field", "the-harrowed-ground",
    "the-acorn-ground", "the-sloe-hedge", "the-hop-poles", "the-cinder-patch", "the-bare-fallow",
    "the-rook-field", "the-hedge-side", "the-ford-meadow", "the-plough-strips", "the-clay-hole", "the-leek-rows",
    "the-tares", "the-bean-poles", "the-long-furrows", "the-hedged-path", "the-gleaned-corner", "the-pea-rows",
    "the-cart-gap", "the-rye-field", "the-wheat-field", "the-wheat-middle", "the-cart-way", "the-rye-end",
    "the-bramble-bank", "the-lone-elm", "the-far-pasture", "the-mown-meadow", "the-haycocks", "the-flax-field",
    "the-flax-pool", "the-osier-bed", "the-hurdle-gap", "the-clover-field", "the-bee-skeps", "the-crab-apples",
    "the-wet-pasture", "the-willow-stumps", "the-south-hedge",
  ],
  common: [
    "the-cairn-track", "the-goat-walk", "the-worn-bank", "the-drovers-halt", "the-elbow", "the-bell-wethers-grave",
    "the-thorn-elbow", "the-long-common", "the-dew-hollow", "the-broad-drove", "the-cropped-ground",
    "the-upper-elbow", "the-stone-row", "the-turned-drove", "the-rowan-post", "the-drove-pool",
    "the-hoof-worn-stones", "the-stone-bield", "the-broom-slope", "the-strip-fields", "the-town-ditch",
    "the-drove-bar", "the-bank-foot", "the-bank-walk", "the-dug-bank", "the-boundary-thorn", "the-owl-post",
    "the-slack-hollow", "the-rush-slack", "the-far-common", "the-turf-fold", "the-split-boulder", "the-soft-moss",
    "the-bank-gap", "the-whin-bank", "the-meeting-of-banks", "the-high-bank", "the-harebell-bank", "the-fallen-post",
    "the-bank-head", "the-common-gate", "the-gorse-walk", "the-turbary", "the-black-cuts", "the-low-corner",
    "the-rushy-bottom", "the-cross-bank", "the-bank-stile",
    "the-goat-lawn", "the-furze-gaps", "the-pony-ring", "the-old-bounds", "the-plank-way", "the-tussocks",
    "the-swept-stone", "the-low-swell", "the-bee-bank", "the-three-trods", "the-dropped-stones", "the-heel-notch",
  ],
  lake: [
    "the-lake-path", "the-reeded-bay", "the-stony-point", "the-north-landing", "the-boat-keepers-house",
    "the-willow-point", "the-boat-nails", "the-basket-willows", "the-sunk-posts", "the-heron-shallows", "the-north-water", "the-rotten-punt",
    "the-kingfisher-bank", "the-rushes-end", "the-weed-beds", "the-boats-way", "the-cold-water", "the-east-shore",
    "the-moss-shore", "the-soft-flats", "the-lily-water", "the-island-landing", "the-lee-water", "the-stony-shore", "the-fish-stones",
    "the-beckmouth", "the-lake-stile", "the-dark-water", "the-drop-off", "the-island-garden", "the-still-water",
    "the-far-water", "the-ponies-drinking-place", "the-flat-shore", "the-drowned-timber", "the-west-rocks",
    "the-island-house", "the-east-point", "the-windy-water", "the-wet-hoofprints", "the-low-shore",
    "the-wrenched-stumps", "the-rocking-water", "the-islands-shadow", "the-bright-water", "the-washed-stones",
    "the-white-shingle", "the-heaped-dam", "the-deep-hole", "the-bare-rock", "the-duck-bay", "below-the-dam",
    "the-sunken-path", "the-south-water", "the-boat-ribs", "the-felled-willows", "the-mud-flats", "the-old-causeway",
    "the-south-landing", "the-bell-post", "the-low-pasture", "the-coffin-rest", "the-bleaching-ground", "the-ditch-bridge", "the-wet-meadow", "the-walls-end",
    "the-boat-hard", "the-carriage-house", ...OPEN_WATER,
  ],
  pastures: [
    "the-herds-way", "the-worn-step", "the-hill-pasture", "the-pasture-wall", "the-wall-stile", "the-bare-shoulder",
    "the-bracken-fall", "the-little-beck", "the-sheltered-hollow", "the-roe-lawn", "the-beck-terrace",
    "the-valley-corner", "the-alder-shade", "the-beck-crossing", "the-deer-wallow", "the-long-pasture",
    "the-flat-stones", "the-herds-gate", "the-valley-path", "the-beck-steps", "the-valley-top", "the-empty-fold",
    "the-beck-rise", "the-upper-pasture", "the-nettle-walk", "the-double-wall", "the-thistle-slope", "the-grey-boulders", "the-far-hill-sight", "the-east-shoulder",
    "the-dropped-wall", "the-stony-foot", "the-rowan-shelf", "the-beckside-stile",
    "the-walls-back", "the-hay-shelf", "the-steep-grass", "the-lone-gatepost",
  ],
  levels: [
    "the-levels-bank", "the-wet-steps", "the-sedge-turn", "the-middle-levels", "the-boar-wallow", "the-vole-banks",
    "the-willow-stubs", "the-soft-ground", "the-levels-pool", "the-otter-slide", "the-river-edge", "the-wath",
    "the-wath-landing", "the-flood-fence", "the-silted-ditch", "the-levels-corner", "the-white-tufts",
    "the-duckboards", "the-hound-ground", "the-reed-bank", "the-salt-line", "the-levels-lane",
  ],
  dunes: [
    "the-back-of-the-dunes", "the-slack-path", "the-marram-corner", "the-blown-fence", "the-sand-shoulder",
    "the-shore-path", "the-shell-drift", "the-tern-bank", "the-driftwood-heap", "the-brackish-pool",
    "the-buried-boat", "the-last-dune",
    "the-cut-dune", "the-marram-hollow", "the-buckthorn", "the-old-tideline",
  ],
  riverbridge: [
    "the-west-abutment", "the-fallen-bridge", "the-east-abutment",
  ],
  quarry: [
    "the-rim-path", "the-crane-footing", "the-spoil-edge", "the-overgrown-tip", "the-sheer-edge", "the-levels-rim",
    "the-upper-bench", "the-bench-corner", "the-ledge-end", "the-rim-stair", "the-wedge-marks", "the-adit",
    "the-quarry-floor", "the-shattered-floor", "the-tip-foot", "the-slipped-spoil", "the-quarry-road",
    "the-tally-hut", "the-dressing-shed", "the-chip-heaps", "the-stone-road", "the-flooded-cut", "the-half-cut-block",
    "the-narrow-cut", "the-iron-seam", "the-wheel-grooves", "the-lower-floor", "the-split-face", "the-dropped-stone",
    "the-red-streaks", "the-sledge-way", "the-roller-stones", "the-south-face", "the-dusted-path", "the-broken-bench",
    "the-last-cutting",
    "the-cart-wait", "the-loading-bank",
  ],
  mine: [
    "the-candle-shelf", "the-first-props", "the-low-stope", "the-wet-wall", "the-dripping-level", "the-adit-foot",
    "the-crawl", "the-wax-level", "the-prop-stacks", "the-cracked-roof", "the-ringing-floor", "the-mine-sump",
    "the-drowned-tools", "the-masters-face",
  ],
};

// THE SAME NAMES, SAID IN A SENTENCE (2026-12-29). A job said "The Red Shallows, on the north
// road", and that is out on the lower lake: a player walked the road from end to end for it.
// Every place with a name on the map has its words here, and a room in none of them is the road's.
export const NORTH_PLACE_WORDS: Record<string, string> = {
  unthank: "in Unthank", forest: "in the hunting forest", lingheath: "on the ling heath", highdowns: "on the high downs",
  downs: "on the downs", townfields: "in the town fields", farms: "on the farms", common: "on the common", lake: "by the lake",
  pastures: "on the hill pastures", levels: "on the river levels", dunes: "in the dunes", riverbridge: "at the river bridge",
  quarry: "at the quarry", mine: "in the mine", moss: "on the moss", furze: "in the furze", oxfields: "in the ox fields",
  walledhill: "on the walled hill", oldpark: "in the old park", carr: "in the alder carr", meadows: "in the beck meadows",
  lowerlake: "out on the lower lake", sandclimb: "on the sand climb", valleyclimb: "on the valley climb", goatroad: "on the goat road",
  fells: "on the grey fells", birches: "in the birch wood", huts: "at the summer huts", tarns: "by the black tarns",
  stones: "at the standing stones",
};
const PLACE_OF = new Map(Object.entries(NORTH_CAPTION_ROOMS).flatMap(([place, rooms]) => rooms.map((r): [string, string] => [r, place])));
const OUT = new Set(LAKE_WATER), ISLE = new Set(LAKE_ISLAND);
/** Where a room of the north country is, as a person would say it. */
export function northPlace(room: string): string {
  const place = PLACE_OF.get(room);
  if (!place) return "on the north road";
  if (ISLE.has(room) && room !== "the-bare-rock") return "on the lake's island";
  return room === "the-bare-rock" || (place === "lake" && OUT.has(room)) ? "out on the lake" : NORTH_PLACE_WORDS[place]!;
}
