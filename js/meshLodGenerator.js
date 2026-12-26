import {decimateGenericAsset} from "./meshOptimization.js";

/** Generate independent, deterministic LOD assets from one immutable source.
 * Ratios are requested targets; actual reduction depends on protected attributes/topology.
 */
export function generateMeshLods(asset,{
 levels=[{id:"lod1",targetRatio:.75,maxErrorMm:.025},{id:"lod2",targetRatio:.5,maxErrorMm:.05},{id:"lod3",targetRatio:.25,maxErrorMm:.1}],
 onProgress=()=>{}
}={}){
 if(!Array.isArray(levels)||!levels.length)throw new TypeError("Legalább egy LOD szint szükséges.");
 const ids=new Set();
 const results=levels.map((level,levelIndex)=>{
  if(!level||typeof level.id!=="string"||!level.id.trim()||ids.has(level.id))throw new TypeError("Minden LOD szinthez egyedi azonosító szükséges.");
  ids.add(level.id);
  const result=decimateGenericAsset(asset,{targetRatio:level.targetRatio,maxErrorMm:level.maxErrorMm,assetId:asset.id+"-"+level.id,onProgress:message=>onProgress({...message,stage:level.id+" · "+message.stage,progress:Math.round((levelIndex+message.progress/100)/levels.length*100)})});
  return Object.freeze({id:level.id,asset:result.asset,report:result.report,actualTriangleRatio:result.report.actualTriangleRatio,targetReached:result.report.targetReached});
 });
 return Object.freeze({sourceAssetId:asset.id,levels:Object.freeze(results),selectionPolicy:"caller-controlled-screen-space-or-distance"});
}
