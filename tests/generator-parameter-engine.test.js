import test from "node:test";
import assert from "node:assert/strict";
import {getGeneratorDefinition,buildRegisteredGeneratorHeightData} from "../js/generatorRegistry.js";
import {validateGeneratorParameters} from "../js/generatorParameterEngine.js";
test("built-in generator schemas provide bounded defaults and conditional controls",()=>{
 const emboss=getGeneratorDefinition("emboss");
 const values=validateGeneratorParameters(emboss.parameterSchema,{twoSided:false});
 assert.equal(values.baseThicknessMm,1.8);
 assert.equal(values.reliefDepthMm,2.2);
 assert.equal(values.twoSided,false);
 assert.equal(Object.hasOwn(values,"mirrorBack"),false);
 assert.throws(()=>validateGeneratorParameters(emboss.parameterSchema,{baseThicknessMm:100}),/range/);
 assert.throws(()=>validateGeneratorParameters(emboss.parameterSchema,{twoSided:"yes"}),/boolean/);
});
test("generator schema enforces min/max relationships in the actual height-field call",()=>{
 const litho=getGeneratorDefinition("lithophane");
 const result=buildRegisteredGeneratorHeightData("lithophane",{lumGrid:[0,.5,1],minThicknessMm:1,maxThicknessMm:3});
 assert.deepEqual(Array.from(result.frontZ),[3,2,1]);
 assert.throws(()=>buildRegisteredGeneratorHeightData("lithophane",{lumGrid:[0],minThicknessMm:4,maxThicknessMm:3}),/vastagságtartomány/);
});
test("parameter engine supports enum, integer, step and explicit dependencies",()=>{
 const schema={version:1,parameters:[
  {key:"mode",type:"enum",options:["single","double"],default:"single"},
  {key:"count",type:"integer",min:1,max:9,step:2,default:3},
  {key:"mirror",type:"boolean",default:false,visibleWhen:{mode:"double"},requires:{mode:"double"}}
 ]};
 assert.deepEqual(validateGeneratorParameters(schema,{mode:"double",count:5,mirror:true}),{mode:"double",count:5,mirror:true});
 assert.throws(()=>validateGeneratorParameters(schema,{count:4}),/step/);
 assert.throws(()=>validateGeneratorParameters(schema,{mode:"single",mirror:true}),/dependency|unknown|not available/i);
});
