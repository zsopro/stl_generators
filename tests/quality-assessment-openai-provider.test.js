import test from "node:test";
import assert from "node:assert/strict";
import { createOpenAIAssessmentProvider } from "../quality_assessment_engine/providers/openAIAssessmentProvider.js";
import interpretHandler from "../api/qae/interpret.js";

function response(status, payload) {
  return { ok: status >= 200 && status < 300, status, async json() { return payload; } };
}
function fakeRes() {
  return {
    code: 200, payload: null,
    status(code) { this.code = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

test("OpenAI provider uses a same-origin proxy and never accepts a browser API key", async () => {
  let request;
  const provider = createOpenAIAssessmentProvider({
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, { model: "test-model", summary: "Ellenőrzés kész.", claims: [] });
    }
  });
  const result = await provider.interpret({ assessmentId: "a1", findings: [] }, { locale: "hu-HU" });
  assert.equal(provider.id, "openai");
  assert.equal(request.url, "/api/qae/interpret");
  assert.equal(request.options.credentials, "same-origin");
  assert.equal(request.options.headers.authorization, undefined);
  assert.equal(JSON.parse(request.options.body).locale, "hu-HU");
  assert.equal(result.provider, "openai");
  assert.equal(result.model, "test-model");
});

test("OpenAI provider rejects non-same-origin endpoints and malformed responses", async () => {
  assert.throws(() => createOpenAIAssessmentProvider({ endpoint: "https://api.openai.com/v1/responses" }), /same-origin/);
  const provider = createOpenAIAssessmentProvider({ fetchImpl: async () => response(200, { summary: "bad" }) });
  await assert.rejects(() => provider.interpret({ assessmentId: "a1", findings: [] }), /invalid interpretation payload/);
});

test("OpenAI server route fails closed until server credentials and model are configured", async () => {
  const key = process.env.OPENAI_API_KEY, model = process.env.OPENAI_QAE_MODEL;
  delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_QAE_MODEL;
  try {
    const res = fakeRes();
    await interpretHandler({ method: "POST", body: { assessment: { assessmentId: "a1", findings: [] } } }, res);
    assert.equal(res.code, 503);
  } finally {
    if (key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = key;
    if (model === undefined) delete process.env.OPENAI_QAE_MODEL; else process.env.OPENAI_QAE_MODEL = model;
  }
});

test("OpenAI server route sends minimized QAE evidence through Responses structured output", async () => {
  const oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.OPENAI_QAE_MODEL, oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = "server-test-key";
  process.env.OPENAI_QAE_MODEL = "test-model";
  let requestBody;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(options.headers.authorization, "Bearer server-test-key");
    requestBody = JSON.parse(options.body);
    return response(200, { status: "completed", output_text: JSON.stringify({ summary: "Egy finding látható.", claims: [{ type: "fact", text: "Nyitott határél mérve.", evidenceFindingIds: ["edge-1"], confidence: 1, uncertainty: null }] }) });
  };
  try {
    const res = fakeRes();
    await interpretHandler({ method: "POST", body: { locale: "hu-HU", assessment: {
      assessmentId: "a1", domain: "geometry.mesh", status: "warning",
      findings: [{ id: "edge-1", severity: "high", message: "Nyitott él", evidence: { secret: "not-forwarded" } }],
      metrics: { boundaryEdgeCount: 1 }, coverage: { complete: true }
    } } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.payload.model, "test-model");
    assert.equal(requestBody.store, false);
    assert.equal(requestBody.text.format.type, "json_schema");
    assert.equal(JSON.stringify(requestBody).includes("not-forwarded"), false);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.OPENAI_QAE_MODEL; else process.env.OPENAI_QAE_MODEL = oldModel;
  }
});


test("OpenAI server route rejects claims that cite unknown finding IDs", async () => {
  const oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.OPENAI_QAE_MODEL, oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = "server-test-key";
  process.env.OPENAI_QAE_MODEL = "test-model";
  globalThis.fetch = async () => response(200, {
    status: "completed",
    output_text: JSON.stringify({ summary: "Ellenőrzés.", claims: [{
      type: "fact", text: "Nem bizonyított.", evidenceFindingIds: ["missing-id"], confidence: 1, uncertainty: null
    }] })
  });
  try {
    const res = fakeRes();
    await interpretHandler({ method: "POST", body: { assessment: {
      assessmentId: "a1", findings: [{ id: "edge-1", severity: "high", message: "Nyitott él" }]
    } } }, res);
    assert.equal(res.code, 502);
    assert.match(res.payload.error, /evidence contract/);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.OPENAI_QAE_MODEL; else process.env.OPENAI_QAE_MODEL = oldModel;
  }
});

test("OpenAI server route rejects duplicate finding IDs and oversized evidence", async () => {
  const key = process.env.OPENAI_API_KEY, model = process.env.OPENAI_QAE_MODEL;
  process.env.OPENAI_API_KEY = "server-test-key";
  process.env.OPENAI_QAE_MODEL = "test-model";
  try {
    const duplicate = fakeRes();
    await interpretHandler({ method: "POST", body: { assessment: {
      assessmentId: "a1", findings: [
        { id: "edge-1", message: "A" }, { id: "edge-1", message: "B" }
      ]
    } } }, duplicate);
    assert.equal(duplicate.code, 400);
    const oversized = fakeRes();
    await interpretHandler({ method: "POST", body: { assessment: {
      assessmentId: "a1", findings: Array.from({length:50},(_,index)=>({ id: "edge-"+index, message: "x".repeat(1200) }))
    } } }, oversized);
    assert.equal(oversized.code, 400);
  } finally {
    if (key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = key;
    if (model === undefined) delete process.env.OPENAI_QAE_MODEL; else process.env.OPENAI_QAE_MODEL = model;
  }
});
