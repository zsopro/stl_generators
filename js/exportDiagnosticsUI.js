import { buildExportDiagnostics } from "./exportDiagnostics.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";
import { validateThreeMFBlob } from "./threeMFValidator.js";

function ensureDialog() {
  let dialog=document.getElementById("studioDiagnosticsDialog");
  if(dialog) return dialog;
  dialog=document.createElement("dialog"); dialog.id="studioDiagnosticsDialog"; dialog.className="modal-dialog";
  dialog.style.cssText="width:min(980px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);padding:0;border:1px solid var(--border-subtle);border-radius:16px;background:var(--bg-panel);color:var(--text-main);overflow:hidden;";
  dialog.innerHTML=`<style>
    #studioDiagnosticsDialog .diagnostics-card{width:100%;max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden}
    #studioDiagnosticsDialog .diagnostics-header{position:sticky;top:0;z-index:2;flex:0 0 auto;background:var(--bg-panel);padding:12px 18px;gap:16px}
    #studioDiagnosticsDialog .diagnostics-body{min-height:0;overflow:auto;padding:12px 18px 16px}
    #studioDiagnosticsDialog #studioDiagnosticsResults{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0}
    #studioDiagnosticsDialog #studioDiagnosticsResults li{min-width:0;padding:8px 10px!important;margin:0!important;border-radius:9px;font-size:13px;overflow-wrap:anywhere}
    #studioDiagnosticsDialog #studioDiagnosticsResults li strong{font-size:13px;line-height:1.3}
    #studioDiagnosticsDialog #studioDiagnosticsResults li div{font-size:12px!important;line-height:1.35}
    #studioDiagnosticsDialog #studioDiagnosticsSummary{font-size:13px;line-height:1.4;overflow-wrap:anywhere}
    #studioDiagnosticsDialog .diagnostics-note{font-size:11px;line-height:1.35;margin:8px 0 0;opacity:.7}
    #studioDiagnosticsDialog .diagnostics-close{flex:0 0 auto;min-width:38px;min-height:38px;font-size:20px}
    @media(max-width:640px){
      #studioDiagnosticsDialog{width:calc(100vw - 24px)!important;max-height:calc(100dvh - 24px)!important}
      #studioDiagnosticsDialog .diagnostics-card{max-height:calc(100dvh - 24px)}
      #studioDiagnosticsDialog .diagnostics-header{padding:9px 12px}
      #studioDiagnosticsDialog .diagnostics-body{padding:9px 12px 12px}
      #studioDiagnosticsDialog #studioDiagnosticsResults{grid-template-columns:1fr;gap:6px;margin:8px 0}
      #studioDiagnosticsDialog #studioDiagnosticsResults li{padding:7px 9px!important}
    }
  </style><div class="modal-card diagnostics-card">
    <div class="modal-header diagnostics-header"><div><h3>Studio Diagnostics</h3><p>Modell- és export-visszaellenőrzés</p></div><button type="button" id="studioDiagnosticsClose" class="icon-btn diagnostics-close" aria-label="Bezárás">✕</button></div>
    <div class="modal-body diagnostics-body"><div id="studioDiagnosticsSummary" aria-live="polite">Ellenőrzés folyamatban…</div><ol id="studioDiagnosticsResults" style="list-style:none;padding:0"></ol><p class="diagnostics-note">A fájlszintű ellenőrzés nem helyettesíti a külső szeletelőprogramokkal végzett kompatibilitási próbát.</p></div></div>`;
    <div class="modal-header"><div><h3>Studio Diagnostics</h3><p>Modell- és export-visszaellenőrzés</p></div><button type="button" id="studioDiagnosticsClose" class="icon-btn" aria-label="Bezárás">✕</button></div>
    <div class="modal-body"><div id="studioDiagnosticsSummary" aria-live="polite">Ellenőrzés folyamatban…</div><ol id="studioDiagnosticsResults" style="list-style:none;padding:0;margin:14px 0"></ol><p style="font-size:12px;opacity:.7">A fájlszintű ellenőrzés nem helyettesíti a külső szeletelőprogramokkal végzett kompatibilitási próbát.</p></div></div>`;
  document.body.append(dialog);
  dialog.querySelector("#studioDiagnosticsClose").addEventListener("click",()=>dialog.close());
  return dialog;
}
function downloadBlob(blob,filename){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2500);
}
function showResults(dialog,checks,filename){
  const list=dialog.querySelector("#studioDiagnosticsResults");list.replaceChildren();
  let passed=0,warned=0,failed=0;
  for(const check of checks){
    if(check.status==="pass")passed++;else if(check.status==="warn")warned++;else failed++;
    const li=document.createElement("li");li.style.cssText="padding:8px 10px;margin:0;border-radius:9px;background:rgba(127,140,165,.12);border-left:4px solid "+(check.status==="pass"?"#39b982":check.status==="warn"?"#e0ad45":"#e05c68");
    const title=document.createElement("strong");title.textContent=(check.status==="pass"?"✓ ":check.status==="warn"?"⚠ ":"✕ ")+check.name;
    const detail=document.createElement("div");detail.textContent=check.detail||"";detail.style.cssText="font-size:13px;opacity:.78;margin-top:3px";
    li.append(title,detail);list.append(li);
  }
  dialog.querySelector("#studioDiagnosticsSummary").textContent=`${failed?"HIBA – export nem tölthető le":warned?"Figyelmeztetéssel sikeres":"Sikeres ellenőrzés"} · ${passed} sikeres · ${warned} figyelmeztetés · ${failed} hiba · ${filename}`;
}
async function runExport(app,format){
  if(!app.latestModelData)return;
  const dialog=ensureDialog(),summary=dialog.querySelector("#studioDiagnosticsSummary"),list=dialog.querySelector("#studioDiagnosticsResults");
  summary.textContent="A modell és az exportfájl ellenőrzése folyamatban…";list.replaceChildren();
  if(!dialog.open)dialog.showModal();
  try{
    const target=document.getElementById("ctrl3mfTarget")?.value||"bambu";
    const name=app.state.mode+"_"+app.state.shapeId+"_"+Math.round(app.latestModelData.widthMm)+"x"+Math.round(app.latestModelData.heightMm)+"mm";
    const filename=name+(format==="stl"?".stl":"_"+target+".3mf");
    const report=await buildExportDiagnostics(app.latestModelData,format,{
      createBlob:()=>format==="stl"
        ? exportSolidModelToBinarySTL(app.latestModelData,filename,{download:false})
        : exportSolidModelTo3MF(app.latestModelData,filename,target,app.state.printColorMode,{download:false}),
      validate3mf:validateThreeMFBlob,
      onProgress:(checks,message)=>{showResults(dialog,checks,"");summary.textContent=message+" · "+checks.length+" vizsgálat";}
    });
    showResults(dialog,report.checks,filename);
    if(report.checks.some(check=>check.status==="fail"))throw new Error("A visszaellenőrzés blokkoló hibát talált.");
    downloadBlob(report.blob,filename);
  }catch(error){
    const li=document.createElement("li");li.textContent="✕ Export megszakítva: "+(error?.message||error);li.style.cssText="padding:12px;color:#ff8790";list.append(li);
    summary.textContent="Sikertelen ellenőrzés – a fájl letöltése blokkolva.";
  }
}
export function bindExportDiagnostics(app){
  document.getElementById("ctrlExportStlBtn")?.addEventListener("click",()=>runExport(app,"stl"));
  document.getElementById("ctrlExport3mfBtn")?.addEventListener("click",()=>runExport(app,"3mf"));
}
