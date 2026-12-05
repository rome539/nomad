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
import { publishEvent } from "./relay";
import type { Env } from "./env";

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
};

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
const AWARD_CHUNK = 100; // wanderers named in one kind 8

// Every wanderer who doesn't hold it yet. Safe to run again: it only names
// the ones not yet given it. Puts the definition out each run (new words reach
// the ones who already hold it). Returns how many got it this run.
export async function awardOldBlood(env: Env): Promise<{ given: number } | { error: string }> {
  if (!isGameKeyConfigured(env)) return { error: "no_game_key" };
  const rows = (await env.DB.prepare("SELECT pubkey FROM players WHERE pubkey NOT IN (SELECT pubkey FROM badge_awards WHERE badge = ?)").bind(OLD_BLOOD.d).all<{ pubkey: string }>()).results ?? [];
  const keys = [...new Set(rows.map((r) => r.pubkey).filter((k) => /^[0-9a-f]{64}$/.test(k)))];
  await publishEvent(env, signBadgeDefinition(env, OLD_BLOOD));
  defined.add(OLD_BLOOD.d);
  if (!keys.length) return { given: 0 };
  const now = Date.now();
  await env.DB.batch(keys.map((k) => env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(k, OLD_BLOOD.d, now)));
  for (let i = 0; i < keys.length; i += AWARD_CHUNK) {
    const part = keys.slice(i, i + AWARD_CHUNK);
    const ev = signBadgeAward(env, OLD_BLOOD.d, part);
    await publishEvent(env, ev);
    await env.DB.prepare(`UPDATE badge_awards SET event_id = ? WHERE badge = ? AND pubkey IN (${part.map(() => "?").join(",")})`).bind(ev.id, OLD_BLOOD.d, ...part).run();
  }
  return { given: keys.length };
}

// The wanderers this isolate already knows hold Old Blood: one check per
// wanderer per wake, never a write for someone who has it.
const welcomed = new Set<string>();

// A wanderer stepped in. Gives Old Blood if they don't hold it. Never throws.
export function welcome(z: ZoneDO, pubkey: string, defer: (p: Promise<unknown>) => void): void {
  if (welcomed.has(pubkey) || !/^[0-9a-f]{64}$/.test(pubkey) || !isGameKeyConfigured(z.env)) return;
  welcomed.add(pubkey);
  defer(giveOldBlood(z.env, pubkey).catch((e) => console.log("old blood failed", String(e))));
}

async function giveOldBlood(env: Env, pubkey: string): Promise<void> {
  const r = await env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(pubkey, OLD_BLOOD.d, Date.now()).run();
  if (!r.meta.changes) return;
  if (!defined.has(OLD_BLOOD.d)) { await publishEvent(env, signBadgeDefinition(env, OLD_BLOOD)); defined.add(OLD_BLOOD.d); }
  const ev = signBadgeAward(env, OLD_BLOOD.d, [pubkey]);
  await publishEvent(env, ev);
  await env.DB.prepare("UPDATE badge_awards SET event_id = ? WHERE badge = ? AND pubkey = ?").bind(ev.id, OLD_BLOOD.d, pubkey).run();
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
export function bossFell(z: ZoneDO, killer: Session, creature: { templateId: string; hurtBy?: string[] }, defer: (p: Promise<unknown>) => void): void {
  const templateId = creature.templateId;
  if (!BOSS_BADGES[templateId] || !isGameKeyConfigured(z.env)) return;
  const keys = fightersOf(killer, creature.hurtBy);
  if (!keys.length) return;
  defer(award(z, templateId, keys).catch((e) => console.log("badge award failed", templateId, String(e))));
}

async function award(z: ZoneDO, templateId: string, keys: string[]): Promise<void> {
  const d = badgeD(templateId);
  const now = Date.now();
  // Only the wanderers who don't hold it yet.
  const fresh: string[] = [];
  for (const k of keys) {
    const r = await z.env.DB.prepare("INSERT OR IGNORE INTO badge_awards (pubkey, badge, at) VALUES (?, ?, ?)").bind(k, d, now).run();
    if (r.meta.changes) fresh.push(k);
  }
  if (!fresh.length) return;
  if (!defined.has(d)) {
    await publishEvent(z.env, signBadgeDefinition(z.env, badgeDef(templateId)));
    defined.add(d);
  }
  const ev = signBadgeAward(z.env, d, fresh);
  await publishEvent(z.env, ev);
  await z.env.DB.prepare(`UPDATE badge_awards SET event_id = ? WHERE badge = ? AND pubkey IN (${fresh.map(() => "?").join(",")})`)
    .bind(ev.id, d, ...fresh).run();
}
