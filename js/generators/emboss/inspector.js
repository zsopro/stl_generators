import { t } from "../../i18n.js";

export function renderEmbossInspector(app) {
  return `
    <h4>${t("group.emboss")}</h4>
    ${app.renderPairedParam({ idBase: "baseThick", label: t("param.baseThick"), unit: "mm", min: 0.6, max: 8.0, step: 0.1, value: app.state.baseThicknessMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "reliefDepth", label: t("param.reliefDepth"), unit: "mm", min: 0.2, max: 6.0, step: 0.1, value: app.state.reliefDepthMm, decimals: 1 })}
    <label class="param-field"><span>${t("param.reliefSides")}</span><select id="ctrlReliefSides">
      <option value="one" ${!app.state.twoSided ? "selected" : ""}>${t("param.reliefOneSide")}</option>
      <option value="two" ${app.state.twoSided ? "selected" : ""}>${t("param.reliefTwoSides")}</option>
    </select></label>
    <label class="checkbox-row"><input id="ctrlInvertRelief" type="checkbox" ${app.state.invertRelief ? "checked" : ""} /><span>${t("param.invertRelief")}</span></label>
    <label class="param-field"><span>${t("param.material")}</span><select id="ctrlMaterial">
      <option value="pla_white" ${app.state.materialPreset === "pla_white" ? "selected" : ""}>${t("mat.pla_white")}</option>
      <option value="silk_white" ${app.state.materialPreset === "silk_white" ? "selected" : ""}>${t("mat.silk_white")}</option>
      <option value="gold" ${app.state.materialPreset === "gold" ? "selected" : ""}>${t("mat.gold")}</option>
      <option value="bronze" ${app.state.materialPreset === "bronze" ? "selected" : ""}>${t("mat.bronze")}</option>
      <option value="marble" ${app.state.materialPreset === "marble" ? "selected" : ""}>${t("mat.marble")}</option>
    </select></label>
  `;
}
