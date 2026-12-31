import test from 'node:test';
import assert from 'node:assert/strict';
import {CalendarAuditReader,CALENDAR_SCOPE,CALENDAR_ACCOUNT,reviewCalendar,addCalendarDays,calendarChoiceKey,rememberCalendarFamily,loadCalendarMatches,saveCalendarMatches} from '../docs/calendar-audit.mjs';
import {fresh,manualReservation} from '../docs/workspace-model.mjs';
const d='2026-12-29',n='2026-12-30',y='2027-01-01',v={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};
const seg=(a,b=a,visits=[v])=>JSON.stringify({a,b,visits});
const family=(name,pets=[],segments=[])=>{const f=fresh();f.name=name;f.groups.cat.pets=pets.map(name=>({name}));f.booking.segments=segments;return f;};
const timed=(id,summary,date=d,time='14:00',end='15:30',extra={})=>({id,summary,status:'confirmed',eventType:'default',start:{dateTime:date+'T'+time+':00+08:00'},end:{dateTime:date+'T'+end+':00+08:00'},...extra});
const response=(items,nextPageToken,accessRole='owner')=>({ok:true,json:async()=>({accessRole,items,nextPageToken})});
function authFor(scope=CALENDAR_SCOPE){
 let config,overrides;
 return {oauth:{initTokenClient:c=>(config=c,{requestAccessToken:o=>{overrides=o;c.callback({access_token:'mock-only',scope,expires_in:3600});}})},get:()=>({config,overrides})};
}
test('OAuth token asks only for owned calendar event read access and never combines Drive',async()=>{
 const reader=new CalendarAuditReader(),a=authFor();await reader.authorize('fixture.apps.googleusercontent.com',a.oauth);
 assert.equal(a.get().config.scope,CALENDAR_SCOPE);assert.equal(a.get().config.login_hint,CALENDAR_ACCOUNT);assert.equal(a.get().config.include_granted_scopes,false);assert.equal(a.get().overrides.include_granted_scopes,false);assert.equal(reader.connected,true);
 const calls=[];const result=await reader.events(d,y,{fetcher:async(url,o)=>{calls.push([new URL(url),o]);return calls.length===1?response([timed('a','QA')],'pageB'):response([timed('b','QA',y)]);}});
 assert.equal(result.length,2);assert.equal(calls.length,2);
 for(const [u,o] of calls){assert.equal(u.origin,'https://www.googleapis.com');assert.equal(decodeURIComponent(u.pathname),'/calendar/v3/calendars/'+CALENDAR_ACCOUNT+'/events');assert.equal(u.searchParams.get('timeMin'),d+'T00:00:00+08:00');assert.equal(u.searchParams.get('timeMax'),'2027-01-02T00:00:00+08:00');assert.equal(u.searchParams.get('singleEvents'),'true');assert.equal(u.searchParams.get('showDeleted'),'false');assert.doesNotMatch(u.searchParams.get('fields'),/description|location|attendees/);assert.equal(o.method,'GET');assert.equal(o.cache,'no-store');assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer mock-only');}
 assert.equal(calls[1][0].searchParams.get('pageToken'),'pageB');reader.forget();assert.equal(reader.connected,false);await assert.rejects(reader.events(d,y),/尚未授權/);
 const broad=authFor(CALENDAR_SCOPE+' https://www.googleapis.com/auth/drive.file');await assert.rejects(reader.authorize('fixture.apps.googleusercontent.com',broad.oauth),/獨立/);assert.equal(reader.connected,false);
});
test('wrong account, missing authorization, denied API, partial pages and repeated page tokens fail closed',async()=>{
 const r=new CalendarAuditReader(),a=authFor();await r.authorize('fixture.apps.googleusercontent.com',a.oauth);await assert.rejects(r.events(d,y,{fetcher:async()=>response([],null,'reader')}),/擁有者/);assert.equal(r.connected,false);
 await r.authorize('fixture.apps.googleusercontent.com',a.oauth);await assert.rejects(r.events(d,y,{fetcher:async()=>({ok:false,status:403,json:async()=>({error:{details:[{reason:'SERVICE_DISABLED'}]}})})}),/尚未啟用/);
 let i=0;await assert.rejects(r.events(d,y,{fetcher:async()=>++i===1?response([timed('a','QA')],'next'):{ok:false,status:500}}),/沒有使用部分結果/);
 await assert.rejects(r.events(d,y,{fetcher:async()=>response([],'same')}),/分頁異常/);
 await assert.rejects(r.events(y,d),/有效/);await assert.rejects(r.events(d,y,{fetcher:async()=>({ok:false,status:401})}),/到期/);assert.equal(r.connected,false);
});
test('cancelled authorization and stale authorization cannot become a connected token',async()=>{
 const r=new CalendarAuditReader();let cb;const oauth={initTokenClient:c=>{cb=c.callback;return{requestAccessToken:()=>{}};}};
 const task=r.authorize('fixture.apps.googleusercontent.com',oauth);r.forget();cb({scope:CALENDAR_SCOPE,access_token:'mock',expires_in:3600});await assert.rejects(task,/取消/);assert.equal(r.connected,false);
 const denied={initTokenClient:c=>({requestAccessToken:()=>c.callback({error:'access_denied'})})};await assert.rejects(r.authorize('fixture.apps.googleusercontent.com',denied),/未完成/);
});
test('known multi-pet titles, time prefixes, administrative emoji, road prefixes and multi-day dates compare by family-date',()=>{
 const a=family('小米、栗子家',['小米','栗子'],[seg(d,n),seg(y,y,[v,v])]),b=family('Amber家',['Amber'],[seg(d)]),c=family('灰灰家',['灰灰'],[seg(d)]);
 const events=[timed('1','v警🔑2030福星路栗子',d),timed('2','✅️15栗子小米',n),timed('3','08小米',y,'08:00','09:00'),timed('4','18福星路栗子',y,'18:00','19:00'),timed('5','1630 Amber',d),timed('6','16灰灰',d),timed('7','18灰灰',d,'18:00','19:00'),timed('7','18灰灰',d,'18:00','19:00')];
 const before=JSON.stringify([a,b,c,events]),r=reviewCalendar([a,b,c],events,d,y);
 assert.equal(r.totals.match,4);assert.equal(r.matchedTrips,5);assert.equal(r.totals.count,1);assert.equal(r.rows.find(x=>x.kind==='count').calendar,2);assert.equal(r.rows.find(x=>x.kind==='count').formal,1);assert.equal(r.uncertain.length,0);assert.equal(JSON.stringify([a,b,c,events]),before);
});
test('exact date differences, source-only recorded appointments, uncertain names, cancellations, all-day/long events and manual comparison',()=>{
 const a=family('小星家',['小星'],[seg(d)]),b=family('豆皮家',['豆皮'],[]),c=family('雪球家',['雪球'],[seg(n)]),same=family('另戶',['雪球']);
 b.lineReservations=[manualReservation('b-source',[d],[v])];const archived=family('早安家',['早安']);archived.archived=true;
 const e=[timed('1','14小星',n),timed('2','16豆皮'),timed('3','18雪球',n),timed('4','20早安'),timed('5','14新村兩貓'),timed('6','小星家訪'),timed('7','小星取消'),timed('8','豆皮',d,'19:00','20:00',{status:'cancelled'}),{id:'9',summary:'小星',status:'confirmed',start:{date:d},end:{date:n}},timed('10','小星',d,'23:00','23:59',{end:{dateTime:n+'T01:00:00+08:00'}})];
 const before=JSON.stringify([a,b,c,same,archived,e]);
 const r=reviewCalendar([a,b,c,same,archived],e,d,n);
 assert.equal(r.totals.missing,1);assert.equal(r.totals.crmOnly,2);assert.equal(r.totals.recorded,1);assert.equal(r.uncertain.length,5);assert.equal(r.excluded.length,2);
 const chosen=reviewCalendar([a,b,c,same,archived],e,d,n,new Map([['3',c.id],['5','ignore']]));assert.equal(chosen.totals.match,1);assert.equal(chosen.uncertain.length,3);assert.equal(chosen.excluded.length,3);
 assert.equal(JSON.stringify([a,b,c,same,archived,e]),before);
});
test('duplicate same-start and overlapping source entries flag review instead of summing',()=>{
 const f=family('月月家',['月月'],[seg(d)]);f.lineReservations=[manualReservation('src',[d],[v])];
 const r=reviewCalendar([f],[timed('1','月月'),timed('2','月月')],d,d);assert.equal(r.totals.review,1);assert.equal(r.totals.match,0);assert.equal(r.rows[0].formal,1);assert.equal(r.rows[0].recorded,1);
 const noSource=family('月月家',['月月'],[seg(d)]);assert.equal(reviewCalendar([noSource],[timed('1','月月'),timed('2','月月')],d,d).totals.review,1);
 const malformed=family('星星家',['星星'],['bad']);assert.equal(reviewCalendar([malformed],[timed('3','星星')],d,d).totals.review,1);
});
test('Taipei date, inclusive end, UTC conversion, future leap day and empty results',()=>{
 const f=family('泡泡家',['泡泡'],[seg(y)]),e=timed('t','泡泡',y,'00:10','01:00',{start:{dateTime:'2026-12-31T16:10:00Z'},end:{dateTime:'2026-12-31T17:00:00Z'}});
 assert.equal(reviewCalendar([f],[e],y,y).totals.match,1);assert.equal(reviewCalendar([f],[e],d,d).rows.length,0);assert.equal(addCalendarDays('2028-02-28',1),'2028-02-29');assert.equal(reviewCalendar([],[],'2028-02-29','2028-02-29').matchedTrips,0);
});

test('only suffix or exact family aliases are automatic; keycap reminders are ignored and multiple-visit titles stay uncertain',()=>{
 const f=family('麻糬、芝麻家',['麻糬','芝麻'],[seg(d)]),single=family('布丁家',['布丁']);
 const r=reviewCalendar([f,single],[timed('a','v🔑16麻糬芝麻4️⃣5️⃣'),timed('b','14布丁冰淇淋'),timed('c','16布丁2趟'),timed('d','布丁早晚各一次')],d,d);
 assert.equal(r.totals.match,1);assert.equal(r.uncertain.length,3);assert.equal(r.uncertain.find(x=>x.id==='b').assignable,true);assert.equal(r.uncertain.find(x=>x.id==='c').assignable,false);
});


test('adopted provenance never revives deleted formal trips, including partial date deletion',()=>{
 const f=family('卡咪家',['卡咪'],[seg(d)]);
 f.lineReservations=[{...manualReservation('historical',[d,n],[v]),state:'adopted'}];
 const before=JSON.stringify(f);
 assert.equal(reviewCalendar([f],[],d,n).rows.length,1);
 assert.equal(reviewCalendar([f],[],d,n).totals.recorded,0);
 assert.equal(reviewCalendar([f],[timed('x','卡咪',n)],d,n).totals.missing,1);
 f.booking.segments=[];
 assert.equal(reviewCalendar([f],[],d,n).rows.length,0);
 assert.equal(reviewCalendar([f],[timed('x','卡咪',n)],d,n).totals.missing,1);
 assert.deepEqual(JSON.parse(before).lineReservations,f.lineReservations);
});
test('confirmed aliases share known marker variants and survive requery; changed identity or candidate is reviewed',()=>{
 const f=family('星月家',['星月']),g=family('別戶',['別戶']);
 const events=[timed('a','💰14新村兩貓',d),timed('b','🎀16新村兩貓',n)];
 const r=reviewCalendar([f,g],events,d,n);
 assert.equal(r.uncertain.length,2);
 assert.equal(r.uncertain[0].choiceKey,r.uncertain[1].choiceKey);
 assert.notEqual(calendarChoiceKey('新村2貓'),calendarChoiceKey('新村3貓'));
 const m=rememberCalendarFamily(r.uncertain[0],f),mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
 assert(saveCalendarMatches(storage,[m]));
 const restored=loadCalendarMatches(storage);
 const resolved=reviewCalendar([f,g],events,d,n,new Map(),restored);
 assert.equal(resolved.uncertain.length,0);assert.equal(resolved.totals.missing,2);
 assert(resolved.rows.every(x=>x.id===f.id&&x.events[0].remembered));
 const exception=rememberCalendarFamily(r.uncertain[1],g,true);
 const split=reviewCalendar([f,g],events,d,n,new Map(),[m,exception]);
 assert.equal(split.rows.find(x=>x.date===n).id,g.id);
 const renamed=structuredClone(f);renamed.name='改名家';
 assert.equal(reviewCalendar([renamed,g],events,d,n,new Map(),restored).uncertain.length,2);
 const other=family('新村兩貓家',['新村兩貓']);
 assert.equal(reviewCalendar([f,g,other],events,d,n,new Map(),restored).uncertain.length,2);
 const archived=structuredClone(f);archived.archived=true;
 assert.equal(reviewCalendar([archived,g],events,d,n,new Map(),restored).uncertain.length,2);
});

import {calendarBatchRows,calendarDraft,planCalendarBatch,calendarRowKey} from '../docs/calendar-audit.mjs';
import {bookingSegments} from '../docs/workspace-model.mjs';
test('calendar batch requires selected, identified, additive rows, preserves existing visits and quote records',()=>{
 const f=family('橘子家',['橘子'],[seg(d,n),seg('2027-01-08')]);
 f.booking.quote='unchanged';f.booking.cycleQuotes=['original'];f.booking.quoteHistory=['historical'];
 const original=structuredClone(f);
 const result=reviewCalendar([f],[timed('a','橘子',d,'08:00','09:00'),timed('b','橘子',d,'15:00','16:00'),timed('c','橘子',y)],d,'2027-01-08');
 const rows=calendarBatchRows(result,f.id);assert.deepEqual(rows.map(r=>[r.date,r.formal,r.calendar]),[[d,1,2],[y,0,1]]);
 const draft=calendarDraft(f,rows);assert.deepEqual(draft.days.map(x=>x.existingCount),[1,0]);assert.equal(draft.days[0].visits[1].minutes,null);
 assert.throws(()=>planCalendarBatch(f,rows,draft.days),/服務分鐘/);
 for(const x of draft.days)for(const v of x.visits.slice(x.existingCount)){v.service='生活照顧';v.minutes=45;}
 // Even altered editor representations of original visits cannot overwrite existing records.
 draft.days[0].visits[0].note='do not overwrite';
 const next=planCalendarBatch(f,rows,draft.days);
 assert.deepEqual(f,original);
 const rs=bookingSegments(next.booking);
 assert.deepEqual(rs.find(x=>x.a===d).visits[0],v);
 assert.equal(rs.find(x=>x.a===d).visits[1].minutes,'45');
 assert.equal(rs.find(x=>x.a===n).visits.length,1);assert.equal(next.booking.segments.at(-1),original.booking.segments.at(-1));
 for(const k of ['quote','cycleQuotes','quoteHistory'])assert.deepEqual(next.booking[k],f.booking[k]);
 assert.equal(next.lineReservations,undefined);
 assert.equal(calendarBatchRows(reviewCalendar([next],result.rows.flatMap(r=>r.events).map(e=>({id:e.id,summary:e.title,status:'confirmed',start:{dateTime:e.start},end:{dateTime:e.end}})),d,'2027-01-08'),f.id).length,0);
 assert.throws(()=>planCalendarBatch(next,rows,draft.days),/變動/);
});
test('unknown, recorded, overlapping calendar times, reverse differences and more than four trips are not importable',()=>{
 const f=family('橘子家',['橘子'],[seg(n)]);
 let events=[timed('a','橘子',d),timed('b','橘子',d,'14:30','16:00')];
 assert.equal(calendarBatchRows(reviewCalendar([f],events,d,y),f.id).length,0);
 events=[timed('a','橘子',d),timed('unknown','未知',d,'08:00','09:00')];
 assert.equal(calendarBatchRows(reviewCalendar([f],events,d,y),f.id).length,0);
 f.lineReservations=[manualReservation('qa-pending',[d],[v])];
 assert.equal(calendarBatchRows(reviewCalendar([f],[timed('a','橘子',d)],d,y),f.id).length,0);
 f.lineReservations=[];
 events=Array.from({length:5},(_,i)=>timed('a'+i,'橘子',d,'0'+(i+1)+':00','0'+(i+1)+':30'));
 assert.equal(calendarBatchRows(reviewCalendar([f],events,d,y),f.id).length,0);
});
test('batch detects changed dates, count, source or malformed data; new consecutive dates group without rewriting untouched raw segments',()=>{
 const f=family('橘子家',['橘子'],[seg('2027-02-01')]);
 const events=[timed('a','橘子',d),timed('b','橘子',n)];
 const rows=calendarBatchRows(reviewCalendar([f],events,d,y),f.id);
 const draft=calendarDraft(f,rows);for(const x of draft.days){x.visits[0].service='生活照顧';x.visits[0].minutes=30;}
 assert.throws(()=>planCalendarBatch(f,rows,draft.days.slice(0,1)),/日期變動/);
 assert.throws(()=>planCalendarBatch(f,rows,[{...draft.days[0],visits:[]},draft.days[1]]),/趟數變動/);
 const next=planCalendarBatch(f,rows,draft.days);
 assert.equal(bookingSegments(next.booking)[0].b,n);
 assert.equal(next.booking.segments.at(-1),f.booking.segments.at(-1));
 const changed=reviewCalendar([f],[timed('a','橘子',d,'16:00','17:00'),events[1]],d,y);
 assert.notEqual(calendarRowKey(rows[0]),calendarRowKey(changed.rows[0]));
 f.lineReservations=[manualReservation('new-source',[d],[v])];assert.throws(()=>planCalendarBatch(f,rows,draft.days),/其他來源/);
 f.lineReservations=[];f.booking.segments.push('bad');assert.throws(()=>planCalendarBatch(f,rows,draft.days),/格式異常/);
});

test('calendar title arrival uses explicit clocks, never calendar duration; ambiguous partial trips remain unassigned',()=>{
 const f=family('橘子家',['橘子'],[seg(d)]);
 const events=[timed('a','✅0830橘子',d,'08:00','09:00'),timed('b','v藏🔑1530橘子',d,'15:00','17:00'),timed('c','🎀1500橘子',n,'14:30','16:00'),timed('d','1830橘子',y,'17:30','22:30')];
 const result=reviewCalendar([f],events,d,y),rows=calendarBatchRows(result,f.id),draft=calendarDraft(f,rows);
 assert.equal(draft.days.length,3);assert.equal(draft.days[0].visits[1].arrivalAt,undefined);
 assert.deepEqual(draft.days[0].arrivalHints[0].map(x=>x.time),['08:30','15:30']);
 assert.equal(draft.days[1].visits[0].arrivalAt,'15:00');assert.equal(draft.days[2].visits[0].arrivalAt,'18:30');
 assert.equal(draft.days[2].visits[0].minutes,null);assert.equal(draft.days[2].visits[0].start,'');assert.equal(draft.days[2].visits[0].end,'');
 for(const x of draft.days){for(const visit of x.visits.slice(x.existingCount)){visit.service='生活照顧';visit.minutes=30;}}
 const next=planCalendarBatch(f,rows,draft.days);assert.deepEqual(bookingSegments(next.booking)[0].visits[0],v);
 assert.equal(bookingSegments(next.booking).at(-1).visits[0].arrivalAt,'18:30');
});
test('title clock parser rejects unmarked, malformed and date-like titles; outside block is only a choice',async()=>{
 const {calendarTitleArrival}=await import('../docs/calendar-audit.mjs');
 const e=title=>({title,start:d+'T14:30:00+08:00',end:d+'T16:00:00+08:00'});
 assert.deepEqual(calendarTitleArrival(e('✅１５３０貓咪家'),d),{time:'15:30',withinBlock:true});
 assert.deepEqual(calendarTitleArrival(e('🎀15:10橘子'),d),{time:'15:10',withinBlock:true});
 assert.deepEqual(calendarTitleArrival(e('✅15橘子'),d),{time:'15:00',withinBlock:true});
 assert.deepEqual(calendarTitleArrival(e('v藏🔑15點橘子'),d),{time:'15:00',withinBlock:true});
 assert.deepEqual(calendarTitleArrival(e('1830橘子'),d),{time:'18:30',withinBlock:false});
 for(const t of ['橘子','2貓家','20貓家','2560橘子','2027年橘子','1530元','1530貓','1530-1600橘子','1530'])assert.equal(calendarTitleArrival(e(t),d),null,t);
 const f=family('橘子家',['橘子']),r=reviewCalendar([f],[timed('q','1830橘子',d,'14:30','16:00')],d,d);
 const draft=calendarDraft(f,calendarBatchRows(r,f.id));assert.equal(draft.days[0].visits[0].arrivalAt,undefined);assert.deepEqual(draft.days[0].arrivalHints,[[{time:'18:30',withinBlock:false}]]);
});
test('arrival point validates and survives manual, stored and rendered reservations without changing service minutes',async()=>{
 const {validReservation,reservationSegments,bookingLines,normalize}=await import('../docs/workspace-model.mjs');
 const {pdfBookingLines}=await import('../docs/plan-pdf.mjs');
 const f=family('橘子家',['橘子']);const a={...v,arrivalAt:'15:30'};
 const r=manualReservation('qa',[d],[a]);assert(validReservation(r));
 assert.throws(()=>manualReservation('qa',[d],[{...a,start:'15:00',end:'16:00'}]));
 assert.throws(()=>manualReservation('qa',[d],[{...a,arrivalMode:'flex'}]));
 assert.throws(()=>manualReservation('qa',[d],[{...a,arrivalAt:'25:00'}]));
 f.booking.segments=reservationSegments(r,f.groups).map(JSON.stringify);
 const saved=normalize(f);assert.equal(bookingSegments(saved.booking)[0].visits[0].arrivalAt,'15:30');
 assert.equal(bookingSegments(saved.booking)[0].visits[0].minutes,'30');
 assert(bookingLines(saved.booking,saved.groups).includes('預計抵達時間：15:30'));
 assert(pdfBookingLines(saved).includes('預計抵達：15:30'));
});

test('multiple same-day and multi-day title clocks, bow plan only from an explicit matching title',()=>{
 const f=family('橘子家',['橘子']);
 const events=[timed('a','✅08橘子',d,'07:30','09:00'),timed('b','🎀1530橘子',d,'15:00','17:00'),timed('c','18橘子',n,'17:30','20:00')];
 const r=reviewCalendar([f],events,d,n),rows=calendarBatchRows(r,f.id),draft=calendarDraft(f,rows);
 assert.deepEqual(draft.days.map(x=>x.visits.map(v=>[v.arrivalAt,v.service])),[[['08:00',''],['15:30','陪伴專案']],[['18:00','']]]);
 for(const x of draft.days)for(const v of x.visits){v.service||='生活照顧';v.minutes=v.service==='陪伴專案'?60:30;}
 const next=planCalendarBatch(f,rows,draft.days);assert.deepEqual(bookingSegments(next.booking).map(s=>s.visits.map(v=>[v.arrivalAt,v.minutes])),[[['08:00','30'],['15:30','60']],[['18:00','30']]]);
 const partial=family('橘子家',['橘子'],[seg(d)]),rr=reviewCalendar([partial],events,d,n),dd=calendarDraft(partial,calendarBatchRows(rr,partial.id));
 assert.equal(dd.days[0].visits[1].arrivalAt,undefined);assert.equal(dd.days[0].visits[1].service,'');
});

test('cloud reconciliation accepts stale list and same-content metadata drift only',async()=>{
 const {verifyCalendarCloud}=await import('../docs/calendar-audit.mjs');
 const rows=['a','b','c'].map(id=>({id,remote:{id:'file-'+id,version:'10',base:'base-'+id}}));
 const list=[{id:'file-a',version:'9'},{id:'file-b',version:'11'},{id:'file-c',version:'10'}];
 const actual={a:'10',b:'11',c:'12'},loads=[];
 const drive={families:async()=>list,load:async file=>{const id=file.slice(5);loads.push(id);return {data:{id},version:actual[id],base:'base-'+id,etag:'etag-'+id};}};
 const result=await verifyCalendarCloud(rows,'c',drive,{pause:async()=>{}});
 assert.deepEqual(loads,['a','b','c']);assert.deepEqual([...result.values()].map(x=>x.version),['10','11','12']);
 assert(rows.every(r=>r.remote.version==='10'));
 const ordinary=await verifyCalendarCloud(rows,'c',{...drive,families:async()=>rows.map(r=>r.remote)},{pause:async()=>{}});assert.deepEqual([...ordinary.keys()],['c']);
});

test('cloud reconciliation blocks changed content, wrong identity, missing/extra/duplicate files, stale direct reads',async()=>{
 const {verifyCalendarCloud}=await import('../docs/calendar-audit.mjs');
 const rows=['a','b'].map(id=>({id,remote:{id:'file-'+id,version:'10',base:'base-'+id}})),list=rows.map(r=>({...r.remote,version:'11'}));
 const good=file=>({data:{id:file.slice(5)},base:'base-'+file.slice(5),version:'11',etag:'etag'});
 const verify=(l,load)=>verifyCalendarCloud(rows,'b',{families:async()=>l,load:async file=>load(file)},{pause:async()=>{}});
 for(const bad of [list.slice(0,1),[...list,{id:'file-c',version:'11'}],[list[0],list[0]],[{...list[0],version:undefined},list[1]]])await assert.rejects(verify(bad,good),/家庭清單/);
 await assert.rejects(verify(list,file=>({...good(file),base:'modified'})),/實際內容/);
 await assert.rejects(verify(list,file=>({...good(file),data:{id:'wrong'}})),/實際內容/);
 await assert.rejects(verify(list,file=>({...good(file),version:'10'})),/最新雲端版本/);
});

test('arbitrary decoration variants share saved old aliases, preserve plain numbers and bow-only plan semantics',async()=>{
 const f=family('測試家庭',['小甲','小乙']),g=family('其他家庭',['小丙']);
 const days=['2027-02-06','2027-02-07','2027-02-08','2027-02-09','2027-02-10'];
 const titles=['🏠🔑0930某路2貓4️⃣5️⃣','0930某路2貓4️⃣5️⃣','🎀0930某路2貓⭐','🇹🇼09某路2貓👩🏽‍🔧','📞🧧09某路2貓'];
 const events=titles.map((s,i)=>timed(String(i),s,days[i],'08:00','11:00'));
 assert(titles.every(t=>calendarChoiceKey(t)==='某路2貓'));
 assert.notEqual(calendarChoiceKey('09某路2貓'),calendarChoiceKey('09某路3貓'));
 assert.notEqual(calendarChoiceKey('09某路2貓'),calendarChoiceKey('09另一路2貓'));
 assert.equal(calendarChoiceKey('🏠🔑🎀4️⃣'), '');
 const {calendarMatchKey}=await import('../docs/calendar-audit.mjs');
 assert.equal(calendarMatchKey({key:'09某路2貓'}),'09某路2貓');
 assert.equal(calendarMatchKey({key:'🏠0930某路2貓4⃣5⃣'}),'某路2貓');
 const pending=reviewCalendar([f,g],events,days[0],days.at(-1));
 const m=rememberCalendarFamily(pending.uncertain[1],f);
 // Reuse an existing pre-upgrade entry without requiring the user to re-identify.
 const old={...m,key:'某路2貓4⃣5⃣'};delete old.keyVersion;
 const resolved=reviewCalendar([f,g],events,days[0],days.at(-1),new Map(),[old]);
 assert.equal(resolved.uncertain.length,0);const rows=calendarBatchRows(resolved,f.id);assert.equal(rows.length,5);
 const draft=calendarDraft(f,rows);
 assert.deepEqual(draft.days.map(x=>x.visits[0].arrivalAt),['09:30','09:30','09:30','09:00','09:00']);
 assert.deepEqual(draft.days.map(x=>x.visits[0].service),['','','陪伴專案','','']);
 assert.deepEqual(rows.map(x=>x.events[0].title),titles);
 const conflict=rememberCalendarFamily(pending.uncertain[0],g);const prior={...conflict,key:'🏠0930某路2貓4⃣5⃣'};delete prior.keyVersion;
 const ambiguous=reviewCalendar([f,g],events,days[0],days.at(-1),new Map(),[old,prior]);
 assert.equal(ambiguous.uncertain.length,5);assert.equal(calendarBatchRows(ambiguous,f.id).length,0);
 // A stored one-event exception is still authoritative for that exact event.
 const exception=rememberCalendarFamily(pending.uncertain[0],g,true);
 const split=reviewCalendar([f,g],events,days[0],days.at(-1),new Map(),[old,exception]);
 assert.equal(split.rows.find(x=>x.date===days[0]).id,g.id);assert.equal(split.rows.filter(x=>x.id===f.id).length,4);
 const nonCare=reviewCalendar([f],[timed('h','家🏠訪小甲',days[0])],days[0],days[0]);assert.equal(nonCare.excluded.length,1);
});

test('blocked calendar date remains in discrepancy with a specific reason, not eligible until resolved',async()=>{
 const {calendarBatchBlockReason}=await import('../docs/calendar-audit.mjs');
 const f=family('測試家庭',['小甲']);
 const events=[timed('a','🏠🔑0930小甲',d,'08:00','11:00'),timed('b','未知事項',d,'13:00','14:00'),timed('c','🎀09小甲',n,'08:00','11:00')];
 const result=reviewCalendar([f],events,d,n);
 assert.equal(result.totals.missing,2);
 assert.equal(calendarBatchBlockReason(result,result.rows[0]),'同日仍有未辨識／待確認事項');
 assert.deepEqual(calendarBatchRows(result,f.id).map(x=>x.date),[n]);
 const resolved=reviewCalendar([f],events,d,n,new Map([['b','ignore']]));
 assert.deepEqual(calendarBatchRows(resolved,f.id).map(x=>x.date),[d,n]);
});
