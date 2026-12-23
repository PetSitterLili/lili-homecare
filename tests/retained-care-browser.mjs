// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-retained-isolated-'));
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 let port;for(let i=0;i<60;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});}
 async function ev(expression){const out=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
 async function waitFor(expr){for(let i=0;i<80;i++){let r;try{r=await ev(expr);}catch{}if(r)return r;await sleep(125);}throw Error('timeout: '+expr+'\n'+await ev('document.body.innerText.slice(0,3500)'));}
 const click=(name,n=0,scope='document')=>ev(`(()=>{const b=[...${scope}.querySelectorAll('button')].filter(b=>b.textContent.trim()===${JSON.stringify(name)}&&b.getClientRects().length); if(!b[${n}])throw Error('missing '+${JSON.stringify(name)});b[${n}].click();return true;})()`);
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Page.navigate',{url:'http://127.0.0.1:18765/'});await waitFor("document.body?.innerText.includes('新增家庭')");

 const fId=await ev(`(async()=>{const {fresh,noteSpecs,writeNoteRows,whiteboardSpec}=await import('./workspace-model.mjs?v=2.0.1126.135');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.135');const f=fresh();f.name='QA留存家庭';const g=f.groups.cat;g.pets=[{id:'pet-1',name:'QA貓',longHealthStatus:'健康寶寶'}];g.wash.spongePresence='有';g.wash.spongeLocation='洗手台';g.wash.soapPresence='有';g.wash.soapLocation='櫃子';g.health.status='觀察即可';const row=(id,text)=>({id,text,flag:false,temp:false,cycle:'',closed:false});for(const [o,k,t] of [[g.wash,'spongePlace',''],[g.wash,'soapPlace','原洗劑位置'],[g.health,'note',''],[g.pets[0],'health',''],[g.food.wet,'location',''],[g.play,'toys','']])writeNoteRows(noteSpecs(f).find(s=>s.obj===o&&s.key===k),[row(k,t)]);writeNoteRows(whiteboardSpec(f),[row('board','QA速記')]);await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return f.id;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA留存家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA留存家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA留存家庭')).click()");
 await waitFor("document.body.innerText.includes('預約安排')");await click('照護資料');
 const pet="[data-care-block=cat-pet-pet-1]",wash="[data-care-block=cat-wash]",wet="[data-care-block=cat-wet]",play="[data-care-block=cat-play]",health="[data-care-block=cat-health]";
 const has=(scope,text)=>ev(`document.querySelector(${JSON.stringify(scope)}).textContent.includes(${JSON.stringify(text)})`);
 await waitFor("!!document.querySelector('.pet-health-simple')");
 assert.ok(await has(pet,'用藥與保養品'));assert.ok(!await has(pet,'原有健康備註（待整理）'));
 assert.ok(!await has(wash,'原有菜瓜布備註（待整理）'));assert.ok(await has(wash,'原有洗碗精備註（待整理）'));assert.ok(await has(health,'觀察即可'));
 await ev("document.querySelector('[data-bookmark=醫療]').click()");await sleep(150);
 const top=await ev("document.querySelector('.pet-health-simple').getBoundingClientRect().top");assert.ok(top>=0&&top<180,'medical jump top='+top);
 await click('編輯',0,`document.querySelector('${pet}')`);assert.ok(await ev(`!!document.querySelector('${pet} textarea[aria-label="這次照護交代"]')`));await click('完成編輯',0,`document.querySelector('${pet}')`);
 await click('編輯',0,`document.querySelector('${wash}')`);
 // Clear the last old soap note with the real text-area handler, then finish editing.
 await ev(`(()=>{const el=document.querySelector('${wash} textarea[aria-label="原有辨識與位置"]');if(!el)throw Error('missing retained soap');el.closest('details').open=true;el.value='';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await click('完成編輯',0,`document.querySelector('${wash}')`);
 assert.ok(!await has(wash,'原有洗碗精備註（待整理）'));assert.ok(await has(wash,'櫃子'));
 await click('編輯',0,`document.querySelector('${wet}')`);assert.ok(!await has(wet,'舊版留存資料（待整理）'));assert.ok(await has(wet,'保養品與添加方式'));await click('完成編輯',0,`document.querySelector('${wet}')`);
 await click('編輯',0,`document.querySelector('${play}')`);assert.ok(!await has(play,'既有玩具位置（未配對，保留原文）'));await click('完成編輯',0,`document.querySelector('${play}')`);
 await ev(`document.querySelector('${health}').closest('details').open=true`);
 await click('編輯',0,`document.querySelector('${health}')`);
 await ev(`(()=>{const input=document.querySelector('${health} select');input.value='';input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await click('完成編輯',0,`document.querySelector('${health}')`);
 assert.ok(!await ev(`!!document.querySelector('${health}')`));
 await sleep(1500);
 const saved=await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.135');return (await storeDB(await openDB()).all()).find(x=>x.id==='${fId}').f})()`);
 assert.equal(saved.groups.cat.wash.soapLocation,'櫃子');assert.equal(saved.groups.cat.wash.soapPlace,'');assert.equal(saved.groups.cat.health.status,'');assert.equal(saved.quickNotes,'QA速記');
 assert.ok(await ev("!!document.querySelector('.wb-host') && !!document.querySelector('[data-bookmark=醫療]')"));
 assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'));
 assert.deepEqual(errors,[]);console.log('PASS: synthetic actual mobile CRM, medical anchor, wash editing/clearing, empty food and play, shared health status, saved data, whiteboard/bookmarks, no network');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
