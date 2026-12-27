// THE ONES THAT EAT THE DEAD BESIDES (2026-12-05). The cave's spiders, polecats,
// hogs and crayfish went on SCAVENGERS on 2026-12-04 for the eating, the going
// bold and the dragging, and picked up the rest of a scavenger's ways with it:
// they walked the scent of the dead before their hunger, turned with the hyenas
// as one pack, went deaf to a fight, became the dire hyena's kin and its storm.
// These run the real code on a small world with fixed dice, and ask what the
// animals DO, not what the source says.
//
// Run from test-regressions.mjs, and on its own against any src (for before/after):
//   node scripts/scavenger-checks.mjs [path/to/src]
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

/** Fixed dice: every roll is `v` (0 = every chance lands, the first exit is taken). */
function dice(v) {
  const real = crypto.getRandomValues;
  crypto.getRandomValues = (a) => { a.fill(Math.floor(v * 4_294_967_296) >>> 0); return a; };
  return () => { crypto.getRandomValues = real; };
}
/** A seeded run of dice, the same every time. */
function seeded(seed) {
  const real = crypto.getRandomValues;
  let s = seed >>> 0;
  crypto.getRandomValues = (a) => {
    for (let i = 0; i < a.length; i++) { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); a[i] = (t ^ (t >>> 14)) >>> 0; }
    return a;
  };
  return () => { crypto.getRandomValues = real; };
}
/** A clock that only moves when told. */
function clock(at) {
  const real = Date.now;
  const c = { now: at, restore: () => { Date.now = real; } };
  Date.now = () => c.now;
  return c;
}

export async function run({ check, checkAsync, srcRoot }) {
  const dir = await mkdtemp(join(tmpdir(), 'nomad-scav-'));
  try {
    const out = join(dir, 'scav.mjs');
    await build({
      stdin: {
        contents: [
          "export {ZoneDO} from './zone';",
          "export {creatureMoves, scavengerFeeds, scavengerBold} from './ai';",
          "export {SCAVENGERS, OUTDOOR_ROOMS, HUNGRY_AT, SCAVENGER_BOLD_AT, SCOOP_GRACE_MS, SCOOP_NOSE_MS} from './zone-data';",
          "export * as zd from './zone-data';",
        ].join('\n'),
        resolveDir: srcRoot, sourcefile: 'scav-entry.ts', loader: 'ts',
      },
      bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent',
      plugins: [{ name: 'worker-text', setup(b) {
        b.onLoad({ filter: /(?:nip46-bunker|(?:vault|nostr|qrcode)-bundle)\.js$/ },
          async (a) => ({ contents: await readFile(a.path, 'utf8'), loader: 'text' }));
      } }],
    });
    const M = await import(pathToFileURL(out));
    const { ZoneDO, creatureMoves, scavengerFeeds, scavengerBold, HUNGRY_AT, SCAVENGER_BOLD_AT, SCOOP_GRACE_MS, SCOOP_NOSE_MS } = M;

    const T = (id, name, max_hp = 20) => [id, { id, name, max_hp, is_boss: 0 }];
    const TEMPLATES = new Map([
      T('giant-cave-spider', 'a giant cave spider', 30), T('cave-spider', 'a cave spider', 14), T('stone-hog', 'a stone hog', 30),
      T('cave-crayfish', 'a cave crayfish', 8), T('the-black-polecat', 'the black polecat', 14),
      T('grave-hyena', 'a grave hyena', 30), T('dire-hyena', 'a dire hyena', 40), T('red-hind', 'a red hind', 30),
    ]);
    // a line of three rooms: west - mid - east, deep in the cave's own region (no living-region homing)
    const world = () => {
      const z = new ZoneDO({}, {});
      const ex = (pairs) => pairs.map(([dir, to_room]) => ({ dir, to_room, key_item: null }));
      z.world = {
        mobTemplates: new Map(TEMPLATES), mobSpawns: [], mobVariants: [],
        itemTemplates: new Map([['scrap-bait', { id: 'scrap-bait', name: 'a scrap of bait', slot: '', lure: 1 }], ['old-blade', { id: 'old-blade', name: 'an old blade', slot: 'weapon' }]]),
        rooms: new Map(['west', 'mid', 'east'].map((r) => [r, { id: r, name: r, region: 'deep' }])),
        exits: new Map([['west', ex([['east', 'mid']])], ['mid', ex([['west', 'west'], ['east', 'east']])], ['east', ex([['west', 'mid']])]]),
        entryRooms: new Set(), safeRooms: new Set(), groundSpawns: [],
      };
      for (const k of ['send', 'roomFeed', 'roomSound', 'refreshRoomCtx', 'noteCreaturesChanged', 'fxFed', 'fxPose', 'markSimDirty', 'sendCtx', 'sendStatus'])
        z[k] = () => {};
      z.creatures = new Map();
      return z;
    };
    const beast = (id, templateId, roomId, over = {}) => ({ id, templateId, roomId, home: roomId, hp: TEMPLATES.get(templateId)?.max_hp ?? 20, target: null, grudges: [], hunger: 0, nextWanderAt: 0, ...over });
    const body = (label, prey) => ({ kind: 'remains', at: Date.now() - 60_000, label, prey, id: prey + '-dead', meat: 20 });

    // ---------------------------------------------------------------- 1. movement
    await checkAsync('a hungry spider, hog or crayfish with no body near walks to food lying out, as it did before it ate the dead (2026-12-05)', async () => {
      for (const id of ['giant-cave-spider', 'stone-hog', 'cave-crayfish']) {
        let toBait = 0;
        for (let seed = 1; seed <= 40; seed++) {
          const undo = seeded(seed);
          try {
            const z = world();
            z.ground = new Map([['west', ['scrap-bait']]]); // something to smell one way, nothing the other
            const c = beast('c', id, 'mid', { hunger: 90 });
            z.creatures.set('c', c);
            await creatureMoves(z, c, Date.now(), 'wander', true);
            if (c.roomId === 'west') toBait++;
          } finally { undo(); }
        }
        assert.equal(toBait, 40, `${id}: hunger leads it to the food every time (${toBait}/40), not a blind wander`);
      }
    });
    await checkAsync('one that eats the dead besides still walks to a body next door before anything else (2026-12-05)', async () => {
      for (const id of ['giant-cave-spider', 'stone-hog', 'cave-crayfish']) {
        let toBody = 0;
        for (let seed = 1; seed <= 20; seed++) {
          const undo = seeded(seed);
          try {
            const z = world();
            z.ground = new Map([['west', ['scrap-bait']]]);
            z.traces.set('east', [body('a red hind', 'red-hind')]);
            const c = beast('c', id, 'mid', { hunger: 90 });
            z.creatures.set('c', c);
            await creatureMoves(z, c, Date.now(), 'wander', true);
            if (c.roomId === 'east') toBody++;
          } finally { undo(); }
        }
        assert.equal(toBody, 20, `${id}: the dead pull it (${toBody}/20)`);
      }
    });
    await checkAsync('a true scavenger keeps its old walk: the dead lead it, never the bait (2026-12-05)', async () => {
      let toBait = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const undo = seeded(seed);
        try {
          const z = world();
          z.ground = new Map([['west', ['scrap-bait']]]);
          const c = beast('c', 'dire-hyena', 'mid', { hunger: 90 });
          z.creatures.set('c', c);
          await creatureMoves(z, c, Date.now(), 'wander', true);
          if (c.roomId === 'west') toBait++;
        } finally { undo(); }
      }
      assert.ok(toBait > 5 && toBait < 35, `a hyena with no body near wanders as it always did, either way (${toBait}/40 west)`);
    });

    // ---------------------------------------------------------------- 3. pack and noise
    check('striking one that eats the dead besides rouses no hyena pack, and a struck hyena rouses only hyenas (2026-12-05)', () => {
      const z = world();
      const me = { pubkey: 'me', name: 'Wanderer', roomId: 'mid' };
      z.sessions = new Map([['me', me]]);
      const spider = beast('s', 'giant-cave-spider', 'mid'), spider2 = beast('s2', 'cave-spider', 'mid'), dire = beast('d', 'dire-hyena', 'mid'), grave = beast('g', 'grave-hyena', 'mid');
      z.creatures = new Map([['s', spider], ['s2', spider2], ['d', dire], ['g', grave]]);
      z.rousePack(me, spider);
      assert.equal(dire.target, null, 'the hyena is no pack of the spider\'s');
      assert.equal(spider2.target, null, 'nor is the other spider called by a scavenger\'s rule');
      z.rousePack(me, grave);
      assert.equal(dire.target, 'me', 'the hyenas turn as one');
      assert.equal(spider.target, null, 'the spider is no hyena');
      assert.equal(spider2.target, null);
    });
    check('a fight next door draws the spider, polecat, hog or crayfish to look as it did; the hyena still not (2026-12-05)', () => {
      const undo = dice(0);
      try {
        const z = world();
        z.sessions = new Map();
        const ids = ['giant-cave-spider', 'the-black-polecat', 'dire-hyena'];
        for (const id of ids) z.creatures.set(id, beast(id, id, 'mid'));
        z.creatureNoise('east', true);
        assert.equal(z.creatures.get('giant-cave-spider').curious, 'east', 'the spider comes to look');
        assert.equal(z.creatures.get('the-black-polecat').curious, 'east', 'the polecat comes to look');
        assert.ok(!z.creatures.get('dire-hyena').curious, 'the hyena tracks the dead, not the din');
      } finally { undo(); }
    });

    // ---------------------------------------------------------------- 4. kin
    check('the dire hyena\'s own dead are hyenas: a spider or a hog it eats is only meat (2026-12-05)', () => {
      const undo = dice(0.99); // no gorge-nap, no laugh
      try {
        for (const [label, prey, own] of [['a giant cave spider', 'giant-cave-spider', false], ['a stone hog', 'stone-hog', false], ['a grave hyena', 'grave-hyena', true]]) {
          const z = world();
          const said = [];
          z.roomFeed = (_r, line) => said.push(line);
          z.sessions = new Map();
          z.traces.set('mid', [body(label, prey)]);
          const d = beast('d', 'dire-hyena', 'mid', { hunger: 90 });
          z.creatures.set('d', d);
          scavengerFeeds(z, d, false);
          const line = said.join(' | ');
          if (own) assert.match(line, /pack is nothing to it|its own dead/, 'over a hyena: ' + line);
          else assert.match(line, /tears into the dead, feeding/, `over ${label}: ${line}`);
        }
      } finally { undo(); }
    });

    await checkAsync('feeding clears past assists at full health without changing combat phase', async () => {
      const undo = dice(0.99);
      try {
        for (const hp of [1, 39]) {
          const z = world();
          z.world.mobTemplates.set('dire-hyena', { ...TEMPLATES.get('dire-hyena'), is_boss: 1 });
          z.traces.set('mid', [body('a stone hog', 'stone-hog')]);
          const d = beast('d', 'dire-hyena', 'mid', { hunger: 90, hp, phase: 2, hurtBy: ['old'] });
          z.creatures.set('d', d);
          scavengerFeeds(z, d, false);
          assert.ok(d.hp > hp);
          assert.equal(d.hp === 40, hp === 39);
          assert.deepEqual(d.hurtBy, hp === 39 ? undefined : ['old']);
          assert.equal(d.phase, 2);
        }
      } finally { undo(); }
    });

    // ---------------------------------------------------------------- boldness
    check('one that eats the dead besides goes bold on what it ate, not on the weather; the hyena on both (2026-12-05)', () => {
      const z = world();
      const out = [...M.OUTDOOR_ROOMS][0];
      z.world.rooms.set(out, { id: out, name: out, region: 'out' });
      z.isDark = () => true; // night, out in the open
      const spider = beast('s', 'giant-cave-spider', out), hyena = beast('h', 'grave-hyena', out);
      assert.equal(scavengerBold(z, spider), false, 'a spider is not bold for the dark');
      assert.equal(scavengerBold(z, hyena), true, 'a hyena is, as always');
      spider.fed = SCAVENGER_BOLD_AT;
      assert.equal(scavengerBold(z, spider), true, 'three bodies in it and it is');
    });

    // ---------------------------------------------------------------- 6. the clocks agree
    await checkAsync('the far world feeds the dead as the near one does: the gorge too (2026-12-05)', async () => {
      const c0 = clock(1_800_000_000_000);
      const undo = dice(0.99);
      try {
        const z = world();
        z.sessions = new Map();
        z.traces.set('mid', [body('a red hind', 'red-hind')]);
        const s = beast('s', 'giant-cave-spider', 'mid', { hunger: 0, fed: 0, nextWanderAt: Date.now() + 3_600_000 });
        const r = beast('r', 'cave-crayfish', 'west', { hunger: 0, nextWanderAt: Date.now() + 3_600_000 });
        z.creatures = new Map([['s', s], ['r', r]]);
        await z.slowEcology(Date.now(), 1000, new Set());
        assert.equal(s.fed, 1, 'a scavenger not yet bold takes a body full or not, out here as near');
        // and the near world, by the same rule
        const z2 = world(); z2.sessions = new Map();
        z2.traces.set('mid', [body('a red hind', 'red-hind')]);
        const s2 = beast('s2', 'giant-cave-spider', 'mid', { hunger: 0, fed: 0 });
        z2.creatures.set('s2', s2);
        scavengerFeeds(z2, s2, false);
        assert.equal(s2.fed, s.fed, 'the same state, the same meal, whichever clock');
      } finally { undo(); c0.restore(); }
    });
    await checkAsync('a scavenger drags off gear lying out in the far world too, by the same grace and the same nose-first beat (2026-12-05)', async () => {
      const c0 = clock(1_800_000_000_000);
      const undo = dice(0.99);
      try {
        const z = world();
        z.sessions = new Map();
        z.ground = new Map([['mid', ['old-blade']]]);
        z.groundFreshAt = new Map([['old-blade@mid', Date.now()]]);
        const h = beast('h', 'grave-hyena', 'mid', { hunger: 0, nextWanderAt: Date.now() + 3_600_000 });
        z.creatures.set('h', h);
        await z.slowEcology(Date.now(), 1000, new Set());
        assert.deepEqual(z.ground.get('mid'), ['old-blade'], 'fresh-fallen, it is left (the grace)');
        c0.now += SCOOP_GRACE_MS + 1;
        await z.slowEcology(Date.now(), 1000, new Set());
        assert.equal(h.eyeing, 'old-blade', 'then it noses at it first');
        assert.deepEqual(z.ground.get('mid'), ['old-blade'], 'and has not taken it yet');
        c0.now += SCOOP_NOSE_MS + 1;
        await z.slowEcology(Date.now(), 1000, new Set());
        assert.deepEqual(h.carries, ['old-blade'], 'then drags it off');
        assert.deepEqual(z.ground.get('mid'), [], 'and the floor is bare');
      } finally { undo(); c0.restore(); }
    });

    // ---------------------------------------------------------------- 5. eating the dead does not end the hunt
    await checkAsync('a spider that has eaten the dead hunts again once it is hungry (2026-12-05)', async () => {
      const c0 = clock(1_800_000_000_000);
      const undo = dice(0.99);
      try {
        const z = world(); z.sessions = new Map();
        z.traces.set('mid', [body('a red hind', 'red-hind')]);
        const s = beast('s', 'giant-cave-spider', 'mid', { hunger: 90 });
        z.creatures.set('s', s);
        scavengerFeeds(z, s, false);
        assert.ok(s.hunger < 90, 'it ate');
        c0.now += 6 * 3_600_000; // the meal long done
        s.hunger = 95;
        z.traces.set('mid', []);
        z.ground = new Map([['west', ['scrap-bait']]]);
        const undo2 = seeded(7);
        try { s.nextWanderAt = 0; await creatureMoves(z, s, Date.now(), 'wander', true); } finally { undo2(); }
        assert.equal(s.roomId, 'west', 'hunger leads it again');
      } finally { undo(); c0.restore(); }
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// on its own: node scripts/scavenger-checks.mjs [src]
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const srcRoot = process.argv[2] ?? fileURLToPath(new URL('../src/', import.meta.url));
  let passed = 0, failed = 0;
  const wrap = async (name, fn) => { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } };
  await run({ check: (n, f) => wrap(n, f), checkAsync: wrap, srcRoot });
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
