import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as model from '../docs/workspace-model.mjs';
const {fresh,noteSpecs,noteRows,writeNoteRows,careMoveRef,applyCareMove,retainedCareFieldState}=model;
const row=(id,text,extra={})=>({id,text,flag:false,temp:false,cycle:'',closed:false,...extra});
const state=(value,rows)=>retainedCareFieldState({text:value,careNoteRows_text:rows===undefined?undefined:JSON.stringify(rows)},'text');
const empty={hasContent:false,needsReview:false};
const present={hasContent:true,needsReview:false};
const review={hasContent:true,needsReview:true};
test('empty placeholders, whitespace and zero-length arrays never retain a staging box',()=>{
 for(const value of [undefined,'','  \n　'])for(const rows of [undefined,[],[row('placeholder','')],[row('placeholder','  ',{flag:true,temp:true,cycle:'2026-12'})],[row('placeholder','',{layout:'play',parts:{item:'',location:''}})]])assert.deepEqual(state(value,rows),empty);
 assert.deepEqual(state('0'),present);
});
test('real content and historical rows remain visible, and malformed or divergent raw records are not erased',()=>{
 assert.deepEqual(state('原有紀錄',[row('one','原有紀錄',{closed:true})]),present);
 assert.deepEqual(state('單獨文字'),present);
 assert.deepEqual(state('未核對原文',[]),review);
 assert.deepEqual(state('',[row('one','尚未搬移')]),review);
 assert.deepEqual(state('',[row('a',''),row('a','')]),review);
 assert.deepEqual(state('',[row('a','',{layout:'play',parts:{item:'',location:'位置'}})]),review);
 assert.deepEqual(state('',[row('a','',{layout:'play',parts:{item:'',location:'',other:'仍有資料'}})]),review);
 assert.deepEqual(state('',[row('a','',{extra:'尚未確認'})]),review);
 assert.deepEqual(state(0),review);
 assert.deepEqual(retainedCareFieldState({careNoteRows_x:'{invalid'},'x'),review);
});
test('the predicate never mutates source; moving last legacy note removes only its staging content, not destination or family',()=>{
 const f=fresh();f.groups.cat.pets=[{id:'p',name:'姆姆'}];
 const g=f.groups.cat;
 const source=noteSpecs(f).find(s=>s.obj===g.wash&&s.key==='spongePlace'),dest=noteSpecs(f).find(s=>s.obj===g.wash&&s.key==='spongeLocation');
 writeNoteRows(source,[row('a','洗手台上')]);
 const before=structuredClone(f);assert.deepEqual(retainedCareFieldState(g.wash,'spongePlace'),present);assert.deepEqual(f,before);
 applyCareMove(f,{source:careMoveRef(source),rowId:'a',target:careMoveRef(dest)});
 assert.deepEqual(retainedCareFieldState(g.wash,'spongePlace'),empty);assert.equal(g.wash.spongeLocation,'洗手台上');
 assert.deepEqual(noteRows(dest),[row('a','洗手台上')]);assert.equal(f.groups.cat.pets[0].name,'姆姆');
});
// Execute the actual application render functions with a small DOM adapter. No browser, storage, Drive or network.
class El{
 constructor(tag,text='',className=''){this.tag=tag;this.text=String(text);this.className=className;this.children=[];this.dataset={};this.classList={add(){},toggle(){}};this.attrs={};}
 append(...items){this.children.push(...items);}
 get all(){return this.text+' '+this.children.map(e=>e.all??String(e)).join(' ')}
 set textContent(t){this.text=String(t)}
 get textContent(){return this.all}
 setAttribute(k,v){this.attrs[k]=v}
 querySelector(k){return this.children.find(e=>e.tag===k)||null}
}
function harness(f,editingCareBlock=''){
 const source=fs.readFileSync(new URL('../docs/workspace.mjs',import.meta.url),'utf8');
 const piece=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
 const ctx={...model,editingCareBlock,
  crmEl:(...a)=>new El(...a),heading:t=>new El('h3',t),
  section:(t,open=true)=>{const e=new El('details'),body=new El('div');e.open=open;e.append(new El('summary',t),body);return {e,body}},
  button:(t,onclick)=>Object.assign(new El('button',t),{onclick}),
  check:(t,v)=>new El('input',t),field:(o,k,t)=>new El('field',t+':'+(o[k]??'')),
  careNoteField:(spec,t,placeholder)=>new El('field',t+':'+(spec.obj[spec.key]??'')+' '+placeholder),
  careReadFields:(f,o,defs,out)=>{for(const [k,t] of defs){const spec=noteSpecs(f).find(s=>s.obj===o&&s.key===k),v=spec?noteRows(spec).filter(r=>r.text.trim()).map(r=>r.text).join('\n'):o[k];if(typeof v==='string'&&v.trim())out.append(new El('p',t+':'+v));}},
  careBlock:(out,f,k,title,type,read,edit)=>{const el=new El('article',title);(editingCareBlock===f.id+'|'+k?edit:read)(el);out.append(el)},
  profileSelect:(out,t)=>{const el=new El('select',t);out.append(el);return el},
  quantity:o=>new El('field',o.amount+' '+o.unit),leftoverEditor:()=>new El('field','剩食'),
  snapshot(){throw Error('render must not write')},dirty(){throw Error('render must not write')},render(){throw Error('render must not write')},toast(){},
  console
 };
 vm.createContext(ctx);
 vm.runInContext(piece('function structuredCareField(', 'const leftoverOptions=')+piece('function renderFoodEditor(', '// One editor, two display positions.')+piece('function renderPetHealth(', 'let careBookmarkNav='),ctx);
 return ctx;
}
test('actual wash read and edit render hide empty old sponge/soap panels; keep real inactive and malformed notes',()=>{
 const f=fresh(),g=f.groups.cat,w=g.wash;Object.assign(w,{spongePresence:'有',spongeLocation:'洗手台鏡子上',soapPresence:'有',soapLocation:'洗手台'});
 for(const k of ['spongePlace','soapPlace'])writeNoteRows(noteSpecs(f).find(s=>s.obj===w&&s.key===k),[row(k,'')]);
 const ui=harness(f),before=structuredClone(f);
 for(const editing of [false,true]){const root=new El('div');ui.washEditor(f,w,root,editing);assert.ok(!root.all.includes('原有菜瓜布備註（待整理）'));assert.ok(!root.all.includes('原有洗碗精備註（待整理）'));assert.ok(root.all.includes('洗手台鏡子上'));}
 assert.deepEqual(f,before);
 w.careNoteRows_soapPlace='bad';w.spongePresence='無';let root=new El('div');ui.washEditor(f,w,root,false);
 assert.ok(root.all.includes('原有洗碗精備註（待整理）'));assert.ok(root.all.includes('查看原始留存資料（唯讀）'));assert.ok(root.all.includes('留存用品細節（非現行）'));assert.ok(root.all.includes('洗手台鏡子上'));
});
test('actual health panels retain nonempty shared status and disappear when all legacy content is empty',()=>{
 const f=fresh(),g=f.groups.cat,p={id:'p',name:'姆姆'};g.pets=[p];g.health.status='觀察即可';
 for(const [obj,k] of [[g.health,'note'],[p,'health'],[p,'currentObservation']])writeNoteRows(noteSpecs(f).find(s=>s.obj===obj&&s.key===k),[row(k,'')]);
 const ui=harness(f),root=new El('div'),before=structuredClone(f);
 ui.renderLegacyGroupHealth(root,f,g,'cat');ui.renderPetHealth(f,p,root,false);
 assert.ok(root.all.includes('原有共用健康備註（待整理）'));assert.ok(root.all.includes('觀察即可'));assert.ok(!root.all.includes('原有健康備註（待整理）'));
 assert.ok(root.all.includes('這次照護交代（用藥／保養品／觀察）'));assert.deepEqual(f,before);
 g.health.status='';const done=new El('div');ui.renderLegacyGroupHealth(done,f,g,'cat');assert.equal(done.children.length,0);
 const edit=new El('div');harness(f,f.id+'|cat-health').renderLegacyGroupHealth(edit,f,g,'cat');assert.equal(edit.children.length,1);
 const health=new El('div');ui.renderPetHealth(f,p,health,true);assert.ok(health.all.includes('用藥／保養品品項、份量、時段'));assert.ok(!health.all.includes('既有觀察紀錄（仍可編輯）'));
});
test('actual food editor no longer shows staging for emptied location, quantity or unit; legitimate old text remains editable',()=>{
 const f=fresh(),g=f.groups.cat,ui=harness(f),o=g.food.wet;writeNoteRows(noteSpecs(f).find(s=>s.obj===o&&s.key==='location'),[row('loc','')]);o.amount=' ';o.unit='';
 const root=new El('div');ui.renderFoodEditor(f,o,'wet',root);assert.ok(!root.all.includes('舊版留存資料（待整理）'));assert.ok(root.all.includes('保養品與添加方式'));
 o.amount='1/2';o.unit='罐';const next=new El('div');ui.renderFoodEditor(f,o,'wet',next);assert.ok(next.all.includes('舊版留存資料（待整理）'));assert.ok(next.all.includes('1/2 罐'));assert.ok(next.all.includes('移入新版欄位'));
});
test('medical bookmark still exists and points to the active pet health panel, whiteboard and remaining bookmarks retained',()=>{
 const s=fs.readFileSync(new URL('../docs/workspace.mjs',import.meta.url),'utf8');
 assert.match(s,/\['醫療',content\.querySelector\('\.pet-health-simple'\)\|\|content\.querySelector\('\.petnav'\)\|\|block\('hospital'\)/);
 for(const label of ['速記','重點','影像','毛寶','乾乾','濕食','零食','飲水','洗滌','陪伴','如廁','散步','垃圾','環境','任務','複核'])assert.ok(s.includes("['"+label+"'"),label);
});
