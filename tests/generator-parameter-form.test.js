import test from "node:test";
import assert from "node:assert/strict";
import {getVisibleGeneratorParameters} from "../js/generatorParameterForm.js";
import {validateGeneratorParameters} from "../js/generatorParameterEngine.js";

const schema={version:1,parameters:[
 {key:"twoSided",type:"boolean",default:true},
 {key:"mirrorBack",type:"boolean",default:true,visibleWhen:{twoSided:true}},
 {key:"depth",type:"number",min:0,max:10,step:.5,default:2}
]};
test("schema form visibility follows conditional parameter dependencies",()=>{
 assert.deepEqual(getVisibleGeneratorParameters(schema,{twoSided:true}).map(p=>p.key),["twoSided","mirrorBack","depth"]);
 assert.deepEqual(getVisibleGeneratorParameters(schema,{twoSided:false}).map(p=>p.key),["twoSided","depth"]);
});
test("hidden controls are omitted from validated values after a dependency changes",()=>{
 const visible=getVisibleGeneratorParameters(schema,{twoSided:false});
 const input=Object.fromEntries(visible.map(p=>[p.key,p.default]));
 input.twoSided=false;
 const values=validateGeneratorParameters(schema,input);
 assert.equal(values.twoSided,false);
 assert.equal(values.mirrorBack,undefined);
 assert.equal(values.depth,2);
});
test("schema constraints reject values outside range and step",()=>{
 assert.throws(()=>validateGeneratorParameters(schema,{depth:11}),/outside its allowed range/);
 assert.throws(()=>validateGeneratorParameters(schema,{depth:2.3}),/required step/);
});
