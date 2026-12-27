import test from "node:test";
import assert from "node:assert/strict";
import { createLearningBackup, validateLearningBackup } from "../photo-restoration-studio/learning/learningBackup.js";

const digest = async blob => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const value = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(value)].map(x => x.toString(16).padStart(2, "0")).join("");
};

test("PHR backup round-trips image blobs and validates SHA-256", async () => {
  const source = new Blob([new Uint8Array([0, 1, 2, 255])], { type: "image/png" });
  const sha256 = await digest(source);
  const snapshot = {
    cases: [{ caseId: "case-1", source: { sha256 } }],
    candidates: [{ candidateId: "candidate-1", caseId: "case-1" }],
    events: [{ eventId: "event-1", caseId: "case-1" }],
    sources: [{ id: "case-1", blob: source, mimeType: "image/png" },
      { id: "candidate-1", blob: source, mimeType: "image/png" }]
  };
  const backup = await createLearningBackup(snapshot);
  const restored = await validateLearningBackup(JSON.stringify(backup));
  assert.equal(restored.cases.length, 1);
  assert.equal(restored.candidates.length, 1);
  assert.equal(restored.events.length, 1);
  assert.equal(await digest(restored.sources[0].blob), sha256);
});

test("PHR backup rejects altered image bytes", async () => {
  const blob = new Blob(["original"], { type: "image/png" });
  const backup = await createLearningBackup({
    cases: [{ caseId: "case-1" }], candidates: [], events: [],
    sources: [{ id: "case-1", blob }]
  });
  backup.sources[0].data = "YWx0ZXJlZA==";
  await assert.rejects(() => validateLearningBackup(backup), /integritásellenőrzése sikertelen/);
});

test("PHR backup rejects orphan candidates and unsupported schema", async () => {
  const blob = new Blob(["x"]);
  const backup = await createLearningBackup({
    cases: [{ caseId: "case-1" }], candidates: [{ candidateId: "c1", caseId: "missing" }],
    events: [], sources: [{ id: "case-1", blob }, { id: "c1", blob }]
  });
  await assert.rejects(() => validateLearningBackup(backup), /árva restaurálási jelöltet/);
  backup.candidates = [];
  backup.sources = backup.sources.slice(0, 1);
  backup.counts.candidates = 0;
  backup.counts.sources = 1;
  backup.learningSchemaVersion = "999";
  await assert.rejects(() => validateLearningBackup(backup), /sémaverziója nem kompatibilis/);
});
