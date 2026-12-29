// Isolated synthetic family, local server and temporary Chrome profile only. Run manually with Node 22+ and Google Chrome.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const profile=await mkdtemp(join(tmpdir(),'lili-drive-entry-isolated-'));
const server=spawn('python3',['-m','http.server','18789','--bind','127.0.0.1','--directory',fileURLToPath(new URL('../docs/',import.meta.url))],{stdio:'ignore'});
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
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.__driveQA={calls:[],auth:[],mode:'denied'};
 window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:o=>{window.__driveQA.auth.push({client:c.client_id,scope:c.scope,include:c.include_granted_scopes,hint:c.hint,prompt:o.prompt,gesture:navigator.userActivation.isActive});if(window.__driveQA.mode==='denied')c.callback({error:'access_denied'});else c.callback({scope:c.scope,access_token:'fixture-only',expires_in:3600});}})}}};
 const originalFetch=window.fetch;
 window.fetch=(url,opt={})=>{const u=new URL(String(url),location.href);if(u.hostname==='www.googleapis.com'){const qa=window.__driveQA;qa.calls.push({path:u.pathname,q:u.searchParams.get('q'),method:opt.method||'GET',auth:opt.headers?.Authorization});if(opt.method&&opt.method!=='GET')throw Error('unexpected write');const data=u.pathname.endsWith('/about')?{user:{emailAddress:qa.mode==='wrong'?'wrong@example.invalid':'petsitterlili2025@gmail.com'},storageQuota:{}}:u.pathname.endsWith('/files')?{files:u.searchParams.get('q').includes('root-v1')?[{id:'fixture-root'}]:[]} :null;if(!data)throw Error('unexpected Google request '+u.pathname);return Promise.resolve(new Response(JSON.stringify(data),{status:200}));}return originalFetch(url,opt);};
 `});
 await send('Page.navigate',{url:'http://127.0.0.1:18789/'});await waitFor("typeof document.querySelector('#cloud')?.onclick==='function'");
 // Configured entry must call the OAuth client directly in the initial click handler.
 await ev("document.querySelector('#cloud').click()");
 assert.equal(await ev("window.__driveQA.auth.length"),1);assert.equal(await ev("document.querySelector('#setup').open"),false);
 await waitFor("!document.querySelector('#cloud').disabled");assert.equal(await ev("window.__driveQA.calls.length"),0);
 assert(await ev("window.__driveQA.auth.every(a=>a.scope==='https://www.googleapis.com/auth/drive.file'&&a.include===false&&a.hint==='petsitterlili2025@gmail.com'&&a.prompt===''&&a.gesture)"));
 const client=await ev("window.LILI_CONFIG.googleClientId");
 // Missing configuration preserves fallback. User may also go deliberately to the old setting.
 await ev("window.LILI_CONFIG={};localStorage.removeItem('liliOAuthClientId');document.querySelector('#cloud').click()");
 assert.equal(await ev("document.querySelector('#setup').open"),true);assert.equal(await ev("window.__driveQA.auth.length"),1);
 await ev("document.querySelector('#closeSetup').click()");
 await ev("document.querySelector('#menuOpen').click();document.querySelector('#advancedMaintenance').open=true;document.querySelector('#driveSetup').click()");
 assert.equal(await ev("document.querySelector('#appMenu').open&&document.querySelector('#setup').open"),true);
 await ev("document.querySelector('#closeSetup').click();document.querySelector('#menuClose').click()");
 // Wrong account still stops before listing Drive folders.
 await ev("window.LILI_CONFIG={googleClientId:"+JSON.stringify(client)+"};window.__driveQA.mode='wrong';document.querySelector('#cloud').click()");
 await waitFor("!document.querySelector('#cloud').disabled&&document.querySelector('#toast').textContent.includes('請使用保姆帳號')");
 assert.deepEqual(await ev("window.__driveQA.calls.map(x=>x.path)"),['/drive/v3/about']);
 assert.equal(await ev("document.querySelector('#setup').open"),false);
 // Accepted fixed account follows unchanged Drive root/family/brand reads.
 await ev("window.__driveQA.mode='ok';document.querySelector('#cloud').click()");
 await waitFor("document.querySelector('#connection').textContent.includes('已連接保姆 Google Drive')&&document.querySelector('#cloud').disabled");
 await waitFor("window.__driveQA.calls.some(x=>x.q?.includes('brand-v1'))");
 assert(await ev("window.__driveQA.calls.some(x=>x.q?.includes('root-v1'))&&window.__driveQA.calls.some(x=>x.q?.includes('family-v1'))"));
 assert(await ev("window.__driveQA.calls.every(x=>x.method==='GET'&&x.auth==='Bearer fixture-only')"));
 assert.equal(await ev("document.querySelector('#setup').open"),false);assert.equal(await ev("document.querySelector('#driveSetup').disabled"),true);
 assert.deepEqual(prompts,[]);assert.deepEqual(errors,[]);
 console.log('PASS: single-click OAuth in user gesture; configured fallback and advanced setting, denial and wrong-account rejection, same scope and Drive root/family/brand read path, no writes');
}finally{ws?.close();chrome.kill();server.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
