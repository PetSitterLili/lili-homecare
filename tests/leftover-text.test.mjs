import test from 'node:test';
import assert from 'node:assert/strict';
import {leftoverText} from '../docs/plan-pdf.mjs';
test('leftover directions retain meaning and avoid duplicate subjects',()=>{
 for(const [value,expected] of [["剩食移到藍碗","如有剩食，移到藍碗"],["如有剩食，移到藍碗","如有剩食，移到藍碗"],["若剩食較多，每兩天清掉","若剩食較多，每兩天清掉"],["剩食較多才清掉","剩食較多才清掉"],["移出洗碗後放回","如有剩食，先移出，清洗碗具後再放回"],["清掉換新","如有剩食，清掉換新"],["剩食移到藍碗\n隔天倒掉","剩食移到藍碗\n隔天倒掉"],["",""]])assert.equal(leftoverText(value),expected);
});
