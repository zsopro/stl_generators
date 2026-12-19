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
function splitConnectedComponents(mesh) {
  const parent=Array.from({length:mesh.vertexCount},(_,i)=>i);
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  for(let i=0;i<mesh.indices.length;i+=3){const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];union(a,b);union(b,c);}
  const groups=new Map();
  for(let i=0;i<mesh.indices.length;i+=3){const root=find(mesh.indices[i]);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]);}
  return [...groups.values()].map((indices,index)=>{
    const map=new Map(),positions=[],remapped=[];
    for(const old of indices){let next=map.get(old);if(next===undefined){next=map.size;map.set(old,next);positions.push(mesh.positions[old*3],mesh.positions[old*3+1],mesh.positions[old*3+2]);}remapped.push(next);}
    const typedPositions=Float32Array.from(positions),typedIndices=Uint32Array.from(remapped);
    return {id:`part-${index+1}`,name:`Alkatrész ${index+1}`,geometry:{positions:typedPositions,indices:typedIndices},
      bounds:boundsFor(typedPositions),vertexCount:typedPositions.length/3,triangleCount:typedIndices.length/3,
      metadata:{sourceFormat:mesh.format,splitMethod:"vertex-connectivity"}};
  });
}
function meshComponent(mesh,id,name) {
  return {id,name,geometry:{positions:mesh.positions,indices:mesh.indices},bounds:mesh.bounds,
    vertexCount:mesh.vertexCount,triangleCount:mesh.triangleCount,
    materialIds:(mesh.materials||[]).map((_,i)=>String(i)),metadata:{sourceFormat:mesh.format,vertexColors:mesh.vertexColors||null,uvs:mesh.uvs||null,normals:mesh.normals||null,triangleMaterials:mesh.triangleMaterials||null}};
}
export async function inspectAssembly(file, options={}) {
  if(!(file instanceof Blob)) throw new TypeError("A File or Blob is required.");
  const signature=await detectAssemblyFileFormat(file);
  const format=detectMeshImportFormat(file);
  if(!format) throw new Error("Unsupported or unrecognized 3D file extension.");
  const imported=await importAny3DModel(file,{tolerant:options.tolerant===true,limits:options.limits});
  const mesh=imported.mesh, warnings=[...(imported.warnings||[])];
  if(signature.note)warnings.push(signature.note);
  let components=[];
  if(format==="stl") {
    components=splitConnectedComponents(mesh);
    if(components.length===1) components[0].name=file.name.replace(/\.stl$/i,"")||"STL model";
    if(components.length>1) warnings.push(`STL connected-component separation found ${components.length} independent shells. STL itself does not store assembly hierarchy or part names.`);
  } else if((format==="3mf"||format==="gltf"||format==="glb"||format==="obj") && Array.isArray(mesh.assemblyParts) && mesh.assemblyParts.length) {
    components=mesh.assemblyParts;
  } else {
    components=[meshComponent(mesh,"model-1",file.name.replace(/\.[^.]+$/,"")||"Imported model")];
    warnings.push(`${format.toUpperCase()} is currently exposed through the existing mesh adapter as one combined geometry. Native per-object hierarchy extraction is pending in the format-specific adapter; no separate parts are fabricated.`);
  }
  const materials=(mesh.materials||[]).map((item,index)=>({id:String(index),...item}));
  const assembly=createAssemblyDocument({name:file.name,source:{name:file.name,format,sizeBytes:file.size,unit:mesh.unit,coordinateSystem:mesh.coordinateSystem,upAxis:mesh.upAxis,handedness:mesh.handedness,capabilities:{nativeHierarchy:components.some(item=>item.parentId)||components.length>1,preservesTransforms:format==="3mf"||format==="gltf"||format==="glb",preservesMaterials:materials.length>0,preservesTextures:(mesh.textures||[]).length>0,supportsInstances:format==="3mf"||format==="gltf"||format==="glb"}},
    components,geometries:mesh.geometries||[],materials,textures:mesh.textures||[],warnings,metadata:{partial:mesh.partial===true,unitWarning:mesh.unitWarning||null}});
  return {assembly,source:file,mesh,adapterStatus:format==="stl"?"connected-components":mesh.assemblyParts?.length?"native-scene-assembly":"combined-mesh"};
}
