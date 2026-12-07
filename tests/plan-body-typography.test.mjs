import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../docs/workspace-model.mjs';
import {buildPDF} from '../docs/plan-pdf.mjs';
test('plain PDF body text never becomes a heading from its prefix',async()=>{

 const previousImage=globalThis.Image,previousDocument=globalThis.document;
 const draws=[];
 globalThis.Image=class{width=360;height=341;async decode(){}};
 globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){
  const ctx={font:'',fillStyle:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},measureText(s){return {width:[...s].length*14};},fillText(t,x,y){draws.push({t,font:this.font,color:this.fillStyle});}};
  return {getContext:()=>ctx,toDataURL:()=>'data:image/jpeg;base64,AA=='};
 }};
 try{
  const f=fresh();f.name='樣本家庭';
  f.groups.cat.pets=[{name:'樣本毛寶'}];
  const o=f.groups.cat.food.wet;
  o.supplement='甲碗加排毛粉\n乙碗加益生菌\n保養品放在紙巾旁';
  o.amount='半罐';o.location='廚房';o.note='餵食交代';
  f.environment='每日檢查燈具\n預計抵達後開窗\n抵達時間不需固定\n方案待確認的備註';
  await buildPDF(f);
  const body=['甲碗加排毛粉','乙碗加益生菌','保養品放在紙巾旁','每次份量：半罐','📍位置：廚房','每日檢查燈具','預計抵達後開窗','抵達時間不需固定','方案待確認的備註','餵食交代'];
  const recorded=body.map(t=>{const d=draws.find(d=>d.t===t);assert.ok(d,'missing body: '+t);assert.ok(d.font.startsWith('400 14px'),'body style: '+t+' '+d.font);return d;});
  assert.ok(recorded.every(d=>d.font===recorded[0].font&&d.color===recorded[0].color),'body fonts and colors consistent');
  for(const title of ['保養品與添加方式','餵食細節','濕食','日常照護安排']){const d=draws.find(d=>d.t===title);assert.ok(d&&d.font.startsWith('700 '),'explicit heading kept: '+title);}
  assert.ok(draws.some(d=>d.t.includes('爸爸媽媽出門前')&&d.font.startsWith('400 12px')),'explicit explanatory note retains style');
 }finally{globalThis.Image=previousImage;globalThis.document=previousDocument;}

});
