// HOW EACH FARM STANDS (2026-12-23; new-countries-plan.md, "The farms spread or are lost").
// Each of the four is at one of four steps, saved with the other places (country.ts):
//
//   0  burnt out    the farmer is at the alehouse. Two reivers sleep in the barn, by day as
//                   well, and a straw man has the house, until somebody turns the men out
//   1  bare         one pig, a thin crop, and less to pay with
//   2  working      as it always was
//   3  doing well   pays better, sends more to Unthank, and ploughs some of the downs again
//
// WHAT MOVES IT. Work done there (a crop in, the pigs driven home, reivers put down) first
// makes good what went wrong, and after that it counts toward the next step. What goes wrong
// is a pig over the wall, a crop let get wet, the last rick gone: three of those and the farm
// goes down one. To do well it also wants the wall whole, a rick standing and every pig at
// home. Nothing goes wrong while nobody is on, and one wrong is forgotten in four days.
//
// All four doing well, with the wall up: there is nothing the reivers can get at, and they are
// met on the road instead (farms.ts).
import type { ZoneDO } from "./zone";
import type { Creature, Session } from "./zone-types";
import { isNight, worldDay } from "./zone-util";
import { ROOM_FEATURES } from "./detail";
import { mintCreature } from "./ai";
import { PIG, REIVER, RICK_YARD, STRAW_MAN } from "./works-life";
import { OLD_FARMER, WEAVER, WIDOW, YOUNG_FARMER } from "./farm-folk";
import { kin, letGo, offMap, OFF_MAP } from "./wild-step";
import { UNTHANK_ROOMS } from "./north-life";
import * as chronicle from "./chronicle";
import * as country from "./country";
import * as farms from "./farms";
import * as stonework from "./stonework";
import * as unthank from "./unthank";

export const BURNT = 0, BARE = 1, WORKING = 2, WELL = 3;
export const WRONGS = 3;                              // this many and it goes down
export const WORK_FOR = [0, 4, 8];                    // work done, on top of what makes good: to leave this step
const FORGETS_MS = 96 * 3_600_000;                    // one wrong, of the time the world runs
export const MEN = 2;
const BEAT_MS = 10_000;
/** Meals each sends to Unthank in a day the world runs (town.ts). */
export const SENDS = [0, 1, 3, 6];

type Words = { burnt: string; look: [RegExp, string]; bare?: string; well?: string };
interface Stead { by: string; name: string; house: string; lair: string; lairName: string; sty: string; field: string; words: Record<string, Words> }
/** `lair` is where the reivers lie. Southfold has no barn, and they have its threshing floor. */
export const STEADS: Stead[] = [
  { by: OLD_FARMER, name: "Northfold", house: "northfold-house", lair: "northfold-barn", lairName: "the barn", sty: "the-north-sty", field: "the-drying-racks", words: {
    "northfold-house": {
      burnt: "A long low farmhouse with the roof fallen in at one end and lying on the floor in black spars. Seven of the eight chairs have been broken up and burnt in the middle of the room. The table is too big to have been got out, and has been cut on, and not to any purpose.",
      look: [/^(table|chairs?|spars?|roof|floor)$/, "The cuts in the table are names, begun and not finished, and none of them is anybody's from here. The last chair is the big one from the head of it. It has been left alone, or kept."],
      bare: "There is one loaf on the table, and marks have been cut in the crust to say how far down it each day goes.",
      well: "Six pairs of boots stand by the door, and only two of them are the farmer's." },
    "northfold-barn": {
      burnt: "Big doors, and one of them off its hinge. The hay has been pulled down and slept in, and nobody has shaken it out. There are bones in it, and a pig's foot, and the neck of a bottle. The bell on its string has been stuffed with rag.",
      look: [/^(bell|rag|hay|bones?|doors?|bottle|foot)$/, "The rag in the bell is half of one of the farmer's waistcoats. The hay has a hollow in it for each man, and a knife stuck in the beam over each hollow, where a hand would find it."] },
    "the-north-sty": {
      burnt: "Low stone walls with nothing on them. The slab that was the roof has been levered off and lies in the mud. The trough is in two halves. The names are still on the lintel, and nobody has been here to rub them out.",
      look: [/^(names?|lintel|slab|trough)$/, "There are two names, in chalk, and a line has been put through each of them by somebody who took care to keep it straight."] },
    "the-drying-racks": {
      burnt: "Tall frames stand in a row, black, with nothing hung on them. Two have been pulled down and dragged part of the way to somebody's fire. On every post there is a ring of grey ash, very neat, that was twine.",
      look: [/^(frames?|ash|posts?|twine)$/, "The ash has kept the lay of the twine, every strand. It goes when you breathe on it."],
      bare: "Half of the frames have nothing on them.",
      well: "They have run out of frames, and what was left over has been hung along the hedge, over the brambles." } } },
  { by: WEAVER, name: "Nettle", house: "nettle-house", lair: "nettle-barn", lairName: "the barn", sty: "nettle-sty", field: "the-turnip-patch", words: {
    "nettle-house": {
      burnt: "The smallest of the farmhouses, and the oldest, with a hole in the roof that a cart would go through. The loom has been thrown out by the window, and most of the window went with it. Nettles have come in at the door and are up round the hearth.",
      look: [/^(loom|window|nettles?|hole|roof|hearth)$/, "The loom lies on its back in the yard side of the wall with the cloth still on it. They cut out as much as would make a neckerchief, and left the rest to the wet."],
      bare: "The jars on the shelf have been washed and turned over, all but one.",
      well: "A bolt of finished cloth stands in the corner, as thick as a person, with a ticket on it for Unthank." },
    "nettle-barn": {
      burnt: "A barn of wattle with half the daub off. Everything that was stacked in it has gone. There are beds trodden into the straw, each about the length of a man, and a ring of stones with a fire in it that has been let burn down into the floor.",
      look: [/^(beds?|fire|stones?|straw|ring|floor)$/, "The stones are out of the front of the sty. In the ash there are cherry stones, and a buckle, and the handle of a jug that had a face on it."] },
    "nettle-sty": {
      burnt: "A sty for two, built of turf, stamped flat along one side. The door that was a cartwheel has gone to be a cartwheel again. The hollow in the flat stone is empty, and something has been sharpened on the edge of it.",
      look: [/^(stone|hollow|turf|door|edge)$/, "The edge is worn into three bright notches. They stood here to do it, one after another, and one of them was left-handed."] },
    "the-turnip-patch": {
      burnt: "The patch has been gone over with spades by people in a hurry, and every turnip had. What was too small to carry has been trodden in. Couch grass is coming in from the edge, one long white finger at a time.",
      look: [/^(turnips?|patch|spades?|couch|grass)$/, "One spade was left behind, with its handle snapped. The couch has gone through the hole in it."],
      bare: "There is a good deal more bare ground than there are turnips.",
      well: "The rows go on past where the patch used to end, a good way, as straight as string, and stop at the blackthorn." } } },
  { by: YOUNG_FARMER, name: "Southfold", house: "southfold-house", lair: "the-threshing-floor", lairName: "the threshing floor", sty: "southfold-sty", field: "the-pear-trees", words: {
    "southfold-house": {
      burnt: "Whitewash outside, with a black fan over every window, and within only the walls. The hooks in the chimney are all empty. The big window toward the ricks has no glass in it. There is a crib in the corner, and nobody has touched that.",
      look: [/^(crib|hooks?|window|walls?|chimney|whitewash)$/, "The fire went all round the crib and stopped. The boards under it are a clean square. There is a rag horse in it, on its side, a little brown at the ears."],
      bare: "Two of the hams are only muslin stuffed with straw, so that it should look right from the door.",
      well: "The shelves are full to the ends, crocks and cheeses and onions on strings, and a second table has been set up to work at." },
    "the-threshing-floor": {
      burnt: "Oak boards under an open roof, gouged, with a fire lit straight on to the middle of them. Blankets lie along the dry side. Both flails are gone from the post. The floor is hollow underneath, and sacking has been put down so that it should not be heard.",
      look: [/^(sacking|blankets?|boards?|floor|fire|post)$/, "The sacking is doubled, and laid heel to toe from the edge to the blankets, like stepping stones. Off it, the boards give out a note you can feel in your teeth."] },
    "southfold-sty": {
      burnt: "Two pens under one roof, with both gates off and the passage between them full of broken slate. The troughs have been tipped over. There were flowers in one of them, and they are on the floor.",
      look: [/^(flowers?|troughs?|gates?|slates?|pens?)$/, "They were cornflowers. Somebody has been sorry, or has not known what to do with his hands: three of them have been put back in the trough, and it is lying on its side."] },
    "the-pear-trees": {
      burnt: "Four old pears stand along a wall that has since come down. One has been cut through for firewood, and the axe has been begun on the rest. The ladder is charcoal. What fell has been left to lie.",
      look: [/^(pears?|trees?|axe|ladder|wall|cuts?)$/, "The cut one was two hundred years growing and has been burnt as far as the first fork. It has put out a leaf below the axe marks, one, about the size of a coin."],
      bare: "The ladder has been up each of them twice over, and there is not much left to go up for.",
      well: "Young trees have been planted between the old ones, each with a stake and a bit of rag to say it is meant." } } },
  { by: WIDOW, name: "Endacre", house: "endacre-house", lair: "the-long-barn", lairName: "the Long Barn", sty: "endacre-sty", field: "the-oat-field", words: {
    "endacre-house": {
      burnt: "The last house, with its back to open fields and no door on it. The pans have been kicked about the floor. Over the mantel there is a nail for a horn and a nail for a list. A fire has been lit on the boards, and allowed to go where it liked.",
      look: [/^(pans?|nails?|mantel|fire|boards?)$/, "Every one of the pans has been trodden on, so as to be quite sure of it. They must have rung like a church."],
      bare: "The flour crock stands upside down with its lid beside it, to show that it is no use asking.",
      well: "There are six loaves on the board, and a sack by the door with Unthank's mark on it." },
    "the-long-barn": {
      burnt: "Bays of tithe-barn timber, higher than anything in Unthank, and empty. It has held what four farms could not eat in two winters, and now it holds the sound of your feet. Beds have been made against the far door, with a cart dragged across in front of them.",
      look: [/^(beds?|cart|doors?|bays?|timber)$/, "The cart is the widow's. They have let its shafts down, so that anybody coming at them in a hurry would find those first, at about the height of a knee."] },
    "endacre-sty": {
      burnt: "A sty built like a strongroom, stone to the eaves, with the oak door lying in front of it. It took them some time. There are the marks of an iron bar all the way round the frame, and inside there is nothing at all.",
      look: [/^(door|marks?|frame|bar)$/, "There are nineteen of them. By the last few he had lost his temper, and by the very last he had found the hinge."] },
    "the-oat-field": {
      burnt: "Black stubble from hedge to hedge, with the ash lying in the furrows. A lane has been trampled through it, as wide as six men. Here and there an ear was roasted on the stalk, and they have stopped to pick those.",
      look: [/^(stubble|ash|lane|ears?|furrows?)$/, "The mice have come back already. There is a round hole in the ash, with a path to it, swept."],
      bare: "It is thin this time. You can see the ground all the way across.",
      well: "It stands as thick as a brush, and the hedge on the far side has been moved back to make room for it, hazels and all." } } },
];
const BY = new Map(STEADS.map((s) => [s.by, s])), AT = new Map(STEADS.flatMap((s) => Object.keys(s.words).map((r): [string, Stead] => [r, s])));
const STY = new Map(STEADS.map((s) => [s.sty, s]));
const idOf = (s: Stead): string => "farm:" + s.by, nowOf = (s: Stead): string => idOf(s) + ":now"; // whose names are up; who has worked there since
export const stead = (by: string): Stead => BY.get(by)!;
export const stepOf = (z: ZoneDO, by: string): number => country.step(z, idOf(BY.get(by)!), WORKING);
export const burnt = (z: ZoneDO, by: string): boolean => BY.has(by) && stepOf(z, by) === BURNT;
const n = (z: ZoneDO, s: Stead): Record<string, number> => country.counts(z, idOf(s), WORKING);
/** How many of the four are doing well. */
export const wells = (z: ZoneDO): number => STEADS.filter((s) => stepOf(z, s.by) === WELL).length;
/** Nothing left for a reiver to get at. */
export const safe = (z: ZoneDO): boolean => wells(z) === STEADS.length && !stonework.gapsLeft(z);
/** The sties worth going over a wall for. */
export const worthRobbing = (z: ZoneDO, sties: string[]): string[] => sties.filter((r) => { const s = STY.get(r); return !s || stepOf(z, s.by) > BURNT; });
/** Has this pig a farm to come back to? Bare, a farm keeps one: one that is at home, if there is one. */
export function keeps(z: ZoneDO, pig: Creature): boolean {
  const s = STY.get(pig.home ?? ""), step = s ? stepOf(z, s.by) : WORKING;
  return step >= WORKING || (step === BARE && kin(z, PIG).filter((c) => c.home === pig.home).sort((a, b) => Number(!!a.wild?.gone) - Number(!!b.wild?.gone) || (a.id < b.id ? -1 : 1))[0] === pig);
}

// ---- what is done there, and what goes wrong ------------------------------------------------------
/** Somebody has done a thing for this farm that wanted doing. */
export function helped(z: ZoneDO, by: string, who: string): void {
  const s = BY.get(by), name = z.sessions.get(who)?.name;
  if (!s || stepOf(z, by) === BURNT) return;
  if (name) country.hand(z, nowOf(s), { pubkey: who, name });
}
/** A day's work of one kind is finished, whoever did it. */
export function gained(z: ZoneDO, by: string): void {
  const s = BY.get(by);
  if (!s || stepOf(z, by) === BURNT) return;
  const c = n(z, s);
  if (c.bad) c.bad--; else c.good = Math.min(WORK_FOR[WORKING]!, (c.good ?? 0) + 1);
  z.markSimDirty();
}
/** ...and something has been lost. Not while nobody is on. */
export function lost(z: ZoneDO, by: string): void {
  const s = BY.get(by);
  if (!s || !z.sessions.size || stepOf(z, by) === BURNT) return;
  const c = n(z, s);
  c.bad = Math.min(WRONGS, (c.bad ?? 0) + 1);
  c.good = Math.max(0, (c.good ?? 0) - 2);
  c.since = z.country.ran;
  z.markSimDirty();
}
export const lostFrom = (z: ZoneDO, sty: string): void => { const s = STY.get(sty); if (s) lost(z, s.by); };

// ---- up and down --------------------------------------------------------------------------------------
const says = (z: ZoneDO, s: Stead, there: string, town: string): void => {
  for (const r of Object.keys(s.words)) { z.roomFeed(r, there, undefined, false, "evt"); z.refreshRoomCtx(r); }
  for (const r of UNTHANK_ROOMS) z.roomFeed(r, town, undefined, false, "evt");
};
function rises(z: ZoneDO, s: Stead): void {
  const was = stepOf(z, s.by), c = n(z, s);
  if (!country.up(z, idOf(s), WELL, WORKING)) return;
  c.good = c.bad = 0;
  const by = country.credit(z, nowOf(s), idOf(s), WORKING);
  chronicle.placeUp(z, s.house, was === BURNT ? `${s.name}, taken back from the reivers` : was === BARE ? `${s.name}, a working farm again` : `${s.name}, doing better than it ever did`, by);
  says(z, s, was === BURNT ? "Somebody has a broom going, and it does not stop." : was === BARE ? "There is smoke from the chimney, and something frying." : "Somebody is singing at their work here, not well, and not caring who hears.",
    was === BURNT ? `Word comes up from the farms that ${s.name} has been taken back.` : was === BARE ? `They say in the street that ${s.name} is on its feet.` : `A cart comes up from ${s.name}, loaded so high that a boy walks beside it with a pole.`);
}
function falls(z: ZoneDO, s: Stead, now: number): void {
  if (!country.down(z, idOf(s), WORKING)) return;
  const c = n(z, s), at = stepOf(z, s.by);
  c.good = c.bad = 0;
  country.forget(z, nowOf(s));
  for (const p of kin(z, PIG)) if (p.home === s.sty && !keeps(z, p)) { p.wild = { gone: true, until: 0 }; offMap(z, p); }
  chronicle.placeDown(z, s.house, at === BURNT ? `${s.name}, burnt out, and left to the reivers` : `${s.name}, stripped almost bare`);
  if (at === BURNT) { c.men = MEN; c.straw = 1; lodge(z, s, now); }
  says(z, s, at === BURNT ? "The thatch goes up all at once. There are men in the yard, and they are in no hurry at all." : "Somebody is going from one end of the place to the other, counting what is left, and it does not take long.",
    at === BURNT ? `Somebody shouts that ${s.name} is burning. A while after, ${unthank.nameOf(s.by)} comes in along the street with nothing in ${s.by === WEAVER || s.by === WIDOW ? "her" : "his"} hands.` : `They say in the street that ${s.name} will not see another raid.`);
}
/** The men in the barn and the thing in the house, there for as long as the farm is lost. */
function lodge(z: ZoneDO, s: Stead, now: number): void {
  const c = n(z, s), mine = (id: string) => kin(z, id).filter((x) => x.wild?.squat && (x.home === s.lair || x.home === s.house)).length;
  const put = (id: string, room: string, up: boolean) => {
    const t = z.world!.mobTemplates.get(id);
    if (!t) return;
    const x = mintCreature(z, t, room, now, room, true);
    x.templateId = id; // and nobody rarer
    x.hp = t.max_hp;
    x.wild = up ? { squat: true, up: true } : { squat: true, gone: true };
    if (!up) x.aloft = OFF_MAP; // straw: sat at the table till dark (farms.strawTick)
  };
  for (let i = mine(REIVER); i < (c.men ?? 0); i++) put(REIVER, s.lair, true);
  if (c.straw && !mine(STRAW_MAN)) put(STRAW_MAN, s.house, false);
}
/** One of those is down. With the last of the men gone, the farm is its farmer's again. */
export function squatterFell(z: ZoneDO, c: Creature, killer: Session | undefined): void {
  const s = STEADS.find((x) => x.lair === c.home || x.house === c.home);
  if (!s || stepOf(z, s.by) !== BURNT) return;
  const k = n(z, s);
  if (killer) country.hand(z, nowOf(s), killer);
  if (c.templateId === STRAW_MAN) k.straw = 0;
  else k.men = Math.max(0, (k.men ?? 0) - 1);
  z.markSimDirty();
  if (!k.men) nextAt.delete(z); // told on the very next beat, after he has been seen to fall
}
function turnedOut(z: ZoneDO, s: Stead, k: Record<string, number>): void {
  for (const x of kin(z, STRAW_MAN)) if (x.wild?.squat && x.home === s.house) { letGo(z, x, "The arms come off you."); offMap(z, x); z.creatures.delete(x.id); }
  k.straw = 0;
  z.noteCreaturesChanged();
  rises(z, s);
  for (const p of z.sessions.values()) if (p.roomId === s.lair) z.send(p, `That is the last of them out of ${s.name}. Somebody ought to tell ${unthank.nameOf(s.by)}, and by the look of the lane somebody already has.`, "gain");
}
// Where a farm is doing well there is more in its hedges, once each morning if the last has gone.
const HEDGE: Record<string, string> = { "the-drying-racks": "blackberries", "the-turnip-patch": "sloes", "the-pear-trees": "windfall-pears", "the-oat-field": "hazelnuts" };
function hedge(z: ZoneDO, s: Stead, c: Record<string, number>, now: number): void {
  const day = worldDay(now), item = HEDGE[s.field]!, floor = z.ground.get(s.field) ?? [];
  if (c.hedge === day || isNight(now)) return;
  c.hedge = day;
  z.markSimDirty();
  if (floor.includes(item)) return;
  z.ground.set(s.field, [...floor, item]);
  z.refreshRoomCtx(s.field);
}
const nextAt = new WeakMap<ZoneDO, number>();
export function beat(z: ZoneDO, now: number): void {
  if (!z.sessions.size || !z.world!.rooms.has(RICK_YARD) || now < (nextAt.get(z) ?? 0)) return;
  nextAt.set(z, now + BEAT_MS);
  for (const s of STEADS) {
    const p = z.country.places[idOf(s)], c = p?.n, step = stepOf(z, s.by);
    if (!c) continue;
    if (step === BURNT) { if (c.men) lodge(z, s, now); else turnedOut(z, s, c); continue; }
    if (c.bad && z.country.ran - (c.since ?? 0) >= FORGETS_MS) { c.bad--; c.since = z.country.ran; z.markSimDirty(); }
    if (step === WELL) hedge(z, s, c, now);
    if ((c.bad ?? 0) >= WRONGS) falls(z, s, now);
    else if (step < WELL && (c.good ?? 0) >= WORK_FOR[step]! && (step < WORKING || ready(z, s))) rises(z, s);
  }
}
/** What doing well wants besides work: the wall whole, a rick standing, and every pig at home. */
const ready = (z: ZoneDO, s: Stead): boolean => !stonework.gapsLeft(z) && farms.ricks(z).left > 0 && !kin(z, PIG).some((p) => p.home === s.sty && p.wild?.gone);

// ---- what there is to see of it --------------------------------------------------------------------------
const FIELDS = "the-old-field-lines", HARROW = "the-harrow-marks";
const PLOUGHED: Record<string, string[]> = {
  [FIELDS]: ["", "Three or four of the plots have been dug again, and are brown, with a stick at the corner of each.", "Nearly all of the plots have been dug again, and beans are coming up in them on strings."],
  [HARROW]: ["", "", "", "Half of the slope has been ploughed. The new furrows were run along the old lines, and fit.", "The whole slope has been ploughed. The new furrows run along the old lines, and bend round the mound where those did."],
};
const ploughed = (z: ZoneDO, room: string): string => { const l = PLOUGHED[room]; return l ? l[Math.min(l.length - 1, wells(z))]! : ""; };
const seated = (z: ZoneDO, house: string): boolean => kin(z, STRAW_MAN).some((c) => c.home === house && c.wild?.squat && (c.wild.gone || c.roomId === house));
export function roomText(z: ZoneDO, room: string, text: string): string {
  const more = ploughed(z, room);
  if (more) return `${text} ${more}`;
  const s = AT.get(room), w = s?.words[room];
  if (!s || !w) return text;
  const step = stepOf(z, s.by);
  if (step === BURNT) return room === s.house && seated(z, room) ? `${w.burnt} A sack of straw buttoned into a coat has been sat up against the wall, with its arms in its lap.` : w.burnt;
  const add = step === BARE ? w.bare : step === WELL ? w.well : undefined;
  return add ? `${text} ${add}` : text;
}
export function lookLines(z: ZoneDO, room: string): string[] {
  const s = AT.get(room);
  return s && room === s.house && stepOf(z, s.by) > BURNT && country.hands(z, idOf(s)).length ? ["There are names cut in the lintel, over the farm's own mark."] : [];
}
/** A close look at a farm that is not as it was written. Null: the room's own look answers. */
export function look(z: ZoneDO, room: string, arg: string): string | null {
  const a = arg.trim().toLowerCase().replace(/^(the|a|an) /, "");
  if (PLOUGHED[room] && ploughed(z, room) && /^(furrows?|plough|beans?|sticks?|strings?)$/.test(a)) return "The earth has come up full of flints and bits of pot, and somebody has gone along behind and laid the bits of pot on the bank, painted side up.";
  const s = AT.get(room), w = s?.words[room];
  if (!s || !w) return null;
  if (stepOf(z, s.by) > BURNT) {
    const names = room === s.house && /^(names?|lintel|mark)$/.test(a) ? country.roll(z, idOf(s)) : "";
    return names ? `They are cut with a knife, each by the one whose it is: ${names}.` : null;
  }
  if (w.look[0].test(a)) return w.look[1];
  if (room === s.house && seated(z, room) && /^(straw|sack|coat|straw man)$/.test(a)) return "The coat is the farmer's second best. It has been buttoned up wrong, and then, by the look of the thread, buttoned up right.";
  return Object.keys(ROOM_FEATURES[room] ?? {}).some((k) => k.split("|").includes(a)) ? "That went with the rest of it." : null;
}

// ---- what is said of it --------------------------------------------------------------------------------------
/** The farmer, when the farm is not as it was. */
export function news(z: ZoneDO, by: string): string | null {
  const s = BY.get(by);
  if (!s) return null;
  const step = stepOf(z, by), who = unthank.nameOf(by);
  if (step === BURNT) return `"There's men asleep in ${s.lairName}," says ${who}. "In our blankets. In the middle of the day. If somebody had them out of there, I'd be back down that lane before they'd hit the ditch."`;
  if (step === BARE) return `"I can feed whoever's here," says ${who}. "I can't feed whoever comes. You'll have to take less for it, and I'm sorry."`;
  return step === WELL ? `"There's enough," says ${who}, and seems to listen to the word. "I keep going round and looking at it. There's enough."` : null;
}
/** The reeve, of whichever is worst off. */
export function reeveSays(z: ZoneDO): string | null {
  const gone = STEADS.filter((s) => stepOf(z, s.by) === BURNT);
  if (gone.length) return `"We have lost ${gone.map((s) => s.name).join(" and ")}," the reeve says. "There are reivers sleeping there. I wrote down the date. I should like to write down another one."`;
  const near = STEADS.find((s) => (z.country.places[idOf(s)]?.n?.bad ?? 0) >= WRONGS - 1);
  return near ? `"One more bad night and ${near.name} goes ${stepOf(z, near.by) === BARE ? "altogether" : "short"}," says the reeve. "They want somebody down there after dark. They won't ask, so I am."` : null;
}
/** The men in a barn, and whether it is day enough to see them by. */
export const lodged = (c: Creature): boolean => !!c.wild?.squat;
export const lodgerTell = (c: Creature): string | null => c.templateId === REIVER && !c.target ? (isNight() ? "sitting up in somebody else's blanket, with a knife across his knees" : "lying in somebody else's blanket with one eye open") : null;
