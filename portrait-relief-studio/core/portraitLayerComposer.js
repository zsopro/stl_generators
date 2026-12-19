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
  if(stack.layers.length>32)throw new RangeError("Legfeljebb 32 portréréteg használható.");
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
export function composePortraitLayers(stack,{baseDepthMap=null,baseDepthRangeMm=stack?.depthRangeMm??8,compact=false}={}) {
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
  const depthMm=new Float32Array(pixels);
  const baseDepthMm=compact?null:new Float32Array(pixels);
  const layerDeltaMm=compact?null:new Float32Array(pixels);
  const layerIndex=compact?null:new Int16Array(pixels).fill(-1);
  const coverage=compact?null:new Uint8ClampedArray(pixels);
  const backgroundIndex=layers.findIndex(layer=>layer.kind==="background");
  let overlapPixels=0,coveredPixels=0;
  for(let p=0;p<pixels;p++) {
    const base=source?clamp(source[p],0,255)/255*baseDepthRangeMm:0;
    if(baseDepthMm)baseDepthMm[p]=base;
    let weightedDelta=0,totalWeight=0,bestWeight=-1,covering=0,bestIndex=-1;
    for(let i=0;i<layers.length;i++) {
      const layer=layers[i];
      if(!layer.visible||layer.opacity<=0)continue;
      const amount=(layer.mask[p]/255)*layer.opacity;
      if(amount<=0)continue;
      covering++;
      if(layer.kind==="background")continue;
      const delta=layer.zOffsetMm+layer.reliefMm*amount;
      weightedDelta+=delta*amount;totalWeight+=amount;
      if(amount>=bestWeight){bestWeight=amount;bestIndex=i;}
    }
    if(covering>1)overlapPixels++;
    if(covering>0)coveredPixels++;
    const delta=totalWeight>0?weightedDelta/totalWeight:0;
    if(layerIndex){if(totalWeight>0){layerIndex[p]=bestIndex;coverage[p]=Math.round(Math.min(1,totalWeight)*255);}
      else if(backgroundIndex>=0){layerIndex[p]=backgroundIndex;coverage[p]=Math.round(layers[backgroundIndex].opacity*255);}}
    if(layerDeltaMm)layerDeltaMm[p]=delta;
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

/** A kézzel festett rétegmaszk peremét lágyítja, hogy a relief ne lépcsősen váltson. */
export function featherPortraitLayerMask(layer,{radius=3}={}) {
  if(!layer||!(layer.mask instanceof Uint8Array)||layer.mask.length!==layer.width*layer.height)throw new TypeError("Érvényes rétegmaszk szükséges.");
  const r=Math.max(1,Math.min(32,Math.round(radius))),w=layer.width,h=layer.height,src=layer.mask;
  const horizontal=new Float32Array(src.length),output=new Uint8Array(src.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,count=0;for(let dx=-r;dx<=r;dx++){const xx=x+dx;if(xx<0||xx>=w)continue;sum+=src[y*w+xx];count++;}
    horizontal[y*w+x]=sum/count;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,count=0;for(let dy=-r;dy<=r;dy++){const yy=y+dy;if(yy<0||yy>=h)continue;sum+=horizontal[yy*w+x];count++;}
    output[y*w+x]=Math.round(sum/count);
  }
  layer.mask.set(output);return layer;
}
