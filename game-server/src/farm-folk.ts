// THE FOUR FARMERS (2026-12-23; new-countries-plan.md, "New living people"). They are
// people of Unthank who live out in the fields, and unthank.ts walks them about as it
// does the town: by day at one of their places, at dusk in their own kitchen, at night
// behind the bar. If the farm is lost (steading.ts) they are at the alehouse till it is got
// back. Nothing can kill them. What they want done, and pay for, is farm-work.ts.
import type { Person } from "./unthank";

export const OLD_FARMER = "the-old-farmer", WEAVER = "the-weaver", YOUNG_FARMER = "the-young-farmer", WIDOW = "the-widow";
export const FARMERS: Person[] = [
  {
    id: OLD_FARMER, name: "the old farmer", home: "northfold-house", dusk: "northfold-house", stays: true, dry: "northfold-barn",
    day: ["the-north-sty", "northfold-gate", "northfold-barn"],
    doing: {
      "the-north-sty": "leaning over the wall with a stiff brush, doing a pig behind the ears",
      "northfold-gate": "counting the jaws on the top bar with one finger, and trying the hinge",
      "northfold-barn": "shaking out the blanket on the bed in the straw",
      "northfold-house": "at the head of his table with eight chairs round it, and seven of them empty",
      "the-alehouse": "standing with his back to the fire in all three waistcoats, and not sitting down",
    },
    pose: { "the-north-sty": "brush-a-pig", "northfold-gate": "count-the-jaws", "northfold-barn": "shake-the-blanket", "northfold-house": "sit-at-the-table", "the-alehouse": "idle" },
    look: "A thick old man in three waistcoats, bow-legged, with a pink bristle caught in his beard. One ear is mostly gone. He does not look round until he has finished what he is doing, and then he gives you the whole of his attention, like a dog.",
    says: [
      "\"You name them, that's your trouble started,\" says the old farmer. He chalks something on the lintel, and rubs it out with his sleeve.",
      "\"Every jaw on that gate came to me,\" the old farmer says. \"I never went to look for one.\"",
      "\"Eight chairs,\" says the old farmer. \"I could sell some. Then somebody'd come home and have to stand.\"",
      "\"They come for the pigs and they fire the ricks so you'll be looking the other way,\" the old farmer says. \"I'd do the same. That's how I know.\"",
    ],
  },
  {
    id: WEAVER, name: "the weaver", home: "nettle-house", dusk: "nettle-house", stays: true, dry: "nettle-house",
    day: ["nettle-yard", "nettle-house", "nettle-sty"],
    doing: {
      "nettle-yard": "up to her shoulders in nettles with a sickle, bare-armed, not minding them",
      "nettle-house": "at the loom, with her back to you and her feet going",
      "nettle-sty": "putting acorns into a hollow in a stone, one at a time",
      "the-alehouse": "standing by the door with nothing in her hands, and looking at them",
    },
    pose: { "nettle-yard": "cut-the-nettles", "nettle-house": "work-the-loom", "nettle-sty": "set-out-acorns", "the-alehouse": "idle" },
    look: "A narrow woman dressed from neck to ankle in her own cloth, grey-green, so fine that it moves when nothing else does. Her hands are stained to the wrist. She has a way of taking the edge of your sleeve between finger and thumb, and letting it go.",
    says: [
      "\"Who made that?\" says the weaver, of what you have on. You begin to answer, and she shakes her head.",
      "\"They only sting if you're not sure,\" the weaver says of the nettles. \"It's the same with most things that grow.\"",
      "\"There's a new plank in that barn door,\" says the weaver. \"I don't ask them to make it any smaller next time. I just put the good things higher.\"",
      "\"One acorn,\" the weaver says, \"and then you wait, and he looks at you, and then another. It takes all morning. I've known marriages with less in them.\"",
    ],
  },
  {
    id: YOUNG_FARMER, name: "the young farmer", home: "southfold-house", dusk: "southfold-house", stays: true, dry: "southfold-sty",
    day: ["the-rick-yard", "the-pear-trees", "southfold-sty"],
    doing: {
      "the-rick-yard": "filling the last bucket in the line, though it was full",
      "the-pear-trees": "up a ladder that leans on nothing much, with a basket on his arm",
      "southfold-sty": "changing the water in a trough with flowers in it",
      "southfold-house": "at the big window with the lamp out, watching the ricks",
      "the-alehouse": "standing where he can see the pot, as if it might get out",
    },
    pose: { "the-rick-yard": "fill-the-bucket", "the-pear-trees": "up-the-ladder", "southfold-sty": "change-the-flowers", "southfold-house": "watch-the-window", "the-alehouse": "idle" },
    look: "A long young man with burnt hands, healed shiny, who carries things as if they might be hot. He has not shaved because he has not thought of it. He looks past you every little while, toward the rick yard.",
    says: [
      "\"There were five,\" the young farmer says. \"I'd gone in for my supper.\"",
      "\"It's quicker than you'd think,\" says the young farmer. \"It's just a bit of light, and then it's a noise.\"",
      "\"I took the straw out of that pen,\" the young farmer says. \"I'll put another in there. Not this year.\"",
      "\"I keep saying I'll mend that wall,\" says the young farmer. \"It wants stone. All the stone round here is up the quarry, and so are they.\"",
    ],
  },
  {
    id: WIDOW, name: "the widow", home: "endacre-house", dusk: "endacre-house", stays: true, dry: "endacre-house",
    day: ["the-cabbage-rows", "endacre-house", "the-whetstone"],
    doing: {
      "the-cabbage-rows": "going along the row picking grubs, and dropping them in a jar",
      "endacre-house": "emptying the pans from under the windows, and putting each one back exactly",
      "the-whetstone": "treading the wheel with a billhook held flat to it, and stopping to try the edge",
      "the-alehouse": "standing up very straight with the wall behind her and the horn in her hand",
    },
    pose: { "the-cabbage-rows": "pick-the-grubs", "endacre-house": "set-the-pans", "the-whetstone": "grind-the-billhook", "the-alehouse": "idle" },
    look: "A small upright woman in black gone green, with her sleeves pinned back and a horn on a cord round her neck. There is a billhook through her belt where somebody else would have a purse. She has already moved so as to have the wall behind her.",
    says: [
      "\"First pan to ring, that's the window they're at,\" says the widow. \"Water carries it. My husband thought of that. He was right, too.\"",
      "\"I blow it and they come, in the order on the wall,\" the widow says of the horn. \"I'm last on the list. I'm up already.\"",
      "\"There's a dog comes to that stile at night,\" says the widow. \"It asks very nicely. I leave the slate down.\"",
      "\"We're the last house,\" the widow says. \"Somebody has to be. You get used to it being you.\"",
    ],
  },
];
export const FARMER_IDS = new Set(FARMERS.map((f) => f.id));
