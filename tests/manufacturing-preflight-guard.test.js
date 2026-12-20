import test from "node:test";
import assert from "node:assert/strict";
import {isManufacturingPreflightFresh} from "../js/manufacturing/manufacturingPreflightGuard.js";

const hashSource=async value=>"sha:"+value.version;
const expected={machine:{id:"machine-a",version:"1"},material:{id:"material-a",version:"1"}};
const base={source:{version:1},expectedSourceHash:"sha:1",hashSource,
 machineProfile:expected.machine,materialProfile:expected.material,
 expectedMachineProfile:expected.machine,expectedMaterialProfile:expected.material};

test("preflight freshness accepts an unchanged source and unchanged normalized profiles",async()=>{
 assert.equal(await isManufacturingPreflightFresh(base),true);
});
test("preflight freshness rejects a changed source, machine profile or material profile",async()=>{
 assert.equal(await isManufacturingPreflightFresh({...base,source:{version:2}}),false);
 assert.equal(await isManufacturingPreflightFresh({...base,machineProfile:{...expected.machine,id:"machine-b"}}),false);
 assert.equal(await isManufacturingPreflightFresh({...base,materialProfile:{...expected.material,id:"material-b"}}),false);
});
test("preflight freshness rejects incomplete snapshots instead of allowing export",async()=>{
 assert.equal(await isManufacturingPreflightFresh({...base,source:null}),false);
 assert.equal(await isManufacturingPreflightFresh({...base,hashSource:null}),false);
});
