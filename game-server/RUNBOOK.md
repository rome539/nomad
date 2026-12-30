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

### Gate transfers

Apply migration 435 before deploying the gate transfer code. Each zone uses
one row in `gate_transfers` to resolve interrupted commands. A non-null
`delivery` records a paid floor delivery. The world writes its delivery ID
to `b:meta.gateDelivery` in the same transaction as the floor and clears the
D1 payload after storage sync. A wake recovers interrupted deliveries.

Before a rollback or intentional reseed, check pending deliveries with
`SELECT zone FROM gate_transfers WHERE delivery IS NOT NULL`. Keep the
current recovery code running until it has cleared any pending deliveries.
An older build can discard the world receipt during a save. Restoring D1
and world storage to different points also requires reconciling deliveries.

### Death and theft settlements

Apply migration 436 before deploying the settlement code. A final kill writes
a receipt to `b:meta.deathsOwed` in the same world transaction that removes
the creature and lays its floor drops. After storage sync, one D1 batch pays
the kill, assists, journal, weapon deed, pack items and badge rows. That
batch first inserts the receipt ID into `settlements`, so a replay that finds
the ID already there is known paid and never pays twice. A theft writes
`b:meta.theftsOwed` with the thief's hold, then deletes the pack row. Pack
loads skip rows a pending theft names. The tick and every wake finish what is
still owed; `settlements` rows older than 90 days are pruned.

Before a rollback or intentional reseed, let the current build clear any
`deathsOwed` and `theftsOwed` in `b:meta`. An older build drops them on its
next save.

### Rolling the Worker back: which builds are safe

**After the spawn split, do not deploy `e493946` or earlier directly.**
The next ordinary world save replaces `b:seeded` with `b:placedSpawns`
(floor spawn keys) and `b:seededDens` (den IDs) in one SQLite transaction.
No D1 migration or reseed is required. Older writers delete the new rows.
Prefer fixing forward. Never clear a ledger to resolve a size warning.

For a required downgrade, first run the current build at 100% with
`SIM_LEDGERS_IN_META=1`. Confirm `SEED LEDGERS FOLDED into b:meta` for
every zone on that version, after the final split writer has stopped.
Keep the flag set until switching to the verified older version. Stop if
any zone is unconfirmed. Remove the flag on forward upgrade. For earlier
targets also prepare exploration and groups as applicable below.

**After the exploration split, do not deploy `e2bc329` or earlier directly.**
Older code reads only the recent entries in `b:walk:<player>` and deletes
the full blocks on save. Prefer fixing forward. Each exploration list
keeps its last 1–512 entries in that row. Earlier blocks of up to 512 rooms or 16 KiB are in
`b:walkpart:<field>:<index>:<player>`. A normal save converts oversized
legacy rows atomically. No D1 migration or reseed is needed.

An `exploration records isolated` warning means the reader found a missing,
malformed or orphaned block. Other players continue saving normally. The
affected player's readable rooms load, but exploration changes for that
player remain in memory only until the rows are repaired. Preserve the
originals, verify the block lengths against the player row on a local copy
and fix forward. Do not reseed or downgrade during isolation.

For a downgrade to `e2bc329` or `f39fe44`, deploy the current code at 100% with
`SIM_WALKS_TOGETHER=1`. Keep it set until every zone has woken and logged
`EXPLORATION FOLDED, b:walkpart rows absent` on that version. Stop if a
zone is unconfirmed or another writer can split rows again. Remove the
flag on forward upgrade. Earlier targets also require the checks below.
The groups and seed switches alone do not preserve exploration.

**After the groups split, do not deploy `6dcc6f2` or an earlier build directly.**
The first ordinary world save moves `b:meta.groups` to `b:groups` in the
same SQLite transaction as the other world rows. No D1 migration or reseed
is required. The older reader ignores the new row and its first save deletes
it. Folding the seed ledgers does not protect groups. Fix forward with the
current storage reader and writer when possible.

If recovery specifically requires `6dcc6f2`, first deploy the current code
with `SIM_GROUPS_IN_META=1` at 100% traffic. Keep the flag set while preparing.
Each zone must wake and complete an ordinary save on this version. Confirm
`simstore: GROUPS FOLDED into b:meta, b:groups absent` for **each zone**
on that version, with no subsequent split writer. An untouched zone, a mixed
deployment or a missing confirmation blocks rollback. This transaction
preserves the group state inline and removes the separate row. The flag
does not address D1 or any other incompatibility. Recheck those below.
Remove the temporary flag on forward upgrade to resume separate storage.

The Wood compatibility notes below cover
only the earlier floor split.

**Do not roll back to 1d5725e.** That December 3 recovery build deletes
country job boards (`b:jobs:*`) on its first save and drops accepted jobs
(`jobsTaken`) when it rewrites `b:meta`. Returning to a newer version cannot
recover those records. Folding the seed ledgers does nothing to protect jobs.
D1 time travel does not cover these rows.

| Candidate | Save compatibility for the Wood release |
|---|---|
| Historical build `354a46f` | The storage regression checks a round trip with this revision. It reads every Wood row, then combines them on save. See the ordering caveat below. |
| Before `bcd8b4e` (December 7, 2026), including `1d5725e` | Unsafe. These versions predate the country board rows. |
| Any other revision | Verify the specific reader and writer before use. A date or a shared row prefix alone cannot establish compatibility. |

The Wood keeps its existing `b:ground:wood` row in place as the first of
four groups. The first ordinary save puts the remaining groups in
`b:ground:wood:1` through `:3` in the same transaction. The base row can
hold `{}` while other groups have contents. A completely empty Wood has no
floor rows. The new reader restores room order across groups. An older reader
can scan the groups separately on its first wake and resolve a tied clue
differently. To preserve scan order during recovery, deploy a forward fix
with the current storage code.

1. Identify the exact commit and deployed Version ID from the release record
   and `npx wrangler versions list`. Check any intervening D1 migrations.
2. Check a local save round trip through the target and back, including
   floors, track timestamps, jobs, seed ledgers, groups, creature rows and player
   maps. The regression suite covers the Wood release's previous storage
   code. Recheck compatibility when the save format changes.
3. Use `npx wrangler rollback <verified-version-id>` only for a verified
   target. If the target or compatibility is uncertain, fix forward.
4. Confirm the running version in the logs and check the next world wake
   and save for errors.

Historical storage tests in `scripts/test-seed-ledgers.mjs` cover older
floor and seed migrations in isolation. Their seed fold is insufficient
for a world with shared boards and accepted jobs.

### A bad migration, or bad data

1. **Stop bad writes first.** Use the compatibility checks above before
   rolling back. If no verified version is available, fix the writer and
   deploy the correction before restoring the database.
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


## Checking production logs

**Start with the dedicated read-only token in `~/.cf-logs-token`.** Wrangler
deployment OAuth returned HTTP 403 for historical events even though deployments,
analytics and live tail worked. The same query with the logs token returned 200.
On 403, verify the credential source and NOMAD account first. Leave Chrome,
login sessions and permission settings alone. Never print the token or raw events.

Run from `game-server/` with Node 22. This reads the last three hours. To
check an earlier window set `to` to a UTC timestamp using `Date.parse`.
Keep the top-level limit. Setting only the nested limit returned just 50 rows.

```sh
node --input-type=module <<'NODE'
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
const { account } = JSON.parse(readFileSync('node_modules/.cache/wrangler/wrangler-account.json', 'utf8'));
const id = account.id ?? account;
if (!/^[0-9a-f]{32}$/i.test(id)) throw Error('Check the NOMAD account cache');
const token = readFileSync(homedir() + '/.cf-logs-token', 'utf8').trim();
const to = Date.now(), from = to - 3 * 3600000, limit = 2000;
const response = await fetch('https://api.cloudflare.com/client/v4/accounts/' + id +
  '/workers/observability/telemetry/query', {
  method: 'POST', redirect: 'error',
  headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ queryId: 'nomad-postrelease', view: 'events', limit,
    timeframe: { from, to }, parameters: { datasets: ['cloudflare-workers'], limit,
      filters: [{ key: '$metadata.service', operation: 'eq', type: 'string', value: 'nomad-server' }] } })
});
if (!response.ok) throw Error('Log query HTTP ' + response.status);
const { events, count } = (await response.json()).result.events;
console.log(new Date(from).toISOString(), new Date(to).toISOString(), events.length, 'events');
if (events.length >= limit || count > events.length) throw Error('Split this window and retry');
const groups = new Map();
for (const e of events) {
  const version = e.$workers?.scriptVersion?.id?.slice(0, 8) ?? 'unknown';
  if (!groups.has(version)) groups.set(version, []);
  groups.get(version).push(e);
}
for (const [version, rows] of groups) {
  const text = e => String(e.source?.message ?? e.$metadata?.message ?? '');
  const hits = re => rows.filter(e => re.test(text(e))).length;
  const mem = rows.filter(e => text(e).includes('NOMAD_MEM')).map(e => e.source);
  const peak = key => mem.length ? Math.max(...mem.map(s => s?.[key] ?? 0)) : null;
  console.log(version, { events: rows.length, samples: mem.length,
    wakes: hits(/world wakes/), completed: hits(/world woke in/),
    buildExits: hits(/newer build is live/), slowCommands: hits(/SLOWCMD/),
    slowTicks: hits(/SLOWTICK/), errorLevel: rows.filter(e =>
      e.source?.level === 'error' || e.$metadata?.level === 'error').length,
    failureMessages: hits(/failed|D1_ERROR|overloaded|exceeded/i),
    maxTickMs: peak('maxTickMs'), maxWaitMs: peak('maxWaitMs'),
    maxDirtyPlayers: peak('dirtyPlayers') });
}
NODE
```

For longer periods, repeat in consecutive windows of at most three hours.
Match outgoing versions and build exits to deployment times before classifying
errors. These are logged events, not a history of every request. Live tail only
covers the time it runs. Keep player names, keys, URLs and receipts private.

## Reading slow movement logs

`SLOWCMD action=cmd:go` appears when queue wait plus work reaches 1,500 ms.
A high `wait` means an earlier event held the queue. Check that event first.
The `move*` values are milliseconds within `handle`. Repeated phases add
together. Missing phases were never reached.

- `moveChecks` groups command preparation, dispatch guards and movement checks.
- `moveInk` covers carried maps. `moveDeeds` covers descent records.
- `moveRoom` covers arrival feeds, status and room description. `moveContext`
  includes entry effects and nearby panel updates.
- `movePlayerSave` measures the existing position write including await time.
  The outer `save` measures the subsequent checkpoint. Compare D1 telemetry
  before attributing a delay to SQL execution.
- `moveFollow` includes marking the world dirty and all follower steps.
- `movePost` covers the updates after dispatch, including combat panel sync,
  for both successful and refused moves. It ends before the checkpoint.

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
| `simChars`, `simRows` | Estimated serialized size in UTF-16 code units and number of cached rows. Creature snapshots now count the full committed JSON including clocks. Expect a possible one-time increase compared with older builds that excluded creature clocks. This counter does not measure heap memory. |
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

### Automatic Door allocation samples

From `game-server`, run `node scripts/watch-memory.mjs --check` for a single
read of the latest metric, or `node scripts/watch-memory.mjs --watch` to monitor
for up to four hours with a cap of 12 successful captures. Run one watcher at a time. Keep the Mac
awake and online. Ctrl-C stops a foreground watcher. This is an external Node
22 process using the Wrangler account cache, Wrangler authentication (or
`CLOUDFLARE_API_TOKEN`) and Go's pprof tool. It needs analytics, namespace
access and Workers Scripts Read. Keep the logs token for the log query above.
No credentials belong in this repository or in the game.

The watcher queries only the Door in the NOMAD ZoneDO namespace about
every 30 seconds. A reading of at least 54 decimal MB after a rise of 3 MB
within two minutes can start a 40-second profile early. At most four early
profiles are allowed, spaced at least 15 minutes apart. The 60 and 66 MB
thresholds can each override a lower tier's five-minute cooldown on a newer
reading. Readings older than three minutes cannot trigger. Failed requests,
decodes and writes back off and respect Retry-After without spending a slot.
The watcher can poll for three more minutes after the last slot within the
four-hour window. Set NOMAD_WATCH_UNTIL to an earlier Unix millisecond
deadline when replacing a watcher.

For source lines, set NOMAD_PROFILE_MAP to a private local directory with
index.js and index.js.map from the deployed revision. Use the same build
inputs and SERVER_REV as deployment in an isolated checkout, enabling
upload_source_maps only in that temporary copy and running Wrangler with
deploy --dry-run --outdir. Never publish the map. Refresh it after a deploy.
The decoder checks multiple names against bundle positions before mapping.
Zero mappedFrames means no matches accepted. This check is heuristic.

Read ~/.nomad-memory/status.json for freshness and capture-*.json for the
20 highest sampled stacks, leaf first. Times are Unix milliseconds. The
metricAt in a capture is the earlier trigger. readings-*.json records delayed
Door points at or above 60 MB and points timestamped inside a capture request.
A null captureStart means no request covered that timestamp. A match shows
temporal overlap only. Compare start and finish against the same build's
logs. A deploy or wake breaks attribution. Short spikes can still be missed.
Profiles measure allocations. They cannot establish retained heap size.
The decoder deletes its private temporary pprof file and retains only numeric
metrics, fixed labels, allowlisted functions, source files and coordinates.
Unknown names appear as other. A zero-sample capture is inconclusive.

### Reading the additional NOMAD_MEM counters

Subtract adjacent samples with the same build, runtimeAt, instance and wake.
Use the elapsed time between samples. Never compare across resets. These
numbers use the existing log cadence and are not written into saved state.

- `moveFrames`, `inventoryFrames`, `combatFrames`, `mapFrames` and `otherFrames`
  classify frames by the final slow-log category. They include attempts.
  `movedRooms` counts cmdGo room changes including followers. `fightingRounds`
  counts session-rounds that started in combat. `benchDraws` and `benchChars`
  count successful inventory panel sends and encoded characters.
- `townBeats`, `farmBeats`, `farmScans`, `wildTicks`, `herdTicks`,
  `creatureMoveCalls` and `contextDraws` measure work calls. A move attempt
  need not change rooms. These counts do not identify individual players.
- Compare `routeHits`, `routeMisses`, `distanceHits`, `distanceMisses`,
  `distanceBuilds` and `distanceReuses` with allocated and resident buffer sizes.
  `nearHits`, `nearMisses`, `nearBypass`, `nearRoomsBuilt` and `nearRotations`
  count bounded searches and capacity rotations. `nearDayRooms` is a current
  size, so read it directly. Exit changes invalidate routes independently.
- `json*Chars` counts newly serialized row strings including comparisons and
  retries. `wrote*Chars` counts payloads after a successful transaction.
  The families are Creature, Ground, Meta, Group, Spawn, Explore, Job and Country.
  Both measure UTF-16 code units. Neither measures the heap. Legacy folded
  data counts under Meta. Sum the wrote counters to check against savedChars.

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

**Recovery.** Follow “Rolling the Worker back” above. The December 3
recovery build is unsafe for current job data. If no verified target exists,
deploy a forward fix using the current save format.

**Before every ship**, record the deployed Version ID and commit, check
changes to `src/simstore.ts` and the saved fields, and update the table
above when compatibility changes.

**Then fix forward.**
1. Note the time it went bad.
2. Pull the logs: the tail above, and ask Cloudflare's support agent for the
   Durable Object's resets and errors at that time (worker `nomad-server`,
   database `nomad`, id `ea7a1945-4a31-429b-9cc8-f66e8964142d`).
3. Find what is holding the memory before anything ships again; the next
   candidates are the size of the world loaded at wake and anything kept per
   connection.
4. Ship the fix together with everything the rollback took out.
