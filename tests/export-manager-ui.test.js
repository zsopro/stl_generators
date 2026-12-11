import test from "node:test";
import assert from "node:assert/strict";
import { getExportUiFormats } from "../js/exportManagerUI.js";

test("Export Manager UI exposes legacy and registered generic formats", () => {
  const formats = getExportUiFormats();
  assert.deepEqual(formats.map(format => format.id), ["stl", "3mf", "obj", "ply"]);
  assert.ok(formats.every(format => format.status === "available"));
  assert.equal(formats.find(format => format.id === "3mf").legacy, true);
  assert.match(formats.find(format => format.id === "ply").description, /ASCII vagy bináris/);
});
