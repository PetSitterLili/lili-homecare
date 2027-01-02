// Isolated mobile browser; no real customer data or Google Drive.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-156-rabbit-'));
const server=spawn('python3',['-m','http.server','18790','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let port;for(let i=0;i<60;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;setTimeout(()=>fail(Error('CDP WebSocket connection timeout')),8000).unref();});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}if(m.method==='Page.javascriptDialogOpening'){console.log('accept saved-draft reload',m.params.type);send('Page.handleJavaScriptDialog',{accept:true}).catch(console.error);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});setTimeout(()=>{if(pending.has(key)){pending.delete(key);reject(Error('CDP timeout: '+method));}},12000).unref();ws.send(JSON.stringify({id:key,method,params}));});}
 async function ev(expression){const out=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
 async function waitFor(expr){for(let i=0;i<80;i++){let r;try{r=await ev(expr);}catch{}if(r)return r;await sleep(125);}throw Error('timeout: '+expr+'\n'+await ev('document.body.innerText.slice(0,3500)'));}
 const click=(name,scope='document')=>ev(`(()=>{const b=[...${scope}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(name)}&&b.getClientRects().length);if(!b)throw Error('missing '+${JSON.stringify(name)});b.click();return true;})()`);
 const select=(label,value)=>ev(`(()=>{const x=document.querySelector('[aria-label='+JSON.stringify(${JSON.stringify(label)})+']');x.value=${JSON.stringify(value)};x.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
 const fill=(label,value)=>ev(`(()=>{const x=[...document.querySelectorAll('dialog[open] label')].find(x=>x.textContent.startsWith(${JSON.stringify(label)}))?.querySelector('input')||document.querySelector('[aria-label='+JSON.stringify(${JSON.stringify(label)})+']');if(!x)throw Error('no field');x.value=${JSON.stringify(value)};x.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 const quote=()=>ev("document.querySelector('[aria-label=\"LINE 報價回覆文字\"]').value");
 const card="document.querySelector('.quick-options .booking-visit')";

 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:"(()=>{const Native=Date,fixed=Native.parse('2027-02-02T04:00:00Z');window.Date=class extends Native{constructor(...a){super(...(a.length?a:[fixed]));}static now(){return fixed;}};})()"});
 console.log('opening');await send('Page.navigate',{url:'http://127.0.0.1:18790/'});await waitFor("typeof document.querySelector('#quickQuote')?.onclick==='function'");await ev("document.querySelector('#quickQuote').click()");await waitFor("document.querySelector('.quick-inquiry')");
 console.log('form open');await fill('喵寶數量','1');await fill('兔寶數量','1');await fill('單程機車公里','0');await select('本期方案','life');
 assert.match(await ev('document.querySelector(\'[aria-label="LINE 兔寶照護方式確認文字"]\').value'),/重點設備深度清整/);
 assert.equal(await quote(),'');
 await ev("window.__copies=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.__copies.push(t)}})");
 console.log('first copy');await click('複製第一段・兔寶照護方式');await waitFor("JSON.parse(localStorage.getItem('lili-quick-inquiry-drafts-v1')||'[]')[0]?.copies.length===1");
 assert.match(await ev('window.__copies[0]'),/交替式照護/);
 console.log('reload');{const origin=await ev('performance.timeOrigin');await send('Page.reload');await waitFor(`performance.timeOrigin!==${origin}&&typeof document.querySelector('#quickQuote')?.onclick==='function'`);}await ev("document.querySelector('#quickQuote').click()");await waitFor("document.querySelector('.quick-inquiry')");
 await ev("[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('詢價紀錄・續編')).click()");
 await click('續編這筆詢價');assert.equal(await ev('document.querySelector(\'[aria-label="兔寶數量"]\').value'),'1');assert.equal(await ev('document.querySelector(\'[aria-label="喵寶數量"]\').value'),'1');
 await select('兔寶照護方式','alternate');assert.equal(await quote(),'');
 console.log('calendar');await click('選擇照護日期');
 await ev("document.querySelector('[aria-label=\"2027-02-02\"]').click()");
 await ev("document.querySelector('[aria-label=\"2027-02-04\"]').click()");
 assert.match(await quote(),/NT\$2,800/);assert.match(await quote(),/160 分鐘/);
 assert(!await ev("Array.from(document.querySelectorAll('dialog[open] label,dialog[open] summary')).some(x=>x.textContent.includes('植物澆水')||x.textContent.includes('植物加購'))"));
 await ev("[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('兔寶客製工時')).click()");
 await fill('深度清整分鐘','40');assert.match(await quote(),/NT\$3,000/);assert.match(await quote(),/180 分鐘/);
 await fill('深度清整分鐘','60');assert.match(await quote(),/NT\$3,400/);
 await fill('深度清整分鐘','40');await select('深度清整計價方式','manual');await fill('深度清整加購費','550');assert.match(await quote(),/NT\$3,100/);
 await select('深度清整計價方式','auto');assert.match(await quote(),/NT\$3,000/);
 await select('交替照護首日','basic');assert.match(await quote(),/NT\$2,600/);
 await select('交替照護首日','deep');
 await select('本期方案','mix');await fill('生活照顧趟數','1');assert.match(await quote(),/NT\$3,500/);
 await ev("window.__copies=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.__copies.push(t)}})");
 console.log('second copy');await click('複製 LINE 報價回覆');await waitFor("JSON.parse(localStorage.getItem('lili-quick-inquiry-drafts-v1')||'[]')[0]?.copies.length===2");
 assert.equal(await ev("JSON.parse(localStorage.getItem('lili-quick-inquiry-drafts-v1')).length"),1);
 assert.match(await ev('window.__copies[0]'),/NT\$3,500/);
 console.log('reload');{const origin=await ev('performance.timeOrigin');await send('Page.reload');await waitFor(`performance.timeOrigin!==${origin}&&typeof document.querySelector('#quickQuote')?.onclick==='function'`);}await ev("document.querySelector('#quickQuote').click()");
 await ev("[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('詢價紀錄・續編')).click()");
 await click('續編這筆詢價');assert.match(await quote(),/NT\$3,500/);
 assert.equal(await ev("JSON.parse(localStorage.getItem('lili-quick-inquiry-drafts-v1'))[0].copies.length"),2);
 assert(await ev("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1"));
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});assert(await ev("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1"));
 assert.deepEqual(errors,[]);console.log('PASS: rabbit first copy, persistence across reload, exact dates and fee, mixed cat plan, final copy stored in same inquiry, restore and mobile widths.');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
