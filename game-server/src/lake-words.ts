// WHAT THERE IS OUT ON THE LAKE TO LAND ON (2026-12-23). Its rooms borrowed the north road's
// words for the ground, which are all turf, and what was thrown from the boat landed on grass.
// What a person drops is in the bottom of the boat; everything else is on the water; and when
// the lake is frozen both are on the ice.
import { LAKE_ROOMS } from "./works-life";

let ice = false; // wild-places.ts says, every beat
export const freeze = (on: boolean): void => { ice = on; };
/** The ground here, if here is the lake. `boat`: a thing a person let go of, or the person. */
export const under = (room: string, boat = false): string | undefined =>
  !LAKE_ROOMS.has(room) ? undefined : ice ? "the ice" : boat ? "the bottom of the boat" : "the water";
export const lands = (room: string): string[] | undefined =>
  !LAKE_ROOMS.has(room) ? undefined : ice ? ["{w} cracks against the ice", "{w} skitters away across the ice"]
    : ["{w} knocks against the side of the boat and drops in the bottom of it", "{w} clatters down between the boards of the boat"];
export const metal = (room: string): string[] | undefined =>
  !LAKE_ROOMS.has(room) ? undefined : ice ? ["Metal rings on ice, {dir}."] : ["Metal knocks on the boards of a boat, {dir}."];
