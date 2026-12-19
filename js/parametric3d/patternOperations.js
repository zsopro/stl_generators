/** M09: deterministic, document-level transform pattern helpers (mm, Z-up). */
const clone=v=>JSON.parse(JSON.stringify(v));
const vec=(v,label)=>{if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new TypeError(`Pattern: ${label} must be a finite XYZ vector.`);return v;};
const makeId=(prefix,index)=>`${prefix}-${index+1}`;
export function createLinearPattern(objects,{count=2,spacingMm=[10,0,0],idPrefix="linear"}={}) {
  if(!Array.isArray(objects)||!objects.length)throw new TypeError("Pattern: source objects are required.");
  if(!Number.isInteger(count)||count<2||count>1000)throw new RangeError("Pattern: count must be an integer from 2 to 1000.");
  const spacing=vec(spacingMm,"spacingMm");
  return Array.from({length:count},(_,i)=>objects.map((source,j)=>{
    const item=clone(source),base=vec(item.transform?.position??[0,0,0],"position");
    item.id=makeId(`${idPrefix}-${j+1}`,i);item.name=`${source.name||"Objektum"} · ${i+1}`;
    item.transform={...(item.transform||{}),position:base.map((v,k)=>v+spacing[k]*i)};
    item.groupId=null;item.metadata={...(item.metadata||{}),pattern:{kind:"linear",index:i,count}};
    return item;
  })).flat();
}
export function createRadialPattern(objects,{count=6,centerMm=[0,0,0],axis="z",startAngleDeg=0,totalAngleDeg=360,idPrefix="radial"}={}) {
  if(!Array.isArray(objects)||!objects.length)throw new TypeError("Pattern: source objects are required.");
  if(!Number.isInteger(count)||count<2||count>1000)throw new RangeError("Pattern: count must be an integer from 2 to 1000.");
  const center=vec(centerMm,"centerMm"),axisIndex={x:0,y:1,z:2}[axis];
  if(axisIndex===undefined)throw new TypeError("Pattern: axis must be x, y or z.");
  if(!Number.isFinite(startAngleDeg)||!Number.isFinite(totalAngleDeg)||totalAngleDeg===0||Math.abs(totalAngleDeg)>3600)throw new RangeError("Pattern: invalid angular range.");
  const a=(axisIndex+1)%3,b=(axisIndex+2)%3;
  return Array.from({length:count},(_,i)=>objects.map((source,j)=>{
    const item=clone(source),p=vec(item.transform?.position??[0,0,0],"position"),angle=(startAngleDeg+totalAngleDeg*i/count)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const da=p[a]-center[a],db=p[b]-center[b],next=[...p];next[a]=center[a]+da*c-db*s;next[b]=center[b]+da*s+db*c;
    item.id=makeId(`${idPrefix}-${j+1}`,i);item.name=`${source.name||"Objektum"} · ${i+1}`;
    item.transform={...(item.transform||{}),position:next};
    const rotation=[...(item.transform.rotationDeg??[0,0,0])];rotation[axisIndex]+=startAngleDeg+totalAngleDeg*i/count;item.transform.rotationDeg=rotation;
    item.groupId=null;item.metadata={...(item.metadata||{}),pattern:{kind:"radial",index:i,count,axis}};
    return item;
  })).flat();
}
export function mirrorObjects(objects,{axis="x",planeOffsetMm=0,idPrefix="mirror"}={}) {
  if(!Array.isArray(objects)||!objects.length)throw new TypeError("Mirror: source objects are required.");
  const index={x:0,y:1,z:2}[axis];
  if(index===undefined||!Number.isFinite(planeOffsetMm))throw new TypeError("Mirror: valid axis and finite plane offset are required.");
  return objects.map((source,i)=>{
    const item=clone(source),p=vec(item.transform?.position??[0,0,0],"position"),scale=vec(item.transform?.scale??[1,1,1],"scale");
    item.id=`${idPrefix}-${i+1}`;item.name=`${source.name||"Objektum"} · tükör`;
    p[index]=2*planeOffsetMm-p[index];scale[index]=Math.abs(scale[index]);
    item.transform={...(item.transform||{}),position:p,scale};
    item.groupId=null;item.metadata={...(item.metadata||{}),mirror:{axis,planeOffsetMm}};
    return item;
  });
}
