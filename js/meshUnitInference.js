/**
 * Conservative unit-scale inference. Never mutates coordinates or silently converts units.
 * Scores are heuristics, not proof: model bounds alone cannot identify physical units.
 */
export const MESH_UNIT_CANDIDATES=Object.freeze(["mm","cm","m","in","ft"]);
const TO_MM=Object.freeze({mm:1,cm:10,m:1000,in:25.4,ft:304.8});
const plausibility=(extentMm)=>{
  if(!Number.isFinite(extentMm)||extentMm<=0)return 0;
  if(extentMm>=0.1&&extentMm<=2000)return 1;
  if(extentMm<0.1)return Math.max(0,extentMm/0.1);
  return Math.max(0,2000/extentMm);
};
export function inferMeshUnit(mesh,{expectedObjectClass="unknown"}={}){
  const p=mesh?.positions;
  if(!p||p.length<3||p.length%3)throw new TypeError("Érvényes XYZ pozícióbuffer szükséges.");
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i+=3)for(let a=0;a<3;a++){
    const v=Number(p[i+a]);if(!Number.isFinite(v))throw new TypeError("Nem véges koordináta.");
    min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);
  }
  const extent=Math.hypot(...max.map((v,i)=>v-min[i]));
  const candidates=MESH_UNIT_CANDIDATES.map(unit=>{
    const extentMm=extent*TO_MM[unit];
    let score=plausibility(extentMm);
    if(expectedObjectClass==="small-part")score*=extentMm<=300?1:Math.max(.05,300/extentMm);
    if(expectedObjectClass==="building")score*=extentMm>=100?1:Math.max(.05,extentMm/100);
    return {unit,extentMm,score:Number(score.toFixed(6))};
  }).sort((a,b)=>b.score-a.score);
  const best=candidates[0],second=candidates[1],confidence=best.score===0?0:Number(Math.max(0,Math.min(1,(best.score-second.score)/Math.max(best.score,1e-9))).toFixed(4));
  return Object.freeze({
    schemaVersion:"mesh-unit-inference-v1",suggestedUnit:confidence>=0.15?best.unit:null,confidence,
    extentInSourceUnits:Number(extent.toFixed(6)),estimatedExtentMm:Number(best.extentMm.toFixed(3)),
    candidates:Object.freeze(candidates.map(x=>Object.freeze(x))),
    requiresUserConfirmation:true,coordinatesChanged:false,
    warning:"A méretből történő mértékegység-következtetés bizonytalan. A koordináták nem módosultak; export vagy gyártás előtt ellenőrizd a forrás egységét."
  });
}
