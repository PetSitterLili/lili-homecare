// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-129-isolated-'));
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

 await ev(`(async()=>{const {fresh}=await import('./workspace-model.mjs?v=2.0.1126.132');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.132');const f=fresh();f.name='QA歷史收入';f.groups.cat.pets=[{name:'QA貓'}];await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return true;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA歷史收入')");
 await ev("document.querySelector('#incomeReview').click()");await click('歷史收入補登／匯入');
 await waitFor("[...document.querySelectorAll('dialog[open]')].at(-1)?.innerText.includes('歷史收入補登')");
 await ev(`(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1),s=d.querySelector('select');s.selectedIndex=1;s.dispatchEvent(new Event('change'));d.querySelector('input[type=date]').value='2025-11-06';const es=d.querySelectorAll('input[type=date]');es[1].value='2025-11-07';return true})()`);
 await click('加入日期／趟次');await ev(`(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1);[...d.querySelectorAll('input[type=number]')].find(x=>x.closest('label').innerText.includes('本期成交總額')).value='1200'})()`);
 await click('保存歷史紀錄');await waitFor("[...document.querySelectorAll('dialog[open]')].at(-1)?.innerText.includes('NT$1,200')");
 await ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.132');const f=(await storeDB(await openDB()).all())[0].f;const packet={format:'lili-past-income',version:1,families:[{id:f.id,name:f.name,entries:[{id:'QA-import-1',days:[{date:'2025-12-01',trips:2}],total:800,source:'QA',note:''},{id:'QA-import-2',days:[{date:'2025-12-05',trips:1}],total:null,source:'QA',note:''}]}]};const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(packet)],'qa.json',{type:'application/json'}));const input=[...document.querySelectorAll('dialog[open]')].at(-1).querySelector('input[type=file]');input.files=dt.files;input.dispatchEvent(new Event('change'));return true;})()`);
 await waitFor("[...document.querySelectorAll('dialog[open]')].at(-1)?.innerText.includes('增量匯入')");await click('確認匯入選取的歷史紀錄');await waitFor("document.querySelector('#confirm[open]')");await ev("document.querySelector('#yesConfirm').click()");await waitFor("[...document.querySelectorAll('dialog[open]')].at(-1)?.querySelector('.income-history-dates')&&!document.querySelector('#confirm[open]')");
 await click('關閉／取消',0,"[...document.querySelectorAll('dialog[open]')].at(-1)");await click('週期認列');await click('全部');await waitFor("document.querySelector('.income-dialog[open]').innerText.includes('NT$2,000')&&document.querySelector('.income-dialog[open]').textContent.includes('1 趟待補金額')");
 console.log('PASS: import and review');await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});await sleep(150);assert(await ev("document.querySelector('.income-dialog[open]').scrollWidth<=document.querySelector('.income-dialog[open]').clientWidth+2"));
 await click('關閉／取消',0,"[...document.querySelectorAll('dialog[open]')].at(-1)");const saved=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.132');return (await storeDB(await openDB()).all())[0].f;})()");assert.equal(saved.pastIncome.length,3);assert.equal(saved.pastIncome[0].total,1200);assert.equal(saved.pastIncome[2].total,null);assert(!saved.booking.quote);assert.deepEqual(errors,[]);
 console.log('PASS: mobile manual creation, batch import, historical amount and pending, persisted database and preserved booking');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
