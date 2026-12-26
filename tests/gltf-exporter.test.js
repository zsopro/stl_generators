import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { createThreeGltfExporters } from "../js/gltfExporter.js";

function fakeThree() {
  class Group { constructor(){this.children=[];this.scale={setScalar:v=>{this.unitScale=v;}};} add(child){this.children.push(child);} }
  class Scene extends Group {}
  class BufferGeometry { constructor(){this.attributes={};this.groups=[];} setAttribute(k,v){this.attributes[k]=v;} setIndex(v){this.index=v;} computeVertexNormals(){this.normalsComputed=true;} addGroup(start,count,materialIndex){this.groups.push({start,count,materialIndex});} }
  class Attribute { constructor(array,itemSize,normalized=false){this.array=array;this.itemSize=itemSize;this.normalized=normalized;} }
  class Material { constructor(options){Object.assign(this,options);} }
  class Mesh extends Group { constructor(geometry,material){super();this.geometry=geometry;this.material=material;this.matrix={fromArray:v=>{this.transform=v;}};} }
  class Color { constructor(value){this.value=value;} }
  return {Scene,Group,BufferGeometry,Float32BufferAttribute:Attribute,Uint8BufferAttribute:Attribute,MeshStandardMaterial:Material,Mesh,Color,DoubleSide:2};
}

test("glTF and GLB adapters preserve geometry attributes, transforms and mm-to-meter scale", async () => {
  let parsedScene;
  class FakeExporter {
    parse(scene,resolve,reject,options) {
      parsedScene=scene;
      if(options.binary) resolve(new Uint8Array([0x67,0x6c,0x54,0x46,2,0,0,0,12,0,0,0]).buffer);
      else resolve({asset:{version:"2.0"},scenes:[{nodes:[0]}]});
    }
  }
  const asset=createGenericAsset({id:"gltf-test",name:"Gltf Test",meshes:[{
    name:"Colored Part",positions:[0,0,0,10,0,0,0,10,0],indices:[0,1,2],
    uvs:[0,0,1,0,0,1],uv2:[0.1,0.1,0.9,0.1,0.1,0.9],vertexColors:[255,0,0,0,255,0,0,0,255],
    materials:[{name:"Red",color:"#ff0000"}],triangleMaterials:[0],
    transform:[1,0,0,0,0,1,0,0,0,0,1,0,5,0,0,1]
  }]});
  const adapters=createThreeGltfExporters({THREE:fakeThree(),GLTFExporter:FakeExporter});
  const gltf=await adapters.gltf(asset);
  assert.equal(gltf.metadata.unitScale,0.001);
  assert.equal(JSON.parse(await gltf.blob.text()).asset.version,"2.0");
  assert.equal(parsedScene.children[0].unitScale,0.001);
  const mesh=parsedScene.children[0].children[0];
  assert.deepEqual(mesh.geometry.index,[0,1,2]);
  assert.equal(mesh.geometry.attributes.color.normalized,true);
  assert.deepEqual(Array.from(mesh.geometry.attributes.uv1.array).map(value=>Number(value.toFixed(5))),[0.1,0.1,0.9,0.1,0.1,0.9]);
  assert.deepEqual(mesh.transform,asset.meshes[0].transform);
  const glb=await adapters.glb(asset);
  const bytes=new Uint8Array(await glb.blob.arrayBuffer());
  assert.deepEqual(Array.from(bytes.slice(0,4)),[0x67,0x6c,0x54,0x46]);
  assert.equal(new DataView(bytes.buffer).getUint32(4,true),2);
  assert.equal(glb.blob.type,"model/gltf-binary");
});
