/**
 * Közös 4×4-es, oszlopfolytonos (Three.js / Generic Asset) mátrixműveletek hálókhoz.
 * A 3MF 12 elemű mátrixa más elrendezésű, azt a meshImport.js kezeli.
 */
export const IDENTITY_MATRIX4 = Object.freeze([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);

export function transformPoint(p, m) {
  if (!m) return p;
  const [x, y, z] = p;
  return [
    m[0]*x + m[4]*y + m[8]*z + m[12],
    m[1]*x + m[5]*y + m[9]*z + m[13],
    m[2]*x + m[6]*y + m[10]*z + m[14]
  ];
}

/** Egy Generic Asset mesh adott csúcsa, a mesh saját transzformációjával. */
export function meshPoint(mesh, index) {
  const i = index * 3, p = mesh.positions;
  return transformPoint([p[i], p[i+1], p[i+2]], mesh.transform);
}

/** a · b: előbb b, utána a hat a pontra. */
export function multiplyMatrix4(a, b) {
  const out = new Array(16).fill(0);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 4; k++) out[col*4 + row] += a[k*4 + row] * b[col*4 + k];
  }
  return out;
}

export function matrixDeterminant3(m) {
  return m[0]*(m[5]*m[10] - m[9]*m[6]) - m[4]*(m[1]*m[10] - m[9]*m[2]) + m[8]*(m[1]*m[6] - m[5]*m[2]);
}

/** Eltolás · Rz · Ry · Rx · skála; a szögek radiánban értendők. */
export function composeMatrix4({ translation = [0,0,0], rotation = [0,0,0], scale = [1,1,1] } = {}) {
  const [cx, cy, cz] = rotation.map(Math.cos), [sx, sy, sz] = rotation.map(Math.sin);
  return [
    cz*cy*scale[0], sz*cy*scale[0], -sy*scale[0], 0,
    (cz*sy*sx - sz*cx)*scale[1], (sz*sy*sx + cz*cx)*scale[1], cy*sx*scale[1], 0,
    (cz*sy*cx + sz*sx)*scale[2], (sz*sy*cx - cz*sx)*scale[2], cy*cx*scale[2], 0,
    translation[0], translation[1], translation[2], 1
  ];
}
