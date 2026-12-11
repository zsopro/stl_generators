# Phase 6 – Verified repair knowledge base

**Status:** Implemented as a recipe store, verification-gated learning API and deterministic similarity search. The import workspace now initializes IndexedDB persistence by default when supported; it falls back to in-memory storage with an explicit UI notice.  
**Branch:** `feature/multicolor-3mf`

## Admission policy

A recipe can be learned only from a candidate in `verified` or `applied` state with:
- a complete passing verification record;
- a verifier identifier;
- every required check explicitly passing;
- a source fingerprint that still matches the session;
- a candidate fingerprint that still matches the verified geometry and generation record.

User acceptance alone is never sufficient. Failed, rejected, proposed, selected or partially verified candidates cannot enter the knowledge base.

## Stored data

Recipes contain only:
- strategy and adapter identifiers and safe adapter options;
- matched pattern family identifiers;
- normalized topology/geometry feature ratios and region descriptors;
- source format label;
- verifier identity and the identifiers of passing checks;
- source/candidate SHA-256 fingerprints and a recipe digest.

Raw source meshes, candidate meshes, original coordinate arrays and imported files are not stored in the knowledge base.

## Storage

- `createMemoryRepairRecipeStore()` provides an in-memory store for tests and temporary sessions.
- `createIndexedDBRepairRecipeStore()` provides browser-local persistence and is initialized by the import workspace by default when available.
- If IndexedDB is unavailable, the UI falls back to an in-memory store and warns that recipes will not survive the current session.
- A store adapter must implement `put/get/list/delete`.
- Recipes are stored locally in the browser; raw meshes and imported files are not persisted.

## Similarity suggestions

- `findSimilarRecipes()` compares normalized defect ratios and region-family descriptors.
- Results are sorted deterministically and include a similarity score explicitly labeled as descriptor similarity, not probability of success.
- A match is a recommendation only. It never creates, selects, verifies or applies a candidate automatically.
- A recipe must be re-fit to the new model and independently verified again before use.

## API

```js
const knowledge = new VerifiedRepairKnowledgeBase({
  store: createIndexedDBRepairRecipeStore()
});
const recipe = await knowledge.learnFromVerifiedCandidate({
  session, candidateId, sourceFormat: "stl"
});
const suggestions = await knowledge.findSimilarRecipes(newAnalysis);
```

See `tests/intelligent-mesh-repair-knowledge-base.test.js`.


## Import workspace integration

- The workspace searches for up to five similar recipes after analyzing the imported mesh.
- Recommendations are displayed as descriptor similarity, never as success probability.
- A separate user action saves the active candidate only after independent verification succeeds.
- No recommendation automatically selects or applies a repair.
