/** Shared two-level Workshop navigation, driven by data/toolDirectory.json. */
const $=(root,sel)=>root.querySelector(sel);
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={
 hu:{workshop:"Műhely",back:"Vissza a kategóriákhoz",available:"Elérhető",planned:"Tervezett",home:"Kezdőlap",projects:"Projektek",profile:"Profil"},
 en:{workshop:"Workshop",back:"Back to categories",available:"Available",planned:"Planned",home:"Home",projects:"Projects",profile:"Profile"}
};
const englishCategories={ai:"AI",generators:"Generators",textures:"Textures",mesh:"Mesh & models",printing:"3D printing",convert:"Conversion",viewers:"Viewers",laser:"Laser"};
function language(){try{const v=localStorage.getItem("studio_3d_lang_v1");return v==="en"?"en":"hu"}catch{return document.documentElement.lang==="en"?"en":"hu"}}
function itemLabel(item,lang){return lang==="en"?(item.labelEn||item.label):item.label}
function target(item){if(item.href)return "./"+item.href;if(item.action==="ai")return "./studio.html?open=ai";if(item.action==="emboss"||item.action==="lithophane")return "./studio.html?open="+item.action;return "./tool.html?tool="+encodeURIComponent(item.id)}
function render(host,catalog,lang){
 const t=labels[lang],active=host.dataset.category||"";
 host.innerHTML='<button class="workshop-trigger" type="button" aria-expanded="false" aria-haspopup="true"><span class="workshop-trigger-icon" aria-hidden="true">⚒</span><span>'+t.workshop+'</span><span class="workshop-chevron" aria-hidden="true">⌄</span></button><section class="workshop-panel" hidden aria-label="'+t.workshop+'"><div class="workshop-panel-heading"><span>'+t.workshop+'</span><button type="button" class="workshop-close" aria-label="Close">×</button></div><div class="workshop-categories"></div><div class="workshop-submenu" hidden><button type="button" class="workshop-back">← '+t.back+'</button><div class="workshop-submenu-title"></div><div class="workshop-tools"></div></div></section>';
 const trigger=$(host,".workshop-trigger"),panel=$(host,".workshop-panel"),categories=$(host,".workshop-categories"),submenu=$(host,".workshop-submenu");
 const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false");submenu.hidden=true;categories.hidden=false;host.classList.remove("is-open")};
 const open=()=>{panel.hidden=false;trigger.setAttribute("aria-expanded","true");host.classList.add("is-open")};
 const choose=cat=>{
  categories.hidden=true;submenu.hidden=false;
  $(".workshop-submenu-title",submenu).textContent=lang==="en"?(englishCategories[cat.id]||cat.label):cat.label;
  $(".workshop-tools",submenu).innerHTML=cat.items.map(item=>'<a class="workshop-tool '+(item.status==="live"?"is-live":"is-planned")+'" href="'+escapeHtml(target(item))+'"><span>'+escapeHtml(itemLabel(item,lang))+'</span><small>'+ (item.status==="live"?t.available:t.planned)+'</small></a>').join("");
 };
 categories.innerHTML=catalog.categories.map(cat=>'<button type="button" class="workshop-category" data-category="'+escapeHtml(cat.id)+'"><span class="workshop-category-icon" aria-hidden="true">'+escapeHtml(cat.icon||"◇")+'</span><span>'+escapeHtml(lang==="en"?(englishCategories[cat.id]||cat.label):cat.label)+'</span><span class="workshop-arrow">›</span></button>').join("");
 categories.addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(b){const cat=catalog.categories.find(x=>x.id===b.dataset.category);if(cat)choose(cat)}});
 trigger.addEventListener("click",()=>panel.hidden?open():close());
 $(".workshop-close",panel).addEventListener("click",close);
 $(".workshop-back",panel).addEventListener("click",()=>{submenu.hidden=true;categories.hidden=false});
 panel.addEventListener("click",e=>{if(e.target.closest("a"))close()});
 document.addEventListener("click",e=>{if(!host.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){close();trigger.focus()}});
 if(active){const cat=catalog.categories.find(x=>x.id===active);if(cat)host.dataset.activeLabel=lang==="en"?(englishCategories[active]||cat.label):cat.label}
}
export async function initWorkshopNavigation(){
 const hosts=[...document.querySelectorAll("[data-workshop-nav]")];if(!hosts.length)return;
 try{const response=await fetch("./data/toolDirectory.json");if(!response.ok)throw new Error("catalog");const catalog=await response.json();const lang=language();hosts.forEach(host=>render(host,catalog,lang));}
 catch(error){hosts.forEach(host=>{host.textContent=langFallback()})}
}
function langFallback(){return "Műhely"}
initWorkshopNavigation();
