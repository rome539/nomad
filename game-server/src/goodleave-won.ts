// THE LAST LAMP OF GODLEAVE (2027-01-01). Nine of them are won as they always were
// (goodleave-lamps.ts). The tenth is fought over, and what comes of it is seen and heard.
//
//   the fight   the tenth lamp takes, and every other lantern in the town goes down to a blue
//               bead. Everybody still lying under the dust gets up for that one lamp, the
//               Alderman at the head of them. They come at once, and there is no end to it but
//               theirs: put them all down and the town is won. If one of them has his hands
//               round it long enough, with nobody by to stop him, it goes out. Whoever was put
//               down stays down for a while, so the next go at it is against what is left.
//   the win     the great bell, over the whole north, and who did it. The lanterns come up a
//               part at a time from the gate to the roof, and then the windows, from outside.
//   after it    that same day some of Unthank's people walk up through the great gate, if it is
//               open, and are in the streets; by dark they are round fires in the Market, and
//               the old drover plays. People are at work in every part within the hour.
//   the prize   the Freedom of Godleave, one each, once, for everybody who lit one of the
//               lamps that are burning or stood at the last of them. It waits for whoever is away.
//
// It is kept with the lamps, in their saved row. Nothing here moves with nobody on.
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { cap, fullMoonTonight, isDusk, isNight } from "./zone-util";
import { CAMPFIRE_MS, DAY_CYCLE_MS, DROVER_TUNES, HARMONICA_TUNES } from "./zone-data";
import { ALDERMAN, CHAIR, LODGERS, TIERS } from "./goodleave-life";
import { PART, PARTS, PART_OF, type Part } from "./goodleave-parts";
import { UNTHANK_ROOMS } from "./north-life";
import { mintCreature } from "./ai";
import * as campfire from "./campfire";
import * as chronicle from "./chronicle";
import * as country from "./country";
import * as goodleave from "./goodleave";
import * as lamps from "./goodleave-lamps";
import * as settle from "./settle";
import * as unthank from "./unthank";

const MIN = 60_000;
export const FREEDOM = "the-freedom-of-godleave";
const CROWD = 8, CROWD_EACH = 4, CROWD_MOST = 24;  // who gets up for one person, for each more, and at the outside
const AT_ONCE = 3, AT_ONCE_EACH = 2, AT_ONCE_MOST = 9;
const HIM_AGAIN_MS = 24 * 60 * MIN;                // once put down at the head of them he does not lead them again in a day
const COMES_UP_MS = 4_000;                         // between one part's lanterns and the next
export const UP_THERE_MS = DAY_CYCLE_MS;           // how long Unthank's people stay: one whole day of the world's, and its night
const TUNE_MS = 3 * MIN;

/** What is kept with the lamps (goodleave-lamps.Lamps). All times are the country's clock. */
export interface Finale {
  last?: { p: string; left: number; him: boolean };  // the tenth is lit and not won: how many have still to get up, and whether he has
  under?: { n: number; until: number };              // it went out: how many were left, for as long as the rest stay down
  him?: number;                                      // when the Alderman fell at the head of them
  dim?: string[];                                    // parts whose lanterns are down to nothing just now
  won?: { at: number; by: string; keys: string[] };
  early?: true;                                      // it was won before there was a prize, and those who won it have been put down for one
}
const ran = (z: ZoneDO): number => z.country?.ran ?? 0;
const lighting = (id: string): string => `lamp:${id}:now`;
const handsNow = (z: ZoneDO, id: string): string[] => (z.country.places[lighting(id)]?.hands ?? []).map(([k]) => k);

// ---- the fight ------------------------------------------------------------------------------
/** The tenth lamp has taken. */
export function begins(z: ZoneDO, p: Part, now: number): void {
  const h = lamps.state(z), people = lamps.here(z, p).length, before = h.under && ran(z) < h.under.until ? h.under : undefined;
  lamps.takes(z, p, now);
  h.last = { p: p.id, left: before?.n ?? Math.min(CROWD_MOST, CROWD + CROWD_EACH * Math.max(0, people - 1)), him: h.him === undefined || ran(z) - h.him >= HIM_AGAIN_MS };
  h.under = undefined;
  h.coming = undefined;
  h.dim = PARTS.filter((q) => q !== p && h.lit[q.id]).map((q) => q.id);
  lamps.keep(z, now);
  lamps.hill(z, "All over Godleave the lanterns go down together, to a blue bead, and out on the boards and under the dust they are getting up. All of them. They know which lamp is the last.");
  for (const s of lamps.here(z, p)) z.send(s, `Ten. It is the only light left in the town, and they are coming to put it out. Stand in front of it.`, "seize big");
  for (const q of PARTS) lamps.redraw(z, q);
  fight(z, now);
}
/** Where they get up: close by, and never in the room with the lamp. */
function beds(z: ZoneDO, p: Part): string[] {
  return p.rooms.filter((r) => r !== p.lamp && r !== CHAIR).sort((a, b) => z.roomDist(a, p.lamp) - z.roomDist(b, p.lamp)).slice(0, 4);
}
function getsUp(z: ZoneDO, p: Part, id: string, room: string, n: number, now: number): void {
  const tmpl = z.world!.mobTemplates.get(id);
  if (!tmpl) return;
  const c = mintCreature(z, tmpl, p.lamp, now, room, true);
  c.templateId = id; // and nobody rarer
  c.hp = tmpl.max_hp;
  c.wild = { squat: true };
  c.town = { up: true, out: true, lamp: p.id, stepAt: now + 1_500 * (n + 1) };
  z.creatures.set(c.id, c);
  z.roomFeed(room, (s: Session) => id === ALDERMAN ? z.litFor(s) ? "The Alderman comes along the wall with the mace in both hands, and the others stand aside for him." : "Somebody heavy goes by you, and a stick knocks on the floor."
    : z.litFor(s) ? "One of those who have been lying under the dust gets up, and it comes off him in one piece, like a sheet." : "Something that has not moved for a very long time moves, close by you.", undefined, false, "dmgin");
  z.refreshRoomCtx(room);
  if (id === LODGERS[0]) z.fxPose(room, id, "rise", c.id);
}
function fight(z: ZoneDO, now: number): void {
  const h = lamps.state(z), l = h.last!, p = PART.get(l.p);
  if (!p || !h.lit[l.p]) { h.last = undefined; h.dim = undefined; return lamps.keep(z, now); }
  const here = lamps.here(z, p);
  const most = Math.min(AT_ONCE_MOST, AT_ONCE + AT_ONCE_EACH * Math.max(0, here.length - 1));
  const kin = z.country.places[lighting(p.id)]?.hands;
  for (const s of here) {
    const target = s.target && z.creatures.get(s.target);
    if ((s.roomId === p.lamp || (target && target.hp > 0 && target.town?.lamp === p.id))
        && !kin?.some(([key]) => key === s.pubkey)) country.hand(z, lighting(p.id), s);
  }
  // A full wave needs neither a sorted spawn list nor a second Alderman scan.
  let room = most, real: Creature | undefined;
  for (const c of z.creatures.values()) {
    if (c.hp <= 0) continue;
    if (c.town?.lamp === p.id && --room === 0) return;
    if (!real && l.him && c.templateId === ALDERMAN) real = c;
  }
  if (!l.left && !l.him && room === most) return wins(z, p, now);
  if (!l.left && (!l.him || real?.target)) return;
  const from = beds(z, p);
  if (!from.length) return;
  let n = 0;
  if (l.him) {
    if (!real?.target) { // somebody has him busy in his own place: he comes when he can
      if (real) { z.creatures.delete(real.id); z.refreshRoomCtx(real.roomId); }
      l.him = false;
      getsUp(z, p, ALDERMAN, from[0]!, n++, now);
      room--;
    }
  }
  for (; l.left > 0 && room > 0; room--) { l.left--; getsUp(z, p, l.left % 3 === 2 ? TIERS[0]! : LODGERS[0]!, from[n % from.length]!, n, now); n++; }
  if (!n) return;
  z.noteCreaturesChanged();
  lamps.keep(z, now);
}
/** Who one of them at the lamp goes for: whoever there has the fewest on them. */
export function facing(z: ZoneDO, room: string, here: Session[]): Session | undefined {
  const on = (s: Session): number => z.creaturesInRoom(room).filter((c) => c.target === s.pubkey).length;
  return here.filter((s) => s.roomId === room).sort((a, b) => on(a) - on(b))[0];
}
/** One of them has had his hands round it long enough. */
export function goesOut(z: ZoneDO, p: Part, now: number): void {
  const h = lamps.state(z), left = h.last!.left + lamps.comers(z, p.id).filter((c) => c.templateId !== ALDERMAN).length;
  h.last = undefined;
  h.dim = undefined;
  h.under = { n: Math.max(1, left), until: ran(z) + lamps.DOWN_MS };
  h.down[p.id] = ran(z) + lamps.DOWN_MS;
  delete h.lit[p.id];
  lamps.keep(z, now);
  z.roomFeed(p.lamp, "He puts his hands down on the wick and leaves them there until there is no more smoke. Then they go, all of them, without hurrying.", undefined, false, "dmgin big");
  lamps.leaveOff(z, p);
  lamps.hill(z, `The last lamp has gone out in ${p.name}. Everywhere else in the town the lanterns come up again, and there is not one of them to be heard. They have gone to lie down.`);
  for (const q of PARTS) lamps.redraw(z, q);
}
/** One of them has been put down: the Alderman counts if he fell at this, the lamp still burning or not. */
export function fell(z: ZoneDO, c: Creature): void {
  const h = lamps.state(z);
  if (c.templateId !== ALDERMAN || (!h.last && !lamps.comer(c))) return;
  h.him = ran(z);
  if (h.last) h.last.him = false;
  lamps.keep(z);
}
/** Where the news of his fall is heard, when it was not up on the High Floor. */
export const fallLine = (room: string, name: string): string | undefined => PART_OF.get(room)?.id === "floor" ? undefined
  : `The mace goes down on the boards, in ${PART_OF.get(room)?.name ?? "the town"}, and rolls, and after it there is no sound at all: ${name} has fallen.`;

// ---- the win ----------------------------------------------------------------------------------
const book = "goodleave-freedom"; // who is owed one (1), and who has had it (2)
/** Everybody who lit a lamp that is burning. One lit before 2027-01-01 has no `by`: whoever has a name up at it. */
const lighters = (z: ZoneDO): string[] => [...new Set(Object.entries(lamps.state(z).lit).flatMap(([id, l]) => l.by ?? (z.country.places[`lamp:${id}`]?.hands ?? []).map(([k]) => k)))];
/** They are each owed one, unless they have had it. */
function owe(z: ZoneDO, keys: string[]): void {
  const owed = country.counts(z, book);
  for (const k of keys) owed[k] ??= 1;
}
/** A town won before there was a prize for it: once, and with no bell. */
function early(z: ZoneDO, now: number): void {
  lamps.state(z).early = true;
  owe(z, lighters(z));
  lamps.keep(z, now);
}
function wins(z: ZoneDO, p: Part, now: number): void {
  const h = lamps.state(z);
  h.last = undefined;
  if (lamps.count(z) < PARTS.length) { h.dim = undefined; for (const q of PARTS) lamps.redraw(z, q); return lamps.wins(z, p, now); } // another has burnt out meanwhile
  for (const s of lamps.here(z, p)) if (s.roomId === p.lamp) country.hand(z, lighting(p.id), s);
  h.lit[p.id]!.by = handsNow(z, p.id);
  const keys = lighters(z), by = country.credit(z, lighting(p.id), `lamp:${p.id}`);
  h.won = { at: ran(z), by, keys };
  h.next = ran(z) + lamps.COME_EVERY_MS; // one that fell due meanwhile does not come on the heels of it
  owe(z, keys);
  lamps.keep(z, now);
  chronicle.placeUp(z, p.lamp, "Godleave, with every lamp in it lit", by);
  const said = by ? `The town is won, and it was won by ${by}.` : "The town is won.";
  for (const s of z.sessions.values()) if (PART_OF.has(s.roomId) && !z.outOfWorld(s)) {
    z.send(s, `Nobody else gets up. Then the great bell of Godleave begins to ring, and goes on ringing, and nobody is listening for who it will wake. Every lamp is lit. ${said}`, "gain big sfx-wonbell");
  }
  z.roomFeedBands(new Set(["north"]), `The great bell of Godleave is ringing, over and over, and it does not sound like a warning. Every lamp up there is lit. ${said}`, "evt", true, "wonbell", undefined, { heardIn: () => true, relay: false });
}
const upAt = new WeakMap<ZoneDO, number>();
/** The lanterns, from the gate to the roof. */
function comesUp(z: ZoneDO, now: number): void {
  const h = lamps.state(z), at = upAt.get(z);
  if (at !== undefined && now >= at && now - at < COMES_UP_MS) return;
  upAt.set(z, now);
  const id = h.dim!.shift()!, p = PART.get(id)!;
  if (!h.dim!.length) h.dim = undefined;
  lamps.keep(z, now);
  lamps.hill(z, h.dim ? `The lanterns come up along ${p.name}.` : `The lanterns come up along ${p.name}, and that is the last of it. There is a light in every part of Godleave, from the street to the roof.`);
  lamps.redraw(z, p);
}

// ---- Unthank's people, up there --------------------------------------------------------------------
const CROSS = "the-market-cross", CORN = "the-corn-side", DROVER = "the-old-drover";
interface Goes { room: string; day: string; eve: string; dark: string }
/** Those nobody will be looking for at home, and where each of them is: by day, and round the fires. They only ever stand there. */
const GOES: Record<string, Goes> = {
  [DROVER]: { room: "the-high-street", day: "standing in the middle of the street, looking up at the fronts of the houses, one after another", eve: CROSS, dark: "leaning on his stick by the fire, humming something over" },
  "the-weaver": { room: "the-broken-loom", day: "standing over what is left of the loom, working out how it went", eve: CROSS, dark: "standing near the fire, watching everybody" },
  "the-young-farmer": { room: "the-nave", day: "standing between the benches, as quiet as he can", eve: CORN, dark: "standing as close to the fire as he can bear, which is not very" },
  "the-ploughwoman": { room: "the-weighing-beam", day: "looking over the scales, and what they would take", eve: CORN, dark: "standing by the fire, and in no hurry to go home" },
};
const order = Object.keys(GOES);
const eve = (now: number): boolean => isDusk(now) || isNight(now);
/** The day the town was won, and its night. */
export const theDay = (z: ZoneDO): boolean => { const w = lamps.state(z).won; return !!w && lamps.won(z) && ran(z) - w.at < UP_THERE_MS; };
/** Where one of them is off to, up in the town. Undefined: they are not. They come in at the great gate, or not at all. */
export function visits(z: ZoneDO, id: string, now: number): { room: string; words: string; who: string } | undefined {
  const g = GOES[id];
  if (!g || !theDay(z) || !lamps.gateOpen(z) || (isNight(now) && fullMoonTonight(now) === "blood")) return undefined;
  if (ran(z) - lamps.state(z).won!.at < order.indexOf(id) * 30_000) return undefined; // one after another
  return eve(now) ? { room: g.eve, words: g.dark, who: "godleave" } : { room: g.room, words: g.day, who: "godleave" };
}
/** People from Unthank are at work in a part: by the gate, sooner than over the wall. */
export function atWork(z: ZoneDO, p: Part): boolean {
  const w = lamps.state(z).won;
  return !!w && lamps.won(z) && ran(z) - w.at >= ((lamps.gateOpen(z) ? 10 : 30) + 2 * PARTS.indexOf(p)) * MIN;
}
const played = new WeakMap<ZoneDO, { at: number; n: number }>();
/** The fires, and the tunes. */
function evening(z: ZoneDO, now: number): void {
  if (!eve(now) || !theDay(z)) return;
  for (const room of [CROSS, CORN]) {
    const who = order.find((id) => GOES[id]!.eve === room && unthank.whereIs(z, id, now) === room);
    if (!who) continue;
    const left = (z.campfires.get(room) ?? 0) - now;
    if (left > 2 * MIN) continue;
    z.campfires.set(room, now + CAMPFIRE_MS);
    z.markSimDirty();
    if (left > 0) continue;
    z.roomFeed(room, `${cap(unthank.nameOf(who))} gets a fire going on the stones, out of a sack of old box-wood.`, undefined, false, "feed");
    campfire.repaint(z, room);
  }
  if (unthank.whereIs(z, DROVER, now) !== CROSS) return;
  const near = [...z.sessions.values()].some((s) => PART_OF.get(s.roomId)?.id === "market" && !z.outOfWorld(s)), was = played.get(z);
  if (!near || (was && now >= was.at && now - was.at < TUNE_MS)) return;
  const n = was ? (was.n + 1) % DROVER_TUNES.length : 0, tune = DROVER_TUNES[n]!, cls = `harp-${HARMONICA_TUNES.length + n}`;
  played.set(z, { at: now, n });
  z.roomFeed(CROSS, `The old drover shuts his eyes and plays: ${tune.what}. Somebody starts to clap, and stops, and starts again when somebody else does.`, undefined, false, `sfx-harmonica ${cls}`);
  z.roomSound(CROSS, "A harmonica plays {dir}, and people are clapping to it, not quite together.", undefined, `feed ${cls}`, false, { act: "harmonica" });
  unthank.show(z, DROVER, "play", tune.tab.split(" ").length * 320 + 600, now);
}

// ---- what they say of it ------------------------------------------------------------------------------
const YOU = ["\"It was you did it, {N},\" says {A}. \"All ten. I've been telling everybody, and they'd all heard.\"",
  "\"I thought that bell was in my own head,\" says {A}. \"Then I saw everybody else had stopped as well. That was you, {N}.\"",
  "{A} takes your hand, and shakes it, and goes on shaking it. \"Every lamp,\" says {A}. \"Every one.\""];
const THEM = ["\"Every lamp in Godleave,\" says {A}. \"It was {W} did it, they're saying.\"",
  "\"You'll have heard the bell,\" says {A}. \"That was {W}. They've won it back, the whole of it.\"",
  "\"I never thought I'd hear that bell and not go in and shut the door,\" says {A}. \"We've {W} to thank for it.\""];
const told = new WeakMap<ZoneDO, { at: number; had: Set<string> }>();
/** Once from each of them to each of you, for two days. Null: they have said it, or there is nothing to say. */
export function says(z: ZoneDO, s: Session, id: string): string | null {
  const w = lamps.state(z).won;
  if (!w || !lamps.won(z) || ran(z) - w.at >= lamps.SETTLED_MS) return null;
  const mine = w.keys.includes(s.pubkey);
  if (!mine && !w.by) return null;
  let t = told.get(z);
  if (!t || t.at !== w.at) told.set(z, t = { at: w.at, had: new Set() });
  const key = `${s.pubkey}|${id}`;
  if (t.had.has(key)) return null;
  t.had.add(key);
  const all = mine ? YOU : THEM, line = all[unthank.allOfThem().findIndex((p) => p.id === id) % all.length] ?? all[0]!, name = unthank.nameOf(id);
  return line.replace(/^\{A\}/, () => cap(name)).replace(/\{A\}/g, () => name).replace(/\{N\}/g, () => s.name).replace(/\{W\}/g, () => w.by);
}

// ---- the prize --------------------------------------------------------------------------------------------
const full = new WeakSet<Session>();
function prizes(z: ZoneDO): void {
  const n = z.country.places[book]?.n;
  if (!n) return;
  for (const s of z.sessions.values()) {
    if (n[s.pubkey] !== 1 || s.hp <= 0 || z.inCombat(s) || z.outOfWorld(s) || !z.reachable(s)) continue;
    const up = PART_OF.has(s.roomId);
    if (!up && !UNTHANK_ROOMS.has(s.roomId)) continue;
    const it = z.reserveItem(s, FREEDOM, { condition: 100 });
    if (!it) {
      if (!full.has(s)) z.send(s, `There is a shield here for you, a big copper one, done up in sacking with your name on it. You have no room to carry it. It will keep.`, "evt");
      full.add(s);
      continue;
    }
    n[s.pubkey] = 2; // with the gift in one save
    z.markSimDirty();
    z.send(s, up ? "The big copper plate from behind the lamp has been taken down off its nail, and a strap put to it. Your name is cut in the rim, under the town's. It is the Freedom of Godleave, and it is yours."
      : "There is something here for you, done up in sacking, with your name on it. Somebody has carried it down the hill. It is the Freedom of Godleave, and it is yours.", "gain big");
    const given = settle.gift(z, s, [it]).then(() => { z.sendStatus(s); z.sendCtx(s); }).catch((e) => console.log("freedom of godleave", String(e)));
    z.defer(given);
  }
}

/** Every beat, with somebody on. */
export function beat(z: ZoneDO, now: number): void {
  const h = lamps.state(z);
  if (h.last) return fight(z, now);
  if (h.dim?.length) comesUp(z, now);
  if (h.won) evening(z, now);
  else if (!h.early && lamps.won(z)) early(z, now);
  prizes(z);
}
