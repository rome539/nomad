import { move as movePhase, type SlowFrame } from "./slowlog";
import { noneToLift } from "./farm-work";
import { healCreature } from "./creature-health";
import * as grass from "./grass";
import * as finds from "./finds";
import * as beasts from "./beasts";
import * as gaze from "./gaze";
import * as tollmen from "./tollmen";
import * as goodleave from "./goodleave";
import * as wildPlaces from "./wild-places";
import * as chronicle from "./chronicle";
import { hpLabel } from "./util";
import * as exhaustion from "./exhaustion";
import { SIG, SIG_WALK_MULT, notOut } from "./legendary";
// The player's verbs, out of the spine. zone.ts keeps dispatch, transport, and
// the tick/combat loop; everything a wanderer TYPES that isn't starting a fight
// lands here (attack/throw stay with the spine — they're where fights begin).
// Same shape as gate.ts: free functions taking the ZoneDO.
import type { ZoneDO } from "./zone";
import type { Session, Stance, GroundInstance, Creature, Trace } from "./zone-types";
import type { CarriedItem, ItemTemplate } from "./world";
import { BEAST_PATH_KEY, type Region } from "./world";
import { wordsOf, restsAs, LAKE_FISH, LAKE_MISS, LAKE_CHAR_ODDS } from "./north-places";
import * as paths from "./paths";
import * as ways from "./ways";
import * as clues from "./clues";
import * as keys from "./keys";
import * as jobs from "./jobs";
import * as invites from "./invites";
import * as inspect from "./inspect";
import { wearClause } from "./inspect";
import { loadContainer } from "./containers";
import * as smokes from "./smokes";
import { loadHeld, many } from "./stacks";
import {
  equipCarried, setItemInviteCode, setEquipped, setStance, removeItemRow, insertLoot, setItemJournalId,
  journalCount, mapInkCount, renamePlayer, itemAcquiredAt, savePlayer, voidMint,
  loadLeaderboard, leaderboardRank, playerFoodHeal,
  setItemLoreId, setItemFuel, deedsBump, trait, hasTrait, rolledOf,
} from "./world";
import { cap, dirPhrase, nameMatches, rollGearCondition, heartWord, foodWord, foodState, isNight, isFullMoon, isBloodMoon, eclipsePhase, parseOrdinal } from "./zone-util";
import { chance, randInt, uuid, pick } from "./rng";
import { DIRECTIONS } from "./parser";
import * as ai from "./ai";
import * as cave from "./cave";
import * as caveShift from "./cave-shift";
import * as cavework from "./cavework";
import * as beats from "./beats";
import * as wildTraits from "./wild-traits";
import * as light from "./light";
import * as settle from "./settle";
import * as floorstamp from "./floorstamp";
import * as events from "./events";
import * as follow from "./follow";
import { hearsWalker } from "./footsteps";
import * as pvp from "./pvp";
import * as lore from "./lore";
import * as conditions from "./conditions";
import * as den from "./den";
import * as carving from "./carving";
import * as campfire from "./campfire";
import { isWet, soak } from "./cough";
import * as detail from "./detail";
import { bodyRefs } from "./chips";
import * as cough from "./cough";
import * as study from "./study";
import * as wanderer from "./wanderer";
import * as unthank from "./unthank";
import * as cutter from "./letter-cutter";
import * as posters from "./market-posters";
import * as drover from "./drover";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as styles from "./styles";
import { JOB_NOTE,
  SURFACE_BANDS, SKY_ROOFED, SKY_UNDER, OUTDOOR_ROOMS,
  POSES, poseAtRoom, COURTESIES, WAVE_ARMED, WHISTLE_WAKE, WIND_TELLS,
  GREET_ANSWER, GREET_WRONG, GREET_SILENCE, GREET_THIEF, KEEN_HOLLOW_JOIN,
  DANCE_JOIN_SELF, DANCE_JOIN_ROOM, DANCE_ALONE, DANCE_ALONE_ROOM,
  KEEN_FALLEN_SELF, KEEN_FALLEN_ROOM, KEEN_OWN_SELF, KEEN_OWN_ROOM,
  KEEN_DEAD_SELF, KEEN_DEAD_ROOM, KEEN_EMPTY_SELF, KEEN_EMPTY_ROOM,
  SING_SONG_SELF, SING_SONG_ROOM, SING_SELF, SING_ROOM,
  REST,
  PACK_CAP, LOCKBOX_CAP, VAULT_CAP, SEIZE_BREAK_ODDS, SLICK_BREAK_BONUS, MOB_WEAKGRIP_MULT, GEAR_WORN_AT, GEAR_FAILING_AT,
  PARTING_PER_WEIGHT, PARTING_CAP, NOISE_FLOOR, NOISE_PER_WEIGHT, NOISE_CAP, LOUD_SELF_COOLDOWN_MS, ARMOR_PLATE_KG, ENTRY_STEALTH_MIN, DODGE_ZERO_AT, FISHING_ROOMS, REFLECTING_ROOMS, FISHING_SURFACE, FISHING_BECK, FISHING_CROSSING, CROSSING_TRAPS, SEA_EEL_ODDS, CROSSING_TRAP_EEL, BECK_EEL_ODDS, TRAP_EEL_ODDS, FISH_ODDS, PALE_EEL_ODDS, FISH_COOLDOWN_MS,
  RAIN_BITE_MULT, SNOW_LOAD_KG, LAMPREY_ODDS, EEL_SURFACE_ODDS, JUNK_SNAG_ODDS, FISH_POOL_CATCHES, FISH_POOL_REST_MS, EEL_RUN_FISH_MULT, EEL_RUN_FLOOD_MULT, SNOW_NOISE_MULT,
  FOUL_KEY_ODDS, FOUL_TIN_ODDS, RIDDLE_DOOR_KEY, MOON_DOOR_KEY, TIDE_DOOR_KEY, BELL_DOOR_KEY, RIDDLE_ROTATE_MS, RIDDLES, RIDDLE_ASK, RIDDLE_OPEN_LINE, RIDDLE_WRONG, RIDDLE_MOCK, RIDDLE_MOCK_AFTER, RIDDLE_WINDOW_MS,
  tideSiltLine, RING_CD_MS,
  DREAM_ODDS, DREAMS,
  WRECK_DIVE_ROOMS, WRECK_DIVE_CATCHES, WRECK_DIVE_REST_MS, WRECK_LOOT,
  WELL_ROOMS, SPRING_ROOMS, KNEEL_ROOMS, VANTAGE_ROOMS, LANDMARKS, LANDMARK_NEAR, LANDMARK_MID, OUTDOOR_REGIONS, CROW_ROOST, BEAM_ROOM, BEAM_FALL_ODDS, BEAM_FALL_DMG, FISHING_DITCH, DITCH_EEL_ODDS, YEW_ROOM, YEW_CAP,
  CARVE_MAX_LEN, HOBBLE_FLEE_MS, DEEP_HEART, HEART_FRESH_SEC, DEEP_DOOR_OPEN_MS, DEEP_DOOR_KEY, DEEP_ROOMS, SENTINELS, HOUND_WAKE_MS, HOUND_HEADS, TREASURY_DOORS, TORCH_ITEM, ALTAR_ROOMS,
  ARMOR_K, STANCE, WAKE_ENTER, WAKE_EXIT, PLAYER_DMG_MIN, PLAYER_DMG_MAX, REGROW_MIN_MS, REGROW_MAX_MS, ROT_MS,
  BURNER_NOD_ODDS, BURNER_NODS, DEAD_STOCK, CARRION_ROOMS, STOCK_REGROW_MIN_MS, STOCK_REGROW_MAX_MS, GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS, RELIABLE_GEAR, DICE_REGROW,
  RAVEN_SCOOPERS, RAVEN_BARTER_ODDS, RAVEN_BARTER_WAIT_MS,
  WARREN_SUMP, DROWNERS, HOLLOW, THIEVES, LURKERS, STILL_SOUNDS, DIR_ORDER, LIGHTS_ROOMS, KIT_TELLS, SHIELD_DRAG_FREE, SHIELD_DRAG_PER_BLOCK, REFLECTION_LIE_ODDS, CIGARETTES, FOOD_KEEPS, NATURAL_KEEPS, FOOD_SPOIL_HEAL_MULT, FEVER_MEND_MULT, DETAILED_MAP, JOB_CARRIED, FEN_ROOMS, FEN_CARRY_CAP,
  JOURNAL_ITEM,
  SMOKEHOUSE_ROOM, SMOKEHOUSE_ROOMS, CURE_MS, GATE_CURE_MS, CURE_RECIPES, TORCH_BURN_MS, COOK_RECIPES,
  MILESTONES,
  groundWord, carveMedium, footfall, HEARD_EMPTY,
  LANTERN_ITEM, LANTERN_FAT_MS, SLOT_WORD, isLantern, lumpMs,
  RANGERS, HUNGRY_AT, PATROLS, patrolRoute, SUMMIT_BOSSES,
  HARMONICA_ID, HARMONICA_TUNES, HARMONICA_WAKE, DROVER_HARMONICA_ID, DROVER_TUNES, CHRISTMAS_TUNES, CHRISTMAS_TUNE_ODDS,
  STEEL_FIGHTERS, isMetal,
  ECLIPSE_FAR,
} from "./zone-data";
import * as gateWorks from "./works";
import { gatehouseFeed, inStock, throughTheDoor, worksBar, boxToHand, benchStore } from "./gate";

// The old word. Nothing happens — but the dungeon heard you ask.
export function cmdXyzzy(z: ZoneDO, session: Session): void {
  if (session.roomId === "the-four-ways") {
    return z.send(session, "The word comes back down three passages. Out of the fourth comes a very old voice. “Try the other one.”");
  }
  z.send(session, "You mouth the old word into the dark. Nothing happens. Something, somewhere, declines to be impressed.");
}

// Light one from the tin. No stat, no cure — a moment's calm that costs you:
// the smell rides the draft into the next room, and the dark leans in to look.
// (What the tin is really worth is never said here. That's for the finding.)
export async function cmdSmoke(z: ZoneDO, session: Session, arg = ""): Promise<void> {
  // "smoke <meat>" is the natural way to reach for the racks — in the smokehouse,
  // smoking a raw haunch means CURING it, not lighting a cigarette. Delegate —
  // awaited (2026-08-20): the fire-and-forget call escaped the handler's own
  // error path, so a mid-cure D1 failure surfaced as an unhandled rejection.
  if (arg && SMOKEHOUSE_ROOMS.has(session.roomId)) {
    const c = z.findCarried(session, arg);
    if (c && CURE_RECIPES[c.itemId]) return cmdCure(z, session, arg);
  }
  // The lockbox rides with you, so a tin kept in it is still at hand; the vault
  // stays behind at the gate and is not.
  if (!await smokes.hasOne(z, session)) {
    return z.send(session, "You pat yourself down for a smoke and come up with nothing but lint.");
  }
  z.send(session, "You work one loose and light it. The first drag steadies your hands; for a breath, the dungeon is just a room you happen to be in.", "gain");
  const line = `${session.name} lights a cigarette; the ember flares, then settles to a slow red eye.`;
  // Behind the door the ember is just company: the gatehouse hears it, but the
  // wire and the dark do not — the smell can't drift through the door, and no
  // creature is coming for you in the sanctuary. Out in the world it's a deed
  // AND a tell: the room sees it, the arena feed carries it, the dark leans in.
  if (z.outOfWorld(session)) {
    gatehouseFeed(z, line, session.pubkey);
    return;
  }
  z.actorFeed(session, session.roomId, line);
  z.roomSound(session.roomId, "A thread of tobacco smoke drifts in {dir}.");
  z.creatureNoise(session.roomId); // a lit ember and a smell — the dark notices
  smokes.smelled(z, session); // ...and so does the town
}

// The smokehouse racks. Feed the cold fire a torch and hang raw meat: it cures
// on the rot clock run backward (CURE_MS) into its keeping form — heals more,
// never spoils. It hangs on a SHARED floor while it works, raw and reeking, so
// the wager is real: come back before a scavenger or another delver lifts it.
// rome (2026-07-17): "a path to making preserved food." This is the path.
// The SAFE gate smokehouse: hang raw meat on your OWN racks (instanced behind the
// door — nothing can lift it), no torch (the gate keeps its hearth), and it cures
// over GATE_CURE_MS even while you're away. Slower than the deep racks — their only
// edge is speed. Collected LAZILY: any joint whose timer has run drops into your
// pack the moment you read the racks back at the gate. Gate-cures ride in z.rot
// (kind "gatecure", roomId = your pubkey) for free persistence; the floor sweep
// skips them, so they wait for your hand however long you're gone.
async function cureAtGate(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  const now = Date.now();
  // First, take down anything that cured through while you were away (as pack allows).
  let collected = 0;
  for (const r of z.rot.filter((r) => r.kind === "gatecure" && r.roomId === session.pubkey && r.at <= now)) {
    const out = CURE_RECIPES[r.itemId] ?? "smoked-haunch";
    if (!z.packRoom(session, out)) continue; // no room — leave it hanging, safe, for when you make space
    const id = uuid();
    await insertLoot(z.env.DB, id, session.pubkey, out, null);
    session.items.push({ rowId: id, itemId: out, serial: null, equipped: false, condition: 100 });
    z.rot.splice(z.rot.indexOf(r), 1);
    collected++;
  }
  const got = collected ? `You take ${collected === 1 ? "a cured piece" : collected + " cured pieces"} down off the gate-racks — gone black and hard, and keeping now. ` : "";

  // Everything at a gate is at your elbow — pack, lockbox, and vault alike — so
  // hang raw meat from any of them (parity with smelt, which spends scrap across
  // all three). Prefer a CURABLE match over a same-named raw that never could.
  const pools = await z.gatePools(session);
  const flat = pools.flat();
  const named = (c: CarriedItem) => nameMatches(world.itemTemplates.get(c.itemId)!.name, arg);
  if (arg) {
    const curable = flat.find((c) => CURE_RECIPES[c.itemId] && c.serial === null && named(c));
    const carried = curable ?? flat.find(named);
    if (!carried) return z.send(session, got + "You carry nothing like that.", got ? "gain" : undefined);
    const outId = CURE_RECIPES[carried.itemId];
    if (!outId) return z.send(session, got + `${cap(world.itemTemplates.get(carried.itemId)!.name)} won't cure. The racks are for raw meat and fresh-caught fish — a haunch, a slab of flesh, a fish off the line.`, got ? "gain" : undefined);
    if (carried.serial !== null) return z.send(session, got + "That one's sealed for extraction. Break the seal before you'd hang it in the smoke.", got ? "gain" : undefined);
    const rawName = world.itemTemplates.get(carried.itemId)!.name;
    // Remove the row wherever it lived — a pack row leaves session.items too; a
    // lockbox/vault row is only in D1, so removeItemRow alone clears it.
    const packIdx = session.items.indexOf(carried);
    if (packIdx !== -1) session.items.splice(packIdx, 1);
    await removeItemRow(z.env.DB, carried.rowId);
    z.rot.push({ itemId: carried.itemId, roomId: session.pubkey, at: now + GATE_CURE_MS, kind: "gatecure" });
    const mins = Math.round(GATE_CURE_MS / 60_000);
    z.send(session, got + `You hang ${rawName} on the gate's own smoke-racks, safe behind the door. Give it about ${mins} minutes — it cures while you're gone, and nothing in here or out there can lift it. Come back and take it down keeping. ('cure' reads the racks.)`, "gain");
    gatehouseFeed(z, `${session.name} hangs meat on the gate smoke-racks.`, session.pubkey);
    // the raw has left your keeping for the racks — same stale-chip bug as cook
    await z.sendGateCtx(session);
    z.markSimDirty();
    return;
  }

  // No-arg: read the racks.
  const still = z.rot.filter((r) => r.kind === "gatecure" && r.roomId === session.pubkey && r.at > now);
  // Cured-through but not taken down — the only reason after the collect loop is a
  // full pack. Name it so a ready haunch never silently vanishes from the readout.
  const readyStuck = z.rot.filter((r) => r.kind === "gatecure" && r.roomId === session.pubkey && r.at <= now);
  const haveRaw = flat.some((c) => CURE_RECIPES[c.itemId] && c.serial === null);
  let hanging = "";
  if (still.length) {
    const left = Math.min(...still.map((r) => r.at)) - now;
    const mins = Math.max(1, Math.ceil(left / 60_000));
    hanging = ` ${still.length === 1 ? "A piece hangs" : still.length + " pieces hang"} on the racks, curing — ${left <= 20_000 ? "all but done" : "about " + mins + " minute" + (mins === 1 ? "" : "s") + " yet"}.`;
  }
  if (readyStuck.length) hanging += ` ${readyStuck.length === 1 ? "A cured piece waits" : readyStuck.length + " cured pieces wait"} on the racks, but your pack is full — make room and 'cure' takes them down.`;
  const base = "The gate keeps its own smoke-racks in the warm behind the door. Feed them raw meat or a fresh catch — 'cure haunch', 'cure fish' — and it cures safe while you're away, slower than the deep racks but nothing can ever lift it."
    + (haveRaw ? "" : " (You've nothing raw to hang.)");
  z.send(session, (got + base + hanging).trim(), collected ? "gain" : undefined);
  if (collected) { z.sendCtx(session); z.markSimDirty(); }
}

export async function cmdCure(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  if (z.outOfWorld(session)) return cureAtGate(z, session, arg); // behind the gate door: the SAFE racks
  if (await den.denCure(z, session, arg)) return; // the rack over your own hearth
  if (!SMOKEHOUSE_ROOMS.has(session.roomId)) {
    return z.send(session, "There are no smoke-racks here. The old smokehouse lies deep below the larder; there is a fire-ring under the erratic at the foot of the mountain, a smoke house standing on the crossing's shingle, and a burner's flat in the wood where the ground is still black — or cure it safe at any gate ('cure' behind the door).");
  }
  // Whichever rack-room you are standing in owns this cure: the fire, the
  // hanging pieces and the floor are all THIS room's, not the deep one's.
  const racks = session.roomId;
  // The racks share ONE fire (groundTorch — the same lit-floor flame that lights
  // the whole room). A torch lights it, and while it burns you can load the racks
  // with as many joints as you like, no fresh torch each time. It only guts out
  // after TORCH_BURN_MS.
  const lit = Date.now() < (z.groundTorch.get(racks) ?? 0);
  if (!arg) {
    const haveRaw = session.items.some((c) => CURE_RECIPES[c.itemId] && c.serial === null);
    const haveTorch = session.items.some((c) => c.itemId === TORCH_ITEM && c.serial === null);
    // What's already hanging, and how long it has yet — so a hung haunch isn't an
    // act of faith with no clock (rome, 2026-07-17: "it doesnt let someone know
    // it will be done in 3 mins"). Reads the live cure-timers off the rot clock.
    const curing = z.rot.filter((r) => r.kind === "cure" && r.roomId === racks);
    let hanging = "";
    if (curing.length) {
      const left = Math.min(...curing.map((r) => r.at)) - Date.now();
      const mins = Math.max(1, Math.ceil(left / 60_000));
      hanging = ` ${curing.length === 1 ? "A piece hangs" : curing.length + " pieces hang"} in the smoke, curing — ${left <= 20_000 ? "all but done now" : "about " + mins + " minute" + (mins === 1 ? "" : "s") + " yet"}. Leave them hanging; lift one early and it's raw still.`;
    }
    return z.send(session, (lit
      ? "The racks are burning, and the smoke crawls up through them. Hang what raw meat or fish you've got — 'cure haunch', 'cure fish' — and load them while the fire holds; each piece keeps on its own once it's cured through."
        + (haveRaw ? "" : " (Though you've nothing raw to hang.)")
      : "The racks hang cold, waiting. Feed them a torch and hang raw meat or a fresh catch — 'cure haunch', 'cure fish' — and the old grease-fire wakes; once it's lit you can load the racks with all you carry. It cures where it hangs, so mind that something hungry doesn't come for it first."
        + (haveRaw && haveTorch ? "" : haveRaw ? " (You've something raw to hang, but no torch to wake the fire.)" : haveTorch ? " (You've a torch, but nothing raw to cure.)" : ""))
      + hanging);
  }
  // Prefer a CURABLE match: "cure haunch" should find the hyena haunch that CAN
  // smoke, not the rat-meat ALSO named "a haunch of rat meat" that never could
  // (the same name collision that bit the rock — resolve to what the verb is for).
  const curable = session.items.find((c) => CURE_RECIPES[c.itemId] && c.serial === null && nameMatches(world.itemTemplates.get(c.itemId)!.name, arg));
  const carried = curable ?? z.findCarried(session, arg);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const out = CURE_RECIPES[carried.itemId];
  if (!out) return z.send(session, `${cap(world.itemTemplates.get(carried.itemId)!.name)} won't cure. The racks are for raw meat and fresh-caught fish — a haunch, a slab of flesh, a fish off the line.`);
  if (carried.serial !== null) return z.send(session, "That one's sealed for extraction. Break the seal before you'd hang it in the smoke.");

  // No live fire? Spend one torch to wake the racks — that lights the room too, and
  // buys the whole TORCH_BURN_MS window to hang the rest of your kills for free.
  // (Checked but NOT spent here — the meat leaves the pack first, so a torchless
  // refusal never costs the haunch, and a racing second frame can't cure the
  // same meat twice. See the splice guard below.)
  let torch: CarriedItem | undefined;
  if (!lit) {
    torch = session.items.find((c) => c.itemId === TORCH_ITEM && c.serial === null);
    if (!torch) return z.send(session, "The racks are dead cold, and cold racks cure nothing. You'd need a torch to wake the old grease-fire.");
  }

  // The raw meat leaves the pack onto the floor with its own cure-timer (rot kind
  // "cure"); the rot sweep swaps each for its keeping form as it comes through.
  // THE GUARD (2026-08-20): the splice used to come AFTER the torch-spend's D1
  // await — two fast 'cure' frames both resolved the same meat, the second
  // frame's indexOf came back -1, splice(-1,1) ate an unrelated pack item, and
  // the meat was hung twice. The meat goes FIRST now, so any racing frame
  // resolves nothing and refuses before touching anything.
  const rawName = world.itemTemplates.get(carried.itemId)!.name;
  const carriedIdx = session.items.indexOf(carried);
  if (carriedIdx === -1) return z.send(session, "That's already left your pack.");
  session.items.splice(carriedIdx, 1);
  if (torch) {
    const torchIdx = session.items.indexOf(torch);
    if (torchIdx !== -1) session.items.splice(torchIdx, 1);
    await removeItemRow(z.env.DB, torch.rowId);
    z.groundTorch.set(racks, Date.now() + TORCH_BURN_MS);
  }
  await removeItemRow(z.env.DB, carried.rowId);
  z.ground.set(racks, [...(z.ground.get(racks) ?? []), carried.itemId]);
  z.stampFresh(racks, carried.itemId);
  z.rot.push({ itemId: carried.itemId, roomId: racks, at: Date.now() + CURE_MS, kind: "cure" });

  z.send(session, (lit
    ? `You hang ${rawName} among what's already smoking. The racks take it without complaint; the fire has room yet.`
    : `You feed the racks a torch. Old grease catches with a reek, smoke crawls up the black brick, and the whole room glows with it. You hang ${rawName} in the smoke and leave it to the fire.`)
    + " Give it a few minutes and it comes down black and keeping — leave it hanging, for a haunch lifted early is raw still. ('cure' reads the racks.)", "gain");
  z.roomFeed(racks, lit
    ? `${session.name} hangs ${rawName} in the burning smoke-racks.`
    : `${session.name} wakes the smoke-racks with a torch and hangs ${rawName} to cure.`, session.pubkey, false);
  z.sendStatus(session);
  z.sendCtx(session);
  z.markSimDirty();
  await z.ensureAlarm();
}

// THE LOAD ON THE MOVE: your load, and the deep snow's hold on your feet while
// it lies on the mountain (SNOW_LOAD_KG). Read by the parts of moving the load
// law prices — the parting blow, the crash into a room — never the dodge.
export function moveLoad(z: ZoneDO, session: Session): number {
  return z.loadOf(session) + (events.snowed(z, session.roomId) ? SNOW_LOAD_KG : 0);
}

// ---- cook: a catch, a fire, and no waiting -------------------------------
//
// The racks' opposite (COOK_RECIPES holds the argument in full). Curing is a
// place you walk to and a wait you gamble; cooking is wherever the fire is and
// it is done by the time you have finished crouching down. What you get is
// HEAL and no keeping — the reverse of the smokehouse's trade.
//
// THE FIRE IS THE COST, and out in the world it is a CAMPFIRE (rome,
// 2026-10-29: a torch is a light, not a stove — it used to be spent or set on
// the stone to cook on, and no longer can be). Split wood and a spark make one
// (campfire.ts). It lights the room for EVERYONE in it, fire-fearing things
// break off from it, and lurkers cannot spring in it — which cuts both ways,
// because a fire in a dark region is the most visible thing a wanderer can do.
export async function cmdCook(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  if (z.outOfWorld(session)) return cookAtGate(z, session, arg);
  if (!z.inCombat(session) && await den.denCook(z, session, arg)) return; // your own hearth
  // Not with something trying to kill you — the same line the angler gets, for
  // the same reason: this is a crouch, not a gulp. (`eat` stays allowed mid-
  // fight; bolting cold food is desperation and it costs you your guard.)
  if (z.inCombat(session)) return z.send(session, "Not with something trying to kill you. Bolt it cold if you have to ('eat').");

  const cookable = session.items.filter((c) => COOK_RECIPES[c.itemId] && c.serial === null);
  const lit = campfire.burning(z, session.roomId);

  if (!arg) {
    const what = cookable.length
      ? `You carry ${cookable.map((c) => world.itemTemplates.get(c.itemId)!.name).join(", ")}.`
      : "You carry nothing a fire would improve.";
    return z.send(session, (lit
      ? `A fire burns here, low and steady. Anything raw out of water goes on it — 'cook trout', 'cook crab' — and comes off in a moment, worth more to a starving man and worth nothing to a keeper. ${what}`
      : `There is no fire here. A catch wants a real fire under it — wood, and a spark to light it ('campfire'). ${what}`), "evt");
  }

  // Prefer a COOKABLE match, the same resolution the racks use: "cook fish"
  // should find the trout that can go on the fire, not the salt-fish strip that
  // has already been through one.
  const match = cookable.find((c) => nameMatches(world.itemTemplates.get(c.itemId)!.name, arg));
  const carried = match ?? z.findCarried(session, arg);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const outId = COOK_RECIPES[carried.itemId];
  const rawT = world.itemTemplates.get(carried.itemId)!;
  if (!outId) {
    return z.send(session, NATURAL_KEEPS.has(carried.itemId)
      // The naturally-keeping food refuses for its own reason: nobody preserved
      // it, so there is nothing a fire could add. It came sealed.
      ? `${cap(rawT.name)} will keep as it is, and a fire would only take that away from it. Some things arrive already put by.`
      : FOOD_KEEPS.has(carried.itemId)
      // Cured food refusing the fire is not an arbitrary rule and the line says
      // why: it has already been through one. That IS what curing is.
      ? `${cap(rawT.name)} has been through a fire already, or a barrel. Cooking it twice takes it the wrong way.`
      : `${cap(rawT.name)} is not for the fire. This is for what comes out of water — a fish, an eel, a crab, an egg. Raw meat is the smoke-racks' business.`);
  }
  if (carried.serial !== null) return z.send(session, "That one's sealed for extraction. Break the seal before you'd put it on a fire.");
  // ROT CANNOT BE COOKED BACK OUT. Everything short of spoiled can — a catch on
  // the turn goes on the fire and comes off with a fresh clock, which is a real
  // and deliberate use for the verb: the fire is how you save a fish you have
  // carried too far. But a fire cannot un-rot anything, and if it could, food
  // would never spoil again — you would simply cook the spoilage away.
  const age = await itemAcquiredAt(z.env.DB, carried.rowId);
  // food that keeps (FOOD_KEEPS: the gull's egg) never reads as gone (2026-12-12)
  if (!FOOD_KEEPS.has(carried.itemId) && foodState(age ?? undefined, carried.itemId) === "spoiled") {
    return z.send(session, `${cap(rawT.name)} has gone. The fire will not take the rot back out of it — it would only make it hot and rotten.`);
  }

  // THE FLAME: a campfire burning here, or nothing. Checked before the catch
  // leaves the pack below — a refusal here must never cost the catch.
  if (!lit) {
    return z.send(session, `You turn ${rawT.name} over in your hands with nowhere to put it. Raw is raw without a fire, and there is no fire here.`);
  }

  // THE GUARD (2026-08-20): the catch leaves the pack FIRST, before the flame
  // work and its D1 awaits. Two fast 'cook' frames used to both resolve the
  // same catch — the second frame's indexOf came back -1, splice(-1,1) ate an
  // unrelated pack item, and both frames minted a cooked row (one catch, two
  // dinners). With the catch out of the pack first, any racing frame resolves
  // nothing and refuses before touching anything.
  const carriedIdx = session.items.indexOf(carried);
  if (carriedIdx === -1) return z.send(session, "That's already left your pack.");
  session.items.splice(carriedIdx, 1);

  await removeItemRow(z.env.DB, carried.rowId);
  const got = await z.grantItem(session, outId);
  const outT = world.itemTemplates.get(outId)!;
  if (!got) {
    // This CAN happen even though a row just left the pack: two raw trout are
    // one slot, so cooking one of them frees nothing and the cooked form wants a
    // slot of its own. Never eat the catch to punish a full pack — set it on the
    // stone, where it is still yours to pick up and still something a hungry
    // thing can smell.
    z.ground.set(session.roomId, [...(z.ground.get(session.roomId) ?? []), outId]);
    z.stampFresh(session.roomId, outId);
    z.armStrayDecay(session.roomId); // it lies where anything can take it, and it rots on the floor's clock like anything dropped
    z.send(session, `You cook ${rawT.name} through and set it on the stone — your pack will not take it — and ${outT.name} lies there in the firelight, smelling of itself.`, "gain");
    z.refreshRoomCtx(session.roomId);
    z.markSimDirty();
    return;
  }
  z.send(session, `You crouch over the fire. `
    + `${cap(rawT.name)} goes on, and it does not take long. ${pick([
      "The smell of it goes further than you would like.",
      "Fat runs and catches and the light jumps with it.",
      "The skin blisters and lifts, and it comes off the flame whole.",
      "It spits once, twice, and it is done.",
      "You turn it with a stick and it comes away clean.",
    ])} You have ${outT.name}. (It will not keep — the racks are for keeping. Eat it tonight.)`, "gain");
  z.roomFeed(session.roomId, `${session.name} cooks ${rawT.name} over the fire, and the smell of it fills the room.`, session.pubkey, false);
  z.sendStatus(session);
  z.sendCtx(session);
  z.refreshRoomCtx(session.roomId);
  z.markSimDirty();
  await z.ensureAlarm();
}

// Behind the door: the gatehouse brazier, which is always lit and costs no
// torch. The safe, dull version of the fire, and the same shape the racks have
// (cure/cureAtGate) — a gate can do anything the world can do, slower or duller,
// and never better. Here it is instant and free, and it is worth nothing at all
// out in the dark: cooked food does not keep, so a meal cooked at the hatch is
// a meal for THIS delve. Cure for the week; cook for tonight.
async function cookAtGate(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  const pools = await z.gatePools(session);
  const flat = pools.flat();
  const cookable = flat.filter((c) => COOK_RECIPES[c.itemId] && c.serial === null);
  if (!arg) {
    return z.send(session, cookable.length
      ? `The brazier is burning at your elbow. ${cookable.flatMap((c) => Array<string>(many(c)).fill(cap(world.itemTemplates.get(c.itemId)!.name))).join(", ")} — any of it would be better off it than on it. ('cook <catch>'; it heals more and it will not keep, so eat it this side of the door or soon after.)`
      : "The brazier is burning at your elbow, and you have nothing raw out of water to put over it. ('cook <catch>' — a fish, an eel, a crab, an egg.)", "evt");
  }
  const named = (c: CarriedItem) => nameMatches(world.itemTemplates.get(c.itemId)!.name, arg);
  const carried = cookable.find(named) ?? flat.find(named);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const outId = COOK_RECIPES[carried.itemId];
  const rawT = world.itemTemplates.get(carried.itemId)!;
  if (!outId) {
    return z.send(session, FOOD_KEEPS.has(carried.itemId)
      ? `${cap(rawT.name)} has been through a fire already, or a barrel. Cooking it twice takes it the wrong way.`
      : `${cap(rawT.name)} is not for the brazier. This is for what comes out of water — a fish, an eel, a crab, an egg.`);
  }
  if (carried.serial !== null) return z.send(session, "That one's sealed for extraction. Break the seal before you'd put it on the coals.");
  const age = await itemAcquiredAt(z.env.DB, carried.rowId);
  // food that keeps (FOOD_KEEPS: the gull's egg) never reads as gone (2026-12-12)
  if (!FOOD_KEEPS.has(carried.itemId) && foodState(age ?? undefined, carried.itemId) === "spoiled") {
    return z.send(session, `${cap(rawT.name)} has gone, and the keeper watches you consider the brazier with it. The fire will not take the rot back out.`);
  }
  if (!z.packRoom(session, outId)) return z.send(session, `Your pack is full, and ${world.itemTemplates.get(outId)!.name} would have nowhere to go. Stow something first.`);
  const packIdx = session.items.indexOf(carried);
  if (packIdx !== -1) session.items.splice(packIdx, 1);
  await removeItemRow(z.env.DB, carried.rowId);
  const rowId = uuid();
  const cookedAt = Math.floor(Date.now() / 1000); // its own clock, in hand as in the save (B37)
  await insertLoot(z.env.DB, rowId, session.pubkey, outId, null, 100, cookedAt);
  session.items.push({ rowId, itemId: outId, serial: null, equipped: false, condition: 100, acquiredAt: cookedAt });
  z.send(session, `You lay ${rawT.name} on the brazier's iron and the keeper moves the kettle along without being asked. It comes off in a minute or two: ${world.itemTemplates.get(outId)!.name}. (It will not keep. That is what the racks are for.)`, "gain");
  gatehouseFeed(z, `${session.name} cooks a catch on the brazier.`, session.pubkey);
  z.sendStatus(session);
  // ...AND THE CHIP CACHE, BECAUSE THE CATCH IS GONE (Lunapilot, 2026-09-14:
  // "button called 'cook egg' when i have no eggs"). sendCtx READS
  // session.gateCookName; only refreshGateStock recomputes it, and this had the
  // bare send. So cooking your last egg removed the item and left the chip
  // naming it, until you walked out of the gatehouse and back in.
  //
  // Every other gate action that moves your stock — the forge, a trade, the
  // bench — already goes through sendGateCtx. Cure and cook were the two that
  // did not, and they are precisely the two that CONSUME from the pools the
  // cache is built from.
  await z.sendGateCtx(session);
  z.markSimDirty();
}
// Only the caller hears what answers. Use the map's finer fortress geography.
// The squink is an animal (2026-12-20): small, under the floor, answering back;
// no line gives it a voice, a door or words.
const squinkReplies: Record<string, string[]> = {
  gate: [
    "Under the sill, something small answers once, very politely.",
    "The hinges have a go at it.",
    "The gate gives a long, tired sigh.",
  ],
  out: [
    "It goes a long way over the open ground for such a little noise.",
    "Something in the grass does it better.",
    "You hear it again at ankle height, going like the devil.",
  ],
  upper: [
    "Three halls answer. The last one has a cold.",
    "Under the flags, something small runs the length of the hall to answer.",
    "The stone gives it back with a little cough of dust.",
  ],
  sky: [
    "The wind takes the end off it. The end comes back first.",
    "A bird drops a little in the air, then carries on.",
    "From far below comes a much smaller one.",
  ],
  warrens: [
    "A hundred little feet stop at once.",
    "Something behind the earth tries it with its mouth full.",
    "The answer burrows past your left foot.",
  ],
  deep: [
    "Somewhere below, something squinks back.",
    "It comes back up through the soles of your feet.",
    "Something down here has been practising.",
  ],
  road: [
    "You hear it again a little way up the road, keeping your pace.",
    "A small, dusty answer comes from the verge.",
    "It goes off down the road. You can hear it taking the bends.",
  ],
  wood: [
    "One tree over, something tries it. Two trees over, another.",
    "A little rain of bark comes down on you.",
    "The wood goes quiet long enough to get the second part right.",
  ],
  den: [
    "Under the nearest house, something small turns round and answers.",
    "Under a doorstep down the street, something answers, then thinks better of it.",
    "Half the village answers, all from under the same empty house.",
  ],
  mountain: [
    "The far ridge gives it back big enough to live on.",
    "A pebble starts down the mountain. You hear it for a long time.",
    "The peak across the way takes its time about answering.",
    "Something small under the scree answers, then goes quiet to listen.",
  ],
  crossing: [
    "The sea takes a breath and does a fair imitation.",
    "Something answers with a mouthful of salt water.",
    "The surf gives it back to you in a thousand little pieces.",
  ],
  cave: [
    "The echo splits at a fork. Only half comes back.",
    "A drop of water lands on your nose, dead on the last note.",
    "Something in the dark tries it back, not quite right yet.",
  ],
  north: [
    "It goes off along the road by itself, and sounds pleased to be out.",
    "Something in the bank answers. Something in the next bank asks it to do that again.",
    "It gets as far as the skyline, has a look over, and comes back.",
  ],
  goodleave: [
    "Behind a shut door, something small has a go at it, very quietly.",
    "It goes up through four floors. The top one gives it back.",
    "It stops a little too soon, as if somebody had put a hand over it.",
  ],
  "the-sunk-bell": ["The crack in the bell hums along.", "A little bronze voice answers from the silt."],
  "the-bell-pit": ["The runner carries it down into the earth.", "The cold lump of metal rings once."],
  "the-wreck-ribs": ["It runs down the ribs like a stick along a fence.", "The old hull creaks as if trying to laugh."],
  "the-withy-drain": ["The boards weep a little faster.", "One black bubble rises in the pool and finishes it for you."],
  // the north and Godleave (2026-12-25)
  "the-town-well": ["It goes down the well. A long way down, it lands.", "The bucket hums it back, out of tune."],
  "the-threshing-floor": ["The boards give it out like a drum. They will have heard that at all four farms.", "Under the oak, something small runs the length of the floor to answer."],
  "the-bell-wethers-grave": ["The bell with no tongue very nearly manages it.", "It goes off down the drove, and something small trots after it."],
  "the-long-mound": ["It goes in under the big slabs and is gone a good while. It comes back colder.", "The mound keeps yours, and gives you back an older one."],
  "the-warren": ["Two thumps, right under your heels. Then a much smaller one of yours.", "Every hole on the bank has a try at it, one after another."],
  "the-damp-hollow": ["The moss keeps it.", "It gets about as far as your sleeve. Something under the moss tries it back, just as quietly."],
  "the-ringing-floor": ["The whole floor takes it up, and is slow to let it go.", "Something underneath gives the rock two taps back."],
  "the-mine-sump": ["It goes into the water, and does not come up.", "One bucket ticks on the chain. Then the one below it. Then the one below that."],
  "the-great-bell": ["The bell takes it up, too low to hear. You get it in your teeth.", "It goes round and round under the lip of the bell, getting smaller."],
  "the-winch-room": ["The great drum hums it back, a good deal lower.", "Somewhere in the wound chain, something small shifts over to make room for it."],
  "the-coopers-row": ["The barrels give it back flat. One of them is a little late.", "The hoops pass it along from nail to nail, out of hearing."],
  "the-cold-flue": ["It drops down the flue. The answer comes up very clear.", "It goes up the flue. Something on the way sneezes."],
};
const lastSquink = new WeakMap<Session, string>();
export function cmdSquink(z: ZoneDO, session: Session): void {
  const replies = squinkReplies[session.roomId] ?? squinkReplies[lore.mapRegionOf(z, session.roomId)] ?? squinkReplies.deep;
  const previous = lastSquink.get(session);
  const reply = pick(replies.length > 1 ? replies.filter(line => line !== previous) : replies);
  lastSquink.set(session, reply);
  z.send(session, "You squink. " + reply, "sfx-echo");
  z.roomFeed(session.roomId, "A small sound. From underfoot, its exact reply.", session.pubkey, false, "sfx-echo");
  z.roomSound(session.roomId, "A faint, odd noise {dir}.", undefined, undefined, false, { act: "echo" });
  z.creatureNoise(session.roomId); // squinking is not free
}

// ---- looking at another wanderer: the sizing-up ----
// The one read that decides rob / avoid / run, so it shows what a body honestly
// shows: the steel in their hands, the kit on their back and how hard it's been
// used, and whether their pack rides heavy (rome, 2026-07-12).
// Deliberately NOT shown, by standing law: any kill tally (blood on the killer,
// never names on the wall — bloodClause IS the reputation system), and what's
// IN the pack. You cannot see inside a man's bag; the burden tell says HEAVY,
// and robbing him is how you learn the rest.
// A stranger's gear is NAMED but never GRADED: you can see the mace, not that
// it's at 41%. The whole kit gets one prose impression instead (kitTell below).
function gearWord(_z: ZoneDO, g: { carried: CarriedItem; tmpl: ItemTemplate }): string {
  return g.tmpl.name;
}

// The impression: the average state of everything they wear and wield, in one
// descriptive sentence. Never a number, never a per-piece tag.
function kitTell(pieces: { carried: CarriedItem }[], self = false): string {
  if (pieces.length === 0) return "";
  const avg = pieces.reduce((s, p) => s + p.carried.condition, 0) / pieces.length;
  const band = KIT_TELLS.find((b) => avg >= b.at) ?? KIT_TELLS[KIT_TELLS.length - 1];
  return pick(self ? band.self : band.lines);
}

// How winded a wanderer is, read now (recovered up to this moment on a copy,
// so looking never changes it). Nothing at all while they have their wind.
function windTell(s: Session, self: boolean): string | null {
  if (!s.exhaustion) return null;
  const e = { ...s.exhaustion };
  exhaustion.recover(e, Date.now());
  const band = WIND_TELLS.find((b) => e.units >= b.at);
  return band ? (self ? band.self : band.other) : null;
}

function andList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function describePlayer(z: ZoneDO, session: Session, other: Session): string {
  // What the sky and the dark let you SEE of a stranger. The room already tells
  // you what weather you're standing in (skyClause); this is what that weather
  // COSTS you. Without it, the sim contradicted itself: the room said "you can
  // see nothing, not what shares it with you," and a look still read a man's
  // whole loadout off him in pitch black (rome, 2026-07-12).
  const roomId = session.roomId;

  // No light in the lightless deep: you get nothing — and cmdLook never even
  // looks a player up while blind (naming one must not confirm they're there).
  // This branch is defense-in-depth for any future caller, and it does NOT
  // echo the name back for the same reason.
  // Any light in the room answers, not just your own — the floor's, or the one
  // in the hand of whoever you are trying to look at (litFor, zone.ts).
  if (!z.litFor(session)) {
    return "You can make out no one in this dark — shapes and breath and nothing you would swear to. (a light would show the room)";
  }
  // The fog blanks a man exactly as it blanks a beast (fogTell): you can see
  // that someone is standing there, and not one thing about them.
  if (events.foggy(z, roomId)) {
    return `${other.name} is a grey shape in the fog — near enough to name, too deep in it to read. That they are there is all of it.`;
  }
  // Rain: the big silhouette survives a downpour — steel, armor, a stuffed pack,
  // a burning brand. The FINE read does not. You cannot judge the wear on a
  // man's kit through hammering rain, and you cannot read the stains on his
  // hands. Rain is the murderer's weather: it hides his approach, hides his
  // guilt, and washes it off him besides (see rainThinsBlood).
  const inRain = events.raining(z, roomId);

  const cond = other.hp >= other.maxHp ? "unhurt"
    : other.hp > other.maxHp * 0.66 ? "bruised but standing"
    : other.hp > other.maxHp * 0.33 ? "badly hurt"
    : "at the very edge of it";
  const out = [`${other.name}, a fellow wanderer (${cond}).`];
  if (pvp.isPvp(other)) out.push(pvp.PVP_TELL); // they chose to fight other wanderers (mig 359)

  // WHAT THEY ARE DOING, before what they are carrying. A posture outranks the
  // loadout in a close look for the same reason it does in the room line: it is
  // the only thing on a person that changes minute to minute, and a hand held
  // out toward a door is the most informative thing anybody here can show you.
  const pose = other.pose ? poseAtRoom(other.roomId, other.pose) : undefined;
  if (pose) out.push(`${cap(pose.read.replace("{what}", other.poseAt ?? "something"))}.`);
  else if (other.resting) out.push("They are sat down, resting.");
  const behind = follow.followRead(z, other);
  if (behind) out.push(behind);
  const wind = windTell(other, false);
  if (wind) out.push(wind);

  // The hands first: steel is what decides whether this is a threat or a mark.
  const w = z.equippedItem(other, "weapon");
  const sh = z.equippedItem(other, "shield");
  if (w && sh) out.push(`${cap(gearWord(z, w))} hangs in their fist, ${gearWord(z, sh)} strapped to the arm.`);
  else if (w) out.push(`${cap(gearWord(z, w))} hangs in their fist.`);
  else if (sh) out.push(`They hold ${gearWord(z, sh)}, and nothing to swing with.`);
  else out.push("Their hands are empty.");

  // The back: what would turn a blade.
  const wornGear = ["armor", "helm", "feet", "cloak"]
    .map((s) => z.equippedItem(other, s))
    .filter((g): g is { carried: CarriedItem; tmpl: ItemTemplate } => !!g);
  out.push(wornGear.length
    ? `They wear ${andList(wornGear.map((g) => gearWord(z, g)))}.`
    : "They wear nothing that would turn a blade.");

  // How hard all of it has been used — an impression across the whole kit, so
  // no single piece hands you its breaking point. Washed out by the rain.
  if (!inRain) {
    const tell = kitTell([...(w ? [w] : []), ...(sh ? [sh] : []), ...wornGear]);
    if (tell) out.push(tell);
  }

  // A flame in the hand: they have made their peace with being seen.
  if (z.carriesLight(other)) {
    out.push(other.litSource === "lantern"
      ? "A hooded lantern swings at their side, its bead of light steady."
      : "A torch burns in their hand, and their shadow swings on the wall behind them.");
  }

  // The loot tell — and, in the same breath, the weakness. A man over the
  // burden line is worth robbing AND cannot slip a blow or break away clean.
  if (z.burdened(other)) {
    out.push(z.packIsIron(other)
      ? "Their pack rides heavy and stuffed — loose iron they aren't wearing, and it won't ride quiet."
      : "Their pack rides heavy and stuffed — a haul they aren't wearing, and it won't ride quiet.");
  }

  // Blood on the hands is a close read, and the downpour takes it — you cannot
  // read a man's stains through hammering rain (and it's washing them off him
  // as you look). The one weather that hides a murderer from a witness.
  if (inRain) {
    out.push("The rain runs off them in sheets; you could read nothing finer on them than the steel.");
    return out.join(" ");
  }
  return out.join(" ") + pvp.bloodClause(z, other.pubkey);
}

// ONE PIECE OF SOMEBODY ELSE'S KIT (rome, 2026-11-02). Looking at a wanderer
// names everything they wear; `look luna shield`, `look luna's shield` or
// `look shield on luna` reads that one piece: what it is and how hard it has
// been used. Never its numbers: those are read off your own kit, not off a
// stranger's arm. The same light, fog and rain as the whole-body look. `folk`
// is whoever the caller can see (the room out in the world, the fire inside).
const ON_SHOW = ["weapon", "shield", "armor", "helm", "feet", "cloak"];
export function lookOnPlayer(z: ZoneDO, session: Session, arg: string, folk: Session[]): string | null {
  const a = arg.trim().toLowerCase();
  const on = a.match(/^(.+?)\s+on\s+(\S+)$/);
  const lead = a.match(/^(\S+?)(?:'s)?\s+(.+)$/);
  const tries: [string, string][] = [...(on ? [[on[2], on[1]] as [string, string]] : []), ...(lead ? [[lead[1], lead[2]] as [string, string]] : [])];
  for (const [who, rawWhat] of tries) {
    const other = folk.find((s) => s.name.toLowerCase().startsWith(who));
    if (!other) continue;
    const what = rawWhat.replace(/^(the|their|his|her)\s+/, "");
    const piece = ON_SHOW.map((slot) => z.equippedItem(other, slot)).find((g) => !!g && nameMatches(g.tmpl.name, what));
    if (!piece) continue;
    if (!z.litFor(session)) return "You can make out no one in this dark — shapes and breath and nothing you would swear to. (a light would show the room)";
    if (events.foggy(z, session.roomId)) return `${other.name} is a grey shape in the fog — near enough to name, too deep in it to read. That they are there is all of it.`;
    const head = `${other.name}'s ${piece.tmpl.name.replace(/^(a|an|the)\s+/i, "")}. ${piece.tmpl.description}`;
    return events.raining(z, session.roomId)
      ? `${head} The rain runs off it; you could not say how hard it has been used.`
      : head + wearClause(z, piece.carried.condition);
  }
  return null;
}

// ---- verbs ----

// The still-water look: your own face, worse for wear — and rarely, a face that
// doesn't obey. Pure dread, no mechanic, no state. The lie is rare on purpose.
function reflection(): string {
  if (!chance(REFLECTION_LIE_ODDS)) {
    return pick([
      "You lean over the still water. Your own face swims up out of the dark to meet you — hollow-eyed, worse for the wear, but yours.",
      "The water holds still enough to throw your face back: gaunt, grimed, a stranger you know. Yours.",
      "You look down into the water. There you are, dim and wavering — tired, and older than you left.",
    ]);
  }
  // The Narcissus lie: the water shows you a face lovelier than the one you
  // own, unmarked and unhurried, and it does not want you to leave. In a place
  // like this, a pool that holds your gaze is the deadliest thing in the room.
  return pick([
    "You lean over the still water — and the face that rises is yours, but kinder: unscarred, unhurried, lovely in a way you have never been. You find you have leaned closer. It takes something to straighten up.",
    "Your reflection swims up out of the dark, and it is beautiful. Too beautiful, too still. For a long moment you forget the black at your back and the ache in your legs, and only the water seems worth looking at.",
    "The water gives you back a better self — clear-eyed, calm, waiting for you with a patience you don't deserve. Stay, the stillness seems to say, in a voice that is almost your own.",
    "You look down and cannot easily look away. The face down there is yours and not yours, and it wants you to keep looking. You make yourself step back, and the wanting comes with you a little way.",
    "For a moment the pool is the whole world, and the lovely tired face in it is the only company worth keeping. You could stay here. The thought rises off the water, not out of you.",
  ]);
}

/** Is a thing dx east and dy south of you in view looking this way? The four
 *  compass arcs meet without overlap; a diagonal takes the whole quarter. */
export function inLookArc(facing: string, dx: number, dy: number): boolean {
  return facing === "east" ? dx > Math.abs(dy)
    : facing === "west" ? -dx > Math.abs(dy)
    : facing === "north" ? -dy > Math.abs(dx)
    : facing === "south" ? dy > Math.abs(dx)
    : facing === "northwest" ? dx < 0 && dy < 0
    : facing === "northeast" ? dx > 0 && dy < 0
    : facing === "southwest" ? dx < 0 && dy > 0
    : dx > 0 && dy > 0; // southeast
}
export const LOOK_DIAGONALS: Record<string, string> = {
  northwest: "northwest", nw: "northwest", northeast: "northeast", ne: "northeast",
  southwest: "southwest", sw: "southwest", southeast: "southeast", se: "southeast",
};
export async function cmdLook(z: ZoneDO, session: Session, arg: string): Promise<void> {
  // A deliberate look always gives the full scene — and marks the room known,
  // so from here you get the brief view unless you ask again.
  if (!arg) { z.markWalked(session); return z.send(session, z.describeRoom(session, true, true)); }
  if (await inspect.directed(z, session, arg)) return; // 'look 2', 'look mint 12', 'look pack mace'
  if (await invites.read(z, session, arg)) return;
  if (await jobs.readNote(z, session, arg)) return; // the keeper's note: the work on it
  const world = z.world!;

  if (arg === "self" || arg === "me" || arg === "myself") return z.send(session, selfExamine(z, session));

  // INSIDE A HOUSE, THE HOUSE IS WHAT YOU LOOK AT (2026-12-07). The den stands
  // on its site's room id, so the street's beasts, bodies, floor and wanderers
  // answered a look from behind the door, and the shelf the room names did not.
  // The shutter (den.windowLine) is the one view out.
  const house = den.keepingDen(z, session);
  if (house && z.litFor(session)) {
    const inner = await den.lookInside(z, session, arg);
    if (inner) return z.send(session, inner, "lore");
  }

  // A BEARING (2026-09-04). `look north` was a dead end — DIRECTIONS was imported
  // into this file for `point` and nothing else, so the commonest thing anybody
  // types after reading a compass fell through to "nothing like that here".
  //
  // What answers it is the map's own geometry. Every room carries map_x/map_y in
  // its row, the grid runs east +x / north -y, and the landmarks sit at their
  // real places on it — so this is arithmetic, not authoring, and a region added
  // next year gets bearings the day it lands.
  // THE FOUR BETWEEN (rome, 2026-12-07, from the look audit: 140 landmarks sat exactly
  // on a diagonal and no bearing named them). Looking northwest takes in the whole
  // quarter between north and west, so it overlaps both, as an eye does.
  const facing = DIRECTIONS[arg] ?? LOOK_DIAGONALS[arg];
  if (facing && facing !== "up" && facing !== "down") {
    const here = world.rooms.get(session.roomId);
    // UNDER A ROOF IS INSIDE, by the same test the sky uses (2026-12-07: the
    // Charcoal Hut said it had a roof, then named the Boundary Oak through it).
    const inside = !!house || !OUTDOOR_ROOMS.has(session.roomId);
    if (inside || here?.map_x == null || here.map_y == null) {
      if (!z.litFor(session)) return z.send(session, "You look off into the dark and the dark is all of it.");
      // a way out that is there is what you see; only where there is none is it wall (2026-12-08)
      const way = house ? null : ways.lookToward(z, session, facing);
      return z.send(session, way ?? "You are looking at a wall. Whatever lies that way, it is on the other side of it.");
    }
    if (!z.litFor(session)) return z.send(session, "You look off into the dark and the dark is all of it.");
    const gap = bridge.gapLine(z, session.roomId, facing); // the missing middle of the road bridge is as near as the next step
    if (gap) return z.send(session, gap);
    // The same weather that governs a vantage governs a horizon, and for the
    // same reason: height and distance are the same sense.
    if (events.foggy(z, session.roomId)) {
      return z.send(session, "You look that way and the fog gives you about thirty yards of it, all of them the same.");
    }
    if (eclipsePhase() === "active") return z.send(session, ECLIPSE_FAR);
    if (isNight() && !isFullMoon()) {
      return z.send(session, "The country that way is black on black, and the shapes in it could be anything or nothing. On a bright enough night you might get a bearing.");
    }
    const ox = here.map_x, oy = here.map_y;
    const seen: { d: number; text: string }[] = [];
    for (const L of LANDMARKS) {
      if (L.within === here.region) continue; // you are standing on it
      if (L.needs && !world.rooms.has(L.needs)) continue; // not in this world yet
      const dx = L.x - ox, dy = L.y - oy;
      // The quadrant this way faces. Four arcs, no overlap and no gaps.
      const inArc = inLookArc(facing, dx, dy);
      if (!inArc) continue;
      const d = Math.hypot(dx, dy);
      if (d > L.reach) continue; // too small to carry this far — rome's rule, and the whole of it
      // HOW FAR AWAY IT IS, IN ROOMS, NOT IN FRACTIONS OF ITS OWN SIZE. Banding
      // by reach made the mountain's "near" fifty units wide, so the Crossing
      // House — twenty-seven rooms off — was told the summit was "behind your
      // own head". Reach decides whether you can see a thing at all; the plain
      // distance decides how close it looks, exactly as it would in life.
      const band = d <= LANDMARK_NEAR ? L.near : d <= LANDMARK_MID ? L.mid : L.far;
      seen.push({ d, text: band.replace("{dir}", facing) });
    }
    if (!seen.length) {
      return z.send(session, `You look ${facing} and get open country and the weather over it — nothing in that direction is big enough, or near enough, to take a bearing from.`, "lore");
    }
    // Nearest first: you notice the thing in front of you, and then the thing
    // behind it. Two is what a look is worth; a list is a map, and maps are bought.
    seen.sort((a, b) => a.d - b.d);
    return z.send(session, seen.slice(0, 2).map((l) => l.text).join(" "), "lore");
  }

  // The lightless deep takes the WHOLE room from you — the glance already says
  // "you can see nothing, not what shares it with you." A named look has to obey
  // the same law, or you could read a beast's wounds and a blade's wear in pitch
  // black (rome, 2026-07-12). Your OWN pack still answers: you know your kit by
  // touch, so carried gear and the lockbox stay readable below.
  const blind = !z.litFor(session); // your flame, the floor's, or a companion's

  // THE GRAVE IS THE GRAVE, where the room has one of its own to look at (2026-12-30): a
  // grave-moss in the pack, or a grave-hyena, answered to the bare word before it did.
  if (!blind && !house && /^(the )?graves?$/i.test(arg.trim())) {
    const own = detail.ROOM_FEATURES[session.roomId] ?? {}, key = Object.keys(own).find((k) => k.split("|").includes("grave"));
    if (key) return z.send(session, own[key]! + await chronicle.under(z, session.roomId, own[key]!) + cutter.under(z, session.roomId, own[key]!), "lore");
  }

  // Still water throws your face back — and once in a rare while, something that
  // isn't quite your face. Only where the water actually stands still (a fishing
  // pool), never the tide's moving flood, and never in the dark that gives you
  // nothing to look into. (rome's "your reflection lies".)
  if (!blind && !house && REFLECTING_ROOMS.has(session.roomId) && !events.tideFlooded(z, session.roomId)
      && /^(the )?(water|pool|reflection|surface)$/i.test(arg.trim())) {
    return z.send(session, reflection());
  }

  // THE GRASS (grass.ts): how much a grazing room has left on it, and the
  // keeper's key the count.
  if (!blind && !house && grass.isGrassRoom(z, session.roomId) && /^(the )?(grass|grazing|turf|sward|pasture|saltings|salting)$/i.test(arg.trim())) {
    const now = Date.now();
    // A room with its own close look at its grass keeps it, and the count follows.
    const own = detail.lookFeature(session.roomId, lore.mapRegionOf(z, session.roomId), arg);
    if (own) z.send(session, own, "lore");
    z.send(session, grass.words(grass.left(z, session.roomId, now), grass.groundOf(z, session.roomId) === "shore" ? "shore" : "grass"));
    if (session.pubkey === CENSUS_PUBKEY) z.send(session, grass.keeperLine(z, session.roomId, now), "dim");
    return;
  }

  // The road's register. Reading is a LOOK (read/x/examine all land here), so
  // it needs no new verb — but it needs light: the dark-touch line already
  // tells you your hand finds the scratches, and finding them is not reading
  // them.
  if (!house && MILESTONES.has(session.roomId) && /^(the )?(stone|milestone|names|marks|register)$/i.test(arg.trim())) {
    if (blind) return z.send(session, "Your fingers find the cut names, one crowded over another, and tell you nothing but that they are there. You need a light to read them.");
    return await lore.milestoneRead(z, session);
  }

  const bodies = house ? null : goodleave.lookBodies(z, session, arg); // Godleave's dead, and who lies among them
  if (bodies) { z.send(session, bodies, "lore"); return z.sendCtx(session); } // one found lying among them can be struck: its button now
  const paper = house || blind ? null : posters.read(z, session.roomId, arg); // Unthank's market papers
  if (paper) return z.send(session, paper, "lore");
  const sign = house || blind ? null : wildPlaces.look(z, session, arg); // the stag's signs, a squirrel's store (wild-places.ts)
  if (sign) return z.send(session, sign, "lore");

  // "look dead rat" asks for the body, so a living rat here never answers it.
  const askDead = study.asksForDead(arg);
  const spotted = blind || house || askDead.dead ? null : z.findCreatureIn(session.roomId, arg, session);
  // An unseen lurker is not in the room yet — naming it must not find it.
  const creature = spotted && z.lurkerUnseen(spotted, session) ? null : spotted;
  if (creature) {
    // The close read lives in ai.ts, because `study` prints it too and the two
    // must never drift apart.
    z.send(session, ai.creatureRead(z, creature, session.pubkey));
    if (session.pubkey === CENSUS_PUBKEY) z.send(session, ai.keeperRead(z, creature), "dim");
    return;
  }
  // THE DEAD ON THE FLOOR (rome, 2026-10-31). The picture draws the bodies and
  // study reads them, but look walked straight past them to a trophy in the
  // pack. A body answers to its name after the living and before anything
  // carried: the one at your feet is the one you mean. The room text
  // names each body the picture lays (chips.bodiesIn, 2026-11-10); looking at
  // one is how you learn how it died.
  // ONLY A BODY THE ROOM SHOWS, BY THE SAME LIST (2026-12-07): the one being
  // eaten has no trace and answered with lore, and an older trace of the same kind
  // the room no longer shows could stand in for the one it does. Read, never used up.
  const body = blind || house || events.tideFlooded(z, session.roomId) ? null : (() => {
    const { nth, rest } = parseOrdinal(askDead.dead ? askDead.rest : arg);
    let n = 0;
    for (const b of bodyRefs(z, session.roomId)) {
      const tmpl = world.mobTemplates.get(b.id);
      const name = b.id === "nomad" ? "a wanderer" : tmpl?.name;
      if (name && nameMatches(name, rest) && ++n === nth) return { ...b, name };
    }
    return null;
  })();
  if (body) {
    const it = body.name.replace(/^(a|an|the) /i, "");
    if (body.tr) z.send(session, bodyRead(z, session.roomId, body.tr, body.id, body.name), "lore");
    else {
      const eater = world.mobTemplates.get(body.eater!.templateId)?.name.replace(/^(a|an|the) /i, "") ?? "something";
      z.send(session, `A dead ${it} lies on ${groundWord(z.regionOf(session.roomId), session.roomId)}, and the ${eater} is at it.`, "lore");
    }
    if (body.tr && session.pubkey === CENSUS_PUBKEY) z.send(session, ai.keeperBodyRead(z, session.roomId, body.tr, body.id), "dim"); // what the sim holds on it
    return;
  }
  // A chest is a FIXTURE of the room, and 'look' could never see one (rome,
  // 2026-07-26) — every cache carries real description prose in D1 that nothing
  // ever showed. Resolved room-scoped by name, exactly as 'unlock' does, and
  // checked BEFORE floor/pack items on purpose: standing at the reliquary,
  // 'look reliquary' must read the chest, not the reliquary-key in your pocket.
  // Blind obeys the same law as everything else — the dark takes the room.
  const cacheHere = blind || house ? null : world.caches.find(
    (c) => z.cacheRoomId(c) === session.roomId && nameMatches(c.name, arg)
      && (z.cacheLocked(c) || !z.cacheRoams(c)), // a looted roaming chest isn't here at all (it hides until it refills elsewhere)
  );
  if (cacheHere) {
    const keyT = world.itemTemplates.get(cacheHere.keyItem);
    if (!z.cacheLocked(cacheHere)) {
      return z.send(session, `${cacheHere.description} It hangs sprung and empty. Give it time to be worth forcing again.`, "lore");
    }
    if (cacheHere.keyItem === "") {
      // A prize box: the door was the lock, so there is no lock to read.
      return z.send(session, `${cacheHere.description} There is no lock on it — the door that guards this room is the only lock it has.`, "lore");
    }
    const hasKey = keys.keyFor(session, cacheHere.keyItem);
    const fits = hasKey && hasKey.itemId !== cacheHere.keyItem ? world.itemTemplates.get(hasKey.itemId) : keyT;
    return z.send(session, `${cacheHere.description} It is locked.`
      + (keyT ? (hasKey ? ` ${cap(fits?.name ?? keyT.name)} in your pack fits that lock.` : ` The lock wants ${keyT.name}.`) : ""), "lore");
  }

  // Items get a real inspection (rome, 2026-07-11): the prose, then what the
  // piece DOES (the same stat tags the bench shows), then how far gone it is.
  // Gear on the floor reads its stamped wear (groundCond); a trophy or a food
  // has no wear to speak of.
  // A drowned floor keeps its contents from a dry-eyed look (dive reads it by
  // touch) — and so does the dark.
  // THE ROOM'S OWN THING BEFORE A LOOSE ONE OF THE SAME NAME (2026-12-07: a
  // loose stone answered 'look rock' at the Thin Soil, over the grooves cut in the
  // bedrock). Only the head word of the room's own close look, and only where the
  // room's words name it; every other word still finds the floor first.
  if (!blind && !house) {
    const works = bridge.look(z, session.roomId, arg) ?? bridgeHold.look(z, session.roomId, arg) ?? gateWorks.look(z, session.roomId, arg); // the bridge, and the yard its timber is stacked in, as they stand now; and a boarded gate
    if (works) return z.send(session, works, "lore");
    const want = arg.trim().toLowerCase().replace(/^(the|a|an)\s+/, "");
    const own = detail.ROOM_FEATURES[session.roomId] ?? {};
    const text = world.rooms.get(session.roomId)?.description ?? "";
    const head = Object.keys(own).find((aliases) => aliases.split("|")[0] === want);
    if (head && new RegExp(`\\b${want}\\b`, "i").test(text)) return z.send(session, own[head]! + cutter.under(z, session.roomId, own[head]!), "lore");
  }
  // YOUR OWN KEEPINGS BY NAME (2026-12-28): 'look pack', 'look lockbox', and
  // 'look vault' at a gate lay out what is in them, as 'inv' does. A room with a
  // thing of that name in its own close looks answers for that instead.
  const keeping = keepingLooked(arg);
  if (keeping && (keeping !== "vault" || z.gateServes(session))
    && (blind || house || !Object.keys(detail.ROOM_FEATURES[session.roomId] ?? {}).some((k) => k.split("|").includes(keeping)))) return cmdInventory(z, session, keeping);
  // THE FLOOR, WHAT IS ON YOU AND THE LOCKBOX TOGETHER (2026-12-08): everything the
  // name could mean, one read out and several asked about (inspect.ts). The floor's
  // dark and flood, and a box shut while something is at you, are kept there.
  const things = await inspect.find(z, session, arg, ["ground", "equipped", "pack", "lockbox"]);
  if (things.some((c) => c.kind !== "owned" || c.place !== "lockbox")) return inspect.answer(z, session, things);
  // In the pitch dark you cannot roll-call the room: naming a wanderer must not
  // confirm they're there (the glance already refuses to list them; listen is
  // the honest tool for a dark room). So the player lookup is skipped blind,
  // and a probe falls through to the same neutral "Pitch dark" as everything else.
  const found = blind ? null : findPlayerIn(z, session.roomId, arg);
  // through a wall nobody is named: inside, only who is in the house with you; outside, nobody in one
  const other = found && (house ? den.insideOf(z, found.pubkey) === house : found === session || !z.inDen.has(found.pubkey)) ? found : null;
  // Your own name is `look me`, never a stranger's view of yourself.
  if (other === session) return z.send(session, selfExamine(z, session), "study");
  if (other) return z.send(session, describePlayer(z, session, other), "study");
  const piece = blind ? null : lookOnPlayer(z, session, arg, [...z.sessions.values()].filter((s) => s.roomId === session.roomId && (house ? den.insideOf(z, s.pubkey) === house : z.reachable(s))));
  if (piece) return z.send(session, piece, "study");
  if (!blind && !house && wanderer.named(z, session.roomId, arg)) return z.send(session, wanderer.LOOK_TEXT, "lore");
  const local = !blind && !house ? unthank.named(z, session.roomId, arg) : undefined; // the people of Unthank
  if (local) return z.send(session, unthank.look(z, session, local), "lore");
  const pale = house ? null : cutter.look(z, session, arg); // the dark does not hide her
  if (pale) return z.send(session, pale, "lore");
  // Only in the lockbox (rome, 2026-07-11: look reaches into your own keeping too):
  // after whoever is standing here by that name.
  if (things.length) return inspect.answer(z, session, things);
  // THE KEEPER'S SHELF (rome, 2026-10-23): what he has on offer at the hatch
  // can be looked at before you buy it, in the barter window and typed alike.
  const sold = await inspect.find(z, session, arg, ["stock"]);
  if (sold.length) return inspect.answer(z, session, sold);
  // THE ROOM ITSELF IS LOOKABLE-AT NOW (rome, 2026-08-06: "how and where can we
  // make the lore deeper? (make the world feel alive)").
  //
  // Everything above this line answers about a THING — a cache, a piece on the
  // floor, what you are carrying, another player, your own lockbox. Nothing has
  // ever answered about the ROOM. So across 408 rooms and ~85,000 characters of
  // description there was not one noun you could look closer at: the gibbet at
  // the Crooked Gibbet, the wheel in the Wheel Pit, the slab over the shallow
  // well. `x`, `examine`, `read` and `inspect` all fold into `look` (parser.ts),
  // so a player who wanted more went straight from the best prose in the game to
  // "You see nothing like that here."
  //
  // A feature is the second paragraph the room did not have room for, and it
  // obeys one law (detail.ts): it may only tell you what is ALREADY TRUE. No
  // item, no exit, no state, no lie. Three tables are tried — this room's own
  // nouns, then its band's, then what is true anywhere — so a probe lands
  // somewhere honest almost everywhere, and a near-miss still falls through to
  // the refusal below, because a wrong answer would put a thing in the room
  // that isn't in it.
  //
  // NOT WHEN BLIND, and this is the whole reason the check sits here rather than
  // at the top: you cannot examine the carving on a lintel you cannot see. In
  // the dark this falls straight through to the honest "you failed to SEE".
  // THE SKY IS NOT IN THE ROOM, so the blind check does not own it. Everything
  // below needs light because it is a thing you stoop to — a carving, a socket,
  // a mark on a stone. Looking UP is not that, and gating it with the rest had
  // one absurd consequence: an eclipse blinds every outdoor room (isDark), so
  // the one moment the sun is worth looking at was the one moment you could not
  // look at it, and the lines written for exactly that were reachable only by a
  // wanderer holding a lit torch at noon. Being unable to see the ground has
  // never meant being unable to see the weather.
  //
  // It stays honest under a roof: skyLook returns null for any room that is not
  // OUTDOOR_ROOMS, so a blind delver in the deep asking after the sky falls
  // through to the same refusal as before. The dark itself still answers for the
  // night sky — those lines are the sky doing something, and they are true.
  //
  // The sky answers the WEATHER, not just the static lid (rome: "fix the
  // weather"). skyLook is null when the sky is doing nothing specific, so a
  // clear day falls through to the region's own sky line below — the lid, the
  // mountain's sun, the crossing's moving light.
  if (/^(the )?(sky|cloud|clouds|weather|sun|moon|moonlight|star|stars|lid|overcast)$/i.test(arg.trim())) {
    // `sun` rides the same call so an eclipse can answer what the lid hides.
    // `moon` rides it for the same reason and a better one: the moon runs a
    // six-night month that decides when a door in the wood opens, and until now
    // it was announced ONCE, at the instant the light failed, to whoever was
    // outdoors in that second. It was not a probe word, so `look moon` did not
    // even reach the sky. A month you cannot look up at is not a month.
    // a roof over you is a roof, whatever the street outside is doing
    const skyNow = house ? null : events.skyLook(z, session.roomId, arg);
    if (skyNow) return z.send(session, skyNow, "lore");
    // NO SKY FROM HERE, AND SAY WHICH KIND OF NO (rome, 2026-08-31, asking after
    // the sun from inside the Stripped Armory and being told about the cloud).
    // skyLook returns null for every room that is not outdoors, and the probe
    // used to shrug and let the answer fall through to a general table whose
    // line was written as WEATHER — so the whole fortress, the warrens and the
    // deep all reported the overcast from under a hill.
    //
    // A roof is a thing you can step out from under; a hill is not. The band
    // decides which: the surface bands have a sky over their roofs, and nothing
    // else in this world does.
    //
    // ONLY WHERE THERE IS NO SKY, and this gate is load-bearing. skyLook also
    // returns null for a room that is wide open under a perfectly ordinary quiet
    // sky — nothing is happening, so it has nothing to report — and without the
    // OUTDOOR_ROOMS test this line told a man standing on an open mountainside
    // that there was a roof over him. The region alone cannot answer it: the
    // mountain is a surface band with twenty-one roofed rooms inside it.
    if (house || !OUTDOOR_ROOMS.has(session.roomId)) {
      return z.send(session, SURFACE_BANDS.has(z.regionOf(session.roomId)) ? SKY_ROOFED : SKY_UNDER, "lore");
    }
    // Outdoors with a quiet sky: fall through to the region's own standing line
    // about it — the low country's lid, the mountain's moving one.
  }
  if (!blind && !house) {
    // mapRegionOf, not regionOf: the sim's own reading collapses the whole
    // fortress interior to "upper" and every door to "gate", which would give
    // the warrens the halls' dressed-ashlar answer about their walls when the
    // warrens are dug, not built. The map's reading is the finer one and it is
    // the honest one to describe ground with.
    const placed = carving.lookPlaced(z, session, arg);
    // A CLOSE LOOK IS THE WORLD SPEAKING (rome, 2026-11-07): the lore look, as the last hand on found gear.
    if (placed) return z.send(session, placed, "lore");
    const feature = detail.lookFeature(session.roomId, lore.mapRegionOf(z, session.roomId), arg, world.rooms.get(session.roomId)?.description ?? "");
    // A region's record reads its newest rows under its own close look (chronicle.ts).
    if (feature) return z.send(session, feature + await chronicle.under(z, session.roomId, feature) + cutter.under(z, session.roomId, feature), "lore");
  }
  if (keeping === "vault") return cmdInventory(z, session, keeping); // away from a gate: where it is
  // In the dark, "nothing like that here" would be a lie dressed as an answer —
  // you didn't fail to find it, you failed to SEE. Say which.
  z.send(session, blind
    ? "Pitch dark. You can make out nothing of it — only what your hands already hold. (a light would show it)"
    : "You see nothing like that here.");
}

// The braggart's ledger, read at home: the same tallies the 31573 sheet
// publishes (kills/deaths/kings/wanderers, and your age under this name),
// shown in-game instead of only to the relays. The world still doesn't
// snitch — this is YOUR ledger, in your own hand.
// The ledger itself, shared by the in-game 'sheet' readout and the published
// kind-1 brag so the two can never drift in format. `withAge` keeps the "N days
// under this name" clause: the readout wants it, the note drops it (rome,
// 2026-07-15 — the published brag is the exact in-game layout minus the age).
export function ledgerLines(session: Session, withAge: boolean): string[] {
  const days = Math.max(0, Math.floor((Date.now() / 1000 - session.born) / 86_400));
  const age = days === 0 ? "born this very day" : days === 1 ? "one day under this name" : `${days} days under this name`;
  return [
    `The dungeon keeps your ledger, ${session.name}${withAge ? ` — ${age}` : ""}.`,
    `  Kills: ${session.kills}${session.kills === 0 ? " — the dark is still ahead of you" : ""}`,
    `  Kings and horrors put down: ${session.bossKills}`,
    `  Wanderers' blood on your hands: ${session.pvpKills}`,
    `  Deaths: ${session.deaths}${session.deaths === 0 ? " — so far" : ""}`,
  ];
}

export function cmdSheet(z: ZoneDO, session: Session): void {
  const lines = ledgerLines(session, true);
  lines.push(pvp.pvpLine(session)); // not in the ledger: the published sheet is the record, this is your standing
  lines.push(`('publish sheet' speaks this ledger to the relays under the dungeon's hand; 'publish kind 1' posts it to your OWN feed, in your own name, for your followers to see. Until then it is yours alone.)`);
  z.send(session, lines.join("\n"));
}

// Examine yourself: your afflictions in prose (the fx pills' longer form),
// plus a quick read of how hurt you are and what's in your hands — the
// legible-sim mirror turned on the player.
// LOOK ME (rome, 2026-11-02). Everything a stranger reads off you
// (describePlayer), turned round to face you, after what only you can feel:
// how hurt, the wounds, the wet. It named a weapon and one piece of armour and
// left out the blood on your hands that everyone else in the room could see.
export function selfExamine(z: ZoneDO, session: Session): string {
  const f = session.hp / session.maxHp;
  const state = f >= 1 ? "whole and unhurt" : f > 0.66 ? "bruised but sound" : f > 0.33 ? "badly hurt" : "at the very edge of it";
  const parts: string[] = [`You take stock of yourself: ${state}. [${hpLabel(session.hp, session.maxHp)}]`];
  if (session.bleedTicks && session.bleedTicks > 0) parts.push("Blood runs from a gash that hasn't clotted.");
  if (session.hobbled) parts.push("One leg is a bad wound — you'd limp if you had to run.");
  if (session.stunned) parts.push("Your head still rings; the next moment won't quite be yours.");
  if (session.seizedBy) parts.push("Something has hold of you and won't let go.");
  if (session.chilled) parts.push("The chill is in your chest: you shake, you cough, and you are slow to mend until you are warm.");
  else if (isWet(session)) parts.push("You are soaked through.");
  const pose = session.pose ? poseAtRoom(session.roomId, session.pose) : undefined;
  if (pose) {
    const read = pose.read.replace("{what}", session.poseAt ?? "something").replace(/\btheir\b/g, "your");
    parts.push(`${read.startsWith("with ") ? "You stand" : "You are"} ${read}.`);
  } else if (session.resting) parts.push("You're at rest, catching your breath.");
  const leader = session.following ? z.sessions.get(session.following) : undefined;
  if (leader) parts.push(`You are following ${leader.name}.`);
  const wind = windTell(session, true);
  if (wind) parts.push(wind);
  if (pvp.isPvp(session)) parts.push("You carry yourself like someone ready to fight another wanderer.");
  const w = z.equippedItem(session, "weapon");
  const sh = z.equippedItem(session, "shield");
  if (w && sh) parts.push(`${cap(gearWord(z, w))} hangs in your fist, ${gearWord(z, sh)} strapped to your arm.`);
  else if (w) parts.push(`${cap(gearWord(z, w))} hangs in your fist.`);
  else if (sh) parts.push(`You hold ${gearWord(z, sh)}, and nothing to swing with.`);
  else parts.push("Your hands are empty.");
  const wornGear = ["armor", "helm", "feet", "cloak"]
    .map((s) => z.equippedItem(session, s))
    .filter((g): g is { carried: CarriedItem; tmpl: ItemTemplate } => !!g);
  parts.push(wornGear.length ? `You wear ${andList(wornGear.map((g) => gearWord(z, g)))}.` : "You wear nothing that would turn a blade.");
  const tell = kitTell([...(w ? [w] : []), ...(sh ? [sh] : []), ...wornGear], true);
  if (tell) parts.push(tell);
  if (z.carriesLight(session)) {
    parts.push(session.litSource === "lantern"
      ? "A hooded lantern swings at your side, its bead of light steady."
      : "A torch burns in your hand, and your shadow swings on the wall behind you.");
  }
  if (z.burdened(session)) parts.push(z.packIsIron(session)
    ? "Your pack rides heavy and stuffed — loose iron you aren't wearing, and it won't ride quiet."
    : "Your pack rides heavy and stuffed — a haul you aren't wearing, and it won't ride quiet.");
  return parts.join(" ") + pvp.bloodClause(z, session.pubkey, true);
}

// Match Map insertion order, including airborne creatures. Do not
// materialize the entire population to find one guardian.
function firstCreature(z: ZoneDO, matches: (c: Creature) => boolean): Creature | undefined {
  for (const c of z.creatures.values()) if (matches(c)) return c;
  return undefined;
}

export async function cmdGo(z: ZoneDO, session: Session, dir: string, led = false, timing?: SlowFrame): Promise<void> {
  if (!dir) return z.send(session, "Go where? (north, south, east, west, up, down)");
  const world = z.world!;
  // An animal path is a way only to someone who has watched it used (paths.ts).
  const exit = (world.exits.get(session.roomId) ?? []).find((e) => e.dir === dir) ?? paths.knownPath(z, session, dir);
  const tied = exit ? null : goodleave.tiedLine(z, session.roomId, dir); // cord across it (goodleave.ts)
  if (tied) return z.send(session, tied);
  if (!exit) return z.send(session, caveShift.fallenLine(z, session.roomId, dir) ?? caveShift.slabLine(z, session.roomId, dir) ?? bridge.gapLine(z, session.roomId, dir) ?? "There is no way " + dir + " from here.");
  // Silk across the way holds you a moment, or burns at your light (cavework.ts).
  if (cavework.silkStops(z, session, exit.to_room, z.carriesLight(session))) return;
  // THE DOOR FIRST (rome, 2026-10-22: he walked north and south out of his own
  // den without ever opening it). Calm, you go out through the door ('out'),
  // the way you came in. With something in there with you, a direction is
  // still a way out - you go through the doorway at a run - because a shut
  // door must never be a trap with you on the wrong side of it.
  if (den.insideOf(z, session.pubkey) && !z.inCombat(session))
    return z.send(session, "The door is shut behind you. ('out' to step back onto the ground.)");
  // The quicksand has your leg: no step anywhere until it lets go.
  if (events.quicksandHolds(z, session)) return;

  // THE TIDE SHUTS THE LOW ROAD. The salting way into the mountain crosses
  // ground the sea still visits, and unlike the causeway there is no stone road
  // under it to wade along — so this is refused rather than taxed. It is the
  // second door to the hill and never the only one: the Shingle Stair is dry
  // shingle well above any tide, so a shut salting is a longer walk and never a
  // locked region. The tide posts around the crossing read the water exactly,
  // which makes this a thing you can plan around rather than a thing that
  // happens to you.
  //
  // IT TESTS THE ROOM YOU ARE GOING TO, NEVER THE ONE YOU ARE IN, and that is
  // deliberate: caught out on the flat by a tide that came in behind you, you
  // can always walk out of it. The water bites while you stand in it (SEA_BITE)
  // and the way you came is still open. A shut way must never be a closed door
  // with somebody already on the wrong side of it.
  // ...and the cave's low ways full to the roof with the wood's rain (cave-shift.ts):
  // the same law, the room you go to, never the one you are in.
  if (events.wayUnderWater(z, exit.to_room)) {
    if (caveShift.floodShut(z, exit.to_room)) return z.send(session, caveShift.shutLine(dir), "dmgin");
    if (bridge.wathShut(z, exit.to_room)) return z.send(session, bridge.wathLine(dir), "dmgin");
    if (wildPlaces.drowned(z, exit.to_room)) return z.send(session, wildPlaces.drownedLine(dir), "dmgin"); // behind the heapers' dam
    return z.send(session, [
      `The way ${dir} is under water. Not a channel with a bottom you could find — the whole flat is sea, moving, with the tops of the reeds combing through it and no line anywhere in it to walk.`,
      `It will go out. It always does.`,
    ].join("\n"), "dmgin");
  }

  // THE PACK HAS THE GAPS. Every wolf past the first stands in a way out, and
  // that way out is shut while it does. Never all of them (ai.heldExits caps at
  // one short), so this is always a narrowing and never a cage — but the door
  // they left you is the door THEY chose.
  const held = ai.heldExits(z, session);
  const holder = held.get(dir);
  if (holder) {
    const open = (world.exits.get(session.roomId) ?? []).map((e) => e.dir).filter((d) => !held.has(d));
    return z.send(session, [
      `${cap(holder)} is standing in the gap ${dir}, side-on, not even looking at you. That way is shut.`,
      open.length === 1
        ? `They have left you ${open[0]}. That is not carelessness.`
        : `Still open: ${open.join(", ")}.`,
    ].join("\n"), "dmgin");
  }

  // THE TOLL (tollmen.ts): past the Bridge-Holder only once he is paid.
  if (tollmen.bars(z, session, exit.to_room)) return;
  if (wildPlaces.bars(z, session, exit.to_room)) return; // the lake, and no boat (boat.ts)

  // Held by a drowned thing: you can't just walk off. Trying is a struggle —
  // sometimes you tear loose and go, sometimes it drags you back.
  if (session.seizedBy) {
    const grip = z.creatures.get(session.seizedBy);
    // The ferryman's grip rides the ROPE, not the room: he holds you on the
    // line even across the rooms he has hauled you along, so stepping out of
    // his room is not the same as stepping off his rope.
    const onRope = !!grip && grip.templateId === "the-drowned-ferryman";
    if (!grip || (!onRope && grip.roomId !== session.roomId)) {
      session.seizedBy = undefined;
    // The typed break reads weak-gripped the same way the tick's does (zone.ts)
    // — the grip is the animal's, not the command's.
    } else if (chance(SEIZE_BREAK_ODDS * (grip.traits?.includes("weak-gripped") ? MOB_WEAKGRIP_MULT : 1) * tollmen.gripMult(grip) * wildPlaces.gripMult(z, session, grip, true)
      + (z.wearsTrait(session, "slick") ? SLICK_BREAK_BONUS : 0))) {
      session.seizedBy = undefined;
      session.draggedRooms = 0;
      z.send(session, `You wrench free of ${tollmen.isTollman(grip.templateId) ? "the hook" : wildPlaces.gripWord(grip.templateId) ?? "its grip"}.`);
    } else {
      return z.send(session, `${cap(world.mobTemplates.get(grip.templateId)!.name)} drags you back — you can't break away yet.`);
    }
  }

  // A wounded leg doesn't stop you fleeing — it makes you limp clear first. In
  // a fight, the first attempt starts you dragging toward the exit; you break
  // away only once HOBBLE_FLEE_MS has passed, exposed the whole time. Out of
  // combat you just walk (a limp, not a scramble). Deterministic, never a
  // dice-block. limpingSince gone stale (a prior fight) resets to a fresh drag.
  if (session.hobbled && z.inCombat(session)) {
    const now = Date.now();
    if (!session.limpingSince || now - session.limpingSince > HOBBLE_FLEE_MS * 2) {
      session.limpingSince = now;
      z.sendStatus(session);
      return z.send(session, "Your wounded leg won't answer — you start dragging yourself toward the way out. It takes a moment. (keep at it to break away)", "dmgin");
    }
    if (now - session.limpingSince < HOBBLE_FLEE_MS) {
      return z.send(session, `You're still hauling your bad leg toward the way ${dir} — not clear yet.`, "dmgin");
    }
    session.limpingSince = undefined; // enough — you wrench free and go (hobble stays till you rest)
    z.send(session, "You drag your wounded leg into motion and break away.");
  }

  const doorKey = `${session.roomId}:${dir}`;
  if (exit.key_item === DEEP_HEART && !z.openDoors.has(doorKey)) {
    // The corpse-key door: it takes a heart, and only a fresh one. No hoarded
    // key works here — you had to face the deep for this, and be quick with it.
    const hearts = session.items.filter((c) => c.itemId === DEEP_HEART);
    if (!hearts.length) {
      return z.send(session, `A black iron door bars the way ${dir}, and cold pours up from under it. It has no keyhole. It wants something of the deep pressed to it — and still cold.`, "dmgin");
    }
    // THE FRESHEST HEART IN HAND (2026-08-20). The door used to take the FIRST
    // heart row in the pack — a spoiled one in front silently wasted the fresh
    // one behind it. Pick the most recently cut instead; a heart with no known
    // hour reads as no hour (the door's old "can't tell → not fresh" rule).
    const heart = hearts.reduce((best, c) => ((c.acquiredAt ?? -Infinity) > (best.acquiredAt ?? -Infinity) ? c : best), hearts[0]);
    const cut = heart.acquiredAt;
    const fresh = cut !== undefined && Math.floor(Date.now() / 1000) - cut < HEART_FRESH_SEC;
    // The offering leaves the hand FIRST, before the D1 await — the cook/cure
    // guard (2026-08-20): a racing second frame resolves nothing and refuses
    // before touching anything, so one heart can never be pressed twice.
    const heartIdx = session.items.indexOf(heart);
    if (heartIdx === -1) return z.send(session, "The heart is already gone from your hand.");
    session.items.splice(heartIdx, 1);
    if (heart.serial !== null) {
      movePhase(timing, "moveVoidMint");
      await voidMint(z.env.DB, heart.serial); // a stray seal cracks with the offering
    }
    movePhase(timing, "moveRemoveHeart");
    await removeItemRow(z.env.DB, heart.rowId);
    movePhase(timing, "moveChecks");
    if (!fresh) {
      return z.send(session, `You press the heart to the door — but the cold has gone out of it, and it's soft, grey, spoiled. The door does not stir. The slime sloughs from your hand and is gone.`, "dmgin");
    }
    // Once opened, open for everyone — but a heart buys a WINDOW, not a
    // thoroughfare: the iron remembers its shape (the zone tick re-seals it).
    // Only the way DOWN is barred; the-descent's way up is unkeyed, so the
    // door shutting never seals anyone below.
    z.openDoors.add(doorKey);
    z.doorCloseAt.set(doorKey, Date.now() + DEEP_DOOR_OPEN_MS);
    z.send(session, "You press the still-cold heart to the black door. For a moment nothing — then the door *takes* it, drinks the cold clean out of it, and grinds open. The iron will remember its shape before long — but it only ever bars the way down.", "unlock");
    z.roomFeed(session.roomId, `${session.name} presses something to the black door, and it grinds open.`, session.pubkey, false);
    z.roomSound(session.roomId, "Iron grinds against stone, {dir}.");
    z.creatureNoise(session.roomId);
  } else if (exit.key_item === RIDDLE_DOOR_KEY && !z.openDoors.has(doorKey)) {
    // THE DOOR THAT ASKS. Its riddle turns over on a slow clock, and it is
    // answered with `say` — cmdSay is the only hand that opens it. Wrong
    // answers are answered, never punished; after enough of them it hints.
    const i = Math.floor(Date.now() / RIDDLE_ROTATE_MS) % RIDDLES.length;
    return z.send(session, RIDDLE_ASK.replace("{q}", RIDDLES[i].q), "study");
  } else if (exit.key_item === MOON_DOOR_KEY) {
    // THE MOON DOOR keeps no state: the moon IS the state. Any full moon, the
    // red one included (rome, 2026-10-21 - it was shut under the blood moon).
    if (!isNight() || !isFullMoon()) {
      return z.send(session, "The black door will not move. The moon cut into it is dark, and the iron is cold against your hand.", "dmgin");
    }
    // open — fall through and walk
  } else if (exit.key_item === TIDE_DOOR_KEY) {
    // THE TIDE DOOR keeps the silt: the sea buries the sill every tide, and
    // the door opens for whoever digs it clear while the water is out. The
    // digging is `pry`'s work (cmdUnlock); this is only the door's refusal.
    if (events.seaLevel(z) > 0) {
      return z.send(session, "The door is under water — the sea stands over its sill, and it will not open against its own weight. When the water goes out, the door is there, and so is the silt. (pry the door while the water is out)", "dmgin");
    }
    if (z.tideSilt > 0) {
      return z.send(session, `The door will not move — ${tideSiltLine(z.tideSilt)}. Pry it clear while the water is out.`, "dmgin");
    }
    // open — fall through and walk
  } else if (exit.key_item === BELL_DOOR_KEY) {
    // THE BELL DOOR keeps no state: the bell IS the state. It opens with the
    // ringing and holds through the quiet after — and the bell rings only
    // while the last watchman lives to ring it from his turret far above — the
    // one mob in this world worth leaving standing. He is not irreplaceable:
    // his respawn is 1800s (mig 287, raised from 120s, which was inside the
    // bell's own fifteen-minute grace and therefore cost nothing at all). What
    // thirty minutes buys is that killing him in the three quarters of an hour
    // before a ring costs that ring outright — so the consequence belongs to
    // whoever knows the hours, and to nobody else.
    if (events.bellOpen(z)) {
      // open — fall through and walk
    } else if (z.events.get("bell")?.phase === "telegraph") {
      return z.send(session, "The hatch overhead is trembling in its frame, and it will not move.", "dmgin");
    } else {
      // ONE REFUSAL, NOT THREE. There used to be a separate line for "the watch
      // is dead" that said so outright — which handed a player the whole rule
      // for the price of walking into a room. Both branches now say the same
      // thing because the hatch says the same thing either way: it does not
      // open to you. Whether anybody is alive to ring for it is something to
      // be worked out, not read off a refusal.
      return z.send(session, "The hatch overhead will not move. It has no lock to force and no latch to turn, and it does not answer to any hand.", "dmgin");
    }
  } else if (exit.key_item === cave.RING_KEY && !z.openDoors.has(doorKey)) {
    // THE BREATHING STONE (cave.ts): the way down is a stone of the ring, pried up.
    // The way back up from under it is never shut, so nobody is sealed below.
    if (session.roomId === cave.RING_ROOM) return z.send(session, cave.RING_SHUT, "dmgin");
  } else if (exit.key_item === goodleave.LOCK_UP_KEY && !z.openDoors.has(doorKey)) {
    movePhase(timing, "moveLock");
    if (!(await goodleave.openLockUp(z, session, doorKey))) return; // one key, one opening (goodleave.ts)
    movePhase(timing, "moveChecks");
  } else if (exit.key_item === BEAST_PATH_KEY) {
    // A KNOWN ANIMAL PATH: no door, no key. It was only found here because you
    // have seen it used; walk on.
  } else if (exit.key_item && exit.key_item !== DEEP_HEART && !z.openDoors.has(doorKey)) {
    if (!session.items.some((c) => c.itemId === exit.key_item)) {
      const key = world.itemTemplates.get(exit.key_item);
      return z.send(
        session,
        `A black iron door bars the way ${dir}. It wants ${key ? key.name : "a key"} you do not carry.`,
      );
    }
    // Once opened, open for everyone — until what lives beyond it returns.
    z.openDoors.add(doorKey);
    z.send(session, "The key turns of its own accord. The black door grinds open — and stays open.");
    z.roomFeed(session.roomId, "The black iron door grinds open.", session.pubkey);
    z.roomSound(session.roomId, "Iron grinds against stone, {dir}.");
    z.creatureNoise(session.roomId);
  }

  // A ROOM IS NEVER BARRED ANY MORE — A DOOR IS (mig 172). While a holding was
  // one house, barring it barred the whole ROOM, which meant one nomad with a
  // piece of iron could shut a public street. The site model puts the bar back
  // where it belongs: on the door of the den itself. So walking on is never
  // refused; it just takes you out of your own doorway first, because you cannot
  // leave the ground without stepping onto it.
  den.leaveDen(z, session.pubkey);

  // THE FEN CARRIES YOU, NOT YOUR GOODS (zone-data.FEN_CARRY_CAP). Checked
  // before anything that could cost you a beat, like the old den bar was: you
  // never pay a parting blow or wake a listener walking at water that was never
  // going to take you. It fires on ENTERING any fen room, from either side, so
  // there is no halfway and no privileged direction — goods do not move west
  // through here and they do not move east.
  if (FEN_ROOMS.has(exit.to_room) && !FEN_ROOMS.has(session.roomId)) {
    const goods = fenGoods(z, session);
    if (goods > FEN_CARRY_CAP) {
      return z.send(session, [
        `You get a boot in and feel the ground take it, and go on taking it. With ${goods} things on your back you would not come up.`,
        `The fen carries a man and what keeps him alive — food, torches, dressings, and no more than ${FEN_CARRY_CAP} things besides. Everything else goes round by the road.`,
      ].join("\n"));
    }
  }

  // THE BEAM-WALK (2026-09-01): eight inches of iron and nothing to hold, and
  // the wind has an opinion about it. Crossing in a gale is a fall waiting —
  // unless a cord goes with you: a hempen cord buys one safe crossing, spent on
  // the far side. The hazard exists only when the weather says so, and the way
  // is never shut.
  //
  // UP HERE WITH THE FEN, and for the fen's own stated reason: a step that does
  // not happen must not cost a beat. Below the disengage — where this began —
  // the fall returned AFTER cmdGo had already dropped every hunter's lock, told
  // them you had broken away, rolled the exit listener (which can swing, and
  // can kill), cleared every creature's target on you, cleared your stagger and
  // swept your open trade. Then you did not move. That made a failed crossing a
  // free aggro wipe on demand, repeatable, for five hp that Math.max floors so
  // it can never kill you.
  movePhase(timing, "moveBridge");
  if (await bridge.comesOff(z, session, exit.to_room)) return; // the north road's bridge, on bare beams (bridge.ts)
  movePhase(timing, "moveChecks");
  if (exit.to_room === BEAM_ROOM && events.windy(z, exit.to_room)) {
    const cord = session.items.find((c) => c.itemId === "hempen-cord");
    if (!cord) {
      if (chance(BEAM_FALL_ODDS)) {
        session.hp = Math.max(1, session.hp - BEAM_FALL_DMG);
        z.send(session, "You set out along the beam and the wind finds you at the middle — no rail, no rope, and the opinion it has about you is final. You come off the iron, and the fall hurts in a way that will be worse tomorrow.", "dmgin");
        z.roomFeed(session.roomId, `${session.name} goes out onto the beam in the wind — and comes off it.`, session.pubkey, false);
        z.sendStatus(session);
        return;
      }
      z.send(session, "You cross the beam with your arms out and your eyes on the far pier, and the wind lets you off with a shove and a warning.", "gain");
    } else {
      const idx = session.items.indexOf(cord);
      session.items.splice(idx, 1);
      movePhase(timing, "moveRemoveCord");
      await removeItemRow(z.env.DB, cord.rowId);
      movePhase(timing, "moveChecks");
      z.send(session, "You rope yourself to the beam with the cord and go across hand over hand, and the wind can have its opinion — the cord has the weight of you, and it was always going to hold. It parts at the far side, spent.", "gain");
      z.roomFeed(session.roomId, `${session.name} crosses the beam roped to it, and the wind gets nothing.`, session.pubkey, false);
    }
  }

  // A SENTINEL guards the way deeper. Asleep, you can step over it — and that
  // rouses it (you've opened the deep, and now it's up for whoever comes next).
  // Awake, it bars the descent outright: the only way down is to put it down.
  // And awake, NO crossing of its room is free — see the toll below.
  const guard = firstCreature(z,
    (c) => c.roomId === session.roomId && SENTINELS.has(c.templateId),
  );
  const guardWasAwake = !!guard && z.sentinelAwake(guard); // read BEFORE the tiptoe wakes it — the first slip past stays free
  if (guard && DEEP_ROOMS.has(exit.to_room)) {
    const gt = world.mobTemplates.get(guard.templateId)!;
    const heads = HOUND_HEADS.get(guard.templateId) ?? "all three heads";
    if (guardWasAwake) {
      return z.send(session, `${cap(gt.name)} is awake and bars the stair, ${heads} low and watching. There is no slipping past it now — put it down, or turn back.`, "dmgin");
    }
    guard.wakeUntil = Date.now() + HOUND_WAKE_MS; // step over it and it stirs
    z.send(session, `You pick your way over ${gt.name}, breath held. Behind you, ${heads} lift as one — the deep is open, and it is awake.`, "seize");
    z.roomFeed(session.roomId, `${cap(gt.name)} wakes with a low, tripled growl.`, session.pubkey, false); // local: mob reaction
    z.roomSound(session.roomId, "A low growl rolls up from {dir} — something big, and awake.");
  }

  // A TREASURY DOOR: the room beyond is some boss's hoard, and the way in stays
  // shut while its keeper lives in THIS room — the exit carries no key because
  // the keeper IS the lock. No sleeping tiptoe here (a king on his throne is not
  // a hound on a stair): the way down opens over his body, or not at all.
  const keeperId = TREASURY_DOORS.get(exit.to_room);
  if (keeperId) {
    const keeper = firstCreature(z, (c) => c.roomId === session.roomId && c.templateId === keeperId);
    if (keeper) {
      const kt = world.mobTemplates.get(keeper.templateId)!;
      return z.send(session, `${cap(kt.name)} stirs on the throne, and the dark between you and the way ${dir} is suddenly full of him. What he took to the grave, he keeps. The way opens over his body, or not at all.`, "dmgin");
    }
    // WHICHEVER KING THE DICE SEATED (2026-09-26). The kings have rooms of their
    // own now (VARIANT_HOMES), so the throne can stand empty while the Drowned God
    // or the Marrow-King holds the deep from somewhere else. The hoard is still
    // his: it stays shut while any king of the line lives, wherever he sits.
    const reigning = firstCreature(z, (c) => (z.variantBase.get(c.templateId) ?? c.templateId) === keeperId);
    if (reigning) return z.send(session, `The way ${dir} is shut fast, and does not give.`);
  }

  // The gate toll: an awake sentinel holds the door, and nothing walks its room
  // without feeling teeth on the way out — whichever way out. One mitigated
  // bite per crossing (jaws that bleed roll their bleed too). The sleeping
  // tiptoe above stays the one free pass, and it costs the waking; the generic
  // parting blow below excludes the sentinel so one crossing never pays the
  // same jaws twice.
  if (guard && guardWasAwake) {
    const gt = world.mobTemplates.get(guard.templateId)!;
    exhaustion.creatureAttempt(guard, Date.now());
    let bite = exhaustion.creatureDamage(guard, randInt(gt.dmg_min, gt.dmg_max));
    bite = Math.max(1, Math.round(bite * ARMOR_K / (z.equippedArmor(session) + ARMOR_K)));
    bite = Math.max(1, Math.round(bite * STANCE[session.stance].def));
    session.hp -= bite;
    notOut(z, session);
    z.send(session, `${cap(gt.name)} holds its post — and one head snaps out as you pass, jaws closing for ${bite}. [${hpLabel(session.hp, session.maxHp)}]`, "dmgin");
    z.roomFeed(session.roomId, `${cap(gt.name)} snaps at ${session.name} as they pass.`, session.pubkey, false);
    if (session.hp <= 0) {
      movePhase(timing, "moveDeath");
      await z.onPlayerDeath(session, gt);
      return;
    }
    z.openWound(session, gt);
  }

  const wasFighting = z.inCombat(session);
  // Heavy mail turns blows, but it drags at the escape: leaving a fight in
  // weighted armor risks one parting strike on the way out. The quick flee
  // clean. (Armor still soaks it — that's what it's for.) A pack full of
  // loose iron drags the same — stripping down buys nothing while you're
  // still hauling the armory. `drop` it, or pay the toll.
  const partingOdds = z.wearsTrait(session, SIG.unparted) ? 0 : Math.min(PARTING_CAP, moveLoad(z, session) * PARTING_PER_WEIGHT); // SIGNATURE: the great shell
  const dragLine = z.wornWeight(session) > 0 ? "The mail drags at you" : z.packIsIron(session) ? "The pack's iron drags at you" : "The pack's haul drags at you";
  if (wasFighting && partingOdds > 0 && chance(partingOdds)) {
    const striker = [...z.creatures.values()].find(
      (c) => c.roomId === session.roomId && (c.target === session.pubkey || c.id === session.target)
        && !(guardWasAwake && c.id === guard!.id), // the sentinel already took its toll above
    );
    if (striker) {
      const stmpl = world.mobTemplates.get(striker.templateId)!;
      exhaustion.creatureAttempt(striker, Date.now());
      let pdmg = exhaustion.creatureDamage(striker, randInt(stmpl.dmg_min, stmpl.dmg_max));
      pdmg = Math.max(1, Math.round(pdmg * ARMOR_K / (z.equippedArmor(session) + ARMOR_K))); // % mitigation, never immunity
      pdmg = Math.max(1, Math.round(pdmg * STANCE[session.stance].def));
      session.hp -= pdmg;
      notOut(z, session);
      z.send(session, `${dragLine} — ${stmpl.name} lands a parting blow for ${pdmg}. [${hpLabel(session.hp, session.maxHp)}]`);
      if (session.hp <= 0) {
        movePhase(timing, "moveDeath");
        await z.onPlayerDeath(session, stmpl);
        return;
      }
    }
  }
  // A wanderer breaking from another wanderer pays the same mail-tax: if your
  // load drags, the hunter gets one parting cut (the quick flee clean). Then
  // the exchange ends both ways — the chase is a walk, and re-engaging in the
  // next room is a fresh deliberate act, ambush rules and all.
  const hunter = [...z.sessions.values()].find(
    (s) => s.pvpTarget === session.pubkey && s.roomId === session.roomId && s.hp > 0 && pvp.isPvp(s) && pvp.isPvp(session),
  );
  if (hunter && partingOdds > 0 && chance(partingOdds)) {
    const hw = z.equippedItem(hunter, "weapon");
    let pdmg = randInt(PLAYER_DMG_MIN, PLAYER_DMG_MAX) + (hw ? z.effDmg(hw) : 0);
    pdmg = Math.max(1, Math.round(pdmg * ARMOR_K / (z.equippedArmor(session) + ARMOR_K)));
    pdmg = Math.max(1, Math.round(pdmg * STANCE[session.stance].def));
    pdmg = exhaustion.playerDamage(pdmg, hunter.exhaustion);
    session.hp -= pdmg;
    z.send(session, `${dragLine} — ${hunter.name} lands a parting cut for ${pdmg}. [${hpLabel(session.hp, session.maxHp)}]`, "dmgin");
    z.send(hunter, `You open ${session.name} as they break away — ${pdmg}.`, "dmgout");
    if (session.hp <= 0) {
      movePhase(timing, "movePvpDeath");
      await pvp.pvpKill(z, hunter, session);
      return;
    }
  }
  session.pvpTarget = null;
  for (const s of z.sessions.values()) {
    if (s.pvpTarget === session.pubkey && s.roomId === session.roomId) {
      s.pvpTarget = null;
      z.send(s, `${session.name} breaks away.`);
    }
  }

  // What you're wearing decides how quietly you move — one figure for BOTH
  // ends of the step, so slipping out obeys the same law as slipping in
  // (rome, 2026-07-30: the exit roll used to ignore load entirely, so light
  // gear bought you a quiet arrival and nothing at all on the way out).
  // The Pale Tread makes no sound at all (2026-12-02): nothing in the room
  // hears you go or come, where quiet soles only halve it. SIGNATURE: the pale tread
  const stealthMult = z.wearsTrait(session, SIG.silent) ? 0
    : Math.max(ENTRY_STEALTH_MIN, Math.min(1, moveLoad(z, session) / DODGE_ZERO_AT));
  // Before you slip out, a dormant listener may hear you move for the door
  // and swing as you go — you still leave (if you live), but not always clean.
  // A death sets hp back to full and moves you to a gate, so "felled" is read
  // off the death count, not hp (B39: hp <= 0 never held, and the dead walked on).
  movePhase(timing, "moveExitWake");
  const deathsBefore = session.deaths;
  if (await ai.wakeListeners(z, session, session.roomId, WAKE_EXIT * stealthMult, "hears you move — and swings as you slip past!")) {
    if (session.deaths !== deathsBefore || session.hp <= 0) return; // felled on the way out
  }
  movePhase(timing, "moveCross");
  session.target = null;
  session.staggered = false; // the opening closes behind you
  session.buying = undefined; // walk off mid-trade and the keeper sweeps it back
  for (const c of z.creatures.values()) {
    if (c.target === session.pubkey && c.roomId === session.roomId) {
      styles.lostPrey(z, c, session, Date.now()); // a cat does not let you go: it follows (styles.ts)
      c.target = null;
    }
  }

  const from = session.roomId;
  session.roomId = exit.to_room;
  if (!led) follow.walkedAlone(z, session); // a room entered on your own ends a follow (follow.ts)
  if (z.activity) z.activity.movedRooms++;
  den.rattle(z, session.roomId, session.pubkey); // a bone rattle on a door here hears you come
  // ...and stakes in the ground here find you first, once a night (mig 327).
  const staked = den.stakesBite(z, session.roomId, { pubkey: session.pubkey, name: session.name, hp: session.hp, maxHp: session.maxHp });
  if (staked) {
    session.hp -= staked;
    z.send(session, "Your foot goes onto something sharp in the dark: a stake, driven in and angled out. It goes in deep before you can stop.", "dmgin");
    z.sendStatus(session);
  }
  tollmen.walked(z, session, from); // the toll is for one crossing (tollmen.ts)
  goodleave.walked(z, session, from); // whoever was lying there gets up (goodleave.ts)
  wildPlaces.walked(z, session, from); // the stag, and the Huntsman on your trail (wild-places.ts)
  gaze.walkedOff(z, session, from, Date.now()); // a gaze-hound runs down whoever turns away (gaze.ts)
  ai.shadowFollow(z, session, from, session.roomId, Date.now()); // a wolf testing you comes after
  session.movedAt = Date.now();
  // Charge only a completed step, after every blocked-exit/failed-flight check.
  // THE PACK TIRES THE WALK TOO (2026-12-04): a step costs the whole load, worn
  // plus the pack at half (loadOf, packWeight); the fight's exertion stays worn only.
  z.syncExhaustion(session, session.movedAt);
  exhaustion.walk(session.exhaustion!, z.loadOf(session), session.movedAt, z.wearsTrait(session, SIG.untiring) ? SIG_WALK_MULT : 1); // SIGNATURE: the carrier's mile
  if (!z.wearsTrait(session, SIG.trackless)) z.addTrace(session.roomId, { kind: "passage", at: Date.now() }); // SIGNATURE: the snow road
  // Standing in your own doorway IS the upkeep (mig 162). No rent, no chore —
  // walking home is the whole of it, and it writes at most once an hour.
  den.tend(z, session);
  // ...and if you left things on this ground under a roof you no longer hold,
  // the ground says so. Once, on arrival, and only where no door of yours
  // stands (den.shelfCall).
  void den.shelfCall(z, session);
  // A carried surveyor's map sets down every hall its carrier walks (the ink
  // lives with the copy — lore.inkRooms). One cheap INSERT the first time a
  // copy meets a room; pure cache after.
  movePhase(timing, "moveInk");
  await lore.inkRooms(z, session);
  movePhase(timing, "moveCross");
  // An open wound walks with you: every room you cross while bleeding takes a
  // drip trail — huntable (a scavenger's nose drifts to it), and readable by
  // anyone who looks. Run wounded and the dungeon can follow you home.
  if ((session.bleedTicks ?? 0) > 0) {
    // Both stones bleed: the room you crossed leaving AND the one you enter, so
    // a pursuer standing where you were wounded reads the trail and follows.
    z.addTrace(from, { kind: "drip", at: Date.now(), label: session.name });
    z.addTrace(session.roomId, { kind: "drip", at: Date.now(), label: session.name });
  }
  // Past the black door, going DOWN: every engraved piece carried writes a
  // descent into its ledger. The walk into the deep is a deed the steel keeps.
  if (`${from}:${dir}` === DEEP_DOOR_KEY) {
    for (const c of session.items) {
      if (c.loreId) {
        movePhase(timing, "moveDeeds");
        await deedsBump(z.env.DB, c.loreId, "descents");
      }
    }
  }
  movePhase(timing, "moveRoom");
  z.actorFeed(session, from, `${session.name} ${wasFighting ? "flees" : "leaves"} ${dir}.`, "who");
  z.actorFeed(session, session.roomId, `${session.name} arrives.`, "who", false); // local only — "leaves <dir>" already carries the move to the feed
  // Status first, so the client learns the room's name before the room text
  // prints — the name line paints gold even the very first time you see it.
  z.sendStatus(session);
  z.send(session, z.enterDescribe(session));
  cough.noteCold(z, session); // walked into the cold, or out of it
  movePhase(timing, "moveContext");
  // A man at his fire notices you come in. Mostly he doesn't (BURNER_NOD_ODDS)
  // — a gesture every time you walk through would be a machine, not a man.
  if (z.roomHasFirekeeper(session.roomId) && chance(BURNER_NOD_ODDS)) {
    z.send(session, pick(BURNER_NODS), "amb");
  }
  // Carrying an open flame out under the downpour: the rain takes it.
  events.rainSoaksTorch(z, session);
  // Carrying one down into the deep's exhale: the cold current takes it.
  events.exhaleSnuffsTorch(z, session);
  // Wading into the tide with one: the water takes it.
  events.tideSoaksTorch(z, session);
  // And while the crows hold the sky, every open-ground move is called out.
  events.crowsMark(z, session);
  // And the quicksand flat may take a leg as you step onto it.
  events.quicksandTakes(z, session);
  // The load can't move silent: worn plate clanks, loose pack-iron knocks, and
  // the odds it carries to the next rooms — and rouses everything with ears where
  // you land — SCALE with the load (rome, 2026-07-19). Cloth is dead quiet and
  // sneaks; full plate broadcasts every step. Worn mass reads as armor, the pack
  // as loose iron.
  const noiseOdds = z.wearsTrait(session, SIG.silent) ? 0 // SIGNATURE: the pale tread
    : Math.min(NOISE_CAP, NOISE_FLOOR + z.loadOf(session) * NOISE_PER_WEIGHT)
    * (events.snowed(z, session.roomId) ? SNOW_NOISE_MULT : 1); // the season wraps every sound (5d)
  if (chance(noiseOdds)) {
    // The flavor has to name what's actually heavy on you, or a rock-and-shield
    // delver with no armor gets told his "armor rings" (Lunapilot, 2026-07-20).
    // Worn plate is one sound; the weapon and shield in your hands are another;
    // a loaded pack is another; a naked delver is a turned stone.
    // THE HEAVIEST PART SPEAKS (2026-12-04): the pack counts now, so a light
    // coat under a full pack is the pack's sound, and a pack of furs is no iron.
    const armorWt = z.wornArmorWeight(session);          // helm/body/cloak/feet
    const heldWt = z.wornWeight(session) - armorWt;      // the weapon + shield in hand
    const packWt = z.packWeight(session);                // the pack, at the half it counts
    const loudest = armorWt > 0 && armorWt >= packWt && armorWt >= heldWt ? "armor"
      : packWt > 0 && packWt >= heldWt ? (z.packIsIron(session) ? "iron" : "haul")
      : heldWt > 0 ? "held" : "bare";
    const plate = armorWt >= ARMOR_PLATE_KG; // worn armor past a mail coat's weight is plate, and mail under it
    z.roomSound(session.roomId, loudest === "armor"
      ? plate ? "The clank and grind of armor plate, {dir} — someone moving heavy and unhurried."
        : "The shift and clink of armor, {dir} — someone moving."
      : loudest === "haul"
        ? "The creak and shift of a heavy pack, {dir} — someone moving under a load."
        : loudest === "bare"
          ? "A stone knocked loose, {dir} — someone moving."
          : "The knock and shift of loose iron, {dir} — someone moving under a load.",
      undefined, undefined, false, loudest === "armor" ? { act: plate ? "platenear" : "mailnear" } : undefined,
      { hears: (s) => hearsWalker(s, session.pubkey, Date.now()) });
    z.creatureNoise(session.roomId);
    // You hear your OWN racket too — the noise the load law makes was invisible to
    // the person making it, so a heavy delver watched things wander in for no
    // stated reason (rome, 2026-07-19). Throttled, and flavoured by what's loud:
    // worn plate, the gear in your hands, the loose pack-iron, or — bare — a stone.
    const now = Date.now();
    if (now - (session.loudSelfAt ?? 0) >= LOUD_SELF_COOLDOWN_MS) {
      session.loudSelfAt = now;
      const foot = footfall(wordsOf(session.roomId, z.regionOf(session.roomId)) as Region);
      z.send(session, loudest === "armor"
        ? "Your armor knocks and creaks as you go — that carried far."
        : loudest === "held"
          ? "The gear in your hands knocks and shifts as you go — that carried far."
          : loudest === "iron"
            ? "The iron in your pack knocks and shifts — that carried far."
            : loudest === "haul"
              ? "Your pack creaks and shifts under its load — that carried far."
              : `${foot} — a small sound, but it carried.`,
        // ...and with sound on you hear it
        loudest === "armor" ? `amb sfx-${plate ? "platewalk" : "mailwalk"}` : "amb");
    }
  }
  z.refreshRoomCtx(from);
  z.refreshRoomCtx(session.roomId);
  movePhase(timing, "moveGrudges");
  await ai.provokeGrudges(z, session, true); // you walked in — a grudge-holder gets the jump
  movePhase(timing, "moveFlee");
  await ai.waryBolt(z, session, stealthMult); // on hunted ground the prey are gone before you are in
  // …and a dormant listener might just catch the sound of your arrival — but a
  // light tread scales that roll DOWN (rome, 2026-07-19: the plate ninja is
  // dead). Cloth tiptoes past the sleeper; plate wakes the thing in the room.
  movePhase(timing, "moveEntryWake");
  await ai.wakeListeners(z, session, session.roomId, WAKE_ENTER * stealthMult, "twists toward the sound of you and lunges!");
  movePhase(timing, "moveFootfall");
  goodleave.footfall(z, session, stealthMult); // the bellman listens (goodleave.ts)
  cave.footfall(z, session, stealthMult); // the mole hounds hear you two rooms off (cave.ts)
  wildTraits.footfall(z, session, stealthMult); // long-eared and flame-drawn come (wild-traits.ts)
  cave.ringEntry(z, session); // the Ring of Nine's nearest stone sings under your foot (cave.ts)
  movePhase(timing, "movePlayerSave");
  await savePlayer(z.env.DB, session.pubkey, session.roomId, session.hp);
  movePhase(timing, "moveFollow");
  z.markSimDirty();
  await follow.after(z, session, from, dir); // whoever is following you comes after
}

// A wanderer's own words, in the world. The room hears them over the sockets —
// and that's now the whole of it (rome, 2026-07-21): `say` no longer hands a
// "gpub" frame back to the speaker's client at all, so nothing said in a room
// reaches a relay in any form, obfuscated or not. Two of you alone in the dark
// stays exactly that; shout/gatehouse speech still ride the relay-publish path
// (speechOut) unchanged — this is `say` alone, not a blanket speech policy.
// ---------------------------------------------------------------------------
// THE GESTURES (rome, 2026-08-30). See POSES in zone-data for why these are
// postures and not messages, and why there is no free-text emote.
// ---------------------------------------------------------------------------

// A posture is struck, not sent. It sets state the room renders afterwards, so
// the person who walks in two minutes later sees it — which is the whole
// difference between this and a line of chat. It drops the moment you do
// anything that counts as effort (dispatch, zone.ts), exactly as a rest does.
export function cmdPose(z: ZoneDO, session: Session, pose: "guard" | "lean" | "crouch"): void {
  if (z.inCombat(session)) return z.send(session, "Not with this going on.");
  if (session.resting) {
    session.resting = false;
    z.send(session, "You rise.");
  }
  const p = poseAtRoom(session.roomId, pose);
  // THE SAME WORD TWICE IS THE WAY OUT (rome, 2026-08-30). A posture keeps until
  // effort ends it, which left standing still as the one state you could not
  // leave without going somewhere. Typing it again releases it — no second verb,
  // nothing to remember, and it reads as the plain opposite of what you typed.
  if (session.pose === pose) {
    session.pose = undefined;
    session.poseAt = undefined;
    session.poseRef = undefined;
    z.send(session, p.end);
    z.roomFeed(session.roomId, p.endRoom.replace("{name}", session.name), session.pubkey, false);
    return z.sendStatus(session);
  }
  session.pose = pose;
  session.poseAt = undefined;
  session.poseRef = undefined;
  z.send(session, p.self);
  z.roomFeed(session.roomId, p.room.replace("{name}", session.name), session.pubkey, false);
  if (pose === "lean" && session.roomId === "the-passing-loop") {
    z.send(session, "From the other post comes a throat clearing. Then the creak of a loaded axle, waiting.");
  }
  if (pose === "crouch" && session.roomId === "the-gnaw-hole") {
    z.send(session, "Something sniffs at your left ear. A second sniff, just as interested, at your right.");
  }
  z.sendStatus(session);
}

// POINTING is the one gesture here that is a mechanic rather than a picture,
// and it exists because of a rule made four days ago: the doors no longer
// explain themselves (see nomad-dont-telegraph-mechanics). That left players
// with no way to tell each other about a thing without telling them how it
// works — and "there is something here" is exactly the shape of knowledge this
// world wants passed hand to hand, at the finder's discretion, in person.
//
// A hand out toward the black door says everything and gives away nothing. The
// pointing holds as a posture, so it is still there when somebody arrives.
//
// WHAT CAN BE POINTED AT is whatever the world already admits exists: a
// direction, a creature standing there, a thing on the floor, or any noun
// lookFeature answers to — which is every object the room prose has ever named.
// Nothing else. The refusal says nothing about what IS here.
export function cmdPoint(z: ZoneDO, session: Session, arg: string): void {
  if (z.inCombat(session)) return z.send(session, "Not with this going on.");
  // Bare `point` while already pointing lowers the hand — the same twice-typed
  // release the postures have. Bare with nothing to release still asks.
  if (!arg) {
    if (session.pose !== "point") return z.send(session, "Point at what?");
    session.pose = undefined;
    session.poseAt = undefined;
    session.poseRef = undefined;
    z.send(session, POSES.point!.end);
    z.roomFeed(session.roomId, POSES.point!.endRoom.replace("{name}", session.name), session.pubkey, false);
    return z.sendStatus(session);
  }
  const found = pointable(z, session, arg);
  if (!found) return z.send(session, "You look for it, and there is nothing there to put a hand toward.");
  const { what, ref } = found;
  if (session.resting) {
    session.resting = false;
    z.send(session, "You rise.");
  }
  const p = POSES.point!;
  const old = session.pose === "point" ? session.poseAt : undefined;
  // The same thing twice puts the hand down — the postures' own release rule,
  // and the only reading of "point at what you are already pointing at" that
  // isn't a no-op.
  if (old === what) {
    session.pose = undefined;
    session.poseAt = undefined;
    session.poseRef = undefined;
    z.send(session, p.end);
    z.roomFeed(session.roomId, p.endRoom.replace("{name}", session.name), session.pubkey, false);
    return z.sendStatus(session);
  }
  session.pose = "point";
  session.poseAt = what;
  session.poseRef = ref;
  // An arm already out does not start again. It swings across.
  z.send(session, old ? p.move!.replace("{old}", old).replace("{what}", what) : p.self.replace("{what}", what));
  z.roomFeed(session.roomId,
    (old ? p.moveRoom! .replace("{old}", old) : p.room).replace("{name}", session.name).replace("{what}", what),
    session.pubkey, false);
  z.sendStatus(session);
}

// The word that comes back is the PLAYER'S, not the world's, so a hand out
// toward "the black door" reads as the thing they saw and called that. Only its
// existence is checked against the world; nothing here echoes a noun the room
// does not already own.
// Returns the WORD to say and, where the thing is able to walk off, a referent
// to hold it by. A direction and a fixture get no referent: neither can leave.
function pointable(z: ZoneDO, session: Session, arg: string): { what: string; ref?: string } | null {
  const roomId = session.roomId;
  // A direction first — the commonest thing anybody points at, and the one that
  // needs no noun at all.
  const dir = DIRECTIONS[arg];
  if (dir) {
    const exits = z.world!.exits.get(roomId) ?? [];
    if (!exits.some((e) => e.dir === dir)) return null;
    return { what: `the way ${dir}` };
  }
  // Another wanderer, before the beasts: a person in the room is who you mean.
  for (const s of z.sessions.values()) {
    if (s.pubkey === session.pubkey || s.roomId !== roomId || !z.reachable(s)) continue;
    if (nameMatches(s.name, arg)) return { what: s.name, ref: `p:${s.pubkey}` };
  }
  if (wanderer.named(z, roomId, arg)) return { what: "the nomad", ref: "w:" };
  // Anything alive in the room, by its own name.
  for (const c of z.creatures.values()) {
    if (c.roomId !== roomId || c.hidden || z.mossUnseen(c, session)) continue;
    const t = z.world!.mobTemplates.get(c.templateId);
    if (t && nameMatches(t.name, arg)) return { what: t.name, ref: `c:${c.id}` };
  }
  // Anything lying on the floor.
  for (const itemId of z.ground.get(roomId) ?? []) {
    const t = z.world!.itemTemplates.get(itemId);
    if (t && nameMatches(t.name, arg)) return { what: t.name, ref: `g:${itemId}` };
  }
  // And every noun the world will let you look closer at — which is the whole
  // point: if `look door` answers here, `point door` must too.
  if (detail.lookFeature(roomId, z.regionOf(roomId), arg, z.world!.rooms.get(roomId)?.description ?? "")) return { what: `the ${arg.replace(/^the\s+/i, "")}` };
  return null;
}

// THE HAND FOLLOWS THE THING (rome, 2026-08-30). A posture keeps, which is its
// whole point, and that is exactly why a hand held out at something that has
// walked away is worse than no posture at all: the room goes on telling people
// you are pointing at a hind that left two minutes ago. So the referent is
// re-checked on the world's own beat, and the arm comes down on its own.
//
// Only three things can leave: a creature, a wanderer, a thing on the floor. A
// direction and a fixture carry no referent and are never checked — the way
// north does not wander off, and neither does the door.
export function pointStillThere(z: ZoneDO, session: Session): boolean {
  const ref = session.poseRef;
  if (!ref) return true;
  const [kind, id] = [ref.slice(0, 1), ref.slice(2)];
  if (kind === "c") {
    const c = z.creatures.get(id);
    return !!c && c.roomId === session.roomId && !c.hidden;
  }
  if (kind === "p") {
    const s = z.sessions.get(id);
    if (!s) return false;
    // At the fire, "still here" means still by the fire — the gatehouse shares a
    // roomId with the gate outside it, so the frame is the test, not the room.
    return z.outOfWorld(session) ? z.outOfWorld(s) : s.roomId === session.roomId && z.reachable(s);
  }
  if (kind === "g") return (z.ground.get(session.roomId) ?? []).includes(id);
  if (kind === "w") return wanderer.isHere(z, session.roomId);
  return true;
}

// Drops it and says so. Named rather than inlined because the gatehouse needs
// the same words when somebody you had a hand out toward steps back into the world.
export function dropPoint(z: ZoneDO, session: Session, feed: (line: string) => void): void {
  const what = session.poseAt ?? "it";
  session.pose = undefined;
  session.poseAt = undefined;
  session.poseRef = undefined;
  z.send(session, `${cap(what)} is not there any more, and your hand comes down with it.`);
  feed(`${session.name}'s hand comes down — there is nothing at the end of it now.`);
  z.sendStatus(session);
}

// THE THREE THE WORLD ANSWERS. See zone-data for the rule these passed and the
// rest of the emote list failed. Each has an ordinary form and one form the
// world has an answer for; none of them awards anything, and that is deliberate.

// DANCE. If the summer circle is turning in this room, you are in it. The
// household's own dance holds their `danceUntil`, so that flag IS the window —
// no new state, no new clock, and the branch closes itself when the verse ends.
export function cmdDance(z: ZoneDO, session: Session, arg: string): void {
  if (z.inCombat(session)) return z.send(session, "Not with this going on.");
  const now = Date.now();
  const turning = [...z.creatures.values()].some(
    (c) => c.roomId === session.roomId && !!c.danceUntil && now < c.danceUntil,
  );
  if (turning) {
    z.send(session, DANCE_JOIN_SELF, "evt");
    z.roomFeed(session.roomId, DANCE_JOIN_ROOM.replace("{name}", session.name), session.pubkey, false, "evt");
    return;
  }
  z.send(session, pick(DANCE_ALONE));
  z.roomFeed(session.roomId, DANCE_ALONE_ROOM.replace("{name}", session.name), session.pubkey, false);
  if (session.roomId === "the-weigh-house") {
    z.send(session, z.burdened(session)
      ? "The plate goes down with a bang. From the empty weigh house a clerk calls, “Two journeys.”"
      : "The plate clicks under each foot. A dry voice in the empty weigh house calls, “One. One. One. Still one.”");
  } else if (session.roomId === "the-green") {
    z.send(session, "Halfway round the sitting stone you have to make room for another couple. Two cold hands let go of yours.");
  }
}

// KEEN. Reads the same traces the hollow read (ai.deadRemembers): a blood trace
// whose label names no creature in the world is a PERSON who died here, and the
// game has known their name all along. The one it will not soften is the stain
// with your own name on it.
export function cmdKeen(z: ZoneDO, session: Session, arg: string): void {
  if (z.inCombat(session)) return z.send(session, "You have not the breath for it.");
  const world = z.world!;
  const list = z.traces.get(session.roomId) ?? [];
  const creatureNames = new Set([...world.mobTemplates.values()].map((t) => t.name));
  const fallen = list.filter((tr) => tr.kind === "blood" && !!tr.label && !creatureNames.has(tr.label));
  if (fallen.length > 0) {
    const who = fallen[fallen.length - 1]!.label!;
    const own = who === session.name;
    z.send(session, own ? KEEN_OWN_SELF : KEEN_FALLEN_SELF.replace("{who}", who), "evt");
    z.roomFeed(session.roomId,
      (own ? KEEN_OWN_ROOM : KEEN_FALLEN_ROOM.replace("{who}", who)).replace("{name}", session.name),
      session.pubkey, false, "evt");
    // AND THE DEAD TAKE IT UP. deadRemembers has been doing this on a 2% idle
    // roll since it shipped; keening hands the player the first move. It must
    // be a thing that is NOT fighting you — a wight mid-lunge does not mourn.
    const hollow = [...z.creatures.values()].find(
      (c) => c.roomId === session.roomId && !c.target && !c.asleep && !c.hidden && !z.mossUnseen(c, session)
        && HOLLOW.has(z.variantBase.get(c.templateId) ?? c.templateId),
    );
    if (hollow) {
      const ht = world.mobTemplates.get(hollow.templateId)!;
      z.roomFeed(session.roomId, pick(KEEN_HOLLOW_JOIN).replace("{a}", cap(ht.name)), undefined, false, "evt");
    }
    return;
  }
  if (list.some((tr) => tr.kind === "remains")) {
    z.send(session, KEEN_DEAD_SELF);
    z.roomFeed(session.roomId, KEEN_DEAD_ROOM.replace("{name}", session.name), session.pubkey, false);
    return;
  }
  z.send(session, KEEN_EMPTY_SELF);
  z.roomFeed(session.roomId, KEEN_EMPTY_ROOM.replace("{name}", session.name), session.pubkey, false);
}

// SING. The marrow-song is a world arc with its own phases and its own cantor,
// and a player singing does not touch one of them: the entrancement stays the
// cantor's, the wake odds stay zero, the arc ends when it was always going to.
// This is a man singing along, and it is worth having for exactly that reason.
export function cmdSing(z: ZoneDO, session: Session, arg: string): void {
  if (z.inCombat(session)) return z.send(session, "You have not the breath for it.");
  if (events.deepRoom(z, session.roomId) && events.phaseOf(z, "song") === "active") {
    z.send(session, SING_SONG_SELF, "evt");
    z.roomFeed(session.roomId, SING_SONG_ROOM.replace("{name}", session.name), session.pubkey, false, "evt");
    return;
  }
  z.send(session, pick(SING_SELF));
  z.roomFeed(session.roomId, SING_ROOM.replace("{name}", session.name), session.pubkey, false);
}

// A COURTESY IS A MOMENT, NOT A POSTURE. It sets no state — you do it, the room
// sees it, it is over. `wave <name>` aims it; bare, it is given to the room.
// Nothing here refuses: you may greet an empty room, and you may wave with a
// sword in your fist. The world just says which of those it saw.
export function cmdCourtesy(z: ZoneDO, session: Session, kind: "wave" | "nod" | "brow", arg: string): void {
  const armed = kind === "wave" && !!z.equippedItem(session, "weapon");
  const lines = armed ? WAVE_ARMED : COURTESIES[kind]!;
  const folk = [...z.sessions.values()].filter(
    (s) => s.roomId === session.roomId && s.pubkey !== session.pubkey && z.reachable(s),
  );
  const mark = arg ? folk.find((s) => nameMatches(s.name, arg)) : undefined;
  if (arg && !mark) return z.send(session, "No one by that name is here.");
  if (mark) {
    z.send(session, lines.selfAt.replace("{who}", mark.name));
    z.send(mark, lines.toldAt.replace("{name}", session.name), "say");
    // The mark is skipped: they were told in the second person a line ago, and
    // hearing the room's third-person copy on top of it read as it happening twice.
    z.roomFeed(session.roomId, lines.roomAt.replace("{name}", session.name).replace("{who}", mark.name), session.pubkey, false, undefined, undefined, mark.pubkey);
    return;
  }
  z.send(session, lines.self);
  z.roomFeed(session.roomId, lines.room.replace("{name}", session.name), session.pubkey, false);
  if (greetAnswered(z, session)) return;
  const answer = LANDMARK_GREETINGS[session.roomId]?.[kind];
  if (answer && !z.inCombat(session) && z.litFor(session) && !events.foggy(z, session.roomId)) z.send(session, answer);
}

const LANDMARK_GREETINGS: Record<string, Partial<Record<"wave" | "nod" | "brow", string>>> = {
  "the-lochan": { wave: "Your reflection waves back. You put your hand down. It gives you one last little wave." },
  "the-ferryman-stone": { nod: "For the length of a nod there is a wet cap resting on the stone. Then just the dark oval it left." },
  "the-signal-mast": { wave: "Across the channel a red diamond goes up, dips to you and comes down. The one in the locker is still there." },
  "the-staithe-road": { wave: "One small wave climbs clear of the wrack line, touches the toe of your boot and goes back to sea." },
};

// WHO ANSWERS. Three registers, and which one you get is the tell — see the
// note on GREET_ANSWER in zone-data. Only ONE thing answers, the first found,
// because a room full of people all replying to one nod is a chorus and not a
// world. Nothing fixed on you answers: a man mid-lunge is not being polite.
function greetAnswered(z: ZoneDO, session: Session): boolean {
  for (const c of z.creatures.values()) {
    if (c.roomId !== session.roomId || c.target || c.hidden || c.asleep || z.mossUnseen(c, session)) continue;
    const id = z.variantBase.get(c.templateId) ?? c.templateId;
    const tmpl = z.world!.mobTemplates.get(c.templateId);
    if (!tmpl) continue;
    const line = GREET_ANSWER[c.templateId] ?? GREET_ANSWER[id]
      ?? GREET_WRONG[c.templateId] ?? GREET_WRONG[id]
      ?? (THIEVES.has(c.templateId) || THIEVES.has(id) ? pick(GREET_THIEF) : undefined)
      // The hollow last, so a man-shaped dead thing that has its OWN answer
      // written could still use it. None do yet; the silence is the point.
      ?? (HOLLOW.has(c.templateId) || HOLLOW.has(id) ? pick(GREET_SILENCE) : undefined);
    if (!line) continue; // an animal has no opinion about a nod
    z.send(session, line.replace("{a}", cap(tmpl.name)), "study");
    return true;
  }
  return false;
}

// BECKON is the summons, and it kept `hail`/`summon`/`come` when the wave went
// to the greeting — a raised hand means hello before it means come here. It is
// the "come here" this game had no word for, and it stays room-local like
// everything else that isn't a shout.
export function cmdBeckon(z: ZoneDO, session: Session, arg: string): void {
  const folk = [...z.sessions.values()].filter(
    (s) => s.roomId === session.roomId && s.pubkey !== session.pubkey && z.reachable(s),
  );
  const mark = arg ? folk.find((s) => nameMatches(s.name, arg)) : folk[0];
  if (!mark) {
    return z.send(session, arg ? "No one by that name is here." : "You raise a hand, and there is no one here to take it up.");
  }
  z.send(session, `You catch ${mark.name}'s eye and beckon them on.`);
  z.send(mark, `${session.name} catches your eye and beckons you on.`, "say");
  z.roomFeed(session.roomId, `${session.name} beckons ${mark.name} on.`, session.pubkey, false, undefined, undefined, mark.pubkey);
}

// A WHISTLE IS THE ONLY GESTURE THAT COSTS SOMETHING, and it is the reason the
// set is worth having at all. It is a deliberate noise in a world that has spent
// two years pricing noise: it rolls the same wake the rest of the game rolls,
// so it wakes what is sleeping in the room — and the mob audit just put a whole
// mountain of bedded game and a napping drake within reach of it.
//
// WHISTLE_WAKE sits at 0.7: louder than the door you leave by, just under a
// brawl. Felt soles still halve it, the bell still outshouts them, the fog still
// eats half of it — it is the same roll as everything else, and the same gear
// answers it. Nothing warns you what is asleep in here before you do it.
export async function cmdWhistle(z: ZoneDO, session: Session): Promise<void> {
  if (z.inCombat(session)) return z.send(session, "You have not the breath for it.");
  z.send(session, "You put two fingers to your teeth and whistle — one hard note, and it goes a long way.", "sfx-whistle");
  z.roomFeed(session.roomId, `${session.name} whistles — one hard note, and it goes a long way.`, session.pubkey, false, "sfx-whistle");
  // It carries through the wall, like the hyena's laugh: a signal you can set
  // for somebody a room away, and a thing that gives you away to whoever else
  // is listening. Both at once, which is the trade.
  z.roomSound(session.roomId, "A whistle carries {dir} — one hard note, and human.", undefined, undefined, false, { act: "whistle" });
  if (session.roomId === "the-passing-loop" && session.pose === "lean") {
    z.send(session, "“Right away.” A whole load of stone rattles past your elbow on wheels. You feel the post shake.");
  } else if (session.roomId === "the-rail-bed") {
    z.send(session, "Hoofbeats come up the strip of grass between the blocks. A warm nose goes through your pockets for an apple.");
  }
  await ai.wakeListeners(z, session, session.roomId, WHISTLE_WAKE, "comes awake at the whistle and turns on you!", true);
}

// THE HARMONICA. One of the keeper's tunes, or on the old drover's make one of
// his (drover.ts); with both in the pack, whichever you name, or either. The player sees the tab it is
// played from; the room sees only what it sounds like. Both lines carry the
// tune's number (harp-N beside sfx-harmonica), and the page plays that tune,
// so everyone hears the one the player printed.
// Music is a noise on purpose, like the whistle: it carries a room off and it
// wakes what sleeps here, a shade under a whistle.
const ALL_TUNES: { tab: string; what: string }[] = [...HARMONICA_TUNES, ...DROVER_TUNES, ...CHRISTMAS_TUNES]; // the page's HARP_TUNES, in its order
export function harmonicaTune(session: Session, arg = ""): { tab: string; what: string; cls: string } {
  const tin = session.items.some((c) => c.itemId === HARMONICA_ID), his = session.items.some((c) => c.itemId === DROVER_HARMONICA_ID);
  const t = pick(chance(CHRISTMAS_TUNE_ODDS) ? CHRISTMAS_TUNES : !his || (tin && /\b(tin|keeper)/i.test(arg)) ? HARMONICA_TUNES : !tin || /\bdrover/i.test(arg) ? DROVER_TUNES : [...HARMONICA_TUNES, ...DROVER_TUNES]);
  return { tab: t.tab.replace(/\*[\d.]+/g, ""), what: t.what, cls: `sfx-harmonica harp-${ALL_TUNES.indexOf(t)}` };
}
export function holdsHarmonica(session: Session): boolean {
  return session.items.some((c) => c.itemId === HARMONICA_ID || c.itemId === DROVER_HARMONICA_ID);
}
export async function cmdPlay(z: ZoneDO, session: Session, arg = ""): Promise<void> {
  if (await drover.play(z, session, arg)) return; // beside the old drover, at dusk
  if (!holdsHarmonica(session)) return z.send(session, "You have nothing to play.");
  if (z.inCombat(session)) return z.send(session, "You have not the breath for it.");
  const tune = harmonicaTune(session, arg);
  z.send(session, `You cup the harmonica in your hands and play ${tune.what}.\n  ♪ ${tune.tab} ♪`, tune.cls);
  z.roomFeed(session.roomId, `${session.name} plays ${tune.what} on a harmonica.`, session.pubkey, false, tune.cls);
  z.roomSound(session.roomId, "A harmonica plays {dir} — a thin, reedy tune, and human.", undefined, tune.cls.replace("sfx-harmonica", "feed"), false, { act: "harmonica" });
  await ai.wakeListeners(z, session, session.roomId, HARMONICA_WAKE, "comes awake at the music and turns on you!", true);
  beats.tuneHeard(z, session.roomId, Date.now()); // a bittern may boom in the quiet after (beats.ts)
}

export function cmdSay(z: ZoneDO, session: Session, msg: string): void {
  if (!msg) return z.send(session, "Say what?");
  // THE WORDS ARE SPOKEN FIRST, ALWAYS, and this order is the whole point. The
  // riddle door listens to the room — but LISTENING is not INTERCEPTING, and
  // making every word either an answer or nothing else turned the Buried Chapel
  // into a room where two people cannot talk to each other. It is a through-room
  // with two ordinary ways out, and the door's window is four minutes, so that
  // was a permanent silence in a corridor of the fortress. The door hears you
  // say it; so does everybody standing there.
  z.send(session, `You say: ${msg}`, "say");
  z.roomFeed(session.roomId, `${session.name} says: ${msg}`, session.pubkey, false, "say", { name: session.name, pk: session.pubkey });
  // ...AND THEN THE IRON ANSWERS. A right word buys a window — open for
  // everyone, the iron remembering its shape — and a wrong one is answered,
  // never punished, until the door takes pity and hints.
  const world = z.world!;
  const doorExit = (world.exits.get(session.roomId) ?? []).find((e) => e.key_item === RIDDLE_DOOR_KEY);
  if (!doorExit) return;
  const doorKey = `${session.roomId}:${doorExit.dir}`;
  if (z.openDoors.has(doorKey)) return;
  const i = Math.floor(Date.now() / RIDDLE_ROTATE_MS) % RIDDLES.length;
  // BOTH SIDES ARE NORMALISED. Stripping the article off only the ANSWER left
  // every "the ..." spelling in the tables unmatchable — "the moon" and "the lid"
  // were dead entries that could never fire, and any later one would have been
  // too. Now the table can be written however it reads best.
  const norm = (s: string) => s.toLowerCase().replace(/^(the |a |an )/, "").trim();
  const said = norm(msg);
  const patience = `${doorKey}|${session.pubkey}`;
  if (RIDDLES[i].a.some((ans) => norm(ans) === said)) {
    z.openDoors.add(doorKey);
    z.doorCloseAt.set(doorKey, Date.now() + RIDDLE_WINDOW_MS);
    z.riddleWrong.delete(patience); // answered: this wanderer's slate is clean
    z.send(session, RIDDLE_OPEN_LINE, "unlock");
    z.roomFeed(session.roomId, `${session.name} speaks to the black door, and it grinds open.`, session.pubkey, false);
    z.roomSound(session.roomId, "Iron grinds against stone, {dir}.");
    z.creatureNoise(session.roomId);
    return;
  }
  // PATIENCE IS PER WANDERER, not per door. Keyed by the door alone, two wrong
  // guesses by anyone put it into hint-only mode for EVERYBODY for the rest of
  // the wake — one person's fumbling handing the answer to every stranger who
  // walked in after them. The door is patient with each of you separately.
  const wrongs = (z.riddleWrong.get(patience) ?? 0) + 1;
  z.riddleWrong.set(patience, wrongs);
  z.send(session, wrongs >= RIDDLE_MOCK_AFTER ? pick(RIDDLE_MOCK) : pick(RIDDLE_WRONG), "study");
}

// FREE-FORM EMOTES (rome, 2026-11-03; reopening the 2026-08-30 ruling that
// there would be none). `emote crouches by the fire` and the room sees
// "Luna crouches by the fire". The worry then was a counterfeit telling: prose
// in the keeper's voice, worn by a player. So the line ALWAYS opens with the
// wanderer's own name, which cannot be left off, and it goes out as speech
// does (the "say" colour, the name in the speaker's key colour), never in the
// world's narration. It has to be SEEN, as a look has to: in the dark or the
// fog nobody can make it out. The room only, like `say`; nothing to a relay.
export const EMOTE_MAX = 240;
// IT READS AS A SENTENCE (rome, 2026-11-03: "emote hug iron" came out as
// "Gloambrook hug iron"). People type an emote the way they type a command, so
// the line is put right the way a reader would: the verb takes its -s ("hug"
// -> "hugs", "kiss" -> "kisses", "cry" -> "cries"; one already ending in s is
// left alone, so "looks" never becomes "lookss"), a short name for someone in
// the room becomes their whole name ("iron" -> "Irongate"). No stop is added
// at the end (rome, 2026-11-03): the line ends as typed. A leading "'s" or ","
// joins the name ("Luna's eyes narrow").
const EMOTE_IRREGULAR: Record<string, string> = { be: "is", am: "is", are: "is", have: "has", do: "does", go: "goes" };
function thirdPerson(verb: string): string {
  const lower = verb.toLowerCase();
  if (EMOTE_IRREGULAR[lower]) return EMOTE_IRREGULAR[lower];
  if (!/^[a-z]+$/.test(lower)) return verb;               // not a plain word: leave it as typed
  if (/(ss|sh|ch|x|z|o)$/.test(lower)) return verb + "es";
  if (/s$/.test(lower)) return verb;                       // already "hugs", "looks", "nods"
  if (/[^aeiou]y$/.test(lower)) return verb.slice(0, -1) + "ies";
  return verb + "s";
}
export function emoteLine(name: string, words: string, folk: string[] = []): string {
  const w = words.trim().replace(/\s+/g, " ").slice(0, EMOTE_MAX);
  if (!w) return name;
  if (/^('|,)/.test(w)) return `${name}${w}`;
  const parts = w.split(" ");
  // An adverb first ("slowly nods") hands the -s on to the word after it.
  const v = /ly$/i.test(parts[0]) && parts.length > 1 ? 1 : 0;
  parts[v] = thirdPerson(parts[v]);
  // A name for someone here, short or whole, becomes theirs in full.
  for (let i = v + 1; i < parts.length; i++) {
    const m = /^([A-Za-z]+)([^A-Za-z]*)$/.exec(parts[i]);
    if (!m || m[1].length < 3) continue;
    if (/^(the|a|an|my|his|her|their|your|its|our)$/i.test(parts[i - 1])) continue; // "the iron" is a thing, not Irongate
    const who = folk.find((n) => n.toLowerCase().startsWith(m[1].toLowerCase()));
    if (who) parts[i] = who + m[2];
  }
  return `${name} ${parts.join(" ")}`;
}
export function cmdEmote(z: ZoneDO, session: Session, words: string): void {
  if (!words.trim()) return z.send(session, "emote <what you do>: the room sees your name, then your words.");
  if (!z.litFor(session)) return z.send(session, "It is too dark here for anyone to see it.");
  if (events.foggy(z, session.roomId)) return z.send(session, "The fog is too thick here for anyone to see it.");
  const folk = [...z.sessions.values()].filter((s) => s.roomId === session.roomId && s.pubkey !== session.pubkey && z.reachable(s)).map((s) => s.name);
  const line = emoteLine(session.name, words, folk);
  // Plain narration, as wave and dance are: what someone does, not what they say.
  z.send(session, line);
  z.roomFeed(session.roomId, line, session.pubkey, false);
  if (session.roomId !== "the-echo-gallery" && session.roomId !== "the-boundary-oak") return;
  if (z.inCombat(session)) return;
  const gesture = words.trim().toLowerCase().replace(/[.!]+$/, "");
  if (session.roomId === "the-echo-gallery" && /^claps?( once| (my |your )?hands)?$/.test(gesture)) {
    z.send(session, "Once from the left. Once from the right. The third takes so long getting back that you hear the hands draw apart.");
  } else if (session.roomId === "the-boundary-oak" && /^knocks?( on (the )?(oak|tree|trunk|wood|iron|bark))?$/.test(gesture)) {
    z.send(session, "Four people inside the oak say “Come in” at exactly the same time.");
  }
}

// Shout: your words thrown hard enough to cross walls. The trade IS the verb —
// every neighboring room hears the words (a warning, a bluff, bait), and the
// dinner bell rings where you stand: everything with ears comes to see who
// owns the voice. The one long-range signal the world carries, priced in
// exactly the coin the world prices everything: noise.
export function cmdShout(z: ZoneDO, session: Session, msg: string): void {
  if (!msg) return z.send(session, "Shout what?");
  z.send(session, `You fill your lungs and shout: ${msg}`, "say");
  // Loud in the WORLD, silent on the gate's key — same law as `say`. A shout
  // carries through stone (roomSound, sockets only, never published) and rings
  // the dinner bell; what it does NOT do is hand the dungeon a plaintext copy of
  // a person's words to sign and broadcast. The speaker's own key carries it out.
  z.roomFeed(session.roomId, `${session.name} shouts: ${msg}`, session.pubkey, false, "say", { name: session.name, pk: session.pubkey });
  z.roomSound(session.roomId, `A voice, raw and carrying, {dir}: ${msg}`, undefined, "say", false,
    /\bsquinks?\b/i.test(msg) ? { act: "echo" } : undefined);
  z.speechOut(session, `${session.name} shouts: ${msg}`, "nomad-shout");
  z.creatureNoise(session.roomId); // a shout is a dinner bell with a name on it
  // THE ROOST (2026-09-01): a shout under the crow roost puts the crows up —
  // witnessed now, and a bias on the next roll: the crows arc is LIKELIER, the
  // roll still decides, and the marking weather is everyone's, shouter
  // included. A lever, never a weapon.
  if (session.roomId === CROW_ROOST) {
    events.chargeCrows(z);
    z.send(session, "The roost comes apart in a black cloud — a hundred birds up at once, shouting back at you. The wood is marked now, or it will be soon.", "evt");
    z.roomFeedBands(new Set([z.bandOf(session.roomId)]), "A voice goes up under the crow roost, and the roost answers — the sky fills with black birds.", "evt", true, "crows");
  }
}

// RINGING (the depth audit, 2026-08-29). The buoy's own text always promised
// "you could ring it now, and everything for a mile would hear," and nothing
// could. Three bells now ring, each with its own reach — the buoy's carries
// a mile over the crossing, a carried drowned bell carries a room and its
// neighbors, and the cast clapper carries a whole band. Every one of them is
// a dinner bell with a name on it, and the air between rings is shared: the
// cooldown is the world's ear, not yours.
export function cmdRing(z: ZoneDO, session: Session, arg: string): void {
  if (goodleave.rings(z, session, arg)) return; // the great bell of Godleave (goodleave.ts)
  const now = Date.now();
  if (now < z.ringAt) return z.send(session, "The bells are still settling from the last ring. Give the air a beat, then ring again.");
  // WHAT A PLAYER STANDING AT A BELL CALLS IT (2026-08-30, from the same live
  // report that found the wire). "bell" was not on this list, so `ring bell`
  // AT THE BUOY skipped the buoy, found nothing in the pack, and answered "you
  // are carrying nothing that rings" — to somebody with their hand on a bell.
  const atBuoy = session.roomId === "the-bell-buoy";
  const named = !!arg && /^(the )?(bell[- ]?buoy|buoy|bell)$/.test(arg);
  const wether = session.items.some((c) => c.itemId === "wether-bell");
  const drowned = session.items.some((c) => c.itemId === "drowned-bell");
  const clapper = session.items.some((c) => c.itemId === "cast-clapper");
  const free = session.items.some((c) => c.itemId === "wether-bell-free");
  // The buoy's own bell answers for the buoy — a mile hears it.
  if (atBuoy && (!arg || named)) {
    z.ringAt = now + RING_CD_MS;
    z.send(session, "You put your shoulder into the buoy's bell. It goes once — a long, wet, iron note — and it keeps going in the air after you let go. Everything for a mile hears it.", "unlock sfx-bell");
    z.roomFeed(session.roomId, `${session.name} rings the bell-buoy, and the note goes out over the water and keeps going.`, session.pubkey, false, "sfx-bell");
    z.roomFeedBands(new Set(["crossing"]), "A bell rings once, out on the water — wet and carrying, and everything that hears it lifts its head.", "evt", true, "bell");
    z.roomSound(session.roomId, "A bell goes {dir}, once, and the note hangs in the air.", undefined, undefined, false, { act: "bell" });
    z.creatureNoise(session.roomId);
    return;
  }
  // A BOUND BELL IS NOT A VETO (2026-08-29). This refusal used to stand here,
  // above the two bells that work — so a wanderer carrying a bound wether's
  // bell AND a cast clapper was told the wire was stopping a bell they were
  // not trying to ring. It answers at the bottom now, where it belongs: it is
  // what you get when nothing else in the pack has a voice.
  //
  // ...and a bare `ring` rings the bell you have. The guard here used to send
  // it to "Ring what?", while every branch below ignores `arg` entirely — so
  // `ring anything` rang your clapper and `ring` on its own did not, which is
  // exactly backwards from the help ("ring a bell you carry").
  // ...and naming the buoy where there is no buoy is a fact worth saying. It
  // used to fall through and quietly ring whatever was in the pack instead,
  // which answers a question nobody asked.
  if (!atBuoy && /buoy/.test(arg)) {
    return z.send(session, "There is no bell-buoy here. It is out on the water at the crossing, and it is the only one.", "dmgin");
  }
  if (clapper) {
    z.ringAt = now + RING_CD_MS;
    z.send(session, "You swing the cast clapper and it finds its note at once — true, and long, and it is still ringing in the air after your arm is still. It was cast to be heard.", "unlock sfx-bell");
    z.roomFeed(session.roomId, `${session.name} rings a clapper of bell-metal, and the note goes out over everything.`, session.pubkey, false, "sfx-bell");
    z.roomFeedBands(new Set([z.bandOf(session.roomId)]), "A bell rings, true and long, and carries over everything.", "evt", true, "bell");
    z.roomSound(session.roomId, "A bell goes {dir}, true as a struck stone, and carries.", undefined, undefined, false, { act: "bell" });
    z.creatureNoise(session.roomId);
    return;
  }
  if (drowned || free) {
    z.ringAt = now + RING_CD_MS;
    z.send(session, drowned
      ? "You ring the drowned bell. It rings wet — the note comes out through the green of it — and it is louder than any hand-bell has a right to be."
      : "You ring the wether's bell. It is flat and plain, the note of a flock finding its way in cloud — but it is its own note again, and it carries.", drowned ? "unlock sfx-wetbell" : "unlock sfx-bell");
    z.roomFeed(session.roomId, `${session.name} rings ${drowned ? "a drowned bell" : "a wether's bell"}, and everything in earshot lifts its head.`, session.pubkey, false, drowned ? "sfx-wetbell" : "sfx-bell");
    z.roomSound(session.roomId, "A bell rings {dir} — small, and close.", undefined, undefined, false, { act: drowned ? "wetbell" : "bell" });
    z.creatureNoise(session.roomId);
    return;
  }
  if (wether) {
    return z.send(session, "The clapper is bound up in wire — somebody stopped it ringing on purpose, and it makes no sound. The wire would take a glass edge. (with a glassed stone in hand: cut the wire)", "dmgin");
  }
  z.send(session, arg
    ? "You are carrying nothing that rings. (the bell-buoy keeps its own bell; the drowned bell is found, the cast clapper made, and a wether's bell's is bound shut)"
    : "Ring what? (the bell-buoy rings here — anywhere else, ring a bell you carry)");
}

export async function cmdGet(z: ZoneDO, session: Session, arg: string, fromDive = false): Promise<void> {
  if (!arg) return z.send(session, "Get what?");
  // Your own carving, set down here, comes back up first; inside your den it
  // stands on your side of the bar, so it is in reach where the street is not.
  if (!fromDive && await carving.pickUp(z, session, arg)) return;
  // The street's floor is not in reach from behind your own bar.
  const barred = z.behindTheDoor(session);
  if (barred) return z.send(session, barred);
  // THE SHRINE KEEPS THE COLD (2026-09-01). Your banked heart is not floor
  // loot — it is a promise the stone is keeping, and `take heart` at any of
  // the shrine's stones calls it in. The heart comes off the stone cold as
  // the day it was cut: the clock starts again only when it is in your hand.
  if (!fromDive && ALTAR_ROOMS.has(session.roomId) && z.altarHearts.has(session.pubkey)
      && (/^heart/.test(arg) || nameMatches("a still-cold heart", arg))) {
    if (!z.packRoom(session, DEEP_HEART)) {
      return z.send(session, "Your pack is full — the shrine will keep it a while longer. It is good at keeping.");
    }
    z.altarHearts.delete(session.pubkey);
    await z.grantItem(session, DEEP_HEART, { kept: true });
    z.send(session, "You take the still-cold heart from the stone — cold as the day it was cut, and cold enough to spend. The stone is bare again.", "gain");
    z.roomFeed(session.roomId, `${session.name} takes a heart from the altar, and the stone is bare again.`, session.pubkey, false);
    z.roomSound(session.roomId, "A faint chime sounds {dir}.");
    z.sendCtx(session);
    return;
  }
  // A tide-drowned floor gives nothing to a standing reach — you go under
  // for it (cmdDive comes through here with the flag) or you wait it out.
  if (!fromDive && events.tideFlooded(z, session.roomId)) {
    return z.send(session, "The floor is under black water. Whatever lies there, you'd have to dive for it.");
  }
  // A journal on the floor is instanced — picking it up carries its pages
  // (and whoever's logs they were). Matched first, ahead of plain loot.
  const inst = takeGroundInstance(z, session.roomId, arg);
  if (inst) return getInstanced(z, session, inst);
  const here = z.ground.get(session.roomId) ?? [];
  const itemId = findItemIn(z, here, arg, session.roomId);
  // The torch burning on the FLOOR isn't a pack item — it's a set-down flame
  // (cmdDrop's counterpart, or a dead hand's). Taking it up puts what's LEFT of
  // its burn back in your hand and the room goes back to needing it. Matched
  // only when no unlit torch actually lies here (that one is ordinary loot).
  if (!itemId && z.torchDown(session.roomId) && /\b(torch|brand|light|flame|fire)\b/i.test(arg)) {
    if (z.carriesLight(session)) return z.send(session, "Your hand already holds a light — leave this one burning where it is.");
    // Same gate as `light` (light.ts blockedFromLight): a hand full of a
    // two-hander can't take it, and you can't drop your guard for it with
    // something already on you. Taking a flame up off the floor used to check
    // only the weapon — it was the way to zero your own block mid-fight in
    // silence, in the one situation `light` refuses outright.
    const refusal = light.blockedFromLight(z, session);
    if (refusal) return z.send(session, refusal);
    session.litUntil = z.groundTorch.get(session.roomId)!;
    session.litSource = "torch";
    session.torchWarned = false;
    z.groundTorch.delete(session.roomId);
    z.send(session, `You take the burning torch up off the stone — its light is yours again.${light.guardNote(z, session, "the torch")}`, "gain");
    z.roomFeed(session.roomId, `${session.name} takes up the burning torch.`, session.pubkey, false);
    z.sendStatus(session);
    z.refreshRoomCtx(session.roomId);
    z.markSimDirty();
    return;
  }
  if (!itemId) return z.send(session, noneToLift(z, session, arg) ?? "That isn't lying around here.");
  const tmpl = z.world!.itemTemplates.get(itemId)!;
  if (z.foodCapped(session, itemId)) return z.send(session, z.foodFullNote());
  if (z.torchCapped(session, itemId)) return z.send(session, z.torchFullNote());
  if (z.dressingCapped(session, itemId)) return z.send(session, z.dressingFullNote());
  // POCKETED'S OWN DOOR (2026-08-20): gear for an EMPTY slot can still be
  // lifted at a full pack — it goes straight ON, never in. The pocketed coat
  // is the case that matters: you need it most when the pack is bursting,
  // and it pays for itself the moment it is on. The auto-equip below already
  // knows this test; the refusal just has to let it through.
  const crossesHands =
    (tmpl.slot === "weapon" && hasTrait(tmpl, "two-handed") && z.equippedItem(session, "shield") !== null) ||
    (tmpl.slot === "shield" && hasTrait(z.equippedItem(session, "weapon")?.tmpl, "two-handed"));
  const willWear = tmpl.slot !== "" && !z.equippedItem(session, tmpl.slot) && !crossesHands;
  if (!z.packRoom(session, itemId) && !willWear) {
    return z.send(session, `Your pack is full (${z.packCap(session)} slots). Drop something, or bank it at a gate.`);
  }

  here.splice(here.indexOf(itemId), 1);
  const rowId = uuid();
  // Gear on the floor carries the wear it landed with (a dropped or fumbled
  // blade doesn't heal by touching the ground). Un-stamped gear is fresh to the
  // floor — spilled off the dead or seeded here — so it rolls scavenged. Non-gear → 100.
  // A stamp means somebody SAW this arrive — a drop at your feet, a spill off a
  // corpse, a coffer too full to hold it. Unstamped means the world laid it here
  // and no living thing watched it happen, which is the only piece with a
  // history worth telling (the last hand, below).
  // ONE COPY'S STAMP (B26): the top one comes up with this piece, and the
  // next copy's own stamp takes its place on the floor (floorstamp.ts).
  const stamp = floorstamp.lift(z, itemId, session.roomId);
  const worldLaid = stamp?.c === undefined;
  const ownKey = `${itemId}@${session.roomId}`;
  const condition = worldLaid
    ? finds.ownCondition(z, ownKey, stamp?.r) ?? rollGearCondition(tmpl.slot, false)
    : stamp!.c!;
  if (worldLaid) z.ownUntil.delete(ownKey);
  // An engraved piece keeps its mark through the pickup — the ledger changes
  // hands with the steel (a NEW owner only enters the chain when they SEAL it).
  const loreId = stamp?.l;
  // Whatever this copy rolled when it entered the world rides the stones the
  // same way (099) — a floor piece with no entry is simply plain, never re-rolled.
  const rolled = stamp?.r ?? "";
  // A heart off the floor is as old as the cut that made it — the stones give
  // back exactly what was set down, still rotting. Anything else is born now.
  const heartAt = itemId === DEEP_HEART ? stamp?.h : undefined;
  const acquiredAt = heartAt ?? Math.floor(Date.now() / 1000);
  // A lantern's well rides the stones beside its wear. One the world laid
  // here, that nobody saw set down, has whatever was left in it: up to a lump.
  let fuel: number | undefined;
  if (isLantern(itemId)) {
    fuel = worldLaid ? Math.floor(Math.random() * lumpMs(itemId)) : stamp?.f ?? 0;
  }
  let carried: CarriedItem = { rowId, itemId, serial: null, equipped: false, condition, loreId, acquiredAt, rolledTraits: rolled || undefined, rolledMap: rolledOf(rolled), fuel: fuel || undefined };
  const wasBurdened = z.burdened(session); // read before the pack takes it — the crossing gets a line
  session.items.push(carried);
  // A regrowing spawn (the shrine's key, a gate's rock) keeps exactly ONE
  // instance in its room. Only re-seed if this pickup left the room without
  // one AND nothing's already regrowing here — otherwise throwing a rock and
  // fetching it back mid-fight would queue a fresh regrow every grab, and the
  // stones would breed. (`here` already had the taken item spliced out above.)
  // A WANDERED THING has no spawn row where it lies — the world put it there and
  // the row it came from is somewhere else entirely. It re-arms off
  // z.roamed instead, and stops counting as living here the moment it is
  // in your hand. (Was rock-only, when the rock was the only thing that moved.)
  const roamKey = `${itemId}@${session.roomId}`;
  const tookRoamRock = z.roamed.has(roamKey);
  if (tookRoamRock) z.roamed.delete(roamKey);
  // A rare or epic find owes nothing back: its place stands empty until the
  // dice fill it with some other piece (finds.ts).
  const tookFind = finds.taken(z, roamKey);
  if (!tookFind && (tookRoamRock || z.world!.groundSpawns.some((g) => g.item_id === itemId && g.room_id === session.roomId && g.regrows))) {
    const stillHere = here.includes(itemId);
    const alreadyRegrowing = z.regrow.some((r) => r.itemId === itemId && r.roomId === session.roomId);
    if (!stillHere && !alreadyRegrowing) {
      // Living forage grows back fast; dead stock (cured provisions nobody is
      // curing) trickles in on the slow clock — except carrion in carrion
      // country, which the dying keep stocked. GEAR is dice (the floor-renewal
      // law): its entry schedules a CHECK on the slow gear cadence, and
      // applyRegrow rolls whether the world actually coughs one back — only
      // the starter rock keeps the reliable clock. (The hammerstone never
      // comes through here: the world rolls for it itself — zone tick.)
      const cured = DEAD_STOCK.has(itemId) && !CARRION_ROOMS.has(session.roomId);
      const dice = (tmpl.slot !== "" || DICE_REGROW.has(itemId)) && !RELIABLE_GEAR.has(itemId);
      z.regrow.push({
        itemId,
        roomId: session.roomId,
        at: Date.now() + (dice
          ? randInt(GEAR_ROLL_MIN_MS, GEAR_ROLL_MAX_MS)
          : cured
            ? randInt(STOCK_REGROW_MIN_MS, STOCK_REGROW_MAX_MS)
            : randInt(REGROW_MIN_MS, REGROW_MAX_MS)),
      });
    }
  }
  if (stamp?.pay) {
    if (!await collectReward(z, session, carried)) return;
    carried = session.items.find(c => c.rowId === rowId) ?? carried;
  } else await insertLoot(z.env.DB, rowId, session.pubkey, itemId, null, condition, acquiredAt, rolled);
  if (loreId) await setItemLoreId(z.env.DB, rowId, loreId);
  if (fuel) await setItemFuel(z.env.DB, rowId, fuel);
  // A plain journal off the stones is a book that lost its name (a hyena's
  // haul, an old full-pack spill at the counter): give it a fresh one on the
  // way in, or no hand will ever open it.
  if (itemId === JOURNAL_ITEM) {
    carried.journalId = "jrn-" + uuid();
    await setItemJournalId(z.env.DB, rowId, carried.journalId);
  }
  // Friendly: your FIRST weapon/armor goes on automatically; switching later
  // is a deliberate `equip`. (Never overrides something you've already got on,
  // and never auto-crosses the two-handed rule — that pairing is deliberate.
  // `crossesHands`/`willWear` are computed above the pack check now, so a
  // full pack still lets a first piece go straight ON — the pocketed coat's
  // own door, 2026-08-20.)
  let readied = "";
  if (willWear) {
    carried.equipped = true;
    await setEquipped(z.env.DB, rowId, true);
    readied = tmpl.slot === "weapon" ? " You take it in hand." : " You pull it on.";
  }
  // Stooping under a swing is an opening — snatching your fumbled blade
  // back (or recycling a thrown rock) is possible, never free.
  let stooped = "";
  if (z.inCombat(session)) {
    session.staggered = true;
    stooped = " You stoop for it under the swing — an opening.";
  }
  // The burden line, announced the moment you cross it: the world telegraphs.
  const nowLoud = !wasBurdened && z.burdened(session)
    ? (z.packIsIron(session)
      ? " The pack takes it with a clank — too much loose iron now to slip a blow, and it won't ride quiet."
      : " The pack takes it and sags — too heavy now to slip a blow, and it won't ride quiet.")
    : "";
  // The piece's OWN name, roll and all (rome, 2026-10-18: "Sodden warden's plate"
  // clattered free and "warden's plate" came up off the floor).
  z.send(session, `You take ${z.gearName(tmpl.id, z.displayName(carried))}.` + readied + stooped + nowLoud, "sfx-handle");
  // What is on it, on the way up. Only for gear the world laid down and nobody
  // watched arrive, and never for an engraved piece — that one has a real
  // ledger, and `look` reads it. Same voice the keeper speaks in, because it is
  // the same thing: the world telling you something old that it knows and you
  // do not.
  if (worldLaid && tmpl.slot !== "" && !loreId) {
    const tale = lore.lastHand(itemId, session.roomId, z.world!.rooms.get(session.roomId)?.region ?? "", condition);
    if (tale) z.send(session, tale, "lore");
  }
  z.roomFeed(session.roomId, `${session.name} takes ${tmpl.name}.`, session.pubkey, false); // loot stays LOCAL: a broadcast pickup is a ganker's shopping list (rome, 2026-07-15)
  ai.nestRobbed(z, session); // reaching into a sleeping drake's ring wakes it, always — the tooth is not a free lift
  z.refreshRoomCtx(session.roomId);
  z.markSimDirty();
  await z.ensureAlarm();
}

export async function cmdDrop(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (!arg) return z.send(session, "Drop what?");
  // THE HOLLOW YEW (2026-09-01): the tree keeps one thing, and one thing only
  // — the world's dead-drop. Whatever is in it is safe from the ground's
  // decay, and whoever comes for it comes for the one thing that is there.
  if (session.roomId === YEW_ROOM && (z.ground.get(session.roomId) ?? []).length >= YEW_CAP) {
    return z.send(session, "The hollow already keeps one thing. Take what is there before you put down another — the tree has one hollow, and it is not a shelf.");
  }
  // A LIT torch is no longer a pack item — it was spent into the flame when you
  // kindled it, and now it's the light you carry. "drop torch" sets that flame
  // on the stone, where it keeps burning and lights the room for EVERYONE in it
  // until it guts out. (A lantern isn't shared this way; its light just goes out
  // when it leaves your hand — drop the lantern ITEM as normal.)
  if (light.carriesLight(session) && session.litSource === "torch" && /\b(torch|brand|light|flame|fire)\b/i.test(arg) && !/^(pack|equipped)\s/i.test(arg)) {
    z.groundTorch.set(session.roomId, Math.max(z.groundTorch.get(session.roomId) ?? 0, session.litUntil!));
    session.litUntil = undefined; session.litSource = undefined; session.litRow = undefined; session.torchWarned = false;
    z.send(session, "You set the burning torch down on the stone; it keeps guttering there, throwing its light across the room.", "gain");
    z.roomFeed(session.roomId, `${session.name} sets a burning torch down on the floor.`, session.pubkey, false);
    z.sendStatus(session);
    z.send(session, z.describeRoom(session, false));
    z.markSimDirty();
    return;
  }
  // ONE at a time, and the one meant: copies that differ are asked about before
  // anything leaves the hand, since a drop breaks a seal (2026-12-08, inspect.ts).
  const chosen = await inspect.choose(z, session, arg, "drop", ["pack", "equipped"]);
  if (!chosen) return;
  if (chosen === "none" || chosen.kind !== "owned") return z.send(session, "You carry nothing like that.");
  const carried = chosen.item;
  const msg = await dropCarried(z, session, carried);
  const left = session.items.filter((c) => c.itemId === carried.itemId && !c.equipped).length;
  const tn = z.world!.itemTemplates.get(carried.itemId)!.name;
  const tail = left > 0 ? ` (You still carry ${left === 1 ? "one more" : left + " more"} ${tn.replace(/^(a|an|the)\s+/i, "")}.)` : "";
  z.send(session, msg + tail, "sfx-handle");
  z.markSimDirty();
  await z.ensureAlarm();
}

// Set one carried item on the floor. The shared core behind both 'drop <name>'
// and the inventory's per-row drop button — the button targets an exact rowId,
// so it is never ambiguous the way a name can be when you hold two of a kind.
// Returns the player-facing line; the caller places it (the log, or the modal
// note), and owns the persist/alarm flush.
export async function dropCarried(z: ZoneDO, session: Session, carried: CarriedItem): Promise<string> {
  const itemId = carried.itemId;
  const tmpl = z.world!.itemTemplates.get(itemId)!;

  const wasBurdened = z.burdened(session); // the shed gets its answer line below
  session.items.splice(session.items.indexOf(carried), 1);
  await removeItemRow(z.env.DB, carried.rowId);
  // Setting a sealed thing down is letting it go: the claim is released.
  if (carried.serial !== null) await voidMint(z.env.DB, carried.serial);
  // A journal keeps its pages when it hits the floor (they're keyed to the
  // book, not the row) — it lands instanced so the next hand inherits them.
  if (carried.journalId || carried.inviteCode) {
    z.dropInstance(session.roomId, itemId, carried.journalId, carried.inviteCode);
  } else {
    z.ground.set(session.roomId, [...(z.ground.get(session.roomId) ?? []), itemId]);
    z.stampFresh(session.roomId, itemId);
    // Its own stamp, over any copy already lying here (floorstamp.ts, B26): gear
    // (and the stone) keeps its wear, the engraving stays in the steel, and its
    // roll rides along. A heart keeps its hour on the stones: setting it down
    // does not make it fresh again, the rot follows it to the floor and back.
    floorstamp.lay(z, itemId, session.roomId, {
      c: z.isGear(itemId) ? carried.condition : undefined, l: carried.loreId, r: carried.rolledTraits,
      h: itemId === DEEP_HEART ? carried.acquiredAt : undefined,
      f: isLantern(itemId) ? light.wellOf(session, carried) : undefined,
    });
    if (tmpl.edible && !FOOD_KEEPS.has(itemId)) z.rot.push({ itemId, roomId: session.roomId, at: Date.now() + ROT_MS }); // cured/dried/salted food keeps forever — on the floor as in the hand (rome, 2026-07-17)
    z.armStrayDecay(session.roomId); // a growing consumable set down off its spawn floor spoils fast — rock crumbles, torch soddens, physic wilts
  }
  // Shedding under the burden line is the valve working: say so, so the
  // mid-chase drop reads as the escape it is.
  const quietAgain = wasBurdened && !z.burdened(session) ? " The pack rides light and quiet again." : "";
  z.roomFeed(session.roomId, `${session.name} drops ${z.gearName(tmpl.id, z.displayName(carried))}.`, session.pubkey, false); // loot stays LOCAL (see takes)
  z.refreshRoomCtx(session.roomId);
  // persist/alarm are the caller's — cmdDrop flushes after its "one more" line,
  // the bench-drop flushes after re-sending the modal.
  return (carried.serial !== null
    ? `You set ${tmpl.name} down. The seal cracks as it leaves your hands — the claim is no longer yours.`
    : `You drop ${z.gearName(tmpl.id, z.displayName(carried))}.`) + quietAgain;
}

// Typed 'burn <item>' — the same destructive act as the bench's burn button
// (gate.ts benchBurn), but by name instead of a modal row, so it works
// anywhere the pack does: gate or dungeon, sanctuary or not (rome, 2026-07-22:
// "burn will be in text"). Pack only — the lockbox/vault stay a bench-modal
// act, since you can't name-target a box you aren't looking into.
export async function cmdBurn(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (!arg) return z.send(session, "Burn what?");
  const carried = z.findCarried(session, arg);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  session.items.splice(session.items.indexOf(carried), 1);
  await removeItemRow(z.env.DB, carried.rowId);
  if (carried.serial !== null) await voidMint(z.env.DB, carried.serial);
  z.roomFeed(session.roomId, `${session.name} burns ${tmpl.name} down to nothing.`, session.pubkey, false);
  z.send(session, `You burn ${tmpl.name}. Nothing of it is left.`, "gain");
  await z.sendGateCtx(session); // burning can remove eat/equip chips or cached gate ingredients
  z.markSimDirty();
}

export async function cmdStance(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const alias: Record<string, Stance> = {
    reckless: "reckless", aggressive: "reckless", aggro: "reckless", offensive: "reckless", berserk: "reckless", wild: "reckless",
    steady: "steady", balanced: "steady", neutral: "steady", normal: "steady", even: "steady",
    guarded: "guarded", defensive: "guarded", defend: "guarded", cautious: "guarded", turtle: "guarded", guard: "guarded",
  };
  if (!arg) {
    return z.send(session, `You fight ${session.stance}. Change it — stance reckless | steady | guarded (trade offense for defense).`);
  }
  const s = alias[arg.toLowerCase().trim()];
  if (!s) return z.send(session, "Pick a stance: reckless, steady, or guarded.");
  if (s === session.stance) return z.send(session, `You already fight ${s}.`);
  session.stance = s;
  // Persisted to the player row (keyed by pubkey), so it follows you anywhere.
  await setStance(z.env.DB, session.pubkey, s);
  z.send(session, s === "reckless"
    ? "You drop your guard and swing to wound — you hit half again as hard, and take it half again as hard. A true gamble."
    : s === "guarded"
    ? "You close up behind your guard — far less gets through, claws that would open you are half-turned, and a raised shield catches more. But your blows lose their bite."
    : "You settle into an even, steady footing.");
  // The stance chips show the two you're NOT in — so the row has to redraw the
  // moment you switch, or the one you just tapped stays put and it reads as if
  // nothing took. (This was the whole "stances don't work" bug: they worked,
  // the buttons just never moved.)
  z.sendCtx(session);
}

// Bare `equip` names what could go on: gear in the pack not already in use, and
// gear in the lockbox, which equip reaches. Bare `remove` names what is on.
// (rome, 2026-12-02)
function wearable(z: ZoneDO, c: CarriedItem): boolean {
  const t = z.world!.itemTemplates.get(c.itemId);
  return !!t && t.slot !== "" && !c.equipped;
}
export async function equipList(z: ZoneDO, session: Session): Promise<string> {
  const pack = session.items.filter((c) => wearable(z, c));
  const box = (await loadContainer(z, session.pubkey, "lockbox")).filter((c) => wearable(z, c));
  if (!pack.length && !box.length) return "Equip what? You have nothing to wear or wield that isn't on you already.";
  const out = ["Equip what?"];
  if (pack.length) out.push("In your pack:", ...pack.map((c) => `  ${z.gearName(c.itemId)}`));
  if (box.length) out.push("In your lockbox:", ...box.map((c) => `  ${z.gearName(c.itemId)}`));
  return out.join("\n");
}
export function removeList(z: ZoneDO, session: Session): string {
  const on = session.items.filter((c) => c.equipped);
  if (!on.length) return "Remove what? You aren't wearing or holding anything.";
  return ["Remove what? You have on:", ...on.map((c) => `  ${z.gearName(c.itemId)}`)].join("\n");
}

export async function cmdEquip(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (!arg) return z.send(session, await equipList(z, session));
  // A name can fit more than one thing ("tooth": the sleeper's tooth, a trophy,
  // and the Long Tooth, a blade). Only what can be worn or wielded is looked
  // for, pack first, then the lockbox (rome, 2026-12-02: the trophy in the pack
  // answered "you can't wear or wield" while the blade sat in the box).
  const fits = (t: ItemTemplate | undefined, name: string) => !!t && t.slot !== "" && nameMatches(name, arg);
  let carried = session.items.find((c) => fits(z.world!.itemTemplates.get(c.itemId), z.displayName(c))) ?? null;
  // Not in the pack: the lockbox rides with you, so a piece in it comes into the
  // pack and then into your hand, and what it replaces goes back into the box.
  let putAway: CarriedItem | undefined, boxedAlready = false;
  if (!carried) {
    const boxed = (await loadContainer(z, session.pubkey, "lockbox")).find((c) => { const t = z.world!.itemTemplates.get(c.itemId); return fits(t, t?.name ?? ""); });
    const bt = boxed ? z.world!.itemTemplates.get(boxed.itemId) : undefined;
    if (boxed && bt && bt.slot !== "") {
      if (z.inCombat(session) && bt.slot !== "weapon") return z.send(session, "You cannot change your gear while something wants your blood.");
      const got = await boxToHand(z, session, boxed);
      if (got.stop) return z.send(session, got.stop);
      putAway = got.old; boxedAlready = !!got.boxedAlready;
      carried = session.items.find((c) => c.rowId === boxed.rowId) ?? null;
    }
  }
  // Nothing wearable by that name: what does fit the name still gets its answer.
  carried ??= z.findCarried(session, arg);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  if (tmpl.slot === "") {
    return z.send(session, `You can't wear or wield ${tmpl.name}.`);
  }
  if (carried.equipped) {
    // The shield's already on your arm, but a burning light keeps your guard
    // DOWN (equippedBlock zeroes the block while carriesLight). So 'equip shield'
    // with a torch lit isn't a no-op — it's the way BACK: lower the flame and
    // raise the shield, trading the light for the guard.
    if (tmpl.slot === "shield" && z.carriesLight(session)) {
      const wasLantern = session.litSource === "lantern";
      light.saveWell(z, session); // the shutter keeps what it had not burned
      session.litUntil = undefined;
      session.litSource = undefined; session.litRow = undefined;
      session.torchWarned = false;
      z.sendStatus(session);
      const dark = !z.outOfWorld(session) && !z.litFor(session) ? ", and the dark closes back in" : "";
      z.send(session, `You ${wasLantern ? "shutter the lantern" : "lower the torch"} and take up ${tmpl.name} again — your guard returns${dark}.`);
      z.send(session, z.describeRoom(session, false)); // the dark may close over the room again
      return;
    }
    return z.send(session, `You already have ${tmpl.name} ${tmpl.slot === "weapon" ? "in hand" : "on"}.`);
  }
  // Combat narrows this: worn gear cannot be wrestled on or off mid-fight at
  // all — only the weapon in your hand swaps, and that leaves an opening.
  const fighting = z.inCombat(session);
  if (fighting && tmpl.slot !== "weapon") {
    return z.send(session, "You cannot change your gear while something wants your blood.");
  }
  // TWO_HANDED steel wants both hands: no shield alongside the pike, no
  // pike over a shield. Not enforced mid-fight juggling — just refused.
  if (tmpl.slot === "weapon" && hasTrait(tmpl, "two-handed") && z.equippedItem(session, "shield")) {
    return z.send(session, `${cap(tmpl.name)} wants both hands — put up your shield first.`);
  }
  if (tmpl.slot === "shield") {
    const inHand = z.equippedItem(session, "weapon");
    if (inHand && hasTrait(inHand.tmpl, "two-handed")) {
      return z.send(session, `Both your hands are full of ${inHand.tmpl.name}. Lower it first.`);
    }
  }
  // A shield or a two-handed weapon wants the hand your light is in — taking
  // it up snuffs the flame (light.ts). Light or guard, not both.
  if (z.carriesLight(session) && (tmpl.slot === "shield" || (tmpl.slot === "weapon" && hasTrait(tmpl, "two-handed")))) {
    light.snuffForHand(z, session);
  }
  // One item per slot — set down whatever occupies it first.
  const current = z.equippedItem(session, tmpl.slot);
  // what comes off goes into the pack, unless it is going back into the box (B28)
  if (current && !putAway && z.gearSwapOverfills(session, carried, current.carried)) {
    return z.send(session, `Your pack is full. Make room for ${z.displayName(current.carried)} before you change it.`);
  }
  await equipCarried(z.env.DB, carried, current?.carried);
  if (fighting) session.staggered = true;
  // Raising a shield tells you its price up front: you fight around it, and the
  // bigger the guard the more it drags your blows (wallDrag). A buckler is free.
  const drag = tmpl.slot === "shield" ? Math.round((tmpl.block - SHIELD_DRAG_FREE) * SHIELD_DRAG_PER_BLOCK * 100) : 0;
  const wallNote = drag <= 0
    ? ""
    : hasTrait(tmpl, "wall")
      ? ` It is a wall, and you will fight around it — your blows lose ${drag}% of their weight while it's up.`
      : ` You'll fight a little around it — your blows lose ${drag}% of their weight while it's up.`;
  z.send(session, (tmpl.slot === "weapon"
    ? `You take ${z.gearName(tmpl.id, z.displayName(carried))} in hand${current ? `, setting aside ${z.gearName(current.tmpl.id, z.displayName(current.carried))}` : ""}.`
    : `You pull on ${z.displayName(carried)}${current ? `, shrugging off ${z.displayName(current.carried)}` : ""}.`)
    + wallNote
    + (fighting ? " Your eyes leave the fight for a heartbeat — an opening." : ""), "sfx-handle");
  if (putAway && (boxedAlready || !await benchStore(z, session, putAway.rowId, "lockbox"))) z.send(session, `${cap(z.displayName(putAway))} goes into your lockbox.`, "sfx-box");
  z.sendCtx(session); // your loadout changed — refresh the chips (the equip chip was going stale)
}

export async function cmdRemove(z: ZoneDO, session: Session, arg: string): Promise<void> {
  if (!arg) return z.send(session, removeList(z, session));
  const carried = z.findCarried(session, arg);
  if (!carried) return z.send(session, "You carry nothing like that.");
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  if (!carried.equipped) return z.send(session, `You aren't using ${tmpl.name}.`);
  // Same combat rules as putting things on: armor stays where it is, and
  // lowering your blade mid-fight is an opening.
  const fighting = z.inCombat(session);
  if (fighting && tmpl.slot !== "weapon") {
    return z.send(session, "You cannot change your gear while something wants your blood.");
  }
  // POCKETED (2026-08-20): the pockets are the only thing holding the pack at
  // its size. Taking them off over a bursting pack would leave the load with
  // nowhere to be — so shed down to PACK_CAP first. Nothing is ever destroyed.
  const pocketed = z.wornTrait(session, "pocketed") > 0
    && (trait(tmpl, "pocketed") > 0 || (carried.rolledMap?.get("pocketed") ?? 0) > 0);
  // >= , not > : a worn piece costs no pack slot (slotsUsed skips equipped), so
  // taking the coat off puts the coat ITSELF into the pack — the count goes up
  // by one at the same moment the ceiling drops by two. Tested at exactly
  // PACK_CAP the loose test passed and landed the wanderer at 11 of 10.
  if (pocketed && z.slotsUsed(session.items) >= PACK_CAP) {
    return z.send(session, `Your pack rides over ${PACK_CAP} without ${tmpl.name}'s pockets — and the coat wants a slot of its own once it is off your back. Shed down to ${PACK_CAP - 1} before you take it off.`);
  }
  // ...and any piece off your back needs a slot in the pack to go to (B28)
  if (z.gearSwapOverfills(session, undefined, carried)) return z.send(session, `Your pack is full. Make room before you take off ${z.displayName(carried)}.`);
  carried.equipped = false;
  await setEquipped(z.env.DB, carried.rowId, false);
  if (fighting) session.staggered = true;
  z.send(session, (tmpl.slot === "weapon" ? `You lower ${z.gearName(tmpl.id, z.displayName(carried))}.` : `You take off ${z.gearName(tmpl.id, z.displayName(carried))}.`)
    + (fighting ? " An opening." : ""), "sfx-handle");
  z.sendCtx(session); // loadout changed — refresh the chips
}

export function itemLine(z: ZoneDO, c: CarriedItem, holder?: Session, counts?: Map<string, string>): string {
  const t = z.world!.itemTemplates.get(c.itemId);
  let s = `  ${z.gearName(c.itemId, z.displayName(c))}${counts?.get(c.rowId) ?? ""} [${t?.rarity ?? "?"}]${z.heldStat(c)}`; // every trait together, its rolls too
  const tags: string[] = [];
  if (t?.slot && SLOT_WORD[t.slot]) tags.push(SLOT_WORD[t.slot]);   // what it IS, first - the pack window says the same
  // What you have on is always under EQUIPPED, so the line does not say it again.
  // A shield stays there while a flame burns, because it IS still on
  // your arm — but equippedBlock is returning 0 for it, so the list has to say
  // that too. It was the surface that made the whole thing look broken (rome,
  // 2026-08-03: "how come i light the lantern but i still have my shield equip").
  if (c.equipped && t?.slot === "shield" && (t?.block ?? 0) > 0 && holder && z.carriesLight(holder)) {
    tags.push("guard down — hand full of flame");
  }
  if (c.serial !== null) tags.push(`sealed #${c.serial}`);
  // Gear shows its wear whether sealed or not — sealed just wears slower, and
  // you need to see it to know when to mend it.
  if (t && t.slot !== "") tags.push(z.conditionWord(c.condition) || "sound");
  // The heart is the one carried thing that DIES. It says so on the shelf, so a
  // spent one never masquerades as a key. Perishable food ages too — but only
  // flags itself once it's past fresh (foodWord returns "" while fresh), so the
  // list isn't cluttered with "— fresh" on every ration.
  if (c.itemId === DEEP_HEART) tags.push(heartWord(c.acquiredAt));
  else if (t?.edible && !FOOD_KEEPS.has(c.itemId)) { const w = foodWord(c.acquiredAt, c.itemId); if (w) tags.push(w); }
  // A lantern put away in a keeping still says its fat, as the window does
  // (rome, 2026-10-31); one in hand says it below with its light word.
  if (!holder && isLantern(c.itemId)) tags.push(light.wellCount(c.fuel ?? 0, c.itemId));
  if (tags.length) s += ` — ${tags.join(", ")}`;
  // A light says whether it burns and the word that changes it, as the pack
  // window's button does (light.lightOffer).
  if (holder) { const w = light.lightWords(light.lightOffer(z, holder, c)); s += tags.length && w.startsWith(" — ") ? ", " + w.slice(3) : w; }
  return s;
}

// One keeping's contents as text, grouped like the modal: fungibles collapse
// to a count, gear/equipped/sealed list on their own line.
// copies: " (42 rooms)" after each map and journal (lore.copyCounts), by row.
export function keepingLines(z: ZoneDO, items: CarriedItem[], header: string, holder?: Session, kind?: "pack" | "vault", copies?: Map<string, string>): string[] {
  const world = z.world!;
  const lines = [header];
  if (items.length === 0) {
    if (kind === "pack" && holder && light.torchInHand(holder)) { lines.push(`  ${light.TORCH_IN_HAND_LINE} ('douse' to put it out)`); return lines; }
    lines.push("  — empty —"); return lines;
  }
  // One list, in the order it is shown: stacks of a kind collapse to a count,
  // everything else is its own line.
  const list = (group: CarriedItem[], pad: string): string[] => {
    const out: string[] = [];
    for (const c of group) if (c.equipped) out.push(pad + itemLine(z, c, holder, copies));
    const counts = new Map<string, { one: CarriedItem; n: number }>(); // fresh meat and rotten are two stacks, as in the window
    for (const c of group) {
      if (!z.stackable(c.itemId, c.serial, c.journalId) || c.equipped) continue;
      const key = inspect.stackKey(z, c), at = counts.get(key);
      if (at) at.n += many(c); else counts.set(key, { one: c, n: many(c) });
    }
    // single pieces (the gear) before the stacks, as the windows sort them (kitRank)
    for (const c of group) {
      if (c.equipped || z.stackable(c.itemId, c.serial, c.journalId)) continue; // worn above, stacked below
      out.push(pad + itemLine(z, c, holder, copies));
    }
    for (const { one, n } of counts.values()) {
      const id = one.itemId, t = world.itemTemplates.get(id);
      const gone = id === DEEP_HEART ? heartWord(one.acquiredAt) : t?.edible && !FOOD_KEEPS.has(id) ? foodWord(one.acquiredAt, id) : "";
      out.push(`${pad}  ${t ? t.name : id}${n > 1 ? ` (x${n})` : ""} [${t?.rarity ?? "?"}]${z.itemStat(t)}${gone ? ` — ${gone}` : ""}${holder ? light.lightWords(light.lightOffer(z, holder, one)) : ""}`);
    }
    return out;
  };
  // A lit torch is spent into your hand and is no longer in the pack, but it is
  // still yours to put out: it gets its own line, as it does in the window.
  const inHand = kind === "pack" && holder && light.torchInHand(holder)
    ? [`  ${light.TORCH_IN_HAND_LINE} ('douse' to put it out)`] : [];
  // THE SAME SHELVES AS THE WINDOWS (rome, 2026-10-18): the pack reads Equipped /
  // In the pack / Food / Trophies and the deep keep Gear / Supplies / Keys / Food / Trophies,
  // exactly as fillBenchCol in public.ts lays them out - change one, change both.
  // Headings only when more than one shelf has anything on it, the same rule,
  // except that what you have on always gets its heading.
  const edible = (c: CarriedItem) => !!world.itemTemplates.get(c.itemId)?.edible;
  const shelves: [string, CarriedItem[]][] | null = kind === "pack" ? [
    ["EQUIPPED", items.filter((c) => c.equipped)],
    ["IN THE PACK", items.filter((c) => !c.equipped && !edible(c) && !z.isTrophy(c.itemId))],
    ["FOOD", items.filter((c) => !c.equipped && edible(c))],
    // trophies on their own shelf, as they take no slot (rome, 2026-11-14)
    ["TROPHIES", items.filter((c) => !c.equipped && !edible(c) && z.isTrophy(c.itemId))],
  ] : kind === "vault" ? [
    ["GEAR", items.filter((c) => z.isGear(c.itemId) && !z.isKey(c.itemId) && !z.isTrophy(c.itemId))],
    ["SUPPLIES", items.filter((c) => !z.isGear(c.itemId) && !z.isTrophy(c.itemId) && !z.isKey(c.itemId) && !edible(c))],
    ["KEYS", items.filter((c) => z.isKey(c.itemId))],
    ["FOOD", items.filter((c) => edible(c) && !z.isKey(c.itemId))],
    ["TROPHIES", items.filter((c) => z.isTrophy(c.itemId))],
  ] : null;
  const worn = kind === "pack" && shelves![0][1].length > 0;
  if (!shelves || (!worn && shelves.filter((sh) => sh[1].length).length < 2)) return [...lines, ...inHand, ...list(items, "")];
  for (const [name, group] of shelves) {
    if (!group.length) continue;
    lines.push(`  ${name}`);
    if (name === "IN THE PACK") lines.push(...inHand.map((l) => "  " + l));
    lines.push(...list(group, "  "));
  }
  if (!shelves[1][1].length && inHand.length) lines.push("  IN THE PACK", ...inHand.map((l) => "  " + l));
  return lines;
}

// Typed 'inventory' asks which keeping you want (2026-12-28): everything, the
// pack, the lockbox, or the vault where a gate serves you. A number or a name
// after it opens that one, and 'look vault' opens the same list. In a fight it
// is the pack, straight away. The chip still opens the window.
//
// WHAT YOU ARE WEARING THAT WON'T LAST (rome, 2026-08-22: in the pack, not on
// the bar). Wear's only signals were two one-shot lines in combat scroll — a
// tell as the bar crossed 35, another as it crossed 12 — and from that second
// one a weapon has ~48 landed blows left in it, two or three fights of nothing
// being said. Corpse-stripped gear rolls in at 32-78 besides, so a looted piece
// can START below 35 and never print the first tell at all.
//
// The per-item lines already carry the word ("notched", "battered") for anyone
// reading closely; this is the summary that answers the question you actually
// came to the pack with, which is whether anything you are WEARING is about to
// leave you. Equipped only — a spare in the pack is not what kills you.
function kitWarnLines(z: ZoneDO, session: Session): string[] {
  const failing: string[] = [], worn: string[] = [];
  for (const c of session.items) {
    if (!c.equipped) continue;
    const t = z.world!.itemTemplates.get(c.itemId);
    if (!t || t.slot === "") continue;
    if (c.condition <= GEAR_FAILING_AT) failing.push(t.name);
    else if (c.condition <= GEAR_WORN_AT) worn.push(t.name);
  }
  const out: string[] = [];
  if (failing.length) out.push(`About to go: ${failing.join(", ")} — one more hard fight and you lose it. (repair at a gate)`);
  if (worn.length) out.push(`Taking hard wear: ${worn.join(", ")}. (repair at a gate to hammer it out)`);
  return out;
}

export type Keeping = "all" | "pack" | "lockbox" | "vault" | "shelf";
const KEEPING_WORDS: Record<string, Keeping> = {
  "1": "all", all: "all", everything: "all",
  "2": "pack", pack: "pack", bag: "pack",
  "3": "lockbox", lockbox: "lockbox", "lock box": "lockbox", box: "lockbox",
  "4": "vault", vault: "vault", "deep keep": "vault", shelf: "shelf",
};
/** Which keeping the words after 'inv' name, and nothing for any other words. */
export const keepingNamed = (arg: string): Keeping | undefined => {
  const word = arg.trim().toLowerCase().replace(/^(in|inside)\s+/, "").replace(/^(my|the)\s+/, "");
  return Object.hasOwn(KEEPING_WORDS, word) ? KEEPING_WORDS[word] : undefined;
};
/** The same for a look, where 'box', 'bag' and a number are other things. */
export const keepingLooked = (arg: string): Keeping | undefined =>
  /(^|\s)(pack|lock ?box|vault|deep keep)$/i.test(arg.trim()) ? keepingNamed(arg) : undefined;

/** THE LINE AFTER 'Which one?' ANSWERS IT (2026-12-28): 'all', 'vault' or a number by itself. By
 *  the fire it was said out loud. Only the very next line, so later talk is still talk. */
export function inventoryAnswer(session: Session, text: string): string {
  const of = session.invAwaits, a = text.trim();
  session.invAwaits = undefined;
  if (!of) return text;
  return keepingNamed(a) || (/^\d$/.test(a) && Number(a) >= 1 && Number(a) <= of) ? `inv ${a}` : text;
}

export async function cmdInventory(z: ZoneDO, session: Session, arg = ""): Promise<void> {
  let which = keepingNamed(arg);
  if (z.inCombat(session)) {
    if (which && which !== "all" && which !== "pack") return z.send(session, "Not while something is trying to kill you.");
    which = "pack";
  }
  // A gate whose gatehouse is shut for works is not a gate for this purpose:
  // the deep keep is BEHIND the boarded door (works.ts).
  const boarded = worksBar(z, session);
  const atGate = z.world!.entryRooms.has(session.roomId) && !boarded;
  const shelf = den.shelfNamed(z, session); // your den's, or what the cold or the dead keep: the window's last column
  const offers: [Keeping, string][] = [["all", "All"], ["pack", `Your pack (${z.slotsUsed(session.items)}/${z.packCap(session)})`], ["lockbox", "Your lockbox"]];
  if (atGate) offers.push(["vault", "Your vault"]);
  if (shelf) offers.push(["shelf", shelf]);
  if (/^\d+$/.test(arg.trim())) which = offers[Number(arg) - 1]?.[0] ?? which; // the fourth is the vault at a gate and the shelf at home
  if (!which) {
    session.invAwaits = offers.length;
    session.invAsked = true; session.lookPick = undefined; // a number now means this list, never an older one
    return z.send(session, ["Which one?", ...offers.map(([, name], i) => `  ${i + 1}. ${name}`), "('2' or 'pack' opens the pack.)"].join("\n"));
  }
  if (which === "shelf" && !shelf) return z.send(session, "There is no shelf of yours here.");
  if (which === "vault" && !atGate) return z.send(session, boarded ?? "The vault's riveted door is set deep in the gatehouse. It is not here.");
  const packToo = which === "all" || which === "pack";
  const boxes = (["lockbox", "vault"] as const).filter((p) => which === p || (which === "all" && (p === "lockbox" || atGate)));
  const held = boxes.length ? await loadHeld(z, session.pubkey, [...boxes]) : [];
  const mine = shelf && (which === "shelf" || which === "all") ? await den.shelfHere(z, session) ?? await den.keepHere(z, session) : null;
  const shelved = mine?.held;
  const counts = await lore.copyCounts(z, session, ...(packToo ? [session.items] : []), ...held, ...(shelved ? [shelved] : []));
  const out: string[] = boarded && which === "all" ? [boarded, ""] : [];
  if (packToo) {
    // WHAT YOU WEIGH (2026-12-04): the load every dodge, step and blow reads,
    // said in kilos with where they come from.
    const r1 = (n: number) => Math.round(n * 10) / 10;
    const carry = `You carry (${z.slotsUsed(session.items)}/${z.packCap(session)}): on you ${r1(z.loadOf(session))} kg (${r1(z.wornWeight(session))} worn, ${r1(z.packWeight(session))} from the pack)`;
    out.push(...keepingLines(z, session.items, carry, session, "pack", counts), ...kitWarnLines(z, session));
    // The standing read on the burden law — the pack tells you when it's loud.
    if (z.burdened(session)) out.push(z.packIsIron(session)
      ? "The loose iron rides heavy and loud — you won't slip a blow under this load, and moving carries."
      : "The pack rides heavy and loud — you won't slip a blow under this load, and moving carries.");
  }
  boxes.forEach((p, i) => out.push(...p === "lockbox"
    ? keepingLines(z, held[i], `Lockbox (${z.slotsUsed(held[i], "lockbox")}/${LOCKBOX_CAP}):`, undefined, undefined, counts)
    : keepingLines(z, held[i], `Vault, the deep keep (${z.slotsUsed(held[i], "vault")}/${VAULT_CAP} sealed):`, undefined, "vault", counts))); // fungibles ride free in the vault
  if (shelved) {
    const rest = shelved.filter((c) => !z.isGear(c.itemId)); // gear is unlimited there and the rest is capped, as the window counts it
    out.push(...keepingLines(z, shelved, `${shelf} (${shelved.length - rest.length} gear, no limit, ${z.slotsUsed(rest, "lockbox")}/${den.denCap(mine && "den" in mine ? mine.den : undefined)} else):`, undefined, undefined, counts));
  }
  if (z.inCombat(session)) return z.send(session, out.join("\n"));
  // Opening a box is seen by the room, as it is from the window; a glance at
  // your own pack is not. NOT sanctuary: only the gatehouse's door is safe.
  const inside = z.outOfWorld(session);
  if (boxes.length && !inside) z.roomFeed(session.roomId, atGate ? `${session.name} crouches by the gate to go through a pack.` : `${session.name} crouches to dig through a lockbox.`, session.pubkey, false);
  // WHERE YOU STAND, AS THE WINDOW DOES (2026-12-06): it never walks you in.
  if (atGate) out.push(inside
    ? "('stash'/'unstash'/'vault' to move things; 'out' steps you back into the world.)"
    : "('stash'/'unstash'/'vault' to move things.)");
  else if (packToo) out.push("('burn <item>' to destroy it, 'drop <item>' to shed it, 'equip'/'remove' to swap gear.)");
  z.send(session, out.join("\n"));
}

// WHO GIVES NAMES, NOT PLACES (2026-11-21). Where everyone stood was a free
// map of every other player; only these two keys still see the rooms.
export const WHO_PLACES_KEYS = new Set<string>([
  "acee4b2c6111c160a8eb3b68da327ea3242b41136cda46d376af762d768db612", // Irongate
  "aacc7f29a6b00fde2381cca237a37777598a103f1ea12e3221fe4e5c586f51c3", // Lunapilot
]);
export function cmdWho(z: ZoneDO, session: Session): void {
  const world = z.world!;
  const awake = [...z.sessions.values()].filter((s) => !s.away);
  const places = WHO_PLACES_KEYS.has(session.pubkey);
  const lines = [`Awake in the Door (${awake.length}):`];
  for (const s of awake) {
    lines.push(places ? `  ${s.name} — ${world.rooms.get(s.roomId)?.name ?? s.roomId}` : `  ${s.name}`);
  }
  z.send(session, lines.join("\n"));
}

// Keeper-only: what's actually alive right now, straight off the DO's own
// creature map — not mob_spawns (that's only the target each spawn point
// respawns toward). Gated to a single pubkey in-game (Irongate) so it's a
// typed command, not an HTTP endpoint that needs a token nobody wrote down.
const CENSUS_PUBKEY = "acee4b2c6111c160a8eb3b68da327ea3242b41136cda46d376af762d768db612";
// THE SKY'S OWN BOOKS, for the same one key as the census (rome, 2026-10-17:
// to see the storm and the rain for himself rather than ask). Every weather the
// world keeps - its phase, its kind, the grounds it is over and for how long, and
// when it next rolls - plus the wet the rain left behind and the mountain's snow.
// A weather that is on with no ground list is flagged: that is the old all-over
// shape, and for a storm it means it can never end.
export function cmdSkies(z: ZoneDO, session: Session): void {
  if (session.pubkey !== CENSUS_PUBKEY) return z.send(session, "The sky keeps its own count.");
  const now = Date.now();
  const ago = (t: number) => {
    const m = Math.round((now - t) / 60_000);
    return m < 90 ? `${m}m` : `${(m / 60).toFixed(1)}h`;
  };
  const left = (t: number) => {
    if (!isFinite(t) || t > now + 400 * 86_400_000) return "never";
    const m = Math.round((t - now) / 60_000);
    return m <= 0 ? "now" : m < 90 ? `in ${m}m` : `in ${(m / 60).toFixed(1)}h`;
  };
  const lines = ["The skies:"];
  for (const id of ["rain", "storm", "fog", "snow", "cold", "wind", "clouddown"]) {
    const st = z.events.get(id);
    if (!st || st.phase === "idle") { lines.push(`  ${id} — idle`); continue; }
    const where = !st.bands ? "EVERYWHERE (no ground list)"
      : !st.bands.length ? "NO GROUND"
      : st.bands.map((b) => st.since?.[b] ? `${b} (${ago(st.since[b])})` : b).join(", ");
    lines.push(`  ${id} — ${st.phase}${st.data ? ` (${st.data})` : ""} over ${where}; next ${left(st.until)}`);
    if (id === "storm" && !st.bands?.length) lines.push("    ! a storm with no ground never ends, and holds the rain under it");
  }
  const after = [...z.events.entries()].filter(([k, v]) => k.startsWith("after:") && v.until > now);
  lines.push("", after.length ? "Wet after the rain:" : "Wet after the rain: none");
  for (const [k, v] of after) lines.push(`  ${k.slice(6)} — dry ${left(v.until)}`);
  lines.push("", z.snowUntil > now ? `Snow on the mountain: lies ${left(z.snowUntil)}` : "Snow on the mountain: none");
  const low = Object.entries(z.snowLow ?? {}).filter(([, u]) => u > now);
  lines.push(low.length ? "Snow below the mountain:" : "Snow below the mountain: none");
  for (const [g, u] of low) lines.push(`  ${g} — lies ${left(u)}`);
  z.send(session, lines.join("\n"));
}

// NIGHT VISION, for the same one key (2026-12-28), to read the world after dark. The room's text
// comes out as it does by day (zone.describeRoom) and nothing else changes: not the picture, not
// what is said in the dark, not what can be seen, fought or picked up. Off, the night reads as it is.
export function cmdNightVision(z: ZoneDO, session: Session, arg = ""): void {
  if (session.pubkey !== CENSUS_PUBKEY) return z.send(session, "The night keeps its own dark.");
  const a = arg.trim().toLowerCase();
  if (a && a !== "on" && a !== "off") return z.send(session, "nightvision, nightvision on, or nightvision off.");
  session.nightVision = a ? a === "on" : !session.nightVision;
  z.send(session, session.nightVision ? "Night vision is on. At night a room's text reads as it does by day." : "Night vision is off. The night reads as it is.");
  if (isNight() && !z.outOfWorld(session)) z.send(session, z.describeRoom(session, true, true));
}

// THE CENSUS'S MEMORY (2026-10-21). One reading an hour of every kind's count,
// the last CENSUS_KEEP of them, so the census can say which way a number is
// going and not only where it stands. Catch-up takes its readings in memory
// (it cannot write) and the next live tick saves them, so a night nobody was
// on for still has its hours.
export interface CensusSnap { at: number; n: Record<string, number> }
const CENSUS_SNAP_MS = 60 * 60_000;
const CENSUS_KEEP = 25;
const censusPending = new WeakMap<ZoneDO, { lastAt: number; snaps: CensusSnap[] }>();

function censusCounts(z: ZoneDO): Record<string, number> {
  // Every kind with spawn rows is written, at 0 if none stand - so a kind that
  // is missing from an old reading did not exist yet, and shows no change.
  const n: Record<string, number> = {};
  for (const s of z.world!.mobSpawns) n[s.template_id] = 0;
  for (const c of z.creatures.values()) n[c.templateId] = (n[c.templateId] ?? 0) + 1;
  return n;
}

export function noteCensus(z: ZoneDO, at: number): void {
  let p = censusPending.get(z);
  if (!p) { p = { lastAt: 0, snaps: [] }; censusPending.set(z, p); }
  if (at - p.lastAt < CENSUS_SNAP_MS) return;
  p.lastAt = at;
  p.snaps.push({ at, n: censusCounts(z) });
}

export async function recordCensus(z: ZoneDO, now: number): Promise<void> {
  const p = censusPending.get(z);
  // First tick after a wake: learn when the last saved reading was, so a fresh
  // wake does not read again the moment it opens its eyes.
  if (!p) {
    const hist = await z.censusHistory();
    censusPending.set(z, { lastAt: hist.at(-1)?.at ?? 0, snaps: [] });
  }
  noteCensus(z, now);
  const q = censusPending.get(z)!;
  if (!q.snaps.length) return;
  const hist = await z.censusHistory();
  const lastSaved = hist.at(-1)?.at ?? 0;
  for (const snap of q.snaps) if (snap.at - lastSaved >= CENSUS_SNAP_MS || !hist.length) hist.push(snap);
  q.snaps = [];
  await z.saveCensusHistory(hist.slice(-CENSUS_KEEP));
}

// The mountain's own count, behind the census's key and kept out of it (beasts.ts).
export function cmdBeasts(z: ZoneDO, session: Session, region = ""): void {
  if (session.pubkey !== CENSUS_PUBKEY) return z.send(session, "The deep keeps its own count.");
  z.send(session, beasts.lines(z, Date.now(), region).join("\n"));
}

export async function cmdCensus(z: ZoneDO, session: Session): Promise<void> {
  if (session.pubkey !== CENSUS_PUBKEY) return z.send(session, "The deep keeps its own count.");
  const world = z.world!;
  const now = Date.now();
  const counts = new Map<string, number>();
  for (const c of z.creatures.values()) counts.set(c.templateId, (counts.get(c.templateId) ?? 0) + 1);
  // Bare names (no "a"/"an"/"the"), in alphabetical order (rome, 2026-10-22).
  const bare = (id: string) => (world.mobTemplates.get(id)?.name ?? id).replace(/^(an?|the) /i, "");
  const byName = (a: string, b: string) => bare(a).localeCompare(bare(b));
  const byMob = [...counts.entries()].sort((a, b) => byName(a[0], b[0]));
  // THE WAY IT IS GOING: the reading nearest 6h and 24h back.
  const hist = await z.censusHistory();
  const back = (ms: number) => [...hist].reverse().find((h) => h.at <= now - ms + 10 * 60_000);
  const h6 = back(6 * 60 * 60_000), h24 = back(24 * 60 * 60_000);
  const delta = (id: string, n: number, h: CensusSnap | undefined, label: string) => {
    if (!h || h.n[id] === undefined) return "";
    const d = n - h.n[id];
    return ` ${label} ${d > 0 ? "+" + d : d < 0 ? "−" + -d : "±0"}`;
  };
  // WHERE, AGAINST WHAT: each band's living count over its spawn rows. A "!"
  // is under a quarter of its cap.
  const band = (roomId: string) => z.regionOf(roomId) || "under";
  const capOf = new Map<string, Map<string, number>>(), aliveOf = new Map<string, Map<string, number>>();
  const bump = (m: Map<string, Map<string, number>>, id: string, b: string) => {
    let x = m.get(id);
    if (!x) { x = new Map(); m.set(id, x); }
    x.set(b, (x.get(b) ?? 0) + 1);
  };
  for (const s of world.mobSpawns) bump(capOf, s.template_id, band(s.room_id));
  for (const c of z.creatures.values()) bump(aliveOf, c.templateId, band(c.roomId));
  const lines = [`Alive in the deep (${z.creatures.size}):` + (hist.length ? "" : "  (no hourly readings yet: the trend fills in over the next day)")];
  // A RARE FORM SITS UNDER ITS OWN KIND (rome, 2026-10-22): the dire wolf
  // under the grey wolf, the white roe under the roe deer. Kinds go by their
  // base's name; under each, the base first and its forms indented below it.
  // A base with none alive still heads its group (at 0) when a form of it is.
  const baseOf = (id: string) => z.variantBase.get(id) ?? id;
  const entry = (id: string, n: number, under: boolean) => {
    const caps = capOf.get(id), alive = aliveOf.get(id);
    const bands = [...new Set([...(caps?.keys() ?? []), ...(alive?.keys() ?? [])])].map((b) => {
      const a = alive?.get(b) ?? 0, c = RANGERS.has(id) ? 0 : caps?.get(b) ?? 0; // a pack that ranges has no band to fall short in
      if (!a && !c) return null;
      return c ? `${b} ${a}/${c}${a / c < 0.25 ? " !" : ""}` : `${b} ${a}`;
    });
    lines.push(`${under ? "      ↳ " : "  "}${bare(id)} — ${n}${delta(id, n, h6, "6h")}${delta(id, n, h24, "· 24h")}   [${bands.filter(Boolean).join(", ")}]`);
  };
  const groups = new Map<string, string[]>();
  for (const [id] of byMob) {
    const b = baseOf(id);
    if (b !== id) groups.set(b, [...(groups.get(b) ?? []), id]);
    else if (!groups.has(id)) groups.set(id, []);
  }
  const headed = new Set<string>();
  for (const b of [...groups.keys()].sort(byName)) {
    entry(b, counts.get(b) ?? 0, false);
    headed.add(b);
    for (const v of groups.get(b)!.sort(byName)) entry(v, counts.get(v) ?? 0, true);
  }
  // ...and the kinds with rows and nobody standing: gone, not merely low. A
  // base already heading a living form's group above is not repeated here.
  const gone = [...capOf.keys()].filter((id) => !counts.has(id) && !headed.has(id))
    .sort((a, b) => byName(baseOf(a), baseOf(b)) || (baseOf(a) === a ? -1 : baseOf(b) === b ? 1 : byName(a, b)));
  if (gone.length) {
    lines.push("", `None alive (${gone.length}):`);
    for (const id of gone) {
      const was = h6?.n[id] || h24?.n[id];
      const form = baseOf(id) !== id ? ` (a form of ${bare(baseOf(id))})` : "";
      lines.push(`  ${bare(id)}${form}${was ? ` — was ${was}` : ""}   [${[...capOf.get(id)!.entries()].map(([b, c]) => `${b} 0/${c} !`).join(", ")}]`);
    }
  }
  // WHAT EACH GROUND IS GOING THROUGH (conditions.ts), and how near the next.
  lines.push("", ...conditions.censusLines(z, now));
  // THE SURFACE WARDEN (rome, 2026-10-30): his whole round is open ground, and
  // the census caught him in the halls with no way to say where. This says the
  // room he stands in, its band, and the post he is walking to next.
  {
    const ws = [...z.creatures.values()].filter((c) => c.templateId === "warden-surface");
    lines.push("", `The surface wardens (${ws.length}):`);
    if (!ws.length) lines.push("  (none alive)");
    for (const c of ws) {
      const route = patrolRoute(c.templateId, c.home) ?? [];
      const on = route.includes(c.roomId);
      const next = route[(c.patrolIdx ?? 0) % Math.max(1, route.length)];
      lines.push(`  ${world.rooms.get(c.roomId)?.name ?? c.roomId} (${band(c.roomId)}) — ${on ? "on his round" : "OFF his round"}; next post ${world.rooms.get(next ?? "")?.name ?? next ?? "?"}${c.target ? "; fighting" : ""}`);
    }
  }
  // THE DRAKES (2026-12-10): where each one is. In the air it is in no room (aloft
  // takes it off the map), so that says which band it is over and which way it is
  // going; down afield, the room it killed in and how long it has left there.
  {
    const ds = [...z.creatures.values()].filter((c) => SUMMIT_BOSSES.has(c.templateId));
    lines.push("", `The drakes (${ds.length}):`);
    if (!ds.length) lines.push("  (none alive)");
    for (const c of ds) {
      const name = world.mobTemplates.get(c.templateId)?.name ?? c.templateId;
      const room = (id?: string) => `${world.rooms.get(id ?? "")?.name ?? id ?? "?"} (${band(id ?? "")})`;
      const mins = (t?: number) => `${Math.max(0, Math.round(((t ?? now) - now) / 60_000))}m`;
      let where: string;
      if (c.aloft !== undefined) {
        const plan = c.flightPlan ?? [], idx = c.flightIdx ?? 0;
        where = `FLYING, in no room: passing over the ${plan[idx] ?? "?"}, ${c.homeward ? "on its way home" : `hunting, out as far as the ${plan[Math.floor((plan.length - 1) / 2)] ?? "?"}`}; comes down at ${room(c.roomId)} in ${mins(c.aloft)} unless it kills first`;
      } else if (ai.drakeAfield(c) !== undefined) {
        where = `${room(c.roomId)}, down afield; flies home in ${mins(c.awayUntil)}`;
      } else where = `${room(c.roomId)}${c.roomId === (c.home ?? c.roomId) ? ", home" : ""}`;
      const doing = c.target ? "fighting" : c.holding ? "on a kill" : c.asleep ? "asleep" : (c.hunger ?? 0) >= HUNGRY_AT ? "hungry" : "fed";
      lines.push(`  ${name.replace(/^the /i, "")}: ${where} — ${Math.round(c.hp)}/${world.mobTemplates.get(c.templateId)?.max_hp ?? c.hp} hp, ${doing}`);
    }
  }
  // THE PACKS THAT RANGE (RANGERS): where each is, the ground it chose and why.
  for (const tid of [...RANGERS]) {
    const pack = [...z.creatures.values()].filter((c) => c.templateId === tid).sort((a, b) => (a.id < b.id ? -1 : 1));
    const rows = world.mobSpawns.filter((s) => s.template_id === tid).length;
    const name = world.mobTemplates.get(tid)?.name ?? tid;
    lines.push("", `The ${name.replace(/^an? /, "")}s (${pack.length} of ${rows}${pack.length && ai.packBroken(z, pack[0]) ? ", BROKEN: running from every fight" : ""}):`);
    const lead = pack[0];
    if (!lead) { lines.push("  (none alive)"); continue; }
    const ago = (t?: number) => t ? `${Math.round((now - t) / 60_000)}m ago` : "never";
    lines.push(`  ground: ${lead.rangeBand ?? "(not chosen yet)"}, chosen ${ago(lead.rangeSince)}${lead.rangeScore !== undefined ? `, score ${lead.rangeScore.toFixed(2)}` : ""}; heading for ${world.rooms.get(lead.home ?? "")?.name ?? lead.home ?? "?"}; weighs again in ${Math.max(0, Math.round(((lead.rangeAt ?? now) - now) / 60_000))}m`);
    for (const c of pack) {
      const max = world.mobTemplates.get(c.templateId)?.max_hp ?? c.hp;
      const doing = c.target ? "fighting" : c.holding ? "on a kill" : c.asleep ? "asleep" : (c.hunger ?? 0) >= HUNGRY_AT ? "hungry" : "fed";
      lines.push(`  ${world.rooms.get(c.roomId)?.name ?? c.roomId} (${band(c.roomId)}) — ${Math.round(c.hp)}/${max} hp, ${doing}`);
    }
  }
  // THE DRAKE LOG (2026-12-10, in place of the marks): each drake's last moves, newest
  // last, so where it went is read off the record (ai.drakeNote).
  const ago = (t: number) => { const m = Math.max(0, Math.round((now - t) / 60_000)); return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`; };
  for (const c of [...z.creatures.values()].filter((k) => SUMMIT_BOSSES.has(k.templateId))) {
    lines.push("", `The ${(world.mobTemplates.get(c.templateId)?.name ?? c.templateId).replace(/^the /i, "")}'s log:`);
    if (!c.drakeLog?.length) lines.push("  (nothing yet: it starts with its next move)");
    for (const [at, line] of c.drakeLog ?? []) lines.push(`  ${ago(at).padEnd(9)} ${line}`);
  }
  z.send(session, lines.join("\n"));
}

// THE RECKONING (mig 101): the dungeon's own boards, shown to any who ask. Only
// wanderers who chose to enter ('publish score') appear — the same opt-in law as
// the sheet. Two boards: legend (kings, blood, and slain) and trophies (hoards).
// Your own rank is called out even when you're nowhere near the top.
export async function cmdLeaderboard(z: ZoneDO, session: Session): Promise<void> {
  const TOP = 10;
  const boards: Array<{ key: "legend" | "trophies"; head: string }> = [
    { key: "legend", head: "— legend: kings felled, blood spilled, all slain, creatures known, the land charted —" },
    { key: "trophies", head: "— trophies: the deepest hoards —" },
  ];
  // LIVE, not as-last-published: the numbers are computed at read time now, so
  // a board can never show somebody's July figure in August.
  const lines: string[] = ["THE DUNGEON'S RECKONING — the mighty, as they stand right now."];
  for (const b of boards) {
    const top = await loadLeaderboard(z.env.DB, b.key, TOP, z.lbOpts());
    lines.push("", b.head);
    if (top.length === 0) {
      lines.push("  (no names yet — be the first: 'publish score')");
      continue;
    }
    let shownSelf = false;
    top.forEach((e, i) => {
      const you = e.pubkey === session.pubkey;
      if (you) shownSelf = true;
      lines.push(`  ${String(i + 1).padStart(2)}. ${e.name.padEnd(16)} ${String(e.score).padStart(6)}${you ? "  <- you" : ""}`);
    });
    if (!shownSelf) {
      const mine = await leaderboardRank(z.env.DB, session.pubkey, b.key, z.lbOpts());
      if (mine) {
        lines.push("   …");
        lines.push(`  ${String(mine.rank).padStart(2)}. ${session.name.padEnd(16)} ${String(mine.score).padStart(6)}  <- you`);
      }
    }
  }
  lines.push("", "('publish score' enters you on the boards — in here, and beyond the walls.)");
  z.send(session, lines.join("\n"));
}

export async function cmdName(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const name = arg.trim();
  if (!name) return z.send(session, `Name yourself what? (name <yourname>)`);
  if (!/^[a-z0-9][a-z0-9_-]{1,15}$/i.test(name)) {
    return z.send(
      session,
      "Names are 2-16 characters: letters, numbers, - or _.",
    );
  }
  if (name.toLowerCase() === session.name.toLowerCase()) {
    if (session.named) return z.send(session, `You are already ${session.name}.`);
    // Keeping the name the dungeon gave you is choosing it (2026-12-03: an
    // older wanderer kept "Irongate" and could never claim it, so 'publish
    // profile' refused them for good).
    await renamePlayer(z.env.DB, session.pubkey, session.name);
    session.named = true;
    z.send(session, `The dungeon will remember you as ${session.name}.`);
    try { session.ws.send(JSON.stringify({ v: 0, t: "ppub-offer", name: session.name })); } catch {}
    z.sendStatus(session);
    return;
  }
  // ONE NAME PER WANDERER (rome, 2026-11-18). The dungeon's own name may be
  // traded once for one you choose, and that one is for good: a name carries a
  // reputation on the boards and in the records, so another name is another
  // wanderer. (A Nostr profile name adopted on arrival is that one choice.)
  if (session.named) {
    return z.send(session, `The dungeon already knows you as ${session.name}, and a name is for good. Another name is another wanderer.`);
  }
  const ok = await renamePlayer(z.env.DB, session.pubkey, name);
  if (!ok) return z.send(session, `Someone in the dungeon already answers to ${name}.`);
  const old = session.name;
  session.name = name;
  session.named = true;
  z.send(session, `The dungeon will remember you as ${name}.`);
  // the page offers to put the name on Nostr (a key the game made, only; opt-in)
  try { session.ws.send(JSON.stringify({ v: 0, t: "ppub-offer", name })); } catch {}
  z.roomFeed(session.roomId, `${old} is now known as ${name}.`, session.pubkey, false);
  z.sendStatus(session);
}

export function cmdRest(z: ZoneDO, session: Session): void {
  if (z.inCombat(session)) {
    return z.send(session, "Rest, now? Something here has other plans for you.");
  }
  // You can't close your eyes with something sharing the room, even if it
  // hasn't turned on you yet — a rat in the corner is a knife waiting to be
  // drawn. (A hidden lurker doesn't block it: you don't know it's there, and
  // resting into its jaws is exactly the risk it lives on.)
  // (Nor a lodger lying among Godleave's dead, nor a sloth you have not made out in
  // its moss: refusing you, by name, gave both away. 2026-12-29.)
  // (Nor does one that is OFF THE MAP — the summit's animal out over the world
  // is not sharing the room with you, and an empty ring is a legal place to
  // sleep. It landing on you while you lie in it is the risk, and that is a
  // different rule; see ai.drakePassage.)
  const menace = [...z.creatures.values()].find(
    (c) => c.roomId === session.roomId && !c.hidden && c.aloft === undefined && !z.mossUnseen(c, session),
  );
  if (menace) {
    const mt = z.world!.mobTemplates.get(menace.templateId)!;
    return z.send(session, `Not with ${mt.name} in the room. You'd never close your eyes.`);
  }
  if (session.resting) return z.send(session, "You are already resting.");
  if (events.tideFlooded(z, session.roomId)) {
    return z.send(session, "Rest, here? The water is at your waist and still moving. Climb first.");
  }
  session.resting = true;
  z.addTrace(session.roomId, { kind: "rest", at: Date.now() });
  // THE GATE FORGETS THE MARKED. The toll clerk's brand fades on its own; the
  // gate's threshold is the one place the road's memory is scrubbed outright —
  // the keeper's ground is not the road's. Same quiet law as hobble (rest at a
  // gate mends the leg): a safe threshold is where being seen stops being true.
  if (z.world!.entryRooms.has(session.roomId) && session.markedUntil) {
    session.markedUntil = undefined;
    z.send(session, "The threshold's stillness takes it — the road's eye on you, whatever it was, lets go. You are unremarked again.", "amb");
  }
  // Whole men sit down too (rome, 2026-07-13): rest is a posture, not a
  // medicine. Unhurt it heals nothing, but it still unbinds a limp, still
  // leaves a camp trace, still makes you warm furniture for a rat — and it
  // still drops you the instant you move. The chip just stops nagging.
  const hurt = session.hp < session.maxHp;
  // REST READS THE GROUND (zone-data.REST). The old pool was one register —
  // cold stone, fallen blocks, a far-off drip — and it answered for the whole
  // world, so a wanderer lying down in a sunlit wood was told the stone was
  // cold and the dark was keeping them company. Now the band speaks its own
  // posture; a band with no pool of its own falls back to the dungeon's.
  // A den's hearth, if this is one (den.lightHearth): it burns a bundle of
  // wood and the rest mends by fire. Said instead of the ground's own line.
  const fire = den.lightHearth(z, session);
  if (fire) z.send(session, fire);
  else {
    const flavor = REST[restsAs(session.roomId, z.regionOf(session.roomId)) as Region] ?? REST.upper!;
    z.send(session, pick(hurt ? flavor.hurt : flavor.whole));
  }
  // DREAMS (2026-08-29). Rest occasionally reads YOU, not just the ground — a
  // dream keyed to where you slept, and it can teach the world's secrets
  // without ever being a tutorial. It touches nothing: no heal, no door
  // opening because you slept, no answer out of the riddle's own mouth.
  if (chance(DREAM_ODDS)) {
    const keys: string[] = [];
    if (isBloodMoon()) keys.push("redmoon");
    // WHERE YOU SLEPT, and only that. bellOpen and seaLevel are world state, not
    // room state: with those in, a sleeper in a crypt on the far side of the map
    // could dream the tide going out because the sea happened to be up somewhere
    // else. The room-side halves already said the true thing on their own.
    if (events.keepRoom(z, session.roomId)) keys.push("bell");
    if ([...z.riddleWrong.keys()].some((k) => k.endsWith(`|${session.pubkey}`))) keys.push("riddle");
    if (z.regionOf(session.roomId) === "crossing") keys.push("tide");
    if (z.roomHasFirekeeper(session.roomId) || z.roomLit(session.roomId)) keys.push("fire");
    if (DEEP_ROOMS.has(session.roomId)) keys.push("deep");
    z.send(session, pick(DREAMS[keys.length ? pick(keys) : "road"]), "amb");
  }
  z.roomFeed(session.roomId, `${session.name} settles down to rest.`, session.pubkey, false); // resting: local only, nobody spectates a nap
  // And drop the now-redundant `rest` chip (rome, 2026-08-21). The chip builder
  // has always excluded a resting player; nothing re-pushed chips when the rest
  // BEGAN, so the button sat there offering a thing you were already doing.
  // Same one-liner as cmdStudy. Coming out of rest needs none: you leave it by
  // moving (which re-describes) or by mending full, and a whole man is over the
  // chip's own hp test anyway.
  z.sendCtx(session);
}

// Fishing: only off the Pocket of Air's dry shelf, a line dropped into the
// black flood below. Rarely anything takes it — but a fish is good, fresh
// food, and the eel is a real meal. A short patience between casts.
// A catch (or a snag) spends from the water's budget; the last one starts the
// pool's rest clock — it forgets you slowly.
function spendPool(z: ZoneDO, roomId: string, pool: { left: number; at: number; by?: string }, restMs = FISH_POOL_REST_MS, by?: string): void {
  pool.left -= 1;
  // The rest is the WATER's, not this function's. It was hard-coded to the
  // fishing rest, which quietly made WRECK_DIVE_REST_MS a dead constant and ran
  // the wreck on 25 minutes instead of its own 45.
  if (pool.left <= 0) { pool.at = Date.now() + restMs; pool.by = by; }
  z.fishStock.set(roomId, pool);
}

// Drop a line where the water pools. Depth decides the table: surface water
// (the fen, the orchard) is mostly cave-fish and wakes under RAIN; the deep
// flood gives up eels and, rarely, the marrow-lamprey. A miss can still snag
// scrap off the bottom — the flood keeps a little iron for the patient.
export async function cmdFish(z: ZoneDO, session: Session): Promise<void> {
  const world = z.world!;
  if (z.inCombat(session)) return z.send(session, "Not with something trying to kill you.");
  if (!FISHING_ROOMS.has(session.roomId) && !wildPlaces.fishes(z, session.roomId)) {
    return z.send(session, "There's no water here to fish. You'd need to drop a line where the flood pools deep — or where the fen lies still.");
  }
  // THE ICE (5a): the still waters freeze over in the cold, and nothing takes
  // a line through it.
  if (events.frozen(z, session.roomId)) {
    return z.send(session, "The water is frozen solid — nothing takes a line through it, and nothing under it is biting either.");
  }
  const now = Date.now();
  if (session.lastFishAt && now - session.lastFishAt < FISH_COOLDOWN_MS) {
    return z.send(session, "You've only just cast. Let the line settle.");
  }
  session.lastFishAt = now;
  // Pools fish out: each water holds a few catches, then goes quiet while it
  // forgets you. (This is what keeps the fen from being a money pump.)
  let pool = z.fishStock.get(session.roomId);
  if (!pool || (pool.left <= 0 && now >= pool.at)) {
    pool = { left: FISH_POOL_CATCHES, at: 0 };
    z.fishStock.set(session.roomId, pool);
  }
  if (pool.left <= 0) {
    return z.send(session, pick([
      "Nothing is biting here anymore. The water needs to forget you.",
      "You've pulled what this water will give for now.",
    ]));
  }
  const surface = FISHING_SURFACE.has(session.roomId);
  const dam = wildPlaces.fishes(z, session.roomId), deep = wildPlaces.onWater(session.roomId); // behind the heapers' dam; out in the boat
  const beck = dam || FISHING_BECK.has(session.roomId), lake = dam || LAKE_FISH.has(session.roomId); // the lake holds the beck's fish, and has no current
  // THE EEL DITCH (2026-09-01): the wood's first water, cut by somebody who
  // knew eels keep alive out of water — so the ditch gives eel, and often.
  const ditch = FISHING_DITCH.has(session.roomId);
  // THE CROSSING (mig 190) fishes as two different things, because it WAS two
  // different things: open salt water you cast into, and the eel cutter's set
  // grigs, which you do not cast into at all — you lift them.
  const sea = FISHING_CROSSING.has(session.roomId);
  const grigs = CROSSING_TRAPS.has(session.roomId);
  const traps = session.roomId === "the-trap-line" || grigs;
  const biting = (surface || sea) && events.raining(z, session.roomId);
  // THE RUN IS THE NIGHT; THE FLOOD IS THE HOUR (2026-08-29). The eels move
  // all through the dark night of the moon, and hardest on the making water —
  // so the tide multiplies the run instead of gating it. Double for the run,
  // double again while the water makes.
  const runMult = events.eelRunOn(z, session.roomId)
    ? EEL_RUN_FISH_MULT * (events.eelRunFlooding(z, session.roomId) ? EEL_RUN_FLOOD_MULT : 1)
    : 1;
  if (!chance(Math.min(0.9, FISH_ODDS * (biting ? RAIN_BITE_MULT : 1) * runMult))) {
    // The bottom keeps old iron; sometimes the hook finds that instead.
    if (chance(JUNK_SNAG_ODDS) && (await z.grantItem(session, "scrap-iron"))) {
      spendPool(z, session.roomId, pool, undefined, session.name);
      z.send(session, pick([
        "The line snags dead weight — you haul up a fist of scrap iron, dripping.",
        "Something heavy and lifeless: old iron off the bottom, good for the forge.",
      ]), "gain");
      z.sendCtx(session);
      z.markSimDirty();
      return;
    }
    return z.send(session, pick(biting ? [
      "The rain pocks the water and something rolls near the line — not this cast.",
      "A hard tug in the downpour — then gone. They're moving down there.",
    ] : traps ? [
      "You lift the trap, tip it, and put it back. Weed, and a stone somebody used for a weight.",
      "The withies come up heavy and come up empty — whatever was in this one got out the way it came in.",
      "Nothing in this one. You reset it mouth-upstream, the way it was set, because it seems wrong not to.",
    ] : lake ? LAKE_MISS : beck ? [
      "The line goes down the current and comes back with the current, and nothing has an opinion about it.",
      "Something moves under the far bank — a shadow with a shadow's timing — and does not come out again.",
      "The water goes over the stones and keeps going, and takes your line with it, and gives you nothing.",
    ] : surface ? [
      "The fen lies flat under its own scum. Nothing takes the line.",
      "A ripple crosses the still water, going somewhere else.",
      "You wait. The fen keeps its own counsel.",
    ] : ditch ? [
      "The ditch lies brown and still. Nothing takes the line, but something in it watches the hook go by.",
      "A slow swirl under the far bank, and then nothing. The eels are not hungry for this.",
      "You wait. The ditch keeps its own counsel, which is older than the fen's.",
    ] : [
      "You lower a line into the black water and wait. Nothing takes it.",
      "The water lies flat and still. Whatever's down there isn't hungry.",
      "A tug — then slack. Gone before you could haul it up.",
      "You wait, and wait, and the flood keeps its own.",
      "Something brushes the line and thinks better of it.",
    ]));
  }
  // Depth writes the table, and so does the WATER: the lamprey never rises to
  // surface water, the cave fish never comes out of a river, and a line of eel
  // traps catches what eel traps are for.
  const fishId = deep && chance(LAKE_CHAR_ODDS) ? "lake-char" // caught nowhere but off the boat
    : grigs
    ? (chance(CROSSING_TRAP_EEL) ? "pale-eel" : "salt-fish")
    : sea
    ? (chance(SEA_EEL_ODDS) ? "pale-eel" : "salt-fish")   // salt water gives no trout and never will
    : traps
    ? (chance(TRAP_EEL_ODDS) ? "pale-eel" : "river-trout")
    : beck
    ? (chance(BECK_EEL_ODDS) ? "pale-eel" : "river-trout")
    : surface
    ? (chance(EEL_SURFACE_ODDS) ? "pale-eel" : "cave-fish")
    : ditch
    ? (chance(DITCH_EEL_ODDS) ? "pale-eel" : "cave-fish")
    : chance(LAMPREY_ODDS) ? "marrow-lamprey"
    : chance(PALE_EEL_ODDS) ? "pale-eel" : "cave-fish";
  const fish = world.itemTemplates.get(fishId);
  if (!fish) return z.send(session, "Something takes the line — but it slips free before you can land it.");
  if (deep && wildPlaces.takesCatch(z, session, fish.name)) return; // the under-rower (lake.ts)
  if (!(await z.grantItem(session, fish.id))) {
    return z.send(session, z.foodCapped(session, fish.id)
      ? `Something takes the line — but you're carrying all the food you can, and you let ${fish.name} slip back under.`
      : `Something takes the line — but your pack is full, and you have to let ${fish.name} go.`);
  }
  spendPool(z, session.roomId, pool, undefined, session.name);
  z.send(session, (fishId === "marrow-lamprey"
    ? `The line dives and holds — you fight it up hand over hand: ${fish.name}, coiling like a question.`
    : traps
    ? `The trap comes up heavy and moving. You get the mouth of it open over your hands and there is ${fish.name} in it, and it has been in there a while.`
    : fishId === "pale-eel"
    ? `The line goes taut and FIGHTS you — you haul up ${fish.name}, thrashing.`
    : deep
    ? `The line goes straight down, and stays down, and then comes up a yard at a time. You bring ${fish.name} in over the side, and it lies in the bottom of the boat and shines.`
    : fishId === "river-trout"
    ? lake ? `The cork goes over on its side and then under, and stays under. You bring ${fish.name} in along the bank, bright and hard and bending.`
    : `The line goes across the current and stops, and then everything happens at once — you bring ${fish.name} up the shingle, bright and hard and bending.`
    : `The line goes taut — you haul up ${fish.name}.`)
    + ` [${fish.rarity}] (unclaimed — good, fresh food)`, "gain");
  z.roomFeed(session.roomId, `${session.name} lands a catch from the ${lake ? "lake" : beck ? "beck" : surface ? "still water" : ditch ? "ditch" : "flood"}.`, session.pubkey, false);
  z.sendCtx(session);
  z.markSimDirty();
}

// ---- listen: an ear pressed to the dark ----
// roomSound PUSHES what happens next door; listen is the pull — take the
// neighboring rooms by their standing sounds. One line per open way, loudest
// thing first: a fight, then whatever stands there (STILL_SOUNDS voice or its
// family's register), then a person keeping still, then the water itself.
// Closed iron blocks it, same rule as roomSound. Hidden lurkers make no sound
// — silence is what an ambush sounds like, and the fen's lights lie through
// this channel too. Listening is the one scouting act that costs nothing:
// no noise, no trace, nothing knows you did it.
const LISTEN_DIRS: Record<string, string> = {
  n: "north", north: "north", s: "south", south: "south", e: "east", east: "east",
  w: "west", west: "west", u: "up", up: "up", d: "down", down: "down",
  nw: "northwest", northwest: "northwest", ne: "northeast", northeast: "northeast",
  sw: "southwest", southwest: "southwest", se: "southeast", southeast: "southeast",
};

// STEEL ON STEEL (rome, 2026-12-04): a fight in this room where a wanderer's
// steel blade meets steel on the other side - one of the STEEL_FIGHTERS, or a
// wanderer with a steel blade or steel worn on them.
function steelWorn(z: ZoneDO, s: Session, weaponOnly: boolean): boolean {
  return s.items.some((c) => {
    if (!c.equipped) return false;
    const slot = z.world!.itemTemplates.get(c.itemId)?.slot ?? "";
    return (weaponOnly ? slot === "weapon" : slot !== "") && isMetal(c.itemId);
  });
}
export function steelFight(z: ZoneDO, roomId: string): boolean {
  for (const s of z.sessions.values()) {
    if (s.roomId !== roomId || z.outOfWorld(s) || !steelWorn(z, s, true)) continue;
    const foe = s.target ? z.creatures.get(s.target) : undefined;
    if (foe && foe.roomId === roomId && STEEL_FIGHTERS.has(foe.templateId)) return true;
    for (const c of z.creatures.values()) if (c.roomId === roomId && c.target === s.pubkey && STEEL_FIGHTERS.has(c.templateId)) return true;
    const other = s.pvpTarget ? [...z.sessions.values()].find((o) => o.pubkey === s.pvpTarget && o.roomId === roomId) : undefined;
    if (other && steelWorn(z, other, false)) return true;
  }
  return false;
}

type ListenCue = { mob?: string; act: string; dir: string };
function heardIn(z: ZoneDO, roomId: string, cues?: ListenCue[], dir = ""): string {
  const world = z.world!;
  // A fight drowns everything else in the room.
  const fighting =
    [...z.creatures.values()].some((c) => c.roomId === roomId && c.target) ||
    [...z.sessions.values()].some((s) => s.roomId === roomId && !z.outOfWorld(s) && z.inCombat(s));
  if (fighting && steelFight(z, roomId)) { cues?.push({ act: "clash", dir }); return "steel ringing on steel — blows landing, and breathing that breaks"; }
  if (fighting) { cues?.push({ act: "fight", dir }); return "the sounds of a fight — blows landing, and breathing that breaks"; }
  // The loudest standing thing: a bespoke voice if it has one, else its
  // family's register. More than one audible and the ear can tell.
  const audible = [...z.creatures.values()].filter(
    (c) => c.roomId === roomId && c.aloft === undefined // ...nor a thing that is off over the world (ai.drakePassage)
      && !(LURKERS.has(c.templateId) && c.hidden) && !goodleave.lies(c),
  );
  const parts: string[] = [];
  if (audible.length > 0) {
    const c = audible.find((a) => STILL_SOUNDS[a.templateId]) ?? audible[0];
    // A sleeper reads as sleep to a pressed ear — the window is audible too.
    const voice = c.asleep ? "slow, even animal breathing — something fast asleep"
      : STILL_SOUNDS[c.templateId]
      ?? (DROWNERS.has(c.templateId) ? "water moving, slow, around something standing in it"
        : HOLLOW.has(c.templateId) ? "the dry click and resettle of old bone"
        : THIEVES.has(c.templateId) ? "a boot placed carefully, then stillness"
        : `slow animal breathing, and claws shifting on ${groundWord(z.regionOf(roomId), roomId)}`);
    if (!/^(nothing|no sound)/i.test(voice)) cues?.push({ mob: c.templateId, act: c.asleep ? "breathing" : "idle", dir });
    parts.push(voice + (audible.length > 1 ? " — and it is not alone" : ""));
  }
  // People never hide under the beasts: stillness leaks sound (shifting,
  // breath, gear creak), so a gate-camper is always there for a pressed ear
  // to find. rome's anti-camping law, made a read.
  const folk = [...z.sessions.values()].filter((s) => s.roomId === roomId && z.reachable(s));
  if (folk.length > 0) {
    // A full pack betrays its owner even standing still — loose iron can't
    // hold its breath. The other half of the burden law: the fat run is loud.
    const heavy = folk.some((s) => z.burdened(s));
    const iron = folk.some((s) => z.burdened(s) && z.packIsIron(s)); // a pack of furs creaks, it does not clink
    if (!audible.length) cues?.push({ act: iron ? "metal" : "breathing", dir });
    parts.push(folk.length > 1
      ? "more than one set of human lungs, all keeping still" + (iron ? " — and the soft clink of loose iron among them" : heavy ? " — and the creak of a heavy pack among them" : "")
      : folk[0].resting
        ? "slow, even breathing — sleep, or something near it"
        : heavy
          ? (iron ? "metal shifting under cloth — someone keeping still under a heavy load" : "a pack's straps creaking — someone keeping still under a heavy load")
          : "the small sounds of someone keeping still: cloth, a held breath");
  }
  const town = unthank.heardAt(z, roomId); // the people of Unthank, at their work
  if (town) { cues?.push({ act: town.noise, dir }); parts.push(town.words); }
  const taps = cutter.heardAt(z, roomId);
  if (taps) { cues?.push({ act: "tap", dir }); parts.push(taps); }
  if (parts.length > 0) return parts.join("; and ");
  if (events.tideFlooded(z, roomId)) return "deep water, moving slow and heavy";
  // Marsh-light weather keeps its lie even under a pressed ear.
  if (LIGHTS_ROOMS.has(roomId) && events.phaseOf(z, "lights") === "active") {
    return "careful footsteps, keeping to the water's edge";
  }
  // An empty room still has to sound like WHERE IT IS. The drip is the
  // dungeon's silence and it was answering for the whole world — including 170
  // rooms of wood, where there is no stone to drip off (2026-08-02).
  const region = wordsOf(roomId, z.regionOf(roomId)) as Region;
  return pick(HEARD_EMPTY[region] ?? HEARD_EMPTY.upper!);
}

// What the fen counts: everything loose in the pack EXCEPT the three things
// that keep you alive out there. Rations, torches and dressings each have a cap
// of their own already (8/5/6), and a provisioned hunter carries nineteen of
// them before any gear — stopping him is not stopping cargo. Everything else,
// counted as RAW ITEMS and not slots, because a stack of twenty scrap is one
// slot and twenty things to carry.
export function fenGoods(z: ZoneDO, session: Session): number {
  let n = 0;
  for (const c of session.items) {
    if (c.equipped) continue; // worn and wielded is you, not cargo
    const t = z.world!.itemTemplates.get(c.itemId);
    if (!t) continue;
    if (t.edible) continue;                       // rations
    if (c.itemId === TORCH_ITEM) continue;        // light
    if ((t.staunch ?? 0) > 0) continue;           // dressings
    n++;
  }
  return n;
}

// THE VANTAGE (2026-09-04). Twenty-three rooms say you can see from them; this
// is what happens when you do. One hop out, what is standing there and which
// way — and the weather decides how much of that you actually get, because
// height is worth nothing through fog and nothing in the dark.
//
// LURKERS ARE NEVER REPORTED. A thing whose whole nature is being unseen until
// it strikes is not undone by a man up a tree, and a scan that quietly called an
// occupied room empty would be worse than having no scan at all.
export function cmdScan(z: ZoneDO, session: Session, _arg: string): void {
  const world = z.world!;
  if (!VANTAGE_ROOMS.has(session.roomId)) {
    return z.send(session, "There is nothing to see from here that you cannot see by standing in it. You would want height, or an edge.");
  }
  if (z.inCombat(session)) return z.send(session, "Not with something in front of you.");
  // Fog first: it is the one weather that takes the whole thing, and the room
  // has already told anybody standing here that it would.
  if (events.foggy(z, session.roomId)) {
    return z.send(session, "You look out, and the fog looks back. Somewhere under it the country is doing whatever it is doing, and none of it is any of your business from up here.");
  }
  // And the dark. A torch in your hand is worse than useless for this — it buys
  // you ten feet and costs you everything past them. The exception is the full
  // moon, which is the first thing in this game a full moon has ever done FOR a
  // wanderer instead of to them.
  if (eclipsePhase() === "active") return z.send(session, ECLIPSE_FAR);
  const night = isNight();
  const moon = isFullMoon();
  if (night && !moon) {
    return z.send(session, "The country is out there in the dark, black on black, and you can make out the shape of nothing in it. On a bright enough night you might.");
  }
  const thin = events.raining(z, session.roomId); // movement, but no detail
  const exits = (world.exits.get(session.roomId) ?? []).filter(
    (e) => !e.key_item || z.openDoors.has(`${session.roomId}:${e.dir}`),
  );
  const lines: string[] = [];
  for (const e of exits) {
    const seen: string[] = [];
    for (const c of z.creaturesInRoom(e.to_room)) {
      if (c.hidden || LURKERS.has(c.templateId) || z.mossUnseen(c, session)) continue; // unseen is unseen, height or no height
      const t = world.mobTemplates.get(c.templateId);
      if (t) seen.push(t.name);
    }
    for (const s of z.sessions.values()) {
      if (s.roomId !== e.to_room || s.pubkey === session.pubkey || z.outOfWorld(s)) continue;
      seen.push(s.name);
    }
    if (!seen.length) continue;
    const where = dirPhrase(e.dir);
    lines.push(thin
      ? `Something moves ${where}${seen.length > 1 ? " — more than one thing" : ""}.`
      : `${cap(andList(seen))} ${seen.length > 1 ? "are" : "is"} ${where}.`);
  }
  if (!lines.length) {
    return z.send(session, thin
      ? "You watch the ground around you through the rain for a while. Nothing in it is moving that the weather is not moving."
      : "You read the ground around you, one approach at a time, and every one of them is empty. It is worth knowing.", "study");
  }
  z.send(session, (thin
    ? "You get what the rain lets you have: shapes, and the direction of them."
    : "From up here the ground around you reads like a page.") + "\n" + lines.join("\n"), "study");
  z.roomFeed(session.roomId, `${session.name} stands a while, reading the ground.`, session.pubkey, false);
}

export function cmdListen(z: ZoneDO, session: Session, arg: string): void {
  const world = z.world!;
  // Rain flattens everything. Hunting weather works both ways.
  if (events.raining(z, session.roomId)) {
    return z.send(session, "You cup an ear, but the rain hammers everything flat. You'd hear nothing softer than a scream.");
  }
  const want = arg ? LISTEN_DIRS[arg] : undefined;
  if (arg && !want) return z.send(session, "Listen which way? North, south, east, west, up, or down — or just listen.");
  const exits = [...(world.exits.get(session.roomId) ?? [])].sort(
    (a, b) => (DIR_ORDER[a.dir] ?? 9) - (DIR_ORDER[b.dir] ?? 9),
  );
  const picked = want ? exits.filter((e) => e.dir === want) : exits;
  if (picked.length === 0) {
    const ground = groundWord(z.regionOf(session.roomId), session.roomId);
    return z.send(session, want
      ? `No way opens that way — just your ear against ${ground}.`
      : `${cap(ground)} all around. Nothing comes through.`);
  }
  const quiet = events.quieted(z, session.roomId);
  const cues: ListenCue[] = [];
  const lines = [quiet
    ? "You go still. There is nothing to listen past — the wood is holding its breath with you."
    : "You go still and give the dark your ear."];
  // The dome gathers the whole cave, and under it the ring's stones singing (cave.ts).
  if (session.roomId === cave.SOUNDING_ROOM && !want) lines.push(cave.soundingLine(z));
  for (const e of picked) {
    // The secret doors keep their own state: the moon, the tide and the bell
    // are not in openDoors, but a door standing open is not cold iron either —
    // and a tide door standing silted is cold iron, whatever the water is doing.
    const sealed = e.key_item && !z.openDoors.has(`${session.roomId}:${e.dir}`)
      && !(e.key_item === MOON_DOOR_KEY && isNight() && isFullMoon())
      && !(e.key_item === TIDE_DOOR_KEY && events.seaLevel(z) === 0 && z.tideSilt <= 0)
      && !(e.key_item === BELL_DOOR_KEY && events.bellOpen(z));
    lines.push(`${cap(dirPhrase(e.dir))}: ${sealed ? "cold iron, and nothing through it" : heardIn(z, e.to_room, cues, e.dir)}.`);
    // IN THE QUIET, SOUND CARRIES A ROOM FURTHER (2026-08-06). The silence is
    // not safety, it is a better microphone — and it points BOTH ways: what you
    // can hear two rooms out can hear you (ai.ts, QUIET_HEED_MULT).
    if (!quiet || sealed) continue;
    for (const f of world.exits.get(e.to_room) ?? []) {
      if (f.to_room === session.roomId) continue;
      const beyond = heardIn(z, f.to_room);
      if (/^nothing/i.test(beyond)) continue; // only report the far room when there IS something
      lines.push(`  ...and past that, ${dirPhrase(f.dir)} again: ${beyond}, faint.`);
    }
  }
  z.send(session, lines.join("\n"), "lore", undefined, cues.slice(0, 4));
}

// ---- dive: the tide's other half ----
// The flood hides the floor (describeRoom holds its tongue, cmdGet refuses);
// dive is how you get it back. Bare 'dive' gropes the drowned floor and names
// what the hands find — touch, not sight, so the dark asks for no light.
// 'dive <thing>' brings one up through the same pack/wear rules as any get.
// The price is the splash: it rings the same dinner bell as any noise, in
// the drowners' own hour.
export async function cmdDive(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  // THE BLACK SUMP (rome, 2026-10-31): the bank is dry, and the water is a
  // choice. Going in finds what the room says is there, and nothing else, and
  // you come out of it soaked through.
  if (session.roomId === WARREN_SUMP) {
    z.roomFeed(session.roomId, `${session.name} wades out into the black water and goes under.`, session.pubkey, false);
    z.roomSound(session.roomId, "Something goes into deep water {dir}, and the water closes over it.");
    z.creatureNoise(session.roomId);
    soak(session);
    z.sendStatus(session);
    return z.send(session, "You wade out off the bank and the bottom goes out from under you. The water is cold enough to stop your breath and it tastes of iron. Your hands find bones down there, big ones, long and smooth and laid together, and nothing else at all. You come up out of it and back onto the clay soaked to the skin.");
  }
  // THE WRECK DIVES (2026-09-01): the ribs of the great boat and the
  // half-drowned cart sit at rank 1 — when the sea comes up over them, you
  // can go down through the frames after what they carried. A slow water,
  // like every fishing water: a few catches, then it forgets you. The wreck
  // has no floor to name, so the dive IS the search.
  if (WRECK_DIVE_ROOMS.has(session.roomId)) {
    if (!events.seaUnder(z, session.roomId)) {
      return z.send(session, session.roomId === "the-wreck-ribs"
        ? "The ribs stand out of the water, black and hard as iron. The sea must come up over them first — the marks read the hour."
        : "The cart sits half out of the water, and its boards are gone. The sea must come up over it first — the marks read the hour.");
    }
    const drowner = [...z.creatures.values()].find(
      (c) => c.roomId === session.roomId && DROWNERS.has(c.templateId) && !c.hidden,
    );
    if (drowner) {
      const mt = world.mobTemplates.get(drowner.templateId)!;
      return z.send(session, `Not with ${mt.name} standing in this water. It is better under there than you will ever be.`);
    }
    // The water's budget: a few catches, then a rest while it forgets you.
    let pool = z.fishStock.get(session.roomId);
    if (!pool || (pool.left <= 0 && Date.now() >= pool.at)) {
      pool = { left: WRECK_DIVE_CATCHES, at: 0 };
      z.fishStock.set(session.roomId, pool);
    }
    if (pool.left <= 0) {
      return z.send(session, "The water here has given up what it will for now. It forgets you slowly.");
    }
    z.roomFeed(session.roomId, `${session.name} fills their lungs and goes under the black water.`, session.pubkey, false);
    z.roomSound(session.roomId, "A splash {dir}, then the slow churn of something working underwater.");
    z.creatureNoise(session.roomId);
    const won = WRECK_LOOT.filter((e) => chance(e.chance));
    if (!won.length) {
      return z.send(session, "You go under into the green dark and work through the frames with your hands: silt, cold iron, the bones of a boat too big for this coast. You come up with nothing but cold.");
    }
    const loot = pick(won);
    spendPool(z, session.roomId, pool, WRECK_DIVE_REST_MS);
    const item = loot.item;
    const t = world.itemTemplates.get(item);
    z.send(session, `You go under into the green dark, and your hands read the frames — and close on ${t?.name ?? "something"} in the silt. You come up with it, streaming.`, "gain");
    z.roomFeed(session.roomId, `${session.name} goes under at the wreck and comes up with something.`, session.pubkey, false);
    if (!z.packRoom(session, item)) {
      z.ground.set(session.roomId, [...(z.ground.get(session.roomId) ?? []), item]);
      z.send(session, "Your pack is full, so it lies at your feet, dripping.");
      z.refreshRoomCtx(session.roomId);
      return;
    }
    await z.grantItem(session, item, { kept: true });
    return;
  }
  // THE BAD WATER (clues.ts): the one the animals will not drink from has a
  // drowned wanderer in it, still in what they wore.
  const foul = clues.diveFoul(z, session.roomId);
  if (foul) {
    const t = world.itemTemplates.get(foul);
    z.roomFeed(session.roomId, `${session.name} fills their lungs and goes under.`, session.pubkey, false);
    z.creatureNoise(session.roomId);
    z.send(session, `You go under, and the bottom is soft, and your hands find cloth in it - and under the cloth, what is left of a wanderer who went in a long time ago and never came out. You work ${t?.name ?? "something"} loose and come up, and the water is cleaner for it.`, "gain");
    z.roomFeed(session.roomId, `${session.name} comes up out of the water with something, streaming.`, session.pubkey, false);
    if (!z.packRoom(session, foul)) {
      z.ground.set(session.roomId, [...(z.ground.get(session.roomId) ?? []), foul]);
      z.send(session, "Your pack is full, so it lies at your feet, dripping.");
      z.refreshRoomCtx(session.roomId);
      return;
    }
    await z.grantItem(session, foul, { kept: false });
    // ...and sometimes a key, still on its cord round what is left of the neck.
    if (chance(FOUL_KEY_ODDS)) {
      const kt = world.itemTemplates.get("strongbox-key");
      if (kt && await z.grantItem(session, kt.id)) z.send(session, `There is ${kt.name} on a cord round what is left of the neck. You take that too.`, "gain");
    }
    if (chance(FOUL_TIN_ODDS)) {
      const tin = world.itemTemplates.get("dry-cigarettes");
      if (tin && await z.grantItem(session, tin.id, { kept: true })) z.send(session, `In what is left of a coat pocket: ${tin.name}, sealed, and dry still.`, "gain");
    }
    return;
  }
  if (!events.tideFlooded(z, session.roomId)) {
    return z.send(session, "There's no drowned floor here to go under. The tide decides that.");
  }
  // Their element, their hour: going under with a drowned thing standing in
  // the same water is not a dive, it's a surrender.
  const drowner = [...z.creatures.values()].find(
    (c) => c.roomId === session.roomId && DROWNERS.has(c.templateId) && !c.hidden,
  );
  if (drowner) {
    const mt = world.mobTemplates.get(drowner.templateId)!;
    return z.send(session, `Not with ${mt.name} standing in this water. It is better under there than you will ever be.`);
  }
  // 'dive north' and kin: the water is down, not that way.
  if (arg && LISTEN_DIRS[arg]) arg = "";
  // The splash carries; everything with ears knows where you went under.
  z.roomFeed(session.roomId, `${session.name} fills their lungs and goes under the black water.`, session.pubkey, false);
  z.roomSound(session.roomId, "A splash {dir}, then the slow churn of something working underwater.");
  z.creatureNoise(session.roomId);
  if (!arg) {
    const found: string[] = [];
    for (const itemId of z.ground.get(session.roomId) ?? []) {
      const t = world.itemTemplates.get(itemId);
      if (t) found.push(t.name);
    }
    for (const inst of z.groundInstances.get(session.roomId) ?? []) {
      const t = world.itemTemplates.get(inst.itemId);
      if (t) found.push(t.name);
    }
    for (const cache of world.caches) {
      if (z.cacheRoomId(cache) === session.roomId && z.cacheLocked(cache)) {
        found.push(`the iron corner of ${cache.name}`);
      }
    }
    if (found.length === 0) {
      return z.send(session, "You go under into cold and black. Your hands sweep the drowned floor: silt, stone, nothing else. You come up gasping.");
    }
    return z.send(session, `You go under into cold and black, and your hands read the floor: ${found.join(", ")}. You come up gasping. (dive <thing> to bring one up)`);
  }
  // Named a thing: check by touch before committing the story to it.
  const onFloor = !!findItemIn(z, z.ground.get(session.roomId) ?? [], arg, session.roomId)
    || (z.groundInstances.get(session.roomId) ?? []).some((i) => {
      const t = world.itemTemplates.get(i.itemId);
      return !!t && nameMatches(t.name, arg);
    });
  if (!onFloor) {
    return z.send(session, "You go under and sweep the drowned floor — your hands close on nothing like that. You come up gasping.");
  }
  z.send(session, "You go under after it, hands out in the black.");
  return cmdGet(z, session, arg, true);
}

// ---- wash: scrub a killing off your hands ----
// The blood-on-the-killer mark fades on its own, but water hurries it. Any
// standing water (the fishing waters, a tide-drowned floor) or the open rain
// will do — a deliberate scrub takes all of it. It is not a private act: a
// witness sees you kneeling at the water working at your hands, and knows
// exactly what that means. (rome, 2026-07-12.)
export function cmdWash(z: ZoneDO, session: Session): void {
  const inRain = events.raining(z, session.roomId);
  // THE WELLS (2026-09-01): water where the rain isn't — the well-court and
  // the shallow well keep a draw for whoever has something to wash off.
  const atWater = FISHING_ROOMS.has(session.roomId) || WELL_ROOMS.has(session.roomId) || SPRING_ROOMS.has(session.roomId) || KNEEL_ROOMS.has(session.roomId) || events.tideFlooded(z, session.roomId);
  if (!inRain && !atWater) {
    return z.send(session, "There's no water here to wash in — no pool, no rain, nothing to run your hands under.");
  }
  // You do not draw from a well at a waterfall, and you do not kneel at a
  // windlass. Three sentences for three kinds of water.
  const where = WELL_ROOMS.has(session.roomId) ? "You draw from the well"
    : SPRING_ROOMS.has(session.roomId) ? "You kneel at the trough"
    : atWater ? "You kneel at the water"
    : "You hold your hands up to the rain";
  if (!pvp.isBloodied(z, session.pubkey)) {
    return z.send(session, `${where} and rinse your hands. They were already your own — nothing to answer for.`);
  }
  pvp.washBlood(z, session.pubkey);
  z.send(session, `${where} and scrub until the last of the man-blood lifts and clouds away. Your hands are clean, and yours again.`, "study");
  z.roomFeed(session.roomId, atWater
    ? `${session.name} kneels at the water, scrubbing hard at their hands.`
    : `${session.name} stands with their hands up to the rain, scrubbing at them.`, session.pubkey, false); // LOCAL: washing man-blood is a killer covering tracks — never a broadcast tell
}

export async function cmdCarve(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const words = arg.replace(/[\r\n\t]+/g, " ").replace(/"/g, "'").trim();
  // `carve rock`: work a loose rock into a small carving (carving.ts, mig 358).
  if (await carving.carveRock(z, session, words)) return;
  // Bare `carve` at a milestone cuts your NAME into the road's register — the
  // same shape as bare `carve` inside the gatehouse setting down halls on the
  // wall chart. `carve <words>` still works here and is still just graffiti
  // that weathers off in a day; the stone's register is a different thing.
  if (!words && MILESTONES.has(session.roomId)) { void lore.milestoneCarve(z, session); return; }
  if (!words) return z.send(session, "Carve what? (carve <words>)");
  // The refusal names the SAME surface the success does, and carveMedium is
  // per-room, so the thing that turns you down is the thing you end up cutting:
  // the bark refuses you in the wood, not the stone.
  const medium = carveMedium(z.regionOf(session.roomId), session.roomId);
  if (words.length > CARVE_MAX_LEN) {
    return z.send(session, `${cap(medium)} only takes ${CARVE_MAX_LEN} characters. Chisel it down.`);
  }
  z.addTrace(session.roomId, { kind: "carve", at: Date.now(), label: session.name, words });
  z.send(session, `You scratch it into ${medium}: "${words}"`, "study");
  z.roomFeed(session.roomId, `${session.name} scratches something into ${medium}.`, session.pubkey, false);
  z.roomSound(session.roomId, "A faint scratching, {dir}.");
  z.creatureNoise(session.roomId);
}

// Take one thing out of the pack and eat it: off the inventory, out of the
// DB, its seal (if any) voided, and the heal applied. Shared by the `eat`
// command and the auto-eat reflex, so both do it exactly the same way.
export async function consumeFood(z: ZoneDO,
  session: Session,
  carried: CarriedItem,
): Promise<{ before: number; tmpl: ItemTemplate; spoiled: boolean }> {
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  session.items.splice(session.items.indexOf(carried), 1);
  await removeItemRow(z.env.DB, carried.rowId);
  if (carried.serial !== null) await voidMint(z.env.DB, carried.serial);
  const before = session.hp;
  // Spoiled food is HONEST now: a turned ration gives back less (never nothing —
  // min 1, so it's still desperation food). Cured/keeping food never spoils, so
  // it's exempt (same FOOD_KEEPS gate as the freshness prose).
  const spoiled = !FOOD_KEEPS.has(carried.itemId) && foodState(carried.acquiredAt, carried.itemId) === "spoiled";
  const foodHeal = playerFoodHeal(tmpl.heal);
  let heal = spoiled ? Math.max(1, Math.round(foodHeal * FOOD_SPOIL_HEAL_MULT)) : foodHeal;
  // THE FEVER (2026-08-06): on that ground nothing mends, and food is not an
  // exception to it — the same fraction rest pays and a dressing pays.
  if (events.feverBites(z, session)) heal = Math.max(1, Math.round(heal * FEVER_MEND_MULT));
  session.hp = Math.min(session.maxHp, session.hp + heal);
  return { before, tmpl, spoiled };
}

// The provisional food a player is carrying, weakest heal first — the order
// manual `eat` (unhurt-safe default) draws from. Sealed rations are never
// touched by accident.
export function carriedFood(z: ZoneDO, session: Session): CarriedItem[] {
  const world = z.world!;
  return session.items
    .filter((c) => world.itemTemplates.get(c.itemId)?.edible)
    .sort((a, b) =>
      Number(a.serial !== null) - Number(b.serial !== null) ||
      (world.itemTemplates.get(a.itemId)!.heal - world.itemTemplates.get(b.itemId)!.heal));
}

// The order the mid-fight AUTO-EAT reflex draws from: KEPT provisions first
// (FOOD_KEEPS — the cured, non-spoiling food), then raw forage as a fallback.
// A reflex bite should be dependable, not a mouthful of turned offal that heals
// 1 (rome, 2026-07-19). Same sealed-last rule; within each tier still weakest-
// heal first, so it spends cheap hardtack before the prized smoked-haunch.
export function carriedFoodAuto(z: ZoneDO, session: Session): CarriedItem[] {
  const world = z.world!;
  return session.items
    .filter((c) => world.itemTemplates.get(c.itemId)?.edible)
    .sort((a, b) =>
      Number(a.serial !== null) - Number(b.serial !== null) ||
      Number(!FOOD_KEEPS.has(a.itemId)) - Number(!FOOD_KEEPS.has(b.itemId)) ||
      (world.itemTemplates.get(a.itemId)!.heal - world.itemTemplates.get(b.itemId)!.heal));
}

export async function cmdEat(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  // Provisional food first — nobody eats the sealed rations by accident.
  const edibles = carriedFood(z, session);
  if (edibles.length === 0) return z.send(session, "You carry nothing you could eat.");

  let carried: CarriedItem | null;
  if (!arg) {
    carried = edibles[0];
  } else {
    // EAT LOOKS AT THE FOOD FIRST (Lunapilot, 2026-08-25: eating an eel got her
    // told she was gnawing her boots). `eat eel` used to resolve against the
    // WHOLE pack, and the pack is full of things named after the animal they
    // were made out of — eel-hide treads, an eel-skin cloak, an eel cutter's
    // jerkin, an eel grig — so a word that names a real meal you are carrying
    // would land on a pair of boots and stop there. The same resolution `cook`
    // already uses: match the edibles, and only fall through to everything else
    // so a genuine "eat my sword" still gets the line it deserves.
    carried = edibles.find((c) => nameMatches(z.displayName(c), arg)) ?? z.findCarried(session, arg);
    if (!carried) return z.send(session, "You carry nothing like that.");
    if (!world.itemTemplates.get(carried.itemId)?.edible) {
      return z.send(session, `You gnaw at ${world.itemTemplates.get(carried.itemId)!.name}. It is not food.`);
    }
  }
  const { before, tmpl, spoiled } = await consumeFood(z, session, carried);
  // Bolting food mid-fight is allowed — desperation is — but you drop your
  // guard to do it, and the next hit that lands makes you pay for the bite.
  const gulped = z.inCombat(session);
  if (gulped) session.staggered = true;
  z.send(
    session,
    (session.hp > before
      ? (spoiled
          // The label is honest now: spoiled food heals HALF, and the prose says so.
          ? `You force down ${tmpl.name}, turned and rank. ${pick([
              "It barely helps — half of it is rot.",
              "Your stomach turns, but a little strength comes back.",
              "Foul going down, and it gives back little for it.",
            ])} [${hpLabel(session.hp, session.maxHp)}]`
          : `You eat ${tmpl.name}. ${pick([
              "Warmth comes back to you.",
              "It sits like a coal in your belly, and some of the grey lifts.",
              "It is barely food, but your hands steady.",
              "Strength trickles back into your limbs.",
              "The gnawing eases, and you feel a little less like dying.",
            ])} [${hpLabel(session.hp, session.maxHp)}]`)
      : `You eat ${tmpl.name}.`)
    + (gulped ? " You bolt it down with one eye on your foe — an opening." : ""),
    "gain sfx-eat",
  );
  z.roomFeed(session.roomId, `${session.name} eats ${tmpl.name}.`, session.pubkey, false);
  z.sendStatus(session);
  z.sendCtx(session);
  await savePlayer(z.env.DB, session.pubkey, session.roomId, session.hp);
}

// FEED A CORVID. "feed raven hardtack" — you hold out food to a raven or a
// crow in the room and it takes it. A raven that has been working the road
// (ravenScoops — it picks up gear dropped where someone fell and carries it
// HOME to its nest) MAY bring you a piece of that pile for the meal:
// RAVEN_BARTER_ODDS, so it is a gamble that pays sometimes, never a shop
// counter. An empty nest, or a failed roll, and the bird just eats your
// offering and goes. The loot lives in the NEST, not on the bird — killing a
// raven gets you nothing; feeding it is the honest way to a piece. Sealed
// rations are never spent (the same law as eat); a bird does not break your
// title. A fed raven won't be fed again for a minute (RAVEN_BARTER_WAIT_MS) —
// a full bird is a full bird.
export async function cmdFeed(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const world = z.world!;
  if (!arg) return z.send(session, "Feed what, and to whom? (feed <creature> <food>)");
  const words = arg.split(/\s+/).filter(Boolean);
  if (words.length < 2) return z.send(session, "Feed what to whom? (feed <creature> <food>)");

  // TWO NAMES, ONE LINE, AND NEITHER IS ONE WORD. "feed gibbet crow hardtack"
  // has to split into "gibbet crow" + "hardtack", and taking words[0] as the
  // creature left the food resolver hunting for "crow hardtack". So try the
  // LONGEST creature name first and walk down: the first split where both
  // halves resolve is the one the player meant. One-word names still hit on
  // the last pass, so "feed crow hardtack" is unchanged.
  // AND THE FOOD HALF LOOKS AT THE FOOD FIRST, same law as `eat` and `bandage`.
  // The trophy law means you carry the animal AND the meal off the same body,
  // so "feed raven rat" found the rat TAIL, and the bird turned its head away
  // from a hand that had rat meat in it. The fallback still runs, so offering a
  // raven your sword reads exactly as it did.
  const foods = carriedFood(z, session);
  let creature: Creature | null = null;
  let carried: CarriedItem | null = null;
  for (let cut = words.length - 1; cut >= 1; cut--) {
    const c = z.findCreatureIn(session.roomId, words.slice(0, cut).join(" "), session);
    if (!c) continue;
    const what = words.slice(cut).join(" ");
    const f = foods.find((x) => nameMatches(z.displayName(x), what)) ?? z.findCarried(session, what);
    if (!f) { creature ??= c; continue; } // remember the bird; the food is the part that's wrong
    creature = c; carried = f; break;
  }
  if (!creature || !RAVEN_SCOOPERS.has(creature.templateId)) {
    return z.send(session, "You could feed that to something here, but nothing here is a raven.");
  }
  if (!carried) return z.send(session, "You carry nothing like that to offer.");
  const ftmpl = world.itemTemplates.get(carried.itemId)!;
  if (!ftmpl.edible) return z.send(session, `You hold out ${ftmpl.name}. The raven turns its head and declines. It is not food.`);
  if (carried.serial !== null) return z.send(session, "Sealed rations stay sealed — the raven cannot have your title.");

  const ctmpl = world.mobTemplates.get(creature.templateId)!;
  const now = Date.now();
  if ((creature.fedAt ?? 0) + RAVEN_BARTER_WAIT_MS > now) {
    return z.send(session, `The raven eyes the food, but it has eaten recently and does not move. (give it a moment)`);
  }
  creature.fedAt = now;

  session.items.splice(session.items.indexOf(carried), 1);
  await removeItemRow(z.env.DB, carried.rowId);
  creature.hunger = 0;
  healCreature(creature, ctmpl.max_hp, Math.max(ftmpl.heal, 3));
  z.roomFeed(session.roomId, `The raven takes ${ftmpl.name} from ${session.name}'s hand and eats it.`, session.pubkey, false);

  // The barter: the piece comes from the raven's NEST (its hidden home-store,
  // off the floor — you cannot walk in and take it, and killing the bird gets
  // you nothing). If the pool holds something and the roll lands, it fetches
  // one over to you — a roll, never a certainty.
  const nest = ai.ravenNestFor(z, creature);
  const nestHeld = z.nests.get(nest);
  if (nestHeld?.length && chance(RAVEN_BARTER_ODDS)) {
    const id = nestHeld.shift()!;
    if (!nestHeld.length) z.nests.delete(nest); else z.nests.set(nest, nestHeld);
    const floor = z.ground.get(session.roomId) ?? [];
    floor.push(id);
    z.ground.set(session.roomId, floor);
    z.stampFresh(session.roomId, id);
    const rolled = z.rollTraits(world.itemTemplates.get(id)!);
    floorstamp.lay(z, id, session.roomId, { // a nest piece is a carried piece - scavenged (its own stamp, B26)
      c: world.itemTemplates.get(id)?.slot !== "" ? rollGearCondition("weapon", false) : undefined, r: rolled || undefined,
    });
    const shown = cap(z.floorLootName(id, session.roomId));
    z.send(session, `The raven cocks its head, considers the meal — and fetches ${shown} from its nest, laying it at your feet.`, "gain");
    z.roomFeed(session.roomId, `The raven lays ${shown} at ${session.name}'s feet.`, session.pubkey, false);
    z.refreshRoomCtx(session.roomId);
  } else if (nestHeld?.length) {
    z.send(session, "The raven takes the food and keeps its nest — today is not the day it parts with anything.");
    z.roomFeed(session.roomId, `The raven eats, and keeps its nest to itself.`, session.pubkey, false);
  } else {
    z.send(session, "The raven takes the food, watches you a moment, and goes. Its nest holds nothing worth trading.");
    z.roomFeed(session.roomId, `The raven eats from ${session.name}'s hand and flies off.`, session.pubkey, false);
  }
  z.sendCtx(session);
  await savePlayer(z.env.DB, session.pubkey, session.roomId, session.hp);
}

// ---- wounds & dressings (Phase 1: the deep gets teeth) ----

// The dressings a player carries, weakest first — the order both a manual
// `bandage` and the auto-bind reflex draw from. Sealed loot is never spent.
export function carriedBandages(z: ZoneDO, session: Session): CarriedItem[] {
  const world = z.world!;
  return session.items
    .filter((c) => (world.itemTemplates.get(c.itemId)?.staunch ?? 0) > 0 && c.serial === null)
    .sort((a, b) => world.itemTemplates.get(a.itemId)!.staunch - world.itemTemplates.get(b.itemId)!.staunch);
}

// Bind a wound: spend one dressing, clot the bleed, staunch some hp. Shared by
// the manual `bandage` and the auto-bind reflex so both do it identically.
export async function applyBandage(z: ZoneDO, session: Session, carried: CarriedItem, auto: boolean): Promise<void> {
  const tmpl = z.world!.itemTemplates.get(carried.itemId)!;
  session.items.splice(session.items.indexOf(carried), 1);
  await removeItemRow(z.env.DB, carried.rowId);
  const before = session.hp;
  session.bleedTicks = 0; session.bleedDmg = 0; // the wound is bound
  session.hp = Math.min(session.maxHp, session.hp + (events.feverBites(z, session)
    ? Math.max(1, Math.round(tmpl.staunch * FEVER_MEND_MULT)) : tmpl.staunch));
  z.send(session, (auto
    ? `Your hands move on their own — you bind the wound with ${tmpl.name}.`
    : `You bind your wounds with ${tmpl.name}.`)
    + (session.hp > before ? ` The bleeding stops. [${hpLabel(session.hp, session.maxHp)}]` : " The bleeding stops."), "gain sfx-bandage");
  z.roomFeed(session.roomId, `${session.name} binds a wound.`, session.pubkey, false);
  z.sendStatus(session);
  z.sendCtx(session);
  await savePlayer(z.env.DB, session.pubkey, session.roomId, session.hp);
}

export async function cmdBandage(z: ZoneDO, session: Session, arg: string): Promise<void> {
  const dressings = carriedBandages(z, session);
  if (dressings.length === 0) return z.send(session, "You carry nothing to bind a wound with.");
  let carried: CarriedItem | null;
  if (!arg) carried = dressings[0];
  else {
    // THE DRESSINGS FIRST, same law as `eat`. This one is worse than eat's,
    // because you reach for it bleeding: with a moss-packed cap on your head
    // and grave-moss in the pack, "bandage moss" found the CAP, told you a cap
    // won't dress a wound, and left you bleeding a round for it. Also "fleece"
    // against a fleece-lined jack, and "grave" against any of five grave-named
    // pieces of gear.
    carried = dressings.find((c) => nameMatches(z.displayName(c), arg)) ?? z.findCarried(session, arg);
    if (!carried) return z.send(session, "You carry nothing like that.");
    if ((z.world!.itemTemplates.get(carried.itemId)?.staunch ?? 0) <= 0)
      return z.send(session, `${cap(z.world!.itemTemplates.get(carried.itemId)!.name)} won't dress a wound.`);
  }
  if (!session.bleedTicks && session.hp >= session.maxHp)
    return z.send(session, "You've no wound to bind, and full blood — no sense wasting a dressing.");
  await applyBandage(z, session, carried, false);
}

// ---- instanced floor items (journals carry their pages onto the stones) ----

// Find and lift a matching instanced item off the floor (removed from the
// ground the moment it's matched; the caller mints it into a pack).
export function takeGroundInstance(z: ZoneDO, roomId: string, arg: string): GroundInstance | null {
  const here = z.groundInstances.get(roomId);
  if (!here?.length) return null;
  const idx = here.findIndex((g) => {
    const t = z.world!.itemTemplates.get(g.itemId);
    return t && nameMatches((g.itemId === JOB_NOTE ? jobs.noteName(z, g.journalId) : undefined) ?? t.name, arg);
  });
  if (idx === -1) return null;
  const [inst] = here.splice(idx, 1);
  if (!here.length) z.groundInstances.delete(roomId); else z.groundInstances.set(roomId, here);
  return inst;
}

// Save the floor removal and receipt together before granting a spilled reward.
async function collectReward(z: ZoneDO, s: Session, item: CarriedItem): Promise<boolean> {
  if (await settle.gift(z, s, [item])) return true;
  z.refreshRoomCtx(s.roomId);
  z.send(s, "The handover is still waiting. Check your pack again shortly.");
  return false;
}

// Pick up an instanced journal: a fresh pack row stamped with the book's own
// id, so its pages (journal_logs, keyed to that id) find it again — the whole
// point of the thing being stealable.
export async function getInstanced(z: ZoneDO, session: Session, inst: GroundInstance): Promise<void> {
  const own = z.world!.itemTemplates.get(inst.itemId)!, paper = inst.itemId === JOB_NOTE ? jobs.noteName(z, inst.journalId) : undefined, tmpl = paper ? { ...own, name: paper } : own;
  if (!z.packRoom(session, inst.itemId)) {
    const here = z.groundInstances.get(session.roomId) ?? [];
    here.push(inst);
    z.groundInstances.set(session.roomId, here);
    return z.send(session, `Your pack is full (${z.packCap(session)} slots) — no room for ${tmpl.name}.`);
  }
  const rowId = uuid();
  const carried: CarriedItem = { rowId, itemId: inst.itemId, serial: null, equipped: false, condition: 100, journalId: inst.journalId, inviteCode: inst.inviteCode };
  session.items.push(carried);
  if (inst.pay) {
    if (!await collectReward(z, session, carried)) return;
  } else {
    await insertLoot(z.env.DB, rowId, session.pubkey, inst.itemId, null);
    if (inst.journalId) await setItemJournalId(z.env.DB, rowId, inst.journalId);
    if (inst.inviteCode) await setItemInviteCode(z.env.DB, rowId, inst.inviteCode);
  }
  let stooped = "";
  if (z.inCombat(session)) { session.staggered = true; stooped = " You stoop for it under the swing — an opening."; }
  if (inst.inviteCode || JOB_CARRIED.has(inst.itemId)) {
    z.send(session, `You take ${tmpl.name}.` + stooped);
  } else if (inst.itemId === DETAILED_MAP) {
    // A surveyor's copy off the stones: the take-line reads the INK, not the
    // hunt — a well-walked chart is the whole reason to stoop for it.
    const inked = await mapInkCount(z.env.DB, inst.journalId!);
    z.send(session, `You take ${tmpl.name}.` + (inked > 1 ? ` ${inked} halls are already set down in another hand — someone else's walking, now yours.` : "") + stooped);
  } else {
    const pages = await journalCount(z.env.DB, inst.journalId!);
    z.send(session, `You take ${tmpl.name}.` + (pages ? ` Its pages are already ${pages > 8 ? "densely" : "half"} filled — someone else's hunting, now yours.` : "") + stooped);
  }
  z.roomFeed(session.roomId, `${session.name} takes ${tmpl.name}.`, session.pubkey, false); // loot stays LOCAL: a broadcast pickup is a ganker's shopping list (rome, 2026-07-15)
  ai.nestRobbed(z, session); // same law for an instanced book off that floor — the ring is the ring
  z.refreshRoomCtx(session.roomId);
  z.markSimDirty();
  await z.ensureAlarm();
}

export function findItemIn(z: ZoneDO, itemIds: string[], arg: string, roomId?: string): string | null {
  for (const id of itemIds) {
    const t = z.world!.itemTemplates.get(id);
    if (!t) continue;
    if (nameMatches(t.name, arg)) return id;
    // On the stones, a rolled piece reads with its adjective ("a muffled coat"),
    // so let "muffled" reach for it too (099). floorName == template name when
    // nothing rolled here, so this changes nothing for ordinary loot.
    if (roomId && nameMatches(z.floorName(id, roomId), arg)) return id;
  }
  return null;
}

// Someone stepped out of the world (the gate's bench, the keeper's hatch) is
// not in the room to be found: the room glance already omits them and attack
// already refuses them, so look must not describe them either (rome, 2026-07-12).
export function findPlayerIn(z: ZoneDO, roomId: string, arg: string): Session | null {
  for (const s of z.sessions.values()) {
    if (s.roomId === roomId && z.reachable(s) && s.name.toLowerCase().startsWith(arg)) return s;
  }
  return null;
}

// ---- messages out ----

// A body on the floor, by what it is and how long it has lain: the remains of
// a hollow thing break apart, flesh goes cold, and a kill something ate where
// it fell says so. Facts only; what the body can teach is for study to tell.
function bodyRead(z: ZoneDO, roomId: string, tr: Trace, id: string, name: string): string {
  const ground = groundWord(z.regionOf(roomId), roomId);
  const it = name.replace(/^(a|an|the) /i, "");
  const age = Date.now() - tr.at;
  if (HOLLOW.has(id)) {
    return age < 10 * 60_000 ? `What is left of the ${it} lies broken on ${ground}, still settling.`
      : `What is left of the ${it} lies broken on ${ground}. Nothing in it will get up again.`;
  }
  const lay = `A dead ${it} lies on ${ground}`;
  const eaten = bodyEaten(z, tr, id);
  if (tr.sick) return `${lay}. There is no mark on it: it lay down here and died.` + (eaten ? ` ${cap(eaten)}.` : "");
  if (tr.prey && !tr.id) return `${lay}, torn open where it fell, and ${eaten || "eaten from"}.`;
  const lies = age < 10 * 60_000 ? `${lay}, still warm` : age < 3_600_000 ? `${lay}, gone cold` : `${lay}, stiff and a while dead`;
  return eaten ? `${lies}, and ${eaten}.` : `${lies}.`;
}

// How far the feeders have got into a body (rome, 2026-11-07): the look says
// what is left on it, by what is left of the dead thing's size.
export function bodyEaten(z: ZoneDO, tr: Trace, id: string): string {
  if (tr.meat === undefined) return "";
  const full = z.world!.mobTemplates.get(id)?.max_hp ?? 0;
  if (tr.meat <= 0) return "picked down to the bone";
  if (full <= 0 || tr.meat >= full) return "";
  const left = tr.meat / full;
  return left > 2 / 3 ? "something has been at it" : left > 1 / 3 ? "half eaten" : "eaten down to little but bone";
}
