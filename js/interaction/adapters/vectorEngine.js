/**
 * M07.5 – binds the generic interaction controller to the shared VectorEngine.
 * Pointer hit-testing and screen/world conversion remain editor adapter inputs.
 */
import {bounds} from "../../vector/objectModel.js";
import {translateObject,resizeObjectToBounds} from "../../vector/transforms.js";

export function createVectorEngineInteractionAdapter(engine,{hitTest=()=>null,screenToWorld=point=>point}={}) {
  if(!engine||typeof engine.getDocument!=="function"||typeof engine.snapshot!=="function")
    throw new TypeError("Érvényes VectorEngine példány szükséges.");
  let gestureSnapshot=null;
  const objectById=id=>engine.getDocument().objects.find(object=>object.id===id)||null;
  return {
    coordinateSpace:"vector-world-mm",
    hitTest,
    screenToWorld,
    getSelection:()=>engine.getSelection(),
    setSelection:ids=>engine.setSelection(ids),
    getTransform(id){
      const object=objectById(id);if(!object)return null;
      const b=bounds(object);
      return{x:b.x,y:b.y,width:b.w,height:b.h,rotation:object.rotation||0,cx:b.x+b.w/2,cy:b.y+b.h/2};
    },
    setTransform(id,transform){
      const object=objectById(id);if(!object)return false;
      const current=bounds(object);
      const sizeChanged=Number.isFinite(transform.width)&&Number.isFinite(transform.height)&&
        (Math.abs(transform.width-current.w)>1e-9||Math.abs(transform.height-current.h)>1e-9);
      if(sizeChanged)resizeObjectToBounds(object,{x:transform.x??current.x,y:transform.y??current.y,w:transform.width,h:transform.height});
      else if(Number.isFinite(transform.x)&&Number.isFinite(transform.y))translateObject(object,transform.x-current.x,transform.y-current.y);
      if(Number.isFinite(transform.rotation))object.rotation=transform.rotation;
      return true;
    },
    beginGesture(){gestureSnapshot=engine.snapshot();},
    commit(){
      if(!gestureSnapshot)return false;
      const before=gestureSnapshot;gestureSnapshot=null;
      return engine.recordExternalMutation(before);
    },
    cancel(){
      if(!gestureSnapshot)return false;
      const before=gestureSnapshot;gestureSnapshot=null;
      engine.restoreSnapshot(before);return true;
    }
  };
}
