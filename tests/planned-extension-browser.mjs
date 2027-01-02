// Isolated mobile browser; no real customer data or Google Drive.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-155-quote-'));
const server=spawn('python3',['-m','http.server','18789','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let port;for(let i=0;i<60;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});}
 async function ev(expression){const out=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
 async function waitFor(expr){for(let i=0;i<80;i++){let r;try{r=await ev(expr);}catch{}if(r)return r;await sleep(125);}throw Error('timeout: '+expr+'\n'+await ev('document.body.innerText.slice(0,3500)'));}
 const click=(name,scope='document')=>ev(`(()=>{const b=[...${scope}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(name)}&&b.getClientRects().length);if(!b)throw Error('missing '+${JSON.stringify(name)});b.click();return true;})()`);
 const select=(label,value)=>ev(`(()=>{const x=document.querySelector('[aria-label='+JSON.stringify(${JSON.stringify(label)})+']');x.value=${JSON.stringify(value)};x.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
 const fill=(label,value)=>ev(`(()=>{const x=[...document.querySelectorAll('dialog[open] label')].find(x=>x.textContent.startsWith(${JSON.stringify(label)}))?.querySelector('input')||document.querySelector('[aria-label='+JSON.stringify(${JSON.stringify(label)})+']');if(!x)throw Error('no field');x.value=${JSON.stringify(value)};x.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 const quote=()=>ev("document.querySelector('[aria-label=\"LINE 報價回覆文字\"]').value");
 const card="document.querySelector('.quick-options .booking-visit')";
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Page.navigate',{url:'http://127.0.0.1:18789/'});await waitFor("typeof document.querySelector('#quickQuote')?.onclick==='function'");await ev("document.querySelector('#quickQuote').click()");await waitFor("document.querySelector('.quick-inquiry')");
 await fill('喵寶數量','1');await fill('單程機車公里','0');await select('本期方案','life');
 await select('加時用途','work');assert.match(await ev(card+'.innerText'),/建議加時.*NT\$200/);assert.match(await quote(),/30 分鐘・NT\$400/);assert.doesNotMatch(await quote(),/延長照護作業/);
 await click('採用此加時 NT$200',card);assert.match(await quote(),/45 分鐘・NT\$600/);assert.match(await quote(),/延長照護作業/);
 await select('照護負荷參考（內部）','high');assert.match(await ev(card+'.innerText'),/NT\$800～NT\$825/);
 await click('採用照護費 NT$825／趟',card);assert.match(await quote(),/45 分鐘・NT\$825/);
 await click('取消負荷參考價',card);assert.match(await quote(),/45 分鐘・NT\$600/);
 await select('加時用途','companion');assert.match(await quote(),/30 分鐘・NT\$400/);assert.match(await ev(card+'.innerText'),/NT\$175/);
 await fill('每趟加時分鐘','30');assert.match(await ev(card+'.innerText'),/完整陪伴專案內容/);
 await select('加時用途','none');assert.match(await quote(),/30 分鐘・NT\$400/);
 await click('進階');assert.equal(await ev("document.querySelector('.quick-options').hidden"),false);assert.equal(await ev("document.querySelector('.custom-quote-studio').hidden"),false);assert(!await ev("document.querySelector('.custom-quote-studio').innerText.includes('主觀負荷 0～5 星')"));
 assert(await ev("document.querySelector('.custom-quote-studio').innerText.includes('高負荷照護')"));
 await click('收合進階');assert.equal(await ev("document.querySelector('.custom-quote-studio').hidden"),true);
 assert(await ev("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1"));
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});assert(await ev("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1"));
 assert.deepEqual(errors,[]);console.log('PASS: one mobile quote, preview vs adopted pricing, changing inputs invalidates adoption, workload fee adoption, full package comparison, integrated advanced view, mobile widths.');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
