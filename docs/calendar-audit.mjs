import {bookingSegments,readLineReservations,validServiceDate,manualReservation,reservationSegments,bindPendingNotes} from './workspace-model.mjs?v=2.0.1126.157';

export const CALENDAR_ACCOUNT='petsitterlili2025@gmail.com';
export const CALENDAR_SCOPE='https://www.googleapis.com/auth/calendar.events.owned.readonly';
const API='https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(CALENDAR_ACCOUNT)+'/events';
const dayMs=86400000, dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}), timeFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateAt=d=>{const p=Object.fromEntries(dateFmt.formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
export const addCalendarDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*dayMs).toISOString().slice(0,10);
const checkRange=(a,b)=>{if(!validServiceDate(a)||!validServiceDate(b)||a>b||!validServiceDate(addCalendarDays(b,1)))throw Error('請選擇有效的查詢起訖日期。');};

export class CalendarAuditReader {
 #token='';#expires=0;#generation=0;
 get connected(){return !!this.#token&&Date.now()+5000<this.#expires;}
 forget(){this.#token='';this.#expires=0;this.#generation++;}
 async authorize(clientId,oauth=globalThis.google?.accounts?.oauth2){
  this.forget();const generation=this.#generation;
  if(!clientId?.endsWith('.apps.googleusercontent.com')||!oauth?.initTokenClient)throw Error('Google 授權元件尚未就緒，請確認網路後再試。');
  const auth=await new Promise((resolve,reject)=>{
   const c=oauth.initTokenClient({client_id:clientId,scope:CALENDAR_SCOPE,include_granted_scopes:false,login_hint:CALENDAR_ACCOUNT,callback:r=>r?.error?reject(Error('Google 行事曆授權未完成。')):resolve(r),error_callback:()=>reject(Error('Google 授權視窗未完成，請再試一次。'))});
   c.requestAccessToken({prompt:'',include_granted_scopes:false});
  });
  if(generation!==this.#generation)throw Error('本次授權已取消。');
  const scopes=String(auth?.scope||'').trim().split(/\s+/).filter(Boolean);
  if(!auth?.access_token||scopes.length!==1||scopes[0]!==CALENDAR_SCOPE||!Number.isFinite(Number(auth.expires_in))||Number(auth.expires_in)<=5)throw Error('未取得獨立的行事曆唯讀授權，已停止讀取。');
  this.#token=auth.access_token;this.#expires=Date.now()+Number(auth.expires_in)*1000;
 }
 async events(from,to,{signal,fetcher=globalThis.fetch}={}){
  checkRange(from,to);
  if(!this.connected)throw Error('行事曆尚未授權，請重新連接。');
  const token=this.#token,all=new Map(),pages=new Set();let pageToken='';
  do{
   if(!this.connected||this.#token!==token)throw Error('行事曆授權已變更，請重新查詢。');
   const params=new URLSearchParams({timeMin:from+'T00:00:00+08:00',timeMax:addCalendarDays(to,1)+'T00:00:00+08:00',timeZone:'Asia/Taipei',singleEvents:'true',showDeleted:'false',eventTypes:'default',maxResults:'250',fields:'nextPageToken,accessRole,items(id,summary,status,eventType,start(date,dateTime),end(date,dateTime),endTimeUnspecified)',...(pageToken?{pageToken}:{})});
   const response=await fetcher(API+'?'+params,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:signal||AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+token}});
   if(!response.ok){
    if(response.status===401){this.forget();throw Error('行事曆授權已到期，請重新連接。');}
    if(response.status===403){let reason='';try{const e=(await response.json()).error;reason=(e?.errors||[]).map(x=>x.reason).join(' ')+' '+(e?.details||[]).map(x=>x.reason).join(' ');}catch{}
     if(/accessNotConfigured|SERVICE_DISABLED/i.test(reason))throw Error('Google Calendar API 尚未啟用，需在原 CRM 的 Google Cloud 專案啟用後再查詢。');
     throw Error('Google 拒絕行事曆讀取。請確認保姆帳號已同意唯讀存取；若仍失敗，需核對 Google Cloud 的 API／授權設定。');}
    throw Error('行事曆讀取未完成（'+response.status+'），沒有使用部分結果。');
   }
   const data=await response.json();
   if(data?.accessRole!=='owner'){this.forget();throw Error('無法確認保姆主日曆的擁有者身分，已停止讀取。');}
   if(!Array.isArray(data.items)||data.items.some(e=>!e||typeof e.id!=='string'||!e.id))throw Error('行事曆回傳不完整，請重新查詢。');
   for(const e of data.items){if(all.has(e.id)&&JSON.stringify(all.get(e.id))!==JSON.stringify(e))throw Error('行事曆資料於查詢中變動，請重新查詢。');all.set(e.id,e);}
   pageToken=data.nextPageToken||'';
   if(pageToken){if(typeof pageToken!=='string'||pages.has(pageToken))throw Error('行事曆分頁異常，請重新查詢。');pages.add(pageToken);}
  }while(pageToken);
  return [...all.values()];
 }
}

const compact=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const noFamilySuffix=s=>String(s??'').trim().replace(/家$/u,'');
// Unicode decorations are not identity. Strip whole keycaps (including their
// digits), pictographs, flags, modifiers, symbol characters and joiners; retain
// the written words and ordinary numbers such as the actual number of cats.
const calendarText=s=>String(s??'').normalize('NFKC').replace(/(?:[0-9#*]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\p{S}\u200D\uFE0E\uFE0F\u{E0020}-\u{E007F}])/gu,'');
const stripTitle=s=>calendarText(s).trim().replace(/(?:[0-9#*]\uFE0F?\u20E3|[\p{Extended_Pictographic}\uFE0F\s])+$/u,'').replace(/^(?:(?:[vV](?=\s|[\d\p{Script=Han}\p{Extended_Pictographic}]))|[警藏信]|[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]|\s|\d{1,4}(?=[:：\s\p{Script=Han}\p{L}])[:：]?)+/u,'').trim();
const notCare=/家訪|初訪|面談|諮詢|取鑰匙|拿鑰匙|歸還鑰匙|還鑰匙|交接鑰匙|取消|暫定|待確認|休假|請假|不接案|停接|休息/u;
function aliasList(f){
 const names=[noFamilySuffix(f.name),...String(noFamilySuffix(f.name)).split(/[、,，＋+／/＆&]/u),...Object.values(f.groups||{}).flatMap(g=>Array.isArray(g?.pets)?g.pets.map(p=>p.name):[])];
 return [...new Set(names.map(compact).filter(x=>x&&x!=='未命名家庭'&&x!=='未命名'))];
}
function aliasHit(title,alias,strong=false){
 if(title===alias||title===alias+'家')return true;
 if(alias.length<2)return false;
 if(/^[a-z0-9]+$/.test(alias)){let at=title.indexOf(alias);while(at>=0){if(!/[a-z0-9]/.test(title[at-1]||'')&&!/[a-z0-9]/.test(title[at+alias.length]||'')&&(!strong||at+alias.length===title.length||title.slice(at+alias.length)==='家'))return true;at=title.indexOf(alias,at+1);}return false;}
 return strong?title.endsWith(alias)||title.endsWith(alias+'家'):title.includes(alias);
}
function eventInfo(e){
 const title=String(e.summary||'（未命名事項）'),start=e.start?.dateTime,end=e.end?.dateTime,allDay=!!e.start?.date;
 if(allDay){const date=validServiceDate(e.start.date);return {id:e.id,title,date,time:'全日'+(date&&e.end?.date&&e.end.date!==addCalendarDays(date,1)?'／跨日':''),reason:'全日事項，無法判定趟次'};}
 const s=new Date(start),t=new Date(end);
 if(!/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(start||'')||!/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(end||'')||!Number.isFinite(s.getTime())||!Number.isFinite(t.getTime())||s>=t)return {id:e.id,title,date:'',time:'時間待確認',reason:'日期或時間無法辨識'};
 const date=dateAt(s),last=dateAt(new Date(t.getTime()-1));
 return {id:e.id,title,date,time:timeFmt.format(s)+'～'+timeFmt.format(t),start:s.toISOString(),end:t.toISOString(),reason:date!==last?'跨日事項，無法判定趟次':e.endTimeUnspecified?'結束時間未定，需確認是否為單趟':''};
}
function familyName(f){return f.name?.trim()||'未命名家庭';}
function inactive(f){return f.archived?'已刪除家庭':f.clientRisk?.status==='blacklist'?'不接案家庭':'';}
// Identity ignores visual symbols; the original title is never changed and
// the literal bow remains available to the service-plan detector.
export function calendarChoiceKey(title){
 let k=calendarText(title).toLowerCase().trim();
 if(k==='（未命名事項）'||k==='(未命名事項)')return '';
 k=k.replace(/^[\p{P}\s]+/u,'').replace(/^v(?=\s|\d|[\p{Script=Han}])/u,'').trim()
 .replace(/^(?:[01]?\d|2[0-3]):[0-5]\d\s*/u,'')
 .replace(/^(?:[01]?\d|2[0-3])(?:[0-5]\d)?(?=\s|[\p{L}])(?!\s*[貓狗犬隻趟人位次年月日號元歲])\s*/u,'');
 return compact(k);
}
// Existing saved confirmations are kept. Re-key legacy entries on read only;
// if normalization creates conflicting mappings we require confirmation.
export function calendarMatchKey(m){
 if(m?.keyVersion===2)return m.key;
 const old=String(m?.key??''),clean=calendarText(old);
 // The old key generally already had its clock removed. Do not strip a
 // second leading number from that key (e.g. a meaningful road number).
 // Only re-run clock recognition when a preceding decoration blocked it.
 return old.trim()&&(!clean.trim()||/^\p{P}/u.test(clean.trim())||old.trim()[0]!==clean.trim()[0])?calendarChoiceKey(old):compact(clean);
}
const identity=f=>JSON.stringify([f.id,familyName(f),aliasList(f).sort()]);
const candidateFingerprint=items=>JSON.stringify(items.map(x=>identity(x.f)).sort());
const eventFingerprint=x=>JSON.stringify([x.id,x.title,x.date,x.start,x.end]);
export function rememberCalendarFamily(uncertain,family,individual=false){
 if(!uncertain?.assignable||!family||inactive(family)||(!uncertain.choiceKey&&!individual))return null;
 return {key:uncertain.choiceKey||'(未命名)',keyVersion:2,candidates:uncertain.candidateFingerprint,id:family.id,identity:identity(family),...(individual?{event:eventFingerprint(uncertain)}:{})};
}
export const CALENDAR_MATCH_STORAGE='lili-calendar-family-matches-v1';
export function loadCalendarMatches(storage){
 try{const a=JSON.parse(storage.getItem(CALENDAR_MATCH_STORAGE)||'[]');return Array.isArray(a)?a.filter(x=>x&&['key','candidates','id','identity'].every(k=>typeof x[k]==='string'&&x[k].length)):[];}catch{return [];}
}
export function saveCalendarMatches(storage,matches){try{storage.setItem(CALENDAR_MATCH_STORAGE,JSON.stringify(matches));return true;}catch{return false;}}
const visitLabel=v=>v.arrivalAt|| (v.start&&v.end?v.start+'～'+v.end:v.period||'時段未指定');
// Only a clock actually written at the start of the title (after known admin marks).
// Calendar block boundaries include travel/buffer; they are not arrival times.
export function calendarTitleArrival(e,date){
 const title=String(e?.title||'').normalize('NFKC').replace(/^(?:[vV](?=[\s\d警藏信\p{S}])|[警藏信\p{S}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0E\uFE0F\u{E0020}-\u{E007F}\s]|[0-9#*]\uFE0F?\u20E3)+/u,'');
 // Explicit 1530/15:30, and the established hour shorthand 15 -> 15:00.
 // Reject number-like dates, charges, counts, and ambiguous species prefixes for hour-only titles.
 const m=title.match(/^(?:(\d{1,2}):([0-5]\d)|(\d{1,2})([0-5]\d)|(\d{1,2})(?:點|時)?)(?!\d)/u);
 if(!m||Number(m[1]||m[3]||m[5])>23)return null;
 const rest=title.slice(m[0].length).trim();
 if(!rest||/^(?:[年月日號元歲趟隻]|[-/～~至：:])/u.test(rest)||/^[貓狗犬]$/u.test(rest)||m[5]&&/^[貓狗犬人位次]/u.test(rest))return null;
 const time=String(Number(m[1]||m[3]||m[5])).padStart(2,'0')+':'+(m[2]||m[4]||'00');
 const at=Date.parse(date+'T'+time+':00+08:00'),start=Date.parse(e.start),end=Date.parse(e.end);
 return {time,withinBlock:Number.isFinite(at)&&at>=start&&at<end};
}

export function reviewCalendar(families,events,from,to,choices=new Map(),remembered=[]){
 checkRange(from,to);
 const index=families.map(f=>({f,id:f.id,name:familyName(f),aliases:aliasList(f),inactive:inactive(f)})),byId=new Map(index.map(x=>[x.id,x])),groups=new Map(),uncertain=[],excluded=[],issues=[];
 const inRange=d=>d>=from&&d<=to,key=(id,date)=>JSON.stringify([id,date]);
 const group=(item,date)=>{const k=key(item.id,date);if(!groups.has(k))groups.set(k,{id:item.id,name:item.name,date,events:[],formal:[],sources:[],invalid:false});return groups.get(k);};
 for(const item of index){
  const f=item.f;
  const rs=bookingSegments(f.booking||{}),valid=rs.filter(s=>validServiceDate(s.a)&&validServiceDate(s.b)),bad=(Array.isArray(f.booking?.segments)&&f.booking.segments.length!==valid.length)||(!Array.isArray(f.booking?.segments)&&f.booking?.segments!==undefined)||(!valid.length&&!!(f.booking?.dates||f.booking?.times));
  if(bad&&!item.inactive){item.invalid=true;issues.push({id:item.id,name:item.name,reason:'有舊式或異常預約，缺漏結果須人工確認'});}
  if(item.inactive)continue;
  for(const s of valid){const a=s.a>from?s.a:from,b=s.b<to?s.b:to;
   for(let t=Date.parse(a);t<=Date.parse(b);t+=dayMs){const date=new Date(t).toISOString().slice(0,10),g=group(item,date);if(g.formal.length)g.invalid=true;g.formal.push(...s.visits);}
  }
  for(const source of readLineReservations(f).filter(r=>r.state==='confirmed'))for(const d of source.days)if(inRange(d.date)){
   group(item,d.date).sources.push({id:source.id,state:source.state,visits:d.visits});
  }
  if(Array.isArray(f.lineReservations)&&f.lineReservations.some(r=>r?.state==='confirmed'&&!readLineReservations(f).includes(r))){
   item.invalid=true;issues.push({id:item.id,name:item.name,reason:'有異常的預約來源紀錄，需確認'});
  }
 }
 const seen=new Set();
 for(const e of events){
  if(!e||typeof e.id!=='string'||seen.has(e.id)||e.status==='cancelled'||e.eventType&&e.eventType!=='default')continue;seen.add(e.id);
  const info=eventInfo(e),title=compact(stripTitle(info.title)),candidates=index.filter(x=>x.aliases.some(a=>aliasHit(title,a)||compact(calendarText(info.title))===a)),strong=candidates.filter(x=>x.aliases.some(a=>aliasHit(title,a,true)||compact(calendarText(info.title))===a)),choice=choices.get(info.id);
  if(!info.date){uncertain.push({...info,reason:info.reason,candidates:[],assignable:false});continue;}
  // Overlapping multi-day events are returned by Google even if their start precedes the window.
  if(!inRange(info.date)){if(info.reason)uncertain.push({...info,reason:'跨入查詢區間的事項，需人工確認',candidates:[],assignable:false});continue;}
  if(choice==='ignore'){excluded.push({...info,reason:'本次核對標為非照護'});continue;}
  if(notCare.test(calendarText(info.title))){excluded.push({...info,reason:'標題可能非正式照護，未計入；請核對'});continue;}
  if(info.reason||e.status!=='confirmed'||/(?:[2-9２-９]|兩|二|三|四|多)\s*趟|早晚各/u.test(calendarText(info.title))){uncertain.push({...info,reason:info.reason||(e.status!=='confirmed'?'月曆事項尚未確認':'一筆事項可能包含多趟，需確認'),candidates:candidates.map(({id,name})=>({id,name})),assignable:false});continue;}
  const choiceKey=calendarChoiceKey(info.title),fingerprint=candidateFingerprint(candidates),saved=choiceKey?remembered.filter(x=>!x.event&&calendarMatchKey(x)===choiceKey):[],individual=remembered.filter(x=>x.event===eventFingerprint(info)),applicable=(individual.length?individual:saved).filter(x=>x.candidates===fingerprint),auto=candidates.length===1&&strong.length===1?strong[0]:null;
  // Multiple former symbol-specific groups may now collide. Never choose the
  // first one silently; all applicable records must agree on one valid identity.
  const prior=applicable[0],savedTarget=prior&&byId.get(prior.id);
  const verified=savedTarget&&!savedTarget.inactive&&applicable.every(x=>x.id===prior.id&&x.identity===prior.identity)&&identity(savedTarget.f)===prior.identity&&(!auto||auto.id===savedTarget.id)?savedTarget:null;
  const chosen=choice&&byId.get(choice),target=chosen||verified||(!choice&&!saved.length&&!individual.length?auto:null);
  if(!target||target.inactive){uncertain.push({...info,reason:target?.inactive||(saved.length||individual.length?'已記住的家庭或候選名稱有變動，需重新確認':candidates.length>1?'多戶名稱相符':candidates.length===1?'名稱僅部分相符，需確認':'未找到唯一家庭'),candidates:candidates.map(({id,name})=>({id,name})),assignable:true,choiceKey,candidateFingerprint:fingerprint});continue;}
  group(target,info.date).events.push({...info,manual:!!chosen||!!verified,remembered:!!verified&&!chosen});
 }
 const unresolvedDates=new Set(uncertain.map(x=>x.date));
 const rows=[...groups.values()].map(g=>{
  const item=byId.get(g.id),cal=g.events.length,formal=g.formal.length,source=g.sources.length===1&&Array.isArray(g.sources[0].visits)?g.sources[0].visits.length:null,duplicate=new Set(g.events.map(x=>x.start)).size!==cal;
  const crm=formal||source||0;let kind,reason='';
  if(g.invalid||item.invalid||duplicate||g.sources.length>1||formal&&g.sources.length){kind='review';reason=g.invalid?'正式日期重疊':item.invalid?'CRM 原資料需確認':duplicate?'月曆同時段重複事項':'正式與預約來源重疊／多組來源，未加總';}
  else if(g.sources.length){kind='recorded';reason='CRM 已記錄預約，未轉為正式趟次';if(source===null)reason+='；趟次未定';}
  else if(cal&&formal===0){kind='missing';reason='月曆有照護，CRM 未見該日正式預約';}
  else if(!cal&&formal){kind='crmOnly';reason=unresolvedDates.has(g.date)?'同日有未辨識事項，請先核對':'CRM 有預約，月曆尚未對上';}
  else if(cal!==formal){kind='count';reason='同戶同日趟次不同';}
  else{kind='match';}
  return {id:g.id,name:g.name,date:g.date,kind,reason,calendar:cal,formal,recorded:source,crm,events:g.events,visits:g.formal.map(visitLabel)};
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'zh-Hant'));
 const totals=Object.fromEntries(['match','missing','crmOnly','count','recorded','review'].map(k=>[k,rows.filter(x=>x.kind===k).length]));
 return {rows,totals,uncertain,excluded,issues,matchedTrips:rows.filter(x=>x.kind==='match').reduce((n,x)=>n+x.calendar,0)};
}


// Explicitly selected dates only. Existing trips are immutable; calendar block
// length is never a service duration, and partial-day differences do not identify which trip is missing.
export function calendarBatchBlockReason(result,r){
 if(!['missing','count'].includes(r.kind)||r.calendar<=r.formal)return '沒有可新增的差額';
 if(r.calendar>4)return '超過每日四趟，需人工核對';
 if(r.recorded!==null)return '已有預約來源，需人工核對';
 if(result.uncertain.some(x=>x.date===r.date))return '同日仍有未辨識／待確認事項';
 if(r.events.some((e,i)=>r.events.some((v,j)=>j!==i&&e.start<v.end&&v.start<e.end)))return '同戶月曆時段重疊，需人工核對';
 return '';
}
export function calendarBatchRows(result,id){
 return result.rows.filter(r=>r.id===id&&!calendarBatchBlockReason(result,r));
}
export const calendarRowKey=r=>JSON.stringify([r.id,r.date,r.calendar,r.formal,r.kind,r.events.map(e=>[e.id,e.title,e.start,e.end]).sort()]);
const blankVisit=()=>({period:'',service:'',minutes:null,start:'',end:'',note:''});
export function calendarDraft(f,rows){
 if(!rows.length||rows.length>366||new Set(rows.map(r=>r.date)).size!==rows.length||rows.some(r=>r.id!==f.id||!validServiceDate(r.date)||r.calendar<=r.formal||r.calendar>4||!['missing','count'].includes(r.kind)||r.recorded!==null))throw Error('選取的差異無法安全帶入');
 const existing=bookingSegments(f.booking);
 return {days:rows.map(r=>{
  const matches=existing.filter(s=>s.a<=r.date&&s.b>=r.date);
  if(matches.length>1||(matches[0]?.visits.length||0)!==r.formal)throw Error('原預約已變動，請重新核對');
  const ordered=[...r.events].sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
  const hints=ordered.map(e=>calendarTitleArrival(e,r.date));
  const available=[...new Map(hints.filter(Boolean).map(h=>[h.time,h])).values()];
  const newVisits=Array.from({length:r.calendar-r.formal},(_,i)=>{
   const v=blankVisit(),h=r.formal===0?hints[i]:null;
   if(h?.withinBlock)v.arrivalAt=h.time;
   // A literal bow in the Google title is the owner's explicit companionship marker.
   // A partial-day mismatch does not identify which event to import; never guess its plan.
   if(r.formal===0&&f.groups.cat&&!f.groups.dog&&ordered[i]?.title.includes('🎀'))v.service='陪伴專案';
   return v;
  });
  // With an existing trip, present the choices but never decide which event is unrecorded.
  const arrivalHints=newVisits.map((_,i)=>r.formal?available:(hints[i]?[hints[i]]:[]));
  return {date:r.date,existingCount:r.formal,visits:[...(matches[0]?.visits||[]).map(v=>({...v,minutes:Number(v.minutes)})),...newVisits],...(arrivalHints.some(x=>x.length)?{arrivalHints}:{})};
 }).sort((a,b)=>a.date.localeCompare(b.date))};
}
export function planCalendarBatch(f,rows,days){
 if(f.archived||f.clientRisk?.status==='blacklist'||f.booking.dates||f.booking.times)throw Error('家庭停用或有舊式預約，請先核對');
 const original=bookingSegments(f.booking),raw=f.booking.segments||[];
 if(!Array.isArray(raw)||raw.length!==original.length||original.some(s=>!validServiceDate(s.a)||!validServiceDate(s.b)))throw Error('原預約格式異常，未寫入');
 const sorted=[...original].sort((a,b)=>a.a.localeCompare(b.a));
 if(sorted.some((s,i)=>i&&s.a<=sorted[i-1].b))throw Error('原預約日期重疊，未寫入');
 const expected=calendarDraft(f,rows).days;
 if(days.length!==expected.length||new Set(days.map(d=>d.date)).size!==days.length)throw Error('日期變動，請重新核對');
 const additions=new Map();
 for(const d of expected){
  const edited=days.find(x=>x.date===d.date);
  if(!edited||edited.visits?.length!==d.visits.length||readLineReservations(f).some(r=>r.state==='confirmed'&&r.days.some(x=>x.date===d.date)))throw Error(d.date+' 已有其他來源或趟數變動，未寫入');
  // Existing visits are never rebuilt from editable inputs.
  const old=original.find(s=>s.a<=d.date&&s.b>=d.date)?.visits||[];
  const pending=manualReservation('calendar-preview',[d.date],edited.visits.slice(d.existingCount));
  const extra=reservationSegments(pending,f.groups);
  if(!extra)throw Error(d.date+'：請確認新增趟次的方案與服務分鐘');
  const added=extra[0].visits,points=[...old,...added].map(v=>v.arrivalAt).filter(Boolean);
  if(added.some(v=>v.arrivalAt&&points.filter(t=>t===v.arrivalAt).length>1))throw Error(d.date+'：新增趟次的預計抵達時間重複，請確認');
  additions.set(d.date,{a:d.date,b:d.date,visits:[...old,...extra[0].visits]});
 }
 const segments=[];
 for(let i=0;i<original.length;i++){
  const s=original[i],touched=[...additions.keys()].filter(d=>s.a<=d&&d<=s.b).sort();
  if(!touched.length){segments.push({s,raw:raw[i]});continue;}
  let start=s.a;
  for(const d of touched){
   if(start<d)segments.push({s:{...s,a:start,b:addCalendarDays(d,-1)}});
   segments.push({s:additions.get(d)});additions.delete(d);start=addCalendarDays(d,1);
  }
  if(start<=s.b)segments.push({s:{...s,a:start}});
 }
 for(const s of additions.values())segments.push({s});
 segments.sort((a,b)=>a.s.a.localeCompare(b.s.a));
 // Merge only new adjacent equivalent entries; preserve untouched raw records.
 const merged=[];
 for(const x of segments){const last=merged.at(-1);if(last&&!last.raw&&!x.raw&&addCalendarDays(last.s.b,1)===x.s.a&&JSON.stringify(last.s.visits)===JSON.stringify(x.s.visits))last.s.b=x.s.b;else merged.push(x);}
 const next=structuredClone(f);
 next.booking.segments=merged.map(x=>x.raw??JSON.stringify(x.s));
 next.booking.services=[...new Set(merged.flatMap(x=>x.s.visits.map(v=>v.service)))];
 bindPendingNotes(next);
 return next;
}


// Drive file versions can change for metadata alone; only a verified content
// digest is authority for accepting such a change. Never write cloud data here.
export async function verifyCalendarCloud(records,targetId,drive,{pause=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const conflict=reason=>Object.assign(Error('雲端家庭版本已變動：'+reason+'。請在本視窗重新核對雲端版本；編輯內容保留，未寫入'),{calendarCloudConflict:true});
 const version=v=>typeof v==='string'&&/^\d+$/.test(v)||typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?BigInt(v):null;
 const ids=new Set(records.map(r=>r.id)),remoteIds=new Set(records.map(r=>r.remote?.id));
 if(!ids.has(targetId)||ids.size!==records.length||remoteIds.size!==records.length||records.some(r=>!r.remote?.id||!r.remote?.base||version(r.remote.version)===null))throw conflict('本機同步基準不完整');
 const index=list=>Array.isArray(list)&&list.length===records.length&&new Set(list.map(x=>x?.id)).size===list.length&&list.every(x=>remoteIds.has(x?.id)&&version(x.version)!==null);
 let list=await drive.families();
 if(!index(list)){await pause(650);list=await drive.families();}
 if(!index(list))throw conflict('家庭清單新增、缺少、重複或版本不完整');
 const byId=new Map(list.map(x=>[x.id,x])),remotes=new Map();
 for(const r of records){
  const known=r.remote,listed=version(byId.get(known.id).version),baseline=version(known.version);
  if(r.id!==targetId&&listed===baseline)continue;
  let remote=await drive.load(known.id),actual=version(remote.version);
  if(actual===null||actual<baseline||actual<listed){await pause(300);remote=await drive.load(known.id);actual=version(remote.version);}
  if(actual===null||actual<baseline||actual<listed)throw conflict('無法確認最新雲端版本');
  if(remote.data?.id!==r.id||remote.base!==known.base)throw conflict('家庭實際內容與已同步基準不同');
  remotes.set(r.id,{...known,version:remote.version,etag:remote.etag,base:remote.base});
 }
 return remotes;
}
