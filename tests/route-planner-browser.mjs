// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-route-isolated-'));
const server=spawn('python3',['-m','http.server','18766','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 let port;for(let i=0;i<60;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});let id=0;const pending=new Map(),errors=[],requests=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});}
 async function ev(expression){const out=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
 async function waitFor(expr){for(let i=0;i<80;i++){let r;try{r=await ev(expr);}catch{}if(r)return r;await sleep(125);}throw Error('timeout: '+expr+'\n'+await ev('document.body.innerText.slice(0,3500)'));}
 const click=(name,n=0,scope='document')=>ev(`(()=>{const b=[...${scope}.querySelectorAll('button')].filter(b=>b.textContent.trim()===${JSON.stringify(name)}&&b.getClientRects().length); if(!b[${n}])throw Error('missing '+${JSON.stringify(name)});b[${n}].click();return true;})()`);
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Page.navigate',{url:'http://127.0.0.1:18766/'});await waitFor("document.body?.innerText.includes('新增家庭')");



 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate,manualReservation}=await import('./workspace-model.mjs?v=2.0.1126.137');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.137');const db=storeDB(await openDB()),date=taipeiDate();
  const visit={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};
  const out=[];
  for(let i=0;i<8;i++){const f=fresh();f.name='QA路線家庭'+(i+1);f.profile=i===6?{mapUrl:'https://maps.app.goo.gl/QAfake'}:{routeDestination:'23.48,'+(120.40+i*.01)};if(i<6)f.booking.segments=[JSON.stringify({a:date,b:date,visits:i===0?[{...visit,start:'09:00',end:'10:00'},visit]:[visit]})];if(i===6)f.lineReservations=[manualReservation('QA-unknown',[date],[])];const r={id:f.id,f,rev:1,syncedRev:0};await db.put('families',r);out.push(r.id);}
  return {ids:out,date};
 })()`);
 const before=await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.137');return JSON.stringify(await storeDB(await openDB()).all())})()`);
 const origin=await ev('performance.timeOrigin');await send('Page.reload');await waitFor(`performance.timeOrigin!==${origin} && document.body?.innerText.includes('QA路線家庭')`);
 await ev("document.querySelector('#dailyRoute').click()");await waitFor("!!document.querySelector('.route-dialog[open] .route-pin')");
 assert.ok(await ev("document.querySelector('.route-summary').textContent.includes('7 戶｜7 趟已確認、1 戶趟次待核對｜6 戶有座標、1 戶未定位')"));
 assert.equal(await ev("document.querySelectorAll('.route-stop').length"),6);
 await waitFor("document.querySelector('.route-map').dataset.outline==='chiayi'");
 assert.ok(await ev("document.querySelector('.route-map-source').textContent.includes('國土測繪中心')"));
 const orderBeforeZoom=await ev("[...document.querySelectorAll('.route-stop')].map(x=>x.dataset.routeStop)");
 const pinsBeforeZoom=await ev("[...document.querySelectorAll('.route-pin')].map(x=>x.style.left+','+x.style.top)");
 await click('路線放大',0,'document.querySelector(".route-dialog")');
 assert.notDeepEqual(await ev("[...document.querySelectorAll('.route-pin')].map(x=>x.style.left+','+x.style.top)"),pinsBeforeZoom);
 assert.deepEqual(await ev("[...document.querySelectorAll('.route-stop')].map(x=>x.dataset.routeStop)"),orderBeforeZoom);
 await click('嘉義市全景',0,'document.querySelector(".route-dialog")');
 assert.deepEqual(await ev("[...document.querySelectorAll('.route-pin')].map(x=>x.style.left+','+x.style.top)"),pinsBeforeZoom);
 assert.ok(await ev("document.querySelector('.route-unresolved').textContent.includes('QA路線家庭7')"));
 assert.ok(await ev("document.querySelector('.route-alert').textContent.includes('尚未納入抵達時段')"));
 assert.ok(await ev("document.querySelector('.route-stops').textContent.includes('09:00～10:00')"));
 assert.equal(await ev("document.querySelectorAll('.route-external a').length"),2);
 assert.ok(await ev("document.querySelector('.route-dialog').scrollWidth<=document.querySelector('.route-dialog').clientWidth+1"));
 assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"));
 await ev(`(()=>{const s=document.querySelector('[aria-label="指定起點"]');s.value='${seed.ids[0]}';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 assert.equal(await ev("document.querySelector('.route-stop').dataset.routeStop"),seed.ids[0]);
 await ev("document.querySelector('.route-stop-actions button[aria-label$=往後移]').click()");
 assert.equal(await ev("document.querySelectorAll('.route-stop')[1].dataset.routeStop"),seed.ids[0]);
 assert.ok(await ev("document.querySelector('.route-output').textContent.includes('手動順序')"));
 await waitFor("!!document.querySelector('.route-pin')");await ev("document.querySelector('.route-pin').click()");assert.ok(await ev("document.querySelector('.route-active').textContent.includes('QA路線家庭')"));
 await ev("document.querySelector('.route-selector').open=true");
 await ev(`document.querySelector('[data-route-family="${seed.ids[1]}"]').click()`);
 assert.equal(await ev("document.querySelectorAll('.route-stop').length"),5);
 await ev(`(()=>{const s=document.querySelector('[aria-label="手動加入家庭"]');s.value='${seed.ids[7]}';})()`);await click('加入',0,'document.querySelector(".route-dialog")');
 assert.equal(await ev("document.querySelectorAll('.route-stop').length"),6);assert.ok(await ev("document.querySelector('.route-stops').textContent.includes('手動加入（非當日已確認預約）')"));
 await click('›',0,'document.querySelector(".route-dialog")');
 assert.ok(await ev("document.querySelector('.route-summary').textContent.startsWith('0 戶')"));
 await click('今天',0,'document.querySelector(".route-dialog")');
 assert.equal(await ev("document.querySelectorAll('.route-stop').length"),6);
 assert.equal(await ev("document.querySelector('.route-date-bar input').value"),seed.date);
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:true});await sleep(300);
 assert.ok(await ev("document.querySelector('.route-dialog').scrollWidth<=document.querySelector('.route-dialog').clientWidth+1"));
 await click('關閉／取消',0,'document.querySelector(".route-dialog")');await waitFor("!document.querySelector('.route-dialog')");
 await ev("document.querySelector('#menuOpen').click()");await ev("document.querySelector('#menuRoute').click()");await waitFor("document.querySelector('.route-dialog[open]')");
 await click('關閉／取消',0,'document.querySelector(".route-dialog")');
 const after=await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.137');return JSON.stringify(await storeDB(await openDB()).all())})()`);
 assert.equal(before,after);assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>u.includes('google.com/maps')||u.includes('maps.app.goo.gl')).length,0);
 console.log('PASS: 390/360px mobile, date selection, six pins and incomplete seventh family, multiple visits, manual add/exclude, start, reordering, two Google Maps groups, no family data mutation or Google Maps requests');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
