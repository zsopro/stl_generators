import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAsset} from "../js/genericAssetCore.js";
import {generateMeshLods} from "../js/meshLodGenerator.js";
test("LOD generator creates independent deterministic levels with honest reduction reports",()=>{
 const asset=createGenericAsset({id:"lod-source",unit:"mm",meshes:[{positions:[0,0,0,.001,0,0,1,0,0,0,1,0],indices:[0,2,3,1,3,2]}]});
 const result=generateMeshLods(asset,{levels:[{id:"near",targetRatio:.8,maxErrorMm:.01},{id:"far",targetRatio:.5,maxErrorMm:.02}]});
 assert.equal(result.levels.length,2);
 assert.equal(result.levels[0].asset.id,"lod-source-near");
 assert.equal(result.levels[0].report.errorBoundVerified,true);
 assert.equal(typeof result.levels[1].targetReached,"boolean");
 assert.equal(asset.meshes[0].positions.length,12);
});
test("LOD generator rejects duplicate IDs and invalid empty levels",()=>{
 const asset=createGenericAsset({id:"lod-source",meshes:[{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]}]});
 assert.throws(()=>generateMeshLods(asset,{levels:[]}),/LOD/);
 assert.throws(()=>generateMeshLods(asset,{levels:[{id:"same",targetRatio:.5,maxErrorMm:.1},{id:"same",targetRatio:.3,maxErrorMm:.2}]}),/egyedi/);
});

test("LOD generator aggregates progress across all generated levels",()=>{
 const asset=createGenericAsset({id:"lod-progress",meshes:[{positions:[0,0,0,.001,0,0,1,0,0,0,1,0],indices:[0,2,3,1,3,2]}]});
 const progress=[];
 generateMeshLods(asset,{levels:[{id:"near",targetRatio:.8,maxErrorMm:.01},{id:"far",targetRatio:.5,maxErrorMm:.02}],onProgress:item=>progress.push(item)});
 assert.ok(progress.length>=4);
 assert.ok(progress.some(item=>item.stage.startsWith("near")));
 assert.ok(progress.some(item=>item.stage.startsWith("far")));
 assert.ok(progress.every(item=>item.progress>=0&&item.progress<=100));
});
