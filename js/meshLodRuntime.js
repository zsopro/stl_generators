/** Distance thresholds for runtime LOD switching, scaled to the model's world-space radius. */
export function createLodDistanceThresholds(levelCount,boundingRadius,{firstMultiplier=2.5,growth=1.8}={}){
 if(!Number.isInteger(levelCount)||levelCount<0||levelCount>16)throw new RangeError("levelCount must be an integer in [0, 16].");
 if(!Number.isFinite(boundingRadius)||boundingRadius<=0)throw new RangeError("boundingRadius must be finite and positive.");
 if(!Number.isFinite(firstMultiplier)||firstMultiplier<=0||!Number.isFinite(growth)||growth<=1)throw new RangeError("LOD distance multipliers are invalid.");
 return Object.freeze(Array.from({length:levelCount},(_,index)=>boundingRadius*firstMultiplier*(growth**index)));
}
