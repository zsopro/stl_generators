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
