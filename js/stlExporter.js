/**
 * js/stlExporter.js
 * Bináris STL export a felépített sima 3D modellhálóból.
 */

import { buildStudioMesh } from "./studioCore.js";

export function exportSolidModelToBinarySTL(modelData, filename = "model.stl", { download = true, mesh = null } = {}) {
  if (!modelData) return;

  const { positions, indices } = mesh || buildStudioMesh(modelData);
  if (!indices || indices.length % 3 !== 0) throw new Error("Az STL export háromszögindexei hibásak.");
  const triangleCount = indices.length / 3;
  const buffer = new ArrayBuffer(84 + triangleCount * 50);
  const view = new DataView(buffer);
  view.setUint32(80, triangleCount, true);
  let offset = 84;
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
    if (![ia, ib, ic].every(v => Number.isInteger(v) && v >= 0 && v + 2 < positions.length)) {
      throw new Error("Az STL export érvénytelen csúcsindexet talált.");
    }
    const ax=positions[ia], ay=positions[ia+1], az=positions[ia+2];
    const ux=positions[ib]-ax, uy=positions[ib+1]-ay, uz=positions[ib+2]-az;
    const vx=positions[ic]-ax, vy=positions[ic+1]-ay, vz=positions[ic+2]-az;
    let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    const length=Math.hypot(nx,ny,nz);
    if (!Number.isFinite(length)) throw new Error("Nem véges felületi normál az STL exportban.");
    if (length > 0) { nx/=length; ny/=length; nz/=length; }
    const values=[nx,ny,nz,ax,ay,az,positions[ib],positions[ib+1],positions[ib+2],positions[ic],positions[ic+1],positions[ic+2]];
    for (const value of values) { if (!Number.isFinite(value)) throw new Error("Nem véges koordináta az STL exportban."); view.setFloat32(offset,value,true); offset+=4; }
    view.setUint16(offset,0,true); offset+=2;
  }

  const blob = new Blob([buffer], { type: "model/stl" });
  if (download) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { blob, filename };
}















/** OLD
 * js/stlExporter.js
 * Vízhatlan (manifold) bináris STL export a felépített 3D szilárdtestből
 * (felső + alsó felület + külső peremfalak), Dombor és Litofán módhoz egyaránt.
 */

/*export function exportSolidModelToBinarySTL(modelData, filename = "model.stl") {
  if (!modelData || !modelData.frontZ || !modelData.backZ || !modelData.mask) return;

  const { cols, rows, widthMm, heightMm, mask, frontZ, backZ } = modelData;
  const stepX = widthMm / Math.max(1, cols - 1);
  const stepY = heightMm / Math.max(1, rows - 1);
  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  const triangles = [];
  const pushTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    triangles.push({ n: [nx, ny, nz], a, b, c });
  };

  const isIn = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;
  const topPt = (r, c) => [-halfW + c * stepX, -halfH + r * stepY, frontZ[r * cols + c]];
  const botPt = (r, c) => [-halfW + c * stepX, -halfH + r * stepY, backZ[r * cols + c]];

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      if (!isIn(r, c) || !isIn(r, c + 1) || !isIn(r + 1, c) || !isIn(r + 1, c + 1)) {
        continue;
      }

      const t00 = topPt(r, c), t10 = topPt(r, c + 1), t01 = topPt(r + 1, c), t11 = topPt(r + 1, c + 1);
      pushTri(t00, t10, t11);
      pushTri(t00, t11, t01);

      const b00 = botPt(r, c), b10 = botPt(r, c + 1), b01 = botPt(r + 1, c), b11 = botPt(r + 1, c + 1);
      pushTri(b00, b11, b10);
      pushTri(b00, b01, b11);

      if (!isIn(r - 1, c) || !isIn(r - 1, c + 1)) {
        pushTri(b00, b10, t10);
        pushTri(b00, t10, t00);
      }
      if (!isIn(r + 2, c) || !isIn(r + 2, c + 1)) {
        pushTri(b11, b01, t01);
        pushTri(b11, t01, t11);
      }
      if (!isIn(r, c - 1) || !isIn(r + 1, c - 1)) {
        pushTri(b01, b00, t00);
        pushTri(b01, t00, t01);
      }
      if (!isIn(r, c + 2) || !isIn(r + 1, c + 2)) {
        pushTri(b10, b11, t11);
        pushTri(b10, t11, t10);
      }
    }
  }

  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);

  let offset = 84;
  for (const tri of triangles) {
    view.setFloat32(offset, tri.n[0], true);
    view.setFloat32(offset + 4, tri.n[1], true);
    view.setFloat32(offset + 8, tri.n[2], true);
    const pts = [tri.a, tri.b, tri.c];
    for (let i = 0; i < 3; i++) {
      const pOff = offset + 12 + i * 12;
      view.setFloat32(pOff, pts[i][0], true);
      view.setFloat32(pOff + 4, pts[i][1], true);
      view.setFloat32(pOff + 8, pts[i][2], true);
    }
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  const blob = new Blob([buffer], { type: "application/sla" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}*/
