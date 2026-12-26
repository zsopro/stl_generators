import test from "node:test";
import assert from "node:assert/strict";
import {convertFilesBatch,planBatchConversion} from "../js/conversion/batchConversion.js";
function file(text,name){const b=new Blob([text]);Object.defineProperty(b,"name",{value:name});return b;}
const obj=["v 0 0 0","v 1 0 0","v 0 1 0","vt 0 0","vt 1 0","vt 0 1","vn 0 0 1","usemtl Blue","f 1/1/1 2/2/1 3/3/1"].join("\n");
test("batch plan validates source collection and normalizes target extension",()=>{assert.equal(planBatchConversion([file(obj,"a.obj")],".ply").targetFormat,"ply");assert.throws(()=>planBatchConversion([],"ply"),/Legalább egy/);});
test("batch conversion exports supported assets and reports target attribute losses",async()=>{const events=[];const result=await convertFilesBatch([file(obj,"part.obj")],"ply",{onProgress:e=>events.push(e)});assert.equal(result.successful,1);assert.equal(result.failed,0);assert.ok(result.results[0].blob instanceof Blob);assert.equal(result.results[0].filename,"part.ply");assert.ok(result.results[0].lossReport.losses.some(x=>x.attribute==="uv"));assert.equal(events[0].ratio,1);});
test("batch conversion isolates invalid inputs without discarding successful items",async()=>{const result=await convertFilesBatch([file(obj,"good.obj"),file("not a mesh","bad.stl")],"stl");assert.equal(result.successful,1);assert.equal(result.failed,1);assert.equal(result.results[1].status,"failed");assert.match(result.results[1].error,/Nem támogatott|nem tartalmaz|Nem sikerült|túl rövid/i);});
test("batch conversion stops before processing when aborted",async()=>{const controller=new AbortController();controller.abort();await assert.rejects(()=>convertFilesBatch([file(obj,"part.obj")],"ply",{signal:controller.signal}),{name:"AbortError"});});
