// FIVE MORE PEOPLE AND THREE CATS (2026-12-23; new-countries-plan.md, "New living
// people"). They are people of Unthank like the first six, and unthank.ts walks them
// about: the smith who has an anvil and no smithy, the baker, who is up all night and
// asleep by dusk, the lamplighter, the boat-keeper on the north shore, and whoever it is
// that lives on the island. Each posts work of their own (zone-data.ts, JOB_WANTS).
//
// The cats go by the hour and the weather, as the dogs do. They come to anybody with a
// raw fish on them, and get up on something when the dogs bark.
import type { Person } from "./unthank";
import { HILL_FOLK } from "./hill-folk";

export const SMITH = "the-smith", BAKER = "the-baker", LAMPLIGHTER = "the-lamplighter", BOATWOMAN = "the-boat-keeper", ISLANDER = "the-islander";
/** ...and two who only come when the town has grown enough to want them (town.ts). */
export const TANNER = "the-tanner", CARTER = "the-carter";
export const BAKEHOUSE = "the-bakehouse", LAMP_COURT = "the-lamp-court";
export const NEW_FOLK: Person[] = [
  {
    id: SMITH, name: "the smith", home: "the-smiths-house", dry: "the-smiths-house", dusk: "the-smithless-forge",
    day: ["the-anvil-yard", "the-smiths-house"],
    doing: {
      "the-anvil-yard": "at the anvil in the open air, turning a horseshoe on the horn",
      "the-smiths-house": "taking the tongs down off the wall, one at a time, and oiling them",
      "the-smithless-forge": "standing just inside the doors with his cap in his hand, not touching anything",
      "the-town-green": "with a tray of nails and hinges, and a bent spoon somebody has asked about",
    },
    pose: { "the-anvil-yard": "turn-a-shoe", "the-smiths-house": "oil-the-tongs", "the-smithless-forge": "stand-cap-in-hand", "the-town-green": "hold-the-tray" },
    look: "A big, slow, very clean man with his sleeves cut off, and forearms with the hair burnt away in patches. He came up the road with an anvil on a handcart. He speaks as though something in the next room were asleep.",
    says: [
      "\"There's a smithy on the east street,\" the smith says. \"Good hearth. Good bellows. It's not mine. They've been very decent about it, they keep saying I should. No.\"",
      "\"He'd begun a nail,\" the smith says. \"It wants one heat and four blows. I look at it most evenings.\"",
      "\"Two of us pulled my handcart up from the strip,\" says the smith. \"And I got here.\"",
      "\"I like it in the yard,\" says the smith. \"You can hear what you're doing. When it rains I stop. Iron doesn't mind waiting.\"",
    ],
  },
  {
    id: BAKER, name: "the baker", home: BAKEHOUSE, dry: BAKEHOUSE, dusk: null, night: BAKEHOUSE,
    day: ["the-bakers-step", BAKEHOUSE],
    doing: {
      "the-bakehouse": "leaning into the mouth of the oven with a long wooden peel",
      "the-bakers-step": "sitting on a stool on her own step with her shoes in her hand, floury to the elbow, eating a burnt end",
      "the-town-green": "behind a cloth full of loaves, and it is a good deal less full than it was",
    },
    pose: { "the-bakehouse": "work-the-peel", "the-bakers-step": "sit-shoes-off", "the-town-green": "sell-the-loaves" },
    look: "A round-shouldered young woman, white all down the front and red in the face, with eyes that have been open since before anybody else's. One thumb is broader than the other. She sees you see it, and holds it up, and grins.",
    says: [
      "\"You're up,\" says the baker, whatever the hour is, as if there were two of you in it.",
      "\"Nobody's bread is better than anybody's,\" the baker says. \"That's why it's the same thumb. My gran would come out of the churchyard if I had two.\"",
      "\"It's quiet at that hour,\" says the baker. \"You hear things on the hill. I sing a bit. It's only so as not to.\"",
      "\"Take a heel,\" the baker says, and pushes the board of them along the sill with one floury finger, and looks the other way.",
    ],
  },
  {
    id: LAMPLIGHTER, name: "the lamplighter", home: "the-lamplighters-house", dry: "the-lamplighters-house", dusk: LAMP_COURT,
    day: ["the-lamplighters-house", LAMP_COURT, "the-north-lane"],
    doing: {
      "the-lamplighters-house": "trimming a wick with a pair of very small scissors",
      "the-lamp-court": "reaching up to the lamp on its post, with the little glass door open",
      "the-north-lane": "pushing a hollyhock upright, and looking to see if it will stay",
      "the-town-green": "going from trestle to trestle, asking after everybody's lamps",
    },
    pose: { "the-lamplighters-house": "trim-the-wick", "the-lamp-court": "up-the-ladder", "the-north-lane": "prop-the-flower", "the-town-green": "ask-after-lamps" },
    look: "A tall, thin, tidy old man with oil in the creases of his hands, and a taper stuck through the band of his hat like a feather. His coat has been mended with lamp wick. He is always looking a little above your head.",
    says: [
      "\"Eight panes, in that lamp of mine,\" says the lamplighter. \"I've five of them in glass. I carried it here in a feather bed. The feathers we ate, in a manner of speaking. We sold them.\"",
      "\"I fill those too,\" the lamplighter says, of the lamps with the names of houses that are not in this town. \"It'd be a poor thing to be found with them empty.\"",
      "\"There were two hundred and six, where I had my round,\" says the lamplighter. \"And here's the one. I do it properly. It takes no time at all.\"",
      "\"People think a lamp's for seeing by,\" the lamplighter says. \"It's so that somebody can see there's a town.\"",
    ],
  },
  {
    id: BOATWOMAN, name: "the boat-keeper", home: "the-boat-keepers-house", dry: "the-boat-keepers-house", dusk: "the-north-landing", stays: true,
    day: ["the-north-landing", "the-boat-keepers-house", "the-stony-point"],
    doing: {
      "the-north-landing": "sitting on a stool at the end of the jetty, her thumbs working one past the other as if there were a rope in them",
      "the-boat-keepers-house": "sitting at the bench in the window, scraping an oar and looking up from it",
      "the-stony-point": "standing on the last stone with a hand up to her eyes",
    },
    pose: { "the-north-landing": "splice-a-rope", "the-boat-keepers-house": "scrape-an-oar", "the-stony-point": "look-out-over-it" },
    look: "A tall, rawboned woman, brown as an oar, in a long oilskin black with tar, with a grey plait down the front of it. Two iron rowlocks hang at her belt, and no oars go with them. While you are talking to her she looks at the lake, and while you are not she looks at you.",
    says: [
      "\"There's the one boat,\" says the boat-keeper. \"I don't own it. I don't row it, either, not since. I keep it.\"",
      "\"Four,\" says the boat-keeper. \"It'll take four. Everybody asks me if it'll take five. There was a day it took five.\"",
      "\"If you've gone in and you're still talking, you're near enough to walk,\" the boat-keeper says. \"So stop talking.\"",
      "\"He puts a light in the window over there, some nights,\" the boat-keeper says, not looking at the island. \"I don't put one in mine. He'd only wonder.\"",
    ],
  },
  {
    id: ISLANDER, name: "the islander", home: "the-island-house", dry: "the-island-house", dusk: "the-island-house", stays: true,
    day: ["the-island-garden", "the-island-landing", "the-east-point"],
    doing: {
      "the-island-garden": "on his knees in the kale, weeding one row and stepping over the other",
      "the-island-landing": "scrubbing the top step with a brush and a bucket of lake",
      "the-east-point": "sitting at one end of the bench, with room left beside him",
      "the-island-house": "sitting at the table, on the side that is laid, with a bowl in his hand",
    },
    pose: { "the-island-garden": "weed-one-row", "the-island-landing": "scrub-the-step", "the-east-point": "sit-with-room", "the-island-house": "sit-at-supper" },
    look: "A spare old man with a white beard cut straight across, by himself, with garden shears. His shirt is clean. He opens his mouth when he sees you, and closes it, and has another try, like somebody with a door that sticks.",
    says: [
      "\"Mind the step,\" the islander says. He thinks about it. \"There. That's what you say. I knew there was something.\"",
      "\"I do her rows when mine are done,\" the islander says. \"There's never the time.\"",
      "\"You'll have come in the boat,\" says the islander. \"Did she say anything? No. No, she wouldn't.\"",
      "\"There was a house under mine,\" the islander says. \"You can see the steps to it, off the back, when it's still. I don't look when it's still.\"",
    ],
  },
  {
    id: TANNER, name: "the tanner", home: "the-strangers-row", dry: "the-alehouse",
    day: ["the-skin-yard", "the-strangers-row"],
    doing: {
      "the-skin-yard": "leaning on a long pole in the farthest of the pits, turning hides over",
      "the-strangers-row": "sitting on a stool at the step of the last house, scraping the brown off her arms with the back of a knife",
      "the-town-green": "with a roll of leather over her shoulder, letting people bend the corner of it",
      "the-alehouse": "sitting on a stool by the window with a mug, and room left on both sides of her",
    },
    pose: { "the-skin-yard": "turn-the-pit", "the-strangers-row": "scrape-her-arms", "the-town-green": "show-the-leather", "the-alehouse": "sit-with-a-mug" },
    look: "A tall, stooping woman, brown to the shoulder, brown as a boot, and pale above that as if she had been dipped. She has a very soft leather apron and very hard hands. She stands downwind of you without appearing to think about it.",
    says: [
      "\"I'd a yard on the strip,\" says the tanner. \"You'll not have seen it. You'll have smelt it, if you came by. I walked up here behind the smell of this town's.\"",
      "\"He does it slower than me,\" the tanner says of the skinner, \"and he does it better. I've told him the first part.\"",
      "\"They gave me a key,\" says the tanner. \"Then they all stood there. I think I was meant to say something. I went in and shut the door, and then I had to come out again and thank them.\"",
      "\"Hare's no good for boots,\" says the tanner. \"It's no good for anything. Bring me it anyway. There's a use for thin.\"",
    ],
  },
  {
    id: CARTER, name: "the carter", home: "the-newcomers-street", dry: "the-alehouse",
    day: ["the-carters-halt", "the-newcomers-street"],
    doing: {
      "the-carters-halt": "under his cart, on his back, talking to the axle",
      "the-newcomers-street": "sitting on a stool outside his own new door with a strap across his knees, punching a hole in it",
      "the-town-green": "asking everybody with a trestle what they would send, if there were somebody to send it by",
      "the-alehouse": "sitting with the road laid out along his leg in crusts, moving the bridge",
    },
    pose: { "the-carters-halt": "mend-the-axle", "the-newcomers-street": "punch-the-strap", "the-town-green": "ask-the-trestles", "the-alehouse": "lay-out-the-road" },
    look: "A round, cheerful, dusty man with a whip through his belt that has never been unrolled. The knees of his breeches are leather, and so are the elbows of his coat. He looks past you to see what you are pulling, and is sorry for you.",
    says: [
      "\"Came up from the strip with my cart empty,\" says the carter. \"Empty! First time in my life. I kept looking round at it.\"",
      "\"A road's only a road if something goes both ways on it,\" the carter says. \"Else it's a drain.\"",
      "\"There's two hands painted on the wall at the Halt,\" says the carter. \"I've asked. They're neither of them wrong.\"",
      "\"I don't carry people,\" the carter says. \"I did once. They talk to you.\"",
    ],
  },
  ...HILL_FOLK, // the goats, and the plough (hill-folk.ts)
];
export const NEW_IDS = new Set(NEW_FOLK.map((p) => p.id));

// ---- the cats ----------------------------------------------------------------------------------
export type CatFrame = "lie-in-the-sun" | "wait" | "hunt" | "keep-dry" | "arch" | "walk";
export interface Cat { id: string; name: string; day: string; dusk: string; night: string; wet: string; look: string; at: Record<CatFrame, string>; pat: string; arch?: string }
export const CATS: Cat[] = [
  { id: "the-ginger-cat", name: "the ginger cat", day: "the-cats-wall", dusk: "the-bakers-step", night: "the-linen-lines", wet: BAKEHOUSE,
    look: "A ginger tom the size of a loaf tin, with a torn ear and a neck as wide as his head.", at: {
      "lie-in-the-sun": "He is flat out at the foot of the wall with his chin on his paws, both eyes shut, taking up as much of the ground as there is of him.",
      wait: "He is sitting on the warmest part of the step, facing the door, being no trouble.",
      hunt: "He is flat on the ground, and only the end of his tail is moving.",
      "keep-dry": "He is in front of the oven with his back to you.",
      arch: "He is on the ends of his toes, twice his size, and all of it is pointing one way.",
      walk: "He is going somewhere, and would rather it were not remarked on." },
    pat: "The ginger cat allows it for exactly as long as he had been going to, and then takes your hand in his teeth, quite gently, and puts it back where it was." },
  { id: "the-tabby", name: "the tabby", day: "the-cats-wall", dusk: "the-strangers-row", night: "the-timber-lane", wet: "the-smiths-house",
    look: "A small striped cat, all corners, with a white chin and a rat's worth of scars.", at: {
      "lie-in-the-sun": "She is wound up as tight as a snail at the end of the wall, asleep, with her claws out.",
      wait: "She goes along the row of doors, and sits down at each of the five for the same length of time.",
      hunt: "She is looking at a hole in the bottom of a wall. She has been looking at it for some time, and is going to go on.",
      "keep-dry": "She is on the floor of the front room, in the exact middle of it.",
      arch: "She has her back to the wall, making a noise like a kettle.",
      walk: "She goes along the foot of the wall as if she had been drawn there." },
    pat: "The tabby goes stiff all over with surprise. Then she puts the top of her head into your palm and pushes, hard, and is off." },
  { id: "the-white-cat", name: "the white cat", arch: "up on her toes with her tail in the air, looking round to see why", day: "the-cats-wall", dusk: LAMP_COURT, night: "the-cabbage-ends", wet: "the-lamplighters-house",
    look: "An old white cat, gone yellow at the edges, stone deaf, with one blue eye and one green.", at: {
      "lie-in-the-sun": "She is asleep sitting up. You could drop a pan beside her.",
      wait: "She is at the foot of the lamp post, looking up at the lamp, or at what comes to it.",
      hunt: "She is sitting very still and very white, in plain sight of everything, and has caught something all the same.",
      "keep-dry": "She is sitting between two lamps, and has not touched either.",
      arch: "She has not heard a thing. She has seen the others jump up, and has got up too, tail in the air, and she is looking the wrong way for what it was.",
      walk: "She comes along the middle of the lane, because nothing has ever been behind her that she knew of." },
    pat: "The white cat did not hear you come. She looks at your hand, and then up your arm to see who is at the end of it, and starts to purr, much too loudly." },
];
export const CAT_DOING: Record<CatFrame, string> = {
  "lie-in-the-sun": "asleep on the ground, in under the wall", wait: "sitting very upright, waiting for something", hunt: "keeping perfectly still",
  "keep-dry": "in out of the weather, as if it lived here", arch: "up on its toes, with its back arched", walk: "going by, close to the wall",
};
/** What brings a cat over. */
export const RAW_FISH = new Set(["river-trout", "lake-char", "pale-eel", "marrow-lamprey", "cave-fish"]);
export const CAT_COMES = [
  "{C} has got up, and stretched, and is walking round and round your legs. It is nothing to do with the fish.",
  "{C} sits down in front of you, and looks at your pack, and says one word.",
  "{C} stands up against you with both front feet and pats the place where the fish is.",
];
export const LAMP_LIT = "The lamp is lit: five panes white and three yellow, with moths going round it, and the light goes a little way down every lane.";
export const OVEN_LIT = "The mouth of the oven is open, and the whole room is red with it.";
