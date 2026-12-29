import test from "node:test";
import assert from "node:assert/strict";
import {buildImageReliefAsset,buildColorImageReliefAsset} from "../js/imageReliefAssetBuilder.js";
import {validateClosedTriangleMesh} from "../js/parametric3d/geometryValidation.js";

function raster(width,height,paint){
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){rgba[i*4]=255;rgba[i*4+1]=255;rgba[i*4+2]=255;rgba[i*4+3]=255;}
 paint?.(rgba,width,height);
 return {width,height,rgba};
}
test("image relief creates a validated millimetre Generic Asset",()=>{
 const source=raster(24,24,(rgba,w,h)=>{for(let y=5;y<19;y++)for(let x=5;x<19;x++){const i=(y*w+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=32;}});
 const result=buildImageReliefAsset(source,{widthMm:60,baseThicknessMm:2,reliefDepthMm:4,maxGridSize:64});
 assert.equal(result.report.status,"pass");
 assert.equal(result.asset.unit,"mm");
 assert.equal(result.asset.meshes.length,1);
 assert.ok(result.report.triangleCount>0);
 assert.equal(result.asset.metadata.generator,"image-relief-v1");
});
test("transparent image background becomes a closed cutout rather than a full rectangle",()=>{
 const source=raster(24,24,(rgba,w,h)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i+3]=(x>=6&&x<18&&y>=6&&y<18)?255:0;rgba[i]=rgba[i+1]=rgba[i+2]=220;}
 });
 const result=buildImageReliefAsset(source,{backgroundMode:"transparent",alphaThreshold:16,maxGridSize:64});
 assert.equal(result.report.status,"pass");
 assert.ok(result.report.cutoutDiagnostics.cutoutCellCount>0);
 assert.ok(result.report.cutoutDiagnostics.solidCellCount>0);
});
test("image relief validates raster channels and physical dimensions",()=>{
 assert.throws(()=>buildImageReliefAsset({width:2,height:2,rgba:new Uint8Array(4)}),/RGBA buffer/);
 assert.throws(()=>buildImageReliefAsset(raster(8,8),{widthMm:0}),/dimensions/);
 assert.throws(()=>buildImageReliefAsset(raster(8,8),{backgroundMode:"magic"}),/backgroundMode/);
});
test("color image relief creates a base plate and independently closed material regions",()=>{
 const source=raster(24,24,(rgba,w,h)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(x<12){rgba[i]=240;rgba[i+1]=24;rgba[i+2]=24;}else{rgba[i]=24;rgba[i+1]=48;rgba[i+2]=240;}}
 });
 const result=buildColorImageReliefAsset(source,{widthMm:48,baseThicknessMm:2,layerThicknessMm:.25,joinOverlapMm:.03,reliefDepthMm:.8,maxColors:4,maxGridSize:64});
 assert.equal(result.report.status,"pass");
 assert.equal(result.asset.unit,"mm");
 assert.equal(result.report.colorCount,2);
 assert.equal(result.asset.meshes.length,3);
 assert.deepEqual(result.asset.meshes.map(mesh=>mesh.materials[0].color).slice(1).sort(),["#1830F0","#F01818"]);
 assert.equal(result.asset.meshes[0].materials[0].color,"#FFFFFF");
 assert.ok(result.asset.meshes.every(mesh=>mesh.indices.length>0&&mesh.positions.length>0));
 assert.equal(result.asset.metadata.generator,"color-image-relief-v1");
});
test("color relief 64x64 manufacturing fixture keeps every material mesh closed and consistently wound",()=>{
 const source=raster(64,64,(rgba,w,h)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;
   if(x<32){rgba[i]=240;rgba[i+1]=24;rgba[i+2]=24;}else{rgba[i]=24;rgba[i+1]=48;rgba[i+2]=240;}
  }
 });
 const result=buildColorImageReliefAsset(source,{widthMm:100,heightMm:100,baseThicknessMm:2,layerThicknessMm:.25,joinOverlapMm:.03,reliefDepthMm:1.2,maxColors:2,maxGridSize:384});
 assert.equal(result.asset.meshes.length,3);
 for(const mesh of result.asset.meshes){
  const validation=validateClosedTriangleMesh(mesh);
  assert.equal(validation.valid,true,mesh.name+": "+JSON.stringify(validation));
  assert.equal(validation.boundaryEdges,0);
  assert.equal(validation.inconsistentEdges,0);
 }
});
test("color image relief validates palette and image budgets",()=>{
 assert.throws(()=>buildColorImageReliefAsset(raster(8,8),{maxColors:1}),/maxColors/);
 assert.throws(()=>buildColorImageReliefAsset(raster(8,8),{maxPixels:32}),/pixel budget/);
 const invalid=raster(8,8);invalid.rgba=Float32Array.from(invalid.rgba);invalid.rgba[0]=NaN;assert.throws(()=>buildColorImageReliefAsset(invalid),/RGBA channels/);
});
