/**
 * Shared workspace behavior and configuration-driven settings architecture.
 * Categories are shared navigation concepts; program profiles decide which
 * categories and setting modules are available to the active editor.
 */
import { t } from "./i18n.js";

export const STUDIO_CATEGORY_DEFINITIONS = Object.freeze([
  { id: "image", icon: "▧", labelKey: "studio.category.image", titleKey: "studio.category.imageTitle", className: "category-image" },
  { id: "material", icon: "◉", labelKey: "studio.category.material", titleKey: "studio.category.materialTitle", className: "category-material" },
  { id: "tone", icon: "◐", labelKey: "studio.category.tone", titleKey: "studio.category.toneTitle", className: "category-tone" },
  { id: "frame", icon: "▣", labelKey: "studio.category.frame", titleKey: "studio.category.frameTitle", className: "category-frame" },
  { id: "lighting", icon: "☼", labelKey: "studio.category.lighting", titleKey: "studio.category.lightingTitle", className: "category-lighting" },
  { id: "polarity", icon: "◒", labelKey: "studio.category.polarity", titleKey: "studio.category.polarityTitle", className: "category-polarity" },
  { id: "geometry", icon: "⬡", labelKey: "studio.category.geometry", titleKey: "studio.category.geometryTitle", className: "category-geometry" },
  { id: "mode", icon: "◈", labelKey: "studio.category.mode", titleKey: "studio.category.modeTitle", className: "category-mode" },
  { id: "check", icon: "✓", labelKey: "studio.category.check", titleKey: "studio.category.checkTitle", className: "category-check" }
]);

/**
 * Setting modules are independently owned by their feature modules.
 * A module may be referenced by multiple program profiles only when its
 * behavior and state contract are genuinely shared.
 */
export const STUDIO_SETTING_MODULES = Object.freeze({
  "generator.lithophane": Object.freeze({ id: "generator.lithophane", program: "lithophane", category: "polarity", owner: "generators/lithophane/inspector.js" }),
  "generator.emboss": Object.freeze({ id: "generator.emboss", program: "emboss", category: "mode", owner: "generators/emboss/inspector.js" })
});

const categoryIds = new Set(STUDIO_CATEGORY_DEFINITIONS.map(item => item.id));
const moduleIds = new Set(Object.keys(STUDIO_SETTING_MODULES));

export const STUDIO_PROGRAM_PROFILES = Object.freeze({
  lithophane: Object.freeze({
    id: "lithophane",
    categories: Object.freeze(["image", "material", "tone", "frame", "lighting", "polarity", "geometry", "check"]),
    settingModules: Object.freeze({ polarity: Object.freeze(["generator.lithophane"]) })
  }),
  emboss: Object.freeze({
    id: "emboss",
    categories: Object.freeze(["image", "mode", "geometry", "frame", "material", "check"]),
    settingModules: Object.freeze({ mode: Object.freeze(["generator.emboss"]) })
  })
});

export const STUDIO_CATEGORIES = Object.freeze(STUDIO_CATEGORY_DEFINITIONS.map(category => category.id));

export function getStudioProgramProfile(programId) {
  return STUDIO_PROGRAM_PROFILES[String(programId)] || null;
}

export function getStudioCategoriesForProgram(programId) {
  const profile = getStudioProgramProfile(programId);
  return profile ? profile.categories.map(id => STUDIO_CATEGORY_DEFINITIONS.find(item => item.id === id)).filter(Boolean) : [];
}

export function getStudioSettingModulesForCategory(programId, categoryId) {
  const profile = getStudioProgramProfile(programId);
  if (!profile || !profile.categories.includes(categoryId)) return [];
  return (profile.settingModules[categoryId] || []).map(id => STUDIO_SETTING_MODULES[id]).filter(Boolean);
}

export function validateStudioProgramProfiles() {
  for (const profile of Object.values(STUDIO_PROGRAM_PROFILES)) {
    for (const category of profile.categories) {
      if (!categoryIds.has(category)) throw new Error(`Studio profile ${profile.id} references unknown category: ${category}`);
    }
    for (const ids of Object.values(profile.settingModules)) {
      for (const id of ids) {
        if (!moduleIds.has(id)) throw new Error(`Studio profile ${profile.id} references unknown setting module: ${id}`);
        const module = STUDIO_SETTING_MODULES[id];
        if (module.program !== profile.id) throw new Error(`Setting module ${id} is not owned by program ${profile.id}`);
      }
    }
  }
  return true;
}

export function getStudioSectionsForCategory(category, sections) {
  return sections.filter(section => String(section.categories || "").split(/\s+/).includes(category)).map(section => section.id);
}

export function renderStudioCategoryToolbar(container, definitions = STUDIO_CATEGORY_DEFINITIONS) {
  if (!container) return [];
  container.replaceChildren();
  return definitions.map(category => {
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
}

function profileCategoryOrFallback(programId, requested, preferred) {
  const profile = getStudioProgramProfile(programId);
  if (!profile) return requested || "mode";
  if (requested && profile.categories.includes(requested)) return requested;
  if (preferred && profile.categories.includes(preferred)) return preferred;
  return profile.categories[0];
}

export function bindUniversalStudioWorkspace(app) {
  const root = document.getElementById("workspaceRoot");
  const legacySidebar = document.getElementById("catalogSidebar");
  legacySidebar?.setAttribute("hidden", "");
  legacySidebar?.setAttribute("aria-hidden", "true");
  const inspector = document.getElementById("inspectorPane");
  const toolbar = document.querySelector(".studio-category-tools");
  const editorSelect = document.getElementById("studioEditorSelect");
  let activeProgram = getStudioProgramProfile(editorSelect?.value)?.id || root?.dataset.activeStudioProgram || "lithophane";
  let hasInitializedProgram = false;

  const renderProgramToolbar = () => renderStudioCategoryToolbar(toolbar, getStudioCategoriesForProgram(activeProgram));
  renderProgramToolbar();
  const sections = () => [...document.querySelectorAll("#modePanelContainer [data-studio-section]")];
  const setCategory = (category) => {
    const profile = getStudioProgramProfile(activeProgram);
    if (!profile || !profile.categories.includes(category)) return false;
    const groups = sections();
    const visible = new Set(getStudioSectionsForCategory(category, groups.map((el, index) => ({
      id: String(index), categories: el.dataset.studioSection
    }))));
    groups.forEach((element, index) => { element.hidden = !visible.has(String(index)); });
    toolbar?.querySelectorAll("[data-studio-category]").forEach(button => {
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
    inspector?.setAttribute("data-active-program", activeProgram);
    root?.setAttribute("data-active-studio-category", category);
    root?.setAttribute("data-active-studio-program", activeProgram);
    return true;
  };

  const setProgram = (programId) => {
    const profile = getStudioProgramProfile(programId);
    if (!profile) return false;
    const changed = !hasInitializedProgram || activeProgram !== profile.id;
    activeProgram = profile.id;
    root?.setAttribute("data-active-studio-program", activeProgram);
    renderProgramToolbar();
    const current = root?.dataset.activeStudioCategory;
    const preferred = Object.keys(profile.settingModules)[0] || profile.categories[0];
    const category = changed ? preferred : profileCategoryOrFallback(activeProgram, current, preferred);
    setCategory(category);
    hasInitializedProgram = true;
    return true;
  };

  window.activateStudioCategory = setCategory;
  window.activateStudioProgram = setProgram;
  toolbar?.addEventListener("click", event => {
    const button = event.target.closest("[data-studio-category]");
    if (button && toolbar.contains(button)) setCategory(button.dataset.studioCategory);
  });
  document.querySelectorAll("[data-mobile-category]").forEach(button => {
    button.addEventListener("click", () => setCategory(button.dataset.mobileCategory));
  });
  document.querySelectorAll("[data-studio-tool]").forEach(button => {
    button.addEventListener("click", event => {
      if (button.dataset.studioTool === "fit") {
        event.preventDefault();
        app.viewport?.fitView?.();
      }
    });
  });
  editorSelect?.addEventListener("change", event => {
    const programId = event.target.value;
    setProgram(programId);
    const target = programId === "lithophane" ? "navLithophaneBtnGenerator" : "navEmbossBtnPrint";
    document.getElementById(target)?.click();
  });
  const configuredInitialCategory = root?.dataset.activeStudioCategory;
  const firstSettingsCategory = Object.keys(getStudioProgramProfile(activeProgram)?.settingModules || {})[0];
  const initialCategory = profileCategoryOrFallback(activeProgram, configuredInitialCategory, firstSettingsCategory);
  setCategory(initialCategory);
  return { setCategory, setProgram, get activeProgram() { return activeProgram; } };
}
