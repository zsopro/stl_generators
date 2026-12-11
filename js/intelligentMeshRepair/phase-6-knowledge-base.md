# Phase 6 – Verified repair knowledge base

**Status:** Implemented as a recipe store, verification-gated learning API and deterministic similarity search. IndexedDB persistence adapter is available; persistent storage is opt-in.  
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
- `createIndexedDBRepairRecipeStore()` provides opt-in browser persistence.
- A store adapter must implement `put/get/list/delete`.
- No data is written to IndexedDB unless the caller explicitly constructs and uses that adapter.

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
