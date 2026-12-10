export const OPERATION_MODES=["cut","line","fill","image"];
export const DEFAULT_OPERATION=Object.freeze({mode:"line",speed:1000,power:30,passes:1,frequency:20000,lineInterval:0.1,airAssist:false,direction:"both"});
const clamp=(value,min,max,fallback)=>Number.isFinite(+value)?Math.max(min,Math.min(max,+value)):fallback;
export function normalizeOperation(value={}){
 value=value&&typeof value==="object"?value:{};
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
function measurePath(object){
 const points=object?.points||[];let length=0;
 const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
 const cubic=(p0,p1,p2,p3)=>{let total=0,previous=p0;for(let step=1;step<=16;step++){const t=step/16,u=1-t,next={x:u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x,y:u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y};total+=distance(previous,next);previous=next;}return total;};
 if(points.length>1){const segments=points.length-1+(object.closed?1:0);for(let i=0;i<segments;i++){const a=points[i%points.length],b=points[(i+1)%points.length];length+=a.out||b.in?cubic(a,a.out||a,b.in||b,b):distance(a,b);}return length;}
 if(object?.type==="line")return Math.hypot(object.w,object.h);
 if(object?.type==="ellipse"){const a=Math.abs(object.w)/2,b=Math.abs(object.h)/2;return Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));}
 return object?2*(Math.abs(object.w)+Math.abs(object.h)):0;
}
export function estimateOperation(object,operation=object?.operation||DEFAULT_OPERATION){
 const op=normalizeOperation(operation),width=Math.abs(object?.w||0),height=Math.abs(object?.h||0),length=measurePath(object);
 const area=Math.max(0,width*height);
 if(op.mode==="image"||object?.type==="image"||object?.type==="text"){const sourceRows=Math.max(1,Math.round(object?.rasterHeight||(object?.type==="text"?height*10:height/op.lineInterval))),rows=Math.max(1,Math.min(sourceRows,Math.ceil(height/op.lineInterval)));const pathMm=width*rows;return {pathMm:+pathMm.toFixed(2),passes:op.passes,fillLines:rows,estimatedSeconds:Math.ceil(pathMm*op.passes/(op.speed/60)),areaMm2:+area.toFixed(2)};}
 const horizontal=op.direction!=="vertical",fillLines=op.mode==="fill"?Math.ceil((horizontal?height:width)/op.lineInterval):0;
 const scanLength=horizontal?width:height;
 const pathMm=op.mode==="fill"?length+fillLines*scanLength:length;
 return {pathMm:+pathMm.toFixed(2),passes:op.passes,fillLines,estimatedSeconds:Math.ceil(pathMm*op.passes/(op.speed/60)),areaMm2:+area.toFixed(2)};
}
export function buildOperationPlan(objects){
 const plan=[];
 for(const object of objects||[]){if(object.visible===false)continue;const checked=validateOperation(object.operation||DEFAULT_OPERATION);if(!checked.valid)throw new Error("Érvénytelen művelet: "+object.id+" – "+checked.errors.join(" "));const op=checked.operation,stats=estimateOperation(object,op);for(let pass=1;pass<=op.passes;pass++)plan.push({objectId:object.id,mode:op.mode,pass,passes:op.passes,speed:op.speed,power:op.power,frequency:op.frequency,lineInterval:op.lineInterval,airAssist:op.airAssist,direction:op.direction,...stats});}
 return plan;
}
