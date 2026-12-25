import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,manualReservation} from '../docs/workspace-model.mjs';
import {dailyRouteFamilies,suggestedRoute,routeDistance,routeLength,routeGoogleGroups,routeLayout,routePinUrl} from '../docs/route-planner.mjs';
const date='2026-12-25',visit={service:'生活照顧',minutes:'30',start:'',end:'',note:'',period:'下午'};
function record(id,point,visits=[visit]){
 const f=fresh();f.id=id;f.name=id;f.profile={routeDestination:point||''};
 if(visits)f.booking.segments=[JSON.stringify({a:date,b:date,visits})];
 return {id,f};
}
test('daily selection uses current formal bookings and confirmed reservations once, no historical/adopted duplicate or archived household',()=>{
 const a=record('A','23.48,120.45',[visit,visit]),b=record('B',null,null),c=record('C','23.49,120.44'),d=record('D','23.48,120.45'),e=record('E','23.48,120.45',null);
 b.f.profile.mapUrl='https://maps.app.goo.gl/QAtest';b.f.lineReservations=[manualReservation('manual-b',[date],[])];
 a.f.lineReservations=[{...manualReservation('manual-a',[date],[{...visit,minutes:30}]),state:'adopted'}];d.f.archived=true;
 e.f.booking.dates='2026/12/25';c.f.lineReservations=[manualReservation('conflict-c',[date],[{...visit,minutes:30}])];
 const before=JSON.stringify([a,b,c,d,e]),rows=dailyRouteFamilies([a,b,c,d,e],date),get=id=>rows.find(x=>x.id===id);
 assert.equal(get('A').visits.length,2);assert.ok(get('A').booked);assert.equal(get('B').booked,true);assert.equal(get('B').visits,null);assert.equal(get('B').point,null);assert.ok(get('B').original);
 assert.equal(get('C').ambiguous,true);assert.equal(get('C').visits,null);assert.equal(get('D'),undefined);assert.equal(get('E').unknownLegacy,true);assert.equal(get('E').booked,false);
 assert.equal(JSON.stringify([a,b,c,d,e]),before);
 assert.equal(dailyRouteFamilies([a,b,c], '2026-12-26').filter(x=>x.booked).length,0);
});
test('use reliable pin coordinates, never a viewport center, address, or short link',()=>{
 let a=record('A',null),b=record('B',null),c=record('C',null),d=record('D',null);
 a.f.profile.mapUrl='https://www.google.com/maps?q=23.45,120.45';b.f.profile.mapUrl='https://www.google.com/maps/place/QA/@23.45,120.45,15z';c.f.contact.address='嘉義市測試路1號';d.f.profile.mapUrl='https://maps.app.goo.gl/QAtest';
 const rows=dailyRouteFamilies([a,b,c,d],date);
 assert.deepEqual(rows.find(x=>x.id==='A').point,{lat:23.45,lng:120.45});
 for(const id of ['B','C','D'])assert.equal(rows.find(x=>x.id===id).point,null);
});
test('open geographic route contains every positioned household and no guessed coordinates',()=>{
 const families=[record('D','23.48,120.48'),record('B','23.48,120.46'),record('A','23.48,120.45'),record('C','23.48,120.47'),record('U',null)];
 const rows=dailyRouteFamilies(families,date),sorted=suggestedRoute(rows,'A');
 assert.deepEqual(sorted.map(x=>x.id),['A','B','C','D']);assert.ok(routeLength(sorted)>3&&routeLength(sorted)<3.2);
 assert.equal(routeDistance(sorted[0].point,sorted[0].point),0);assert.deepEqual(suggestedRoute(rows,'D').map(x=>x.id),['D','C','B','A']);
 assert.equal(suggestedRoute(rows).length,4);assert.equal(suggestedRoute([]).length,0);
});
test('map north up, equal scales, all points fit; coincident households retained',()=>{
 const points=[{id:'a',point:{lat:23.48,lng:120.45}},{id:'b',point:{lat:23.49,lng:120.45}},{id:'c',point:{lat:23.48,lng:120.46}},{id:'d',point:{lat:23.48,lng:120.45}}];
 const {pins,scale}=routeLayout(points,300,260),[a,b,c,d]=pins;
 assert.equal(pins.length,4);assert.ok(b.y<a.y);assert.ok(c.x>a.x);assert.equal(a.x,d.x);assert.equal(a.y,d.y);assert.ok(scale>0);
 assert.ok(pins.every(p=>p.x>=0&&p.x<=300&&p.y>=0&&p.y<=260));assert.equal(routeLayout([],300,260).pins.length,0);
});
test('every waypoint preserved in mobile-compatible segments; only coordinates are transferred',()=>{
 const nodes=Array.from({length:9},(_,i)=>({id:String(i),name:'SECRET_NAME',point:{lat:23.4+i/100,lng:120.4}}));
 const groups=routeGoogleGroups(nodes);assert.equal(groups.length,2);assert.deepEqual(groups.map(g=>[g.from,g.to]),[[1,5],[5,9]]);
 const first=new URL(groups[0].url),second=new URL(groups[1].url);
 assert.equal(first.searchParams.get('destination'),second.searchParams.get('origin'));assert.equal(first.searchParams.get('waypoints').split('|').length,3);
 assert.equal(first.searchParams.get('travelmode'),'two-wheeler');assert.ok(groups.every(g=>!g.url.includes('SECRET_NAME')));
 assert.equal(new URL(routePinUrl(nodes[0].point)).searchParams.get('query'),'23.4,120.4');assert.equal(routeGoogleGroups(nodes.slice(0,1)).length,0);
});
test('larger selection keeps all households and specified start',()=>{
 const nodes=Array.from({length:15},(_,i)=>({id:String(i),point:{lat:23.4+i/100,lng:120.4+i/100}}));
 const result=suggestedRoute(nodes,'12');assert.equal(result[0].id,'12');assert.equal(new Set(result.map(x=>x.id)).size,15);
});
