import test from 'node:test';
import assert from 'node:assert/strict';
import {quickPeriodQuote,collectionMessage,collectionBankValid} from '../docs/quote.mjs';
// Fictional bank only. Never include a real account in the public repository.
const bank={bank:'999測試銀行',account:'0000000000'};
const base={c:1,d:0,km:'0',med:'no',periods:[{a:'2027-08-09',b:'2027-08-09',n:1},{a:'2027-08-12',b:'2027-08-12',n:1}]};
test('explicit selected quote produces concise payment message, not both alternatives',()=>{
 const q=quickPeriodQuote(base);assert.equal(collectionMessage(q,bank).ready,false);
 const r=collectionMessage(q,{...bank,service:'生活照顧'});assert.equal(r.total,800);assert.equal(r.ready,true);
 assert.match(r.message,/8\/9、8\/12各一次 30分鐘生活照顧方案/);assert.ok(r.message.includes('$400 * 2 = $800'));assert.ok(r.message.endsWith('謝謝泥'));assert.ok(!r.message.includes('陪伴專案'));
 const noBank=collectionMessage(q,{service:'生活照顧'});assert.equal(noBank.ready,false);assert.equal(noBank.total,800);assert.ok(!noBank.message.includes('完成款項至'));
 assert.equal(collectionBankValid('999測試銀行','0000000000'),true);
});
test('mixed counts, uniform and variable holiday fees reconcile without guessing dates',()=>{
 const r=collectionMessage(quickPeriodQuote({...base,planMode:'mix',lifeTrips:'1'}),bank);assert.equal(r.total,1050);assert.ok(r.message.includes('$400 * 1 = $400'));assert.ok(r.message.includes('$650 * 1 = $650'));assert.ok(r.message.includes('本次合計 $1,050'));
 const input={...base,periods:[{a:'2027-02-03',b:'2027-02-04',n:1}],planMode:'mix',lifeTrips:'1'};
 const q=quickPeriodQuote(input);const holiday=collectionMessage(q,bank);assert.equal(holiday.total,1550);assert.equal(holiday.total,q.combinedTotal);assert.ok(holiday.message.includes('加成：$200 * 1 = $200'));assert.ok(holiday.message.includes('加成：$300 * 1 = $300'));
 assert.equal(collectionMessage(quickPeriodQuote({...input,excludeHoliday:true}),bank).total,1050);
 assert.equal(collectionMessage(quickPeriodQuote({...input,planMode:'life'}),bank).total,1300);
});
test('no payment for unknown or unconfirmed costs, reference alternatives or invalid date',()=>{
 for(const change of [{km:''},{km:'31'},{periods:[]},{c:7},{med:'yes'},{addons:{cage:'1',minutes:'',timeFee:''}}]){
  assert.equal(collectionMessage(quickPeriodQuote({...base,...change,planMode:'life'}),bank).ready,false);
 }
 assert.equal(collectionMessage(quickPeriodQuote({...base,med:'yes',planMode:'life'}),{...bank,confirmedMedical:true}).ready,true);
 assert.equal(collectionMessage(quickPeriodQuote({...base,c:0,d:1,walk:'long'}),bank).ready,false);
 const q=quickPeriodQuote({...base,c:0,d:1,walk:'yes'});assert.equal(collectionMessage(q,bank).total,1200);
});
