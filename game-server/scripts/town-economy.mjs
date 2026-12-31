// WHAT UNTHANK'S STORE DOES OVER A MONTH, A SEASON AND A YEAR (2026-12-24). Runs the town's
// own hourly tick (src/town.ts) with made-up farms, gifts and raids, for two sets of
// numbers for what comes in and goes out: `was` (as first shipped) and `now`. Plain sums on one store: no world, no creatures, no chance in it.
//   node scripts/town-economy.mjs            the table
//   node scripts/town-economy.mjs --json     every figure
import { build } from 'esbuild';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const WAS = { eats: [6, 12, 18, 27, 40], burns: [2, 6, 9, 13, 20], drifts: 4, sends: [0, 1, 2, 6] };
export const NOW = { eats: [4, 10, 16, 22, 28], burns: [2, 4, 5, 6, 8], drifts: 4, sends: [0, 1, 3, 6] };
const HOUR = 3_600_000, KINDS = ['food', 'wood', 'iron', 'stone'];

async function load(dir, name, set) {
  const out = join(dir, name + '.mjs');
  await build({
    stdin: { contents: "export * as town from './town'; export * as steading from './steading'; export * as lamps from './goodleave-lamps'; export {PARTS} from './goodleave-parts';", resolveDir: join(root, 'src') },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
    plugins: [{ name: 'numbers', setup(b) {
      b.onLoad({ filter: /[\\/]town\.ts$/ }, async (a) => {
        let src = await readFile(a.path, 'utf8'), hits = 0;
        const put = (re, to) => { src = src.replace(re, () => { hits++; return to; }); };
        put(/export const EATS = \[[^\]]*\], BURNS = \[[^\]]*\];/, `export const EATS = ${JSON.stringify(set.eats)}, BURNS = ${JSON.stringify(set.burns)};`);
        put(/export const DRIFTS_IN = \d+;/, `export const DRIFTS_IN = ${set.drifts};`);
        if (hits !== 2) throw new Error('town.ts no longer says its numbers the way this reads them');
        return { contents: src, loader: 'ts' };
      });
      b.onLoad({ filter: /[\\/]steading\.ts$/ }, async (a) => {
        const src = await readFile(a.path, 'utf8'), re = /export const SENDS = \[[^\]]*\];/;
        if (!re.test(src)) throw new Error('steading.ts no longer says its numbers the way this reads them');
        return { contents: src.replace(re, `export const SENDS = ${JSON.stringify(set.sends)};`), loader: 'ts' };
      });
      b.onResolve({ filter: /^cloudflare:/ }, (a) => ({ path: a.path, namespace: 'cf' }));
      b.onLoad({ filter: /.*/, namespace: 'cf' }, () => ({ contents: 'export class DurableObject { constructor(s, e) { this.ctx = s; this.env = e; } }' }));
    } }],
  });
  return import(pathToFileURL(out));
}

// farms: how the four stand. gifts: a day's, [food, wood, iron, stone]. raids: days on which
// the big raid gets what it came for. parts: of Godleave, held and being cleared.
const WELL = [3, 3, 3, 3], WORKING = [2, 2, 2, 2], NONE = [0, 0, 0, 0], STEADY = [6, 8, 0.5, 0.5], HEAVY = [15, 20, 2, 2];
export const SCENARIOS = {
  A: ['left alone, farms as they start', { farms: WORKING }],
  B: ['left alone, all four farms doing well', { farms: WELL }],
  C: ['left alone, farms bare', { farms: [1, 1, 1, 1] }],
  D: ['left alone, farms burnt out', { farms: NONE }],
  E: ['left alone, one farm doing well', { farms: [3, 2, 2, 2] }],
  F: ['a little food and timber, no iron or stone', { farms: WORKING, gifts: [2, 2, 0, 0] }],
  G: ['a little of everything', { farms: WORKING, gifts: [3, 4, 0.25, 0.25] }],
  H: ['steady gifts, farms as they start', { farms: WORKING, gifts: STEADY }],
  I: ['steady gifts, farms doing well', { farms: WELL, gifts: STEADY }],
  J: ['heavy gifts, farms as they start', { farms: WORKING, gifts: HEAVY }],
  K: ['heavy gifts, farms doing well', { farms: WELL, gifts: HEAVY }],
  L: ['full town, farms doing well, nobody gives', { farms: WELL, start: 4, full: true }],
  M: ['full town, farms doing well, 4 meals and 4 timber a day', { farms: WELL, start: 4, full: true, gifts: [4, 4, 0, 0] }],
  N: ['heavy gifts, farms well, a big raid every fortnight', { farms: WELL, gifts: HEAVY, raids: (d) => d % 14 === 13 }],
  O: ['heavy gifts, farms well, two raids in one week a month', { farms: WELL, gifts: HEAVY, raids: (d) => d % 30 === 20 || d % 30 === 23 }],
  P: ['heavy gifts for four days in every fourteen', { farms: WELL, gifts: HEAVY, giving: (d) => d % 14 < 4 }],
  Q: ['nobody gives, three parts of Godleave held', { farms: WORKING, parts: 3 }],
  R: ['nobody gives, all ten held, farms doing well', { farms: WELL, parts: 10 }],
  S: ['steady gifts, all ten held, farms doing well', { farms: WELL, parts: 10, gifts: STEADY }],
  T: ['starts shut up, farms burnt out, nobody gives', { farms: NONE, start: 0, empty: true }],
};

export function run(M, o, days) {
  const { town, steading, lamps } = M, z = {
    country: { ran: 0, places: {} }, sessions: new Map([['p', { roomId: 'x', items: [] }]]), creatures: new Map(), jobsTaken: new Map(), ground: new Map(), events: new Map(), dirty: 0,
    world: { rooms: new Map([['the-town-green', {}], ['the-alehouse', {}]]), itemTemplates: new Map(), mobTemplates: new Map() },
    env: { DB: { prepare: () => ({ bind: () => ({ run: async () => ({}) }) }) } }, creaturesInRoom: () => [], markSimDirty() { this.dirty++; }, roomFeed() {}, refreshRoomCtx() {}, regionOf: () => 'north', bandOf: () => 'north',
  };
  steading.STEADS.forEach((s, i) => { z.country.places['farm:' + s.by] = { step: o.farms[i] }; });
  const first = o.full ? { ...town.KEEPS } : o.empty ? { food: 0, wood: 0, iron: 0, stone: 0 } : { food: 48, wood: 24, iron: 0, stone: 0 };
  const start = o.start ?? 1;
  z.country.places.unthank = { step: start, n: { ...first, at: 0 } };
  if (o.parts) { const lit = lamps.state(z).lit; for (let i = 0; i < o.parts; i++) lit[M.PARTS[i].id] = { since: -1e15, until: 1e15 }; }
  const n = z.country.places.unthank.n, sum = () => Object.fromEntries(KINDS.map((k) => [k, 0]));
  const made = sum(), used = sum(), given = sum(), spilt = sum(), built = sum(), low = { ...first }, high = { ...first }, reached = {}, falls = [];
  let step = start, top = start, short = 0, owed = [0, 0, 0, 0];
  for (let h = 0; h < days * 24; h++) {
    const day = Math.floor(h / 24);
    if (h % 24 === 0) o.change?.(z, day, M);
    if (h % 24 === 18 && o.gifts && (!o.giving || o.giving(day))) o.gifts.forEach((g, i) => {
      owed[i] += g;
      const k = KINDS[i], whole = Math.floor(owed[i]), fits = Math.min(whole, Math.floor(town.KEEPS[k] - n[k])); // she takes no more than there is a place for
      owed[i] -= whole; n[k] += fits; given[k] += fits;
    });
    if (h % 24 === 2 && o.raids?.(day)) { town.raided(z); }
    z.country.ran += HOUR;
    const before = { ...n }, was = town.stepOf(z), sends = steading.STEADS.reduce((a, s) => a + steading.SENDS[steading.stepOf(z, s.by)], 0), hill = was > 0 ? lamps.settled(z) : 0;
    if (was !== step) { (was > step ? (reached[was] ??= day) : falls.push([day, was])); step = was; }
    town.tick(z);
    const ups = town.stepOf(z) > was ? town.RISE[town.stepOf(z)] : null;
    const comes = { food: sends / 24, wood: (town.DRIFTS_IN + hill * town.BROUGHT_DOWN.wood) / 24, iron: hill * town.BROUGHT_DOWN.iron / 24, stone: 0 };
    const goes = { food: town.EATS[was] / 24, wood: town.BURNS[was] / 24, iron: 0, stone: 0 };
    for (const k of KINDS) {
      const cost = ups && k !== 'food' ? ups[k] : 0, raw = before[k] + comes[k] - goes[k], kept = Math.max(0, Math.min(town.KEEPS[k], raw));
      if (Math.abs(n[k] - (kept - cost)) > 0.0001) throw new Error(`${k} does not add up at hour ${h}: ${n[k]} for ${kept - cost}`);
      if (n[k] < 0 || n[k] > town.KEEPS[k]) throw new Error(`${k} out of bounds at hour ${h}: ${n[k]}`);
      made[k] += comes[k]; built[k] += cost; spilt[k] += Math.max(0, raw - town.KEEPS[k]); used[k] += goes[k] + Math.min(0, raw);
      low[k] = Math.min(low[k], n[k]); high[k] = Math.max(high[k], n[k]);
    }
    if (before.food + comes.food - goes.food < -1e-6 || before.wood + comes.wood - goes.wood < -1e-6) short++;
    const s2 = town.stepOf(z);
    if (s2 < 0 || s2 > town.FULL) throw new Error('step out of bounds');
    if (s2 !== step) { (s2 > step ? (reached[s2] ??= Math.round((h + 1) / 24)) : falls.push([Math.round((h + 1) / 24), s2])); step = s2; }
    top = Math.max(top, step);
  }
  for (const k of KINDS) { // nothing made from nothing, nothing lost
    const ends = first[k] + made[k] + given[k] - used[k] - spilt[k] - built[k];
    if (Math.abs(ends - n[k]) > 1e-6 * days * 24) throw new Error(`${k} is not conserved: ${n[k]} for ${ends}`);
  }
  return { end: step, top, reached, falls, shortHours: short, made, used, given, spilt, built, low, high, store: Object.fromEntries(KINDS.map((k) => [k, n[k]])) };
}

export async function both() {
  const dir = await mkdtemp(join(tmpdir(), 'nomad-town-'));
  try { return { was: await load(dir, 'was', WAS), now: await load(dir, 'now', NOW) }; } finally { await rm(dir, { recursive: true, force: true }); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const M = await both(), all = {};
  for (const [id, [what, o]] of Object.entries(SCENARIOS)) for (const set of ['was', 'now']) for (const days of [30, 90, 365]) (all[id] ??= { what })[set + days] = run(M[set], o, days);
  if (process.argv.includes('--weekly')) {
    for (const days of [30,90,365]) {
      for (const gifts of [NONE,STEADY,HEAVY]) {
        const totals = [0,0,0,0,0];
        for (let farms=0; farms<=4; farms++) for (let parts=0; parts<=10; parts++)
          totals[run(M.now,{farms:WELL.map((_,i)=>i<farms?3:0),parts,gifts},days).end]++;
        console.log(days,gifts,totals);
      }
      const r = run(M.now,{farms:WELL,parts:10,start:4,full:true,change(z,d,m){
        if (d!==1 && d!==Math.floor(days*2/3)) return;
        for (const f of m.steading.STEADS) z.country.places['farm:'+f.by].step=d===1?0:3;
        const lit=m.lamps.state(z).lit;
        for(const p of m.PARTS) if(d===1) delete lit[p.id]; else lit[p.id]={since:z.country.ran,until:1e15};
      }},days);
      console.log('loss/recovery',days,r.end,r.falls);
    }
  } else if (process.argv.includes('--json')) console.log(JSON.stringify(all, null, 1));
  else {
    const line = (r) => `ends ${r.end} top ${r.top} falls ${String(r.falls.length).padStart(3)} short ${String(Math.round(r.shortHours / 24)).padStart(3)}d`;
    for (const [id, r] of Object.entries(all)) {
      console.log(`${id}  ${r.what}`);
      for (const days of [30, 90, 365]) console.log(`   ${String(days).padStart(3)} days   was: ${line(r['was' + days])}   now: ${line(r['now' + days])}`);
      const up = (x) => Object.entries(x.reached).map(([s, d]) => `${s} on day ${d}`).join(', ') || 'none';
      console.log(`   steps up over the year   was: ${up(r.was365)}   now: ${up(r.now365)}`);
    }
  }
}
