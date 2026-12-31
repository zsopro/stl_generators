import { analyzeSvgForDxf,convertVectorAnalysisToDxf } from "./svgToDxf.js";
import { bindFilePicker,createStatus,createSvgPreview,nextPaint,renderReport,replaceExtension } from "./converterUi.js";
import { downloadBlob } from "../core/downloadBlob.js";
const $=id=>document.getElementById(id);
const status=createStatus($("status")),preview=createSvgPreview([$("thumbnail"),$("viewer")],"SVG geometriai előnézet");
const initialMetrics=[...$("metrics").children].map(node=>node.cloneNode(true));
let source="",fileName="",analysis=null,revision=0;
const report=items=>renderReport($("report"),items);
const isClosed=o=>!!o.closed||o.type==="polygon"||o.type==="compoundPath";
const isBlocked=()=>!analysis||analysis.warningDetails.length>0||!analysis.objectCount;
function updateExport(){$("export").disabled=isBlocked()||(analysis.reviewWarnings.length>0&&!$("acceptLossy").checked);}
function reset(){
 revision++;source="";analysis=null;preview.clear();
 $("analyze").disabled=true;$("export").disabled=true;$("lossyConsentWrap").hidden=true;$("acceptLossy").checked=false;
 $("sourceStats").textContent="Még nincs elemzett fájl.";$("report").replaceChildren();$("metrics").replaceChildren(...initialMetrics.map(node=>node.cloneNode(true)));
}
function renderStats(d){
 const row=(label,value)=>{const p=document.createElement("p"),b=document.createElement("b");b.textContent=value;p.append(label+": ",b);return p;};
 $("sourceStats").replaceChildren(
  row("Méret",d.widthMm.toFixed(3)+" × "+d.heightMm.toFixed(3)+" mm"),row("Objektumok",String(d.objectCount)),
  row("Elemek",Object.entries(d.counts).map(([k,v])=>k+": "+v).join(", ")||"—"),row("SVG elemek",[...new Set(d.elements)].join(", ")||"—"));
 const closed=d.objects.filter(isClosed).length;
 const stats=[[String(d.objectCount),"Objektum"],[closed+" / "+(d.objects.length-closed),"Zárt / nyitott"],[d.widthMm.toFixed(1)+" × "+d.heightMm.toFixed(1),"Méret (mm)"],["R2000","DXF verzió · inch"]];
 $("metrics").replaceChildren(...stats.map(([value,label])=>{const box=document.createElement("div"),strong=document.createElement("strong"),small=document.createElement("small");box.className="sdx-stat";strong.textContent=value;small.textContent=label;box.append(strong,small);return box;}));
}
bindFilePicker({
 button:$("openSvg"),input:$("svgFile"),maxMiB:20,
 accepts:file=>/\.svg$/i.test(file.name)||file.type==="image/svg+xml",
 rejectMessage:"A kiválasztott fájl nem SVG. Válassz .svg kiterjesztésű vagy image/svg+xml típusú fájlt.",
 onSelect(file){reset();fileName=file.name;$("fileName").textContent=file.name;status("Fájl beolvasása…");},
 onLoad(text){source=text;preview.show(source);$("analyze").disabled=false;status("A fájl betöltődött. Indítsd el az elemzést.");},
 onError(error){status(error.message,"error");}
});
$("analyze").addEventListener("click",async()=>{
 const current=revision;$("analyze").disabled=true;$("export").disabled=true;status("Elemzés folyamatban…");await nextPaint();if(current!==revision)return;
 try{
  analysis=analyzeSvgForDxf(source);renderStats(analysis);
  const issues=analysis.warningDetails.map(w=>({severity:"blocking",code:w.code||"SVG_FEATURE_NOT_PRESERVED",element:w.element+(w.id?"#"+w.id:""),message:w.message,action:"Javítsd vagy távolítsd el a jelzett elemet."})).concat(analysis.reviewWarnings);
  if(!analysis.objectCount)issues.push({severity:"blocking",code:"SVG_EMPTY_GEOMETRY",element:"SVG",message:"Nem található exportálható vektorgeometria.",action:"Ellenőrizd a fájl tartalmát."});
  $("lossyConsentWrap").hidden=isBlocked()||!analysis.reviewWarnings.length;$("acceptLossy").checked=false;
  report(issues);updateExport();
  if(isBlocked())status("Az elemzés befejeződött, de az export blokkolt. A jelentés részletezi az okokat.","error");
  else if(analysis.reviewWarnings.length)status("A geometria exportálható, de a jelentésben jelzett kompromisszumokat külön jóvá kell hagynod.");
  else status("Az elemzés sikeres. A geometria exportálásra kész.","success");
 }catch(error){
  analysis=null;$("export").disabled=true;$("lossyConsentWrap").hidden=true;
  report([{severity:"blocking",code:error.name||"SVG_PARSE_ERROR",element:"SVG",message:error.message||"Ismeretlen SVG feldolgozási hiba.",action:"Ellenőrizd az XML-szerkezetet, a viewBox és méretadatokat, majd próbáld újra."}]);
  status("Az SVG elemzése nem sikerült: "+(error.message||"Ismeretlen feldolgozási hiba."),"error");
 }finally{$("analyze").disabled=false;}
});
$("export").addEventListener("click",()=>{
 try{
  if(!analysis)throw new Error("Előbb futtasd le a konverzió előtti elemzést.");
  const out=convertVectorAnalysisToDxf(analysis,{acceptLossy:$("acceptLossy").checked}),size=b=>b.width.toFixed(3)+" × "+b.height.toFixed(3)+" mm";
  downloadBlob(new Blob([out.content],{type:"application/dxf"}),replaceExtension(fileName,/\.svg$/i,".dxf"));
  report([
   {severity:"success",code:"DXF_VALIDATED",element:"DXF R2000",message:"Az exportált fájl szerkezeti és geometriai ellenőrzése sikeres.",action:"A DXF inch egységű; a forrás geometriai kiterjedése mm-ben ellenőrizve."},
   {severity:"success",code:"GEOMETRY_EXTENTS",element:"Méretellenőrzés",message:"Forrás: "+size(out.validation.sourceBoundsMm)+"; export: "+size(out.validation.outputBoundsMm)+".",action:"A fizikai geometriai méret megőrzése 0,02 mm tolerancián belül igazolt."}
  ]);
  status("A DXF export és az export utáni szerkezeti és geometriai ellenőrzés sikeres.","success");
 }catch(error){
  report(error.issues||[{severity:"blocking",code:error.code||error.name||"DXF_EXPORT_ERROR",element:"DXF",message:error.message||"Ismeretlen DXF export hiba.",action:"Ellenőrizd a forrásfájlt, majd futtasd újra az elemzést."}]);
  status("A DXF export nem sikerült: "+(error.message||"Ismeretlen hiba."),"error");
 }
});
$("acceptLossy").addEventListener("change",updateExport);
