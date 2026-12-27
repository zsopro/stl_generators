/** Marlin laser postprocessor (M3/M5 firmware profile).
 * This emits a file only; it does not connect to or control a printer.
 * The machine profile must explicitly declare this adapter and its S range.
 */
const finite=n=>Number.isFinite(Number(n));
const clean=value=>String(value??"").replace(/[\r\n;()]/g," ").replace(/[^\x20-\x7E]/g," ").trim().slice(0,120);
const fmt=value=>{if(!finite(value))throw new TypeError("Non-finite Marlin G-code coordinate or setting.");return Number(Number(value).toFixed(4)).toString();};
export function postprocessMarlinLaser({job,document,toolpaths,machineProfile,sMax,programName=job?.name||job?.id||"laser-job"}={}){
 if(job?.process!=="laser")throw new TypeError("Marlin laser adapter accepts laser jobs only.");
 if(machineProfile?.type!=="laser"||machineProfile?.postprocessor?.id!=="marlin-laser-v1")throw new TypeError("An explicit Marlin laser machine profile is required.");
 if(!Number.isInteger(sMax)||sMax<1||sMax>1000000)throw new RangeError("An explicit Marlin S maximum in [1, 1000000] is required.");
 if(machineProfile.postprocessor.sMax!==sMax)throw new Error("Marlin S maximum does not match the selected machine profile.");
 if(!Array.isArray(document?.objects)||!Array.isArray(toolpaths?.paths)||!toolpaths.paths.length)throw new TypeError("A non-empty vector toolpath is required.");
 if(toolpaths.rasters?.length)throw new Error("Marlin vector adapter does not emit raster payloads.");
 const objects=new Map(document.objects.map(item=>[item.id,item])),operations=new Map();
 for(const op of job.operations||[])for(const id of op.objectIds||[])operations.set(id,{...(objects.get(id)?.operation||{}),...(op.settings||{})});
 const errors=[];
 for(const path of toolpaths.paths){
  const object=objects.get(path.objectId),op=operations.get(path.objectId);
  if(!object||!op)errors.push("Missing source object or operation for "+path.objectId+".");
  if(!Array.isArray(path.points)||path.points.length<2||!path.points.every(p=>finite(p.x)&&finite(p.y)))errors.push("Invalid XY toolpath for "+path.objectId+".");
  if(!Number.isInteger(path.pass)||path.pass<1||path.pass>Math.min(op?.passes||1,machineProfile.maxPasses))errors.push("Pass count exceeds the Marlin profile.");
  if(op){
   if(op.mode&&path.mode!==op.mode)errors.push("Toolpath mode does not match the operation.");
   if(!finite(op.speed)||op.speed<1||op.speed>machineProfile.maxSpeedMmPerMin)errors.push("Feed rate exceeds the Marlin profile.");
   if(!finite(op.power)||op.power<0||op.power>machineProfile.maxPowerPercent)errors.push("Laser power exceeds the Marlin profile.");
  }
  for(const p of path.points||[])if(finite(p.x)&&finite(p.y)&&(p.x<0||p.y<0||p.x>machineProfile.workAreaMm.width||p.y>machineProfile.workAreaMm.height))errors.push("Toolpath exceeds the Marlin work area.");
 }
 if(errors.length)throw new Error("Marlin laser export blocked: "+[...new Set(errors)].join(" "));
 const lines=["; "+clean(programName),"; Marlin laser adapter; verify firmware M3/M5 support before use.","; File generation only: no machine connection or safety interlock.","G21","G90","G17","G94","M5"];
 for(const path of toolpaths.paths){
  const op=operations.get(path.objectId),points=path.points,power=Math.round(Number(op.power)/100*sMax);
  lines.push("; "+clean(objects.get(path.objectId)?.name||path.objectId)+" / "+clean(path.mode)+" / pass "+path.pass,"M5","G0 X"+fmt(points[0].x)+" Y"+fmt(points[0].y));
  if(power>0){lines.push("M3 S"+power);for(const p of points.slice(1))lines.push("G1 X"+fmt(p.x)+" Y"+fmt(p.y)+" F"+fmt(op.speed));lines.push("M5");}
  else for(const p of points.slice(1))lines.push("G1 X"+fmt(p.x)+" Y"+fmt(p.y)+" F"+fmt(op.speed));
 }
 lines.push("M5","G0 X0 Y0","M30");
 return Object.freeze({content:lines.join("\n")+"\n",filename:(clean(programName).replace(/[^a-z0-9_-]+/gi,"-")||"laser-job")+".gcode",metadata:Object.freeze({postprocessor:"marlin-laser-v1",sMax,units:"mm",absoluteCoordinates:true,pathCount:toolpaths.paths.length,rasterCount:0,laserOffAtEnd:true})});
}
