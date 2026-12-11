import test from "node:test";
import assert from "node:assert/strict";
import { startOperation, getOperationFeedbackState, clearOperationFeedback } from "../js/operationFeedback.js";

test("operation feedback moves through running, success and error states", () => {
  clearOperationFeedback();
  const task = startOperation({ title: "Exportálás", detail: "Előkészítés", progress: 10 });
  assert.equal(getOperationFeedbackState().status, "running");
  assert.equal(task.update({ detail: "Fájl összeállítása", progress: 65 }), true);
  assert.equal(getOperationFeedbackState().progress, 65);
  assert.equal(task.complete({ title: "Export elkészült", detail: "A böngésző letöltése elindult." }), true);
  assert.equal(getOperationFeedbackState().status, "success");
  assert.equal(task.update({ detail: "Nem módosítható" }), false);

  const failed = startOperation({ title: "Mentés" });
  assert.equal(failed.fail(new Error("Teszt hiba")), true);
  assert.equal(getOperationFeedbackState().status, "error");
  assert.match(getOperationFeedbackState().detail, /Teszt hiba/);
  clearOperationFeedback();
  assert.equal(getOperationFeedbackState(), null);
});


test("operation feedback state machine runs in a non-DOM environment", () => {
  assert.equal(typeof globalThis.document, "undefined");
  clearOperationFeedback();
  const task = startOperation({ title: "Node teszt", detail: "DOM nélkül" });
  assert.equal(getOperationFeedbackState().status, "running");
  assert.equal(task.complete(), true);
  assert.equal(getOperationFeedbackState().status, "success");
  clearOperationFeedback();
  assert.equal(getOperationFeedbackState(), null);
});
