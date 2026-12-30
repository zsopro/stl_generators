/**
 * M07 – shared fill rules and pattern normalization.
 * Pure module: used by the editor renderer, the SVG exporter, the Canvas 2D
 * adapter, the SVG importer and the project loader, so a fill looks the same everywhere.
 */
export const PATTERN_ATTRIBUTES=Object.freeze(["x","y","width","height","patternUnits","patternContentUnits","patternTransform","viewBox","preserveAspectRatio"]);
export const PATTERN_NODE_TAGS=Object.freeze(["g","rect","circle","ellipse","line","path","polygon","polyline"]);
export const PATTERN_GEOMETRY_ATTRIBUTES=Object.freeze(["x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","points","d","transform"]);
export const PATTERN_STYLE_ATTRIBUTES=Object.freeze(["fill","stroke","stroke-width","stroke-linecap","stroke-linejoin","fill-rule","opacity","fill-opacity","stroke-opacity"]);
const NODE_ATTRIBUTES=[...PATTERN_GEOMETRY_ATTRIBUTES,...PATTERN_STYLE_ATTRIBUTES];
const UNITS=["objectBoundingBox","userSpaceOnUse"];
const OPEN_BY_DEFAULT=new Set(["polyline","freehand","bezier"]);
const MAX_NODES=2000,MAX_DEPTH=16;

/** Lines never have an area; curves and polylines only have one when closed. */
export function hasFillArea(object){
  if(object.type==="line")return false;
  return !OPEN_BY_DEFAULT.has(object.type)||object.closed===true;
}
/** SVG fill value of an object, including references to its own paint definitions. */
export function objectFillPaint(object){
  if(object.fillPattern)return "url(#pattern-"+object.id+")";
  if(object.fillGradient)return "url(#gradient-"+object.id+")";
  if(object.type==="text")return object.fill==="none"?object.stroke:object.fill;
  return hasFillArea(object)?object.fill:"none";
}
function pickAttributes(source,allowed){
  const result={};
  for(const key of allowed){
    const raw=source?.[key],limit=key==="d"||key==="points"?100000:256;
    if(typeof raw==="string"&&raw.length<=limit&&!/[<>]|url\s*\(/i.test(raw))result[key]=raw;
  }
  return result;
}
/** Keeps only the supported, self-contained pattern subset of untrusted project data. */
export function normalizePattern(value){
  if(!value||typeof value!=="object")return null;
  const attributes=pickAttributes(value.attributes,PATTERN_ATTRIBUTES);
  if(!attributes.width||!attributes.height||!UNITS.includes(attributes.patternUnits)||!UNITS.includes(attributes.patternContentUnits))return null;
  let count=0;
  const visit=(nodes,depth)=>{
    const result=[];
    if(!Array.isArray(nodes)||depth>MAX_DEPTH)return result;
    for(const node of nodes){
      if(!PATTERN_NODE_TAGS.includes(node?.tag))continue;
      if(++count>MAX_NODES)break;
      result.push({tag:node.tag,attributes:pickAttributes(node.attributes,NODE_ATTRIBUTES),children:node.tag==="g"?visit(node.children,depth+1):[]});
    }
    return result;
  };
  const children=visit(value.children,0);
  return children.length?{attributes,children}:null;
}
