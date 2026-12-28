export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  ZONE: DurableObjectNamespace;
  JWT_SECRET: string;
  AUTH_RATE_LIMITER: RateLimit;
  GAME_SK_HEX: string;
  // Comma-separated wss:// urls. Unset = the relay door stays shut (dev).
  RELAYS?: string;
  // Bearer for the keeper-only routes (publishing the dungeon's own profile).
  // Unset = those routes are shut.
  ADMIN_TOKEN?: string;
  // Legacy custodial records only. Current Drive login does not use this key.
  // Retain it until the historical custody migration is resolved.
  KEY_ENC_SECRET: string;
  // "1" only while preparing a downgrade to a build from before the seed split
  // (simstore ledgersInMeta; procedure in RUNBOOK.md). Unset in normal running.
  SIM_LEDGERS_IN_META?: string;
  SIM_WALKS_TOGETHER?: string; // temporary rollback preparation only
  SIM_GROUPS_IN_META?: string; // temporary rollback preparation only
}
