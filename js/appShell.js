/**
 * js/appShell.js
 * Összeköti a catalog.json menüt, a Dombor és Litofán módokat, a külső/belső átmérőjű 3D keretet,
 * a pontos számbeviteli mezőket (csúszkával szinkronizálva), a 2D előnézeteket, a 3D renderelőt
 * és a bináris STL exportot.
 */

import { ThreeViewport } from "./threeViewport.js";
import { Preview2DPanel } from "./preview2D.js";
import { buildStudioModelData } from "./modelBuilder.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";
import { getLanguage, setLanguage, applyTranslationsToDOM, t } from "./i18n.js";
import { bindStudioNavigation } from "./studioNavigation.js";
import { createInitialStudioState } from "./studioState.js";
import { renderStudioInspector } from "./inspectorRenderer.js";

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
    const navLithoBtn = document.getElementById("navLithophaneBtn");
    const navEmbossBtn = document.getElementById("navEmbossBtn");
    const navShapesBtn = document.getElementById("navShapesBtn");
    const setModeFromNav = (mode) => {
      this.state.mode = mode;
      this.updateHeaderBadges();
      this.renderInspector();
      this.rebuildAndRender();
      navLithoBtn?.classList.toggle("is-active", mode === "lithophane");
      navEmbossBtn?.classList.toggle("is-active", mode === "emboss");
    };
    navLithoBtn?.addEventListener("click", () => setModeFromNav("lithophane"));
    navEmbossBtn?.addEventListener("click", () => setModeFromNav("emboss"));
    navShapesBtn?.addEventListener("click", () => {
      sidebar?.classList.toggle("is-mobile-open");
      backdrop?.classList.toggle("is-visible");
    });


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

    menuBtn?.addEventListener("click", () => {
      if (window.innerWidth <= 900) {
        sidebar?.classList.toggle("is-mobile-open");
        backdrop?.classList.toggle("is-visible");
      } else {
        sidebar?.classList.toggle("is-collapsed");
      }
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

      const statusEl = document.getElementById("imageStatusText");
      if (statusEl) {
        statusEl.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight}px)`;
      }

      this.preview2D.setSourceImage(img, true);
      this.rebuildAndRender();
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

  bindInspectorEvents() {
    document.getElementById("ctrlModeSelect")?.addEventListener("change", (e) => {
      this.state.mode = e.target.value;
      this.updateHeaderBadges();
      this.renderInspector();
      this.rebuildAndRender();
    });

    this.bindPaired({ idBase: "widthMm", min: 20, max: 240, decimals: 0, onValue: (v) => { this.state.widthMm = v; } });
    this.bindPaired({ idBase: "heightMm", min: 20, max: 240, decimals: 0, onValue: (v) => { this.state.heightMm = v; } });
    this.bindPaired({
      idBase: "innerMarginPx",
      min: 0,
      max: 80,
      decimals: 0,
      onValue: (v) => {
        this.state.innerMarginPx = v;
        this.preview2D.updateSettings({ innerMarginPx: v });
      }
    });

    document.getElementById("ctrlFrameEnabled")?.addEventListener("change", (e) => {
      this.state.frameEnabled = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    this.bindPaired({
      idBase: "frameOuterDia",
      min: 15,
      max: 260,
      decimals: 1,
      onValue: (v) => {
        this.state.frameOuterDiameterMm = v;
        if (this.state.frameInnerDiameterMm >= v) {
          this.state.frameInnerDiameterMm = Math.max(10, Number((v - 4).toFixed(1)));
          const innerRng = document.getElementById("rng_frameInnerDia");
          const innerNum = document.getElementById("num_frameInnerDia");
          const innerLbl = document.getElementById("lbl_frameInnerDia");
          if (innerRng) innerRng.value = String(this.state.frameInnerDiameterMm);
          if (innerNum) innerNum.value = this.state.frameInnerDiameterMm.toFixed(1);
          if (innerLbl) innerLbl.textContent = this.state.frameInnerDiameterMm.toFixed(1);
        }
      }
    });

    this.bindPaired({
      idBase: "frameInnerCorner",
      min: 0,
      max: 100,
      decimals: 0,
      onValue: (v) => { this.state.frameInnerCornerRadiusPct = v; }
    });

    this.bindPaired({
      idBase: "frameEdgeBow",
      min: -100,
      max: 100,
      decimals: 0,
      onValue: (v) => { this.state.frameEdgeBowPct = v; }
    });

    this.bindPaired({
      idBase: "frameInnerDia",
      min: 10,
      max: 250,
      decimals: 1,
      onValue: (v) => {
        this.state.frameInnerDiameterMm = v;
        if (this.state.frameOuterDiameterMm <= v) {
          this.state.frameOuterDiameterMm = Number((v + 4).toFixed(1));
          const outerRng = document.getElementById("rng_frameOuterDia");
          const outerNum = document.getElementById("num_frameOuterDia");
          const outerLbl = document.getElementById("lbl_frameOuterDia");
          if (outerRng) outerRng.value = String(this.state.frameOuterDiameterMm);
          if (outerNum) outerNum.value = this.state.frameOuterDiameterMm.toFixed(1);
          if (outerLbl) outerLbl.textContent = this.state.frameOuterDiameterMm.toFixed(1);
        }
      }
    });

    this.bindPaired({ idBase: "baseThick", min: 0.6, max: 8.0, decimals: 1, onValue: (v) => { this.state.baseThicknessMm = v; } });
    this.bindPaired({ idBase: "reliefDepth", min: 0.2, max: 6.0, decimals: 1, onValue: (v) => { this.state.reliefDepthMm = v; } });

    document.getElementById("ctrlReliefSides")?.addEventListener("change", (e) => {
      this.state.twoSided = e.target.value === "two";
      this.rebuildAndRender();
    });

    document.getElementById("ctrlExport3mfBtn")?.addEventListener("click", async () => {
      if (!this.latestModelData) return;
      const target = document.getElementById("ctrl3mfTarget")?.value || "bambu";
      const name = this.state.mode + "_" + this.state.shapeId + "_" +
        Math.round(this.latestModelData.widthMm) + "x" +
        Math.round(this.latestModelData.heightMm) + "mm_" + target + ".3mf";
      try {
        await exportSolidModelTo3MF(this.latestModelData, name, target, this.state.printColorMode);
      } catch (error) {
        window.alert(error?.message || "A 3MF exportálása nem sikerült.");
      }
    });
  }

  /**
   * Szinkronban tartja a range csúszkát és a number beviteli mezőt.
   */
  bindPaired({ idBase, min, max, decimals = 0, onValue }) {
    const rng = document.getElementById(`rng_${idBase}`);
    const num = document.getElementById(`num_${idBase}`);
    const lbl = document.getElementById(`lbl_${idBase}`);
    if (!rng || !num) return;

    const clampAndFormat = (raw) => {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return null;
      const clamped = Math.max(min, Math.min(max, parsed));
      const factor = Math.pow(10, decimals);
      const rounded = Math.round(clamped * factor) / factor;
      return {
        numVal: rounded,
        textVal: decimals > 0 ? rounded.toFixed(decimals) : String(Math.round(rounded))
      };
    };

    rng.addEventListener("input", (e) => {
      const res = clampAndFormat(e.target.value);
      if (!res) return;
      num.value = res.textVal;
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      this.rebuildAndRender();
    });

    num.addEventListener("change", (e) => {
      const res = clampAndFormat(e.target.value);
      if (!res) return;
      num.value = res.textVal;
      rng.value = String(res.numVal);
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      this.rebuildAndRender();
    });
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

    this.latestModelData = buildStudioModelData(this.sourceImg, this.state);
    this.latestModelData.materialPreset = this.state.materialPreset;
    this.viewport?.updateSolidMesh(this.latestModelData, this.state.materialPreset, this.state.backlit, this.state.printColorMode);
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
