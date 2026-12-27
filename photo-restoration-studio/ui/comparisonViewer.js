/** Browser comparison surface: wipe slider, side-by-side, zoom and pointer pan. */
export function mountComparisonViewer(root,source,variants){
 root.replaceChildren();const bar=document.createElement("div");bar.className="phr-compare-controls";
 const mode=document.createElement("select");for(const [v,t] of [["slider","Előtte–utána csúszka"],["side-by-side","Egymás mellett"]]){const o=document.createElement("option");o.value=v;o.textContent=t;mode.append(o);}
 const variant=document.createElement("select");for(const v of variants){const o=document.createElement("option");o.value=v.id;o.textContent=v.id+" · "+v.label;variant.append(o);}
 const split=document.createElement("input");split.type="range";split.min="0";split.max="100";split.value="50";split.setAttribute("aria-label","Előtte–utána arány");
 const zoom=document.createElement("input");zoom.type="range";zoom.min="25";zoom.max="300";zoom.value="100";zoom.setAttribute("aria-label","Nagyítás");
 const zoomLabel=document.createElement("span");zoomLabel.textContent="100%";
 bar.append(mode,variant,split,zoom,zoomLabel);root.append(bar);
 const stage=document.createElement("div");stage.className="phr-compare-stage";root.append(stage);
 let selected=variants[0],scale=1,panX=0,panY=0,drag=null;
 function canvas(image,label){const c=document.createElement("canvas");c.width=image.width;c.height=image.height;c.className="phr-compare-canvas";c.setAttribute("aria-label",label);c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(image.data),image.width,image.height),0,0);return c;}
 const before=canvas(source,"Eredeti fénykép"),after=canvas(selected.image,"Restaurált fénykép");
 const frame=document.createElement("div");frame.className="phr-compare-frame";frame.append(before,after);stage.append(frame);
 function draw(){after.width=selected.image.width;after.height=selected.image.height;after.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(selected.image.data),selected.image.width,selected.image.height),0,0);const transform=`translate(${panX}px,${panY}px) scale(${scale})`;before.style.transform=after.style.transform=transform;after.style.clipPath=mode.value==="slider"?`inset(0 0 0 ${split.value}%)`:"none";frame.classList.toggle("phr-side-by-side",mode.value==="side-by-side");}
 mode.addEventListener("change",draw);variant.addEventListener("change",()=>{selected=variants.find(v=>v.id===variant.value)||variants[0];draw();});split.addEventListener("input",draw);zoom.addEventListener("input",()=>{scale=Number(zoom.value)/100;zoomLabel.textContent=zoom.value+"%";draw();});
 frame.addEventListener("pointerdown",e=>{drag={x:e.clientX-panX,y:e.clientY-panY};frame.setPointerCapture(e.pointerId);});frame.addEventListener("pointermove",e=>{if(!drag)return;panX=e.clientX-drag.x;panY=e.clientY-drag.y;draw();});for(const ev of ["pointerup","pointercancel","lostpointercapture"])frame.addEventListener(ev,()=>drag=null);
 draw();return{destroy(){root.replaceChildren();}};
}
