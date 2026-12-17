// Romanesque arcade helpers (Pisa): engaged/free-standing column rings with arches.
import * as THREE from 'three';
import { archRing } from './geo.js';
// Ring of n columns at radius r from y to y+h, arches springing at the top, all added to builder b.
export function arcadeRing(b, colMat, archMat, { n, r, y, h, colR = 0.22, archDepth = 0.5, seg = 10, cx = 0, cz = 0 }) {
  const col = new THREE.CylinderGeometry(colR * 0.9, colR, h, 10);
  const ms = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ms.push(new THREE.Matrix4().makeTranslation(cx + Math.cos(a) * r, y + h / 2, cz + Math.sin(a) * r)); }
  b.inst(colMat, col, ms);
  const span = 2 * r * Math.sin(Math.PI / n); const rr = span / 2;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2; const ar = archRing(rr - colR * 0.9, rr + colR * 0.6, archDepth, seg);
    ar.rotateY(-a + Math.PI / 2); ar.translate(cx + Math.cos(a) * r * Math.cos(Math.PI / n), y + h, cz + Math.sin(a) * r * Math.cos(Math.PI / n)); b.add(archMat, ar);
  }
}
