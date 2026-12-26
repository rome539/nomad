// THE MOUNDS ARE OPEN (2026-12-23; new-countries-plan.md, "Events"). One night, now and then,
// every mound-keeper there is gets up and walks to the middle of the downs, where somebody
// once cut a cross in the turf. They stand round it. What each was buried with lies where it
// lay, with nobody beside it.
//
// Then they go home, and look for it. From there it is the ordinary business of downs.ts:
// whoever has it on them and is still on the downs will be followed.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import { isDusk, isNight } from "./zone-util";
import { DOWN_ROOMS, GRAVE_GOODS, KEEPERS } from "./places-life";
import { AFTERMATH_MS, arc, feedRooms, NEVER, nextDusk, over, phase } from "./arcs";
import { kin, mind, Name, people, stepNear, tellRoom, turnOn } from "./wild-step";

const KEEPER = new Set(KEEPERS);
export const CROSS = "the-middle-down";
export const FEWEST = 3;
export const OPEN_MS = 20 * 60_000;       // and there is a good deal of night left after it
const STEP_MS = 7_000;
const LOOKS_MS = 8_000, TURNS_MS = 16_000;  // stand among them this long, and then this long
export const open = (z: ZoneDO): boolean => phase(z, "moundsopen") === "active";
const keepers = (z: ZoneDO): Creature[] => kin(z, KEEPER).filter((c) => !!c.home && DOWN_ROOMS.has(c.home)); // and not the Standing Stones' own
const noticed = new WeakMap<ZoneDO, string>(); // who they have turned round to look at

export function tick(z: ZoneDO, now: number): void {
  const st = arc(z, "moundsopen");
  if (now < st.until) return;
  switch (st.phase) {
    case "idle":
      if (!z.world?.rooms.has(CROSS) || keepers(z).length < FEWEST) { st.until = NEVER; return; }
      if (!isDusk(now)) { st.until = nextDusk(now); return; }
      st.phase = "telegraph";
      st.until = now + 60_000;
      feedRooms(z, DOWN_ROOMS, "Every pony on the downs has stopped eating. Earth is moving somewhere, a little at a time, in more than one place.");
      return;
    case "telegraph":
      if (!isNight(now)) return;
      st.phase = "active";
      st.until = now + OPEN_MS;
      feedRooms(z, DOWN_ROOMS, "The mounds are open. All over the downs there is somebody on his feet who has not been for a very long time, and they are all walking the same way.");
      for (const r of Object.keys(GRAVE_GOODS)) z.refreshRoomCtx(r);
      return;
    case "active":
      st.phase = "aftermath";
      st.until = now + AFTERMATH_MS;
      noticed.delete(z);
      feedRooms(z, DOWN_ROOMS, "Out in the middle of the downs they have let their hands fall. They are going home.");
      for (const r of [CROSS, ...Object.keys(GRAVE_GOODS)]) z.refreshRoomCtx(r);
      return;
    default: over(st);
  }
}
/** Is this one theirs tonight: walking to the cross, or standing round it. */
export const takes = (z: ZoneDO, c: Creature): boolean => open(z) && !c.wild?.has;
export async function walks(z: ZoneDO, c: Creature, now: number): Promise<void> {
  const m = mind(c);
  if (c.target || c.stunned || c.heldBy) return;
  if (!m.up) {
    m.up = true;
    m.stepAt = now + STEP_MS;
    tellRoom(z, c.roomId, `${Name(z, c)} gets up on one knee. Earth runs off him. He puts his hand flat for a moment on the thing beside him, and stands, and leaves it there.`, "Earth runs off something, close by, as it gets up. Then it walks out past you.");
    z.refreshRoomCtx(c.roomId);
    z.fxPose(c.roomId, c.templateId, "rise", c.id);
    return;
  }
  if (c.roomId !== CROSS) {
    if (now < (m.stepAt ?? 0)) return;
    m.stepAt = now + STEP_MS;
    await stepNear(z, c, CROSS, now);
    if (c.roomId === CROSS) tellRoom(z, CROSS, `${Name(z, c)} walks up to the cross in the turf and stands at the edge of it, looking in.`, "Somebody walks up out of the dark, close by, and stops.");
    return;
  }
  const ring = z.creaturesInRoom(CROSS).filter((x) => KEEPER.has(x.templateId));
  if (ring[0] !== c || ring.length < 2 || ring.some((x) => x.target)) return; // the first of them sees for all of them; and one at a time
  const s = people(z, CROSS).find((p) => now - (p.movedAt ?? 0) >= LOOKS_MS);
  if (!s) { noticed.delete(z); return; }
  if (noticed.get(z) !== s.pubkey) {
    noticed.set(z, s.pubkey);
    return tellRoom(z, CROSS, "They have all turned round. Not one of them has moved his feet. They are looking at you, and they are leaving room for you to go.", "There is a rustle, all round you, of several people turning over the place where they stand.");
  }
  if (now - (s.movedAt ?? 0) < TURNS_MS) return;
  noticed.delete(z);
  turnOn(z, c, s, `${Name(z, c)} steps out of the ring.`, `${Name(z, c)} steps out of the ring, toward ${s.name}.`, "One of them takes a step, and it is toward you.");
}
export const tell = (z: ZoneDO, c: Creature): string | null => !open(z) || c.target || c.wild?.has ? null
  : c.roomId === CROSS ? "standing at the edge of the cross with his hands at his sides, looking at the middle of it" : c.wild?.up ? "walking, with his hands at his sides, not looking about him" : null;
export function lookLines(z: ZoneDO, room: string): string[] {
  if (!open(z) || !GRAVE_GOODS[room]) return [];
  return z.creaturesInRoom(room).some((c) => KEEPER.has(c.templateId)) ? [] : [`The mound is open, and nobody is in it.${(z.ground.get(room) ?? []).includes(GRAVE_GOODS[room]!) ? " What he was lying beside is lying there still." : ""}`];
}
export function clause(z: ZoneDO, room: string): string {
  if (!DOWN_ROOMS.has(room)) return "";
  const p = phase(z, "moundsopen");
  return p === "telegraph" ? " Earth is moving somewhere, a little at a time." : p === "active" ? " The mounds are open." : "";
}
