// WHAT LIVES IN THE HUNTING FOREST AND ON THE DOWNS (2026-12-22; new-countries-plan.md,
// "What lives and happens in the six places"). Names, rooms and lines only, spread into
// zone-data.ts beside the north road's (north-life.ts). What they do is forest.ts, stag.ts,
// huntsman.ts and downs.ts, all called through wild-places.ts.
//
// The beaters, the netmen and the Huntsman went out on a working day, and Goodleave tied
// its gates behind them. The mound-keepers are older than either town. All of those are
// dead, and do not feed, and no more does the Chalk Man, who was cut in a hill. Everything
// else here is alive: the thornback and the long hare too, whatever they look like.
import { FAR_GROUND } from "./north-far";
import { PLACES_GROUND } from "./north-places";
import {
  CANDLE_EATER, DUCK, HEAPER, QUARRYMEN, STRAW_MAN, UNDER_ROWER, WORKS_ALL, WORKS_ALSO_EATS, WORKS_HIT, WORKS_HURT, WORKS_LOOKS, WORKS_MORPHS, WORKS_MOVE,
  WORKS_PRINTS, WORKS_REST, WORKS_STILL, WORKS_VITALS, WORKS_WITNESSED,
} from "./works-life"; // the farms, the lake and the quarry

/** What one of them is about just now, saved with it. Each kind uses only its own few. */
export interface Wild {
  stepAt?: number;    // when it next moves
  until?: number;     // when what it is doing ends
  idx?: number;       // the middle beater: how far along the line's walk
  back?: boolean;     // ...and which way he is going
  mid?: boolean;      // the beater the others keep time with
  up?: boolean;       // a mound-keeper on his feet
  fright?: number;    // when it last ran from somebody
  raid?: string;      // a long hare with your meat: who it took it from
  has?: boolean;      // a mound-keeper carrying home what is his; an under-rower with his hand on the keel; a candle-eater with your light in its mouth
  bare?: number;      // a thornback with its thorns burnt off, until they have grown
  band?: number;      // a reiver of the second band, on the night there are two (big-raid.ts)
  extra?: boolean;    // ...and one who is only there for that night
  squat?: boolean;    // a reiver or a straw man living in a farm that is lost (steading.ts): no row of the world's spawns is his
  side?: "nomad";     // a hookman at the bridge who is a nomad's man and not the Bridge-Holder's (bridge-hold.ts)
  to?: string;        // the soft ground a slough is dragging itself to (slough.ts)
  lain?: number;      // ...and since when it has lain where it is
  gone?: boolean;     // a pig carried off; a reiver away for the night; a straw man on his pole by day; the Chalk Man lying on his hill
}

const ground = (kind: string): string[] => PLACES_GROUND[kind] ?? [];
export const FOREST_ROOMS = new Set([...ground("oaks"), ...ground("sett"), ...ground("drive"), ...ground("hive"), ...ground("lodge")]);
export const DOWN_ROOMS = new Set([...ground("downs"), ...ground("warren"), ...ground("mound"), ...ground("lair")]);
export const SETT_ROOMS = new Set(ground("sett"));
export const WARREN_ROOMS = new Set([...ground("warren"), ...FAR_GROUND.burrow!]); // and the new lands' burrows (2026-12-26)
export const LAIR_ROOMS = new Set(ground("lair"));
/** Water a trail ends at. */
export const FOREST_WATER = new Set(["the-harts-water", "the-crossing-stones", "the-cold-dip", "the-sunk-stream", "the-alder-pool", "the-deers-drink"]);

export const DOES = ["fallow-doe", "white-doe"];
export const BADGERS = ["badger", "old-badger"];
export const BEATERS = ["beater", "master-beater"];
export const KEEPERS = ["mound-keeper", "black-mound-keeper"];
export const NETMAN = "netman", HUNTSMAN = "the-huntsman", STAG = "the-tall-stag", GREY_DAM = "the-grey-dam";
export const THORNBACK = "thornback", LONG_HARE = "long-hare", CHALK_MAN = "the-chalk-man";
export const HUNTSMEN = [...BEATERS, NETMAN, HUNTSMAN];
/** The dead of these places. Straw counts, and chalk, and mud: there is nothing in it that bleeds or eats. */
export const PLACES_DEAD = [...HUNTSMEN, ...KEEPERS, CHALK_MAN, ...QUARRYMEN, STRAW_MAN, HEAPER, UNDER_ROWER];
/** The living prey, and what eats it. */
export const PLACES_PREY = [...DOES, "red-squirrel", "down-pony", "rabbit"];
export const PLACES_HUNTERS = [LONG_HARE, ...BADGERS, "buzzard"];
export const PLACES_ANIMALS = [...PLACES_PREY, ...PLACES_HUNTERS, THORNBACK];
export const PLACES_ALL = [...new Set([...PLACES_ANIMALS, STAG, GREY_DAM, ...PLACES_DEAD, ...WORKS_ALL])];

export const PLACES_ROAMERS = ["fallow-doe", "red-squirrel", THORNBACK, LONG_HARE, "down-pony", "rabbit", "buzzard", DUCK, CANDLE_EATER];
// `near`: how close to a gate it may live. Without one it is no closer than its nearest spawn
// row, which left the rabbits, the ducks and what lives in the mine three to eight rooms between them.
export const PLACES_GROUPS: [string, { min: number; max: number; lone: number; near?: number }][] = [
  ["fallow-doe", { min: 4, max: 6, lone: 0.1 }], // two herds, and now and then one by herself
  ["down-pony", { min: 8, max: 10, lone: 0.1 }], // one
  [DUCK, { min: 5, max: 8, lone: 0.1, near: 1 }], // a raft
  ["rabbit", { min: 2, max: 2, lone: 1, near: 1 }], [CANDLE_EATER, { min: 2, max: 2, lone: 1, near: 1 }], // each to itself
];
export const PLACES_SETTLES: [string, string[]][] = [
  ["fallow-doe", ["oaks", "park"]], ["red-squirrel", ["oaks"]], [THORNBACK, ["oaks", "furze"]], [LONG_HARE, ["oaks", "fell"]],
  ["down-pony", ["downs"]], ["rabbit", ["warren", "burrow"]], ["buzzard", ["downs", "park", "beckside"]],
  [DUCK, ["ducks"]], [CANDLE_EATER, ["niches"]],
];
/** The way the Chalk Man goes from his hill to the downs, along the army's track. */
export const CHALK_WAY = ["the-cut-figure", "the-figures-foot", "the-wind-corner", "the-loose-flints", "the-north-path", "the-downs-fork",
  "the-wheelless-cart", "the-armys-turn", "the-armys-corner", "the-tent-rings", "the-flint-track", "the-mule-graves", "the-supply-halt",
  "the-trampled-down", "the-cook-pits", "the-armys-wait", "the-ladder-wall", "the-dropped-shot", "the-deep-ruts"];
export const PLACES_MOUTHS = ["the-dark-hollies", "the-cut-bough", "the-blind-combe", "the-raw-earth"];

// ---- the beaters' two lines ----------------------------------------------------------------
// Each three men live at the head of their own walk. They go down it to the nets, and come
// back up it with nothing in front of them, and begin again.
export const BEATS: Record<string, string[]> = {
  "the-worn-threshold": ["the-worn-threshold", "the-beaters-line", "the-knocked-trees", "the-beaten-path", "the-funnel"],
  "the-dark-hollies": ["the-dark-hollies", "the-thick-holly", "the-badger-bank", "the-sett", "the-knotted-thorns", "the-drive-head", "the-drive", "the-stop-stand"],
};
/** Where a netman sits, and the last room of the drive his net is at the end of. */
export const NETS: Record<string, string> = { "the-funnel": "the-netted-gap", "the-stop-stand": "the-hanging-nets" };

// ---- what lies with each mound-keeper -------------------------------------------------------
export const GRAVE_GOODS: Record<string, string> = {
  "the-lone-mound": "mound-arm-ring", "the-long-mound": "mound-amber", "the-ringed-mound": "mound-cup",
  "the-sunk-mound": "mound-comb", "the-twice-dug-mound": "mound-horse",
};

// ---- food ------------------------------------------------------------------------------------
const eats = (ids: string[], prey: string[]): [string, Set<string>][] => ids.map((id) => [id, new Set(prey)]);
export const WILD_EATS: [string, Set<string>][] = [
  ...eats([LONG_HARE], ["red-squirrel", "rabbit", "rat"]),
  ...eats(BADGERS, ["rat", "brood-rat", "rabbit", "hedgehog"]),
  ...eats(["buzzard"], ["rabbit", "rat", "brood-rat", "water-vole"]),
];
/** What these countries add to the plates of animals that were in the north already. */
export const WILD_ALSO_EATS: Record<string, string[]> = {
  "gaze-hound": ["rabbit", "fallow-doe"], "the-pale-courser": ["rabbit", "fallow-doe"],
  "hill-fox": ["rabbit", "red-squirrel"], "the-raiding-fox": ["rabbit", "red-squirrel"], "tawny-owl": ["red-squirrel", "rabbit"],
  "grey-wolf": ["fallow-doe", "rabbit"], "dire-wolf": ["fallow-doe", "rabbit"], "masterless-dog": ["rabbit"], "lead-dog": ["rabbit"],
};
for (const id in WORKS_ALSO_EATS) WILD_ALSO_EATS[id] = [...(WILD_ALSO_EATS[id] ?? []), ...WORKS_ALSO_EATS[id]!];
export const WILD_CATCHES: Record<string, number> = { [LONG_HARE]: 0.35, "badger": 0.2, "old-badger": 0.2, "buzzard": 0.25 };
export const WILD_CHASE: Record<string, [number, number]> = { [LONG_HARE]: [2, 3] };

// ---- the lines --------------------------------------------------------------------------------
const all = <T>(ids: string[], v: T): Record<string, T> => Object.fromEntries(ids.map((id) => [id, v]));

export const WILD_MOVE: Record<string, string> = {
  ...WORKS_MOVE,
  ...all(DOES, "Light hooves go {dir} through the leaves, a good many of them, and all stop at once."),
  "red-squirrel": "Claws go round a trunk {dir}, and up it.",
  [THORNBACK]: "Twigs snap {dir}, a great many, all moving along together, as if a hedge had got up.",
  [LONG_HARE]: "Two feet come down together {dir}, and a long way on, two feet come down together.",
  ...all(BADGERS, "Something low and heavy shoulders through the undergrowth {dir}, snuffling as it goes."),
  ...all(BEATERS, "Wood knocks on wood {dir}, three times, and feet come on through the leaves."),
  [NETMAN]: "Rope drags over leaves {dir}, a lot of it, slowly.",
  [HUNTSMAN]: "Somebody walks {dir}, in good boots, stopping every few yards.",
  [STAG]: "Something very big goes away {dir}, and does not hurry until it is out of sight.",
  "down-pony": "Small unshod hooves drum over the turf {dir}.",
  "rabbit": "A quick soft patter {dir}, and then nothing.",
  [CHALK_MAN]: "Feet go {dir}, bare, a long pace apart, and they crunch.",
  "buzzard": "Broad wings creak over {dir}, twice, and slide.",
  ...all(KEEPERS, "Feet come down {dir}, one after the other, as though each had to be lifted by hand."),
  [GREY_DAM]: "Claws tick on chalk {dir}, slowly, and stop.",
};
export const WILD_STILL: Record<string, string> = {
  ...WORKS_STILL,
  ...all(DOES, "leaves being pulled off a twig, and jaws going round"),
  "red-squirrel": "a small steady rasp, teeth on a shell",
  [THORNBACK]: "thorns ticking against one another as something breathes",
  [LONG_HARE]: "a nose going, a good way over your head",
  ...all(BADGERS, "a deep breath let out through a wide nose, close to the ground"),
  ...all(BEATERS, "a stick being turned over in dry hands"),
  [NETMAN]: "cord sliding through fingers, knot after knot after knot",
  [HUNTSMAN]: "a man breathing in through his nose, slowly, to see what is there",
  [STAG]: "one very large breath, held",
  "down-pony": "grass tearing, on every side, and tails going",
  "rabbit": "a small jaw working",
  [CHALK_MAN]: "a little chalk running down, and stopping",
  "buzzard": "claws shifting their hold on a post",
  ...all(KEEPERS, "earth, a little of it, falling off something"),
  [GREY_DAM]: "a big slow breath, and under it a sound that is not yet a growl",
};
export const WILD_REST: Record<string, string> = {
  ...WORKS_REST,
  ...all(DOES, "lying with her legs folded under her, chewing, her ears going round by themselves"),
  "red-squirrel": "curled up small with its tail over its face",
  [THORNBACK]: "asleep on its belly, a thorn bush with a snout",
  [LONG_HARE]: "folded down in the bracken with its knees up past its ears, and one eye open",
  ...all(BADGERS, "asleep on its back in the mouth of the sett, showing its claws to nobody"),
  "down-pony": "asleep on its feet, with its lip hanging",
  "rabbit": "loafed down in the grass with its ears flat and its eyes half shut",
  "buzzard": "hunched on a post like a bag somebody has left there",
};
export const WILD_PRINTS: Record<string, string> = {
  ...WORKS_PRINTS,
  ...all(DOES, "small neat cloven prints, a crowd of them, all going one way"),
  "red-squirrel": "four little prints together and a yard of nothing, and then four more",
  [THORNBACK]: "cloven prints sunk to the ankle, with twigs and torn leaf all along them",
  [LONG_HARE]: "a hare's hind feet, each as long as your arm, and no forefeet anywhere",
  ...all(BADGERS, "broad prints, wider than they are long, with claw marks well out in front of the toes"),
  ...all(BEATERS, "a man's flat shoes, and a dent at the root of every tree"),
  [NETMAN]: "a man's shoes going backwards, and a wide smooth place where rope was dragged after him",
  [HUNTSMAN]: "good boots, set down heel first, beside whatever other tracks there are",
  [STAG]: "one cloven print as long as your hand, sunk deep, and the next a long way on",
  "down-pony": "round unshod hoofprints no bigger than a cup, dozens, one on top of another",
  "rabbit": "two long prints and two short ones, over and over",
  [CHALK_MAN]: "a man's bare feet, and in every print the grass is gone and the chalk is white",
  ...all(KEEPERS, "bare feet, very long, dragged, with clay in them that is not the clay of this ground"),
  [GREY_DAM]: "long narrow dog prints, half as big again as they should be, dragging a little on one side",
};
export const WILD_HURT: Record<string, { out: string; in_: string }> = {
  ...WORKS_HURT,
  ...all(DOES, { out: "goes {dir} in high stiff bounds, with her tail up.", in_: "comes in at a bound, sees you, and stands with a foot up." }),
  "red-squirrel": { out: "is up the nearest trunk and away {dir}, swearing.", in_: "comes in along a bough and stops dead." },
  [THORNBACK]: { out: "goes {dir} through whatever is there, and leaves a hole in it.", in_: "comes in through the undergrowth, wearing some of it." },
  [LONG_HARE]: { out: "goes {dir} on its hind legs, in three strides.", in_: "comes in upright, in one long stride, and stands." },
  ...all(BADGERS, { out: "backs off {dir}, still facing you.", in_: "comes in at a heavy trot, bristling." }),
  "down-pony": { out: "goes {dir} at a flat gallop with its mane over its eyes.", in_: "comes in at a gallop, blowing." },
  "rabbit": { out: "is a white tail going {dir}, and then it is nothing.", in_: "comes in flat out and stops flat." },
  "buzzard": { out: "gets up off the ground and flaps away {dir}, mewing.", in_: "comes in low, with one wing not quite right." },
  [STAG]: { out: "turns his whole height round and is gone {dir}.", in_: "comes in at a run, and the ground knows it." },
};
export const WILD_HIT: Record<string, string[]> = {
  ...WORKS_HIT,
  [THORNBACK]: ["drives its snout in under you and heaves", "turns side on and drags the whole thorn bush across you", "gets a tusk into your thigh, going by"],
  [LONG_HARE]: ["boxes you across the ear with a fist like a bag of stones", "kicks out with both hind feet and you go backwards", "bites, sideways, with teeth as long as your finger"],
  [CHALK_MAN]: ["drives a fist into you with the flints standing out of its knuckles", "walks into you as if you were not there", "swings one long arm round, and it is like being hit with a gravestone"],
  "down-pony": ["swings round and kicks you", "gets hold of your arm with long yellow teeth", "barges you with its shoulder"],
  ...all(BEATERS, ["raps you across the arm with his stick, the way he would a tree", "jabs the end of the stick into you", "knocks on you, three times"]),
  [NETMAN]: ["swings the lead weights of the net into you", "hauls on a line and brings you down on one knee", "whips the edge of the net across your face"],
  [HUNTSMAN]: ["cuts at your legs, to stop you", "comes in behind the horn hand and puts the short sword into you", "takes you across the back as neatly as opening a door", "steps where you were about to step, and hits you there"],
  [STAG]: ["gets an antler under you and throws you off it", "strikes at you with both front feet", "drives you back with the whole breadth of his head"],
  ...all(KEEPERS, ["brings both arms down on you together", "puts a hand flat on your chest and shoves, and it is like being shoved by a hill", "strikes you with a sword that is mostly rust", "takes hold of the hand you have it in, and squeezes"]),
};
export const WILD_VITALS: Record<string, string[]> = {
  ...WORKS_VITALS,
  ...all(BEATERS, ["brings the stick down on the back of your neck, and listens"]),
  [NETMAN]: ["gets the net over your head and draws the line in"],
  [HUNTSMAN]: ["puts the short sword in behind your shoulder, where he would on a deer", "kneels on you, and does it quickly, and wipes the blade"],
  [STAG]: ["puts his head down and does not stop when he gets to you"],
  ...all(KEEPERS, ["closes both hands round your neck and stands there"]),
  "down-pony": ["catches you in the head with both back feet"],
  [THORNBACK]: ["puts you on your back and walks over you, thorns and all"],
  [LONG_HARE]: ["takes your head between its two hands, and kicks"],
  [CHALK_MAN]: ["lays his hand over your face and presses you down into the turf, until there is only the shape of you"],
};
export const WILD_WITNESSED: Record<string, string[]> = {
  ...WORKS_WITNESSED,
  "fallow-doe": ["The doe picks one leaf out of a bush, eats it, and looks up to see who minded.", "The doe stamps, once, with a front foot. Nothing comes of it, and she goes back to eating."],
  "white-doe": ["The white doe stands where a little light gets in, and lights up.", "The white doe walks a few steps, and the rest of them go with her."],
  "red-squirrel": ["The squirrel digs a hole, puts something in it, pats it flat, and digs it up again to make sure.", "The squirrel comes halfway down a trunk to have a proper look at you, and tells you what it thinks."],
  [THORNBACK]: ["The thornback rubs along an oak, and leaves the bark hanging.", "A wren goes in among the thorns on the thornback's back, and there is a nest in there."],
  [LONG_HARE]: ["The long hare stands with its hands hanging in front of it, and looks at your pack.", "The long hare turns one ear to you, and keeps the other one for the wood."],
  "badger": ["The badger scratches itself, all of itself, taking its time.", "The badger drags a bundle of dry fern backwards toward its hole, tucked under its chin."],
  "old-badger": ["The old badger sits down in the path, as if waiting for the path to go round.", "The old badger rubs its back up and down on an oak that has a smooth place at that height."],
  "beater": ["The beater knocks on a tree, and puts his ear to it.", "The beater feels for the next man in the line without looking, and finds him."],
  "master-beater": ["The master beater holds up a hand, and it goes quiet for as long as he holds it up.", "The master beater counts his men under his breath, and is not satisfied."],
  [NETMAN]: ["The netman finds a mended place in the net, picks it undone, and mends it.", "The netman pulls a line, and somewhere off to the side a small bell does not ring."],
  [HUNTSMAN]: ["The Huntsman crouches, puts two fingers into a print, and looks up along the way it goes.", "The Huntsman wets the mouth of the horn with his tongue, and does not blow it."],
  [STAG]: ["The tall stag lifts his head, and it goes on lifting."],
  "down-pony": ["Two ponies stand head to tail and keep the flies off each other.", "The pony scratches its neck on another pony, which lets it."],
  "rabbit": ["The rabbit washes one ear, and then the other, pulling it down with both hands.", "The rabbit sits straight up, counts you, and stays up."],
  [CHALK_MAN]: ["The Chalk Man turns his face toward you: two holes and a slot, and each of them as deep as a spade goes.", "The Chalk Man lifts one foot, and under it the grass has gone."],
  "buzzard": ["The buzzard looks at one patch of grass, very hard, and then at the next one.", "The buzzard mews like a kitten. It does not suit it."],
  "mound-keeper": ["The mound-keeper turns his head from one side to the other, and earth comes out of his ear."],
  "black-mound-keeper": ["The black mound-keeper feels for the knot under his ear, and leaves it as it is."],
  [GREY_DAM]: ["The grey dam lifts her head an inch and watches you with the good eye.", "The grey dam noses something that was a pup once, and puts her chin down on it."],
};
export const WILD_MORPHS: Record<string, string[]> = {
  ...WORKS_MORPHS,
  "fallow-doe": ["This one has hardly a spot on her, and is dark as a wet stone.", "This one is pale, nearly the colour of straw, with the spots showing white through it.", "This one is heavy in the belly, and walks as if she were carrying a tray."],
  "red-squirrel": ["This one has no hair on its tail to speak of.", "This one is so dark it is almost black, with red ears."],
  [THORNBACK]: ["This one is in flower.", "This one has red berries all along it, and a broken arrow."],
  [LONG_HARE]: ["This one has a torn ear, with a bit of wire in it.", "This one is nearly white down the front."],
  "badger": ["This one has a pink scar across the nose.", "This one is more ginger than grey."],
  "beater": ["This one's hat has fallen to pieces and he has kept the leaves.", "This one has a dead jay hung on his belt, all bones and blue feathers.", "This one is left-handed, and stands at the end of the line."],
  "down-pony": ["This one is nearly white, with a dark stripe down its back.", "This one is the brown of a ploughed field and has burrs in its forelock.", "This one is a foal, all knees, and stays on the far side of its mother.", "This one has a torn ear and stands on the outside of the rest."],
  "rabbit": ["This one is black.", "This one has a notch out of one ear."],
  "mound-keeper": ["This one has rings on three of his fingers, sunk right in.", "This one was buried with one shoe.", "The skull of this one was broken and put back together, before."],
};

// ---- a close look --------------------------------------------------------------------------------
export const WILD_LOOKS: Record<string, string> = {
  ...WORKS_LOOKS,
  "fallow-doe": "The spots are in rows. The tail has a black line down it, and she signals with it all day, and the others read it. When one of these goes, watch which way, because they will all go that way, whether it is a good way or not.",
  "white-doe": "There is not another white thing in this forest except the undersides of leaves. She has lived to grow up all the same, with hawks and men and hounds all able to see her, and it has made her very careful and rather grand.",
  "red-squirrel": "It buries far more than it will ever find, a nut to a hole, and pats each one down with both hands. Half the oaks in here were planted that way. It has no idea that you have noticed where.",
  [THORNBACK]: "It lay down under a hawthorn once and got up with it. That was a long time ago, and the bush has done well: the roots go in between the ribs, and the thorns are as long as your finger and point every way there is. Whoever hits it with a hand or a short blade has put that hand in a thorn hedge. It would be better done from the far end of something. It would burn, too.",
  [LONG_HARE]: "Everything about it is a hare, and it is as tall as you are, and it does not get down on all fours. Its hands hang. It is very thin. It has no quarrel with you. It would like to know whether that is raw meat you are carrying, and whether you have noticed how open it is just here. It has a good grip, but a hard knock would loosen it.",
  "badger": "Everything on it is made for shifting earth, and the jaw is made for keeping hold. It does not run after people. It does not see why it should. Its house has been here longer than the forest has had a name, and it only asks that nobody stand in the door.",
  "old-badger": "The jaw locks. You can feel, looking at it, how that would be. It has been dug for, and smoked, and had dogs put down to it, and there is a scar for each, and the sett is still here and the dogs are not.",
  "beater": "His job is to walk and make a noise, with a man on each side of him doing the same, so that everything living goes away from him and arrives somewhere else. He is good at it. He listens after each knock, and then he moves on, because nothing has answered to say that it is time to go home.",
  "master-beater": "The lines are his, and he set out the drive, and he cut the first notch on the first tree. They follow the middle man. Take the middle man out of a line and it is only some men in a wood with sticks, and nothing to do but look at you.",
  [NETMAN]: "The mesh is as wide as a hand and the cord is waxed. It is meant for deer. It will hold a person just as well, but deer do not carry knives, and nobody ever thought about that.",
  [HUNTSMAN]: "He goes by the ground. He can tell a doe's foot from a buck's, an hour ago from two, and somebody walking from somebody running. What he cannot do is read water. The horn is for the men behind him, to say that he has it, this way, come on. He has not had to be fast for a long time. He only has to not stop.",
  [STAG]: "Close to, he is old, and there is grey round his eyes. He has been hunted through this forest by people who did nothing else, and he is here and there are not many of them. He would always sooner be somewhere else than fight you. If there is nowhere else, look at the height of that head, and think about which of you ought to have left.",
  "down-pony": "They have been on this grass since before the mounds. They are not wild so much as never asked. All of them watch all the time, turn about, and when one of them decides to run it is not a discussion. Do not be in the way of it.",
  "rabbit": "It has the hole behind it, always, and it knows how many jumps. If it does not like the look of something it will hit the ground with a back foot, and every rabbit that hears it will be under the grass before you have worked out what the noise was.",
  [CHALK_MAN]: "You have seen him before, from further off, lying down. He is not so big now that he is up, but he is half as tall again as you, and stooped at that. He is chalk all through, in lumps, packed hard, with the marks of the rammer on him and black flints bedded in his back. The turf on his shoulders is still growing. Under his feet the grass has gone. An edge only scrapes him. He is chalk, and nobody who has lived on a chalk hill needs telling what rain does to it.",
  "buzzard": "It hangs in the air over anything small, or anything hurt, and waits to see how it comes out. People who have lived here a while look for a buzzard before they look for a trail.",
  "mound-keeper": "Somebody straightened his legs, and combed him, and put one good thing in with him, and he was told to look after it. He is not angry. He has no interest in you at all. If that thing is where it was put, he will lie there till the hill wears down.",
  "black-mound-keeper": "The others were laid down when they died. The cord says otherwise about this one. He was put here to keep the mound, and somebody made sure of him first. He does not wait for dark.",
  [GREY_DAM]: "All the hounds on these downs are hers, or hers at one remove. The collar mark is on her too, but it is an old one, and there is no mark on any of them that were born here. She does not run any more, and does not circle. She does not need to. You have come to her.",
};
/** The room line of a keeper lying where he was put. */
export const KEEPER_LIES: Record<string, string> = {
  "mound-keeper": "laid out on his back in the dark of the mound, with his hands folded and his eyes shut",
  "black-mound-keeper": "laid out on his back in the dark of the mound, with his hands folded and his eyes open",
};
/** Meat raw enough to smell: what a long hare will come for. */
export const RAW_MEAT = new Set(["rabbit-carcass", "wild-duck", "deer-haunch", "goat-haunch", "boar-side", "hare-carcass", "rat-meat", "hyena-haunch", "grubbet-haunch", "stone-hog-haunch", "pale-flesh", "offal"]);
