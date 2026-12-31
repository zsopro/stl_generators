/**
 * Runs the Mesh Repair quality assessment off the main thread. The result is
 * identical to assessMeshRepairRun(); on a browser without workers, or when the
 * worker cannot start, the same assessment runs on the main thread instead.
 */
import { runWorkerTask } from "../../js/workerTask.js";
import { assessMeshRepairRun } from "../adapters/meshRepairAssessmentAdapter.js";

/** Only the fields the QAE adapters read, so large meshes stay cheap to copy. */
function assessmentPayloadMesh(mesh) {
  if (!mesh) return mesh;
  const { positions, indices, vertexCount, triangleCount, unit, format, sourceName } = mesh;
  return { positions, indices, vertexCount, triangleCount, unit, format, sourceName };
}

export function assessMeshRepairRunInWorker({ sourceMesh, candidateMesh, options = {} } = {}, { onProgress, signal } = {}) {
  return runWorkerTask({
    taskName: "qae-mesh-repair",
    createWorker: () => new Worker(new URL("./meshRepairAssessmentWorker.js", import.meta.url), { type: "module" }),
    payload: { sourceMesh: assessmentPayloadMesh(sourceMesh), candidateMesh: assessmentPayloadMesh(candidateMesh), options },
    fallback: () => assessMeshRepairRun({ sourceMesh, candidateMesh, options }),
    onProgress, signal,
    errorMessage: "A háttérszálas minőségértékelés sikertelen."
  });
}
