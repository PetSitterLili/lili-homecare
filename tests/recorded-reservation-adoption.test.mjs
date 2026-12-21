import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,reservationSegments,manualReservation,bookingSegments,planRecordedReservation,saveRecordedReservation,applyLineReservations} from '../docs/workspace-model.mjs';
import {quoteKey,collectionCycles,confirmedCycleQuote} from '../docs/quote.mjs';
const visits=[{period:'早上',service:'陪伴專案',minutes:'30',start:'08:00',end:'10:00',note:''},{period:'晚上',service:'陪伴專案',minutes:'30',start:'17:00',end:'19:00',note:''}];
function source(id,dates,vs=visits){const r=manualReservation(id,dates,vs);r.source={file:'QA-LINE-source',records:[1],messageDates:['2026-12-01']};r.notes='QA 原始需求';r.quotedTotal=1800;return r;}
const juneDates=['2027-06-05','2027-06-06','2027-06-07','2027-06-08'],octDates=['2027-10-21','2027-10-22','2027-10-23'];
function setup(){const f=fresh();f.name='QA';f.groups.cat.pets=[{name:'QA貓'}];const a=source('june',juneDates),b=source('oct',octDates);f.lineReservations=[a,b];return {f,a,b};}
function confirmedJune(f){const q={key:quoteKey(f),date:'2026-12-01T00:00:00Z',km:8,travel:100,adjust:0,rows:[{k:'陪伴專案|30',label:'陪伴專案',n:8,min:30,fee:400,unit:500}],holidays:[],exclude:false,total:4000};f.booking.quote=JSON.stringify(q);f.booking.quoteHistory=['history sentinel'];f.booking.cycleQuotes=[];return f.booking.quote;}
test('two separate LINE records are explicitly adopted; June quote and both source records are retained',()=>{
 const {f,a,b}=setup(),before=structuredClone(f);
 assert.equal(planRecordedReservation(f,a).segments.length,1);assert.deepEqual(f,before);
 assert.equal(saveRecordedReservation(f,a).adopted,true);const quote=confirmedJune(f),june=structuredClone(f.booking.segments);
 const orig=structuredClone(b.days),notes=b.notes,sourceData=structuredClone(b.source);
 assert.equal(saveRecordedReservation(f,b).adopted,true);assert.deepEqual(f.booking.segments.slice(0,1),june);assert.equal(f.booking.quote,quote);assert.deepEqual(f.booking.quoteHistory,['history sentinel']);assert.deepEqual(f.booking.cycleQuotes,[]);
 assert.deepEqual(f.lineReservations.map(r=>r.state),['adopted','adopted']);assert.deepEqual(b.originalDays,orig);assert.equal(b.notes,notes);assert.deepEqual(b.source,sourceData);
 const rs=bookingSegments(f.booking),cs=collectionCycles(rs);assert.equal(cs.length,2);assert.equal(confirmedCycleQuote(f,rs,cs[0]).total,4000);assert.equal(confirmedCycleQuote(f,rs,cs[1]),null);
 assert.equal(rs.reduce((n,s)=>n+(Math.round((Date.parse(s.b)-Date.parse(s.a))/86400000)+1)*s.visits.length,0),14);
 assert.throws(()=>saveRecordedReservation(f,b),/預約已變動/);assert.equal(f.booking.segments.length,2);
});
test('incomplete fields are saved without adopting and exact blocker is shown',()=>{
 const {f,b}=setup();const draft=structuredClone(b);draft.days[0].visits[1].minutes=null;
 assert.match(planRecordedReservation(f,draft).reason,/2027-10-21 第 2 趟：服務分鐘待確認/);
 assert.equal(saveRecordedReservation(f,draft).adopted,false);assert.equal(b.state,'confirmed');assert.equal(b.days[0].visits[1].minutes,null);assert.equal(f.booking.segments,undefined);assert.equal(b.originalDays[0].visits[1].minutes,30);
 assert.equal(saveRecordedReservation(f,{...draft,days:b.originalDays}).adopted,true);
});
test('overlap with current or another pending record is rejected before mutating anything',()=>{
 const {f,a,b}=setup();saveRecordedReservation(f,a);const before=structuredClone(f);
 const overlapping=structuredClone(b);overlapping.days[0].date='2027-06-08';assert.throws(()=>saveRecordedReservation(f,overlapping),/日期與既有預約重疊/);assert.deepEqual(f,before);
 const pending=source('other',['2027-10-20']);f.lineReservations.push(pending);overlapping.days[0].date='2027-10-20';const snapshot=structuredClone(f);assert.throws(()=>saveRecordedReservation(f,overlapping),/日期與既有預約重疊/);assert.deepEqual(f,snapshot);
});
test('legacy text and malformed existing bookings are preserved rather than silently replaced',()=>{
 const {f,b}=setup();f.booking.dates='舊預約日期';assert.match(planRecordedReservation(f,b).reason,/舊式文字預約/);assert.equal(saveRecordedReservation(f,b).adopted,false);assert.equal(f.booking.dates,'舊預約日期');
 delete f.booking.dates;f.booking.segments=['invalid source'];assert.match(planRecordedReservation(f,b).reason,/資料格式異常/);assert.equal(saveRecordedReservation(f,b).adopted,false);assert.deepEqual(f.booking.segments,['invalid source']);assert.equal(b.state,'confirmed');
});
test('batch LINE import stays pending; explicit adoption only changes the chosen record',()=>{
 const {f,a,b}=setup();f.lineReservations=[];const {next,adopted}=applyLineReservations(f,[a,b]);assert.equal(adopted,0);assert.deepEqual(next.lineReservations.map(r=>r.state),['confirmed','confirmed']);saveRecordedReservation(next,next.lineReservations[0]);assert.deepEqual(next.lineReservations.map(r=>r.state),['adopted','confirmed']);
});
