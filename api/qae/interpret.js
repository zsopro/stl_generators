const interpretationSchema = {
  type: "object", additionalProperties: false,
  properties: {
    summary: { type: "string" },
    claims: { type: "array", items: {
      type: "object", additionalProperties: false,
      properties: {
        type: { type: "string", enum: ["fact", "inference", "recommendation"] },
        text: { type: "string" },
        evidenceFindingIds: { type: "array", items: { type: "string" } },
        confidence: { type: "number" },
        uncertainty: { type: ["string", "null"] }
      },
      required: ["type", "text", "evidenceFindingIds", "confidence", "uncertainty"]
    }}
  },
  required: ["summary", "claims"]
};

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
function boundedJson(value, depth = 0) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") return value.slice(0, 500);
  if (depth >= 4) return "[nested data omitted]";
  if (Array.isArray(value)) return value.slice(0, 100).map(item => boundedJson(item, depth + 1));
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).slice(0, 50).map(([key, item]) => [
      String(key).slice(0, 100), boundedJson(item, depth + 1)
    ]));
  }
  return null;
}

function safeAssessment(value) {
  if (!isRecord(value) || typeof value.assessmentId !== "string" || !value.assessmentId.trim() ||
      !Array.isArray(value.findings) || value.findings.length > 100) return null;
  const findings = [];
  const ids = new Set();
  for (const item of value.findings) {
    if (!isRecord(item) || typeof item.id !== "string" || !item.id.trim() || ids.has(item.id)) return null;
    ids.add(item.id);
    findings.push({
      id: item.id.slice(0, 160),
      severity: String(item.severity || "unknown").slice(0, 40),
      category: String(item.category || "unknown").slice(0, 80),
      count: Number.isFinite(item.count) ? item.count : null,
      message: String(item.message || "").slice(0, 1200)
    });
  }
  const normalized = {
    assessmentId: value.assessmentId.slice(0, 160),
    domain: String(value.domain || "unknown").slice(0, 160),
    profile: isRecord(value.profile) ? {
      id: String(value.profile.id || "").slice(0, 160),
      version: Number.isSafeInteger(value.profile.version) ? value.profile.version : null
    } : null,
    status: ["pass", "warning", "blocked", "incomplete"].includes(value.status) ? value.status : "incomplete",
    metrics: isRecord(value.metrics) ? boundedJson(value.metrics) : {},
    findings,
    coverage: isRecord(value.coverage) ? {
      complete: value.coverage.complete === true,
      performed: Array.isArray(value.coverage.performed) ? value.coverage.performed.slice(0, 100).map(String) : [],
      skipped: Array.isArray(value.coverage.skipped) ? value.coverage.skipped.slice(0, 100).map(String) : [],
      unsupported: Array.isArray(value.coverage.unsupported) ? value.coverage.unsupported.slice(0, 100).map(String) : []
    } : { complete: false, performed: [], skipped: [], unsupported: [] },
    limitations: Array.isArray(value.limitations) ? value.limitations.slice(0, 50).map(item => String(item).slice(0, 500)) : []
  };
  return JSON.stringify(normalized).length <= 48000 ? normalized : null;
}

function validateModelInterpretation(value, findingIds) {
  if (!isRecord(value) || typeof value.summary !== "string" || !value.summary.trim() ||
      value.summary.length > 2500 || !Array.isArray(value.claims) || value.claims.length > 30) return false;
  return value.claims.every(claim => isRecord(claim) &&
    ["fact", "inference", "recommendation"].includes(claim.type) &&
    typeof claim.text === "string" && claim.text.trim().length > 0 && claim.text.length <= 1200 &&
    Array.isArray(claim.evidenceFindingIds) && claim.evidenceFindingIds.length > 0 &&
    claim.evidenceFindingIds.length <= 20 && claim.evidenceFindingIds.every(id => findingIds.has(id)) &&
    Number.isFinite(claim.confidence) && claim.confidence >= 0 && claim.confidence <= 1 &&
    (claim.type !== "inference" || (typeof claim.uncertainty === "string" && claim.uncertainty.trim().length > 0 && claim.uncertainty.length <= 500)) &&
    (claim.uncertainty === null || typeof claim.uncertainty === "string"));
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST required." });
  const apiKey = process.env.OPENAI_API_KEY, model = process.env.OPENAI_QAE_MODEL;
  if (!apiKey || !model) return res.status(503).json({ error: "The server must configure OPENAI_API_KEY and OPENAI_QAE_MODEL." });
  const assessment = safeAssessment(req.body?.assessment);
  if (!assessment) return res.status(400).json({ error: "A valid, bounded QAE assessment with at most 100 unique findings is required." });
  const locale = req.body?.locale === "en-US" ? "en-US" : "hu-HU";
  const system = locale === "hu-HU"
    ? "Te a QAE mérési eredményeinek magyarázója vagy. Kizárólag a megadott assessment és finding adatokból dolgozz. Ne találj ki hibát, mérést, okot vagy bizonyítékot. Minden állítás csak létező finding ID-kra hivatkozhat. A fact csak közvetlenül alátámasztott tény lehet. Az inference uncertainty mezője kötelező és nevezze meg a bizonytalanságot. A recommendation javaslat, nem végrehajtási utasítás. Hiányos coverage esetén ezt mondd ki, és soha ne állíts teljes megfelelést. Magyarul válaszolj."
    : "Explain the QAE measurements using only the supplied assessment and findings. Never invent a defect, metric, cause, or evidence. Every claim must cite existing finding IDs. Facts must be directly supported. Inferences must state uncertainty. Recommendations are suggestions, never execution instructions. Explicitly disclose incomplete coverage and never claim full compliance when coverage is incomplete.";
  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model, store: false, max_output_tokens: 1400,
        input: [
          { role: "system", content: [{ type: "input_text", text: system }] },
          { role: "user", content: [{ type: "input_text", text: JSON.stringify(assessment) }] }
        ],
        text: { format: { type: "json_schema", name: "qae_interpretation", strict: true, schema: interpretationSchema } }
      })
    });
  } catch {
    return res.status(502).json({ error: "OpenAI service request failed before a response was received." });
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(502).json({ error: payload?.error?.message || "OpenAI Responses API request failed." });
  if (payload.status === "incomplete") return res.status(502).json({ error: "OpenAI returned an incomplete interpretation." });
  const outputText = payload.output_text || (payload.output || []).flatMap(item => item.content || [])
    .filter(item => item.type === "output_text" && typeof item.text === "string")
    .map(item => item.text).join("");
  if (!outputText) return res.status(502).json({ error: "OpenAI returned no structured text." });
  let interpretation;
  try { interpretation = JSON.parse(outputText); }
  catch { return res.status(502).json({ error: "OpenAI returned malformed structured output." }); }
  const findingIds = new Set(assessment.findings.map(item => item.id));
  if (!validateModelInterpretation(interpretation, findingIds)) {
    return res.status(502).json({ error: "OpenAI returned claims that do not match the QAE evidence contract." });
  }
  return res.status(200).json({ ...interpretation, provider: "openai", model, generatedAt: new Date().toISOString() });
}
