// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-124-isolated-'));
const server=spawn('python3',['-m','http.server','18764','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Page.navigate',{url:'http://127.0.0.1:18764/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 await ev(`(async()=>{const {fresh,blanks,noteSpecs,writeNoteRows,manualReservation}=await import('./workspace-model.mjs?v=2.0.1126.124');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.124');const f=fresh();f.name='QA跳轉家庭';f.groups.cat.pets=[{id:'cat1',name:'同名',longHealthStatus:'健康寶寶'},{id:'cat2',name:'同名',longHealthStatus:'健康寶寶'}];f.groups.dog=blanks();f.groups.dog.pets=[{id:'dog1',name:'同名',longHealthStatus:'健康寶寶'}];f.lineReservations=[manualReservation('pending-qa',['2027-01-02'],[])];const stale=(id,text)=>({id,text,flag:false,temp:true,cycle:'legacy:previous',closed:false});const add=(obj,key,rows)=>writeNoteRows(noteSpecs(f).find(s=>s.obj===obj&&s.key===key),rows);add(f.groups.cat.health,'note',[stale('old-a','QA生活備註'),stale('old-b','QA生活備註')]);add(f.groups.dog.pets[0],'currentTreatment',[stale('dog-old','QA觀察')]);add(f.groups.cat.toilet,'waste',[stale('waste-old','QA垃圾備註')]);add(f.contact,'guide',[stale('guide-old','QA位置指引')]);await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return f.id;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA跳轉家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA跳轉家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA跳轉家庭')).click()");
 await waitFor("document.body.innerText.includes('預約安排')");await click('照護資料');
 const openPending=async()=>{await waitFor("!!document.querySelector('#careVisitFocus')");await ev("(()=>{const d=document.querySelector('#careVisitFocus details');if(!d.open)d.querySelector('summary').click();return true;})()");};
 const jump=async (s,n=0)=>{await openPending();await ev(`(()=>{const a=[...document.querySelectorAll('#careVisitFocus .warning-jump')].filter(e=>e.textContent.includes(${JSON.stringify(s)}));if(!a[${n}])throw Error('Missing warning '+${JSON.stringify(s)});a[${n}].click();return true;})()`);await waitFor("!!document.querySelector('.warning-destination')");return ev(`(()=>{const d=document.querySelector('.warning-destination'),r=d.getBoundingClientRect();return {block:d.closest('[data-care-block]')?.dataset.careBlock||d.closest('[data-warning-anchor]')?.dataset.warningAnchor,field:d.closest('[data-warning-field]')?.dataset.warningField,row:d.dataset.warningRow,open:!d.closest('details:not([open])'),top:r.top,bottom:r.bottom,height:innerHeight,focus:document.activeElement.tagName};})()`);};
 function visible(r){assert(r.open);assert(r.top<r.height&&r.bottom>25);assert.notEqual(r.focus,'TEXTAREA');assert.notEqual(r.focus,'INPUT');}
 let r=await jump('QA生活備註',1);assert.equal(r.block,'cat-health');assert.equal(r.field,'note');assert.equal(r.row,'old-b');visible(r);console.log('exact duplicate-text row in collapsed shared medical section');
 r=await jump('同名：本期健康照護待確認',1);assert.equal(r.block,'cat-pet-cat2');assert.equal(r.field,'currentHealth');visible(r);console.log('correct second pet, same name');
 r=await jump('QA觀察');assert.equal(r.block,'dog-pet-dog1');assert.equal(r.row,'dog-old');visible(r);console.log('cross-species individual medical row');
 r=await jump('QA垃圾備註');assert.equal(r.block,'cat-waste');assert.equal(r.row,'waste-old');visible(r);
 r=await jump('QA位置指引');assert.equal(r.block,'booking');assert.equal(r.row,'guide-old');visible(r);console.log('cross-page contact note');
 await click('照護資料');r=await jump('家長聯絡電話尚未填寫');assert.equal(r.block,'booking');assert.equal(r.field,'phone');visible(r);
 await click('照護資料');r=await jump('LINE預約日期已保留');assert.equal(r.block,'reservation-source');visible(r);
 await click('照護資料');await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});r=await jump('QA生活備註',0);assert.equal(r.row,'old-a');visible(r);assert(await ev('document.documentElement.scrollWidth <= innerWidth'));
 const data=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.124');return (await storeDB(await openDB()).all())[0]})()");assert.equal(data.rev,1);assert.equal(data.f.groups.cat.health.note,'QA生活備註\nQA生活備註');assert.deepEqual(errors,[]);console.log('PASS: exact rows, pet/species/page selection, collapsed sections, small mobile, unchanged data, no JS exceptions');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
