import test from "node:test";
import assert from "node:assert/strict";
import { FONT_CATALOG, FONT_BY_ID, DEFAULT_FONT_ID, getFontDefinition } from "../js/fonts/fontCatalog.js";
import { renderFontPicker } from "../js/fonts/fontPicker.js";

test("shared font catalog has unique IDs and varied categories", () => {
  const ids = FONT_CATALOG.map(font => font.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(FONT_CATALOG.length >= 18);
  assert.ok(new Set(FONT_CATALOG.map(font => font.category)).size >= 5);
  assert.ok(FONT_CATALOG.some(font => font.kind === "opentype"));
  assert.ok(FONT_CATALOG.some(font => font.kind === "three"));
});

test("unknown fonts safely fall back to the default font", () => {
  assert.equal(getFontDefinition("not-a-font").id, DEFAULT_FONT_ID);
  assert.equal(FONT_BY_ID[DEFAULT_FONT_ID].id, DEFAULT_FONT_ID);
});

test("font picker renders a compact categorized combobox with escaped live sample", () => {
  const html = renderFontPicker({ row: { font: "bebas_neue", text: "<SAJÁT SZÖVEG>" }, index: 2 });
  assert.match(html, /class="font-combobox"/);
  assert.match(html, /role="listbox"/);
  assert.match(html, /Bebas Neue/);
  assert.match(html, /&lt;SAJÁT SZÖVEG&gt;/);
  assert.match(html, /data-font="pacifico"/);
  assert.doesNotMatch(html, /<SAJÁT SZÖVEG>/);
});
