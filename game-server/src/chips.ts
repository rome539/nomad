// The command chips: everything you could do right here, as ready-to-send
// commands (a UI helper like status, not protocol — the client renders them
// tappable). Out of the spine; zone.ts keeps one-line delegates so the many
// call sites (every command, every tick, gate.ts, ai.ts) stay unchanged.
import * as notBone from "./not-bone";
import type { ZoneDO } from "./zone";
import type { Session, Creature, Trace } from "./zone-types";
import * as campfire from "./campfire";
import * as tollmen from "./tollmen";
import * as trades from "./trades";
import * as posters from "./market-posters";
import * as drover from "./drover";
import * as wildPlaces from "./wild-places";
import * as unthank from "./unthank";
import * as cutter from "./letter-cutter";
import * as bridge from "./bridge";
import * as bridgeHold from "./bridge-hold";
import * as goodleave from "./goodleave";
import * as events from "./events";
import * as pvp from "./pvp";
import * as gate from "./gate";
import * as den from "./den";
import * as body from "./body";
import * as works from "./works";
import * as wanderer from "./wanderer";
import * as ai from "./ai";
import * as study from "./study";
import * as lore from "./lore";
import * as paths from "./paths";
import * as keys from "./keys";
import { BUILD_ID } from "./build";
import * as dice from "./dice";
import * as light from "./light";
import { chipName, nameMatches, shortName, isNight, isFullMoon, eclipsePhase } from "./zone-util";
import { hasTrait } from "./world";
import * as trail from "./trail";
import { JOB_NOTE,
  LURKERS, DIR_ORDER, TORCH_ITEM, isLantern, lumpMs, wellMs, FAT_ITEM, seesArt,
  FISHING_ROOMS, TRADE_CHIP, BOUNTY_CHIP, FORGE_CHIP, BENCH_CHIP, DEN_CHIP, MAP_ITEMS, NOT_A_BOOK, DETAILED_MAP, DROWNERS,
  SMOKEHOUSE_ROOMS, CURE_RECIPES, COOK_RECIPES, MILESTONES, DEN_BUILDS,
  TOLL_STONES, WHETSTONE_ROOMS, WHET_CAP, COLD_STORE_ROOMS, OSSUARY_ROOM, FORGE_ROOMS, SMELTS, SMELT_SCRAP_PER_IRON,
  WRECK_DIVE_ROOMS, WELL_ROOMS, SPRING_ROOMS, KNEEL_ROOMS, BEACON_ROOM, VANTAGE_ROOMS, GIBBET_ROOM, ALTAR_ROOMS, DEEP_HEART, HEART_FRESH_SEC, CORPSE_TRACES, SENTINELS, FLIERS, CACHE_ART, HOLLOW, FLEE_SHOWN_MS, UNFORCED_KEYS,} from "./zone-data";

// When steel is out, the chips narrow to the fight — in EVERY room. No
// resting, banking, chatting, or reading the walls while something swings
// at you; only what the fight allows (see "Combat narrows the world").
// OTHER WANDERERS IN THE PICTURE (rome, 2026-10-05). Every player is drawn as
// the one nomad, from public/mob/nomad.webp, standing in the room beside the
// creatures. Each carries a state the client turns into a frame: held while it
// lasts (rest, crouch, guard, point, a fight), or played once and let go (a
// gesture, for EMOTE_MS). The state string changes whenever the picture should,
// which is what tells the room to redraw.
const EMOTE_MS = 3000;
const EMOTE_FRAME: Record<string, string> = { wave: "wave", nod: "nod", brow: "nod", beckon: "beckon", keen: "keen", dance: "dance" };
// EVERYTHING IN THE ROOM IS DRAWN (rome, 2026-11-14: five in the Carrion Gallery and
// the picture showed four). A room used to paint four at most, which was rare when
// the dead and the crawlers kept their rooms; now that they walk, a crowd of five or
// more is ordinary, and the words named one the picture left out. The row stands
// them in ranks of four and steps each further rank forward (fitMobRow).
const ROOM_DRAWN = Infinity;

export function folkState(z: ZoneDO, s: Session): string {
  // ...and "+torch" on the end while a lit torch is in the hand. The torch
  // frames are off the strip until they are redrawn (2026-10-20), so the page
  // reads the mark and shows the plain frame; put them back and it plays them.
  return folkBase(z, s) + (z.carriesLight(s) ? "+torch" : "");
}
function folkBase(z: ZoneDO, s: Session): string {
  // A posture beats a fading gesture: wave and then crouch, and the room sees
  // the crouch at once rather than the last of the wave.
  if (z.inCombat(s)) return "fight";
  if (s.resting) return "rest";
  if (s.pose === "crouch" || s.pose === "guard" || s.pose === "point") return s.pose;
  if (s.emote && Date.now() - s.emote.at < EMOTE_MS) return "e-" + s.emote.k + ":" + s.emote.at;
  return "";
}
export function noteEmote(s: Session, verb: string): void {
  const k = EMOTE_FRAME[verb];
  if (k) s.emote = { k, at: Date.now() };
}

// WHAT IS LYING ON THE GROUND HERE: the bodies the picture draws, and the room
// text names, the same list for both (text-and-picture, 2026-11-10).
export function bodiesIn(z: ZoneDO, roomId: string): string[] {
  return bodyRefs(z, roomId).map((b) => b.id);
}
/** THE BODIES A ROOM SHOWS, EACH WITH WHAT IT IS (2026-12-07): the trace it
 *  lies as, or the animal eating it. The picture, the room's words and a close
 *  look all read this one list, so a body named is a body that answers, and an
 *  older one the room no longer shows never stands in for it. */
export type BodyRef = { id: string; tr?: Trace; eater?: Creature };
export function bodyRefs(z: ZoneDO, roomId: string): BodyRef[] {
  const world = z.world!;
  // AND WHAT IS LYING ON THE GROUND. A body is not a two-second flourish: the
  // blood stays six hours and a scavenger comes to eat it, so the picture keeps
  // it until the world lets go of it. Three at most — a battlefield should read
  // as a battlefield, not fill the row. THE NEWEST THREE (rome, 2026-10-24: a
  // fourth kill lay there undrawn while the study chip named it), so the body
  // you just made is always one you can see.
  const dead: BodyRef[] = [];
  // THE ONES THAT COME BACK ARE NOT NORMAL BODIES (rome, 2026-09-29). The hound
  // and every boss are one of a kind, each in its own room, and when one is put
  // down it is back in that room before long - so every kill left another body
  // on the same spot, and the living one stood on a heap of itself. Their body
  // lies there only while the room is empty of them, and only one of it.
  const holds = (id: string) => SENTINELS.has(id) || !!world.mobTemplates.get(id)?.is_boss;
  const posted = z.creaturesInRoom(roomId).some((c) => holds(c.templateId));
  let heldBody = false;
  for (const tr of [...(z.traces.get(roomId) ?? [])].reverse()) {
    // A KILL ONE ANIMAL MADE OF ANOTHER IS A BODY TOO (2026-11-10: a gill adder
    // was killed off a scabby rat it was swallowing, the rat went from the
    // picture, and 'look rat' still found it lying there). It was drawn only
    // while something ate it; it lies there as long as look can find it.
    const id = tr.id ?? (CORPSE_TRACES.has(tr.kind) ? study.corpseKind(z, tr) : null);
    if (dead.length >= 3 || !id || !CORPSE_TRACES.has(tr.kind)) continue;
    if (holds(id)) {
      if (posted || heldBody) continue;
      heldBody = true;
    }
    dead.push({ id, tr });
  }
  // A BODY BEING EATEN IS DRAWN UNDER ITS EATER (rome, 2026-11-08: an owl on its
  // kill over bare ground, then a dancer on a carcass the same). A hunter's kill
  // leaves only blood and hair, no body, and a carcass eaten off that sign is the
  // same, so while the meal lasts the picture lays what is being eaten, kill or
  // carcass; it goes when the meal ends (the beat refreshes the picture then).
  for (const c of z.creaturesInRoom(roomId)) {
    if ((c.eatingOn !== "kill" && c.eatingOn !== "carrion") || !c.eatingWhat || !ai.eatingNow(c) || dead.some((b) => b.id === c.eatingWhat)) continue;
    dead.unshift({ id: c.eatingWhat, eater: c });
    if (dead.length > 3) dead.pop();
  }
  return dead;
}

export function sendCtx(z: ZoneDO, session: Session, foes?: string): void {
  const world = z.world;
  if (!world) return;
  const fighting = z.inCombat(session);
  session.ctxCombat = fighting;
  if (z.activity) z.activity.contextDraws++;
  session.ctxFoes = foes ?? foesIn(z, session.roomId);
  const suggest: string[] = [];

  // IN THE GATEHOUSE the world's chips are all wrong — there is nothing here to
  // attack, forage, fish or flee. The room offers what the room has: the fixtures
  // on its walls, and the door back out. Everything else you might want to do in
  // here you do by talking, and talking needs no chip.
  if (z.inGatehouse.has(session.pubkey)) {   // inside, not the pack crouch at a gate (see artSkyFor)
    // The room's fixtures in the order you'd walk to them — the door, the hatch,
    // the brazier — and your own kit last, because it's the one thing here that
    // isn't the room.
    const inside = ["out"];
    // THE BONES, only once they're in your hand. There is no chip that STARTS a
    // game (rome, 2026-08-12): the bones are something you find by looking at
    // the man who keeps them, the way everything else in this room is found —
    // the tray should not be handing out an invitation to gamble. But a game in
    // flight owns the room until it's settled, and these chips ARE the game, so
    // they stand while it lasts.
    const game = dice.gameOf(z, session.pubkey);
    if (game) {
      if (game.pending && game.b === session.pubkey) inside.push("dice accept", "dice decline");
      else if (!game.pending && game.turn === session.pubkey) inside.push("roll", "stand");
    }
    if (world.fenceStock.length) inside.push(TRADE_CHIP);
    // The bounty board: shown when the keeper has actually posted a trophy he's
    // paying for — a chip for an empty board teaches nothing.
    // the keeper always has work for you; your board is written when you open it (2026-12-06)
    inside.push(BOUNTY_CHIP);
    // The forge is always here; SMELT only when you actually hold scrap enough to
    // melt a bar — counted across pack + lockbox + vault, cached by refreshGateStock
    // (the verb spends across all three, so the chip must see all three).
    if (world.forgeRecipes.length) { inside.push(FORGE_CHIP); if (session.gateSmeltable) inside.push("smelt"); }
    // The gate's own smoke-racks. If you've raw meat to hang (anywhere in your
    // keeping), the chip NAMES it — 'cure <meat>' hangs it on click, where bare
    // 'cure' would only read the racks. With nothing raw but joints already
    // curing, bare 'cure' takes down what's done.
    if (session.gateCureName) inside.push(`cure ${session.gateCureName}`);
    else if (z.rot.some((r) => r.kind === "gatecure" && r.roomId === session.pubkey)) inside.push("cure");
    // And the brazier, which is always burning in here: a raw catch anywhere in
    // your keeping gets a named chip that cooks it on click.
    if (session.gateCookName) inside.push(`cook ${session.gateCookName}`);
    // The wall chart: read it when it has anything on it; offer the nail when
    // you walked ANY room it doesn't have yet — the wall takes the whole world
    // now, not the ring around the doors.
    // YOUR chalk, not the wall's: the chips read your own chart, so 'study'
    // only offers when you have something of your own to read.
    const myWall = z.wallOf(session.pubkey);
    if (myWall.size) inside.push("study");
    if ([...z.walkedOf(session.pubkey)].some((r) => !myWall.has(r) && z.world!.rooms.has(r))) inside.push("carve");
    // The keeper's slate hangs by the hatch in every gatehouse, always chalked.
    inside.push("slate");
    // The board, offered only when somebody has actually pinned something —
    // a chip for an empty board teaches nothing and costs a row.
    if (gate.boardCount(z)) inside.push("board");
    inside.push(BENCH_CHIP);
    // A typed trade left open still offers its tender chips — the deal is HERE
    // now, so the chips that close it have to be here too.
    if (session.buying && !session.trading) {
      const offered = new Set<string>();
      for (const c of session.items) {
        if (c.serial !== null || session.buying.escrow.some((e) => e.row === c.rowId)) continue;
        const t = world.itemTemplates.get(c.itemId);
        if (!t || (t.barter ?? 0) <= 0 || offered.has(t.id)) continue;
        offered.add(t.id);
        inside.push(`offer ${shortName(t.name)}`);
        if (offered.size >= 4) break;
      }
      inside.push("offer nothing");
    }
    session.ctxCombat = false;
    try {
      // gh: the client needs to know it's in the tavern, where a bare line is
      // speech and not a command — so it can stop echoing what you said.
      session.ws.send(JSON.stringify({ v: 0, t: "ctx", combat: false, suggest: inside, gh: true, build: BUILD_ID }));
    } catch {}
    return;
  }

  // The living get initiative: attack chips first, for every foe in the room.
  // A lurker lying in wait is unseen — no chip gives it away, same as the room
  // description holds its tongue.
  let creatureHere = false;
  // Duplicates get numbered ("attack rat 2") with the SAME matcher and order
  // findCreatureIn uses, so the chip and the blade always agree — an albino
  // rat counts as a "rat" too, and the plain-rat chips number around it.
  const chipNamesSeen: string[] = [];
  // AND WHAT A CLIENT PAINTING THE ROOM WOULD SEE STANDING IN IT. Collected in
  // this same loop rather than a second one, so the picture inherits every rule
  // the chips already obey — above all the lurker rule: a thing lying in wait
  // gets no chip and no sprite, and the room stays as quiet as its description.
  const seen: string[] = [];
  const who: string[] = [];   // ...and which one each is, so a blow moves that one (zone.ts noteFx)
  // WHAT EACH OF THEM IS DOING. The picture used to be told one thing - whether
  // a creature was asleep - and animated everything else off a timer, so a wolf
  // that had decided to kill you looked exactly like a wolf drifting past. All
  // of this is state the world already keeps; none of it was reaching the eye.
  // Keyed by template because that is what the picture is keyed by.
  // ONE ENTRY PER SPRITE, not per kind (rome, 2026-09-08: sleeping mobs moving
  // around). This was keyed by templateId, and `seen` below is a LIST that can
  // hold the same template more than once — three wolves in a den are three
  // sprites and were one key. So the last one to write won for all of them, and
  // the moment a single wolf woke and started hunting, every sleeper beside it
  // got up and hunted too. The heap is a designed thing on this mountain, which
  // made it the common case rather than an edge one.
  //
  // Parallel to `seen`, same length, "" where a creature is simply going about
  // its business. The client walks the two together.
  const doing: string[] = [];
  // WHAT THE HOLLOW'S EYES ARE DOING (rome, 2026-10-18), one per sprite like
  // `doing`. Flat black is the default and needs no word; the blood moon's red
  // and the eclipse's white are the sky's and the client reads those itself.
  // This one only the server knows: the deep breathing out on the room. (The
  // orange of a hollow that remembers your blood was taken off, rome
  // 2026-10-31: a grudge shows in what it does, not in its eyes.)
  const eyes: string[] = [];
  const exhale = events.exhaling(z, session.roomId);
  // AND WHAT IS LYING ON THE GROUND (bodiesIn, below: the room text names the same).
  const dead = bodiesIn(z, session.roomId);
  const holds = (id: string) => SENTINELS.has(id) || !!world.mobTemplates.get(id)?.is_boss;
  const posted = z.creaturesInRoom(session.roomId).some((c) => holds(c.templateId));
  if (tollmen.owes(z, session)) suggest.push("pay the toll"); // tollmen.ts
  suggest.push(...bridgeHold.chips(z, session)); // bridge-hold.ts
  if (bridge.wantsBracing(z, session)) suggest.push("build"); // bridge.ts
  if (bridge.wantsStraps(z, session)) suggest.push("mend straps");
  if (bridge.wantsStone(z, session)) suggest.push("lay stone");
  if (!fighting) suggest.push(...works.chips(z, session)); // timber, at a boarded gate (works.ts)
  if (!fighting && posters.here(z, session)) suggest.push("read"); // the market paper (market-posters.ts)
  if (!fighting) {
    suggest.push(...trades.chips(z, session));
    cutter.chips(z, session, suggest);
  }
  suggest.push(...wildPlaces.chips(z, session)); // the boat, a burning rick, chalk in your eyes (wild-places.ts)
  if (!fighting) suggest.push(...drover.chips(z, session)); // the old drover's tune (drover.ts)
  for (const d of goodleave.tiedWays(z, session.roomId)) suggest.push(`cut ${d}`); // goodleave.ts
  if (goodleave.foundLying(z, session)) suggest.push("attack body"); // one you found yourself: that some of them get up is never offered
  for (const creature of z.creaturesInRoom(session.roomId)) {
    // Torchlight reveals a waiting lurker — so it also gets its attack chip.
    // GLINTING gear does the same by daylight (2026-08-20): the polish leaves
    // it nowhere to hide.
    // ...and one that went back into the dark mid-fight (styles.ts) is not
    // drawn standing there: it only goes back when nobody has a light.
    // ...but THE PICTURE HOLDS IT FAINTLY (rome, 2026-10-17): a lurker lying in
    // wait is drawn in its lurk frame, barely there, the shape you might have
    // imagined in the dark. Still no chip, no name, no line in the room text.
    // A still sloth in its moss is not drawn at all, faint or otherwise, and
    // gets no chip: there is no lurk frame for a thing that is not lying in wait.
    if (z.mossUnseen(creature, session)) continue;
    const lurking = LURKERS.has(creature.templateId) && creature.hidden && !creature.joinedOpenly;
    if (lurking && (creature.target || !ai.lurkerFoundBy(z, session))) { // the same light the room text and the ambush read
      if (seen.length < ROOM_DRAWN) { seen.push(creature.templateId); who.push(creature.id); doing.push("lurk"); eyes.push(""); }
      continue;
    }
    creatureHere = true;
    const tmpl = world.mobTemplates.get(creature.templateId)!;
    const label = chipName(tmpl.name);
    chipNamesSeen.push(tmpl.name);
    const n = chipNamesSeen.filter((nm) => nameMatches(nm, label)).length;
    suggest.push(`attack ${label}${n > 1 ? ` ${n}` : ""}`);
    if (seen.length < ROOM_DRAWN) {
      seen.push(creature.templateId);   // everything in the room is drawn (ROOM_DRAWN)
      who.push(creature.id);
      // First true thing wins, worst first: a thing running is running whatever
      // else is true of it, and a thing that has YOU is the one you must read.
      const now = Date.now();
      // caught by the light before it could spring: pressed into its crevice, plain to see
      // ...unless it is eating: the words say it has its head down in the meal, and
      // so does the picture (2026-11-25: a cave cougar fed in the lurk frame).
      // THE KING STRIKES WITHOUT RISING (2026-12-21): until his first third is gone
      // (ai.bossPhase, phase 1) he fights from the throne, and the picture keeps
      // him in it - blows, hits and all - till the rise plays.
      const seated = creature.templateId === "forgotten-king" && !creature.asleep && (creature.phase ?? 0) < 1 && !!creature.target;
      const held = wildPlaces.posed(z, creature); // the one pose its own words have it in
      const state = lurking && !creature.target && !ai.eatingShown(z, creature, now) ? "lurk-lit"
        // BLOWN IS STANDING, NOT GOING (rome, 2026-11-09: a raven out of breath
        // was drawn flying off for a minute while the words had it pulled up
        // short). At bay it is the hurt pose: low, sagging, sides going.
        // A BIRD UP IS DRAWN UP (2026-11-10): an out-of-breath raven that flapped
        // up out of reach was drawn sagging on the ground. The words put it in the air.
        : FLIERS.has(creature.templateId) && ai.airborne(creature, now) ? "aloft"
        // ...BUT ONE THAT IS FIGHTING KEEPS ITS GUARD UP (2026-12-27): a chain round the
        // legs is the same clock, and a snared lodger struck from its idle frame. A
        // thing with somebody marked is never drawn sagging or running.
        : !creature.target && creature.windedUntil && now < creature.windedUntil ? "hurt"
        : !creature.target && creature.fled && creature.fledAt && now - creature.fledAt < FLEE_SHOWN_MS ? "flee"
        // knocked out of the air (styles.thrownAt): on the ground, floundering, so
        // the picture brings it down; a bird that only reels stays up (public.ts)
        : FLIERS.has(creature.templateId) && creature.groundedUntil && now < creature.groundedUntil ? "downed"
        : creature.stunned || (creature.dazedUntil && now < creature.dazedUntil) ? "daze"
        : (creature.staggerUntil && now < creature.staggerUntil) || (creature.blownUntil && now < creature.blownUntil) ? "reel"
        : held ? "held:" + held
        : creature.target === session.pubkey ? "hunt"
        : creature.target ? "fight"
        : creature.asleep ? "rest"
        // A HOUND ON THE STAIR SLEEPS BY ITS OWN CLOCK (rome, 2026-10-18: the
        // three-hound stood wide awake in the picture with the deep shut). Its
        // sleep is the wake clock, not `asleep`, so the picture asks the same
        // thing the room line asks.
        : SENTINELS.has(creature.templateId) && !z.sentinelAwake(creature) ? "rest"
        : ai.eatingShown(z, creature, now) || (creature.eyeing ? "eyeing"
        : creature.hp < (tmpl.max_hp * 0.35) ? "hurt"
        : creature.curious ? "watch"
        : "");
      doing.push(seated ? "seated" : state);
      eyes.push(HOLLOW.has(creature.templateId) && !notBone.blank(creature.templateId) && exhale ? "frost" : "");
    }
  }
  // ...and what is lying in the mud with only its eyes out: faintly, as any lurker, and no chip.
  const mud = wildPlaces.inTheMud(z, session.roomId);
  if (mud && seen.length < ROOM_DRAWN) { seen.push(mud.templateId); who.push(mud.id); doing.push("lurk"); eyes.push(""); }
  // ...and by day the scarecrow the field's words have on his pole: seen, and no chip.
  const pole = wildPlaces.onHisPole(z, session.roomId);
  if (pole && seen.length < ROOM_DRAWN) { seen.push(pole.templateId); who.push(pole.id); doing.push("held:keep-the-post"); eyes.push(""); }
  // ...and the other wanderers standing here, after the creatures, in what is
  // left of the four places.
  for (const o of z.sessions.values()) {
    if (seen.length >= ROOM_DRAWN) break;
    if (o === session || o.roomId !== session.roomId || z.outOfWorld(o) || o.hp <= 0) continue;
    seen.push("nomad"); who.push("");
    doing.push(folkState(z, o)); eyes.push("");
  }
  // ...and the one that walks on its own (wanderer.ts), last of all.
  if (seen.length < ROOM_DRAWN && wanderer.isHere(z, session.roomId)) {
    seen.push("nomad"); who.push("");
    doing.push(wanderer.folkState(z)); eyes.push("");
  }
  // ...and the people of Unthank and their two dogs (unthank.ts).
  const townsfolk = unthank.drawn(z, session);
  cutter.drawn(z, session, Date.now(), townsfolk);
  for (const one of townsfolk) {
    seen.push(one.id); who.push("");
    doing.push(one.state); eyes.push("");
  }
  // A throwable in hand and something to throw it at: offer the opener.
  if (creatureHere) {
    const throwable = session.items.find(
      (c) => c.serial === null && (world.itemTemplates.get(c.itemId)?.dmg ?? 0) > 0,
    );
    // Same filter as the attack-chip loop above: the throw chip must never
    // name a lurker still lying in wait (it was the one place that could).
    const firstMob = z.creaturesInRoom(session.roomId).find((c) => !z.mossUnseen(c, session) &&
      !(LURKERS.has(c.templateId) && c.hidden
        && (c.target || (!z.carriesLight(session) && !z.wearsTrait(session, "glinting")))));
    if (throwable && firstMob) {
      const mobT = world.mobTemplates.get(firstMob.templateId)!;
      suggest.push(`throw ${shortName(world.itemTemplates.get(throwable.itemId)!.name)} at ${chipName(mobT.name)}`);
    }
  }
  // With a fight in the room (or already in one), offer the other stances.
  if (creatureHere || fighting) {
    for (const s of ["reckless", "steady", "guarded"] as const) {
      if (s !== session.stance) suggest.push(`stance ${s}`);
    }
  }
  // Exits: fleeing is a fight decision, so they stay live in combat too.
  // Canonical compass order (n·s·e·w·u·d), so directions never shuffle
  // between rooms — the client pins them to fixed slots on top of this.
  const exitsHere = [...(world.exits.get(session.roomId) ?? [])].sort(
    (a, b) => (DIR_ORDER[a.dir] ?? 9) - (DIR_ORDER[b.dir] ?? 9),
  );
  // ...minus the ones the pack is standing in. A chip that refuses is a wasted
  // tap in the middle of a fight you are losing; the room text already names
  // the held gaps, so the chip row shows what is actually still open (ai.heldExits
  // never takes the last one, so this can never leave you with no exit chips).
  const shutWays = ai.heldExits(z, session);
  // Behind your own door the ways on are outside it: 'out' first, unless
  // something has you, when the doorway is a way out like any other.
  const indoors = !!den.insideOf(z, session.pubkey) && !fighting;
  if (!indoors) {
    // a grubbets' crawl is offered as one: one chip a way, labelled for what it is (cavework)
    // ...and none whose room is under water: the step refuses it by the same test.
    for (const e of exitsHere) if (!shutWays.has(e.dir) && !events.wayUnderWater(z, e.to_room) && !wildPlaces.noBoat(z, session.roomId, e.to_room)) suggest.push(`${(e as { crawl?: boolean }).crawl ? "crawl" : "go"} ${e.dir}`);
    // An animal path this wanderer has seen used is a way like any other, to them.
    for (const e of paths.knownPathsHere(z, session)) if (!events.wayUnderWater(z, e.to_room)) suggest.push(`go ${e.dir}`);
  }
  // Combat-legal at the cost of an opening: stoop for a fallen weapon, eat,
  // or swap your steel (armor on/off is refused mid-fight, so no armor chip).
  // A tide-drowned floor offers no get chips (cmdGet refuses them) — the
  // dive chip below is the way down to whatever's there.
  const drowned = events.tideFlooded(z, session.roomId);
  if (!drowned) {
    const curing = z.curingCount(session.roomId);
    const shownCure: Record<string, number> = {};
    for (const itemId of z.ground.get(session.roomId) ?? []) {
      const t = world.itemTemplates.get(itemId);
      if (!t) continue;
      shownCure[itemId] = (shownCure[itemId] ?? 0) + 1;
      if (shownCure[itemId] <= (curing[itemId] ?? 0)) continue; // hanging on the racks, curing — not loose loot, no 'get' chip (and no tempting you to cancel your own cure)
      suggest.push(`get ${shortName(t.name)}`);
    }
    for (const inst of z.groundInstances.get(session.roomId) ?? []) {
      const t = world.itemTemplates.get(inst.itemId);
      if (t) suggest.push(`get ${inst.itemId === JOB_NOTE ? "note" : shortName(t.name)}`);
    }
  }
  // Journal in hand and a foe to watch: study it. NOT IN A FIGHT (2026-08-22) —
  // cmdStudy refuses outright now, so offering it here would be a button that
  // answers back. It used to be allowed-but-costly, which is what this chip was
  // written against.
  // A surveyor-map carries a journalId too (its ink rides the journal rail, 097),
  // so "a real journal" is journalId AND not a map — else a map offers `study`.
  if ((creatureHere || z.traces.has(session.roomId)) && !z.inCombat(session) && session.items.some((c) => c.journalId && !NOT_A_BOOK.has(c.itemId))) {
    // The cache was read from other books than the ones in hand now (a journal
    // taken out of the lockbox after connecting, picked up, stolen): re-read
    // it, and offer nothing until it is back, rather than offer pages already
    // written (rome, 2026-10-24).
    const stale = session.studiedKey !== lore.journalKey(session);
    if (stale && Date.now() - (session.studiedTriedAt ?? 0) > 10_000) {
      void lore.refreshStudied(z, session).then(() => z.sendCtx(session));
    }
    // Skip anything already written up in what it is doing NOW (rome,
    // 2026-07-26, and by behaviour since 2026-10-24): the same behaviour twice
    // adds NOTHING. session.studied is the cache the sync builder can read;
    // unhydrated (undefined) falls through and offers it, as it always did.
    // From the room's own index (rome, 2026-11-07: the chip offered a bird that
    // had flown): one in the air is in no room, though its roomId still says this one.
    // A lurker lying in wait is offered when the room text shows it: caught in
    // a light that spoils its drop (ai.lurkerFoundBy, the same test the look uses).
    const lurkerFound = !!ai.lurkerFoundBy(z, session);
    const firstMob = stale ? undefined : z.creaturesInRoom(session.roomId).find(
      (c) => !(LURKERS.has(c.templateId) && c.hidden && !c.joinedOpenly && (c.target || !lurkerFound)) && !z.mossUnseen(c, session) // gone back into the dark mid-fight: no chip for anyone (2026-12-02)
        && !studiedIn(session, c.templateId, study.behaviourNow(z, c)),
    );
    if (firstMob) suggest.push(`study ${chipName(world.mobTemplates.get(firstMob.templateId)!.name)}`);
    // And a body on the floor whose dead the book has not read (study.ts).
    else if (!stale) {
      const body = [...(z.traces.get(session.roomId) ?? [])].reverse().map((tr) => study.corpseKind(z, tr)).find((id) => id && !studiedIn(session, id, "dead") && !study.eaterOf(z, session.roomId, id));
      if (body) {
        suggest.push(`study dead ${chipName(world.mobTemplates.get(body)!.name)}`);
        // The body the chip names is one the picture shows: in place of the
        // oldest drawn, if the three are full. (Not a boss's or the hound's
        // while its living self stands in the room: that rule is above.)
        if (!dead.includes(body) && !(holds(body) && posted)) { if (dead.length >= 3) dead.pop(); dead.push(body); }
      }
    }
  }
  const edible = session.items.find((c) => world.itemTemplates.get(c.itemId)?.edible);
  if (edible) suggest.push(`eat ${shortName(world.itemTemplates.get(edible.itemId)!.name)}`);
  // Standing in the smokehouse with raw meat and a torch to light the racks: the
  // chip that teaches the one station most players would never think to try.
  if (SMOKEHOUSE_ROOMS.has(session.roomId)) {
    const raw = session.items.find((c) => CURE_RECIPES[c.itemId] && c.serial === null);
    const fireLit = Date.now() < (z.groundTorch.get(session.roomId) ?? 0);
    if (raw && (fireLit || session.items.some((c) => c.itemId === TORCH_ITEM && c.serial === null))) {
      suggest.push(`cure ${shortName(world.itemTemplates.get(raw.itemId)!.name)}`);
    }
  }
  // A raw catch and a campfire burning: the same teaching chip as the racks,
  // for the station that has no room of its own. And the fire itself, offered
  // only when 'campfire' would actually make or feed one.
  if (!fighting) {
    const raw = session.items.find((c) => COOK_RECIPES[c.itemId] && c.serial === null);
    if (raw && campfire.burning(z, session.roomId)) suggest.push(`cook ${shortName(world.itemTemplates.get(raw.itemId)!.name)}`);
    if (campfire.canTend(z, session)) suggest.push("campfire");
  }
  const gearless = session.items.find((c) => {
    if (c.equipped) return false;
    const t = world.itemTemplates.get(c.itemId);
    if (!t || !!z.equippedItem(session, t.slot)) return false;
    // mid-fight only a weapon may be readied; out of combat, any worn slot.
    return t.slot !== "" && (t.slot === "weapon" || !fighting);
  });
  if (gearless) suggest.push(`equip ${shortName(world.itemTemplates.get(gearless.itemId)!.name)}`);
  // Standing blind in the lightless deep with a light in the pack: the chip
  // that saves you. Both offered if you carry both — they're different tools.
  // Only when the room is actually dark FOR YOU — no point urging a torch when
  // one already burns on the floor or in a companion's hand.
  if (!z.litFor(session)) {
    if (session.items.some((c) => c.itemId === TORCH_ITEM)) suggest.push("light torch");
    // The brand chip only when no plain torch — the chip must never be the
    // thing that spends the rare flame while common sticks sit in the pack.
    // Any burning weapon offers the chip, not just the longbrand (2026-08-20).
    else if (session.items.some((c) => hasTrait(world.itemTemplates.get(c.itemId), "burning"))) suggest.push("light brand");
    // ...only a lantern that will actually catch: sound enough, and fat in its well.
    if (session.items.some((c) => isLantern(c.itemId) && c.condition > 0 && light.wellOf(session, c) > 0)) suggest.push("light lantern");
  }
  // AND THE WAY TO PUT IT OUT (rome, 2026-10-24: nothing said how). A lantern
  // only: shuttering it keeps the fat, where a doused torch is a torch spent,
  // and a chip must never be the thing that throws a light away.
  if (!fighting && session.litSource === "lantern" && z.carriesLight(session)) suggest.push("douse");
  // FAT FOR THE WELL, when you have a lump and the well has room for it.
  if (!fighting && session.items.some((c) => c.itemId === FAT_ITEM)
    && session.items.some((c) => isLantern(c.itemId) && light.wellOf(session, c) + lumpMs(c.itemId) <= wellMs(c.itemId))) suggest.push("fill lantern");

  // A shut cache here that you have a way into: one chip opens it.
  if (!fighting) {
    for (const cache of world.caches) {
      if (z.cacheRoomId(cache) !== session.roomId || !z.cacheLocked(cache)) continue;
      // EVERY WAY IN, not only the key (rome, 2026-10-18: the issue chest had no
      // chip). The same three the latch itself answers to (zone cmdUnlock): a
      // box with no lock opens to the hand, a key turns, and a stone breaks any
      // latch but the reliquary's.
      const nm = shortName(cache.name);
      if (cache.keyItem === "") suggest.push(`open ${nm}`);
      else if (keys.keyFor(session, cache.keyItem)) suggest.push(`unlock ${nm}`);
      else if (!UNFORCED_KEYS.has(cache.keyItem) && session.items.some((c) => c.itemId === "hammerstone" || c.itemId === "loose-rock")) suggest.push(`force ${nm}`);
    }
  }

  // The peacetime chips — the whole calm world — only when nothing's on you.
  if (!fighting) {
    suggest.unshift("look");
    // No rest chip with something visible in the room — cmdRest refuses it, so
    // the chip would only bait a dead tap.
    if (session.hp < session.maxHp && !session.resting && !creatureHere) suggest.push("rest");
    // The one fishing spot: a line off the Pocket of Air's shelf.
    if (FISHING_ROOMS.has(session.roomId)) suggest.push("fish");
    // Blood on your hands and water to lose it in: the chip to scrub it off.
    // Only shown when you're actually marked — it's the quiet affordance a
    // killer looks for, and it never lies to a clean pair of hands.
    if ((FISHING_ROOMS.has(session.roomId) || WELL_ROOMS.has(session.roomId) || SPRING_ROOMS.has(session.roomId) || KNEEL_ROOMS.has(session.roomId) || drowned || events.raining(z, session.roomId))
      && pvp.isBloodied(z, session.pubkey)) suggest.push("wash");
    // Standing in the flood: the way down to the drowned floor. cmdDive
    // refuses with a drowner in the water, so the chip holds back too (the
    // drowner is plainly visible — hiding the chip gives nothing away).
    if (drowned && ![...z.creatures.values()].some(
      (c) => c.roomId === session.roomId && DROWNERS.has(c.templateId) && !c.hidden,
    )) suggest.push("dive");
    // THE FIXTURES (2026-09-01). Fifteen of these went in with beautiful room
    // prose and no way to learn a verb applied — a player could stand in the
    // room, `look` at the thing, read a paragraph and leave. Twelve got a
    // sentence in their own voice (detail.ts, the lantern stump's model); these
    // are the ones where the verb is genuinely unguessable, and the chip is the
    // only honest way to say it is there. Every one is gated on it actually
    // WORKING right now, so the row never bait-taps.
    //
    // The wrecks: down between the frames, but only with the sea over them and
    // nothing in the water with you — the same two tests cmdDive makes.
    if (WRECK_DIVE_ROOMS.has(session.roomId) && events.seaUnder(z, session.roomId)
      && ![...z.creatures.values()].some(
        (c) => c.roomId === session.roomId && DROWNERS.has(c.templateId) && !c.hidden,
      )) suggest.push("dive");
    // The toll stones: only with the road's eye on you AND the token to buy it
    // off. Unmarked, the stone has nothing to sell you and the chip stays down.
    if (TOLL_STONES.has(session.roomId) && session.markedUntil
      && session.items.some((c) => c.itemId === "toll-token")) suggest.push("offer toll-token");
    // The shrine: lay a still-cold heart on the stone, or call one back in. The
    // offer chip checks the cold the way the altar does — a spoiled heart is
    // refused, so offering one would be a dead tap.
    if (ALTAR_ROOMS.has(session.roomId)) {
      if (z.altarHearts.has(session.pubkey)) suggest.push("take heart");
      else if (session.items.some((c) => c.itemId === DEEP_HEART && c.acquiredAt !== undefined
        && Math.floor(Date.now() / 1000) - c.acquiredAt < HEART_FRESH_SEC)) suggest.push("offer heart");
    }
    // The cold stores and the ossuary: a shelf is only worth naming when you
    // have something to put on it or something already on it. `fetch` with no
    // argument reads the shelf back, so it is safe to offer blind.
    // Your own stiffened body, lying here (body.ts).
    if (body.hasBody(z, session.roomId, session.pubkey)) suggest.push("fetch");
    if (COLD_STORE_ROOMS.has(session.roomId) || session.roomId === OSSUARY_ROOM) {
      if (session.items.some((c) => !c.equipped)) suggest.push("stow");
      suggest.push("fetch");
    }
    // The whetstones: only with something on you the stone could actually take
    // — worn, dull enough to gain, and not already past what a stone can keep
    // (rome, 2026-10-18: only for what you have on, not what is in the pack).
    // Named, like the cure and cook chips: a bare `repair` at the stone only
    // asks "repair what?", and a chip that answers with a question is a dead
    // tap. The worst piece first — the one the stone helps most.
    if (WHETSTONE_ROOMS.has(session.roomId) || den.hasWork(z, session, "whet")) {
      const dull = session.items
        .filter((c) => c.equipped && gate.mendsHere(z, session, c, true)) // as cmdRepair judges it
        .sort((a, b) => a.condition - b.condition)[0];
      if (dull) suggest.push(`repair ${shortName(world.itemTemplates.get(dull.itemId)!.name)}`);
    }
    // The gibbet: once ever, in the whole world. If nobody guesses the verb it
    // never fires for anyone, which is the worst case in the batch.
    if (session.roomId === GIBBET_ROOM && !z.gibbetCut) suggest.push("cut gibbet");
    // The road's lamp. The dark-room chip above offers `light torch`, which
    // lights YOUR torch and walks straight past the socket — so name the socket
    // here, where it is the better answer: a torch in the stump lights the room
    // for everyone who comes after you, and keeps burning when you have gone.
    if (session.roomId === "the-lantern-stump" && !z.roomLit(session.roomId)
      && session.items.some((c) => c.itemId === TORCH_ITEM)) suggest.push("light stump");
    // The beacon, and only while the spit is walkable — the tide takes the chip
    // away with the ground it stands on.
    if (session.roomId === BEACON_ROOM && !z.roomLit(session.roomId) && !events.seaUnder(z, session.roomId)
      && session.items.some((c) => c.itemId === TORCH_ITEM)) suggest.push("light beacon");
    // A vantage, and only when it would actually show you something: fog takes
    // the whole thing and so does the dark, so the chip goes with them rather
    // than offering a tap that answers "you can see nothing".
    if (VANTAGE_ROOMS.has(session.roomId) && !events.foggy(z, session.roomId)
      && eclipsePhase() !== "active" && (!isNight() || isFullMoon())) suggest.push("scan");
    // A stripped smithy melts even though it cannot shape. Offered only with
    // enough scrap ON YOUR BACK to actually cast — out here there is no keeping
    // to reach into — and only if the fire is up or you carry a torch to wake it.
    if (FORGE_ROOMS.has(session.roomId)
      && session.items.filter((c) => SMELTS.includes(c.itemId)).length >= SMELT_SCRAP_PER_IRON
      && (Date.now() < (z.groundTorch.get(session.roomId) ?? 0)
        || session.items.some((c) => c.itemId === TORCH_ITEM))) suggest.push("smelt");
    // OUT AT A GATE THERE IS EXACTLY ONE THING TO DO: go in (rome, 2026-07-13).
    // The hatch and the brazier are fixtures of the GATEHOUSE — they live in its
    // wall, on the other side of the door — so their chips belong in the room that
    // holds them, not out in the dark beside a loose rock. The gate offers the
    // door, and the door offers everything else.
    // ...unless the door is boarded over for works, in which case the one thing
    // to do here is not offerable and the chip row must not pretend otherwise
    // (works.ts). The gate ROOM is untouched — everything else it offers stays.
    if (world.entryRooms.has(session.roomId) && !session.away && !works.shutForWorks(z, session.roomId)) suggest.push("in");
    // A milestone offers exactly the two things a milestone is for. `read stone`
    // rather than bare `read` — the parser folds read into look, and a bare look
    // is the room. The carve chip goes quiet once your name is on this one.
    if (MILESTONES.has(session.roomId)) {
      suggest.push("read stone");
      if (!(z.stoneNames.get(session.roomId) ?? []).some((c) => c.name === session.name)) suggest.push("carve");
    }
    // A SITE says what you can do on it, right there in the chip row (migs
    // 162/172). Out on the ground: step through a door of yours, or raise one —
    // and raising one is offered to EVERYBODY, because the ground is never used
    // up. Behind a door: the shelf, the bar, and the way out.
    if (den.isHolding(z, session.roomId)) {
      const inside = den.insideOf(z, session.pubkey);
      const doors = den.doorsOpenTo(z, session.roomId, session.pubkey);
      // 'stow' is the DEN_CHIP: the client intercepts it and opens the keeping
      // modal with the shelf as a column, exactly as 'inventory' does (rome,
      // 2026-08-04). Typing 'stow <item>' still moves one thing by name — the
      // chip has never been the only way to do anything. Must match DEN_CHIP in
      // public.ts.
      if (inside) {
        // Behind your own door: the shelf, the bar, and the way back out.
        suggest.push("out", "den");
        if (inside.holder === session.pubkey && !inside.barred) suggest.push("bar");
        // ...and 'build', while there is still something a den could have.
        const working = inside.holder === session.pubkey ? den.buildingNow(session.pubkey) : undefined;
        if (working) suggest.push(`build ${working}`); // half-done: the chip keeps you at it
        else if (inside.holder === session.pubkey && Object.keys(DEN_BUILDS).some((k) => !den.isBuilt(inside, k))) suggest.push("build");
        // What the house's own works can do with what you carry (mig 327),
        // each named only when it has something to work on.
        if (inside.holder === session.pubkey) {
          const named = (want: (id: string) => boolean) => {
            const c = session.items.find((i) => i.serial === null && want(i.itemId));
            return c ? shortName(world.itemTemplates.get(c.itemId)!.name) : "";
          };
          if (inside.smoke) {
            const raw = named((id) => !!CURE_RECIPES[id]);
            if (raw) suggest.push(`cure ${raw}`);
            else if (z.rot.some((r) => r.kind === "dencure" && r.roomId === session.pubkey)) suggest.push("cure");
          }
          if (inside.hearth && !fighting) { const fish = named((id) => !!COOK_RECIPES[id]); if (fish) suggest.push(`cook ${fish}`); }
          if (inside.butt && inside.water > 0) suggest.push("draw water");
          if (inside.bolthole && !fighting) suggest.push("bolt");
          if (inside.frame) { const pelt = named((id) => /(^|-)(pelt|hide|skin)$/.test(id) && !z.isGear(id)); if (pelt) suggest.push(`stretch ${pelt}`); }
        }
        suggest.push(DEN_CHIP);
      } else {
        // Out on the site — and that is ALL it is (rome, 2026-08-07). The street
        // used to offer the shelf and the readout too, so the chip row outside
        // your house looked like the chip row inside it and going in bought you
        // nothing. The ground offers the door, and raising one; what is behind
        // the door is behind the door.
        if (doors.length) suggest.push("in");
        if (!den.myDen(z, session.pubkey) && den.canBuildHere(z, session.roomId)) suggest.push("settle");
      }
    }
    // Knowledge you carry: open a map or the journal (each pops its modal).
    if (session.items.some((c) => MAP_ITEMS.has(c.itemId))) suggest.push("map");
    // The way you came, once there is some of it (trail.ts). Not while a
    // surveyor's map is in the pack: that already shows the way (rome,
    // 2026-11-13). The verb still works typed.
    if (trail.size(z, session) > 1 && !session.items.some((c) => c.itemId === DETAILED_MAP)) suggest.push("trail");
    // A map's journalId is its ink-rail, not a book — only a true journal (has a
    // journalId and isn't a map) offers the `journal` chip (097 overload fix).
    if (session.items.some((c) => c.journalId && !NOT_A_BOOK.has(c.itemId))) suggest.push("journal");
    // The 'inventory' chip is the one keeping-place: tapping it opens the
    // pack/lockbox(/vault) modal (the client intercepts BENCH_CHIP), always
    // up out of combat — step aside anywhere to sort, safe from any knife.
    // The vault + seal only work at a gate, so the modal shows them only
    // there. (Typing 'inventory' asks which list to print — chip ≠ command.)
    suggest.push(BENCH_CHIP);
    // No help chip: the tutorial teaches typed 'help', and a chip row that
    // ends in meta-buttons reads like a toolbar, not a dungeon (rome, 2026-07-11).
    suggest.push("say …");
  }
  // Two rats in a room shouldn't mean two identical chips.
  const unique = [...new Set(suggest)];
  // WHICH DOOR 'in' AND 'out' MEAN HERE (rome, 2026-08-07). The client dresses
  // the bare verbs up as "into the gatehouse" / "out into the dark", which was
  // the whole truth when a gate was the only thing you could step inside. On den
  // ground they're a door in a house and the ground outside it, and the chip row
  // was telling a man standing in his own home to go to the tavern. A gate wins
  // the tie if a site ever sits on one.
  const door = den.densAt(z, session.roomId).length > 0 && !world.entryRooms.has(session.roomId) ? "den" : "";
  // WHICH WAY THE DOOR IS (rome, 2026-08-15). Sent always, shown by the client
  // only during the FIRST WALK — friendliness belongs in the interface and the
  // interface is where it can be taken away again. A wanderer who has finished
  // the guide reads the waystones like everybody else; the first hour is the one
  // that loses people, and it is the only one this props up.
  //
  // Cheap enough to send unconditionally: it is a lookup in a map built once at
  // world load, and the server has no business knowing whether a client has
  // dismissed its tutorial.
  const w = z.wayHome.get(session.roomId);
  const home = world.entryRooms.has(session.roomId) ? "here" : (w ? w.dir : "");
  // HOW MUCH IS LYING ON THE FLOOR (rome, 2026-10-12): the picture draws a bag
  // for it, bigger the more there is. Counted by the same rule as the get chips:
  // loose items and instanced ones, never what hangs curing on the racks, and
  // nothing under a flooding tide.
  let loose = 0;
  if (seesArt(session.pubkey) && !events.tideFlooded(z, session.roomId)) {
    const curing = z.curingCount(session.roomId);
    const shown: Record<string, number> = {};
    for (const itemId of z.ground.get(session.roomId) ?? []) {
      if (!world.itemTemplates.has(itemId)) continue;
      shown[itemId] = (shown[itemId] ?? 0) + 1;
      if (shown[itemId] > (curing[itemId] ?? 0)) loose++;
    }
    loose += (z.groundInstances.get(session.roomId) ?? []).filter((i) => world.itemTemplates.has(i.itemId)).length;
  }
  // AND THE CHESTS STANDING HERE (rome, 2026-10-13), by the same law as 'look':
  // nothing in the dark, and a looted roaming chest is not here at all - it has
  // gone to wait for its refill somewhere else. Shut while locked, sprung after.
  const chests: string[] = [];
  if (seesArt(session.pubkey) && z.litFor(session)) {
    for (const cache of world.caches) {
      const art = CACHE_ART[cache.id];
      if (!art || z.cacheRoomId(cache) !== session.roomId) continue;
      const locked = z.cacheLocked(cache);
      if (!locked && z.cacheRoams(cache)) continue;
      chests.push(art + (locked ? "-shut" : "-open"));
    }
  }
  try {
    session.ws.send(JSON.stringify({ v: 0, t: "ctx", suggest: unique, combat: fighting, door, home, build: BUILD_ID, rid: session.roomId, mobs: seesArt(session.pubkey) ? seen : undefined, who: seesArt(session.pubkey) && who.some(Boolean) ? who : undefined, loose: loose || undefined, chests: chests.length ? chests : undefined,
      dead: seesArt(session.pubkey) && dead.length ? dead : undefined, laid: (seesArt(session.pubkey) && z.litFor(session) && goodleave.laid(z, session.roomId)) || undefined, doing: seesArt(session.pubkey) && Object.keys(doing).length ? doing : undefined,
      eyes: seesArt(session.pubkey) && eyes.some(Boolean) ? eyes : undefined }));
  } catch {}
}

// Room contents changed: refresh the chips of everyone standing there.
export function refreshRoomCtx(z: ZoneDO, roomId: string, foes?: string): void {
  for (const s of z.sessions.values()) {
    if (s.roomId === roomId) sendCtx(z, s, foes ??= foesIn(z, roomId));
  }
}

// Combat begins and ends in many places (attack, ambush, a grudge walking
// in, the last foe dying, fleeing). Rather than trust every one of them to
// remember the chips, sweep: anyone whose combat state no longer matches
// what their chips were drawn for gets a fresh set. Runs after every
// command and every tick — the chip lock holds in ALL rooms.
// THE POSES THAT RUN OUT BY THEMSELVES (rome, 2026-11-09: the blown raven
// stayed drawn in the air until an old raven walked in and the room was sent
// again). Blown, the flee just run, the stagger and the bird knocked down all
// end on a clock with no event to carry the news; the tick compares this each
// beat and redraws the room when it changes, as it does for a meal.
export function timedPose(creature: Creature, now: number): string {
  // A bird up in a fight (2026-11-10): its time in the air runs out on a clock
  // too, so the tick brings it down in the picture. First, as sendCtx has it.
  if (FLIERS.has(creature.templateId) && ai.airborne(creature, now)) return "aloft";
  if (!creature.target && creature.windedUntil && now < creature.windedUntil) return "blown";
  if (!creature.target && creature.fled && creature.fledAt && now - creature.fledAt < FLEE_SHOWN_MS) return "fled";
  if (FLIERS.has(creature.templateId) && creature.groundedUntil && now < creature.groundedUntil) return "downed";
  if (creature.stunned || (creature.dazedUntil && now < creature.dazedUntil)) return "daze";
  if ((creature.staggerUntil && now < creature.staggerUntil) || (creature.blownUntil && now < creature.blownUntil)) return "reel";
  return "";
}

// WHO IN THE ROOM IS FIGHTING (2026-12-27). The sweep below asked only whether YOUR
// fight had begun or ended, so a second creature joining one already going was never
// sent, and stood in its idle frames between its own blows.
export function foesIn(z: ZoneDO, roomId: string): string {
  let out = "";
  // The viewer sees "hunt" or "fight" depending on who is targeted.
  // Length prefixes keep boundaries unambiguous. This stays server-side.
  for (const c of z.creaturesInRoom(roomId)) if (c.target) {
    out += c.id.length + ":" + c.id + c.target.length + ":" + c.target;
  }
  return out;
}

export function syncCombatCtx(z: ZoneDO): void {
  // The WHOLE room, not just the one whose fight began or ended: everyone else
  // there is watching that nomad pick up a fighting stance or put it down.
  const seen = new Map<string, string>();
  let changed: Set<string> | undefined;
  for (const s of z.sessions.values()) {
    if (s.away || changed?.has(s.roomId)) continue;
    let foes = seen.get(s.roomId);
    if (foes === undefined) {
      foes = foesIn(z, s.roomId);
      seen.set(s.roomId, foes);
    }
    if (z.inCombat(s) !== s.ctxCombat || foes !== (s.ctxFoes ?? "")) {
      (changed ??= new Set()).add(s.roomId);
    }
  }
  if (changed) for (const r of changed) refreshRoomCtx(z, r, seen.get(r));
}

// Has a carried journal already written this kind down doing this? Unhydrated
// cache (undefined) answers no, so the chip shows, as it always did.
function studiedIn(session: Session, templateId: string, b: string): boolean {
  return !!session.studied?.get(templateId)?.has(b);
}
