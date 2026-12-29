import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";
import { createIndexedDbAssessmentPersistence, createPersistentAssessmentMonitor, pruneOldestAssessmentRecords } from "../quality_assessment_engine/core/assessmentPersistence.js";

const assessment = status => createAssessmentResult({
  assessmentId: "persist-test-" + status,
  domain: "geometry.mesh",
  profileId: "mesh.baseline",
  status,
  coverage: { complete: status !== "incomplete", performed: ["mesh.topology"] },
  findings: [],
  metrics: { durationMs: 12 }
});

test("persistent monitor stores minimized events and restores them through its persistence adapter", async () => {
  const stored = [];
  const persistence = {
    async appendEvent(event) { stored.push(event); return stored.length; },
    async listEvents() { return [...stored]; }
  };
  const monitor = createPersistentAssessmentMonitor({ persistence });
  const event = await monitor.record(assessment("pass"));
  assert.equal(event.assessmentId, "persist-test-pass");
  assert.equal(stored.length, 1);
  assert.equal(stored[0].status, "pass");
  assert.equal(Object.hasOwn(stored[0], "findings"), false);
  assert.equal(Object.hasOwn(stored[0], "source"), false);
  assert.equal((await monitor.listPersisted()).length, 1);
});

test("persistent monitor emits alerts for blocked and incomplete outcomes without failing assessment writes", async () => {
  const stored = [];
  const alerts = [];
  const monitor = createPersistentAssessmentMonitor({
    persistence: { async appendEvent(event) { stored.push(event); } },
    onAlert: async event => alerts.push(event.status)
  });
  await monitor.record(assessment("blocked"));
  await monitor.record(assessment("incomplete"));
  await monitor.record(assessment("pass"));
  assert.deepEqual(alerts, ["blocked", "incomplete"]);
  assert.equal(stored.length, 3);
});

test("persistent monitor validates persistence and alert configuration", () => {
  assert.throws(() => createPersistentAssessmentMonitor(), /persistence adapter/);
  assert.throws(() => createPersistentAssessmentMonitor({
    persistence: { appendEvent() {} }, alertStatuses: ["unknown"]
  }), /alert statuses/);
});


test("IndexedDB persistence validates bounded retention limits", () => {
  const indexedDB = { open() { throw new Error("open must not be called during option validation"); } };
  assert.throws(() => createIndexedDbAssessmentPersistence({ indexedDB, maxEventRecords: 0 }), /maxEventRecords/);
  assert.throws(() => createIndexedDbAssessmentPersistence({ indexedDB, maxFeedbackRecords: 100001 }), /maxFeedbackRecords/);
  assert.doesNotThrow(() => createIndexedDbAssessmentPersistence({ indexedDB, maxEventRecords: 20, maxFeedbackRecords: 30 }));
});


test("IndexedDB retention removes only the oldest excess records", () => {
  const deleted = [];
  const store = { delete(key) { deleted.push(key); } };
  assert.equal(pruneOldestAssessmentRecords(store, [11, 12, 13, 14, 15], 3), 2);
  assert.deepEqual(deleted, [11, 12]);
  deleted.length = 0;
  assert.equal(pruneOldestAssessmentRecords(store, [21, 22], 3), 0);
  assert.deepEqual(deleted, []);
});
