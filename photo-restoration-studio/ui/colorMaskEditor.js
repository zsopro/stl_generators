/** Pointer-independent brush mask model in source-image pixel coordinates. */
export function createColorMaskEditor(width,height,{brushSize=18}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>64000000)throw new RangeError("Invalid dimensions");
 const masks=new Map();let active="skin",size=brushSize;
 const mask=()=>{if(!masks.has(active))masks.set(active,new Uint8Array(width*height));return masks.get(active);};
 return {setClass(v){if(!/^[a-z][a-z0-9_-]{0,31}$/.test(v))throw new TypeError("Invalid class");active=v;},setBrushSize(v){if(!Number.isFinite(v)||v<1||v>256)throw new RangeError("Invalid brush size");size=v;},paint(x,y,{erase=false}={}){if(!Number.isFinite(x)||!Number.isFinite(y))return;const m=mask(),r=size/2;for(let py=Math.max(0,Math.floor(y-r));py<=Math.min(height-1,Math.ceil(y+r));py++)for(let px=Math.max(0,Math.floor(x-r));px<=Math.min(width-1,Math.ceil(x+r));px++)if((px-x)**2+(py-y)**2<=r*r)m[py*width+px]=erase?0:255;},clear(v=active){masks.delete(v);},clearAll(){masks.clear();},snapshot(){return Object.fromEntries([...masks].map(([k,v])=>[k,{width,height,data:v.slice()}]));},get activeClass(){return active;},get brushSize(){return size;}};
}
