import test from "node:test";
import assert from "node:assert/strict";
import {buildPrinterCalibrationModel,listPrinterCalibrationModels} from "../js/printerCalibrationRegistry.js";

test("lists and builds every registered calibration model from defaults",()=>{
 const definitions=listPrinterCalibrationModels();
 assert.deepEqual(definitions.map(item=>item.id),["dimensional-cube","temperature-tower","retraction-tower","flow-wall","bridging-test"]);
 for(const definition of definitions){
  const mesh=buildPrinterCalibrationModel(definition.id);
  assert.ok(mesh.positions.length>0&&mesh.indices.length>0);
  assert.equal(mesh.unit,"mm");
  assert.equal(mesh.metadata.calibrationModelId,definition.id);
  assert.equal(mesh.metadata.parameterSchemaVersion,1);
 }
});

test("calibration model parameters are schema-validated before geometry generation",()=>{
 const cube=buildPrinterCalibrationModel("dimensional-cube",{size:30,wall:1.4,height:25});
 assert.equal(cube.parameters.size,30);
 assert.equal(cube.parameters.wall,1.4);
 assert.throws(()=>buildPrinterCalibrationModel("dimensional-cube",{size:2}),/outside its allowed range/);
 assert.throws(()=>buildPrinterCalibrationModel("temperature-tower",{levels:1}),/outside its allowed range/);
 assert.throws(()=>buildPrinterCalibrationModel("unknown"),/Unknown printer calibration model/);
});
