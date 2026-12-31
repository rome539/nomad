// LOOKING AT ONE THING (2026-12-08). Which thing a look means, and what it says.
//
// Every look at an item used to take the first row whose name matched: the pack,
// then the lockbox, then the vault. Two coats of one make with different wear, a
// piece worn and its twin put by, or a piece owned and its recipe on the slate
// all read as whichever came first. Here a look finds EVERY thing it could mean;
// one answers, and more than one is asked about. A thing is known by its row,
// never by its make, and the windows ask by that row (handleInspect).
//
// Nothing in this file changes anything but the list last offered (lookPick). What
// CAN'T BE UNDONE finds its thing here too (choose): salvage, drop and forge ask
// before they act, and a throw takes the copy least worth keeping.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import * as finds from "./finds";
import { heldRows, isLoose, loadHeld, many } from "./stacks";
import { type CarriedItem, type ForgeRecipe, parseTraits } from "./world";
import { nameMatches, heartProse, heartWord, foodProse, foodState, foodWord } from "./zone-util";
import { DEEP_HEART, FOOD_KEEPS, JOB_NOTE, SLOT_WORD, isLantern, groundWord, traitAdj } from "./zone-data";
import * as light from "./light";
import * as lore from "./lore";
import * as events from "./events";
import * as den from "./den";
import * as jobs from "./jobs";
import * as invites from "./invites";
import * as gate from "./gate";
import * as trade from "./trade";
import { cmdInventory } from "./verbs";

export type OwnedPlace = "equipped" | "pack" | "lockbox" | "vault" | "shelf";
export type Place = OwnedPlace | "ground" | "recipe" | "stock"; // stock: the keeper's shelf
export type Candidate =
  | { kind: "owned"; place: OwnedPlace; item: CarriedItem; rows: string[]; more?: number }  // rows: the copies a stack stands for, and how many more it was only counted for (stacks.ts)
  | { kind: "floor"; itemId: string; inst: boolean; sig: string; n: number }  // sig: the state it lies in, so another copy is another thing
  | { kind: "recipe"; recipe: ForgeRecipe }
  | { kind: "stock"; itemId: string; cost: number };
export interface LookPick { room: string; from: Candidate[]; at: number }

const PLACES: Place[] = ["ground", "equipped", "pack", "lockbox", "vault", "shelf", "recipe", "stock"];
const LIST_MAX = 20;
const PICK_LIVES_MS = 5 * 60_000; // a number off an old list still reads; it no longer breaks or drops
const IN_THE_DARK = "Pitch dark. You can make out nothing of it — only what your hands already hold. (a light would show it)";
const MOVED = "It is not where it was. Look again.";

// ---- WHAT IS IN REACH ----------------------------------------------------------------------
const atSlate = (z: ZoneDO, s: Session): boolean => z.outOfWorld(s) && z.world!.entryRooms.has(s.roomId);
const floorShown = (z: ZoneDO, s: Session): boolean =>
  !z.outOfWorld(s) && z.litFor(s) && !den.keepingDen(z, s) && !events.tideFlooded(z, s.roomId);

/** Why a place cannot be looked into from here, or null when it can. */
function barred(z: ZoneDO, s: Session, place: Place): string | null {
  if (place === "lockbox" && z.inCombat(s)) return "Not while something is trying to kill you.";
  if (place === "vault" && !z.gateServes(s)) return z.gateRefusal(s, "The vault's riveted door is set deep in the gatehouse. It is not here.");
  if (place === "recipe" && !atSlate(z, s)) return "The bench and its slate are in the gatehouse. They are not here.";
  if (place === "stock") {
    if (!z.world!.entryRooms?.has(s.roomId)) return "The keeper's hatch is in the gatehouse. It is not here.";
    if (!z.outOfWorld(s) && !z.litFor(s)) return IN_THE_DARK;
  }
  if (place === "ground" && !z.outOfWorld(s) && !z.litFor(s)) return IN_THE_DARK;
  return null;
}

const floorSig = (z: ZoneDO, itemId: string, roomId: string): string => {
  const at = `${itemId}@${roomId}`;
  return JSON.stringify([z.groundCond.get(at) ?? null, z.groundLore.get(at) ?? null, z.groundRolled.get(at) ?? null, z.groundHeart.get(at) ?? null,
    isLantern(itemId) ? z.groundCond.get(light.fuelKey(roomId, itemId)) ?? 0 : null]);
};

/** All of these places, the lockbox and the vault in one trip and by the stack. */
async function reachAll(z: ZoneDO, s: Session, places: Place[]): Promise<Candidate[]> {
  const boxes = places.filter((p) => (p === "lockbox" || p === "vault") && !barred(z, s, p));
  const held = boxes.length ? await loadHeld(z, s.pubkey, boxes, { laid: s.buying?.escrow.map((e) => e.row) }) : [];
  const all: Candidate[] = [];
  for (const p of places) {
    const box = held[boxes.indexOf(p)];
    all.push(...box ? box.map((item): Candidate => ({ kind: "owned", place: p as OwnedPlace, item, rows: [item.rowId], more: many(item) - 1 })) : await reach(z, s, p));
  }
  return all;
}

/** One place that is not a keeping at the gate; those are read together, above. */
async function reach(z: ZoneDO, s: Session, place: Place): Promise<Candidate[]> {
  if (barred(z, s, place)) return [];
  const own = (p: OwnedPlace, items: CarriedItem[]): Candidate[] => items.map((item) => ({ kind: "owned", place: p, item, rows: [item.rowId], more: many(item) - 1 }));
  if (place === "pack") return own("pack", s.items.filter((c) => !c.equipped));
  if (place === "equipped") return own("equipped", s.items.filter((c) => c.equipped));
  if (place === "shelf") return own("shelf", (await den.shelfRows(z, s))?.held ?? []);
  if (place === "recipe") return (z.world!.forgeRecipes ?? []).map((recipe) => ({ kind: "recipe", recipe }));
  if (place === "stock") { const shop = gate.shopOf(z, s.roomId); return (z.world!.fenceStock ?? []).filter((x) => gate.inStock(z, shop, x.itemId)).map((x) => ({ kind: "stock", itemId: x.itemId, cost: x.cost })); }
  if (!floorShown(z, s)) return [];
  const count = (ids: string[], inst: boolean): Candidate[] => [...new Set(ids)].map((itemId) =>
    ({ kind: "floor", itemId, inst, sig: inst ? "" : floorSig(z, itemId, s.roomId), n: ids.filter((i) => i === itemId).length }));
  const laid = z.groundInstances.get(s.roomId) ?? [], note = (g: { itemId: string }) => g.itemId === JOB_NOTE; // each note is its own paper, and named for whoever wrote it
  return [...count(z.ground.get(s.roomId) ?? [], false), ...count(laid.filter((g) => !note(g)).map((g) => g.itemId), true),
    ...laid.filter(note).map((g): Candidate => ({ kind: "floor", itemId: g.itemId, inst: true, sig: g.journalId ?? "", n: 1 }))];
}

// ---- WHICH OF THEM IS MEANT ----------------------------------------------------------------
const idOf = (c: Candidate): string => c.kind === "owned" ? c.item.itemId : c.kind === "recipe" ? c.recipe.itemId : c.itemId;
const nameOf = (z: ZoneDO, s: Session, c: Candidate): string => c.kind === "owned" ? z.displayName(c.item)
  : c.kind === "floor" && !c.inst ? z.floorName(c.itemId, s.roomId) : (c.kind === "floor" && c.itemId === JOB_NOTE && jobs.noteName(z, c.sig)) || (z.world!.itemTemplates.get(idOf(c))?.name ?? idOf(c));

// The words the parser drops from what is typed are dropped from the name too, or
// "the horn of the deep" could never be typed in full.
const SMALL = new Set(["the", "a", "an", "some", "my", "that", "this", "please"]);
const plain = (s: string): string => s.toLowerCase().replace(/[\u2019]/g, "'").replace(/-/g, " ").split(/\s+/).filter((w) => w && !SMALL.has(w)).join(" ");

const perishes = (z: ZoneDO, itemId: string): boolean => !!z.world!.itemTemplates.get(itemId)?.edible && !FOOD_KEEPS.has(itemId);
/** One stack on a list: a kind, and for what goes off, how far gone (the pack window, the typed lists). */
export const stackKey = (z: ZoneDO, i: CarriedItem): string =>
  `${i.itemId}|${i.itemId === DEEP_HEART ? heartWord(i.acquiredAt) : perishes(z, i.itemId) ? foodState(i.acquiredAt, i.itemId) : ""}`;
/** What makes two copies the same thing to look at. Stacks are one thing wherever
 *  they lie, but fresh meat and rotten are two; gear is one thing only where nothing about it differs. */
function sameAs(z: ZoneDO, c: Candidate): string {
  if (c.kind === "recipe" || c.kind === "stock") return `${c.kind}|${idOf(c)}`;
  if (c.kind === "floor") {
    if (!c.inst && z.stackable(c.itemId, null)) return `stack|${c.itemId}|${c.itemId === DEEP_HEART ? c.sig : ""}`;
    return `floor|${c.inst}|${c.itemId}|${c.inst ? c.sig : ""}`;
  }
  const i = c.item;
  if (z.stackable(i.itemId, i.serial, i.journalId) && !i.loreId && !i.inviteCode) {
    return `stack|${stackKey(z, i)}`;
  }
  if (!z.isGear(i.itemId)) return `row|${i.rowId}`; // a map, a journal, a note, a letter: each its own paper
  return ["gear", c.place, i.itemId, i.serial ?? "", i.condition, i.loreId ?? "", i.rolledTraits ?? "", i.fuel ?? 0].join("|");
}

function collapse(z: ZoneDO, found: Candidate[]): Candidate[] {
  const out = new Map<string, Candidate>();
  // the oldest copy speaks for its stack, so the order rows were loaded in never shows
  const age = (c: Candidate) => c.kind === "owned" ? c.item.acquiredAt ?? 0 : 0;
  const row = (c: Candidate) => c.kind === "owned" ? c.item.rowId : idOf(c);
  const order = [...found].sort((a, b) => PLACES.indexOf(placeOf(a)) - PLACES.indexOf(placeOf(b))
    || age(a) - age(b) || (row(a) < row(b) ? -1 : row(a) > row(b) ? 1 : 0));
  for (const c of order) {
    const key = sameAs(z, c), first = out.get(key);
    if (!first) out.set(key, c.kind === "owned" ? { ...c, rows: [...c.rows] } : c);
    else if (first.kind === "owned" && c.kind === "owned" && first.place === c.place) { first.rows.push(...c.rows); first.more = (first.more ?? 0) + (c.more ?? 0); }
  }
  return [...out.values()];
}
const placeOf = (c: Candidate): Place => c.kind === "owned" ? c.place : c.kind === "floor" ? "ground" : c.kind;

/** Everything in these places a name could mean, the closest matches only. */
export async function find(z: ZoneDO, s: Session, arg: string, places: Place[], prefer?: (c: Candidate) => boolean): Promise<Candidate[]> {
  const want = plain(arg);
  if (!want) return [];
  const all = await reachAll(z, s, places);
  const names = (c: Candidate): string[] => [nameOf(z, s, c), z.world!.itemTemplates.get(idOf(c))?.name ?? ""];
  const known = all.filter((c) => z.world!.itemTemplates.has(idOf(c)));
  // the whole name, then whole words of it, then part of a word: a tin in the box is
  // not asked about beside an antler-tine spear
  const words = want.split(" ");
  const ranks: ((n: string) => boolean)[] = [
    (n) => plain(n) === want,
    (n) => words.every((w) => plain(n).split(" ").includes(w)),
    (n) => nameMatches(n, want) || plain(n).includes(want),
  ];
  // what the act can use first, at any rank; only then what merely has the name
  for (const pool of prefer ? [known.filter(prefer), known] : [known]) for (const fits of ranks) {
    const hit = pool.filter((c) => names(c).some((n) => !!n && fits(n)));
    if (hit.length) return collapse(z, hit);
  }
  // 'deadplate 857', 'deadplate harness mint #857': the name and the number on its seal
  const sealed = /^(.+?)\s+(?:mint\s*)?#?(\d+)$/.exec(want);
  if (sealed) {
    const name = sealed[1].replace(/\s+mint$/, "");
    return collapse(z, known.filter((c) => c.kind === "owned" && c.item.serial === Number(sealed[2]) && names(c).some((n) => !!n && nameMatches(n, name))));
  }
  return [];
}

/** Is this row the only thing the name could mean? The note and the letter are read
 *  ahead of everything else in a room, so they must be sure it is them that is meant.
 *  One on the floor does not count: it can't be read until it is picked up, and the
 *  one you hold can ('look ground letter' is the other). */
export async function only(z: ZoneDO, s: Session, arg: string, rowId: string): Promise<boolean> {
  const found = await find(z, s, arg, ["equipped", "pack", "lockbox", "vault"]);
  return found.length === 1 && found[0].kind === "owned" && found[0].rows.includes(rowId);
}

/** Two rows with the same key are the same thing to anybody looking (trade.ts). */
export const keyOf = (z: ZoneDO, place: OwnedPlace, item: CarriedItem): string => sameAs(z, { kind: "owned", place, item, rows: [] });

/** Are these copies all one thing to look at? (the hatch's rows, sold by make and worth) */
export const alike = (z: ZoneDO, items: CarriedItem[]): boolean =>
  new Set(items.map((item) => sameAs(z, { kind: "owned", place: "pack", item, rows: [] }))).size === 1;

// ---- WHAT IT SAYS --------------------------------------------------------------------------
export function wearClause(z: ZoneDO, cond: number | undefined): string {
  // How far gone a piece is, spoken as prose (same buckets as the list tags).
  // Pristine says nothing: soundness is the default, wear is the news.
  if (cond === undefined) return "";
  const word = z.conditionWord(cond);
  if (!word) return "";
  const line = word === "worn" ? "It shows its wear — sound, but used."
    : word === "battered" ? "It is battered; a mend is overdue."
    : word === "failing" ? "It is failing — closer to breaking than not."
    : "It is nearly broken; one hard blow from coming apart.";
  return " " + line;
}
// How far gone a perishable is. Cured, dried and salted food says nothing.
function agedProse(itemId: string, edible: boolean, at: number | undefined): string {
  if (itemId === DEEP_HEART) return " " + heartProse(at);
  if (edible && !FOOD_KEEPS.has(itemId)) return " " + foodProse(at, itemId);
  return "";
}
const kindWord = (slot: string | undefined): string => slot && SLOT_WORD[slot] ? ` · ${SLOT_WORD[slot]}` : "";

function heading(z: ZoneDO, s: Session, place: OwnedPlace, slot: string): string {
  if (place === "equipped") return slot === "weapon" || slot === "shield" ? "In your hand" : "On you";
  if (place === "shelf") return den.shelfLabel(z, s);
  return `In your ${place}`;
}

/** One thing, read out. The one reading there is: typed or pressed, wherever it is
 *  kept. By the fire it opens with where the thing is and its name; out of doors
 *  that is said at the end, as it always was. */
export async function read(z: ZoneDO, s: Session, c: Candidate, inWindow = false): Promise<string> {
  const world = z.world!;
  if (c.kind === "recipe") return gate.slateRead(z, c.recipe, inWindow);
  if (c.kind === "stock") return gate.stockRead(z, c, inWindow);
  const t = world.itemTemplates.get(idOf(c))!;
  if (c.kind === "floor") {
    const lies = ` It lies here on ${groundWord(z.regionOf(s.roomId), s.roomId, true)}.`;
    if (c.inst) return t.description + lies; // the outside of it: what a paper says is for whoever picks it up
    const at = `${c.itemId}@${s.roomId}`, loreId = z.groundLore.get(at);
    return t.description + z.itemStat(t) + z.rolledTell(c.itemId, parseTraits(z.groundRolled.get(at)))
      + wearClause(z, z.isGear(c.itemId) ? z.groundCond.get(at) ?? finds.ownCondition(z, at, z.groundRolled.get(at)) ?? 100 : undefined)
      + (isLantern(c.itemId) ? " " + light.wellWords(z.groundCond.get(light.fuelKey(s.roomId, c.itemId)) ?? 0, c.itemId) : "")
      + lies + (loreId ? await lore.gearLedger(z, loreId) : "")
      + (c.itemId === DEEP_HEART ? " " + heartProse(z.groundHeart.get(at)) : "");
  }
  const i = c.item, onBody = c.place === "pack" || c.place === "equipped";
  if (i.itemId === JOB_NOTE) return jobs.noteRead(z, i);
  if (i.itemId === "invite-letter") return invites.letterText(z, i);
  // A WINDOW'S LOOK DOES NOT REPEAT THE NUMBERS (2026-12-09): its row already shows them.
  const body = t.description + (inWindow ? "" : z.itemStat(t)) + z.rolledTell(i.itemId, i.rolledMap) + wearClause(z, z.isGear(i.itemId) ? i.condition : undefined)
    + (isLantern(i.itemId) ? " " + light.wellWords(onBody ? light.wellOf(s, i) : i.fuel ?? 0, i.itemId) : "");
  const marks = (i.serial !== null ? ` The dungeon's seal is on it. (mint #${i.serial})` : "")
    + (i.loreId ? await lore.gearLedger(z, i.loreId) : "")
    + agedProse(i.itemId, !!t.edible, i.acquiredAt);
  const fire = z.outOfWorld(s);
  // A WINDOW'S LOOK DOES NOT SAY WHERE (2026-12-09): the column it was pressed in
  // already does, so "In your pack: the flag · weapon." opened every reading twice.
  if (!fire && onBody) {
    if (inWindow) return body + marks;
    return body + (c.place === "pack" ? " It's in your pack." : heading(z, s, c.place, t.slot) === "In your hand" ? " It's in your hand." : " You have it on.") + marks;
  }
  if (!fire && c.place === "lockbox") return `You crouch and work the lockbox's latch. ${body}${marks} Back it goes, and the latch clicks home.`;
  const head = `${heading(z, s, c.place, t.slot)}: ${z.gearName(t.id, z.displayName(i))}${kindWord(t.slot)}.\n`;
  const latch = c.place === "lockbox" ? "You work the lockbox's latch. " : c.place === "vault" ? "You swing the vault's door open. " : "";
  return (inWindow ? "" : head) + latch + body + marks + (latch ? " Then back it goes." : "");
}

/** What tells one copy from another in a list: what else it rolled, its wear, its seal, how far food has gone. */
export function tagsOf(z: ZoneDO, itemId: string, i: { rolledMap?: Map<string, number>; condition: number; serial: number | null; loreId?: string; acquiredAt?: number }, rolls = true): string[] {
  // the name carries the first thing it rolled; the rest are named here, unless its
  // traits are listed beside this (rolls: false)
  const tags = [...(rolls ? i.rolledMap?.keys() ?? [] : [])].slice(1).map((r) => traitAdj(r, itemId)).filter(Boolean);
  if (z.isGear(itemId)) tags.push(z.conditionWord(i.condition) || "sound");
  if (i.serial !== null) tags.push(`mint #${i.serial}`);
  else if (i.loreId && z.isGear(itemId)) tags.push("engraved");
  if (perishes(z, itemId)) { const gone = foodWord(i.acquiredAt, itemId); if (gone) tags.push(gone); }
  return tags;
}

// ---- MORE THAN ONE -------------------------------------------------------------------------
/** What else the numbers on a look's list are good for, here and now: each command
 *  with only the numbers it would take. Nothing you are wearing is put up to be lost. */
function alsoHere(z: ZoneDO, s: Session, shown: Candidate[]): string {
  const does: [string, (c: Candidate) => boolean][] = [
    ["repair", (c) => c.kind === "owned" && c.place !== "shelf" && gate.mendsHere(z, s, c.item, c.place === "pack" || c.place === "equipped")],
    ["salvage", (c) => c.kind === "owned" && c.place === "pack" && !z.benchGuard(s, "bench work") && gate.viceTakes(z, c.item)],
    ["forge", (c) => c.kind === "recipe"],
    ["drop", (c) => c.kind === "owned" && c.place === "pack" && !z.outOfWorld(s)],
  ];
  const said = does.map(([verb, can]) => {
    const n = shown.flatMap((c, i) => can(c) ? [i + 1] : []);
    return n.length ? `${verb} ${n.length > 1 ? `${n.slice(0, -1).join(", ")} or ${n[n.length - 1]}` : n[0]}` : "";
  }).filter(Boolean);
  return said.length ? `\nYou can also: ${said.join(" · ")}` : "";
}

async function choices(z: ZoneDO, s: Session, found: Candidate[], verb: string): Promise<string> {
  const counts = await lore.copyCounts(z, s, found.flatMap((c) => c.kind === "owned" ? [c.item] : []));
  const lines = found.map((c) => {
    const id = idOf(c), t = z.world!.itemTemplates.get(id)!;
    const where = c.kind === "owned" ? heading(z, s, c.place, t.slot) : c.kind === "floor" ? "Lying here" : c.kind === "stock" ? "On the keeper's shelf" : "On the bench's slate";
    const at = `${id}@${s.roomId}`;
    const state = c.kind === "owned" ? c.item : c.kind === "floor" && !c.inst
      ? { condition: z.groundCond.get(at) ?? finds.ownCondition(z, at, z.groundRolled.get(at)) ?? 100, serial: null, loreId: z.groundLore.get(at), rolledMap: parseTraits(z.groundRolled.get(at)) } : null;
    const tags = state ? tagsOf(z, id, state) : [];
    const cond = state && z.isGear(id) ? state.condition : null;
    const n = c.kind === "owned" ? c.rows.length + (c.more ?? 0) : c.kind === "floor" ? c.n : 1;
    const name = z.gearName(id, nameOf(z, s, c)) + (c.kind === "owned" ? counts.get(c.item.rowId) ?? "" : "");
    return { text: `${where}: ${name}${kindWord(t.slot)}${n > 1 ? ` (x${n})` : ""}${tags.length ? ` — ${tags.join(", ")}` : ""}`, cond };
  });
  // two that would print alike say how sound each is to the last part in a hundred
  const twice = (text: string) => lines.filter((l) => l.text === text).length > 1;
  const said = lines.map((l) => twice(l.text) && l.cond !== null ? `${l.text}, ${Math.round(l.cond)} in 100` : l.text);
  const more = found.length > LIST_MAX ? `\n  …and ${found.length - LIST_MAX} more. Say where it is, or more of its name.` : "";
  return `Which one?\n${said.slice(0, LIST_MAX).map((l, i) => `  ${i + 1}. ${l}`).join("\n")}${more}\n('${verb} 2' ${verb === "look" ? "reads" : "is"} the second.)${verb === "look" ? alsoHere(z, s, found.slice(0, LIST_MAX)) : ""}`;
}

/** Read the one thing found, or ask which. */
export async function answer(z: ZoneDO, s: Session, found: Candidate[], as?: string): Promise<void> {
  if (found.length === 1) { s.lookPick = undefined; s.invAsked = false; return z.send(s, await read(z, s, found[0]), as); }
  await ask(z, s, found, "look", as);
}
async function ask(z: ZoneDO, s: Session, found: Candidate[], verb: string, as?: string): Promise<void> {
  s.invAsked = false;
  s.lookPick = { room: s.roomId, from: found.slice(0, LIST_MAX), at: Date.now() };
  z.send(s, await choices(z, s, found, verb), as);
}

/** The same thing, found again where it was, or why not. Never its twin. */
async function again(z: ZoneDO, s: Session, c: Candidate, room: string): Promise<Candidate | string | null> {
  const shut = barred(z, s, placeOf(c));
  if (shut) return shut;
  if (c.kind === "floor" && room !== s.roomId) return null;
  // worn or put in the pack since, it is still on you and still that row
  const onBody = c.kind === "owned" && (c.place === "pack" || c.place === "equipped");
  const here = await reachAll(z, s, onBody ? [c.place, c.place === "pack" ? "equipped" : "pack"] : [placeOf(c)]);
  // a counted stack is still that stack when the piece that spoke for it has been used
  const pile = c.kind === "owned" && !!c.more && isLoose(z, c.item);
  return here.find((h) => h.kind === "owned" && c.kind === "owned" ? c.rows.includes(h.item.rowId) || (pile && h.item.itemId === c.item.itemId && isLoose(z, h.item))
    : h.kind === "floor" && c.kind === "floor" ? h.itemId === c.itemId && h.inst === c.inst && h.sig === c.sig
    : h.kind === c.kind && h.kind !== "owned" && h.kind !== "floor" && idOf(h) === idOf(c)) ?? null;
}

// ---- BEFORE IT IS BROKEN, DROPPED, MADE OR THROWN ------------------------------------------
/** The one thing this act is meant for. A number off the last list, a mint, 'pack' or
 *  'equipped' before the name, or a name only one thing answers to. Null when it has
 *  already answered: it asked which, or said the thing has moved. "none" when nothing
 *  fits. `prefer` narrows to what the act can use, if any of it can be used.
 *  `keep` picks for you instead of asking: the first by its order. */
export async function choose(z: ZoneDO, s: Session, arg: string, verb: string, places: Place[],
  how: { prefer?: (c: Candidate) => boolean; keep?: (a: Candidate, b: Candidate) => number } = {}): Promise<Candidate | "none" | null> {
  const a = arg.trim().toLowerCase();
  if (/^\d{1,3}$/.test(a)) {
    const pick = s.lookPick;
    if (!pick || Date.now() - pick.at > PICK_LIVES_MS) { z.send(s, "Which one? Say it by name."); return null; }
    const c = pick.from[Number(a) - 1];
    if (!c) { z.send(s, `There are ${pick.from.length} to choose from.`); return null; }
    if (!places.includes(placeOf(c))) return "none";
    const now = await again(z, s, c, pick.room);
    if (now && typeof now !== "string" && placeOf(now) === placeOf(c)) return now;
    s.lookPick = undefined;
    z.send(s, typeof now === "string" ? now : "It is not where it was. Say which by name.");
    return null;
  }
  const mint = /^mint\s*#?\s*(\d+)$/.exec(a);
  const at = /^(pack|equipped|lockbox|vault|recipe)\s+(.+)$/.exec(a);
  let found: Candidate[];
  if (mint) {
    const all = await reachAll(z, s, places);
    found = all.filter((c) => c.kind === "owned" && c.item.serial === Number(mint[1]));
  } else if (at && places.includes(at[1] as Place)) found = await find(z, s, at[2], [at[1] as Place], how.prefer);
  else found = await find(z, s, a, places, how.prefer);
  if (!found.length) return "none";
  if (found.length === 1) return found[0];
  if (how.keep) return [...found].sort(how.keep)[0];
  await ask(z, s, found, verb);
  return null;
}

/** What a hand throws first: what is not worn, not sealed, and furthest gone. */
export const leastMissed = (a: Candidate, b: Candidate): number => {
  const cost = (c: Candidate) => c.kind !== "owned" ? 0 : (c.item.serial !== null ? 2000 : 0) + (c.place === "equipped" ? 1000 : 0) + c.item.condition;
  return cost(a) - cost(b);
};

const NOT_IN: Record<Place, string> = {
  pack: "There is nothing like that in your pack.", equipped: "You have nothing like that on.",
  lockbox: "The box holds nothing like that.", vault: "The vault holds nothing like that.",
  shelf: "There is nothing like that on your shelf.", ground: "Nothing like that lies here.",
  recipe: "The bench doesn't know how to make that.", stock: "The keeper has nothing like that on his shelf.",
};

/** The looks that say which thing they mean: 'look 2' off the list, 'look mint 12',
 *  'look vault mace'. True when this was one of them and it has been answered. */
export async function directed(z: ZoneDO, s: Session, arg: string, as?: string): Promise<boolean> {
  const a = arg.trim().toLowerCase();
  if (/^\d{1,3}$/.test(a) && s.invAsked) { await cmdInventory(z, s, a); return true; } // off inv's own list
  if (/^\d{1,3}$/.test(a) && s.lookPick) {
    const c = s.lookPick.from[Number(a) - 1];
    if (!c) { z.send(s, `There are ${s.lookPick.from.length} to choose from.`, as); return true; }
    const now = await again(z, s, c, s.lookPick.room);
    if (now === null) s.lookPick = undefined;
    z.send(s, now === null ? MOVED : typeof now === "string" ? now : await read(z, s, now), as);
    return true;
  }
  const mint = /^mint\s*#?\s*(\d+)$/.exec(a);
  if (mint) {
    const all = await reachAll(z, s, ["equipped", "pack", "lockbox", "vault"]);
    const found = all.filter((c) => c.kind === "owned" && c.item.serial === Number(mint[1]) && z.world!.itemTemplates.has(c.item.itemId));
    if (found.length) await answer(z, s, collapse(z, found), as);
    else z.send(s, `Nothing of yours in reach is mint #${mint[1]}.`, as);
    return true;
  }
  const m = /^(pack|equipped|lockbox|vault|recipe|ground|shelf|hatch)\s+(.+)$/.exec(a);
  if (!m) return false;
  const place = (m[1] === "hatch" ? "stock" : m[1]) as Place;
  if (place === "shelf" && !await den.shelfRows(z, s)) return false;
  const shut = barred(z, s, place);
  const found = shut ? [] : await find(z, s, m[2], [place]);
  if (found.length) await answer(z, s, found, as);
  else z.send(s, shut ?? NOT_IN[place], as);
  return true;
}

// ---- THE WINDOWS' LOOK ---------------------------------------------------------------------
/** A row in a window, read by its row id and where the window showed it, or a recipe
 *  or a thing on the keeper's shelf by its id. The words are the ones typing gives (read). A row that has moved is
 *  said to have, and the window is drawn again: never another copy in its place. */
export async function handleInspect(z: ZoneDO, s: Session, frame: { source?: unknown; row?: unknown; req?: unknown }): Promise<void> {
  const { source, row, req } = frame;
  if (typeof source !== "string" || typeof row !== "string" || !row || typeof req !== "number" || !Number.isSafeInteger(req)) return;
  if (!["pack", "lockbox", "vault", "shelf", "recipe", "stock"].includes(source)) return;
  const place = source as Place;
  const reply = (ok: boolean, text: string, stale = false) => { try { s.ws.send(JSON.stringify({ v: 0, t: "inspect", req, source, row, ok, stale, text })); } catch {} };
  const shut = barred(z, s, place);
  if (shut) return reply(false, shut);
  const box = place === "lockbox" || place === "vault" ? (await heldRows(z, s.pubkey, [place], [row])).get(row) : undefined; // just the row pressed
  const all: Candidate[] = box ? [{ kind: "owned", place: place as OwnedPlace, item: box.item, rows: [row] }]
    : place === "lockbox" || place === "vault" ? [] : await reachAll(z, s, place === "pack" ? ["pack", "equipped"] : [place]);
  const c = all.find((h) => z.world!.itemTemplates.has(idOf(h)) && (h.kind === "owned" ? h.item.rowId : idOf(h)) === row);
  if (c) return reply(true, await read(z, s, c, true));
  reply(false, MOVED, true);
  const deal = s.dealId ? z.deals.get(s.dealId) : undefined;
  if (deal?.accepted) return trade.sendDeal(z, s, deal, MOVED); // the table is drawn again, not the pack over it
  if (s.trading) return gate.sendTrade(z, s, MOVED);
  if (s.forging) return gate.sendForge(z, s, MOVED);
  if (s.away) return gate.sendBench(z, s, MOVED);
}
