import {dailyRouteFamilies,suggestedRoute,routeLength,routeGoogleGroups,routePinUrl,routeLayout} from './route-planner.mjs?v=2.0.1126.156';

import {chiayiAreas} from './chiayi-outline.mjs?v=2.0.1126.156';

const cityPoints=chiayiAreas.filter(a=>a.city).flatMap(a=>a.rings.flat());
const cityBounds={west:Math.min(...cityPoints.map(p=>p[0])),east:Math.max(...cityPoints.map(p=>p[0])),south:Math.min(...cityPoints.map(p=>p[1])),north:Math.max(...cityPoints.map(p=>p[1]))};
export function chiayiCityFrame(nodes){
 // Include the whole city for local routes; do not shrink distant county routes unnecessarily.
 if(!nodes.length||!nodes.every(n=>n.point&&n.point.lng>=cityBounds.west-.08&&n.point.lng<=cityBounds.east+.08&&n.point.lat>=cityBounds.south-.08&&n.point.lat<=cityBounds.north+.08))return [];
 return [{lng:cityBounds.west,lat:cityBounds.south},{lng:cityBounds.east,lat:cityBounds.north}];
}
function drawChiayi(context,layout,w,h){
 const project=([lng,lat])=>layout.project({lng,lat}), visible=[];
 // Public polygons share the route's projection and scale. No map service receives family coordinates.
 for(const area of chiayiAreas){
  const rings=area.rings.map(r=>r.map(project)),points=rings.flat();
  if(!points.length||points.every(p=>p.x<0)||points.every(p=>p.x>w)||points.every(p=>p.y<0)||points.every(p=>p.y>h))continue;
  visible.push(area);
  context.beginPath();
  for(const r of rings){r.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.closePath();}
  context.fillStyle=area.city?(area.name==='東區'?'#e2e7df':'#e6e2ee'):'#f1eee6';context.fill('evenodd');
  context.strokeStyle=area.city?'#827a90':'#c2bbaf';context.lineWidth=area.city?1.8:.85;context.stroke();
 }
 if(!visible.length)return false;
 const labels=[];
 for(const area of [...visible].sort((a,b)=>Number(b.city)-Number(a.city))){
  const p=project(area.label);
  context.font=area.city?'600 12px system-ui':'11px system-ui';context.textAlign='center';context.textBaseline='middle';
  const tw=context.measureText(area.name).width+8;
  if(p.x-tw/2<6||p.x+tw/2>w-6||p.y<12||p.y>h-12||(p.x>w-52&&p.y<32)||(p.x<110&&p.y>h-32))continue;
  if(layout.pins.some(q=>Math.abs(p.x-q.x)<tw/2+16&&Math.abs(p.y-q.y)<23))continue;
  if(labels.some(q=>Math.abs(p.x-q.x)<(tw+q.tw)/2+3&&Math.abs(p.y-q.y)<18))continue;
  context.lineWidth=3;context.strokeStyle='#faf9f5';context.strokeText(area.name,p.x,p.y);context.fillStyle=area.city?'#635c70':'#79746a';context.fillText(area.name,p.x,p.y);labels.push({...p,tw});
 }
 return true;
}

const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;};
const btn=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const option=(value,text)=>{const o=el('option',text);o.value=value;return o;};
const link=(text,url)=>{const a=el('a',text,'route-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;};
const dateShift=(v,n)=>new Date(Date.parse(v+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const visitsLabel=x=>x.ambiguous?'預約重疊，趟次需核對':!x.booked?'手動加入（非當日已確認預約）':x.visits?x.visits.length+' 趟':'趟次待確認';
const windows=x=>!x.visits?[]:x.visits.map(v=>v.arrivalAt?v.arrivalAt+'（預計）':v.start&&v.end?v.start+'～'+v.end:(v.period||'')+(v.arrivalMode==='flex'?'（彈性）':'')).filter(Boolean);
const risk=x=>x.risk==='blacklist'?'｜黑名單，請核對':x.risk==='watch'?'｜重點注意':'';

export function mountRoutePlanner(body,dialog,records,today){
 let date=today,all=[],selected=new Set(),added=new Set(),order=[],start='',active='',manualOrder=false;
 let observer=null,cityContext=true;
 const dateBar=el('div','','route-date-bar'),dateInput=el('input');dateInput.type='date';dateInput.value=date;dateInput.setAttribute('aria-label','路線日期');
 dateBar.append(btn('‹',()=>setDate(dateShift(date,-1)),'route-day-button'),dateInput,btn('›',()=>setDate(dateShift(date,1)),'route-day-button'),btn('今天',()=>setDate(today)));
 dateBar.children[0].setAttribute('aria-label','前一天');dateBar.children[2].setAttribute('aria-label','後一天');
 dateInput.onchange=()=>{if(dateInput.value)setDate(dateInput.value);else dateInput.value=date;};
 const summary=el('div','','route-summary');summary.setAttribute('role','status');
 const selector=el('details','','route-selector'),selectTitle=el('summary'),selectBody=el('div','','route-select-body');selector.append(selectTitle,selectBody);
 const output=el('div','','route-output');
 body.append(dateBar,summary,selector,output);
 function setDate(next){
  date=next;dateInput.value=date;all=dailyRouteFamilies(records,date);selected=new Set(all.filter(x=>x.booked).map(x=>x.id));added=new Set();start='';active='';manualOrder=false;
  selector.open=!selected.size;paintSelector();recommend();paint();
 }
 function chosen(){return all.filter(x=>selected.has(x.id));}
 function recommend(){
  if(!chosen().some(x=>x.id===start&&x.point))start='';
  order=suggestedRoute(chosen(),start);manualOrder=false;active='';
 }
 function changeSelection(id,checked){if(checked)selected.add(id);else selected.delete(id);recommend();paintSelector();paint();}
 function paintSelector(){
  const booked=all.filter(x=>x.booked),visible=all.filter(x=>x.booked||added.has(x.id));
  selectTitle.textContent='勾選家庭 · 已選 '+selected.size+' 戶';
  selectBody.replaceChildren();
  if(!booked.length)selectBody.append(el('p','這天尚無已確認預約；可手動選擇家庭。','muted'));
  const bulk=el('div','','route-actions');
  bulk.append(btn('選取當日預約',()=>{selected=new Set([...booked.map(x=>x.id),...selected].filter(id=>all.some(x=>x.id===id)));recommend();paintSelector();paint();}),btn('取消全部',()=>{selected.clear();recommend();paintSelector();paint();}));selectBody.append(bulk);
  const checks=el('div','','route-checks');
  for(const f of visible){
   const label=el('label','','route-check'),check=el('input');check.type='checkbox';check.checked=selected.has(f.id);check.dataset.routeFamily=f.id;check.onchange=()=>changeSelection(f.id,check.checked);
   const content=el('span');content.append(el('strong',f.name),el('small',visitsLabel(f)+(f.point?'':'｜未有可解析座標')+risk(f)));
   label.append(check,content);checks.append(label);
  }
  selectBody.append(checks);
  const extra=all.filter(x=>!x.booked&&!added.has(x.id));
  if(extra.length){
   const row=el('div','','route-add'),select=el('select');select.setAttribute('aria-label','手動加入家庭');select.append(option('','手動加入其他家庭…'));
   for(const f of extra)select.append(option(f.id,f.name+(f.unknownLegacy?'（舊預約待核對）':'')+(f.point?'':' · 無座標')));
   const add=btn('加入',()=>{if(!select.value)return;added.add(select.value);changeSelection(select.value,true);});row.append(select,add);selectBody.append(row);
  }
  const legacy=all.filter(x=>x.unknownLegacy).length;
  if(legacy)selectBody.append(el('small','另有 '+legacy+' 戶含舊式文字預約，日期無法自動判讀；需要時請手動加入。','muted'));
 }
 function updateFocus(ids){
  if(!ids.length)return;
  const next=ids[(ids.indexOf(active)+1)%ids.length];active=next;
  const f=order.find(x=>x.id===active);if(f){
   output.querySelector('.route-active').textContent=(order.indexOf(f)+1)+'. '+f.name;
   for(const row of output.querySelectorAll('.route-stop'))row.classList.toggle('route-stop-active',row.dataset.routeStop===active);
  }
 }
 function drawMap(map,canvas,pinsLayer){
  const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,3);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const context=canvas.getContext('2d');if(!context)return;context.scale(dpr,dpr);
  const layout=routeLayout(order,w,h,cityContext?chiayiCityFrame(order):[]),ps=layout.pins;
  context.clearRect(0,0,w,h);
  if(!ps.length)return;
  const unit=[.05,.1,.25,.5,1,2,5,10,20,50,100,250,500,1000].filter(k=>k*layout.scale<=85).at(-1)||.05;
  const step=unit*layout.scale;
  const hasOutline=drawChiayi(context,layout,w,h);
  map.dataset.outline=hasOutline?'chiayi':'grid';
  if(!hasOutline&&step>=12){
   context.strokeStyle='#dce2df';context.lineWidth=1;context.beginPath();
   for(let x=w/2%step;x<w;x+=step){context.moveTo(x,0);context.lineTo(x,h);}
   for(let y=h/2%step;y<h;y+=step){context.moveTo(0,y);context.lineTo(w,y);}
   context.stroke();
  }
  if(ps.length>1){context.strokeStyle='#8176a0';context.lineWidth=2.5;context.setLineDash([6,5]);context.beginPath();ps.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.stroke();context.setLineDash([]);}
  // Actual geographic points remain at the projected coordinates. Nearby markers
  // are grouped without silently dropping any household.
  const groups=[];
  ps.forEach((p,i)=>{
   const match=groups.find(g=>Math.hypot(p.x-g.x,p.y-g.y)<30);
   if(match){match.indices.push(i);match.ids.push(p.id);}
   else groups.push({x:p.x,y:p.y,indices:[i],ids:[p.id]});
   context.fillStyle='#796b91';context.beginPath();context.arc(p.x,p.y,3,0,Math.PI*2);context.fill();
  });
  pinsLayer.replaceChildren();
  for(const g of groups){
   const pin=btn(g.indices.map(i=>i+1).join('·'),()=>updateFocus(g.ids),'route-pin');
   pin.style.left=g.x+'px';pin.style.top=g.y+'px';pin.dataset.pinIds=g.ids.join(' ');
   pin.setAttribute('aria-label',g.indices.map(i=>(i+1)+' '+order[i].name).join('、'));pinsLayer.append(pin);
  }
  const scale=map.querySelector('.route-scale');scale.textContent=unit<1?Math.round(unit*1000)+' m':unit+' km';scale.style.setProperty('--scale-width',Math.max(1,step)+'px');
 }
 function paint(){
  observer?.disconnect();observer=null;
  const families=chosen(),missing=families.filter(x=>!x.point),knownTrips=families.reduce((n,x)=>n+(x.visits?.length||0),0),unknown=families.filter(x=>x.booked&&!x.visits).length;
  summary.textContent=families.length+' 戶｜'+knownTrips+' 趟已確認'+(unknown?'、'+unknown+' 戶趟次待核對':'')+'｜'+order.length+' 戶有座標'+(missing.length?'、'+missing.length+' 戶未定位':'');
  output.replaceChildren();
  if(!families.length){output.append(el('p','先選擇今天要前往的家庭。','route-empty'));return;}
  if(order.length){
   const top=el('div','','route-map-heading');top.append(el('strong','位置總覽'),el('small','北向上 · 行政區示意','muted'));output.append(top);
   const map=el('div','','route-map'),canvas=el('canvas'),pins=el('div','','route-pins');canvas.setAttribute('aria-hidden','true');map.append(canvas,pins,el('span','↑ 北','route-north'),el('span','','route-scale'));output.append(map);
   const frame=chiayiCityFrame(order);
   const tools=el('div','','route-map-heading');
   const attribution=link('圖資：國土測繪中心 · 2023/03（簡化）','https://data.gov.tw/dataset/7441');attribution.className='route-map-source';tools.append(attribution);
   if(frame.length){const toggle=btn(cityContext?'路線放大':'嘉義市全景',()=>{cityContext=!cityContext;toggle.textContent=cityContext?'路線放大':'嘉義市全景';toggle.setAttribute('aria-pressed',String(!cityContext));drawMap(map,canvas,pins);},'route-map-zoom');toggle.setAttribute('aria-pressed',String(!cityContext));tools.append(toggle);}
   output.append(tools);
   const focus=el('div','點選地圖編號可查看家庭','route-active');focus.setAttribute('aria-live','polite');output.append(focus);
   observer=new ResizeObserver(()=>drawMap(map,canvas,pins));observer.observe(map);requestAnimationFrame(()=>{if(map.isConnected)drawMap(map,canvas,pins);});
   const controls=el('div','','route-order-controls'),select=el('select');select.setAttribute('aria-label','指定起點');select.append(option('','由系統建議起點'));for(const f of families.filter(x=>x.point))select.append(option(f.id,'從 '+f.name+' 開始'));select.value=start;
   select.onchange=()=>{start=select.value;recommend();paint();};
   controls.append(select,btn('重新建議',()=>{recommend();paint();}),btn('反轉順序',()=>{order.reverse();start='';manualOrder=true;active='';paint();}));output.append(controls);
   const title=el('div','','route-map-heading');title.append(el('strong',manualOrder?'手動順序':'地理建議順序'),el('small','戶間直線合計 '+routeLength(order).toFixed(1)+' km','muted'));output.append(title);
   const stops=el('ol','','route-stops');
   order.forEach((f,i)=>{
    const row=el('li','','route-stop');row.dataset.routeStop=f.id;
    const num=el('span',String(i+1),'route-number'),info=el('div','','route-stop-info');info.append(el('strong',f.name),el('small',visitsLabel(f)+risk(f)));
    const times=windows(f);if(times.length)info.append(el('small','已記錄：'+times.join('、'),'route-time'));
    if(f.visits?.length>1)info.append(el('small','同戶多趟，需分開確認時段','route-time'));
    const actions=el('div','','route-stop-actions');
    const move=delta=>{[order[i],order[i+delta]]=[order[i+delta],order[i]];start='';manualOrder=true;active=f.id;paint();updateFocus([f.id]);};
    const up=btn('↑',()=>move(-1)),down=btn('↓',()=>move(1));up.disabled=i===0;down.disabled=i===order.length-1;up.setAttribute('aria-label',f.name+' 往前移');down.setAttribute('aria-label',f.name+' 往後移');actions.append(up,down,link('圖釘',routePinUrl(f.point)));row.append(num,info,actions);if(active===f.id)row.classList.add('route-stop-active');stops.append(row);
   });
   output.append(stops);
   if(families.some(x=>windows(x).length||x.visits?.length>1))output.append(el('p','順序只按地理位置，尚未納入抵達時段或同戶多趟。請先核對約定時間，再自行調序。','route-alert'));
  }
  if(missing.length){
   const unresolved=el('div','','route-unresolved');unresolved.append(el('strong','尚未定位 · '+missing.length+' 戶'),el('small','以下家庭未納入地圖及路線；回到家庭資料補上圖釘經緯度後，即可一起排列。','muted'));
   for(const f of missing){const row=el('div','','route-missing-row');const info=el('span');info.append(el('strong',f.name),el('small',visitsLabel(f)+risk(f)));row.append(info);if(f.original)row.append(link('原圖釘',f.original));unresolved.append(row);}
   output.append(unresolved);
  }
  if(order.length){
   const external=el('div','','route-external');external.append(el('strong','查看實際道路'),el('small','只有點選下方連結或圖釘時，才會向 Google Maps 提供所需座標。本機地圖不連外、不計車程。','muted'));
   const groups=routeGoogleGroups(order),actions=el('div','','route-actions');
   if(groups.length===1)actions.append(link('開啟 Google Maps 路線',groups[0].url));
   else if(groups.length>1)for(const group of groups)actions.append(link('Google Maps 第 '+group.from+'～'+group.to+' 戶',group.url));
   else actions.append(link('開啟 Google Maps 圖釘',routePinUrl(order[0].point)));
   external.append(actions);if(groups.length>1)external.append(el('small','家庭較多，分段開啟以保留所有停靠點。','muted'));output.append(external);
  }
 }
 dialog.addEventListener('close',()=>observer?.disconnect(),{once:true});
 setDate(today);
}
