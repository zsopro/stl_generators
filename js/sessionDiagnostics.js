/* STL Generators – adatminimalizált kliensdiagnosztika.
 * Ideiglenes munkamenet- és nézetváltási hibák vizsgálatára, később bővíthető.
 * Nem rögzít jelszót, űrlapértéket, oldalankénti szöveget vagy teljes URL-queryt.
 */
(() => {
  "use strict";
  const KEY = "stlGeneratorsDiagnosticsV1";
  const LIMIT = 240;

  function environment() {
    return {
      path: location.pathname,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      screen: { width: window.screen?.width || null, height: window.screen?.height || null },
      devicePixelRatio: window.devicePixelRatio || 1,
      visibility: document.visibilityState,
      coarsePointer: window.matchMedia?.("(pointer: coarse)")?.matches ?? null
    };
  }

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (_) {
      return [];
    }
  }

  function record(event, details = {}) {
    const entry = {
      at: new Date().toISOString(),
      event,
      ...environment(),
      ...details
    };
    try {
      const entries = read();
      entries.push(entry);
      localStorage.setItem(KEY, JSON.stringify(entries.slice(-LIMIT)));
    } catch (_) {
      // A diagnosztika tárolási hibája nem befolyásolhatja a munkamenetet.
    }
    try { console.info("[STL Diagnostics]", entry); } catch (_) {}
    return entry;
  }

  function getEvents() {
    return read();
  }

  function exportJSON() {
    return JSON.stringify(read(), null, 2);
  }

  function clear() {
    try { localStorage.removeItem(KEY); return true; } catch (_) { return false; }
  }

  window.STLSessionDiagnostics = Object.freeze({ record, getEvents, exportJSON, clear });
  record("page-load");


  // Capture uncaught runtime failures without recording user-entered values.
  window.addEventListener("error", event => {
    record("runtime-error", {
      message: String(event.message || "Unknown error").slice(0, 500),
      source: event.filename ? String(event.filename).split("?")[0].slice(-180) : null,
      line: Number(event.lineno) || null,
      column: Number(event.colno) || null,
      stack: event.error?.stack ? String(event.error.stack).slice(0, 1800) : null
    });
  });
  window.addEventListener("unhandledrejection", event => {
    const reason = event.reason;
    record("unhandled-rejection", {
      message: String(reason?.message || reason || "Unhandled promise rejection").slice(0, 500),
      stack: reason?.stack ? String(reason.stack).slice(0, 1800) : null
    });
  });

  window.addEventListener("pageshow", event => {
    record("pageshow", { persisted: Boolean(event.persisted) });
  });
  window.addEventListener("pagehide", event => {
    record("pagehide", { persisted: Boolean(event.persisted) });
  });
  window.addEventListener("resize", () => {
    record("viewport-resize");
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    record("visibility-change");
  });
  document.addEventListener("click", event => {
    const target = event.target?.closest?.("[data-workshop-nav], .workshop-trigger, .workshop-category, .workshop-back, .workshop-close, .workshop-tool, [data-workshop-action]");
    if (!target) return;
    record("workshop-ui-click", {
      target: target.matches(".workshop-trigger") ? "trigger" :
        target.matches(".workshop-category") ? "category" :
        target.matches(".workshop-back") ? "back" :
        target.matches(".workshop-close") ? "close" :
        target.matches(".workshop-tool") ? "tool" : "workshop-host",
      host: target.closest("[data-workshop-nav]")?.dataset.workshopNav || null,
      categoryId: target.dataset.category || target.closest("[data-category]")?.dataset.category || null,
      action: target.dataset.workshopAction || null,
      href: target.matches("a[href]") ? target.getAttribute("href") : null
    });
  }, true);

  // Observe Workshop hosts so a failed module can still be diagnosed from DOM changes.
  const workshopObserver = new MutationObserver(records => {
    for (const mutation of records) {
      const host = mutation.target.closest?.("[data-workshop-nav]");
      if (!host) continue;
      record("workshop-dom-change", {
        host: host.dataset.workshopNav || null,
        childCount: host.childElementCount,
        triggerPresent: Boolean(host.querySelector(".workshop-trigger")),
        panelPresent: Boolean(host.querySelector(".workshop-panel")),
        categoryCount: host.querySelectorAll(".workshop-category").length,
        toolCount: host.querySelectorAll(".workshop-tool").length
      });
    }
  });
  document.querySelectorAll("[data-workshop-nav]").forEach(host => {
    workshopObserver.observe(host, { childList: true, subtree: true });
  });

  document.addEventListener("click", event => {
    const link = event.target?.closest?.("a[href]");
    if (!link) return;
    let destination = null;
    try {
      const url = new URL(link.href, location.href);
      if (url.origin === location.origin) destination = url.pathname;
    } catch (_) {}
    if (destination) record("internal-link-click", { destination });
  }, true);
})();
