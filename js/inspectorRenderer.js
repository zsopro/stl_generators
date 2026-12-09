/**
 * Inspector renderer for the active Studio generator.
 * UI composition lives here; appShell retains state and event orchestration.
 */
import { Preview2DPanel } from "./preview2D.js";
import { t } from "./i18n.js";
import { getGeneratorDefinition } from "./generatorRegistry.js";
import { bindStudioInspectorEvents } from "./inspectorController.js";

export function renderStudioInspector(app) {
    const container = document.getElementById("modePanelContainer");
    if (!container) return;

    const existing2D = container.querySelector("#restored2dPreviews");
    container.innerHTML = "";
    if (existing2D) {
      container.appendChild(existing2D);
    } else {
      app.preview2D = new Preview2DPanel(container);
      app.preview2D.setSourceImage(app.sourceImg, app.isUserImage);
    }

    const modeCard = document.createElement("div");
    modeCard.className = "control-group";
    modeCard.innerHTML = `
      <h4>${t("group.modeSize")}</h4>
      <label class="param-field">
        <span>${t("param.mode")}</span>
        <select id="ctrlModeSelect">
          <option value="emboss" ${app.state.mode === "emboss" ? "selected" : ""}>${t("modeOpt.emboss")}</option>
          <option value="lithophane" ${app.state.mode === "lithophane" ? "selected" : ""}>${t("modeOpt.lithophane")}</option>
        </select>
      </label>
      ${app.renderPairedParam({ idBase: "widthMm", label: t("param.widthMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.widthMm })}
      ${app.renderPairedParam({ idBase: "heightMm", label: t("param.heightMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.heightMm })}
      <label class="checkbox-row"><input id="ctrlMaintainAspect" type="checkbox" ${app.state.maintainAspectRatio ? "checked" : ""} /><span>${t("param.maintainAspect")}</span></label>
      ${app.renderPairedParam({ idBase: "innerMarginPx", label: t("param.innerMarginPx"), unit: "px", min: 0, max: 80, step: 1, value: app.state.innerMarginPx })}
    `;

    const frameCard = document.createElement("div");
    frameCard.className = "control-group";
    frameCard.innerHTML = `
      <h4>${t("group.frame")}</h4>
      <label class="checkbox-row">
        <input id="ctrlFrameEnabled" type="checkbox" ${app.state.frameEnabled ? "checked" : ""} />
        <span>${t("param.frameEnabled")}</span>
      </label>
      ${app.renderPairedParam({ idBase: "frameOuterDia", label: t("param.frameOuterDia"), unit: "mm", min: 15, max: 260, step: 0.5, value: app.state.frameOuterDiameterMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerDia", label: t("param.frameInnerDia"), unit: "mm", min: 10, max: 250, step: 0.5, value: app.state.frameInnerDiameterMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerZ", label: t("param.frameInnerZ"), unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameInnerZOffsetMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameOuterZ", label: t("param.frameOuterZ"), unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameOuterZOffsetMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerCorner", label: t("param.frameInnerCorner"), unit: "%", min: 0, max: 100, step: 1, value: app.state.frameInnerCornerRadiusPct })}
      ${app.renderPairedParam({ idBase: "frameEdgeBow", label: t("param.frameEdgeBow"), unit: "%", min: -100, max: 100, step: 1, value: app.state.frameEdgeBowPct })}
    `;

    const specificCard = document.createElement("div");
    specificCard.className = "control-group";

    if (app.state.mode === "lithophane") {
      specificCard.innerHTML = `
        <h4>${t(getGeneratorDefinition(app.state.mode).settingsTitleKey)}</h4>
        ${app.renderPairedParam({ idBase: "minThick", label: t("param.minThick"), unit: "mm", min: 0.4, max: 2.5, step: 0.1, value: app.state.minThicknessMm, decimals: 1 })}
        ${app.renderPairedParam({ idBase: "maxThick", label: t("param.maxThick"), unit: "mm", min: 1.2, max: 6.0, step: 0.1, value: app.state.maxThicknessMm, decimals: 1 })}
        <label class="checkbox-row">
          <input id="ctrlInvertRelief" type="checkbox" ${app.state.invertRelief ? "checked" : ""} />
          <span>${t("param.invertRelief")}</span>
        </label>
        <label class="checkbox-row">
          <input id="ctrlBacklit" type="checkbox" ${app.state.backlit ? "checked" : ""} />
          <span>${t("param.backlit")}</span>
        </label>
      `;
    } else {
      specificCard.innerHTML = `
        <h4>${t(getGeneratorDefinition(app.state.mode).settingsTitleKey)}</h4>
        ${app.renderPairedParam({ idBase: "baseThick", label: t("param.baseThick"), unit: "mm", min: 0.6, max: 8.0, step: 0.1, value: app.state.baseThicknessMm, decimals: 1 })}
        ${app.renderPairedParam({ idBase: "reliefDepth", label: t("param.reliefDepth"), unit: "mm", min: 0.2, max: 6.0, step: 0.1, value: app.state.reliefDepthMm, decimals: 1 })}
        <label class="param-field">
          <span>${t("param.reliefSides")}</span>
          <select id="ctrlReliefSides">
            <option value="one" ${!app.state.twoSided ? "selected" : ""}>${t("param.reliefOneSide")}</option>
            <option value="two" ${app.state.twoSided ? "selected" : ""}>${t("param.reliefTwoSides")}</option>
          </select>
        </label>
        <label class="checkbox-row">
          <input id="ctrlInvertRelief" type="checkbox" ${app.state.invertRelief ? "checked" : ""} />
          <span>${t("param.invertRelief")}</span>
        </label>
        <label class="param-field">
          <span>${t("param.material")}</span>
          <select id="ctrlMaterial">
            <option value="pla_white" ${app.state.materialPreset === "pla_white" ? "selected" : ""}>${t("mat.pla_white")}</option>
            <option value="silk_white" ${app.state.materialPreset === "silk_white" ? "selected" : ""}>${t("mat.silk_white")}</option>
            <option value="gold" ${app.state.materialPreset === "gold" ? "selected" : ""}>${t("mat.gold")}</option>
            <option value="bronze" ${app.state.materialPreset === "bronze" ? "selected" : ""}>${t("mat.bronze")}</option>
            <option value="marble" ${app.state.materialPreset === "marble" ? "selected" : ""}>${t("mat.marble")}</option>
          </select>
        </label>
      `;
    }

    const extraCard = document.createElement("div");
    extraCard.className = "control-group";
    extraCard.innerHTML = `
      <h4>${t("group.extra")}</h4>
      ${app.renderPairedParam({ idBase: "zoomPct", label: t("param.zoomPct"), unit: "%", min: 50, max: 300, step: 5, value: app.state.zoomPct })}
      ${app.renderPairedParam({ idBase: "offsetX", label: t("param.offsetX"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetXPct })}
      ${app.renderPairedParam({ idBase: "offsetY", label: t("param.offsetY"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetYPct })}
      ${app.renderPairedParam({ idBase: "smoothPct", label: t("param.smoothPct"), unit: "%", min: 0, max: 100, step: 5, value: Math.round(app.state.edgeSmoothStrength * 100) })}
      <label class="checkbox-row">
        <input id="ctrlFlipH" type="checkbox" ${app.state.flipHorizontal ? "checked" : ""} />
        <span>${t("param.flipH")}</span>
      </label>
                  <div class="control-group palette-control-group">
        <h4>Filamentpaletta</h4>
        <label class="param-field"><span>Képszínek száma</span><select id="ctrlPaletteCount">
          <option value="2" ${app.state.paletteCount === 2 ? "selected" : ""}>2</option>
          <option value="4" ${app.state.paletteCount === 4 ? "selected" : ""}>4</option>
          <option value="7" ${app.state.paletteCount === 7 ? "selected" : ""}>7</option>
          <option value="9" ${app.state.paletteCount === 9 ? "selected" : ""}>9</option>
          <option value="12" ${app.state.paletteCount === 12 ? "selected" : ""}>12</option>
          <option value="16" ${app.state.paletteCount === 16 ? "selected" : ""}>16</option>
        </select></label>
        <div id="paletteColorControls"></div>
        <label class="checkbox-row"><input id="ctrlPaletteDither" type="checkbox" ${app.state.paletteDither !== false ? "checked" : ""}/><span>Finom színkeverés (dithering)</span></label>
        <button type="button" id="ctrlSuggestPalette" class="btn-export-stl">Színjavaslat visszaállítása</button>
      </div>
<label class="param-field">
        <span>Nyomtatási színmód</span>
        <select id="ctrlPrintColorMode">
          <option value="grayscale" ${app.state.printColorMode === "grayscale" ? "selected" : ""}>Fekete-fehér</option>
          <option value="color" ${app.state.printColorMode === "color" ? "selected" : ""}>Színes</option>
          <option value="material" ${app.state.printColorMode === "material" ? "selected" : ""}>Egyszínű – kiválasztott anyag</option>
          <option value="color-paper" ${app.state.printColorMode === "color-paper" ? "selected" : ""}>Színes, fehér háttérrel</option>
        </select>
      </label>
      <button type="button" id="ctrlExportStlBtn" class="btn-export-stl">${t("btn.exportStl")}</button>
      <label class="param-field"><span>3MF célprogram</span><select id="ctrl3mfTarget"><option value="bambu">Bambu Studio</option><option value="orca">OrcaSlicer</option><option value="prusa">PrusaSlicer</option></select></label>
      <button type="button" id="ctrlExport3mfBtn" class="btn-export-stl">Színes 3MF export</button>
    `;

    container.appendChild(modeCard);
    container.appendChild(frameCard);
    container.appendChild(specificCard);
    container.appendChild(extraCard);

    bindStudioInspectorEvents(app);
    app.renderPaletteControls?.();
    app.preview2D.render();
  
}
