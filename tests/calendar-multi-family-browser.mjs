// Multiple synthetic families, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-calendar-audit-isolated-'));
const server=spawn('python3',['-m','http.server','18785','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Page.navigate',{url:'http://127.0.0.1:18785/'});await waitFor("document.body?.innerText.includes('新增家庭')");

 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.156');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.156');const {digest}=await import('./drive.mjs?v=2.0.1126.156');
  const db=storeDB(await openDB()),today=taipeiDate(),rows=[];
  for(const name of ['測試柚子','測試葡萄','測試蜜桃','測試鳳梨']){
   const f=fresh();f.name=name+'家';f.groups.cat.pets=[{name}];const r={id:f.id,f,rev:1,syncedRev:1,remote:{id:'fixture-'+rows.length,version:'1',base:await digest(f)}};await db.put('families',r);rows.push(r);
  }return{today,rows};
 })()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('測試柚子家')");
 await ev(`(async()=>{const {DriveStore,digest}=await import('./drive.mjs?v=2.0.1126.156');const {today,rows}=${JSON.stringify(seed)};
 const qa=window.__batchQA={files:Object.fromEntries(rows.map(r=>[r.remote.id,{data:structuredClone(r.f),version:'1'}])),listed:{},writes:[],sessions:0};
 DriveStore.prototype.connect=async function(id,session){qa.sessions++;this.token='fixture-only';this.expires=Date.now()+600000;this.root='fixture-root';};
 DriveStore.prototype.families=async()=>Object.entries(qa.files).map(([id,r])=>({id,version:qa.listed[id]||r.version}));
 DriveStore.prototype.list=async()=>[];
 DriveStore.prototype.load=async id=>{const r=qa.files[id];return{data:structuredClone(r.data),version:r.version,base:await digest(r.data),etag:'fixture-'+r.version};};
 DriveStore.prototype.save=async function(data,remote){const r=qa.files[remote.id];if(remote.base!==await digest(r.data))throw Error('fixture content conflict');qa.writes.push(remote.id);r.data=structuredClone(data);r.version=String(+r.version+1);return{id:remote.id,version:r.version};};
 window.__calendarQA.events=rows.map((r,i)=>({id:String(i),summary:'✅0830'+r.f.groups.cat.pets[0].name,status:'confirmed',eventType:'default',start:{dateTime:today+'T08:00:00+08:00'},end:{dateTime:today+'T09:00:00+08:00'}}));
 })()`);
 const scope="document.querySelector('.calendar-audit-dialog[open]')",editor="document.querySelector('.calendar-booking-dialog[open]')";
 const by=async s=>{await ev(`document.querySelector(${JSON.stringify(s)}).click()`);await sleep(150);};
 const read=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.156');return await storeDB(await openDB()).all()})()");
 await by('#cloud');await waitFor("document.querySelector('#syncIndicator').dataset.tone==='green'");
 await by('#calendarAudit');await click('連接 Google 行事曆並核對',0,scope);await waitFor(scope+".innerText.includes('核對完成')");
 async function start(name){
  await ev(`(()=>{const d=[...${scope}.querySelectorAll('.calendar-batch-panel details')].find(x=>x.querySelector('summary').textContent.includes(${JSON.stringify(name)}));if(!d)throw Error('missing family');d.open=true;[...d.querySelectorAll('button')].find(x=>x.textContent.includes('帶入 1 天')).click();})()`);
  await waitFor(editor);await click('生活照顧方案',0,editor);
  await click('預覽並確認新增趟次',0,editor);await waitFor("document.querySelector('#confirm').open");
 }
 async function finish(n){await by('#yesConfirm');await waitFor("!document.querySelector('.calendar-booking-dialog[open]')");await waitFor("window.__batchQA.writes.length==="+n+"&&document.querySelector('#syncIndicator').dataset.tone==='green'");}
 await start('測試柚子家');await finish(1);
 // The first household's metadata changed, but its canonical content did not.
 await ev("window.__batchQA.files['fixture-0'].version='3'");
 await start('測試葡萄家');await finish(2);
 assert.equal((await read()).find(r=>r.remote.id==='fixture-0').remote.version,'3');
 assert.equal((await read()).find(r=>r.remote.id==='fixture-0').rev,2);
 // List can lag the preceding readback; the target itself may also gain metadata.
 await ev("window.__batchQA.listed['fixture-0']='2';window.__batchQA.listed['fixture-1']='1';window.__batchQA.files['fixture-2'].version='5'");
 await start('測試蜜桃家');await finish(3);
 assert.equal((await read()).find(r=>r.remote.id==='fixture-2').remote.version,'6');
 // A genuine different household content change is not treated as metadata.
 await start('測試鳳梨家');const before=await read();
 await ev("window.__batchQA.files['fixture-0'].data.name='另一裝置真實修改';window.__batchQA.files['fixture-0'].version='4';delete window.__batchQA.listed['fixture-0']");
 await by('#yesConfirm');await waitFor("document.querySelector('#toast').textContent.includes('實際內容')");
 assert.equal(await ev("window.__batchQA.writes.length"),3);assert.deepEqual(await read(),before);
 assert(await ev(editor+'.open'));
 assert.equal(await ev("window.__batchQA.sessions"),1);assert(await ev("window.__calendarQA.calls.every(c=>c.method==='GET')"));
 // All original data for non-target households preserved; no cloud write for mere metadata.
 assert.deepEqual(await ev("window.__batchQA.writes"),['fixture-0','fixture-1','fixture-2']);
 assert.deepEqual(errors,[]);
 console.log('PASS: three consecutive families, same-content metadata advances, stale listing, target metadata drift, real other-family content conflict blocks, only three writes and one connection');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
