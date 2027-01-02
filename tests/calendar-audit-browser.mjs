// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-calendar-audit-isolated-'));
const server=spawn('python3',['-m','http.server','18783','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 let port;for(let i=0;i<60;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});let id=0;const pending=new Map(),errors=[];
 let prompts=[],acceptPrompt=false;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}if(m.method==='Page.javascriptDialogOpening'){prompts.push(m.params.message);send('Page.handleJavaScriptDialog',{accept:acceptPrompt}).catch(()=>{});}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});}
 async function ev(expression){const out=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
 async function waitFor(expr){for(let i=0;i<80;i++){let r;try{r=await ev(expr);}catch{}if(r)return r;await sleep(125);}throw Error('timeout: '+expr+'\n'+await ev('document.body.innerText.slice(0,3500)'));}
 const click=(name,n=0,scope='document')=>ev(`(()=>{const b=[...${scope}.querySelectorAll('button')].filter(b=>b.textContent.trim()===${JSON.stringify(name)}&&b.getClientRects().length); if(!b[${n}])throw Error('missing '+${JSON.stringify(name)});b[${n}].click();return true;})()`);

 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.__calendarQA={calls:[],auth:[],mode:'ok',events:[]};
 window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:o=>{window.__calendarQA.auth.push({scope:c.scope,include:c.include_granted_scopes,hint:c.login_hint,override:o});if(window.__calendarQA.mode==='denied')c.callback({error:'access_denied'});else c.callback({scope:c.scope,access_token:'fake-test-token',expires_in:3600});}})}}};
 const originalFetch=window.fetch;
 window.fetch=(url,opt)=>{const u=new URL(String(url),location.href);if(u.hostname==='www.googleapis.com'){const qa=window.__calendarQA;qa.calls.push({url:u.toString(),method:opt.method,cache:opt.cache,auth:opt.headers?.Authorization});if(!u.pathname.includes('/calendar/v3/calendars/'))throw Error('unexpected Google request');const page=u.searchParams.get('pageToken');if(page&&qa.mode==='partial')return Promise.resolve(new Response('{}',{status:500}));if(qa.mode==='slow')return new Promise((resolve,reject)=>opt.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));return Promise.resolve(new Response(JSON.stringify({accessRole:qa.mode==='wrong'?'reader':'owner',items:page?qa.events.slice(3):qa.events.slice(0,3),...(page?{}:{nextPageToken:'page2'})}),{status:200}));}return originalFetch(url,opt);};
 `});
 await send('Page.navigate',{url:'http://127.0.0.1:18783/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate,manualReservation}=await import('./workspace-model.mjs?v=2.0.1126.154');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');
  const today=taipeiDate(),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),next=new Date(Date.parse(today)+2*86400000).toISOString().slice(0,10),v={service:'生活照顧',minutes:'30',start:'',end:'',period:'下午',note:''};
  const f=(name,dates)=>{const x=fresh();x.name=name+'家';x.groups.cat.pets=[{name}];x.booking.segments=dates.map(d=>JSON.stringify({a:d,b:d,visits:[v]}));return x;};
  const a=f('米卡',[today]),b=f('布丁',[tomorrow]),c=f('栗子',[]),p=f('豆豆',[]),count=f('栗米',[today]),review=f('雪球',[today]);p.lineReservations=[manualReservation('qa-source',[today],[v])];
  const db=storeDB(await openDB());for(const x of [a,b,c,p,count,review])await db.put('families',{id:x.id,f:x,rev:1,syncedRev:0});
  return {today,tomorrow,next,id:b.id,missing:c.id};
 })()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('米卡家')");
 await ev(`(()=>{const {today,tomorrow,next}=${JSON.stringify(seed)};const t=(id,summary,d,time='14:00')=>({id,summary,status:'confirmed',eventType:'default',start:{dateTime:d+'T'+time+':00+08:00'},end:{dateTime:d+'T23:00:00+08:00'}});window.__calendarQA.events=[t('1','v警🔑14米卡',today),t('2','16栗子',today),t('3','豆豆',today),t('4','🏠🔑待辨識兩貓4️⃣5️⃣',next),t('5','布丁家訪',tomorrow),t('6','🎀待辨識兩貓⭐',tomorrow),t('7','栗米',today,'08:00'),t('8','栗米',today,'11:00'),t('9','雪球',today,'10:00'),t('10','雪球',today,'10:00')];})()`);
 const read=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');return JSON.stringify(await storeDB(await openDB()).all())})()");
 const before=await read(),scope="document.querySelector('.calendar-audit-dialog[open]')";
 const by=async selector=>{await ev(`document.querySelector(${JSON.stringify(selector)}).click()`);await sleep(180);};
 const back=async()=>{await ev('history.back()');await sleep(350);};
 const text=()=>ev(scope+".innerText");
 await by('#menuOpen');await by('#menuCalendarAudit');assert.match(await text(),/唯讀存取/);
 // Denied permission does not run any request or create a result.
 await ev("window.__calendarQA.mode='denied'");await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('授權未完成')");assert.equal(await ev('window.__calendarQA.calls.length'),0);
 await ev("window.__calendarQA.mode='ok'");await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 assert.match(await text(),/疑似 CRM 漏登/);assert.match(await text(),/栗子家/);assert.match(await text(),/CRM 有、月曆未對上/);assert.match(await text(),/布丁家/);assert.match(await text(),/豆豆家/);assert.match(await text(),/未辨識／待確認/);
 assert.equal(await ev('window.__calendarQA.calls.length'),2);assert(await ev("window.__calendarQA.calls.every(c=>c.method==='GET'&&c.cache==='no-store'&&c.url.includes('%40gmail.com/events'))"));assert(await ev("window.__calendarQA.auth.every(a=>a.scope.endsWith('calendar.events.owned.readonly')&&a.include===false&&a.override.include_granted_scopes===false)"));
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'1');
 // Seven counter cards are real controls: same-dialog filter and direct jump to the category.
 const visibleTarget=(kind,empty=false)=>ev(`(()=>{const d=${scope},h=d.querySelector('.dialog-close-header').getBoundingClientRect(),g=(!${empty}&&['missing','count'].includes('${kind}')&&d.querySelector('.calendar-batch-panel'))||d.querySelector('[data-calendar-audit-target="${kind}"]'),t=g?.querySelector('${empty?'p':'.calendar-audit-item, summary'}'),b=t?.getBoundingClientRect();return !!b&&g.getBoundingClientRect().top>=h.bottom-2&&b.top<d.getBoundingClientRect().bottom-10&&b.bottom>h.bottom&&d.querySelector('.calendar-audit-filters select').value==='${kind}';})()`);
 const tap=async selector=>{
  const point=await ev(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(90);
 };
 // The missing category itself offers a direct way to all unresolved symbols.
 await by('.calendar-audit-stat[data-audit-category="missing"]');
 await click('另有 2 筆月曆事項待確認・查看',0,scope);
 assert.equal(await ev(scope+".querySelector('.calendar-audit-filters select').value"),'unresolved');
 assert.match(await text(),/2 筆相同名稱/);
 assert.equal(await ev(scope+".querySelectorAll('[data-calendar-audit-target=unresolved] .calendar-audit-item').length"),1);
 await by('.calendar-audit-stat[data-audit-category="missing"]');
 await click('查看 1 筆未列為正式照護',0,scope);
 assert(await ev(scope+'.querySelector("[data-calendar-audit-target=excluded]").open'));
 assert.match(await text(),/布丁家訪/);
 await by('.calendar-audit-stat[data-audit-category="count"]');
 assert.match(await text(),/暫不可帶入/);assert.match(await text(),/同戶月曆時段重疊/);
 const originalURL=await ev('location.href'),historyBefore=await ev('history.length');
 assert.equal(await ev("document.querySelectorAll('.calendar-audit-summary button').length"),7);
 for(const width of [320,390,430]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  for(const kind of ['missing','count','crmOnly','recorded','review','match','unresolved']){
   const selector='.calendar-audit-stat[data-audit-category="'+kind+'"]';
   assert(+(await ev(`document.querySelector(${JSON.stringify(selector)}).querySelector('strong').textContent`))>0,kind+' should contain results');
   await tap(selector);await waitFor(`${scope}.querySelector('.calendar-audit-filters select').value==='${kind}'`);
   assert(await visibleTarget(kind),kind+' first result not visible at '+width);
   assert.equal(await ev(`document.querySelector(${JSON.stringify(selector)}).getAttribute('aria-pressed')`),'true');
   await click('回總覽',0,scope);
   const ov=await ev(`(()=>{const d=${scope},h=d.querySelector('.dialog-close-header').getBoundingClientRect(),r=d.querySelector('.calendar-audit-summary').getBoundingClientRect();return {ok:r.top>=h.bottom-2&&r.top<d.getBoundingClientRect().bottom-30,top:r.top,bottom:r.bottom,headerBottom:h.bottom,scroll:d.scrollTop,dialogBottom:d.getBoundingClientRect().bottom};})()`);assert(ov.ok,'overview not visible '+JSON.stringify({kind,width,...ov}));
  }
  assert(await ev(scope+".scrollWidth<="+scope+".clientWidth+2"));
 }
 assert.equal(await ev('history.length'),historyBefore);assert.equal(await ev('location.href'),originalURL);
 assert.equal(await ev('window.__calendarQA.calls.length'),2);assert.equal(await read(),before);
 const filterAll=()=>ev(`(()=>{const s=${scope}.querySelector('.calendar-audit-filters select');s.value='all';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await filterAll();
 // Manual identification is remembered locally as a group, opens family detail, then back restores the same report.
 await ev(`(()=>{const s=[...document.querySelectorAll('.calendar-audit-item select')][0];s.value='${seed.missing}';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'3');
 // Zero-count cards still lead to an explicit empty result, not an unrelated record.
 await by('.calendar-audit-stat[data-audit-category="unresolved"]');
 assert(await visibleTarget('unresolved',true));
 assert.match(await text(),/此分類沒有結果/);
 await filterAll();
 await click('栗子家',0,scope);await waitFor("!document.querySelector('.calendar-audit-dialog[open]')&&document.querySelector('#main').innerText.includes('栗子家')");await back();await waitFor(scope);
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'3');
 assert.equal(await ev("document.querySelector('.calendar-audit-dates input').value"),seed.today);
 await back();await waitFor("document.querySelector('#appMenu[open]')");await by('#menuCalendarAudit');await waitFor(scope);await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'3');
 await ev("document.querySelector('.calendar-audit-dialog details:last-of-type').open=true");
 await click('清除全部已記住的家庭辨識',0,scope);assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'1');
 for(const width of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await sleep(120);assert(await ev(scope+".scrollWidth<="+scope+".clientWidth+2"));}
 // New range invalidates old results; partial responses must never show stale or incomplete data.
 await click('未來30天',0,scope);assert(await ev("!document.querySelector('.calendar-audit-summary')"));
 await ev("window.__calendarQA.mode='partial'");await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('沒有使用部分結果')");assert(await ev("!document.querySelector('.calendar-audit-summary')"));
 await ev("window.__calendarQA.mode='wrong'");await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('擁有者身分')");assert(await ev("!document.querySelector('.calendar-audit-summary')"));
 await ev("window.__calendarQA.mode='ok'");await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 await click('清除本頁授權',0,scope);assert(await ev("!document.querySelector('.calendar-audit-summary')"));
 await back();await waitFor("document.querySelector('#appMenu[open]')");await back();await by('#calendarAudit');await waitFor(scope);
 // Closing during an in-flight request does not leave a stale modal or modify the database.
 await ev("window.__calendarQA.mode='slow'");await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('正在唯讀核對')");await back();assert(await ev("!document.querySelector('.calendar-audit-dialog[open]')"));
 assert.deepEqual(prompts,[]);assert.deepEqual(errors,[]);assert.equal(await read(),before);assert.equal(await ev("sessionStorage.getItem('lili-homecare.tab-grant.v1')"),null);
 console.log('PASS: Calendar OAuth denial, isolated read-only scope, pagination, seven direct category jumps at three mobile widths, return to overview, empty-category jump, unchanged audit and URL, mismatch/recorded/unknown groups, persistent grouped family identification, back from family and menu, 320/390/430, wrong account and partial failure, close during fetch, no customer changes');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
