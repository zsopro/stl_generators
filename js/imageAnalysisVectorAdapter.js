import { createDocument, addObject } from "./vector/document.js";
import { validateCompoundPath } from "./vector/compoundPathValidator.js?v=m06-validator-20261211-1";

const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
const validPoint=point=>Array.isArray(point)&&point.length>=2&&Number.isFinite(Number(point[0]))&&Number.isFinite(Number(point[1]));

function validateAnalysis(result,options={}){
  if(!result||typeof result.version!=="string"||!Number.isInteger(result.source?.width)||!Number.isInteger(result.source?.height)||
    result.source.width<1||result.source.height<1||!Array.isArray(result.segmentation?.regions)){
    throw new TypeError("Az M06 eredmény nem felel meg a Vector Engine bemeneti szerződésének.");
  }
  const selectedIds=Array.isArray(options.regionIds)?new Set(options.regionIds.map(Number)):null;
  const regions=selectedIds?result.segmentation.regions.filter(region=>selectedIds.has(Number(region.id))):result.segmentation.regions;
  if(selectedIds&&(!selectedIds.size||!regions.length||regions.length!==selectedIds.size))throw new Error("A kijelölt M06 régiók egyike nem található az aktuális elemzésben.");
  let ringCount=0;
  for(const region of regions){
    const rings=region.geometry?.rings;
    if(region.contoursTruncated||region.topology?.isValid!==true||!Array.isArray(rings)||!rings.length){
      throw new Error("A(z) "+region.id+" régió topológiája hiányos vagy érvénytelen; nem alakítható vektorgeometriává.");
    }
    const outerIds=new Set(rings.filter(r=>r.role==="outer").map(r=>r.id));
    for(const ring of rings){
      if(!["outer","hole"].includes(ring.role)||!Array.isArray(ring.points)||ring.points.length<3||!ring.points.every(validPoint)){
        throw new Error("Az M06 eredmény hibás vagy hiányos kontúrgyűrűt tartalmaz.");
      }
      if(ring.role==="hole"&&!outerIds.has(ring.parentRingId)){
        throw new Error("A belső lyukhoz nem tartozik érvényes külső kontúr.");
      }
      ringCount++;
    }
  }
  if(!ringCount)throw new Error("Az M06 eredmény nem tartalmaz exportálható kontúrt.");
  return ringCount;
}

/**
 * Converts valid M06 regions into editable Vector Document compound-path objects.
 * Each region becomes one compound path. Outer and hole rings retain their role and parent
 * relation; SVG rendering and fill toolpaths use the even-odd rule.
 */
export function createVectorDocumentFromAnalysis(result,options={}){
  const ringCount=validateAnalysis(result,options);
  const pageWidthMm=finite(options.pageWidthMm,100),pageHeightMm=finite(options.pageHeightMm,100);
  const targetWidthMm=finite(options.artWidthMm,80),targetHeightMm=finite(options.artHeightMm,80);
  if(pageWidthMm<10||pageWidthMm>2000||pageHeightMm<10||pageHeightMm>2000||
    targetWidthMm<=0||targetHeightMm<=0||targetWidthMm>pageWidthMm||targetHeightMm>pageHeightMm){
    throw new RangeError("A Vector Document lap- vagy rajzterület-mérete érvénytelen.");
  }
  const scaleMmPerPixel=Math.min(targetWidthMm/result.source.width,targetHeightMm/result.source.height);
  const renderedWidth=result.source.width*scaleMmPerPixel,renderedHeight=result.source.height*scaleMmPerPixel;
  const originX=(pageWidthMm-renderedWidth)/2+finite(options.offsetXmm,0);
  const originY=(pageHeightMm-renderedHeight)/2+finite(options.offsetYmm,0);
  const useSimplified=options.useSimplified!==false;
  const strokeWidthMm=Math.max(0.05,Math.min(5,finite(options.strokeWidthMm,0.2)));
  const document=createDocument();
  document.name=String(options.name||"M06 elemzett kontúrok").slice(0,80);
  document.width=pageWidthMm;document.height=pageHeightMm;
  const selectedIds=Array.isArray(options.regionIds)?new Set(options.regionIds.map(Number)):null;
  const regions=selectedIds?result.segmentation.regions.filter(region=>selectedIds.has(Number(region.id))):result.segmentation.regions;
  let objectCount=0,holeCount=0,regionCount=0;const validationReports=[];
  for(const region of regions){
    regionCount++;
    const vectorRings=region.geometry.rings.map(ring=>{
      const simplified=useSimplified&&Array.isArray(ring.simplifiedPoints)&&ring.simplifiedPoints.length>=3;
      const pixelPoints=simplified?ring.simplifiedPoints:ring.points;
      if(!pixelPoints.every(validPoint))throw new Error("A kontúr egyszerűsített pontsora érvénytelen.");
      const points=pixelPoints.map(point=>({x:originX+Number(point[0])*scaleMmPerPixel,y:originY+Number(point[1])*scaleMmPerPixel}));
      if(ring.role==="hole")holeCount++;
      return {id:String(ring.id),role:ring.role,parentRingId:ring.parentRingId===null||ring.parentRingId===undefined?null:String(ring.parentRingId),points,analysisSource:{
        kind:"m06-image-analysis",engineVersion:result.version,regionId:region.id,ringId:ring.id,
        role:ring.role,parentRingId:ring.parentRingId,sourceWidth:result.source.width,sourceHeight:result.source.height,
        areaPixels:ring.area,meanLuminance:region.meanLuminance,meanRgb:region.meanRgb||region.statistics?.meanRgb||[0,0,0],
        topologyValid:region.topology.isValid,contourSimplified:simplified,rawPointCount:ring.points.length,vectorPointCount:points.length
      }};
    });
    const outer=vectorRings.find(ring=>ring.role==="outer");
    if(!outer)throw new Error("A régió nem tartalmaz külső kontúrt.");
    const all=vectorRings.flatMap(ring=>ring.points),xs=all.map(point=>point.x),ys=all.map(point=>point.y);
    const compound=addObject(document,{
      type:"compoundPath",x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),
      points:outer.points,rings:vectorRings,closed:true,fill:options.fillColor||"none",
      stroke:options.outerColor||"#2563eb",strokeWidth:strokeWidthMm,visible:true,
      groupId:"m06-region-"+region.id,operation:{mode:"line"},
      analysisSource:{kind:"m06-image-analysis",engineVersion:result.version,regionId:region.id,ringId:outer.id,role:"outer",
        sourceWidth:result.source.width,sourceHeight:result.source.height,topologyValid:region.topology.isValid,
        meanLuminance:region.meanLuminance,meanRgb:region.meanRgb||region.statistics?.meanRgb||[0,0,0]}
    });
    const validation=validateCompoundPath(compound);
    validationReports.push({regionId:region.id,...validation});
    if(!validation.valid)throw new Error("A(z) "+region.id+" régió compound path geometriája nem gyártható: "+validation.errors.join(" "));
    objectCount++;
  }
  return {
    document,summary:{
      engineVersion:result.version,sourceWidth:result.source.width,sourceHeight:result.source.height,
      regionCount,ringCount,objectCount,holeCount,skippedRegionCount:result.segmentation.regions.length-regionCount,scaleMmPerPixel,
      pageWidthMm,pageHeightMm,artWidthMm:renderedWidth,artHeightMm:renderedHeight,useSimplified,validationPassed:validationReports.every(report=>report.valid),validationReports
    },
    warnings:[]
  };
}
