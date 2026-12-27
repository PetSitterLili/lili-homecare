import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,bookingSegments} from '../docs/workspace-model.mjs';
import {quoteKey,holidayRows,revenueReview,serviceRevenueReview,savePastIncome} from '../docs/quote.mjs';
const today='2026-12-27';
const normal={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};
const long={...normal,service:'陪伴專案',minutes:'60'};
const seg=(a,b=a,visits=[normal])=>({a,b,visits});
const family=(name,segments=[])=>{const f=fresh();f.name=name;f.groups.cat.pets=[{name:'QA'}];f.booking.segments=segments.map(JSON.stringify);return f;};
const datum=(f,recorded=[])=>({id:f.id,f,rs:bookingSegments(f.booking),recorded});
function quote(f,segments,{adjust=0,travel=50,exclude=false,holiday=[],date='2026-12-01T00:00:00Z'}={}){
 const counts=new Map(),nDays=s=>(Date.parse(s.b)-Date.parse(s.a))/86400000+1;
 for(const s of segments)for(const v of s.visits){const key=v.service+'|'+v.minutes,fee=v===long||v.service==='陪伴專案'?650:400;const r=counts.get(key)||{k:key,label:v.service,n:0,min:Number(v.minutes),fee,unit:fee+travel};r.n+=nDays(s);counts.set(key,r);}
 const rows=[...counts.values()],holidays=holidayRows(segments,{holiday});
 return {key:quoteKey({...f,booking:{segments:segments.map(JSON.stringify)}}),date,travel,adjust,exclude,rows,holidays,total:rows.reduce((n,r)=>n+r.n*r.unit,0)+adjust+(exclude?0:holidays.reduce((n,h)=>n+h.total,0))};
}
const makeHistory=(id,dates,total)=>({id,days:dates.map(([date,trips])=>({date,trips})),total,source:'QA',note:''});
test('open cycle honors selected service dates, including future, mixed visits, holidays and travel',()=>{
 const rs=[seg('2026-12-26'),seg(today,today,[normal,long]),seg('2026-12-28')],f=family('QA',rs);
 f.booking.quote=JSON.stringify(quote(f,rs,{holiday:[{a:today,b:'2026-12-28',fee:200,name:'QA檔期',active:true}]}));
 const input=[datum(f)],before=JSON.stringify(input);
 const d=serviceRevenueReview(input,today,today,today);assert.equal(d.total,1550);assert.equal(d.trips,2);assert.equal(d.families,1);
 const m=serviceRevenueReview(input,'2026-12-01',today,today);assert.equal(m.total,2000);assert.equal(m.trips,3);assert.equal(m.estimatedEntries,0);
 assert.equal(revenueReview(input,'2026-12-01',today,today).total,0);
 assert.equal(JSON.stringify(input),before);
 const forecast=serviceRevenueReview(input,today,'2026-12-28',today);assert.equal(forecast.total,2200);assert.equal(forecast.elapsed.total,1550);assert.equal(forecast.future.total,650);assert.equal(forecast.future.trips,1);assert.equal(forecast.monthly[0].future.total,650);
 assert.equal(serviceRevenueReview(input,'2026-12-28','2026-12-28',today).total,650);assert.equal(revenueReview(input,today,'2026-12-28',today).total,0);
 assert.throws(()=>serviceRevenueReview(input,'2026-12-28',today,today));assert.throws(()=>serviceRevenueReview(input,today,'2027-02-30',today));assert.equal(JSON.stringify(input),before);
});
test('whole quote adjustment allocation conserves amount across open cycles and dates, no future pull-forward',()=>{
 const rs=[seg('2026-12-25'),seg('2026-12-27','2026-12-28',[long])],f=family('合併週期',rs);
 const q=quote(f,rs,{travel:0,adjust:-101});f.booking.quote=JSON.stringify(q);const input=[datum(f)];
 const full=serviceRevenueReview(input,'2026-12-25','2026-12-28',today);
 assert.equal(full.total,q.total);assert.equal(full.trips,3);assert.equal(full.estimatedEntries,3);
 const partial=serviceRevenueReview(input,'2026-12-25',today,today);
 assert.equal(partial.total,full.days.filter(d=>d.date<=today).reduce((n,d)=>n+d.total,0));assert.ok(partial.total<q.total);
 const todayOnly=serviceRevenueReview(input,today,today,today);assert.equal(todayOnly.total,full.days.find(d=>d.date===today).total);
 const old=revenueReview(input,'2026-12-25',today,today);assert.equal(old.total,0);
 // If a formerly quoted cycle changes, do not allocate its old whole discount.
 f.booking.segments=[JSON.stringify(rs[0])];const changed=serviceRevenueReview([datum(f)],'2026-12-25',today,today);assert.equal(changed.knownEntries,0);assert.equal(changed.pendingTrips,1);
});
test('history totals allocate by trips only and deduplicate exact formal supplement; confirmed formal quote supersedes',()=>{
 const rs=[seg('2026-11-30'),seg('2026-12-01','2026-12-01',[normal,normal])],f=family('QA歷史',rs);
 savePastIncome(f,bookingSegments(f.booking),makeHistory('history',[['2026-11-30',1],['2026-12-01',2]],1000),today);
 let report=serviceRevenueReview([datum(f)],'2026-11-30','2026-12-01',today);
 assert.equal(report.total,1000);assert.equal(report.trips,3);assert.deepEqual(report.days.map(d=>d.total),[333,667]);assert.equal(report.estimatedEntries,2);assert.equal(report.monthly[0].total,333);
 f.booking.quote=JSON.stringify(quote(f,rs,{travel:0}));
 report=serviceRevenueReview([datum(f)],'2026-11-30','2026-12-01',today);
 assert.deepEqual(report.days.map(d=>d.total),[400,800]);assert.equal(report.trips,3);assert.equal(report.estimatedEntries,0);
});
test('unknown and zero amounts stay distinct; recorded reservation counted once, overlaps and unknown visit counts exposed',()=>{
 const rs=[seg(today)],a=family('未確認',rs),b=family('零元',rs),c=family('已記錄'),d=family('趟次未知');
 b.booking.quote=JSON.stringify({...quote(b,rs,{travel:0,adjust:-400})});
 const recorded=visits=>[{state:'confirmed',days:[{date:today,visits}]}];
 const input=[datum(a,recorded([normal])),datum(b),datum(c,recorded([normal,normal])),datum(d,recorded(null))];
 const z=serviceRevenueReview(input,today,today,today);
 assert.equal(z.total,0);assert.equal(z.knownEntries,1);assert.equal(z.pendingEntries,3);assert.equal(z.trips,4);assert.equal(z.pendingTrips,3);assert.equal(z.families,4);assert.equal(z.unknownTrips,1);assert.equal(z.overlaps,1);
 assert.equal(z.rows.find(r=>r.name==='零元').amount,0);assert.equal(z.rows.find(r=>r.name==='未確認').amount,null);
});
test('newer quotes supersede, holiday exclusion and travel waiver are honored without current-rate lookup',()=>{
 const rs=[seg(today)],f=family('更新',rs),old=quote(f,rs,{travel:50}),newer=quote(f,rs,{travel:0,date:'2026-12-02T00:00:00Z',exclude:true,holiday:[{a:today,b:today,name:'QA',active:true,fee:200}]});
 f.booking.quoteHistory=[JSON.stringify(old)];f.booking.cycleQuotes=[JSON.stringify({...newer,travelWaived:true,originalTravel:50,showTravelWaiver:false})];
 const r=serviceRevenueReview([datum(f)],today,today,today);assert.equal(r.total,400);assert.equal(r.estimatedEntries,0);
});

test('future cross-year service date forecast retains credit, unquoted and overlapping records; zero dates remain zero',()=>{
 const rs=[seg('2026-12-31'),seg('2027-01-01','2027-01-01',[long])],f=family('跨年',rs),pending=family('未報價',[seg('2027-01-02')]);
 f.booking.quote=JSON.stringify({...quote(f,rs,{adjust:-73,holiday:[{a:'2027-01-01',b:'2027-01-01',fee:200,name:'QA',active:true}]}),adjustKind:'credit'});
 const recorded=[{state:'confirmed',days:[{date:'2027-01-01',visits:[long]},{date:'2027-01-03',visits:[normal]}]},{state:'cancelled',days:[{date:'2027-01-04',visits:[normal]}]}],input=[datum(f,recorded),datum(pending)],before=JSON.stringify(input);
 const r=serviceRevenueReview(input,'2026-12-31','2027-01-04',today);
 assert.equal(r.total,1350);assert.equal(r.elapsed.total,0);assert.equal(r.future.total,1350);assert.equal(r.trips,4);assert.equal(r.pendingTrips,2);assert.equal(r.overlaps,1);assert.equal(r.estimatedEntries,0);
 assert.deepEqual(r.days.map(x=>x.total),[450,900,0,0,0]);assert.deepEqual(r.monthly.map(x=>x.total),[450,900]);
 assert.equal(serviceRevenueReview(input,'2028-02-29','2028-02-29',today).total,0);assert.equal(revenueReview(input,'2026-12-31','2027-01-04',today).total,0);assert.equal(JSON.stringify(input),before);
});
