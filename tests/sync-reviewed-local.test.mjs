import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveStore,digest} from '../docs/drive.mjs';

async function fixture(){
 const old={id:'synthetic-family',name:'虛構家庭',note:'舊雲端'},local={...old,note:'本機正確'},drive=new DriveStore();
 let cloud=structuredClone(old),version=2,copy=null,originalWrites=0,copies=0,probes=0,failCopy=false,corruptCopy=false,race=false;
 const remote={id:'synthetic-file',base:await digest({...old,note:'even older'}),version:'1'};
 const reviewed={id:remote.id,familyId:old.id,base:await digest(old),version:'2',etag:'etag-2'};
 drive.conditionalVerified=true;
 drive.backupTimes.set(remote.id,Date.now()); // explicit choice still requires new copy
 drive.load=async id=>{const data=id==='recovery'?copy:cloud;if(!data)throw Error('missing fixture');return {data:structuredClone(data),base:await digest(data),version:id==='recovery'?'1':String(version),etag:id==='recovery'?'copy-etag':'etag-'+version};};
 drive.request=async (path,opts)=>{
  if(opts.method==='POST'&&path.includes('/copy?')){if(failCopy)throw Error('backup unavailable');copies++;copy=structuredClone(cloud);if(corruptCopy)copy.note='wrong';return{id:'recovery'};}
  if(opts.method==='PUT'&&path.includes('/recovery?')){probes++;assert.equal(opts.headers['If-Match'],'"lili-invalid-precondition"');throw Object.assign(Error('precondition'),{status:412});}
  if(opts.method==='PUT'&&path.includes('/synthetic-file?')){if(race){cloud.note='concurrent cloud update';version++;throw Object.assign(Error('race'),{status:412});}assert.equal(opts.headers['If-Match'],'etag-'+version);originalWrites++;cloud=JSON.parse(await opts.body.get('file').text());version++;return{id:remote.id,version:String(version)};}
  throw Error('Unexpected request '+path);
 };
 let intents=[];
 return {drive,old,local,remote,reviewed,cloud:()=>structuredClone(cloud),copy:()=>structuredClone(copy),counts:()=>({copies,originalWrites,probes}),intents,save:(data=local,review=reviewed)=>drive.save(data,remote,'family-v1',undefined,undefined,false,async(o,h)=>intents.push({o,h}),review),external:(note)=>{cloud.note=note;version++;},failCopy:()=>failCopy=true,corruptCopy:()=>corruptCopy=true,race:()=>race=true};
}
test('reviewed local overwrites same family/file only after fresh verified recovery and persisted intent',async()=>{
 const f=await fixture();const saved=await f.save();assert.equal(saved.id,f.remote.id);assert.deepEqual(f.cloud(),f.local);assert.deepEqual(f.copy(),f.old);assert.deepEqual(f.counts(),{copies:1,originalWrites:1,probes:0});assert.equal(f.intents[0].o.base,f.reviewed.base);assert.equal(f.intents[0].h,await digest(f.local));
});
test('changed cloud after comparison is rejected before recovery or write',async()=>{
 const f=await fixture();f.external('unreviewed');await assert.rejects(f.save(),/重新查看差異/);assert.equal(f.cloud().note,'unreviewed');assert.equal(f.counts().copies,0);assert.equal(f.counts().originalWrites,0);
});
test('metadata-only version change after comparison still requires a new review',async()=>{
 const f=await fixture();f.external(f.old.note);await assert.rejects(f.save(),/重新查看差異/);assert.equal(f.counts().copies,0);
});
test('failed, wrong, or unverified recovery aborts overwrite',async()=>{
 for(const kind of ['failCopy','corruptCopy']){const f=await fixture();f[kind]();await assert.rejects(f.save());assert.deepEqual(f.cloud(),f.old);assert.equal(f.counts().originalWrites,0);assert.equal(f.intents.length,0);}
});
test('real conditional race cannot silently retry or overwrite changed cloud',async()=>{
 const f=await fixture();f.race();await assert.rejects(f.save(),e=>e.status===412);assert.equal(f.cloud().note,'concurrent cloud update');assert.equal(f.counts().originalWrites,0);assert.deepEqual(f.copy(),f.old);
});
test('identical cloud and local need no copy or write after review',async()=>{
 const f=await fixture();await f.save(f.old);assert.deepEqual(f.counts(),{copies:0,originalWrites:0,probes:0});
});
test('review applies to no other family, file, or role',async()=>{
 const f=await fixture();await assert.rejects(f.save({...f.local,id:'other'}),/無法安全/);await assert.rejects(f.save(f.local,{...f.reviewed,id:'other-file'}),/無法安全/);assert.equal(f.counts().originalWrites,0);
});
test('initial conditional probe is retained and must reject invalid precondition',async()=>{
 const f=await fixture();f.drive.conditionalVerified=false;await f.save();assert.deepEqual(f.counts(),{copies:1,originalWrites:1,probes:1});assert.deepEqual(f.copy(),f.old);
});
