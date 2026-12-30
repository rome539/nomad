// Local only. No game requests, simulated traffic, storage access or log bodies.
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(homedir(), '.nomad-memory');
const minute = 60_000;
const base = 'https://api.cloudflare.com/client/v4/';
const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z';
const hex = /^[a-f0-9]{32}$/i;
const names = new Set(('tick persist saveSim snapshot matchFields floorSnapshot groundBuckets shardCreatures ' +
  'move cmdGo stepOnce creatureMoves routeDist nearby distance tickHabits slowEcology quietLife ' +
  'sendCtx refreshRoomCtx sendStatus cmdInventory handleBench tickJobs count grassShare pickHome ' +
  'catchUp replayWeather walk handleAlarm webSocketMessage parse stringify next filter map ' +
  'Map Set exec forEach fromEntries values set append push slice').split(' '));

// No arbitrary profile strings leave the decoder. Keep bundle coordinates
// even when the function is anonymous or a minified name cannot be trusted.
// Use a local dry-run bundle from the deployed revision. Never emit a
// profile-supplied identifier or path. Discard symbolication on build drift.
export function symbols(folder) {
  const lines = readFileSync(join(folder,'index.js'),'utf8').split('\n');
  const map = new SourceMap(JSON.parse(readFileSync(join(folder,'index.js.map'),'utf8')));
  return (line, col, fn) => {
    const code = lines[line-1], offset = Math.max(0,col-1);
    if (!code || offset >= code.length) return {};
    const anchor = /^[a-zA-Z_$][\w$]+$/.test(fn) && code.slice(Math.max(0,offset-64),offset+20).includes(fn);
    const pos = map.findEntry(line-1,offset);
    const file = pos.originalSource?.match(/(?:^|\/)src\/([a-z0-9-]+\.ts)$/)?.[1];
    return {anchor, site:file && Number.isInteger(pos.originalLine) ? file+'#'+(pos.originalLine+1) : undefined};
  };
}
export function summarize(raw, lookup) {
  if (!/^alloc_objects\/count\s+alloc_space\/bytes\s*$/m.test(raw)) throw Error();
  const frames = new Map(), sites = new Map();
  const lines = raw.split('\n'), mapped = new Map(), anchors = new Set();
  let checks = 0, matched = 0;
  for (const line of lines) {
    const f = line.match(/^\s*(\d+): 0x\w+ M=\d+ (.*?) (.*?):(\d+):(\d+) s=/);
    if (!f) continue;
    const fn = names.has(f[2]) ? f[2] : 'other';
    const loc = f[3] === 'index.js' ? '@' + Number(f[4]) + ':' + Number(f[5]) : '';
    frames.set(f[1], fn + loc);
    if (lookup && loc) {
      const {site,anchor} = lookup(+f[4],+f[5],f[2]);
      if (/^[a-zA-Z_$][\w$]+$/.test(f[2]) && !anchors.has(loc)) {
        anchors.add(loc);
        checks++;
        if (anchor) matched++;
      }
      if (site && (anchor || f[2].length <= 1)) mapped.set(f[1], (fn === 'other' ? '' : fn+' ') + site + loc);
    }
  }
  const useMap = matched >= 3 && matched >= checks * 0.9;
  if (useMap) for (const [id,site] of mapped) frames.set(id,site);
  let sampledBytes = 0, samples = 0;
  for (const line of lines) {
    const s = line.match(/^\s*\d+\s+(\d+): ([\d ]+)/);
    if (!s) continue;
    const stack = s[2].trim().split(/ +/).slice(0, 5).map(id => frames.get(id) ?? 'other').join(' <- ');
    sampledBytes += Number(s[1]);
    samples++;
    sites.set(stack, (sites.get(stack) ?? 0) + Number(s[1]));
  }
  return { ...(lookup && { mappedFrames:useMap ? mapped.size : 0 }), sampledBytes, samples, top: [...sites].sort((a,b) => b[1]-a[1]).slice(0, 20) };
}

export function decode(data, lookup) {
  const temp = mkdtempSync(join(tmpdir(), 'nomad-pprof-'));
  try {
    const path = join(temp, 'sample.pprof');
    writeFileSync(path, data, { mode: 0o600 });
    const raw = execFileSync('go', ['tool', 'pprof', '-raw', '-symbolize=none', path],
      { encoding: 'utf8', stdio: ['ignore','pipe','ignore'], timeout: 30_000, maxBuffer: 16 << 20 });
    return summarize(raw,lookup);
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

export function readings(rows, namespace, now) {
  const points = new Map();
  for (const row of rows) {
    const d = row.dimensions;
    if (d.name !== 'door' || d.namespaceId !== namespace || !/^[a-f0-9]{64}$/i.test(d.objectId)) continue;
    const at = Date.parse(d.datetime), bytes = row.max.memoryUsageBytes;
    if (!(at <= now && now-at <= 5*minute && Number.isFinite(bytes) && bytes > 0)) continue;
    if (!points.has(at) || bytes > points.get(at).bytes) points.set(at,{at,bytes,actor:d.objectId});
  }
  return [...points.values()].sort((a,b)=>a.at-b.at);
}
export function latest(rows, namespace, now) {
  const sample = readings(rows,namespace,now).at(-1);
  return sample && now-sample.at <= 3*minute ? sample : undefined;
}

// Reserve at least eight captures for actual high readings. A rising trend
// can start one early without blocking either escalation.
export function tier(points, now) {
  const sample = points.at(-1);
  if (!sample || now-sample.at > 3*minute) return 0;
  if (sample.bytes >= 66e6) return 3;
  if (sample.bytes >= 60e6) return 2;
  if (sample.bytes >= 54e6 && points.some(p => p.actor === sample.actor &&
      sample.at-p.at <= 2*minute && sample.bytes-p.bytes >= 3e6)) return 1;
  return 0;
}
export function trigger(sample, state, now, level=tier(sample ? [sample] : [],now)) {
  if (!level || !sample || sample.at <= state.last || now < state.retryAt || state.successes >= 12) return false;
  if (level === 1 && (state.early >= 4 || now < state.nextEarly)) return false;
  return now >= state.cooldown || level > state.level;
}
export async function attempt(state, sample, level, capture) {
  state.attempts++;
  await capture();
  state.last=sample.at;
  state.successes++;
  state.level=level;
  state.cooldown=Date.now()+5*minute;
  if (level === 1) { state.early++; state.nextEarly=Date.now()+15*minute; }
}

// Only compare timestamps. A nearby measurement does not establish causality.
export function correlate(points, windows) {
  return points.filter(p=>p.bytes >= 60e6 || windows.some(w=>p.actor===w.actor && p.at>=w.start && p.at<=w.finish))
    .map(p=>({metricAt:p.at,memoryMB:p.bytes/1e6,
      captureStart:windows.find(w=>p.actor===w.actor && p.at>=w.start && p.at<=w.finish)?.start ?? null}));
}

export function retryMs(header, now) {
  const delay = /^\d+$/.test(header ?? '') ? Number(header)*1000 : Date.parse(header ?? '')-now;
  return Math.max(minute, Number.isFinite(delay) ? delay : 0);
}

class Failure extends Error {
  constructor(stage, status, delay) { super(stage); this.status = status; this.delay = delay; }
}
let token, expires = 0;
function credential() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  if (!token || Date.now() >= expires) {
    const result = execFileSync(join(root, 'node_modules/.bin/wrangler'), ['auth','token','--json'],
      { cwd: root, stdio: ['ignore','pipe','ignore'], encoding:'utf8', timeout:30_000,
        env:{...process.env, WRANGLER_SEND_METRICS:'false'} });
    token = JSON.parse(result).token;
    if (!token || typeof token !== 'string') throw Error();
    expires = Date.now() + 10*minute;
  }
  return token;
}
async function request(stage, path, body) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET', redirect:'error', signal: AbortSignal.timeout(stage==='capture'?75_000:20_000),
    headers: { Authorization:'Bearer '+credential(), 'Content-Type':'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    if (response.status === 401) expires = 0;
    throw new Failure(stage, response.status, retryMs(response.headers.get('retry-after'), Date.now()));
  }
  return response;
}

async function scan(account, namespace) {
  const now = Date.now();
  const query = '{viewer{accounts(filter:{accountTag:"'+account+'"}){durableObjectsPeriodicGroups(limit:500,filter:{namespaceId:"'+namespace+'",name:"door",datetime_geq:"'+iso(now-5*minute)+'",datetime_lt:"'+iso(now)+'"}){dimensions{datetime name namespaceId objectId} max{memoryUsageBytes}}}}}';
  const json = await (await request('metrics','graphql',{ query })).json();
  const rows = json.data?.viewer?.accounts?.[0]?.durableObjectsPeriodicGroups;
  if (json.errors?.length || !rows || rows.length >= 500) throw new Failure('metrics',0,minute);
  return readings(rows, namespace, Date.now());
}
export function captureBody(namespace, sample) {
  return { namespace_id:namespace, actor_id:sample.actor, profile_type:'heap', duration_ms:40_000 };
}

function store(name, record) {
  const path = join(dir, name + '.json');
  const temp = path + '.' + process.pid;
  writeFileSync(temp, JSON.stringify(record)+'\n', { mode:0o600, flag:'wx' });
  renameSync(temp, path);
}
async function watch(once) {
  const cached = JSON.parse(readFileSync(join(root,'node_modules/.cache/wrangler/wrangler-account.json'),'utf8')).account;
  const account = cached.id ?? cached;
  if (!hex.test(account)) throw Error();
  const api = 'accounts/'+account+'/workers/';
  const list = await (await request('namespace',api+'durable_objects/namespaces')).json();
  const ns = list.result?.find(x=>x.script==='nomad-server' && x.class==='ZoneDO')?.id;
  if (!hex.test(ns)) throw Error();
  const state = { last:0, cooldown:0, level:0, attempts:0, successes:0, early:0, nextEarly:0, retryAt:0 };
  const lookup = !once && process.env.NOMAD_PROFILE_MAP ? symbols(process.env.NOMAD_PROFILE_MAP) : undefined;
  const windows = [], history = new Map();
  const run = Date.now();
  const end = Math.min(run+4*60*minute, Number(process.env.NOMAD_WATCH_UNTIL ?? Infinity));
  if (!Number.isFinite(end) || end <= run) throw Error();
  if (!once) {
    execFileSync('go',['tool','pprof','-help'],{stdio:'ignore',timeout:30_000});
    mkdirSync(dir,{recursive:true,mode:0o700});
    chmodSync(dir,0o700);
  }
  let errors=0, dirty=false;
  do {
    try {
      const points = await scan(account,ns);
      const now = Date.now(), newest = points.at(-1);
      const sample = newest && now-newest.at <= 3*minute ? newest : undefined;
      const record = {checkedAt:now, metricAt:sample?.at ?? null, memoryMB:sample ? sample.bytes/1e6 : null};
      console.log(JSON.stringify(record));
      if (once) return;
      for (const row of correlate(points,windows)) {
        const prior = history.get(row.metricAt);
        if (!prior || prior.memoryMB !== row.memoryMB || prior.captureStart !== row.captureStart) {
          history.set(row.metricAt,row);
          dirty=true;
        }
      }
      if (dirty) {
        store('readings-'+run,[...history.values()]);
        dirty=false;
      }
      const level = tier(points,now);
      if (now+40_000 <= end && trigger(sample,state,now,level)) {
        await attempt(state,sample,level,async()=>{
          const start = Date.now();
          const res = await request('capture',api+'workers/nomad-server/versions/latest-deployed/profile',captureBody(ns,sample));
          const data = Buffer.from(await res.arrayBuffer());
          const finish = Date.now();
          const result = decode(data,lookup);
          store('capture-'+start,{...record,start,finish,level,...result});
          windows.push({start,finish,actor:sample.actor});
        });
      }
      store('status',{...record,end,attempts:state.attempts,successes:state.successes,sourceMap:!!lookup});
      errors=0;
    } catch (e) {
      if (once) throw e;
      const delay = Math.max(e.delay ?? minute, Math.min(5*minute,minute*++errors));
      state.retryAt=Date.now()+delay;
      const warning = {end,attempts:state.attempts,successes:state.successes,checkedAt:Date.now(),stage:e instanceof Failure ? e.message : 'local-or-network',status:e.status ?? 0,retryAt:state.retryAt};
      store('status',warning);
      console.error(JSON.stringify(warning));
    }
    const delay = Math.max(30_000,state.retryAt-Date.now());
    if (Date.now()+delay>=end || (state.successes>=12 && Date.now()-windows.at(-1).finish >= 3*minute)) break;
    await sleep(delay);
  } while (Date.now()<end);
  store('status',{stoppedAt:Date.now(),attempts:state.attempts,successes:state.successes});
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (!['--check','--watch'].includes(arg)) throw Error('Choose --check or --watch');
  watch(arg==='--check').catch(e=>{
    console.error(e instanceof Failure ? e.message+' HTTP '+e.status : 'Check Wrangler, account, Go and network access.');
    process.exitCode=1;
  });
}
