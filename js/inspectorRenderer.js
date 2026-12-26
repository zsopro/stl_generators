/**
 * Inspector renderer for the active Studio generator.
 * Each generator gets its own category composition; feature logic stays in
 * its controller/module and is not duplicated by the shared shell.
 */
import { Preview2DPanel } from "./preview2D.js";
import { t } from "./i18n.js";
import { getGeneratorDefinition, mountRegisteredGeneratorParameterForm } from "./generatorRegistry.js";
import { bindStudioInspectorEvents } from "./inspectorController.js?v=studio-inspector-controller-20261214-1";


function mountGeneratorSchemaForm(app,id,container,values,validateValues){
  if(!container)return null;
  return mountRegisteredGeneratorParameterForm(id,container,{
    values,validateValues,
    onChange:next=>{
      Object.assign(app.state,next);
      app.rebuildAndRender();
      app.undoManager?.record("Generátor paraméterek módosítása");
    }
  });
}

function makeSection(id, html, className = "control-group") {
  const section = document.createElement("section");
  section.className = className;
  section.dataset.studioSection = id;
  section.innerHTML = html;
  return section;
}

function renderLithophaneSections(app, container, existing2D, existingM06) {
  const image = makeSection("image", `
    <h4>Kép előkészítése</h4>
    <p class="studio-section-hint">Nagyítás, pozicionálás, tükrözés és a kép széleinek előkészítése.</p>
    ${app.renderPairedParam({ idBase: "zoomPct", label: t("param.zoomPct"), unit: "%", min: 50, max: 300, step: 5, value: app.state.zoomPct })}
    ${app.renderPairedParam({ idBase: "offsetX", label: t("param.offsetX"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetXPct })}
    ${app.renderPairedParam({ idBase: "offsetY", label: t("param.offsetY"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetYPct })}
    <label class="checkbox-row"><input id="ctrlFlipH" type="checkbox" ${app.state.flipHorizontal ? "checked" : ""} /><span>${t("param.flipH")}</span></label>
    ${app.renderPairedParam({ idBase: "smoothPct", label: t("param.smoothPct"), unit: "%", min: 0, max: 100, step: 5, value: Math.round(app.state.edgeSmoothStrength * 100) })}
    <label class="checkbox-row"><input id="ctrlFlipV" type="checkbox" ${app.state.flipVertical ? "checked" : ""}/><span>Függőleges tükrözés</span></label>
    ${app.renderPairedParam({ idBase: "rotationDeg", label: "Forgatás", unit: "°", min: -180, max: 180, step: 1, value: app.state.rotationDeg })}
    <p class="studio-section-hint">A transzformációk a 2D előnézetre és a generált magasságtérképre is érvényesek. A pozitív/negatív kép az invertálásnál állítható.</p>
  `);
  if (existing2D) { existing2D.dataset.studioSection = "image"; image.appendChild(existing2D); }

  const material = makeSection("material", `
    <h4>Anyag és nyomtatási szín</h4>
    <label class="param-field"><span>Anyag / alapszín</span><select id="ctrlMaterial"><option value="pla_white" ${app.state.materialPreset === "pla_white" ? "selected" : ""}>PLA fehér</option><option value="silk_white" ${app.state.materialPreset === "silk_white" ? "selected" : ""}>Selyem fehér</option><option value="gold" ${app.state.materialPreset === "gold" ? "selected" : ""}>Arany</option><option value="bronze" ${app.state.materialPreset === "bronze" ? "selected" : ""}>Bronz</option><option value="marble" ${app.state.materialPreset === "marble" ? "selected" : ""}>Márvány</option></select></label>
    <div class="control-group palette-control-group">
      <label class="param-field"><span>Képszínek száma</span><select id="ctrlPaletteCount">
        <option value="2" ${app.state.paletteCount === 2 ? "selected" : ""}>2</option>
        <option value="4" ${app.state.paletteCount === 4 ? "selected" : ""}>4</option>
        <option value="7" ${app.state.paletteCount === 7 ? "selected" : ""}>7</option>
        <option value="9" ${app.state.paletteCount === 9 ? "selected" : ""}>9</option>
        <option value="12" ${app.state.paletteCount === 12 ? "selected" : ""}>12</option>
        <option value="16" ${app.state.paletteCount === 16 ? "selected" : ""}>16</option>
      </select></label><div id="paletteColorControls"></div>
      <label class="checkbox-row"><input id="ctrlPaletteDither" type="checkbox" ${app.state.paletteDither !== false ? "checked" : ""}/><span>Finom színkeverés (dithering)</span></label>
      <button type="button" id="ctrlSuggestPalette" class="btn-export-stl">Automatikus színjavaslat</button>
    </div>
    <label class="param-field"><span>Nyomtatási színmód</span><select id="ctrlPrintColorMode">
      <option value="grayscale" ${app.state.printColorMode === "grayscale" ? "selected" : ""}>Fekete-fehér</option>
      <option value="color" ${app.state.printColorMode === "color" ? "selected" : ""}>Színes</option>
      <option value="material" ${app.state.printColorMode === "material" ? "selected" : ""}>Egyszínű – kiválasztott anyag</option>
      <option value="color-paper" ${app.state.printColorMode === "color-paper" ? "selected" : ""}>Színes, fehér háttérrel</option>
    </select></label>
    <p class="studio-roadmap-note">Az anyag fizikai falvastagsága a Polaritás / magasságképzés kategóriában található.</p>
  `);

  const tone = makeSection("tone", `
    <h4>Tónus és részletjavítás</h4>
    <label class="param-field"><span>Tónusgörbe</span><select id="ctrlToneCurve"><option value="linear" ${app.state.toneCurvePreset === "linear" ? "selected" : ""}>Lineáris</option><option value="soft" ${app.state.toneCurvePreset === "soft" ? "selected" : ""}>Lágy</option><option value="high-contrast" ${app.state.toneCurvePreset === "high-contrast" ? "selected" : ""}>Erős kontraszt</option><option value="matte" ${app.state.toneCurvePreset === "matte" ? "selected" : ""}>Matt</option></select></label>
    ${app.renderPairedParam({ idBase: "brightness", label: "Fényerő", unit: "%", min: -100, max: 100, step: 1, value: app.state.brightness })}
    ${app.renderPairedParam({ idBase: "contrast", label: "Kontraszt", unit: "%", min: 0, max: 250, step: 5, value: Math.round(app.state.contrast * 100) })}
    ${app.renderPairedParam({ idBase: "gamma", label: "Gamma", unit: "", min: 20, max: 300, step: 5, value: Math.round(app.state.gamma * 100) })}
    ${app.renderPairedParam({ idBase: "denoise", label: "Zajszűrés (Median)", unit: "%", min: 0, max: 100, step: 5, value: Math.round((app.state.denoiseStrength || 0) * 100) })}
    ${app.renderPairedParam({ idBase: "blur", label: "Elmosás / simítás", unit: "%", min: 0, max: 100, step: 5, value: Math.round((app.state.blurStrength || 0) * 100) })}
    ${app.renderPairedParam({ idBase: "sharpen", label: "Élesítés / Unsharp Mask", unit: "%", min: 0, max: 200, step: 5, value: Math.round((app.state.sharpenStrength || 0) * 100) })}
    <p class="studio-section-hint">A tónus- és részletmódosítások nem írják felül az eredeti képet; a 3D magasságtérkép feldolgozásakor érvényesülnek.</p>
  `);

  const frame = makeSection("frame", `
    <h4>${t("group.frame")}</h4>
    <label class="checkbox-row"><input id="ctrlFrameEnabled" type="checkbox" ${app.state.frameEnabled ? "checked" : ""} /><span>${t("param.frameEnabled")}</span></label>
    ${app.renderPairedParam({ idBase: "frameOuterDia", label: t("param.frameOuterDia"), unit: "mm", min: 15, max: 260, step: 0.5, value: app.state.frameOuterDiameterMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "frameInnerDia", label: t("param.frameInnerDia"), unit: "mm", min: 10, max: 250, step: 0.5, value: app.state.frameInnerDiameterMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "frameOuterZ", label: "Külső keret kiemelése / vastagsága", unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameOuterZOffsetMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "frameInnerZ", label: "Belső keret kiemelése / vastagsága", unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameInnerZOffsetMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "frameInnerCorner", label: "Belső keret lekerekítése", unit: "%", min: 0, max: 100, step: 1, value: app.state.frameInnerCornerRadiusPct })}
    ${app.renderPairedParam({ idBase: "frameEdgeBow", label: "Belső keret torzítása", unit: "%", min: -100, max: 100, step: 1, value: app.state.frameEdgeBowPct })}
  `);

  const lighting = makeSection("lighting", `
    <h4>Világítás</h4>
    <label class="checkbox-row"><input id="ctrlBacklit" type="checkbox" ${app.state.backlit ? "checked" : ""} /><span>Megvilágítás hátulról (átvilágítás)</span></label>
    ${app.renderPairedParam({ idBase: "backlightBrightness", label: "Átvilágítás fényereje", unit: "%", min: 0, max: 100, step: 1, value: app.state.backlightBrightness ?? 15 })}
    <p class="studio-section-hint">A csúszka az átvilágított modell fényerejét állítja. Alacsonyabb értéknél kevésbé világos, jobban látható tónusú lesz a kép.</p>
  `);

  const polarity = makeSection("polarity", `
    <h4>Polaritás és magasságképzés</h4>
    <div data-generator-parameter-form="lithophane"></div>
    <p class="studio-section-hint">Alapértelmezés: a sötét képrészek vastagabbak, ezért jobban kiemelkednek.</p>
  `);

  const geometry = makeSection("geometry", `
    <h4>Alakzat és méretek</h4>
    <label class="param-field"><span>Alakzat</span><select id="ctrlShapeSelect">${(app.catalog?.categories || []).filter(cat => !["generators"].includes(cat.id)).flatMap(cat => cat.items || []).map(item => `<option value="${item.id}" ${app.state.shapeId === item.id ? "selected" : ""}>${app.getItemLabel(item.id, item.labelKey)}</option>`).join("")}</select></label>
    ${app.renderPairedParam({ idBase: "widthMm", label: t("param.widthMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.widthMm })}
    ${app.renderPairedParam({ idBase: "heightMm", label: t("param.heightMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.heightMm })}
    <label class="checkbox-row"><input id="ctrlMaintainAspect" type="checkbox" ${app.state.maintainAspectRatio ? "checked" : ""} /><span>${t("param.maintainAspect")}</span></label>
    ${app.renderPairedParam({ idBase: "innerMarginPx", label: t("param.innerMarginPx"), unit: "px", min: 0, max: 80, step: 1, value: app.state.innerMarginPx })}
  `);

  const check = makeSection("check", `
    <h4>Ellenőrzés és export</h4>
    <button type="button" id="ctrlExportStlBtn" class="btn-export-stl">${t("btn.exportStl")}</button>
    <label class="param-field"><span>3MF célprogram</span><select id="ctrl3mfTarget"><option value="bambu">Bambu Studio</option><option value="orca">OrcaSlicer</option><option value="prusa">PrusaSlicer</option></select></label>
    <button type="button" id="ctrlExport3mfBtn" class="btn-export-stl">Színes 3MF export</button>
  `);
  container.append(image, material, tone, frame, lighting, polarity, geometry, check);
  if (existingM06) { existingM06.dataset.studioSection = "image"; container.appendChild(existingM06); }
}

export function renderStudioInspector(app) {
  const container = document.getElementById("modePanelContainer");
  if (!container) return;
  const existing2D = container.querySelector("#restored2dPreviews");
  const existingM06 = container.querySelector("#m06AnalysisPanel");
  container.innerHTML = "";

  if (app.state.mode === "lithophane") {
    renderLithophaneSections(app, container, existing2D, existingM06);
    mountGeneratorSchemaForm(app,"lithophane",container.querySelector('[data-generator-parameter-form="lithophane"]'),{
      minThicknessMm:app.state.minThicknessMm,maxThicknessMm:app.state.maxThicknessMm,invertRelief:app.state.invertRelief
    },values=>{if(values.maxThicknessMm<=values.minThicknessMm)throw new RangeError("A maximális vastagságnak nagyobbnak kell lennie a minimálisnál.");});
  } else {
    if (existing2D) container.appendChild(existing2D);
    else {
      app.preview2D = new Preview2DPanel(container);
      app.preview2D.setSourceImage(app.sourceImg, app.isUserImage);
    }
    const modeCard = makeSection("mode geometry", `
      <h4>${t("group.modeSize")}</h4>
      <label class="param-field"><span>Alakzat</span><select id="ctrlShapeSelect">${(app.catalog?.categories || []).filter(cat => !["generators"].includes(cat.id)).flatMap(cat => cat.items || []).map(item => `<option value="${item.id}" ${app.state.shapeId === item.id ? "selected" : ""}>${app.getItemLabel(item.id, item.labelKey)}</option>`).join("")}</select></label>
      <label class="param-field"><span>${t("param.mode")}</span><select id="ctrlModeSelect"><option value="emboss" ${app.state.mode === "emboss" ? "selected" : ""}>${t("modeOpt.emboss")}</option><option value="lithophane" ${app.state.mode === "lithophane" ? "selected" : ""}>${t("modeOpt.lithophane")}</option></select></label>
      ${app.renderPairedParam({ idBase: "widthMm", label: t("param.widthMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.widthMm })}
      ${app.renderPairedParam({ idBase: "heightMm", label: t("param.heightMm"), unit: "mm", min: 20, max: 240, step: 1, value: app.state.heightMm })}
      <label class="checkbox-row"><input id="ctrlMaintainAspect" type="checkbox" ${app.state.maintainAspectRatio ? "checked" : ""} /><span>${t("param.maintainAspect")}</span></label>
      ${app.renderPairedParam({ idBase: "innerMarginPx", label: t("param.innerMarginPx"), unit: "px", min: 0, max: 80, step: 1, value: app.state.innerMarginPx })}
    `);
    const frameCard = makeSection("frame", `
      <h4>${t("group.frame")}</h4><label class="checkbox-row"><input id="ctrlFrameEnabled" type="checkbox" ${app.state.frameEnabled ? "checked" : ""} /><span>${t("param.frameEnabled")}</span></label>
      ${app.renderPairedParam({ idBase: "frameOuterDia", label: t("param.frameOuterDia"), unit: "mm", min: 15, max: 260, step: 0.5, value: app.state.frameOuterDiameterMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerDia", label: t("param.frameInnerDia"), unit: "mm", min: 10, max: 250, step: 0.5, value: app.state.frameInnerDiameterMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerZ", label: t("param.frameInnerZ"), unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameInnerZOffsetMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameOuterZ", label: t("param.frameOuterZ"), unit: "mm", min: -10, max: 10, step: 0.1, value: app.state.frameOuterZOffsetMm, decimals: 1 })}
      ${app.renderPairedParam({ idBase: "frameInnerCorner", label: t("param.frameInnerCorner"), unit: "%", min: 0, max: 100, step: 1, value: app.state.frameInnerCornerRadiusPct })}
      ${app.renderPairedParam({ idBase: "frameEdgeBow", label: t("param.frameEdgeBow"), unit: "%", min: -100, max: 100, step: 1, value: app.state.frameEdgeBowPct })}
    `);
    const specific = makeSection("mode material", `
      <h4>${t("group.emboss")}</h4>
      <div data-generator-parameter-form="emboss"></div>
      <label class="param-field"><span>${t("param.material")}</span><select id="ctrlMaterial">
        <option value="pla_white" ${app.state.materialPreset === "pla_white" ? "selected" : ""}>${t("mat.pla_white")}</option>
        <option value="silk_white" ${app.state.materialPreset === "silk_white" ? "selected" : ""}>${t("mat.silk_white")}</option>
        <option value="gold" ${app.state.materialPreset === "gold" ? "selected" : ""}>${t("mat.gold")}</option>
        <option value="bronze" ${app.state.materialPreset === "bronze" ? "selected" : ""}>${t("mat.bronze")}</option>
        <option value="marble" ${app.state.materialPreset === "marble" ? "selected" : ""}>${t("mat.marble")}</option>
      </select></label>
    `);
    const extra = makeSection("image material check", `
      <h4>${t("group.extra")}</h4>
      ${app.renderPairedParam({ idBase: "zoomPct", label: t("param.zoomPct"), unit: "%", min: 50, max: 300, step: 5, value: app.state.zoomPct })}
      ${app.renderPairedParam({ idBase: "offsetX", label: t("param.offsetX"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetXPct })}
      ${app.renderPairedParam({ idBase: "offsetY", label: t("param.offsetY"), unit: "%", min: -100, max: 100, step: 1, value: app.state.offsetYPct })}
      ${app.renderPairedParam({ idBase: "smoothPct", label: t("param.smoothPct"), unit: "%", min: 0, max: 100, step: 5, value: Math.round(app.state.edgeSmoothStrength * 100) })}
      <label class="checkbox-row"><input id="ctrlFlipH" type="checkbox" ${app.state.flipHorizontal ? "checked" : ""} /><span>${t("param.flipH")}</span></label>
      <div class="control-group palette-control-group"><h4>Filamentpaletta</h4><label class="param-field"><span>Képszínek száma</span><select id="ctrlPaletteCount"><option value="2" ${app.state.paletteCount === 2 ? "selected" : ""}>2</option><option value="4" ${app.state.paletteCount === 4 ? "selected" : ""}>4</option><option value="7" ${app.state.paletteCount === 7 ? "selected" : ""}>7</option><option value="9" ${app.state.paletteCount === 9 ? "selected" : ""}>9</option><option value="12" ${app.state.paletteCount === 12 ? "selected" : ""}>12</option><option value="16" ${app.state.paletteCount === 16 ? "selected" : ""}>16</option></select></label><div id="paletteColorControls"></div><label class="checkbox-row"><input id="ctrlPaletteDither" type="checkbox" ${app.state.paletteDither !== false ? "checked" : ""}/><span>Finom színkeverés (dithering)</span></label><button type="button" id="ctrlSuggestPalette" class="btn-export-stl">Automatikus színjavaslat</button></div>
      <label class="param-field"><span>Nyomtatási színmód</span><select id="ctrlPrintColorMode"><option value="grayscale" ${app.state.printColorMode === "grayscale" ? "selected" : ""}>Fekete-fehér</option><option value="color" ${app.state.printColorMode === "color" ? "selected" : ""}>Színes</option><option value="material" ${app.state.printColorMode === "material" ? "selected" : ""}>Egyszínű – kiválasztott anyag</option><option value="color-paper" ${app.state.printColorMode === "color-paper" ? "selected" : ""}>Színes, fehér háttérrel</option></select></label>
      <button type="button" id="ctrlExportStlBtn" class="btn-export-stl">${t("btn.exportStl")}</button><label class="param-field"><span>3MF célprogram</span><select id="ctrl3mfTarget"><option value="bambu">Bambu Studio</option><option value="orca">OrcaSlicer</option><option value="prusa">PrusaSlicer</option></select></label><button type="button" id="ctrlExport3mfBtn" class="btn-export-stl">Színes 3MF export</button>
    `);
    container.append(modeCard, frameCard, specific, extra);
    mountGeneratorSchemaForm(app,"emboss",container.querySelector('[data-generator-parameter-form="emboss"]'),{
      baseThicknessMm:app.state.baseThicknessMm,reliefDepthMm:app.state.reliefDepthMm,
      twoSided:app.state.twoSided,mirrorBack:app.state.mirrorBack,invertRelief:app.state.invertRelief
    });
    if (existingM06) { existingM06.dataset.studioSection = "check"; container.appendChild(existingM06); }
    container.querySelectorAll("#restored2dPreviews, .preview-2d-panel, .image-preview-panel").forEach(el => { el.dataset.studioSection = "image"; });
  }

  container.querySelectorAll("[data-studio-section]").forEach(el => { el.hidden = false; });
  bindStudioInspectorEvents(app);
  app.renderPaletteControls?.();
  app.preview2D?.render();
}
