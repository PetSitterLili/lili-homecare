// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-retirement-isolated-'));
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
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['https://*','http://accounts.google.com/*']});await send('Page.navigate',{url:'http://127.0.0.1:18765/'});await waitFor("document.body?.innerText.includes('新增家庭')");


 const fId=await ev(`(async()=>{const {fresh,noteSpecs,writeNoteRows}=await import('./workspace-model.mjs?v=2.0.1126.136');const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.136');const f=fresh();f.name='QA退場家庭';f.profile={intakeOriginal:'QA不可清除的原始家長回覆',intakeDates:'QA待核對日期',intakeVisits:'QA每日兩趟',known:'QA先前資訊',firstServiceDate:'2026-12-01',referral:'QA推薦'};f.booking.dates='2026/12/24';const g=f.groups.cat;g.pets=[{id:'pet-1',name:'QA貓',longHealthStatus:'健康寶寶'}];g.wash.spongePresence='無';g.wash.sponge='不使用';g.wash.soap='與人共用';const row=(id,text,closed=false)=>({id,text,flag:false,temp:false,cycle:'',closed});for(const [k,rows] of [['spongeFeature',[row('sf','舊菜瓜布品牌')]],['spongeLocation',[row('sl','舊菜瓜布位置')]],['soapRemark',[row('sr','不可清除的歷史備註',true)]]])writeNoteRows(noteSpecs(f).find(s=>s.obj===g.wash&&s.key===k),rows);await storeDB(await openDB()).put('families',{id:f.id,f,rev:1,syncedRev:0});return f.id;})()`);
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA退場家庭')");
 await ev("([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA退場家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA退場家庭')).click()");
 await waitFor("document.body.innerText.includes('預約安排')");
 const openBy=(label,scope='document')=>ev(`(()=>{const el=[...${scope}.querySelectorAll('details')].find(x=>x.querySelector(':scope > summary')?.textContent.includes(${JSON.stringify(label)}));if(!el)throw Error('missing details '+${JSON.stringify(label)});el.open=true})()`);
 const profileHas=t=>ev(`document.querySelector('.profile-panel').textContent.includes(${JSON.stringify(t)})`);
 const readSaved=()=>ev(`(async()=>{const {openDB,storeDB}=await import('./drafts.mjs?v=2.0.1126.136');return (await storeDB(await openDB()).all()).find(x=>x.id==='${fId}').f})()`);
 const confirm=async yes=>{await waitFor("document.querySelector('#confirm').open");await ev("document.querySelector('#"+(yes?'yesConfirm':'cancelConfirm')+"').click()");await sleep(180);};
 assert.ok(await profileHas('家訪前待確認需求（內部）'));assert.ok(await profileHas('家訪前原始回覆（內部留存）'));
 await openBy('家訪前待確認需求','document.querySelector(".profile-panel")');await click('整理待確認需求');
 await waitFor("!!document.querySelector('dialog[open] textarea[aria-label=服務日期]')");
 const setBlank=key=>ev(`document.querySelector('dialog[open] textarea[aria-label="'+${JSON.stringify(key)}+'"]').value=''`);
 await setBlank('服務日期');await click('保存整理結果');await confirm(false);
 // Cancelling the save and then closing the edit dialog leaves stored data unchanged.
 await click('關閉／取消',0,'document.querySelector("dialog[open]:not(#confirm)")');assert.equal((await readSaved()).profile.intakeDates,'QA待核對日期');
 await openBy('家訪前待確認需求','document.querySelector(".profile-panel")');await click('整理待確認需求');await setBlank('服務日期');await click('保存整理結果');await confirm(true);
 await waitFor("!document.querySelector('.profile-panel').textContent.includes('QA待核對日期')");assert.ok(await profileHas('QA每日兩趟'));assert.ok(await profileHas('QA不可清除的原始家長回覆'));
 await openBy('家訪前待確認需求','document.querySelector(".profile-panel")');await click('整理待確認需求');await click('全部清空待確認項目');await click('保存整理結果');await confirm(true);
 await waitFor("!document.querySelector('.profile-panel').textContent.includes('家訪前待確認需求（內部）')");assert.ok(await profileHas('QA不可清除的原始家長回覆'));
 await click('照護資料');const wash='[data-care-block=cat-wash]';await waitFor(`!!document.querySelector('${wash}')`);
 await click('編輯',0,`document.querySelector('${wash}')`);
 const washHas=t=>ev(`document.querySelector('${wash}').textContent.includes(${JSON.stringify(t)})`);
 assert.ok(await washHas('留存用品細節（非現行）'));
 await openBy('留存用品細節（非現行）',`document.querySelector('${wash}')`);
 assert.ok(await ev(`document.querySelector('${wash} textarea[aria-label="菜瓜布特徵／品牌"]').readOnly`));
 assert.ok(await ev(`document.querySelector('${wash} select[aria-label="寵物菜瓜布有無"]').value==='無'`));
 // Each inactive entry can be explicitly removed, no need to activate the supply.
 for(const text of ['舊菜瓜布品牌','舊菜瓜布位置']){
  await ev(`(()=>{const el=[...document.querySelectorAll('${wash} textarea')].find(x=>x.value===${JSON.stringify(text)});const b=el.closest('.care-note-row').querySelector('button[aria-label="清除已整理的留存備註"]');if(!b)throw Error('missing cleanup button');b.click();})()`);await confirm(true);
 }
 await click('完成編輯',0,`document.querySelector('${wash}')`);assert.ok(!await washHas('留存用品細節（非現行）'));assert.ok(await washHas('沒有寵物菜瓜布'));
 await click('編輯',0,`document.querySelector('${wash}')`);await openBy('原有菜瓜布備註',`document.querySelector('${wash}')`);await click('清除已整理的舊狀態',0,`[...document.querySelectorAll('${wash} details')].find(x=>x.querySelector(':scope > summary')?.textContent.includes('原有菜瓜布備註'))`);await confirm(true);
 assert.ok(!await washHas('原有菜瓜布備註'));assert.ok(await ev(`document.querySelector('${wash} select[aria-label="寵物菜瓜布有無"]').value==='無'`));
 await openBy('原有洗碗精備註',`document.querySelector('${wash}')`);await click('清除已整理的舊狀態',0,`[...document.querySelectorAll('${wash} details')].find(x=>x.querySelector(':scope > summary')?.textContent.includes('原有洗碗精備註'))`);
 await waitFor("document.querySelector('#confirm').open");assert.ok(await ev("document.querySelector('#confirmText').textContent.includes('尚未確認')"));await confirm(false);assert.ok(await washHas('與人共用'));
 await click('清除已整理的舊狀態',0,`[...document.querySelectorAll('${wash} details')].find(x=>x.querySelector(':scope > summary')?.textContent.includes('原有洗碗精備註'))`);await confirm(true);
 assert.ok(!await washHas('原有洗碗精備註'));assert.ok(await ev(`document.querySelector('${wash} select[aria-label="寵物洗碗精有無"]').value===''`));
 await openBy('留存用品細節（非現行）',`document.querySelector('${wash}')`);
 assert.ok(await ev(`(()=>{const t=[...document.querySelectorAll('${wash} textarea')].find(x=>x.value==='不可清除的歷史備註');return !!t&&t.readOnly&&!t.closest('.care-note-row').querySelector('button[aria-label="清除已整理的留存備註"]')})()`));
 await click('完成編輯',0,`document.querySelector('${wash}')`);assert.ok(await washHas('不可清除的歷史備註'));
 await sleep(1500);const saved=await readSaved();const w=saved.groups.cat.wash;
 assert.equal(w.spongePresence,'無');assert.equal(w.sponge,'');assert.equal(w.spongeFeature,'');assert.equal(w.spongeLocation,'');assert.equal(w.soap,'');assert.ok(!w.soapPresence);assert.equal(w.soapRemark,'不可清除的歷史備註');
 assert.equal(saved.profile.intakeDates,'');assert.equal(saved.profile.intakeVisits,'');assert.equal(saved.profile.known,'');assert.equal(saved.profile.intakeOriginal,'QA不可清除的原始家長回覆');assert.equal(saved.profile.firstServiceDate,'2026-12-01');assert.equal(saved.profile.referral,'QA推薦');assert.equal(saved.booking.dates,'2026/12/24');
 await send('Page.reload');await waitFor("document.body?.innerText.includes('QA退場家庭')");
 await ev("(()=>{if(!document.querySelector('.profile-panel'))([...document.querySelectorAll('button')].find(b=>b.textContent.includes('QA退場家庭'))||[...document.querySelectorAll('strong')].find(b=>b.textContent==='QA退場家庭')).click()})()");
 if(!await ev("!!document.querySelector('.profile-panel')"))await click('預約與到府');
 await waitFor("!!document.querySelector('.profile-panel')");
 assert.ok(!await profileHas('家訪前待確認需求（內部）'));assert.ok(await profileHas('QA不可清除的原始家長回覆'));
 assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'));assert.deepEqual(errors,[]);console.log('PASS: pending intake partial/all/cancel, original reply and booking retained, inactive supplies cleanup without reactivation, legacy status clear and cancel, historical detail protected, reload persistence');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
