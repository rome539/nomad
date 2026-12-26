// WHAT LIVES ON THE NORTH ROAD, AND WHERE (2026-12-22; new-countries-plan.md, "How the
// animals live"). The eighth living region (living-regions.md). zone-data.ts spreads
// these into its tables, so that file does not grow.
//
// All of them roam on their own kind of ground (north-ground.ts) and none settles in
// Unthank, on the graves, on the paving or at the foot of Goodleave; the few rats of the
// town's yards, and Goodleave's, are put there by hand (north-rats.ts). The footpads are
// people and keep the stretch of road they were put on.
import { NORTH_GROUND } from "./north-ground";
import { PLACES_ROAMERS, PLACES_GROUPS, PLACES_SETTLES, PLACES_MOUTHS } from "./places-life";

type Group = { min: number; max: number; lone: number; near?: number };

export const NORTH_ROAMERS = new Set([
  "mountain-hare", "roe-deer", "rat", "red-hind", "feral-goat", "wild-boar", "water-vole", "oystercatcher",
  "grey-wolf", "hill-fox", "tawny-owl", "gaze-hound", "masterless-dog", "scarp-raven", "carrion-vulture", "marsh-hound", "otter", "fen-viper",
  "lynx", "ptarmigan", "stone-adder", "wood-stag", // the outer lands' (put down 2026-12-26 and left off this list till now)
  ...PLACES_ROAMERS, // the hunting forest and the downs (places-life.ts)
]);
export const NORTH_GROUPS = new Map<string, Group>([
  ["red-hind", { min: 6, max: 6, lone: 0 }],        // one herd
  ["feral-goat", { min: 6, max: 6, lone: 0 }],      // two herds
  ["roe-deer", { min: 2, max: 3, lone: 0 }],        // pairs
  ["wild-boar", { min: 2, max: 3, lone: 0 }],       // two pairs
  ["oystercatcher", { min: 3, max: 4, lone: 0.1 }], // one flock on the strand
  ["grey-wolf", { min: 4, max: 4, lone: 0 }],       // one pack
  ["masterless-dog", { min: 4, max: 4, lone: 0 }],  // one pack
  ["marsh-hound", { min: 2, max: 2, lone: 0 }],     // a pair
  ["scarp-raven", { min: 2, max: 2, lone: 0 }],     // two pairs
  ["ptarmigan", { min: 3, max: 6, lone: 0.15 }],    // coveys on the climbs, as on the mountain
  ...PLACES_GROUPS,
]);

// The ground each takes a home on HERE. A line that lives in other countries keeps its
// own list there (mountain-ground.ts SETTLES_ON): the wood has heath too, and its wolves
// do not den on it.
export const NORTH_SETTLES = new Map<string, string[]>([
  ["mountain-hare", ["green", "heath", "field", "fell", "birch", "furze"]],
  ["roe-deer", ["wood", "thicket", "field", "heath", "green", "fell", "birch"]],
  ["rat", ["field", "heath", "wet", "shore", "lane"]],
  ["red-hind", ["green", "birch"]],
  ["feral-goat", ["green", "crag", "lane", "fell"]],
  ["wild-boar", ["wet", "wood", "thicket"]],
  ["water-vole", ["wet", "reed"]],
  ["oystercatcher", ["shore"]],
  ["grey-wolf", ["heath", "thicket", "wood", "earth", "fell"]],
  ["hill-fox", ["heath", "green", "field", "thicket", "earth"]],
  ["tawny-owl", ["wood"]],
  ["gaze-hound", ["green", "lair", "park"]],
  ["masterless-dog", ["green", "lane", "thicket"]],
  ["scarp-raven", ["crag", "perch"]],
  ["carrion-vulture", ["crag", "downs", "heath", "fell", "walls", "furze", "stonesedge"]], // open ground it can get up off; the crags alone leave half the country out of its reach
  ["marsh-hound", ["wet", "reed", "earth", "dune"]],
  ["otter", ["water"]],
  ["fen-viper", ["wet", "reed", "dune"]],
  ["lynx", ["birch", "fell"]],
  ["ptarmigan", ["heath", "green"]],
  ["stone-adder", ["crag", "heath"]],
  ["wood-stag", ["birch"]],
  ...PLACES_SETTLES,
]);
const NORTH_ROOMS = new Set(Object.values(NORTH_GROUND).flat());
/** The kinds of ground a line settles on in this room's country, if the north says. */
export function northKinds(line: string, room: string): string[] | undefined {
  return NORTH_ROOMS.has(room) ? NORTH_SETTLES.get(line) : undefined;
}

// Where a newcomer walks in from (zone-data MOUTHS): places a thing comes out of unseen,
// near enough that nothing is born in another country and marched home.
export const NORTH_MOUTHS = [
  "the-heath-hollow", "the-fallen-coping", "the-broom-slope", "the-thorn-elbow",
  "the-sheltered-hollow", "the-deer-wallow", "the-boar-wallow", "the-reed-bank",
  "the-fox-rocks", "the-leaf-drift", "the-bracken-field", "the-beasts-bed", "the-black-channel", "the-boulder-garden", // the far north
  ...PLACES_MOUTHS,
];

// UNTHANK IS THE PEOPLE'S (new-countries-plan.md, "Animals"). Its streets, yards,
// houses and graves: no wild thing walks in off the fields unless it is starving, or its
// home lies on the far side and the road through is the way (unthank.wildWays).
export const UNTHANK_ROOMS = new Set<string>([
  ...NORTH_GROUND.street, ...NORTH_GROUND.built, "unthank-churchyard", "the-named-graves",
]);

// ---- the gaze-hound --------------------------------------------------------------
// Tall, silent, hunts by sight on open ground, and alone. How it goes for a person is
// gaze.ts; the pale courser is its rare blood.
export const GAZE_HOUNDS = ["gaze-hound", "the-pale-courser"];
const both = <T>(v: T): Record<string, T> => Object.fromEntries(GAZE_HOUNDS.map((id) => [id, v]));

export const GAZE_MOVE = both("A long, light gallop crosses {dir}, and there is no other sound with it.");
export const GAZE_STILL = both("something breathing, slow and even, and standing");
export const GAZE_REST = both("lying stretched on its side with its long legs out, its head up every little while to look");
export const GAZE_PRINTS = both("long narrow dog prints with the two middle toes well forward, single, and very far apart");
export const GAZE_HURT = both({
  out: "breaks off {dir} at a long, uneven run.",
  in_: "comes in at a full stretch run, silent.",
});
export const GAZE_WITNESSED: Record<string, string[]> = {
  "gaze-hound": [
    "The gaze-hound stands with its head high and looks at one place a long way off for as long as you care to watch it.",
    "The gaze-hound walks a few steps on those long legs, stops, and turns its whole head to look the other way.",
  ],
  "the-pale-courser": [
    "The pale courser stands with its head high and looks at one place a long way off for as long as you care to watch it.",
    "The pale courser shakes itself from the neck back, and goes still again, looking.",
  ],
};
export const GAZE_MORPHS: Record<string, string[]> = {
  "gaze-hound": [
    "This one is brindled grey, rough in the coat, with a worn place all round the neck where a collar was.",
    "This one is fawn with a black muzzle, and every rib shows when it turns.",
    "This one is slate blue, white on the chest and on the toes, and has a split ear long healed.",
  ],
};
export const GAZE_EATS = new Set(["mountain-hare", "roe-deer", "red-hind"]); // 34hp 5-9 over a hind (30, 2-4)

// ---- the men on the bridge -----------------------------------------------------------
// The Bridge-Holder and his five hookmen (new-countries-plan.md, "How they fight"). Two
// stand with him at the west end; two walk the road west of it and one the road east.
// What they do is tollmen.ts.
export const BRIDGE_HOLDER = "the-bridge-holder";
export const HOOKMEN = ["hookman", "the-old-hookman"];
export const TOWN_MAN = "unthank-man"; // one of the two Unthank sends down when it holds the bridge (bridge-hold.ts)
export const TOLL_POST = "the-west-abutment";
export const BRIDGE_ROOMS = new Set([TOLL_POST, "the-fallen-bridge", "the-east-abutment"]);
// The low levels: what the river goes over when it is up (bridge.ts). The Wath is the ford.
export const WATH = "the-wath";
export const LOW_LEVELS = new Set([
  "the-levels-bank", "the-wet-steps", "the-sedge-turn", "the-middle-levels", "the-boar-wallow", "the-vole-banks",
  "the-willow-stubs", "the-soft-ground", "the-levels-pool", "the-otter-slide", "the-river-edge", WATH,
  "the-wath-landing", "the-flood-fence", "the-silted-ditch", "the-levels-corner", "the-white-tufts",
  "the-duckboards", "the-hound-ground", "the-salt-line",
  // never the Reed Bank: the reed picture does not take a flood (2026-12-24)
]);
const hooks = <T>(v: T): Record<string, T> => Object.fromEntries(HOOKMEN.map((id) => [id, v]));

const WEST_ROAD = ["the-hookmens-thorn", "the-valley-foot", "the-falling-road", "the-levels-edge", "the-raised-road", "the-levels-turn", "the-bank-road", "the-reed-ditch"];
const EAST_ROAD = ["the-far-bank", "the-shore-fork", "the-sanded-road"];
/** Out along the line and back, starting where this one lives. */
function outAndBack(line: string[], from: string): string[] {
  const round = [...line, ...line.slice(1, -1).reverse()];
  const at = round.indexOf(from);
  return [...round.slice(at), ...round.slice(0, at)];
}
export const TOLL_ROUNDS: Record<string, string[]> = Object.fromEntries(HOOKMEN.flatMap((id) => [
  [id + "@the-hookmens-thorn", outAndBack(WEST_ROAD, "the-hookmens-thorn")],
  [id + "@the-bank-road", outAndBack(WEST_ROAD, "the-bank-road")],
  [id + "@the-far-bank", outAndBack(EAST_ROAD, "the-far-bank")],
  [id + "@" + TOLL_POST, [TOLL_POST]],
]));

export const TOLL_MOVE: Record<string, string> = {
  ...hooks("Boots go along the road {dir}, and a pole's iron foot comes down on the stones with every other step."),
  [TOWN_MAN]: "Somebody in heavy shoes walks up and down {dir}, to keep warm.",
  [BRIDGE_HOLDER]: "A heavy man shifts his feet {dir}, and planks give under him.",
};
export const TOLL_STILL: Record<string, string> = {
  ...hooks("somebody leaning on something, and the small knock of iron on wood"),
  [TOWN_MAN]: "a man blowing on his hands, and a staff being shifted from one side to the other",
  [BRIDGE_HOLDER]: "a big man's breathing, and coins or something like coins being turned over in a hand",
};
export const TOLL_PRINTS: Record<string, string> = {
  ...hooks("a man's nailed boots, and beside them, every other step, a round hole punched by the foot of a pole"),
  [TOWN_MAN]: "a man's flat shoes, patched at the heel, going up and down over the same few yards",
  [BRIDGE_HOLDER]: "very big boots, worn down on the outside edge, going back and forth over the same few yards",
};
export const TOLL_HURT = {
  ...hooks({
    out: "gives ground {dir}, walking backwards, the pole held level between you.",
    in_: "comes in backwards with the pole held level, looking round for the others.",
  }),
  [TOWN_MAN]: { out: "backs off {dir}, with his staff held up in front of him in both hands.", in_: "comes in backwards behind his staff, out of breath." },
};
export const TOLL_HIT: Record<string, string[]> = {
  [TOWN_MAN]: ["shuts his eyes and swings the staff, and it finds you", "jabs the end of the staff into you", "brings the staff down on you like a man driving in a post"],
  ...hooks([
    "puts the butt of the pole into you",
    "swings the pole low and the iron finds you",
    "jabs the hook at you and it bites",
    "leans on the pole and drives you back with it",
  ]),
  [BRIDGE_HOLDER]: [
    "brings the long hook down on you from the height of his shoulder",
    "drives the end of the pole into you as if he were setting a post",
    "takes one step, and all of him arrives behind the blow",
    "hauls the hook back through you, the way he would bring in a rope",
    "hits you once, without any anger in it at all",
  ],
};
export const TOLL_VITALS: Record<string, string[]> = {
  [TOWN_MAN]: ["swings for your shoulder and gets the side of your head, and looks as sick about it as you feel"],
  ...hooks(["gets the hook behind your knee and the pole across your throat, and leans", "finds the gap under your arm with the point of the hook"]),
  [BRIDGE_HOLDER]: ["puts the hook in under your ribs and lifts", "brings the pole down on the side of your head, and that is the toll paid"],
};
export const TOLL_WITNESSED: Record<string, string[]> = {
  [TOWN_MAN]: [
    "The man from Unthank counts something off on his fingers, and gets a different answer, and counts it again.",
    "The man from Unthank tries the staff in one hand, and then in the other, and leans it on his shoulder like a hoe.",
  ],
  "hookman": [
    "The hookman stands on one leg with the pole for the other, and looks up the road and then down it.",
    "The hookman picks something out of the joint of his hook with a thumbnail, looks at it, and flicks it into the ditch.",
  ],
  "the-old-hookman": [
    "The old hookman runs his hand down the pole to the place where it has worn to the shape of his hand, and leaves it there.",
    "The old hookman spits, and watches you, and works his fingers one after another as if they hurt.",
  ],
  [BRIDGE_HOLDER]: [
    "The Bridge-Holder looks at the river for a while, and at the far bank, and at the road.",
    "The Bridge-Holder lifts the lid of the box beside him an inch, looks in, and lets it down.",
  ],
};
export const TOLL_MORPHS: Record<string, string[]> = {
  [TOWN_MAN]: [
    "This one has flour in the creases of his coat.",
    "This one is wearing two hats.",
    "This one has brought a stool, and is pretending he has not.",
  ],
  "hookman": [
    "This one is thin and red-haired, in a sailcloth coat tied shut with cord.",
    "This one has no front teeth and a sheepskin over his shoulders with the wool inside.",
    "This one is hardly more than a boy, and holds the pole too near the middle.",
    "This one has a strip of blue cloth tied round the head of his pole.",
  ],
};
