/**
 * js/appShell.js
 * Összeköti a catalog.json menüt, a Dombor és Litofán módokat, a külső/belső átmérőjű 3D keretet,
 * a pontos számbeviteli mezőket (csúszkával szinkronizálva), a 2D előnézeteket, a 3D renderelőt
 * és a bináris STL exportot.
 */

import { ThreeViewport } from "./threeViewport.js?v=studio-fit-20261214-2";
import { registerThreeGltfExporters } from "./threeGltfAdapter.js";
import { Preview2DPanel } from "./preview2D.js";
import { createStudioModelData } from "./studioCore.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";
import { getLanguage, setLanguage, applyTranslationsToDOM, t } from "./i18n.js";
import { bindStudioNavigation } from "./studioNavigation.js?v=studio-nav-20261212-2";
import { bindUniversalStudioWorkspace } from "./studioWorkspace.js?v=studio-workspace-20261212-2";
import { bindPlatformShell } from "./platformShell.js";
import { createInitialStudioState } from "./studioState.js";
import { renderStudioInspector } from "./inspectorRenderer.js?v=studio-inspector-20261214-1";
import { suggestPalette, quantizeImage, nearestPaletteIndex } from "./colorPaletteOptimizer.js";
import { bindThemeSettings } from "./themeSettings.js";
import { bindPullToRefresh } from "./pullToRefresh.js";
import { saveProject, listProjects, loadProject, deleteProject, saveRecovery, loadRecovery, clearRecovery } from "./projectRepository.js?v=studio-recovery-20261212-1";
import { initAi3DStudioUI } from "./ai3DStudioUI.js?v=undo-history-20261209-1";
import { UndoManager } from "./undoManager.js";
import { ExportManagerUI } from "./exportManagerUI.js";
import { ImageAnalysisUI } from "./imageAnalysisUI.js?v=m06-15-multiregion-20261211-1";
import { serializeAnalysisResult, deserializeAnalysisResult } from "./imageAnalysisPersistence.js";

function getShapeLabel(shapeId) {
  return t(`shape.${shapeId}`);
}

function getCategoryLabel(catId) {
  return t(`cat.${catId}`);
}

class StudioAppShell {
  constructor() {
    this.catalog = null;
    this.viewport = null;
    this.preview2D = null;
    this.sourceImg = null;
    this.isUserImage = false;
    this.latestModelData = null;

    this.state = createInitialStudioState();
    this.undoManager = new UndoManager(this, 20);
    this.recoverySaveTimer = null;
  }

  async init() {
    registerThreeGltfExporters();
    const vpContainer = document.getElementById("threeViewportContainer");
    this.viewport = new ThreeViewport(vpContainer);

    const panelContainer = document.getElementById("modePanelContainer");
    this.preview2D = new Preview2DPanel(panelContainer);
    this.imageAnalysisUI = new ImageAnalysisUI(panelContainer, () => this.preview2D?.getPreparedImageData());
    this.preview2D.onPreparedImageChange = () => this.imageAnalysisUI?.setSourceImage();

    const langSelect = document.getElementById("langSelect");
    if (langSelect) {
      langSelect.value = getLanguage();
    }
    applyTranslationsToDOM(document);
    await (window.__toolDirectoryReady || Promise.resolve());
    this.bindShellChrome();
    const requestedTool = new URLSearchParams(window.location.search).get("open");
    if (requestedTool) {
      const targets = { ai: "navAi3DBtn", emboss: "navEmbossBtn", lithophane: "navLithophaneBtnGenerator" };
      const targetId = targets[requestedTool];
      if (targetId) {
        document.getElementById("dashboardHome")?.setAttribute("hidden", "");
        document.getElementById("workspaceRoot")?.removeAttribute("hidden");
        document.getElementById(targetId)?.click();
      }
    }
    initAi3DStudioUI(this);
    // The Studio workspace registers activateStudioProgram during UI initialization;
    // apply the requested editor mode only after that registration exists.
    window.activateStudioProgram?.(this.state.mode);
    await this.loadCatalog();
    this.renderInspector();

    const demoImg = this.createDemoArt();
    this.sourceImg = demoImg;
    this.isUserImage = false;
    this.preview2D.setSourceImage(demoImg, false);
    this.imageAnalysisUI?.setSourceImage();
    this.rebuildAndRender();
    // Automatikus helyreállítási keresés kikapcsolva: induláskor nem kérdezünk rá
    // a korábbi munkamenetre, és a Mégse választás sem tölthet be mentett modellt.
    const requestedProjectId = new URLSearchParams(window.location.search).get("projectId");
    if (requestedProjectId) {
      try {
        await this.openProject(requestedProjectId);
        document.getElementById("dashboardHome")?.setAttribute("hidden", "");
        document.getElementById("workspaceRoot")?.removeAttribute("hidden");
      } catch (error) {
        console.warn("A kért projekt nem nyitható meg:", error);
      }
    }
    this.undoManager.reset();
    document.documentElement.removeAttribute("data-studio-boot");
  }

  async loadCatalog() {
    try {
      const resp = await fetch("./catalog.json");
      this.catalog = await resp.json();
    } catch (_) {
      this.catalog = { categories: [] };
    }
    this.renderCatalog("");
  }

  bindShellChrome() {
    const appMenu = document.getElementById("appMenuDrawer");
    const collapseBtn = document.getElementById("collapseSidebarBtn");
    const sidebar = document.getElementById("catalogSidebar");
    const backdrop = document.getElementById("mobileBackdrop");
    const searchInput = document.getElementById("catalogSearchInput");
    const toggleInspectorBtn = document.getElementById("toggleInspectorBtn");
    const inspectorPane = document.getElementById("inspectorPane");
    const uploadInput = document.getElementById("imageUploadInput");
    document.getElementById("projectsToolbarBtn")?.addEventListener("click", () => this.openProjects());
    document.getElementById("mobileProjectsBtn")?.addEventListener("click", (event) => { event.preventDefault(); window.location.href = "./projects.html"; });
    const langSelect = document.getElementById("langSelect");
    const profileBtn = document.getElementById("profileBtn");
    const profileDialog = document.getElementById("profileDialog");
    const closeProfileBtn = document.getElementById("closeProfileBtn");

    bindStudioNavigation(this);
    bindUniversalStudioWorkspace(this);
    document.getElementById("studioSaveBtn")?.addEventListener("click", () => this.openProjects());
    document.getElementById("studioOpenImageBtn")?.addEventListener("click", () => document.getElementById("imageUploadInput")?.click());
    this.exportManagerUI = new ExportManagerUI(this);
    this.exportManagerUI.bind();
    bindThemeSettings();
    bindPullToRefresh();
    this.bindProjectManagement();
    this.undoManager.bindControls();

    langSelect?.addEventListener("change", (e) => {
      setLanguage(e.target.value);
      this.renderCatalog(searchInput?.value || "");
      this.renderInspector();
      this.updateHeaderBadges();
      this.undoManager?.updateControls();
      const statusEl = document.getElementById("imageStatusText");
      if (statusEl && !this.isUserImage) {
        statusEl.textContent = t("ui.noImageLoaded");
      }
    });

    const setAppMenu = bindPlatformShell();
    document.getElementById("appMenuProfileBtn")?.addEventListener("click", () => { setAppMenu(false); document.getElementById("desktopProfileAccountBtn")?.click(); });
    appMenu?.querySelectorAll("[data-open-tool]")?.forEach((button) => {
      button.addEventListener("click", () => {
        setAppMenu(false);
        document.getElementById(button.dataset.openTool)?.click();
      });
    });
    document.querySelectorAll("dialog").forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });

    collapseBtn?.addEventListener("click", () => {
      sidebar?.classList.toggle("is-collapsed");
    });

    backdrop?.addEventListener("click", () => {
      sidebar?.classList.remove("is-mobile-open");
      backdrop?.classList.remove("is-visible");
    });

    searchInput?.addEventListener("input", (e) => {
      this.renderCatalog(e.target.value || "");
    });

    toggleInspectorBtn?.addEventListener("click", () => {
      inspectorPane?.classList.toggle("is-hidden-panel");
    });

    uploadInput?.addEventListener("change", async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const img = await this.fileToImage(file);
      if (!img) return;
      this.sourceImg = img;
      this.isUserImage = true;
      // A méretarány-kapcsoló az importált kép valódi képarányát kövesse.
      this.state.aspectRatio = (img.naturalWidth || img.width || 1) / Math.max(1, img.naturalHeight || img.height || 1);
      if (this.state.maintainAspectRatio) {
        this.state.heightMm = Math.max(20, Math.min(240, Math.round(this.state.widthMm / this.state.aspectRatio)));
        const heightRange = document.getElementById("rng_heightMm");
        const heightNumber = document.getElementById("num_heightMm");
        if (heightRange) heightRange.value = String(this.state.heightMm);
        if (heightNumber) heightNumber.value = String(this.state.heightMm);
      }
      // Új kép esetén mindig az aktuális képhez számolt automatikus paletta legyen az alap.
      this.state.paletteColors = [];

      const statusEl = document.getElementById("imageStatusText");
      if (statusEl) {
        statusEl.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight}px)`;
      }

      this.preview2D.setSourceImage(img, true);
      this.imageAnalysisUI?.setSourceImage();
      // A paletta és a 3D háló ugyanabból a betöltött képből épül fel.
      try {
        this.applyAutomaticPalette();
      } catch (error) {
        console.error("Image-to-model generation failed:", error);
        if (statusEl) statusEl.textContent = `A kép betöltődött, de a 3D modell nem készült el: ${error?.message || "ismeretlen hiba"}`;
        this.viewport?.showModelError?.(error);
      }
      this.undoManager.record("Kép cseréje");
    });

    const profileMenu = document.getElementById("desktopProfileMenu");
    const setProfileMenu = (open) => {
      if (!profileMenu || !profileBtn) return;
      profileMenu.hidden = !open;
      profileBtn.setAttribute("aria-expanded", String(open));
    };
    profileBtn?.addEventListener("click", () => setProfileMenu(profileMenu?.hidden ?? true));
    document.getElementById("desktopProfileAccountBtn")?.addEventListener("click", () => {
      setProfileMenu(false);
      const body = document.getElementById("profileModalBody");
      if (body) {
        body.innerHTML = `
          <p><strong>${t("profile.activeMode")}:</strong> ${this.state.mode === "lithophane" ? t("profile.modeLitho") : t("profile.modeEmbossTwoSided")}</p>
          <p><strong>${t("profile.frame")}:</strong> ${this.state.frameEnabled ? t("profile.frameOn", { outer: this.state.frameOuterDiameterMm, inner: this.state.frameInnerDiameterMm }) : t("profile.frameOff")}</p>
          <p><strong>${t("profile.shape")}:</strong> ${getShapeLabel(this.state.shapeId)}</p>
        `;
      }
      profileDialog?.showModal();
    });
    document.getElementById("desktopProjectsBtn")?.addEventListener("click", () => { setProfileMenu(false); window.location.href = "./projects.html"; });
    document.getElementById("desktopSettingsBtn")?.addEventListener("click", () => { setProfileMenu(false); document.getElementById("appMenuSettingsBtn")?.click(); });
    document.addEventListener("click", (event) => { if (!event.target.closest(".profile-menu-wrap")) setProfileMenu(false); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") setProfileMenu(false); });
    closeProfileBtn?.addEventListener("click", () => profileDialog?.close());
  }


  bindProjectManagement() {
    const dialog = document.getElementById("projectsDialog");
    const closeButton = document.getElementById("closeProjectsBtn");
    const saveButton = document.getElementById("saveProjectBtn");
    const nameInput = document.getElementById("projectNameInput");
    const listHost = document.getElementById("projectsList");
    const status = document.getElementById("projectsStatus");

    const setStatus = (message, isError = false) => {
      if (!status) return;
      status.textContent = message;
      status.dataset.error = String(isError);
    };

    closeButton?.addEventListener("click", () => dialog?.close());
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });

    const persistCurrentProject = async (forceNew = false) => {
      if (this.projectBusy) return;
      const name = nameInput?.value?.trim();
      if (!name) {
        setStatus(t("projects.nameRequired"), true);
        nameInput?.focus();
        return;
      }
      this.projectBusy = true;
      if (saveButton) saveButton.disabled = true;
      const saveAsNewButton = document.getElementById("saveProjectAsNewBtn");
      if (saveAsNewButton) saveAsNewButton.disabled = true;
      setStatus(t("projects.saving"));
      try {
        const sourceImage = await this.sourceImageToBlob();
        const record = await saveProject({
          id: forceNew ? undefined : (this.currentProjectId || undefined),
          name,
          state: this.state,
          sourceImage,
          analysis: this.imageAnalysisUI?.getAnalysisResult() ? serializeAnalysisResult(this.imageAnalysisUI.getAnalysisResult()) : null
        });
        this.currentProjectId = record.id;
        this.currentProjectName = record.name;
        if (nameInput) nameInput.value = record.name;
        await clearRecovery().catch(() => {});
        setStatus(forceNew ? t("projects.savedAsNew") : t("projects.saved"));
        await this.renderProjectsList();
      } catch (error) {
        setStatus(error.message || t("projects.saveFailed"), true);
      } finally {
        this.projectBusy = false;
        if (saveButton) saveButton.disabled = false;
        if (saveAsNewButton) saveAsNewButton.disabled = false;
      }
    };
    saveButton?.addEventListener("click", () => persistCurrentProject(false));
    document.getElementById("saveProjectAsNewBtn")?.addEventListener("click", () => persistCurrentProject(true));

    listHost?.addEventListener("click", async (event) => {
      const button = event.target.closest("button[data-project-action]");
      if (!button || this.projectBusy) return;
      const { projectAction, projectId, projectName } = button.dataset;
      this.projectBusy = true;
      listHost.querySelectorAll("button").forEach((item) => { item.disabled = true; });
      try {
        if (projectAction === "open") {
          await this.openProject(projectId);
          if (nameInput) nameInput.value = this.currentProjectName;
          setStatus(t("projects.opened"));
          await this.renderProjectsList();
        } else if (projectAction === "delete") {
          const confirmed = window.confirm(t("projects.confirmDelete", { name: projectName || "" }));
          if (!confirmed) return;
          await deleteProject(projectId);
          if (this.currentProjectId === projectId) {
            this.currentProjectId = null;
            this.currentProjectName = "";
          }
          setStatus(t("projects.deleted"));
          await this.renderProjectsList();
        }
      } catch (error) {
        setStatus(error.message || t("projects.operationFailed"), true);
      } finally {
        this.projectBusy = false;
        listHost.querySelectorAll("button").forEach((item) => { item.disabled = false; });
      }
    });
  }

  async openProjects() {
    const dialog = document.getElementById("projectsDialog");
    const nameInput = document.getElementById("projectNameInput");
    if (nameInput) nameInput.value = this.currentProjectName || "";
    await this.renderProjectsList();
    if (dialog && !dialog.open) dialog.showModal();
  }

  async renderProjectsList() {
    const host = document.getElementById("projectsList");
    if (!host) return;
    try {
      const projects = await listProjects();
      if (!projects.length) {
        host.innerHTML = '<p class="projects-empty">' + t("projects.empty") + '</p>';
        return;
      }
      host.innerHTML = projects.map((project) => {
        const safeName = this.escapeHtml(project.name);
        const date = new Date(project.updatedAt).toLocaleString(getLanguage() === "hu" ? "hu-HU" : "en-US");
        const mode = project.mode === "lithophane" ? t("tool.lithophane") : t("tool.emboss");
        return `
          <article class="project-list-item">
            <div class="project-list-meta">
              <strong>${safeName}</strong>
              <small>${mode} · ${this.escapeHtml(date)}${project.hasSourceImage ? "" : " · " + t("projects.noImage")}</small>
            </div>
            <div class="project-list-actions">
              <button type="button" class="ghost-btn compact-btn" data-project-action="open" data-project-id="${this.escapeHtml(project.id)}">${t("projects.open")}</button>
              <button type="button" class="ghost-btn compact-btn" data-project-action="delete" data-project-id="${this.escapeHtml(project.id)}" data-project-name="${safeName}">${t("projects.delete")}</button>
            </div>
          </article>`;
      }).join("");
    } catch (error) {
      host.textContent = error.message || t("projects.listFailed");
    }
  }

  escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  sourceImageToBlob() {
    if (!this.sourceImg) return Promise.resolve(null);
    const canvas = document.createElement("canvas");
    const width = this.sourceImg.naturalWidth || this.sourceImg.width;
    const height = this.sourceImg.naturalHeight || this.sourceImg.height;
    if (!width || !height) return Promise.reject(new Error(t("projects.invalidImage")));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return Promise.reject(new Error(t("projects.imageReadFailed")));
    context.drawImage(this.sourceImg, 0, 0, width, height);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(t("projects.imageSaveFailed")));
      }, "image/png");
    });
  }

  async openProject(projectId) {
    const record = await loadProject(projectId);
    if (!record) throw new Error(t("projects.notFound"));
    if (!record.sourceImage) throw new Error(t("projects.noImageToOpen"));

    // Dekódolás a jelenlegi szerkesztési munkamenet módosítása előtt.
    const image = await this.fileToImage(record.sourceImage);
    if (!image) throw new Error(t("projects.imageDecodeFailed"));

    const nextState = { ...createInitialStudioState(), ...record.state };
    this.state = nextState;
    this.sourceImg = image;
    this.isUserImage = true;
    this.currentProjectId = record.id;
    this.currentProjectName = record.name;

    const status = document.getElementById("imageStatusText");
    if (status) status.textContent = `${record.name} (${image.naturalWidth}×${image.naturalHeight}px)`;
    this.preview2D?.setSourceImage(image, true);
    this.imageAnalysisUI?.setSourceImage();
    if (record.analysis) {
      try { this.imageAnalysisUI?.restoreAnalysisResult(deserializeAnalysisResult(record.analysis)); }
      catch (error) { console.warn("A mentett M06 elemzés nem állítható vissza; újraelemzés indul.", error); }
    }
    this.renderCatalog(document.getElementById("catalogSearchInput")?.value || "");
    this.renderInspector();
    this.updateHeaderBadges();
    this.rebuildAndRender();
    this.undoManager?.reset();
  }

  renderCatalog(queryText) {
    const container = document.getElementById("catalogListContainer");
    if (!container || !this.catalog) return;

    const q = queryText.trim().toLowerCase();
    container.innerHTML = "";

    for (const cat of this.catalog.categories || []) {
      const matchingItems = (cat.items || []).filter((item) => {
        if (!q) return true;
        const label = this.getItemLabel(item.id, item.labelKey).toLowerCase();
        const tags = (item.tags || []).join(" ").toLowerCase();
        return label.includes(q) || tags.includes(q) || item.id.includes(q);
      });

      if (matchingItems.length === 0) continue;

      const catEl = document.createElement("div");
      catEl.className = "menu-category is-open";

      const headerBtn = document.createElement("button");
      headerBtn.type = "button";
      headerBtn.className = "menu-category-header";
      headerBtn.innerHTML = `<span>${getCategoryLabel(cat.id)}</span><span>▾</span>`;
      headerBtn.addEventListener("click", () => {
        catEl.classList.toggle("is-open");
      });

      const itemsWrap = document.createElement("div");
      itemsWrap.className = "menu-category-items";

      for (const item of matchingItems) {
        const btn = document.createElement("button");
        btn.type = "button";
        const isActive =
          (cat.id === "generators" && item.id === this.state.mode) ||
          (cat.id !== "generators" && item.id === this.state.shapeId);
        btn.className = `menu-item${isActive ? " is-active" : ""}`;
        const label = this.getItemLabel(item.id, item.labelKey);
        btn.innerHTML = `<span>${label}</span>${item.plan === "pro" ? '<span class="badge-pro">PRO</span>' : ""}`;

        btn.addEventListener("click", () => {
          if (cat.id === "generators") {
            this.state.mode = item.id === "lithophane" ? "lithophane" : "emboss";
          } else {
            this.state.shapeId = item.id;
          }
          this.updateHeaderBadges();
          this.renderCatalog(queryText);
          this.renderInspector();
          this.rebuildAndRender();
          this.undoManager?.record("Alakzat vagy generátor módosítása");

          if (window.innerWidth <= 900) {
            document.getElementById("catalogSidebar")?.classList.remove("is-mobile-open");
            document.getElementById("mobileBackdrop")?.classList.remove("is-visible");
          }
        });

        itemsWrap.appendChild(btn);
      }

      catEl.appendChild(headerBtn);
      catEl.appendChild(itemsWrap);
      container.appendChild(catEl);
    }

    this.updateHeaderBadges();
  }

  getItemLabel(id, fallbackKey) {
    if (id === "emboss") return t("tool.emboss");
    if (id === "lithophane") return t("tool.lithophane");
    return t(`shape.${id}`) || fallbackKey || id;
  }

  updateHeaderBadges() {
    document.getElementById("navLithophaneBtn")?.classList.toggle("is-active", this.state.mode === "lithophane");
    document.getElementById("navEmbossBtn")?.classList.toggle("is-active", this.state.mode === "emboss");
    const editorSelect = document.getElementById("studioEditorSelect");
    if (editorSelect) editorSelect.value = this.state.mode;
    window.activateStudioProgram?.(this.state.mode);

    const modeBadge = document.getElementById("activeModeBadge");
    if (modeBadge) {
      modeBadge.textContent = this.state.mode === "lithophane" ? t("badge.lithophane") : t("badge.emboss");
    }
    const shapeEl = document.getElementById("activeShapeLabel");
    if (shapeEl) {
      shapeEl.textContent = getShapeLabel(this.state.shapeId);
    }
  }

  /**
   * Csúszka + pontos számbeviteli mező (input[type="number"]) páros HTML generálása.
   */
  renderPairedParam({ idBase, label, unit = "", min, max, step = 1, value, decimals = 0 }) {
    const formatted = decimals > 0 ? Number(value).toFixed(decimals) : String(Math.round(Number(value)));
    return `
      <div class="param-field">
        <div class="param-header-row">
          <span>${label}</span>
        </div>
        <div class="param-controls-row">
          <input id="rng_${idBase}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
          <input id="num_${idBase}" class="param-num-input" type="number" min="${min}" max="${max}" step="${step}" value="${formatted}" aria-label="${label}" />
        </div>
      </div>
    `;
  }

  renderInspector() {
    renderStudioInspector(this);
    window.activateStudioProgram?.(this.state.mode);
    const root = document.getElementById("workspaceRoot");
    const requested = root?.dataset.activeStudioCategory;
    const fallback = this.state.mode === "lithophane" ? "image" : "mode";
    window.activateStudioCategory?.(requested || fallback);
  }


  applyAutomaticPalette() {
    if (!this.sourceImg) return;
    const paletteCount = Math.max(2, Math.min(16, Number(this.state.paletteCount) || 4));
    const modelData = createStudioModelData(this.sourceImg, this.state);
    this.state.paletteColors = suggestPalette(modelData.rgbGrid, paletteCount);
    this.latestModelData = modelData;
    const host = document.getElementById("paletteColorControls");
    if (host) host.dataset.count = "";
    this.renderPaletteControls();
    this.rebuildAndRender();
  }

  rebuildAndRender() {
    if (!this.sourceImg) return;
    this.scheduleRecoverySave();
    if (this._rebuildRaf) cancelAnimationFrame(this._rebuildRaf);
    this._rebuildRaf = requestAnimationFrame(() => {
      this._rebuildRaf = null;
      try {
        this._performRebuildAndRender();
      } catch (error) {
        console.error("Studio model rebuild failed:", error);
        const statusEl = document.getElementById("imageStatusText");
        if (statusEl) statusEl.textContent = `A 3D modell frissítése nem sikerült: ${error?.message || "ismeretlen hiba"}`;
        this.viewport?.showModelError?.(error);
      }
    });
  }

  _performRebuildAndRender() {
    if (!this.sourceImg) return;
    this.preview2D?.updateSettings({
      shapeId: this.state.shapeId,
      innerMarginPx: this.state.innerMarginPx,
      zoomPct: this.state.zoomPct,
      offsetXPct: this.state.offsetXPct,
      offsetYPct: this.state.offsetYPct,
      flipHorizontal: this.state.flipHorizontal,
      flipVertical: this.state.flipVertical,
      rotationDeg: this.state.rotationDeg
    });

    this.latestModelData = createStudioModelData(this.sourceImg, this.state);
    const paletteCount = Math.max(2, Math.min(16, Number(this.state.paletteCount) || 4));
    if (!Array.isArray(this.state.paletteColors) || this.state.paletteColors.length !== paletteCount) {
      this.state.paletteColors = suggestPalette(this.latestModelData.rgbGrid, paletteCount);
    }
    const optimized = quantizeImage(
      this.latestModelData.rgbGrid,
      this.latestModelData.cols,
      this.latestModelData.rows,
      this.state.paletteColors,
      this.state.paletteDither !== false
    );
    this.latestModelData.paletteColors = optimized.palette;
    this.latestModelData.paletteIndexGrid = optimized.indices;
    this.latestModelData.displayRgbGrid = optimized.rgb;
    const frameHex = ({ pla_white: "#E2E8F0", silk_white: "#F8FAFC", gold: "#EAB308", marble: "#DBE2EC", bronze: "#B45309" })[this.state.materialPreset] || "#E2E8F0";
    this.latestModelData.framePaletteIndex = nearestPaletteIndex(frameHex, optimized.palette);
    this.renderPaletteControls();
    this.latestModelData.materialPreset = this.state.materialPreset;
    this.viewport?.updateSolidMesh(this.latestModelData, this.state.materialPreset, this.state.backlit, this.state.printColorMode, this.state.backlightBrightness);
  }

  scheduleRecoverySave() {
    if (!this.isUserImage || !this.sourceImg) return;
    if (this.recoverySaveTimer) clearTimeout(this.recoverySaveTimer);
    this.recoverySaveTimer = setTimeout(async () => {
      this.recoverySaveTimer = null;
      try {
        const sourceImage = await this.sourceImageToBlob();
        await saveRecovery({
          state: this.state,
          sourceImage,
          analysis: this.imageAnalysisUI?.getAnalysisResult()
            ? serializeAnalysisResult(this.imageAnalysisUI.getAnalysisResult()) : null
        });
        const status = document.getElementById("studioSaveStatus");
        if (status) status.textContent = "Helyben mentve";
      } catch (error) {
        console.warn("Studio recovery save failed:", error);
        const status = document.getElementById("studioSaveStatus");
        if (status) status.textContent = "Helyi mentés sikertelen";
      }
    }, 900);
  }

  async restoreRecoveryIfAvailable() {
    let recovery;
    try { recovery = await loadRecovery(); }
    catch (error) { console.warn("Studio recovery lookup failed:", error); return false; }
    if (!recovery?.sourceImage || !recovery.state) return false;
    const restore = window.confirm("Találtam egy korábban félbehagyott, helyben mentett munkamenetet. Szeretnéd visszaállítani?");
    if (!restore) {
      await clearRecovery().catch(() => {});
      return false;
    }
    const image = await this.fileToImage(recovery.sourceImage);
    if (!image) throw new Error("A helyreállítási kép nem olvasható.");
    this.state = { ...createInitialStudioState(), ...recovery.state };
    this.sourceImg = image;
    this.isUserImage = true;
    this.currentProjectId = null;
    this.currentProjectName = "";
    const status = document.getElementById("imageStatusText");
    if (status) status.textContent = "Helyreállított munkamenet";
    this.preview2D?.setSourceImage(image, true);
    this.imageAnalysisUI?.setSourceImage();
    if (recovery.analysis) {
      try { this.imageAnalysisUI?.restoreAnalysisResult(deserializeAnalysisResult(recovery.analysis)); }
      catch (error) { console.warn("A helyreállított képelemzés nem állítható vissza.", error); }
    }
    this.renderInspector();
    this.updateHeaderBadges();
    this.rebuildAndRender();
    return true;
  }

  renderPaletteControls() {
    const host = document.getElementById("paletteColorControls");
    if (!host) return;
    const colors = this.state.paletteColors || [];
    if (host.dataset.count === String(colors.length) && host.childElementCount === colors.length) {
      host.querySelectorAll("input[type=color]").forEach(input => {
        const index = Number(input.dataset.paletteIndex);
        if (colors[index]) input.value = colors[index];
      });
      return;
    }
    host.dataset.count = String(colors.length);
    host.innerHTML = colors.map((color, i) => `
      <label class="palette-color-row"><span>Filament ${i + 1}</span><input type="color" data-palette-index="${i}" value="${color}" aria-label="Filament ${i + 1} színe"/></label>
    `).join("");
    host.querySelectorAll("input[type=color]").forEach(input => input.addEventListener("input", e => {
      const index = Number(e.target.dataset.paletteIndex);
      this.state.paletteColors[index] = e.target.value.toUpperCase();
      this.rebuildAndRender();
    }));
  }

  createDemoArt() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");

    // Látható, semleges körmedál-minta az első betöltéshez.
    // A kontrasztos koncentrikus gyűrűk valódi magasságkülönbséget adnak
    // a domborműnek, így az alapnézet nem üres, sík korongként jelenik meg.
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(128, 128);
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fillStyle = "#424b5b";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 99, 0, Math.PI * 2);
    ctx.fillStyle = "#dce3ed";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.fillStyle = "#687487";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.fillStyle = "#e8edf4";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#aeb8c7";
    ctx.fill();
    ctx.restore();
    return c;
  }

  fileToImage(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }
}

const studioApp = new StudioAppShell();
window.studioApp = studioApp;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => studioApp.init());
} else {
  studioApp.init();
}
