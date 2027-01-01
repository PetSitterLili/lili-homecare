import {quoteLines,overtimeText,readRates,defaultRates,money} from './quote.mjs?v=2.0.1126.153';
import {withoutLegacyLabel,activeFamily,petHealthLines,healthNoteText,washPresence,washLegacyRemark,filename,careBlocks,serviceName,bookingLines,bookingSegments,readLineReservations,mergeDisplayPeriods} from './workspace-model.mjs?v=2.0.1126.153';
import {brandDefaults,links,palette} from './brand.mjs?v=2.0.1126.153';
const W=794,H=1123,M=38,B=1060,inner=W-2*M;
const clean=values=>values.filter(x=>typeof x==='string'&&x.trim()).map(withoutLegacyLabel).filter(Boolean);
const sentence=value=>/[。！？.!?]$/.test(value.trim())?value.trim():value.trim()+'。';
const petStory=p=>{
 const age=/^\d+(?:\.\d+)?$/.test(String(p.age||'').trim())?String(p.age).trim()+' 歲':p.age;
 return {identity:clean([age,p.identity,p.sex,p.neuter]).join('・'),body:clean([p.personality,p.likes,p.avoid,p.area&&'常在'+p.area,p.intro])};
};
// Keep free-form directions intact. Join only fields with a known relationship.
function together(...parts){
 return clean(parts).map(s=>s.trim()).join('\n');
}
const routineWaste=value=>/^(?:每趟|每次|每次到府)?(?:由)?(?:ㄌㄌ|保姆)(?:會)?(?:將垃圾|把垃圾)?帶走(?:垃圾)?[。！.]?$/.test(value?.trim());
// Avoid adding a second subject to self-contained directions; never rewrite saved data.
export function leftoverText(value){
 const raw=typeof value==='string'?value.trim():'';
 if(!raw)return '';
 if(raw==='移出洗碗後放回')return '如有剩食，先移出，清洗碗具後再放回';
 if(/[\r\n]/.test(raw))return raw;
 const direct=raw.match(/^剩食[，、：:\s]*(?=(?:請|先|直接|移|倒|清|留|沿用|放|集中|收|丟|不要|不需))(.+)$/);
 if(direct)return '如有剩食，'+direct[1];
 if(/剩食/.test(raw))return raw;
 return '如有剩食，'+raw;
}
// Presentation only: recognize explicit group delimiters, not ordinary prose.
export function pdfGroupedText(value){
 return typeof value==='string'?value.replace(/｜[ \t]*位置[ \t]*[：:][ \t]*/g,'\n📍位置：').replace(/｜[ \t]*份量[ \t]*[：:][ \t]*/g,'\n份量：').replace(/^位置[ \t]*[：:][ \t]*/gm,'📍位置：'):'';
}
function pdfLocation(value,label='位置'){if(typeof value!=='string'||!value.trim())return '';const raw=value.trim();return /^(?:📍)?(?:備品|玩具|散步用品|水源與備水|菜瓜布|洗碗精)?位置[：:]/.test(raw)?(raw.startsWith('📍')?raw:'📍'+raw):'📍'+label+'：'+raw;}
function careText(kind,o){
 if(o.enabled===false)return ['本次不提供'];
 const detail=clean([o.note])[0];
 const mark=(phrase)=>phrase&&'• '+phrase;
 const location=value=>pdfLocation(value);
 let lines=[];
 switch(kind){
  case 'dry':case 'wet':case 'snack':{
   const portion=clean([o.amount,o.unit]).join('');
   lines=[o.bowl&&o.bowl.replace(/^餐碗[／/]碗架(?:數量、辨識與位置)?\s*[：:]\s*/,''),together(pdfGroupedText(o.item),portion&&'每次份量：'+portion),location(o.location),o.water];
   if(o.supplement?.trim())lines.push({subheading:'保養品與添加方式',body:o.supplement});
   if(o.leftover)lines.push(leftoverText(o.leftover));
   if(detail)lines.push({subheading:kind==='snack'?'注意事項':'餵食細節',body:detail});
   if(o.mix){const ratio=together(o.mixItem,o.mixAmount);lines.push(ratio?'混糧搭配為'+ratio:'需要混糧');}
   break;
  }
  case 'water':{
   const source=o.source&&(/^(水源|備水|使用|取用|從|請|用|不|勿|先|以)/.test(o.source)?o.source:'水源為'+o.source);
   lines=[pdfGroupedText(o.place),o.source?.trim()==='客廳水桶'&&o.care?.trim()==='換水'?'使用客廳水桶的水進行換水':(o.source&&o.care?.trim()==='換水'&&!/^(水源|備水|使用|取用|從|請|用|不|勿|先|以)/.test(o.source)?'使用'+o.source+'的水進行換水':together(source,o.care)),detail];break;
  }
  case 'toilet':
   lines=[pdfGroupedText(o.place),pdfLocation(o.spare,'備品位置'),o.usual&&'平常如廁情形為'+o.usual,detail];break;
  case 'play':
   lines=[pdfGroupedText(o.likes),pdfLocation(o.toys,'玩具位置'),detail];break;
  case 'walk':
   lines=[o.time,pdfLocation(o.tools,'散步用品位置'),mark(detail),
    together(o.parts?.length&&'返家後需整理'+o.parts.join('、'),o.returnNote)];break;
  case 'health':lines=[{subheading:'原有照護備註（待確認）',body:together(o.status,detail)}];break;
  case 'wash':return washLines(o);
 }
 return lines.filter(s=>typeof s==='object'?s&&s.body:typeof s==='string'&&s.trim()).map(s=>typeof s==='object'?s:withoutLegacyLabel(s.trim()));
}
function washLines(wash){
 if(wash.enabled===false)return ['本次不提供'];
 const output=[];
 for(const [key,name] of [['sponge','菜瓜布'],['soap','洗碗精']]){
  const status=washPresence(wash,key),feature=clean([wash[key+'Feature']])[0],location=clean([wash[key+'Location']])[0],remark=clean([wash[key+'Remark']])[0],old=clean([wash[key+'Place']])[0],oldRemark=washLegacyRemark(wash,key);
  if(status==='無'){output.push('沒有寵物'+name+'。');continue;}
  if(!status&&!feature&&!location&&!remark&&!old&&!oldRemark)continue;
  const legacy=old&&old!==feature&&old!==location?old:'';
  // Explicit new location only; the old mixed field is not automatically a location.
  // Keep the item identifiable even when only its location is recorded.
  const where=location&&pdfLocation(location.replace(/^(?:📍[ \t]*)?(?:寵物)?(?:菜瓜布|洗碗精)?位置[ \t]*[：:][ \t]*/, ''));
  const details=[feature?name+'：'+feature:where?name:'',where,remark,legacy&&name+'：'+legacy,oldRemark&&oldRemark!==remark?oldRemark:''].filter(Boolean);
  if(details.length)output.push(...details);else if(status==='有')output.push('有寵物'+name+'。');
 }
 if(clean([wash.note]).length)output.push(sentence(wash.note));
 return output;
}
async function art(name){const i=new Image();i.src=new URL('./assets/'+name+'.png',import.meta.url);await i.decode();return i;}
const {text:ink,title:plum,rule:lineColor}=palette.care;
const goldInk=palette.promise.title;
const serif='"Lili Serif", "Noto Serif CJK TC", "Noto Color Emoji", serif';
const sans='"Noto Sans CJK TC", "Noto Color Emoji", system-ui, sans-serif';
const lineHeight=23;

export function hasArrivalWindow(f){
 const complete=bookingSegments(f.booking),pending=readLineReservations(f).filter(r=>r.state==='confirmed');
 const visits=[...complete.flatMap(r=>r.visits),...pending.flatMap(r=>r.days.flatMap(d=>d.visits||[]))];
 const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 if(visits.length)return visits.some(v=>v.arrivalMode!=='flex'&&(time.test(v.arrivalAt||'')||time.test(v.start||'')&&time.test(v.end||'')&&v.start<v.end));
 if(complete.length||pending.length)return false;
 return /(?:[01]?\d|2[0-3]):[0-5]\d\s*[～~至－–-]\s*(?:[01]?\d|2[0-3]):[0-5]\d/.test(f.booking.times||'');
}
export function pdfBookingLines(f){
 const pending=readLineReservations(f).filter(r=>r.state==='confirmed'),complete=bookingSegments(f.booking),periods=mergeDisplayPeriods([...complete,...pending.flatMap(r=>r.days.map(d=>({a:d.date,b:d.date,visits:d.visits})))]),out=[];let total=0,unknown=false;
 if(!periods.length)return bookingLines(f.booking,f.groups);
 for(const r of periods){const date=r.a.replace(/-/g,'/')+(r.a===r.b?'':'～'+r.b.replace(/-/g,'/'));if(!r.visits){out.push({subheading:date,body:'每日趟次待確認'});unknown=true;continue;}const count=(Math.round((Date.parse(r.b)-Date.parse(r.a))/86400000)+1)*r.visits.length;total+=count;out.push({subheading:date,body:'每日 '+r.visits.length+' 趟・共 '+count+' 趟'});r.visits.forEach((v,i)=>{const prefix=r.visits.length>1?'第 '+(i+1)+' 趟｜':'';const candidate=!v.service&&/^本期預計穿插：/.test(v.note||'');if(!candidate)out.push(prefix+[v.service?serviceName(v.service,f.groups):'方案待確認',v.minutes?String(v.minutes)+' 分鐘':'分鐘待確認'].join('・'));out.push(v.arrivalAt?'預計抵達：'+v.arrivalAt:v.start&&v.end?'預計抵達：'+v.start+'～'+v.end:v.arrivalMode==='flex'?'抵達時間由ㄌㄌ依當日行程安排':v.period?'偏好時段：'+v.period:'抵達時間尚未指定');if(v.note){if(candidate){const [options,...rest]=v.note.replace(/^本期預計穿插：/,'').split('；');out.push({subheading:'本期預計採用的方案',body:[...options.split('、'),...rest.filter(Boolean)].join('\n')});}else out.push(v.note);}});}
 if(periods.length>1)out.push((unknown?'已確認':'本次共計')+' '+total+' 趟');return out;
}
export function serviceScope(f,{includeBooking=true,confirmedExtras=''}={}){
 const cat=!!f.groups.cat,dog=!!f.groups.dog,plans=new Set();if(includeBooking){for(const r of bookingSegments(f.booking))for(const v of r.visits)plans.add(v.service);for(const r of readLineReservations(f).filter(r=>r.state==='confirmed'))for(const d of r.days)for(const v of d.visits||[]){if(v.service)plans.add(v.service);if(!v.service&&/^本期預計穿插：/.test(v.note||'')){if(v.note.includes('生活照顧方案'))plans.add('生活照顧');if(v.note.includes('陪伴專案'))plans.add('陪伴專案');if(v.note.includes('照顧＋散步'))plans.add('照顧＋散步');}}}
 const result=[['日常餐食與飲水',['依約定準備餐食、補充飲水及清潔食水器皿，延續孩子熟悉的生活習慣。']],['生活環境與安全',['整理'+(cat&&dog?'貓砂與尿墊':dog?'尿墊及排泄物':'貓砂與排泄物')+'及照護相關區域，帶走本次服務產生的垃圾；依約定巡視活動空間與門窗安全。']],['健康與情緒觀察',['留意孩子的食慾、排泄、精神及情緒變化，發現異常時與家長聯繫。']]];
 if(plans.has('陪伴專案')&&cat&&!dog)result.push(['陪伴專案的照護內容',['包含生活照顧，並留出更多時間，依孩子當下的狀態與喜好安排互動、遊戲或安靜陪伴。']]);if(dog&&(plans.has('照顧＋散步')||cat&&plans.size))result.push(['散步與返家整理',['依約定安排散步與返家清潔；犬喵同住家庭無散步需求時，可安排陪伴內容。']]);if(confirmedExtras.trim())result.push(['本期另行確認的照護內容',[confirmedExtras.trim()]]);return result;
}
export async function buildPDF(f,brand=brandDefaults,{includeBooking=true,coverUrl='',confirmedExtras=''}={}){
 f=activeFamily(f);
 await document.fonts.load('700 18px "Lili Serif"','毛孩專屬照護計畫書');
 await document.fonts.ready;
 const [cat,ig,line]=await Promise.all(['cat','ig','line'].map(art));let portrait=null;if(coverUrl){try{const img=new Image();img.src=coverUrl;await img.decode();if(img.width>0&&img.height>0)portrait=img;}catch{}}
 const pages=[],drawnText=[];
 let ctx,c,y,cover=true,serviceTheme=false;
 function font(size,bold){return (bold?'700 ':'400 ')+size+'px '+(bold?serif:sans);}
 function text(str,x,baseline,size=15,bold=false,color=ink){
  ctx.font=font(size,bold);ctx.fillStyle=color;
  if(String(str).startsWith('📍')&&typeof ctx.bezierCurveTo==='function'&&typeof ctx.arc==='function'){
   const cx=x+7,top=baseline-13;ctx.beginPath();ctx.moveTo(cx,baseline);ctx.bezierCurveTo(cx-3,baseline-4,cx-6,baseline-6,cx-6,top+5);ctx.bezierCurveTo(cx-6,top-3,cx+6,top-3,cx+6,top+5);ctx.bezierCurveTo(cx+6,baseline-6,cx+3,baseline-4,cx,baseline);ctx.fill();
   ctx.beginPath();ctx.arc(cx,top+4,2,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.fillStyle=color;ctx.fillText(String(str).slice('📍'.length),x+17,baseline);
  }else ctx.fillText(str,x,baseline);
  drawnText.push(String(str));
 }
 function wrap(value,width,size=15,bold=false){
  ctx.font=font(size,bold);
  const out=[];
  for(const paragraph of String(withoutLegacyLabel(String(value))).split(/\r?\n/)){
   let row='';
   for(const ch of paragraph){
    if(row && ((row+ch).startsWith('📍')?17+ctx.measureText((row+ch).slice('📍'.length)).width:ctx.measureText(row+ch).width)>width){
     if(/^[，。！？、；：）】」』》…,.!?;:)]$/.test(ch)&&row.length>1){const tail=Array.from(row).pop();out.push(row.slice(0,-tail.length));row=tail;}
     else if(/[（【「『《(]$/.test(row)&&row.length>1){out.push(row.slice(0,-1));row=row.slice(-1);}
     else if(/[A-Za-z0-9]$/.test(row)&&/[A-Za-z0-9]/.test(ch)&&/[\u3400-\u9fff\s]/.test(row)){const tail=row.match(/[A-Za-z0-9./%+-]+$/)?.[0];if(tail&&tail.length<row.length&&ctx.measureText(tail+ch).width<=width){out.push(row.slice(0,-tail.length));row=tail;}else{out.push(row);row='';}}
     else{out.push(row);row='';}
    }
    row+=ch;
   }
   out.push(row);
  }
  return out;
 }
 function box(x,top,width,height,color,radius=10){
  ctx.beginPath();ctx.roundRect(x,top,width,height,radius);
  ctx.fillStyle=color;ctx.fill();
 }
 function rule(x,top,width,color=lineColor){ctx.fillStyle=color;ctx.fillRect(x,top,width,1);}
 function page(first=false){
  c=document.createElement('canvas');c.width=W*2;c.height=H*2;pages.push(c);
  ctx=c.getContext('2d');ctx.scale(2,2);ctx.fillStyle='white';ctx.fillRect(0,0,W,H);
  if(first){
   ctx.textAlign='center';text('毛孩專屬照護計畫書',W/2,62,31,true,plum);
   text('The Pet Sitter Lili',W/2,89,14,false,ink);ctx.textAlign='left';y=110;
  }else{
   text('ㄌㄌ保姆',M,48,17,true,plum);ctx.textAlign='right';
   text('毛孩專屬照護計畫書',W-M,48,14,true,plum);ctx.textAlign='left';rule(M,63,inner);y=83;
  }
  rule(M,1080,inner);text('The Pet Sitter Lili',M,1103,12,false,plum);
  ctx.textAlign='right';text(String(pages.length).padStart(2,'0'),W-M,1103,13,true,plum);ctx.textAlign='left';
 }
 function ensure(height){if(y+height>B)page();}
 function section(title,firstHeight=110){
  if(cover)y+=7;
  const headingHeight=46;ensure(headingHeight+(firstHeight<=B-83-headingHeight?firstHeight:110));text(title,M,y+24,21,true,serviceTheme?goldInk:plum);y+=37;
  rule(M,y,inner,serviceTheme?palette.promise.rule:lineColor);
  if(!serviceTheme)rule(M,y,38,lineColor);
  y+=9;
 }
 // Choose a measured width ratio, keep normal cards intact, and split oversized cards by paragraphs.
 function chunks(body,width){
  return body.flatMap(s=>{if(!s)return [];const obj=typeof s==='object';const lines=[];
   if(obj&&s.subheading)lines.push(...wrap(s.subheading,width,14,true).map(t=>({t,size:14,bold:true,color:serviceTheme?goldInk:plum})));
   const value=obj?(s.body??s.note):s;if(value)for(const para of String(value).split(/\r?\n/)){
    // A string is body copy, regardless of its wording. Only explicit subheading metadata creates emphasis.
    const size=obj&&s.note?12:14;const part=wrap(para,width,size,false).map(t=>({t,size,bold:false,color:obj&&s.note?'#82735D':serviceTheme?palette.promise.text:ink}));if(part.length)lines.push(...part);
   }if(lines.length)lines[lines.length-1].gap=serviceTheme?2:11;return lines.length?[lines]:[];
  });
 }
 function measured(items,weights){let x=M;return items.map(([title,body],i)=>{const width=inner*weights[i];const col={x,width,heads:wrap(title,width-28,16,true),groups:chunks(body,width-28)};x+=width;return col;});}
 const step=v=>(serviceTheme?18:21)+(serviceTheme?Math.min(2,v.gap||0):(v.gap||0));const depth=lines=>lines.reduce((n,v)=>n+step(v),0);
 const bodyExtent=lines=>lines.length?depth(lines)-step(lines.at(-1))+(serviceTheme?19:15):15;
 const headSpace=()=>serviceTheme?20:30,headStep=()=>serviceTheme?20:22,footSpace=()=>serviceTheme?5:7;
 function heightOf(col){return headSpace()+footSpace()+col.heads.length*headStep()+Math.max(15,bodyExtent(col.groups.flat()));}
 function layout(items,equal=false){const n=items.length,choices=equal?[Array(n).fill(1/n)]:n===3?[[1/3,1/3,1/3],[.42,.29,.29],[.29,.42,.29],[.29,.29,.42],[.40,.25,.35],[.35,.25,.40],[.25,.50,.25],[.25,.25,.50],[.50,.25,.25]]:n===2?[[.5,.5],[.34,.66],[.66,.34],[.42,.58],[.58,.42]]:[[1]];let best;
  for(const weights of choices){const cols=measured(items,weights),heights=cols.map(heightOf),h=Math.max(...heights);const score=h+heights.reduce((s,v,i)=>s+(h-v)*weights[i],0)*.42;if(!best||score<best.score)best={cols,h,score};}return best;
 }
 function firstRowHeight(items,equal=false){if(!items.length)return 0;const best=layout(items,equal);if(items.length>1&&!equal){const single=items.reduce((s,item)=>s+layout([item]).h+9,0);if(best.h>B-83||best.score>single*.96){if(items.length===3){const a=layout(items.slice(0,2)).h+layout(items.slice(2)).h,b=layout(items.slice(0,1)).h+layout(items.slice(1)).h;return firstRowHeight(a<=b?items.slice(0,2):items.slice(0,1));}return firstRowHeight(items.slice(0,1));}}return best.h;}
 function rows(items,n=2){for(let i=0;i<items.length;i+=n)row(items.slice(i,i+n));}
 function row(items,equal=false){
  if(!items.length)return;const best=layout(items,equal);
  if(items.length>1&&!equal){const single=items.reduce((s,item)=>s+layout([item]).h+9,0);
   if(best.h>B-83||best.score>single*.96){if(items.length===3){const a=layout(items.slice(0,2)).h+layout(items.slice(2)).h,b=layout(items.slice(0,1)).h+layout(items.slice(1)).h;if(a<=b){row(items.slice(0,2));row(items.slice(2));}else{row(items.slice(0,1));row(items.slice(1));}}else items.forEach(item=>row([item]));return;}
  }
  const cols=best.cols;let continuation=false;
  do{
   const header=headSpace()+Math.max(...cols.map(col=>col.heads.length))*headStep();
   const full=header+footSpace()+Math.max(15,...cols.map(col=>bodyExtent(col.groups.flat())));
   if(full<=B-83)ensure(full);else ensure(header+50);
   const capacity=Math.max(15,B-y-header-footSpace());
   const portions=cols.map(col=>{const out=[];while(col.groups.length){const group=col.groups[0];if(bodyExtent([...out,...group])<=capacity){out.push(...col.groups.shift());continue;}if(out.length)break;if(bodyExtent(group)<=B-83-header-footSpace()&&y>83)return [];while(group.length&&bodyExtent([...out,group[0]])<=capacity)out.push(group.shift());if(!group.length)col.groups.shift();break;}return out;});
   if(portions.every(a=>!a.length)&&cols.some(c=>c.groups.length)){page();continue;}
   const height=header+footSpace()+Math.max(15,...portions.map(bodyExtent));
   box(M,y,inner,height,serviceTheme?palette.promise.surface:palette.care.surface,9);
   cols.forEach((col,k)=>{if(k)rule(col.x,y+10,1);if(k){ctx.fillStyle=serviceTheme?palette.promise.rule:lineColor;ctx.fillRect(col.x,y+10,1,height-20);}if(continuation&&!portions[k].length)return;
    col.heads.forEach((t,j)=>text(t+(continuation&&j===col.heads.length-1?'（續）':''),col.x+14,y+23+j*headStep(),16,true,serviceTheme?goldInk:plum));
    let baseline=y+header;portions[k].forEach(v=>{text(v.t,col.x+14,baseline,v.size,v.bold,v.color);baseline+=step(v);});});
   y+=height+(serviceTheme?4:8);continuation=true;if(cols.some(col=>col.groups.length))page();
  }while(cols.some(col=>col.groups.length));
 }
 function petCard(title,story){
 const id=story.identity?wrap(story.identity,inner-32,14,true):[],heads=wrap(title,inner-32,16,true);
 const paragraphs=story.body.flatMap(s=>String(s).split(/\r?\n/)).filter(s=>s.trim()),single=paragraphs.flatMap(t=>wrap(t,inner-32,14));
 const width=(inner-48)/2;let left=[],right=[],best=Infinity;
 if(paragraphs.length>1&&single.length>=4){for(let k=1;k<paragraphs.length;k++){const l=paragraphs.slice(0,k).flatMap(t=>wrap(t,width,14)),r=paragraphs.slice(k).flatMap(t=>wrap(t,width,14));const score=Math.max(l.length,r.length)+Math.abs(l.length-r.length)*.3;if(score<best){best=score;left=l;right=r;}}}
 const dual=left.length&&right.length&&Math.max(left.length,right.length)<=single.length+1,lines=dual?Math.max(left.length,right.length):single.length;
 const height=36+heads.length*23+id.length*21+lines*22;
 if(height>B-83){row([[title,[story.identity,...story.body].filter(Boolean)]]);return;}
 ensure(height);box(M,y,inner,height,palette.care.surface,9);let base=y+24;heads.forEach(t=>{text(t,M+16,base,16,true,plum);base+=23;});id.forEach(t=>{text(t,M+16,base,14,true,plum);base+=21;});base+=5;
 (dual?left:single).forEach((t,i)=>text(t,M+16,base+i*22,14));if(dual)right.forEach((t,i)=>text(t,M+inner/2+8,base+i*22,14));y+=height+8;
 }
 page(true);
 // The consent panel stays beside the family at every length, including a multi-page note.
 const label={yes:'我願意分享',no:'我不願意分享'}[f.media.status]||'尚未確認';
 const copy=clean([f.contact.name,f.contact.phone,f.contact.address,f.contact.guide,
  f.entry.wifi&&'WiFi　'+f.entry.wifi,f.contact.emergency&&'緊急聯絡　'+f.contact.emergency]);
 const panelW=214,logo=70,pad=18,detailX=M+pad+logo+16;
 const detailWidth=inner-panelW-logo-pad*3-16;
 const familyLines=[...wrap(f.name||'家庭資料',detailWidth,21,true).map(t=>[t,21,true]),
  ...copy.flatMap(s=>wrap(s,detailWidth,14).map(t=>[t,14,false]))];
 const notes=f.media.note?.trim()?wrap(f.media.note,panelW-32,14):[];
 let firstBanner=true;
 do{
  if(!firstBanner)page();
  const capacity=Math.floor((B-y-82)/24);
  const details=familyLines.splice(0,capacity);
  const part=notes.splice(0,capacity);
  const panelH=part.length?90+part.length*22:61;
  const height=Math.max(124,pad*2+details.length*24,pad*2+panelH);
  box(M,y,inner,height,palette.care.surface,15);
  const logoY=y+(Math.min(height,160)-logo)/2;
  if(portrait){const side=Math.min(portrait.width,portrait.height);ctx.save();ctx.beginPath();ctx.roundRect(M+pad,logoY,logo,logo,12);ctx.clip();ctx.drawImage(portrait,(portrait.width-side)/2,(portrait.height-side)/2,side,side,M+pad,logoY,logo,logo);ctx.restore();}else ctx.drawImage(cat,M+pad,logoY,logo,logo*cat.height/cat.width);
  details.forEach(([t,size,b],j)=>text(t,detailX,y+pad+20+j*24,size,b,b?plum:ink));
  const px=W-M-panelW-pad,py=y+pad;
  box(px,py,panelW,panelH,'#fcfbfd',10);
  text('服務影像對外分享',px+16,py+20,12,false,plum);
  text(label,px+16,py+46,20,true,f.media.status==='no'?'#694957':plum);
  if(part.length){
   rule(px+16,py+56,panelW-32);text('拍攝與分享備註',px+16,py+76,12,true,plum);
   part.forEach((s,i)=>text(s,px+16,py+97+22*i,14));
  }
  y+=height+19;firstBanner=false;
 }while(familyLines.length||notes.length);
 const care=careBlocks(f),mixed=!!(f.groups.cat&&f.groups.dog),speciesLabel=kind=>mixed?(kind==='cat'?'喵寶｜':'犬寶｜'):'',stripSpecies=t=>String(t).replace(/^[🐱🐶]\s*/u,'');
 const basics=[
  ['陪伴毛孩的時間與細節',includeBooking?[...pdfBookingLines(f),...(hasArrivalWindow(f)?[{note:'關於抵達與照護時間：預計抵達時間或時段為保姆到府安排，並非照護服務的起訖時間。每趟服務將自實際抵達後開始計算，並完整提供約定的照護時間。'}]:[])]:[]],
  ['回家的方式與門鎖安全',clean([f.entry.pickup&&(/^(已取|已取得)$/.test(f.entry.pickup.trim())?'鑰匙已取得。':'取鑰匙：'+f.entry.pickup),f.entry.door,f.entry.return&&(/^(最後一趟放門內|最後一趟放回門內)$/.test(f.entry.return.trim())?'最後一趟將鑰匙放回門內。':'還鑰匙：'+f.entry.return)])],
  ['健康與照護提醒',[...Object.entries(f.groups).flatMap(([kind,g])=>{
    const oldNotes=[];
    const petLines=g.pets.flatMap(p=>{const items=petHealthLines(f,p);const current=items.filter(([label])=>label!=='原有照護備註（待確認）');for(const [label,body] of items)if(label==='原有照護備註（待確認）')oldNotes.push((g.pets.length>1?(p.name||'毛寶')+'：':'')+body);if(!current.length)return [];return [{subheading:speciesLabel(kind)+(p.name||'毛寶'),body:current.map(([label,body])=>label&&label!=='平時'?label+'：'+body:body).join('\n')}];});
    const healthy=g.pets.length===1&&g.pets[0].longHealthStatus==='健康寶寶',seen=new Set(g.pets.length===1?[...String(g.pets[0].longHealthNote||'').split('\n'),...String(g.pets[0].health||'').split('\n')].map(t=>t.trim()):[]);
    const legacy=healthNoteText(g.health.note,healthy,seen);
    const status=['需要處置','觀察即可','待家長提供'].includes(g.health.status)&&!legacy?'原有照護需求待確認。':'';
    if(legacy)oldNotes.push((g.pets.length>1?'共用：':'')+legacy);
    if(status)oldNotes.push(status);
    if(oldNotes.length)petLines.push({subheading:speciesLabel(kind)+'原有照護備註（待確認）',body:oldNotes.join('\n')});
    return petLines;
   }),...(f.hospital?[{subheading:'習慣去的動物醫院',body:f.hospital}]:[]),...(f.carrierLocation?.trim()||f.carrierNote?.trim()?[{subheading:'外出提籠',body:[pdfLocation(f.carrierLocation),f.carrierNote].filter(Boolean).join('\n')}]:[])]]
 ].filter(([,ls])=>ls.length);
 if(basics.length){section(includeBooking?'本期安排與照護重點':'居家安全與照護重點',firstRowHeight(basics,true));row(basics,true);}if(includeBooking&&!readLineReservations(f).some(r=>r.state==='confirmed')){const q=quoteLines(f);if(q.length)row([['本次照護費用',q]]);const ot=overtimeText(f.booking);if(ot)row([['加時照護費用',[{note:ot}]]]);}
 const pets=Object.entries(f.groups).flatMap(([kind,g])=>g.pets.map(p=>[speciesLabel(kind)+(p.name||'毛寶'),petStory(p)]));
 if(pets.length){const [title,story]=pets[0];section('毛孩的小個性與相處默契',firstRowHeight([[title,[story.identity,...story.body].filter(Boolean)]]));for(const [title,story] of pets)petCard(title,story);}
 cover=false;
 const foods=care.filter(b=>/-(dry|wet|snack)$/.test(b.id));
 if(foods.length){const foodGroups=Object.keys(f.groups).map(kind=>foods.filter(b=>b.id.startsWith(kind+'-')).map(b=>[speciesLabel(kind)+stripSpecies(b.title),careText(b.id.split('-')[1],f.groups[kind].food[b.id.split('-')[1]])])).filter(g=>g.length);section('每一餐的份量與愛吃的口味',firstRowHeight(foodGroups[0].slice(0,3)));for(const group of foodGroups)rows(group,3);
 }
 const headings={water:'隨時隨地乾淨清爽的飲水',wash:'洗滌用品與位置',toilet:'如廁環境清潔與代謝觀察',play:'放鬆心情的玩耍與陪伴',walk:'散步與返家整理'};
 const other=[];
 for(const [kind,g] of Object.entries(f.groups)){
  const species=speciesLabel(kind);
  for(const [key,title] of Object.entries(headings)){
   const block=care.find(b=>b.id===kind+'-'+key);
   const lines=block?careText(key,g[key]):[];
   if(key==='toilet'&&kind==='cat')lines.push({note:'爸爸媽媽出門前記得幫寶貝補足量的貓砂，讓他們更舒適上廁所喔！'});
   if(lines.length)other.push([species+title,lines]);
  if(key==='toilet'&&g.toilet.enabled!==false&&g.toilet.waste?.trim())other.push([species+'垃圾處理',[g.toilet.waste]]);
  }
 }
 if(f.environment)other.push(['舒適空間控制與電器使用',[f.environment]]);
 if(f.extra&&!(f.extra.includes('垃圾')&&routineWaste(f.extra)))other.push(['爸爸媽媽交代的貼心任務',[f.extra]]);
 if(other.length){section('日常照護安排',firstRowHeight(other.slice(0,2)));rows(other);}
 serviceTheme=true;page();
 section('這份託付，ㄌㄌ會這樣照顧');
 const scope=serviceScope(f,{includeBooking,confirmedExtras});
 text('照護方案所涵蓋的服務',M+4,y+19,16,true,goldInk);y+=27;
 const scopeIntro=wrap('較深入的個別照護以雙方約定為準，並尊重孩子當下的意願與身體界線，不勉強接觸或進行使孩子不適的操作。',inner-8,13);scopeIntro.forEach((t,i)=>text(t,M+4,y+15+i*18,13,false,palette.promise.text));y+=scopeIntro.length*18+8;
 rows(scope.slice(0,3),3);if(scope.length>3)rows(scope.slice(3),2);
 if(brand.service.trim()){
 const sections=brand.service.trim().split(/\n\s*\n/).map(part=>{const [title,...body]=part.split('\n');return body.length&&title.length<=24?[title.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u,''),body]:['服務約定',[part]];});
 rows(sections,2);
 }
 const er=(()=>{try{return readRates(brand.rates).emergency.fee;}catch{return defaultRates.emergency.fee;}})(),fee=money(er),minimum=money(er*2);
 row([['緊急就醫協助',[
 '已有預約｜照護期間送醫：原照護費照常，時間內不另收陪同費；超時每15分鐘 '+fee+'，不重複收一般加時費。',
 '當日未預約｜臨時出勤：若未預約或需另行出勤，30分鐘 '+minimum+' 起，超時每15分鐘 '+fee+'，另計車程費。須行程允許、取得進出授權且能安全照護才安排，並非全天候待命。',
 '共同說明：儘速聯繫家長，依約定、授權及獸醫建議安排。往返、候診、看診、安置及回報均計時，零頭以15分鐘計。寵物友善車資及醫療費實報實銷。'
 ]]]);
 if(brand.promise){const promise=['給家長的安心承諾',[brand.promise]];const h=layout([promise]).h;if(h+126<=B-83)ensure(h+126);row([promise]);}
 serviceTheme=false;
 const contact=brand.contact?wrap(brand.contact,inner-220):[];
 if(contact.length>4)rows([['與ㄌㄌ聯繫',[brand.contact]]]);
 ensure(118);rule(M,y,inner);text('與ㄌㄌ聯繫',M+4,y+32,18,true,plum);
 if(contact.length<=4)contact.forEach((s,i)=>text(s,M+4,y+56+i*20,14));
 c.links=[];[ig,line].forEach((img,i)=>{
  const x=W-M-192+i*98,top=y+8;
  ctx.drawImage(img,x,top,75,75);text(i?'LINE 加好友':'Instagram',x,top+94,13,false,plum);
  c.links.push({x,y:top,url:links[i]});
 });
 const encoder=new TextEncoder(),parts=[],offsets=[0];let length=0;
 const bytes=s=>{const a=typeof s==='string'?encoder.encode(s):s;parts.push(a);length+=a.length;};
 const object=(id,content)=>{offsets[id]=length;bytes(id+' 0 obj\n');bytes(content);bytes('\nendobj\n');};
 bytes('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 for(let i=0;i<pages.length;i++){const id=3+i*3,base64=pages[i].toDataURL('image/jpeg',.94).split(',')[1],bin=atob(base64),jpg=Uint8Array.from(bin,c=>c.charCodeAt(0)),stream='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> '+' /Annots ['+(pages[i].links||[]).map(({x,y,url})=>'<< /Type /Annot /Subtype /Link /Rect ['+[x*.75,(H-y-88)*.75,(x+78)*.75,(H-y)*.75].join(' ')+'] /Border [0 0 0] /A << /S /URI /URI ('+url+') >> >>').join(' ')+'] /Contents '+(id+2)+' 0 R >>');offsets[id+1]=length;bytes((id+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+pages[i].width+' /Height '+pages[i].height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n');bytes(jpg);bytes('\nendstream\nendobj\n');object(id+2,'<< /Length '+encoder.encode(stream).length+' >>\nstream\n'+stream+'endstream');}
 const xref=length,count=3+pages.length*3;bytes('xref\n0 '+count+'\n0000000000 65535 f \n');for(let i=1;i<count;i++)bytes(String(offsets[i]).padStart(10,'0')+' 00000 n \n');bytes('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return {blob:new Blob(parts,{type:'application/pdf'}),name:filename(f),drawnText,pages:pages.map(c=>c.toDataURL('image/jpeg',.8))};
}

// Internal lexical check against the actual strings submitted to the PDF canvas.
// Unmatched means review, not necessarily loss. Never infer semantic equivalence.
export function auditLegacyCoverage(original,drawnText){
 const norm=s=>String(s??'').normalize('NFKC').replace(/[\p{P}\p{S}\s]/gu,'');
 const hay=(drawnText||[]).map(norm).join('');const groups=[],excluded=[];let title='',rows=[],matched=0,total=0;
 const flush=()=>{if(rows.length)groups.push({title,rows});rows=[];};
 const skip=t=>/^(時間戳記|修改連結|電子郵件地址|本次預約方案與日期時間|家中若有貴重財物)/.test(t);
 let inSection=false;
 for(const line of String(original||'').split(/\r?\n/)){const t=line.trim();if(!t)continue;if(t.startsWith('【')){flush();title=t.replace(/^【|】$/g,'');inSection=true;continue;}if(!inSection)continue;if(skip(title)){excluded.push(title+'｜'+t);continue;}const key=norm(t);if(!key)continue;const hit=key.length>=3&&hay.includes(key);rows.push({text:t,matched:hit});total++;if(hit)matched++;}
 flush();return {matched,total,percent:total?Math.round(matched/total*1000)/10:0,groups,excluded};
}
