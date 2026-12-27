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


 const dateData=await ev(`(async()=>{const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.140');const {quoteKey}=await import('./quote.mjs?v=2.0.1126.140');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.134');const today=taipeiDate(),lastEnd=new Date(Date.parse(today.slice(0,7)+'-01')-86400000).toISOString().slice(0,10),last=lastEnd.slice(0,7),prevEnd=new Date(Date.parse(last+'-01')-86400000).toISOString().slice(0,10),prev=prevEnd.slice(0,7);const db=storeDB(await openDB());const a=fresh();a.name='QA一戶';a.pastIncome=[{id:'qa-a',days:[{date:prevEnd,trips:2},{date:last+'-01',trips:1}],total:1200,source:'QA',note:''},{id:'qa-b',days:[{date:last+'-10',trips:2}],total:null,source:'QA',note:''}];const b=fresh();b.name='QA二戶';b.pastIncome=[{id:'qa-c',days:[{date:last+'-05',trips:1}],total:400,source:'QA',note:''}];const current=fresh();current.name='QA今日進行中';current.groups.cat.pets=[{name:'QA'}];const yesterday=new Date(Date.parse(today)-86400000).toISOString().slice(0,10),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),v={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};const segments=[{a:yesterday,b:yesterday,visits:[v]},{a:today,b:today,visits:[v,v]},{a:tomorrow,b:tomorrow,visits:[v]}];current.booking.segments=segments.map(JSON.stringify);current.booking.quote=JSON.stringify({key:quoteKey(current),date:today+'T00:00:00Z',travel:50,adjust:0,exclude:false,holidays:[],rows:[{k:'生活照顧|30',label:'生活照顧',n:4,min:30,fee:400,unit:450}],total:1800});const pending=fresh();pending.name='QA今日待報價';pending.booking.segments=[JSON.stringify({a:today,b:today,visits:[v]})];for(const f of [a,b,current,pending])await db.put('families',{id:f.id,f,rev:1,syncedRev:0});return {today,yesterday,tomorrow,last,lastEnd,prev,prevEnd};})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA一戶')");
 const before=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.140');return JSON.stringify(await storeDB(await openDB()).all())})()");
 // Exercise the actual status rendering path with synthetic connected/synced records, without Drive.
 await ev("window.__qaSyncPaint(true)");for(const w of [390,320]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(150);assert(await ev(`(()=>{const s=document.querySelector('#syncIndicator'),c=document.querySelector('#cloud'),m=document.querySelector('#menuOpen'),h=document.querySelector('header');const a=s.getBoundingClientRect(),b=m.getBoundingClientRect();return s.textContent.trim()==='已同步'&&c.hidden&&c.getClientRects().length===0&&Math.abs(a.top-b.top)<4&&a.right<=b.left&&b.right<=h.getBoundingClientRect().right&&h.scrollWidth<=h.clientWidth+1&&s.getAttribute('aria-label').includes('全域已同步')})()`));}
 await ev("window.__qaSyncPaint(false)");assert(await ev("!document.querySelector('#cloud').hidden"));
 await ev("document.querySelector('#incomeReview').click()");await waitFor("document.querySelector('.income-dialog[open]')");
 const scope="document.querySelector('.income-dialog')";
 assert(await ev("document.querySelector('.income-service-hero')!==null"));
 assert(await ev("document.querySelector('.income-view-switch button').getAttribute('aria-pressed')==='true'"));
 const todayTotal=dateData.yesterday.slice(0,7)===dateData.today.slice(0,7)?'NT$1,350':'NT$900';
 assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==="+JSON.stringify(todayTotal)));
 await click('今天',0,scope);assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==='NT$900'"));
 assert(await ev("document.querySelector('.income-service-hero').innerText.includes('金額待確認 1 趟')"));
 assert(await ev("document.querySelector('.income-stats').innerText.includes('3 趟')&&document.querySelector('.income-stats').innerText.includes('2 戶')"));
 assert(await ev("document.querySelector('.income-service-detail').innerText.includes('QA今日進行中')&&document.querySelector('.income-service-detail').innerText.includes('QA今日待報價')"));
 await ev("document.querySelector('.income-range-button').click()");
 assert(await ev("(()=>{const el=document.querySelector('.income-range-calendar [aria-current=date]');return el.getAttribute('aria-label')==="+JSON.stringify(dateData.today)+"&&el.classList.contains('income-calendar-today')&&getComputedStyle(el).backgroundColor==='rgb(121, 105, 141)'})()"));
 await click('取消',0,"document.querySelector('.income-range-calendar')");
 await click('本月',0,scope);
 assert(await ev("document.querySelector('.income-service-table').innerText.includes('NT$900')"));
 // Select yesterday through today with the existing two-click calendar.
 await ev("document.querySelector('.income-range-button').click()");
 if(dateData.yesterday.slice(0,7)!==dateData.today.slice(0,7))await ev("document.querySelector('.income-range-calendar button[aria-label=上個月]').click()");
 await ev(`document.querySelector('.income-range-calendar button[aria-label="${dateData.yesterday}"]').click()`);
 if(dateData.yesterday.slice(0,7)!==dateData.today.slice(0,7))await ev("document.querySelector('.income-range-calendar button[aria-label=下個月]').click()");
 assert(await ev("document.querySelector('.income-range-calendar [aria-current=date]').classList.contains('income-calendar-today')"));
 await ev(`document.querySelector('.income-range-calendar button[aria-label="${dateData.today}"]').click()`);
 assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==='NT$1,350'"));
 for(const w of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(100);assert(await ev("document.querySelector('.income-dialog').scrollWidth<=document.querySelector('.income-dialog').clientWidth+2"));}
 // Select a genuinely future date, mixed dates, future month and all-known dates.
 await ev("document.querySelector('.income-range-button').click()");
 await ev(`document.querySelector('.income-range-calendar button[aria-label="${dateData.today}"]').click()`);
 if(dateData.tomorrow.slice(0,7)!==dateData.today.slice(0,7))await ev("document.querySelector('.income-range-calendar button[aria-label=下個月]').click()");
 await ev(`document.querySelector('.income-range-calendar button[aria-label="${dateData.tomorrow}"]').click()`);
 assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==='NT$1,350'&&document.querySelector('.income-service-hero').innerText.includes('區間服務日營收（含預計）')&&document.querySelector('.income-service-hero').innerText.includes('未來已排服務（預計）')"));
 await ev(`document.querySelector('.income-service-table button[aria-label="查詢 ${dateData.tomorrow} 當日營收"]').click()`);
 assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==='NT$450'&&document.querySelector('.income-service-hero').innerText.includes('預計當日營收')"));
 await click('‹ 返回上一層',0,scope);assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==='NT$1,350'"));
 await click('全部',0,scope);assert(await ev("document.querySelector('.income-range-button').textContent.endsWith("+JSON.stringify(dateData.tomorrow.replace(/-/g,'/'))+")"));
 await click('本月全月',0,scope);assert(await ev("document.querySelector('.income-month-select').value==="+JSON.stringify(dateData.today.slice(0,7))));
 const nextMonth=new Date(Date.parse(dateData.today.slice(0,7)+'-01')+32*86400000).toISOString().slice(0,7);
 await ev(`(()=>{const s=document.querySelector('.income-month-select');s.value='${nextMonth}';s.dispatchEvent(new Event('change'));})()`);
 assert(await ev("document.querySelector('.income-service-hero').innerText.includes('區間預計營收')"));
 await ev("document.querySelector('.income-range-button').click()");assert(await ev("!document.querySelector('.income-range-calendar button[aria-label=下個月]').disabled"));await click('取消',0,"document.querySelector('.income-range-calendar')");
 await click('本月',0,scope);assert(await ev("document.querySelector('.income-service-hero .income-big').textContent==="+JSON.stringify(todayTotal)));
 await click('週期認列',0,scope);
 assert(await ev("document.querySelector('.income-hero .income-big').textContent==='NT$0'"));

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
 await click('今年');assert(await ev("document.querySelector('.income-combo-svg').getBoundingClientRect().width>0"));for(const w of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:true});await sleep(80);assert(await ev("document.querySelector('.income-dialog').scrollWidth<=document.querySelector('.income-dialog').clientWidth+2"));}const after=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.140');return JSON.stringify(await storeDB(await openDB()).all())})()");assert.equal(after,before);assert.deepEqual(errors,[]);console.log('PASS: daily service income, open cycle elapsed dates, pending amounts, cumulative range, today highlight, mode switch; layered graph, both axes, exact monthly values and toggles; simulated green header 320/390, monthly counts, date range, single day, cancellation, mobile no overflow, no Drive');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});await rm(web,{recursive:true,force:true}).catch(()=>{});}
