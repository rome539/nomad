// WHAT A FARMER SEES FROM THE DOOR (rome, 2026-12-29). A nest of rats stood in the pear trees with the
// farmer a field away, asking for pears. Each of the four knows their own ground now, and what is on it
// that should not be: rats grown thick, a nest, an animal that would go for a man, or the dead walking.
// They speak of it, and it is work like any other: a note, and paid when it is brought back.
//
// These are not a day's work, as the crop and the pigs are: a note for one lasts as long as any note.
// The foxes, badgers and buzzards that live on the farms are let be. They are what eats the rats.
import type { ZoneDO } from "./zone";
import type { Creature } from "./zone-types";
import type { World } from "./world";
import { FARM_KEPT, FARM_ROOMS, REIVER, STRAW_MAN } from "./works-life";
import { AGGRESSIVE, HOLLOW, JOB_THIN_TOO, SMALL_HUNTERS, STARVE_HUNTERS } from "./zone-data";
import { RATS } from "./north-rats";
import { BROOD_RAT, NEST_RATS } from "./ratnest";
import { STEADS } from "./steading";
import { pick } from "./rng";
import * as rising from "./rising";

export type Trouble = "rats" | "nest" | "beast";
export const TROUBLES: ReadonlySet<string> = new Set<Trouble>(["rats", "nest", "beast"]);
/** So many more than a farm is written for, and they are thick on it. */
const OVER = 3;
const LEAST = 4, MOST = 6; // how many a farmer asks for

// WHOSE GROUND IS WHOSE: the farm whose house is the shortest walk off. Worked out once for a world.
interface Ground { of: Map<string, string>; rooms: Map<string, string[]>; rats: Map<string, number> }
const grounds = new WeakMap<World, Ground>();
function ground(z: ZoneDO): Ground {
  const w = z.world!, had = grounds.get(w);
  if (had) return had;
  const of = new Map(STEADS.filter((s) => w.rooms.has(s.house)).map((s): [string, string] => [s.house, s.by]));
  for (const [room, by] of of) for (const e of w.exits?.get(room) ?? []) if (FARM_ROOMS.has(e.to_room) && !of.has(e.to_room)) of.set(e.to_room, by); // all four outward at once
  const rooms = new Map<string, string[]>(), rats = new Map<string, number>();
  for (const [room, by] of of) { const l = rooms.get(by); if (l) l.push(room); else rooms.set(by, [room]); }
  for (const s of w.mobSpawns ?? []) { const by = of.get(s.room_id); if (by && s.template_id === "rat") rats.set(by, (rats.get(by) ?? 0) + 1); }
  const out = { of, rooms, rats };
  grounds.set(w, out);
  return out;
}
/** The farmer whose ground this is. */
export const groundOf = (z: ZoneDO, room: string): string | undefined => ground(z).of.get(room);
function living(z: ZoneDO, by: string): Creature[] {
  if (z.activity) z.activity.farmScans++;
  return (ground(z).rooms.get(by) ?? []).flatMap((r) => z.creaturesInRoom(r).filter((c) => c.hp > 0 && c.aloft === undefined));
}
/** An animal a farmer would want put down for being there at all, or one of the dead. */
export function unwelcome(c: Creature): boolean {
  const t = c.templateId;
  if (c.manHunter) return true;
  if (FARM_KEPT.has(t) || RATS.has(t) || t === REIVER || t === STRAW_MAN) return false; // the men and the straw are farms.ts's
  return HOLLOW.has(t) || JOB_THIN_TOO.has(t) || (STARVE_HUNTERS.has(t) && !SMALL_HUNTERS.has(t)) || (t === "old-boar" && AGGRESSIVE.has(t));
}
/** "the Pear Trees", in the middle of a sentence. */
const place = (z: ZoneDO, room: string): string => (z.world!.rooms.get(room)?.name ?? "the fields").replace(/^The /, "the ");
const nameOf = (z: ZoneDO, c: Creature): string => z.world!.mobTemplates.get(c.templateId)?.name ?? "a beast";
const the = (name: string): string => "the " + name.replace(/^(a|an|the) /i, "");

export interface Seen {
  rats?: { n: number; at: string };    // so many to put down, and where they are thickest
  nest?: { c: Creature; at: string };
  beast?: { c: Creature; name: string; at: string };
  men?: string;                        // reivers over the wall, and where
}
export function seen(z: ZoneDO, by: string): Seen {
  const out: Seen = {}, crowd = new Map<string, number>();
  let rats = 0;
  for (const c of living(z, by)) {
    if (c.templateId === BROOD_RAT) { if (!out.nest) out.nest = { c, at: place(z, c.roomId) }; }
    else if (RATS.has(c.templateId)) { rats++; crowd.set(c.roomId, (crowd.get(c.roomId) ?? 0) + 1); }
    else if (c.templateId === REIVER) { if (!c.wild?.squat) out.men ??= place(z, c.roomId); }
    else if (unwelcome(c) && (!out.beast || (!!c.manHunter && !out.beast.c.manHunter))) out.beast = { c, name: the(nameOf(z, c)), at: place(z, c.roomId) };
  }
  const [most, n] = [...crowd].reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0] as [string, number]);
  if (rats >= LEAST && (n >= NEST_RATS || rats >= Math.max(LEAST, (ground(z).rats.get(by) ?? 0) + OVER))) out.rats = { n: Math.min(MOST, Math.max(LEAST, Math.ceil(rats / 3))), at: place(z, most) };
  return out;
}
/** Is there one left on their ground to do for a note? The very one it was written for will do wherever it has got to. */
export function left(z: ZoneDO, by: string, kind: Trouble, part?: { id?: string; tmpl?: string }): number {
  if (part?.id && ((z.creatures.get(part.id)?.hp ?? 0) > 0 || rising.isFallen(z, part.id))) return 1;
  return living(z, by).filter((c) => kind === "rats" ? RATS.has(c.templateId) : kind === "nest" ? c.templateId === BROOD_RAT : c.templateId === part?.tmpl).length;
}
/** Does this body count for a note of that kind? */
export function counts(z: ZoneDO, by: string, kind: Trouble, part: { id?: string; tmpl?: string } | undefined, id: string, tmpl: string, room: string): boolean {
  if (part?.id === id) return true;
  return groundOf(z, room) === by && (kind === "rats" ? RATS.has(tmpl) : kind === "nest" ? tmpl === BROOD_RAT : !!part?.tmpl && tmpl === part.tmpl);
}
/** What they say of it, to anybody who will stand still. */
export function news(z: ZoneDO, by: string, who: string): string | null {
  const s = seen(z, by);
  if (s.men) return `"There's men over the wall," says ${who}. "By ${s.men}. Keep your voice down."`;
  if (s.beast) return s.beast.c.manHunter
    ? `"${s.beast.name[0]!.toUpperCase() + s.beast.name.slice(1)}," says ${who}. "By ${s.beast.at}, last anybody saw. It's had a man before. You can tell by how it doesn't hurry."`
    : pick([`"There's something about by ${s.beast.at}," says ${who}. "I'd say it was ${s.beast.name}. I'd sooner not go near enough to be right."`,
      `"Have you come by ${s.beast.at}?" says ${who}. "Then you'll have seen ${s.beast.name}. Or it'll have seen you."`]);
  if (s.nest) return pick([`"She's in ${s.nest.at}," says ${who}. "The mother of them all. She's as big as a bolster, and she just lies there and has more."`,
    `"You kill one and there's two," says ${who}. "It's the nest wants seeing to. It's in ${s.nest.at}. Put your ear out and you'll hear it."`]);
  if (s.rats) return pick([`"Rats," says ${who}. "I've had rats before. I've not had rats that wait for me to finish with the chair."`,
    `"I put my boot on this morning and it was let already," says ${who}. "They're worst by ${s.rats.at}. Somebody wants to go in there with a stick."`]);
  return null;
}
