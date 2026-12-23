// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-125-isolated-'));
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
 await ev(`(async()=>{const {fresh,whiteboardSpec,writeNoteRows}=await import('./workspace-model.mjs?v=2.0.1126.136');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.136');const f=fresh();f.name='QA握把家庭';f.groups.cat.pets=[{id:'pet-1',name:'QA貓',identity:'橘貓',longHealthStatus:'健康寶寶'}];f.media.status='yes';f.contact.phone='000';f.contact.address='虛構地址';f.booking.dates='2027/01/01';writeNoteRows(whiteboardSpec(f),[{id:'test-row',text:'QA速記',flag:false,temp:false,cycle:'',closed:false}]);await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return f.id;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA握把家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA握把家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA握把家庭')).click()");
 await waitFor("document.body.innerText.includes('預約安排')");await click('照護資料');
 const pet= "[data-care-block=cat-pet-pet-1]",tab='.wb-float-tab';
 await waitFor(`!!document.querySelector('${pet} .care-visit-hint')`);
 await click('編輯',0,`document.querySelector('${pet}')`);
 await waitFor(`!!document.querySelector('${pet} input[aria-label="名字"]')`);
 assert.equal(await ev(`document.querySelector('${pet} .care-visit-hint')===null`),true);
 assert.equal(await ev(`document.querySelector('${pet}').innerText.includes('修改即保存草稿；完成編輯回到閱讀。')`),false);
 assert.equal(await ev("!!document.querySelector('[data-care-block=media] .care-visit-hint')"),true);
 await ev(`window.scrollTo(0,document.querySelector('${pet}').getBoundingClientRect().top+scrollY+30)`);
 await waitFor("!document.querySelector('.wb-float-tab').hidden");
 const pos=()=>ev(`(()=>{const t=document.querySelector('${tab}'),r=t.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,bg:getComputedStyle(t).backgroundColor,expanded:t.getAttribute('aria-expanded'),viewH:innerHeight};})()`);
 let p=await pos();console.log('default grip',p);assert(Math.abs(p.left)<1);assert(Math.abs(p.width-18)<1);assert(Math.abs(p.height-56)<1);assert(p.top/p.viewH>.18&&p.top/p.viewH<.30);assert.match(p.bg,/rgba\(130, 115, 93, 0\.4/);
 assert(await ev(`document.querySelector('${pet} input[aria-label="名字"]').getBoundingClientRect().left>=document.querySelector('${tab}').getBoundingClientRect().right`));
 async function touch(type,x,y){await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});}
 async function gesture(x,y,endX,endY,wait=30){await touch('touchStart',x,y);await sleep(wait);for(let i=1;i<=5;i++){await touch('touchMove',x+(endX-x)*i/5,y+(endY-y)*i/5);await sleep(35);}await touch('touchEnd',endX,endY);await sleep(80);}
 await gesture(p.left+p.width-3,p.top+p.height/2,95,p.top+p.height/2);
 await waitFor("document.querySelector('#visitWhiteboard').classList.contains('wb-floating')");
 const drawer=await ev("(()=>{const r=document.querySelector('#visitWhiteboard').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top};})()");
 assert(Math.abs(drawer.left-21)<1);assert(drawer.right<=390);p=await pos();assert.equal(p.expanded,'true');assert.match(p.bg,/rgb\(130, 115, 93\)/);
 await gesture(drawer.left+130,drawer.top+20,drawer.left+40,drawer.top+20);await waitFor("!document.querySelector('#visitWhiteboard').classList.contains('wb-floating')");
 p=await pos();await gesture(p.left+p.width-3,p.top+p.height/2,p.left+p.width-3,p.top+p.height/2+160,370);
 const moved=await pos();const saved=await ev("localStorage.getItem('lili-whiteboard-handle-position-v1')");assert(moved.top>p.top+110);assert(Number(saved)>.35);
 await touch('touchStart',moved.left+moved.width-3,moved.top+moved.height/2);await sleep(25);await touch('touchEnd',0,0);await waitFor("document.querySelector('#visitWhiteboard').classList.contains('wb-floating')");
 await click('收起',0,"document.querySelector('#visitWhiteboard')");await waitFor("!document.querySelector('#visitWhiteboard').classList.contains('wb-floating')");
 const oldPageTime=await ev("performance.timeOrigin");await send('Page.reload');await waitFor(`performance.timeOrigin!==${oldPageTime} && (!!document.querySelector('#nav')||[...document.querySelectorAll('button,strong')].some(b=>b.textContent.trim()==='QA握把家庭'||b.tagName==='BUTTON'&&b.textContent.includes('QA握把家庭')))`);
 await ev("(()=>{if(!document.querySelector('#nav')){const target=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA握把家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA握把家庭');if(!target)throw Error('family list not ready');target.click();}})()");await waitFor("document.body.innerText.includes('預約安排')");await click('照護資料');
 await ev(`window.scrollTo(0,document.querySelector('${pet}').getBoundingClientRect().top+scrollY+30)`);await waitFor("!document.querySelector('.wb-float-tab').hidden");p=await pos();assert(Math.abs(p.top-moved.top)<3);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});await sleep(150);p=await pos();assert(Math.abs(p.left)<1&&Math.abs(p.width-18)<1&&Math.abs(p.height-56)<1);assert(await ev('document.documentElement.scrollWidth <= innerWidth'));
 const data=await ev("(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.136');return (await storeDB(await openDB()).all())[0]})()");assert.equal(data.rev,1);assert.equal(data.f.quickNotes,'QA速記');assert.deepEqual(errors,[]);console.log('PASS: flush semitransparent grip, upper position, edit hints hidden, touch open/push back, move/reload, narrow mobile, unchanged family');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
