import test from "node:test";
import assert from "node:assert/strict";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";

const tetra={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};
test("accepts a closed, consistently oriented tetrahedron",()=>{
 const result=validateClosedTriangleMesh(tetra);
 assert.equal(result.valid,true);assert.equal(result.boundaryEdges,0);assert.equal(result.nonManifoldEdges,0);
 assert.ok(Math.abs(result.volumeMm3-1/6)<1e-9);
});
test("rejects open boundaries",()=>{
 assert.throws(()=>validateClosedTriangleMesh({positions:tetra.positions,indices:[0,2,1]}),/Nyitott él/);
});
test("rejects invalid indices and non-finite coordinates",()=>{
 assert.throws(()=>validateClosedTriangleMesh({...tetra,indices:[0,1,9]}),/Érvénytelen csúcsindex/);
 assert.throws(()=>validateClosedTriangleMesh({...tetra,positions:[NaN,...tetra.positions.slice(1)]}),/Nem véges koordináta/);
});
test("rejects duplicate and degenerate triangles",()=>{
 assert.throws(()=>validateClosedTriangleMesh({...tetra,indices:[...tetra.indices,0,2,1]}),/Duplikált háromszög/);
 assert.throws(()=>validateClosedTriangleMesh({positions:[0,0,0,1,0,0,2,0,0,0,1,0],indices:[0,1,2,0,2,3]}),/Degenerált háromszög/);
});
