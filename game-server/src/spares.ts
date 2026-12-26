// A SPARE PUT INTO ITS TWIN (rome, 2026-12-26). What is taken to the vice comes back a part of the
// way for each mend (zone-data MEND_GAIN). A second one of the same piece mends the first whole,
// anywhere, and is gone. That is what a spare is for, and what its weight on your back buys.
//
//   out in the world   the spare has to be in the pack
//   at a gate          the lockbox and the vault are in reach as well, for both of them
//
// It is asked about first, since it cannot be undone: typed, the same words again; in the
// window, a second tap. The spare taken is the one least worth keeping.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import type { CarriedItem } from "./world";
import type { Loadout } from "./loadouts";
import { voidMint } from "./world";
import { THROW_TOUGH, isLantern } from "./zone-data";
import * as inspect from "./inspect";

/** The pieces somebody has saved in a set. One of those is the last to go, and is said to be one. */
export type Kept = ReadonlySet<string>;
export const keptIn = (sets: Loadout[]): Kept => new Set(sets.flatMap((l) => Object.values(l.slots).flatMap((p) => p ? [p.row] : [])));
export const keptRows = async (z: ZoneDO, s: Session): Promise<Kept> => keptIn(await z.savedLoadouts(s.pubkey));
const NONE: Kept = new Set();
/** Who has just had something mended, for the window to sound the forge: a piece in the box or
 *  the vault is not in the pack it looks through (gate.handleBench). */
export const mendedNow = new WeakSet<Session>();

/** A piece a spare can go into, or be: gear, and not a stone or a lantern. */
const takes = (z: ZoneDO, c: CarriedItem): boolean => z.isGear(c.itemId) && !THROW_TOUGH.has(c.itemId) && !isLantern(c.itemId) && !z.stackable(c.itemId, null);
const worn = (c: CarriedItem): boolean => Math.round(c.condition) < 100;
const worth = (c: CarriedItem, kept: Kept): number => (kept.has(c.rowId) ? 8000 : 0) + (c.serial !== null ? 4000 : 0) + (c.loreId ? 2000 : 0) + (c.rolledMap?.size ? 1000 : 0) + c.condition;
const laid = (s: Session, c: CarriedItem): boolean => !!s.buying?.escrow.some((e) => e.row === c.rowId);

/** The one that would go into this piece, out of what is in reach. */
export const spareFor = (z: ZoneDO, s: Session, c: CarriedItem, from: CarriedItem[], kept: Kept = NONE): CarriedItem | undefined =>
  !takes(z, c) || !worn(c) ? undefined
    : from.filter((o) => o.itemId === c.itemId && o.rowId !== c.rowId && !o.equipped && !laid(s, o)).sort((a, b) => worth(a, kept) - worth(b, kept))[0];
/** Is there one, for whoever only carries it? */
export const carriesSpare = (z: ZoneDO, s: Session, c: CarriedItem): boolean => !!spareFor(z, s, c, s.items);

const state = (z: ZoneDO, c: CarriedItem, kept: Kept = NONE): string => [z.conditionWord(c.condition) || "sound", ...(c.serial !== null ? [`mint #${c.serial}`] : []), ...(kept.has(c.rowId) ? ["in a loadout"] : [])].join(", ");
/** What the window's button calls it. */
export const spareWord = (z: ZoneDO, c: CarriedItem, kept: Kept): string => `spare (${state(z, c, kept)})`;

const atGate = (z: ZoneDO, s: Session): boolean => !z.benchGuard(s, "bench work");
const FIGHTING = "Not while something is trying to kill you.";

/** Done. The spare leaves the pack before anything is waited for, and the two rows change together. */
async function puts(z: ZoneDO, s: Session, c: CarriedItem, spare: CarriedItem): Promise<string> {
  const i = s.items.indexOf(spare), was = c.condition, db = z.env.DB;
  if (i !== -1) s.items.splice(i, 1);
  c.condition = 100;
  try {
    await db.batch([
      db.prepare("UPDATE player_items SET condition = 100 WHERE id = ? AND pubkey = ? AND EXISTS (SELECT 1 FROM player_items WHERE id = ? AND pubkey = ?)").bind(c.rowId, s.pubkey, spare.rowId, s.pubkey),
      db.prepare("DELETE FROM player_items WHERE id = ? AND pubkey = ?").bind(spare.rowId, s.pubkey),
    ]);
  } catch (e) { // nothing was written: nothing has happened
    c.condition = was;
    if (i !== -1) s.items.splice(i, 0, spare);
    throw e;
  }
  mendedNow.add(s);
  if (spare.serial !== null) await voidMint(db, spare.serial);
  if (i !== -1) { z.sendStatus(s); z.markSimDirty(); }
  return `You take the spare to pieces, and what was still good in it goes into ${z.displayName(c)}.${spare.serial !== null ? " The gate's seal cracks as it comes apart." : ""} Sound again.`;
}

const ASKED_MS = 60_000;
const asked = new WeakMap<Session, { row: string; spare: string; at: number }>();
const WITH = /^(.*?)\s*\b(?:with|using|from)\s+(?:(?:a|an|the|my|its|other)\s+)*(?:spare|twin)s?$/i;
/** `repair axe with spare`. True: it was that, and it has been answered. */
export async function typed(z: ZoneDO, s: Session, arg: string, now = Date.now()): Promise<boolean> {
  const m = WITH.exec(arg.trim());
  if (!m) return false;
  if (z.inCombat(s)) { z.send(s, FIGHTING); return true; }
  const gate = atGate(z, s), all = gate ? (await z.gatePools(s)).flat() : s.items, kept = await keptRows(z, s);
  if (!m[1]) {
    const can = all.filter((c) => spareFor(z, s, c, all));
    const names = [...new Set(can.map((c) => z.world!.itemTemplates.get(c.itemId)!.name))];
    z.send(s, names.length ? `You have a spare for ${names.join(", ")}. (repair <which> with spare)` : "You have two of nothing that wants mending.");
    return true;
  }
  const found = await inspect.choose(z, s, m[1], "repair", gate ? ["equipped", "pack", "lockbox", "vault"] : ["equipped", "pack"], {
    prefer: (c) => c.kind === "owned" && !!spareFor(z, s, c.item, all),
    // the one on you, then the one most worth keeping
    keep: (a, b) => a.kind !== "owned" || b.kind !== "owned" ? 0 : +!!b.item.equipped - +!!a.item.equipped || worth(b.item, kept) - worth(a.item, kept),
  });
  if (!found) return true;
  if (found === "none" || found.kind !== "owned") { z.send(s, gate ? "You have nothing like that to mend." : "You carry nothing like that."); return true; }
  const c = found.item, spare = spareFor(z, s, c, all, kept);
  if (!spare) {
    z.send(s, !takes(z, c) ? "No spare would help that." : !worn(c) ? `${cap(z.displayName(c))} is sound already.` : `You have no other ${bare(z, c)} ${gate ? "that is not on you" : "in your pack"}.`);
    return true;
  }
  const before = asked.get(s);
  if (!before || before.row !== c.rowId || before.spare !== spare.rowId || now - before.at > ASKED_MS) {
    asked.set(s, { row: c.rowId, spare: spare.rowId, at: now });
    z.send(s, `${cap(z.displayName(c))} (${state(z, c)}) would be made sound, and the spare, ${z.displayName(spare)} (${state(z, spare, kept)}), would be gone for good. (the same again to do it)`);
    return true;
  }
  asked.delete(s);
  z.send(s, await puts(z, s, c, spare), "forge");
  if (!z.outOfWorld(s)) z.roomFeed(s.roomId, `${s.name} takes one thing apart to mend another.`, s.pubkey, false);
  z.sendCtx(s);
  return true;
}

/** The window's button, tapped twice. Its own row, never its twin's. */
export async function pressed(z: ZoneDO, s: Session, row: string): Promise<string> {
  if (z.inCombat(s)) return FIGHTING;
  const all = atGate(z, s) ? (await z.gatePools(s)).flat() : s.items, c = all.find((o) => o.rowId === row);
  if (!c) return "You aren't carrying that.";
  const spare = spareFor(z, s, c, all, await keptRows(z, s));
  return spare ? puts(z, s, c, spare) : "There is no spare for that.";
}
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const bare = (z: ZoneDO, c: CarriedItem): string => z.world!.itemTemplates.get(c.itemId)!.name.replace(/^(an?|the) /, "");
