import {createGenericAsset} from "../genericAssetCore.js";
/** Base-color texture contract for Generic Asset materials:
 * material.baseColorTexture = {filename, mimeType, data: Uint8Array}; UV0 uses the OBJ convention (v=0 is the image bottom). */
const SIGNATURES=[["image/png","png",[137,80,78,71,13,10,26,10]],["image/jpeg","jpg",[255,216,255]]];
export function createBaseColorTexture(data,name="texture"){
 const bytes=data instanceof Uint8Array?data:new Uint8Array(data),match=SIGNATURES.find(([, ,sig])=>sig.every((v,i)=>bytes[i]===v));
 if(!match)throw new Error("Csak PNG vagy JPEG textúra támogatott.");
 const stem=String(name).replace(/\.[^.]*$/,"").normalize("NFKD").replace(/\p{M}+/gu,"").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"")||"texture";
 return Object.freeze({filename:stem+"."+match[1],mimeType:match[0],data:bytes});
}
/** Returns a new asset whose every material uses the same single texture. */
export function applyBaseColorTexture(asset,texture){
 const missing=asset.meshes.filter(mesh=>!mesh.uvs);
 if(missing.length)throw new Error("Textúrához UV0 szükséges; hiányzik: "+missing.map(mesh=>mesh.name).join(", ")+".");
 return createGenericAsset({...asset,meshes:asset.meshes.map(mesh=>({...mesh,materials:(mesh.materials?.length?mesh.materials:[{name:"Textured"}]).map(material=>({...material,color:"#FFFFFF",baseColorTexture:texture}))}))});
}
