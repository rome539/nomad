import { KEYSAVE_ROUTES } from "./keysave";
import type { Env } from "./env";
import { CORS, json } from "./http";
import { admitAuthentication } from "./auth-limit";
import { handleChallenge, handleVerify, handleTicket, consumeTicket } from "./auth";
import { GOOGLE_CLIENT_ID } from "./google";
import { timingSafeEqual } from "./jwt";
import { BROWSER_FILES } from "../browser-hash.generated";
import { BUILD_ID } from "./build";
import { signProfileEvent, signSheetEvent, signDeleteEvent, signRetireScoreEvent, isGameKeyConfigured } from "./signing";
import type { PlayerRow } from "./world";
import { publishEvent, publishScore, relayList } from "./relay";
import { awardOldBlood } from "./badges";

// Fetch only fixed build outputs. Never forward cookies, Range or conditional
// request headers to the template, and never serve an asset error as script.
async function browserAsset(env: Env, name: keyof typeof BROWSER_FILES, head: boolean): Promise<Response> {
  const asset = await env.ASSETS.fetch("https://assets.local/nomad-browser/" + BROWSER_FILES[name],
    { method: head ? "HEAD" : "GET" });
  if (asset.status !== 200 || (!head && !asset.body)) {
    await asset.body?.cancel();
    throw new Error("Missing browser asset " + name);
  }
  if (head) await asset.body?.cancel();
  return asset;
}

const browserScripts = new Map<string, keyof typeof BROWSER_FILES>([
  ["/nip46-bunker.js", "bunker"], ["/vault.js", "vault"],
  ["/nostr.js", "nostr"], ["/qrcode.js", "qrcode"],
]);
// Public, referrer-restricted browser credential for the Drive file picker
// (cross-app vault import). Not a secret — pairs with GOOGLE_CLIENT_ID.
const GOOGLE_PICKER_KEY = "AIzaSyDPS4uIAQyDfCOfUY9xyTTy9HeQnp1ZMGY";

export { ZoneDO } from "./zone";

const ZONES = new Set(["door"]); // v1 ships one zone
// When this Worker instance last told the zones its build (see /build).
const BUILD_PING_EVERY_MS = 30_000;
let lastBuildPing = 0;

// The dungeon's public identity, as every Nostr client will show it.
const PROFILE = {
  name: "NOMAD",
  about:
    "The door has been open a hundred years. Come down.\n\n" +
    "A living text dungeon on Nostr. Your key is your character. What you carry " +
    "is provisional until the gate seals it — and the dead stay dead.",
  picture: "https://nomadmud.com/icon.png",
  website: "https://nomadmud.com",
};

const worker = {
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    // A HEAD IS A GET WITHOUT THE BODY (2026-10-27). Every route asks for GET, so
    // a HEAD fell through all of them to the 404, and a crawler or link checker
    // asking "is this page here" was told no.
    const url = new URL(req.url);
    const { pathname } = url;
    const head = req.method === "HEAD";
    const home = pathname === "/" || pathname === "/index.html";
    const guide = pathname === "/guide" || pathname === "/wiki";
    const script = browserScripts.get(pathname);
    if (head && !home && !guide && !script) {
      const res = await worker.fetch(new Request(req, { method: "GET" }), env, ctx);
      return new Response(null, { status: res.status, statusText: res.statusText, headers: res.headers });
    }

    const m = head ? "GET" : req.method;

    try {
      if ((m === "POST" && (["/auth/challenge", "/auth/verify", "/auth/ticket"].includes(pathname) || Object.hasOwn(KEYSAVE_ROUTES, pathname)))
          || (m === "GET" && pathname === "/ws")) {
        const limited = await admitAuthentication(req, env);
        if (limited) return limited;
      }
      // Public polling has a separate counter so it cannot consume login capacity.
      if (m === "GET" && ["/build", "/world.json", "/mints", "/sheet"].includes(pathname)) {
        const limited = await admitAuthentication(req, env, "public");
        if (limited) return limited;
      }
      if (m === "GET" && home) {
        // Nonce only the static template's scripts, before substituting configuration.
        const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
        const asset = await browserAsset(env, "page", head);
        let page: string | null = null;
        if (!head) {
          const bytes = await asset.arrayBuffer();
          const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
          const hex = Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
          if (BROWSER_FILES.page !== `page-${hex}.txt`) throw new Error("Invalid browser template");
          page = new TextDecoder().decode(bytes).replaceAll("<script", `<script nonce="${nonce}"`)
            .replace("__GOOGLE_CLIENT_ID__", GOOGLE_CLIENT_ID)
            .replace("__GOOGLE_PICKER_KEY__", GOOGLE_PICKER_KEY)
            .replace("__BUILD__", BUILD_ID);
        }
        return new Response(page, {
          headers: {
            "content-type": "text/html; charset=utf-8",
            // GIS token popups (the Drive-vault flow) need the opener link kept
            // alive; plain `same-origin` makes them fail as popup_closed.
            "cross-origin-opener-policy": "same-origin-allow-popups",
            "content-security-policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
            // Observe locally. Sending CSP reports off-page can disclose URLs and source snippets.
            "content-security-policy-report-only": `script-src 'nonce-${nonce}' 'strict-dynamic'; script-src-attr 'none'; object-src 'none'; base-uri 'none'; report-to nomad-local`,
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
            "referrer-policy": "strict-origin-when-cross-origin",
          },
        });
      }
      // HOW IT WORKS. `help` is the command reference; this is the document —
      // the shape of every rule, and deliberately not one constant of it.
      // THE BUILD, ASKED FOR DIRECTLY (rome, 2026-10-13: an update landed and the
      // open page never said so). The room frame carries the world's build, but
      // only once the world has restarted and sent one; the Worker serves the new
      // build the instant a deploy lands, so the page asks here as well.
      if (m === "GET" && pathname === "/build") {
        // ...and every open page asks once a minute, so this is also where a
        // world still on the last build hears that a new one is live and
        // restarts onto it (ZoneDO.fetch, x-build) — without it, players already
        // connected never get the reweave line until someone happens to
        // reconnect. Fire and forget: the page's answer never waits on the world.
        // AT MOST ONCE PER BUILD_PING_EVERY_MS PER WORKER INSTANCE (2026-10-25
        // security review): anonymous polling can no longer wake a zone per
        // request, and the restart still lands within a minute of a deploy.
        const now = Date.now();
        if (now - lastBuildPing >= BUILD_PING_EVERY_MS) {
          lastBuildPing = now;
          for (const zone of ZONES) {
            const headers = new Headers({ "x-build": BUILD_ID, "x-build-check": "1", "x-zone": zone });
            const ping = env.ZONE.get(env.ZONE.idFromName(zone)).fetch(new Request(req.url, { headers })).catch(() => undefined);
            ctx?.waitUntil(ping);
          }
        }
        return new Response(BUILD_ID, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      }
      // AN INVITE LINK IS ITS OWN SMALL PAGE (rome, 2026-10-22). A Nostr client
      // previews a link by reading the page's card tags, and the game page is
      // too big for some of them to bother, so the posted note came with no
      // picture. This page is only the card and a step through to the game, so
      // the link itself shows the picture and the note carries nothing else.
      const inviteLink = m === "GET" && /^\/i\/([A-Za-z0-9]{10})$/.exec(pathname);
      if (inviteLink) {
        const to = "/?invite=" + inviteLink[1];
        return new Response(`<!doctype html><html><head><meta charset="utf-8">
<title>NOMAD</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="NOMAD">
<meta property="og:title" content="A letter for the road">
<meta property="og:description" content="A living text dungeon on Nostr. Someone has sent you supplies for the way in.">
<meta property="og:url" content="https://nomadmud.com${pathname}">
<meta property="og:image" content="https://nomadmud.com/og.jpg?v=4">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="A letter for the road">
<meta name="twitter:image" content="https://nomadmud.com/og.jpg?v=4">
<meta http-equiv="refresh" content="0;url=${to}">
</head><body style="background:#16120c"><script>location.replace(${JSON.stringify(to)})</script><a href="${to}">NOMAD</a></body></html>`, {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      }
      if (m === "GET" && guide) {
        const asset = await browserAsset(env, "guide", head);
        return new Response(head ? null : asset.body, {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      }
      if (m === "GET" && script) {
        const asset = await browserAsset(env, script, head);
        return new Response(head ? null : asset.body, {
          headers: { "content-type": "application/javascript; charset=utf-8" },
        });
      }
      if (m === "POST" && pathname === "/auth/challenge") return await handleChallenge(env);
      if (m === "POST" && pathname === "/auth/verify") return await handleVerify(req, env);
      if (m === "POST" && pathname === "/auth/ticket") return await handleTicket(req, env);
      // A name and a password bring a wanderer back (keysave.ts).
      if (m === "POST" && Object.hasOwn(KEYSAVE_ROUTES, pathname)) return await KEYSAVE_ROUTES[pathname](req, env);
      // Google is now self-custody only: the browser talks straight to Drive
      // (see /vault.js). The old custodial /auth/google endpoint is retired.

      // THE DUNGEON'S FACES ARE FILES NOW, not base64 baked into the script.
      // /icon.png, /apple-touch-icon*.png, /og.jpg, /icon-512.png, /door-bg*.jpg
      // and /card-bg/*.jpg all live in public/ and are served by the static-asset
      // binding before this Worker is ever woken, with public/_headers carrying
      // the same immutable caching these routes used to set by hand. The art was
      // six megabytes of the bundle; a Worker should not be a picture frame.
      // PWA-lite: a manifest so the game installs to a home screen and opens
      // standalone — deliberately NO service worker, so a refresh is always
      // current (four-ships-a-day survives no cache).
      if (m === "GET" && pathname === "/manifest.json") {
        return new Response(JSON.stringify({
          name: "NOMAD",
          short_name: "NOMAD",
          description: "a shared dungeon, alive whether or not anyone is watching",
          start_url: "/",
          display: "standalone",
          background_color: "#16120c",
          theme_color: "#16120c",
          icons: [
            { src: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" },
            { src: "/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
          ],
        }), {
          headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=86400" },
        });
      }
      // Keeper-only: sign the dungeon's kind-0 profile with the epoch key and
      // speak it to the relays. Guarded by ADMIN_TOKEN; shut if unset.
      if (m === "POST" && pathname === "/admin/publish-profile") {
        const token = env.ADMIN_TOKEN?.trim();
        if (!token || !timingSafeEqual(req.headers.get("x-admin-token") ?? "", token)) {
          return json({ error: "unauthorized" }, 401);
        }
        if (!isGameKeyConfigured(env)) return json({ error: "no_game_key" }, 409);
        if (relayList(env).length === 0) return json({ error: "no_relays" }, 409);
        const ev = signProfileEvent(env, PROFILE);
        await publishEvent(env, ev);
        return json({ published: true, id: ev.id, pubkey: ev.pubkey, relays: relayList(env) });
      }

      // Keeper-only: give the Old Blood badge to every wanderer who doesn't hold
      // it yet, and put its words out again (badges.ts awardOldBlood). Safe to rerun.
      if (m === "POST" && pathname === "/admin/award-old-blood") {
        const token = env.ADMIN_TOKEN?.trim();
        if (!token || !timingSafeEqual(req.headers.get("x-admin-token") ?? "", token)) {
          return json({ error: "unauthorized" }, 401);
        }
        if (relayList(env).length === 0) return json({ error: "no_relays" }, 409);
        const r = await awardOldBlood(env);
        return json(r, "error" in r ? 409 : 200);
      }

      // Keeper-only: retract events the epoch key itself signed (NIP-09, kind
      // 5) — e.g. stale/malformed leaderboard scores from a since-fixed bug.
      // Body: { ids: string[], kinds: number[], reason?: string }. Reaches the
      // Gamestr relay too, since 30762 scores are published there.
      if (m === "POST" && pathname === "/admin/publish-deletion") {
        const token = env.ADMIN_TOKEN?.trim();
        if (!token || !timingSafeEqual(req.headers.get("x-admin-token") ?? "", token)) {
          return json({ error: "unauthorized" }, 401);
        }
        if (!isGameKeyConfigured(env)) return json({ error: "no_game_key" }, 409);
        const body = await req.json<{ ids?: string[]; kinds?: number[]; reason?: string }>().catch(() => null);
        const ids = (body?.ids ?? []).filter((id) => /^[0-9a-f]{64}$/i.test(id));
        const kinds = (body?.kinds ?? []).filter((k) => Number.isInteger(k));
        if (ids.length === 0 || kinds.length === 0) return json({ error: "bad_body" }, 400);
        const ev = signDeleteEvent(env, { ids, kinds, reason: body?.reason });
        await publishScore(env, ev);
        return json({ published: true, id: ev.id, pubkey: ev.pubkey, relays: [...relayList(env)] });
      }

      // Keeper-only: for relays that ignore NIP-09 deletions (Gamestr blocks
      // kind 5 outright) but still honor addressable-replaceable semantics,
      // overwrite a stale score coordinate in place with a zeroed, retired
      // entry. Body: one of { entries: [{d, game, player, board, content}] }.
      if (m === "POST" && pathname === "/admin/retire-score") {
        const token = env.ADMIN_TOKEN?.trim();
        if (!token || !timingSafeEqual(req.headers.get("x-admin-token") ?? "", token)) {
          return json({ error: "unauthorized" }, 401);
        }
        if (!isGameKeyConfigured(env)) return json({ error: "no_game_key" }, 409);
        const body = await req.json<{ entries?: Array<{ d?: string; game?: string; player?: string; board?: string; content?: string }> }>().catch(() => null);
        const entries = body?.entries ?? [];
        const results = [];
        for (const e of entries) {
          if (!e.d || !e.game || !e.player || !e.board) {
            results.push({ error: "bad_entry", entry: e });
            continue;
          }
          const ev = signRetireScoreEvent(env, {
            d: e.d, game: e.game, player: e.player, board: e.board,
            content: e.content ?? "(retired — malformed pre-launch entry, superseded)",
          });
          await publishScore(env, ev);
          results.push({ published: true, id: ev.id, d: e.d });
        }
        return json({ results });
      }

      // Keeper-only: wipe the world SIM (mobs, ground, world state) and re-seed
      // fresh from the spawn tables. Player data in D1 is untouched. Guarded by
      // ADMIN_TOKEN. Best run when no one's connected. POST /admin/reseed?zone=door
      if (m === "POST" && pathname === "/admin/reseed") {
        const token = env.ADMIN_TOKEN?.trim();
        if (!token || !timingSafeEqual(req.headers.get("x-admin-token") ?? "", token)) {
          return json({ error: "unauthorized" }, 401);
        }
        const zone = url.searchParams.get("zone") ?? "door";
        if (!ZONES.has(zone)) return json({ error: "no_such_zone" }, 404);
        const headers = new Headers();
        headers.set("x-admin", "reseed");
        headers.set("x-zone", zone);
        const stub = env.ZONE.get(env.ZONE.idFromName(zone));
        return await stub.fetch(new Request(req.url, { method: "POST", headers }));
      }

      // The blinded mint counter (NIP.md): supply is public — serial,
      // time, rarity. Ownership is nobody's business. The LIST is capped for
      // the wire, but the count is a true COUNT (2026-08-20: it used to be
      // mints.length, which read 5000 forever once the ledger passed it).
      if (m === "GET" && pathname === "/mints") {
        const res = await env.DB.prepare(
          "SELECT serial, item_id, rarity, minted_at FROM mints WHERE voided_at IS NULL ORDER BY serial LIMIT 5000",
        ).all();
        const mints = res.results ?? [];
        const counted = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM mints WHERE voided_at IS NULL",
        ).first<{ n: number }>();
        return json({ count: counted?.n ?? mints.length, mints });
      }

      // The books, on demand. The live arena feed (kind 24913) is a SHOW — a
      // wanderer signs their own deeds, so a boast on it proves nothing. The
      // TRUTH of a record lives in D1, and here the DUNGEON hands it back
      // world-signed (kind 31573): ask for any pubkey and get a tally nobody
      // could forge. A spectator/leaderboard client verifies the feed against
      // this — talk is talk; the world's signature is the scoreboard.
      if (m === "GET" && pathname === "/sheet") {
        const pk = (url.searchParams.get("pk") ?? "").toLowerCase().trim();
        if (!/^[0-9a-f]{64}$/.test(pk)) return json({ error: "bad_pubkey" }, 400);
        if (!isGameKeyConfigured(env)) return json({ error: "no_game_key" }, 409);
        const row = await env.DB.prepare(
          "SELECT pubkey, name, hp, max_hp, created_at, kills, deaths, boss_kills, pvp_kills FROM players WHERE pubkey = ?",
        ).bind(pk).first<PlayerRow>();
        if (!row) return json({ error: "no_such_wanderer" }, 404);
        const ev = signSheetEvent(env, {
          pubkey: row.pubkey,
          name: row.name,
          hp: row.hp,
          maxHp: row.max_hp,
          zone: "door",
          born: row.created_at,
          kills: row.kills,
          deaths: row.deaths,
          bossKills: row.boss_kills,
          pvpKills: row.pvp_kills,
        });
        return json({ sheet: ev });
      }

      // The direct door: same protocol the relay door will speak, minus the relay.
      // The credential rides in the query string because a browser WebSocket
      // cannot set headers — but it is a 90-SECOND TICKET (POST /auth/ticket),
      // not the seven-day session token. A query string ends up in history, in
      // proxy logs and in screenshots; a ticket that opens one socket and dies
      // makes all three places worthless.
      //
      // Session credentials are never accepted in URLs; clients obtain a fresh
      // single-use ticket for each connection attempt.
      if (m === "GET" && pathname === "/ws") {
        if (req.headers.get("Upgrade") !== "websocket") {
          return json({ error: "expected_websocket" }, 426);
        }
        const ticket = url.searchParams.get("ticket") ?? "";
        const pubkey = await consumeTicket(ticket, env);
        if (!pubkey) return json({ error: "unauthorized" }, 401);

        const zone = url.searchParams.get("zone") ?? "door";
        if (!ZONES.has(zone)) return json({ error: "no_such_zone" }, 404);

        // NOTHING OF THE CLIENT'S REACHES THE DURABLE OBJECT. This used to copy
        // the request's headers wholesale and set x-pubkey/x-zone on top, which
        // meant every other header rode through untouched — including x-admin,
        // which the DO obeys unconditionally ("x-admin: reseed" re-seeds the
        // whole world sim). A guest token was all it took to send it.
        //
        // An ALLOWLIST, not a denylist: the two dangerous headers today are
        // x-admin and x-world, but the DO grows and the next privileged header
        // would arrive smuggle-able unless the default is deny. The DO needs
        // exactly one thing off the wire — the upgrade — and it reads the rest
        // from what we set here. /admin/reseed and /world.json already build
        // their headers from scratch, so /ws was the only way in.
        const headers = new Headers();
        headers.set("Upgrade", "websocket"); // the guard above already proved it
        headers.set("x-pubkey", pubkey);
        headers.set("x-zone", zone);
        headers.set("x-build", BUILD_ID); // a world on an older build restarts onto this one (ZoneDO.fetch)
        const stub = env.ZONE.get(env.ZONE.idFromName(zone));
        return await stub.fetch(new Request(req.url, { headers }));
      }

      // THE DOOR'S NEWS. Public and unauthenticated on purpose: it is read by
      // the threshold BEFORE anyone has a key, which is the whole point of it.
      // Nothing in the payload is private — the boards are opt-in, the arc and
      // the boss-fall already ride the zone feed to the relays, and the awake
      // count is what `who` prints in-game. No npubs are returned.
      //
      // Edge-cached so the front door costs the DO one hit a minute however
      // many people are looking at it.
      if (m === "GET" && pathname === "/world.json") {
        const zone = url.searchParams.get("zone") ?? "door";
        if (!ZONES.has(zone)) return json({ error: "no_such_zone" }, 404);
        // Ignore arbitrary query parameters in the cache key. A build change
        // cannot reuse a snapshot from the previous release.
        const cacheKey = new Request(url.origin + "/world.json?zone=" + zone + "&build=" + BUILD_ID);
        const cache = typeof caches !== "undefined" ? caches.default : undefined;
        const cached = await cache?.match(cacheKey);
        if (cached) return cached;
        const headers = new Headers();
        headers.set("x-world", "1");
        headers.set("x-zone", zone);
        const stub = env.ZONE.get(env.ZONE.idFromName(zone));
        const res = await stub.fetch(new Request(req.url, { headers }));
        const body = await res.text();
        const response = new Response(body, {
          status: res.status,
          headers: {
            "content-type": "application/json",
            "cache-control": "public, max-age=45",
            "access-control-allow-origin": "*", // the colosseum is on its own origin
          },
        });
        if (res.ok && cache) await cache.put(cacheKey, response.clone());
        return response;
      }

      return json({ error: "not_found" }, 404);
    } catch (err: any) {
      // THE CALLER GETS "internal" AND NOTHING ELSE. This used to hand back
      // err.message, which is written by D1, by the runtime, by nostr-tools —
      // none of them writing for a stranger's eyes. A thrown SQL error names
      // tables and columns; a binding error names bindings. That is a free map
      // of the inside of the server, handed to whoever managed to break it.
      //
      // The message still goes to the log, where the keeper can read it and the
      // player can't (wrangler tail).
      console.error("[500]", req.method, new URL(req.url).pathname, err?.stack || err?.message || String(err));
      // The host's database failing is not the game failing: say which (2026-12-03).
      if (/D1_ERROR/.test(String(err?.message ?? err))) return json({ error: "host_down" }, 503);
      return json({ error: "internal" }, 500);
    }
  },

  // The dungeon forgets the forgettable: guests who never chose a name,
  // carry nothing, hold no living claim, and haven't been seen in 30 days
  // fade from the ledger. Named players are never pruned, and neither is one
  // saved with a name and a password (keysave.ts): saving it says they mean
  // to come back. A save whose wanderer is gone goes with it.
  async scheduled(_ctrl: ScheduledController, env: Env): Promise<void> {
    const cutoff = Math.floor(Date.now() / 1000) - 30 * 24 * 3600;
    await env.DB.prepare(
      `DELETE FROM players
       WHERE named = 0
         AND last_seen < ?
         AND pubkey NOT IN (SELECT pubkey FROM player_items)
         AND pubkey NOT IN (SELECT pubkey FROM mints WHERE voided_at IS NULL)
         AND pubkey NOT IN (SELECT pubkey FROM key_saves)`,
    ).bind(cutoff).run();
    await env.DB.prepare("DELETE FROM key_saves WHERE pubkey NOT IN (SELECT pubkey FROM players)").run();
    await env.DB.prepare("DELETE FROM keysave_tries WHERE tries_at < ?").bind(Math.floor(Date.now() / 1000) - 24 * 3600).run(); // old counts of wrong passwords
  },
} satisfies ExportedHandler<Env>;
export default worker;
