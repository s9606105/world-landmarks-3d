// Gothic helpers: lancet (pointed) panels, gable prisms, rose windows, flying buttresses.
import * as THREE from 'three';

// Flat lancet panel (pointed arch) of width w and total height h, in the XY plane facing +z, base at y=0.
export function lancet(w, h, seg = 10) {
  const s = new THREE.Shape(); const r = w * 0.9; const springY = h - Math.sqrt(r * r - (r - w / 2) ** 2);
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, springY);
  const cxL = w / 2 - r, cxR = -w / 2 + r;
  for (let i = 1; i <= seg; i++) { const t = i / seg; const a0 = 0, a1 = Math.acos((0 - cxL) / r); const a = a0 + (a1 - a0) * t; s.lineTo(cxL + Math.cos(a) * r, springY + Math.sin(a) * r); }
  for (let i = 1; i <= seg; i++) { const t = i / seg; const a1 = Math.PI - Math.acos((cxR - 0) / r); const a = a1 + (Math.PI - a1) * t; s.lineTo(cxR + Math.cos(a) * r, springY + Math.sin(a) * r); }
  return new THREE.ShapeGeometry(s, 2);
}
// Lancet placed on a wall: face normal = dir (+x,-x,+z,-z) at (x,y,z).
export function lancetAt(w, h, x, y, z, dir = '+z') {
  const g = lancet(w, h); const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[dir];
  g.rotateY(ry); g.translate(x, y, z); return g;
}
// Triangular gable prism: base width w (along z), height h, length L (along x), base at y, centred at (x,z).
export function gableX(L, w, h, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(Math.PI / 2); g.translate(x, y, z); return g;
}
// Rose window (glass disc + stone tracery) facing dir at centre (x,y,z), radius r.
export function rose(b, glassMat, stoneMat, { x, y, z, r, dir = '-x', spokes = 16 }) {
  const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[dir];
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  b.add(glassMat, new THREE.CircleGeometry(r, 48), { matrix: m });
  for (const rr of [r, r * 0.62, r * 0.28]) b.add(stoneMat, new THREE.TorusGeometry(rr, r * 0.035, 6, 48).translate(0, 0, 0.05), { matrix: m });
  for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; const sp = new THREE.BoxGeometry(r * 0.72, r * 0.035, r * 0.06); sp.translate(r * 0.64, 0, 0.05); sp.rotateZ(a); b.add(stoneMat, sp, { matrix: m }); }
  b.add(stoneMat, new THREE.TorusGeometry(r * 1.04, r * 0.07, 6, 48), { matrix: m });
}
// Flying buttress arc (tube) from point a (outer pier top) to point c (wall), sagging control point.
export function flyer(b, mat, a, c, rad = 0.4, lift = 0.15) {
  const mid = a.clone().lerp(c, 0.5); mid.y += a.distanceTo(c) * lift;
  b.add(mat, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, c), 10, rad, 5));
}
