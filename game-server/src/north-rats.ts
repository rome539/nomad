// THE NORTH'S RATS (2026-12-25; migration 446). Sixteen rats were thin for seven hundred
// rooms. Those of the fields, the heath, the levels and the shore draw their homes by
// chance like any animal of the north (north-life.ts). The rest live where the food is
// kept, and stay there: the barns and yards of the four farms, the quarry's sheds, the
// lakeside, the old army camp, five yards of Unthank, and Goodleave under its roof.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { NORTH_GROUND, GOODLEAVE_GROUND } from "./north-ground";
import { UNTHANK_ROOMS } from "./north-life";

type Row = { room: string; n: number };
const rows = (list: Record<string, number>): Row[] => Object.entries(list).map(([room, n]) => ({ room, n }));
export const FARM_RATS = rows({
  "the-threshing-floor": 3, "the-long-barn": 2, "the-barn-end": 2, "the-rick-yard": 2,
  "northfold-barn": 2, "nettle-barn": 2, "the-slop-trough": 2, "the-wood-stack": 1,
});
export const WORKS_RATS = rows({
  "the-tally-hut": 2, "the-dressing-shed": 2,                        // the quarry
  "the-south-landing": 2, "the-rotten-punt": 1, "the-boat-ribs": 1,  // the lakeside
  "the-cook-pits": 1, "the-supply-halt": 1,                          // the army's camp on the downs
});
export const YARD_RATS = rows({ "the-skin-yard": 2, "the-alehouse-yard": 1, "the-carters-halt": 1, "the-timber-yard": 1, "unthank-pound": 1 });
export const LEAVE_RATS = rows({
  "the-tanners-hole": 2, "the-hide-room": 2, "the-market-foot": 2, "the-sack-loft": 2,
  "the-swallows-loft": 1, "the-pigeon-loft": 1, "the-rope-loft": 1, "the-dripping-arch": 1,
});
const roomsOf = (list: Row[]): string[] => list.map((r) => r.room);

const RATS = new Set(["rat", "fleet-rat", "albino-rat", "brood-rat"]);
const LEAVE = new Set(Object.values(GOODLEAVE_GROUND).flat());
/** A home a rat keeps (zone-data tiedHome). Goodleave is no living region, so its rats keep theirs already. */
export const NORTH_LARDERS = new Set([...roomsOf(FARM_RATS), ...roomsOf(WORKS_RATS), ...roomsOf(YARD_RATS)]);
// What a rat finds to eat there: spilt corn, tallow, hide scrapings. For rats only: nothing
// grows in these rooms, and nobody else feeds or gathers in them (ai.forageGround).
const SCRAPS = new Set([...NORTH_LARDERS, ...roomsOf(LEAVE_RATS)]);
export const ratScraps = (id: string, room: string): boolean => RATS.has(id) && SCRAPS.has(room);
/** ...and how that looks, where there is no muck to nose through. */
export const ratMeal = (id: string, room: string): string | undefined =>
  ratScraps(id, room) ? "{M} noses along the edge of things, finds something, and sits up to gnaw it." : undefined;

// WHERE A NEW ONE COMES UP. Everything else walks in from a wild mouth (zone-data MOUTHS), and
// the way to these is a climb, or through a gate and somebody's kitchen. Goodleave's come up
// out of the Tanner's Hole, and Unthank's from under their own wall.
const LEAVE_HOLE = "the-tanners-hole";
export function ratHole(id: string, home: string): string | undefined {
  if (!RATS.has(id)) return undefined;
  return LEAVE.has(home) ? LEAVE_HOLE : UNTHANK_ROOMS.has(home) ? home : undefined;
}
/** Whether one of this home may be born beside a mate standing here. The town's are born at
 *  home, for some of its yards have no way in but through a house; the country's never in town. */
export function ratBornBy(id: string, home: string, mateAt: string): boolean {
  if (!RATS.has(id)) return true;
  return UNTHANK_ROOMS.has(home) ? mateAt === home : !UNTHANK_ROOMS.has(mateAt);
}

// THE WAYS ONE TAKES. No rat goes into Unthank's houses or onto its graves, whether it lives in
// the town or only passes through, and its road home is counted round them (routes.ts).
// Goodleave's stay in Goodleave, out of the Alderman's council, and off the Poor's Row, whose
// floor has not a footprint on it.
export const NO_RATS = new Set([...NORTH_GROUND.built, "unthank-churchyard", "the-named-graves"]);
const LEFT_ALONE = new Set(["the-poors-row", "the-aldermans-chair"]);
const COUNTRY = new Set(Object.values(NORTH_GROUND).flat());
export const townRat = (c: { templateId: string; home?: string }): boolean => RATS.has(c.templateId) && !!c.home && UNTHANK_ROOMS.has(c.home);
export const goesRound = (id: string, to: string): boolean => RATS.has(id) && COUNTRY.has(to);
export function ratWays<E extends { to_room: string }>(c: { templateId: string; home?: string; roomId: string }, ways: E[]): E[] {
  if (!RATS.has(c.templateId)) return ways;
  const leave = !!c.home && LEAVE.has(c.home) && LEAVE.has(c.roomId);
  const open = ways.filter((e) => leave ? LEAVE.has(e.to_room) && !LEFT_ALONE.has(e.to_room) : !NO_RATS.has(e.to_room));
  return open.length ? open : ways; // never strands
}

/** On waking: a barn or a shed with fewer rats than it is written for takes them from the ones
 *  out on the land, where there are more than there should be. They walk there. */
export function settle(z: ZoneDO): number {
  const world = z.world!, rowsAt = new Map<string, number>();
  let land = 0; // how many the open ground is written for
  for (const s of world.mobSpawns) {
    if (s.template_id !== "rat" || !COUNTRY.has(s.room_id)) continue;
    if (NORTH_LARDERS.has(s.room_id)) { if (!UNTHANK_ROOMS.has(s.room_id)) rowsAt.set(s.room_id, (rowsAt.get(s.room_id) ?? 0) + 1); } else land++;
  }
  const loose: Creature[] = [], nests = new Set<string>(), all: Creature[] = [];
  for (const c of z.creatures.values()) {
    if (!RATS.has(c.templateId) || c.hp <= 0 || !c.home) continue;
    if (c.templateId === "brood-rat") nests.add(c.home); else all.push(c);
  }
  for (const c of all) {
    if (nests.has(c.home!)) continue; // her young are hers
    const n = rowsAt.get(c.home!);
    if (n !== undefined) rowsAt.set(c.home!, n - 1);
    else if (COUNTRY.has(c.home!) && !UNTHANK_ROOMS.has(c.home!) && c.drift === undefined) loose.push(c);
  }
  let moved = 0;
  for (const [room, short] of rowsAt) for (let i = 0; i < short && loose.length > land; i++) {
    let at = 0;
    loose.forEach((c, j) => { if (z.roomDist(c.roomId, room) < z.roomDist(loose[at].roomId, room)) at = j; });
    loose.splice(at, 1)[0].home = room;
    moved++;
  }
  return moved;
}
