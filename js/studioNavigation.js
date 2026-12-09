/**
 * Studio top navigation.
 * Keeps primary tool navigation separate from generator parameter logic.
 */
export function bindStudioNavigation(app) {
  const litho = document.getElementById("navLithophaneBtn");
  const emboss = document.getElementById("navEmbossBtn");
  const shapes = document.getElementById("navShapesBtn");
  const projects = document.getElementById("navProjectsBtn");
  const sidebar = document.getElementById("catalogSidebar");
  const backdrop = document.getElementById("mobileBackdrop");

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
  shapes?.addEventListener("click", () => {
    if (window.innerWidth <= 900) {
      const open = !sidebar?.classList.contains("is-mobile-open");
      sidebar?.classList.toggle("is-mobile-open", open);
      sidebar?.classList.toggle("is-collapsed", !open);
      backdrop?.classList.toggle("is-visible", open);
    } else {
      sidebar?.classList.toggle("is-collapsed");
    }
  });

  projects?.addEventListener("click", () => app.openProjects());

  litho?.classList.toggle("is-active", app.state.mode === "lithophane");
  emboss?.classList.toggle("is-active", app.state.mode === "emboss");
}
