/**
 * Laser document adapter: interaction coordinates and transforms are millimetres.
 * The editor converts pointer coordinates before they enter this adapter.
 */
import {bounds,clone} from "../../vector/objectModel.js";
import {translateObject,resizeObjectToBounds} from "../../vector/transforms.js";
export function createLaserInteractionAdapter({document,getDocument,getScreenToWorld,getPointerHit,setSelection,getSelection,onCommit=()=>{},onCancel=()=>{}}){
 const selected=[];
 const currentDocument=()=>typeof getDocument==="function"?getDocument():document;
 const ids=()=>getSelection?getSelection():selected;
 return {
  hitTest(point,options){return getPointerHit?.(point,options)||null;},
  screenToWorld(point){return getScreenToWorld(point);},
  getSelection:ids,
  setSelection(next){selected.splice(0,selected.length,...next);setSelection?.(next);},
  getBounds(id){const object=currentDocument().objects.find(item=>item.id===id);return object?bounds(object):null;},
  getTransform(id){const object=currentDocument().objects.find(item=>item.id===id);if(!object)return null;const b=bounds(object);return{x:b.x,y:b.y,width:b.w,height:b.h,rotation:object.rotation||0,cx:b.x+b.w/2,cy:b.y+b.h/2};},
  setTransform(id,transform){
   const object=currentDocument().objects.find(item=>item.id===id);if(!object)return false;
   const current=bounds(object),sizeChanged=Number.isFinite(transform.width)&&Number.isFinite(transform.height)&&(Math.abs(transform.width-current.w)>1e-9||Math.abs(transform.height-current.h)>1e-9);
   if(sizeChanged)resizeObjectToBounds(object,{x:transform.x??current.x,y:transform.y??current.y,w:transform.width,h:transform.height});
   else if(Number.isFinite(transform.x)&&Number.isFinite(transform.y))translateObject(object,transform.x-current.x,transform.y-current.y);
   if(Number.isFinite(transform.rotation))object.rotation=transform.rotation;
   return true;
  },
  transformFromGesture(snapshot,gesture){
   if(gesture.kind==="move")return{...snapshot,x:snapshot.x+gesture.delta.x,y:snapshot.y+gesture.delta.y,cx:snapshot.cx+gesture.delta.x,cy:snapshot.cy+gesture.delta.y};
   if(gesture.kind==="rotate"){const a=Math.atan2(gesture.start.y-snapshot.cy,gesture.start.x-snapshot.cx),b=Math.atan2(gesture.current.y-snapshot.cy,gesture.current.x-snapshot.cx);return{...snapshot,rotation:(snapshot.rotation||0)+(b-a)*180/Math.PI};}
   if(gesture.kind==="resize"){
    const name=gesture.options.handle,b={x:snapshot.x,y:snapshot.y,w:snapshot.width,h:snapshot.height},right=b.x+b.w,bottom=b.y+b.h,p=gesture.current;let x=b.x,y=b.y,w=b.w,h=b.h;
    if(name.includes("w")){x=Math.min(p.x,right-.1);w=right-x;}if(name.includes("e"))w=Math.max(.1,p.x-b.x);
    if(name.includes("n")){y=Math.min(p.y,bottom-.1);h=bottom-y;}if(name.includes("s"))h=Math.max(.1,p.y-b.y);
    if(name==="n"||name==="s"){x=b.x;w=b.w;}if(name==="e"||name==="w"){y=b.y;h=b.h;}
    if(gesture.modifiers.shift){const ratio=b.w/Math.max(.1,b.h);if(Math.abs(w-b.w)>=Math.abs(h-b.h))h=w/ratio;else w=h*ratio;}
    return{...snapshot,x,y,width:w,height:h};
   }
   return snapshot;
  },
  commit:onCommit,cancel:onCancel,
  duplicate(id){const object=currentDocument().objects.find(item=>item.id===id);return object?clone(object):null;},
  delete(id){const doc=currentDocument(),index=doc.objects.findIndex(item=>item.id===id);if(index<0)return false;doc.objects.splice(index,1);return true;}
 };
}
