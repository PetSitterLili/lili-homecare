// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-126-isolated-'));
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
 await ev(`(async()=>{const {fresh,taipeiDate}=await import('./workspace-model.mjs?v=2.0.1126.126');const {quoteKey}=await import('./quote.mjs?v=2.0.1126.126');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.126');
 const today=taipeiDate(),last=new Date(Date.parse(today.slice(0,7)+'-01')-86400000).toISOString().slice(0,7),prior=(Number(last.slice(0,4))-1)+last.slice(4),future=new Date(Date.parse(today)+5*86400000).toISOString().slice(0,10);
 const v={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:''},seg=(a,b=a)=>({a,b,visits:[v]});
 const quote=(f,rs,n,fee)=>JSON.stringify({key:quoteKey({...f,booking:{segments:rs.map(s=>JSON.stringify(s))}}),date:today+'T00:00:00Z',km:0,travel:0,adjust:0,exclude:false,rows:[{k:'生活照顧|30',label:'30 分鐘生活照顧方案',n,min:30,fee,unit:fee}],holidays:[],total:n*fee});
 const a=fresh();a.name='QA收入甲家';a.groups.cat.pets=[{name:'QA貓'}];a.profile={km:'0'};const past=seg(last+'-03',last+'-04'),pending=seg(last+'-08'),next=seg(future),old=seg(prior+'-03');a.booking.segments=[past,pending,next,old].map(s=>JSON.stringify(s));a.booking.cycleQuotes=[quote(a,[past],2,400),quote(a,[next],1,400),quote(a,[old],1,200)];
 const b=fresh();b.name='QA收入乙家';b.groups.cat.pets=[{name:'QA貓2'}];const p=seg(last+'-09');b.booking.segments=[JSON.stringify(p)];b.booking.quote=quote(b,[p],1,500);const db=storeDB(await openDB());for(const f of [a,b])await db.put('families',{id:f.id,f,rev:1,syncedRev:0});return true;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA收入甲家')");
 await ev("document.querySelector('#incomeReview').click()");await waitFor("!!document.querySelector('.income-dialog[open]')");await click('週期認列');await click('上月');
 const scope="document.querySelector('.income-dialog[open]')";
 await waitFor(scope+".innerText.includes('NT$1,300')");assert(await ev(scope+".innerText.includes('NT$200')"));assert(await ev(scope+".innerText.includes('待確認與資料核對（1 期）')"));
 assert.equal(await ev("document.querySelectorAll('.income-rank').length"),2);
 assert(await ev("document.querySelector('.income-rank summary').textContent.includes('QA收入甲家')"));
 assert(await ev("document.querySelectorAll('.income-chart-bar').length>3"));
 await ev("document.querySelector('.income-rank summary').click()");await click('開啟家庭檔案',0,scope);
 await waitFor("!!document.querySelector('.booking-history')");assert.equal(await ev("document.querySelector('.booking-history').open"),false);assert(await ev("document.querySelector('.booking-history summary').textContent.includes('3 期')"));
 assert(await ev("document.body.innerText.includes('已確認本期費用 NT$400')"));assert(!await ev("document.body.innerText.includes('已結束・已認列收入 NT$800')"));
 await ev("document.querySelector('.booking-history summary').click()");assert(await ev("document.body.innerText.includes('已結束・已認列收入 NT$800')"));assert(await ev("document.body.innerText.includes('已結束・尚無相符的確認報價')"));
 await click('查看歷史報價',0,"document.querySelector('.booking-history')");await waitFor("document.querySelector('dialog[open]')?.innerText.includes('歷史預約報價')");await click('關閉／取消',0,"document.querySelector('dialog[open]')");
 await click('補登本期確認報價',0,"document.querySelector('.booking-history')");await waitFor("document.querySelector('dialog[open]')?.innerText.includes('本期預約正式報價')");await ev("(()=>{const x=[...document.querySelectorAll('dialog[open] input')].find(i=>i.closest('label')?.innerText.includes('單程機車導航公里'));x.value='0';x.dispatchEvent(new Event('input',{bubbles:true}));})()");
 await waitFor("[...document.querySelectorAll('dialog[open] button')].some(b=>b.textContent==='確認並保存本期報價'&&!b.disabled)");await click('確認並保存本期報價');await waitFor("!document.querySelector('dialog[open]')");
 await ev("document.querySelector('#menuOpen').click()");await click('營運回顧・收入與家庭消費',0,"document.querySelector('#appMenu')");await click('週期認列');await click('上月');await waitFor(scope+".innerText.includes('NT$1,700')");assert(!await ev(scope+".innerText.includes('待確認與資料核對（1 期）')"));
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});await sleep(200);assert(await ev("document.querySelector('.income-dialog[open]').scrollWidth<=document.querySelector('.income-dialog[open]').clientWidth+2"));
 await click('關閉／取消',0,scope);await ev("document.querySelector('#menuClose').click()");await ev("document.querySelector('.booking-history summary').click()");await click('移除這組日期',0,"document.querySelector('.booking-history .booking-past')");await waitFor("document.querySelector('#confirm[open]')");await ev("document.querySelector('#yesConfirm').click()");await waitFor("!document.querySelector('#confirm[open]')");await ev("document.querySelector('#menuOpen').click()");await click('營運回顧・收入與家庭消費',0,"document.querySelector('#appMenu')");await click('週期認列');await click('上月');await waitFor(scope+".innerText.includes('NT$1,300')");
 assert.deepEqual(errors,[]);console.log('PASS: mobile report, comparison, visual rankings, historical fold, future fee retained, confirm and cancel automatically update, narrow viewport, no errors');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
