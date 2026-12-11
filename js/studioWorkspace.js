/**
 * Shared workspace behavior for image-driven 3D generators.
 * The controller only orchestrates the common shell; generator logic stays in its own modules.
 */
export const STUDIO_CATEGORIES = Object.freeze(["image", "settings", "mode", "geometry", "frame", "material", "check"]);

export function getStudioSectionsForCategory(category, sections) {
  if (category === "settings") return sections.map(section => section.id);
  return sections.filter(section => String(section.categories || "").split(/\s+/).includes(category)).map(section => section.id);
}

export function bindUniversalStudioWorkspace(app) {
  const root = document.getElementById("workspaceRoot");
  const legacySidebar = document.getElementById("catalogSidebar");
  legacySidebar?.setAttribute("hidden", "");
  legacySidebar?.setAttribute("aria-hidden", "true");
  const inspector = document.getElementById("inspectorPane");
  const sections = () => [...document.querySelectorAll("#modePanelContainer [data-studio-section]")];
  const setCategory = (category) => {
    if (!STUDIO_CATEGORIES.includes(category)) return false;
    const groups = sections();
    const visible = new Set(getStudioSectionsForCategory(category, groups.map((el, index) => ({
      id: String(index), categories: el.dataset.studioSection
    }))));
    groups.forEach((element, index) => { element.hidden = !visible.has(String(index)); });
    document.querySelectorAll("[data-studio-category]").forEach(button => {
      const active = button.dataset.studioCategory === category;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-mobile-category]").forEach(button => {
      const active = button.dataset.mobileCategory === category;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    inspector?.classList.remove("is-hidden-panel");
    inspector?.setAttribute("data-active-category", category);
    root?.setAttribute("data-active-studio-category", category);
    return true;
  };
  window.activateStudioCategory = setCategory;
  document.querySelectorAll("[data-studio-category]").forEach(button => {
    button.addEventListener("click", () => {
      const category = button.dataset.studioCategory;
      setCategory(category);
      if (category === "image") document.getElementById("imageUploadInput")?.click();
    });
  });
  document.querySelectorAll("[data-mobile-category]").forEach(button => {
    button.addEventListener("click", () => setCategory(button.dataset.mobileCategory));
  });
  document.querySelectorAll("[data-studio-tool]").forEach(button => {
    button.addEventListener("click", () => {
      if (button.dataset.studioTool === "fit") app.viewport?.fitView?.();
    });
  });
  document.getElementById("studioEditorSelect")?.addEventListener("change", event => {
    const target = event.target.value === "lithophane" ? "navLithophaneBtnGenerator" : "navEmbossBtnPrint";
    document.getElementById(target)?.click();
  });
  const initialCategory = root?.dataset.activeStudioCategory || "settings";
  setCategory(initialCategory);
  return { setCategory };
}
