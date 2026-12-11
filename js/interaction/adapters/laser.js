/**
 * Laser document adapter: interaction coordinates and transforms are millimetres.
 * DOM pointer coordinates must be converted by the editor before reaching this adapter.
 */
import {bounds} from "../../vector/objectModel.js";
import {translateObject,resizeObjectToBounds} from "../../vector/transforms.js";
import {clone} from "../../vector/objectModel.js";
export function createLaserInteractionAdapter({document,getScreenToWorld,getPointerHit,setSelection,getSelection,onCommit=()=>{},onCancel=()=>{}}){
 const selected=[];
 const ids=()=>getSelection?getSelection():selected;
 return {
  hitTest(point,options){return getPointerHit(point,options)||null;},
  screenToWorld(point){return getScreenToWorld(point);},
  getSelection:ids,
  setSelection(next){selected.splice(0,selected.length,...next);setSelection?.(next);},
  getBounds(id){const object=document.objects.find(item=>item.id===id);return object?bounds(object):null;},
  getTransform(id){const object=document.objects.find(item=>item.id===id);return object?{x:object.x,y:object.y,width:object.w,height:object.h,rotation:object.rotation||0,cx:object.x+object.w/2,cy:object.y+object.h/2}:null;},
  setTransform(id,transform){const object=document.objects.find(item=>item.id===id);if(!object)return false;
   if(Number.isFinite(transform.rotation)&&transform.rotation!==(object.rotation||0)){const delta=(transform.rotation-(object.rotation||0))*Math.PI/180,cx=object.x+object.w/2,cy=object.y+object.h/2;const rotate=p=>{const x=p.x-cx,y=p.y-cy;return{x:cx+x*Math.cos(delta)-y*Math.sin(delta),y:cy+x*Math.sin(delta)+y*Math.cos(delta)};};object.points=(object.points||[]).map(p=>({...p,...rotate(p),...(p.in?{in:rotate(p.in)}:{}),...(p.out?{out:rotate(p.out)}:{})}));object.rotation=transform.rotation;}
   if(Number.isFinite(transform.width)&&Number.isFinite(transform.height)){resizeObjectToBounds(object,{x:transform.x??object.x,y:transform.y??object.y,w:transform.width,h:transform.height});}
   else if(Number.isFinite(transform.x)&&Number.isFinite(transform.y))translateObject(object,transform.x-object.x,transform.y-object.y);
   return true;
  },
  transformFromGesture(snapshot,gesture){if(gesture.kind==="move")return{x:snapshot.x+gesture.delta.x,y:snapshot.y+gesture.delta.y,width:snapshot.width,height:snapshot.height,rotation:snapshot.rotation,cx:snapshot.cx+gesture.delta.x,cy:snapshot.cy+gesture.delta.y};return undefined;},
  commit:onCommit,cancel:onCancel,
  duplicate(id){const object=document.objects.find(item=>item.id===id);return object?clone(object):null;},
  delete(id){const index=document.objects.findIndex(item=>item.id===id);if(index<0)return false;document.objects.splice(index,1);return true;}
 };
}
