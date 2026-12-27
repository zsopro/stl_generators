import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAssessmentReferenceDataset,
  hashAssessmentReferenceDataset,
  toAssessmentCalibrationCases
} from "../quality_assessment_engine/core/referenceDataset.js";

function fixture() {
  return {
    schemaVersion: "qae-reference-dataset-v1",
    datasetId: "reviewed-m06-corpus",
    datasetVersion: "1.0.0",
    createdAt: "2026-12-27T10:00:00.000Z",
    cases: Array.from({length:30},(_,index)=>({
      caseId: `case-${index+1}`,
      source: {
        adapterId: "m06.image-quality",
        sourceReference: `fixtures/image-${index+1}.png`,
        sourceSha256: "a".repeat(64),
        license: "Internal test asset; permission documented",
        capturedAt: "2026-12-20T10:00:00.000Z"
      },
      measurement: {
        qaeVersion: "1.1.0",
        runId: `run-${index+1}`,
        measuredAt: "2026-12-21T10:00:00.000Z",
        actualStatus: "warning",
        findings: [{id:"image.width-below-profile",severity:"medium",count:1}]
      },
      review: {
        decision: "approved",
        reviewerId: "reviewer-01",
        reviewedAt: "2026-12-22T10:00:00.000Z",
        expectedStatus: "warning",
        expectedCriticalFindingIds: [],
        expectedScore: 90
      }
    }))
  };
}

test("reference corpus requires provenance, real measurement metadata and explicit human review",()=>{
  const dataset=fixture();
  assert.equal(validateAssessmentReferenceDataset(dataset).valid,true);
  assert.equal(toAssessmentCalibrationCases(dataset).length,30);
  dataset.cases[0].review.decision="pending";
  assert.equal(validateAssessmentReferenceDataset(dataset).valid,false);
  assert.throws(()=>toAssessmentCalibrationCases(dataset),/nem elfogadható/);
});

test("reference corpus rejects duplicate IDs, missing source hashes and under-sized samples",()=>{
  const dataset=fixture();
  dataset.cases[1].caseId=dataset.cases[0].caseId;
  dataset.cases[2].source.sourceSha256="invalid";
  assert.equal(validateAssessmentReferenceDataset(dataset).valid,false);
  assert.equal(validateAssessmentReferenceDataset({...fixture(),cases:fixture().cases.slice(0,2)}).valid,false);
});

test("reference corpus hash is stable across object key ordering",async()=>{
  const dataset=fixture();
  const reversed={
    cases:dataset.cases,datasetVersion:dataset.datasetVersion,datasetId:dataset.datasetId,
    createdAt:dataset.createdAt,schemaVersion:dataset.schemaVersion
  };
  assert.equal(await hashAssessmentReferenceDataset(dataset),await hashAssessmentReferenceDataset(reversed));
  assert.match(await hashAssessmentReferenceDataset(dataset),/^[a-f0-9]{64}$/);
});
