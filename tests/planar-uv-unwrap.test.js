import test from "node:test";
import assert from "node:assert/strict";
import {unwrapPlanarFaces} from "../js/texture/planarUvUnwrap.js";
test("planar unwrap creates independent valid UV islands and preserves per-corner attributes",()=>{
 const source={positions:[0,0,0,2,0,0,0,2,0,2,2,0],indices:[0,1,2,1,3,2],
  normals:[0,0,1,0,0,1,0,0,1,0,0,1],uvs:null,uv2:[.1,.1,.9,.1,.1,.9,.2,.2,.8,.2,.2,.8],
  vertexColors:[255,0,0,255,0,255,0,255,0,0,255,255,255,255,0,255],triangleMaterials:[0,1],materials:[{name:"A"},{name:"B"}]};
 const result=unwrapPlanarFaces(source,{padding:.02}),mesh=result.mesh;
 assert.equal(result.report.method,"per-face-planar");
 assert.equal(result.report.uvIslandCount,2);
 assert.equal(mesh.positions.length,18);
 assert.equal(mesh.indices.length,6);
 assert.equal(mesh.uvs.length,12);
 assert.deepEqual(mesh.triangleMaterials,[0,1]);\n assert.equal(mesh.uv2.length,12);
 assert.deepEqual(mesh.vertexColors,[255,0,0,255,0,255,0,255,0,0,255,255,0,255,0,255,255,255,0,255,0,0,255,255]);
 for(const uv of mesh.uvs)assert.ok(Number.isFinite(uv)&&uv>=0&&uv<=1);
});
test("planar unwrap rejects degenerate triangles and invalid indices",()=>{
 assert.throws(()=>unwrapPlanarFaces({positions:[0,0,0,1,0,0,2,0,0],indices:[0,1,2]}),/degenerate/);
 assert.throws(()=>unwrapPlanarFaces({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,4]}),/invalid vertex/);
});
