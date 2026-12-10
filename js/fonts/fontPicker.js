import { FONT_CATALOG, getFontDefinition } from "./fontCatalog.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

export function renderFontPicker({ row, index }) {
  const selected = getFontDefinition(row.font);
  const sample = String(row.text || "Minta").trim().slice(0, 24) || "Minta";
  const groups = new Map();
  for (const font of FONT_CATALOG) {
    if (!groups.has(font.category)) groups.set(font.category, []);
    groups.get(font.category).push(font);
  }
  const options = [...groups].map(([category, fonts]) =>
    '<div class="font-option-group" role="group" aria-label="' + escapeHtml(category) + '">' +
    '<div class="font-option-category">' + escapeHtml(category) + '</div>' +
    fonts.map(font =>
      '<button type="button" role="option" aria-selected="' + (selected.id === font.id) +
      '" class="font-option ' + (selected.id === font.id ? "selected" : "") +
      '" data-font="' + font.id + '" data-index="' + index + '">' +
      '<span class="font-option-name">' + escapeHtml(font.label) + '</span>' +
      '<span class="font-option-sample" style="font-family:' + escapeHtml(font.preview) + '">' + escapeHtml(sample) + '</span>' +
      '</button>'
    ).join("") + '</div>'
  ).join("");
  return '<label class="font-label">Betűtípus<div class="font-combobox" data-index="' + index + '">' +
    '<button type="button" class="font-combobox-trigger" data-font-toggle="' + index +
    '" aria-haspopup="listbox" aria-expanded="false"><span>' + escapeHtml(selected.label) +
    '</span><span class="font-chevron">▾</span></button>' +
    '<div class="font-combobox-menu" role="listbox" aria-label="Betűtípusok" hidden>' + options + '</div>' +
    '</div></label>';
}

export function updateFontPickerSamples(container, text) {
  const sample = String(text || "Minta").trim().slice(0, 24) || "Minta";
  container.querySelectorAll(".font-option-sample").forEach(node => { node.textContent = sample; });
}

export function closeFontPickers(root = document) {
  root.querySelectorAll(".font-combobox-menu").forEach(menu => { menu.hidden = true; });
  root.querySelectorAll("[data-font-toggle]").forEach(button => button.setAttribute("aria-expanded", "false"));
}
