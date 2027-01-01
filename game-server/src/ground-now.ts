// THE GROUND AS IT STANDS NOW, for the picture (2026-12-24). A few grounds in the north
// country change for good or for a season, and have a second set of pictures for it: the
// lake frozen from shore to shore (lake-ice.ts), the bridge with something to cross on
// (bridge.ts), Unthank's green with the market on it (north-events.ts), and Godleave lit and opened (goodleave-lamps.ts). terrainOf says what a room is made of and never changes; this says which of
// its pictures it wears. Picture only: what lives there and what it sounds like keep the
// room's own ground.
import type { ZoneDO } from "./zone";
import { iced } from "./lake-ice";
import { passable } from "./bridge";
import * as lamps from "./goodleave-lamps";
import { trading } from "./unthank";

const FREEZES = new Set(["lake-shore", "lake-landing", "lake-water", "lake-island", "bare-rock"]);

const LAMPLIT = new Set(["gate", "street", "house", "market", "church", "bell", "loft", "lock-up", "deck", "chair"].map((g) => "goodleave-" + g));

// The town from outside: its windows are lit while all ten of its lamps are.
const OUTSIDE = new Set(["goodleave-wall", "goodleave-far-road", "goodleave-far-downs"]);

/** The name of the ground to draw, in this room. */
export function groundNow(z: ZoneDO, ground: string, room = ""): string {
  if (FREEZES.has(ground)) return iced(z) ? ground + "-frozen" : ground;
  // Broken while there is no way over it; built from the beams on.
  if (ground === "fallen-bridge") return passable(z) ? "mended-bridge" : ground;
  if (ground === "unthank-green") return trading(z) ? "unthank-market" : ground;
  // Godleave's great gate with the cord cut on both sides, and a part of the town by its own lamps (goodleave-lamps.ts).
  if (ground === "goodleave-front-gate") return lamps.gateOpen(z) ? ground + "-open" : ground;
  if (LAMPLIT.has(ground)) return lamps.lit(z, room) ? ground + "-lit" : ground;
  if (OUTSIDE.has(ground)) return lamps.shines(z) ? ground + "-won" : ground;
  return ground;
}
/** Which of those have changed, as one number: when it moves, the picture is sent again. */
export const groundTurn = (z: ZoneDO): number => (iced(z) ? 1 : 0) + (passable(z) ? 2 : 0) + (trading(z) ? 4 : 0) + 8 * lamps.turn(z);
