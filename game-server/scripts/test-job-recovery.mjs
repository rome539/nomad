// Real serializer, separate scratch D1 and world stores. No relay credentials.
import { build } from 'esbuild';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { rawRows } from './d1-raw.mjs';
const {outputFiles} = await build({stdin:{contents:"export * as verbs from './verbs'; export {ZoneDO} from './zone'; export * as jobs from './jobs'; export * as load from './boat-load'; export * as stamp from './floorstamp'; export {fuelKey} from './light'; export * as settle from './settle'; export {loadSim} from './simstore';",resolveDir:fileURLToPath(new URL('../src',import.meta.url)),loader:'ts'},bundle:true,platform:'node',format:'esm',write:false});
const {verbs,ZoneDO,jobs,load,stamp,fuelKey,settle,loadSim}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
Date.now=()=>1800000000000;
function fixture(){
 const db=new DatabaseSync(':memory:'), world=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../migrations/436_death_settlements.sql',import.meta.url),'utf8'));
 db.exec("CREATE TABLE player_items(id TEXT PRIMARY KEY,pubkey TEXT,item_id TEXT,condition INTEGER,acquired_at INTEGER,journal_id TEXT DEFAULT '',event_id TEXT,container_at INTEGER,container TEXT DEFAULT '',rolled_traits TEXT,fuel INTEGER,signed_serial INTEGER,equipped INTEGER,invite_code TEXT,lore_id TEXT); CREATE TABLE map_ink(map_id TEXT,room_id TEXT,PRIMARY KEY(map_id,room_id))");
 world.exec('CREATE TABLE sim_kv(k TEXT PRIMARY KEY,v TEXT NOT NULL)');
 const fault={};
 const sql=(q,a=[])=>({bind:(...b)=>sql(q,b),first:async()=>db.prepare(q).get(...a),all:async()=>({results:db.prepare(q).all(...a)}),raw:async()=>rawRows(q,db.prepare(q).all(...a)),run:async()=>{
   if(fault.unit===a[0]&&q.startsWith('INSERT INTO player_items')) throw Error('unit failed');
   if(fault.remove&&q.startsWith('DELETE FROM player_items')) throw Error('delete failed');
   const meta=db.prepare(q).run(...a);
   if(fault.lostDelete&&q.startsWith('DELETE FROM player_items'))throw Error('delete reply');
   return {meta};
 }});
 const DB={prepare:sql,batch:async ops=>{
   if(fault.pause){const pause=fault.pause;delete fault.pause;await pause();}
   db.exec('BEGIN');
   try{for(const op of ops)await op.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   if(fault.reply) throw Error('lost reply');
   return [];
 }};
 const storage={sql:{exec:(q,...a)=>world.prepare(q).all(...a)},transactionSync(fn){
   if(fault.save)throw Error('save failed');
   world.exec('BEGIN');try{fn();world.exec('COMMIT');}catch(e){world.exec('ROLLBACK');throw e;}
 },sync:async()=>{}};
 const wake=()=>{
   const z=new ZoneDO({storage},{DB});
   z.world={zone:'door',rooms:new Map([['g',{region:'wood'}]]),entryRooms:new Set(),itemTemplates:new Map(),mobTemplates:new Map(),mobSpawns:[]};
   z.sendStatus=z.sendCtx=z.refreshRoomCtx=z.armStrayDecay=z.stampFresh=()=>{};
   z.send=z.roomFeed=z.ensureAlarm=()=>{};
   z.inCombat=z.burdened=()=>false;
   z.world.groundSpawns=[];
   z.world.itemTemplates.set('bread',{id:'bread',name:'bread',slot:''});
   z.packRoom=()=>!fault.full;
   const data=loadSim(storage,z.sim);
   z.legacyCargoChecked=!!data?.legacyCargoChecked;z.theftsOwed=data?.theftsOwed??[];
   z.jobsTaken=new Map(Object.entries(data?.jobsTaken??{}));z.giftsOwed=data?.giftsOwed??[];
   for(const k of ['groundCond','groundStack','groundLore','groundRolled','groundTorch','events','fenceMats'])z[k]=new Map(Object.entries(data?.[k]??{}));
   z.rot=data?.rot??[];
   z.ground=new Map(Object.entries(data?.ground??{}));z.groundInstances=new Map(Object.entries(data?.groundInstances??{}));
   settle.recordJobs(z);
   const s={pubkey:'p',items:[],roomId:'g'};
   z.sessions.set('p',s);
   return {z,s};
 };
 return {db,fault,wake,rows:()=>db.prepare('SELECT * FROM player_items ORDER BY id').all()};
}
const job=()=>({job:{id:'posting',by:'keeper',kind:'carry'},by:'p',at:Date.now()});
const claim=()=>({...job(),settling:{to:'p',said:'ok',take:[],pay:[{itemId:'bread',n:2,verb:'Take'}],done:[]}});
async function check(name,fn){try{await fn();console.log('PASS',name);}catch(e){console.error('FAIL',name,e.message,e.stack.split('\n').filter(l=>l.includes('test-job-recovery')).map(l=>l.slice(-26)));process.exitCode=1;}}
await check('CLOSE failed world save retains active inventory',async()=>{
 const t=fixture(),{z}=t.wake();
 z.jobsTaken.set('n',job());t.db.exec("INSERT INTO player_items(id,item_id,journal_id) VALUES('a','job-note','n')");
 await z.persist();t.fault.save=true;jobs.closeNote(z,'n');await settle.finishOwed(z);
 assert.ok(t.wake().z.jobsTaken.has('n'));assert.equal(t.rows().length,1);
});
for(const use of ['consume','transfer','drop'])await check('PAY interrupted '+use,async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);await z.persist();
 t.fault.unit='n:1';await assert.rejects(jobs.payOut(z,s,'n',j),/unit failed/);
 assert.equal(t.rows().length,0,'all of it or none');assert.equal(s.items.length,0);assert.deepEqual(j.settling.done,[]);
 delete t.fault.unit;
 // it is written, and neither the reply nor the look for it comes back
 const prepare=z.env.DB.prepare;t.fault.reply=true;
 z.env.DB.prepare=q=>{if(q.startsWith('SELECT 1 FROM settlements'))throw Error('lookup offline');return prepare(q)};
 await assert.rejects(jobs.payOut(z,s,'n',j),/lookup offline/);
 z.env.DB.prepare=prepare;t.fault.reply=false;assert.equal(t.rows().length,2);
 if(use==='consume')t.db.exec("DELETE FROM player_items WHERE id='n:0'");
 else t.db.exec("UPDATE player_items SET pubkey='other', id='moved' WHERE id='n:0'");
 const w=t.wake();await jobs.payOut(w.z,w.s,'n',w.z.jobsTaken.get('n'));
 assert.deepEqual(t.rows().map(r=>r.id),use==='consume'?['n:1']:['moved','n:1']);
});
for(const failure of ['remove','lostDelete','restart'])await check('CLOSE stable refund and cargo '+failure,async()=>{
  const t=fixture(),{z,s}=t.wake(),j=job();
  z.jobsTaken.set('n',j);z.jobsTaken.set('live',job());
  t.db.exec("INSERT INTO player_items(id,item_id,journal_id,pubkey,container) VALUES('a','job-note','n','p',''),('b','job-parcel','n','other','lockbox'),('c','job-find','n','other','vault'),('d','job-note','live','p',''),('e','bread','n','p','')");
  const note={itemId:'job-note',journalId:'n',rowId:'a'};
  s.items.push(note);z.groundInstances.set('boat',[{itemId:'job-find',journalId:'n'},{itemId:'job-find',journalId:'live'}]);
  await z.persist();jobs.closeNote(z,'n');jobs.closeNote(z,'n');
  assert.equal(s.items.length,0);assert.equal(z.giftsOwed.length,1);
  assert.equal(z.groundInstances.get('boat').length,1);
  await z.persist();
  if(failure!=='restart'){
    t.fault[failure]=true;
    for(let i=0;i<2;i++){
      const w=t.wake();await settle.finishOwed(w.z,true);
      assert.equal(w.z.giftsOwed.length,1);assert.equal(w.z.unstolen([note]).length,0);
      await w.z.persist();
    }
    delete t.fault[failure];
  }
  const w=t.wake();await settle.finishOwed(w.z,true);
  assert.equal(w.z.giftsOwed.length,0);assert.deepEqual(t.rows().map(r=>r.id),['d','e']);
  assert.equal(w.z.jobsTaken.size,1);
});
await check('CLOSE in-flight grant fenced even when it lands last',async()=>{
 const t=fixture(),{z,s}=t.wake();z.jobsTaken.set('n',job());
 let start,release;const started=new Promise(ok=>start=ok);
 t.fault.pause=()=>new Promise(ok=>{release=ok;start();});
 const item=z.reserveItem(s,'job-note',{rowId:'a',journalId:'n',condition:100});
 const pending=settle.gift(z,s,[item]);await started;
 jobs.closeNote(z,'n');await settle.finishOwed(z);release();await pending;
 assert.equal(t.rows().length,0);assert.equal(s.items.length,0);
 const w=t.wake();await settle.finishOwed(w.z,true);assert.equal(t.rows().length,0);
});
await check('CLOSE legacy orphans and earned work',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);
 t.db.exec("INSERT INTO player_items(id,item_id,journal_id,pubkey) VALUES('a','job-note','n','p'),('b','job-parcel','old','p')");
 jobs.burn(z,'n',j);jobs.closeNote(z,'n');assert.equal(z.jobsTaken.get('n'),j);
 await jobs.legacyCargo(z);await settle.finishOwed(z);
 assert.deepEqual(t.rows().map(r=>r.id),['a']);
 await jobs.payOut(z,s,'n',j);assert.equal(t.rows().length,3);
});
for(const dest of ['pack','vault','floor','map'])await check('PAY '+dest+' recovery',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);
 if(dest==='map'){j.settling.map='wood';j.settling.pay=[];}
 if(dest==='vault'){z.world.entryRooms.add('g');z.hasRoom=()=>true;t.fault.full=true;}
 if(dest==='floor')t.fault.full=true;
 await z.persist();t.fault.reply=dest==='pack';
 if(dest==='vault'){
   t.fault.unit='n:0';await assert.rejects(jobs.payOut(z,s,'n',j),/unit failed/);
   assert.equal(t.rows().length,0);delete t.fault.unit;
 }
 await jobs.payOut(z,s,'n',j);t.fault.reply=false;
 if(dest==='floor'){
   const restored=t.wake().z;
   assert.deepEqual(restored.ground.get('g'),['bread','bread']);
   assert.equal(restored.jobsTaken.size,0);
   t.fault.full=false;
   await verbs.cmdGet(restored,restored.sessions.get('p'),'bread');
   const again=t.wake().z;
   await settle.finishOwed(again,true);
   assert.equal(again.jobsTaken.size,0);
   assert.deepEqual(again.ground.get('g'),['bread']);
   assert.equal(t.rows().length,1);
   return;
 }
 if(dest==='map')t.db.exec("UPDATE player_items SET id='moved',pubkey='other'");
 const w=t.wake();await jobs.payOut(w.z,w.s,'n',w.z.jobsTaken.get('n'));
 assert.equal(t.rows().length,dest==='map'?1:2);
 if(dest==='vault')assert.ok(t.rows().every(r=>r.container==='vault'));
 if(dest==='map')assert.equal(t.db.prepare('SELECT count(*) AS n FROM map_ink').get().n,1);
});
await check('BOAT moving lanterns preserve both wells through restart',async()=>{
 const t=fixture(),{z}=t.wake(),id='hooded-lantern';
 for(const [room,f] of [['g',123],['shore',456]]){
   z.ground.set(room,[id]);stamp.lay(z,id,room,{c:90});z.groundCond.set(fuelKey(room),f);
 }
 await z.persist(true);
 load.shift(z,'g','shore');t.fault.save=true;
 await assert.rejects(z.persist(true));assert.deepEqual(t.wake().z.ground.get('g'),[id]);
 t.fault.save=false;await z.persist(true);
 const w=t.wake().z;
 assert.equal(w.ground.has('g'),false);
 for(const expected of [123,456]){
   assert.equal(w.groundCond.get(fuelKey('shore')),expected);
   w.ground.get('shore').pop();stamp.lift(w,id,'shore');
 }
 assert.equal(w.groundCond.has(fuelKey('shore')),false);
});
await check('BOAT mixed stamps and food clocks after two moves',async()=>{
 const {z}=fixture().wake();
 z.ground.set('shore',['food','steel']);stamp.lay(z,'steel','shore',{c:1,r:'roll',l:'old'});
 z.ground.set('g',['food','steel','steel']);stamp.lay(z,'steel','g',{c:2,l:'new',r:'rare'});
 z.rot=[{roomId:'shore',itemId:'food',at:10},{roomId:'g',itemId:'food',at:80}];
 load.shift(z,'g','water');load.shift(z,'water','shore');
 assert.deepEqual(z.rot.map(r=>[r.roomId,r.at]),[['shore',10],['shore',80]]);
 for(const expected of [{c:2,l:'new',r:'rare'},null,{c:1,r:'roll',l:'old'}]){
   const floor=z.ground.get('shore');floor.splice(floor.lastIndexOf('steel'),1);
   assert.deepEqual(stamp.lift(z,'steel','shore'),expected);
 }
});
await check('PAY no removal or payment after a failed hand-in save',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();
 j.settling.take=[{rowId:'a',serial:null}];z.jobsTaken.set('n',j);
 t.db.exec("INSERT INTO player_items(id,item_id,journal_id,pubkey) VALUES('a','job-note','n','p')");
 t.fault.save=true;
 await assert.rejects(z.persist(true));
 await assert.rejects(jobs.payOut(z,s,'n',j));
 assert.deepEqual(t.rows().map(x=>x.id),['a']);
 t.fault.save=false;await jobs.payOut(z,s,'n',j);
 assert.deepEqual(t.rows().map(x=>x.id),['n:0','n:1']);
});
await check('CLOSE refund and parcel return exactly once across retries',async()=>{
 const t=fixture(),{z}=t.wake();
 const keys=['door:scrap-iron','north:split-wood'];
 for(const k of keys)z.fenceMats.set(k,{n:0,at:Date.now()});
 z.jobsTaken.set('n',{...job(),held:[['scrap-iron',2]],shop:'door',load:['split-wood',3],loadShop:'north'});
 await z.persist();jobs.closeNote(z,'n');t.fault.remove=true;
 await settle.finishOwed(z);t.fault.remove=false;
 for(let i=0;i<3;i++){
   const w=t.wake().z;
   jobs.closeNote(w,'n');await settle.finishOwed(w,true);
   assert.deepEqual(keys.map(k=>w.fenceMats.get(k)?.n),[2,3]);await w.persist();
 }
});
await check('PAY failed floor commit leaves no loose item or map, retry commits both',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();
 j.settling.map='wood';z.jobsTaken.set('n',j);t.fault.full=true;
 z.ground.set('g',['iron']);z.hasRoom=()=>false;
 await z.persist();t.fault.save=true;
 await assert.rejects(jobs.payOut(z,s,'n',j),/save failed/);
 assert.deepEqual(z.ground.get('g'),['iron']);assert.equal(z.groundInstances.size,0);
 assert.deepEqual(j.settling.done,[]);assert.ok(t.wake().z.jobsTaken.has('n'));
 t.fault.save=false;await jobs.payOut(z,s,'n',j);
 const w=t.wake().z;
 assert.equal(w.jobsTaken.size,0);assert.deepEqual(w.ground.get('g'),['iron','bread','bread']);
 assert.deepEqual(w.groundInstances.get('g').map(g=>g.journalId),['map-n']);
});
await check('PAY lost batch reply plus failed lookup restores only the live pack row',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);await z.persist();
 const prepare=z.env.DB.prepare;
 z.env.DB.prepare=q=>{if(q.startsWith('SELECT 1 FROM settlements'))throw Error('lookup offline');return prepare(q)};
 t.fault.reply=true;
 await assert.rejects(jobs.payOut(z,s,'n',j),/lookup offline/);
 assert.equal(s.items.length,0);assert.equal(t.rows().length,2);
 t.fault.reply=false;z.env.DB.prepare=prepare;
 await jobs.payOut(z,s,'n',j);
 assert.deepEqual(s.items.map(c=>c.rowId),['n:0','n:1']);assert.equal(t.rows().length,2);
});
await check('PAY a dozen pieces is one trip, and a half paid note is only paid the rest',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);
 j.settling.pay=[{itemId:'bread',n:8,verb:'Take'},{itemId:'iron',n:4,verb:'And'}];j.settling.done=[0,9];await z.persist();
 let trips=0;const batch=z.env.DB.batch;z.env.DB.batch=ops=>{trips++;return batch(ops);};
 const said=await jobs.payOut(z,s,'n',j);
 assert.equal(trips,1);assert.equal(t.rows().length,10);assert.equal(s.items.length,10);assert.equal(new Set(s.items.map(c=>c.rowId)).size,10);
 assert.deepEqual([s.items.filter(c=>c.itemId==='bread').length,s.items.filter(c=>c.itemId==='iron').length],[7,3]);
 assert.match(said,/Take bread ×8\. It is in your pack\. And .* ×4\. It is in your pack\./);assert.equal(z.jobsTaken.size,0);
});
await check('PAY map and goods share a lazy vault view and honor the remaining slot',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();z.jobsTaken.set('n',j);
 j.settling.map='wood';j.settling.pay.push({itemId:'iron',verb:'And',n:1});
 z.world.entryRooms.add('g');t.fault.full=true;z.hasRoom=items=>items.length<2;
 let reads=0;const prepare=z.env.DB.prepare;
 z.env.DB.prepare=q=>{if(q.includes('MIN(acquired_at)'))reads++;return prepare(q)};
 await z.persist();await jobs.payOut(z,s,'n',j);
 assert.equal(reads,1);assert.equal(t.rows().filter(r=>r.container==='vault').length,2);
 assert.deepEqual(t.wake().z.ground.get('g'),['bread','iron']);
});
await check('CLOSE legacy scan retries on error, then saves its marker with cleanup',async()=>{
 const t=fixture(),{z}=t.wake(),prepare=z.env.DB.prepare;
 t.db.exec("INSERT INTO player_items(id,item_id,journal_id,pubkey) VALUES('old','job-parcel','gone','p')");
 z.env.DB.prepare=()=>{throw Error('scan failed')};
 await jobs.legacyCargo(z);assert.equal(z.legacyCargoChecked,false);
 z.env.DB.prepare=prepare;await jobs.legacyCargo(z);await z.persist();
 const w=t.wake().z;let scans=0;
 w.env.DB.prepare=q=>{scans++;return prepare(q)};
 await jobs.legacyCargo(w);assert.equal(scans,0);assert.equal(w.theftsOwed.length,1);
 await settle.finishOwed(w,true);assert.equal(t.rows().length,0);
});
await check('FETCH alewife prices both saved notes and new postings once',async()=>{
 const t=fixture(),{z}=t.wake();
 const old={by:'the-alewife',pay:'share',kind:'fetch',diff:2,region:'north',room:'g',id:'post'};
 z.jobsTaken.set('n',{...job(),job:old});z.jobBoards.set('b',{jobs:[old]});
 jobs.payUp(z);
 for(const j of [jobs.priced(old),z.jobsTaken.get('n').job,z.jobBoards.get('b').jobs[0]]){
   assert.equal(j.goods.length,1);assert.ok(j.goods[0][1]>0);assert.equal(jobs.priced(j),j);
 }
});
await check('PAY spilled map keeps its ink through a full pack, interrupted pickup and restart',async()=>{
 const t=fixture(),{z,s}=t.wake(),j=claim();
 j.settling.map='wood';j.settling.pay=[];z.jobsTaken.set('n',j);t.fault.full=true;z.hasRoom=()=>false;
 await jobs.payOut(z,s,'n',j);
 const w=t.wake();
 w.z.world.itemTemplates.set('surveyor-map',{id:'surveyor-map',name:'map',slot:''});
 w.z.packCap=()=>0;
 await verbs.cmdGet(w.z,w.s,'map');
 assert.equal(w.z.groundInstances.get('g')[0].pay,1);
 t.fault.full=false;t.fault.pause=async()=>{throw Error('pickup offline')};
 await verbs.cmdGet(w.z,w.s,'map');
 assert.equal(t.rows().length,0);
 const again=t.wake().z;
 assert.equal(again.groundInstances.size,0);
 await settle.finishOwed(again,true);
 await settle.finishOwed(t.wake().z,true);
 assert.deepEqual(t.rows().map(r=>r.journal_id),['map-n']);
 assert.equal(t.db.prepare("SELECT COUNT(*) n FROM map_ink WHERE map_id='map-n'").get().n,1);
});
