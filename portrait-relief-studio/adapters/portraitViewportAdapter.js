/**
 * M7 – adapter a meglévő közös Three.js viewporthoz.
 * A Three.js betöltése lusta, így WebGL/modulhiba nem akadályozza a 2D szerkesztőt.
 */
import { createGenericAsset } from "../../js/genericAssetCore.js";
export function createPortraitViewportAsset({reliefMesh,colorReliefAsset=null,frameMesh=null,frameProfileMesh=null,id="portrait-relief-preview"}={}){
 if(!reliefMesh)throw new TypeError("A relief mesh hiányzik.");
 const meshes=colorReliefAsset?.meshes?.length?colorReliefAsset.meshes.map((mesh,index)=>({...mesh,id:"portrait-color-relief-"+index,name:mesh.name||"Színes relief "+(index+1)})):[{id:"portrait-relief",name:"Portré dombormű",positions:reliefMesh.positions,indices:reliefMesh.indices,normals:reliefMesh.normals,uvs:reliefMesh.uvs,materials:[{name:"Portré",color:"#D9E1EA",roughness:.72,metalness:.02}]}];
 if(frameMesh)meshes.push({id:"portrait-frame",name:"Keret",positions:frameMesh.positions,indices:frameMesh.indices,normals:frameMesh.normals,uvs:frameMesh.uvs,materials:[{name:"Keret",color:"#9BADC5",roughness:.5,metalness:.12}]});
 if(frameProfileMesh)meshes.push({id:"portrait-frame-profile",name:"Keret díszítőprofil",positions:frameProfileMesh.positions,indices:frameProfileMesh.indices,normals:frameProfileMesh.normals,uvs:frameProfileMesh.uvs,materials:[{name:"Keret díszítőprofil",color:"#C1CBD9",roughness:.42,metalness:.16}]});
 return createGenericAsset({id,name:"Portré Relief Studio preview",source:{type:"portrait-relief-studio",schemaVersion:1},unit:"mm",meshes,metadata:{generator:"portrait-relief-studio",milestone:"M7",colorRelief:colorReliefAsset?.metadata||null}});
}
export class PortraitViewportAdapter{
 constructor(container){if(!container)throw new TypeError("A 3D nézet konténere szükséges.");this.container=container;this.viewport=null;this.pendingAsset=null;this.loading=null;}
 async update(asset){
  this.pendingAsset=asset;
  if(!this.viewport){
   if(!this.loading)this.loading=import("../../js/threeViewport.js").then(({ThreeViewport})=>{this.viewport=new ThreeViewport(this.container);}).finally(()=>{this.loading=null;});
   await this.loading;
  }
  if(this.viewport)this.viewport.updateGenericAsset(asset);
  return asset;
 }
 setVisible(visible){this.container.hidden=!visible;}
}
