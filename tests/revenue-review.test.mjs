import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionCycles,cycleFamily,quoteKey,historicalBookingReview,historicalCycleStatus,revenueReview,previousYearDate,holidayRows} from '../docs/quote.mjs';
const visit={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:''};
const seg=(a,b=a)=>({a,b,visits:[{...visit}]});
const family=(name,rs)=>({name,groups:{cat:{pets:[{}]}},booking:{segments:rs.map(s=>JSON.stringify(s))}});
const quote=(f,rs,{fee=400,date='2026-12-01T00:00:00.000Z',adjust=0,travel=0,holiday=[],exclude=false}={})=>{
 const n=rs.reduce((sum,s)=>sum+Math.round((Date.parse(s.b)-Date.parse(s.a))/86400000)+1,0),holidays=holidayRows(rs,{holiday});
 return {key:quoteKey({...f,booking:{segments:rs.map(s=>JSON.stringify(s))}}),date,km:0,travel,adjust,exclude,rows:[{k:'生活照顧|30',label:'30 分鐘生活照顧方案',n,min:30,fee,unit:fee+travel}],holidays,total:n*(fee+travel)+adjust+(exclude?0:holidays.reduce((x,h)=>x+h.total,0))};
};
const today='2026-12-21';
test('past only, zero fee recognized, today still active, current counts do not reprice',()=>{
 const rs=[seg('2026-12-12','2026-12-15'),seg('2026-12-21'),seg('2026-12-25')],f=family('一戶',rs);
 f.booking.cycleQuotes=[JSON.stringify(quote(f,[rs[0]],{fee:0})),JSON.stringify(quote(f,[rs[1]])),JSON.stringify(quote(f,[rs[2]]))];f.groups.cat.pets.push({});
 const h=historicalBookingReview(f,rs,today);assert.equal(h.entries.length,1);assert.equal(h.entries[0].total,0);assert.equal(h.entries[0].trips,4);assert.equal(h.pending.length,0);assert.equal(historicalCycleStatus(h,h.cycles[1]),null);
});
test('latest exact confirmation wins once; canceled or edited cycles are not inferred',()=>{
 const rs=[seg('2026-12-12','2026-12-15'),seg('2026-12-18')],f=family('一戶',rs);
 f.booking.quoteHistory=[JSON.stringify(quote(f,rs))];f.booking.quote=JSON.stringify(quote(f,[rs[1]],{fee:500,date:'2026-12-02T00:00:00Z'}));f.booking.cycleQuotes=[JSON.stringify(quote(f,[rs[0]],{fee:450,date:'2026-12-03T00:00:00Z'}))];
 let h=historicalBookingReview(f,rs,today);assert.deepEqual(h.entries.map(e=>e.total),[1800,500]);
 h=historicalBookingReview(f,[rs[1]],today);assert.deepEqual(h.entries.map(e=>e.total),[500]);
 h=historicalBookingReview(f,[seg('2026-12-12','2026-12-14'),rs[1]],today);assert.equal(h.pending.length,1);assert.deepEqual(h.entries.map(e=>e.total),[500]);
});
test('whole-period discount counts only once and only when all original cycles end',()=>{
 const rs=[seg('2026-12-12'),seg('2026-12-18')],f=family('一戶',rs);f.booking.quote=JSON.stringify(quote(f,rs,{adjust:-100}));
 assert.equal(historicalBookingReview(f,rs,'2026-12-15').entries.length,0);
 const h=historicalBookingReview(f,rs,today);assert.equal(h.entries.length,1);assert.equal(h.entries[0].total,700);assert.equal(h.entries[0].b,'2026-12-18');assert.equal(h.entries[0].cycles,2);
 assert.equal(historicalBookingReview(f,[rs[0]],today).entries.length,0);
 f.booking.cycleQuotes=[JSON.stringify(quote(f,[rs[0]],{date:'2026-12-19T00:00:00Z'}))];
 const corrected=historicalBookingReview(f,rs,today);assert.equal(corrected.entries.length,1);assert.equal(corrected.entries[0].total,400);assert.equal(corrected.pending.length,1);
});
test('previous year comparison, archive, cross-month completion, pending and rankings',()=>{
 const rs=[seg('2025-12-18'),seg('2026-11-30','2026-12-02'),seg('2026-12-10')],f=family('甲',rs);f.archived=true;f.booking.cycleQuotes=[JSON.stringify(quote(f,[rs[0]],{fee:300})),JSON.stringify(quote(f,[rs[1]],{travel:50}))];
 const rs2=[seg('2026-12-05')],g=family('乙',rs2);g.booking.quote=JSON.stringify(quote(g,rs2,{fee:500}));
 const families=[{id:'a',f,rs},{id:'b',f:g,rs:rs2}];
 const review=revenueReview(families,'2026-12-01','2026-12-21',today);assert.equal(review.total,1850);assert.equal(review.priorTotal,300);assert.equal(review.trips,4);assert.equal(review.cycles,2);assert.equal(review.pending.length,1);assert.deepEqual(review.ranking.map(r=>[r.id,r.total,r.archived]),[['a',1350,true],['b',500,false]]);assert.equal(review.bins.reduce((sum,x)=>sum+x.total,0),1850);
 assert.equal(revenueReview(families,'2026-11-01','2026-11-30',today).total,0);
 assert.equal(previousYearDate('2028-02-29'),'2027-02-28');
});
test('holiday rates, archived quote not repriced, bad/overlapping household isolated',()=>{
 const rs=[seg('2026-12-12','2026-12-13'),seg('2026-12-15')],f=family('假日',rs);f.booking.quote=JSON.stringify(quote(f,rs,{travel:50,holiday:[{name:'檔期',a:'2026-12-13',b:'2026-12-15',fee:200,active:true}]}));
 const bad=family('異常',[seg('2026-12-10','2026-12-12'),seg('2026-12-11')]);
 const r=revenueReview([{id:'a',f,rs},{id:'b',f:bad,rs:bad.booking.segments.map(JSON.parse)}],'2026-12-01',today,today);
 assert.equal(r.total,1750);assert.equal(r.issues.length,1);assert.equal(r.ranking.length,1);
});
