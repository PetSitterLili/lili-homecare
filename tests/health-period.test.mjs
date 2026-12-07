import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,normalize,noteSpecs,noteRows,writeNoteRows,noteCycle,bindPendingNotes,activeFamily,tasks,warnings,currentHealthStatus,setCurrentHealthStatus,petHealthLines} from '../docs/workspace-model.mjs';
import {buildPDF} from '../docs/plan-pdf.mjs';
test('long-term and current health remain independent; expired instructions stay historical',()=>{
 const f=fresh();f.name='虛構家庭';const p={id:'p',name:'測試貓',health:'舊過敏及用藥混寫',longHealthStatus:'健康寶寶',longHealthNote:'長期記錄'};f.groups.cat.pets.push(p);
 f.booking.dates='2026/12/10';setCurrentHealthStatus(f,p,'需要處置');
 const spec=noteSpecs(f).find(s=>s.obj===p&&s.key==='currentTreatment');
 assert.equal(spec.periodOnly,true);
 writeNoteRows(spec,[{id:'t',text:'本期用藥',flag:true,temp:true,cycle:noteCycle(f),closed:false}]);
 p.currentObservation='本期觀察';
 assert.equal(currentHealthStatus(f,p),'需要處置');assert.equal(tasks(f).some(t=>t.detail==='本期用藥'),true);
 const n=normalize(f);assert.equal(n.groups.cat.pets[0].health,p.health);
 assert.equal(n.groups.cat.pets[0].longHealthStatus,'健康寶寶');
 assert.equal(activeFamily(n).groups.cat.pets[0].currentTreatment,'本期用藥');
 f.booking.dates='2026/12/20';assert.equal(currentHealthStatus(f,p),'');
 assert.equal(activeFamily(f).groups.cat.pets[0].currentTreatment,'');
 assert.equal(tasks(f).some(t=>t.detail==='本期用藥'),false);
 assert.ok(warnings(f).some(x=>x.includes('上期指示待確認')));
 assert.ok(warnings(f).some(x=>x.includes('本期健康照護待確認')));
 assert.equal(p.currentTreatment,'本期用藥');assert.equal(p.health,'舊過敏及用藥混寫');
 const a=activeFamily(f);assert.ok(petHealthLines(a,a.groups.cat.pets[0]).some(([l,t])=>l.includes('尚未分類')&&t===p.health));
});
test('pending status and rows bind to the first saved booking',()=>{
 const f=fresh();const p={id:'p',name:'測試貓'};f.groups.cat.pets.push(p);
 setCurrentHealthStatus(f,p,'觀察即可');const s=noteSpecs(f).find(s=>s.key==='currentObservation');
 writeNoteRows(s,[{id:'o',text:'觀察食慾',flag:true,temp:true,cycle:'',closed:false}]);
 f.booking.dates='2026/12/10';bindPendingNotes(f);assert.equal(p.currentHealthCycle,noteCycle(f));assert.equal(noteRows(s)[0].cycle,noteCycle(f));assert.equal(currentHealthStatus(f,p),'觀察即可');
 f.booking.dates='2026/12/11';assert.equal(currentHealthStatus(f,p),'');assert.equal(tasks(f).length,0);
});
test('PDF labels long/current/legacy separately and omits expired treatment',async()=>{
 const oldI=globalThis.Image,oldD=globalThis.document;globalThis.Image=class{width=360;height=341;async decode(){}};
 globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*7};},fillText(){}};return {getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='};}};
 try{const f=fresh();f.name='樣本';const p={id:'p',name:'姆姆',health:'舊資料',longHealthStatus:'健康寶寶',longHealthNote:'長期觀察'};f.groups.cat.pets.push(p);f.booking.dates='2026/12/10';setCurrentHealthStatus(f,p,'需要處置');
 const s=noteSpecs(f).find(s=>s.key==='currentTreatment');writeNoteRows(s,[{id:'t',text:'限定本期用藥',flag:true,temp:true,cycle:noteCycle(f),closed:false}]);
 f.hospital='樣本醫院';const before=JSON.stringify(f);let d=(await buildPDF(f)).drawnText.join('\n');
 for(const t of ['長期健康概況','健康寶寶','本期健康照護','需要處置','本期醫療處置','限定本期用藥','尚未分類','舊資料','樣本醫院'])assert.ok(d.includes(t),t);
 assert.equal(JSON.stringify(f),before);f.booking.dates='2026/12/11';d=(await buildPDF(f)).drawnText.join('\n');assert.ok(!d.includes('限定本期用藥'));assert.ok(!d.includes('需要處置'));
 }finally{globalThis.Image=oldI;globalThis.document=oldD;}
});
