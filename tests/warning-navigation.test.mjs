import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,blanks,warningItems,warnings,expiredNoteWarnings,noteSpecs,writeNoteRows,manualReservation} from '../docs/workspace-model.mjs';
const note=(id,text)=>({id,text,flag:false,temp:true,cycle:'legacy:previous',closed:false});
function fixture(){
 const f=fresh();f.name='QA家庭';f.groups.cat.pets=[{id:'cat1',name:'同名',longHealthStatus:'健康寶寶'},{id:'cat2',name:'同名'}];f.groups.dog=blanks();f.groups.dog.pets=[{id:'dog1',name:'同名',longHealthStatus:'健康寶寶'}];
 f.booking.dates='2027/01/01';
 return f;
}
const add=(f,obj,key,rows)=>writeNoteRows(noteSpecs(f).find(s=>s.obj===obj&&s.key===key),rows);
test('expired notes carry exact species, field, pet and row identities without changing warning text',()=>{
 const f=fixture(),g=f.groups.cat;add(f,g.health,'note',[note('row-a','相同內容'),note('row-b','相同內容')]);add(f,f.groups.dog.pets[0],'currentTreatment',[note('dog-note','原醫療交代')]);add(f,g.toilet,'waste',[note('waste-row','原垃圾交代')]);add(f,f.contact,'guide',[note('guide-row','原位置指引')]);add(f,f,'carrierLocation',[note('carrier-row','原提籠位置')]);
 const before=JSON.stringify(f),items=warningItems(f),by=id=>items.find(x=>x.target?.rowId===id).target;
 assert.deepEqual(by('row-b'),{view:'edit',field:'note',rowId:'row-b',kind:'cat',block:'cat-health'});
 assert.deepEqual(by('dog-note'),{view:'edit',field:'currentTreatment',rowId:'dog-note',kind:'dog',petIndex:0,block:'dog-pet-dog1'});
 assert.equal(by('waste-row').block,'cat-waste');assert.equal(by('guide-row').view,'service');assert.equal(by('guide-row').block,'booking');assert.equal(by('carrier-row').block,'carrier');
 assert.deepEqual(warnings(f),items.map(x=>x.message));assert.equal(expiredNoteWarnings(f).length,6);assert.equal(JSON.stringify(f),before);
});
test('identically named pets have distinct health destinations and missing administrative data switches page',()=>{
 const f=fixture(),items=warningItems(f);
 const currents=items.filter(x=>x.message==='同名：本期健康照護待確認');
 assert.deepEqual(currents.map(x=>[x.target.kind,x.target.petIndex,x.target.block,x.target.field]),[['cat',0,'cat-pet-cat1','currentHealth'],['cat',1,'cat-pet-cat2','currentHealth'],['dog',0,'dog-pet-dog1','currentHealth']]);
 assert.equal(items.find(x=>x.target.field==='phone').target.view,'service');
 assert.equal(items.find(x=>x.target.field==='address').target.block,'booking');
 assert.equal(items.find(x=>x.target.field==='longHealth').target.petIndex,1);
});
test('pending booking, missing pets, shared health and companionship have navigable targets',()=>{
 const f=fresh();f.booking.services=['陪伴專案'];f.lineReservations=[manualReservation('pending-1',['2027-01-02'],[])];const items=warningItems(f);
 assert(items.some(x=>x.target.block==='reservation-source'));assert(items.some(x=>x.target.block==='petnav'));assert(items.some(x=>x.target.block==='cat-health'));assert(items.some(x=>x.target.block==='cat-play'));
 assert(items.some(x=>x.target.field==='familyName'));assert(items.some(x=>x.target.block==='media'));
});
