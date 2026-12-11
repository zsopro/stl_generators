import {fileToDataUrl,processImage} from "./image/imagePipeline.js";
export function getImageWizardOptions(state){
 const graphic=state.mode==="graphic";
 return {maxSide:Number(state.maxSide)||1800,colorMode:"grayscale",brightness:Number(state.brightness)||0,contrast:Number(state.contrast)||0,gamma:Number(state.gamma)||1,dither:graphic&&state.dither==="floyd-steinberg"?"threshold":state.dither,threshold:128};
}
export function validateMachineHints(speed,power){
 const hasSpeed=String(speed??"").trim()!=="",hasPower=String(power??"").trim()!=="";
 const s=hasSpeed?Number(speed):null,p=hasPower?Number(power):null;
 if(hasSpeed&&(!Number.isFinite(s)||s<1||s>30000))throw new Error("A sebesség 1 és 30000 mm/perc közötti érték legyen.");
 if(hasPower&&(!Number.isFinite(p)||p<0||p>100))throw new Error("A teljesítmény 0 és 100% közötti érték legyen.");
 return {speed:s,power:p};
}
const $=id=>document.getElementById(id);
if(typeof document!=="undefined"){
let sourceUrl="",processed=null,originalUrl="",showingOriginal=false,step=1,previewTimer=0,previewSequence=0;
function status(message){$("wizardStatus").textContent=message;}
function setStep(next){
 step=Math.max(1,Math.min(4,next));
 document.querySelectorAll(".wizard-page").forEach(el=>el.classList.toggle("active",Number(el.dataset.step)===step));
 document.querySelectorAll("[data-step-label]").forEach(el=>el.classList.toggle("active",Number(el.dataset.stepLabel)===step));
}
function currentState(){return {mode:document.querySelector('input[name="mode"]:checked')?.value||"photo",maxSide:$("resolution").value,brightness:$("brightness").value,contrast:$("contrast").value,gamma:$("gamma").value,dither:$("dither").value};}
function updatePreview(){
 if(!processed)return;
 $("previewImage").src=showingOriginal?originalUrl:processed.dataUrl;
 $("previewImage").hidden=false;$("previewPlaceholder").hidden=true;
 $("previewState").textContent=showingOriginal?"Eredeti kép":"Feldolgozott";
 $("previewDimensions").textContent=showingOriginal?"Eredeti kép":processed.width+" × "+processed.height+" px";
}
function queueLivePreview(){
 if(!sourceUrl||step!==3)return;
 clearTimeout(previewTimer);
 const request=++previewSequence;
 previewTimer=setTimeout(async()=>{
  try{
   status("Az előnézet frissítése…");
   const next=await processImage(sourceUrl,getImageWizardOptions(currentState()));
   if(request!==previewSequence)return;
   processed=next;showingOriginal=false;updatePreview();
   $("showOriginal").disabled=false;$("showProcessed").disabled=false;
   $("previewState").textContent="Élő előnézet";
   status("Az előnézet frissült. A beállítások tovább módosíthatók.");
  }catch(error){if(request===previewSequence)status(error.message||"Az előnézet frissítése nem sikerült.");}
 },180);
}
async function prepare(){
 if(!sourceUrl)throw new Error("Előbb válassz ki egy képet.");
 validateMachineHints($("speed").value,$("power").value);
 status("A kép feldolgozása folyamatban…");$("previewState").textContent="Feldolgozás…";$("toStep4").disabled=true;
 try{
  processed=await processImage(sourceUrl,getImageWizardOptions(currentState()));
  $("resultMeta").textContent=processed.width+" × "+processed.height+" px · "+processed.dither+" · "+$("laserType").selectedOptions[0].textContent+" · "+$("material").selectedOptions[0].textContent+" · saját jegyzet: "+(hints.speed==null?"sebesség nincs megadva":hints.speed+" mm/perc")+", "+(hints.power==null?"teljesítmény nincs megadva":hints.power+"%");
  $("downloadImage").disabled=false;$("showOriginal").disabled=false;$("showProcessed").disabled=false;showingOriginal=false;updatePreview();status("Elkészült az előnézet. Ellenőrizd a képet, majd exportáld a PNG-t.");setStep(4);
 }catch(error){status(error.message||"A kép feldolgozása nem sikerült.");throw error;}
 finally{$("toStep4").disabled=false;}
}
$("sourceFile").addEventListener("change",async event=>{
 const file=event.target.files?.[0];if(!file)return;
 try{status("Kép beolvasása…");sourceUrl=await fileToDataUrl(file);originalUrl=sourceUrl;processed=null;$("fileName").textContent=file.name;$("toStep2").disabled=false;$("previewImage").src=sourceUrl;$("previewImage").hidden=false;$("previewPlaceholder").hidden=true;$("previewState").textContent="Eredeti kép";$("previewDimensions").textContent="Eredeti méret – feldolgozás után jelenik meg.";status("A kép betöltve. Léphetsz tovább.");}
 catch(error){sourceUrl="";$("toStep2").disabled=true;status(error.message);}
});
$("toStep2").onclick=()=>setStep(2);$("toStep3").onclick=()=>{setStep(3);queueLivePreview();};
document.querySelectorAll("[data-back]").forEach(button=>button.addEventListener("click",()=>setStep(Number(button.dataset.back))));
document.querySelectorAll('input[name="mode"]').forEach(input=>input.addEventListener("change",()=>{document.querySelectorAll(".mode-card").forEach(card=>card.classList.toggle("selected",card.contains(input)));if(input.value==="graphic")$("dither").value="threshold";else $("dither").value="floyd-steinberg";}));
for(const id of ["brightness","contrast","gamma"])$(id).addEventListener("input",()=>{$(id+"Value").textContent=id==="gamma"?Number($(id).value).toFixed(1):$(id).value;queueLivePreview();});
for(const id of ["laserType","material","speed","power","resolution","dither"])$(id).addEventListener("change",queueLivePreview);
for(const id of ["speed","power"])$(id).addEventListener("input",queueLivePreview);
$("toStep4").onclick=()=>prepare().catch(()=>{});
$("showOriginal").onclick=()=>{showingOriginal=true;updatePreview();};$("showProcessed").onclick=()=>{showingOriginal=false;updatePreview();};
$("downloadImage").onclick=()=>{if(!processed)return;const link=document.createElement("a");link.href=processed.dataUrl;link.download="laser-elokeszitett-kep.png";link.click();status("A feldolgozott PNG exportálása elindult.");};
$("showOriginal").disabled=false;$("showProcessed").disabled=true;
const originalChange=$("sourceFile");originalChange.addEventListener("change",()=>{$("showOriginal").disabled=!sourceUrl;$("showProcessed").disabled=!processed;});
}
