// Shared parts for Japanese castles, temples and shrines: hip / irimoya roofs with upturned eaves,
// chidori-hafu (triangular dormer gables), kara-hafu (cusped gables), shachihoko ridge ornaments, ishigaki walls.
import * as THREE from 'three';
import { asianRoof, rectRoofRings, tube, loft, rectPoly, scalePoly } from './geo.js';

// Hip roof over a w x d storey whose wall top is at y. Returns ridge info.
export function hipRoof(b, { w, d, y, h, over = 1.6, up = 1.1, out = 0.5, pow = 1.9, ridgeFrac = null, mats, thick = 0.45, gableEnds = true, ridgeH = 0.7, sub = 12 }) {
  const W = w + over * 2, D = d + over * 2; const long = W >= D;
  const ridgeLen = ridgeFrac != null ? (long ? W : D) * ridgeFrac : Math.max(0.6, Math.abs(W - D) + Math.min(W, D) * 0.25);
  const { eave, ridge } = rectRoofRings(W, D, { ridgeLen, ridgeW: 0.25 });
  const r = asianRoof({ eave, ridge, y0: y, h, pow, up, out, sub, tSteps: 12, thick });
  b.add(mats.roof, r.top, { uv: 'keep' }); b.add(mats.under, r.under, { uv: 'keep' }); b.add(mats.fascia, r.fascia, { uv: 'keep' });
  for (const hp of r.hips) b.add(mats.ridge, tube(hp, 0.2 + thick * 0.2, 18, 6));
  const top = y + h;
  // main ridge (munagi) as a box with rounded cap
  const rg = new THREE.BoxGeometry(long ? ridgeLen + 0.4 : 0.7, ridgeH, long ? 0.7 : ridgeLen + 0.4); rg.translate(0, top + ridgeH / 2 - 0.1, 0); b.add(mats.ridge, rg);
  // irimoya gable triangles on the short ends (upper part of the hip)
  if (gableEnds) {
    const gw = Math.min(W, D) * 0.42, gh = h * 0.5;
    for (const s of [-1, 1]) {
      const g = triPrism(gw, gh, 0.4); g.rotateY(long ? Math.PI / 2 : 0);
      const off = ridgeLen / 2 + 0.05;
      g.translate(long ? s * off : 0, top - gh, long ? 0 : s * off); b.add(mats.gable || mats.wall, g);
    }
  }
  return { top, ridgeLen, long, W, D };
}
// Triangular prism (gable face) centred on x, base at y=0, thickness along z.
export function triPrism(w, h, depth) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return g;
}
// Chidori-hafu: triangular dormer facing +z after rotY; (x,z) = gable face position, y = gable base.
export function chidori(b, { x, z, y, rotY = 0, w, h, depth = 4, mats, over = 0.8 }) {
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  const face = triPrism(w, h, depth); face.translate(0, y, -depth / 2); b.add(mats.gable || mats.wall, face, { matrix: m });
  const slope = Math.atan2(h, w / 2); const L = Math.hypot(w / 2, h) + over;
  for (const s of [-1, 1]) {
    const slab = new THREE.BoxGeometry(L, 0.35, depth + over); slab.translate(-s * L / 2, 0, 0); slab.rotateZ(s * slope);
    slab.translate(0, y + h + 0.25, -depth / 2 + over / 2); b.add(mats.roof, slab, { matrix: m });
    const board = new THREE.BoxGeometry(L, 0.55, 0.25); board.translate(-s * L / 2, 0, 0); board.rotateZ(s * slope); board.translate(0, y + h, over); b.add(mats.fascia, board, { matrix: m });
  }
  // gegyo (pendant board) at apex
  b.add(mats.ornament || mats.fascia, new THREE.BoxGeometry(0.9, 0.9, 0.15).translate(0, y + h - 0.6, over + 0.15), { matrix: m });
}
// Kara-hafu: cusped (bell-shaped) gable facing +z after rotY.
export function karahafu(b, { x, z, y, rotY = 0, w, h, depth = 3, mats }) {
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  const pts = []; const N = 24;
  for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1; const yy = h * (Math.pow(Math.cos(t * Math.PI / 2), 1.2) * 0.9 + 0.1 * (1 - Math.abs(t)) ) - 0.25 * h * Math.pow(Math.abs(t), 6) * -1; pts.push(new THREE.Vector2(t * w / 2, Math.max(0, yy))); }
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); pts.forEach(p => s.lineTo(p.x, p.y)); s.lineTo(w / 2, 0);
  const wall = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }); wall.translate(0, y, -depth); b.add(mats.gable || mats.wall, wall, { matrix: m });
  // roof band following the curve
  const band = new THREE.Shape(); band.moveTo(pts[0].x - 0.6, pts[0].y + 0.2); pts.forEach(p => band.lineTo(p.x * 1.05, p.y + 0.45)); [...pts].reverse().forEach(p => band.lineTo(p.x * 1.05, p.y + 0.05)); 
  const bg = new THREE.ExtrudeGeometry(band, { depth: depth + 1, bevelEnabled: false }); bg.translate(0, y, -depth + 0.1); b.add(mats.roof, bg, { matrix: m });
}
// Golden shachihoko (tiger-headed carp) ornament: crude sculpt with an arched tail.
export function shachi(b, mat, x, y, z, s = 1, rotY = 0) {
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
  const body = new THREE.SphereGeometry(0.5 * s, 12, 10); body.scale(0.8, 1.3, 1.1); body.translate(0, 0.6 * s, 0); b.add(mat, body, { matrix: m });
  const tail = tube([[0, 1.0 * s, 0], [0, 1.6 * s, -0.25 * s], [0, 1.9 * s, -0.1 * s], [0, 2.0 * s, 0.25 * s]], 0.18 * s, 12, 6); b.add(mat, tail, { matrix: m });
  const fin = new THREE.ConeGeometry(0.35 * s, 0.5 * s, 4); fin.rotateX(Math.PI / 2); fin.translate(0, 2.05 * s, 0.4 * s); b.add(mat, fin, { matrix: m });
}
// Ishigaki (battered stone base): concave "fan slope" from footprint w0 x d0 at y0 to w1 x d1 at y1.
export function ishigaki(b, mat, { w0, d0, w1, d1, y0 = 0, y1, cx = 0, cz = 0, steps = 10 }) {
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; const k = 1 - Math.pow(1 - t, 0.55) ; // steepening toward the top (sori)
    const w = w0 + (w1 - w0) * k, d = d0 + (d1 - d0) * k;
    rings.push({ y: y0 + (y1 - y0) * t, poly: rectPoly(w, d).map(([x, z]) => [x + cx, z + cz]) });
  }
  b.add(mat, loft(rings, { caps: 'top' }), { uv: 'keep' });
}
// One castle storey: walls (w x d x h) with optional window bands on each face.
export function storey(b, { w, d, y, h, mats, winRows = 1, winMat }) {
  b.box(mats.wall, w, h, d, 0, y, 0);
  if (winMat) {
    for (const [len, axis] of [[w, 'z'], [d, 'x']]) for (const s of [-1, 1]) {
      const n = Math.max(2, Math.floor(len / 3.2));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n * len - len / 2;
        const ww = 1.4, wh = Math.min(1.5, h * 0.32);
        const g = new THREE.BoxGeometry(axis === 'z' ? ww : 0.12, wh, axis === 'z' ? 0.12 : ww);
        g.translate(axis === 'z' ? t : s * (w / 2 + 0.03), y + h * 0.5, axis === 'z' ? s * (d / 2 + 0.03) : t);
        b.add(winMat, g);
      }
    }
  }
}
