/** PHR-BENCH-001 | Deterministic, browser/Node compatible comparative prototype benchmark. */
import {createGoldenFixture,scoreRestoration} from "../testing/goldenCorpus.js";
import {denoiseMedian,normalizeTone} from "../processing/classical.js";
import {denoiseBilateral,sharpenEdgeAware} from "../processing/classicalAdvanced.js";
import {cloneImage} from "../core/contracts.js";

const clone=cloneImage;
const METHODS=[
 {id:"baseline",label:"Változatlan alap",run:image=>clone(image)},
 {id:"median-1",label:"Median 1 px",run:image=>denoiseMedian(image,1)},
 {id:"bilateral-1",label:"Bilateral enyhe",run:image=>denoiseBilateral(image,1,1.4,28,.55)},
 {id:"bilateral-2",label:"Bilateral erős",run:image=>denoiseBilateral(image,2,1.6,32,.8)},
 {id:"tone",label:"Tónusnormalizálás",run:image=>normalizeTone(image,.35)},
 {id:"bilateral-sharpen",label:"Bilateral + élkiemelés",run:image=>sharpenEdgeAware(denoiseBilateral(image,1,1.4,28,.55),.18,5,1)}
];
function elapsed(fn){const start=globalThis.performance?.now?.()??Date.now();const value=fn();return {value,durationMs:(globalThis.performance?.now?.()??Date.now())-start};}
export function runComparativeBenchmark(options={}){
 const fixture=createGoldenFixture({width:options.width??96,height:options.height??72,seed:options.seed??17,damage:options.damage??"scratch"});
 const results=METHODS.map(method=>{
  const timed=elapsed(()=>method.run(fixture.damaged));
  const metrics=scoreRestoration(fixture.clean,fixture.damaged,timed.value,fixture.damageMask);
  const alphaPreserved=(()=>{for(let i=3;i<timed.value.data.length;i+=4)if(timed.value.data[i]!==fixture.damaged.data[i])return false;return true;})();
  return {id:method.id,label:method.label,durationMs:Number(timed.durationMs.toFixed(3)),...metrics,alphaPreserved,canvasPreserved:timed.value.width===fixture.clean.width&&timed.value.height===fixture.clean.height,passed:alphaPreserved&&metrics.damageMaeAfter<=metrics.damageMaeBefore&&metrics.cleanRegionMae<=24};
 });
 const ranked=[...results].sort((a,b)=>(b.damageImprovement-a.damageImprovement)||(a.cleanRegionMae-b.cleanRegionMae)||(a.durationMs-b.durationMs));
 return {schemaVersion:1,benchmark:"PHR comparative classical prototype",syntheticOnly:true,fixture:fixture.metadata,methodCount:results.length,results,ranking:ranked.map((r,index)=>({rank:index+1,id:r.id,damageImprovement:r.damageImprovement,cleanRegionMae:r.cleanRegionMae,durationMs:r.durationMs})),limitations:["A benchmark mesterséges, determinisztikus képet használ; valódi fotókon való általánosítás nem következik belőle.","A damage mask pontosan ismert a szintetikus fixture-ben; valós fotón a detektor bizonytalan.","A sebességmérés böngésző- és hardverfüggő; több ismétlés és medián szükséges a stabil összehasonlításhoz.","Az eredmények algoritmusjelölt-szűrésre alkalmasak, automatikus alapértelmezett-váltásra nem."]};
}
