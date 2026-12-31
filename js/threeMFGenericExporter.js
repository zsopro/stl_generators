/** 3MF Core exporter for Generic Assets. Mesh transforms are baked; coordinates remain millimeters.
 * Each source mesh is emitted as an independent 3MF object. By default every object also
 * becomes its own build item, which preserves closed-shell topology for overlapping
 * multi-material relief layers.
 *
 * With `assembly`, the objects instead become components of a single build item, so a
 * slicer imports one assembled model whose parts keep their relative position and their
 * own color. Use it for multi-part, multi-color assemblies; the per-part geometry is
 * unchanged either way.
 *
 * `slicerTarget` ("bambu" | "prusa" | "generic") esetén a háromszögenkénti
 * anyag-hozzárendelés mellé a szeletelő saját festési attribútuma is kikerül,
 * így a Bambu Studio / PrusaSlicer a filamenteket automatikusan hozzárendeli.
 */
import { meshPoint as point } from "./meshTransforms.js";
import { normalizeHexColor } from "./hexColor.js";
import { packageFilesAsZip } from "./zipPackager.js";
import {
  PRUSA_SLIC3R_NAMESPACE, buildBambuModelSettings, encodeTrianglePaintState,
  normalizeSlicerTarget, planFilamentMapping, slicerPaintAttributeName
} from "./slicerPaintEncoding.js";
function xml(value){return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
function safeName(value){return String(value||"asset").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"")||"asset";}
function vertexColor(mesh,index){const colors=mesh.vertexColors;if(!colors)return null;const count=mesh.positions.length/3,channels=colors.length===count*4?4:3,at=index*channels;return "#"+[0,1,2].map(c=>Math.max(0,Math.min(255,Math.round(colors[at+c]))).toString(16).padStart(2,"0")).join("").toUpperCase();}
export async function exportGenericAssetTo3MF(asset,{filename=`${safeName(asset.name)}.3mf`,assembly=false,slicerTarget="generic"}={}){
  const target=normalizeSlicerTarget(slicerTarget);
  if(assembly&&!asset.meshes?.length)throw new Error("3MF: az összeillesztett exporthoz legalább egy háló szükséges.");
  const materials=[],materialMap=new Map(),parts=[],objects=[],buildItems=[],settingsObjects=[],paletteId=1_000_000+asset.meshes.length;
  const addMaterial=(name,color)=>{const key=normalizeHexColor(color,"#B8C0CC");if(materialMap.has(key))return materialMap.get(key);const id=materials.length;materials.push({name:String(name||("Material "+(id+1))),color:key});materialMap.set(key,id);return id;};
  const partObjectCount=asset.meshes.length;
  for(const [mi,mesh] of asset.meshes.entries()){
    if(!mesh.positions?.length||!mesh.indices?.length||mesh.indices.length%3)throw new Error(`3MF: a(z) ${mesh.name||mi+1} mesh üres vagy hiányos.`);
    const vertices=[];
    for(let i=0;i<mesh.positions.length;i+=3){const p=point(mesh,i/3);if(!p.every(Number.isFinite))throw new Error("3MF: nem véges csúcskoordináta.");vertices.push(p);}
    const baseMaterials=(mesh.materials||[]).map((mat,index)=>addMaterial(mat.name||`Mesh ${mi+1} material ${index+1}`,mat.color));
    const fallback=baseMaterials[0]??addMaterial(mesh.name||`Mesh ${mi+1}`,"#B8C0CC");
    const triangles=[];
    for(let t=0;t<mesh.indices.length;t+=3){
      const ids=[Number(mesh.indices[t]),Number(mesh.indices[t+1]),Number(mesh.indices[t+2])];
      if(ids.some(index=>!Number.isInteger(index)||index<0||index>=vertices.length))throw new Error(`3MF: érvénytelen index a(z) ${mesh.name||mi+1} meshben.`);
      let materialId=mesh.triangleMaterials?baseMaterials[mesh.triangleMaterials[t/3]]:fallback;
      if(mesh.vertexColors){const cols=ids.map(index=>vertexColor(mesh,index));if(cols.every(Boolean)){const rgb=[0,1,2].map(c=>Math.round(cols.reduce((sum,color)=>sum+parseInt(color.slice(1+c*2,3+c*2),16),0)/3));materialId=addMaterial("Vertex color","#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join(""));}}
      if(!Number.isInteger(materialId))throw new Error(`3MF: érvénytelen anyaghivatkozás a(z) ${mesh.name||mi+1} meshben.`);
      triangles.push({v:ids,pid:materialId});
    }
    parts.push({objectId:3+mi,name:mesh.name||("Mesh "+(3+mi)),vertices,triangles}); // Resource ID 2 is reserved for the base-material palette.
  }
  if(!parts.length||!materials.length)throw new Error("3MF: nincs exportálható háromszögháló.");
  // A filamentterv csak a teljes paletta ismeretében készíthető el, ezért a
  // festési attribútumokat a mesh-ek bejárása után írjuk ki.
  const {mapping:filamentMapping,warnings:paintWarnings}=planFilamentMapping(materials.map(item=>item.color));
  const paintAttributeName=slicerPaintAttributeName(target);
  let paintedTriangles=0;
  for(const part of parts){
    // Összeillesztett exportnál az egyetlen build item a komponens-burkoló, a
    // mesh-objektumok viszont nem build itemek. A Bambu az objektum-beállításokat
    // a build item objektumához köti, ezért a burkolón keresztül hivatkozott
    // alkatrészek alap-extrudere nem érvényesülne, és minden festetlen háromszög
    // az 1. filamentre esne vissza. Ezért itt az alapot 1-en tartjuk, és minden
    // ettől eltérő háromszög explicit festést kap: így az eredmény nem függ attól,
    // hogyan oldja fel a szeletelő az objektum-beállítás kulcsát.
    let baseExtruder=1;
    if(target==="bambu"&&!assembly){
      const counts=new Map();
      for(const triangle of part.triangles){const filament=filamentMapping[triangle.pid];counts.set(filament,(counts.get(filament)||0)+1);}
      let best=-1;
      for(const [filament,count] of counts)if(count>best||(count===best&&filament<baseExtruder)){best=count;baseExtruder=filament;}
    }
    const vertexXml=part.vertices.map(p=>`<vertex x="${p[0].toFixed(6)}" y="${p[1].toFixed(6)}" z="${p[2].toFixed(6)}"/>`).join("");
    const triangleXml=part.triangles.map(t=>{
      const filament=filamentMapping[t.pid];
      const paint=paintAttributeName&&filament!==baseExtruder?` ${paintAttributeName}="${encodeTrianglePaintState(filament)}"`:"";
      if(paint)paintedTriangles++;
      return `<triangle v1="${t.v[0]}" v2="${t.v[1]}" v3="${t.v[2]}" pid="${paletteId}" p1="${t.pid}"${paint}/>`;
    }).join("");
    objects.push(`<object id="${part.objectId}" name="${xml(part.name)}" type="model" pid="${paletteId}"><mesh><vertices>${vertexXml}</vertices><triangles>${triangleXml}</triangles></mesh></object>`);
    if(!assembly)buildItems.push(`<item objectid="${part.objectId}"/>`);
    // Csak a mesh-objektumok kapnak extruder-beállítást; a komponens-burkoló nem.
    settingsObjects.push({id:part.objectId,name:part.name,extruder:baseExtruder});
  }
  // A komponenseket tartalmazó objektum a hivatkozott objektumok UTÁN következik,
  // ahogy a 3MF Core megköveteli; így a szeletelő egyetlen, helyükön tartott
  // alkatrészekből álló összeállítást tölt be.
  const assemblyName=typeof assembly==="string"?assembly:(assembly?.name||asset.name||"Assembly");
  if(assembly){
    const assemblyId=3+asset.meshes.length;
    objects.push(`<object id="${assemblyId}" name="${xml(assemblyName)}" type="model"><components>${asset.meshes.map((_,mi)=>`<component objectid="${3+mi}"/>`).join("")}</components></object>`);
    buildItems.push(`<item objectid="${assemblyId}"/>`);
  }
  const materialXml=materials.map(m=>`<base name="${xml(m.name)}" displaycolor="${m.color}FF"/>`).join("");
  const prusaNamespace=target==="prusa"?` xmlns:slic3rpe="${PRUSA_SLIC3R_NAMESPACE}"`:"";
  const modelXml=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"${prusaNamespace}><resources><basematerials id="${paletteId}">${materialXml}</basematerials>${objects.join("")}</resources><build>${buildItems.join("")}</build></model>`;
  const types='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'+(target==="bambu"?'<Default Extension="config" ContentType="text/xml"/>':"")+'</Types>';
  const rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const packageEntries=[{filename:"[Content_Types].xml",content:types},{filename:"_rels/.rels",content:rels},{filename:"3D/3dmodel.model",content:modelXml}];
  if(target==="bambu")packageEntries.push({filename:"Metadata/model_settings.config",content:buildBambuModelSettings(settingsObjects)});
  const warnings=target==="generic"?[]:[...paintWarnings];
  // A <components> által hivatkozott objektumokon lévő háromszög-festést valódi szeletelőben még nem próbáltuk ki.
  if(assembly&&target!=="generic")warnings.push("Összeillesztett (komponensekből álló) exportnál minden filament explicit festést kap, mert a komponens-burkolón keresztül hivatkozott alkatrészek objektum-extrudere nem feltétlenül érvényesül. A szeletelő-festés valódi szeletelőben még nem ellenőrzött; importálás után ellenőrizd a filament-hozzárendelést.");
  const packed=await packageFilesAsZip(packageEntries,{filename});
  return {blob:new Blob([await packed.blob.arrayBuffer()],{type:"model/3mf"}),filename,warnings,
    slicerPaint:{target,paintedTriangles,filamentMapping,objectExtruders:settingsObjects.map(item=>({objectId:item.id,extruder:item.extruder}))},
    metadata:{meshCount:asset.meshes.length,objectCount:objects.length,partObjectCount,vertexCount:asset.meshes.reduce((sum,mesh)=>sum+mesh.positions.length/3,0),triangleCount:asset.meshes.reduce((sum,mesh)=>sum+mesh.indices.length/3,0),materialCount:materials.length,coordinateUnit:"mm",slicerTarget:target,
    assembly:assembly?{name:assemblyName,componentCount:asset.meshes.length}:null}};
}
