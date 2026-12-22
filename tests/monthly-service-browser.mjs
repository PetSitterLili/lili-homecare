// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,cp,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-129-isolated-'));
const web=await mkdtemp(join(tmpdir(),'lili-133-web-'));
await cp(fileURLToPath(new URL('../docs/',import.meta.url)),web,{recursive:true});
// Local-only visual state simulation; no OAuth grant or Drive request. Never part of deployed shell.
await appendFile(join(web,'workspace.mjs'),`
window.__qaSyncPaint=(connected)=>{const before=records;try{if(connected)records=records.map(r=>({...r,syncedRev:r.rev,remote:{id:'qa'}}));paintSyncOverview(connected,false);}finally{records=before;}};
`);
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1','--directory',web],{stdio:'ignore'});
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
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
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Page.navigate',{url:'http://127.0.0.1:18765/'});await waitFor("document.body?.innerText.includes('新增家庭')");


 const dateData=await ev(`(async()=>{const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.134');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.134');const today=taipeiDate(),lastEnd=new Date(Date.parse(today.slice(0,7)+'-01')-86400000).toISOString().slice(0,10),last=lastEnd.slice(0,7),prevEnd=new Date(Date.parse(last+'-01')-86400000).toISOString().slice(0,10),prev=prevEnd.slice(0,7);const db=storeDB(await openDB());const a=fresh();a.name='QA一戶';a.pastIncome=[{id:'qa-a',days:[{date:prevEnd,trips:2},{date:last+'-01',trips:1}],total:1200,source:'QA',note:''},{id:'qa-b',days:[{date:last+'-10',trips:2}],total:null,source:'QA',note:''}];const b=fresh();b.name='QA二戶';b.pastIncome=[{id:'qa-c',days:[{date:last+'-05',trips:1}],total:400,source:'QA',note:''}];for(const f of [a,b])await db.put('families',{id:f.id,f,rev:1,syncedRev:0});return {today,last,lastEnd,prev,prevEnd};})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA一戶')");
 // Exercise the actual status rendering path with synthetic connected/synced records, without Drive.
 await ev("window.__qaSyncPaint(true)");for(const w of [390,320]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(150);assert(await ev(`(()=>{const s=document.querySelector('#syncIndicator'),c=document.querySelector('#cloud'),m=document.querySelector('#menuOpen'),h=document.querySelector('header');const a=s.getBoundingClientRect(),b=m.getBoundingClientRect();return s.textContent.trim()==='已同步'&&c.hidden&&c.getClientRects().length===0&&Math.abs(a.top-b.top)<4&&a.right<=b.left&&b.right<=h.getBoundingClientRect().right&&h.scrollWidth<=h.clientWidth+1&&s.getAttribute('aria-label').includes('全域已同步')})()`));}
 await ev("window.__qaSyncPaint(false)");assert(await ev("!document.querySelector('#cloud').hidden"));
 await ev("document.querySelector('#incomeReview').click()");await waitFor("document.querySelector('.income-dialog[open]')");
 const scope="document.querySelector('.income-dialog')";
 await click('上月');await waitFor(scope+".innerText.includes('NT$1,600')");
 const getRows=()=>ev("Array.from(document.querySelectorAll('.income-month-table tbody tr')).map(t=>Array.from(t.cells).map(x=>x.innerText))");
 let rows=await getRows();assert.equal(rows.length,1);assert.equal(rows[0][0],dateData.last);assert.equal(rows[0][2],'2 戶');assert(rows[0][3].includes('4 趟')&&rows[0][3].includes('待金額 2 趟'));
 await ev(`(()=>{const s=document.querySelector('.income-month-select');s.value='${dateData.prev}';s.dispatchEvent(new Event('change'));})()`);rows=await getRows();assert.equal(rows[0][0],dateData.prev);assert.equal(rows[0][1],'NT$0');assert.equal(rows[0][2],'1 戶');assert.equal(rows[0][3],'2 趟');
 // Pick a start/end inside one calendar and use its own next-month button.
 await ev("document.querySelector('.income-range-button').click()");const clickDate=d=>ev(`document.querySelector('.income-range-calendar button[aria-label="${d}"]').click()`);
 await clickDate(dateData.prevEnd);assert(await ev("!document.querySelector('.income-range-calendar').hidden"));await ev("document.querySelector('.income-range-calendar button[aria-label=下個月]').click()");await clickDate(dateData.last+'-05');
 rows=await getRows();assert.equal(rows.length,2);assert.equal(rows[0][3],'2 趟');assert.equal(rows[1][3],'2 趟');assert.equal(rows[1][1],'NT$1,600');assert.equal(await ev("document.querySelector('.income-range-calendar').hidden"),true);
 // All three values use the same monthly rows, including cross-month service and pending cases.
 const plotValues=()=>ev("Array.from(document.querySelectorAll('.income-combo-svg .combo-revenue-bar')).map(e=>[e.dataset.month,Number(e.dataset.value),Number(document.querySelector('.combo-point.families[data-month=\"'+e.dataset.month+'\"]').dataset.value),Number(document.querySelector('.combo-point.trips[data-month=\"'+e.dataset.month+'\"]').dataset.value)])");
 assert.deepEqual(await plotValues(),[[dateData.prev,0,1,2],[dateData.last,1600,2,2]]);
 assert(await ev("!document.querySelector('.income-combo').hidden&&document.querySelector('.income-only-plot').hidden"));
 await ev(`document.querySelector('.combo-hit[data-month="${dateData.prev}"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);assert(await ev("document.querySelector('.income-combo-readout').innerText.includes('NT$0')&&document.querySelector('.income-combo-readout').innerText.includes('2 趟')"));
 await click('單看收入');assert(await ev("document.querySelector('.income-combo').hidden&&!document.querySelector('.income-only-plot').hidden"));
 await click('三項疊圖');assert.deepEqual(await plotValues(),[[dateData.prev,0,1,2],[dateData.last,1600,2,2]]);
 // Cancel does not apply a partial selection or hide the current results.
 const old=await getRows();await ev("document.querySelector('.income-range-button').click()");await clickDate(dateData.last+'-02');await click('取消',0,"document.querySelector('.income-range-calendar')");assert.deepEqual(await getRows(),old);
 await ev("document.querySelector('.income-range-button').click()");await clickDate(dateData.last+'-05');await click('單日查詢',0,"document.querySelector('.income-range-calendar')");rows=await getRows();assert.equal(rows[0][2],'1 戶');assert.equal(rows[0][3],'1 趟');assert.equal(rows[0][1],'NT$400');
 for(const w of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(100);assert(await ev("document.querySelector('.income-dialog').scrollWidth<=document.querySelector('.income-dialog').clientWidth+2"));await ev("document.querySelector('.income-range-button').click()");assert(await ev("document.querySelector('.income-dialog').scrollWidth<=document.querySelector('.income-dialog').clientWidth+2"));await click('取消',0,"document.querySelector('.income-range-calendar')");}
 await click('今年');assert(await ev("document.querySelector('.income-combo-svg').getBoundingClientRect().width>0"));for(const w of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(80);assert(await ev("document.querySelector('.income-dialog').scrollWidth<=document.querySelector('.income-dialog').clientWidth+2"));}assert.deepEqual(errors,[]);console.log('PASS: layered graph, both axes, exact monthly values and toggles; simulated green header 320/390, monthly counts, date range, single day, cancellation, mobile no overflow, no Drive');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});await rm(web,{recursive:true,force:true}).catch(()=>{});}
