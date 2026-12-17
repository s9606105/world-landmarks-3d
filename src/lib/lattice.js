// Steel lattice generators (instanced unit boxes): square towers with X / K bracing, and diagrid lofts.
import * as THREE from 'three';
import { beamMatrix, unitBox } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Material that glows at night (floodlit steel).
export function floodlit(mat, color, intensity = 0.6) { mat.emissive = new THREE.Color(color); mat.emissiveIntensity = 0; mat.userData.night = intensity; return mat; }

// Square lattice tower. levels: y values; half(y): half-width; matAt(y) → material; legW(y), braceW(y) in metres.
// panelsAt(y): subdivisions per face (adds secondary verticals + X bracing per sub-panel).
export function squareLattice(b, { levels, half, matAt, legW = () => 1, braceW = () => 0.4, panelsAt = () => 1, x0 = 0, z0 = 0, horizontals = true, rot = Math.PI / 4 * 0 }) {
  const buckets = new Map(); const put = (mat, m) => { if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(m); };
  const corners = (y) => { const h = half(y); return [V(x0 - h, y, z0 - h), V(x0 + h, y, z0 - h), V(x0 + h, y, z0 + h), V(x0 - h, y, z0 + h)]; };
  for (let k = 0; k < levels.length - 1; k++) {
    const ya = levels[k], yb = levels[k + 1]; const A = corners(ya), B = corners(yb); const mat = matAt((ya + yb) / 2);
    const lw = legW((ya + yb) / 2), bw = braceW((ya + yb) / 2), n = Math.max(1, panelsAt((ya + yb) / 2));
    for (let i = 0; i < 4; i++) {
      put(mat, beamMatrix(A[i], B[i], lw, lw));
      const a0 = A[i], a1 = A[(i + 1) % 4], b0 = B[i], b1 = B[(i + 1) % 4];
      for (let j = 0; j < n; j++) {
        const pa = a0.clone().lerp(a1, j / n), pa2 = a0.clone().lerp(a1, (j + 1) / n), pb = b0.clone().lerp(b1, j / n), pb2 = b0.clone().lerp(b1, (j + 1) / n);
        put(mat, beamMatrix(pa, pb2, bw, bw)); put(mat, beamMatrix(pa2, pb, bw, bw));
        if (j > 0) put(mat, beamMatrix(pa, pb, bw * 1.2, bw * 1.2));
      }
      if (horizontals) put(mat, beamMatrix(b0, b1, bw * 1.3, bw * 1.3));
    }
  }
  const unit = unitBox();
  for (const [mat, ms] of buckets) b.inst(mat, unit, ms);
}

// Diagrid on a lofted ring: ringAt(y) → array of N [x,z] points (same N for all levels).
export function diagrid(b, { levels, ringAt, mat, w = 0.8, verticalW = 1.6, every = 1, horizEvery = 2 }) {
  const ms = []; const rings = levels.map(y => ringAt(y).map(([x, z]) => V(x, y, z)));
  const N = rings[0].length;
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], B = rings[k + 1];
    for (let i = 0; i < N; i += every) {
      const i2 = (i + every) % N;
      if (verticalW) ms.push(beamMatrix(A[i], B[i], verticalW, verticalW));
      ms.push(beamMatrix(A[i], B[i2], w, w)); ms.push(beamMatrix(A[i2], B[i], w, w));
      if (k % horizEvery === 0) ms.push(beamMatrix(A[i], A[i2], w, w));
    }
  }
  b.inst(mat, unitBox(), ms);
}

// Generic 4-corner lattice column: cornersAt(y) → 4 Vector3-like [x,z] (counter-clockwise). Bracing on all 4 faces.
export function quadLattice(b, { levels, cornersAt, mat, legW = () => 1, braceW = () => 0.4, panelsAt = () => 1, horizontals = true }) {
  const ms = [];
  const pts = (y) => cornersAt(y).map(([x, z]) => V(x, y, z));
  for (let k = 0; k < levels.length - 1; k++) {
    const ya = levels[k], yb = levels[k + 1], ym = (ya + yb) / 2; const A = pts(ya), B = pts(yb);
    const lw = legW(ym), bw = braceW(ym);
    for (let i = 0; i < 4; i++) {
      ms.push(beamMatrix(A[i], B[i], lw, lw));
      const a0 = A[i], a1 = A[(i + 1) % 4], b0 = B[i], b1 = B[(i + 1) % 4];
      const n = Math.max(1, panelsAt(ym, a0.distanceTo(a1)));
      for (let j = 0; j < n; j++) {
        const pa = a0.clone().lerp(a1, j / n), pa2 = a0.clone().lerp(a1, (j + 1) / n), pb = b0.clone().lerp(b1, j / n), pb2 = b0.clone().lerp(b1, (j + 1) / n);
        ms.push(beamMatrix(pa, pb2, bw, bw), beamMatrix(pa2, pb, bw, bw));
        if (j > 0) ms.push(beamMatrix(pa, pb, bw * 1.2, bw * 1.2));
      }
      if (horizontals) ms.push(beamMatrix(b0, b1, bw * 1.3, bw * 1.3));
    }
  }
  b.inst(mat, unitBox(), ms);
}
