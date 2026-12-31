// WHO IS STILL UP IN GODLEAVE (2026-12-22; new-countries-plan.md, "The dungeon" and "How
// they fight"). Names, rooms and lines only: what they do is goodleave.ts. None of them
// feeds, and none of them leaves the town.
import { GOODLEAVE_GROUND } from "./north-ground";

export const LODGERS = ["lodger", "the-landlord"];
export const TIERS = ["door-tier", "the-first-tier"];
export const BELLMAN = "the-bellman";
export const ALDERMAN = "the-alderman";
export const TOWNSMEN = [...LODGERS, ...TIERS, BELLMAN, ALDERMAN];

export const TOWN_ROOMS = new Set<string>(Object.values(GOODLEAVE_GROUND).flat());
export const BELL_ROOM = "the-great-bell";
export const CHAIR = "the-aldermans-chair"; // The Empty Council, since migration 441: the id is all that is left of the chair
export const BELL_ROUND = [BELL_ROOM, "the-ringers-stair", BELL_ROOM, "the-tower-ladder", "the-belfry-hatch", "the-tower-ladder"];

// THE DEAD OF THE TOWN, room by room: how many lie there, and where. They are part of the
// room and never get up. A lodger lies down among them and is counted with them.
// The picture draws every one of them on the ground (2026-12-29), so the ground is where
// the words say they are.
export const DEAD: Record<string, [number, string]> = {
  // the Under Streets
  "the-gate-passage": [2, "on the paving, along the wall"],
  "the-high-street": [1, "along the foot of a house wall"],
  "the-shuttered-row": [1, "in front of one of the doors"],
  "the-market-foot": [1, "on the paving, by the barrows"],
  "the-blind-end": [2, "on the paving, by the benches"],
  "the-coopers-row": [1, "in front of a doorway"],
  "the-wall-lane": [1, "at the foot of the stones"],
  "the-pinch-lane": [1, "in front of one of the doorways"],
  "the-leaning-fronts": [1, "on the paving, under the basket"],
  "the-corded-doors": [1, "in front of the last door"],
  "the-poors-row": [3, "on the floor, between the made beds"],
  "the-wash-house": [1, "beside the troughs"],
  "the-tanners-hole": [1, "on the boards, by the wall"],
  "the-bakers-oven": [1, "on the floor by the oven, which is cold"],
  "the-wall-houses": [2, "on the floor, beside the beds"],
  "the-long-room": [2, "on the floor, beside the table"],
  "the-sleepers-row": [6, "on the floor, between the beds"],
  "the-weavers-room": [1, "on the floor, beside the white strip"],
  "the-broken-loom": [1, "among the pieces of the loom"],
  "the-bricked-window": [1, "below the curtain"],
  "the-guard-room": [1, "by the grate"],
  // the Market and the Church
  "the-north-stalls": [1, "on the paving, by a counter"],
  "the-butter-side": [1, "on the paving, along the slate"],
  "the-empty-stalls": [1, "in front of a bare stall"],
  "the-arcade": [2, "along the planking"],
  "the-nave": [4, "on the floor, by the pews"],
  "the-vestry": [1, "on the floor, under the robes"],
  // the Lofts
  "the-drying-loft": [1, "beneath the lines"],
  "the-low-rafters": [1, "on the boards, across the joists"],
  "the-store-loft": [2, "on the boards, beside the cots"],
  "the-grain-store": [1, "beside the guard's chair"],
  "the-far-grain": [1, "on the boards, by the sacks"],
  "the-thatch-space": [1, "on the boards, beside the straw"],
  "the-chimney-stacks": [1, "on the boards, by a chimney"],
  "the-swallows-loft": [1, "along the bottom of the door"],
  "the-attic-beds": [3, "on the floor between the beds"],
  "the-rope-loft": [1, "on the boards, by the coils"],
  "the-sack-loft": [1, "on the boards, by the sacks"],
  "the-gaolers-loft": [1, "on the boards, by the table"],
  // the Top Street
  "the-coat-pegs": [1, "on the floor, below the coats"],
  "the-covered-chairs": [1, "on the floor, among the dust sheets"],
  "the-card-room": [1, "on the floor, beside one of the tables"],
  "the-boot-room": [1, "on the floor, by the bench"],
  "the-long-table": [1, "on the floor, by the laid places"],
  "the-painted-room": [1, "on the floor, along the painted wall"],
  "the-back-kitchen": [1, "on the floor, by the sink"],
  "the-best-bedroom": [2, "on the floor, beside the steps of the bed"],
  "the-clerks-room": [1, "on the floor, between the desks"],
  "the-robing-room": [2, "on the floor, below the hooks"],
  "the-show-of-hands": [1, "on the floor, below the chalk hands"],
  "the-waiting-bench": [2, "along the foot of the bench"],
  "the-barred-door": [1, "on the floor, beside the door"],
};
// Where each lodger starts: forty-eight, by level. None on the High Floor.
export const LODGER_HOMES: [string, number][] = [
  ["the-sleepers-row", 3], ["the-poors-row", 2], ["the-wall-houses", 2], ["the-long-room", 1], ["the-weavers-room", 1],
  ["the-corded-doors", 1], ["the-shuttered-row", 1], ["the-coopers-row", 1], ["the-blind-end", 1], ["the-gate-passage", 1],
  ["the-tanners-hole", 1], ["the-guard-room", 1], ["the-wash-house", 1], ["the-leaning-fronts", 1],
  ["the-nave", 2], ["the-north-stalls", 1], ["the-empty-stalls", 1], ["the-arcade", 1],
  ["the-attic-beds", 3], ["the-store-loft", 2], ["the-sack-loft", 1], ["the-grain-store", 1], ["the-swallows-loft", 1],
  ["the-thatch-space", 1], ["the-rope-loft", 1], ["the-drying-loft", 1],
  ["the-best-bedroom", 2], ["the-long-table", 1], ["the-painted-room", 1], ["the-covered-chairs", 1], ["the-card-room", 1], ["the-boot-room", 1], ["the-coat-pegs", 1],
  ["the-back-kitchen", 1], ["the-clerks-room", 1], ["the-barred-door", 1], ["the-robing-room", 1], ["the-show-of-hands", 1], ["the-waiting-bench", 1],
];
// AN ORDINARY DAY (north-events.ts, the town wakes): where they go, and what they are seen at.
export const DAY_ERRANDS: { kind: string; rooms: string[] }[] = [
  { kind: "shop", rooms: ["the-shuttered-row", "the-chained-shop", "the-squeezed-shops", "the-coopers-row", "the-bakers-oven", "the-weavers-room"] },
  { kind: "market", rooms: ["the-market-cross", "the-north-stalls", "the-corn-side", "the-butter-side", "the-empty-stalls", "the-arcade", "the-weighing-beam"] },
  { kind: "church", rooms: ["the-church-door", "the-nave", "the-vestry", "the-ringers-arch"] },
];
export const DAY_DOING: Record<string, string[]> = {
  shop: [
    "knocks, waits, and steps back to let somebody out who is not there.",
    "holds something up to the light that is not there, and asks what it costs.",
    "counts nothing into his palm, coin by coin, and hands it across.",
    "asks after somebody's mother, and nods at the answer.",
  ],
  market: [
    "goes along the stalls with his hands behind him, looking at each, and buys at none.",
    "presses the air with his thumb to see if it is ripe.",
    "stands with his head bent, listening to a price, and laughs, and walks off, and comes back.",
    "puts out a hand for his change, and waits for it.",
  ],
  church: [
    "takes off a hat he is not wearing.",
    "kneels, and his lips move, and he gets up again at the same moment as all the others would have.",
    "finds the place in a book that is not in his hands.",
    "moves along to make room.",
  ],
  home: [
    "wipes his feet, and says he is back.",
    "sits down on the edge of a bed with his hands on his knees, at the end of a long day.",
    "sets out plates that are not there, and looks to see that they are straight.",
  ],
};
export const TIER_HOMES = [
  "the-tanners-turn", "the-lamp-brackets", "the-lanes-meeting", "the-hide-room", // the Under Streets
  "the-loft-stair",                                                              // the Market
  "the-loft-head", "the-loft-door", "the-lead-valley", "the-deck-ladder",        // the Lofts
  "the-stopped-clock", "the-top-street", "the-burnt-papers", "the-tall-hats",            // the Top Street
  "the-roof-stairhead", "the-old-banner", "the-rain-butts",                      // the High Floor
];

const lodge = <T>(v: T): Record<string, T> => Object.fromEntries(LODGERS.map((id) => [id, v]));
const tie = <T>(v: T): Record<string, T> => Object.fromEntries(TIERS.map((id) => [id, v]));

export const LEAVE_MOVE: Record<string, string> = {
  ...lodge("Bare feet go over boards {dir}, not fast, and something is dragged after them that might be a blanket."),
  ...tie("Soft shoes {dir}, a few steps at a time, and stopping at every door."),
  "the-first-tier": "Heavy soft shoes {dir}, a few steps at a time, and a flat hand going along the wall beside them.",
  [BELLMAN]: "Somebody light goes along {dir}, and stops, and goes along.",
  [ALDERMAN]: "Nailed boots cross lead {dir}, turn, and cross back.",
};
export const LEAVE_STILL: Record<string, string> = {
  ...lodge("somebody standing with their weight first on one foot and then on the other"),
  ...tie("dry fingers working, over and over, very quick, at nothing"),
  "the-first-tier": "dry thumbs rubbing over fingers, slowly, as if there were something between them",
  [BELLMAN]: "somebody holding their breath in order to listen",
  [ALDERMAN]: "lead creaking, a little at a time, as a heavy man shifts from one boot to the other",
};
export const LEAVE_PRINTS: Record<string, string> = {
  ...lodge("bare feet, long in the toe, with a smear beside them where something trailed"),
  ...tie("narrow flat shoes tied round with cord, a few steps to every door, and back"),
  "the-first-tier": "broad flat shoes tied round with cord, set wide apart, and no hurry in them",
  [BELLMAN]: "small neat feet, the same few steps, worn into each other",
  [ALDERMAN]: "a heavy man's nailed boots, both heels deep",
};
export const LEAVE_HURT = {
  ...tie({
    out: "backs out {dir}, one hand low behind him, feeling the way.",
    in_: "comes in backwards, one hand open in front of him.",
  }),
  "the-first-tier": {
    out: "backs out {dir}, one hand behind him feeling for the wall.",
    in_: "comes in backwards, one hand behind him, not hurrying.",
  },
  [BELLMAN]: {
    out: "runs {dir} with his elbows in, making for the tower.",
    in_: "comes in running, with one hand already out for a rope.",
  },
};
export const LEAVE_HIT: Record<string, string[]> = {
  ...lodge([
    "gets both cold hands on you and pulls",
    "rakes at your face with both hands",
    "leans in close, as if to tell you something, and bites",
    "strikes you with a fist like a bag of pegs",
  ]),
  ...tie([
    "jabs the spike at your ribs, the way he would open a knot",
    "gets his long fingers round your wrist and jerks it",
    "drives the iron spike he splices with into you",
    "puts a shoulder into you and shoves you at the wall",
  ]),
  "the-first-tier": [
    "gets both big hands on you and bears down",
    "takes hold of your wrist and turns it the way a knot is turned",
    "hits you with an open hand as hard as a plank",
    "puts a shoulder into you and shoves you at the wall",
  ],
  [BELLMAN]: ["hits out at you with a fist too big for him", "scratches at your face to get by", "shoves you off with both hands"],
  [ALDERMAN]: [
    "brings the mace down on you as if it were a table",
    "swings the mace flat, and it does not slow down for you",
    "takes you by the collar and hits you with the other hand",
    "puts the foot of the mace into your chest and leans on it",
    "strikes you once, and tells you that it is carried",
  ],
};
export const LEAVE_VITALS: Record<string, string[]> = {
  ...lodge(["gets a pillow over your face and all his weight on the pillow", "finds your throat with both thumbs"]),
  ...tie(["shuts his long fingers round your neck, and pulls them closed like a knot", "puts the splicing spike in under your ear"]),
  "the-first-tier": ["shuts both hands round your throat and draws them tight, like a last knot", "gets his thumbs in under your jaw and presses until you stop"],
  [BELLMAN]: ["gets both his great hands round your neck and hauls down, as he would on the bell"],
  [ALDERMAN]: ["brings the mace down on the crown of your head, and the motion is passed", "gets the shaft of the mace across your throat, and looks over your head until it is done"],
};
export const LEAVE_WITNESSED: Record<string, string[]> = {
  "lodger": [
    "The lodger stands with his head on one side, working out which bed is his.",
    "The lodger smooths a blanket that is not there, and pats it.",
  ],
  "the-landlord": [
    "The landlord counts along the wall with one finger, moving his lips.",
    "The landlord feels in his pocket for a key, and takes his hand out empty, and looks at it.",
  ],
  "door-tier": [
    "The door-tier ties a knot in nothing, pulls it tight, and starts on the next.",
    "The door-tier tries a door that is tied already, and nods.",
  ],
  "the-first-tier": [
    "The first tier turns up his empty hands, looks at the ridges in them, and lets them hang again.",
    "The first tier stands with a hand flat on the wall, feeling whether anything is moving on the other side.",
  ],
  [BELLMAN]: [
    "The bellman has his back to you, and his head bent, listening.",
    "The bellman puts his palm on the side of the bell, and takes it off again as if it were hot.",
  ],
  [ALDERMAN]: [
    "The Alderman looks at the smoke over the other town, and his mouth moves.",
    "The Alderman counts along the empty gowns with one finger, and nods, and counts them again.",
  ],
};
export const LEAVE_MORPHS: Record<string, string[]> = {
  "lodger": [
    "This one is in a nightshirt, with one stocking on.",
    "This one is in his best coat, buttoned to the neck, and has no shoes.",
    "This one has a blanket pinned round him with a skewer.",
    "This one has a paper label tied to a button. It has been wet, and cannot be read.",
  ],
  "door-tier": [
    "This one has hanks of bell rope over both shoulders.",
    "This one has his sleeves tied at the wrist and his trousers tied at the knee.",
    "This one wears a leather palm on each hand, and both are worn through.",
  ],
};
export const LEAVE_LOOKS: Record<string, string> = {
  "lodger": "He is grey, and dry, and as thin as a rake in a sack. The dust is on the bed and on the floor and on everybody else, and there is none on him, because he is up and down so often. His eyes are open. He does not look angry at being woken. He looks as if he had only just got off to sleep.",
  "the-landlord": "He has a waistcoat on over his nightshirt and a pencil behind his ear. He was let the whole row, once, and let it out again by the bed. He knows to a head how many there should be lying down at any hour, and he does not like to see one of them up by himself.",
  "door-tier": "He has cord round his waist, cord over his shoulder, and an iron spike for the knots hung at his neck. There is nothing in his hands, and his fingers never stop. He was told to see that nobody got in or out, and he has gone on seeing to it. It is not you he is looking at. It is the way you came by.",
  "the-first-tier": "He tied the first door, his own. He is older than the rest of them and does it better: two lines, one across the other, and the knot where you would not think to look. Nobody taught him to stop, either.",
  [BELLMAN]: "A small clean man in a red and white coat, with big wrists. He leans a little to one side, and that is the side he hears with. He has a key on his belt on a loop of ribbon. He is not much of a fighter, and he knows it. He has never had to be.",
  [ALDERMAN]: "He is a heavy man gone hollow, in a black gown with fur down the front that the moth has been at, and a tall hat. He has both hands on the town's mace, and a key round his neck on a chain. There were seven of them, at first, who voted. He is the one who counted the hands.",
};
