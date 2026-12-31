/** Creates a derived assembly from selected components without mutating its source. */
import { createAssemblyDocument } from "./assemblyDataContract.js";
export function createSelectedAssembly(source,selectedIds,{name}={}){
 const selected=new Set([...selectedIds].map(String));
 const components=source.components.filter(item=>selected.has(item.id));
 if(!components.length)throw new Error("At least one component must be selected.");
 const ids=new Set(components.map(x=>x.id));
 return createAssemblyDocument({name:name||source.name+" — selection",source:{...source.source},
  geometries:source.geometries,textures:source.textures,materials:source.materials,components:components.map(item=>({...item,parentId:item.parentId&&ids.has(item.parentId)?item.parentId:null,
   childIds:item.childIds.filter(id=>ids.has(id))})),
  warnings:[...source.warnings,"This is a derived selection. Original source assembly remains unchanged."],
  metadata:{...source.metadata,derivedFrom:source.id,selectedComponentIds:[...ids]}});
}


/**
 * A kijelölt alkatrészek háromszögei forrás-világkoordinátában (egység- és tengelykonverzió nélkül),
 * vagyis ugyanabban a térben, mint az importált összevont háló. 3D kiemeléshez használható.
 */
export function collectWorldTrianglePositions(source,ids){
 const selected=new Set([...ids].map(String)),geometryById=new Map((source.geometries||[]).map(item=>[String(item.id),item])),parts=[];
 let length=0;
 for(const component of source.components){
  if(!selected.has(component.id))continue;
  const geometry=component.geometry||geometryById.get(String(component.geometryId||""));
  if(!geometry?.indices?.length)continue;
  parts.push({geometry,matrix:component.transform.worldMatrix});length+=geometry.indices.length*3;
 }
 const out=new Float32Array(length);let at=0;
 for(const {geometry:{positions:p,indices},matrix:m} of parts)for(const index of indices){
  const x=p[index*3],y=p[index*3+1],z=p[index*3+2];
  out[at++]=m[0]*x+m[4]*y+m[8]*z+m[12];out[at++]=m[1]*x+m[5]*y+m[9]*z+m[13];out[at++]=m[2]*x+m[6]*y+m[10]*z+m[14];
 }
 return out;
}

/** Build a single editor-ready mesh from selected local geometries using world transforms. */
export function buildSelectedMesh(source,componentsOrIds){
 const requested=Array.isArray(componentsOrIds)?componentsOrIds:[];
 const components=requested.map(item=>typeof item==="string"?source.components.find(x=>x.id===item):item).filter(Boolean);
 const positions=[],indices=[],triangleMaterials=[];
 const unit=source.source?.unit||"unknown",unitScale=({micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000})[unit]||1;
 const upAxis=String(source.source?.upAxis||"Z").toUpperCase(),leftHanded=source.source?.handedness==="left";
 const materialIndex=new Map((source.materials||[]).map((item,index)=>[String(item.id),index]));
 const geometryById=new Map((source.geometries||[]).map(item=>[String(item.id),item]));
 for(const component of components){
  const geometry=component.geometry||geometryById.get(String(component.geometryId||""));
  if(!geometry?.positions?.length||!geometry?.indices?.length)continue;
  const local=geometry.positions,index=geometry.indices,matrix=component.transform?.worldMatrix||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  if(matrix.length!==16||!Array.from(matrix).every(Number.isFinite))throw new Error("Invalid world transform for component "+component.id+".");
  const base=positions.length/3;
  for(let i=0;i<local.length;i+=3){
   const x=local[i],y=local[i+1],z=local[i+2];
   let wx=(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])*unitScale;
   let wy=(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])*unitScale;
   let wz=(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14])*unitScale;
   if(upAxis==="Y"){[wy,wz]=[-wz,wy];}else if(upAxis==="X"){[wx,wy,wz]=[wy,wz,wx];}
   if(leftHanded)wx=-wx;
   positions.push(wx,wy,wz);
  }
  const partMaterials=component.metadata?.triangleMaterialIndices;
  const partMaterialIds=component.metadata?.triangleMaterialIds;
  const defaultMaterial=component.materialIds?.length?materialIndex.get(String(component.materialIds[0])):-1;
  for(let i=0;i<index.length;i+=3){
   for(let j=0;j<3;j++){
    const sourceCorner=leftHanded&&j===1?2:leftHanded&&j===2?1:j;
    const vertex=index[i+sourceCorner];
    if(!Number.isInteger(vertex)||vertex<0||vertex>=local.length/3)throw new Error("Invalid triangle index in component "+component.id+".");
    indices.push(base+vertex);
   }
   let mat=-1;
   if(partMaterials)mat=Number(partMaterials[i/3]);
   else if(partMaterialIds)mat=materialIndex.get(String(partMaterialIds[i/3]))??-1;
   else if(defaultMaterial!==undefined)mat=defaultMaterial;
   triangleMaterials.push(Number.isInteger(mat)&&mat>=0?mat:0xffffffff);
  }
 }
 if(!indices.length)throw new Error("The selected components contain no mesh geometry.");
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a]);}
 return {positions:Float32Array.from(positions),indices:Uint32Array.from(indices),vertexCount:positions.length/3,
  triangleCount:indices.length/3,bounds:{min,max,size:max.map((v,i)=>v-min[i])},
  format:source.source?.format||"unknown",unit:"millimeter",coordinateSystem:"right-handed",upAxis:"Z",handedness:"right",sourceName:source.name||source.source?.name||"Selected assembly",
  materials:source.materials||[],triangleMaterials:Uint32Array.from(triangleMaterials),
  partial:source.metadata?.partial===true,importWarnings:[...(source.warnings||[]),...(!({micron:1,millimeter:1,centimeter:1,inch:1,foot:1,meter:1})[unit]?["A forrás mértékegysége ismeretlen; a koordinátákat milliméterként kezeltük."]:[]),...(!["X","Y","Z"].includes(upAxis)?["A forrás fel tengelye ismeretlen; Z-fel irányt feltételeztünk."]:[]),"A kiválasztott alkatrészek a mesh-alapú szerkesztőben egy hálóvá egyesülnek. Az eredeti assembly objektumhatárai a forrás assemblyben megmaradnak, de a javító/exportáló munkafolyamat nem garantálja azok megőrzését."]};
}
