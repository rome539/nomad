// D1 is the ownership ledger. The zone serializes commands, but a stale
// socket or a retry can still name a row that no longer belongs here.
import type { ZoneDO } from "./zone";
import type { CarriedItem } from "./world";
import { isGameKeyConfigured, signLootEvent } from "./signing";
import { uuid } from "./rng";
import { nowSec } from "./util";

export type Place = "" | "lockbox" | "vault";
export type Source = { item: CarriedItem; from: string };
export type Delivery = { item: CarriedItem; to: "" | "vault" };
export type Move = Source & { dest: CarriedItem; to: Place };

// A zero-row UPDATE/DELETE succeeds in SQLite. Raise a statement error
// inside the D1 batch so an ownership mismatch rolls back the entire batch.
// SQLite evaluates only the selected CASE branch.
function requireRows(db: D1Database, sql: string, ...args: (string | number)[]) {
  return db.prepare(`SELECT CASE WHEN (${sql}) THEN 1 ELSE json('stale inventory') END AS valid`).bind(...args);
}

function checkItems(db: D1Database, owner: string, rows: Source[]) {
  if (!rows.length || new Set(rows.map(r => r.item.rowId)).size !== rows.length) {
    throw new Error("Missing or repeated payment or transfer row");
  }
  const expected = rows.map(({ item: c, from }) => [c.rowId, from, c.itemId, c.serial, c.equipped ? 1 : 0]);
  return requireRows(db, `SELECT count(*) = ? FROM json_each(?) e
    CROSS JOIN player_items p ON p.id = json_extract(e.value,'$[0]')
    WHERE p.pubkey = ? AND p.container = json_extract(e.value,'$[1]')
      AND p.item_id = json_extract(e.value,'$[2]') AND p.signed_serial IS json_extract(e.value,'$[3]')
      AND p.equipped = json_extract(e.value,'$[4]')`, rows.length, JSON.stringify(expected), owner);
}

// Only private copies of items are edited here. Sign with the expected
// serial, let SQLite allocate it, and verify the allocation in the same
// transaction. A competing mint must abort the sale, never mislabel gear.
async function seals(z: ZoneDO, owner: string, items: CarriedItem[], ops: D1PreparedStatement[]) {
  if (!items.length) return;
  const db = z.env.DB;
  const last = await db.prepare(`SELECT max(COALESCE((SELECT seq FROM sqlite_sequence WHERE name='mints'),0),
    COALESCE((SELECT MAX(serial) FROM mints),0)) AS n`).first<{ n: number }>();
  if (!last || !Number.isSafeInteger(last.n + items.length)) throw new Error("Cannot read mint ledger");
  let serial = last.n;
  for (const c of items) {
    const t = z.world!.itemTemplates.get(c.itemId)!;
    c.serial = ++serial;
    const event = isGameKeyConfigured(z.env) ? signLootEvent(z.env, {
      pubkey: owner, lootId: c.rowId, itemId: c.itemId, name: t.name,
      rarity: t.rarity, zone: z.world!.zone, serial,
    }).id : null;
    ops.push(db.prepare("INSERT INTO mints (loot_id,item_id,rarity,pubkey,minted_at,event_id) VALUES (?,?,?,?,?,?)")
      .bind(c.rowId, c.itemId, t.rarity, owner, nowSec(), event));
    if (!z.isGear(c.itemId)) continue;
    if (!c.loreId) {
      c.loreId = uuid();
      ops.push(db.prepare("INSERT INTO gear_deeds (lore_id,item_id,owners,last_owner,engraved_at) VALUES (?,?,1,?,?)")
        .bind(c.loreId, c.itemId, owner, nowSec()));
    } else {
      ops.push(db.prepare("UPDATE gear_deeds SET owners=owners+1,last_owner=? WHERE lore_id=? AND last_owner!=?")
        .bind(owner, c.loreId, owner));
    }
  }
  ops.push(requireRows(db, "SELECT MAX(serial) = ? FROM mints", serial));
}

export type Spill = { room: string; items: { id: string; jid?: string }[] };

// One zone serializes every transfer. Its last receipt doubles as the
// delivery record for the rare purchase that spills onto the floor.
export async function recoverGate(z: ZoneDO) {
  // Fence any in-flight request from a dead instance before loading packs.
  // Rotating the writer token must never change a pending delivery's id.
  const next = uuid();
  const row = await z.env.DB.prepare(`INSERT INTO gate_transfers(zone,token) VALUES (?,?)
    ON CONFLICT(zone) DO UPDATE SET token=excluded.token RETURNING delivery`)
    .bind(z.world!.zone, next).first<{ delivery: string | null }>();
  if (!row) throw new Error("Cannot open gate ledger");
  z.gateToken = next;
  if (row.delivery) {
    const spill: Spill & { token: string } = JSON.parse(row.delivery);
    await z.deliverGate(spill.token, spill, true);
  }
}

async function commit(z: ZoneDO, ops: D1PreparedStatement[], publish: () => void, spill?: Spill) {
  const db = z.env.DB;
  const zone = z.world!.zone;
  const previous = z.gateToken;
  const token = uuid();
  ops.push(db.prepare("UPDATE gate_transfers SET token=?, delivery=? WHERE zone=? AND token=?")
    .bind(token, spill ? JSON.stringify({ ...spill, token }) : null, zone, previous));
  ops.push(requireRows(db, "SELECT token=? FROM gate_transfers WHERE zone=?", token, zone));

  const finish = async () => {
    z.gateToken = token;
    try {
      publish();
    } finally {
      if (spill) await z.finishGateDelivery(token, spill);
    }
  };
  try {
    await db.batch(ops);
  } catch (error) {
    // Resolve the outcome on the primary. If this request gets there first,
    // advance the old token so a delayed batch cannot later spend the items.
    // Repeating this resolution is safe even if its own response was lost.
    const cancelled = uuid();
    const resolve = async () => {
      const row = await db.prepare(`UPDATE gate_transfers SET
          delivery=CASE WHEN token=? THEN NULL ELSE delivery END,
          token=CASE WHEN token=? THEN ? ELSE token END
        WHERE zone=? RETURNING token`).bind(previous, previous, cancelled, zone).first<{ token: string }>();
      if (row?.token === token) return true;
      if (row?.token !== cancelled) throw new Error("Unresolved gate transfer");
      z.gateToken = cancelled;
      return false;
    };
    let committed: boolean;
    try {
      committed = await resolve();
    } catch {
      try {
        committed = await resolve();
      } catch (unavailable) {
        // Keep the prepared pack private until the outcome is known. A cold
        // wake instead reads the inventory from D1 and recovers its delivery.
        z.deferGateRecovery(async () => { if (await resolve()) await finish(); });
        throw unavailable;
      }
    }
    if (!committed) throw error;
  }
  await finish();
}

export async function moveItems(z: ZoneDO, owner: string, moves: Move[], publish: () => void) {
  const db = z.env.DB;
  const ops = [checkItems(db, owner, moves)];
  await seals(z, owner, moves.filter(m => m.to === "vault" && m.dest.serial === null
    && !z.stackable(m.dest.itemId, null, m.dest.journalId)).map(m => m.dest), ops);
  const at = Date.now();
  const rows = JSON.stringify(moves.map(({ dest: c, from, to }) => {
    c.containerAt = at;
    const wear = to && z.isGear(c.itemId) ? Math.max(0, Math.round(c.condition)) : null;
    return [c.rowId, from, to, c.serial, c.loreId ?? null, wear];
  }));
  // Unary + disqualifies the owner index for this UPDATE. Drive the join
  // from the short JSON list and seek each primary key even before ANALYZE.
  // pubkey is TEXT and bound as a string. Keep both ownership guards.
  ops.push(db.prepare(`UPDATE player_items SET container=json_extract(e.value,'$[2]'),
    container_at=?, equipped=0, signed_serial=json_extract(e.value,'$[3]'),
    lore_id=COALESCE(json_extract(e.value,'$[4]'),lore_id),
    condition=COALESCE(json_extract(e.value,'$[5]'),condition)
    FROM json_each(?) e WHERE player_items.id=json_extract(e.value,'$[0]')
    AND +pubkey=? AND container=json_extract(e.value,'$[1]')`).bind(at, rows, owner));
  const moved = `SELECT count(*) = ? FROM json_each(?) e CROSS JOIN player_items p ON p.id=json_extract(e.value,'$[0]')
    WHERE p.pubkey=? AND p.container=json_extract(e.value,'$[2]') AND p.container_at=?
    AND p.signed_serial IS json_extract(e.value,'$[3]') AND p.equipped=0`;
  ops.push(requireRows(db, moved, moves.length, rows, owner, at));
  await commit(z, ops, publish);
}

export async function settleItems(z: ZoneDO, owner: string, payment: Source[], sold: Map<string, number>, goods: Delivery[], publish: () => void, spill?: Spill) {
  const db = z.env.DB;
  const ops = [checkItems(db, owner, payment)];
  for (const [id, n] of sold) {
    ops.push(db.prepare(`INSERT INTO keeper_known (pubkey,item_id,sold) VALUES (?,?,?)
      ON CONFLICT(pubkey,item_id) DO UPDATE SET sold = sold + excluded.sold`).bind(owner, id, n));
  }
  const ids = JSON.stringify(payment.map(p => p.item.rowId));
  const serials = payment.flatMap(p => p.item.serial === null ? [] : [p.item.serial]);
  if (serials.length) ops.push(db.prepare("UPDATE mints SET voided_at=? WHERE serial IN (SELECT value FROM json_each(?))")
    .bind(nowSec(), JSON.stringify(serials)));
  ops.push(db.prepare("DELETE FROM player_items WHERE pubkey=? AND id IN (SELECT value FROM json_each(?))").bind(owner, ids));
  ops.push(requireRows(db, "SELECT NOT EXISTS (SELECT 1 FROM player_items WHERE id IN (SELECT value FROM json_each(?)))", ids));
  await seals(z, owner, goods.map(g => g.item).filter(c => !z.stackable(c.itemId, c.serial, c.journalId)), ops);
  if (goods.length) {
    // One bound JSON array avoids the parameter limit on large carts.
    const at = Date.now();
    const rows = goods.map(({ item: c, to }) => [c.rowId, c.itemId, c.acquiredAt, c.condition, c.serial,
      c.loreId ?? null, c.journalId ?? "", c.fuel ?? 0, to, to ? at : null]);
    ops.push(db.prepare(`INSERT INTO player_items
      (id,pubkey,item_id,acquired_at,condition,signed_serial,lore_id,journal_id,fuel,container,container_at)
      SELECT json_extract(value,'$[0]'), ?, json_extract(value,'$[1]'), json_extract(value,'$[2]'),
        json_extract(value,'$[3]'), json_extract(value,'$[4]'), json_extract(value,'$[5]'),
        json_extract(value,'$[6]'), json_extract(value,'$[7]'), json_extract(value,'$[8]'),
        json_extract(value,'$[9]') FROM json_each(?)`).bind(owner, JSON.stringify(rows)));
    ops.push(checkItems(db, owner, goods.map(g => ({ item: g.item, from: g.to }))));
  }
  await commit(z, ops, publish, spill);
}
