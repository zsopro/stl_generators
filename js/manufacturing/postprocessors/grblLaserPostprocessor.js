/** GRBL laser postprocessor. Emits controller-neutral XY G-code only after explicit S-range configuration.
 * The caller must complete the manufacturing preflight and operator safety confirmations first.
 */
const finite=n=>Number.isFinite(Number(n));
const clean=value=>String(value??"").replace(/[\r\n;()]/g," ").replace(/[^\x20-\x7E]/g," ").trim().slice(0,120);
const fmt=value=>{if(!finite(value))throw new TypeError("G-code coordinate or setting is not finite.");return Number(Number(value).toFixed(4)).toString();};
function validateInputs({job,document,toolpaths,machineProfile,sMax}){
 if(job?.process!=="laser")throw new TypeError("GRBL postprocessor accepts laser jobs only.");
 if(!Number.isInteger(sMax)||sMax<1||sMax>1000000)throw new RangeError("An explicit GRBL S maximum in [1, 1000000] is required; controller defaults are never guessed.");
 if(machineProfile?.postprocessor?.id&&machineProfile.postprocessor.id!=="grbl-laser-v1")throw new TypeError("The selected machine profile is not configured for GRBL.");
 if(machineProfile?.postprocessor?.id==="grbl-laser-v1"&&machineProfile.postprocessor.sMax!==sMax)throw new Error("GRBL S maximum does not match the selected machine profile.");
 if((toolpaths?.rasters||[]).length&&machineProfile?.postprocessor?.dynamicLaserMode!==true)throw new Error("GRBL raster export requires explicit dynamicLaserMode:true in the machine profile (verify firmware laser mode).");
 if(machineProfile?.type!=="laser")throw new TypeError("A normalized laser machine profile is required.");
 if(!Array.isArray(document?.objects)||!Array.isArray(toolpaths?.paths)||!Array.isArray(toolpaths?.rasters||[]))throw new TypeError("Vector document and generated toolpaths are required.");
 if(!toolpaths.paths.length&&!toolpaths.rasters?.length)throw new Error("GRBL postprocessor refuses an empty toolpath program.");
 const objects=new Map(document.objects.map(item=>[item.id,item]));
 const operations=new Map();
 for(const op of job.operations||[])for(const id of op.objectIds||[])operations.set(id,op.settings||{});
 const errors=[];
 for(const path of toolpaths.paths){
  const object=objects.get(path.objectId),operation={...(object?.operation||{}),...(operations.get(path.objectId)||{})};
  if(!operation||!object)errors.push("Missing job operation or source object for "+path.objectId+".");
  if(!Array.isArray(path.points)||path.points.length<2||!path.points.every(p=>finite(p.x)&&finite(p.y)))errors.push("Invalid XY points for "+path.objectId+".");
  if(!Number.isInteger(path.pass)||path.pass<1)errors.push("Invalid pass index for "+path.objectId+".");
  if(operation){
   if(operation.mode&&path.mode!==operation.mode&&!(operation.mode==="line"&&path.mode==="image"))errors.push("Toolpath mode does not match the operation for "+path.objectId+".");
   if(!finite(operation.speed)||operation.speed<1||operation.speed>machineProfile.maxSpeedMmPerMin)errors.push("Speed exceeds the machine profile for "+path.objectId+".");
   if(!finite(operation.power)||operation.power<0||operation.power>machineProfile.maxPowerPercent)errors.push("Power exceeds the machine profile for "+path.objectId+".");
   if(path.pass>Math.min(operation.passes||1,machineProfile.maxPasses))errors.push("Pass count exceeds the machine profile for "+path.objectId+".");
  }
  for(const p of path.points||[])if(finite(p.x)&&finite(p.y)&&(p.x<0||p.y<0||p.x>machineProfile.workAreaMm.width||p.y>machineProfile.workAreaMm.height))errors.push("Toolpath exceeds the machine work area.");
 }
 for(const raster of toolpaths.rasters||[]){
  const object=objects.get(raster.objectId),operation={...(object?.operation||{}),...(operations.get(raster.objectId)||{})};
  const width=Number(raster.width),height=Number(raster.height),pixels=raster.pixels??raster.data;
  if(!object)errors.push("Missing source object for raster "+raster.objectId+".");
  if(operation.mode!=="image"&&!(operation.mode==="line"&&["image","text"].includes(raster.sourceType)))errors.push("Raster toolpath requires image operation mode or a rasterized image/text source for "+raster.objectId+".");
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>200000)errors.push("Invalid raster pixel dimensions for "+raster.objectId+".");
  const pixelsTyped=pixels instanceof Uint8Array||pixels instanceof Uint8ClampedArray,pixelsArray=Array.isArray(pixels)&&pixels.every(value=>Number.isInteger(value)&&value>=0&&value<=255);
  if((!pixelsTyped&&!pixelsArray)||(pixels.length!==width*height&&pixels.length!==width*height*4))errors.push("Raster pixels must contain 8-bit grayscale or RGBA channels with matching dimensions.");
  const x=Number(raster.x),y=Number(raster.y),w=Number(raster.w),h=Number(raster.h),speed=Number(raster.speed??operation.speed),power=Number(raster.power??operation.power);
  if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)errors.push("Raster physical bounds must be finite and positive.");
  if(!Number.isFinite(speed)||speed<1||speed>machineProfile.maxSpeedMmPerMin)errors.push("Raster speed exceeds the machine profile.");
  if(!Number.isFinite(power)||power<0||power>machineProfile.maxPowerPercent)errors.push("Raster power exceeds the machine profile.");
  const passes=Number(raster.passes??operation.passes??1);if(!Number.isInteger(passes)||passes<1||passes>machineProfile.maxPasses)errors.push("Raster pass count exceeds the machine profile.");
  if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(w)&&Number.isFinite(h)&&(x<0||y<0||x+w>machineProfile.workAreaMm.width||y+h>machineProfile.workAreaMm.height))errors.push("Raster exceeds the machine work area.");
  if(!["both","horizontal","vertical"].includes(raster.direction??operation.direction??"both"))errors.push("Raster scan direction is unsupported.");
 }
 if(errors.length)throw new Error("GRBL postprocessor blocked: "+[...new Set(errors)].join(" "));
}
export function postprocessGrblLaser({job,document,toolpaths,machineProfile,sMax,programName=job?.name||job?.id||"laser-job"}={}){
 validateInputs({job,document,toolpaths,machineProfile,sMax});
 const objects=new Map(document.objects.map(item=>[item.id,item]));
 const operations=new Map();for(const op of job.operations||[])for(const id of op.objectIds||[])operations.set(id,{...(objects.get(id)?.operation||{}),...(op.settings||{})});
 const lines=["; "+clean(programName),"; Generated by stl_generators GRBL adapter","; Verify machine origin, focus, air assist and enclosure before running.","G21","G90","G17","G94","M5"];
 const rasterObjectIds=new Set((toolpaths.rasters||[]).map(raster=>raster.objectId));
 const vectorPaths=toolpaths.paths.filter(path=>!(path.mode==="image"&&rasterObjectIds.has(path.objectId)));
 for(const path of vectorPaths){
  const op=operations.get(path.objectId),points=path.points;
  const power=Math.round(Number(op.power)/100*sMax),feed=Number(op.speed);
  lines.push("; "+clean(objects.get(path.objectId)?.name||path.objectId)+" · "+clean(path.mode)+" · pass "+path.pass);
  lines.push("M5");
  lines.push("G0 X"+fmt(points[0].x)+" Y"+fmt(points[0].y));
  if(power<=0){for(const p of points.slice(1))lines.push("G1 X"+fmt(p.x)+" Y"+fmt(p.y)+" F"+fmt(feed));}
  else{
   lines.push("M3 S"+power);
   for(const p of points.slice(1))lines.push("G1 X"+fmt(p.x)+" Y"+fmt(p.y)+" F"+fmt(feed));
   lines.push("M5");
  }
 }
 let rasterScanLines=0;
 for(const raster of toolpaths.rasters||[]){
  const object=objects.get(raster.objectId),op=operations.get(raster.objectId);
  const width=Number(raster.width),height=Number(raster.height),pixels=raster.pixels??raster.data;
  const x=Number(raster.x),y=Number(raster.y),w=Number(raster.w),h=Number(raster.h);
  const speed=Number(raster.speed??op.speed),power=Number(raster.power??op.power);
  const direction=raster.direction??op.direction??"both",passes=Number(raster.passes??op.passes??1);
  const rgba=pixels.length===width*height*4,vertical=direction==="vertical";
  const scanCount=vertical?width:height,scanLength=vertical?height:width;
  const pixelStep=vertical?h/height:w/width,crossStep=vertical?w/width:h/height;
  const sample=(column,row)=>{
   const index=(row*width+column)*(rgba?4:1);
   if(!rgba)return Number(pixels[index]);
   const alpha=Number(pixels[index+3])/255;
   if(alpha<=0)return 255;
   return (0.2126*Number(pixels[index])+0.7152*Number(pixels[index+1])+0.0722*Number(pixels[index+2]))*alpha+255*(1-alpha);
  };
  const pixelPower=(column,row)=>Math.round(power/100*sMax*(255-Math.max(0,Math.min(255,sample(column,row))))/255);
  for(let pass=1;pass<=passes;pass++)for(let scan=0;scan<scanCount;scan++){
   const reverse=direction==="both"&&scan%2===1,scanIndex=reverse?scanCount-1-scan:scan;
   const fixed=vertical?x+(scanIndex+.5)*crossStep:y+(scanIndex+.5)*crossStep;
   const start=vertical?(reverse?y+h:y):(reverse?x+w:x);
   lines.push("; Raster "+clean(object?.name||raster.objectId)+" pass "+pass+" scan "+scan,"M5");
   lines.push("G0 X"+fmt(vertical?fixed:start)+" Y"+fmt(vertical?start:fixed),"M4 S0");
   for(let pixel=0;pixel<scanLength;pixel++){
    const sourceIndex=reverse?scanLength-1-pixel:pixel;
    const value=pixelPower(vertical?scanIndex:sourceIndex,vertical?sourceIndex:scanIndex);
    const coordinate=vertical?(reverse?y+h-(pixel+1)*pixelStep:y+(pixel+1)*pixelStep):(reverse?x+w-(pixel+1)*pixelStep:x+(pixel+1)*pixelStep);
    lines.push("G1 X"+fmt(vertical?fixed:coordinate)+" Y"+fmt(vertical?coordinate:fixed)+" F"+fmt(speed)+" S"+value);
   }
   lines.push("M5");rasterScanLines++;
  }
 }
 lines.push("M5","G0 X0 Y0","M30");
 return Object.freeze({content:lines.join("\n")+"\n",filename:(clean(programName).replace(/[^a-z0-9_-]+/gi,"-")||"laser-job")+".gcode",metadata:Object.freeze({postprocessor:"grbl-laser-v1",sMax,units:"mm",absoluteCoordinates:true,pathCount:vectorPaths.length,rasterCount:(toolpaths.rasters||[]).length,rasterScanLines,laserOffAtEnd:true})});
}
