/** Shared two-level Workshop navigation, driven by data/toolDirectory.json. */
const $=(root,sel)=>root.querySelector(sel);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text={hu:{name:"Műhely",back:"Vissza a kategóriákhoz",available:"Elérhető",planned:"Tervezett"},en:{name:"Workshop",back:"Back to categories",available:"Available",planned:"Planned"}};
const enCats={ai:"AI",generators:"Generators",textures:"Textures",mesh:"Mesh & models",printing:"3D printing",convert:"Conversion",viewers:"Viewers",laser:"Laser"};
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
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false");submenu.hidden=true;categories.hidden=false;host.classList.remove("is-open");restorePageActive()};
 const open=()=>{document.querySelectorAll(".workshop-panel").forEach(other=>{if(other!==panel)other.hidden=true});panel.hidden=false;trigger.setAttribute("aria-expanded","true");host.classList.add("is-open");setNavActive("workshop")};
 const choose=cat=>{categories.hidden=true;submenu.hidden=false;$(".workshop-submenu-title",submenu).textContent=categoryName(cat,l);tools.innerHTML=cat.items.map(item=>item.action?'<button type="button" class="workshop-tool is-live" data-workshop-action="'+esc(item.action)+'"><span>'+esc(itemName(item,l))+'</span><small>'+t.available+'</small></button>':'<a class="workshop-tool '+(item.status==="live"?"is-live":"is-planned")+'" href="'+esc(href(item))+'"><span>'+esc(itemName(item,l))+'</span><small>'+(item.status==="live"?t.available:t.planned)+'</small></a>').join("")};
 const choose=cat=>{categories.hidden=true;submenu.hidden=false;$(".workshop-submenu-title",submenu).textContent=categoryName(cat,l);tools.innerHTML=cat.items.map(item=>item.action?'<button type="button" class="workshop-tool is-live" data-workshop-action="'+esc(item.action)+'"><span>'+esc(itemName(item,l))+'</span><small>'+t.available+'</small></button>':'<a class="workshop-tool '+(item.status==="live"?"is-live":"is-planned")+'" href="'+esc(href(item))+'"><span>'+esc(itemName(item,l))+'</span><small>'+(item.status==="live"?t.available:t.planned)+'</small></a>').join("")};
 categories.innerHTML=data.categories.map(cat=>'<button type="button" class="workshop-category" data-category="'+esc(cat.id)+'"><span class="workshop-category-icon" aria-hidden="true">'+esc(cat.icon||"◇")+'</span><span>'+esc(categoryName(cat,l))+'</span><span class="workshop-arrow">›</span></button>').join("");
 categories.addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(b){const cat=data.categories.find(x=>x.id===b.dataset.category);if(cat)choose(cat)}});
 trigger.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();if(panel.hidden)open();else close()});
 $(".workshop-close",panel).addEventListener("click",close);
 $(".workshop-back",panel).addEventListener("click",()=>{submenu.hidden=true;categories.hidden=false});
 panel.addEventListener("click",e=>{const action=e.target.closest("[data-workshop-action]");if(action){const id=({ai:"navAi3DBtn",emboss:"navEmbossBtn",lithophane:"navLithophaneBtnGenerator"})[action.dataset.workshopAction];document.getElementById(id)?.click();close();return}if(e.target.closest("a"))close()});
 document.addEventListener("click",e=>{if(!host.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){close();trigger.focus()}});
 if(active){const cat=data.categories.find(x=>x.id===active);if(cat)host.dataset.activeLabel=categoryName(cat,l)}
}
export async function initWorkshopNavigation(){
 const hosts=[...document.querySelectorAll("[data-workshop-nav]")];if(!hosts.length)return;
 try{const response=await fetch("./data/toolDirectory.json");if(!response.ok)throw new Error("catalog");const data=await response.json();const render=()=>hosts.forEach(host=>mount(host,data,lang()));render();document.getElementById("langSelect")?.addEventListener("change",()=>setTimeout(render,0));}
 catch(error){
  console.error("[Workshop] Navigation initialization failed:",error);
  hosts.forEach(host=>{
    host.innerHTML='<button class="workshop-trigger workshop-trigger-fallback" type="button" aria-expanded="false"><span class="workshop-trigger-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a5 5 0 0 0-6.9 6.9L3.5 17.5a2.1 2.1 0 0 0 3 3l4.3-4.3a5 5 0 0 0 6.9-6.9l-3.1 3.1-3.2-3.2 3.3-2.9Z"/></svg></span><span>Műhely</span></button>';
  });
}
}
initWorkshopNavigation();
