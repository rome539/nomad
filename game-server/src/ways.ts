// THE WAYS OUT OF A ROOM, IN WORDS (2026-12-08). What a door that keeps its own hours
// looks like now (the room's description says it, and so does a look that way), and
// what is to be seen looking toward one way out from under a roof.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import type { Exit } from "./world";
import {
  DEEP_HEART, TREASURY_DOORS, tideSiltLine,
  MOON_DOOR_KEY, MOON_DOOR_OPEN, MOON_DOOR_OPEN_BLOOD, MOON_DOOR_SHUT,
  TIDE_DOOR_KEY, TIDE_DOOR_OPEN, TIDE_DOOR_SHUT, TIDE_DOOR_SILT,
  RIDDLE_DOOR_KEY, BELL_DOOR_KEY, BELL_DOOR_OPEN, BELL_DOOR_TREMBLE, BELL_DOOR_SHUT,
} from "./zone-data";
import { cap, isNight, isFullMoon, isBloodMoon } from "./zone-util";
import * as events from "./events";
import * as ai from "./ai";
import * as paths from "./paths";
import * as caveShift from "./cave-shift";
import * as bridge from "./bridge";
import * as goodleave from "./goodleave";

// THE SECRET DOORS NAME THEMSELVES (2026-08-25). A door whose state the
// room can see must be seen before you walk into it — the moon door says
// whether it stands open, the tide door whether the water holds it or the
// silt buries it (and how deep), and the riddle door whether the iron
// remembers its shape yet.
export function doorLine(z: ZoneDO, roomId: string, e: Exit): string | null {
  if (e.key_item === MOON_DOOR_KEY) {
    const openNow = isNight() && isFullMoon();
    return (openNow ? (isBloodMoon() ? MOON_DOOR_OPEN_BLOOD : MOON_DOOR_OPEN) : MOON_DOOR_SHUT).replace("{dir}", e.dir);
  }
  if (e.key_item === TIDE_DOOR_KEY) {
    // Three states, all visible: the sea over the sill, the silt holding
    // it (with the count — legibility first), or the door standing open.
    const level = events.seaLevel(z);
    return level === 0 && z.tideSilt <= 0
      ? TIDE_DOOR_OPEN.replace("{dir}", e.dir)
      : level > 0
      ? TIDE_DOOR_SHUT.replace("{dir}", e.dir)
      : TIDE_DOOR_SILT.replace("{dir}", e.dir).replace("{silt}", tideSiltLine(z.tideSilt));
  }
  if (e.key_item === RIDDLE_DOOR_KEY) {
    // A door is in a wall when the direction is a wall and in the ground when it is not.
    const where = e.dir === "down" ? "lies flat in the ground at the foot of the wall"
      : e.dir === "up" ? "is set into the rock overhead"
      : `stands in the wall to the ${e.dir}`;
    return z.openDoors.has(`${roomId}:${e.dir}`)
      ? " The black door stands open, for now. The iron will remember its shape."
      : ` A black door ${where}, and it is shut.`;
  }
  if (e.key_item === BELL_DOOR_KEY) {
    // The bell door keeps no state: the bell is the state. Three faces —
    // shut (the watch keeps the hours), trembling (the note is coming),
    // open (the ringing, and the quiet after while the note leaves).
    const p = z.events.get("bell")?.phase;
    return p === "active" || p === "aftermath" ? BELL_DOOR_OPEN : p === "telegraph" ? BELL_DOOR_TREMBLE : BELL_DOOR_SHUT;
  }
  return null;
}

/** Looking toward a way out from inside: what stands there, or null for bare wall. It
 *  says no more than walking at it would, and never what is on the other side. */
export function lookToward(z: ZoneDO, s: Session, dir: string): string | null {
  const e = (z.world!.exits.get(s.roomId) ?? []).find((x) => x.dir === dir);
  if (!e) {
    return caveShift.fallenLine(z, s.roomId, dir) ?? caveShift.slabLine(z, s.roomId, dir) ?? goodleave.tiedLine(z, s.roomId, dir)
      ?? (paths.knownPath(z, s, dir) ? `An animal path goes ${dir}, low and narrow. You have seen it used.` : null);
  }
  const holder = ai.heldExits(z, s).get(dir);
  if (holder) return `${cap(holder)} is standing in the gap ${dir}. That way is shut.`;
  const door = doorLine(z, s.roomId, e);
  if (door) return door.trim();
  if (e.key_item === goodleave.LOCK_UP_KEY) return `The iron door ${dir} is ${z.openDoors.has(`${s.roomId}:${dir}`) ? "open, with the key in it" : "locked. There is a slot in it to look through"}.`;
  if (e.key_item && !z.openDoors.has(`${s.roomId}:${dir}`)) {
    return `A black iron door bars the way ${dir}. It is shut.${e.key_item === DEEP_HEART ? " Cold pours up from under it, and it has no keyhole." : ""}`;
  }
  if (events.wayUnderWater(z, e.to_room)) return caveShift.floodShut(z, e.to_room) ? caveShift.shutLine(dir) : bridge.wathShut(z, e.to_room) ? bridge.wathLine(dir) : `The way ${dir} is under water.`;
  const king = TREASURY_DOORS.get(e.to_room);
  if (king && [...z.creatures.values()].some((c) => (z.variantBase.get(c.templateId) ?? c.templateId) === king)) return `The way ${dir} is shut fast.`;
  if (e.key_item) return `The black iron door ${dir} stands open.`;
  if ((e as { crawl?: boolean }).crawl) return `A crawl goes ${dir}, low enough that you would take it on your belly. It is open.`;
  return `There is a way out ${dir}, and it is open. What is past it you can't see from here.`;
}
