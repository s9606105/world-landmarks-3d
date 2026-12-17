// Classical architecture parts: orders (Doric / Ionic / Corinthian / Tuscan), colonnades, pediments, entablatures, coffered domes.
import * as THREE from 'three';
import { flutedColumn, lathe, merge, normalizeAttrs } from './geo.js';

// One column, base at y=0, total height h (incl. base & capital). r = lower shaft radius.
export function column({ r = 0.5, h = 10, order = 'corinthian', flutes = null, seg = 40 }) {
  const parts = [];
  const baseH = order === 'doric' ? 0 : r * 0.55; const capH = order === 'doric' ? r * 0.9 : order === 'ionic' ? r * 0.75 : order === 'tuscan' ? r * 0.7 : r * 2.3;
  const shaftH = h - baseH - capH;
  if (baseH) parts.push(lathe([[r * 1.45, 0], [r * 1.45, baseH * 0.3], [r * 1.25, baseH * 0.45], [r * 1.3, baseH * 0.7], [r * 1.08, baseH * 0.85], [r * 1.02, baseH]], seg));
  const sh = flutedColumn(r, r * 0.83, shaftH, flutes ?? (order === 'doric' ? 20 : order === 'tuscan' ? 0 : 24), seg, order === 'doric' ? 0.05 : 0.07); sh.translate(0, baseH, 0); parts.push(sh);
  const y = baseH + shaftH; const rt = r * 0.83;
  if (order === 'doric' || order === 'tuscan') {
    parts.push(lathe([[rt, y], [rt * 1.05, y + capH * 0.15], [rt * 1.35, y + capH * 0.5], [rt * 1.4, y + capH * 0.55]], seg));
    const ab = new THREE.BoxGeometry(rt * 2.9, capH * 0.45, rt * 2.9); ab.translate(0, y + capH * 0.775, 0); parts.push(ab);
  } else if (order === 'ionic') {
    parts.push(lathe([[rt, y], [rt * 1.12, y + capH * 0.35], [rt * 1.1, y + capH * 0.5]], seg));
    const ab = new THREE.BoxGeometry(rt * 2.6, capH * 0.25, rt * 2.2); ab.translate(0, y + capH * 0.85, 0); parts.push(ab);
    for (const s of [-1, 1]) { const v = new THREE.CylinderGeometry(capH * 0.42, capH * 0.42, rt * 2.1, 16); v.rotateX(Math.PI / 2); v.translate(s * rt * 1.15, y + capH * 0.55, 0); parts.push(v); }
  } else {
    // Corinthian: acanthus bell (two rows of leaves suggested by lobes) + concave abacus
    const bell = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bell.push([rt * (1 + 0.55 * Math.pow(t, 1.6)), y + capH * 0.85 * t]); }
    const bg = lathe(bell, seg); const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), yy = (p.getY(i) - y) / capH; const a = Math.atan2(z, x); const lobe = 1 + 0.1 * Math.max(0, Math.cos(a * 8 + (yy > 0.4 ? Math.PI / 8 : 0))) * Math.sin(Math.min(1, yy * 2.4) * Math.PI); p.setX(i, x * lobe); p.setZ(i, z * lobe); }
    bg.computeVertexNormals(); parts.push(bg);
    const ab = new THREE.BoxGeometry(rt * 3.3, capH * 0.15, rt * 3.3); ab.translate(0, y + capH * 0.925, 0); parts.push(ab);
    for (let k = 0; k < 4; k++) { const v = new THREE.SphereGeometry(rt * 0.28, 8, 6); const a = k * Math.PI / 2 + Math.PI / 4; v.translate(Math.cos(a) * rt * 1.55, y + capH * 0.78, Math.sin(a) * rt * 1.55); parts.push(v); }
  }
  return merge(parts);
}
// Instanced row(s) of columns at [x,y,z] points.
export function colonnade(b, mat, geom, pts) {
  const ms = pts.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(x, y, z));
  b.inst(mat, geom, ms);
}
// Points along a rectangle perimeter (peristyle): nx columns on the long side, nz on the short side (corners shared).
export function peristyle(w, d, nx, nz, y = 0) {
  const pts = [];
  for (let i = 0; i < nx; i++) { const x = -w / 2 + i * w / (nx - 1); pts.push([x, y, -d / 2], [x, y, d / 2]); }
  for (let j = 1; j < nz - 1; j++) { const z = -d / 2 + j * d / (nz - 1); pts.push([-w / 2, y, z], [w / 2, y, z]); }
  return pts;
}
export const ringPts = (n, r, y = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
// Triangular pediment facing +z (front face at z = depth/2), base width w at y, apex height h, with raking cornice.
export function pediment(b, mat, { w, h, depth = 1.5, x = 0, y = 0, z = 0, rotY = 0, cornice = 0.5 }) {
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const tri = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); tri.translate(0, 0, -depth / 2); b.add(mat, tri, { matrix: m });
  const L = Math.hypot(w / 2, h) + cornice; const ang = Math.atan2(h, w / 2);
  for (const sg of [-1, 1]) { const c = new THREE.BoxGeometry(L, cornice, depth + cornice); c.translate(-sg * L / 2, cornice / 2, 0); c.rotateZ(sg * ang); c.translate(sg * w / 2 + 0, 0, 0); c.translate(-sg * 0, 0, 0); 
    const c2 = new THREE.BoxGeometry(L, cornice, depth + cornice * 1.5); c2.translate(sg * -L / 2, 0, 0); c2.rotateZ(-sg * ang); c2.translate(sg * (w / 2 + cornice * 0.3), cornice * 0.4, 0.05); b.add(mat, c2, { matrix: m }); }
  const base = new THREE.BoxGeometry(w + cornice * 2, cornice, depth + cornice * 1.5); base.translate(0, -cornice / 2, 0.05); b.add(mat, base, { matrix: m });
}
// Entablature (architrave/frieze/cornice) as a ring around a rectangle w x d at height y.
export function entablature(b, mat, { w, d, y, h = 2, over = 0.4, x = 0, z = 0 }) {
  b.box(mat, w + 0.2, h * 0.38, d + 0.2, x, y, z);
  b.box(mat, w + 0.1, h * 0.37, d + 0.1, x, y + h * 0.38, z);
  b.box(mat, w + over * 2, h * 0.25, d + over * 2, x, y + h * 0.75, z);
}
