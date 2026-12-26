import test from "node:test";
import assert from "node:assert/strict";
import { getGeneratorDefinition, listGeneratorDefinitions, unregisterGeneratorDefinition } from "../js/generatorRegistry.js";
import { buildLithophaneHeightData } from "../js/generators/lithophane/model.js";
import { buildEmbossHeightData } from "../js/generators/emboss/model.js";
import { renderLithophaneInspector } from "../js/generators/lithophane/inspector.js";
import { renderEmbossInspector } from "../js/generators/emboss/inspector.js";
import {validateClosedTriangleMesh} from "../js/parametric3d/geometryValidation.js";

test("built-in generators expose independent model and Inspector modules", () => {
  const litho = getGeneratorDefinition("lithophane");
  const emboss = getGeneratorDefinition("emboss");
  assert.equal(typeof litho.buildHeightData, "function");
  assert.equal(typeof litho.renderInspector, "function");
  assert.equal(typeof emboss.buildHeightData, "function");
  assert.equal(typeof emboss.renderInspector, "function");
  const keychain = getGeneratorDefinition("keychain");
  assert.equal(keychain.engine, "threejs-keychain");
  assert.ok(keychain.parameterSchema.parameters.some(parameter => parameter.key === "holeDiameter"));
  assert.equal(unregisterGeneratorDefinition("keychain"), false);
  assert.deepEqual(listGeneratorDefinitions().map(item => item.id).sort(), ["emboss", "keychain", "lithophane", "parametric-box", "parametric-cone", "parametric-cylinder", "parametric-sphere"]);
});

test("lithophane maps luminance to thickness and supports inversion", () => {
  const lumGrid = new Float32Array([0, 0.5, 1]);
  const normal = buildLithophaneHeightData({ lumGrid, minThicknessMm: 1, maxThicknessMm: 3 });
  assert.deepEqual([...normal.frontZ], [3, 2, 1]);
  assert.deepEqual([...normal.backZ], [0, 0, 0]);
  assert.deepEqual([...normal.thicknessGrid], [3, 2, 1]);
  assert.equal(normal.twoSided, false);
  const inverted = buildLithophaneHeightData({ lumGrid, minThicknessMm: 1, maxThicknessMm: 3, invertRelief: true });
  assert.deepEqual([...inverted.frontZ], [1, 2, 3]);
});

test("emboss builds mirrored two-sided and single-sided relief", () => {
  const lumGrid = new Float32Array([0, 0.25, 0.5, 1]);
  const both = buildEmbossHeightData({
    lumGrid, cols: 2, rows: 2, baseThicknessMm: 2, reliefDepthMm: 4, twoSided: true, mirrorBack: true
  });
  assert.deepEqual([...both.frontZ], [5, 4, 3, 1]);
  assert.deepEqual([...both.backZ], [-4, -5, -1, -3]);
  assert.deepEqual([...both.thicknessGrid], [9, 9, 4, 4]);
  assert.equal(both.twoSided, true);
  const one = buildEmbossHeightData({
    lumGrid, cols: 2, rows: 2, baseThicknessMm: 2, reliefDepthMm: 4, twoSided: false
  });
  assert.deepEqual([...one.backZ], [0, 0, 0, 0]);
  assert.deepEqual([...one.thicknessGrid], [5, 4, 3, 1]);
});

test("generator modules reject invalid data instead of creating NaN geometry", () => {
  assert.throws(() => buildLithophaneHeightData({ lumGrid: [0, NaN], minThicknessMm: 1, maxThicknessMm: 2 }), /nem véges/);
  assert.throws(() => buildLithophaneHeightData({ lumGrid: [0], minThicknessMm: 2, maxThicknessMm: 1 }), /vastagságtartomány/);
  assert.throws(() => buildEmbossHeightData({ lumGrid: [0], cols: 2, rows: 2, baseThicknessMm: 1, reliefDepthMm: 1 }), /mérete hibás/);
});

test("generator-specific Inspector renderers keep their own controls", () => {
  const app = {
    state: {
      minThicknessMm: 0.8, maxThicknessMm: 3.2, invertRelief: false, backlit: false,
      baseThicknessMm: 1.8, reliefDepthMm: 2.2, twoSided: true, materialPreset: "gold"
    },
    renderPairedParam: ({ idBase }) => `<input id="${idBase}">`
  };
  const litho = renderLithophaneInspector(app);
  const emboss = renderEmbossInspector(app);
  assert.match(litho, /minThick/);
  assert.match(litho, /ctrlBacklit/);
  assert.doesNotMatch(litho, /ctrlMaterial/);
  assert.match(emboss, /ctrlReliefSides/);
  assert.match(emboss, /ctrlMaterial/);
  assert.doesNotMatch(emboss, /ctrlBacklit/);
});

test("built-in generators expose versioned parameter schemas through the shared form API",async()=>{
 const {listGeneratorDefinitions}=await import("../js/generatorRegistry.js");
 const definitions=listGeneratorDefinitions();
 assert.ok(definitions.length>=2);
 for(const definition of definitions){assert.equal(definition.parameterSchema.version,1);assert.ok(definition.parameterSchema.parameters.length>0);}
});


test("schema-driven primitive generators build validated Generic Assets",async()=>{
 const {buildRegisteredGeneratorAsset}=await import("../js/generatorRegistry.js");
 const box=buildRegisteredGeneratorAsset("parametric-box",{widthMm:30,depthMm:20,heightMm:10});
 assert.equal(box.meshes[0].positions.length/3,8);
 assert.equal(validateClosedTriangleMesh(box.meshes[0]).valid,true);
 assert.equal(box.metadata.parameters.widthMm,30);
 const cylinder=buildRegisteredGeneratorAsset("parametric-cylinder",{radiusBottomMm:8,radiusTopMm:4,heightMm:25,radialSegments:24});
 assert.equal(cylinder.meshes[0].triangleCount,96);
 assert.equal(validateClosedTriangleMesh(cylinder.meshes[0]).valid,true);
 const sphere=buildRegisteredGeneratorAsset("parametric-sphere",{radiusMm:5,widthSegments:16,heightSegments:8});
 assert.ok(sphere.meshes[0].triangleCount>100);
 assert.equal(validateClosedTriangleMesh(sphere.meshes[0]).valid,true);
 const cone=buildRegisteredGeneratorAsset("parametric-cone",{radiusMm:10,heightMm:20,radialSegments:32});
 assert.equal(validateClosedTriangleMesh(cone.meshes[0]).valid,true);
 assert.throws(()=>buildRegisteredGeneratorAsset("parametric-box",{widthMm:0}),/range/);
});
