/**
 * Shared workspace behavior for image-driven 3D generators.
 * Category metadata is the single source for toolbar labels, icons and identifiers.
 * Generator-specific settings and behavior remain in their own modules.
 */
import { t } from "./i18n.js";

export const STUDIO_CATEGORY_DEFINITIONS = Object.freeze([
  { id: "image", icon: "▧", labelKey: "studio.category.image", titleKey: "studio.category.imageTitle", className: "category-image" },
  { id: "mode", icon: "◈", labelKey: "studio.category.mode", titleKey: "studio.category.modeTitle", className: "category-mode" },
  { id: "geometry", icon: "⬡", labelKey: "studio.category.geometry", titleKey: "studio.category.geometryTitle", className: "category-geometry" },
  { id: "frame", icon: "▣", labelKey: "studio.category.frame", titleKey: "studio.category.frameTitle", className: "category-frame" },
  { id: "material", icon: "◉", labelKey: "studio.category.material", titleKey: "studio.category.materialTitle", className: "category-material" },
  { id: "check", icon: "✓", labelKey: "studio.category.check", titleKey: "studio.category.checkTitle", className: "category-check" }
]);

export const STUDIO_CATEGORIES = Object.freeze(STUDIO_CATEGORY_DEFINITIONS.map(category => category.id));

export function getStudioSectionsForCategory(category, sections) {
  return sections.filter(section => String(section.categories || "").split(/\\s+/).includes(category)).map(section => section.id);
}

export function renderStudioCategoryToolbar(container, definitions = STUDIO_CATEGORY_DEFINITIONS) {
  if (!container) return [];
  container.replaceChildren();
  const buttons = definitions.map(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `studio-tool-btn studio-category-btn ${category.className || ""}`.trim();
    button.dataset.studioCategory = category.id;
    button.title = t(category.titleKey);
    button.setAttribute("aria-label", t(category.titleKey));
    button.setAttribute("aria-pressed", "false");
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = category.icon;
    const label = document.createElement("small");
    label.dataset.i18n = category.labelKey;
    label.textContent = t(category.labelKey);
    button.append(icon, label);
    container.append(button);
    return button;
  });
  return buttons;
}

export function bindUniversalStudioWorkspace(app) {
  const root = document.getElementById("workspaceRoot");
  const legacySidebar = document.getElementById("catalogSidebar");
  legacySidebar?.setAttribute("hidden", "");
  legacySidebar?.setAttribute("aria-hidden", "true");
  const inspector = document.getElementById("inspectorPane");
  const toolbar = document.querySelector(".studio-category-tools");
  renderStudioCategoryToolbar(toolbar);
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
  toolbar?.addEventListener("click", event => {
    const button = event.target.closest("[data-studio-category]");
    if (button && toolbar.contains(button)) setCategory(button.dataset.studioCategory);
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
  const initialCategory = root?.dataset.activeStudioCategory || "mode";
  setCategory(initialCategory);
  return { setCategory };
}
