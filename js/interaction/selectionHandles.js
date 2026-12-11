/** Screen-stable selection handle geometry shared by editor adapters. */
export const HANDLE_NAMES=["nw","n","ne","e","se","s","sw","w"];
export function getSelectionHandles(bounds,{zoom=1,handlePixels=9,rotateGapPixels=24}={}){
 const z=Math.max(.0001,Number(zoom)||1),r=handlePixels/(2*z),gap=rotateGapPixels/z;
 const{x,y,w,h}=bounds,left=x,top=y,right=x+w,bottom=y+h,cx=x+w/2;
 return [
  {name:"nw",kind:"resize",x:left,y:top,r},{name:"n",kind:"resize",x:cx,y:top,r},
  {name:"ne",kind:"resize",x:right,y:top,r},{name:"e",kind:"resize",x:right,y:y+h/2,r},
  {name:"se",kind:"resize",x:right,y:bottom,r},{name:"s",kind:"resize",x:cx,y:bottom,r},
  {name:"sw",kind:"resize",x:left,y:bottom,r},{name:"w",kind:"resize",x:left,y:y+h/2,r},
  {name:"rotate",kind:"rotate",x:cx,y:top-gap,r}
 ];
}
export function hitSelectionHandle(handles,point,tolerance=1){
 for(const handle of handles){if(Math.hypot(point.x-handle.x,point.y-handle.y)<=handle.r+tolerance)return handle;}
 return null;
}
