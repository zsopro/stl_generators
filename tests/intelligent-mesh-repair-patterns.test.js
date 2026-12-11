import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMeshPatterns } from "../js/intelligentMeshRepair/meshPatternAnalyzer.js";
import {
  createDefaultMeshPatternRegistry,
  matchMeshPatterns,
  MeshPatternRegistry
} from "../js/intelligentMeshRepair/meshPatternMatcher.js";

function squareMesh() {
  return {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    vertexCount: 4, triangleCount: 2
  };
}

function addLargeClosedComponent(mesh) {
  const positions = [...mesh.positions,
    1000, 0, 0, 1100, 0, 0, 1000, 100, 0, 1000, 0, 100];
  const indices = [...mesh.indices, 4, 6, 5, 4, 5, 7, 5, 6, 7, 6, 4, 7];
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3
  };
}

function rotateScale(mesh, scale = 17) {
  const positions = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const [x, y, z] = [mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]];
    // Rotation around Y followed by Z, then uniform scale and translation.
    const rx = z;
    const ry = x;
    const rz = -y;
    positions.push((rx * 0.6 - ry * 0.8) * scale + 35,
      (rx * 0.8 + ry * 0.6) * scale - 12,
      rz * scale + 8);
  }
  return { ...mesh, positions: new Float32Array(positions) };
}

test("analyzer describes a simple boundary loop with geometric statistics", () => {
  const mesh = squareMesh();
  const result = analyzeMeshPatterns(mesh);
  assert.equal(result.schemaVersion, "imr-mesh-pattern-analysis-v1");
  assert.equal(result.statistics.boundaryLoopCount, 1);
  assert.equal(result.statistics.boundaryEdgeCount, 4);
  const loop = result.regions.find(region => region.family === "boundary_loop");
  assert.ok(loop);
  assert.equal(loop.vertexCount, 4);
  assert.equal(loop.edgeCount, 4);
  assert.ok(Math.abs(loop.perimeter - 4) < 1e-6);
  assert.ok(Math.abs(loop.area - 1) < 1e-6);
  assert.ok(loop.normalizedPlanarityRms < 1e-8);
  assert.ok(Number.isFinite(loop.meanNormalizedCurvature));
});

test("normalized boundary descriptors remain stable under uniform scale, rotation and translation", () => {
  const baseline = analyzeMeshPatterns(squareMesh()).regions.find(region => region.family === "boundary_loop");
  const transformed = analyzeMeshPatterns(rotateScale(squareMesh())).regions.find(region => region.family === "boundary_loop");
  assert.ok(Math.abs(baseline.normalizedPerimeter - transformed.normalizedPerimeter) < 1e-6);
  assert.ok(Math.abs(baseline.normalizedArea - transformed.normalizedArea) < 1e-6);
  assert.ok(Math.abs(baseline.normalizedPlanarityRms - transformed.normalizedPlanarityRms) < 1e-6);
  assert.ok(Math.abs(baseline.normalizedShapeRatio - transformed.normalizedShapeRatio) < 1e-5);
});

test("analyzer identifies non-manifold edges, winding conflicts, duplicate and degenerate faces", () => {
  const mesh = {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 2, 0, 0, 3, 0, 0, 2, 1, 0]),
    indices: new Uint32Array([0, 1, 2, 0, 1, 3, 0, 1, 4, 2, 1, 0, 0, 0, 1, 5, 6, 7, 5, 6, 4]),
    vertexCount: 8, triangleCount: 7
  };
  const result = analyzeMeshPatterns(mesh);
  assert.ok(result.statistics.nonManifoldEdgeCount >= 1);
  assert.ok(result.statistics.windingConflictCount >= 1);
  assert.ok(result.statistics.duplicateFaceGroupCount >= 1);
  assert.ok(result.statistics.degenerateFaceCount >= 1);
  assert.ok(result.regions.some(region => region.family === "non_manifold_edge"));
  assert.ok(result.regions.some(region => region.family === "winding_conflict"));
});

test("component and unused-vertex descriptors are retained", () => {
  const mesh = addLargeClosedComponent(squareMesh());
  const extended = {
    ...mesh,
    positions: new Float32Array([...mesh.positions, 2000, 2000, 2000]),
    vertexCount: mesh.vertexCount + 1
  };
  const result = analyzeMeshPatterns(extended);
  assert.equal(result.statistics.connectedComponentCount, 2);
  assert.equal(result.statistics.unusedVertexCount, 1);
  assert.ok(result.regions.some(region => region.family === "disconnected_components"));
  assert.ok(result.regions.some(region => region.family === "unused_vertex"));
});

test("default matcher proposes deterministic pattern families without claiming repair success", () => {
  const analysis = analyzeMeshPatterns(addLargeClosedComponent(squareMesh()));
  const matches = matchMeshPatterns(analysis);
  const planar = matches.matches.find(item => item.patternId === "boundary.loop.planar.small");
  assert.ok(planar);
  assert.equal(planar.scoreMeaning, "rule-match-strength-not-probability");
  assert.ok(planar.suggestedStrategyIds.includes("boundary.planar_cap"));
  assert.equal(matches.deterministic, true);
  assert.ok(matches.matches.some(item => item.patternId === "topology.disconnected-components"));
});

test("registry rejects duplicate identifiers and matcher rejects invalid scores", () => {
  const registry = new MeshPatternRegistry();
  registry.register({ id: "custom.rule", family: "boundary_loop", match: () => ({ score: 0.5 }) });
  assert.throws(() => registry.register({ id: "custom.rule", family: "boundary_loop", match: () => null }), /already registered/);
  const bad = new MeshPatternRegistry();
  bad.register({ id: "custom.invalid", family: "boundary_loop", match: () => ({ score: 2 }) });
  const analysis = analyzeMeshPatterns(squareMesh());
  assert.throws(() => matchMeshPatterns(analysis, bad), /invalid score/);
  assert.ok(createDefaultMeshPatternRegistry().size >= 8);
});

test("pattern analysis rejects malformed or oversized meshes and does not mutate input", () => {
  const mesh = squareMesh();
  const before = Array.from(mesh.positions);
  analyzeMeshPatterns(mesh);
  assert.deepEqual(Array.from(mesh.positions), before);
  assert.throws(() => analyzeMeshPatterns({ ...mesh, triangleCount: 1 }), /counts do not match/);
  assert.throws(() => analyzeMeshPatterns(mesh, { limits: { maxTriangles: 1 } }), /size limit/);
});
