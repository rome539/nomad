// SOMEBODY IS NOT HOME, AND THERE IS FOG ON THE ROAD (rome, 2026-12-29). Once in a fog, by day,
// one of three of Unthank's own goes off out by one of the bars and does not come back. He is
// really out there: he walked it (unthank.spotOf), and stands where he lost the road until
// somebody comes. He whistles, and it is heard in the rooms round him, from the way it comes.
//
// The alewife wants him found (event-jobs.ts). Whoever stands where he is with her note has done
// it, and he goes home by himself: it was only the first ten yards he was not sure of. If the fog
// lifts first, or he has stood there long enough, he does that anyway, and the note is paper.
//
// Kept in the saved events under "latehome".
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { DAY_CYCLE_MS } from "./zone-data";
import { UNTHANK_ROOMS, BRIDGE_ROOMS } from "./north-life";
import { NORTH_GROUND } from "./north-ground";
import { cap, isNight } from "./zone-util";
import { chance, pick, randInt } from "./rng";
import * as events from "./events";
import * as eventJobs from "./event-jobs";
import * as town from "./town";
import * as unthank from "./unthank";

const GREEN = "the-town-green", ALEWIFE = "the-alewife", MIN = 60_000;
const BARS: Record<string, string> = { "the-west-bar": "the west bar", "the-east-bar": "the east bar" };
const OUT_MIN = 3, OUT_MAX = 8;                       // rooms past the bar
const ODDS = 0.7, SOON: [number, number] = [2 * MIN, 8 * MIN]; // not every fog, and not the moment it is down
const DAYLIGHT_MS = 45 * MIN, STANDS_MS = 90 * MIN;   // enough of the day to be looked for in, and how long he will wait
const WHISTLE: [number, number] = [45_000, 80_000];

export const LATE: Record<string, { name: string; found: string; waits: string[]; home: string }> = {
  "the-old-drover": { name: "the old drover",
    found: "\"There you are,\" says the old drover, as if it had been you that was lost. He puts a hand on your arm to see which way you are facing, and turns himself to match. \"That's all I wanted. I can count it from here.\"",
    waits: ["\"Sixty years on this road,\" says the old drover, \"and it's gone and moved.\"", "\"Stand still in it,\" the old drover says. \"That's the rule. It's the walking about that kills you.\""],
    home: "\"I've got it now,\" says the old drover. He is counting under his breath, one to a step." },
  "the-carter": { name: "the carter",
    found: "\"Is that a person?\" says the carter. He comes up close and has a look. \"It is! Which way did you come from? No, don't tell me, point.\" You point. \"I'd have gone the other way,\" he says, quite pleased.",
    waits: ["\"I've been past that stone twice,\" says the carter. \"Or there's two of it.\"", "\"I came out to look at the road,\" the carter says. \"I've not seen it yet.\""],
    home: "\"Straight on,\" says the carter, \"and don't think about it. That's where I went wrong, I thought about it.\"" },
  "the-skinner": { name: "the skinner",
    found: "The skinner has a knife out. He looks at you for some time, and then puts it away. \"You breathe like a person,\" he says. \"I wasn't sure about the last one.\" He looks along the way you came, and nods.",
    waits: ["\"Something went by,\" says the skinner. \"It stopped when I stopped.\"", "\"I had a wire down here somewhere,\" the skinner says. \"I'd sooner not find it with my foot.\""],
    home: "\"I know that stone,\" says the skinner. \"I know where I am.\" He does not look behind him." },
};
interface Late { who?: string; room?: string; bar?: string; at: number; found?: boolean; over?: boolean; from?: number } // from: when he sets out, before he has; over: that is all for this fog
const read = (z: ZoneDO): Late | null => { try { return JSON.parse(z.events?.get("latehome")?.data ?? "null") as Late | null; } catch { return null; } };
function keep(z: ZoneDO, v: Late | null): void {
  if (v) z.events.set("latehome", { phase: "idle", until: Number.MAX_SAFE_INTEGER, data: JSON.stringify(v) }); else z.events.delete("latehome");
  z.markSimDirty();
}
const fogOn = (z: ZoneDO): boolean => events.wxPhase(z, "fog", GREEN) === "active";
const ROAD = new Set(NORTH_GROUND.road);
/** The places along the road, a way out past each bar and this side of the river. */
function places(z: ZoneDO): { room: string; bar: string }[] {
  const out: { room: string; bar: string }[] = [], had = new Set<string>(BRIDGE_ROOMS);
  let edge = Object.keys(BARS).filter((b) => z.world!.rooms.has(b)).map((b) => ({ room: b, bar: b }));
  for (const e of edge) had.add(e.room);
  for (let d = 1; d <= OUT_MAX; d++) {
    const next: typeof edge = [];
    for (const at of edge) for (const e of z.world!.exits.get(at.room) ?? []) {
      if (e.key_item || had.has(e.to_room) || !ROAD.has(e.to_room) || UNTHANK_ROOMS.has(e.to_room)) continue;
      had.add(e.to_room);
      next.push({ room: e.to_room, bar: at.bar });
    }
    if (d >= OUT_MIN) out.push(...next);
    edge = next;
  }
  return out;
}
/** Where one of them is stood, lost, and what at. None: he is about his day. */
export function spot(z: ZoneDO, id: string): { room: string; words: string } | null {
  if (!LATE[id]) return null; // asked for everybody in the town, on every beat
  const l = read(z);
  return l && l.who === id && !l.found && !l.over && l.room ? { room: l.room, words: "standing quite still in the fog, whistling two notes and listening after them" } : null;
}
/** Which way one of them went, if he is out in the fog and has not come back: it is all anybody has to say of him. */
export function missing(z: ZoneDO, id: string): string | null {
  const l = LATE[id] ? read(z) : null;
  return l && l.who === id && !l.found && !l.over && l.bar ? BARS[l.bar] ?? null : null;
}
/** What he says, out there, and on his way in. */
export function says(z: ZoneDO, id: string, room: string): string | null {
  if (!LATE[id] || UNTHANK_ROOMS.has(room)) return null;
  const l = read(z);
  return !l || l.who !== id || l.over ? null : l.found ? LATE[id]!.home : pick(LATE[id]!.waits);
}
/** The one who is wanted, once he has got where he is lost. */
export function wanted(z: ZoneDO, now: number): { who: string; say: string } | null {
  const l = read(z);
  if (!l?.who || l.found || l.over || unthank.whereIs(z, l.who, now) !== l.room) return null;
  return { who: l.who, say: `${cap(LATE[l.who]!.name)} went out by ${BARS[l.bar!]} and has not come in, and there is fog on the road. She wants him found.` };
}
/** Notes for him that nobody can be paid on now. `but`: the one who did it. */
function close(z: ZoneDO, who: string, line: string, but?: string): void {
  for (const [id, t] of z.jobsTaken) if (t.job.ev === "late" && t.job.who === who && !t.done && id !== but) eventJobs.lapse(z, id, t, line);
}
const whistled = new WeakMap<ZoneDO, number>();
export function tick(z: ZoneDO, now: number): void {
  if (!unthank.stands(z)) return;
  const l = read(z);
  if (!fogOn(z)) {
    if (!l) return;
    if (l.who && !l.found && !l.over) close(z, l.who, `The fog is off the road, and ${LATE[l.who]!.name} will have walked in by himself. The alewife's note is only paper now.`);
    return keep(z, null);
  }
  if (!l) return keep(z, chance(ODDS) ? { at: now, from: now + randInt(...SOON) } : { at: now, over: true });
  if (l.over) return;
  if (!l.who) {
    if (now < l.from!) return;
    const day = !isNight(now) && DAY_CYCLE_MS / 2 - (now % DAY_CYCLE_MS) > DAYLIGHT_MS;
    const men = Object.keys(LATE).filter((id) => town.lives(z, id) && unthank.whereIs(z, id, now)), to = places(z);
    if (!day || !men.length || !to.length || unthank.shut(z, now) || !unthank.whereIs(z, ALEWIFE, now)) return; // later on in the fog, if it holds
    const at = pick(to);
    return keep(z, { who: pick(men), room: at.room, bar: at.bar, at: now });
  }
  const him = LATE[l.who]!;
  if (l.found) { if (UNTHANK_ROOMS.has(unthank.whereIs(z, l.who, now) ?? GREEN)) keep(z, { at: now, over: true }); return; } // in
  if (now - l.at > STANDS_MS || !town.lives(z, l.who)) {
    close(z, l.who, `${cap(him.name)} will have found his own way in by now. The alewife's note is only paper now.`);
    return keep(z, { ...l, found: true });
  }
  if (unthank.whereIs(z, l.who, now) !== l.room) return; // still on his way out
  for (const s of z.sessions.values()) if (s.roomId === l.room && s.hp > 0 && !z.outOfWorld(s) && finds(z, s, l)) return;
  if (now < (whistled.get(z) ?? 0)) return;
  whistled.set(z, now + randInt(...WHISTLE));
  z.roomSound(l.room!, "Somebody whistles in the fog, {dir}: two notes, and then a wait.", undefined, undefined, false, { act: "whistle" });
}
/** Somebody with her note has come to where he is. */
function finds(z: ZoneDO, s: Session, l: Late): boolean {
  const note = s.items.find((c) => { const t = c.journalId ? z.jobsTaken.get(c.journalId) : undefined; return !!t && t.job.ev === "late" && t.job.who === l.who && !t.settling; });
  if (!note) return false;
  z.jobsTaken.get(note.journalId!)!.done = true;
  unthank.saysTo(z, s, LATE[l.who!]!.found);
  unthank.speak(z, l.who!, s);
  z.send(s, "He will do now. Take the note to the alewife.", "gain");
  close(z, l.who!, `Somebody else has found ${LATE[l.who!]!.name}, and he is on his way in. The alewife's note is only paper now.`, note.journalId!);
  keep(z, { ...l, found: true });
  z.sendCtx(s);
  return true;
}
