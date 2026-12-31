import { handleWorkerTask } from "../../js/workerTask.js";
import { assessMeshRepairRun } from "../adapters/meshRepairAssessmentAdapter.js";

handleWorkerTask(({ sourceMesh, candidateMesh, options } = {}, { report }) => {
  report("Minőségértékelés", 10, "Háttérszálon fut");
  const assessment = assessMeshRepairRun({ sourceMesh, candidateMesh, options });
  report("Minőségértékelés kész", 100, "");
  return assessment;
});
