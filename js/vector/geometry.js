/**
 * M07.3 Geometry Core — pure, DOM-independent 2D geometry primitives.
 * Coordinates are millimetres. Tolerances are explicit and caller-overridable.
 */
export const DEFAULT_GEOMETRY_TOLERANCE = Object.freeze({
  linear: 1e-8,
  angular: 1e-10,
  maxBezierDepth: 18
});

const finite = value => Number.isFinite(value);
const toleranceOf = options => ({
  ...DEFAULT_GEOMETRY_TOLERANCE,
  ...(options?.tolerance || {}),
  ...(options || {})
});

export function point(x, y) {
  if (!finite(x) || !finite(y)) throw new TypeError("A pont koordinátáinak véges számoknak kell lenniük.");
  return { x, y };
}
export function add(a, b) { return point(a.x + b.x, a.y + b.y); }
export function subtract(a, b) { return point(a.x - b.x, a.y - b.y); }
export function scale(a, factor) {
  if (!finite(factor)) throw new TypeError("A skálázási tényezőnek végesnek kell lennie.");
  return point(a.x * factor, a.y * factor);
}
export function dot(a, b) { return a.x * b.x + a.y * b.y; }
export function cross(a, b) { return a.x * b.y - a.y * b.x; }
export function distance(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
export function lerp(a, b, t) { return point(a.x + (b.x-a.x)*t, a.y + (b.y-a.y)*t); }
export function almostEqual(a, b, tolerance = DEFAULT_GEOMETRY_TOLERANCE.linear) {
  return Math.abs(a-b) <= tolerance;
}
export function signedArea(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let sum = 0;
  for (let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    sum += a.x*b.y-b.x*a.y;
  }
  return sum/2;
}
export function boundsOfPoints(points) {
  if (!Array.isArray(points) || points.length===0) return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for (const p of points) {
    if (!p || !finite(p.x) || !finite(p.y)) throw new TypeError("A bounds csak véges pontkoordinátákat fogadhat.");
    minX=Math.min(minX,p.x); minY=Math.min(minY,p.y);
    maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y);
  }
  return {x:minX,y:minY,w:maxX-minX,h:maxY-minY,minX,minY,maxX,maxY};
}
export function pointOnSegment(p, a, b, options={}) {
  const eps=toleranceOf(options).linear, ab=subtract(b,a), ap=subtract(p,a);
  const length=Math.hypot(ab.x,ab.y), length2=length*length;
  if (length<=eps) return distance(p,a)<=eps;
  const t=dot(ap,ab)/length2, parameterTolerance=eps/length;
  if (t < -parameterTolerance || t > 1+parameterTolerance) return false;
  return Math.abs(cross(ab,ap)) <= eps*length;
}
/** Returns none, point, or overlap. Collinear overlap includes its endpoints. */
export function intersectSegments(a,b,c,d,options={}) {
  const eps=toleranceOf(options).linear, r=subtract(b,a), s=subtract(d,c);
  const qmp=subtract(c,a), rLength=Math.hypot(r.x,r.y), sLength=Math.hypot(s.x,s.y);
  if(rLength<=eps && sLength<=eps) return distance(a,c)<=eps?{type:"point",point:{...a},t:0,u:0}:{type:"none"};
  if(rLength<=eps) return pointOnSegment(a,c,d,options)?{type:"point",point:{...a},t:0,u:Math.max(0,Math.min(1,dot(subtract(a,c),s)/Math.max(eps*eps,dot(s,s))))}:{type:"none"};
  const denominator=cross(r,s), qxr=cross(qmp,r);
  const parallelTolerance=eps*Math.max(1,rLength,sLength);
  if(Math.abs(denominator)<=parallelTolerance) {
    if(Math.abs(qxr)>eps*rLength) return {type:"none"};
    const rr=dot(r,r), t0=dot(qmp,r)/rr, t1=t0+dot(s,r)/rr;
    const parameterTolerance=eps/rLength, lo=Math.max(0,Math.min(t0,t1)), hi=Math.min(1,Math.max(t0,t1));
    if(hi<lo-parameterTolerance) return {type:"none"};
    if(Math.abs(hi-lo)<=parameterTolerance) return {type:"point",point:lerp(a,b,(lo+hi)/2),t:(lo+hi)/2};
    return {type:"overlap",from:lerp(a,b,lo),to:lerp(a,b,hi),tRange:[lo,hi]};
  }
  const t=cross(qmp,s)/denominator, u=cross(qmp,r)/denominator;
  const tTolerance=eps/rLength,uTolerance=eps/sLength;
  if(t < -tTolerance || t > 1+tTolerance || u < -uTolerance || u > 1+uTolerance) return {type:"none"};
  const clamped=Math.max(0,Math.min(1,t));
  return {type:"point",point:lerp(a,b,clamped),t:clamped,u:Math.max(0,Math.min(1,u))};
}
export function cubicBezierPoint(p0,p1,p2,p3,t) {
  const u=1-t, a=u*u*u, b=3*u*u*t, c=3*u*t*t, d=t*t*t;
  return point(a*p0.x+b*p1.x+c*p2.x+d*p3.x,a*p0.y+b*p1.y+c*p2.y+d*p3.y);
}
function pointLineDistance(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  return length===0?distance(p,a):Math.abs(dx*(a.y-p.y)-(a.x-p.x)*dy)/length;
}
function splitCubic(p0,p1,p2,p3) {
  const p01=lerp(p0,p1,.5),p12=lerp(p1,p2,.5),p23=lerp(p2,p3,.5);
  const p012=lerp(p01,p12,.5),p123=lerp(p12,p23,.5),mid=lerp(p012,p123,.5);
  return [[p0,p01,p012,mid],[mid,p123,p23,p3]];
}
/** Adaptive De Casteljau flattening. Returns ordered points including both endpoints. */
export function flattenCubicBezier(p0,p1,p2,p3,options={}) {
  const config=toleranceOf(options), tolerance=config.linear;
  if (!finite(tolerance)||tolerance<=0) throw new RangeError("A Bezier-lapítás toleranciája pozitív, véges szám legyen.");
  const maxDepth=Math.max(1,Math.min(24,Math.floor(config.maxBezierDepth)));
  const result=[{...p0}];
  const visit=(curve,depth)=>{
    const [a,b,c,d]=curve;
    const flatness=Math.max(pointLineDistance(b,a,d),pointLineDistance(c,a,d));
    if (flatness<=tolerance || depth>=maxDepth) { result.push({...d}); return; }
    const [left,right]=splitCubic(a,b,c,d);
    visit(left,depth+1); visit(right,depth+1);
  };
  visit([p0,p1,p2,p3],0);
  return result;
}
/** Exact axis-aligned bounds of a cubic Bezier, including interior extrema. */
export function cubicBezierBounds(p0,p1,p2,p3) {
  const values=(a,b,c,d)=>{
    const A=-a+3*b-3*c+d, B=2*(a-2*b+c), C=b-a, roots=[];
    if (Math.abs(A)<1e-14) { if (Math.abs(B)>1e-14) roots.push(-C/B); }
    else {
      const disc=B*B-4*A*C;
      if (disc>=0) { const root=Math.sqrt(disc); roots.push((-B+root)/(2*A),(-B-root)/(2*A)); }
    }
    return roots.filter(t=>t>0&&t<1);
  };
  const ts=new Set([0,1,...values(p0.x,p1.x,p2.x,p3.x),...values(p0.y,p1.y,p2.y,p3.y)]);
  return boundsOfPoints([...ts].map(t=>cubicBezierPoint(p0,p1,p2,p3,t)));
}


/** Normalize a polyline without mutating its source. Closed paths do not repeat the first point. */
export function normalizePath(points, {closed=false, tolerance=DEFAULT_GEOMETRY_TOLERANCE.linear}={}) {
  if (!Array.isArray(points)) throw new TypeError("Az útvonal pontjainak tömbnek kell lenniük.");
  if (!finite(tolerance) || tolerance < 0) throw new RangeError("Az útvonal toleranciája nemnegatív, véges szám legyen.");
  const output=[];
  for (const source of points) {
    if (!source || !finite(source.x) || !finite(source.y)) throw new TypeError("Az útvonal csak véges pontokat tartalmazhat.");
    const p={...source};
    for (const handle of ["in","out"]) {
      if (p[handle] && (!finite(p[handle].x) || !finite(p[handle].y))) throw new TypeError("A Bezier fogantyú koordinátái csak végesek lehetnek.");
      if (p[handle]) p[handle]={x:p[handle].x,y:p[handle].y};
    }
    if (!output.length || distance(output[output.length-1],p)>tolerance) output.push(p);
  }
  if (closed && output.length>1 && distance(output[0],output[output.length-1])<=tolerance) output.pop();
  return output;
}

/** Return non-degenerate path segments with stable source indices and lengths. */
export function pathSegments(points, {closed=false, tolerance=DEFAULT_GEOMETRY_TOLERANCE.linear}={}) {
  const path=normalizePath(points,{closed,tolerance}), count=path.length-(closed?0:1), segments=[];
  for(let i=0;i<count;i++){
    const a=path[i],b=path[(i+1)%path.length],length=distance(a,b);
    if(length>tolerance) segments.push({index:i,a:{x:a.x,y:a.y},b:{x:b.x,y:b.y},length});
  }
  return segments;
}

export function polylineLength(points, options={}) {
  return pathSegments(points,options).reduce((sum,segment)=>sum+segment.length,0);
}

/** Locate a distance along a path. Returns point, unit tangent and source segment. */
export function pointAtPathLength(points, requestedLength, {closed=false,tolerance=DEFAULT_GEOMETRY_TOLERANCE.linear}={}) {
  if(!finite(requestedLength)) throw new TypeError("Az útvonal menti távolságnak véges számnak kell lennie.");
  const segments=pathSegments(points,{closed,tolerance});
  if(!segments.length) return null;
  const total=segments.reduce((sum,segment)=>sum+segment.length,0);
  let remaining=Math.max(0,Math.min(total,requestedLength));
  for(let i=0;i<segments.length;i++){
    const segment=segments[i];
    if(remaining<=segment.length || i===segments.length-1){
      const t=Math.max(0,Math.min(1,remaining/segment.length));
      const dx=(segment.b.x-segment.a.x)/segment.length,dy=(segment.b.y-segment.a.y)/segment.length;
      return {point:lerp(segment.a,segment.b,t),tangent:{x:dx,y:dy},segmentIndex:segment.index,distance:requestedLength,totalLength:total};
    }
    remaining-=segment.length;
  }
  return null;
}

export function closestPointOnSegment(p,a,b,options={}) {
  const ab=subtract(b,a),length2=dot(ab,ab),eps=toleranceOf(options).linear;
  if(length2<=eps*eps) return {point:{...a},t:0,distance:distance(p,a)};
  const t=Math.max(0,Math.min(1,dot(subtract(p,a),ab)/length2));
  const nearest=lerp(a,b,t);
  return {point:nearest,t,distance:distance(p,nearest)};
}

/** Even-odd point-in-ring test: returns inside, outside or boundary. */
export function pointInRing(p,ring,options={}) {
  if(!Array.isArray(ring)||ring.length<3) return "outside";
  const eps=toleranceOf(options).linear;
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if(pointOnSegment(p,a,b,{linear:eps})) return "boundary";
    if((a.y>p.y)!==(b.y>p.y)){
      const x=a.x+(p.y-a.y)*(b.x-a.x)/(b.y-a.y);
      if(p.x<x) inside=!inside;
    }
  }
  return inside?"inside":"outside";
}

/** Detect self-crossings in a ring, excluding adjacent edges and the closing pair. */
export function ringSelfIntersections(ring,options={}) {
  if(!Array.isArray(ring)||ring.length<3) return [];
  const hits=[];
  for(let i=0;i<ring.length;i++) for(let j=i+1;j<ring.length;j++){
    if(j===i+1 || (i===0&&j===ring.length-1)) continue;
    const hit=intersectSegments(ring[i],ring[(i+1)%ring.length],ring[j],ring[(j+1)%ring.length],options);
    if(hit.type!=="none") hits.push({segmentA:i,segmentB:j,...hit});
  }
  return hits;
}


/** Inspect a closed polygon before Boolean/offset operations. */
export function prepareBooleanOperand(ring,options={}) {
  const points=normalizePath(ring,{closed:true,tolerance:toleranceOf(options).linear});
  const intersections=ringSelfIntersections(points,options),area=signedArea(points),bounds=boundsOfPoints(points);
  const errors=[];
  if(points.length<3)errors.push("A művelethez legalább három különböző kontúrpont szükséges.");
  if(Math.abs(area)<=toleranceOf(options).linear*toleranceOf(options).linear)errors.push("A kontúr területe nulla vagy numerikusan degenerált.");
  if(intersections.length)errors.push("A kontúr önmetsző vagy átfedő éleket tartalmaz.");
  return {valid:errors.length===0,errors,points,area,orientation:area>0?"counterclockwise":area<0?"clockwise":"degenerate",bounds,intersections};
}

/**
 * Offset a simple ring. Positive distance expands outward, negative distance contracts.
 * Miter joins are limited; bevel and round joins provide bounded corner transitions. Self-intersecting
 * results are returned as invalid and must not be sent to manufacturing.
 */
export function offsetRing(ring,distanceMm,{join="miter",miterLimit=4,tolerance=DEFAULT_GEOMETRY_TOLERANCE.linear}={}) {
  if(!finite(distanceMm)||distanceMm===0)throw new RangeError("Az offset távolságának véges, nem nulla milliméternek kell lennie.");
  if(!["miter","bevel","round"].includes(join))throw new TypeError("Az offset illesztés csak miter, bevel vagy round lehet.");
  if(!finite(miterLimit)||miterLimit<1)throw new RangeError("A miter limit legalább 1 legyen.");
  const source=prepareBooleanOperand(ring,{linear:tolerance});
  if(!source.valid) return {...source,points:[],offsetMm:distanceMm,join};
  const points=source.points,ccw=source.area>0,output=[];
  for(let i=0;i<points.length;i++){
    const previous=points[(i+points.length-1)%points.length],current=points[i],next=points[(i+1)%points.length];
    const e1=subtract(current,previous),e2=subtract(next,current),l1=Math.hypot(e1.x,e1.y),l2=Math.hypot(e2.x,e2.y);
    if(l1<=tolerance||l2<=tolerance)continue;
    const u1=scale(e1,1/l1),u2=scale(e2,1/l2);
    const n1=ccw?point(u1.y,-u1.x):point(-u1.y,u1.x),n2=ccw?point(u2.y,-u2.x):point(-u2.y,u2.x);
    const p1=add(current,scale(n1,distanceMm)),p2=add(current,scale(n2,distanceMm));
    const denominator=cross(u1,u2);
    let intersection=null;
    if(Math.abs(denominator)>tolerance){
      const t=cross(subtract(p2,p1),u2)/denominator;
      intersection=add(p1,scale(u1,t));
    }else{
      const normal=add(n1,n2),length=Math.hypot(normal.x,normal.y);
      if(length>tolerance)intersection=add(current,scale(normal,distanceMm/length));
    }
    const turn=cross(u1,u2),roundOuter=join==="round"&&turn*distanceMm>tolerance;
    const acceptable=intersection&&distance(intersection,current)<=Math.abs(distanceMm)*miterLimit+tolerance;
    if(join==="bevel"&&Math.abs(denominator)>tolerance){
      output.push(p1,p2);
    }else if(roundOuter){
      const startVector=scale(n1,distanceMm),endVector=scale(n2,distanceMm);
      const startAngle=Math.atan2(startVector.y,startVector.x),endAngle=Math.atan2(endVector.y,endVector.x);
      let delta=endAngle-startAngle;
      if(turn>0){while(delta<=0)delta+=Math.PI*2;}else{while(delta>=0)delta-=Math.PI*2;}
      const segments=Math.max(1,Math.ceil(Math.abs(delta)/(Math.PI/12)));
      for(let step=0;step<=segments;step++){
        const angle=startAngle+delta*step/segments;
        output.push(point(current.x+Math.cos(angle)*Math.abs(distanceMm),current.y+Math.sin(angle)*Math.abs(distanceMm)));
      }
    }else if(acceptable)output.push(intersection);
    else output.push(p1,p2);
  }
  const normalized=normalizePath(output,{closed:true,tolerance}),area=signedArea(normalized),intersections=ringSelfIntersections(normalized,{linear:tolerance});
  const errors=[];
  if(normalized.length<3||Math.abs(area)<=tolerance*tolerance)errors.push("Az offset eredménye degenerált vagy összeomlott.");
  if(intersections.length)errors.push("Az offset eredménye önmetsző; tisztítás/Boolean union szükséges.");
  if(distanceMm<0&&normalized.length>=3){
    for(const candidate of normalized){
      if(pointInRing(candidate,source.points,{linear:tolerance})==="outside"){
        errors.push("A befelé irányuló offset kilépett az eredeti kontúrból; az offset összeomlott.");break;
      }
      let clearance=Infinity;
      for(let i=0;i<source.points.length;i++){
        const a=source.points[i],b=source.points[(i+1)%source.points.length];
        clearance=Math.min(clearance,closestPointOnSegment(candidate,a,b,{linear:tolerance}).distance);
      }
      if(clearance+ tolerance<Math.abs(distanceMm)){
        errors.push("A befelé irányuló offset nem tartja a kért távolságot; az offset összeomlott.");break;
      }
    }
  }
  return {valid:errors.length===0,errors,points:normalized,area,orientation:area>0?"counterclockwise":"clockwise",bounds:boundsOfPoints(normalized),intersections,offsetMm:distanceMm,join};
}

/** Closed cubic Bézier outline of a rounded rectangle; coincident nodes are merged. */
export function roundedRectBezierPoints(x,y,w,h,rx,ry=rx){
  const k=.5522847498307936,cx=k*rx,cy=k*ry,r=x+w,b=y+h;
  const nodes=[
    {x:x+rx,y,in:{x:x+rx-cx,y}},{x:r-rx,y,out:{x:r-rx+cx,y}},
    {x:r,y:y+ry,in:{x:r,y:y+ry-cy}},{x:r,y:b-ry,out:{x:r,y:b-ry+cy}},
    {x:r-rx,y:b,in:{x:r-rx+cx,y:b}},{x:x+rx,y:b,out:{x:x+rx-cx,y:b}},
    {x,y:b-ry,in:{x,y:b-ry+cy}},{x,y:y+ry,out:{x,y:y+ry-cy}}
  ];
  const result=[];
  for(let i=0;i<nodes.length;i+=2){
    const start=nodes[i],end=nodes[i+1];
    if(Math.hypot(end.x-start.x,end.y-start.y)<1e-9)result.push({...start,out:end.out});
    else result.push(start,end);
  }
  return result;
}
