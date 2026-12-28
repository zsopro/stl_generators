/**
 * M07.6 – DOM-free validation and measurement of generated manufacturing paths.
 */
import {boundsOfPoints,polylineLength} from "./geometry.js";
const MODES=new Set(["cut","line","fill","image"]);
export function validateToolpathResult(result,{objects=null}={}){
  const errors=[],warnings=[],paths=Array.isArray(result?.paths)?result.paths:[],rasters=Array.isArray(result?.rasters)?result.rasters:[];
  if(!result||!Array.isArray(result.paths))errors.push("A toolpath eredménynek paths tömböt kell tartalmaznia.");
  const objectIds=objects?new Set(objects.map(object=>object.id)):null;
  paths.forEach((path,index)=>{
    const label="Útvonal #"+(index+1);
    if(!path||typeof path!=="object"){errors.push(label+": érvénytelen bejegyzés.");return;}
    if(!path.objectId)errors.push(label+": hiányzó objektumazonosító.");
    else if(objectIds&&!objectIds.has(path.objectId))errors.push(label+": ismeretlen objektumazonosító ("+path.objectId+").");
    if(!MODES.has(path.mode))errors.push(label+": ismeretlen műveleti mód.");
    if(!Number.isInteger(path.pass)||path.pass<1)errors.push(label+": a menet sorszámának pozitív egésznek kell lennie.");
    if(!Array.isArray(path.points)||path.points.length<2||!path.points.every(point=>point&&Number.isFinite(point.x)&&Number.isFinite(point.y)))
      errors.push(label+": legalább két véges XY pont szükséges.");
    if(path.closed===true&&path.points?.length<3)errors.push(label+": zárt útvonalhoz legalább három pont szükséges.");
  });
  const rasterIds=new Set();
  rasters.forEach((raster,index)=>{
    if(!raster?.objectId)errors.push("Raszter #"+(index+1)+": hiányzó objektumazonosító.");
    if(!Number.isFinite(raster.width)||raster.width<1||!Number.isFinite(raster.height)||raster.height<1)
      errors.push("Raszter #"+(index+1)+": érvénytelen képméret.");
    if(typeof raster.dataUrl!=="string"||!raster.dataUrl.startsWith("data:image/"))
      warnings.push("Raszter #"+(index+1)+": nincs beágyazott data URL.");
    rasterIds.add(raster.objectId);
  });
  return {valid:errors.length===0,errors,warnings,pathCount:paths.length,rasterCount:rasters.length};
}
export function measureToolpathResult(result){
  const paths=Array.isArray(result?.paths)?result.paths:[];
  let totalPathLengthMm=0,travelDistanceMm=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const byMode={cut:0,line:0,fill:0,image:0},byObject={};
  let previousEnd=null;
  for(const path of paths){
    const points=path.points||[];if(points.length<2)continue;
    const length=polylineLength(points,{closed:path.closed===true});
    totalPathLengthMm+=length;
    byMode[path.mode]=(byMode[path.mode]||0)+1;
    byObject[path.objectId]=(byObject[path.objectId]||0)+length;
    if(previousEnd)travelDistanceMm+=Math.hypot(points[0].x-previousEnd.x,points[0].y-previousEnd.y);
    previousEnd=path.closed===true?points[0]:points.at(-1);
    const b=boundsOfPoints(points);minX=Math.min(minX,b.minX);minY=Math.min(minY,b.minY);maxX=Math.max(maxX,b.maxX);maxY=Math.max(maxY,b.maxY);
  }
  return {
    pathCount:paths.length,totalPathLengthMm,travelDistanceMm,
    bounds:Number.isFinite(minX)?{x:minX,y:minY,w:maxX-minX,h:maxY-minY}:null,
    byMode,byObject
  };
}
