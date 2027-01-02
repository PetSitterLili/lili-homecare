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
 window.fetch=(url,opt)=>{const u=new URL(String(url),location.href);if(u.hostname==='www.googleapis.com'){const qa=window.__calendarQA;qa.calls.push({url:u.toString(),method:opt.method,cache:opt.cache,auth:opt.headers?.Authorization});if(!u.pathname.includes('/calendar/v3/calendars/'))throw Error('unexpected Google request');const page=u.searchParams.get('pageToken');if(qa.mode==='expired')return Promise.resolve(new Response('{}',{status:401}));if(page&&qa.mode==='partial')return Promise.resolve(new Response('{}',{status:500}));if(qa.mode==='slow')return new Promise((resolve,reject)=>opt.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));return Promise.resolve(new Response(JSON.stringify({accessRole:qa.mode==='wrong'?'reader':'owner',items:page?qa.events.slice(3):qa.events.slice(0,3),...(page?{}:{nextPageToken:'page2'})}),{status:200}));}return originalFetch(url,opt);};
 `});
 await send('Page.navigate',{url:'http://127.0.0.1:18783/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.154');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');const {digest}=await import('./drive.mjs?v=2.0.1126.154');
  const today=taipeiDate(),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),next=new Date(Date.parse(today)+2*86400000).toISOString().slice(0,10),v={service:'生活照顧',minutes:'30',start:'',end:'',period:'下午',note:'原有趟次'};
  const f=fresh();f.name='測試橘子家';f.groups.cat.pets=[{name:'測試橘子'}];f.booking.segments=[JSON.stringify({a:today,b:today,visits:[v]})];f.booking.quote='fixture-preserved';
  const db=storeDB(await openDB());await db.put('families',{id:f.id,f,rev:1,syncedRev:1,remote:{id:'qa-remote',version:'1',base:await digest(f)}});
  return {today,tomorrow,next,id:f.id};
 })()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('測試橘子家')");
 await ev(`(()=>{const {today,tomorrow,next}=${JSON.stringify(seed)};const t=(id,d,time,end)=>({id,summary:(id==='1'?'✅0830':id==='2'?'🎀1430':id==='5'?'🎀18':'✅14')+'測試橘子',status:'confirmed',eventType:'default',start:{dateTime:d+'T'+time+':00+08:00'},end:{dateTime:d+'T'+end+':00+08:00'}});window.__calendarQA.events=[t('1',today,'08:00','09:00'),t('2',today,'14:00','15:00'),t('3',tomorrow,'14:00','15:00'),t('4',next,'14:00','15:00'),t('5',tomorrow,'17:30','19:00')];})()`);
 const read=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');return (await storeDB(await openDB()).all())[0]})()");
 const before=await read(),scope="document.querySelector('.calendar-audit-dialog[open]')",editor="document.querySelector('.calendar-booking-dialog[open]')";
 const by=async selector=>{await ev(`document.querySelector(${JSON.stringify(selector)}).click()`);await sleep(150);};
 const text=()=>ev(scope+".innerText");
 await waitFor("typeof document.querySelector('#calendarAudit').onclick==='function'");await by('#calendarAudit');await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 assert.match(await text(),/按家庭補登預約/);
 assert.match(await text(),/帶入 3 天・新增 4 趟/);
 // Real two-event date: abbreviated clocks are independent and a literal bow presets the second plan.
 await ev(scope+".querySelector('[data-audit-category=missing]').click()");
 await click('帶入此日・新增 2 趟',0,scope);await waitFor(editor);
 assert.deepEqual(await ev("[..."+editor+".querySelectorAll('.booking-arrival-point')].map(x=>x.value)"),['14:00','18:00']);
 const second=editor+".querySelectorAll('.booking-visit')[1]";
 const activeMinutes=()=>ev(second+".querySelector('button.active:not(:disabled)')?.textContent");
 const inputMinutes=()=>ev(second+".querySelector('input[type=number]').value");
 assert.equal(await inputMinutes(),'60');
 await click('生活照顧方案',0,second);assert.equal(await inputMinutes(),'30');
 await click('陪伴專案',0,second);assert.equal(await inputMinutes(),'60');
 await click('45 分',0,second);await click('陪伴專案',0,second);assert.equal(await inputMinutes(),'45');
 await click('關閉／取消',0,editor);assert.deepEqual(await read(),before);
 await ev("window.__calendarQA.events.pop()");await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 assert.match(await text(),/帶入 3 天・新增 3 趟/);
 // The individual difference card itself opens a reversible, prefilled editor.
 await ev(scope+".querySelector('[data-audit-category=missing]').click()");await sleep(100);
 await click('帶入此日・新增 1 趟',0,scope);await waitFor(editor);
 assert.match(await ev(editor+'.innerText'),/這組日期/);
 assert.equal(await ev(editor+".querySelector('.booking-arrival-point').value"),'14:00');
 await click('關閉／取消',0,editor);assert.deepEqual(await read(),before);
 await click('同戶批次選日期（2 天）',0,scope);
 assert(await ev(scope+".querySelector('.calendar-batch-panel details').open"));
 await click('回總覽',0,scope);
 await ev(scope+".querySelector('select').value='all';"+scope+".querySelector('select').dispatchEvent(new Event('change'))");
 await waitFor(scope+".innerText.includes('帶入 3 天・新增 3 趟')");
 await click('帶入 3 天・新增 3 趟',0,scope);await waitFor(editor);
 assert.match(await ev(editor+'.innerText'),/既有趟次・保留不變/);
 assert.equal(await ev(editor+".querySelector('.booking-arrival-point').value"),'');
 assert.match(await ev(editor+'.innerText'),/採用 08:30/);
 assert.match(await ev(editor+'.innerText'),/採用 14:30/);
 await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#toast').textContent.includes('服務分鐘')");
 assert.deepEqual(await read(),before);
 await ev(`(()=>{const b=[...${editor}.querySelectorAll('button')].find(x=>x.textContent.includes('未填方案套用'));b.click();})()`);
 await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#confirm').open");
 await by('#cancelConfirm');assert.deepEqual(await read(),before);
 // Disconnected: even explicit confirmation cannot write.
 await click('預覽並確認新增趟次',0,editor);await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('全域同步')");
 assert.deepEqual(await read(),before);
 await click('關閉／取消',0,editor);await click('關閉／取消',0,scope);
 // Mock only Drive methods at the exact module instance; no real credentials or traffic.
 await ev(`(async()=>{const {DriveStore,digest}=await import('./drive.mjs?v=2.0.1126.154');const prior=${JSON.stringify(before)};const qa=window.__batchQA={remote:structuredClone(prior.f),version:'1',loads:0,saves:0};DriveStore.prototype.connect=async function(id,session){qa.instance=this;qa.sessions??=[];qa.sessions.push(!!session);this.token='fixture-only';this.expires=session?.expires||Date.now()+600000;this.root='qa-root';};DriveStore.prototype.families=async()=>[{id:'qa-remote',version:qa.version}];DriveStore.prototype.list=async()=>[];DriveStore.prototype.load=async()=>({data:structuredClone(qa.remote),version:qa.version,base:await digest(qa.remote),etag:'fixture'});DriveStore.prototype.save=async function(data,remote){qa.saves++;qa.remote=structuredClone(data);qa.version=String(+qa.version+1);return{id:remote.id,version:qa.version};};})()`);
 await by('#cloud');await waitFor("document.querySelector('#syncIndicator').dataset.tone==='green'");
 await by('#calendarAudit');await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 const open=()=>click('帶入 3 天・新增 3 趟',0,scope);
 const fill=()=>ev(`(()=>{const b=[...${editor}.querySelectorAll('button')].find(x=>x.textContent.includes('未填方案套用'));b.click();})()`);
 await open();await fill();await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#confirm').open");
 // Calendar 401: explicitly renew in the same editor, no discarded draft or write.
 await ev("window.__calendarQA.mode='expired'");await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('行事曆授權已到期')");
 assert.deepEqual(await read(),before);
 await ev("window.__calendarQA.mode='ok'");await click('重新授權行事曆（保留目前內容）',0,editor);
 await waitFor(editor+".querySelector('.calendar-connection-state').innerText.includes('行事曆：已授權')");
 assert.match(await ev(editor+'.innerText'),/既有趟次・保留不變/);
 assert.equal(await ev(editor+".querySelector('.booking-visit:last-child input[type=number]')?.value||"+editor+".querySelector('input[type=number]').value"),'30');
 // Drive expiry is separate, and reconnect uses the original mechanism.
 await ev("window.__batchQA.instance.expires=Date.now()-1");
 await click('預覽並確認新增趟次',0,editor);await by('#yesConfirm');
 await waitFor("document.querySelector('#toast').textContent.includes('重新連接')");
 await click('重新連接 Drive（保留目前內容）',0,editor);await waitFor("document.querySelector('#syncIndicator').dataset.tone==='green'");
 assert.deepEqual(await read(),before);
 await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#confirm').open");
 // Changed calendar event after preview must block.
 await ev("window.__calendarQA.events[3].end.dateTime=window.__calendarQA.events[3].end.dateTime.replace('15:00','16:00')");
 await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('月曆或辨識結果已變動')");
 assert.deepEqual(await read(),before);
 await ev("window.__calendarQA.events[3].end.dateTime=window.__calendarQA.events[3].end.dateTime.replace('16:00','15:00')");
 // Remote content mismatch must block, even with version reconciliation.
 await ev("window.__batchQA.version='2';window.__batchQA.remote.name='另一裝置修改'");await click('預覽並確認新增趟次',0,editor);await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('雲端家庭版本已變動')");
 assert.deepEqual(await read(),before);await ev("window.__batchQA.version='1';window.__batchQA.remote="+JSON.stringify(before.f));
 await click('重新核對雲端版本（保留目前內容）',0,editor);
 await waitFor("window.__batchQA.sessions.at(-1)===true&&document.querySelector('#syncIndicator').dataset.tone==='green'");
 assert.deepEqual(await read(),before);
 // Simulate an independent tab modifying IndexedDB while the first view is still open.
 await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');const db=storeDB(await openDB());const r=(await db.all())[0];r.rev++;r.f.name='另一分頁修改';await db.put('families',r);})()`);
 await click('預覽並確認新增趟次',0,editor);await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('其他視窗已修改')");
 assert.equal((await read()).f.name,'另一分頁修改');
 await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');await storeDB(await openDB()).put('families',${JSON.stringify(before)});})()`);
 for(const width of [320,390,430]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await sleep(120);assert(await ev(editor+".scrollWidth<="+editor+".clientWidth+2"));}

 // Separate days in the grouped shared editor and set different plans.
 await ev(`(()=>{const b=[...${editor}.querySelectorAll('button')].find(x=>x.textContent.includes('等 2 天'));b.click();})()`);
 await click('分開設定每一天',0,editor);assert.match(await ev(editor+'.innerText'),/這組日期/);
 await click('45 分',0,editor);
 await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#confirm').open");assert.match(await ev("document.querySelector('#confirmText').textContent"),/45 分 預計抵達 14:00/);
 await by('#yesConfirm');await waitFor("!document.querySelector('.calendar-booking-dialog[open]')");await waitFor(scope+".innerText.includes('已辨識的正式趟次一致')");
 const after=await read();assert.equal(after.rev,2);assert.equal(after.f.booking.quote,before.f.booking.quote);
 const segs=after.f.booking.segments.map(JSON.parse);
 assert.equal(segs.find(x=>x.a===seed.today).visits.length,2);
 assert.deepEqual(segs.find(x=>x.a===seed.today).visits[0],JSON.parse(before.f.booking.segments[0]).visits[0]);
 assert.equal(segs.find(x=>x.a===seed.tomorrow).visits[0].minutes,'45');
 assert.equal(segs.find(x=>x.a===seed.tomorrow).visits[0].arrivalAt,'14:00');
 assert.equal(segs.find(x=>x.a===seed.next).visits[0].arrivalAt,'14:00');
 assert.equal(segs.find(x=>x.a===seed.today).visits[1].arrivalAt,undefined);
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .missing strong').textContent"),'0');
 assert.equal(await ev("document.querySelector('.calendar-audit-summary .count strong').textContent"),'0');
 await waitFor("window.__batchQA.saves===1");assert(await ev("window.__calendarQA.calls.every(c=>c.method==='GET')"));
 await waitFor("document.querySelector('#syncIndicator').dataset.tone==='green'");
 await click('核對預約',0,scope);await waitFor(scope+".innerText.includes('核對完成')");assert(!/帶入 3 天/.test(await text()));
 assert.deepEqual(errors,[]);
 console.log('PASS: grouped batch, unchanged originals, required scheme/minutes, preview/cancel, offline refusal, changed calendar/remote refusal, split days, actual IndexedDB write, original sync path and no duplicate on requery');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
