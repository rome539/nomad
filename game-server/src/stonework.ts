// STONE AND IRON (2026-12-23; new-countries-plan.md, "What there is to do"). With a pick
// in your pack:
//   the faces    `cut stone`: a block, and it is heavy. `cut iron` at the red streaks:
//                two lumps, that melt down as scrap does. It takes a while, it tires you,
//                and everything in earshot knows where you are. A face gives out, and
//                comes back a piece at a time
//   the wall     at Southfold Gate, down in three places. Two blocks to a gap (`mend
//                wall`), and the young farmer pays whoever laid them. Each gap closed
//                keeps some of the reivers at home, and none of it stays up for ever: four
//                days of the world running with somebody on it (country.ts), and not of the calendar
// Stone for the road bridge is bridge.ts's.
import type { ZoneDO } from "./zone";
import type { CarriedItem } from "./world";
import { hasTrait } from "./world";
import type { Session } from "./zone-types";
import { SIG } from "./legendary";
import { CUT_STONE_ID, DAY_CYCLE_MS, IRONSTONE_ID, WEAPON_WEAR } from "./zone-data";
import { denTool } from "./den";
import { people } from "./wild-step";
import { isNight } from "./zone-util";
import * as country from "./country";
import * as exhaustion from "./exhaustion";
import * as farmWork from "./farm-work";
import * as settle from "./settle";
import * as unthank from "./unthank";
import { YOUNG_FARMER } from "./farm-folk";

// ---- the faces --------------------------------------------------------------------------------
type Kind = "stone" | "iron";
export const FACES: Record<string, Kind> = {
  "the-wedge-marks": "stone", "the-split-face": "stone", "the-south-face": "stone", "the-last-cutting": "stone", "the-lower-floor": "stone",
  "the-iron-seam": "iron", "the-red-streaks": "iron",
};
const GIVES: Record<Kind, { item: string; n: number; most: number; back: number }> = {
  stone: { item: CUT_STONE_ID, n: 1, most: 3, back: 60 * 60_000 },
  iron: { item: IRONSTONE_ID, n: 2, most: 2, back: 2 * 60 * 60_000 },
};
export const CUT_MS = 18_000;
const CUT_ROUNDS = 6; // what one costs you, and the pick, in rounds of a fight
type Cut = Record<string, { left: number; at: number }>; // only the faces something has been taken from
function read<T>(z: ZoneDO, key: string, none: T): T {
  try { return (JSON.parse(z.events?.get(key)?.data ?? "null") as T | null) ?? none; } catch { return none; }
}
function keep(z: ZoneDO, key: string, v: unknown): void {
  z.events.set(key, { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(v) });
  z.markSimDirty();
}
/** How much more this face will give just now. */
export function left(z: ZoneDO, room: string, now = Date.now()): number {
  const k = FACES[room], f = k && read<Cut>(z, "faces", {})[room];
  return !k ? 0 : f ? Math.min(GIVES[k].most, f.left + Math.max(0, Math.floor((now - f.at) / GIVES[k].back))) : GIVES[k].most;
}
/** One more, or one fewer. The clock on the next runs from the last to come back. */
function count(z: ZoneDO, room: string, by: number, now: number): void {
  const g = GIVES[FACES[room]!], all = read<Cut>(z, "faces", {}), was = left(z, room, now), f = all[room];
  const n = Math.min(g.most, Math.max(0, was + by));
  if (n >= g.most) delete all[room];
  else all[room] = { left: n, at: !f || was >= g.most ? now : f.at + Math.max(0, Math.floor((now - f.at) / g.back)) * g.back };
  keep(z, "faces", all);
}
const working = new WeakMap<Session, { room: string; at: number; tool: string }>();
export const died = (s: Session): void => { working.delete(s); };
const STONE = /^(some |more |a |the )?((cut |good |more )*stone|(stone )?blocks?( of (cut )?stone)?|face|iron|iron ?stone|iron seam|seam|streaks?|nodules?)?$/;
/** `cut stone`. True: there is a face here, and it was that you meant. */
export function cuts(z: ZoneDO, s: Session, arg: string, now = Date.now()): boolean {
  const k = FACES[s.roomId];
  if (!k || !STONE.test(arg.trim().toLowerCase())) return false;
  const no = (line: string): boolean => { z.send(s, line); return true; };
  if (z.inCombat(s)) return no("Not while something is trying to kill you.");
  if (working.get(s)?.room === s.roomId) return no("You are at it already.");
  if (!z.litFor(s)) return no("You cannot see where you would be hitting it.");
  const tool = denTool(z, s, "dig");
  if (!tool) return no("You have nothing that would make a mark on it. It would take a pick.");
  if (left(z, s.roomId, now) <= 0) return no(k === "stone" ? "It has been cut back to where the stone runs bad. It will be a while before there is a good edge to start at." : "The best of the red has been had out of it for now.");
  if (!z.packRoom(s, GIVES[k].item)) return no(`Your pack is full (${z.packCap(s)} slots). You would only be cutting it to look at.`);
  const quick = hasTrait(z.world!.itemTemplates.get(tool.itemId), SIG.allTools);
  working.set(s, { room: s.roomId, at: now + (quick ? CUT_MS / 2 : CUT_MS), tool: tool.rowId });
  s.resting = false;
  z.send(s, k === "stone" ? "You find the line in the stone, and set your feet, and start. It rings." : "You start on the red stone. It comes away in square bits, and the noise goes all round the quarry.");
  z.roomFeed(s.roomId, `${s.name} starts cutting ${k === "stone" ? "stone" : "at the iron"}.`, s.pubkey, false);
  heard(z, s.roomId);
  z.sendCtx(s);
  return true;
}
function heard(z: ZoneDO, room: string): void {
  z.roomSound(room, "A pick rings on stone {dir}, and again, and again.", undefined, undefined, false, { act: "metal" });
  z.creatureNoise(room);
}
async function got(z: ZoneDO, s: Session, room: string, toolRow: string, now: number): Promise<void> {
  const k = FACES[room]!, g = GIVES[k];
  if (left(z, room, now) <= 0) return z.send(s, "Somebody has had the last of it out while you were working.");
  const tool = s.items.find((c) => c.rowId === toolRow);
  if (!tool) return z.send(s, "You have nothing in your hands to cut it with.");
  count(z, room, -1, now); // the face's before it is yours, so that two at it never get the same one
  let n = 0;
  try { while (n < g.n && await z.grantItem(s, g.item)) n++; }
  finally { if (!n) count(z, room, 1, now); }
  if (!n) return z.send(s, "It comes away, and there is nowhere in your pack to put it. You leave it leaning where it was.");
  for (let i = 0; i < CUT_ROUNDS; i++) exhaustion.exert(s.exhaustion!, z.loadOf(s));
  await z.wear(s, tool, z.world!.itemTemplates.get(tool.itemId)!, WEAPON_WEAR * CUT_ROUNDS);
  z.send(s, k === "stone" ? "It parts along the line with a noise like a cough, and there is a block of cut stone, squared on four sides. You get it onto your back." : `You knock the grey off it, and keep the red. ${n > 1 ? "Two lumps" : "A lump"} of ironstone.`, "gain");
  z.roomFeed(room, k === "stone" ? `${s.name} gets a block of stone out of the face.` : `${s.name} breaks some ironstone out.`, s.pubkey, false);
  heard(z, room);
  z.sendStatus(s);
  z.refreshRoomCtx(room);
}

// ---- the wall at Southfold ---------------------------------------------------------------------
export const WALL_ROOM = "southfold-gate";
export const GAPS = 3, GAP_STONE = 2, WALL_STANDS_MS = 4 * 86_400_000, WALL_KEEPS_HOME = 0.15;
interface Wall { up: number[]; laid: number; hands: string[] } // when (country.ran) each gap was closed; the one being closed, and by whom
const FALLS_APART_MS = DAY_CYCLE_MS; // closed on one evening, they still go a night apart
const DATED = 1e12; // no world has run so long: this is a time by the calendar
const wall = (z: ZoneDO): Wall => read<Wall>(z, "farmwall", { up: [], laid: 0, hands: [] });
export const gapsLeft = (z: ZoneDO): number => GAPS - wall(z).up.length;
/** What the wall does to the odds of a raid tonight. */
export const raidMult = (z: ZoneDO): number => 1 - WALL_KEEPS_HOME * wall(z).up.length;
const mine = (s: Session): CarriedItem[] => s.items.filter((c) => c.itemId === CUT_STONE_ID && c.serial === null);
/** `mend wall`, `build wall`, `lay stone`, at the gate. True: it was that wall. */
export async function mends(z: ZoneDO, s: Session, arg: string, bare: boolean, now = Date.now()): Promise<boolean> {
  const a = arg.trim().toLowerCase();
  if (s.roomId !== WALL_ROOM || !(a ? /^(up )?(the )?(stone |farm )?(walls?|gaps?|stones?|cut stone|blocks?( of (cut )?stone)?)$/.test(a) : bare && mine(s).length)) return false;
  if (z.inCombat(s)) { z.send(s, "Not while something is trying to kill you."); return true; }
  if (!z.litFor(s)) { z.send(s, "You cannot see what you would be building."); return true; }
  const w = wall(z);
  if (w.up.length >= GAPS) { z.send(s, "It is up, all along. There is nothing here that wants doing."); return true; }
  const rows = mine(s).slice(0, GAP_STONE - w.laid);
  if (!rows.length) { z.send(s, w.laid ? "The gap wants one more good block to close it, and you have none." : "The gap wants two good cut blocks to close it, and you have none."); return true; }
  const gone = new Set(rows.map((r) => r.rowId));
  s.items = s.items.filter((c) => !gone.has(c.rowId)); // off your back and into the wall in one step (settle.ts)
  s.resting = false;
  w.laid += rows.length;
  if (!w.hands.includes(s.pubkey)) w.hands.push(s.pubkey);
  const closed = w.laid >= GAP_STONE;
  if (closed) {
    farmWork.mended(z, w.hands, now);
    w.up.push(z.country.ran);
    w.laid = 0;
    w.hands = [];
  }
  keep(z, "farmwall", w);
  z.send(s, closed ? `You walk the stone in on its corners, and knock it down level, and the gap is closed. ${w.up.length >= GAPS ? "That is the last of them. It is a wall." : `${w.up.length === 1 ? "Two more are" : "One more is"} still down.`} The young farmer will have seen.`
    : "You walk the block into the gap on its corners and knock it down level. One more would close it.", "gain");
  z.roomFeed(s.roomId, closed ? `${s.name} closes a gap in the wall.` : `${s.name} sets a block in the wall.`, s.pubkey, false);
  z.sendStatus(s);
  z.refreshRoomCtx(WALL_ROOM);
  await settle.thefts(z, s.pubkey, [...gone]);
  return true;
}
const WAS = "A gate in a stone wall that has fallen in three places. The gaps are stopped with a bedstead, a plough, and a heap of thorn. Good stone lies in a pile beside it, not nearly enough, with the moss cleaned off ready.";
const NOW = [WAS,
  "A gate in a stone wall that has fallen in two places, and been mended in a third with new grey stone. The gaps are stopped with a plough and a heap of thorn. The bedstead has been leaned up out of the way. Good stone lies in a pile beside it, not nearly enough, with the moss cleaned off ready.",
  "A gate in a stone wall that has been mended in two places with new grey stone, and is down in one. The gap is stopped with a heap of thorn. The bedstead and the plough have been leaned up out of the way. A few old stones lie beside it, with the moss cleaned off ready.",
  "A gate in a stone wall, whole from end to end, with three patches in it of new grey stone. A bedstead, a plough and a heap of thorn stand along the inside with nothing to do. The top course has been gone over with somebody's hands, and brushed."];
export const roomText = (z: ZoneDO, room: string, text: string): string => room === WALL_ROOM ? text.replace(WAS, NOW[wall(z).up.length] ?? WAS) : text;
export function lookLines(z: ZoneDO, room: string): string[] {
  if (room === WALL_ROOM) return wall(z).laid ? ["One new block has been set in the next gap, and wants another beside it."] : [];
  const k = FACES[room];
  if (!k) return [];
  const n = left(z, room);
  if (k === "iron") return [n ? "There is red stone here, loose enough that a pick would have it out." : "The red has been picked back to the grey."];
  return [n ? `${n === 1 ? "One more block" : n === 2 ? "Two blocks" : "Three blocks"} could be had out of the stone here, by somebody with a pick.` : "The stone has been cut back as far as it is good."];
}
/** The things at the gate, once they are not as they were written. */
export function look(z: ZoneDO, s: Session, arg: string): string | null {
  const n = s.roomId === WALL_ROOM ? wall(z).up.length : 0, a = arg.trim().toLowerCase().replace(/^(the|a|an) /, "");
  if (!n || !/^(walls?|gaps?|plough|bedstead|bed|stones?|patch|patches|thorns?|heap of thorn)$/.test(a)) return null;
  return n >= GAPS ? "The new stone is a different colour, and it will be for about a hundred years. The bedstead has roses trained on it, and nobody has had the heart to take them off. Somebody has gone along and pushed every stone, to see."
    : "The new stone is a different colour, and it will be for about a hundred years. The old stones that were laid out in order have been moved along to the next gap, to see if they would do there. They would not do there either.";
}

// ---- both ------------------------------------------------------------------------------------------
export async function beat(z: ZoneDO, now: number): Promise<void> {
  for (const s of z.sessions.values()) {
    const w = working.get(s);
    if (!w) continue;
    if (s.hp <= 0 || s.roomId !== w.room || z.outOfWorld(s) || z.inCombat(s)) {
      working.delete(s);
      if (s.hp > 0) z.send(s, "You leave it half cut.");
    } else if (now >= w.at) {
      working.delete(s);
      await got(z, s, w.room, w.tool, now);
    }
  }
  if (!z.events?.has("farmwall") || !z.sessions.size) return;
  const w = wall(z);
  if (w.up.some((at) => at > DATED)) { // closed before 2026-12-24, by the calendar: it stands from now
    w.up = w.up.map((at) => at > DATED ? z.country.ran : at);
    keep(z, "farmwall", w);
  }
  if (!isNight(now) || !w.up.length || z.country.ran - w.up[0]! < WALL_STANDS_MS || people(z, WALL_ROOM).length) return;
  w.up.shift();
  w.up = w.up.map((at) => Math.max(at, z.country.ran - WALL_STANDS_MS + FALLS_APART_MS));
  keep(z, "farmwall", w);
  z.roomSound(WALL_ROOM, "Stones go over in the dark, {dir}, a good many of them, and then somebody runs.", undefined, undefined, false, { act: "rubble" });
}
export function chips(z: ZoneDO, s: Session): string[] {
  const k = FACES[s.roomId];
  if (k) return !working.has(s) && left(z, s.roomId) > 0 && z.litFor(s) && denTool(z, s, "dig") ? [k === "stone" ? "cut stone" : "cut iron"] : [];
  return s.roomId === WALL_ROOM && z.litFor(s) && gapsLeft(z) > 0 && mine(s).length ? ["mend wall"] : [];
}
/** What the young farmer says of it. */
export function news(z: ZoneDO): string | null {
  const n = gapsLeft(z);
  return n === 0 ? "\"I go and lean on it,\" the young farmer says of the wall. \"I've no call to. I just go and lean on it.\""
    : n < GAPS ? "\"That's a gap less to lie awake over,\" says the young farmer. \"They like a gap. They'll have it down again, I know that. It's still a gap less.\"" : null;
}
