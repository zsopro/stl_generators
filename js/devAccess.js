/* Ideiglenes fejlesztői belépési kapu. Nem helyettesít szerveroldali hitelesítést. */
(() => {
  const keys = ["stlGeneratorsDevSession"];
  let active = false;
  for (const key of keys) {
    try { if (localStorage.getItem(key) === "active") active = true; } catch (_) {}
    try { if (sessionStorage.getItem(key) === "active") active = true; } catch (_) {}
  }
  try {
    active = active || document.cookie.split(";").some(part => part.trim() === "stlGeneratorsDevSession=active");
  } catch (_) {}
  if (active) return;
  const next = location.pathname.split("/").pop() || "projects.html";
  location.replace("./auth.html?mode=login&next=" + encodeURIComponent(next + location.search + location.hash));
})();
