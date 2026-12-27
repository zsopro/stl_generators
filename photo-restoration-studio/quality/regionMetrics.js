/** PHR region-level validation: separates repair-area gain from clean-area drift. */
export function compareImageRegions(reference,damaged,result,{damageMask,protectedMask=null}={}){
 const valid=(im)=>im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&im.data?.length===im.width*im.height*4;
 if(!valid(reference)||!valid(damaged)||!valid(result)||reference.width!==damaged.width||reference.height!==damaged.height||reference.width!==result.width||reference.height!==result.height)throw new RangeError("Images must have identical RGBA dimensions");
 const n=reference.width*reference.height;if(!damageMask||damageMask.width!==reference.width||damageMask.height!==reference.height||damageMask.data.length!==n)throw new RangeError("A matching ground-truth damage mask is required");
 if(protectedMask&&(protectedMask.width!==reference.width||protectedMask.height!==reference.height||protectedMask.data.length!==n))throw new RangeError("Protected mask dimensions mismatch");
 let damageBefore=0,damageAfter=0,damageCount=0,cleanDrift=0,cleanCount=0,protectedChanged=0,protectedCount=0;
 for(let p=0;p<n;p++){const i=p*4;let eb=0,ea=0;for(let c=0;c<3;c++){eb+=Math.abs(reference.data[i+c]-damaged.data[i+c]);ea+=Math.abs(reference.data[i+c]-result.data[i+c]);}
 if(damageMask.data[p]){damageBefore+=eb/3;damageAfter+=ea/3;damageCount++;}
 else{cleanDrift+=ea/3;cleanCount++;}
 if(protectedMask?.data[p]){protectedCount++;if(reference.data[i]!==result.data[i]||reference.data[i+1]!==result.data[i+1]||reference.data[i+2]!==result.data[i+2]||reference.data[i+3]!==result.data[i+3])protectedChanged++;}
 }
 const before=damageCount?damageBefore/damageCount:0,after=damageCount?damageAfter/damageCount:0;
 return Object.freeze({damagePixels:damageCount,cleanPixels:cleanCount,damageMaeBefore:before,damageMaeAfter:after,damageImprovement:before-after,cleanRegionMae:cleanCount?cleanDrift/cleanCount:0,protectedPixels:protectedCount,protectedChangedPixels:protectedChanged,protectedExact:protectedChanged===0,improved:damageCount>0&&after<before});
}
