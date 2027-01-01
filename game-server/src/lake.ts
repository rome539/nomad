// THE LAKE'S OWN (2026-12-22; new-countries-plan.md, "How they act"). The boat is boat.ts.
//   ducks       one raft of them. Noise, and they all go up together, and the whole lake
//               knows where from
//   sloughs     lie buried in the mud with their eyes out. Stand by one and the tongue has you,
//               and it pulls. An edge cuts you loose. Go by on your toes and it does not know.
//               They hunt what lives on the shore, and move along it at night (slough.ts)
//   heapers     while their dam stands the low path under it is drowned, and the water behind
//               it can be fished. Pull it down and the path is dry until they have mended it
//   under-rower walks the bed of the lake beneath the boat. Takes the keel in his hand, and it
//               stays where it is till he lets go: he tires of it, or is hurt enough, or is dead.
//               Hurt, he lets go of the boat and not of you
//   wet pony    touch it and your hand stays there, and it walks into the lake
import { healCreature } from "./creature-health";
import { notOut } from "./legendary";
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import type { ItemTemplate, MobTemplate } from "./world";
import { chance, pick, randInt } from "./rng";
import { hpLabel } from "./util";
import { allCrouched } from "./ai";
import { boat, lakeOf } from "./boat";
import { FAR_GROUND, landOf } from "./north-far";
import { CREATURE_HEAL_PER_MIN } from "./zone-data";
import { swallowedWater } from "./cough";
import { iced, icedAt } from "./lake-ice";
import * as slough from "./slough";
import { DAM, DAM_DROWNS, DUCK, DUCK_PLACES, HEAPER, LAKE_COUNTRY, LAKE_ROOMS, MUD, MUD_LIES, SLOUGH, UNDER_ROWER, WET_PONY } from "./works-life";
import { fightIn, free, kin, letGo, mind, Name, offMap, onMap, people, rush, stepNear, tellRoom, turnOn, waysOut } from "./wild-step";

const OFF = Number.MAX_SAFE_INTEGER;
const lookedAt = new WeakMap<ZoneDO, { ducks: number; dam: number }>();
const st = (z: ZoneDO) => { let s = lookedAt.get(z); if (!s) { s = { ducks: 0, dam: 0 }; lookedAt.set(z, s); } return s; };

// ---- the ducks ---------------------------------------------------------------------------------
const LOW_DUCKS = FAR_GROUND.ducks!.filter((r) => landOf(r) === "lowerlake"); // the second water's own few keep to it
const UP_AGAIN_MS = 90_000, BLUNDER_MS = 2_000;
function loudBy(z: ZoneDO, room: string, now: number): boolean {
  if (people(z, room).some((s) => now - (s.movedAt ?? 0) < BLUNDER_MS) && !allCrouched(z, room)) return true;
  return fightIn(z, room) || (z.world!.exits.get(room) ?? []).some((e) => fightIn(z, e.to_room));
}
function duckTick(z: ZoneDO, c: Creature, now: number): void {
  const s = st(z);
  if (!free(c) || now < s.ducks || !loudBy(z, c.roomId, now)) return;
  s.ducks = now + UP_AGAIN_MS;
  goUp(z, c.roomId, now);
}
export function goUp(z: ZoneDO, from: string, now: number): void {
  const raft = z.creaturesInRoom(from).filter((d) => d.templateId === DUCK && free(d));
  const quiet = (landOf(from) === "lowerlake" ? LOW_DUCKS : DUCK_PLACES).filter((r) => r !== from && z.world!.rooms?.has(r) && !icedAt(z, r) && !people(z, r).length);
  if (!raft.length || !quiet.length) return;
  const to = pick(quiet), name = z.world!.rooms.get(from)?.name.replace(/^The /, "the ") ?? "the water";
  tellRoom(z, from, "Every duck on the water goes up at once, with a noise like a sheet being torn, and goes round over your head telling everybody.", "Every duck on the water goes up at once, all round you, and they do not do it quietly.");
  for (const d of raft) rush(z, d, to, now);
  for (const s of z.sessions.values()) if (s.roomId !== from && LAKE_COUNTRY.has(s.roomId) && !z.outOfWorld(s)) z.send(s, `Ducks go up, a whole raft of them, over by ${name}. Something is there.`, "evt");
  if (LAKE_ROOMS.has(from) && !iced(z)) for (const p of kin(z, UNDER_ROWER)) if (landOf(p.roomId) === landOf(from) && !p.wild?.up && !p.wild?.has) { rush(z, p, from, now); break; } // and somebody comes along the bottom to see
}

// ---- the dam --------------------------------------------------------------------------------------
export const PULLS = 5, MEND_MS = 25 * 60_000;       // pulls to open it; one heaper's work to close it again
type Dam = { open?: boolean; pulls?: number; done?: number };
export function dam(z: ZoneDO): Dam { try { return JSON.parse(z.events?.get("dam")?.data ?? "null") ?? {}; } catch { return {}; } }
function keepDam(z: ZoneDO, d: Dam): void { z.events.set("dam", { phase: "idle", until: OFF, data: JSON.stringify(d) }); z.markSimDirty(); }
const damThere = (z: ZoneDO): boolean => z.world!.rooms?.has(DAM);
/** Read for every road an animal weighs (routes.ts), so not unpacked. */
export const damStands = (z: ZoneDO): boolean => damThere(z) && !z.events?.get("dam")?.data?.includes('"open":true');
export const drowned = (z: ZoneDO, room: string): boolean => DAM_DROWNS.has(room) && damStands(z);
export const drownedLine = (dir: string): string => `The path ${dir} goes down into the lake. You can see it going on, a good way under, with its stones all in order. It was a dry path before something built a wall across the foot of the water.`;
/** The water behind it, that is only there for as long as it stands. */
export const fishes = (z: ZoneDO, room: string): boolean => room === DAM && damThere(z) && !dam(z).open;
const pulled = new WeakMap<Session, number>();
/** `break the dam`. True when you are standing on it. */
export function breaks(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  if (s.roomId !== DAM || !/^(the )?((heaper|heapers) )?(dam|sticks?|timbers?|wall)$/.test(arg.trim())) return false;
  const d = dam(z);
  if (d.open) { z.send(s, "It is open already, and the lake is going out through it as fast as it likes."); return true; }
  if (now - (pulled.get(s) ?? 0) < 4_000) { z.send(s, "You are still getting your footing back."); return true; }
  pulled.set(s, now);
  let warned = false; // told once, however many of them there are
  for (const b of z.creaturesInRoom(DAM)) {
    if (b.templateId !== HEAPER || !free(b)) continue;
    if (warned) { b.target = s.pubkey; continue; }
    turnOn(z, b, s, "Part of the dam stands up behind you. It has arms. It has seen what you are doing.", `A heaper goes for ${s.name}.`, "Mud lets go of itself behind you, all in one piece, and stands up.");
    warned = true;
  }
  const pulls = (d.pulls ?? 0) + 1;
  z.creatureNoise(DAM);
  if (pulls < PULLS) {
    keepDam(z, { pulls });
    z.send(s, pick(["You get both hands round a butt end and lean back. It comes, a foot at a time, with mud on it.", "You drag out a trunk as thick as your leg. Water comes through behind it, and finds that it can.", "You kick a stone out of the face of it, and then the one that was holding that."]));
    z.roomFeed(DAM, `${s.name} is pulling the dam to pieces.`, s.pubkey, false);
    return true;
  }
  keepDam(z, { open: true, done: 0 });
  z.roomFeed(DAM, "The middle of the dam goes, all in one piece, slowly, and the lake goes after it. It roars down the old bed and is a long time finishing.", undefined, false, "seize big");
  z.roomSound(DAM, "Water roars {dir}, a great deal of it, and goes on.", undefined, undefined, true);
  for (const r of [DAM, ...DAM_DROWNS]) z.refreshRoomCtx(r);
  return true;
}
async function heaperTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const d = dam(z), m = mind(c);
  if (!d.open || !free(c) || !LAKE_COUNTRY.has(c.home ?? c.roomId)) return; // the ones on the moss have a bog to keep, and no dam
  if (c.roomId !== DAM) {
    if (now < (m.stepAt ?? 0)) return;
    m.stepAt = now + 8_000;
    return stepNear(z, c, DAM, now);
  }
  if (!m.until) { m.until = now; return; }
  const did = Math.min(60_000, now - m.until);
  if (did < 15_000) return;
  m.until = now;
  const done = (d.done ?? 0) + did;
  if (done < MEND_MS || [...DAM_DROWNS].some((r) => people(z, r).length)) { // never on top of anybody
    keepDam(z, { open: true, done: Math.min(done, MEND_MS) });
    if (chance(0.15)) tellRoom(z, DAM, "A heaper comes up out of the lake with a black timber under each arm, and jams them into the gap.", "Something heavy comes up out of the water, close by, and slaps at mud.");
    return;
  }
  keepDam(z, {});
  for (const b of kin(z, HEAPER)) if (b.wild && LAKE_COUNTRY.has(b.home ?? b.roomId)) b.wild.until = undefined;
  tellRoom(z, DAM, "The last of the gap is stopped with a stone, and a heaper leans on it. Behind the dam the lake begins to come up.", "The last of the running water stops. Behind the dam the lake begins to come up.");
  for (const r of [DAM, ...DAM_DROWNS]) z.refreshRoomCtx(r);
}

/** Off the map the world's own healing passes a creature by (zone.ts), so what lies under the water or in
 *  the mud heals here, at the pace everything does. */
const mended = new WeakMap<Creature, number>();
function mends(z: ZoneDO, c: Creature, now: number): void {
  const at = mended.get(c), max = z.world!.mobTemplates.get(c.templateId)?.max_hp ?? c.hp;
  mended.set(c, now);
  c.bleedTicks = 0;
  if (at !== undefined && now > at && c.hp < max) healCreature(c, max, CREATURE_HEAL_PER_MIN * (now - at) / 60_000);
}

// ---- the under-rower ------------------------------------------------------------------------------
const UP_MS = 40_000, BOARDED_MS = 3_000;
export const HOLDS_MS = 75_000, HAS_ENOUGH = 0.5;       // the keel in his hand, if nobody does anything; hurt this far, he lets go
const PROWL_MS: [number, number] = [60_000, 120_000];   // from one room of the bottom to the next
const AGAIN_MS: [number, number] = [6 * 60_000, 10 * 60_000];
const FOLLOWS = 4;                                      // he hears oars from this far, and comes along under them
export const TAKES_ODDS = 0.5;
const rowerIn = (z: ZoneDO, room: string): Creature | undefined => kin(z, UNDER_ROWER).find((c) => c.roomId === room);
/** Down on the bottom again. `until`: when he will next want a boat. */
function under(z: ZoneDO, c: Creature, line: string | undefined, dark = "Something goes down, close by, and the water shuts.", until = Date.now() + randInt(...AGAIN_MS)): void {
  offMap(z, c);
  c.wild = { stepAt: Date.now() + randInt(...PROWL_MS), until };
  if (line) tellRoom(z, c.roomId, line, dark);
  z.refreshRoomCtx(c.roomId);
}
async function rowerTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c), hurt = c.hp < (z.world!.mobTemplates.get(UNDER_ROWER)?.max_hp ?? 0) * HAS_ENOUGH;
  if (c.aloft === undefined) {
    if (!m.up || iced(z)) return under(z, c, undefined, undefined, 0); // where he lives
    if (m.has && hurt) { // the boat will go where it is rowed, with him beside it
      m.has = undefined;
      tellRoom(z, c.roomId, "The under-rower's hand comes off the boat. It bobs up an inch, and swings round. He is still there beside it.", "Something lets go of the boat, and it bobs up an inch, and swings round. Whoever it is has not gone.");
      z.refreshRoomCtx(c.roomId);
    }
    if (now >= (m.until ?? 0) || !people(z, c.roomId).length) under(z, c, "The under-rower lets go, and goes down, and the lake shuts over his face. The boat bobs up an inch.", "The lake shuts over somebody, close by. The boat bobs up an inch.");
    return;
  }
  mends(z, c, now);
  if (iced(z)) { m.has = undefined; return; }
  const here = people(z, c.roomId), afloat = boat(z, lakeOf(c.roomId)).at === c.roomId && here.length > 0;
  if (m.has) {
    if (afloat && now < (m.until ?? 0)) return;
    return under(z, c, afloat ? "The boat lifts an inch, all along, and begins to drift. Whoever it was has let go." : undefined, "The boat lifts an inch, all along, and begins to drift.");
  }
  if ((now < (m.until ?? 0) || hurt) && afloat) return;
  if (afloat && !hurt && here.some((s) => now - (s.movedAt ?? 0) >= BOARDED_MS)) return takesKeel(z, c, now, "The boat stops. It does not slow down first. There is a white hand on the edge of the lowest board, with four fingers showing, and an arm going down from it.", "The boat stops. It does not slow down first. Something knocks on the bottom of it, once.");
  if (now < (m.stepAt ?? 0)) return;
  m.stepAt = now + randInt(...PROWL_MS);
  const at = boat(z, lakeOf(c.roomId)).at;
  if (now >= (m.until ?? 0) && !hurt && LAKE_ROOMS.has(at) && at !== c.roomId && people(z, at).length && z.roomDist(c.roomId, at) <= FOLLOWS) {
    const on = waysOut(z, c.roomId).find((r) => LAKE_ROOMS.has(r) && z.roomDist(r, at) < z.roomDist(c.roomId, at));
    m.stepAt = now + 6_000; // no faster than a boat is rowed
    if (on) return rush(z, c, on, now);
  }
  const on = waysOut(z, c.roomId).filter((r) => LAKE_ROOMS.has(r));
  if (on.length) rush(z, c, pick(on), now);
}
function takesKeel(z: ZoneDO, c: Creature, now: number, seen: string, dark: string): void {
  c.wild = { has: true, until: now + HOLDS_MS };
  tellRoom(z, c.roomId, seen, dark);
  z.markSimDirty();
  z.refreshRoomCtx(c.roomId);
}
function comesUp(z: ZoneDO, c: Creature, s: Session, line: string, dark: string, now: number): void {
  c.wild = { up: true, has: true, until: now + UP_MS };
  onMap(z, c);
  mended.delete(c);
  turnOn(z, c, s, line, `${Name(z, c)} comes up out of the lake at ${s.name}.`, dark);
  z.fxPose(c.roomId, c.templateId, "hold", c.id);
}
/** A pull on the oars, with his hand on the keel. True: you are going nowhere. The second pull brings him up. */
export function keelHeld(z: ZoneDO, s: Session, to: string, now = Date.now()): boolean {
  if (!LAKE_ROOMS.has(s.roomId) || iced(z) || boat(z, lakeOf(s.roomId)).at !== s.roomId || !(z.world!.exits.get(s.roomId) ?? []).some((e) => e.to_room === to)) return false;
  const c = rowerIn(z, s.roomId);
  if (!c?.wild?.has) return false;
  if (c.wild.up) { z.send(s, "You lean on the oars. The boat does not move. He has the side of it, and he is not going anywhere.", "dmgin"); return true; }
  if (!c.wild.idx) {
    c.wild.idx = 1;
    z.send(s, "You lean on the oars, and both of them bend, and the boat stays where it is. Something has the keel.", "dmgin");
    tellRoom(z, s.roomId, `${s.name} pulls on the oars, and the boat stays where it is.`, "The oars creak, and the boat stays where it is.", s.pubkey);
    return true;
  }
  comesUp(z, c, s, "You pull again. The hand on the lowest board is joined by another, and then the under-rower comes up beside you, out of the lake to the waist, with the water running out of him, and takes hold of you instead.", "You pull again. The boat goes down hard on one side, and somebody comes up beside it, streaming.", now);
  return true;
}
/** A fish is on your line. True: it was, and it has been taken off the hook. */
export function takesCatch(z: ZoneDO, s: Session, fish: string, now = Date.now()): boolean {
  const c = rowerIn(z, s.roomId);
  if (!c || c.wild?.up || iced(z) || !chance(TAKES_ODDS)) return false;
  z.send(s, z.litFor(s) ? `${fish.replace(/^an? /, "The ")} is on the line, and coming, and then a white hand comes up beside it, takes it off the hook, quite neatly, and goes down again.` : "Something is on the line, and coming, and then it is not. The hook has been taken out of it, quite neatly. You can feel that.", "dmgin");
  if (!c.wild?.has && boat(z, lakeOf(s.roomId)).at === s.roomId) takesKeel(z, c, now, "Then the boat stops. There are four white fingers over the edge of the lowest board.", "Then the boat stops.");
  return true;
}
/** A hand in the water, or all of you. True when there was somebody there to take it. */
export async function reachesIn(z: ZoneDO, s: Session, now = Date.now()): Promise<boolean> {
  const c = LAKE_ROOMS.has(s.roomId) ? rowerIn(z, s.roomId) : undefined;
  if (!c || c.wild?.up || iced(z)) return false;
  const t = z.world!.mobTemplates.get(c.templateId)!;
  comesUp(z, c, s, "You put your hand in over the side. Another hand takes it. Then it uses it to come up by.", "You put your hand in over the side. Another hand takes it. Then it uses it to come up by.", now);
  await z.creatureFirstStrike(c, t, s);
  return true;
}

// ---- what has hold of you, and is going somewhere with it ---------------------------------------------
const IN_MS = 5_000;
type Haul = { words: string[]; goes: [string, string]; share: number; under: (dmg: number) => string; done?: (s: Session) => void; eats?: () => void };
const hauling = new WeakMap<Creature, { deep: number; at: number }>();
const held = (z: ZoneDO, c: Creature): Session | undefined => { for (const s of z.sessions.values()) if (s.seizedBy === c.id && s.roomId === c.roomId) return s; return undefined; };
/** A step further in, each few seconds; and once you are in, it costs you. */
async function haul(z: ZoneDO, c: Creature, s: Session, now: number, h: Haul): Promise<void> {
  const w = hauling.get(c);
  if (!w) { hauling.set(c, { deep: 0, at: now + IN_MS }); return; }
  if (now < w.at || c.stunned) return;
  w.at = now + IN_MS;
  if (w.deep < h.words.length) {
    z.send(s, h.words[w.deep]!, "dmgin");
    if (w.deep === 0) tellRoom(z, c.roomId, h.goes[0], h.goes[1], s.pubkey);
    w.deep++;
    return;
  }
  const dmg = Math.max(1, Math.round(s.maxHp * h.share));
  s.hp -= dmg;
  notOut(z, s);
  if (s.hp <= 0) { s.seizedBy = undefined; h.eats?.(); await z.onPlayerDeath(s, z.world!.mobTemplates.get(c.templateId)!); return; }
  z.send(s, `${h.under(dmg)} [${hpLabel(s.hp, s.maxHp)}]`, "dmgin big");
  h.done?.(s);
  z.sendStatus(s);
}

// ---- the sloughs ---------------------------------------------------------------------------------------
const STILL_MS = 6_000, SINKS_MS = 25_000, TONGUE_AGAIN_MS = 25_000;
const TONGUE: Haul = {
  words: ["The tongue shortens. You go with it, on your heels, and your heels make two long grooves.", "The mud is over your knees, and it is warm. The eyes have come up a good deal closer.", "The mud is up to your chest. In front of you the ground has opened, and it is pink inside."],
  goes: ["Something in the mud is pulling, and somebody is going with it.", "Heels drag through the mud, close by."],
  share: 0.14, under: (dmg) => `It has got you in as far as the shoulders, and it is swallowing, for ${dmg}. (cut loose, or go down)`,
};
async function sloughTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (c.aloft !== undefined) { // in the mud, with its eyes out
    const from = mended.get(c);
    mends(z, c, now);
    if (slough.hungers(z, c, from, now)) return; // starved
    if (slough.shut(z, c.roomId) || now < (m.stepAt ?? 0)) return;
    const s = allCrouched(z, c.roomId) ? undefined : people(z, c.roomId).find((p) => now - (p.movedAt ?? 0) >= STILL_MS && !p.seizedBy);
    if (!s) { if (await slough.gulps(z, c, now) || await slough.leaves(z, c, now)) mended.delete(c); return; }
    onMap(z, c);
    mended.delete(c);
    c.wild = { up: true, until: now + SINKS_MS };
    tongue(z, c, s, now);
    return slough.scatter(z, c, now);
  }
  if (!m.up) return slough.settles(z, c, now, 0); // where it lives
  const s = held(z, c);
  if (s) { m.until = now + SINKS_MS; m.stepAt = now + TONGUE_AGAIN_MS; return haul(z, c, s, now, { ...TONGUE, eats: () => slough.fed(c) }); }
  hauling.delete(c);
  const v = c.target ? z.sessions.get(c.target) : undefined;
  if (v && v.roomId === c.roomId && v.hp > 0) {
    m.until = now + SINKS_MS;
    if (now >= (m.stepAt ?? 0) && !c.stunned && !v.seizedBy && MUD.has(c.roomId)) tongue(z, c, v, now, true); // no mud, nothing to pull you into
    return;
  }
  if (await slough.drags(z, c, now)) return;
  if (now < (m.until ?? 0)) return;
  tellRoom(z, c.roomId, "The slough settles, and goes on settling, and the mud shuts over its back. After a while there are two eyes.", "Mud shuts over something, close by, slowly, and there is one big bubble.");
  slough.settles(z, c, now, STILL_MS);
}
/** One is lying here, in the mud. */
const buried = (z: ZoneDO, room: string): boolean => MUD.has(room) && kin(z, SLOUGH).some((c) => c.roomId === room && c.aloft !== undefined);
/** The one lying here, for the picture (chips.ts). */
export const inTheMud = (z: ZoneDO, room: string): Creature | undefined => MUD.has(room) && !slough.shut(z, room) ? kin(z, SLOUGH).find((c) => c.roomId === room && c.aloft !== undefined) : undefined;
function tongue(z: ZoneDO, c: Creature, s: Session, now: number, again = false): void {
  s.seizedBy = c.id;
  s.resting = false;
  mind(c).stepAt = now + TONGUE_AGAIN_MS;
  hauling.set(c, { deep: 0, at: now + IN_MS });
  const shown = (): void => z.fxPose(c.roomId, c.templateId, "hold", c.id); // after the room is sent with it up
  if (again) return turnOn(z, c, s, "The slough's mouth opens, all the way round, and the tongue comes out of it and has you by the waist. (break free: keep fighting)", `The tongue takes ${s.name} round the waist.`, "Something wet, as thick as your leg, goes round your waist, and stays there. (break free: keep fighting)"), shown();
  turnOn(z, c, s, "The mud opens in front of you like a trap door, and a tongue comes out of it as thick as your leg, goes round your waist, and stays there. (break free: keep fighting)", `A tongue comes out of the mud and takes ${s.name} round the waist.`, "The ground opens in front of you, and something wet, as thick as your leg, goes round your waist, and stays there. (break free: keep fighting)");
  shown();
}
/** Your odds of getting out of it: an edge goes through a tongue. */
export const tongueGrip = (w: ItemTemplate | undefined): number => w && w.bleed > 0 ? 4 : 0.5;

// ---- the wet pony --------------------------------------------------------------------------------------
const UNDER_SHARE = 0.16;
const WADES = [
  "The wet pony turns round, with you, and starts down toward the water. It is not in a hurry.",
  "The lake is over your knees, and it is so cold that it feels like a hand.",
  "The lake is up to your chest. The pony has not stopped. It has its ears forward.",
];
const WADES_IN = "The wet pony turns round, with you, and walks out on the lake. The ice opens in front of it without a sound, like a curtain, and it goes down in.";
/** `touch the pony`, or stroke it, or get on it. True when it was this one you meant. */
export function touches(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  const c = z.creaturesInRoom(s.roomId).find((x) => x.templateId === WET_PONY && x.hp > 0);
  if (!c || !/^((the|a) )?(small )?((wet|black) )?(pony|horse|mane|it)$/.test(arg.trim())) return false;
  if (s.seizedBy === c.id) { z.send(s, "You are touching it. That is the trouble."); return true; }
  if (held(z, c)) { z.send(s, "It has somebody already."); return true; }
  c.asleep = false;
  s.seizedBy = c.id;
  s.resting = false;
  c.target = s.pubkey;
  s.target = c.id;
  hauling.set(c, { deep: 0, at: now + IN_MS });
  z.send(s, "Its neck is as cold as a wet stone. You go to take your hand away, and your hand does not come. (break free: keep fighting)", "seize");
  tellRoom(z, s.roomId, `${s.name} puts a hand on the wet pony's neck, and leaves it there.`, "Somebody close by goes to take a step, and does not take it.", s.pubkey);
  z.refreshRoomCtx(s.roomId);
  return true;
}
async function ponyTick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const s = held(z, c);
  if (!s) {
    const w = hauling.get(c);
    if (!w) return;
    hauling.delete(c);
    if (w.deep > 1) tellRoom(z, c.roomId, "The wet pony comes up out of the lake by itself, streaming, and stands where it stood before.", "Something comes up out of the lake, close by, streaming, and stands still.");
    return;
  }
  return haul(z, c, s, now, {
    words: iced(z) ? [WADES_IN, ...WADES.slice(1)] : WADES,
    goes: [`The wet pony walks down into the lake, and ${s.name} goes with it.`, "Hooves go down into the water, close by, and somebody goes with them."],
    share: UNDER_SHARE, done: swallowedWater,
    under: (dmg) => `The lake shuts over your head. It is brown, and then it is black. The pony walks on along the bottom, for ${dmg}. (break free, or drown)`,
  });
}
/** Your odds of getting your hand back: an edge will do it, or weight. */
export const ponyGrip = (w: ItemTemplate | undefined): number => w && (w.bleed > 0 || w.stun > 0) ? 2 : 0.6;

// ---- all of them -----------------------------------------------------------------------------------------
const STAYS = new Set([SLOUGH, UNDER_ROWER, WET_PONY]);
export function holds(c: Creature): boolean { return STAYS.has(c.templateId); }
export async function tick(z: ZoneDO, c: Creature, now: number): Promise<void> {
  switch (c.templateId) {
    case DUCK: return duckTick(z, c, now);
    case SLOUGH: return sloughTick(z, c, now);
    case HEAPER: return heaperTick(z, c, now);
    case UNDER_ROWER: return rowerTick(z, c, now);
    case WET_PONY: return ponyTick(z, c, now);
  }
}
export function fell(z: ZoneDO, c: Creature): void {
  if (c.templateId === WET_PONY) letGo(z, c, "Your hand comes away. There is no mark on it.");
  else if (c.templateId === SLOUGH) letGo(z, c, "The tongue goes slack, and slides down your legs, and you step out of it.");
  else if (c.templateId === UNDER_ROWER && c.wild?.has) tellRoom(z, c.roomId, "The boat bobs up an inch, and swings round, and will go where it is rowed.", "The boat bobs up an inch, and swings round.");
}
export function lookLines(z: ZoneDO, room: string): string[] {
  if (LAKE_ROOMS.has(room)) {
    const p = rowerIn(z, room);
    if (!p || p.wild?.up) return [];
    if (iced(z)) return ["A man goes by under the ice, at a walk, a long way down, with his face turned up. He does not stop."];
    return [p.wild?.has ? "There is a white hand on the edge of the lowest board, with four fingers showing." : "Somebody is walking about on the bottom of the lake, a long way down, with his face turned up."];
  }
  if (MUD.has(room) && !slough.shut(z, room) && buried(z, room)) return [`${MUD_LIES[room] ?? "Out in the mud"} two wet round things stand up side by side, a foot apart. One of them shuts, and opens.`];
  if (!damThere(z)) return [];
  const d = dam(z);
  if (room === DAM) return d.open ? ["There is a gap torn in the middle of the dam, and the lake is pouring out by it."] : ["The lake is brim full behind the dam, brown and deep and quite still."];
  if (room === "the-mud-flats" && !d.open) return ["To the north a path goes straight down into the lake, edged with stones."];
  return [];
}
/** What the dam's own words say while it is broken. */
export function roomText(z: ZoneDO, room: string, text: string): string {
  if (room === DAM && damThere(z) && dam(z).open) return text.replace("The top is wide enough to walk on. It has been patched all along with black timbers off the bed of the lake, any way up.", "The top was wide enough to walk on, and there is a hole in the middle of it now that a cart would go through.");
  return text;
}
/** What its own words have it at (wild-places.posed): at the gap in the dam, for as long as there is
 *  one; hanging on the side of the boat; walking into the lake with somebody. */
export const posed = (z: ZoneDO, c: Creature): string | null =>
  c.templateId === HEAPER ? c.roomId === DAM && !c.target && dam(z).open ? "pat-the-dam" : null
    : c.templateId === UNDER_ROWER ? c.wild?.up && !c.target ? "hold" : null
    : c.templateId === WET_PONY && held(z, c) ? "walk" : null;
export function tell(z: ZoneDO, c: Creature): string | null {
  if (c.templateId === WET_PONY) { const s = held(z, c); return s ? `walking into the lake, with ${s.name} fast to its neck` : c.target ? null : "standing by itself with the water running out of its mane"; }
  if (c.templateId === HEAPER && dam(z).open && c.roomId === DAM && !c.target) return "packing mud into the gap with both arms";
  if (c.templateId === UNDER_ROWER) return c.target ? null : "up to his waist in the lake, with both hands on the side of the boat";
  if (c.templateId === SLOUGH) { const s = held(z, c); return s ? `up out of the mud to its elbows, with its tongue round ${s.name}` : c.wild?.to || !MUD.has(c.roomId) ? c.target ? null : "dragging itself along on its belly" : c.wild?.has && !c.target ? "up out of the mud to its elbows, swallowing" : "up out of the mud to its elbows"; }
  return null;
}
