import assert from 'node:assert/strict';
import { attempt, correlate, readings, tier, latest, trigger, retryMs, captureBody, summarize } from './watch-memory.mjs';

const now = Date.UTC(2026,11,29,22), namespace = 'a'.repeat(32), actor = 'b'.repeat(64);
function row(age, mb, name='door', ns=namespace) {
  return {dimensions:{name, namespaceId:ns,objectId:actor,datetime:new Date(now-age).toISOString()},max:{memoryUsageBytes:mb*1e6}};
}
const state={last:0, cooldown:0, level:2, early:0, nextEarly:0, successes:0, retryAt:0, attempts:0};
const high=latest([row(100000,66),row(5000,90,'other'),row(6000,75,'door','c'.repeat(32)),row(150000,70)],namespace,now);
assert.deepEqual(high,{actor,at:now-100000,bytes:66e6});
assert.deepEqual(captureBody(namespace,high),{namespace_id:namespace,actor_id:actor,profile_type:'heap',duration_ms:40000});
assert.equal(latest([row(181000,81),row(-1000,72)],namespace,now),undefined);
assert.equal(trigger(latest([row(100000,68),row(40000,50)],namespace,now),state,now),false);
assert.equal(trigger(latest([row(40000,60)],namespace,now),state,now),true);
assert.equal(trigger(high,{...state,last:high.at},now),false);
assert.equal(trigger(high,{...state,cooldown:now+60000},now),true);
assert.equal(trigger(high,{...state,cooldown:now+60000,level:3},now),false);
assert.equal(trigger(high,{...state,successes:12},now),false);
assert.equal(trigger(high,{...state,retryAt:now+60000},now),false);
assert.equal(retryMs('120',now),120000);
assert.equal(retryMs(new Date(now+180000).toUTCString(),now),180000);
assert.equal(retryMs(null,now),60000);
const raw = 'alloc_objects/count alloc_space/bytes\n1 525000: 3 1\n1 528000: 3 1\n3: 0x0 M=1 private-fixture index.js:22:7 s=22\n1: 0x0 M=1 tick /private-fixture:5:6 s=5';
assert.deepEqual(summarize(raw),{samples:2,sampledBytes:1053000,top:[['other@22:7 <- tick',1053000]]});
assert.throws(()=>summarize('CPU samples'));
const rising = readings([row(100000,51),row(40000,54),row(40000,53)],namespace,now);
const early = rising.at(-1);
assert.equal(tier(rising,now),1);
assert.equal(tier([early],now),0);
assert.equal(trigger(early,{...state,early:4},now,1),false);
assert.equal(trigger(early,state,now,1),true);
assert.equal(trigger(early,{...state,nextEarly:now+1},now,1),false);
const pending={...state};
await assert.rejects(attempt(pending,high,3,async()=>{throw Error('failed')}));
assert.deepEqual(pending,{...state,attempts:1});
assert.ok(trigger(high,pending,now));
await attempt(pending,high,3,async()=>{});
assert.equal(pending.successes,1);
assert.equal(trigger(high,pending,now),false);
const points=readings([row(125000,70),row(65000,52),row(5000,50)],namespace,now);
assert.deepEqual(correlate(points,[{start:now-80000,finish:now-40000,actor}]),[
  {metricAt:now-125000,memoryMB:70,captureStart:null},
  {metricAt:now-65000,memoryMB:52,captureStart:now-80000}
]);
const frames=raw+'\n4: 0x0 M=1 abc index.js:2:3 s=2\n5: 0x0 M=1 def index.js:3:4 s=3\n6: 0x0 M=1 ghi index.js:4:5 s=4';
assert.equal(summarize(frames,()=>({anchor:false,site:'zone.ts#1'})).mappedFrames,0);
const mapped=summarize(frames,()=>({anchor:true,site:'zone.ts#1'}));
assert.ok(mapped.top[0][0].startsWith('zone.ts#1'));
assert.ok(!JSON.stringify(mapped).includes('private-fixture'));
console.log('PASS spike thresholds, targeting, freshness, cooldown, privacy and rate limits');
