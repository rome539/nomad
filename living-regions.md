# Living regions

How a region's animals stop being fixed furniture and start deciding where to live. The mountain is the first region built this way (November 2026), the crossing the second, the road the third, the fortress with its open ground the fourth, the wood with Assart End the fifth, and the cave under the wood the seventh. Use this as the standard for the others.

**Status:** live on the mountain since November 6, 2026; built for the crossing November 12, 2026, for the road November 13, 2026, for the fortress November 14, 2026, for the wood and Assart End November 17, 2026, and for the north country December 23, 2026. The numbers are first settings from simulation; update this file when real play changes them.

## The goal

A player who comes back finds the region changed, because of what other players did or because the animals moved on their own. Wipe out a wolf pack and the next one lives somewhere else. A pack can move into a hamlet because the food is easy. The world is shared and persistent, so nothing rerolls at login; it changes because animals die, get born, go hungry, get driven off and outstay their homes.

## The rules

1. **Where they settle is chance, and food tips the odds.** Every fit room can be drawn. A room with food within 3 rooms counts double at the most, however much food it is (`FOOD_PULL`); for a grazer the food is the grass still left there, so ground eaten bare stops pulling. It used to count one more for every prey animal or grazing room, and the hamlet's rats and the foot's grass drew everything to them. Never "always pick the best room". A home has no height ceiling: an animal may live anywhere from its nearest spawn row upward, so spawn rows set where a line starts, not how high it may live. Herds keep apart: a herd's home is at least 4 rooms from every other herd of its line while there is such ground, and a herd with one place left takes no newcomer, so the next starts its own (packs still fill to their size). Chough flocks keep apart the same way, and ravens, vultures and bone-breakers, which hold no land, each draw their home on the ground least crowded by all three together, not by their own kind alone (`FLOCKS`, `SPREAD_ROOSTS`). On the mountain an animal may make its home in the territory, tier five; only the summit is shut (`livingHomes`).
2. **Animals only settle on their own kind of ground.** A hind on grass, a raven on a crag. This limits homes only: a chased or hungry animal can still cross anything. Each room's kind of ground is read from its own words (`mountain-ground.ts`), and a room can be two kinds. Give the region's animals ground at every height, or they all end up where the food is: a hind may lie up on stone above the grass and walk down to feed, as red deer summer high.
3. **Prey needs food too.** A grazer only settles with grazing inside its feeding range. Check this for every grazer, or it starves where it landed. A grazer eats as it goes, at hunger 20 rather than waiting to be hungry at 50, so it shows hunger only when the grass round it has run out (`GRAZE_AT`). On the mountain the grazing is every green room, so where the words say grass, heather or moss, grazers can eat, and nowhere else: the bone ground feeds no grazer. The fourth tier had almost none, so fifteen of its rooms were rewritten to say moss grows in them (mig 381); to push grazers onto bare ground, change the room's words first, then its ground. Goats also browse the crags (lichen, moss and ledge plants, `BROWSERS`), so they live and feed up to the top. The grass is eaten down everywhere a grazer feeds (the mountain first; every region since November 28, 2026): a grazing room holds 6 mouthfuls and grows one back every 20 minutes, so a bare room feeds nothing and a hungry grazer walks on to grass, while its daily round goes to the nearest room with grass left. Rats and thieves live on muck and scraps, which never run out.
4. **A hunter with no wings needs prey close.** It only settles within 3 rooms of living prey, when any exists.
5. **Animals that live in company do, and the rest live alone.** A group shares one home and new animals join while it has room. A share of each group line goes without a group.
6. **A broken group is finished.** Down to one or none, it ends. A survivor goes on as a loner where it stands, and nothing new settles near that ground for 6 hours.
7. **Hunger moves them.** A group where more than half have stayed hungry for 2 hours, or a hungry loner, picks a new home and walks there, then gives the new ground a game day before hunger can move it again (`LEAN_AGAIN_MS`). Hunger itself is never tuned down: starving is the world working.
8. **Nothing stays for good.** A home lasts 2-5 game days (8-20 real hours), then the animal or whole group draws a new one, away from the old ground. One that's well fed when its time comes gets one game day more. Nothing leaves in a fight.
9. **Packs hold their ground.** A pack wolf goes for smaller hunters on its ground: mostly a chase, sometimes a kill. Twice run off, the small one draws a new home. A pack wolf takes any fresh kill it finds a smaller hunter on. A lone wolf only chases one off a meal, kills nothing and drives nothing from its home. When two or more of a pack are hungry, the pack picks its quarry within 12 rooms of home and closes on it together, into its room, so the wolves it needs are there at once. The bigger the pack, the more it goes after big game: with three wolves alive it takes the nearest stag one time in three, with four half the time, with five or more four times in five, and otherwise the nearest hind or goat. A pack of two never goes after a stag, which needs three in the room. One hill wolf takes a goat alone. An animal a hunter has gripped stays gripped until it breaks free or the hunter is driven off; it does not walk out of the grip. A hunter holding a kill does not fall asleep until it has finished it or lost it.
10. **Birds walk day to day and fly for food, across the whole game.** Hungry with nothing within 3 rooms, a bird flies to the nearest food in its own region within 25 rooms, under open sky, off the map while in the air. Each flies to what it eats: hunters to prey, scavengers to bodies, grazers to feeding ground. A bird that eats only the dead (vulture, bone-breaker, raven, chough, gibbet crow) has nothing to find on foot, so it flies to the nearest bodies however close, unless it is standing on its meal. One eating stays until its meal is done. One in the air whose body is eaten before it lands turns for the next body in reach, or home if there is none. Nesting mothers and the ptarmigan stay down. Down, it walks the 3 rooms round where it landed, hunting or picking over them on foot, and flies when fed or after 10 minutes, never pinned to one room. A hunter with nothing it eats left on that ground, or a carrion bird whose body is gone, gives it a minute, then flies to the next thing it eats, or home if there is none in reach or it is outside its hours. A bird done eating at its own home stays there rather than flying home. A bird never picks a full room: if its room fills in flight it turns for home, and if home is full it lands close by. It can't take off in a fight, while targeted, held, stunned, asleep or badly hurt, so flying is never an escape.
11. **Nothing is untouchable except by choice.** Bigger birds have hunters too: on the mountain lynx take any bird but the great vulture and the brooding hen, gluttons and lead wolves take ravens, choughs, bone-breakers and carrion vultures, wildcats and hill wolves take choughs, and two hill wolves take a raven, a bone-breaker or a carrion vulture. A hunter is given what it could realistically win. The stag is taken by three hill wolves, the lead wolf and the cave lion; the lynx takes hinds but not the stag. Anywhere in the game, a flying bird is half as easy to catch and never triggers the boom event.
12. **A meal fills by size: stomachs (November 13, 2026), across the whole game.** Every animal gets hungry at the same pace, and a meal takes off its hunger by the meat it ate against its own size: its own weight in meat is two hours fed (`STOMACH_MEAL`, `mealOf`). A drove dog on a goat is fed about 1 hour 45 minutes, a dog on a rat about 45 minutes, an adder on a rat about 1 hour 35, a bear on a goat about 40 minutes. A big meal is banked below nothing, down to `HUNGER_FLOOR`, so it stays fed longer; a graze or scraps never eat into what is banked. Off a body each feeder still takes half its own size, so a big body feeds many mouths. This replaced the old rule, where any kill filled a hunter and a small one (`MEAL_SMALL`, 25) only took the edge off unless the hunter was small (`SMALL_EATERS`); those lists remain for other uses but no longer size a meal.
13. **Hunters hold their land.** A hunter's land is its home and the 3 rooms round it. A new one does not settle on land held by another of its kind, or by a bigger hunter after the same food, while there is other ground; with none, it settles anyway. On its own land it runs off another of its kind, or a smaller hunter after its food: mostly a chase, sometimes a bite, never a kill. Run off twice, the intruder draws a new home. On the mountain: lynx, glutton, wildcat, hill fox, snow fox, ermine, eagle and eagle owl. Grazers share their ground as herds and scavengers gather at bodies, so neither holds land. Before building it, measure that each kind fits at its limit with homes 4 rooms apart; on the mountain each fits 5 to 10 times over.

14. **Bodies and meals take their time, across the whole game.** A body has as much on it as the dead thing had hit points; a feeder smaller than it takes its own size and leaves the rest, so four rats finish a wolf where one did. A meal is eaten over its time, 2 minutes for a body and 40 seconds for a mouthful or a graze; an animal cut short by walking off or a fight is owed back what it did not eat, and what was left of the body goes back on the floor. A body stays on the floor while it is eaten and leaves only when the last meal on it is done; once its last share is taken, nothing else can feed from it. Looking at a body says how much has been eaten off it. Tracks and other marks never push a body out of a room; a body picked clean goes a minute after its last meal was due to end, even if the eater was killed.

15. **Scavengers live on the dead, across the whole game.** No floor feeds them: the bone ground and the dungeon's carrion pits are where they roost and keep their daily round, not food. A scavenger eats a body in its room from hunger 20 (`deadEatsAt`), and a hungry one walks to the nearest body with meat on it within 3 rooms, of any age; further off is a bird's job. One standing beside a body it is not eating is not eating it, in words or picture. Rats and lurkers on a body still wait to be hungry at 50. At a body the bigger one eats: a hungry wolf, or one at its meal, runs vultures, ravens and bone-breakers off it, and a bone-breaker takes a body from a vulture or a raven. An eagle at its kill runs a lone raven off, and two or more ravens go up at an eagle together and push it out, kill or no kill. Whatever is run off keeps away 5 minutes, and the part of its meal it did not eat goes back on the body (`holdBody`, `mobEagle`). Rare blood counts as its line here: the old raven is a raven, the great vulture a vulture, the bone-dropper a bone-breaker.
16. **Fed cats and foxes kill for sport.** A fed fox (hill, snow, and their rare blood) or mountain cat (wildcat, tom, lynx, cave lion) sharing a room with its prey now and then kills it anyway and leaves the body lying uneaten, for the scavengers. One that tries waits 2 hours before it can again. If the prey lives, it is let go, bleeding (`SURPLUS_KILLERS`).
17. **Prey keeps out of a fight.** Runners, and the stags, goats and hedgehog that charge only when cornered (`NOISE_SHY`), are sent off by a fight's noise and never join one they are not in. An animal that fled a room keeps out of it for 10 minutes, whatever way its round or home lies; home is no refuge while a fight is on in it.

## What never moves

Sentinels, nesting mothers, the rooted, patrols, bosses and anything tied to a named place. Ask what each animal is for before putting it on a roaming list. On the mountain, rats stay at the Shieling hamlet because it is the fever rat's ground, and other animals may still move in on them. Every hamlet room is feeding ground, as in Assart End, so they have food. The stone adder used to be rooted and now moves like the rest.

## The numbers we use

| What | Value | Where |
|---|---|---|
| Wolf pack size / goes alone | 3-5 / 1 in 5 | `MOUNTAIN_GROUPS` |
| Crossing: marsh hound packs, seals, gulls, oystercatchers, wrack crabs | 2-4, 2-4, 3-6, 3-6, 3-6 / alone 1 in 5, about 1 in 7, 1 in 10, 1 in 10, 1 in 10 | `CROSSING_GROUPS` |
| Road: masterless dog packs, drove dog packs, goat herds | 2-4, 2-4, 4-8 / alone 1 in 5, 1 in 5, 1 in 10 | `ROAD_GROUPS` |
| Fortress: grave hyena packs (open ground and warrens), goat herds (open ground) | 2-4, 4-8 / alone 1 in 5, 1 in 10 | `OUT_GROUPS`, `UPPER_GROUPS` |
| Hill wolves on the mountain | 12, room for two full packs and sometimes three | spawn rows |
| Goats, hinds, choughs, ptarmigan | 4-8, 3-6, 3-6, 3-6 / 1 in 10, ptarmigan about 1 in 7 | `MOUNTAIN_GROUPS` |
| Nearest a wolf settles to a gate | 10 steps | `MOUNTAIN_GROUPS` |
| Hungry this long, then moves | 2 hours | `GROUP_LEAN_MS` |
| After a hunger move, before the next | 1 game day (4 hours) | `LEAN_AGAIN_MS` |
| Food in reach adds to a room's draw | At most as much again (doubles it) | `FOOD_PULL` |
| A home lasts / extra if well fed | 2-5 game days / 1 game day (a game day is 4 real hours) | `HOME_MIN_DAYS`, `HOME_MAX_DAYS`, `HOME_FED_EXTRA_DAYS` |
| Broken ground stays empty | 6 hours | `GROUP_GONE_MS` |
| Wolf goes for a small hunter | 35% a turn, then 10 minutes' rest | `GROUND_CHASE_ODDS`, `RIVAL_REST_MS` |
| Chase ends in a kill | 10% | `GROUND_KILL_ODDS` |
| Run off this many times, loses home | 2 | `GROUND_DRIVEN_LEAVES` |
| Hunters holding land / a run-off that bites | Home + 3 rooms / 1 in 4 | `LAND_HOLDERS`, `TERRITORY_RADIUS`, `LAND_BITE_ODDS` |
| Pack goes after a hind or goat | 2 hungry, within 12 rooms of home | `PACK_QUARRY`, `PACK_HUNT_RANGE` |
| Pack goes after a stag instead | 3 wolves 1 in 3, 4 wolves 1 in 2, 5+ 4 in 5; never with 2 | `PACK_STAG_ODDS` |
| Fed hunter kills for sport | 25% when it meets its prey, then 2 hours before it can again | `SURPLUS_ODDS`, `SURPLUS_REARM_MS` |
| Grass in a mountain grazing room / grows back | 6 mouthfuls / one every 20 minutes | `GRASS_BITES`, `GRASS_REGROW_MS` |
| A meal takes | 2 minutes for a body, 40 seconds at the least | `EAT_SHOW_MS`, `MEAL_MIN_MS` |
| Flying bird caught in a hunt | Half the usual chance | `BIRD_CATCH_MULT` |
| Bird flight reach / speed | 25 rooms / 5 seconds a room, 15 minimum | `FLIGHT_RANGE`, `FLIGHT_MS_PER_ROOM`, `FLIGHT_MIN_MS` |
| Bird stays down at most, walking / rest if it came home hungry | 10 / 20 minutes | `FLIGHT_STAY_MS`, `FLIGHT_REST_MS` |
| Hungry bird with no food in reach looks again | About 1 minute | `FLIGHT_LOOK_MS` |
| Most mobs a bird will land among | Lands only with fewer than 5 in the room | `CROWD_CAP` |
| A meal against the eater's size | its own weight in meat is 60 off hunger, two hours fed; banked down to -60 | `STOMACH_MEAL`, `HUNGER_FLOOR`, `mealOf` |
| Run off a body keeps away | 5 minutes | `BODY_AVOID_MS` |

The numbers are first guesses tested in simulation. A new region can start from them. The hunting chances this work changes are the flying birds' one, the pack's pick of a stag and the sport kill; leave the rest alone.

## Where it lives

- `game-server/src/groups.ts`: choosing homes, groups, broken groups, hunger moves, packs holding ground and hunting together, hunters holding land
- `game-server/src/flight.ts`: birds flying out to feed, in every region
- `game-server/src/grass.ts`: the grass in every region, eaten down and growing back
- `game-server/src/beasts.ts`: the `beasts` command and its daily count
- `game-server/src/zone-data.ts`, `LIVING_REGIONS`: each living region's roamers and groups (`MOUNTAIN_*`, `CROSSING_*`, `ROAD_*`, `OUT_*`, `UPPER_*`, `DEEP_*`), and the warren rats' tie (`tiedHome`); `roamsIn` and `groupOf` read them
- `game-server/src/mountain-ground.ts`: each room's kind of ground, and what each animal settles on, for every living region
- `game-server/src/crossing-ground.ts`: the crossing's ground and what its animals settle on
- `game-server/src/road-ground.ts`: the road's ground and what its animals settle on
- `game-server/src/fortress-ground.ts`: the open ground's, the keep's and the deep's ground, and what their animals settle on
- `game-server/src/wood-ground.ts`: the wood's and Assart End's ground, and what their animals settle on
- `game-server/src/zone-data.ts`: the lists and numbers above
- `game-server/src/ai.ts`, `livingHomes`: which rooms an animal may call home, in its own region
- `game-server/src/herds.ts`: births and strays go through the plan; a warren row refills in the warrens first
- `game-server/scripts/sim-mountain.mjs`, `sim-crossing.mjs`, `sim-road.mjs` and `sim-fortress.mjs`: the simulators, with `sim-wood.mjs` for the wood and Assart End and `sim-cave.mjs` for the cave under the wood (`sim-crossing.mjs measure` and `sim-wood.mjs measure` and `sim-cave.mjs measure` print each line's homes, and for a hunter the homes with prey in reach). `sim-fortress.mjs` runs on `NOMAD_SIM_DB_DIR` when set, a D1 copy holding production's world tables, since the local D1 can be behind

Since the crossing, the rules read per-region tables (`LIVING_REGIONS`) rather than the mountain by name. Since the road, a line may live in more than one region (the goat and the scarp raven live on the mountain and the road): each animal answers to the region its home is in, `roamsIn(line, region)` and `groupOf(line, region)` take the region, and every group carries its region, so a road goat never joins a mountain herd. A group made before the road carries none and counts as its line's first region. A new region adds its roamers and groups there, its ground file, and its section in `beasts`. The grass is eaten down in every region now (November 28, 2026), not the mountain's alone.

## Doing another region

1. **Read the room text.** Sort every room into kinds of ground from what its text describes. The kinds can differ by region. Read the whole description: the mountain's first pass read about 125 characters per room, so a few of its rooms may need correcting.
2. **Decide who roams.** List each animal and whether it roams, stays, or is tied to a place, and why.
3. **Use the prey lists.** Decide who lives in groups from what the lists and descriptions say the animal is. Make sure each animal's food exists in that region.
4. **Give each animal its ground, then measure it.** For each one count possible homes, grazers with grazing in range, and hunters with prey within 3 rooms. Compare with today's spawn rows. Find problems here, not after shipping.
5. **Birds already fly everywhere.** A new bird joins `FOOD_FLIERS` unless it nests or feeds on the ground, and needs its food in `PREYS_ON`, `GRAZERS` or as a scavenger.
6. **Add a regression check for each rule**, and confirm it fails when the rule is broken. Every room in the region must have a kind of ground, or the test fails.
7. **Simulate before shipping**: see below.
8. **Ship only when rome says "ship".** Animals already alive keep their homes at first, except group animals sorting themselves one per minute; each home's time limit starts then, so those moves begin about 8 hours later. No reseed.

## Simulating

```
cd game-server
node --no-warnings scripts/sim-mountain.mjs old 48
node --no-warnings scripts/sim-mountain.mjs new 48
node --no-warnings scripts/sim-mountain.mjs hunted 48
```

It runs the real game engine on a private copy of the local database, with no players and a false clock. Run the old rules once and the new rules at least twice, because each run differs. 48 hours takes about 4-6 minutes. `old` switches off everything in this standard, so it shows the world as it was before the mountain's rules.

Read it for: counts against the region's limit, packs and loners, flights, meals, who killed what, and errors. **Hunger is not a score.** Animals are not meant to be full, and nearly every animal reads as hungry under the old rules too. Never judge a change by how hungry animals are, or tune to make them less so. Then ask:

- Does prey level off or keep falling? Compare with the old rules: a fall they share is not caused by this work.
- Is any animal hitting zero?
- Are the changes actually doing what they claim? Count the thing itself: flying is judged by whether birds reach more meals, not by how full they are.
- Who is killing what? A line that falls may have a new hunter on its ground. Track kills before blaming anyone.
- Are counts over the limit?

Its limits: it starts from a freshly placed world, not the live one; its "players" are random kills, not real play; and it does not prove balance, only shows direction. Report it that way.

## Checking it live

`beasts` (keeper's key only, kept out of `census`) shows the mountain as it stands: wolf packs and where they live, loners, wolves in the hamlet, each animal alive against its limit, birds in the air and the busiest bird room, and in the last 24 hours homes given up (time run out, hunger, or run off twice), flights, chases, small hunters caught, kills stolen and who killed what. Hunger is left out on purpose. Each region since has its own section in it: the crossing, the road, the open ground, the keep and the warrens, and the deep. The next region adds its own section here, not a new command.

## The crossing

Built November 12, 2026, the second region, by the steps above.

- **Ground.** All 268 rooms sorted from their whole text into water, tidal (the causeway, shoals and scars the sea covers), shore, marsh, reed, dune, field, stonework, road, hamlet, indoors and the sea cave. Nothing settles on road or indoors.
- **Who roams.** Marsh hounds (packs of 2-4, about three), grey seals (2-4), great gulls (flocks of 3-6), oystercatchers (3-6) and wrack crabs (3-6) live in company; ford eels, fen vipers and bitterns alone, the vipers and bitterns holding land. Gulls and seals keep apart as flocks do. Rats stay in the Salt hamlet (the strand fever rat's ground), the devil crabs stay rooted, the congers stay because a drowner never walks, and the people, bosses and the barrow-wight stay where they are.
- **What it measured.** Every line has 54-96 homes against 6-16 rows. The fen viper eats only rats and the rats live only in the Salt hamlet, so 3 of its 56 homes have food in reach; that was true before this work too.
- **The marsh hounds' big game is the seal and the conger.** When two or more of a pack are hungry, the pack picks the nearest grey seal or conger within 12 rooms of home and closes on it together, as the wolves do a stag; it takes three hounds in the room (`PACK_HUNTERS`, `PACK_QUARRY`, `PACK_PREY`). They still do not hold ground as the hill wolves do (`GROUND_HOLDERS` is still the wolves).
- **What the simulation showed** (old once, new twice, 48 hours). The crossing was already over-hunted under the old rules: wrack crabs fell from 16 to about 4, ford eels from 11 to about 3, bitterns, vipers and oystercatchers by half. The new rules land in the same place. What changed is who kills what: packs homing near the Salt hamlet roughly doubled the rats the hounds take (84 a day to 150-166), seals living on the tidal ground took far more crabs (9 to 45-49), and the hounds killed fewer vipers (34 to about 21). Gulls, seals, hounds and congers held at their limits throughout.
- **Changed after the first build** (November 12, 2026).
  - **Water voles.** They live in the reeds and the creeks and feed the vipers, bitterns, hounds and gulls.
  - **Brood mothers.** Every rat-eater her size or bigger hunts her. Before this the rats bred over their limit.
  - **Hunters for the big animals.**
    - The conger takes a marsh hound. Three congers moved up the marsh creeks where the hounds walk, because a conger never leaves its water.
    - The grey seal takes a gull.
  - **Bitterns and oystercatchers.**
    - A bittern in a reed room is much harder to catch.
    - The oystercatchers went from 7 to 12.
  - **Scavengers.** The gull and the marsh hound now eat the dead, each with its rare blood. A gull flies to a body as well as to live prey, and a hound at a body runs a gull off it. Before this only the rats and crabs ate the crossing's dead.
  - **Small hunters.** The bittern is one, so a vole or an eel fills it.
  - **Fights.** The wrack crab and the ford eel keep out of a fight's noise.
  - **Seals and congers are hunted.** Three marsh hounds of one pack bring down either one.

## The road

Built November 13, 2026, the third region, by the steps above.

- **Ground.** All 249 rooms sorted from their whole text into road (the paving and the made track), lane, green (grass, heath, heather, the drove's grazing and the folds), crag (the scarp, the cuttings, the quarry, the gill walls), water, wet (fen, reed, rush, peat, carr), wood, built and graves. Nothing settles on road, built or graves. The road names its grass and rock as the mountain does (`green`, `crag`), so the goat's and the raven's mountain rules hold on it unchanged.
- **Who roams.** Feral goats (herds of 4-8), masterless dogs and drove dogs (packs of 2-4, which close on a goat together as the hounds do a seal) live in company; roe deer, otters, grey herons, gill adders and scarp ravens alone, the otters, herons and adders holding land. The otter settles only near its rats. The rats stay where their rows are; the footpads and the other people, the barrow-wights, the mire-walkers (drowners), the toll clerks, the wardens, the miller, the carrier and the baited bear stay where they are.
- **Hares, and the drove dogs keep to the drove** (November 13, 2026, mig 397). The road had 16 animals to eat against 22 hunters, and live the drove dogs did half its killing, otters and roe deer with the goats. Ten mountain hares were put on the road's grass (the Hare Ground, the Spoil Banks, the commons, the sheepwalks); they roam the road, and every dog, the bear and the gill adders can take one. The drove dogs no longer take an otter or a deer. The baited bear roams the road too.
- **What it measured.** Every line has 24-97 homes against 3-9 rows. The gill adder eats only rats, and every road rat is nearer a gate than an adder's rows let it live, so only 2 of its homes have a rat in reach; it is left off `SETTLES_BY_PREY` so it does not pile up there. The otter has 6 of 24, the heron (which eats only adders) 11 of 65, the masterless dogs 15 of 92 by their rows (they also take goats as a pack). That was true before this work too.

## The fortress

Built November 14, 2026, the fourth, by the steps above. The game already divides the place in three, and each is its own living region: the open ground round the walls (`out`), the keep and the warrens (`upper`), and everything under the hatch (`deep`, both slabs: the second slab is region `deep` in its rooms and the old deep is `deep` by `DEEP_ROOMS`, so they are one).

- **Ground.** All 83 rooms of the open ground sorted from their text into road, green, thorn, earth (the siege works and the dug, trodden and gnawed ground), graves (the pits, the mass graves, the bone heaps, the gibbet ground), rubble, wet, built and mine. The keep's 74 into halls, walls (the open-air walk and towers), warrens, water, gate and hideaway; the deep's 89 into dark, water and hideaway. Nothing settles on road, built, mine, gate or hideaway. The open ground names its grass `green`, so the goat's rule holds unchanged. The first fortress rooms are not in region files, so the test pins each table's size as well as checking every room the region files add.
- **Who roams.** On the open ground the goats live in a herd (4-8) and the grave hyenas in packs of 2-4 that close on a goat together (`PACK_HUNTERS`; two take a goat, three the old billy); the dire hyena, the gibbet crows and the rats alone. The dire hyena is born to the grave hyenas but is its own animal, a loner that runs the plain ones off, so it is listed and lives alone; the scary rat, the brood mother and the albino are the rat's rare blood and live as rats (rome, 2026-11-14). In the keep and the warrens the hyenas keep their pack and the rats roam the keep. In the deep the pale crawlers live alone on the dark, wet or dry, still holding their rooms by the rival fights they always had, and the rats roam. The hollow walk too (below). The road squads' skeletons and bone knights, the sapper, the bellfounder, the cutpurses, the cook, the rag-and-bone man, the drowned, the verdigris things, the patrols, the last watchman, the three-headed hound and the kings stay where they are, as does the crawler in the keep.
- **The warren rats are the rat king's** (`tiedHome`, `TIED_TO_WARRENS`). A rat (its rare blood too) whose home is in the warrens keeps it and draws no new one, its row refills in the warrens first, and it wakes there. A rat born to a row anywhere else roams. A brood mother is the rat's rare blood but nest-bound, so no rule moves her.
- **What it measured** (prod's rows). The goats have 21 homes for 7 rows, all with grazing in reach. The open ground's grave hyenas have 47 homes for 12 rows, 25 with prey within 3 rooms; the deep's crawlers 87 for 13, 54 with prey in reach. The rats have 69 homes on the open ground, 45 in the keep and 82 in the deep. The skeletons have 45 homes for 9 rows, the wardens 45 for 3, the twice-dead 87 for 12, the cantors 62 for 6. The open ground's hyenas live on its rats, which come back within minutes; its 7 goats come back at about 2½ hours a row and could not feed 13 hyenas alone, which rome ruled does not matter.
- **Rats live by their scraps** (`SETTLES_BY_SCRAPS`). A rat eats only the muck of the warrens, the carrion ground and the open ground's middens (`FORAGE_ROOMS`), and the deep has two such rooms in 89, so a roaming rat settles only with scraps within its round (5 rooms). Fifteen rooms whose own words leave food lying (dropped and gnawed bones, a midden, muck, a pantry's leavings, the charnel chute) were made scrap ground (`FORTRESS_SCRAPS`), 4 in the keep and 11 in the deep; rooms whose bone is built in (the organ, the font, the pews) or whose "dead" is the King were left out. With them every keep rat home and 82 of the deep's 87 have food in reach; with the scraps rule and without the rooms, the deep's rats would all have lived round its 2 scrap rooms.
- **The hollow draw their homes too** (rome, 2026-11-14). The keep's skeletons and wardens and the deep's twice-dead and marrow cantors roam as the animals do, each alone, and walk the ground round their homes (`WALKING_DEAD`). They never eat, so no food pulls them and their draw is fair over their ground: the skeletons and wardens on the halls and walls, the twice-dead on the dark, wet or dry, the cantors on the dark. They show in `beasts`.
- **Meals by size** (rule 12, unchanged here). A grave hyena (30) is fed about 45 minutes by a rat and 1¾ hours by a goat, which its killer eats whole; the dire hyena (45) about half an hour by a rat and 70 minutes by a goat; a crawler (30) 45 minutes by a rat and just over 1½ hours by a brood mother; a crow or a rat at a body takes half its own size, an hour fed. A goat's graze and a rat's scraps take 25 off, about 50 minutes, and never eat into a banked meal. The open ground's grass is eaten down as the mountain's is (since November 28, 2026).
- **Simulating it.** The local database is behind prod (it lacks the open ground's goats, mig 351), so `sim-fortress.mjs` runs on a copy with production's world tables in it (`NOMAD_SIM_DB_DIR`). The first run (November 14, 2026) began with the deep's rats falling from 6 to 2 inside the hour against 13 crawlers. Ten rat rows were added (mig 398), sixteen in all, which rome found too many; mig 400 took six back off, leaving ten. On December 14, 2026 mig 434 put the same six back: the deep has sixteen.

## The wood and Assart End

Built November 17, 2026, the fifth, by the steps above. Two living regions, as the game already divides them: the wood (`wood`) and the old village by it (`den`, Assart End to players).

- **Ground.** All 332 rooms of the wood sorted from their whole text into road, built, cave, under, green (the glades, lawns and rides, the bailey's turf, the felling's open ground), heath, thicket (bracken, bramble, thorn, coppice, holly brake, windfalls), wet, water, ruin (the holding's and the gatehouse's stone), earth (setts, earths, warrens, raw banks), roost (the great, old and hollow trees) and wood. Assart End's 60 into road, built, hamlet (the street, its yards and the common's working yards), green, lane, thicket, heath, earth, wood, wet, water and graves. Nothing settles on road, built, cave (the bears' own), under (the dark beneath the sunken wood) or graves. The wood names its grass, lanes, trees and water as the road does, so the roe's and the baited bear's road rules hold; the roe gains thicket and heath and the masterless dogs the hamlet, kinds the road has none of, so the road is unchanged. The raven settles on roost as well as crag. The first wood and the old village are not all in region files, so the test pins both tables' sizes.
- **Who roams.** In the wood the grey wolves live in packs of 3-5 (1 in 5 alone), hold their ground as the hill wolves do and run the coyotes off it (`GROUND_HOLDERS`, `GROUND_DRIVEN`), and close together on a boar (two) or the wood stag (three), the stag more often the bigger the pack (`PACK_QUARRY`, `PACK_STAGS`), and a wolf of a pack with big game picked passes every roe by on the way until it is starving, and goes for big game first in a room that has both (`BIG_GAME_FIRST`, November 18, 2026: the wolves had killed 24 roe to 2 boar and 2 stags); the boar live in sounders of 2-4 that share one home and move on together, each boar wandering the ground round it on its own (rome, 2026-11-17), about 1 in 3 alone; the roe in herds of 3-6 (1 in 10 alone; rome, 2026-11-17); the stags, the hedgehogs, the sloths, the tawny owls (which hold their land), the ravens, the baited bear, the followers and the capercaillies alone; the hushes in pairs, never alone (November 19, 2026), six of them, three pairs (the followers had fixed homes until November 19, 2026, and now move house as the rest do, on the kinds of ground their old homes stood on: wood, thicket, heath, wet, water and the under-ground). In Assart End the masterless dogs live in packs of 2-4 and the roe together, 2-3. Rare blood lives as its line (the lead dog with the dogs, the dire wolf with the wolves, the old boar with the boar, the old raven as a raven). The hush (mig 405, November 19, 2026) is the wood's middle hunter, between the owl and the wolf: it takes roe as the wolves do, and the capercaillie, the scarp raven, the tawny owl, the hedgehog and the sloth, holds its land, and the wolves run it off their ground and take its kill (`GROUND_DRIVEN`). The capercaillie (mig 405) is the wood's ground bird: it feeds off the floor, calls an alarm, sets on a wanderer in its room (`AGGRESSIVE`), and the grey and dire wolves, the coyotes and the hush hunt it. The coyotes are not the wood's: they are the one pack with no ground of its own and walk the whole map to wherever prey is fullest (`RANGERS`, `rangePack`, mig 325). The first build put them on the wood's lists in bands, the two rules fought over their homes and the pack broke up and took no kills; they came off on November 18, 2026. Left where they are: the brown bears (their caves, `CAVE_DWELLERS`), the root-things, the mire-walkers, the charcoal-burners and the other people, the woodward, the old grey and the keeper of the holding; Assart End's rats (the old village is the fever rat's ground) and its footpad.
- **What does not join.** The white roe walks the whole wood with no home of its own (`whiteroe.ts`), so the rules pass it by although it is the roe's rare blood. The animals the wood's and Assart End's event arcs put down (the dog pack in the houses, the deer and the wolf) carry `arc` and never join a group or draw a home, since the arc takes them back when it ends.
- **What it measured** (prod's rows, `sim-wood.mjs measure`). The roe have 207 homes for 30 rows, the stags 193 for 10, the boar 200 for 7, the hedgehogs 228 for 10, the sloths 141 for 8, the wolves 203 for 21 (150 with prey within 3 rooms), the tawny owls 41 for 6 (24; as land holders up to 22 fit with homes 4 rooms apart, nearly four times their number), the ravens 25 for 8 and the baited bear 132. In Assart End the dogs have 33 homes for 7 rows, all with prey in reach, and the roe 25 for 3. Five rooms lie behind the moon door (the old grey's ground) and take no homes.

## The cave under the wood

Built November 24, 2026, the seventh, with its creatures (cave-plan.md, step three). Region `cave`. Ground: `cave-ground.ts`, every one of its 228 rooms sorted into mouth, roots, wet, rough, gallery, bones, dripstone, ledge, hollow, river, foxfire, roost, silk, workings, camp, dry, stone, buried, drowned and under (from the picture ground each room was given by its text); nothing settles on the mouths or the under-stone. The cave cougars, mole hounds, grubbets, pale salamanders, cave spiders, cave bats, polecats, cave crayfish and stone-mites roam it; the hounds in packs of 3-4 (1 in 10 alone), the bats in company of 3-6 and the grubbets in colonies of 3-6 (`CAVE_GROUPS`). The cougars hold their land. The grubbets, salamanders, bats, crayfish and mites graze ground of their own (`OWN_FORAGE_GROUNDS`: the leavings, camps, guano and spoil; the pools; the river; the river bed; the stone's joints). Left where they are: the gulpers (drowners), the diggers, the lamp-man, the brood and the sleeper. Simulated November 24, 2026 (`sim-cave.mjs`, old once and new twice, 48 hours): no errors and the groups form, but the hunters ate the small life down under the old rules and the new alike (mole hounds to 2-4 of 12, bats to 2-3 of 14, salamanders to 2-8 of 14). After it the bats live on every high roof and over the river (`CAVE_SETTLES`; they had only the 8 roosts), a spider takes a bat only in its own silk (`CATCHES_ONLY_ON`), and the dusk flight is turned from the world beat (`cave.tick`), where it had run only within reach of a player. Not simulated again since. Later the same day the rest of the standard went in: the hound packs hold their ground and run the polecat off it (`GROUND_HOLDERS`, `GROUND_DRIVEN`) and hunt as a pack, closing on a grubbet colony or, more often the bigger the pack, the cougar (`PACK_HUNTERS`, `PACK_QUARRY`, `PACK_STAGS`); the cougar, the polecat and the spider hold land; the cougar, the hounds, the spider and the polecat settle only within 3 rooms of prey (`SETTLES_BY_PREY`); the grubbet bolts as the fleet rat does and the bats, crayfish and stone-mites keep out of a fight; and a fed polecat kills for sport. Measured with homes 4 rooms apart (`sim-cave.mjs measure`): the cougar's ground fits 10 for its 9, the hound packs 12 for 4, the polecat 11 for 6, and the spider at first only 3 for its 6: its ground was the silk and the roosts alone, bunched together in the middle cave. Migration 411 moved three of its rows to the upper cave's dripstone and overhang and to the foxfire wall, and its ground now takes dripstone, ledges, hollows and the foxfire as well: 10 for 6.

## The north country

One region for the road, the forest, the downs, the farms, the lake and the quarry. Its lines are `NORTH_ROAMERS` and `NORTH_GROUPS` (north-life.ts); `scripts/sim-north.mjs new|old|measure` reads them.

The lands added round its edges on December 26, 2026 brought lynx, ptarmigan, stone adders and wood stags, which were put down without being added to `NORTH_ROAMERS`; they joined it later the same day, the ptarmigan in coveys of 3-6. A new spawn row for a line the region has never had needs its place on that list and its ground in `NORTH_SETTLES`.

48 hours with no players, one run each (December 23, 2026), no errors in either:

| Line | Rows | New rules, hours 12 / 24 / 36 / 48 | Old rules |
|---|---|---|---|
| Mountain hare | 28 | 6 / 6 / 4 / 6 | 6 / 9 / 6 / 6 |
| Rabbit | 12 | 4 / 3 / 3 / 2 | 1 / 3 / 0 / 2 |
| Rat | 16 | 14 / 11 / 10 / 16 | 7 / 3 / 5 / 6 |
| Feral goat | 16 | 4 / 2 / 6 / 3 | 8 / 13 / 9 / 8 |
| Fallow doe | 10 | 2 / 8 / 5 / 3 | 5 / 7 / 6 / 6 |
| Lake duck | 8 | 7 / 6 / 4 / 7 | 3 / 3 / 5 / 2 |
| Down pony | 10 | 6 / 8 / 8 / 9 | 10 / 10 / 10 / 10 |
| Masterless dog | 4 | 4 / 5 / 4 / 4 | 2 / 2 / 3 / 4 |

Groups form and homes move only under the new rules. The other hunters hold their numbers either way. The new rules cost about 10 ms more a beat (43 against 33), with a worst beat of 602 ms against 155.

## What the mountain taught us

- **Measure food before calling it done.** The first ground table left 36 ptarmigan homes with nothing to graze. Nobody had asked whether prey had food.
- **Check the wait against the work.** Birds were given 4 minutes at a meal that takes about 15 on average to find. At 30 minutes, ravens, bone-breakers and owls got about 50-70% more meals. But a bird held in one room for half an hour looked wrong, so it is now 10 minutes spent walking the ground round where it landed.
- **Moving one animal moves its hunting.** Limiting lynx to crag and stone took them off the hinds and put them on the goats.
- **The old world already had too many hunters for its prey.** Hares and ptarmigan fall by half or more under the old rules too. Always run the old rules to see what's new.
- **More hunters can mean more prey.** Hares and ptarmigan did better under the new rules because wolves switched to rats: about 107 fewer of them killed by wolves in 48 hours, and about 129 more rats dead. Count births, arrivals and deaths before believing or dismissing a result like that; here they added up exactly.
- **Rats over their limit are not a bug.** Each new rat has a 5% chance of being a brood mother, whose pups don't count against the limit. The next region should check this before chasing it.
- **A six-hour reading can mislead.** It looked like a crash; by 48 hours the prey had levelled off.
- **A bug can look like balance.** Hinds and goats almost never died, which looked like hunting odds. It was a grip that let held prey walk off after a minute. Trace why something survives before tuning a chance.
- **A copied place needs its band's food too.** The Shieling copied Assart End's five greens as feeding ground, but Assart End's band feeds every room and the mountain's does not, so the Shieling's rats, none of which lived on a green, went hungry until every hamlet room was made feeding ground.
- **Count what crowds before blaming the numbers.** Birds bunched on a few rooms because each kind spread out only from its own kind, so vultures, ravens and bone-breakers piled onto the same roosts. Counting all three together spread them over the top.
- **Small lines are fragile.** The mountain has only 4-7 of each small hunter, so a pack's kills show quickly.
