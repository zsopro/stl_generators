import { createParametricScene, addParametricObject, updateParametricObject, removeParametricObject, cloneParametricScene, migrateParametricScene } from "./sceneDocument.js";
import { buildPrimitiveGeometry } from "./primitiveGeometry.js";
import { instantiateComponent } from "./componentLibrary.js";
import { createLinearPattern, createRadialPattern, mirrorObjects } from "./patternOperations.js";
import { validateClosedTriangleMesh } from "./geometryValidation.js";

const clone=value=>JSON.parse(JSON.stringify(value));
const DEFAULTS={box:{widthMm:20,depthMm:20,heightMm:20},cylinder:{radiusTopMm:10,radiusBottomMm:10,heightMm:20,radialSegments:48},sphere:{radiusMm:10,widthSegments:32,heightSegments:20},cone:{radiusMm:10,heightMm:20,radialSegments:48}};
const LABELS={box:"Téglatest",cylinder:"Henger",sphere:"Gömb",cone:"Kúp",mesh:"Boolean eredmény"};

function objectGeometry(object){return object.type==="mesh"?object.meshData:buildPrimitiveGeometry(object.type,object.parameters);}
function worldBounds(object){
  const geometry=objectGeometry(object),p=geometry.positions;
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const [sx,sy,sz]=object.transform.scale,[rx,ry,rz]=object.transform.rotationDeg.map(v=>v*Math.PI/180);
  const cx=Math.cos(rx),ssx=Math.sin(rx),cy=Math.cos(ry),ssy=Math.sin(ry),cz=Math.cos(rz),ssz=Math.sin(rz);
  const m=[cy*cz,-cy*ssz,ssy,cx*ssz+ssx*ssy*cz,cx*cz-ssx*sy*ssz,-ssx*cy,ssx*ssz-cx*sy*cz,ssx*cz+cx*sy*ssz,cx*cy];
  for(let i=0;i<p.length;i+=3){
    const x=p[i]*sx,y=p[i+1]*sy,z=p[i+2]*sz;
    const q=[m[0]*x+m[1]*y+m[2]*z+object.transform.position[0],m[3]*x+m[4]*y+m[5]*z+object.transform.position[1],m[6]*x+m[7]*y+m[8]*z+object.transform.position[2]];
    for(let a=0;a<3;a++){min[a]=Math.min(min[a],q[a]);max[a]=Math.max(max[a],q[a]);}
  }
  return {min,max,center:min.map((v,i)=>(v+max[i])/2)};
}
export class ParametricSceneController{
  constructor({scene,onChange=()=>{},historyLimit=20}={}){
    this.scene=scene?cloneParametricScene(scene):createParametricScene({name:"Új parametrikus terv"});
    this.selectedId=null;this.selectedIds=[];this.onChange=onChange;this.historyLimit=Math.max(1,Number(historyLimit)||20);this.undoStack=[];this.redoStack=[];this.onChange(this.getState(),"init");
  }
  getState(){return {scene:clone(this.scene),selectedId:this.selectedId,selectedIds:[...this.selectedIds],canUndo:this.undoStack.length>0,canRedo:this.redoStack.length>0};}
  replaceScene(scene){const next=migrateParametricScene(scene);this.scene=next;this.selectedId=null;this.selectedIds=[];this.undoStack=[];this.redoStack=[];this.emit("load");return this.getState();}
  emit(reason){this.onChange(this.getState(),reason);}
  snapshot(){return clone(this.scene);}
  checkpoint(){this.undoStack.push(this.snapshot());if(this.undoStack.length>this.historyLimit)this.undoStack.shift();this.redoStack=[];}
  add(type){
    if(!DEFAULTS[type])throw new TypeError(`Unsupported primitive: ${type}`);
    const id=`obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const object={id,name:`${LABELS[type]} ${this.scene.objects.length+1}`,type,parameters:{...DEFAULTS[type]},transform:{position:[0,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},visible:true,locked:false};
    this.checkpoint();this.scene=addParametricObject(this.scene,object);this.selectedId=id;this.selectedIds=[id];this.emit("add");return id;
  }
  select(id){if(id!==null&&!this.scene.objects.some(o=>o.id===id))return false;this.selectedId=id;this.selectedIds=id?[id]:[];this.emit("select");return true;}
  selectMany(ids){
    const unique=[...new Set(ids)].filter(id=>this.scene.objects.some(o=>o.id===id));
    this.selectedIds=unique;this.selectedId=unique.length===1?unique[0]:null;this.emit("select-many");return [...unique];
  }
  update(id,patch,{history=true,reason="update"}={}){
    const current=this.scene.objects.find(o=>o.id===id);if(!current)throw new Error(`Object ${id} not found.`);
    if(current.locked&&patch.locked!==false)throw new Error(`A(z) „${current.name}” objektum zárolva van.`);
    const nextScene=updateParametricObject(this.scene,id,patch);if(history)this.checkpoint();this.scene=nextScene;this.emit(reason);
  }
  updateSelected(patch,options){if(this.selectedId)this.update(this.selectedId,patch,options);}
  previewTransform(id,transform){const current=this.scene.objects.find(o=>o.id===id);if(!current||current.locked)return;this.scene=updateParametricObject(this.scene,id,{transform});this.emit("transform-preview");}
  commitPreview(beforeScene){if(JSON.stringify(beforeScene)===JSON.stringify(this.scene))return;this.undoStack.push(clone(beforeScene));if(this.undoStack.length>this.historyLimit)this.undoStack.shift();this.redoStack=[];this.emit("transform-commit");}
  removeSelected(){
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const removable=ids.filter(id=>!this.scene.objects.find(o=>o.id===id)?.locked);if(!removable.length)return false;
    this.checkpoint();for(const id of removable)this.scene=removeParametricObject(this.scene,id);
    this.selectedIds=this.scene.objects.some(o=>o.id===this.selectedId)?[this.selectedId]:[];this.selectedId=this.selectedIds[0]||this.scene.objects.at(-1)?.id||null;
    if(this.selectedId&&!this.selectedIds.length)this.selectedIds=[this.selectedId];this.emit("delete");return true;
  }
  duplicateSelected(){
    const source=this.scene.objects.find(o=>o.id===this.selectedId);if(!source)return null;
    const id=`obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const copy={...clone(source),id,name:`${source.name} másolat`,groupId:null,transform:{...source.transform,position:[source.transform.position[0]+10,source.transform.position[1]+10,source.transform.position[2]]}};
    this.checkpoint();this.scene=addParametricObject(this.scene,copy);this.selectedId=id;this.selectedIds=[id];this.emit("duplicate");return id;
  }
  groupSelected(name="Új csoport"){
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    if(ids.length<2)throw new Error("Csoportosításhoz legalább két objektumot jelölj ki.");
    const groupId=`group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`;
    this.checkpoint();
    const selected=new Set(ids),groups=(this.scene.groups||[]).filter(g=>this.scene.objects.some(o=>o.groupId===g.id&&!selected.has(o.id)));
    this.scene={...this.scene,groups:[...groups,{id:groupId,name}],objects:this.scene.objects.map(o=>selected.has(o.id)?{...o,groupId}:o)};
    this.emit("group");return groupId;
  }
  ungroupSelected(){
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const groupIds=new Set(this.scene.objects.filter(o=>ids.includes(o.id)&&o.groupId).map(o=>o.groupId));if(!groupIds.size)return false;
    this.checkpoint();this.scene={...this.scene,groups:(this.scene.groups||[]).filter(g=>!groupIds.has(g.id)),objects:this.scene.objects.map(o=>groupIds.has(o.groupId)?{...o,groupId:null}:o)};
    this.emit("ungroup");return true;
  }
  alignSelected(axis,mode="center"){
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const objects=this.scene.objects.filter(o=>ids.includes(o.id)&&!o.locked);if(objects.length<2)throw new Error("Igazításhoz legalább két nem zárolt objektumot jelölj ki.");
    const index={x:0,y:1,z:2}[axis];if(index===undefined)throw new TypeError("Ismeretlen igazítási tengely.");
    if(!["min","center","max"].includes(mode))throw new TypeError("Ismeretlen igazítási mód.");
    const bounds=objects.map(worldBounds),globalMin=Math.min(...bounds.map(b=>b.min[index])),globalMax=Math.max(...bounds.map(b=>b.max[index]));
    const target=mode==="min"?globalMin:mode==="max"?globalMax:(globalMin+globalMax)/2;
    this.checkpoint();const movable=new Set(objects.map(o=>o.id));
    this.scene={...this.scene,objects:this.scene.objects.map(o=>{
      if(!movable.has(o.id))return o;const b=worldBounds(o),current=mode==="min"?b.min[index]:mode==="max"?b.max[index]:b.center[index],delta=target-current;
      const position=[...o.transform.position];position[index]+=delta;return {...o,transform:{...o.transform,position}};
    })};
    this.emit("align");return target;
  }
  replaceSelectionWithMesh(meshData,{name="Boolean eredmény",operation="boolean"}={}){
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const singleOperand=operation==="fillet"||operation==="chamfer";if(ids.length!==(singleOperand?1:2))throw new Error(singleOperand?"Ehhez a művelethez egy téglatestet jelölj ki.":"A Boolean művelethez pontosan két objektumot jelölj ki.");
    if(ids.some(id=>this.scene.objects.find(o=>o.id===id)?.locked))throw new Error("A kijelölt objektumok egyikét zárolás miatt nem lehet lecserélni.");
    const id=`mesh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const object={id,name,type:"mesh",parameters:{},meshData,transform:{position:[0,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},visible:true,locked:false,metadata:{operation,sourceIds:[...ids]}};
    const keep=this.scene.objects.filter(o=>!ids.includes(o.id));
    const groups=(this.scene.groups||[]).filter(g=>keep.some(o=>o.groupId===g.id));
    const base={...this.scene,objects:keep,groups};
    const nextScene=addParametricObject(base,object);
    this.checkpoint();this.scene=nextScene;this.selectedId=id;this.selectedIds=[id];this.emit("boolean");return id;
  }
  insertComponent(definition,overrides={}) {
    const prefix=`component-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const groupId=`group-${prefix}`;
    const parts=instantiateComponent(definition,overrides,{idPrefix:prefix,groupId});
    this.checkpoint(); let next={...this.scene,groups:[...(this.scene.groups||[]),{id:groupId,name:definition.name||"Parametrikus komponens"}]};
    for(const part of parts) next=addParametricObject(next,part);
    this.scene=next;
    this.selectedIds=parts.map(part=>part.id);this.selectedId=parts.length===1?parts[0].id:null;
    this.emit("component-insert");return parts.map(part=>part.id);
  }
  insertGeneratedMesh(meshData,{id,name="Generált geometria",color="#60A5FA",metadata={}}={}) {
    const geometry={positions:Array.from(meshData?.positions||[]),indices:Array.from(meshData?.indices||[])};
    validateClosedTriangleMesh(geometry);
    const objectId=id||`generated-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const object={id:objectId,name,type:"mesh",parameters:{},meshData:geometry,
      transform:{position:[0,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},
      visible:true,locked:false,color,metadata:clone(metadata)};
    this.checkpoint();this.scene=addParametricObject(this.scene,object);
    this.selectedId=objectId;this.selectedIds=[objectId];this.emit("generated-mesh-insert");
    return objectId;
  }
  insertGeneratedMeshes(meshes,{namePrefix="Generált geometria",metadata={}}={}) {
    if(!Array.isArray(meshes)||!meshes.length)throw new TypeError("Legalább egy generált mesh szükséges.");
    const objects=meshes.map((mesh,index)=>{
      const geometry={positions:Array.from(mesh?.positions||[]),indices:Array.from(mesh?.indices||[])};
      validateClosedTriangleMesh(geometry);
      const id="generated-"+Date.now().toString(36)+"-"+index.toString(36)+"-"+Math.random().toString(36).slice(2,6);
      return {id,name:String(mesh.name||namePrefix+" "+(index+1)),type:"mesh",parameters:{},meshData:geometry,
        transform:{position:[0,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},visible:true,locked:false,
        color:mesh.materials?.[0]?.color||"#60A5FA",metadata:{...clone(metadata),...(mesh.metadata||{}),sourceMeshId:mesh.id||null}};
    });
    this.checkpoint();
    let next=this.scene;for(const object of objects)next=addParametricObject(next,object);
    this.scene=next;this.selectedIds=objects.map(object=>object.id);this.selectedId=objects.length===1?objects[0].id:null;
    this.emit("generated-meshes-insert");return this.selectedIds.slice();
  }
  insertDerivedProfileMesh(regenerator,{id="profile-derived-mesh",name="Profilból generált mesh",color="#B7C94A"}={}) {
    if(!regenerator||typeof regenerator.toParametricMeshObject!=="function")throw new TypeError("Érvényes ProfileMeshRegenerator szükséges.");
    const object=regenerator.toParametricMeshObject({id,name,color});
    if(this.scene.objects.some(item=>item.id===object.id))throw new Error(`Parametric Scene: duplicate object id ${object.id}.`);
    this.checkpoint();this.scene=addParametricObject(this.scene,object);
    this.selectedId=object.id;this.selectedIds=[object.id];this.emit("profile-mesh-insert");
    return object.id;
  }
  syncDerivedProfileMesh(regenerator,{id="profile-derived-mesh"}={}) {
    const current=this.scene.objects.find(item=>item.id===id);
    if(!current||current.type!=="mesh"||current.metadata?.derivation!=="vector-profile")
      throw new Error("M11: a matching derived profile mesh is not present in the scene.");
    const derived=regenerator.toParametricMeshObject({id,name:current.name,color:current.color});
    if(derived.metadata.sourceObjectId!==current.metadata.sourceObjectId)
      throw new Error("M11: source profile identity changed; refusing to replace the linked mesh.");
    this.update(id,{meshData:derived.meshData,metadata:derived.metadata},{history:true,reason:"profile-mesh-sync"});
    return id;
  }
  mirrorSelected({axis="x",planeOffsetMm=0}={}) {
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const sources=this.scene.objects.filter(object=>ids.includes(object.id));
    if(!sources.length)throw new Error("Tükrözéshez jelölj ki legalább egy objektumot.");
    if(sources.some(object=>object.locked))throw new Error("A kijelölt objektum zárolt.");
    const copies=mirrorObjects(sources,{axis,planeOffsetMm,idPrefix:`mirror-${Date.now().toString(36)}`});
    this.checkpoint();for(const copy of copies)this.scene=addParametricObject(this.scene,copy);
    this.selectedIds=copies.map(object=>object.id);this.selectedId=copies.length===1?copies[0].id:null;
    this.emit("mirror");return copies.map(object=>object.id);
  }
  createPatternSelected(kind,options={}) {
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const sources=this.scene.objects.filter(object=>ids.includes(object.id));
    if(!sources.length)throw new Error("Mintázáshoz jelölj ki legalább egy objektumot.");
    if(sources.some(object=>object.locked))throw new Error("A kijelölt objektum zárolt.");
    const prefix=`${kind}-${Date.now().toString(36)}`;
    const generated=kind==="linear"?createLinearPattern(sources,{...options,idPrefix:prefix}):kind==="radial"?createRadialPattern(sources,{...options,idPrefix:prefix}):null;
    if(!generated)throw new TypeError("Ismeretlen mintázattípus.");
    const copies=generated.slice(sources.length);
    this.checkpoint();for(const copy of copies)this.scene=addParametricObject(this.scene,copy);
    this.selectedIds=copies.map(object=>object.id);this.selectedId=copies.length===1?copies[0].id:null;
    this.emit(`${kind}-pattern`);return copies.map(object=>object.id);
  }
  undo(){if(!this.undoStack.length)return false;this.redoStack.push(this.snapshot());this.scene=this.undoStack.pop();this.selectedIds=this.selectedIds.filter(id=>this.scene.objects.some(o=>o.id===id));if(!this.scene.objects.some(o=>o.id===this.selectedId))this.selectedId=this.selectedIds.length===1?this.selectedIds[0]:(this.scene.objects.at(-1)?.id||null);if(this.selectedId&&!this.selectedIds.length)this.selectedIds=[this.selectedId];this.emit("undo");return true;}
  redo(){if(!this.redoStack.length)return false;this.undoStack.push(this.snapshot());this.scene=this.redoStack.pop();this.selectedIds=this.selectedIds.filter(id=>this.scene.objects.some(o=>o.id===id));if(!this.scene.objects.some(o=>o.id===this.selectedId))this.selectedId=this.selectedIds.length===1?this.selectedIds[0]:(this.scene.objects.at(-1)?.id||null);if(this.selectedId&&!this.selectedIds.length)this.selectedIds=[this.selectedId];this.emit("redo");return true;}
}
