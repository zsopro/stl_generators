/**
 * M07.4 – renderer-independent world/screen viewport transform.
 * World coordinates are millimetres; screen coordinates are CSS pixels.
 */
const finite=value=>Number.isFinite(value);
function validateViewport(viewport){
  if(!viewport||![viewport.x,viewport.y,viewport.scale].every(finite)||viewport.scale<=0)
    throw new TypeError("A nézetnek véges eltolással és pozitív skálával kell rendelkeznie.");
  return viewport;
}
export function createViewportTransform({x=0,y=0,scale=1}={}){
  const state={x,y,scale};validateViewport(state);
  return Object.freeze({
    ...state,
    worldToScreen(point){return{x:point.x*state.scale+state.x,y:point.y*state.scale+state.y};},
    screenToWorld(point){return{x:(point.x-state.x)/state.scale,y:(point.y-state.y)/state.scale};}
  });
}
export function worldToScreen(point,viewport){validateViewport(viewport);return{x:point.x*viewport.scale+viewport.x,y:point.y*viewport.scale+viewport.y};}
export function screenToWorld(point,viewport){validateViewport(viewport);return{x:(point.x-viewport.x)/viewport.scale,y:(point.y-viewport.y)/viewport.scale};}
export function panViewport(viewport,delta){
  validateViewport(viewport);
  if(!delta||!finite(delta.x)||!finite(delta.y))throw new TypeError("A pásztázás eltolásának végesnek kell lennie.");
  return{x:viewport.x+delta.x,y:viewport.y+delta.y,scale:viewport.scale};
}
/** Zoom while keeping the world point under the screen anchor stationary. */
export function zoomViewportAt(viewport,anchor,factor,{minScale=0.01,maxScale=1000}={}){
  validateViewport(viewport);
  if(!anchor||!finite(anchor.x)||!finite(anchor.y)||!finite(factor)||factor<=0)throw new TypeError("A zoom horgonya és szorzója érvénytelen.");
  if(!finite(minScale)||!finite(maxScale)||minScale<=0||maxScale<minScale)throw new RangeError("A zoom határai érvénytelenek.");
  const world=screenToWorld(anchor,viewport),scale=Math.max(minScale,Math.min(maxScale,viewport.scale*factor));
  return{x:anchor.x-world.x*scale,y:anchor.y-world.y*scale,scale};
}
export function fitBounds(bounds,viewportSize,{padding=0, minScale=0.01,maxScale=1000}={}){
  if(!bounds||![bounds.x,bounds.y,bounds.w,bounds.h,viewportSize?.width,viewportSize?.height].every(finite)||bounds.w<0||bounds.h<0||viewportSize.width<=0||viewportSize.height<=0)
    throw new TypeError("A befoglalókeret vagy a nézetméret érvénytelen.");
  const availableWidth=Math.max(1,viewportSize.width-2*padding),availableHeight=Math.max(1,viewportSize.height-2*padding);
  const sx=bounds.w>0?availableWidth/bounds.w:maxScale,sy=bounds.h>0?availableHeight/bounds.h:maxScale;
  const scale=Math.max(minScale,Math.min(maxScale,Math.min(sx,sy)));
  return{x:(viewportSize.width-bounds.w*scale)/2-bounds.x*scale,y:(viewportSize.height-bounds.h*scale)/2-bounds.y*scale,scale};
}
