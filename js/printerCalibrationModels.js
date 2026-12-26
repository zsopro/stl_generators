/**
 * Parametric printer-calibration coupon geometry.
 * Outputs millimetre-space triangle meshes; no slicer or printer settings are changed.
 * The caller remains responsible for slicing and recording measured results.
 */
const finitePositive = (value, name) => {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a finite positive number.`);
  return value;
};
function appendBox(out, x0, y0, z0, x1, y1, z1) {
  const base = out.positions.length / 3;
  out.positions.push(
    x0,y0,z0, x1,y0,z0, x1,y1,z0, x0,y1,z0,
    x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1
  );
  // Separate faces intentionally retain hard edges and printable closed volume.
  const faces = [
    [0,2,1,0,3,2],[4,5,6,4,6,7],[0,1,5,0,5,4],
    [1,2,6,1,6,5],[2,3,7,2,7,6],[3,0,4,3,4,7]
  ];
  for (const face of faces) for (const index of face) out.indices.push(base + index);
}
function finish(type, out, parameters) {
  return Object.freeze({
    type, unit: "mm",
    positions: Float32Array.from(out.positions),
    indices: Uint32Array.from(out.indices),
    parameters: Object.freeze({ ...parameters }),
    metadata: Object.freeze({ generator: "printer-calibration-v1", closedPrimitiveAssembly: true })
  });
}
export function createDimensionalCube({ size = 20, wall = 1.2, height = 20 } = {}) {
  finitePositive(size, "size"); finitePositive(wall, "wall"); finitePositive(height, "height");
  if (wall * 2 >= size) throw new RangeError("wall must be less than half of size.");
  const out = { positions: [], indices: [] };
  appendBox(out, 0, 0, 0, size, size, wall);
  appendBox(out, 0, 0, height-wall, size, size, height);
  appendBox(out, 0, 0, wall, wall, size, height-wall);
  appendBox(out, size-wall, 0, wall, size, size, height-wall);
  appendBox(out, wall, 0, wall, size-wall, wall, height-wall);
  appendBox(out, wall, size-wall, wall, size-wall, size, height-wall);
  return finish("dimensional-cube", out, { size, wall, height });
}
export function createTemperatureTower({ base = 18, step = 5, levels = 6, section = 18, heightPerLevel = 8, wall = 1.2 } = {}) {
  finitePositive(base, "base"); finitePositive(step, "step"); finitePositive(section, "section");
  finitePositive(heightPerLevel, "heightPerLevel"); finitePositive(wall, "wall");
  if (!Number.isInteger(levels) || levels < 2 || levels > 20) throw new RangeError("levels must be an integer from 2 to 20.");
  if (wall * 2 >= section) throw new RangeError("wall must be less than half of section.");
  const out = { positions: [], indices: [] };
  const totalHeight = levels * heightPerLevel;
  appendBox(out, 0, 0, 0, section, section, wall);
  for (let level = 0; level < levels; level++) {
    const z0 = wall + level * heightPerLevel, z1 = Math.min(totalHeight, z0 + heightPerLevel);
    appendBox(out, 0, 0, z0, wall, section, z1);
    appendBox(out, section-wall, 0, z0, section, section, z1);
    appendBox(out, wall, 0, z0, section-wall, wall, z1);
    appendBox(out, wall, section-wall, z0, section-wall, section, z1);
    // A solid, clearly separated label tab encodes the requested test step geometrically.
    const tabWidth = Math.min(section * .35, 5);
    appendBox(out, (section-tabWidth)/2, -Math.min(wall*2, 2), z0, (section+tabWidth)/2, 0, z0 + Math.min(wall, heightPerLevel/4));
  }
  return finish("temperature-tower", out, { base, step, levels, section, heightPerLevel, wall, totalHeight });
}
export function createRetractionTower({ section = 20, height = 40, wall = 1.2, levels = 4 } = {}) {
  finitePositive(section, "section"); finitePositive(height, "height"); finitePositive(wall, "wall");
  if (!Number.isInteger(levels) || levels < 2 || levels > 12) throw new RangeError("levels must be an integer from 2 to 12.");
  if (wall * 2 >= section) throw new RangeError("wall must be less than half of section.");
  const out = { positions: [], indices: [] }, levelHeight = height / levels;
  for (let level = 0; level < levels; level++) {
    const z0 = level * levelHeight, z1 = (level + 1) * levelHeight;
    appendBox(out, 0, 0, z0, wall, section, z1);
    appendBox(out, section-wall, 0, z0, section, section, z1);
    appendBox(out, wall, 0, z0, section-wall, wall, z1);
    appendBox(out, wall, section-wall, z0, section-wall, section, z1);
    // Each level has a distinct front marker so a printed sample can be measured by band.
    appendBox(out, section*.35, -wall, z0, section*.65, 0, z0 + Math.min(wall, levelHeight/3));
  }
  return finish("retraction-tower", out, { section, height, wall, levels, levelHeight });
}
export function createFlowWall({ length = 60, height = 20, thickness = 1.2, base = 2 } = {}) {
  finitePositive(length, "length"); finitePositive(height, "height");
  finitePositive(thickness, "thickness"); finitePositive(base, "base");
  const out = { positions: [], indices: [] };
  appendBox(out, 0, 0, 0, length, base, base);
  appendBox(out, 0, 0, base, length, thickness, base + height);
  return finish("flow-wall", out, { length, height, thickness, base });
}
export function createBridgingTest({ span = 20, width = 8, thickness = 1.2, supportHeight = 8 } = {}) {
  finitePositive(span, "span"); finitePositive(width, "width");
  finitePositive(thickness, "thickness"); finitePositive(supportHeight, "supportHeight");
  const out = { positions: [], indices: [] }, support = Math.max(thickness*2, 2);
  appendBox(out, 0, 0, 0, support, width, supportHeight);
  appendBox(out, span+support, 0, 0, span+support*2, width, supportHeight);
  appendBox(out, support, 0, supportHeight, span+support, width, supportHeight+thickness);
  return finish("bridging-test", out, { span, width, thickness, supportHeight });
}
