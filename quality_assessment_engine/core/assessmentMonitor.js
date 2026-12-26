/** S11 – explicit, in-memory QAE monitoring; no automatic telemetry or model mutation. */
export function createAssessmentMonitor({ maxEvents = 500 } = {}) {
  if (!Number.isSafeInteger(maxEvents) || maxEvents < 1) throw new RangeError("A maxEvents pozitív egész szám legyen.");
  const events = [];
  return Object.freeze({
    record(assessment) {
      if (!assessment || typeof assessment.assessmentId !== "string" || !["pass", "warning", "blocked", "incomplete"].includes(assessment.status)) {
        throw new TypeError("Érvényes QAE assessment szükséges a monitoringhoz.");
      }
      const event = Object.freeze({
        assessmentId: assessment.assessmentId, domain: assessment.domain ?? "unknown",
        profileId: assessment.profile?.id ?? null, profileVersion: assessment.profile?.version ?? null,
        status: assessment.status, generatedAt: assessment.generatedAt,
        durationMs: Number.isFinite(assessment.metrics?.durationMs) ? assessment.metrics.durationMs : null,
        findingCount: Array.isArray(assessment.findings) ? assessment.findings.length : 0
      });
      events.push(event);
      if (events.length > maxEvents) events.splice(0, events.length - maxEvents);
      return event;
    },
    snapshot() {
      const byStatus = { pass: 0, warning: 0, blocked: 0, incomplete: 0 };
      for (const event of events) byStatus[event.status]++;
      const durations = events.map(event => event.durationMs).filter(Number.isFinite).sort((a,b)=>a-b);
      return Object.freeze({
        eventCount: events.length, byStatus: Object.freeze(byStatus),
        meanDurationMs: durations.length ? durations.reduce((sum,value)=>sum+value,0)/durations.length : null,
        p95DurationMs: durations.length ? durations[Math.floor((durations.length-1)*0.95)] : null,
        events: Object.freeze([...events])
      });
    },
    clear() { events.length = 0; }
  });
}
