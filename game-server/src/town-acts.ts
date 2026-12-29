// WHAT THE PEOPLE OF UNTHANK ARE AT, WHILE YOU STAND THERE (2026-12-25). Every creature in
// the world has a line for what it is doing, a noise of its own and a noise through the wall.
// The town's people, dogs and cats had one line in the look of the room and then nothing: to
// play it in words you could not tell what anybody was doing. They have all three now.
//
//   in the room   now and then one of them does a piece of what they are at, and the line
//                 carries its sound: as often as a creature is told of, and no oftener
//                 (ai.mobPresence). Somebody who has just got to their work is next
//   in the dark   the same, told only by what can be heard
//   next door     the loud work (LOUD) is heard from the way it comes
//
// A sound belongs to a frame (POSE_SOUND), so that the words, the picture and the noise are of
// the same thing. The page has the same table, and makes the noise between the lines.
import type { ZoneDO } from "./zone";
import { chance, randInt } from "./rng";
import { PRESENCE_ODDS, PRESENCE_ROOM_MS } from "./zone-data";

export type TownNoise = "quill" | "tap" | "mug" | "scrape" | "jingle" | "snip" | "mutter" | "cloth" | "pot" | "snore" | "mallet" | "paces"
  | "brush" | "strain" | "loom" | "pour" | "leaves" | "whet" | "anvil" | "sigh" | "glass" | "pant" | "snuffle" | "purr" | "mew" | "spit" | "bark" | "slide" | "flap" | "horn";
/** What each is to the ear alone. */
export const HEARD: Record<TownNoise, string> = {
  quill: "A pen scratches {dir}, and stops, and scratches.",
  tap: "Something is being tapped {dir}, lightly, a few times over.",
  mug: "A mug is set down on wood {dir}.",
  scrape: "A blade scrapes {dir}, long strokes, all one way.",
  jingle: "Small things of metal shift against each other {dir}.",
  snip: "Something is being cut {dir}, a snip at a time.",
  mutter: "Somebody is talking {dir}, low, and not to you.",
  cloth: "Cloth is wrung and wiped {dir}.",
  pot: "A spoon goes round the inside of a pot {dir}.",
  snore: "Somebody is snoring {dir}, and not troubling to hide it.",
  mallet: "A mallet knocks on wood {dir}, a few blows and a rest.",
  paces: "Somebody walks a few steps {dir}, and turns, and walks them back.",
  brush: "A stiff brush goes back and forth {dir}.",
  strain: "Wood creaks under somebody's weight {dir}.",
  loom: "A loom is going {dir}, clack and thump, clack and thump.",
  pour: "Water is being poured {dir}.",
  leaves: "Leaves are being moved about {dir}, by somebody careful.",
  whet: "A grindstone turns {dir}, with steel held to it.",
  anvil: "A hammer rings on an anvil {dir}, slow and even.",
  sigh: "Somebody lets a breath go {dir}.",
  glass: "A little glass door squeaks {dir}.",
  pant: "A dog is panting {dir}.",
  snuffle: "A dog is breathing {dir}, slow and heavy, asleep.",
  purr: "Something small is purring {dir}.",
  mew: "A cat says one word {dir}.",
  spit: "A cat spits {dir}.",
  bark: "A dog is barking {dir}.",
  slide: "Something long and wooden slides over stone {dir}, in, and out again.",
  flap: "A big cloth is shaken out {dir}, twice.",
  horn: "A horn blows two notes {dir}, a low one and a high one.",
};
/** Heard from the next room. */
export const LOUD = new Set<TownNoise>(["anvil", "mallet", "loom", "whet", "scrape", "brush", "horn"]);
/** The noise that goes with a frame; "who:frame" where two of them share one and are at different things. */
export const POSE_SOUND: Record<string, TownNoise> = {
  write: "quill", "pin-the-notice": "tap", "sit-with-a-mug": "mug",
  "scrape-the-hide": "scrape", "sell-the-wire": "jingle", "choose-a-knife": "jingle",
  "kneel-in-the-beds": "snip", "look-down-a-throat": "mutter", "wipe-the-table": "cloth", "feel-a-wrist": "mutter",
  "taste-the-pot": "pot", "ladle-it-out": "pot", "turn-the-fish": "tap",
  "sit-hat-down": "snore", "tell-him-wrong": "mutter", "lean-and-watch": "tap", "turn-the-harmonica": "tap",
  "peg-the-trestle": "mallet", "pace-it-out": "paces", "bend-to-the-model": "tap", "swing-the-mallet": "mallet", "draw-in-the-ale": "mug",
  "brush-a-pig": "brush", "count-the-jaws": "strain", "shake-the-blanket": "flap", "sit-at-the-table": "strain",
  "cut-the-nettles": "snip", "work-the-loom": "loom", "set-out-acorns": "tap",
  "fill-the-bucket": "pour", "up-the-ladder": "leaves", "change-the-flowers": "pour", "watch-the-window": "sigh",
  "pick-the-grubs": "leaves", "set-the-pans": "pour", "grind-the-billhook": "whet",
  "turn-a-shoe": "anvil", "oil-the-tongs": "jingle", "stand-cap-in-hand": "sigh", "hold-the-tray": "jingle",
  "work-the-peel": "slide", "sit-shoes-off": "sigh", "sell-the-loaves": "mutter",
  "trim-the-wick": "snip", "the-lamplighter:up-the-ladder": "glass", "prop-the-flower": "leaves", "ask-after-lamps": "mutter",
  "splice-a-rope": "sigh", "scrape-an-oar": "scrape", "look-out-over-it": "sigh",
  "weed-one-row": "leaves", "scrub-the-step": "brush", "sit-with-room": "strain", "sit-at-supper": "mug",
  "turn-the-pit": "pour", "scrape-her-arms": "scrape", "show-the-leather": "strain",
  "mend-the-axle": "mallet", "punch-the-strap": "tap", "ask-the-trestles": "mutter", "lay-out-the-road": "tap",
  milk: "pour", "turn-a-cheese": "tap", taste: "sigh", "throw-a-pebble": "tap", "the-goatherd:blow-the-horn": "horn",
  "tie-the-shell": "jingle", "comb-the-heap": "scrape", "ease-the-shoulders": "strain", "darn-the-strap": "tap", "cut-the-letters": "tap",
  idle: "sigh",
  "lie-and-watch": "pant", rest: "snuffle", sit: "pant",
  "lie-in-the-sun": "purr", wait: "mew", hunt: "leaves", "keep-dry": "purr", arch: "spit",
};
export const soundOf = (id: string, frame: string): TownNoise | undefined => frame === "company" ? "mutter" : POSE_SOUND[`${id}:${frame}`] ?? POSE_SOUND[frame];

/** Who, and where: what they do there. The rooms are the rooms of their `doing`. */
export const ACTS: Record<string, Record<string, string[]>> = {
  "the-reeve": {
    "unthank-reeves-house": ["The reeve writes a line in the book, slowly, and blots it with the side of her hand.", "The reeve goes back along what she has written with one finger, and changes nothing."],
    "the-town-green": ["The reeve takes a pin out of a notice, squares the paper, and knocks the pin home with the bow of a key.", "The reeve reads a notice she wrote herself, all the way down, and taps the corner flat."],
    "the-alehouse": ["The reeve turns her mug a quarter round on the bench, and does not drink from it.", "The reeve looks down the bench from face to face. Her lips move. She is counting them."],
  },
  "the-skinner": {
    "the-skin-yard": ["The skinner leans on the scraper and draws it down the hide, top to bottom, and flicks off what comes away.", "The skinner stops scraping, holds up the edge of the hide to see the light through it, and goes on."],
    "the-town-green": ["The skinner runs his thumb along the edge of a pelt, says a price, and hangs it back on the wire.", "The skinner straightens the tails along his wire so that they all hang the one way."],
    "the-skinners-lane": ["The skinner takes a knife down off the wall, tries it on his thumbnail, and hangs it up again.", "The skinner moves two knives round on their nails, stands back, and moves them round again."],
    "the-alehouse": ["The skinner drinks, sets the mug down, and wipes the ring it has left with his sleeve.", "The skinner shifts his chair an inch nearer the door, so as not to be a trouble to anybody's nose."],
  },
  "the-bonesetter": {
    "the-physic-garden": ["The bonesetter pinches off a dead head, smells it, and puts it in his pocket.", "The bonesetter shuffles along on his knees to the next plant, and snips at that."],
    "the-town-green": ["The bonesetter tips somebody's chin up to the light. \"Wider,\" he says, and looks down their throat.", "The bonesetter presses either side of somebody's neck, nods, and sends them off, and the next one sits down."],
    "the-bonesetters": ["The bonesetter draws a strap through a wet cloth, from the buckle to the end, and takes up the next.", "The bonesetter wrings out the cloth, and goes over the long table with it, into the corners."],
    "the-alehouse": ["The bonesetter goes on feeling along somebody's wrist while they talk. He is not listening to the talk.", "The bonesetter bends somebody's thumb back a little way, and asks, and bends it a little more."],
  },
  "the-alewife": {
    "the-alehouse": ["The alewife tastes the pot off the end of the long spoon, thinks about it, and drops in a pinch of something.", "The alewife stirs all the way to the bottom of the pot, and brings up something to see how it is getting on."],
    "the-town-green": ["The alewife fills a bowl from the pot, looks at who it is for, and puts in another half a ladle.", "The alewife scrapes down the inside of the pot and calls that there is more in it than there looks."],
    "the-alehouse-yard": ["The alewife goes along the wall turning the split fish over, one after another, skin side out.", "The alewife presses a drying fish with her thumb, and moves it a peg along."],
  },
  "the-old-drover": {
    "the-alehouse-yard": ["The old drover snores under his hat. It stops, and you wait, and it starts again.", "The old drover pushes the hat up with one finger, looks at the yard, and lets it down over his eyes again."],
    "the-town-green": ["The old drover shakes his head at somebody, and explains it to them again from the beginning.", "The old drover pokes at the ground with his stick, drawing somebody the way they ought to have gone."],
    "the-drove-corner": ["The old drover knocks his stick on one of the stones at the foot of the house, and looks away down the drove.", "The old drover leans on his stick, watching the drove. After a time his other hand makes a small wave, as if to let something by."],
    "the-alehouse": ["The old drover turns the harmonica over in his hands, and knocks it on his knee to clear it.", "The old drover rubs the harmonica up on his sleeve, looks along the holes, and does not play it."],
  },
  "the-wright": {
    "the-town-green": ["The wright knocks a peg into the leg of a trestle, leans on it, and knocks it again.", "The wright goes round to the next trestle, gives it a shake, and reaches for another peg."],
    "the-timber-yard": ["The wright paces out the chalked space, heel to toe, and gets a different answer from last time.", "The wright walks round the chalk, stops, rubs out a line with her boot, and walks round it again."],
    "the-wrights-shop": ["The wright draws a pin out of the little bridge, and one span of it sags. She looks pleased.", "The wright taps the pin back into the little bridge, and presses on it with one finger until it creaks."],
    "the-fallen-bridge": ["The wright swings the mallet, three blows and a look, three blows and a look.", "The wright lays her hand flat on a timber, hits the far end of it, and feels what comes through."],
    "the-alehouse": ["The wright dips a finger in her mug and draws a beam on the board, and a load on the beam.", "The wright looks at what she has drawn, wipes it off with her sleeve, and begins it again."],
  },
  "the-old-farmer": {
    "the-north-sty": ["The old farmer brushes behind the pig's ears, first the one and then the other, and the pig leans on him.", "The old farmer knocks the brush clean on the wall, and starts on the other side of the pig."],
    "northfold-gate": ["The old farmer goes along the jaws on the top bar with one finger, counting, loses it, and goes back.", "The old farmer swings the gate a foot open and a foot shut, listening to the hinge."],
    "northfold-barn": ["The old farmer shakes the blanket out hard, and folds it, and lays it back on the straw.", "The old farmer picks bits of straw off the blanket, one by one, and drops them back where they came from."],
    "northfold-house": ["The old farmer shifts in his chair, and looks down the table past the other seven.", "The old farmer reaches out and pushes the next chair in, though it was in."],
    "the-alehouse": ["The old farmer turns round, does his front at the fire, and turns back.", "The old farmer undoes the outside waistcoat, thinks better of it, and does it up."],
  },
  "the-weaver": {
    "nettle-yard": ["The weaver takes a handful of nettles, cuts them low with the sickle, and lays them across her arm.", "The weaver wades a step farther into the nettles, and cuts again. She does not look at what they do to her arms."],
    "nettle-house": ["The weaver throws the shuttle across, catches it, and beats the thread up tight.", "The weaver stops the loom, finds one thread with her fingertip, ties it, and sets off again."],
    "nettle-sty": ["The weaver puts one acorn into the hollow stone, waits, and puts in another.", "The weaver takes an acorn back out of the hollow, looks at it, and changes it for a better one."],
    "the-alehouse": ["The weaver stands by the door, turning her hands over to look at the backs of them.", "The weaver's fingers are working at nothing, over and under, over and under. She sees, and stops them."],
  },
  "the-young-farmer": {
    "the-rick-yard": ["The young farmer tops up the last bucket, and it runs over, and he goes on a moment longer.", "The young farmer walks back along the line of buckets, looking down into each one, and pours a little more in the last."],
    "the-pear-trees": ["The young farmer reaches up into the branches, twists a pear, and lets it down into the basket.", "The young farmer goes up another rung and moves the leaves aside with the back of his hand."],
    "southfold-sty": ["The young farmer empties the old water out of the trough, and pours in fresh, round the stems.", "The young farmer turns the flowers in the trough so that the good ones face the door."],
    "southfold-house": ["The young farmer rubs a clear place on the window with his cuff, and goes on watching the ricks.", "The young farmer lets out a breath at the window, and leans closer, and does not look round."],
    "the-alehouse": ["The young farmer has moved half a step, and can still see the pot, and the fire under it.", "The young farmer looks at the fire, and at the door, and at the fire."],
  },
  "the-widow": {
    "the-cabbage-rows": ["The widow turns back a cabbage leaf, picks something off it, and drops it in the jar.", "The widow holds the jar up to see how many there are, puts the lid on, and goes on to the next cabbage."],
    "endacre-house": ["The widow empties a pan, wipes the bottom of it, and sets it back under the window to a hair.", "The widow taps the rim of a pan with a fingernail to hear that it still rings, and goes on to the next."],
    "the-whetstone": ["The widow works the treadle and lays the billhook to the stone, and it shrieks, and she leans on it.", "The widow lifts the billhook off the stone, tries the edge on her thumb, and puts it back."],
    "the-alehouse": ["The widow looks over the room, door first, and then the window, and then the door.", "The widow shifts the horn from one hand to the other, and keeps her back to the wall."],
  },
  "the-smith": {
    "the-anvil-yard": ["The smith brings the hammer down on the shoe, turns it on the horn, and brings it down again.", "The smith lets the hammer bounce twice on the bare anvil, looks along the shoe, and goes back to it."],
    "the-smiths-house": ["The smith takes down a pair of tongs, works the joint, and runs an oily rag along it.", "The smith hangs the tongs back up on the wall, and takes down the next pair."],
    "the-smithless-forge": ["The smith turns his cap round in his hands, once, by the brim.", "The smith looks at the nail on the anvil. He breathes out, and does not go any nearer."],
    "the-town-green": ["The smith picks through his tray and holds a hinge up for somebody, open, and shut.", "The smith looks at the bent spoon, and at the one who brought it, and puts it in his pocket to do."],
  },
  "the-baker": {
    "the-bakehouse": ["The baker slides the peel into the oven, and draws it out with two loaves on the end.", "The baker leans into the mouth of the oven with the long peel, and moves the ones at the back to the front."],
    "the-bakers-step": ["The baker bites the end off a burnt crust, and wriggles her toes.", "The baker knocks one shoe on the edge of the step, and a good deal of flour comes out of it."],
    "the-town-green": ["The baker raps a loaf on its underside for somebody to hear, and hands it over.", "The baker shuffles what is left on the cloth nearer together, so that it looks like more."],
  },
  "the-lamplighter": {
    "the-lamplighters-house": ["The lamplighter snips the end of a wick, looks at it along his nose, and snips a hair more.", "The lamplighter sets the trimmed lamp back in its row, and takes up the next."],
    "the-lamp-court": ["The lamplighter opens the little glass door of the lamp, and wipes round the inside of a pane.", "The lamplighter tries the little glass door, open and shut, and puts a drop of oil on the hinge."],
    "the-north-lane": ["The lamplighter props a hollyhock against its stake, takes his hand away, and watches it lean.", "The lamplighter firms the ground round a hollyhock with the toe of his shoe."],
    "the-town-green": ["The lamplighter asks somebody how their lamp is, and waits for the whole of the answer.", "The lamplighter goes on to the next trestle, and says something there about wicks."],
  },
  "the-boat-keeper": {
    "the-north-landing": ["The boat-keeper's thumbs go on working one past the other in her lap, and she watches the water.", "The boat-keeper breathes in through her nose, slowly, and looks from one end of the lake to the other."],
    "the-boat-keepers-house": ["The boat-keeper draws the scraper down the oar, and a long curl comes off it on to the floor.", "The boat-keeper stops scraping, and looks out of the window until she has seen what she wanted, and goes on."],
    "the-stony-point": ["The boat-keeper stands on the last stone with her hand up to her eyes, and moves it a little along the lake.", "The boat-keeper lets her hand drop, waits, and puts it up to her eyes again."],
  },
  "the-islander": {
    "the-island-garden": ["The islander pulls a weed, shakes the soil off it, and lays it behind him.", "The islander moves along the kale on his knees, and stops short of the other row, and looks at it."],
    "the-island-landing": ["The islander scrubs at the top step, going round and round one place.", "The islander tips the bucket over the step, watches it run off into the lake, and starts to scrub again."],
    "the-east-point": ["The islander moves along the bench a little, to make room, though there was room.", "The islander pats the empty end of the bench, twice, and puts his hand back in his lap."],
    "the-island-house": ["The islander turns the bowl round in his hand, and eats from the other side of it.", "The islander sets his bowl down, squares it to the edge of the table, and takes it up again."],
  },
  "the-goat-wife": {
    "the-milking-stand": ["The goat-wife milks without looking, two pulls and two pulls, and the pail changes its note as it fills.", "The goat-wife says something short to the goat, and it puts its foot back where it was."],
    "inside-the-cheese-hut": ["The goat-wife turns a cheese over, wipes it, knocks on it with one knuckle, and listens.", "The goat-wife slides a cheese back into its place on the shelf, and takes down the next."],
    "inside-the-middle-hut": ["The goat-wife puts a sliver of cheese on her tongue, and stands there with it, and nods.", "The goat-wife wipes the little knife on her apron, one side and then the other."],
  },
  "the-goatherd": {
    "the-lookout-rock": ["The goatherd tosses a pebble underhand down the bank. There is a click, and a goat says something.", "The goatherd picks over the pile of pebbles, and chooses one for some reason of his own."],
    "the-top-hurdle": ["The goatherd blows two notes on the horn, a low and a high. After a time, a long way up, there is a bell.", "The goatherd takes the horn from his mouth, tips his head, and counts on his fingers."],
    "inside-the-far-hut": ["The goatherd puts a brown thread through, and beats it down, and there is an ear.", "The goatherd leans back from the loom to look at the goat he has made, and leans in, and gives it a beard."],
  },
  "the-ploughwoman": {
    "the-seed-plots": ["The ploughwoman ties a bit of shell to the string, flicks it, and it chatters.", "The ploughwoman presses the soil flat round a peg with her thumbs, as if it were pastry."],
    "the-muck-heap": ["The ploughwoman draws the fork down the side of the heap, and stands off to see if it is straight.", "The ploughwoman pats the top of the heap with the back of the fork. It steams."],
    "the-long-furrow": ["The ploughwoman works her shoulders round, first one way and then the other, and something in there clicks.", "The ploughwoman shuts one eye, and looks along the furrow to the far end, and is satisfied."],
    "the-shared-house": ["The ploughwoman pushes the needle through the pad with the heel of her hand, and pulls it out on the other side with her teeth.", "The ploughwoman tries the strap on her shoulder, and takes it off, and puts in three more stitches."],
    "the-alehouse": ["The ploughwoman lifts her mug with the one arm, and then, to be fair, with the other.", "The ploughwoman hums four notes of something, and somebody across the room hums the fifth."],
  },
  "the-tanner": {
    "the-skin-yard": ["The tanner pushes the long pole down into the pit, and a hide rolls over, slowly, and shows its other side.", "The tanner lifts one corner of a hide on the end of the pole, lets it drip, and lets it go back under."],
    "the-strangers-row": ["The tanner scrapes the back of the knife down her arm, wipes it on her apron, and looks to see if it has made any difference.", "The tanner holds one arm out beside the other, to see which is browner, and scrapes at that one."],
    "the-town-green": ["The tanner lets somebody bend a corner of the leather, and bends it back the other way to show them.", "The tanner shrugs the roll higher on her shoulder, and it creaks."],
    "the-alehouse": ["The tanner drinks, and sets the mug down, and looks at the room there is on either side of her.", "The tanner turns the mug by its handle, half round and back."],
  },
  "the-carter": {
    "the-carters-halt": ["There is a knock from under the cart, and the carter tells the axle that that was for its own good.", "The carter's boots push at the ground, and the rest of him goes farther in under the cart, and the knocking starts again."],
    "the-newcomers-street": ["The carter sets the punch to the strap, hits it once, and blows the bit of leather out of the hole.", "The carter tries the strap in its buckle, and marks with his thumbnail where the next hole goes."],
    "the-town-green": ["The carter asks at a trestle what they would send, and how heavy, and counts it up on his fingers.", "The carter tells somebody how soon it would be there. They ask him where. He says that is up to them."],
    "the-alehouse": ["The carter moves the crust that is the bridge a little farther down his leg, and looks at the road again.", "The carter taps along the crusts to the end of the road, and eats the end of the road."],
  },
};
/** The dogs and the cats, by the frame each is in. {A} is which. */
export const BEAST_ACTS: Record<string, string[]> = {
  "lie-and-watch": ["{A} lies with its chin on its paws and its ears up, and its eyes go to every sound there is.", "{A} pants a little, shuts its mouth to listen, and pants again."],
  "the-skin-yard:lie-and-watch": ["{A} lies with its chin on its paws and its ears up, and its eyes go along the hides on their frames and back.", "{A} pants a little, shuts its mouth to listen, and pants again."],
  rest: ["{A} twitches in its sleep. All four of its feet are running.", "{A} sighs down its nose, asleep, and pushes its back closer in to the wall."],
  sit: ["{A} sits up straight, looking the way it barked.", "{A} gets half up, thinks about it, and sits down again, still looking."],
  "lie-in-the-sun": ["{A} is asleep, and purring in its sleep, on and off.", "{A} flicks an ear, and sleeps on."],
  wait: ["{A} opens its mouth and says one word, to nobody.", "{A} wraps its tail round its feet, and goes on waiting."],
  // the white one is drawn sitting on what she has caught
  "the-white-cat:hunt": ["{A} presses her paw down a little harder on whatever is under it.", "{A} lifts her paw a very little way, looks, and puts it back."],
  hunt: ["{A} puts one foot forward, very slowly, and stops with its weight on it.", "{A} stares at one place on the ground. The end of its tail moves."],
  "keep-dry": ["{A} purrs, and turns round once, and settles exactly where it was.", "{A} washes one shoulder, and stops halfway, and forgets about it."],
};

/** Somebody who is only there for the company: on a call, or stood in the street with another of them. */
export const COMPANY = ["{A} says something, and waits, and nods at what comes back.", "{A} is listening to somebody, and waiting to get a word in.", "{A} laughs at something that has been said, not loudly."];
export interface Doer { id: string; name: string; frame: string; lines: string[] }
interface Clock { seen: number; told: number; loudAt: number; who?: string; last?: string }
interface Book { rooms: Map<string, Clock>; loud: Map<string, number>; nth: Map<string, number> }
const books = new WeakMap<ZoneDO, Book>();
function book(z: ZoneDO): Book {
  let b = books.get(z);
  if (!b) books.set(z, b = { rooms: new Map(), loud: new Map(), nth: new Map() });
  return b;
}
const LOUD_MS = [70_000, 120_000] as const;
const AWAY_MS = 10_000;

/** A line of theirs and the noise with it. Whoever is there without a light has the noise. */
export function tell(z: ZoneDO, room: string, line: string, noise: TownNoise, cls = "amb"): void {
  z.roomFeed(room, (s) => z.litFor(s) ? line : HEARD[noise].replace("{dir}", "close by"), undefined, false, `${cls} sfx-${noise}`);
}
/** One of them has got where they were going: they are the next to be told of, when there is a next. */
export function begins(z: ZoneDO, room: string, id: string): void {
  const c = book(z).rooms.get(room);
  if (c) c.who = id;
}
/** Has the room been let alone long enough for one of them to be heard from again? One clock for what they do,
 *  what they say and what the dogs bark at. */
export const quiet = (z: ZoneDO, room: string, now: number): boolean => now - (book(z).rooms.get(room)?.told ?? -Infinity) >= PRESENCE_ROOM_MS;
/** ...and it has just been broken. */
export function broken(z: ZoneDO, room: string, now: number): void {
  const c = book(z).rooms.get(room);
  if (c) c.told = now;
}
/** Once every beat of the town. `at` says who is at something in a room, and `theirs` is every room any of them
 *  is ever at anything in: nobody else's is asked about. `between` has two of them say something to each other
 *  instead, if there are two and there is anything to say: in its place, so that nobody is told of any oftener. Where somebody is fighting it is left alone. */
export function tick(z: ZoneDO, now: number, theirs: ReadonlySet<string>, at: (room: string) => Doer[], between?: (room: string) => boolean): void {
  const b = book(z), rooms = new Set<string>(), fights = new Set<string>();
  for (const s of z.sessions.values()) {
    if (s.hp <= 0 || z.outOfWorld(s)) continue;
    if (!theirs.has(s.roomId) && !z.world!.exits.get(s.roomId)?.some((e) => theirs.has(e.to_room))) continue;
    rooms.add(s.roomId);
    if (z.inCombat(s)) fights.add(s.roomId);
  }
  for (const r of fights) rooms.delete(r);
  for (const [room, c] of b.rooms) if (now - c.seen > AWAY_MS) b.rooms.delete(room);
  const doers = new Map<string, Doer[]>();
  const there = (room: string): Doer[] => { let d = doers.get(room); if (!d) doers.set(room, d = at(room)); return d; };
  for (const room of rooms) {
    const here = theirs.has(room) ? there(room) : [];
    let c = b.rooms.get(room);
    if (!c) b.rooms.set(room, c = { seen: now, told: now, loudAt: 0 }); // the look has just said what they are at
    c.seen = now;
    // each of them comes up as often as any one creature would (PRESENCE_ODDS), and the room has one at a time
    if (here.length && quiet(z, room, now) && chance(1 - (1 - PRESENCE_ODDS) ** here.length)) {
      c.told = now;
      if (between && chance(0.5) && between(room)) { c.who = undefined; continue; }
      const others = here.filter((d) => d.id !== c!.last), from = others.length ? others : here;
      const d = here.find((x) => x.id === c!.who) ?? from[randInt(0, from.length - 1)];
      const key = d.id + "|" + room, n = b.nth.get(key) ?? 0;
      b.nth.set(key, n + 1);
      c.last = d.id; c.who = undefined;
      tell(z, room, d.lines[n % d.lines.length], soundOf(d.id, d.frame)!);
    }
    if (now >= c.loudAt) for (const e of z.world!.exits.get(room) ?? []) { // one loud thing at a time, whichever way it is
      if (!theirs.has(e.to_room) || now < (b.loud.get(e.to_room) ?? 0)) continue;
      const noise = there(e.to_room).map((d) => soundOf(d.id, d.frame)!).find((k) => LOUD.has(k));
      if (!noise) continue;
      const next = now + randInt(...LOUD_MS);
      b.loud.set(e.to_room, next);
      for (const [r, o] of b.rooms) if (z.world!.exits.get(r)?.some((x) => x.to_room === e.to_room)) o.loudAt = next; // it goes to every room beside it
      z.roomSound(e.to_room, HEARD[noise], undefined, undefined, false, { act: noise });
      break;
    }
  }
}
