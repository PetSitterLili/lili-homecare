export const defaultRates={"cat":[[2,400,30,650,60],[6,600,45,950,60],[999,800,60,1400,90]],"dog":[[500,30,600,40],[750,40,1000,60]],"mixed":[[900,50,1300,75],[900,50,1300,75],[1100,60,1500,90],[1200,60,1600,90],[1300,60,1700,90]],"addons":{"tank":100,"cage":250,"refill":100},"emergency":{"fee":200},"holiday":[{"name":"2027 春節","active":true,"a":"2027-02-01","b":"2027-02-03","fee":200},{"name":"2027 春節","active":true,"a":"2027-02-04","b":"2027-02-12","fee":300}]};
export const catPlanNames=Object.freeze({'生活照顧':'生活照顧方案','陪伴專案':'陪伴專案'});
// Display-only compatibility for the old combined plan label; never rewrite a saved quote.
export function displayQuoteLabel(row){return String(row.label??'').replace(/(?:喵寶|貓咪)?生活照顧(?:與|及|＋|\+|和)?陪伴專案/g,catPlanNames['陪伴專案']).replace(/喵寶陪伴專案/g,catPlanNames['陪伴專案']);}
export const mixedPlan = '犬喵同住家庭方案';
export const mixedCare = '整合餐食飲水與食器清洗、貓砂與尿墊整理、基礎環境整理和個別健康觀察。可依需要安排犬寶短程散步與返家清潔；無散步需求時，可視情況不加價安排更深入的互動與陪伴。較長時間的散步另行報價。';
export function mixedService(service) {
 return [mixedPlan, '生活照顧', '照顧＋散步', '陪伴專案'].includes(service);
}
export function days(a,b){return Math.max(0,Math.round((Date.parse(b)-Date.parse(a))/86400000)+1)}
export function travel(k){return !Number.isFinite(k)||k<0||k>30?null:k<=5?0:k<=7?50:k<=10?100:k<=15?250:k<=20?450:k<=25?700:1000}
export function rate(c,d,s,r){if(!Number.isSafeInteger(c)||!Number.isSafeInteger(d)||c<0||d<0||d>2||c+d===0||(!d&&c>=7))return null;if(c&&d){if(c>5||!mixedService(s))return null;const x=r.mixed[c-1];return {fee:x[(d-1)*2],min:x[(d-1)*2+1]};}if(d){const x=r.dog[d-1];if(!["生活照顧","照顧＋散步"].includes(s))return null;const i=s==="照顧＋散步"?2:0;return {fee:x[i],min:x[i+1]};}if(!["生活照顧","陪伴專案"].includes(s))return null;const x=r.cat.find(x=>c<=x[0]);if(!x)return null;const i=s==="陪伴專案"?3:1;return {fee:x[i],min:x[i+1]};}
export function rateBasis(c,d){return c&&d?'犬喵同住現行價目｜'+(c<=2?'1～2':c)+' 喵、'+d+' 犬':d?'犬寶常態價目｜'+d+' 犬':'貓咪常態價目｜'+(c<=2?'1～2':'3～6')+' 喵';}
export function holidayRows(rs,r){const out=[];for(const h of r.holiday){if(!h.active)continue;let n=0;const spans=[];for(const s of rs){const a=s.a>h.a?s.a:h.a,b=s.b<h.b?s.b:h.b;if(a<=b){n+=days(a,b)*s.visits.length;spans.push(a===b?a:a+'～'+b);}}if(n)out.push({...h,spans,n,total:n*h.fee});}return out}

export function readRates(s){const r=JSON.parse(s);for(const k of ['cat','dog','mixed'])if(!Array.isArray(r[k])||r[k].length!==defaultRates[k].length||r[k].some((x,i)=>!Array.isArray(x)||x.length!==defaultRates[k][i].length||x.some(n=>!Number.isSafeInteger(n)||n<=0)))throw Error('費率格式錯誤');if(r.cat.some((x,i)=>x[0]!==defaultRates.cat[i][0]))throw Error('純貓級距不可變更');if(!Array.isArray(r.holiday)||r.holiday.some(h=>typeof h.name!=='string'||!h.name.trim()||typeof h.active!=='boolean'||!(/^\d{4}-\d{2}-\d{2}$/).test(h.a)||!(/^\d{4}-\d{2}-\d{2}$/).test(h.b)||h.a>h.b||!Number.isSafeInteger(h.fee)||h.fee<0))throw Error('檔期格式錯誤');const a=r.holiday.filter(h=>h.active);if(a.some((h,i)=>a.some((x,j)=>j>i&&h.a<=x.b&&x.a<=h.b)))throw Error('啟用檔期不可重疊');if(r.addons===undefined)r.addons={...defaultRates.addons};if(!r.addons||Object.keys(defaultRates.addons).some(k=>!Number.isSafeInteger(r.addons[k])||r.addons[k]<=0||r.addons[k]>1000000))throw Error('特寵加購費率格式錯誤');if(r.emergency===undefined)r.emergency={...defaultRates.emergency};if(!r.emergency||!Number.isSafeInteger(r.emergency.fee)||r.emergency.fee<=0||!Number.isSafeInteger(r.emergency.fee*2))throw Error('緊急就醫費率格式錯誤');return r;}
export const quoteKey=f=>JSON.stringify([f.booking.segments||[],f.groups.cat?.pets.length||0,f.groups.dog?.pets.length||0]);
export function savedQuote(f){try{const q=JSON.parse(f.booking.quote||'null');return q&&Array.isArray(q.rows)&&Array.isArray(q.holidays)&&Number.isFinite(q.total)?q:null;}catch{return null;}}
export const money=n=>'NT$'+n.toLocaleString('en-US');
// Store the actual charged travel in travel so all existing totals, allocation,
// hourly calculations and income review keep using the net price.
export function quoteTravelTerms(original,waived=false,show=false){
 if(!Number.isSafeInteger(original)||original<0)return null;
 return waived?{travel:0,travelWaived:true,originalTravel:original,showTravelWaiver:!!show}:{travel:original};
}
export function travelWaiverText(q,{internal=false,format=money}={}){
 if(!q?.travelWaived||(!internal&&!q.showTravelWaiver)||!Number.isSafeInteger(q.originalTravel)||q.originalTravel<=0||!Array.isArray(q.rows))return '';
 const trips=q.rows.reduce((n,x)=>n+x.n,0),amount=q.originalTravel*trips;
 if(!Number.isSafeInteger(trips)||trips<=0||!Number.isSafeInteger(amount))return '';
 return '本期車程費全額減免：'+format(q.originalTravel)+' × '+trips+' 趟，共 '+format(amount)+'（已反映於上述費用）';
}
// A confirmed prior-payment credit changes the amount to collect, not the
// value of today's service. Old quotes without an explicit kind stay unchanged.
export const quotePriorCredit=q=>q?.adjustKind==='credit'&&Number.isSafeInteger(q.adjust)&&q.adjust<0?-q.adjust:0;
export const quoteServiceTotal=q=>q.total+quotePriorCredit(q);
export function quoteAdjustmentText(q,{format=money}={}){
 if(!q?.adjust)return '';
 const reason=typeof q.reason==='string'?q.reason.trim().replace(/\s+/g,' '):'';
 const label=quotePriorCredit(q)?'前期溢付款折抵':q.adjust>0?'額外加收':q.adjustKind==='discount'||!reason?'優惠折抵':'折抵';
 return label+(reason?'（'+reason+'）':'')+'：'+(q.adjust<0?'−':'+')+format(Math.abs(q.adjust));
}
function validQuoteAdjustment(q){
 const a=q.adjust??0,k=q.adjustKind;
 return Number.isSafeInteger(a)&&(k===undefined||k==='none'&&a===0||k==='add'&&a>0||['discount','credit'].includes(k)&&a<0)&&Number.isSafeInteger(quoteServiceTotal(q));
}
export function quoteLines(f){const q=savedQuote(f);if(!q||q.key!==quoteKey(f))return [];return [...q.rows.map(x=>(f.groups.cat&&f.groups.dog&&mixedService(x.k?.split('|')[0])?x.min+' 分鐘'+mixedPlan:displayQuoteLabel(x))+'｜'+money(x.unit)+' × '+x.n+' 趟 = '+money(x.unit*x.n)),...(q.adjust&&!quotePriorCredit(q)?[quoteAdjustmentText(q)]:[]),...(!q.exclude?q.holidays.map(h=>h.name+' '+(h.spans?.join('、')||h.a+'～'+h.b)+'｜'+money(h.fee)+' × '+h.n+' 趟 = '+money(h.total)):[]),...(travelWaiverText(q)?[travelWaiverText(q)]:[]),...(quotePriorCredit(q)?['本次照護費用合計：'+money(quoteServiceTotal(q)),quoteAdjustmentText(q),'本次應收餘額：'+money(q.total)]:['本次照護費用合計：'+money(q.total)]),...(!q.travelWaived?['以上費用已含車程費用。']:[])];}
export function overtimeText(b){return b.overtime===true&&Number(b.overtimeFee)>0?'每趟照護皆以完成雙方原先約定的照護內容為原則。若因毛寶突發嘔吐、環境需額外清整、健康異常或其他臨時狀況，而有必要延長照護時間，將視現場情況與家長聯繫，並依每 15 分鐘 NT$'+Number(b.overtimeFee).toLocaleString('en-US')+' 計收加時照護費用。如遇緊急狀況，將優先以毛寶的健康與安全為考量。':'';}

export function addonQuote(input={},r=defaultRates){
 const rates=r.addons||defaultRates.addons,raw=input.addons||{},rows=[];
 if(Number(raw.plant||0)!==0)return {error:'舊澆水加購已停用，請重新確認整體照護工時與費用。'};
 for(const [k,label,max] of [['tank','特寵／魚缸基礎照護',100],['cage','鼠寶／其他適用小型特寵重點籠具清整',100],['refill','鼠寶／其他適用小型特寵日常補給與基本維護',1]]){
  const n=Number(raw[k]??0);if(!Number.isSafeInteger(n)||n<0||n>max)return {error:'請確認特寵加購數量。'};
  if(n)rows.push({key:k,label,n,fee:rates[k],total:n*rates[k]});
 }
 const number=(v)=>String(v??'').trim()===''?null:Number(v);
 const minutes=number(raw.minutes),timeFee=number(raw.timeFee),adjust=number(raw.adjust)??0;
 if((minutes!==null&&(!Number.isSafeInteger(minutes)||minutes<0||minutes>720))||(timeFee!==null&&(!Number.isSafeInteger(timeFee)||timeFee<0||timeFee>1000000))||!Number.isSafeInteger(adjust)||adjust<0||adjust>1000000)return {error:'請確認額外工時與費用。'};
 if(minutes===0&&timeFee>0)return {error:'未延長工時時，延長時間費應為0。'};
 const active=rows.length>0;
 if(!active&&(adjust>0||minutes>0||timeFee>0))return {error:'請先選擇特寵加購。'};
 const pending=active&&(minutes===null||(minutes>0&&timeFee===null));
 const subtotal=rows.reduce((n,x)=>n+x.total,0)+adjust;
 return {active,rows,subtotal,adjust,minutes:active?minutes:null,timeFee:active&&minutes>0?timeFee:null,total:active?subtotal+(minutes>0&&timeFee!==null?timeFee:0):0,pending};
}
export function addonTimeDefaults(raw={}){
 const count=k=>Number(raw[k]||0);
 return count('cage')===1&&['tank','refill','plant'].every(k=>count(k)===0)?{minutes:20,timeFee:0}:null;
}
function addonCustomerNote(a){
 if(!a.active)return '';
 return '以及本次特寵日常照護費用';
}
function confirmedTravelNote(result){
 const a=result.addons,known=a.pending?'已知':'',extras=addonCustomerNote(a);
 if(result.travel===0)return '已幫您確認過服務距離，本次不需要另外收取車程費用唷！'+(extras?'\n以上'+known+'費用已包含'+extras.replace(/^以及/,'')+'囉！':'');
 return '以上'+known+'費用已包含車程費用'+extras+'囉！';
}
function addonCareNote(a){
 return a.active&&!a.pending&&a.minutes>0&&a.rows.length>0?'考量到家中小朋友的照護需求，這次也有客製安排照護時間，讓各項工作能夠從容完成，也保有餘裕好好觀察孩子們的狀態，依照他們各自的習慣與步調相處～🤍':'';
}
function addonTimeLabel(o,a){return a.active&&a.minutes===null?'原方案 '+o.min+' 分鐘（整體時間待確認）':o.min+' 分鐘';}
// Rabbit add-on bundles include time and labor, approved 2027-01-03.
// Separate from existing mouse/small-animal rates and standard cat/dog plans.
export const rabbitCareModes={
 alternate:{title:'交替式照護',detail:'日常補給與重點設備深度清整交替安排，讓必要的照護與環境衛生都能持續維持，也能更靈活分配時間，留意孩子的狀態與互動需求。'},
 daily:{title:'每日深度清整',detail:'每天安排一次重點設備深度清整，讓孩子在家長離家的日子裡，仍能維持熟悉、乾淨舒適的生活環境。'}
};
export const rabbitBundles={
 basic:{title:'日常補給與基本維護',minutes:10,fee:100,detail:'主要補充牧草、食物與乾淨飲水，也會留意孩子的狀態；若餐碗或生活空間有較明顯的髒污、濕尿墊或排泄物，會依現場需要做必要整理，讓孩子維持舒適。'},
 deep:{title:'重點設備深度清整',minutes:30,fee:400,detail:'包含日常補給，並針對餐碗、飲水設備、便盆與底盤等重點區域，依設備結構及髒污情況進行拆洗、清整或擦拭，不含整座籠舍拆洗。'}
};
export function rabbitIntroMessage(count){
 if(!Number.isSafeInteger(Number(count))||Number(count)<1||Number(count)>100)return '';
 return ['另外想先跟媽媽／爸爸確認一下兔寶的照護需求唷～🐰','','兔寶日常照護有兩種安排：','','① 交替式照護','日常補給與基本維護（約10分鐘）和重點設備深度清整（約30分鐘）交替安排。在較精簡的照護安排中，仍兼顧必要的生活照顧與環境衛生，也能更靈活地分配時間，留意孩子的狀態、依他的步調互動。','','② 每日深度清整','每天安排一次重點設備深度清整（約30分鐘），讓孩子在家長離家的日子裡，也能維持熟悉、乾淨舒適的生活環境。','','日常補給：'+rabbitBundles.basic.detail,'深度清整：'+rabbitBundles.deep.detail,'','實際工時會依家中設備、清潔動線和孩子的生活習慣確認，若需要調整照護安排，會先與家長討論。','','想請問家長比較希望採用哪一種方式呢？也麻煩提供兔寶的生活區域、食器／飲水設備及排泄區照片，並告訴我兔寶平時是否親人、有無咬人或攻擊行為，以及清整時是否需要移動孩子，讓我確認照護安排唷～🤍'].join('\n');
}
// Approved single-area deep-care rule: 30 min $400, each additional minute $10.
export function rabbitDeepFeeForMinutes(value){
 const n=String(value??'').trim()===''?NaN:Number(value);
 return Number.isSafeInteger(n)&&n>=30&&n<=720?100+n*10:null;
}
export function rabbitSchedule(raw={},periods=[]){
 const count=Number(raw.count??0),mode=raw.mode||'pending';
 if(!Number.isSafeInteger(count)||count<0||count>100)return {error:'請確認兔寶數量（0～100）。'};
 if(!count)return {active:false,pending:false,count:0};
 const pending=reason=>({active:true,pending:true,count,mode,reason});
 if(!rabbitCareModes[mode])return mode==='pending'?pending('先確認家長選擇的兔寶照護方式。'):{error:'請確認兔寶照護方式。'};
 const num=v=>String(v??'').trim()===''?null:Number(v);
 const basic={...rabbitBundles.basic,minutes:num(raw.basicMinutes),fee:num(raw.basicFee)},deep={...rabbitBundles.deep,minutes:num(raw.deepMinutes),fee:raw.deepPricing==='auto'&&count===1?rabbitDeepFeeForMinutes(raw.deepMinutes):num(raw.deepFee)};
 if(raw.deepPricing==='auto'&&count!==1)return pending('多兔／多區請個別確認深度清整工時及費用。');
 for(const b of [basic,deep])if(b.minutes!==null&&(!Number.isSafeInteger(b.minutes)||b.minutes<1||b.minutes>720)||b.fee!==null&&(!Number.isSafeInteger(b.fee)||b.fee<0||b.fee>1000000))return {error:'請確認兔寶每種照護的分鐘及加購費。'};
 if(raw.deepPricing==='auto'&&deep.fee===null)return pending('自動計價適用30分鐘以上的單兔清整；請確認工時或改為客製金額。');
 if(deep.minutes===null||deep.fee===null||basic.minutes===null||basic.fee===null)return pending('請核定日常及深度清整的工時與套組費用。');
 if(!periods.length)return {...pending('請選照護日期及每日趟數，才能算出兔寶各種照護次數。'),basic,deep};
 const start=raw.start==='basic'?'basic':'deep',daily=[],deepDates=[];
 let dayIndex=0,deepN=0,basicN=0;
 for(const p of periods)for(let t=Date.parse(p.a);t<=Date.parse(p.b);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10),n=p.visits.length;
  const isDeep=mode==='daily'||(dayIndex%2===0)===(start==='deep');dayIndex++;
  const d=isDeep?1:0,b=n-d;deepN+=d;basicN+=b;if(d)deepDates.push(date);daily.push({date,deep:d,basic:b});
 }
 const basicTotal=basicN*basic.fee,deepTotal=deepN*deep.fee;
 return {active:true,pending:false,count,mode,title:rabbitCareModes[mode].title,start,basic,deep,basicN,deepN,basicTotal,deepTotal,total:basicTotal+deepTotal,minutes:basicN*basic.minutes+deepN*deep.minutes,daily,deepDates};
}
const rabbitDateText=dates=>dates.map(d=>d.replace(/-/g,'/')).join('、');
function rabbitSummaryLines(a,includePrice=true){
 const lines=['兔寶照護：'+a.title];
 for(const [b,n,sum] of [[a.basic,a.basicN,a.basicTotal],[a.deep,a.deepN,a.deepTotal]])if(n)lines.push(b.title+' '+b.minutes+' 分鐘 × '+n+' 趟'+(includePrice?'｜'+money(b.fee)+' × '+n+' = '+money(sum):''));
 if(a.deepDates.length)lines.push('深度清整日期：'+rabbitDateText(a.deepDates));
 if(a.daily.some(d=>d.deep&&d.basic))lines.push('同日多趟：其中一趟深度清整，其餘基本維護。');
 if(includePrice)lines.push('兔寶加購小計 '+money(a.total)+'（已含照護工時，不重複收加時費）');
 return lines;
}
export {rabbitSummaryLines};
// Temporary internal recommendations; no change to the formal price table.
export const quoteLoadBands=[
 {id:'',label:'不評估負荷',low:0,high:0},
 {id:'normal',label:'一般基礎照護',low:800,high:800},
 {id:'ideal',label:'理想勞務報酬',low:950,high:950},
 {id:'high',label:'高負荷照護',low:1050,high:1100},
 {id:'reluctant',label:'低承接意願／高不確定性',low:1100,high:1200}
];
const ceil25=n=>Math.ceil(n/25)*25;
export function quickBaseRate(c,d,service,r=defaultRates,familyRates={}){
 const x=rate(c,d,service,r);if(!x)return null;
 const valid=(raw)=>raw!==undefined&&raw!==null&&String(raw).trim()!==''&&Number.isSafeInteger(Number(raw))&&Number(raw)>=0&&Number(raw)<=1000000;
 const exact=familyRates?.[service+'|'+x.min];
 if(valid(exact))return {...x,fee:Number(exact),source:'家庭專屬價'};
 const matches=Object.entries(familyRates||{}).map(([key,raw])=>[key.split('|'),raw]).filter(([[s,m],raw])=>s===service&&Number.isSafeInteger(Number(m))&&Number(m)>0&&Number(m)<=720&&valid(raw));
 if(matches.length===1)return {min:Number(matches[0][0][1]),fee:Number(matches[0][1]),source:'家庭專屬價'};
 return {...x,source:'現行費率'};
}
export function plannedExtension(c,d,service,kind,minutes,r=defaultRates,familyRates={}){
 const n=Number(minutes),x=quickBaseRate(c,d,service,r,familyRates);
 if(!x||!['work','companion'].includes(kind)||!Number.isSafeInteger(n)||n<1||n>720||x.fee<=0||x.min<=0)return null;
 let basis=x,description=x.source+'｜'+service;
 const cats=d===0&&c>0;
 if(kind==='companion'){
  if(!cats)return null;
  basis=quickBaseRate(c,d,'陪伴專案',r,familyRates);description=basis.source+'｜陪伴專案';
 }else if(cats){
  const life=quickBaseRate(c,d,'生活照顧',r,familyRates);
  if(life.fee/life.min>x.fee/x.min){basis=life;description=life.source+'｜生活照顧';}
 }
 if(basis.fee<=0||basis.min<=0)return null;
 const per15=ceil25(basis.fee*15/basis.min),fee=ceil25(per15*n/15);
 const companion=cats&&service==='生活照顧'&&kind==='companion'?quickBaseRate(c,d,'陪伴專案',r,familyRates):null;
 const upgrade=companion&&x.min+n>=companion.min?{min:companion.min,fee:companion.fee,delta:companion.fee-x.fee}:null;
 const signature=JSON.stringify([c,d,service,kind,n,x.fee,x.min,x.source,basis.fee,basis.min,basis.source,fee]);
 return {kind,minutes:n,per15,fee,basis,description,upgrade,signature};
}
export function loadQuoteReference(c,d,service,fee,minutes,bandId){
 const band=quoteLoadBands.find(x=>x.id===bandId&&x.id);
 if(!band||!Number.isSafeInteger(fee)||fee<0||!Number.isSafeInteger(minutes)||minutes<1)return null;
 const low=ceil25(minutes*band.low/60),high=ceil25(minutes*band.high/60);
 // A reference never silently discounts an existing plan.
 return {...band,lowFee:low,highFee:high,adoptLow:Math.max(fee,low),adoptHigh:Math.max(fee,high),signature:JSON.stringify([c,d,service,fee,minutes,bandId,low,high])};
}
export function inquiryQuote(input,r=defaultRates){
 const c=Number(input.c),d=Number(input.d),walk=input.walk||'unknown',med=input.med||'unknown';
 const result={options:[],warnings:[],message:'',error:''};const extra=addonQuote(input,r);if(extra.error){result.error=extra.error;return result;}result.addons=extra;
 if(!Number.isSafeInteger(c)||!Number.isSafeInteger(d)||c<0||d<0||c+d===0){result.error='請輸入正確的喵寶、犬寶數量（至少一位）。';return result;}
 const kmRaw=String(input.km??'').trim(),km=Number(kmRaw),tripsRaw=String(input.trips??'').trim(),trips=Number(tripsRaw);
 if(kmRaw&&(!Number.isFinite(km)||km<0||Math.abs(km*100-Math.round(km*100))>1e-8)){result.error='單程公里請填非負數，最多兩位小數。';return result;}
 if(tripsRaw&&(!Number.isSafeInteger(trips)||trips<1||trips>10000)){result.error='預估趟數請填 1～10000 的整數。';return result;}
 const tv=kmRaw?travel(km):null;
 result.travel=tv;result.travelKnown=!!kmRaw&&tv!==null;
 const base='餐食飲水、食器清洗、如廁清潔、基本健康觀察及環境整理。';
 const add=(s,title,detail,recommended=false,reference=false)=>{
  const x=quickBaseRate(c,d,s,r,input.familyRates);if(!x)return;
  const e=input.extension||{},extension=reference?null:plannedExtension(c,d,s,e.kind,e.minutes,r,input.familyRates);
  const accepted=!!extension&&e.adopted?.[s]===extension.signature;
  const pureFee=x.fee+(accepted?extension.fee:0),pureMin=x.min+(accepted?extension.minutes:0);
  const load=reference?null:loadQuoteReference(c,d,s,pureFee,pureMin,input.load?.band);
  const loadChoice=input.load?.adopted?.[s],loadAccepted=!!load&&loadChoice?.signature===load.signature&&[load.adoptLow,load.adoptHigh].includes(loadChoice.amount);
  const serviceFee=loadAccepted?loadChoice.amount:pureFee;
  const fee=serviceFee+extra.total,min=pureMin+(extra.active&&extra.minutes>0?extra.minutes:0);
  if(accepted)detail+=' 本次另安排 '+extension.minutes+' 分鐘'+(extension.kind==='companion'?'陪伴與互動':'延長照護作業')+'。';
  result.options.push({service:s,title,detail,recommended,reference,baseFee:x.fee,baseMin:x.min,baseSource:x.source,extension,extensionAccepted:accepted,load,loadAccepted,serviceFee,fee,min,unit:result.travelKnown?fee+tv:null,total:result.travelKnown&&tripsRaw&&!reference?(fee+tv)*trips:null});
 };
 if(c&&d){
  add(mixedPlan,mixedPlan,mixedCare,walk!=='long',walk==='long');
  if(walk==='long')result.warnings.push('較長時間散步須個別評估與報價；所列僅為標準整合照護參考。');
 }else if(d){
  add('生活照顧','犬寶生活照顧方案',base+' 不含散步。',walk==='no',walk==='yes'||walk==='long');
  add('照顧＋散步','犬寶照顧＋散步方案',base+' 包含散步及返家基本清潔。',walk==='yes',walk==='long');
  if(walk==='long')result.warnings.push('較長時間散步須先確認實際需求，以上非長時間散步正式報價。');
 }else{
  add('生活照顧',catPlanNames['生活照顧'],base);
  add('陪伴專案',catPlanNames['陪伴專案'],'包含完整的生活照顧內容，並增加陪伴與互動時間，依毛寶的意願安排陪玩、摸摸、梳毛及眼鼻分泌物清潔等。簡易點藥及其他個別健康照護依事先約定確認，相關加購費用另行確認。');
 }
 if(!d&&c>0&&c<=6&&['life','companion'].includes(input.planMode))result.options=result.options.filter(o=>o.service===(input.planMode==='life'?'生活照顧':'陪伴專案'));
 if(!result.options.length)result.warnings.push(d>=3?'目前三位犬寶（含）以上的家庭暫不承接，謝謝您的理解。':!d&&c>=7?'七位喵寶以上屬多貓客製方案，需先了解實際照護工作量、動線與所需時間，再個別提供報價唷。':'此家庭規模須個別評估承接與報價。');
 if(extra.active&&extra.pending)result.warnings.push('部分加購工時或費用尚待確認，以上為已知項目試算，並非完整報價。');
 if(med==='yes')result.warnings.push('有醫囑／餵藥需求，請提供對象、藥品、份量、頻率及操作方式，確認能否承接及是否需調整時間與報價。');
 if(med==='unknown')result.warnings.push('如有餵藥或特殊健康照護需求，請事先告知。');
 if(kmRaw&&tv===null)result.warnings.push('單程 超過 30 公里，車程費用另行評估。');
 const visible=result.options.filter(o=>!o.reference);
 const kids=[c?c+' 位喵寶小朋友':'',d?d+' 位犬寶小朋友':''].filter(Boolean).join('、');
 const lines=['爸爸／媽媽您好呀～ 🐾','目前家中有 '+kids+'，'+(visible.length>1?'可以先參考我幫您整理的以下兩個方案唷！':visible.length===1?'先提供我幫您整理的照護方案：':'這個家庭的照護需求需要先進一步確認唷。')];
 for(const [i,o] of visible.entries()){
  lines.push('',(visible.length>1?['① ','② '][i]||'':'') +o.title+'｜'+addonTimeLabel(o,extra)+(o.unit!==null?'・'+money(o.unit)+'／趟'+(extra.pending?'（已知費用初估）':''):''),'照護內容：'+o.detail);
  if(o.total!==null)lines.push('預估 '+trips+' 趟共 '+money(o.total));
 }
 if(visible.length)lines.push('',result.travelKnown?confirmedTravelNote(result):kmRaw?'這個距離需要再評估一下，確認後會提供含車程費用的完整報價唷。':'再麻煩您提供服務地址或所在區域，我會確認距離後，將車程費用一併納入報價唷！');
 if(result.travelKnown&&addonCareNote(extra))lines.push('',addonCareNote(extra));
 if(result.warnings.length)lines.push('',...result.warnings);
 lines.push('','以上是常態檔期的初步線上報價。實際照護時間、家中動線與照護流程等細節，我們會在免費家訪時再一起確認，讓照護安排更符合孩子們的需求。','如果詢問的日期落在特殊節慶或假期，也會再幫您確認該檔期的費用唷！🤍');
 result.message=lines.join('\n');return result;
}

export function legacyQuoteReference(c,d,service,minutes,r=defaultRates){
 const m=Number(minutes);
 if(!Number.isSafeInteger(m)||m<1||m>720)return null;
 const options=inquiryQuote({c,d,med:'no'},r).options;
 if(!options.length)return null;
 const same=options.find(o=>o.service===service);
 const nearest=[...options].sort((a,b)=>Math.abs(a.min-m)-Math.abs(b.min-m)||(same===a?-1:same===b?1:0)||a.min-b.min)[0];
 const basis=same||nearest;
 return {nearest,basis,estimate:Math.round(basis.fee*m/basis.min),hourly:Math.round(basis.fee*60/basis.min),sameService:!!same};
}
export function oldBookingText(f){
 const s=typeof f.importOriginal==='string'?f.importOriginal:'';
 const m=s.match(/【本次預約方案與日期時間】\s*([\s\S]*?)(?=\n【|$)/);
 return m?m[1].trim():'';
}
export function hasCurrentBooking(rs,today){return rs.some(s=>s.b>=today);}


// Temporary quote only; uses the same current fees and holiday intersections as formal booking quotes.
function baseQuickPeriodQuote(input,r=defaultRates){
 const result=inquiryQuote({...input,trips:''},r);
 if(result.error)return result;
 const periods=input.periods??[];
 const fail=message=>({...result,error:message,message:'',options:[]});
 if(!Array.isArray(periods)||periods.length>100)return fail('日期區間格式有誤。');
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 const selected=[];
 for(const p of periods){
  if(!p||typeof p!=='object')return fail('日期區間格式有誤。');
  const a=String(p.a??''),b=String(p.b??''),n=Number(p.n);
  if(!a&&!b)continue;
  if(!validDate(a)||!validDate(b||a)||a>(b||a))return fail('請確認開始與結束日期；單日可只填開始日期。');
  if(!Number.isSafeInteger(n)||n<1||n>4)return fail('每日出勤次數請選 1～4 趟。');
  selected.push({a,b:b||a,visits:Array.from({length:n},()=>({}))});
 }
 selected.sort((a,b)=>a.a.localeCompare(b.a));
 if(selected.some((p,i)=>i>0&&p.a<=selected[i-1].b))return fail('日期區間有重疊，請調整，避免重複計費。');
 const trips=selected.reduce((n,p)=>n+days(p.a,p.b)*p.visits.length,0);
 if(trips>10000)return fail('出勤總趟數超過試算範圍，請縮短日期區間。');
 result.periods=selected;result.trips=trips;result.holidays=[];result.holidayTotal=0;
 const mix=Number(input.c)>0&&Number(input.c)<=6&&Number(input.d)===0&&input.planMode==='mix';
 if(!trips)return mix?fail('混搭報價請先選擇照護日期與每日趟數。'):result;
 result.holidays=holidayRows(selected,r);
 const excluded=input.excludeHoliday===true;
 result.holidayTotal=excluded?0:result.holidays.reduce((n,h)=>n+h.total,0);
 result.excluded=excluded&&result.holidays.length>0;
 const short=s=>s.replace(/-/g,'/');
 const dates=selected.map(p=>(p.a===p.b?short(p.a):short(p.a)+'～'+short(p.b))+'（每日 '+p.visits.length+' 趟）');
 result.dateLabel=dates.join('、');
 const bands=[];const normalTrips=trips-result.holidays.reduce((n,h)=>n+h.n,0);
 if(normalTrips)bands.push({label:'常態',fee:0,n:normalTrips});
 for(const h of result.holidays)bands.push({label:h.name+'（'+h.spans.map(short).join('、')+'）',name:h.name,fee:excluded?0:h.fee,n:h.n});
 result.bands=bands;
 const uniform=bands.every(x=>x.fee===bands[0].fee);
 result.uniformSurcharge=uniform?bands[0].fee:null;
 if(mix){
  const raw=String(input.lifeTrips??'').trim(),n=Number(raw);
  if(!raw||!Number.isSafeInteger(n)||n<0||n>trips)return fail('請設定生活照顧趟數（0～'+trips+'），其餘自動分配為陪伴專案。');
  result.mixed=true;
  result.options=result.options.map(o=>({...o,selectedTrips:o.service==='生活照顧'?n:trips-n})).filter(o=>o.selectedTrips>0&&!o.reference);
 }
 for(const o of result.options){
  const n=o.selectedTrips??trips;
  o.baseTotal=o.reference?null:o.fee*n;
  o.normalTotal=o.reference||o.unit===null?null:o.unit*n;
  o.holidayTotal=o.reference||mix?null:result.holidayTotal;
  o.total=o.normalTotal===null||mix?null:o.normalTotal+result.holidayTotal;
 }
 if(mix){result.combinedBase=result.options.reduce((n,o)=>n+o.baseTotal,0);result.combinedTotal=result.travelKnown?result.options.reduce((n,o)=>n+o.normalTotal,0)+result.holidayTotal:null;}
 const visible=result.options.filter(o=>!o.reference);
 const kids=[Number(input.c)?Number(input.c)+' 位喵寶小朋友':'',Number(input.d)?Number(input.d)+' 位犬寶小朋友':''].filter(Boolean).join('、');
 const lines=['爸爸／媽媽您好呀～ 🐾','目前依家中 '+kids+'的照護需求，幫您整理這次的初步報價唷！','','照護日期：'+result.dateLabel,'共 '+trips+' 趟到府照護。'];
 const pending=result.addons.pending?'（已知費用初估）':'';
 for(const [i,o] of visible.entries()){
  const n=o.selectedTrips??trips;
  lines.push('',(visible.length>1?['① ','② '][i]||'':'')+o.title+'｜'+addonTimeLabel(o,result.addons)+(mix?'・'+n+' 趟':''),'照護內容：'+o.detail);
  if(o.unit===null)continue;
  if(uniform){
   const fee=result.uniformSurcharge,unit=o.unit+fee;
   lines.push('每趟 '+money(o.unit)+(fee?'（常態費用）＋ '+money(fee)+'（'+[...new Set(bands.map(b=>b.name).filter(Boolean))].join('、')+'加成）＝ '+money(unit)+'／趟':result.travel>0?'（含車程費用）':'')+pending);
   if(mix)lines.push('方案小計：'+money(unit)+' × '+n+' 趟 = '+money(unit*n));
   else lines.push('本期 '+n+' 趟合計：'+money(unit)+' × '+n+' = '+money(o.total));
  }else{
   lines.push('常態單趟 '+money(o.unit)+pending);
   for(const band of bands){
    const unit=o.unit+band.fee;
    lines.push(band.label+'：'+money(o.unit)+(band.fee?' ＋ '+money(band.fee)+' ＝ '+money(unit):'')+'／趟'+(!mix?' × '+band.n+' 趟 = '+money(unit*band.n):''));
   }
   if(mix)lines.push('方案常態費用小計：'+money(o.unit)+' × '+n+' 趟 = '+money(o.normalTotal));
   else lines.push('本期 '+n+' 趟合計：'+money(o.total));
  }
 }
 if(visible.length){
  if(result.travelKnown){
   if(mix){
    if(!uniform){lines.push('','本期檔期加成（依全部出勤日期計算）：');for(const h of result.holidays)lines.push(h.name+'（'+h.spans.map(short).join('、')+'）：'+h.n+' 趟 × '+money(excluded?0:h.fee)+' = '+money(excluded?0:h.total));}
    lines.push('','本次 '+trips+' 趟'+(result.addons.pending?'已知費用初估':'照護費用合計')+'：'+money(result.combinedTotal));
    if(visible.length>1)lines.push('兩種方案的實際日期可後續再安排。');
   }
   if(result.excluded)lines.push('本次不另收特殊檔期加成。');
   lines.push('',confirmedTravelNote(result));
   if(addonCareNote(result.addons))lines.push('',addonCareNote(result.addons));
   if(!mix&&visible.length>1&&Number(input.c)>0&&Number(input.d)===0)lines.push('','🌟 兩種方案也可以穿插搭配，依照孩子們的需求彈性安排唷！');
  }else{lines.push('','目前已依您提供的日期核算出勤趟數'+(result.holidays.length?'及適用的特殊檔期':'')+'，'+(String(input.km??'').trim()?'這個距離需另行評估':'再麻煩您提供服務地址或所在區域')+'，待車程費用確認後，再提供'+(result.addons.pending?'已知項目試算':'完整金額')+'唷！');}
 }else lines.push('','此需求需先個別確認，暫不提供標準總額。');
 if(result.warnings.length)lines.push('',...result.warnings);
 lines.push('','以上為依目前日期及照護安排的初步報價，實際照護細節、時間及是否能承接，會在確認需求與免費家訪後再一起定案唷！🤍');
 result.message=lines.join('\n');
 return result;
}


// Rabbit price and work are added once for the actual dates, independently of cat-plan assignment.
export function quickPeriodQuote(input,r=defaultRates){
 const q=baseQuickPeriodQuote(input,r);
 if(q.error)return q;
 const rabbit=rabbitSchedule(input.rabbit,q.periods||[]);
 if(rabbit.error)return {...q,error:rabbit.error,message:'',options:[]};
 if(!rabbit.active)return q;
 q.rabbit=rabbit;
 if(Number(input.c)<1){q.error='兔寶目前僅限貓咪家庭加購，獨立兔寶／犬兔家庭需個別評估。';q.message='';q.options=[];return q;}
 if(rabbit.pending){q.message='';q.warnings.push(rabbit.reason);return q;}
 // Do not treat a partial generic add-on quote as a confirmed combined quote.
 const visible=q.options.filter(o=>!o.reference);
 if(!visible.length){q.message='';return q;}
 const kids=[Number(input.c)?Number(input.c)+' 位喵寶小朋友':'',Number(input.d)?Number(input.d)+' 位犬寶小朋友':'',rabbit.count+' 位兔寶小朋友'].filter(Boolean).join('、');
 const lines=['爸爸／媽媽您好呀～ 🐾','依照家中 '+kids+' 的照護需求及兔寶選擇的照護方式，幫您整理這次的初步報價唷！','','照護日期：'+q.dateLabel,'共 '+q.trips+' 趟到府照護。','',...rabbitSummaryLines(rabbit,q.travelKnown)];
 const pending=q.addons.pending?'（已知費用初估）':'';
 for(const [i,o] of visible.entries()){
  const n=o.selectedTrips??q.trips;
  const base=o.normalTotal;
  o.rabbitBaseTotal=o.baseTotal;
  o.rabbitNormalTotal=o.normalTotal;
  o.rabbitVariants=[...(rabbit.basicN?[{...rabbit.basic,n:rabbit.basicN,min:o.min+rabbit.basic.minutes,unit:o.unit===null?null:o.unit+rabbit.basic.fee}]:[]),...(rabbit.deepN?[{...rabbit.deep,n:rabbit.deepN,min:o.min+rabbit.deep.minutes,unit:o.unit===null?null:o.unit+rabbit.deep.fee}]:[])];
  if(!q.mixed){o.baseTotal+=rabbit.total;if(o.total!==null)o.total+=rabbit.total; o.rabbitMinutesTotal=o.min*n+rabbit.minutes;}
  lines.push('',(visible.length>1?['① ','② '][i]||'':'')+o.title+'｜原方案 '+addonTimeLabel(o,q.addons)+(q.mixed?'・'+n+' 趟':''),'照護內容：'+o.detail);
  for(const v of o.rabbitVariants)lines.push('搭配'+v.title+'：合計 '+v.min+' 分鐘'+(v.unit!==null?'、常態 '+money(v.unit)+'／趟':''));
  if(o.unit!==null){lines.push('喵／犬寶原方案（含車程及已選其他加購） '+money(o.unit)+' × '+n+' 趟 = '+money(base)+pending);if(!q.mixed){if(q.holidayTotal)lines.push('本期特殊檔期加成 '+money(q.holidayTotal));lines.push('貓兔照護費用合計 '+money(o.total)+pending);}}
  if(!q.mixed)lines.push('本期照護時間合計 '+o.rabbitMinutesTotal+' 分鐘');
 }
 if(q.mixed){q.combinedBase+=rabbit.total;if(q.combinedTotal!==null)q.combinedTotal+=rabbit.total;q.combinedMinutes=visible.reduce((n,o)=>n+o.min*o.selectedTrips,0)+rabbit.minutes;if(q.travelKnown){if(q.holidayTotal)lines.push('','本期特殊檔期加成 '+money(q.holidayTotal));lines.push('','本期貓兔照護費用合計 '+money(q.combinedTotal)+pending);}lines.push('本期照護時間合計 '+q.combinedMinutes+' 分鐘','生活照顧／陪伴專案按趟次分配；實際搭配日期再確認，兔寶清整日期不受影響。');}
 if(q.travelKnown){lines.push('',q.travel===0?'本次已確認不另收車程費用。':'以上已含車程費用。');if(q.excluded)lines.push('本次不另收特殊檔期加成。');}
 else lines.push('','再確認服務地址及車程費用後，會提供完整金額唷！');
 if(q.warnings.length)lines.push('',...q.warnings);
 lines.push('','以上為初步報價，實際設備、清整內容與照護時間會在免費家訪時再一起確認唷！🤍');
 if(q.addons.pending){q.message='';q.warnings.push('其他加購工時或費用未確認，先補齊再產生完整貓兔報價。');}else q.message=lines.join('\n');return q;
}

// Payment request is a separate, explicit selection from the temporary comparison quote.
export function collectionBankValid(bank,account){
 return /^\d{3}[^\r\n]{1,60}$/.test(String(bank||'').trim())&&/^\d{5,20}$/.test(String(account||'').trim());
}
function collectionDates(periods,includeYear=new Set(periods.flatMap(p=>[p.a.slice(0,4),p.b.slice(0,4)])).size>1){
 const short=d=>(includeYear?d.slice(0,4)+'/':'')+Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
 return periods.map(p=>p.a===p.b?short(p.a):short(p.a)+'～'+short(p.b)).join('、');
}
export function collectionMessage(q,{service='',bank='',account='',recipient='媽媽',confirmedMedical=false}={}){
 const fail=error=>({error,message:'',total:null,ready:false});
 if(!q||q.error)return fail(q?.error||'請先完成費用試算。');
 if(!q.trips||!q.periods?.length)return fail('請先選照護日期及每日趟數。');
 if(!q.travelKnown)return fail('請先確認單程公里（無車程費用也需填寫已確認的距離）。');
 if(q.addons?.pending||q.rabbit?.pending)return fail('加購工時或費用未確認，不能產生收款訊息。');
 if(q.warnings?.some(t=>t.includes('有醫囑／餵藥需求'))&&!confirmedMedical)return fail('請先確認醫囑照護及最終費用。');
 const available=q.options.filter(o=>!o.reference&&o.unit!==null);
 const opts=q.mixed?available:available.length===1?available:available.filter(o=>o.service===service);
 if(!opts.length)return fail('請先選定要收款的方案，不可將比較方案一起收款。');
 const $=n=>'$'+n.toLocaleString('en-US'),calc=(unit,n)=>$(unit)+' * '+n+' = '+$(unit*n);
 const who=['媽媽','爸爸'].includes(recipient)?recipient:'媽媽';
 const lines=['這邊一起幫'+who+'整理費用部分',''];
 const dateText=collectionDates(q.periods),sameDaily=q.periods.every(p=>p.visits.length===q.periods[0].visits.length);
 const daily=q.periods[0].visits.length;
 const allSingle=q.periods.every(p=>p.a===p.b);
 const dateLabel=dateText+(sameDaily?(allSingle?(q.periods.length>1?'各':''):'每日')+(daily===1?'一次':daily+'次'):'');
 const showBands=q.uniformSurcharge===null;
 let total=0,lineCount=0;
 if(q.mixed||!sameDaily)lines.push('照護日期：'+(sameDaily?dateLabel:q.periods.map(p=>collectionDates([p],new Set(q.periods.flatMap(x=>[x.a.slice(0,4),x.b.slice(0,4)])).size>1)+'（每日'+p.visits.length+'次）').join('、')),'');
 for(const o of opts){
  const n=o.selectedTrips??q.trips;
  const title=o.min+'分鐘'+o.title;
  if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(o.unit)||o.unit<0)return fail('費用或趟數有誤。');
  lines.push((!q.mixed&&sameDaily?dateLabel+' '+title:title+'（'+n+'趟）'));
  if(showBands&&!q.mixed){for(const band of q.bands){const unit=o.unit+band.fee;lines.push(band.label+'：'+calc(unit,band.n));total+=unit*band.n;lineCount++;}}
  else{const unit=o.unit+(q.uniformSurcharge??0);lines.push(calc(unit,n));total+=unit*n;lineCount++;}
  lines.push('');
 }
 if(q.mixed&&showBands&&q.holidayTotal>0){
  for(const h of q.holidays){if(q.excluded)continue;lines.push(h.name+'加成：'+calc(h.fee,h.n));total+=h.fee*h.n;lineCount++;}
  lines.push('');
 }
 if(q.rabbit?.active){lines.push(...rabbitSummaryLines(q.rabbit,true),'');total+=q.rabbit.total;lineCount++;}
 const expected=q.mixed?q.combinedTotal:opts[0].total;
 if(!Number.isSafeInteger(total)||total!==expected)return fail('收款合計與試算不一致，請重新核對。');
 if(lineCount>1)lines.push('本次合計 '+$(total),'');
 const ready=collectionBankValid(bank,account);
 if(ready)lines.push('再麻煩'+who+'於服務前幫我完成款項至',bank.trim(),account.trim(),'','謝謝泥');
 return {error:ready?'':'請先在本機設定收款帳號。',message:lines.join('\n').trim(),total,ready};
}

// A collection cycle is a consecutive run of booked dates, regardless of plan mix.
// Keep exact segment indices for editing, never infer missing dates from an archive.
export function collectionCycles(rs){
 const result=[];
 for(const {s,i} of rs.map((s,i)=>({s,i})).sort((x,y)=>x.s.a.localeCompare(y.s.a))){
  if(!Number.isFinite(Date.parse(s.a))||!Number.isFinite(Date.parse(s.b))||s.a>s.b)throw Error('預約日期無效');
  const previous=result.at(-1);
  if(previous&&s.a<=previous.b)throw Error('預約日期重疊，請先核對');
  if(previous&&Date.parse(s.a)-Date.parse(previous.b)===86400000){previous.b=s.b;previous.indices.push(i);previous.segments.push(s);}
  else result.push({a:s.a,b:s.b,indices:[i],segments:[s]});
 }
 return result;
}
export function cycleFamily(f,cycle){return {...f,booking:{...f.booking,segments:cycle.segments.map(s=>JSON.stringify(s))}};}
export function cycleQuotes(f){return (Array.isArray(f.booking.cycleQuotes)?f.booking.cycleQuotes:[]).flatMap(s=>{try{const q=JSON.parse(s);return q&&typeof q.key==='string'&&typeof q.date==='string'&&Array.isArray(q.rows)&&Array.isArray(q.holidays)&&Number.isSafeInteger(q.total)?[q]:[];}catch{return [];}});}
// Only use a confirmed quote if the exact rows, quantities, and totals reconcile.
function allocatedQuote(q,whole,selected){
 const fail=()=>null;
 if(!q||!Array.isArray(q.rows)||!Array.isArray(q.holidays)||!Number.isSafeInteger(q.travel)||q.travel<0||!validQuoteAdjustment(q))return fail();
 if(q.travelWaived===true&&(q.travel!==0||!Number.isSafeInteger(q.originalTravel)||q.originalTravel<0||typeof q.showTravelWaiver!=='boolean'))return fail();
 const counts=rs=>{const m=new Map();for(const s of rs)for(const v of s.visits){const k=v.service+'|'+v.minutes;m.set(k,(m.get(k)||0)+days(s.a,s.b));}return m;};
 const all=counts(whole),part=counts(selected);if(all.size!==q.rows.length||new Set(q.rows.map(x=>x.k)).size!==all.size||q.rows.some(x=>!all.has(x.k)||x.n!==all.get(x.k)||!Number.isSafeInteger(x.unit)||!Number.isSafeInteger(x.fee)||x.fee<0||x.unit!==x.fee+q.travel))return fail();
 if(q.holidays.some(h=>!Number.isSafeInteger(h.fee)||h.fee<0||!Number.isSafeInteger(h.n)||h.total!==h.n*h.fee||typeof h.a!=='string'||typeof h.b!=='string'))return fail();
 const hrows=rs=>holidayRows(rs,{holiday:q.holidays.map(h=>({...h,active:true}))});
 const reconstructed=hrows(whole);if(reconstructed.length!==q.holidays.length||reconstructed.some((h,i)=>h.n!==q.holidays[i].n))return fail();
 const subtotal=q.rows.reduce((n,x)=>n+x.unit*x.n,0),adjust=q.adjust??0;
 if(q.total!==subtotal+adjust+(q.exclude?0:q.holidays.reduce((n,h)=>n+h.total,0)))return fail();
 const isWhole=whole.length===selected.length&&JSON.stringify([...whole].sort((a,b)=>a.a.localeCompare(b.a)))===JSON.stringify([...selected].sort((a,b)=>a.a.localeCompare(b.a)));
 if(!isWhole&&adjust)return fail(); // never spread a period-wide discount or surcharge arbitrarily
 const rows=q.rows.filter(x=>part.has(x.k)).map(x=>({...x,n:part.get(x.k)}));if(rows.length!==part.size)return fail();
 const holidays=hrows(selected),total=rows.reduce((n,x)=>n+x.unit*x.n,0)+(isWhole?adjust:0)+(q.exclude?0:holidays.reduce((n,h)=>n+h.total,0));
 return Number.isSafeInteger(total)&&total>=0?{...q,rows,holidays,total,adjust:isWhole?adjust:0}:null;
}
export function confirmedCycleQuote(f,rs,cycle){
 const key=quoteKey(cycleFamily(f,cycle));
 const own=cycleQuotes(f).filter(q=>q.key===key).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const global=savedQuote(f);let original=null;
 if(global){try{const [raw,c,d]=JSON.parse(global.key);if(c===(f.groups.cat?.pets.length||0)&&d===(f.groups.dog?.pets.length||0)&&Array.isArray(raw)){const old=raw.map(x=>JSON.parse(x));const match=collectionCycles(old).find(x=>JSON.stringify(x.segments)===JSON.stringify(cycle.segments));if(match)original=old;}}catch{}}
 // Adding or deleting an unrelated cycle must not invalidate the unchanged confirmed cycle.
 // A changed plan/date or a whole-period adjustment cannot be inferred from the previous quote.
 if(own&&(!original||own.date>=global.date))return allocatedQuote(own,cycle.segments,cycle.segments);
 return original?allocatedQuote(global,original,cycle.segments):null;
}
export function confirmedCollectionMessage(q,cycle,{bank='',account='',recipient='媽媽'}={}){
 if(!q)return {ready:false,message:'',total:null,error:'尚未確認此週期報價，請先核對費用。'};
 const verified=allocatedQuote(q,cycle.segments,cycle.segments);
 if(!verified)return {ready:false,message:'',total:null,error:'報價資料與本期預約不一致，請重新確認。'};
 const who=recipient==='爸爸'?'爸爸':'媽媽',$=n=>'$'+n.toLocaleString('en-US'),calc=(u,n)=>$(u)+' * '+n+' = '+$(u*n);
 const lines=['這邊一起幫'+who+'整理費用部分','', '照護日期：'+collectionDates(cycle.segments,true),''];
 for(const x of q.rows)lines.push(displayQuoteLabel(x)+'（'+x.n+'趟）',calc(x.unit,x.n),'');
 if(!q.exclude)for(const h of q.holidays)lines.push(h.name+'加成（'+h.spans.map(x=>x.replace(/-/g,'/')).join('、')+'）：'+calc(h.fee,h.n));
 if(q.adjust&&!quotePriorCredit(q))lines.push(quoteAdjustmentText(q,{format:$}));
 const waiver=travelWaiverText(q,{format:$});if(waiver)lines.push(waiver);
 const credit=quotePriorCredit(q),settled=credit>0&&q.total===0;
 if(credit)lines.push('本次照護費用合計 '+$(quoteServiceTotal(q)),quoteAdjustmentText(q,{format:$}),'本次應收餘額 '+$(q.total),'');
 else lines.push('本次合計 '+$(q.total),'');
 const ready=settled||collectionBankValid(bank,account);
 if(settled)lines.push('本次已由前期款項全額折抵，無須另外匯款。','','謝謝泥');
 else if(ready)lines.push('再麻煩'+who+'於服務前幫我完成款項至',bank.trim(),account.trim(),'','謝謝泥');
 return {ready,message:lines.join('\n').trim(),total:q.total,error:ready?'':'請先在本機設定收款帳號。'};
}

// Historical review is derived from existing confirmed quotes, never from current rates
// or LINE/source reservations. It does not write, migrate, or delete bookings.
const cycleIdentity=c=>JSON.stringify(c.segments);
const cycleTrips=c=>c.segments.reduce((n,s)=>n+days(s.a,s.b)*s.visits.length,0);
const cycleServiceSpans=c=>c.segments.map(s=>({a:s.a,b:s.b,trips:s.visits.length}));
export function historicalBookingReview(f,rs,today){
 return bookingQuoteReview(f,rs,c=>c.b<today);
}
// A separate service-date view can resolve prices for open cycles without
// changing the historical recognition cutoff or persisting any new state.
function bookingQuoteReview(f,rs,eligible){
 const cycles=collectionCycles(rs),past=cycles.filter(eligible),status=new Map(),entries=[],pending=[];
 if(!past.length)return {cycles,status,entries,pending};
 const b=f.booking||{},candidates=[];
 for(const raw of [...(Array.isArray(b.quoteHistory)?b.quoteHistory:[]),b.quote,...(Array.isArray(b.cycleQuotes)?b.cycleQuotes:[])]){
  try{
   const q=JSON.parse(raw),[segments]=JSON.parse(q.key);
   if(!Array.isArray(segments)||!segments.length||typeof q.date!=='string'||!Number.isFinite(Date.parse(q.date)))continue;
   const whole=segments.map(s=>JSON.parse(s)),original=collectionCycles(whole);
   if(!allocatedQuote(q,whole,whole))continue;
   candidates.push({q,whole,original,keys:new Set(original.map(cycleIdentity)),order:candidates.length});
  }catch{}
 }
 candidates.sort((a,b)=>Date.parse(b.q.date)-Date.parse(a.q.date)||b.order-a.order);
 const selected=new Map(cycles.map(c=>[cycleIdentity(c),candidates.find(x=>x.keys.has(cycleIdentity(c)))]));
 const byKey=new Map(cycles.map(c=>[cycleIdentity(c),c]));
 function add(group,q){
  const e={a:group[0].a,b:group.at(-1).b,total:quoteServiceTotal(q),trips:group.reduce((n,c)=>n+cycleTrips(c),0),cycles:group.length,quote:q,periods:group.map(c=>({a:c.a,b:c.b})),serviceSpans:group.flatMap(cycleServiceSpans)};
  entries.push(e);for(const c of group)status.set(cycleIdentity(c),{entry:e,quote:group.length===1?q:null});
 }
 for(const c of past){
  const key=cycleIdentity(c);if(status.has(key))continue;
  const candidate=selected.get(key);
  if(candidate){
   const q=allocatedQuote(candidate.q,candidate.whole,c.segments);
   if(q){add([c],q);continue;}
   // An indivisible whole-booking discount/add-on is recognized once, only when
   // every original cycle survives unchanged, has ended, and uses the same quote.
   const group=candidate.original.map(x=>byKey.get(cycleIdentity(x)));
   if(group.length>1&&group.every(x=>x&&eligible(x)&&selected.get(cycleIdentity(x))===candidate&&!status.has(cycleIdentity(x)))){add(group,candidate.q);continue;}
  }
  const reason=candidate?'合併報價尚無法分配，請核對本期金額':'尚無相符的確認報價';
  pending.push({a:c.a,b:c.b,trips:cycleTrips(c),reason,serviceSpans:cycleServiceSpans(c)});status.set(key,{reason});
 }
 return {cycles,status,entries,pending};
}
export function historicalCycleStatus(review,cycle){return review.status.get(cycleIdentity(cycle))||null;}
export function previousYearDate(iso){
 const [y,m,d]=iso.split('-').map(Number),year=y-1,last=new Date(Date.UTC(year,m,0)).getUTCDate();
 return String(year).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(Math.min(d,last)).padStart(2,'0');
}
// Monthly visits use exact service dates, not the income recognition date.
 // Only ended, deduplicated formal/historical records feed this view, including unpriced records.
export function incomeMonthBounds(month,today,fullMonth=false){
 if(!/^\d{4}-\d{2}$/.test(month)||!exactDate(month+'-01')||(!fullMonth&&month+'-01'>today))return null;
 const first=month+'-01',next=new Date(first+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
 const last=new Date(next.getTime()-86400000).toISOString().slice(0,10);
 return {a:first,b:fullMonth||last<today?last:today};
}
function monthlyServiceReview(entries,pending,from,to){
 const months=new Map(),monthFor=date=>{const key=date.slice(0,7);if(!months.has(key))months.set(key,{date:key,total:0,families:new Set(),trips:0,pendingTrips:0});return months.get(key);};
 // Long custom ranges omit entirely empty months to avoid a huge table.
 if(days(from,to)<=732)for(let t=new Date(from.slice(0,7)+'-01T00:00:00Z');t.toISOString().slice(0,10)<=to;t.setUTCMonth(t.getUTCMonth()+1))monthFor(t.toISOString().slice(0,10));
 for(const e of entries)if(e.b>=from&&e.b<=to)monthFor(e.b).total+=e.total;
 for(const [list,unpriced] of [[entries,false],[pending,true]])for(const e of list)for(const span of e.serviceSpans||[]){
  const a=span.a>from?span.a:from,b=span.b<to?span.b:to;if(a>b)continue;
  for(let t=new Date(a.slice(0,7)+'-01T00:00:00Z');t.toISOString().slice(0,10)<=b;t.setUTCMonth(t.getUTCMonth()+1)){
   const first=t.toISOString().slice(0,10),next=new Date(t);next.setUTCMonth(next.getUTCMonth()+1);
   const last=new Date(next.getTime()-86400000).toISOString().slice(0,10);
   const n=days(a>first?a:first,b<last?b:last)*span.trips;
   if(n){const m=monthFor(first);m.families.add(e.id);m.trips+=n;if(unpriced)m.pendingTrips+=n;}
  }
 }
 return [...months.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(m=>({...m,families:m.families.size}));
}
export function revenueReview(families,from,to,today){
 const entries=[],pending=[],issues=[];
 for(const {id,f,rs} of families){
  const name=f.name?.trim()||'未命名家庭',meta={id,name,archived:!!f.archived};
  try{
   const h=historicalBookingReview(f,rs,today),supplemented=new Set();
   for(const e of h.entries)entries.push({...e,...meta});
   for(const item of pastIncomeRecords(f)){
    const d=pastIncomeDecision(f,rs,item,today,h),e=pastIncomeEntry(item);
    if(!d.ok){if(d.reason!=='已有確認正式報價，避免重複計入')issues.push({...meta,reason:e.a+'～'+e.b+'：'+d.reason});continue;}
    if(item.total===null){if(!d.cycles.length)pending.push({...e,...meta,reason:'歷史金額待補'});continue;}
    for(const c of d.cycles)supplemented.add(c.a+'|'+c.b);
    entries.push({...e,...meta});
   }
   for(const e of h.pending)if(!supplemented.has(e.a+'|'+e.b))pending.push({...e,...meta});
   if(Array.isArray(f.booking?.segments)&&f.booking.segments.length!==rs.length)issues.push({...meta,reason:'部分預約資料格式異常'});
  }
  catch{issues.push({...meta,reason:'預約日期或資料需核對'});}
 }
 const range=(a,b)=>entries.filter(e=>e.b>=a&&e.b<=b),current=range(from,to),prior=range(previousYearDate(from),previousYearDate(to));
 const sum=es=>es.reduce((n,x)=>n+x.total,0),ranks=new Map();
 for(const e of current){const r=ranks.get(e.id)||{id:e.id,name:e.name,archived:e.archived,total:0,trips:0,cycles:0,last:'',entries:[]};r.total+=e.total;r.trips+=e.trips;r.cycles+=e.cycles;if(e.b>r.last)r.last=e.b;r.entries.push(e);ranks.set(e.id,r);}
 const ranking=[...ranks.values()].sort((a,b)=>b.total-a.total||b.last.localeCompare(a.last)||a.name.localeCompare(b.name,'zh-Hant'));
 const dayCount=days(from,to),bucket=e=>dayCount<=31?e.b.slice(0,8)+String(Math.floor((Number(e.b.slice(8))-1)/7)*7+1).padStart(2,'0'):dayCount<=732?e.b.slice(0,7):e.b.slice(0,4);
 const bins=new Map();for(const e of current){const k=bucket(e);bins.set(k,(bins.get(k)||0)+e.total);}
 // Include empty time buckets, but bound the visual to at most ~24 months or years.
 if(dayCount<=31){for(let t=Date.parse(from);t<=Date.parse(to);t+=86400000){const k=bucket({b:new Date(t).toISOString().slice(0,10)});if(!bins.has(k))bins.set(k,0);}}
 else if(dayCount<=732){for(let t=new Date(from.slice(0,7)+'-01T00:00:00Z');t.toISOString().slice(0,10)<=to;t.setUTCMonth(t.getUTCMonth()+1)){const k=t.toISOString().slice(0,7);if(!bins.has(k))bins.set(k,0);}}
 return {current,prior,total:sum(current),priorTotal:sum(prior),trips:current.reduce((n,e)=>n+e.trips,0),cycles:current.reduce((n,e)=>n+e.cycles,0),ranking,pending:pending.filter(e=>e.b>=from&&e.b<=to),issues,monthly:monthlyServiceReview(entries,pending,from,to),bins:[...bins].sort(([a],[b])=>a.localeCompare(b)).map(([date,total])=>({date,total}))};
}

// Service-date revenue: confirmed booking prices, not receipts or attendance.
// Whole-quote adjustments are apportioned by gross charged value, with an
// integer cumulative rounding rule so all days add back to the confirmed total.
// Historical totals with no unit prices use trip-count allocation, labeled estimated.
const dayBefore=date=>new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
function eachServiceDate(a,b,from,to,fn){
 const start=a>from?a:from,end=b<to?b:to;
 for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000)fn(new Date(t).toISOString().slice(0,10));
}
function apportioned(total,before,through,weight){
 if(![total,before,through,weight].every(Number.isSafeInteger)||total<0||before<0||through<before||weight<through||weight<=0)return null;
 const w=BigInt(weight),round=n=>Number((2n*BigInt(total)*BigInt(n)+w)/(2n*w));
 return round(through)-round(before);
}
function dailyQuoteAmount(entry,segments,date){
 const q=entry.quote,units=new Map(q.rows.map(r=>[r.k,r.unit]));
 const grossUntil=limit=>segments.reduce((sum,s)=>{
  if(s.a>limit)return sum;
  const end=s.b<limit?s.b:limit;
  const unitsTotal=s.visits.reduce((n,v)=>n+units.get(v.service+'|'+v.minutes),0);
  let gross=unitsTotal*days(s.a,end);
  if(!q.exclude)for(const h of q.holidays){
   const a=s.a>h.a?s.a:h.a,b=end<h.b?end:h.b;
   if(a<=b)gross+=days(a,b)*s.visits.length*h.fee;
  }
  return sum+gross;
 },0);
 const tripsUntil=limit=>segments.reduce((sum,s)=>sum+(s.a>limit?0:days(s.a,s.b<limit?s.b:limit)*s.visits.length),0);
 const prev=dayBefore(date),base=q.total-(q.adjust??0),before=grossUntil(prev),through=grossUntil(date);
 if(![base,before,through].every(Number.isSafeInteger)||base<0||before<0||through<before||through>base)return {amount:null,estimated:false,reason:'報價分配需核對'};
 if(!q.adjust||quotePriorCredit(q))return {amount:through-before,estimated:false,reason:''};
 const weight=base||entry.trips,a=base?before:tripsUntil(prev),b=base?through:tripsUntil(date);
 const amount=apportioned(q.total,a,b,weight);
 return {amount,estimated:amount!==null&&!(a===0&&b===weight)&&q.total!==0,reason:amount===null?'報價分配需核對':''};
}
function serviceAggregate(rows){
 const known=rows.filter(r=>r.amount!==null),pending=rows.filter(r=>r.amount===null),estimated=known.filter(r=>r.estimated);
 return {total:known.reduce((n,r)=>n+r.amount,0),knownEntries:known.length,estimatedAmount:estimated.reduce((n,r)=>n+r.amount,0),estimatedEntries:estimated.length,families:new Set(rows.map(r=>r.id)).size,trips:rows.reduce((n,r)=>n+(r.trips??0),0),pendingTrips:pending.reduce((n,r)=>n+(r.trips??0),0),pendingEntries:pending.length,unknownTrips:rows.filter(r=>r.trips===null).length,overlaps:rows.filter(r=>r.overlap).length};
}
export function serviceRevenueReview(families,from,to,today){
 if(!exactDate(from)||!exactDate(to)||!exactDate(today)||from>to)throw Error('服務日期區間無效');
 const rows=[],issues=[];
 for(const {id,f,rs,recorded=[]} of families){
  const name=f.name?.trim()||'未命名家庭',meta={id,name,archived:!!f.archived},byDay=new Map();
  const put=(date,row)=>byDay.set(date,{...meta,date,...row});
  const issue=reason=>issues.push({...meta,reason});
  const inRange=d=>d>=from&&d<=to;
  try{
   if(rs.some(s=>!exactDate(s.a)||!exactDate(s.b))||(Array.isArray(f.booking?.segments)&&f.booking.segments.length!==rs.length))throw Error('部分正式預約格式需核對');
   // Resolve open and closed quotes using the same exact-cycle and latest-quote
   // checks as the existing period recognition logic.
   const h=bookingQuoteReview(f,rs,()=>true),groupSegments=new Map();
   for(const cycle of h.cycles){
    const e=historicalCycleStatus(h,cycle)?.entry;
    if(e){if(!groupSegments.has(e))groupSegments.set(e,[]);groupSegments.get(e).push(...cycle.segments);}
   }
   for(const c of h.cycles){
    const status=historicalCycleStatus(h,c),entry=status?.entry;
    for(const s of c.segments)eachServiceDate(s.a,s.b,from,to,date=>{
     const value=entry?dailyQuoteAmount(entry,groupSegments.get(entry),date):{amount:null,estimated:false,reason:status?.reason||'尚無相符的確認報價'};
     put(date,{trips:s.visits.length,source:'formal',...value});
    });
   }
   for(const item of pastIncomeRecords(f)){
    if(!item.days.some(d=>inRange(d.date)))continue;
    const d=pastIncomeDecision(f,rs,item,today,h);
    if(!d.ok){if(d.reason!=='已有確認正式報價，避免重複計入')issue(d.reason);continue;}
    const weight=historyTrips(item);let before=0;
    for(const day of item.days){
     const through=before+day.trips;
     if(inRange(day.date)){
      const existing=byDay.get(day.date);
      if(!existing||existing.amount===null&&item.total!==null){
       const amount=item.total===null?null:apportioned(item.total,before,through,weight);
       put(day.date,{trips:day.trips,amount,estimated:amount!==null&&item.total!==0&&item.days.length>1,reason:amount===null?'歷史金額待補':'',source:'history'});
      }
     }
     before=through;
    }
   }
  }catch(e){issue(e.message||'預約日期或資料需核對');}
  // Confirmed but not yet adopted LINE/manual reservations are visible as
  // unpriced work. Adopted records already live in formal segments.
  const extra=new Map();
  for(const r of recorded.filter(r=>r.state==='confirmed'))for(const d of r.days||[])if(inRange(d.date)){
   if(!extra.has(d.date))extra.set(d.date,[]);extra.get(d.date).push(d);
  }
  for(const [date,items] of extra){
   const existing=byDay.get(date);
   if(existing){existing.overlap=true;continue;}
   const ambiguous=items.length!==1;
   put(date,{trips:!ambiguous&&Array.isArray(items[0].visits)?items[0].visits.length:null,amount:null,estimated:false,reason:ambiguous?'重疊預約待核對':'已記錄預約，待確認正式報價',source:'recorded',overlap:ambiguous});
  }
  rows.push(...byDay.values());
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'zh-Hant')||String(a.id).localeCompare(String(b.id)));
 const dailyMap=new Map(),monthlyMap=new Map();
 for(const row of rows){
  const month=row.date.slice(0,7);
  if(!dailyMap.has(row.date))dailyMap.set(row.date,[]);
  if(!monthlyMap.has(month))monthlyMap.set(month,[]);
  dailyMap.get(row.date).push(row);monthlyMap.get(month).push(row);
 }
 if(days(from,to)<=31)eachServiceDate(from,to,from,to,date=>{if(!dailyMap.has(date))dailyMap.set(date,[]);});
 if(days(from,to)<=732)for(let t=new Date(from.slice(0,7)+'-01T00:00:00Z');t.toISOString().slice(0,10)<=to;t.setUTCMonth(t.getUTCMonth()+1)){const month=t.toISOString().slice(0,7);if(!monthlyMap.has(month))monthlyMap.set(month,[]);}
 const group=map=>[...map].sort(([a],[b])=>a.localeCompare(b)).map(([date,list])=>({date,...serviceAggregate(list),future:serviceAggregate(list.filter(r=>r.date>today))}));
 return {...serviceAggregate(rows),elapsed:serviceAggregate(rows.filter(r=>r.date<=today)),future:serviceAggregate(rows.filter(r=>r.date>today)),rows,days:group(dailyMap),monthly:group(monthlyMap),issues};
}

// Past-income records deliberately omit arrival times, plans and current rates.
// Exact date/count rows are retained even when the historical total is unknown.
const exactDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
export function validPastIncome(x){
 return !!x&&typeof x.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(x.id)&&Array.isArray(x.days)&&x.days.length>=1&&x.days.length<=366&&x.days.every((d,i)=>d&&exactDate(d.date)&&(!i||x.days[i-1].date<d.date)&&Number.isSafeInteger(d.trips)&&d.trips>=1&&d.trips<=20)&&(x.total===null||Number.isSafeInteger(x.total)&&x.total>=0)&&typeof x.source==='string'&&x.source.length<=1000&&typeof x.note==='string'&&x.note.length<=1000;
}
export function pastIncomeRecords(f){return (Array.isArray(f.pastIncome)?f.pastIncome:[]).filter(validPastIncome);}
const historyTrips=x=>x.days.reduce((n,d)=>n+d.trips,0);
export function pastIncomeDecision(f,rs,item,today,review=null){
 const fail=reason=>({ok:false,reason,cycles:[]});
 if(!validPastIncome(item))return fail('日期、趟次或金額格式有誤');
 if(item.days.at(-1).date>=today)return fail('只可補登已結束的歷史日期');
 if(pastIncomeRecords(f).some(x=>x.id!==item.id&&validPastIncome(x)&&x.days.some(d=>item.days.some(e=>e.date===d.date))))return fail('與另一筆歷史收入日期重疊');
 if(Array.isArray(f.booking?.segments)&&f.booking.segments.length!==rs.length)return fail('既有正式預約資料需核對');
 let h;try{h=review||historicalBookingReview(f,rs,today);}catch{return fail('既有正式預約日期需核對');}
 const touched=h.cycles.filter(c=>item.days.some(d=>d.date>=c.a&&d.date<=c.b));
 if(!touched.length)return {ok:true,reason:'',cycles:[]};
 // An exact complete unpriced formal cycle can be supplemented; never mix
 // a partial overlapping historical record with any confirmed formal quote.
 const all=new Map();
 for(const c of touched)for(const s of c.segments)for(let t=Date.parse(s.a);t<=Date.parse(s.b);t+=86400000)all.set(new Date(t).toISOString().slice(0,10),s.visits.length);
 if(all.size!==item.days.length||item.days.some(d=>all.get(d.date)!==d.trips))return fail('與正式預約部分重疊或趟次不同，請先核對');
 if(touched.some(c=>historicalCycleStatus(h,c)?.entry))return fail('已有確認正式報價，避免重複計入');
 return {ok:true,reason:'',cycles:touched};
}
export function savePastIncome(f,rs,item,today){
 const d=pastIncomeDecision(f,rs,item,today);if(!d.ok)throw Error(d.reason);
 const old=Array.isArray(f.pastIncome)?f.pastIncome:[];
 if(old.length>=1000&&!old.some(x=>x.id===item.id))throw Error('歷史紀錄達上限');
 f.pastIncome=[...old.filter(x=>x.id!==item.id),structuredClone(item)];return d;
}
export function pastIncomeEntry(x){
 const periods=[];for(const d of x.days){const prev=periods.at(-1);if(prev&&Date.parse(d.date)-Date.parse(prev.b)===86400000)prev.b=d.date;else periods.push({a:d.date,b:d.date});}
 return {a:x.days[0].date,b:x.days.at(-1).date,total:x.total,trips:historyTrips(x),cycles:1,periods,history:true,historyId:x.id,source:x.source,serviceSpans:x.days.map(d=>({a:d.date,b:d.date,trips:d.trips}))};
}
export function planPastIncomeImport(packet,families,today){
 if(packet?.format!=='lili-past-income'||packet.version!==1||!Array.isArray(packet.families)||packet.families.length>200)throw Error('不是歷史收入增量匯入檔');
 const out=[],seen=new Set();
 for(const p of packet.families){
  if(typeof p.id!=='string'||seen.has(p.id)||!Array.isArray(p.entries)||p.entries.length>1000)throw Error('家庭重複或資料格式有誤');seen.add(p.id);
  const target=families.find(x=>x.id===p.id),ids=new Set();
  const copy=target?structuredClone(target.f):null;
  for(const item of p.entries){
   if(!validPastIncome(item)||ids.has(item.id))throw Error('歷史紀錄格式不正確或重複');ids.add(item.id);
   const row={familyId:p.id,name:target?.f.name||p.name||'無對應家庭',item,eligible:false,reason:''};
   if(!target)row.reason='找不到對應家庭';
   else if(pastIncomeRecords(copy).some(x=>x.id===item.id))row.reason='已匯入，不重複';
   else {const d=pastIncomeDecision(copy,target.rs,item,today);if(d.ok){savePastIncome(copy,target.rs,item,today);row.eligible=true;}else row.reason=d.reason;}
   out.push(row);
  }
 }
 return out;
}
