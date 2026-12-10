const GEMINI_URL = "https://gemini.google.com/app";
let dialog = null;
let currentPrompt = "";

function makePrompt({ title, checks, selected, context }) {
  const failed = (checks || []).filter(item => item.status === "fail");
  const rows = failed.map((item, index) =>
    `${index + 1}. [hiba] ${item.name || "Vizsgálat"}: ${item.detail || "Nincs részlet."}`
  );
  return [
    "3D hálódiagnosztikai szakértői konzultációt kérek.",
    "Kizárólag elemzést és tanácsot adj. Ne állítsd, hogy módosítottad vagy megjavítottad a fájlt vagy a hálót.",
    "Ne kérj automatikus fájlfeltöltést. Csak az alábbi diagnosztikai szöveg áll rendelkezésedre.",
    "",
    "Munkafelület: " + (context || "3D STL Stúdió – háló importálás és javítás"),
    "Probléma: " + (title || "Hálódiagnosztikai hiba"),
    selected ? "Kiemelt hiba: " + (selected.name || "") + " – " + (selected.detail || "") : "",
    "",
    "Hibásnak értékelt vizsgálatok:",
    ...(rows.length ? rows : ["Nincs további hibás vizsgálati tétel."]),
    "",
    "Magyarázd el közérthetően a hiba okát és következményét, rangsorold a lehetséges okokat, majd adj konkrét, ellenőrizhető javítási javaslatokat. Térj ki a kockázatokra és az utóellenőrzésekre is. A tényleges javítást a 3D STL Stúdió saját ellenőrzött javítómotorja végzi."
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
    #diagnosticHelpCenter .dhc-toolbar{display:flex;flex-wrap:wrap;gap:7px;padding:9px 12px;border-bottom:1px solid #334155}
    #diagnosticHelpCenter .dhc-main{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:12px;padding:12px;min-height:0;flex:1}
    #diagnosticHelpCenter .dhc-browser{display:flex;flex-direction:column;min-height:0;border:1px solid #334155;border-radius:10px;overflow:hidden;background:#0b1220}
    #diagnosticHelpCenter .dhc-browser iframe{border:0;width:100%;height:100%;min-height:260px;background:#fff}
    #diagnosticHelpCenter .dhc-side{display:flex;flex-direction:column;gap:12px;min-height:0}
    #diagnosticHelpCenter .dhc-side p{font-size:.78rem;color:#b8c5d6;line-height:1.5;margin:0}
    #diagnosticHelpCenter .dhc-fallback{display:inline-block;color:#9fd0ff;text-decoration:underline;font-size:.84rem;line-height:1.5}
    #diagnosticHelpCenter .dhc-note{font-size:.7rem!important;color:#e9c98b!important}
    @media(max-width:700px){#diagnosticHelpCenter{width:calc(100vw - 12px);height:calc(100dvh - 12px)}#diagnosticHelpCenter .dhc-main{grid-template-columns:1fr;grid-template-rows:minmax(180px,1fr) auto;overflow:auto}#diagnosticHelpCenter .dhc-browser iframe{min-height:180px}}
  `;
  document.head.append(style);
  dialog = document.createElement("dialog");
  dialog.id = "diagnosticHelpCenter";
  dialog.innerHTML = `
    <div class="dhc-shell">
      <header class="dhc-head"><div><h2>Diagnosztikai Segítségközpont</h2><p>AI-szakértői tanácsadás – a modell módosítása nélkül</p></div><button type="button" data-action="close" aria-label="Bezárás">✕</button></header>
      <nav class="dhc-toolbar" aria-label="Böngésző eszköztár">
        <button type="button" data-action="back">← Vissza</button><button type="button" data-action="forward">Előre →</button><button type="button" data-action="reload">↻ Frissítés</button><button type="button" data-action="external">Külső böngészőben megnyitás</button>
      </nav>
      <div class="dhc-main">
        <section class="dhc-browser"><iframe title="Külső AI szakértői oldal" src="about:blank" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe></section>
        <section class="dhc-side">
          <p>A prompt a kiválasztott hibás vizsgálatot és a többi hibás diagnosztikai tételt tartalmazza. Fájlt és geometriai adatot nem küld.</p>
          <a class="dhc-fallback" data-action="prompt-link" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Ha a beágyazott oldal nem tölt be: megnyitás Geminiben a diagnosztikai prompttal ↗</a>
          <p class="dhc-note">A link a diagnosztikai szöveget előtölti. A Gemini külső működése böngésző- és szolgáltatásfüggő lehet; a prompt elküldését te hagyod jóvá.</p>
          <p class="dhc-status" role="status" aria-live="polite"></p>
        </section>
      </div>
    </div>`;
  document.body.append(dialog);
  const frame = dialog.querySelector("iframe");
  dialog.querySelector('[data-action="close"]').addEventListener("click", () => dialog.close());
  dialog.querySelector('[data-action="back"]').addEventListener("click", () => { try { frame.contentWindow.history.back(); } catch {} });
  dialog.querySelector('[data-action="forward"]').addEventListener("click", () => { try { frame.contentWindow.history.forward(); } catch {} });
  dialog.querySelector('[data-action="reload"]').addEventListener("click", () => { frame.src = frame.src; });
  dialog.querySelector('[data-action="external"]').addEventListener("click", () => window.open(GEMINI_URL, "_blank", "noopener"));
  return dialog;
}

export function openDiagnosticHelpCenter({ title, checks = [], selected = null, context } = {}) {
  const d = ensureDialog();
  currentPrompt = makePrompt({ title, checks, selected, context });
  d.querySelector('[data-action="prompt-link"]').href = GEMINI_URL + "?q=" + encodeURIComponent(currentPrompt);
  d.querySelector(".dhc-status").textContent = "Ha a beágyazott oldal nem jelenik meg, használd a Gemini-promptos hivatkozást.";
  const frame = d.querySelector("iframe");
  if (frame.src === "about:blank") frame.src = GEMINI_URL;
  if (!d.open) d.showModal();
}
