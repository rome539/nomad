import type { Creature } from "./zone-types";

// A new hit can arrive before the next regeneration check. End assist
// credit at the heal itself. Only the usual regeneration logic resets phase.
export function healCreature(c: Creature, maxHp: number, amount: number): void {
  c.hp = Math.min(maxHp, c.hp + amount);
  if (c.hp >= maxHp && c.hurtBy) c.hurtBy = undefined;
}
