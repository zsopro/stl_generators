export const OPERATION_MODES=["cut","line","fill"];
export const DEFAULT_OPERATION=Object.freeze({mode:"line",speed:1000,power:30,passes:1,frequency:20000,lineInterval:0.1,airAssist:false,direction:"both"});
const clamp=(value,min,max,fallback)=>Number.isFinite(+value)?Math.max(min,Math.min(max,+value)):fallback;
export function normalizeOperation(value={}){
 const mode=OPERATION_MODES.includes(value.mode)?value.mode:DEFAULT_OPERATION.mode;
 return {mode,speed:clamp(value.speed,1,30000,DEFAULT_OPERATION.speed),power:clamp(value.power,0,100,DEFAULT_OPERATION.power),passes:Math.round(clamp(value.passes,1,100,DEFAULT_OPERATION.passes)),frequency:Math.round(clamp(value.frequency,1,1000000,DEFAULT_OPERATION.frequency)),lineInterval:clamp(value.lineInterval,.01,10,DEFAULT_OPERATION.lineInterval),airAssist:value.airAssist===true,direction:["both","horizontal","vertical"].includes(value.direction)?value.direction:DEFAULT_OPERATION.direction};
}
export function validateOperation(value){
 const op=normalizeOperation(value),errors=[];
 if(!Number.isFinite(+value?.speed)||+value.speed<1||+value.speed>30000)errors.push("A sebesség 1–30000 mm/perc közötti legyen.");
 if(!Number.isFinite(+value?.power)||+value.power<0||+value.power>100)errors.push("A teljesítmény 0–100% közötti legyen.");
 if(!Number.isInteger(+value?.passes)||+value.passes<1||+value.passes>100)errors.push("A menetszám 1–100 közötti egész szám legyen.");
 if(!Number.isFinite(+value?.frequency)||+value.frequency<1||+value.frequency>1000000)errors.push("A frekvencia 1–1000000 Hz közötti legyen.");
 if(!Number.isFinite(+value?.lineInterval)||+value.lineInterval<.01||+value.lineInterval>10)errors.push("A vonaltávolság 0,01–10 mm közötti legyen.");
 return {valid:errors.length===0,errors,operation:op};
}
export function estimateOperation(object,operation=object?.operation||DEFAULT_OPERATION){
 const op=normalizeOperation(operation),points=object?.points||[];
 let length=0;
 if(points.length>1)for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 else if(object?.type==="line")length=Math.hypot(object.w,object.h);
 else if(object?.type==="ellipse")length=Math.PI*(3*(Math.abs(object.w)+Math.abs(object.h))-Math.sqrt((3*Math.abs(object.w)+Math.abs(object.h))*(Math.abs(object.w)+3*Math.abs(object.h))));
 else if(object)length=2*(Math.abs(object.w)+Math.abs(object.h));
 const area=Math.max(0,Math.abs(object?.w||0)*Math.abs(object?.h||0));
 const fillLines=op.mode==="fill"?Math.ceil(Math.max(Math.abs(object?.h||0),Math.abs(object?.w||0))/op.lineInterval):0;
 const pathMm=op.mode==="fill"?length+fillLines*Math.max(Math.abs(object?.w||0),Math.abs(object?.h||0)):length;
 return {pathMm:+pathMm.toFixed(2),passes:op.passes,fillLines,estimatedSeconds:Math.ceil(pathMm*op.passes/(op.speed/60)),areaMm2:+area.toFixed(2)};
}
export function buildOperationPlan(objects){
 const plan=[];
 for(const object of objects||[]){if(object.visible===false)continue;const checked=validateOperation(object.operation||DEFAULT_OPERATION);if(!checked.valid)throw new Error("Érvénytelen művelet: "+object.id+" – "+checked.errors.join(" "));const op=checked.operation,stats=estimateOperation(object,op);for(let pass=1;pass<=op.passes;pass++)plan.push({objectId:object.id,mode:op.mode,pass,passes:op.passes,speed:op.speed,power:op.power,frequency:op.frequency,lineInterval:op.lineInterval,airAssist:op.airAssist,direction:op.direction,...stats});}
 return plan;
}
