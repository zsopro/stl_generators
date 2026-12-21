const fileInput=document.getElementById("photoFile");
const sourceImage=document.getElementById("sourceImage");
const empty=document.querySelector(".prs-empty");
const fileName=document.getElementById("photoFileName");
const startButton=document.getElementById("startRepair");
const clearButton=document.getElementById("clearPhoto");
const status=document.getElementById("processingStatus");
let activeUrl=null;
function clearPhoto(){if(activeUrl){URL.revokeObjectURL(activeUrl);activeUrl=null;}sourceImage.removeAttribute("src");sourceImage.hidden=true;empty.hidden=false;fileName.textContent="Még nincs betöltött kép.";startButton.disabled=true;clearButton.disabled=true;status.textContent="Tölts be egy fényképet a kezdéshez.";fileInput.value="";}
fileInput.addEventListener("change",()=>{const file=fileInput.files?.[0];if(!file)return;if(!/^image\/(jpeg|png|webp|bmp)$/i.test(file.type)){status.textContent="Nem támogatott fájlformátum.";fileInput.value="";return;}if(file.size>30*1024*1024){status.textContent="A kép legfeljebb 30 MB lehet.";fileInput.value="";return;}if(activeUrl)URL.revokeObjectURL(activeUrl);activeUrl=URL.createObjectURL(file);sourceImage.onload=()=>{sourceImage.hidden=false;empty.hidden=true;startButton.disabled=true;clearButton.disabled=false;fileName.textContent=file.name+" · "+sourceImage.naturalWidth+" × "+sourceImage.naturalHeight;status.textContent="A kép betöltve. A PHR-00 felület előnézetre kész; a javító motor a PHR-01-ben készül."};sourceImage.onerror=()=>{status.textContent="A kiválasztott kép nem olvasható be.";clearPhoto();};sourceImage.src=activeUrl;});
clearButton.addEventListener("click",clearPhoto);
function syncDependencies(changed){
 const colorize=document.getElementById("colorizeToggle");
 const repair=document.getElementById("repairToggle");
 const detail=document.getElementById("detailToggle");
 if(colorize.checked){repair.checked=true;detail.checked=true;}
}
document.querySelectorAll(".prs-toggle input").forEach(toggle=>toggle.addEventListener("change",()=>syncDependencies(toggle)));
window.addEventListener("beforeunload",()=>{if(activeUrl)URL.revokeObjectURL(activeUrl);});
