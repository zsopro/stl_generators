/** Stable product profiles; intensity changes must not weaken preservation gates. */
export const AI_RESTORATION_PROFILES=Object.freeze({
 A:Object.freeze({id:"A",label:"Természetes",damage:"conservative",faceRestoration:"low",denoise:"low",colorization:"subtle",superResolution:false,allowGenerativeFill:false}),
 B:Object.freeze({id:"B",label:"Professzionális",damage:"balanced",faceRestoration:"medium",denoise:"medium",colorization:"natural",superResolution:true,allowGenerativeFill:false}),
 C:Object.freeze({id:"C",label:"Részletes",damage:"strong",faceRestoration:"high",denoise:"high",colorization:"detailed",superResolution:true,allowGenerativeFill:true})
});
export function getAiProfile(id){const p=AI_RESTORATION_PROFILES[id];if(!p)throw new RangeError("Ismeretlen AI restaurálási profil: "+id);return p;}
