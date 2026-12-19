import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument, getAssemblySelection, ASSEMBLY_CONTRACT_VERSION, MATRIX_CONVENTION } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";

const bounds={min:[0,0,0],max:[1,1,1],size:[1,1,1]};
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function assembly(){return createAssemblyDocument({name:"fixture.3mf",source:{name:"fixture.3mf",format:"3mf"},components:[
{id:"a",name:"Base",bounds,triangleCount:12,childIds:["b"]},
{id:"b",name:"Lid",bounds,triangleCount:8,parentId:"a"},
{id:"c",name:"Clip",bounds,triangleCount:4}
]});}

test("v2 contract normalizes legacy v1 fields and declares matrix convention",()=>{
 const value=assembly();assert.equal(ASSEMBLY_CONTRACT_VERSION,"2.0.0");assert.equal(value.contractVersion,"2.0.0");
 assert.equal(MATRIX_CONVENTION,"column-major");assert.deepEqual(value.roots,["a","c"]);
 assert.equal(value.source.normalizedUnit,"mm");assert.equal(value.components[0].transform.matrixConvention,"column-major");
});
test("contract rejects duplicate IDs, missing parents and invalid bounds",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds},{id:"x",bounds}]}),/unique/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",parentId:"missing",bounds}]}),/Unknown parent/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds:{size:[1,2],min:[0,0,0],max:[1,1,1]}}]}),/Invalid bounds/);
});
test("contract rejects inconsistent child links and hierarchy cycles",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"a",bounds,childIds:["b"]},{id:"b",bounds}]}),/relationship mismatch/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"a",bounds,parentId:"b"},{id:"b",bounds,parentId:"a"}]}),/cycle/);
});
test("contract validates transform matrices and records their convention",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,transform:{localMatrix:[1,2]}}]}),/Invalid transform/);
 const value=createAssemblyDocument({components:[{id:"x",bounds,transform:{localMatrix:identity,worldMatrix:identity}}]});
 assert.deepEqual(value.components[0].transform.localMatrix,identity);
});
test("contract validates geometry coordinates and triangle indices",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,geometry:{positions:[0,0,0],indices:[0,1,0]}}]}),/Invalid vertex index/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,geometry:{positions:[0,0,NaN],indices:[0,0,0]}}]}),/Non-finite/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,geometry:{positions:[0,0,0,1],indices:[0,0,0]}}]}),/complete vertices/);
});
test("contract supports shared geometry references and validates references",()=>{
 const value=createAssemblyDocument({geometries:[{id:"g1",positions:[0,0,0],indices:[0,0,0]}],components:[
 {id:"one",kind:"instance",geometryId:"g1",bounds},{id:"two",kind:"instance",geometryId:"g1",bounds}
 ]});
 assert.equal(value.components[0].geometryId,"g1");assert.equal(value.components[1].geometryId,"g1");
 assert.throws(()=>createAssemblyDocument({geometries:[{id:"g1"}],components:[{id:"x",geometryId:"missing",bounds}]}),/Unknown geometry/);
});
test("materials retain PBR values and validate texture references",()=>{
 const value=createAssemblyDocument({textures:[{id:"tex1",mimeType:"image/png"}],
 materials:[{id:"mat1",baseColor:[1,0.5,0.25,1],metallicFactor:0.2,roughnessFactor:0.7,textureIds:["tex1"]}],
 components:[{id:"x",bounds,materialIds:["mat1"]}]});
 assert.equal(value.materials[0].roughnessFactor,0.7);assert.deepEqual(value.materials[0].textureIds,["tex1"]);
 assert.throws(()=>createAssemblyDocument({materials:[{id:"m",textureIds:["missing"]}],components:[]}),/Unknown texture/);
});
test("selection helper returns only requested components",()=>{
 const value=assembly();assert.deepEqual(getAssemblySelection(value,["a","c"]).map(x=>x.id),["a","c"]);
});
test("source capabilities and source coordinate metadata are preserved",()=>{
 const value=createAssemblyDocument({source:{format:"glb",unit:"meter",coordinateSystem:"right-handed",upAxis:"Y",handedness:"right",capabilities:{nativeHierarchy:true,supportsInstances:true}},components:[]});
 assert.equal(value.source.capabilities.nativeHierarchy,true);assert.equal(value.source.capabilities.supportsInstances,true);
 assert.equal(value.source.unit,"meter");assert.equal(value.source.upAxis,"Y");
});

test("contract normalizes 3MF hexadecimal material colors to RGBA",()=>{
 const value=createAssemblyDocument({materials:[{id:"red",color:"#FF804080"}],components:[]});
 assert.deepEqual(value.materials[0].baseColor,[1,128/255,64/255,128/255]);
});
