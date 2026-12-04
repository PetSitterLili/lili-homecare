import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../docs/workspace-model.mjs';
test('explicit and unlabeled personality descriptions',()=>{
const fixture="預約照護表（請複製填寫後回傳）\n1️⃣ 服務日期：2027/2/4-8\n2️⃣ 每日服務次數： 每天一次 中午（早也可）\n每天1次（偏好：早/中/晚） / 早晚各1次\n到府採彈性時段安排：早\n早07:00～10:00 / 晚16:00～21:00\n早晚兩次將間隔至少7小時，避免過於接近～\n(*) 服務前一天或當天會提前告知預計抵達時間\n3️⃣ 服務地點：https://maps.app.goo.gl/Example123?g_st=ic\n請提供地址或Google地標連結\n（車程加成請參照價目表）\n4️⃣ 毛孩基本資料：\n1. 小甲（2歲 已結紮 布偶貓 女生 大剌剌 喜歡摸摸）\n2. 小乙（2歲 男生 已結紮 米克斯 尾巴ㄑ字型 比較容易緊張 會躲）\n3. 小丙（2歲 男生 已結紮 和小乙同胎 尾巴一顆球）\n名字、品種花色、年齡、性別、結紮狀況、健康狀況及個性\n(*) 請註明有無慢性病狀況\n5️⃣ 預約服務：1.\n① 喵寶生活照護\n② 喵寶陪伴專案（含生活照顧）\n③ 犬寶生活照顧\n④ 犬寶散步放風（含生活照顧）\n⑤ 加購餵藥（依情況報價）\n(*) 不同日期可穿插搭配不同服務方案喲！\n6️⃣ 毛孩活動空間：整棟跑\n請簡述或提供環境照片\n7️⃣ 免費家訪安排：12/8 12/9 12/11 上午9:30-12:00\n服務前安排10～30分鐘家訪，認識毛孩並交接照護細節\n請提供2～3個方便時段，例如10/10 15:00、10/11白天皆可\n8️⃣ 家長稱呼與手機：測試家長 0900000000\n9️⃣ 從哪裡認識ㄌㄌ？或推薦人是誰呢？💞 推薦人：測試推薦";
const p=model.parseNewClientForm(fixture);
assert.equal(p.pets[0].personality,'大剌剌 喜歡摸摸');
assert.equal(p.pets[1].personality,'比較容易緊張 會躲');
assert.equal(p.pets[2].personality,'');
assert.ok(p.pets[1].intro.includes('尾巴ㄑ字型'),'appearance remains in original');
assert.ok(p.pets[2].intro.includes('同胎'),'unknown traits stay unclassified');
assert.ok(p.pets.every(x=>x.health===''),'no inferred health');
assert.equal(model.intakePersonality('小甲(2歲 女生 不太親人 不喜歡抱)', '小甲'),'不太親人 不喜歡抱');
assert.equal(model.intakePersonality('小甲(2歲 女生 個性：慢熟，喜歡摸摸)', '小甲'),'慢熟，喜歡摸摸');
assert.equal(model.intakePersonality('小甲(2歲 女生 尾巴一顆球)', '小甲'),'');
assert.equal(model.intakePersonality('小甲(2歲 女生 過敏 喜歡逗貓棒)', '小甲'),'喜歡逗貓棒');
assert.equal(model.intakePersonality('小甲(2歲 女生 尾巴容易緊張時會甩)', '小甲'),'');
assert.equal(model.intakePersonality('小甲,虎斑貓,3歲,慢熟','小甲'),'慢熟');

});
