// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-credit-isolated-'));
const server=spawn('python3',['-m','http.server','18767','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Page.navigate',{url:'http://127.0.0.1:18767/'});await waitFor("document.body?.innerText.includes('新增家庭')");

 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.141');const {quoteKey}=await import('./quote.mjs?v=2.0.1126.141');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.141');
  const today=taipeiDate(),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),f=fresh();f.name='QA溢付款家庭';f.groups.cat.pets=[{name:'QA貓'}];f.profile={km:'0'};
  const v={service:'生活照顧',minutes:'30',start:'18:00',end:'20:00',period:'傍晚',note:''};
  f.booking.segments=[JSON.stringify({a:today,b:tomorrow,visits:[v]})];f.booking.quote=JSON.stringify({key:quoteKey(f),date:today+'T00:00:00Z',km:0,travel:0,adjust:-77,reason:'上期多付77元',exclude:false,rows:[{k:'生活照顧|30',label:'生活照顧方案',n:2,min:30,fee:400,unit:400}],holidays:[],total:723});
  await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});localStorage.setItem('lili-collection-bank-v1',JSON.stringify({bank:'999測試銀行',account:'0000000000'}));return {id:f.id,today,tomorrow};
 })()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA溢付款家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA溢付款家庭'))||[...document.querySelectorAll('[role=button]')].find(b=>b.textContent.includes('QA溢付款家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA溢付款家庭')).click()");
 await waitFor("document.body.innerText.includes('已建立的預約')");
 const scope="[...document.querySelectorAll('dialog[open]')].at(-1)";
 await click('查看／調整本期收款',0);
 await waitFor("document.querySelector('dialog[open] textarea')");
 let msg=await ev(scope+".querySelector('textarea').value");assert.match(msg,/折抵（上期多付77元）：−\$77/);assert.match(msg,/本次合計 \$723/);assert.doesNotMatch(msg,/優惠折抵/);
 await click('調整本期報價',0,scope);
 await waitFor(scope+".querySelector('[aria-label=額外費用調整方式]')");
 const mode=scope+".querySelector('[aria-label=額外費用調整方式]')";
 assert.equal(await ev(mode+".value"),'legacy');
 assert(await ev(scope+".innerText.includes('舊折抵未自動分類')"));
 await ev(`(()=>{const s=${mode};s.value='credit';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 assert(await ev(scope+".querySelector('.quote-status').innerText.includes('NT$723')&&"+scope+".querySelector('.quote-status').innerText.includes('NT$800')"));
 assert(await ev(scope+".querySelector('.crm-result').innerText.includes('前期溢付款折抵（上期多付77元）')"));
 const amountExpr=`[...${scope}.querySelectorAll('label')].find(l=>l.textContent.includes('調整金額')).querySelector('input')`;
 await ev(`(()=>{const el=${amountExpr};el.value='801';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 assert(await ev(scope+".innerText.includes('不可超過本次應收費用')"));
 await ev(`(()=>{const el=${amountExpr};el.value='77';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await click('確認並保存本期報價',0,scope);
 await waitFor(scope+"?.innerText.includes('本期收款訊息')");
 msg=await ev(scope+".querySelector('textarea').value");assert.match(msg,/本次照護費用合計 \$800/);assert.match(msg,/前期溢付款折抵（上期多付77元）：−\$77/);assert.match(msg,/本次應收餘額 \$723/);assert.doesNotMatch(msg,/優惠折抵/);
 await click('關閉／取消',0,scope);
 await click('查看／調整本期收款',0);
 await click('調整本期報價',0,scope);
 assert.equal(await ev(mode+".value"),'credit');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:844,deviceScaleFactor:1,mobile:true});await sleep(100);
 assert(await ev(scope+".scrollWidth<="+scope+".clientWidth+2"));
 await click('關閉／取消',0,scope);
 await sleep(300);
 const data=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.141');return (await storeDB(await openDB()).all())[0].f})()");
 const saved=JSON.parse(data.booking.quote);assert.equal(saved.adjustKind,'credit');assert.equal(saved.adjust,-77);assert.equal(saved.total,723);assert.equal(saved.reason,'上期多付77元');assert.equal(data.booking.quoteHistory.length,1);assert.equal(JSON.parse(data.booking.quoteHistory[0]).total,723);assert.equal(JSON.parse(data.booking.quoteHistory[0]).adjustKind,undefined);
 const result=await ev(`(async()=>{const {serviceRevenueReview}=await import('./quote.mjs?v=2.0.1126.141');const {bookingSegments}=await import('./workspace-model.mjs?v=2.0.1126.141');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.141');const f=(await storeDB(await openDB()).all())[0].f;return serviceRevenueReview([{id:f.id,f,rs:bookingSegments(f.booking)}],'${seed.today}','${seed.today}','${seed.today}')})()`);
 assert.equal(result.total,400);assert.equal(result.estimatedEntries,0);
 assert.deepEqual(errors,[]);console.log('PASS: legacy reason, reclassify prior credit without amount change, over-credit rejected, save/reopen, separate service and collect, exact day revenue, archive preserved, 320px, isolated browser');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
