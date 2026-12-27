// Wanderer-to-wanderer trade, lifted out of the ZoneDO monolith the same way
// as gate.ts/pvp.ts: free functions taking the ZoneDO instance as `z`. Unlike
// every gate modal (barter/stash/vault/forge), this one works ANYWHERE two
// wanderers share a room OR the gatehouse — so it never sets `away`. A deal
// is not a shield: nothing here makes either side untouchable, and drawing
// steel on either end cancels it (sweepCombatDeals). No currency — item for
// item only — and nothing here ever reaches a relay; it's a room-local
// handshake, same law as the gatehouse's own talk.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { loadContainer } from "./containers";
import { type CarriedItem, deedsOwner, transferItems } from "./world";
import { uuid } from "./rng";
import { PACK_CAP, PACK_FOOD_CAP, PACK_TORCH_CAP, PACK_DRESSING_CAP, TORCH_ITEM } from "./zone-data";
import { keyOf, alike, tagsOf } from "./inspect";
import { copyCounts } from "./lore";
import { gatehouseFolk, gatehouseFeed, dealSort } from "./gate";
import { findPlayerIn } from "./verbs";

// One copy on the table, and how it read when it was laid there (2026-12-08): both
// sides see its own name, wear and seal, and a hand is only shaken on that.
export interface DealItem {
  rowId: string;
  itemId: string;
  name?: string;
  tag?: string;
  stat?: string; // its numbers and every trait, this copy's rolls too (zone.heldStat)
  pool?: "" | "lockbox" | "vault"; // where its owner keeps it, so their own window can read it
}
const statOf = (z: ZoneDO, c: CarriedItem): string => z.heldStat(c).replace(/^ \(|\)$/g, "");
// A map or a journal says how much is in it, as the pack does.
async function laid(z: ZoneDO, owner: Session, c: CarriedItem): Promise<DealItem> {
  const count = (await copyCounts(z, owner, [c])).get(c.rowId) ?? "";
  return { rowId: c.rowId, itemId: c.itemId, name: z.displayName(c) + count, tag: tagsOf(z, c.itemId, c, false).join(", "), stat: statOf(z, c) };
}
async function changed(z: ZoneDO, owner: Session, offer: DealItem[], held: CarriedItem[]): Promise<boolean> {
  for (const [i, o] of offer.entries()) {
    if (o.name === undefined) continue;
    const now = await laid(z, owner, held[i]!);
    if (now.name !== o.name || now.tag !== o.tag || now.stat !== o.stat) return true;
  }
  return false;
}

export interface Deal {
  id: string;
  aPk: string; // the one who asked
  bPk: string; // the one who was asked — only they can accept/decline
  accepted: boolean; // the ask, answered — false = a request notice only, no modal yet
  roomId: string; // where it opened — an in-world deal must stay put to settle
  gatehouse: boolean; // opened in the gatehouse: the vault joins the offer pool
  offerA: DealItem[];
  offerB: DealItem[];
  confirmA: boolean;
  confirmB: boolean;
  settling?: boolean; // re-entrancy guard around the DB write (STANDING LESSON, c336ef9: never let two triggers cross an env.DB await on the same state)
}

function otherOf(deal: Deal, pubkey: string): string {
  return deal.aPk === pubkey ? deal.bPk : deal.aPk;
}

// Trade whatever's off your body — sealed goods and a journal's pages
// included, just not gear you're currently wearing. A seal isn't cracked by
// a willing trade the way death cracks it: the title just changes hands
// (transferItems never touches the mint row, same as the deed doesn't when a
// sealing hand changes, world.ts's deedsOwner). A journal's logs/ink are
// keyed to its journalId, not a pubkey, so they simply ride along. Worn gear
// stays off the table — rome's call: nobody should be able to trade away
// what's on their back mid-deal.
function tradeable(c: CarriedItem): boolean {
  return !c.equipped;
}

// What a wanderer can actually lay on the table: the pack anywhere, the
// lockbox anywhere too (it's yours wherever you are, just not physically
// open), and the vault ONLY where the deal was struck in the gatehouse — the
// vault is the deep keep, reachable at a gate alone. Pack rows are the only
// ones cached on the session; lockbox/vault are read fresh every time, same
// as gate.ts's own trade cart does.
async function tradePools(
  z: ZoneDO, session: Session, gatehouse: boolean,
): Promise<{ item: CarriedItem; pool: "" | "lockbox" | "vault" }[]> {
  const out: { item: CarriedItem; pool: "" | "lockbox" | "vault" }[] = [];
  for (const c of session.items) if (tradeable(c)) out.push({ item: c, pool: "" });
  for (const c of await loadContainer(z, session.pubkey, "lockbox")) {
    if (tradeable(c)) out.push({ item: c, pool: "lockbox" });
  }
  if (gatehouse) {
    for (const c of await loadContainer(z, session.pubkey, "vault")) {
      if (tradeable(c)) out.push({ item: c, pool: "vault" });
    }
  }
  return out;
}

// deal <name> — ASK to trade with whoever's named, wherever you both stand.
// Neither side sees the swap modal yet: the other party gets a request they
// have to answer first (a top-right prompt, not the modal itself).
export function cmdDeal(z: ZoneDO, session: Session, arg: string): void {
  if (!arg) return z.send(session, "Deal with who? ('deal <name>')");
  if (z.inCombat(session)) return z.send(session, "Not while something is trying to kill you.");
  if (session.dealId) return z.send(session, "You're already elbow-deep in a deal — close it first.");
  const inHouse = z.outOfWorld(session);
  const other = inHouse
    ? gatehouseFolk(z).find((s) => s.pubkey !== session.pubkey && s.name.toLowerCase().startsWith(arg))
    : findPlayerIn(z, session.roomId, arg);
  if (!other) return z.send(session, "Nobody here by that name.");
  if (other.pubkey === session.pubkey) return z.send(session, "Deal with yourself? The dungeon isn't that lonely yet.");
  if (other.dealId) return z.send(session, `${other.name} is already deep in a deal with someone else.`);
  if (z.inCombat(other)) return z.send(session, `${other.name} has their hands full right now.`);
  // Mid another modal (sorting their pack, at the forge) — not sanctuary, but
  // not free to deal either: pushing a swap modal on top would collide with
  // whatever they've already got open.
  if (other.away && !inHouse) return z.send(session, `${other.name} is head-down in something else right now.`);

  const deal: Deal = {
    id: uuid(),
    aPk: session.pubkey, bPk: other.pubkey,
    accepted: false,
    roomId: session.roomId,
    gatehouse: inHouse,
    offerA: [], offerB: [],
    confirmA: false, confirmB: false,
  };
  z.deals.set(deal.id, deal);
  session.dealId = deal.id;
  other.dealId = deal.id;
  sendRequest(z, session, "outgoing", other.name);
  sendRequest(z, other, "incoming", session.name);
}

// The one who was asked answers. Only now does either side see the modal —
// and only now is it worth telling the room a deal's actually underway.
async function acceptDeal(z: ZoneDO, deal: Deal, session: Session): Promise<void> {
  if (session.pubkey !== deal.bPk) return; // only the asked can accept
  const a = z.sessions.get(deal.aPk);
  if (!a) return; // they left while it sat unanswered
  deal.accepted = true;
  const line = `${a.name} and ${session.name} strike up a deal.`;
  if (deal.gatehouse) gatehouseFeed(z, line);
  else z.roomFeed(deal.roomId, line, undefined, false);
  await sendDeal(z, a, deal);
  await sendDeal(z, session, deal);
}

function declineDeal(z: ZoneDO, deal: Deal, session: Session): void {
  if (session.pubkey !== deal.bPk) return; // only the asked can decline
  cancelDeal(z, deal, `${session.name} isn't dealing right now.`, session.pubkey);
}

// The client's side of the swap protocol: {v:0, t:"swap", action, row?}.
export async function handleSwap(z: ZoneDO, session: Session, frame: any): Promise<void> {
  const deal = session.dealId ? z.deals.get(session.dealId) : undefined;
  if (!deal || deal.settling) return;
  const action = frame?.action;
  if (!deal.accepted) {
    if (action === "accept") return acceptDeal(z, deal, session);
    if (action === "decline") return declineDeal(z, deal, session);
    // "cancel" here is the REQUESTER (aPk) withdrawing while it sits
    // unanswered — the outgoing popup's only button. Unlike decline, it's
    // not bPk-restricted: the same plain cancelDeal the accepted-modal path
    // uses below. No exceptPubkey — the clicker's own popup only closes once
    // this closeFrame comes back; there's no optimistic client-side close.
    if (action === "cancel") return cancelDeal(z, deal, "The deal falls through.");
    return;
  }
  if (action === "cancel") return cancelDeal(z, deal, "The deal falls through.");
  // Checked here too, not just on the tick sweep (sweepCombatDeals): a swap
  // frame skips the normal dispatch path (zone.ts routes it before
  // syncCombatCtx would run), so an ambush landing between two clicks must
  // not leave a window where a confirmed deal could still settle.
  if (z.inCombat(session)) return cancelDeal(z, deal, "Steel's out — the deal's off.");
  const mine = deal.aPk === session.pubkey;
  const other = z.sessions.get(otherOf(deal, session.pubkey));
  if (action === "offer") {
    if (deal.offerA.length + deal.offerB.length >= 16) {
      await sendDeal(z, session, deal, "A deal can carry at most sixteen items. Settle this handful first.");
      return;
    }
    const row = typeof frame.row === "string" ? frame.row : "";
    const pool = frame.pool === "lockbox" || frame.pool === "vault" ? frame.pool : "";
    const already = mine ? deal.offerA : deal.offerB;
    const pools = await tradePools(z, session, deal.gatehouse);
    if (deal.settling || z.deals.get(deal.id) !== deal || deal.offerA.length + deal.offerB.length >= 16) return;
    // THE COPY PRESSED, by its row. A second press on a stack reaches the next one of
    // the same thing. A page from before this names the make: good only while every
    // copy of it is the same thing.
    const here = pools.filter((p) => p.pool === pool);
    const free = (p: { item: CarriedItem }) => !already.some((o) => o.rowId === p.item.rowId);
    const key = (p: { item: CarriedItem }) => keyOf(z, pool || "pack", p.item);
    const pressed = here.find((p) => p.item.rowId === row);
    const make = pressed ? [] : here.filter((p) => p.item.itemId === row && free(p));
    const hit = pressed ? (free(pressed) ? pressed : here.find((p) => free(p) && key(p) === key(pressed)))
      : make.length && alike(z, make.map((p) => p.item)) ? make[0] : undefined;
    if (!hit) { await sendDeal(z, session, deal, "You've nothing more like that to lay down."); return; }
    const item = await laid(z, session, hit.item);
    if (deal.settling || z.deals.get(deal.id) !== deal || already.some((o) => o.rowId === item.rowId)) return;
    item.pool = hit.pool;
    already.push(item);
    deal.confirmA = false; deal.confirmB = false; // any change un-shakes both hands
  } else if (action === "unoffer") {
    const row = typeof frame.row === "string" ? frame.row : "";
    const list = mine ? deal.offerA : deal.offerB;
    const byRow = list.findIndex((o) => o.rowId === row);
    const idx = byRow !== -1 ? byRow : list.findIndex((o) => o.itemId === row);
    if (idx !== -1) list.splice(idx, 1);
    deal.confirmA = false; deal.confirmB = false;
  } else if (action === "confirm") {
    if (mine) deal.confirmA = true; else deal.confirmB = true;
    if (deal.confirmA && deal.confirmB) return settleDeal(z, deal);
  } else if (action === "unconfirm") {
    if (mine) deal.confirmA = false; else deal.confirmB = false;
  } else return;
  await sendDeal(z, session, deal);
  if (other) await sendDeal(z, other, deal);
}

// The ask itself, before either side sees the modal: a small top-right
// prompt, not a full screen. "incoming" gets accept/decline; "outgoing" gets
// a cancel while they wait.
function sendRequest(z: ZoneDO, session: Session, role: "incoming" | "outgoing", partner: string): void {
  try {
    session.ws.send(JSON.stringify({ v: 0, t: "swap", open: true, pending: true, role, partner }));
  } catch {}
}

// One viewer's window onto a shared deal — their own offer/confirm labeled
// "your", the other side's labeled "their", and their own eligible goods
// (pack + lockbox always, + vault when this deal is in the gatehouse) so the
// modal can offer them without a round trip.
export async function sendDeal(z: ZoneDO, session: Session, deal: Deal, note?: string): Promise<void> {
  const world = z.world!;
  const mine = deal.aPk === session.pubkey;
  const yourOffer = mine ? deal.offerA : deal.offerB;
  const theirOffer = mine ? deal.offerB : deal.offerA;
  const other = z.sessions.get(otherOf(deal, session.pubkey));
  const nameOf = (o: DealItem) => o.name ?? world.itemTemplates.get(o.itemId)?.name ?? o.itemId;
  // Rarity and slot ride every row on both sides of the deal: the client paints
  // a gear name by its tier wherever it draws one, and a slot is how it knows a
  // row IS gear (a ration has a rarity too, and must never wear a colour).
  const tierOf = (o: { itemId: string; stat?: string }) => {
    const t = world.itemTemplates.get(o.itemId);
    return { rarity: t?.rarity ?? "common", slot: t?.slot ?? "", stat: o.stat ?? z.itemStat(t).replace(/^ \(|\)$/g, "") };
  };
  const goods = new Map<string, { row: string; itemId: string; name: string; tag: string; rarity: string; slot: string; stat: string; pool: "" | "lockbox" | "vault"; n: number }>();
  const pools = await tradePools(z, session, deal.gatehouse);
  const counts = await copyCounts(z, session, pools.map((p) => p.item));
  for (const { item: c, pool } of pools) {
    if (yourOffer.some((o) => o.rowId === c.rowId)) continue;
    const t = world.itemTemplates.get(c.itemId);
    if (!t) continue;
    const key = pool + ":" + keyOf(z, pool || "pack", c); // copies that differ are rows of their own
    const g = goods.get(key) ?? { row: c.rowId, itemId: t.id, name: z.displayName(c) + (counts.get(c.rowId) ?? ""), tag: tagsOf(z, t.id, c, false).join(", "), ...tierOf({ itemId: t.id, stat: statOf(z, c) }), pool, n: 0 };
    g.n += 1;
    goods.set(key, g);
  }
  try {
    session.ws.send(JSON.stringify({
      v: 0, t: "swap", open: true, pending: false,
      partner: other?.name ?? "someone who just stepped away",
      yourOffer: dealSort(z, yourOffer.map((o) => ({ row: o.rowId, pool: o.pool ?? "", itemId: o.itemId, name: nameOf(o), tag: o.tag ?? "", ...tierOf(o) }))),
      theirOffer: dealSort(z, theirOffer.map((o) => ({ itemId: o.itemId, name: nameOf(o), tag: o.tag ?? "", ...tierOf(o) }))),
      yourConfirm: mine ? deal.confirmA : deal.confirmB,
      theirConfirm: mine ? deal.confirmB : deal.confirmA,
      pack: dealSort(z, [...goods.values()]), // the bench's order (gate.dealSort)
      note: note ?? "",
    }));
  } catch {}
}

function closeFrame(session: Session): void {
  try { session.ws.send(JSON.stringify({ v: 0, t: "swap", open: false })); } catch {}
}

// Hook for zone.ts's hydrateSessions: a COLD wake rebuilds this session from
// scratch (buildSession never sets dealId, and the whole z.deals map is gone
// with the rest of the evicted DO) — but the client's browser has no way to
// know that, and would otherwise sit forever on a swap modal/popup whose
// buttons now silently no-op (session.dealId is undefined, handleSwap just
// returns). Force it closed so "wave it off" always has something to close.
export function forceCloseSwapUI(session: Session): void {
  closeFrame(session);
}

// Wave the whole thing off — either side cancelling, or a hard stop
// (disconnect, death, steel drawn). Tells whoever's still around; never
// touches whichever session already triggered the cancel itself.
function cancelDeal(z: ZoneDO, deal: Deal, note: string, exceptPubkey?: string): void {
  z.deals.delete(deal.id);
  const a = z.sessions.get(deal.aPk);
  const b = z.sessions.get(deal.bPk);
  if (a && a.dealId === deal.id) a.dealId = undefined;
  if (b && b.dealId === deal.id) b.dealId = undefined;
  if (a && a.pubkey !== exceptPubkey) { closeFrame(a); z.send(a, note); }
  if (b && b.pubkey !== exceptPubkey) { closeFrame(b); z.send(b, note); }
}

// Hook for onLeave/onPlayerDeathInner: this session is gone (or dead) —
// whatever deal they were in collapses for both sides.
export function cancelDealForSession(z: ZoneDO, session: Session): void {
  const id = session.dealId;
  session.dealId = undefined;
  if (!id) return;
  const deal = z.deals.get(id);
  if (!deal) return;
  cancelDeal(z, deal, "The deal falls through — they stepped away.", session.pubkey);
}

// Hook for zone.ts's per-tick/per-command chip sweep: a deal is not a
// shield — the instant either side is in a fight, the deal is off, win or
// lose. (The fight itself was never blocked by having a deal open; this
// just stops the modal from lingering stale once one starts.)
export function sweepCombatDeals(z: ZoneDO): void {
  for (const s of z.sessions.values()) {
    if (s.dealId && z.inCombat(s)) cancelDealForSession(z, s);
  }
}

// "Still within arm's reach of where this was struck?" — the ONE definition,
// used by both the stranded sweep and settleDeal. Two copies of this rule could
// drift into disagreeing, and then a deal could refuse to settle while refusing
// to die (or the reverse).
function together(z: ZoneDO, deal: Deal, a: Session, b: Session): boolean {
  return deal.gatehouse
    ? (z.outOfWorld(a) && z.outOfWorld(b))
    : (!z.outOfWorld(a) && !z.outOfWorld(b) && a.roomId === deal.roomId && b.roomId === deal.roomId);
}

// Hook for the same sweep: a deal is a HANDSHAKE, and it dies the moment either
// party steps out of arm's reach (rome, 2026-08-01). That covers the unanswered
// ASK too — a request you walked away from is not a request any more, and the
// popup shouldn't outlive the room it was made in.
//
// Before this, nothing at all watched movement: onLeave, death and drawn steel
// each cancelled a deal, but simply walking next door left the invite popup (or
// a fully open swap modal) live and clickable. You could accept a trade from
// someone no longer standing there, load up both sides, and only discover it at
// the final handshake, where settleDeal's own reach check refused it — leaving a
// modal that could never complete and never closed itself.
//
// Deliberately a SWEEP rather than a hook in cmdGo: changing rooms is not the
// only way to break a deal's reach — stepping into or out of the gatehouse never
// touches roomId at all, and death relocates you too. One sweep on the existing
// per-command/per-tick pass catches every path, including ones added later,
// instead of three call sites that must each remember to call it.
export function sweepStrandedDeals(z: ZoneDO): void {
  for (const deal of [...z.deals.values()]) { // snapshot: cancelDeal mutates z.deals
    const a = z.sessions.get(deal.aPk);
    const b = z.sessions.get(deal.bPk);
    if (!a || !b) continue; // a vanished session is onLeave/cancelDealForSession's business
    if (together(z, deal, a, b)) continue;
    cancelDeal(z, deal, "The deal falls through — you're no longer within arm's reach.");
  }
}

// Both hands shook: move everything at once, or not at all.
async function settleDeal(z: ZoneDO, deal: Deal): Promise<void> {
  if (deal.settling) return;
  deal.settling = true;
  const offerA = deal.offerA.map(o => ({ ...o }));
  const offerB = deal.offerB.map(o => ({ ...o }));
  try {
    const a = z.sessions.get(deal.aPk);
    const b = z.sessions.get(deal.bPk);
    if (!a || !b) return cancelDeal(z, deal, "The deal falls through — they stepped away.");
    // handleSwap already refuses the CALLER mid-combat, but the confirm that
    // tips both flags true can be the far side's — recheck both here, not just
    // whoever's frame happened to trigger this.
    if (z.inCombat(a) || z.inCombat(b)) return cancelDeal(z, deal, "Steel's out — the deal's off.");

    // Belt and braces behind sweepStrandedDeals: that sweep normally kills a
    // strayed deal long before anyone can confirm, but settling is async (it
    // awaits D1), so someone can still walk off between the confirm and the
    // write. Same shared predicate, so the two can't disagree.
    if (!together(z, deal, a, b)) {
      deal.confirmA = false; deal.confirmB = false;
      await sendDeal(z, a, deal, "The deal falls apart — you're no longer within arm's reach.");
      await sendDeal(z, b, deal, "The deal falls apart — you're no longer within arm's reach.");
      return;
    }

    // Re-tally against what's ACTUALLY still carried, across every pool this
    // deal draws from (something offered may have been dropped, worn, stashed
    // elsewhere, or salvaged since) — same recount discipline gate.ts's
    // offerCore uses before it lets the keeper's counter clear.
    const resolve = async (
      session: Session, offer: DealItem[],
    ): Promise<{ item: CarriedItem; pool: "" | "lockbox" | "vault" }[] | null> => {
      const pools = await tradePools(z, session, deal.gatehouse);
      const rows: { item: CarriedItem; pool: "" | "lockbox" | "vault" }[] = [];
      for (const o of offer) {
        const hit = pools.find((p) => p.item.rowId === o.rowId && p.item.itemId === o.itemId);
        if (!hit) return null;
        rows.push(hit);
      }
      return rows;
    };
    const aHits = await resolve(a, offerA);
    const bHits = await resolve(b, offerB);
    // repaired, worn down, sealed or written in since it was laid down: not what was shaken on
    const differs = !!aHits && !!bHits && (await changed(z, a, offerA, aHits.map((h) => h.item)) || await changed(z, b, offerB, bHits.map((h) => h.item)));
    if (z.deals.get(deal.id) !== deal || !deal.confirmA || !deal.confirmB
        || z.sessions.get(a.pubkey) !== a || z.sessions.get(b.pubkey) !== b
        || !together(z, deal, a, b) || z.inCombat(a) || z.inCombat(b)) return;
    // Whatever's incoming always lands in the RECIPIENT's pack (you don't get
    // someone else's lockbox or vault) — so the pack has to have room for it.
    // Simulated against a scratch copy that already LACKS the rows this side is
    // giving away (2026-08-20: the old scratch kept them, so a pack-exact
    // 1-for-1 swap was wrongly refused as "no room") — and the same count
    // ceilings packRoom enforces everywhere else ride on top of the slot math
    // (food/torches/dressings are capped so a run can't carry bottomless
    // healing; a deal must not be the way around that).
    const fits = (recipient: Session, outgoing: DealItem[], incoming: CarriedItem[]): boolean => {
      const giving = new Set(outgoing.map((o) => o.rowId));
      const scratch = recipient.items.filter((c) => !giving.has(c.rowId));
      const countFood = () => scratch.reduce((n, c) => n + (z.world!.itemTemplates.get(c.itemId)?.edible ? 1 : 0), 0);
      const countTorches = () => scratch.reduce((n, c) => n + (c.itemId === TORCH_ITEM ? 1 : 0), 0);
      const countDressings = () => scratch.reduce((n, c) => {
        const t = z.world!.itemTemplates.get(c.itemId);
        return n + (t && (t.staunch ?? 0) > 0 && !t.edible ? 1 : 0);
      }, 0);
      for (const c of incoming) {
        if (!z.hasRoom(scratch, c.itemId, z.packCap(recipient), "pack")) return false;
        const t = z.world!.itemTemplates.get(c.itemId);
        if (t?.edible && countFood() >= PACK_FOOD_CAP) return false;
        if (c.itemId === TORCH_ITEM && countTorches() >= PACK_TORCH_CAP) return false;
        if (t && (t.staunch ?? 0) > 0 && !t.edible && countDressings() >= PACK_DRESSING_CAP) return false;
        scratch.push(c);
      }
      return true;
    };
    const roomOk = aHits && bHits
      && fits(b, offerB, aHits.map((h) => h.item))
      && fits(a, offerA, bHits.map((h) => h.item));
    if (!aHits || !bHits || differs || !roomOk) {
      deal.confirmA = false; deal.confirmB = false;
      if (aHits) deal.offerA = await Promise.all(aHits.map((h) => laid(z, a, h.item)));
      if (bHits) deal.offerB = await Promise.all(bHits.map((h) => laid(z, b, h.item)));
      const note = !aHits || !bHits || differs
        ? "Something on the table changed — recheck the goods and shake again."
        : "There's no room for this trade in one of your packs — trim it down and shake again.";
      await sendDeal(z, a, deal, note);
      await sendDeal(z, b, deal, note);
      return;
    }

    const aRows = aHits.map((h) => h.item);
    const bRows = bHits.map((h) => h.item);

    // The zone event queue excludes other commands, reconnects, and ticks.
    // Keep the cache and deal intact until the atomic ownership write succeeds.
    const packRowIds = [...aHits, ...bHits].filter(h => h.pool === "").map(h => h.item.rowId);
    for (const id of packRowIds) z.tradeLocked.add(id);
    try {
      await transferItems(z.env.DB, [
        ...aRows.map(c => ({ rowId: c.rowId, fromPubkey: a.pubkey, toPubkey: b.pubkey })),
        ...bRows.map(c => ({ rowId: c.rowId, fromPubkey: b.pubkey, toPubkey: a.pubkey })),
      ]);
    } catch (e) {
      deal.confirmA = false; deal.confirmB = false;
      z.send(a, "The deal could not settle. Your goods have not been handed over; check and confirm again.");
      z.send(b, "The deal could not settle. Your goods have not been handed over; check and confirm again.");
      throw e;
    } finally {
      for (const id of packRowIds) z.tradeLocked.delete(id);
    }
    for (const h of aHits) if (h.pool === "") { const i = a.items.indexOf(h.item); if (i !== -1) a.items.splice(i, 1); }
    for (const h of bHits) if (h.pool === "") { const i = b.items.indexOf(h.item); if (i !== -1) b.items.splice(i, 1); }
    a.dealId = undefined; b.dealId = undefined;
    z.deals.delete(deal.id);

    // Deliver into memory only if each session is still the live one for that
    // pubkey — if they reconnected or fell away mid-settle, D1 already carries
    // the truth (items is a cache; a fresh session rebuilds from D1 anyway).
    // Everything lands in the PACK regardless of where it came from
    // (transferItems already reset container to '' in the same write).
    const world = z.world!;
    const nameOf = (c: CarriedItem) => world.itemTemplates.get(c.itemId)?.name ?? c.itemId;
    if (z.sessions.get(a.pubkey) === a) {
      a.items.push(...bRows);
      closeFrame(a);
      z.send(a, bRows.length || aRows.length
        ? `Deal struck with ${b.name}.${bRows.length ? ` You take ${bRows.map(nameOf).join(", ")}.` : ""}${aRows.length ? ` You hand over ${aRows.map(nameOf).join(", ")}.` : ""}`
        : "Deal struck — though neither of you put anything on the table.", "gain");
      z.sendCtx(a);
    }
    if (z.sessions.get(b.pubkey) === b) {
      b.items.push(...aRows);
      closeFrame(b);
      z.send(b, aRows.length || bRows.length
        ? `Deal struck with ${a.name}.${aRows.length ? ` You take ${aRows.map(nameOf).join(", ")}.` : ""}${bRows.length ? ` You hand over ${bRows.map(nameOf).join(", ")}.` : ""}`
        : "Deal struck — though neither of you put anything on the table.", "gain");
      z.sendCtx(b);
    }
    for (const [rows, owner] of [[aRows, b.pubkey], [bRows, a.pubkey]] as const) {
      for (const c of rows) if (c.loreId) {
        try { await deedsOwner(z.env.DB, c.loreId, owner); }
        catch (e) { console.error("trade provenance update failed", c.loreId); }
      }
    }
    const line = `${a.name} and ${b.name} shake on a deal.`;
    if (deal.gatehouse) gatehouseFeed(z, line);
    else z.roomFeed(deal.roomId, line, undefined, false);
  } finally { deal.settling = false; }
}
