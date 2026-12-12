/* Átmeneti, kliensoldali fejlesztői kapu – nem valódi biztonsági védelem. */
(() => {
  let active = false;
  try { active = localStorage.getItem("stlGeneratorsDevSession") === "active"; } catch (_) {}
  if (!active) {
    try { active = document.cookie.split("; ").includes("stlGeneratorsDevSession=active"); } catch (_) {}
  }
  if (active) return;
  const next = location.pathname.split("/").pop() || "projects.html";
  location.replace("./auth.html?mode=login&next=" + encodeURIComponent(next + location.search + location.hash));
})();
