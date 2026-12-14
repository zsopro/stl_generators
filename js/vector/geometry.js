/**
 * M07.3 Geometry Core — pure, DOM-independent 2D geometry primitives.
 * Coordinates are millimetres. Tolerances are explicit and caller-overridable.
 */
export const DEFAULT_GEOMETRY_TOLERANCE = Object.freeze({
  linear: 1e-7,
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
  const length2=dot(ab,ab);
  if (length2<=eps*eps) return distance(p,a)<=eps;
  const t=dot(ap,ab)/length2;
  if (t < -eps || t > 1+eps) return false;
  return Math.abs(cross(ab,ap)) <= eps*Math.max(1,Math.sqrt(length2));
}
/** Returns none, point, or overlap. Collinear overlap includes its endpoints. */
export function intersectSegments(a,b,c,d,options={}) {
  const eps=toleranceOf(options).linear, r=subtract(b,a), s=subtract(d,c);
  const denominator=cross(r,s), qmp=subtract(c,a), qxr=cross(qmp,r);
  if (Math.abs(denominator)<=eps) {
    if (Math.abs(qxr)>eps) return {type:"none"};
    const rr=dot(r,r);
    if (rr<=eps*eps) return distance(a,c)<=eps ? {type:"point",point:{...a},t:0,u:0} : {type:"none"};
    let t0=dot(qmp,r)/rr, t1=t0+dot(s,r)/rr;
    const lo=Math.max(0,Math.min(t0,t1)), hi=Math.min(1,Math.max(t0,t1));
    if (hi < lo-eps) return {type:"none"};
    if (Math.abs(hi-lo)<=eps) return {type:"point",point:lerp(a,b,(lo+hi)/2),t:(lo+hi)/2};
    return {type:"overlap",from:lerp(a,b,lo),to:lerp(a,b,hi),tRange:[lo,hi]};
  }
  const t=cross(qmp,s)/denominator, u=cross(qmp,r)/denominator;
  if (t < -eps || t > 1+eps || u < -eps || u > 1+eps) return {type:"none"};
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
