# Creatures change the world

Noted 2026-11-22; gone through creature by creature on 2026-11-28. BUILT marks
what was built that day (not yet shipped when written); DROPPED marks what rome
turned down. The rest are ideas waiting for his yes.

Every creature that spawns (119 in the local copy) is listed under its region,
marked one of:

- **HAS**: it already changes the world now, and killing it stops that.
- **NEW**: a change that fits its own description or its rooms, using
  something the world already tracks (fish, grass, floor items, nests, ways,
  light). The last part of each line says what killing it does.
- **FLAVOUR**: it acts out an old job on purpose with no effect ("costs
  nothing, changes nothing" in the code). Making it real is rome's call.
- **NOTHING FITS**: an animal or a guard whose description is about hunting,
  hiding or holding ground. The food web already covers it. Nothing is
  invented for it.

## The parts of the world creatures can change

All of these already exist in the game:

- **Fish:** 35 fishing waters, each holding a few catches before it rests.
- **Grass:** a room's grazing, cropped down by grazers and growing back.
- **Floor items:** what is lying on the ground in a room.
- **Nests and hoards:** the ravens' nest, the Hoard-Hole, rag-and-bone's pile.
- **Ways:** doors, the cave's falls and slabs, the tide door's silt.
- **Light:** torches, lamps and fires.

## Rat nests: BUILT (ratnest.ts, mig 417)

- **Forms:** where rats gather in one room long enough (a number to set,
  for example 4 or more for an hour), the room gets a nest. Its text says so.
- **Breeds:** a nest adds rats of its own, on top of the room's usual spawns,
  up to a cap (for example 6). This is how the brood-rat's births already work.
- **Spreads:** a full nest sends one or two rats to a neighbouring room. If
  enough gather there, that room gets a nest too.
- **Ends:** kill the rats and an empty nest falls apart; burning it with a
  torch ends it at once. The room goes back to its own text.

## The fortress, the keep and the deep

- **albino-rat** (the Crawl of Teeth), NEW: the biggest rat nest in the world is
  round it. Killed: that nest stops breeding until it is back.
- **brood-rat** (the Rat-Warren, the Litter Chamber), HAS: births rats into her
  nest.
- **cutpurse**, HAS: lifts from packs. DROPPED by rome: hides what it lifts in a pile in its
  haunt (the Debtors' Cells, the Burned Village and so on). Killed: the pile is
  left for finding.
- **drowned-hulk**: NOTHING FITS.
- **forgotten-king**: NOTHING FITS (a boss on his throne).
- **last-watchman**, HAS: rings the bell that opens the bell door.
- **marrow-cantor**, BUILT: *"the choir was never meant to sing alone"*. When it
  hears you, it sings, and the deep's dead in earshot come to the song.
  Killed: the deep stays quiet.
- **pale-crawler**: NOTHING FITS.
- **rag-and-bone**, HAS: hoards gear off the floors.
- **rat** (about 75 rooms: the fortress, the deep, the open ground, Assart End,
  the mill), NEW: rat nests, above.
- **skeleton**: NOTHING FITS.
- **the-cook** (the Drowned Kitchens), BUILT instead: lays salt-fish out at the trough, two at most, food the rats come to. The trough idea was dropped: the room says *"Something has been
  keeping the troughs clear"*, and that is him. While he lives the troughs are
  clear water. Killed: they silt up.
- **the-drowned**: NOTHING FITS.
- **three-hound**, HAS: holds the Undercroft stair.
- **twice-dead**: NOTHING FITS.
- **verdigris-thing**, HAS: corrodes worn kit in a fight. BUILT: *"where it touches,
  metal blooms and flakes"*. Metal left on the floor of its rooms goes green
  and loses condition. Killed: the floors stop rusting.
- **warden**, **warden-surface**, HAS: the drill and the bugle.

## The cave

- **cave-bat**: NOTHING FITS (the bat-mother keeps the roosts full, HAS).
- **cave-cougar**, BUILT: drags whatever it kills away from its own room back to
  the room it lives in (it already did this for kills made outside the cave). Killed: the larder is left to the scavengers.
- **cave-crayfish**: NOTHING FITS.
- **cave-spider**, BUILT (cavework.ts): silk spreads from the Silk Hall, the Curtains and the Egg
  Sacs across nearby doorways. Small animals stick in it, and you cut or burn
  through. Killed: the silk rots away.
- **digger**, HAS: clears falls and works the faces.
- **grubbet**, BUILT (cavework.ts), crawls on the same level or up and down: *"the burrows they dig"*. A packed colony digs a short crawl
  into the next room. Killed out: the crawl falls in.
- **mole-hound**: NOTHING FITS.
- **pale-salamander**: NOTHING FITS.
- **polecat**: NOTHING FITS.
- **river-gulper**: NOTHING FITS (the cave's pools are not fishing waters).
- **stone-brood**: NOTHING FITS.
- **stone-hog**, HAS: scrapes the grey crust off the floor joints (its grazing).
- **stone-mites**: NOTHING FITS.
- **stone-sleeper**: NOTHING FITS.
- **the-lamp-man**, HAS: puts out lights.

## The Crossing

- **bittern**: NOTHING FITS.
- **conger** (the Creek Mouth, a fishing water), BUILT: takes from its water's fish.
  Killed or driven off: it fishes better.
- **devil-crab**: NOTHING FITS.
- **fen-viper**: NOTHING FITS.
- **ford-eel** (the Eel Grass, the Cut Reed, the Hook Hut), BUILT: fish, as the
  conger.
- **great-gull**, BUILT: *"a bill built for opening things"*. Takes food left on
  the floors along the piers. Killed: food left there stays.
- **grey-seal** (the Gravel Flats, the Channel Brink), BUILT: fish, as the conger.
- **marsh-hound**: NOTHING FITS.
- **oystercatcher**, HAS: its alarm wakes the flats.
- **strand-thief**, HAS: lifts from packs. DROPPED (other creatures already do it): *"Everything he owns came off this
  beach"*. Picks up whatever is left lying on the strand. Killed: drops it all.
- **the-great-crab**: NOTHING FITS.
- **water-vole**, HAS: grazes the reed.
- **wrack-crab**: NOTHING FITS.
- **the-drowned-ferryman**, HAS: drags you along the rope.
- **the-eel-cutter**, FLAVOUR, with one real option: his traps are fishing waters
  already, and he is *"lifting, emptying, re-setting"*. He could take the trap
  catch before you do.
- **the-bridge-mason**, **the-drover**, **the-fowler**, **the-pilot**,
  **the-reed-walker**, **the-refuge-man**, **the-salt-widow**,
  **the-scaffold-hand**, **the-tide-warden**: FLAVOUR.

## The mountain

- **a-fold-dog**, **the-herd**, **the-milker**: FLAVOUR (the flock is meant not to
  be there).
- **bone-breaker**, HAS: drops bones on the rocks to split them.
- **brooding-vulture**, HAS: sits its nest.
- **carrion-vulture**, HAS: eats the dead (scavenger).
- **mountain-chough**, **ptarmigan**, HAS: their alarm wakes the ground.
- **mountain-hare**, **red-hind**, HAS: grazing.
- **the-drake**, HAS: the pale one brings the snow.
- **cave-lion**, **eagle-owl**, **ermine**, **eyrie-holder**, **glutton**,
  **hill-eagle**, **hill-fox**, **hill-wolf**, **lynx**, **snow-fox**,
  **stone-adder**, **wildcat**: NOTHING FITS.

## The open ground

- **grave-hyena**, HAS: carries off what it finds.
- **the-bellfounder**, HAS: the bell-metal pour needs him at the pit.
- **fleet-rat**, NEW: rat nests, above.
- **bone-knight**, **dire-hyena**, **gibbet-crow**, **skeleton**, **the-sapper**:
  NOTHING FITS. The sapper's two rooms are a finished dead end.

## The road and Assart End

- **feral-goat**, HAS: grazing.
- **grey-heron** (the Millpond, the Hatchpool, both fishing waters), BUILT: fish, as
  the conger.
- **road-carrier**, HAS: walks the paving with a full satchel.
- **scarp-raven**, HAS: fills its nest.
- **the-toll-clerk**, HAS: marks you, so the road hears you.
- **drove-dog**, **footpad**, **gill-adder**, **lead-dog**, **masterless-dog**,
  **otter**, **the-baited-bear**, **the-long-warden**, **the-miller**:
  NOTHING FITS. The otter lives on the beck but not on its fishing waters.
  The mill is already flooded.

## The wood

- **brown-bear**, BUILT: claw marks on the trees round its five caves. This one
  is only words. Killed: the marks weather away.
- **charcoal-burner**, HAS: keeps its fire.
- **hedgehog**, HAS: its noise covers yours.
- **roe-deer**, **wood-stag**, **wood-sloth**, HAS: grazing.
- **the-follower**, HAS: walks to the dead.
- **wild-boar**, BUILT: rooted ground grows its grass back twice as fast for six hours. *"It stops rooting"*. Where boars feed, the earth is turned
  and the grazers find food there. Hunted out: it grows back over.
- **capercaillie**, **coyote**, **grey-wolf**, **root-thing**, **tawny-owl**,
  **the-hush**, **the-keeper-of-the-holding**, **the-mire-walker**,
  **the-old-grey**, **the-woodward**: NOTHING FITS. The woodward stays in
  his boss ground.
