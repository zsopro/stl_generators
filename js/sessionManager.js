/* STL Generators – központi, ideiglenes munkamenet-kezelő.
 * A scriptet klasszikus (nem async/defer) scriptként, a <head>-ben kell betölteni.
 * A parser addig nem kezdi el felépíteni az oldal törzsét, amíg az ellenőrzés le nem fut.
 * FIGYELEM: statikus GitHub Pages környezetben ez kliensoldali kényelmi kapu, nem biztonsági hitelesítés.
 */
(() => {
  "use strict";

  const KEY = "stlGeneratorsDevSession";
  const COOKIE = KEY + "=active";
  const AUTH_URL = "./auth.html?mode=login&next=";
  const AUTH_FILE = "auth.html";

  function readStatus() {
    const status = { authenticated: false, sources: [], storageErrors: [] };

    try {
      if (window.localStorage.getItem(KEY) === "active") {
        status.authenticated = true;
        status.sources.push("localStorage");
      }
    } catch (error) {
      status.storageErrors.push("localStorage");
    }

    try {
      if (window.sessionStorage.getItem(KEY) === "active") {
        status.authenticated = true;
        status.sources.push("sessionStorage");
      }
    } catch (error) {
      status.storageErrors.push("sessionStorage");
    }

    try {
      if (document.cookie.split(";").some(part => part.trim() === COOKIE)) {
        status.authenticated = true;
        status.sources.push("cookie");
      }
    } catch (error) {
      status.storageErrors.push("cookie");
    }

    return status;
  }

  function currentTarget() {
    const file = location.pathname.split("/").pop() || "projects.html";
    return file + location.search + location.hash;
  }

  function redirectToLogin() {
    const target = currentTarget();
    location.replace(AUTH_URL + encodeURIComponent(target));
  }

  function establish() {
    const results = [];
    try { localStorage.setItem(KEY, "active"); results.push("localStorage"); } catch (_) {}
    try { sessionStorage.setItem(KEY, "active"); results.push("sessionStorage"); } catch (_) {}
    try {
      document.cookie = KEY + "=active; Max-Age=2592000; Path=/; SameSite=Lax";
      if (document.cookie.split(";").some(part => part.trim() === COOKIE)) results.push("cookie");
    } catch (_) {}
    const verification = readStatus();
    window.STLSessionDiagnostics?.record?.("session-establish", {
      writeResults: [...results],
      verification: {
        authenticated: verification.authenticated,
        sources: [...verification.sources],
        storageErrors: [...verification.storageErrors]
      }
    });
    return results;
  }

  function clear() {
    window.STLSessionDiagnostics?.record?.("session-clear-request");
    try { localStorage.removeItem(KEY); } catch (_) {}
    try { sessionStorage.removeItem(KEY); } catch (_) {}
    try { document.cookie = KEY + "=; Max-Age=0; Path=/; SameSite=Lax"; } catch (_) {}
  }

  const status = readStatus();
  window.STLSessionDiagnostics?.record?.("session-check", {
    authenticated: status.authenticated,
    sources: [...status.sources],
    storageErrors: [...status.storageErrors]
  });
  window.STLSession = Object.freeze({
    status: () => readStatus(),
    establish,
    clear,
    isAuthenticated: () => readStatus().authenticated
  });

  // Csak védett oldalakon használjuk; a bejelentkezési oldal szabadon elérhető.
  const file = location.pathname.split("/").pop() || "";
  if (file === AUTH_FILE || file === "index.html" || file === "legal.html") return;

  if (!status.authenticated) {
    // A Chrome nézetváltáskor végzett újratöltésénél előfordulhat átmeneti
    // tárolóolvasási késés. Azonnali átirányítás helyett röviden újraellenőrzünk.
    const retryDelays = [120, 350, 800];
    window.STLSessionDiagnostics?.record?.("session-check-retry-scheduled", {
      initialSources: [...status.sources],
      storageErrors: [...status.storageErrors],
      retryDelays
    });

    const retry = (index) => {
      window.setTimeout(() => {
        const current = readStatus();
        window.STLSessionDiagnostics?.record?.("session-check-retry", {
          attempt: index + 1,
          authenticated: current.authenticated,
          sources: [...current.sources],
          storageErrors: [...current.storageErrors]
        });

        if (current.authenticated) {
          window.STLSessionDiagnostics?.record?.("session-recovered-before-redirect", {
            attempt: index + 1,
            sources: [...current.sources]
          });
          return;
        }

        if (index + 1 < retryDelays.length) {
          retry(index + 1);
          return;
        }

        window.STLSessionDiagnostics?.record?.("session-rejected", {
          reason: "no-active-session-after-retries",
          attempts: retryDelays.length
        });
        redirectToLogin();
      }, retryDelays[index]);
    };

    retry(0);
  } else {
    window.STLSessionDiagnostics?.record?.("session-accepted");
  }
})();
