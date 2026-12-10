import { t } from "../../i18n.js";

export function renderLithophaneInspector(app) {
  return `
    <h4>${t("group.litho")}</h4>
    ${app.renderPairedParam({ idBase: "minThick", label: t("param.minThick"), unit: "mm", min: 0.4, max: 2.5, step: 0.1, value: app.state.minThicknessMm, decimals: 1 })}
    ${app.renderPairedParam({ idBase: "maxThick", label: t("param.maxThick"), unit: "mm", min: 1.2, max: 6.0, step: 0.1, value: app.state.maxThicknessMm, decimals: 1 })}
    <label class="checkbox-row"><input id="ctrlInvertRelief" type="checkbox" ${app.state.invertRelief ? "checked" : ""} /><span>${t("param.invertRelief")}</span></label>
    <label class="checkbox-row"><input id="ctrlBacklit" type="checkbox" ${app.state.backlit ? "checked" : ""} /><span>${t("param.backlit")}</span></label>
  `;
}
