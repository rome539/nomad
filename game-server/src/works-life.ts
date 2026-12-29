// WHAT LIVES ON THE FARMS, ON THE LAKE, AND IN THE QUARRY AND ITS MINE (2026-12-22;
// new-countries-plan.md, "What lives and happens in the six places"). Names, rooms and
// lines only: places-life.ts spreads them in with the forest's and the downs'. What they do
// is farms.ts, lake.ts and quarry.ts, all called through wild-places.ts.
//
// The quarrymen were down the hole on the day Goodleave tied its gates, and went on working.
// They are dead, and so is the straw a sort of dead. The reivers are living men.
import { LAKE_WATER, PLACES_GROUND, QUARRY_MINE } from "./north-places";
import { FARM_BANKS, MOSS_MUD, landOf } from "./north-far";
import { FAR_HIT, FAR_HURT, FAR_LOOKS, FAR_MOVE, FAR_NEW, FAR_PRINTS, FAR_STILL, FAR_VITALS, FAR_WITNESSED } from "./far-life"; // the lands round the edges

const ground = (kind: string): string[] => PLACES_GROUND[kind] ?? [];
export const FARM_ROOMS = new Set([...ground("field"), ...ground("farm")]);
/** The hunters that live on the farms and keep to them (2026-12-29). One of the same kind from anywhere else is not
 *  given a home there, and one of the farms' is not given a home anywhere else. */
export const FARM_KEPT = new Set(["hill-fox", "the-raiding-fox", "badger", "old-badger", "buzzard"]);
/** Which land of the north a room is, to this kind of animal: north-far.ts, and the farms to those that keep to them. */
export const landFor = (line: string, room: string): string =>
  line === "rabbit" && FARM_BANKS.includes(room) ? "farmbanks" : FARM_KEPT.has(line) && FARM_ROOMS.has(room) ? "farms" : landOf(room);
export const LAKE_ROOMS = new Set(LAKE_WATER);
/** All of the lake's country, water, shore and island. */
export const LAKE_COUNTRY = new Set([...LAKE_WATER, ...ground("island"), ...ground("lakeside"), ...ground("wet"), ...ground("water"),
  "the-east-shore", "the-low-pasture", "the-coffin-rest", "the-bleaching-ground", "the-ditch-bridge", "the-ponies-drinking-place", "the-wet-hoofprints", "the-walls-end"]);
/** Where the farmers, the boat-keeper, the islander and the goat people live. Nothing wild walks in, not even
 *  starving, and no walk is planned through them (unthank.wildWays, routes.ts). 2026-12-24. */
export const HOUSES = new Set(["northfold-house", "nettle-house", "southfold-house", "endacre-house", "the-boat-keepers-house", "the-island-house",
  "inside-the-cheese-hut", "inside-the-middle-hut", "inside-the-far-hut"]); // the goat people's, 2026-12-26
export const QUARRY_ROOMS = new Set([...ground("crag"), ...ground("quarry"), ...QUARRY_MINE]);

export const PIG = "farm-pig", REIVER = "reiver", STRAW_MAN = "straw-man";
export const DUCK = "lake-duck", WET_PONY = "wet-pony";
// Not anything you would find in a book of animals (2026-12-23): a toad as big as a cow in the mud, a heap
// of mud and roots that keeps the dam, a drowned man on the bed of the lake, and what eats lights in the mine.
export const SLOUGH = "slough", HEAPER = "heaper", UNDER_ROWER = "under-rower", CANDLE_EATER = "candle-eater";
export const HAULERS = ["hauler", "head-hauler"], BENCH_MAN = "bench-man", QUARRY_MASTER = "the-quarry-master";
export const QUARRYMEN = [...HAULERS, BENCH_MAN, QUARRY_MASTER];
/** Animals as animals are: they sleep, and keep away from a flame. */
export const WORKS_ANIMALS = [PIG, DUCK];
export const WORKS_ALL = [...WORKS_ANIMALS, SLOUGH, CANDLE_EATER, HEAPER, UNDER_ROWER, WET_PONY, REIVER, STRAW_MAN, ...QUARRYMEN, ...FAR_NEW];
/** Once in a long while, on nothing, or on somebody else's pig: not by anything the world counts. */
export const FED_APART = [WET_PONY, REIVER, ...FAR_NEW];
/** What a slough takes from the mud, whole (slough.ts). It is on nobody's list of hunters: it does not go after
 *  anything, so none of what a hunter does (stalking, chasing, coming at a camp) is for it. */
export const SLOUGH_EATS = new Set([DUCK, "water-vole", "rat", "fleet-rat", "otter", "grey-heron", "bittern", "oystercatcher"]);
/** ...and how fast it gets hungry, against everything else: a meal most of a day. */
export const SLOUGH_HUNGER = 0.15;
// EACH FEEDS ON ITS OWN GROUND (living-regions.md, rule 3), by the kind of ground a room is
// (zone-data OWN_FORAGE_GROUNDS). The ducks graze the weed and the shore as any grazer does.
export const WORKS_FORAGE: Record<string, Set<string>> = {
  [PIG]: new Set(["farm-sty", "farmyard"]), [CANDLE_EATER]: new Set(["quarry-mine"]),
};
/** ...and how that looks, where "noses through the muck" is not it. */
export const WORKS_FEEDS: Record<string, string> = {
  [PIG]: "The pig puts its whole face in, and there is a noise like a drain.",
  [DUCK]: "The duck goes under as far as its tail, and comes up with weed hanging out of its bill.",
  [CANDLE_EATER]: "The candle-eater runs its tongue along the wall, finds a place where tallow has dripped, and stays there.",
};
/** What may be on the water without a boat. */
export const SWIMS = new Set([DUCK, HEAPER, WET_PONY, UNDER_ROWER, "otter", "grey-heron"]);

// ---- places ------------------------------------------------------------------------------
export const STIES = ["the-north-sty", "nettle-sty", "southfold-sty", "endacre-sty"];
export const RICK_YARD = "the-rick-yard";
export const FARM_DOORS = ["the-track-gate", "the-drove-stile"];
/** Ground soft enough to lie in, by the rooms' own words. */
export const MUD = new Set(["the-soft-flats", "the-reeded-bay", "the-mud-flats", "the-moss-shore", "the-flat-shore", "the-low-shore", "the-duck-bay", "the-wet-meadow",
  ...MOSS_MUD]); // ...and off the planks of the moss (2026-12-26)
/** ...and where in it the eyes are, when it is not plain mud. */
export const MUD_LIES: Record<string, string> = {
  "the-reeded-bay": "In the mud under the reeds", "the-moss-shore": "Out in the wet moss", "the-low-shore": "In one of the round holes full of water",
  "the-green-lawn": "In the middle of the lawn, where the green is thinnest,", "the-slough-hole": "In the cream-coloured mud of the wallow", "the-rushes": "In the wet between two clumps of rushes",
  "the-sunk-cart": "Close by the wheel, in the moss,", "the-dark-seep": "In the black water",
  "the-duck-bay": "In the paddled mud at the edge", "the-wet-meadow": "Down in the wet, between two hummocks,",
};
export const DUCK_PLACES = ["the-duck-bay", "the-weed-beds", "the-lily-water", "the-lee-water", "the-reeded-bay", "the-low-shore"];
export const DAM = "the-heaped-dam";
/** Under water for as long as the dam stands. */
export const DAM_DROWNS = new Set(["below-the-dam", "the-sunken-path"]);
/** The stone's way: up it and back. A gang of three starts at each end. */
export const HAUL = ["the-stone-road", "the-wheel-grooves", "the-sledge-way", "the-roller-stones", "the-south-face"];
/** What lies under each ledge. */
export const UNDER_LEDGE: Record<string, string[]> = {
  "the-upper-bench": ["the-wedge-marks"], "the-bench-corner": ["the-quarry-floor", "the-shattered-floor"], "the-ledge-end": ["the-adit"],
};
export const MASTERS_FACE = "the-masters-face";
/** Where the mine's bats find their midges, and the way they go out at dusk. */
export const MINE_FLIES = ["the-wet-wall", "the-mine-sump", "the-drowned-tools", "the-wax-level", "the-flooded-cut"];

// ---- food ----------------------------------------------------------------------------------
export const WORKS_ALSO_EATS: Record<string, string[]> = {
  "hill-fox": [DUCK], "the-raiding-fox": [DUCK], "marsh-hound": [DUCK], "masterless-dog": [DUCK], "lead-dog": [DUCK],
  "grey-wolf": [PIG, DUCK], "dire-wolf": [PIG, DUCK],
};

// ---- the lines --------------------------------------------------------------------------------
const all = <T>(ids: string[], v: T): Record<string, T> => Object.fromEntries(ids.map((id) => [id, v]));

export const WORKS_MOVE: Record<string, string> = {
  ...FAR_MOVE,
  [PIG]: "Trotters go {dir} at a busy little run, with grunting.",
  [REIVER]: "Somebody runs {dir}, bent over, in rag boots.",
  [STRAW_MAN]: "Something rustles {dir}, a step at a time, like a mattress being dragged.",
  [DUCK]: "Wings whistle over {dir}, a good many, and then water rips.",
  [SLOUGH]: "Mud lets go of something {dir}, slowly, and a great deal of it.",
  [HEAPER]: "Something heavy squelches {dir}, dragging a timber behind it.",
  [UNDER_ROWER]: "Bubbles come up {dir}, in a line, one after another, at a walk.",
  [WET_PONY]: "Small hooves go {dir}, one before the other, and every one of them squelches.",
  ...all(HAULERS, "Stone groans over stone {dir}, a yard at a time, and men breathe out together."),
  [BENCH_MAN]: "Nailed boots shift along a ledge {dir}.",
  [CANDLE_EATER]: "Big hands pat along the wall {dir}, and something snuffs.",
  [QUARRY_MASTER]: "An iron bar taps the wall {dir}, and stops, and taps.",
};
export const WORKS_STILL: Record<string, string> = {
  ...FAR_STILL,
  [PIG]: "a long contented grunt, with a question at the end of it",
  [REIVER]: "a man breathing through his mouth, so as to be quiet",
  [STRAW_MAN]: "straw settling, though nothing has leaned on it",
  [DUCK]: "low talk, on the water, all at once",
  [SLOUGH]: "one very big bubble coming up through mud, and taking its time",
  [HEAPER]: "mud being slapped on mud, and patted",
  [UNDER_ROWER]: "a slow knock on wood, from the wrong side of it",
  [WET_PONY]: "water dripping, on dry ground",
  ...all(HAULERS, "leather creaking under a weight that has stopped"),
  [BENCH_MAN]: "one stone being set down beside another",
  [CANDLE_EATER]: "a wet nose, working",
  [QUARRY_MASTER]: "somebody counting under his breath, in feet and inches",
};
export const WORKS_REST: Record<string, string> = {
  [PIG]: "flat out on its side in the straw, twitching at a dream",
  [DUCK]: "asleep on the water with its beak down its back, one eye half open",
  [CANDLE_EATER]: "curled up on the rock with its big hands folded over its nose",
};
export const WORKS_PRINTS: Record<string, string> = {
  ...FAR_PRINTS,
  [PIG]: "short cloven prints, all over one another, and every one of them deep",
  [REIVER]: "a man's feet, soft at the edges, as if they had been wrapped",
  [STRAW_MAN]: "no feet at all, only two scraped lines with bits of straw in them",
  [DUCK]: "small webbed prints, turned in",
  [SLOUGH]: "one broad smooth groove, as wide as a cart, and nothing either side of it",
  [HEAPER]: "round pits full of water, and knuckle marks in front of them",
  [UNDER_ROWER]: "a man's bare feet, white with silt, and lake water standing in them",
  [WET_PONY]: "small unshod hoofprints, very neat, with water standing in them",
  ...all(HAULERS, "bare heels dug in deep, three pairs, one behind another, and a groove"),
  [BENCH_MAN]: "nailed boots, going no further than the edge",
  [CANDLE_EATER]: "the flats of two broad hands, one before the other, and hardly any feet",
  [QUARRY_MASTER]: "square-toed boots, white with dust, each exactly a yard from the last",
};
export const WORKS_HURT: Record<string, { out: string; in_: string }> = {
  ...FAR_HURT,
  [PIG]: { out: "goes {dir} at a scream.", in_: "comes in squealing, sees you, and is pleased." },
  [DUCK]: { out: "goes off the water {dir}, low, with its feet running.", in_: "comes in on its heels and skids." },
  [SLOUGH]: { out: "heaves itself off {dir} on its belly.", in_: "comes in on its belly, pushing the mud in front of it." },
  [CANDLE_EATER]: { out: "goes off {dir} along the wall, hand over hand, whimpering.", in_: "comes in along the wall with its nose up." },
  [REIVER]: { out: "breaks off and runs {dir}, bent double.", in_: "comes in at a run and ducks down." },
};
export const WORKS_HIT: Record<string, string[]> = {
  ...FAR_HIT,
  [PIG]: ["butts you behind the knee"],
  [REIVER]: ["cuts at you with a short bent blade", "swings the knotted end of the rope into you", "gets his shoulder under your ribs and shoves"],
  [STRAW_MAN]: ["puts both arms round you, and there is a hay-fork somewhere in there", "drags a sleeve full of thorn across you", "falls on you, and it weighs a great deal more than straw"],
  [SLOUGH]: ["shuts its mouth on you as far as the hip, and there are no teeth in it, only a great deal of mouth", "puts one hand on you and leans", "butts you down flat in the mud"],
  [HEAPER]: ["swings an arm round, and there is half a tree in it", "brings both fists down on you, and they come apart a little, and go back", "shoves you over with its shoulder"],
  [UNDER_ROWER]: ["takes you round the neck with an arm as cold as the bottom", "clubs you across the ribs with a forearm as heavy as wet rope", "gets hold of your collar and leans back, toward the water"],
  [WET_PONY]: ["bites, and its teeth are not a pony's", "turns and puts both back feet into you", "leans on you with its whole cold weight"],
  ...all(HAULERS, ["drives a fist into you with the whole of his lean behind it", "leans, and the whole gang leans with him", "brings the ring of his harness down on you"]),
  [BENCH_MAN]: ["hits you with the stone he was going to drop", "brings the stone down on your foot", "kicks your foot off the edge"],
  [CANDLE_EATER]: ["rakes at you with a hand made for shifting rock", "gets its wet mouth round your wrist, feeling for the flame", "climbs up you"],
  [QUARRY_MASTER]: ["brings the iron bar round flat, at the height he has measured", "drives the end of the bar into you as if he were starting a hole", "sets you against the wall with one hand and hits what sticks out", "strikes once, and you hear the place ring"],
};
export const WORKS_VITALS: Record<string, string[]> = {
  ...FAR_VITALS,
  [REIVER]: ["gets the rope over your head and puts his knee in your back"],
  [STRAW_MAN]: ["holds you in against its coat until you have breathed in all the chaff there is"],
  [SLOUGH]: ["swallows, and there is no more of you than a boot"],
  [HEAPER]: ["picks you up and builds you in"],
  [UNDER_ROWER]: ["goes back down, with you, and walks on along the bottom"],
  [CANDLE_EATER]: ["puts both hands over your face, to see if there is any light in there"],
  [WET_PONY]: ["walks on, with you, and the water closes over the both of you"],
  ...all(HAULERS, ["drags the runner over you, and does not look round to see what the bump was"]),
  [BENCH_MAN]: ["lets go of the biggest one"],
  [QUARRY_MASTER]: ["finds the seam in you with his thumb, and strikes there"],
};
export const WORKS_WITNESSED: Record<string, string[]> = {
  ...FAR_WITNESSED,
  [PIG]: ["The pig puts its nose in your hand, finds nothing in it, and gives you time to think again.", "The pig scratches its side on a post, slowly, up and down, with its eyes shut."],
  [REIVER]: ["The reiver holds a wet finger up to see where the smoke would go."],
  [STRAW_MAN]: ["A handful of straw works its way out of the straw man's cuff, and falls."],
  [DUCK]: ["A duck stands on its head and shows you its other end for a while.", "Two of the ducks swim at each other with their necks out, and think better of it."],
  [SLOUGH]: ["The slough shuts one eye, and then the other, and a wagtail gets up off its head."],
  [HEAPER]: ["The heaper slaps a handful of mud on, looks at it, and slaps on another.", "The heaper pulls a timber up out of the lake, holds it to where it might go, and tries it the other way round.", "The heaper presses a piece of its own arm back into place."],
  [WET_PONY]: ["The wet pony looks round at you, and away over the lake, and at you.", "The wet pony puts its head down to the grass, and does not eat any."],
  "hauler": ["The hauler gets both arms round a loose block, carries it out of the way, and sets it down.", "The hauler turns his palms up and looks at them, and shuts them on the straps of his harness again."],
  "head-hauler": ["The head hauler gets both arms round a loose block, carries it out of the way, and sets it down.", "The head hauler feels for the knife on its string, and leaves it where it is."],
  [BENCH_MAN]: ["The bench-man takes one stone off the row, tries the weight of it, and puts it back in its place."],
  [CANDLE_EATER]: ["The candle-eater puts its face to a niche in the wall and licks it out.", "The candle-eater turns its whole head to you and draws the air in. It has no eyes to do it with."],
  [QUARRY_MASTER]: ["The Quarry Master puts his palm flat on the pale wall and stands there.", "The Quarry Master holds the rule against the dark, reads it, and writes nothing down."],
};
export const WORKS_MORPHS: Record<string, string[]> = {
  [PIG]: ["This one is black at one end and pink at the other.", "This one is old and has a beard.", "This one has a bit of blue wool tied round its tail."],
  [REIVER]: ["This one has a scarf over his face and very young eyes.", "This one is missing the ear on the side he keeps away from you."],
  [DUCK]: ["This one is a drake, green in the head.", "This one is quite white, and the rest do not seem to have noticed."],
  [SLOUGH]: ["This one has a young willow growing on its back.", "This one has a fence post in it, and does not seem to know."],
  [HEAPER]: ["This one has the back of a chair in its shoulder.", "This one has a clump of yellow flags growing out of its neck."],
  "hauler": ["This one leans a little to the left of the others.", "This one has a rag round his head, tied by somebody with better hands.", "This one has a tin whistle down the front of his harness."],
  [CANDLE_EATER]: ["This one has old tallow all down its chin.", "This one has a burnt lip."],
};

// ---- a close look --------------------------------------------------------------------------------
export const WORKS_LOOKS: Record<string, string> = {
  ...FAR_LOOKS,
  [PIG]: "The notch in the ear is one of four, and every child in Unthank can read them. It has been scratched behind that ear so regularly that it holds its head ready. Nobody up here would hurt it, and you find that you would not know how to begin.",
  [REIVER]: "He has a wife, or somebody, who sews: the patches are small and square. What he has not got is a pig. There will be two more like him close by, and the one to look at first is whichever of them is carrying fire. If he falls the others will not leave him lying here.",
  [STRAW_MAN]: "It was made to keep things off a field by standing still, and it was put up by people who wanted it to look alive. There is no one thing in it to stick a point into. It does not like to be looked at with a light: it stands, then, the way it was told to. And it is made of straw.",
  [DUCK]: "The whole raft of them sleeps in turns. If there is shouting, or a blow struck, they all go up together, and there is not a soul round this lake who does not lift their head and look to see where from.",
  [SLOUGH]: "It has the shape of a toad and the size of a cow, and it is as green as the reeds, with dry mud coming off its back in flakes. It lies out where the ground is soft, with its eyes up, and waits for something to stand still near it, a duck or a rat or you. When nothing has for long enough, it hauls itself out in the dark and drags itself along the shore to lie somewhere else. The tongue is as thick as your leg. An edge goes through it.",
  [HEAPER]: "There is no skin anywhere on it. It is lake mud and drowned roots, holding on to each other. It built the thing across the foot of the lake, it and the others, and the lake has come up behind and gone over a path that people used. It hears any leak, however small. Pull a timber out and it will be there to put it back, and it may see you first.",
  [UNDER_ROWER]: "He went down with a boat, and got up, and went on. He walks along the bottom all day with his face turned up. When a boat goes over he puts a hand to the keel, the way he would have on any morning of his life, and holds it, and does not know what to do next. He has very strong hands.",
  [WET_PONY]: "The mane is wet, and the ground under it is wet, and nothing round about is. It has turned itself so that the place behind the shoulder is just by your hand. No other pony will stand near it. If your hand did stick to it, an edge might get you loose, or a good hard blow, and it would want to be soon.",
  "hauler": "Three to a stone, each in his own harness. All three leaning together could push down a house. If one of them falls the other two have his share of the stone as well, and it is too much for them. They keep to the stone's way, up it and down it, and they do not go round people.",
  "head-hauler": "The front man carries a knife, in case the stone should ever take charge on a slope and drag the gang down after it. He has not had to use it yet. He would cut himself out and walk away on his own feet, and the rest would have to see to themselves.",
  [BENCH_MAN]: "He was put up there to drop the loose stuff before it dropped by itself, and to call out first. He has stopped calling out. From underneath there is not much you can do about him, unless you can throw, or have something long enough to hook him by the leg. Up on his own ledge he is only a man with a stone.",
  [CANDLE_EATER]: "There are no eyes under that skin, nor any place for them. It smells light, or feels the warmth of it on its face. The miners left it their candle ends, on purpose, at the bottom of the niches, so that it would let the lit ones be. There are no more miners. In the dark it has no idea where you are.",
  [QUARRY_MASTER]: "The drawings on the table are his, and the town in them is a great deal bigger than the one that got built. He has gone on getting out the stone for it. He is dressed in dust as thick as a coat, and an edge goes in and finds more dust. He keeps close by the props. He set every one, and he knows what each of them is holding up.",
};
