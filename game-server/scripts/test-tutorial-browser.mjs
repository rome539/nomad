// Render the actual tutorial with isolated storage and no live game/provider traffic.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {transform} from 'esbuild';
import {createRequire} from 'node:module';
const requireCapture=createRequire(new URL('../../promo/capture/package.json',import.meta.url));
const {default:puppeteer}=await import(requireCapture.resolve('puppeteer-core'));
const {code}=await transform(fs.readFileSync(new URL('../src/public.ts',import.meta.url),'utf8'),{loader:'ts',format:'esm'});
const {PAGE}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const hook=`window.practice={crossThreshold,sendCmd,guideStart,guideOff,connect,wakeReconnect,at:()=>guideAt,wire:[],disconnect(){ws=null;},live(){ws={readyState:1,send:m=>this.wire.push(m)};},print,skipBoot(){bootCut();}};`;
const html=PAGE.replace('</script>\n</body>',hook+'</script>\n</body>');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 for(const [width,height] of [[390,844],[844,390],[1440,900]]) {
  const context=await browser.createBrowserContext();
  const page=await context.newPage();let auth=0;const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height});
  await page.setRequestInterception(true);
  page.on('request',r=>{
   const u=new URL(r.url());if(u.protocol==='data:')return r.continue();
   if(u.hostname!=='nomad.test')return r.abort();
   if(u.pathname==='/')return r.respond({contentType:'text/html',body:html});
   if(u.pathname.startsWith('/auth/')){auth++;return r.respond({status:503,body:'test'});}
   const bundles={'/nostr.js':'nostr-bundle.js','/qrcode.js':'qrcode-bundle.js','/vault.js':'vault-bundle.js'};
   if(bundles[u.pathname])return r.respond({contentType:'application/javascript',body:fs.readFileSync(new URL('../src/'+bundles[u.pathname],import.meta.url))});
   return r.respond({contentType:'application/json',body:'{}'});
  });
  await page.evaluateOnNewDocument(()=>localStorage.setItem('nomad_sound','off'));
  await page.goto('http://nomad.test');await page.waitForFunction(()=>window.practice);
  await page.evaluate(async()=>{practice.crossThreshold();practice.skipBoot();await practice.connect();practice.wakeReconnect();});
  // A BROWSER WITH NO KEY IS ASKED WHO IT IS FIRST (2026-11-18): 'new', a name, a password it may skip.
  assert(await page.evaluate(()=>document.getElementById('log').textContent.includes('By what name are you known')),'the door asks before the walk');
  assert.equal(await page.evaluate(()=>practice.at()),-1,'no walk until the door is answered');
  // A NEW WANDERER STARTS PLAIN, AND A RELOAD AT THE DOOR ASKS AGAIN (2026-12-02):
  // the ornate artwork is off, and a reload before arriving neither skips the door
  // nor mints a second key.
  const firstKey=await page.evaluate(()=>localStorage.getItem('nomad_sk'));
  assert.equal(await page.evaluate(()=>[document.body.dataset.ornate,localStorage.getItem('nomad_ornate_borders')].join('|')),'|off','a new wanderer starts with the ornate artwork off');
  const reopen=async()=>{await page.reload();await page.waitForFunction(()=>window.practice);await page.evaluate(async()=>{practice.crossThreshold();practice.skipBoot();await practice.connect();practice.wakeReconnect();});};
  await reopen();
  assert(await page.evaluate(()=>document.getElementById('log').textContent.includes('By what name are you known')),'a reload at the door asks again');
  assert.equal(await page.evaluate(()=>localStorage.getItem('nomad_sk')),firstKey,'with the same key');
  assert.equal(await page.evaluate(()=>practice.at()),-1,'and still no walk');
  if(width===390){
   // a reload in the first walk, before arriving, goes back to the door too
   await page.evaluate(()=>practice.sendCmd('new'));await page.evaluate(()=>practice.sendCmd('Testwren'));
   await page.waitForFunction(()=>document.getElementById('cmd').type==='password');await page.evaluate(()=>practice.sendCmd('skip'));
   await page.waitForFunction(()=>practice.at()===1);
   await reopen();
   assert(await page.evaluate(()=>document.getElementById('log').textContent.includes('By what name are you known')),'a reload in the first walk is back at the door');
   assert.equal(await page.evaluate(()=>localStorage.getItem('nomad_sk')),firstKey,'with the same key still');
   // a browser that already had keys keeps its ornate artwork on
   await page.evaluate(()=>{localStorage.removeItem('nomad_door_key');localStorage.removeItem('nomad_ornate_borders');});
   await page.reload();await page.waitForFunction(()=>window.practice);
   assert.equal(await page.evaluate(()=>localStorage.getItem('nomad_ornate_borders')),'on','a returning browser keeps the ornate artwork');
   await page.evaluate(()=>{localStorage.clear();localStorage.setItem('nomad_sound','off');});
   await reopen();
  }
  await page.evaluate(()=>practice.sendCmd('new'));
  await page.evaluate(()=>practice.sendCmd('Testwren'));
  await page.waitForFunction(()=>document.getElementById('cmd').type==='password');
  assert.equal(await page.evaluate(()=>document.getElementById('vmodal').classList.contains('open')),false,'the password is asked on the command line, not in a box');
  await page.evaluate(()=>practice.sendCmd('skip'));
  assert.equal(await page.evaluate(()=>document.getElementById('cmd').type),'search','the line is itself again');
  await page.waitForFunction(()=>practice.at()===1);
  await page.evaluate(async()=>{await practice.connect();practice.wakeReconnect();});
  assert.equal(auth,0,'first-time practice never authenticates into the live world');
  await page.evaluate(()=>practice.live());
  for(const command of ['look','go north','go north','attack keeper','inventory','attack rat','keys'])await page.evaluate(c=>practice.sendCmd(c),command);
  const result=await page.evaluate(()=>{
   const log=document.getElementById('log');
   document.getElementById('idpanel').classList.remove('open');
   log.scrollTop=0;
   const first=Array.from(log.children).find(e=>e.textContent.includes('THE FIRST WALK'));
   practice.print('hidden live room response','head');
   return {at:practice.at(),wire:practice.wire,scroll:log.scrollTop,overflow:log.scrollHeight>log.clientHeight,firstVisible:first.getBoundingClientRect().bottom>log.getBoundingClientRect().top,lessons:Array.from(log.children).filter(e=>e.classList.contains('guide-step')).map(e=>e.textContent),hidden:getComputedStyle(log.lastElementChild).display};
  });
  assert.equal(result.at,6);assert.deepEqual(result.wire,[],'no practice actions reach an already connected socket');
  assert(result.overflow);assert(result.firstVisible);assert.equal(result.scroll,0,'hidden output must not pull the reader away');assert.equal(result.hidden,'none');
  for(const title of ['THE FIRST WALK','lesson 2/5','lesson 3/5','lesson 4/5','lesson 5/5','THE DOOR IS YOURS'])assert(result.lessons.some(t=>t.includes(title)),title);
  await page.evaluate(()=>Array.from(document.querySelectorAll('button.guide-step')).find(e=>e.textContent==='Enter the dungeon').click());
  assert.deepEqual(await page.evaluate(()=>practice.wire.map(x=>JSON.parse(x).text)),['look'],'finishing restores live commands');
  await page.evaluate(()=>{practice.guideStart();practice.disconnect();practice.guideOff();});
  await page.waitForFunction(()=>document.getElementById('log').textContent.includes('reconnecting'));
  await new Promise(resolve=>setTimeout(resolve,150));
  assert.equal(auth,1,'skipping a fresh walkthrough starts the real connection');
  assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log('PASS tutorial browser: three screen sizes, scrollback, isolated commands, no initial login, finish restores live play');
} finally {await browser.close();}
