# RUNBOOK — when the dungeon's keys go wrong

Two keys, two very different fires. Know which one you're in.

## Retiring historical Google custody

The current Google flow uses a browser-encrypted Drive vault. The old
`google_accounts` table and `KEY_ENC_SECRET` belong to the retired custody flow;
they do not enable the current login. The old `/auth/google` endpoint must stay
disabled during cleanup.

1. Check only the legacy row count and key-binding presence first. Do not put
   account identifiers, ciphertext, or plaintext keys into reports or logs.
2. Keep the old row and encryption key until its owner has demonstrated control
   of the same Nostr identity and verified an independent, decryptable backup.
   Merely creating a new character or a new vault does not prove migration.
3. If that row is the only recovery copy, design a separate authenticated
   recovery procedure before deletion. Do not restore the old public custody
   endpoint as a shortcut.
4. After the owner explicitly approves retirement of the verified migrated
   record, remove only that record. Check the remaining count again.
5. Remove the legacy encryption-key binding only when no records depend on it.
   Document the outcome without including the identity or secret material.

This checklist authorizes no deletion by itself. The security audit preserved
the existing records and key binding.

## The epoch key leaked (GAME_SK_HEX) — recoverable, ~15 minutes

Symptoms: signed events you didn't make — loot certs, feed lines, profile
edits — authored by the current epoch npub.

1. **Shut the mouth.** `npx wrangler secret put GAME_SK_HEX` with any junk
   value (or delete it). Signing stops instantly; the game keeps running —
   walking, fighting, chat all work, only sealing/publishing pause.
2. **Mint the successor.** Offline, with the paper root:
   `ROOT_NSEC=nsec1... node scripts/mint-dungeon.mjs 2 '<current attestation content JSON>'`
   (Fetch the current content from any relay: kind 31574, author = root,
   `d=epoch`. Epoch 3 next time, and so on.)
3. **Arm the new hand.** `wrangler secret put GAME_SK_HEX` with the new
   epoch hex.
4. **Publish the new attestation** (it replaces the old on relays — it
   carries the closed `[since, until)` window for the burned epoch, so
   everything legitimately signed before the breach verifies forever).
5. **Re-publish the kind-0 profile** — the dungeon's face must follow its
   new voice: `curl -X POST .../admin/publish-profile -H "x-admin-token: …"`.
6. **Void the breach.** Any mint serials created in the breach window:
   `UPDATE mints SET voided_at = unixepoch() WHERE minted_at >= <breach start> AND minted_at < <rotation>`
   The blinded counter makes the voiding public; serials are never reused.
7. Tell people. The attestation is the proof; the announcement is the
   courtesy.

## The root key is lost — annoying, not fatal

Nothing breaks today: the epoch key keeps signing, everything verifies.
What you've lost is the *ability to rotate*. If the epoch key later leaks,
you'd have to found a new dynasty (new root, new attestation chain) and
ask clients to trust it — ND-style trust-set append, socially messy but
survivable. Prevention is cheaper: the root nsec lives on paper, twice,
in two places.

## The root key leaked — the fire with no extinguisher

Whoever holds the root can attest their own epochs and speak as the
dungeon's authority. There is no on-protocol recovery — that's the deal
that makes root signatures final. Response: publicly announce the new
root from every channel you control (the old epoch key, the repo, the
site), and clients pin the new root. This is why the root never touches
a computer that syncs.

## The database went wrong: getting it back

Two stores, two different answers.

- **Player data** (characters, items, mints, dens, journals) is the D1 database
  `nomad`. Cloudflare keeps every moment of its last 30 days and can put the
  whole database back to any of them. This is the one that matters.
- **The living world** (creatures, what lies on the ground, weather) is inside
  the world object. It is not restored; it is re-seeded from the spawn tables
  (`POST /admin/reseed`), and no character is touched by that.

### Applying migrations

    node scripts/migrate.mjs --remote --status    # what would run
    node scripts/migrate.mjs --remote             # run it

It applies what has not run yet, in order, and writes each file down in the
database's `schema_migrations` table as it lands. It stops on a skipped file,
on two files sharing a number, and at the first file that fails. Before it
changes production it prints a **restore point** (a bookmark and the time).
Keep that line until the ship is confirmed good.

The first time only, production has no record yet:

    node scripts/migrate.mjs --remote --baseline <last migration already applied>

### Rolling the Worker back: which builds are safe

The world's storage has been split into new rows four times (the creatures,
the walk, the floor, the seed ledgers). A build older
than a split does not know that split's rows: it wakes without what they hold,
and its first save deletes them as strays. Coming forward again does not bring
any of it back. Check the target against this before rolling back:

| Target build | Safe? | What an older build loses |
|---|---|---|
| b057046 (2026-11-30) or later | yes: `npx wrangler rollback <its Version ID>` | nothing |
| d2d5b84 (2026-11-27) up to b057046 | **only after the fold below** | the seed ledgers: every taken floor item is laid again, every empty den filled |
| before d2d5b84 | **no** | every floor: the loot on it, item instances, wear, rolls, torches and tracks (the floor rows, `b:ground:*`); the fold does not help |
| before be31aa1 (2026-11-05) | **no** | the above, and every player's walked rooms, wall marks and trail (`b:walk:*`) |
| before d5d24e1 (2026-08-10) | **no** | the above, and every creature in the world (`b:creatures:*`) |

A target before d2d5b84 is ruled out unless the floor (and, before be31aa1,
the walk; before d5d24e1, the creatures) is first converted back to the shape that build reads; no tool does
that today. Roll forward with a fix instead. If the floor rows are already
gone, the floor cannot be rebuilt from anything that is left: the world object
is not covered by the database restore.

**The fold**, for a target from d2d5b84 up to b057046. Builds in that range do
not know the `b:seeded` row and would delete it. Prepare the storage first:

1. **Name the target.** `npx wrangler versions list` (the ten newest) and
   write down the target's **Version ID**; check its date against the commit
   (it must be from d2d5b84 up to b057046). A target off that list is not a
   rollback but a deploy of its commit, in step 4.
2. **Deploy the prep**, the current build (any build after 1645444: those
   log the fold line in step 3) with the switch on:
   `npx wrangler deploy --var SIM_LEDGERS_IN_META:1`.
   Write down the Version ID it prints. This is a new version, and the version just before it
   is a split-era build, so from here on nothing may deploy, and nothing may be
   rolled back to, but the target.
3. **See the fold land.** `npx wrangler tail nomad-server --format json`, open
   the game so the world wakes, and wait for the line
   `simstore: SEED LEDGERS FOLDED into b:meta, b:seeded deleted` in an event
   whose `scriptVersion.id` is the **prep's** Version ID. Until that line is
   seen, the storage is not ready.
4. **Roll back by ID, never bare:**
   `npx wrangler rollback <target Version ID> -m "rollback to <commit>, ledgers folded"`.
   A bare `wrangler rollback` goes to the version before the prep, a split-era
   build, and its first save moves the ledgers straight back out of `b:meta`.
   (A target off the list: check out its commit and `npm run deploy` here.)
5. **See the target running**: the tail's `scriptVersion.id` is the target's.
   It finds the ledgers in `b:meta`, where it always looked.
6. **Coming forward again**: deploy the current build **without** the switch.
   It reads the ledgers out of `b:meta` and moves them back into `b:seeded`
   on its first save.

If any split-era build runs between steps 3 and 4 (a deploy, a bare rollback,
another prep without the switch), the fold is undone: start again at step 2.

Do not skip the fold. If an unprepared rollback already ran, the old build
rebuilt its ledgers from the spawn table after it had re-laid and refilled;
the extra loot and creatures are in the world, and coming forward again does
not take them back. The checks for all of this, the d2d5b84 edge and the
build before it included, are `scripts/test-seed-ledgers.mjs`.

### A bad migration, or bad data

1. **Stop the bleeding first.** If the new code is what is writing bad rows,
   roll the Worker back (`npx wrangler rollback <Version ID>`, always naming
   the version) before touching the database, or the restored database is
   damaged again at once.
   Check the target against "Rolling the Worker back: which builds are safe"
   first: a build from before 2026-11-27 deletes the world's floors, and one
   from 2026-11-27 up to 2026-11-30 needs the fold first.
2. **Find the moment.** Use the restore point the migration tool printed, or
   ask for the bookmark of a time just before the damage:
   `npx wrangler d1 time-travel info nomad --timestamp=2026-11-10T14:30:00Z`
3. **Restore.** `npx wrangler d1 time-travel restore nomad --bookmark=<bookmark>`
   (or `--timestamp=`). It prints the bookmark it replaced; keep it, because
   restoring to that one undoes the restore.
4. **Restart the world** so it reads the restored rows: `npm run deploy`.
   Players reconnect on their own.
5. **Take the restored migrations back off the record** if the restore went
   behind them. The record is a table in the same database, so it went back
   too: `node scripts/migrate.mjs --remote --status` shows the truth.
6. Tell people what they lost. A restore takes EVERYTHING back to that moment:
   every item found, sealed or traded since is gone, for every player. Restore
   to the latest moment that is clean, not a round hour.

A restore cannot reach past 30 days, and it is all or nothing: there is no
restoring one table or one player. For one player's rows, restore nothing;
read the old values out of an export (below) and write them back by hand.

### A copy that Cloudflare does not hold

Time travel lives in the same account as the database. For a copy that
survives losing the account:

    npx wrangler d1 export nomad --remote --output="$HOME/nomad-backups/nomad-$(date +%F).sql"

Keep it OUT of this repository and out of any synced folder: it holds every
player's public key, name and inventory. The database may pause for the few
seconds the export takes.


## Investigating a memory rise

Search the Worker logs for `NOMAD_MEM`. Compare the same minutes on the Door's
[Durable Object memory chart](https://developers.cloudflare.com/durable-objects/observability/metrics-and-analytics/#memory-usage).
Use a short time range and the same timezone. The chart samples the whole isolate.
The logs measure specific caches and work in the game. They cannot identify a
garbage collection or measure the entire heap.

1. Group by `build`, `runtimeAt` and `instance`, then order by `seq`. The timestamp
   `runtimeAt` marks the first zone constructed in this module. It is a correlation
   hint and can coincide across isolates. A higher `wake` on the same instance means
   another load. Check `sockets` for connections that survived a restart.
2. For morning peaks, compare `loaded` or `beforeReplay` with the `replay` steps
   and `caughtUp` after weather. Gaps of five minutes or more get at most five
   checkpoints. Check `wakeFailed` and `replayFailed` alongside the next load.
   For a world replay failure, the room counts reflect the index before cleanup.
   During weather replay the temporary indexes have already been released.
3. For daytime growth, compare consecutive `minute` records on one instance.
   They follow completed ticks at least 60 seconds apart. An `empty` record
   marks the last departure, rate limited to once per minute. A gap in records
   does not imply zero memory. No timer wakes a sleeping world to collect data.

| Fields | Interpretation |
| --- | --- |
| `routeBytes`, `distanceBytes` | Current typed array payloads in the two path caches. Excludes graph, map and object overhead. |
| `routeAllocBytes`, `distanceAllocBytes`, `routeBuilds`, `routeReuses` | Cumulative per instance. Rising allocations with flat current bytes indicate buffers being replaced. Compare with `exitsVersion`. |
| `simChars`, `simRows` | Current cached save strings in UTF-16 code units and number of rows. |
| `saves`, `savedRows`, `savedChars`, `fullFlushes` | Cumulative save calls completed, committed row upserts, value code units and full flushes. Compare differences between samples. |
| `ticks`, `fastTicks`, `frames` | Cumulative completed ticks, ticks with less than half the idle interval since the previous tick, and handled socket frames. |
| `gapMs`, `replayStage`, `step`, `weatherStep` | Time being replayed and phase (world, cleanup or weather). Step counts include the step that started and failed. |
| `roomLists`, `replayPositions`, `replayRooms` | Room lists in the active index, creature positions in the replay index and room entries in temporary walks. The last two should return to zero after replay. |
| `queued` | Operations waiting behind the running operation. |
| `maxTickMs`, `maxWaitMs` | Longest elapsed times for a completed tick and a socket queue wait since the previous record. |
| `walked`, `paths`, `wall`, `trail` | Total room entries across the corresponding player collections, including offline history. Intermediate replay checkpoints reuse the first checkpoint’s counts. |

If the counts stay flat while the chart rises, capture a short
[production allocation profile](https://developers.cloudflare.com/workers/observability/profiling-in-production/)
during the rise. Compare allocation sites with the counter changes. A profile
cannot establish which allocations survived collection.

## The world server runs out of memory (the 2026-12-03 outage)

**What happened.** About 7:00 AM Eastern on 2026-12-03 the world server (the
Durable Object) went over its 128 MB and Cloudflare reset it. Each reset
killed a half-done world load, and the dead loads backed up the database
until it refused everyone, logins too (`D1 DB is overloaded. Requests queued
for too long`, 7:01 to 7:15). Then the server woke, ran out of memory and was
reset again, 39 times from 7:16 to 7:24. The rollback at 7:24 ended it.
Cloudflare's support agent read their own logs to find this; their status
page showed nothing.

**Suspect (unproven).** The creatures' route cache added in c80099d
(`src/routes.ts`) kept 400 routes as maps of room names: about 23 MB over the
world's 1,831 rooms. 3f12a1f stores them as one small number per room, about
1.5 MB. A second fix makes everyone who arrives during a slow wake wait on one
world load instead of each starting their own (`init`/`wakeWorld` in
`src/zone.ts`), so a slow wake can no longer jam the database.

**How you know it has happened again.**
- The door says "NOMAD is down right now…", or logins hang.
- `npx wrangler tail nomad-server --format pretty` shows `exceeded its memory
  limit` or `D1 DB is overloaded`.

**Roll back** (from `game-server`; `npx wrangler login` first if it asks):

    npx wrangler rollback 9d9560c0-6318-411d-9c01-978000b5013d

That is 1d5725e, the build that ended the 2026-12-03 crash loop. It has no
route cache. It is after b057046, so it is safe (see the table above): no
world reset, players and items untouched. It takes out everything shipped
after it; nothing is lost, and it all comes back with the next ship once the
memory is found.

**Before every ship until this is settled:** check the change does not alter
how the world is saved (`src/simstore.ts`, the `b:` rows). If one does, the
rollback above may stop being safe: say so before shipping, and add a row to
the table above.

**Then fix forward.**
1. Note the time it went bad.
2. Pull the logs: the tail above, and ask Cloudflare's support agent for the
   Durable Object's resets and errors at that time (worker `nomad-server`,
   database `nomad`, id `ea7a1945-4a31-429b-9cc8-f66e8964142d`).
3. Find what is holding the memory before anything ships again; the next
   candidates are the size of the world loaded at wake and anything kept per
   connection.
4. Ship the fix together with everything the rollback took out.
