/**
 * Inspector event wiring and paired range/number input behavior.
 * The shell owns application state; this module owns Inspector interactions.
 */
import { exportSolidModelTo3MF } from "./threeMFExporter.js";

export function bindStudioInspectorEvents(app) {
    document.getElementById("ctrlModeSelect")?.addEventListener("change", (e) => {
      app.state.mode = e.target.value;
      app.updateHeaderBadges();
      app.renderInspector();
      app.rebuildAndRender();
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