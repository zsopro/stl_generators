/**
 * M07.7 – direct M06 analysis to shared VectorEngine integration.
 * The existing M06 adapter remains responsible for region/topology conversion.
 */
import { createVectorDocumentFromAnalysis } from "../../imageAnalysisVectorAdapter.js";
import { createVectorEngine } from "../engine.js";

export function createVectorEngineFromAnalysis(result,options={}) {
  const adapted=createVectorDocumentFromAnalysis(result,options);
  const engine=createVectorEngine({document:adapted.document});
  const validation=engine.validate();
  if(!validation.valid)throw new Error("Az M06 átadott dokumentuma nem érvényes VectorEngine dokumentum: "+validation.errors.join(" "));
  return {engine,summary:adapted.summary,warnings:adapted.warnings,validation};
}
