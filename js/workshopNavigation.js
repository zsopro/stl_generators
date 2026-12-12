/** Shared two-level Workshop navigation, driven by data/toolDirectory.json. */
const $=(root,sel)=>{
 if(!root || typeof root.querySelector!=="function"){
  const kind=root===null?"null":root===undefined?"undefined":Object.prototype.toString.call(root);
  throw new TypeError("Invalid Workshop query root for "+sel+": "+kind);
 }
 return root.querySelector(sel);
};
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text={hu:{name:"Műhely",back:"Vissza a kategóriákhoz",available:"Elérhető",planned:"Tervezett"},en:{name:"Workshop",back:"Back to categories",available:"Available",planned:"Planned"}};
const enCats={ai:"AI",generators:"Generators",textures:"Textures",mesh:"Mesh & models",printing:"3D printing",convert:"Conversion",viewers:"Viewers",laser:"Laser"};
const diagnostic=(event,details={})=>{try{window.STLSessionDiagnostics?.record?.(event,{module:"workshop-navigation",...details})}catch(error){console.warn("[Workshop] Diagnostic write failed",error)}};
function lang(){try{return localStorage.getItem("studio_3d_lang_v1")==="en"?"en":"hu"}catch{return document.documentElement.lang==="en"?"en":"hu"}}
function categoryName(cat,l){return l==="en"?(enCats[cat.id]||cat.label):cat.label}
function itemName(item,l){return l==="en"?(item.labelEn||item.label):item.label}
function href(item){return item.href?"./"+item.href:"./tool.html?tool="+encodeURIComponent(item.id)}
function mount(host,data,l){
 const t=text[l],active=host.dataset.category||"";
 host.innerHTML='<button class="workshop-trigger" type="button" aria-expanded="false" aria-haspopup="true"><span class="workshop-trigger-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a5 5 0 0 0-6.9 6.9L3.5 17.5a2.1 2.1 0 0 0 3 3l4.3-4.3a5 5 0 0 0 6.9-6.9l-3.1 3.1-3.2-3.2 3.3-2.9Z"/><path d="m5 19 1-1"/></svg></span><span>'+t.name+'</span><span class="workshop-chevron" aria-hidden="true">⌄</span></button><section class="workshop-panel" hidden aria-label="'+t.name+'"><div class="workshop-panel-heading"><span>'+t.name+'</span><button type="button" class="workshop-close" aria-label="Close">×</button></div><div class="workshop-categories"></div><div class="workshop-submenu" hidden><button type="button" class="workshop-back">← '+t.back+'</button><div class="workshop-submenu-title"></div><div class="workshop-tools"></div></div></section>';
 const trigger=$(host,".workshop-trigger"),panel=$(host,".workshop-panel"),categories=$(host,".workshop-categories"),submenu=$(host,".workshop-submenu"),tools=$(host,".workshop-tools");
 const currentPath=location.pathname.split("/").pop()||"index.html";
 const isWorkshopPage=currentPath==="studio.html"||currentPath==="category.html"||currentPath.startsWith("laser-")||currentPath==="parametric-3d-studio.html"||currentPath==="keychain.html"||currentPath==="import.html";
 if(isWorkshopPage)trigger.classList.add("is-current");
 const nav=host.closest(".pm-bottom-nav,.pm-primary-nav");
 const isMobileHost=host.dataset.workshopNav==="mobile";
 const setNavActive=key=>{
  document.querySelectorAll(".pm-primary-nav [data-nav],.pm-bottom-nav [data-nav],.pm-primary-nav .workshop-trigger,.pm-bottom-nav .workshop-trigger").forEach(item=>{
   const itemKey=item.matches(".workshop-trigger")?"workshop":item.dataset.nav;
   item.classList.toggle("active",itemKey===key);
  });
  document.querySelectorAll(".pm-profile-trigger").forEach(item=>item.classList.toggle("active",key==="profile"));
 };
 const restorePageActive=()=>setNavActive(isWorkshopPage?"workshop":"projects");
 const close=reason=>"";
 const closePanel=reason=>{if(panel.hidden)return;diagnostic("workshop-close",{host:host.dataset.workshopNav||"unknown",reason,category:host.dataset.selectedCategory||null});panel.hidden=true;trigger.setAttribute("aria-expanded","false");submenu.hidden=true;categories.hidden=false;host.classList.remove("is-open");delete host.dataset.selectedCategory;restorePageActive()};
 const open=()=>{try{document.querySelectorAll(".workshop-panel").forEach(other=>{if(other!==panel)other.hidden=true});panel.hidden=false;trigger.setAttribute("aria-expanded","true");host.classList.add("is-open");setNavActive("workshop");diagnostic("workshop-open",{host:host.dataset.workshopNav||"unknown",panelHidden:panel.hidden,categoryCount:data.categories.length})}catch(error){diagnostic("workshop-error",{stage:"open",message:String(error?.message||error),stack:error?.stack||null});throw error}};
 const choose=cat=>{const started=performance.now();try{diagnostic("workshop-category-select",{host:host.dataset.workshopNav||"unknown",categoryId:cat.id,itemCount:Array.isArray(cat.items)?cat.items.length:0});categories.hidden=true;submenu.hidden=false;host.dataset.selectedCategory=cat.id;$(submenu,".workshop-submenu-title").textContent=categoryName(cat,l);tools.innerHTML=cat.items.map(item=>item.action?'<button type="button" class="workshop-tool is-live" data-workshop-action="'+esc(item.action)+'"><span>'+esc(itemName(item,l))+'</span><small>'+t.available+'</small></button>':'<a class="workshop-tool '+(item.status==="live"?"is-live":"is-planned")+'" href="'+esc(href(item))+'"><span>'+esc(itemName(item,l))+'</span><small>'+(item.status==="live"?t.available:t.planned)+'</small></a>').join("");diagnostic("workshop-submenu-render",{host:host.dataset.workshopNav||"unknown",categoryId:cat.id,renderedToolCount:tools.querySelectorAll(".workshop-tool").length,categoriesHidden:categories.hidden,submenuHidden:submenu.hidden,durationMs:Math.round(performance.now()-started)})}catch(error){diagnostic("workshop-error",{stage:"category-render",categoryId:cat?.id||null,message:String(error?.message||error),stack:error?.stack||null});throw error}};

 categories.innerHTML=data.categories.map(cat=>'<button type="button" class="workshop-category" data-category="'+esc(cat.id)+'"><span class="workshop-category-icon" aria-hidden="true">'+esc(cat.icon||"◇")+'</span><span>'+esc(categoryName(cat,l))+'</span><span class="workshop-arrow">›</span></button>').join("");
 categories.addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(b){const cat=data.categories.find(x=>x.id===b.dataset.category);if(cat)choose(cat);else diagnostic("workshop-error",{stage:"category-lookup",categoryId:b.dataset.category,message:"Category id not found in loaded catalog"})}});
 trigger.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();diagnostic("workshop-trigger-click",{host:host.dataset.workshopNav||"unknown",wasHidden:panel.hidden});if(panel.hidden)open();else closePanel("trigger-toggle")});
 $(panel,".workshop-close").addEventListener("click",()=>closePanel("close-button"));
 $(panel,".workshop-back").addEventListener("click",()=>{diagnostic("workshop-back",{host:host.dataset.workshopNav||"unknown",categoryId:host.dataset.selectedCategory||null});submenu.hidden=true;categories.hidden=false;delete host.dataset.selectedCategory});
 panel.addEventListener("click",e=>{const action=e.target.closest("[data-workshop-action]");if(action){const id=({ai:"navAi3DBtn",emboss:"navEmbossBtn",lithophane:"navLithophaneBtnGenerator"})[action.dataset.workshopAction];diagnostic("workshop-tool-click",{host:host.dataset.workshopNav||"unknown",action:action.dataset.workshopAction,targetId:id,targetFound:Boolean(document.getElementById(id))});document.getElementById(id)?.click();closePanel("tool-action");return}if(e.target.closest("a")){diagnostic("workshop-tool-click",{host:host.dataset.workshopNav||"unknown",href:e.target.closest("a").getAttribute("href")});closePanel("tool-link")}});
 document.addEventListener("click",e=>{if(!host.contains(e.target))closePanel("outside-click")});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){closePanel("escape");trigger.focus()}});
 if(active){const cat=data.categories.find(x=>x.id===active);if(cat)host.dataset.activeLabel=categoryName(cat,l)}
}
export async function initWorkshopNavigation(){
 const hosts=[...document.querySelectorAll("[data-workshop-nav]")];if(!hosts.length)return;
 try{const response=await fetch("./data/toolDirectory.json");if(!response.ok)throw new Error("catalog");const data=await response.json();const render=()=>hosts.forEach(host=>{
  try{
   mount(host,data,lang());
   diagnostic("workshop-host-mounted",{host:host.dataset.workshopNav||"unknown",categoryCount:data.categories.length});
  }catch(error){
   diagnostic("workshop-error",{stage:"host-mount",host:host.dataset.workshopNav||"unknown",message:String(error?.message||error),stack:error?.stack||null});
   console.error("[Workshop] Host mount failed:",host.dataset.workshopNav,error);
   host.innerHTML='<button class="workshop-trigger workshop-trigger-fallback" type="button" aria-expanded="false"><span class="workshop-trigger-icon" aria-hidden="true">⚒</span><span>Műhely</span></button>';
  }
 });render();document.getElementById("langSelect")?.addEventListener("change",()=>setTimeout(render,0));}
 catch(error){
  diagnostic("workshop-error",{stage:"catalog-load-or-init",message:String(error?.message||error),stack:error?.stack||null});
  console.error("[Workshop] Navigation initialization failed:",error);
  hosts.forEach(host=>{
    host.innerHTML='<button class="workshop-trigger workshop-trigger-fallback" type="button" aria-expanded="false"><span class="workshop-trigger-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a5 5 0 0 0-6.9 6.9L3.5 17.5a2.1 2.1 0 0 0 3 3l4.3-4.3a5 5 0 0 0 6.9-6.9l-3.1 3.1-3.2-3.2 3.3-2.9Z"/></svg></span><span>Műhely</span></button>';
  });
}
}
initWorkshopNavigation();
