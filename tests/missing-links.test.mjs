import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fresh,matchesProfile,defaultFamilyFilters} from '../docs/workspace-model.mjs';
test('missing link filters use validated stored links, OR within group, AND with other filters',()=>{
 const line='https://chat.line.biz/U'+'a'.repeat(32)+'/chat/U'+'b'.repeat(32),map='https://maps.app.goo.gl/Example123';
 const f=(profile={})=>({...fresh(),profile});
 const onlyLine=f({lineUrl:line}),onlyMap=f({mapUrl:map}),both=f({lineUrl:line,mapUrl:map}),neither=f(),invalid=f({lineUrl:'https://example.com',mapUrl:'javascript:alert(1)'});
 for(const [row,l,m] of [[onlyLine,false,true],[onlyMap,true,false],[both,false,false],[neither,true,true],[invalid,true,true]]){
   assert.equal(matchesProfile(row,{missingLink:['line']}),l);assert.equal(matchesProfile(row,{missingLink:['map']}),m);assert.equal(matchesProfile(row,{missingLink:['line','map']}),l||m);
 }
 assert.equal(matchesProfile({...neither,clientRisk:{status:'watch'}},{...defaultFamilyFilters(),missingLink:['line']}),false);
 assert.equal(matchesProfile(neither,{missingLink:['line'],km:['5']}),false);
 assert.equal(matchesProfile({...neither,contact:{address:'嘉義市西區樣本路'}},{missingLink:['map']}),true);
 assert.equal(matchesProfile(both,defaultFamilyFilters()),true);
});
