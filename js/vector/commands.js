/**
 * M07.5 – transactional command bus for keyboard and toolbar editing actions.
 * All multi-object commands become one VectorEngine history entry.
 */
import {addObject,clone} from "./objectModel.js";
import {translateObject,cloneOffsetObject} from "./transforms.js";


const NODE_PATH_TYPES = new Set(["polyline","bezier","polygon","freehand"]);
function midpoint(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function splitPathSegment(object,index){
  const points=object.points||[],count=points.length;
  if(!Number.isInteger(index)||index<0||index>=count||(!object.closed&&index>=count-1))
    throw new RangeError("A csomópont beszúrásához érvényes szakaszindex szükséges.");
  const next=(index+1)%count,a=points[index],b=points[next];
  if(object.type==="bezier"){
    const p0={x:a.x,y:a.y},p1=a.out||p0,p3={x:b.x,y:b.y},p2=b.in||p3;
    const p01=midpoint(p0,p1),p12=midpoint(p1,p2),p23=midpoint(p2,p3);
    const p012=midpoint(p01,p12),p123=midpoint(p12,p23),point=midpoint(p012,p123);
    a.out=p01;b.in=p23;
    points.splice(index+1,0,{...point,in:p012,out:p123,mode:"smooth"});
  }else points.splice(index+1,0,{...midpoint(a,b),in:null,out:null,mode:"corner"});
  return index+1;
}
function setPathNodeMode(object,index,mode){
  const point=object.points?.[index];
  if(!point)throw new RangeError("A kijelölt csomópont nem található.");
  if(!["corner","smooth","symmetric"].includes(mode))throw new TypeError("Ismeretlen csomópontmód.");
  point.mode=mode;
  if(mode==="corner"){point.in=null;point.out=null;return;}
  if(!point.in&&!point.out){point.in={x:point.x-4,y:point.y};point.out={x:point.x+4,y:point.y};return;}
  if(!point.in&&point.out)point.in={x:point.x-(point.out.x-point.x),y:point.y-(point.out.y-point.y)};
  if(!point.out&&point.in)point.out={x:point.x-(point.in.x-point.x),y:point.y-(point.in.y-point.y)};
  if(mode==="symmetric"&&point.out)point.in={x:point.x-(point.out.x-point.x),y:point.y-(point.out.y-point.y)};
}

export class VectorCommandBus{
  constructor(engine){
    if(!engine||typeof engine.transact!=="function")throw new TypeError("VectorEngine példány szükséges a parancskezelőhöz.");
    this.engine=engine;this.handlers=new Map();
    const editableObjects=ids=>{
      const wanted=new Set(Array.isArray(ids)?ids:[ids]);
      return this.engine.getDocument().objects.filter(object=>wanted.has(object.id)&&
        (typeof this.engine.canEditObject!=="function"||this.engine.canEditObject(object.id)));
    };
    this.register("move",({ids,dx,dy})=>{
      if(!Number.isFinite(dx)||!Number.isFinite(dy))throw new TypeError("A mozgatás eltolásának végesnek kell lennie.");
      const objects=editableObjects(ids);
      for(const object of objects)translateObject(object,dx,dy);
      return {affectedIds:objects.map(object=>object.id)};
    });
    this.register("delete",({ids})=>{
      const doc=this.engine.getDocument(),removed=editableObjects(ids),removedIds=new Set(removed.map(object=>object.id));
      doc.objects=doc.objects.filter(object=>!removedIds.has(object.id));
      return {removed:removed.map(clone),affectedIds:removed.map(object=>object.id)};
    });
    this.register("duplicate",({ids,dx=5,dy=5})=>{
      if(!Number.isFinite(dx)||!Number.isFinite(dy))throw new TypeError("A másolás eltolásának végesnek kell lennie.");
      const doc=this.engine.getDocument(),created=[];
      for(const object of editableObjects(ids))created.push(addObject(doc,cloneOffsetObject(object,dx,dy)));
      return {createdIds:created.map(object=>object.id)};
    });
    this.register("update",({id,patch})=>{
      const object=editableObjects([id])[0];
      if(!object)return {updated:false};
      if(!patch||typeof patch!=="object"||Array.isArray(patch))throw new TypeError("Objektum-módosításhoz patch objektum szükséges.");
      const safe={...patch};delete safe.id;
      Object.assign(object,safe);
      return {updated:true,id};
    });

    this.register("addNode",({id,index=0})=>{
      const object=editableObjects([id])[0];
      if(!object||!NODE_PATH_TYPES.has(object.type)||!Array.isArray(object.points)||object.points.length<2)return {added:false};
      const newIndex=splitPathSegment(object,index);
      return {added:true,id,index:newIndex};
    });
    this.register("deleteNode",({id,index})=>{
      const object=editableObjects([id])[0];
      if(!object||!NODE_PATH_TYPES.has(object.type)||!Array.isArray(object.points)||object.points.length<=2)return {deleted:false};
      if(!Number.isInteger(index)||index<0||index>=object.points.length)throw new RangeError("A törlendő csomópont indexe érvénytelen.");
      const [removed]=object.points.splice(index,1);
      return {deleted:true,id,index,removed:clone(removed)};
    });
    this.register("setNodeMode",({id,index,mode})=>{
      const object=editableObjects([id])[0];
      if(!object||!NODE_PATH_TYPES.has(object.type))return {updated:false};
      setPathNodeMode(object,index,mode);
      return {updated:true,id,index,mode};
    });
    this.register("toggleClosed",({id})=>{
      const object=editableObjects([id])[0];
      if(!object||!["polyline","bezier"].includes(object.type))return {updated:false};
      if(!object.closed&&object.points.length<3)throw new Error("A zárt görbéhez legalább három csomópont szükséges.");
      object.closed=!object.closed;
      return {updated:true,id,closed:object.closed};
    });
  }
  register(name,handler){
    if(typeof name!=="string"||!name.trim()||typeof handler!=="function")throw new TypeError("Érvényes parancsnév és kezelőfüggvény szükséges.");
    this.handlers.set(name,handler);return this;
  }
  dispatch(name,payload={}){
    const handler=this.handlers.get(name);
    if(!handler)throw new TypeError("Ismeretlen Vector parancs: "+name);
    return this.engine.transact(()=>{
      const result=handler(payload);
      const validation=this.engine.validate();
      if(!validation.valid)throw new Error("A parancs érvénytelen dokumentumot eredményezett: "+validation.errors.join(" "));
      return result;
    });
  }
  dispatchShortcut({key,ctrlKey=false,metaKey=false,shiftKey=false}={}){
    const shortcut=String(key||"").toLowerCase().replace(/^arrow/,""),modifier=ctrlKey||metaKey,ids=this.engine.getSelection();
    if(modifier&&shortcut==="z")return shiftKey?this.engine.redo():this.engine.undo();
    if(modifier&&shortcut==="y")return this.engine.redo();
    if((shortcut==="delete"||shortcut==="backspace")&&ids.length)return this.dispatch("delete",{ids});
    const step=shiftKey?10:1,delta={left:[-step,0],right:[step,0],up:[0,-step],down:[0,step]}[shortcut];
    if(delta&&ids.length)return this.dispatch("move",{ids,dx:delta[0],dy:delta[1]});
    return false;
  }
}
export function createVectorCommandBus(engine){return new VectorCommandBus(engine);}
