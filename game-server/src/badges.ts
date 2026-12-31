// NIP-58 badges: the dungeon's key gives a badge to every wanderer in the
// fight when a boss falls for good. One badge per boss; each wanderer gets it
// once (badge_awards). The definition (kind 30009) is the game's, replaceable;
// the award (kind 8) names the badge and the wanderers. Wearing it on a
// profile (kind 30008) is the wanderer's own act, signed by their own key.
// Pictures: public/badge/<id>.png, cut from the boss's own sprite by
// scripts/make-badge-art.mjs.
import type { ZoneDO } from "./zone";
import type { Session } from "./zone-types";
import { isGameKeyConfigured, signBadgeDefinition, signBadgeAward } from "./signing";
import { publishEventAcked } from "./relay";
import type { Env } from "./env";
import type { Event } from "nostr-tools";

export const SITE = "https://nomadmud.com";

// template id -> the boss's name as the badge says it. Only these give a badge.
export const BOSS_BADGES: Record<string, string> = {
  "forgotten-king": "the Forgotten King",
  "drowned-god": "the Drowned God",
  "marrow-king": "the Marrow-King",
  "the-keeper-of-the-holding": "the Keeper of the Holding",
  "the-woodward": "the Woodward",
  "the-drowned-ferryman": "the Drowned Ferryman",
  "the-drake": "the Drake",
  "the-pale-drake": "the Pale Drake",
  "rat-king": "the Rat King",
  "stone-sleeper": "the Stone-Sleeper",
  // the stair's keeper (rome, 2026-12-04): not a boss by the book, but a badge all the same
  "three-hound": "the Three-Headed Hound",
  // its runt cousin on the same stair (rome, 2026-12-14): a badge of its own
  "two-hound": "the Two-Headed Hound",
  // the north's four (rome, 2026-12-24)
  "the-bridge-holder": "the Bridge-Holder",
  "the-alderman": "the Alderman",
  "the-huntsman": "the Huntsman",
  "the-quarry-master": "the Quarry Master",
};

// THE SEND, AND WHETHER IT TOOK (2026-12-10 audit). The award row was written and
// stamped sent whether any relay took it or not, so a send that failed (every
// relay down, or the server stopping between the write and the send) left a
// wanderer who never got the badge and was never tried again. Now a row is
// stamped only when a relay says it took the award; until then it stays owed,
// and the wanderer's next arrival sends what is owed (welcome). Tests swap `relay.publish`.
export const relay = { publish: (env: Env, ev: Event) => publishEventAcked(env, ev) };

// The definitions this isolate has already put out (a replaceable event: sent
// again after each wake, harmless).
const defined = new Set<string>();

// OLD BLOOD: the one badge every wanderer has, so a wanderer with no boss
// badge still has one to wear (rome, 2026-12-03). Everyone who ever walked in
// got it in one run (awardOldBlood); a new wanderer gets it on first arrival
// (welcome). badge_awards keeps it to once each.
export const OLD_BLOOD = {
  d: "old-blood",
  name: "Old Blood",
  description: "Walked NOMAD (nomadmud.com).",
  image: `${SITE}/badge/old-blood.png`,
  thumb: `${SITE}/badge/old-blood-256.png`,
};
const AWARD_CHUNK = 90; // wanderers named in one kind 8 (D1 takes a hundred values to a query, and two go to the badge)

// Every wanderer who doesn't hold it yet. Safe to run again: it only names
// the ones not yet given it. Puts the definition out each run (new words reach
// the ones who already hold it). Returns how many got it this run.
export async function awardOldBlood(env: Env): Promise<{ given: number } | { error: string }> {
  if (!isGameKeyConfigured(env)) return { error: "no_game_key" };
  // everyone not yet sent it: never given, or given and never taken by a relay
  const rows = (await env.DB.prepare("SELECT pubkey FROM players WHERE pubkey NOT IN (SELECT pubkey FROM badge_awards WHERE badge = ? AND event_id IS NOT NULL)").bind(OLD_BLOOD.d).all<{ pubkey: string }>()).results ?? [];
  const keys = [...new Set(rows.map((r) => r.pubkey).filter((k) => /^[0-9a-f]{64}$/.test(k)))];
  if (await relay.publish(env, signBadgeDefinition(env, OLD_BLOOD))) defined.add(OLD_BLOOD.d);
  if (!keys.length) return { given: 0 };
  const now = Date.now();
  await env.DB.batch(keys.map((k) => env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(k, OLD_BLOOD.d, now)));
  let given = 0;
  for (let i = 0; i < keys.length; i += AWARD_CHUNK) {
    const part = keys.slice(i, i + AWARD_CHUNK);
    const ev = signBadgeAward(env, OLD_BLOOD.d, part);
    if (!(await relay.publish(env, ev))) continue; // still owed: a rerun or their next arrival sends it
    await env.DB.prepare(`UPDATE badge_awards SET event_id = ? WHERE badge = ? AND pubkey IN (${part.map(() => "?").join(",")})`).bind(ev.id, OLD_BLOOD.d, ...part).run();
    given += part.length;
  }
  return { given };
}

// The wanderers this isolate already knows hold Old Blood: one check per
// wanderer per wake, never a write for someone who has it.
const welcomed = new Set<string>();

// A wanderer stepped in. Gives Old Blood if they don't hold it, and sends every
// badge of theirs no relay has taken yet. Never throws.
export function welcome(z: ZoneDO, pubkey: string, defer: (p: Promise<unknown>) => void): void {
  if (welcomed.has(pubkey) || !/^[0-9a-f]{64}$/.test(pubkey) || !isGameKeyConfigured(z.env)) return;
  welcomed.add(pubkey);
  defer(giveOwed(z.env, pubkey)
    .then((left) => { if (left) welcomed.delete(pubkey); }) // something still owed: their next arrival tries again
    .catch((e) => { welcomed.delete(pubkey); console.log("old blood failed", String(e)); }));
}

/** What a badge's `d` is the definition of. */
function defOf(d: string) {
  if (d === OLD_BLOOD.d) return OLD_BLOOD;
  const boss = d.startsWith("slayer-") ? d.slice("slayer-".length) : "";
  return BOSS_BADGES[boss] ? badgeDef(boss) : null;
}

/** Send one wanderer's owed badges. Returns how many are still owed after. */
async function giveOwed(env: Env, pubkey: string): Promise<number> {
  await env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(pubkey, OLD_BLOOD.d, Date.now()).run();
  const owed = ((await env.DB.prepare("SELECT badge, at FROM badge_awards WHERE pubkey = ? AND event_id IS NULL").bind(pubkey).all<{ badge: string; at: number }>()).results ?? []);
  let left = 0;
  for (const row of owed) if (!(await sendAward(env, row.badge, [pubkey], row.at))) left++;
  return left;
}

/** The definition if this isolate has not put it out, then the award, stamped
 *  sent only if a relay took it. True when it was. */
async function sendAward(env: Env, d: string, keys: string[], at?: number): Promise<boolean> {
  const def = defOf(d);
  if (!def) return true; // a badge the game no longer gives: nothing to send
  if (!defined.has(d) && (await relay.publish(env, signBadgeDefinition(env, def)))) defined.add(d);
  return publishAward(env, d, keys, at);
}

async function publishAward(env: Env, d: string, keys: string[], at?: number): Promise<boolean> {
  const ev = signBadgeAward(env, d, keys, at ? Math.floor(at / 1000) : undefined);
  if (!(await relay.publish(env, ev))) return false;
  await env.DB.prepare(`UPDATE badge_awards SET event_id = ? WHERE badge = ? AND event_id IS NULL AND pubkey IN (${keys.map(() => "?").join(",")})`).bind(ev.id, d, ...keys).run();
  return true;
}

export function badgeD(templateId: string): string { return `slayer-${templateId}`; }

export function badgeDef(templateId: string) {
  const boss = BOSS_BADGES[templateId];
  return {
    d: badgeD(templateId),
    name: `Slayer of ${boss}`,
    description: `Was in the fight when ${boss} fell, in NOMAD (nomadmud.com).`,
    image: `${SITE}/badge/${templateId}.png`,
    thumb: `${SITE}/badge/${templateId}-256.png`,
  };
}

// Who was in the fight: the killer and everyone whose blow drew its blood
// (creature.hurtBy, the same hands the boss assist credits in zone.ts), even
// one who fell mid-fight and woke elsewhere. Once each, real keys only.
export function fightersOf(killer: Session, hurtBy: readonly string[] | undefined): string[] {
  const keys = new Set<string>();
  for (const k of [killer.pubkey, ...(hurtBy ?? [])]) if (/^[0-9a-f]{64}$/.test(k)) keys.add(k);
  return [...keys];
}

// A boss fell for good. Never throws; the
// relay work runs after the reply (waitUntil).
function retryOnArrival(keys: string[], templateId: string): void {
  for (const key of keys) welcomed.delete(key);
  console.log("badge award pending", templateId);
}

export function bossFell(z: ZoneDO, killer: Session, creature: { templateId: string; hurtBy?: string[] }, defer: (p: Promise<unknown>) => void): void {
  const templateId = creature.templateId;
  if (!BOSS_BADGES[templateId] || !isGameKeyConfigured(z.env)) return;
  const keys = fightersOf(killer, creature.hurtBy);
  if (!keys.length) return;
  defer(award(z, templateId, keys).catch(() => retryOnArrival(keys, templateId)));
}

// A death's settlement has already written the award rows (settle.ts): send the
// ones still owed. A failed send stays owed, and their next arrival sends it.
export function sendBossBadge(z: ZoneDO, templateId: string, keys: string[], defer: (p: Promise<unknown>) => void): void {
  if (!keys.length || !isGameKeyConfigured(z.env)) return;
  const d = badgeD(templateId);
  defer((async () => {
    const owed = ((await z.env.DB.prepare(`SELECT pubkey, at FROM badge_awards WHERE badge = ? AND event_id IS NULL AND pubkey IN (${keys.map(() => "?").join(",")})`)
      .bind(d, ...keys).all<{ pubkey: string; at: number }>()).results ?? []);
    // Same recipient, tags and creation time as welcome(), even across
    // restarts. A lost acknowledgement therefore retries the same event ID.
    const def = defOf(d);
    if (!def || !owed.length) return;
    if (!defined.has(d) && (await relay.publish(z.env, signBadgeDefinition(z.env, def)))) defined.add(d);
    // One definition attempt for the group. Limit parallel relay work and
    // keep one recipient's failure independent of everyone else's.
    let next = 0;
    async function deliver(): Promise<void> {
      while (next < owed.length) {
        const row = owed[next++]!;
        if (!/^[0-9a-f]{64}$/.test(row.pubkey)) continue;
        try { if (!(await publishAward(z.env, d, [row.pubkey], row.at))) welcomed.delete(row.pubkey); }
        catch { retryOnArrival([row.pubkey], templateId); }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, owed.length) }, deliver));
  })().catch(() => retryOnArrival(keys, templateId)));
}

async function award(z: ZoneDO, templateId: string, keys: string[]): Promise<void> {
  const d = badgeD(templateId);
  const now = Date.now();
  // Only the wanderers who don't hold it yet (a failed send leaves it owed, and
  // their next arrival sends it: welcome).
  const fresh: string[] = [];
  for (const k of keys) {
    const r = await z.env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(k, d, now).run();
    if (r.meta.changes) fresh.push(k);
  }
  if (!fresh.length) return;
  if (!(await sendAward(z.env, d, fresh))) for (const k of fresh) welcomed.delete(k);
}
