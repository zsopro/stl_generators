import test from "node:test";
import assert from "node:assert/strict";
import {assessMeshPrintability} from "../quality_assessment_engine/adapters/meshPrintabilityAdapter.js";
const tetra={positions:new Float64Array([0,0,0,10,0,0,0,10,0,0,0,10]),indices:new Uint32Array([0,2,1,0,1,3,0,3,2,1,2,3]),vertexCount:4,triangleCount:4};
test("printability preflight never passes with an unconfirmed unit",()=>{
 const result=assessMeshPrintability(tetra);
 assert.equal(result.status,"incomplete");
 assert.equal(result.metrics.unitConfirmed,false);
 assert.ok(result.findings.some(x=>x.id==="printability.unit-unconfirmed"));
});
test("printability preflight records component assessment states and limitations",()=>{
 const result=assessMeshPrintability(tetra,{unit:"mm",minWallThickness:.1});
 assert.ok(["pass","warning","blocked","incomplete"].includes(result.status));
 assert.equal(result.metrics.unitConfirmed,true);
 assert.equal(result.profile.id,"manufacturing.printability.preflight.v1");
 assert.ok(result.coverage.unsupported.includes("slicer-wall-paths"));
});
