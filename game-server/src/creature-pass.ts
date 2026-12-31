import type { Creature } from "./zone-types";

const EMPTY: readonly Creature[] = Object.freeze([]);

// Freeze membership and insertion order before callbacks can change the map.
// Skip only an inactive prefix. Once any creature can act, even currently
// inactive followers may become eligible before their turn.
export function creaturePass(creatures: ReadonlyMap<string, Creature>, starts?: (c: Creature) => boolean): readonly Creature[] {
  let remaining = creatures.size;
  let pass: Creature[] | undefined;
  let index = 0;
  creatures.forEach(c => {
    if (!pass) {
      if (starts && !starts(c)) { remaining--; return; }
      pass = new Array<Creature>(remaining);
    }
    pass[index++] = c;
  });
  return pass ?? EMPTY;
}
