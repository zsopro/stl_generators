import { parse as parseOpenType } from "https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js";
import { ShapePath } from "three";

const fontPromises = new Map();

async function loadOpenTypeFont(definition) {
  if (!fontPromises.has(definition.id)) {
    const promise = fetch(definition.file).then(response => {
      if (!response.ok) throw new Error("A betűfájl nem tölthető le: " + definition.label);
      return response.arrayBuffer();
    }).then(buffer => parseOpenType(buffer));
    fontPromises.set(definition.id, promise);
    promise.catch(() => fontPromises.delete(definition.id));
  }
  return fontPromises.get(definition.id);
}

export async function createOpenTypeTextShapes(definition, text, options = {}) {
  const font = await loadOpenTypeFont(definition);
  const size = Number(options.size) || 7;
  const path = font.getPath(text, 0, 0, size);
  const shapePath = new ShapePath();
  for (const command of path.commands) {
    switch (command.type) {
      case "M": shapePath.moveTo(command.x, -command.y); break;
      case "L": shapePath.lineTo(command.x, -command.y); break;
      case "Q": shapePath.quadraticCurveTo(command.x1, -command.y1, command.x, -command.y); break;
      case "C": shapePath.bezierCurveTo(command.x1, -command.y1, command.x2, -command.y2, command.x, -command.y); break;
      case "Z": shapePath.currentPath?.closePath(); break;
    }
  }
  // OpenType.js emits SVG-style coordinates (Y grows downward). Convert to Three.js Y-up.
  // Font formats do not all use the same outer-contour winding. Detect the first contour's
  // orientation instead of assuming one convention, so counters (A, B, O, P, etc.) stay holes.
  const firstContour = shapePath.subPaths[0]?.getPoints(16) || [];
  let signedArea = 0;
  for (let i = 0; i < firstContour.length; i++) {
    const a = firstContour[i];
    const b = firstContour[(i + 1) % firstContour.length];
    signedArea += a.x * b.y - b.x * a.y;
  }
  const outerIsCCW = signedArea > 0;
  const shapes = shapePath.toShapes(outerIsCCW);
  if (!shapes.length) throw new Error("A kiválasztott betűtípus nem tartalmaz használható körvonalat.");
  return shapes;
}

export async function createOpenTypeTextGeometry(THREE, definition, text, options = {}) {
  const shapes = await createOpenTypeTextShapes(definition, text, options);
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: Number(options.depth) || 1,
    bevelEnabled: Boolean(options.bevelEnabled),
    bevelThickness: 0.08,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 8
  });
  geometry.computeVertexNormals();
  return geometry;
}
