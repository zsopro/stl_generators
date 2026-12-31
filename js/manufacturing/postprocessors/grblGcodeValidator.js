/** Independent structural and machine-bound read-back validation for GRBL laser G-code. */
import {parseGcodeWords as parseWords,programEndCommands} from "./gcodeShared.js";
const issue=(code,message,line=null)=>({code,message,line});
export function validateLaserGcodeArtifact(content,{machineProfile,sMax,maxBytes=10*1024*1024,requireLaserOff=false}={}){
 const errors=[],text=typeof content==="string"?content:String(content??"");
 if(new TextEncoder().encode(text).byteLength>maxBytes)return{valid:false,errors:[issue("gcode.too-large","G-code exceeds the configured read-back size limit.")],commandCount:0};
 if(machineProfile?.type!=="laser")return{valid:false,errors:[issue("gcode.machine-profile","A laser machine profile is required.")],commandCount:0};
 if(!Number.isInteger(sMax)||sMax<1||sMax>1000000)return{valid:false,errors:[issue("gcode.s-range","An explicit controller S maximum is required.")],commandCount:0};
 if(machineProfile.postprocessor?.sMax!=null&&machineProfile.postprocessor.sMax!==sMax)return{valid:false,errors:[issue("gcode.s-profile-mismatch","The supplied S maximum does not match the selected machine profile.")],commandCount:0};
 const lines=text.split(/\r?\n/),commands=lines.map((raw,index)=>({raw:raw.trim(),line:index+1})).filter(item=>item.raw&&!item.raw.startsWith(";"));
 const expected=["G21","G90","G17","G94","M5"];
 if(expected.some((value,index)=>commands[index]?.raw!==value))errors.push(issue("gcode.modal-header","G-code must begin with G21 G90 G17 G94 M5 in that order."));
 let laserOn=false,positioned=false,ended=false,commandCount=0,rapidCount=0,linearCount=0;
 const endCommands=programEndCommands(machineProfile.postprocessor?.id),usesM30=endCommands.includes("M30");
 let position=null,linearLengthMm=0;
 const moveTo=(words,linear)=>{if(linear&&position)linearLengthMm+=Math.hypot(words.X-position.X,words.Y-position.Y);position={X:words.X,Y:words.Y};};
 const checkXY=(words,line)=>{if(!Number.isFinite(words.X)||!Number.isFinite(words.Y)){errors.push(issue("gcode.xy-missing","Motion command requires finite X and Y coordinates.",line));return;}
  if(words.X<0||words.Y<0||words.X>machineProfile.workAreaMm.width||words.Y>machineProfile.workAreaMm.height)errors.push(issue("gcode.out-of-bounds","Motion command exceeds the machine work area.",line));};
 for(const item of commands){
  const raw=item.raw.toUpperCase();commandCount++;
  if(ended){errors.push(issue("gcode.after-end","Commands are not allowed after M30.",item.line));continue;}
  if(["G21","G90","G17","G94"].includes(raw))continue;
  if(raw==="M5"){laserOn=false;continue;}
  if(raw==="M3"||raw.startsWith("M3 ")||raw==="M4"||raw.startsWith("M4 ")){
   const words=parseWords(raw),mode=raw.slice(0,2);
   if(requireLaserOff)errors.push(issue("gcode.dry-run-laser",mode+" is not allowed in a dry-run program.",item.line));
   if(laserOn)errors.push(issue("gcode.double-laser-on",mode+" was issued while the laser was already on.",item.line));
   if(mode==="M4"&&machineProfile.postprocessor?.dynamicLaserMode!==true)errors.push(issue("gcode.dynamic-mode-not-configured","M4 requires explicit dynamicLaserMode:true in the GRBL machine profile.",item.line));
   if(!positioned)errors.push(issue("gcode.laser-before-position","Laser enable must follow a positioning move.",item.line));
   const maxMachineS=Math.round((Number(machineProfile.maxPowerPercent)||0)/100*sMax);
   if(!Number.isFinite(words.S)||words.S<0||words.S>sMax||words.S>maxMachineS)errors.push(issue("gcode.power-range","M3 power is outside the configured controller or machine power range.",item.line));
   laserOn=true;continue;
  }
  if(raw.startsWith("G0 ")){
   if(laserOn)errors.push(issue("gcode.rapid-with-laser","Rapid move is not allowed while the laser is on.",item.line));
   const words=parseWords(raw);checkXY(words,item.line);moveTo(words,false);positioned=true;rapidCount++;continue;
  }
  if(raw.startsWith("G1 ")){
   const words=parseWords(raw);checkXY(words,item.line);moveTo(words,true);
   if(requireLaserOff&&words.S!==undefined)errors.push(issue("gcode.dry-run-laser","S words are not allowed in a dry-run program.",item.line));
   if(!Number.isFinite(words.F)||words.F<(machineProfile.minSpeedMmPerMin||1)||words.F>machineProfile.maxSpeedMmPerMin)errors.push(issue("gcode.feed-range","Feed rate exceeds the machine profile.",item.line));
   if(words.S!==undefined){const maxMachineS=Math.round((Number(machineProfile.maxPowerPercent)||0)/100*sMax);if(words.S<0||words.S>sMax||words.S>maxMachineS)errors.push(issue("gcode.power-range","Inline motion power exceeds the configured controller or machine power range.",item.line));if(words.S>0&&!laserOn)errors.push(issue("gcode.power-while-off","Inline power was commanded while the laser was off.",item.line));}
   linearCount++;continue;
  }
  if(raw==="M30"&&usesM30){if(laserOn)errors.push(issue("gcode.laser-on-at-end","Program ended while the laser was on.",item.line));ended=true;continue;}
  errors.push(issue("gcode.command-unsupported","Unsupported or malformed command: "+raw,item.line));
 }
 if(!usesM30)ended=true;
 if(!ended)errors.push(issue("gcode.end-missing","G-code is missing M30."));
 if(laserOn)errors.push(issue("gcode.laser-state","Laser state remains on at end of file."));
 if(endCommands.some((value,index)=>commands.at(index-endCommands.length)?.raw!==value))errors.push(issue("gcode.safe-shutdown","G-code must end with "+endCommands.join(", ")+"."));
 return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors),commandCount,rapidCount,linearCount,linearLengthMm,laserOffAtEnd:!laserOn&&ended,postprocessor:machineProfile.postprocessor?.id||"grbl-laser-v1"});
}

/** Backward-compatible export name for GRBL-specific callers. */
export const validateGrblGcodeArtifact=validateLaserGcodeArtifact;
