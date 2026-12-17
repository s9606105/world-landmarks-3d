// Shared parts for Chinese / Korean timber architecture: round glazed roofs, marble terraces with balustrades,
// dougong bracket bands, rectangular halls with red columns and hip / hip-gable roofs.
import * as THREE from 'three';
import { asianRoof, regPoly, lathe } from './geo.js';
import { hipRoof } from './jp.js';
import * as M from './mat.js';

// Circular glazed roof (as on the Hall of Prayer). Concave profile from eave radius rE at y to top radius rT at y+h.
export function roundRoof(b, mats, { rE, rT, y, h, pow = 1.8, thick = 0.5, seg = 64 }) {
  const eave = regPoly(seg, rE), ridge = regPoly(seg, rT);
  const r = asianRoof({ eave, ridge, y0: y, h, pow, up: 0, out: 0, sub: 1, tSteps: 14, thick, cornerMask: new Array(seg).fill(0) });
  b.add(mats.roof, r.top, { uv: 'keep' }); b.add(mats.under, r.under, { uv: 'keep' }); b.add(mats.fascia, r.fascia, { uv: 'keep' });
  return r;
}
// Ring of bracket sets (dougong) under an eave: alternating stacked blocks.
export function dougongRing(b, mat, { r, y, n, h = 1.2, depth = 1.4 }) {
  const ms = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2; const c = Math.cos(a), s = Math.sin(a);
    for (let k = 0; k < 3; k++) {
      const w = 0.5 + k * 0.35, d = depth * (0.5 + k * 0.25);
      const m = new THREE.Matrix4().makeRotationY(-a + Math.PI / 2); m.setPosition(c * (r + k * 0.25), y + k * h / 3 + h / 6, s * (r + k * 0.25));
      m.multiply(new THREE.Matrix4().makeScale(w, h / 3 * 0.85, d)); ms.push(m);
    }
  }
  b.inst(mat, new THREE.BoxGeometry(1, 1, 1), ms);
}
// Round stepped marble terrace tier with balustrade at its rim.
export function roundTier(b, mats, { r, y, h, posts = 72 }) {
  b.add(mats.marble, lathe([[0, y], [r, y], [r + 0.15, y + 0.25], [r, y + 0.4], [r, y + h - 0.3], [r + 0.3, y + h - 0.15], [r + 0.3, y + h], [0, y + h]], 96));
  balustradeArc(b, mats.marble, { r: r - 0.1, y: y + h, n: posts });
}
export function balustradeArc(b, mat, { r, y, n, h = 1.05, a0 = 0, a1 = Math.PI * 2, gaps = [] }) {
  const ms = [], rail = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n; if (gaps.some(([g0, g1]) => angIn(a, g0, g1))) continue;
    const m = new THREE.Matrix4().makeRotationY(-a); m.setPosition(Math.cos(a) * r, y, Math.sin(a) * r); ms.push(m);
    const a2 = a0 + (a1 - a0) * (i + 1) / n; if (gaps.some(([g0, g1]) => angIn(a2, g0, g1))) continue;
    const L = 2 * r * Math.sin((a2 - a) / 2), am = (a + a2) / 2, rm = r * Math.cos((a2 - a) / 2);
    const g = new THREE.BoxGeometry(0.18, h * 0.62, L - 0.3); g.translate(0, h * 0.35, 0); g.rotateY(-am); g.translate(Math.cos(am) * rm, y, Math.sin(am) * rm); rail.push(g);
  }
  const post = new THREE.BoxGeometry(0.28, h, 0.28); post.translate(0, h / 2, 0);
  const cap = new THREE.SphereGeometry(0.17, 8, 6); cap.scale(1, 1.4, 1); cap.translate(0, h + 0.12, 0);
  b.inst(mat, post, ms); b.inst(mat, cap, ms);
  for (const g of rail) b.add(mat, g);
}
function angIn(a, g0, g1) { const t = (x) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); const A = t(a), G0 = t(g0), G1 = t(g1); return G0 <= G1 ? A >= G0 && A <= G1 : A >= G0 || A <= G1; }
// Straight balustrade from (x0,z0) to (x1,z1) at height y (or y0→y1 on a stair).
export function balustradeLine(b, mat, x0, z0, x1, z1, y0, y1 = y0, h = 1.05) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.9)); const ang = Math.atan2(x1 - x0, z1 - z0);
  const ms = [];
  for (let i = 0; i <= n; i++) { const t = i / n; const m = new THREE.Matrix4().makeRotationY(ang); m.setPosition(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t); ms.push(m); }
  const post = new THREE.BoxGeometry(0.28, h, 0.28); post.translate(0, h / 2, 0); b.inst(mat, post, ms);
  const slope = Math.atan2(y1 - y0, L);
  const rail = new THREE.BoxGeometry(0.18, h * 0.62, Math.hypot(L, y1 - y0)); rail.rotateX(-slope); rail.rotateY(ang); rail.translate((x0 + x1) / 2, (y0 + y1) / 2 + h * 0.35, (z0 + z1) / 2); b.add(mat, rail);
}
// Standard palette for imperial architecture.
export function palette({ tile = '#2d4f8e', ridge = 0x23375e, glaze = true } = {}) {
  return {
    roof: M.roof(tile, { pitch: 0.32, course: 0.3, glaze, var: 0.1 }),
    under: M.paint('#2f6d63'), fascia: M.paint('#2c5f7a'), ridge: M.plain(ridge, { roughness: 0.35 }),
    red: M.lacquer('#9a2a1e'), redDoor: M.lacquer('#8a2219'), gilt: M.gold('#d9ab45'),
    beam: M.paint('#2a6b72'), beamB: M.paint('#24508a'), marble: M.marble('#c9c4b8'), base: M.stone({ color: '#a39f96', seed: 9 }),
    wall: M.plaster('#8d2a20'),
  };
}
// Rectangular hall: platform, red columns, lattice walls, painted beam band, dougong, hip (or hip-gable) roof.
// Front faces -z (south). Returns roof top y.
export function hall(b, P, { w, d, x = 0, z = 0, y = 0, base = 1.5, colH = 6, bays = 7, roofH = null, gable = false, doubleEave = false, over = 2.2, up = 0.7, wallMat = null, rotY = 0 }) {
  const T = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  const add = (mat, g) => b.add(mat, g.applyMatrix4(T));
  const bx = (mat, W, H, D, px, py, pz) => { const g = new THREE.BoxGeometry(W, H, D); g.translate(px, py + H / 2, pz); add(mat, g); };
  bx(P.base, w + 4, base, d + 4, 0, y, 0);
  bx(P.marble, w + 4.3, 0.25, d + 4.3, 0, y + base - 0.25, 0);
  const y1 = y + base; const sx = w / bays;
  const col = new THREE.CylinderGeometry(0.32, 0.36, colH, 14); col.translate(0, y1 + colH / 2, 0);
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) add(P.red, col.clone().translate(-w / 2 + i * sx, 0, s * d / 2));
  const nz = Math.max(1, Math.round(d / sx)); for (let i = 1; i < nz; i++) for (const s of [-1, 1]) add(P.red, col.clone().translate(s * w / 2, 0, -d / 2 + i * d / nz));
  // inner walls (set back) with lattice doors
  bx(wallMat || P.redDoor, w - 0.6, colH, d - 2.4, 0, y1, 0);
  for (let i = 0; i < bays; i++) for (const s of [-1, 1]) { bx(P.gilt, sx * 0.72, 0.08, 0.06, -w / 2 + (i + 0.5) * sx, y1 + colH * 0.78, s * (d / 2 - 1.17)); bx(P.gilt, sx * 0.72, 0.08, 0.06, -w / 2 + (i + 0.5) * sx, y1 + colH * 0.25, s * (d / 2 - 1.17)); }
  // beam band + brackets
  bx(P.beam, w + 0.6, 0.9, d + 0.6, 0, y1 + colH, 0);
  bx(P.beamB, w + 0.8, 0.35, d + 0.8, 0, y1 + colH + 0.9, 0);
  bx(P.beam, w + 1.4, 0.6, d + 1.4, 0, y1 + colH + 1.25, 0);
  const top = y1 + colH + 1.85;
  const rh = roofH ?? d * 0.42;
  const mats = { roof: P.roof, under: P.under, fascia: P.fascia, ridge: P.ridge, wall: P.red, gable: P.redDoor };
  const sub = new Builder2(b, T);
  if (doubleEave) {
    hipRoof(sub, { w, d, y: top, h: rh * 0.35, over: over + 0.6, up: up * 0.8, out: 0.3, pow: 1.4, mats, gableEnds: false, ridgeFrac: 0.85, ridgeH: 0.3 });
    const y2 = top + rh * 0.35 - 0.4; const w2 = w - sx * 1.2, d2 = d - sx * 1.2;
    const g = new THREE.BoxGeometry(w2, 2.6, d2); g.translate(0, y2 + 1.3, 0); add(P.red, g);
    const g2 = new THREE.BoxGeometry(w2 + 0.8, 0.7, d2 + 0.8); g2.translate(0, y2 + 2.6, 0); add(P.beam, g2);
    hipRoof(sub, { w: w2, d: d2, y: y2 + 3.3, h: rh, over, up, out: 0.35, pow: 1.8, mats, gableEnds: gable, ridgeH: 1.0 });
    return y2 + 3.3 + rh;
  }
  hipRoof(sub, { w, d, y: top, h: rh, over, up, out: 0.35, pow: 1.8, mats, gableEnds: gable, ridgeH: 0.9 });
  return top + rh;
}
// Builder proxy that applies a transform to every added geometry (lets hipRoof run in hall-local space).
class Builder2 {
  constructor(b, T) { this.b = b; this.T = T; }
  add(mat, g, o = {}) { this.b.add(mat, g.applyMatrix4(this.T), o); }
  box(mat, w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); this.add(mat, g); }
}
// Red enclosure wall with glazed tile coping, along a polyline (closed if loop).
export function compoundWall(b, P, pts, { h = 4.5, t = 1.6, loop = true, tile = null, gaps = [] } = {}) {
  const n = loop ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const segs = [[0, L]];
    for (const gp of gaps.filter(gq => gq.seg === i)) { const s = segs.pop(); segs.push([s[0], gp.at - gp.w / 2], [gp.at + gp.w / 2, s[1]]); }
    for (const [a, c] of segs) {
      if (c - a < 0.5) continue; const m = (a + c) / 2; const cx = x0 + (x1 - x0) * m / L, cz = z0 + (z1 - z0) * m / L;
      const wg = new THREE.BoxGeometry(t, h, c - a); wg.translate(0, h / 2, 0); wg.rotateY(ang); wg.translate(cx, 0, cz); b.add(P.wall, wg);
      const base = new THREE.BoxGeometry(t + 0.3, 0.8, c - a); base.translate(0, 0.4, 0); base.rotateY(ang); base.translate(cx, 0, cz); b.add(P.base, base);
      const sh = new THREE.Shape(); sh.moveTo(-t / 2 - 0.5, 0); sh.lineTo(t / 2 + 0.5, 0); sh.lineTo(0.15, 1.0); sh.lineTo(-0.15, 1.0); sh.lineTo(-t / 2 - 0.5, 0);
      const cg = new THREE.ExtrudeGeometry(sh, { depth: c - a, bevelEnabled: false }); cg.translate(0, h, -(c - a) / 2); cg.rotateY(ang); cg.translate(cx, 0, cz); b.add(tile || P.roof, cg, { uv: 'box' });
    }
  }
}
