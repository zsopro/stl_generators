import test from "node:test";
import assert from "node:assert/strict";
import {createManufacturingJobStore,MANUFACTURING_JOB_STORE_KEY} from "../js/manufacturing/manufacturingJobStore.js";
const hash="a".repeat(64);
const job=(id,process="laser",artifacts=[])=>({schemaVersion:1,id,name:id,process,createdAt:"2026-12-27T00:00:00.000Z",
 source:{type:"vector-document",id:"source-"+id,version:9,hash},machineProfile:{id:"machine",version:"1.0"},materialProfile:{id:"material",version:"1.0"},
 operations:[{id:"operation",type:process==="laser"?"laser-cut":"3d-print",objectIds:["object-1"]}],artifacts});
function memory(){let value=null;return{getItem(key){assert.equal(key,MANUFACTURING_JOB_STORE_KEY);return value;},setItem(key,next){assert.equal(key,MANUFACTURING_JOB_STORE_KEY);value=String(next);},removeItem(){value=null;}};}
test("M09 job archive persists, lists, filters and replaces jobs by stable ID",()=>{
 const storage=memory(),store=createManufacturingJobStore({storage,clock:()=>"2026-12-27T01:00:00.000Z"});
 assert.equal(store.persistent,true);store.save(job("laser-1"));store.save(job("3d-1","3d-print"));
 const updated=job("laser-1","laser",[{format:"svg",filename:"part.svg",sha256:hash}]);store.save(updated);
 assert.equal(store.list().length,2);assert.equal(store.list({process:"laser"}).length,1);
 assert.equal(store.get("laser-1").job.artifacts[0].format,"svg");
 assert.equal(store.get("missing"),null);
});
test("M09 job archive is bounded and removes/clears records",()=>{
 const store=createManufacturingJobStore({storage:memory(),maxJobs:2,clock:(()=>{let n=0;return()=>new Date(Date.UTC(2026,0,1,0,0,n++)).toISOString();})()});
 store.save(job("one"));store.save(job("two"));store.save(job("three"));
 assert.deepEqual(store.list().map(r=>r.job.id),["three","two"]);
 assert.equal(store.remove("two"),true);assert.equal(store.remove("two"),false);
 store.clear();assert.equal(store.list().length,0);
});
test("M09 job archive exports and imports a validated snapshot",()=>{
 const source=createManufacturingJobStore({storage:memory(),clock:()=>"2026-12-27T01:00:00.000Z"});
 source.save(job("laser-1"));source.save(job("3d-1","3d-print"));
 const target=createManufacturingJobStore({storage:memory()});
 assert.equal(target.importSnapshot(source.exportSnapshot(),{replace:true}).length,2);
 assert.equal(target.list({process:"3d-print"}).length,1);
 assert.throws(()=>target.importSnapshot("{broken"),/nem érvényes JSON/);
});
test("M09 job archive rejects invalid schema and invalid jobs",()=>{
 const store=createManufacturingJobStore({storage:memory()});
 assert.throws(()=>store.save({...job("bad"),source:{type:"vector-document",id:"x",version:9,hash:"bad"}}),/SHA-256/);
 assert.throws(()=>createManufacturingJobStore({storage:memory(),maxJobs:0}),/maximális elemszáma/);
});
