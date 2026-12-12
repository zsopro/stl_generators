/* Átmeneti, kliensoldali fejlesztői kapu – nem valódi biztonsági védelem. */
(() => {
  try { if (localStorage.getItem("stlGeneratorsDevSession") === "active") return; } catch (_) {}
  const next = location.pathname.split("/").pop() || "profile.html";
  location.replace("./auth.html?mode=login&next=" + encodeURIComponent(next + location.search + location.hash));
})();
