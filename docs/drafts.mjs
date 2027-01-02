
const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
export async function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open('lili-homecare',1);r.onupgradeneeded=()=>{r.result.createObjectStore('families',{keyPath:'id'});r.result.createObjectStore('photos');r.result.createObjectStore('settings');};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
export function storeDB(db){return {replaceBatchUnchanged(pairs){
 return new Promise((resolve,reject)=>{const tx=db.transaction('families','readwrite'),store=tx.objectStore('families');let mismatch=false,left=pairs.length;
 if(!left){tx.oncomplete=()=>resolve(true);return;}
 for(const {previous,next} of pairs){const read=store.get(previous.id);read.onsuccess=()=>{const v=read.result;if(!v||v.rev!==previous.rev||v.syncedRev!==previous.syncedRev||v.remote?.base!==previous.remote?.base||JSON.stringify(v.f)!==JSON.stringify(previous.f)){mismatch=true;tx.abort();return;}if(--left===0)for(const pair of pairs)store.put(pair.next);};}
 tx.oncomplete=()=>resolve(true);tx.onabort=()=>mismatch?resolve(false):reject(tx.error||Error('批次保存失敗'));tx.onerror=()=>{};
 });
},replaceCalendarUnchanged(previous,replacements){
 // One transaction validates the whole family set, then writes only the
 // confirmed target and any verified metadata-only corrections.
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('families','readwrite'),store=tx.objectStore('families'),read=store.getAll();let saved=false;
  read.onsuccess=()=>{
   const actual=new Map(read.result.map(r=>[r.id,r]));
   if(actual.size!==previous.length||previous.some(r=>JSON.stringify(actual.get(r.id))!==JSON.stringify(r)))return;
   for(const r of replacements)store.put(r);saved=true;
  };
  tx.oncomplete=()=>resolve(saved);tx.onabort=tx.onerror=()=>reject(tx.error||Error('預約核對保存失敗'));
 });
},replaceReviewedUnchanged(previous,next){
 // The explicit conflict action must not replace a newer record from another tab.
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('families','readwrite'),store=tx.objectStore('families'),read=store.get(previous.id);let saved=false;
  read.onsuccess=()=>{if(JSON.stringify(read.result)===JSON.stringify(previous)){store.put(next);saved=true;}};
  tx.oncomplete=()=>resolve(saved);tx.onabort=tx.onerror=()=>reject(tx.error||Error('家庭保存失敗'));
 });
},replaceUnchanged(previous,next){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('families','readwrite'),store=tx.objectStore('families'),read=store.get(previous.id);let saved=false;
  read.onsuccess=()=>{const v=read.result;if(v&&v.rev===previous.rev&&v.syncedRev===previous.syncedRev&&v.remote?.base===previous.remote?.base&&JSON.stringify(v.f)===JSON.stringify(previous.f)){store.put(next);saved=true;}};
  tx.oncomplete=()=>resolve(saved);tx.onabort=tx.onerror=()=>reject(Error('家庭保存失敗'));
 });
},async getOrInsert(kind,key,value){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(kind,'readwrite'),store=tx.objectStore(kind),read=store.get(key);
  let result;read.onsuccess=()=>{result=read.result??value;if(read.result===undefined)store.add(value,key);};
  tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('無法保存設定'));
 });
},async all(){return request(db.transaction('families').objectStore('families').getAll());},async get(kind,key){return request(db.transaction(kind).objectStore(kind).get(key));},async put(kind,value,key){return new Promise((ok,no)=>{const tx=db.transaction(kind,'readwrite');tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error||Error('儲存中斷'));const os=tx.objectStore(kind);if(key===undefined)os.put(value);else os.put(value,key);});}};}
