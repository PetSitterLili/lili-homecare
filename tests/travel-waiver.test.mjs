import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteTravelTerms,travelWaiverText,quoteKey,quoteLines,collectionCycles,confirmedCycleQuote,confirmedCollectionMessage,historicalBookingReview,revenueReview} from '../docs/quote.mjs';
const visit={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:''};
const seg=(a,b=a,visits=[visit])=>({a,b,visits});
const rs=[seg('2026-12-12','2026-12-13')];
const f={name:'QA',groups:{cat:{pets:[{}]}},booking:{segments:rs.map(s=>JSON.stringify(s))}};
const make=(family,segments,{waived=true,show=false,original=100,adjust=0,holidays=[]}={})=>{
 const terms=quoteTravelTerms(original,waived,show),n=segments.reduce((sum,s)=>sum+(Math.round((Date.parse(s.b)-Date.parse(s.a))/86400000)+1)*s.visits.length,0),key=quoteKey({...family,booking:{segments:segments.map(s=>JSON.stringify(s))}});
 return {key,date:'2026-12-01T00:00:00.000Z',km:8,...terms,adjust,exclude:false,rows:[{k:'生活照顧|30',label:'30 分鐘生活照顧方案',n,min:30,fee:400,unit:400+terms.travel}],holidays,total:n*(400+terms.travel)+adjust+holidays.reduce((n,h)=>n+h.total,0)};
};
const withQuote=(family,q)=>({...family,booking:{...family.booking,quote:JSON.stringify(q)}});
const c=collectionCycles(rs)[0],bank={bank:'(000) 測試銀行',account:'0000000000000'};
test('travel terms preserve per-trip original, net charges are zero, old normal quote untouched',()=>{
 assert.deepEqual(quoteTravelTerms(100,true,false),{travel:0,travelWaived:true,originalTravel:100,showTravelWaiver:false});
 assert.deepEqual(quoteTravelTerms(100,false,true),{travel:100});
 assert.equal(quoteTravelTerms(-1,true,true),null);assert.equal(quoteTravelTerms(null,true,true),null);
 const q=make(f,rs,{waived:false});assert.equal(q.total,1000);assert.equal(confirmedCycleQuote(withQuote(f,q),rs,c).total,1000);
});
test('hidden waiver stays hidden in collection message and parent PDF quote lines',()=>{
 const q=make(f,rs),family=withQuote(f,q),confirmed=confirmedCycleQuote(family,rs,c);
 assert.equal(confirmed.total,800);assert.equal(confirmed.travel,0);
 const msg=confirmedCollectionMessage(confirmed,c,bank).message;assert.match(msg,/\$400 \* 2 = \$800/);assert.match(msg,/本次合計 \$800/);assert.doesNotMatch(msg,/車程|減免|\$200/);
 const pdf=quoteLines(family).join('\n');assert.match(pdf,/NT\$400 × 2 趟 = NT\$800/);assert.doesNotMatch(pdf,/車程|減免/);assert.match(travelWaiverText(q,{internal:true}),/NT\$100 × 2 趟，共 NT\$200/);
});
test('visible waiver remains a note, no double deduction; independent discount still works',()=>{
 const q=make(f,rs,{show:true,adjust:-50}),family=withQuote(f,q),confirmed=confirmedCycleQuote(family,rs,c);
 assert.equal(confirmed.total,750);const msg=confirmedCollectionMessage(confirmed,c,bank).message;
 assert.match(msg,/\$100 × 2 趟，共 \$200（已反映於上述費用）/);assert.match(msg,/優惠折抵：−\$50/);assert.match(msg,/本次合計 \$750/);
 assert.match(quoteLines(family).join('\n'),/本期車程費全額減免：NT\$100 × 2 趟，共 NT\$200/);
 assert.equal(revenueReview([{id:'a',f:family,rs}],'2026-12-01','2026-12-22','2026-12-22').total,750);
});
test('global quote allocates waiver by each exact cycle, with multiple visits, without double counting',()=>{
 const segments=[seg('2026-12-12','2026-12-13',[visit,visit]),seg('2026-12-17')],family={...f,booking:{segments:segments.map(s=>JSON.stringify(s))}},q=make(family,segments,{show:true});
 const full=withQuote(family,q),cycles=collectionCycles(segments);
 assert.equal(q.total,2000);
 const a=confirmedCycleQuote(full,segments,cycles[0]),b=confirmedCycleQuote(full,segments,cycles[1]);assert.equal(a.total,1600);assert.equal(b.total,400);
 assert.match(travelWaiverText(a),/NT\$100 × 4 趟，共 NT\$400/);assert.match(travelWaiverText(b),/NT\$100 × 1 趟，共 NT\$100/);
 assert.equal(historicalBookingReview(full,segments,'2026-12-22').entries.reduce((n,x)=>n+x.total,0),2000);
});
test('bad waiver metadata cannot create a confirmed quote; zero original creates no promotional text',()=>{
 const q=make(f,rs);assert.equal(confirmedCycleQuote(withQuote(f,{...q,originalTravel:-100}),rs,c),null);
 const zero=make(f,rs,{original:0,show:true});assert.equal(zero.total,800);assert.equal(travelWaiverText(zero),'');
});
