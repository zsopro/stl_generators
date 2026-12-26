/**
 * M13 – Visual Sweep path and multi-source Loft station editor.
 * Every Loft station selects its own Vector Document source profile.
 */
const NS="http://www.w3.org/2000/svg";
const finite=(value,label)=>{const n=Number(value);if(!Number.isFinite(n))throw new TypeError("M13: "+label+" must be finite.");return n;};
export function mountM13Editors({dialog,description,sweepPanel,loftPanel,pathSvg,pathList,stationsList,loftSvg,status,addPathButton,addStationButton,saveButton,closeButton}={}) {
 const required={dialog,description,sweepPanel,loftPanel,pathSvg,pathList,stationsList,loftSvg,status,addPathButton,addStationButton,saveButton,closeButton};
 if(Object.values(required).some(v=>!v))throw new TypeError("M13: hiányos szerkesztőfelület.");
 let mode="sweep",path=[],stations=[],profiles=[],adding=false,saveHandler=null;
 const screen=p=>({x:50+p[0]/100*42,y:50-p[1]/100*42});
 function renderPath(){
  pathSvg.replaceChildren();
  if(path.length>1){const line=document.createElementNS(NS,"polyline");line.setAttribute("points",path.map(p=>{const q=screen(p);return q.x+","+q.y;}).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#60a5fa");line.setAttribute("stroke-width","1.5");line.setAttribute("vector-effect","non-scaling-stroke");pathSvg.append(line);}
  for(const p of path){const q=screen(p),dot=document.createElementNS(NS,"circle");dot.setAttribute("cx",q.x);dot.setAttribute("cy",q.y);dot.setAttribute("r","2");dot.setAttribute("fill","#f59e0b");pathSvg.append(dot);}
  pathList.replaceChildren(...path.map((point,index)=>{const row=document.createElement("div");row.className="m13-point-row";row.append(document.createTextNode("P"+(index+1)));for(const [axis,key] of [["X",0],["Y",1],["Z",2]]){const label=document.createElement("label");label.textContent=axis;const input=document.createElement("input");input.type="number";input.step=".1";input.value=String(point[key]);input.setAttribute("aria-label","P"+(index+1)+" "+axis);input.addEventListener("change",()=>{try{path[index][key]=finite(input.value,axis);renderPath();}catch(error){status.textContent=error.message;}});label.append(input);row.append(label);}const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Útvonalpont törlése");remove.addEventListener("click",()=>{path.splice(index,1);renderPath();});row.append(remove);return row;}));
  status.textContent=path.length+" útvonalpont · mm";
 }
 function profileFor(id){return profiles.find(item=>item.id===id)||null;}
 function renderStations(){
  stationsList.replaceChildren(...stations.map((station,index)=>{
   const row=document.createElement("div");row.className="m13-station-row";const title=document.createElement("strong");title.textContent="Állomás "+(index+1);row.append(title);
   const sourceLabel=document.createElement("label");sourceLabel.textContent="Forrásprofil";const source=document.createElement("select");source.setAttribute("aria-label","Loft állomás "+(index+1)+" forrásprofilja");
   source.replaceChildren(...profiles.map(profile=>{const option=document.createElement("option");option.value=profile.id;option.textContent=profile.name;return option;}));source.value=station.sourceObjectId||profiles[0]?.id||"";
   source.addEventListener("change",()=>{station.sourceObjectId=source.value;renderLoftPreview();});sourceLabel.append(source);row.append(sourceLabel);
   for(const [key,label] of [["z","Z (mm)"],["scale","XY méretarány"],["rotation","Forgatás (°)"]]){const wrap=document.createElement("label");wrap.textContent=label;const input=document.createElement("input");input.type="number";input.step=key==="rotation"?"1":".1";input.value=String(station[key]);input.addEventListener("change",()=>{try{station[key]=finite(input.value,label);renderLoftPreview();}catch(error){status.textContent=error.message;}});wrap.append(input);row.append(wrap);}
   if(stations.length>2){const remove=document.createElement("button");remove.type="button";remove.textContent="Állomás törlése";remove.addEventListener("click",()=>{stations.splice(index,1);renderStations();});row.append(remove);}return row;
  }));
  renderLoftPreview();status.textContent=stations.length+" loftállomás · "+profiles.length+" választható forrásprofil";
 }
 function renderLoftPreview(){
  loftSvg.replaceChildren();if(!stations.length)return;
  const sorted=[...stations].sort((a,b)=>a.z-b.z),count=sorted.length;
  for(const [index,station] of sorted.entries()){
   const profile=profileFor(station.sourceObjectId);if(!profile)continue;
   const all=(profile.contours||[]).flat();if(!all.length)continue;
   const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
   const extent=Math.max(1,maxX-minX,maxY-minY),scale=17/extent*station.scale,angle=station.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),centerY=82-index*(64/Math.max(1,count-1));
   for(const [ringIndex,contour] of profile.contours.entries()){
    const points=contour.map(([x,y])=>{const dx=(x-cx)*scale,dy=(y-cy)*scale;return[50+dx*c-dy*s,centerY-(dx*s+dy*c)];});
    const pathEl=document.createElementNS(NS,"path");pathEl.setAttribute("d",points.map((p,i)=>(i?"L":"M")+p[0].toFixed(2)+" "+p[1].toFixed(2)).join(" ")+" Z");pathEl.setAttribute("fill","none");pathEl.setAttribute("stroke",profile.ringMap?.[ringIndex]?.role==="hole"?"#f59e0b":"#60a5fa");pathEl.setAttribute("stroke-width","1.2");pathEl.setAttribute("vector-effect","non-scaling-stroke");loftSvg.append(pathEl);
   }
   const label=document.createElementNS(NS,"text");label.setAttribute("x","4");label.setAttribute("y",String(centerY+2));label.setAttribute("font-size","3");label.setAttribute("fill","currentColor");label.textContent=profile.name;loftSvg.append(label);
  }
 }
 function openSweep(onSave){mode="sweep";saveHandler=onSave;path=[];adding=false;description.textContent="Rajzold meg a 3D útvonal XY vetületét, majd szerkeszd a pontok Z koordinátáit.";sweepPanel.hidden=false;loftPanel.hidden=true;addPathButton.setAttribute("aria-pressed","false");renderPath();dialog.showModal();}
 function openLoft(onSave,sourceProfiles=[]){
  mode="loft";saveHandler=onSave;profiles=(sourceProfiles||[]).map(item=>({...item}));
  if(!profiles.length)throw new Error("M13: a Loft művelethez legalább egy átadott, zárt forrásprofil szükséges.");
  stations=[{sourceObjectId:profiles[0].id,z:0,scale:1,rotation:0},{sourceObjectId:(profiles[1]||profiles[0]).id,z:20,scale:1,rotation:0}];
  description.textContent="Minden állomás külön forrásprofilt választhat. A kontúrtopológia (külső gyűrűk és furatok) minden állomáson egyezzen.";
  sweepPanel.hidden=true;loftPanel.hidden=false;renderStations();dialog.showModal();
 }
 addPathButton.addEventListener("click",()=>{adding=!adding;addPathButton.setAttribute("aria-pressed",String(adding));addPathButton.textContent=adding?"Pontfelvétel aktív":"Útvonalpont felvétele";});
 pathSvg.addEventListener("pointerdown",event=>{if(!adding)return;const rect=pathSvg.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*100,y=(event.clientY-rect.top)/rect.height*100;path.push([Number(((x-50)/42*100).toFixed(2)),Number(((50-y)/42*100).toFixed(2)),path.length*10]);renderPath();});
 addStationButton.addEventListener("click",()=>{const z=stations.length?Math.max(...stations.map(s=>s.z))+20:0;stations.push({sourceObjectId:profiles[stations.length]?.id||stations.at(-1)?.sourceObjectId||profiles[0]?.id,z,scale:1,rotation:0});renderStations();});
 saveButton.addEventListener("click",async()=>{
  try{
   if(typeof saveHandler!=="function")throw new Error("Nincs művelet hozzárendelve.");
   if(mode==="sweep"){if(path.length<2)throw new Error("A Sweep legalább két útvonalpontot igényel.");const normalized=path.map((p,i)=>p.map((v,k)=>finite(v,"P"+(i+1)+" koordináta "+k)));await saveHandler(normalized);dialog.close();return;}
   if(stations.length<2)throw new Error("A Loft legalább két állomást igényel.");
   const normalized=stations.map((station,i)=>({sourceObjectId:String(station.sourceObjectId||""),position:[0,0,finite(station.z,"állomás Z")],scale:finite(station.scale,"állomás méretarány"),rotation:finite(station.rotation,"állomás forgatás")}));
   if(normalized.some(station=>!profileFor(station.sourceObjectId)))throw new Error("Minden Loft állomáshoz válassz érvényes forrásprofilt.");
   normalized.sort((a,b)=>a.position[2]-b.position[2]);
   if(new Set(normalized.map(station=>station.position[2])).size!==normalized.length)throw new Error("A loftállomások Z pozíciói legyenek különbözőek.");
   if(normalized.some(station=>station.scale<=0||station.scale>10))throw new Error("A méretarány 0-nál nagyobb és legfeljebb 10 lehet.");
   await saveHandler(normalized);dialog.close();
  }catch(error){status.textContent=error.message||"Az M13 művelet nem sikerült.";}
 });
 closeButton.addEventListener("click",()=>dialog.close());
 return {openSweep,openLoft,getStations:()=>stations.map(item=>({...item}))};
}
