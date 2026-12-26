// REIVERS IN THE NIGHT (2026-12-23; new-countries-plan.md, "Events"). The ordinary raid is one
// band and one sty (farms.ts). This is two bands, one over each wall, and between them every
// sty on the farms; the first of them has fire with it as well.
//
// It is seen coming, at dusk. If it is morning, or there is nobody left of either band, and no
// pig went over the wall and no rick was burnt, then every farm pays better for two days.
import { robber } from "./north-far";
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { mintCreature } from "./ai";
import { isDusk, isNight } from "./zone-util";
import { randInt } from "./rng";
import { FARM_DOORS, FARM_ROOMS, PIG, REIVER, RICK_YARD, STIES } from "./works-life";
import { UNTHANK_ROOMS } from "./north-life";
import { AFTERMATH_MS, arc, feedRooms, NEVER, nextDusk, over, phase } from "./arcs";
import * as farms from "./farms";
import * as steading from "./steading";
import * as town from "./town";
import { kin } from "./wild-step";

const BAND = 3, OFF = Number.MAX_SAFE_INTEGER;
const COMES_MS: [number, number] = [3 * 60_000, 8 * 60_000]; // after dark, before the first are over the wall
export const GRATEFUL_MS = 48 * 3_600_000;
/** It has been seen coming, or it is here: the ordinary raid stays at home. */
export const on = (z: ZoneDO): boolean => ["telegraph", "active"].includes(phase(z, "bigraid"));
/** They were all kept off, and the farms have not forgotten it. */
export const grateful = (z: ZoneDO, now = Date.now()): boolean => now < Number(z.events?.get("farmsgrateful")?.data ?? 0);

/** The sties each band goes to: those nearer to its own wall than to the other's, half and half.
 *  Nobody goes to a farm that is burnt out, and with one left to rob they both go there. */
export function shares(z: ZoneDO): [string[], string[]] {
  const [a, b] = FARM_DOORS as [string, string];
  const all = steading.worthRobbing(z, STIES), by = (all.length ? [...all] : [...STIES]).sort((x, y) => (z.roomDist(a, x) - z.roomDist(b, x)) - (z.roomDist(a, y) - z.roomDist(b, y)));
  const near = (door: string, two: string[]): string[] => two.sort((x, y) => z.roomDist(door, x) - z.roomDist(door, y));
  const half = Math.ceil(by.length / 2), rest = by.slice(half);
  return [near(a, by.slice(0, half)), near(b, rest.length ? rest : by.slice(0, half))];
}
export function tick(z: ZoneDO, now: number): void {
  const st = arc(z, "bigraid");
  switch (st.phase) {
    case "idle":
      if (now < st.until) return;
      if (!z.world?.rooms.has(RICK_YARD) || !kin(z, PIG).some((c) => !c.wild?.gone) || steading.safe(z)) { // ...or none that they could get at
        st.until = NEVER; return; }
      if (!isDusk(now)) { st.until = nextDusk(now); return; }
      st.phase = "telegraph";
      st.until = NEVER;
      feedRooms(z, FARM_ROOMS, "Doors are being barred, one farm after another. Somebody is going along the wall with a stick, calling the pigs in by name.");
      feedRooms(z, UNTHANK_ROOMS, "Somebody has come up from the farms at a run. There are men lying in the ditch beyond the wall, on both sides, and more of them than there were last time.");
      return;
    case "telegraph":
      if (!isNight(now)) return;
      st.phase = "active";
      st.data = String(farms.ricks(z).left);
      begins(z, now);
      return;
    case "active": {
      const rick = farms.ricks(z), going = isNight(now) && [0, 1].some((b) => !farms.beaten(z, b));
      if (going || rick.fire || kin(z, REIVER).some((c) => c.aloft === undefined && !c.wild?.squat && !robber(c))) return; // not while one of them is in it still
      const lost = farms.carriedOff(z, 0) + farms.carriedOff(z, 1), burnt = rick.left < Number(st.data);
      goes(z);
      st.phase = "aftermath";
      st.until = now + AFTERMATH_MS;
      st.data = undefined;
      if (!lost && !burnt) {
        z.events.set("farmsgrateful", { phase: "idle", until: OFF, data: String(now + GRATEFUL_MS) });
        feedRooms(z, FARM_ROOMS, "Every door on the farms is open and every light is lit, and somebody is banging on a pan. They had nothing. They did not get so much as a turnip.");
        feedRooms(z, UNTHANK_ROOMS, "Down at the farms somebody is banging on a pan, and it is not for help.");
      } else {
        feedRooms(z, FARM_ROOMS, "It is quiet again. A light goes round one of the sties, slowly, and stops, and is put out.");
        town.raided(z); // the town has a long memory for these
      }
      z.markSimDirty();
      return;
    }
    default: if (now >= st.until) over(st);
  }
}
function begins(z: ZoneDO, now: number): void {
  const two = shares(z), t = z.world!.mobTemplates.get(REIVER);
  for (const band of [0, 1]) {
    const door = FARM_DOORS[band]!;
    for (const c of farms.men(z, band)) c.wild = band ? { band, extra: true } : undefined;
    for (let n = farms.men(z, band).length; t && n < BAND; n++) {
      const c: Creature = mintCreature(z, t, door, now, door, true);
      c.templateId = REIVER; // and nobody rarer
      c.hp = t.max_hp;
      c.aloft = OFF;
      c.wild = { band, extra: true };
    }
    const [sty, ...more] = two[band]!;
    farms.sends(z, band, { night: farms.nightOf(now), on: true, big: true, at: now + randInt(...COMES_MS) + band * 60_000, door, sty, more, all: two[band], lit: band > 0 });
  }
  z.noteCreaturesChanged();
  z.markSimDirty();
}
/** The ones who came for the one night are gone with it. */
function goes(z: ZoneDO): void {
  for (const c of [...z.creatures.values()]) if (c.templateId === REIVER && c.wild?.extra) z.creatures.delete(c.id);
  z.noteCreaturesChanged();
}
export function clause(z: ZoneDO, room: string): string {
  if (!FARM_ROOMS.has(room)) return "";
  const p = phase(z, "bigraid");
  return p === "telegraph" ? " Every door is being barred, and there are men beyond the wall." : p === "active" ? " There are reivers over both walls." : "";
}
