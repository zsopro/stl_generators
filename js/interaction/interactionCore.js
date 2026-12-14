/**
 * Renderer- and coordinate-system-independent interaction controller.
 * Adapters own hit-testing, coordinate conversion and model mutations.
 */
const REQUIRED = ["hitTest","screenToWorld","getTransform","setTransform","getSelection","setSelection","commit","cancel"];
export function validateInteractionAdapter(adapter){
 const missing=REQUIRED.filter(name=>typeof adapter?.[name]!=="function");
 if(missing.length)throw new TypeError("Interaction adapter is missing: "+missing.join(", "));
 return adapter;
}
const clone=value=>JSON.parse(JSON.stringify(value));
export class InteractionCore{
 constructor(adapter,{onSelectionChange=()=>{},onInteractionChange=()=>{}}={}){
  this.adapter=validateInteractionAdapter(adapter);this.onSelectionChange=onSelectionChange;this.onInteractionChange=onInteractionChange;this.gesture=null;
 }
 selectAt(screenPoint,{additive=false,cycle=false}={}){
  const hit=this.adapter.hitTest(screenPoint,{cycle});
  const current=this.adapter.getSelection()||[];
  const next=hit?(additive?(current.includes(hit)?current.filter(id=>id!==hit):[...current,hit]):[hit]):(additive?current:[]);
  this.adapter.setSelection(next);this.onSelectionChange(next.slice());return hit;
 }
 begin(kind,screenPoint,options={}){
  if(this.gesture)return false;
  const ids=(this.adapter.getSelection()||[]).slice();if(!ids.length)return false;
  const world=this.adapter.screenToWorld(screenPoint);
  const snapshots=ids.map(id=>({id,transform:clone(this.adapter.getTransform(id))}));
  if(snapshots.some(item=>item.transform==null))return false;
  this.adapter.beginGesture?.({kind,ids:ids.slice(),snapshots:clone(snapshots)});
  this.gesture={kind,ids,snapshots,start:world,last:world,options:clone(options)};
  this.onInteractionChange({active:true,kind,ids});return true;
 }
 update(screenPoint,modifiers={}){
  if(!this.gesture)return false;
  const current=this.adapter.screenToWorld(screenPoint),g=this.gesture;
  const delta={x:current.x-g.start.x,y:current.y-g.start.y};
  for(const item of g.snapshots){
   const next=this.adapter.transformFromGesture
    ?this.adapter.transformFromGesture(item.transform,{kind:g.kind,start:g.start,current,delta,modifiers,options:g.options})
    :defaultTransform(item.transform,g.kind,delta,g.start,current,modifiers);
   this.adapter.setTransform(item.id,next);
  }
  g.last=current;return true;
 }
 end({commit=true}={}){
  if(!this.gesture)return false;
  const gesture=this.gesture;this.gesture=null;
  if(commit)this.adapter.commit({kind:gesture.kind,ids:gesture.ids,snapshots:gesture.snapshots});
  else for(const item of gesture.snapshots)this.adapter.setTransform(item.id,item.transform);
  if(!commit)this.adapter.cancel({kind:gesture.kind,ids:gesture.ids});
  this.onInteractionChange({active:false,kind:gesture.kind,ids:gesture.ids,committed:commit});return true;
 }
 cancel(){return this.end({commit:false});}
}
function defaultTransform(transform,kind,delta,start,current,modifiers){
 const next={...transform};
 if(kind==="move"){next.x=(transform.x||0)+delta.x;next.y=(transform.y||0)+delta.y;return next;}
 if(kind==="rotate"){const a=Math.atan2(start.y-(transform.cy??transform.y),start.x-(transform.cx??transform.x));const b=Math.atan2(current.y-(transform.cy??transform.y),current.x-(transform.cx??transform.x));next.rotation=(transform.rotation||0)+(b-a)*180/Math.PI;return next;}
 if(kind==="resize"){next.width=Math.max(.001,(transform.width||0)+delta.x);next.height=Math.max(.001,(transform.height||0)+delta.y);if(modifiers.shift){const ratio=(transform.width||1)/(transform.height||1);if(Math.abs(delta.x)>=Math.abs(delta.y))next.height=next.width/ratio;else next.width=next.height*ratio;}return next;}
 throw new TypeError("Unsupported interaction kind: "+kind);
}
