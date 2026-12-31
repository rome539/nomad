// The ZoneDO's in-memory state shapes: a connected wanderer, the creatures that
// hunt them, and everything the world persists between alarms. Pure type
// declarations — no logic, no state.
import type { Exhaustion, CreatureEffort } from "./exhaustion";
import type { CarriedItem } from "./world";

export type Stance = "reckless" | "steady" | "guarded";

export interface Session {
  ws: WebSocket;
  sealedTell?: boolean; // client advertised encrypted private-message support
  arenaOff?: boolean; // the player has switched themselves out of the arena feed (a setting; rides the socket)
  pubkey: string;
  name: string;
  named: boolean; // chose their name (or client adopted their profile name)
  roomId: string;
  hp: number;
  maxHp: number;
  exhaustion?: Exhaustion;
  healingDue?: number; // elapsed rest/shelter HP awaiting the weather/healing tick
  target: string | null; // creature id — the foe you initiated on
  stance: Stance; // how you fight: reckless / steady / guarded (persisted to D1)
  items: CarriedItem[]; // pack cache; D1 is truth. serial != null = gate-sealed
  staggered: boolean; // fumbled an opening; the next hit that lands costs more
  stunned?: boolean; // a heavy dead blow rang you; you skip your next swing, then it clears
  dying?: boolean; // a fall is being processed — re-entrancy guard so two triggers in one beat (a bleed tick + a threshold ambush) can't BOTH scatter the pack and dupe the set
  openedHeavy?: boolean; // you opened a fight with a BLUNT ambush — the heavy blow WAS your beat, so you skip the first round's swing (the foe answers before you swing again). Edged/pierce don't set this; their finesse keeps the opener + swing.
  woundedTold?: boolean; // told-once flag: you've been warned your swings went soft (under a third HP); clears when you're whole enough again
  bleedTicks?: number; // open wound: armor-ignoring ticks left before it clots (claws/teeth in the deep)
  bleedDmg?: number; // damage the current wound leaks each combat round
  resting: boolean;
  hearthLit?: string; // the den room whose hearth this rest burned wood in (den.lightHearth); mends like the gatehouse fire while it lasts
  rattleAt?: number;  // last time the bone rattle on a den door woke this sleeper (den.rattle), so one visitor is one warning
  // THE POSTURE THE ROOM KEEPS (rome, 2026-08-30). Not a line that scrolls past
  // whoever happened to be looking — state, read off you by anyone who walks in
  // afterwards, exactly the way a creature's bearing is. Dropped by effort, the
  // same triggers that end a rest. `poseAt` is what a POINTING hand is out
  // toward, in the player's own word, resolved against the world first.
  pose?: "guard" | "lean" | "crouch" | "point";
  emote?: { k: string; at: number }; // the last gesture made, for the picture: others see the nomad wave, nod, keen (chips.folkState)
  poseAt?: string;
  // WHAT THE HAND IS ACTUALLY ON, as opposed to the word for it. `poseAt` is
  // prose — the player's own word, echoed back — and prose cannot be checked
  // against the room. This is the referent: "c:<creature id>", "p:<pubkey>" or
  // "g:<item template>". Absent means the thing cannot leave (a direction, or a
  // fixture the room is made of), so there is nothing to check.
  poseRef?: string;
  away: boolean; // out of the world, untouchable (bench modal, or the keeper's hatch)
  movedAt?: number; // when this wanderer last walked into a room (a stalking cat springs on whoever stands still)
  trading?: boolean; // which away it is: true = the keeper's hatch (modal or typed)
  forging?: boolean; // which away it is: true = the gatehouse forge (modal or typed)
  bountying?: boolean; // which away it is: true = the keeper's bounty board (modal or typed)
  lookPick?: import("./inspect").LookPick; // the things the last look could have meant, for 'look 2'
  nightVision?: boolean; // the one key's own: at night the room's text reads as it does by day (verbs.cmdNightVision)
  invAwaits?: number; // inv has just asked 'Which one?' of this many: the very next line may answer it bare
  invAsked?: boolean; // the last 'Which one?' was inv's, so 'look 2' is the second of those
  sorting?: boolean; // which away it is: true = a typed 'inventory' keeping-sort
  stepText?: boolean; // stepped out via a TYPED barter/forge/inventory (text, no modal)
  habitAt: number;      // last time the body performed one of its own tells; a Session field and not a DO map, like lastAmbientAt, so it dies with the wanderer instead of outliving every session that ever connected
  habitLine?: string;   // the last tell it performed, so the same one never lands twice running
  quirkAt: number;      // and the same clock for a carried treasure acting out its past
  heardWalkers?: Map<string, number>; // whose load has been heard moving nearby, and when last (footsteps.ts; ephemeral, not persisted)
  loudSelfAt?: number; // last time we told the mover their own load made noise (throttle; ephemeral, not persisted)
  coldNoted?: boolean; // the cold was last told as on you (cough.noteCold; ephemeral)
  coldToldAt?: number; // last time we told a rester the cold was eating their rest (throttle; ephemeral, not persisted)
  ctxFoes?: string;   // ...and which creatures had somebody marked in it (chips.foesIn)
  ctxCombat: boolean; // the combat state the last chip set was drawn for (see syncCombatCtx)
  gateSmeltable?: boolean; // cached: enough scrap across pack+lockbox+vault to smelt a bar — gates the 'smelt' chip (refreshGateStock; sync chip builder can't load containers itself)
  gateCureName?: string;   // cached: chip-name of a curable raw meat somewhere across pack+lockbox+vault, so the 'cure' chip can be 'cure <meat>' (hangs on click); undefined = nothing raw to hang
  gateCookName?: string;   // ...and the same for the brazier: chip-name of a raw catch that would cook (COOK_RECIPES)
  seizedBy?: string; // DROWNER creature id that has hold of you — can't flee till you break free
  draggedRooms?: number; // FERRYMAN: how many rooms he has already hauled you along the rope this grip — a hard cap on the drag (a fair window, not a one-way ticket)
  warmUntil?: number; // ms epoch the keeper's soup keeps the cold off your rest until
  coughWaterUntil?: number; // ms epoch you are still coughing up the drowned's black water until (cough.ts; ephemeral)
  chillMs?: number; // how long you have been cold and wet with nothing to warm you (cough.ts; ephemeral)
  chilled?: boolean; // the chill has got into your chest: you cough until you warm up (cough.ts; ephemeral)
  waterTollAt?: number; // ms epoch of the last bite from standing water (the ford, the fen, the wood's marsh): it bites on its own clock, never the tick's (events.tickRain; ephemeral)
  wetUntil?: number; // ms epoch you are soaked until — rain or water put you there, a fire or the air takes you out (cough.ts; ephemeral)
  chillBiteAt?: number; // ms epoch the chill last took a point off you (cough.ts; ephemeral)
  litUntil?: number; // ms epoch a kindled light burns until; while now < this you carry light (sees dark rooms; a torch also wakes fire-fear). Reset on wake — a rekindle is cheap.
  litSource?: "torch" | "lantern" | "brand"; // what burns: a torch is an open flame (fire-fear), a lantern a tame one (light only, and the lantern stays in the pack), a brand an open flame in the WEAPON hand (2026-08-20)
  litRow?: string; // WHICH row is alight, when litSource is "brand" (2026-08-20): more than one burning weapon can ride in a pack now, so the burnout must spend the one actually lit and not the first brand it finds
  flameSaved?: string; // the flame last saved for this body (light.keepFlames): until|source|row, "" for none
  torchWarned?: boolean; // fired the one-time "burning low" warning for the current light
  // THE LAST SKY THIS PLAYER WAS TOLD ABOUT. Not state the world runs on — the
  // sky is derived fresh every time it is asked for — only a record of what has
  // been SENT, so the tick can notice the hour turning under someone standing
  // still and push them a frame. Undefined until the first status frame.
  artSky?: string;
  artDrake?: string; // the drake flight leg last sent (zone.drakeOverFor), so its passing re-sends the status
  artBow?: number; // the rainbow last sent, so its coming and going re-sends the status
  artNight?: number; // the last `nt` sent: a den's picture turns at nightfall even when the sky string does not
  artTownOut?: number; // the last `to` sent: Unthank's torches out in the rain or the wind (events.townOut)
  artHallFog?: number; // the last `hf` sent: the fog coming into or leaving the halls re-sends the picture
  artTorch?: number; // the last `torch` sent: someone else's light arriving or leaving turns the picture (zone.ts pictureLit)
  artGround?: number; // the last groundTurn drawn: the lake freezing or the bridge going up turns the picture (ground-now.ts)
  artLow?: number; // the last `lo` sent: fog at dawn and dusk turns with the low light even when the sky string stays "fog"
  ambKey?: string; // ...and the last soundscape (sound.ts), for the same reason
  pvpTarget?: string | null; // pubkey of the wanderer this one has steel out against (transient — a deploy ends the exchange, never the grudge)
  linkdeadUntil?: number; // ms epoch a mid-fight disconnect holds the body in the world until; unset = normally connected (or normally gone)
  hobbled?: boolean; // a leg wound: you can still flee, but only after limping clear (a set delay), cured by rest
  idleClosedAt?: number; // the idle sweep closed this socket at (B49): no close came back a minute on, it leaves anyway
  miredUntil?: number; // ms epoch the quicksand lets go of your leg (QUICKSAND_ROOMS); until then you cannot walk out
  limpingSince?: number; // ms epoch you started dragging your bad leg toward the exit; flee lands once HOBBLE_FLEE_MS passes
  markedUntil?: number; // MARKERS (the toll clerk): the road knows your face — earshot heeds you harder while this holds; scrubbed at a gate
  buying?: { wants: { itemId: string; cost: number }[]; paid: number; escrow: { row: string; from: string }[]; settling?: boolean }; // open cart at the keeper's hatch: wants = every thing named (duplicates allowed), paid against their summed cost; escrow = rows laid on the counter and where they live ('' pack | lockbox | vault) — nothing moves until he's square, then it all changes hands at once. settling = a settlement is mid-flight (the double-settle guard, 2026-08-20)
  dealId?: string; // pending player-to-player trade (trade.ts) — points into ZoneDO's `deals` map. Ephemeral: a DO wake never restores it (same as `buying`), and either side leaving, dying, or drawing steel cancels it for both
  born: number; // created_at, unix seconds — wanderer age on the sheet
  kills: number; // tallies cached from D1; recordKill/recordDeath keep the truth
  deaths: number;
  bossKills: number;
  accounts?: number; // full journal accounts finished (the legend board's fourth column)
  charted?: number;  // 1 once a surveyor's map they carried was walked to every room (the legend board's fifth)
  pvpKills: number;
  tokens: number;
  tokensAt: number; // ms of last refill
  nextThrowAt: number; // ms — one throw per round; the arm needs its follow-through
  visited: Set<string>; // rooms seen THIS session — a room you know shows brief, not the full prose again
  mapInk?: Map<string, Set<string>>; // per carried surveyor's copy (its journalId): rooms inked onto it — cache over map_ink, loaded on first touch
  studiedKey?: string;     // which books in hand the studied cache was read from (lore.journalKey)
  studiedTriedAt?: number; // when it was last re-read (throttles a retry after a D1 hiccup)
  studied?: Map<string, Set<string>>; // templateId -> the behaviours already written down across every carried journal (study.ts) — cache over journal_logs so the SYNC chip builder can hide a redundant `study` (sendCtx runs every combat round; it can't read D1). undefined = not hydrated yet, and the chip shows, same as before the cache existed
  lastAmbientAt: number; // ms of the last atmosphere line (rate-limits the dungeon's breathing)
  lastAmbientLine?: string; // the last one said — never said twice running, however small the pool
  pvpAt?: number; // ms this wanderer chose to fight other wanderers; 0/unset = out of it (players.pvp_at, mig 359)
  following?: string; // pubkey of the wanderer this one follows (follow.ts); ends on 'follow' alone or a step of your own
  aliases?: Map<string, string>; // the wanderer's own short words -> the command each stands for (players.aliases, aliases.ts)
  keeperTold: Map<string, number>; // template id -> how many lines of that keeper's story you have heard (persisted, players.keeper_told)
  keeperDueAt?: number; // ms the keeper gets round to saying his one line this visit; 0/unset = already said it, or you aren't behind a door
  lastFishAt?: number; // ms of the last fishing cast (a short patience between casts)
  lastActiveAt: number; // ms of the last real frame (or connect) — the tick's idle sweep sleeps sockets silent past IDLE_TIMEOUT_MS. Rides the socket attachment as `la` so a hibernation rebuild doesn't read a parked socket as fresh.
  wolvesHeld?: number; // how many exits the pack had taken last beat — so the CLOSING is announced, not just discovered
  toldAirborne?: boolean; // THE SUMMIT: you have already been told it is off the ground — said once, not every beat
  rainPhaseSeen?: string; // last rain phase this session was shown the violet line for — describeRoom plays catch-up on a phase it hasn't announced to THIS player yet (walked in after it started), never repeats one already shown
}

// A grudge: whose blood it remembers, and when — so time can wear it away.
export interface Grudge {
  pk: string; // pubkey it holds the grudge against
  at: number; // ms epoch it was last provoked (renewed each fresh offense)
}

// A creature is an animal, not a spawner: it has a body, an appetite, and a
// memory. When it dies it is gone; migration refills the world.
export interface Creature {
  id: string; // instance id (seed spawn id, or uuid for migrants)
  templateId: string;
  roomId: string;
  hp: number;
  hunger: number; // 0..100; above HUNGRY_AT it starts hunting for food
  fullSince?: number; // ms it reached full hunger and has not eaten since (hungerlog.ts: measured; starve.ts: six hours of it kills)
  caveUntil?: number; // a cave dweller (CAVE_DWELLERS): when it gives up this cave for another
  noticeAt?: number;  // a slow noticer (SLOW_TO_NOTICE): the beat it finally answers the fight
  mobbedAt?: number;  // a mobbed owl (MOBBED_OWLS): when the crows last found it
  hushedAt?: number;  // a noise cover (NOISE_COVER): when a hunter last shut it up
  crownedAt?: number; // the rat king: when it came, so its sickness can build (ratking.ts)
  grudges: Grudge[]; // who hurt it, and when — memory that fades with time
  nextWanderAt: number; // ms epoch
  target: string | null; // pubkey it is fighting
  curious?: string | null; // roomId it heard something from — going to look
  testing?: string;     // the lone wanderer a fed wolf is testing (ai.wolfTests)
  testFeints?: number;  // rushes pulled short so far
  testAt?: number;      // when the next rush comes
  testHp?: number;      // its hp when it last rushed: lower means you turned on it
  sportAt?: number;     // a fed fox's next chance to kill for nothing (SURPLUS_KILLERS)
  rangeBand?: string;   // a RANGER's chosen ground: the band the pack is working (ai.rangePack)
  rangeSince?: number;  // when the pack took that ground
  rangeAt?: number;     // when the pack next weighs the world again
  rangeScore?: number;  // what that ground scored when it was chosen (the census shows it)
  patrolIdx?: number; // position along a patrol route, if it keeps one
  phase?: number; // boss rage tier (0/1/2), climbs at hp thresholds
  stole?: string; // cutpurse: the item id it grabbed and ran with (dropped on death)
  carries?: string[]; // gear it visibly bears (worn/wielded at spawn, or scavenged) — spills on death
  traits?: string[]; // mob trait lottery: rolled at spawn (e.g. "runt") — behavior + look-line, not drops
  patientSpent?: boolean; // `patient` has landed its one heavy blow; the rest are ordinary (see MOB_PATIENT_MULT)
  stoleInvite?: string;
  stoleJournal?: string; // the snatched thing's instance identity: when `stole` is a journal, its journalId rides here so the pages survive the theft (spills instanced; bare `stole` was eating books — rome, 2026-07-18)
  fed?: number; // grave-hyena: corpses eaten; enough and it turns bold
  fedAt?: number; // corvid: last time a wanderer fed it — a full bird won't be fed again for a while (RAVEN_BARTER_WAIT_MS)
  rouseAt?: number; // dire-hyena guarding a meal: ms it commits to attacking — a wind-up you can flee or hit first
  wakeUntil?: number; // SENTINEL (the deep's hound): asleep until roused; awake (and barring the descent) while now < this
  surfaced?: boolean; // a deep-dweller the sim coughed up into the shallows; killing it drops the corpse-key (deep-heart)
  surfacedAt?: number; // ms epoch it surfaced; unkilled past SURFACED_STALE_MS it slinks back down (frees the next surfacing)
  nextBirthAt?: number; // brood-rat: ms epoch of its next birth
  stunned?: boolean; // a blunt blow rang it — skips its next action, then clears
  staggerUntil?: number; // ms epoch: its OWN swing went wide and left it off-balance — the player's next landed hit before this expires gets a class-keyed bonus (STAGGER_* consts), then this clears — one hit only
  bleedTicks?: number; // ticks of open wound left (armor-ignoring); refreshed by fast hits
  bleedDmg?: number; // damage the current wound bleeds each tick
  hidden?: boolean; // LURKER: unseen in the room until it strikes
  joinedOpenly?: boolean; // ...but this one walked into a fight in plain view, so the picture draws it (the strike stays hidden)
  rises?: number; // REVENANT: times it has already got back up (see RISE_LIMIT)
  home?: string; // its den: territory anchors here (backfilled for old saves)
  risen?: boolean; // corpse-wake: pulled up for the window only — drops where it stands when the window closes
  lastShedAt?: number; // HOARDER: ms epoch it last let a piece fall. Wall-clock, because the scoop runs on two beats (2s live tick / 30s slow clock) and a per-beat roll would shed 15x faster whenever a player stood within SIM_RADIUS
  eyeing?: string; // scavenger: the floor gear it has declared intent on (the nose-first telegraph)
  eyeingAt?: number; // ms epoch the snatch lands, if nobody comes back to interrupt
  cuddling?: string; // rat-kind: pubkey of the resting wanderer it has curled up against (cleared the moment they rise)
  mourned?: number[]; // grave-hyena: the `at` of every kin-corpse it has stood over, so two bodies never pull it back and forth (2026-12-06)
  murmuredAt?: number; // HOLLOW: last time it breathed a name into the dark (the cooldown anchor)
  gorged?: boolean; // this sleep began on a corpse it had just eaten — the only state that earns the bones line
  eatingOn?: "kill" | "carrion" | "scraps" | "graze"; // what the meal is, for the look
  eatingWhat?: string; // the template it is eating, when it is a body: named in the look, drawn under it (rome, 2026-11-08)
  eatingIn?: string;   // the room the meal is in: walk off it and the meal is over (rome, 2026-10-28)
  eatingSeen?: string;  // what the sprite was last told about eating, so a meal starting or ending redraws the room (ai.eatingShown; ephemeral)
  poseSeen?: string;    // the timed pose the sprite was last told (chips.timedPose), so blown or a flee running out redraws the room (ephemeral)
  eatSayAt?: number;    // when the room next reads a line of this meal (ai.mealWords; never worth a save)
  eatingUntil?: number; // a meal holds it over the food until then, and it reads as eating (study.ts EAT_SHOW_MS; ephemeral)
  asleep?: boolean; // warm blood only: dozing — skips its whole act loop; wakes to entry/noise rolls (the wakeListeners law), a blow, or its own clock
  sleepUntil?: number; // when the doze ends on its own
  thirstAt?: number; // hyenas: when the next watering run calls
  forageFrom?: number; // when it last went looking for scraps on the floor (see FORAGE_FIND_MS)
  huntRestUntil?: number; // blown after a rush that missed (see HUNT_SUCCESS)
  rivalRestUntil?: number; // just fought one of its own kind for the room (RIVAL_REST_MS)
  refusedWater?: string; // a water it came to, smelled, and would not drink (clues.ts) - it goes elsewhere next time
  ring?: boolean;        // carries a great ring of keys, and jingles (keys.ts)
  ringRolled?: boolean;  // ...decided once, the first time it mattered
  wateringTo?: string; // hyenas: the water room it's padding toward (wander steers by roomDist)
  walkingTo?: string;  // this thing is GOING somewhere far off: every wander step closes the distance (roomDist), and it stops when it arrives. The watering run's wire, generalised — a hyena walks to water, a carrier walks a road, and whatever the Crossing puts on the water will walk it too.
  avoids?: { roomId: string; until: number }[]; // place-fear: rooms this one steers around (a rat's bad memory, a thief's warning)
  calledTo?: string; // call-bus guard: it was SUMMONED here — it never calls from this room (a call must never trigger a call)
  marching?: string; // the crab migration: the shore it came up out of, and walks back to when the march turns (events.ts tickCrabs)
  leavesAt?: number; // TRANSIENT creatures have somewhere else to be: the ms they walk off the map for good (the chainman)
  fled?: number;        // rooms run in the CURRENT rout — reset when it gets clean away
  fledAt?: number;      // when it last ran a room of it: the picture shows flight only just after (FLEE_SHOWN_MS)
  windAt?: number;      // how many it had in it this time (FLEE_WIND_MIN..MAX, rolled when the rout starts)
  windedUntil?: number; // ms until it has its breath back; until then it will not run, whatever it is
  lastBlowAt?: number;  // styles.ts: when it last landed a blow (a charger charges from a standstill; a heavy rests back to fresh)
  blownUntil?: number;  // styles.ts: a charger spent by its charge; takes extra until then
  dazedUntil?: number;  // styles.ts: rung by a blow, and still swaying from it: the picture and the words only, it has lost its one turn already
  exertion?: CreatureEffort; // durable species-specific effort and recovery clock
  fatigue?: number;     // legacy save field, no longer used for combat
  leads?: boolean;      // styles.ts: the lead animal of the pack fighting in this room
  openUntil?: number;   // styles.ts: a striker committed by its bite; your next swing can't miss it
  dropping?: boolean;   // styles.ts: a lurker coming back out of the dark this round
  brokeOff?: boolean;   // cave.ts: a cat that broke off a fight that turned, until it is whole again
  dragTo?: string;      // cave.ts: the cave room it is dragging its kill down to...
  dragMeal?: number;    // ...and what that kill is worth to it when it gets there
  holdRounds?: number;  // cave.ts: blows landed while its bite has hold of you
  calledAt?: number;    // cave.ts: when a digger last called
  shutHp?: number;      // cave.ts: the lamp-man's health when he shuttered his lamp (once a fight)
  snuffedFor?: string[]; // cave.ts: whose light the lamp-man has put out this fight (once each)
  workingAt?: string; // cave.ts: the face a digger is working (mines)
  strikeAt?: number;  // ...and when its pick next goes into the rock
  strapTried?: string[]; // a thief: whose strapped pack it has already tried this fight (once each; cleared when it has no target)
  backAt?: number;      // cave.ts: when the shuttered lamp-man comes back out of the dark...
  backFor?: string;     // ...and the pubkey he comes back for
  outOfDark?: boolean;  // ...and, back, his next blow is the one out of the dark
  nipAt?: number;       // cave.ts: a bat in flight, when it last went at somebody in its way
  flying?: "out" | "home"; // cave.ts: a bat on the dusk flight out, or the dawn flight home
  folkStance?: "guarded" | "reckless"; // styles.ts: how a person is fighting now (unset = steady)
  turnHp?: number;      // styles.ts: its health at the start of its last turn, so a bird knows it was hit since
  waitsOn?: string;     // a waiting vulture (ai.vulturesWait): the pubkey of the hurt wanderer it is following
  waitSettled?: boolean; // ...and whether it has come down beside them yet
  turned?: boolean;     // styles.ts: a wounded boar that has already turned on you
  bluffing?: string;    // styles.ts: the bear's warning rush, at this pubkey...
  bluffUntil?: number;  // ...until it decides
  bluffHp?: number;     // ...and its health when it began (struck since = a fight)
  bluffedAt?: number;   // ...and when it last bluffed (the next one within BLUFF_REARM_MS is real)
  stalks?: string;      // styles.ts: a cat following this pubkey a room behind
  chase?: { mob?: string; pubkey?: string; left: number; at: number; since: number; to?: string }; // chase.ts: what it is running after, rooms left, when it next comes through
  stalkSince?: number;
  menDown?: number;   // the Bridge-Holder: how many of his men have fallen in front of him (tollmen.ts)
  standHp?: number;   // a hookman: his health when he last chose whether to stand (tollmen.ts)
  town?: import("./goodleave").Town; // the people of Godleave: what each is about (goodleave.ts)
  wild?: import("./places-life").Wild; // the hunting forest and the downs: what each is about (wild-places.ts)
  gaze?: string;      // the wanderer a gaze-hound is circling (gaze.ts)
  gazeSince?: number; // since when
  gazeAt?: number;    // when it next shows itself doing it
  skyHits?: number;     // styles.ts: throws that have landed on this bird while it was up
  groundedUntil?: number; // ...and, knocked out of the air, when it can fly again
  boltAt?: number;      // a chased runner's next bolt: each room already given up pushes this out by BOLT_TIRE_MS, so the rout visibly slows before it ends
  huntFor?: string;     // the room it is walking to because its own ground has nothing left to eat (ai.huntGround)
  forageFor?: string; // a bear's walk to its own feeding ground (ai.forageErrand)
  forageAt?: number;  // when that answer is worth asking again
  manKnown?: boolean; // it has killed one of us: known, and its country's board posts a hunt for it (jobs.manHunts)
  manHunter?: number;  // a man-hunter (manhunter.ts): when it was born to it or learned it. Kept until it dies
  manHunting?: string; // ...the nomad it is walking toward right now (manhunter.seek)
  group?: string;     // the group it lives in (groups.ts); shares that group's home
  lone?: boolean;     // a group line's animal that goes alone, by chance or as the last of its group
  drivenOff?: number; // how many times a pack has run this small hunter off (groups.holdGround)
  moveAt?: number;    // a lone mountain animal: when it gives up this home (groups.ts)
  kept?: boolean;     // ...it has had its one extra game day for being well fed
  leanSince?: number; // a lone mountain animal: hungry since this moment (groups.ts)
  leanMovedAt?: number; // ...and when hunger last moved it, so it gives new ground a game day
  roundFor?: string;  // the feeding ground a herd animal is out on this hour (herds.roundGround)
  roundAt?: number;   // when that answer is worth asking again
  huntAt?: number;      // ms until that errand is worth recomputing (HUNT_RECHECK_MS)
  arc?: boolean;        // put down by an event arc and taken back by it (events.ts hatch): never in a living region's groups (2026-11-17)
  drift?: number;       // rooms walked on a WALKABOUT — set = unmoored, no territory (ai.beginDrift)
  driftFrom?: string;   // the ground it set out from: what it walks away from, and what it returns to if it finds nothing
  holding?: string;  // creature id this predator has by the throat (a kill in progress, one room, no pursuit)
  heldBy?: string;   // ...and the other end of that grip
  covets?: string;      // rag-and-bone: pubkey of the wanderer whose kit he has fixed on
  covetUntil?: number;  // ...and when he loses interest
  singUntil?: number; // ms the marrow-cantor's note runs to; the hollow in earshot hold until it stops
  danceUntil?: number; // ms the summer dance runs to; the household on the summer ground holds the circle until it ends
  heldUntil?: number; // ms a hollow thing stands frozen to that note (cleared early only by the singer dying — then it just... stays)
  repositionAt?: number; // lurkers: next time it re-reads the traffic and shifts its ambush
  followAt?: number; // a follower near the white roe: its next step toward whoever it is following (whiteroe.ts)
  breathAt?: number;      // THE SUMMIT: ms the drawn breath lands. Set = the room has been told and the clock is running (ai.drakeBeat)
  nextBreathAt?: number;  // ...and the soonest it may draw another
  airborneUntil?: number; // THE SUMMIT: ms it is off the ground. Nothing swung can reach it while this holds; a thrown weapon still can
  nextAirAt?: number;     // ...and the soonest it may go up again
  // THE PASSAGE (ai.drakePassage). The air ABOVE is a fight; this is the air
  // ACROSS — the summit's animal off its mountain entirely, hunting the world.
  flightTo?: string;      // a mountain bird in the air: the room it comes down in (flight.ts)
  awayUntil?: number;     // ...down at a meal, away from home: when it gives up and flies back
  breakRolled?: boolean; // a drake down afield has had its one roll to break off a fight hurt (ai.drakeBreaksOff)
  drakeLog?: Array<[number, string]>; // a drake's last moves, newest last, for the census (ai.drakeNote)
  awayAt?: string;
  meal?: { owed: number; from: number; to: number; body?: { roomId: string; prey?: string; label?: string; meat: number; key?: string; id?: string } }; // a meal being eaten down (ai.ate/digest)        // ...and where it came down: it walks the ground round it while it is down
  flightRestUntil?: number; // ...it came home hungry: no new flight before this
  aloft?: number;      // ms it comes back down. While this is set the creature is OFF THE MAP: creaturesInRoom skips it, so no room holds it and nothing can reach it
  flightPlan?: string[]; // the bands it crosses, out and home again (the route is a line because the world is one)
  flightIdx?: number;    // how far along that line it is
  flightAt?: number;     // ms of its next leg
  prey?: string;         // what it took, riding home in its jaws (the display name, for the lines and the trace)
  homeward?: boolean;    // the summit's animal flying home after its time on the ground where it killed (ai.drakePassage)
  nextHuntAt?: number;   // ...and the soonest it will set out again, hungry or not: an animal that just crossed a world rests before it does it twice (DRAKE_HUNT_WAIT_MS)
  hurtBy?: string[]; // BOSSES only: every pubkey whose blow drew blood — when the boss falls, all of them share the horror on their sheet (assist credit; the kill itself stays the killer's). Forgotten once it has healed to full (quiet.wholeAgain)
}

export interface Regrow {
  itemId: string;
  roomId: string;
  at: number;
}

// What a room remembers. `label` names the fallen (blood), `words` are a
// carving's text plus its author.
export interface Trace {
  // "blood" is a death's pooled stain; "drip" is the walking kind — a thing
  // (player or creature) that crossed this room with an open wound. The drip
  // is the huntable trail: scavengers drift toward it, and so can you.
  kind: "blood" | "drip" | "remains" | "scraps" | "rest" | "passage" | "carve" | "track" | "den" | "graze" | "lie";
  // A death that nothing caused: the murrain's (conditions.ts), or hunger's
  // (starve.ts). It reads as a
  // body with no mark on it rather than a kill.
  sick?: boolean;
  // Prints left in mud rather than snow (clues.leaveTracks).
  on?: "mud";
  keened?: boolean; // a grave-hyena has already keened over this body: the next only stands its vigil (ai.mourns)
  prey?: string;    // a predator's kill: what it was (the crows read its size, and that it was eaten where it fell)
  meat?: number;    // what is left on a body small feeders have been at, in the dead thing's hit points (ai.scavengerFeeds)
  ateAsKiller?: string[]; // who ate off it as its killer (ai.eatsOffKill): they and their packs leave the scavengers' share (KILL_LEFT_SHARE)
  eatenTill?: number; // when the last meal on a body picked clean is done; it leaves the floor after (zone.pruneTraces)
  // A track's heading: which way the thing that made it went (clues.ts).
  dir?: string;
  at: number;
  label?: string;
  // WHICH CREATURE'S BODY THIS IS. `label` is its name, for prose; this is its
  // template, so the picture can lay the right animal on the ground. Optional
  // because traces written before this shipped have no id, and a body nobody
  // can identify is simply not painted.
  id?: string;
  words?: string;
  traits?: string[]; // the dead thing's own marks (mob trait lottery), kept on its body for the keeper's read
}

// A room event mid-arc (events.ts): which phase the sky is in, and when it
// turns. phase "idle" means the next telegraph fires at `until`.
export interface EventState {
  phase: "idle" | "telegraph" | "active" | "aftermath";
  until: number; // ms epoch this phase ends
  data?: string; // event-specific payload (the keeper's want: which item he's asking after)
  where?: string; // THE FEVER: the room its rat came up out of, where a graves has several (FEVER_GRAVES rises)
  bands?: string[]; // WEATHER ONLY: the grounds it is over right now (none = the old all-over weather)
  since?: Record<string, number>; // RAIN: when it reached each ground, for how long the ground stays wet after
  moveAt?: number; // STORM: when it next rolls to drift onto the raining ground next door
  onAt?: number; // THE FEVER: when it settled, for its cough building up
  liftedAt?: number; // THE FEVER: when it lifted, for its cough fading out
}

export interface RotEntry {
  itemId: string;
  roomId: string;
  at: number; // when it goes foul
  // "rot" (the default, undefined on legacy saves): food spoils, leaves scraps.
  // "crumble": a stray loose-rock lost to the rubble — no scraps, no scavenger
  // lure, just gone. Same timer machinery, different ending.
  // "sodden": a torch left on wet stone off its spawn floors — the damp takes
  // the pitch and it's rag and sludge. No scraps, no lure, gone like the rock.
  // "wilt": a growing PHYSIC (cut bloodwort, linen strips) hauled off its damp
  // spawn floor — it dries out / molders fast. No scraps, no lure, just spent.
  // "cure": the rot clock run BACKWARD — raw meat hung in the smokehouse racks,
  // which on this timer doesn't spoil but PRESERVES: the floor item is swapped
  // for its keeping form (CURE_RECIPES). The one timer that ends in something better.
  // "gatecure": the SAFE gate-smokehouse cure — same preserve timer, but `roomId`
  // holds the PUBKEY (not a room), it never resolves onto a floor (the sweep skips
  // it), and it's collected lazily when the owner is next at the gate. Slower than
  // the deep racks (GATE_CURE_MS), the price of it being unlift-able.
  // "dencure": the same, on the smoke rack over a den's hearth (mig 327); taken
  // down only by a 'cure' in that den.
  kind?: "rot" | "crumble" | "sodden" | "wilt" | "cure" | "gatecure" | "dencure";
}

// A carryable on the floor that can't be reduced to a bare template id — it
// holds instance state that must survive the drop. Today: journals (journalId).
export interface GroundInstance {
  pay?: 1; // job spill
  itemId: string;
  journalId?: string;
  inviteCode?: string;
  rotAt?: number; // a crude map on the floor goes to pulp at this time (maprot.ts)
}

// Everything the world needs to keep existing while nobody watches.
export interface SimState {
  gateDelivery?: string; // receipt committed atomically with the floor
  deathsOwed?: import("./settle").DeathReceipt[]; // final kills saved with their debts, not yet paid in full (settle.ts)
  theftsOwed?: import("./settle").TheftReceipt[]; // pack rows a thief holds that D1 has not yet let go of (settle.ts)
  giftsOwed?: import("./settle").GiftReceipt[]; // things the world gave up to somebody, not yet written in their pack (settle.ts)
  savedAt: number;
  creaturesAt?: Record<string, number>; // creature shard -> ms its blob last landed: the hunger a restart must still charge (B50)
  creatures: Creature[];
  ground: Record<string, string[]>;
  groundInstances?: Record<string, GroundInstance[]>; // instanced items on the floor (journals: they carry their pages)
  regrow: Regrow[];
  roamRocks?: string[]; // LEGACY, read once on load and folded into roamedGround: rooms holding a wandering fortress rock, from when the rock was the only thing that moved
  roamedGround?: string[]; // "itemId@roomId" for every wandered floor thing — it has no spawn row where it lies, so this is what stops the decay sweep taking it for litter
  finds?: string[]; // "itemId@roomId" for each rare or epic find lying out (finds.ts); every one is in roamedGround too
  ownUntil?: Record<string, number>; // "itemId@roomId" -> when a piece the world laid has rusted away
  nextFindAt?: number; // when the empty find places are next checked
  altarHearts?: string[]; // pubkeys whose still-cold heart the shrine is keeping — one promise per wanderer, cold until they come for it
  gibbetCut?: boolean; // the hanged man is down and stays down — see ZoneDO.gibbetCut for why this is persisted and not per-wake
  arrivals: Record<string, number>; // templateId -> ms when a migrant arrives
  conditions?: Record<string, { kind: "boom" | "murrain" | "hunted" | "thick"; line?: string; since: number }>; // region -> what is going on there (conditions.ts)
  condTrack?: Record<string, number>; // the conditions' clocks: recent kills, full-since, rest-until
  herds?: Record<string, number>; // "line@region" -> part of a body owed, and "_at" -> the herds' clock (herds.ts)
  groups?: import("./groups").GroupsState; // the mountain's groups and the ground they lost (groups.ts)
  openDoors: string[]; // "roomId:dir" unlocked for everyone, until the boss returns
  doorCloseAt?: Record<string, number>; // "roomId:dir" -> ms epoch a timed door re-seals (the deep door: a heart buys a window, not a thoroughfare)
  fenceOut?: Record<string, number>;
  glut?: Record<string, number>; // "shop:itemId" -> that region keeper's stack of it (gate.glutMult)
  nextGlutAt?: number; // when he next moves some of it on
  fenceMats?: Record<string, { n: number; at: number }>; // the keeper's materials as last counted (mig 328)
  bloodOn?: Record<string, number[]>; // pubkey -> kill timestamps; the evidence walks around on the murderer // itemId -> ms the keeper restocks it (bare shelves — the market has other customers)
  nextStoneAt?: number; // ms the world next mints a hammerstone into a random haunt (no farmable spot)
  nextBrandAt?: number; // ms the world next rolls a longbrand into fire-keeping country (the rare torch, same law)
  nextSmokeTorchAt?: number; // ms the world next rolls a plain torch into the smokehouse (dice, capped at one — a find, not a refill)
  nextCarrionAt?: number; // ms the world next rolls a carcass into a random deep room (dice — feeds the pale hunters, one body at a time)
  traces: Record<string, Trace[]>;
  rot: RotEntry[];
  placedSpawns?: string[]; // "itemId@roomId" ground spawns already laid down once
  seededDens?: string[]; // mob_spawn ids already populated once — so a migration's new dens fill on load instead of trickling in on the migration clock
  groundCond?: Record<string, number>; // "itemId@roomId" -> condition of gear on the floor, so wear survives drop/pickup
  groundTorch?: Record<string, number>; // roomId -> ms epoch a torch burning on the floor lasts until (a dropped/fallen flame lighting the room for all in it)
  campfires?: Record<string, number>; // roomId -> ms epoch a campfire burns until (campfire.ts)
  groundLore?: Record<string, string>; // "itemId@roomId" -> lore_id of engraved gear on the floor, so the mark survives too (077)
  groundRolled?: Record<string, string>; // "itemId@roomId" -> rolled_traits of lottery gear on the floor, so the roll survives a drop/pickup (099)
  groundStack?: Record<string, { c?: number; l?: string; r?: string; h?: number }[]>; // "itemId@roomId" -> stamps of the copies under the top one (floorstamp.ts, B26)
  groundHeart?: Record<string, number>; // "itemId@roomId" -> a dropped heart's acquired_at, so the floor can't wash its rot off
  inGatehouse?: string[]; // pubkeys standing INSIDE — a dropped socket must not throw you out the door
  inDen?: [string, string][]; // pubkey -> the holder whose den they stepped into (mig 172); a dropped socket must not put you out on the street
  walked?: Record<string, string[]>;    // rooms each player has been SEEN to stand in — what 'carve' may set down. Kept in the world's state, not on the session: buildSession runs on every reconnect and every DO rebuild, and a hibernating DO is not an event a player can see or avoid.
  trail?: Record<string, string[]>; // PER PUBKEY: rooms stood in since the last gatehouse (trail.ts); rides the player walk row
  wallMarks?: Record<string, string[]>; // gatehouse wall chart, PER PUBKEY: your own chalk, your own chart. (Was a shared string[]; a legacy array is dropped on load — it has no author recorded, so it cannot be attributed to anyone.)
  board?: { name: string; words: string; at: number }[]; // the gatehouse board, oldest first — the one thing said here that outlives the saying
  stoneNames?: Record<string, { name: string; at: number }[]>; // milestone roomId -> the register cut into it, oldest first (the road's record of who walked it)
  cacheSpent?: Record<string, number>; // cacheId -> ms epoch it re-locks/refills
  cacheRoom?: Record<string, string>; // cacheId -> its CURRENT room (roaming chests relocate on refill; unset = place on first access)
  nextSurfaceAt?: number; // ms epoch the deep next surfaces a dweller (corpse-key minting; only while the deep door is sealed)
  events?: Record<string, EventState>; // room events mid-arc (rain and its kin) — the sky survives hibernation
  fishStock?: Record<string, { left: number; at: number; by?: string }>; // per-water catch budget: what's left, and when a fished-out pool forgets (survives deploys — no free refill)
  nextChainmanAt?: number; // ms the world next rolls whether the chainman turns up somewhere
  works?: Record<string, number>; // gate roomId -> ms epoch its door reopens (the gatehouse shut for works; the gate ROOM is untouched)
  nextWorksAt?: number; // ms epoch the world next considers shutting a gatehouse
  gateWear?: Record<string, [import("./zone-data").WorksWear, number]>; // gate -> the last bad weather that hit it, and when (works.watchWeather)
  snowLow?: Record<string, number>; // each lower ground's snow, as snowUntil is the mountain's
  snowUntil?: number; // ms the mountain's snow lasts to (the season outlasts the cold that made it; 0 = no snow)
  nests?: Record<string, string[]>; // corvid nests: nest roomId -> gear the raven carried home (ABSTRACT — off the floor, visible only through feeding/raiding the nest itself)
  country?: import("./country").Country; // what players have made of the places they can change (country.ts)
  jobBoards?: Record<string, import("./jobs").Board>; // pubkey -> that wanderer's own board and when it turns over (jobs.ts)
  legacyCargoChecked?: boolean;
  jobsTaken?: Record<string, import("./jobs").TakenJob>; // the keeper's note (its journalId) -> the job written on it
  nextFenceChurnAt?: number; // ms the hatch's shelf next churns (persisted since 2026-08-20 — a module-level clock reset on every eviction, so a busy market's rotation could be deferred forever)
  keeperBowl?: string[]; // the bones: trophies the keeper has won off people at the gatehouse bench, and what he can put up against a stake (dice.ts)
}
