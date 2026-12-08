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
 const a=activeFamily(f);assert.ok(petHealthLines(a,a.groups.cat.pets[0]).some(([l,t])=>l.includes('原有照護備註')&&t===p.health));
});
test('pending status and rows bind to the first saved booking',()=>{
 const f=fresh();const p={id:'p',name:'測試貓'};f.groups.cat.pets.push(p);
 setCurrentHealthStatus(f,p,'觀察即可');const s=noteSpecs(f).find(s=>s.key==='currentObservation');
 writeNoteRows(s,[{id:'o',text:'觀察食慾',flag:true,temp:true,cycle:'',closed:false}]);
 f.booking.dates='2026/12/10';bindPendingNotes(f);assert.equal(p.currentHealthCycle,noteCycle(f));assert.equal(noteRows(s)[0].cycle,noteCycle(f));assert.equal(currentHealthStatus(f,p),'觀察即可');
 f.booking.dates='2026/12/11';assert.equal(currentHealthStatus(f,p),'');assert.equal(tasks(f).length,0);
});
test('PDF groups each pet under one name, keeps legacy text and omits expired treatment',async()=>{
 const oldI=globalThis.Image,oldD=globalThis.document;globalThis.Image=class{width=360;height=341;async decode(){}};
 globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*7};},fillText(){}};return {getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='};}};
 try{const f=fresh();f.name='樣本';const p={id:'p',name:'姆姆',health:'舊資料',longHealthStatus:'健康寶寶',longHealthNote:'長期觀察'};f.groups.cat.pets.push(p);f.booking.dates='2026/12/10';setCurrentHealthStatus(f,p,'需要處置');
 const s=noteSpecs(f).find(s=>s.key==='currentTreatment');writeNoteRows(s,[{id:'t',text:'限定本期用藥',flag:true,temp:true,cycle:noteCycle(f),closed:false}]);
 f.hospital='樣本醫院';const before=JSON.stringify(f);let d=(await buildPDF(f)).drawnText.join('\n');
 for(const t of ['健康與照護提醒','健康寶寶','本次照護','限定本期用藥','原有照護備註','舊資料','樣本醫院'])assert.ok(d.includes(t),t);
 for(const forbidden of ['長期健康概況','有長期健康狀況','本期醫療處置','尚未分類','姆姆｜'])assert.ok(!d.includes(forbidden),forbidden);assert.equal(JSON.stringify(f),before);f.booking.dates='2026/12/11';d=(await buildPDF(f)).drawnText.join('\n');assert.ok(!d.includes('限定本期用藥'));assert.ok(!d.includes('需要處置'));
 }finally{globalThis.Image=oldI;globalThis.document=oldD;}
});

test('neutral health labels, conditional fields, retained instructions, and nonduplicated PDF',async()=>{
 const {longHealthLabel,currentHealthLabel,petHealthVisibleFields,healthNoteText}=await import('../docs/workspace-model.mjs');
 const f=fresh();f.name='虛構家庭';f.booking.dates='2026/12/10';const p={id:'p',name:'小禾',longHealthStatus:'健康寶寶',longHealthNote:'眼周平時需留意'};f.groups.cat.pets.push(p);
 assert.equal(longHealthLabel('有長期健康狀況'),'有需要留意的地方');
 assert.equal(currentHealthLabel('無需處置'),'這次無額外照護需求');
 assert.deepEqual(petHealthVisibleFields(f,p),[]);
 setCurrentHealthStatus(f,p,'無需處置');assert.deepEqual(petHealthVisibleFields(f,p),[]);
 setCurrentHealthStatus(f,p,'觀察即可');assert.deepEqual(petHealthVisibleFields(f,p).map(([k])=>k),['currentObservation']);
 setCurrentHealthStatus(f,p,'需要處置');assert.deepEqual(petHealthVisibleFields(f,p).map(([k])=>k),['currentTreatment','currentObservation']);
 const spec=noteSpecs(f).find(s=>s.obj===p&&s.key==='currentTreatment');writeNoteRows(spec,[{id:'t',text:'按約定協助點藥',flag:true,temp:true,cycle:noteCycle(f),closed:false}]);
 setCurrentHealthStatus(f,p,'無需處置');
 assert.deepEqual(petHealthVisibleFields(f,p).map(([k])=>k),['currentTreatment']);
 assert.ok(warnings(f).some(w=>w.includes('原有指示保留')));
 assert.ok(tasks(f).some(t=>t.detail==='按約定協助點藥'));
 assert.equal(healthNoteText('目前是健康寶寶\n眼周平時需留意',true,new Set(['眼周平時需留意'])),'');
 assert.equal(healthNoteText('健康寶寶，但需要點藥',true),'健康寶寶，但需要點藥');
 p.health='原有清潔習慣';f.groups.cat.health.note='目前是健康寶寶\n眼周平時需留意\n不喜歡擦臉';f.hospital='虛構醫院';
 const oldI=globalThis.Image,oldD=globalThis.document;globalThis.Image=class{width=360;height=341;async decode(){}};
 globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*7};},fillText(){}};return {getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='};}};
 try{const before=JSON.stringify(f),d=(await buildPDF(f)).drawnText.join('');for(const t of ['健康寶寶','眼周平時需留意','按約定協助點藥','不喜歡擦臉','本次照護安排待確認','虛構醫院','原有照護備註（待確認）'])assert.equal(d.split(t).length-1,1,t);
 assert.ok(!d.includes('本次無額外照護需求'));assert.equal(JSON.stringify(f),before);
 f.booking.dates='2026/12/11';const after=(await buildPDF(f)).drawnText.join('');assert.ok(!after.includes('按約定協助點藥'));assert.ok(petHealthVisibleFields(f,p).some(([k])=>k==='currentTreatment'));
 }finally{globalThis.Image=oldI;globalThis.document=oldD;}
});

test('direct notes need no prior selection; explicit none cannot hide active or expired instructions',async()=>{
 const {refreshHealthAfterEdit,setHealthShortcut,currentHealthHasText,careMoveRef,applyCareMove,whiteboardSpec}=await import('../docs/workspace-model.mjs');
 const f=fresh(),p={id:'p',name:'姆姆'};f.groups.cat.pets.push(p);f.booking.dates='2026/12/10';
 const find=k=>noteSpecs(f).find(s=>s.obj===p&&s.key===k);
 const row=(id,text,temp=false,cycle='')=>({id,text,flag:true,temp,cycle,closed:false});
 assert.equal(setHealthShortcut(f,p,'healthy'),true);assert.equal(p.longHealthStatus,'健康寶寶');
 writeNoteRows(find('longHealthNote'),[row('l','平時眼周需留意')]);refreshHealthAfterEdit(f,find('longHealthNote'));assert.equal(p.longHealthStatus,'健康寶寶');
 assert.equal(setHealthShortcut(f,p,'none'),true);assert.equal(currentHealthStatus(f,p),'無需處置');
 writeNoteRows(find('currentTreatment'),[row('t','每日依醫囑點藥',true,noteCycle(f))]);refreshHealthAfterEdit(f,find('currentTreatment'));
 assert.equal(currentHealthStatus(f,p),'需要處置');assert.equal(setHealthShortcut(f,p,'none'),false);assert.ok(tasks(f).some(t=>t.detail==='每日依醫囑點藥'));
 f.booking.dates='2026/12/11';assert.equal(currentHealthHasText(f,p),false);assert.equal(setHealthShortcut(f,p,'none'),true);assert.ok(!tasks(f).some(t=>t.detail==='每日依醫囑點藥'));assert.equal(noteRows(find('currentTreatment'))[0].text,'每日依醫囑點藥');
 const board=whiteboardSpec(f);writeNoteRows(board,[{...row('b','觀察食慾'),flag:false}]);applyCareMove(f,{source:careMoveRef(board),rowId:'b',target:careMoveRef(find('currentTreatment')),bindCurrent:true});
 assert.equal(currentHealthStatus(f,p),'需要處置');assert.equal(currentHealthHasText(f,p),true);assert.equal(noteRows(find('currentTreatment')).length,2);
 assert.equal(activeFamily(f).groups.cat.pets[0].currentTreatment,'觀察食慾');assert.ok(!warnings(f).some(w=>w.includes('本期健康照護待確認')));
});
