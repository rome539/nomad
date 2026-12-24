// THE GROUND AS IT STANDS NOW, for the picture (2026-12-24). A few grounds in the north
// country change for good or for a season, and have a second set of pictures for it: the
// lake frozen from shore to shore (lake-ice.ts), and the bridge with something to cross on
// (bridge.ts). terrainOf says what a room is made of and never changes; this says which of
// its pictures it wears. Picture only: what lives there and what it sounds like keep the
// room's own ground.
import type { ZoneDO } from "./zone";
import { iced } from "./lake-ice";
import { passable } from "./bridge";

const FREEZES = new Set(["lake-shore", "lake-landing", "lake-water", "lake-island", "bare-rock"]);

/** The name of the ground to draw. */
export function groundNow(z: ZoneDO, ground: string): string {
  if (FREEZES.has(ground)) return iced(z) ? ground + "-frozen" : ground;
  // Broken while there is no way over it; built from the beams on.
  if (ground === "fallen-bridge") return passable(z) ? "mended-bridge" : ground;
  return ground;
}
/** Which of those have changed, as one number: when it moves, the picture is sent again. */
export const groundTurn = (z: ZoneDO): number => (iced(z) ? 1 : 0) + (passable(z) ? 2 : 0);
