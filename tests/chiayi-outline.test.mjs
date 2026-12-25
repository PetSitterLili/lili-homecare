import test from 'node:test';
import assert from 'node:assert/strict';
import {chiayiAreas} from '../docs/chiayi-outline.mjs';
import {chiayiCityFrame} from '../docs/route-ui.mjs';
import {routeLayout,suggestedRoute,routeLength} from '../docs/route-planner.mjs';
test('public Chiayi districts cover city and county with closed geographic rings',()=>{
 assert.deepEqual(chiayiAreas.filter(a=>a.city).map(a=>a.name).sort(),['東區','西區']);
 assert.equal(chiayiAreas.filter(a=>!a.city).length,18);
 for(const area of chiayiAreas){
  assert.ok(area.rings.length);
  for(const ring of area.rings){
   assert.ok(ring.length>=4);
   assert.deepEqual(ring[0],ring.at(-1));
   assert.ok(ring.every(([lng,lat])=>lng>119.9&&lng<121.1&&lat>23&&lat<24));
  }
 }
});
test('local route full city context uses exactly the same projection, no route reorder or length change',()=>{
 const nodes=[{id:'A',point:{lat:23.46,lng:120.44}},{id:'B',point:{lat:23.49,lng:120.45}},{id:'C',point:{lat:23.51,lng:120.45}}];
 const before=JSON.stringify(nodes),len=routeLength(nodes),frame=chiayiCityFrame(nodes);
 assert.equal(frame.length,2);
 const full=routeLayout(nodes,350,300,frame),zoom=routeLayout(nodes,350,300);
 assert.ok(full.scale<zoom.scale);
 for(const a of chiayiAreas.filter(a=>a.city))for(const ring of a.rings)for(const [lng,lat] of ring){
  const p=full.project({lng,lat});
  assert.ok(p.x>=39.9&&p.x<=310.1&&p.y>=39.9&&p.y<=260.1);
 }
 for(const p of full.pins){assert.deepEqual({x:p.x,y:p.y},full.project(nodes.find(n=>n.id===p.id).point));}
 assert.ok(full.project({lat:23.51,lng:120.45}).y<full.project({lat:23.46,lng:120.45}).y);
 assert.equal(JSON.stringify(nodes),before);assert.equal(routeLength(nodes),len);
 assert.deepEqual(chiayiCityFrame([{id:'far',point:{lat:23.46,lng:120.78}}]),[]);
});
