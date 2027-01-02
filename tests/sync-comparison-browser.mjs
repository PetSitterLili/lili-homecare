// Multiple synthetic families, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-sync-comparison-isolated-'));
const server=spawn('python3',['-m','http.server','18787','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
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

 await send('Page.navigate',{url:'http://127.0.0.1:18787/'});await waitFor("document.body?.innerText.includes('新增家庭')");
 const seed=await ev(`(async()=>{const {fresh}=await import('./workspace-model.mjs?v=2.0.1126.154');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');const {digest}=await import('./drive.mjs?v=2.0.1126.154');const db=storeDB(await openDB()),base=fresh();base.name='虛構衝突家庭';base.groups.cat.wash.note='初始備註';const local=structuredClone(base);local.groups.cat.wash.note='本機新增備註';const cloud=structuredClone(base);cloud.groups.cat.wash.note='另一份雲端備註';const r={id:base.id,f:local,rev:2,syncedRev:1,remote:{id:'fixture-only',version:'1',base:await digest(base)}};await db.put('families',r);return {r,cloud};})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('虛構衝突家庭')");
 await ev(`(async()=>{const {DriveStore,digest}=await import('./drive.mjs?v=2.0.1126.154');const seed=${JSON.stringify(seed)};const qa=window.__syncQA={cloud:seed.cloud,version:2,recovery:null,requests:0,loads:0,writes:0,copies:0,probes:0,loseAck:${Boolean(process.env.LILI_TEST_LOST_ACK)}};
 DriveStore.prototype.connect=async function(){this.token='fixture-only';this.expires=Date.now()+600000;this.root='fixture-root';};
 DriveStore.prototype.families=async()=>[{id:'fixture-only',version:String(qa.version)}];DriveStore.prototype.list=async()=>[];
 DriveStore.prototype.load=async id=>{qa.loads++;const data=id==='fixture-recovery'?qa.recovery:qa.cloud;return{data:structuredClone(data),version:id==='fixture-recovery'?'1':String(qa.version),base:await digest(data),etag:id==='fixture-recovery'?'recovery-etag':'fixture-'+qa.version};};
 DriveStore.prototype.request=async(path,opts)=>{qa.requests++;
  if(opts.method==='POST'&&path.includes('/fixture-only/copy?')){qa.copies++;qa.recovery=structuredClone(qa.cloud);return{id:'fixture-recovery'};}
  if(opts.method==='PUT'&&path.includes('/fixture-recovery?')){qa.probes++;if(opts.headers['If-Match']!=='"lili-invalid-precondition"')throw Error('bad probe');throw Object.assign(Error('precondition'),{status:412});}
  if(opts.method==='PUT'&&path.includes('/fixture-only?')){if(opts.headers['If-Match']!=='fixture-'+qa.version)throw Object.assign(Error('precondition'),{status:412});qa.writes++;qa.cloud=JSON.parse(await opts.body.get('file').text());qa.version++;if(qa.loseAck){qa.loseAck=false;throw Error('simulated lost write acknowledgement');}return{id:'fixture-only',version:String(qa.version)};}
  throw Error('unexpected write '+path);
 };
 })()`);
 // Trigger original Drive UI through stub OAuth. No account or network used.
 await ev("document.querySelector('#cloud').click()");
 await waitFor("document.querySelector('#syncIndicator').dataset.tone==='red'");
 const read=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');return await storeDB(await openDB()).all()})()");
 const before=await read();
 await ev("document.querySelector('#syncIndicator').click()");
 await waitFor("document.querySelector('.sync-detail')?.innerText.includes('查看本機與雲端差異')");
 await click('查看本機與雲端差異');
 await waitFor("document.querySelector('.sync-comparison')?.innerText.includes('本機新增備註')");
 assert(await ev("document.querySelector('.sync-comparison').innerText.includes('另一份雲端備註')"));
 assert(await ev("document.querySelector('.sync-comparison').innerText.includes('洗滌')"));
 assert.deepEqual(await read(),before);
 assert.equal(await ev("window.__syncQA.requests"),0);
 const action='保留本機資料・同步至雲端';
 assert(await ev("(()=>{const b=document.querySelector('.sync-resolution-actions button'),r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.width>150;})()"));
 await click(action);await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#cancelConfirm').click()");
 assert.equal(await ev("window.__syncQA.requests"),0);assert.deepEqual(await read(),before);
 console.log('PASS: comparison is read-only, action visible on 390px, cancel leaves both copies unchanged');
 // Simulate another tab changing the local record after review. No cloud write.
 await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');const db=storeDB(await openDB()),r=(await db.all())[0];r.rev++;r.f.groups.cat.wash.note='其他分頁更新';await db.put('families',r);})()`);
 await click(action);await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#yesConfirm').click()");
 await waitFor("document.querySelector('.sync-resolution-actions button').textContent==='請重新查看差異'");
 assert.equal(await ev("window.__syncQA.requests"),0);assert.equal((await read())[0].f.groups.cat.wash.note,'其他分頁更新');
 // Restore the original synthetic record only, then reopen comparison.
 await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.154');await storeDB(await openDB()).put('families',${JSON.stringify(before[0])});document.querySelector('dialog:has(.sync-comparison)').close();})()`);
 await click('查看本機與雲端差異');await waitFor("document.querySelector('.sync-resolution-actions button')?.textContent.includes('保留本機')");
 // Mutate remote after the comparison, before confirming.
 await ev("window.__syncQA.cloud.groups.cat.wash.note='雲端比對後再變動';window.__syncQA.version++");
 await click(action);await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#yesConfirm').click()");
 await waitFor("document.querySelector('.sync-resolution-actions button').textContent==='請重新查看差異'");
 assert.equal(await ev("window.__syncQA.requests"),0);assert.equal((await read())[0].f.groups.cat.wash.note,'本機新增備註');
 await ev("document.querySelector('dialog:has(.sync-comparison)').close()");
 await click('查看本機與雲端差異');await waitFor("document.querySelector('.sync-comparison')?.innerText.includes('雲端比對後再變動')");
 await click(action);await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#yesConfirm').click()");
 if(process.env.LILI_TEST_LOST_ACK){
  await waitFor("document.querySelector('.sync-resolution-actions button').textContent==='請重新查看差異'");
  const pending=await read();assert.equal(pending[0].reviewResolutionPending,true);assert.equal(pending[0].f.groups.cat.wash.note,'本機新增備註');assert.equal(await ev('window.__syncQA.writes'),1);
  await sleep(1900);assert.equal(await ev('window.__syncQA.writes'),1);
  await ev("document.querySelector('dialog:has(.sync-comparison)').close()");
  await click('查看本機與雲端差異');await waitFor("document.querySelector('.sync-comparison')?.innerText.includes('兩份資料內容完全一致')");
  await click(action);await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#yesConfirm').click()");
  console.log('PASS: lost acknowledgement persists review pending and requires explicit identical-content recheck; no duplicate write');
 }
 await waitFor("!document.querySelector('dialog[open]:has(.sync-comparison)') && document.querySelector('#syncIndicator').dataset.tone==='green'");
 const after=await read(),qa=await ev("window.__syncQA");
 assert.equal(after.length,before.length);assert.equal(after[0].id,before[0].id);assert.equal(after[0].remote.id,before[0].remote.id);assert.deepEqual(after[0].f,before[0].f);
 assert.equal(after[0].syncedRev,after[0].rev);assert.equal(after[0].attemptBase,undefined);assert.equal(after[0].reviewResolutionPending,undefined);
 assert.deepEqual(qa.cloud,before[0].f);assert.equal(qa.recovery.groups.cat.wash.note,'雲端比對後再變動');assert.equal(qa.writes,1);assert.equal(qa.copies,1);assert.equal(qa.probes,1);
 assert.deepEqual(errors,[]);
 console.log('PASS: changed local or cloud stops, explicit confirmation preserves existing household and original local data, fresh recovery verified, conditional write, readback and green status; no duplicate');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
