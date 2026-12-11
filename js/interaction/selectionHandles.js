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

export function getRotatedBounds(bounds,rotation=0){
 const angle=(Number(rotation)||0)*Math.PI/180;if(Math.abs(angle)<1e-10)return {...bounds};
 const cx=bounds.x+bounds.w/2,cy=bounds.y+bounds.h/2,c=Math.cos(angle),s=Math.sin(angle);
 const corners=[[bounds.x,bounds.y],[bounds.x+bounds.w,bounds.y],[bounds.x+bounds.w,bounds.y+bounds.h],[bounds.x,bounds.y+bounds.h]].map(([x,y])=>({x:cx+(x-cx)*c-(y-cy)*s,y:cy+(x-cx)*s+(y-cy)*c}));
 const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
}
