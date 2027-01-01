// WHERE THE NORTH'S LOOSE BOXES WALK (2027-01-01). Everywhere else a box that roams may turn up in
// any room of its country. The north is more than a thousand rooms, with a town, farms and a lake
// in it, and what is in each of these was chosen for its own ground: the hunt's chest is for the
// forest and the pay chest for the quarry. So each walks its own, and never into the water.
import { NORTH_GROUND } from "./north-ground";
import { NORTH_CAPTION_ROOMS } from "./north-names";
import { PLACES_WATER } from "./north-places";
import { DOWN_ROOMS, FOREST_ROOMS } from "./places-life";
import { QUARRY_ROOMS } from "./works-life";
import { WATER_ROOMS } from "./zone-data";

const wet = new Set<string>([...WATER_ROOMS, ...PLACES_WATER]);
const dry = (rooms: Iterable<string>): string[] => [...rooms].filter((r) => !wet.has(r));
export const BOX_GROUND: Record<string, string[]> = {
  "box-heath": dry(NORTH_GROUND.heath!),
  "box-levels": dry(NORTH_CAPTION_ROOMS.levels!),
  "box-hunt": dry(FOREST_ROOMS),
  "box-digger": dry(DOWN_ROOMS),
  "box-pay": dry(QUARRY_ROOMS),
  "box-robbers": dry(NORTH_CAPTION_ROOMS.walledhill!),
};
