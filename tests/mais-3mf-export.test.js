import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";
import { buildAssembly3MFPackage } from "../js/threeMFExporter.js";

const bounds={min:[0,0,0],max:[1,1,0],size:[1,1,0]};
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const translated=[1,0,0,0,0,1,0,0,0,0,1,0,1,2,3,1];
function fixture(){
 return createAssemblyDocument({
  name:"Selected assembly",
  source:{format:"gltf",unit:"meter",upAxis:"Y",handedness:"left"},
  materials:[{id:"red",name:"Red & bright",baseColor:[1,0,0,1]}],
  components:[
   {id:"group",name:"Group",kind:"group",selectable:false,bounds,childIds:["one","two"]},
   {id:"one",name:"Part <one>",kind:"mesh",parentId:"group",bounds,transform:{worldMatrix:translated},
    geometry:{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]},materialIds:["red"],metadata:{triangleMaterialIndices:[0]}},
   {id:"two",name:"Part two",kind:"mesh",parentId:"group",bounds,transform:{worldMatrix:identity},
    geometry:{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]},materialIds:["red"],metadata:{triangleMaterialIndices:[0]}}
  ]
 });
}
test("assembly 3MF package keeps selected parts as separate objects and build items",async()=>{
 const result=buildAssembly3MFPackage(fixture(),["one","two"]);
 const raw=new TextDecoder().decode(new Uint8Array(await result.blob.arrayBuffer()));
 assert.equal(result.objectCount,2);assert.equal(result.triangleCount,2);
 assert.match(raw,/<object id="1" name="Part &lt;one&gt;"/);
 assert.match(raw,/<object id="3" name="Part two"/);
 assert.doesNotMatch(raw,/<object id="\\d+"[^>]*\\spid="1"/);
 assert.equal((raw.match(/<triangle /g)||[]).length,2);
 assert.equal((raw.match(/pid="2"/g)||[]).length,2);
 assert.match(raw,/<item objectid="1"\/><item objectid="3"\/>/);
 assert.match(raw,/<basematerials id="2">/);
 assert.match(raw,/<base name="Red &amp; bright" displaycolor="#FF0000FF"\/>/);
 assert.match(raw,/<vertex x="-1000\.00000" y="-3000\.00000" z="2000\.00000"\/>/);
 assert.match(raw,/<triangle v1="0" v2="2" v3="1" pid="2" p1="0"\/>/);
 assert.ok(result.warnings.some(x=>x.includes("csoportosítás")));
});
test("assembly 3MF package rejects selections without exportable mesh geometry",()=>{
 assert.throws(()=>buildAssembly3MFPackage(fixture(),["group"]),/nem tartalmaz exportálható mesh geometriát/);
});
