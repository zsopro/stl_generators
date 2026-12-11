import { fingerprintMesh, sha256Hex, stableSerialize } from "./meshFingerprint.js";
import { analyzeMeshPatterns } from "./meshPatternAnalyzer.js";

const KNOWLEDGE_SCHEMA = "imr-verified-repair-recipe-v1";
const FEATURE_KEYS = Object.freeze([
  "boundaryEdgeRatio", "boundaryLoopCount", "openBoundaryRatio",
  "nonManifoldEdgeRatio", "windingConflictRatio", "degenerateFaceRatio",
  "duplicateFaceRatio", "unusedVertexRatio", "componentRatio"
]);

function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, clone(item)])
  );
  return value;
}

function buildSignature(analysis) {
  if (!analysis || analysis.schemaVersion !== "imr-mesh-pattern-analysis-v1" ||
      !analysis.source || !analysis.statistics || !Array.isArray(analysis.regions)) {
    throw new TypeError("A complete deterministic mesh-pattern analysis is required.");
  }
  const s = analysis.statistics, vertices = Math.max(1, analysis.source.vertexCount);
  const triangles = Math.max(1, analysis.source.triangleCount);
  const edges = Math.max(1, s.edgeCount);
  const signature = {
    boundaryEdgeRatio: s.boundaryEdgeCount / edges,
    boundaryLoopCount: s.boundaryLoopCount,
    openBoundaryRatio: s.openOrBranchingBoundaryCount / edges,
    nonManifoldEdgeRatio: s.nonManifoldEdgeCount / edges,
    windingConflictRatio: s.windingConflictCount / edges,
    degenerateFaceRatio: s.degenerateFaceCount / triangles,
    duplicateFaceRatio: s.duplicateFaceCount / triangles,
    unusedVertexRatio: s.unusedVertexCount / vertices,
    componentRatio: s.connectedComponentCount / Math.max(1, vertices)
  };
  const regions = analysis.regions.map(region => ({
    family: String(region.family ?? "unknown"),
    vertexCount: Number.isFinite(region.vertexCount) ? region.vertexCount : null,
    normalizedPerimeter: Number.isFinite(region.normalizedPerimeter) ? region.normalizedPerimeter : null,
    normalizedArea: Number.isFinite(region.normalizedArea) ? region.normalizedArea : null,
    normalizedPlanarityRms: Number.isFinite(region.normalizedPlanarityRms) ? region.normalizedPlanarityRms : null,
    normalizedShapeRatio: Number.isFinite(region.normalizedShapeRatio) ? region.normalizedShapeRatio : null,
    compactness: Number.isFinite(region.compactness) ? region.compactness : null
  })).sort((a, b) => a.family.localeCompare(b.family) ||
    (a.normalizedPerimeter ?? 0) - (b.normalizedPerimeter ?? 0));
  return { signature, regions };
}

function scoreSignature(left, right) {
  let total = 0, count = 0;
  for (const key of FEATURE_KEYS) {
    const a = left[key], b = right[key];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const similarity = 1 - Math.min(1, Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-6));
    total += similarity;
    count++;
  }
  return count ? total / count : 0;
}

function scoreRegions(left = [], right = []) {
  if (!left.length && !right.length) return 1;
  if (!left.length || !right.length) return 0;
  const leftFamilies = new Set(left.map(item => item.family));
  const rightFamilies = new Set(right.map(item => item.family));
  const intersection = [...leftFamilies].filter(value => rightFamilies.has(value)).length;
  const union = new Set([...leftFamilies, ...rightFamilies]).size;
  const familyScore = union ? intersection / union : 1;
  const countScore = 1 - Math.min(1, Math.abs(left.length - right.length) / Math.max(left.length, right.length));
  return familyScore * 0.7 + countScore * 0.3;
}

export function createMemoryRepairRecipeStore() {
  const records = new Map();
  return Object.freeze({
    async put(recipe) { records.set(recipe.id, clone(recipe)); return clone(recipe); },
    async get(id) { return records.has(id) ? clone(records.get(id)) : null; },
    async list() { return [...records.values()].map(clone); },
    async delete(id) { return records.delete(id); }
  });
}

/** IndexedDB stores recipe descriptors only; source and candidate meshes are never persisted. */
export function createIndexedDBRepairRecipeStore({
  indexedDB = globalThis.indexedDB,
  databaseName = "stl-generators-repair-knowledge",
  storeName = "verified-recipes"
} = {}) {
  if (!indexedDB?.open) throw new Error("IndexedDB is not available in this environment.");
  let databasePromise;
  const database = () => {
    if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Knowledge database could not be opened."));
      request.onblocked = () => reject(new Error("Knowledge database upgrade is blocked by another tab."));
    });
    return databasePromise;
  };
  const transact = async (mode, action) => {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      try { result = action(store); } catch (error) { reject(error); return; }
      tx.oncomplete = () => resolve(result?.result ?? result);
      tx.onerror = () => reject(tx.error || new Error("Knowledge database transaction failed."));
      tx.onabort = () => reject(tx.error || new Error("Knowledge database transaction aborted."));
    });
  };
  return Object.freeze({
    async put(recipe) { await transact("readwrite", store => store.put(clone(recipe))); return clone(recipe); },
    async get(id) { return (await transact("readonly", store => store.get(id))) ?? null; },
    async list() { return (await transact("readonly", store => store.getAll())) ?? []; },
    async delete(id) { await transact("readwrite", store => store.delete(id)); return true; }
  });
}

export class VerifiedRepairKnowledgeBase {
  constructor({ store = createMemoryRepairRecipeStore() } = {}) {
    for (const method of ["put", "get", "list", "delete"]) {
      if (typeof store?.[method] !== "function") throw new TypeError("Knowledge store must implement put/get/list/delete.");
    }
    this.store = store;
  }

  async learnFromVerifiedCandidate({ session, candidateId, analysis = null, sourceFormat = "unknown" } = {}) {
    if (!session || typeof session.getCandidate !== "function" || typeof session.getSourceMesh !== "function") {
      throw new TypeError("A RepairSession is required.");
    }
    const candidate = session.getCandidate(candidateId);
    if (!candidate || candidate.sourceId !== session.id) throw new Error("Candidate does not belong to this repair session.");
    if (!["verified", "applied"].includes(candidate.status)) {
      throw new Error("Only an independently verified candidate can become a knowledge recipe.");
    }
    const verification = candidate.getVerification();
    if (verification?.status !== "pass" || !verification.verifierId ||
        !Array.isArray(verification.checks) || verification.checks.some(check => check.status !== "pass")) {
      throw new Error("The candidate has no complete passing independent verification record.");
    }

    const sourceMesh = session.getSourceMesh();
    const sourceFingerprint = await fingerprintMesh(sourceMesh);
    const expectedSource = session.sourceFingerprint;
    if (!expectedSource || sourceFingerprint.digest !== expectedSource.digest) {
      throw new Error("Source fingerprint mismatch; recipe learning is blocked.");
    }
    const candidateMesh = candidate.getMesh();
    const candidateFingerprint = await fingerprintMesh(candidateMesh);
    if (verification.candidateFingerprint?.digest &&
        candidateFingerprint.digest !== verification.candidateFingerprint.digest) {
      throw new Error("Candidate fingerprint differs from the verified geometry.");
    }
    const metadata = candidate.getMetadata();
    if (metadata.candidateFingerprint?.digest &&
        candidateFingerprint.digest !== metadata.candidateFingerprint.digest) {
      throw new Error("Candidate fingerprint differs from its generation record.");
    }

    const patternAnalysis = analysis ?? analyzeMeshPatterns(sourceMesh);
    const descriptors = buildSignature(patternAnalysis);
    const strategyId = candidate.strategyId;
    const adapterId = String(metadata.adapterId ?? "unknown");
    const recipeCore = {
      schemaVersion: KNOWLEDGE_SCHEMA,
      strategyId,
      adapterId,
      adapterOptions: clone(metadata.adapterOptions ?? {}),
      matchedPatternIds: [...new Set(metadata.matchedPatternIds ?? [])].map(String).sort(),
      sourceFormat: String(sourceFormat).toLowerCase(),
      signature: descriptors.signature,
      regions: descriptors.regions,
      verifierId: verification.verifierId,
      verificationCheckIds: verification.checks.map(check => check.id).sort(),
      createdFrom: {
        sourceFingerprint: sourceFingerprint.digest,
        candidateFingerprint: candidateFingerprint.digest
      }
    };
    const digest = await sha256Hex(stableSerialize(recipeCore));
    const recipe = {
      id: "verified-repair-" + digest.slice(0, 24),
      ...recipeCore,
      recipeDigest: digest,
      createdAt: new Date().toISOString(),
      usageCount: 0
    };
    await this.store.put(recipe);
    return clone(recipe);
  }

  async findSimilarRecipes(analysis, { limit = 5, minScore = 0.55 } = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new RangeError("limit must be between 1 and 50.");
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 1) throw new RangeError("minScore must be between 0 and 1.");
    const query = buildSignature(analysis);
    const recipes = await this.store.list();
    return recipes.map(recipe => {
      const featureScore = scoreSignature(query.signature, recipe.signature);
      const regionScore = scoreRegions(query.regions, recipe.regions);
      const score = featureScore * 0.75 + regionScore * 0.25;
      return {
        recipe: clone(recipe),
        score,
        scoreMeaning: "descriptor-similarity-not-success-probability",
        recommendationOnly: true
      };
    }).filter(item => item.score >= minScore)
      .sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id))
      .slice(0, limit);
  }

  async listRecipes() { return (await this.store.list()).map(clone); }
  async removeRecipe(id) { return this.store.delete(id); }
}

export const REPAIR_KNOWLEDGE_SCHEMA = KNOWLEDGE_SCHEMA;
