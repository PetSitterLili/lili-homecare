import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,bookingSegments,normalize} from '../docs/workspace-model.mjs';
import {quoteKey,quoteLines,quoteServiceTotal,quoteAdjustmentText,collectionCycles,confirmedCycleQuote,confirmedCollectionMessage,revenueReview,serviceRevenueReview} from '../docs/quote.mjs';
const v={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};
const p={...v,service:'陪伴專案',minutes:'60'};
const rs=[{a:'2026-12-26',b:'2026-12-26',visits:[v]},{a:'2026-12-27',b:'2026-12-27',visits:[p]}];
const today='2026-12-27',end='2026-12-28',bank={bank:'999測試銀行',account:'0000000000'};
function fixture(adjust,kind,reason='上期多付款'){
 const f=fresh();f.name='QA';f.groups.cat.pets=[{name:'QA'}];f.booking.segments=rs.map(JSON.stringify);
 const q={key:quoteKey(f),date:'2026-12-20T00:00:00Z',travel:50,adjust,...(kind===undefined?{}:{adjustKind:kind}),reason,exclude:false,rows:[{k:'生活照顧|30',label:'生活照顧',min:30,n:1,fee:400,unit:450},{k:'陪伴專案|60',label:'陪伴專案',min:60,n:1,fee:650,unit:700}],holidays:[],total:1150+adjust};
 f.booking.quote=JSON.stringify(q);return {f,q,input:[{id:f.id,f,rs:bookingSegments(f.booking)}],cycle:collectionCycles(rs)[0]};
}
test('prior credit changes collection and PDF balance, never individual service prices or revenue',()=>{
 const {f,q,input,cycle}=fixture(-99,'credit'),before=JSON.stringify(input);
 assert.equal(quoteServiceTotal(q),1150);assert.equal(confirmedCycleQuote(f,rs,cycle).total,1051);
 const {message,total}=confirmedCollectionMessage(q,cycle,bank);
 assert.equal(total,1051);assert.match(message,/本次照護費用合計 \$1,150/);assert.match(message,/前期溢付款折抵（上期多付款）：−\$99/);assert.match(message,/本次應收餘額 \$1,051/);assert.doesNotMatch(message,/優惠折抵/);
 const pdf=quoteLines(f).join('\n');assert.match(pdf,/前期溢付款折抵（上期多付款）：−NT\$99/);assert.match(pdf,/本次照護費用合計：NT\$1,150/);assert.match(pdf,/本次應收餘額：NT\$1,051/);
 const r=serviceRevenueReview(input,today,today,today);assert.equal(r.total,700);assert.equal(r.estimatedEntries,0);
 const full=serviceRevenueReview(input,'2026-12-26',today,today);assert.equal(full.total,1150);assert.deepEqual(full.days.map(d=>d.total),[450,700]);assert.equal(full.estimatedEntries,0);
 assert.equal(revenueReview(input,'2026-12-26',today,today).total,0);assert.equal(revenueReview(input,'2026-12-26',today,end).total,1150);
 assert.equal(JSON.stringify(input),before);
 const restored=normalize(f);assert.equal(JSON.parse(restored.booking.quote).adjustKind,'credit');
});
test('legacy reason is included as neutral deduction; no automatic accounting reclassification',()=>{
 const {f,q,input,cycle}=fixture(-99,undefined);
 assert.equal(quoteServiceTotal(q),1051);
 assert.match(confirmedCollectionMessage(q,cycle,bank).message,/折抵（上期多付款）：−\$99/);
 assert.doesNotMatch(confirmedCollectionMessage(q,cycle,bank).message,/優惠折抵/);
 assert.match(quoteLines(f).join('\n'),/折抵（上期多付款）/);
 assert.equal(serviceRevenueReview(input,'2026-12-26',today,today).total,1051);
 assert.equal(serviceRevenueReview(input,today,today,today).estimatedEntries,1);
 assert.equal(revenueReview(input,'2026-12-26',today,end).total,1051);
});
test('true discount and surcharge retain net service revenue and parent-visible reasons',()=>{
 for(const [adjust,kind,reason,label] of [[-99,'discount','熟客回饋','優惠折抵'],[100,'add','額外清整','額外加收']]){
  const {f,q,input,cycle}=fixture(adjust,kind,reason);
  const text=confirmedCollectionMessage(q,cycle,bank).message;
  assert.ok(text.includes(label+'（'+reason+'）'));assert.equal(quoteServiceTotal(q),q.total);
  assert.equal(serviceRevenueReview(input,'2026-12-26',today,today).total,q.total);
  assert.equal(revenueReview(input,'2026-12-26',today,end).total,q.total);assert.ok(quoteLines(f).some(t=>t.includes(reason)));
 }
});
test('full prior credit is valid even with charged travel, no zero-dollar bank instruction; over-credit or wrong sign rejected',()=>{
 const {q,input,cycle}=fixture(-1150,'credit');const r=confirmedCollectionMessage(q,cycle);
 assert.equal(r.ready,true);assert.equal(r.total,0);assert.match(r.message,/無須另外匯款/);assert.doesNotMatch(r.message,/完成款項至/);
 assert.equal(serviceRevenueReview(input,'2026-12-26',today,today).total,1150);
 const excess=fixture(-1151,'credit');assert.equal(confirmedCollectionMessage(excess.q,cycle,bank).ready,false);
 const invalid=fixture(100,'credit');assert.equal(confirmedCollectionMessage(invalid.q,cycle,bank).ready,false);
 assert.equal(quoteAdjustmentText({adjust:-50,reason:'  原因\n 備註 ',adjustKind:'discount'}),'優惠折抵（原因 備註）：−NT$50');
});
