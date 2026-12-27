/** OpenAI-backed QAE Interpreter client. Calls a same-origin server proxy; never stores API keys in the browser. */
export function createOpenAIAssessmentProvider({
  endpoint = "/api/qae/interpret",
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof endpoint !== "string" || !endpoint.startsWith("/") || endpoint.startsWith("//")) {
    throw new TypeError("The QAE AI endpoint must be a same-origin path.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required.");
  return Object.freeze({
    id: "openai",
    async interpret(assessment, options = {}) {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ assessment, locale: options.locale || "hu-HU" })
      });
      if (!response?.ok) {
        let detail = "";
        try { detail = (await response.json())?.error || ""; } catch {}
        throw new Error(detail || `OpenAI QAE proxy failed with HTTP ${response?.status ?? "unknown"}.`);
      }
      const result = await response.json();
      if (!result || typeof result !== "object" || typeof result.summary !== "string" || !Array.isArray(result.claims) || typeof result.model !== "string") {
        throw new TypeError("The OpenAI QAE proxy returned an invalid interpretation payload.");
      }
      return { ...result, provider: "openai" };
    }
  });
}
