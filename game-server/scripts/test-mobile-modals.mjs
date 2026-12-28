// Browser regression checks against the served CSS, markup, and modal handlers.
// Requires Node 22+, promo/capture's existing puppeteer-core, and local Chrome.
// CHROME_PATH=/path/to/chrome node scripts/test-mobile-modals.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { transform } from 'esbuild';
const requireCapture = createRequire(new URL('../../promo/capture/package.json', import.meta.url));
const { default: puppeteer } = await import(requireCapture.resolve('puppeteer-core'));
const src = fs.readFileSync(new URL('../src/public.ts', import.meta.url), 'utf8');
const { code } = await transform(src, { loader: 'ts', format: 'esm' });
const { PAGE } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const modalJS = PAGE.slice(PAGE.indexOf('// Modal taps must stay'), PAGE.indexOf('// ---- the map modal:'));
const mapJS = PAGE.slice(PAGE.indexOf('// ---- the map modal:'), PAGE.indexOf('// ---- the journal modal:'));
const focusJS = PAGE.slice(PAGE.indexOf('document.body.addEventListener("click"'), PAGE.indexOf('// The keys panel:'));
assert(modalJS.includes('renderForge') && focusJS.includes('MODAL_SURFACES'));
const fixture = PAGE.replace(' autofocus', '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '') + `<script>
var cmd = document.getElementById('cmd'), chipsEl = document.getElementById('chips'), hpEl = document.getElementById('hp');
${PAGE.slice(PAGE.indexOf('function wholeHp('), PAGE.indexOf('// Glanceable status:'))}
${PAGE.slice(PAGE.indexOf('function phoneControls()'), PAGE.indexOf('function submitCommand()'))}
var sent = [], ws = {readyState:1, send:function(m){sent.push(JSON.parse(m))}};
function hideModalChat(){} function setNote(e,t){e.textContent=t || ''} function print(){}
function rarityClass(r){return 'r-'+r}
function gearNameSpan(n){var e=document.createElement('span');e.textContent=n;return e}
var knownRooms={}; function sndOne(){} function fitPicture(){} function closeJournal(){}
${PAGE.match(/var SLOT_WORD = \{[^}]*\};/)[0]}
${modalJS}
${mapJS}
${focusJS}
</script>`;
const item = i => ({row:String(i), rows:[String(i),String(i+100)], id:String(i), itemId:String(i), name:'Weathered iron longsword of the northern watch '+i,
  slot:'weapon', rarity:'common', stat:'8 dmg, heavy', cond:45, fix:true, condWord:'battered', spare:'spare (nearly broken, mint #857)', cost:4, can:true, scrap:2});
const items = Array.from({length:12},(_,i)=>item(i));
const note = 'A long status message about your gear and the contents of your keeping. '.repeat(5);
const bench = {pack:items, lockbox:items.slice(0,4), vault:[item(40)], shelf:[item(50)], packCap:20, lockboxCap:20, vaultCap:50,
  sheet:{slots:['weapon','shield','helm','armor','cloak','feet'].map(slot=>({slot,name:'Old iron equipment',cond:'battered'})),
    atk:{name:'Sword',style:'cut',dmg:8},def:{armor:12,mitigate:20},stance:'steady',hp:30,maxHp:40}};
const cases = [
  ['bench','renderBench',{...bench,atGate:true}],
  ['bench','renderBench',{...bench,atGate:false}],
  ['bench','renderBench',{...bench,den:true}],
  ['trade','renderTrade',{note,stock:items,goods:{pack:items},want:{items,cost:48,paid:0}}],
  ['swap','renderSwap',{note,partner:'A fellow wanderer',pack:items,yourOffer:items.slice(0,3),theirOffer:items}],
  ['bounty','renderBounty',{note,jobs:items.map((it,i)=>({id:String(i),line:it.name+' lies somewhere out on the far side of the open ground, wanted back',diff:3,pay:'your share of what is in it',done:false,mine:false})),mine:{id:'0',line:items[0].name,progress:'Not seen yet.',pay:'food from his stores'}}],
  ['forge','renderForge',{note,scrap:20,recipes:items,read:[]}],
];
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
  const page = await browser.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(fixture);
  for(const [hp,expected] of [[61.75,61],[99.99,99],[100,100],[0.25,1],[0,0],[-2,0]]) {
    const readings=await page.evaluate(({state,hp})=>{
      renderVitals({hp,max_hp:100,fatigue:0,name:'Wanderer'});
      renderBench({...state,atGate:true,sheet:{...state.sheet,hp,maxHp:100}});
      const initial=dollHpVal.textContent;
      dollPulse(hp,100);
      return {hud:hpEl.querySelector('.vital-hp').textContent,initial,live:dollHpVal.textContent};
    },{state:bench,hp});
    assert.equal(readings.hud,expected+'/100 hp');
    assert(readings.initial.includes(expected+'/100 hp'));assert.equal(readings.live,readings.initial);
  }
  console.log('PASS whole HP in HUD, inventory and live updates, including near-full and near-death values');

  for (const [width,height,touch] of [[390,844,true],[390,664,true],[844,390,true],[320,568,true],[1280,800,false]]) {
    await page.setViewport({width,height,isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
    await page.setContent(fixture);
    for (const [id,render,state] of cases) {
      await page.evaluate(({id,render,state})=>{
        document.querySelectorAll(MODAL_SURFACES).forEach(e=>e.classList.remove('open'));
        cmd.focus();window[render](state);
      },{id,render,state});
      const result = await page.evaluate(id=>{
        const root=document.getElementById(id), box=root.querySelector('.bbox'), sc=root.querySelector('.bbody, .modalbody');
        const r=box.getBoundingClientRect();
        const cols=[...root.querySelectorAll('.bcol')].filter(e=>getComputedStyle(e).display!=='none');
        return {box:[r.left,r.top,r.right,r.bottom],overflow:sc.scrollWidth>sc.clientWidth+1,height:sc.clientHeight,
          cols:cols.map(e=>e.getBoundingClientRect().x),focused:document.activeElement.id};
      },id);
      assert(!result.overflow,`${id} ${width}: horizontal overflow`);
      assert(result.box[0]>=0&&result.box[1]>=0&&result.box[2]<=width+1&&result.box[3]<=height+1,`${id}: ${JSON.stringify(result)}`);
      assert.notEqual(result.focused,'cmd',`${id}: keyboard on entry`);
      if(touch) {
        assert(result.height>120,`${id}: usable scrolling space`);
        assert(new Set(result.cols).size<=1,`${id}: columns must stack`);
        const end = await page.evaluate(id=>{
          const root=document.getElementById(id),sc=root.querySelector('.bbody, .modalbody');sc.scrollTop=sc.scrollHeight;
          return {bottom:sc.lastElementChild.getBoundingClientRect().bottom,edge:sc.getBoundingClientRect().bottom,
            close:root.querySelector('.bhead button').getBoundingClientRect().top};
        },id);
        assert(end.bottom<=end.edge+1&&end.close>=0,`${id}: last content or close unreachable`);
      } else if(result.cols.length) assert.equal(new Set(result.cols).size,result.cols.length,`${id}: desktop columns`);
      if(id==='bench' && state.atGate) {
        await page.$eval('#bench [aria-controls=bvault]',e=>e.click());
        const fullVault={...state,vault:items,vaultUsed:37,vaultCap:50};
        await page.evaluate(s=>renderBench(s),fullVault);
        const capacity=await page.evaluate(()=>{
          const root=document.getElementById('bench'),count=root.querySelector('.bench-capacity');
          root.querySelectorAll('.bbody,.bcol').forEach(el=>{el.scrollTop=el.scrollHeight});
          const r=count.getBoundingClientRect(),box=root.querySelector('.bbox').getBoundingClientRect();
          return {text:count.textContent,visible:r.top>=box.top&&r.bottom<=box.bottom&&!count.closest('.bbody')};
        });
        assert.match(capacity.text,/37\/50/,'vault uses server capacity, not visible row count');
        assert(capacity.visible,'vault capacity stays outside the scroller');
        await page.evaluate(s=>renderBench({...s,vaultUsed:38}),fullVault);
        assert.match(await page.$eval('#bench .bench-capacity',e=>e.textContent),/38\/50/,'capacity updates after storage changes');
        await page.$eval('#bench [aria-controls=bpack]',e=>e.click());
        await page.evaluate(s=>renderBench(s),state);
      }
      if(process.env.MODAL_SCREENSHOTS && width===390 && height===844) {
        fs.mkdirSync(process.env.MODAL_SCREENSHOTS,{recursive:true});
        await page.evaluate(id=>{document.querySelector('#'+id+' .bbody, #'+id+' .modalbody').scrollTop=0},id);
        await page.screenshot({path:process.env.MODAL_SCREENSHOTS+'/'+id+'.png'});
      }
      await page.$eval(`#${id} .bhead`,e=>e.click());
      assert.notEqual(await page.evaluate(()=>document.activeElement.id),'cmd',`${id}: text steals focus`);
    }
    // Knowledge dialogs use their real scroll containers; map controls must fit.
    for(const id of ['mapm','jrnl','reckm']) {
      const result=await page.evaluate(id=>{
        document.querySelectorAll(MODAL_SURFACES).forEach(e=>e.classList.remove('open'));
        const root=document.getElementById(id);root.classList.add('open');
        if(id==='jrnl') document.getElementById('jbody').innerHTML='<div class="jent">Long journal entry</div>'.repeat(30);
        if(id==='reckm') document.getElementById('reckbody').innerHTML='<div><div class="rrows">Wanderers</div></div>'.repeat(4);
        const box=root.querySelector('.lbox'),r=box.getBoundingClientRect();
        const controls=id==='mapm'?document.getElementById('mapctl').getBoundingClientRect():r;
        return {right:r.right,bottom:r.bottom,controls:controls.bottom,overflow:box.scrollWidth>box.clientWidth+1};
      },id);
      assert(result.right<=width+1&&result.bottom<=height+1&&result.controls<=height+1&&!result.overflow,`${id} ${width}: ${JSON.stringify(result)}`);
    }
    for(const id of ['vmodal','idpanel','setpanel','dealreq']) {
      const result=await page.evaluate(id=>{
        document.querySelectorAll(MODAL_SURFACES).forEach(e=>e.classList.remove('open'));
        const root=document.getElementById(id);root.classList.add('open');
        if(id==='vmodal')document.getElementById('vmtitle').textContent='Enter your vault PIN';
        if(id==='dealreq')renderDealReq({role:'incoming',partner:'A fellow wanderer'});
        const box=root.querySelector('.vbox')||root,r=box.getBoundingClientRect();
        return {right:r.right,bottom:r.bottom,overflow:box.scrollWidth>box.clientWidth+1};
      },id);
      assert(result.right<=width+1&&result.bottom<=height+1&&!result.overflow,`${id} ${width}: ${JSON.stringify(result)}`);
    }
    console.log(`PASS modal layouts ${width}x${height}`);
  }
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.setContent(fixture);
  await page.evaluate(s=>renderBench(s),{...bench,atGate:true});
  await new Promise(r=>setTimeout(r,400));
  // A real Chrome touch event must reach the same server command as a click.
  await page.tap('#bpack .mud-row');
  await new Promise(r=>setTimeout(r,400));
  await page.tap('#bench .mud-reader .acts button');
  assert.equal(await page.evaluate(()=>sent.at(-1)?.action),'equip');
  await page.evaluate(()=>{sent=[];document.querySelector('#bench .mud-reader .drop').click()});
  assert.equal(await page.evaluate(()=>sent.length),0,'drop needs confirmation');
  await page.$eval('#bench .mud-reader .drop',e=>e.click());
  assert.deepEqual(await page.evaluate(()=>sent.at(-1).rows),['0'],'drop only one member of a stack');
  await page.evaluate(()=>{sent=[];document.querySelector('#bench .mud-reader .burn').click()});
  assert.equal(await page.evaluate(()=>sent.length),0,'burn needs confirmation');
  await page.$eval('#bench .mud-reader .burn',e=>e.click());
  assert.deepEqual(await page.evaluate(()=>sent.at(-1).rows),['0','100'],'burn retains stack behavior');
  // Exercise gesture guards deterministically, including a browser-generated
  // click following movement/cancellation, and replacement during a press.
  for(const scenario of ['drag','cancel','replace','shift','fresh','valid','keyboard']) {
    const count=await page.evaluate(async scenario=>{
      const root=document.getElementById('bench');
      const b=document.createElement('button'); b.textContent='test';root.querySelector('.bbody').prepend(b);
      let count=0; b.addEventListener('click',()=>count++);
      await new Promise(r=>setTimeout(r,scenario==='fresh'?0:400));
      const r=b.getBoundingClientRect();
      const fire=(target,type,extra={})=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'touch',isPrimary:true,clientX:r.x+5,clientY:r.y+5,...extra}));
      if(scenario==='keyboard'){b.click();b.remove();return count;}
      fire(b,'pointerdown');
      if(scenario==='drag')fire(b,'pointermove',{clientY:r.y+25});
      if(scenario==='cancel')fire(b,'pointercancel');
      let target=b;
      if(scenario==='replace'){target=b.cloneNode(true);target.addEventListener('click',()=>count++);b.replaceWith(target);}
      if(scenario==='shift')b.style.transform='translateY(20px)';
      fire(target,'pointerup');fire(target,'click',{detail:1});target.remove();return count;
    },scenario);
    assert.equal(count,['valid','keyboard'].includes(scenario)?1:0,scenario);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS touch, update/scroll guards, drop/burn confirmation, keyboard activation');
  // Search and section choices survive authoritative item-list refreshes.
  for(const [id,render,state,column,other] of [
    ['bench','renderBench',{...bench,atGate:true},'bpack','block'],
    ['trade','renderTrade',{stock:items,goods:{pack:items},want:null},'tstock','tgoods'],
    ['forge','renderForge',{scrap:20,recipes:items,read:[]},'frecipes','fread']
  ]) {
    await page.evaluate(({id,render,state})=>{
      document.querySelectorAll(MODAL_SURFACES).forEach(e=>e.classList.remove('open'));
      window[render](state);
      const sc=document.querySelector('#'+id+' .bbody, #'+id+' .modalbody');sc.scrollTop=300;
    },{id,render,state});
    const before=await page.$eval('#'+id+' .bbody, #'+id+' .modalbody',e=>e.scrollTop);
    await page.evaluate(({render,state})=>window[render](state),{render,state});
    assert.equal(await page.$eval('#'+id+' .bbody, #'+id+' .modalbody',e=>e.scrollTop),before,id+' preserves scroll');
    await page.$eval('#'+id+' input[type=search]',e=>{e.value='watch 11';e.dispatchEvent(new Event('input'))});
    assert.equal(await page.$$eval('#'+column+' :is(.bitem,.trow):not(.list-filtered)',els=>els.length),1,id+' filters by name');
    await page.evaluate(({render,state})=>window[render](state),{render,state});
    assert.equal(await page.$$eval('#'+column+' :is(.bitem,.trow):not(.list-filtered)',els=>els.length),1,id+' retains search on update');
    await page.$eval('#'+id+' input[type=search]',e=>{e.value='no such gear';e.dispatchEvent(new Event('input'))});
    assert.equal(await page.$eval('#'+column+' .list-empty',e=>e.hidden),false,id+' explains no matches');
    await page.$eval('#'+id+' input[type=search]',e=>{e.value='';e.dispatchEvent(new Event('input'))});
    await page.$eval('#'+id+' [aria-controls='+other+']',e=>e.click());
    assert.equal(await page.$eval('#'+other,e=>getComputedStyle(e).display),'flex',id+' switches section');
    assert.equal(await page.$eval('#'+column,e=>getComputedStyle(e).display),'none',id+' hides previous section on phone');
    await page.evaluate(({render,state})=>window[render](state),{render,state});
    assert.equal(await page.$eval('#'+id+' [aria-controls='+other+']',e=>e.getAttribute('aria-pressed')),'true',id+' retains section');
  }
  await page.evaluate(s=>{
    closeForge();renderBench({...s,atGate:true});listViews.bench.selected='bvault';refreshListView('bench');
    renderBench({...s,atGate:false});
  },bench);
  assert.equal(await page.evaluate(()=>listViews.bench.selected),'bpack','leaving gate cannot leave an unavailable vault selected');
  await page.evaluate(s=>{closeBench();renderForge({scrap:20,recipes:s,read:[]})},items.map((it,i)=>({...it,can:i%2===0})));
  await page.$eval('#forge input[type=checkbox]',e=>{e.checked=true;e.dispatchEvent(new Event('change'))});
  assert.equal(await page.$$eval('#frecipes .bitem:not(.list-filtered)',els=>els.length),6,'can-forge filter');
  await page.focus('#fclose');await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');
  assert.equal(await page.evaluate(()=>document.getElementById('forge').contains(document.activeElement)),true,'focus stays in dialog');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>sent.at(-1)?.action),'close','Escape follows server close protocol');
  console.log('PASS search, section persistence, availability filter, focus and scroll retention');
  const trading={stock:items,goods:{pack:items},want:{items:[items[0],items[0],items[1]],cost:12,paid:4}};
  await page.evaluate(s=>{closeForge();renderTrade(s)},trading);
  assert.equal(await page.$eval('#twant details',e=>e.open),false,'counter starts compact');
  assert.match(await page.$eval('#twant .wprog',e=>e.textContent),/8 short/,'payment stays visible');
  await page.$eval('#twant summary',e=>e.click());
  await page.evaluate(s=>renderTrade(s),trading);
  assert.equal(await page.$eval('#twant details',e=>e.open),true,'expanded counter survives update');
  assert.equal(await page.$$eval('#twant .wrow',els=>els.length),2,'counter groups duplicate wants');
  await page.$eval('#twant .wrow button',e=>e.click());
  assert.equal(await page.evaluate(()=>sent.at(-1)?.action),'unbuy','counter still removes one selected copy');
  await page.evaluate(()=>closeTrade());
  console.log('PASS compact barter counter and unchanged removal command');
  // Shared reader: real action placement, stat colors and description toggle.
  await page.evaluate(s=>{closeTrade();renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:s.pack.map(it=>({...it,description:'A worn blade, carried through the northern passes.'}))});listViews.bench.selected='bpack';refreshListView('bench')},bench);
  await page.$eval('#bpack .mud-row',e=>e.click());
  assert(await page.$eval('#bench .mud-reader .mud-stats .st-atk',e=>e.textContent.includes('dmg')));
  await page.$eval('#bench .mud-reader .acts button',e=>e.click());
  assert.equal(await page.$eval('#bench .mud-description',e=>e.hidden),false,'Look reveals description');
  await page.$eval('#bench .mud-reader .acts button',e=>e.click());
  assert.equal(await page.$eval('#bench .mud-description',e=>e.hidden),true,'Look collapses description');
  // T13 compact, by the keyboard: the second twin is chosen, asked for and shown
  {
    const twins=['one','two'].map((r,i)=>({...item(i),row:'twin-'+r,rows:['twin-'+r],name:'a short sword',n:1,description:'A short sword.'}));
    await page.evaluate(({s,twins})=>{sent=[];renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:twins})},{s:bench,twins});
    await (await page.$$('#bpack .mud-row'))[1].focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.$$eval('#bpack .mud-row',els=>els.map(e=>e.getAttribute('aria-pressed')).join()),'false,true','T13 the second row is the chosen one');
    await page.$eval('#bench .mud-reader .acts button',e=>e.focus());
    await page.keyboard.press('Enter');
    const ask=await page.evaluate(()=>sent.at(-1));
    assert.deepEqual([ask.t,ask.source,ask.row],['inspect','pack','twin-two'],'T13');
    await page.evaluate(req=>inspectTold({req,text:'the second'}),ask.req);
    assert.deepEqual(await page.$eval('#bench .mud-reader',e=>[e.querySelector('.mud-description').textContent,e.querySelector('.acts button').getAttribute('aria-expanded')]),['the second','true'],'T13 shown, and the button says it is open');
    // T16 the row is gone: the window is drawn again without it and says so, and no twin is chosen for you
    await page.evaluate(({s,twins})=>renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:[twins[0]],note:'It is not where it was. Look again.'}),{s:bench,twins});
    assert.match(await page.$eval('#bnote',e=>e.textContent),/not where it was/,'T16');
    assert.equal(await page.$$eval('#bpack .mud-row.chosen',els=>els.length),0,'T16 the twin is not read in its place');
    await page.evaluate(s=>renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:s.pack}),bench);
  }
  await page.$eval('#bench .loadout-opener',e=>e.click());
  await page.type('#bench-loadouts input','Travel');
  await page.$eval('#bench-loadouts .loadout-line:last-child button',e=>e.click());
  assert.deepEqual(await page.evaluate(()=>sent.at(-1)),{v:0,t:'bench',action:'loadout-save',id:null,name:'Travel'});
  const presets=[{id:'saved-set',name:'Travel',slots:{weapon:{row:'0',name:'Weathered sword'}}}];
  await page.evaluate(({s,presets})=>renderBench({...s,atGate:true,inGatehouse:true,loadouts:presets}),{s:bench,presets});
  for(const [index,action] of [[0,'equip'],[1,'update'],[2,'delete']]) {
    await page.$$eval('#bench-loadouts .loadout-line:first-child button',(els,index)=>els[index].click(),index);
    assert.equal(await page.evaluate(()=>sent.at(-1).action),'loadout-'+action);
    assert.equal(await page.evaluate(()=>sent.at(-1).id),'saved-set');
  }
  await page.evaluate(s=>renderBench({...s,atGate:true,inGatehouse:false}),bench);
  assert.equal(await page.$eval('#bench .loadout-opener',e=>e.hidden),true,'outside gatehouse hides loadouts');
  await page.evaluate(s=>{closeBench();renderTrade({stock:s,goods:{pack:[]},want:null});listViews.trade.selected='tstock';refreshListView('trade')},items);
  await page.$eval('#tstock .mud-row',e=>e.click());
  assert.equal(await page.$eval('#trade .mud-cost',e=>e.textContent),'Cost: 4');
  assert.equal(await page.$eval('#trade .mud-cost',e=>e.parentElement.className),'acts','cost and buy share action row');
  assert.match(await page.$eval('#trade .mud-stats',e=>getComputedStyle(e).justifyContent),/^(flex|flow)-start$/); // newer Chrome reports flex-start as flow-start
  console.log('PASS item description, shared stat/cost reader, server loadout commands and gatehouse-only controls');


  const map={detailed:true,here:'r0',regions:[{key:'road',rooms:Array.from({length:20},(_,i)=>({id:'r'+i,name:'Road '+i,x:i,y:0,here:i===0,exits:i<19?[{dir:'east',to:'r'+(i+1)}]:[]}))}]};
  await page.evaluate(f=>{closeForge();renderMap(f)},map);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  await page.$eval('#mapzfit',e=>e.click());
  assert(await page.evaluate(()=>mapCam.scale<0.4),'fit chart reaches overview scale');
  assert(await page.evaluate(()=>Object.values(mapGraph.placed).every(p=>Math.abs((p.x-mapCam.cx)*MAP_CELL*mapCam.scale)<mapWrap.clientWidth/2)),'all chart rooms fit');
  await page.$eval('#mapzhere',e=>e.click());
  assert.equal(await page.evaluate(()=>mapCam.cx),0,'center returns to player');
  assert(await page.evaluate(()=>mapCam.scale>=0.8),'center restores readable scale');
  await page.focus('#mapcv');await page.keyboard.press('ArrowRight');
  assert(await page.evaluate(()=>mapCam.cx>0),'keyboard pans map');
  await page.keyboard.press('Home');
  const scale=await page.evaluate(()=>mapCam.scale);
  await page.evaluate(()=>{
    const cv=mapCv,r=cv.getBoundingClientRect();
    function pointer(type,id,x){cv.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:r.x+x,clientY:r.y+150,bubbles:true}))}
    pointer('pointerdown',1,100);pointer('pointerdown',2,200);pointer('pointermove',2,250);
    pointer('pointerup',1,100);pointer('pointerup',2,250);
  });
  assert(await page.evaluate(()=>mapCam.scale)>scale,'two-finger pinch zooms');
  await page.evaluate(()=>renderMap({detailed:true,regions:[]}));
  await page.$eval('#mapzfit',e=>e.click());
  assert(await page.evaluate(()=>Number.isFinite(mapCam.scale)),'empty chart fit is safe');
  if(process.env.MODAL_SCREENSHOTS){
    await page.evaluate(f=>renderMap(f),map);await page.evaluate(()=>new Promise(requestAnimationFrame));
    await page.screenshot({path:process.env.MODAL_SCREENSHOTS+'/map.png'});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS map fit, recenter, keyboard, pinch and empty chart');
  // Classic uses the original item builders/columns; switching is presentation only.
  await page.evaluate(()=>{closeMap();document.getElementById('modallayoutbtn').click()});
  assert.equal(await page.evaluate(()=>document.body.dataset.modalLayout),'classic');
  for(const [width,height] of [[390,844],[320,568],[1280,800]]) {
    await page.setViewport({width,height,isMobile:width<680,hasTouch:width<680,deviceScaleFactor:1});
    await page.setContent(fixture);
    await page.$eval('#modallayoutbtn',e=>e.click());
    for(const [id,render,state] of cases.filter(c=>['bench','trade','forge'].includes(c[0]))) {
      await page.evaluate(({id,render,state})=>{
        document.querySelectorAll(MODAL_SURFACES).forEach(e=>e.classList.remove('open'));
        window[render](state);
      },{id,render,state});
      const result=await page.evaluate(id=>{
        const root=document.getElementById(id),box=root.querySelector('.bbox'),r=box.getBoundingClientRect();
        const cols=[...root.querySelectorAll('.bcol')].filter(c=>getComputedStyle(c).display!=='none');
        return {right:r.right,bottom:r.bottom,overflow:box.scrollWidth>box.clientWidth+1,
          rows:root.querySelectorAll('.mud-row').length,cols:cols.length,actions:root.querySelectorAll('.bcol button').length};
      },id);
      assert(!result.overflow&&result.right<=width+1&&result.bottom<=height+1,`${id} classic ${width}: ${JSON.stringify(result)}`);
      assert.equal(result.rows,0,'classic uses per-item content');assert(result.actions>0,'classic has inline actions');
      if(width>=680)assert(result.cols>=2,'classic desktop restores multiple columns');
    }
  }
  await page.evaluate(s=>{
    closeForge();renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:s.pack.map(it=>({...it,description:'A real description.'}))});
    listViews.bench.selected='bpack';refreshListView('bench');sent=[];
  },bench);
  await page.$eval('#bpack .acts button',e=>e.click());
  assert.equal(await page.$eval('#bpack .mud-description',e=>e.hidden),false,'classic retains Look');
  // T12 classic: the second of two twins asks for, and shows, its own row
  const twins=['one','two'].map((r,i)=>({...item(i),row:'twin-'+r,rows:['twin-'+r],name:'a short sword',n:1,description:'A short sword.'}));
  const asked=()=>page.evaluate(()=>sent.filter(f=>f.t==='inspect').at(-1));
  await page.evaluate(({s,twins})=>{sent=[];renderBench({...s,atGate:true,pack:twins})},{s:bench,twins});
  await page.$$eval('#bpack .bitem',els=>{for(const e of els)[...e.querySelectorAll('button')].find(b=>b.textContent==='Look').click()});
  const two=await page.evaluate(()=>sent.filter(f=>f.t==='inspect'));
  assert.deepEqual(two.map(f=>[f.source,f.row]),[['pack','twin-one'],['pack','twin-two']],'T12 each asks by its row');
  await page.evaluate(([a,b])=>{inspectTold({req:b.req,text:'the second'});inspectTold({req:a.req,text:'the first'})},two);
  assert.deepEqual(await page.$$eval('#bpack .mud-description',els=>els.map(e=>e.textContent)),['the first','the second'],'T12 each shows its own answer');
  // the forge: room kept for the scrollbar, no cost longer than its row, and the kind beside each piece to mend
  await page.setViewport({width:935,height:654});
  const bars=await page.evaluate(()=>['bench','trade','forge'].map(id=>getComputedStyle(document.querySelector('#'+id+' .bcol')).scrollbarGutter));
  assert.deepEqual(bars,['stable','stable','stable'],'Safari cut the materials off under the bar');
  await page.evaluate(()=>{closeBench();modalLayout='compact';syncModalLayout();renderForge({scrap:1,recipes:[{id:'x',name:'a horn-plated cap',slot:'helm',rarity:'common',scrap:1,stuff:{qty:5,name:'bone and horn',have:0},material:{qty:2,name:'very long trophies from the far side of the mountain and back again',have:0}}],read:[{id:'g',name:'a chitin harness',slot:'armor',rarity:'rare',where:'pack',cond:'worn'}]})});
  for(const width of [935,390]){await page.setViewport({width,height:654});
    const row=await page.$eval('#frecipes .mud-row',r=>{const s=r.querySelector('.mud-state'),q=document.createRange();q.selectNodeContents(s);return [q.getBoundingClientRect().right<=r.getBoundingClientRect().right,s.scrollWidth<=s.clientWidth+1,/back again$/.test(s.textContent)]});
    assert.deepEqual(row,[true,true,true],'the whole cost is inside its row at '+width);}
  assert.match(await page.$eval('#fread .mud-row .nm',e=>e.textContent),/a chitin harness · armor/,'compact names the kind');
  await page.evaluate(()=>{modalLayout='classic';syncModalLayout();renderForge(modalStates.forge)});
  assert.match(await page.$eval('#fread .bitem .nm',e=>e.textContent),/a chitin harness · armor/,'and classic');
  await page.setViewport({width:1280,height:800});await page.evaluate(()=>closeForge());
  // what a repair takes is said only once repair is pressed, clear of the buttons, which stay one word (2026-12-28)
  for(const layout of ['compact','classic'])for(const width of [390,1280]){
    await page.setViewport({width,height:800});
    const r=await page.evaluate(({b,layout})=>{closeForge();closeTrade();closeBench();modalLayout=layout;syncModalLayout();
      renderBench({...b,atGate:true,inGatehouse:true,loadouts:[],pack:[{...b.pack[0],rows:['m'],row:'m',mend:'12 bone and horn, 3 scrap iron (you have 10 bone and horn, 0 scrap iron)'}]});
      if(layout==='compact')document.querySelector('#bpack .mud-row').click();
      const root=document.querySelector(layout==='compact'?'#bench .mud-reader':'#bpack .bitem'),quiet=!/Repair:/.test(root.textContent),btns=[...root.querySelectorAll('.acts button')],rep=btns.find(x=>x.textContent==='repair');
      const from=rep.getBoundingClientRect(),before=from.width;rep.click();const line=root.querySelector('.mendcost'),l=line.getBoundingClientRect(),still=Math.abs(rep.getBoundingClientRect().top-from.top)<from.height/2,box=root.getBoundingClientRect();
      return {quiet,still,text:line.textContent,armed:rep.textContent,wide:rep.getBoundingClientRect().width,before,inside:l.left>=box.left-1&&l.right<=box.right+1&&btns.every(x=>x.getBoundingClientRect().right<=box.right+1),clear:btns.every(x=>layout==='compact'?x.getBoundingClientRect().top>=l.bottom-1:x.getBoundingClientRect().bottom<=l.top+1)}},{b:bench,layout});
    assert.match(r.text,/^Repair: 12 bone/);assert.equal(r.armed,'sure?');assert.ok(r.quiet&&r.still&&r.wide===r.before&&r.inside&&r.clear&&r.wide<170,layout+' '+width+' '+JSON.stringify(r));
    if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+layout+width+'.png'});
    if(layout==='classic'&&width===390)assert.match(await page.evaluate(()=>benchItemNode({row:'r',name:'a loose rock',slot:'weapon',rarity:'common',cond:20,condWord:'battered'},'pack').querySelector('.nm').textContent),/^a loose rock · weapon \[common\] \u2014 battered$/,'the free rock reads like every other piece');
    if(width===390){await new Promise(r=>setTimeout(r,6200));assert.equal(await page.evaluate(()=>/Repair:/.test(document.querySelector('#bench').textContent)),false,'and it goes again when not confirmed, '+layout);}
  }
  await page.evaluate(()=>closeBench());
  // the kind, the rarity in words and the seal, in all three windows and both layouts
  {
    const g={row:'s1',id:'s1',itemId:'m',name:'a horn-plated cap of the long northern watch',slot:'helm',rarity:'rare',stat:'2 armor',cond:20,condWord:'nearly broken',sealed:true,serial:857,cost:9,scrap:1,description:'A cap.'};
    for(const layout of ['compact','classic']){
      await page.evaluate(({b,g,layout})=>{closeForge();closeTrade();closeBench();modalLayout=layout;syncModalLayout();renderBench({...b,atGate:true,inGatehouse:true,loadouts:[],pack:[g,{...g,row:'s2',sealed:false,serial:null}]})},{b:bench,g,layout});
      if(layout==='compact'){
        for(const width of [935,390]){await page.setViewport({width,height:654});
          const r=await page.$$eval('#bpack .mud-row',rows=>rows.map(r=>{const m=r.querySelector('.mud-seal'),b=r.getBoundingClientRect(),q=m&&m.getBoundingClientRect(),n=r.querySelector('.nm').getBoundingClientRect(),st=r.querySelector('.mud-state').getBoundingClientRect();return [!!m,!m||(q.width>6&&q.left>=n.right-1&&q.right<=st.left+1&&q.top>=b.top&&q.bottom<=b.bottom),/sealed/.test(r.getAttribute('aria-label')),/sealed/.test(r.querySelector('.mud-state').textContent)]}));
          assert.deepEqual(r,[[true,true,true,false],[false,true,false,false]],'a small seal on the sealed one only, clear of the rest, at '+width);}
        // a long list scrolls; its rows are never squeezed under their own words (a lantern's fat, wear and light)
        await page.setViewport({width:935,height:654});
        await page.evaluate(({b,g})=>renderBench({...b,atGate:true,inGatehouse:true,loadouts:[],pack:Array.from({length:30},(_,i)=>({...g,row:'l'+i,sealed:false,well:'fat 2/3',lit:true}))}),{b:bench,g});
        assert.equal(await page.$$eval('#bpack .mud-row',rows=>rows.filter(r=>{const q=document.createRange();q.selectNodeContents(r.querySelector('.mud-state'));const x=q.getBoundingClientRect(),b=r.getBoundingClientRect();return x.top<b.top||x.bottom>b.bottom}).length),0,'no row runs over the next');
        await page.evaluate(({b,g})=>renderBench({...b,atGate:true,inGatehouse:true,loadouts:[],pack:[g]}),{b:bench,g});
        await page.setViewport({width:1280,height:800});await page.click('#bpack .mud-row');
      }
      const at=layout==='compact'?'.mud-reader .nm':null;
      const text=(id,col)=>page.$eval(at?'#'+id+' '+at:'#'+col+' .nm',e=>e.textContent+' '+(e.querySelector('.mud-seal')?.getAttribute('aria-label')||'')); // classic's mint number rides its stamp
      assert.match(await text('bench','bpack'),/ · \w+ \[rare\][^]*#857/,'the pack, '+layout);
      await page.evaluate(g=>{closeBench();renderTrade({stock:[g],goods:{pack:[]},want:null});sent=[]},g);
      if(at){assert.match(await page.$eval('#tstock .mud-row .nm',e=>e.textContent),/ · \w+$/,'the keeper\'s row says the kind');await page.click('#tstock .mud-row')}
      assert.match(await text('trade','tstock'),/ · \w+ \[rare\]/,'the keeper, '+layout);
      await page.evaluate(()=>[...document.querySelectorAll('#trade button')].find(b=>b.textContent==='Look').click());
      assert.deepEqual(await page.evaluate(()=>{const f=sent.filter(f=>f.t==='inspect').at(-1);return [f.source,f.row]}),['stock','s1'],'his Look asks for what it does');
      assert.equal(await page.$eval('#trade .mud-description',e=>getComputedStyle(e).whiteSpace),'pre-wrap','and each trait keeps its line');
      // two that fetch the same: each says what it is, and the one pressed is the one sent
      await page.evaluate(g=>{closeTrade();tradeOfferAt=0;renderTrade({stock:[],goods:{pack:[{...g,row:'h1',w:5,mark:2,n:1},{...g,row:'h2',w:5,mark:2,n:1,tag:'battered, mint #857'}]},want:{items:[g],cost:9,paid:0}});listViews.trade.selected='tgoods';refreshListView('trade');sent=[]},g);
      assert.deepEqual(await page.$$eval('#tgoods .trow',r=>r.map(x=>/battered, mint #857/.test(x.textContent))),[false,true],'told apart, '+layout);
      if(at){assert.ok(await page.$$eval('#tgoods .mud-row',r=>r.every(x=>x.scrollHeight<=x.clientHeight+1)),'the row grows for it');await page.evaluate(()=>document.querySelectorAll('#tgoods .mud-row')[1].click())}
      await page.evaluate(()=>[...document.querySelectorAll(modalLayout==='compact'?'#trade .mud-reader button.toffer':'#tgoods button.toffer')].at(-1).click());
      assert.deepEqual(await page.evaluate(()=>{const f=sent.at(-1);return [f.action,f.copy]}),['offer','h2'],'the copy pressed, '+layout);
      await page.evaluate(g=>{closeTrade();renderForge({scrap:9,recipes:[g],read:[{...g,where:'pack',cond:'worn'}]})},g);
      if(at)await page.click('#frecipes .mud-row');
      assert.match(await text('forge','frecipes'),/ · \w+.* \[rare\]/,'the slate, '+layout);
      if(at)await page.evaluate(()=>{listViews.forge.selected='fread';refreshListView('forge');document.querySelector('#fread .mud-row').click()});
      assert.match(await page.$eval(at?'#forge .mud-reader':'#fread',e=>e.textContent),/rare[^]*sealed #857/,'the reading, '+layout);
      // the forge offers a spare beside the mend: two taps, and it names the piece (2026-12-26)
      await page.evaluate(()=>{fopen='41';renderForge({scrap:9,recipes:[],read:[{id:41,name:'a marrow crown',where:'pack',rarity:'epic',cond:'battered',mend:'3 iron',mendable:true,spare:'spare (failing, mint #12)'}]});sent=[]});
      if(at)await page.evaluate(()=>{listViews.forge.selected='fread';refreshListView('forge');document.querySelector('#fread .mud-row').click()});
      const tapSpare=()=>page.evaluate(s=>{const b=[...document.querySelectorAll(s+' button')].filter(x=>(x.ariaLabel||x.textContent).startsWith('use spare'));if(b.length!==1)throw Error('spare buttons: '+b.length);b[0].click();return {sent:sent.slice(),wide:b[0].getBoundingClientRect().right-innerWidth}},at?'#forge .mud-reader':'#fread');
      const first=await tapSpare();assert.equal(first.sent.length,0,'one tap only asks, '+layout);assert(first.wide<=0,'and it fits, '+layout);
      const f2=(await tapSpare()).sent.at(-1);assert.deepEqual([f2.action,String(f2.row)],['spare','41'],'the second tap uses it, '+layout);
      // ...and the mend asks the same way
      const tapMend=()=>page.evaluate(s=>{sent=[];const b=[...document.querySelectorAll(s+' button')].find(x=>(x.ariaLabel||x.textContent).startsWith('mend'));b.disabled=false;b.click();return {n:sent.length,says:b.textContent,last:sent.at(-1)}},at?'#forge .mud-reader':'#fread');
      const m1=await tapMend();assert.equal(m1.n,0,'one tap does not mend, '+layout);assert.match(m1.says,/sure\?/);assert.equal((await tapMend()).last.action,'mend','the second does, '+layout);
    }
    await page.evaluate(()=>closeForge());
    // the top of the pack window is drawn alike in both layouts
    const tops={};
    for(const layout of ['compact','classic']){
      await page.evaluate(({b,layout})=>{modalLayout=layout;syncModalLayout();renderBench({...b,atGate:true,inGatehouse:true,loadouts:[]})},{b:bench,layout});
      tops[layout]=await page.evaluate(()=>['#bgear','#bclose','#bench .loadout-opener','#bench .list-tools input[type=search]'].map(q=>{const e=document.querySelector(q),c=getComputedStyle(e),r=e.getBoundingClientRect();return [q,c.fontSize,c.color,c.borderTopWidth,c.borderTopColor,c.borderTopLeftRadius,/loadout/.test(q)?0:Math.round(r.height),/search|loadout/.test(q)?0:Math.round(r.width)]}));
    }
    tops.compact[2][4]=tops.classic[2][4]=''; // no border, so no colour to it
    assert.deepEqual(tops.classic,tops.compact,'Stats, Close, Loadouts and the search box match');
    // ...and the rest of the window wears compact's look: the title and a row's name
    const look={};
    const css=(q)=>page.evaluate(q=>{const e=document.querySelector(q),c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.color,c.letterSpacing,c.textTransform,c.paddingTop,c.paddingLeft,c.borderTopLeftRadius,c.minHeight]},q);
    for(const layout of ['compact','classic']){
      await page.evaluate(({b,layout})=>{modalLayout=layout;syncModalLayout();renderBench({...b,atGate:true,inGatehouse:true,loadouts:[]})},{b:bench,layout});
      look[layout]={title:await css('#btitle'),name:(await css('#bpack .bitem .nm')).slice(0,4)};
    }
    assert.deepEqual(look.classic,look.compact,'classic wears compact\'s title and rows');
    // ...and every window is as wide in both layouts on a computer
    const wide={};
    for(const layout of ['compact','classic']){
      wide[layout]=await page.evaluate(({b,layout})=>{modalLayout=layout;syncModalLayout();const w=[];
        renderForge({scrap:9,recipes:b.pack,read:[]});w.push(document.querySelector('#forge .bbox').getBoundingClientRect().width);closeForge();
        renderBounty({jobs:[]});w.push(document.querySelector('#bounty .bbox').getBoundingClientRect().width);closeBounty();
        renderTrade({stock:b.pack,goods:{pack:[]},want:null});w.push(document.querySelector('#trade .bbox').getBoundingClientRect().width);closeTrade();
        return w.map(Math.round)},{b:bench,layout});
    }
    assert.deepEqual(wide.classic,wide.compact,'forge, job board and hatch are as wide in classic as in compact (the pack keeps its wider classic window)');
    // classic has room to breathe: buttons and rows stand apart, the pack is wider (2026-12-26)
    await page.evaluate(b=>{modalLayout='classic';syncModalLayout();renderBench({...b,atGate:true,inGatehouse:true,loadouts:[]})},bench);
    const air=await page.evaluate(()=>{const g=(q,k)=>parseFloat(getComputedStyle(document.querySelector(q))[k]);return [g('#bpack .bitem','paddingTop'),g('#bpack .bitem','rowGap'),g('#bpack .acts','columnGap'),document.querySelector('#bench .bbox').getBoundingClientRect().width]});
    assert(air[0]>=14&&air[1]>=10&&air[2]>=8&&air[3]>920,'classic is not squished: '+air);
    await page.evaluate(()=>closeBench());
  }
  // the trade window: each copy its own row, and the one pressed is the one sent
  const deal={partner:'Ally',pack:[{row:'s1',itemId:'sword',name:'a sword',tag:'sound',stat:'8 dmg, 2 kg',slot:'weapon',pool:'',n:1},{row:'s2',itemId:'sword',name:'a sword',tag:'battered, mint #4',stat:'8 dmg, 2 kg',slot:'weapon',pool:'',n:1},{row:'f1',itemId:'fish',name:'a fish',tag:'',pool:'lockbox',n:3}],yourOffer:[],theirOffer:[{itemId:'cap',name:'a cap',tag:'failing',stat:'1 armor'}]};
  const layout=()=>page.evaluate(()=>document.getElementById('modallayoutbtn').click());
  const was=await page.evaluate(()=>modalLayout);if(was==='classic')await layout();
  await page.evaluate(d=>{closeBench();renderSwap(d)},deal);
  // compact: one-line rows under tabs, the picked one read below with its button
  const seen=()=>page.evaluate(()=>({tabs:[...document.querySelectorAll('#swap .list-sections button')].map(b=>b.textContent+(b.classList.contains('fresh')?'!':'')),cols:[...document.querySelectorAll('#swap .bcol')].filter(c=>getComputedStyle(c).display!=='none').map(c=>c.id),reader:document.querySelector('#swap .mud-reader').textContent,shake:!!document.querySelector('#swconfirm button').getClientRects().length}));
  let now=await seen();
  assert.deepEqual(now.tabs,['Your goods','Your offer',"Ally's offer 1!"],'the counts, and what changed on the other side lights its tab');
  assert.deepEqual(now.cols,['swpack']);assert(now.shake,'the handshake stays in sight');
  await page.$$eval('#swpack .mud-row',els=>els[1].click());
  now=await seen();assert.match(now.reader,/a sword[^]*\[battered, mint #4\][^]*8 dmg[^]*Look[^]*offer/,'its wear, seal, stats, Look and offer');
  await page.$$eval('#swap .mud-reader button',els=>els.find(b=>b.textContent==='Look').click());
  assert.deepEqual(await page.evaluate(()=>[sent.at(-1).t,sent.at(-1).source,sent.at(-1).row]),['inspect','pack','s2'],'Look reads the copy pressed');
  // what is being read stays open when the other side changes something (2026-12-24)
  await page.evaluate(()=>inspectTold({req:sent.at(-1).req,text:'A plain blade, much used.'}));
  await page.evaluate(d=>renderSwap(d),deal);
  assert.deepEqual(await page.$eval('#swap .mud-reader',e=>[e.querySelector('.mud-description').hidden,e.querySelector('.mud-description').textContent,e.querySelector('.acts button').textContent]),[false,'A plain blade, much used.','Hide description']);
  // the search is for your own goods: it never hides what is on the table
  const find=v=>page.$eval('#swap input[type=search]',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v);
  await find('zzz');assert.equal(await page.$$eval('#swpack .mud-row',e=>e.filter(r=>r.offsetHeight).length),0);
  await page.$eval('#swap [aria-controls=swtheirs]',e=>e.click());
  assert.deepEqual(await page.evaluate(()=>[[...document.querySelectorAll('#swtheirs .mud-row')].filter(r=>r.offsetHeight).length,document.querySelector('#swap .list-tools').offsetHeight,document.querySelector('#swap [aria-controls=swtheirs]').textContent]),[1,0,"Ally's offer 1"]);
  await page.$eval('#swap [aria-controls=swpack]',e=>e.click());await find('');
  await page.evaluate(()=>{dealTheirs='[]';refreshListView('swap')}); // unlooked-at again, for the checks below
  await page.$$eval('#swpack .mud-row',els=>els[1].click());
  await page.$$eval('#swap .mud-reader button',els=>els.find(b=>b.textContent==='offer').click());
  assert.deepEqual(await page.evaluate(()=>[sent.at(-1).action,sent.at(-1).row]),['offer','s2'],'the second copy is offered');
  // a stack stays picked while it is laid down one at a time, though its next copy has another row
  await page.$$eval('#swpack .mud-row',els=>els[2].click());
  await page.evaluate(d=>renderSwap(d),{...deal,pack:[deal.pack[0],deal.pack[1],{...deal.pack[2],row:'f2',n:2}],yourOffer:[{row:'f1',itemId:'fish',name:'a fish',tag:'',pool:'lockbox'}]});
  await page.$$eval('#swap .mud-reader button',els=>els.find(b=>b.textContent==='offer').click());
  assert.deepEqual(await page.evaluate(()=>[sent.at(-1).row,sent.at(-1).pool]),['f2','lockbox'],'the next of the stack');
  await page.$eval('#swap [aria-controls=swmine]',e=>e.click());await page.$$eval('#swmine .mud-row',els=>els[0].click());
  await page.$$eval('#swap .mud-reader button',els=>els.find(b=>b.textContent==='take back').click());
  assert.deepEqual(await page.evaluate(()=>[sent.at(-1).action,sent.at(-1).row]),['unoffer','f1']);
  await page.$eval('#swap [aria-controls=swtheirs]',e=>e.click());now=await seen();assert.equal(now.tabs[2],"Ally's offer 1",'looked at, the light goes out');
  await page.$$eval('#swtheirs .mud-row',els=>els[0].click());assert.equal(await page.$$eval('#swap .mud-reader button',e=>e.length),0,'nothing of theirs is read or taken from here');
  await page.$eval('#swap [aria-controls=swpack]',e=>e.click());
  await page.evaluate(d=>renderSwap(d),{...deal,theirOffer:[{itemId:'cap',name:'a cap',tag:'nearly broken'}]});
  assert.equal((await seen()).tabs[2],"Ally's offer 1!",'a worse copy laid in its place, the same count, still shows');
  // classic: the three columns as they were
  await layout();
  assert.match(await page.$eval('#swap',e=>e.textContent),/a sword[^]*\[sound\][^]*a sword[^]*\[battered, mint #4\][^]*a cap \[nearly broken\]/,'wear and seal on both sides');
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('#swap .bcol,#swap .list-tools,#swap .list-sections,#swap .mud-reader')].filter(c=>getComputedStyle(c).display!=='none').map(c=>c.id).join()),'swpack,swmine,swtheirs','no tabs, search or reader');
  await page.$$eval('#swap .trow button',els=>els[1].click());
  assert.deepEqual(await page.evaluate(()=>[sent.at(-1).action,sent.at(-1).row]),['offer','s2'],'the second copy is offered in classic');
  if(was!=='classic')await layout();
  await page.evaluate(()=>closeSwap());
  // T14 the forge row asks for the recipe, not the piece you own
  await page.evaluate(s=>{closeBench();renderForge({scrap:9,recipes:[{...s[0],description:'A blade.'}],read:[]})},items.map(({row,rows,...r})=>r));
  await page.$$eval('#frecipes button',els=>els.find(b=>b.textContent==='Look').click());
  assert.deepEqual([(await asked()).source,(await asked()).row],['recipe','0'],'T14');
  await page.evaluate(s=>{closeForge();renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:s.pack.map(it=>({...it,description:'A real description.'}))});sent=[]},bench);
  await page.$eval('#bpack .acts button:nth-child(2)',e=>e.click());
  assert.equal(await page.evaluate(()=>sent.at(-1).action),'equip','classic uses the same equipment command');
  assert(await page.$eval('#bench .list-tools .loadout-opener',e=>e.getClientRects().length>0),'classic keeps loadouts accessible');
  // classic's pack rows: the gold seal by a sealed name, the stats folded until Look
  await page.evaluate(s=>{closeBench();renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:[{...s.pack[0],sealed:true,serial:775,description:'A real description.'}]})},bench);
  const folded=await page.evaluate(()=>{const r=document.querySelector('#bpack .bitem');return {seal:!!r.querySelector('.nm .mud-seal'),inline:r.querySelectorAll('.nm .tag').length,shown:!r.querySelector('.mud-stats').hidden}});
  assert.deepEqual(folded,{seal:true,inline:0,shown:false},'classic: the seal shows and the stats are folded');
  await page.$$eval('#bpack .bitem .acts button',els=>els.find(b=>b.textContent==='Look').click());
  assert.equal(await page.$eval('#bpack .mud-stats',e=>!e.hidden&&/8 dmg/.test(e.textContent)),true,'classic: Look opens the stats');
  // SEARCH FINDS WHAT A ROW FOLDS, AND THE SEAL SHOWS ONCE (2026-12-09), in both layouts:
  // a folded stat and the mint number still find the piece before Look is pressed, the
  // seal is one gold stamp carrying its number, and Look asks for the exact row, opens and closes.
  for(const layout of ['compact','classic']){
    const sword={...bench.pack[0],row:'sw',rows:['sw'],name:'a test sword',sealed:true,serial:775,description:'A sword.'};
    const cloak={...bench.pack[1],row:'cl',rows:['cl'],name:'a wool cloak',slot:'cloak',stat:'1 armor',description:'A cloak.'};
    await page.evaluate(({b,pack,layout})=>{closeBench();modalLayout=layout;syncModalLayout();sent=[];renderBench({...b,atGate:true,inGatehouse:true,loadouts:[],pack})},{b:bench,pack:[sword,cloak],layout});
    const rows=layout==='classic'?'#bpack .bitem':'#bpack .mud-row';
    const seen=async q=>{await page.$eval('#bench input[type=search]',(e,q)=>{e.value=q;e.dispatchEvent(new Event('input'))},q);return page.$$eval(rows,els=>els.filter(e=>!e.classList.contains('list-filtered')).map(e=>/test sword/.test(e.querySelector('.nm').textContent)))};
    assert.deepEqual(await seen('heavy'),[true],layout+': a folded stat finds the piece');
    assert.deepEqual(await seen('775'),[true],layout+': so does its mint number');
    assert.deepEqual(await seen('wool'),[false],layout+': and a name still finds only its own');
    assert.deepEqual(await seen(''),[true,false],layout+': an empty search shows all');
    const seal=await page.$eval(rows,e=>({stamps:e.querySelectorAll('.mud-seal').length,words:/sealed #/.test(e.innerText),label:(e.querySelector('.mud-seal').getAttribute('aria-label')||'')+' '+(e.getAttribute('aria-label')||'')+' '+e.querySelector('.mud-seal').title}));
    assert.deepEqual([seal.stamps,seal.words],[1,false],layout+': the seal shows once, as the stamp');
    assert.match(seal.label,/#775/,layout+': the stamp keeps the mint number');
    if(layout==='classic'){
      const look=async()=>page.$eval('#bpack .bitem .acts>button[aria-controls]',b=>b.click()); // its label turns once open
      await look();
      assert.deepEqual([(await asked()).source,(await asked()).row],['pack','sw'],'classic: Look asks for the exact row');
      assert.equal(await page.$eval('#bpack .bitem .mud-stats',e=>e.hidden),false,'classic: Look opens the stats');
      // THE READING COMES WHOLE (2026-12-09): no plain description swapped out a second later
      const desc=()=>page.$eval('#bpack .bitem .mud-description',e=>e.textContent);
      assert.equal(await desc(),'\u2026','classic: it waits for the reading, not the plain words');
      await page.evaluate(req=>inspectTold({req,text:'This copy, whole.'}),(await asked()).req);
      assert.equal(await desc(),'This copy, whole.','classic: the reading arrives whole');
      await look();
      assert.equal(await page.$eval('#bpack .bitem .mud-stats',e=>e.hidden),true,'classic: Look again folds them');
      await look();
      assert.equal(await desc(),'This copy, whole.','classic: opened again, the reading it has shows at once');
      await look();
    }else{
      await page.$eval(rows,e=>e.click());
      await page.$eval('#bench .mud-reader .acts button',e=>e.click());
      assert.deepEqual([(await asked()).source,(await asked()).row],['pack','sw'],'compact: Look asks for the exact row');
      assert.equal(await page.$eval('#bench .mud-reader .mud-description',e=>e.hidden),false,'compact: Look opens');
      await page.$eval('#bench .mud-reader .acts button',e=>e.click());
      assert.equal(await page.$eval('#bench .mud-reader .mud-description',e=>e.hidden),true,'compact: Look again closes');
    }
  }
  await page.evaluate(s=>{closeBench();renderBench({...s,atGate:true,inGatehouse:true,loadouts:[],pack:s.pack.map(it=>({...it,description:'A real description.'}))})},bench);
  const count=await page.evaluate(()=>sent.length);
  await page.$eval('#modallayoutbtn',e=>e.click());
  assert.equal(await page.evaluate(()=>sent.length),count,'layout change sends no gameplay commands');
  assert(await page.$eval('#bench',e=>e.classList.contains('open')),'switch keeps inventory open');
  assert(await page.$$eval('#bpack .mud-row',els=>els.length>0),'switch rebuilds compact rows');
  assert.equal(await page.evaluate(()=>document.body.dataset.modalLayout),'compact');
  assert.deepEqual(errors,[]);
  console.log('PASS classic desktop/mobile layouts, inline actions, descriptions/loadouts and live layout switching');
  // Every palette needs a real ornament mask: a missing mask paints the entire
  // panel in translucent gold instead of drawing just its border details.
  const palettes=Function('return ('+PAGE.slice(PAGE.indexOf('var THEMES = {')+13,PAGE.indexOf('\n};',PAGE.indexOf('var THEMES = {'))+2)+')')();
  const masksByTheme=new Map();
  for(const layout of ['compact','classic']) {
    for(const [theme,colors] of [...Object.entries(palettes),['custom',palettes.charcoal]]) {
      for(const design of [false,true]) {
        await page.evaluate(({layout,theme,colors,design,state})=>{
          if(modalLayout!==layout)document.getElementById('modallayoutbtn').click();
          Object.entries(colors).forEach(([key,value])=>document.documentElement.style.setProperty('--'+key,value));
          document.body.dataset.ornate=theme;document.body.dataset.atmosphere=design?theme:'';
          document.getElementById('room').textContent='The Gatehouse';
          renderBench({...state,atGate:true});
        },{layout,theme,colors,design,state:bench});
        const paint=await page.evaluate(()=>{
          const box=document.querySelector('#bench .bbox');
          return {mask:getComputedStyle(box,'::after').maskImage,roomMask:getComputedStyle(document.getElementById('roomframe'),'::before').maskImage,bg:getComputedStyle(box).backgroundColor};
        });
        assert(paint.mask.includes('data:image/svg+xml'),`${theme}/${layout}/design=${design}: missing panel ornament mask (${paint.mask})`);
        assert(paint.roomMask.includes('data:image/svg+xml'),`${theme}: missing room ornament mask`);
        masksByTheme.set(theme,paint.roomMask);
        if(theme==='charcoal')assert.equal(paint.bg,'rgb(24, 26, 29)','Charcoal keeps its dark panel with theme design enabled');
        if(process.env.MODAL_SCREENSHOTS&&theme==='charcoal'&&design)await page.screenshot({path:process.env.MODAL_SCREENSHOTS+'/charcoal-'+layout+'.png'});
      }
    }
  }
  assert.equal(new Set(masksByTheme.values()).size,masksByTheme.size,'every theme has a distinct ornament, including Charcoal');
  await page.evaluate(()=>{document.body.dataset.ornate='future-theme'});
  assert.match(await page.$eval('#bench .bbox',e=>getComputedStyle(e,'::after').maskImage),/gradient/,'unknown themes receive a transparent mask, never a solid overlay');
  await page.evaluate(()=>{document.body.dataset.ornate='';document.body.dataset.atmosphere=''});
  assert.equal(await page.$eval('#bench .bbox',e=>getComputedStyle(e,'::after').content),'none','ornaments can still be disabled');
  console.log('PASS all palette ornament masks, both layouts, theme design on/off, Charcoal background and safe unknown-theme fallback');

  // CLOSING THE MAP GIVES THE TYPING BACK (2026-11-14): on a computer the command line has the
  // cursor again after the map closes, by Escape or by its button, though the tap guard dropped it on open.
  await page.setViewport({width:1280,height:900,isMobile:false,hasTouch:false});
  for (const how of ['escape','button']) {
    const where = await page.evaluate(async (how)=>{
      const wait=()=>new Promise(r=>setTimeout(r,20));
      const map=document.getElementById('mapm');
      cmd.focus(); await wait();
      map.classList.add('open'); await wait();
      if (how==='escape') map.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      else map.classList.remove('open');
      map.classList.remove('open'); await wait();
      return document.activeElement && document.activeElement.id;
    }, how);
    assert.equal(where,'cmd',`closing the map by ${how} puts the cursor back in the command line`);
  }
  console.log('PASS closing the map on a computer gives the cursor back to the command line');


  // USING UP A SPARE (2026-12-26): offered out in the world as well as at a gate, asked
  // twice, sent for the one piece, and it fits a phone.
  {
    const p=await browser.newPage();await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await p.setContent(fixture);
    for(const atGate of [true,false]){
      const r=await p.evaluate((s,atGate)=>{renderBench({...s,atGate,loadouts:[]});listViews.bench.selected='bpack';refreshListView('bench');document.querySelector('#bpack .mud-row').click();sent.length=0;const b=[...document.querySelectorAll('#bench .mud-reader button')].find(x=>x.textContent.startsWith('use spare'));
        if(!b)return null;b.click();const first=sent.length,says=b.textContent,beside=(b.previousElementSibling||{}).textContent;b.click();return {first,says,beside,sent:sent.slice(),wide:b.getBoundingClientRect().right}},{...bench,open:true},atGate);
      assert(r,'the button is there, gate or no gate');if(atGate)assert.equal(r.beside,'repair','right beside repair');assert.equal(r.first,0,'one tap only asks');assert.match(r.says,/sure\?/);
      assert.equal(r.sent.length,1);assert.equal(r.sent[0].action,'spare');assert.deepEqual(r.sent[0].rows,['0']);assert(r.wide<=390,'and it fits');
    }
    for(const col of ['bpack','block'])for(const layout of ['compact','classic']){ // repair asks first too, in the pack and in the box
      const r=await p.evaluate((s,col,layout)=>{modalLayout=layout;syncModalLayout();renderBench({...s,atGate:true,loadouts:[]});listViews.bench.selected=col;refreshListView('bench');if(layout==='compact')document.querySelector('#'+col+' .mud-row').click();sent.length=0;
        const b=[...document.querySelectorAll(layout==='compact'?'#bench .mud-reader button':'#'+col+' button')].find(x=>x.textContent==='repair');b.click();const first=sent.length,says=b.textContent;b.click();return {first,says,act:(sent.at(-1)||{}).action,risky:!!b.closest('.risks')}},{...bench,open:true},col,layout);
      assert.deepEqual([r.first,r.act,r.risky],[0,'repair',false],col+' '+layout);assert.match(r.says,/sure\?/);
    }
    await p.close();console.log('PASS a spare is used up in two taps, at a gate or away from one');
  }
} finally {await browser.close();}
