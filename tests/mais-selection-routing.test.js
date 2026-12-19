import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";
import { AssemblySelection } from "../model_assembly_inspector_selector/core/assemblySelection.js";
import { AssemblyEditorRouter } from "../model_assembly_inspector_selector/core/editorRouter.js";
import { createSelectedAssembly, buildSelectedMesh } from "../model_assembly_inspector_selector/core/reassembly.js";

const bounds={min:[0,0,0],max:[1,1,1],size:[1,1,1]};
function fixture(){
  return createAssemblyDocument({
    id:"assembly-test",name:"Test assembly",
    source:{format:"3mf",unit:"millimeter"},
    geometries:[{id:"shared-geometry",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]}],
    textures:[{id:"texture-1",mimeType:"image/png"}],
    materials:[{id:"material-1",baseColor:[1,0,0,1],textureIds:["texture-1"]}],
    components:[
      {id:"root",name:"Root",kind:"group",bounds,childIds:["part-a","part-b"]},
      {id:"part-a",name:"Part A",kind:"mesh",parentId:"root",geometryId:"shared-geometry",bounds,materialIds:["material-1"]},
      {id:"part-b",name:"Part B",kind:"mesh",parentId:"root",geometryId:"shared-geometry",bounds,materialIds:["material-1"]},
      {id:"loose",name:"Loose",kind:"mesh",bounds,selectable:false}
    ]
  });
}

test("selection supports toggle, select all, clear, invert and immutable snapshot",()=>{
  const assembly=fixture(),selection=new AssemblySelection(assembly);
  assert.equal(selection.toggle("part-a"),true);
  assert.deepEqual(selection.ids,["part-a"]);
  selection.invert();
  assert.deepEqual(new Set(selection.ids),new Set(["root","part-b"]));
  selection.selectAll();
  assert.equal(selection.count,3);
  selection.clear();
  assert.equal(selection.count,0);
  assert.deepEqual(selection.snapshot().componentIds,[]);
  assert.equal(selection.toggle("loose"),false);
});

test("editor router enforces registration and accepted component kinds",async()=>{
  const router=new AssemblyEditorRouter();
  router.register("mesh-editor",{label:"Mesh editor",accepts:["mesh"],open:async payload=>({opened:payload.components.map(x=>x.id)})});
  await assert.rejects(()=>router.open("missing",{components:[{id:"part-a",kind:"mesh"}]}),/Unknown editor/);
  await assert.rejects(()=>router.open("mesh-editor",{components:[{id:"root",kind:"group"}]}),/cannot accept/);
  const result=await router.open("mesh-editor",{components:[{id:"part-a",kind:"mesh"}]});
  assert.deepEqual(result.opened,["part-a"]);
});

test("derived selection preserves shared geometry, materials and textures without mutating source",()=>{
  const source=fixture(),derived=createSelectedAssembly(source,["part-a"]);
  assert.deepEqual(derived.components.map(x=>x.id),["part-a"]);
  assert.equal(derived.components[0].parentId,null);
  assert.equal(derived.geometries[0].id,"shared-geometry");
  assert.equal(derived.materials[0].id,"material-1");
  assert.equal(derived.textures[0].id,"texture-1");
  assert.deepEqual(source.components.map(x=>x.id),["root","part-a","part-b","loose"]);
});

test("contract rejects dangling material and texture references even if resource lists are empty",()=>{
  assert.throws(()=>createAssemblyDocument({components:[{id:"x",bounds,materialIds:["missing"]}]}),/Unknown material/);
  assert.throws(()=>createAssemblyDocument({materials:[{id:"m",textureIds:["missing"]}],components:[]}),/Unknown texture/);
});

test("contract rejects duplicate geometry, material and texture identifiers",()=>{
  assert.throws(()=>createAssemblyDocument({geometries:[{id:"g"},{id:"g"}],components:[]}),/Duplicate geometry/);
  assert.throws(()=>createAssemblyDocument({materials:[{id:"m"},{id:"m"}],components:[]}),/Duplicate material/);
  assert.throws(()=>createAssemblyDocument({textures:[{id:"t"},{id:"t"}],components:[]}),/Duplicate texture/);
});

test("selected mesh builder applies world transforms and preserves material assignments",()=>{
  const source=createAssemblyDocument({
    name:"transformed",
    source:{format:"gltf",unit:"meter",upAxis:"Y",handedness:"left"},
    materials:[{id:"mat",baseColor:[0,1,0,1]}],
    components:[{id:"mesh",name:"Moved mesh",kind:"mesh",bounds,
      transform:{worldMatrix:[1,0,0,0,0,1,0,0,0,0,1,0,10,20,30,1]},
      geometry:{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]},
      materialIds:["mat"]}]
  });
  const mesh=buildSelectedMesh(source,["mesh"]);
  assert.deepEqual(Array.from(mesh.positions),[-10000,-30000,20000,-11000,-30000,20000,-10000,-30000,21000]);
  assert.deepEqual(Array.from(mesh.indices),[0,2,1]);
  assert.equal(mesh.triangleCount,1);
  assert.deepEqual(Array.from(mesh.triangleMaterials),[0]);
});
