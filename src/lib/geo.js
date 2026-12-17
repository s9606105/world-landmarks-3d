// Geometry helpers. All units metres. Facades get UVs in metres so procedural textures keep real scale.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _v = new THREE.Vector3(), _n = new THREE.Vector3();

// ---------- UV utilities ----------
// Box-project UVs in metres (world coordinates) using the dominant normal axis.
export function boxUV(g, scale = 1) {
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal; const uv = new Float32Array(p.count * 2);
  // choose axis per triangle (using face normal of first vertex) to avoid seams within a face
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k); let u, v;
      if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
      uv[(i + k) * 2] = u / scale; uv[(i + k) * 2 + 1] = v / scale;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function normalizeAttrs(g) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.morphAttributes = {}; g.clearGroups();
  return g;
}

// ---------- Builder: merges geometry per material to keep draw calls low ----------
export class Builder {
  constructor() { this.parts = new Map(); this.instances = []; }
  // uv: 'box' (world box projection, default), 'keep' (geometry's own metre UVs)
  add(mat, geom, { matrix = null, uv = 'box', scale = 1 } = {}) {
    let g = geom;
    if (matrix) g = g.clone().applyMatrix4(matrix);
    if (uv === 'box') g = boxUV(g, scale);
    g = normalizeAttrs(g);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0, opts) {
    const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z);
    return this.add(mat, g, opts);
  }
  // Instanced repeats of one geometry (e.g. thousands of lattice beams).
  inst(mat, geom, matrices, { uv = 'keep', cast = true } = {}) { this.instances.push({ mat, geom, matrices, cast }); return this; }
  finish({ cast = true, receive = true, group = new THREE.Group() } = {}) {
    for (const [mat, list] of this.parts) {
      // split very large merges to keep index ranges sane
      const chunks = []; let cur = [], cnt = 0;
      for (const g of list) { cur.push(g); cnt += g.attributes.position.count; if (cnt > 1_500_000) { chunks.push(cur); cur = []; cnt = 0; } }
      if (cur.length) chunks.push(cur);
      for (const ch of chunks) {
        const merged = ch.length === 1 ? ch[0] : mergeGeometries(ch, false);
        const m = new THREE.Mesh(merged, mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = receive;
        group.add(m);
      }
      for (const g of list) if (!chunks.some(c => c.length === 1 && c[0] === g)) g.dispose();
    }
    for (const it of this.instances) {
      const im = new THREE.InstancedMesh(it.geom, it.mat, it.matrices.length);
      it.matrices.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true; im.castShadow = it.cast; im.receiveShadow = true; im.computeBoundingSphere();
      group.add(im);
    }
    this.parts.clear(); this.instances = [];
    return group;
  }
}

// ---------- polygons ----------
export const rectPoly = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
export function regPoly(n, r, rot = 0) { return Array.from({ length: n }, (_, i) => { const a = rot + i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }); }
export const scalePoly = (p, sx, sz = sx) => p.map(([x, z]) => [x * sx, z * sz]);
export const offsetPoly = (p, dx, dz) => p.map(([x, z]) => [x + dx, z + dz]);
// Square with stepped ("double notched") corners, side s, notch n (Taipei 101 style).
export function notchedSquare(s, n1, n2 = 0) {
  const h = s / 2, pts = [];
  const corner = (sx, sz) => {
    // walk the corner in CCW order relative to quadrant
    const c = [];
    if (n2) c.push([sx * (h - n1 - n2), sz * h], [sx * (h - n1 - n2), sz * (h - n2)], [sx * (h - n1), sz * (h - n2)], [sx * (h - n1), sz * (h - n1)], [sx * (h - n2), sz * (h - n1)], [sx * (h - n2), sz * (h - n1 - n2)], [sx * h, sz * (h - n1 - n2)]);
    else c.push([sx * (h - n1), sz * h], [sx * (h - n1), sz * (h - n1)], [sx * h, sz * (h - n1)]);
    return c;
  };
  // quadrants in CCW: (+,+) -> walk from top edge to right edge reversed etc. Build then sort by angle to guarantee order.
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) pts.push(...corner(sx, sz));
  return sortCCW(pts);
}
function sortCCW(pts) {
  // stable angular sort around centroid; works for star-convex shapes
  return pts.map(p => ({ p, a: Math.atan2(p[1], p[0]) })).sort((a, b) => a.a - b.a).map(o => o.p);
}
export function polyPerimeter(p) { let L = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; }

// ---------- loft: stack of polygon rings, flat-shaded facades with metre UVs ----------
// rings: [{ y, poly }] (same vertex count). caps: 'both'|'top'|'bottom'|'none'
export function loft(rings, { caps = 'both', smooth = false } = {}) {
  const pos = [], nor = [], uv = [];
  const n = rings[0].poly.length;
  let vAcc = 0;
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r], B = rings[r + 1];
    // slant height for v
    let uA = 0;
    const dv = Math.hypot(B.y - A.y, (polyPerimeter(B.poly) - polyPerimeter(A.poly)) / (2 * Math.PI));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a0 = [A.poly[i][0], A.y, A.poly[i][1]], a1 = [A.poly[j][0], A.y, A.poly[j][1]];
      const b0 = [B.poly[i][0], B.y, B.poly[i][1]], b1 = [B.poly[j][0], B.y, B.poly[j][1]];
      const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
      const quad = [a0, a1, b1, a0, b1, b0];
      const quv = [[uA, vAcc], [uA + len, vAcc], [uA + len, vAcc + dv], [uA, vAcc], [uA + len, vAcc + dv], [uA, vAcc + dv]];
      // face normal
      // normal consistent with winding (a0, a1, b1): (a1-a0) x (b1-a0)
      let e1 = new THREE.Vector3(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]), e2 = new THREE.Vector3(b1[0] - a0[0], b1[1] - a0[1], b1[2] - a0[2]);
      let fn = e1.clone().cross(e2);
      if (fn.lengthSq() < 1e-12) { e1 = new THREE.Vector3(b1[0] - a0[0], b1[1] - a0[1], b1[2] - a0[2]); e2 = new THREE.Vector3(b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]); fn = e1.clone().cross(e2); }
      fn.normalize();
      for (let k = 0; k < 6; k++) { pos.push(...quad[k]); nor.push(fn.x, fn.y, fn.z); uv.push(...quv[k]); }
      uA += len;
    }
    vAcc += dv;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // fix winding: ensure normals point outward (centroid test on first quad)
  fixOutward(g);
  if (smooth) { g.deleteAttribute('normal'); const m = mergeVerts(g); return m; }
  const parts = [g];
  if (caps === 'both' || caps === 'bottom') parts.push(capGeom(rings[0].poly, rings[0].y, false));
  if (caps === 'both' || caps === 'top') parts.push(capGeom(rings[rings.length - 1].poly, rings[rings.length - 1].y, true));
  return parts.length === 1 ? g : mergeGeometries(parts.map(normalizeAttrs), false);
}
function mergeVerts(g) { g.computeVertexNormals(); return g; }
function fixOutward(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  // compare normal vs radial direction of each triangle; flip triangles that face inward
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const d = cx * n.getX(i) + cz * n.getZ(i);
    if (d < 0) {
      // swap vertices 1 and 2, negate normals
      for (const attr of [p, g.attributes.uv]) { const s = attr.itemSize; for (let k = 0; k < s; k++) { const t = attr.array[(i + 1) * s + k]; attr.array[(i + 1) * s + k] = attr.array[(i + 2) * s + k]; attr.array[(i + 2) * s + k] = t; } }
      for (let k = 0; k < 3; k++) n.setXYZ(i + k, -n.getX(i + k), -n.getY(i + k), -n.getZ(i + k));
    }
  }
}
export function capGeom(poly, y, up = true) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  if (!up) { g.rotateX(Math.PI); g.translate(0, 2 * y, 0); g.scale(1, 1, -1); const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.computeVertexNormals(); }
  return boxUV(g);
}
// Prism from polygon between y0 and y1.
export const prism = (poly, y0, y1, caps = 'both') => loft([{ y: y0, poly }, { y: y1, poly }], { caps });
export const frustum = (poly, y0, y1, s0, s1, caps = 'both') => loft([{ y: y0, poly: scalePoly(poly, s0) }, { y: y1, poly: scalePoly(poly, s1) }], { caps });

// ---------- lathe with metre UVs ----------
// profile: [[r, y], ...] bottom→top. smooth normals.
export function lathe(profile, seg = 48, phi0 = 0, phiLen = Math.PI * 2) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  const g = new THREE.LatheGeometry(pts, seg, phi0, phiLen);
  // convert UVs: u = angle * avg radius, v = arc length
  const lens = [0]; for (let i = 1; i < profile.length; i++) lens.push(lens[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const rMax = Math.max(...profile.map(p => p[0]));
  const uv = g.attributes.uv; const cols = seg + 1, rows = profile.length;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = i * rows + j; uv.setXY(k, (i / seg) * phiLen * rMax, lens[j]); }
  return g;
}
export function cylinder(r0, r1, h, seg = 32, y = 0, open = false) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open);
  const uv = g.attributes.uv; const L = Math.PI * 2 * Math.max(r0, r1);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * h);
  g.translate(0, y + h / 2, 0); return g;
}

// Fluted classical column shaft (with entasis), returns geometry from y=0.
export function flutedColumn(r0, r1, h, flutes = 20, seg = 64, depth = 0.04) {
  const rows = 16, pos = [], uv = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; const y = t * h;
    const r = r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * (r0 - r1) * 0.25; // entasis bulge
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2; const f = flutes ? Math.pow(Math.abs(Math.sin(a * flutes / 2)), 0.5) : 1;
      const rr = r * (1 - depth * (1 - f));
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); uv.push(i / seg * Math.PI * 2 * r0, y);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------- beams ----------
const _up = new THREE.Vector3(0, 1, 0);
// Matrix placing a unit box (1x1x1 centred) as a beam from a to b with cross-section w x d.
export function beamMatrix(a, b, w, d = w, roll = 0) {
  const A = a.isVector3 ? a : new THREE.Vector3(...a), B = b.isVector3 ? b : new THREE.Vector3(...b);
  const dir = B.clone().sub(A); const len = dir.length(); dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(_up, dir);
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(_up, roll));
  return new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(w, len, d));
}
export const unitBox = () => { const g = new THREE.BoxGeometry(1, 1, 1); return g; };
export const unitCyl = (seg = 8) => new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1);

// Tube along points.
export function tube(points, r, seg = 64, radial = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : new THREE.Vector3(...p)), closed, 'centripetal');
  return new THREE.TubeGeometry(curve, seg, r, radial, closed);
}

// ---------- East-Asian curved roof ----------
// eave/ridge: rings with equal vertex count (x,z). Roof surface rises from y0 at eave to y0+h at ridge.
// pow>1 gives concave (sagging) profile; up = corner upturn height (m); out = corner outward kick (m).
export function asianRoof({ eave, ridge, y0, h, pow = 1.7, up = 0, out = 0, sub = 10, tSteps = 12, thick = 0.5, cornerMask = null }) {
  const n = eave.length; const top = [], und = [], topUV = [], undUV = [];
  const rows = []; // rows[t][k] points
  const ringPts = [];
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n; const corner0 = cornerMask ? cornerMask[k] : 1, corner1 = cornerMask ? cornerMask[k2] : 1;
    for (let s = 0; s < sub; s++) ringPts.push({ k, k2, s: s / sub, c0: corner0, c1: corner1 });
  }
  const M = ringPts.length;
  const grid = [];
  for (let ti = 0; ti <= tSteps; ti++) {
    const t = ti / tSteps; const row = [];
    for (let m = 0; m <= M; m++) {
      const rp = ringPts[m % M]; const { k, k2, s } = rp;
      const ex = eave[k][0] + (eave[k2][0] - eave[k][0]) * s, ez = eave[k][1] + (eave[k2][1] - eave[k][1]) * s;
      const rx = ridge[k][0] + (ridge[k2][0] - ridge[k][0]) * s, rz = ridge[k][1] + (ridge[k2][1] - ridge[k][1]) * s;
      const tp = t;
      let x = ex + (rx - ex) * tp, z = ez + (rz - ez) * tp;
      let y = y0 + h * Math.pow(t, pow);
      // corner weight: strongest at ring vertices
      const cw = Math.max(rp.c0 * Math.pow(1 - s, 6), rp.c1 * Math.pow(s, 6));
      const fall = Math.pow(1 - t, 2.5);
      y += up * cw * fall;
      if (out) { const L = Math.hypot(ex, ez) || 1; x += ex / L * out * cw * fall; z += ez / L * out * cw * fall; }
      row.push(new THREE.Vector3(x, y, z));
    }
    grid.push(row);
  }
  // UVs: u = arc length along eave row (computed per row), v = slope distance
  const pos = [], uv = [], idx = [];
  const W = M + 1;
  const vAcc = new Array(W).fill(0);
  for (let ti = 0; ti <= tSteps; ti++) {
    let u = 0;
    for (let m = 0; m <= M; m++) {
      const p = grid[ti][m];
      if (m > 0) u += p.distanceTo(grid[ti][m - 1]);
      if (ti > 0) vAcc[m] += p.distanceTo(grid[ti - 1][m]);
      pos.push(p.x, p.y, p.z); uv.push(u * (ti === 0 ? 1 : 1), vAcc[m]);
    }
  }
  // Use eave-row u for all rows so tiles run straight down the slope.
  for (let ti = 1; ti <= tSteps; ti++) for (let m = 0; m <= M; m++) uv[(ti * W + m) * 2] = uv[m * 2];
  for (let ti = 0; ti < tSteps; ti++) for (let m = 0; m < M; m++) { const a = ti * W + m, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const topG = new THREE.BufferGeometry(); topG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); topG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); topG.setIndex(idx); topG.computeVertexNormals();
  ensureUp(topG);
  // underside: same grid offset down, reversed
  const upos = pos.slice(); for (let i = 1; i < upos.length; i += 3) upos[i] -= thick;
  const uidx = []; for (let i = 0; i < idx.length; i += 3) uidx.push(idx[i], idx[i + 2], idx[i + 1]);
  const undG = new THREE.BufferGeometry(); undG.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3)); undG.setAttribute('uv', new THREE.Float32BufferAttribute(uv.slice(), 2)); undG.setIndex(uidx); undG.computeVertexNormals();
  // fascia strip along eave
  const fpos = [], fuv = [], fidx = []; let fu = 0;
  for (let m = 0; m <= M; m++) { const p = grid[0][m]; if (m) fu += p.distanceTo(grid[0][m - 1]); fpos.push(p.x, p.y, p.z, p.x, p.y - thick, p.z); fuv.push(fu, thick, fu, 0); }
  for (let m = 0; m < M; m++) { const a = m * 2; fidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const fasG = new THREE.BufferGeometry(); fasG.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fasG.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fasG.setIndex(fidx); fasG.computeVertexNormals();
  fixFacing(fasG);
  // hip/ridge lines: grid column at each ring vertex
  const hips = []; for (let k = 0; k < n; k++) { const m = k * sub; hips.push(grid.map(r => r[m].clone())); }
  const ridgeLine = grid[tSteps];
  return { top: topG, under: undG, fascia: fasG, hips, ridgeLine, grid };
}
function ensureUp(g) {
  const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getY(i);
  if (s < 0) { const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.computeVertexNormals(); }
}
function fixFacing(g) {
  const p = g.attributes.position, n = g.attributes.normal; let s = 0;
  for (let i = 0; i < p.count; i++) s += p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i);
  if (s < 0) { const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.computeVertexNormals(); }
}
// Rings for a rectangular hip roof. w,d = eave footprint (incl. overhang). hip=1 → 45° hips; ridgeLen override.
export function rectRoofRings(w, d, { ridgeLen = null, ridgeW = 0.3 } = {}) {
  const W = w / 2, D = d / 2; const rl = ridgeLen != null ? ridgeLen / 2 : Math.max(0.01, W - D);
  const long = w >= d;
  const eave = [[-W, -D], [W, -D], [W, D], [-W, D]];
  const ridge = long ? [[-rl, -ridgeW / 2], [rl, -ridgeW / 2], [rl, ridgeW / 2], [-rl, ridgeW / 2]] : [[-ridgeW / 2, -rl], [ridgeW / 2, -rl], [ridgeW / 2, rl], [-ridgeW / 2, rl]];
  return { eave, ridge };
}

// Shape with rectangular / arched openings, extruded to depth (along +z), centred.
export function wallWithOpenings(w, h, depth, openings = []) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const o of openings) {
    const p = new THREE.Path(); const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y ?? 0, y1 = y0 + o.h;
    if (o.pointed) { const r = o.w * (o.pointed === true ? 0.82 : o.pointed); const ys = y1 - Math.sqrt(r * r - (r - o.w / 2) ** 2); const a1 = Math.acos((r - o.w / 2) / r); p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, ys); p.absarc(x1 - r, ys, r, 0, a1, false); p.absarc(x0 + r, ys, r, Math.PI - a1, Math.PI, false); p.lineTo(x0, y0); }
    else if (o.arch) { const r = o.w / 2; p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1 - r); p.absarc(o.x, y1 - r, r, 0, Math.PI, false); p.lineTo(x0, y0); }
    else { p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.lineTo(x0, y0); }
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -depth / 2); return g;
}

// Arch ring (semicircular voussoir band) as extruded shape.
export function archRing(rIn, rOut, depth, seg = 24, angle = Math.PI) {
  const s = new THREE.Shape(); const a0 = (Math.PI - angle) / 2;
  s.absarc(0, 0, rOut, a0, a0 + angle, false); s.absarc(0, 0, rIn, a0 + angle, a0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g;
}

// Generic merge
export const merge = (list) => mergeGeometries(list.map(normalizeAttrs), false);
export { normalizeAttrs };
