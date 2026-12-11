import test from "node:test";
import assert from "node:assert/strict";
import { M06_VECTOR_HANDOFF_KEY, storeM06VectorHandoff, consumeM06VectorHandoff } from "../js/vector/m06ImportBridge.js";

function memoryStorage() {
  const values = new Map();
  return { getItem:key=>values.get(key)??null, setItem:(key,value)=>values.set(key,String(value)), removeItem:key=>values.delete(key), has:key=>values.has(key) };
}
const sample={version:9,name:"M06 teszt",width:100,height:100,objects:[{id:"v1",type:"compoundPath",rings:[{id:"1",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}],analysisSource:{kind:"m06-image-analysis",regionId:1,ringId:1,role:"outer"}}]};

test("M06.10 handoff stores a versioned, expiring Vector Document and consumes it once",()=>{
  const storage=memoryStorage();
  storeM06VectorHandoff(storage,sample,1000);
  assert.equal(consumeM06VectorHandoff(storage,2000).objects.length,1);
  assert.equal(storage.getItem(M06_VECTOR_HANDOFF_KEY),null);
  assert.equal(consumeM06VectorHandoff(storage,2000),null);
});
test("M06.10 handoff rejects expired and malformed payloads",()=>{
  const storage=memoryStorage();
  storeM06VectorHandoff(storage,sample,1000);
  assert.throws(()=>consumeM06VectorHandoff(storage,400000),/lejárt/);
  storage.setItem(M06_VECTOR_HANDOFF_KEY,"{");
  assert.throws(()=>consumeM06VectorHandoff(storage),/sérült JSON/);
});
test("M06.10 handoff rejects unsupported schema and malformed documents",()=>{
  const storage=memoryStorage();
  storage.setItem(M06_VECTOR_HANDOFF_KEY,JSON.stringify({schemaVersion:2,expiresAt:99999,document:sample}));
  assert.throws(()=>consumeM06VectorHandoff(storage,1),/hiányos vagy lejárt/);
});
