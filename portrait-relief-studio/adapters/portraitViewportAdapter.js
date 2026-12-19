/**
 * M7 – adapter a meglévő közös Three.js viewporthoz.
 * Nem módosítja a Litofán/Dombormű renderelési útvonalát.
 */
import { ThreeViewport } from "../../js/threeViewport.js";
import { createGenericAsset } from "../../js/genericAssetCore.js";
export function createPortraitViewportAsset({reliefMesh,frameMesh=null,frameProfileMesh=null,id="portrait-relief-preview"}={}){
 if(!reliefMesh)throw new TypeError("A relief mesh hiányzik.");
 const meshes=[{id:"portrait-relief",name:"Portré dombormű",positions:reliefMesh.positions,indices:reliefMesh.indices,normals:reliefMesh.normals,uvs:reliefMesh.uvs,materials:[{name:"Portré",color:"#D9E1EA",roughness:.72,metalness:.02}]}];
 if(frameMesh)meshes.push({id:"portrait-frame",name:"Keret",positions:frameMesh.positions,indices:frameMesh.indices,normals:frameMesh.normals,uvs:frameMesh.uvs,materials:[{name:"Keret",color:"#9BADC5",roughness:.5,metalness:.12}]});
 if(frameProfileMesh)meshes.push({id:"portrait-frame-profile",name:"Keret díszítőprofil",positions:frameProfileMesh.positions,indices:frameProfileMesh.indices,normals:frameProfileMesh.normals,uvs:frameProfileMesh.uvs,materials:[{name:"Keret díszítőprofil",color:"#C1CBD9",roughness:.42,metalness:.16}]});
 return createGenericAsset({id,name:"Portré Relief Studio preview",source:{type:"portrait-relief-studio",schemaVersion:1},unit:"mm",meshes,metadata:{generator:"portrait-relief-studio",milestone:"M7"}});
}
export class PortraitViewportAdapter{
 constructor(container){if(!container)throw new TypeError("A 3D nézet konténere szükséges.");this.viewport=new ThreeViewport(container);}
 update(asset){this.viewport.updateGenericAsset(asset);return asset;}
 setVisible(visible){if(this.viewport.containerEl)this.viewport.containerEl.hidden=!visible;}
}
