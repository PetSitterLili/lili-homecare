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
 const seed=await ev(`(async()=>{const {fresh}=await import('./workspace-model.mjs?v=2.0.1126.153');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.153');const {digest}=await import('./drive.mjs?v=2.0.1126.153');const db=storeDB(await openDB()),base=fresh();base.name='虛構衝突家庭';base.groups.cat.wash.note='初始備註';const local=structuredClone(base);local.groups.cat.wash.note='本機新增備註';const cloud=structuredClone(base);cloud.groups.cat.wash.note='另一份雲端備註';const r={id:base.id,f:local,rev:2,syncedRev:1,remote:{id:'fixture-only',version:'1',base:await digest(base)}};await db.put('families',r);return {r,cloud};})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('虛構衝突家庭')");
 await ev(`(async()=>{const {DriveStore,digest}=await import('./drive.mjs?v=2.0.1126.153');const seed=${JSON.stringify(seed)};const qa=window.__syncQA={cloud:seed.cloud,requests:0,loads:0};
 DriveStore.prototype.connect=async function(){this.token='fixture-only';this.expires=Date.now()+600000;this.root='fixture-root';};
 DriveStore.prototype.families=async()=>[{id:'fixture-only',version:'2'}];DriveStore.prototype.list=async()=>[];
 DriveStore.prototype.load=async()=>{qa.loads++;return{data:structuredClone(qa.cloud),version:'2',base:await digest(qa.cloud),etag:'fixture-2'}};
 DriveStore.prototype.request=async()=>{qa.requests++;throw Error('unexpected write');};
 })()`);
 // Trigger original Drive UI through stub OAuth. No account or network used.
 await ev("document.querySelector('#cloud').click()");
 await waitFor("document.querySelector('#syncIndicator').dataset.tone==='red'");
 const read=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.153');return await storeDB(await openDB()).all()})()");
 const before=await read();
 await ev("document.querySelector('#syncIndicator').click()");
 await waitFor("document.querySelector('.sync-detail')?.innerText.includes('查看本機與雲端差異')");
 await click('查看本機與雲端差異');
 await waitFor("document.querySelector('.sync-comparison')?.innerText.includes('本機新增備註')");
 assert(await ev("document.querySelector('.sync-comparison').innerText.includes('另一份雲端備註')"));
 assert(await ev("document.querySelector('.sync-comparison').innerText.includes('洗滌')"));
 assert.deepEqual(await read(),before);
 assert.equal(await ev("window.__syncQA.requests"),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: real conflict remains blocked, global detail opens field comparison on mobile, local and cloud sides visible, no local or cloud writes');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
