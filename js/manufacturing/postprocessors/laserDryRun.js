/** Builds a laser-off motion test from an already generated GRBL/Marlin laser program.
 * "path" repeats the program's motion, "frame" traces its bounding rectangle.
 * No M3/M4 and no S word is ever emitted. This does not replace a hardware interlock.
 */
import {cleanGcodeComment,formatGcodeNumber as fmt,gcodeFilename,parseGcodeWords,programEndCommands} from "./gcodeShared.js";
export const LASER_DRY_RUN_MODES=Object.freeze(["frame","path"]);
function readMoves(content){
 const moves=[];
 for(const line of String(content??"").split(/\r?\n/)){
  const match=/^G([01])\s/i.exec(line.trim());if(!match)continue;
  const words=parseGcodeWords(line);
  if(!Number.isFinite(words.X)||!Number.isFinite(words.Y))throw new Error("Dry run requires explicit X and Y on every motion command.");
  moves.push({rapid:match[1]==="0",x:words.X,y:words.Y,f:words.F});
 }
 return moves;
}
/** Raster rows contain one move per pixel; without power changes a straight axis-aligned run is one move. */
function mergeStraightMoves(moves){
 const out=[];
 for(const move of moves){
  const b=out.at(-1),a=out.at(-2);
  if(a&&!move.rapid&&!b.rapid&&b.f===move.f&&((a.x===b.x&&b.x===move.x&&(b.y-a.y)*(move.y-b.y)>0)||(a.y===b.y&&b.y===move.y&&(b.x-a.x)*(move.x-b.x)>0)))out[out.length-1]=move;
  else out.push(move);
 }
 return out;
}
export function createLaserDryRun({content,machineProfile,mode="frame",programName="laser-job"}={}){
 if(!LASER_DRY_RUN_MODES.includes(mode))throw new TypeError("Dry-run mode must be frame or path.");
 const moves=readMoves(content),linear=moves.filter(move=>!move.rapid);
 if(!linear.length)throw new Error("Dry run requires a program with at least one working move.");
 const postprocessor=machineProfile?.postprocessor?.id||"grbl-laser-v1";
 const working=moves.slice(0,moves.lastIndexOf(linear.at(-1))+1),xs=working.map(m=>m.x),ys=working.map(m=>m.y);
 const bounds={minX:Math.min(...minMax(xs)),minY:Math.min(...minMax(ys)),maxX:Math.max(...minMax(xs)),maxY:Math.max(...minMax(ys))};
 const lines=["; "+cleanGcodeComment(programName)+" / DRY RUN "+mode,"; Laser stays off: this file contains no M3, M4 or S word.","; Keep the laser supply disabled and the emergency stop within reach.","G21","G90","G17","G94","M5"];
 if(mode==="frame"){
  const feed=linear.reduce((low,move)=>Math.min(low,move.f),Infinity),{minX,minY,maxX,maxY}=bounds;
  lines.push("G0 X"+fmt(minX)+" Y"+fmt(minY));
  for(const [x,y] of [[maxX,minY],[maxX,maxY],[minX,maxY],[minX,minY]])lines.push("G1 X"+fmt(x)+" Y"+fmt(y)+" F"+fmt(feed));
 }else for(const move of mergeStraightMoves(working))lines.push(move.rapid?"G0 X"+fmt(move.x)+" Y"+fmt(move.y):"G1 X"+fmt(move.x)+" Y"+fmt(move.y)+" F"+fmt(move.f));
 lines.push(...programEndCommands(postprocessor));
 return Object.freeze({content:lines.join("\n")+"\n",filename:gcodeFilename(programName,".dryrun-"+mode),metadata:Object.freeze({postprocessor,dryRun:true,dryRunMode:mode,bounds:Object.freeze(bounds),units:"mm",absoluteCoordinates:true,laserOffAtEnd:true})});
}
function minMax(values){let min=Infinity,max=-Infinity;for(const v of values){if(v<min)min=v;if(v>max)max=v;}return[min,max];}
