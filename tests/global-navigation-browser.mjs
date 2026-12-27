// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-navigation-isolated-'));
const server=spawn('python3',['-m','http.server','18772','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Page.navigate',{url:'http://127.0.0.1:18772/'});await waitFor("document.body?.innerText.includes('新增家庭')");

 const seed=await ev(`(async()=>{
  const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.142');const {quoteKey}=await import('./quote.mjs?v=2.0.1126.142');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.142');
  const today=taipeiDate(),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),f=fresh();f.name='QA溢付款家庭';f.groups.cat.pets=[{name:'QA貓'}];f.profile={km:'0'};
  const v={service:'生活照顧',minutes:'30',start:'18:00',end:'20:00',period:'傍晚',note:''};
  f.booking.segments=[JSON.stringify({a:today,b:tomorrow,visits:[v]})];f.booking.quote=JSON.stringify({key:quoteKey(f),date:today+'T00:00:00Z',km:0,travel:0,adjust:-77,reason:'上期多付77元',exclude:false,rows:[{k:'生活照顧|30',label:'生活照顧方案',n:2,min:30,fee:400,unit:400}],holidays:[],total:723});
  await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});localStorage.setItem('lili-collection-bank-v1',JSON.stringify({bank:'999測試銀行',account:'0000000000'}));return {id:f.id,today,tomorrow};
 })()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA溢付款家庭')");

 const top="(document.querySelector('#confirm[open]')||[...document.querySelectorAll('dialog[open]')].at(-1))";
 const head=()=>ev(top+"?.querySelector('h2,h3')?.textContent||''");
 const pause=()=>sleep(350);
 const by=async s=>{await ev(`document.querySelector(${JSON.stringify(s)}).click()`);await pause();};
 const c=async (name,scope=top)=>{await click(name,0,scope);await pause();};
 const back=async()=>{await ev('history.back()');await pause();};
 const escape=async()=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await pause();};
 const date=()=>ev("document.querySelector('.income-dialog[open] .income-range-button')?.textContent");
 const tab=()=>ev("[...document.querySelectorAll('#nav button')].find(b=>b.classList.contains('active'))?.textContent");
 const data=()=>ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.142');return JSON.stringify(await storeDB(await openDB()).all())})()");
 const before=await data();
 const noPrompt=()=>assert.deepEqual(prompts,[]);
 await by('#incomeReview');assert.equal(await head(),'營運回顧');const month=await date();
 await by('.income-range-button');assert.equal(await ev("document.querySelector('.income-range-calendar').hidden"),false);
 await back();assert.equal(await head(),'營運回顧');assert.equal(await ev("document.querySelector('.income-range-calendar').hidden"),true);assert.equal(await date(),month);noPrompt();
 await by('.income-range-button');await escape();assert.equal(await head(),'營運回顧');assert.equal(await ev("document.querySelector('.income-range-calendar').hidden"),true);noPrompt();
 await c('今天');const day=await date();assert.notEqual(day,month);
 await c('週期認列');assert(await ev("document.querySelector('.income-view-switch button.active').textContent==='週期認列'"));
 await back();assert(await ev("document.querySelector('.income-view-switch button.active').textContent==='服務日營收'"));assert.equal(await date(),day);
 await back();assert.equal(await date(),month);noPrompt();await back();assert.equal(await head(),'');
 console.log('PASS income calendar, native cancel, day and report mode back');
 await by('#menuOpen');await by('#menuIncome');await c('今天');
 await ev("document.querySelector('.income-dialog[open]').scrollTop=900");const scroll=await ev("document.querySelector('.income-dialog[open]').scrollTop");
 await by('.income-service-family-name');assert.equal(await tab(),'預約與到府');assert.equal(await head(),'');
 await c('照護資料','document');await by('.wb-float-tab');assert(await ev("!!document.querySelector('.wb-floating')"));
 await back();assert.equal(await ev("!!document.querySelector('.wb-floating')"),false);assert.equal(await tab(),'照護資料');
 await c('內部照片','document');await c('A4 計畫書','document');await back();assert.equal(await tab(),'內部照片');
 await back();assert.equal(await tab(),'照護資料');await back();assert.equal(await tab(),'預約與到府');
 await back();assert.equal(await head(),'營運回顧');assert.equal(await date(),day);assert(Math.abs(await ev("document.querySelector('.income-dialog[open]').scrollTop")-scroll)<4);
 await back();assert.equal(await date(),month);await back();assert.equal(await head(),'功能選單');await back();assert.equal(await head(),'');noPrompt();
 console.log('PASS menu → report → family tabs/whiteboard → same report date and scroll → menu');
 await by('#incomeReview');await c('今天');await c('歷史收入補登／匯入');assert.equal(await head(),'歷史收入補登');
 await back();assert.equal(await head(),'營運回顧');assert.equal(await date(),day);await c('‹ 返回上一層');assert.equal(await date(),month);await back();noPrompt();
 console.log('PASS historical income parent and explicit back');
 await by('[data-id]');await c('查看／調整本期收款','document');assert.equal(await head(),'本期收款訊息');await c('調整本期報價');assert.equal(await head(),'本期預約正式報價');
 // Actual dirty editing must still be protected, and rejected discard stays on the same layer.
 await ev(`(()=>{let x=${top}.querySelector('[aria-label="額外費用調整方式"]');x.value='credit';x.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await back();assert.equal(await head(),'本期預約正式報價');assert.equal(prompts.length,1);acceptPrompt=true;await back();assert.equal(await head(),'本期收款訊息');assert.equal(prompts.length,2);prompts=[];acceptPrompt=false;
 await back();assert.equal(await tab(),'預約與到府');await back();assert.equal(await head(),'');
 console.log('PASS quote → prior collection, draft discard protected');
 await by('#quickQuote');await c('進階');assert.equal(await ev("document.querySelector('.custom-quote-studio').hidden"),false);await back();assert.equal(await ev("document.querySelector('.custom-quote-studio').hidden"),true);
 await by('.quick-date-pick');await back();assert.equal(await ev("document.querySelector('.quick-calendar-panel').hidden"),true);await back();assert.equal(await head(),'');noPrompt();
 console.log('PASS fast inquiry advanced & calendar');
 await by('#menuOpen');await by('#archive');assert.equal(await ev("document.getElementById('archive').textContent"),'返回家庭檔案');await back();assert.equal(await head(),'功能選單');await back();
 await by('#menuOpen');await by('#menuRoute');assert.equal(await head(),'當日路線');await back();assert.equal(await head(),'功能選單');await by('#brandEdit');assert.equal(await head(),'全家庭共用品牌設定');await back();assert.equal(await head(),'功能選單');await back();
 await by('#filterFamilies');await back();await by('#syncIndicator');await back();await by('#new');await back();noPrompt();
 console.log('PASS archived list, route, brand, filters, sync, new family');
 await by('[data-risk-menu]');await c('列入黑名單');assert.equal(await head(),'確認列入黑名單？');await back();assert.match(await head(),/家庭設定/);
 // Parent is still open; abandon the untouched confirmation action without committing blacklist.
 acceptPrompt=true;await back();assert.equal(await head(),'');assert.equal(await data(),before);
 assert.deepEqual(errors,[]);assert.equal(await ev('history.state["lili-crm-nav-v1"]'),'root');await back();assert.equal(await ev('location.href'),'about:blank');
 console.log('PASS nested confirmation, unchanged synthetic family data, root exit');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
