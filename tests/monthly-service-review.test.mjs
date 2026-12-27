import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,bookingSegments} from '../docs/workspace-model.mjs';
import {revenueReview,quoteKey,incomeMonthBounds,savePastIncome} from '../docs/quote.mjs';
const today='2026-12-22';
const v={service:'生活照顧',minutes:'30',period:'晚上',start:'',end:'',note:''};
const seg=(a,b=a)=>({a,b,visits:[v]});
const family=(name,segments=[])=>{const f=fresh();f.name=name;f.groups.cat.pets=[{name:'QA'}];f.booking.segments=segments.map(JSON.stringify);return f;};
const rows=(...fs)=>fs.map(f=>({id:f.id,f,rs:bookingSegments(f.booking)}));
function confirm(f,segments,total,n){f.booking.cycleQuotes=[JSON.stringify({key:quoteKey({...f,booking:{segments:segments.map(JSON.stringify)}}),date:'2026-12-01T00:00:00Z',km:0,travel:0,adjust:0,exclude:false,holidays:[],rows:[{k:'生活照顧|30',label:'生活照顧',n,min:30,fee:total/n,unit:total/n}],total})];}
const entry=(id,dates,total)=>({id,days:dates.map(([date,trips])=>({date,trips})),total,source:'QA',note:''});
test('actual service dates split cross-month, revenue remains on ending month, pending trips included',()=>{
 const cross=seg('2026-10-30','2026-11-02'),pending=seg('2026-11-08'),future=seg('2026-12-22','2026-12-25'),f=family('QA甲',[cross,pending,future]);confirm(f,[cross],1600,4);
 const g=family('QA乙');savePastIncome(g,[],entry('h',[['2026-10-31',2],['2026-11-03',1]],900),today);savePastIncome(g,[],entry('h2',[['2026-11-20',2]],null),today);
 const h=family('QA甲');savePastIncome(h,[],entry('h3',[['2026-11-30',1]],0),today);
 const before=JSON.stringify([f,g,h]);const r=revenueReview(rows(f,g,h),'2026-10-01','2026-12-22',today);
 assert.deepEqual(r.monthly,[{date:'2026-10',total:0,families:2,trips:4,pendingTrips:0},{date:'2026-11',total:2500,families:3,trips:7,pendingTrips:3},{date:'2026-12',total:0,families:0,trips:0,pendingTrips:0}]);
 assert.equal(r.total,2500);assert.equal(r.trips,8);assert.equal(r.ranking.length,3);assert.equal(JSON.stringify([f,g,h]),before);
 const narrow=revenueReview(rows(f,g,h),'2026-10-31','2026-10-31',today);
 assert.deepEqual(narrow.monthly,[{date:'2026-10',total:0,families:2,trips:3,pendingTrips:0}]);assert.equal(narrow.total,0);
});
test('formal cycle with exact historical supplement counted once, confirmed quote supersedes supplement',()=>{
 const s=seg('2026-11-30','2026-12-01'),f=family('QA',[s]);savePastIncome(f,bookingSegments(f.booking),entry('sub',[['2026-11-30',1],['2026-12-01',1]],800),today);
 const report=()=>revenueReview(rows(f),'2026-11-01',today,today);
 assert.deepEqual(report().monthly.map(m=>[m.families,m.trips,m.pendingTrips,m.total]),[[1,1,0,0],[1,1,0,800]]);
 confirm(f,[s],1000,2);assert.deepEqual(report().monthly.map(m=>[m.families,m.trips,m.pendingTrips,m.total]),[[1,1,0,0],[1,1,0,1000]]);
});
test('months handle leap year and current month cap, reject invalid/future',()=>{
 assert.deepEqual(incomeMonthBounds('2024-02',today),{a:'2024-02-01',b:'2024-02-29'});
 assert.deepEqual(incomeMonthBounds('2026-12',today),{a:'2026-12-01',b:'2026-12-22'});
 assert.equal(incomeMonthBounds('2027-01',today),null);assert.equal(incomeMonthBounds('2026-13',today),null);assert.equal(incomeMonthBounds('2026-2',today),null);
});

test('full month option includes future and leap-year months while preserving legacy as-of-today bounds',()=>{assert.deepEqual(incomeMonthBounds('2026-12','2026-12-22',true),{a:'2026-12-01',b:'2026-12-31'});assert.deepEqual(incomeMonthBounds('2028-02','2026-12-22',true),{a:'2028-02-01',b:'2028-02-29'});assert.equal(incomeMonthBounds('2027-13','2026-12-22',true),null);});
