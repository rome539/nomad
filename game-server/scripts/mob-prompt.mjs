// WRITE THE GENERATION PROMPT for one creature, ready to paste.
//
//   node scripts/mob-prompt.mjs hill-wolf
//   node scripts/mob-prompt.mjs hill-wolf idle move-a move-b attack rest death feed call
//
// With no poses given it proposes a set from what the world actually makes that
// creature do — a scavenger gets `feed`, a grazer gets `graze`, a pack caller
// gets `call` — and from what its strip is already missing. Override by listing
// poses yourself.
//
// The exact in-game description is pulled live from D1, because that prose is
// the subject paragraph and paraphrasing it is how a creature stops looking like
// itself. Attach an approved sheet as the style reference when you paste this.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, "..");
const [id, ...given] = process.argv.slice(2);
if (!id) { console.error("usage: node scripts/mob-prompt.mjs <creature-id> [pose|pose=wording …]"); process.exit(2); }

// A POSE MAY CARRY ITS OWN WORDING: `graze=Turning wrack over with one boot`.
// SAY below is deliberately species-neutral - "head down cropping the ground"
// is right for a hind and wrong for a man working a tideline, and the pose NAME
// is what the client looks up, so the two have to be able to differ. Split the
// wording off here; the name is what goes in the cut command.
const WORDING = {};
for (let i = 0; i < given.length; i++) {
  const eq = given[i].indexOf("=");
  if (eq > 0) { WORDING[given[i].slice(0, eq)] = given[i].slice(eq + 1); given[i] = given[i].slice(0, eq); }
}

// --- what the world makes this one do -------------------------------------
const zd = fs.readFileSync(path.join(GAME, "src/zone-data.ts"), "utf8");
// Godleave's own are put in those sets by name (goodleave-life.ts), not by id.
const TOWN = { "lodger": ["...TOWNSMEN", "...LODGERS"], "the-landlord": ["...TOWNSMEN", "...LODGERS"],
  "door-tier": ["...TOWNSMEN", "...TIERS"], "the-first-tier": ["...TOWNSMEN", "...TIERS"],
  "the-bellman": ["...TOWNSMEN", "BELLMAN"], "the-alderman": ["...TOWNSMEN", "ALDERMAN"],
  // the dead of the forest, the mounds and the quarry (works-life.ts, places-life.ts). The straw
  // man is in that list too, and is left off here: he is straw, and has no bones to draw.
  "beater": ["...PLACES_DEAD"], "master-beater": ["...PLACES_DEAD"], "netman": ["...PLACES_DEAD"], "the-huntsman": ["...PLACES_DEAD"], "mound-keeper": ["...PLACES_DEAD"], "black-mound-keeper": ["...PLACES_DEAD"], "hauler": ["...PLACES_DEAD"], "head-hauler": ["...PLACES_DEAD"], "bench-man": ["...PLACES_DEAD"], "the-quarry-master": ["...PLACES_DEAD"], "under-rower": ["...PLACES_DEAD"],
  // ...and the living ones, which are in their sets by constant
  "thornback": ["THORNBACK"], "blossomed-thornback": ["THORNBACK"], "tallow-back": ["CANDLE_EATER"], "long-hare": ["LONG_HARE"], "candle-eater": ["CANDLE_EATER"] };
const inSet = (n) => {
  // PREYS_ON is a Map of predator -> prey, so the plain contains-test would call
  // every PREY a predator. Its keys are the only half that matters here.
  if (n === "PREYS_ON") {
    const i = zd.indexOf("export const PREYS_ON");
    if (i < 0) return false;
    const body = zd.slice(i, zd.indexOf("\n]);", i));
    return [...body.matchAll(/\[\s*"([a-z0-9-]+)"\s*,\s*new Set/g)].some((m) => m[1] === id);
  }
  const i = zd.search(new RegExp("^export const " + n + " = new Set", "m"));
  if (i < 0) return false;
  const body = zd.slice(i, zd.indexOf("]);", i));
  return body.includes(`"${id}"`) || (TOWN[id] || []).some((w) => body.includes(w));
};
const src = fs.readFileSync(path.join(GAME, "src/public.ts"), "utf8");
let blk = src.slice(src.indexOf("var MOB_ANIM = {")); blk = blk.slice(0, blk.indexOf("\n};"));
const row = blk.match(new RegExp(`^\\s{2}"${id}":\\s*\\{ n: \\d+, aspect: [\\d.]+, f: (\\{[^}]*\\})`, "m"));
const had = row ? Object.keys(JSON.parse(row[1])) : [];
// ...and the birds with no strip yet (2026-12-23)
const NEW_BIRDS = new Set(["buzzard", "lake-duck"]);
const flyer = had.includes("up") || NEW_BIRDS.has(id);

// --- WHAT THE WORLD ASKS FOR, AND WHAT THE DRIVER CAN ACTUALLY SHOW ---------
//
// EVERY POSE LIST BEFORE THIS ONE WAS PICKED BY HAND, and the hand only ever
// checked NAPPERS. That is why every sheet drawn this month came back with a
// sleep frame and not one came back with a feeding frame, while thirty
// creatures that eat on a schedule had nothing to eat with. The table below is
// the whole of it: each behaviour set in zone-data.ts that a frame answers,
// the frame it wants, and - the part that matters - WHERE IN public.ts that
// frame is read. If a row cannot name the reader, the frame is decoration.
//
// Do not add a row from the set's NAME. Read what reads it first.
//
// THE FOURTH COLUMN IS THE LIST THE FRAME IS SEARCHED THROUGH, or null when the
// frame fires on an event of its own. A slot is filled ONCE, with the first name
// in its list the creature owns, so a napper can never show `graze` - CALM_POSES
// opens with `rest` and the loop stops there. An event frame is asked for by
// name and nothing shadows it, which is why the SAME `feed` name is dead weight
// on a starve-hunter and essential on a vermin.
//
// AND EVERY WAY AN ANIMAL EATS NOW REACHES THE PICTURE (2026-09-18). `fxFed`
// used to fire from one place only, so the vulture was the sole creature whose
// eating was ever drawn - a grazer cleared its hunger and printed a line while
// its sprite stood idle. Two calls fixed that. The eating rows are therefore all
// EVENTS, and nothing shadows them.
const WANTS = [
  ["SCAVENGERS",     "feed",         "the fed event",                            null],
  ["VERMIN",         "feed",         "the fed event, once hungry",               null],
  ["LURKERS",        "feed",         "the fed event, once hungry",               null],
  ["PREYS_ON",       "feed",         "the fed event, on a kill it runs down",    null],
  ["GRAZERS",        "graze",        "the fed event, grazing forage ground",     null],
  ["THIEVES",        "snatch-escape","travel branch, first 55% of the crossing", null],
  ["NAPPERS",        "rest",         "SLEEP_POSES head + CALM_POSES head",       "CALM"],
  ["ALARM_CALLERS",  "alert-alarm",  "WATCH_POSES slot 3",                       "WATCH"],
];
// The real preference lists, read out of public.ts so this cannot drift from the
// driver the way a copied constant would.
const LISTS = {};
for (const [k, n] of [["CALM", "CALM_POSES"], ["WATCH", "WATCH_POSES"]]) {
  const i = src.indexOf("var " + n + " = [");
  LISTS[k] = [...src.slice(i, src.indexOf("];", i)).replace(/\/\/[^\n]*/g, "")
    .matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
}
// Unreachable only when the winner sits EARLIER in the list than the wanted
// frame. "Is something else picked" is the wrong question and gets the tail of a
// list backwards - WATCH_POSES ends with `idle`, which everything owns.
// EAT_POSES, read from the driver. One eat frame is resolved per creature, so a
// creature that owns EITHER name can answer the fed event and every eating row
// is satisfied by it. Asking a crab for `feed` AND `graze` would be asking for a
// cell the driver has no second slot for.
const EAT = (() => {
  const t = src.indexOf("var EAT_POSES = [");
  return [...src.slice(t, src.indexOf("];", t)).matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
})();
const eats = (poses) => poses.some((p) => EAT.includes(p));
const shadowedBy = (key, poses, frame) => {
  const l = LISTS[key] || [], b = l.indexOf(frame);
  const won = l.find((p) => poses.includes(p));
  return won && b >= 0 && l.indexOf(won) < b ? won : null;
};
// SETS WITH NO FRAME AT ALL. Named here so the next pass does not rediscover
// them as an idea: nothing in the driver reads these, and a cell spent on one
// is a cell burned.
//   DRINKERS / RUNNERS - no branch reads drink or flee. ("call" is read since the
//     digger, 2026-11-24: an EVENT_POSES beat.) The names exist in SAY and nowhere else.
//   BITERS / BEAKS / COILS / SMALL_BITE - text registers (zone.ts:7263,:7282).
//     They pick the wording of a hit message. They never want a picture.
//   DROWNERS - seize and hold, excluded from starve-hunting (ai.ts:1494).
//     Not a feeding route.
const DEAD_NAMES = { drink: "DRINKERS", flee: "RUNNERS",
  // A POSE CAN BE DEAD FOR A SECOND REASON: the cell law forbids the thing it
  // is about. SURFACERS climb up out of the wells and the oubliettes, which is
  // a real behaviour and sounds like a real frame - but the sheet draws NO
  // ground, no floor, no edge, no hole, and a body defined entirely by its
  // relation to a hole that is not drawn is a body floating upright in empty
  // magenta gripping nothing. It came back exactly that way.
  //
  // The test for any new pose: cover the scenery and ask whether the BODY still
  // says what the pose means. A crouch says crouch. A lunge says lunge. Climbing
  // out says nothing at all without the edge, so it cannot be asked for.
  surface: "SURFACERS - the cell has no edge to climb out of" };
// POSES THAT ARE OUT BY RULING, not by mechanism. The driver reads both of these
// perfectly well; rome has decided twice that a cell is not to be spent on them,
// and both times a later pass put them back - because a new spec was built from
// what the OLD strip already carried, and the old strips carry them. Reading the
// existing frames forward is exactly how a settled decision gets un-settled.
//
// So the generator refuses them outright, the same way it refuses a dead name. A
// creature that already has one keeps it until its sheet is redrawn; no new sheet
// is allowed to ask for one.
const RULED_OUT = {
  // HIT IS THE ONE THAT IS OUT, and recover stays (rome, 2026-09-21). I had
  // these the wrong way round for most of a day and acted on it twice - first
  // deleting recover frames out of eight drawn sheets, then writing two redraw
  // prompts around hit. The frame that goes is the STRUCK one, the flinch when
  // a blow lands on the creature. The settle afterwards is kept.
  hit: "the struck frame - out by ruling 2026-09-17",
};


// WHAT EACH OF THE CROSSING'S DEAD IS DOING IN EACH FRAME.
//
// SAY below is species-neutral by design and cannot carry these: "head down
// cropping the ground" is right for a hind and meaningless for a man notching a
// tally. Without an entry here a work pose falls through to its own hyphenated
// name - "feed the flue" - which is not a drawing instruction, and the sheet
// comes back generic.
//
// Every line here is written to the law above: the BODY makes the shape and the
// thing being worked on is never named, because naming it draws it.
const WALK_A = "Contact pose A: One leg reaches forward with the heel making contact, while the opposite leg trails behind. The body is transferring weight forward.";
const WALK_B = "Passing pose B: The rear leg has swung forward, with its knee bent and foot lifted, passing beside the planted supporting leg. The legs are close together, not spread apart.";
const LINES = {
// THE NORTH'S SIX LATER RARE FORMS (2026-12-25): the same frames as the one each stands in for
"thorn-man": {
  "idle": "Standing up by itself, arms hanging too long, the head sagged over on one shoulder, bare black thorn twigs sticking out of both cuffs and through the seams of the coat",
  "keep-the-post": "Hanging on its own post, facing the viewer square, both arms straight out to the sides along the crosspiece, the thorn twigs at the ankles dangling clear of the ground, head down on its chest. The post and its crosspiece ARE drawn, whole, behind it",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of it, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the sacking face lifted, its RIGHT arm, the one nearer the left edge of the picture, cocked back behind it with the long thorn twigs fanned out of the cuff, its LEFT arm hanging low in front, about to flail",
  "move-a": WALK_A + " It walks side-on toward the right of the picture, the thorn twigs at the front ankle set down where a heel would be, both long arms swinging loose, the sack head lolling.",
  "move-b": WALK_B + " Side-on toward the right of the picture, the lifted leg bent at the knee with the thorn twigs hanging from its ankle, both long arms swinging loose, the sack head lolling.",
  "attack": "The same RIGHT arm that was cocked back in the alert now come round in front at full reach like a flail at chest height, the bunch of long black thorns at its cuff leading, a long step onto a bent front knee, the LEFT arm hanging back",
  "hold": "Both arms wrapped tight round something at chest height and the whole body fallen in against it, the sacking face laid over the top, every thorn in the coat standing out. Who it has hold of is NOT drawn",
  "death": "Fallen flat and empty: the pale coat burst open along its wrong buttons, the black thorn twigs lying in one low tangled heap inside it, the sacking face lying on top",
},
"blossomed-thornback": {
  "idle": "Standing side-on, square and very heavy, the head carried low, the white flowering bush rising off its back",
  "alert": "Has seen you and is about to charge: side-on and facing the right of the picture, the head dropped low with the tusks level and pointed at what is in front of it, the front legs braced wide, the hind legs bent deep and bunched under it, the shoulders hunched up and the flowering bush tipped forward over them",
  "bristle": "Side-on with its back arched up high and its legs drawn in under it, so that the flowering bush stands up and spreads as far as it goes and the long thorns show between the flowers, the head tucked down",
  "graze": "Snout right down, rooting, the shoulders dropped and the flowering bush tipped forward with them",
  "rest": "Down flat on its belly asleep, legs folded out of sight, chin on the ground, eyes shut, the flowering bush upright over it",
  "move-a": "Walking, contact pose A: side-on and facing the right of the picture. The near front leg reaches far forward and is set down, the far front leg trails back under the chest, the near hind leg pushes off behind, the far hind leg is forward under the belly. The front legs are spread wide apart. The head is carried low and the flowering bush stands up off its back, the same shape in both.",
  "move-b": "Walking, passing pose B: the same animal a half step later, side-on and facing the right of the picture, at the same height and size. The near front leg is now straight down under the shoulder, the far front leg is lifted, bent at the knee and swinging forward past it, and the hind legs are passing each other under the belly. The front legs are close together, not spread apart. The head is carried low and the flowering bush stands up off its back, the same shape in both.",
  "attack": "The charge landing: side-on and driving to the right, the snout low and hooking upward with the tusks, the neck at full stretch, both hind legs shoving hard out behind",
  "death": "Dead, lying limp on its side, the bush crushed a little under it and still in flower, no loose petals, no gore and no effects",
},
"tallow-back": {
  "idle": "Standing low on all fours, side-on, the blind face turned up and the nose lifted, the dome of wax on its back",
  "alert": "Has smelled you and is about to spring: side-on and facing the right of the picture, crouched low on all fours, both great hands planted wide in front with the claws dug in, the shell of wax hunched up over the shoulders, the hind legs bent deep and bunched under it, the blind face thrust straight forward from under the shell's edge, the mouth open and the lips drawn back",
  "dig": "Digging, nose down: side-on and facing the right of the picture, the front of it dropped as low as it goes and the rump the highest part of it, the chin almost on its own wrists, the near hand reaching down and forward, the far hand scooped back flat under the belly, the mouth shut, the dome of wax tipped steeply forward. Both hind feet are flat on the ground. What it digs is NOT drawn",
  "feed": "Sitting back on its haunches with both hands cupped to its mouth, chewing. What it eats is NOT drawn, and there is no candle, no flame and no light",
  "rest": "Drawn in under its shell like a tortoise, flat on its belly, only the tip of the nose and the ends of its big claws showing under the edge of the wax",
  "move-a": "Walking, contact pose A: side-on and facing the right of the picture. The near front hand reaches far forward and is set down flat, the far front hand trails back under the chest, the near hind foot pushes off behind, the far hind foot is forward under the belly. The front hands are spread wide apart. It goes low on all fours like a badger, the belly close to the ground, the shell of wax riding on its back.",
  "move-b": "Walking, passing pose B: the same animal a half step later, side-on and facing the right of the picture, at the same height and size. The near front hand is now flat on the ground straight under the shoulder, the far front hand is lifted just clear of the ground and swinging forward past it, and the hind feet are passing each other under the belly. The front hands are close together, not spread apart. It goes low on all fours like a badger, the belly close to the ground, the shell of wax riding on its back.",
  "attack": "The strike landing: reared up tall on its hind legs, side-on and facing the right of the picture, the head the highest part of it, the pale belly showing, both great hands swung out to the right at full reach at the height of its own face, the claws spread, the mouth wide open, the shell of wax upright down its back",
  "death": "Dead, lying limp on its side, the shell of wax cracked right across in one long dark line but still in one piece on its back, no loose bits, no gore and no effects",
},
"bell-slough": {
  "idle": "Sitting broad and low, propped on both elbows, the wide mouth almost shut, the brown rim of the bell showing between the lips, looking at nothing",
  "lurk": "Sunk down as flat and wide as it will go, limbs spread and pressed under, chin down, the mouth almost shut on the rim of the bell, the two eyes standing up on top, open. No mud is drawn round it",
  "alert": "Has seen you and is about to lunge: side-on, turned three-quarters toward the right of the picture, the back end sunk low and the thick hind legs bunched under it, both arms planted wide and braced in front, both eyes fixed on what is in front of it, the great mouth coming open so that half the round rim of the bell can be seen",
  "rest": "Settled in a heap, chin on its hands, both eyes drawn in and shut, the lips slack round the rim of the bell",
  "move-a": "Walking, contact pose A: side-on and facing the right of the picture. It crawls, broad and heavy. The near arm reaches far forward with the hand set down flat, the far arm trails back under the chest, the near hind leg pushes off behind. The arms are spread wide apart. The belly drags, the mouth is almost shut, and the brown rim of the bell shows between the lips.",
  "move-b": "Walking, passing pose B: the same animal a half step later, side-on and facing the right of the picture, at the same height and size. The near arm is now straight down under the shoulder, holding the front of it up, the far arm is lifted a little and swinging forward past it, and the hind legs are drawn up under it. The arms are close together, not spread apart. The belly drags, the mouth is almost shut, and the brown rim of the bell shows between the lips.",
  "attack": "The lunge landing: thrown forward to the right on both planted hands, the back legs stretched out behind, the huge mouth wide open and the whole round mouth of the bell seen inside it, dark in the middle",
  "hold": "Braced back on its haunches with its mouth wide open, the bell inside it, and its thick tongue shot straight out to the right from the dark middle of the bell, curled round at the tip, pulling. The tongue is short enough to stay well inside the cell. What it has hold of is NOT drawn",
  "death": "Dead, slumped flat on its side, the mouth fallen open with the bell still wedged in it, the tongue inside, no gore and no effects",
},
"saddled-pony": {
  "idle": "Standing quietly side-on, its near shoulder and the empty saddle turned to the viewer, the head a little down, water running from the mane, the near stirrup hanging just at the height for a foot",
  "look-round": "The same stand, the head raised a little and only the face turned to the viewer, mild and patient, the broken reins hanging from the bit",
  "alert": "About to strike: side-on and facing the right of the picture, the ears laid flat back, the neck drawn back and arched like a snake's, the head low and pointed at what is in front of it, the lips drawn up off long teeth, the front legs braced wide and the hind legs bent and bunched under it",
  "move-a": "Walking, contact pose A: side-on and facing the right of the picture. The near front leg reaches far forward and is set down, the far front leg trails back under the chest, the near hind leg pushes off behind, the far hind leg is forward under the belly. The front legs are spread wide apart. The neck is level, the saddle sits a little crooked, the short broken reins and both stirrups hang straight down.",
  "move-b": "Walking, passing pose B: the same animal a half step later, side-on and facing the right of the picture, at the same height and size. The near front leg is now straight down under the shoulder, the far front leg is lifted, bent at the knee and swinging forward past it, and the hind legs are passing each other under the belly. The front legs are close together, not spread apart. The neck is level, the saddle sits a little crooked, the short broken reins and both stirrups hang straight down.",
  "attack": "The same neck now struck out straight to the right at full reach, the jaws open on teeth too long and pointed for a pony, the weight thrown onto the front legs, the reins and stirrups swung back",
  "sweep": "Side-on, the forefeet planted and the head down low in front, both hind feet lashing out straight behind, the wet mane and both stirrups flung up",
  "death": "Dead, lying limp on its side, the saddle still girthed on it and slipped a little, no gore and no effects",
},
"the-seamstress": {
  "idle": "Standing with her weight on one hip and her head a little on one side, listening, the shears held upright and shut in her right fist in front of her chest, her left thumb laid against the flat of the blades",
  "shoulder-the-pig": "Going away bent under a load across both shoulders, her two arms up holding on to it by its ends, looking back at the viewer, the shears hanging at her belt. What she carries is NOT drawn",
  "drag-him-off": "Side-on, stooped and stepping backwards, hauling something heavy along the ground by both hands, her eyes on her hands, the shears hanging at her belt. Who she is dragging is NOT drawn",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of her, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the shut shears cocked back beside her shoulder in her RIGHT fist, the hand nearer the left edge of the picture, no higher than her head, the points toward the right, her LEFT hand out low in front of her ready to grab, about to stab",
  "move-a": WALK_A + " She walks side-on toward the right of the picture, the shut shears low at her side in her right fist, pointing ahead of her, the left arm swinging.",
  "move-b": WALK_B + " Side-on toward the right of the picture, the shut shears low at her side in her right fist, pointing ahead of her, the left arm swinging.",
  "attack": "Lunging to the right on a bent front knee, the same RIGHT fist that was cocked back in the alert now driven straight out in front at full reach at chest height, the shut points of the shears first, the left hand drawn back, the whole body behind it",
  "death": "Dead, lying limp on her side, the shears lying shut beside her open hand, no gore and no effects",
},
// THE SIX PLACES OFF THE NORTH ROAD (2026-12-23): the forest, the downs, the farms, the lake, the quarry
"fallow-doe": {
  "idle": "Standing side-on with all four feet neatly under her, the head up and turned to the viewer, ears forward, the tail held clear of the body",
  "alert": "Head thrown up high on a straight neck, both ears pricked hard at the viewer, one forefoot lifted to stamp, the black-lined tail standing up",
  "graze": "Head down cropping, the ears still turned back and listening",
  "rest": "Lying with her legs folded under her, the head up a little and the eyes nearly shut",
  "attack": "Reared up a little on her hind legs, both sharp forefeet striking down in front of her",
},
"white-doe": {
  "idle": "Standing side-on with all four feet neatly under her, the head up and turned to the viewer, ears forward, the tail held clear of the body",
  "alert": "Head thrown up high on a straight neck, both ears pricked hard at the viewer, one forefoot lifted to stamp, the black-lined tail standing up",
  "graze": "Head down cropping, the ears still turned back and listening",
  "rest": "Lying with her legs folded under her, the head up a little and the eyes nearly shut",
  "attack": "Reared up a little on her hind legs, both sharp forefeet striking down in front of her",
},
"red-squirrel": {
  "idle": "Sitting upright on its haunches, the tail laid up along its back, both hands held at its chest",
  "alert": "Head down and hind end up as if clinging on a trunk, flat and tense, the head bent back to stare at the viewer, the tail flicked out. No trunk is drawn",
  "bury": "Bent right over with its nose low and both hands patting something flat in front of it, the tail arched up behind",
  "graze": "Sitting up and turning a single nut in both hands at its mouth",
  "rest": "Curled round tight and low, asleep, its tail laid right over its face",
  "attack": "A quick bite: the body stretched out flat and forward, teeth showing, forepaws grabbing",
},
"thornback": {
  "idle": "Standing side-on, square and heavy, the head carried low, the bush rising off its back",
  "alert": "Turned to face the viewer, head down and tusks level, one forefoot planted hard ahead, about to come",
  "bristle": "Side-on with its back arched up high and its legs drawn in under it, so that the bush stands up and spreads as far as it goes, the head tucked down",
  "graze": "Snout right down, rooting, the shoulders dropped and the bush tipped forward with them",
  "rest": "Down flat on its belly asleep, legs folded out of sight, chin on the ground, eyes shut, the bush upright over it",
  "attack": "Driving forward with its snout low and hooking upward, hind legs shoving hard behind",
},
"long-hare": {
  "idle": "Standing tall and upright on its hind legs, quite still, both hands hanging loose in front of its chest, looking down at the viewer",
  "alert": "Upright and leaning forward from the hips, both ears hard up, the whole face pointed at the viewer, hands lifted a little",
  "snatch-escape": "Going away fast to the right on its hind legs, in one enormous stride, bent forward, both arms folded tight across its chest as if over something. What it holds is NOT drawn",
  "feed": "Squatting on its haunches, knees up, both hands at its mouth, eating. What it eats is NOT drawn",
  "rest": "Folded down small on its haunches with its knees up past its jaw and its ears laid flat down its back, one eye open",
  "attack": "Rocked back and kicking straight out in front with both long hind feet, the arms thrown up for balance",
},
"the-chalk-man": {
  "idle": "Standing stooped and heavy with the feet apart, both long arms hanging, the flint knuckles down by his knees, the gouged face pushed forward from under the turf",
  "rise": "Dragging himself up onto his feet: down on one knee, both flint-knuckled fists pushed down flat in front of him with all his weight on them, the great back rising, the head coming up. The hill he is climbing out of is NOT drawn",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the gouged face pushed forward, one huge flint-knuckled fist cocked back beside his shoulder, no higher than his head, the other big hand spread low in front of him, about to strike",
  "attack": "Lunging forward on a bent front knee, one huge fist driven straight out at full reach at chest height, the black flints of the knuckles first, the other arm back, the mouth slot gaping, the whole heavy body behind it",
  "sweep": "One long arm in the middle of a wide level swing across the front of him at chest height, straight from shoulder to fist, the flint knuckles leading, the great shoulders behind it",
  "death": "Dead, lying on his back in one piece, the cracks across him gaping wide, one arm flung out with the hand open, the turf crumpled under his head",
},
"slough": {
  "idle": "Sitting broad and low, propped on both elbows, the wide mouth shut, looking at nothing",
  "lurk": "Sunk down as flat and wide as it will go, limbs spread and pressed under, chin down, only the two eyes standing up on top, open. No mud is drawn round it",
  "alert": "Heaved up high on both arms, facing the viewer, both eyes turned the same way, the mouth just coming open",
  "rest": "Settled in a heap, chin on its hands, both eyes drawn in and shut",
  "attack": "Lunged forward with the huge mouth wide open, no teeth in it, both hands planted",
  "hold": "Braced back on its haunches with its mouth open and its thick tongue shot straight out in front and curled round at the tip, pulling. The tongue is short enough to stay well inside the cell. What it has hold of is NOT drawn",
  "death": "Dead, slumped flat on its side, mouth a little open, tongue inside it, no gore and no effects",
},
"heaper": {
  "idle": "Standing hunched with its knuckles on the ground, the great arms hanging straight from the shoulder",
  "pat-the-dam": "Bent forward with one flat hand out in front of it at chest height, patting, the other arm propping it up. What it pats is NOT drawn",
  "alert": "Reared up as tall as it goes, both arms a little out from its sides, the front of it turned square to the viewer",
  "attack": "Both fists brought down together in front of it, the whole back bent over the blow",
  "sweep": "Facing the viewer square, one huge arm swung flat across the front of it, the shoulders staying level and square",
  "death": "Sunk down in one low heap with its arms lying out in front of it, still one piece",
},
"under-rower": {
  "idle": "Standing slack with his arms hanging and his face turned up, as if at something passing over his head",
  "look-up": "The head bent right back and one arm beginning to rise, the fingers opening",
  "hold": "Both arms straight up over his head at full stretch, all the fingers hooked over the edge of something and gripping, the body hanging from them. What he holds is NOT drawn",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one big swollen hand drawn back beside his shoulder with the fingers spread, the other reaching low in front of him, about to throw himself forward and seize",
  "attack": "Lunging forward with both big swollen hands out to seize at full reach, the heavy body pitched after them",
  "death": "Lying on his back with his arms out wide and both hands open at last, the face turned up",
},
"candle-eater": {
  "idle": "Standing low on all fours, side-on, the blind face turned up and the nose lifted",
  "alert": "Has smelled you and is about to spring: side-on and facing the right of the picture, crouched low on all fours, both great hands planted wide in front with the claws dug in, the back hunched, the hind legs bent deep and bunched under it, the blind face thrust straight forward at what is in front of it, the mouth open and the lips drawn back",
  "dig": "Braced on its hind feet, both great hands thrown forward and raking back. What it digs is NOT drawn",
  "feed": "Sitting back on its haunches with both hands cupped to its mouth, chewing. What it eats is NOT drawn, and there is no candle, no flame and no light",
  "rest": "Curled up tight with its big hands folded over its nose",
  "move-a": "Walking, contact pose A: side-on and facing the right of the picture, low on all fours like a badger, the belly close to the ground. The near front hand reaches far forward and is set down flat, the far front hand trails back under the chest, the near hind foot pushes off behind, the far hind foot is forward under the belly. The front hands are spread wide apart",
  "move-b": "Walking, passing pose B: the same animal a half step later, side-on and facing the right of the picture, at the same height and size. The near front hand is now flat on the ground straight under the shoulder, the far front hand is lifted just clear of the ground and swinging forward past it, and the hind feet are passing each other under the belly. The front hands are close together, not spread apart",
  "attack": "Reared up on its hind legs and reaching, both great hands spread, the mouth wide open",
},
"badger": {
  "idle": "Standing low and square, the head down and swinging a little to one side, nosing",
  "alert": "Head up and drawn back into the shoulders, the hair on its back risen, facing the viewer and giving no ground",
  "feed": "Head right down, digging and eating, one forepaw scraping",
  "rest": "Asleep on its back, all four paws loose and the big claws showing",
  "attack": "A short heavy lunge, low to the ground, mouth wide open to bite at the height of an ankle",
  "hold": "Braced back on all four feet with its jaws clamped shut on something at knee height and its whole weight hanging from the grip. The leg it has hold of is NOT drawn",
},
"old-badger": {
  "idle": "Standing low and square, the head down and swinging a little to one side, nosing",
  "alert": "Head up and drawn back into the shoulders, the hair on its back risen, facing the viewer and giving no ground",
  "feed": "Head right down, digging and eating, one forepaw scraping",
  "rest": "Asleep on its back, all four paws loose and the big claws showing",
  "attack": "A short heavy lunge, low to the ground, mouth wide open to bite at the height of an ankle",
  "hold": "Braced back on all four feet with its jaws clamped shut on something at knee height and its whole weight hanging from the grip. The leg it has hold of is NOT drawn",
},
"the-tall-stag": {
  "idle": "Standing tall and side-on, the head high, looking straight at the viewer",
  "alert": "Head flung up to its full height, nostrils wide, one forefoot lifted, the whole neck swollen and dark",
  "stand-at-bay": "Turned square to face the viewer with his hindquarters crowded back under him, the head going down and the full spread of antlers coming level: nowhere left to go",
  "graze": "Neck reached down, grazing, the antlers tipped forward",
  "rest": "Lying with his legs folded under him, the great head up and heavy, the eyes half shut",
  "attack": "Driving forward head down, antlers levelled and hooking up, hind legs shoving hard behind",
},
"down-pony": {
  "idle": "Standing square and sturdy, side-on, the mane hanging over most of its face",
  "alert": "Head up and ears hard forward, looking at the viewer through its mane, weight gone back ready to turn and run",
  "rest": "Asleep on its feet, the head hanging low, one hind foot tipped, the lip loose",
  "attack": "Side-on, the forefeet planted and the head low in front, both hind feet lashing out straight behind",
},
"rabbit": {
  "idle": "Sitting up on its haunches, the ears tall, the forepaws hanging, nose lifted",
  "alert": "Crouched flat and tight with the ears laid back, wide eye on the viewer, gathered to run",
  "thump": "Standing on all fours with one long hind foot raised high behind it, about to beat the ground",
  "rest": "Settled down round like a loaf, the ears flat, the eyes half shut",
  "attack": "Up on its hind legs, scratching forward with both forepaws",
},
"buzzard": {
  "idle": "Standing hunched, wings folded, the head bent, looking straight down at the ground",
  "glide": "Soaring, broad wings held wide and a little raised, the fingers of the wingtips spread, the head bent down to look",
  "landing": "Coming down with the wings held up and back and both feet reaching for the ground",
  "attack": "Dropping feet first, talons open, wings held up in a V",
  "rest": "Hunched right down into its own feathers, shapeless, the eyes shut",
},
"the-grey-dam": {
  "idle": "Standing side-on, long and heavy, the head carried low and level, the good eye on the viewer",
  "rest": "Lying down along the ground with her chin laid flat out in front of her over her forepaws, the good eye open",
  "rise": "Getting up: the forelegs straightened and the hindquarters still down, the head already turned to the viewer",
  "alert": "Facing the viewer square, the head dropped below the shoulders, lips lifted off the teeth, every bit of her weight coming forward",
  "attack": "Coming straight in at full weight, forelegs reaching, the long jaws wide open",
},
"farm-pig": {
  "idle": "Standing side-on, long in the back, one ear flopped over its eye, the snout lifted a little",
  "look-up": "Turned to the viewer with its whole face held up, snout high, ears back, hoping",
  "graze": "Snout right down, rooting, one forefoot planted ahead",
  "rest": "Flat out on its side asleep, legs straight, the ear over its face",
  "call": "All four feet stiff, the head thrown up and the mouth wide open, squealing",
  "attack": "Head down and shoving forward hard, butting at the height of a knee",
},
"lake-duck": {
  "idle": "Sitting low as it does on water, the head sunk down between the shoulders, the eye open. No water is drawn there",
  "up": "In fast flight side-on, wings at the top of the beat, neck stretched forward",
  "landing": "Coming down on its heels, webbed feet pushed out in front, wings cupped and braking",
  "attack": "Neck stretched out low and straight, beak open, wings half lifted",
  "graze": "Tipped forward, the head and neck reaching straight down and the tail in the air",
  "rest": "Sitting with its beak laid down its own back, one eye half open",
},
"wet-pony": {
  "idle": "Standing quietly side-on, its near shoulder turned to the viewer, the head a little down, water running from the mane",
  "look-round": "The same stand, the head raised a little and only the face turned to the viewer, mild and patient",
  "alert": "Facing the viewer, the ears laid flat, the head low, the lips drawn up off long teeth",
  "attack": "Head and neck struck forward like a snake, the jaws open on teeth too long and pointed for a pony",
  "sweep": "Side-on, the forefeet planted and the head down low in front, both hind feet lashing out straight behind, the wet mane flung up",
},
"beater": {
  "idle": "Standing with the staff grounded in one hand, the other arm held out sideways, feeling for the next man in a line without looking. The next man is NOT drawn",
  "knock": "Side-on, both fists on the grip at his chest, the staff held out level in front of him to the right at chest height, its whole length showing, the far end rapped against something. The tree is NOT drawn",
  "listen": "Leaning sideways with his ear pressed flat to something upright and one hand up to hold it, stock still. The tree is NOT drawn",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the staff cocked back with both fists on the grip beside his back shoulder, its whole length lying out nearly level behind him to the left at shoulder height, about to be swung",
  "attack": "A hard level swing of the staff from the shoulder, caught in the middle of the swing: both fists on the grip, the staff out level in front of him to the right at chest height, its whole length showing, the far end leading, a long step onto a bent front knee and his whole weight going into it, teeth bared, arms staying below head height",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the whole staff lying beside him, the same length as ever, no gore and no effects",
},
"master-beater": {
  "idle": "Standing very straight, the staff grounded beside him, his head turned along a line of men, counting them under his breath. The men are NOT drawn",
  "knock": "Side-on, both fists on the grip at his chest, the staff held out level in front of him to the right at chest height, its whole length showing, the brass end rapped hard against something. The tree is NOT drawn",
  "hold-up-a-hand": "One hand held straight up flat over his head for silence, the staff still in the other, his face turned aside, listening",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the staff cocked back with both fists on the grip beside his back shoulder, its whole length lying out nearly level behind him to the left at shoulder height, the brass end farthest back, about to be swung",
  "attack": "A hard level swing of the staff from the shoulder, caught in the middle of the swing: both fists on the grip, the staff out level in front of him to the right at chest height, its whole length showing, the brass end leading, a long step onto a bent front knee and his whole weight going into it, teeth bared, arms staying below head height",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the whole staff lying beside him, the same length as ever, no gore and no effects",
},
"netman": {
  "idle": "Sitting on his heels, the net gathered over one arm, looking steadily at a gap far off to one side",
  "mend-the-net": "Sitting on his heels with a fold of the net pulled tight across his knees, a flat wooden needle in his fingers, his head bent close to it",
  "throw-the-net": "Up on his feet with one great swing of both arms, the net just leaving his hands and opening in front of him, small, no wider than he is tall, all of it inside the cell",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the bunched net cocked back in both fists beside his back hip, the lead weights hanging from it, about to be swung",
  "attack": "Lunging forward on a bent front knee, the bunched net swung hard across in front of him in both hands at full reach, the lead weights first",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the net heaped beside him, no gore and no effects",
},
"the-huntsman": {
  "idle": "Standing long and easy, one hand on the strap of his horn, his head bent to look at the ground in front of him",
  "read-the-print": "Down on one knee, two fingers pressed lightly to the ground, his face lifted to look away along the line of a track. The print is NOT drawn",
  "blow-the-horn": "Standing with his head back and the horn at his mouth in one hand, the other hand resting on the hilt at his belt",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the short sword cocked back low beside his back hip, point forward, the free hand held out flat in front of him, about to thrust",
  "attack": "A long low stride, the short sword driven forward and up underhand at full reach, the free hand flat out in front",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the short sword beside him, no gore and no effects",
},
"mound-keeper": {
  "idle": "Standing very straight, his arms a little out from his sides and the hands half closed round nothing",
  "lie-in-state": "Lying flat on his back, straight as a plank, heels together, both hands arranged on his chest as if round the grip of something. What they hold is NOT drawn",
  "rise": "Getting up onto his feet from the ground: one foot planted, the other knee still down, the back quite straight, both arms a little out from his sides, the head turned to the viewer",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, both empty fists locked together and cocked back beside his back shoulder, about to swing them round together",
  "attack": "A hard level swing of both locked fists from the shoulder, caught in the middle of the swing: the empty fists held together and coming round fast at chest height at full reach, a long step onto a bent front knee and his whole weight going into it",
  "death": "Dead, lying limp on his back, no longer straight, one arm flung out, no gore and no effects",
},
"black-mound-keeper": {
  "idle": "Standing very straight, his arms a little out from his sides and the hands half closed round nothing",
  "lie-in-state": "Lying flat on his back, straight as a plank, heels together, both hands arranged on his chest as if round the grip of something. What they hold is NOT drawn",
  "rise": "Getting up onto his feet from the ground: one foot planted, the other knee still down, the back quite straight, both arms a little out from his sides, the head turned to the viewer",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, both empty fists locked together and cocked back beside his back shoulder, about to swing them round together",
  "attack": "A hard level swing of both locked fists from the shoulder, caught in the middle of the swing: the empty fists held together and coming round fast at chest height at full reach, a long step onto a bent front knee and his whole weight going into it",
  "death": "Dead, lying limp on his back, no longer straight, one arm flung out, no gore and no effects",
},
"hauler": {
  "idle": "Standing with his weight forward and his arms hanging, his head down, waiting for the word",
  "carry-the-block": "Carrying one rough squared block of grey stone, as wide as his chest, hugged against his belly in both arms with the hands locked under it, the knees bent and the back leaning away from the weight of it, one heavy bare foot ahead of the other, his head down over the top of it. The block IS drawn, whole",
  "show-the-palms": "Standing with both hands turned up in front of him, looking down at his clean palms",
  "alert": "Has seen you and decided about it: a crouched fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, his RIGHT fist, the one nearer the left edge of the picture, cocked back beside his right shoulder, no higher than his head, his LEFT hand empty and spread low in front of him, about to punch with the right",
  "attack": "Lunging forward on a bent front knee, the same RIGHT fist that was cocked back in the alert now driven straight out in front of him at full reach at chest height, the right shoulder come forward behind it, his LEFT fist pulled in at his ribs, the whole weight of the body behind it",
  "death": "Dead, lying limp on his face, one arm under him, no gore and no effects",
},
"head-hauler": {
  "idle": "Standing at the front of nobody, leaning a little, one hand up feeling for the small knife at his neck",
  "carry-the-block": "Carrying one rough squared block of grey stone, as wide as his chest, hugged against his belly in both arms with the hands locked under it, the knees bent and the back leaning away from the weight of it, one heavy bare foot ahead of the other, his head down over the top of it. The block IS drawn, whole",
  "cut-himself-out": "Cutting himself out of his harness: standing, one fist pulling the thick shoulder strap out tight in front of his chest, the small knife in the other fist sawing through that strap close beside it, the strap half cut, his head bent down to watch the blade",
  "alert": "Has seen you and decided about it: a crouched fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one huge fist cocked back beside his shoulder, no higher than his head, the other big empty hand spread low in front of him, about to strike",
  "attack": "Lunging forward on a bent front knee, one huge fist driven straight out at full reach at chest height, the other fist pulled in at his ribs, the whole weight of the body behind it",
  "death": "Dead, lying limp on his face, one arm under him, no gore and no effects",
},
"bench-man": {
  "idle": "Squatting on his heels, forearms on his knees, looking straight down past his own toes. The edge is NOT drawn. One stone the size of a loaf hangs in his hand",
  "choose-a-stone": "Squatting, turned to one side, one stone the size of a loaf weighed up and down in his hand",
  "let-it-go": "Squatting, leaning out with both arms straight in front of him and the hands just opened, a stone the size of a loaf falling a hand's breadth below them",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, a stone the size of a loaf cocked back beside his right ear in his RIGHT hand, the one nearer the left edge of the picture, his LEFT hand empty and held out in front of him, about to smash it down",
  "attack": "Lunging forward on a bent front knee, the rough stone still in the same RIGHT hand and smashed down in front of him at full reach, his LEFT hand empty and pulled back, the whole body thrown after it",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the stone beside him, no gore and no effects",
},
"the-stander": {
  "idle": "Pretending to be a stone: standing bolt upright and narrow, both legs together, the wings clamped to its sides, the neck straight up and the long beak pointing straight up at the top of the cell, eye half shut",
  "come-down": "The same upright body, the neck just beginning to fold and the beak come down level, the head turned to look at the viewer with one dark eye",
  "alert": "Side-on and coiled to strike: body leaning a little forward over bent legs, the neck drawn right back into a tight S, the beak level and aimed out to the right",
  "attack": "The beak driven down and out to the right at the full reach of the neck, the neck one straight line, the body tipped after it, both feet planted",
  "sweep": "Balanced on one leg, the other leg kicked out straight in front to the right at the height of its belly, toes spread, the wings still shut",
  "death": "Dead, lying on its side at full length, the neck stretched out along the ground, the legs together, no gore and no effects",
},
"the-waller": {
  "idle": "Standing square and heavy, both thumbs in his belt either side of the hammer, looking the viewer up and down as if for size",
  "weigh-a-stone": "Standing, one rough flat grey stone as big as a loaf held in front of his belly in both hands, turning it over, his head bent to look at the underneath of it. The stone IS drawn, whole. The hammer is through his belt",
  "whistle": "Side-on, head up, two fingers of his LEFT hand in his mouth, whistling hard, the cheeks full, the hammer hanging at his side in his RIGHT hand",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the long hammer in his RIGHT hand, the one nearer the left edge of the picture, cocked back beside his right shoulder with the head of it no higher than his own head, his LEFT hand empty and held out low in front of him, about to swing",
  "attack": "Lunging forward on a bent front knee, the long hammer still in the same RIGHT hand and swung round level in front of him at full reach at chest height, his LEFT hand empty and pulled back, his whole weight behind it",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the hammer on the ground beside his open hand, no gore and no effects",
},
"lace-picker": {
  "idle": "The long body lying in one low loose S, the front third raised, the flat face turned to the viewer, both thin arms held up in front of its chest with the long fingers spread and bent",
  "untie": "Side-on, the front of the body bent low, both hands together close in front of its face, all the long fingers crossed and busy at something small, the face pushed close to watch them. What it works at is NOT drawn",
  "come-up": "Rearing straight up on the thick coil of its own body, as tall as it ever gets, both thin arms reaching up and out to the right with every finger spread, the wide mouth just open",
  "alert": "Side-on and coiled to strike: the back of the body gathered in one thick S, the front drawn back over it, the flat head low and aimed out to the right, both arms folded in tight with the fingers hooked",
  "move-a": "Dragging itself along the ground toward the right of the picture, side-on, no legs. THE REACH: both arms stretched straight out in front of the face, side by side, both hands flat on the ground at the right end of the picture, palms down, every long finger pointing right. The flat face is low between the arms. The body lies long and low behind it, almost straight",
  "move-b": "The same drag, one moment later, side-on toward the right of the picture. THE PULL: both hands are still flat on the ground side by side, palms down, every long finger pointing right, but now they are directly under the chin, because the body has come up to them. Both arms are bent, with the elbows sticking up. The body behind is bunched into one low hump. The same length and thickness of body",
  "attack": "Launched out to the right at full reach, the body one long line from the coil at the back, both arms thrown forward with the long fingers closing, the wide mouth open",
  "death": "Dead, lying at full length in one slack curve, its pale belly half turned up, both arms loose on the ground with the fingers open, no gore and no effects",
},
"the-ploughwoman": {
  "idle": "Standing with her feet well apart and her arms hanging, patient, a little bent forward as if there were still a weight behind her, looking at the viewer with a broad smile",
  "talk": "Facing the viewer, one big hand held out flat to the side counting along a row of people who are not there, the other thumb pointing at herself",
  "tie-the-shell": "Down on one knee, side-on, both hands held up close together at the height of her chin, tying something very small to a string. The string and the shell are NOT drawn",
  "comb-the-heap": "Side-on, leaning in, a long four-tined fork held in both hands and drawn downward in front of her, the tines at the height of her knee. The fork IS drawn, whole. The heap is NOT drawn",
  "ease-the-shoulders": "Standing, each hand on the opposite shoulder, elbows forward, her head tipped back and her eyes shut, working the ache out",
  "darn-the-strap": "Sitting on her own chair, both boots flat on the ground, one wide padded leather strap across her knees, held in one hand while the other draws a needle up from it. The chair and the strap ARE drawn, whole",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-goat-wife": {
  "idle": "Standing square with her sleeves rolled, wiping both hands down her apron, looking at the viewer with her chin up",
  "talk": "Facing the viewer, one palm held up flat to stop them, the other hand pointing back over her own shoulder",
  "turn-a-cheese": "Side-on, both arms out at chest height, turning one round white cheese as big as a loaf between her two flat hands. The cheese IS drawn, and the shelf is NOT",
  "milk": "Sitting forward on her own stool, knees apart, both hands out in front of her at knee height, closed and working, her cheek turned as if laid against something. The stool IS drawn, whole, under her. The goat and the pail are NOT drawn",
  "taste": "Standing, a small knife in one hand, a sliver of cheese at her lips in the other, her eyes shut, judging it",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-goatherd": {
  "idle": "Standing easily with his weight on one leg and both hands round the top of his crook, looking a long way off over the viewer's head",
  "talk": "Facing the viewer, the crook in the bend of one arm, holding the other hand out low, palm down, showing how high something small stands",
  "blow-the-horn": "Side-on, head back, blowing a curved goat's horn held up to his mouth in one hand, the crook upright in the other",
  "throw-a-pebble": "Side-on, one arm swung forward and up after tossing a small stone underhand, the hand open, the crook held out behind him for balance. The stone is NOT drawn",
  "work-the-loom": "Sitting upright on his own stool, both boots flat on the ground, both arms reached out in front at chest height, hands apart, working a loom. The stool IS drawn, whole, under him. The loom is NOT drawn, and the crook is not in this cell",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-quarry-master": {
  "idle": "Standing heavily with the long bar grounded beside him in one fist and the folding rule in the other hand, considering the viewer's height and breadth",
  "sight-along-the-wall": "Side-on, bent a little forward with one eye shut, the rule held out straight at arm's length to look along it, the bar in the crook of his other arm. The wall is NOT drawn",
  "rise": "Coming up off one knee, one great hand pushed down flat on his thigh, the bar planted in front of him to lift himself by, dust running off his shoulders",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the iron bar cocked back in both hands beside his back hip, level and whole, the front hand on its middle and the back hand near its back end, both elbows bent, the front end pointing to the right, about to be rammed out",
  "attack": "One heavy step forward, the same plain straight iron bar at the same whole length driven straight out to the right in both hands, level at chest height, the front hand still on its middle and the back hand still near its back end, both arms now stretched out in front of him, the whole heavy body behind it",
  "death": "Dead, lying limp on his back, one knee fallen sideways, the bar beside him, no gore and no effects",
},
"the-old-farmer": {
  "idle": "Standing bow-legged and solid, thumbs in the armholes of his outer waistcoat, looking straight at the viewer with the whole of his attention",
  "talk": "Facing the viewer, one thick finger held up, the other hand wiping something out with his sleeve",
  "brush-a-pig": "Bent forward from the waist, both boots flat on the ground, one hand braced on his own knee, a stiff brush in the other hand scrubbing at something just below. The pig is NOT drawn",
  "count-the-jaws": "Side-on, one arm out at chest height with the finger pointing, counting along a row. What he counts is NOT drawn",
  "shake-the-blanket": "Both arms thrown up and out in front of him, a thick blanket snapped out flat from his two fists, all of it inside the cell",
  "sit-at-the-table": "Sitting upright on his own chair, facing the viewer, both boots flat on the ground, one hand laid on each of his own knees, looking down an empty length of something in front of him. The chair IS drawn, whole, under him",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-weaver": {
  "idle": "Standing narrow and straight, hands folded in front of her, her eyes on what the viewer is wearing",
  "talk": "One arm reached out toward the viewer, finger and thumb closed lightly together as if on the edge of a sleeve, her head bent to look at it",
  "cut-the-nettles": "Bent forward, one bare arm gathering a bunch of something tall in against her, a small sickle in the other hand drawn through it low down. The nettles are NOT drawn",
  "work-the-loom": "Sitting on her own stool with her back three-quarters to the viewer, both hands held out level in front of her throwing something from one to the other, one foot pressed down. The stool IS drawn, whole, under her. The loom is NOT drawn",
  "set-out-acorns": "Crouched on her heels, reaching out and down to put one acorn in place with finger and thumb, more in the palm of the other hand",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-young-farmer": {
  "idle": "Standing with his arms held a little away from his sides, his face turned off past the viewer toward something behind",
  "talk": "Half turned to the viewer, one burnt hand held up flat at the height of his waist, showing how high something was",
  "fill-the-bucket": "Bent forward pouring from one wooden bucket held in both hands, carefully, though there is no need. What he pours into is NOT drawn",
  "up-the-ladder": "Standing on both feet, flat on the ground, one arm reached straight up above his head to pick something, his face turned up to it, a basket hung on the other arm. The tree is NOT drawn",
  "change-the-flowers": "Down on one knee, a small bunch of plain field flowers in one hand, the other hand out low, smoothing water with its fingers. The trough is NOT drawn",
  "watch-the-window": "Sitting forward on his own chair, both boots flat on the ground, his elbows on his knees and his chin on his joined fists, staring straight out ahead. The chair IS drawn, whole, under him",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-widow": {
  "idle": "Standing small and straight with her feet apart, one hand resting on the billhook at her belt, watching the viewer",
  "talk": "Facing the viewer, one hand holding up the horn on its cord, the other pointing away to one side",
  "pick-the-grubs": "Bent over from the waist, picking something tiny off at knee height with finger and thumb, a small jar held in the other hand. The plants are NOT drawn",
  "set-the-pans": "Stooping to put a wide shallow pan down on the ground with both hands, exactly, her head on one side to see that it is straight",
  "grind-the-billhook": "Standing upright on both feet, the billhook held out flat in front of her in one hand, the thumb of the other hand trying along its edge, her head bent to it",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-smith": {
  "idle": "Standing big and quiet with his arms hanging and his hands open",
  "talk": "Facing the viewer, leaning down a little, one hand held out low and flat as if to keep the noise down",
  "turn-a-shoe": "Side-on, one arm out holding a horseshoe in a pair of tongs, the other arm raised with a short hammer, about to strike. The anvil is NOT drawn",
  "oil-the-tongs": "Standing with a long pair of tongs held across him in one hand, drawing a rag slowly down it with the other",
  "stand-cap-in-hand": "Standing with his feet together, his round leather cap held in both hands in front of him, his head bowed, touching nothing",
  "hold-the-tray": "Holding a shallow wooden tray out level toward the viewer on both hands, nails and hinges on it and one bent spoon",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-baker": {
  "idle": "Standing with floury hands on her hips and her shoulders round, her head tilted, tired and pleased",
  "talk": "Grinning at the viewer with one hand held up, showing her broad thumb",
  "work-the-peel": "Side-on, leaning far forward with both arms out, sliding a long flat wooden shovel in front of her at waist height, drawn short so that it fits. The oven is NOT drawn",
  "sit-shoes-off": "Sitting on her own low stool with her bare feet stretched out in front of her, her shoes held by the heels in one hand on her knee, eating a crust held in the other. The stool IS drawn, whole, under her",
  "sell-the-loaves": "Standing with a round loaf held out to the viewer in one hand and two more in the crook of the other arm. The trestle and the cloth are NOT drawn",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-tanner": {
  "idle": "Standing tall and stooped with her brown arms folded, her weight on one leg",
  "talk": "Facing the viewer, one brown hand held out flat with the palm up, her head a little turned away",
  "turn-the-pit": "Side-on, leaning hard with both hands on a long pole that slants down in front of her, drawn short so that it fits. The pit and the hides are NOT drawn",
  "scrape-her-arms": "Sitting on her own low stool, both feet flat on the ground, one arm held out straight across her knees, drawing the back of a short knife down it with the other hand. The stool IS drawn, whole, under her",
  "show-the-leather": "Standing with a thick roll of leather over one shoulder, holding the loose corner of it out to the viewer with the other hand",
  "sit-with-a-mug": "Sitting on the same stool, both feet flat on the ground, her elbows on her knees and a mug held between both hands. The stool IS drawn, whole, under her",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-carter": {
  "idle": "Standing round and easy with his thumbs in his belt, leaning to look past the viewer",
  "talk": "Facing the viewer, laughing, one hand jerked back over his shoulder with the thumb out",
  "mend-the-axle": "Lying on his back with his knees up, both arms raised, turning something above his chest with a big wooden mallet in one hand. The cart is NOT drawn",
  "punch-the-strap": "Sitting on his own low stool, both boots flat on the ground, a wide leather strap across his knees, one hand holding an awl upright on it and the other raised with a small mallet. The stool IS drawn, whole, under him",
  "ask-the-trestles": "Leaning forward with both hands out in front of him, as wide apart as a box, asking how big it is",
  "lay-out-the-road": "Sitting bent forward on the same stool, both boots flat on the ground, three crusts of bread set in a row along his thigh, putting down the last of the row with finger and thumb, more crusts in the other hand. The stool IS drawn, whole, under him",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-lamplighter": {
  "idle": "Standing tall and tidy with his hands clasped behind him, gazing at a point a little above the viewer's head",
  "talk": "Facing the viewer, one long hand up with the fingers spread, counting something off, his eyes still a little too high",
  "trim-the-wick": "Bent over close, a pair of very small scissors in one hand, the end of a wick held up between finger and thumb of the other. The lamp is NOT drawn",
  "up-the-ladder": "Standing on both feet, flat on the ground, one arm reached straight up to open something small above his head, his face turned up to it, a small oil can with a thin spout held in the other hand. The post and the lamp are NOT drawn",
  "prop-the-flower": "Stooped, both hands cupped upright round something tall and thin, just letting go of it to see if it will stand. The flower is NOT drawn",
  "ask-after-lamps": "Bending politely toward the viewer from the waist, one hand on his chest and the other held out open",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-boat-keeper": {
  "idle": "Standing tall and square with her feet wide apart as if the ground might move, her long arms folded",
  "talk": "Her body to the viewer and her face turned away to one side, looking off a long way, one hand held up with four fingers spread",
  "splice-a-rope": "Sitting on her own low stool, both boots flat on the ground, her head bent over her own two empty hands in her lap, the thumbs working one past the other. The stool IS drawn, whole, under her. What she works at is NOT drawn",
  "scrape-an-oar": "Sitting bent forward on the same stool, an oar laid slanting across her knees and drawn short so that it fits, dragging a scraper toward her along it, her face lifted from it to look up. The stool IS drawn, whole, under her",
  "look-out-over-it": "Standing on her toes with one hand flat over her brow, leaning out, looking for something very far off",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-islander": {
  "idle": "Standing with a pair of old garden shears hanging in one hand, the other hand half lifted, his mouth a little open, not sure how to begin",
  "talk": "Facing the viewer, one hand out and patting the air, getting a few words out one at a time",
  "weed-one-row": "Down on both knees, bent forward, pulling something up with one hand, the other hand flat to the ground. The plants are NOT drawn",
  "scrub-the-step": "Down on both knees with a wooden scrubbing brush pushed out in front of him in both hands. The step and the bucket are NOT drawn",
  "sit-with-room": "Sitting well over to one end of a short bench, both feet flat on the ground, his hands on his knees and the other half of the seat left empty beside him, looking straight ahead. The bench IS drawn, whole, under him. Nobody else is drawn",
  "sit-at-supper": "Sitting upright on his own chair, both feet flat on the ground, a spoon in one hand and a bowl held in the other, not eating, looking across at a place in front of him where nobody is. The chair IS drawn, whole, under him",
  "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody",
},
"the-letter-cutter": {
  "idle": "Standing still and upright on both feet, the mallet hanging in one hand and the chisel held loose in the other, her head bent a little to one side as if she were reading something",
  "talk": "Facing the viewer, the chisel held up like a pencil in one hand, asking something and waiting for the answer",
  "cut-the-letters": "Down on both knees, her back bent, the chisel held slanting in front of her in one hand and the mallet drawn a little way back in the other, her head close over the point of the chisel. The stone is NOT drawn",
  "clean-the-letters": "Standing bent forward from the waist, both feet flat on the ground, picking at something at the height of her chest with a small bent pin held in finger and thumb, the other hand open and cupped under it, the mallet and the chisel pushed through her apron string. The stone is NOT drawn",
  "look-at-you": "Turned square to the viewer with her chin up, the mallet and the chisel both lowered, looking straight out, carefully, the way you would read a word",
  "turn-the-back": "Standing with the back turned square to the viewer, the apron strings tied behind her, the mallet hanging in one hand, the head not looking round",
},
"the-ginger-cat": {
  "idle": "Standing square, thick-necked, looking at the viewer as if the viewer were late",
  "lie-in-the-sun": "Fast asleep on flat ground, flopped over on his side, his head down and both eyes shut, all four legs stretched out loose in front of him. His head, his body, every leg and his tail all rest at one level along the bottom, and NOTHING hangs down below his belly",
  "wait": "Sitting upright with his feet together and his tail round them, looking up at the same spot, being no trouble",
  "hunt": "Flat to the ground, chin down, haunches bunched, only the end of the tail curled up",
  "keep-dry": "Sitting with his back square to the viewer, wide and round, the ears just turned",
  "arch": "Up on his toes sideways to the viewer, back arched high, every hair and the tail on end, mouth open to hiss",
},
"the-tabby": {
  "idle": "Standing thin and sharp, one forepaw just lifted, looking hard at the viewer",
  "lie-in-the-sun": "Curled up in a tight round ball, asleep, with the claws of one forepaw out",
  "wait": "Sitting very neat and narrow, looking up at a door. The door is NOT drawn",
  "hunt": "Crouched on all fours, nose out, staring at one low point just ahead without moving",
  "keep-dry": "Lying folded up small with her feet under her, exactly square, eyes half shut",
  "arch": "Up on her toes sideways to the viewer, back arched high, every hair and the tail on end, mouth open and complaining",
},
"the-white-cat": {
  "idle": "Standing calm and a little stiff, looking up at the viewer's face",
  "lie-in-the-sun": "Asleep sitting up, the head nodded forward, quite undisturbed",
  "wait": "Sitting with her head tipped right back, looking straight up at something high above her",
  "hunt": "Sitting up plain and square, one forepaw pressed down flat on something small. What she has caught is NOT drawn",
  "keep-dry": "Sitting very narrow and still with all her feet together, as if between two things she is careful not to touch",
  "arch": "Standing high on her toes, tail up, looking round the wrong way to see what the matter was",
},
"reiver": {
  "idle": "Crouched low with one knee nearly on the ground, one finger held up wet to feel the wind, listening",
  "shoulder-the-pig": "Going away bent under a load across both shoulders, his two arms up holding on to it by its ends, looking back at the viewer. What he carries is NOT drawn",
  "drag-him-off": "Side-on, stooped and stepping backwards, hauling something heavy along the ground by both hands, his eyes on his hands. Who he is dragging is NOT drawn",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the short bent blade cocked back beside his shoulder in one hand, no higher than his head, the other hand out low in front of him ready to grab, about to slash",
  "attack": "Lunging forward on a bent front knee, the short bent blade slashed down across in front of him at full reach, the other hand out to grab, the whole body behind it",
  "death": "Dead, lying limp on his side, the cap still strapped on, no gore and no effects",
},
"straw-man": {
  "idle": "Standing up by itself, arms hanging too long, the head sagged over on one shoulder, straw sticking out of both cuffs",
  "keep-the-post": "Hanging on its own post, facing the viewer square, both arms straight out to the sides along the crosspiece, the straw at the ankles dangling clear of the ground, head down on its chest. The post and its crosspiece ARE drawn, whole, behind it",
  "alert": "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the sacking face lifted, its RIGHT arm, the one nearer the left edge of the picture, cocked back behind it with the thorn twigs sticking out of the cuff, its LEFT arm hanging low in front, about to flail",
  "move-a": WALK_A + " It walks side-on toward the right of the picture, the straw at the front ankle set down where a heel would be, both long arms swinging loose, the sack head lolling.",
  "move-b": WALK_B + " Side-on toward the right of the picture, the lifted leg bent at the knee with the straw hanging from its ankle, both long arms swinging loose, the sack head lolling.",
  "attack": "The same RIGHT arm that was cocked back in the alert now come round in front at full reach like a flail, the bunch of thorn twigs sticking out of its cuff, the LEFT arm hanging back",
  "hold": "Both arms wrapped tight round something at chest height and the whole body fallen in against it, the sacking face laid over the top. Who it has hold of is NOT drawn",
  "death": "Fallen flat and empty: the coat burst open along its wrong buttons, the straw spilt out in a low heap, the sacking face lying on it",
},
// Unthank (2026-12-22)
"the-reeve": {
 "idle": "Standing square and upright, one hand on the ring of keys at her belt, the head bent a little to look at the viewer's boots",
 "talk": "Facing the viewer, the chin up, one hand turned palm up and out, asking something and waiting for the answer",
 "write": "Sitting on her own chair, both boots flat on the ground and her back upright, a big open book resting on her knees, one hand flat on the page and a pen held still in the other, reading over what she has written. The chair IS drawn, whole, under her",
 "pin-the-notice": "Reaching up with both hands at head height, thumbs pressed forward, squaring the corners of a paper on a post. The post and the paper are NOT drawn",
 "sit-with-a-mug": "Sitting on the same chair, both boots flat on the ground and her knees together, a full mug held in both hands in her lap, looking away and not drinking. The chair IS drawn, whole, under her",
 "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody"
},
"the-skinner": {
 "idle": "Standing stooped, long arms hanging, his head on one side, looking the viewer up and down",
 "talk": "Facing the viewer, one stained hand held up with finger and thumb a little apart, showing the size of something",
 "scrape-the-hide": "Leaning forward side-on with both arms out straight, dragging a two-handled scraping blade downward in a long stroke. The hide and its frame are NOT drawn",
 "choose-a-knife": "One arm reached up to shoulder height with an open hand, a short knife held up before his face in the other hand, turning it to the light. The wall is NOT drawn",
 "sell-the-wire": "Standing upright, one small grey pelt held up by the scruff in one hand at the height of his chest, the edge of it rubbed between finger and thumb of the other hand, his head on one side, deciding what it is worth",
 "sit-with-a-mug": "Sitting hunched and alone on his own chair, both boots flat on the ground, his long knees up, his elbows on his thighs and one mug held in one hand. The chair IS drawn, whole, under him",
 "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody"
},
"the-bonesetter": {
 "idle": "Standing neat and square with his thick forearms folded, his head tipped, looking at how the viewer stands",
 "talk": "Facing the viewer, one finger pointing down at the viewer's knee, the other hand on his own hip",
 "kneel-in-the-beds": "Down on both knees, bent forward, picking at something small near the ground with finger and thumb. The plants and the bed are NOT drawn",
 "wipe-the-table": "Standing upright, a broad leather strap with a buckle hanging from one hand held up at shoulder height, a folded cloth in the other hand wiping down the length of it",
 "look-down-a-throat": "Leaning in with both hands raised at head height as if holding a jaw open, his own head turned to look in. The other person is NOT drawn",
 "feel-a-wrist": "Sitting forward on his own chair, both boots flat on the ground, one hand held out low and cupped, the thumb pressing along something in it, his eyes elsewhere, listening. The chair IS drawn, whole, under him. The other person is NOT drawn",
 "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody"
},
"the-alewife": {
 "idle": "Standing broad and quick, both hands on her hips, elbows out, already looking the viewer over",
 "talk": "Facing the viewer, the long spoon shaken at them in one hand, the other hand on her hip",
 "taste-the-pot": "Bent a little forward with the long spoon raised to her lips in one hand, the other hand out low over a pot. The pot is NOT drawn",
 "ladle-it-out": "One arm reaching down and forward with the long spoon dipped, the other hand holding out a small bowl toward the viewer. The pot is NOT drawn",
 "turn-the-fish": "Side-on, up on her toes, both arms reached above her head, turning something hung high on a wall. The wall and the fish are NOT drawn",
 "turn-the-back": "Standing with the back turned square to the viewer, shoulders set, the head not looking round: having nothing to do with somebody"
},
"the-old-drover": {
 "idle": "Standing bent with both hands on his stick, looking out from under the hat, his lips moving, counting",
 "talk": "Leaning on the stick with one hand, the other arm swept out sideways, showing how far something stretched",
 "sit-hat-down": "Sitting slumped on his own stool with his legs out straight and his ankles crossed, his arms folded over his stick, the hat tipped right down over his face, asleep or nearly. The stool IS drawn, whole, under him",
 "lean-and-watch": "Side-on, both hands folded on the top of his stick and his weight on it, one foot crossed over the other, looking far away",
 "tell-him-wrong": "Sitting forward on the same stool, both boots flat on the ground, one finger jabbing down into his other open palm, the stick propped in the crook of his arm. The stool IS drawn, whole, under him",
 "turn-the-harmonica": "Sitting bent over on the same stool with his elbows on his knees, the stick in the crook of his arm, a small harmonica held in the fingertips of both hands, turning it over and looking at it. The stool IS drawn, whole, under him",
 "play": "Sitting upright on the same stool, both boots flat on the ground, the stick in the crook of his arm, the harmonica at his mouth with both hands cupped round it, elbows out, his head bent to it. The stool IS drawn, whole, under him"
},
"the-wright": {
 "idle": "Standing with her weight on one leg, a short squared length of timber held up beside her ear in one hand, rapping it with the knuckles of the other, her head turned to listen to it",
 "talk": "Facing the viewer, both hands held up flat and a long way apart, showing the length of a timber",
 "pace-it-out": "In the middle of one very long measured stride, looking straight down at her feet and frowning, one hand out flat for balance",
 "bend-to-the-model": "Standing with her head bent close over one small wooden span of a model bridge, as long as her forearm, held up in front of her on one palm, drawing a tiny pin out of it with finger and thumb of the other hand",
 "peg-the-trestle": "Crouched on her heels, one hand holding a wooden peg low in front of her and the heel of the other hand knocking it in. The trestle is NOT drawn",
 "swing-the-mallet": "Seen from behind and to one side, a heavy wooden mallet raised in both hands over her shoulder, all her mind on the work, not looking round",
 "draw-in-the-ale": "Sitting on her own chair, both boots flat on the ground, a short piece of wooden board laid flat across her knees and steadied with one hand, one fingertip of the other hand drawing a line on it, her head bent to it. The chair IS drawn, whole, under her"
},
"the-grey-dog": {
 "idle": "Standing side-on, four square, head level, ears up",
 "lie-and-watch": "Lying flat on its belly with its chin down on its forepaws, eyes open and both ears standing up",
 "look-up": "Lying on its belly with the head lifted high and turned away to look far off, ears hard forward",
 "sit": "Sitting upright on its haunches, front legs straight, mouth a little open",
 "bark": "Standing braced with the front feet wide and the head thrown up, jaws open in a bark, hackles raised",
 "rest": "Curled up asleep on its side, nose under its tail, eyes closed"
},
"the-black-dog": {
 "idle": "Standing side-on, light on its feet, head up, the tail out level",
 "lie-and-watch": "Lying on its belly with the head up and the forepaws crossed, looking at the viewer",
 "nose-the-hand": "Standing with the neck stretched forward and up and its nose pushed out into somebody's hand, tail low and moving. The hand is NOT drawn",
 "sit": "Sitting upright on its haunches with its head tipped hard to one side, looking up",
 "bark": "Crouched low in front with the hindquarters up, the head forward, jaws open in a bark, hackles raised",
 "rest": "Stretched out asleep flat on its side, legs loose, eyes closed"
},
// THE NORTH ROAD AND GODLEAVE (2026-12-22): what each does is gaze.ts, tollmen.ts, goodleave.ts.
"gaze-hound": {
  idle: "Standing easy, side-on, the head carried high on a long neck, the tail hanging low",
  watch: "Side-on and checked in mid-step with one forefoot lifted, the body pointing across the picture and only the head turned to look straight at the viewer, mouth shut, perfectly steady: circling somebody and not taking its eyes off them",
  alert: "Turned to face the viewer, the head dropped level with the shoulders, the long back arched and the hindquarters gathered under it, about to run",
  attack: "At full stretch off the ground, forelegs reaching, the long jaws open in the bite",
},
"the-pale-courser": {
  idle: "Standing square on all four feet, tall, side-on, the head carried high and level, not a foot out of place",
  watch: "Standing on all four feet as still as a carving, the whole body side-on and the head low and level, turned to the viewer: nothing about it moves but the pale eyes",
  alert: "Turned to face the viewer, the head dropped level with the scarred chest, the long back arched and the hindquarters gathered under it, about to run",
  attack: "At full stretch off the ground, forelegs reaching, the long jaws open in the bite",
},
"hookman": {
  idle: "Standing with his weight on one leg, both hands on the pole, the hook held low in front of him near the ground",
  "look-down-the-road": "Standing with the pole slanting back over his shoulder in one hand, the other hand up to shade his eyes, leaning out sideways to look far off past the viewer for somebody",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the pole cocked back in both hands beside his back hip, level, the iron hook pointing forward, about to be driven out",
  "take-hold": "Leaning hard back on his heels, both arms straight, hauling on the pole with the hook at the far end of it caught fast in something and pulled tight. The thing the hook has hold of is NOT drawn",
  attack: "Lunging forward on a bent front knee, both hands driving the pole out in front of him at chest height, the iron hook first, the whole body behind it",
},
"the-old-hookman": {
  idle: "Standing bent, leaning on the slanting pole with both hands high on it and his cheek near it, in no hurry at all",
  watch: "Stooped forward with the pole trailing low in one hand and his head hung down, looking at the ground just in front of the viewer, at the viewer's feet, and working the fingers of the other hand",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the old back bent, the pole cocked back in both hands beside his back hip, level, the iron hook pointing forward, about to be driven out",
  "take-hold": "Standing braced and leaning far back, both heels dug in and both arms straight, drawing in the pole with the hook at the far end of it caught fast in something and pulled tight. The thing the hook has hold of is NOT drawn",
  attack: "Lunging low on a bent front knee, both hands driving the pole out at the height of a man's shins, the bright hook first, the whole body bent over it",
},
"the-bridge-holder": {
  idle: "Standing square and planted with both feet wide, the pole upright beside him, one fist on the front band, plain end on the ground and hook end up level with the top of his hood, as if he had been built there",
  "ask-the-toll": "The pole held out level in one fist by the front band like a bar across a way, hook end to the right and plain end to the left, the other arm out toward the viewer with one thick finger pointing at the viewer's belongings",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one fist on each band, the pole cocked back level along his side so that the back fist is behind his hip and the front fist is against his belly, the hook end pointing forward to the right, about to be rammed out",
  attack: "Ramming the pole forward in a long deep lunge to the right, the front knee bent hard and the back leg straight out behind, the body pitched low and forward over the front knee, one fist on each band, the pole dead level at chest height and rammed forward so that the front arm is straight out and the back fist is against his ribs, the hook end first",
  sweep: "Chopping the pole down, a different blow from cell 6: standing tall on spread legs, one fist on each band, the pole slanting steeply down across the front of him from left to right, the back fist up beside his shoulder and the front fist down at his belt, the hook end low in front of him to the right at the height of his knees and still coming down, the coats swinging with it",
},
"lodger": {
  idle: "Standing with his feet together and his hands held a little out in front of him, his head on one side, as if he had just got up and did not know the room",
  "smooth-the-blanket": "Bent over at the waist with both palms held out flat and low in front of him, smoothing and patting a bed that is not there. No bed and no blanket are drawn there",
  rise: "Getting up onto his feet from the ground: one foot planted, the other knee still down, one hand pushing on the ground, the back stiff and the head coming up",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the jaw hanging open, one thin hand drawn back beside his shoulder with the fingers hooked like claws, the other thin hand reaching low in front of him, about to spring",
  attack: "Lunging forward at full reach with both thin hands out and the fingers hooked to seize, the jaw wide open to bite, the thin body pitched after them",
  death: "Dead, lying limp on its back, the legs folded crooked and one arm across the chest, no gore and no effects",
},
"the-landlord": {
  idle: "Standing broad and upright with one thumb in his waistcoat pocket, his head a little bent, his lips moving",
  "count-heads": "One arm out with the finger pointing down, counting along a row at about knee height, the other hand up behind his ear at the pencil. Nothing is drawn where he points",
  rise: "Getting up onto his feet from the ground: one foot planted, the other knee still down, one big hand pushing on his own thigh, the other fist raised to knock on wood",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one big fist cocked back beside his shoulder, the other fist up in front of his chest, about to throw the punch",
  attack: "Lunging forward on a bent front knee, one big fist driven straight out at full reach in a punch, the other fist pulled in at his ribs, the whole broad body behind it",
  death: "Dead, lying limp on its back, the shoes turned out and one arm flung wide, no gore and no effects",
},
"door-tier": {
  idle: "Standing stooped, both thin empty hands held at the waist with the long fingers crooked and working at nothing, his head turned to look past the viewer",
  "tie-the-way": "Side-on, stooped forward, both thin empty hands held out in front of him at chest height, the fingers pinched as if pulling a knot closed. The knot and what it is tied to are NOT drawn",
  alert: "Has seen you and decided about it: a crouched fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the iron spike cocked back in one fist beside his hip, point forward, the other empty hand spread low in front of him, about to stab",
  "pay-out-the-cord": "Stepping backwards, body and face both square to the viewer, one empty hand held out low at his side feeling the way, the other open in front of him",
  attack: "Lunging forward on a bent front knee, the iron spike driven out in his fist at full reach, point first, the other empty hand clawed at his side, the whole body behind it",
},
"the-first-tier": {
  idle: "Standing upright and wide, arms hanging, both big hands empty and open, one palm turned out, not hurrying",
  "tie-the-way": "Down on one knee, both big empty hands low in front of him, the thumbs pressing down hard as if on a knot. The knot and what it is tied to are NOT drawn",
  alert: "Has seen you and decided about it: a crouched fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one huge empty hand cocked back beside his shoulder with the fingers hooked, the other spread open low in front of him, the great shoulders hunched, about to throw himself forward and seize",
  "pay-out-the-cord": "Walking backwards, upright, his face to the viewer, one empty hand held low behind him feeling the way, the other open at his side",
  attack: "Lunging forward on a bent front knee with both huge empty hands out at full reach, the fingers hooked to seize a throat, the heavy body pitched after them",
},
"the-bellman": {
  idle: "Standing very upright, small and neat, heels together, hands at his sides, his head on one side",
  listen: "Turned three-quarters away from the viewer, bent forward from the waist, one big hand cupped behind his ear, stock still",
  ring: "Both arms stretched right up over his head, both empty fists closed one above the other, up on his toes and about to haul down with all his weight. The bell and its rope are NOT drawn, in his fists or above them",
  alert: "Has seen you and decided about it: a crouched fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, one enormous empty fist cocked back beside his shoulder, no higher than his head, the other enormous hand spread open in front of him, about to hit out",
  attack: "Lunging forward on a bent front knee, one enormous empty fist driven straight out at full reach, the other enormous hand out to claw, the thin body pitched after them",
},
"the-alderman": {
  idle: "Standing upright and heavy in the long gown, the mace grounded in front of him with both hands folded on its head",
  "count-the-hands": "Standing with the mace held upright against his shoulder in one hand, the other arm stretched out level to the side with one finger pointing, his head turned along that arm, counting along a row of people who are NOT drawn",
  "look-down-the-road": "Standing turned three-quarters away from the viewer, the mace hanging down at his side in one hand and the other hand up at the brim of the hat, his chin lifted, looking a long way off over the edge of something that is NOT drawn",
  call: "Standing with the mace held up high over his head in one hand and the other arm thrown out to the side, his mouth open, calling others in to him",
  alert: "Has seen you and decided about it: a coiled fighting stance, the body turned three-quarters toward the right of the picture, the head up and fixed on what is in front of him, feet planted wide, both knees bent deep, the weight sunk low and ready to spring, the great mace cocked back in both hands beside his back shoulder, the silver head no higher than his hat, about to swing",
  attack: "A hard downward chop of the great mace from the shoulder, caught in the middle of the blow: both hands gripping it near the end of the haft, the silver head out in front of him at chest height at full reach and still coming down, a long step onto a bent front knee and his whole heavy weight going into it",
  sweep: "The great mace swung flat across the front of the body in both hands at full reach, the silver head leading, the gown swinging out with it",
},
// THE WOOD SLOTH (rome, 2026-10-21): it lives on the ground, never hangs, and
// its claws are SHORT and the same size in every cell - they kept coming back a
// different length each frame. It walks on the two short lines like every animal.
// The bear's standing frame and the hedgehog's own five, as their 2026-10-21
// sheets were drawn - they lived only in the handed-over prompt until now.
"brown-bear": {
  "inspect-upright": "Reared up on its hind legs to full height, forepaws hanging, head up and turned toward the viewer",
},
"hedgehog": {
  attack: "Lunging forward with a snap of the snout, spines raised",
  graze: "Nose down rooting through unseen leaf litter",
  rest: "Asleep curled loosely, nose tucked under, spines flat",
  "curl-up": "Rolled completely into a tight ball of raised spines, no face, no legs showing",
  alert: "Frozen with nose up and spines half raised along the back",
},
"water-vole": {
  idle: "Crouched low on all four short legs, round body, blunt face toward the viewer",
  alert: "Sitting bolt upright on its haunches, front paws tucked to its chest, nose up and whiskers forward",
  graze: "Sitting up on its haunches holding a short cut reed stem in both front paws, nibbling the end of it",
  rest: "Asleep curled into a round brown ball, nose tucked in, tail wrapped round",
  attack: "Lunging forward low with its front teeth bared in a quick bite",
},
"wood-sloth": {
  idle: "Sitting on its haunches, short claws folded in front, head turned mildly toward the viewer",
  attack: "Rearing back and swinging one front paw in a slow wide swipe, its short claws out",
  graze: "Sitting and holding a bunch of leaves to its mouth with both front paws, chewing",
  rest: "Asleep curled on the ground into a bundle of fur, paws wrapped round itself",
  "reach-up": "Sitting up tall and reaching straight up overhead with one front paw, as if hooking an unseen branch above",
  alert: "Sitting still with its head turned fully round toward the viewer, small mild face",
},
// THE REDO OF 2026-10-18 (nine cells, no recover). These three had no LINES of
// their own; the carrier's two work poses are the wording his sheet was drawn
// with, and the strand thief's graze is the wrack-turning his description gives.
"cutthroat": {
  alert: "Has seen you and squared up to you: weight forward on both feet, the head up and the eyes on you, ready to move, the thin knife held low and out in front",
  rest: "Asleep, lying up low on the ground",
  graze: "Crouched on his heels going through something on the ground with both hands, head down over it. What he is going through is NOT drawn",
  attack: "A fast slash with the thin knife, swung flat across at throat height, the body low",
},
"grave-hyena": {
  laugh: "Head thrown right back, the jaws wide open on the laugh, the neck stretched up and the forefeet planted",
  rest: "Asleep lying on its belly, legs folded under it, the head down flat on the forepaws and the eyes shut - NOT on its side, which is the death frame",
},
"dire-hyena": {
  "guard-the-kill": "Standing square over the spot, legs planted wide and braced, head low and facing you, the mane up along the spine and the teeth showing",
  rest: "Asleep lying on its belly, legs folded under it, the head down flat on the forepaws and the eyes shut - NOT on its side, which is the death frame",
},
"road-carrier": {
  alert: "Has seen you and squared up to you: weight forward on both feet, the head up and the eyes on you, ready to move, the satchel pushed back behind the hip",
  "check-the-satchel": "One hand come across to the buckles of the satchel at the hip, thumb on them, the head barely turned down to it and the stride not broken",
  "set-down-the-load": "The strap lifted off the shoulder and the satchel swung down to knee height, both hands on it, the body straightening - the one moment it is not carrying",
  attack: "A hard blow with the open hand, swung flat across the body at full reach, the satchel swinging out on its strap",
},
// THE REDO OF 2026-10-20, second batch. The generic lines are an animal's - the
// wrecker was asked to crop grass - so each of these gets its own.
"the-keeper-of-the-holding": {
  "check-the-keys": "Head bowed, one long hand lifting and turning the ring of iron keys at its belt",
  attack: "Lunging forward with both long spidery hands out to seize at full reach, the long body pitched after them",
},
"the-bellfounder": {
  alert: "Has seen you and squared up to you: weight forward on both feet, the head up and the eyes on you, ready to move, the long iron rake held across the body in both hands",
  "rake-the-melt": "Crouched low on his heels with the long iron rake in both hands, drawing it slowly back through the melt below him. The melt is NOT drawn",
  attack: "A hard overhead swing of the long iron rake, brought down with both hands",
},
// The sapper's redo (rome, 2026-10-27): the generic lines asked a man with a
// pick for "the species' own" threat and attack.
"the-woodward": {
  idle: "Standing at ease at his full height, the felling axe carried low at the trail in one hand, the head turned along the way he walks",
  watch: "Stopped, the head come round and up, looking, the axe still low at the trail, weight settled on the root feet",
  alert: "Has seen you and decided about it: squared up and facing, the axe taken up across the body in both hands, unhurried",
  attack: "The felling axe raised high overhead in both hands and brought straight down, the whole heavy body behind it",
  sweep: "The felling axe swung flat across the body at full reach in both hands, the coat swinging out with it",
},
"the-sapper": {
  "work-the-face": "On his knees, bent forward, the short pick in both hands driven forward and down into a chalk face in front of him at chest height. The face is NOT drawn",
  listen: "On his knees, still, the pick held low across his thighs, the head turned a little to one side, listening",
  alert: "Has seen you and come up off his knees: crouched low the way a man walks in four feet of headroom, weight forward, the short pick held ready in both hands",
  attack: "A short hard overhand swing of the pick, brought down with both hands from a low crouch",
},
// The cook (rome, 2026-10-30): one of the dead at work in the fortress kitchens.
"the-cook": {
  "hone-the-blade": "Standing upright, the cleaver in one hand drawn down along a long sharpening steel held up in the other at chest height, the head bent a little to watch the edge",
  "wipe-the-blade": "Standing upright, the cleaver drawn flat across the front of the apron in one hand to wipe it, the other hand holding the apron taut at the hip, the head down over it",
  alert: "The cleaver raised above his head in one hand, at the top of the swing",
  attack: "The cleaver brought down in a downward swing in front of him, in one hand"
},
"the-drowned": {
  "take-hold": "Both swollen hands closed on something at chest height and hauling it in, the weight thrown back. What it holds is NOT drawn",
  listen: "Standing still, the head lifted and turned a little to one side, listening",
  attack: "Lunging forward with both swollen hands out to seize at full reach, the heavy body pitched after them",
},
"drowned-hulk": {
  "take-hold": "Both huge swollen hands closed on something at chest height and hauling it in, the vast weight thrown back. What it holds is NOT drawn",
  attack: "Lunging forward with both huge swollen hands out to seize at full reach, the vast body pitched after them",
  // read off its shipped strip (2026-10-27): one arm swung across, fist shut
  sweep: "A heavy swing of one huge swollen arm across the body at full reach, the fist closed, the other arm held in, the whole vast weight turned into it",
},
"the-wrecker": {
  alert: "Has seen you and squared up to you: weight forward on both feet, the head up and the eyes on you, ready to move, the fists low",
  graze: "Crouched on his heels going through something on the ground with both hands, head down over it. What he is going through is NOT drawn",
  attack: "A hard punch thrown straight from the shoulder, the whole heavy body behind it",
},
"strand-thief": {
  alert: "Has seen you and squared up to you: weight forward on both feet, the head up and the eyes on you, ready to move, the knife held low and out in front",
  graze: "Turning wrack over with one boot",
  attack: "A fast low swipe across the body at full reach, crouched low",
},
// THE ARMED DEAD OF THE KEEP. Every one of these came back throwing a punch
// with the weapon still frozen in its carry position, because the generic
// attack line is written for an animal and says nothing about a hand holding
// something. The blow names the weapon here, and so does the recovery, because
// a man does not come back to guard from a punch he did not throw.
"skeleton": {
  "look-behind": "Standing guard, the skull turned slowly to one side toward something, the body not following, the rusted sword still carried low",
  sweep: "A flat cut with the rusted sword, swung across the body at full reach",
  attack: "A downward cut with the rusted sword, the arm come through and the blade past the low point, the whole light frame leaning into it. The sword is IN THE SWING, not held at rest",
  recover: "Bringing the sword back up and in across the body after the cut, coming back to a guard, weight settling onto the back foot",
},
"bone-knight": {
  "ground-the-sword": "Standing at rest with the point of the rusted sword grounded in front of it and both bone hands stacked on the pommel, the kite-shield hanging from the forearm at the side",
  sweep: "A shove with the kite-shield: the rim driven straight out from the body at chest height, the shoulder behind it and the front foot planted, the sword held back low ready to follow",
  attack: "A committed sword cut from the shoulder, blade driven through and out past the body, the kite-shield brought up and across the chest behind it. Sword in the blow, shield covering - it fights with both",
  recover: "Sword drawn back in and up, shield settling back onto the forearm, squaring up again behind it",
},
"warden-captain": {
  "ground-the-maul": "Standing at rest, the head of the rusted maul grounded on the floor in front of it and both fused gauntlets stacked on the top of the haft, the tower shield hanging square at the side",
  attack: "The rusted maul swung through in both fused gauntlets, the head of it past the low point and the whole harness turned behind the weight of it, the tower shield carried through on the other arm. It has no free hand and never strikes with one",
  recover: "The maul hauled back up out of the swing, slow with its own weight, the shield coming back across the front",
  "hold-the-salute": "Standing to attention and holding a salute: heels together, back straight, the rusted maul brought up upright in front of the helm in both fused gauntlets, its head high, the tower shield held square at the side",
  sweep: "A shove with the tower shield: the worn rim driven straight out from the body at chest height, the shoulder behind it and the front foot planted, the maul held back low in the fused gauntlets",
},
"last-watchman": {
  "look-down-the-road": "Standing his post with the spear grounded upright beside him in one hand, the helm turned and lifted, looking a long way down a road that is not drawn",
  sweep: "A low swing of the spear across the body at knee height, both hands on the shaft - the shaft doing the work, not the point",
  attack: "A hard spear thrust, straight and level: both hands on the shaft, the point driven out past the front foot at chest height, the body behind it in a long lunge, the mantle thrown back off the shoulders. THE SPEAR IS LEVEL AND GOING FORWARD - it is not upright, it is not at the shoulder, and the fist is not doing the work",
  recover: "The spear hauled back in from the thrust, point coming up off the line, the front foot recovering under him and the body straightening back toward his post",
},
"warden": {
  "raise-the-lantern": "Holding the unlit lantern up at full stretch to the height of the visor and turning it toward a dark corner, the empty gauntlet down at the side, the empty visor turned the way the lantern points",
  attack: "A straight armoured punch with the empty gauntlet, driven out from the shoulder past the front foot, the unlit lantern still hanging from the other hand and swinging with the movement. This one has no weapon, so the fist is correct",
  recover: "The punching arm drawn back in and down, the lantern settling, the body squaring up again",
  "hold-the-salute": "Standing to attention and holding a salute: heels together, back straight, the empty gauntlet raised flat to the brow of the helm and held there, the unlit lantern hanging dead still from the other hand",
  sweep: "A backhand blow with the empty gauntlet, swung flat across the body at full reach from the far side, the shoulder turned into it, the unlit lantern swinging wide on the other hand",
},
"warden-surface": {
  attack: "A straight armoured punch with the empty gauntlet, driven out from the shoulder past the front foot, the unlit lantern still hanging from the other hand and swinging with the movement. This one has no weapon, so the fist is correct",
  recover: "The punching arm drawn back in and down, the lantern settling, the body squaring up again",
},
"the-tide-warden": {
  "look-at-the-water": "Stopped at a milestone, the notched stick held still at the side, the ruined head turned away and down, looking out at water that is not drawn",
  sweep: "A flat swing of the notched stick across the body at full reach, the other arm out for balance",
  idle: "Standing still in a coat sodden black to the hem, a notched stick held upright in one hand, facing along the way",
  "cut-the-stick": "Head down over the notched stick held up close to the chest, cutting a fresh notch into it with a small blade",
  alert: "The knife and the stick stopped dead mid-notch, both hands still on them, the ruined head come up off the tally and levelled straight at the viewer for the first time",
  "move-a": WALK_A + " The legs are bare shin bones.",
  "move-b": WALK_B,
  attack: "A hard level swing of the notched stick from the shoulder, both hands on it",
  recover: "Coming down off the swing, the stick dropping back toward one hand, the body squaring up again",
  death: "Dead, collapsed limp on its side, no gore and no effects",
},
"the-drowned-ferryman": {
  idle: "Standing at full length and braced, leaning back into the pull, both hands closed at chest height on a SHORT length of thick hemp rope that begins and ends inside his fists - no rope crossing the cell - bare skull, huge white swollen hands, the wasted legs planted wide and bare feet set against a current that is not drawn",
  alert: "Come up straighter and squared to the viewer, both hands still closed on the short length of rope, the skull come round and level to face, his weight shifting onto one wasted leg",
  "move-a": "Hauling contact pose A: one fist ahead of the other on the short rope length, the body swung forward under them, one leg dragging through behind and the other taking a slow wide step",
  "move-b": "Hauling passing pose B: the other fist ahead, the body swung the other way, the legs in the opposite phase, same direction and body size",
  attack: "One hand opened and driven straight forward and down in a grab at full reach, the other still closed in its grip",
  // HIS WORK POSE, AND IT IS NOT THE HAUL. The idle above already shows him
  // pulling on the short length of rope, and move-a/move-b are the same haul in
  // phase - so a work pose that is also hauling would give him four frames of
  // one action and still nothing to cut to. This is the other half of the job:
  // the rope is gone and he is looking for it. It is the only frame in which
  // his hands are empty and open, which is what makes it read against the rest.
  "find-the-line": "Both arms out and sweeping slowly across at chest height, hands OPEN and closing on nothing, fingers spread - feeling for a rope that is not there and not drawn. The bare skull is down and turned slightly, following the hands. The wasted legs stay planted wide against a current that is not drawn",
  recover: "Drawing the grabbing hand back in to the chest after the reach, the fist closing again, the body settling back into its braced lean",
  death: "Gone slack and face down, arms spread, both hands open and empty, the wasted legs trailing loose behind him",
},
"the-pilot": {
  idle: "Standing very straight and still, a small brass plate held flat on the open palm at chest height, the ruined head down over it. The plate is the only object in the cell",
  "read-the-water": "One arm out straight and level, sighting along it at something far past the viewer's shoulder, the brass plate still held in the other hand",
  alert: "The brass plate lowered out of the sighting line and held forgotten at the hip, the bare-socketed head come round off the sighting line and levelled at the viewer",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A short hard downward strike with the edge of the brass plate, the other arm out for balance",
  recover: "Drawing the brass plate back in to the chest after the strike, the other arm coming down",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-drover": {
  "lean-on-the-stick": "Standing at rest, leaning on the long stick planted upright in front of him, both hands folded over the top of it, waiting the way a man waits on the tide",
  sweep: "A low swing of the long stick across the body at knee height, arms staying below head height",
  idle: "Standing at ease with a long stick across the worn grooves of both shoulders and both wrists hooked over it, coat tied at the waist, looking past you up the road",
  "drive-the-road": "Stick brought down into one hand and swung out low and wide to the side, the other arm out, moving something that is not there",
  alert: "The stick come down off the worn shoulder grooves into both hands across the body, head up, the easy working stance gone out of him entirely",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A hard level swing of the long stick from the shoulder, arms staying below head height",
  recover: "The stick swinging back down to rest after the blow, the body coming back square",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-eel-cutter": {
  idle: "Standing stooped with a long punt pole held level across the body in both hands, a wicker eel trap hanging at his belt, back half turned, not looking up",
  "lift-the-trap": "Bent right down with both arms out and low in front of him, hauling a dripping wicker eel trap up on its line, the trap and the line hanging clear in his hands. No water and no boat is drawn",
  alert: "The head finally come up. The punt pole still held level and the body side-on, and only the ruined face turned and fixed on the viewer",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A hard two-handed forward jab with the punt pole, arms staying below head height",
  recover: "Drawing the punt pole back in after the jab, the body settling back into its stoop",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-refuge-man": {
  "hold-the-door": "Standing side-on, one flat hand held out at shoulder height as if holding a narrow door a hand's width open, the head turned to listen through the gap, still as a hare. No door is drawn - only the hand and the listening",
  idle: "Seen from behind: standing upright with both arms raised and both hands flat and open at shoulder height, palms forward, bracing against nothing - no wall is drawn. The entire back of him stripped: bare skull, shoulder blades and the whole line of the spine through a coat torn open down the back",
  "turn-from-the-wall": "Body rotating, one arm still up and back behind him with the hand flat and open, the other coming round with it, the whole and undamaged face beginning to come round toward the viewer",
  alert: "Turned fully round now, both arms down at his sides, squared up and facing, the intact face on the viewer and the stripped back hidden behind him",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A close two-handed shove driving forward from the chest, shoulders behind it",
  recover: "Drawing both hands back in to the chest after the shove, the shoulders coming down",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-bridge-mason": {
  "test-the-joint": "Standing close in at chest height, head cocked to one side, tapping lightly with the mallet in the bone fist at a joint in front of him and listening to it, the chisel hand flat beside the tap. No stone is drawn - only the tap, the cocked head and the flat hand",
  idle: "Standing three-quarters turned away, a heavy mallet hanging down in one bare-bone fist, the ruined head down and angled at something low in front of him. No stone and no stonework is drawn",
  "dress-the-stone": "Crouched low on one knee, the mallet raised in the bone fist and a chisel held out steady in the whole hand, both hands working together at about knee height in front of him. The mallet and the chisel are the only objects in the cell",
  alert: "Turned round from the work at last, the mallet coming UP in the bare-bone fist rather than down, the head levelled at the viewer",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A hard mallet blow driven forward from the shoulder, both hands on the shaft",
  recover: "The mallet coming back down off the blow, the body returning to its working guard",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-reed-walker": {
  "keep-pace": "Stopped mid-stride side-on, only the face turned to the viewer, utterly still, the reed growing out of him gone still too - it stops when you stop",
  idle: "Standing still, reed stems rooted through the ribs and shoulders and rising well above the head so the outline reads as much reed as man, one bare shoulder clear, the face indistinct behind his own stems. No reed bed and no loose reed is drawn",
  "part-the-reed": "One arm out and sweeping across in front of him at chest height, body turning with it, the reed growing out of his own ribs bending with the movement",
  alert: "Stopped dead and square-on to the viewer, the reed growing out of his ribs no longer moving, the face still not quite clear behind it",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "Coming out at full stretch with both arms forward and low, body committed",
  recover: "Drawing back after the lunge, arms coming in, his own reed settling back around him and the outline closing up again",
  // read off its shipped strip (2026-10-27): one bony arm flung out across
  sweep: "A swipe of one bony arm flung out across the body at full reach, the other arm back, the reed growing out of him swinging with it",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-scaffold-hand": {
  "reach-for-the-span": "Up on the balls of both feet, both bone arms stretched straight up as far as they will go, fingers spread, reaching for something higher than he can get to. Nothing above him is drawn",
  sweep: "Both bone arms, still raised, swung across sideways together over the head like a falling beam, the body braced under them",
  idle: "Standing with the head tipped right back and both bare-bone arms raised straight up over his head, hands working at something above him, weight settled. What he is working on is NOT drawn",
  "work-the-stone": "Standing, head back, both bone arms straight up and committed, hands picking at nothing overhead, the body leaning back into it",
  swing: "The gather before a blow: both bone arms taken up and back behind the head, elbows high, the body leaning away and loading, nothing released yet",
  alert: "Both raised arms stopped dead overhead, hands still up and open at the work, and the head come DOWN off the stonework for the first time - levelled straight at the viewer. The arms have not moved; only the head has",
  hit: "Struck: the whole body rocked back and down off the overhead work, both arms falling from above the head, the head snapping away from the blow, weight going onto the back foot. No wound drawn",
  attack: "The blow, and the only pose where the arms come down: both bone arms swung down hard from overhead in a two-handed overhand strike, fists together, driven past the waist with the whole body and the head behind it. Everywhere else in this sheet his arms are up; here they are down, and it should read as something a body should not be able to do that fast",
  recover: "The arms travelling back UP over the head after the blow, head tipping back with them, returning to the only posture he has",
  death: "Dead, lying limp on its side with both arms still up past the head, no gore and no effects",
},
"the-fowler": {
  idle: "Lying flat on his front in a hood of sacking and cut reed, face down, absolutely still, the exposed back of him bone-white, the long fowling pole under one hand and part-covered by cut sedge caught on his own sacking. No ground is drawn",
  "rise-from-the-turf": "Coming up onto one knee, the sacking hood falling back, the brown bog-tanned underside and its crust of root now showing, both hands closing on the long fowling pole",
  "watch-the-sky": "Still flat on his front in the sacking hood, the long fowling pole lying under one hand, but the head and shoulders lifted a little off the turf and the face turned up, watching the sky for birds that are not drawn. Absolutely still. No ground is drawn",
  "move-a": WALK_A,
  "move-b": WALK_B,
  attack: "A hard forward thrust with the long fowling pole held in both hands, body low and driving",
  alert: "Up on his feet out of the turf and crouched low, both hands on the long fowling pole levelled across him, the head pushed forward at you - furious at being found",
  sweep: "A low swing of the long fowling pole across the body at knee height, both hands on the shaft - the shaft doing the work, not the point",
  death: "Dead, lying limp on its side, no gore and no effects",
},
"the-salt-widow": {
  sweep: "A low sweep of the long rake across the body at knee height, both hands on it",
  idle: "Standing side on and stooped a little forward from the waist, both brown leather arms down and working at something low in front of her at knee height, hands busy, sleeves and coat crusted white to the elbow. What she is working at is NOT drawn",
  "feed-the-flue": "Crouched right down with both arms driven straight out forward and low, in to the elbow, pushing something away from her at ground level. Her hands are empty and nothing she is pushing, and nothing she is pushing it into, is drawn",
  "work-the-pan": "Standing and leaning far out forward from the hips, a long rake held in both hands with its head down and out at full arm's length, drawing it back toward her across knee height. The rake is the only object in the cell",
  alert: "The rake stopped dead mid-draw and still held in both hands, and she has come UP out of the stoop for the first time - straightened, squared to the viewer, the cured brown face levelled at you. Everything else about her is still at work; only she has stopped",
  hit: "Struck and rocked back off the pan: the body thrown up and away, the rake swinging loose in one hand, the other arm out for balance, the stoop broken. No wound drawn",
  attack: "A hard level swing of the long rake from the shoulder, both hands on it",
  recover: "Pulling back after the blow, the rake coming back in across the body, returning to her guard",
  death: "Dead, lying limp on its side, no gore and no effects",
},

// ---- THE THREE THAT WERE WRITTEN AND NEVER DRAWN --------------------------
// Twelve of the crossing's dead carry GRAVE_FLESH and eleven of them have art.
// These three have descriptions, a place in the world and no sheet at all.
//
// Each one already tells you its work pose, because that is how these were
// written - the miller has his hands under the water, the clerk has his hand
// out, the warden has his distance. The rule below is the rule for all of them:
// THE BODY MAKES THE SHAPE AND THE THING WORKED ON IS NEVER DRAWN. The miller's
// water is not in the cell. Neither is the clerk's toll, nor the warden's road.
"the-miller": {
  "haul-it-up": "Straightening hard up out of the stoop, both arms coming up and back with the elbows bent and the fists closed on what he has hold of. What is in them is NOT drawn",
  sweep: "A heavy swing of one closed fist across the body at full reach, the other fist still shut against the chest, the whole swollen weight behind it",
  idle: "Standing upright and still, turned three-quarters away from the viewer, the head bowed to look down in front of him, both arms hanging straight down at his sides with the hands open. Heavy and patient. NOTHING he is looking at is drawn - no water, no floor, no surface, no wheel",
  "work-the-water": "Bent right over from the waist, both arms reaching down in front of him to knee height, hands open and fingers spread, working at something low that is NOT drawn - no water, no floor, no surface",
  alert: "Come round to face the viewer for the first time, still bent, and BOTH HANDS ARE UP OUT OF IT AND CLOSED - he has kept hold of whatever it was. What is in his fists is NOT drawn; only the grip and the forearms streaming",
  "move-a": "Wading contact pose A: One leg reaches forward with the heel making contact, while the opposite leg trails behind. It is driven down against a resistance that is not drawn, both arms out wide for balance. The body is transferring weight forward.",
  "move-b": "Wading passing pose B: The rear leg has swung forward, with its knee bent and foot lifted, passing beside the planted supporting leg. The legs are close together, not spread apart.",
  attack: "Both closed fists driven down and forward together in one heavy swing from above the shoulder, the whole swollen weight behind it",
  recover: "The fists coming back in to the chest after the blow, the body settling back into its stoop",
  death: "Dead, collapsed face down and spread, both hands finally open and empty",
},
"the-toll-clerk": {
  idle: "Standing very straight and still, a satchel hanging at the hip on a broad strap that crosses the chest, ONE HAND HELD OUT AT CHEST HEIGHT, PALM UP AND OPEN, held long enough that it has stopped being a gesture. The other arm hangs. Nothing is in the open palm",
  "shift-the-weight": "The free hand come across to take the weight of the satchel from underneath and lift it an inch, the head down toward it, the strap slack for a moment - and THE OUT-HELD HAND HAS NOT MOVED. It stays exactly where it was, palm up",
  alert: "The head come up off the satchel and levelled straight at the viewer, the satchel dropped back onto the strap, and the open palm still out, still waiting, now unmistakably meant for you",
  "move-a": WALK_A + " A slow even walk, the satchel swinging - and the open palm STILL HELD OUT in front, carried along unchanged.",
  "move-b": WALK_B + " The palm still out.",
  attack: "The out-held hand finally closes and is driven straight forward in a grab at full reach, the other arm back",
  recover: "The hand opening again on the way back in and returning to exactly where it was, palm up at chest height",
  death: "Dead, lying limp on its side, the strap still across the chest, the hand open and empty at last",
},
"the-long-warden": {
  idle: "Standing at rest in a long coat of overlapping plates worn the colour of dust, facing along the way it is going, weight even, entirely unhurried. It is not guarding this spot and does not look like it is",
  "turn-the-distance": "Stopped and turning on the spot, the body coming round through three-quarters to face back the way it came, one boot pivoting, the head already level and looking down the new direction. The end of a beat, done ten thousand times",
  alert: "Stopped square to the viewer and settled, the head come round and levelled, weight dropping back onto the rear foot - the first time it has been interested in a thing rather than a distance",
  "move-a": WALK_A + " A long even marching stride, the coat of plates swinging heavily with it.",
  "move-b": WALK_B,
  attack: "A hard straight-armed drive forward from the shoulder with the leading arm, the body stepping into it, the other arm braced back",
  recover: "The arm drawn back in and the shoulders squaring, the body settling back into its marching stance",
  death: "Dead, collapsed sideways, the plated coat splayed open, one arm folded under",
},

// ---- THE SLEEPERS OF THE CROSSING -----------------------------------------
// SAY.rest below is one line for every animal in the game - "low on the ground,
// eyes closed" - and it is wrong for most of the coast. A bittern asleep is
// STANDING. A gull asleep has no legs in the shape at all. A crab does not lie
// down, it stops being visible. Generated off the neutral line these eleven all
// come back as the same lump in the sand.
//
// The wording is drawn from REST_LINES in zone-data.ts, which already describes
// each of these sleeps in the world's own voice - but it is NOT lifted from it
// verbatim, for two reasons the pipeline cares about. That prose names scenery
// (reeds, a parapet, a stone) and the sheet prompt bans scenery outright, so
// anything the body does not do itself has to come out. And in one case the
// world's line and the drawing disagree on purpose: REST_LINES has the bittern
// bill-up in the reeds, which is the bird at its most AWAKE - that freeze is
// what its `alert` already is, and drawing it twice would leave it with no
// sleep at all.
//
// FOUR OF THE ELEVEN ARE RARE BLOOD and were missed by the first audit, which
// counted spawns: bull-seal, black-backed-gull, silver-eel and old-conger have
// no spawn rows of their own, they come up out of mob_variants off grey-seal,
// great-gull, ford-eel and conger. A variant carries its own strip, so it needs
// its own frame. The clearest case is the conger, which sleeps perfectly well,
// beside the old-conger, which is the rarer animal and stands up all night.
"a-lymer": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"cave-lion": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"ermine": {
  feed: "Head down and pulling hard at something held down under both forefeet, the long back humped over it, the jaws working. WHAT IT HOLDS IS NOT DRAWN",
  rest: "Asleep curled into a tight ball with the nose tucked under the tail, the long body wound round on itself, eyes shut",
},
"fen-viper": {
  graze: "The head low and pushing forward along the ground with the jaws parted, the forebody flat and searching, the coil loose behind it",
  rest: "Asleep wound into a tight flat spiral with the head laid down on the outside of its own coil, the whole body slack against the ground",
},
"feral-goat": {
  graze: "Head right down to the ground, cropping, the neck stretched long and low and the muzzle at the ground, the body still and the weight even on all four feet. THE GROUND IS NOT DRAWN - only the animal reaching down to it",
  rest: "Lying up with the legs folded under the body and the head still raised, settled low on the ground, eyes shut",
  alert: "Head snapped up and round to face, ears hard forward, the body frozen mid-step with the weight shifted back - the instant before it decides to run",
},
"gill-adder": {
  graze: "The head low and pushing forward along the ground with the jaws parted, the forebody flat and searching, the coil loose behind it",
  rest: "Asleep wound into a tight flat spiral with the head laid down on the outside of its own coil, the whole body slack against the ground",
  alert: "The forward third lifted clear off the ground and drawn back into a tight S over itself, the head level and square at the viewer, the tongue out",
},
"glutton": {
  feed: "Head down and pulling hard at something held down under both forefeet, the long back humped over it, the jaws working. WHAT IT HOLDS IS NOT DRAWN",
  rest: "Asleep curled into a tight ball with the nose tucked under the tail, the long body wound round on itself, eyes shut",
  alert: "Stopped dead and risen on the forelegs with the head and neck stretched up and forward at the viewer, the body low and long behind it",
},
"hill-fox": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"hill-wolf": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"coyote": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"the-old-grey": {
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"lead-wolf": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
},
"lynx": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"the-chainman": {
  "count-it-out": "Head bent, counting the links of the small chain round his neck one by one between finger and thumb, lips moving",
  "mark-it-down": "Head bent over a small notebook open in one hand, writing in it with a stub of pencil, the small chain hanging still round his neck - the count marked before he looks up",
  attack: "A hard backhand blow with the small chain wrapped tight round his fist, pulled half off his neck for it, the body turned in behind the swing",
  "coil-the-chain": "Settling the small chain back round his neck with both hands, straightening it on his chest, getting ready to walk on without a word",
},
"the-one-who-stayed": {
  "look-down-the-hill": "Standing still with one hand up shading his eyes and the stick held down along his leg, looking far off down the hill the way the others went",
  "tend-the-fire": "Crouched low on his heels, one arm out laying something small down in front of him, the other forearm on his knee, the face lit by nothing. No fire and no fuel is drawn - only the crouch and the reaching hand",
  advance: "Stepping toward you with one open hand lifted in greeting, the head up and the eyes on you, as if he has known you all his life and has been waiting at this door for you to come back",
},
"twice-dead": {
  listen: "Standing still with the skull lifted and turned a little to one side, listening, the hard brown hands hanging at its sides - waiting, unhurried, for whatever it heard",
  rise: "Getting back up after being put down: one knee and one hand on the ground, the body hauling itself upright without hurry, the head still hanging - it does not stay down",
  // It has no weapon in its hands: it fights with them.
  attack: "Lunging forward at full reach with both hard brown hands out and hooked to seize, the dry body pitched after them without hurry",
  sweep: "A swipe of one hard brown hand across the body at full reach, the other arm back",
},
"thrice-dead": {
  rise: "Gathering itself up off the ground once more: on both hands and one knee, the cured, yellow-boned body pushing itself upright, the skull lifting last - it does not stay down",
  attack: "Lunging forward with one cured hand driven out to seize at full reach, the yellow finger bones hooked, the dry body behind it",
  sweep: "A rake of one cured hand across the body at full reach, the finger bones hooked",
},
"verdigris-thing": {
  "seek-the-metal": "Head lifted and turning slowly, one green-crusted hand half raised and open in front of it, the body leaning toward something it can feel rather than see - the metal you are wearing",
  "lay-on-the-hand": "Reaching out and laying one open green-crusted hand flat on something at chest height in front of it, slowly, almost gently, the arm at full stretch and the body leaning after it. WHAT IT TOUCHES IS NOT DRAWN - only the reach and the flat hand",
},
"marrow-cantor": {
  "hold-the-note": "Standing tall with the skull tipped back, the wired jaw wide open on a held note, the hollow chest swollen, the arms a little out from the sides. No sound is drawn - only the open jaw and the swelling chest",
  listen: "Standing still and listening: the skull tilted a little to one side and lifted, the whole body stopped, the hands held still at its sides",
  // attack and sweep read off its shipped strip (2026-10-27): a low two-handed
  // grab, then one arm flung across.
  attack: "Lunging forward low at full reach with both bony hands out and the long fingers hooked to seize, the torn robe swinging after the body",
  sweep: "A swipe of one bony hand flung out across the body at full reach, the other arm back, the skull turned after it",
},
"something-ahead": {
  listen: "Stopped dead mid-step and listening: one foot lifted off the ground and held there, the body stooped forward, the long arms hanging loose, the head pushed forward and perfectly still - it stops when you stop",
  lurk: "Waiting unseen in the way ahead: standing dead still and upright, turned half away, the long arms hanging, the head bowed - so still it could be a post or a dead tree left standing on the path, something you would walk straight up to",
},
"the-follower": {
  lurk: "Waiting unseen before it closes in: crouched right down and folded small, knees drawn up, the long arms wrapped round them, the head down, utterly still - something you would take for a shadow or a stump and walk past",
},
"marsh-hound": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
},
"mountain-hare": {
  graze: "Crouched low with the head down to the ground, cropping, the ears laid back along the shoulders and the hind legs folded tight under the body. THE GROUND IS NOT DRAWN",
  rest: "Asleep pressed flat and round into a squat, the ears laid right back along the body, the legs folded away out of sight, eyes shut",
  alert: "Sat up on the hind legs with the front paws tucked at the chest, the ears straight up and the head turned to the viewer, frozen",
},
"old-billy": {
  graze: "Head right down to the ground, cropping, the neck stretched long and low and the muzzle at the ground, the body still and the weight even on all four feet. THE GROUND IS NOT DRAWN - only the animal reaching down to it",
  rest: "Lying up with the legs folded under the body and the head still raised, settled low on the ground, eyes shut",
  alert: "Head snapped up and round to face, ears hard forward, the body frozen mid-step with the weight shifted back - the instant before it decides to run",
},
"red-hind": {
  graze: "Head right down to the ground, cropping, the neck stretched long and low and the muzzle at the ground, the body still and the weight even on all four feet. THE GROUND IS NOT DRAWN - only the animal reaching down to it",
  rest: "Lying up with the legs folded under the body and the head still raised, settled low on the ground, eyes shut",
  alert: "Head snapped up and round to face, ears hard forward, the body frozen mid-step with the weight shifted back - the instant before it decides to run",
},
"red-stag": {
  graze: "Head right down to the ground, cropping, the neck stretched long and low and the muzzle at the ground, the body still and the weight even on all four feet. THE GROUND IS NOT DRAWN - only the animal reaching down to it",
  rest: "Lying up with the legs folded under the body and the head still raised, settled low on the ground, eyes shut",
},
"snow-fox": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"snow-hare": {
  graze: "Crouched low with the head down to the ground, cropping, the ears laid back along the shoulders and the hind legs folded tight under the body. THE GROUND IS NOT DRAWN",
  rest: "Asleep pressed flat and round into a squat, the ears laid right back along the body, the legs folded away out of sight, eyes shut",
  alert: "Sat up on the hind legs with the front paws tucked at the chest, the ears straight up and the head turned to the viewer, frozen",
},
"stone-adder": {
  feed: "The head and forward body low over prey held against the ground in a loop of its own coil, the jaws open and worked wide around it, the throat distended. THE PREY IS NOT DRAWN - only the open jaw and the loop that holds",
  rest: "Asleep wound into a tight flat spiral with the head laid down on the outside of its own coil, the whole body slack against the ground",
},
"the-blue-fox": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"the-dancer": {
  feed: "Head down and pulling hard at something held down under both forefeet, the long back humped over it, the jaws working. WHAT IT HOLDS IS NOT DRAWN",
  alert: "Stopped dead and risen on the forelegs with the head and neck stretched up and forward at the viewer, the body low and long behind it",
},
"the-gravid-adder": {
  rest: "Asleep wound into a tight flat spiral with the head laid down on the outside of its own coil, the whole body slack against the ground",
  alert: "The forward third lifted clear off the ground and drawn back into a tight S over itself, the head level and square at the viewer, the tongue out",
},
"the-old-glutton": {
  feed: "Head down and pulling hard at something held down under both forefeet, the long back humped over it, the jaws working. WHAT IT HOLDS IS NOT DRAWN",
  rest: "Asleep curled into a tight ball with the nose tucked under the tail, the long body wound round on itself, eyes shut",
  alert: "Stopped dead and risen on the forelegs with the head and neck stretched up and forward at the viewer, the body low and long behind it",
},
"the-raiding-fox": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
},
"the-tom": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"wildcat": {
  feed: "Head down over a carcass on the ground, one forefoot planted on it, the head pulling straight up and the jaws working. THE CARCASS IS NOT DRAWN - only the animal's posture over it, head low, shoulders braced, the pull in the neck",
  rest: "Asleep curled round on its side with the tail over the nose, the whole body gone slack and settled low, eyes shut",
  alert: "Stopped square and facing, the head up and level, ears forward, the weight settled back over the hind legs - it has seen you and decided about it",
},
"grey-seal": {
  bite: "The jaws shut hard on nothing at full reach with the head and neck driven straight out low over the ground, the fore flippers braced under the chest, the whole body committed forward behind the bite",
  alert: "Come up off the belly onto the fore flippers with the chest lifted clear of the ground and the head thrown back and round at the viewer, the mouth open on the peg teeth. The hind flippers still trailing flat behind - a seal out of water does NOT stand",
  "move-a": "Hauling contact pose A: the whole body humped up in the middle with both fore flippers planted forward and the chest swung up over them, the hind flippers dragging together behind. A seal on land moves by lurching the body over the fore flippers. NO WALKING, NO LEGS",
  "move-b": "Hauling passing pose B: the hump collapsed forward, the belly back down flat, the fore flippers coming free for the next reach, the body now further along in the same direction. Same size, same direction as A",
  feed: "Head down and turned side-on to tear at a fish held down against the ground under one fore flipper, the neck straight, the mouth open and working",
  rest: "Asleep hauled out on its side, the whole body slack and boneless with nothing holding it up, fore flippers folded in loose against the chest, head tipped back with the throat uppermost, eyes shut and the mouth slightly open",
},
"bull-seal": {
  bite: "The heavy jaws closing hard on nothing at full reach, the scarred neck driven straight out and low, the fore flippers braced under the chest, the full weight of him behind it",
  alert: "Reared up on the fore flippers to full height with the scarred chest and neck lifted clear and thrown out, the head back, the mouth wide open on the whole set of teeth. The hind flippers still flat behind him",
  "move-a": "Hauling contact pose A: the huge body humped up over both planted fore flippers, chest swung forward, the hind flippers dragging behind. NO WALKING, NO LEGS",
  "move-b": "Hauling passing pose B: the hump dropped, the belly flat again, the fore flippers reaching ahead for the next lurch, further along the same line",
  feed: "Head down side-on, tearing at something pinned under one fore flipper, the neck straight and the jaw working",
  rest: "Asleep on his side with the whole enormous bulk gone slack and spread under its own weight, the scarred neck and chest uppermost, the head thrown right back and the mouth open, eyes shut",
},
"eagle-owl": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Mantled forward over a kill held down in both feet, the wings dropped and spread low around it, the head down and the bill tearing. What it is standing on is NOT drawn",
},
"hill-eagle": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Mantled over a kill gripped in both feet, wings dropped and half-spread to cover it, the head down and turned side-on, the hooked bill pulling upward. What it holds is NOT drawn",
},
"scarp-raven": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head down and driving the bill into something held under one foot, the body low and level, the throat hackles loose. What it is working at is NOT drawn",
},
"mountain-chough": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head down with the curved red bill driven into the ground at full stretch, the body tipped forward over it, probing rather than pecking",
  "alert-alarm": "Head and body up and squared, the bill wide open mid-call, the throat feathers out, one wing just lifting off the flank - the whole bird committed to the noise",
},
"ptarmigan": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  graze: "Head down close over the ground, cropping, the body settled low and round on folded legs with the feathered feet under it",
  "alert-alarm": "Neck stretched straight up out of the round body to full height, the head small and high on it, the bill open mid-call, the whole bird suddenly tall",
},
"the-old-raven": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head down and driving the heavy bill into something held under one foot, the body low, the shaggy throat hackles stood out. What it is working at is NOT drawn",
  "snatch-escape": "Going away low and fast with something gripped crosswise in the bill, wings driving down hard, the feet drawn up tight under the body. What it has taken IS drawn, in the bill",
},
"the-bone-dropper": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  "snatch-escape": "Climbing away with something gripped in one foot and held in close under the body, the wings at the top of a hard downstroke, the head turned down and back toward it. What it has taken IS drawn, in the foot",
},
"bittern": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head and the whole long neck driven straight down and forward at full stretch, the bill closed on a fish held crosswise in it, the body still crouched back over the legs",
  rest: "Asleep, hunched right down into itself with the neck folded away out of sight entirely, standing on one leg with the other drawn up into the belly feathers, the bill laid back along the shoulder, eyes shut. NOT the upright bill-to-the-sky freeze",
},
"great-gull": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head down and pulling hard at something held under one foot, the neck straight and the bill open and working, wings half-lifted for balance. What it is pulling at is NOT drawn",
  rest: "Asleep sat down on its keel with the legs folded away out of sight under the body, feathers loosened and puffed out, the bill laid back in over the shoulder and buried in the back feathers, the visible eye a closed slit",
},
"black-backed-gull": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  feed: "Head down and hauling at something pinned under one foot, the heavy black-backed wings half-open for balance, the neck straight and the bill working. What it is pulling at is NOT drawn",
  rest: "Asleep and hunched right down with the head pulled back into the shoulders until there is no neck in the shape, the heavy dark back and the great bill making it wider than it is tall, feathers puffed, eyes shut",
},
"oystercatcher": {
  up: "In flight with the wings caught at the BOTTOM of a hard downstroke, fully spread and reaching down and forward, the primaries open at the tips, the body carried level and the feet tucked. THIS IS THE ONLY WINGBEAT FRAME ON THE SHEET - it stands for the whole beat, so it has to read as a bird flying under its own power all by itself. Not a glide, not a launch, not a landing: wings DOWN and working",
  graze: "Head down with the long straight bill driven vertically into the ground up to the base, the body tipped hard forward over it, the legs braced back",
  "alert-alarm": "Neck stretched up and forward, the head low and levelled, the orange bill wide open mid-call, the body tipped down onto the front of the legs",
  rest: "Asleep standing on one leg with the other drawn up out of sight into the belly feathers, the long straight bill laid back along the shoulder, head sunk down into the shoulders, eyes shut. The bill stays the one clear line in the shape",
},
"wrack-crab": {
  rest: "Asleep settled flat down onto the ground, all the legs folded in tight underneath the shell and both claws drawn in hard against the front of the body, the shell low, the eyestalks laid down flat. THE WHOLE ANIMAL IS VISIBLE ON TOP OF THE GROUND - nothing buried, nothing hidden under sand or weed, no empty shell",
  alert: "Risen up off the ground on all eight legs and turned square to the viewer, the high claw lifted higher still and opened wide above the line of the shell, the low claw drawn in tight across the front, both eyestalks up and forward",
  attack: "The high claw driven out and forward at full reach with the pincer wide open, the body lunging low behind it on the legs, the other claw still tucked in against the front of the body",
  bite: "THE CLOSING OF THE HIGH CLAW - the two halves of that one pincer shutting hard on nothing at full reach, the body braced low behind it on the legs. This is the CLAW closing",
  recover: "The high claw drawn back in and down to the front of the body, half closed, the legs settling the shell low and square again, the eyestalks still up",
  "move-a": "Scuttling contact pose A, TRAVELLING SIDEWAYS: the legs on the leading side reaching out and planting, the legs on the trailing side folded in close, the whole body carried across the cell edge-first with the claws held up clear. A crab does NOT walk forward - it goes sideways",
  "move-b": "Scuttling passing pose B, same sideways direction: the leading legs now folded and the trailing legs extended and pushing, the body further along the same line, same size as A",
  graze: "Down low over the ground with both claws working in to the front of the body, picking at what is in the weed under it. What it is picking at is NOT drawn",
  feed: "Feeding, down over something on the ground directly beneath it, both claws in to the mouthparts, the body low and braced over what it is working at. What it is feeding on is NOT drawn",
  "snatch-escape": "Going away fast and sideways with something clutched up in one claw and held in close under the body, all the legs driving, the shell tipped in the direction of travel. What it has taken is NOT drawn",
},
"devil-crab": {
  "move-a": "Scuttling contact pose A, TRAVELLING SIDEWAYS: the legs on the leading side reaching out and planting, the legs on the trailing side folded in close, the whole body carried across the cell edge-first with both heavy claws held up clear of the ground. A crab does NOT walk forward - it goes sideways",
  "move-b": "Scuttling passing pose B, same sideways direction: the leading legs now folded and the trailing legs extended and pushing, the body further along the same line, same size as A",
  rest: "Asleep settled flat down onto the ground, all eight legs folded in tight underneath the shell and both heavy claws drawn in hard against the front of the body, the shell low, the eyestalks laid down flat. THE WHOLE ANIMAL IS VISIBLE ON TOP OF THE GROUND - nothing buried, nothing worked down into sand or gravel, no empty shell",
  alert: "Risen up off the ground on all eight legs and turned square to the viewer, both heavy claws lifted and opened wide above the line of the shell, the eyestalks up and forward",
  attack: "One heavy claw driven out and forward at full reach with the pincer wide open, the body lunging low behind it on the legs, the other claw held cocked and open across the front",
  bite: "THE CLOSING OF THE LEADING CLAW - the two halves of that one pincer shutting hard on nothing at full reach, the body braced low behind it. This is the CLAW closing",
  recover: "Both claws drawn back in and down to the front of the body, half closed, the legs settling the shell low and square again, the eyestalks still up",
  graze: "Down low over the ground with both heavy claws working in to the front of the body, picking at what is under it. What it is picking at is NOT drawn",
  feed: "Feeding, down over something on the ground directly beneath it, both heavy claws in to the mouthparts, the body low and braced and taking up too much room. What it is feeding on is NOT drawn",
  "snatch-escape": "Going away fast and sideways with something clutched up in one heavy claw and held in close under the body, all the legs driving, the shell tipped in the direction of travel. What it has taken is NOT drawn",
},

// ---- THE TWO GREAT CRABS -------------------------------------------------
// THEIR CLAWS CAME BACK MANGLED EVERY TIME, AND THE GENERIC WORDING IS WHY.
// With no entry here every pose falls through to SAY, which is written for
// animals with a spine - and the fourth cell of the established sheet asks for
// "a closing bite with the jaws, head and neck committed". A crab has no jaws
// and no neck. Told to bite with a face it does not have, the generator invents
// one, and what it invents is built out of the claws.
//
// The second half of it is the asymmetry. The great crab's own description says
// one claw is twice the other, so across eight cells the big one changes sides,
// or both go big, or the two merge. A thing that must stay the same in every
// cell has to be STATED in every cell, so each pose below names which claw.
//
// THE COUNT IS FIXED AND SAID OUT LOUD: two claws, eight walking legs, no more.
"the-great-crab": {
  sweep: "A wide sideways SWEEP of the LARGE LEFT CLAW held closed, swung flat across the front of the body at full reach like a bar being shoved, the legs braced against the swing. The claw stays SHUT through this - it is a blow with the weight of the claw, not a grab",
  graze: "Down low over the ground with the SMALL RIGHT CLAW working in to the front of the body and the LARGE LEFT CLAW held out and clear to the side, picking at what is under it. What it is picking at is NOT drawn",
  idle: "Settled square and low on all eight walking legs, the cart-wide shell crusted white with salt and riding barnacles, the LARGE LEFT CLAW held closed and down in front of the body and the SMALL RIGHT CLAW tucked in beside it. EXACTLY TWO CLAWS AND EIGHT LEGS, no more of either. Unhurried",
  alert: "Turned square to face the viewer and risen slightly on the legs, the LARGE LEFT CLAW lifted up and open above the line of its own back and held there, the SMALL RIGHT CLAW drawn in tight. It is not retreating - the whole pose is waiting",
  attack: "The LARGE LEFT CLAW driven out and forward at full reach with the pincer wide open, the body lunging low behind it, the SMALL RIGHT CLAW folded in against the front. The large claw is the whole blow",
  bite: "THE CLOSING OF THE LARGE LEFT CLAW - the two halves of that one pincer shutting hard on nothing at full reach, the worn smooth edge meeting the other edge, the body braced behind it. This is the CLAW closing. The crab has NO JAWS, NO MOUTHPARTS RAISED, NO HEAD AND NO NECK - do not draw any",
  recover: "The LARGE LEFT CLAW drawn back in and down to the front of the body, half closed, the legs settling the shell square and low again",
  hit: "Rocked hard sideways: the shell tipped up off the legs on one side, both claws thrown wide and open, the legs on the struck side lifted clear, the whole mass going over and catching itself. No wound drawn",
  rest: "Closed right up and asleep: the body settled flat and low, all eight legs folded in tight against the underside, and both claws drawn in and folded flat across the front. The eyestalks laid down. The salt crust and the barnacles are the readable part of it. THE WHOLE CRAB IS IN FRAME AND WHOLE - every leg and both claws visible and folded, not hidden, not buried, not cropped, nothing covering it",
  death: "Dead and turned over onto its back, all eight legs curled in loosely over the pale underside, both claws slack and hanging open. No gore and no effects",
},
"the-great-devil-crab": {
  sweep: "A wide sideways SWEEP of one of the matched heavy claws held closed, swung flat across the front of the body at full reach, the legs braced against the swing. The claw stays SHUT - a blow with its weight, not a grab",
  graze: "Down low over the ground with both of the matched heavy claws working in to the front of the body, picking at what is under it. What it is picking at is NOT drawn",
  idle: "Settled square and low on all eight walking legs, the overgrown shell deep bruised red with the plates split along the seams and healed over in ridges, a pale filed line running the whole edge. BOTH CLAWS ARE THE LARGE ONE - a matched pair, each the size of the great crab's big one - held closed and down in front. EXACTLY TWO CLAWS AND EIGHT LEGS, no more of either",
  alert: "Turned square to face the viewer and risen on the legs, BOTH great claws lifted up and open above the line of its own back and held there. It does not go sideways out of the way. The waiting is the pose",
  attack: "BOTH great claws driven out and forward together at full reach with both pincers wide open, the body lunging low behind them, the ridged shell squared to the viewer",
  bite: "THE CLOSING OF BOTH GREAT CLAWS - each pincer's two halves shutting hard on nothing at full reach, the pale filed edges meeting, the body braced behind them. This is the CLAWS closing. The crab has NO JAWS, NO MOUTHPARTS RAISED, NO HEAD AND NO NECK - do not draw any",
  recover: "Both great claws drawn back in and down across the front of the body, half closed, the legs settling the split-and-healed shell square and low again",
  hit: "Rocked hard sideways: the shell tipped up off the legs on one side, both great claws thrown wide and open, the legs on the struck side lifted clear, the ridged mass going over and catching itself. No wound drawn",
  rest: "Closed right up and asleep: the body settled flat and low, all eight legs folded in tight against the underside, and both great claws drawn in and folded flat across the front - and even folded they are too much animal for the space. The eyestalks laid down, the healed ridges catching the light. THE WHOLE CRAB IS IN FRAME AND WHOLE - every leg and both claws visible and folded, not hidden, not buried, not cropped, nothing covering it",
  death: "Dead and turned over onto its back, all eight legs curled in loosely over the pale underside, both great claws slack and hanging open. No gore and no effects",
},
"ford-eel": {
  bite: "The jaws shut hard on nothing at full reach with the head driven straight out of the S-curve behind it, the body still curved and braced to hold whatever the jaws close on",
  alert: "The forward third of the body lifted clear off the ground and drawn back into a tight S over itself, the head held level and square at the viewer, the mouth open. The rest of the body still laid along the ground behind",
  "move-a": "Swimming contact pose A: the whole body thrown into deep even S-curves along its length, the head leading, travelling head-first. NO LEGS, NO FEET - an eel moves by waving its whole body",
  "move-b": "Swimming passing pose B: the same body with every curve reversed, the crests where the troughs were, head leading the same direction, same size as A",
  graze: "Head down hard into the ground with the snout pushed under and the forebody braced in a tight curve behind it, rooting for what is buried rather than cropping anything",
  rest: "Asleep knotted into itself in a tight close coil rather than stretched out, the head laid flat down across its own body, the mouth shut, none of the open S-curve of the idle left in it",
},
"silver-eel": {
  bite: "The jaws shut hard on nothing at full reach, the head driven straight out of the S-curve, the bright flank turned to the light, the body behind still curved and braced to hold",
  alert: "The forward third lifted clear and drawn back into a tight S, the bright flank turned to the light, the head level and square at the viewer, the mouth open",
  "move-a": "Swimming contact pose A: deep even S-curves down the whole length, head leading, travelling head-first. NO LEGS, NO FEET",
  "move-b": "Swimming passing pose B: every curve reversed, head leading the same direction, same size as A",
  graze: "Head down with the snout driven under into the ground, the forebody braced in a tight curve above it, rooting rather than cropping",
  rest: "Asleep knotted into itself in a tight close coil rather than stretched out, the bright flank uppermost, the head laid flat down across its own body, the mouth shut, none of the open S-curve of the idle left in it",
},
"conger": {
  feed: "Head down and jaws working on something held against the ground under a loop of its own body, the forebody curved over it, tearing rather than swallowing whole",
  rest: "Asleep and gone completely still, the heavy body laid slack along the ground in one loose curve, the head flat to the ground and the jaw shut, the eye open and unmoving the way an eel's is",
  alert: "The head and forward body raised clear of the ground and cocked back over itself ready to drive forward, the great jaw parted, the eye on the viewer",
  "move-a": "Swimming contact pose A: the heavy body in deep S-curves along its length, head leading, travelling head-first. NO LEGS, NO FEET",
  "move-b": "Swimming passing pose B: every curve reversed, head leading the same direction, same size as A",
  bite: "The jaws shut hard on nothing at full reach with the head and forward body driven straight out of the coil behind it, the body still curved and braced to hold whatever the jaws close on",
},
"old-conger": {
  feed: "The great head down and the heavy jaws working on something pinned under a loop of its own body, the forebody curved over it, tearing at it",
  alert: "The great head and the forward body hauled up clear and cocked back, the heavy jaw parted, the old eye fixed and unblinking on the viewer",
  "move-a": "Swimming contact pose A: the long heavy body in deep S-curves, head leading, travelling head-first. NO LEGS, NO FEET",
  "move-b": "Swimming passing pose B: every curve reversed, head leading the same direction, same size as A",
  bite: "The heavy jaws closing hard on nothing at full reach, the head driven straight out of the coil, the body behind still curved and braced to hold",
  rest: "Asleep and gone completely still, the long heavy body laid slack along the ground in one loose curve, the great head flat to the ground and the jaw shut, the eye open and unmoving the way an eel's is",
},
};

// The pose SET each of them wants, which is not what its current strip has:
// seven were drawn a frame short and gain an alert and a recover.
const CROSSING_POSES = {
  "the-tide-warden":   ["idle","cut-the-stick","alert","move-a","move-b","attack","recover","death"],
  "the-pilot":         ["idle","read-the-water","alert","move-a","move-b","attack","recover","death"],
  "the-drover":        ["idle","drive-the-road","alert","move-a","move-b","attack","recover","death"],
  "the-eel-cutter":    ["idle","lift-the-trap","alert","move-a","move-b","attack","recover","death"],
  "the-refuge-man":    ["idle","turn-from-the-wall","alert","move-a","move-b","attack","recover","death"],
  "the-bridge-mason":  ["idle","dress-the-stone","alert","move-a","move-b","attack","recover","death"],
  "the-reed-walker":   ["idle","part-the-reed","alert","move-a","move-b","attack","recover","death"],
  // ---- AND THE FOUR THAT WERE LEFT AT SIX ---------------------------------
  // This table began as a catch-up list: seven of the dead were a frame short
  // and were written up to eight, and these four were left describing whatever
  // their existing six-frame sheets already had. Nobody came back to them, so
  // the page went on asking for six because six was what they had in September.
  // By then the fowler had been redrawn to EIGHT and the table was asking for a
  // downgrade of a creature that had already been fixed.
  //
  // All four are eight now, and NONE OF THEM LOSES A FRAME IT ALREADY OWNS. The
  // standard eight for the dead is idle / work / alert / gait / gait / attack /
  // recover / death, but two of these do not walk and one of them has two work
  // poses, so each is topped up with what it is actually missing instead of
  // being forced into the same row. What every one of them gains is `alert` -
  // the moment it stops working and decides about you - which is the whole
  // point of the tier and which three of the four could not do.
  //
  // The ferryman is the one that needed more than a top-up: he is the only one
  // of the eleven with NO work pose at all, so every state he has resolves to
  // the same picture. `find-the-line` is his - see LINES for why it is not the
  // haul his idle already shows.
  "the-drowned-ferryman": ["idle","find-the-line","alert","move-a","move-b","attack","recover","death"],
  // HE CAME DOWN OFF THE ROPE, SO HE WALKS NOW (rome, 2026-09-21). This said a
  // man hanging under a scaffold does not walk anywhere, and that was true of
  // the creature as first written - migration 289 brought him down to work
  // standing, and nothing in the art followed. He is not in the server's ROOTED
  // set, so the world has been moving him the whole time and he slid. The gait
  // costs him `swing`, his windup: it was a second entry in STRIKE_POSES and the
  // driver cycles those, so this is a real frame given up, not a spare one.
  "the-scaffold-hand": ["idle","work-the-stone","alert","move-a","move-b","attack","recover","death"],
  // Already redrawn to eight. This row now matches what the creature carries
  // rather than what it used to.
  "the-fowler":        ["idle","rise-from-the-turf","move-a","move-b","attack","recover","death"],
  // ...AND SO DOES SHE. Same case: not in ROOTED, moved by the world, no gait
  // drawn. The two work poses were both worth keeping and only one can stay now
  // - `work-the-pan` is the one that goes. It is a real loss and worth naming:
  // it was unreachable for months because CALM_POSES kept only the first work
  // pose a creature owned, that was fixed on 2026-09-21, and it is being cut
  // three days later. Feeding a fire that went out is the better of the two.
  "the-salt-widow":    ["idle","feed-the-flue","alert","move-a","move-b","attack","recover","death"],
  // The three that were written and never drawn. Same eight as the others:
  // idle, the work, alert, the gait, the blow, the way out of it, the fall.
  "the-miller":        ["idle","work-the-water","alert","move-a","move-b","attack","recover","death"],
  "the-toll-clerk":    ["idle","shift-the-weight","alert","move-a","move-b","attack","recover","death"],
  "the-long-warden":   ["idle","turn-the-distance","alert","move-a","move-b","attack","recover","death"],
};

// TOPPING UP A STRIP THAT IS ALREADY GOOD, WHICH IS NOT THE SAME JOB.
//
// These eleven have approved art. Nothing here may replace it, so every set
// below names ONLY poses the creature does not already own — re-asking for a
// pose it has would overwrite a drawing somebody already signed off.
//
// The cutter takes 4, 6, 8, 9 or 12 cells and no other number, so a creature
// short of exactly one frame still costs a four-cell sheet. The two throwaway
// names earn those cells back rather than wasting them:
//
//   _anchor  cell 1, always. The creature's ORDINARY stance, drawn to match the
//            attached strip. It is not kept. It is there because a generator
//            asked for one lone pose invents its own scale, and a rest frame at
//            the wrong size is the one error that is invisible in the sheet and
//            obvious the moment the strip moves. Cut it, look at it beside the
//            real idle, and if they do not match, the other cells are wrong too
//            — throw the sheet out rather than the frame.
//   _spare   a second attempt at the sleeping pose from a different angle, for
//            the creatures with nothing else left to ask for. Keep whichever of
//            the two reads better as `rest` and delete the other.
//
// DELETE BOTH PNGs BEFORE BUILDING. build-mob-strips.mjs packs every .png in
// the folder, so a leftover _anchor.png becomes a real twelfth frame.
const SLEEP_TOPUP = {
  // ---- THE FOUR BIRDS ARE A FULL SHEET, NOT A TOP-UP ------------------------
  // EIGHT CELLS, AND THE EIGHT ARE NOT A CHOICE - they are what every bird in
  // the game already carries. The hill eagle, the eagle owl, the scarp raven,
  // the chough and the ptarmigan are all exactly this; the vultures are the
  // same with `feed` where `rest` goes. Match it and a coast bird flies like a
  // mountain bird, which is the whole point.
  //
  //   idle  up glide down landing  attack  rest  death
  //
  // The redraw that prompted this came back as idle/alert/up/down/attack/
  // recover/rest/death - eight cells, but two of them spent on states no bird
  // in this game owns, and GLIDE AND LANDING missing as a result. The driver
  // needs both or it takes the "no arc drawn: just fly" path, so those birds
  // had a bare beat and nothing else: no climb, no glide, no coming down.
  //
  // So `alert` and `recover` are not in this list. Nothing with feathers has
  // them, WATCH_POSES falls through to idle for the whole aviary already, and
  // buying them costs the arc.
  //
  // ORDER IS FLIGHT ORDER, not alphabetical: it is the order the sheet is read
  // in and the order the cut command names, so a mis-generated cell shows up as
  // an obviously wrong picture rather than a subtle one.
  "great-gull":        ["idle","up","glide","down","landing","attack","rest","death"],
  "black-backed-gull": ["idle","up","glide","down","landing","attack","rest","death"],
  "bittern":           ["idle","up","glide","down","landing","attack","rest","death"],
  // The oystercatcher had to be decided rather than copied. Its redraw came
  // back as a WALKER - a real gait pair - and the driver takes the gait first
  // (the travel branch reads move-a, and wings are only the else), so a bird
  // given both walks and never flies. It goes back to the aviary's eight.
  "oystercatcher":     ["idle","up","glide","down","landing","attack","rest","death"],

  // ---- THE ESTABLISHED EIGHT --------------------------------------------
  // This is the crossing's sheet and it is not up for redesign:
  //
  //     [ Idle     ] [ Threat ] [ Attack ] [ Closing bite ]
  //     [ Recovery ] [ Struck ] [ Sleep  ] [ Dead         ]
  //
  //   idle  alert  attack  bite  recover  hit  rest  death
  //
  // Earlier passes here proposed twelve cells, then nine, then three different
  // orderings with a gait in them. All of them were wrong and all of them cost
  // rome a round trip. The set below is the one that was already established;
  // read it off this comment and do not re-derive it.
  "grey-seal":            ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "bull-seal":            ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "ford-eel":             ["idle","alert","move-a","move-b","attack","graze","rest","death"],
  "silver-eel":           ["idle","alert","move-a","move-b","attack","graze","rest","death"],
  "conger":               ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "old-conger":           ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "wrack-crab":           ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "devil-crab":           ["idle","alert","move-a","move-b","attack","feed","rest","death"],
  "the-great-crab":       ["idle","alert","attack","bite","sweep","recover","rest","death"],
  "the-great-devil-crab": ["idle","alert","attack","bite","sweep","recover","rest","death"],
};


// --- the pose set --------------------------------------------------------
// THE BIRDS' EIGHT, WITH THE MEAL IN IT (2026-09-18).
//
// Every flyer was drawn before the fed event reached anything but a scavenger,
// so none of them has a frame for eating and all of them eat. Their eight cells
// were already full - four of the eight went on flight - and the first answer
// here was a four-cell top-up against the shipped art. That was wrong for a
// reason that is not mechanical: a frame generated in a second pass does not
// match the first pass, and ONE FULL SHEET IS THE ONLY WAY THE ART COMES BACK
// CONSISTENT (rome's ruling, and the reason every creature in the game was made
// this way). Nothing gets dropped to pay for it either.
//
// The cell comes from the WINGBEAT. `up` and `down` are one drawing now - two
// names on one frame index, which the strip builder does through ALIAS - so the
// beat costs one cell instead of two and the meal takes the one it gives back.
// The glide and the landing are untouched, so the flight arc still plays.
const BIRD_SHEETS = {
  "bittern":            ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "great-gull":         ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "black-backed-gull":  ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "eagle-owl":          ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "hill-eagle":         ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "scarp-raven":        ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  // the ones the freed cell cannot cover twice: each is short the meal AND the
  // thing it is named for, so the meal goes in and the rest waits for a sheet.
  "mountain-chough":    ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "oystercatcher":      ["idle", "up", "glide", "landing", "attack", "graze", "rest", "death"],
  "ptarmigan":          ["idle", "up", "glide", "landing", "attack", "graze", "rest", "death"],
  "the-old-raven":      ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "the-bone-dropper":   ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
};

// THE REDRAW SET (2026-09-18). Creatures already drawn whose sheets cannot
// answer something the world makes them do.
//
// NO STRUCK FRAME AND NO RECOVERY. Both are out by ruling, and between them
// they were holding two cells on the sheets that had them. That is where these
// meals and sleeps come from - and it is also how three adders finally get a
// death frame, which they have never had in the game: they could be killed but
// not seen to die.
//
// Everything else each creature already carries is kept.
// NOTHING IN THESE TABLES MAY NAME A RULED-OUT FRAME (rome, 2026-09-21), and
// the table and the guard have to agree about WHICH. They did not: hit is the
// frame that is out - the flinch when a blow lands - and recover, the settle
// after the creature's own swing, stays. I read it backwards and purged the
// wrong one out of sixteen lists, which is how eight drawn sheets lost a real
// cell. Restored, with hit gone instead.
const REDRAW = {
  "thorn-man": ["idle", "keep-the-post", "alert", "move-a", "move-b", "attack", "hold", "death"],
  "blossomed-thornback": ["idle", "alert", "bristle", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "tallow-back": ["idle", "alert", "dig", "feed", "rest", "move-a", "move-b", "attack", "death"],
  "bell-slough": ["idle", "lurk", "alert", "rest", "move-a", "move-b", "attack", "hold", "death"],
  "saddled-pony": ["idle", "look-round", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "the-seamstress": ["idle", "shoulder-the-pig", "drag-him-off", "alert", "move-a", "move-b", "attack", "death"],
  // THE SIX PLACES OFF THE NORTH ROAD (2026-12-23): thirty-three creatures, death last; nine
  // people and three cats, whom nothing can kill, with a frame for each thing they do.
  "fallow-doe": ["idle", "alert", "rest", "graze", "move-a", "move-b", "attack", "death"],
  "white-doe": ["idle", "alert", "rest", "graze", "move-a", "move-b", "attack", "death"],
  "red-squirrel": ["idle", "alert", "bury", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "thornback": ["idle", "alert", "bristle", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "long-hare": ["idle", "alert", "snatch-escape", "feed", "rest", "move-a", "move-b", "attack", "death"],
  "the-chalk-man": ["idle", "rise", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "slough": ["idle", "lurk", "alert", "rest", "move-a", "move-b", "attack", "hold", "death"],
  "heaper": ["idle", "pat-the-dam", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "under-rower": ["idle", "look-up", "hold", "alert", "move-a", "move-b", "attack", "death"],
  "candle-eater": ["idle", "alert", "dig", "feed", "rest", "move-a", "move-b", "attack", "death"],
  "badger": ["idle", "alert", "feed", "rest", "move-a", "move-b", "attack", "hold", "death"],
  "old-badger": ["idle", "alert", "feed", "rest", "move-a", "move-b", "attack", "hold", "death"],
  "the-tall-stag": ["idle", "alert", "stand-at-bay", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "down-pony": ["idle", "alert", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "rabbit": ["idle", "alert", "thump", "graze", "rest", "move-a", "move-b", "attack", "death"],
  "buzzard": ["idle", "up", "glide", "landing", "attack", "feed", "rest", "death"],
  "the-grey-dam": ["idle", "rest", "rise", "alert", "feed", "move-a", "move-b", "attack", "death"],
  "farm-pig": ["idle", "look-up", "graze", "rest", "call", "move-a", "move-b", "attack", "death"],
  "lake-duck": ["idle", "up", "glide", "landing", "attack", "graze", "rest", "death"],
  "wet-pony": ["idle", "look-round", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "beater": ["idle", "knock", "listen", "alert", "move-a", "move-b", "attack", "death"],
  "master-beater": ["idle", "knock", "hold-up-a-hand", "alert", "move-a", "move-b", "attack", "death"],
  "netman": ["idle", "mend-the-net", "throw-the-net", "alert", "move-a", "move-b", "attack", "death"],
  "the-huntsman": ["idle", "read-the-print", "blow-the-horn", "alert", "move-a", "move-b", "attack", "death"],
  "mound-keeper": ["idle", "lie-in-state", "rise", "alert", "move-a", "move-b", "attack", "death"],
  "black-mound-keeper": ["idle", "lie-in-state", "rise", "alert", "move-a", "move-b", "attack", "death"],
  "hauler": ["idle", "carry-the-block", "show-the-palms", "alert", "move-a", "move-b", "attack", "death"],
  "head-hauler": ["idle", "carry-the-block", "cut-himself-out", "alert", "move-a", "move-b", "attack", "death"],
  "bench-man": ["idle", "choose-a-stone", "let-it-go", "alert", "move-a", "move-b", "attack", "death"],
  // the further north (2026-12-26)
  "the-stander": ["idle", "come-down", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "the-goat-wife": ["idle", "talk", "move-a", "move-b", "turn-a-cheese", "milk", "taste", "turn-the-back"],
  "the-goatherd": ["idle", "talk", "move-a", "move-b", "blow-the-horn", "throw-a-pebble", "work-the-loom", "turn-the-back"],
  "the-ploughwoman": ["idle", "talk", "move-a", "move-b", "tie-the-shell", "comb-the-heap", "ease-the-shoulders", "darn-the-strap", "turn-the-back"],
  "the-waller": ["idle", "weigh-a-stone", "whistle", "alert", "move-a", "move-b", "attack", "death"],
  "lace-picker": ["idle", "untie", "come-up", "alert", "move-a", "move-b", "attack", "death"],
  "the-quarry-master": ["idle", "sight-along-the-wall", "rise", "alert", "move-a", "move-b", "attack", "death"],
  "the-old-farmer": ["idle", "talk", "move-a", "move-b", "brush-a-pig", "count-the-jaws", "shake-the-blanket", "sit-at-the-table", "turn-the-back"],
  "the-weaver": ["idle", "talk", "move-a", "move-b", "cut-the-nettles", "work-the-loom", "set-out-acorns", "turn-the-back"],
  "the-young-farmer": ["idle", "talk", "move-a", "move-b", "fill-the-bucket", "up-the-ladder", "change-the-flowers", "watch-the-window", "turn-the-back"],
  "the-widow": ["idle", "talk", "move-a", "move-b", "pick-the-grubs", "set-the-pans", "grind-the-billhook", "turn-the-back"],
  "the-smith": ["idle", "talk", "move-a", "move-b", "turn-a-shoe", "oil-the-tongs", "stand-cap-in-hand", "hold-the-tray", "turn-the-back"],
  "the-baker": ["idle", "talk", "move-a", "move-b", "work-the-peel", "sit-shoes-off", "sell-the-loaves", "turn-the-back"],
  "the-tanner": ["idle", "talk", "move-a", "move-b", "turn-the-pit", "scrape-her-arms", "show-the-leather", "sit-with-a-mug", "turn-the-back"],
  "the-carter": ["idle", "talk", "move-a", "move-b", "mend-the-axle", "punch-the-strap", "ask-the-trestles", "lay-out-the-road", "turn-the-back"],
  "the-lamplighter": ["idle", "talk", "move-a", "move-b", "trim-the-wick", "up-the-ladder", "prop-the-flower", "ask-after-lamps", "turn-the-back"],
  "the-boat-keeper": ["idle", "talk", "move-a", "move-b", "splice-a-rope", "scrape-an-oar", "look-out-over-it", "turn-the-back"],
  "the-letter-cutter": ["idle", "talk", "move-a", "move-b", "cut-the-letters", "clean-the-letters", "look-at-you", "turn-the-back"],
  "the-islander": ["idle", "talk", "move-a", "move-b", "weed-one-row", "scrub-the-step", "sit-with-room", "sit-at-supper", "turn-the-back"],
  "the-ginger-cat": ["idle", "lie-in-the-sun", "wait", "hunt", "keep-dry", "arch", "move-a", "move-b"],
  "the-tabby": ["idle", "lie-in-the-sun", "wait", "hunt", "keep-dry", "arch", "move-a", "move-b"],
  "the-white-cat": ["idle", "lie-in-the-sun", "wait", "hunt", "keep-dry", "arch", "move-a", "move-b"],
  "reiver": ["idle", "shoulder-the-pig", "drag-him-off", "alert", "move-a", "move-b", "attack", "death"],
  "straw-man": ["idle", "keep-the-post", "alert", "move-a", "move-b", "attack", "hold", "death"],
  // UNTHANK'S PEOPLE AND DOGS (2026-12-22, unthank.ts). Nothing can fight or kill them, so no
  // blow and no death: a frame for each thing the game says they are doing, room by room.
  "the-reeve": ["idle", "talk", "move-a", "move-b", "write", "pin-the-notice", "sit-with-a-mug", "turn-the-back"],
  "the-skinner": ["idle", "talk", "move-a", "move-b", "scrape-the-hide", "choose-a-knife", "sell-the-wire", "sit-with-a-mug", "turn-the-back"],
  "the-bonesetter": ["idle", "talk", "move-a", "move-b", "kneel-in-the-beds", "wipe-the-table", "look-down-a-throat", "feel-a-wrist", "turn-the-back"],
  "the-alewife": ["idle", "talk", "move-a", "move-b", "taste-the-pot", "ladle-it-out", "turn-the-fish", "turn-the-back"],
  "the-old-drover": ["idle", "talk", "move-a", "move-b", "sit-hat-down", "lean-and-watch", "tell-him-wrong", "turn-the-harmonica", "play"],
  "the-wright": ["idle", "talk", "move-a", "move-b", "pace-it-out", "bend-to-the-model", "peg-the-trestle", "swing-the-mallet", "draw-in-the-ale"],
  "the-grey-dog": ["idle", "lie-and-watch", "look-up", "sit", "bark", "move-a", "move-b", "rest"],
  "the-black-dog": ["idle", "lie-and-watch", "nose-the-hand", "sit", "bark", "move-a", "move-b", "rest"],
  // THE NORTH ROAD AND GODLEAVE (2026-12-22), eleven new sheets, death last. Each spare cell
  // is that creature's own odd thing. "swing" is the wind-up of the "attack" after it, as the
  // digger's. The Alderman never walks: he stands, he counts, he calls.
  "gaze-hound": ["idle", "watch", "alert", "rest", "feed", "move-a", "move-b", "attack", "death"],
  "the-pale-courser": ["idle", "watch", "alert", "rest", "feed", "move-a", "move-b", "attack", "death"],
  "hookman": ["idle", "look-down-the-road", "alert", "move-a", "move-b", "take-hold", "attack", "death"],
  "the-old-hookman": ["idle", "watch", "alert", "move-a", "move-b", "take-hold", "attack", "death"],
  "the-bridge-holder": ["idle", "ask-the-toll", "alert", "move-a", "move-b", "attack", "sweep", "death"],
  "lodger": ["idle", "smooth-the-blanket", "rise", "alert", "move-a", "move-b", "attack", "death"],
  "the-landlord": ["idle", "count-heads", "rise", "alert", "move-a", "move-b", "attack", "death"],
  "door-tier": ["idle", "tie-the-way", "alert", "move-a", "move-b", "pay-out-the-cord", "attack", "death"],
  "the-first-tier": ["idle", "tie-the-way", "alert", "move-a", "move-b", "pay-out-the-cord", "attack", "death"],
  "the-bellman": ["idle", "listen", "ring", "alert", "move-a", "move-b", "attack", "death"],
  "the-alderman": ["idle", "count-the-hands", "look-down-the-road", "call", "alert", "attack", "sweep", "death"],
  // THE CAVE UNDER THE WOOD (mig 409, 2026-11-24): eleven new sheets, death last. HAND-BUILT
  // off the hush's, the capercaillie's and the strand thief's prompts: output/imagegen/<id>-prompt.txt.
  "cave-cougar": ["idle", "lurk", "alert", "move-a", "move-b", "attack", "feed", "rest", "death"],
  "mole-hound": ["idle", "listen", "alert", "rest", "feed", "move-a", "move-b", "attack", "death"],
  "river-gulper": ["idle", "alert", "hold", "attack", "sweep", "move-a", "move-b", "death"],
  "cave-spider": ["idle", "alert", "move-a", "move-b", "attack", "sweep", "feed", "death"],
  "cave-bat": ["idle", "alert", "move-a", "move-b", "attack", "sweep", "rest", "death"],
  "digger": ["idle", "call", "alert", "move-a", "move-b", "attack", "sweep", "snatch-escape", "death"],
  "the-lamp-man": ["idle", "trim-the-wick", "alert", "move-a", "move-b", "attack", "sweep", "shutter", "death"],
  "stone-brood": ["idle", "alert", "rest", "feed", "move-a", "move-b", "attack", "sweep", "death"],
  "stone-sleeper": ["idle", "alert", "rest", "move-a", "move-b", "attack", "sweep", "death"],
  "grubbet": ["idle", "alert", "rest", "feed", "move-a", "move-b", "attack", "death"],
  "stone-hog": ["idle", "alert", "rest", "graze", "move-a", "move-b", "attack", "death"], // mig 415
  "pale-salamander": ["idle", "alert", "rest", "graze", "move-a", "move-b", "attack", "death"],
  "polecat": ["idle", "alert", "rest", "feed", "move-a", "move-b", "attack", "death"],
  "cave-crayfish": ["idle", "alert", "graze", "move-a", "move-b", "attack", "sweep", "death"],
  "stone-mites": ["idle", "alert", "graze", "move-a", "move-b", "attack", "sweep", "death"],
  // THE HUSH (2026-11-19), new in the wood: the follower's sheet, 8 frames, death last.
  // HAND-BUILT off the follower's prompt: output/imagegen/the-hush-prompt.txt.
  "the-hush": ["idle","alert","listen","feed","move-a","move-b","attack","death"],
  // THE CAPERCAILLIE (2026-11-19), new in the wood: the ptarmigan's bird sheet plus the alarm call
  // its sheet never had. HAND-BUILT off the ptarmigan's prompt: output/imagegen/capercaillie-prompt.txt.
  "capercaillie": ["idle","up","glide","landing","alert-alarm","attack","graze","rest","death"],
  // THE FEVER RAT (rome, 2026-11-01): a boss rat sheet. No sweep: a second blow
  // breaks a rat's body. ITS PROMPT IS HAND-BUILT from the rat king's
  // (output/imagegen/fever-rat-prompt.txt off rat-king-prompt.txt): the tool's
  // generic wording drew it nothing like the game's rats. Use that file.
  "fever-rat": ["idle","watch","alert","move-a","move-b","attack","feed","death"],
  "the-woodward": ["idle","watch","alert","move-a","move-b","attack","sweep","death"],
  // The carrier's sheet as cut on 2026-10-20 (output/.../road-carrier/sheet-order.json);
  // the tool had no record and put death fifth.
  "road-carrier": ["idle","check-the-satchel","set-down-the-load","alert","move-a","move-b","attack","death"],
  // THE TWO HYENAS SLEEP (rome, 2026-10-29: asleep after a meal they showed
  // their feed frame, standing). Nine cells each, no recover: each keeps its
  // shipped frames in their cut order and gains a sleeping frame before death;
  // the grave-hyena's recover goes, and its ninth is the laugh it is known for
  // (the dinner call and the keening over its own dead, ai.ts).
  "grave-hyena": ["idle","alert","feed","move-a","move-b","attack","laugh","rest","death"],
  "dire-hyena":  ["idle","alert","feed","guard-the-kill","move-a","move-b","attack","rest","death"],
  // ONE EATING FRAME FOR THE BEAR (rome, 2026-10-21). It hunts and forages, so it
  // was asked for feed AND graze - and with no carcass and no ground drawn the
  // two came back as the same head-down bear. Foraging shows the feed frame.
  "brown-bear":         ["idle", "move-a", "move-b", "attack", "feed", "rest", "inspect-upright", "death"],
  "a-lymer": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "cave-lion": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "ermine": ["idle","inspect-upright","rest","feed","move-a","move-b","attack","death"],
  "fen-viper": ["idle","alert","watch","rest","bask","graze","attack","death"],
  "feral-goat": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "gill-adder": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "glutton": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "hill-fox": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "hill-wolf": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "coyote": ["idle","alert","rest","feed","move-a","move-b","attack","death"], // the grey wolf's sheet, as cut
  "lead-wolf": ["idle","rest","hold-ground","feed","move-a","move-b","attack","death"],
  // THE OLD GREY (mig 323): the boss behind the moon door. Its pack feeds it, so
  // no eating frame; it holds its lie, so hold-ground.
  "the-old-grey": ["idle","alert","rest","hold-ground","move-a","move-b","attack","death"],
  "lynx": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "marsh-hound": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "mountain-hare": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "old-billy": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "red-hind": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "red-stag": ["idle","rest","hold-ground","graze","move-a","move-b","attack","death"],
  "snow-fox": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "snow-hare": ["idle","alert","rest","graze","move-a","move-b","attack","death"],
  "stone-adder": ["idle","watch","rest","bask","move-a","move-b","attack","death"],
  // redrawn 2026-10-20 to the cutthroat's and the carrier's layout: own poses, then alert, walk, one attack
  "strand-thief": ["idle","graze","snatch-escape","alert","move-a","move-b","attack","death"],
  "the-blue-fox": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "the-dancer": ["idle","alert","feed","move-a","move-b","twisting-leap","attack","death"],
  "the-gravid-adder": ["idle","watch","rest","bask","move-a","move-b","attack","death"],
  "the-old-glutton": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "the-raiding-fox": ["idle","rest","feed","move-a","move-b","snatch-escape","attack","death"],
  "the-tom": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
  "the-wrecker": ["idle","alert","graze","move-a","move-b","snatch-escape","attack","death"],
  // the sheet orders of the 2026-10-20 redo, read off the strips they replace
  "the-keeper-of-the-holding": ["idle","hold-ground","alert","check-the-keys","move-a","move-b","attack","death"],
  "the-bellfounder": ["idle","rake-the-melt","watch","alert","move-a","move-b","attack","death"],
  "the-drowned": ["idle","take-hold","alert","move-a","move-b","attack","listen","death"],
  "drowned-hulk": ["idle","take-hold","alert","move-a","move-b","attack","sweep","death"],
  // the barrow-wight and the cantor had no recorded sheet, so the tool invented
  // an eight with no sweep and death fifth (2026-10-27). These are the nine
  // frames they ship, in the order of the strips, death last.
  "twice-dead": ["idle","rise","listen","alert","move-a","move-b","attack","sweep","death"],
  "marrow-cantor": ["idle","listen","hold-the-note","alert","move-a","move-b","attack","sweep","death"],
  // ...and the reed walker, whose invented list had recover and no keep-pace or sweep
  "the-reed-walker": ["idle","part-the-reed","keep-pace","alert","move-a","move-b","attack","sweep","death"],
  // the refuge man, the sapper and the skeleton, redone on clear backgrounds
  // (rome, 2026-10-27): the orders of the strips they replace
  "the-refuge-man": ["idle","turn-from-the-wall","hold-the-door","alert","move-a","move-b","attack","sweep","death"],
  "the-sapper": ["idle","work-the-face","listen","alert","move-a","move-b","attack","death"],
  "the-cook": ["idle","hone-the-blade","wipe-the-blade","alert","move-a","move-b","attack","death"],
  "skeleton": ["idle","listen","alert","move-a","move-b","attack","sweep","death"],
  // the scaffold hand, redone on a clear background (rome, 2026-10-29): its
  // strip's order, the recover cell given to the reach it already had written
  "the-scaffold-hand": ["idle","work-the-stone","alert","move-a","move-b","attack","reach-for-the-span","death"],
  "thrice-dead": ["idle","rise","alert","move-a","move-b","attack","sweep","death"],
  "wildcat": ["idle","alert","rest","feed","move-a","move-b","attack","death"],
};

let poses = given.length ? given : REDRAW[id] ? REDRAW[id] : BIRD_SHEETS[id] ? BIRD_SHEETS[id] : SLEEP_TOPUP[id] ? SLEEP_TOPUP[id] : CROSSING_POSES[id] ? CROSSING_POSES[id] : (() => {
  const p = flyer ? ["idle", "up", "down", "glide", "landing"] : ["idle", "move-a", "move-b"];
  p.push("attack");
  // EVERY set the world puts this one in, in WANTS order, rather than the one
  // set a hand happened to remember.
  for (const [set, frame] of WANTS) if (inSet(set) && !p.includes(frame) && p.length < 7) p.push(frame);
  p.push("death");
  // keep whatever species pose it already had, if there is room
  // ...and a pose it already owns is only worth re-asking for if it is still
  // allowed. This named "hit" and not "recover", so a creature that had one kept
  // being handed it back - the guard and this line disagreed. Driven off
  // RULED_OUT now, so there is one place the ruling lives.
  for (const h of had) if (p.length < 8 && !p.includes(h) && !RULED_OUT[h]) p.push(h);
  return p.slice(0, 8);
})();

// --- A REDRAW KEEPS THE SHEET'S ORDER (rome, 2026-10-16) --------------------
// The order a sheet was drawn in is the order it is cut in, and it is NOT the
// order the poses sit in the shipped strip: a strip gains poses at its end when
// a sheet is topped up, so the pilot's strip reads idle, move-a, move-b,
// attack, death, read-the-water... while his sheet was drawn with death last.
// A redraw prompt was once built off the strip order and moved his death to
// cell 5. So: hand this the same poses as a recorded sheet in another order and
// the recorded order wins, out loud; and with no record, death goes last, as it
// does on every sheet the game was built from.
if (given.length) {
  const recorded = REDRAW[id] || BIRD_SHEETS[id] || SLEEP_TOPUP[id] || CROSSING_POSES[id];
  const same = recorded && recorded.length === poses.length && recorded.every((p) => poses.includes(p));
  if (same && recorded.join(" ") !== poses.join(" ")) {
    console.error(`  ORDER KEPT: ${id}'s sheet is recorded as [${recorded.join(" ")}] - using that, not [${poses.join(" ")}]`);
    poses = recorded.slice();
  } else if (!recorded && poses.includes("death") && poses[poses.length - 1] !== "death") {
    console.error(`  ORDER KEPT: death moved to the last cell, where every sheet has it`);
    poses = poses.filter((p) => p !== "death").concat("death");
  }
}

// --- THE SHEET IS CHECKED AGAINST THE WORLD BEFORE IT IS PRINTED -----------
// This runs on EVERY pose list, including a hand-written one out of the tables
// above and one typed on the command line, because the hand-written ones are
// exactly where the misses came from.
{
  const missing = [], why = [], wasted = [];
  // WHAT THE CREATURE WILL OWN WHEN THIS SHEET IS CUT, not what is on the sheet.
  // A top-up carries only the new frames, so judging the sheet alone reports
  // every pose already shipped in the strip as missing.
  const ends = poses.filter((p) => p[0] !== "_").concat(had.filter((h) => !poses.includes(h)));
  for (const [set, frame, reader, list] of WANTS) {
    if (!inSet(set)) continue;
    // An eating row is answered by EITHER eat frame - the driver resolves one
    // per creature and the fed event uses that one, so a grazer drawn grazing is
    // not also short a `feed`.
    const has = EAT.includes(frame) ? eats(ends) : ends.includes(frame);
    // Shadowing cuts BOTH ways, and the second way is the expensive one:
    //   - not drawn and unreachable -> not a gap. Saying MISSING would send a
    //     sheet back to be redrawn for a cell that could only sit unused.
    //   - DRAWN and unreachable -> a wasted cell on a sheet about to be made.
    //     Four of the first ten specced this way carried one: a seal with both
    //     `rest` and `feed` shows the rest and never the feed, because
    //     CALM_POSES stops at the first match.
    const beaten = shadowedBy(list, ends.filter((p) => p !== frame || !has), frame);
    const dead = has && list && shadowedBy(list, ends, frame);
    why.push(set + " -> " + frame +
      (dead ? "  DEAD CELL, \"" + dead + "\" is picked first"
            : has ? ""
            : beaten ? "  n/a, \"" + beaten + "\" is picked first" : "  MISSING"));
    if (!has && !beaten) missing.push(frame + " (" + set + ": " + reader + ")");
    if (dead) wasted.push(frame + " (never shown: \"" + dead + "\" wins that slot)");
  }
  for (const pose of poses) if (DEAD_NAMES[pose]) {
    console.error("\n  " + pose + " is a dead name: " + DEAD_NAMES[pose] +
      ". That cell could never be shown.\n");
    process.exit(2);
  }
  for (const pose of poses) if (RULED_OUT[pose]) {
    console.error("\n  " + pose + " is " + RULED_OUT[pose] +
      ". Do not spec it on a new sheet; spend the cell on what the creature does.\n");
    process.exit(2);
  }
  console.error("  " + id + "  [" + poses.join(" ") + "]");
  for (const w of why) console.error("    " + w);
  if (missing.length) console.error("    ^ the sheet does not answer: " + missing.join(", "));
  if (wasted.length) console.error("    ^ WASTED CELLS: " + wasted.join(", "));
  if (!why.length) console.error("    (in no set that wants a frame)");
}

const COLS = { 4: 2, 6: 3, 8: 4, 9: 3, 12: 4, 14: 4, 16: 4, 18: 6 }[poses.length]; // 16 = 4x4 and 14 = 4x4 with two empty cells, 18 = 6x3: the drakes on one sheet, so every frame is one animal (2026-12-05)
if (!COLS) { console.error(poses.length + " poses — the cutter takes 4, 6, 8, 9, 12, 16 or 18"); process.exit(2); }
const ROWS = Math.ceil(poses.length / COLS);
const W = COLS * 512, H = ROWS * 512;

// --- the creature's own words --------------------------------------------
// A CACHE, BECAUSE D1 IS A REMOTE AND THE DESCRIPTION IS THE ONE THING THAT
// MUST BE EXACT. Generating the whole crossing book is 31 creatures and up to
// 40 wrangler calls, and on 2026-09-12 that run came back with FIVE creatures
// silently carrying "[PASTE THE IN-GAME DESCRIPTION HERE]" — the remote had
// started throttling somewhere in the middle. Nothing failed loudly; the prompts
// looked fine at a glance and would have generated five creatures with no
// subject paragraph at all.
//
// So every successful read is kept, and a failed read falls back to the last
// good one rather than to a placeholder. A cached description can go stale if
// the prose is edited, which is why the fallback SAYS it is using the cache.
const CACHE = path.join(GAME, ".mob-desc-cache.json");
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE, "utf8")); } catch {}

// DESCRIPTIONS A MIGRATION HAS CHANGED BUT PROD HAS NOT SEEN YET.
//
// The subject paragraph is read from D1 --remote, which is the right default:
// that prose is the creature and paraphrasing it is how one stops looking like
// itself. But it means a description rewritten in an unshipped migration is
// invisible here, and the prompt then argues with its own pose list - the
// scaffold hand's poses said he stands while his description still said he hung
// upside down in a harness.
//
// So an entry here wins over D1 until its migration ships. DELETE THE ENTRY the
// moment it does, or this quietly becomes the thing that overrides live prose.
const NOT_ON_PROD = new Set(["the-stander", "the-waller", "lace-picker", "the-ploughwoman", "the-goat-wife", "the-goatherd", "thorn-man", "blossomed-thornback", "tallow-back", "bell-slough", "saddled-pony", "the-seamstress", "the-reeve", "the-skinner", "the-bonesetter", "the-alewife", "the-old-drover", "the-wright", "the-grey-dog", "the-black-dog", "gaze-hound", "the-pale-courser", "hookman", "the-old-hookman", "the-bridge-holder", "lodger", "the-landlord", "door-tier", "the-first-tier", "the-bellman", "the-alderman",
  "fallow-doe", "white-doe", "red-squirrel", "thornback", "long-hare", "the-chalk-man", "slough", "heaper", "under-rower", "candle-eater", "badger", "old-badger", "the-tall-stag", "down-pony", "rabbit", "buzzard", "the-grey-dam", "farm-pig", "lake-duck", "wet-pony", "beater", "master-beater", "netman", "the-huntsman", "mound-keeper", "black-mound-keeper", "hauler", "head-hauler", "bench-man", "the-quarry-master", "the-old-farmer", "the-weaver", "the-young-farmer", "the-widow", "the-smith", "the-baker", "the-lamplighter", "the-tanner", "the-carter", "the-boat-keeper", "the-islander", "the-ginger-cat", "the-tabby", "the-white-cat", "reiver", "straw-man"]); // until migration 437
const PENDING_DESC = {
  // the further north, not built yet (2026-12-26)
  "the-stander": "A grey bird as tall as the stones, standing among them with its legs together and its beak straight up, so that you have walked past it once already. Its feathers lie one over another like slates, and there is lichen on them. The eye has moved.",
  "the-waller": "A wide, slow man in a goatskin with the wool turned in, white to the elbow with stone dust, and a hammer with a long handle through his belt. He has a stone in his hands. He is looking at you to see whether you would fit.",
  "lace-picker": "A thick black body as smooth as an eel's and as long as a cart, with a flat face at the end of it that is mostly mouth. It has two thin arms. At the ends of them are the longest and cleverest fingers you have ever seen, and they do not keep still.",
  "the-ploughwoman": "A big, cheerful woman, red in the neck, with a groove across each shoulder that her shirt has taken the shape of. Her boots are twice the size of her feet with earth. She stands as if she were waiting for four other people to be ready.",
  "the-goat-wife": "A short, solid woman with forearms like a smith's and a very clean apron. She smells of smoke and sour milk. There is a small knife hung at her waist, and she looks at your hands before she looks at the rest of you.",
  "the-goatherd": "A long, quiet man in a coat of goat hair, brown and white, that he plainly made himself, and made well. He has a crook and a horn. He takes some time to start talking, like a person getting out something they do not often use.",
  // six rare forms, not built yet (2026-12-25)
  "thorn-man": "A coat stuffed with blackthorn, buttoned up wrong, with sacking for a face. The thorns have come out through every seam, and through the sacking. Somebody wanted this field left alone more than most.",
  "blossomed-thornback": "A boar as big as a bullock, with a whole hawthorn grown up out of its back, and the hawthorn is in flower, white from end to end. You can smell it from here. The thorns are still there, underneath.",
  "tallow-back": "A pale bald animal with great flat digging hands and no eyes, and a shell on its back as thick as your wrist. The shell is candle wax, yellow and white, run and set and run again. It must have been a very long time about it.",
  "bell-slough": "A toad the size of a cow, caked in grey mud, with its mouth not quite shut. There is a bell in there, a church one, wedged in with the open end outward. It tolls once, low down, when the toad shifts its weight.",
  "saddled-pony": "A small neat black pony with the water running out of its mane, saddled and bridled, and nobody with it. The leather has rotted soft and green. One stirrup hangs just at the height for your foot.",
  "the-seamstress": "A thin hard woman with rags tied round her boots, in a jack that is all small square patches, every one of them sewn on straight. She has a pair of iron shears as long as her forearm, and she carries them shut.",
  // THE SIX PLACES OFF THE NORTH ROAD (2026-12-23), until migration 437
  "fallow-doe": "A small neat deer, red-brown and spotted white along the back, with a black line down the tail that never stops moving. She has her head up more than she has it down.",
  "white-doe": "A fallow doe, white from nose to heel, with dark eyes and a pink edge to her ears. The rest of the herd keeps a little way off from her, as if she had told them to.",
  "red-squirrel": "Red as a brick, with a tail as long as the rest of it and tufts on its ears. It holds what it is eating in both hands.",
  "thornback": "A boar as high as your chest, and very old, with a hawthorn bush grown up out of its back. The roots go in between the ribs. The thorns are as long as your finger, and they move when it breathes.",
  "long-hare": "A gaunt grey hare as tall as you are, standing upright on its hind legs with its hands hanging in front of it. Its ribs show. It holds quite still, and only the nose goes.",
  "the-chalk-man": "A huge stooped man of broken chalk, half as tall again as you, and he has come up out of the hill with the turf still on him, hanging off his head and shoulders like a hide. Black flints stick out of his back and his knuckles. His face is two holes and a long slot, cut with a spade.",
  "slough": "A toad the size of a cow, caked in grey mud, with a mouth that goes all the way round. The eyes stand up on top of it like two wet stones.",
  "heaper": "A great hunched thing of mud and black roots, with arms like tree trunks and hardly any head. It goes along slowly, patting at things with the flat of its hand to find out where they leak.",
  "under-rower": "A drowned man, white and swollen, in what is left of a jersey, with weed in his hair and his eyes wide open. He has a boatman's hands. The lake runs out of him and does not stop.",
  "candle-eater": "A pale bald animal as big as a dog, with great flat digging hands and no eyes, only skin where they would go. Its face is turned up, and its mouth is a little open. There is old tallow all round it.",
  "badger": "Low, wide and grey, with a striped face and a great deal of forearm. It moves as if the ground belonged to it, and in this part of the wood it has a case.",
  "old-badger": "Broad as a hearth, with the stripes gone yellow and both ears chewed down to the edge. It has teeth missing at the front. It has none missing at the back.",
  "the-tall-stag": "He stands a hand higher than any deer has a right to, dark down the neck, with more points on him than you would have time to count. There is an old scar the shape of a hook on his shoulder. He is already looking at you.",
  "down-pony": "Short in the leg and deep in the chest, the colour of wet straw, with a mane that hangs over both sides and most of its face. Nobody has ever put a rope on it.",
  "rabbit": "A brown rabbit, sitting up. Its nose goes, and its ears go, and the rest of it is ready.",
  "buzzard": "A broad brown hawk with a pale band across the chest. It spends the day looking down, and it is in no hurry about anything it sees.",
  "the-grey-dam": "A gaze-hound half as big again as any other, iron grey, with slack skin along her belly and one eye gone white. She does not get up until you have come far enough in.",
  "farm-pig": "A long pink pig with ginger bristles and one ear over its eye. It has a notch cut in the other, to say whose it is. It walks up to people as though they were late.",
  "lake-duck": "A small brown duck with a blue flash in the wing, sitting on the water with its head sunk in. It is one of a good many, and there is always one of them awake.",
  "wet-pony": "A small neat pony, black, or it looks black with the wet on it. The water runs down out of its mane and goes on running. It has turned its shoulder to you, just at the height for a hand.",
  "beater": "A grey, dried-out man in a green smock, with leaves tied round his hat and a stick worn smooth in one place. He knocks on a tree, listens, walks to the next, and knocks.",
  "master-beater": "He has the hat with the most leaves on it, all of them long dead, and a stick with a brass end. When he knocks, the others knock after him.",
  "netman": "A grey man sitting on his heels with forty feet of rope net gathered over one arm. His hands keep the lines apart without being watched. He is looking at the gap.",
  "the-huntsman": "A long grey man in a green coat gone nearly black, with a horn on a strap and a short, broad sword for finishing things. He is not looking for you. He is looking at the ground, and it is telling him.",
  "mound-keeper": "A tall dead man in a rotted cloak with the pin still in it, laid out straight. The earth has dried on him like a second skin. His hands are arranged to hold something.",
  "black-mound-keeper": "He has lain in peat, and it has made him black and hard and left him every hair of his beard. There is a cord round his neck with a knot under the ear. His eyes are open in daylight.",
  "hauler": "A big grey man in a leather harness, leaning. There is a rope from the harness to the man in front of him, and another to the man behind. All of him is dust but the palms of his hands.",
  "head-hauler": "He has the front loop, and a knife on a string round his neck for cutting it. The harness has worn right through his shirt, and the shirt has grown into him.",
  "bench-man": "A spare grey man with a leather cap and a rag over his mouth, squatting at the edge with a row of stones beside him, all the same size. He is looking down.",
  "the-quarry-master": "A heavy man, white with dust from the hat down, with a rule in one hand and a long bar in the other. He is looking along the wall with one eye shut. He has not been told to stop.",
  "the-old-farmer": "A thick old man in three waistcoats, bow-legged, with a pink bristle caught in his beard. One ear is mostly gone. He does not look round until he has finished what he is doing, and then he gives you the whole of his attention, like a dog.",
  "the-weaver": "A narrow woman dressed from neck to ankle in her own cloth, grey-green, so fine that it moves when nothing else does. Her hands are stained to the wrist. She has a way of taking the edge of your sleeve between finger and thumb, and letting it go.",
  "the-young-farmer": "A long young man with burnt hands, healed shiny, who carries things as if they might be hot. He has not shaved because he has not thought of it. He looks past you every little while, toward the rick yard.",
  "the-widow": "A small upright woman in black gone green, with her sleeves pinned back and a horn on a cord round her neck. There is a billhook through her belt where somebody else would have a purse. She has already moved so as to have the wall behind her.",
  "the-smith": "A big, slow, very clean man with his sleeves cut off, and forearms with the hair burnt away in patches. He came up the road with an anvil on a handcart. He speaks as though something in the next room were asleep.",
  "the-baker": "A round-shouldered young woman, white all down the front and red in the face, with eyes that have been open since before anybody else's. One thumb is broader than the other. She sees you see it, and holds it up, and grins.",
  "the-tanner": "A tall, stooping woman, brown to the shoulder, brown as a boot, and pale above that as if she had been dipped. She has a very soft leather apron and very hard hands. She stands downwind of you without appearing to think about it.",
  "the-carter": "A round, cheerful, dusty man with a whip through his belt that has never been unrolled. The knees of his breeches are leather, and so are the elbows of his coat. He looks past you to see what you are pulling, and is sorry for you.",
  "the-lamplighter": "A tall, thin, tidy old man with oil in the creases of his hands, and a taper stuck through the band of his hat like a feather. His coat has been mended with lamp wick. He is always looking a little above your head.",
  "the-boat-keeper": "A tall, rawboned woman, brown as an oar, in a long oilskin black with tar, with a grey plait down the front of it. Two iron rowlocks hang at her belt, and no oars go with them. While you are talking to her she looks at the lake, and while you are not she looks at you.",
  "the-letter-cutter": "A thin old woman in a hood and a long stone-cutter's apron, grey with dust that does not come off on anything. She has a mallet in one hand and a chisel in the other, and there is no colour in her at all. You cannot see much of her face under the hood, but it is turned to you, and she is reading you.",
  "the-islander": "A spare old man with a white beard cut straight across, by himself, with garden shears. His shirt is clean. He opens his mouth when he sees you, and closes it, and has another try, like somebody with a door that sticks.",
  "the-ginger-cat": "A ginger tom the size of a loaf tin, with a torn ear and a neck as wide as his head.",
  "the-tabby": "A small striped cat, all corners, with a white chin and a rat's worth of scars.",
  "the-white-cat": "An old white cat, gone yellow at the edges, stone deaf, with one blue eye and one green.",
  "reiver": "A thin hard man in a steel cap with the shine taken off it, and rags tied round his boots. He has a rope over his shoulder with the loop already in it.",
  "straw-man": "A coat stuffed with straw, buttoned up wrong, with sacking for a face. Straw hangs out of both cuffs.",
  // Unthank: these live in code (unthank.ts), never in D1
  "the-reeve": "A square, grey woman in a good coat with the elbows patched, a ring of keys at her belt and ink on the side of her hand. She looks at your boots first, to see which way you came, and then at you.",
  "the-skinner": "A long, stooped man in a leather apron gone black, bare-armed, his hands stained brown to the wrist from the pits. He has a way of looking at whatever you are wearing as if working out what it was.",
  "the-bonesetter": "A small, clean man with rolled sleeves and very strong forearms. He watches how you stand, and which side you favour, and has clearly come to a conclusion.",
  "the-alewife": "A broad, quick woman with her hair tied up in a cloth and a long spoon through her apron string. She has a scald mark on one arm in the shape of a handle. She has already looked to see if you are thin.",
  "the-old-drover": "A very old man in a long coat that has been rained on for sixty years, with a stick worn to the shape of his hand. A harmonica makes a square in his breast pocket. He counts you as you come up, under his breath, and gets to one.",
  "the-wright": "A lean woman with sawdust in her eyebrows and a flat pencil behind each ear. Two of her fingers stop at the first joint. She taps things as she passes them and listens to the sound.",
  "the-grey-dog": "A rough grey drove dog, old in the muzzle, lying where it can see both ways along the street. It has looked you over and put its head back down. The ears have stayed up.",
  "the-black-dog": "A black-and-white drove dog with one blue eye. It gets up, walks once round you, pushes its nose into your hand to see what the hand has been doing, and goes and lies down again.",
  // migration 437: the North Road and Godleave, new (2026-12-22)
  "gaze-hound": "A tall, narrow hound, deep in the chest and drawn up to nothing behind it, rough-coated, on legs that look too long until it moves. It carries its head high and it makes no sound at all. It has seen you, and it goes on seeing you.",
  "the-pale-courser": "A gaze-hound a hand taller than any other, the colour of dry grass, with a scarred chest and very pale eyes. It stands without shifting a foot. The eyes are the only part of it that follows you.",
  "hookman": "A lean man in a sailcloth coat, holding a pole twice his own height with an iron hook on the end of it. He keeps the hook low and the pole between you. He looks past you, up the road and down it, to see who else is about.",
  "the-old-hookman": "Grey, bent, and in no hurry, with two fingers gone from the hand he holds the pole by. The hook on it is older than the others and worn bright on the inside. He watches your feet.",
  "the-bridge-holder": "A very big man in three coats, one over another, with a beard cut square and a pole made out of a bridge timber. There is a box beside him with a rope handle. He stands in the middle of the road as if he had been built there, and he looks at what you are carrying before he looks at you.",
  "lodger": "A grey man in what he went to bed in, with his eyes open and his hands held a little out in front of him. He is as thin as his own blanket. He looks from you to the bed and back, as if one of the two of you were in the wrong place.",
  "the-landlord": "A waistcoat over a nightshirt, a pencil behind the ear, and a grey face that has been counting for a very long time. He is broader than the others, and he has his shoes on.",
  "door-tier": "A stooped man wound about with cord, with a spike for the knots hung at his neck. He looks past you to the way you came in by. His fingers are already making a loop, and there is nothing in them.",
  "the-first-tier": "Old, and wide in the shoulder, with a coil on each arm and the cord gone into the skin of his hands. He does not hurry over anything. The others copy the way he stands.",
  "the-bellman": "A small clean man in a red and white coat, very upright, with his head on one side. His wrists are twice too big for him. There is a key on his belt on a loop of ribbon.",
  "the-alderman": "A heavy man gone hollow inside a black gown and a tall hat, standing with both hands folded on the head of the town's mace. There is a key on a chain round his neck. He looks at you as he would at a hand put up out of turn.",
  // migration 409 — the cave under the wood, new (2026-11-24)
  "cave-cougar": "A long tawny cat, lean through the flanks, with a small head and a tail as long as the rest of it, held low and still. It is down here in the dark, where a cat has no business being, and it is at home. Its eyes take your light and throw it back green.",
  "mole-hound": "A long-legged hound, grey and hairless in patches, its ribs showing, with ears spread wide and eyes too big for its head, round and dark, that take the least light there is and shine it back. It holds its head high and turned, and the head turns with every sound you make.",
  "river-gulper": "A fish as long as a man and as pale as a peeled root, lying in the black water with only the line of its back showing. The mouth, when it opens, is wider than the body behind it. It has no eyes worth the name, and it does not need them to know what has come to the edge.",
  "cave-spider": "A spider with a body the size of a dog's head and legs that would span a cartwheel, grey, and furred with dust. It sits in the silk with its legs drawn in, as still as one more wrapped thing, until it is not.",
  "cave-bat": "A bat the size of your fist with wings that would cover your chest, brown-grey and short-furred, with tall ears and a pushed-up snout. It hangs from the rock wrapped in its own wings among a great many others, and when one drops, the rest come after it.",
  "digger": "A dried man in a leather jerkin gone stiff with clay, a hood pulled forward over a face with little left of it, a short-hafted pick in his fist. His hands are grey with stone dust to the wrist, all cord and knuckle. He is still at the work they sent him down to do, and he looks at your light before he looks at you.",
  "stone-brood": "Pale, low and four-legged, the length of a big dog, with a blunt head held just off the stone and a wrinkled hide hanging in folds at the neck. It has no eyes. Its mouth is full of small even teeth and it breathes through them, slowly, as if it were tasting the cold air.",
  "stone-sleeper": "It lies on the dressed stone as if it were part of it: pale, enormously long, four-legged, a blunt head as broad as a cart's bed laid flat on the flags. Its hide is wrinkled and loose and the colour of the stone. It has no eyes. The cold air coming up through the joints moves over it, and it breathes with the air, slowly. It is not asleep.",
  "the-lamp-man": "A dried man in a long leather coat stiff with oil and soot, his hood drawn forward, carrying a shuttered lamp, lit and held low, so its light lies on the floor and not on what is left of his face. Spare wicks hang at his belt beside a can of oil. He has been walking these passages a long time, and he walks them as if he still had somewhere to take the light.",
  "stone-hog": "A blind, hairless pig as big as a sheep, pale as the flags it stands on, with a snout like a spade and small eyes sealed shut under skin. It works along the joints of the floor with its snout, grunting, scraping up the grey crust that grows there, and lifts its head at every sound.",
  "grubbet": "A fat pale burrower the size of a rabbit, grey-furred on the back and nearly bare on the belly, with a pink snout like a pig's that never stops working and two front feet that are all spade. Its eyes are small and milky and it squints at your light. They live packed together in the burrows they dig, and they squeal at everything.",
  "pale-salamander": "A salamander as long as your forearm and as white as a candle, with feathery pink gills behind its head and two small dark specks where eyes would be. It lies on the bottom of the shallow water and walks, slowly, when it walks at all.",
  "polecat": "A long low animal no bigger than a cat, dark brown going black at the legs, with a pale band across a small flat face like a mask turned inside out. It moves in quick loops through the rock as if the stone were water, and where it has been the air smells sharp and rank.",
  "cave-crayfish": "A crayfish as long as your hand, white as a peeled almond and nearly see-through, with long feelers that sweep ahead of it and claws held up and open. It has no eyes. It backs under a stone when the water moves, and it does not let go of what it has got hold of.",
  "stone-mites": "Tiny pale things, each no bigger than a grain of barley, by the thousand. They live in the joints of the dressed stone, where the cold air comes up, and they come out of the joints all together, a grey film that runs over the flags like spilt water and then over whatever is standing on them.",
  // the capercaillie, new in the wood (2026-11-19)
  "capercaillie": "A grouse the size of a goose, the cock all dark slate with a bottle-green breast, a hooked pale bill and a bar of red skin over the eye. It sits tight on the wood floor until you are nearly on it, then goes up through the branches with a crash like a door kicked in. In the spring the cock fans his tail and clicks, and goes for anything that comes near him, a man included.",
  // migration 390 — the water vole, new (rome, 2026-11-12)
  "water-vole": "A round brown body the size of a fist, a blunt face with the ears lost in the fur, and a tail that is mostly an afterthought. It sits up on the creek bank with a reed stem in both hands, eating it from the bottom like somebody working through a stick of rock, and at the first wrong sound it is a plop in the water and a line of bubbles going away under the bank.",
  // migration 362 — the fever rat, new (rome, 2026-11-01)
  "fever-rat": "A rat the size of a hound, come up out of the ground: the fur gone in patches over skin that is wet and grey, the eyes running, the earth of the grave still packed in its coat. It breathes with its mouth open, fast and shallow, and the air around it is warm and sweetish. There is a strip of old linen caught round its neck, dragged up with it from below.",
  // migration 289 — he comes down off the rope and works standing
  "the-scaffold-hand": "Standing under the broken arch with both arms up over his head, dressing the underside of a span that is not there any more. The scaffold came down two centuries ago. He did not come down with it, and he has not put his arms down since.",
};

let name = id, desc = "", region = "";
try {
  if (Object.keys(PENDING_DESC).includes(id) && NOT_ON_PROD.has(id)) throw 0;
  const out = execFileSync(path.join(GAME, "node_modules/.bin/wrangler"),
    ["d1", "execute", "nomad", "--remote", "--json", "--command",
     `SELECT t.name, t.description, (SELECT r.region FROM mob_spawns s JOIN rooms r ON r.id = s.room_id` +
     ` WHERE s.template_id = t.id LIMIT 1) AS region FROM mob_templates t WHERE t.id = '${id}';`],
    { cwd: GAME, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const r = JSON.parse(out.slice(out.indexOf("[")))[0].results[0];
  name = r.name; desc = r.description; region = r.region || "";
  cache[id] = { name, desc, region: region || (cache[id] || {}).region || "" };
  try { fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1)); } catch {}
} catch {
  if (cache[id]) {
    name = cache[id].name; desc = cache[id].desc; region = cache[id].region || "";
    console.error("!! D1 did not answer — using the CACHED description for " + id + ". Check it is current.\n");
  } else {
    if (!NOT_ON_PROD.has(id)) console.error("!! could not read the description from D1 and nothing is cached — paste it in by hand\n");
  }
}
const PENDING_NAME = {
  "thorn-man": ["the thorn man", "farms"],
  "blossomed-thornback": ["the blossomed thornback", "hunting forest"],
  "tallow-back": ["the tallow-back", "mine"],
  "bell-slough": ["the bell-slough", "lake"],
  "saddled-pony": ["the saddled pony", "lake"],
  "the-seamstress": ["the seamstress", "farms"],
  "fallow-doe": ["a fallow doe", "hunting forest"],
  "white-doe": ["the white doe", "hunting forest"],
  "red-squirrel": ["a red squirrel", "hunting forest"],
  "thornback": ["a thornback", "hunting forest"],
  "long-hare": ["a long hare", "hunting forest"],
  "the-chalk-man": ["the Chalk Man", "downs"],
  "slough": ["a slough", "lake"],
  "heaper": ["a heaper", "lake"],
  "under-rower": ["an under-rower", "lake"],
  "candle-eater": ["a candle-eater", "mine"],
  "badger": ["a badger", "hunting forest"],
  "old-badger": ["the old badger", "hunting forest"],
  "the-tall-stag": ["the tall stag", "hunting forest"],
  "down-pony": ["a down pony", "downs"],
  "rabbit": ["a rabbit", "downs"],
  "buzzard": ["a buzzard", "downs"],
  "the-grey-dam": ["the grey dam", "downs"],
  "farm-pig": ["a farm pig", "farms"],
  "lake-duck": ["a lake duck", "lake"],
  "wet-pony": ["the wet pony", "lake"],
  "beater": ["a beater", "hunting forest"],
  "master-beater": ["the master beater", "hunting forest"],
  "netman": ["a netman", "hunting forest"],
  "the-huntsman": ["the Huntsman", "hunting forest"],
  "mound-keeper": ["a mound-keeper", "downs"],
  "black-mound-keeper": ["the black mound-keeper", "downs"],
  "hauler": ["a hauler", "quarry"],
  "head-hauler": ["a head hauler", "quarry"],
  "bench-man": ["a bench-man", "quarry"],
  "the-stander": ["the Stander", "standing stones"], "the-goat-wife": ["the goat-wife", "summer huts"], "the-goatherd": ["the goatherd", "summer huts"], "the-ploughwoman": ["the ploughwoman", "ox fields"], "the-waller": ["the Waller", "walled hill"], "lace-picker": ["a lace-picker", "black tarns"],
  "the-quarry-master": ["the Quarry Master", "quarry"],
  "the-old-farmer": ["the old farmer", "farms"],
  "the-weaver": ["the weaver", "farms"],
  "the-young-farmer": ["the young farmer", "farms"],
  "the-widow": ["the widow", "farms"],
  "the-smith": ["the smith", "unthank"],
  "the-baker": ["the baker", "unthank"],
  "the-lamplighter": ["the lamplighter", "unthank"],
  "the-tanner": ["the tanner", "unthank"],
  "the-carter": ["the carter", "unthank"],
  "the-boat-keeper": ["the boat-keeper", "lake"],
  "the-letter-cutter": ["the letter-cutter", "unthank"],
  "the-islander": ["the islander", "lake"],
  "the-ginger-cat": ["the ginger cat", "unthank"],
  "the-tabby": ["the tabby", "unthank"],
  "the-white-cat": ["the white cat", "unthank"],
  "reiver": ["a reiver", "farms"],
  "straw-man": ["a straw man", "farms"],
  "the-reeve": ["the reeve", "unthank"],
  "the-skinner": ["the skinner", "unthank"],
  "the-bonesetter": ["the bonesetter", "unthank"],
  "the-alewife": ["the alewife", "unthank"],
  "the-old-drover": ["the old drover", "unthank"],
  "the-wright": ["the wright", "unthank"],
  "the-grey-dog": ["the grey dog", "unthank"],
  "the-black-dog": ["the black dog", "unthank"],
  "gaze-hound": ["a gaze-hound", "north road"],
  "the-pale-courser": ["the pale courser", "north road"],
  "hookman": ["a hookman", "north road"],
  "the-old-hookman": ["the old hookman", "north road"],
  "the-bridge-holder": ["the Bridge-Holder", "north road"],
  "lodger": ["a lodger", "goodleave"],
  "the-landlord": ["the landlord", "goodleave"],
  "door-tier": ["a door-tier", "goodleave"],
  "the-first-tier": ["the first tier", "goodleave"],
  "the-bellman": ["the bellman", "goodleave"],
  "the-alderman": ["the Alderman", "goodleave"],
};
if (PENDING_NAME[id]) [name, region] = PENDING_NAME[id];
if (PENDING_DESC[id]) {
  desc = PENDING_DESC[id];
  console.error("!! using the PENDING description for " + id + " (a migration has changed it and prod has not run that migration yet)\n");
}
// A rare form has no fixed spawns of its own - it arrives on a roll against its
// base - so it reads no region from the join above. Take its base's.
if (!region) {
  try {
    const out = execFileSync(path.join(GAME, "node_modules/.bin/wrangler"),
      ["d1", "execute", "nomad", "--remote", "--json", "--command",
       `SELECT r.region FROM mob_variants v JOIN mob_spawns s ON s.template_id = v.base_id` +
       ` JOIN rooms r ON r.id = s.room_id WHERE v.variant_id = '${id}' LIMIT 1;`],
      { cwd: GAME, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    region = JSON.parse(out.slice(out.indexOf("[")))[0].results[0]?.region || "";
    if (region && cache[id]) { cache[id].region = region; try { fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1)); } catch {} }
  } catch { region = (cache[id] || {}).region || ""; }
}

// WHETHER THE THING IS ALIVE, WHICH THE DESCRIPTION DOES NOT SAY.
//
// The crossing's prose is deliberately oblique about it. "It walks the causeway
// from end to end with a notched stick in one hand" does not tell a generator
// that the tide warden drowned two centuries ago, so the generator draws a wet
// man in a coat, and the whole point of the region walks out of the picture.
// Ten of the crossing's creatures are dead and the prose says so about none of
// them; the fowler got drawn as a living poacher on exactly this mistake.
//
// So it is read from the WORLD rather than written here: HOLLOW is the game's
// own register of things with nothing inside, and GRAVE_FLESH separates a wet
// body from bare bone. A sheet can no longer disagree with the tables that
// decide whether the thing bleeds.
//
// AND IT IS NOT A ZOMBIE, which is the note this most needs. The horror is that
// the work did not stop, so the picture has to be of somebody WORKING - not
// lurching, not reaching, not interested in you at all. Gore would make it a
// monster and make it boring. Every "no" below is load-bearing.
// HOW EACH OF THE CROSSING'S DEAD IS EATEN, one per creature and no two alike.
//
// The first sheets came back as eleven copies of one grey man because the block
// below used to ban every signal that reads as dead - "not a skeleton, no bare
// bone, no exposed ribs, no missing flesh" - and then asked skin tone to carry
// the whole job on its own. The cyan marker replaces the eyes, so what was left
// was how grey the face was. Cover the eyes and every one of them was a living
// peasant in a dirty coat.
//
// So the deadness moved into the BODY, and the differentiation moved into how
// each of them died. A warden who walked a causeway loses his legs; a mason who
// struck for two centuries loses the hand that held the mallet; the widow died
// indoors in salt and did not rot at all. That is what stops them being one man
// eleven times, and none of it can be got from the prose alone.
const DECAY = {
  "the-tide-warden":
    "- THE LEGS ARE GONE BELOW THE KNEE. Two centuries of moving salt water has taken them down to shin bone and dried tendon, with the heavy boots still laced on over them. He walks on that.\n"
  + "- THE HANDS ARE THE EXCEPTION and are still whole: white, swollen with water, and steady on the stick.",
  "the-drowned-ferryman":
    "- THE HANDS ARE UNTOUCHED AND MUST STAY SO. White, swollen with water to nearly twice a hand's proper size, fingers whole, and absolutely steady. They are the only part of him that still works and must read as the best-preserved thing on the sheet.\n"
  + "- THE HEAD IS A SKULL. Everything above the collar is gone: bare cranium, the jaw hanging with teeth showing, no hair at all. A skull beside two flawless hands, and the contrast IS the creature.\n"
  + "- THE ARMS BETWEEN THEM ARE THE TRANSITION, forearm bone giving way to whole swollen flesh at the wrist.\n"
  + "- HE HAS LEGS AND THEY ARE WASTED. Draw him in full, standing, wading the bed of the channel. The legs are the part of him that has done nothing for two hundred years, because he moves by hauling on the rope and not by walking: thin, slack, the muscle gone, the knees loose, the boots long since off bare grey feet. They carry him and no more than that.\n"
  + "- SO HE READS TOP-HEAVY AND WRONG. Enormous white swollen hands, working arms, and under them a body that trails. All the strength he has left is in the grip.\n"
  + "- DO NOT DRAW WATER, a waterline, a surface, a deck or a boat. The wading is in the POSTURE - braced, leaning back into the pull, feet planted wide against a current - and never in anything drawn around him.",
  "the-pilot":
    "- THE UPPER FACE IS GONE TO BONE. Brow, both orbits and the bridge of the nose are bare skull, the sockets enormous; the jaw and mouth still carry drawn grey-white skin, so the face is bone above and man below. A pilot's worth was his eyes and his eyes are the part that went.\n"
  + "- ONE SHOULDER IS STRIPPED to the blade and collarbone under the open coat.\n"
  + "- THE HANDS ARE STILL WHOLE - he holds the brass plate flat and level and does not shake.",
  "the-drover":
    "- THE STICK HAS WORN HIM THROUGH. Across the back of both shoulders, where the long stick has ridden for two hundred years, coat and flesh are worn away to a bright polished groove of bare collarbone and shoulder blade. The stick sits in the groove it made. This is the first thing to notice about him.\n"
  + "- BOTH WRISTS ARE BONE where they hook over the stick, the hands beyond them still whole.\n"
  + "- He is the gentlest thing in this region and must not look angry: the stance is unhurried, easy, a working man's.",
  "the-eel-cutter":
    "- HE HAS BEEN FED ON. Clean rounded bites are taken out of him, each down to clean bone, each the size and shape of something that fed in a circle and moved on: three or four out of each forearm, two out of one calf, one out of the cheek so the back teeth show through the side of the face. The edges are smooth and old, not ragged and not bloody.\n"
  + "- BETWEEN THE BITES THE SKIN IS INTACT and salt-white. He is not generally rotted, he is specifically eaten.\n"
  + "- THE HANDS ARE WHOLE and quick, because the hands are the job.",
  "the-refuge-man":
    "- HIS BACK IS GONE AND HIS FRONT IS NOT. He faced the stone and the sea came at him from behind, so everything on his back is stripped: the back of the skull bare, the shoulder blades bare, the whole line of the spine standing clear through a coat torn open down the back.\n"
  + "- THE FRONT OF HIM IS ALMOST WHOLE - face, chest and both hands intact, salt-white, preserved by being held against rock. When he turns he turns from a wreck into a man, and that is the effect to draw.\n"
  + "- THE HANDS ARE WHOLE AND STILL SPREAD, fingers together, exactly as a man braces.",
  "the-bridge-mason":
    "- THE MALLET HAND IS BARE BONE, AND POLISHED. Finger bones, wrist and half the forearm stripped clean, and where the mallet shaft sits in the grip the bone is worn glassy and bright - two hundred years of the same handle in the same place. The other hand, which only holds the chisel, is still whole.\n"
  + "- THE BACK OF THE SKULL AND THE TOP OF THE SPINE are bare and pitted: his head has been down at the work facing the weather since the fall, and the face underneath is more or less preserved.\n"
  + "- Stone dust is worked into every seam and has gone to grey paste with the salt. He is not angry; he is a good tradesman finishing an edge.",
  "the-reed-walker":
    "- THE REED HAS GROWN THROUGH HIM. Living reed stems are rooted in the cavity of his chest and come up out through the ribs, the shoulders and the open coat, standing well above him and swaying with him. Root matting fills the ribcage where the organs were. He is partly a clump of reed and partly a man and you cannot tell at a glance where one stops.\n"
  + "- BECAUSE OF THAT HE IS MOSTLY OUTLINE. The less of him that is legible the better this creature works: ribs, one bare shoulder, a jaw with the teeth showing, the face never fully clear.\n"
  + "- Draw reed ONLY where it is growing out of the body. No reed bed, no loose stems, nothing standing in the cell.",
  "the-scaffold-hand":
    "- BOTH ARMS ARE GONE TO BONE FROM THE SHOULDER DOWN. He worked with his arms up over his head and they are the part that failed: upper arm, forearm and every finger bare dry bone, still held up and still working. The legs and the body below are comparatively whole, which is the wrong way round for a drowned man and is the first thing to notice about him.\n"
  + "- THE SHOULDERS ARE WRECKED where the bone arms meet what is left of him, both joints standing open under a jerkin worn through at the seams.\n"
  + "- HE HAS NOT PUT HIS ARMS DOWN IN TWO HUNDRED YEARS. Head back, arms up, in every pose but one - and the one is the blow. That is the whole of him: the arms coming down is the only thing he does that is not the job, and it should look like the wrongest thing on the sheet.",
  "the-fowler":
    "- THE UNDERSIDE IS PEAT. The whole front of him has lain in wet turf since the fall and the bog has tanned it: dark brown, leathery, flattened, with moss and sedge roots grown in through the sacking and among the ribs, and a crust of peat and root still hanging off him when he lifts. Bog-preserved, not rotted.\n"
  + "- THE UPPERSIDE IS STRIPPED. The back of him, which has been in the weather, is bare: back of the skull, shoulder blades and spine bone-white and clean.\n"
  + "- SO HE IS BROWN UNDERNEATH AND WHITE ON TOP, and coming up off his front is what shows it. That transition is the creature. The hands are brown leather and whole.",
  "the-salt-widow":
    "- SHE IS CURED, NOT DROWNED, and must not match the other ten. She died indoors in a salt house and salt preserves: everything waxy, white and water-swollen on the rest of the crossing's dead is WRONG for her. Dry throughout. The skin is deep tan-brown, hard, papery and drawn tight over the bone like something smoked or salted down - leather where the others are wax.\n"
  + "- THE FACE IS SHRUNK ONTO THE SKULL, lips pulled right back off the teeth in a long dry grimace, nose collapsed, sockets sunk deep. Hair dry and brittle and mostly still there.\n"
  + "- THE ARMS ARE THE BEST-PRESERVED PART OF HER, in the salt to the elbow every day for two hundred years: hard brown leather, whole, every tendon standing out, crusted white to the elbow.\n"
  + "- WHERE SHE HAS CRACKED, SHE HAS CRACKED DRY. Splits across the shoulder and forearm, open and dark and dusty, with no wetness in them at all.",
};

// THE BARROW-WIGHT IS NOT ONE OF THE DROWNED. It shares their set and none of
// their sea: it dried in the earth, so it gets no salt, no sodden coat and no
// shift it is still working - only its own skin, its grave-rags and its patience.
// `head` and `torso`, where one of them is not the usual ruin: they stand in for the two lines
// every dead man gets, which would otherwise argue with what he is.
const LAND_DEAD = {
  // THE SIX PLACES OFF THE NORTH ROAD (2026-12-23): the huntsmen, the quarrymen, and what lies in the mounds
  "under-rower": {"decay": "- SWOLLEN AND WHITE FROM THE BOTTOM OF A LAKE: thick in the neck, the belly and the limbs, the skin tight, waterlogged and wrinkled at the fingertips, and still plainly the shape of a man.\n- THE HANDS ARE A BOATMAN'S, broad, thick-fingered and much too strong for the rest of him, the same two hands in every cell.", "head": "- THE FACE IS BLOATED AND SMOOTH, the features sunk into it, the lips pale and a little apart, the eye sockets wide open; dark lake weed lies flat in his wet hair.", "torso": "- THE TORSO HAS THE WRONG MASS: puffed and heavy, sagging low, the clothing stretched tight over it.", "cloth": "- What is left of a boatman's thick knitted jersey, black with wet, holed at the elbows, and breeches torn off at the knee. Bare feet. It all clings to him: no rag hangs loose or floats away from the body.", "skin": "\nTHE BODY IS WET AND WHITE, NOT ROTTEN: drowned long ago in cold fresh water and kept by it, dull white going to blue-grey. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie. No salt and no crust. No water, no drips, no bubbles and no splash are drawn.", "mood": "Puzzled and patient, not angry. He has a job of work he has done every morning of his life and cannot think what comes after it."},
  "beater": {"decay": "- DRIED THIN AS A STAKE: long shins and wrists, the ribs plain through the open smock, the neck two cords and a windpipe.\n- THE SKIN IS CREASED LIKE BARK, grey, split in long dry cracks on the hands and cheeks, with a little dry moss in the cracks.", "cloth": "- A loose knee-length smock, dull green gone grey, over wrapped shins and stiff old shoes, and a flat hat with withered brown leaves tied all round the band.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years out of doors under trees, not one decaying. He is bark-grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Attending to the trees and not to the viewer: he knocks, he listens, and he goes on to the next."},
  "master-beater": {"decay": "- A TALL OLD FRAME, UPRIGHT AS A POST: big knuckles, a long jaw, the cheeks gone in under the bone.\n- THE SKIN IS CREASED LIKE BARK, grey-brown, split in long dry cracks, with a little dry moss in them.", "cloth": "- A loose knee-length smock, dull green gone grey, belted with rope, over wrapped shins and stiff old shoes, and a broad hat piled so thick with old dead leaves that it hangs over his brow like thatch.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years out of doors under trees, not one decaying. He is bark-grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "In charge of a line of men and not satisfied with it. The viewer is something in the way of the line."},
  "netman": {"decay": "- DRIED IN A SQUAT: the thighs and calves wasted to cord, the knees big, the back curved, the arms long.\n- THE FINGERS ARE THE ONLY PART LEFT WITH ANY FLESH ON THEM, and are black with tar to the second joint. Grey skin drawn tight on everything else, dry leaf-dust in every crease.", "cloth": "- A short leather jerkin gone hard and grey over a coarse shirt, rough breeches tied under the knee, soft flat shoes; a wooden peg or two stuck through the belt.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years out of doors under trees, not one decaying. He is grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Patient. He is watching a gap, and the viewer has walked into it."},
  "the-huntsman": {"decay": "- VERY TALL AND LEAN, ALL LONG BONE: long shanks, long hands, the shoulders like a coat-rail, not an ounce on him, and none of it broken.\n- THE FACE IS A NARROW SKULL WITH DRY GREY SKIN CLOSE ON IT, the lips gone thin, a few long strands of hair tied back.", "cloth": "- A long close hunting coat to the knee, once green and now almost black, buttoned to the neck with small worn brass buttons, tall stiff boots, a plain belt with a short sheath.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years out of doors under trees, not one decaying. He is grey. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Calm and thorough. He is not angry and does not hurry; he has found what he was following."},
  "mound-keeper": {"decay": "- TALL AND LONG-BONED, NOTHING ON HIM BUT HIDE: the ribs, hips and long shins standing out plain.\n- DRIED EARTH COVERS HIM LIKE A SECOND SKIN, pale chalky brown and cracked all over like the bed of a dry pond, fallen off in flakes at the elbows, the jaw and the knees to show the brown leather skin beneath.", "cloth": "- A long heavy cloak rotted to a web, brown as earth, still held at one shoulder by a big plain bronze pin with a ring through it, over scraps of a belted tunic; bare feet.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by lying in a chalk mound since long before any town, not one decaying. He is the brown of dry chalky earth. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Grave and slow: he was laid out to keep what he was buried with, and somebody has come in."},
  "black-mound-keeper": {"head": "- THE HEAD IS WHOLE AND IT IS A DEAD MAN'S: the face perfectly kept, black and hard, the lids drawn back wide off the sockets, the lips closed thin, every hair of the head and the beard still there.", "torso": "- THE TORSO HAS THE WRONG MASS: flat as a board, the belly gone in to the spine, the ribs standing out hard under tight black skin.", "decay": "- TALL AND WHOLE: the peat has kept every bit of him, the muscles flat and hard under the skin like straps, the ribs plain, the nails still on the fingers.\n- THE SKIN IS BLACK-BROWN AND SMOOTH AS POLISHED LEATHER, the face perfectly kept and creased in fine lines, and he has all his hair and a long beard, dark rusty red-brown.", "cloth": "- Only a rotted dark cloak with a bronze pin at one shoulder and a strip of hide round the hips; bare feet.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by lying in peat since long before any town, not one decaying. He is black-brown all over, like old harness. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Grave and slow, and more sure of himself than the others of his kind."},
  "hauler": {"torso": "- THE TORSO HAS THE WRONG MASS: great shoulders and nothing below them, the belly gone and the ribs plain behind the straps of the harness.", "decay": "- A BIG MAN BENT TO ONE JOB: heavy shoulders and thick thighs dried hard, the whole body set in a forward lean that it never quite comes out of.\n- GREY STONE DUST IS CAKED INTO EVERY CREASE OF HIM, the same colour as the quarry, except the PALMS of both hands, which are worn clean and pale.", "cloth": "- A coarse shirt and breeches the grey of the stone, worn through at the knees; bare feet with the heels worn flat.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years of wind and stone dust, not one decaying. He is stone grey from head to foot. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Not angry and not looking at the viewer: there is a stone behind him and it has to be moved, and the viewer is standing where it goes."},
  "head-hauler": {"torso": "- THE TORSO HAS THE WRONG MASS: great shoulders and nothing below them, the belly gone and the ribs plain behind the straps of the harness.", "decay": "- A BIG MAN BENT TO ONE JOB: heavy shoulders and thick thighs dried hard, the whole body set in a forward lean that it never quite comes out of.\n- THE HARNESS HAS WORN THROUGH HIS SHIRT AND THE SHIRT HAS GROWN INTO HIM: threads of old cloth lie closed over by dry skin along both shoulders, healed and hard, no wound. Grey stone dust is caked into every crease, except the PALMS, which are worn clean and pale.", "cloth": "- The rags of a coarse shirt, breeches worn through at the knees; bare feet with the heels worn flat.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years of wind and stone dust, not one decaying. He is stone grey from head to foot. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "The one the others follow. He looks along the way ahead and not at the viewer until he has to."},
  "bench-man": {"decay": "- SPARE AND SINEWY: sharp knees and elbows, no belly at all, dried to string over long light bones, the back curved from squatting.\n- THE EYES HAVE SUNK DEEP FROM LOOKING DOWN, the brows stand out over them, and the dry grey skin is pitted all over with tiny old scars from chips.", "cloth": "- A close leather cap, a rag tied over the nose and mouth, a thick patched jerkin, breeches, heavy nailed boots, all of it whitened with dust.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years of wind and stone dust, not one decaying. He is grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Concentrating. He is choosing the moment, and he has not had anybody come up beside him before."},
  "the-quarry-master": {"torso": "- THE TORSO HAS THE WRONG MASS: as broad and square as a block of stone, too dense and too stiff for flesh, and it does not give at the waist when he bends.", "decay": "- A HEAVY MAN STILL HEAVY: a great square body, a thick neck, broad hands, all of it dried hard and dense like seasoned wood, with deep hollows only at the eyes and the cheeks.\n- STONE DUST HAS SET ON HIM LIKE A SKIN OF PLASTER, white, cracked at the elbows, the knees and round the mouth.", "cloth": "- A flat square hat, a long thick coat to the knee and a leather apron, square-toed boots, every bit of it white with dust from the hat down.", "skin": "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried hard by four hundred years of wind and stone dust, not one decaying. He is white as chalk over grey. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.", "mood": "Measuring. He has a town to build, he has not been told to stop, and the viewer is out of true."},
  // GODLEAVE'S DEAD (2026-12-22): townsmen who shut themselves in. Dry and grey, from indoors.
  "lodger": {
    decay: "- HE IS AS THIN AS A BLANKET: the chest gone flat, the collar-bones and the points of the shoulders standing up through the cloth, wrists and shins no thicker than the bones in them.\n"
      + "- DRY GREY SKIN DRAWN TIGHT OVER THE BONES, creased like paper that has been folded and opened, sunk between the ribs.",
    cloth: "- A long plain nightshirt to the shins, once white, gone grey, creased flat from lying in; bare long-toed feet.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is grey all over. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Not angry: somebody who had only just got off to sleep, and has been woken, and thinks the viewer is in his bed.",
  },
  "the-landlord": {
    decay: "- A BROAD FRAME WITH NOTHING LEFT ON IT: wide shoulders and wide hips, and between them the belly fallen in so the waistcoat hangs in a hollow.\n"
      + "- DRY GREY SKIN DRAWN TIGHT OVER THE BONES, the lips worn thin and drawn back, the forefinger of the counting hand worn to the bone at its tip.",
    cloth: "- A dark buttoned waistcoat over a long grey nightshirt to the shins, and stout buckled shoes on his feet.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is grey all over. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Busy and put out: he knows to a head how many should be lying down, and the viewer is one too many.",
  },
  "door-tier": {
    decay: "- THE BACK IS BENT AND SET THAT WAY, the spine standing up in a ridge of knuckles through the cloth, the neck pushed forward.\n"
      + "- THE FINGERS ARE WORN THIN AND LONG, bone showing at the tips where the cord has run over them, and dark polished grooves worn across the palms. Dry brown-grey skin tight over everything else.",
    cloth: "- A plain working shirt and breeches gone brown and stiff, flat shoes tied on with cord.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is brown-grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Not interested in the viewer: he was told to see that nobody got in or out, and he is looking at the way the viewer came in by.",
  },
  "the-first-tier": {
    decay: "- OLD WHEN HE DIED AND WIDE IN THE SHOULDER: a big square frame, the flesh dried down onto it in long cords, the ribs plain at the open shirt.\n"
      + "- THE CORD HAS GONE INTO HIM: dry closed ridges ring the skin of both hands and wrists where it went in long ago and the skin grew shut over it. Only the ridges show, no cord, and no wound.",
    cloth: "- A heavy leather apron-front over a shirt and breeches gone dark brown and stiff, flat shoes tied on with cord.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is dark brown-grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "In no hurry over anything. He tied the first door, his own, and nobody has ever told him to stop.",
  },
  "the-bellman": {
    decay: "- SMALL AND NEAT AND DRIED LIGHT AS A BIRD: narrow chest, thin neck, thin legs, the skin close and grey on the bones of the face.\n"
      + "- THE WRISTS AND HANDS ARE TWICE TOO BIG FOR HIM, thick with sinew and knuckle, on arms no thicker than sticks, the same in every cell.",
    cloth: "- A short close-buttoned coat in broad panels of faded BRICK RED and off-white, kept clean and brushed, with breeches, stockings and small neat shoes. The red is a dull rust-red, never pink, never crimson, never purple.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is grey and clean, not dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Listening more than looking. He is no fighter and knows it: he would sooner run and tell everybody.",
  },
  "the-alderman": {
    decay: "- A HEAVY MAN GONE HOLLOW: the great frame and the big hands of a stout man, and the gown fallen in where the belly was, loose folds of dry skin hanging at the jaw and neck.\n"
      + "- DRY YELLOW-GREY SKIN DRAWN BACK OFF THE TEETH, the cheeks sunk to the bone, the hands whole and heavy on the mace.",
    cloth: "- A long full black gown to the ankles with a band of dark fur down each side of the front, moth-eaten to bare hide in patches, and a tall plain black hat, on his head in every cell but the last, where it lies beside him. One iron key on a chain round his neck.",
    skin: "\nTHE BODY IS DRY, NOT ROTTEN AND NOT WET: an old body dried out indoors in the dust of a shut town, not one decaying. He is yellow-grey and dusty. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Affronted and certain: he has the floor, he has not called on the viewer to speak, and the motion is passed.",
  },
  "twice-dead": {
    decay: "- THE SKIN IS BROWN AND HARD AS HARNESS-LEATHER, shrunk tight over every bone so the whole frame shows through it - ribs, knuckles, the line of the jaw. Nothing soft is left in it to spill.\n"
      + "- WHERE IT HAS SPLIT, IT HAS SPLIT DRY: dark, dusty cracks across the shoulders and the backs of the hands, with no wetness in them at all.",
    cloth: "- What it was buried in hangs off it in dry brown grave-rags, earth-stained and stiff with age.",
    skin: "\nTHE SKIN IS DRY, BROWN AND LEATHER-HARD, NOT ROTTEN AND NOT WET: an old body dried out in the barrow, not one decaying. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Unhurried and patient, not raging: it has been put down before and got back up, and it will come on again.",
  },
  // Older than the barrow-dead and further gone: less leather, more bone.
  "thrice-dead": {
    decay: "- THE BONE SHOWS YELLOW THROUGH IT. What is left on the frame is cured meat, dark and hard, worn right off in places so long yellowed bone stands bare: the forearms and hands, both shins, a run of ribs, half the jaw. More of it is bone than the barrow-wight's.\n"
      + "- IT IS DRY ALL THE WAY THROUGH, as dry as the stones it slept under: dusty, cracked, nothing wet anywhere in it.",
    cloth: "- What it was laid in is rotted to dark olive-brown grave-rags hanging off it in strips.",
    skin: "\nWHAT IS LEFT ON IT IS CURED, NOT ROTTEN AND NOT WET: dark hard meat over yellow bone, an old body dried out under a cairn, not one decaying. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Unhurried and patient, not raging: it has been put down twice and got back up both times, and it will come on again.",
  },
  // The cook (rome, 2026-10-30): two hundred years in the fortress kitchens,
  // dry, a dried man in an apron, not bare bone.
  "the-cook": {
    decay: "- HE IS A DRIED MAN, NOT A SKELETON: dark hard cured skin drawn tight over the skull and the bones of the face, the lips gone back off the teeth, the eyes sunk to nothing.\n"
      + "- THE FOREARMS ARE BARE AND WORKED: sleeves rolled to the elbow, the forearms gone down to dark cord and bone, the hands whole, because the hands are the job.",
    cloth: "- A long cook's apron, once white, gone the colour of old tallow and stiff with two hundred years of grease, its strings knotted twice round a waist with nothing left in it, over a plain shirt and breeches gone brown.",
    skin: "\nWHAT IS LEFT ON HIM IS CURED, NOT ROTTEN AND NOT WET: dark, hard, leathery, an old body dried out in a cold kitchen, not one decaying. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.",
    mood: "Not menacing the viewer and not looking at the viewer: still getting a garrison its dinner, two hundred years late, and the viewer is not part of it.",
  },
  // The sapper (rome, 2026-10-27: he is one of the dead). Two hundred years on
  // his knees in a dry chalk gallery, not in the sea: dry, chalk-white, worn.
  "the-sapper": {
    decay: "- THE KNEES ARE WORN THROUGH TO BONE. He has worked on his knees for two hundred years: both kneecaps stand bare and polished through the torn breeches, and the shins below them are worn thin to the bone.\n"
      + "- THE CHALK HAS GOT INTO HIM: pale chalk dust packed hard into the bone, the sockets of the skull and the seams of his clothes, so he is nearly the colour of the face he cuts.\n"
      + "- THE HANDS ARE WHOLE, because the hands are the job.",
    cloth: "- A miner's short coat and breeches, dry and chalk-whitened, stiff with age, torn through at the knees and elbows.",
    skin: "\nHE IS BARE BONE: a skull with no face left on it, ribs and arm bones showing through the coat, dry and pale under the chalk. No skin, NOT wet, NOT green, NOT the colour of a video-game zombie.",
    mood: "Not menacing the viewer and not looking at the viewer: still driving the gallery at a wall that came down two hundred years ago, and the viewer is not part of it.",
  },
};

// The shared half, which the widow does not get: she is the one the sea missed.
const SALT_SKIN = `
THE SKIN THAT REMAINS IS SALT-CURED, NOT ROTTEN: waxy, translucent, bleached bone-white, drawn tight over what is underneath. Something preserved, not something decaying. It is NOT green, NOT grey-green, NOT the colour of a video-game zombie.`;

// WHAT MUST BE IDENTICAL IN EVERY CELL, for creatures the generator cannot hold
// steady on its own.
//
// The pose lines say what the body is DOING; nothing in the prompt said what the
// body IS. For most animals that is fine - a wolf has four legs and the model
// knows it. A crab is the worst case in the game: eight legs, two claws, two
// eyestalks, a shell wider than it is long, and a creature that walks SIDEWAYS,
// so the sheet's standard "facing slightly toward the viewer's right" does not
// even tell it which way to point. Left to itself it re-rotates the body every
// cell, grows a ninth leg, swaps which claw is the big one, and hangs a limb off
// the top of the carapace.
//
// So the invariants get stated ONCE, up front, and apply to all eight cells.
// This is an anatomy sheet, not a pose - if it ever reads like a pose, it is in
// the wrong table.

// NOTHING TOUCHES THE SIDE OF ITS CELL, AND THE PROMPT HAS TO SAY IT AS A TEST.
//
// "Generous blank gutters at all four edges" had been in this prompt for months
// and was being read as a mood. A scan on 2026-09-18 found FIFTEEN of twenty-one
// freshly drawn sheets with at least one frame cut off at a cell line: the grey
// seal in five frames, the great crab's claws in three, and every bird's glide.
// rome saw the wings, because a severed wing is obvious; a seal's flipper ending
// in a straight vertical line is not, and it had been shipping.
//
// What a cut frame costs is worth stating plainly in the prompt, because the
// generator has no way to know it: the missing part is not cropped, it is in the
// NEXT animal's cell, and it comes back as a stray limb the cutter has to guess
// about. Two frames are damaged by one overrun.
const CONTAIN = `
EVERY CELL IS A BOX AND THE ANIMAL STAYS INSIDE IT. In every single cell there must be CLEAR EMPTY MAGENTA between the animal and all four edges of that cell - no part of it touching an edge, and nothing crossing into a neighbouring cell. Not a claw, not a flipper, not a wingtip, not a tail, not a bill, not a foot, not a limb thrown out in a lunge, and not the spread of a body lying dead.

This matters more than filling the cell. A pose drawn small with empty space around it is CORRECT and costs nothing. A pose that reaches its cell edge is broken twice over: the part past the line is lost, and it lands in the next cell where it corrupts that frame too. If a pose will not fit - a lunge at full reach, a body stretched out, a wing fully open - then the animal is being DRAWN TOO BIG, and the answer is to draw the whole animal smaller in every cell, never to let the pose run over.`;


// THE WINGSPAN SETS THE SCALE FOR THE WHOLE SHEET, AND IT KEEPS COMING BACK WRONG.
//
// rome, 2026-09-18, on five birds at once: the wings are cut off in the flying
// frames. They were - and not by the cutter. In the sheets the spread-wing poses
// were drawn WIDER THAN THEIR CELLS, so each one's wingtips were over the line in
// the neighbour's cell, where nothing can get them back. The eagle owl's glide
// lost 72 pixels off one side and 66 off the other.
//
// The cause is scale, not composition: a bird drawn at a comfortable size perched
// has a wingspan two or three times that wide, and it does not fit the same cell.
// So the spread pose has to set the size and everything else has to be drawn
// SMALLER to match - which is the opposite of what a generator does by default,
// because it fills each cell with its subject.
//
// The clause is written as a measurable test rather than an instruction, because
// "generous gutters" had already been in the prompt for months and was being read
// as a suggestion. The cutter now fails a sheet that breaks it (cut-mob-sheet.mjs).
const WINGSPAN = `
THE WINGSPAN DECIDES THE SCALE OF EVERY CELL ON THIS SHEET. Find the pose with the widest spread of wing. That pose must sit INSIDE its cell with CLEAR MAGENTA VISIBLE BEYOND BOTH WINGTIPS - a margin you could fit a thumb in, on the left and on the right. Draw that pose first, at that size, and then draw EVERY OTHER POSE OF THE BIRD AT THE SAME BODY SCALE, which will leave the perched and standing poses looking small in their cells with a lot of empty magenta around them. THAT IS CORRECT. Empty space costs nothing; a wingtip touching the cell edge ruins the frame.

DO NOT enlarge any pose to fill its cell. DO NOT let a wing, a tail, a foot or a bill touch or cross a cell edge in any cell, for any reason. If a wingspan will not fit, the bird is drawn TOO BIG - shrink the whole bird on every cell until it does. A wingtip that reaches the edge of its cell is not a tight crop, it is a severed wing: the rest of it lands in the next bird's cell and is lost.`;

const CONSTANT = {
  "blossomed-thornback": "\nIT IS A VERY OLD, VERY BIG WILD BOAR WITH A HAWTHORN IN FULL FLOWER GROWN OUT OF ITS BACK. The boar: enormous in the shoulder and neck, near-black bristle gone grey along the jaw, a long snout, two long curved yellow tusks. The bush: one low dense dome of black twigs rooted along the spine from the shoulders to the hips, about as high again as the body is deep, COVERED ALL OVER IN SMALL CREAM-WHITE FLOWERS, massed so close that it reads as one white dome, with the points of long pale thorns showing out past them round the edge. The flowers are cream and bone-white with grey shading, NEVER PINK. The bush is part of the animal and moves with it. ONE SOLID BODY: the same bush, the same outline and the same flowers in every cell. No berries, no bird, no loose petal and no loose thorn in the air. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "tallow-back": "\nIT IS A PALE BALD ANIMAL AS BIG AS A DOG, WITH NO EYES, UNDER A SHELL OF OLD CANDLE WAX. The animal: low and thick-bodied, tallow-white wrinkled skin with no hair anywhere, a blunt face with a wet nose and a wide soft mouth, SMOOTH SKIN WHERE THE EYES WOULD GO: no eyes, no sockets, no slits. Small folded ears. Its two front hands are great flat shovels, each as wide as its head, with five broad blunt claws; its hind feet are small. THE SHELL: one thick smooth dome of old candle wax, yellow-white and brown in the creases, covering the whole back from the neck to the rump like a tortoise's, its lower edge a row of thick set drips hanging a little way down the sides. It is hard, dull and old, and it is stuck to the animal and moves with it. ONE SOLID BODY: the same shell, the same drips in every cell. No candles, no wicks, no flame, nothing melting, nothing dripping, nothing lit. Not a tortoise, not a rat, not a dog. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "bell-slough": "\nIT IS A TOAD THE SIZE OF A COW, CAKED IN GREY MUD, WITH A CHURCH BELL WEDGED IN ITS MOUTH. The toad: very wide and low, grey mud dried and cracked over lumpy dark brown skin, two big round eyes standing up on top of the head like wet stones, dull and never lit, a mouth so wide that it goes nearly all the way round the head, no teeth, short thick arms with blunt fingers. THE BELL: one plain old bronze bell as wide across as a big cooking pot, lying on its side inside the mouth with ITS OPEN END OUTWARD, toward whoever the toad is looking at. It is dull dark BROWN bronze, with no green on it anywhere, and one thick plain rim. It never comes out, never turns and never changes size. With the mouth almost shut only a curved strip of the brown rim shows between the lips; with the mouth open the whole round rim is seen, dark inside. The bell is always inside the lips, held all round by them. The tongue is dull pink, as thick as a man's leg, and is SEEN ONLY IN THE ONE CELL THAT NAMES IT. ONE SOLID BODY, the same shape in every cell. No rope, no clapper, no writing on the bell, no loose mud, no puddle, no drips, no plants on its back. Camera: low, near its own level, a little toward the viewer's right.\n",
  "saddled-pony": "\nIT LOOKS LIKE A SMALL NEAT PONY WITH A ROTTEN SADDLE ON IT AND NOBODY RIDING. The pony: black, or black with the wet on it, fine legs, small unshod hooves, a long mane and tail hanging straight down in wet locks with water dripping off the ends. The drips stay close to it and make no pool. Its eyes are dark and ordinary, never lit. No fins, no scales, no weed. Only the teeth are wrong, and only when the mouth is open. THE SADDLE: one small plain old leather saddle, dark grey-green with rot, the seat split along the middle, held by one wide girth, with one plain rusted iron stirrup on a strap at each side. THE BRIDLE: plain, dark and rotten, a rusted bit, and two short broken reins, each no longer than the pony's own head, hanging straight down from the bit. The same saddle, the same split, the same stirrups and the same short reins in every cell. NO RIDER, no pack, no blanket, no hand, no person and no part of a person in any cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  // THE SIX PLACES OFF THE NORTH ROAD (2026-12-23)
  "fallow-doe": "\nIT IS A FALLOW DOE: SMALL, NEAT AND HAS NO ANTLERS. A fine short face, big ears, slim legs. The coat is dull red-brown with rows of small white spots down the back and sides, the belly pale, the tail long for a deer with one black line down it. The same rows of spots in every cell, fawn-brown and never orange. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "white-doe": "\nIT IS A FALLOW DOE, SMALL AND NEAT, WITH NO ANTLERS, AND SHE IS WHITE ALL OVER. White from nose to heel with NO spots and no brown anywhere, the shading in cool grey. Dark, ordinary, living eyes, not pink. A thin edge of dull pink round the rim of each ear and nowhere else. She does not glow. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "red-squirrel": "\nIT IS A RED SQUIRREL: brick red-brown on top, dirty white below, a tail as long as the rest of it, bushy, and a tall tuft of hair on the tip of each ear in every cell. Small hands with separate fingers. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "thornback": "\nIT IS A VERY OLD WILD BOAR WITH A HAWTHORN BUSH GROWN OUT OF ITS BACK. The boar: high in the shoulder, heavy in the neck, dark grey-brown bristle, a long snout, two short worn yellow tusks. The bush: one low dense dome of bare black twigs and long pale thorns with a few small dull leaves, rooted along the spine from the shoulders to the hips, about as high again as the body is deep. The bush is part of the animal and moves with it. ONE SOLID BODY, the same shape in every cell. The same bush, the same outline, in every cell. No flowers, no berries, no bird. No thorn is loose in the air. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "long-hare": "\nIT IS A GAUNT GREY HARE AS TALL AS A MAN, AND IT STANDS UPRIGHT ON ITS HIND LEGS. A true hare's head with a long face, wide-set dark eyes that are ordinary eyes and never lit, and two very long black-tipped ears. A narrow starved body with the ribs showing, very long hind legs and feet, thin arms ending in a hare's forepaws that hang like hands. Thin grey fur, paler down the front, a short tail. ONE SOLID BODY, the same shape in every cell. It never goes on all fours. No clothes, nothing carried, not a man in a mask, not a cartoon rabbit. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-stander": "\nIT IS A BIRD THREE TIMES AS TALL AS A MAN, BUILT LIKE A STANDING STONE. One heavy narrow body, long and upright, square at the shoulders, no wider at any point than a door, on two long straight legs as thick as gateposts with big flat three-toed feet. A long strong neck, a narrow head with no crest, and ONE LONG STRAIGHT BEAK, thick at the root, as long as the neck, stone-grey and blunt. ITS FEATHERS ARE LIKE OVERLAPPING SLATES: broad, flat, hard-edged, pale and dark grey in rows down the body, with a few dull patches of gold and grey lichen on the shoulders and back, the SAME patches in the same places in every cell. A small dark ordinary eye, never lit. ONE SOLID BODY: the wings are shut flat against its sides IN EVERY CELL and are never opened. It is a living bird and not a statue: no carving, no cracks, no moss hanging. It is not a heron, a stork or an ostrich. It does not fly. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "lace-picker": "\nIT IS A LONG BLACK WATER ANIMAL WITH TWO ARMS, AS LONG AS A CART. One smooth thick body like a giant eel, as thick as a man's thigh, the same thickness for most of its length and tapering only at the end, wet-black with a dull slate-grey belly, no scales, no fins, no hair and no hind legs. A BROAD FLAT FACE with a very wide mouth right across it, thin dark lips, no teeth showing, the inside of the mouth dull dark grey, two small ordinary dark eyes set wide apart and never lit. Just behind the head, TWO THIN ARMS, only two, each about as long as a man's, each ending in FIVE EXTREMELY LONG THIN JOINTED FINGERS, longer than the forearm, with blunt tips and no claws. ONE SOLID BODY: the same length, the same thickness and the same two arms in every cell. To fit it in, the body lies in loose curves; it is never cut off by the edge of the cell. No water, no drips, no boots, no laces, no weed on it. It is not a snake, not a mermaid and not a person. Camera: low, near its own level, a little toward the viewer's right.\n",
  "slough": "\nIT IS A TOAD THE SIZE OF A COW, CAKED IN GREY MUD. Very wide and low, the mud dried and cracked over lumpy olive-brown skin, two big round eyes standing up on top of the head like wet stones, dull and never lit, a mouth so wide that it goes nearly all the way round the head, no teeth, short thick arms with blunt fingers. The tongue is dull pink, as thick as a man's leg, and is SEEN ONLY IN THE ONE CELL THAT NAMES IT. ONE SOLID BODY, the same shape in every cell. No loose mud, no puddle, no drips, no plants on its back. Camera: low, near its own level, a little toward the viewer's right.\n",
  "heaper": "\nIT IS A GREAT HUNCHED BEAST MADE OF LAKE MUD AND DROWNED BLACK ROOTS, PACKED INTO ONE SOLID BODY. A high humped back, two enormous arms as thick as tree trunks that reach the ground, big blunt four-fingered fists, two short thick legs, and hardly any head: a low lump between the shoulders with two shallow dents where eyes would be and nothing in them. Dark wet brown mud, with black roots lying in it like sinew along the arms and back. ONE SOLID BODY, the same shape in every cell. The same roots in the same places in every cell. It holds nothing. No timber, no loose lumps, no dripping mud, no leaves. Not a man, not an ape, not a rock golem. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "candle-eater": "\nIT IS A PALE BALD ANIMAL AS BIG AS A DOG, WITH NO EYES. Low and thick-bodied, tallow-white wrinkled skin with no hair anywhere, a blunt face with a wet nose and a wide soft mouth, SMOOTH SKIN WHERE THE EYES WOULD GO: no eyes, no sockets, no slits. Small folded ears. Its two front hands are great flat shovels, each as wide as its head, with five broad blunt claws; its hind feet are small. A crust of old yellow tallow round the mouth and down the chin. ONE SOLID BODY, the same shape in every cell. Not a rat, not a dog, and much bigger than a mole. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "badger": "\nIT IS A BADGER: low, wide and heavy, coarse grey hair on the back, black legs and belly, a white head with ONE black stripe through each eye from nose to ear, small white-tipped ears, very thick forearms and long pale digging claws. The same stripes in every cell. Camera from only a little above its back.\n",
  "old-badger": "\nIT IS A VERY BIG OLD BADGER: as broad as a hearth, low and heavy, coarse grey hair gone thin on the rump, black legs, a head whose white has gone old yellow with ONE dark stripe through each eye, both ears chewed down to a ragged edge, scars on the muzzle. The front teeth are gone and the back teeth are whole: it shows in every cell where the mouth is open. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-tall-stag": "\nHE IS A VERY BIG RED STAG AND THE SAME ONE IN EVERY CELL: a hand higher than any deer should be, long in the leg, grey-brown with a heavy dark mane down the neck. A great wide head of antlers, eight points to each side, the SAME antlers in every cell, neither lost nor grown. An old pale hairless scar in the shape of a hook on his LEFT shoulder, seen wherever that shoulder is seen. The antlers count as part of him: fit them inside the cell with clear space beyond every point. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "down-pony": "\nIT IS A SMALL WILD PONY: short legs, a deep chest, a big plain head, thick through the neck, the colour of wet straw, with a dark line down its back and a rough dark mane so heavy it falls on both sides and over its eyes. NO bridle, no rope, no saddle, no shoes. The same pony in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "rabbit": "\nIT IS A WILD BROWN RABBIT, NOT A HARE: small, round, short in the leg, grey-brown with a rusty patch at the nape, ears no longer than its head, a short white under-tail. The same size in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "buzzard": "\nIT IS A BUZZARD: a broad thickset brown hawk with a pale band across the chest, the SAME band in every cell, wide rounded wings, a short fanned tail with fine bars, plain yellow legs, dark eyes. A little ragged. It is not an eagle. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-grey-dam": "\nSHE IS A HOUND THAT HUNTS BY SIGHT, NOT A WOLF, AND SHE IS HUGE: half as big again as any other of her kind. A long narrow muzzle, small folded ears, a long neck, a deep chest, long legs, a rough iron-grey coat gone thin over the shoulders, old healed scars there. Slack loose skin hangs along her belly. ONE EYE IS WHITE AND BLIND, HER LEFT, and the other dark and clear, the same in every cell; neither is lit. No collar. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "farm-pig": "\nIT IS A FARM PIG, LONG AND LOW, dull pink with sparse ginger bristles and mud on its legs. One big ear falls forward over its eye; the OTHER ear has one clean notch cut in its edge, the same notch in every cell. No tusks. Not a boar and not a cartoon. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "lake-duck": "\nIT IS A SMALL BROWN DUCK, mottled in dull browns, with one short bar of slate blue in each wing that shows when the wing opens, a flat grey beak and dull orange webbed feet. The same bird in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "wet-pony": "\nIT LOOKS LIKE A SMALL NEAT PONY, black, or black with the wet on it: fine legs, small unshod hooves, a long mane and tail hanging straight down in ropes with water dripping off the ends. The drips stay close to it and make no pool. Its eyes are dark and ordinary, never lit. It has no bridle, no fins, no scales, no weed. Only the teeth are wrong, and only when the mouth is open. The same pony in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-ginger-cat": "\nA BIG GINGER TOM, NOT A LION AND NOT A KITTEN: short in the leg, a neck as wide as his head, a dull rust coat with darker bars, a torn left ear, the same ear in every cell. No collar. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-tabby": "\nA SMALL LEAN TABBY, all corners: grey-brown with black stripes, a clean white chin, old thin scars across the nose and shoulders, the same stripes and scars in every cell. No collar. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-white-cat": "\nAN OLD WHITE CAT, thin in the hip, the white gone yellowish at the edges of the ears, the feet and the tail. ONE EYE IS PALE BLUE AND THE OTHER IS GREEN, the same eye blue in every cell; ordinary eyes, never lit. She is deaf: her ears never point at anything. No collar. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.\n",
  "the-grey-dog": `
A WORKING DROVE DOG, NOT A WOLF. Middle-sized, strong and shaggy, a rough grey coat hanging over the brows and along the jaw, the muzzle gone white with age, half-dropped ears, a full tail. No collar, no lead. The same dog and the same coat in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "the-black-dog": `
A WORKING DROVE DOG, NOT A WOLF. Middle-sized, light and quick, a rough coat of black and white: black back and head, a white blaze down the face, white chest and white feet. ONE EYE IS PALE BLUE AND THE OTHER IS BROWN, the same eye blue in every cell: an ordinary eye, never glowing. Half-dropped ears, a long feathered tail. No collar, no lead. The same dog and the same markings in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "gaze-hound": `
IT IS A HOUND THAT HUNTS BY SIGHT, NOT A WOLF AND NOT A PET. Tall and very narrow: a long fine muzzle, small folded ears, a long neck, a deep keel of a chest and a waist drawn up to almost nothing, a high arched back, very long thin legs and a long low whip of a tail. A rough broken coat, brindled grey, longer at the brows and the jaw. Dark steady eyes, both open and clear in every waking cell. No collar, no lead. The same coat and the same build in every cell. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "the-pale-courser": `
IT IS A HOUND THAT HUNTS BY SIGHT, NOT A WOLF AND NOT A PET, AND A VERY BIG ONE. Tall and very narrow: a long fine muzzle, small folded ears, a long neck, a deep keel of a chest and a waist drawn up to almost nothing, a high arched back, very long thin legs and a long low whip of a tail. A rough short coat the colour of dry grass, all one pale straw. Long old scars, healed and hairless, across the front of the chest, THE SAME SCARS IN EVERY CELL. The eyes are very pale, almost white, with a small dark pupil: an ordinary eye, never lit, never glowing. No collar, no lead. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "the-old-grey": `
IT IS OLD, AND IT IS THE SAME OLD WOLF IN EVERY CELL. A very big grey wolf, grey all over with age rather than colour: the muzzle and the brows gone white, the ears notched and torn at the edges, pale old scars showing through the coat on the shoulders and the face. Lean, heavy-boned, long in the leg. The same size, the same scars, the same torn ears in every cell. No red eyes, no glow, no moon. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "wood-sloth": `
ITS CLAWS ARE SHORT, AND THE SAME SIZE IN EVERY CELL. Three short curved claws on each foot, about as long as its toes - never long hooks, never sickles, never longer than the paw itself. Count them and measure them against the paw in every cell: the same short claws, the same length, front and back, in all nine poses. It lives on the ground and walks on all fours; it never hangs from anything. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  // HIS ARMS ARE BONE (rome, 2026-10-18). Sunk out of sight in the water that
  // is never drawn, they came back as stumps ending at the forearm.
  "the-miller": `
HIS ARMS ARE BARE SKELETON ARMS. Both arms are bone and nothing else from the shoulder down - no flesh, no skin, no swelling on them at all: the upper arm bone, the two forearm bones side by side, the knuckled bones of the wrist and both hands of long finger bones. Normal length for a man, whole from shoulder to fingertip, both hands drawn in EVERY cell - never ending at the wrist or the forearm and never sunk out of sight. The water's swelling is in his face and his body; his arms are bone. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  // THE CHAIN IS SMALL (rome, 2026-10-17: the generator kept getting the long
  // chain wrong). Drawn short and worn round his neck, it stays one thing.
  "the-chainman": `
HIS CHAIN IS SMALL AND HANGS ROUND HIS NECK. A short, light iron surveyor's chain of small links, worn round his neck like a heavy necklace, the two ends hanging down his chest - in EVERY cell, the SAME small chain. It is never long, never looped over a shoulder, never trailing to the ground, never coiled in a heap and never crossing the frame. Ignore the description's chain over the shoulder: draw it round his neck. Where a pose has him handle it, he lifts a little of it in his fingers and it stays round his neck. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "pale-crawler": `
IT HAS FOUR LEGS. "Boneless" in the description means soft and pale-skinned, NOT legless: this is NOT a slug, a worm, a grub, a leech or a snake, and it never moves on its belly. It is a low, long four-legged crawler built like a hairless salamander or a blind cave mole the size of a large dog: a heavy smooth eyeless head, rounded at the front, with a wide slit mouth of small pointed teeth; a thick pale body in loose folds of skin; a short tapering tail; and FOUR muscular limbs, two at the shoulders and two at the hips, each ending in a splayed hand of long pale clawed fingers that grip the ground. The body is carried clear of the ground on those four legs, elbows and knees bent out to the sides like a lizard's. Count the legs in every cell: FOUR, all of them drawn and attached, in every pose - standing, walking, feeding, striking, and lying dead. No eyes anywhere on the head. Camera: eye-level three-quarter view, facing slightly toward the viewer's right.
`,
  "wrack-crab": `
THE SAME ANIMAL IN ALL EIGHT CELLS - COUNT IT EVERY TIME. One carapace. TWO claws. EIGHT walking legs, four down each side. TWO eyestalks. Never a ninth leg, never a third claw, never a limb growing out of the top or the back of the shell, never a leg that does not reach the body. Every leg is jointed the same way and comes off the shell's edge, not its surface.

ONE CLAW IS HELD HIGH AND THE OTHER TUCKED IN LOW AGAINST THE BODY, and it is the SAME claw high in every cell. The two are close to the same size - this is a small crab, not a fiddler. The carapace is the width of two hands across, a broad low oval WIDER SIDE TO SIDE THAN FRONT TO BACK, mottled green-black, with weed caught along the back edge in the same places every time.

THIS ANIMAL HAS NO JAWS, NO MOUTHPARTS RAISED, NO HEAD AND NO NECK. It does not bite with a mouth and it does not have a face to turn. Everything it does, it does with the CLAWS and the eyestalks. Do not draw a head, a muzzle, a jaw or a neck on it in any cell.

CAMERA FOR THIS ANIMAL: it is a sideways-walking crab, so it has no profile to turn. Show it FRONT-QUARTER in every cell - the front edge of the shell and both eyestalks toward the viewer, the long axis of the body running across the cell from left to right, the legs spread to both sides. Keep that same viewpoint in all eight; do not rotate it to a side-on or top-down view in any of them.
`,
  "devil-crab": `
THE SAME ANIMAL IN ALL EIGHT CELLS - COUNT IT EVERY TIME. One carapace. TWO claws. EIGHT walking legs, four down each side. TWO eyestalks. Never a ninth leg, never a third claw, never a limb growing out of the top or the back of the shell, never a leg that does not reach the body. Every leg is jointed the same way and comes off the shell's edge, not its surface.

BOTH CLAWS ARE HEAVY AND CLOSE TO THE SAME SIZE AS EACH OTHER, blunt and thick for their length, and neither is ever drawn small. The carapace is a broad low oval WIDER SIDE TO SIDE THAN FRONT TO BACK, deep bruised red, smooth-plated. The eyes are red.

THIS ANIMAL HAS NO JAWS, NO MOUTHPARTS RAISED, NO HEAD AND NO NECK. It does not bite with a mouth and it does not have a face to turn. Everything it does, it does with the CLAWS and the eyestalks. Do not draw a head, a muzzle, a jaw or a neck on it in any cell.

CAMERA FOR THIS ANIMAL: it is a sideways-walking crab, so it has no profile to turn. Show it FRONT-QUARTER in every cell - the front edge of the shell and both eyestalks toward the viewer, the long axis of the body running across the cell from left to right, the legs spread to both sides. Keep that same viewpoint in all eight; do not rotate it to a side-on or top-down view in any of them.
`,
  "the-great-crab": `
THE SAME ANIMAL IN ALL EIGHT CELLS - COUNT IT EVERY TIME. One carapace. TWO claws. EIGHT walking legs, four down each side. TWO eyestalks. Never a ninth leg, never a third claw, never a limb growing out of the top or the back of the shell, never a leg that does not reach the body. Every leg is jointed the same way and comes off the shell's edge, not its surface.

THE LARGE CLAW IS ALWAYS THE ANIMAL'S LEFT AND THE SMALL CLAW ALWAYS ITS RIGHT. This does not swap between cells for any reason. The large one is roughly twice the other and its closing edge is worn smooth; the small one keeps its serrations.

The carapace is a broad low oval, clearly WIDER SIDE TO SIDE THAN IT IS LONG FRONT TO BACK, crusted white with salt and carrying barnacles in the same places in every cell.

CAMERA FOR THIS ANIMAL: it is a sideways-walking crab, so it has no profile to turn. Show it FRONT-QUARTER in every cell - the front edge of the shell and both eyestalks toward the viewer, the long axis of the body running across the cell from left to right, the legs spread to both sides. Keep that same viewpoint in all eight; do not rotate it to a side-on or top-down view in any of them.
`,
  "the-great-devil-crab": `
THE SAME ANIMAL IN ALL EIGHT CELLS - COUNT IT EVERY TIME. One carapace. TWO claws. EIGHT walking legs, four down each side. TWO eyestalks. Never a ninth leg, never a third claw, never a limb growing out of the top or the back of the shell, never a leg that does not reach the body. Every leg is jointed the same way and comes off the shell's edge, not its surface.

BOTH CLAWS ARE THE LARGE ONE - a MATCHED PAIR, the same size and shape as each other, each of them the size of a great crab's single big claw. Neither is ever drawn small. A pale filed line runs the closing edge of both.

The carapace is a broad low oval, clearly WIDER SIDE TO SIDE THAN IT IS LONG FRONT TO BACK, deep bruised red, the plates split along the seams and healed over in raised ridges - the same ridges in the same places in every cell.

CAMERA FOR THIS ANIMAL: it is a sideways-walking crab, so it has no profile to turn. Show it FRONT-QUARTER in every cell - the front edge of the shell and both eyestalks toward the viewer, the long axis of the body running across the cell from left to right, the legs spread to both sides. Keep that same viewpoint in all eight; do not rotate it to a side-on or top-down view in any of them.
`,
};

const HOLLOW_EYES = `
THE EYES ARE A MARKER COLOUR, NOT A DESIGN CHOICE. Draw the visible interior of both eye sockets as flat solid #00D0D0 CYAN, filling the opening edge to edge, with no highlight, no pupil, no iris detail and no dark line drawn across them. NOTHING ELSE anywhere on this sheet may be cyan or near cyan. This is not the colour they end up: it is a key the pipeline replaces, exactly the way the magenta background is. Keep them the same shape, the same size and the same set in the skull across all poses.`;

// A HELM WITH NOBODY IN IT HAS NO EYES TO KEY.
//
// HOLLOW drives the blood-moon eyes, so every HOLLOW creature was handed the
// cyan marker block automatically - and for the keep's armour that is a flat
// contradiction of the one line anybody remembers about it. The warden's entry
// is "where a face should be, the visor shows only the room behind it". It was
// drawn with two lit cyan eyes in the slot, which is the opposite of the
// creature. The watchman is the same: what looks down the road is the HELM.
//
// These get an explicit no-eyes instruction instead. The consequence is that
// they have no eye layer to turn red on a blood moon, and that is correct -
// nothing lights up in an empty visor. MOB_EYES gates the overlay, so a
// creature with no layer cut simply never gets one.
// MAN-SHAPED THINGS ARE NOT ANIMALS, AND THE BOILERPLATE SAYS ANIMAL.
//
// Every line of the standing template is written for a beast: ONE ANIMAL PER
// CELL, nothing in the cell but the ANIMAL, the ANIMAL stays inside the box,
// species anatomy must remain authentic, do not make the animal a dragon
// hybrid. For the HOLLOW that is answered by the body block, which opens "THIS
// IS NOT A LIVING PERSON" and describes a man. For anything man-shaped that is
// NOT hollow, nothing anywhere in the prompt says so - and the cutpurse came
// back as a beaked animal on all fours with claws.
//
// Its entry is "whatever it was, it has hands and it knows what a purse is".
// That is a degraded PERSON, and the picture has to start from a person.
const MANSHAPED = {
  "the-letter-cutter": "SHE IS A THIN OLD WOMAN, A STONE CUTTER, AT HER WORK. Two arms, two legs, a head: small, narrow and upright, about seventy, with strong wrists and big knuckles. A plain long-sleeved gown to the ankle with the sleeves pushed up to the elbow, a long heavy apron over it from the chest to the shins, tied behind with a string, plain flat shoes. A deep plain linen hood pulled well forward, the face set back in its shadow with only the nose, the cheek and the jaw catching the light, old, lined and calm. SHE HAS NO COLOUR: skin, hood, gown, apron and tools are all the one pale cold ash-grey, darker only in the ink lines and the folds. SHE IS ONE SOLID FIGURE with a clean edge all the way round, both feet drawn whole: not see-through, no mist, no glow, no trailing wisps, no floating, no fading away at the feet, no shroud, no sheet, no chains. Not a corpse, not a skeleton, not a ghoul: no wounds, no rot, no bones showing. A short round wooden mallet with a stubby handle and one plain iron chisel as long as her hand, the same two in every cell.",
  "thorn-man": "IT IS A COAT FULL OF BLACKTHORN IN THE SHAPE OF A MAN, WITH NOBODY IN IT. Two arms, two legs, a head: a big PALE ragged farm coat, faded to the colour of old sacking, with large black buttons done up in the WRONG holes so that it hangs crooked, and stuffed breeches tied at the ankle with twine. No feet and no hands, only stiff bunches of bare black twigs with long thorns at the cuffs and the ankles. THE STUFFING IS BARE BLACK THORN TWIGS, NOT STRAW: it has pushed out through the split seams at the shoulders, the elbows, the sides and the knees in short stiff tufts, black against the pale cloth, the thorns as long as a finger. The tufts are in the same places and the same size in every cell. The head is a tied sack, flat and lumpy, with a few black stitches where a mouth might go and a few thorn points come through it from inside. NO EYES, no holes for eyes, nothing lit, no carved grin, no pumpkin, no hat, no crown of thorns, no bones, no flesh, no straw, no leaves, no flowers. The same coat, the same wrong buttons, in every cell.",
  "the-chalk-man": "HE IS A HUGE STOOPED MAN MADE OF BROKEN CHALK, TORN UP OUT OF A HILLSIDE. Two arms, two legs, one head set low between massive hunched shoulders. The arms are thick and long, the hands reaching down to his knees, with big blunt fingers. HIS BODY IS ROUGH LUMPS OF OFF-WHITE CHALK packed hard together into ONE SOLID BODY, with deep dark cracks between the lumps and grey in the shadows, no gaps right through him and no loose pieces. A few BLACK FLINTS, broken and sharp, stick out of his upper back and out of the knuckles of both hands, short and thick, the same flints in the same places in every cell. A THICK MAT OF OLD TURF, dull olive-brown grass with dark earth and short roots along its torn edge, lies over the top of his head and both shoulders like a hide and hangs no lower than his ribs, close against the body, the same in every cell. HIS FACE IS CUT WITH A SPADE: two deep dark holes for eyes and one long dark slot for a mouth, with no nose, no teeth, and no light or glow in them. No clothes, and the body between the legs is plain broken chalk. No dust, no crumbs falling, no ground under him.",
  "straw-man": "IT IS A COAT FULL OF STRAW IN THE SHAPE OF A MAN, WITH NOBODY IN IT. Two arms, two legs, a head: a big dark ragged farm coat with large black buttons done up in the WRONG holes so it hangs crooked, stuffed breeches tied at the ankle with twine, no feet and no hands, only bunches of straw at the cuffs and the ankles. The head is a tied sack, flat and lumpy, with a few black stitches where a mouth might go. NO EYES, no holes for eyes, nothing lit, no carved grin, no pumpkin, no hat, no bones, no flesh. The same coat, the same wrong buttons, in every cell.",
  "cutpurse": "Half the size of a man and twice as quick, but a MAN'S SHAPE: two arms, two legs, a head on a neck, upright or crouched on its heels the way a man crouches - never on all fours, never a muzzle, never a beak, never an animal's hind leg. Whatever it used to be, it has a man's hands and they are the whole point of it: long, knuckly, grabbing fingers. Ragged and filthy and starved down, not furred and not clawed.",
  // THE LIVING MEN (rome, 2026-10-20). The cutthroat was handed the cutpurse's
  // degraded half-man - "ragged and filthy and starved down" - and three living
  // men came back with gaunt faces and their eyes shut. They are people.
  "rag-and-bone": "IT IS MAN-SHAPED AND HALF AGAIN A MAN'S SIZE. Two arms, two legs, a head, standing upright - a big hunched human frame under its load, not a beast. Nothing of the body underneath is visible at all: every inch is hung with what it has found, buckles, snapped blades, mail skirts, a boot, a tin cup, lashed on with wire and gut, and all of it swings when it swings.",
  "verdigris-thing": "IT IS MAN-SHAPED. Two arms, two legs, a head, standing and moving upright like a man, under a century of green crust that has thickened its outline and blurred the features. A man under corrosion - not an animal, not a lump, not a blob. The shape is still a person's.",
  // THE KEEPER OF THE HOLDING (rome, 2026-09-27): a monster, not a human - "his"
  // stays in the world text, since a thing need not be human to be his. This is
  // the look its sheet was drawn from; it lived only in that one handed-over
  // prompt until the redo of 2026-10-20 came back without it.
  "the-keeper-of-the-holding": "IT IS A MONSTER, NOT A HUMAN. A very tall, very thin grey thing, far taller than a doorway is meant for: its limbs are too long and bend at one joint too many, its skin is dry, pale grey and pulled tight over the bones, and its hands are long and spidery with black nails. Its head is long and narrow and bald, hanging forward on a long neck, with a wide lipless mouth and two small, black, sunken eyes. It wears the old household coat with faded facings, too short in the sleeves for its arms, old boots, and the ring of iron keys at its belt. It stands upright on two legs, stooped under a ceiling that is not there.",
  "the-drowned": "IT IS A DROWNED MAN AND KEEPS A MAN'S SHAPE. Two arms, two legs, a head on a neck, standing upright. Bloated - swollen thick at the limbs and the belly, the skin tight and waterlogged - but still plainly the body of a person, not a beast and not a shapeless mass.",
  // THE WOODWARD (rome, 2026-09-27): not human either. Like the keeper's, his
  // look lived only in the prompt handed over that day, and that prompt is gone;
  // this is written from the sheet it drew (2026-10-27).
  "the-woodward": "HE IS A MONSTER, NOT A MAN, THOUGH HE IS MAN-SHAPED. Two arms, two legs, a head, standing upright, big and heavy-built - but there is no skin and no flesh: the whole body is dark wood, furrowed bark over a frame of grown timber, the grain running down the limbs like muscle. The face is a long mask of bark with two deep dark eye-holes and no mouth to speak of, and from the top of the head a crown of short broken twigs stands up. The feet are roots, splayed and gripping. Over it all hangs a long coat of oiled leather gone black with age, open down the front, torn at the hem, with grey-green lichen grown thick over the shoulders.",
  "drowned-hulk": "IT IS A DROWNED MAN AND KEEPS A MAN'S SHAPE, swollen vast. Two arms, two legs, a head on a neck, standing upright, enormously bloated and pale - far bigger than a man but built like one, not a beast and not a shapeless mass.",
};
const MAN = MANSHAPED[id] ? "\n" + MANSHAPED[id] + "\n" : "";

const FACELESS = {
  "warden": "visor", "warden-surface": "visor", "warden-captain": "visor",
  "last-watchman": "helm",
};
const NO_EYES = `
THERE IS NO FACE IN THERE, AND NOTHING LIGHTS UP IN THE GAP. The opening in the ${FACELESS[id] || "helm"} is EMPTY and stays empty in every cell: flat black shadow, no eyes, no eyeshine, no pupils, no glow, no points of light, no skull, no features of any kind behind it. Nothing anywhere on this sheet is cyan or near cyan. What the gap shows is dark, and the dark is the whole point of it.`;
const EYE_BLOCK = FACELESS[id] ? NO_EYES : HOLLOW_EYES;

// WHAT IT HAS IN ITS HANDS, from the world's own tables rather than from the
// look of the thing. Drawn empty-handed, the keep's soldiery came back as men
// throwing punches in plate - and the game had already answered the question:
// gear_item and loot_item say the bone knight holds a sword and a kite shield,
// the captain a maul rusted to its gauntlets and a tower shield, the warden the
// lantern that gives no light. An armed creature drawn unarmed is wrong in the
// one frame that matters most, the attack.
const CARRIES = {
  "thorn-man": "IT HAS NOTHING IN ITS CUFFS BUT THORN TWIGS. No hands, no tool, no hay-fork, no whip. The twigs at the end of each arm are one short stiff bunch, about as long as a hand would be, the same in every cell.",
  "the-seamstress": "SHE HAS ONE PAIR OF OLD IRON SHEARS, AND THEY ARE ALWAYS SHUT. They are spring shears, the kind made from one strip of iron: two long plain pointed blades lying flat together, joined at the back end by one round bow of iron. Dark, plain and heavy, exactly as long as her forearm from the elbow to the wrist. THE SHEARS ARE ONE FIXED SHAPE AND ONE FIXED LENGTH IN EVERY CELL: shut, straight, never open, never bent, never shorter. When they are in her hand it is always her RIGHT fist, closed round the narrow part just in front of the bow, the bow behind her fist and the blades in front of it. In the two cells where both her hands are busy they hang points down from her belt on her right hip. No thread, no string, no rope and no needle in her hands in any cell, no knife, no steel cap.",
  "beater": "HE HAS A STAFF: peeled ash, pale, as thick as his wrist, burred over at both ends. THE STAFF IS ONE FIXED LENGTH IN EVERY CELL: stood on the ground beside him it reaches exactly to the top of his shoulder, and it is that same length and that same thickness when it is lifted, swung or lying on the ground. NEVER draw it shorter to make it fit, and never point it at the viewer, which would make it look short: it lies flat along the picture, whole, with both its ends in plain sight. If it will not fit, draw the whole man AND his staff smaller, by the same amount in every cell. THE GRIP is one dark worn place a quarter of the way along from the butt end; in every two-handed cell both his fists are close together on the grip, and the other three quarters of the staff stands clear beyond them. It is in his hands in every cell but the last. The same staff in every cell.",
  "master-beater": "HE HAS A STAFF: dark ash, as thick as his wrist, one end shod in worn dull brass and the other end plain. THE STAFF IS ONE FIXED LENGTH IN EVERY CELL: stood on the ground beside him it reaches exactly to the top of his shoulder, and it is that same length and that same thickness when it is lifted, swung or lying on the ground. NEVER draw it shorter to make it fit, and never point it at the viewer, which would make it look short: it lies flat along the picture, whole, with both its ends in plain sight. If it will not fit, draw the whole man AND his staff smaller, by the same amount in every cell. THE GRIP is one dark worn place a quarter of the way along from the plain end; in every two-handed cell both his fists are close together on the grip, and the other three quarters of the staff stands clear beyond them. It is in his hands in every cell but the last. The same staff, the same brass end, in every cell.",
  "netman": "HE HAS A ROPE NET, dark with tar, small lead weights along its edge, gathered up in thick folds over one arm. It is with him in every cell and STAYS SHORT AND CLOSE TO HIM: no end of it leaves his cell or runs off to anything. The same net in every cell. No sword, no club.",
  "the-huntsman": "HE HAS A HORN AND A SHORT SWORD. The horn is black with a worn rim, on a strap across his body, in every cell. The sword is short, broad and very plain; it is in its sheath at his belt in the calm cells and in his right hand in the alert, swing and attack cells, and lies by him in death. The same horn and the same sword in every cell. No bow, no spear, no dog.",
  "mound-keeper": "HE HAS NOTHING IN HIS HANDS, and they are always a little curved, as if round something that has gone. No sword, no shield, no crown. The one bronze pin at his shoulder is the same in every cell.",
  "black-mound-keeper": "HE HAS NOTHING IN HIS HANDS. ROUND HIS NECK IS A THIN PLAITED CORD OF BLACK HIDE with one hard knot under his LEFT ear, drawn close, the short end hanging; the same cord and the same knot in every cell. No wound. No sword, no shield.",
  "hauler": "A STOUT LEATHER HARNESS crosses his chest and both shoulders, with an iron ring at the back and one at the front. THE RINGS ARE EMPTY AND NO ROPE IS DRAWN ANYWHERE, whatever the description says: none in his hands, none on the harness, and no other man. The same harness in every cell.",
  "head-hauler": "A STOUT LEATHER HARNESS crosses his chest and both shoulders, with an iron ring at the back and one at the front. THE RINGS ARE EMPTY AND NO ROPE IS DRAWN ANYWHERE, whatever the description says: none in his hands, none on the harness, and no other man. The same harness in every cell. A SMALL PLAIN KNIFE hangs at his neck, close against the harness, the same knife in every cell; where a pose has it in his fist it is not at his neck.",
  "bench-man": "HE HAS A ROUGH GREY STONE THE SIZE OF A LOAF in his hand in every cell but the two walking cells, where his hands are empty. The row of stones beside him is NOT drawn. No bar, no pick, no hammer.",
  "the-quarry-master": "HE HAS A LONG IRON BAR AND A WOODEN RULE. THE BAR IS ONE PLAIN STRAIGHT ROUND ROD OF DARK IRON, THE SAME SHAPE IN EVERY CELL: as thick as his thumb, exactly the same thickness from one end to the other, and both ends alike, cut off square. It is like a length of broom handle made of iron. No hook, no claw, no fork, no curve, no bend, no point, no chisel tip, no flattened end, no knob and no handle, at either end, in any cell, and it does not bend when he strikes. THE BAR IS ONE FIXED LENGTH IN EVERY CELL: stood on the ground beside him it reaches exactly to the top of his shoulder, and it is that same length and that same thickness when it is cocked back, rammed out, carried or lying on the ground. NEVER draw it shorter to make it fit, and never longer to make the blow reach; the reach comes from his arms and his step. Never point it at the viewer, which would make it look short: it lies flat along the picture, whole, with both its ends in plain sight. If it will not fit, draw the whole man AND his bar smaller, by the same amount in every cell. HIS HANDS DO NOT SLIDE ALONG IT: in the alert and the attack his front hand is closed on the exact middle of the bar and his back hand close to its back end, the end on the left of the picture, the same two places in both cells. In the two walking cells he carries it level in one hand, held by the middle, low along his near side. The rule is a plain folding wooden one, unmarked, in his other hand or through his belt. The same two things in every cell. No hammer, no sword.",
  "under-rower": "HE HAS NOTHING IN HIS HANDS. No oar, no rope, no hook, no boat.",
  "the-chalk-man": "HE HAS NOTHING IN HIS HANDS. No club, no staff. The flints are part of his knuckles, not something he holds.",
  "straw-man": "IT HAS NOTHING IN ITS CUFFS BUT STRAW. No hands, no tool, no hay-fork. In the blow a few black thorn twigs stick out of the cuff with the straw.",
  "the-boat-keeper": "SHE HAS TWO IRON ROWLOCKS AT HER BELT: the plain iron forks that hold an oar on the side of a boat, each one a U as wide as her palm on a short straight pin, dark and worn. They hang side by side, close together, on her hip, flat against the coat, never in her hands: the same two, on the same hip, the same size, in every cell where that hip is seen. Nothing else hangs from the belt.",
  "the-waller": "HE HAS ONE LONG-HANDLED HAMMER: a plain ash handle as long as his arm and one square iron head, dull and dark, the SAME hammer in every cell. It is pushed through his belt at his RIGHT hip, head up, in the cells where it is not named in his hand, and in his RIGHT hand in the cells where it is. HE HAS ONE FLAT STONE, and it is in the ONE cell that names it and in no other. No sword, no shield, no pack.",
  "the-ploughwoman": "SHE HAS NOTHING IN HER HANDS except in the cells that name something: the long fork is in one cell only, and the padded strap is in one cell only.",
  "the-goat-wife": "SHE HAS A SMALL KNIFE AT HER WAIST: short, plain, wooden-handled, hanging flat against the apron on the same side in every cell, except the one cell where it is in her hand.",
  "the-goatherd": "HE HAS A CROOK AND A HORN. The crook is a plain ash staff as tall as his shoulder with one open curl at the top, the SAME crook in every cell but the one that leaves it out. The horn is one short curved goat's horn, dark and plain, at his hip in every cell but the one where he blows it.",
  "the-old-drover": "HE HAS HIS STICK: a plain hazel stick to his waist, worn smooth at the grip, in his hand or in the crook of his arm in every cell. The harmonica is a small plain mouth-organ with pearwood sides, and is seen only in the two frames that name it.",
  "hookman": "HE IS ARMED WITH A HOOKED POLE. A plain wooden boatman's pole with one iron hook at its end, about twice as long as he is tall. It is in his hands in every cell and MOVES WITH THE POSE. TO FIT IT IN, hold it slanting or level and coming forward toward the viewer so that it is foreshortened: the whole pole and its hook stay inside the cell, and the man stays a good size. One pole, one hook, the same in every cell. He never punches.",
  "the-old-hookman": "HE IS ARMED WITH A HOOKED POLE. An old wooden boatman's pole, dark with handling, with one iron hook at its end worn bright along the inside of its curve, about twice as long as he is tall. It is in his hands in every cell and MOVES WITH THE POSE. TO FIT IT IN, hold it slanting or level and coming forward toward the viewer so that it is foreshortened: the whole pole and its hook stay inside the cell, and the man stays a good size. One pole, one hook, the same in every cell. He never punches.",
  "the-bridge-holder": "HE IS ARMED WITH A POLE MADE OUT OF A BRIDGE TIMBER. A squared oak beam as thick as a man's calf and AS LONG AS HE IS TALL, no longer, weathered grey, the old bolt-holes still in it. ONE END IS THE HOOK END, with a long iron hook bound to it; THE OTHER END IS PLAIN, with no iron on it. THE POLE NEVER TURNS ROUND: when it is level the HOOK END IS ALWAYS ON THE RIGHT of the picture, out in front of him, and the PLAIN END IS ALWAYS ON THE LEFT, behind him; when it stands upright the hook end is up and the plain end is on the ground; in the chop it slants, the plain end up on the left and the hook end down on the right. It lies flat along the picture and is never pointed at the viewer, never foreshortened, and never the other way about. HIS HANDS NEVER MOVE ALONG THE POLE. Two bands of black leather are bound round it, the same two in every cell: the BACK BAND close to the plain end, and the FRONT BAND at the exact middle. In every two-handed cell his back hand is closed on the back band and his front hand on the front band, and nowhere else. In the two cells where he holds it in one hand, that hand is on the front band. No hand is ever between the bands, or between the front band and the hook. The whole pole and its hook stay inside the cell. It is in his hands in every cell. THE TWO WALKING CELLS, 4 AND 5, ARE SEEN FROM THE SIDE. He walks straight across the picture toward its right edge, never toward the viewer: the hood, the beard, the chest, the hips, both knees and both boots all point to the right, and the face is in profile. The stride opens along the picture, the front leg to the right and the back leg to the left, and no boot sole faces the viewer. He carries the pole in both hands, one on each band, low along his near side, the hook end ahead of him to the right and the plain end behind him to the left, the same way in both cells, with his legs clear below it. HIS TOLL-BOX IS AT HIS SIDE IN EVERY CELL: a small plain wooden box with a lid, no bigger than a loaf, hung high and flat against his left hip by its rope handle from a strap over the shoulder, never in front of his legs. It never stands on the ground. One pole, one hook, one box, the same in every cell. He never punches.",
  "lodger": "HE HAS NOTHING IN HIS HANDS. He is not armed and never was: what he uses is his two bare hands.",
  "the-landlord": "HE HAS NOTHING IN HIS HANDS. A short pencil is stuck behind one ear, the same ear in every cell. What he fights with is his fists.",
  "door-tier": "HE IS WOUND ABOUT WITH CORD: thin pale hemp cord round and round his waist and over one shoulder, wound tight and tied off with no loose end. NO CORD, NO ROPE AND NO STRING IS EVER IN HIS HANDS, whatever the description says: his hands are empty in every cell but the fighting stance and the blow. An iron spike as long as a hand hangs at his neck, and in the fighting stance and the blow it is in his fist instead, with nothing trailing from it.",
  "the-first-tier": "HE CARRIES A HEAVY COIL OF PALE HEMP CORD ON EACH ARM, one hung from each shoulder to the elbow, the same two coils in every cell. BOTH HANDS ARE EMPTY IN EVERY CELL: no rope, no cord and no string is in his hands, round them, between them or hanging from them. The two coils stay up on his shoulders, tied off, with no loose end, and he never touches them.",
  "the-bellman": "HIS HANDS ARE EMPTY IN EVERY CELL. No rope is in his hands or anywhere on him. One iron key hangs from his belt on a loop of ribbon, in every cell. He has no bell with him and none is drawn.",
  "the-alderman": "HE IS ARMED WITH THE TOWN'S MACE. A ceremonial mace as long as his arm and heavy enough to kill with: a dark iron-bound shaft and a big crowned head of tarnished silver. It is in his hands in every cell and MOVES WITH THE POSE, and lies beside him in death. The same mace, the same size, in every cell. He never punches. HE IS ON HIS FEET IN EVERY CELL BUT THE LAST: never sitting, and no chair, no post and no table is drawn in any cell.",
  "the-woodward": "HE IS ARMED WITH A FELLING AXE: a long ash haft and a broad, worn steel head. It is in his hands in every cell and MOVES WITH THE POSE - carried low at the trail at rest and on the move, taken up across the body when he has seen you, raised high overhead and brought down in the blow, swung flat at full reach in the sweep, and lying beside him in death.",
  "the-cook": "HE IS ARMED WITH HIS CLEAVER. A heavy kitchen cleaver, square-bladed, the edge pitted with rust, is in one hand in every cell and MOVES WITH THE POSE - held low at his side at rest and on the move, drawn down a sharpening steel when he hones it, wiped flat across his apron, raised above his head at the top of the swing, brought down in the blow, lying beside him in death. A long butcher's sharpening steel hangs from his apron strings in every cell except the one where he hones the blade on it. He never punches.",
  "the-sapper": "HE IS ARMED WITH HIS PICK. A short-hafted sapper's pick, heavy in the head, is in his hands in every cell and MOVES WITH THE POSE - working at nothing in front of him while he works the face, held still while he listens, swung down overhand in the blow, lying beside him in death. He never punches.",
  "skeleton": "IT IS ARMED, AND THE SWORD IS WHAT IT FIGHTS WITH. A soldier's arming sword, the edge gone to orange rust-lace, in one bare-boned hand. The sword is PRESENT in every cell and MOVES WITH THE POSE - carried low at rest, up in the guard, swung through in the blow, and lying with the body in death. It is never held in one frozen carry position while the pose changes around it.",
  "bone-knight": "IT IS ARMED, AND IT KEPT ITS SHIELD. A rusted arming sword in one hand, an ancient kite-shield on the other arm, lacquer crazed over older bone. Both are PRESENT in every cell and BOTH MOVE WITH THE POSE - the sword cuts and the shield covers. This is the one that remembers how to use them, so it must never be drawn striking with anything but the sword.",
  "warden": "IT CARRIES A LANTERN AND HAS NO WEAPON AT ALL. A dark iron lantern hangs from one gauntlet, unlit - no flame, no glow, no light coming out of it - in every cell. It is a thing carried on a round, not a light source. The other gauntlet is empty, and because it has nothing to fight with, the blow IS that empty gauntlet: a straight armoured punch. That is correct for this one and only this one.",
  "warden-surface": "IT CARRIES A LANTERN AND HAS NO WEAPON AT ALL. A dark iron lantern hangs from one gauntlet, unlit - no flame, no glow, no light coming out of it - in every cell. It is a thing carried on a round, not a light source. The other gauntlet is empty, and because it has nothing to fight with, the blow IS that empty gauntlet: a straight armoured punch. That is correct for this one and only this one.",
  "warden-captain": "IT IS ARMED, AND THE WEAPON IS PART OF IT. A long rusted maul CORRODED SOLID TO ITS GAUNTLETS - hands and haft are one piece of rust and do not come apart - and a tower shield on the other arm, its rim worn to an edge. Both are PRESENT in every cell and MOVE WITH THE POSE. It cannot put the maul down and it cannot punch: every blow it throws is thrown with the maul.",
  "last-watchman": "HE IS STILL IN HIS KIT AND HE IS ARMED WITH A SPEAR. A watchman's harness buckled tight, a grey mantle off the shoulders, boots resoled with mismatched scavenged leather, and a spear. The spear is PRESENT in every cell and MOVES WITH THE POSE - grounded and upright while he stands his post, levelled and driven forward in the blow, lying beside him in death. HE NEVER PUNCHES. A man with a spear in his hands does not throw a fist, and a spear held frozen upright while the body lunges is the single worst thing this sheet can come back as.",
};
const HELD = CARRIES[id] ? "\n" + CARRIES[id] + "\n" : "";

const WHAT_IT_IS = !inSet("HOLLOW") ? HELD : inSet("GRAVE_FLESH") || TOWN[id] ? `
THIS IS NOT A LIVING PERSON, AND THE BODY ITSELF MUST SAY SO. The test: if you covered the head completely, this must still be unmistakably a dead thing. Do not put the deadness in the face or the skin tone alone. The wrongness is in the anatomy - in what is missing, and in mass that is wrong for a living body.

WHAT IS LEFT OF THIS ONE:
${(LAND_DEAD[id] && LAND_DEAD[id].head) || "- THE HEAD READS AS A SKULL FIRST: jaw and one cheekbone bare to the bone, teeth showing where the lip is gone, eye sockets deep and hollowed, hair down to a few plastered strands."}
${(LAND_DEAD[id] && LAND_DEAD[id].torso) || "- THE TORSO HAS THE WRONG MASS: collapsed and narrow where a living man is thick, the clothing hanging off a frame with no bulk in it, ribs plain at the opening."}
${(LAND_DEAD[id] && LAND_DEAD[id].decay) || DECAY[id] || "- [NO DECAY SIGNATURE FOR THIS ONE - write one before generating, or it comes back as the same grey man as the others]"}
${LAND_DEAD[id] ? LAND_DEAD[id].cloth : id === "the-salt-widow"
  ? "- THE COAT IS STIFF, PALE AND SALT-RIMED, standing away from the body in board-like folds rather than hanging wet."
  : "- The clothing is sodden black through to the hem, salt-crusted, weed caught in it."}${LAND_DEAD[id] ? LAND_DEAD[id].skin : inSet("GRAVE_FLESH") && id === "the-salt-widow" ? "" : SALT_SKIN}

No gore, no blood, no red wounds, no exposed organs, no bandages. No mist, no aura, no glow, no supernatural effect of any kind. ${LAND_DEAD[id] ? LAND_DEAD[id].mood : "Not menacing the viewer and not looking at the viewer: finishing a shift that ended two hundred years ago, and the viewer is not part of it."}
${EYE_BLOCK}
${HELD}` : `
THIS IS NOT A LIVING PERSON. There is nothing inside it. Draw old dry remains held together and still moving: bone and hardened leather-dry tissue, no wet flesh and no blood anywhere. No aura, no mist, no supernatural effect of any kind.
${EYE_BLOCK}
${HELD}`;

// NOTHING IS IN THE CELL BUT THE CREATURE.
//
// The pose lines used to name the thing being worked on - a flue, a pan, fuel
// going into a fire, a wall to brace on, stonework to dress. Every one of those
// gets drawn, fills the cell, wrecks the silhouette and throws the scale off:
// the salt widow came back loading firewood.
//
// IT IS WRITTEN TWICE BECAUSE A WOLF HAS NO HANDS. The clause was drafted for the
// crossing's drowned workmen and then applied to the whole roster, so every
// animal in the game was being told what it may be "wearing", what it may hold
// "in its hands or carrying on its person", and not to draw a scaffold, a flue,
// a pan, firewood, a reed bed or furniture. None of that means anything to a hill
// wolf, and a prompt full of instructions that cannot apply is a prompt the
// generator is free to read loosely.
// WHO HAS HANDS. The worked version of the clause above talks about what a thing
// is wearing, what it holds in its hands, and a list of the objects a drowned
// workman is drawn beside. Every creature in the crossing's dead is one of those;
// so are the living people scattered through the other regions, and they are NOT
// in HOLLOW because they are not dead. Choosing the clause by HOLLOW alone handed
// a shore wrecker the animal version and told him not to draw vegetation.
//
// Kept as a plain list because there is no set in the world that means "person" -
// HOLLOW means undead, THIEVES means it robs you, and a stoat is in THIEVES.
const PEOPLE = new Set([
  "the-seamstress",   // a rare reiver (2026-12-25)
  "strand-thief", "the-wrecker",                       // the shore, living
  "the-bellfounder",                                   // the bell pit, living (rome, 2026-10-20)
  "cutthroat", "road-carrier",                         // the road, living
  "the-herd", "the-milker", "the-butter-wife", "the-one-who-stayed",   // the mountain's shepherds
  "the-reeve", "the-skinner", "the-bonesetter", "the-alewife", "the-old-drover", "the-wright",   // Unthank (2026-12-22)
  "hookman", "the-old-hookman", "the-bridge-holder",   // the men on the bridge (2026-12-22)
  "the-old-farmer", "the-weaver", "the-young-farmer", "the-widow", "the-smith", "the-baker", "the-lamplighter", "the-tanner", "the-carter", "the-boat-keeper", "the-islander", "reiver",   // (2026-12-23)
  "the-goat-wife", "the-goatherd", "the-ploughwoman", "the-waller",   // the huts, the Ox Fields, the Walled Hill (2026-12-26)
]);
// A carrier holds its thing in its hands, so it is drawn as a body at work, not an animal.
const worked = () => id === "the-letter-cutter" || inSet("HOLLOW") || PEOPLE.has(id) || !!CARRIES[id];
// Every person in PEOPLE who is not one of the dead.
const LIVING_MEN = { has: (x) => PEOPLE.has(x) && !(x === id && inSet("HOLLOW")) };
// THE LIVING LOOK (rome, 2026-10-20). The strand thief's sheet is the THEME of
// the living: ragged strip-cloth in olive-grey and bone, cord and thongs hung
// with found things, wrapped forearms and shins, worn sandals, etched in dry
// olive, bone and earth-brown. Every living person wears that theme.
// Two ways to get it wrong, both done the same day and both ruled out:
//   - ONE COSTUME FOR ALL: the strand thief's exact clothes on everyone made the
//     cutthroat and the wrecker the same man.
//   - A NEW COSTUME EACH: an officer's coat, a felt hat, an apron and clogs threw
//     the theme away entirely.
// So LIVING_LOOK varies a person INSIDE the theme only - how the head is
// covered, the build, how the rags hang, and what that person carries and has
// hung on them - never a different kind of clothing. A NEW living person goes
// into PEOPLE (and WOMEN if she is one) with a LIVING_LOOK of their own; the tool
// will not write one without it.
const WOMEN = new Set(["the-goat-wife", "the-ploughwoman", "the-seamstress", "the-reeve", "the-alewife", "the-wright", "the-milker", "the-butter-wife", "the-weaver", "the-widow", "the-baker", "the-tanner", "the-boat-keeper"]);
// whose description puts them in their own clothes, so the strand rags are left off
// The carrier too (rome, 2026-10-29): his description puts him in a coat the
// colour of the road, tall and walking upright, and the rags and the crouch
// had drawn a different man.
const OWN_CLOTHES = new Set(["the-ploughwoman", "the-waller", "the-goat-wife", "the-goatherd", "the-seamstress", "the-wrecker", "road-carrier", "the-reeve", "the-skinner", "the-bonesetter", "the-alewife", "the-old-drover", "the-wright", "hookman", "the-old-hookman", "the-bridge-holder", "the-old-farmer", "the-weaver", "the-young-farmer", "the-widow", "the-smith", "the-baker", "the-lamplighter", "the-tanner", "the-carter", "the-boat-keeper", "the-islander", "reiver"]);
const COMES_AT_YOU = new Set(["cutthroat", "strand-thief", "the-wrecker"]);
const LIVING_LOOK = {
  "the-ploughwoman": "Big, broad and strong, about thirty-five, red in the face and neck. A loose undyed shirt with the sleeves rolled, WORN IN A DARK SMOOTH GROOVE ACROSS THE TOP OF EACH SHOULDER, a plain sleeveless brown leather jerkin over it, a thick brown skirt kilted up to the knee over grey stockings, a plain short brown hood, great heavy boots caked in earth to twice their size.",
  "the-waller": "Wide, slow and very strong, about fifty, with a short grey beard. A SLEEVELESS GOATSKIN COAT TO THE THIGH with the hair turned inward and showing only at the edges, a dull brown wool shirt rolled above the elbow, a plain brown hood, a broad leather belt, dark breeches, heavy square-toed boots. HANDS AND FOREARMS WHITE WITH STONE DUST UP TO THE ELBOW, the same in every cell.",
  "the-goat-wife": "Short, solid and strong, about fifty, with thick bare forearms. A plain dark brown dress with the sleeves rolled above the elbow, a square-cut pale apron down to the shin, very clean, tied at the waist, a short brown hooded cape over her shoulders, wooden-soled boots.",
  "the-goatherd": "Tall, long-limbed and spare, about forty, with a short dark beard. A KNEE-LENGTH HOODED COAT WOVEN OF GOAT HAIR in broad bands of dull brown and dirty white, neat and well made, the same bands in the same places in every cell, a wide leather belt, dark breeches, legs wrapped to the knee, stout boots.",
  "the-seamstress": "Thin, hard and quick, all sinew, about forty. A dark quilted jack to the hip, COVERED ALL OVER IN SMALL SQUARE PATCHES of olive, brown and bone cloth, each one sewn on straight with small even stitches, the same patches in the same places in every cell. Dark hose, patched the same way at both knees, boots bound round and round with rags so that they make no sound. A wide plain leather belt. Her hood is bare: no cap and no helmet over it.",
  "the-old-farmer": "Old, thick and bow-legged. THREE WAISTCOATS one over another, brown, grey and dull green, the hems showing one below the next, a coarse shirt, breeches, old boots. A short grizzled beard shows under the hood with one pale bristle caught in it. MOST OF HIS LEFT EAR IS GONE, long healed; the edge of the hood is pushed back off it on that side.",
  "the-weaver": "Narrow and upright. One long plain dress from the neck to the ankle and a short hooded cape of the same stuff, a very fine soft grey-green cloth that hangs in many small folds. Both hands stained dark green-brown to the wrist, the same in every cell. Bare forearms in the cutting frame.",
  "the-young-farmer": "Long, thin and young. A loose brown work-shirt with the sleeves rolled, a sleeveless hooded jerkin over it, patched breeches, boots. Several days of beard. BOTH HANDS AND WRISTS ARE BURN-SCARRED, long healed, smooth and shiny and paler than the rest, the same in every cell; no wound and no bandage.",
  "the-widow": "Small, elderly and upright. A black dress and a black hood, both gone greenish with age, the sleeves pinned back above the elbow. A HORN ON A CORD ROUND HER NECK and a BILLHOOK, a short broad hooked blade on a wooden handle, through her belt, both in every cell.",
  "the-smith": "Big, slow and VERY CLEAN. A plain grey shirt with the sleeves cut off at the shoulder, a clean leather apron, breeches and boots, a small shoulder hood with a round leather cap over it. Huge forearms with the hair burnt off in patches.",
  "the-baker": "Young, sturdy and round in the shoulder. A brown working dress with the sleeves pushed up, a long apron, everything down the front white with flour, a pale cloth tied over her hair under the hood. ONE THUMB, THE RIGHT, IS MUCH BROADER THAN THE OTHER, the same thumb in every cell.",
  "the-tanner": "Tall, lean and stooping, about forty. A sleeveless undyed working dress with the hem pinned up, a long, soft, dark leather apron, bare feet in wooden clogs, a small shoulder hood pushed back off cropped hair. HER ARMS ARE STAINED DARK BROWN FROM THE FINGERTIPS TO THE SHOULDER AND THE REST OF HER SKIN IS PALE, with a clean edge between the two, in every cell.",
  "the-carter": "Short, round and cheerful, about fifty, grey with road dust. A long loose carter's coat with LEATHER PATCHES ON THE ELBOWS, breeches with LEATHER KNEES, heavy boots, a shoulder hood and a flat wide hat over it. A COILED WHIP IS PUSHED THROUGH HIS BELT, never in his hand, in every cell.",
  "the-lamplighter": "Tall, thin, old and neat. A long narrow dark coat buttoned to the neck, its tears sewn up with pale thick lamp wick in tidy zigzags, narrow breeches, polished old shoes. OVER THE HOOD HE WEARS A TALL-CROWNED OLD HAT WITH A LONG WHITE TAPER STUCK THROUGH ITS BAND LIKE A FEATHER, unlit, in every cell. Dark oil in the creases of his hands.",
  "the-boat-keeper": "Tall, rawboned and weather-brown, about sixty, with big square shoulders and long arms from years of rowing. A LONG DARK OILSKIN COAT TO THE SHIN, cracked and stiff with old tar, belted tight at the waist with a wide leather belt so that her shape is clear, its own deep hood pulled up. ONE LONG GREY PLAIT, as thick as two fingers, comes out of the hood and hangs down the front of her over the same shoulder in every cell. Tall black sea boots. Black tar under every fingernail.",
  "the-islander": "Old, spare and careful. A very clean patched pale linen shirt buttoned at the neck, a sleeveless hooded jerkin, worn dark breeches, bare feet in wooden clogs. A white beard CUT STRAIGHT ACROSS at the bottom, a little crooked, showing under the hood.",
  "reiver": "Thin, hard and quick, all sinew. A dark quilted jack to the hip, dark hose, boots bound round and round with rags so that they make no sound. OVER THE HOOD, A PLAIN ROUND STEEL CAP WITH EAR-PIECES, blackened, with no shine on it anywhere. SIX FEET OF SOFT ROPE over one shoulder, a small loop ready in the end, always close to him and never leaving the cell. A short bent knife at his belt.",
  // Townspeople: better fed and better mended than the road's, in the same dry etched browns.
  "the-reeve": "Square-built and grey, sixty or so. A good heavy knee-length coat of brown wool with big plain patches at both elbows, the hood its own; a long dark skirt, sound boots. A ring of iron keys at her belt, dark ink on the side of one hand.",
  "the-skinner": "Long, thin and stooped. A leather apron from chest to shin gone black and stiff, over a sleeveless jerkin with a hood; arms bare to the shoulder, both hands stained dark brown to the wrist; rough breeches, boots.",
  "the-bonesetter": "Small, neat and very clean. A plain pale linen shirt with the sleeves rolled above the elbow, a buttoned dark waistcoat, a short hood on his shoulders pulled up; forearms thick as a smith's on a small man.",
  "the-alewife": "Broad, strong and quick. A brown working dress with the sleeves pushed up, a big stained apron, a long wooden spoon stuck through the apron string. Her hair is tied up in a pale cloth, and the edge of the cloth shows at the brow under the hood. An old scald mark on one forearm, the same arm in every cell.",
  "the-old-drover": "Very old, thin and bent. A long heavy coat to the ankles, grey-brown and shapeless from sixty years of rain. OVER THE HOOD HE WEARS A BROAD OLD DROVER'S HAT with a drooping brim, in every cell. A short white beard. A small square shape in his breast pocket.",
  "the-wright": "Lean and strong. A short canvas work jacket with a hood and a leather apron of loops and pockets, breeches, boots, pale sawdust all over the shoulders and the edge of the hood. The end of a flat carpenter's pencil sticks forward out of the hood beside each cheek. On one hand two fingers stop at the first joint, long healed, THE SAME HAND IN EVERY CELL.",
  "hookman": "Lean and long in the arm. A knee-length coat cut out of old sailcloth, pale grey-brown, patched, its seams stitched in tarred thread, belted with cord; wrapped shins, nailed boots.",
  "the-old-hookman": "Old, grey and bent, a short grey beard showing under the hood. The same sort of sailcloth coat as his fellows wear, older, gone nearly white and darned all over; wrapped shins, nailed boots. The hand he holds the pole by has only its thumb and two fingers, the last two fingers long gone and healed, THE SAME HAND IN EVERY CELL.",
  "the-bridge-holder": "A VERY BIG MAN, broad as a door and thick through the body, a big man and not a giant. Three heavy coats worn one over another, each a different brown, their three hems showing one below the next, THE LONGEST STOPPING AT THE KNEE, belted with rope; both legs in plain sight from the knee down in wrapped shins. A thick dark beard cut straight across at the bottom, SQUARE, showing under the hood. Very big boots.",
  "strand-thief": "A short ragged cape. A length of old fishing net slung over one shoulder and a bundle on his back; shells and beach-finds hung on the cords.",
  "cutthroat": "A strip of dark cloth wound over the mouth and nose under the hood. The rags bound in tight to a lean, narrow body, nothing loose to catch; a cord belt hung with small pouches and a knife sheath. A thin knife in one hand.",
  "road-carrier": "Tall and upright, straight-backed, a long steady stride. A long coat to the calf gone the dull grey-brown of road dust, worn but whole. A FLAT leather satchel worn crosswise on a strap from one shoulder to the opposite hip, buckled shut, its buckles bright and polished with use, the one well-kept thing on him. Both hands free.",
  // HIS DESCRIPTION DRESSES HIM BETTER than the strand provides (rome, 2026-10-20:
  // follow it), so he is the one living man NOT in the strand rags - the same
  // weathered finish, his own clothes, and nothing invented on top.
  "the-wrecker": "Heavier than the strand folk, and dressed in better clothes than theirs, taken off wrecks: good cloth gone worn and salt-stained.",
  "the-bellfounder": "A grey beard singed short at the front, showing under the hood. The rags scorched and burn-marked down the front, the wraps on his forearms thick and blackened. A long iron rake in both hands.",
  "the-herd": "The rags hanging long and heavy like a coat gone the colour of the ground. A long shepherd's stick held across him in both hands.",
  "the-one-who-stayed": "A long grey beard showing under the hood, the rags worn through at the elbows and knotted together again. A long stick held down along his leg.",
  "the-milker": "A long ragged skirt of strip-cloth hitched up and tucked in, the forearms bare and wrapped at the wrist. A wooden pail.",
  "the-butter-wife": "The strip-cloth hanging long to the ankle, a ragged shawl crossed over the chest and tied behind.",
};
// EVERY LIVING FACE IS IN A HOOD'S SHADOW (rome, 2026-10-20). The eyes on a
// living face never once came out right - shut, half-lidded, buried in ink -
// through every wording tried. The strand thief's hood, face set back in its
// shadow, is the one thing that worked, so every living person wears one,
// whatever else they wear.
const HOOD = "A deep hood pulled well forward, the face set back in its shadow with only the nose, the cheek and the jaw catching the light.";
const livingLook = () => {
  const she = WOMEN.has(id), her = she ? "her" : "him", they = she ? "she" : "he";
  if (!LIVING_LOOK[id]) throw new Error(id + " is a living person with no LIVING_LOOK - write one inside the theme, different from every other person's");
  return (she ? "SHE IS A LIVING WOMAN" : "HE IS A LIVING MAN") + ", hard-lived and weathered, drawn in heavy etched detail, all dry olive, bone and earth-brown. " + (OWN_CLOTHES.has(id) ? "" : (she ? "She" : "He") + " is dressed in layer on layer of torn olive-grey and bone-coloured rags hanging off " + her + " in long tattered strips, all of it wound round with cord, thongs and narrow leather straps hung with small found things; bare wiry forearms bound with cloth wraps at the wrist, bare sinewy shins bound with rag wrappings, worn sandals. ") + "Where the description above says what " + they + " wears or how " + they + " is built, draw that first. " + HOOD + " " + LIVING_LOOK[id] + (COMES_AT_YOU.has(id) ? " Carried low, the knees bent and the head pushed forward, ready to move." : "") + " Not a corpse, not a ghoul: a hard living " + (she ? "woman" : "man") + ".";
};
// AN ANIMAL HAS NO RECOVER FRAME (rome, 2026-10-17). The settle after a blow
// is a fighter's frame - the dead and the people with something in their hands.
// The pale crawler's sheet carried one anyway, out of its recorded order, and so
// did its redraw. For every new sheet from here: an animal never gets one. A
// LURKER spends that cell on what it does before it strikes - waiting unseen in
// the dark. Anything else has to be given a pose list without it. Sheets already
// drawn keep what they have.
// NO NEW SHEET GETS A RECOVER FRAME AT ALL (rome, 2026-10-17, restated: the
// settle after a blow is not drawn again, for anything - people and the dead
// included). A lurker spends that cell on its lurk; anything else is given a
// pose list without it.
if (poses.includes("recover")) {
  if (inSet("LURKERS") && !poses.includes("lurk")) {
    console.error(`  RULED OUT: no recover frame - ${id} is a lurker, so that cell is its lurk`);
    poses = poses.map((p) => (p === "recover" ? "lurk" : p));
  } else {
    console.error(`  RULED OUT: no recover frame on any new sheet - give ${id} a pose list without it`);
    process.exit(1);
  }
}

// A SITTER BRINGS HIS OWN SEAT (2026-12-24, tried on the reeve first, then everybody): a seat left out
// of the drawing hangs them in the air. Which cells it is in, and which one seat it is: a chair for
// whoever only sits indoors, a low stool for whoever also sits out of doors.
const CHAIR = "a plain low-backed wooden chair, dark old oak, four straight legs, a flat seat, no arms and no cushion";
const STOOL = "a plain low wooden stool, dark old oak, a thick round seat a little below knee height, three short straight legs, no back, no arms and no cushion";
const BENCH = "a plain short wooden bench, dark old oak, a flat seat just long enough for two people, four straight legs, no back and no arms";
const OWN_SEAT = {
  "the-reeve": [["chair", CHAIR, "write", "sit-with-a-mug"]],
  "the-skinner": [["chair", CHAIR, "sit-with-a-mug"]], "the-bonesetter": [["chair", CHAIR, "feel-a-wrist"]], "the-wright": [["chair", CHAIR, "draw-in-the-ale"]],
  "the-old-farmer": [["chair", CHAIR, "sit-at-the-table"]], "the-young-farmer": [["chair", CHAIR, "watch-the-window"]], "the-weaver": [["stool", STOOL, "work-the-loom"]],
  "the-old-drover": [["stool", STOOL, "sit-hat-down", "tell-him-wrong", "turn-the-harmonica", "play"]],
  "the-baker": [["stool", STOOL, "sit-shoes-off"]], "the-tanner": [["stool", STOOL, "scrape-her-arms", "sit-with-a-mug"]],
  "the-carter": [["stool", STOOL, "punch-the-strap", "lay-out-the-road"]], "the-boat-keeper": [["stool", STOOL, "splice-a-rope", "scrape-an-oar"]],
  "the-goat-wife": [["stool", STOOL, "milk"]], "the-goatherd": [["stool", STOOL, "work-the-loom"]], "the-ploughwoman": [["chair", CHAIR, "darn-the-strap"]],
  "the-islander": [["bench", BENCH, "sit-with-room"], ["chair", CHAIR, "sit-at-supper"]],
};
// A HAULER WITH NOTHING TO HAUL IS A MAN LEANING ON AIR (2026-12-24): his work is a block in his arms.
const OWN_BLOCK = new Set(["hauler", "head-hauler"]);
const withChair = (text) => {
  if (OWN_BLOCK.has(id)) return text.replace("NOTHING IS IN THE CELL BUT THE CREATURE.", `NOTHING IS IN THE CELL BUT THE CREATURE, AND IN CELL ${poses.indexOf("carry-the-block") + 1} THE ONE BLOCK OF STONE IN HIS ARMS. It is held clear of the ground, and it is in no other cell.`)
    .replace("no stone,", "no stone but that one block,").replace("Do NOT draw the thing it is working on", "Apart from that block, do NOT draw the thing it is working on");
  if (id === "the-waller") return text.replace("NOTHING IS IN THE CELL BUT THE CREATURE.", `NOTHING IS IN THE CELL BUT THE CREATURE, AND IN CELL ${poses.indexOf("weigh-a-stone") + 1} THE ONE STONE IN HIS HANDS. It is held clear of the ground, and it is in no other cell.`)
    .replace("no stone,", "no stone but that one,").replace("Do NOT draw the thing it is working on", "Apart from that stone, do NOT draw the thing it is working on");
  // HIS OWN POST (2026-12-26): arms out on nothing read as a man flying.
  if (id === "straw-man" || id === "thorn-man") return text.replace("NOTHING IS IN THE CELL BUT THE CREATURE.", `NOTHING IS IN THE CELL BUT THE CREATURE, AND IN CELL ${poses.indexOf("keep-the-post") + 1} THE POST IT HANGS ON. That is one plain weathered wooden post, as thick as its ankle, with one straight wooden crosspiece the length of its spread arms. The post stands upright behind its back, shows a little above the head and again below the feet, and ends in a plain cut foot at the ground level of the other cells. The crosspiece runs behind both sleeves at shoulder height and its two ends show past the bunches at the cuffs. On the post it is the same size of figure as in the standing cells. There is no post and no crosspiece in any other cell.`)
    .replace("no object resting on the ground", "no object resting on the ground but that one post").replace("Do NOT draw the thing it is working on", "Apart from that post, do NOT draw the thing it is working on");
  const own = OWN_SEAT[id];
  if (!own) return text;
  const woman = ["the-ploughwoman", "the-goat-wife", "the-reeve", "the-wright", "the-weaver", "the-baker", "the-tanner", "the-boat-keeper"].includes(id);
  const [she, her, one] = woman ? ["she", "her", "woman"] : ["he", "his", "man"], list = (a) => (a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
  const said = own.map(([seat, what, ...at]) => {
    const n = at.map((p) => poses.indexOf(p) + 1), legs = seat === "stool" ? "three" : "four";
    return `IN CELL${n.length > 1 ? "S" : ""} ${list(n)} THE ${seat.toUpperCase()} ${she.toUpperCase()} SITS ON. That is ${what}. It is drawn complete, all ${legs} legs down to the ground level with ${her} ${["the-baker", "the-tanner", "the-islander"].includes(id) ? "feet" : "boots"}, ${she} sits ${seat === "bench" ? "at one end of it" : "squarely on it"} with ${her} weight on the seat${n.length > 1 ? `, and it is the SAME ${seat}, the same size and seen from the same side, in ${n.length === 2 ? "both" : "all " + n.length} cells` : ""}.`;
  });
  return text.replace("NOTHING IS IN THE CELL BUT THE CREATURE.", `NOTHING IS IN THE CELL BUT THE CREATURE, AND ${said.join(" AND ")} Sitting, ${she} is the same size of ${one} as in the standing cells, only lower. There is no ${own.map((o) => o[0]).join(" and no ")} in any other cell.`)
    .replace("no furniture,", `no furniture but ${own.map((o) => "that one " + o[0]).join(" and ")}, no table,`)
    .replace("Do NOT draw the thing it is working on", `Apart from ${own.map((o) => "that " + o[0]).join(" and ")}, do NOT draw the thing it is working on`);
};
const ALONE_WORKED = `
NOTHING IS IN THE CELL BUT THE CREATURE. Draw ONLY the body, what it is wearing, and what it is holding in its hands or carrying on its person. Do NOT draw the thing it is working on, standing on, leaning against, hanging from, reaching into or looking at. Specifically: no ground, no floor, no wall, no stone, no stonework, no water, no waterline, no surface, no boat, no scaffold, no flue, no pan, no fire, no fuel, no firewood, no reed bed, no bank, no furniture, no object resting on the ground, and no rope, chain or line crossing the frame.

Every pose is the BODY making the shape of the work, alone in empty magenta, with the work itself implied by the posture. Where a pose reads as reaching toward, leaning over, bracing against or working at something, THAT SOMETHING IS NOT DRAWN - only the reach, the lean, the brace, and the hands.
`;
const ALONE_ANIMAL = `
NOTHING IS IN THE CELL BUT THE ANIMAL. Draw ONLY the animal itself, and anything it has in its mouth or under a foot. Do NOT draw the ground it stands on, the thing it eats, the thing it hunts, the thing it climbs or the thing it looks at - no ground, no floor, no rock, no water, no waterline, no surface, no vegetation, no nest, no carcass, no prey, and no object resting on the ground.

Every pose is the BODY making the shape of what it is doing, alone in empty magenta, with the rest implied by the posture. Where a pose reads as reaching down to the ground, standing over a kill or pulling at something, THAT SOMETHING IS NOT DRAWN - only the reach, the crouch, the braced shoulder and the turn of the head.
`;


// A two-legged walk: the contact frame has the legs apart, and
// the passing frame has them together. The old "opposite leg phase" line came
// back as two near-identical spread strides.
const TWO_LEGS = worked() || ["cutthroat", "cutpurse", "footpad", "wayman", "road-carrier", "the-keeper-of-the-holding", "the-drowned", "drowned-hulk", "long-hare", "the-chalk-man", "the-stander"].includes(id);
// EVERY ANIMAL WALKS ON THE TWO SHORT LINES (rome, 2026-11-26), the bear, the
// sloth and the hedgehog included: hand-written leg wording came out worse every
// time it was tried (mob-sprites.md, "Walking frames").
// what each pose is, said the way the sheet needs it said
const SAY = {
  idle: "Natural resting alert stance",
  "move-a": TWO_LEGS ? WALK_A : "Locomotion contact pose A, natural species-specific gait",
  "move-b": TWO_LEGS ? WALK_B : "Locomotion passing pose B, opposite leg phase, same direction and body size",
  attack: "Natural physical attack for the species, full body in frame",
  // AN ARMED THING ATTACKS WITH WHAT IT IS HOLDING. The line above is written
  // for an animal, and for a soldier it says nothing at all - so the sheets came
  // back with a spearman throwing a punch, his spear still vertical at his
  // shoulder because the carry note had frozen it there. The weapon is named in
  // the blow itself now, for every creature that has one.
  rest: "Sleeping or lying up, low on the ground, eyes closed",
  death: "Dead, lying limp on its side, no gore and no effects",
  feed: "Feeding from a carcass on the ground, head down at the body",
  graze: "Head down cropping the ground, feeding",
  drink: "Head lowered to water, drinking",
  call: "Head up and mouth open, calling to the others at a distance",
  flee: "Running flat out directly away, full extension",
  up: "Wings at the top of the beat, in flight",
  down: "Wings at the bottom of the beat, in flight",
  glide: "Wings held straight and level, gliding",
  landing: "Landing, wings up and braking, feet reaching forward",
  takeoff: "Leaving the ground, crouched and shoving off, wings not yet biting air",
  alert: "Has seen you and decided about it - the species' own threat or fixing posture, body committed",
  watch: "Stopped and looking, head up, weight settled, not yet moving",
  recover: "Pulling back after a blow, body returning to its guard",
  lurk: "Hidden and waiting before it strikes: pressed flat and motionless into the dark, the body drawn in low and tight, head down along the ground, utterly still - something you would walk past",
  bask: "Settled still and flat in a warm spot, not asleep but not going anywhere",
  hit: "Struck and rocked by it, body recoiling away from the blow, no wound drawn",
  bite: "A closing bite with the jaws, head and neck committed",
  sweep: "A wide swinging blow across the body, full reach",
  "hold-ground": "Refusing to give the ground - square on, braced, not retreating",
  "snatch-escape": "Going away fast with something taken, clutched to the body",
  // The two throwaway cells. See SLEEP_TOPUP above for why they exist.
  _anchor: "The creature's ordinary standing alert stance, matching the attached strip as closely as possible. THIS CELL IS A SCALE AND STYLE CONTROL and will be discarded",
  _spare: "The same pose as the previous cell, seen from a slightly different angle. THIS CELL IS A SECOND ATTEMPT at that pose and one of the two will be discarded",
};

// A CLEAR BACKGROUND, NOT MAGENTA (rome, 2026-10-27), for the sheets named
// here. Magenta was tested and kept for every other sheet; these three redos
// are drawn on real transparency instead. The cutter needs no change: it counts
// any pixel with alpha as ink and keeps the alpha it finds, and the magenta key
// simply finds nothing to take. The swap runs on the finished text, so every
// magenta line in the prompt goes, wherever a template put it.
const CLEAR_BG = new Set(["the-letter-cutter", "digger", "the-lamp-man", "twice-dead", "the-cook", "marrow-cantor", "the-drowned", "drowned-hulk", "the-reed-walker", "the-refuge-man", "the-sapper", "skeleton", "thrice-dead", "the-woodward", "road-carrier", "the-scaffold-hand", "the-long-warden", "the-miller", "the-keeper-of-the-holding", "fever-rat", "capercaillie", "straw-man", "thorn-man"]);
// ...and every dead man's sheet is drawn clear, by rule (rome, 2026-12-24): anything
// HOLLOW, old or new, never on magenta or green.
const clearBg = (s) => !(CLEAR_BG.has(id) || inSet("HOLLOW")) ? s : s
  .replace(/Pure solid #FF00FF MAGENTA everywhere outside the creature\./g,
    "A fully TRANSPARENT background everywhere outside the creature: real alpha, empty pixels. No checkerboard pattern drawn in, no white, no grey, no colour, no magenta.")
  .replace(/CLEAR EMPTY MAGENTA/g, "CLEAR EMPTY TRANSPARENT SPACE")
  .replace(/empty magenta/g, "empty transparent space")
  .replace(/exactly the way the magenta background is/g, "the same way the background is keyed")
  .replace(/#FF00FF|(?<!no )magenta/gi, "transparent");

// A SOLID GREEN BACKGROUND (2026-11-25), for a creature with pink or red-violet in
// it: the magenta key is a hue test and takes the pink with the ground (the pale
// salamander's gills). Not transparent, which was tried and looked wrong. The
// cutter sees a green sheet by its border and keys green instead of magenta.
const GREEN_BG = new Set(["pale-salamander", "farm-pig", "white-doe", "slough", "candle-eater", "tallow-back", "bell-slough"]); // the slough's tongue, the candle-eater's mouth and the pig are pink, and so are the rims of the white doe's ears
const greenBg = (s) => !GREEN_BG.has(id) ? s : s
  .replace(/Pure solid #FF00FF MAGENTA everywhere outside the creature\./g, "Pure solid #00FF00 GREEN everywhere outside the creature.")
  .replace(/CLEAR EMPTY MAGENTA/g, "CLEAR EMPTY GREEN")
  .replace(/empty magenta/g, "empty green")
  .replace(/exactly the way the magenta background is/g, "exactly the way the green background is")
  .replace(/#FF00FF/g, "#00FF00").replace(/(?<!no )MAGENTA/g, "GREEN").replace(/(?<!no )magenta/g, "green");

const THROWAWAY = poses.filter((p) => p[0] === "_");
// THE WORD "OPAQUE" IS OUT OF THE MAGENTA LINE (rome, 2026-09-21: it kept
// fouling the sheets). "Pure opaque solid magenta" reads to a generator as an
// instruction about ALPHA, and what came back was the creature part-dissolved
// into its own ground, or a wash laid over the whole cell. The key never needed
// the word: the cutter drops alpha wherever min(r-g, b-g) > 30, which is a hue
// test and has never once asked whether a pixel was declared opaque. "Pure
// solid #FF00FF MAGENTA" says everything the pipeline reads.
//
// NOTE ALSO WHERE THIS COMMENT SITS. It was first written one line lower, which
// put it INSIDE the template literal below - so the note about removing a word
// from the prompt was itself printed into all 22 prompts. Everything from here
// to the end of that literal is prompt text, not source.
console.log(greenBg(clearBg(`# ${id} — ${poses.length} poses, ${COLS}x${ROWS} sheet at ${W}x${H}
# after generating:
#   node scripts/cut-mob-sheet.mjs <sheet.png> ${id} ${poses.join(" ")}${THROWAWAY.length ? `
#   rm ${THROWAWAY.map((p) => `output/*/${id}/${p}.png`).join(" ")}   # BEFORE building — the builder packs every png it finds` : ""}
#   node scripts/build-mob-strips.mjs ${id} --patch && node scripts/audit-mob-strips.mjs
${"-".repeat(72)}
Use case: stylized-concept. Asset: NOMAD ${region === "goodleave" ? "godleave" : region || "world"} mob animation sprite sheet.

Style: handmade dark ink contours, etched crosshatching, dry muted mineral browns/greys, bone highlights, subdued colour, old dungeon-crawler bestiary remastered as crisp illustrated cutout art. Not photographic, not smooth painted/3D, not cartoon, not voxel. ${LIVING_MEN.has(id) ? "Human anatomy must remain authentic: this is a living " + (WOMEN.has(id) ? "woman." : "man.") : id === "the-letter-cutter" ? "Human anatomy must remain authentic: this is an old woman." : LAND_DEAD[id] ? "Human anatomy must remain authentic: this is a dead man." : "Species anatomy must remain authentic."}

Subject: ${name}. Exact game description: ${desc || "[PASTE THE IN-GAME DESCRIPTION HERE]"}

ONE ${MANSHAPED[id] || LIVING_MEN.has(id) || LAND_DEAD[id] ? "FIGURE" : "ANIMAL"} PER CELL, AND THE SAME ONE IN EVERY CELL. The description above is the creature's entry in the game, not a brief for the picture: it may say how the thing is met, how it behaves, or how many of them there usually are. None of that is an instruction to draw more than one. Draw a SINGLE individual, alone, in every cell - never a pair, never a group, never a second one behind or beside it, however the description phrases it.
${MAN || (LIVING_MEN.has(id) ? "\n" + livingLook() + "\n" : "")}
${CONSTANT[id] || ""}
${WHAT_IT_IS}${worked() ? withChair(ALONE_WORKED) : ALONE_ANIMAL}Create ${poses.length} full-body poses of this SAME individual in a strict ${COLS} COLUMNS by ${ROWS} ROWS sheet, ${COLS === ROWS ? "square" : "landscape"} ${W}x${H}. Each equal cell 512x512. Pure solid #FF00FF MAGENTA everywhere outside the creature. ${LIVING_MEN.has(id) || LAND_DEAD[id] || id === "the-letter-cutter" ? CONTAIN.replace(/the animal/g, "the figure").replace(/THE ANIMAL/g, "THE FIGURE").replace(/the whole animal/g, "the whole figure").replace(/Not a claw, not a flipper, not a wingtip, not a tail, not a bill, not a foot,/, "Not a hand, not a foot, not a blade,").replace(/, a wing fully open/, "") : CONTAIN} ${CONSTANT[id] ? "Use the camera named above for this animal, the same in every cell." : "Consistent eye-level three-quarter camera, facing slightly toward the viewer's right."} Consistent physical body scale across poses; size ALL poses to fit ${flyer ? "the widest wingspan" : "the widest pose on the sheet"}.${flyer ? WINGSPAN : ""} Stable body proportions and markings. Feet aligned near the lower edge in ground poses${flyer ? "; body centred in the flight poses" : ""}.

Reading order left to right, top row then bottom row:
${poses.map((p, i) => `${i + 1}. ${WORDING[p] || (LINES[id] && LINES[id][p]) || SAY[p] || p.replace(/-/g, " ")}`).join("\n")}

No invented magic, no armour on animals, no fire, smoke, dust, trails, glows, scenery, cast shadows, text, grid lines, labels, borders, humans except when the specified subject is human.${MANSHAPED[id] || LIVING_MEN.has(id) || LAND_DEAD[id] ? "" : " Do not make the animal a dragon hybrid."}`)));
