/** Distance thresholds for runtime LOD switching, scaled to the model's world-space radius. */
export function createLodDistanceThresholds(levelCount,boundingRadius,{firstMultiplier=2.5,growth=1.8}={}){
 if(!Number.isInteger(levelCount)||levelCount<0||levelCount>16)throw new RangeError("levelCount must be an integer in [0, 16].");
 if(!Number.isFinite(boundingRadius)||boundingRadius<=0)throw new RangeError("boundingRadius must be finite and positive.");
 if(!Number.isFinite(firstMultiplier)||firstMultiplier<=0||!Number.isFinite(growth)||growth<=1)throw new RangeError("LOD distance multipliers are invalid.");
 return Object.freeze(Array.from({length:levelCount},(_,index)=>boundingRadius*firstMultiplier*(growth**index)));
}

/** Convert projected-pixel detail thresholds into world distances for a perspective camera. */
export function createLodScreenSpaceDistances(levelCount,boundingRadius,viewportHeight,fovDegrees,pixelThresholds=null){
 if(!Number.isInteger(levelCount)||levelCount<0||levelCount>16)throw new RangeError("levelCount must be an integer in [0, 16].");
 if(!Number.isFinite(boundingRadius)||boundingRadius<=0)throw new RangeError("boundingRadius must be finite and positive.");
 if(!Number.isFinite(viewportHeight)||viewportHeight<=0)throw new RangeError("viewportHeight must be finite and positive.");
 if(!Number.isFinite(fovDegrees)||fovDegrees<=0||fovDegrees>=180)throw new RangeError("fovDegrees must be in (0, 180).");
 const thresholds=pixelThresholds??Array.from({length:levelCount},(_,index)=>Math.max(12,180/(2**index)));
 if(!Array.isArray(thresholds)||thresholds.length!==levelCount||thresholds.some((value,index)=>!Number.isFinite(value)||value<=0||(index&&value>=thresholds[index-1])))throw new RangeError("pixelThresholds must be positive and strictly decreasing.");
 const scale=boundingRadius*viewportHeight/(2*Math.tan(fovDegrees*Math.PI/360));
 return Object.freeze(thresholds.map(value=>scale/value));
}
