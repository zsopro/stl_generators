/** Shared G-code primitives for every laser postprocessor, the read-back validator and the dry-run builder. */
const EPSILON_MM=1e-6;
export const isFiniteNumber=n=>Number.isFinite(Number(n));
export const cleanGcodeComment=value=>String(value??"").replace(/[\r\n;()]/g," ").replace(/[^\x20-\x7E]/g," ").trim().slice(0,120);
export const formatGcodeNumber=value=>{if(!isFiniteNumber(value))throw new TypeError("G-code coordinate or setting is not finite.");return Number(Number(value).toFixed(4)).toString();};
export const gcodeFilename=(programName,suffix="")=>(cleanGcodeComment(programName).replace(/[^a-z0-9_-]+/gi,"-")||"laser-job")+suffix+".gcode";
export const parseGcodeWords=raw=>Object.fromEntries([...String(raw).matchAll(/([XYZFS])\s*(-?(?:\d+\.?\d*|\.\d+))/gi)].map(m=>[m[1].toUpperCase(),Number(m[2])]));
/** Toolpaths flag closed contours with closed:true and do not repeat the first point; motion must return to it. */
export function motionPoints(path){
 const points=path.points,first=points[0],last=points.at(-1);
 return path.closed===true&&Math.hypot(last.x-first.x,last.y-first.y)>EPSILON_MM?[...points,{x:first.x,y:first.y}]:points;
}
/** In Marlin M30 deletes an SD file, so only GRBL programs may end with it. */
export const programEndCommands=postprocessorId=>postprocessorId==="marlin-laser-v1"?["M5","G0 X0 Y0"]:["M5","G0 X0 Y0","M30"];
