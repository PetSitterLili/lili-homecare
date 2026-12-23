import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,readProfile,retainedCareFieldState,retainedScalarFieldState,planWashLegacyStatusRemoval,washPresence,pendingIntakeEntries,planPendingIntakeEdit,sourceKey} from '../docs/workspace-model.mjs';
const row=(id,text,extra={})=>({id,text,flag:false,temp:false,cycle:'',closed:false,...extra});
test('legacy wash remark can be removed without activating the current supply; a real explicit choice stays intact',()=>{
 for(const [spongePresence,sponge,before,after] of [[undefined,'與人共用','有',''],['','與人共用','',''],['無','與人共用','無','無'],['有','有，使用方式待確認','有','有'],[undefined,'不使用','','']]){
  const w={spongePresence,sponge,spongeLocation:'新位置',spongeFeature:'新特徵',soap:'不使用'},original=structuredClone(w);
  const plan=planWashLegacyStatusRemoval(w,'sponge');
  assert.equal(plan.effectiveBefore,before);assert.equal(plan.effectiveAfter,after);assert.deepEqual(w,original);
  const changed={...w,[plan.key]:''};assert.equal(washPresence(changed,'sponge'),after);assert.equal(changed.spongePresence,spongePresence);assert.equal(changed.spongeLocation,'新位置');assert.equal(changed.soap,'不使用');
 }
});
test('unexpected row metadata on a scalar is protected, even if it exactly agrees with readable legacy text',()=>{
 const w={sponge:'與人共用',careNoteRows_sponge:JSON.stringify([row('historical','與人共用',{closed:true})])};
 assert.deepEqual(retainedCareFieldState(w,'sponge'),{hasContent:true,needsReview:false});
 assert.deepEqual(retainedScalarFieldState(w,'sponge'),{hasContent:true,needsReview:true});
 assert.throws(()=>planWashLegacyStatusRemoval(w,'sponge'),/核對原文/);
 assert.throws(()=>planWashLegacyStatusRemoval({sponge:'與人共用',careNoteRows_sponge:'broken'},'sponge'));
 assert.throws(()=>planWashLegacyStatusRemoval({sponge:'有'},'sponge'));
 assert.throws(()=>planWashLegacyStatusRemoval({sponge:'與人共用'},'__proto__'));
 assert.equal(w.sponge,'與人共用');
 assert.deepEqual(retainedScalarFieldState({v:' ',careNoteRows_v:JSON.stringify([row('empty','')])},'v'),{hasContent:false,needsReview:false});
});
test('pending intake is a separate checklist and clearing selected fields keeps original reply, service history, booking and unrelated data',()=>{
 const family=fresh();
 family.profile=readProfile({intakeOriginal:'原始回覆要完整保留',intakeDates:'待確認日期',intakeVisits:'1 趟',intakeService:'生活照顧',intakeHomeVisit:'先家訪',intakePetNotes:'待問清楚',known:'先前資訊',firstServiceDate:'2026-12-01',referral:'推薦'});
 family.profile.unknownRetained='保留';family.booking.dates='2026/12/24';family.groups.cat.pets=[{name:'虛構貓'}];
 const before=structuredClone(family),key=sourceKey(family),entries=pendingIntakeEntries(family.profile);
 assert.equal(entries.length,6);assert.ok(!entries.some(x=>x.key==='intakeOriginal'));
 const plan=planPendingIntakeEdit(family.profile,[{key:'intakeDates',expected:'待確認日期',value:'   '},{key:'intakeVisits',expected:'1 趟',value:'2 趟'}]);
 assert.deepEqual(plan.changed,['intakeDates','intakeVisits']);assert.deepEqual(family,before);
 family.profile=plan.profile;assert.equal(family.profile.intakeDates,'');assert.equal(family.profile.intakeVisits,'2 趟');assert.equal(pendingIntakeEntries(family.profile).length,5);
 const done=planPendingIntakeEdit(family.profile,pendingIntakeEntries(family.profile).map(x=>({key:x.key,expected:x.value,value:''})));
 family.profile=done.profile;assert.deepEqual(pendingIntakeEntries(family.profile),[]);assert.equal(family.profile.intakeOriginal,before.profile.intakeOriginal);assert.equal(family.profile.firstServiceDate,before.profile.firstServiceDate);assert.equal(family.profile.unknownRetained,'保留');assert.equal(sourceKey(family),key);assert.deepEqual(family.booking,before.booking);
});
test('pending checklist refuses stale, unknown, duplicated and anomalous updates without mutating any fields',()=>{
 const p={intakeOriginal:'保留',intakeDates:'今天',intakeVisits:'一趟',known:7,careNoteRows_intakeService:'broken'};
 const before=structuredClone(p);
 assert.deepEqual(pendingIntakeEntries(p).filter(x=>x.needsReview).map(x=>x.key),['intakeService','known']);
 for(const bad of [
 [{key:'intakeOriginal',expected:'保留',value:''}],
 [{key:'intakeDates',expected:'舊日期',value:''}],
 [{key:'intakeDates',expected:'今天',value:''},{key:'intakeVisits',expected:'錯誤',value:''}],
 [{key:'intakeDates',expected:'今天',value:''},{key:'intakeDates',expected:'今天',value:''}],
 [{key:'known',expected:'7',value:''}],
 [{key:'intakeService',expected:'',value:''}],
 [{key:'__proto__',expected:'',value:''}]
 ]){assert.throws(()=>planPendingIntakeEdit(p,bad));assert.deepEqual(p,before);}
});
test('untouched multiline intake text is kept verbatim, original-only households have no pending checklist',()=>{
 const p={intakeDates:'  12/24\n 12/25 ',intakeOriginal:'原始'};
 const plan=planPendingIntakeEdit(p,[{key:'intakeDates',expected:p.intakeDates,value:p.intakeDates}]);
 assert.deepEqual(plan.changed,[]);assert.deepEqual(plan.profile,p);
 assert.deepEqual(pendingIntakeEntries({intakeOriginal:'家長原文'}),[]);
});
