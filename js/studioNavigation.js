/**
 * Primary 3D category navigation and the context-only shape drawer button.
 */
export function bindStudioNavigation(app) {
  const litho = document.getElementById("navLithophaneBtn");
  const emboss = document.getElementById("navEmbossBtn");
  const shapes = document.getElementById("navShapesBtn");
  const projects = document.getElementById("navProjectsBtn");
  const sidebar = document.getElementById("catalogSidebar");
  const backdrop = document.getElementById("mobileBackdrop");
  const home = document.getElementById("dashboardHome");
  const workspace = document.getElementById("workspaceRoot");
  const aiWorkspace = document.getElementById("ai3dWorkspace");
  const classicWorkspace = document.getElementById("classicStudioWorkspace");
  const viewHistory = window.__studioViewHistory || (window.__studioViewHistory = []);
  const currentView = () => {
    if (home && !home.hidden) return "home";
    if (aiWorkspace && !aiWorkspace.hidden) return "ai";
    return "classic";
  };
  const showView = (view) => {
    if (home) home.hidden = view !== "home";
    if (workspace) workspace.hidden = view === "home";
    if (aiWorkspace) aiWorkspace.hidden = view !== "ai";
    if (classicWorkspace) classicWorkspace.hidden = view !== "classic";
    document.getElementById("navAi3DBtn")?.classList.toggle("is-active", view === "ai");
    litho?.classList.toggle("is-active", view === "classic" && app.state.mode === "lithophane");
    emboss?.classList.toggle("is-active", view === "classic" && app.state.mode === "emboss");
  };
  const goBack = () => {
    const previous = viewHistory.pop() || "home";
    showView(previous);
    if (previous === "classic") {
      app.updateHeaderBadges();
      app.renderInspector();
      app.rebuildAndRender();
    }
  };
  document.querySelectorAll("[data-page-back]").forEach((button) => button.addEventListener("click", goBack));
  window.addEventListener("studio:navigate-back", goBack);

  const enterClassicWorkspace = () => {
    const current = currentView();
    if (current !== "classic") viewHistory.push(current);
    if (home) home.hidden = true;
    if (workspace) workspace.hidden = false;
    if (aiWorkspace) aiWorkspace.hidden = true;
    if (classicWorkspace) classicWorkspace.hidden = false;
  };

  const setMode = (mode) => {
    enterClassicWorkspace();
    app.state.mode = mode;
    app.updateHeaderBadges();
    app.renderInspector();
    app.rebuildAndRender();
    litho?.classList.toggle("is-active", mode === "lithophane");
    emboss?.classList.toggle("is-active", mode === "emboss");
    document.getElementById("navAi3DBtn")?.classList.remove("is-active");
  };

  litho?.addEventListener("click", () => setMode("lithophane"));
  emboss?.addEventListener("click", () => setMode("emboss"));

  shapes?.addEventListener("click", () => {
    enterClassicWorkspace();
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

  document.querySelectorAll(".nav-category-toggle").forEach((toggle) => {
    toggle.addEventListener("click", (event) => {
      const category = toggle.closest(".nav-category");
      const wasOpen = category?.classList.contains("is-open");
      document.querySelectorAll(".nav-category.is-open").forEach((item) => {
        item.classList.remove("is-open");
        item.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
      });
      if (category && !wasOpen) {
        category.classList.add("is-open");
        toggle.setAttribute("aria-expanded", "true");
      }
      event.stopPropagation();
    });
  });

  document.querySelectorAll(".nav-subitem:not(:disabled)").forEach((item) => {
    item.addEventListener("click", () => {
      const category = item.closest(".nav-category");
      category?.classList.remove("is-open");
      category?.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest(".studio-nav")) return;
    document.querySelectorAll(".nav-category.is-open").forEach((item) => {
      item.classList.remove("is-open");
      item.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    document.querySelectorAll(".nav-category.is-open").forEach((item) => {
      item.classList.remove("is-open");
      item.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });

  litho?.classList.toggle("is-active", app.state.mode === "lithophane");
  emboss?.classList.toggle("is-active", app.state.mode === "emboss");
}
