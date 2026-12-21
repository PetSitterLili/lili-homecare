// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-128-isolated-'));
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
 await send('Page.navigate',{url:'http://127.0.0.1:18765/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 await ev(`(async()=>{const {fresh,manualReservation,reservationSegments}=await import('./workspace-model.mjs?v=2.0.1126.128');const {quoteKey}=await import('./quote.mjs?v=2.0.1126.128');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.128');
 const f=fresh();f.name='QA多週期來源家庭';f.groups.cat.pets=[{name:'QA貓'}];const visits=[{period:'早上',service:'陪伴專案',minutes:'30',start:'08:00',end:'10:00',note:''},{period:'晚上',service:'陪伴專案',minutes:'30',start:'17:00',end:'19:00',note:''}];
 const source=(id,dates,vs=visits)=>{const r=manualReservation(id,dates,vs);r.source={file:'QA LINE',records:[1],messageDates:['2026-12-01']};r.notes='QA 兩個獨立週期';return r};
 const june=source('june',['2027-06-05','2027-06-06','2027-06-07','2027-06-08']),oct=source('oct',['2027-10-21','2027-10-22','2027-10-23']),extra=source('extra',['2027-12-01']),incomplete=source('incomplete',['2027-11-01'],[{...visits[0],minutes:''}]);
 june.state='adopted';f.booking.segments=reservationSegments(june,f.groups).map(s=>JSON.stringify(s));f.lineReservations=[june,oct,extra,incomplete];f.booking.quote=JSON.stringify({key:quoteKey(f),date:'2026-12-01T00:00:00Z',km:8,travel:100,adjust:0,rows:[{k:'陪伴專案|30',label:'30 分鐘陪伴專案',n:8,min:30,fee:400,unit:500}],holidays:[],exclude:false,total:4000});await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return true;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA多週期來源家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA多週期來源家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA多週期來源家庭')).click()");await waitFor("document.body.innerText.includes('目前預約共計 8 趟')");
 const card=date=>`([...document.querySelectorAll('details')].find(e=>e.querySelector(':scope>summary')?.textContent.startsWith('${date}')))`;
 const oct=card('2027-10-21'),extra=card('2027-12-01'),incomplete=card('2027-11-01');
 assert(await ev(oct+".innerText.includes('採用為正式預約')"));assert(await ev(incomplete+".innerText.includes('服務分鐘待確認')"));assert(!await ev(incomplete+".innerText.includes('採用為正式預約')"));
 await click('編輯預約・保存目前資料',0,oct);await waitFor("document.querySelector('dialog[open]')?.innerText.includes('已選 3 天')");
 await click('保存目前資料（可未填完）',0,"document.querySelector('dialog[open]')");await waitFor("document.body.innerText.includes('目前預約共計 14 趟')");
 assert(await ev(oct+".querySelector('summary').textContent.includes('已採用')"));assert(await ev("document.body.innerText.includes('已確認本期費用 NT$4,000')"));assert(await ev("document.body.innerText.includes('2027/10/21～2027/10/23')"));
 await click('採用為正式預約',0,extra);await waitFor("document.body.innerText.includes('目前預約共計 16 趟')");assert(await ev(extra+".querySelector('summary').textContent.includes('已採用')"));
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});await sleep(150);assert(await ev("document.documentElement.scrollWidth<=innerWidth"));
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA多週期來源家庭')");await ev("(()=>{if(!document.body.innerText.includes('預約安排'))([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA多週期來源家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA多週期來源家庭')).click();})()");await waitFor("document.body.innerText.includes('目前預約共計 16 趟')");
 const saved=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.128');return (await storeDB(await openDB()).all())[0].f;})()");
 assert.equal(JSON.parse(saved.booking.quote).total,4000);assert.equal(saved.booking.segments.length,3);assert.deepEqual(saved.lineReservations.map(r=>r.state),['adopted','adopted','adopted','confirmed']);assert.equal(saved.lineReservations[1].originalDays.length,3);assert.deepEqual(errors,[]);
 console.log('PASS: June 8 trips + October 6 trips via same edit/save path; existing quote retained; direct adoption works; incomplete reason, refresh, narrow mobile and no JS errors');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
