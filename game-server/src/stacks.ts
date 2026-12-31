// A KEEPING, READ BY THE STACK. The lockbox, the vault and a den's shelf hold
// loose stuff without limit, a saved row to each piece, and a window that shows
// "scrap (x800)" has no use for eight hundred rows. These reads let the database
// do the counting: a stack comes back as its OLDEST piece with `n` on it, and
// everything that is one of a kind (gear, maps, books, food on its way to
// rotting) comes back as itself. Nothing about what is saved changes: whoever
// moves, spends or burns from a stack asks for real rows first (stackRows).
import type { Session } from "./zone-types";
import type { ZoneDO } from "./zone";
import { BOX_COLS, boxItem, removeItemRows, type BoxRow, type CarriedItem } from "./world";
import { closedCargo, perishes, rottedAway } from "./containers";
import { DEEP_HEART, ROCK_ID } from "./zone-data";

/** How many pieces a row of a keeping stands for. */
export const many = (c: CarriedItem): number => c.n ?? 1;
/** ...and how many of those are not lying on the keeper's counter. */
export const unlaid = (c: CarriedItem): number => many(c) - (c.laid ?? 0);

// The kinds that stack with nothing to tell two copies apart, worked out once
// per loaded world. The same test as inspect.stackKey: food that turns and the
// heart are told apart by their age, so they are read piece by piece.
const kinds = new WeakMap<object, string>();
const plainKind = (z: ZoneDO, id: string): boolean => z.stackable(id, null) && !perishes(z, id) && id !== DEEP_HEART;
function stackKinds(z: ZoneDO): string {
  const t = z.world!.itemTemplates;
  let out = kinds.get(t);
  if (out === undefined) kinds.set(t, out = JSON.stringify([...t.keys()].filter((id) => plainKind(z, id))));
  return out;
}
/** A piece with nothing of its own on it: the only sort that is ever counted. */
export const isLoose = (z: ZoneDO, c: CarriedItem): boolean =>
  plainKind(z, c.itemId) && c.serial === null && !c.journalId && !c.inviteCode && !c.loreId && !c.rolledTraits && !c.fuel;
const LOOSE = "signed_serial IS NULL AND journal_id = '' AND invite_code = '' AND IFNULL(lore_id, '') = '' AND IFNULL(rolled_traits, '') = '' AND IFNULL(fuel, 0) = 0";

async function sound(z: ZoneDO, container: string, held: CarriedItem[]): Promise<CarriedItem[]> {
  const out: CarriedItem[] = [], gone: string[] = [];
  for (const c of held) {
    if (closedCargo(z, c)) continue;
    if (rottedAway(z, c.itemId, c.acquiredAt, container)) gone.push(c.rowId);
    else out.push(c);
  }
  await removeItemRows(z.env.DB, gone);
  return out;
}

/** Everything in these keepings by the stack, oldest first, in one trip. `laid`:
 *  rows on the keeper's counter, counted apart. `only`: no other kinds than these. */
export async function loadHeld(z: ZoneDO, pubkey: string, containers: string[], opts: { laid?: string[]; only?: string[] } = {}): Promise<CarriedItem[][]> {
  // One MIN() in a grouped SELECT hands back the rest of the row that holds it
  // (SQLite, "bare columns"), so the row that speaks for a stack is its oldest.
  const args: string[] = [JSON.stringify(opts.laid ?? []), pubkey, JSON.stringify(containers)];
  if (opts.only) args.push(JSON.stringify(opts.only));
  const rows = await z.env.DB.prepare(`SELECT ${BOX_COLS.replace("acquired_at", "MIN(acquired_at) AS acquired_at")}, container, COUNT(*) AS n,
      SUM(id IN (SELECT value FROM json_each(?))) AS laid
    FROM player_items WHERE pubkey = ? AND container IN (SELECT value FROM json_each(?))${opts.only ? " AND item_id IN (SELECT value FROM json_each(?))" : ""}
    GROUP BY container, CASE WHEN ${LOOSE} AND item_id IN (SELECT value FROM json_each(?)) THEN 's:' || item_id ELSE 'r:' || id END
    ORDER BY acquired_at, rowid`).bind(...args, stackKinds(z)).raw<[...BoxRow, string, number, number]>();
  const out = containers.map((): CarriedItem[] => []);
  for (const r of rows) {
    const c = boxItem(r as unknown as BoxRow);
    if (r[12] > 1) c.n = r[12];
    if (r[13] > 0) c.laid = r[13];
    out[containers.indexOf(r[11])].push(c);
  }
  for (let i = 0; i < out.length; i++) out[i] = await sound(z, containers[i], out[i]);
  return out;
}

/** Real rows out of the stack `like` belongs to: up to `limit`, oldest first. */
export async function stackRows(z: ZoneDO, pubkey: string, container: string, like: CarriedItem, limit: number, skip: string[] = []): Promise<CarriedItem[]> {
  if (limit <= 0 || !isLoose(z, like)) return [];
  const rows = await z.env.DB.prepare(`SELECT ${BOX_COLS} FROM player_items WHERE pubkey = ? AND container = ? AND item_id = ? AND ${LOOSE}
    AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY acquired_at, rowid LIMIT ?`)
    .bind(pubkey, container, like.itemId, JSON.stringify(skip), limit).raw<BoxRow>();
  return rows.map(boxItem);
}

export type Held = Map<string, { item: CarriedItem; from: string }>;
/** These very rows, wherever among these keepings each one lies. With `count`, the
 *  oldest others of the stack they belong to come too, up to that many in all: both
 *  asked at once, so a pile costs no more waiting than a piece. If the rows named
 *  have gone from these keepings, so has the stack, and nothing comes. */
export async function heldRows(z: ZoneDO, pubkey: string, containers: string[], ids: string[], count = 0): Promise<Held> {
  const out: Held = new Map();
  if (!ids.length || !containers.length) return out;
  const DB = z.env.DB, named = JSON.stringify(ids), boxes = JSON.stringify(containers);
  const [rows, more] = await Promise.all([
    DB.prepare(`SELECT ${BOX_COLS}, container FROM player_items WHERE id IN (SELECT value FROM json_each(?))
    AND +pubkey = ? AND container IN (SELECT value FROM json_each(?))`).bind(named, pubkey, boxes).raw<[...BoxRow, string]>(),
    count > ids.length ? DB.prepare(`SELECT ${BOX_COLS}, container FROM player_items WHERE pubkey = ?
    AND (container, item_id) = (SELECT container, item_id FROM player_items WHERE id IN (SELECT value FROM json_each(?))
      AND +pubkey = ? AND container IN (SELECT value FROM json_each(?)) AND ${LOOSE} LIMIT 1)
    AND ${LOOSE} AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY acquired_at, rowid LIMIT ?`)
      .bind(pubkey, named, pubkey, boxes, named, count - ids.length).raw<[...BoxRow, string]>() : [],
  ]);
  const kin = more.length && isLoose(z, boxItem(more[0] as unknown as BoxRow)) ? more : []; // food that turns is no stack
  for (const r of [...rows, ...kin]) {
    const from = r[11], [item] = await sound(z, from, [boxItem(r as unknown as BoxRow)]);
    if (item) out.set(item.rowId, { item, from });
  }
  return out;
}

/** Pieces of one kind to lay on the counter, unsealed first and then oldest: enough
 *  for a fistful, or every one of a kind whose copies differ (gear, food that turns). */
export async function handful(z: ZoneDO, pubkey: string, container: string, itemId: string, n: number, skip: string[]): Promise<CarriedItem[]> {
  const rows = await z.env.DB.prepare(`SELECT ${BOX_COLS} FROM player_items WHERE pubkey = ? AND container = ? AND item_id = ?
    AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY signed_serial IS NOT NULL, acquired_at, rowid LIMIT ?`)
    .bind(pubkey, container, itemId, JSON.stringify(skip), plainKind(z, itemId) ? n : -1).raw<BoxRow>();
  return sound(z, container, rows.map(boxItem));
}

/** Spent by the count, seal or no seal. A loose rock is, though it is a weapon as well: the vault
 *  seals it on the way in, and a sealed rock is still a rock (what worked stone is mended with). */
export const isStuff = (z: ZoneDO, itemId: string): boolean => z.stackable(itemId, null) || itemId === ROCK_ID;

/** Read-only repair and forge count. Containers report partial escrow on
 * the stack itself. Pack pieces must be checked against the open cart. */
export function escrowRows(session: Session): ReadonlySet<string> | undefined {
  const laid = session.buying?.escrow;
  if (!laid?.length) return;
  const rows = new Set<string>();
  for (const e of laid) rows.add(e.row);
  return rows;
}
export function looseCount(z: ZoneDO, c: CarriedItem, laid: ReadonlySet<string> | undefined, fungible?: boolean): number {
  if (c.equipped || (c.serial !== null && !(fungible ?? isStuff(z, c.itemId)))) return 0;
  if (c.laid === undefined && laid?.has(c.rowId)) return 0;
  return unlaid(c);
}

/** What a hand reaching for n of a kind takes, oldest first. A stray seal does not
 *  hide a loose thing (zone.takeLooseAcross), but it does hold a piece of gear back.
 *  `skip`: rows on the keeper's counter. */
export async function kindRows(z: ZoneDO, pubkey: string, container: string, itemId: string, n: number, skip: string[] = []): Promise<CarriedItem[]> {
  const loose = isStuff(z, itemId);
  const turns = perishes(z, itemId); // some of it may be rotten: read it all, then count off
  const rows = await z.env.DB.prepare(`SELECT ${BOX_COLS} FROM player_items WHERE pubkey = ? AND container = ? AND item_id = ?${loose ? "" : " AND signed_serial IS NULL"} AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY acquired_at, rowid LIMIT ?`)
    .bind(pubkey, container, itemId, JSON.stringify(skip), turns ? -1 : n).raw<BoxRow>();
  return (await sound(z, container, rows.map(boxItem))).slice(0, n);
}
