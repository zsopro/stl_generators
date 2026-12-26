/** S9 – hivatalos, verziózott QAE adapterek regisztrálása az M06–M09 és portré/mesh modulokhoz. */
import { createAssessmentAdapterRegistry } from "./assessmentAdapterRegistry.js";
import { assessImageQuality } from "../adapters/imageQualityAssessmentAdapter.js";
import { assessVectorGeometry } from "../adapters/vectorGeometryAssessmentAdapter.js";
import { assessParametricSceneGeometry } from "../adapters/parametricSceneAssessmentAdapter.js";
import { assessMeshGeometry } from "../adapters/meshGeometryAdapter.js";
import { assessManufacturingReadiness } from "../adapters/manufacturingAssessmentAdapter.js";
import { assessPortraitRelief } from "../../portrait-relief-studio/adapters/portraitQualityAssessmentAdapter.js";

export function registerBuiltInAssessmentAdapters(registry) {
  if (!registry || typeof registry.register !== "function") throw new TypeError("Érvényes QAE adapter-regiszter szükséges.");
  if (typeof registry.list !== "function") throw new TypeError("A QAE adapter-regiszter list() függvénye szükséges.");
  const definitions = [
    { id: "m06.image-quality", version: 1, domain: "image.raster", description: "M06 raster metrics and profile thresholds",
      run: ({ image, options = {}, source = {}, context = {} }) => assessImageQuality(image, { ...options, ...context, source }) },
    { id: "m07.vector-geometry", version: 1, domain: "geometry.vector", description: "M07 compound topology through M08 profile bridge",
      run: ({ document, options = {}, source = {}, context = {} }) => assessVectorGeometry(document, { ...options, ...context, source }) },
    { id: "m08.parametric-scene", version: 1, domain: "geometry.parametric-scene", description: "M08 Parametric Scene mesh quality",
      run: ({ scene, source = {}, context = {} }) => assessParametricSceneGeometry(scene, { ...context, source }) },
    { id: "mesh.geometry", version: 1, domain: "geometry.mesh", description: "Shared IMR mesh topology and geometry QA",
      run: ({ mesh, options = {}, context = {} }) => assessMeshGeometry(mesh, { ...options, ...context }) },
    { id: "m09.manufacturing-readiness", version: 1, domain: "manufacturing.readiness", description: "M09 manufacturing package validation and estimates",
      run: ({ context = {}, ...input }) => assessManufacturingReadiness({ ...input, assessmentId: context.assessmentId, generatedAt: context.generatedAt }) },
    { id: "portrait-relief.geometry", version: 1, domain: "geometry.portrait-relief", description: "Portrait Relief Studio mesh validation",
      run: ({ context = {}, ...input }) => assessPortraitRelief({ ...input, generatedAt: context.generatedAt }) }
  ];
  const existing = new Set(registry.list().map(item => `${item.id}@${item.version}`));
  const conflicts = definitions.map(item => `${item.id}@${item.version}`).filter(key => existing.has(key));
  if (conflicts.length) throw new Error(`A beépített QAE adapterek regisztrációja nem atomi; ütköző verziók: ${conflicts.join(", ")}`);
  for (const definition of definitions) registry.register(definition);
  return registry;
}

export function createDefaultAssessmentAdapterRegistry() {
  return registerBuiltInAssessmentAdapters(createAssessmentAdapterRegistry());
}
