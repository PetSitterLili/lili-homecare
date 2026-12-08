import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,normalize,noteSpecs,noteRows,writeNoteRows,whiteboardSpec,careMoveRef,applyCareMove,sourceKey,publicBlocks,tasks,activeFamily,noteCycle} from '../docs/workspace-model.mjs';
import {buildPDF} from '../docs/plan-pdf.mjs';
test('family carrier fields survive reload, accept whiteboard notes and never auto-flag',()=>{
 const f=fresh(),before=sourceKey(f);f.hospital='樣本醫院';
 const spec=k=>noteSpecs(f).find(s=>s.key===k),board=whiteboardSpec(f);
 writeNoteRows(board,[{id:'a',text:'玄關櫃子下層',flag:false,temp:false,cycle:'',closed:false}]);
 applyCareMove(f,{source:careMoveRef(board),rowId:'a',target:careMoveRef(spec('carrierLocation'))});
 f.carrierNote='每位毛寶各一個';const n=normalize(f);assert.equal(n.carrierLocation,'玄關櫃子下層');assert.equal(n.carrierNote,f.carrierNote);assert.deepEqual(noteRows(spec('carrierLocation')),noteRows(noteSpecs(n).find(s=>s.key==='carrierLocation')));assert.notEqual(sourceKey(f),before);assert.equal(tasks(f).length,0);
 assert.ok(publicBlocks(n).some(b=>b.title==='外出提籠'&&b.lines.includes('位置：玄關櫃子下層')));
 const old=fresh();assert.equal(normalize(old).carrierLocation,undefined);assert.equal(noteRows(whiteboardSpec(f)).length,0);
});
test('PDF places carrier after hospital with location marker; blank omitted and expired notes excluded',async()=>{
 const oldI=globalThis.Image,oldD=globalThis.document;globalThis.Image=class{width=360;height=341;async decode(){}};
 globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*7};},fillText(){}};return {getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='};}};
 try{const f=fresh();f.name='虛構';f.hospital='樣本醫院';let d=(await buildPDF(f)).drawnText.join('');assert.ok(!d.includes('外出提籠'));f.carrierLocation='玄關櫃子下層';f.carrierNote='每位毛寶各一個';const before=JSON.stringify(f);d=(await buildPDF(f)).drawnText.join('');for(const t of ['外出提籠','📍位置：玄關櫃子下層','每位毛寶各一個'])assert.ok(d.includes(t),t);assert.ok(d.indexOf('樣本醫院')<d.indexOf('外出提籠'));assert.equal(JSON.stringify(f),before);
 f.booking.dates='2026/12/10';writeNoteRows(noteSpecs(f).find(s=>s.key==='carrierNote'),[{id:'old',text:'上期借用的提籠',flag:true,temp:true,cycle:noteCycle(f),closed:false}]);f.booking.dates='2026/12/11';assert.equal(activeFamily(f).carrierNote,'');assert.equal(tasks(f).length,0);assert.ok(!(await buildPDF(f)).drawnText.join('').includes('上期借用的提籠'));
 }finally{globalThis.Image=oldI;globalThis.document=oldD;}
});
