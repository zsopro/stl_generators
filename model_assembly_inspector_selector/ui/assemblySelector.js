/** Accessible, framework-free card selector. Preview thumbnails are generated locally. */
import { AssemblySelection } from "../core/assemblySelection.js";
function thumbnail(component,assembly) {
  const canvas=document.createElement("canvas");canvas.width=180;canvas.height=140;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#f8fafc";ctx.fillRect(0,0,180,140);
  const p=component.geometry?.positions,idx=component.geometry?.indices;
  if(!p?.length||!idx?.length){ctx.fillStyle="#64748b";ctx.font="14px sans-serif";ctx.fillText("Nincs előnézet",12,72);return canvas;}
  const points=[];let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(let i=0;i<p.length;i+=3){const x=p[i]-p[i+1]*.45,y=p[i+2]+p[i+1]*.25;points.push([x,y]);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  const scale=Math.min(145/Math.max(1,maxX-minX),105/Math.max(1,maxY-minY)),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const materials=new Map((assembly.materials||[]).map(item=>[String(item.id),item]));
  const colorFor=material=>{
    if(Array.isArray(material?.baseColor)){const [r,g,b,a=1]=material.baseColor;return `rgba(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)},${a})`;}
    if(typeof material?.color==="string"&&/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(material.color))return material.color;
    return "#d1d5db";
  };
  const perTriangle=component.metadata?.triangleMaterialIds||component.metadata?.triangleMaterialIndices;
  for(let i=0;i<idx.length;i+=3){
    const triangle=i/3,materialRef=perTriangle?.[triangle];
    const materialId=component.metadata?.triangleMaterialIds?String(materialRef):component.metadata?.triangleMaterialIndices?(Number(materialRef)>=0?String(materialRef):null):component.materialIds?.[0];
    ctx.fillStyle=colorFor(materials.get(materialId));ctx.strokeStyle="#64748b";ctx.lineWidth=.65;
    ctx.beginPath();for(let j=0;j<3;j++){const point=points[idx[i+j]],x=90+(point[0]-cx)*scale,y=70-(point[1]-cy)*scale;if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.fill();ctx.stroke();
  }
  return canvas;
}
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
export function mountAssemblySelector(host,{assembly,onOpen,router,onSelectionChange}={}) {
  if(!host||!assembly)throw new TypeError("Selector host and assembly are required.");
  const selection=new AssemblySelection(assembly),root=el("section","mais-selector");
  const heading=el("h2","","Importálás – talált modellek");
  const subtitle=el("p","mais-subtitle",`Talált alkatrészek · ${assembly.components.length} modell`);
  const list=el("div","mais-card-list");list.setAttribute("role","list");
  const search=el("input","mais-search");search.type="search";search.placeholder="Alkatrész keresése…";search.setAttribute("aria-label","Alkatrész keresése");
  const footer=el("div","mais-selection-footer"),count=el("span","mais-selection-count","0 kiválasztva");
  const all=el("button","mais-secondary","Összes kijelölése");all.type="button";
  const invert=el("button","mais-secondary","Kijelölés megfordítása");invert.type="button";
  const open=el("button","mais-primary","Kiválasztott modellek megnyitása");open.type="button";
  const render=({ids,count:n})=>{
    count.textContent=`${n} kiválasztva`;all.textContent=n===assembly.components.filter(x=>x.selectable).length?"Kijelölés megszüntetése":"Összes kijelölése";
    open.disabled=n===0;
    for(const card of list.children){const selected=selection.has(card.dataset.componentId);card.classList.toggle("is-selected",selected);card.querySelector("input").checked=selected;}
    onSelectionChange?.({ids,count:n});
  };
  for(const component of assembly.components){
    const card=el("label","mais-card");card.dataset.componentId=component.id;card.setAttribute("role","listitem");
    const check=el("input","mais-checkbox");check.type="checkbox";check.checked=false;check.disabled=!component.selectable;
    const image=el("div","mais-thumbnail");const preview=thumbnail(component,assembly);preview.setAttribute("role","img");preview.setAttribute("aria-label",component.name+" előnézete");image.append(preview);
    const details=el("div","mais-details");const unit=assembly.source.unit==="unknown"?"forrásegység":assembly.source.unit;
    details.append(el("strong","",component.name),
      el("span","",`${assembly.source.format.toUpperCase()} mesh · ${component.triangleCount.toLocaleString("hu-HU")} háromszög`),
      el("span","",component.bounds.size.map(v=>Number(v).toFixed(2)).join(" × ")+" "+unit));
    card.append(check,image,details);check.addEventListener("change",()=>selection.toggle(component.id));list.append(card);
  }
  search.addEventListener("input",()=>{const query=search.value.trim().toLocaleLowerCase("hu-HU");for(const card of list.children){const component=assembly.components.find(x=>x.id===card.dataset.componentId);card.hidden=Boolean(query)&&!String(component?.name||"").toLocaleLowerCase("hu-HU").includes(query);}});
  all.addEventListener("click",()=>selection.count===assembly.components.filter(x=>x.selectable).length?selection.clear():selection.selectAll());
  invert.addEventListener("click",()=>selection.invert());
  open.addEventListener("click",async()=>{const chosen=selection.selected;if(!chosen.length)return;const payload={assembly,components:chosen,selection:selection.snapshot()};open.disabled=true;try{if(onOpen)await onOpen(payload);else if(router)await router.open("mesh-repair",payload);}catch(error){const notice=el("p","mais-route-error",error.message||String(error));root.append(notice);}finally{open.disabled=selection.count===0;}});
  footer.append(count,all,invert);root.append(heading,subtitle,list,footer,open);
  if(assembly.warnings.length){const warnings=el("ul","mais-warnings");for(const warning of assembly.warnings)warnings.append(el("li","",warning));root.append(warnings);}
  root.insertBefore(search,list);host.replaceChildren(root);const unsubscribe=selection.subscribe(render);render({ids:[],count:0});
  return {selection,destroy(){unsubscribe();host.replaceChildren();}};
}
