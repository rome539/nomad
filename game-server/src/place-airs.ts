// WHAT IS HEARD A WAY OFF, EVERYWHERE (2026-12-31). Godleave had its own air, the small
// things heard off in it, and its lines heard as they are read; this is the same for the rest
// of the world. Which air a room has is decided here, by its ground. What each one sounds like
// is the page's (public.ts, PLACE_AIR). None of it is a creature: those have voices of their own.
//
//   road    a wall settling, a gate on its post, dry grass      moor    grass, a stone, a pod splitting
//   siege   the ruined ground outside the fortress              hamlet  an empty village: shutters, boards, hinges
//   farm    a gate, a bucket, wood stacked                      town    Unthank: doors, a bucket, a sign
//   wood    a branch, wood on wood, leaves                      deepwood  the same, seldom
//   marsh   what lets go of the bottom                          carr    wet trees leaning on each other
//   lake    water against wood and stone (lakeice: the ice)     shore   shingle, timber, rope
//   pool    the small waters in the hills, and no boat on any of them
//   crag    stones coming down                                  ice     ice working, snow letting go
//   quarry  chippings and chain                                 stones  one tick, or a hum, and not often
//   house   a roof over you, in any of these                    wall    the top of the fortress
//   keep, runs, drowned   its halls, the warrens under them, the deep under those
//   mine    props and grit                                      seacave the swell under the rock
import { MAP_QUARTERS } from "./detail";
import { QUARRY_MINE, voiceOf } from "./north-places";
import { UNTHANK_ROOMS } from "./north-life";

const LAND: Record<string, string> = {
  "north-moss": "marsh", "north-furze": "moor", "north-walledhill": "road", "north-fells": "crag", "north-birches": "wood",
  "north-carr": "carr", "north-tarns": "pool", "north-stones": "stones", "north-forest": "wood", "north-lake": "lake",
  "north-quarry": "quarry", "north-mine": "mine",
};
const GROUND: Record<string, string> = Object.fromEntries(Object.entries({
  marsh: "marsh marsh-carr marsh-samphire reed levels wet",
  carr: "alder wood-osier",
  moor: "heath cairn downs barrow hounds-lair goodleave-far-downs road-moor standing-stones corrie-floor common furze",
  crag: "crag boulder gully scree slab ridge corrie-rim towers glass vent mountainside grey-fells goodleave-wall",
  ice: "glacier snow",
  shore: "shell shore-road staithe ferry ferry-hard bridge causeway ford eyot works marsh-dyke sea-cave",
  hamlet: "the-dens salt-street shiel-street summer-huts",
  farm: "farmyard fields shiel-fields salt-fields",
}).flatMap(([air, list]) => list.split(" ").map((t) => [t, air])));
const DEEPWOOD = new Set(["heart", "deepwood", "sunken"]);

/** The air of a room, or "" where it has none. Godleave's and the cave's are chosen in sound.ts. */
export function airOf(roomId: string, band: string, open: boolean, terrain: string): string {
  if (band === "goodleave" || band === "cave" || !band) return "";
  if (band === "upper") return "keep";
  if (band === "warrens") return "runs";
  if (band === "deep") return "drowned";
  if (band === "sky") return "wall";
  if (QUARRY_MINE.includes(roomId) || roomId === "the-mine-gallery" || roomId === "the-camouflet" || roomId === "the-mine-mouth") return "mine";
  if (!open) return terrain === "sea-cave" ? "seacave" : /^(cave|cave-passage|under-roots)$/.test(terrain) ? "roots" : roomId === "the-kept-room" ? "stone" : "house";
  if (UNTHANK_ROOMS.has(roomId)) return "town";
  if (roomId === "the-drained-tarn") return "moor"; // dug out and let go: dry to the floor
  const land = LAND[voiceOf(roomId) ?? ""];
  if (land) return land;
  if (band === "out" || band === "gate") return terrain === "alder" ? "carr" : "siege";
  if (band === "wood") return terrain === "wet" || terrain === "wood-osier" ? "carr" : terrain === "heath" ? "moor" : DEEPWOOD.has(MAP_QUARTERS[roomId] ?? "") || terrain === "wood-holly" ? "deepwood" : "wood";
  // rock and snow are the mountain's; on a road the same words are a bank or a wall
  const air = GROUND[terrain];
  if (band === "road" && (air === "crag" || air === "ice" || air === "shore")) return "road";
  if (band === "crossing" && (!air || air === "crag" || air === "moor")) return terrain === "heath" ? "moor" : "shore";
  return air ?? (band === "mountain" ? "crag" : /^(hunting-|wood|road-oaks)/.test(terrain) ? "wood" : "road");
}
