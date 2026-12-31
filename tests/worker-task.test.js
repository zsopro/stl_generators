import test from "node:test";
import assert from "node:assert/strict";
import { runWorkerTask, handleWorkerTask, createAbortError } from "../js/workerTask.js";
import { assessMeshRepairRunInWorker } from "../quality_assessment_engine/workers/meshRepairAssessmentWorkerClient.js";
import { applyCandidateWithAssessment } from "../quality_assessment_engine/core/meshRepairAssessmentWorkflow.js";

class FakeWorker {
  static instance = null;
  constructor() { FakeWorker.instance = this; this.messages = []; }
  postMessage(message) { this.messages.push(message); }
  terminate() { this.terminated = true; }
}

/** Runs body with globalThis.Worker replaced, restoring it afterwards. */
async function withWorker(WorkerClass, body) {
  const previous = globalThis.Worker;
  globalThis.Worker = WorkerClass;
  try { return await body(); }
  finally { if (previous === undefined) delete globalThis.Worker; else globalThis.Worker = previous; }
}

const createFake = () => new FakeWorker();

test("a worker task reports progress and resolves its result", () => withWorker(FakeWorker, async () => {
  const progress = [];
  const promise = runWorkerTask({ createWorker: createFake, payload: { a: 1 }, onProgress: p => progress.push(p) });
  const worker = FakeWorker.instance, { id, type, payload } = worker.messages[0];
  assert.equal(type, "request");
  assert.deepEqual(payload, { a: 1 });
  worker.onmessage({ data: { id, type: "progress", progress: 40 } });
  worker.onmessage({ data: { id, type: "result", result: { ok: true } } });
  assert.deepEqual(await promise, { ok: true });
  assert.equal(progress[0].progress, 40);
  assert.equal(worker.terminated, true);
}));

test("a message from an earlier task is ignored", () => withWorker(FakeWorker, async () => {
  const promise = runWorkerTask({ createWorker: createFake });
  const worker = FakeWorker.instance;
  worker.onmessage({ data: { id: "stale", type: "result", result: "wrong" } });
  worker.onmessage({ data: { id: worker.messages[0].id, type: "result", result: "right" } });
  assert.equal(await promise, "right");
}));

test("abort cancels the worker and rejects with AbortError", () => withWorker(FakeWorker, async () => {
  const controller = new AbortController();
  const promise = runWorkerTask({ createWorker: createFake, signal: controller.signal, fallback: () => "never" });
  const worker = FakeWorker.instance;
  controller.abort();
  await assert.rejects(promise, { name: "AbortError" });
  assert.equal(worker.messages.at(-1).type, "cancel");
  assert.equal(worker.terminated, true);
}));

test("an unstartable worker falls back to the main thread, a failed task does not", async () => {
  const Unstartable = class { constructor() { throw new Error("nem indul"); } };
  assert.equal(await withWorker(Unstartable, () => runWorkerTask({ createWorker: () => new Unstartable(), fallback: () => "fallback" })), "fallback");
  const previous = globalThis.Worker;
  delete globalThis.Worker;
  try { assert.equal(await runWorkerTask({ createWorker: createFake, fallback: () => "fallback" }), "fallback"); }
  finally { if (previous !== undefined) globalThis.Worker = previous; }
  await withWorker(FakeWorker, async () => {
    const promise = runWorkerTask({ createWorker: createFake, fallback: () => "fallback" });
    const worker = FakeWorker.instance;
    worker.onmessage({ data: { id: worker.messages[0].id, type: "error", message: "számítási hiba" } });
    await assert.rejects(promise, { message: "számítási hiba" });
  });
});

test("the worker side answers requests, cancels and errors", async () => {
  const scope = { postMessage: (message, transfer) => scope.sent.push({ message, transfer }), sent: [] };
  handleWorkerTask(async (payload, { report, throwIfCancelled }) => {
    report("Számítás", 50, "fut");
    throwIfCancelled();
    if (payload.fail) throw new Error("elszállt");
    return payload.value * 2;
  }, scope);
  await scope.onmessage({ data: { id: "a", type: "request", payload: { value: 21 } } });
  assert.deepEqual(scope.sent.map(item => item.message.type), ["progress", "result"]);
  assert.equal(scope.sent[1].message.result, 42);
  await scope.onmessage({ data: { id: "b", type: "request", payload: { fail: true } } });
  assert.equal(scope.sent.at(-1).message.message, "elszállt");
  await scope.onmessage({ data: { id: "c", type: "cancel" } });
  await scope.onmessage({ data: { id: "c", type: "request", payload: { value: 1 } } });
  assert.equal(scope.sent.at(-1).message.name, "AbortError");
});

const triangleMesh = () => ({ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: new Uint32Array([0, 1, 2]), vertexCount: 3, triangleCount: 1 });

test("the assessment client sends only the fields the adapters read", () => withWorker(FakeWorker, async () => {
  const mesh = { ...triangleMesh(), assemblyParts: [{ geometry: {} }], normals: new Float32Array(9) };
  const promise = assessMeshRepairRunInWorker({ sourceMesh: mesh, candidateMesh: mesh });
  const worker = FakeWorker.instance, { payload, id } = worker.messages[0];
  assert.deepEqual(Object.keys(payload.sourceMesh).sort(), ["format", "indices", "positions", "sourceName", "triangleCount", "unit", "vertexCount"]);
  worker.onmessage({ data: { id, type: "result", result: { schemaVersion: "qae-mesh-repair-assessment-v5" } } });
  await promise;
}));

test("without a worker the assessment still returns the same shape", async () => {
  const previous = globalThis.Worker;
  delete globalThis.Worker;
  try {
    const assessment = await assessMeshRepairRunInWorker({ sourceMesh: triangleMesh(), candidateMesh: triangleMesh() });
    assert.equal(assessment.schemaVersion, "qae-mesh-repair-assessment-v5");
    assert.equal(assessment.authoritativeRepairVerification, false);
  } finally { if (previous !== undefined) globalThis.Worker = previous; }
});

test("the apply workflow accepts an asynchronous assessor", async () => {
  const mesh = triangleMesh();
  const candidate = { id: "c1", status: "verified", getVerification: () => ({ status: "pass" }) };
  const session = {
    id: "s1", getSourceMesh: () => mesh, getCandidate: () => candidate,
    getSourceMetadata: () => ({ format: "stl" }),
    applyCandidate: async () => mesh
  };
  const applied = await applyCandidateWithAssessment({ session, candidateId: "c1", assess: async () => ({ schemaVersion: "async" }) });
  assert.equal(applied.assessment.schemaVersion, "async");
  assert.equal(applied.assessmentIsAuthoritative, false);
  const failed = await applyCandidateWithAssessment({ session, candidateId: "c1", assess: async () => { throw createAbortError("megszakadt"); } });
  assert.equal(failed.applied, true);
  assert.equal(failed.assessmentError, "megszakadt");
});
