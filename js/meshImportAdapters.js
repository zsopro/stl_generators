/**
 * Kiterjesztett, adapteralapú 3D import.
 * A kimenet a meshImport.js közös háló-adatmodelljét követi.
 * STL/3MF esetén a meglévő szigorú importert használja.
 */
import { import3DModel as importCoreModel, MESH_IMPORT_LIMITS } from "./meshImport.js";

const FORMAT_INFO = Object.freeze({
  stl: { label: "STL", status: "available", family: "mesh" },
  "3mf": { label: "3MF", status: "available", family: "manufacturing" },
  obj: { label: "OBJ", status: "available", family: "mesh" },
  ply: { label: "PLY", status: "available", family: "mesh" },
  gltf: { label: "glTF", status: "available", family: "scene", notes: "A beágyazott és külső erőforrások elérhetősége a fájltól függ." },
  glb: { label: "GLB", status: "available", family: "scene" },
  amf: { label: "AMF", status: "planned", family: "manufacturing" },
  step: { label: "STEP", status: "planned", family: "cad", notes: "CAD B-rep tesszellátor szükséges." },
  iges: { label: "IGES", status: "planned", family: "cad", notes: "CAD B-rep tesszellátor szükséges." }
});

export function listMeshImportFormats() {
  return Object.entries(FORMAT_INFO).map(([id, value]) => ({ id, ...value }));
}
export function detectMeshImportFormat(file) {
  const name = String(file?.name || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop() : "";
  return FORMAT_INFO[ext] ? ext : null;
}

function makeMesh(positions, indices, metadata = {}) {
  if (!positions.length || !indices.length || indices.length % 3) throw new Error("A fájl nem tartalmaz teljes, nem üres háromszöghálót.");
  if(positions.length/3>MESH_IMPORT_LIMITS.maxVertices||indices.length/3>MESH_IMPORT_LIMITS.maxTriangles)throw new Error("A modell túllépi a biztonsági csúcs- vagy háromszögkorlátot.");
  const vertexCount = positions.length / 3;
  for (const value of positions) if (!Number.isFinite(value)) throw new Error("A modell nem véges csúcskoordinátát tartalmaz.");
  for (const index of indices) if (!Number.isInteger(index) || index < 0 || index >= vertexCount) throw new Error("A modell érvénytelen háromszögindexet tartalmaz.");
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3) for(let k=0;k<3;k++){min[k]=Math.min(min[k],positions[i+k]);max[k]=Math.max(max[k],positions[i+k]);}
  return {
    positions: Float32Array.from(positions), indices: Uint32Array.from(indices),
    vertexCount, triangleCount: indices.length/3,
    bounds:{min,max,size:max.map((v,k)=>v-min[k])},
    format:metadata.format||"unknown",unit:metadata.unit||"unknown",coordinateSystem:metadata.coordinateSystem||"unknown",upAxis:metadata.upAxis||"unknown",handedness:metadata.handedness||"unknown",
    unitWarning:metadata.unitWarning||null,sourceName:metadata.sourceName||"",
    materials:metadata.materials||[],textures:metadata.textures||[],triangleMaterials:metadata.triangleMaterials?Uint32Array.from(metadata.triangleMaterials):null,
    vertexColors:metadata.vertexColors?Float32Array.from(metadata.vertexColors):null,
    uvs:metadata.uvs?Float32Array.from(metadata.uvs):null,
    normals:metadata.normals?Float32Array.from(metadata.normals):null,
    importWarnings:metadata.importWarnings||[],partial:false,assemblyParts:metadata.assemblyParts||null
  };
}

async function readOBJ(file) {
  const text=await file.text(),positions=[],texcoords=[],normals=[],outP=[],outUv=[],outN=[],indices=[];
  const vertexMap=new Map();let activeMaterial="Default",activeObject="",activeGroup="";
  const materialNames=["Default"],materialMap=new Map([["Default",0]]),triangleMaterials=[],assemblyParts=[];
  let currentPart=null;
  const makePart=()=>{
    if(!currentPart){currentPart={id:"obj-part-"+(assemblyParts.length+1),name:[activeObject,activeGroup].filter(Boolean).join(" / ")||file.name.replace(/\.obj$/i,"")||"OBJ object",positions:[],indices:[],uvs:[],normals:[],materialIds:[],triangleMaterialIndices:[],localMap:new Map()};}
    return currentPart;
  };
  const finishPart=()=>{
    if(!currentPart||!currentPart.indices.length)return;
    const points=currentPart.positions,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<points.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],points[i+a]);max[a]=Math.max(max[a],points[i+a]);}
    assemblyParts.push({id:currentPart.id,name:currentPart.name,kind:"mesh",
      geometry:{positions:Float32Array.from(points),indices:Uint32Array.from(currentPart.indices),uvs:Float32Array.from(currentPart.uvs),normals:Float32Array.from(currentPart.normals)},
      bounds:{min,max,size:max.map((v,i)=>v-min[i])},vertexCount:points.length/3,triangleCount:currentPart.indices.length/3,
      materialIds:[...new Set(currentPart.materialIds)],metadata:{triangleMaterialIndices:currentPart.triangleMaterialIndices}});
    currentPart=null;
  };
  const resolve=token=>{
    const parts=token.split("/"),vi=Number(parts[0]),ti=parts[1]?Number(parts[1]):0,ni=parts[2]?Number(parts[2]):0;
    const v=vi<0?positions.length/3+vi:vi-1,t=ti<0?texcoords.length/2+ti:ti-1,n=ni<0?normals.length/3+ni:ni-1;
    if(!Number.isInteger(v)||v<0||v>=positions.length/3)throw new Error("Az OBJ érvénytelen csúcsindexet tartalmaz.");
    if(ti&&(!Number.isInteger(t)||t<0||t>=texcoords.length/2))throw new Error("Az OBJ érvénytelen UV-indexet tartalmaz.");
    if(ni&&(!Number.isInteger(n)||n<0||n>=normals.length/3))throw new Error("Az OBJ érvénytelen normálindexet tartalmaz.");
    const key=[v,ti?t:"",ni?n:""].join("/");
    if(vertexMap.has(key))return vertexMap.get(key);
    const id=outP.length/3;outP.push(...positions.slice(v*3,v*3+3));
    outUv.push(...(ti?texcoords.slice(t*2,t*2+2):[0,0]));outN.push(...(ni?normals.slice(n*3,n*3+3):[0,0,0]));
    vertexMap.set(key,id);return id;
  };
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim();if(!line||line.startsWith("#"))continue;
    const [tag,...values]=line.split(/\s+/);
    if(tag==="v"){const p=values.slice(0,3).map(Number);if(p.length!==3||!p.every(Number.isFinite))throw new Error("Az OBJ hibás csúcsadatot tartalmaz.");positions.push(...p);}
    else if(tag==="vt"){const p=values.slice(0,2).map(Number);if(p.length!==2||!p.every(Number.isFinite))throw new Error("Az OBJ hibás UV-adatot tartalmaz.");texcoords.push(...p);}
    else if(tag==="vn"){const p=values.slice(0,3).map(Number);if(p.length!==3||!p.every(Number.isFinite))throw new Error("Az OBJ hibás normáladatot tartalmaz.");normals.push(...p);}
    else if(tag==="o"){finishPart();activeObject=values.join(" ")||"Object";activeGroup="";}
    else if(tag==="g"){finishPart();activeGroup=values.join(" ")||"Group";}
    else if(tag==="usemtl"){activeMaterial=values.join(" ")||"Default";if(!materialMap.has(activeMaterial)){materialMap.set(activeMaterial,materialNames.length);materialNames.push(activeMaterial);}}
    else if(tag==="f"){
      if(values.length<3)throw new Error("Az OBJ hibás lapot tartalmaz.");
      const face=values.map(resolve),part=makePart(),materialIndex=materialMap.get(activeMaterial);
      const localIndex=globalIndex=>{
        if(!part.localMap.has(globalIndex)){part.localMap.set(globalIndex,part.positions.length/3);part.positions.push(...outP.slice(globalIndex*3,globalIndex*3+3));part.uvs.push(...outUv.slice(globalIndex*2,globalIndex*2+2));part.normals.push(...outN.slice(globalIndex*3,globalIndex*3+3));}
        return part.localMap.get(globalIndex);
      };
      for(let i=1;i<face.length-1;i++){
        const tri=[face[0],face[i],face[i+1]];
        indices.push(...tri);triangleMaterials.push(materialIndex);
        part.indices.push(...tri.map(localIndex));part.materialIds.push(String(materialIndex));part.triangleMaterialIndices.push(materialIndex);
      }
    }
  }
  finishPart();
  if(!positions.length||!indices.length)throw new Error("Az OBJ nem tartalmaz feldolgozható háromszöghálót.");
  return makeMesh(outP,indices,{format:"obj",sourceName:file.name,materials:materialNames.map((name,index)=>({id:String(index),name})),
    triangleMaterials,uvs:texcoords.length?outUv:null,normals:normals.length?outN:null,assemblyParts,
    importWarnings:["Az OBJ object/group határok és anyag-hozzárendelések megőrződnek. Külső MTL- és textúrafájlok automatikus beolvasása még nem történik meg."]});
}
function parsePLYHeader(bytes) {
  const decoder=new TextDecoder("ascii");let end=-1,header="";
  for(let i=0;i<Math.min(bytes.length,65536);i++)if(bytes[i]===10&&decoder.decode(bytes.slice(Math.max(0,i-10),i)).trim()==="end_header"){end=i+1;break;}
  if(end<0)throw new Error("A PLY fejléc hiányos vagy túl nagy.");
  header=decoder.decode(bytes.slice(0,end));const lines=header.split(/\r?\n/);
  if(lines[0].trim()!=="ply")throw new Error("A fájl nem PLY formátum.");
  const format=lines.find(x=>x.startsWith("format "))?.split(/\s+/)[1];
  if(!["ascii","binary_little_endian","binary_big_endian"].includes(format))throw new Error("Nem támogatott PLY kódolás.");
  const elements=[];let current=null;
  for(const line of lines){const p=line.trim().split(/\s+/);if(p[0]==="element"){current={name:p[1],count:Number(p[2]),properties:[]};if(!Number.isSafeInteger(current.count)||current.count<0)throw new Error("Hibás PLY elemszám.");elements.push(current);}else if(p[0]==="property"&&current){current.properties.push(p.slice(1));}}
  return {format,elements,dataOffset:end};
}
const PLY_TYPES={char:["getInt8",1],int8:["getInt8",1],uchar:["getUint8",1],uint8:["getUint8",1],short:["getInt16",2],int16:["getInt16",2],ushort:["getUint16",2],uint16:["getUint16",2],int:["getInt32",4],int32:["getInt32",4],uint:["getUint32",4],uint32:["getUint32",4],float:["getFloat32",4],float32:["getFloat32",4],double:["getFloat64",8],float64:["getFloat64",8]};
async function readPLY(file) {
  const bytes=new Uint8Array(await file.arrayBuffer()),header=parsePLYHeader(bytes),vertex=header.elements.find(e=>e.name==="vertex"),faces=header.elements.find(e=>e.name==="face");
  if(!vertex||!faces)throw new Error("A PLY-hez vertex és face elem szükséges.");
  if(vertex.count>5_000_000||faces.count>5_000_000)throw new Error("A PLY túllépi a biztonsági elemszámkorlátot.");
  const positions=[],colors=[],indices=[];let offset=header.dataOffset;
  const ascii=header.format==="ascii",view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const readScalar=(type)=>{
    const def=PLY_TYPES[type];if(!def)throw new Error("Nem támogatott PLY adattípus: "+type);
    if(ascii)return null;
    if(offset+def[1]>bytes.length)throw new Error("A PLY bináris adatcsonka.");
    const value=view[def[0]](offset,header.format==="binary_little_endian");offset+=def[1];return value;
  };
  if(ascii){
    const body=new TextDecoder("utf-8",{fatal:true}).decode(bytes.slice(offset)).split(/\r?\n/);let cursor=0;
    for(let i=0;i<vertex.count;i++){const p=(body[cursor++]||"").trim().split(/\s+/).map(Number);const names=vertex.properties.map(x=>x[x.length-1]);for(const axis of ["x","y","z"]){const v=p[names.indexOf(axis)];if(!Number.isFinite(v))throw new Error("A PLY hibás csúcskoordinátát tartalmaz.");positions.push(v);}const rgb=["red","green","blue"].map(k=>p[names.indexOf(k)]);if(rgb.every(Number.isFinite))colors.push(...rgb.map(v=>v/255));}
    for(let i=0;i<faces.count;i++){const p=(body[cursor++]||"").trim().split(/\s+/).map(Number),list=p.slice(1,1+p[0]);if(!Number.isInteger(p[0])||p[0]<3||list.length!==p[0]||list.some(v=>!Number.isInteger(v)||v<0||v>=vertex.count))throw new Error("A PLY hibás lapindexet tartalmaz.");for(let j=1;j<list.length-1;j++)indices.push(list[0],list[j],list[j+1]);}
  }else{
    for(let i=0;i<vertex.count;i++){const row={};for(const prop of vertex.properties){if(prop[0]==="list")throw new Error("PLY vertex list property nem támogatott.");row[prop[1]]=readScalar(prop[0]);}for(const axis of ["x","y","z"]){if(!Number.isFinite(row[axis]))throw new Error("A PLY hibás csúcskoordinátát tartalmaz.");positions.push(row[axis]);}if(["red","green","blue"].every(k=>Number.isFinite(row[k])))colors.push(row.red/255,row.green/255,row.blue/255);}
    for(let i=0;i<faces.count;i++){let list=null;for(const prop of faces.properties){if(prop[0]==="list"){const count=readScalar(prop[1]);if(count<3||count>100000)throw new Error("Hibás PLY lapméret.");const values=[];for(let j=0;j<count;j++)values.push(readScalar(prop[2]));if(prop[3]==="vertex_indices"||prop[3]==="vertex_index")list=values;}else readScalar(prop[0]);}if(!list||list.some(v=>!Number.isInteger(v)||v<0||v>=vertex.count))throw new Error("A PLY hibás vagy hiányzó lapindexet tartalmaz.");for(let j=1;j<list.length-1;j++)indices.push(list[0],list[j],list[j+1]);}
  }
  return makeMesh(positions,indices,{format:"ply",sourceName:file.name,vertexColors:colors.length===vertex.count*3?colors:null});
}

async function readGLTF(file) {
  const THREE=await import("three");
  const { GLTFLoader }=await import("three/addons/loaders/GLTFLoader.js");
  const loader=new GLTFLoader(),buffer=await file.arrayBuffer();
  const gltf=await new Promise((resolve,reject)=>{
    if(file.name.toLowerCase().endsWith(".glb"))loader.parse(buffer,"",resolve,reject);
    else loader.parse(new TextDecoder().decode(buffer),new URL(".",location.href).href,resolve,reject);
  });
  const scene=gltf.scene||gltf.scenes?.[0];
  if(!scene)throw new Error("A glTF fájl nem tartalmaz megjeleníthető jelenetet.");
  scene.updateMatrixWorld(true);
  const positions=[],indices=[],materials=[],textures=[],triangleMaterials=[],vertexColors=[],uvs=[],normals=[],assemblyParts=[];
  const materialIds=new Map(),textureIds=new Map();
  let hasVertexColors=false,hasUvs=false,hasNormals=false;
  const getMaterialId=material=>{
    if(!material)return null;
    if(!materialIds.has(material.uuid)){
      const id="gltf-material-"+(materials.length+1),color=material.color;
      materialIds.set(material.uuid,id);
      const textureRefs=[];
      for(const field of ["map","normalMap","roughnessMap","metalnessMap","emissiveMap","aoMap","alphaMap","bumpMap"]){
        const texture=material[field];if(!texture)continue;
        if(!textureIds.has(texture.uuid)){
          const textureId="gltf-texture-"+(textures.length+1);textureIds.set(texture.uuid,textureId);
          textures.push({id:textureId,name:texture.name||field,mimeType:texture.userData?.mimeType||null,
            sourceRef:{uuid:texture.uuid},metadata:{field,channel:texture.channel??0,mapping:texture.mapping}});
        }
        const textureId=textureIds.get(texture.uuid);if(!textureRefs.includes(textureId))textureRefs.push(textureId);
      }
      materials.push({id,name:material.name||id,baseColor:color?[color.r,color.g,color.b,material.opacity??1]:null,
        metallicFactor:Number.isFinite(material.metalness)?material.metalness:null,
        roughnessFactor:Number.isFinite(material.roughness)?material.roughness:null,textureIds:textureRefs,
        opacity:Number.isFinite(material.opacity)?material.opacity:1,
        metadata:{transparent:Boolean(material.transparent),side:material.side}});
    }
    return materialIds.get(material.uuid);
  };
  const makeBounds=points=>{
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<points.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],points[i+a]);max[a]=Math.max(max[a],points[i+a]);}
    if(!points.length)return {min:[0,0,0],max:[0,0,0],size:[0,0,0]};
    return {min,max,size:max.map((v,i)=>v-min[i])};
  };
  const walk=(object,parentId=null)=>{
    const geometry=object.isMesh?object.geometry:null;
    const position=geometry?.attributes?.position;
    const hasNode=Boolean(object!==scene&&(object.children?.length||position));
    const id=hasNode?"gltf-node-"+object.uuid:parentId;
    if(hasNode){
      const localMatrix=object.matrix.toArray(),worldMatrix=object.matrixWorld.toArray();
      const part={id,name:object.name||object.type||"Scene node",kind:position?"mesh":"node",parentId,selectable:Boolean(position),
        transform:{localMatrix,worldMatrix},bounds:{min:[0,0,0],max:[0,0,0],size:[0,0,0]},triangleCount:0,vertexCount:0,
        sourceRef:{nodeUuid:object.uuid},metadata:{nodeType:object.type,visible:object.visible}};
      if(position){
        const index=geometry.index,vertexCount=position.count,localPositions=[],localIndices=[],partMaterialIds=[];
        for(let i=0;i<vertexCount;i++)localPositions.push(position.getX(i),position.getY(i),position.getZ(i));
        const total=index?index.count:vertexCount,groups=geometry.groups?.length?geometry.groups:[{start:0,count:total,materialIndex:0}];
        const materialList=Array.isArray(object.material)?object.material:[object.material];
        const localTriangleMaterials=[];
        for(const group of groups){
          const material=materialList[group.materialIndex||0],materialId=getMaterialId(material);
          if(materialId&&!partMaterialIds.includes(materialId))partMaterialIds.push(materialId);
          const start=group.start,end=group.start+group.count;
          for(let i=start;i+2<end;i+=3){
            const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,d=index?index.getX(i+2):i+2;
            if(a>=vertexCount||b>=vertexCount||d>=vertexCount)throw new Error("A glTF primitive érvénytelen vertex indexet tartalmaz.");
            localIndices.push(a,b,d);localTriangleMaterials.push(materialId);
          }
        }
        part.geometry={positions:Float32Array.from(localPositions),indices:Uint32Array.from(localIndices),
          normals:geometry.attributes.normal?Float32Array.from(Array.from({length:geometry.attributes.normal.count},(_,i)=>[geometry.attributes.normal.getX(i),geometry.attributes.normal.getY(i),geometry.attributes.normal.getZ(i)]).flat()):null,
          uvs:geometry.attributes.uv?Float32Array.from(Array.from({length:geometry.attributes.uv.count},(_,i)=>[geometry.attributes.uv.getX(i),geometry.attributes.uv.getY(i)]).flat()):null,
          colors:geometry.attributes.color?Float32Array.from(Array.from({length:geometry.attributes.color.count},(_,i)=>[geometry.attributes.color.getX(i),geometry.attributes.color.getY(i),geometry.attributes.color.getZ(i)]).flat()):null};
        part.bounds=makeBounds(localPositions);part.vertexCount=vertexCount;part.triangleCount=localIndices.length/3;part.materialIds=partMaterialIds;part.selectable=localIndices.length>0;
        part.metadata.triangleMaterialIds=localTriangleMaterials;
        const normal=geometry.attributes.normal,color=geometry.attributes.color,uv=geometry.attributes.uv;
        if(normal||color||uv){
          part.metadata.attributes={normals:Boolean(normal),colors:Boolean(color),uvs:Boolean(uv)};
        }
        const normalMatrix=new THREE.Matrix3().getNormalMatrix(object.matrixWorld),base=positions.length/3;
        for(let i=0;i<position.count;i++){
          const p=new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(object.matrixWorld);positions.push(p.x,p.y,p.z);
          if(color){const v=new THREE.Color().fromBufferAttribute(color,i);vertexColors.push(v.r,v.g,v.b);hasVertexColors=true;}else vertexColors.push(1,1,1);
          if(uv){uvs.push(uv.getX(i),uv.getY(i));hasUvs=true;}else uvs.push(0,0);
          if(normal){const n=new THREE.Vector3().fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();normals.push(n.x,n.y,n.z);hasNormals=true;}else normals.push(0,0,0);
        }
        for(const group of groups){const material=materialList[group.materialIndex||0],materialId=getMaterialId(material),start=group.start,end=group.start+group.count;
          for(let i=start;i+2<end;i+=3){indices.push(base+(index?index.getX(i):i),base+(index?index.getX(i+1):i+1),base+(index?index.getX(i+2):i+2));triangleMaterials.push(materialId?materials.findIndex(x=>x.id===materialId):-1);}
        }
      }
      assemblyParts.push(part);
    }
    for(const child of object.children||[])walk(child,hasNode?id:parentId);
  };
  walk(scene,null);
  if(!indices.length)throw new Error("A glTF/GLB fájl nem tartalmaz háromszöghálót.");
  return makeMesh(positions,indices,{format:file.name.toLowerCase().endsWith(".glb")?"glb":"gltf",sourceName:file.name,unit:"meter",coordinateSystem:"right-handed",upAxis:"Y",handedness:"right",
    materials,textures,triangleMaterials,vertexColors:hasVertexColors?vertexColors:null,uvs:hasUvs?uvs:null,normals:hasNormals?normals:null,
    assemblyParts,importWarnings:["A glTF/GLB scene-, node-, mesh-, primitive- és lokális/world transzformációs adatok megőrzésre kerültek. Külső erőforrások, textúraképek és csontozott animációk teljes round-trip támogatása külön feladat."]});
}
export async function importAny3DModel(file, options={}) {
  if(!(file instanceof Blob))throw new TypeError("A modellimporthoz File vagy Blob szükséges.");
  if(file.size>MESH_IMPORT_LIMITS.maxFileBytes)throw new Error("A fájlméret túllépi a biztonsági korlátot ("+MESH_IMPORT_LIMITS.maxFileBytes.toLocaleString("hu-HU")+" bájt).");
  const format=detectMeshImportFormat(file);
  if(!format)throw new Error("Nem támogatott fájlkiterjesztés. Támogatott: STL, 3MF, OBJ, PLY, glTF és GLB.");
  if(format==="stl"||format==="3mf")return importCoreModel(file,options);
  let mesh;
  if(format==="obj")mesh=await readOBJ(file);
  else if(format==="ply")mesh=await readPLY(file);
  else if(format==="gltf"||format==="glb")mesh=await readGLTF(file);
  else throw new Error(format.toUpperCase()+" import adapter még nincs aktiválva.");
  return {mesh,source:file,warnings:[...(mesh.unitWarning?[mesh.unitWarning]:[]),...(mesh.importWarnings||[])]};
}
