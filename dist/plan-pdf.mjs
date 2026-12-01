import {quoteLines,overtimeText} from './quote.mjs?v=2.0.1126.78';
import {withoutLegacyLabel,activeFamily,filename,careBlocks,serviceName,bookingLines,bookingSegments,readLineReservations,mergeDisplayPeriods} from './workspace-model.mjs?v=2.0.1126.78';
import {brandDefaults,links,palette} from './brand.mjs?v=2.0.1126.78';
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
function careText(kind,o){
 if(o.enabled===false)return ['本次不提供'];
 const detail=clean([o.note])[0];
 const mark=(phrase)=>phrase&&'• '+phrase;
 const location=value=>value&&'📍備品在'+value;
 let lines=[];
 switch(kind){
  case 'dry':case 'wet':case 'snack':{
   const portion=clean([o.amount,o.unit]).join('');
   lines=[o.bowl&&'餐碗／碗架：'+o.bowl,o.item,portion&&'每次份量：'+portion,location(o.location),o.water,o.supplement&&'保養品：'+o.supplement];
   if(o.leftover)lines.push(o.leftover==='移出洗碗後放回'?'如有剩食，先移出，清洗碗具後再放回':'如有剩食，'+o.leftover);
   if(detail)lines.push({subheading:kind==='snack'?'注意事項':'餵食細節',body:detail});
   if(o.mix){const ratio=together(o.mixItem,o.mixAmount);lines.push(ratio?'混糧搭配為'+ratio:'需要混糧');}
   break;
  }
  case 'water':{
   const source=o.source&&(/^(水源|備水|使用|取用|從|請|用|不|勿|先|以)/.test(o.source)?o.source:'水源為'+o.source);
   lines=[o.place,o.source?.trim()==='客廳水桶'&&o.care?.trim()==='換水'?'使用客廳水桶的水進行換水':(o.source&&o.care?.trim()==='換水'&&!/^(水源|備水|使用|取用|從|請|用|不|勿|先|以)/.test(o.source)?'使用'+o.source+'的水進行換水':together(source,o.care)),detail];break;
  }
  case 'toilet':
   lines=[together(o.place,o.spare&&'備品在'+o.spare),o.waste&&!routineWaste(o.waste)&&'• 垃圾處理　'+o.waste,
    o.usual&&'平常如廁情形為'+o.usual,detail];break;
  case 'play':
   lines=[o.likes,o.toys&&'玩具位置：'+o.toys,detail];break;
  case 'walk':
   lines=[o.time,o.tools&&'• 散步用品　'+o.tools,mark(detail),
    together(o.parts?.length&&'返家後需整理'+o.parts.join('、'),o.returnNote)];break;
  case 'health':lines=[o.status,mark(detail)];break;
  case 'wash':return washLines(o);
 }
 return lines.filter(s=>typeof s==='object'?s&&s.body:typeof s==='string'&&s.trim()).map(s=>typeof s==='object'?s:withoutLegacyLabel(s.trim()));
}
function washLines(wash){
 if(wash.enabled===false)return ['本次不提供'];
 const output=[];
 for(const [key,detailKey,name] of [['sponge','spongePlace','菜瓜布'],['soap','soapPlace','洗碗精']]){
  const status=clean([wash[key]])[0]?.trim(),detail=clean([wash[detailKey]])[0]?.trim();
  if(!status&&!detail)continue;
  const wording={'有，寵物專用':key==='sponge'?'有寵物菜瓜布':'有寵物專用'+name,'有，使用方式待確認':'備有'+name+'（是否專用待確認）','與人共用':name+'與家人共用','不使用':'不使用'+name,'無':'沒有'+name,'無寵物專用，使用方式待確認':'未提供寵物專用'+name+'（清潔方式待確認）','待家長提供':name+'待家長提供'};
  const description=wording[status]||(status?name+'（'+status+'）':name);
  output.push(sentence(description+(detail?'（'+detail+'）':'')));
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

export function pdfBookingLines(f){
 const pending=readLineReservations(f).filter(r=>r.state==='confirmed'),complete=bookingSegments(f.booking),periods=mergeDisplayPeriods([...complete,...pending.flatMap(r=>r.days.map(d=>({a:d.date,b:d.date,visits:d.visits})))]),out=[];let total=0,unknown=false;
 if(!periods.length)return bookingLines(f.booking,f.groups);
 for(const r of periods){const date=r.a.replace(/-/g,'/')+(r.a===r.b?'':'～'+r.b.replace(/-/g,'/'));if(!r.visits){out.push({subheading:date},'每日趟次待確認');unknown=true;continue;}const count=(Math.round((Date.parse(r.b)-Date.parse(r.a))/86400000)+1)*r.visits.length;total+=count;out.push({subheading:date},'每日 '+r.visits.length+' 趟・共 '+count+' 趟');r.visits.forEach((v,i)=>{const prefix=r.visits.length>1?'第 '+(i+1)+' 趟｜':'';out.push(prefix+[v.service?serviceName(v.service,f.groups):'方案待確認',v.minutes?String(v.minutes)+' 分鐘':'分鐘待確認'].join('・'));out.push(v.start&&v.end?'預計抵達：'+v.start+'～'+v.end:v.arrivalMode==='flex'?'抵達時間由ㄌㄌ依當日行程安排':v.period?'偏好時段：'+v.period:'抵達時間尚未指定');if(v.note)out.push(v.note);});}
 if(periods.length>1)out.push((unknown?'已確認':'本次共計')+' '+total+' 趟');return out;
}
export async function buildPDF(f,brand=brandDefaults,{includeBooking=true}={}){
 f=activeFamily(f);
 await document.fonts.load('700 18px "Lili Serif"','毛孩專屬照護計畫書');
 await document.fonts.ready;
 const [cat,ig,line]=await Promise.all(['cat','ig','line'].map(art));
 const pages=[],drawnText=[];
 let ctx,c,y,cover=true,serviceTheme=false;
 function font(size,bold){return (bold?'700 ':'400 ')+size+'px '+(bold?serif:sans);}
 function text(str,x,baseline,size=15,bold=false,color=ink){
  ctx.font=font(size,bold);ctx.fillStyle=color;ctx.fillText(str,x,baseline);drawnText.push(String(str));
 }
 function wrap(value,width,size=15,bold=false){
  ctx.font=font(size,bold);
  const out=[];
  for(const paragraph of String(withoutLegacyLabel(String(value))).split(/\r?\n/)){
   let row='';
   for(const ch of paragraph){
    if(row && ctx.measureText(row+ch).width>width){
     if(/^[，。！？、；：）】」』》…,.!?;:)]$/.test(ch)&&row.length>1){const tail=Array.from(row).pop();out.push(row.slice(0,-tail.length));row=tail;}
     else if(/[（【「『《(]$/.test(row)&&row.length>1){out.push(row.slice(0,-1));row=row.slice(-1);}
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
 function section(title){
  if(cover)y+=7;
  ensure(160);text(title,M,y+24,21,true,serviceTheme?goldInk:plum);y+=37;
  rule(M,y,inner,serviceTheme?palette.promise.rule:lineColor);
  if(!serviceTheme)rule(M,y,38,lineColor);
  y+=9;
 }
 // Choose a measured width ratio, keep normal cards intact, and split oversized cards by paragraphs.
 function chunks(body,width){
  return body.flatMap(s=>{if(!s)return [];const obj=typeof s==='object';const lines=[];
   if(obj&&s.subheading)lines.push(...wrap(s.subheading,width,14,true).map(t=>({t,size:14,bold:true,color:serviceTheme?goldInk:plum})));
   const value=obj?(s.body??s.note):s;if(value)for(const para of String(value).split(/\r?\n/)){
    const emph=!obj&&/^(每次份量|餐碗／碗架|保養品|抵達時間|預計抵達|每日|方案待確認|📍)/.test(para);
    const size=obj&&s.note?12:14;const part=wrap(para,width,size,emph).map(t=>({t,size,bold:emph,color:obj&&s.note?'#82735D':emph?plum:serviceTheme?palette.promise.text:ink}));if(part.length)lines.push(...part);
   }return lines.length?[lines]:[];
  });
 }
 function measured(items,weights){let x=M;return items.map(([title,body],i)=>{const width=inner*weights[i];const col={x,width,heads:wrap(title,width-28,15,true),groups:chunks(body,width-28)};x+=width;return col;});}
 function heightOf(col){return 40+col.heads.length*21+col.groups.flat().length*20;}
 function layout(items){const n=items.length,choices=n===3?[[1/3,1/3,1/3],[.42,.29,.29],[.29,.42,.29],[.29,.29,.42]]:n===2?[[.5,.5],[.34,.66],[.66,.34],[.42,.58],[.58,.42]]:[[1]];let best;
  for(const weights of choices){const cols=measured(items,weights),heights=cols.map(heightOf),h=Math.max(...heights);const score=h+heights.reduce((s,v,i)=>s+(h-v)*weights[i],0)*.42;if(!best||score<best.score)best={cols,h,score};}return best;
 }
 function rows(items,n=2){for(let i=0;i<items.length;i+=n)row(items.slice(i,i+n));}
 function row(items){
  if(!items.length)return;const best=layout(items);
  if(items.length>1){const single=items.reduce((s,item)=>s+layout([item]).h+9,0);
   if(best.h>B-83||best.score>single*.96){if(items.length===3){const a=layout(items.slice(0,2)).h+layout(items.slice(2)).h,b=layout(items.slice(0,1)).h+layout(items.slice(1)).h;if(a<=b){row(items.slice(0,2));row(items.slice(2));}else{row(items.slice(0,1));row(items.slice(1));}}else items.forEach(item=>row([item]));return;}
  }
  const cols=best.cols;let continuation=false;
  do{
   const header=30+Math.max(...cols.map(col=>col.heads.length))*21;
   const full=header+10+20*Math.max(1,...cols.map(col=>col.groups.flat().length));
   if(full<=B-83)ensure(full);else ensure(header+50);
   const capacity=Math.max(1,Math.floor((B-y-header-10)/20));
   const portions=cols.map(col=>{const out=[];while(col.groups.length){const group=col.groups[0];if(out.length+group.length<=capacity){out.push(...col.groups.shift());continue;}if(out.length)break;if(group.length>capacity){if(group.length<=Math.floor((B-83-header-10)/20)&&y>83)return [];out.push(...group.splice(0,capacity));if(!group.length)col.groups.shift();}break;}return out;});
   if(portions.every(a=>!a.length)&&cols.some(c=>c.groups.length)){page();continue;}
   const height=header+10+20*Math.max(1,...portions.map(a=>a.length));
   box(M,y,inner,height,serviceTheme?palette.promise.surface:palette.care.surface,9);
   cols.forEach((col,k)=>{if(k)rule(col.x,y+10,1);if(k){ctx.fillStyle=serviceTheme?palette.promise.rule:lineColor;ctx.fillRect(col.x,y+10,1,height-20);}if(continuation&&!portions[k].length)return;
    col.heads.forEach((t,j)=>text(t+(continuation&&j===col.heads.length-1?'（續）':''),col.x+14,y+23+j*21,15,true,serviceTheme?goldInk:plum));
    portions[k].forEach((v,j)=>text(v.t,col.x+14,y+header+j*20,v.size,v.bold,v.color));});
   y+=height+8;continuation=true;if(cols.some(col=>col.groups.length))page();
  }while(cols.some(col=>col.groups.length));
 }
 function petCard(title,story){const id=story.identity?wrap(story.identity,inner-32,14,true):[],paras=story.body.flatMap(t=>wrap(t,(inner-48)/2,14));const heads=wrap(title,inner-32,17,true);const half=Math.ceil(paras.length/2),height=38+heads.length*23+id.length*21+Math.max(0,half)*20;
  if(height>B-83){row([[title,[story.identity,...story.body].filter(Boolean)]]);return;}
  ensure(height);box(M,y,inner,height,palette.care.surface,9);let base=y+23;heads.forEach(t=>{text(t,M+16,base,17,true,plum);base+=23;});id.forEach(t=>{text(t,M+16,base,14,true,plum);base+=21;});
  if(paras.length){base+=3;paras.slice(0,half).forEach((t,i)=>text(t,M+16,base+i*20,14));paras.slice(half).forEach((t,i)=>text(t,M+inner/2+8,base+i*20,14));}
  y+=height+8;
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
  ctx.drawImage(cat,M+pad,logoY,logo,logo*cat.height/cat.width);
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
 const care=careBlocks(f);
 const basics=[
  ['陪伴毛孩的時間與細節',includeBooking?[...pdfBookingLines(f),{note:'關於抵達與照護時間：預計抵達時段為保姆到府的時間範圍，並非照護服務的起訖時間。每趟服務將自實際抵達後開始計算，並完整提供約定的照護時間。'}]:[]],
  ['回家的方式與門鎖安全',clean([f.entry.pickup&&(/^(已取|已取得)$/.test(f.entry.pickup.trim())?'鑰匙已取得。':'取鑰匙：'+f.entry.pickup),f.entry.door,f.entry.return&&(/^(最後一趟放門內|最後一趟放回門內)$/.test(f.entry.return.trim())?'最後一趟將鑰匙放回門內。':'還鑰匙：'+f.entry.return)])],
  ['身體小狀況與特別照顧',[...care.filter(b=>b.id.endsWith('-health')).flatMap(b=>[{subheading:b.title},...careText('health',f.groups[b.id.split('-')[0]].health)]),...Object.values(f.groups).flatMap(g=>g.pets.filter(p=>p.health?.trim()).flatMap(p=>[{subheading:p.name||'毛寶'},p.health])),...(f.hospital?[{subheading:'習慣去的動物醫院'},f.hospital]:[])]]
 ].filter(([,ls])=>ls.length);
 row(basics);if(includeBooking&&!readLineReservations(f).some(r=>r.state==='confirmed')){const q=quoteLines(f);if(q.length)row([['本次照護費用',q]]);const ot=overtimeText(f.booking);if(ot)row([['加時照護費用',[{note:ot}]]]);}
 const pets=Object.entries(f.groups).flatMap(([kind,g])=>g.pets.map(p=>[(kind==='cat'?'🐱 ':'🐶 ')+(p.name||'毛寶'),petStory(p)]));
 if(pets.length){section('毛孩的小個性與相處默契');for(const [title,story] of pets)petCard(title,story);}
 cover=false;
 const foods=care.filter(b=>/-(dry|wet|snack)$/.test(b.id));
 if(foods.length){section('每一餐的份量與愛吃的口味');
  for(const kind of Object.keys(f.groups)){
   rows(foods.filter(b=>b.id.startsWith(kind+'-')).map(b=>[b.title,careText(b.id.split('-')[1],f.groups[kind].food[b.id.split('-')[1]])]),2);
  }
 }
 const headings={water:'隨時隨地乾淨清爽的飲水',wash:'洗滌用品與位置',toilet:'如廁環境清潔與代謝觀察',play:'放鬆心情的玩耍與陪伴',walk:'散步與返家整理'};
 const other=[];
 for(const [kind,g] of Object.entries(f.groups)){
  const species=kind==='cat'?'🐱':'🐶';
  for(const [key,title] of Object.entries(headings)){
   const block=care.find(b=>b.id===kind+'-'+key);
   const lines=block?careText(key,g[key]):[];
   if(key==='toilet'&&kind==='cat')lines.push({note:'爸爸媽媽出門前記得幫寶貝補足量的貓砂，讓他們更舒適上廁所喔！'});
   if(lines.length)other.push([species+' '+title,lines]);
  }
 }
 if(f.environment)other.push(['舒適空間控制與電器使用',[f.environment]]);
 if(f.extra&&!(f.extra.includes('垃圾')&&routineWaste(f.extra)))other.push(['爸爸媽媽交代的貼心任務',[f.extra]]);
 if(other.length){section('日常照護安排');rows(other);}
 serviceTheme=true;
 if(brand.service.trim()){
  // Keep the four standard service notes together when they would otherwise straddle pages.
  const bodyHeight=brand.service.trim().split(/\n\s*\n/).reduce((sum,part)=>{
   const lines=part.split('\n').slice(1).flatMap(t=>wrap(t,inner/2-32));
   return sum+60+lines.length*lineHeight;
  },0)/2;

  section('♡ 每一次陪伴，都是一份安心的交付');
  const sections=brand.service.trim().split(/\n\s*\n/).map(part=>{
   const [title,...body]=part.split('\n');
   return body.length&&title.length<=20?[title,body]:['服務約定',[part]];
  });
  rows(sections);
 }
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
