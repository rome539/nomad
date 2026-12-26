// WHAT IS HEARD, FELT AND LOOKED AT IN THE LANDS ROUND THE EDGES (2026-12-26, north-far.ts).
// Words only. north-places.ts hands out the passing lines and the dark, detail.ts the looks.
import { FAR_LANDS } from "./north-far";

/** The lands with a voice of their own. The rest have the road's, or the lake's, or the forest's. */
const SPEAKS = ["moss", "furze", "walledhill", "fells", "birches", "carr", "tarns", "stones"];
const VOICE = new Map<string, string>(SPEAKS.flatMap((l) => FAR_LANDS[l]!.map((r): [string, string] => [r, "north-" + l])));
export const farVoice = (room: string): string | undefined => VOICE.get(room);

export const FAR_VOICES: Record<string, string[]> = {
  "north-moss": [
    "A bubble comes up, close by, and thinks about it, and goes.",
    "The ground lets out a long breath that smells of eggs.",
    "Something lets go of the bottom, a good way off, and there is a slow plop.",
    "Frogs, all at once. Then none at all.",
    "A plank knocks on its peg, though nobody is on it.",
    "The whole moss shivers, very slightly, from one side to the other.",
  ],
  "north-furze": [
    "A pod cracks open, and black seed patters down through the thorns.",
    "Something small goes by on the far side of the gorse, in no doubt about the way.",
    "There is somebody walking. When you stop, it stops, a step late.",
    "A thorn lets go of a thread, with a tick.",
    "For a moment it smells of warm bread.",
    "Somewhere in the middle of all this a twig is broken, and then a voice says a word, quite low.",
  ],
  "north-walledhill": [
    "A stone settles in a wall, and the next one settles after it.",
    "A cope stone knocks. Somebody has put a hand on it, or a fox has.",
    "Two short whistles, a wall or two away. Then one, from the other side.",
    "Grass is being torn up and chewed, behind the wall, and stops.",
    "A pebble comes over a wall and rolls to a stop.",
    "There is a smell of smoke, and thorn burning, and then there is not.",
  ],
  "north-fells": [
    "A bird calls twice, high up, and the rock gives it back once.",
    "Loose stones run a little way, and stop, and one more runs.",
    "The grass hisses along the ground and lies down again.",
    "Something looks at you from a long way off. It is only a feeling, but it does not go.",
    "Water is dripping, deep in a crack, onto more water.",
    "A drumming goes over the ground, quick and light, and fades.",
  ],
  "north-birches": [
    "The leaves overhead make a small dry noise, like people being quiet.",
    "A strip of bark works loose, and curls, and taps against the trunk.",
    "A twig comes down, one branch at a time.",
    "Something light is walking among the trees, setting each foot down as if it were asking.",
    "A woodpecker tries a trunk, does not think much of it, and tries the next.",
    "There is a smell of mushrooms, and something sharper under it, like cat.",
  ],
  "north-carr": [
    "Mud sucks at something, and gives it up.",
    "A trunk groans against another, and the whole wood leans to listen.",
    "Bristles go along bark, up and down, up and down, and there is a grunt.",
    "Water moves under the roots, where there is no light to see it by.",
    "A dozen small things go into the water, one after another.",
    "Wet leaves let go of a drop each, all along a branch.",
  ],
  "north-tarns": [
    "The water moves at the edge of the pool, once, as though something had turned over.",
    "A line of bubbles comes up along the bank. It keeps pace with you, or you with it.",
    "Shells click together on the stones, and are quiet.",
    "One slow drop falls, and you find that you are waiting for the next.",
    "A frog begins, and thinks better of it.",
    "Something wet is drawn over rock, a long way, and slides in.",
  ],
  "north-stones": [
    "Nothing makes a sound here. It goes on not making one.",
    "One of the stones ticks, like a thing cooling.",
    "There is a hum, very low. You notice it when it leaves off.",
    "The grass does not move, though there is air moving over your hands.",
    "Something heavy shifts its weight, further in.",
    "You count the stones without meaning to, and get a different number.",
  ],
};
export const FAR_DARK: Record<string, string> = {
  "north-moss": "There is one foot's width of wood under you. On each side of it your boot goes down into something cold, and does not find the end of it.",
  "north-furze": "It is thorn whichever way you put a hand, and one of the ways has a gap in it, at the height of a stooping person.",
  "north-walledhill": "There is a wall, rough and dry and higher than you can reach, and when you follow it there is another.",
  "north-fells": "It is rock, and then a hand's breadth of nothing, and then rock. The air goes past you as if there were a great deal of room.",
  "north-birches": "There are thin trunks all round you, with paper coming off them, and none of them is the same one as before.",
  "north-carr": "There are roots at the height of your knees, all wet, and what is between them is not ground.",
  "north-tarns": "The rock is wet, and slopes, and it is not possible to tell from here how far off the water is. It is not far.",
  "north-stones": "Your hand meets stone, taller than you are, and colder than it has any need to be. You take the hand away.",
};
export const FAR_COMMON: Record<string, Record<string, string>> = {
  "north-moss": {
    "plank|planks|plank way|boards": "Split oak, black right through, and pegged. Where one has gone soft another has been laid on top of it. They are as slippery as fish, and the middle is safer than the edge.",
    "bog|moss|mud|peat|ground|mire": "It looks like something you could lie down on. A stick goes in as far as you care to push it, and comes out clean, and cold.",
    "pool|pools|water|skin": "Brown to the depth of a finger and black after that. Nothing is reflected in it properly.",
    "heather|rushes|rush|cotton|bloodwort|sundew": "It is all growing on something, and that is growing on something else, and underneath that is water.",
    "pole|poles|post|posts|rail": "Put there by somebody who had been this way before, for somebody who had not.",
  },
  "north-furze": {
    "gorse|furze|bush|bushes|wall|roof": "Twice your height and all of it thorn. It has been growing longer than anyone has been coming here, and there is no parting it with your hands.",
    "thorn|thorns|needles|needle": "Each as long as a finger joint, and green to the tip. The dead ones on the ground are no softer.",
    "rag|rags|thread|threads|knot": "Red cloth, or it was. They were tied by somebody who wanted people to get out. It is a good question whether they were all tied by the same person.",
    "path|paths|way|ways|opening|openings|floor": "Trodden hard. It is as wide as one person, and no wider, and every turning is exactly like the last.",
    "footprints|prints|tracks|footprint": "A good many, and a good many of those the same feet. Some are going each way.",
  },
  "north-walledhill": {
    "wall|walls|stone|stones|cope": "Laid dry, two skins and a filling, and higher than you can see over. Whoever built them had more stone than they knew what to do with. There is no telling what is on the other side, and that works both ways.",
    "field|fields|grass|turf": "Good short grass, with a fence of stone round it as though somebody might steal it.",
    "gap|gaps|gateway|gate|hole|holes": "It is worn by more than beasts. The stones on each side have been handled.",
    "moss|fern|ferns|lichen": "On the side away from the weather it is as thick as a coat.",
    "ashes|fire|fires|crusts|crust|feathers": "Somebody has been eating here, sitting with their back to the wall, and has not troubled to hide it much.",
  },
  "north-fells": {
    "rock|rocks|stone|stones|boulder|boulders|crag|slab|slabs": "Grey, and rough as a cat's tongue, and cold on the side that has been lying down.",
    "grass|turf|tuft|tufts": "Thin, wiry stuff, cropped to the length of a fingernail wherever teeth can reach.",
    "crack|cracks|cleft": "Deeper than your arm. Ferns grow down in there, and it breathes on your hand.",
    "bones|bone|pellets|pellet|droppings": "Hare, mostly, and vole, and something that had been a lamb of some kind of goat. Nothing here is wasted, and nothing is tidied up.",
    "path|paths|track|tracks|way|cairn|cairns": "More a habit than a path. The stones are a little paler where people have made up their minds.",
  },
  "north-birches": {
    "birch|birches|tree|trees|trunk|trunks|bark": "White, with black marks, and peeling in curls as thin as paper. They stand well apart and all look at one another.",
    "leaves|leaf|ground|floor|litter": "Small yellow leaves, coin on coin on coin, and quite dry underneath.",
    "path|paths|way|track": "The deer made it, and people have borrowed it. It goes round things.",
    "moss|roots|root|stump": "It is green on the one side only, and something has been scratching at the other.",
    "wood|branches|branch|boughs": "There is a good deal of sky in between. It is a wood you could see a long way through, if there were not always one more tree.",
  },
  "north-carr": {
    "alder|alders|tree|trees|trunk|trunks": "They stand in the wet on their own feet. Cut one and it goes from white to orange while you look, as though it minded.",
    "mud|ground|water|puddles": "It is all one thing at different thicknesses.",
    "roots|root": "Red where they are scraped. They hold up the trees and trip up everybody else.",
    "furrows|bristles|prints|print|tracks|hoof": "Pig, and not a small one, and not one alone.",
    "moss|sedge|leaves|leaf|branches": "It hangs, and drips, and is never the same green twice.",
  },
  "north-tarns": {
    "water|pool|pools|tarn|tarns": "Black, and as flat as slate. It is quite clean. You can see your hand in it as far as the wrist, and then you can see that you would like it back.",
    "rock|rocks|stone|stones|ledge|ledges|shingle": "Wet, a good way further up than the water comes. It has a skin on it that is not weed.",
    "bubbles|line|rings|ring": "They come up at a walking pace, one after another, and go along the bank.",
    "path|bank|shore|edge": "Whoever made the path kept well back. In the places where it goes close it is not so worn.",
    "bones|shells|shell|boot|boots|laces": "Left where it was dropped. The shells are an otter's doing. The boots are not.",
  },
  "north-stones": {
    "stone|stones|ring|row|pillar": "Grey, and taller than there was any need for, and set in the ground by people who must have wanted it very much. There are chips off them, high up, and the chips are clean.",
    "grass|turf|ground": "Short, and even, and very green. There are no droppings on it, nor any feathers, nor a single hole.",
    "prints|print|marks|mark|tracks|gouges": "As long as an arm. There are three toes, or it is three marks. They go in among the stones.",
    "bone|bones|splinters": "Broken small, and not by teeth.",
    "bank|ditch": "The ditch is on the inside. It takes a while to see what that means.",
  },
};
