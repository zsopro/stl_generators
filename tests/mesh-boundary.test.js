import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { collectBoundaryEdges } from "../js/meshBoundary.js";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { RepairViewerTools } from "../js/intelligentMeshRepair/repairViewerTools.js";

test("boundary edges keep direction, owning face and start corner", () => {
  assert.deepEqual(collectBoundaryEdges([0, 1, 2, 2, 1, 3]), [
    { a: 0, b: 1, face: 0, corner: 0 },
    { a: 2, b: 0, face: 0, corner: 2 },
    { a: 1, b: 3, face: 1, corner: 1 },
    { a: 3, b: 2, face: 1, corner: 2 }
  ]);
});

test("closed and non-manifold edges are not boundary edges", () => {
  assert.deepEqual(collectBoundaryEdges([0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3]), []);
  const fan = collectBoundaryEdges([0, 1, 2, 0, 1, 3, 0, 1, 4]);
  assert.equal(fan.some(edge => edge.a === 0 && edge.b === 1), false);
});

test("a session accepts and copies the diagnostic list used by the workspace", async () => {
  const diagnostics = [{ name: "Nyitott élek", status: "warn", detail: "3" }];
  const session = await RepairSession.create({
    sourceMesh: { positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: new Uint32Array([0, 1, 2]), vertexCount: 3, triangleCount: 1 },
    diagnostics
  });
  diagnostics[0].status = "pass";
  assert.equal(session.getBaselineDiagnostics()[0].status, "warn");
});

test("every import workspace button has a click handler", async () => {
  const [html, source] = await Promise.all(["../import.html", "../js/importWorkspace.js"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  // Bound by ExportManagerUI.
  const external = new Set(["openExportManagerBtn"]);
  for (const [, id] of html.matchAll(/<button id="([^"]+)"/g)) {
    if (!external.has(id)) assert.ok(source.includes(`$("${id}").addEventListener("click"`), id + " has no click handler");
  }
});

test("marking mode leaves camera rotation enabled", () => {
  const controls = { enableRotate: true };
  const tool = Object.assign(Object.create(RepairViewerTools.prototype), { controls, render() {}, onChange() {}, getState: () => ({}) });
  tool.setMode("closed-contour");
  assert.equal(controls.enableRotate, true);
});
