/* Render every dashboard subcategory from the shared tool directory. */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>\"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;","'":"&#39;"}[c]));
(async () => {
  const targets = [...document.querySelectorAll("[data-dashboard-items]")];
  if (!targets.length) return;
  try {
    const response = await fetch("./data/toolDirectory.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Tool directory unavailable");
    const directory = await response.json();
    for (const target of targets) {
      const category = directory.categories.find((entry) => entry.id === target.dataset.dashboardItems);
      if (!category) continue;
      target.replaceChildren();
      category.items.forEach((item, index) => {
        const name = document.createElement("span");
        name.className = "dashboard-subcategory" + (item.status === "live" ? " is-live" : " is-planned");
        name.textContent = item.label;
        name.title = item.status === "live" ? "Elérhető" : "Hamarosan";
        target.append(name);
      });
    }
  } catch (error) {
    console.error("Dashboard category status could not be loaded:", error);
    targets.forEach((target) => { target.textContent = "A kategóriaelemek betöltése nem sikerült."; });
  }
})();
