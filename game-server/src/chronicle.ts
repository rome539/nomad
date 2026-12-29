// THE WORLD REMEMBERS (rome, 2026-11-02; mig 363).
//
// What happens out there is written down where it happened. Every wanderer's
// death, every boss put down, a den raised or given up or fallen in, a
// gatehouse boarded and opened again, the fever settling and lifting: one row
// each in D1's `chronicle`, filed under the region of the room it happened in.
//
// TWO WAYS TO LEARN IT, and they are not the same thing:
//
//   • THE RECORD. Each region keeps one, at a place that was already counting
//     something before any of this (RECORDS): the muster rolls, the woodward's
//     rods, the toll board, the cairn. A close look there reads the existing
//     prose and then the newest rows under it, exactly, names and all. The
//     record never forgets; it only shows the newest few. You have to walk to
//     it, and you only learn that region's news there.
//
//   • THE KEEPER. Behind every gate, he passes on the notable rows from
//     anywhere (a boss killed, a wanderer killed by a wanderer or by a boss),
//     and he forgets as they age: the name and the place at first, then
//     half a name, then no name at all, and then nothing.
//
// Cost: one small D1 write per event, a D1 read only when somebody looks at a
// record, and the keeper reads the notable rows from memory, loaded once when
// the world wakes (load) and added to as things happen. Nothing here goes into
// the world's saved state.
import * as cutter from "./letter-cutter";
import * as doortalk from "./doortalk";
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import type { MobTemplate } from "./world";
import { ROOM_FEATURES } from "./detail";
import { chance, pick } from "./rng";
import * as townTalk from "./town-talk";
import { cap } from "./zone-util";
import { RAT_KING, WHITE_ROE, FEVER_RAT, MIGRATION_FACTOR, SUMMIT_BOSSES } from "./zone-data";

export type Kind = "slain" | "killed" | "died" | "den-raised" | "den-left" | "den-fell" | "boarded" | "opened" | "fever" | "fever-lifted" | "man-hunter" | "nest" | "bridge-up" | "bridge-down" | "place-up" | "place-down";
export interface Entry { at: number; region: string; room: string; kind: Kind; who: string; what: string; notable: boolean }

// One record to every region, keyed by the room's own region ('' is the
// fortress). `feature` is the ROOM_FEATURES key whose close look it rides
// under; `intro` is how the new writing looks on that particular thing.
// A region with no row here would keep no record: the regression test walks
// every region the map has and fails on one that is missing.
export const RECORDS: Record<string, { room: string; feature: string; intro: string }> = {
  "": { room: "the-roll-room", feature: "rolls|roll|pigeon-holes|holes|muster",
    intro: "One roll on the top shelf is new paper, its tape still white. Unrolled, in a clerk's hand you do not know:" },
  deep: { room: "the-lock-keepers-room", feature: "peg-board|pegboard|board|pegs|peg|tallies|tally",
    intro: "Past where the knotted pegs stop, new cords hang, and beside each one a line is scratched into the oak:" },
  wood: { room: "the-bounds-house", feature: "shelf|shelves|rods|hazel|bundles|tallies|tally",
    intro: "The newest bundle is not tied yet. The rods on top are fresh-cut, the notches still pale, in the same hand:" },
  // The road's is read with the milestone's own register of carved names
  // (lore.milestoneRead answers `look milestone|stone|names|marks` there first),
  // and with the close look on what that register leaves over.
  road: { room: "the-first-milestone", feature: "pillar|scratches",
    intro: "Lower on the stone, in a hand that is not any wanderer's, other lines are cut:" },
  out: { room: "the-old-road", feature: "gibbet|hill|chain|arm",
    intro: "Above the strokes, newer cuts in the post spell words:" },
  crossing: { room: "the-toll-board", feature: "toll board|board|figures|numbers",
    intro: "Under the doubled line the freehand goes on, a line to each:" },
  den: { room: "the-street-cross", feature: "cross|steps|stump|stone",
    intro: "The strokes on the bottom step have started again, and beside the newest of them, words:" },
  mountain: { room: "the-high-cairn", feature: "cairn|stones",
    intro: "Fresh stones sit on the old courses, flat ones, each scratched on its face:" },
  // The cave's is the diggers' own tally wall (2026-11-22): where their strokes
  // stop, the newer lines go on in the same rock.
  cave: { room: "the-tally-wall", feature: "tallies|tally|wall|strokes|marks|scratches",
    intro: "Past where the diggers' strokes stop, newer lines are scratched into the rock, each by a different hand:" },
  north: { room: "unthank-reeves-house", feature: "book of deaths|book|deaths|shelf",
    intro: "The last page is this season's, and the ink on it is black still:" },
  goodleave: { room: "the-vestry", feature: "register|page|pages|book|table",
    intro: "On the page that was left ruled, somebody has begun to write, small, and keeping to the lines:" },
};
const RECORD_ROOMS = new Map(Object.entries(RECORDS).map(([region, r]) => [r.room, { region, ...r }]));
export const RECORD_SHOWS = 5; // the newest this many; the rest are further down the bundle

// Creatures whose death is news though they are not bosses: each has its own
// hook beside this one in zone.ts.
export const NAMED_KILLS = new Set([RAT_KING, WHITE_ROE, FEVER_RAT]);

// How the keeper's memory goes. Exact while it is fresh, half a name for a few
// days, no name after that, and then he has stopped telling it. (A kill goes by
// its creature's own clock instead: KEEPER_SLAIN_DEFAULT_MS and slainClock.)
export const KEEPER_FRESH_MS = 6 * 3600_000;
export const KEEPER_ROUGH_MS = 3 * 86_400_000;
export const KEEPER_FORGETS_MS = 14 * 86_400_000;
export const KEEPER_NEWS_ODDS = 0.5; // when he has news you haven't heard, how often it is the news he picks
const KEEPER_KEEPS = 200;           // notable rows held in memory, newest kept
// A KILL IS NEWS ON THE CREATURE'S OWN CLOCK (rome, 2026-11-03: a boss comes
// back within hours, so a fortnight of "the old grey is dead" made no sense).
// The clock is how long it stays dead (respawn_secs x MIGRATION_FACTOR, the
// boss's fixed return: about 7 hours for the old grey, 2 for the Forgotten King,
// about 10 for the drake, on what it eats). The name is exact for the first third of it, half a name
// for the second, gone for the last; once it is back on its feet, or the clock
// has run, he stops. One piece of news per creature: only its latest kill.
// A creature that comes back by its own rules (the rat king, the fever rat:
// respawn_secs 0) takes this instead.
export const KEEPER_SLAIN_DEFAULT_MS = 6 * 3600_000;
export function slainClock(z: ZoneDO | null, what: string): number {
  for (const t of z?.world?.mobTemplates?.values() ?? []) {
    // the drake comes back on what it eats (ai.drakeDrag): twice its clock in a world as it usually is
    if (t.name === what) return (t.respawn_secs || 0) > 0 ? t.respawn_secs * MIGRATION_FACTOR * 1000 * (SUMMIT_BOSSES.has(t.id) ? 2 : 1) : KEEPER_SLAIN_DEFAULT_MS;
  }
  return KEEPER_SLAIN_DEFAULT_MS;
}
// ...and whether it is back: one of its kind standing alive in the world again.
function slainIsBack(z: ZoneDO, what: string): boolean {
  const ids = new Set<string>();
  for (const t of z.world?.mobTemplates?.values() ?? []) if (t.name === what) ids.add(t.id);
  if (!ids.size) return false;
  for (const c of z.creatures?.values() ?? []) if (ids.has(c.templateId) && c.hp > 0) return true;
  return false;
}

type News = Entry & { clock: number };
const recentOf = new WeakMap<ZoneDO, News[]>();
// Resolve each boss's lifetime once per story, using this world's templates.
function news(z: ZoneDO, e: Entry): News {
  const clock = e.kind === "slain" ? slainClock(z, e.what) : KEEPER_FORGETS_MS;
  return Object.assign(e, { clock });
}

// Readers belong to the story. Evicting a story or unloading its zone
// releases its audience, even if none of those players ever returns.
const heardBy = new WeakMap<Entry, Set<string>>();
function recent(z: ZoneDO): News[] {
  let r = recentOf.get(z);
  if (!r) { r = []; recentOf.set(z, r); }
  return r;
}

export function clearNews(z: ZoneDO): void {
  recentOf.delete(z);
}

// A quiet world may never fill the 200 slots. Stories also expire by age,
// including their audience, even when nobody asks for another story.
export function pruneExpired(z: ZoneDO, now: number): void {
  const entries = recentOf.get(z);
  if (!entries) return;
  let kept = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (now - e.at >= e.clock) {
      heardBy.delete(e);
      continue;
    }
    if (kept !== i) entries[kept] = e;
    kept++;
  }
  if (kept !== entries.length) entries.length = kept;
}

// When the world wakes: the notable rows the keeper might still be telling.
// A man-hunter's news is told only while that animal still lives.
function stillHunts(z: ZoneDO, at: number): boolean {
  for (const c of z.creatures.values()) if (c.manHunter === at && c.hp > 0) return true;
  return false;
}
export async function load(z: ZoneDO): Promise<void> {
  const now = Date.now();
  const since = now - KEEPER_FORGETS_MS;
  const rows = await z.env.DB.prepare("SELECT at, region, room_id, kind, who, what FROM chronicle WHERE notable = 1 AND at > ? ORDER BY at DESC LIMIT ?")
    .bind(since, KEEPER_KEEPS).all<{ at: number; region: string; room_id: string; kind: Kind; who: string; what: string }>()
    .catch(() => ({ results: [] as never[] }));
  recentOf.set(z, (rows.results ?? []).reverse().map((r) => news(z, {
    at: r.at, region: r.region, room: r.room_id, kind: r.kind, who: r.who, what: r.what, notable: true,
  })));
  pruneExpired(z, now);
}

function regionOfRoom(z: ZoneDO, roomId: string): string {
  return z.world?.rooms.get(roomId)?.region || "";
}

// Write it down. Never awaited by the callers (most are in the tick): the row
// goes to D1 in the background, and a failed write costs a line in a record,
// never a tick.
const TOWN_TELLS: Partial<Record<Kind, townTalk.NewsKind>> = { died: "died", killed: "killed", slain: "slain", "place-up": "up", "place-down": "down", "bridge-up": "bridge-up", "bridge-down": "bridge-down" };
export function record(z: ZoneDO, roomId: string, kind: Kind, who: string, what: string, notable: boolean, now = Date.now()): Entry {
  const e: Entry = { at: now, region: regionOfRoom(z, roomId), room: roomId, kind, who, what, notable };
  const told = e.region === "north" ? TOWN_TELLS[kind] : undefined; // and they have it to talk of in Unthank
  if (told) townTalk.hear(z, told, who, what, roomId);
  if (notable) {
    const r = recent(z);
    r.push(news(z, e));
    if (r.length > KEEPER_KEEPS) r.splice(0, r.length - KEEPER_KEEPS);
  }
  try {
    z.env.DB.prepare("INSERT INTO chronicle (at, region, room_id, kind, who, what, notable) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(e.at, e.region, e.room, e.kind, e.who, e.what, notable ? 1 : 0).run()
      .then(() => trim(z, e.region, now)).catch(() => {});
  } catch { /* no database to write to: the line is lost, the tick is not */ }
  return e;
}

// ONLY WHAT CAN BE READ IS KEPT (rome, 2026-11-03: trim it). A record shows its
// region's newest RECORD_SHOWS lines and nothing ever reads further back, so a
// row past those is kept only while the keeper might still tell it (notable,
// and younger than he forgets). Everything else goes the moment it falls off.
export function trim(z: ZoneDO, region: string, now = Date.now()): Promise<unknown> {
  return z.env.DB.prepare("DELETE FROM chronicle WHERE region = ? AND id NOT IN (SELECT id FROM chronicle WHERE region = ? ORDER BY at DESC, id DESC LIMIT ?) AND (notable = 0 OR at < ?)")
    .bind(region, region, RECORD_SHOWS, now - KEEPER_FORGETS_MS).run().catch(() => {});
}

// ---- the hooks ----

// A boss, or one of the named few, killed. Called beside ratking.fell and the
// rest, after a revenant's false fall has already returned.
export function slain(z: ZoneDO, killer: Session, tmpl: MobTemplate, roomId: string): void {
  if (!tmpl.is_boss && !NAMED_KILLS.has(tmpl.id)) return;
  record(z, roomId, "slain", killer.name, tmpl.name, true);
}

// Every wanderer's death. A wanderer's steel, or a boss, makes it news.
export function died(z: ZoneDO, victim: Session, tmpl: MobTemplate | null, slayerName?: string): void {
  cutter.owes(z, victim.name, regionOfRoom(z, victim.roomId)); // and in the north she has a name to cut
  if (slayerName) record(z, victim.roomId, "killed", victim.name, slayerName, true);
  else record(z, victim.roomId, "died", victim.name, tmpl?.name ?? "", !!tmpl?.is_boss);
}

// An animal has killed a nomad and learned to hunt people (manhunter.ts). `who`
// is the nomad it took, `what` the animal; `at` is the creature's own mark, so
// the keeper stops telling it once that animal is dead.
export function manHunter(z: ZoneDO, roomId: string, who: string, what: string, at: number): void {
  record(z, roomId, "man-hunter", who, what, true, at);
}
export function denRaised(z: ZoneDO, who: string, roomId: string): void { record(z, roomId, "den-raised", who, "", false); }
export function denLeft(z: ZoneDO, who: string, roomId: string): void { record(z, roomId, "den-left", who, "", false); }
export function denFell(z: ZoneDO, who: string, roomId: string): void { record(z, roomId, "den-fell", who, "", false); }
export function boarded(z: ZoneDO, gate: string, why = ""): void { record(z, gate, "boarded", "", why, false); } // why: what the weather did to it (works.ts)
export function opened(z: ZoneDO, gate: string, who = ""): void { record(z, gate, "opened", who, "", false); } // who: whose timber did it (works.ts)
export function fever(z: ZoneDO, roomId: string, lifted: boolean): void { record(z, roomId, lifted ? "fever-lifted" : "fever", "", "", false); }
/** A place players can change went up a step, or down one (steading.ts, town.ts): in what words, and whose doing. */
export function placeUp(z: ZoneDO, roomId: string, what: string, who = ""): void { record(z, roomId, "place-up", who, what, false); }
export function placeDown(z: ZoneDO, roomId: string, what: string): void { record(z, roomId, "place-down", "", what, false); }
/** The rats made a nest here (ratnest.ts). */
export function nest(z: ZoneDO, roomId: string): void { record(z, roomId, "nest", "", "", false); }

// ---- the record ----

function place(z: ZoneDO, roomId: string): string {
  const name = z.world?.rooms.get(roomId)?.name ?? "somewhere";
  return name.replace(/^The /, "the ");
}

export function entryLine(z: ZoneDO, e: { kind: Kind; who: string; what: string; room: string }): string {
  const at = place(z, e.room);
  switch (e.kind) {
    case "slain": return `${cap(e.what)}, killed by ${e.who} at ${at}.`;
    case "killed": return `${e.who}, killed by ${e.what} at ${at}.`;
    case "died": return e.what ? `${e.who}, dead at ${at}, to ${e.what}.` : `${e.who}, dead at ${at}.`;
    case "den-raised": return `A den raised at ${at} by ${e.who}.`;
    case "den-left": return `${e.who}'s den at ${at}, given up.`;
    case "den-fell": return `${e.who}'s den at ${at}, fallen in.`;
    case "boarded": return e.what ? `${cap(at)}, boarded for works: ${e.what}.` : `${cap(at)}, boarded for works.`;
    case "opened": return e.who ? `${cap(at)}, open again, and sooner for what ${e.who} brought.` : `${cap(at)}, open again.`;
    case "fever": return "The fever, settled on the old village.";
    case "fever-lifted": return "The fever, lifted.";
    case "man-hunter": return `${cap(e.what)}, that took ${e.who} at ${at}, hunts people now.`;
    case "nest": return `A rats' nest made at ${at}.`;
    case "bridge-up": return "The road bridge over the river, up again.";
    case "place-up": return e.who ? `${cap(e.what)}, by the work of ${e.who}.` : `${cap(e.what)}.`;
    case "place-down": return `${cap(e.what)}.`;
    case "bridge-down": return "The road bridge, taken by the river, all but the beams.";
  }
}

// What a close look at a record room's own thing adds: the region's newest
// rows, newest first. `feature` is the text the close look just answered with,
// so only that one thing (the rods, not the table) carries the record.
export async function under(z: ZoneDO, roomId: string, feature: string): Promise<string> {
  const rec = RECORD_ROOMS.get(roomId);
  if (!rec || ROOM_FEATURES[roomId]?.[rec.feature] !== feature) return "";
  return recordAt(z, roomId);
}

// The region's newest rows, for a record room, read however that room reads
// them ("" anywhere else, or while the record is empty).
export async function recordAt(z: ZoneDO, roomId: string): Promise<string> {
  const rec = RECORD_ROOMS.get(roomId);
  if (!rec) return "";
  const rows = await z.env.DB.prepare("SELECT kind, who, what, room_id FROM chronicle WHERE region = ? ORDER BY at DESC, id DESC LIMIT ?")
    .bind(rec.region, RECORD_SHOWS).all<{ kind: Kind; who: string; what: string; room_id: string }>()
    .catch(() => ({ results: [] as never[] }));
  const lines = (rows.results ?? []).map((r) => entryLine(z, { kind: r.kind, who: r.who, what: r.what, room: r.room_id }));
  return lines.length ? ` ${rec.intro} ${lines.join(" ")}` : "";
}

// ---- the keeper ----

const REGION_AT: Record<string, string> = {
  "": "in the fortress", out: "out on the waste", den: "in the old village", deep: "down in the deep",
  road: "out on the road", crossing: "out at the crossing", wood: "out in the wood", mountain: "up on the mountain",
  north: "up the north road", goodleave: "up in Goodleave",
};
// THE KEEPER KNOWS NOTHING OF THE CAVE (rome, 2026-11-27; its deaths and kills
// too, 2026-12-01): a man at a hatch above ground cannot know what happens
// below. The cave's own record, the diggers' tally wall, still keeps them.
const KEEPER_DEAF_TO = new Set(["cave"]);
function rough(name: string): string {
  return name.length <= 4 ? name : name.slice(0, Math.ceil(name.length / 2)) + "-something";
}

export function keeperLine(e: Entry, now: number, clock = KEEPER_SLAIN_DEFAULT_MS): string | null {
  const age = now - e.at;
  const span = e.kind === "slain" ? clock : KEEPER_FORGETS_MS;
  if (age >= span) return null;
  const where = REGION_AT[e.region] ?? "out there";
  const fresh = e.kind === "slain" ? age < span / 3 : age < KEEPER_FRESH_MS;
  const old = e.kind === "slain" ? age >= (span * 2) / 3 : age >= KEEPER_ROUGH_MS;
  switch (e.kind) {
    case "slain":
      return fresh ? `"${cap(e.what)} is dead," the keeper says. "${e.who} put it down, ${where}. Not long ago."`
        : old ? `"Somebody killed ${e.what} once, ${where}," the keeper says. "Nobody remembers who."`
        : `"Somebody put ${e.what} down a while back," the keeper says. "${rough(e.who)}, the name was. ${cap(where)}."`;
    case "killed":
      return fresh ? `"${e.who} is dead," the keeper says. "Not to anything with teeth. ${e.what} did it, ${where}."`
        : old ? `"Wanderers have killed wanderers ${where} before now," the keeper says, and leaves it there.`
        : `"A wanderer killed another one ${where}, a while back," the keeper says. "${rough(e.what)}, they say it was."`;
    case "died":
      if (!e.what) return null;
      return fresh ? `"${cap(e.what)} took ${e.who}," the keeper says. "${cap(where)}, not long since."`
        : old ? `"${cap(e.what)} has had people before," the keeper says. "It will have more."`
        : `"Somebody went to ${e.what} a while back," the keeper says. "${rough(e.who)}, or near enough."`;
    case "man-hunter":
      return fresh ? `"${cap(e.what)} took ${e.who} ${where}," the keeper says. "It has the taste now. It will come looking."`
        : old ? `"There is something ${where} that hunts people," the keeper says. "Give it room."`
        : `"${cap(e.what)} ${where} has a taste for us," the keeper says. "Since it took ${rough(e.who)}."`;
    default:
      return null;
  }
}

// The keeper's one line this visit may be news. Returns true if he told some.
// News from anywhere: he hears it all, he only gets it wrong as it ages. Never
// the same row twice to the same wanderer, and never their own deed or death
// told back to them.
export function keeperNews(z: ZoneDO, session: Session, now: number): boolean {
  const all = recent(z);
  const yours = (e: Entry) => e.who === session.name || e.what === session.name;
  // A kill is told only as its creature's LATEST, and only while it is still down.
  const latest = new Map<string, Entry>();
  for (const e of all) if (e.kind === "slain") latest.set(e.what, e); // oldest first, so the last one wins
  const live = (e: Entry) => e.kind === "man-hunter" ? stillHunts(z, e.at)
    : e.kind !== "slain" || (latest.get(e.what) === e && !slainIsBack(z, e.what));
  const fresh = all.filter((e) => now - e.at < e.clock && !KEEPER_DEAF_TO.has(e.region) && !heardBy.get(e)?.has(session.pubkey) && !yours(e) && live(e) && keeperLine(e, now, e.clock));
  if (!fresh.length || !chance(KEEPER_NEWS_ODDS)) return false;
  const home = doortalk.homeRegions(z, session.roomId);
  const mine = fresh.filter((x) => home.has(x.region)); // his own country's news first (6.1)
  const e = pick((mine.length ? mine : fresh).slice(-3)); // the newest few: what is being talked about
  let listeners = heardBy.get(e);
  if (!listeners) { listeners = new Set(); heardBy.set(e, listeners); }
  listeners.add(session.pubkey);
  z.send(session, keeperLine(e, now, e.clock)!, "lore");
  return true;
}
