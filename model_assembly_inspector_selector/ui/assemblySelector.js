/** Accessible, framework-free card selector. Preview thumbnails are generated locally. */
import { AssemblySelection } from "../core/assemblySelection.js";
import { createTextureSampler } from "../../js/texture/textureSampler.js";
function thumbnail(component,assembly,samplers=new Map(),canvas=document.createElement("canvas")) {
  canvas.width=180;canvas.height=140;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#f8fafc";ctx.fillRect(0,0,180,140);
  const p=component.geometry?.positions,idx=component.geometry?.indices;
  if(!p?.length||!idx?.length){ctx.fillStyle="#64748b";ctx.font="14px sans-serif";ctx.fillText("Nincs előnézet",12,72);return canvas;}
  const bounds=component.bounds||{min:[0,0,0],max:[1,1,1]},corners=[];
  for(const x of [bounds.min[0],bounds.max[0]])for(const y of [bounds.min[1],bounds.max[1]])for(const z of [bounds.min[2],bounds.max[2]])corners.push([x-y*.45,z+y*.25]);
  const minX=Math.min(...corners.map(v=>v[0])),maxX=Math.max(...corners.map(v=>v[0]));
  const minY=Math.min(...corners.map(v=>v[1])),maxY=Math.max(...corners.map(v=>v[1]));
  const scale=Math.min(145/Math.max(1,maxX-minX),105/Math.max(1,maxY-minY)),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const materials=new Map((assembly.materials||[]).map(item=>[String(item.id),item]));
  const colorFor=material=>{
    if(Array.isArray(material?.baseColor)){const [r,g,b,a=1]=material.baseColor;return `rgba(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)},${a})`;}
    if(typeof material?.color==="string"&&/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(material.color))return material.color;
    return "#d1d5db";
  };
  const vertexColors=component.geometry.colors,channels=vertexColors?vertexColors.length/(p.length/3):0;
  const vertexColorFor=(index,at)=>vertexColors?.length?"rgb("+[0,1,2].map(c=>Math.round([0,1,2].reduce((sum,j)=>sum+vertexColors[index[at+j]*channels+c],0)/3*255)).join(",")+")":null;
  const perTriangle=component.metadata?.triangleMaterialIds||component.metadata?.triangleMaterialIndices;
  const step=Math.max(1,Math.ceil((idx.length/3)/1500));
  for(let i=0;i<idx.length;i+=3*step){
    const triangle=i/3,materialRef=perTriangle?.[triangle];
    const material=component.metadata?.triangleMaterialIds
      ?materials.get(String(materialRef))
      :component.metadata?.triangleMaterialIndices
        ?(Number.isInteger(Number(materialRef))&&Number(materialRef)>=0?assembly.materials?.[Number(materialRef)]:null)
        :materials.get(String(component.materialIds?.[0]||""));
    const sampler=samplers.get(material?.metadata?.baseColorTextureId),uvs=component.geometry.uvs;
    if(sampler&&uvs?.length){
      let u=0,v=0;for(let j=0;j<3;j++){u+=uvs[idx[i+j]*2]/3;v+=uvs[idx[i+j]*2+1]/3;}
      const [r,g,b]=sampler(u,v);ctx.fillStyle=`rgb(${r},${g},${b})`;
    }else ctx.fillStyle=vertexColorFor(idx,i)||colorFor(material);
    ctx.strokeStyle="#64748b";ctx.lineWidth=.65;
    ctx.beginPath();
    for(let j=0;j<3;j++){const v=idx[i+j],x=p[v*3]-p[v*3+1]*.45,y=p[v*3+2]+p[v*3+1]*.25,sx=90+(x-cx)*scale,sy=70-(y-cy)*scale;if(j===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);}
    ctx.closePath();ctx.fill();ctx.stroke();
  }
  return canvas;
}
/** A ténylegesen használt alapszín-textúrák mintavevői; hibás kép nem akasztja meg a listát. */
async function loadSamplers(assembly){
  const used=new Set((assembly.materials||[]).map(item=>item.metadata?.baseColorTextureId).filter(Boolean)),samplers=new Map(),failed=[];
  for(const texture of assembly.textures||[]){
    if(!used.has(texture.id)||!texture.blob)continue;
    try{samplers.set(texture.id,await createTextureSampler(texture.blob,{uvOrigin:texture.metadata?.uvOrigin}));}
    catch{failed.push(texture.name||texture.id);}
  }
  return {samplers,failed};
}
function colorKey(material){
  const value=material?.baseColor;
  if(Array.isArray(value))return "#"+value.slice(0,3).map(v=>Math.max(0,Math.min(255,Math.round(v*255))).toString(16).padStart(2,"0")).join("");
  return typeof material?.color==="string"?material.color.slice(0,7).toLowerCase():"";
}
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
export function mountAssemblySelector(host,{assembly,onOpen,onExport,router,onSelectionChange}={}) {
  if(!host||!assembly)throw new TypeError("Selector host and assembly are required.");
  const selection=new AssemblySelection(assembly),root=el("section","mais-selector");
  const heading=el("h2","","Importálás – talált modellek");
  const subtitle=el("p","mais-subtitle",`Talált alkatrészek · ${assembly.components.length} modell`);
  const list=el("div","mais-card-list");list.setAttribute("role","list");
  const search=el("input","mais-search");search.type="search";search.placeholder="Alkatrész keresése…";search.setAttribute("aria-label","Alkatrész keresése");
  const filters=el("div","mais-filters");
  const kindFilter=el("select","mais-filter");kindFilter.setAttribute("aria-label","Alkatrész típusa");
  for(const [value,label] of [["","Minden típus"],["mesh","Háló"],["group","Csoport"],["node","Csomópont"]]){const option=el("option","",label);option.value=value;kindFilter.append(option);}
  const materialFilter=el("select","mais-filter");materialFilter.setAttribute("aria-label","Anyag");
  const allMaterials=el("option","","Minden anyag");allMaterials.value="";materialFilter.append(allMaterials);
  for(const material of assembly.materials||[]){const option=el("option","",material.name||material.id);option.value=String(material.id);materialFilter.append(option);}
  const colorFilter=el("select","mais-filter");colorFilter.setAttribute("aria-label","Anyag színe");
  const allColors=el("option","","Minden szín");allColors.value="";colorFilter.append(allColors);
  const colorOptions=new Map();for(const material of assembly.materials||[]){const key=colorKey(material);if(key&&!colorOptions.has(key)){colorOptions.set(key,true);const option=el("option","",key.toUpperCase());option.value=key;colorFilter.append(option);}}
  filters.append(kindFilter,materialFilter,colorFilter);
  const footer=el("div","mais-selection-footer"),count=el("span","mais-selection-count","0 kiválasztva");
  const all=el("button","mais-secondary","Összes kijelölése");all.type="button";
  const invert=el("button","mais-secondary","Kijelölés megfordítása");invert.type="button";
  const open=el("button","mais-primary","Kiválasztott modellek megnyitása");open.type="button";
  const exportButton=el("button","mais-secondary","Kijelölés exportálása 3MF-be");exportButton.type="button";
++ b/model_assembly_inspector_selector/ui/assemblySelector.js
  // A 3MF export szeletelő-festési célja: a Bambu/Prusa festés a filamenteket
  // a kiválasztott részek anyagszíneihez rendeli.
  const slicerRow=el("div","mais-slicer-row");
  const slicerLabel=el("label","mais-slicer-label","3MF szeletelő-festés");
  const slicerSelect=el("select","mais-filter");slicerSelect.id="maisSlicerTarget";slicerSelect.setAttribute("aria-label","3MF szeletelő-festés");
  for(const [value,label] of [["bambu","Bambu Studio / OrcaSlicer"],["prusa","PrusaSlicer"],["generic","Általános 3MF (csak anyagszínek)"]]){
    const option=el("option","",label);option.value=value;slicerSelect.append(option);
  }
  slicerLabel.htmlFor=slicerSelect.id;
  slicerRow.append(slicerLabel,slicerSelect);
  const render=({ids,count:n})=>{
    count.textContent=`${n} kiválasztva`;all.textContent=n===assembly.components.filter(x=>x.selectable).length?"Kijelölés megszüntetése":"Összes kijelölése";
    open.disabled=n===0||(!onOpen&&!router);exportButton.disabled=n===0||!onExport;
    for(const card of list.children){const selected=selection.has(card.dataset.componentId);card.classList.toggle("is-selected",selected);card.querySelector("input").checked=selected;}
    onSelectionChange?.({ids,count:n});
  };
  for(const component of assembly.components){
    const card=el("label","mais-card");card.dataset.componentId=component.id;card.dataset.kind=component.kind;card.dataset.materialIds=(component.materialIds||[]).join("|");card.setAttribute("role","listitem");
    const check=el("input","mais-checkbox");check.type="checkbox";check.checked=false;check.disabled=!component.selectable;
    const image=el("div","mais-thumbnail");const preview=thumbnail(component,assembly);preview.setAttribute("role","img");preview.setAttribute("aria-label",component.name+" előnézete");image.append(preview);
    const details=el("div","mais-details");const unit=assembly.source.unit==="unknown"?"forrásegység":assembly.source.unit;
    details.append(el("strong","",component.name),
      el("span","",`${assembly.source.format.toUpperCase()} mesh · ${component.triangleCount.toLocaleString("hu-HU")} háromszög`),
      el("span","",component.bounds.size.map(v=>Number(v).toFixed(2)).join(" × ")+" "+unit));
    card.append(check,image,details);check.addEventListener("change",()=>selection.toggle(component.id));list.append(card);
  }
  const applyFilters=()=>{
    const query=search.value.trim().toLocaleLowerCase("hu-HU"),kind=kindFilter.value,material=materialFilter.value,color=colorFilter.value;
    for(const card of list.children){
      const component=assembly.components.find(x=>x.id===card.dataset.componentId),ids=component?.materialIds||[];
      const matchesName=!query||String(component?.name||"").toLocaleLowerCase("hu-HU").includes(query);
      const matchesKind=!kind||component?.kind===kind;
      const matchesMaterial=!material||ids.includes(material);
      const matchesColor=!color||ids.some(id=>colorKey(assembly.materials.find(item=>String(item.id)===id))===color);
      card.hidden=!(matchesName&&matchesKind&&matchesMaterial&&matchesColor);
    }
  };
  search.addEventListener("input",applyFilters);kindFilter.addEventListener("change",applyFilters);materialFilter.addEventListener("change",applyFilters);colorFilter.addEventListener("change",applyFilters);
  all.addEventListener("click",()=>selection.count===assembly.components.filter(x=>x.selectable).length?selection.clear():selection.selectAll());
  invert.addEventListener("click",()=>selection.invert());
  open.addEventListener("click",async()=>{const chosen=selection.selected;if(!chosen.length)return;const payload={assembly,components:chosen,selection:selection.snapshot()};open.disabled=true;try{if(onOpen)await onOpen(payload);else if(router)await router.open("mesh-repair",payload);}catch(error){const notice=el("p","mais-route-error",error.message||String(error));root.append(notice);}finally{open.disabled=selection.count===0||(!onOpen&&!router);}});
  exportButton.addEventListener("click",async()=>{const chosen=selection.selected;if(!chosen.length||!onExport)return;exportButton.disabled=true;try{await onExport({assembly,components:chosen,selection:selection.snapshot(),slicerTarget:slicerSelect.value||"bambu"});}catch(error){root.append(el("p","mais-route-error",error.message||String(error)));}finally{exportButton.disabled=selection.count===0||!onExport;}});
  footer.append(count,all,invert);root.append(heading,subtitle,list,footer,open,slicerRow,exportButton);
  if(assembly.warnings.length){const warnings=el("ul","mais-warnings");for(const warning of assembly.warnings)warnings.append(el("li","",warning));root.append(warnings);}
  root.insertBefore(search,list);root.insertBefore(filters,list);host.replaceChildren(root);const unsubscribe=selection.subscribe(render);render({ids:[],count:0});
  let destroyed=false;
  if(assembly.textures?.some(item=>item.blob))void loadSamplers(assembly).then(({samplers,failed})=>{
    if(destroyed)return;
    if(samplers.size)for(const card of list.children){
      const component=assembly.components.find(item=>item.id===card.dataset.componentId);
      if(component.geometry)thumbnail(component,assembly,samplers,card.querySelector("canvas"));
    }
    if(failed.length)root.append(el("p","mais-route-error","Nem olvasható textúrakép: "+failed.join(", ")));
  });
  return {selection,destroy(){destroyed=true;unsubscribe();host.replaceChildren();}};
}
