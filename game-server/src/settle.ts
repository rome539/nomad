// A DEATH AND A THEFT ARE SETTLED WHOLE (2026-12-18).
//
// Both span two stores. The world (who is alive, what lies on the floor, what
// a thief holds) is saved in the zone's own storage; a wanderer's pack, tallies,
// journal and badges are rows in D1. No write covers both, so a restart between
// the two used to lose one side: a creature saved dead with its loot never paid
// out, or a stolen thing deleted from the pack and never saved on the thief.
//
// The answer is a receipt saved WITH the world. Everything a death pays is
// decided first: who is credited, which book, which steel, every item and the
// roll on it, what goes to the pack and what to the floor. The receipt rides the
// same world save that removes the creature and lays its floor, so that save
// either holds the death with its debts or does not hold the death at all. Then
// one D1 batch pays every row, guarded by the receipt's id in `settlements`: a
// batch that already ran fails on that id and is known paid, so nothing is ever
// paid twice. What a batch cannot hold (the account credit, which must read the
// book after the kill is written; the badge sent to a relay) runs after it and
// is safe to repeat. A receipt is dropped only when all of that is done, and any
// left over are finished on the next tick, or on the next wake after a restart.
//
// A theft is the same in miniature: the thief's hold (or the meal) is saved
// with a receipt naming the pack row, then the row is deleted, and the receipt
// goes. A pack read from D1 while a receipt is out leaves that row behind.
//
// A thing handed over (2026-12-24) is a death with nobody dead: what the world gives
// up (the toll box, a keeper's shelf) and the receipt for it are one save, then one
// guarded batch writes the rows. It is in the pack once it is written, and not before.

import type { ZoneDO } from "./zone";
import type { Session, Creature } from "./zone-types";
import type { MobTemplate, CarriedItem } from "./world";
import { journalLoad, creditAccount, journalTraitAdd, rolledOf } from "./world";
import { accountFull } from "./lore";
import { BOSS_BADGES, badgeD, fightersOf, sendBossBadge } from "./badges";
import { isGameKeyConfigured } from "./signing";
import { JOB_CARRIED, NOT_A_BOOK } from "./zone-data";
import { uuid } from "./rng";

/** One item a death puts in the killer's pack, its row named before it exists. */
export interface Grant { row: string; item: string; cond: number; at: number; rolled?: string; fuel?: number; journal?: string }

export interface DeathReceipt {
  id: string;          // the guard row in D1 `settlements`
  at: number;          // ms the creature fell
  killer: string;      // pubkey
  tmpl: string;        // the template killed
  level: number;       // its level, for the account test
  boss: boolean;
  region: string;      // where it fell, for the book's `met`
  assists: string[];   // live hands credited a boss assist (not the killer)
  journal?: string;    // the book in the killer's pack when it fell
  traits?: string[];   // its marks, written to the book once the account is full
  deed?: string;       // the engraved weapon's lore id
  badge?: string[];    // everyone owed the boss's badge
  grants: Grant[];
  paid?: boolean;      // the D1 batch has run
  // The book read before the kill was paid (readBook): whether this kill fills
  // the account, whether it is the first time, and whether the killer was told.
  // Unset when that read failed: the step after the batch reads the book then.
  full?: boolean;
  completes?: boolean;
  told?: boolean;
  tries?: number;      // failed attempts so far (in memory: a restart starts over)
  next?: number;       // ms before which this receipt is not tried again
}

/** Things on their way from the world into one wanderer's pack. */
export interface GiftReceipt {
  id: string;          // the guard row in D1 `settlements`
  at: number;
  owner: string;       // whoever it was given to, whatever has changed hands since
  // A job note that ended: its paper is still to be taken out of D1, and `cancelled`
  // are the handovers that must never land after. What it gave back to a shelf or a
  // floor was done in the same world save, and is never done again from here.
  closure?: { note: string; cancelled: string[] };
  grants: Grant[];
  tries?: number;
  next?: number;
}

export interface TheftReceipt { row: string; owner: string; at: number; tries?: number; next?: number }

const KEEP_GUARDS_MS = 90 * 24 * 3_600_000; // a guard row outlives any receipt that could still name it
const PRUNE_EVERY_MS = 3_600_000;
const RETRY_FIRST_MS = 15_000;
const RETRY_MAX_MS = 30 * 60_000;
const STUCK_AFTER = 8; // tries before a receipt is flagged in the log (about half an hour of failing)
const prunedAt = new WeakMap<ZoneDO, number>(); // per world: worlds sharing an isolate never wait on each other

// A failed try waits longer each time, to RETRY_MAX_MS, and is never given up:
// a receipt dropped is a reward or a theft lost. One that keeps failing is
// flagged in the log, again every STUCK_AFTER tries.
function failed(r: { tries?: number; next?: number }, what: string, id: string, e: unknown): void {
  r.tries = (r.tries ?? 0) + 1;
  r.next = Date.now() + Math.min(RETRY_FIRST_MS * 2 ** (r.tries - 1), RETRY_MAX_MS);
  if (r.tries % STUCK_AFTER === 0) console.error(`SETTLEMENT STUCK: ${what} ${id} has failed ${r.tries} times`, String(e));
  else console.log(`${what}: failed, will retry`, id, String(e));
}

// ---- deaths ----

/** Open the receipt for a final kill. Decides who is credited before anything is paid. */
export function openDeath(z: ZoneDO, killer: Session, creature: Creature, tmpl: MobTemplate): DeathReceipt {
  const boss = !!tmpl.is_boss;
  const assists = boss
    ? [...new Set(creature.hurtBy ?? [])].filter((pk) => pk !== killer.pubkey && z.sessions.has(pk))
    : [];
  const jrn = killer.items.find((c) => c.journalId && !NOT_A_BOOK.has(c.itemId));
  const deed = z.equippedItem(killer, "weapon")?.carried.loreId;
  const badge = BOSS_BADGES[tmpl.id] && isGameKeyConfigured(z.env) ? fightersOf(killer, creature.hurtBy) : [];
  return {
    id: uuid(), at: Date.now(), killer: killer.pubkey, tmpl: tmpl.id, level: tmpl.level, boss,
    region: z.regionOf(creature.roomId), assists,
    ...(jrn?.journalId ? { journal: jrn.journalId } : {}),
    ...(creature.traits?.length ? { traits: [...creature.traits] } : {}),
    ...(deed ? { deed } : {}),
    ...(badge.length ? { badge } : {}),
    grants: [],
  };
}

/** Read the book before paying: true when this kill completes an account for the
 *  first time, so it can be said beside the kill. One read for both questions;
 *  a failed read says nothing here and leaves the question to afterBatch. */
export async function readBook(z: ZoneDO, r: DeathReceipt): Promise<boolean> {
  if (!r.journal) return false;
  try {
    const db = z.env.DB;
    const [logs, held] = await db.batch([
      db.prepare("SELECT kills, studied, seen, met FROM journal_logs WHERE journal_id = ? AND template_id = ?").bind(r.journal, r.tmpl),
      db.prepare("SELECT 1 AS n FROM player_accounts WHERE pubkey = ? AND template_id = ?").bind(r.killer, r.tmpl),
    ]);
    const b = (logs?.results?.[0] ?? null) as { kills: number; studied: number; seen: string | null; met: string | null } | null;
    const before = b ? { templateId: r.tmpl, kills: b.kills, studied: !!b.studied, seen: b.seen ?? "", met: b.met ?? "" } : undefined;
    const after = before ? { ...before, kills: before.kills + 1 } : { templateId: r.tmpl, kills: 1, studied: false, seen: "", met: "" };
    r.full = accountFull(after, r.tmpl, r.level);
    r.completes = r.full && !accountFull(before, r.tmpl, r.level);
    r.told = r.completes && !held?.results?.length;
    return !!r.told;
  } catch {
    return false;
  }
}

/** Note an item already put in the killer's pack (z.reserveItem) on the receipt. */
export function owe(r: { at: number; grants: Grant[] }, c: CarriedItem): void {
  r.grants.push({
    row: c.rowId, item: c.itemId, cond: c.condition, at: c.acquiredAt ?? Math.floor(r.at / 1000),
    ...(c.rolledTraits ? { rolled: c.rolledTraits } : {}),
    ...(c.fuel ? { fuel: c.fuel } : {}),
    ...(c.journalId ? { journal: c.journalId } : {}),
  });
}

/** Save the death with its receipt, then pay it. Never throws: what is not done now is retried. */
export async function closeDeath(z: ZoneDO, r: DeathReceipt): Promise<void> {
  z.deathsOwed.push(r);
  z.markSimDirty();
  if (!(await durable(z))) {
    failed(r, "death settlement (world save)", r.id, "the world save failed");
    // The world did not take the death. Nothing is paid until it does, so
    // nothing unpaid may be carried meanwhile.
    pullGrants(z, r);
    return;
  }
  await payDeath(z, r);
}

async function payDeath(z: ZoneDO, r: DeathReceipt): Promise<boolean> {
  if (!r.paid) {
    const ran = await commitDeath(z, r);
    if (!ran) { pullGrants(z, r); return false; }
    // Paid is not saved on purpose: a replay finds the guard and goes on from here.
    r.paid = true;
    await afterCommit(z, r, ran === "now");
  }
  try {
    await afterBatch(z, r);
  } catch (e) {
    failed(r, "death settlement (after the batch)", r.id, e);
    return false;
  }
  // Gone from memory now; from the save with the next write of the world's
  // settings (simstore: a receipt leaving never forces a write of its own). A
  // restart before then replays it, finds the guard, and pays nothing twice.
  z.deathsOwed = z.deathsOwed.filter((d) => d !== r);
  return true;
}

// Every row a death pays, in one D1 transaction behind its guard. "now": this
// call ran it; "before": the guard shows an earlier call did; null: not paid.
async function commitDeath(z: ZoneDO, r: DeathReceipt): Promise<"now" | "before" | null> {
  const db = z.env.DB;
  const ops: D1PreparedStatement[] = [
    db.prepare("INSERT INTO settlements (id, at) VALUES (?, ?)").bind(r.id, r.at),
    db.prepare(`UPDATE players SET kills = kills + 1${r.boss ? ", boss_kills = boss_kills + 1" : ""} WHERE pubkey = ?`).bind(r.killer),
  ];
  for (const pk of r.assists) ops.push(db.prepare("UPDATE players SET boss_kills = boss_kills + 1 WHERE pubkey = ?").bind(pk));
  if (r.journal) {
    ops.push(db.prepare(
      "INSERT INTO journal_logs (journal_id, template_id, kills, studied, met) VALUES (?, ?, 1, 0, ?) " +
      "ON CONFLICT(journal_id, template_id) DO UPDATE SET kills = kills + 1, met = " +
      "CASE WHEN excluded.met = '' OR instr(',' || met || ',', ',' || excluded.met || ',') > 0 THEN met WHEN met = '' THEN excluded.met ELSE met || ',' || excluded.met END",
    ).bind(r.journal, r.tmpl, r.region));
  }
  if (r.deed) ops.push(db.prepare("UPDATE gear_deeds SET kills = kills + 1 WHERE lore_id = ?").bind(r.deed));
  for (const g of r.grants) ops.push(grantRow(db, r.killer, g));
  // Owed first, sent after: a badge row with no event id is sent on the next arrival.
  for (const pk of r.badge ?? []) {
    ops.push(db.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(pk, badgeD(r.tmpl), r.at));
  }
  return guarded(z, ops, r, "death settlement");
}

const grantRow = (db: D1Database, owner: string, g: Grant): D1PreparedStatement => db.prepare(
  "INSERT INTO player_items (id, pubkey, item_id, acquired_at, event_id, condition, rolled_traits, fuel, journal_id) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)",
).bind(g.row, owner, g.item, g.at, g.cond, g.rolled ?? "", g.fuel ?? 0, g.journal ?? "");

// One batch behind its guard row, which is the first of `ops`.
async function guarded(z: ZoneDO, ops: D1PreparedStatement[], r: { id: string; tries?: number; next?: number }, what: string): Promise<"now" | "before" | null> {
  const db = z.env.DB;
  try {
    await db.batch(ops);
    return "now";
  } catch (e) {
    // Either it failed, or it ran and the reply was lost, or a restart is
    // replaying a receipt that was already paid. The guard row tells them apart.
    try {
      if (await db.prepare("SELECT 1 AS n FROM settlements WHERE id = ?").bind(r.id).first()) return "before";
    } catch { /* unknown: leave it owed */ }
    failed(r, what, r.id, e);
    return null;
  }
}

// The rows are in: whoever is here now sees them.
async function afterCommit(z: ZoneDO, r: DeathReceipt, now: boolean): Promise<void> {
  const live = [r.killer, ...r.assists].map((pk) => z.sessions.get(pk)).filter((s): s is Session => !!s);
  if (live.length && now) {
    // Paid by this call: every sheet here was read before it, so each is one short.
    for (const s of live) {
      if (s.pubkey === r.killer) { s.kills += 1; if (r.boss) s.bossKills += 1; }
      else s.bossKills += 1;
    }
  } else if (live.length) {
    // Paid earlier (a lost reply, a replay): a sheet read since already counts
    // the kill and one read before does not, so read them back.
    try {
      const rows = (await z.env.DB.prepare(`SELECT pubkey, kills, boss_kills FROM players WHERE pubkey IN (${live.map(() => "?").join(",")})`)
        .bind(...live.map((s) => s.pubkey)).all<{ pubkey: string; kills: number; boss_kills: number }>()).results ?? [];
      for (const row of rows) {
        const s = z.sessions.get(row.pubkey);
        if (s) { s.kills = row.kills; s.bossKills = row.boss_kills; }
      }
    } catch { /* the sheet catches up at the next login */ }
  }
  packs(z, r.killer, r.grants);
}

// Written: into the pack of whoever it is, if they are on and have not read it back already.
function packs(z: ZoneDO, owner: string, grants: Grant[]): void {
  const s = z.sessions.get(owner);
  if (!s) return;
  let added = false;
  for (const g of grants) {
    if (s.items.some((c) => c.rowId === g.row)) continue;
    s.items.push(carriedOf(g));
    added = true;
  }
  if (added) z.sendCtx(s);
}

// What the batch cannot hold. Every step here is safe to run twice.
async function afterBatch(z: ZoneDO, r: DeathReceipt): Promise<void> {
  if (r.journal) {
    let full = r.full, completes = r.completes;
    if (full === undefined) {
      // The read before the kill failed: read the book now, with this kill in it.
      const row = (await journalLoad(z.env.DB, r.journal)).find((x) => x.templateId === r.tmpl);
      full = accountFull(row, r.tmpl, r.level);
      completes = full && !!row && !accountFull({ ...row, kills: row.kills - 1 }, r.tmpl, r.level);
    }
    // THIS kill finished the page (it was not full one kill ago): it goes to
    // the legend board, once per kind (creditAccount answers true only once).
    if (completes && await creditAccount(z.env.DB, r.killer, r.tmpl)) {
      const killer = z.sessions.get(r.killer);
      if (killer) {
        killer.accounts = (killer.accounts ?? 0) + 1;
        // Said beside the kill when the read before it knew; said now when it did not.
        if (!r.told) {
          const t = z.world?.mobTemplates.get(r.tmpl);
          z.send(killer, `That one completes your account of ${t?.name ?? "it"}.`, "study");
        }
      }
    }
    // Blood reveals the marks, once the creature's full account is written.
    if (full && r.traits) for (const t of r.traits) await journalTraitAdd(z.env.DB, r.journal, t);
  }
  if (r.badge?.length) sendBossBadge(z, r.tmpl, r.badge, (p: Promise<unknown>) => z.defer(p));
  await prune(z);
}

// Never a guard whose receipt is still out, however old it is: that one would be paid again.
// A failed hand-in save leaves a live settlement that is unsafe to pay.
// Conversely a completed payout may still be replayable from the last save.
const recorded = new WeakSet<object>();
const oldestSaved = new WeakMap<ZoneDO, number>();
export function recordJobs(z: ZoneDO): void {
  let oldest = Infinity;
  for (const t of z.jobsTaken.values()) if (t.settling) {
    recorded.add(t.settling);
    oldest = Math.min(oldest, t.at);
  }
  oldestSaved.set(z, oldest);
}
export const recordedJob = (st: object): boolean => recorded.has(st);

async function prune(z: ZoneDO): Promise<void> {
  const now = Date.now();
  if (now - (prunedAt.get(z) ?? 0) <= PRUNE_EVERY_MS) return;
  prunedAt.set(z, now);
  let oldest = Math.min(now, oldestSaved.get(z) ?? Infinity, ...z.deathsOwed.map((d) => d.at), ...z.giftsOwed.map((g) => g.at));
  for (const t of z.jobsTaken?.values() ?? []) if (t.settling) oldest = Math.min(oldest, t.at);
  await z.env.DB.prepare("DELETE FROM settlements WHERE at < ?").bind(Math.min(now - KEEP_GUARDS_MS, oldest)).run().catch(() => {});
}

function carriedOf(g: Grant): CarriedItem {
  return {
    rowId: g.row, itemId: g.item, serial: null, equipped: false, condition: g.cond, acquiredAt: g.at,
    rolledTraits: g.rolled || undefined, rolledMap: rolledOf(g.rolled),
    ...(g.fuel ? { fuel: g.fuel } : {}),
    ...(g.journal ? { journalId: g.journal } : {}),
  };
}

// An unpaid grant is not carried: it comes back when the batch runs.
function pullGrants(z: ZoneDO, r: DeathReceipt): void {
  const killer = z.sessions.get(r.killer);
  if (!killer || !r.grants.length) return;
  const rows = new Set(r.grants.map((g) => g.row));
  const before = killer.items.length;
  killer.items = killer.items.filter((c) => !rows.has(c.rowId));
  if (killer.items.length !== before) z.sendCtx(killer);
}

// ---- thefts ----

/** The thief's hold is set (or the meal eaten); save it with its receipt, then take the row. */
export async function theft(z: ZoneDO, owner: string, row: string): Promise<void> {
  const r: TheftReceipt = { row, owner, at: Date.now() };
  z.theftsOwed.push(r);
  z.markSimDirty();
  if (!(await durable(z))) { failed(r, "theft settlement (world save)", r.row, "the world save failed"); return; }
  await clearTheft(z, r);
}

/** Several things given up at once: one save with every receipt in it, then every row. */
export async function thefts(z: ZoneDO, owner: string, rows: string[]): Promise<void> {
  const rs = rows.map((row): TheftReceipt => ({ row, owner, at: Date.now() }));
  z.theftsOwed.push(...rs);
  z.markSimDirty();
  if (!(await durable(z))) { for (const r of rs) failed(r, "theft settlement (world save)", r.row, "the world save failed"); return; }
  try {
    await z.env.DB.batch(rows.map((row) => z.env.DB.prepare("DELETE FROM player_items WHERE id = ? AND pubkey = ?").bind(row, owner)));
  } catch (e) {
    for (const r of rs) failed(r, "theft settlement", r.row, e);
    return;
  }
  const gone = new Set(rs);
  z.theftsOwed = z.theftsOwed.filter((t) => !gone.has(t));
}

async function clearTheft(z: ZoneDO, r: TheftReceipt): Promise<boolean> {
  try {
    await z.env.DB.prepare("DELETE FROM player_items WHERE id = ? AND pubkey = ?").bind(r.row, r.owner).run();
  } catch (e) {
    failed(r, "theft settlement", r.row, e);
    return false;
  }
  // As a paid death: it leaves the save with the next settings write, and a
  // replay before then deletes nothing.
  z.theftsOwed = z.theftsOwed.filter((t) => t !== r);
  return true;
}

/** Pack rows a thief holds that D1 has not let go of yet. */
export function stolenRows(z: ZoneDO): Set<string> {
  return new Set(z.theftsOwed.map((t) => t.row));
}

// ---- things handed over ----

/** What has been given up to somebody and is not written in their pack yet. */
export const owedTo = (z: ZoneDO, owner: string): Grant[] => z.giftsOwed.length ? z.giftsOwed.filter((g) => g.owner === owner).flatMap((g) => g.grants) : [];

/** Hand these over. The world has let go of them, and `reserved` was put in the pack
 *  (z.reserveItem) in the same step, with nothing waited on: that is where the room was
 *  asked for. They are lifted out again here till they are written. True: they are. */
export async function gift(z: ZoneDO, s: Session, reserved: CarriedItem[]): Promise<boolean> {
  const r: GiftReceipt = { id: uuid(), at: Date.now(), owner: s.pubkey, grants: [] };
  for (const c of reserved) owe(r, c);
  const rows = new Set(reserved.map((c) => c.rowId));
  s.items = s.items.filter((c) => !rows.has(c.rowId));
  z.giftsOwed.push(r);
  z.markSimDirty();
  if (!(await durable(z))) { failed(r, "gift settlement (world save)", r.id, "the world save failed"); return false; }
  return payGift(z, r);
}

/** One thing for another: `rows` are out of the pack already, and what is got for them is in
 *  it (reserveItem). What went and what is owed are one save, so neither goes without the other. */
export async function swap(z: ZoneDO, s: Session, rows: string[], reserved: CarriedItem[]): Promise<boolean> {
  const rs = rows.map((row): TheftReceipt => ({ row, owner: s.pubkey, at: Date.now() }));
  z.theftsOwed.push(...rs);
  const got = await gift(z, s, reserved);
  if (got) for (const r of rs) await clearTheft(z, r); // else finishOwed has them, once the world is saved
  return got;
}

export function closeJob(z: ZoneDO, note: string, owner: string): void {
  const cancelled: string[] = [];
  // Replace the receipt, never an array already submitted to D1. payGift
  // checks receipt identity again after its await before touching a pack.
  const keep: GiftReceipt[] = [];
  for (const g of z.giftsOwed) {
    const grants = g.grants.filter(x => x.journal !== note || !JOB_CARRIED.has(x.item));
    if (grants.length === g.grants.length) { keep.push(g); continue; }
    cancelled.push(g.id);
    if (grants.length) keep.push({ ...g, grants });
  }
  keep.push({ id: "close:" + note, owner, at: Date.now(), grants: [], closure: { note, cancelled } });
  z.giftsOwed = keep;
}

/** One thing a job pays: `held` is its place in the pack, or null for the vault. */
export interface Reward { item: string; row: string; journal?: string; held: CarriedItem | null }

/** Ask the pack for room by its own rules. Out of it again at once: nothing is carried till it is written. */
export function holdReward(z: ZoneDO, s: Session, item: string, row: string, journal = ""): CarriedItem | null {
  return z.reserveItem(s, item, { condition: 100, rowId: row, journalId: journal || undefined });
}
export function letGo(s: Session, rewards: Reward[]): void {
  const held = new Set(rewards.map((r) => r.held));
  s.items = s.items.filter((c) => !held.has(c));
}

// A reward row can be spent, dropped or renamed. Its guard cannot. Everything goes
// in one batch, so all of it is written or none is, and it reaches the pack only
// after, including when the batch ran and its reply was lost.
export async function jobRewards(z: ZoneDO, s: Session, rewards: Reward[]): Promise<void> {
  if (!rewards.length) return;
  const db = z.env.DB, now = Date.now();
  let live: Set<string> | undefined; // after a lost reply: what is still in the pack
  try {
    await db.batch(rewards.flatMap(({ item, row, journal, held }) => [
      db.prepare("INSERT INTO settlements (id, at) VALUES (?, ?)").bind("pay:" + row, now),
      db.prepare("INSERT INTO player_items (id, pubkey, item_id, acquired_at, event_id, condition, rolled_traits, fuel, journal_id, container, container_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)")
        .bind(row, s.pubkey, item, held?.acquiredAt ?? Math.floor(now / 1000), 100, "", held?.fuel ?? 0, journal ?? "", held ? "" : "vault", held ? null : now),
    ]));
  } catch (e) {
    if (!await db.prepare("SELECT 1 FROM settlements WHERE id = ?").bind("pay:" + rewards[0]!.row).first()) throw e;
    const rows = await db.prepare("SELECT id FROM player_items WHERE pubkey = ? AND container = '' AND id IN (SELECT value FROM json_each(?))")
      .bind(s.pubkey, JSON.stringify(rewards.map((r) => r.row))).all<{ id: string }>();
    live = new Set((rows.results ?? []).map((r) => r.id));
  }
  for (const { row, held } of rewards) if (held && (!live || live.has(row)) && !s.items.some((c) => c.rowId === row)) s.items.push(held);
}

async function finishClosure(z: ZoneDO, r: GiftReceipt): Promise<boolean> {
  const c = r.closure!, db = z.env.DB;
  // If a mixed gift remains, let it commit the unrelated grants first.
  if (z.giftsOwed.some(g => c.cancelled.includes(g.id))) return false;
  try {
    const del = db.prepare("DELETE FROM player_items WHERE journal_id = ? AND journal_id != '' AND item_id IN (?, ?, ?)").bind(c.note, ...JOB_CARRIED);
    // Fence even a submitted acceptance that arrives AFTER cleanup.
    if (c.cancelled.length) await db.batch([...c.cancelled.map(id =>
      db.prepare("INSERT OR IGNORE INTO settlements (id, at) VALUES (?, ?)").bind(id, r.at)), del]);
    else await del.run();
  } catch (e) { failed(r, "job cleanup", r.id, e); return false; }
  z.giftsOwed = z.giftsOwed.filter(g => g !== r);
  z.markSimDirty();
  return true;
}

async function payGift(z: ZoneDO, r: GiftReceipt): Promise<boolean> {
  if (!z.giftsOwed.includes(r)) return false;
  if (r.closure) return finishClosure(z, r);
  const db = z.env.DB;
  const ops = [db.prepare("INSERT INTO settlements (id, at) VALUES (?, ?)").bind(r.id, r.at), ...r.grants.map((g) => grantRow(db, r.owner, g))];
  const ran = await guarded(z, ops, r, "gift settlement");
  if (!ran) return false;
  // Paid by an earlier try: some of it may have been used or dropped since, so the rows say what is left.
  let there = r.grants;
  if (ran === "before" && z.sessions.has(r.owner)) {
    try {
      const have = await db.prepare(`SELECT id FROM player_items WHERE pubkey = ? AND container = '' AND id IN (${r.grants.map(() => "?").join(",")})`)
        .bind(r.owner, ...r.grants.map((g) => g.row)).all<{ id: string }>();
      const ids = new Set((have.results ?? []).map((x) => x.id));
      there = r.grants.filter((g) => ids.has(g.row));
    } catch { there = []; /* the pack is read again at the next login */ }
  }
  if (!z.giftsOwed.includes(r)) return true; // finished by another hand meanwhile
  z.giftsOwed = z.giftsOwed.filter((g) => g !== r);
  packs(z, r.owner, there);
  await prune(z);
  return true;
}

// ---- the rest ----

// The world save, and then the storage's own confirmation that it is down.
async function durable(z: ZoneDO): Promise<boolean> {
  try {
    await z.durableSave();
    return true;
  } catch (e) {
    console.log("settlement: world save failed", String(e));
    return false;
  }
}

/** Finish whatever is still owed. `waking`: everything, now, before any pack is
 *  read; otherwise only the receipts whose wait is up. */
export async function finishOwed(z: ZoneDO, waking = false): Promise<void> {
  if (!z.deathsOwed.length && !z.theftsOwed.length && !z.giftsOwed.length) return;
  const now = Date.now();
  const due = (r: { next?: number }) => waking || (r.next ?? 0) <= now;
  const thefts = z.theftsOwed.filter(due), deaths = z.deathsOwed.filter(due), gifts = z.giftsOwed.filter(due);
  if (!thefts.length && !deaths.length && !gifts.length) return;
  // A receipt is only acted on once the world that holds it is saved. On a wake
  // they were just read from the save, and a save here would stamp the clock
  // before the night is replayed (zone.persist keepClock), so none is made.
  if (!waking && !(await durable(z))) {
    for (const r of [...thefts, ...deaths, ...gifts]) failed(r, "settlement (world save)", "id" in r ? r.id : r.row, "the world save failed");
    return;
  }
  for (const t of thefts) await clearTheft(z, t);
  for (const d of deaths) await payDeath(z, d);
  for (const g of gifts) await payGift(z, g);
}
