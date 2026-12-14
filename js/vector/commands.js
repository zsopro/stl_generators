/**
 * M07.5 – transactional command bus for keyboard and toolbar editing actions.
 * All multi-object commands become one VectorEngine history entry.
 */
import {addObject,clone} from "./objectModel.js";
import {translateObject,cloneOffsetObject} from "./transforms.js";

export class VectorCommandBus{
  constructor(engine){
    if(!engine||typeof engine.transact!=="function")throw new TypeError("VectorEngine példány szükséges a parancskezelőhöz.");
    this.engine=engine;this.handlers=new Map();
    this.register("move",({ids,dx,dy})=>{
      if(!Number.isFinite(dx)||!Number.isFinite(dy))throw new TypeError("A mozgatás eltolásának végesnek kell lennie.");
      const wanted=new Set(ids||[]),objects=this.engine.getDocument().objects.filter(object=>wanted.has(object.id));
      for(const object of objects)translateObject(object,dx,dy);
      return {affectedIds:objects.map(object=>object.id)};
    });
    this.register("delete",({ids})=>{
      const wanted=new Set(ids||[]),doc=this.engine.getDocument(),removed=doc.objects.filter(object=>wanted.has(object.id));
      doc.objects=doc.objects.filter(object=>!wanted.has(object.id));
      return {removed:removed.map(clone),affectedIds:removed.map(object=>object.id)};
    });
    this.register("duplicate",({ids,dx=5,dy=5})=>{
      if(!Number.isFinite(dx)||!Number.isFinite(dy))throw new TypeError("A másolás eltolásának végesnek kell lennie.");
      const doc=this.engine.getDocument(),wanted=new Set(ids||[]),created=[];
      for(const object of doc.objects.filter(item=>wanted.has(item.id)))created.push(addObject(doc,cloneOffsetObject(object,dx,dy)));
      return {createdIds:created.map(object=>object.id)};
    });
    this.register("update",({id,patch})=>{
      const object=this.engine.getDocument().objects.find(item=>item.id===id);
      if(!object)return {updated:false};
      if(!patch||typeof patch!=="object"||Array.isArray(patch))throw new TypeError("Objektum-módosításhoz patch objektum szükséges.");
      const safe={...patch};delete safe.id;
      Object.assign(object,safe);
      return {updated:true,id};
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
