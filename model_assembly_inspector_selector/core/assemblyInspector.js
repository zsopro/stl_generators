/**
 * MAIS inspection pipeline.
 * Reuses the existing import adapters; format-specific scene extraction is delegated
 * to adapters as they become available. STL disconnected shells are separated here.
 */
import { importAny3DModel, detectMeshImportFormat } from "../../js/meshImportAdapters.js";
import { createAssemblyDocument } from "./assemblyDataContract.js";
import { detectAssemblyFileFormat } from "./formatDetection.js";

function boundsFor(positions) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3) for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a]);}
  return {min,max,size:max.map((v,i)=>v-min[i])};
}
export function splitMeshConnectedComponents(mesh) {
  const count=mesh.vertexCount,positions=mesh.positions;
  if(!Number.isInteger(count)||count<1||!positions||positions.length!==count*3)throw new Error("Invalid STL vertex buffer.");
  const parent=Array.from({length:count},(_,i)=>i);
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a]);}
  const scale=Math.max(max[0]-min[0],max[1]-min[1],max[2]-min[2]);
  const magnitude=Math.max(Math.abs(...min),Math.abs(...max),Number.MIN_VALUE);
  const tolerance=Math.max(scale*1e-7,magnitude*Number.EPSILON*8,Number.MIN_VALUE),spatial=new Map();
  for(let i=0;i<count;i++){
    const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
    const key=[x,y,z].map(v=>Math.round(v/tolerance)).join(",");
    const previous=spatial.get(key);
    if(previous===undefined)spatial.set(key,i);else union(previous,i);
  }
  const groups=new Map();
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],d=mesh.indices[i+2];
    if(![a,b,d].every(v=>Number.isInteger(v)&&v>=0&&v<count))throw new Error("Invalid STL triangle index.");
    const root=find(a);if(!groups.has(root))groups.set(root,[]);groups.get(root).push([a,b,d]);
  }
  return [...groups.values()].map((triangles,index)=>{
    const map=new Map(),outPositions=[],outIndices=[],triangleMaterialIndices=[];
    const vertexAttributes={};
    for(const field of ["normals","vertexColors","uvs"]){
      const data=mesh[field];if(data)vertexAttributes[field]=[];
    }
    for(let face=0;face<triangles.length;face++){
      for(const old of triangles[face]){
        let next=map.get(old);
        if(next===undefined){
          next=map.size;map.set(old,next);
          outPositions.push(positions[old*3],positions[old*3+1],positions[old*3+2]);
          if(vertexAttributes.normals)vertexAttributes.normals.push(...mesh.normals.slice(old*3,old*3+3));
          if(vertexAttributes.vertexColors)vertexAttributes.vertexColors.push(...mesh.vertexColors.slice(old*3,old*3+3));
          if(vertexAttributes.uvs)vertexAttributes.uvs.push(...mesh.uvs.slice(old*2,old*2+2));
        }
        outIndices.push(next);
      }
      if(mesh.triangleMaterials){const material=Number(mesh.triangleMaterials[face]);triangleMaterialIndices.push(Number.isInteger(material)?material:0xffffffff);}
    }
    const typedPositions=Float32Array.from(outPositions),typedIndices=Uint32Array.from(outIndices);
    return {id:`part-${index+1}`,name:`Alkatrész ${index+1}`,kind:"mesh",selectable:true,
      geometry:{positions:typedPositions,indices:typedIndices,...Object.fromEntries(Object.entries(vertexAttributes).map(([k,v])=>[k,Float32Array.from(v)]))},
      bounds:boundsFor(typedPositions),vertexCount:typedPositions.length/3,triangleCount:typedIndices.length/3,
      materialIds:(mesh.materials||[]).map((_,i)=>String(i)),
      metadata:{sourceFormat:mesh.format,splitMethod:"welded-vertex-connectivity",triangleMaterialIndices}};
  });
}
function meshComponent(mesh,id,name) {
  return {id,name,kind:"mesh",selectable:true,
    geometry:{positions:mesh.positions,indices:mesh.indices,normals:mesh.normals||null,uvs:mesh.uvs||null,colors:mesh.vertexColors||null},
    bounds:mesh.bounds,vertexCount:mesh.vertexCount,triangleCount:mesh.triangleCount,
    materialIds:(mesh.materials||[]).map((_,i)=>String(i)),
    metadata:{sourceFormat:mesh.format,vertexColors:mesh.vertexColors||null,uvs:mesh.uvs||null,normals:mesh.normals||null,
      triangleMaterials:mesh.triangleMaterials||null,triangleMaterialIndices:mesh.triangleMaterials||null}};
}
export async function inspectImportedAssembly(file, imported, options={}) {
  if(!(file instanceof Blob)) throw new TypeError("A File or Blob is required.");
  if(!imported?.mesh)throw new TypeError("A previously imported mesh result is required.");
  const signature=await detectAssemblyFileFormat(file);
  const format=detectMeshImportFormat(file);
  if(!format) throw new Error("Unsupported or unrecognized 3D file extension.");
  const mesh=imported.mesh,warnings=[...(imported.warnings||[])];
  if(signature.note)warnings.push(signature.note);
  let components=[];
  if(format==="stl") {
    if(mesh.assemblySplitProcessed){
      components=mesh.assemblyParts?.length?mesh.assemblyParts:[meshComponent(mesh,"model-1",file.name.replace(/\.stl$/i,"")||"STL model")];
    }else{
      components=splitMeshConnectedComponents(mesh);
      if(components.length===1)components[0].name=file.name.replace(/\.stl$/i,"")||"STL model";
    }
    if(components.length>1)warnings.push(`STL connected-component separation found ${components.length} independent shells. STL itself does not store assembly hierarchy or part names.`);
  } else if((format==="3mf"||format==="gltf"||format==="glb"||format==="obj") && Array.isArray(mesh.assemblyParts) && mesh.assemblyParts.length) {
    components=mesh.assemblyParts;
  } else {
    components=[meshComponent(mesh,"model-1",file.name.replace(/\.[^.]+$/,"")||"Imported model")];
    warnings.push(`${format.toUpperCase()} is currently exposed through the existing mesh adapter as one combined geometry. Native per-object hierarchy extraction is pending in the format-specific adapter; no separate parts are fabricated.`);
  }
  const materials=(mesh.materials||[]).map((item,index)=>({id:String(index),...item}));
  const assembly=createAssemblyDocument({name:file.name,source:{name:file.name,format,sizeBytes:file.size,unit:mesh.unit,coordinateSystem:mesh.coordinateSystem,upAxis:mesh.upAxis,handedness:mesh.handedness,capabilities:{nativeHierarchy:["3mf","gltf","glb","obj"].includes(format)&&(components.some(item=>item.parentId)||components.length>1),preservesTransforms:["3mf","gltf","glb"].includes(format),preservesMaterials:materials.length>0,preservesTextures:false,supportsInstances:false}},
    components,geometries:mesh.geometries||[],materials,textures:mesh.textures||[],warnings,metadata:{partial:mesh.partial===true,unitWarning:mesh.unitWarning||null}});
  return {assembly,source:file,mesh,warnings,adapterStatus:format==="stl"?"connected-components":mesh.assemblyParts?.length?"native-scene-assembly":"combined-mesh"};
}
export async function inspectAssembly(file, options={}) {
  if(!(file instanceof Blob)) throw new TypeError("A File or Blob is required.");
  // Validate content signature and extension before invoking a format parser.
  // This ensures mislabeled or arbitrary files fail with the deterministic
  // format-mismatch error instead of leaking parser-specific errors.
  const signature=await detectAssemblyFileFormat(file);
  const format=detectMeshImportFormat(file);
  if(!format)throw new Error("Unsupported or unrecognized 3D file extension.");
  if(signature.format!==format)throw new Error(`File extension does not match detected content ${signature.format.toUpperCase()}.`);
  const imported=await importAny3DModel(file,{tolerant:options.tolerant===true,limits:options.limits});
  return inspectImportedAssembly(file,imported,options);
}
