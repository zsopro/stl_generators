import test from "node:test";
import assert from "node:assert/strict";
import {packUvIslands} from "../js/texture/uvIslandPacker.js";
const mesh=()=>({positions:[0,0,0,1,0,0,0,1,0, 2,0,0,3,0,0,2,1,0],
 indices:[0,1,2,3,4,5],uvs:[0,0,1,0,0,1, 2,0,3,0,2,1],
 normals:[0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],uv2:[.1,.1,.9,.1,.1,.9,.2,.2,.8,.2,.2,.8],
 vertexColors:[255,0,0,255,0,255,0,255,0,0,255,255,255,255,0,255,0,255],
 triangleMaterials:[0,1],materials:[{name:"A"},{name:"B"}]});
test("packs independent UV islands into padded 0..1 atlas and preserves geometry/material data",()=>{
 const source=mesh(),result=packUvIslands(source,{padding:.02}),out=result.mesh;
 assert.equal(result.report.islandCount,2);assert.equal(result.report.packed,true);
 assert.equal(out.positions.length/3,6);assert.deepEqual(out.indices,[0,1,2,3,4,5]);
 assert.deepEqual(out.positions,source.positions);assert.deepEqual(out.normals,source.normals);assert.deepEqual(out.uv2,source.uv2);
 assert.deepEqual(out.vertexColors,source.vertexColors);assert.deepEqual(out.triangleMaterials,source.triangleMaterials);
 for(const uv of out.uvs)assert.ok(uv>=0&&uv<=1);
 assert.ok(Math.min(...out.uvs)>=.02-1e-8);
 assert.ok(Math.max(...out.uvs)<=.98+1e-8);
});
test("joins triangles into one UV island only when their shared geometric edge is UV-continuous",()=>{
 const source={positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2],uvs:[0,0,1,0,0,1,1,1]};
 const result=packUvIslands(source);
 assert.equal(result.report.islandCount,1);
 assert.equal(result.mesh.indices.length,6);
});
test("rejects missing UVs, invalid indices and invalid padding",()=>{
 assert.throws(()=>packUvIslands({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]}),/UV0/);
 assert.throws(()=>packUvIslands({...mesh(),indices:[0,1,9]}),/invalid mesh index/);
 assert.throws(()=>packUvIslands(mesh(),{padding:.5}),/padding/);
});

test("UV island packing handles a single large island without argument-spread limits",()=>{
 const segments=42002,positions=[],uvs=[],indices=[];
 positions.push(0,0,0);uvs.push(.5,.5);
 for(let i=0;i<segments;i++){const angle=i/segments*Math.PI*2,x=Math.cos(angle),y=Math.sin(angle);positions.push(x,y,0);uvs.push(.5+x*.45,.5+y*.45);}
 for(let i=1;i<segments-1;i++)indices.push(0,i,i+1);
 const result=packUvIslands({positions,indices,uvs});
 assert.equal(result.report.islandCount,1);
 assert.ok(Number.isFinite(result.report.atlasBounds.minU));
 assert.equal(result.mesh.uvs.length,(segments+1)*2);
});
