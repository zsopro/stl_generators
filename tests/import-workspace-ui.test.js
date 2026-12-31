import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("import workspace connects file-picker changes to loadFile", async () => {
  const source = await readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8");
  assert.match(source, /modelFileInput\.addEventListener\(["']change["']/);
  assert.match(source, /if\s*\(file\)\s*void\s+loadFile\(file,companions\)/);
});

test("mesh import navigation and page use the agreed Hungarian labels", async () => {
  const [directoryText, html] = await Promise.all([
    readFile(new URL("../data/toolDirectory.json", import.meta.url), "utf8"),
    readFile(new URL("../import.html", import.meta.url), "utf8")
  ]);
  const directory = JSON.parse(directoryText);
  const mesh = directory.categories.find(category => category.id === "mesh");
  assert.equal(mesh.items.find(item => item.id === "mesh-import").label, "Modell importálása és javítása");
  assert.equal(mesh.items.some(item => item.id === "mesh-repair"), false, "the duplicate repair entry must stay removed");
  assert.match(html, /<title>Modell importálása és javítása/);
  assert.match(html, /<h1>Modell importálása és javítása<\/h1>/);
});

test("viewer positions the model base on the XY work grid", async () => {
  const source = await readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8");
  assert.match(source, /modelObject\.position\.set\(-center\.x,-center\.y,-box\.min\.z\)/);
  assert.match(source, /controls\.target\.set\(0,0,targetZ\)/);
});


test("import workspace runs QAE automatically after a verified candidate is applied", async () => {
  const [source, html, css] = await Promise.all([
    readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8"),
    readFile(new URL("../import.html", import.meta.url), "utf8"),
    readFile(new URL("../css/importWorkspace.css", import.meta.url), "utf8")
  ]);
  // The assessment runs in a Web Worker, so the apply flow injects that assessor.
  assert.match(source, /applyCandidateWithAssessment\(\{session:repairSession,candidateId:candidate\.id,assess:assessMeshRepairRunInWorker\}\)/);
  assert.match(source, /renderMeshQualityDiagnosticPanel\(\$\("meshQualityAssessmentPanel"\),applied\.assessment\)/);
  assert.match(source, /assessmentError/);
  assert.match(html, /id="meshQualityAssessmentPanel"/);
  assert.match(css, /\.iw-qae-panel/);
  assert.doesNotMatch(source, /repaired=await repairSession\.applyCandidate\(candidate\.id\)/);
});

test("M05 strategy comparison is wired into the live repair candidate UI", async () => {
  const [source, html, css] = await Promise.all([
    readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8"),
    readFile(new URL("../import.html", import.meta.url), "utf8"),
    readFile(new URL("../css/importWorkspace.css", import.meta.url), "utf8")
  ]);
  assert.match(source, /compareRepairStrategies/);
  assert.match(source, /renderRepairStrategyAssessment\(\)/);
  assert.match(source, /candidate\.getVerification\(\)\?\.status/);
  assert.match(html, /id="repairStrategyAssessment"/);
  assert.match(css, /\.iw-strategy-assessment/);
});


test("initial mesh inspection renders detailed QAE baseline results without mutating the source", async () => {
  const source = await readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8");
  assert.match(source, /const baseline=await assessMeshRepairRunInWorker\(\{sourceMesh:imported\.mesh,candidateMesh:imported\.mesh/);
  assert.match(source, /A részletes QAE vizsgálat háttérszálon fut/);
  assert.match(source, /renderMeshQualityDiagnosticPanel\(qaePanel,baseline\)/);
  assert.match(source, /A részletes QAE vizsgálat nem fejeződött be/);
  assert.match(source, /qaePanel\.hidden=false/);
});
