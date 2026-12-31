/**
 * Kiterjesztett, adapteralapú 3D import.
 * A kimenet a meshImport.js közös háló-adatmodelljét követi.
 * STL/3MF esetén a meglévő szigorú importert használja.
 */
import { import3DModel as importCoreModel, MESH_IMPORT_LIMITS } from "./meshImport.js";
import { MESH_FORMAT_INFO, detectMeshFormatFromContent } from "./conversion/formatRegistry.js";
import { createCompanionResolver, imageMimeType } from "./companionFiles.js";
import { parseMTL } from "./materialLibrary.js";

const FORMAT_INFO = MESH_FORMAT_INFO;

export function listMeshImportFormats() {
  return Object.entries(FORMAT_INFO).map(([id, value]) => ({ id, ...value }));
}
export function detectMeshImportFormat(file) {
  const name = String(file?.name || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop() : "";
  return FORMAT_INFO[ext]?.readStatus === "available" ? ext : null;
}
export async function detectMeshImportFormatFromFile(file) {
  if (!(file instanceof Blob)) throw new TypeError("A formátumfelismeréshez File vagy Blob szükséges.");
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 65536)).arrayBuffer());
  return detectMeshFormatFromContent(bytes, file.name || "", file.size);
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

/** Az OBJ-ben használt anyagnevekhez MTL-adatot és textúrát rendel a kísérőfájlokból. */
async function resolveOBJMaterials(materialNames,libraries,companionFiles) {
  const resolve=createCompanionResolver(companionFiles),definitions=new Map(),textures=[],textureIds=new Map(),warnings=[];
  const missingLibraries=[],missingTextures=new Set();
  for(const raw of libraries){
    // Az mtllib több fájlt is felsorolhat, de egyetlen, szóközös fájlnevet is jelenthet.
    const whole=resolve(raw),names=whole?[raw]:raw.split(/\s+/);
    for(const name of names){
      const library=whole||resolve(name);
      if(!library){missingLibraries.push(name);continue;}
      for(const item of parseMTL(await library.text()))if(!definitions.has(item.name))definitions.set(item.name,item);
    }
  }
  const materials=materialNames.map((name,index)=>{
    const item=definitions.get(name);
    if(!item)return {id:String(index),name};
    const {maps,...rest}=item,ids=[];let baseColorTextureId=null;
    for(const {field,uri,options} of maps){
      let id=textureIds.get(uri);
      if(!id){
        const image=resolve(uri);id="obj-texture-"+(textures.length+1);textureIds.set(uri,id);
        if(!image)missingTextures.add(uri);
        textures.push({id,name:uri.split(/[\\/]/).pop(),uri,mimeType:image?.type||imageMimeType(uri),blob:image||null,sizeBytes:image?.size??null,
          metadata:{field,uvOrigin:"bottom-left",options}});
      }
      if(!ids.includes(id))ids.push(id);
      if(field==="map")baseColorTextureId=id;
    }
    return {...rest,id:String(index),name,textureIds:ids,metadata:{...rest.metadata,baseColorTextureId}};
  });
  if(missingLibraries.length)warnings.push("Hiányzó MTL-fájl: "+missingLibraries.join(", ")+". Az anyagszínekhez válaszd ki az OBJ-vel együtt.");
  if(missingTextures.size)warnings.push("Hiányzó textúra: "+[...missingTextures].join(", ")+". A képekhez válaszd ki őket az OBJ-vel együtt.");
  const undefinedNames=libraries.length&&!missingLibraries.length?materialNames.filter((name,index)=>index&&!definitions.has(name)):[];
  if(undefinedNames.length)warnings.push("Az MTL nem tartalmazza ezeket az anyagokat: "+undefinedNames.join(", ")+".");
  return {materials,textures,warnings};
}
async function readOBJ(file,{companionFiles=[]}={}) {
  const libraries=[];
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
    else if(tag==="mtllib"){const name=line.slice(tag.length).trim();if(name&&!libraries.includes(name))libraries.push(name);}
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
  const {materials,textures,warnings}=await resolveOBJMaterials(materialNames,libraries,companionFiles);
  return makeMesh(outP,indices,{format:"obj",sourceName:file.name,materials,textures,
    triangleMaterials,uvs:texcoords.length?outUv:null,normals:normals.length?outN:null,assemblyParts,
    importWarnings:warnings});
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
// Szegmentált PLY-kban elterjedt, objektumot azonosító lap- vagy csúcstulajdonságok.
const PLY_GROUP_PROPERTIES=["object_id","object_index","objectid","object","part_id","part","group_id","group","component_id","component","instance_id","segment_id","label"];
async function readPLY(file) {
  const bytes=new Uint8Array(await file.arrayBuffer()),header=parsePLYHeader(bytes),vertex=header.elements.find(e=>e.name==="vertex"),faces=header.elements.find(e=>e.name==="face");
  if(!vertex||!faces)throw new Error("A PLY-hez vertex és face elem szükséges.");
  if(vertex.count>5_000_000||faces.count>5_000_000)throw new Error("A PLY túllépi a biztonsági elemszámkorlátot.");
  const ascii=header.format==="ascii",littleEndian=header.format==="binary_little_endian",view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let offset=header.dataOffset,tokens=null,cursor=0;
  if(ascii)tokens=new TextDecoder("utf-8",{fatal:true}).decode(bytes.subarray(offset)).split(/\s+/).filter(Boolean);
  const readScalar=type=>{
    const def=PLY_TYPES[type];if(!def)throw new Error("Nem támogatott PLY adattípus: "+type);
    if(ascii){if(cursor>=tokens.length)throw new Error("A PLY adatai hiányosak.");return Number(tokens[cursor++]);}
    if(offset+def[1]>bytes.length)throw new Error("A PLY bináris adatcsonka.");
    const value=view[def[0]](offset,littleEndian);offset+=def[1];return value;
  };
  const readProperty=property=>{
    if(property[0]!=="list")return readScalar(property[0]);
    const count=readScalar(property[1]);
    if(!Number.isInteger(count)||count<0||count>100000)throw new Error("Hibás PLY listaméret.");
    return Array.from({length:count},()=>readScalar(property[2]));
  };
  const propertyName=property=>property[property.length-1];
  const findProperty=(element,names)=>names.map(name=>element.properties.findIndex(property=>property[0]!=="list"&&propertyName(property).toLowerCase()===name)).find(index=>index>=0)??-1;
  const findAll=(element,variants)=>variants.map(names=>names.map(name=>findProperty(element,[name]))).find(list=>list.every(index=>index>=0))||null;
  const xyz=findAll(vertex,[["x","y","z"]]),rgb=findAll(vertex,[["red","green","blue"],["diffuse_red","diffuse_green","diffuse_blue"]]);
  const alpha=findProperty(vertex,["alpha"]),normal=findAll(vertex,[["nx","ny","nz"]]),uv=findAll(vertex,[["s","t"],["u","v"],["texture_u","texture_v"]]);
  if(!xyz)throw new Error("A PLY hibás csúcskoordinátát tartalmaz.");
  const colorIndices=rgb?[...rgb,...(alpha>=0?[alpha]:[])]:[];
  // Egész típusú színcsatorna a típus maximumára, lebegőpontos változatlanul 0..1 tartományra értendő.
  const colorScales=colorIndices.map(index=>({uchar:255,uint8:255,ushort:65535,uint16:65535})[vertex.properties[index][0]]||1);
  const faceList=faces.properties.findIndex(property=>property[0]==="list"&&["vertex_indices","vertex_index"].includes(propertyName(property)));
  if(faceList<0)throw new Error("A PLY hibás vagy hiányzó lapindexet tartalmaz.");
  const faceGroup=findProperty(faces,PLY_GROUP_PROPERTIES),vertexGroup=faceGroup<0?findProperty(vertex,PLY_GROUP_PROPERTIES):-1;
  const positions=[],colors=[],normals=[],uvs=[],indices=[],vertexGroups=[],triangleGroups=[];
  // Az elemeket a fejléc sorrendjében kell olvasni, a nem ismert elemeket átlépve.
  for(const element of header.elements)for(let i=0;i<element.count;i++){
    const row=element.properties.map(readProperty);
    if(element===vertex){
      const point=xyz.map(index=>row[index]);
      if(!point.every(Number.isFinite))throw new Error("A PLY hibás csúcskoordinátát tartalmaz.");
      positions.push(...point);
      colorIndices.forEach((index,c)=>colors.push(row[index]/colorScales[c]));
      if(normal)for(const index of normal)normals.push(row[index]);
      if(uv)for(const index of uv)uvs.push(row[index]);
      if(vertexGroup>=0)vertexGroups.push(row[vertexGroup]);
    }else if(element===faces){
      const list=row[faceList];
      if(list.length<3||list.some(v=>!Number.isInteger(v)||v<0||v>=vertex.count))throw new Error("A PLY hibás lapindexet tartalmaz.");
      for(let j=1;j<list.length-1;j++){
        indices.push(list[0],list[j],list[j+1]);
        if(faceGroup>=0)triangleGroups.push(row[faceGroup]);
      }
    }
  }
  // Csúcsszintű azonosítónál a lap az első csúcsának csoportjába tartozik.
  if(vertexGroup>=0)for(let i=0;i<indices.length;i+=3)triangleGroups.push(vertexGroups[indices[i]]);
  const finite=values=>values.length&&values.every(Number.isFinite)?values:null;
  const mesh=makeMesh(positions,indices,{format:"ply",sourceName:file.name,vertexColors:finite(colors),normals:finite(normals),uvs:finite(uvs)});
  if(triangleGroups.length){
    mesh.triangleGroups=triangleGroups;
    mesh.triangleGroupProperty=propertyName(faceGroup>=0?faces.properties[faceGroup]:vertex.properties[vertexGroup]);
  }
  return mesh;
}

/** glTF textúra eredeti, beágyazott vagy kísérőfájlból származó képadata. */
async function readGLTFTextureImage(gltf,texture,resolve) {
  const json=gltf.parser?.json,index=gltf.parser?.associations?.get(texture)?.textures,definition=json?.textures?.[index];
  const image=json?.images?.[definition?.source??definition?.extensions?.EXT_texture_webp?.source];
  if(!image)return {};
  if(image.bufferView!==undefined){
    const blob=new Blob([await gltf.parser.getDependency("bufferView",image.bufferView)],{type:image.mimeType||""});
    return {blob,mimeType:image.mimeType||null,sizeBytes:blob.size,uri:null};
  }
  if(/^data:/i.test(image.uri||"")){const blob=await (await fetch(image.uri)).blob();return {blob,mimeType:blob.type,sizeBytes:blob.size,uri:null};}
  const file=resolve(image.uri);
  return {blob:file||null,mimeType:file?.type||image.mimeType||imageMimeType(image.uri),sizeBytes:file?.size??null,uri:image.uri||null};
}
async function readGLTF(file,{companionFiles=[]}={}) {
  const THREE=await import("three");
  const { GLTFLoader }=await import("three/addons/loaders/GLTFLoader.js");
  // Külső .bin/kép csak a felhasználó által átadott fájlból töltődhet; más cím hálózati kérés nélkül hibára fut.
  const resolve=createCompanionResolver(companionFiles),objectUrls=[],missing=new Set(),manager=new THREE.LoadingManager();
  manager.setURLModifier(url=>{
    if(/^(?:data|blob):/i.test(url))return url;
    const companion=resolve(url);
    if(!companion){missing.add(url);return "data:,";}
    const objectUrl=URL.createObjectURL(companion);objectUrls.push(objectUrl);return objectUrl;
  });
  const loader=new GLTFLoader(manager),buffer=await file.arrayBuffer();
  const gltf=await new Promise((accept,reject)=>{
    if(file.name.toLowerCase().endsWith(".glb"))loader.parse(buffer,"",accept,reject);
    else loader.parse(new TextDecoder().decode(buffer),"",accept,reject);
  }).catch(error=>{throw missing.size?new Error("Hiányzó glTF-kísérőfájl: "+[...missing].join(", ")+". Válaszd ki a modellel együtt."):error;})
    .finally(()=>objectUrls.forEach(url=>URL.revokeObjectURL(url)));
  const scene=gltf.scene||gltf.scenes?.[0];
  if(!scene)throw new Error("A glTF fájl nem tartalmaz megjeleníthető jelenetet.");
  scene.updateMatrixWorld(true);
  const positions=[],indices=[],materials=[],textures=[],triangleMaterials=[],vertexColors=[],uvs=[],normals=[],assemblyParts=[];
  const materialIds=new Map(),textureIds=new Map(),textureSources=[];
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
          textureSources.push(texture);
          textures.push({id:textureId,name:texture.name||field,mimeType:texture.userData?.mimeType||null,
            sourceRef:{uuid:texture.uuid},metadata:{field,uvOrigin:"top-left",channel:texture.channel??0,mapping:texture.mapping}});
        }
        const textureId=textureIds.get(texture.uuid);if(!textureRefs.includes(textureId))textureRefs.push(textureId);
      }
      materials.push({id,name:material.name||id,baseColor:color?[color.r,color.g,color.b,material.opacity??1]:null,
        metallicFactor:Number.isFinite(material.metalness)?material.metalness:null,
        roughnessFactor:Number.isFinite(material.roughness)?material.roughness:null,textureIds:textureRefs,
        opacity:Number.isFinite(material.opacity)?material.opacity:1,
        metadata:{transparent:Boolean(material.transparent),side:material.side,baseColorTextureId:textureIds.get(material.map?.uuid)||null}});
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
  for(let i=0;i<textures.length;i++)textures[i]={...textures[i],...await readGLTFTextureImage(gltf,textureSources[i],resolve)};
  return makeMesh(positions,indices,{format:file.name.toLowerCase().endsWith(".glb")?"glb":"gltf",sourceName:file.name,unit:"meter",coordinateSystem:"right-handed",upAxis:"Y",handedness:"right",
    materials,textures,triangleMaterials,vertexColors:hasVertexColors?vertexColors:null,uvs:hasUvs?uvs:null,normals:hasNormals?normals:null,
    assemblyParts,importWarnings:["A glTF/GLB scene-, node-, mesh-, primitive- és lokális/world transzformációs adatok megőrzésre kerültek. A csontozott animációk nem kerülnek át.",...(missing.size?["Hiányzó textúra: "+[...missing].join(", ")+". Válaszd ki a modellel együtt."]:[])]});
}
export async function importAny3DModel(file, options={}) {
  if(!(file instanceof Blob))throw new TypeError("A modellimporthoz File vagy Blob szükséges.");
  if(file.size>MESH_IMPORT_LIMITS.maxFileBytes)throw new Error("A fájlméret túllépi a biztonsági korlátot ("+MESH_IMPORT_LIMITS.maxFileBytes.toLocaleString("hu-HU")+" bájt).");
  const format=await detectMeshImportFormatFromFile(file);
  if(!format)throw new Error("Nem támogatott fájlkiterjesztés. Támogatott: STL, 3MF, OBJ, PLY, glTF és GLB.");
  if(format==="stl"||format==="3mf")return importCoreModel(file,options);
  let mesh;
  if(format==="obj")mesh=await readOBJ(file,options);
  else if(format==="ply")mesh=await readPLY(file);
  else if(format==="gltf"||format==="glb")mesh=await readGLTF(file,options);
  else throw new Error(format.toUpperCase()+" import adapter még nincs aktiválva.");
  // A háló csak sima adatot tartalmazhat (lásd meshClone.js), ezért a képfájlok azon kívül kerülnek átadásra.
  const textureBlobs={};
  mesh.textures=mesh.textures.map(({blob,...texture})=>{if(blob)textureBlobs[texture.id]=blob;return texture;});
  return {mesh,source:file,textureBlobs,warnings:[...(mesh.unitWarning?[mesh.unitWarning]:[]),...(mesh.importWarnings||[])]};
}
