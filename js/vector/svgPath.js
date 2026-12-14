/**
 * M07.4 – pure SVG path serialization helpers.
 * This module has no DOM dependency and can be used by browser, worker and Node adapters.
 */
const finite=value=>Number.isFinite(value);
function number(value,precision){
  if(!finite(value)) throw new TypeError("SVG koordinátához véges szám szükséges.");
  const rounded=Number(value.toFixed(precision));
  return Object.is(rounded,-0)?"0":String(rounded);
}
export function svgPathData(points,{closed=false,precision=6}={}){
  if(!Array.isArray(points)||!points.length)return "";
  if(!Number.isInteger(precision)||precision<0||precision>12)throw new RangeError("Az SVG pontosság 0 és 12 közötti egész szám legyen.");
  for(const p of points)if(!p||!finite(p.x)||!finite(p.y))throw new TypeError("Az SVG útvonal csak véges pontokat tartalmazhat.");
  const pair=p=>number(p.x,precision)+" "+number(p.y,precision);
  let d="M "+pair(points[0]);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(a.out||b.in){const c1=a.out||a,c2=b.in||b;d+=" C "+pair(c1)+", "+pair(c2)+", "+pair(b);}
    else d+=" L "+pair(b);
  }
  if(closed&&points.length>2){
    const a=points.at(-1),b=points[0];
    if(a.out||b.in){const c1=a.out||a,c2=b.in||b;d+=" C "+pair(c1)+", "+pair(c2)+", "+pair(b);}
    d+=" Z";
  }
  return d;
}
export function compoundPathData(rings,{precision=6}={}){
  if(!Array.isArray(rings))throw new TypeError("A compound path gyűrűinek tömbnek kell lenniük.");
  return rings.map(ring=>svgPathData(ring?.points||[],{closed:true,precision})).filter(Boolean).join(" ");
}
export function svgPathAttributes(points,{closed=false,fillRule="nonzero",precision=6}={}){
  if(!["nonzero","evenodd"].includes(fillRule))throw new TypeError("Ismeretlen SVG kitöltési szabály.");
  return {d:svgPathData(points,{closed,precision}),"fill-rule":fillRule};
}
