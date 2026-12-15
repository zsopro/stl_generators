import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument, getAssemblySelection } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";
import { AssemblySelection } from "../model_assembly_inspector_selector/core/assemblySelection.js";

const bounds={min:[0,0,0],max:[1,1,1],size:[1,1,1]};
function assembly(){return createAssemblyDocument({name:"fixture.3mf",source:{name:"fixture.3mf",format:"3mf"},components:[
{id:"a",name:"Base",bounds,triangleCount:12},{id:"b",name:"Lid",bounds,triangleCount:8,parentId:"a"},{id:"c",name:"Clip",bounds,triangleCount:4}
]});}

test("Assembly Data Contract normalizes immutable component records and roots",()=>{
 const value=assembly();assert.equal(value.contractVersion,"1.0.0");assert.deepEqual(value.roots,["a","c"]);assert.equal(Object.isFrozen(value.components[0]),true);
});
test("contract rejects duplicate IDs, missing parents, invalid bounds and invalid transforms",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds},{id:"x",bounds}]}),/unique/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",parentId:"missing",bounds}]}),/Unknown parent/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds:{size:[1,2],min:[0,0,0],max:[1,1,1]}}]}),/Invalid bounds/);
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,transform:{localMatrix:[1,2]}}]}),/Invalid transform/);
});
test("selection supports toggle, select all, clear, invert and immutable snapshot",()=>{
 const value=assembly(),selection=new AssemblySelection(value);selection.toggle("a");assert.deepEqual(selection.ids,["a"]);selection.selectAll();assert.equal(selection.count,3);selection.invert();assert.equal(selection.count,0);selection.set(["b","unknown"]);assert.deepEqual(selection.ids,["b"]);assert.equal(selection.snapshot().assemblyId,value.id);selection.clear();assert.equal(selection.count,0);
});
test("selection helper returns only requested components",()=>{
 const value=assembly();assert.deepEqual(getAssemblySelection(value,["a","c"]).map(x=>x.id),["a","c"]);
});
test("contract rejects non-finite geometry bounds and invalid material references",()=>{
 assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds:{min:[0,0,0],max:[1,1,1],size:[1,1,NaN]}}]}),/Invalid bounds/);
 assert.throws(()=>createAssemblyDocument({materials:[{id:"m1"}],components:[{id:"x",bounds,materialIds:["missing"]}]}),/Unknown material/);
});
test("STL component splitter keeps disconnected shells separate",async()=>{
 const {inspectAssembly}=await import("../model_assembly_inspector_selector/core/assemblyInspector.js");
 const text=(x)=>`solid s
facet normal 0 0 1
outer loop
vertex ${x} 0 0
vertex ${x+1} 0 0
vertex ${x} 1 0
endloop
endfacet
endsolid s`;
 const blob=new Blob([text(0)+"\n"+text(10)],{type:"model/stl"});Object.defineProperty(blob,"name",{value:"two-parts.stl"});
 const result=await inspectAssembly(blob);assert.equal(result.assembly.components.length,2);assert.equal(result.assembly.components[0].triangleCount,1);assert.equal(result.adapterStatus,"connected-components");
});

test("selected assembly is derived without mutating original parent/child hierarchy",async()=>{
 const {createSelectedAssembly}=await import("../model_assembly_inspector_selector/core/reassembly.js");
 const original=assembly(),derived=createSelectedAssembly(original,["b","c"]);
 assert.equal(original.components.length,3);assert.equal(derived.components.length,2);
 assert.equal(derived.components.find(x=>x.id==="b").parentId,null);
 assert.equal(derived.metadata.derivedFrom,original.id);
});
test("editor router validates adapter registration and dispatches selected components",async()=>{
 const {AssemblyEditorRouter}=await import("../model_assembly_inspector_selector/core/editorRouter.js");
 const router=new AssemblyEditorRouter();let received=0;router.register("parametric",{label:"Parametric Studio",accepts:["mesh"],open:async payload=>{received=payload.components.length;return "opened";}});
 assert.equal(await router.open("parametric",{components:[{id:"x",kind:"mesh"}]}),"opened");assert.equal(received,1);
 await assert.rejects(()=>router.open("missing",{components:[{id:"x"}]}),/Unknown editor/);
 await assert.rejects(()=>router.open("parametric",{components:[{id:"x",kind:"image"}]}),/cannot accept/);
});
