// THE HUNTING FOREST'S OWN ANIMALS (2026-12-22; new-countries-plan.md, "How they act").
//   fallow does   one bolts, and all of them bolt the same way
//   squirrels     bury nuts, and the place can be found
//   thornback     a boar with a hawthorn grown through it: strike it close to, and the thorns
//                 have you. Not from the far end of something long, and not once they are burnt
//   long hare     wants raw meat out of an open pack, and nothing else of you
//   badger        bites and holds whoever stands in its door; step back and it lets go
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { ItemTemplate } from "./world";
import { hasTrait } from "./world";
import { chance, pick } from "./rng";
import { COMBAT_ROUND_MS, type ThiefWords } from "./zone-data";
import { carriesFire } from "./ai";
import { BADGERS, DOES, FOREST_ROOMS, LONG_HARE, RAW_MEAT, SETT_ROOMS, THORNBACK } from "./places-life";
import { free, mind, Name, people, rush, tellRoom, turnOn, waysOut } from "./wild-step";

const DOE = new Set(DOES), BADGER = new Set(BADGERS);

// ---- the does -----------------------------------------------------------------------------
const wasIn = new WeakMap<Creature, string>(); // by the animal itself, so a dead one's goes with it
function doeTick(z: ZoneDO, c: Creature, now: number): void {
  const from = wasIn.get(c), to = c.roomId;
  wasIn.set(c, to);
  if (!from || from === to || !waysOut(z, from).includes(to)) return;
  if (!people(z, from).length && now - (c.fledAt ?? 0) > 5_000) return; // she only walked
  const rest = z.creaturesInRoom(from).filter((d) => DOE.has(d.templateId) && free(d));
  if (!rest.length) return;
  const dir = z.world!.exits.get(from)?.find((e) => e.to_room === to)?.dir;
  tellRoom(z, from, `One goes, and then they have all gone, ${dir ?? "the same way"}, with their tails up.`, `Light feet go off at a run, ${dir ?? "all the same way"}, one and then a whole lot of them.`);
  for (const d of rest) { rush(z, d, to, now); wasIn.set(d, to); }
  tellRoom(z, to, "The rest of them come in after her in a bunch.", "A lot of light feet come in, all in a bunch.");
}

// ---- the squirrels ----------------------------------------------------------------------------
export const BURY_ODDS = 1 / 200; // a beat, so every six or seven minutes to a squirrel
const HOARDS = 6;
export const hoards = (z: ZoneDO): string[] => { try { return JSON.parse(z.events?.get("squirrels")?.data ?? "[]"); } catch { return []; } };
function keepHoards(z: ZoneDO, h: string[]): void {
  z.events.set("squirrels", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(h.slice(-HOARDS)) });
  z.markSimDirty();
}
function squirrelTick(z: ZoneDO, c: Creature): void {
  if (!free(c) || !FOREST_ROOMS.has(c.roomId) || !chance(BURY_ODDS)) return;
  const h = hoards(z);
  if (h.includes(c.roomId)) return;
  keepHoards(z, [...h, c.roomId]);
  tellRoom(z, c.roomId, `${Name(z, c)} scrabbles a hole in the leaf mould, puts its face in it, and pats the place flat with both hands.`, "Something small scrabbles in the leaf mould, and stops, and pats at it.");
  z.fxPose(c.roomId, c.templateId, "bury", c.id);
}

// ---- the thornback ---------------------------------------------------------------------------------
export const THORNS = 3, BARE_MS = 10 * 60_000, TORCH_CATCHES = 0.35;
export const THORN_LINES = [
  "The thorns go into your hand, and some of them stay there",
  "You hit it, and your arm goes into the hedge as far as the elbow",
];
/** With nothing in your hand there is one more. */
export const thornLines = (w: ItemTemplate | undefined): string[] => w ? THORN_LINES : [...THORN_LINES, "It is like punching a hawthorn, because it is a hawthorn"];
/** What it costs to land a blow on it from where you are standing. */
export const pricks = (c: Creature, w: ItemTemplate | undefined, now = Date.now()): number =>
  c.templateId !== THORNBACK || now < (c.wild?.bare ?? 0) || (w && hasTrait(w, "reach")) ? 0 : THORNS + (w ? 0 : 1);
export type Blow = { s: Session; weapon?: ItemTemplate; thrown?: boolean };
/** Fire on it, and the thorns go up. Thrown, it is the thing thrown that has to be burning. */
function singes(z: ZoneDO, s: Session, c: Creature, w: ItemTemplate | undefined, thrown = false, now = Date.now()): void {
  if (c.templateId !== THORNBACK || c.hp <= 0 || now < (c.wild?.bare ?? 0)) return;
  if (!(w && hasTrait(w, "burning")) && (thrown || !(carriesFire(s) && chance(TORCH_CATCHES)))) return;
  mind(c).bare = now + BARE_MS;
  z.markSimDirty();
  tellRoom(z, c.roomId, "The thorns catch. They go up all along its back with a noise like frying, and there is only the boar under them, black and smoking and in a very bad temper.", "Something catches, close by, with a noise like frying, and there is a stink of burnt hair.");
}

// ---- the long hare ---------------------------------------------------------------------------------
const STOOP_AFTER_MS = 4_000, AWAY_MS = COMBAT_ROUND_MS + 2_000, BOLTS_MS = 2_000, EATS_MS = 90_000, AGAIN_MS = 15 * 60_000;
const KNOCK_LOOSE = 5; // a blow this good and it opens its hands
const HANDS: ThiefWords = {
  strapped: "", miss: "", missFeed: "",
  take: "{N} has {it} held against its chest in both hands, and is already turning round.", takeFeed: "{N} comes away from {v} with something red held against its chest.",
};
const HANDS_DARK: ThiefWords = { ...HANDS, take: "Two long hands go into your pack, and take out {it}.", takeFeed: "Somebody's pack is opened, close by, very quickly." };
async function hareTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = c.wild;
  if (m?.raid) {
    if (m.up && now >= (m.until ?? 0)) { // off with it, through the trees
      const next = () => { const on = waysOut(z, c.roomId).filter((r) => FOREST_ROOMS.has(r)), quiet = on.filter((r) => !people(z, r).length); return quiet.length ? quiet : on; };
      const first = next(); // past people, if there is no way that has none
      if (!first.length) { c.wild = { fright: now }; return; } // no way out at all: it has to fight
      tellRoom(z, c.roomId, `${Name(z, c)} goes, upright, in three strides, and there is only the gap between two trunks.`, "Two feet hit the ground together, and again, further off, and then not at all.");
      for (const s of z.sessions.values()) if (s.target === c.id) s.target = null;
      c.target = null;
      const from = c.roomId;
      rush(z, c, pick(first), now);
      const on = next().filter((r) => r !== from);
      if (on.length) rush(z, c, pick(on), now);
      c.wild = { raid: m.raid, until: now + EATS_MS };
    } else if (!m.up && now >= (m.until ?? 0)) { // it has eaten it
      if (c.stole) { c.stole = undefined; c.hunger = 0; }
      c.wild = { fright: now };
      z.markSimDirty();
    }
    return;
  }
  if (!free(c) || now - (m?.fright ?? 0) < AGAIN_MS) return;
  for (const s of people(z, c.roomId)) {
    if (now - (s.movedAt ?? 0) < STOOP_AFTER_MS || z.inCombat(s)) continue;
    const meat = s.items.find((i) => i.serial === null && !i.equipped && RAW_MEAT.has(i.itemId));
    if (!meat) continue;
    const t = z.world!.mobTemplates.get(c.templateId)!;
    const deaths = s.deaths;
    c.target = s.pubkey;
    if (!s.target) s.target = c.id;
    await z.creatureFirstStrike(c, t, s);
    if (s.deaths !== deaths || s.hp <= 0 || !z.creatures.has(c.id)) return;
    c.wild = { raid: s.pubkey, up: true, until: now + AWAY_MS };
    if (s.items.includes(meat)) await z.liftLoot(c, t, s, meat, z.litFor(s) ? HANDS : HANDS_DARK);
    z.refreshRoomCtx(c.roomId);
    return;
  }
}

// ---- the badger ------------------------------------------------------------------------------------
const DOORSTEP_MS = 8_000; // standing in its door this long
function badgerTick(z: ZoneDO, c: Creature, now: number): void {
  if (c.target || c.stunned || c.heldBy || c.holding || c.roomId !== c.home || !SETT_ROOMS.has(c.roomId)) return;
  const s = people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= DOORSTEP_MS && !p.seizedBy);
  if (!s) return;
  c.asleep = false;
  c.sleepUntil = undefined;
  turnOn(z, c, s, `${Name(z, c)} comes out of the hole you are standing in front of, takes you by the leg, and stays there.`, `${Name(z, c)} has ${s.name} by the leg.`, "Something comes up out of the ground by your feet, takes you by the leg, and stays there.");
  s.seizedBy = c.id;
  z.fxPose(c.roomId, c.templateId, "hold", c.id);
}

// ---- all of them -----------------------------------------------------------------------------------------
export function holds(c: Creature): boolean { return c.templateId === LONG_HARE && !!c.wild?.raid; }
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  if (DOE.has(c.templateId)) return doeTick(z, c, now);
  if (BADGER.has(c.templateId)) return badgerTick(z, c, now);
  switch (c.templateId) {
    case "red-squirrel": return squirrelTick(z, c);
    case LONG_HARE: return hareTick(z, c, now);
  }
}
/** Its turn in a round. True: it has what it came for, and is only leaving. */
export const beforeAttack = (c: Creature): boolean => c.templateId === LONG_HARE && !!c.wild?.raid;
/** What a blow does to it besides hurt: the hare drops the meat, and the thornback's thorns catch. */
export function hurt(z: ZoneDO, c: Creature, dmg: number, by?: Blow): void {
  if (by) singes(z, by.s, c, by.weapon, by.thrown);
  if (c.templateId !== LONG_HARE || !c.wild?.raid || c.hp <= 0) return;
  if (!c.stole || dmg < KNOCK_LOOSE) { // found at its dinner: it is off again, with whatever it has
    if (!c.wild.up) c.wild = { raid: c.wild.raid, up: true, until: Date.now() + BOLTS_MS };
    return;
  }
  const it = c.stole;
  c.stole = undefined;
  if (!c.wild.up) c.wild = { fright: Date.now() }; // nothing left to run off with, and it has two good feet
  z.ground.set(c.roomId, [...(z.ground.get(c.roomId) ?? []), it]);
  z.stampFresh(c.roomId, it);
  z.armStrayDecay(c.roomId);
  z.markSimDirty();
  tellRoom(z, c.roomId, `${Name(z, c)} opens its hands, and ${z.world!.itemTemplates.get(it)?.name ?? "the meat"} falls out of them.`, "Something wet drops to the ground, close by.");
}
export function tell(c: Creature): string | null {
  if (c.templateId === THORNBACK && Date.now() < (c.wild?.bare ?? 0)) return "burnt black along the back, with the thorns gone";
  if (c.templateId === LONG_HARE && c.wild?.raid && c.stole) return "with raw meat held against its chest";
  return null;
}
/** Off with the meat against its chest, or sat down to it (wild-places.posed). */
export const posed = (c: Creature): string | null => c.templateId === LONG_HARE && c.wild?.raid && c.stole ? (c.wild.up ? "snatch-escape" : "feed") : null;
export function lookLines(z: ZoneDO, room: string): string[] {
  return FOREST_ROOMS.has(room) && hoards(z).includes(room) ? ["One small patch of leaf mould has been turned over, and patted flat."] : [];
}
/** A close look at the patted place turns up what is under it, once. */
export function look(z: ZoneDO, s: Session, arg: string): string | null {
  if (!FOREST_ROOMS.has(s.roomId) || !/^(at )?(the )?(small )?(patch|leaf mould|mould|patted (place|patch)|hole)$/.test(arg.trim())) return null;
  const h = hoards(z);
  if (!h.includes(s.roomId)) return null;
  keepHoards(z, h.filter((r) => r !== s.roomId));
  z.ground.set(s.roomId, [...(z.ground.get(s.roomId) ?? []), "hazelnuts"]);
  z.stampFresh(s.roomId, "hazelnuts");
  z.refreshRoomCtx(s.roomId);
  z.roomFeed(s.roomId, `${s.name} turns over a patch of leaf mould.`, s.pubkey, false);
  return "You turn it over with two fingers. There are hazelnuts under it, a good handful, all laid the same way up. Something up a tree sees you do it.";
}
