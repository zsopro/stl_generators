const GEMINI_URL = "https://gemini.google.com/app";
let dialog = null;
let currentPrompt = "";

function makePrompt({ title, checks, selected, context }) {
  const rows = (checks || []).map((item, index) =>
    `${index + 1}. [${item.status || "ismeretlen"}] ${item.name || "Vizsgálat"}: ${item.detail || "Nincs részlet."}`
  );
  return [
    "3D hálódiagnosztikai szakértői konzultációt kérek.",
    "Feladatod kizárólag elemzés és tanácsadás. Ne állítsd, hogy módosítottad vagy megjavítottad a fájlt vagy a hálót.",
    "Ne kérj automatikus fájlfeltöltést. Csak az alábbi diagnosztikai szöveg áll rendelkezésedre.",
    "",
    "Munkafelület: " + (context || "3D STL Stúdió – háló importálás és javítás"),
    "Probléma: " + (title || "Hálódiagnosztikai eredmény"),
    selected ? "Kiemelt vizsgálat: " + (selected.name || "") + " – " + (selected.detail || "") : "",
    "",
    "Teljes vizsgálati eredmény:",
    ...(rows.length ? rows : ["Nincs részletes vizsgálati lista."]),
    "",
    "Kérlek, magyarázd el közérthetően a hiba okát és következményét, rangsorold a lehetséges okokat, majd adj konkrét, ellenőrizhető javítási javaslatokat. Térj ki arra is, milyen kockázata van az egyes javításoknak, és milyen utóellenőrzések szükségesek. Ne javasolj olyan módosítást, amelynek helyessége nem ellenőrizhető."
  ].filter(Boolean).join("\n");
}

function ensureDialog() {
  if (dialog) return dialog;
  const style = document.createElement("style");
  style.textContent = `
    #diagnosticHelpCenter{width:min(1120px,calc(100vw - 20px));height:min(820px,calc(100dvh - 20px));max-width:none;max-height:none;padding:0;border:1px solid #43536b;border-radius:16px;background:#111c2c;color:#edf2fa;overflow:hidden}
    #diagnosticHelpCenter::backdrop{background:#020617c9}
    #diagnosticHelpCenter .dhc-shell{height:100%;display:flex;flex-direction:column;min-height:0}
    #diagnosticHelpCenter .dhc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid #334155}
    #diagnosticHelpCenter .dhc-head h2{font-size:1.05rem;margin:0}#diagnosticHelpCenter .dhc-head p{font-size:.76rem;color:#aab8ca;margin:4px 0 0}
    #diagnosticHelpCenter button{border:1px solid #52647d;border-radius:8px;background:#26364d;color:#f5f7fb;padding:8px 11px;font:inherit;font-size:.78rem;cursor:pointer}
    #diagnosticHelpCenter button:disabled{opacity:.4;cursor:not-allowed}
    #diagnosticHelpCenter .dhc-toolbar{display:flex;flex-wrap:wrap;gap:7px;padding:9px 12px;border-bottom:1px solid #334155}
    #diagnosticHelpCenter .dhc-main{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:12px;padding:12px;min-height:0;flex:1}
    #diagnosticHelpCenter .dhc-browser{display:flex;flex-direction:column;min-height:0;border:1px solid #334155;border-radius:10px;overflow:hidden;background:#0b1220}
    #diagnosticHelpCenter .dhc-browser iframe{border:0;width:100%;height:100%;min-height:260px;background:#fff}
    #diagnosticHelpCenter .dhc-side{display:flex;flex-direction:column;gap:9px;min-height:0}
    #diagnosticHelpCenter .dhc-side p{font-size:.78rem;color:#b8c5d6;line-height:1.5;margin:0}
    #diagnosticHelpCenter textarea{width:100%;flex:1;min-height:180px;resize:vertical;border:1px solid #43536b;border-radius:9px;background:#0b1220;color:#e5edf8;padding:10px;font:12px/1.5 ui-monospace,monospace}
    #diagnosticHelpCenter .dhc-actions{display:flex;flex-wrap:wrap;gap:7px}
    #diagnosticHelpCenter .dhc-note{font-size:.7rem!important;color:#e9c98b!important}
    @media(max-width:700px){#diagnosticHelpCenter{width:calc(100vw - 12px);height:calc(100dvh - 12px)}#diagnosticHelpCenter .dhc-main{grid-template-columns:1fr;grid-template-rows:minmax(180px,1fr) minmax(220px,.9fr);overflow:auto}#diagnosticHelpCenter .dhc-browser iframe{min-height:180px}}
  `;
  document.head.append(style);
  dialog = document.createElement("dialog");
  dialog.id = "diagnosticHelpCenter";
  dialog.innerHTML = `
    <div class="dhc-shell">
      <header class="dhc-head"><div><h2>Diagnosztikai Segítségközpont</h2><p>AI-szakértői tanácsadás – a modell módosítása nélkül</p></div><button type="button" data-action="close" aria-label="Bezárás">✕</button></header>
      <nav class="dhc-toolbar" aria-label="Böngésző eszköztár">
        <button type="button" data-action="back" title="Vissza">← Vissza</button><button type="button" data-action="forward" title="Előre">Előre →</button><button type="button" data-action="reload" title="Frissítés">↻ Frissítés</button><button type="button" data-action="external">Külső böngészőben megnyitás</button>
      </nav>
      <div class="dhc-main">
        <section class="dhc-browser"><iframe title="Külső AI szakértői oldal" src="about:blank" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe></section>
        <section class="dhc-side">
          <p>A prompt csak a kiválasztott hiba és az ellenőrzési eredmények szövegét tartalmazza. Fájl, geometria és automatikus feltöltés nincs.</p>
          <textarea aria-label="Szakértői prompt"></textarea>
          <div class="dhc-actions"><button type="button" data-action="copy">Diagnosztikai prompt másolása</button><button type="button" data-action="open-gemini">Gemini megnyitása</button></div>
          <p class="dhc-note">Ha a Gemini nem jelenik meg itt, vagy a beágyazást a szolgáltató tiltja, nyisd meg külső böngészőben. A promptot külön kell bemásolnod és elküldened.</p>
          <p class="dhc-status" role="status" aria-live="polite"></p>
        </section>
      </div>
    </div>`;
  document.body.append(dialog);
  const frame = dialog.querySelector("iframe");
  const status = dialog.querySelector(".dhc-status");
  dialog.querySelector('[data-action="close"]').addEventListener("click", () => dialog.close());
  dialog.querySelector('[data-action="back"]').addEventListener("click", () => { try { frame.contentWindow.history.back(); } catch {} });
  dialog.querySelector('[data-action="forward"]').addEventListener("click", () => { try { frame.contentWindow.history.forward(); } catch {} });
  dialog.querySelector('[data-action="reload"]').addEventListener("click", () => { frame.src = frame.src; });
  dialog.querySelector('[data-action="external"]').addEventListener("click", () => window.open(GEMINI_URL, "_blank", "noopener"));
  dialog.querySelector('[data-action="open-gemini"]').addEventListener("click", () => {
    window.open(GEMINI_URL, "_blank", "noopener");
    status.textContent = "A Gemini megnyílt külön lapon. Másold be a promptot, majd te döntsd el, elküldöd-e.";
  });
  dialog.querySelector('[data-action="copy"]').addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(currentPrompt); status.textContent = "A diagnosztikai prompt a vágólapra került."; }
    catch { const area = dialog.querySelector("textarea"); area.focus(); area.select(); status.textContent = "A böngésző nem engedte a vágólap használatát; a prompt kijelölve, másold ki kézzel."; }
  });
  return dialog;
}

export function openDiagnosticHelpCenter({ title, checks = [], selected = null, context } = {}) {
  const d = ensureDialog();
  currentPrompt = makePrompt({ title, checks, selected, context });
  d.querySelector("textarea").value = currentPrompt;
  d.querySelector(".dhc-status").textContent = "A szakértői oldal betöltése megkísérelhető. A prompt elküldése minden esetben a te döntésed.";
  const frame = d.querySelector("iframe");
  if (frame.src === "about:blank") frame.src = GEMINI_URL;
  if (!d.open) d.showModal();
}
