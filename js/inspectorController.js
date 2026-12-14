/**
 * Inspector event wiring and paired range/number input behavior.
 * The shell owns application state; this module owns Inspector interactions.
 */
import { bindExportDiagnostics } from "./exportDiagnosticsUI.js";

export function bindStudioInspectorEvents(app) {
    document.getElementById("ctrlShapeSelect")?.addEventListener("change", (e) => {
      app.state.shapeId = e.target.value;
      app.updateHeaderBadges();
      app.rebuildAndRender();
      app.undoManager?.record("Alakzat módosítása");
    });
    bindPairedControl(app, { idBase: "widthMm", min: 20, max: 240, decimals: 0, onValue: (v) => {
      app.state.widthMm = v;
      if (app.state.maintainAspectRatio && app.state.aspectRatio > 0) {
        app.state.heightMm = Math.max(20, Math.min(240, Math.round(v / app.state.aspectRatio)));
        syncPairedValue("heightMm", app.state.heightMm);
      }
    } });
    bindPairedControl(app, { idBase: "heightMm", min: 20, max: 240, decimals: 0, onValue: (v) => {
      app.state.heightMm = v;
      if (app.state.maintainAspectRatio && app.state.aspectRatio > 0) {
        app.state.widthMm = Math.max(20, Math.min(240, Math.round(v * app.state.aspectRatio)));
        syncPairedValue("widthMm", app.state.widthMm);
      }
    } });
    document.getElementById("ctrlMaintainAspect")?.addEventListener("change", (e) => {
      app.state.maintainAspectRatio = Boolean(e.target.checked);
      if (app.state.maintainAspectRatio) app.state.aspectRatio = app.state.widthMm / Math.max(1, app.state.heightMm);
      app.rebuildAndRender();
    });
    bindPairedControl(app, {
      idBase: "innerMarginPx",
      min: 0,
      max: 80,
      decimals: 0,
      onValue: (v) => {
        app.state.innerMarginPx = v;
        app.preview2D.updateSettings({ innerMarginPx: v });
      }
    });

    document.getElementById("ctrlFrameEnabled")?.addEventListener("change", (e) => {
      app.state.frameEnabled = Boolean(e.target.checked);
      app.rebuildAndRender();
    });

    bindPairedControl(app, {
      idBase: "frameOuterDia",
      min: 15,
      max: 260,
      decimals: 1,
      onValue: (v) => {
        app.state.frameOuterDiameterMm = v;
        if (app.state.frameInnerDiameterMm >= v) {
          app.state.frameInnerDiameterMm = Math.max(10, Number((v - 4).toFixed(1)));
          const innerRng = document.getElementById("rng_frameInnerDia");
          const innerNum = document.getElementById("num_frameInnerDia");
          const innerLbl = document.getElementById("lbl_frameInnerDia");
          if (innerRng) innerRng.value = String(app.state.frameInnerDiameterMm);
          if (innerNum) innerNum.value = app.state.frameInnerDiameterMm.toFixed(1);
          if (innerLbl) innerLbl.textContent = app.state.frameInnerDiameterMm.toFixed(1);
        }
      }
    });

    bindPairedControl(app, {
      idBase: "frameInnerZ", min: -10, max: 10, decimals: 1, onValue: (v) => { app.state.frameInnerZOffsetMm = v; }
    });
    bindPairedControl(app, {
      idBase: "frameOuterZ", min: -10, max: 10, decimals: 1, onValue: (v) => { app.state.frameOuterZOffsetMm = v; }
    });

    bindPairedControl(app, {
      idBase: "frameInnerCorner",
      min: 0,
      max: 100,
      decimals: 0,
      onValue: (v) => { app.state.frameInnerCornerRadiusPct = v; }
    });

    bindPairedControl(app, {
      idBase: "frameEdgeBow",
      min: -100,
      max: 100,
      decimals: 0,
      onValue: (v) => { app.state.frameEdgeBowPct = v; }
    });

    bindPairedControl(app, {
      idBase: "frameInnerDia",
      min: 10,
      max: 250,
      decimals: 1,
      onValue: (v) => {
        app.state.frameInnerDiameterMm = v;
        if (app.state.frameOuterDiameterMm <= v) {
          app.state.frameOuterDiameterMm = Number((v + 4).toFixed(1));
          const outerRng = document.getElementById("rng_frameOuterDia");
          const outerNum = document.getElementById("num_frameOuterDia");
          const outerLbl = document.getElementById("lbl_frameOuterDia");
          if (outerRng) outerRng.value = String(app.state.frameOuterDiameterMm);
          if (outerNum) outerNum.value = app.state.frameOuterDiameterMm.toFixed(1);
          if (outerLbl) outerLbl.textContent = app.state.frameOuterDiameterMm.toFixed(1);
        }
      }
    });

    bindPairedControl(app, { idBase: "zoomPct", min: 50, max: 300, decimals: 0, onValue: (v) => { app.state.zoomPct = v; } });
    bindPairedControl(app, { idBase: "offsetX", min: -100, max: 100, decimals: 0, onValue: (v) => { app.state.offsetXPct = v; } });
    bindPairedControl(app, { idBase: "offsetY", min: -100, max: 100, decimals: 0, onValue: (v) => { app.state.offsetYPct = v; } });
    bindPairedControl(app, { idBase: "smoothPct", min: 0, max: 100, decimals: 0, onValue: (v) => { app.state.edgeSmoothStrength = v / 100; } });
    bindPairedControl(app, { idBase: "rotationDeg", min: -180, max: 180, decimals: 0, onValue: (v) => { app.state.rotationDeg = v; } });
    bindPairedControl(app, { idBase: "brightness", min: -100, max: 100, decimals: 0, onValue: (v) => { app.state.brightness = v; } });
    bindPairedControl(app, { idBase: "contrast", min: 0, max: 250, decimals: 0, onValue: (v) => { app.state.contrast = v / 100; } });
    bindPairedControl(app, { idBase: "gamma", min: 20, max: 300, decimals: 0, onValue: (v) => { app.state.gamma = v / 100; } });
    bindPairedControl(app, { idBase: "denoise", min: 0, max: 100, decimals: 0, onValue: (v) => { app.state.denoiseStrength = v / 100; } });
    bindPairedControl(app, { idBase: "blur", min: 0, max: 100, decimals: 0, onValue: (v) => { app.state.blurStrength = v / 100; } });
    bindPairedControl(app, { idBase: "sharpen", min: 0, max: 200, decimals: 0, onValue: (v) => { app.state.sharpenStrength = v / 100; } });
    document.getElementById("ctrlFlipV")?.addEventListener("change", (e) => { app.state.flipVertical = Boolean(e.target.checked); app.rebuildAndRender(); });
    document.getElementById("ctrlToneCurve")?.addEventListener("change", (e) => { app.state.toneCurvePreset = e.target.value; app.rebuildAndRender(); });
    document.getElementById("ctrlFlipH")?.addEventListener("change", (e) => { app.state.flipHorizontal = Boolean(e.target.checked); app.rebuildAndRender(); });
    document.getElementById("ctrlMaterial")?.addEventListener("change", (e) => { app.state.materialPreset = e.target.value; app.rebuildAndRender(); });
    document.getElementById("ctrlPrintColorMode")?.addEventListener("change", (e) => { app.state.printColorMode = e.target.value; app.rebuildAndRender(); });
    document.getElementById("ctrlPaletteCount")?.addEventListener("change", (e) => {
      app.state.paletteCount = Number(e.target.value);
      app.state.paletteColors = [];
      const host = document.getElementById("paletteColorControls");
      if (host) host.dataset.count = "";
      app.rebuildAndRender();
    });
    document.getElementById("ctrlPaletteDither")?.addEventListener("change", (e) => {
      app.state.paletteDither = Boolean(e.target.checked);
      app.rebuildAndRender();
    });
    document.getElementById("ctrlSuggestPalette")?.addEventListener("click", () => {
      app.applyAutomaticPalette();
    });

    bindPairedControl(app, { idBase: "minThick", min: 0.4, max: 2.5, decimals: 1, onValue: (v) => {
      app.state.minThicknessMm = Math.min(v, app.state.maxThicknessMm - 0.2);
      syncPairedValue("minThick", app.state.minThicknessMm, 1);
      syncPairedValue("maxThick", app.state.maxThicknessMm, 1);
    } });
    bindPairedControl(app, { idBase: "maxThick", min: 1.2, max: 6.0, decimals: 1, onValue: (v) => {
      app.state.maxThicknessMm = Math.max(v, app.state.minThicknessMm + 0.2);
      syncPairedValue("maxThick", app.state.maxThicknessMm, 1);
      syncPairedValue("minThick", app.state.minThicknessMm, 1);
    } });

    bindPairedControl(app, { idBase: "baseThick", min: 0.6, max: 8.0, decimals: 1, onValue: (v) => { app.state.baseThicknessMm = v; } });
    bindPairedControl(app, { idBase: "reliefDepth", min: 0.2, max: 6.0, decimals: 1, onValue: (v) => { app.state.reliefDepthMm = v; } });

    document.getElementById("ctrlInvertRelief")?.addEventListener("change", (e) => {
      app.state.invertRelief = Boolean(e.target.checked);
      app.rebuildAndRender();
    });

    bindPairedControl(app, { idBase: "backlightBrightness", min: 0, max: 100, decimals: 0, onValue: (v) => { app.state.backlightBrightness = v; } });

    document.getElementById("ctrlBacklit")?.addEventListener("change", (e) => {
      app.state.backlit = Boolean(e.target.checked);
      app.rebuildAndRender();
    });

    document.getElementById("ctrlReliefSides")?.addEventListener("change", (e) => {
      app.state.twoSided = e.target.value === "two";
      app.rebuildAndRender();
    });


    bindExportDiagnostics(app);
  }

function syncPairedValue(idBase, value, decimals = 0) {
  const formatted = decimals > 0 ? Number(value).toFixed(decimals) : String(Math.round(Number(value)));
  const rng = document.getElementById('rng_' + idBase);
  const num = document.getElementById('num_' + idBase);
  const lbl = document.getElementById('lbl_' + idBase);
  if (rng) rng.value = formatted;
  if (num) num.value = formatted;
  if (lbl) lbl.textContent = formatted;
}

function bindPairedControl(app, { idBase, min, max, decimals = 0, onValue }) {
    const rng = document.getElementById(`rng_${idBase}`);
    const num = document.getElementById(`num_${idBase}`);
    const lbl = document.getElementById(`lbl_${idBase}`);
    if (!rng || !num) return;
    const updateRangeFill = () => {
      const minValue = Number(rng.min || 0);
      const maxValue = Number(rng.max || 100);
      const currentValue = Number(rng.value || minValue);
      const percent = maxValue > minValue ? ((currentValue - minValue) / (maxValue - minValue)) * 100 : 0;
      rng.style.setProperty("--range-progress", `${Math.max(0, Math.min(100, percent))}%`);
    };
    updateRangeFill();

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
      updateRangeFill();
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      app.rebuildAndRender();
    });

    num.addEventListener("change", (e) => {
      const res = clampAndFormat(e.target.value);
      if (!res) return;
      num.value = res.textVal;
      rng.value = String(res.numVal);
      updateRangeFill();
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      app.rebuildAndRender();
    });
  }
