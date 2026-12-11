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
    const previous = viewHistory.pop() || { view: "home", mode: app.state.mode };
    showView(previous);
    if (previous.view === "classic") {
      app.updateHeaderBadges();
      app.renderInspector();
      app.rebuildAndRender();
    }
  };
  document.querySelectorAll("[data-page-back]").forEach((button) => button.addEventListener("click", goBack));
  window.addEventListener("studio:navigate-back", goBack);

  const enterClassicWorkspace = (nextMode) => {
    const current = currentView();
    if (current.view !== "classic" || current.mode !== nextMode) viewHistory.push(current);
    if (home) home.hidden = true;
    if (workspace) workspace.hidden = false;
    sidebar?.classList.add("is-collapsed");
    sidebar?.classList.remove("is-mobile-open");
    backdrop?.classList.remove("is-visible");
    if (aiWorkspace) aiWorkspace.hidden = true;
    if (classicWorkspace) classicWorkspace.hidden = false;
  };

  const setMode = (mode) => {
    enterClassicWorkspace(mode);
    app.state.mode = mode;
    const editorSelect = document.getElementById("studioEditorSelect");
    if (editorSelect) editorSelect.value = mode;
    app.updateHeaderBadges();
    app.renderInspector();
    app.rebuildAndRender();
    litho?.classList.toggle("is-active", mode === "lithophane");
    emboss?.classList.toggle("is-active", mode === "emboss");
    document.getElementById("navAi3DBtn")?.classList.remove("is-active");
  };

  litho?.addEventListener("click", () => setMode("lithophane"));
  emboss?.addEventListener("click", () => setMode("emboss"));
  document.getElementById("navLithophaneBtnGenerator")?.addEventListener("click", () => setMode("lithophane"));
  document.getElementById("navEmbossBtnPrint")?.addEventListener("click", () => setMode("emboss"));


