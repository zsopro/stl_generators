/**
 * M12 – Interactive, millimetre-based sketch editor for Parametric 3D Studio.
 * The SVG viewport is only a view; Sketch v1 and its constraint solver remain
 * the authoritative geometry model.
 */
import { createSketch, addSketchPoint, addSketchConstraint, solveSketch } from "./sketchConstraints.js";
const NS="http://www.w3.org/2000/svg";
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export function mountSketchEditor({dialog,svg,pointList,status,constraintType,distanceInput,depthInput,addPointButton,solveButton,extrudeButton,closeButton,onExtrude}={}) {
  const required={dialog,svg,pointList,status,constraintType,distanceInput,depthInput,addPointButton,solveButton,extrudeButton,closeButton};
  if(Object.values(required).some(value=>!value)||typeof onExtrude!=="function")throw new TypeError("M12: hiányos Sketch Editor felület.");
  let sketch=createSketch({name:"Interaktív Sketch"}),selected=[],adding=false,dragId=null,lastResult=null,commitHandler=onExtrude;
  const pointById=id=>sketch.points.find(point=>point.id===id);
  const pointAt=event=>{const rect=svg.getBoundingClientRect();return{x:clamp((event.clientX-rect.left)/rect.width*120-10,-10,110),y:clamp(80-(event.clientY-rect.top)/rect.height*80,-10,70)};};
  const screenPoint=point=>({x:(point.x+10)/120*100,y:100-(point.y+10)/80*100});
  function render(){
    svg.replaceChildren();
    const grid=document.createElementNS(NS,"g");grid.setAttribute("stroke","currentColor");grid.setAttribute("opacity",".12");
    for(let x=0;x<=100;x+=5){const line=document.createElementNS(NS,"line");line.setAttribute("x1",x);line.setAttribute("x2",x);line.setAttribute("y1",0);line.setAttribute("y2",100);grid.append(line);}
    for(let y=0;y<=100;y+=5){const line=document.createElementNS(NS,"line");line.setAttribute("x1",0);line.setAttribute("x2",100);line.setAttribute("y1",y);line.setAttribute("y2",y);grid.append(line);}svg.append(grid);
    if(sketch.points.length>1){const poly=document.createElementNS(NS,"polyline");poly.setAttribute("points",sketch.points.map(point=>{const p=screenPoint(point);return p.x+","+p.y;}).join(" "));poly.setAttribute("fill","none");poly.setAttribute("stroke","#60a5fa");poly.setAttribute("stroke-width","1.4");poly.setAttribute("vector-effect","non-scaling-stroke");svg.append(poly);}
    for(const point of sketch.points){const p=screenPoint(point),circle=document.createElementNS(NS,"circle");circle.setAttribute("cx",p.x);circle.setAttribute("cy",p.y);circle.setAttribute("r",selected.includes(point.id)?"2.5":"1.8");circle.setAttribute("fill",selected.includes(point.id)?"#f59e0b":"#60a5fa");circle.setAttribute("stroke","#0f172a");circle.setAttribute("stroke-width",".5");circle.dataset.pointId=point.id;svg.append(circle);const label=document.createElementNS(NS,"text");label.setAttribute("x",p.x+2.5);label.setAttribute("y",p.y-2.5);label.setAttribute("font-size","3.5");label.setAttribute("fill","currentColor");label.textContent=point.id;svg.append(label);}
    pointList.replaceChildren(...sketch.points.map(point=>{const item=document.createElement("button");item.type="button";item.className="sketch-point-chip";item.textContent=point.id+" · "+point.x.toFixed(2)+", "+point.y.toFixed(2);item.setAttribute("aria-pressed",String(selected.includes(point.id)));item.addEventListener("click",()=>toggle(point.id));return item;}));
    status.textContent=lastResult?"Megoldás: "+lastResult.status+" · "+lastResult.degreesOfFreedom+" szabadságfok · max. eltérés "+lastResult.maxResidual.toExponential(2)+" mm":sketch.points.length+" pont · "+sketch.constraints.length+" kényszer · mm";
    extrudeButton.disabled=!lastResult?.solved||sketch.points.length<3;
  }
  function toggle(id){selected=selected.includes(id)?selected.filter(item=>item!==id):[...selected,id].slice(-4);render();}
  function resetResult(){lastResult=null;extrudeButton.disabled=true;}
  addPointButton.addEventListener("click",()=>{adding=!adding;addPointButton.setAttribute("aria-pressed",String(adding));addPointButton.textContent=adding?"Pont hozzáadása: aktív":"Pont hozzáadása";});
  svg.addEventListener("pointerdown",event=>{const target=event.target.closest("[data-point-id]");if(target){const id=target.dataset.pointId;toggle(id);if(!adding){dragId=id;svg.setPointerCapture?.(event.pointerId);}return;}if(adding){const p=pointAt(event),id="P"+(sketch.points.length+1);addSketchPoint(sketch,{id,...p});selected=[id];resetResult();adding=false;addPointButton.setAttribute("aria-pressed","false");addPointButton.textContent="Pont hozzáadása";render();}});
  svg.addEventListener("pointermove",event=>{if(!dragId)return;const p=pointAt(event),point=pointById(dragId);if(point){point.x=Number(p.x.toFixed(3));point.y=Number(p.y.toFixed(3));resetResult();render();}});
  const stopDrag=()=>{dragId=null;};svg.addEventListener("pointerup",stopDrag);svg.addEventListener("pointercancel",stopDrag);
  constraintType.addEventListener("change",()=>{distanceInput.closest("label").hidden=constraintType.value!=="distance";});
  dialog.querySelector("[data-sketch-add-constraint]")?.addEventListener("click",()=>{try{const type=constraintType.value,need=type==="fixed"?1:(["equalLength","parallel","perpendicular"].includes(type)?4:2);if(selected.length!==need)throw new Error(need+" pontot jelölj ki ehhez a kényszerhez.");const data={type};if(need===1){const p=pointById(selected[0]);Object.assign(data,{point:p.id,x:p.x,y:p.y});}else if(need===2)Object.assign(data,{a:selected[0],b:selected[1]});else Object.assign(data,{a:selected[0],b:selected[1],c:selected[2],d:selected[3]});if(type==="distance"){data.value=Number(distanceInput.value);if(!Number.isFinite(data.value)||data.value<=0)throw new Error("A távolság pozitív mm érték legyen.");}addSketchConstraint(sketch,data);resetResult();render();}catch(error){status.textContent=error.message;}});
  dialog.querySelector("[data-sketch-remove-point]")?.addEventListener("click",()=>{if(selected.length!==1)return;const id=selected[0];sketch.points=sketch.points.filter(point=>point.id!==id);sketch.constraints=sketch.constraints.filter(c=>![c.point,c.a,c.b,c.c,c.d].includes(id));selected=[];resetResult();render();});
  solveButton.addEventListener("click",()=>{try{lastResult=solveSketch(sketch);if(lastResult.solved)sketch=lastResult.sketch;status.textContent=lastResult.solved?"Megoldva · "+lastResult.status+" · "+lastResult.degreesOfFreedom+" szabadságfok":"Nem konzisztens · maradék "+lastResult.maxResidual.toFixed(5)+" mm";render();}catch(error){status.textContent=error.message;resetResult();}});
  extrudeButton.addEventListener("click",async()=>{if(!lastResult?.solved)return;const depth=Number(depthInput.value);if(!Number.isFinite(depth)||depth<=0){status.textContent="Az extrudálási mélység pozitív mm érték legyen.";return;}extrudeButton.disabled=true;status.textContent="3D test készítése…";try{await commitHandler(sketch,depth);dialog.close();}catch(error){status.textContent=error.message||"Az extrudálás nem sikerült.";extrudeButton.disabled=false;}});
  closeButton.addEventListener("click",()=>dialog.close());
  render();
  return {getSketch:()=>JSON.parse(JSON.stringify(sketch)),reset:()=>{sketch=createSketch({name:"Interaktív Sketch"});selected=[];adding=false;commitHandler=onExtrude;extrudeButton.textContent="3D test létrehozása";resetResult();render();},editProfile:(sourcePoints,onSave)=>{if(!Array.isArray(sourcePoints)||sourcePoints.length<3||typeof onSave!=="function")throw new TypeError("M11: legalább három forráspont és mentési művelet szükséges.");sketch=createSketch({name:"Kapcsolt profil",points:sourcePoints.map((point,index)=>({id:"P"+(index+1),x:point.x,y:point.y}))});selected=[];adding=false;lastResult=solveSketch(sketch);commitHandler=async current=>onSave(current);extrudeButton.textContent="Forrásprofil frissítése";render();dialog.showModal();}};
}
