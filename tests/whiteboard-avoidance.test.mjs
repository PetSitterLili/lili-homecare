import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,normalize,whiteboardSpec,noteSpecs,noteRows,writeNoteRows,moveCareTargets,careMoveRef,planCareMove,applyCareMove,activeFamily,publicBlocks,tasks,sourceKey,mediaAvoidanceOptions,addMediaAvoidance} from '../docs/workspace-model.mjs';
import {buildPDF} from '../docs/plan-pdf.mjs';
const note=(id,text)=>({id,text,flag:false,temp:false,cycle:'',closed:false});
test('whiteboard belongs to one family; draft notes are private, preserved on normalization and moved atomically in preview/apply',()=>{
 const f=fresh();f.name='虛構家庭';f.groups.cat.pets=[{id:'p',name:'姆姆'}];const before=sourceKey(f);
 const board=whiteboardSpec(f);writeNoteRows(board,[note('a','白板私密速記'),note('b','水碗放廚房'),note('c','')]);
 assert.equal(sourceKey(f),before);assert.equal(noteRows(whiteboardSpec(fresh())).length,0);
 const n=normalize(f);assert.deepEqual(noteRows(whiteboardSpec(n)),noteRows(board));
 assert.ok(!JSON.stringify(activeFamily(f)).includes('白板私密速記'));assert.ok(!JSON.stringify(publicBlocks(f)).includes('白板私密速記'));assert.ok(!JSON.stringify(tasks(f)).includes('白板私密速記'));
 assert.ok(!moveCareTargets(f).some(x=>x.scratch));
 const target=noteSpecs(f).find(x=>x.key==='care'&&x.obj===f.groups.cat.water);
 writeNoteRows(target,[note('x','每天換水')]);
 const args={source:careMoveRef(board),rowId:'b',target:careMoveRef(target)};const saved=JSON.stringify(f);
 planCareMove(f,args);assert.equal(JSON.stringify(f),saved);
 applyCareMove(f,args);assert.deepEqual(noteRows(board).map(x=>x.id),['a','c']);assert.equal(f.groups.cat.water.care,'每天換水\n水碗放廚房');
 assert.throws(()=>applyCareMove(f,{source:careMoveRef(target),rowId:'x',target:careMoveRef(board)}),/小白板/);
 assert.ok(f.groups.cat.water.care.includes('每天換水'));
 const invalid=structuredClone(f);invalid.quickNotes='不一致';assert.throws(()=>normalize(invalid));
});
test('avoidance presets append, deduplicate, retain old and custom notes, never change consent',()=>{
 const f=fresh();f.media.status='no';f.media.note='既有避拍備註';const preset=mediaAvoidanceOptions[0];
 assert.equal(addMediaAvoidance(f,preset,'a'),true);assert.equal(addMediaAvoidance(f,preset,'b'),false);assert.equal(addMediaAvoidance(f,mediaAvoidanceOptions[1],'c'),true);
 assert.equal(f.media.status,'no');assert.equal(f.media.note,'既有避拍備註\n'+preset+'\n'+mediaAvoidanceOptions[1]);assert.equal(normalize(f).media.note,f.media.note);
 assert.throws(()=>addMediaAvoidance(f,'未定義項目','d'));
});
test('PDF excludes raw whiteboard, includes consent notes after preset addition',async()=>{
 const f=fresh();f.name='虛構家庭';f.groups.cat.pets=[{id:'p',name:'姆姆'}];writeNoteRows(whiteboardSpec(f),[note('a','白板私密速記')]);f.media.note='自訂避拍內容';addMediaAvoidance(f,mediaAvoidanceOptions[0],'b');
 const oldI=globalThis.Image,oldD=globalThis.document;globalThis.Image=class{width=360;height=341;async decode(){}};globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*7};},fillText(){}};return {getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='};}};
 try{const d=(await buildPDF(f)).drawnText.join('');assert.ok(d.includes('自訂避拍內容'));assert.ok(d.includes('避開敏感資訊'));assert.ok(!d.includes('白板私密速記'));}finally{globalThis.Image=oldI;globalThis.document=oldD;}
});
