import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentProfileRegistry, validateAssessmentProfile } from "../quality_assessment_engine/core/assessmentProfileRegistry.js";

const profile=(overrides={})=>({
 id:"mesh.geometry",version:1,domain:"geometry.mesh",label:"Alap hálóellenőrzés",
 requiredInputs:["positions","indices"],supportedChecks:["topology"],parameters:{maxTriangles:1000},
 ...overrides
});

test("profile registry stores immutable, versioned profiles",()=>{
 const registry=createAssessmentProfileRegistry();
 const stored=registry.register(profile());
 assert.equal(registry.size,1);
 assert.equal(registry.get("mesh.geometry",1).label,"Alap hálóellenőrzés");
 assert.ok(Object.isFrozen(stored));
 assert.ok(Object.isFrozen(stored.parameters));
 assert.equal(stored.calibration.status,"uncalibrated");
 assert.equal(stored.scoreEnabled,false);
 assert.equal(registry.has("mesh.geometry",1),true);
});

test("profile versions coexist and latest lookup is deterministic",()=>{
 const registry=createAssessmentProfileRegistry();
 registry.register(profile({version:1,label:"Első verzió"}));
 registry.register(profile({version:2,label:"Második verzió"}));
 assert.equal(registry.get("mesh.geometry").version,2);
 assert.equal(registry.get("mesh.geometry",1).version,1);
 assert.equal(registry.list({domain:"geometry.mesh"}).length,2);
 assert.equal(registry.list({domain:"image.raster"}).length,0);
});

test("invalid and duplicate profiles are rejected",()=>{
 const registry=createAssessmentProfileRegistry();
 assert.equal(validateAssessmentProfile(profile({version:0})).valid,false);
 assert.equal(validateAssessmentProfile(profile({scoreEnabled:true})).valid,false);
 assert.equal(validateAssessmentProfile(profile({calibration:{status:"validated"}})).valid,false);
 assert.throws(()=>registry.register(profile({parameters:{bad:()=>true}})),/JSON-kompatibilis/);
 registry.register(profile());
 assert.throws(()=>registry.register(profile()),/már regisztrálva/);
});

test("registry does not retain caller-owned mutable profile data",()=>{
 const registry=createAssessmentProfileRegistry();
 const input=profile();
 const stored=registry.register(input);
 input.parameters.maxTriangles=9999;
 input.requiredInputs.push("mutated");
 assert.equal(stored.parameters.maxTriangles,1000);
 assert.deepEqual(stored.requiredInputs,["positions","indices"]);
});
