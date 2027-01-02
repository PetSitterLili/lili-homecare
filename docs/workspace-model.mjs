
export const VERSION=2;
export const blanks=()=>({pets:[],food:{dry:{},wet:{},snack:{}},water:{},wash:{},toilet:{},play:{},walk:{},health:{}});
export function fresh(){return {schema:2,id:crypto.randomUUID(),name:'',clientRisk:{status:'normal',note:''},contact:{},booking:{services:[]},media:{status:'pending',note:''},entry:{},environment:'',extra:'',groups:{cat:blanks()},photos:[],runs:[],updatedAt:null};}
export const fields={
dry:[['bowl','餐碗／碗架數量、辨識與位置'],['item','飼料品項'],['amount','份量'],['unit','單位'],['location','備品位置'],['leftover','剩食處理'],['note','特殊交代／個別差異']],
wet:[['bowl','餐碗／碗架數量、辨識與位置'],['item','罐頭／餐包／鮮食品項'],['amount','份量'],['unit','單位'],['water','加水方式'],['supplement','保養品與添加方式'],['location','備品位置'],['leftover','剩食處理'],['note','特殊交代／個別差異']],
snack:[['item','可給的零食'],['amount','份量'],['unit','單位'],['location','備品位置'],['note','禁忌／特殊交代']],
water:[['place','水碗／飲水機數量與位置'],['source','水源與備水位置'],['care','換水／補水方式'],['note','特殊交代']],
wash:[['sponge','原有菜瓜布狀態'],['spongePlace','原有菜瓜布辨識與位置'],['spongePresence','菜瓜布有無'],['spongeFeature','菜瓜布特徵'],['spongeLocation','菜瓜布位置'],['spongeRemark','菜瓜布備註'],['soap','原有洗碗精狀態'],['soapPlace','原有洗碗精辨識與位置'],['soapPresence','洗碗精有無'],['soapFeature','洗碗精特徵'],['soapLocation','洗碗精位置'],['soapRemark','洗碗精備註'],['note','洗滌位置／特殊交代']],
toilet:[['place','砂盆／尿墊數量與位置'],['spare','備品位置'],['waste','廢棄物處理'],['usual','平常如廁狀況'],['note','特殊交代']],
play:[['likes','安撫方式／互動喜好'],['toys','玩具與位置'],['note','個別差異／注意事項']],
walk:[['time','時間／路線'],['tools','牽繩、胸背與便袋位置'],['note','安全與雨天交代'],['returnNote','返家用品位置／特殊交代']],
health:[['status','健康與處置確認'],['note','對象、藥品、份量、時段與操作／觀察事項']]
};
export const titles={dry:'乾乾',wet:'濕食',snack:'零食',water:'飲水',wash:'洗滌',toilet:'如廁與清潔',play:'陪伴與互動',walk:'散步與返家整理',health:'醫療與健康'};

// Store row metadata as strings alongside existing text fields, preserving schema 2.
// Each grouped row keeps its own relationship and a readable legacy text projection.
export const careRowLayouts={
 food:[['item','品項'],['location','備品位置'],['amount','份量／頻率'],['unit','單位']],
 play:[['item','玩具／互動方式'],['location','位置']],
 water:[['item','水碗／飲水機（數量、辨識）'],['location','位置']]
};
export function careRowText(layout,parts){const v=k=>String(parts?.[k]||'').trim();const cells=[v('item'),v('location')?'位置：'+v('location'):''];if(layout==='food'){const amount=[v('amount'),v('unit')].filter(Boolean).join(' ');if(amount)cells.push('份量：'+amount);}return cells.filter(Boolean).join('｜');}
export function careRowParts(r){if(!r||!Object.hasOwn(careRowLayouts,r.layout)||!r.parts||typeof r.parts!=='object')return null;const parts={};for(const [key] of careRowLayouts[r.layout]){if(typeof r.parts[key]!=='string'||r.parts[key].length>4000)return null;parts[key]=r.parts[key];}return careRowText(r.layout,parts)===r.text?{layout:r.layout,parts}:null;}
const noteMeta=k=>'careNoteRows_'+k;
export const longHealthOptions=['健康寶寶','有長期健康狀況','尚未確認'];
export const currentHealthOptions=['無需處置','需要處置','觀察即可','待確認'];
export const longHealthLabel=v=>({'健康寶寶':'健康寶寶','有長期健康狀況':'有需要留意的地方','尚未確認':'尚未確認'})[v]||'尚未確認';
export const currentHealthLabel=v=>({'無需處置':'這次無額外照護需求','需要處置':'有需要協助的照護','觀察即可':'留意狀況即可','待確認':'尚未確認'})[v]||'尚未確認';
export const petHealthFields=[['longHealthNote','平時健康與照護'],['currentTreatment','這次照護交代'],['currentObservation','這次留意（既有觀察紀錄）']];
export function petHealthText(f,p,key){const spec=noteSpecs(f).find(s=>s.obj===p&&s.key===key);return spec?noteRows(spec).filter(r=>r.text.trim()&&noteActive(f,r)).map(r=>r.text).join('\n'):String(p[key]||'').trim();}
export function currentHealthHasText(f,p){return !!(petHealthText(f,p,'currentTreatment')||petHealthText(f,p,'currentObservation'));}
export function refreshHealthAfterEdit(f,spec){
 const p=spec.obj;if(!Object.values(f.groups).some(g=>g.pets.includes(p)))return;
 if(spec.key==='longHealthNote'){if(petHealthText(f,p,spec.key)&&(!p.longHealthStatus||p.longHealthStatus==='尚未確認'))p.longHealthStatus='有長期健康狀況';return;}
 if(!['currentTreatment','currentObservation'].includes(spec.key))return;
 const treatment=petHealthText(f,p,'currentTreatment'),observation=petHealthText(f,p,'currentObservation');
 // Only an explicit edit/move changes the answer. An expired row does not become current.
 if(treatment||observation)setCurrentHealthStatus(f,p,treatment?'需要處置':'觀察即可');
 else if(['需要處置','觀察即可'].includes(currentHealthStatus(f,p)))setCurrentHealthStatus(f,p,'');
}
export function setHealthShortcut(f,p,kind){
 if(kind==='healthy'){p.longHealthStatus=p.longHealthStatus==='健康寶寶'?'': '健康寶寶';return true;}
 if(kind==='none'){if(currentHealthHasText(f,p))return false;setCurrentHealthStatus(f,p,currentHealthStatus(f,p)==='無需處置'?'':'無需處置');return true;}
 return false;
}
export function petHealthVisibleFields(f,p){const status=currentHealthStatus(f,p);return petHealthFields.slice(1).filter(([k])=>status==='需要處置'||(status==='觀察即可'&&k==='currentObservation')||noteRows({obj:p,key:k,prefix:'',periodOnly:true}).some(r=>r.text.trim()));}
const healthBoilerplate=s=>/^(?:目前(?:是|為)?|平時(?:是|為)?)?健康寶寶[。！!\s]*$/.test(s.trim());
// Suppress only an exact redundant healthy declaration in the presentation, never the stored text.
export function healthNoteText(value,healthy=false,seen=new Set()){return String(value||'').split(/\n/).filter(line=>{const t=line.trim();if(!t||seen.has(t)||(healthy&&healthBoilerplate(t)))return false;seen.add(t);return true;}) .join('\n');}
export function currentHealthStatus(f,p){return currentHealthOptions.includes(p.currentHealthStatus)&&(!p.currentHealthCycle||sameNoteCycle(p.currentHealthCycle,noteCycle(f)))?p.currentHealthStatus:'';}
export function setCurrentHealthStatus(f,p,value){p.currentHealthStatus=currentHealthOptions.includes(value)?value:'';p.currentHealthCycle=value?noteCycle(f):'';}
export function petHealthLines(f,p){
 const out=[],healthy=p.longHealthStatus==='健康寶寶',seen=new Set();
 const long=healthNoteText(p.longHealthNote,healthy,seen);
 if(healthy||long)out.push(['平時',[healthy?'健康寶寶。':'',long].filter(Boolean).join('\n')]);
 const status=currentHealthStatus(f,p),t=String(p.currentTreatment||'').trim(),o=String(p.currentObservation||'').trim();
 if(t)out.push(['本次照護',t]);
 if(o)out.push(['本次留意',o]);
 if(status==='無需處置'&&!t&&!o)out.push(['','本次無額外照護需求。']);
 if((status==='需要處置'&&!t)||(status==='觀察即可'&&!o))out.push(['','本次照護細節待確認。']);
 if((status==='無需處置'&&(t||o))||(status==='觀察即可'&&t))out.push(['','本次照護安排待確認。']);
 const legacy=healthNoteText(p.health,healthy,seen);if(legacy)out.push(['原有照護備註（待確認）',legacy]);
 return out;
}
export function noteSpecs(f){
 const out=[];
 const add=(obj,key,title,flag=false,prefix='')=>out.push({obj,key,title,flag,prefix});
 add(f.contact,'guide','位置指引');add(f.media,'note','影像分享注意事項');
 for(const [kind,g] of Object.entries(f.groups)){
  const sp=kind==='cat'?'喵寶':'犬寶';
  g.pets.forEach((p,i)=>{
   const prefix=kind+'-pet-'+(p.id||i),name=(p.name||sp+' '+(i+1))+'｜';
   for(const [k,l] of [['identity','辨識'],['personality','個性與禁忌'],['area','活動／躲藏位置'],['health','個別健康（舊紀錄待確認）'],['intro','補充介紹'],...petHealthFields]){
    add(p,k,name+l,k==='health'||k==='currentTreatment'||k==='currentObservation',prefix);
    if(k==='currentTreatment'||k==='currentObservation')out.at(-1).periodOnly=true;
   }
  });
  for(const type of Object.keys(fields)){
   if(type==='walk'&&kind!=='dog')continue;
   const o=g.food[type]||g[type];
   for(const [k,l] of fields[type]){
    if(['amount','unit','status','leftover'].includes(k)||(type==='wash'&&['sponge','soap','spongePresence','soapPresence'].includes(k)))continue;
    add(o,k,sp+'｜'+titles[type]+'・'+l,type==='health'&&k==='note',kind+'-'+type);
   }
  }
 }
 for(const [k,l] of [['pickup','鑰匙取得'],['door','門鎖與防逃脫'],['return','鑰匙歸還']])add(f.entry,k,l,k==='door');
 add(f,'hospital','習慣去的動物醫院',true);add(f,'carrierLocation','外出提籠位置');add(f,'carrierNote','外出提籠備註');add(f,'environment','門窗與電器',true);add(f,'extra','其他特殊交代');
 return out;
}

// Explicit, per-family migration: never guess associations or overwrite differing values.
export function planFoodLegacyMove(o,prefix,targetId,newId=''){
 const specs=key=>({obj:o,key,prefix,flag:false}),rows=noteRows(specs('item'));
 const blocked=[],moves=[],parts=Object.fromEntries(careRowLayouts.food.map(([k])=>[k,'']));
 const validStored=key=>{
  if(o[noteMeta(key)]===undefined)return true;
  try{const raw=JSON.parse(o[noteMeta(key)]);const normalized=noteRows(specs(key));return Array.isArray(raw)&&raw.length===normalized.length&&raw.every((r,i)=>r&&r.id===normalized[i].id&&r.text===normalized[i].text&&r.flag===normalized[i].flag&&r.temp===normalized[i].temp&&r.cycle===normalized[i].cycle&&(!r.layout||!!careRowParts(r)))&&normalized.filter(r=>r.text.trim()).map(r=>r.text).join('\n')===String(o[key]||'');}catch{return false;}
 };
 if(!validStored('item'))return {moves,blocked:[{key:'item',reason:'既有品項原文與留存紀錄不一致，先保留'}]};
 const target=targetId===null?null:rows.find(r=>r.id===targetId);
 if(targetId!==null&&!target)return {moves,blocked:[{key:'item',reason:'目標組已變更，請重新選擇'}]};
 if(target?.closed||target?.temp)return {moves,blocked:[{key:'item',reason:'目標組為歷史或限期事項，請另選一組'}]};
 if(target?.layout==='food'&&target.parts)Object.assign(parts,target.parts);else if(target)parts.item=target.text;
 for(const key of ['location','amount','unit']){
  const value=typeof o[key]==='string'?o[key]:'';
  if(!value.trim()&&!o[noteMeta(key)])continue;
  if(key==='location'){
   const locRows=noteRows(specs(key));
   if(!validStored(key)||locRows.some(r=>r.flag||r.temp||r.closed||r.ownerFlag)){blocked.push({key,reason:'位置含旗標、期限、歷史或不一致的紀錄，須保留原欄'});continue;}
   if(!value.trim())continue;
  }else if(o[noteMeta(key)]&&o[noteMeta(key)]!=='[]'){blocked.push({key,reason:'有額外留存紀錄，須保留原欄'});continue;}
  if(!value.trim())continue;
  if(target?.flag){blocked.push({key,reason:'目標組已有複核旗標，避免擴大原指示，請另選一組'});continue;}
  if(value.length>4000||parts.item.length>4000){blocked.push({key,reason:'文字超出成組欄位長度'});continue;}
  if(parts[key].trim()&&parts[key]!==value){blocked.push({key,reason:'新版已有不同內容，不覆蓋'});continue;}
  parts[key]=value;moves.push({key,value});
 }
 if(!moves.length)return {moves,blocked};
 const row={...(target||{id:newId,flag:false,temp:false,cycle:'',closed:false}),layout:'food',parts,text:careRowText('food',parts)};
 if(!row.id||!careRowParts(row))return {moves:[],blocked:[{key:'item',reason:'無法建立有效的成組資料'}]};
 const nextRows=target?rows.map(r=>r.id===target.id?row:r):[...rows,row];
 return {moves,blocked,row,nextRows};
}
export function applyFoodLegacyMove(o,prefix,targetId,newId){
 const plan=planFoodLegacyMove(o,prefix,targetId,newId);
 if(!plan.moves.length)return plan;
 writeNoteRows({obj:o,key:'item'},plan.nextRows);
 for(const {key} of plan.moves){o[key]='';delete o[noteMeta(key)];}
 return plan;
}
export function noteCycle(f){
 const rs=[...bookingSegments(f.booking),...readLineReservations(f).filter(r=>r.state==='confirmed').flatMap(r=>mergeDisplayPeriods(r.days.map(d=>({a:d.date,b:d.date,visits:d.visits}))))];
 return rs.length?canonicalNoteCycle(JSON.stringify(rs.map(r=>[r.a,r.b]))):f.booking.dates?.trim()?'legacy:'+f.booking.dates.trim():'';
}
// A note's lifetime depends on covered service dates, not the number of time/plan groups.
export function canonicalNoteCycle(value){
 try{const ranges=JSON.parse(value);if(!Array.isArray(ranges)||!ranges.length||!ranges.every(r=>Array.isArray(r)&&r.length===2&&validServiceDate(r[0])&&validServiceDate(r[1])&&r[0]<=r[1]))return value;
 const out=[];for(const [a,b] of ranges.sort((x,y)=>x[0].localeCompare(y[0]))){const last=out.at(-1);if(last&&Date.parse(a)-Date.parse(last[1])<=86400000){if(b>last[1])last[1]=b;}else out.push([a,b]);}return JSON.stringify(out);
 }catch{return value;}
}
export function sameNoteCycle(a,b){return canonicalNoteCycle(a)===canonicalNoteCycle(b);}
// Old combined fields stay intact; only explicit legacy statuses map to presence.
export function washPresence(o,k){const v=o[k+'Presence'];if(v==='有'||v==='無')return v;if(v==='')return '';const old=o[k];if(['有，寵物專用','有，使用方式待確認','與人共用','有'].includes(old))return '有';if(old==='無')return '無';return '';}
export function washLegacyRemark(o,k){const v=o[k];return ({'有，使用方式待確認':'使用方式待確認','與人共用':'與人共用','不使用':'不使用','無寵物專用，使用方式待確認':'無寵物專用，使用方式待確認','待家長提供':'待家長提供'})[v]||(!['','有','無','有，寵物專用',undefined].includes(v)?v:'');}
// The whiteboard is private, unclassified scratch material, never a care-card or PDF source.
export function whiteboardSpec(f){return {obj:f,key:'quickNotes',title:'家訪小白板',flag:false,prefix:'board',scratch:true};}
export function moveCareTargets(f){return noteSpecs(f).filter(s=>/^(cat|dog)-/.test(s.prefix)||s.obj===f&&['hospital','carrierLocation','carrierNote','environment','extra'].includes(s.key));}
export function moveCareSpecs(f){return [...moveCareTargets(f),whiteboardSpec(f)];}
export const mediaAvoidanceOptions=['避開敏感資訊（門牌、地址、個人資料）','避開家人入鏡','避開室內空間全景','避開私人物品'];
export function addMediaAvoidance(f,text,id){
 if(!mediaAvoidanceOptions.includes(text)||typeof id!=='string'||!id)throw Error('無效的避拍項目');
 const spec=noteSpecs(f).find(s=>s.obj===f.media&&s.key==='note'),rows=checkedMoveRows(spec);
 if(rows.some(r=>r.text.trim()===text&&noteActive(f,r)))return false;
 if(rows.some(r=>r.id===id))throw Error('備註識別碼重複');
 writeNoteRows(spec,[...rows,{id,text,flag:false,temp:false,cycle:'',closed:false}]);return true;
}
export function careMoveRef(s){return s.prefix+'|'+s.key;}
function uniqueMoveSpec(f,ref){const a=moveCareSpecs(f).filter(s=>careMoveRef(s)===ref);if(a.length!==1)throw Error('找不到唯一的照護欄位');return a[0];}
function checkedMoveRows(s){const rows=noteRows(s),raw=s.obj[noteMeta(s.key)];if(raw!==undefined){let original;try{original=JSON.parse(raw);}catch{throw Error('原有備註格式異常，請保留原文');}if(!Array.isArray(original)||original.length!==rows.length||original.some((r,i)=>!r||r.id!==rows[i].id||r.text!==rows[i].text||r.flag!==rows[i].flag||r.temp!==rows[i].temp||r.cycle!==rows[i].cycle||(r.layout&&!careRowParts(r)))||rows.filter(r=>r.text.trim()).map(r=>r.text).join('\n')!==String(s.obj[s.key]||''))throw Error('原有備註及留存資料不一致，未移動');}if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('備註識別碼重複，未移動');return rows;}
export function planCareMove(f,{source,rowId,target,copyText,newId,bindCurrent=false}){
 const dest=uniqueMoveSpec(f,target);if(dest.scratch)throw Error('小白板只供速記來源，不可搬入');const destRows=checkedMoveRows(dest);if(Object.values(f.groups).some(g=>Object.values(g.food).some(o=>o===dest.obj&&o.enabled===false)||g.wash===dest.obj&&(['sponge','soap'].some(k=>dest.key.startsWith(k)&&washPresence(g.wash,k)==='無'))))throw Error('目標目前設定不提供，請先確認有無再搬移');let from,sourceRows,row;
 if(source){if(source===target)throw Error('請選擇另一個欄位');from=uniqueMoveSpec(f,source);sourceRows=checkedMoveRows(from);row=sourceRows.find(r=>r.id===rowId);if(!row||!row.text.trim())throw Error('原有備註已變動');}
 else {if(typeof copyText!=='string'||!copyText.trim()||copyText.length>4000||!newId)throw Error('請選擇一段原文');row={id:newId,text:copyText,flag:false,temp:false,cycle:'',closed:false};}
 if(destRows.some(r=>r.id===row.id))throw Error('目標已有相同識別碼，原有內容保留');
 const next={...row};
 if(dest.periodOnly&&!next.temp){if(!bindCurrent)throw Error('移到本次照護須明確確認有效期限');if(next.closed)throw Error('已結束的歷史不能改為本期指示');next.temp=true;next.cycle=noteCycle(f);}
 if(dest.periodOnly&&next.temp&&!noteActive(f,next))throw Error('上期或已結束事項請先在原欄確認，不能直接帶入本期');
 return {from,sourceRows,dest,destRows,row:next,sourceRow:row};
}
export function applyCareMove(f,options){const p=planCareMove(f,options);writeNoteRows(p.dest,[...p.destRows,p.row]);if(p.from)writeNoteRows(p.from,p.sourceRows.filter(r=>r.id!==p.sourceRow.id));if(p.from)refreshHealthAfterEdit(f,p.from);refreshHealthAfterEdit(f,p.dest);return p.row;}
export function noteRows(spec){
 const {obj,key,flag,prefix,periodOnly}=spec,raw=obj[noteMeta(key)];
 if(typeof raw==='string'){
  try{const rows=JSON.parse(raw);if(Array.isArray(rows)&&rows.every(r=>r&&typeof r.id==='string'&&typeof r.text==='string'&&typeof r.flag==='boolean'&&typeof r.temp==='boolean'&&typeof r.cycle==='string'))return rows.map(r=>({id:r.id,text:r.text,flag:r.flag,temp:periodOnly?true:r.temp,cycle:r.cycle,closed:r.closed===true,...(r.ownerFlag===true?{ownerFlag:true}:{}),...(careRowParts(r)||{})}));}catch{}
 }
 return typeof obj[key]==='string'&&obj[key].trim()?[{id:'legacy-'+prefix+'-'+key,text:obj[key],flag:false,temp:!!periodOnly,cycle:'',closed:false}]:[];
}
// Old retained text may have empty editor placeholders, including serialized rows.
// Only hide truly empty content; a mismatch, malformed row, or unknown nonempty value must stay visible.
export function retainedCareFieldState(obj,key){
 const value=obj?.[key],meta=obj?.[noteMeta(key)];
 const text=typeof value==='string'&&!!value.trim();
 const unknownValue=value!==undefined&&value!==null&&typeof value!=='string';
 if(meta===undefined||meta===null||meta==='')return {hasContent:text||unknownValue,needsReview:unknownValue};
 if(typeof meta!=='string')return {hasContent:true,needsReview:true};
 let rows;try{rows=JSON.parse(meta);}catch{return {hasContent:true,needsReview:true};}
 if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||typeof r.text!=='string'||typeof r.flag!=='boolean'||typeof r.temp!=='boolean'||typeof r.cycle!=='string'||r.layout&&!careRowParts(r)||r.parts&&!r.layout))return {hasContent:true,needsReview:true};
 const content=rows.filter(r=>r.text.trim()).map(r=>r.text).join('\n');
 const duplicate=new Set(rows.map(r=>r.id)).size!==rows.length;
 const knownKeys=new Set(['id','text','flag','temp','cycle','closed','ownerFlag','layout','parts']);
 const unknown=rows.some(r=>Object.keys(r).some(k=>!knownKeys.has(k)&&r[k]!==null&&r[k]!==undefined&&r[k]!=='')||['ownerFlag','closed'].some(k=>r[k]!==undefined&&typeof r[k]!=='boolean')||r.layout&&Object.keys(r.parts).some(k=>!careRowLayouts[r.layout].some(([key])=>key===k)&&r.parts[k]!==''));
 const mismatch=(text||!!content)&&content!==String(value??'');
 const needsReview=unknownValue||duplicate||unknown||mismatch;
 return {hasContent:text||!!content||needsReview,needsReview};
}
// These retired scalar fields were never note-row editors. If a nonempty
// row record is attached, preserve the original for review instead of
// letting a scalar input overwrite only one representation.
export function retainedScalarFieldState(obj,key){
 const state=retainedCareFieldState(obj,key),meta=obj?.[noteMeta(key)];
 return state.hasContent&&!state.needsReview&&meta!=null&&meta!==''?{hasContent:true,needsReview:true}:state;
}
export function planWashLegacyStatusRemoval(o,k){
 if(!['sponge','soap'].includes(k))throw Error('不是舊洗滌狀態');
 const state=retainedScalarFieldState(o,k);
 if(!state.hasContent||state.needsReview||!String(washLegacyRemark(o,k)||'').trim())throw Error('舊狀態已不存在或需要核對原文');
 const before=washPresence(o,k),after=washPresence({...o,[k]:''},k);
 return {key:k,value:o[k],presence:o[k+'Presence'],meta:o[noteMeta(k)],effectiveBefore:before,effectiveAfter:after};
}
// Only the extracted intake checklist is editable here, never the original
// response, service history, contact details, or the family's appointments.
export const pendingIntakeFields=[
 ['intakeDates','服務日期'],['intakeVisits','每日趟次／時段'],
 ['intakeService','服務方案'],['intakeHomeVisit','家訪安排'],
 ['intakePetNotes','毛寶合寫資料／待核對'],['known','先前留存資訊']
];
export function pendingIntakeEntries(profile){
 return pendingIntakeFields.map(([key,label])=>({key,label,value:profile?.[key],...retainedScalarFieldState(profile,key)})).filter(x=>x.hasContent);
}
export function planPendingIntakeEdit(profile,changes){
 if(!profile||typeof profile!=='object'||!Array.isArray(changes)||!changes.length)throw Error('沒有待整理欄位');
 const seen=new Set(),next={...profile},changed=[];
 for(const c of changes){
  if(!c||!pendingIntakeFields.some(([key])=>key===c.key)||seen.has(c.key)||typeof c.expected!=='string'||typeof c.value!=='string')throw Error('不支援的待確認欄位');
  seen.add(c.key);const state=retainedScalarFieldState(profile,c.key);
  if(!state.hasContent||state.needsReview||profile[c.key]!==c.expected)throw Error('待確認資料已變動或需核對原文，請重新開啟');
  // Preserve untouched text verbatim. A user-empty textarea stores a true empty value.
  const value=c.value.trim()?c.value:'';
  if(value!==c.expected){next[c.key]=value;changed.push(c.key);}
 }
 return {profile:next,changed};
}
export function writeNoteRows(spec,rows){
 spec.obj[noteMeta(spec.key)]=JSON.stringify(rows);
 // Keep a readable full-text fallback, including historical text, in the original field.
 spec.obj[spec.key]=rows.filter(r=>r.text.trim()).map(r=>r.text).join('\n');
}
export function noteActive(f,r){return !r.closed&&(!r.temp||!r.cycle||sameNoteCycle(r.cycle,noteCycle(f)));}
export function bindPendingNotes(f){
 const cycle=noteCycle(f);if(!cycle)return;
 for(const g of Object.values(f.groups))for(const p of g.pets)if(p.currentHealthStatus&&!p.currentHealthCycle)p.currentHealthCycle=cycle;
 for(const s of noteSpecs(f)){
  const rows=noteRows(s);if(rows.some(r=>r.temp&&!r.cycle&&!r.closed))writeNoteRows(s,rows.map(r=>r.temp&&!r.cycle&&!r.closed?{...r,cycle}:r));
 }
}
export function activeFamily(f){
 const copy=JSON.parse(JSON.stringify(f));delete copy.quickNotes;delete copy.careNoteRows_quickNotes;
 for(const s of noteSpecs(copy)){s.obj[s.key]=noteRows(s).filter(r=>noteActive(copy,r)&&r.text.trim()).map(r=>r.text).join('\n');}
 return copy;
}
// Warning destinations are structured metadata, never inferred from names or display text.
function warningNoteTarget(f,s,r){
 const target={view:'edit',field:s.key,rowId:r.id};
 if(s.obj===f.contact)return {...target,view:'service',block:'booking'};
 if(s.obj===f.entry)return {...target,view:'service',block:'entry'};
 if(s.obj===f.media)return {...target,block:'media'};
 if(s.obj===f)return {...target,block:s.key.startsWith('carrier')?'carrier':s.key};
 for(const [kind,g] of Object.entries(f.groups)){
  const petIndex=g.pets.indexOf(s.obj);
  if(petIndex>=0)return {...target,kind,petIndex,block:s.prefix};
  for(const type of Object.keys(fields))if((g.food[type]||g[type])===s.obj)return {...target,kind,block:kind+'-'+(type==='toilet'&&s.key==='waste'?'waste':type)};
 }
 return null;
}
export function expiredNoteWarningItems(f){
 const w=[];
 for(const s of noteSpecs(f))for(const r of noteRows(s)){
  if(!r.text.trim()||r.closed||!r.temp||noteActive(f,r))continue;
  w.push({message:s.title+'：上期指示待確認（'+r.text+'）',target:warningNoteTarget(f,s,r)});
 }
 return w;
}
export function expiredNoteWarnings(f){return expiredNoteWarningItems(f).map(w=>w.message);}

export function day(d=new Date()){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);return Object.fromEntries(p.map(x=>[x.type,x.value]));}
export function filename(f,d=new Date()){const p=day(d);return ('ㄌㄌ保姆｜'+p.month+p.day+(f.name||'未命名家庭')+'照護計畫書.pdf').replace(/[\\/:*?"<>]/g,'_');}
export function mediaLabel(f){return f.media.status==='yes'?'我願意分享':f.media.status==='no'?'不對外分享':'影像意願待確認';}
export function hasCompanionshipDetails(f,play){
 const text=k=>noteRows({obj:play,key:k,flag:false,prefix:''}).filter(r=>noteActive(f,r)&&r.text.trim());
 const likes=text('likes'),notes=text('note'),toys=text('toys');
 const combined=[...likes,...notes,...toys].map(r=>r.text).join('\n');
 const noToy=/(?:無玩具|沒有玩具|不提供玩具|不使用玩具)/.test(combined);
 const structured=likes.some(r=>r.layout==='play'&&r.parts?.item?.trim()&&r.parts?.location?.trim());
 const legacyLocation=likes.some(r=>r.layout!=='play'&&/(?:玩具|逗貓棒|球|梳子)/.test(r.text)&&/(?:在|放|位於|位置|櫃|抽屜|盒|籃|箱|架|桌|車上)/.test(r.text));
 const hasInteraction=likes.some(r=>r.layout==='play'?r.parts?.item?.trim():r.text.trim())||notes.length>0;
 return !!(hasInteraction&&(noToy||structured||toys.length||legacyLocation));
}
export function warningItems(f){
 const w=expiredNoteWarningItems(f),add=(message,target)=>w.push({message,target});
 f=activeFamily(f);
 const service=(block,field)=>({view:'service',block,...(field?{field}:{})});
 const care=(block,field,kind,petIndex)=>({view:'edit',block,...(field?{field}:{}),...(kind?{kind}:{}),...(petIndex!==undefined?{petIndex}:{})});
 if(!f.name.trim())add('家庭名稱尚未填寫',service('booking','familyName'));
 if(!f.booking.dates&&!bookingSegments(f.booking).length){
  const pending=readLineReservations(f).some(r=>r.state==='confirmed');
  add(pending?'LINE預約日期已保留，請先設定本次預約方案':'本次預約日期尚未填寫',service(pending?'reservation-source':'reservation'));
 }
 if(!f.contact.phone)add('家長聯絡電話尚未填寫',service('booking','phone'));
 if(!f.contact.address)add('服務地址尚未填寫',service('booking','address'));
 if(f.media.status==='pending')add('影像分享意願尚未確認',care('media','status'));
 for(const [kind,g] of Object.entries(f.groups)){
  const name=kind==='dog'?'犬寶':'喵寶',missing=g.pets.findIndex(p=>!p.name);
  if(!g.pets.length||missing>=0)add(name+'的毛寶姓名尚未填完整',missing>=0?care(kind+'-pet-'+(g.pets[missing].id||missing),'name',kind,missing):care('petnav',null,kind));
  for(const [i,p] of g.pets.entries()){
   const n=p.name||name,status=currentHealthStatus(f,p),pet=field=>care(kind+'-pet-'+(p.id||i),field,kind,i);
   if(p.longHealthStatus!=='健康寶寶'&&!p.longHealthNote?.trim())add(n+'：平時健康狀況待確認',pet('longHealth'));
   if((!status&&p.currentHealthStatus)||((!status||status==='待確認')&&!p.currentTreatment?.trim()&&!p.currentObservation?.trim()))add(n+'：本期健康照護待確認',pet('currentHealth'));
   if(status==='需要處置'&&!p.currentTreatment?.trim())add(n+'：請補本期醫療處置（品項、份量與時段）',pet('currentTreatment'));
   if(status==='觀察即可'&&!p.currentObservation?.trim())add(n+'：請補這次需要留意的狀況',pet('currentHealth'));
   if((status==='無需處置'&&(p.currentTreatment?.trim()||p.currentObservation?.trim()))||(status==='觀察即可'&&p.currentTreatment?.trim()))add(n+'：本次選項與已填照護內容不同，請核對；原有指示保留',pet('currentHealth'));
  }
  if(!g.pets.length&&!g.health.status)add(name+'的健康／醫療需求尚未確認',care(kind+'-health','status',kind));
  if(f.booking.services.includes('陪伴專案')&&!hasCompanionshipDetails(f,g.play))add(name+'：已選陪伴專案，請補問安撫方式、玩具與位置（也可明確填無玩具）',care(kind+'-play',null,kind));
  if(g.health.status==='需要處置'&&!g.health.note)add(name+'：既有共用健康狀態曾標記需要處置，請核對對象、品項、份量與時段',care(kind+'-health','note',kind));
 }
 return w;
}
// Preserve the existing string API for print, preflight, and regression consumers.
export function warnings(f){return warningItems(f).map(w=>w.message);}

function lines(o,defs){return defs.filter(([k])=>typeof o[k]==='string'&&o[k].trim()).map(([k,l])=>l+'：'+o[k].trim());}
export function careBlocks(f){const blocks=[];for(const [kind,g]of Object.entries(f.groups)){const sp=kind==='dog'?'🐶':'🐱';for(const type of ['dry','wet','snack','water','wash','toilet','play','walk','health']){if(type==='walk'&&kind!=='dog')continue;const o=g.food[type]||g[type];if(o.enabled===false){blocks.push({id:kind+'-'+type,title:sp+' '+titles[type],lines:['本次不提供']});continue;}let detail=lines(o,fields[type].filter(([k])=>!['amount','unit'].includes(k)));if(o.amount||o.unit)detail.splice(Math.min(1,detail.length),0,'份量：'+(o.amount||'')+(o.unit||''));if(type==='dry'&&o.mix)detail.push('混糧：'+[o.mixItem,o.mixAmount].filter(Boolean).join('，'));if(type==='walk'&&o.parts?.length)detail.push('返家整理：'+o.parts.join('、'));if(detail.length)blocks.push({id:kind+'-'+type,title:sp+' '+titles[type],lines:detail});}}return blocks;}
export function publicBlocks(f){f=activeFamily(f);return [
{title:'本次預約',lines:bookingLines(f.booking,f.groups)},
{title:'家長與聯絡資訊',lines:lines(f.contact,[['name','家長稱呼'],['phone','電話'],['emergency','緊急聯絡'],['address','服務地址']])},
...Object.entries(f.groups).map(([kind,g])=>({title:(kind==='dog'?'犬寶':'喵寶')+'的小個性與相處默契',lines:g.pets.flatMap(p=>[p.name||'姓名待確認',...lines(p,[['identity','辨識資料'],['personality','個性與禁忌'],['area','活動／躲藏位置']])])})),
...Object.values(f.groups).flatMap(g=>g.pets.map(p=>({title:(p.name||'毛寶')+'｜健康照護',lines:petHealthLines(f,p).map(([label,value])=>label?label+'：'+value:value)}))),
...careBlocks(f),...(f.hospital?[{title:'習慣去的動物醫院',lines:[f.hospital]}]:[]),{title:'外出提籠',lines:lines(f,[['carrierLocation','位置'],['carrierNote','備註']])},
{title:'進出與門鎖安全',lines:lines(f.entry,[['pickup','鑰匙拿取'],['door','門鎖操作／防逃脫'],['return','鑰匙歸還'],['wifi','WiFi']])},
{title:'門窗、電器與其他任務',lines:[f.environment,f.extra].filter(Boolean)}
].filter(b=>b.lines.length);}
export function tasks(f){
 const result=[];
 for(const s of noteSpecs(f)){
  // Food sections explicitly marked as not provided must not generate routine tasks.
  const disabled=Object.values(f.groups).some(g=>Object.values(g.food).some(o=>o===s.obj&&o.enabled===false));
  if(disabled)continue;
  for(const r of noteRows(s))if(r.flag&&r.text.trim()&&noteActive(f,r))result.push({id:s.prefix+'|'+s.key+'|'+r.id,title:s.title,detail:r.text});
 }
 return result;
}
export function sourceKey(f){return JSON.stringify({cardVersion:2,contact:f.contact,booking:f.booking,groups:f.groups,entry:f.entry,environment:f.environment,extra:f.extra,media:f.media,environmentRows:f.careNoteRows_environment,extraRows:f.careNoteRows_extra,...(f.hospital||f.careNoteRows_hospital?{hospital:f.hospital,hospitalRows:f.careNoteRows_hospital}:{}),...(f.carrierLocation||f.carrierNote||f.careNoteRows_carrierLocation||f.careNoteRows_carrierNote?{carrierLocation:f.carrierLocation,carrierNote:f.carrierNote,carrierLocationRows:f.careNoteRows_carrierLocation,carrierNoteRows:f.careNoteRows_carrierNote}:{})});}
export function readFamilyMemos(f){const rows=f?.familyMemos;if(rows===undefined)return [];if(!Array.isArray(rows)||rows.length>500)throw Error('家庭便利貼格式不正確');const ids=new Set();return rows.map(r=>{if(!r||typeof r.id!=='string'||!r.id||r.id.length>100||ids.has(r.id)||typeof r.text!=='string'||!r.text.trim()||r.text.length>4000||typeof r.done!=='boolean'||typeof r.createdAt!=='string'||typeof r.updatedAt!=='string')throw Error('家庭便利貼內容格式不正確');ids.add(r.id);return {id:r.id,text:r.text,done:r.done,createdAt:r.createdAt,updatedAt:r.updatedAt};});}
export function activeFamilyMemos(f){return readFamilyMemos(f).filter(r=>!r.done);}
export function changeFamilyMemo(f,action,{id,text,now=new Date().toISOString()}={}){const rows=readFamilyMemos(f);if(action==='add'){if(rows.length>=500)throw Error('便利貼已達上限，請整理已完成紀錄');const value=String(text||'').trim();if(!value||value.length>4000||typeof id!=='string'||!id||rows.some(r=>r.id===id))throw Error('請輸入有效的便利貼內容');return [...rows,{id,text:value,done:false,createdAt:now,updatedAt:now}];}const index=rows.findIndex(r=>r.id===id);if(index<0)throw Error('便利貼已不存在');if(action==='delete')return rows.filter(r=>r.id!==id);const r=rows[index];if(action==='edit'){const value=String(text||'').trim();if(!value||value.length>4000)throw Error('請輸入有效的便利貼內容');rows[index]={...r,text:value,updatedAt:now};}else if(action==='toggle')rows[index]={...r,done:!r.done,updatedAt:now};else throw Error('不支援的便利貼操作');return rows;}
export function normalize(raw){if(raw?.schema!==2||typeof raw.id!=='string'||typeof raw.name!=='string'||!raw.groups||!Array.isArray(raw.photos)||!Array.isArray(raw.runs)||raw.photos.length>1000||raw.runs.length>1000)throw Error('家庭資料格式不正確');const f=fresh();f.id=raw.id;if(raw.archived===true)f.archived=true;f.name=raw.name;if(raw.pendingAction===true)f.pendingAction=true;if(raw.familyMemos!==undefined)f.familyMemos=readFamilyMemos(raw);if(raw.quickNotes!==undefined||raw.careNoteRows_quickNotes!==undefined){if(typeof raw.quickNotes!=='string'||(raw.careNoteRows_quickNotes!==undefined&&typeof raw.careNoteRows_quickNotes!=='string'))throw Error('家訪小白板格式不正確');f.quickNotes=raw.quickNotes;if(raw.careNoteRows_quickNotes!==undefined)f.careNoteRows_quickNotes=raw.careNoteRows_quickNotes;const rows=checkedMoveRows(whiteboardSpec(f));if(rows.length>500||rows.some(r=>r.text.length>4000||r.flag||r.temp||r.closed||r.layout))throw Error('家訪小白板資料格式不正確');}if(raw.profile)f.profile=readProfile(raw.profile);const safeObj=o=>{const result={};for(const[k,v]of Object.entries(o||{})){if(['__proto__','constructor','prototype'].includes(k))continue;if(typeof v==='string'||typeof v==='boolean'||v===null||Array.isArray(v)&&v.every(x=>typeof x==='string'))result[k]=v;}return result;};f.clientRisk={status:['normal','watch','blacklist'].includes(raw.clientRisk?.status)?raw.clientRisk.status:'normal',note:typeof raw.clientRisk?.note==='string'?raw.clientRisk.note:''};f.contact=safeObj(raw.contact);f.booking=safeObj(raw.booking);if(raw.pastIncome!==undefined){if(!Array.isArray(raw.pastIncome)||raw.pastIncome.length>1000||raw.pastIncome.some(x=>!validPastIncome(x))||new Set(raw.pastIncome.map(x=>x.id)).size!==raw.pastIncome.length)throw Error('歷史收入資料格式不正確');f.pastIncome=structuredClone(raw.pastIncome);}f.booking.services=Array.isArray(f.booking.services)?f.booking.services:[];f.media={status:['yes','no','pending'].includes(raw.media?.status)?raw.media.status:'pending',note:typeof raw.media?.note==='string'?raw.media.note:''};for(const k of ['decisionEditedAt','legacyConsentFixedAt'])if(typeof raw.media?.[k]==='string')f.media[k]=raw.media[k];if(typeof raw.media?.careNoteRows_note==='string')f.media.careNoteRows_note=raw.media.careNoteRows_note;f.entry=safeObj(raw.entry);f.hospital=typeof raw.hospital==='string'?raw.hospital:'';for(const k of ['carrierLocation','carrierNote'])if(typeof raw[k]==='string')f[k]=raw[k];f.environment=String(raw.environment||'');f.extra=String(raw.extra||'');for(const k of ['careNoteRows_hospital','careNoteRows_carrierLocation','careNoteRows_carrierNote','careNoteRows_environment','careNoteRows_extra'])if(typeof raw[k]==='string')f[k]=raw[k];f.updatedAt=typeof raw.updatedAt==='string'?raw.updatedAt:null;f.groups={};for(const kind of ['cat','dog'])if(raw.groups[kind]){const g=blanks(),src=raw.groups[kind];for(const type of Object.keys(g)){if(type==='pets'){g.pets=(Array.isArray(src.pets)?src.pets:[]).slice(0,100).map(safeObj);}else if(type==='food'){for(const t of ['dry','wet','snack'])g.food[t]=safeObj(src.food?.[t]);}else g[type]=safeObj(src[type]);}f.groups[kind]=g;}if(!Object.keys(f.groups).length)throw Error('缺少貓狗資料');f.photos=raw.photos.map(p=>{if(typeof p.id!=='string'||typeof p.name!=='string'||typeof p.caption!=='string'||!['image/jpeg','image/png','image/webp'].includes(p.mime)||typeof p.thumb!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(p.thumb)||!Number.isFinite(p.size)||p.size<0)throw Error('照片格式不正確');return {id:p.id,name:p.name,caption:p.caption,mime:p.mime,thumb:p.thumb,size:p.size,...(typeof p.driveId==='string'?{driveId:p.driveId}:{})};});if(typeof raw.pdfCoverPhotoId==='string'&&f.photos.some(p=>p.id===raw.pdfCoverPhotoId))f.pdfCoverPhotoId=raw.pdfCoverPhotoId;f.runs=raw.runs.map(r=>({id:String(r.id||''),label:String(r.label||''),source:String(r.source||''),tasks:(Array.isArray(r.tasks)?r.tasks:[]).map(t=>({id:String(t.id||''),title:String(t.title||''),detail:String(t.detail||'')})),checks:safeObj(r.checks),createdAt:String(r.createdAt||'')}));if(raw.lineReservations!==undefined){if(!Array.isArray(raw.lineReservations)||raw.lineReservations.length>500||raw.lineReservations.some(r=>!validReservation(r)||!['confirmed','adopted'].includes(r.state)))throw Error('LINE預約資料格式不正確');f.lineReservations=structuredClone(raw.lineReservations);}if(Array.isArray(raw.carePatchReceipts))f.carePatchReceipts=[...new Set(raw.carePatchReceipts.filter(s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(s)))];if(raw.legacy)f.legacy=raw.legacy;if(raw.importReview===true)f.importReview=true;for(const k of ['importSource','importOriginal','importReviewedAt'])if(typeof raw[k]==='string')f[k]=raw[k];return f;}
export function migrate(old,oldText){const f=fresh();f.id=old.id;f.name=old.name;f.updatedAt=old.updatedAt;f.photos=old.photos||[];f.legacy=old;f.extra='舊版資料完整保留，請確認後逐步整理到新欄位。\n\n'+oldText;return f;}

import {catPlanNames,displayQuoteLabel,mixedPlan,mixedCare,mixedService,validPastIncome} from './quote.mjs?v=2.0.1126.156';
// Legacy service keys remain valid in stored families and visit cards.
export function serviceName(service,groups){
 if(groups.cat&&groups.dog&&mixedService(service))return mixedPlan;
 if(groups.cat&&!groups.dog){if(Object.hasOwn(catPlanNames,service))return catPlanNames[service];return displayQuoteLabel({label:service});}
 if(service==='生活照顧')return '生活照顧方案';
 return service;
}

export function bookingSegments(b){return (Array.isArray(b.segments)?b.segments:[]).flatMap(s=>{try{const r=JSON.parse(s);return /^\d{4}-\d{2}-\d{2}$/.test(r.a)&&/^\d{4}-\d{2}-\d{2}$/.test(r.b)&&r.a<=r.b&&Array.isArray(r.visits)&&r.visits.length>=1&&r.visits.length<=4&&r.visits.every(v=>mixedService(v.service)&&typeof v.minutes==='string'&&/^\d+$/.test(v.minutes)&&Number(v.minutes)>=1&&Number(v.minutes)<=720&&typeof v.start==='string'&&typeof v.end==='string'&&typeof v.note==='string'&&validArrivalPoint(v))?[r]:[];}catch{return [];}});}
export function bookingLines(b,groups){const rs=mergeDisplayPeriods(bookingSegments(b));if(!rs.length)return [b.dates,b.times,...new Set((b.services||[]).map(s=>serviceName(s,groups))),...(groups.cat&&groups.dog&&b.services?.some(mixedService)?[mixedCare]:[])].filter(Boolean);const fmt=d=>d.replace(/-/g,'/'),cn=['零','一','二','三','四','五','六','七','八','九','十'];let total=0;const out=[];for(const r of rs){const n=(Math.round((Date.parse(r.b)-Date.parse(r.a))/86400000)+1)*r.visits.length;total+=n;const labels=r.visits.map(v=>reservationPeriods.includes(v.period)&&v.period?v.period:v.start&&v.end&&Number(v.end.slice(0,2))<=12?'早上':v.start&&Number(v.start.slice(0,2))>=16?'晚上':v.start&&Number(v.start.slice(0,2))>=12&&Number(v.end.slice(0,2))<=16?'下午':'');const unique=labels.every(Boolean)&&new Set(labels).size===labels.length;out.push(fmt(r.a)+(r.a===r.b?'':'～'+fmt(r.b))+'｜'+(unique&&labels.join('')==='早上晚上'?'每日早晚各一趟':'每日 '+r.visits.length+' 趟')+'，共'+(cn[n]||n)+'趟');r.visits.forEach((v,i)=>{out.push((labels[i]||'第 '+(i+1)+' 趟')+'｜'+v.minutes+' 分鐘'+serviceName(v.service,groups));if(v.arrivalAt)out.push('預計抵達時間：'+v.arrivalAt);else if(v.start&&v.end)out.push('預計抵達時段：'+v.start+'～'+v.end);if(v.note)out.push(v.note);});}if(groups.cat&&groups.dog)out.push(mixedCare);out.push('本次共計 '+total+' 趟到府照護。');return out;}

export function prepareLegacyBatch(packet,existing){
 if(packet?.format!=='lili-homecare-legacy-batch'||packet.version!==1||!Array.isArray(packet.families)||!packet.families.length||packet.families.length>200)throw Error('請選擇正確的舊客批次匯入 JSON（每批最多 200 戶）');
 const clean=v=>String(v||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
 const phone=v=>String(v||'').replace(/\D/g,'').replace(/^886/,'0');
 const seen=[...existing],accepted=[],skipped=[];
 for(const raw of packet.families){
  if(typeof raw.importSource!=='string'||!raw.importSource.trim()||typeof raw.importOriginal!=='string'||!raw.importOriginal.trim()||typeof raw.name!=='string'||!raw.name.trim())throw Error('匯入資料缺少家庭名稱、來源識別或原始紀錄');
  if(!Array.isArray(raw.photos)||raw.photos.length||!Array.isArray(raw.runs)||raw.runs.length)throw Error('本批次僅支援舊客文字，照片及執行紀錄請另外處理');
  const f=normalize(raw);
  const duplicate=seen.find(e=>e.id===f.id||e.importSource===f.importSource||(clean(e.name)&&clean(e.name)===clean(f.name))||(clean(e.contact?.address)&&clean(e.contact.address)===clean(f.contact.address))||(phone(e.contact?.phone).length>=8&&phone(e.contact.phone)===phone(f.contact.phone)));
  if(duplicate){skipped.push({name:f.name,reason:'可能與「'+duplicate.name+'」重複，未匯入'});continue;}
  f.booking={services:[]};f.archived=false;f.importReview=true;delete f.importReviewedAt;f.updatedAt=new Date().toISOString();
  accepted.push(f);seen.push(f);
 }
 return {accepted,skipped};
}

export function matchesFamily(f,query){
 const norm=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/臺/g,'台');
 const compact=v=>norm(v).replace(/\s+/g,'');
 const terms=norm(query).trim();
 if(!terms)return true;
 const c=f.contact||{},p=readProfile(f.profile);
 const fields=[f.name,c.name,c.phone,c.address,c.guide,p.referral,...Object.values(f.groups||{}).flatMap(g=>(g.pets||[]).map(p=>p.name))].map(compact);
 const digits=v=>norm(v).replace(/\D/g,'');
 const ph=digits(c.phone);
 const variants=[ph,ph.replace(/^886/,'0'),ph.replace(/^0/,'886')].filter(Boolean);
 if(/^[\d\s()+.-]+$/.test(terms)&&digits(terms))return variants.some(v=>v.includes(digits(terms)))||fields.some(v=>v.includes(compact(terms)));
 const address=compact(c.address),addressParts=address.match(/[\u3400-\u9fff]{1,20}(?:路|街|大道|巷|弄|區|鄉|鎮)/g)||[];const near=(a,b)=>{if(a.length<2||b.length!==a.length)return false;return [...a].filter((x,i)=>x!==b[i]).length===1;};return terms.split(/\s+/).every(t=>fields.some(v=>v.includes(t))||(/^\d+$/.test(t)&&variants.some(v=>v.includes(t)))||(/^[\u3400-\u9fff]{2,}$/.test(t)&&addressParts.some(a=>{for(let i=0;i<=a.length-t.length;i++)if(near(t,a.slice(i,i+t.length)))return true;return false;})));
}

export function syncOverview(records,state={}){
 const rows=records.map(r=>{
  const local=state.failures?.get(r.id),waiting=!!state.pending?.get(r.id),active=state.activeId===r.id;
  const error=local||r.syncError||'';
  const synced=!!r.remote&&r.rev===r.syncedRev&&!waiting&&!active&&!local&&!error;
  const kind=local?'error':active?'active':error?'error':waiting?'local':synced?'done':!r.f.name.trim()&&!r.f.archived?'unnamed':'queued';
  return {id:r.id,name:r.f.name||'未命名家庭',kind,error:String(error),syncedAt:r.syncedAt||0};
 });
 const count=k=>rows.filter(x=>x.kind===k).length;
 const done=count('done'),errors=count('error'),queued=count('queued')+count('local')+count('unnamed'),active=count('active');
 const brandError=String(state.brandError||''),connectionError=String(state.connectionError||''),importError=String(state.importError||'');
 const errorCount=errors+Number(!!brandError)+Number(!!connectionError)+Number(!!importError);
 const busy=!!(active||state.draining||state.connecting||state.brandActive||state.importing||state.photoBusy||count('local'));
 let tone,label;
 if(errorCount){tone='red';label='同步異常 '+errorCount;}
 else if(!state.online){tone='gray';label='離線・'+(queued+active)+' 戶待同步';}
 else if(state.connecting){tone='amber';label='載入雲端';}
 else if(state.importing){tone='amber';label='匯入中';}
 else if(!state.connected){tone='gray';label=state.expired?'授權到期':'尚未連線';}
 else if(busy){tone='amber';label='同步中 '+done+'/'+rows.length;}
 else if(queued||state.brandDirty){tone='amber';label='待同步 '+(queued+(state.brandDirty?1:0));}
 else{tone='green';label='全域已同步';}
 return {rows,done,errors,queued,active,errorCount,tone,label,brandError,connectionError,importError};
}


export function lineHistory(f){
 return (Array.isArray(f.booking?.lineQuoteHistory)?f.booking.lineQuoteHistory:[]).flatMap(s=>{try{const x=JSON.parse(s);return x&&typeof x.id==='string'&&typeof x.date==='string'&&typeof x.text==='string'?[x]:[];}catch{return [];}}).sort((a,b)=>b.date.localeCompare(a.date));
}
// This patch is a source archive, never a formal quote or a payment ledger.
export function prepareLineHistory(packet,families){
 if(packet?.format!=='lili-line-history-patch'||packet.version!==1||!Array.isArray(packet.families)||!packet.families.length||packet.families.length>200)throw Error('不是 LINE 歷史報價增量匯入檔');
 const accepted=[],skipped=[],ids=new Set(),seen=new Set();
 for(const p of packet.families){
  if(typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.name!=='string'||typeof p.importSource!=='string'||!p.importSource||typeof p.blacklist!=='boolean'||!Array.isArray(p.entries)||p.entries.length>300)throw Error('家庭識別或歷史報價格式有誤');
  ids.add(p.id);
  for(const x of p.entries){if(!x||typeof x.id!=='string'||!/^line-[0-9-]+$/.test(x.id)||seen.has(x.id)||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||['kind','note','source','text'].some(k=>typeof x[k]!=='string'||x[k].length>30000)||!x.text.trim())throw Error('歷史來源紀錄格式有誤或重複');seen.add(x.id);}
  const f=families.find(f=>f.id===p.id);
  if(!f||f.archived||f.importSource!==p.importSource){skipped.push({name:p.name,reason:'找不到相符且未封存的原始家庭 ID／匯入來源'});continue;}
  const existing=lineHistory(f),existingIds=new Set(existing.map(x=>x.id)),add=p.entries.filter(x=>!existingIds.has(x.id)).map(x=>JSON.stringify({id:x.id,date:x.date,kind:x.kind,note:x.note,source:x.source,text:x.text}));
  const black=p.blacklist&&f.clientRisk?.status!=='blacklist';
  if(!add.length&&!black){skipped.push({name:f.name,reason:'已匯入或沒有新增項目'});continue;}
  accepted.push({id:f.id,name:f.name,add,black});
 }
 return {accepted,skipped};
}
export function applyLineHistory(f,p){
 const next=JSON.parse(JSON.stringify(f));
 next.booking.lineQuoteHistory=[...(next.booking.lineQuoteHistory||[]),...p.add];
 if(p.black){const old=next.clientRisk?.note||'';next.clientRisk={status:'blacklist',note:[old,'2026-11-26：主理人確認 LINE 暱稱 👤 黑名單標記。'].filter(Boolean).join('\n')};}
 return next;
}

const isoDay=d=>new Date(d).toISOString().slice(0,10);
export function expandBookingDates(a,b){
 const start=Date.parse(a+'T00:00:00Z'),end=Date.parse(b+'T00:00:00Z');
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||isoDay(start)!==a||isoDay(end)!==b||end-start>3660*86400000)throw Error('日期範圍無效或過長');
 const dates=[];for(let t=start;t<=end;t+=86400000)dates.push(isoDay(t));return dates;
}
export function selectedBookingSegments(dates,visits){
 const sorted=[...new Set(dates)].sort(),out=[];
 if(!sorted.length)throw Error('請至少選擇一天');
 for(const d of sorted){
  expandBookingDates(d,d);
  const prev=out.at(-1);
  if(prev&&Date.parse(d)-Date.parse(prev.b)===86400000)prev.b=d;
  else out.push({a:d,b:d,visits:JSON.parse(JSON.stringify(visits))});
 }
 return out;
}
export function bookingDateGroups(rs){
 const groups=new Map();
 rs.forEach((r,i)=>{
  const key=JSON.stringify(r.visits);
  if(!groups.has(key))groups.set(key,{indices:[],dates:[],visits:r.visits});
  const g=groups.get(key);g.indices.push(i);g.dates.push(...expandBookingDates(r.a,r.b));
 });
 return [...groups.values()].map(g=>({...g,dates:[...new Set(g.dates)].sort()})).sort((a,b)=>a.dates[0].localeCompare(b.dates[0]));
}
export function replaceBookingDates(rs,indices,dates,visits){
 const remaining=rs.filter((_,i)=>!indices.includes(i));
 const next=selectedBookingSegments(dates,visits);
 if(next.some(n=>remaining.some(r=>n.a<=r.b&&n.b>=r.a)))throw Error('選取日期已有其他預約，請先編輯既有方案，避免重複計價');
 return [...remaining,...next].sort((a,b)=>a.a.localeCompare(b.a));
}
export function changeBookingPeriods(rs,indices,dates,periods){
 const parent=bookingDateGroups(rs).find(g=>indices.length&&indices.every(i=>g.indices.includes(i)));
 const group=parent&&{...parent,indices,dates:[...new Set(indices.flatMap(i=>expandBookingDates(rs[i].a,rs[i].b)))].sort()};
 if(!group||!dates.length||dates.some(d=>!group.dates.includes(d))||periods.length!==group.visits.length||periods.some(p=>!reservationPeriods.includes(p)))throw Error('日期或時段已變更，請重新開啟');
 const visits=group.visits.map((v,i)=>{if(v.period===periods[i])return {...v};const next={...v,period:periods[i]};if(next.period)delete next.arrivalMode;return next;});
 const rest=group.dates.filter(d=>!dates.includes(d));
 return (rest.length?replaceBookingDates(rs,indices,rest,group.visits):rs.filter((_,i)=>!indices.includes(i))).concat(selectedBookingSegments(dates,visits)).sort((a,b)=>a.a.localeCompare(b.a));
}
export function bookingDateLabel(dates){
 return selectedBookingSegments(dates,[]).map(r=>r.a.replace(/-/g,'/')+(r.a===r.b?'':'～'+r.b.replace(/-/g,'/'))).join('、');
}

export const profileStages={unknown:'尚未確認',new_unvisited:'新客・尚未家訪',old_incomplete:'舊客・資料待補',ready:'已建檔'};
export function safeProfileUrl(s,type){s=String(s||'').trim();if(/[\s\\<>"']/.test(s))return '';if(type==='line'){
 const direct=/^https:\/\/chat\.line\.biz\/U[a-f0-9]{32}\/chat\/[UC][a-f0-9]{32}\/?#?$/i;
 if(direct.test(s))return s.replace(/\/?#?$/,'');
 try{const u=new URL(s);if(u.protocol!=='https:'||u.hostname!=='line.me'||u.port||u.username||u.password||u.hash)return '';if(!/^\/(?:R\/)?ti\/g2?\/[A-Za-z0-9_-]{8,512}\/?$/.test(u.pathname))return '';return u.toString().replace(/\/$/,'');}catch{return '';}
 }return /^https:\/\/(?:maps\.app\.goo\.gl\/[A-Za-z0-9]+\/?(?:\?[^#]*)?|(?:www\.google\.com(?:\.tw)?|maps\.google\.com)\/maps(?:[/?][^\s]*)?|goo\.gl\/maps\/[A-Za-z0-9]+\/?(?:\?[^#]*)?)$/.test(s)?s:'';}
export function readProfile(p={}){const s=k=>typeof p?.[k]==='string'?p[k].trim():'',km=s('km'),exact=validServiceDate(s('firstServiceDate')),month=exact?exact.slice(0,7):s('firstServiceMonth');return {mapUrl:mapInputUrl(s('mapUrl')),lineUrl:safeProfileUrl(s('lineUrl'),'line'),km:km!==''&&Number.isFinite(Number(km))&&Number(km)>=0&&Number(km)<=1000?String(Number(km)):'',kmEvidence:s('kmEvidence'),firstServiceDate:exact,firstServiceMonth:/^\d{4}-(0[1-9]|1[0-2])$/.test(month)?month:'',firstServiceEvidence:s('firstServiceEvidence'),stage:Object.hasOwn(profileStages,s('stage'))?s('stage'):'unknown',serviceState:['served','unserved','unknown'].includes(s('serviceState'))?s('serviceState'):'unknown',known:s('known'),referral:s('referral'),intakeOriginal:s('intakeOriginal'),intakeDates:s('intakeDates'),intakeVisits:s('intakeVisits'),intakeService:s('intakeService'),intakeHomeVisit:s('intakeHomeVisit'),intakePetNotes:s('intakePetNotes'),routeDestination:s('routeDestination')};}
// Historical stage remains readable for legacy import compatibility, not a user-maintained status.
export const serviceLabels={served:'舊客・曾服務',unserved:'尚未正式服務',unknown:'服務紀錄未知'};
export function hasHistoricalService(p,today=taipeiDate()){const x=readProfile(p);return x.firstServiceDate?x.firstServiceDate<=today:!!x.firstServiceMonth&&x.firstServiceMonth<=today.slice(0,7);}
export function effectiveServiceState(p,today=taipeiDate()){const x=readProfile(p);return hasHistoricalService(x,today)?'served':x.serviceState;}
export function parseBatchKm(value){const s=String(value??'').trim();if(!s)return null;if(!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(s)||Number(s)>1000)throw Error('請輸入 0～1000 公里，最多兩位小數');return String(Number(s));}
export function planBatchKm(families,edits){const byId=new Map(families.map(f=>[f.id,f])),seen=new Set(),changes=[],errors=[];for(const e of edits){const f=byId.get(e.id);if(!f||f.archived||seen.has(e.id)){errors.push('家庭不存在、已封存或重複：'+(f?.name||'未知'));continue;}seen.add(e.id);try{const km=parseBatchKm(e.value),old=readProfile(f.profile).km;if(km===null||km===old)continue;if(old!==e.before)throw Error('公里數已變更，請重新開啟工作台');changes.push({id:f.id,name:f.name,before:old,after:km});}catch(err){errors.push((f.name||'未命名家庭')+'：'+err.message);}}return {changes,errors};}
export function cleanPetName(value){return String(value||'').trim().replace(/^[、,，;；:：]+|[、,，;；:：]+$/g,'').trim();}
export function familyNameFromPets(pets){const names=[...new Set(pets.map(p=>cleanPetName(p.name)).filter(Boolean))];return names.length?names.join('、')+'家':'';}
const navigationNote=/門鎖|鎖門|開鎖|密碼|鑰匙|門禁|進出|防逃|防貓|開門|關門|逃家|逃脫|偷跑|交代|注意|提醒|藏在|備用|請先|請勿|勿|步驟|按鈕|按鍵|磁扣|感應卡|鐵門|大門|小門|管理室|警衛|對講|電話|手機|password|passcode|door\s*code|keypad|key\s*box|lockbox/i;
const navDecode=s=>{try{return decodeURIComponent(String(s||'').replace(/\+/g,' '));}catch{return '';}};
const navCoord=s=>{const hit=String(s||'').trim().match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);return hit&&Math.abs(Number(hit[1]))<=90&&Math.abs(Number(hit[2]))<=180?hit[1]+','+hit[2]:'';};
export function mapInputUrl(raw){const coord=navCoord(raw);if(coord)return 'https://www.google.com/maps?q='+encodeURIComponent(coord);const text=String(raw||'').trim(),expanded=text.match(/^https:\/\/maps\.google\.com\/?\?([^\s\\<>"']+)$/);return safeProfileUrl(expanded?'https://maps.google.com/maps?'+expanded[1]:text,'map');}

// Only an independently complete, plain Taiwanese street/house address can leave the CRM.
// Floor and room details are not required to locate the building.
export function safeNavigationAddress(raw){const line=String(raw||'').split(/\r?\n/)[0].normalize('NFKC').trim();if(!line||line.length>100||navigationNote.test(line)||/[\u0000-\u001f]/.test(line))return '';const n='[0-9一二三四五六七八九十百]+',unit=n+'(?:\\s*(?:之|-)\\s*'+n+')?';const re=new RegExp('^((?:\\d{3,6}\\s*)?[\\p{Script=Han}]{1,40}(?:'+n+'段)?(?:\\s*'+unit+'巷)?(?:\\s*'+unit+'弄)?\\s*'+unit+'號(?:\\s*之\\s*'+n+')?)(?:\\s*(?:B|地下)?\\s*'+n+'(?:樓|F)(?:\\s*(?:之|-)\\s*'+n+')?(?:\\s*[0-9]{1,4}(?:室|戶)?)?)?(?:\\s*'+n+'(?:室|戶))?$','u');const hit=line.match(re);if(!hit||!/[路街道巷弄村里鄰區市鎮鄉縣]/.test(hit[1]))return '';return hit[1].trim();}
function safeNavigationMap(raw){const url=safeProfileUrl(raw,'map');if(!url)return {original:'',destination:''};const short=url.match(/^(https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/)[A-Za-z0-9]+)\/?(?:\?[^#]*)?$/);if(short)return {original:short[1],destination:''};
 const parts=url.match(/^(https:\/\/(?:www\.google\.com(?:\.tw)?|maps\.google\.com)\/maps)([^?#]*)(?:\?([^#]*))?(?:#.*)?$/);if(!parts)return {original:'',destination:''};
 const [,base,path,query='']=parts,decoded=navDecode(path+'?'+query);if(!decoded||navigationNote.test(decoded)||/[\u0000-\u001f]/.test(decoded))return {original:'',destination:''};
 const params=Object.fromEntries(query.split('&').filter(Boolean).map(x=>{const i=x.indexOf('=');return i<0?[x,'']:[x.slice(0,i),navDecode(x.slice(i+1))];}));const q=params.query||params.q||params.destination||'',pointPath=path.match(/^\/(?:place|search)\/([^/]+)(?:\/|$)/),pathPin=navCoord(navDecode(pointPath?.[1]||'')),pin=navCoord(q)||pathPin,pairs=pointPath?[...new Set([...path.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].map(m=>navCoord(m[1]+','+m[2])).filter(Boolean))]:[];if(pin||pairs.length===1)return {original:'',destination:pin||pairs[0]};
 if(q){const address=safeNavigationAddress(q);return address&&q.trim()===address?{original:'',destination:address}:{original:'',destination:''};}
 if(/^\d{1,22}$/.test(params.cid||''))return {original:base+'?cid='+params.cid,destination:''};
 const place=path.match(/^\/place\/([^/]+)(\/@-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,\d+(?:\.\d+)?[zma])?(\/data=[A-Za-z0-9!._~+=:%-]+)?\/?$/);if(place){const label=navDecode(place[1]);const data=navDecode(place[3]||'');if(label&&label.length<=100&&!navigationNote.test(label)&&!/[\r\n]/.test(label)&&(/^[\p{Script=Han}\p{Script=Latin}\d\s.·・_-]+$/u.test(label)||safeNavigationAddress(label)===label)&&(!data||/^\/data=[A-Za-z0-9!._~+=:%-]+$/.test(data)))return {original:base+'/place/'+place[1]+(place[2]||'')+(place[3]||''),destination:''};}
 return {original:'',destination:''};
}
export function routeTarget(f){
 const p=readProfile(f.profile),address=String(f.contact?.address||'').trim(),rawMap=String(f.profile?.mapUrl||'').trim(),map=safeNavigationMap(p.mapUrl||safeProfileUrl(address,'map')),explicit=navCoord(p.routeDestination),plain=safeNavigationAddress(address);
 if(explicit)return {destination:explicit,original:map.original,source:'coordinate',blocked:false};
 if(p.routeDestination)return {destination:'',original:'',source:'none',blocked:true};
 if(map.destination)return {destination:map.destination,original:map.original,source:navCoord(map.destination)?'coordinate':'map-address',blocked:false};
 if(map.original)return {destination:'',original:map.original,source:'link',blocked:false};
 // A specified but unrecognized map must never silently become the Chinese street address.
 if(rawMap||p.mapUrl||safeProfileUrl(address,'map'))return {destination:'',original:'',source:'none',blocked:true};
 return {destination:plain,original:'',source:plain?'address':'none',blocked:!plain&&!!address};
}
export function routeLinks(f){
 const t=routeTarget(f),base='https://www.google.com/maps/dir/?api=1',origin='嘉義福容 VOCO';
 if(!t.destination)return {target:t,navigation:t.original,baseline:'',manual:!!t.original,origin};
 const dest='&destination='+encodeURIComponent(t.destination)+'&travelmode=two-wheeler';
 return {target:t,navigation:base+dest,baseline:base+'&origin='+encodeURIComponent(origin)+dest,manual:false,origin};
}

// Extract clearly behavioral phrases without inventing a trait from the remaining text.
export function intakePersonality(chunk,name=''){
 const text=String(chunk||'').trim();
 const labeled=text.match(/(?:個性|性格)\s*[:：]?\s*([^\n]+)/);
 const trimWrapper=v=>{v=v.trim();return /^[^()]+\s*\([^()]*\)$/.test(text)?v.replace(/\)$/, '').trim():v;};
 if(labeled)return trimWrapper(labeled[1]);
 const behavior=/(?:大[剌喇]剌|大喇喇|大辣辣|大方|膽小|膽大|容易生氣|親人|怕生|活潑|好動|文靜|溫馴|溫和|黏人|慢熟|緊張|害羞|警戒|會躲|愛躲|躲起來|喜歡|不愛|愛撒嬌|怕陌生人|怕人|怕吵|怕聲音|怕抱|怕摸|不給抱|不給摸|會咬人|會抓人|會哈氣|會攻擊|有攻擊傾向|有攻擊性|不理人|獨立|貪玩|好奇|撒嬌)/;
 const nonBehavior=/^(?:年齡|品種|花色|性別|結紮|健康|慢性病|病史|疾病|用藥|投藥|餵藥|過敏|體重|尾巴|耳朵|眼睛|毛色|鼻子|腳掌|身上|和.+同胎|與.+同胎|同胎|同窩)/;
 const healthOnly=/(?:異食癖|慢性病|癲癇|糖尿病|腎病|腎衰|血檢|嘔吐|腹瀉|食慾不振|服藥|投藥|餵藥|藥物|過敏)/;
 const body=name&&text.startsWith(name)?text.slice(name.length):text;
 const result=[];
 for(const bit of body.split(/[\s、,，;；。]+/)){
  const part=bit.replace(/^[()]+|[()]+$/g,'').trim();
  if(!part||nonBehavior.test(part)||healthOnly.test(part)||!behavior.test(part))continue;
  // Keep qualifiers and negation from the supplied wording, not just the matching keyword.
  result.push(part);
 }
 return result.join(' ');
}
// Only explicit visual identification, never infer a breed from a sibling.
export function intakeIdentity(chunk,breed='',name=''){
 const text=String(chunk||'').trim(),body=name&&text.startsWith(name)?text.slice(name.length):text;
 const result=breed?[breed]:[];
 const physical=/(?:尾巴|尾部|耳朵|耳尖|眼睛|瞳色|鼻頭|鼻子|腳掌|前腳|後腳|胸口|肚子|背部|臉上|額頭|毛色|花色|斑紋|體型)/;
 const shape=/(?:[ㄅ-ㄩA-Za-z0-9一二三四五六七八九十]+字型|[ㄅ-ㄩA-Za-z]形|一顆球|球狀|短尾|長尾|麒麟尾|捲尾|彎尾|斷尾|折耳|立耳|缺角|剪耳|缺一角|長毛|短毛|中長毛|白手套|白襪|白胸|黑鼻|粉鼻|異色瞳|大小眼|虎斑|三花|橘色|黑色|白色|灰色|棕色|咖啡色|藍色|黃色|綠色|斑點|斑紋|黑點|白點|條紋|黑斑|白斑|粗|細|長|短|圓|扁|彎|捲|折|尖|垂|大|小)/;
 const standalone=/^(?:短尾|長尾|麒麟尾|捲尾|彎尾|折耳|立耳|剪耳|長毛|短毛|中長毛|白手套|白襪|白胸|黑鼻|粉鼻|異色瞳|大小眼|黑白花|橘白|灰白|黑白|玳瑁|白底虎斑)$/;
 const excluded=/(?:緊張|害怕|喜歡|會躲|會甩|搖尾|攻擊|疼痛|發炎|受傷|傷口|流血|分泌物|過敏|疾病|病史|腫|掉毛|脫毛|用藥|手術|需要|注意|同胎|同窩|結紮|歲|個月)/;
 for(const raw of body.split(/[\s、,，;；。]+/)){
  const part=raw.replace(/^[()]+|[()]+$/g,'').replace(/^(?:辨識特徵|外觀特徵|特徵)[:：]/,'').trim();
  if(!part||excluded.test(part)||result.some(x=>x===part||x+'貓'===part||x+'犬'===part||x+'狗'===part))continue;
  if(standalone.test(part)||(physical.test(part)&&shape.test(part))){if(!result.includes(part))result.push(part);}
 }
 return result.join('、');
}
export function parseNewClientForm(raw){
 const original=String(raw||'');
 let s=original.replace(/\[([1-9]\uFE0F?\u20E3)\]\(https?:\/\/[^)\s]+\)/g,'\n$1').replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/g,'$1').replace(/([1-9])\uFE0F?\u20E3/g,'\n$1. ').normalize('NFKC').replace(/[\uFE0F\u20E3]/g,'').replace(/\r/g,'');
 const heads=[null,/服務日期/,/每日服務次數/,/服務地點/,/(?:毛孩基本資料|毛寶基本資料|毛孩名字[、,].*?個性|毛寶名字[、,].*?個性)/,/預約服務/,/(?:毛孩活動空間|毛寶活動空間|請簡述毛寶們?活動空間)/,/(?:免費家訪安排|確認服務前[，,]\s*會先安排免費家訪)/,/(?:家長稱呼與手機|請留下家長稱呼[、,]\s*聯絡手機)/,/(?:從哪裡認識|請問從哪裡知道|從哪裡知道)/];
 const marks=[],marker=/(^|[\n\t ]+)([1-9])\s*[.、:：)]?\s*/g;let hit;
 while((hit=marker.exec(s))){const n=Number(hit[2]),rest=s.slice(marker.lastIndex),h=rest.match(heads[n]);if(h&&h.index===0)marks.push({n,start:hit.index,end:marker.lastIndex+h[0].length,head:h[0]});}
 const parts={};for(let i=0;i<marks.length;i++){const a=marks[i];let t=s.slice(a.end,marks[i+1]?.start??s.length).trim();if(a.n===7&&a.head.startsWith('確認服務前')){const h=t.match(/(?:安排喔|安排哦|安排唷)[!！。]?\s*/);if(h)t=t.slice(h.index+h[0].length);else if(/^10[~～]/.test(t))t='';}if(a.n===9)t=t.replace(/^[^\n]*?(?:推薦人[^?\n]*[?？]|💞)\s*(?:💞\s*)?/,'');parts[a.n]=t.replace(/^[\s:：?？]+/,'').trim();}
 const strip=(n,patterns=[])=> (parts[n]||'').split('\n').map(x=>x.trim()).filter(x=>x&&!patterns.some(re=>re.test(x))).join('\n').trim();
 const dates=strip(1),visits=strip(2,[/^到府採彈性時段安排\s*[:：]?\s*$/, /^每天1次\s*\(偏好[:：]\s*早\/中\/晚\)\s*\/\s*早晚各1次$/,/^早\s*07:00.*晚\s*16:00/,/^早晚兩次將間隔/,/^\(\*\)\s*服務前/,/^\(\*\)\s*ㄌㄌ常態服務時間區段/]).replace(/\s*\(\*\)\s*ㄌㄌ常態服務時間區段:[^\n]*/g,''),loc=strip(3,[/^請提供地址/,/^\(車程加成/]),petText=strip(4,[/^名字[、,].*品種/,/^\(\*\)\s*請註明/]),svc=strip(5),environment=strip(6,[/^請簡述或提供/]),homeVisit=strip(7,[/^服務前安排.*家訪/,/^請提供2[~～]3個方便時段/]),parentText=strip(8),referral=strip(9);
 const map=(loc.match(/https:\/\/[^\s]+/g)||[]).find(x=>safeProfileUrl(x,'map'))||'',address=loc.replace(/https:\/\/[^\s]+/g,'').trim();const phone=(parentText.match(/(?:\+?886[-\s]?9|09)(?:[-\s]?\d){8}/)||[])[0]||'',parent=parentText.replace(phone||'\u0000','').replace(/^(?:家長稱呼|稱呼)\s*[:：]?\s*/,'').replace(/[、,，;\s]+$/,'').trim();
 const serviceChoices=['喵寶生活照護','喵寶陪伴專案','犬寶生活照顧','犬寶散步放風','加購餵藥'];
 const hasMenu=/喵寶生活照護/.test(svc)&&/喵寶陪伴專案/.test(svc);
 // A standalone answer above the printed menu is a selection, not part of the menu.
 const firstAnswer=svc.split('\n')[0]?.trim()||'';
 const picked=hasMenu?firstAnswer.match(/^([1-5])\s*[.、:)]?$/):null;
 const selectedService=hasMenu?(picked?serviceChoices[Number(picked[1])-1]:''):svc;
 const breed=/米克斯|英短|美短|布偶|暹羅|波斯|虎斑(?:貓)?|三花(?:貓)?|橘貓|黑貓|白貓|賓士(?:貓)?|柴犬|貴賓|柯基|法鬥|馬爾濟斯/,ageRx=/(?:\d+(?:\.\d+)?|[零〇一二兩三四五六七八九十百]+)\s*(?:歲多|歲半|歲|個月|月齡)/g;
 const cleanName=x=>cleanPetName(String(x||'').replace(/^(?:名字|姓名|毛寶名|毛孩名)\s*[:：]\s*/,''));
 const isName=x=>!!x&&x.length<=24&&!/^(?:貓|狗|犬|喵寶|犬寶|毛寶|毛孩|男|女|公|母|健康|未知)$/.test(x)&&!breed.test(x)&&!/\d+(?:歲|個月)|結紮|性格|個性|健康|[()（）]/.test(x);
 const typeOf=x=>/犬|狗/.test(x)&&!/貓/.test(x)?'dog':/貓|喵|三花|虎斑|賓士/.test(x)||/喵寶/.test(selectedService)?'cat':/犬寶/.test(selectedService)?'dog':(!selectedService&&/喵寶/.test(svc)&&!/犬寶/.test(svc))?'cat':'';
 const sexOf=x=>(x.match(/(?:^|[\s、,;(])(?:性別\s*[:：]?\s*)?(男生|女生|男|女|公(?:貓|犬|狗)?|母(?:貓|犬|狗)?)(?=[\s、,;)]|$)/)||[])[1]||'';
 const neuterOf=x=>(x.match(/尚未結紮|未結紮|已結紮|已絕育|未絕育/)||[])[0]||'';
 const healthOf=x=>(x.match(/(?:^|\n)\s*(?:健康狀況|健康)\s*[:：]\s*([^\n]+)/)||[])[1]||(x.match(/(?:^|\n)\s*((?:健康良好|健康正常|身體健康|身體狀況良好|目前健康|無慢性病)[^\n]*)/)||[])[1]||(x.match(/(?:健康狀況|健康)\s*[:：]\s*([^\n、,;]+)/)||[])[1]||(x.match(/身體健康|身體狀況良好|(?:\d+個月前)?血檢(?:均|皆|都)?正常|有點胖|目前健康|無慢性病/)||[])[0]||'';
 const pets=[],shared=[],warnings=[],lines=petText.split('\n').map(x=>x.trim()).filter(Boolean);
 // Old forms often put a single pet's name, age and notes on separate lines.
 // A standalone name followed by an age line establishes a group; ambiguous text stays in the original.
 const ageLine=/^(?:(?:年齡|年紀)\s*[:：]?\s*)?(?:\d+(?:\.\d+)?|[零〇一二兩三四五六七八九十百]+)\s*(?:歲多|歲半|歲|個月|月齡)\s*$/;
 const standaloneName=x=>{const n=cleanName(x);return isName(n)&&/^[\p{L}\p{N}·・_-]{1,24}$/u.test(n)&&!/^(?:注意|補充|共同|全部|兩隻|一隻|年齡|年紀|健康|身體|個性|性格|性別|品種|花色|結紮|未結紮|已結紮|沒有|無|需要|每日|每天|喜歡|不喜歡|親人|怕生|慢熟|尾巴|耳朵|眼睛|餵藥|用藥)/.test(n)&&!ageLine.test(n)&&!/\d/.test(n);};
 const numbered=petText.match(/(?:^|\n)\s*\d{1,2}[.、)]\s*/g)||[];
 let chunks=[];
 if(numbered.length){chunks=petText.split(/(?:^|\n)\s*\d{1,2}[.、)]\s*/).map(x=>x.trim()).filter(Boolean);}
 else{
  for(let i=0;i<lines.length;){
   if(standaloneName(lines[i])&&ageLine.test(lines[i+1]||'')){
    let j=i+2;
    while(j<lines.length&&!(standaloneName(lines[j])&&ageLine.test(lines[j+1]||''))&&!/^(?:注意|補充|共同|全部|兩隻|一隻)/.test(lines[j]))j++;
    chunks.push(lines.slice(i,j).join('\n'));i=j;
   }else{chunks.push(lines[i]);i++;}
  }
 }
 for(const chunk of chunks){
  if(/^[（(]/.test(chunk)||/^(?:注意|補充|開門|兩隻|一隻)/.test(chunk)){shared.push(chunk);continue;}
  const first=cleanName(chunk.split(/[、,，;]/)[0]),names=first.split(/\s*(?:以及|及|與|和|&|\/)\s*/).map(cleanName);
  if(names.length>=2&&names.every(isName)&&/[,、]/.test(chunk)){
   const ages=[...chunk.matchAll(ageRx)].map(x=>x[0]),identity=(chunk.match(breed)||[])[0]||'',type=typeOf(chunk),sex=sexOf(chunk),neuter=neuterOf(chunk),health=healthOf(chunk);
   for(let i=0;i<names.length;i++)pets.push({type,name:names[i],age:ages.length===names.length?ages[i]:'',identity,sex,neuter,health,personality:'',intro:''});
   shared.push(chunk);warnings.push('合寫毛寶資料已依姓名與年齡順序暫分欄；共同描述及未指名個性請核對。');continue;
  }
  const identity=(chunk.match(/(?:品種(?:花色)?|花色)\s*[:：]\s*([^\s、,;]+)/)||[])[1]||(chunk.match(breed)||[])[0]||'';
  let name=(chunk.match(/(?:名字|姓名|毛寶名|毛孩名)\s*[:：]\s*([^\s、,;]+)/)||[])[1]||'';
  if(!name){const paren=chunk.match(/^([^\s、,()]+)\s*\((?=[^)]*(?:(?:\d+(?:\.\d+)?|[零〇一二兩三四五六七八九十百]+)\s*(?:歲|個月|月齡)|結紮|絕育|男生|女生|品種|性別))/);if(paren&&isName(paren[1]))name=paren[1];}
  if(!name){const ls=chunk.split('\n');if(ls.length>=2&&standaloneName(ls[0])&&ageLine.test(ls[1]))name=cleanName(ls[0]);}
  if(!name&&identity){const prefix=cleanName(chunk.slice(0,chunk.indexOf(identity)).replace(/^(?:貓|狗|犬)\s+/,'').trim());if(isName(prefix)&&!/\s/.test(prefix))name=prefix;}
  if(!name){const a=chunk.match(/^([^\s、,]+)\s+(?=(?:\d+(?:\.\d+)?|[零〇一二兩三四五六七八九十百]+)歲)/);if(a&&isName(a[1]))name=a[1];}
  const age=[...chunk.matchAll(ageRx)][0]?.[0]||'',neuter=neuterOf(chunk),sex=sexOf(chunk),health=healthOf(chunk);const personality=intakePersonality(chunk,name);
  if(!name&&!identity&&!age&&!neuter&&!sex&&!health&&!personality&&pets.length){shared.push(chunk);continue;}
  pets.push({type:typeOf(chunk),name:cleanPetName(name),age,neuter,sex,identity:intakeIdentity(chunk,identity,name),personality,health,intro:chunk});
 }
 if(!pets.length&&petText)shared.push(petText);
 return {recognized:Object.keys(parts).length,address,map,phone:phone.replace(/[-\s]/g,''),parent,referral,dates,visits,service:selectedService,serviceRaw:svc,environment,homeVisit,pets,petText,petNotes:shared.join('\n'),warnings,original};
}
export function familyArea(f){const a=String(f.contact?.address||'').replace(/臺/g,'台');const hit=a.match(/(嘉義市|嘉義縣)([^縣市]{0,8}?[區鄉鎮市])?/);return hit?{city:hit[1],district:hit[2]||''}:{city:'',district:''};}
export function profileAge(f,today){const p=readProfile(f.profile);if(!hasHistoricalService(p,today))return null;const [y,m]=p.firstServiceMonth.split('-').map(Number),[ty,tm]=today.slice(0,7).split('-').map(Number);return Math.max(0,(ty-y)*12+tm-m);}
export function defaultFamilyFilters(){return {excludeRisk:['blacklist','watch']};}
function matchesSingleProfile(f,q={},today=new Date().toISOString().slice(0,10)){if(q.memo==='active'&&!activeFamilyMemos(f).length)return false;const p=readProfile(f.profile),a=familyArea(f),c=f.groups.cat?.pets.length||0,d=f.groups.dog?.pets.length||0;if(q.missingLink==='line'&&p.lineUrl||q.missingLink==='map'&&p.mapUrl)return false;if(q.booking&&(q.booking==='upcoming'?!nextBookingDate(f,today):q.booking==='none'?!!nextBookingDate(f,today):true))return false;if(q.risk&&q.risk!==(f.clientRisk?.status||'normal'))return false;if(q.city&&(q.city==='unknown'?!!a.city:a.city!==q.city))return false;if(q.district&&a.district!==q.district)return false;if(q.stage&&p.stage!==q.stage)return false;const service=effectiveServiceState(p,today);if(q.service&&service!==q.service)return false;if(q.type&&q.type!==(c&&d?'mixed':c?'cat':d?'dog':'unknown'))return false;if(q.count&&(q.count==='single'?c+d!==1:q.count==='multi'?c+d<2:c+d!==0))return false;if(q.km&&(q.km==='unknown'?p.km!=='':p.km===''||Number(p.km)>Number(q.km)))return false;const age=profileAge(f,today);if(q.age&&(q.age==='unserved'?service!=='unserved':q.age==='unknown'?age!==null||service==='unserved':age===null||service==='unserved'||(q.age==='under6'?age>=6:age<Number(q.age))))return false;if(q.from&&(!p.firstServiceMonth||p.firstServiceMonth<q.from))return false;if(q.to&&(!p.firstServiceMonth||p.firstServiceMonth>q.to))return false;return true;}
const profileKeys=['mapUrl','lineUrl','km','kmEvidence','firstServiceDate','firstServiceMonth','firstServiceEvidence','stage','serviceState','known','referral'];
const profileNameKey=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s、，,（）()]/g,'').replace(/家$/,'');
export function prepareProfilePatch(packet,families){
 if(packet?.format!=='lili-family-profile-patch'||packet.version!==1||!Array.isArray(packet.existing)||!Array.isArray(packet.drafts)||packet.existing.length+packet.drafts.length>200)throw Error('不是家庭工作站回填檔');
 const accepted=[],skipped=[],ids=new Set(),links=new Set();
 const valid=p=>{if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!p.profile||Object.keys(p.profile).some(k=>!profileKeys.includes(k))||Object.values(p.profile).some(v=>typeof v!=='string'||v.length>10000))throw Error('家庭識別或欄位格式異常');ids.add(p.id);const x=readProfile(p.profile);for(const k of Object.keys(p.profile))if(p.profile[k]&&x[k]!==p.profile[k])throw Error('不合法欄位：'+p.name+' '+k);if(x.lineUrl){if(links.has(x.lineUrl))throw Error('重複 LINE 聊天室');links.add(x.lineUrl);}return x;};
 for(const p of packet.existing){const x=valid(p),f=families.find(f=>f.id===p.id);if(!f||f.archived||!(p.importSource?f.importSource===p.importSource:p.refineFirstService===true&&p.expectedLineUrl&&safeProfileUrl(p.expectedLineUrl,'line')===readProfile(f.profile).lineUrl)){skipped.push({name:p.name,reason:'既有家庭 ID／來源不符'});continue;}const old=readProfile(f.profile),patch={},conflicts=[];if(p.refineFirstService===true){const expected=p.expected||{};if(Object.keys(p.profile).some(k=>!['firstServiceDate','firstServiceMonth','firstServiceEvidence','serviceState'].includes(k))||!x.firstServiceDate||x.firstServiceMonth!==x.firstServiceDate.slice(0,7)||!x.firstServiceEvidence||x.serviceState!=='served')throw Error('首次服務修正格式錯誤');if(old.firstServiceDate===x.firstServiceDate){skipped.push({name:f.name,reason:'已回填日期'});continue;}if(old.firstServiceDate||old.serviceState==='unserved'||!((old.firstServiceMonth===(expected.firstServiceMonth||'')&&old.firstServiceEvidence===(expected.firstServiceEvidence||''))||(!old.firstServiceMonth&&!old.firstServiceEvidence))){skipped.push({name:f.name,reason:'首次服務資料已人工調整／不符舊值，請核對'});continue;}accepted.push({id:f.id,name:f.name,patch:{firstServiceDate:x.firstServiceDate,firstServiceMonth:x.firstServiceMonth,firstServiceEvidence:x.firstServiceEvidence,serviceState:'served'},watch:false,conflicts:[],new:false,refinement:true,oldMonth:old.firstServiceMonth});continue;}for(const k of Object.keys(p.profile)){if(!x[k]||x[k]===old[k])continue;if(k==='lineUrl'&&families.some(other=>other.id!==f.id&&readProfile(other.profile).lineUrl===x.lineUrl)){conflicts.push('LINE 已屬其他家庭');continue;}if((k==='stage'||k==='serviceState')?old[k]!=='unknown':!!old[k]){conflicts.push(k+' 已有值');continue;}if(k==='kmEvidence'&&old.km&&old.km!==x.km)continue;if(k==='firstServiceEvidence'&&old.firstServiceMonth&&old.firstServiceMonth!==x.firstServiceMonth)continue;patch[k]=x[k];}const watch=p.watch===true&&!['blacklist','watch'].includes(f.clientRisk?.status);if(Object.keys(patch).length||watch)accepted.push({id:f.id,name:f.name,patch,watch,conflicts,new:false});else skipped.push({name:f.name,reason:conflicts.join('；')||'已回填／無新增'});}
 for(const p of packet.drafts){const x=valid(p);if(p.aliases&&!Array.isArray(p.aliases))throw Error('別名格式錯誤');const names=[p.name,...(p.aliases||[])].map(profileNameKey).filter(Boolean);if(families.some(f=>f.id===p.id||x.lineUrl&&readProfile(f.profile).lineUrl===x.lineUrl||[f.name,f.contact?.name,...Object.values(f.groups).flatMap(g=>g.pets.map(t=>t.name))].map(profileNameKey).some(n=>n&&names.includes(n)))){skipped.push({name:p.name,reason:'疑似已建檔，請手動核對'});continue;}accepted.push({id:p.id,name:p.name,patch:x,watch:false,conflicts:[],new:true});}
 return {accepted,skipped};
}
export function applyProfilePatch(f,p){const next=f?JSON.parse(JSON.stringify(f)):fresh();if(p.new){next.id=p.id;next.name=p.name;}next.profile=readProfile({...next.profile,...p.patch});if(p.watch&&next.clientRisk.status==='normal')next.clientRisk={status:'watch',note:[next.clientRisk.note,'2026-11-26 主理人指定重點注意'].filter(Boolean).join('\n')};return next;}

export function matchesProfile(f,q={},today=taipeiDate()){
 const excluded=Array.isArray(q.excludeRisk)?q.excludeRisk:q.excludeRisk?[q.excludeRisk]:[];if(excluded.includes(f.clientRisk?.status||'normal'))return false;
 return Object.entries(q).filter(([k])=>k!=='excludeRisk').every(([k,v])=>Array.isArray(v)?!v.length||v.some(x=>matchesSingleProfile(f,{[k]:x},today)):!v||matchesSingleProfile(f,{[k]:v},today));
}

export function taipeiDate(d=new Date()){const p=day(d);return p.year+'-'+p.month+'-'+p.day;}

export const reservationPeriods=['','早上','中午','下午','中下午','傍晚','晚上','早或晚','彈性'];
const reservationText=(x,max)=>typeof x==='string'&&x.length<=max;
const reservationTime=x=>typeof x==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(x);
const validArrivalPoint=v=>v.arrivalAt===undefined||v.arrivalAt===''||(reservationTime(v.arrivalAt)&&!v.start&&!v.end&&v.arrivalMode!=='flex');
export function validReservation(r){
 if(!r||!reservationText(r.id,100)||!/^[a-zA-Z0-9-]+$/.test(r.id)||!Array.isArray(r.days)||!r.days.length||r.days.length>366||!reservationText(r.notes,4000)||!(r.quotedTotal===null||Number.isSafeInteger(r.quotedTotal)&&r.quotedTotal>=0)||!r.source||!reservationText(r.source.file,500)||!Array.isArray(r.source.records)||!r.source.records.every(x=>Number.isSafeInteger(x)&&x>0)||!Array.isArray(r.source.messageDates)||!r.source.messageDates.every(x=>reservationText(x,20)))return false;
 let last='';for(const d of r.days){if(!d||!validServiceDate(d.date)||d.date<=last)return false;last=d.date;if(d.visits===null)continue;if(!Array.isArray(d.visits)||!d.visits.length||d.visits.length>4)return false;for(const v of d.visits)if(!v||!reservationPeriods.includes(v.period)||!reservationText(v.service,100)||!(v.minutes===null||Number.isSafeInteger(v.minutes)&&v.minutes>=1&&v.minutes<=720)||!reservationText(v.note,1000)||!validArrivalPoint(v)||!((v.start===''&&v.end==='')||(reservationTime(v.start)&&reservationTime(v.end)&&v.start<v.end)))return false;}
 return true;
}
export function manualReservation(id,dates,visits){const r={id,days:[...new Set(dates)].sort().map(date=>({date,visits:visits.length?visits.map(v=>({period:v.period||'',service:v.service||'',minutes:v.minutes===''||v.minutes==null?null:Number(v.minutes),start:v.start||'',end:v.end||'',note:v.note||'',...(v.arrivalMode==='flex'?{arrivalMode:'flex'}:{}),...(v.arrivalAt!==undefined&&v.arrivalAt!==''?{arrivalAt:v.arrivalAt}:{})})):null})),notes:'',quotedTotal:null,source:{file:'主理人手動預約',records:[],messageDates:[]},state:'confirmed'};if(!validReservation(r))throw Error('請確認日期、服務分鐘及抵達區間格式；未確定項目可留空');return r;}
export function isManualReservation(r){return r?.source?.file==='主理人手動預約';}
export function reservationDateConflict(f,dates,ignoreId='',ignoreSegments=[]){const wanted=new Set(dates);return bookingSegments(f.booking).some((s,i)=>!ignoreSegments.includes(i)&&dates.some(d=>d>=s.a&&d<=s.b))||readLineReservations(f).some(r=>r.id!==ignoreId&&r.state==='confirmed'&&r.days.some(d=>wanted.has(d.date)));}
export function readLineReservations(f){return Array.isArray(f.lineReservations)?f.lineReservations.filter(r=>validReservation(r)&&['confirmed','adopted'].includes(r.state)):[];}
function visitSignature(visits){return JSON.stringify(visits===null?null:visits.map(v=>[v.period||'',v.service||'',v.minutes===null?null:String(v.minutes),v.start||'',v.end||'',v.note||'',v.arrivalMode||'',v.arrivalAt||'']));}
export function mergeDisplayPeriods(periods){const out=[];for(const p of [...periods].sort((a,b)=>a.a.localeCompare(b.a))){const prev=out.at(-1);if(prev&&Date.parse(p.a)-Date.parse(prev.b)===86400000&&visitSignature(prev.visits)===visitSignature(p.visits))prev.b=p.b;else out.push({...p});}return out;}
export function reservationLines(r){const out=[],fmt=d=>d.replace(/-/g,'/');for(const p of mergeDisplayPeriods(r.days.map(d=>({a:d.date,b:d.date,visits:d.visits})))){const date=fmt(p.a)+(p.a===p.b?'':'～'+fmt(p.b));if(p.visits===null){out.push(date+'｜趟次、時段待確認');continue;}const v=p.visits,early=v.length===2&&v[0].period==='早上'&&v[1].period==='晚上';out.push(date+'｜'+(early?'早晚各一次':(p.a===p.b?'':'每日')+v.length+' 趟'));for(const x of v)out.push('　'+[x.period||'時段未指定',x.service||'方案待確認',x.minutes===null?'分鐘待確認':x.minutes+' 分鐘',x.arrivalAt?'預計抵達 '+x.arrivalAt:x.start&&x.end?'預計抵達 '+x.start+'～'+x.end:'',x.note].filter(Boolean).join('・'));}return out;}
export function reservationSegments(r,groups){
 if(!validReservation(r))return null;
 const services=groups.cat&&groups.dog?[mixedPlan]:groups.dog?['生活照顧','照顧＋散步']:['生活照顧','陪伴專案'];
 const out=[];for(const d of r.days){if(!d.visits||d.visits.some(v=>!services.includes(v.service)||v.minutes===null))return null;const visits=d.visits.map(v=>({service:v.service,minutes:String(v.minutes),start:v.start,end:v.end,note:v.note,period:v.period,...(v.arrivalMode==='flex'?{arrivalMode:'flex'}:{}),...(v.arrivalAt?{arrivalAt:v.arrivalAt}:{})}));const prev=out.at(-1);if(prev&&Date.parse(d.date)-Date.parse(prev.b)===86400000&&JSON.stringify(prev.visits)===JSON.stringify(visits))prev.b=d.date;else out.push({a:d.date,b:d.date,visits});}return out;
}
// Explicit adoption of one previously recorded source is additive. The first-import
// policy stays separate: a batch of historical LINE records still needs review.
export function planRecordedReservation(f,draft){
 if(!validReservation(draft))throw Error('分鐘或抵達區間格式有誤；未約定時間可按不指定抵達時間。');
 const matches=(Array.isArray(f.lineReservations)?f.lineReservations:[]).filter(r=>r.id===draft.id);
 if(matches.length!==1||matches[0].state!=='confirmed')throw Error('預約已變動，請重新開啟');
 if(reservationDateConflict(f,draft.days.map(d=>d.date),draft.id))throw Error('日期與既有預約重疊，請先調整');
 const segments=reservationSegments(draft,f.groups);
 if(!segments){
  const services=f.groups.cat&&f.groups.dog?[mixedPlan]:f.groups.dog?['生活照顧','照顧＋散步']:['生活照顧','陪伴專案'];
  for(const d of draft.days){
   if(!d.visits)return {segments:null,reason:d.date+'：每日趟次待確認'};
   for(const [i,v] of d.visits.entries()){
    if(!services.includes(v.service))return {segments:null,reason:d.date+' 第 '+(i+1)+' 趟：'+(v.service?'方案與目前家庭類型不符':'服務方案待確認')};
    if(v.minutes===null)return {segments:null,reason:d.date+' 第 '+(i+1)+' 趟：服務分鐘待確認'};
   }
  }
  return {segments:null,reason:'預約方案尚未完整'};
 }
 const b=f.booking;
 if(b.dates||b.times)return {segments:null,reason:'仍有舊式文字預約，需先核對原日期／時段，避免覆蓋舊資料'};
 const raw=b.segments,existing=bookingSegments(b);
 if(raw!==undefined&&(!Array.isArray(raw)||raw.length!==existing.length)||existing.some(s=>!validServiceDate(s.a)||!validServiceDate(s.b)))return {segments:null,reason:'既有正式預約資料格式異常，請先核對'};
 const combined=[...existing,...segments].sort((a,b)=>a.a.localeCompare(b.a));
 if(combined.some((s,i)=>i>0&&s.a<=combined[i-1].b))return {segments:null,reason:'既有正式預約日期重疊，請先核對'};
 return {segments:combined,reason:''};
}
export function saveRecordedReservation(f,draft){
 const plan=planRecordedReservation(f,draft),stored=f.lineReservations.find(r=>r.id===draft.id);
 // Never replace source text, original days, confirmed quote, or quote history.
 stored.originalDays??=structuredClone(stored.days);stored.days=structuredClone(draft.days);
 if(plan.segments){
  f.booking.segments=plan.segments.map(s=>JSON.stringify(s));
  f.booking.services=[...new Set(plan.segments.flatMap(s=>s.visits.map(v=>v.service)))];
  stored.state='adopted';bindPendingNotes(f);
 }
 return {adopted:!!plan.segments,reason:plan.reason};
}
export function reservationTarget(r,families,manual=''){
 const available=families.filter(f=>!f.archived&&f.clientRisk?.status!=='blacklist');
 if(manual)return available.find(f=>f.id===manual)||null;
 const id=available.find(f=>f.id===r.familyId);
 if(id&&((r.sourceKey&&r.sourceKey===id.importSource)||(safeProfileUrl(r.lineUrl,'line')&&safeProfileUrl(r.lineUrl,'line')===readProfile(id.profile).lineUrl)))return id;
 const link=safeProfileUrl(r.lineUrl,'line');if(link){const matches=available.filter(f=>readProfile(f.profile).lineUrl===link);if(matches.length===1)return matches[0];}
 return null;
}
export function inspectLineReservations(packet,families,manual={}){
 if(packet?.format!=='lili-line-reservations'||packet.version!==1||!Array.isArray(packet.reservations)||packet.reservations.length>500)throw Error('不是LINE預約增量匯入檔');
 const ids=new Set();for(const r of packet.reservations){if(!validReservation(r)||ids.has(r.id)||!reservationText(r.familyId,100)||!reservationText(r.familyName,200)||!reservationText(r.sourceKey,1000)||!reservationText(r.lineUrl,500))throw Error('預約匯入資料格式錯誤');ids.add(r.id);}
 const claimed=new Map();return packet.reservations.map(r=>{const f=reservationTarget(r,families,manual[r.id]);if(!f)return {r,result:'unmatched'};
 const old=readLineReservations(f),dates=new Set(r.days.map(d=>d.date));if(old.some(x=>x.id===r.id)||f.booking.removedReservationIds?.includes(r.id))return {r,f,result:'done'};
 if(old.some(x=>x.days.some(d=>dates.has(d.date))))return {r,f,result:'conflict',reason:'已存在重疊的LINE預約'};
 if(bookingSegments(f.booking).some(s=>r.days.some(d=>d.date>=s.a&&d.date<=s.b)))return {r,f,result:'conflict',reason:'既有本次預約日期重疊，未覆蓋'};
 const used=claimed.get(f.id)||new Set();if(r.days.some(d=>used.has(d.date)))return {r,f,result:'conflict',reason:'本批次日期重疊'};
 for(const d of dates)used.add(d);claimed.set(f.id,used);return {r,f,result:'ready'};
 });
}
export function canAdoptReservation(f){return !bookingSegments(f.booking).length&&!f.booking.dates&&!f.booking.times&&!f.booking.quote;}
export function applyLineReservations(f,rs){
 const next=structuredClone(f),old=readLineReservations(next);let adopted=0;
 for(const r of rs){if(old.some(x=>x.id===r.id)||next.booking.removedReservationIds?.includes(r.id))continue;const segments=rs.length===1&&canAdoptReservation(next)&&!old.some(x=>x.state==='confirmed')?reservationSegments(r,next.groups):null;
 const saved={id:r.id,days:structuredClone(r.days),notes:r.notes,quotedTotal:r.quotedTotal,source:structuredClone(r.source),state:segments?'adopted':'confirmed'};
 if(segments){next.booking.segments=segments.map(x=>JSON.stringify(x));next.booking.services=[...new Set(segments.flatMap(x=>x.visits.map(v=>v.service)))];adopted++;}
 old.push(saved);
 }
 next.lineReservations=old;return {next,adopted};
}

export function nextBookingDate(f,today=taipeiDate()){
 const valid=s=>{const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
 const dates=[...bookingSegments(f.booking||{}).filter(r=>valid(r.a)&&valid(r.b)&&r.b>=today).map(r=>r.a<today?today:r.a),...readLineReservations(f).filter(r=>r.state==='confirmed').flatMap(r=>r.days.map(d=>d.date).filter(d=>d>=today))].sort();
 return dates[0]||'';
}
export function bookingPriority(next,today=taipeiDate()){
 if(!next)return 4;
 const d=new Date(today+'T00:00:00Z'),end=new Date(d);end.setUTCDate(d.getUTCDate()+(7-d.getUTCDay())%7);
 const weekEnd=end.toISOString().slice(0,10),month=today.slice(0,7),nextMonth=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)).toISOString().slice(0,7);
 return next<=weekEnd?0:next.slice(0,7)===month?1:next.slice(0,7)===nextMonth?2:3;
}
export function weeklyBookingGroup(next,today=taipeiDate()){if(!next)return 3;const end=new Date(today+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+(7-end.getUTCDay())%7);if(next<=end.toISOString().slice(0,10))return 0;end.setUTCDate(end.getUTCDate()+7);return next<=end.toISOString().slice(0,10)?1:2;}
export function familyWeekGroup(f,today=taipeiDate()){return f.clientRisk?.status==='blacklist'?4:weeklyBookingGroup(nextBookingDate(f,today),today);}
export function orderUpcomingFamilies(records,today=taipeiDate()){
 return records.map((r,i)=>({r,i,next:nextBookingDate(r.f,today)})).sort((a,b)=>a.next&&b.next?a.next.localeCompare(b.next)||a.i-b.i:a.next?-1:b.next?1:a.i-b.i).map(x=>x.r);
}
export function recentFamilyIds(ids,id,limit=8){const old=Array.isArray(ids)?ids.filter(x=>typeof x==='string'&&x):[];return [...new Set([...(id?[id]:[]),...old])].slice(0,limit);}

export function validServiceDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:'';}
export function compareServiceDates(a,b,dir=1){const x=readProfile(a.profile),y=readProfile(b.profile);if(!x.firstServiceMonth||!y.firstServiceMonth)return x.firstServiceMonth?-1:y.firstServiceMonth?1:0;const month=x.firstServiceMonth.localeCompare(y.firstServiceMonth)*dir;if(month)return month;if(!x.firstServiceDate||!y.firstServiceDate)return x.firstServiceDate?-1:y.firstServiceDate?1:0;return x.firstServiceDate.localeCompare(y.firstServiceDate)*dir;}
export function familyModifiedTime(f){const v=f?.updatedAt;if(typeof v!=='string'||!v.trim())return null;const t=Date.parse(v);return Number.isFinite(t)?t:null;}
export function sortFamilyDirectory(records,mode='upcoming',today=taipeiDate()){const name=(a,b)=>String(a.f.name||'').localeCompare(String(b.f.name||''),'zh-Hant-TW');return [...records].sort((a,b)=>{if(mode==='name')return name(a,b);if(mode==='modified'){const x=familyModifiedTime(a.f),y=familyModifiedTime(b.f);return (x===null?(y===null?0:1):y===null?-1:y-x)||name(a,b);}if(mode==='oldest'||mode==='newest')return compareServiceDates(a.f,b.f,mode==='newest'?-1:1)||name(a,b);const blacklistOrder=Number(a.f.clientRisk?.status==='blacklist')-Number(b.f.clientRisk?.status==='blacklist');if(blacklistOrder)return blacklistOrder;const x=nextBookingDate(a.f,today),y=nextBookingDate(b.f,today);const bucket=weeklyBookingGroup(x,today)-weeklyBookingGroup(y,today);if(bucket)return bucket;const pendingOrder=Number(b.f.pendingAction===true)-Number(a.f.pendingAction===true);if(pendingOrder)return pendingOrder;return (x&&y?x.localeCompare(y):x?-1:y?1:0)||compareServiceDates(a.f,b.f)||name(a,b);});}

export function clearCareFlags(f){const copy=structuredClone(f);let count=0;for(const s of noteSpecs(copy)){const rows=noteRows(s);let changed=false;for(const r of rows)if(r.flag){r.flag=false;delete r.ownerFlag;count++;changed=true;}if(changed)s.obj[noteMeta(s.key)]=JSON.stringify(rows);}return {copy,count};}

export function relocateLegacyHospital(f){
 const copy=structuredClone(f),out={copy,moved:0,review:0};
 if(!copy.importOriginal||!copy.importSource)return out;
 const original=copy.importOriginal.replace(/\r\n/g,'\n');
 const match=original.match(/(?:^|\n)【指定救援醫院】[ \t]*\n([\s\S]*?)(?=\n【|$)/);
 const raw=match?.[1].trim();if(!raw||/^(無|暫無|沒有|尚無|未指定|不指定)[。.]?$/.test(raw))return out;
 const specs=noteSpecs(copy),hs=specs.find(s=>s.obj===copy&&s.key==='hospital'),es=specs.find(s=>s.obj===copy&&s.key==='extra');
 const rows=noteRows(es),existing=noteRows(hs);
 const candidates=rows.filter(r=>/^舊指定救援醫院(?:（請確認）)?[：:]/.test(r.text)&&r.text.replace(/^舊指定救援醫院(?:（請確認）)?[：:]\s*/,'').trim()===raw);
 if(existing.length){if(candidates.length||!existing.some(r=>r.text===raw))out.review++;return out;}
 if(candidates.length!==1||Object.values(copy.groups).some(g=>String(g.health.note||'').includes(raw))){out.review++;return out;}
 const r=candidates[0];
 if(r.ownerFlag||r.closed){out.review++;return out;}
 // Preserve the exact source, but require owner review before use.
 writeNoteRows(hs,[{...r,text:raw,flag:false,temp:true,cycle:'legacy:'+copy.importSource+':hospital'}]);
 writeNoteRows(es,rows.filter(x=>x!==r));
 out.moved=1;return out;
}

export function withoutLegacyLabel(value){return typeof value==='string'?value.replace(/[（(]\s*舊家訪\s*[）)]/g,'').trim():value;}
export function tidyLegacySupplies(f){
 const copy=structuredClone(f),out={copy,count:0,review:0};
 if(!copy.importSource||!copy.importOriginal)return out;
 const specs=noteSpecs(copy),spec=(obj,key)=>specs.find(s=>s.obj===obj&&s.key===key);
 for(const g of Object.values(copy.groups)){
  const w=g.wash;
  // The owner's recording convention: existing affirmative sponge status means pet-only unless shared is explicit.
  if(w.sponge==='有，使用方式待確認'){
   const evidence=[w.spongePlace,w.note].filter(Boolean).join('\n');
   if(/(?:人貓|人寵|人犬|人狗|家人|人類|人用|共用|混用|不專用|無專用|沒有專用)/.test(evidence)){out.review++;}
   else{w.sponge='有，寵物專用';out.count++;}
  }
  for(const [type,o] of Object.entries(g.food)){
   const source=spec(o,'note'),destination=spec(o,'location');
   if(!source||!destination||o.location?.trim()||noteRows(destination).length)continue;
   const candidates=[];
   const noun={dry:'(?:補充)?飼料(?:備品)?|乾乾(?:備品)?',wet:'(?:罐頭|餐包|濕食)(?:備品)?',snack:'(?:零食|肉泥)(?:備品)?'}[type];
   const pattern=new RegExp('^(?:備品|'+noun+')(?:都|會|是|兩款都|均)?(?:放在|放於|在)([^。！？；，、\\n]+)[。.]?$');
   for(const r of noteRows(source)){
    if(r.closed)continue;
    for(const original of r.text.split(/\r?\n/)){
     const line=original.trim().replace(/^[🌟⭐📍➡️❣️\s]+/u,'').trim();
     let value=pattern.exec(line)?.[1]?.trim();
     // Keep a conditional instruction intact rather than converting it into an unconditional location.
     if(!value&&type==='dry'&&/^如(?:以後|之後)?多日需補飼料[，,]則備品在[^。！？；]+[。.]?$/.test(line))value=line;
     if(!value||value.length>100||/(?:待確認|再告知|不確定|也許|可能|如果|吃完|慢慢吃|不用|餵食|放飯|歸位|洗碗)/.test(value))continue;
     candidates.push({value,r});
    }
   }
   const distinct=[...new Set(candidates.map(x=>x.value))];
   if(distinct.length!==1){if(distinct.length>1)out.review++;continue;}
   const r=candidates[0].r;
   if(candidates.some(x=>x.r.temp!==r.temp||x.r.cycle!==r.cycle)){out.review++;continue;}
   writeNoteRows(destination,[{id:'location-from-'+r.id,text:distinct[0],flag:false,temp:r.temp,cycle:r.cycle,closed:false}]);
   out.count++;
  }
 }
 return out;
}

 // Only remove a standalone duplicate whose content and lifetime are already preserved in the destination.
export function dedupeLegacySupplies(f){
  const copy=structuredClone(f),out={copy,count:0,review:0,changes:[]};
  if(!copy.importSource||!copy.importOriginal)return out;
  const specs=noteSpecs(copy),spec=(obj,key)=>specs.find(s=>s.obj===obj&&s.key===key);
  for(const [kind,g] of Object.entries(copy.groups))for(const [type,o] of Object.entries(g.food)){
   const src=spec(o,'note'),dst=spec(o,'location');
   if(!src||!dst)continue;
   const targets=noteRows(dst).filter(r=>!r.closed&&r.text.trim());
   if(!targets.length)continue;
   const rows=noteRows(src);let changed=false;
   const noun={dry:'(?:補充)?飼料(?:備品)?|乾乾(?:備品)?',wet:'(?:罐頭|餐包|濕食)(?:備品)?',snack:'(?:零食|肉泥)(?:備品)?'}[type];
   const pattern=new RegExp('^(?:備品(?:位置)?|'+noun+')(?:都|會|是|兩款都|均)?(?:放在|放於|在|[：:])([^。！？；，、\\n]+)[。.]?$');
   const revised=[];
   for(const row of rows){
    if(row.closed||row.flag||row.ownerFlag){revised.push(row);continue;}
    let removed=false;
    const lines=row.text.split(/\r?\n/).filter(original=>{
     const line=original.trim();if(!line)return true;
     const stripped=line.replace(/^[🌟⭐📍➡️❣️\s]+/u,'').trim();
     const extracted=pattern.exec(stripped)?.[1]?.trim();
     const candidate=targets.find(t=>t.text.trim()===line||t.text.trim()===stripped||!!extracted&&t.text.trim()===extracted);
     if(!candidate)return true;
     if(row.temp!==candidate.temp||row.cycle!==candidate.cycle){out.review++;return true;}
     removed=true;changed=true;out.count++;out.changes.push({kind,type,removed:original,kept:candidate.text});return false;
    });
    if(!removed)revised.push(row);
    else if(lines.some(l=>l.trim()))revised.push({...row,text:lines.join('\n')});
   }
   if(changed)writeNoteRows(src,revised);
  }
  return out;
 }

export function removeRecordedReservation(f,id){
 const matches=readLineReservations(f).filter(r=>r.id===id);if(matches.length!==1)throw Error('預約紀錄已變動，請重新開啟');
 f.booking.removedReservationIds=[...new Set([...(Array.isArray(f.booking.removedReservationIds)?f.booking.removedReservationIds:[]),id])];
 f.lineReservations=f.lineReservations.filter(r=>r.id!==id);
}
