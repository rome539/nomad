// THE RAT KING (rome, 2026-10-24). The first boss any wanderer meets: one
// enormous old rat, hound-sized, half-blind and crowned with a tangle of wire
// and bone, walking its rounds through the warrens (PATROLS). It is not seeded.
// It comes by a ROLL, about once a day while there is no king, and there is
// never more than one; once it is in the world it stays until someone kills it.
//
// While it lives, the warren rats are its: they go for anyone on sight with no
// grudge needed, they neither nap nor run, and they bite harder in a swarm.
// When it dies they go leaderless for a while, quicker to bolt than ever, until
// the next one comes. Its crown, worn, makes you the one the rats will not
// touch: no rat comes for its wearer, grudge or king or no (the trait
// RAT_CROWN_TRAIT exists on that crown and nowhere else).

import type { ZoneDO } from "./zone";
import type { Session, Creature } from "./zone-types";
import { chance, randInt, uuid, pick } from "./rng";
import {
  RAT_KING, RAT_KING_HOME, RAT_KING_RATS, RAT_KING_ROLL_PER_MIN, RAT_KING_LEADERLESS_MS,
  RAT_KING_LEADERLESS_FLEE_MULT, RAT_CROWN_TRAIT, WARRENS_ROOMS, WANDER_MIN_MS, WANDER_MAX_MS,
  RAT_KING_OMEN_PER_MIN, RAT_KING_KEEPER_PER_MIN, RAT_KING_KEEPER_GAP_MS, RAT_KING_OMEN_LINES, RAT_KING_KEEPER_LINES,
  FORTRESS_BANDS,
} from "./zone-data";

const FORTRESS_INSIDE = new Set(["upper", "deep"]); // the fortress past its gates

type State = { lastRoll: number; fellAt: number };
const states = new WeakMap<ZoneDO, State>();
function st(z: ZoneDO): State {
  let s = states.get(z);
  if (!s) { s = { lastRoll: 0, fellAt: 0 }; states.set(z, s); }
  return s;
}

export function kingAlive(z: ZoneDO): boolean {
  for (const c of z.creatures.values()) if (c.templateId === RAT_KING && c.hp > 0) return true;
  return false;
}

// A warren rat while the king is on its rounds: bold, and everyone's enemy.
export function bold(z: ZoneDO, c: Creature): boolean {
  return RAT_KING_RATS.has(c.templateId) && WARRENS_ROOMS.has(c.roomId) && kingAlive(z);
}

// The crown: no rat comes for its wearer, whatever it remembers.
export function spares(z: ZoneDO, c: Creature, s: Session): boolean {
  return (RAT_KING_RATS.has(c.templateId) || c.templateId === RAT_KING) && z.wearsTrait(s, RAT_CROWN_TRAIT);
}

// How much readier than usual a rat is to bolt: never while the king lives,
// sooner for a while after it falls.
export function fleeMult(z: ZoneDO, c: Creature, now = Date.now()): number {
  if (!RAT_KING_RATS.has(c.templateId)) return 1;
  if (bold(z, c)) return 0;
  return now - st(z).fellAt < RAT_KING_LEADERLESS_MS ? RAT_KING_LEADERLESS_FLEE_MULT : 1;
}

export function fell(z: ZoneDO, now = Date.now()): void { st(z).fellAt = now; }

// Once a minute: with no king, the roll; with one, its signs (below).
export function roll(z: ZoneDO, now: number): void {
  const s = st(z);
  if (now - s.lastRoll < 60_000) return;
  s.lastRoll = now;
  if (kingAlive(z)) { omens(z, now); return; }
  if (chance(RAT_KING_ROLL_PER_MIN)) crown(z, now);
}

function inTheAir(z: ZoneDO, s: Session): boolean {
  return !z.inGatehouse.has(s.pubkey) && !z.outOfWorld(s) && FORTRESS_INSIDE.has(z.regionOf(s.roomId));
}

// A RAT KING IS AN OMEN (rome, 2026-10-24: the old belief that one meant
// plague or disaster coming). While it lives the fortress shows it: the rats
// out in plain view, a rat dead with blood at its mouth, the walls loud; the
// keeper at the hatch says what that used to mean. (Its cough went to the
// fever, rome 2026-11-05: it is the fever that sets people coughing now,
// events.feverCoughs, and the king only shows himself in the signs.)
// WHEN THE KEEPER LAST SPOKE OF IT, per wanderer, is kept in z.events, which is
// saved with the world (2026-12-14: in a module map it was forgotten every time
// the world slept between quiet beats, about every thirty seconds, so the gap
// never held and he said it again and again). An idle
// entry: no arc, no clock, nothing that walks the events acts on it.
const KEEPER_SAID = "ratking-keeper";
function keeperSaid(z: ZoneDO, now: number): Record<string, number> {
  let e = z.events.get(KEEPER_SAID);
  if (!e) { e = { phase: "idle", until: 0, since: {} }; z.events.set(KEEPER_SAID, e); }
  const said = (e.since ??= {});
  for (const pk of Object.keys(said)) if (now - said[pk]! >= RAT_KING_KEEPER_GAP_MS) delete said[pk];
  return said;
}
function omens(z: ZoneDO, now: number): void {
  const keeper = keeperSaid(z, now);
  for (const s of z.sessions.values()) {
    if (z.inGatehouse.has(s.pubkey)) {
      // HIS OWN GROUND ONLY (rome, 2026-11-02): the king is the fortress's, so
      // only a keeper at a fortress gate speaks of it. Behind the door, roomId
      // is still the gate you came in by, and the fortress's gates carry no
      // region of their own.
      if (z.world?.rooms?.get(s.roomId)?.region) continue;
      if (keeper[s.pubkey] === undefined && chance(RAT_KING_KEEPER_PER_MIN)) {
        keeper[s.pubkey] = now;
        z.markSimDirty(); // saved in this same tick: the world sleeps between quiet beats and forgets the rest
        z.send(s, pick(RAT_KING_KEEPER_LINES), "amb");
      }
      continue;
    }
    if (!inTheAir(z, s)) continue;
    if (chance(RAT_KING_OMEN_PER_MIN)) z.send(s, pick(RAT_KING_OMEN_LINES), "amb");
  }
}

export function crown(z: ZoneDO, now: number): Creature | null {
  const tmpl = z.world!.mobTemplates.get(RAT_KING);
  if (!tmpl || kingAlive(z)) return null;
  const c: Creature = {
    id: uuid(), templateId: RAT_KING, roomId: RAT_KING_HOME, home: RAT_KING_HOME,
    hp: tmpl.max_hp, hunger: randInt(20, 60), grudges: [], target: null, crownedAt: now,
    nextWanderAt: now + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
  };
  z.creatures.set(c.id, c);
  attend(z, c, now);
  z.noteCreaturesChanged();
  z.refreshRoomCtx(RAT_KING_HOME);
  // Its coming is heard through the whole fortress, though not by the gatehouse fire.
  z.roomFeedBands(FORTRESS_BANDS, "Somewhere under the fortress every rat in the walls goes quiet at once, and then starts up again, louder.", undefined, false);
  return c;
}

// TWO RATS BESIDE HIM (rome, 2026-10-31). He never comes alone: the two nearest
// living rats come in with him. A body is only made when the world is short of
// rats, because every rat belongs to a spawn row and one over the cap is culled
// on the next load (reconcilePopulation). A rat in a fight, or in a room with
// someone watching it, is never the one called: nobody sees a rat vanish.
export const KING_ATTENDANTS = 2;
const ATTENDANT = "rat";
function attend(z: ZoneDO, king: Creature, now: number): void {
  const watched = new Set([...z.sessions.values()].map((s) => s.roomId));
  const free = [...z.creatures.values()].filter((c) =>
    c.templateId === ATTENDANT && c.hp > 0 && !c.target && c.roomId !== king.roomId && !watched.has(c.roomId));
  free.sort((a, b) => z.roomDist(a.roomId, king.roomId) - z.roomDist(b.roomId, king.roomId));
  let left = KING_ATTENDANTS - [...z.creatures.values()].filter((c) => c.templateId === ATTENDANT && c.hp > 0 && c.roomId === king.roomId).length;
  for (const c of free) {
    if (left <= 0) break;
    const from = c.roomId;
    c.roomId = king.roomId;
    z.refreshRoomCtx(from);
    left--;
  }
  if (left <= 0) return;
  const tmpl = z.world!.mobTemplates.get(ATTENDANT);
  if (!tmpl) return;
  const cap = z.world!.mobSpawns.filter((s) => s.template_id === ATTENDANT).length;
  const alive = [...z.creatures.values()].filter((c) => c.templateId === ATTENDANT && c.hp > 0).length;
  for (let i = 0; i < Math.min(left, cap - alive); i++) {
    const rat: Creature = {
      id: uuid(), templateId: ATTENDANT, roomId: king.roomId, home: king.roomId,
      hp: tmpl.max_hp, hunger: randInt(20, 60), grudges: [], target: null,
      nextWanderAt: now + randInt(WANDER_MIN_MS, WANDER_MAX_MS),
    };
    z.creatures.set(rat.id, rat);
  }
}

export function resetForTest(z: ZoneDO): void { states.set(z, { lastRoll: 0, fellAt: 0 }); }
