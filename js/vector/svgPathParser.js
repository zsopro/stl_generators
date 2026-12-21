/**
 * M07.7 – DOM-independent SVG path-data parser.
 * Supports all SVG 1.1 path commands (M/L/H/V/C/S/Q/T/A/Z), absolute and relative.
 * Quadratic and elliptical arc commands are converted to cubic Bezier handles.
 */
import { normalizePath } from "./geometry.js";
const TOKEN = /[a-zA-Z]|[-+]?(?:\\d*\\.\\d+|\\d+\\.?\\d*)(?:[eE][-+]?\\d+)?/g;
const SEPARATORS = /^[\\s,]*$/;
function tokenizePathData(source) {
  const text=String(source??""),tokens=[];let last=0,match;
  TOKEN.lastIndex=0;
  while((match=TOKEN.exec(text))){
    if(!SEPARATORS.test(text.slice(last,match.index)))throw new SyntaxError("Az SVG path nem támogatott vagy hibás karaktert tartalmaz.");
    tokens.push(match[0]);last=TOKEN.lastIndex;
  }
  if(!SEPARATORS.test(text.slice(last)))throw new SyntaxError("Az SVG path végén hibás adat található.");
  return tokens;
}
const isCommand=token=>/^[a-zA-Z]$/.test(token);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function vectorAngle(ux,uy,vx,vy){
  const dot=ux*vx+uy*vy,det=ux*vy-uy*vx;
  return Math.atan2(det,dot);
}
/** SVG 1.1 endpoint-parameterized elliptical arc to <=90° cubic segments. */
function arcToCubics(from,rxInput,ryInput,rotation,largeArc,sweep,to){
  let rx=Math.abs(rxInput),ry=Math.abs(ryInput);
  if(from.x===to.x&&from.y===to.y)return [];
  if(rx===0||ry===0)return [{line:true,end:{...to}}];
  const phi=rotation*Math.PI/180,cos=Math.cos(phi),sin=Math.sin(phi);
  const dx=(from.x-to.x)/2,dy=(from.y-to.y)/2;
  const xp=cos*dx+sin*dy,yp=-sin*dx+cos*dy;
  const lambda=xp*xp/(rx*rx)+yp*yp/(ry*ry);
  if(lambda>1){const scale=Math.sqrt(lambda);rx*=scale;ry*=scale;}
  const numerator=Math.max(0,rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp);
  const denominator=rx*rx*yp*yp+ry*ry*xp*xp;
  const factor=(largeArc===sweep?-1:1)*Math.sqrt(denominator?numerator/denominator:0);
  const cxp=factor*(rx*yp/ry),cyp=factor*(-ry*xp/rx);
  const cx=cos*cxp-sin*cyp+(from.x+to.x)/2;
  const cy=sin*cxp+cos*cyp+(from.y+to.y)/2;
  const ux=(xp-cxp)/rx,uy=(yp-cyp)/ry,vx=(-xp-cxp)/rx,vy=(-yp-cyp)/ry;
  let startAngle=vectorAngle(1,0,ux,uy),delta=vectorAngle(ux,uy,vx,vy);
  if(!sweep&&delta>0)delta-=2*Math.PI;
  if(sweep&&delta<0)delta+=2*Math.PI;
  const count=Math.max(1,Math.ceil(Math.abs(delta)/(Math.PI/2))),step=delta/count,segments=[];
  const point=angle=>({x:cx+rx*cos*Math.cos(angle)-ry*sin*Math.sin(angle),y:cy+rx*sin*Math.cos(angle)+ry*cos*Math.sin(angle)});
  const derivative=angle=>({x:-rx*cos*Math.sin(angle)-ry*sin*Math.cos(angle),y:-rx*sin*Math.sin(angle)+ry*cos*Math.cos(angle)});
  for(let i=0;i<count;i++){
    const a=startAngle+i*step,b=a+step,alpha=4/3*Math.tan((b-a)/4);
    const p0=i===0?{...from}:point(a),p3=i===count-1?{...to}:point(b);
    const d0=derivative(a),d1=derivative(b);
    segments.push({startControl:{x:p0.x+alpha*d0.x,y:p0.y+alpha*d0.y},endControl:{x:p3.x-alpha*d1.x,y:p3.y-alpha*d1.y},end:p3});
  }
  return segments;
}
export function parseSvgPathData(source,{tolerance=1e-8}={}) {
  const tokens=tokenizePathData(source),paths=[];
  let index=0,command=null,current={x:0,y:0},start=null,active=null,lastCubicControl=null,lastQuadraticControl=null;
  const read=count=>{
    const values=[];
    for(let n=0;n<count;n++){const token=tokens[index++];if(token===undefined||isCommand(token))throw new SyntaxError("Hiányos SVG path parancs.");const value=Number(token);if(!Number.isFinite(value))throw new SyntaxError("Az SVG path csak véges számokat tartalmazhat.");values.push(value);}
    return values;
  };
  const absolute=(x,y,relative)=>relative?{x:current.x+x,y:current.y+y}:{x,y};
  const append=(point,incoming=null)=>{
    if(!active)throw new SyntaxError("Az SVG path rajzoló parancs előtt nem tartalmaz kezdőpontot.");
    const node={x:point.x,y:point.y};if(incoming)node.in={x:incoming.x,y:incoming.y};active.points.push(node);current={...point};
  };
  const finish=()=>{
    if(!active)return;
    const points=active.points.map(point=>{const copy={x:point.x,y:point.y};if(point.in)copy.in={...point.in};if(point.out)copy.out={...point.out};return copy;});
    if(active.closed&&points.length>1){
      const first=points[0],last=points.at(-1);
      if(Math.hypot(first.x-last.x,first.y-last.y)<=tolerance){
        points.pop();if(last.in)first.in={...last.in};if(last.out)first.out={...last.out};
      }
    }
    const normalized=normalizePath(points,{closed:active.closed,tolerance});
    if(normalized.length)paths.push({...active,points:normalized});
    active=null;
  };
  while(index<tokens.length){
    if(isCommand(tokens[index]))command=tokens[index++];
    else if(!command)throw new SyntaxError("Az SVG path első parancsa nem rajzoló parancs.");
    const upper=command.toUpperCase(),relative=command!==upper;
    if(upper==="Z"){
      if(!active||!start)throw new SyntaxError("Az SVG path Z parancsához zárt útvonal szükséges.");
      active.closed=true;current={...start};lastCubicControl=null;lastQuadraticControl=null;command=null;continue;
    }
    if(upper==="M"){
      const [x,y]=read(2),point=absolute(x,y,relative);finish();
      active={points:[point],closed:false};current={...point};start={...point};lastCubicControl=null;lastQuadraticControl=null;command=relative?"l":"L";continue;
    }
    if(!active)throw new SyntaxError("Az SVG path M/m kezdőponttal induljon.");
    if(upper==="L"){const [x,y]=read(2);append(absolute(x,y,relative));lastCubicControl=null;lastQuadraticControl=null;}
    else if(upper==="H"){const [x]=read(1);append({x:relative?current.x+x:x,y:current.y});lastCubicControl=null;lastQuadraticControl=null;}
    else if(upper==="V"){const [y]=read(1);append({x:current.x,y:relative?current.y+y:y});lastCubicControl=null;lastQuadraticControl=null;}
    else if(upper==="C"||upper==="S"){
      let c1,c2,end;
      if(upper==="C"){const [x1,y1,x2,y2,x,y]=read(6);c1=absolute(x1,y1,relative);c2=absolute(x2,y2,relative);end=absolute(x,y,relative);}
      else{const [x2,y2,x,y]=read(4);c1=lastCubicControl?{x:2*current.x-lastCubicControl.x,y:2*current.y-lastCubicControl.y}:{...current};c2=absolute(x2,y2,relative);end=absolute(x,y,relative);}
      active.points.at(-1).out={...c1};append(end,c2);lastCubicControl={...c2};lastQuadraticControl=null;
    }else if(upper==="Q"||upper==="T"){
      let control,end;
      if(upper==="Q"){const [qx,qy,x,y]=read(4);control=absolute(qx,qy,relative);end=absolute(x,y,relative);}
      else{const [x,y]=read(2);control=lastQuadraticControl?{x:2*current.x-lastQuadraticControl.x,y:2*current.y-lastQuadraticControl.y}:{...current};end=absolute(x,y,relative);}
      const origin={...current},c1={x:origin.x+(control.x-origin.x)*2/3,y:origin.y+(control.y-origin.y)*2/3},c2={x:end.x+(control.x-end.x)*2/3,y:end.y+(control.y-end.y)*2/3};
      active.points.at(-1).out=c1;append(end,c2);lastQuadraticControl={...control};lastCubicControl=null;
    }else if(upper==="A"){
      const [rx,ry,rotation,largeFlag,sweepFlag,x,y]=read(7);
      if(![0,1].includes(largeFlag)||![0,1].includes(sweepFlag))throw new SyntaxError("Az SVG ív nagyív- és irányjelzője csak 0 vagy 1 lehet.");
      const end=absolute(x,y,relative),segments=arcToCubics(current,rx,ry,rotation,largeFlag,sweepFlag,end);
      for(const segment of segments){
        if(segment.line)append(segment.end);
        else{active.points.at(-1).out=segment.startControl;append(segment.end,segment.endControl);}
      }
      lastCubicControl=null;lastQuadraticControl=null;
    }else throw new SyntaxError("Nem támogatott SVG path parancs: "+command);
  }
  finish();return paths;
}
