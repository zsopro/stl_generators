/** PHR-26 objective metrics for synthetic ground-truth restoration tests. */
export function evaluateRepairMetrics(before,after,groundTruth,damagedMask){
 const valid=i=>i&&Number.isInteger(i.width)&&Number.isInteger(i.height)&&i.data?.length===i.width*i.height*4;
 if(!valid(before)||!valid(after)||!valid(groundTruth)||before.width!==after.width||before.height!==after.height||before.width!==groundTruth.width||before.height!==groundTruth.height)throw new TypeError("Image dimensions mismatch");
 if(!damagedMask||damagedMask.width!==before.width||damagedMask.height!==before.height||damagedMask.data.length!==before.width*before.height)throw new TypeError("Invalid damaged mask");
 let beforeDamage=0,afterDamage=0,damageN=0,cleanDelta=0,cleanN=0;
 for(let p=0;p<damagedMask.data.length;p++){const i=p*4;let eb=0,ea=0;for(let c=0;c<3;c++){eb+=Math.abs(before.data[i+c]-groundTruth.data[i+c]);ea+=Math.abs(after.data[i+c]-groundTruth.data[i+c]);}if(damagedMask.data[p]){beforeDamage+=eb/3;afterDamage+=ea/3;damageN++;}else{cleanDelta+=Math.abs(after.data[i]-before.data[i])+Math.abs(after.data[i+1]-before.data[i+1])+Math.abs(after.data[i+2]-before.data[i+2]);cleanN+=3;}}
 return {damagedPixels:damageN,cleanPixels:cleanN/3,maeBefore:beforeDamage/Math.max(1,damageN),maeAfter:afterDamage/Math.max(1,damageN),damageImprovement:beforeDamage/Math.max(1,damageN)-afterDamage/Math.max(1,damageN),cleanMeanAbsoluteChange:cleanDelta/Math.max(1,cleanN)};
}
