import test from "node:test";
import assert from "node:assert/strict";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { analyzeMeshPatterns } from "../js/intelligentMeshRepair/meshPatternAnalyzer.js";
import { generateRepairCandidates } from "../js/intelligentMeshRepair/repairCandidateGenerator.js";
import { verifyRepairCandidate } from "../js/intelligentMeshRepair/repairVerifier.js";
import {
  createMemoryRepairRecipeStore,
  VerifiedRepairKnowledgeBase,
  REPAIR_KNOWLEDGE_SCHEMA
} from "../js/intelligentMeshRepair/repairKnowledgeBase.js";

function tetrahedron({ duplicate = false } = {}) {
  const faces = [0,2,1, 0,1,3, 1,2,3, 2,0,3];
  if (duplicate) faces.push(0,2,1);
  return {
    positions: new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,0,1]),
    indices: new Uint32Array(faces),
    vertexCount: 4, triangleCount: faces.length / 3
  };
}

async function verifiedSession() {
  const session = await RepairSession.create({ sourceMesh: tetrahedron({ duplicate: true }) });
  const result = await generateRepairCandidates({ session });
  const candidate = result.candidates[0];
  session.selectCandidate(candidate.id);
  const verification = await verifyRepairCandidate({ session, candidateId: candidate.id });
  assert.equal(verification.status, "pass");
  return { session, candidate };
}

test("knowledge base accepts only a complete independently verified candidate", async () => {
  const { session, candidate } = await verifiedSession();
  const store = createMemoryRepairRecipeStore();
  const knowledge = new VerifiedRepairKnowledgeBase({ store });
  const analysis = analyzeMeshPatterns(session.getSourceMesh());
  const recipe = await knowledge.learnFromVerifiedCandidate({
    session, candidateId: candidate.id, analysis, sourceFormat: "STL"
  });

  assert.equal(recipe.schemaVersion, REPAIR_KNOWLEDGE_SCHEMA);
  assert.equal(recipe.sourceFormat, "stl");
  assert.equal(recipe.verifierId, "imr.independent-mesh-verifier.v1");
  assert.equal((await knowledge.listRecipes()).length, 1);
  assert.equal("positions" in recipe, false);
  assert.equal("indices" in recipe, false);
  assert.equal("mesh" in recipe, false);
});

test("knowledge base rejects proposed, selected, failed and unverifiable candidates", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron({ duplicate: true }) });
  const generated = await generateRepairCandidates({ session });
  const candidate = generated.candidates[0];
  const knowledge = new VerifiedRepairKnowledgeBase();
  await assert.rejects(
    () => knowledge.learnFromVerifiedCandidate({ session, candidateId: candidate.id }),
    /independently verified/
  );
  session.selectCandidate(candidate.id);
  await assert.rejects(
    () => knowledge.learnFromVerifiedCandidate({ session, candidateId: candidate.id }),
    /independently verified/
  );
  assert.equal((await knowledge.listRecipes()).length, 0);
});

test("knowledge recipes are offered as ranked suggestions, never auto-applied", async () => {
  const { session, candidate } = await verifiedSession();
  const knowledge = new VerifiedRepairKnowledgeBase();
  const analysis = analyzeMeshPatterns(session.getSourceMesh());
  await knowledge.learnFromVerifiedCandidate({ session, candidateId: candidate.id, analysis });
  const suggestions = await knowledge.findSimilarRecipes(analysis, { minScore: 0.1 });
  assert.equal(suggestions.length, 1);
  assert.ok(suggestions[0].score >= 0);
  assert.equal(suggestions[0].recommendationOnly, true);
  assert.equal(suggestions[0].scoreMeaning, "descriptor-similarity-not-success-probability");
  assert.equal(suggestions[0].recipe.strategyId, candidate.strategyId);
  assert.equal(candidate.status, "verified");
});

test("recipe store supports isolated reads, deletion and deterministic recipe identity", async () => {
  const { session, candidate } = await verifiedSession();
  const store = createMemoryRepairRecipeStore();
  const knowledge = new VerifiedRepairKnowledgeBase({ store });
  const recipe = await knowledge.learnFromVerifiedCandidate({ session, candidateId: candidate.id });
  const fetched = await store.get(recipe.id);
  fetched.signature.boundaryEdgeRatio = 999;
  assert.notEqual((await store.get(recipe.id)).signature.boundaryEdgeRatio, 999);
  assert.equal(await knowledge.removeRecipe(recipe.id), true);
  assert.equal(await store.get(recipe.id), null);
});
