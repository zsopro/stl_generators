/* Közös eszközkatalógus: asztali és mobil navigáció, valamint az eszköz-előnézeti oldalak. */
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const english = {
 categories:{ai:"AI 3D",image:"Image",generators:"Generators",textures:"Texture & optimization",mesh:"Model preparation",printing:"3D Printing",convert:"Conversion",viewers:"Viewers",laser:"Laser"},
 labels:{
 "photo-restoration-studio":"Photo Restoration Studio",
 "ai-studio":"AI 3D Studio","ai-image-to-3d":"Image to 3D model","ai-text-to-3d":"Text to 3D model","ai-model-splitting":"AI model splitting","ai-color-separation":"AI color separation (AMS / No AMS)","ai-printability":"AI printability optimizer",
 emboss:"Emboss","lithophane":"Lithophane generator","3d-text":"3D text and lettering","keychains-nameplates":"Keychains and nameplates","cutters-stamps":"Cutters and stamps","texture-rollers":"Texture rollers","boxes-gears":"Boxes, gears and mechanisms","qr-braille":"QR and Braille generator",
 "materials-library":"Materials and surface library","color-painting":"Model coloring","texture-optimization-workflow":"Texture and optimization workflow","uv-tools":"UV diagnostics","engraving-patterns":"Engraving patterns",
 "mesh-import":"3D model import and preview","mesh-repair":"3D Model Repair","mesh-convert":"Mesh format conversion","mesh-thickness":"Wall thickness and hollowing","mesh-section-layout":"Sections and flat layout",
 "print-slicer":"Native 3D slicer and G-code generator","print-preparation":"Print preparation","print-calibration":"Calibration tests","print-materials":"Material and filament profiles","print-multicolor":"Multicolor print preparation","print-fit-tests":"Fit and dimension tests",
 "convert-3d":"3D file converter","convert-svg-dxf":"SVG ↔ DXF converter","convert-raster-vector":"Raster ↔ vector","convert-pdf-eps":"PDF and EPS tools",
 "viewer-3d":"3D model viewer","viewer-svg-dxf":"SVG / DXF viewer","viewer-toolpaths":"Toolpath and order viewer","viewer-gcode":"G-code viewer",
 "laser-studio":"Laser Studio workspace","laser-vector":"Vector drawing and editing","laser-text":"Laser text and lettering","laser-raster":"Raster image preparation","laser-vectorize":"Contour tracing and vectorization","laser-layers":"Layer and operation manager","laser-parameters":"Laser parameters","laser-materials":"Material library and test matrix","laser-layout":"Layout and material utilization","laser-kerf":"Kerf and fit compensation","laser-machine":"Machine and workpiece profiles","laser-simulation":"Toolpath preview and simulation","laser-export":"Machine output and G-code export","laser-generators":"Laser cutting generators",
 "origami-papercraft":"Origami and papercraft", "baked-lighting":"Baked lighting", "texture-atlas-tools":"Texture atlas tools",
 "convert-image":"Image converter", "convert-cad":"CAD converter", "convert-3d-batch":"Batch 3D converter",
 "impostor-generator":"Impostor generator", "lod-generator":"LOD generator", "mesh-decimator":"Mesh decimator","mesh-optimizer":"3D asset optimizer",
 "scene-profiler":"Scene and performance profiler", "asset-optimizer":"3D asset optimizer"
 },
 status:"Coming soon", live:"Open tool", soonNote:"This tool is part of the platform roadmap. Its dedicated workspace is being prepared; the feature is not available yet."
};
function language(){try{const saved=localStorage.getItem("studio_3d_lang_v1");if(saved==="en"||saved==="hu")return saved;}catch(_){}return document.documentElement.lang==="en"?"en":"hu";}
function label(item,lang){return lang==="en"?(english.labels[item.id]||item.label):item.label;}
function categoryLabel(cat,lang){return lang==="en"?(english.categories[cat.id]||cat.label):cat.label;}
function itemHref(item){return item.href||("tool.html?tool="+encodeURIComponent(item.id));}
function itemMarkup(item,lang,mobile=false){
 const name=esc(label(item,lang)),live=item.status==="live";
 const cls=mobile?"app-menu-item":"nav-subitem";
 const status=live?(lang==="en"?"Available":"Elérhető"):(lang==="en"?english.status:"Hamarosan");
 const badge='<small class="'+(live?"tool-status-live":"tool-status-soon")+'">'+status+'</small>';
 if(item.action==="ai")return '<a class="'+cls+'" href="studio.html?open=ai">✦ <span>'+name+'</span>'+badge+'</a>';
 if(item.action==="emboss")return '<a class="'+cls+'" href="studio.html?open=emboss">◈ <span>'+name+'</span>'+badge+'</a>';
 if(item.action==="lithophane")return '<a class="'+cls+'" href="studio.html?open=lithophane">▧ <span>'+name+'</span>'+badge+'</a>';
 const icon=live?"⌘":"·";
 return '<a class="'+cls+'" href="'+esc(itemHref(item))+'"><span>'+icon+' '+name+'</span>'+badge+'</a>';
}
function renderMenus(data){
 const lang=language(),desktop=$("dynamicDesktopNav"),mobile=$("dynamicMobileNav");
 if(desktop?.querySelector("[data-workshop-nav]")){ if(mobile?.querySelector("[data-workshop-nav]")) return; }
 if(desktop)desktop.innerHTML=data.categories.map(cat=>'<div class="nav-category"><button type="button" class="studio-nav-link nav-category-toggle" aria-expanded="false" aria-haspopup="true"><span>'+esc(cat.icon)+'</span><span>'+esc(categoryLabel(cat,lang))+'</span><span class="nav-chevron">⌄</span></button><div class="nav-category-menu">'+cat.items.map(x=>itemMarkup(x,lang)).join("")+'</div></div>').join("");
 if(mobile)mobile.innerHTML=data.categories.map(cat=>'<details class="mobile-nav-category"><summary>'+esc(cat.icon)+' <span>'+esc(categoryLabel(cat,lang))+'</span></summary>'+cat.items.map(x=>itemMarkup(x,lang,true)).join("")+'</details>').join("")+'<button type="button" class="app-menu-item mobile-projects-link" id="mobileProjectsBtn">▤ <span>'+(lang==="en"?"Projects":"Projektek")+'</span></button>';
}
async function init(){
 try{
  const res=await fetch("./data/toolDirectory.json?v=tools-20261226-1");if(!res.ok)throw new Error("Directory unavailable");
  const data=await res.json();window.__toolDirectory=data;renderMenus(data);
  const langSelect=$("langSelect");langSelect?.addEventListener("change",()=>setTimeout(()=>renderMenus(data),0));
 }catch(error){console.error("Tool directory:",error);}
}
window.__toolDirectoryReady = (document.readyState==="loading" ? new Promise(resolve=>document.addEventListener("DOMContentLoaded",()=>resolve(init()),{once:true})) : init());
