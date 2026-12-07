import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../docs/workspace-model.mjs';
import {buildPDF,pdfGroupedText} from '../docs/plan-pdf.mjs';
test('explicit supplement heading, grouped location lines and optional waste',async()=>{
const priorImage=globalThis.Image,priorDoc=globalThis.document;let pins=0;const drawn=[];
globalThis.Image=class{width=360;height=341;async decode(){}};
globalThis.document={fonts:{load:async()=>[],ready:Promise.resolve()},createElement(){const ctx={font:'',fillStyle:'',scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},drawImage(){},moveTo(){},bezierCurveTo(){},arc(){pins++;},measureText(s){return {width:[...s].length*12};},fillText(t){drawn.push({t,font:this.font});}};return {getContext:()=>ctx,toDataURL:()=>'data:image/jpeg;base64,AA=='};}};
try{const f=fresh();f.name='樣本';const g=f.groups.cat;g.pets=[{name:'毛寶'}];g.food.wet={item:'罐頭｜位置：餐櫃｜份量：半罐',supplement:'一碗加粉\n另一碗加菌'};g.water.place='水碗｜位置：客廳';g.play.likes='玩具｜位置：抽屜';g.toilet={place:'砂盆',spare:'儲藏室',waste:'垃圾集中玄關'};
const before=JSON.stringify(f);let result=await buildPDF(f);assert.equal(JSON.stringify(f),before);let d=result.drawnText;
for(const t of ['罐頭','📍位置：餐櫃','份量：半罐','📍位置：客廳','📍位置：抽屜','📍備品位置：儲藏室','垃圾處理','垃圾集中玄關'])assert.ok(d.includes(t),'missing '+t);
assert.ok(pins>=4,'vector pins');assert.ok(drawn.some(x=>x.t==='保養品與添加方式'&&x.font.startsWith('700 ')));assert.ok(drawn.some(x=>x.t==='一碗加粉'&&x.font.startsWith('400 ')));assert.ok(drawn.some(x=>x.t==='另一碗加菌'&&x.font.startsWith('400 ')));
g.toilet.waste='';result=await buildPDF(f);assert.ok(!result.drawnText.includes('垃圾處理'));assert.equal(pdfGroupedText('原文有位置但未標記'),'原文有位置但未標記');
}finally{globalThis.Image=priorImage;globalThis.document=priorDoc;}
});
