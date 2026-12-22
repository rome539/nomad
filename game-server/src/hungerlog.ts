// HOW LONG THE HUNGRY GO HUNGRY (2026-12-19). A measurement; since 2026-12-22
// its stamp also kills: six hours at full hunger and the animal dies (starve.ts). The audit's step 2 (a hunter
// that never eats weakens, then dies) proposed "about six hours at full hunger"
// with nothing under it - nothing recorded how long an animal stays at full
// hunger, or how many ever do. So each animal remembers when it reached full
// hunger (fullSince, saved with it, so the night's replay keeps counting), and
// once an hour the world writes one line: per kind that has any at full hunger,
// how many are alive, how many are full, and the longest and the middle wait.
//
// Counts and kinds only (Astra's logging rule): no names, ids, rooms, players.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { HUNGER_MAX } from "./zone-data";
import * as ai from "./ai";
import { grounded } from "./flight";

export const HUNGER_LOG_MS = 60 * 60_000;

// After any bill of hunger: `before` its hunger going in, `added` what the bill
// put on before the cap at full, over from..to:
// below full, the stamp is cleared; crossing into full, the stamp is the moment
// it crossed, worked out from the bill, not the end of it (a night's replay step
// can be minutes or hours long); full going in, the stamp stands, and one never
// stamped (an older save, a birth at full) is stamped from the bill's start.
// Whatever it ate before this bill shows as `before` under full, so the wait
// starts again even if one long step ate and filled it back up.
export function markHunger(c: Creature, before: number, added: number, from: number, to: number): void {
  if (c.hunger < HUNGER_MAX) { if (c.fullSince !== undefined) c.fullSince = undefined; return; }
  if (before < HUNGER_MAX) {
    const share = added > 0 ? Math.min(1, (HUNGER_MAX - before) / added) : 1; // how far into the bill it crossed
    c.fullSince = Math.round(from + (to - from) * share);
    return;
  }
  c.fullSince ??= from;
}

const nextLog = new WeakMap<ZoneDO, number>();

// Once an hour, from the tick. Cheap: one pass over the creatures.
export function logHunger(z: ZoneDO, now: number, build: string): void {
  try {
    // On the clock's hour, whatever wakes the world in between: a wake does not
    // write a line of its own, it waits for the next hour like everything else.
    const due = nextLog.get(z);
    if (due === undefined) { nextLog.set(z, Math.ceil((now + 1) / HUNGER_LOG_MS) * HUNGER_LOG_MS); return; }
    if (now < due) return;
    nextLog.set(z, Math.floor(now / HUNGER_LOG_MS) * HUNGER_LOG_MS + HUNGER_LOG_MS);
    const alive = new Map<string, number>();
    const waits = new Map<string, number[]>();
    const whys: Record<string, Record<string, number>> = {};
    const preys: Record<string, number[]> = {};
    let hungers = 0, full = 0;
    let byRoom: Map<string, Creature[]> | undefined; // who stands where, built the first time a hunter needs it
    for (const c of z.creatures.values()) {
      if (!ai.hungers(c.templateId)) continue;
      hungers++;
      alive.set(c.templateId, (alive.get(c.templateId) ?? 0) + 1);
      if (c.fullSince === undefined) continue;
      full++;
      // ...and for a bird, why it is not up looking (flight.grounded), counted by word
      let why: string | undefined;
      try { why = grounded(z, c, now); } catch { why = undefined; } // the word is extra: it never costs the line
      if (why) { const w = (whys[c.templateId] ??= {}); w[why] = (w[why] ?? 0) + 1; }
      // ...and for a hunter, how many things it eats are alive within its reach
      let near: number | undefined;
      try { near = ai.preyInReach(z, c, byRoom ??= ai.preyByRoom(z)); } catch { near = undefined; }
      if (near !== undefined) (preys[c.templateId] ??= []).push(near);
      const list = waits.get(c.templateId) ?? [];
      list.push(Math.max(0, Math.round((now - c.fullSince) / 60_000)));
      waits.set(c.templateId, list);
    }
    // kind -> [alive, at full hunger, longest minutes at full, middle minutes at full]
    const kinds: Record<string, [number, number, number, number]> = {};
    for (const [id, list] of waits) {
      list.sort((a, b) => a - b);
      kinds[id] = [alive.get(id) ?? 0, list.length, list[list.length - 1], list[Math.floor(list.length / 2)]];
    }
    // kind -> [starving with none of its prey in reach, fewest in reach, middle, most]
    const prey: Record<string, [number, number, number, number]> = {};
    for (const [id, list] of Object.entries(preys)) {
      list.sort((a, b) => a - b);
      prey[id] = [list.filter((n) => n === 0).length, list[0], list[Math.floor(list.length / 2)], list[list.length - 1]];
    }
    console.log({ message: "NOMAD_HUNGER", build, at: now, hungers, full, kinds, grounded: whys, prey });
  } catch { /* a diagnostic never interrupts the tick */ }
}
