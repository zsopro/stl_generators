import test from "node:test";
import assert from "node:assert/strict";
import {generateUv2Atlas} from "../js/texture/uv2Atlas.js";
import {bakeDirectionalLightmap} from "../js/texture/lightmapBaker.js";
import {bakeAmbientOcclusionLightmap} from "../js/texture/ambientOcclusionBaker.js";
import {auditMipBleed} from "../js/texture/mipBleedAudit.js";
import {createTextureAcceptanceAsset} from "../js/texture/textureAcceptanceModel.js";
const atlas=generateUv2Atlas(createTextureAcceptanceAsset({cell:32}).meshes[0],{resolution:256,paddingPixels:4,mipLevels:4}),levels=atlas.report.mipLevels;
test("mip-sized gutters keep lightmap and AO samples free of foreign texels",()=>{
 for(const bake of [bakeDirectionalLightmap(atlas.mesh,{resolution:256,paddingPixels:4,mipLevels:levels}),bakeAmbientOcclusionLightmap(atlas.mesh,{resolution:256,samples:4,paddingPixels:4,mipLevels:levels})]){
  const report=auditMipBleed(atlas.mesh,bake);
  assert.equal(report.auditedLevels,3);assert.equal(report.status,"pass");assert.equal(report.levels.length,4);
 }
});
test("a gutter not sized for the mip chain is reported as bleeding",()=>{
 const report=auditMipBleed(atlas.mesh,bakeDirectionalLightmap(atlas.mesh,{resolution:256,paddingPixels:4}),{levels});
 assert.equal(report.status,"fail");assert.equal(report.levels[0].contaminatedSamples,0);assert.ok(report.levels[3].maxForeignWeight>.2);
});
test("a truncated sample list never passes",()=>{
 const bake=bakeDirectionalLightmap(atlas.mesh,{resolution:256,paddingPixels:4,mipLevels:levels});
 assert.equal(auditMipBleed(atlas.mesh,bake,{maxSamples:200}).status,"incomplete");
});
test("baked texels line up with GPU texel centres",()=>{
 // Az u=0,5 határ egy 32-es textúrán pontosan a 16. texel bal éle.
 const mesh={positions:[0,0,0,1,0,0,1,1,0,0,1,0],indices:[0,1,2,0,2,3],uv2:[.5,0,1,0,1,1,.5,1]};
 const bake=bakeDirectionalLightmap(mesh,{resolution:32,paddingPixels:0});
 assert.equal(bake.coverage[5*32+15],0);assert.equal(bake.coverage[5*32+16],1);assert.equal(bake.coverage[5*32+31],1);
});
