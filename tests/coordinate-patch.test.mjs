import test from 'node:test';
import assert from 'node:assert/strict';
import {routeMapHash,inspectCoordinatePatch,coordinateUpdate} from '../docs/route-planner.mjs';
const url='https://maps.app.goo.gl/QAfictionalPin',coord='23.480001,120.440001';
const record=(id,opts={})=>({id,rev:2,syncedRev:2,remote:{id:'qa-'+id,base:'unchanged'},f:{id,name:'QA '+id,profile:{mapUrl:url,routeDestination:'',lineUrl:'https://example.invalid',km:'8',...opts.profile},booking:{segments:['QA booking']},care:{note:'QA untouched'},photos:['qa-photo'],...opts.family}});
const row=async(id,origin=url,point=coord)=>({familyId:id,mapHash:await routeMapHash(origin),coordinate:point,method:'resolved_selected_pin'});
const packet=rows=>({format:'lili-route-coordinate-patch',version:1,rows});
test('only blank coordinates tied to unchanged source link are accepted, without mutating any family',async()=>{
 const records=[record('a'),record('b',{profile:{routeDestination:'23.4,120.4'}}),record('c',{profile:{mapUrl:'https://maps.app.goo.gl/QAother'}}),record('d',{family:{archived:true}}),record('e',{profile:{mapUrl:''}})];
 const before=JSON.stringify(records),plan=await inspectCoordinatePatch(packet(await Promise.all(['a','b','c','d','e','missing'].map(id=>row(id)))),records);
 assert.deepEqual(plan.accepted.map(x=>x.id),['a']);assert.equal(plan.skipped.length,5);assert.equal(JSON.stringify(records),before);
 const next=coordinateUpdate(records[0],plan.accepted[0],'2026-12-25T14:00:00.000Z');
 assert.equal(next.f.profile.routeDestination,coord);assert.equal(next.rev,3);assert.equal(next.syncedRev,2);assert.deepEqual(next.remote,records[0].remote);
 assert.deepEqual(next.f.profile,{...records[0].f.profile,routeDestination:coord});
 const original={...records[0].f,profile:next.f.profile,updatedAt:next.f.updatedAt};assert.deepEqual(next.f,original);
 assert.throws(()=>coordinateUpdate(next,plan.accepted[0]));assert.equal(records[0].f.profile.routeDestination,'');
});
test('do not overwrite a contradiction with already parseable map or duplicate IDs',async()=>{
 const map='https://www.google.com/maps?q=23.48,120.44',r=record('a',{profile:{mapUrl:map}});
 const mismatch=await inspectCoordinatePatch(packet([await row('a',map,'23.49,120.45')]),[r]);assert.equal(mismatch.accepted.length,0);
 const yes=await inspectCoordinatePatch(packet([await row('a',map,'23.48,120.44')]),[r]);assert.equal(yes.accepted.length,1);
 assert.equal((await inspectCoordinatePatch(packet([await row('a',map,'23.48,120.44')]),[r,structuredClone(r)])).accepted.length,0);
});
test('malformed, duplicated, out-of-range, or invalid evidence rows fail closed',async()=>{
 const r=record('a'),a=await row('a');
 await assert.rejects(inspectCoordinatePatch(packet([a,a]),[r]));
 await assert.rejects(inspectCoordinatePatch(packet([{...a,coordinate:'0,0'}]),[r]));
 await assert.rejects(inspectCoordinatePatch(packet([{...a,mapHash:'bad'}]),[r]));
 await assert.rejects(inspectCoordinatePatch(packet([{...a,method:'guessed address'}]),[r]));
 assert.equal(r.f.profile.routeDestination,'');
});
