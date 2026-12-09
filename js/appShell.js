/**
 * js/appShell.js
 * Összeköti a catalog.json menüt, a Dombor és Litofán módokat, a külső/belső átmérőjű 3D keretet,
 * a pontos számbeviteli mezőket (csúszkával szinkronizálva), a 2D előnézeteket, a 3D renderelőt
 * és a bináris STL exportot.
 */

import { ThreeViewport } from "./threeViewport.js";
import { Preview2DPanel } from "./preview2D.js";
import { createStudioModelData } from "./studioCore.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";
import { getLanguage, setLanguage, applyTranslationsToDOM, t } from "./i18n.js";
import { bindStudioNavigation } from "./studioNavigation.js";
import { createInitialStudioState } from "./studioState.js";
import { renderStudioInspector } from "./inspectorRenderer.js";
import { suggestPalette, quantizeImage, nearestPaletteIndex } from "./colorPaletteOptimizer.js";
import { bindThemeSettings } from "./themeSettings.js";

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
  }

  async init() {
    const vpContainer = document.getElementById("threeViewportContainer");
    this.viewport = new ThreeViewport(vpContainer);

    const panelContainer = document.getElementById("modePanelContainer");
    this.preview2D = new Preview2DPanel(panelContainer);

    const langSelect = document.getElementById("langSelect");
    if (langSelect) {
      langSelect.value = getLanguage();
    }
    applyTranslationsToDOM(document);
    this.bindShellChrome();
    await this.loadCatalog();
    this.renderInspector();

    const demoImg = this.createDemoArt();
    this.sourceImg = demoImg;
    this.isUserImage = false;
    this.preview2D.setSourceImage(demoImg, false);
    this.rebuildAndRender();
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
    const menuBtn = document.getElementById("menuToggleBtn");
    const appMenu = document.getElementById("appMenuDrawer");
    const appMenuBackdrop = document.getElementById("appMenuBackdrop");
    const closeAppMenu = document.getElementById("closeAppMenuBtn");
    const collapseBtn = document.getElementById("collapseSidebarBtn");
    const sidebar = document.getElementById("catalogSidebar");
    const backdrop = document.getElementById("mobileBackdrop");
    const searchInput = document.getElementById("catalogSearchInput");
    const toggleInspectorBtn = document.getElementById("toggleInspectorBtn");
    const inspectorPane = document.getElementById("inspectorPane");
    const uploadInput = document.getElementById("imageUploadInput");
    const langSelect = document.getElementById("langSelect");
    const profileBtn = document.getElementById("profileBtn");
    const profileDialog = document.getElementById("profileDialog");
    const closeProfileBtn = document.getElementById("closeProfileBtn");

    bindStudioNavigation(this);
    bindThemeSettings();

    langSelect?.addEventListener("change", (e) => {
      setLanguage(e.target.value);
      this.renderCatalog(searchInput?.value || "");
      this.renderInspector();
      this.updateHeaderBadges();
      const statusEl = document.getElementById("imageStatusText");
      if (statusEl && !this.isUserImage) {
        statusEl.textContent = t("ui.noImageLoaded");
      }
    });

    const setAppMenu = (open) => {
      appMenu?.classList.toggle("is-open", open);
      appMenuBackdrop?.classList.toggle("is-visible", open);
    };
    menuBtn?.addEventListener("click", () => setAppMenu(true));
    closeAppMenu?.addEventListener("click", () => setAppMenu(false));
    appMenuBackdrop?.addEventListener("click", () => setAppMenu(false));
    document.getElementById("appMenuProfileBtn")?.addEventListener("click", () => {
      setAppMenu(false);
      profileBtn?.click();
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
      // Új kép esetén mindig az aktuális képhez számolt automatikus paletta legyen az alap.
      this.state.paletteColors = [];

      const statusEl = document.getElementById("imageStatusText");
      if (statusEl) {
        statusEl.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight}px)`;
      }

      this.preview2D.setSourceImage(img, true);
      // A paletta már a kép betöltésekor, a kép tényleges RGB-rácsából készül.
      this.applyAutomaticPalette();
    });

    profileBtn?.addEventListener("click", () => {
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

    closeProfileBtn?.addEventListener("click", () => profileDialog?.close());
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
          <span><strong id="lbl_${idBase}">${formatted}</strong>${unit ? ` ${unit}` : ""}</span>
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
    if (this._rebuildRaf) cancelAnimationFrame(this._rebuildRaf);
    this._rebuildRaf = requestAnimationFrame(() => {
      this._rebuildRaf = null;
      this._performRebuildAndRender();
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
      flipHorizontal: this.state.flipHorizontal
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
    this.viewport?.updateSolidMesh(this.latestModelData, this.state.materialPreset, this.state.backlit, this.state.printColorMode);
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
    // Semleges, egyszínű próbaminta: ne jelenjen meg kicsinyített jel a modell közepén.
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, 256, 256);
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
