import test from "node:test";
import assert from "node:assert/strict";
import {inflateSync} from "node:zlib";
import {exportGenericAsset,planExport} from "../js/exportManager.js";
import {createGenericAsset} from "../js/genericAssetCore.js";
import {encodeRgbaPng} from "../js/image/pngEncoder.js";
import {applyBaseColorTexture,createBaseColorTexture} from "../js/texture/materialTexture.js";
import {createTextureAcceptanceAsset,ACCEPTANCE_FACES,ACCEPTANCE_COLOR_COUNT} from "../js/texture/textureAcceptanceModel.js";
test("PNG encoder output inflates to the source pixels across deflate blocks",()=>{
 const w=200,h=100,rgba=Uint8Array.from({length:w*h*4},(_,i)=>(i*7)&255),png=encodeRgbaPng(w,h,rgba),view=new DataView(png.buffer);
 const raw=inflateSync(png.subarray(41,41+view.getUint32(33)));
 for(let y=0;y<h;y++)assert.deepEqual(raw.subarray(y*(w*4+1)+1,(y+1)*(w*4+1)),Buffer.from(rgba.subarray(y*w*4,(y+1)*w*4)));
});
test("textured acceptance OBJ is a closed shell with map_Kd, UVs and outward unmirrored faces",async()=>{
 const asset=createTextureAcceptanceAsset({cell:32}),result=await exportGenericAsset(asset,"obj",{weldPositions:true}),text=await result.blob.text();
 assert.deepEqual(result.companionFiles.map(f=>f.filename),["textura_teszt.mtl","textura_teszt.png"]);
 assert.match(await result.companionFiles[0].blob.text(),/Kd 1\.000000 1\.000000 1\.000000[\s\S]*map_Kd textura_teszt\.png/);assert.match(text,/usemtl Textured/);
 const v=[],vt=[],edges=new Map();let volume=0;
 for(const line of text.split("\n")){const [tag,...a]=line.split(" ");if(tag==="v")v.push(a.map(Number));if(tag==="vt")vt.push(a.map(Number));
  if(tag==="f"){const refs=a.map(x=>x.split("/").map(n=>Number(n)-1)),[p,q,r]=refs.map(x=>v[x[0]]),[s,t,u]=refs.map(x=>vt[x[1]]);
   volume+=(p[0]*(q[1]*r[2]-q[2]*r[1])-p[1]*(q[0]*r[2]-q[2]*r[0])+p[2]*(q[0]*r[1]-q[1]*r[0]))/6;
   assert.ok((t[0]-s[0])*(u[1]-s[1])-(t[1]-s[1])*(u[0]-s[0])>0);
   refs.forEach((x,i)=>{const key=x[0]+">"+refs[(i+1)%3][0];assert.ok(!edges.has(key));edges.set(key,1);});}}
 assert.equal(v.length,6*24*24+2);assert.equal(Math.round(volume),24000);
 for(const key of edges.keys())assert.ok(edges.has(key.split(">").reverse().join(">")));
 assert.equal(ACCEPTANCE_FACES.length,6);
});
test("no acceptance triangle spans two texture colours",()=>{
 const cell=64,mesh=createTextureAcceptanceAsset({cell}).meshes[0],png=mesh.materials[0].baseColorTexture.data,w=cell*3,h=cell*2;
 const raw=inflateSync(png.subarray(41,41+new DataView(png.buffer).getUint32(33))),all=new Set();
 for(let t=0;t<mesh.indices.length;t+=3){
  const uv=[0,1,2].map(k=>[mesh.uvs[mesh.indices[t+k]*2]*w,(1-mesh.uvs[mesh.indices[t+k]*2+1])*h]),seen=new Set();
  for(const weights of [[1/3,1/3,1/3],[.9,.05,.05],[.05,.9,.05],[.05,.05,.9]]){
   const [x,y]=[0,1].map(axis=>Math.floor(weights.reduce((sum,value,k)=>sum+value*uv[k][axis],0))),at=y*(w*4+1)+1+x*4;
   seen.add(raw.subarray(at,at+3).toString("hex"));
  }
  assert.equal(seen.size,1);all.add([...seen][0]);
 }
 assert.equal(all.size,ACCEPTANCE_COLOR_COUNT);
});
test("texture contract rejects missing UVs and unsupported images, and other formats warn",()=>{
 const texture=createBaseColorTexture(encodeRgbaPng(1,1,new Uint8Array(4)),"ÁRVÍZ minta.png");assert.equal(texture.filename,"ARVIZ_minta.png");
 assert.throws(()=>createBaseColorTexture(new Uint8Array([1,2,3])),/PNG vagy JPEG/);
 assert.throws(()=>applyBaseColorTexture(createGenericAsset({id:"a",meshes:[{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]}]}),texture),/UV0/);
 assert.ok(planExport(createTextureAcceptanceAsset({cell:32}),"3mf").warnings.some(w=>/only by the OBJ/.test(w)));
});
test("same-named materials from different meshes keep separate MTL entries",async()=>{
 const mesh=color=>({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],materials:[{name:"PLA",color}]});
 const result=await exportGenericAsset(createGenericAsset({id:"b",name:"b",meshes:[mesh("#ff0000"),mesh("#00ff00")]}),"obj");
 assert.match(await result.blob.text(),/usemtl PLA\n[\s\S]*usemtl PLA_2\n/);assert.match(await result.companionFiles[0].blob.text(),/newmtl PLA_2\nKd 0\.0+ 1\.0+/);
});
