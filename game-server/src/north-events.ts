// WHAT HAPPENS IN THE NORTH (2026-12-22; new-countries-plan.md, "What happens there").
// Arcs, drawn by the same roll as every other country's (events.ts, POOL):
//
//   tollwalk    the Bridge-Holder and his two men leave the bridge, walk the road to the
//               East Bar of Unthank, take what they are owed on the way, and walk back.
//               The bridge stands empty meanwhile. His death ends it. (tollmen.march)
//   market      a day at Unthank with everybody out on the Green till dusk, and the
//               skinner buying anything. Drawn too late in a day, it is put up on the post
//               for the next one. (unthank.placeOf, trades.ts)
//   townwakes   in Goodleave the lodgers get up and go about an ordinary day, and see
//               nobody. (goodleave.ts, "an ordinary day")
//
// Three more belong to its places, and have a file each: the hunt that goes across the whole
// forest (big-hunt.ts), reivers over both walls of the farms (big-raid.ts) and the mounds open
// (open-mounds.ts). The lake freezes under long snow, whatever else is on (lake-ice.ts).
//
// The river over the low levels is no arc: it is the rain's, and lives with the bridge
// (bridge.ts).
import type { ZoneDO } from "./zone";
import type { EventState } from "./zone-types";
import { halfFrac, isDawn, isDusk, isNight } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import { NORTH_GROUND } from "./north-ground";
import { TOLL_POST, UNTHANK_ROOMS } from "./north-life";
import * as tollmen from "./tollmen";
import * as bridgeHold from "./bridge-hold";
import * as lamps from "./goodleave-lamps";
import { PARTS } from "./goodleave-parts";
import * as unthank from "./unthank";
import { AFTERMATH_MS, arc, NEVER, nextTime, over, phase, TELEGRAPH_MS } from "./arcs";
import * as bigHunt from "./big-hunt";
import * as bigRaid from "./big-raid";
import * as lakeIce from "./lake-ice";
import * as openMounds from "./open-mounds";
import * as posters from "./market-posters";
import { snowed } from "./events";

const NORTH = new Set(["north"]), HILL = new Set(["goodleave"]);
export const EAST_BAR = "the-east-bar", GREEN = "the-town-green";
export const AT_BAR_MS = 3 * 60_000;       // how long he waits there
const WALK_MAX_MS = 50 * 60_000;           // never longer than this, whoever holds him up
export const WAKES_MIN_MS = 15 * 60_000, WAKES_MAX_MS = 20 * 60_000;
// Outside the walls, where what goes on in the town above can be heard.
const UNDER_THE_WALL = [...NORTH_GROUND.wall, "the-road-under-the-wall", "the-shadowed-mile", "the-hoist-stones", "the-hanging-chain"];


export async function tick(z: ZoneDO, now: number): Promise<void> {
  await tollWalk(z, now);
  await bridgeHold.tick(z, now);
  market(z, now);
  townWakes(z, now);
  await bigHunt.tick(z, now);
  bigRaid.tick(z, now);
  openMounds.tick(z, now);
  lakeIce.tick(z, now);
}

// ---- the toll-men walk ----------------------------------------------------------------
async function tollWalk(z: ZoneDO, now: number): Promise<void> {
  const st = arc(z, "tollwalk");
  if (st.phase === "idle") {
    if (now < st.until) return;
    const h = tollmen.holder(z);
    if (!h || h.target || !tollmen.atPost(h) || bridgeHold.held(z)) { st.until = NEVER; return; } // nobody holds the bridge: nobody comes
    st.phase = "telegraph";
    st.until = now + TELEGRAPH_MS;
    z.roomFeedBands(NORTH, "Down by the river somebody is knocking iron on stone, slowly, the way you would rouse dogs.", "evt");
    return;
  }
  if (st.phase === "aftermath") { if (now >= st.until) over(st); return; }
  const h = tollmen.holder(z);
  if (!h) return over(st); // his death ends it, and says so for itself
  if (st.phase === "telegraph") {
    if (now < st.until || h.target) return;
    st.phase = "active";
    st.until = now + WALK_MAX_MS;
    st.data = "out";
    z.roomFeed(TOLL_POST, `The Bridge-Holder puts his box under his arm${tollmen.alone(z, h) ? "" : " and jerks his head at his men"}, and ${tollmen.party(z, h)} off up the road.`, undefined, false);
    z.roomFeedBands(NORTH, "The men from the bridge are out on the road, and coming west along it to collect.", "evt");
    return;
  }
  // out too long, or the world was asleep: he is back where he belongs
  if (now >= st.until && tollmen.goHome(z, h)) return back(z, st, now);
  if (st.data === "out") {
    if (!await tollmen.march(z, h, EAST_BAR, now)) return;
    st.data = "bar:" + now;
    z.roomFeed(EAST_BAR, "The Bridge-Holder takes the horn off its nail and blows it once. Something in a knotted cloth has been left ready on the bench. He weighs it in his hand, and sits down beside where it was.", undefined, false, "evt");
    z.markSimDirty();
  } else if (st.data?.startsWith("bar:")) {
    if (h.target || now - Number(st.data.slice(4)) < AT_BAR_MS) return;
    if (h.roomId === EAST_BAR && bridgeHold.walksFar(z)) { // somebody has been carrying for him
      st.data = "on";
      z.roomFeed(EAST_BAR, "The Bridge-Holder does not turn round. He puts what was on the bench in his coat, and goes on, in at the bar and up the street.", undefined, false, "evt");
      return z.markSimDirty();
    }
    st.data = "back";
    z.roomFeed(h.roomId, h.roomId === EAST_BAR ? `The Bridge-Holder hangs the horn up again, quite carefully, and ${tollmen.party(z, h)} back the way ${tollmen.alone(z, h) ? "he" : "they"} came.` : `The Bridge-Holder gets up off the edge of the Green, and ${tollmen.party(z, h)} back the way ${tollmen.alone(z, h) ? "he" : "they"} came.`, undefined, false);
    z.markSimDirty();
  } else if (st.data === "on") {
    if (!await tollmen.march(z, h, GREEN, now)) return;
    st.data = "bar:" + now;
    z.roomFeed(GREEN, "The Bridge-Holder walks out on to the Green and sits down on the grass as if somebody had asked him to. Nobody has.", undefined, false, "evt");
    z.markSimDirty();
  } else if (await tollmen.march(z, h, TOLL_POST, now)) back(z, st, now);
}
function back(z: ZoneDO, st: EventState, now: number): void {
  st.phase = "aftermath";
  st.until = now + AFTERMATH_MS;
  st.data = undefined;
  z.roomFeedBands(NORTH, "Down by the river an axe starts on a chopping block. The bridge has its men again.", "evt");
}

// ---- market day -------------------------------------------------------------------------
const morning = (now: number): boolean => !isNight(now) && halfFrac(now) < 0.5;
function market(z: ZoneDO, now: number): void {
  const st = arc(z, "market");
  switch (st.phase) {
    case "idle":
      if (st.until >= NEVER) return;
      if (now < st.until && !snowed(z, GREEN)) return posters.putUp(z);
      if (!unthank.stands(z) || snowed(z, GREEN) || phase(z, "tollwalk") !== "idle") { // nobody holds a market in the snow (2026-12-28)
        const up = st.data !== undefined;
        over(st);
        if (up) posters.takeDown(z); // no market after all
        return;
      }
      if (!morning(now)) { st.until = nextTime(now, isDawn); return; } // it is on the post for tomorrow
      st.phase = "telegraph";
      st.until = now + TELEGRAPH_MS;
      posters.putUp(z);
      feedTown(z, "Somebody is knocking trestles together on the Green, and somebody else is telling them how.");
      return;
    case "telegraph":
      if (isNight(now) || isDusk(now) || snowed(z, GREEN)) { over(st); return posters.takeDown(z); }
      if (now < st.until || isDawn(now)) return; // it opens in the full light, which is what its picture shows
      st.phase = "active";
      st.until = now + 2 * 3_600_000; // never past this day; dusk is what ends it
      st.data = String(now);           // which market it is (trades.ts)
      z.roomFeedBands(NORTH, "A handbell goes up and down in Unthank. It is market day there.", "evt");
      return;
    case "active":
      if (now < st.until && !isNight(now) && !isDusk(now) && !snowed(z, GREEN)) return;
      st.phase = "aftermath";
      st.until = now + AFTERMATH_MS;
      st.data = undefined;
      feedTown(z, "The trestles come down on the Green. What was not sold is carried home, and most of the town goes in at the alehouse door.");
      posters.takeDown(z);
      return;
    default:
      if (now >= st.until) over(st);
  }
}
function feedTown(z: ZoneDO, line: string): void { for (const r of UNTHANK_ROOMS) z.roomFeed(r, line, undefined, false, "evt"); }
/** What the Green says about it. */
export function greenLine(z: ZoneDO): string | null {
  const st = z.events.get("market");
  const paper = posters.line(z, GREEN);
  if (!paper) return null;
  if (st?.phase === "telegraph") return paper + " The trestles go up when the light is good.";
  return unthank.trading(z) ? paper + " It is market day. Trestles stand all over the grass, with eggs in straw, and cloth, and split fish, and loaves, and one cheese that nobody will come down on, and most of the town is in among them." : paper;
}

// ---- the town wakes ------------------------------------------------------------------------
function townWakes(z: ZoneDO, now: number): void {
  const st = arc(z, "townwakes");
  if (now < st.until) return;
  switch (st.phase) {
    case "idle":
      if (!z.world?.rooms.has("the-nave")) { st.until = NEVER; return; }
      if (lamps.count(z) >= PARTS.length) { st.until = now + 3_600_000; return; } // there is nobody left in it to get up
      st.phase = "telegraph";
      st.until = now + TELEGRAPH_MS;
      z.roomFeedBands(HILL, "All through the town boards are creaking, and cloth drags. Somebody coughs, somewhere, and somebody answers it with another.", "evt");
      return;
    case "telegraph":
      st.phase = "active";
      st.until = now + randInt(WAKES_MIN_MS, WAKES_MAX_MS);
      z.roomFeedBands(HILL, "Goodleave is getting up. There are bare feet on every stair, and none of them are in a hurry.", "evt");
      for (const r of UNDER_THE_WALL) z.roomFeed(r, "There are voices up behind the wall, a good many, and somebody up there is beating a mat.", undefined, false, "evt");
      return;
    case "active":
      st.phase = "aftermath";
      st.until = now + AFTERMATH_MS;
      z.roomFeedBands(HILL, "The voices stop, one after another. Wherever they have got to, they are lying down.", "evt");
      for (const r of UNDER_THE_WALL) z.roomFeed(r, "Up behind the wall it has gone quiet again.", undefined, false, "evt");
      return;
    default: over(st);
  }
}

// ---- what the rooms say of them ------------------------------------------------------------------
/** The line a room carries while one is on, or "". Goodleave hears its own under its roofs. */
export function clause(z: ZoneDO, roomId: string, region: string | undefined): string {
  if (region === "goodleave") {
    switch (phase(z, "townwakes")) {
      case "telegraph": return lamps.held(z, roomId) ? " Boards are creaking, a good way off." : " Boards are creaking, above you and below.";
      case "active": return lamps.held(z, roomId) ? " Somewhere past the light there are feet, and low voices. None of them comes in." : " The town is up. Feet go by, and low voices.";
      default: return "";
    }
  }
  if (region !== "north") return "";
  const place = bigHunt.clause(z, roomId) || bigRaid.clause(z, roomId) || openMounds.clause(z, roomId) || lakeIce.clause(z, roomId);
  if (place) return place;
  switch (phase(z, "tollwalk")) {
    case "telegraph": return " Down by the river iron is knocking on stone.";
    case "active": return " The men from the bridge are out on the road.";
    default: break;
  }
  if (!UNTHANK_ROOMS.has(roomId) || roomId === "the-town-green" || !unthank.trading(z)) return "";
  return " It is market day, and the noise of it comes from the Green.";
}
const WALK_AMBIENT = [
  "Iron comes down on stone, a long way off, and then again, in time with somebody's walking.",
  "Along the road somebody laughs at something, and nobody laughs with him.",
  "A bird goes up off the road, some way off, and then another one nearer.",
];
const MARKET_AMBIENT = [
  "Two people are arguing about a goose, and both of them are enjoying it.",
  "Somebody calls a price, and somebody else repeats it as if it were a joke.",
  "A child goes by at a run with something under its shirt.",
  "There is a smell of frying, and it follows you about.",
];
const WAKES_AMBIENT = [
  "Somebody close by says good morning, and it is said back.",
  "A mat is being beaten, slow and even, and no dust comes of it.",
  "Someone goes by humming, and stops humming, and is only feet.",
  "Water is poured from one thing into another. There is no water in it.",
  "Two voices are talking about the price of candles. You can hear every word, and they leave a space at the same place each time.",
];
export function ambient(z: ZoneDO, roomId: string, region: string | undefined): string | null {
  const by = region === "goodleave" ? lamps.ambient(z, roomId) : null;
  if (by) return by; // by lamplight (goodleave-lamps.ts)
  if (region === "goodleave") return phase(z, "townwakes") === "active" ? pick(WAKES_AMBIENT) : null;
  if (region !== "north") return null;
  if (UNTHANK_ROOMS.has(roomId) && unthank.trading(z)) return pick(MARKET_AMBIENT);
  return phase(z, "tollwalk") === "active" && chance(0.4) ? pick(WALK_AMBIENT) : null;
}
