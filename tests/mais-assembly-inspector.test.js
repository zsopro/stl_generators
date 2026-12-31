import test from "node:test";
import assert from "node:assert/strict";
import { inspectAssembly } from "../model_assembly_inspector_selector/core/assemblyInspector.js";

function namedBlob(text,name){
  const blob=new Blob([text],{type:"text/plain"});
  Object.defineProperty(blob,"name",{value:name});
  return blob;
}

test("MAIS keeps OBJ object and group boundaries as separate selectable components",async()=>{
  const obj=[
    "o Base",
    "v 0 0 0","v 1 0 0","v 0 1 0",
    "f 1 2 3",
    "g Lid",
    "v 0 0 1","v 1 0 1","v 0 1 1",
    "f 4 5 6"
  ].join("\n");
  const result=await inspectAssembly(namedBlob(obj,"assembly.obj"));
  assert.equal(result.adapterStatus,"native-scene-assembly");
  assert.equal(result.assembly.components.length,2);
  assert.deepEqual(result.assembly.components.map(x=>x.name),["Base","Base / Lid"]);
  assert.deepEqual(result.assembly.components.map(x=>x.triangleCount),[1,1]);
});

test("MAIS rejects file content that does not match the supported extension",async()=>{
  await assert.rejects(()=>inspectAssembly(namedBlob("not a mesh","fake.obj")),/does not match/);
});

test("MAIS welds duplicated STL facet vertices before separating disconnected shells",async()=>{
  const facet=(a,b,c)=>`facet normal 0 0 1\nouter loop\nvertex ${a.join(" ")}\nvertex ${b.join(" ")}\nvertex ${c.join(" ")}\nendloop\nendfacet`;
  const stl=["solid shells",
    facet([0,0,0],[1,0,0],[0,1,0]),
    facet([0,0,0],[-1,0,0],[0,-1,0]),
    facet([10,0,0],[11,0,0],[10,1,0]),
    "endsolid shells"].join("\n");
  const result=await inspectAssembly(namedBlob(stl,"shells.stl"));
  assert.equal(result.assembly.components.length,2);
  assert.deepEqual(result.assembly.components.map(x=>x.triangleCount),[2,1]);
  assert.ok(result.assembly.components.every(x=>x.metadata.splitMethod==="welded-vertex-connectivity"));
});

test("MAIS keeps a single-object PLY selectable and retains its geometry attributes",async()=>{
  const ply=[
    "ply","format ascii 1.0","element vertex 3",
    "property float x","property float y","property float z",
    "element face 1","property list uchar int vertex_indices","end_header",
    "0 0 0","1 0 0","0 1 0","3 0 1 2"
  ].join("\n");
  const result=await inspectAssembly(namedBlob(ply,"single.ply"));
  const component=result.assembly.components[0];
  assert.equal(result.assembly.components.length,1);
  assert.equal(component.kind,"mesh");
  assert.equal(component.selectable,true);
  assert.equal(component.triangleCount,1);
  assert.deepEqual(Array.from(component.geometry.indices),[0,1,2]);
});

test("MAIS megőrzi a Bambu festési adatokat és a kijelölés exportjához továbbadja",async()=>{
  const { createAssemblyDocument } = await import("../model_assembly_inspector_selector/core/assemblyDataContract.js");
  const { buildAssembly3MFPackage } = await import("../js/threeMFExporter.js");
  const bounds={min:[0,0,0],max:[10,10,10],size:[10,10,10]};
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  const source=createAssemblyDocument({
    name:"Festett test",
    source:{format:"3mf",unit:"millimeter",upAxis:"Z",handedness:"right"},
    materials:[{id:"piros",name:"Piros",baseColor:[1,0,0,1]},{id:"kek",name:"Kék",baseColor:[0,0,1,1]}],
    components:[{id:"test",name:"Test",kind:"mesh",bounds,transform:{worldMatrix:identity},
      geometry:{positions:[0,0,0,10,0,0,0,10,0,0,0,10],indices:[0,2,1,0,1,3,0,3,2,1,2,3]},
      materialIds:["piros","kek"],metadata:{triangleMaterialIndices:[0,1,1,1]}}]
  });
  const exported=buildAssembly3MFPackage(source,["test"],{slicerTarget:"bambu"});
  const file=new File([exported.blob],"festett.3mf");
  const result=await inspectAssembly(file);
  assert.equal(result.assembly.metadata.slicerPaint.paintedTriangles,1);
  assert.deepEqual(result.assembly.metadata.slicerPaint.filaments,[1,2]);
  assert.equal(result.assembly.metadata.slicerPaint.objectExtruders,1);
  const filaments=result.assembly.materials.filter(material=>material.type==="filament");
  assert.equal(filaments.length,2,"mindkét filament anyagként jelenik meg a kijelölőben");
});

test("MAIS kijelölőfelület szeletelő-festési célt ad át az exportnak",async()=>{
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../model_assembly_inspector_selector/ui/assemblySelector.js", import.meta.url), "utf8");
  assert.match(source, /maisSlicerTarget/);
  assert.match(source, /slicerTarget:slicerSelect\.value\|\|"bambu"/);
  const workspace = await readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8");
  assert.match(workspace, /exportAssemblyTo3MF\(assembly,components\.map\(item=>item\.id\),\{download:true,slicerTarget:slicerTarget\|\|"bambu"\}\)/);
});

test("MAIS kijelölő ténylegesen felépül, és a választott szeletelő-cél eljut az exportig", async () => {
  // Ez viselkedési teszt, nem forrásszöveg-grep. A korábbi grep-alapú teszt zöld maradt
  // akkor is, amikor a mountAssemblySelector futtatáskor azonnal kivételt dobott
  // (beragadt diff-fejléc a forrásban: `++ b/...`, ami érvényes kifejezés, ezért a
  // node --check átengedte). Csak a böngészős elfogadási teszt bukott el tőle.
  const { withStubDom } = await import("./helpers/domStub.js");
  const { mountAssemblySelector } = await import("../model_assembly_inspector_selector/ui/assemblySelector.js");
  const { createAssemblyDocument } = await import("../model_assembly_inspector_selector/core/assemblyDataContract.js");
  const bounds = { min: [0, 0, 0], max: [1, 1, 1], size: [1, 1, 1] };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const assembly = createAssemblyDocument({
    name: "Kijelölő teszt",
    source: { format: "3mf", unit: "millimeter", upAxis: "Z", handedness: "right" },
    materials: [{ id: "piros", name: "Piros", baseColor: [1, 0, 0, 1] }],
    components: [{
      id: "alap", name: "Alap", kind: "mesh", bounds, transform: { worldMatrix: identity },
      geometry: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3] },
      materialIds: ["piros"], metadata: { triangleMaterialIndices: [0, 0, 0, 0] }
    }]
  });

  await withStubDom(async ({ root }) => {
    const exportCalls = [];
    const view = mountAssemblySelector(root, {
      assembly,
      onOpen: async () => {},
      onExport: async payload => { exportCalls.push(payload); }
    });

    // A felület felépült: van kártya és szeletelő-választó.
    assert.equal(root.querySelectorAll(".mais-card").length, 1, "a kijelölő kártyát rajzol");
    const slicerSelect = root.querySelectorAll("SELECT").find(node => node.id === "maisSlicerTarget");
    assert.ok(slicerSelect, "a szeletelő-festési választó bekerül a DOM-ba");
    assert.deepEqual(slicerSelect.children.map(option => option.value), ["bambu", "prusa", "generic"]);

    // Kijelölés után az export gomb továbbadja a választott célt.
    view.selection.selectAll();
    slicerSelect.value = "prusa";
    const exportButton = root.querySelectorAll("BUTTON").find(node => node.textContent.includes("Kijelölés exportálása"));
    assert.ok(exportButton, "van export gomb");
    await exportButton.click();

    assert.equal(exportCalls.length, 1, "az export pontosan egyszer hívódik");
    assert.equal(exportCalls[0].slicerTarget, "prusa", "a választott szeletelő-cél jut el az exportig");
    assert.deepEqual(exportCalls[0].components.map(item => item.id), ["alap"]);

    view.destroy();
  });
});
