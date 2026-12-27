// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-127-isolated-'));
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
 await ev(`(async()=>{const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.127');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.127');const today=taipeiDate(),date=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10),v={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:''};
 const f=fresh();f.name='QA免車程家庭';f.groups.cat.pets=[{name:'QA貓'}];f.profile={km:'8'};f.booking.segments=[JSON.stringify({a:date(5),b:date(6),visits:[v]}),JSON.stringify({a:date(11),b:date(11),visits:[v]})];await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return true;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA免車程家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA免車程家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA免車程家庭')).click()");await waitFor("document.body.innerText.includes('預約安排')");
 await click('確認本期報價',0);await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$1,000'");
 const dialog="[...document.querySelectorAll('dialog[open]')].at(-1)",waive="([...document.querySelectorAll('dialog[open] input[type=checkbox]')].find(i=>i.parentElement.textContent.includes('每趟免收車程費')))";
 const show="([...document.querySelectorAll('dialog[open] input[type=checkbox]')].find(i=>i.parentElement.textContent.includes('對家長顯示減免明細')))";
 await ev(waive+".click()");await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$800'");assert(await ev(dialog+".innerText.includes('共減免 NT$200')"));assert.equal(await ev(show+".checked"),false);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});await sleep(150);assert(await ev(dialog+".scrollWidth<="+dialog+".clientWidth+2"));
 await click('確認並保存本期報價');await waitFor(dialog+"?.innerText.includes('本期收款訊息')");
 const preview=dialog+".querySelector('textarea').value";let msg=await ev(preview);assert.match(msg,/\$400 \* 2 = \$800/);assert.doesNotMatch(msg,/車程|減免/);
 await click('調整本期報價');await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$800'");assert.equal(await ev(waive+".checked"),true);assert.equal(await ev(show+".checked"),false);
 await ev(show+".click()");await click('確認並保存本期報價');await waitFor(dialog+"?.innerText.includes('本期收款訊息')");msg=await ev(preview);assert.match(msg,/\$100 × 2 趟，共 \$200/);assert.match(msg,/本次合計 \$800/);
 await click('調整本期報價');await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$800'");assert.equal(await ev(show+".checked"),true);await ev(waive+".click()");await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$1,000'");await click('確認並保存本期報價');await waitFor(dialog+"?.innerText.includes('本期收款訊息')");msg=await ev(preview);assert.match(msg,/\$500 \* 2 = \$1,000/);assert.doesNotMatch(msg,/車程費全額減免/);
 await click('關閉／取消',0,dialog);await click('確認本期報價',0);await waitFor("document.querySelector('dialog[open] .quote-status strong')?.textContent==='NT$500'");assert.equal(await ev(waive+".checked"),false);
 // The other cycle is still unwaived. Saved revisions retain original waiver and display choices.
 const stored=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.127');const f=(await storeDB(await openDB()).all())[0].f;return f.booking.cycleQuotes.map(s=>JSON.parse(s));})()");
 assert.equal(stored.length,3);assert.deepEqual(stored.map(q=>[q.total,q.travel,q.originalTravel??null,q.showTravelWaiver??false]),[[800,0,100,false],[800,0,100,true],[1000,100,null,false]]);
 assert.deepEqual(errors,[]);console.log('PASS: 2-trip fee waiver, hidden and visible LINE text, persistence, restoring original travel, separate cycle, 320px viewport, no JS errors');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
