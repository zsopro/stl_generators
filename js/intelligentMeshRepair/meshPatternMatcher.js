const REGISTRY_SCHEMA = "imr-pattern-registry-v1";
const MATCH_SCHEMA = "imr-pattern-match-set-v1";

function requiredId(value, label) {
  const id = String(value ?? "").trim();
  if (!/^[a-z0-9][a-z0-9._-]{1,95}$/.test(id)) throw new TypeError(label + " must be a stable lowercase identifier.");
  return id;
}

export class MeshPatternRegistry {
  #rules = new Map();

  register(rule) {
    if (!rule || typeof rule !== "object" || typeof rule.match !== "function") {
      throw new TypeError("A pattern rule requires a deterministic match function.");
    }
    const id = requiredId(rule.id, "Pattern id");
    if (this.#rules.has(id)) throw new Error("Pattern rule already registered: " + id);
    const normalized = Object.freeze({
      id,
      version: requiredId(rule.version ?? "v1", "Pattern version"),
      family: requiredId(rule.family, "Pattern family"),
      priority: Number.isFinite(rule.priority) ? rule.priority : 0,
      risk: String(rule.risk ?? "unknown"),
      strategyIds: Object.freeze((rule.strategyIds ?? []).map(value => requiredId(value, "Strategy id"))),
      match: rule.match
    });
    this.#rules.set(id, normalized);
    return this;
  }

  get(id) { return this.#rules.get(String(id)) ?? null; }
  list() { return [...this.#rules.values()].map(({ match, ...rule }) => ({ ...rule, strategyIds: [...rule.strategyIds] })); }
  get size() { return this.#rules.size; }
}

export function createDefaultMeshPatternRegistry() {
  const registry = new MeshPatternRegistry();
  registry
    .register({
      id: "boundary.loop.planar.small", version: "v1", family: "boundary_loop",
      priority: 100, risk: "low", strategyIds: ["boundary.planar_cap"],
      match: region => {
        if (!region.closed || region.vertexCount < 3 || region.vertexCount > 64) return null;
        const planarity = region.normalizedPlanarityRms;
        if (!Number.isFinite(planarity) || planarity > 0.001) return null;
        if (!Number.isFinite(region.normalizedPerimeter) || region.normalizedPerimeter > 0.2) return null;
        return {
          score: Math.max(0.7, 0.99 - planarity * 100 - Math.max(0, region.normalizedPerimeter - 0.05)),
          uncertainty: "low",
          reasons: ["Zárt határhurok", "A hurok közel síkbeli", "A hurok mérete a modellátlóhoz képest korlátozott"]
        };
      }
    })
    .register({
      id: "boundary.loop.nonplanar", version: "v1", family: "boundary_loop",
      priority: 80, risk: "medium", strategyIds: ["boundary.guided_surface", "boundary.local_triangulation"],
      match: region => {
        if (!region.closed || region.vertexCount < 3) return null;
        const planarity = region.normalizedPlanarityRms;
        if (!Number.isFinite(planarity) || planarity <= 0.001) return null;
        return {
          score: Math.max(0.55, Math.min(0.9, 0.9 - Math.min(0.35, planarity))),
          uncertainty: "medium",
          reasons: ["Zárt határhurok", "A határ nem illeszkedik szigorúan egy síkba", "Felületrekonstrukció külön ellenőrzést igényel"]
        };
      }
    })
    .register({
      id: "boundary.open-or-branching", version: "v1", family: "boundary_open_or_branching",
      priority: 70, risk: "high", strategyIds: ["boundary.manual_guidance"],
      match: region => ({
        score: region.branching ? 0.9 : 0.82,
        uncertainty: "high",
        reasons: [region.branching ? "Elágazó határélek" : "Nyitott határszakasz", "A határ nem alkot egyszerű zárt hurkot"]
      })
    })
    .register({
      id: "topology.non-manifold-edge", version: "v1", family: "non_manifold_edge",
      priority: 95, risk: "high", strategyIds: ["topology.non_manifold_review"],
      match: region => ({
        score: region.incidentFaceCount > 3 ? 0.96 : 0.9,
        uncertainty: "medium",
        reasons: ["Az élhez kettőnél több háromszög kapcsolódik"]
      })
    })
    .register({
      id: "geometry.degenerate-face", version: "v1", family: "degenerate_face",
      priority: 90, risk: "low", strategyIds: ["geometry.remove_degenerate_face"],
      match: region => ({
        score: 0.99,
        uncertainty: "low",
        reasons: ["A háromszög területe a méretarányos küszöb alatt van"]
      })
    })
    .register({
      id: "topology.duplicate-face", version: "v1", family: "duplicate_face",
      priority: 90, risk: "low", strategyIds: ["topology.remove_duplicate_face"],
      match: region => ({
        score: 0.99,
        uncertainty: "low",
        reasons: ["Azonos csúcs-hármasból több háromszög készült"]
      })
    })
    .register({
      id: "topology.winding-conflict", version: "v1", family: "winding_conflict",
      priority: 85, risk: "medium", strategyIds: ["topology.orient_adjacent_faces"],
      match: region => ({
        score: 0.92,
        uncertainty: "medium",
        reasons: ["Két szomszédos háromszög közös éle azonos irányban szerepel"]
      })
    })
    .register({
      id: "topology.disconnected-components", version: "v1", family: "disconnected_components",
      priority: 65, risk: "medium", strategyIds: ["topology.review_components"],
      match: region => ({
        score: region.componentCount > 10 ? 0.96 : 0.88,
        uncertainty: "medium",
        reasons: ["A háló több egymástól független összefüggő komponensből áll"]
      })
    })
    .register({
      id: "topology.unused-vertex", version: "v1", family: "unused_vertex",
      priority: 40, risk: "low", strategyIds: ["topology.remove_unused_vertex"],
      match: region => ({
        score: 0.99,
        uncertainty: "low",
        reasons: ["A csúcsra egyetlen háromszög sem hivatkozik"]
      })
    });
  return registry;
}

/**
 * Applies registered deterministic rules to analyzer output. Scores express
 * rule-match strength, not statistical probability or guaranteed repair success.
 */
export function matchMeshPatterns(analysis, registry = createDefaultMeshPatternRegistry()) {
  if (!analysis || analysis.schemaVersion !== "imr-mesh-pattern-analysis-v1" ||
      !Array.isArray(analysis.regions) || !(registry instanceof MeshPatternRegistry)) {
    throw new TypeError("A compatible mesh pattern analysis and registry are required.");
  }
  const matches = [];
  const unmatched = [];
  for (const region of analysis.regions) {
    const candidates = registry.list().filter(rule => rule.family === region.family);
    let matched = false;
    for (const ruleInfo of candidates) {
      const rule = registry.get(ruleInfo.id);
      const result = rule.match(region, analysis);
      if (!result) continue;
      const score = Number(result.score);
      if (!Number.isFinite(score) || score < 0 || score > 1) {
        throw new Error("Pattern rule returned an invalid score: " + rule.id);
      }
      matches.push({
        regionId: region.id,
        patternId: rule.id,
        patternVersion: rule.version,
        family: rule.family,
        score,
        scoreMeaning: "rule-match-strength-not-probability",
        uncertainty: result.uncertainty ?? region.uncertainty ?? "unknown",
        risk: rule.risk,
        priority: rule.priority,
        reasons: [...(result.reasons ?? [])],
        suggestedStrategyIds: [...rule.strategyIds]
      });
      matched = true;
    }
    if (!matched) unmatched.push({ regionId: region.id, family: region.family });
  }
  matches.sort((a, b) => b.score - a.score || b.priority - a.priority ||
    a.regionId.localeCompare(b.regionId) || a.patternId.localeCompare(b.patternId));
  return {
    schemaVersion: MATCH_SCHEMA,
    registrySchema: REGISTRY_SCHEMA,
    deterministic: true,
    scoreMeaning: "rule-match-strength-not-probability",
    matches,
    unmatched,
    summary: {
      regionCount: analysis.regions.length,
      matchedRegionCount: new Set(matches.map(item => item.regionId)).size,
      unmatchedRegionCount: unmatched.length,
      matchCount: matches.length
    }
  };
}

export const MESH_PATTERN_REGISTRY_SCHEMA = REGISTRY_SCHEMA;
export const MESH_PATTERN_MATCH_SCHEMA = MATCH_SCHEMA;
