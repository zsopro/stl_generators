import test from "node:test";
import assert from "node:assert/strict";
import {isManufacturingPreflightFresh} from "../js/manufacturing/manufacturingPreflightGuard.js";

const hash=async value=>JSON.stringify(value);
const machine={id:"printer-a",buildVolumeMm:{x:220,y:220,z:250},nozzleDiameterMm:.4};
const material={id:"pla",densityGPerCm3:1.24,filamentDiameterMm:1.75};

test("M09 preflight remains fresh only when source scene and profiles are unchanged",async()=>{
  const source={id:"scene-1",objects:[{id:"mesh-1"}]};
  const input={source,expectedSourceHash:await hash(source),hashSource:hash,
    machineProfile:machine,expectedMachineProfile:machine,materialProfile:material,expectedMaterialProfile:material};
  assert.equal(await isManufacturingPreflightFresh(input),true);
  assert.equal(await isManufacturingPreflightFresh({...input,source:{...source,objects:[]}}),false);
  assert.equal(await isManufacturingPreflightFresh({...input,machineProfile:{...machine,nozzleDiameterMm:.6}}),false);
  assert.equal(await isManufacturingPreflightFresh({...input,materialProfile:{...material,densityGPerCm3:1.1}}),false);
});

test("M09 preflight freshness fails closed on missing data or hashing errors",async()=>{
  assert.equal(await isManufacturingPreflightFresh(),false);
  assert.equal(await isManufacturingPreflightFresh({source:{},expectedSourceHash:"x",hashSource:async()=>{throw new Error("crypto unavailable");},machineProfile:machine,expectedMachineProfile:machine,materialProfile:material,expectedMaterialProfile:material}),false);
});
