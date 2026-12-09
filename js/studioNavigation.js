/**
 * Studio top navigation.
 * Keeps primary tool navigation separate from generator parameter logic.
 */
export function bindStudioNavigation(app) {
  const litho = document.getElementById("navLithophaneBtn");
  const emboss = document.getElementById("navEmbossBtn");
  const shapes = document.getElementById("navShapesBtn");
  const sidebar = document.getElementById("catalogSidebar");
  const backdrop = document.getElementById("mobileBackdrop");
  const menuToggle = document.getElementById("menuToggleBtn");

  const toggleDrawer = () => {
    if (window.innerWidth <= 900) {
      const opening = !sidebar?.classList.contains("is-mobile-open");
      sidebar?.classList.remove("is-collapsed");
      sidebar?.classList.toggle("is-mobile-open", opening);
      backdrop?.classList.toggle("is-visible", opening);
    } else {
      sidebar?.classList.toggle("is-collapsed");
    }
  };

  const setMode = (mode) => {
    app.state.mode = mode;
    app.updateHeaderBadges();
    app.renderInspector();
    app.rebuildAndRender();
    litho?.classList.toggle("is-active", mode === "lithophane");
    emboss?.classList.toggle("is-active", mode === "emboss");
  };

  litho?.addEventListener("click", () => setMode("lithophane"));
  emboss?.addEventListener("click", () => setMode("emboss"));
  shapes?.addEventListener("click", toggleDrawer);
  menuToggle?.addEventListener("click", toggleDrawer);
  backdrop?.addEventListener("click", () => {
    sidebar?.classList.remove("is-mobile-open");
    backdrop?.classList.remove("is-visible");
  });

  litho?.classList.toggle("is-active", app.state.mode === "lithophane");
  emboss?.classList.toggle("is-active", app.state.mode === "emboss");
}
