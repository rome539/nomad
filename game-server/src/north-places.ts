// WHAT THE SIX PLACES ARE MADE OF (2026-12-22; new-countries-plan.md, "More ground"): the
// hunting forest, the downs, the farms, the lake, the quarry with its mine, and Unthank's
// newer lanes. Read from each room's own words, and spread into north-ground.ts, so every
// table that knows the north road knows these too.
//   wood      oaks, beeches, rides and their pools; thicket the brake, hazel and thorn
//   sett      the badgers' own; drive the hurdles and nets; hive the two humming trees;
//             lodge the kennels and the hunting lodge
//   green     the downs' turf; warren the rabbits'; lair the grey dam's; mound the five
//   field     dug and sown ground; farm the yards, lanes, barns and houses
//   wet, reed, water   the lake's soft edges and its shallows; lakeside its made or bare shore
//   island    where the boat goes; lake the open water itself
//   crag      the quarry's faces and ledges; quarry its floor and works; mine what is under it
//   street, built   Unthank
//   oaks, downs   all of the forest's trees, and all of the open downs, whatever else each is
// Nothing that roams settles on farm, lakeside, island, lake, quarry or mine: what lives
// there was put there, and keeps to it (works-life.ts).
import {
  FAR_WATER, FAR_FORAGE, FAR_LEVELS, FAR_RUN, FAR_DRIP, FAR_CREAK, FAR_VANTAGE, FAR_INDOORS, FAR_BECK_FISH, FAR_TARN_FISH, FAR_STILL, FAR_FLOOR,
  FAR_LANDS, FARM_BANKS, OPEN_WATER, LOWER_LAKE,
} from "./north-far"; // the four hundred rooms round the edges (2026-12-26)
import { farVoice, FAR_VOICES, FAR_DARK } from "./far-words";
const list = (s: string): string[] => s.trim().split(/\s+/).map((r) => "the-" + r);

const HUNTING_OAKS = list(`stub-oak wicket broken-paling road-beeches leaning-hornbeam two-beeches squirrel-oak root-step
  ivy-gate kerb-oaks dark-hollies crossed-boughs harts-water wind-thrown-oak mossed-trunk dyke-wood fallen-ivy thick-holly
  worn-threshold crossing-stones bank-oaks rooted-stair black-leaves knocked-trees cold-dip deer-slots fraying-stock
  damp-hollow sunk-stream warm-bed stripped-logs mouldered-rack winter-hay alder-pool deers-drink trodden-mud cut-bough
  wet-alders twisted-oak deer-leap leaf-bank high-seat fungus-log soft-leaves last-beeches`);
const RIDES = list("grown-over-ride long-ride horn-post doe-lawn long-shadows hidden-lawn green-ride cast-antler beaten-path night-path");
const BRAKES = list("bramble-edge bracken-floor knotted-thorns young-ashes hazel-stools nutting-ground thorn-screen");
const SETTS = list("badger-bank sett dug-roots far-sett");
const DRIVES = list("beaters-line drive-head drive stop-stand funnel netted-gap hurdle-line hanging-nets");
const HIVES = list("stinging-oak humming-beech");
const LODGE = list("kennel-yard hounds-beds hunting-lodge hounds-graves");

const DOWNS = list(`hills-skirt chalk-scar wind-bent-thorn worn-turf lark-ground cropped-bowl grass-terraces pale-ridge
  butterfly-bank broken-chalk mound-side hare-forms open-down long-view white-path cowslip-slope crossing-paths blind-combe
  barrow-path rutted-edge stance-bank short-cut ring-ditch sunning-stones grass-sea lower-slope combe-floor combe-mouth
  mound-foot yellow-turf quaking-grass far-side pony-ground pony-path chalk-pool trampled-edge burnet-slope graves-edge
  standing-flint middle-down dust-bath bare-prints stubbed-thorns buzzards-post dry-dip west-slope stone-litter
  narrow-shelf harrow-marks old-field-lines long-grass quiet-hollow last-thistles slopes-end bald-turf low-thorns`);
const WARREN = list("rabbit-banks warren nibbled-green lower-warren loose-burrows sand-scrape");
// Turf eaten down or dug under, by its own words, outside the warren proper: where a rabbit moves to.
const BURROW = list("cropped-bowl bald-turf long-grass stance-bank butterfly-bank hills-skirt").concat(FARM_BANKS);
const MOUNDS = list("lone-mound long-mound ringed-mound sunk-mound twice-dug-mound");
const LAIR = [...list(`bone-litter flattened-grass hound-paths chewed-thorn scratched-bank marked-stone clean-bones
  whelping-hole dams-shelf pups-ground loose-chalk raw-earth`), "under-the-bank"];

const FARM_FIELDS = list(`turnip-patch kitchen-rows stubble straw-mans-field oat-field other-straw-man cabbage-rows pear-trees
  picked-stones vetch-field wind-hedge mustard-field harrowed-ground acorn-ground sloe-hedge hop-poles bare-fallow
  rook-field ford-meadow plough-strips clay-hole leek-rows tares bean-poles long-furrows gleaned-corner pea-rows
  rye-field wheat-field wheat-middle rye-end bramble-bank lone-elm far-pasture mown-meadow haycocks flax-field flax-pool
  osier-bed clover-field bee-skeps crab-apples wet-pasture willow-stumps south-hedge`);
const FARM_HOUSES = ["northfold-house", "nettle-house", "southfold-house", "endacre-house"];
const FARM_ROOFS = ["northfold-barn", "nettle-barn", "nettle-sty", "southfold-sty", "endacre-sty", ...list("north-sty long-barn")];
const FARM_YARDS = ["northfold-gate", "nettle-yard", "southfold-gate", ...list(`pig-run drying-racks churchyard-stile yard-lane
  track-gate farms-cross middle-lane muddy-ford lane-turn south-lane farm-pond rick-yard threshing-floor barn-end drove-stile
  slop-trough wood-stack whetstone cinder-patch hedge-side hedged-path cart-gap cart-way hurdle-gap`)];

/** The open lake. No exit leads onto it from land but at the landings, and none is walked. */
const LAKE_MIDDLE = list(`north-water weed-beds boats-way cold-water lily-water lee-water dark-water drop-off still-water
  far-water drowned-timber windy-water rocking-water islands-shadow bright-water deep-hole south-water`);
/** ...with the rest of it, and the second water below the dam (north-far.ts). */
export const LAKE_WATER: string[] = [...LAKE_MIDDLE, ...OPEN_WATER, ...LOWER_LAKE];
export const LAKE_ISLAND = list("island-landing island-garden west-rocks island-house east-point bare-rock");
const LAKE_WET = list("reeded-bay rushes-end moss-shore soft-flats lake-stile flat-shore low-shore mud-flats duck-bay wet-meadow");
/** Still water, weed, reed and paddled shore: where the ducks live. */
export const DUCK_WATER = list("weed-beds lily-water lee-water still-water bright-water islands-shadow duck-bay reeded-bay low-shore rushes-end clear-lane furrows");
const LAKE_GRASS = list("east-shore low-pasture coffin-rest bleaching-ground ditch-bridge ponies-drinking-place wet-hoofprints walls-end");
const LAKE_BARE = ["below-the-dam", ...list(`lake-path boat-hard stony-point north-landing boat-keepers-house willow-point boat-nails basket-willows sunk-posts
  heron-shallows rotten-punt kingfisher-bank stony-shore fish-stones beckmouth wrenched-stumps washed-stones white-shingle heaped-dam
  sunken-path boat-ribs felled-willows old-causeway south-landing bell-post`)];

const QUARRY_CRAG = list("rim-path sheer-edge levels-rim upper-bench bench-corner ledge-end south-face split-face broken-bench overgrown-tip last-cutting");
const QUARRY_FLOOR = list(`crane-footing spoil-edge rim-stair wedge-marks adit quarry-floor shattered-floor tip-foot
  slipped-spoil quarry-road cart-wait tally-hut dressing-shed chip-heaps loading-bank stone-road flooded-cut half-cut-block narrow-cut iron-seam
  wheel-grooves lower-floor dropped-stone red-streaks sledge-way roller-stones dusted-path`);
/** Under the quarry, down the adit: no daylight, no weather. */
export const QUARRY_MINE = list(`candle-shelf first-props low-stope wet-wall dripping-level adit-foot crawl wax-level prop-stacks
  cracked-roof ringing-floor mine-sump drowned-tools masters-face`);

/** Where the mine's walls have a niche for a candle, and what eats candles lives: all of it but the Master's. */
const NICHES = QUARRY_MINE.filter((r) => r !== "the-masters-face");
const TOWN_HOUSES = list("bakehouse lamplighters-house shared-house smiths-house");
const TOWN_LANES = list(`herb-gate garden-lane timber-lane pump-court bakers-step lamp-court strangers-row linen-lines
  little-green cats-wall north-lane cabbage-ends newcomers-street anvil-yard carters-halt posts-lane`);

export const PLACES_GROUND: Record<string, string[]> = {
  wood: [...HUNTING_OAKS, ...RIDES], thicket: [...BRAKES, "the-low-thorns", "the-last-thistles"],
  oaks: [...HUNTING_OAKS, ...RIDES, ...BRAKES], downs: DOWNS, // the two countries whole, so that what belongs to one keeps to it (places-life.ts)
  sett: SETTS, drive: DRIVES, hive: HIVES, lodge: LODGE,
  green: [...DOWNS, ...LAKE_GRASS], warren: WARREN, burrow: BURROW, mound: MOUNDS, lair: LAIR, perch: ["the-buzzards-post"],
  field: FARM_FIELDS, farmland: FARM_FIELDS, farm: [...FARM_HOUSES, ...FARM_ROOFS, ...FARM_YARDS],
  wet: LAKE_WET, reed: ["the-reeded-bay"], water: list("heron-shallows kingfisher-bank beckmouth"),
  lakeside: LAKE_BARE, island: LAKE_ISLAND, lake: LAKE_WATER, ducks: DUCK_WATER, niches: NICHES,
  crag: QUARRY_CRAG, quarry: QUARRY_FLOOR, mine: QUARRY_MINE,
  street: TOWN_LANES, built: TOWN_HOUSES,
};

// Water a beast drinks at and a hand can be washed in, by the room's own words.
export const PLACES_WATER: string[] = [...list(`harts-water crossing-stones cold-dip sunk-stream alder-pool deers-drink chalk-pool
  muddy-ford farm-pond reeded-bay stony-point north-landing boat-hard willow-point boat-nails basket-willows sunk-posts heron-shallows kingfisher-bank east-shore
  soft-flats island-landing beckmouth ponies-drinking-place flat-shore west-rocks low-shore washed-stones white-shingle
  heaped-dam bare-rock duck-bay old-causeway south-landing flooded-cut wet-wall mine-sump pump-court`), ...LAKE_WATER, ...FAR_WATER];

// Where something grows or washes up: berries, mast, grass, roots, weed.
export const PLACES_FORAGE: string[] = [...FAR_FORAGE, ...list(`grown-over-ride bramble-edge road-beeches leaning-hornbeam two-beeches squirrel-oak
  kerb-oaks long-ride harts-water bracken-floor mossed-trunk dyke-wood fallen-ivy bank-oaks doe-lawn long-shadows young-ashes
  hazel-stools nutting-ground hidden-lawn thorn-screen cast-antler twisted-oak green-ride fungus-log soft-leaves last-beeches
  hills-skirt wind-bent-thorn lark-ground cropped-bowl grass-terraces pale-ridge butterfly-bank mound-side hare-forms open-down
  long-view white-path cowslip-slope blind-combe barrow-path stance-bank ring-ditch grass-sea lower-slope combe-floor
  combe-mouth mound-foot yellow-turf quaking-grass far-side pony-ground burnet-slope graves-edge middle-down bare-prints
  stubbed-thorns west-slope stone-litter harrow-marks old-field-lines long-grass quiet-hollow last-thistles low-thorns
  rabbit-banks nibbled-green lower-warren turnip-patch kitchen-rows stubble oat-field cabbage-rows pear-trees middle-lane
  lane-turn south-lane drove-stile lake-path reeded-bay willow-point basket-willows rushes-end east-shore moss-shore ponies-drinking-place
  flat-shore wet-hoofprints low-shore duck-bay felled-willows boat-ribs low-pasture coffin-rest bleaching-ground ditch-bridge wet-meadow walls-end overgrown-tip rim-path
  last-cutting cabbage-ends weed-beds lily-water clear-lane furrows
  vetch-field wind-hedge mustard-field acorn-ground sloe-hedge rook-field ford-meadow leek-rows tares bean-poles
  gleaned-corner pea-rows rye-field wheat-field wheat-middle rye-end bramble-bank far-pasture mown-meadow haycocks
  clover-field crab-apples wet-pasture south-hedge`)];

/** Wet ground that sounds as the fen does. */
export const PLACES_LEVELS: string[] = [...LAKE_WET, ...FAR_LEVELS];
/** Running water you can hear. */
export const PLACES_RUN: string[] = [...list("harts-water crossing-stones cold-dip sunk-stream muddy-ford beckmouth"), "below-the-dam", ...FAR_RUN];
/** The lake against a shore, a jetty or a boat. */
export const PLACES_LAP: string[] = [...LAKE_WATER, ...LAKE_ISLAND.filter((r) => r !== "the-island-house"), ...list(`stony-point
  north-landing boat-hard willow-point boat-nails basket-willows sunk-posts heron-shallows kingfisher-bank east-shore stony-shore fish-stones ponies-drinking-place washed-stones
  white-shingle heaped-dam old-causeway south-landing`)];
/** Water coming through rock. */
export const PLACES_DRIP: string[] = [...list("wet-wall dripping-level mine-sump wax-level drowned-tools"), ...FAR_DRIP];
/** Timber, rope or chain that talks. */
export const PLACES_CREAK: string[] = ["northfold-barn", "nettle-barn", ...list(`crossed-boughs high-seat hanging-nets hounds-beds
  hunting-lodge long-barn boat-keepers-house north-landing crane-footing first-props prop-stacks masters-face linen-lines`), ...FAR_CREAK];
/** Rooms whose words say you can see from them. */
export const PLACES_VANTAGE: string[] = [...FAR_VANTAGE, ...list(`high-seat long-view pale-ridge crossing-paths middle-down bald-turf dams-shelf
  lake-stile rim-path sheer-edge levels-rim upper-bench`)];
/** Roofed. The mine besides, which is roofed and dark. */
export const PLACES_INDOORS: string[] = [...FARM_HOUSES, ...FARM_ROOFS, ...TOWN_HOUSES,
  ...list("hunting-lodge hounds-beds boat-keepers-house island-house tally-hut"), ...FAR_INDOORS];
/** Fished from the bank. What only the deep water holds waits for the boat. */
export const PLACES_FISH: string[] = [...list("stony-point north-landing kingfisher-bank beckmouth south-landing west-rocks"), ...LAKE_WATER, ...FAR_BECK_FISH, ...FAR_TARN_FISH];
/** Out on the water, how much of what bites is the char, which nobody has ever had off the bank. */
export const LAKE_CHAR_ODDS = 0.55;
/** ...and which of them is the lake, where nothing runs. The Beckmouth is still the beck. */
export const LAKE_FISH = new Set(PLACES_FISH.filter((r) => r !== "the-beckmouth" && !FAR_BECK_FISH.includes(r) && !FAR_TARN_FISH.includes(r)));
export const LAKE_MISS: string[] = [
  "The cork sits on the lake, and the lake sits under the cork, and neither of them moves.",
  "Something long goes by under the line without turning its head.",
  "You bring it in. The bait is gone, and whatever took it was tidy.",
];
/** Water that stands still enough to give a face back. */
export const PLACES_STILL: string[] = [...list("alder-pool lee-water still-water flooded-cut"), ...FAR_STILL];

const floors = (kind: string, rooms: string[]): [string, string][] => rooms.map((r) => [r, kind]);
/** What a step lands on where the room says it outright, or its ground would say wrong. */
export const PLACES_FLOOR: Record<string, string> = Object.fromEntries([
  ...Object.entries(FAR_FLOOR),
  ...floors("wood", [...LAKE_WATER, ...list("threshing-floor north-landing boat-keepers-house hounds-beds")]),
  ...floors("wet", list("muddy-ford heron-shallows")),
  ...floors("scree", ["the-loose-chalk", ...list(`picked-stones stony-point stony-shore fish-stones beckmouth washed-stones white-shingle spoil-edge
    shattered-floor tip-foot slipped-spoil chip-heaps roller-stones broken-bench`)]),
  ...floors("mud", list("trodden-mud wet-alders deers-drink pig-run mud-flats soft-flats clay-hole osier-bed")),
  ...floors("grass", [...RIDES, ...list(`overgrown-tip rim-path last-cutting little-green cabbage-ends
    ford-meadow far-pasture mown-meadow haycocks clover-field bee-skeps wet-pasture south-hedge bramble-bank wind-hedge lone-elm hedge-side`)]),
  ...floors("", list("kennel-yard hunting-lodge boat-hard south-landing old-causeway bare-rock west-rocks heaped-dam worn-threshold")),
]);

// WHICH WORDS A PLACE BORROWS (2026-12-22). The road's own are for open ground: turf
// underfoot, wind, a bird a long way off. Under the oaks they are the wood's; in the mine
// the bare stone's, which is what the halls have; and in the quarry the hill's rock.
const FOREST = new Set([...HUNTING_OAKS, ...RIDES, ...BRAKES, ...SETTS, ...DRIVES, ...HIVES, ...FAR_LANDS.birches!, ...FAR_LANDS.carr!, ...FAR_LANDS.oldpark!]);
const MINE = new Set(QUARRY_MINE), STONE = new Set([...QUARRY_CRAG, ...QUARRY_FLOOR, ...FAR_LANDS.fells!, ...FAR_LANDS.tarns!]);
const LAKE = new Set([...LAKE_WATER, ...LAKE_ISLAND, ...LAKE_WET, ...LAKE_GRASS, ...LAKE_BARE]);
/** Under trees: it sounds as the wood does. */
export const inForest = (roomId: string): boolean => FOREST.has(roomId);
/** The region whose words for the ground hold here. */
export function wordsOf(roomId: string, region: string): string {
  if (region !== "north") return region;
  return FOREST.has(roomId) ? "wood" : MINE.has(roomId) ? "upper" : STONE.has(roomId) ? "mountain" : region;
}
/** ...and for sitting down in it, where the hill's words are all about height. */
export const restsAs = (roomId: string, region: string): string => STONE.has(roomId) ? region : wordsOf(roomId, region);
/** Whose passing lines are heard here (PLACE_VOICES), or none and the road's own are. */
export function voiceOf(roomId: string): string | undefined {
  return farVoice(roomId) ?? (FOREST.has(roomId) ? "north-forest" : MINE.has(roomId) ? "north-mine" : STONE.has(roomId) ? "north-quarry"
    : LAKE.has(roomId) ? "north-lake" : undefined);
}
export const PLACE_VOICES: Record<string, string[]> = {
  ...FAR_VOICES,
  "north-forest": [
    "A long way in, wood knocks on wood, three times, and leaves off.",
    "A husk drops from high up and takes its time, from one bough to the next.",
    "Something light goes round to the other side of a trunk as you look at it.",
    "A bird scolds along the trees ahead of you, and then along the trees behind.",
    "The leaves settle where you have just been standing.",
    "There is a smell of fox, and further on there is not.",
    "Everything stops eating at once, all round you, and then starts again.",
  ],
  "north-lake": [
    "The lake makes a small sound against something, and makes it again.",
    "A ring opens on the water, a long way out, and goes on opening.",
    "Something dives without a splash. You see where it was.",
    "A duck laughs, further along, at nothing you can see.",
    "The top of the water shivers from one side to the other and is flat again.",
    "There is a smell of weed and cold mud, and wood that has been wet a long time.",
  ],
  "north-quarry": [
    "Iron taps on stone somewhere, evenly, and stops to see how it is getting on.",
    "A pebble comes down from a long way up, one ledge at a time.",
    "Somebody calls a word, slow, and a great many feet dig in.",
    "Dust slides off a ledge in a thin sheet and hangs where it fell.",
    "Your own step comes back to you off the far face, a little late.",
    "Under the ground, very faintly, something heavy is set down.",
  ],
  "north-mine": [
    "A prop ticks as it takes the weight, and then the next one does.",
    "Grit runs down out of the roof for as long as it takes to breathe in.",
    "There is a pick going somewhere, and it is not possible to say in which wall.",
    "The air smells of tallow, wet oak and old iron.",
    "Water finds its way down behind the stone, in no hurry.",
    "Something the size of a hand walks away from you along the wall.",
  ],
};
/** What there is to go by in the pitch dark, as the wood's quarters have (detail.QUARTER_DARK). */
export const PLACE_DARK: Record<string, string> = {
  ...FAR_DARK,
  "north-forest": "There is a trunk an arm's length off, and another behind it, and nothing to say which way you came between them.",
  "north-lake": "The ground is soft on one side of you and softer on the other, and the lake is saying something quietly to one of them.",
  "north-quarry": "It is stone every way you put a hand, and one of the ways has an edge.",
  "north-mine": "The wall is cold, and cut in ridges all slanting one way, with a rail worn along it at the height of a hip.",
};
