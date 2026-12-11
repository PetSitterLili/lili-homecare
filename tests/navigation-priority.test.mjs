import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fresh,readProfile,routeTarget,routeLinks,normalize,matchesProfile} from '../docs/workspace-model.mjs';
test('selected pin takes priority over address; unresolved links never use address',()=>{
 const addr='嘉義市西區範例路12號',short='https://maps.app.goo.gl/Example123',f=(mapUrl='',routeDestination='',address=addr)=>({contact:{address},profile:{mapUrl,routeDestination}});
 assert.equal(routeTarget(f()).destination,addr);
 assert.equal(routeTarget(f(short)).source,'link');
 assert.equal(routeTarget(f(short)).destination,'');
 assert.equal(routeLinks(f(short)).navigation,short);
 assert.equal(routeLinks(f(short)).baseline,'');
 assert.equal(routeLinks(f(short)).manual,true);
 assert.equal(routeTarget(f(short,'23.4,120.4')).destination,'23.4,120.4');
 for(const pin of ['23.4, 120.4','https://www.google.com/maps?q=23.4%2C120.4','https://maps.google.com?q=23.4%2C120.4&entry=gps','https://www.google.com/maps/place/23.4,120.4/@23.5,120.5,17z','https://www.google.com/maps/search/23.4,120.4','https://www.google.com/maps/place/Example/@23.5,120.5,17z/data=!3d23.4!4d120.4']){
  const r=routeLinks(f(pin));assert.equal(r.target.destination,'23.4,120.4');assert.equal(new URL(r.navigation).searchParams.get('destination'),'23.4,120.4');assert.equal(new URL(r.baseline).searchParams.get('destination'),'23.4,120.4');assert.equal(new URL(r.baseline).searchParams.get('origin'),'嘉義福容 VOCO');
 }
 assert.equal(routeTarget(f('https://www.google.com/maps/@23.4,120.4,17z')).blocked,true);
 assert.equal(routeTarget(f('https://example.com/')).blocked,true);
 assert.equal(routeTarget(f(short,'invalid')).blocked,true);
 assert.equal(routeTarget(f('https://www.google.com/maps?q='+encodeURIComponent(addr+' 門鎖密碼1234'))).blocked,true);
 assert.equal(routeTarget(f('https://www.google.com/maps?q='+encodeURIComponent('嘉義市西區其他路9號'))).source,'map-address');
 const sample=fresh();sample.contact.address=addr;sample.profile=readProfile({mapUrl:'23.4,120.4'});assert.equal(normalize(sample).contact.address,addr);assert.equal(routeTarget(normalize(sample)).destination,'23.4,120.4');assert.equal(matchesProfile(sample,{missingLink:['map']}),false);
});
