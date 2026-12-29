// THREE MORE LIVING PEOPLE (2026-12-26; new-countries-plan.md). Unthank's own, out at its
// edges: two up at the Summer Huts with the goats, and one of the five who pull the plough on
// the Ox Fields. unthank.ts walks them about with the rest (new-folk.ts puts them in the list).
import type { Person } from "./unthank";
import { FAR_LANDS } from "./north-far";

export const GOAT_WIFE = "the-goat-wife", GOATHERD = "the-goatherd", PLOUGHWOMAN = "the-ploughwoman";
export const HUT_ROOMS: ReadonlySet<string> = new Set([...FAR_LANDS.huts!]);
export const OX_WAY: ReadonlySet<string> = new Set([...FAR_LANDS.oxfields!, "the-turbary"]);
export const HILL_FOLK: Person[] = [
  {
    id: GOAT_WIFE, name: "the goat-wife", home: "inside-the-middle-hut", dry: "inside-the-cheese-hut", dusk: "inside-the-middle-hut", night: "inside-the-middle-hut", stays: true,
    day: ["the-milking-stand", "inside-the-cheese-hut"],
    doing: {
      "the-milking-stand": "sitting on a stool with her cheek against a goat, milking it",
      "inside-the-cheese-hut": "turning a cheese between her two hands, and looking at the underneath of it",
      "inside-the-middle-hut": "trying a sliver of cheese off the point of a knife, with her eyes shut",
    },
    pose: { "the-milking-stand": "milk", "inside-the-cheese-hut": "turn-a-cheese", "inside-the-middle-hut": "taste" },
    look: "A short, solid woman with forearms like a smith's and a very clean apron. She smells of smoke and sour milk. There is a small knife hung at her waist, and she looks at your hands before she looks at the rest of you.",
    says: [
      "\"Shut that,\" says the goat-wife. You look round. There is nothing to shut. \"Whatever it was you came through,\" she says.",
      "\"The goats'll have your coat,\" the goat-wife says. \"They won't eat it. They'll just have it.\"",
      "\"Eleven weeks, a cheese,\" says the goat-wife. \"You turn it every day. Miss a day and it knows, and it sulks on that side for ever.\"",
      "\"He has names for the goats,\" the goat-wife says. \"I've names for them as well. They're not the same names.\"",
    ],
  },
  {
    id: GOATHERD, name: "the goatherd", home: "inside-the-far-hut", dry: "inside-the-far-hut", dusk: "inside-the-far-hut", night: "inside-the-far-hut", stays: true,
    day: ["the-lookout-rock", "the-top-hurdle"],
    doing: {
      "the-lookout-rock": "tossing a small stone at nothing you can see, and waiting to hear it land",
      "the-top-hurdle": "blowing a goat's horn, with his head back, and listening to who answers",
      "inside-the-far-hut": "at the loom, with his back very straight, putting in a goat",
    },
    pose: { "the-lookout-rock": "throw-a-pebble", "the-top-hurdle": "blow-the-horn", "inside-the-far-hut": "work-the-loom" },
    look: "A long, quiet man in a coat of goat hair, brown and white, that he plainly made himself, and made well. He has a crook and a horn. He takes some time to start talking, like a person getting out something they do not often use.",
    says: [
      "The goatherd opens his mouth, thinks about it, and shuts it again. \"Yes,\" he says.",
      "\"You don't go by the tarns with your boots done up in a bow,\" says the goatherd. \"I do mine in wire.\"",
      "\"The goats won't go up to the stones,\" the goatherd says. \"I've one that ate a gate. She won't go up to the stones.\"",
      "\"The newest horns on the post are Alderman's,\" the goatherd says. \"He was a good leader. We'd call him in, and he'd think it was his idea.\"",
    ],
  },
  {
    id: PLOUGHWOMAN, name: "the ploughwoman", home: "the-shared-house", dry: "the-shared-house", stays: true,
    day: ["the-seed-plots", "the-muck-heap", "the-long-furrow"],
    doing: {
      "the-seed-plots": "on one knee between the beds, tying a bit of shell on a string",
      "the-muck-heap": "combing down the side of the muck heap with a long fork",
      "the-long-furrow": "standing with a hand on each of her own shoulders, working them round",
      "the-shared-house": "darning the pad of a shoulder strap",
      "the-alehouse": "standing with a mug, easing one shoulder and then the other",
    },
    pose: { "the-seed-plots": "tie-the-shell", "the-muck-heap": "comb-the-heap", "the-long-furrow": "ease-the-shoulders", "the-shared-house": "darn-the-strap", "the-alehouse": "ease-the-shoulders" },
    look: "A big, cheerful woman, red in the neck, with a groove across each shoulder that her shirt has taken the shape of. Her boots are twice the size of her feet with earth. She stands as if she were waiting for four other people to be ready.",
    says: [
      "\"Third from the left,\" the ploughwoman says. \"That's my place. You don't change. You'd go round in a circle.\"",
      "\"There were seven oxen,\" says the ploughwoman. \"There's five of us. We go a bit slower and we eat a bit less, and one of us can sing.\"",
      "\"We keep the oxen's grass up,\" the ploughwoman says. \"Somebody might come up the road one day with an ox.\"",
      "\"That's not muck,\" the ploughwoman says. \"That's next year.\"",
    ],
  },
];
