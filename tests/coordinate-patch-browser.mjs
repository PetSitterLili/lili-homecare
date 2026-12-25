// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-coordinate-isolated-'));
const server=spawn('python3',['-m','http.server','18767','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Page.navigate',{url:'http://127.0.0.1:18767/'});await waitFor("document.body?.innerText.includes('新增家庭')");




 const seed=await ev(`(async()=>{
 const {fresh}=await import('./workspace-model.mjs?v=2.0.1126.138');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.138');const db=storeDB(await openDB());
 const a=fresh(),b=fresh();a.name='QA座標家庭A';b.name='QA座標家庭B';a.profile={mapUrl:'https://maps.app.goo.gl/QAfakeA',routeDestination:''};b.profile={mapUrl:'https://maps.app.goo.gl/QAfakeB',routeDestination:'23.4,120.4'};await db.put('families',{id:a.id,f:a,rev:1,syncedRev:0});await db.put('families',{id:b.id,f:b,rev:1,syncedRev:0});return {a:a.id,b:b.id};})()`);
 const before=await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.138');return JSON.stringify(await storeDB(await openDB()).all());})()`);
 const origin=await ev('performance.timeOrigin');await send('Page.reload');await waitFor(`performance.timeOrigin!==${origin} && document.body?.innerText.includes('QA座標家庭A')`);
 await ev("document.querySelector('#dailyRoute').click()");
 await ev(`(async()=>{const {routeMapHash}=await import('./route-planner.mjs?v=2.0.1126.138');const rows=[{familyId:'${seed.a}',mapHash:await routeMapHash('https://maps.app.goo.gl/QAfakeA'),coordinate:'23.4801,120.4501',method:'resolved_selected_pin'},{familyId:'${seed.b}',mapHash:await routeMapHash('https://maps.app.goo.gl/QAfakeB'),coordinate:'23.4802,120.4502',method:'resolved_selected_pin'}];window.QApatch={format:'lili-route-coordinate-patch',version:1,rows};const input=document.querySelector('[aria-label="座標回填檔"]'),dt=new DataTransfer();dt.items.add(new File([JSON.stringify(window.QApatch)],'qa.json',{type:'application/json'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await waitFor("!!document.querySelector('dialog[open] .coordinate-preview')");
 assert.ok(await ev("document.querySelector('.coordinate-preview').textContent.includes('可補 1 戶｜略過 1 戶')"));
 assert.ok(await ev("document.querySelector('.coordinate-preview').textContent.includes('已存在精準定位，不覆蓋')"));
 await click('確認回填 1 戶',0,'document.querySelector(".coordinate-preview")');
 await waitFor("document.querySelector('#toast').textContent.includes('尚未全域同步')");
 assert.equal(await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.138');return JSON.stringify(await storeDB(await openDB()).all());})()`),before);
 await click('關閉／取消',0,'document.querySelector("dialog:has(.coordinate-preview)")');
 await waitFor("!document.querySelector('dialog[open] .coordinate-preview')");
 // Exercise the same atomic local transaction with synthetic records, without Drive.
 const atomic=await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.138');const {inspectCoordinatePatch,coordinateUpdate}=await import('./route-planner.mjs?v=2.0.1126.138');const db=storeDB(await openDB()),records=await db.all(),plan=await inspectCoordinatePatch(window.QApatch,records);const a=records.find(r=>r.id===plan.accepted[0].id),b=records.find(r=>r.id==='${seed.b}'),next=coordinateUpdate(a,plan.accepted[0]);const stale=structuredClone(b);stale.rev++;const fail=await db.replaceBatchUnchanged([{previous:a,next},{previous:stale,next:stale}]);const untouched=JSON.stringify(await db.all())===JSON.stringify(records);const applied=await db.replaceBatchUnchanged([{previous:a,next}]);const stored=await db.get('families',a.id);const protectedB=JSON.stringify(await db.get('families',b.id))===JSON.stringify(b);return {fail,untouched,applied,coordinate:stored.f.profile.routeDestination,protectedB};})()`);
 assert.deepEqual(atomic,{fail:false,untouched:true,applied:true,coordinate:'23.4801,120.4501',protectedB:true});
 assert.deepEqual(errors,[]);assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"));
 console.log('PASS: isolated mobile preview, skip existing coordinate, offline apply blocked, entire batch abort on conflicting revision, successful synthetic atomic save; no formal Drive');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
