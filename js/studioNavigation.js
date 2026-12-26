/**
 * Navigation between the dashboard, AI workspace and the shared image-generator Studio.
 * The old shape/catalog drawer is intentionally not part of the editor workspace.
 */
export function bindStudioNavigation(app) {
  const litho = document.getElementById("navLithophaneBtn");
  const emboss = document.getElementById("navEmbossBtn");
  const home = document.getElementById("dashboardHome");
  const workspace = document.getElementById("workspaceRoot");
  const aiWorkspace = document.getElementById("ai3dWorkspace");
  const classicWorkspace = document.getElementById("classicStudioWorkspace");
  const viewHistory = window.__studioViewHistory || (window.__studioViewHistory = []);

  const currentView = () => {
    if (home && !home.hidden) return { view: "home", mode: app.state.mode };
    if (aiWorkspace && !aiWorkspace.hidden) return { view: "ai", mode: app.state.mode };
    return { view: "classic", mode: app.state.mode };
  };

  const showView = (entry) => {
    const target = typeof entry === "string" ? { view: entry, mode: app.state.mode } : entry;
    const view = target?.view || "home";
    if (target?.mode) app.state.mode = target.mode;
    if (home) home.hidden = view !== "home";
    if (workspace) workspace.hidden = view === "home";
    if (aiWorkspace) aiWorkspace.hidden = view !== "ai";
    if (classicWorkspace) classicWorkspace.hidden = view !== "classic";
    document.getElementById("navAi3DBtn")?.classList.toggle("is-active", view === "ai");
    litho?.classList.toggle("is-active", view === "classic" && app.state.mode === "lithophane");
    emboss?.classList.toggle("is-active", view === "classic" && app.state.mode === "emboss");
  };

  const goBack = () => {
    const lockedTool = new URLSearchParams(window.location.search).get("open");
    if (lockedTool === "lithophane" || lockedTool === "emboss" || lockedTool === "ai") {
      window.location.href = lockedTool === "ai" ? "./category.html?category=ai" : "./category.html?category=generators";
      return;
    }
    const previous = viewHistory.pop() || { view: "home", mode: app.state.mode };
    showView(previous);
    if (previous.view === "home") { try { const url = new URL(window.location.href); url.searchParams.delete("open"); window.history.replaceState({}, "", url); } catch (_) {} }
    if (previous.view === "classic") {
      app.updateHeaderBadges();
      app.renderInspector();
      app.rebuildAndRender();
    }
  };

  document.querySelectorAll("[data-page-back]").forEach(button => button.addEventListener("click", goBack));
  window.addEventListener("studio:navigate-back", goBack);

  const enterClassicWorkspace = (nextMode) => {
    const current = currentView();
    if (current.view !== "classic" || current.mode !== nextMode) viewHistory.push(current);
    if (home) home.hidden = true;
    try { const url = new URL(window.location.href); url.searchParams.set("open", nextMode); window.history.replaceState({}, "", url); } catch (_) {}
    if (workspace) workspace.hidden = false;
    if (aiWorkspace) aiWorkspace.hidden = true;
    if (classicWorkspace) classicWorkspace.hidden = false;
  };

  const setMode = (mode) => {
    if (mode !== "lithophane" && mode !== "emboss") return;
    enterClassicWorkspace(mode);
    app.state.mode = mode;
    window.activateStudioProgram?.(mode);
    app.updateHeaderBadges();
    app.renderInspector();
    app.rebuildAndRender();
    app.undoManager?.record("Generátor váltása");
    litho?.classList.toggle("is-active", mode === "lithophane");
    emboss?.classList.toggle("is-active", mode === "emboss");
    document.getElementById("navAi3DBtn")?.classList.remove("is-active");
  };

  litho?.addEventListener("click", () => setMode("lithophane"));
  emboss?.addEventListener("click", () => setMode("emboss"));
  document.getElementById("navLithophaneBtnGenerator")?.addEventListener("click", () => setMode("lithophane"));
  document.getElementById("navEmbossBtnPrint")?.addEventListener("click", () => setMode("emboss"));

  document.querySelectorAll(".nav-category-toggle").forEach(toggle => {
    toggle.addEventListener("click", event => {
      const category = toggle.closest(".nav-category");
      const wasOpen = category?.classList.contains("is-open");
      document.querySelectorAll(".nav-category.is-open").forEach(item => {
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

  document.querySelectorAll(".nav-subitem:not(:disabled)").forEach(item => {
    item.addEventListener("click", () => {
      const category = item.closest(".nav-category");
      category?.classList.remove("is-open");
      category?.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", event => {
    if (event.target.closest(".studio-nav")) return;
    document.querySelectorAll(".nav-category.is-open").forEach(item => {
      item.classList.remove("is-open");
      item.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    document.querySelectorAll(".nav-category.is-open").forEach(item => {
      item.classList.remove("is-open");
      item.querySelector(".nav-category-toggle")?.setAttribute("aria-expanded", "false");
    });
  });

  litho?.classList.toggle("is-active", app.state.mode === "lithophane");
  emboss?.classList.toggle("is-active", app.state.mode === "emboss");
}
