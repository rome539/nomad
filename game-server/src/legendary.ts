// EVERY LEGENDARY HAS ONE THING NOTHING ELSE HAS (rome, 2026-11-17). See
// legendaries.md at the repo root for the whole plan and what was turned down.
//
// A legendary used to be a good item with a gold name: every trait on one was
// also on ordinary gear. Now each carries one SIGNATURE, a tag on its own
// template row that no other row in the game carries, and each signature
// pushes a mechanic the game already has further than any other item can.
// The soft bonus traits (quiet, padded, keen and the rest) came off them in
// mig 402, and every legendary copy rolls the lottery at least once instead
// (zone.rollTraits), so two copies of one legendary can differ. What the item
// IS stays: reach, two-handed, a wall, a pierce, the flail's trip.
//
// The tags live in item_templates.traits like every other trait (the trait
// ledger, 098), so wearsTrait/itemRolled read them with no special path. This
// file holds only what the tags mean in words and the few helpers more than
// one site needs; each mechanic is a line at its own site, marked SIGNATURE.
import { counts } from "./country";
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import type { CarriedItem } from "./world";

export const SIG = {
  upright: "sig-upright",           // last-watch: poise at POISE_CAP
  clotting: "sig-clotting",         // hulks-iron: your bleeds stop after one tick
  unshaken: "sig-unshaken",         // the-tenor-bell: never caught off balance
  glancing: "sig-glancing",         // mirror-plate: no critical hits on you
  unparted: "sig-unparted",         // the-great-shell: no parting blow
  dryPack: "sig-dry-pack",          // still-water-shroud: nothing carried rusts
  chillProof: "sig-chill-proof",    // long-hunger-shroud: never catch the chill
  hearth: "sig-hearth",             // pale-scale-mantle: rest heals at the fire's rate
  unstalked: "sig-unstalked",       // the-white-roe: no wolf test, no cat stalk
  coldKeep: "sig-cold-keep",        // the-cold-lining: pack food spoils at half speed
  silent: "sig-silent",             // pale-tread: walking makes no noise
  untiring: "sig-untiring",         // the-carriers-mile: walking tires half as much
  trackless: "sig-trackless",       // the-snow-road: no footprints
  headStart: "sig-head-start",      // the-head-start: chasers come through twice as late
  steadyHands: "sig-steady-hands",  // marrow-crown: badly hurt never makes you clumsy
  unburdened: "sig-unburdened",     // bounds-hood: dodge as if unloaded
  bearGuard: "sig-bear-guard",      // the-last-bear: guarded keeps 0.8 of your damage
  muffled: "sig-muffled",           // the-bearded-cowl: your fights draw nothing from next door
  watchRoom: "sig-watch-room",      // captains-wall: your guard covers the room
  setWall: "sig-set-wall",          // drake-scale-shield: double guarded block
  twoAbreast: "sig-two-abreast",    // the-turnpike: only two blows a round on you
  attaint: "sig-attaint",           // the-attainder: ambush x2
  killingPoint: "sig-killing-point",// houndsbane: crits twice as often
  allTools: "sig-all-tools",        // the-hedge-bill: every house tool, the work in one go
  sureSwing: "sig-sure-swing",      // the-long-crossing: reckless never misses
  legTaker: "sig-leg-taker",        // lash-flail: every landed blow trips
  longBleed: "sig-long-bleed",      // the-harvest: its cuts bleed five ticks
  unwearing: "sig-unwearing",       // the-filed-edge: never wears
  sureGrip: "sig-sure-grip",        // the-long-tooth: never fumbles
  unfound: "sig-unfound",           // sleepers-flag: no creature finds your vitals (mig 410)
  heldBreath: "sig-held-breath",    // swallowed-boots: a drowner never drags you under (mig 410)
  unslipped: "sig-unslipped",       // the-due: no striker is too quick for it
  oneAtATime: "sig-one-at-a-time",  // the-aldermans-hat: no pack flank, no swarm press
  runDown: "sig-run-down",          // the-mort: what runs from you is blown after one room
  longShift: "sig-long-shift",      // the-long-shift: a round of fighting tires you half as much
  notOut: "sig-not-out",            // the-freedom-of-godleave: once in four hours, a killing blow does not kill
} as const;

// The numbers the signatures move to. Each names the ordinary constant it beats.
export const SIG_BLEED_TICKS = 1;          // hulks-iron, against BLEED_TICKS 3
export const SIG_GUARDED_ATK = 0.8;        // the-last-bear, against STANCE.guarded.atk 0.6
export const SIG_DOGPILE = 2;              // the-turnpike, against DOGPILE_CAP 3
export const SIG_AMBUSH_MULT = 2;          // the-attainder, against AMBUSH_MULT 1.5
export const SIG_CRIT_CHANCE = 0.10;       // houndsbane, against CRIT_CHANCE 0.05
export const SIG_HARVEST_BLEED_TICKS = 5;  // the-harvest, against BLEED_TICKS 3
export const SIG_SWING_MULT = 0.5;         // the-long-shift: a round's tiredness cost
export const SIG_WALK_MULT = 0.5;          // the-carriers-mile: walking's tiredness cost
export const SIG_CHASE_LAG_MULT = 2;       // the-head-start: a chaser's lag behind you
export const SIG_FOOD_AGE_MULT = 0.5;      // the-cold-lining: as the den larder
export const SIG_FOOD_SAVE_MS = 60_000;    // the-cold-lining: how often the slowed clock is written

export const SIG_NOT_OUT_MS = 4 * 3_600_000; // the-freedom-of-godleave: between one and the next

// What `look` and the gate's gear sheet say. The sentence is the item talking;
// the bracket is the mechanic, as the rolled traits do it (ROLLED_TELL).
export const SIG_TELL: Record<string, string> = {
  [SIG.upright]: "It holds you upright the way a post holds a gate; whatever lands, you are still standing in it (resists stuns and grabs, at its fullest).",
  [SIG.clotting]: "Iron that close to the skin keeps the blood in you; a cut under it closes almost as it opens (bleeds stop after one beat).",
  [SIG.unshaken]: "A bell that heavy does not swing; when you slip, it does not go with you (never caught off balance).",
  [SIG.glancing]: "A blow finds nothing to bite on; the polish turns it before it lands true (no critical hits on you).",
  [SIG.unparted]: "You can turn your back in it; nothing gets a last blow in as you go (no parting blow).",
  [SIG.dryPack]: "Nothing under it has ever known damp; the pack beneath stays as dry as the day it was packed (nothing you carry rusts).",
  [SIG.chillProof]: "The cold and the wet never get into your chest under it (you never catch the chill).",
  [SIG.hearth]: "It holds a warmth of its own; wherever you rest in it you rest as if by a fire (fire-rate healing).",
  [SIG.unstalked]: "The wild takes you for something it has already seen and let pass (no wolf tests you, no cat springs).",
  [SIG.coldKeep]: "Food under it keeps as if it were in a cellar (food spoils at half speed).",
  [SIG.silent]: "Not a sound, not a stone turned (walking is silent).",
  [SIG.untiring]: "The weight comes down through the heel and goes into the road, not into you (walking tires you half as much).",
  [SIG.trackless]: "Wherever these go, the ground forgets them (you leave no tracks).",
  [SIG.headStart]: "Whatever follows you through a door comes through late (chasers fall twice as far behind).",
  [SIG.steadyHands]: "Hurt as you are, your hands stay your own (no clumsiness when badly hurt).",
  [SIG.unburdened]: "It moves you as if you carried nothing (dodge as if unloaded).",
  [SIG.bearGuard]: "Behind your guard you still hit like a bear (guarded keeps most of your damage).",
  [SIG.muffled]: "Whatever you fight in it, the next room never hears (your fights draw nothing in).",
  [SIG.watchRoom]: "Stand guard behind it and the whole room is under your watch (your guard covers everyone with you).",
  [SIG.setWall]: "Set it and wait, and very little gets past (guarded blocks twice as much).",
  [SIG.twoAbreast]: "No more than two get past the bar at a time (only two can strike you a round).",
  [SIG.attaint]: "What never saw you coming never sees anything again (ambush ×2).",
  [SIG.killingPoint]: "It finds the place that ends it, twice as often as luck should (critical hits double).",
  [SIG.allTools]: "Axe, hammer, pick and knife in one; there is no work on a house it cannot do (every building tool, half the time).",
  [SIG.sureSwing]: "All the weight of the swing goes where you send it (reckless never misses).",
  [SIG.legTaker]: "The chain goes round the legs every time it lands (every hit trips).",
  [SIG.longBleed]: "What it opens stays open (its cuts bleed longer).",
  [SIG.unwearing]: "Filed so many times there is nothing left to wear (never wears).",
  [SIG.sureGrip]: "It never turns in the hand (never fumbles).",
  [SIG.unfound]: "Held over you it covers every place a blow could end it (no creature finds your vitals).",
  [SIG.heldBreath]: "Whoever wore them went down into the black water and walked back up out of it (a drowner never drags you under).",
  [SIG.unslipped]: "What it reaches for it gets; the hook is already where the quick thing was going (nothing is too quick for it).",
  [SIG.oneAtATime]: "Under that brim there is only ever one of them, and it waits its turn to speak (packs and swarms bite no harder together).",
  [SIG.runDown]: "It was made for the end of the chase, and the end comes sooner for it (what runs from you is out of breath in one room).",
  [SIG.longShift]: "It goes round as if somebody had the other end of the haft (fighting tires you half as much).",
  [SIG.notOut]: "The light in it has never gone out, and while you have it up you do not either (once in four hours, a creature's killing blow leaves you standing).",
};
// The gear sheet's short "does" column (gate.ts, beside TRAIT_DOES): the bracket alone.
export const SIG_DOES: Record<string, string> = Object.fromEntries(
  Object.entries(SIG_TELL).map(([k, v]) => [k, v.slice(v.lastIndexOf("(") + 1, -2)]),
);
// The gear sheet names a trait by its tag; a signature's tag is code, so it shows this.
export const SIG_NAME = "its own";

// ...and in a list of traits, its own word: "silent", "leg taker", "one at a time".
export const SIG_WORD: Record<string, string> = Object.fromEntries(
  Object.entries(SIG).map(([k, tag]) => [tag, k.replace(/[A-Z]/g, (c) => " " + c.toLowerCase())]),
);

// A ROLL A SIGNATURE MAKES POINTLESS is never drawn for that item (rollTraits),
// as a trait its material cannot carry is never drawn: every roll does something.
export const SIG_DEAD_ROLLS: Record<string, string[]> = {
  [SIG.unwearing]: ["tempered", "brittle"],   // only wear moves them
  [SIG.dryPack]: ["greased", "pitted"],       // only rust moves them
  [SIG.clotting]: ["staunched"],              // already clots at the floor
  // Not the chill-proof shroud's sodden: sodden also costs rest in the cold
  // (COLD_REST_SKIP), which the shroud does not touch, so it still bites there.
};

/** The one signature a template carries, if any. */
export function sigOf(traits: string | null | undefined): string | undefined {
  for (const t of (traits ?? "").split(",")) if (t.startsWith("sig-")) return t.trim();
  return undefined;
}

/** Captain's Wall: someone in this room stands guard holding it. */
export function roomWatched(z: ZoneDO, roomId: string): boolean {
  for (const s of z.sessions.values()) {
    // the wall must be up: a shield lowered for a torch watches nothing (2026-12-02)
    if (s.roomId === roomId && s.pose === "guard" && !z.outOfWorld(s) && s.hp > 0 && z.shieldRaised(s)?.tmpl.traitMap?.has(SIG.watchRoom)) return true;
  }
  return false;
}

/** The Bearded Cowl: someone fighting in this room wears it, so the fight's noise goes nowhere. */
export function fightMuffled(z: ZoneDO, roomId: string): boolean {
  for (const s of z.sessions.values()) {
    if (s.roomId === roomId && z.inCombat(s) && z.wearsTrait(s, SIG.muffled)) return true;
  }
  return false;
}

// THE FREEDOM OF GODLEAVE (2027-01-01): a creature's blow that would have been the end, once in four
// hours, is not. The shield has to be up: lowered for a torch or a two-handed swing it is only carried.
// Real timestamps in the existing world save. The country clock pauses while empty.
/** Ask when a creature's blow has left somebody with nothing. True: they are still on their feet. */
export function notOut(z: ZoneDO, s: Session, now = Date.now()): boolean {
  if (s.hp > 0 || !z.shieldRaised(s)?.tmpl.traitMap?.has(SIG.notOut)) return false;
  const used = counts(z, "freedom-shield");
  if ((used[s.pubkey] ?? 0) > now) return false;
  for (const key in used) if (used[key] <= now) delete used[key];
  used[s.pubkey] = now + SIG_NOT_OUT_MS;
  z.markSimDirty();
  s.hp = 1;
  z.send(s, "That was the end of you. The copper takes it, and rings, and there is a light in it that was not there before, and you are still on your feet.", "gain big");
  z.roomFeed(s.roomId, `${s.name} ought to be dead. The copper shield rings, and ${s.name} is still standing.`, s.pubkey, false);
  return true;
}

// THE COLD LINING. The pack's food runs on a clock read from acquired_at (zone-
// util foodState), so slowing it is the larder's trick (den.rustShelf): hand
// back part of the time that passed by moving the stamp forward. Done in memory
// every beat, written once a minute so a deploy loses at most that minute.
// Each login starts its own clock. A disconnected wearer must neither keep
// a timer alive nor earn credit for time away on a quick return.
const coldAt = new WeakMap<Session, number>();
// A new session starts a new aging clock, but a second tab shares the
// player's write budget until it expires. Only recent writers need a slot.
const coldSaved = new WeakMap<ZoneDO, Map<string, number>>();
export function pruneColdSaves(z: ZoneDO, now: number): void {
  const saves = coldSaved.get(z);
  if (!saves) return;
  for (const [key, at] of saves) if (now - at >= SIG_FOOD_SAVE_MS) saves.delete(key);
  if (!saves.size) coldSaved.delete(z);
}

export async function tickColdLining(z: ZoneDO, now: number, perishes: (itemId: string) => boolean): Promise<void> {
  for (const s of z.sessions.values()) {
    if (!z.wearsTrait(s, SIG.coldKeep)) { coldAt.delete(s); continue; }
    const last = coldAt.get(s);
    coldAt.set(s, now);
    // only the beats it was worn through: a gap longer than a minute is time away
    // (logged off on a warm server), never hours handed back at once (B45)
    if (last === undefined || now - last > 60_000) continue;
    const back = (now - last) / 1000 * (1 - SIG_FOOD_AGE_MULT);
    const food: CarriedItem[] = s.items.filter((c) => c.acquiredAt !== undefined && perishes(c.itemId));
    if (!food.length) continue;
    for (const c of food) c.acquiredAt! += back;
    let saves = coldSaved.get(z);
    const saved = saves?.get(s.pubkey);
    if (saved !== undefined && now - saved < SIG_FOOD_SAVE_MS) continue;
    for (const c of food) {
      await z.env.DB.prepare("UPDATE player_items SET acquired_at = ? WHERE id = ?").bind(Math.floor(c.acquiredAt!), c.rowId).run();
    }
    if (!saves) { saves = new Map(); coldSaved.set(z, saves); }
    saves.set(s.pubkey, now);
  }
}

/** Is this session the one wearing the given signature? Shorthand for the sites. */
export const wears = (z: ZoneDO, s: Session | undefined, tag: string): boolean => !!s && z.wearsTrait(s, tag);
