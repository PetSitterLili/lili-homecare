import assert from 'node:assert/strict';
import {safeProfileUrl,readProfile} from '../docs/workspace-model.mjs';

const direct='https://chat.line.biz/U0123456789abcdef0123456789abcdef/chat/Ufedcba9876543210fedcba9876543210/';
const groupDirect='https://chat.line.biz/U0123456789abcdef0123456789abcdef/chat/Cfedcba9876543210fedcba9876543210';
const group='https://line.me/ti/g2/Abc_def-12345678?utm_source=invitation&utm_medium=link_copy&utm_campaign=default';
assert.equal(safeProfileUrl(direct,'line'),direct.slice(0,-1));
assert.equal(safeProfileUrl(groupDirect,'line'),groupDirect);
assert.equal(safeProfileUrl(groupDirect+'/#','line'),groupDirect);
assert.equal(readProfile({lineUrl:groupDirect}).lineUrl,groupDirect);
assert.equal(safeProfileUrl(group,'line'),group);
assert.equal(safeProfileUrl('https://line.me/R/ti/g/Abcdefgh12345678','line'),'https://line.me/R/ti/g/Abcdefgh12345678');
assert.equal(readProfile({lineUrl:group}).lineUrl,group);
for(const unsafe of ['http://line.me/ti/g2/Abcdefgh12345678','https://line.me.evil.example/ti/g2/Abcdefgh12345678','https://line.me/ti/p/Abcdefgh12345678','https://line.me/ti/g2/short','https://line.me/ti/g2/Abcdefgh12345678#fragment','javascript:alert(1)'])assert.equal(safeProfileUrl(unsafe,'line'),'');
for(const unsafe of [groupDirect.replace('https:','http:'),groupDirect.replace('chat.line.biz','chat.line.biz.evil.example'),groupDirect.replace('/chat/C','/chat/X'),groupDirect.replace('/chat/C','/chat/C0'),groupDirect+'/else',groupDirect+'?next=https://evil.example',groupDirect.replace('chat.line.biz','evil.example@chat.line.biz')])assert.equal(safeProfileUrl(unsafe,'line'),'');
console.log('line-url tests passed');
