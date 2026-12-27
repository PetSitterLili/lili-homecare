// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-123-isolated-'));
const server=spawn('python3',['-m','http.server','18763','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Page.addScriptToEvaluateOnNewDocument',{source:"(()=>{const Native=Date,fixed=Native.parse('2026-12-22T04:00:00Z');window.Date=class extends Native{constructor(...args){super(...(args.length?args:[fixed]));}static now(){return fixed;}};})()"});
 await send('Page.navigate',{url:'http://127.0.0.1:18763/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 await ev(`(async()=>{const {fresh,manualReservation}=await import('./workspace-model.mjs?v=2.0.1126.123');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.123');const f=fresh();f.name='QA週期家庭';f.groups.cat.pets=[{name:'QA貓'}];f.profile={km:'0'};const v={service:'生活照顧',minutes:'30',start:'18:00',end:'20:00',period:'傍晚',note:''};f.booking.segments=[{a:'2026-12-26',b:'2026-12-26',visits:[v]},{a:'2027-02-03',b:'2027-02-05',visits:[v]}].map(JSON.stringify);const history=manualReservation('adopted-qa',['2026-12-26','2027-01-27'],[v]);history.state='adopted';f.lineReservations=[history];await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});localStorage.setItem('lili-collection-bank-v1',JSON.stringify({bank:'999測試銀行',account:'0000000000'}));return f.id;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA週期家庭')");
 console.log('list',await ev("document.body.innerText.slice(0,700)"));
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA週期家庭'))||[...document.querySelectorAll('[role=button]')].find(b=>b.textContent.includes('QA週期家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA週期家庭')).click()");
 await waitFor("document.body.innerText.includes('已建立的預約')");
 assert.equal(await ev("[...document.querySelectorAll('.booking-collection')].length"),2);console.log('two separate collection cards');
 await click('複製收款訊息',0);await waitFor("document.querySelector('dialog[open]')?.innerText.includes('本期：')");
 assert.match(await ev("document.querySelector('dialog[open]').innerText"),/NT\$400/);
 await click('確認並保存本期報價',0,"document.querySelector('dialog[open]')");
 await waitFor("document.querySelector('dialog[open]')?.innerText.includes('本期收款訊息')");
 const first=await ev("document.querySelector('dialog[open] textarea').value");assert.match(first,/2026\/12\/26/);assert.match(first,/\$400/);assert.doesNotMatch(first,/2027\/2/);
 await click('關閉／取消',0,"document.querySelector('dialog[open]')");
 await click('複製收款訊息',1);await waitFor("document.querySelector('dialog[open]')?.innerText.includes('本期：')");
 assert.match(await ev("document.querySelector('dialog[open]').innerText"),/NT\$2,000/);
 await click('確認並保存本期報價',0,"document.querySelector('dialog[open]')");
 await waitFor("document.querySelector('dialog[open]')?.innerText.includes('本期收款訊息')");
 const second=await ev("document.querySelector('dialog[open] textarea').value");assert.match(second,/2027\/2\/3/);assert.match(second,/\$2,000/);assert.doesNotMatch(second,/2026\/12\/26/);
 await click('關閉／取消',0,"document.querySelector('dialog[open]')");
 // Intercept only the test browser's clipboard, verify direct-copy content.
 await ev("window.__copies=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.__copies.push(text)}})");
 await click('複製收款訊息',0);await click('複製收款訊息',1);const copies=await ev('window.__copies');assert.equal(copies.length,2);assert.match(copies[0],/\$400/);assert.match(copies[1],/\$2,000/);
 await ev("[...document.querySelectorAll('summary')].find(s=>s.textContent.includes('已採用・來源紀錄')).click()");
 await click('移除這筆來源紀錄');await waitFor("document.querySelector('dialog[open]')?.innerText.includes('移除這筆來源紀錄')");
 await click('移除',0,"document.querySelector('dialog[open]')");await waitFor("!document.body.innerText.includes('預約來源紀錄／待補方案')");
 assert.equal(await ev("document.querySelectorAll('.booking-collection').length"),2);
 await sleep(300);const data=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.123');return (await storeDB(await openDB()).all())[0].f})()");
 assert.equal(data.booking.cycleQuotes.length,2);assert.equal(data.booking.segments.length,2);assert.equal(data.lineReservations.length,0);assert.deepEqual(data.booking.removedReservationIds,['adopted-qa']);assert(!data.booking.quote);
 assert(await ev('document.documentElement.scrollWidth <= innerWidth'));await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});assert(await ev('document.documentElement.scrollWidth <= innerWidth'));
 assert.deepEqual(errors,[]);console.log('PASS: scope, two confirmed totals, direct clipboard, archive removal, persistence, mobile widths, no JS exceptions');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
