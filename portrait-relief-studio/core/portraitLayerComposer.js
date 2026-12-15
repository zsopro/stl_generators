/**
 * Portré Relief Studio – M4 réteges kompozíciós motor.
 * A rétegek a meglévő alap-mélységtérképre épülnek, azt nem írják felül.
 */
import { paintMask } from "./portraitImageEngine.js";

const clamp = (value,min,max) => Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):min));

export function createPortraitLayer({
  id, name = "Új réteg", kind = "detail", width, height,
  visible = true, opacity = 1, zOffsetMm = 0, reliefMm = 1, mask
} = {}) {
  if (!id || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new TypeError("Rétegazonosító és érvényes rétegméret szükséges.");
  }
  const pixels=width*height;
  const layerMask=mask ? new Uint8Array(mask) : new Uint8Array(pixels);
  if(layerMask.length!==pixels)throw new TypeError("A rétegmaszk mérete nem egyezik a réteg méretével.");
  return {
    id:String(id),name:String(name).slice(0,100),kind:String(kind),
    width,height,visible:Boolean(visible),opacity:clamp(opacity,0,1),
    zOffsetMm:clamp(zOffsetMm,-100,100),reliefMm:clamp(reliefMm,0,100),
    mask:layerMask
  };
}

export function createPortraitLayerStack(width,height) {
  const backgroundMask=new Uint8Array(width*height).fill(255);
  return {
    schemaVersion:2,width,height,depthRangeMm:8,
    layers:[
      createPortraitLayer({id:"background",name:"Háttér",kind:"background",width,height,reliefMm:0,mask:backgroundMask}),
      createPortraitLayer({id:"portrait",name:"Fő portré",kind:"portrait",width,height,zOffsetMm:0,reliefMm:1})
    ]
  };
}

export function validatePortraitLayerStack(stack) {
  if(!stack||!Number.isInteger(stack.width)||!Number.isInteger(stack.height)||stack.width<1||stack.height<1||!Array.isArray(stack.layers)) {
    throw new TypeError("Érvénytelen portréréteg-kompozíció.");
  }
  const ids=new Set(),pixels=stack.width*stack.height;
  for(const layer of stack.layers) {
    if(!layer||!layer.id||ids.has(layer.id))throw new TypeError("A rétegazonosítók hiányoznak vagy nem egyediek.");
    ids.add(layer.id);
    if(layer.width!==stack.width||layer.height!==stack.height||!(layer.mask instanceof Uint8Array)||layer.mask.length!==pixels) {
      throw new TypeError("A réteg mérete vagy maszkja érvénytelen: "+layer.id);
    }
    if(!Number.isFinite(layer.opacity)||layer.opacity<0||layer.opacity>1||
       !Number.isFinite(layer.zOffsetMm)||!Number.isFinite(layer.reliefMm)||layer.reliefMm<0) {
      throw new RangeError("Érvénytelen rétegparaméter: "+layer.id);
    }
  }
  if(stack.depthRangeMm!==undefined&&(!Number.isFinite(stack.depthRangeMm)||stack.depthRangeMm<0)) {
    throw new RangeError("Érvénytelen alapmélység-tartomány.");
  }
  return stack;
}

/**
 * baseDepthMap.depth: 0..255 raszter; a baseDepthRangeMm alakítja mm-re.
 * A réteg Z-értéke lokális hozzáadás az alapmélységhez, nem helyettesíti azt.
 * A visszatérő depthMm mindig a megőrzött alap + kiválasztott rétegeltolás.
 */
export function composePortraitLayers(stack,{baseDepthMap=null,baseDepthRangeMm=stack?.depthRangeMm??8}={}) {
  validatePortraitLayerStack(stack);
  const {width,height,layers}=stack,pixels=width*height;
  const source=baseDepthMap?.depth??baseDepthMap;
  if(baseDepthMap) {
    if(baseDepthMap.width!==undefined&&(baseDepthMap.width!==width||baseDepthMap.height!==height)) {
      throw new TypeError("Az alapmélységtérkép mérete nem egyezik a rétegstack méretével.");
    }
    if(!ArrayBuffer.isView(source)||source.length!==pixels) {
      throw new TypeError("Az alapmélységtérkép adatai hiányoznak vagy hibás méretűek.");
    }
  }
  if(!Number.isFinite(baseDepthRangeMm)||baseDepthRangeMm<0)throw new RangeError("Érvénytelen alapmélység-tartomány.");
  const depthMm=new Float32Array(pixels),baseDepthMm=new Float32Array(pixels);
  const layerDeltaMm=new Float32Array(pixels);
  const layerIndex=new Int16Array(pixels).fill(-1);
  const coverage=new Uint8ClampedArray(pixels);
  let overlapPixels=0,coveredPixels=0;
  for(let p=0;p<pixels;p++) {
    const base=source?clamp(source[p],0,255)/255*baseDepthRangeMm:0;
    baseDepthMm[p]=base;
    let bestDelta=-Infinity,bestIndex=-1,bestCoverage=0,covering=0;
    for(let i=0;i<layers.length;i++) {
      const layer=layers[i];
      if(!layer.visible||layer.opacity<=0)continue;
      const amount=(layer.mask[p]/255)*layer.opacity;
      if(amount<=0)continue;
      covering++;
      const delta=layer.zOffsetMm+layer.reliefMm*amount;
      if(delta>=bestDelta){bestDelta=delta;bestIndex=i;bestCoverage=amount;}
    }
    if(covering>1)overlapPixels++;
    const delta=bestIndex>=0?bestDelta:0;
    if(bestIndex>=0){coveredPixels++;layerIndex[p]=bestIndex;coverage[p]=Math.round(bestCoverage*255);}
    layerDeltaMm[p]=delta;
    depthMm[p]=base+delta;
  }
  return {
    width,height,depthMm,baseDepthMm,layerDeltaMm,layerIndex,coverage,
    diagnostics:{
      totalPixels:pixels,coveredPixels,uncoveredPixels:pixels-coveredPixels,
      overlapPixels,visibleLayerCount:layers.filter(layer=>layer.visible&&layer.opacity>0).length,
      baseDepthPreserved:Boolean(source),baseDepthRangeMm
    }
  };
}

export function paintPortraitLayerMask(layer,point,options={}) {
  if(!layer||!(layer.mask instanceof Uint8Array))throw new TypeError("Érvényes portréréteg szükséges.");
  paintMask(layer.mask,layer.width,layer.height,point);
  return layer;
}
