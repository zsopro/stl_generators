import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAsset} from "../js/genericAssetCore.js";
import {estimateMeshWorkingSet,formatWorkingSetBytes} from "../js/meshWorkingSetBenchmark.js";
const asset=()=>createGenericAsset({id:"memory-source",meshes:[{positions:new Float32Array(9),indices:new Uint32Array([0,1,2]),normals:new Float32Array(9),uvs:new Float32Array(6),vertexColors:new Uint8Array(12)}]});
test("working-set estimator counts retained CPU arrays and renderer buffers",()=>{
 const source=asset(),lod=asset();
 const result=estimateMeshWorkingSet(source,{lodAssets:[lod]});
 assert.equal(result.sourceCpuBytes,36+12+36+24+12);
 assert.equal(result.lodCpuBytes,result.sourceCpuBytes);
 assert.equal(result.gpuUploadBytes,(36+12+36+24+12)*2);
 assert.equal(result.lodCount,1);
 assert.equal(result.measurement,"deterministic-buffer-estimate");
});
test("working-set estimator validates multipliers and formats readable byte units",()=>{
 assert.throws(()=>estimateMeshWorkingSet(asset(),{rendererCopies:5}),/multipliers/);
 assert.throws(()=>estimateMeshWorkingSet(null),/source Generic Asset/);
 assert.equal(formatWorkingSetBytes(1024),"1.00 KiB");
 assert.equal(formatWorkingSetBytes(1024*1024),"1.00 MiB");
});
