/**
 * Persistent application-wide accent theme and appearance settings dialog.
 * The dark navy surface remains constant; only the accent gradient changes.
 */
const STORAGE_KEY = "studio_3d_theme_v1";
const THEMES = new Set(["orange-red", "green", "yellow"]);

export function bindThemeSettings() {
  const dialog = document.getElementById("appearanceDialog");
  const openButton = document.getElementById("appMenuSettingsBtn");
  const closeButton = document.getElementById("closeAppearanceBtn");
  const options = dialog?.querySelectorAll("[data-theme-choice]") || [];

  let current = "orange-red";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (THEMES.has(saved)) current = saved;
  } catch (_) {}

  const apply = (theme) => {
    if (!THEMES.has(theme)) return;
    current = theme;
    document.documentElement.dataset.theme = theme;
    options.forEach((option) => {
      const selected = option.dataset.themeChoice === theme;
      option.classList.toggle("is-selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    try { localStorage.setItem(STORAGE_KEY, theme); } catch (_) {}
  };

  apply(current);
  openButton?.addEventListener("click", () => {
    document.getElementById("appMenuDrawer")?.classList.remove("is-open");
    document.getElementById("appMenuBackdrop")?.classList.remove("is-visible");
    if (dialog && !dialog.open) dialog.showModal();
  });
  closeButton?.addEventListener("click", () => dialog?.close());
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  options.forEach((option) => option.addEventListener("click", () => apply(option.dataset.themeChoice)));
}

export const STUDIO_THEME_STORAGE_KEY = STORAGE_KEY;