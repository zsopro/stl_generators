import test from "node:test";
import assert from "node:assert/strict";
import {computeVertexNormalsChunked} from "../js/meshNormals.js";
import {importMeshInWorker} from "../js/meshImportWorkerClient.js";

test("chunked normal generation produces normalized area-weighted normals",async()=>{
 const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0,1,1,0]),indices:new Uint32Array([0,1,2,1,3,2])};
 const phases=[];
 const normals=await computeVertexNormalsChunked(mesh,{chunkTriangles:1,onProgress:p=>phases.push(p.phase),yieldControl:async()=>{}});
 assert.equal(normals.length,12);
 for(let i=0;i<normals.length;i+=3)assert.ok(Math.abs(Math.hypot(normals[i],normals[i+1],normals[i+2])-1)<1e-6);
 assert.ok(phases.includes("faces")&&phases.includes("normalize"));
});

test("chunked normal generation is cancellable between chunks",async()=>{
 const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2,0,1,2])};
 await assert.rejects(computeVertexNormalsChunked(mesh,{chunkTriangles:1,shouldCancel:()=>true,yieldControl:async()=>{}}),{name:"AbortError"});
});

test("worker client reports progress and resolves transferred result",async()=>{
 const previous=globalThis.Worker;
 class FakeWorker{
  constructor(){FakeWorker.instance=this;}
  postMessage(message){this.request=message;}
  terminate(){this.terminated=true;}
 }
 globalThis.Worker=FakeWorker;
 try{
  const progress=[];
  const promise=importMeshInWorker(new Blob(["mesh"]),{tolerant:true},{onProgress:p=>progress.push(p)});
  const worker=FakeWorker.instance,id=worker.request.id;
  worker.onmessage({data:{id,type:"progress",progress:45,stage:"Geometria"}});
  worker.onmessage({data:{id,type:"result",result:{mesh:{vertexCount:3}}}});
  assert.deepEqual(await promise,{mesh:{vertexCount:3}});
  assert.equal(progress[0].progress,45);
  assert.equal(worker.terminated,true);
 }finally{if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;}
});

test("worker client abort terminates worker and rejects with AbortError",async()=>{
 const previous=globalThis.Worker;
 class FakeWorker{
  constructor(){FakeWorker.instance=this;}
  postMessage(message){this.messages=[...(this.messages||[]),message];}
  terminate(){this.terminated=true;}
 }
 globalThis.Worker=FakeWorker;
 try{
  const controller=new AbortController();
  const promise=importMeshInWorker(new Blob(["mesh"]),{},{signal:controller.signal});
  const worker=FakeWorker.instance;
  controller.abort();
  await assert.rejects(promise,{name:"AbortError"});
  assert.equal(worker.messages.at(-1).type,"cancel");
  assert.equal(worker.terminated,true);
 }finally{if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;}
});

test("worker error preserves cancellation semantics",async()=>{
 const previous=globalThis.Worker;
 class FakeWorker{
  constructor(){FakeWorker.instance=this;}
  postMessage(message){this.request=message;}
  terminate(){}
 }
 globalThis.Worker=FakeWorker;
 try{
  const promise=importMeshInWorker(new Blob(["mesh"]),{});
  const worker=FakeWorker.instance;
  worker.onmessage({data:{id:worker.request.id,type:"error",name:"AbortError",message:"Cancelled"}});
  await assert.rejects(promise,{name:"AbortError"});
 }finally{if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;}
});
