import test from "node:test";
import assert from "node:assert/strict";
import {buildSvgContourExtrusionAsset} from "../js/imageSvgExtrusionBuilder.js";
import {validateClosedTriangleMesh} from "../js/parametric3d/geometryValidation.js";
const square=(x0,y0,x1,y1)=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
test("SVG contour extrusion builds a closed colored solid",()=>{
 const result=buildSvgContourExtrusionAsset([{name:"red square",color:"#ff0000",rings:[{role:"outer",points:square(0,0,20,20)}]}],{thicknessMm:3});
 const mesh=result.asset.meshes[0];
 assert.equal(mesh.materials[0].color,"#FF0000");
 assert.equal(result.report.solidCount,1);
 assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});
test("SVG contour extrusion preserves a hole and rejects invalid thickness",()=>{
 const result=buildSvgContourExtrusionAsset([{rings:[{role:"outer",points:square(0,0,30,30)},{role:"hole",points:square(10,10,20,20)}]}],{thicknessMm:2});
 assert.equal(validateClosedTriangleMesh(result.asset.meshes[0]).valid,true);
 assert.ok(result.report.triangleCount>24);
 assert.throws(()=>buildSvgContourExtrusionAsset([{rings:[{role:"outer",points:square(0,0,10,10)}]}],{thicknessMm:0}),/thickness/);
});

test("SVG contour solids retain distinct colors for multi-material 3MF export",async()=>{
 const {exportGenericAssetTo3MF}=await import("../js/threeMFGenericExporter.js");
 const result=buildSvgContourExtrusionAsset([
  {name:"red",color:"#FF0000",rings:[{role:"outer",points:square(0,0,10,10)}]},
  {name:"blue",color:"#0000FF",rings:[{role:"outer",points:square(12,0,22,10)}]}
 ],{thicknessMm:2});
 const exported=await exportGenericAssetTo3MF(result.asset);
 assert.equal(exported.metadata.materialCount,2);
 assert.equal(exported.metadata.meshCount,2);
 assert.ok(exported.blob.size>100);
});

test("SVG contour extrusion maps side walls correctly when holes precede their outer ring",()=>{
 const result=buildSvgContourExtrusionAsset([{rings:[
  {id:"hole-first",role:"hole",points:square(10,10,20,20)},
  {id:"outer-second",role:"outer",points:square(0,0,30,30)}
 ]}],{thicknessMm:2});
 assert.equal(validateClosedTriangleMesh(result.asset.meshes[0]).valid,true);
});
