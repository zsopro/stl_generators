import {
  createVectorEngine,createDocument,normalizeDocument,addObject,clone,bounds,
  addLayer,updateLayer,removeLayer,reorderLayer,moveObjectsToLayer,getLayer,canEditObject,
  resolveSelection,getSelectedObjects,translateObject,resizeObjectToBounds,cloneOffsetObject,
  normalizeOperation,validateOperation,buildOperationPlan,
  optimizeToolpaths,validateCompoundPath
} from "./engine.js?v=m07-engine-v1";
import {render,exportSvg} from "./renderer.js?v=laser-transform-handles-1";
import {fileToDataUrl,processRasterImage} from "../image/imagePipeline.js?v=image-pipeline-2";
import {generateToolpaths} from "./toolpathGenerator.js?v=laser-paths-2";
import {ContextMenu} from "../interaction/contextMenu.js";
import {InteractionCore} from "../interaction/interactionCore.js";
import {createVectorEngineInteractionAdapter} from "../interaction/adapters/vectorEngine.js";
import {consumeM06VectorHandoff} from "./m06ImportBridge.js";
import {convertVectorObjectsToCompoundProfiles} from "./vectorToCompoundProfile.js";
const $=id=>document.getElementById(id),svg=$("vectorCanvas"),art=$("artLayer"),selection=$("selectionLayer");
const engine=createVectorEngine();let doc=engine.getDocument(),tool="select",selected=null,selectedIds=[],selectedNode=null,drag=null,drawing=null,zoom=1,baseCanvasWidth=0,baseCanvasHeight=0,panState=null,spaceHeld=false;
const history=engine.history;
const contextMenu=new ContextMenu();
const engineInteractionAdapter=createVectorEngineInteractionAdapter(engine,{hitTest:()=>selected,screenToWorld:p=>p});
const interactionAdapter={...engineInteractionAdapter,getSelection:()=>selectedIds,setSelection:ids=>{selectedIds=engine.setSelection(ids);selected=selectedIds.at(-1)||null;}};
const interactionCore=new InteractionCore(interactionAdapter);
let rasterTimer=null,rasterRequestId=0;
const status=s=>$("fileStatus").textContent=s;
function syncHistory(){$("undoBtn").disabled=!history.canUndo;$("redoBtn").disabled=!history.canRedo;}
function resetSelection(){selected=null;selectedIds=[];selectedNode=null;drag=null;drawing=null;}
function refresh(){selectedIds=engine.setSelection(selectedIds);selected=selectedIds.at(-1)||null;for(const [id,mode] of [["nodeCornerBtn","corner"],["nodeSmoothBtn","smooth"],["nodeSymmetricBtn","symmetric"]])$(id).classList.toggle("node-mode-active",!!selectedNode&&doc.objects.find(o=>o.id===selectedNode.id)?.points[selectedNode.index]?.mode===mode);const active=doc.objects.find(o=>o.id===selected);$("closePathBtn").textContent=active?.closed?"◫ Görbe megnyitása":"◫ Görbe lezárása";$("closePathBtn").disabled=!active||!["polyline","bezier"].includes(active.type);$("deleteNodeBtn").disabled=!selectedNode;$("addNodeBtn").disabled=!active||!["polyline","bezier","polygon","freehand"].includes(active.type);svg.setAttribute("viewBox",`0 0 ${doc.width} ${doc.height}`);$("pageBg").setAttribute("width",doc.width);$("pageBg").setAttribute("height",doc.height);$("gridLayer").setAttribute("width",doc.width);$("gridLayer").setAttribute("height",doc.height);const step=+$("gridSize").value;for(const id of ["minorGrid","majorGrid"]){const p=$(id),s=id==="minorGrid"?step:step*5;p.setAttribute("width",s);p.setAttribute("height",s);p.firstElementChild?.setAttribute("d",`M ${s} 0 L 0 0 0 ${s}`);}render(doc,art,selection,selectedIds,selectedNode);$("objectActionsBtn").hidden=selectedIds.length===0;$("objectCount").textContent=doc.objects.length+" objektum";$("projectName").value=doc.name;$("widthMm").value=doc.width;$("heightMm").value=doc.height;renderLayers();renderObjects();showProps();showTextProps();showOperation();showRaster();renderOperationPlan();syncHistory();}
function commit(){refresh();}
function renderLayers(){
 const list=$("layerList");list.replaceChildren();
 for(const layer of [...doc.layers].reverse()){
  const row=document.createElement("div");row.className="layer-row"+(doc.activeLayerId===layer.id?" active":"");
  const pick=document.createElement("button");pick.type="button";pick.className="layer-pick";pick.dataset.layerAction="select";pick.dataset.layerId=layer.id;pick.textContent=layer.name;pick.title="Aktív réteg kiválasztása";row.append(pick);
  const color=document.createElement("input");color.type="color";color.value=layer.color;color.dataset.layerAction="color";color.dataset.layerId=layer.id;color.title="Rétegszín";row.append(color);
  for(const [action,label,title] of [["visibility",layer.visible?"◉":"○","Láthatóság"],["lock",layer.locked?"🔒":"🔓","Zárolás"],["up","↑","Réteg előrébb"],["down","↓","Réteg hátrébb"]]){
   const b=document.createElement("button");b.type="button";b.className="layer-mini";b.dataset.layerAction=action;b.dataset.layerId=layer.id;b.textContent=label;b.title=title;row.append(b);
  }
  list.append(row);
 }
 const select=$("objectLayerSelect");if(select){const value=select.value;select.replaceChildren();for(const layer of doc.layers){const option=document.createElement("option");option.value=layer.id;option.textContent=layer.name;select.append(option);}select.value=doc.layers.some(layer=>layer.id===value)?value:(doc.activeLayerId||doc.layers[0].id);}
}
function renderObjects(){
 const list=$("objectList");if(!list)return;list.replaceChildren();
 for(const object of [...doc.objects].reverse()){
  const layer=getLayer(doc,object.layerId),button=document.createElement("button");
  button.type="button";button.className="object-item"+(selectedIds.includes(object.id)?" selected":"");
  button.disabled=!canEditObject(doc,object);
  button.textContent=(object.visible?"◉ ":"○ ")+object.type+" · "+object.id+" · "+(layer?.name||"Réteg nélkül");
  button.title=button.disabled?"A réteg rejtett vagy zárolt":"Objektum kijelölése";
  button.onclick=()=>{const result=resolveSelection(doc,object.id,selectedIds,false);if(result.blocked)return;selectedIds=result.ids;selected=result.activeId;selectedNode=null;refresh();};
  list.append(button);
 }
}
function showProps(){const o=doc.objects.find(x=>x.id===selected);$("emptySelection").hidden=!!o;$("objectProps").hidden=!o;if(!o)return;$("objectId").value=o.id;const b=bounds(o);$("propX").value=b.x.toFixed(2);$("propY").value=b.y.toFixed(2);$("propW").value=b.w.toFixed(2);$("propH").value=b.h.toFixed(2);$("propFill").value=o.fill.startsWith("#")?o.fill:"#ffffff";$("propStroke").value=o.stroke.startsWith("#")?o.stroke:"#111827";$("propStrokeWidth").value=o.strokeWidth;$("propVisible").checked=o.visible;}
function showTextProps(){const o=doc.objects.find(x=>x.id===selected&&x.type==="text");$("textProps").hidden=!o;$("emptyTextProps").hidden=!!o;if(!o)return;$("textValue").value=o.text;$("textFontSize").value=o.fontSize;$("textFontFamily").value=o.fontFamily||"Arial";}
function showOperation(){const o=doc.objects.find(x=>x.id===selected);const panel=$("operationProps");if(!panel)return;panel.hidden=!o;if(!o){$("operationSummary").textContent="Jelölj ki objektumot a művelet beállításához.";return;}const op=normalizeOperation(o.operation);$("operationMode").value=op.mode;$("operationSpeed").value=op.speed;$("operationPower").value=op.power;$("operationPasses").value=op.passes;$("operationFrequency").value=op.frequency;$("operationInterval").value=op.lineInterval;$("operationAirAssist").checked=op.airAssist;$("operationDirection").value=op.direction;const stats=buildOperationPlan([o]);const total=stats.reduce((sum,item)=>sum+item.estimatedSeconds,0);$("operationSummary").textContent=`${op.mode==="cut"?"Vágás":op.mode==="fill"?"Kitöltéses gravírozás":op.mode==="image"?"Képgravírozás":"Vonalas gravírozás"} · ${op.passes} menet · becsült idő: ${Math.ceil(total/60)} perc ${total%60} mp`;}
function renderOperationPlan(){const list=$("operationPlan");if(!list)return;try{const objects=doc.objects.filter(o=>canEditObject(doc,o)),plan=buildOperationPlan(objects);list.replaceChildren();for(const item of plan){const li=document.createElement("li");li.textContent=`${item.objectId} · ${item.mode} · ${item.pass}/${item.passes}. menet · ${item.speed} mm/perc · ${item.power}% · ${item.pathMm} mm`;list.append(li);}const seconds=plan.reduce((sum,item)=>sum+item.estimatedSeconds,0);$("operationPlanSummary").textContent=`${plan.length} műveleti menet · alapbecslés: ${Math.floor(seconds/60)} perc ${seconds%60} mp · optimalizálás útvonalexportkor`; }catch(error){$("operationPlanSummary").textContent=error.message;list.replaceChildren();}}
function showRaster(){const o=doc.objects.find(x=>x.id===selected&&x.type==="image");$("rasterProps").hidden=!o;if(!o)return;const options=o.rasterOptions||{};$("rasterBrightness").value=options.brightness??0;$("rasterContrast").value=options.contrast??0;$("rasterGamma").value=options.gamma??1;$("rasterThreshold").value=options.threshold??128;$("rasterDither").value=options.dither||"floyd-steinberg";$("rasterMaxSide").value=options.maxSide||1800;$("rasterColorMode").value=options.colorMode||"grayscale";$("rasterRotation").value=String(options.rotation||0);$("rasterFlipX").checked=options.flipX===true;$("rasterFlipY").checked=options.flipY===true;const crop=options.crop||{x:0,y:0,width:1,height:1};$("rasterCropX").value=Math.round(crop.x*100);$("rasterCropY").value=Math.round(crop.y*100);$("rasterCropW").value=Math.round(crop.width*100);$("rasterCropH").value=Math.round(crop.height*100);$("rasterDither").disabled=$("rasterColorMode").value==="color";$("rasterThreshold").disabled=$("rasterColorMode").value==="color";$("rasterSummary").textContent=`Forrás: ${o.sourceWidth||o.rasterWidth} × ${o.sourceHeight||o.rasterHeight} px · Feldolgozott: ${o.rasterWidth} × ${o.rasterHeight} px`;}
function renderRulers(){const wrap=$("canvasWrap"),top=$("rulerTop"),left=$("rulerLeft");if(!wrap||!top||!left)return;const width=baseCanvasWidth*zoom,height=baseCanvasHeight*zoom,wrapRect=wrap.getBoundingClientRect(),svgRect=svg.getBoundingClientRect(),offset=svgRect.left-wrapRect.left+wrap.scrollLeft,topOffset=svgRect.top-wrapRect.top+wrap.scrollTop;top.style.width=width+"px";top.style.left=offset+"px";left.style.height=height+"px";left.style.left=Math.max(2,offset-20)+"px";left.style.top=topOffset+"px";top.replaceChildren();left.replaceChildren();const xStep=zoom<.6?50:zoom<1.2?20:10,yStep=xStep;for(let mm=0;mm<=doc.width;mm+=xStep){const tick=document.createElement("span");tick.className="ruler-tick";tick.style.left=(mm/doc.width*100)+"%";if(mm%50===0){tick.classList.add("major");tick.textContent=String(mm);}top.append(tick);}for(let mm=0;mm<=doc.height;mm+=yStep){const tick=document.createElement("span");tick.className="ruler-tick";tick.style.top=(mm/doc.height*100)+"%";if(mm%50===0){tick.classList.add("major");tick.textContent=String(mm);}left.append(tick);}}
function applyZoom(){if(!baseCanvasWidth||!baseCanvasHeight)return;svg.style.width=(baseCanvasWidth*zoom)+"px";svg.style.height=(baseCanvasHeight*zoom)+"px";svg.style.maxHeight="none";$("zoomLabel").textContent=Math.round(zoom*100)+"%";renderRulers();}
function setZoomAt(value,clientX,clientY){
 const wrap=$("canvasWrap"),rect=wrap.getBoundingClientRect(),old=zoom,next=Math.max(.25,Math.min(4,value));
 if(Math.abs(next-old)<1e-5)return;
 const localX=clientX-rect.left,localY=clientY-rect.top,contentX=wrap.scrollLeft+localX,contentY=wrap.scrollTop+localY;
 zoom=next;applyZoom();
 wrap.scrollLeft=contentX*(next/old)-localX;wrap.scrollTop=contentY*(next/old)-localY;
}
function setZoom(value){const rect=$("canvasWrap").getBoundingClientRect();setZoomAt(value,rect.left+rect.width/2,rect.top+rect.height/2);}
function fitCanvas(){const wrap=$("canvasWrap");if(!wrap)return;const availableWidth=Math.max(120,wrap.clientWidth-48),availableHeight=Math.max(120,wrap.clientHeight-48),aspect=doc.width/doc.height;let width=availableWidth,height=width/aspect;if(height>availableHeight){height=availableHeight;width=height*aspect;}baseCanvasWidth=width;baseCanvasHeight=height;zoom=1;applyZoom();wrap.scrollTo({left:0,top:0,behavior:"smooth"});}
$("zoomInBtn").onclick=()=>setZoom(zoom*1.2);$("zoomOutBtn").onclick=()=>setZoom(zoom/1.2);$("zoomResetBtn").onclick=()=>setZoom(1);
const canvasWrap=$("canvasWrap");
 const toolsToggle=$("lvToolsToggle"),inspectorToggle=$("inspectorToggleBtn"),inspectorPanel=$("lvInspector"),toolstrip=$("lvToolstrip");
 toolsToggle?.addEventListener("click",()=>{
  const collapsed=toolstrip.classList.toggle("is-collapsed");
  toolsToggle.setAttribute("aria-expanded",String(!collapsed));
  toolsToggle.textContent=collapsed?"Eszköztár megnyitása":"Eszköztár";
 });
 inspectorToggle?.addEventListener("click",()=>{
  const open=inspectorPanel.classList.toggle("is-open");
  inspectorToggle.setAttribute("aria-expanded",String(open));
  inspectorToggle.textContent=open?"Beállítások bezárása":"Beállítások";
 });
 
const touchPointers=new Map();
let touchGesture=null,touchNavigationActive=false;
const touchDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const touchCenter=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function finishTouchPointer(e){
 touchPointers.delete(e.pointerId);
 if(touchPointers.size===0){touchGesture=null;touchNavigationActive=false;canvasWrap.style.cursor="";}
 else if(touchPointers.size===1){touchGesture=null;canvasWrap.style.cursor="grabbing";}
}
canvasWrap.addEventListener("pointerdown",e=>{
 if(e.pointerType==="touch"){
  touchPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touchPointers.size<2){if(touchNavigationActive){e.preventDefault();e.stopImmediatePropagation();}return;} // One finger draws; two fingers navigate.
  touchNavigationActive=true;
  e.preventDefault();
  e.stopImmediatePropagation();
  // Two fingers switch the whole canvas into navigation mode. Cancel any
  // one-finger operation before this pointerdown can reach the SVG editor.
  if(drawing){drawing=null;selection.replaceChildren();}
  if(drag?.kind==="interaction")interactionCore.cancel();
  if(drag?.kind==="transform"&&drag.origin){const object=doc.objects.find(item=>item.id===drag.id);if(object)Object.assign(object,clone(drag.origin));}
  if(drag?.kind==="move"&&drag.origins){
   for(const [id,origin] of Object.entries(drag.origins)){
    const object=doc.objects.find(item=>item.id===id);
    if(object)Object.assign(object,clone(origin));
   }
  }
  drag=null;
  const pts=[...touchPointers.values()],center=touchCenter(pts[0],pts[1]),rect=canvasWrap.getBoundingClientRect();
  touchGesture={distance:Math.max(1,touchDistance(pts[0],pts[1])),zoom,left:canvasWrap.scrollLeft,top:canvasWrap.scrollTop,localX:center.x-rect.left,localY:center.y-rect.top};
  // The gesture lock is active before re-rendering, so capture-loss events
  // caused by replacing SVG nodes cannot be mistaken for a finger release.
  render(doc,art,selection,selectedIds,selectedNode);
  // Keep the original pointer-capture target (the SVG for a one-finger edit).
  // Re-capturing it on the wrapper emits lostpointercapture on the SVG and can
  // prematurely remove a finger from touchPointers.
  canvasWrap.style.cursor="grabbing";
  return;
 }
 if(e.button!==1&&!spaceHeld)return;
 e.preventDefault();e.stopPropagation();panState={x:e.clientX,y:e.clientY,left:canvasWrap.scrollLeft,top:canvasWrap.scrollTop};canvasWrap.setPointerCapture(e.pointerId);canvasWrap.style.cursor="grabbing";
},true);
canvasWrap.addEventListener("pointermove",e=>{
 if(e.pointerType==="touch"&&touchPointers.has(e.pointerId)){
  touchPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!touchNavigationActive)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!touchGesture||touchPointers.size<2)return;
  const pts=[...touchPointers.values()],center=touchCenter(pts[0],pts[1]),distance=Math.max(1,touchDistance(pts[0],pts[1]));
  const nextZoom=Math.max(.25,Math.min(4,touchGesture.zoom*distance/touchGesture.distance));
  const ratio=nextZoom/touchGesture.zoom,rect=canvasWrap.getBoundingClientRect();
  const localX=center.x-rect.left,localY=center.y-rect.top;
  zoom=nextZoom;applyZoom();
  // Keep the content under the fingers anchored; the work grid follows
  // the midpoint movement in the same direction as the fingers.
  canvasWrap.scrollLeft=(touchGesture.left+touchGesture.localX)*ratio-localX;
  canvasWrap.scrollTop=(touchGesture.top+touchGesture.localY)*ratio-localY;
  return;
 }
 if(!panState)return;
 canvasWrap.scrollLeft=panState.left-(e.clientX-panState.x);canvasWrap.scrollTop=panState.top-(e.clientY-panState.y);
},true);
canvasWrap.addEventListener("pointerup",e=>{
 if(e.pointerType==="touch"&&touchPointers.has(e.pointerId)){
  if(touchNavigationActive){e.preventDefault();e.stopImmediatePropagation();}
  finishTouchPointer(e);return;
 }
 panState=null;canvasWrap.style.cursor="";
},true);
canvasWrap.addEventListener("pointercancel",e=>{
 if(e.pointerType==="touch"&&touchPointers.has(e.pointerId)){
  if(touchGesture){e.preventDefault();e.stopImmediatePropagation();}
  finishTouchPointer(e);return;
 }
 panState=null;canvasWrap.style.cursor="";
},true);
canvasWrap.addEventListener("lostpointercapture",e=>{
 // A two-finger gesture may replace the SVG's original pointer capture while
 // the browser retargets the active touch. Do not treat that as finger-up.
 if(touchGesture)return;
 if(touchPointers.has(e.pointerId))finishTouchPointer(e);
},true);
canvasWrap.addEventListener("wheel",e=>{
 if(e.target.closest("input,select,button,textarea"))return;
 e.preventDefault();
 const unit=e.deltaMode===1?16:e.deltaMode===2?canvasWrap.clientHeight:1;
 const factor=Math.exp(-e.deltaY*unit*.0015);
 setZoomAt(zoom*factor,e.clientX,e.clientY);
},{passive:false});
window.addEventListener("keydown",e=>{if(e.code==="Space"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){e.preventDefault();spaceHeld=true;canvasWrap.style.cursor="grab";}});
window.addEventListener("keyup",e=>{if(e.code==="Space"){spaceHeld=false;if(!panState)canvasWrap.style.cursor="";}});

window.addEventListener("resize",fitCanvas);
function point(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());let x=q.x,y=q.y;if($("snapToggle").checked){const s=+$("gridSize").value;x=Math.round(x/s)*s;y=Math.round(y/s)*s;}return{x:+x.toFixed(2),y:+y.toFixed(2)}}
let lastMouseHit={x:NaN,y:NaN,time:0,ids:[],index:0};
function hitCandidatesAt(x,y){
 const ids=[];
 for(const node of document.elementsFromPoint(x,y)){
  const hit=node.closest?.("[data-hit-target]"),id=hit?.dataset.id;
  if(id&&svg.contains(hit)&&!ids.includes(id))ids.push(id);
 }
 return ids;
}
function findTarget(e){
 const direct=e.target.closest("[data-id]")?.dataset.id||null;
 if(e.pointerType!=="mouse"||tool!=="select")return direct;
 const ids=hitCandidatesAt(e.clientX,e.clientY);
 if(!ids.length&&direct)return direct;
 if(!ids.length)return null;
 const now=performance.now(),same=Math.hypot(e.clientX-lastMouseHit.x,e.clientY-lastMouseHit.y)<=7&&now-lastMouseHit.time<1400;
 if(same&&ids.length>1){
  const current=ids.indexOf(lastMouseHit.ids[lastMouseHit.index]);
  lastMouseHit.index=current>=0?(current+1)%ids.length:(lastMouseHit.index+1)%ids.length;
 }else lastMouseHit.index=0;
 lastMouseHit={x:e.clientX,y:e.clientY,time:now,ids,index:lastMouseHit.index};
 return ids[lastMouseHit.index]||direct;
}
function setTool(t){tool=t;svg.dataset.tool=t;document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b.dataset.tool===t));$("hint").textContent=({select:"Objekt kijelölése és mozgatása.",node:"Húzd a csomópontot vagy a Bézier-fogantyút.",polygon:"Kattintással helyezd el a sokszög pontjait; dupla kattintás vagy Enter zárja le.",star:"Húzd ki a csillagot a vásznon.",roundedRect:"Húzd ki a lekerekített téglalapot.",text:"Kattints a vászonra a szöveg elhelyezéséhez.",bezier:"Kattints a görbe csomópontjaira; húzd az egeret a fogantyúk kialakításához. Enter: lezárás.",rect:"Húzd ki a téglalapot.",ellipse:"Húzd ki az ellipszist.",line:"Húzd meg a vonalat.",polyline:"Kattintással adj pontokat; dupla kattintás vagy Enter zárja le.",freehand:"Tartsd nyomva és rajzolj."})[t];}
document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function openContextMenu(x,y){
 const hasSelection=selectedIds.length>0;
 const items=hasSelection?[
  {label:"Másolat készítése",action:()=>$("duplicateBtn").click()},
  {label:"Törlés",action:()=>$("deleteBtn").click()},
  {separator:true},
  {label:"Csoportosítás",disabled:selectedIds.length<2,action:()=>$("groupBtn").click()},
  {label:"Csoport felbontása",action:()=>$("ungroupBtn").click()}
 ]:[
  {label:"Nézet illesztése",action:()=>$("zoomResetBtn").click()},
  {label:"Rács ki/be kapcsolása",action:()=>$("gridToggle").click()}
 ];
 contextMenu.open({x,y,items,label:hasSelection?"Objektumműveletek":"Munkaterület műveletei"});
}
$("objectActionsBtn").onclick=()=>{const rect=$("objectActionsBtn").getBoundingClientRect();openContextMenu(rect.left,rect.top-8);};
svg.addEventListener("contextmenu",e=>{e.preventDefault();if(drag||drawing||panState||touchGesture)return;const id=findTarget(e);if(id&&!selectedIds.includes(id)){const result=resolveSelection(doc,id,selectedIds,false);if(!result.blocked){selectedIds=result.ids;selected=result.activeId;selectedNode=null;refresh();}}openContextMenu(e.clientX,e.clientY);});

svg.dataset.tool=tool;
svg.addEventListener("pointerdown",e=>{const p=point(e),id=findTarget(e);
if(e.target.dataset.transformHandle&&tool==="select"&&selectedIds.length===1){const targetId=e.target.dataset.id,o=doc.objects.find(item=>item.id===targetId);if(o&&canEditObject(doc,o)){selected=targetId;selectedIds=[targetId];selectedNode=null;interactionCore.begin(e.target.dataset.transformKind,p,{handle:e.target.dataset.transformHandle});drag={kind:"interaction"};svg.setPointerCapture(e.pointerId);refresh();}return;}
$("cursorPos").textContent=`X: ${p.x} · Y: ${p.y} mm`;
if(tool==="node"){const ni=e.target.dataset.node,handle=e.target.dataset.handle;if(ni!==undefined&&id){const object=doc.objects.find(item=>item.id===id);if(!object||!canEditObject(doc,object)){status("A réteg rejtett vagy zárolt; a csomópont nem szerkeszthető.");return;}selected=id;selectedIds=[id];selectedNode={id,index:+ni};drag={kind:handle?"handle":"node",id,index:+ni,side:handle||null,before:engine.snapshot()};svg.setPointerCapture(e.pointerId);refresh();}else if(id){const object=doc.objects.find(item=>item.id===id);if(!object||!canEditObject(doc,object))return;selected=id;selectedIds=[id];selectedNode=null;refresh();}return;}
if(tool==="select"){if(id){const result=resolveSelection(doc,id,selectedIds,e.shiftKey);if(result.blocked){status("A kijelölt objektum rétege rejtett vagy zárolt.");return;}selectedIds=result.ids;selected=result.activeId;interactionCore.begin("move",p);drag={kind:"interaction"};svg.setPointerCapture(e.pointerId);refresh();}else{selected=null;selectedIds=[];refresh();}return;}
const activeLayer=getLayer(doc,doc.activeLayerId);if(!activeLayer||!activeLayer.visible||activeLayer.locked){status("Az aktív réteg rejtett vagy zárolt; előbb válassz szerkeszthető réteget.");return;}
if(tool==="text"){const value=prompt("A beszúrandó szöveg:","Lézergravírozás");if(value?.trim()){const size=Math.max(1,Math.min(500,+(prompt("Betűméret (mm):","12")||12)));const o=engine.createObject({type:"text",x:p.x,y:p.y,w:Math.max(size,value.length*size*.6),h:size*1.3,text:value.slice(0,2000),fontSize:size,fontFamily:"Arial",fill:"#111827",stroke:"none"});selected=o.id;selectedIds=[o.id];commit();}return;}
if(tool==="polyline"||tool==="polygon"||tool==="bezier"){if(!drawing)drawing={type:tool,points:[{x:p.x,y:p.y}]};else{const last=drawing.points.at(-1);if(Math.hypot(last.x-p.x,last.y-p.y)>0.1){last.out=null;drawing.points.push({x:p.x,y:p.y});}}drawTemp();if(e.detail>1){if(tool==="bezier")finishBezier();else if(tool==="polygon")finishPolygon();else finishPolyline();}return;}
drawing={type:tool,start:p,points:[p]};svg.setPointerCapture(e.pointerId);});
svg.addEventListener("pointermove",e=>{const p=point(e);$("cursorPos").textContent=`X: ${p.x} · Y: ${p.y} mm`;if(drag){if(drag.kind==="interaction"){interactionCore.update(p,{shift:e.shiftKey});render(doc,art,selection,selectedIds,selectedNode);return;}const o=doc.objects.find(x=>x.id===drag.id);if(drag.kind==="move"){const dx=p.x-drag.start.x,dy=p.y-drag.start.y;for(const oid of selectedIds){const obj=doc.objects.find(x=>x.id===oid),orig=drag.origins[oid];Object.assign(obj,clone(orig));translateObject(obj,dx,dy);}}else if(drag.kind==="handle"){const node=o.points[drag.index];node[drag.side]=p;const other=drag.side==="in"?"out":"in";if(node.mode==="symmetric"){node[other]={x:node.x-(p.x-node.x),y:node.y-(p.y-node.y)};}else if(node.mode==="smooth"&&node[other]){const vx=node.x-p.x,vy=node.y-p.y,len=Math.hypot(vx,vy),old=node[other],oldLen=Math.hypot(old.x-node.x,old.y-node.y);if(len>0)node[other]={x:node.x+vx/len*oldLen,y:node.y+vy/len*oldLen};}}else{const node=o.points[drag.index],dx=p.x-node.x,dy=p.y-node.y;node.x=p.x;node.y=p.y;if(node.in)node.in={x:node.in.x+dx,y:node.in.y+dy};if(node.out)node.out={x:node.out.x+dx,y:node.out.y+dy};}render(doc,art,selection,selectedIds,selectedNode);return;}if(!drawing)return;if(drawing.type==="freehand"){const last=drawing.points.at(-1);if(Math.hypot(last.x-p.x,last.y-p.y)>.8)drawing.points.push(p);}else if(drawing.type==="bezier"){const last=drawing.points.at(-1),dx=p.x-last.x,dy=p.y-last.y;last.out=p;last.in={x:last.x-dx,y:last.y-dy};}else drawing.end=p;drawTemp();});
svg.addEventListener("pointerup",()=>{if(drag){if(drag.kind==="interaction")interactionCore.end();else if(drag.before)engine.recordExternalMutation(drag.before);drag=null;refresh();return;}if(!drawing||["polyline","polygon","bezier"].includes(drawing.type))return;const d=drawing;drawing=null;const end=d.end||d.start;let o;if(d.type==="freehand"){if(d.points.length<2)return;const xs=d.points.map(p=>p.x),ys=d.points.map(p=>p.y);o=engine.createObject({type:"freehand",points:d.points,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});}else if(d.type==="star"){const left=Math.min(d.start.x,end.x),top=Math.min(d.start.y,end.y),w=Math.abs(end.x-d.start.x),h=Math.abs(end.y-d.start.y),cx=left+w/2,cy=top+h/2,points=[];for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,radius=i%2===0?1:.45;points.push({x:cx+Math.cos(angle)*w/2*radius,y:cy+Math.sin(angle)*h/2*radius});}o=engine.createObject({type:"star",x:left,y:top,w,h,points,closed:true,fill:"none"});}else{o=engine.createObject({type:d.type==="roundedRect"?"roundedRect":d.type,x:Math.min(d.start.x,end.x),y:Math.min(d.start.y,end.y),w:Math.abs(end.x-d.start.x),h:Math.abs(end.y-d.start.y)});}selected=o.id;selectedIds=[o.id];commit();});
function drawTemp(){render(doc,art,selection,selected);if(!drawing)return;let n;if(drawing.type==="polyline"||drawing.type==="polygon"||drawing.type==="freehand"||drawing.type==="bezier"){n=document.createElementNS("http://www.w3.org/2000/svg",drawing.type==="bezier"||drawing.type==="polygon"?"path":"polyline");if(drawing.type==="bezier"){let d="M "+drawing.points[0].x+" "+drawing.points[0].y;for(let i=1;i<drawing.points.length;i++){const a=drawing.points[i-1],b=drawing.points[i];d+=(a.out||b.in)?` C ${(a.out||a).x} ${(a.out||a).y}, ${(b.in||b).x} ${(b.in||b).y}, ${b.x} ${b.y}`:` L ${b.x} ${b.y}`;}n.setAttribute("d",d);}else if(drawing.type==="polygon"){n.setAttribute("d","M "+drawing.points.map(p=>p.x+" "+p.y).join(" L ")+" Z");}else n.setAttribute("points",drawing.points.map(p=>p.x+","+p.y).concat(drawing.end?[drawing.end.x+","+drawing.end.y]:[]).join(" "));}else{const e=drawing.end||drawing.start;n=document.createElementNS("http://www.w3.org/2000/svg",["rect","roundedRect","star"].includes(drawing.type)?"rect":drawing.type==="ellipse"?"ellipse":"line");if(drawing.type==="line"){n.setAttribute("x1",drawing.start.x);n.setAttribute("y1",drawing.start.y);n.setAttribute("x2",e.x);n.setAttribute("y2",e.y);}else{n.setAttribute("x",Math.min(drawing.start.x,e.x));n.setAttribute("y",Math.min(drawing.start.y,e.y));n.setAttribute("width",Math.abs(e.x-drawing.start.x));n.setAttribute("height",Math.abs(e.y-drawing.start.y));if(drawing.type==="roundedRect"){n.setAttribute("rx","4");n.setAttribute("ry","4");}if(drawing.type==="star"){const x=Math.min(drawing.start.x,e.x),y=Math.min(drawing.start.y,e.y),w=Math.abs(e.x-drawing.start.x),h=Math.abs(e.y-drawing.start.y),cx=x+w/2,cy=y+h/2,pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2===0?1:.45;pts.push({x:cx+Math.cos(a)*w/2*r,y:cy+Math.sin(a)*h/2*r});}n.setAttribute("d","M "+pts.map(p=>p.x+" "+p.y).join(" L ")+" Z");}if(drawing.type==="ellipse"){n.setAttribute("cx",(drawing.start.x+e.x)/2);n.setAttribute("cy",(drawing.start.y+e.y)/2);n.setAttribute("rx",Math.abs(e.x-drawing.start.x)/2);n.setAttribute("ry",Math.abs(e.y-drawing.start.y)/2);}}}n.setAttribute("fill","none");n.setAttribute("stroke","#1683ff");n.setAttribute("stroke-width",".7");n.setAttribute("stroke-dasharray","2 1");n.setAttribute("pointer-events","none");selection.replaceChildren(n);}
function finishPolygon(){if(!drawing||drawing.points.length<3){status("A sokszög legalább három pontból álljon.");return;}const pts=drawing.points,xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const o=engine.createObject({type:"polygon",points:pts,closed:true,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),fill:"none"});drawing=null;selected=o.id;selectedIds=[o.id];commit();}
function finishBezier(){if(!drawing||drawing.points.length<2){drawing=null;return;}const pts=drawing.points,xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const o=engine.createObject({type:"bezier",points:pts,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});drawing=null;selected=o.id;selectedIds=[o.id];commit();}function finishPolyline(){if(!drawing||drawing.points.length<2){drawing=null;return;}const pts=drawing.points,xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const o=engine.createObject({type:"polyline",points:pts,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});drawing=null;selected=o.id;selectedIds=[o.id];commit();}

function activePath(){const o=doc.objects.find(x=>x.id===selected);return o&&["bezier","polyline","polygon","star","freehand"].includes(o.type)?o:null;}
function updateNodeMode(mode){const o=activePath();if(!o||!canEditObject(doc,o)||!selectedNode||selectedNode.id!==o.id){status("Előbb jelölj ki egy csomópontot a csomópont eszközzel.");return;}engine.updateObject(o.id,target=>{const p=target.points[selectedNode.index];p.mode=mode;if(mode==="corner"){p.in=null;p.out=null;}else if(!p.in&&!p.out){p.in={x:p.x-4,y:p.y};p.out={x:p.x+4,y:p.y};}else if(!p.in&&p.out)p.in={x:p.x-(p.out.x-p.x),y:p.y-(p.out.y-p.y)};else if(!p.out&&p.in)p.out={x:p.x-(p.in.x-p.x),y:p.y-(p.in.y-p.y)};if(mode==="symmetric"&&p.out)p.in={x:p.x-(p.out.x-p.x),y:p.y-(p.out.y-p.y)};});refresh();}
$("nodeCornerBtn").onclick=()=>updateNodeMode("corner");$("nodeSmoothBtn").onclick=()=>updateNodeMode("smooth");$("nodeSymmetricBtn").onclick=()=>updateNodeMode("symmetric");
$("addNodeBtn").onclick=()=>{const o=activePath();if(!o||!canEditObject(doc,o)){status("Válassz ki egy törtvonalat vagy Bézier-görbét.");return;}if(o.points.length<2)return;let i=selectedNode&&selectedNode.id===o.id?selectedNode.index:0;if(i>=o.points.length-1&&!o.closed)i=o.points.length-2;const j=(i+1)%o.points.length,a=o.points[i],b=o.points[j],lerp=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2}),p0={x:a.x,y:a.y},p1=a.out||p0,p3={x:b.x,y:b.y},p2=b.in||p3,p01=lerp(p0,p1),p12=lerp(p1,p2),p23=lerp(p2,p3),p012=lerp(p01,p12),p123=lerp(p12,p23),q=lerp(p012,p123);engine.updateObject(o.id,target=>{const left=target.points[i],right=target.points[j];if(target.type==="bezier"){left.out=p01;right.in=p23;target.points.splice(i+1,0,{...q,in:p012,out:p123,mode:"smooth"});}else{target.points.splice(i+1,0,{...q,in:null,out:null,mode:"corner"});}});selectedNode={id:o.id,index:i+1};refresh();status("Új csomópont hozzáadva a kijelölt szakasz közepéhez.");};
$("deleteNodeBtn").onclick=()=>{const o=activePath();if(!o||!canEditObject(doc,o)||!selectedNode||selectedNode.id!==o.id){status("Jelölj ki egy törlendő csomópontot.");return;}if(o.points.length<=2){status("A görbének legalább két csomóponttal kell rendelkeznie.");return;}engine.updateObject(o.id,target=>{target.points.splice(selectedNode.index,1);});selectedNode=null;refresh();status("Csomópont törölve.");};
$("closePathBtn").onclick=()=>{const o=activePath();if(!o||!canEditObject(doc,o)||o.type==="freehand"){status("A lezárás törtvonalon vagy Bézier-görbén használható.");return;}if(o.points.length<3){status("A zárt görbéhez legalább három csomópont szükséges.");return;}engine.updateObject(o.id,target=>{target.closed=!target.closed;});refresh();status(o.closed?"A görbe lezárva.":"A görbe megnyitva.");};

window.addEventListener("keydown",e=>{if(e.key==="Escape"){drawing=null;refresh()}if(e.key==="Enter"&&tool==="polyline")finishPolyline();if(e.key==="Enter"&&tool==="polygon")finishPolygon();if(e.key==="Enter"&&tool==="bezier")finishBezier();if((e.key==="Delete"||e.key==="Backspace")&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){if(tool==="node"&&selectedNode)$("deleteNodeBtn").click();else deleteSelected();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();}});
function deleteSelected(){if(!selectedIds.length&&!selected)return;const editable=getSelectedObjects(doc,selectedIds.length?selectedIds:[selected]).filter(object=>canEditObject(doc,object));if(!editable.length){status("Nincs törölhető objektum a kijelölésben.");return;}const ids=new Set(editable.map(object=>object.id));engine.transact(()=>{doc.objects=doc.objects.filter(o=>!ids.has(o.id));});resetSelection();refresh();}
$("deleteBtn").onclick=deleteSelected;$("duplicateBtn").onclick=()=>{const o=doc.objects.find(x=>x.id===selected);if(!o||!canEditObject(doc,o))return;const n=engine.duplicateObject(o.id,{dx:5,dy:5});if(!n)return;selected=n.id;selectedIds=[n.id];selectedNode=null;commit();};
function undo(){if(!engine.undo())return;doc=engine.getDocument();resetSelection();refresh()}function redo(){if(!engine.redo())return;doc=engine.getDocument();resetSelection();refresh()}$("undoBtn").onclick=undo;$("redoBtn").onclick=redo;

function selectedObjects(){return getSelectedObjects(doc,selectedIds).filter(object=>canEditObject(doc,object));}
$("groupBtn").onclick=()=>{const items=selectedObjects();if(items.length<2){status("A csoportosításhoz jelölj ki legalább két objektumot (Shift+kattintás).");return;}const gid="g"+doc.nextGroupId++;engine.transact(()=>{items.forEach(o=>{const target=doc.objects.find(item=>item.id===o.id);if(target)target.groupId=gid;});});status("Csoport létrehozva: "+gid);refresh();};
$("ungroupBtn").onclick=()=>{const items=selectedObjects();if(!items.length)return;const groups=new Set(items.map(o=>o.groupId).filter(Boolean));engine.transact(()=>{doc.objects.filter(o=>groups.has(o.groupId)&&canEditObject(doc,o)).forEach(o=>o.groupId=null);});status("A kijelölt csoport(ok) felbontva.");refresh();};
function alignSelected(mode){const items=selectedObjects();if(items.length<2){status("Az igazításhoz jelölj ki legalább két objektumot Shift+kattintással.");return;}const bs=items.map(bounds),left=Math.min(...bs.map(b=>b.x)),right=Math.max(...bs.map(b=>b.x+b.w)),top=Math.min(...bs.map(b=>b.y));engine.transact(()=>{items.forEach((o,i)=>{const target=doc.objects.find(item=>item.id===o.id);if(!target)return;const b=bs[i],dx=mode==="left"?left-b.x:mode==="center"?(left+right)/2-(b.x+b.w/2):0,dy=mode==="top"?top-b.y:0;translateObject(target,dx,dy);});});refresh();}
$("alignLeftBtn").onclick=()=>alignSelected("left");$("alignCenterBtn").onclick=()=>alignSelected("center");$("alignTopBtn").onclick=()=>alignSelected("top");
$("applyOperationBtn").onclick=()=>{const targets=doc.objects.filter(o=>(selectedIds.length?selectedIds:[selected]).includes(o.id)&&canEditObject(doc,o));if(!targets.length){status("Jelölj ki legalább egy szerkeszthető objektumot.");return;}const raw={mode:$("operationMode").value,speed:+$("operationSpeed").value,power:+$("operationPower").value,passes:+$("operationPasses").value,frequency:+$("operationFrequency").value,lineInterval:+$("operationInterval").value,airAssist:$("operationAirAssist").checked,direction:$("operationDirection").value};const checked=validateOperation(raw);if(!checked.valid){status(checked.errors.join(" "));return;}engine.transact(()=>{for(const target of targets){const current=doc.objects.find(object=>object.id===target.id);if(current)current.operation={...checked.operation};}});refresh();status(targets.length+" objektum lézerművelete frissítve.");};
$("imageImportBtn").onclick=()=>$("imageFile").click();
$("imageFile").onchange=async e=>{try{const file=e.target.files?.[0];if(!file)return;const source=await fileToDataUrl(file),options={brightness:0,contrast:0,gamma:1,threshold:128,dither:"floyd-steinberg",maxSide:1800,colorMode:"grayscale",rotation:0,flipX:false,flipY:false,crop:{x:0,y:0,width:1,height:1}},processed=await processRasterImage(source,options);let w=Math.min(120,doc.width*.5),h=w*processed.height/processed.width;if(h>doc.height*.5){h=doc.height*.5;w=h*processed.width/processed.height;}const o=engine.createObject({type:"image",x:(doc.width-w)/2,y:(doc.height-h)/2,w,h,imageSource:source,imageData:processed.dataUrl,rasterWidth:processed.width,rasterHeight:processed.height,sourceWidth:processed.sourceWidth,sourceHeight:processed.sourceHeight,rasterOptions:options,operation:{mode:"image",speed:1000,power:25,passes:1,frequency:20000,lineInterval:.1}});selected=o.id;selectedIds=[o.id];commit();status("Kép importálva és szürkeárnyalatos ditheringgel feldolgozva.");}catch(error){status("Képimport hiba: "+error.message);}e.target.value="";};

function readRasterOptions(){
 const options={brightness:+$("rasterBrightness").value,contrast:+$("rasterContrast").value,gamma:+$("rasterGamma").value,threshold:+$("rasterThreshold").value,dither:$("rasterDither").value,maxSide:+$("rasterMaxSide").value,colorMode:$("rasterColorMode").value,rotation:+$("rasterRotation").value,flipX:$("rasterFlipX").checked,flipY:$("rasterFlipY").checked,crop:{x:Math.max(0,Math.min(.99,+$("rasterCropX").value/100||0)),y:Math.max(0,Math.min(.99,+$("rasterCropY").value/100||0)),width:Math.max(.01,Math.min(1,+$("rasterCropW").value/100||1)),height:Math.max(.01,Math.min(1,+$("rasterCropH").value/100||1))}};
 if(options.crop.x+options.crop.width>1)options.crop.width=1-options.crop.x;if(options.crop.y+options.crop.height>1)options.crop.height=1-options.crop.y;return options;
}
async function processSelectedRaster(request){
 const o=doc.objects.find(x=>x.id===selected&&x.type==="image");if(!o||request!==rasterRequestId)return;
 const options=readRasterOptions();$("rasterSummary").textContent="Kép feldolgozása…";
 try{
  const result=await processRasterImage(o.imageSource,options);
  if(request!==rasterRequestId||!doc.objects.some(x=>x.id===o.id)||selected!==o.id)return;
  const before=engine.snapshot();const previousRotation=o.rasterOptions?.rotation||0,rotationChanged=(Math.abs(result.rotation-previousRotation)%180)===90,centerX=o.x+o.w/2,centerY=o.y+o.h/2;
  if(rotationChanged){const oldW=o.w;o.w=o.h;o.h=oldW;}
  const targetHeight=o.w*result.height/result.width;o.x=centerX-o.w/2;o.y=centerY-targetHeight/2;o.h=targetHeight;o.imageData=result.dataUrl;o.rasterWidth=result.width;o.rasterHeight=result.height;o.sourceWidth=result.sourceWidth;o.sourceHeight=result.sourceHeight;o.rasterOptions=options;
  engine.recordExternalMutation(before);refresh();status("A kép előnézete automatikusan frissült.");$("rasterSummary").textContent=`Forrás: ${o.sourceWidth} × ${o.sourceHeight} px · Feldolgozott: ${o.rasterWidth} × ${o.rasterHeight} px · Automatikus frissítés`;
 }catch(error){if(request===rasterRequestId){status("Képfeldolgozási hiba: "+error.message);$("rasterSummary").textContent="Hiba: "+error.message;}}
}
function scheduleRasterProcessing(){clearTimeout(rasterTimer);const request=++rasterRequestId;rasterTimer=setTimeout(()=>processSelectedRaster(request),140);}
$("rasterColorMode").onchange=()=>{const color=$("rasterColorMode").value==="color";$("rasterDither").disabled=color;$("rasterThreshold").disabled=color;scheduleRasterProcessing();};
for(const id of ["rasterBrightness","rasterContrast","rasterGamma","rasterThreshold","rasterDither","rasterMaxSide","rasterRotation","rasterFlipX","rasterFlipY","rasterCropX","rasterCropY","rasterCropW","rasterCropH"]){
 const control=$(id);control.addEventListener("input",scheduleRasterProcessing);control.addEventListener("change",scheduleRasterProcessing);
}
$("previewRoutesBtn").onclick=async()=>{const button=$("previewRoutesBtn");button.disabled=true;try{const objects=doc.objects.filter(o=>canEditObject(doc,o)),generated=await generateToolpaths(objects),optimized=optimizeToolpaths(objects,generated,{width:doc.width,height:doc.height}),list=$("operationPlan");list.replaceChildren();optimized.paths.forEach((path,index)=>{const li=document.createElement("li");li.textContent=`${index+1}. ${path.objectId} · ${path.mode} · ${path.pass||1}. menet · ${path.points?.length||0} pont`;list.append(li);});const seconds=optimized.stats.estimatedSeconds;$("operationPlanSummary").textContent=`Optimalizált sorrend: ${optimized.paths.length} útvonalszakasz · munkamozgás ${optimized.stats.workMm} mm · üresjárat ${optimized.stats.travelMm} mm · becsült idő ${Math.floor(seconds/60)} perc ${seconds%60} mp · duplikátum ${optimized.stats.duplicateCount} · határon kívül ${optimized.stats.outOfBoundsCount} · hibás koordinátájú útvonal kihagyva: ${optimized.stats.invalidCoordinateCount}.`;status([...generated.warnings,...optimized.warnings].join(" ")||"Az optimalizált útvonalterv elkészült.");}catch(error){status("Útvonal-előnézeti hiba: "+error.message);}finally{button.disabled=false;}};
$("exportToolpathsBtn").onclick=async()=>{try{const objects=doc.objects.filter(o=>canEditObject(doc,o)),generated=await generateToolpaths(objects),optimized=optimizeToolpaths(objects,generated,{width:doc.width,height:doc.height});download(JSON.stringify({document:doc.name,units:"mm",...optimized,rasters:generated.rasters,warnings:[...generated.warnings,...optimized.warnings]},null,2),safeName(doc.name)+"-optimized-toolpaths.json","application/json");status(`${optimized.paths.length} optimalizált útvonalszakasz · ${optimized.stats.duplicateCount} duplikátum · ${optimized.stats.outOfBoundsCount} határon kívüli elem · ${optimized.stats.invalidCoordinateCount} hibás koordinátájú útvonal kihagyva · becslés: ${Math.floor(optimized.stats.estimatedSeconds/60)} perc ${optimized.stats.estimatedSeconds%60} mp.`);}catch(error){status("Útvonal-előállítási hiba: "+error.message);}};
$("materialTestBtn").onclick=()=>{const powers=[10,20,30,40,50],speeds=[500,1000,1500,2000,2500],cell=12,gap=5,total=5*cell+4*gap,x0=Math.max(0,(doc.width-total)/2),y0=Math.max(0,(doc.height-total)/2);engine.transact(()=>{for(let row=0;row<speeds.length;row++)for(let col=0;col<powers.length;col++){const x=x0+col*(cell+gap),y=y0+row*(cell+gap),power=powers[col],speed=speeds[row];addObject(doc,{type:"rect",x,y,w:cell,h:cell,fill:"none",stroke:"#111827",operation:{mode:"line",speed,power,passes:1,frequency:20000,lineInterval:.1}});addObject(doc,{type:"text",x,y:y+cell+2,w:cell,h:4,text:`${power}% / ${speed}`,fontSize:2.5,fontFamily:"Arial",fill:"#111827",stroke:"none",operation:{mode:"line",speed,power,passes:1,frequency:20000,lineInterval:.1}});}});resetSelection();refresh();status("25 mezős anyagteszt-mátrix elkészült. A sebesség soronként, a teljesítmény oszloponként változik.");};

$("sendVectorProfileBtn").onclick=()=>{
 const supported=new Set(["compoundPath","rect","roundedRect","ellipse","polygon","star","polyline","bezier"]);
 const ids=(selectedIds.length?selectedIds:(selected?[selected]:[])).filter(id=>{
  const object=doc.objects.find(item=>item.id===id);
  return object&&supported.has(object.type)&&canEditObject(doc,object);
 });
 if(!ids.length){status("Jelölj ki szerkeszthető, zárt profilt: M06 kontúr, téglalap, ellipszis, sokszög vagy zárt görbe.");return;}
 try{
  const converted=convertVectorObjectsToCompoundProfiles(doc,{objectIds:ids});
  const handoff={schemaVersion:1,source:"vector-editor",document:converted.document,objectIds:converted.sourceObjectIds,name:doc.name+" · 3D profil"};
  sessionStorage.setItem("stlGenerators.vectorStudioHandoff.v1",JSON.stringify(handoff));
  status(ids.length+" profil átadása a Parametrikus 3D Studiónak…");
  window.location.href="./parametric-3d-studio.html?vectorImport=1";
 }catch(error){status("A profil konvertálása/átadása nem sikerült: "+error.message);}
};
$("exportOperationPlanBtn").onclick=()=>{try{const plan=buildOperationPlan(doc.objects.filter(o=>canEditObject(doc,o)));download(JSON.stringify({document:doc.name,units:"mm",plan},null,2),safeName(doc.name)+"-laser-plan.json","application/json");status("A részletes lézerműveleti terv exportálva.");}catch(error){status(error.message);}};
$("applyTextBtn").onclick=()=>{const o=doc.objects.find(x=>x.id===selected&&x.type==="text");if(!o)return;const value=$("textValue").value.slice(0,2000),size=Math.max(1,Math.min(500,+$("textFontSize").value||12));if(!value.trim()){status("A szöveg nem lehet üres.");return;}engine.updateObject(o.id,target=>{target.text=value;target.fontSize=size;target.fontFamily=$("textFontFamily").value;target.w=Math.max(size,value.length*size*.6);target.h=size*1.3;});refresh();status("Szövegobjektum frissítve.");};
$("applyProps").onclick=()=>{const o=doc.objects.find(x=>x.id===selected);if(!o||!canEditObject(doc,o))return;const x=+$("propX").value,y=+$("propY").value,w=+$("propW").value,h=+$("propH").value;if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0){status("Érvénytelen objektumméret vagy pozíció.");return;}engine.updateObject(o.id,target=>{resizeObjectToBounds(target,{x,y,w,h});target.fill=$("propFill").value;target.stroke=$("propStroke").value;target.strokeWidth=Math.max(0,+$("propStrokeWidth").value||0);target.visible=$("propVisible").checked;});refresh();};
$("widthMm").onchange=$("heightMm").onchange=()=>{engine.transact(()=>{doc.width=Math.max(10,Math.min(2000,+$("widthMm").value||300));doc.height=Math.max(10,Math.min(2000,+$("heightMm").value||200));});refresh();fitCanvas();};$("projectName").onchange=()=>{engine.transact(()=>{doc.name=$("projectName").value.slice(0,80);});$("saveState").textContent="Módosítva";};
$("gridToggle").onchange=()=>$("gridLayer").style.display=$("gridToggle").checked?"":"none";$("gridSize").onchange=refresh;
$("newBtn").onclick=()=>{if(doc.objects.length&&!confirm("Az aktuális projekt módosításai elvesznek. Új dokumentumot nyitsz?"))return;doc=engine.replaceDocument(createDocument());resetSelection();$("saveState").textContent="Új projekt";status("Új, üres dokumentum létrehozva.");refresh();fitCanvas();};
$("fitBtn").onclick=()=>{svg.setAttribute("viewBox",`0 0 ${doc.width} ${doc.height}`);fitCanvas();status("A teljes vászon a látható munkaterülethez igazítva.");};
$("newLayerBtn").onclick=()=>{const name=prompt("Új réteg neve:", "Réteg "+doc.nextLayerId);if(name===null)return;engine.addLayer({name});refresh();};
$("renameLayerBtn").onclick=()=>{const layer=getLayer(doc,doc.activeLayerId);if(!layer)return;const name=prompt("Réteg neve:",layer.name);if(name===null||!name.trim())return;engine.updateLayer(layer.id,{name});refresh();};
$("deleteLayerBtn").onclick=()=>{const layer=getLayer(doc,doc.activeLayerId);if(!layer)return;if(doc.layers.length<=1){status("Az utolsó réteg nem törölhető.");return;}const result=engine.removeLayer(layer.id);if(!result.ok){status(result.reason);return;}doc=engine.getDocument();refresh();status("Réteg törölve; objektumai a megmaradó rétegbe kerültek.");};
$("moveToLayerBtn").onclick=()=>{const target=$("objectLayerSelect").value;if(!selectedIds.length){status("Előbb jelölj ki objektumot.");return;}const moved=engine.moveObjectsToLayer(selectedIds,target);refresh();status(moved?moved+" objektum áthelyezve.":"A célréteg nem szerkeszthető.");};
$("layerList").addEventListener("click",e=>{const button=e.target.closest("[data-layer-action]");if(!button||button.dataset.layerAction==="color")return;const id=button.dataset.layerId,action=button.dataset.layerAction,layer=getLayer(doc,id);if(!layer)return;if(action==="select"){engine.transact(()=>{doc.activeLayerId=id;});refresh();return;}if(action==="visibility")engine.updateLayer(id,{visible:!layer.visible});else if(action==="lock")engine.updateLayer(id,{locked:!layer.locked});else if(action==="up"||action==="down")engine.reorderLayer(id,action);refresh();});
$("layerList").addEventListener("change",e=>{const input=e.target.closest('[data-layer-action="color"]');if(!input)return;engine.updateLayer(input.dataset.layerId,{color:input.value});refresh();});
$("saveProjectBtn").onclick=()=>{engine.transact(()=>{doc.name=$("projectName").value;});download(engine.serialize(),safeName(doc.name)+".lvp","application/json");$("saveState").textContent="Mentve";status("A szerkeszthető projektfájl elkészült.");};
$("openProjectBtn").onclick=()=>$("projectFile").click();$("projectFile").onchange=async e=>{try{if(!e.target.files?.[0])return;doc=engine.loadProject(await e.target.files[0].text());resetSelection();refresh();fitCanvas();$("saveState").textContent="Projekt megnyitva";status("Projekt betöltve.");}catch(err){status("Projekt nem nyitható meg: "+err.message);}e.target.value="";};
$("exportSvgBtn").onclick=()=>download(exportSvg(doc),safeName(doc.name)+".svg","image/svg+xml");$("importSvgBtn").onclick=()=>$("svgFile").click();
$("svgFile").onchange=async e=>{try{const xml=new DOMParser().parseFromString(await e.target.files[0].text(),"image/svg+xml");if(xml.querySelector("parsererror")||xml.documentElement.localName!=="svg")throw Error("Nem érvényes SVG.");const nodes=[...xml.querySelectorAll(":scope > rect,:scope > circle,:scope > ellipse,:scope > line,:scope > polyline")];engine.transact(()=>{for(const n of nodes){const a=n.attributes,tag=n.localName;let o;if(tag==="rect")o=addObject(doc,{type:"rect",x:+a.x?.value||0,y:+a.y?.value||0,w:+a.width?.value||0,h:+a.height?.value||0});else if(tag==="circle"||tag==="ellipse"){const rx=+(a.rx?.value||a.r?.value||0),ry=+(a.ry?.value||a.r?.value||0);o=addObject(doc,{type:"ellipse",x:(+a.cx?.value||0)-rx,y:(+a.cy?.value||0)-ry,w:rx*2,h:ry*2});}else if(tag==="line")o=addObject(doc,{type:"line",x:+a.x1?.value||0,y:+a.y1?.value||0,w:(+a.x2?.value||0)-(+a.x1?.value||0),h:(+a.y2?.value||0)-(+a.y1?.value||0)});else{const vals=(a.points?.value||"").trim().split(/[ ,]+/).map(Number),points=[];for(let i=0;i+1<vals.length;i+=2)if(Number.isFinite(vals[i])&&Number.isFinite(vals[i+1]))points.push({x:vals[i],y:vals[i+1]});o=addObject(doc,{type:"polyline",points});}o.stroke=a.stroke?.value||"#111827";o.fill=a.fill?.value||"none";o.strokeWidth=+(a["stroke-width"]?.value||.5);}});refresh();status(nodes.length+" SVG objektum importálva. Támogatott: rect, circle, ellipse, line, polyline.");}catch(err){status("SVG import hiba: "+err.message);}e.target.value="";};
function safeName(s){return String(s||"vektorterv").replace(/[^\p{L}\p{N}_-]+/gu,"-").slice(0,60)||"vektorterv"}function download(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function importM06VectorHandoff(){
 let imported;
 try{imported=consumeM06VectorHandoff(window.sessionStorage);}
 catch(error){status("M06 importálási hiba: "+error.message);return;}
 if(!imported)return;
 if(!Array.isArray(imported.objects)||!imported.objects.length){status("Az M06 átadott dokumentuma nem tartalmaz objektumot.");return;}
 try{
  imported=normalizeDocument(imported);
  for(const object of imported.objects)if(object.type==="compoundPath"){
   const report=validateCompoundPath(object);
   if(!report.valid)throw new Error("A(z) "+object.id+" compound path érvénytelen: "+report.errors.join(" "));
  }
 }catch(error){status("M06 importálási validációs hiba: "+error.message);return;}
 const regionLayers=new Map(),groupMap=new Map(),prefix="m06-"+Date.now()+"-";
 let fallbackLayer=null;
 const importedIds=[];
 engine.transact(()=>{
 if(!doc.objects.length){doc.width=Math.max(10,Math.min(2000,imported.width));doc.height=Math.max(10,Math.min(2000,imported.height));}
 else {doc.width=Math.max(doc.width,imported.width);doc.height=Math.max(doc.height,imported.height);}
 for(const source of imported.objects){
  const item=clone(source),regionId=item.analysisSource?.regionId;
  let layer;
  if(Number.isInteger(Number(regionId))&&Number(regionId)>0){
   const key=String(regionId);
   if(!regionLayers.has(key))regionLayers.set(key,addLayer(doc,{name:"M06 · Régió #"+key}));
   layer=regionLayers.get(key);
  }else{
   if(!fallbackLayer)fallbackLayer=addLayer(doc,{name:"M06 képelemzés"});
   layer=fallbackLayer;
  }
  if(item.groupId){if(!groupMap.has(item.groupId))groupMap.set(item.groupId,prefix+groupMap.size);item.groupId=groupMap.get(item.groupId);}
  item.layerId=layer.id;
  delete item.id;
  importedIds.push(addObject(doc,item).id);
 }
 if(importedIds.length)doc.activeLayerId=doc.objects.find(object=>object.id===importedIds.at(-1))?.layerId||doc.activeLayerId;
 });
 selectedIds=importedIds;selected=importedIds.at(-1)||null;selectedNode=null;
 refresh();fitCanvas();
 $("saveState").textContent="M06 importálva · mentetlen";
 status(importedIds.length+" M06 objektum importálva "+regionLayers.size+" régiórétegbe. A teljes import egy lépésben visszavonható.");
}
window.laserVectorEditor=Object.freeze({
 getDocument:()=>doc,
 getEditableObjects:()=>doc.objects.filter(object=>canEditObject(doc,object)),
 async getManufacturingPayload(){
  const document=JSON.parse(JSON.stringify(doc));
  const objects=document.objects.filter(object=>canEditObject(document,object));
  const toolpaths=await generateToolpaths(objects);
  return {document,objects,toolpaths};
 }
});
importM06VectorHandoff();
refresh();setTool("select");fitCanvas();
