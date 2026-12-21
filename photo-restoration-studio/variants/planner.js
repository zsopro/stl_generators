/** File-ID: PHR-VARIANTS-001 | PHR-02 */
import {cloneImage} from "../core/contracts.js";
import {normalizeTone,denoiseMedian,sharpen,colorizeHeuristic} from "../processing/classical.js";
import {evaluateQuality} from "../quality/quality-gate.js";
import {confidenceMap} from "../quality/preservation.js";
export function createVariants(source,options={}){
 const repair=options.repair!==false,detail=options.detail!==false,colorize=!!options.colorize;
 let base=cloneImage(source);
 if(repair)base=normalizeTone(denoiseMedian(base,1),.45);
 if(colorize)base=colorizeHeuristic(base);
 const variants=[
  {id:"A",label:"Természetes",image:repair?normalizeTone(base,.28):cloneImage(base)},
  {id:"B",label:"Kiegyensúlyozott",image:repair?normalizeTone(base,.58):cloneImage(base)},
  {id:"C",label:"Részletgazdag",image:detail?sharpen(repair?normalizeTone(base,.72):base,.34):cloneImage(base)}
 ];
 return variants.map(v=>{const quality=evaluateQuality(source,v.image);return {...v,quality,confidence:confidenceMap(source,v.image),accepted:quality.accepted};});
}
