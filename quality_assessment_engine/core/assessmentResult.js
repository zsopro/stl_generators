/** Egységes, verziózott QAE eredményboríték. Nem gyártási engedély. */
export const QAE_RESULT_SCHEMA = "qae-assessment-result-v1";
export const QAE_ENGINE_VERSION = "0.1.0";
let sequence = 0;
export function createAssessmentResult({assessmentId,domain,profileId,profileVersion=1,source={},status,metrics={},findings=[],coverage={},limitations=[],score=null,scoreStatus="not-calculated",scoring=null,generatedAt=new Date().toISOString()}={}) {
  if (!["pass","warning","blocked","incomplete"].includes(status)) throw new TypeError("A QAE eredmény státusza érvénytelen.");
  if (typeof domain!=="string"||!domain.trim()) throw new TypeError("A QAE domain megadása kötelező.");
  if (typeof profileId!=="string"||!profileId.trim()) throw new TypeError("A QAE profilazonosító megadása kötelező.");
  if (!Array.isArray(findings)) throw new TypeError("A QAE findings mezőnek tömbnek kell lennie.");
  if (scoreStatus === "not-calculated" && score !== null) throw new TypeError("A nem számított QAE pontszám kizárólag null lehet.");
  if (scoreStatus === "calculated" && (!Number.isFinite(score) || score < 0 || score > 100 || !scoring || typeof scoring !== "object")) throw new TypeError("A számított QAE pontszámhoz 0–100 közötti érték és scoring breakdown szükséges.");
  if (!["not-calculated", "calculated"].includes(scoreStatus)) throw new TypeError("A QAE scoreStatus érvénytelen.");
  sequence++;
  return Object.freeze({
    schemaVersion:QAE_RESULT_SCHEMA,engineVersion:QAE_ENGINE_VERSION,
    assessmentId:assessmentId||`qae-${Date.now()}-${sequence}`,generatedAt,domain,
    profile:Object.freeze({id:profileId,version:profileVersion}),source:Object.freeze({...source}),
    status,score,scoreStatus,...(scoring?{scoring:Object.freeze({...scoring})}:{}),metrics:Object.freeze({...metrics}),
    findings:Object.freeze(findings.map(x=>Object.freeze({...x}))),
    coverage:Object.freeze({complete:coverage.complete===true,performed:Object.freeze([...(coverage.performed||[])]),skipped:Object.freeze([...(coverage.skipped||[])]),unsupported:Object.freeze([...(coverage.unsupported||[])])}),
    limitations:Object.freeze([...limitations])
  });
}
