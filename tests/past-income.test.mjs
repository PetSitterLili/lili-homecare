import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,normalize,bookingSegments} from '../docs/workspace-model.mjs';
import {validPastIncome,pastIncomeDecision,savePastIncome,pastIncomeRecords,planPastIncomeImport,revenueReview,quoteKey} from '../docs/quote.mjs';
const today='2026-12-22';
const item=(id,days,total)=>({id,days:days.map(([date,trips])=>({date,trips})),total,source:'QA test',note:''});
const old=item('old',[['2025-11-06',1],['2025-11-08',2]],1200);
const unknown=item('pending',[['2026-10-01',1]],null);
const setup=()=>{const f=fresh();f.name='QA';return f;};
const report=f=>revenueReview([{id:f.id,f,rs:bookingSegments(f.booking)}],'2025-01-01',today,today);
test('historic exact dates and counts are durable, unknown amount is separate from zero, no current rates or quote mutations',()=>{
 const f=setup(),before=structuredClone(f.booking);
 savePastIncome(f,[],old,today);savePastIncome(f,[],unknown,today);
 assert.deepEqual(f.booking,before);assert.deepEqual(pastIncomeRecords(normalize(f)),[old,unknown]);
 assert.equal(report(f).total,1200);assert.equal(report(f).trips,3);assert.equal(report(f).pending[0].trips,1);
 assert.deepEqual(report(f).current[0].periods,[{a:'2025-11-06',b:'2025-11-06'},{a:'2025-11-08',b:'2025-11-08'}]);
 savePastIncome(f,[],{...unknown,total:0},today);assert.equal(report(f).pending.length,0);assert.equal(report(f).trips,4);
});
test('invalid, future, duplicate and partially overlapping history cannot be accepted',()=>{
 const f=setup();savePastIncome(f,[],old,today);
 assert(!validPastIncome(item('bad',[['2025-02-30',1]],100)));
 assert(!pastIncomeDecision(f,[],item('future',[[today,1]],100),today).ok);
 assert.throws(()=>savePastIncome(f,[],item('dup',[['2025-11-06',1]],400),today),/重疊/);
 assert.equal(report(f).total,1200);
});
test('import is read-only until apply, exact family match, idempotent, unknown stays pending',()=>{
 const f=setup(),packet={format:'lili-past-income',version:1,families:[{id:f.id,name:f.name,entries:[old,unknown]},{id:'missing',name:'missing',entries:[old]}]};
 let rows=planPastIncomeImport(packet,[{id:f.id,f,rs:[]}],today);
 assert.deepEqual(rows.map(r=>r.eligible),[true,true,false]);assert.equal(pastIncomeRecords(f).length,0);
 for(const r of rows.filter(r=>r.eligible))savePastIncome(f,[],r.item,today);
 rows=planPastIncomeImport(packet,[{id:f.id,f,rs:[]}],today);
 assert.deepEqual(rows.map(r=>r.eligible),[false,false,false]);assert.equal(report(f).total,1200);
});
test('exact unpriced formal cycle may be supplemented, confirmed quote supersedes, partial date overlap blocks',()=>{
 const f=setup();f.groups.cat.pets=[{name:'QA'}];
 f.booking.segments=[JSON.stringify({a:'2025-11-06',b:'2025-11-07',visits:[{service:'生活照顧',minutes:'30',period:'晚上',start:'',end:'',note:''}]})];
 const rs=bookingSegments(f.booking);
 assert.equal(rs.length,1);
 assert(!pastIncomeDecision(f,rs,item('half',[['2025-11-06',1]],400),today).ok);
 const all=item('complete',[['2025-11-06',1],['2025-11-07',1]],800);
 savePastIncome(f,rs,all,today);assert.equal(report(f).total,800);assert.equal(report(f).pending.length,0);
 f.booking.quote=JSON.stringify({key:quoteKey(f),date:'2025-11-01T00:00:00Z',km:0,travel:0,adjust:0,rows:[{k:'生活照顧|30',label:'生活照顧',n:2,min:30,fee:400,unit:400}],holidays:[],exclude:false,total:800});
 assert.equal(report(f).total,800);assert.equal(report(f).current.length,1);
});
