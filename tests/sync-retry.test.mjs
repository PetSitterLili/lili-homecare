import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DriveStore,digest,syncDifferences} from '../docs/drive.mjs';

// Exercise the actual workspace sync function, not a rewritten approximation.
const source=(await readFile(new URL('../docs/workspace.mjs',import.meta.url),'utf8')).split('\n').find(s=>s.startsWith('async function sync(record)'));
const original={id:'fixture-only',name:'虛構家庭',photos:[],note:'A'};
async function fixture(){
 let cloud=structuredClone(original),version=1,loads=0,writes=0,failOn=new Set(),failPutBefore=false,race=false,stored;
 const drive=new DriveStore();drive.conditionalVerified=true;drive.backupTimes.set('file-test',Date.now());
 drive.load=async()=>{loads++;if(failOn.has(loads))throw Error('模擬網路中斷');return {data:structuredClone(cloud),base:await digest(cloud),version:String(version),etag:'mock-'+version};};
 drive.request=async(path,opts)=>{
   if(opts?.method!=='PUT')throw Error('unexpected mock operation');
   if(race){race=false;cloud={...cloud,note:'external'};version++;throw Object.assign(Error('conditional'),{status:412});}
   assert.equal(opts.headers['If-Match'],'mock-'+version);
   if(failPutBefore){failPutBefore=false;throw Error('模擬送出失敗');}
   cloud=JSON.parse(await opts.body.get('file').text());version++;writes++;return {id:'file-test',version:String(version)};
 };
 const record={id:original.id,f:structuredClone(original),remote:{id:'file-test',base:await digest(original),version:'1'},rev:1,syncedRev:1};
 stored=structuredClone(record);
 const blocked=new Set(),failures=new Map();
 const persist=async r=>{stored=structuredClone(r);};
 // Inject only mock dependencies; the real sync and DriveStore.save are used.
 const syncFactory=new Function('drive','digest','blocked','failures','persist',
   `let syncBusy=false,activeSyncId=null,localChain=Promise.resolve(),syncTimer,entry=null;
    const ready=()=>true,status=()=>{},list=()=>{},toast=()=>{},schedule=()=>{},drain=()=>{},forgetGrant=()=>{},sessionMessage=()=>{},setTimeout=()=>0,clearTimeout=()=>{};
    ${source};return sync;`);
 const sync=syncFactory(drive,digest,blocked,failures,persist);
 const edit=note=>{record.f.note=note;record.rev++;};
 return {drive,record,edit,sync:()=>sync(record),failOn,blocked,cloud:()=>structuredClone(cloud),loads:()=>loads,writes:()=>writes,stored:()=>structuredClone(stored),failBefore:()=>{failPutBefore=true;},race:()=>{race=true;},external:()=>{cloud={...cloud,note:'external'};version++;}};
}
test('lost acknowledgement + next preflight network failure keeps earlier attempted hash',async()=>{
 const f=await fixture();f.edit('B');f.failOn.add(2);await f.sync();
 assert.equal(f.cloud().note,'B');const pending=f.stored().attemptBase;
 assert.equal(pending,await digest({...original,note:'B'}));
 f.edit('C');f.failOn.add(3);await f.sync();
 assert.equal(f.stored().attemptBase,pending);assert.equal(f.writes(),1);
 await f.sync();
 assert.equal(f.cloud().note,'C');assert.equal(f.record.syncedRev,f.record.rev);
 assert.equal(f.stored().attemptBase,undefined);assert.equal(f.blocked.size,0);assert.equal(f.writes(),2);
});
test('persisted previous acknowledged cloud becomes baseline before a new uncertain write',async()=>{
 const f=await fixture();f.edit('B');f.failOn.add(2);await f.sync();
 f.edit('C');f.failBefore();await f.sync();
 assert.equal(f.stored().remote.base,await digest({...original,note:'B'}));
 assert.equal(f.stored().attemptBase,await digest({...original,note:'C'}));
 f.edit('D');await f.sync();assert.equal(f.cloud().note,'D');assert.equal(f.writes(),2);assert.equal(f.blocked.size,0);
});
test('genuine cloud edit after uncertain write still blocks and keeps local data',async()=>{
 const f=await fixture();f.edit('B');f.failOn.add(2);await f.sync();f.edit('C');f.external();await f.sync();
 assert.equal(f.cloud().note,'external');assert.equal(f.record.f.note,'C');assert.equal(f.writes(),1);assert(f.blocked.has(f.record.id));assert.match(f.record.syncError,/衝突/);
});
test('real racing conditional rejection is not bypassed',async()=>{
 const f=await fixture();f.edit('B');f.race();await f.sync();
 assert.equal(f.cloud().note,'external');assert.equal(f.writes(),0);assert(f.blocked.has(f.record.id));
});
test('already saved identical contents do not repeat an upload',async()=>{
 const f=await fixture();f.edit('B');f.failOn.add(2);await f.sync();await f.sync();
 assert.equal(f.writes(),1);assert.equal(f.record.syncedRev,f.record.rev);assert.equal(f.record.attemptBase,undefined);
});
test('comparison reports changed nested data, missing vs null, metadata, and does not mutate',()=>{
 const a={groups:{cat:{wash:{note:'本機'}}},updatedAt:'1',rows:[null,'old']},b={groups:{cat:{wash:{note:'雲端'}}},updatedAt:'2',rows:[null],added:null};
 const a0=structuredClone(a),b0=structuredClone(b),d=syncDifferences(a,b);
 assert.deepEqual(d.map(x=>x.path.join('/')),['added','groups/cat/wash/note','rows/1','updatedAt']);
 assert.equal(d[0].hasLocal,false);assert.equal(d[0].cloud,null);
 assert.equal(d[1].local,'本機');assert.equal(d[1].cloud,'雲端');
 assert.deepEqual(a,a0);assert.deepEqual(b,b0);assert.deepEqual(syncDifferences(a,a),[]);
});
test('failed local intent persistence aborts original write',async()=>{
 const f=await fixture();await assert.rejects(f.drive.save({...original,note:'B'},f.record.remote,'family-v1',undefined,undefined,true,async()=>{throw Error('本機儲存失敗');}),/本機儲存失敗/);
 assert.equal(f.writes(),0);assert.equal(f.cloud().note,'A');
});
