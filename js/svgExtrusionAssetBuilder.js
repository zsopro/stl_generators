/** Convert filled, closed SVG vector regions into real multi-material extruded meshes.
 * This path preserves SVG fill groups and compound holes; it deliberately does not
 * rasterize the artwork or pretend that strokes/filters are solid regions.
 */
import {parseSvgToVectorObjects} from "./vector/svgImport.js";
import {createVectorEngine} from "./vector/engine.js";
import {extrudeVectorProfileToScene} from "./parametric3d/vectorGeometryIntegration.js";
import {createGenericAsset} from "./genericAssetCore.js";

function colorAndAlpha(value){
 const raw=String(value||"").trim();
 if(/^#[0-9a-f]{3}$/i.test(raw))return{color:"#"+raw.slice(1).split("").map(ch=>ch+ch).join(""),alpha:1};
 if(/^#[0-9a-f]{6}$/i.test(raw))return{color:raw.toUpperCase(),alpha:1};
 if(/^#[0-9a-f]{4}$/i.test(raw)){const hex=raw.slice(1),expanded=hex.split("").map(ch=>ch+ch).join("");return{color:"#"+expanded.slice(0,6).toUpperCase(),alpha:parseInt(expanded.slice(6),16)/255};}
 if(/^#[0-9a-f]{8}$/i.test(raw))return{color:raw.slice(0,7).toUpperCase(),alpha:parseInt(raw.slice(7),16)/255};
 throw new TypeError("SVG extrusion currently requires explicit solid hexadecimal fill colors.");
}
function isClosedFilled(object){
 if(object.type==="compoundPath")return Array.isArray(object.rings)&&object.rings.length>0;
 return object.closed===true&&Array.isArray(object.points)&&object.points.length>=3;
}
function objectPointCount(object){
 return object.type==="compoundPath"?(object.rings||[]).reduce((sum,ring)=>sum+(ring.points?.length||0),0):(object.points?.length||0);
}
/** Build a Generic Asset with one mesh/material group per distinct SVG fill color. */
export async function buildSvgExtrusionAsset(svgText,{
 heightMm=2,name="SVG extrusion",id="svg-extrusion",maxSvgBytes=5*1024*1024,
 maxObjects=128,maxProfilePoints=200000,maxGeometryTriangles=1000000,documentRef=globalThis.document,
 kernel=null
}={}){
 if(typeof svgText!=="string"||!svgText.trim())throw new TypeError("A non-empty SVG document is required.");
 if(new TextEncoder().encode(svgText).byteLength>maxSvgBytes)throw new RangeError("SVG source exceeds the configured byte limit.");
 if(!Number.isFinite(heightMm)||heightMm<=0||heightMm>2000)throw new RangeError("Extrusion height must be in (0, 2000] mm.");
 for(const [key,value] of Object.entries({maxObjects,maxProfilePoints,maxGeometryTriangles}))if(!Number.isInteger(value)||value<1)throw new RangeError(key+" must be a positive integer.");
 const parsed=parseSvgToVectorObjects(svgText);
 if(parsed.objects.length>maxObjects)throw new RangeError("SVG contains too many vector objects for safe extrusion.");
 let pointCount=0;for(const object of parsed.objects)pointCount+=objectPointCount(object);
 if(pointCount>maxProfilePoints)throw new RangeError("SVG profile point count exceeds the configured limit.");
 const groups=new Map(),warnings=[...(parsed.warnings||[])],skipped=[];
 for(const object of parsed.objects){
  if(object.fillPattern){skipped.push(object.id||object.type);warnings.push("SVG pattern kitöltés nem extrudálható tömör anyagként; a mintázott objektum kimaradt.");continue;}
  if(!isClosedFilled(object)||!object.fill||object.fill==="none"){skipped.push(object.id||object.type);continue;}
  let alpha;try{alpha=colorAndAlpha(object.fill);}catch(error){skipped.push(object.id||object.type);warnings.push("Nem támogatott SVG kitöltés kimaradt: "+(object.id||object.type)+" ("+(error.message||String(error))+").");continue;}
  const opacity=Math.max(0,Math.min(1,(Number(object.opacity)||0)*(Number(object.fillOpacity??1)||0)*alpha.alpha));
  if(opacity<=0)continue;
  if(opacity<.999)warnings.push("SVG átlátszóság egyszerűsítve: "+(object.id||object.type)+" teljes fedettségű anyagként kerül ki.");
  if(!groups.has(alpha.color))groups.set(alpha.color,[]);
  groups.get(alpha.color).push(object);
 }
 if(skipped.length)warnings.push(skipped.length+" nyitott vagy kitöltetlen SVG objektum kimaradt; ezek nem zárt extrudálható profilok.");
 if(!groups.size)throw new Error("Az SVG nem tartalmaz extrudálható, zárt, kitöltött geometriai régiót.");
 const meshes=[];let totalTriangles=0;
 for(const [color,objects] of groups){
  const engine=createVectorEngine(),ids=[];
  for(const object of objects){const created=engine.createObject({...object,layerId:engine.getDocument().activeLayerId});ids.push(created.id);}
  const result=await extrudeVectorProfileToScene(engine,{objectIds:ids,heightMm,name:name+" "+color,color,kernel});
  for(const mesh of result.asset.meshes){
   totalTriangles+=mesh.indices.length/3;
   if(totalTriangles>maxGeometryTriangles)throw new RangeError("SVG extrusion exceeds the configured output triangle budget.");
   meshes.push({...mesh,materials:[{name:"SVG fill "+color,color}],metadata:{...mesh.metadata,svgFill:color,sourceObjectIds:objects.map(object=>object.id||null)}});
  }
 }
 const asset=createGenericAsset({id,name,unit:"mm",source:{type:"svg-vector-extrusion",sourceWidthMm:parsed.width,sourceHeightMm:parsed.height,sourceObjectCount:parsed.objects.length},
  meshes,metadata:{generator:"svg-extrusion-v1",heightMm,materialGroupCount:groups.size,triangleCount:totalTriangles,skippedObjectCount:skipped.length,warnings}});
 return Object.freeze({asset,report:Object.freeze({status:"pass",meshCount:meshes.length,materialGroupCount:groups.size,triangleCount:totalTriangles,
  sourceObjectCount:parsed.objects.length,extrudedObjectCount:[...groups.values()].reduce((sum,items)=>sum+items.length,0),skippedObjectCount:skipped.length,warnings:Object.freeze(warnings)})});
}
