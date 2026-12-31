import test from "node:test";
import assert from "node:assert/strict";
import {partitionModelFiles,createCompanionResolver} from "../js/companionFiles.js";
import {parseMTL} from "../js/materialLibrary.js";
import {createPixelSampler} from "../js/texture/textureSampler.js";
import {splitMeshConnectedComponents} from "../js/meshComponents.js";
import {importAny3DModel} from "../js/meshImportAdapters.js";
import {importMeshInWorker} from "../js/meshImportWorkerClient.js";
import {packageFilesAsZip} from "../js/zipPackager.js";
import {cloneMeshData} from "../js/intelligentMeshRepair/meshClone.js";
import {inspectAssembly} from "../model_assembly_inspector_selector/core/assemblyInspector.js";
import {detectAssemblyFileFormat} from "../model_assembly_inspector_selector/core/formatDetection.js";
import {collectWorldTrianglePositions} from "../model_assembly_inspector_selector/core/reassembly.js";

const file=(content,name,type="")=>new File([content],name,{type});
const near=(actual,expected)=>{assert.equal(actual.length,expected.length);expected.forEach((v,i)=>assert.ok(Math.abs(actual[i]-v)<1e-5,`${i}: ${actual[i]} ≠ ${v}`));};
const TETRA=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],FACES=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];

test("model files are separated from companions and ambiguous selections are rejected",()=>{
  const result=partitionModelFiles([file("","a.png"),file("","a.obj"),file("","a.mtl")]);
  assert.equal(result.model.name,"a.obj");assert.deepEqual(result.companions.map(x=>x.name),["a.png","a.mtl"]);
  assert.throws(()=>partitionModelFiles([file("","a.obj"),file("","b.stl")]),/Egyszerre egy/);
  assert.throws(()=>partitionModelFiles([file("","a.mtl")]),/nincs támogatott 3D modell/);
});
test("companion resolver matches paths and names but never remote addresses",()=>{
  const resolve=createCompanionResolver([file("","Fa minta.PNG"),file("","x.bin")]);
  assert.equal(resolve("textures\\Fa minta.png").name,"Fa minta.PNG");
  assert.equal(resolve("./Fa%20minta.png").name,"Fa minta.PNG");
  assert.equal(resolve("https://example.com/x.bin"),null);assert.equal(resolve("//example.com/x.bin"),null);
});
test("MTL parser reads colors, opacity, PBR values and map options",()=>{
  const [a,b]=parseMTL("newmtl Kék műanyag\nKd 0 0.5 1\nTr 0.25\nPr 0.4\nmap_Kd -s 2 2 -clamp on kepek/fa minta.png\nnewmtl b\nKd 0.5");
  assert.equal(a.name,"Kék műanyag");assert.deepEqual(a.baseColor,[0,.5,1,.75]);assert.equal(a.roughnessFactor,.4);
  assert.deepEqual(a.maps,[{field:"map",uri:"kepek/fa minta.png",options:{s:[2,2],clamp:"on"}}]);
  assert.deepEqual(b.baseColor,[.5,.5,.5,1]);
});
const OBJ="mtllib a.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nusemtl M\nf 1/1 2/2 3/3";
test("OBJ import keeps MTL color and the original texture payload outside the clonable mesh",async()=>{
  const image=file(new Uint8Array([1,2,3]),"t.png","image/png");
  const companionFiles=[file("newmtl M\nKd 1 0 0\nmap_Kd t.png","a.mtl"),image];
  const {assembly,mesh}=await inspectAssembly(file(OBJ,"m.obj"),{companionFiles});
  const material=assembly.materials[1],texture=assembly.textures[0];
  assert.deepEqual([...material.baseColor],[1,0,0,1]);assert.deepEqual([...material.textureIds],[texture.id]);
  assert.equal(material.metadata.baseColorTextureId,texture.id);
  assert.deepEqual([...new Uint8Array(await texture.blob.arrayBuffer())],[1,2,3]);
  assert.equal(assembly.source.capabilities.preservesTextures,true);
  assert.doesNotThrow(()=>cloneMeshData(mesh));
});
test("OBJ import names missing companion files instead of failing",async()=>{
  assert.match((await importAny3DModel(file(OBJ,"m.obj"))).warnings.join(" "),/Hiányzó MTL-fájl: a\.mtl/);
  const result=await importAny3DModel(file(OBJ,"m.obj"),{companionFiles:[file("newmtl M\nmap_Kd t.png","a.mtl")]});
  assert.match(result.warnings.join(" "),/Hiányzó textúra: t\.png/);
});
test("pixel sampler honors UV origin and repeat",()=>{
  const image={width:1,height:2,data:[255,0,0,255, 0,0,255,255]};
  assert.deepEqual(createPixelSampler(image)(.5,1.9),[255,0,0,255]);
  assert.deepEqual(createPixelSampler(image,{uvOrigin:"top-left"})(.5,.9),[0,0,255,255]);
});
test("format detection accepts OBJ files whose vertices fill the first lines or the whole sample",async()=>{
  for(const count of [400,9000]){
    const text=Array.from({length:count},(_,i)=>`v ${i} 0 0`).join("\n")+"\nf 1 2 3\n";
    assert.equal((await detectAssemblyFileFormat(file(text,"big.obj"))).format,"obj");
  }
});
test("an indexed closed shell stays one component",()=>{
  const mesh={positions:Float32Array.from(TETRA.flat()),indices:Uint32Array.from(FACES.flat()),vertexCount:4,vertexColors:new Float32Array(16).fill(.5)};
  const parts=splitMeshConnectedComponents(mesh);
  assert.equal(parts.length,1);assert.equal(parts[0].geometry.colors.length,16);
});
function ply({group=false,copies=2}={}){
  const lines=["ply","format ascii 1.0",`element vertex ${4*copies}`,"property float x","property float y","property float z","property uchar red","property uchar green","property uchar blue","element edge 1","property int vertex1","property int vertex2",
    `element face ${4*copies}`,...(group?["property int object_id"]:[]),"property list uchar int vertex_indices","end_header"];
  for(let k=0;k<copies;k++)for(const [x,y,z] of TETRA)lines.push(`${x+k*(group?0:5)} ${y} ${z} 255 0 0`);
  lines.push("0 1");
  for(let k=0;k<copies;k++)for(const f of FACES)lines.push((group?`${k+3} `:"")+"3 "+f.map(i=>i+k*4).join(" "));
  return file(lines.join("\n"),"multi.ply");
}
test("PLY splits by stored object id even when the objects touch",async()=>{
  const {assembly}=await inspectAssembly(ply({group:true}));
  assert.deepEqual(assembly.components.map(x=>[x.name,x.triangleCount]),[["object_id 3",4],["object_id 4",4]]);
  assert.deepEqual([...assembly.components[1].geometry.colors.slice(0,3)],[1,0,0]);
});
test("PLY without ids splits by shells, but scan fragments stay together",async()=>{
  assert.equal((await inspectAssembly(ply())).assembly.components.length,2);
  const noisy=await inspectAssembly(ply({copies:300}));
  assert.equal(noisy.assembly.components.length,1);assert.match(noisy.warnings.join(" "),/több mint 256/);
});
const model=(resources,build="",attributes="")=>`<model unit="inch" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" ${attributes}><resources>${resources}</resources><build>${build}</build></model>`;
const meshXml=`<mesh><vertices>${TETRA.map(([x,y,z])=>`<vertex x="${x}" y="${y}" z="${z}"/>`).join("")}</vertices><triangles>${FACES.map(([a,b,c])=>`<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("")}</triangles></mesh>`;
async function threeMF(parts){
  const rels='<Relationships><Relationship Target="/3D/3dmodel.model" Id="r" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const zip=await packageFilesAsZip([{filename:"[Content_Types].xml",content:"<Types/>"},{filename:"_rels/.rels",content:rels},...Object.entries(parts).map(([filename,content])=>({filename,content}))],{filename:"x.3mf"});
  return file(await zip.blob.arrayBuffer(),"x.3mf");
}
test("3MF row-vector rotation, unit-scaled translation and p:path components agree in mesh and highlight space",async()=>{
  // +90° a Z tengely körül: x tengely → +y; eltolás 2 hüvelyk X-ben.
  const input=await threeMF({
    "3D/3dmodel.model":model('<object id="1" name="Csoport"><components><component p:path="/3D/Objects/part.model" objectid="1" transform="0 1 0 -1 0 0 0 0 1 2 0 0"/></components></object>','<item objectid="1"/>','xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"'),
    "3D/Objects/part.model":model(`<object id="1" name="Test">${meshXml}</object>`)});
  const {assembly,mesh}=await inspectAssembly(input);
  near(mesh.positions.slice(3,6),[50.8,25.4,0]);near(mesh.positions.slice(6,9),[25.4,0,0]);
  const part=assembly.components.find(x=>x.kind==="mesh");
  assert.equal(part.name,"Test");
  const highlight=collectWorldTrianglePositions(assembly,[part.id]);
  near(highlight,[...mesh.indices].flatMap(i=>[...mesh.positions.slice(i*3,i*3+3)]));
});
test("3MF with several material groups gets unique assembly material ids",async()=>{
  const groups='<basematerials id="5"><base name="A" displaycolor="#FF0000"/></basematerials><basematerials id="6"><base name="B" displaycolor="#0000FF"/></basematerials>';
  const {assembly}=await inspectAssembly(await threeMF({"3D/3dmodel.model":model(groups+`<object id="1" pid="6" pindex="0">${meshXml}</object>`,'<item objectid="1"/>')}));
  assert.equal(assembly.materials.find(x=>x.id===assembly.components[0].materialIds[0]).name,"B");
});
test("worker client falls back to the main thread when the worker cannot load the format",async()=>{
  const previous=globalThis.Worker;
  globalThis.Worker=class{postMessage({id}){queueMicrotask(()=>this.onmessage({data:{id,type:"main-thread-required"}}));}terminate(){}};
  try{assert.equal((await importMeshInWorker(file(OBJ,"m.obj"))).mesh.triangleCount,1);}
  finally{if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;}
});
