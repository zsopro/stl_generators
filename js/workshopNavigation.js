/** Single-level Workshop navigation: main categories only. */
const $=(root,selector)=>root?.querySelector?.(selector)||null;
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const labels={hu:"Műhely",en:"Workshop"};
const english={ai:"AI 3D",image:"Image",generators:"Generators",textures:"Textures",mesh:"Models & preparation",printing:"3D printing",convert:"Conversion",viewers:"Viewers",laser:"Laser",optimization:"3D optimization"};
const icons={
 image:'<path d="M4 4h16v16H4z"/><path d="m4 15 5-5 4 4 3-3 4 4"/><circle cx="9" cy="8" r="1.5"/>',
 ai:'<path d="M12 2.8 14.5 9.5 21.2 12l-6.7 2.5L12 21.2l-2.5-6.7L2.8 12l6.7-2.5L12 2.8Z"/><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7L19 2Z"/>',
 generators:'<path d="m12 2.8 8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z"/><path d="M8 14.8 12 8l4 6.8M9.5 12.3h5"/>',
 textures:'<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2"/>',
 mesh:'<path d="m12 2.8 8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z"/><path d="m4 7.4 8 4.7 8-4.7M12 12.1v9.1"/>',
 printing:'<path d="M5 3.5h14v4H5zM7 7.5h10v13H7z"/><path d="M7 12h10M7 16h10M12 7.5v13"/>',
 convert:'<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/><path d="M19 8v-3.5M5 16v3.5"/>',
 viewers:'<path d="M2.8 12s3.2-6 9.2-6 9.2 6 9.2 6-3.2 6-9.2 6-9.2-6-9.2-6Z"/><circle cx="12" cy="12" r="2.8"/>',
 laser:'<path d="M12 2.5v7M8.5 6 12 9.5 15.5 6"/><path d="M4 13h16v7H4z"/><path d="m7 17 2-2 2 2 2-2 2 2 2-2"/>',
 optimization:'<path d="m12 2.8 8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z"/><path d="m8 14 2.2-2.2 2 1.6L16 9"/><path d="M15.5 9H16v.5"/>'
};
const diagnostic=(event,details={})=>{try{window.STLSessionDiagnostics?.record?.(event,{module:"workshop-navigation",...details})}catch(error){console.warn("[Workshop] Diagnostic failed",error)}};
const language=()=>{try{return localStorage.getItem("studio_3d_lang_v1")==="en"?"en":"hu"}catch{return document.documentElement.lang==="en"?"en":"hu"}};
const categoryLabel=(category,lang)=>lang==="en"?(english[category.id]||category.label):category.label;
function mount(host,data,lang){
 const title=labels[lang]||labels.hu;
 host.innerHTML='<button class="workshop-trigger" type="button" aria-expanded="false" aria-haspopup="true"><span class="workshop-trigger-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a5 5 0 0 0-6.9 6.9L3.5 17.5a2.1 2.1 0 0 0 3 3l4.3-4.3a5 5 0 0 0 6.9-6.9l-3.1 3.1-3.2-3.2 3.3-2.9Z"/></svg></span><span>'+title+'</span><span class="workshop-chevron" aria-hidden="true">⌄</span></button><section class="workshop-panel" hidden aria-label="'+title+'"><div class="workshop-panel-heading"><span>'+title+'</span><button type="button" class="workshop-close" aria-label="Bezárás">×</button></div><nav class="workshop-categories" aria-label="'+title+' kategóriák"></nav></section>';
 const trigger=$(host,".workshop-trigger"),panel=$(host,".workshop-panel"),categories=$(host,".workshop-categories");
 if(!trigger||!panel||!categories)throw new Error("Workshop menu elements could not be created");
 const pageName=location.pathname.split("/").pop()||"";
 const isWorkshopPage=location.pathname.includes("photo-restoration-studio")||["studio.html","category.html","parametric-3d-studio.html","keychain.html","import.html"].includes(pageName)||pageName.startsWith("laser-");
 if(isWorkshopPage)trigger.classList.add("is-current");
 categories.innerHTML=data.categories.map(category=>{
  const label=categoryLabel(category,lang);
  const icon=icons[category.id]||'<path d="M12 3 21 12 12 21 3 12 12 3Z"/>';
  return '<a class="workshop-category" href="./category.html?category='+encodeURIComponent(category.id)+'" data-category="'+escapeHtml(category.id)+'"><span class="workshop-category-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg></span><span>'+escapeHtml(label)+'</span><span class="workshop-arrow" aria-hidden="true">↗</span></a>';
 }).join("");
 const close=reason=>{if(panel.hidden)return;panel.hidden=true;trigger.setAttribute("aria-expanded","false");host.classList.remove("is-open");diagnostic("workshop-close",{host:host.dataset.workshopNav||"unknown",reason})};
 trigger.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();const opening=panel.hidden;document.querySelectorAll(".workshop-panel").forEach(other=>{if(other!==panel)other.hidden=true});panel.hidden=!opening;trigger.setAttribute("aria-expanded",String(opening));host.classList.toggle("is-open",opening);diagnostic(opening?"workshop-open":"workshop-close",{host:host.dataset.workshopNav||"unknown",categoryCount:data.categories.length,reason:"trigger"})});
 $(panel,".workshop-close").addEventListener("click",()=>close("close-button"));
 panel.addEventListener("click",event=>{const link=event.target.closest("a[data-category]");if(link)diagnostic("workshop-category-open",{host:host.dataset.workshopNav||"unknown",categoryId:link.dataset.category,href:link.getAttribute("href")})});
 document.addEventListener("click",event=>{if(!host.contains(event.target))close("outside-click")});
 document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!panel.hidden){close("escape");trigger.focus()}});
 diagnostic("workshop-host-mounted",{host:host.dataset.workshopNav||"unknown",categoryCount:data.categories.length,menuMode:"single-level"});
}
export async function initWorkshopNavigation(){
 const hosts=[...document.querySelectorAll("[data-workshop-nav]")];if(!hosts.length)return;
 try{
  const response=await fetch("./data/toolDirectory.json");if(!response.ok)throw new Error("Could not load tool directory");
  const data=await response.json();if(!Array.isArray(data.categories))throw new Error("Invalid tool directory format");
  const render=()=>hosts.forEach(host=>{try{mount(host,data,language())}catch(error){diagnostic("workshop-error",{stage:"host-mount",host:host.dataset.workshopNav||"unknown",message:String(error?.message||error)});console.error("[Workshop] Host mount failed",error)}});
  render();document.getElementById("langSelect")?.addEventListener("change",()=>setTimeout(render,0));
 }catch(error){diagnostic("workshop-error",{stage:"catalog-load",message:String(error?.message||error)});console.error("[Workshop] Navigation initialization failed",error)}
}
initWorkshopNavigation();
