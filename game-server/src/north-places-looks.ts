// THE CLOSE LOOKS OF THE SIX PLACES (2026-12-22): one to a room, as everywhere, and the
// same law as north-looks.ts: only what is already true, nothing to take, no way out
// named, and the first word of every key is one the room's own words put there.
import { FAR_COMMON } from "./far-words";
import { FAR_LOOKS } from "./far-looks";
import { FARM_FIELD_LOOKS } from "./farm-looks";
export const PLACES_LOOKS: Record<string, Record<string, string>> = {
  ...FAR_LOOKS, // the lands round the north (far-looks.ts)
  ...FARM_FIELD_LOOKS, // the farms' far fields (farm-looks.ts)
  "the-stub-oak": {
    "bark|arms|cut":
      "It is not only smooth, it is dished, at the height of a hip, where horses were brought round close. A little higher is a second worn place, for the riders' hands. The cut the arms grow from was made with one saw and a great deal of patience.",
  },
  "the-grown-over-ride": {
    "ride|trees|birch|lines":
      "Every tenth tree in the two lines is a beech, and the rest are oak. Somebody planted them to be counted at a gallop. The birches in the middle are all of one age, as thick as a leg, and give a fair notion of when the riders stopped coming.",
  },
  "the-wicket": {
    "latch":
      "Goose fat, put on with a finger, and the finger wiped on the post after. There is a row of such wipes, one above another. The hinges have had the same. It opens without a sound, and swings to behind, and finds the latch by itself.",
  },
  "the-broken-paling": {
    "pales":
      "The broken ones have all gone outward, at the height of a cart's bed. There is coarse red hair in the splits. On the pale beside the gap someone has notched the day it was found, and then, lower, another day, and has not come back a third time.",
  },
  "the-bramble-edge": {
    "doors|door":
      "They are arched at the top and flat at the bottom, and the thorns round the edges have been rubbed off to the wood. Tufts hang in them: white-and-black, red, and brown. It seems the same door does for whoever is hungry and whoever they are hungry for.",
  },
  "the-road-beeches": {
    "letters":
      "With a hand laid flat you can follow one. It starts well, with a tall stroke, and turns into something like a river on a map. There were two sets of letters and a line round both. Whoever they were, they have been growing apart ever since.",
  },
  "the-leaning-hornbeam": {
    "hollow|trunk":
      "It has a back to it, and two places for the heels. The root on the left has been worn flat for an elbow, or a cup. From down here the lean of the trunk shuts out the path entirely, though you can hear the whole length of it.",
  },
  "the-two-beeches": {
    "knee|mast":
      "Where they join, the bark has folded in like a pair of lips, and there is a farthing in the fold, edge on, most of it swallowed. The husks of the mast are split four ways and quite empty. Something has gone through them more than once, to be sure.",
  },
  "the-squirrel-oak": {
    "scoops|shells|stump":
      "Some have been opened again and some have not. The unopened ones can be told by the leaf on top, which is always laid stalk downward. On the stump the shells are in two heaps, the good on one side and on the other all the ones with a worm-hole.",
  },
  "the-root-step": {
    "root|steps|step":
      "Hobnails have left a pattern in it, rows of small bright pits, and under those an older pattern from another kind of boot. The second step is on the left. Whoever cut the path must have led off with that foot, and everybody has had to since.",
  },
  "the-ivy-gate": {
    "ivy|trees":
      "The stems at the bottom are as thick as an arm and have been cut through, years ago, by someone who meant to clear it. The cut ends hang there. Up above it never noticed. It is rooted in the dead trees now and gets whatever it wants from them.",
  },
  "the-kerb-oaks": {
    "kerbstones":
      "Eight of them make a ring and the ninth stands outside it, a little higher, facing the rest. There is a black place in the middle with some old bones trodden into it. The one outside has a groove in the edge from a knife being wiped.",
  },
  "the-dark-hollies": {
    "cuts|path|leaves":
      "One stroke each, slanting, at the height of the shoulder. He was right-handed on the way in. The branches have been carried off and not thrown down, and there is not a leaf of them lying in the path, where it might be heard.",
  },
  "the-crossed-boughs": {
    "boughs|saddle|bough":
      "The two saddles are as smooth as the inside of a bowl, and the dust that comes out of them lies in a line on the ground beneath, fine and yellow. Each has eaten more than half of the way through the other. Neither shows any sign of leaving off.",
  },
  "the-long-ride": {
    "screens|slot|ride":
      "Behind each screen the ground is bare and there are two dents, for knees. The slot is bound round with rag so that nothing should catch in it. They look across the ride at one another, a little staggered, so that nobody should be in anybody's way.",
  },
  "the-horn-post": {
    "horn":
      "It has a crack in it that has been filled with wax. There are toothmarks at the narrow end, a man's, deep on one side. Below the peg are three rows of small notches, short and long, and it takes a moment to see that they are a tune.",
  },
  "the-harts-water": {
    "slots":
      "The large one is as long as a hand and very wide in the heel. He came down by himself. He stood a good while with his forefeet in the water and shifted twice. The small ones are all over the edges of his, but they are older, and none has been made since.",
  },
  "the-bracken-floor": {
    "lanes|ring":
      "The stems on both sides of a lane are bent and not broken, and the lane is just the width of a pair of shoulders held low. Where two of them cross there is a small bald place. In the flattened ring the fronds all lie round one way, as in a nest.",
  },
  "the-wind-thrown-oak": {
    "roots|hole":
      "There is a horseshoe in among them, gripped, a yard over your head, and under it a stretch of flat paving with the joints still tight. The tree must have been an acorn in somebody's yard. The ferns in the hole have come up along the lines of a wall.",
  },
  "the-mossed-trunk": {
    "moss|pines":
      "There is a place in the middle where it has been sat on so often that the moss has changed its kind. The little pines have their roots down either side of the log, like riders. When it has rotted away they will be left standing with their legs apart.",
  },
  "the-dyke-wood": {
    "bank":
      "The dark ones are old turf and the pale is what was dug out and thrown on top. There are three of each. So it was made, and grassed over, and somebody was frightened again; and that happened twice. In the lowest dark line there is a row of small burnt stones.",
  },
  "the-fallen-ivy": {
    "ivy":
      "It has kept the boughs as well, laid out to each side with not one missing. There is nothing much inside. A stick goes in and meets something like snuff. Here and there a shoot has gone straight up, a foot or so, felt about, and come down again.",
  },
  "the-thick-holly": {
    "wax|nail":
      "There are several colours of it, run together, tallow at the bottom and something better on top. The nail has a bright line worn on it from a ring or a loop. On the trunk beside it, very small, someone has scratched a ladder, or else a count of nights.",
  },
  "the-badger-bank": {
    "bracken|earth":
      "It has all been brought backward, hugged under the chin, and you can see where each bundle was set down for a rest. The earth in the aprons is in bands. The newest is damp at the edge. There are five broad toes in it, all in a row, and the claws a long way ahead.",
  },
  "the-night-path": {
    "hairs|log":
      "They are coarse, and if one is rolled between finger and thumb it goes over in corners, because it is not quite round. The log has been polished underneath by backs. There is no dropping, or scrap, or feather anywhere along it. Whoever uses this is particular.",
  },
  "the-worn-threshold": {
    "hollow":
      "There is a second hollow on the underside of the edge, so it has been turned over once and begun again. A drip line runs along the front, where a roof ended. But it was another roof, somewhere else. Nothing was ever built here, and they brought the step.",
  },
  "the-crossing-stones": {
    "line|middle|stones|lines":
      "Each line has a letter by it, and the letters are different. The middle stone rocks to the left and only the left. Beneath it there is a flat pebble that somebody has put in to stop it, and next to that, in the mud, three or four more that did not.",
  },
  "the-dug-roots": {
    "scores|bedding":
      "They go up in fives as high as your thigh, and the sap has run down and dried in them like varnish. The bedding is bluebell leaves, bracken and a strip of blue cloth. It has been spread out quite flat, with nothing left in a lump, as one shakes out a sheet.",
  },
  "the-bank-oaks": {
    "gap|roots":
      "The roots on each side have been worn to handrails. A flat stone lies at the wood's edge of it where people have put down whatever they were carrying to look at the sky. There are a great many scratches on it, and a button.",
  },
  "the-rooted-stair": {
    "wedge|steps":
      "It has been shaped to the hole on all four sides, and there is a mason's mark on the end of it, very neat, where nobody would look. The other ten steps have been left as the tree made them. He only wanted it to have been done properly.",
  },
  "the-black-leaves": {
    "leaves":
      "They come away in sheets. The top ones are oak, then beech, and a hand's depth down there is a layer of something with a long narrow leaf that does not grow in this wood. Between two of them is the print of a whole small bird, wings open, like a thing pressed in a Bible.",
  },
  "the-sett": {
    "holes|earth":
      "Each is wider than it is high. A little way in, the floor has been worn into a gutter, and the roof is roots. Something has come and stood at the mouth of the nearest one lately and turned its feet in the earth, and then thought about it, and backed down.",
  },
  "the-beaters-line": {
    "staves|pegs|rail|stave":
      "Each has a name burned in it near the grip, and all but one has been burned out again and another put. Six are here. There are pegs for eleven. The bare ground before the rail is worn just as deep in front of the empty ones.",
  },
  "the-knocked-trees": {
    "dents|trunk":
      "They come in threes, two light and one hard, on every trunk, always from the same side. The hard ones have bruised the wood black. Some sap has started in the last of them and has caught a midge, and the midge is still moving its legs.",
  },
  "the-cold-dip": {
    "ledge|basin|stream":
      "There is long red-brown hair caught along the back wall of it, at the height of a belt, and a rubbed place where a neck goes. The stream brings down twigs and turns them round once in the basin. They always leave by the same side.",
  },
  "the-deer-slots": {
    "set|prints":
      "The dew claws have gone in, behind, two round holes to each print. That is weight. The stride is longer than you can make without jumping. It does not swerve for the wet place or for the thorn, and the edges of it have started to crumble only on the one side.",
  },
  "the-fraying-stock": {
    "velvet|ribbons":
      "It has dried like bits of old glove. The highest rubbing is an arm's length over your head and goes all the way round the stem, with a groove at each side where a fork passed. Two of the ribbons have been chewed. Some doe has been at them for the salt.",
  },
  "the-doe-lawn": {
    "places|grass":
      "There are eleven, and they lie in a rough ring with their backs together. In one the grass has not risen yet. A hair or two has been left in each, pale fawn, and white, and in the smallest there is one that is almost gold.",
  },
  "the-long-shadows": {
    "stripe|moss|trunk":
      "It is the same moss on the bark and on the grass and there is no join. Where it leaves the foot of the tree it is as wide as the trunk, and it narrows as it goes. One of them bends a little, halfway, round a stone that is no longer there.",
  },
  "the-damp-hollow": {
    "boot|moss|stones":
      "It is a left boot, sound, and still laced. The moss has gone up it as evenly as on the stones and has closed over the top. There is no telling whether it was lost here or put. It is standing upright, with the toe toward you.",
  },
  "the-knotted-thorns": {
    "gap":
      "The points on either side have been nipped off to the width of one person going sideways. After the first turn there is no seeing back, and after the second no seeing on. In the middle is just enough room to stand still in, and the ground there has been stood on.",
  },
  "the-drive-head": {
    "brushwood":
      "It is oak and hazel tops, laid butt inward, with the leaf still on some of it. A good deal of care has gone into the ends. There is not one bare stick to frighten anything, all along, until you are too far in for it to matter.",
  },
  "the-beaten-path": {
    "undergrowth":
      "There are bits of it left on the ground, thrashed to string. The line has been held to the width of eleven men at arm's length, and where a tree stood in the way it has a dint on each side, so that somebody went left of it and somebody right.",
  },
  "the-sunk-stream": {
    "lip":
      "It has been polished from beneath. Somebody has set two iron bars across the hole to keep out branches, and the lowest has a red rag tied on it, with one end gone down inside. It pulls gently. It has been pulling so long that it has worn a notch in the bar.",
  },
  "the-young-ashes": {
    "cut":
      "One slanting stroke each, low, and from the uphill side, with the stump left so that the wet will run off it. He knew that they would come again. The peelings lie in a heap with a stone on top. The knife has been tried on the stone, both sides.",
  },
  "the-hazel-stools": {
    "rods":
      "In the hollow heart of each there is a cup of black water or a toadstool or a nest. Some of the rods have twisted round one another going up. You could still get a hurdle out of the outside ones. It would be a very old-fashioned hurdle.",
  },
  "the-nutting-ground": {
    "crook|shells|boughs":
      "It is a plain ash hook, with a thong at the bottom to put a foot in. The bough has grown round it now. Of the shells, the lowest are cut clean across by teeth, and the next cracked with a stone, and the newest have a small round hole in them, very tidy.",
  },
  "the-drive": {
    "clods":
      "Turn one up and it still has the shape of a hoof on its underside. They have been thrown a long way. Near the narrowest place there is a stretch where there are none at all, and on the far side of that they begin again, twice as deep.",
  },
  "the-stop-stand": {
    "groove|seat":
      "It is as deep as a thumb and burnt brown at the bottom. A pair of leather mitts has been hung on a peg below the edge, with the palms gone. The seat has a back to it, cut to a very broad man, and he has sat with his weight all on the one side.",
  },
  "the-funnel": {
    "hair|lashing":
      "There is boar bristle in it, and roe, and something soft and grey from the belly of a hound. It has gone in layers, like the leaves of a book, with the lashings drawn tight over each. Low down in one of them is a scrap of knitted wool with a button on it.",
  },
  "the-netted-gap": {
    "net|pegs|posts":
      "It is made to fall from the top and draw in from the bottom, all in one. The pegs have been waxed. A row of lead weights runs along the hem, each cast in a thimble. Around the foot of the posts the earth has been raked, and raked again, until it is like flour.",
  },
  "the-stinging-oak": {
    "slot":
      "It is laid on in scallops, grey and buff and grey, each no bigger than a fingernail. Put your ear near and there is a sort of ticking, inside the hum. A few of them are standing at the edge of the slot with their faces outward. They have seen you.",
  },
  "the-hidden-lawn": {
    "edge|prints":
      "It has been bitten off as level as a shelf, all round, a hand higher than anything else in the wood is bitten. The prints go in along the middle and do not hurry. He walked to the exact centre and stood there. Then he went out over the top of the thorns.",
  },
  "the-warm-bed": {
    "fronds":
      "At one end they are pressed quite flat, and at the other there are only two deep dents, a yard apart, that went into the earth. That will be where he rests the points. The hairs in it are as long as a finger. Some of the bent fronds are lifting, one by one.",
  },
  "the-stripped-logs": {
    "cups|logs":
      "They are bright orange inside, and hairy at the rim like an eyelid. The logs have been marked for a cart, all of them, with the same red stroke, and beside that a number in chalk for the price. It is a fair price. It has been knocked down twice.",
  },
  "the-mouldered-rack": {
    "ground|slats|end":
      "It has been hollowed by feet standing in a row, and there are nine places, large ones at the ends and small in the middle. The big slats were pegged and not nailed, for fear of a horn catching. Someone thought a good deal of them, all winter, for one reason or another.",
  },
  "the-hurdle-line": {
    "hurdles":
      "Each is tied to the next with a twist of willow, and the twists are all on one side. That might settle it, but halfway along they change over. There is a hoof mark at the bottom of the change, and a patch of the ground beaten hard, as if by several people jumping.",
  },
  "the-hanging-nets": {
    "needle|stool":
      "It has been cut from a deer's shin, or a thing of much that size, and worn thin with use. The knot it has stopped at is half drawn. The stool is still set square to the work. If anybody has got up from it they did not go far.",
  },
  "the-alder-pool": {
    "leaves|roots|leaf":
      "It goes round once, not fast, with its stalk sticking up, and stops. The one next to it has not stirred. Down at the side where the roots hang you can see in for about a foot, to where they are covered in fine grey silt. On one there is no silt.",
  },
  "the-deers-drink": {
    "dents":
      "They are knees. Whole families have knelt here side by side with their chins in the pool. The older dents have filled and dried, and the shapes of them have been knelt in again since. At one end there is a much longer pair, by themselves, and nobody else's near.",
  },
  "the-trodden-mud": {
    "print":
      "Take one as it comes: a roe, going down. On that a fox's pad, going down also, straight in line, and one toe over the edge. Then a boar's, across both. Then a bare foot, a man's, wide, with the big toe standing off, and he was walking backwards.",
  },
  "the-thorn-screen": {
    "thorns|blackthorn":
      "They have been broken off all along at the same place, about as high as the chin of a man sitting. The bits have been laid in a row on a stone. He got as far as making a small fence of them, with a gap at each end, and then something came.",
  },
  "the-winter-hay": {
    "knife|handle":
      "The handle has been bound with cord by somebody with a cold hand. It will not come out. The hay has gripped it like a jaw. On the staddle stones are tooth marks, all round, as high as a rat can reach, and they never did get past the overhang.",
  },
  "the-kennel-yard": {
    "rings|drain|ring":
      "Each has a number, and there is a brass tag wired on beside it with a name, worn nearly flat. In front of the last ring the cobbles are clean. The drain has been swept, too. It runs away to a stone with holes in it, and a few white hairs have caught there.",
  },
  "the-hounds-beds": {
    "names|straw|boards":
      "They went Bellman, Truelove, Ringwood, Drab, and on down the side, two to a board. All have a line ruled through except the last pair. Beneath those the bench is polished at the edge, and dipped. The straw there is flat like the rest, but it is not so dusty.",
  },
  "the-hunting-lodge": {
    "boots|antlers|mud":
      "There are seven pairs and none of them matches another for size. The mud on the last is grey, with a leaf in it, and it has not dried yet all the way through. The highest antlers go up into the dark of the roof. There is one empty shield, larger than any, low down by the door.",
  },
  "the-cut-bough": {
    "tar":
      "There are two thumbs in it, a large and a small, side by side, pressed there on purpose. The tar was put on with a brush, and with a second coat round the edge where it matters. It was an odd thing to be so careful about, a tree one had just taken an arm off.",
  },
  "the-wet-alders": {
    "trunks":
      "They have been handled till they are like the newel of a stair. By the look of the marks most people grab with the right, and swing. On one of the trunks there is a cross cut at the height of the eyes, and past that tree there are no more polished places.",
  },
  "the-cast-antler": {
    "antler|stone":
      "The end where it left his head is as rough as a crust, with a ring of little pearls. It has been here through a good many leaf-falls, for there is a clean shape beneath it on the stone. There is a second shape as well, turned a little, and a third.",
  },
  "the-twisted-oak": {
    "scar":
      "It is a hand wide and has healed at the lips like a mouth held shut. If you follow it up you have to walk round the tree, and it is higher than you thought when you come back to where you were. Bits of melted sand, like brown glass, lie at the bottom.",
  },
  "the-deer-leap": {
    "scores|face":
      "They are short, on the wrong face, and close together, and do not get far. There are perhaps five sets. But a yard to the right there is one single pair, very deep, right at the bottom, and after them nothing on the slope at all, and then the top edge broken.",
  },
  "the-hounds-graves": {
    "word|slate|stones|stone|graves|grave|names|name":
      "He could cut a good letter, whoever did the first ones. They get plainer as they go along. The piece of slate at the very end has been smoothed ready, and has two fine lines ruled across it to keep the word straight. The earth in front of it has not sunk at all.",
  },
  "the-green-ride": {
    "swathes|rows":
      "There is a small untouched ring in one of them, with a partridge's nest in it, empty. He went round. The swathes are laid all to the left. At the end of every row there is a wisp of grass twisted up, where he stopped each time and wiped the blade.",
  },
  "the-leaf-bank": {
    "path|bend|leaves":
      "The scoop has been cut with a wooden shovel, and the edge patted. At the bend the shovel stands in the bank. The leaves have come down on that side since and are up to the grip. On this side they have all been kept off, right to the last foot of it.",
  },
  "the-high-seat": {
    "cushion|ladder|boards|rail":
      "It is as green as when it was cut and has not begun to curl. The rungs of the ladder have been wrapped in sacking, so as to be climbed without a noise. The rail goes round three sides. The fourth looks along the ride, and has two notches in the board's edge, about a bow's width.",
  },
  "the-fungus-log": {
    "brackets|rings|log":
      "Underneath they are white, and take a scratch, and somebody has drawn a very small deer. They grow a ring a year. The one that has been sawn had thirty or so, and there is a scorched place on the log beside it. It makes good tinder. It smoulders for days.",
  },
  "the-far-sett": {
    "slab|spoon|hole":
      "It has a line of cut leaves along the edge of it, very worn, and a hole for a pin. It was somebody's lintel before it was his. The bowl of the spoon has been licked, or something has, till it is as thin as a petal. There is a smell of old dog, and onions.",
  },
  "the-soft-leaves": {
    "furrows|leaves":
      "They are the width of a hand and go zigzag, and every so often there is a small deep hole at the turn, just where a beetle was. The leaves are still falling back into the last one. It stops in the middle of nowhere, with a neat round mark where something sat.",
  },
  "the-humming-beech": {
    "bones|split|paper":
      "They are a jay, and a mouse, and half of a squirrel. There are no marks of teeth on them. They have been cleaned very thoroughly by something that had a great many mouths, all small. The paper round the split has been mended with some of the squirrel's fur.",
  },
  "the-last-beeches": {
    "mark|roots":
      "It has been cut so many times on the one spot that it is as deep as a cup. The bar goes across it like a gate. There is one on the outermost tree, one on the inner side of the next, and none beyond them. A few drops of tallow have gone hard on the root.",
  },
  "the-hills-skirt": {
    "dishes|shells":
      "It is blue and white and there are forty different plates, and hardly one that is chipped. They were whole when they went over. One can find the same lady on a bridge again and again. Mixed in with the shells is a layer that is nothing but candlesticks.",
  },
  "the-chalk-scar": {
    "edges|turf":
      "The turf hangs over them like the end of a rug, with its roots showing. Below, in the white, there are rows of dark flints at even spaces, as if they had been sown. A line of small hoofs goes right across. They have all kept their feet but one.",
  },
  "the-wind-bent-thorn": {
    "trunk":
      "It is shiny along the top and black with grease beneath. There is hair in every crack: cream, brown, tawny, and something like wire. A penknife has been at it as well. Someone has carved a saddle, and stirrups, and has had the good sense to stop there.",
  },
  "the-worn-turf": {
    "ground":
      "There is a small bump exactly in the centre with a hole in it that might have held a post. The outside is harder than the middle. Down on one knee you can make out the prints, one in another, and they are of all sorts, and they are all going the one way.",
  },
  "the-lark-ground": {
    "cups":
      "They are lined with finer stuff than they are made of, down and horsehair, and each fits a palm. In one is a blown speckled shell. In another somebody has put three beads of about the right size and colour, and it is not possible to say what the lark thought.",
  },
  "the-cropped-bowl": {
    "pellets|side|bowl":
      "They are quite dry and smell of hay. The sides of the bowl are marked with small flat places where somebody sits and watches while the rest eat, and there is always one of these within sight of the next. A whisper goes round it like a marble.",
  },
  "the-grass-terraces": {
    "steps":
      "They are a plough's length wide, or some are, and others only a spade's. At the ends the soil has been built up with stones that had to be carried. A furrow is still to be felt under the turf if you slide your foot. It was very hard work for beans.",
  },
  "the-pale-ridge": {
    "grass":
      "It is as fine as hair and comes up root and all if you lean on it. There are three fingers of earth under it and then the hill. Where an animal has kicked through, the white has been scratched at by a good many others since, to get the salt.",
  },
  "the-butterfly-bank": {
    "cushions|ants|thyme|cushion":
      "Every one is an ant-hill with a lawn on it, and the flat place on the top is trodden by birds. The thyme keeps to the south side. If a palm is held over it a smell comes up like a kitchen on a good day. Something blue shuts on a stalk and is only a leaf.",
  },
  "the-broken-chalk": {
    "lumps|line":
      "They have been dressed a little on the upper side with some sort of an adze. There is a peg at the end of the line and a peg a good way on, where the next bit of it would have come, and from the two of them it looks to have been the start of a horse, or of a word.",
  },
  "the-lone-mound": {
    "sill|stones":
      "The wear begins well inside and runs out over the edge, and there is nearly none on the approach. The left-hand stone has been handled at one height, over and over, till it is dark. It is the height that a hand would take hold at, coming up from lying down.",
  },
  "the-mound-side": {
    "strip":
      "There is a furrow just at the edge of it, very old, that comes straight on and then swings out as if something had taken it by the shoulder. Within the strip the turf is a finger deeper. Nobody has let so much as a pipe drop there, or, if they did, went back.",
  },
  "the-hare-forms": {
    "hollows|hollow|grass":
      "They are deep behind and shallow before, so that the hare lies with its back full in the slope and its feet ready. The one with the grass still rising is warm. There are eight or nine, and from any one of them you could see whoever came up to all the others.",
  },
  "the-open-down": {
    "grass":
      "Taken a square foot at a time there is a great deal in it. There is a moss like stars, a snail no larger than a lentil, a vetch with one flower. Then the eye gets up again and there is no more anywhere than there was before. Somebody has dropped a glove, a long time since.",
  },
  "the-long-view": {
    "game":
      "It is nine men's morris, cut with a nail, three squares one inside another. The pieces are here in a crack, white chalk and black flint, all but one flint, and a snail shell has been doing instead. White is a move from winning. It has probably been so for years.",
  },
  "the-white-path": {
    "chalk|feet":
      "It has been trodden to a polish, and squeaks. The edge is scalloped, where feet have gone out to pass one another or to walk two together. In one place it goes round nothing, in a careful half circle, and there is not a mark in the grass to say what was there.",
  },
  "the-cowslip-slope": {
    "leaves":
      "They are wrinkled like a washed hand. The cut ones have been taken just above the root, on a slant, and earth pressed back on each with a thumb. She was working uphill, from left to right. You could mark out the size of the basket by where she set it down.",
  },
  "the-crossing-paths": {
    "cairn|hinge":
      "It is a horse's, a back one, worn to a slope. The hinge is off a cupboard. There are also half of a tile and a pebble from the beach. None of them is a thing one would have been sorry to lose, and all of them had been in somebody's pocket.",
  },
  "the-blind-combe": {
    "bones|wall|turf":
      "It stood with its head to the wall. The hoofs have made four round holes, deep ones, and the turf before it has been pawed away to the chalk as high as the knees. It would only have had to turn round. There is a scrap of rag caught on the point of the hip.",
  },
  "the-barrow-path": {
    "stones|side":
      "They have been shaped to a sort of a shoulder, and stood no higher than a child. Each has pulled up a flap of turf in falling, on the outer side. They went over all together, and toward the middle. It is odd what wind can do, if it was wind.",
  },
  "the-long-mound": {
    "slabs|side":
      "There are rings pecked in the left one, a dozen or more, one round another, and the right one is bare. The top slab is dry underneath. A cobweb goes across the opening from side to side, quite whole, with dust on it, and somewhere behind it a pebble rolls and stops.",
  },
  "the-rutted-edge": {
    "linchpin|ruts":
      "It has sheared. You can see the bright place in the middle still, a spot no larger than a lentil. A few yards on, the rut on that side becomes a wide smear, and there are a lot of deep heel marks, and somebody has thrown a wheel wedge a very great distance.",
  },
  "the-stance-bank": {
    "pipes":
      "There are thirty-one, and each has been broken short at the bite. Most of them have a plain bowl. One is a man's face with a beard, and he has been set at the end of the row looking along it. There is a bit of ash in him, and a very small spider.",
  },
  "the-short-cut": {
    "gully|way":
      "It has cut down through turf, and brown earth, and the chalk, and is into the flints. There is a stick pushed in at the bend for old people to take hold of. The way round it is becoming a gully also. A very faint line in the grass shows where the third will go.",
  },
  "the-ring-ditch": {
    "gap|ditch":
      "It has been kept open by feet, for the ditch on either side of it has silted quite level. There is a flat stone sunk in the middle of it. If you stand on that you are looking straight along at the doorway in the lone mound, and it is looking straight along at you.",
  },
  "the-sunning-stones": {
    "skins|cracks":
      "They have come off all in one piece, turned inside out like a stocking, with even the scale that covers the eye. The long one has a dark zigzag down it that shows if you hold it up. They lie with their heads all toward the same crack. It is a wide one.",
  },
  "the-grass-sea": {
    "parting":
      "It is about as wide as a dog. The stalks along it are bent toward you at the bottom and away at the top, and are getting up one after another in order. It has gone in a long curve, always at the same distance off, and the end of it is nearly round to where it began.",
  },
  "the-lower-slope": {
    "molehills|clay":
      "The clay has the marks of twigs in it. That was a wall, daubed on wattle, and it was burnt hard when the house was. The mole has also brought up a bone needle and half of a loom weight. He has laid them out on the top, with no idea that they are anything.",
  },
  "the-combe-floor": {
    "flints|grass|size":
      "They are as big as heads at the upper end and as big as peas at the lower, and between there is every size in order. There are grains of a red stone in with them that does not come from any hill in sight. The grass is combed downstream, too, if there were a stream.",
  },
  "the-combe-mouth": {
    "post|gap|gate":
      "It has been chewed to the shape of an apple core. The iron pin for the gate is still in it, and has a bit of plaited hair knotted round, brown and cream together. The ground in the gap is as hard as a floor and marked all over with small rings, like a tray of coins.",
  },
  "the-mound-foot": {
    "scraps|fires|stones":
      "They have been laid in pairs, side by side, with the big end toward the mound. Pig, mostly. There is a cup-shaped hollow in one of the burnt stones with a greasy edge. Whoever ate here left the better half on the far side of the fire, and nobody has picked it over.",
  },
  "the-yellow-turf": {
    "corners|patch":
      "They are too good to be anything else. There are nine or ten patches, close, and at the end of the line one that is shorter than the rest. No stone has been put to them. But the turf was cut in squares, and carried off, and laid again with the joins still showing.",
  },
  "the-quaking-grass": {
    "heads|ditch":
      "Each hangs on a thread too fine to see, so they seem to be held up by nothing and shaking at the thought of it. Along the edge of the ditch they have all been trodden, once, in a line, and it was by people walking with something heavy between each pair.",
  },
  "the-rabbit-banks": {
    "holes|thistle":
      "There are eighty or so in sight, and a few that are only pretending, a foot deep, for getting out of the way in a hurry. The thistle has been left because it hurts. It has been tried. There is a small half-circle out of one leaf, quite low.",
  },
  "the-warren": {
    "chalk|holes|ground":
      "It is thrown out in a fan, and the newest has a damp grey skin on it. Between the holes run paths, each just one foot wide. Lie down and put an ear to the ground and there is a scuffling, and something being dragged, and all at once there is only you.",
  },
  "the-nibbled-green": {
    "runs|plants":
      "They go from hole to feeding ground by the shortest way and are worn in separate beats, a dent at every hop. All the plants have learned to grow sideways. There is a daisy with no stalk whatever. It has opened flat on the ground, like something that has been told not to get up.",
  },
  "the-ringed-mound": {
    "slab|doorway":
      "It has been walked across on two rollers, and the rollers are propped neatly beside it. There is a pad of folded sacking under the corner so as not to mark the turf. In the dust of the doorway there are knee prints going in. The ones coming out are toes only.",
  },
  "the-far-side": {
    "stake|rag":
      "There is a string of old holes behind it like the holes in a belt. The rag is part of a shirt with a good hem. Each time it was moved the earth was heeled in, and the last three holes are closer together than the first. He was getting tired, or else getting near.",
  },
  "the-pony-ground": {
    "hairs|dung":
      "They are coarse from a tail and soft from a flank. The dung is in tall separate heaps, and each heap belongs to somebody and has been added to by him alone. There is one patch where the grass is short and rolled and full of dust, with hair all round it like the floor of a barber's.",
  },
  "the-pony-path": {
    "path":
      "It is polished at the sides, where bellies have gone along it. In the bottom each foot has gone into the hole made by the one before, so there is a row of cups with a ridge between every two. In one of them, unbroken, is a lark's egg, that a whole herd must have stepped over.",
  },
  "the-chalk-pool": {
    "prints|edge":
      "They have set round the edge like plaster and one could cast a hoof in any of them. They were made one after another, along the bank, without any pushing. The biggest is nearest to the deep end and faces the other way. That one was not drinking.",
  },
  "the-trampled-edge": {
    "hump|peaks":
      "There are four worn dents on the top, two and two. Someone stands up here while the rest go down. You can see over the edge in all directions, and the peaks of mud lower down would break the leg of anything that came in a hurry. It has all been thought about.",
  },
  "the-burnet-slope": {
    "track|seed":
      "The wide one has been made by the ponies going down, and goes in and out as the ground does. The narrow one is straight. It is always a yard or two to the side, and stops where the ponies' stops. Burnet seed has been knocked down on it as well, but in the middle there is none.",
  },
  "the-graves-edge": {
    "rows|row|graves|grave|ground":
      "They are the length of a man and set close, and as straight as the rope could make them. The earth has gone down along the middle of each. There are no names. At the end of every row there is a peg, with a number cut in it.",
    "rope|daffodils":
      "There is a broad arrow stamped on the lead at the end of it. It has been knotted at even spaces, for measuring by. The daffodils were put in with a heel, a pair to each, along about four yards, and then two single ones, apart. A bit of a biscuit tin has a list on it that has run.",
  },
  "the-lower-warren": {
    "skulls|holes":
      "They have each the same small round hole behind the ear. They go in size from left to right. The smallest has not been cleaned yet. If you keep still there is a flat brown head, with a white bib to it, watching you out of the second hole along, and then out of the third.",
  },
  "the-loose-burrows": {
    "doorstop|chalk|passage":
      "It is a flint, as big as two loaves, and it has not rolled there. The scrapes behind it are inside. It fits very well. Someone stopped the hole from within, with the last thing that was big enough, and the chalk has come down behind and there is no more passage.",
  },
  "the-sand-scrape": {
    "marks|wall|shelves|sand":
      "There are eight of them, four and four. They start higher than you can reach. The little shelves are each worn in the middle, and the sand in front has been sifted fine by something that keeps coming back to it. There is one fingernail, a man's, set in the wall like a shell.",
  },
  "the-standing-flint": {
    "chips":
      "Each has left a scallop like the inside of an oyster, as black as a pond. They have not been struck off for tools, as the pieces are all lying here. Everyone has had one knock at it. The highest of them have gone dull and grown lichen. There was a bigger sort of person then.",
  },
  "the-middle-down": {
    "cross|flints":
      "One arm of it points to the bridge, or where the bridge was, and one at the hill, one at the sea, and the fourth at nothing whatever. The flints have been washed. A little trimmed ring has been kept round about it, by somebody with shears and a good deal of time.",
  },
  "the-dust-bath": {
    "print|man|feathers|hollows":
      "You can see the heels, and the back of the head, and one arm a good deal longer than the other. There is no crease in it anywhere from a coat or a belt. The dust in the print has been pressed as hard as a plate, and it is white, and the rest is only grey.",
  },
  "the-bare-prints": {
    "prints|footprints|chalk|grass":
      "They have five toes each and care has been taken over every one. The grass is not cut or trodden. It is gone, root and all, with a clean edge like a pastry cutter, and nothing has seeded there. They keep dead straight, and go through the one puddle rather than round it.",
  },
  "the-stubbed-thorns": {
    "beetles|thorns":
      "They have been put on through the same joint, each of them, and their legs are folded. Next to them are a bee and the back half of a lizard. All of it is within easy reach of one thorn that has been left clear, and that is whitened, where he sits to look it over.",
  },
  "the-buzzards-post": {
    "pellets|jaw|top":
      "They are fur outside and bones in. Pull one gently and it opens like a purse. There is a whole vole in this one, folded, with the skull in the middle as if it were asleep. The jaw is a rabbit's, a very young one. The gatepost has two grooves on its top edge.",
  },
  "the-dry-dip": {
    "plates":
      "They have curled at the edges like old shoes, and ring when they are trodden on. On the underside of one there is a row of tiny swimming marks. On top, crossing five or six plates, a heron went by. The cracks came afterwards, and his foot is in two halves.",
  },
  "the-west-slope": {
    "stones":
      "He had long legs, and led with the left. Each of the stones has been bedded in with small ones so that it should not tip. About halfway there is one to the side, a flat, broad one, not a step at all, and it has the marks of a basket on it, and of somebody's behind.",
  },
  "the-stone-litter": {
    "lichen|wall":
      "It has a coastline and bays, and the orange has gone round the black without ever touching it. It must grow by about a thumbnail in a lifetime. The undersides have been tooled for bedding, and there is a line of holes where a string was run, so the wall was at least begun.",
  },
  "the-narrow-shelf": {
    "bones":
      "They are leverets, chiefly, and a small neat foot, a fawn's. They have been carried here to be eaten, by something that likes to lie along the outer lip. The turf is rubbed off there in a long narrow shape. The grass has been bitten away in front of where the eyes would be.",
  },
  "the-sunk-mound": {
    "slabs|nettles|lintel":
      "They have been smoothed on the inner faces by shoulders. A draught comes up between them with no smell to it at all, not even earth. The nettles have been trodden outward. On the lintel, what little shows, there is a row of small cups, and in one of them a fresh green sprig.",
  },
  "the-harrow-marks": {
    "lines|mound":
      "They are a foot apart, and were made with thorn bushes and a stone on top. In two or three places a line wanders, and in the next the fault has been carefully gone round. At the bend by the mound they are cut deeper. Somebody bore down harder there.",
  },
  "the-old-field-lines": {
    "heap|plots|banks":
      "They are none of them bigger than an egg. They will have been picked out by children. Through the middle of each plot is one bank with a gap in it, just wide enough to talk across. There is a quern in the nearest heap, broken in two and put back together.",
  },
  "the-long-grass": {
    "crossings|tunnels":
      "Where two of the tunnels meet, the stems have been bitten off square, and the bits are laid to one side in a little stack. There are droppings in a tidy pile. A beetle comes along on the main road, and gets to the crossing, and waits, and is right to.",
  },
  "the-quiet-hollow": {
    "circle|grass":
      "It is about as wide as you are long. Everything is laid down one way, round and round, to the very middle, where there is a small tuft left up. There is no hair in it, or any mark on the slopes of how it was got into. The grass at the edge is just beginning to brown.",
  },
  "the-twice-dug-mound": {
    "glove|spade|heaps":
      "It has been taken off in a hurry, inside out, with the fingers still tucked up. The spade is a good one, and has a second handle put to it. The grassed heap has some bits of bone laid respectfully on a tile. There is nothing laid on the other heap.",
  },
  "the-last-thistles": {
    "hair":
      "It is short, and brindled at the ends. There is a great deal, all at one height. It has gone through here at a full run and never slackened, many times. A few of the heads have been cut off clean, by something swung from a saddle, and those have flowered lower down.",
  },
  "the-bone-litter": {
    "bones|deer|hare":
      "The hare's long shins are here and none of the backs. Somebody carries those off whole. Of the deer there is a jaw and one shoulder blade, with a neat pair of holes in it. The grass is growing up through all of them and is a good deal greener there.",
  },
  "the-flattened-grass": {
    "shapes":
      "They are thin, and end in a long groove, like a rope laid down, for the tail. In front of each are the two holes the elbows make. The larger is worn right through to the soil. She has her chin on her feet, by the marks, and the others all look where she does.",
  },
  "the-hound-paths": {
    "marks|paths":
      "They come in fours and then a gap of five yards, and then four. The dirt from them has gone right across to the other bank. One of the paths has a hare's track in it, under the hounds'. It keeps jinking to the left, and there are eleven jinks, and it is nearly at the thorns.",
  },
  "the-chewed-thorn": {
    "strap|boot":
      "It has a silver bar through it with leaves cut on it, bitten flat. It was a hound's collar once, and a good one. The heel of the boot has been carried about till it is quite round. Everything has been brought back to the same spot. They are only young.",
  },
  "the-scratched-bank": {
    "lines|bank":
      "There are four to a set, and she stands up on her hind legs to do it. The highest are above your head. Under the new white ones there are grey ones, and under the grey a sort of polish. It has been the same bank for a great many of them, and the same place on it.",
  },
  "the-marked-stone": {
    "side|stone":
      "The black goes up in splashes to three different heights. It has eaten into the stone like a sweet. A fox has been and left word, low down, on the side away from the slope, in a small and careful way. There is one mark over it already, and that is still wet.",
  },
  "the-slopes-end": {
    "turf":
      "At the last of it you can count the blades. There is a daisy, a bit of thyme, and something like a green hair. A yard further there is a boot nail and a piece of clay pipe. It is just that yard where the one lot of people stopped coming and the other lot stopped going.",
  },
  "the-bald-turf": {
    "feathers":
      "They are grey and white from a pigeon, and one is a long pale primary, very stiff. The pigeon was plucked on this spot. The big one was left by whoever did it. From up here you are to be seen from three valleys, and there is a dent, just at the top, of somebody not minding.",
  },
  "the-low-thorns": {
    "tufts":
      "Some of it has gone to a kind of felt, and a wren has lined a nest with it. Lying flat you can see in below the branches, where it is all open, like the space beneath a table. There are paths in there. There is also a slipper, gone green, with its toe turned in.",
  },
  "under-the-bank": {
    "dust|leg":
      "It has been lain in till it is as smooth as a bowl, with a rim. Short pale hairs are worked in all through it, and a few long grey ones. There are fleas, and they are interested. The stump of the deer's leg has been licked, and put down where a chin could rest on it.",
  },
  "the-clean-bones": {
    "path|bones":
      "It is the width of one body, and has a fine white grit on it, which is what bones come to. The great ones have been cracked at the same place on each, across the knuckle. A few bits of iron and a row of brass buttons lie among them, sorted out to one side as no good.",
  },
  "the-whelping-hole": {
    "bones|hair":
      "They have been pushed to the back by one litter after another. They are soft now and could be cut like cheese. A hollow has been worn in the side wall by a flank. In the lining, low, there are a great many short tawny hairs, fine as a baby's, and they have been licked into place.",
  },
  "the-dams-shelf": {
    "edge|slab|chin|ways":
      "It is as dark and shiny as a bannister, and dipped at one place. Put your own chin there and you see the three ways up, one after another, and no one of them has any cover on it for the last forty yards. The grass on the slab's far end is dead, from being lain on.",
  },
  "the-pups-ground": {
    "pail|holes":
      "It was new when they got it. The rope has been worried off, and one stave drawn out like a tooth and carried round the ground several times. The holes have a few things buried in them, a finger deep: a crust, a bit of harness, and one of their own milk teeth.",
  },
  "the-loose-chalk": {
    "rubble":
      "You have only to shift your weight, and a piece goes, and knocks on another. It has been sorted by all that rolling and the round ones lie at the foot in a drift. Halfway up on either side, just off it, the grass is worn in the shape of somebody lying listening.",
  },
  "the-raw-earth": {
    "marks":
      "They are fresh, with the brown still damp in them, and end as sharply as if they had come up to glass. Something runs to here and stands. It has done it so often that there are two hollows, side by side, for the forefeet. Below there is only grey dug ground, going away.",
  },
  "the-pig-run": {
    "rail":
      "There are five kinds of nail in it, and a horseshoe bent round for a strap. The gnawing is always at the one place, next to the post. A foot along, where nobody has thought of chewing, the wood is quite rotten and would go over at a push.",
  },
  "the-drying-racks": {
    "bundles|bundle|beans|bean|haulm|frames|frame|racks|rack":
      "The bundles are bean plants, pulled up whole with the pods left on, and hung heads down. There is a hand's width between each and the next, for the wind to go through. Whoever hung them has measured it, and with the same hand.",
    "twine|hay":
      "The short bits have been knotted together to make long ones, and the knots are the same knot throughout. Some of the hay has mint in it. A row of pegs along the foot of the frame has been whittled in the shapes of pigs, each with its tail in a curl.",
  },
  "the-churchyard-stile": {
    "stone|steps|step|gravestone|grave|letters|letter":
      "They come under the fingers backward. There is an A, and something that could be a B or an R, and the end of a date. The stone has been bedded in moss so as not to rock. On the churchyard side somebody has left a turnip, scrubbed, on the lowest step.",
  },
  "the-kitchen-rows": {
    "stick|rag|onions|rows":
      "There is a stick with nothing on it at the end of a row with nothing in it. Even so, it has been hoed. The blue rag has been knotted three times and there are three tidy green tufts in front of it. One of the onions wears a small paper hat, for the seed.",
  },
  "the-yard-lane": {
    "board|shoes":
      "It is the side of an old bed and has a carved rose at one end. Clean shoes have worn it down the middle. Two paces from the end there is a deep print in the mud, of one good shoe, and a hollow where a hand went in, and then a long smear.",
  },
  "the-north-sty": {
    "names|bottle|straw":
      "Behind the last two one can read the ghosts of some others: Duchess, Old Tom, Mustn't. The bottle has oil in it for ears. The straw has been shaken up lately, and banked at the back, and on the outer side the gate has a bolt at the bottom, where a snout could not come at it.",
  },
  "northfold-house": {
    "bars|chairs|table":
      "They are ash, as thick as an arm, and drop into iron. They have been put up so many times that the paint is gone in two stripes. On the table, by the biggest of the chairs, there is a row of pebbles, white for the nights when nobody came. There are two black ones.",
  },
  "northfold-barn": {
    "bell|string":
      "The string goes along the beam, through three staples, out at the owl hole and across to the house. It has been waxed, so as to run. By the pillow are a clog, a heel of cheese under a bowl, and a stick with nails in one end of it.",
  },
  "the-turnip-patch": {
    "turnips|snout":
      "Those that were put back have been put back with the leaves on, and the leaves are hanging. One is in upside down. The snout has gone along the row taking a bite out of each to see if they were all the same, and they were, and it has gone on to the end regardless.",
  },
  "nettle-house": {
    "loom":
      "There is a yard and a half of cloth on it, greenish grey and very close, with a stripe in the edge no wider than a straw. It is soft. It is a long way softer than wool has any right to be. The weaver's bench has been cut down, by a hand's width, and then again.",
  },
  "northfold-gate": {
    "jaws":
      "There are eleven, and they have been wired at the hinge so as to hang open. The oldest is brown and has moss on its teeth. The last has a bit of red left. They have been put on the outer side, along the top, as one might write up a price.",
  },
  "nettle-barn": {
    "plank":
      "It is elm, and was painted blue once, and has been nailed from the inside with the points left coming through. There is a rag of brown sleeve on one. Somebody has moved a harrow across behind it. On top of the harrow, for good measure, there is a jug on its edge.",
  },
  "nettle-sty": {
    "acorns|stone|mud":
      "They are all the right way up, with the cups off. The cups are in a separate pile. A pig cannot do that, and it does not look like a child's work either, being too even. In the mud beside the stone, very light, is a single long heel, and no toes.",
  },
  "nettle-yard": {
    "trough|lid":
      "Under the lid it is brown and slimy, and smells like a drain. That is as it ought to be. After ten days the skin comes away and it is what is underneath that is wanted. A pair of leather gloves goes up to the shoulder, and has patches on its patches.",
  },
  "the-track-gate": {
    "trunk":
      "It turns on an iron pin at the butt and is balanced with a sack of stones, so that a girl could lift it. There are four different axe cuts in it. They are all from the far side. A tin with pebbles is hung underneath where someone reaching for the pin would knock it.",
  },
  "the-stubble": {
    "ear":
      "It has been laid with the beard pointing at the farm. That is the one that is always left. A few grains have dropped, and a mouse has carried off the husks and has not touched those. The ends of the stubble are cut at a slant, and one row is a little higher, for a boy.",
  },
  "the-straw-mans-field": {
    "coat|sack|pole":
      "It is a good one, lined, with big black buttons to the neck, and all of them done up. The sack is muddy at the knees. The earth has been rolled right up to the pole, and there is not a mark on it. There is mud on the straw that he has for feet.",
  },
  "the-farms-cross": {
    "marks|jug|tallies":
      "There is a pig, a leaf, a sun and a line. The leaf has the tallies, and they are for eggs, owing. The milk in the jug has a skin on it. A piece of slate has been propped against the stump with something wiped out on it, and over the wiping a plain question mark.",
  },
  "the-middle-lane": {
    "hedge":
      "The stems have been cut nearly through and bent over, each on the last, and gone on growing along. The cuts are as clean as cheese. Some way in there is a wren's nest, and he has gone round it, and left a twig sticking out that is no use to anyone but the wren.",
  },
  "the-muddy-ford": {
    "ruts|brick":
      "Going in, there are two and a shallow line between them. Coming out, there are two, much deeper, and no line. Whatever it was had more on it when it left, and nobody was walking in front. The bricks have a dog's foot in one and a child's in another.",
  },
  "the-lane-turn": {
    "seat":
      "It is a plank on four stumps and goes three parts of the way round. Names have been cut in it by twos. There is a bottle hung in the branches with a last year's wasp in it. Nobody has cut so much as a twig for kindling, though there is a wood stack not far off that could use it.",
  },
  "the-south-lane": {
    "stone|stones|ruts|grass":
      "You can see the pale hole it used to sit in, with a worm in it. It has been put forward a yard, so as to show from the drove. The rest are all whitewashed on two sides, and this on three. The grass between the ruts is full of dropped oats, and has come up in oats.",
  },
  "the-farm-pond": {
    "bucket|plank":
      "It has a stone in it, to make it go down. The rope is new. The plank has been worn hollow by one pair of feet, going out, turning round and coming back. The trotter marks go down in fives and sixes and there is always one a good deal deeper, with a belly mark.",
  },
  "the-rick-yard": {
    "circle|buckets|wall":
      "It is bare in the middle with a rim of green round it. There are a few bits of burnt sack. A path goes from there to the line of buckets, as straight as a string, and it was all worn in one go. The twelfth bucket is by the wall, stove in. They have left it in its place.",
  },
  "the-threshing-floor": {
    "boards":
      "Under the boards there is a pit, and in the pit are three big jars with their mouths up. That is what gives it the voice. It can be made to go once for dinner, and twice for a stranger, and there is a third thing chalked on the post, with no word to it, only a flame.",
  },
  "southfold-gate": {
    "gaps|plough|stone":
      "The head of it has been set to the road, and roses have been trained on it. In the second gap they have the plough lying on its side, so that you would meet the share first, in the dark, at about the shin. The clean stones have been laid out in order, to see if they would do.",
  },
  "the-long-barn": {
    "nests":
      "There is a board under every one, put there to spare the corn. The big posts have the marks of the men who cut them, a fish, an arrow, a pair of spectacles. Along the east side is a measure in feet, painted, and the corn has stood up to nineteen. It is standing at seven.",
  },
  "the-barn-end": {
    "ladder|ring|wall":
      "It has twenty-two rungs, and the fourth has been replaced, and the fifth, by somebody in a temper. The lock is bigger than the ring. On the wall over it, just as high as one could get by standing on a friend, there is a set of ten small scrabbled lines.",
  },
  "the-oat-field": {
    "cores|oats":
      "They were eaten down to the pips and set in a row on a flat stone, and none of the farms has an apple as red as that. There are two dents, for elbows. The heads of the oats have been parted a little on the side toward the house, and tied so, with grass.",
  },
  "southfold-sty": {
    "flowers|wire":
      "They are marigolds, and there is water in with them. A bit of slate has been tied on the wire with a name on it, and a curl of tail drawn after the name. There is a dent all along the wall at the height of a shoulder, on that side only. On the other side there has been one started.",
  },
  "the-pear-trees": {
    "arms|pears":
      "The old strips of leather that held them up are still on them. The nails are in the leather, and hold nothing. They have kept perfectly flat. The pears are small and brown and as hard as knots. It is said, on a board, that they are not ready, in two different hands.",
  },
  "the-other-straw-man": {
    "face|sack|coat":
      "The mouth has been stitched on with black thread, very carefully, and it goes up a bit on the left. He was somebody in particular. The pole has been turned. He is meant to face the crows, and he is facing the kitchen window.",
  },
  "the-cabbage-rows": {
    "jar|lid|cabbages":
      "There are two or three hundred in it, green, and going over one another very slowly. The lid has holes. They are not killed, then. A line of them that has been let out on the last cabbage, a poor one, by itself, is doing very well there.",
  },
  "the-drove-stile": {
    "slate|hairs|wall":
      "It has been scraped at for so long that there are four grooves in the edge. The hairs are fine, and lie all one way. There is a dish on this side, against the wall, with nothing in it, and it has been licked. It has got something written on it, half worn away, beginning with a T.",
  },
  "the-slop-trough": {
    "trough":
      "It is as smooth as a basin, all but one corner, where there is a stone they cannot get their noses behind. That corner has a little garden in it: a bean, two oats and a plum. The dents along the front are for chins, and there are more of them than there are pigs.",
  },
  "southfold-house": {
    "hook|crib|muslin|window":
      "It has been polished up with a cloth, and has a loop of black thread put on it. The muslin is there, too, folded, on the shelf. In the crib with the kindling there is a rag horse, with its feet sticking out of the sticks. The larger window has a chair at it and a rug on the chair.",
  },
  "the-wood-stack": {
    "ends|way":
      "They are red to the left of the way and white to the right. The logs in the bend have been set sticking out a bit, to make somebody turn sideways. There is one loose, at the height of a hand. Behind it is a space as big as a loaf, and in that is a second key.",
  },
  "the-whetstone": {
    "groove|frame":
      "It will be for something about as long as an arm, and straight. There is a bright paste in it still. The tin that drips on the wheel has a hole made with a thorn. All four of the farm marks are on the frame, and over them someone has scratched, small, the word TURNS.",
  },
  "endacre-house": {
    "list|pans":
      "It has eleven on it. The first is the farm's own, then the oldest boy at Southfold; and at the bottom, in pencil, there is Mother, tell her last. The pans of water have been filled right up to the brim. There is a skin of dust on them, and in one of them there is a spider, floating.",
  },
  "endacre-sty": {
    "door|courses":
      "The scratches on the outside of the door are about the lock. On the inside they are lower down, and are only somebody leaning, after supper, on the only thing in the world she cares to lean on. The new courses have broken glass bedded along the top. It is green, and has been washed.",
  },
  "the-lake-path": {
    "birches":
      "It was brought from somewhere, for it is pink, and there is none like it here. In among it are a hairpin and the wheel of a very small carriage. The birches have been planted in pairs. In one place there is a gap between them and an iron bench, facing the water, folded up in brambles.",
  },
  "the-reeded-bay": {
    "channel|reeds|coots":
      "It has been cut with a long blade from a boat, under the water, and the stubs are all of a length. A strip of reed at the end has been left standing as a door. The coots have used what they could get. There is a spoon in one, and some knitting.",
  },
  "the-stony-point": {
    "cone":
      "Some of them have had letters put on with a nail. A good few have the same two. There is a flat one, near the top, that says SORRY, and on the next one down, in another hand, it says SO YOU SHOULD BE. The little one on the very peak has been licked by something and is clean.",
  },
  "the-north-landing": {
    "bell|rings":
      "There are four knots in it, and the last is as big as a fist. Inside, someone has chalked the number of rings: one for the boat, two for the boat now. The one shiny ring has a groove cut through the oak on either side of it. A pipe has been knocked out on it a great many times.",
  },
  "the-boat-hard": {
    "keels|keel|seats|winch":
      "Each has a name burnt into it, and after the name one word: ICE, ROT, ROCKS, ROT. The last of them has a name and no word. It is the best of the seats, and the grass in front of it has not been worn at all.",
  },
  "the-boat-keepers-house": {
    "bench|elbow|oars":
      "There are two elbows, when it is looked at with the light across it: one deep, and one a little to the left that is shallower and has been let alone. The oars have been cut down from longer ones. On the sill is a spyglass with no glass in it, and that has been polished as well.",
  },
  "the-willow-point": {
    "spiral|rope|ferns":
      "It goes round seven times and is a hand deep at the bottom. The rope was always put on by the same person. The fern on top of that tree has a duck's nest in it. A bundle of rods has been left soaking at the edge, tied, with a stone on it, and it has rooted.",
  },
  "the-sunk-posts": {
    "mortise|shore":
      "It is lined with moss, and at the back there is an iron pin through it. There is a number cut above, a four. They run downhill, away from the shore, and get older. The nearest was cut with a saw. The last but one, with its top just out, has been trimmed with something that was not metal.",
  },
  "the-heron-shallows": {
    "footprint|fish|sand":
      "Three toes before and one behind, each as long as your finger, and as thin as a pen stroke. She has not so much as turned a grain over. The little fish are all lying with their heads one way. There is a shadow of a post on the sand, and they will not cross it, and there is no post.",
  },
  "the-north-water": {
    "steps|oars":
      "You can see where each of them has its edge, a line of pale stones, too even to be a bank. On the middle step is a kettle. The drips from the oar go down through the green, very bright, and through the brown, and then they are not anywhere.",
  },
  "the-rotten-punt": {
    "boats|thwart":
      "There are seven, and they get better as they go along. The first is hardly more than a bowl. By the fifth there are oars in it, and the seventh has a person in the stern with a very big hat. He was called to his dinner, then, or grew up. There is a newt under the thwart.",
  },
  "the-kingfisher-bank": {
    "holes|roots":
      "Each goes in an arm's length, a little uphill, to be dry. The mouths have two grooves along the bottom from the feet. In front of the third hole there is a mat of tiny silver bones, dropped, and trodden. One of the ash roots has a white patch on it, just over the deep place.",
  },
  "the-rushes-end": {
    "rake|lines|birds":
      "It has a tooth missing, and in the lines there is a fine ridge at every eighth. So it is one rake, and one person. They have been done from the turf, reaching out, and gone over from the end backward. The birds have run about on it since. There is nothing else for it to show.",
  },
  "the-weed-beds": {
    "weed|stems|gaps":
      "It comes up cold, and squeaks, and has small snails on it like beads. There is something hung on the stems, lower down, all along the edge of a gap. They are little clear bags of eggs, tied on with thread. In the brown beneath a long shape goes from left to right and does not come out.",
  },
  "the-boats-way": {
    "swirl":
      "There is a flat round patch the size of a table, and round the rim of it bits of straw are travelling, in no haste. It keeps up with the boat for a little. Then it stops, and slides off to one side, exactly as a dog does when you come to the end of its lane.",
  },
  "the-cold-water": {
    "spring|cold":
      "Down at the bottom you can see it, a place where the sand dances, no bigger than a plate. It is so far down that it makes no noise at all. A white cup lies near it on its side. The cold comes up along the arm that is put in, and stays there after it is taken out.",
  },
  "the-east-shore": {
    "heap|bank":
      "There is a mark scratched on the biggest, with a count of skips, and the top one is fourteen. That was with a slate. Beside the heap the bank has a hollow for a back, and for a second back, against it, a smaller. An apple tree has come up between, where somebody threw a core.",
  },
  "the-moss-shore": {
    "planks|moss":
      "They have been dug down to once, to see. There were eleven, one on top of another, and under those were split logs, and under the logs were bundles of hazel, tied, with the knots still good. The moss has got up over the ends already. The top one has a row of studs in it, to grip.",
  },
  "the-soft-flats": {
    "hump|mud|birds|weed":
      "You would take it for a sandbank. The weed on it is all combed one way. While you are looking the whole of it goes up by about an inch, stops there for as long as you could hold your breath, and goes down again. Every bird along the edge has turned to face it.",
  },
  "the-lily-water": {
    "lane|pads|stems":
      "The stems have been walked down, not cut, and all of them bent the same way. It goes for a hundred yards with never a turn in it. Where the water is clear enough you can see that the bottom is bare all along it, and worn a little hollow, like the way to a well.",
  },
  "the-island-landing": {
    "steps|string|gate":
      "You can count nineteen before the green takes them, and that is a good many for a small island and a quiet lake. The string goes in through the gate to a bell, a cow's, with a sock pulled over the clapper. The lake side of the gate has been painted. It says NO on it, politely.",
  },
  "the-lee-water": {
    "surface":
      "Every leaf is there, and the underneath of each, that you do not see from the bank. There is also a figure at the edge, among the trunks, upside down, with a hand up over the eyes. When you look at the bank instead there is only a stump there, and it has no arms.",
  },
  "the-stony-shore": {
    "clapper|crack|bells":
      "It is off a bell for one of the leaders and it is as heavy as a plum. They have wound it in blanket and tied it with a bootlace. Whoever put it in the crack put it a long way in, and then a pebble after it. He would have had to answer for it, at the next halt, if it had rung.",
  },
  "the-beckmouth": {
    "gravel|bank|trout":
      "There is a line of black sand along each of the old banks, one behind another, like the edges of a pack of cards. The trout are holding without seeming to move. Every now and again one tips up, and takes something, and slides back to its exact place, and the one behind moves up regardless.",
  },
  "the-lake-stile": {
    "rod|plank":
      "There is still a yard of line on it, with a hook, and the hook is stuck in the cork of the handle, as it ought to be. That end has gone in the ground. The plank has been scraped by a good many boots. The heel of the hand has worn a place in the varnish, at the top.",
  },
  "the-dark-water": {
    "blade":
      "It comes up with a fringe on it of brown slime and little sticks. If it is held quite still you can see, a long way in, a sort of tree. It is lying on its side. It was drowned with its leaves on, and it has them yet, all of them, a whole crown, as brown as gloves.",
  },
  "the-drop-off": {
    "chain":
      "Each has been hammered shut by hand. It comes up out of the silt on the shallow side, from a stone with a hole in it as big as a cartwheel. It has weed on it for the first few yards. Beyond, where it goes over, there is none, and the iron there is bright with rubbing.",
  },
  "the-island-garden": {
    "pair|twos|leeks":
      "There are two rows of leeks with a string down the middle, and on the far side of that they are flowering. A trowel is sticking up on this side. On the other a trowel has been laid down flat. Neither has been allowed to rust. A hat on a stick, over there, keeps off the birds from nothing.",
  },
  "the-still-water": {
    "boat|island":
      "It goes by a finger's width at a time, and there is not a ripple to say what is doing it. Weed can be seen on the bottom, a long way below. That does not lean either way. A feather has come down on the water. It has begun to turn round to the island, too.",
  },
  "the-far-water": {
    "shapes":
      "There are thirty, and then a wider space, and then they go on. In the space two of them are taller, and each has a round top. That was a gateway. A lane goes up to it, paler than the rest, and something flat is lying out across that with its fins just moving.",
  },
  "the-ponies-drinking-place": {
    "prints|herd":
      "They are as neat as if they were cut with a pastry tin. In each is a little water, right to the edge, where all the others round about have drained. The herd has walked wide of them. You can follow them out for three yards under the lake, going down, and they are the same length of stride.",
  },
  "the-flat-shore": {
    "gate|gateposts|tops":
      "It is a five-barred one, and shut. There is a small loop of rope over the post to keep it so. On the top bar, clear of the lake by a couple of inches, a wagtail has been sitting. It has all happened slowly, then. Somebody came back and shut the gate behind them first.",
  },
  "the-drowned-timber": {
    "way|logs|fish|weed":
      "The weed on either side has been rubbed off to the bark, at the height of a hip and again at the height of a shoulder. A log that lay across it has been lifted and put to one side. The little fish keep out of there, and the space goes up with them to the top.",
  },
  "the-west-rocks": {
    "corks|hats|lines|rock":
      "There is a bishop, and a soldier, and one with a straw hat, and one with a bonnet and an expression. They have all got the same nose. The lines are wound on sticks when they are in, and the sticks are numbered. The place where the carver sits has a second place by it. The rock there is lichened.",
  },
  "the-island-house": {
    "cup|cups|chair":
      "The clean one has been washed again lately, for there is a drip still at the foot of it. It hangs on its own hook. The other chair has a shawl over the back, and a darn has been begun in the shawl and is being kept up with. A second bowl has been put upside down, to be ready.",
  },
  "the-east-point": {
    "initials":
      "There is a line cut round the pair of them, and it does not quite meet. The knife slipped. Beneath are thirty-one short strokes in a row, one for each year, by the look, all done the same day of it. Then come nine more, thinner. They were cut by the other hand.",
  },
  "the-windy-water": {
    "oar|waves":
      "It is painted, red on the blade, with a number five. It goes round by the left. It must have been at it for years, for the end is worn round like a spoon, and a mussel has settled where the grip is. Nudge it off and it goes a little way, and thinks, and is back.",
  },
  "the-wet-hoofprints": {
    "hairs|prints|water":
      "They are long, and grey-green, and wet through. A drop gathers at the end of one and does not fall. The water in the prints is the lake's: there is a tiny shrimp in it, rowing about. They come from nowhere much, and stop beside a stone at a very convenient height for getting up from.",
  },
  "the-low-shore": {
    "hole|holes|birches":
      "The hole is a yard deep, and as round as if a bung had come out of it. There are finger marks down the inside, four and a thumb, all of them wider than your hand. The next birch has been taken hold of and then left. It is a bit crooked, and may have been put back.",
  },
  "the-wrenched-stumps": {
    "stumps|roots|slides|break":
      "There is no mark of a tool on any of them. On the one nearest the lake there are four dents, as broad as a spade, going round one way, and a fifth coming to meet them. It has been turned, like the lid of a jar. The slides are full of twigs, and one very large print of a knuckle.",
  },
  "the-rocking-water": {
    "pail|shoe|spoon":
      "It has no bottom to it, but it swims upright. The shoe is a left, and it goes round just behind, with the spoon after. They seem always to go in that order. If you lift one out and put it in again somewhere else, there is a bit of bobbing about, and then it is as it was.",
  },
  "the-islands-shadow": {
    "steps|rock":
      "They are wider than those at the front, and have been carved along the edge with a pattern of waves, or eyes. There is a rail. It is on the inner side, against the rock, as if the drop were nothing to worry about. At the seventh step down is a niche with a lamp in it.",
  },
  "the-bright-water": {
    "shape|sand|boat":
      "It is a boat's length behind when you look, and has the oars up while yours are down. That is the angle of it, no doubt. The ribs in the sand run crossways, and there is a line drawn through them, very long and light, as if someone had walked here trailing a stick.",
  },
  "the-washed-stones": {
    "plate|bits":
      "Three of the bits go together. There is the bridge, whole, and a small man on it with a pole on his shoulder; and something hanging on the pole. The rest of him will be somewhere. Another piece has the lake, only a few lines, and a boat, and nobody at all in the boat.",
  },
  "the-white-shingle": {
    "pebbles|green|bank":
      "They are all of a size, as if there had been a ring to put them through. The bank has been raked up on its landward side and there is a wooden rule stuck in it. The green ones can be seen quite plainly lying on the bottom, a yard out. A few have come in again already.",
  },
  "the-heaped-dam": {
    "dam|timbers|timber|sticks|mud":
      "There is a hand's breadth of it that is still wet. The mud has been slapped on with something as broad as a spade, that had four fingers. Among the timbers are a chair leg, a good half of a ladder, and a sign to say that fishing is not allowed. It is all leaning a very little into the lake.",
  },
  "the-deep-hole": {
    "knots|line|lead":
      "Every tenth has a scrap of leather in it, and the last a scrap of red cloth. From there on is a yard of line that is newer, spliced, with nothing marked. That has been wet as well. When the lead comes up there is grey clay in the hollow of it, and one very small white shell.",
  },
  "the-bare-rock": {
    "cup|rock":
      "It is pewter, and somebody has engraved on it, with a pin, WAIT HERE. Beneath that is another line, in larger letters, I AM. The rock has a dip in the top that is worn as if by sitting. A cormorant has been using it since. He has not needed the cup.",
  },
  "the-duck-bay": {
    "blind|slot":
      "Someone has cut notches by it in tens, and they stop in the middle of a ten. The slot is lined with felt. There is a little clay duck on a string, with its paint nearly gone, lying on the moss with its beak in the air. A real one has laid next to it.",
  },
  "below-the-dam": {
    "sticks":
      "Water is coming out between them in beads, and each of them runs down to the next one and joins it. At the bottom it is a trickle as thick as a thumb. A stick has been put in there, and taken out, a few times. Whoever it was had the sense to put it in again.",
  },
  "the-sunken-path": {
    "milestone|snail":
      "It says GODLEAVE on this side, with a hand pointing. The other face is all silt. If you put a thumb to it you come to a letter, and it is not one that begins any place on this shore. The snail is a water snail. He has shut his door and is holding on.",
  },
  "the-south-water": {
    "tracks|road":
      "There is a pair, a good hand deep, and a line of small round hollows running between, where the horse went. A second pair cross them and go off to the left, down. On the edge of the road there is a kerb. A fish is lying along it in the shade, as close as a dog along a wall.",
  },
  "the-boat-ribs": {
    "blocks|numbers":
      "They are numbered from six to thirteen, and a mark after each. It is the same on the wall at Godleave, about halfway up on this side, if you ever count, where there is a patch of eight in a different stone. They must have waited a good while. Thirteen has a bird's nest in it.",
  },
  "the-felled-willows": {
    "rods|trunks|side":
      "They are as thick as a finger and as straight as a line of print, and somebody has been taking them by the armful. The trunks went over from the one side, all of them, with mud on the bark at the height of a shoulder. It was a high shoulder. The biggest took two goes.",
  },
  "the-mud-flats": {
    "sledge|skin":
      "It is as light as a tray, and has a rope at each end, so you never need to turn it. A pair of boards with straps on hangs from the back. The skin has closed over all the old tracks but there is one, off to the side, going out, without any boards, that gets deeper each time.",
  },
  "the-old-causeway": {
    "cross|crosses":
      "The paint has been put on from above, by someone lying down. The nearest, and the next, have been done over and over. Then there is one that is under now, a yard out, and it has a cross as well. It wavers. There are others past it, and they are getting harder to be sure of.",
  },
  "the-south-landing": {
    "line|date|hinge":
      "There are nine of them, and the dates go back through three people's writing. The lake has gone down and up again, and never as much down as up. The bottom one is a lifetime old and is well under. Someone has put a small mark at about the height of the hinge, with a query to it.",
  },
  "the-bell-post": {
    "board|coffin":
      "If you slant your eyes along it you can get the others. A man, a penny. A man and a dog, a penny. A beast to swim behind, a halfpenny. Then they had a line for a bride. The coffin has got no price put after it, but there is the thumb mark of somebody who stopped there with the brush.",
  },
  "the-low-pasture": {
    "rags|rope|pegs|grass":
      "They are red and white, and some are off the same petticoat as others along this shore. The grass is bitten short on the one side of the rope and right up to it, and is not bitten on the other. There is one peg pulled. There is a hoof mark there, going over, small, and it has been filled up with stones.",
  },
  "the-wet-meadow": {
    "hay|hummocks|flags":
      "It was cut, and turned once, and then there was something else to do. The new grass has come up through it like pins. On the biggest hummock there are three marks for a stool's feet and a ring for a pail. The flags have been cut in one corner, close, and laid by to thatch with.",
  },
  "the-walls-end": {
    "stones|lake":
      "It is a pony's, small, with no shoe, and it is on the lake side, where there is only a foot or so of mud and then deep water. It is pointing at the grass. The stones have been taken off one by one and piled neatly, as they would be by somebody with hands. The pile is all wet.",
  },
  "the-rim-path": {
    "rope|splices|pins|grass":
      "It has been spliced in eleven places. At each the pin alongside is a newer one, and driven deeper, a foot further in from the edge than the last. The grass on that side is worn by knees. The first few yards of the rope are whipped with red, for those who come up here in the dark.",
  },
  "the-crane-footing": {
    "edge|hook|mast":
      "The grooves are in pairs, twenty or so, and the deepest will take your arm to the elbow. Someone has had a ribbon on the hook. The mast was lowered, and not let fall, for the blocks are under it that it was let down on, and the pin has been greased and put in a pot.",
  },
  "the-spoil-edge": {
    "barrow|plank|stone":
      "It is dressed stone it has in it, and not broken: the corner of a window, with the beading done. There is a flaw as fine as a hair. He had got that far with it. The wheel has sunk a little in the plank, and the plank has grown round it.",
  },
  "the-overgrown-tip": {
    "posts|birch|foxglove":
      "They have moved again since the moss came on them, for there is a clean strip on each at the ground, on the upper side. The birches here lean as well, but have turned up at the ends. Below, a stone shifts, and one beneath that, and the foxgloves all nod.",
  },
  "the-sheer-edge": {
    "name":
      "It is JOHN, and he has done it properly, with feet to the letters. There is half of another after it. The rope has worn a smooth place on either side, and between the two are ten marks as thin as wire, close together, on the very corner, that were not made with a chisel.",
  },
  "the-levels-rim": {
    "letters|side":
      "Whoever did it has taken off GOOD, nearly. What is left has been gone over with a nail, so as to read plainly, and it says LEAVE. On this side they are as sharp as when they were cut. There is lichen in the bottoms of them, gold, as if they had wanted it done.",
  },
  "the-upper-bench": {
    "stones|place|edge|floor":
      "There are nine sorts, by size, each with a little space between. The fist-sized are nearest the hand. From the worn place one can see every way that there is to cross the floor, and four white patches down there that are each a stone's drop from an edge. There is a crust of bread.",
  },
  "the-bench-corner": {
    "staples|wall|floor":
      "They are rubbed bright on the under side. The fifth is out, with the hole plugged, and a chalk arrow beside it says so. If you look down you can make out one man's footpath in the dust of the floor. It goes a very long way round, close in under the wall, and never cuts the corner.",
  },
  "the-ledge-end": {
    "splinters|hole|ladder":
      "They go out from the middle in rays, like frost on a window. There is a bucket down there, squashed as flat as a plate. By the ladder hole are two worn marks for toes. Next to them is a length of cord with knots in it, let down, for telling how far.",
  },
  "the-rim-stair": {
    "grooves|steps|wall":
      "One is from the hafts of the picks, and the lower, which is wider, was made by the men. They sang, too, or counted. On every eighth step there is a deeper dent on the left. A step near the bottom has been cut a finger shallower than all the rest, and there is a chip out of the wall by it.",
  },
  "the-wedge-marks": {
    "wedges|hammer":
      "They give a note when they are touched. They go up one after the other like a scale, and the last is a shade flat. It is that one which wants the blow. The hammer has its handle turned to the hand. A thread has been stretched over the line with a bead on it, to see if it stirs.",
  },
  "the-adit": {
    "board|pegs":
      "They are brass, with a hole, and a name punched in each a letter at a time. All thirty-six pegs have one. There is one that has slipped down behind, and it has the same name on it as the top one on the board, only older. That is the only one which has been kept polished.",
  },
  "the-quarry-floor": {
    "stars":
      "Each has a pit in the middle and white rays. If one puts a foot on it, it is still crunchy. They are thickest in a line from the road to the adit. Somebody has gone round them all with a bit of red chalk and put a number, and the numbers have got to two hundred and six.",
  },
  "the-shattered-floor": {
    "helmet":
      "It has been pressed as flat as a pancake with the strap still done up. There was no one in it: there is a stick, stuck through, for holding it up over the edge of something. It was a good idea. Under it, scratched in the floor, there is an arrow to say which ledge.",
  },
  "the-tip-foot": {
    "sledge":
      "It has a harness on it for three. The straps go in under the grey, all of them, quite tight. There has been some digging. A shovel lies there, and a second shovel, and a door that was brought to lay down over the soft place, and then it is plain that it all came down again.",
  },
  "the-slipped-spoil": {
    "hurdles|peg|stones|pegs":
      "The first was a tent peg. The last is as long as a scythe handle, and there is a mallet left by it. All have been bent downhill by the same amount. The small stones have been running down between the bars, and there is a cone of them under each, so fine that it would do for an hourglass.",
  },
  "the-quarry-road": {
    "gate|ruts":
      "It lies on two trestles so as not to warp. The bolt has been oiled, and wrapped, and there is a tag tied on it with the word MORNING. The ruts go out as deep as your knee, and come back no deeper than your ankle. One loose cobble has been wedged with a folded piece of paper.",
  },
  "the-cart-wait": {
    "rings|ring|hollow|rock":
      "There are ten, and nine have a number cut over them. Over the tenth is a daisy, with all its petals and a stalk and two leaves, by somebody who was kept waiting a very long time.",
  },
  "the-loading-bank": {
    "block|blocks|rollers|edge":
      "On the top is a picture of where it goes: a gate, drawn small, with one stone in it filled in. There is a mason's mark beside that, and under the mark another, lower and very crooked, as if a child had been lifted up and allowed.",
  },
  "the-tally-hut": {
    "tallies|hatch":
      "They start under the hatch in a clerk's square hand, with a week to a line. By the door they are only strokes. There is no gap in them, where one might have looked for a gap. Low down behind the door a different, smaller person has been keeping count of something as well, and has got to four.",
  },
  "the-dressing-shed": {
    "leaf|leaves":
      "It is ivy, with the veins done, and there is a snail on it that nobody would ever have seen from the street. The leaf it stops at has been drawn on ahead in pencil. The chips on top are white, and beneath grey. The dust has been blown out of the corners, and has not had time to settle.",
  },
  "the-chip-heaps": {
    "bench":
      "They are for six broad men, sitting close. There is room at the end for one more, and it is rough there, and on it have been put a clean cup and a spoon. The broken picks have been thrown on the heap with the points all away from the path. There are eggshells, pushed down in a crack.",
  },
  "the-stone-road": {
    "footprints|groove|footprint":
      "They are bare, or as near as makes no difference. You can put your own in, and lean, and feel what it was like. The front pair are the deepest. Someone has scattered ash along the groove to make it slide, and the ash is new, and there is a print in that also, going out like the rest.",
  },
  "the-flooded-cut": {
    "crane|sides":
      "It stands up perfectly straight with its arm out and a chain hanging, and the chain sways a bit. The basket is on the ground beneath, with two shovels in it. It must have come up in one night. There are ladders all down the sides, and the topmost rung is two feet under.",
  },
  "the-half-cut-block": {
    "stools|rope|cracks":
      "One has gone from top to bottom, and in the other you can get a coin. A coin has been got in. There is a row of them pushed into the crack, and the lowest have been bent. The rope goes round twice, and off across the floor in three tails, each of them with a loop at the end.",
  },
  "the-narrow-cut": {
    "handprint|red":
      "It is a right hand, spread, and has all its fingers. It has been put on with the red stuff that comes out of the iron seam. The next has only four. The one above has the four and is not so steady. If there are any higher than that they are above where one can see from the bottom.",
  },
  "the-iron-seam": {
    "stain|slag|stone":
      "It has gone right into the ground, and the grass will not have it. The stone is as heavy as it looks. It breaks in square bits with a skin on them like a plum's. The slag has a footprint in it, small, a hen's. She must have been in a hurry, and she must have been cross.",
  },
  "the-wheel-grooves": {
    "socket|wheel|grooves|grease":
      "It has rainbow-coloured grease in the bottom. Every carter who came in here put one wheel in it and swung. The grooves go out like the petals of a daisy, and there is one that is newer than the others, and narrow. The spare wheel has a name on its hub: the maker's, and he is from Unthank.",
  },
  "the-lower-floor": {
    "line|ridge":
      "It is as long as a barn and quite true. A second mark, a cross, is at one end, and at the other a small neat arrow. If you scratch at the ridge you get white, and then white. There is a pot by it with a stub in, and beside the pot lie some hundreds of ends too short to hold.",
  },
  "the-split-face": {
    "crack":
      "There is a string across it at the height of your eyes, fixed on with wax, and it is as tight as a wire. It was put up slack. You can see the loop it was tied with. Somewhere a long way in there is a noise like someone moving a cup on a shelf.",
  },
  "the-dropped-stone": {
    "jacket|cup|block":
      "It has been folded with the sleeves in, as if for a drawer. The cup is upside down on it. A row of other small things has been laid along the edge of the block since: a pipe, a pair of laces, half a biscuit. Nobody has cared to say anything, but they have all been up here.",
  },
  "the-red-streaks": {
    "nodules|hammers":
      "Break one and it is all needles inside, going to the middle, and shines like a cat. They ring when they are tipped out on a slab. Four of the hammers are here with their faces mushroomed over, and one with no head to it. Beside the best streak somebody has written HARD, and underlined it.",
  },
  "the-sledge-way": {
    "harness|loops|logs|fat":
      "It is made for the chest and has been padded out with a rolled-up shirt. The middle loop has been let out three holes. There are marks on the logs of heels dug in, very many, and a long burn, where the load once ran on by itself. It is candle fat. It still has some of the wicks in it.",
  },
  "the-roller-stones": {
    "stones|halves":
      "They have been cut with a compass, for there is a pin-prick on each at the pole. The broken halves have been put flat side down in a row by the edge, like buns. If you stand still they go on for a moment. Then one at the very far end gives a click, as though it had only just heard.",
  },
  "the-south-face": {
    "chalk|doors|stairs":
      "There is a cat on the sill of one. The doors have knockers and the stairs go up nine steps, with the shading done, to a landing. A number has been put over the door. Close to, there is a sort of a grey smudge about the handle, at the place where somebody has tried it.",
  },
  "the-dusted-path": {
    "feet|boots|dust":
      "The boots are in front and the bare feet after. The drag comes between them. There are six, no, seven: one is walking in another's steps, and it is only at the turn that he misses. They go down deep-heeled, and they come back on their toes. The dust in the last is still sliding.",
  },
  "the-broken-bench": {
    "lunch|nail":
      "It is tied by the four corners in a blue check. There is something square in it. It turns a little on the nail. Down in the rubble there is a second nail, with a coat; and next to that an iron bar, bent double, standing up on end with nothing whatever to lean upon.",
  },
  "the-last-cutting": {
    "picks|stone":
      "They are laid by in the order that the men stood. There are two hands to each, one a little above the other, and you could tell any of them again. The thumbs have worn it through on number three. The best stone in the place goes back into the hill like the white of an apple.",
  },
  "the-candle-shelf": {
    "candles|tallow":
      "They have been cut square, and pinched, so as to take at once. Beside each there is a nick in the rock, and in the nicks there are letters. The old tallow has run down over a good many more. You can feel them through it, all along, like the names on something iced.",
  },
  "the-first-props": {
    "whistle|mark|props":
      "It has a pea in it, dried up small. The marks are a fish, a gate, two arrows, and a kind of a hat, and the props with the hat on them have been set a thumb straighter than the rest. Out of one there is a twig growing, white, a foot long, with four white leaves.",
  },
  "the-low-stope": {
    "pillars":
      "You can see the last bite, with the pick marks fresh in it, on the one that was thinnest already. Little flakes have come away at the waist of each and lie in a ring. Somebody has gone round and put a hand on every one of them at the same height. It has left a shine.",
  },
  "the-wet-wall": {
    "barrel|dipper":
      "It is full, and one more drop would do it, and it never does. There is a cross-piece on the dipper to stop it falling in. The shiny place on the wall has been made by people leaning there with both hands on it, and their eyes shut, getting cool. There is a hair stuck to it.",
  },
  "the-dripping-level": {
    "basin|hood|basins":
      "There are nine to begin with, and you can get most of a tune out of them, with one that is always late. In the bottom of each is a pearl, or it is like one, grey, rolling round when it is struck. The hood smells of a man who ate a great deal of onion.",
  },
  "the-adit-foot": {
    "slate|hand":
      "It gives eleven faces and three names to each. The last has one name to it only, and it is written larger. There is a line at the bottom to say that nobody is to come up until the bell. It has been signed. You could not say the hand was an unkind one. The bell is in pieces under the bench.",
  },
  "the-crawl": {
    "roof|rag":
      "Beyond that there is some more, in a different hand. It says that it is, you know. Then comes a line that has been smudged by somebody's nose, and the word RIGHT. The rags have been tied on with a good deal of care, and one of them has a flower on it.",
  },
  "the-wax-level": {
    "niche|niches|mud|tub":
      "There are old runs of candle grease under all the others in the mine. Here there is a clean pale streak, a hand wide, down as far as the floor. The rock is a little worn. In the mud below there are the flats of two hands, set down side by side, a good deal broader than yours.",
  },
  "the-prop-stacks": {
    "gap|threads":
      "There are wet places on the floor in front, in pairs, and a long mark where the end of one was dragged. They are taken two at a time. The threads have been broken along that side, and have begun already to feel their way across it. They have a faint light in them, if you put a hand round.",
  },
  "the-cracked-roof": {
    "slip|crack":
      "It has gone straight across, and the two ends are not in line any more. If you hold a finger up to the crack there is a breath coming out of it, quite warm. Somebody has pushed a feather in. It moves, and stops, and then a good long while after it moves again.",
  },
  "the-ringing-floor": {
    "path":
      "Even that has a spot, just by the left-hand wall, where they have all had to come down with some weight, and it goes off under you like a pan. There is a rag laid there. Kneel and knock, and count, and something comes back. It is a beat late, and it is not quite how you did it.",
  },
  "the-mine-sump": {
    "buckets|chain|wheel|dust":
      "They are iron, with a hole in the lip of each to pour by, and there are a hundred to the chain. The low one has been filled on purpose. They have been put in points down, and tied, so that nobody would find they had floated off. The dust round the wheel has the print of a hand in it.",
  },
  "the-drowned-tools": {
    "row|line":
      "The first is a boy's, and after it they get longer. A tin box has been put at the end, and it has rusted to the rest. There is a place kept in the row, as wide as a shovel. The yellow line goes round behind them, and over it, higher, there is a paler one, and that is damp.",
  },
  "the-masters-face": {
    "drawings|wall|stone":
      "There are walls beyond walls, and a church with two towers, and streets up to the sixth floor. Each stone in it has its number. He has it all worked out, and wants only another nine thousand. In one corner, very small, is a woman at a window. The pale stone at the back has been ticked.",
  },
  "the-herb-gate": {
    "box|knife":
      "The slot has been made wide, so as not to embarrass anybody. The nail is a new one. The knife has a horn handle with a name filed off it, and it has been cleaned, and oiled, and wrapped up in a dock leaf. There is no saying what it was for. It must have been a good deal of tansy.",
  },
  "the-garden-lane": {
    "cups|cup|gates|gate":
      "They are put with the good side to the lane. A snail lives in one and moss in another, and in the third there is a tooth, a child's, in a twist of paper. Every back gate has its own latch, and they have all been filed to make a different click.",
  },
  "the-timber-lane": {
    "chalk|prices|plank|planks":
      "The longest is a week and two days, with the two crossed out and one put. The morning has been leaned nearest to the gate, for anybody small. There is one plank at the back without a price to it. It has a dip worn in the edge, as a doorstep has, and a mark like a cross.",
  },
  "the-pump-court": {
    "stone|stones|spout":
      "It has two dents in it for heels, and the top one has two that are smaller. They will have been brothers. The spout has a bit of muslin tied on with a string to catch the shrimps. On the handle, where the hands go, there is a cover, knitted, and it has worn through and been knitted again.",
  },
  "the-bakehouse": {
    "thumb|oven":
      "You can see the grain of it in the crust, with a scar across. They are put on the shelf all in together. The oven has a horseshoe built in over the mouth, and a line on the wall where the bread has to be when the bell goes. The peel has a mouse carved on it, running up.",
  },
  "the-bakers-step": {
    "crumbs|board|dip":
      "A sparrow has got the main crack for his own and will tell you so. The dip is at the side where the warm comes out under the door. On the board there is a heel with a bite out of it, and it has been put back very carefully with that part turned to the wall.",
  },
  "the-lamp-court": {
    "panes|paper|post":
      "The glass ones are thick and a bit violet. The papers have been drawn on in ink, so as to throw something down on the stones, and there is a fish, a crown, and a bird with a hat. Around the foot of the post, cast in the iron, it says HIGH STREET, 14. There is no High Street in this town.",
  },
  "the-lamplighters-house": {
    "names|labels":
      "The labels are on string, with a neat round hand. They say Copeland, by the weir. They say Mrs Abney, two steps, mind the dog. Those have got new wicks in, the same as any of them. There is a hook by the door with nothing on it, and the label on that is only a question mark.",
  },
  "the-strangers-row": {
    "nails|doors|nail":
      "It is an iron one with a bow like a clover leaf and does not look as if it was made for any door here. The next is only a loop of wire. The two nails by the last door have both been polished by something hanging on them. Under them someone has put a pot, with a lid on it, warm.",
  },
  "the-linen-lines": {
    "shirt|seams|pulleys":
      "The first of the seams is in white thread, the next in grey, and after that whatever there was. There is one button on it that is older than the shirt. On the pulley wheels somebody has filed little notches, so that each of them ticks. You can tell with your eyes shut whose washing is going out.",
  },
  "the-little-green": {
    "stone|swing":
      "It is polished on the top, by being sat on, and on one side by being hidden behind. There are chalk marks: a gate, an eye, a set of teeth. The seat of the swing has been a shelf, and still has a hook in the under side for a cup. It hangs lower on the left. That was the side for two.",
  },
  "the-cats-wall": {
    "tails|saucers":
      "They are voles, five of them, and a shrew, and one that is rather worrying. They have been put out by order of length. The saucers have had each a letter painted in the bottom, where it cannot be seen until it is finished. There is a cobble missing in front, and a paw print in the mortar.",
  },
  "the-north-lane": {
    "stakes|bank|hollyhocks|field":
      "They are ash, burned at the end to harden them, and lean outward. The bank has been cut from the field side, so there is a ditch to it as well. A spade is stuck in it. On all of the hollyhocks there is a tie of red wool, with a bow. Between two there is a gap, and a bell on a wire.",
  },
  "the-shared-house": {
    "list|table":
      "It has the pots, and the fire, and the door, and who is to sit up with old Harl. The names have been written each by the person themselves. Some of them could only make a mark. A new one, the last, has been drawn round a hand. On the table there is a line at every join, and the dates.",
  },
  "the-cabbage-ends": {
    "row":
      "They have been nibbled down to the ribs, one after another in order, and very fairly. A few have a board stuck by them with a hare drawn on it, and an arrow. There is a row of neat small droppings along the line where the understanding stops. One is on the wrong side. It has been seen, and moved.",
  },
  "the-newcomers-street": {
    "stones|stone":
      "There is a red one, and a slate, and a bit of blue marble with half of a word on it, and then a cobble in the shape of a heart. A few have a wear in them that has nothing to do with this street. The last in the row is only a square of brick, quite plain. It had been the best there was.",
  },
  "the-smiths-house": {
    "sword|cloth|stump":
      "It has a good plain hilt with the wire gone from it. The nails were put in round it, and not through it, so that it could always have been taken down. There is a nick near the point. The cloth on it is a child's bib. On the stump, where an anvil should be, there is a pot with a marigold.",
  },
  "the-anvil-yard": {
    "horseshoes|anvil|step|horseshoe":
      "It would fit on two fingers, and it has all of the holes, and a toe-clip. There is hair on the nail. The anvil has gone down as far as the waist and has been trodden about till it might have grown there. Somebody has tried it with a pole, and with two; the bits of both are still lying by the step.",
  },
  "the-carters-halt": {
    "hand|hands|rail":
      "It has a cuff with a button to it, and very nice nails. The other is only an outline, and has a ring drawn on. That one has been painted out at least twice, and has come up again through the white. The rail has teeth marks all along it, and one place where someone has added their own.",
  },
  "the-posts-lane": {
    "handle|door|boat":
      "It is brass, and the shape of an egg. The paint is gone all round it in the shape of a hand. The door has a letter slot, and in the slot are four letters, pushed in by somebody and not come out on the other side. The half of the boat is called WILL BE. The rest was not brought.",
  },
};

// What holds anywhere in the forest, by the lake, in the quarry or in the mine, read in
// place of the north road's own (detail.REGION_FEATURES), which are about open country.
export const PLACES_COMMON: Record<string, Record<string, string>> = {
  ...FAR_COMMON, // the lands round the edges (far-words.ts)
  "north-forest": {
    "tree|trees|trunk|trunks|oak|oaks|beech|beeches":
      "Oak and beech, tall and well apart. They were let grow for the look of it, and so that a horse could go between. A good many have been knocked on, all at one height.",
    "leaves|leaf|litter|leaf mould":
      "Deep, and brown, and never all the way dry. They have been pushed about by noses, and by feet, and here and there a print has been let into them and has kept.",
    "bracken|brambles|bramble|undergrowth|holly":
      "It has been left where it is wanted and cut where it is not. A deer standing in it could look at you for a long time before you knew.",
    "path|paths|ride|track|way":
      "There are the ones made by deer, which go round, and the ones made by men, which do not.",
    "moss|roots|root|bark":
      "Green and close on the one side and bare on the other. Something has rubbed on it, and something else has chewed it, and it goes on.",
    "forest|wood":
      "It belonged to the town on the hill, every stick, and was kept for hunting in. It has been kept well. You could suppose that somebody was still keeping it.",
    "corpse|body|dead|remains":
      "What falls in here is found by the boars and the badgers, and then by beetles, and after that there is a patch where the grass does better.",
  },
  "north-lake": {
    "lake|water":
      "Brown over the peat and green over the sand, and cold, whichever it is. It is a good deal higher up its shores than it used to be. In still places you can make out where they were.",
    "shore|bank|edge":
      "It has been moving, and not all the way round at once. On one side the turf goes straight in under the water. On another there are three old beaches, one over the other.",
    "reeds|reed|rushes|weed":
      "They have been cut, in places, with a proper blade. The rest does as it likes. It all leans away from the island, or it looks so from here.",
    "island":
      "It is not large. There are trees on it, a roof among them, and a flight of steps coming down to the lake.",
    "boat|boats":
      "There is one that goes, and it is wherever whoever had it last got out.",
    "mud|sand|stones|shingle|pebbles":
      "Printed over with birds, and some of the prints are as long as a hand. They come up out of the lake and go about their business and return to it.",
    "corpse|body|dead|remains":
      "The lake keeps what goes in at the deep side and gives back what goes in at the shallow. The herons see to the rest.",
  },
  "north-quarry": {
    "stone|rock|wall|walls|face":
      "Grey, close, and all of one piece, with the marks of the wedges down it in rows. The whole of the town on the hill came out of here. You are standing in the shape of it.",
    "ledge|ledges|bench|benches":
      "They go round the quarry like the steps of a theatre, three of them, and have been left just wide enough to work on. The outer edges are thick with loose stone, sorted.",
    "dust|chips|rubble":
      "White on top and grey below. It gets into the cuffs. Where it has been walked in, it has been walked in lately.",
    "rope|ropes|iron|tools|tool":
      "All used, and all looked after. What is broken has been put with the broken, and what is only worn has been put where a hand would go for it.",
    "sky":
      "It is a square one down here, with a rim to it, and now and then something small looks over the rim.",
    "corpse|body|dead|remains":
      "It is hard ground to dig, and they have not dug it. They have been laid along the wall and had stones put on them, and the stones have been squared.",
  },
  "north-mine": {
    "wall|walls|rock|stone|roof":
      "Cut by hand with a pick, a finger's length at a time, all of it. The ridges slant to the left going in. The roof sweats, and holds, and has been given a good deal of help.",
    "prop|props|timber|oak|wood":
      "Oak with its bark on, wedged tight at the top. They have settled into the floor by an inch or two. If you lay a hand on one you can feel that it is busy.",
    "rail|rails|floor":
      "Trodden hard down the middle and gritty at the sides, with a hollow where the tubs ran.",
    "candle|candles|tallow|light":
      "There are nubs of it on every ledge. They were careful of light, and saved the ends.",
    "dark|sky|wind|air":
      "It is as dark as it was when there was only rock in it. What air there is comes from behind you, and smells of oak and iron.",
    "corpse|body|dead|remains":
      "Nothing down here spoils quickly. Something has been over it with its nose, from the boots up, and wanted none of it.",
  },
};
