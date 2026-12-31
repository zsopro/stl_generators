/**
 * MAIS inspection pipeline.
 * Reuses the existing import adapters; format-specific scene extraction is delegated
 * to adapters. STL/PLY part separation lives in js/meshComponents.js.
 */
import { importAny3DModel, detectMeshImportFormat } from "../../js/meshImportAdapters.js";
import { createAssemblyDocument } from "./assemblyDataContract.js";
import { detectAssemblyFileFormat } from "./formatDetection.js";
import { splitImportedMesh, splitMeshConnectedComponents } from "../../js/meshComponents.js";

// Visszafelé kompatibilis export; a megvalósítás közös modulban van.
export { splitMeshConnectedComponents };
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
  if(format==="stl"||format==="ply") {
    splitImportedMesh(mesh);
    components=mesh.assemblyParts?.length?mesh.assemblyParts:[meshComponent(mesh,"model-1",file.name.replace(/\.[^.]+$/,"")||`${format.toUpperCase()} model`)];
    warnings.push(...(mesh.assemblyWarnings||[]));
  } else if((format==="3mf"||format==="gltf"||format==="glb"||format==="obj"||format==="amf") && Array.isArray(mesh.assemblyParts) && mesh.assemblyParts.length) {
    components=mesh.assemblyParts;
  } else {
    components=[meshComponent(mesh,"model-1",file.name.replace(/\.[^.]+$/,"")||"Imported model")];
    warnings.push(`${format.toUpperCase()} is currently exposed through the existing mesh adapter as one combined geometry. Native per-object hierarchy extraction is pending in the format-specific adapter; no separate parts are fabricated.`);
  }
  const materials=(mesh.materials||[]).map((item,index)=>({id:String(index),...item,
    // A 3MF anyagcsoportok saját sorszámozása ütközhet; az alkatrészek az összesített indexre hivatkoznak.
    ...(format==="3mf"?{id:String(index)}:{})}));
  const textures=(mesh.textures||[]).map(item=>({...item,blob:imported.textureBlobs?.[item.id]||null}));
  const assembly=createAssemblyDocument({name:file.name,source:{name:file.name,format,sizeBytes:file.size,unit:mesh.unit,coordinateSystem:mesh.coordinateSystem,upAxis:mesh.upAxis,handedness:mesh.handedness,capabilities:{nativeHierarchy:["3mf","gltf","glb","obj","amf"].includes(format)&&(components.some(item=>item.parentId)||components.length>1),preservesTransforms:["3mf","gltf","glb","amf"].includes(format),preservesMaterials:materials.length>0,preservesTextures:textures.length>0&&textures.every(item=>item.blob),supportsInstances:false}},
    components,geometries:mesh.geometries||[],materials,textures,warnings,metadata:{partial:mesh.partial===true,unitWarning:mesh.unitWarning||null,
      // A szeletelőből származó festési adatok (Bambu/Prusa) megmaradnak.
      slicerPaint:mesh.slicerPaint||null}});
  return {assembly,source:file,mesh,warnings,adapterStatus:format==="stl"||(format==="ply"&&components.length>1)?"connected-components":mesh.assemblyParts?.length?"native-scene-assembly":"combined-mesh"};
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
  const imported=await importAny3DModel(file,{tolerant:options.tolerant===true,limits:options.limits,companionFiles:options.companionFiles});
  return inspectImportedAssembly(file,imported,options);
}
