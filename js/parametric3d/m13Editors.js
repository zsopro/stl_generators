/**
 * M13 – Visual Sweep path and Loft station editor.
 * Coordinates are millimetres and are validated before invoking geometry builders.
 */
const NS="http://www.w3.org/2000/svg";
const finite=(value,label)=>{const n=Number(value);if(!Number.isFinite(n))throw new TypeError("M13: "+label+" must be finite.");return n;};
export function mountM13Editors({dialog,description,sweepPanel,loftPanel,pathSvg,pathList,stationsList,loftSvg,status,addPathButton,addStationButton,saveButton,closeButton}={}){
 const required={dialog,description,sweepPanel,loftPanel,pathSvg,pathList,stationsList,loftSvg,status,addPathButton,addStationButton,saveButton,closeButton};
 if(Object.values(required).some(v=>!v))throw new TypeError("M13: hiányos szerkesztőfelület.");
 let mode="sweep",path=[],stations=[],adding=false,saveHandler=null;
 const screen=p=>({x:50+p[0]/100*42,y:50-p[1]/100*42});
 function renderPath(){
  pathSvg.replaceChildren();
  if(path.length>1){const line=document.createElementNS(NS,"polyline");line.setAttribute("points",path.map(p=>{const q=screen(p);return q.x+","+q.y;}).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#60a5fa");line.setAttribute("stroke-width","1.5");line.setAttribute("vector-effect","non-scaling-stroke");pathSvg.append(line);}
  for(const [i,p] of path.entries()){const q=screen(p),dot=document.createElementNS(NS,"circle");dot.setAttribute("cx",q.x);dot.setAttribute("cy",q.y);dot.setAttribute("r","2");dot.setAttribute("fill","#f59e0b");pathSvg.append(dot);}
  pathList.replaceChildren(...path.map((point,index)=>{const row=document.createElement("div");row.className="m13-point-row";row.append(document.createTextNode("P"+(index+1)));for(const [axis,key] of [["X",0],["Y",1],["Z",2]]){const label=document.createElement("label");label.textContent=axis;const input=document.createElement("input");input.type="number";input.step=".1";input.value=String(point[key]);input.setAttribute("aria-label","P"+(index+1)+" "+axis);input.addEventListener("change",()=>{try{path[index][key]=finite(input.value,axis);renderPath();}catch(error){status.textContent=error.message;}});label.append(input);row.append(label);}const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Útvonalpont törlése");remove.addEventListener("click",()=>{path.splice(index,1);renderPath();});row.append(remove);return row;}));
  status.textContent=path.length+" útvonalpont · mm";
 }
 function renderStations(){
  stationsList.replaceChildren(...stations.map((station,index)=>{const row=document.createElement("div");row.className="m13-station-row";const title=document.createElement("strong");title.textContent="Állomás "+(index+1);row.append(title);for(const [key,label] of [["z","Z (mm)"],["scale","XY méretarány"],["rotation","Forgatás (°)"]]){const wrap=document.createElement("label");wrap.textContent=label;const input=document.createElement("input");input.type="number";input.step=key==="rotation"?"1":".1";input.value=String(station[key]);input.addEventListener("change",()=>{try{station[key]=finite(input.value,label);renderLoftPreview();}catch(error){status.textContent=error.message;}});wrap.append(input);row.append(wrap);}if(stations.length>2){const remove=document.createElement("button");remove.type="button";remove.textContent="Állomás törlése";remove.addEventListener("click",()=>{stations.splice(index,1);renderStations();});row.append(remove);}return row;}));
  renderLoftPreview();status.textContent=stations.length+" loftállomás";
 }
 function renderLoftPreview(){
  loftSvg.replaceChildren();const sorted=[...stations].sort((a,b)=>a.z-b.z),maxScale=Math.max(1,...sorted.map(s=>s.scale));
  for(const [i,station] of sorted.entries()){const width=22*station.scale/maxScale,height=22*station.scale/maxScale,rect=document.createElementNS(NS,"rect");rect.setAttribute("x",50-width/2);rect.setAttribute("y",86-i*(72/Math.max(1,sorted.length-1))-height/2);rect.setAttribute("width",width);rect.setAttribute("height",height);rect.setAttribute("fill","none");rect.setAttribute("stroke","#60a5fa");rect.setAttribute("stroke-width","1.3");rect.setAttribute("vector-effect","non-scaling-stroke");loftSvg.append(rect);}
 }
 function openSweep(onSave){mode="sweep";saveHandler=onSave;path=[];adding=false;description.textContent="Rajzold meg a 3D útvonal XY vetületét, majd szerkeszd a pontok Z koordinátáit.";sweepPanel.hidden=false;loftPanel.hidden=true;addPathButton.setAttribute("aria-pressed","false");renderPath();dialog.showModal();}
 function openLoft(onSave){mode="loft";saveHandler=onSave;stations=[{z:0,scale:1,rotation:0},{z:20,scale:1,rotation:0}];description.textContent="Adj hozzá legalább két állomást, és állítsd be a Z pozíciót, méretarányt és forgatást.";sweepPanel.hidden=true;loftPanel.hidden=false;renderStations();dialog.showModal();}
 addPathButton.addEventListener("click",()=>{adding=!adding;addPathButton.setAttribute("aria-pressed",String(adding));addPathButton.textContent=adding?"Pontfelvétel aktív":"Útvonalpont felvétele";});
 pathSvg.addEventListener("pointerdown",event=>{if(!adding)return;const rect=pathSvg.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*100,y=(event.clientY-rect.top)/rect.height*100;path.push([Number(((x-50)/42*100).toFixed(2)),Number(((50-y)/42*100).toFixed(2)),path.length*10]);renderPath();});
 addStationButton.addEventListener("click",()=>{const z=stations.length?Math.max(...stations.map(s=>s.z))+20:0;stations.push({z,scale:1,rotation:0});renderStations();});
 saveButton.addEventListener("click",async()=>{try{if(typeof saveHandler!=="function")throw new Error("Nincs művelet hozzárendelve.");if(mode==="sweep"){if(path.length<2)throw new Error("A Sweep legalább két útvonalpontot igényel.");const normalized=path.map((p,i)=>p.map((v,k)=>finite(v,"P"+(i+1)+" koordináta "+k)));await saveHandler(normalized);dialog.close();}else{if(stations.length<2)throw new Error("A Loft legalább két állomást igényel.");const normalized=stations.map((s,i)=>({position:[0,0,finite(s.z,"állomás Z")],scale:finite(s.scale,"állomás méretarány"),rotation:finite(s.rotation,"állomás forgatás")})).sort((a,b)=>a.position[2]-b.position[2]);if(new Set(normalized.map(s=>s.position[2])).size!==normalized.length)throw new Error("A loftállomások Z pozíciói legyenek különbözőek.");if(normalized.some(s=>s.scale<=0||s.scale>10))throw new Error("A méretarány 0-nál nagyobb és legfeljebb 10 lehet.");await saveHandler(normalized);dialog.close();}}catch(error){status.textContent=error.message||"Az M13 művelet nem sikerült."; }});
 closeButton.addEventListener("click",()=>dialog.close());
 return {openSweep,openLoft};
}
