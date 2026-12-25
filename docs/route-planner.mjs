// Local, read-only geographic planning. No geocoding, road requests or reservation writes.
import {bookingSegments,readLineReservations,routeTarget,validServiceDate} from './workspace-model.mjs?v=2.0.1126.139';

export function dailyRouteFamilies(records,date){
 if(!validServiceDate(date))return [];
 return records.filter(r=>r?.f&&!r.f.archived).map(r=>{
  const f=r.f,formal=bookingSegments(f.booking||{}).filter(s=>s.a<=date&&s.b>=date);
  const confirmed=readLineReservations(f).filter(s=>s.state==='confirmed').flatMap(s=>s.days.filter(d=>d.date===date));
  // Adopted LINE records already live in formal segments. Overlaps are flagged, never summed.
  const sources=[...formal,...confirmed],ambiguous=sources.length>1,visits=sources.length===1?sources[0].visits:null;
  const target=routeTarget(f),pair=target.source==='coordinate'?target.destination.split(',').map(Number):[];
  const point=pair.length===2&&pair.every(Number.isFinite)&&Math.abs(pair[0])<=90&&Math.abs(pair[1])<=180?{lat:pair[0],lng:pair[1]}:null;
  return {id:r.id,name:f.name||'未命名家庭',booked:sources.length>0,visits,ambiguous,point,
   risk:f.clientRisk?.status||'normal',original:target.original,unknownLegacy:!sources.length&&!!(f.booking?.dates||f.booking?.times)};
 }).sort((a,b)=>Number(b.booked)-Number(a.booked)||a.name.localeCompare(b.name,'zh-Hant-TW')||String(a.id).localeCompare(String(b.id)));
}
const rad=x=>x*Math.PI/180;
export function routeDistance(a,b){
 const dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng),h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
 return 6371.0088*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export const routeLength=nodes=>nodes.slice(1).reduce((sum,x,i)=>sum+routeDistance(nodes[i].point,x.point),0);

// Open path, no assumed home/depot or return trip. Exact shortest geographic path
// for up to 12 pins; bounded nearest-neighbor search for larger selections.
export function suggestedRoute(families,startId=''){
 const nodes=families.filter(x=>x.point),n=nodes.length;
 if(n<2)return nodes;
 const start=nodes.findIndex(x=>x.id===startId),dist=nodes.map(a=>nodes.map(b=>routeDistance(a.point,b.point)));
 const starts=start<0?nodes.map((_,i)=>i):[start];
 if(n<=12){
  const size=1<<n,dp=new Float64Array(size*n).fill(Infinity),prev=new Int16Array(size*n).fill(-1);
  for(const i of starts)dp[(1<<i)*n+i]=0;
  for(let mask=1;mask<size;mask++)for(let last=0;last<n;last++){
   const v=dp[mask*n+last];if(!Number.isFinite(v))continue;
   for(let j=0;j<n;j++)if(!(mask&(1<<j))){
    const next=(mask|(1<<j))*n+j,cost=v+dist[last][j];
    if(cost<dp[next]-1e-9){dp[next]=cost;prev[next]=last;}
   }
  }
  let mask=size-1,last=0;for(let i=1;i<n;i++)if(dp[mask*n+i]<dp[mask*n+last]-1e-9)last=i;
  const result=[];while(last>=0){result.push(nodes[last]);const p=prev[mask*n+last];mask^=1<<last;last=p;}
  return result.reverse();
 }
 let best=[],cost=Infinity;
 for(const first of starts){
  const remaining=new Set(nodes.map((_,i)=>i));remaining.delete(first);const path=[first];
  while(remaining.size){const i=path.at(-1);let next=-1;for(const j of remaining)if(next<0||dist[i][j]<dist[i][next])next=j;path.push(next);remaining.delete(next);}
  const value=path.slice(1).reduce((sum,j,i)=>sum+dist[path[i]][j],0);
  if(value<cost){best=path;cost=value;}
 }
 return best.map(i=>nodes[i]);
}

// Preserve every stop on mobile browsers: each group has two endpoints and
// at most three intermediate waypoints. Adjacent groups share their endpoint.
export function routeGoogleGroups(nodes){
 const coords=nodes.filter(x=>x.point);if(coords.length<2)return [];
 const out=[];
 for(let i=0;i<coords.length-1;i+=4){
  const group=coords.slice(i,i+5),value=x=>x.point.lat+','+x.point.lng;
  const p=new URLSearchParams({api:'1',origin:value(group[0]),destination:value(group.at(-1)),travelmode:'two-wheeler'});
  if(group.length>2)p.set('waypoints',group.slice(1,-1).map(value).join('|'));
  out.push({from:i+1,to:i+group.length,url:'https://www.google.com/maps/dir/?'+p});
 }
 return out;
}
export function routePinUrl(point){
 return 'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:point.lat+','+point.lng});
}

// Equal-scale local lat/lon projection (km), north up, fitted to the viewing area.
export function routeLayout(nodes,width,height,frame=[]){
 const valid=nodes.filter(x=>x.point);if(!valid.length)return {pins:[],scale:0};
 const lat=valid.reduce((s,x)=>s+x.point.lat,0)/valid.length,lon=valid[0].point.lng;
 const offset=p=>({x:(p.lng-lon)*111.195*Math.cos(rad(lat)),y:-(p.lat-lat)*111.195});
 const positions=[...valid.map(x=>x.point),...frame].map(offset);
 const minX=Math.min(...positions.map(x=>x.x)),maxX=Math.max(...positions.map(x=>x.x)),minY=Math.min(...positions.map(x=>x.y)),maxY=Math.max(...positions.map(x=>x.y));
 const scale=Math.min(Math.max(width-80,1)/Math.max(maxX-minX,.15),Math.max(height-80,1)/Math.max(maxY-minY,.15));
 const project=point=>{const p=offset(point);return {x:width/2+(p.x-(maxX+minX)/2)*scale,y:height/2+(p.y-(maxY+minY)/2)*scale};};
 return {scale,project,pins:valid.map(x=>({id:x.id,...project(x.point)}))};
}

// Private, one-time coordinate packets only. The hash binds each coordinate to
// the exact saved original map link without including the link or family name.
export async function routeMapHash(mapUrl){
 const value=String(mapUrl||'').trim();
 const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function inspectCoordinatePatch(packet,records){
 if(packet?.format!=='lili-route-coordinate-patch'||packet.version!==1||!Array.isArray(packet.rows)||!packet.rows.length||packet.rows.length>200)
  throw Error('請選擇 ㄌㄌ保姆座標回填 JSON 檔');
 const seen=new Set(),accepted=[],skipped=[];
 for(const row of packet.rows){
  if(!row||typeof row.familyId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(row.familyId)||seen.has(row.familyId)||!(/^[a-f0-9]{64}$/).test(row.mapHash||'')||typeof row.coordinate!=='string'||!(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/).test(row.coordinate)||row.coordinate.length>60||!['resolved_selected_pin','explicit_original','original_pin'].includes(row.method))
   throw Error('座標回填檔格式異常或家庭重複，未儲存任何資料');
  seen.add(row.familyId);
  const [lat,lng]=row.coordinate.split(',').map(Number);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<21.8||lat>26.5||lng<118.5||lng>122.5)throw Error('回填座標超出台灣服務範圍，未儲存任何資料');
  const matches=records.filter(r=>r.id===row.familyId&&r.f?.id===row.familyId);
  const record=matches.length===1?matches[0]:null;
  const skip=reason=>skipped.push({name:record?.f.name||'無法辨識的家庭',reason});
  if(!record||records.filter(r=>r.id===row.familyId).length!==1){skip('家庭識別碼不唯一或不存在');continue;}
  if(record.f.archived){skip('已刪除家庭');continue;}
  const profile=record.f.profile||{},mapUrl=String(profile.mapUrl||'').trim();
  if(String(profile.routeDestination||'').trim()){skip('已存在精準定位，不覆蓋');continue;}
  if(!mapUrl||await routeMapHash(mapUrl)!==row.mapHash){skip('原圖釘已變更或缺失');continue;}
  const original=routeTarget(record.f);
  if(original.source==='coordinate'){
   const [oldLat,oldLng]=original.destination.split(',').map(Number);
   if(Math.abs(lat-oldLat)>0.000001||Math.abs(lng-oldLng)>0.000001){skip('原有座標不一致');continue;}
  }
  accepted.push({id:record.id,name:record.f.name||'未命名家庭',coordinate:row.coordinate});
 }
 return {accepted,skipped};
}
export function coordinateUpdate(record,item,now=new Date().toISOString()){
 if(record.id!==item.id||record.f.id!==item.id||record.f.archived||String(record.f.profile?.routeDestination||'').trim())throw Error('家庭已變更，請重新核對座標');
 const next=structuredClone(record);
 next.f.profile={...next.f.profile,routeDestination:item.coordinate};
 next.f.updatedAt=now;
 next.rev=(next.rev||0)+1;
 return next;
}
