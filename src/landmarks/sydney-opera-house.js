// Sydney Opera House (1973, Jørn Utzon) on Bennelong Point. Podium ~183 x 120 m clad in pink granite, monumental
// steps 97 m wide to the south. Shell roofs are spherical triangles all cut from one sphere of radius 75.2 m,
// clad in 1,056,006 white/cream chevron tiles; highest shell 67 m above sea level. Concert Hall (west) and
// Joan Sutherland Theatre (east) each have 4 nested shells opening north to the harbour; Bennelong restaurant shells
// to the south-west. Bronze-tinted glass walls fill the shell mouths. Sydney Harbour Bridge (503 m arch, crown
// 134 m) ~0.9 km west-north-west, CBD to the south-west. North = +z. Land top y = 0, water y = -3.5.
import * as THREE from 'three';
import { Builder, prism, rectPoly, beamMatrix, unitBox } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

const R = 75.2, PODIUM = 12;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Spherical triangle (with thickness) on a sphere of radius R through points P0, P1, P2; bulges away from `inward`.
function sphTri(b, matOut, matIn, matEdge, P0, P1, P2, inward, { N = 28, thick = 1.1 } = {}) {
  // sphere centre: circumcentre of the triangle offset along its normal by sqrt(R² - r²), on the `inward` side
  const a = P1.clone().sub(P0), c = P2.clone().sub(P0); const n = a.clone().cross(c); const n2 = n.lengthSq();
  // circumcentre formula: P0 + ((|a|² c - |c|² a) × n) / (2|n|²)
  const circ = P0.clone().add(a.clone().multiplyScalar(c.lengthSq()).sub(c.clone().multiplyScalar(a.lengthSq())).cross(n).multiplyScalar(-0.5 / n2));
  const rc = circ.distanceTo(P0); const h = Math.sqrt(Math.max(0, R * R - rc * rc)); const nn = n.clone().normalize();
  if (nn.dot(inward) < 0) nn.negate();
  const C = circ.clone().add(nn.multiplyScalar(h));
  const d = [P0, P1, P2].map(p => p.clone().sub(C).normalize());
  const outer = [], inner = []; const idxOf = []; let k = 0;
  for (let i = 0; i <= N; i++) { idxOf.push([]); for (let j = 0; j <= N - i; j++) {
    const w0 = i / N, w1 = j / N, w2 = 1 - w0 - w1;
    const dir = d[0].clone().multiplyScalar(w0).add(d[1].clone().multiplyScalar(w1)).add(d[2].clone().multiplyScalar(w2)).normalize();
    outer.push(C.clone().addScaledVector(dir, R)); inner.push(C.clone().addScaledVector(dir, R - thick)); idxOf[i].push(k++);
  } }
  const tris = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
    tris.push([idxOf[i][j], idxOf[i + 1][j], idxOf[i][j + 1]]);
    if (j < N - i - 1) tris.push([idxOf[i + 1][j], idxOf[i + 1][j + 1], idxOf[i][j + 1]]);
  }
  const mk = (pts, flip) => {
    const pos = new Float32Array(tris.length * 9); let o = 0;
    for (const t of tris) { const p = [pts[t[0]], pts[t[1]], pts[t[2]]]; const nrm = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])); const mid = p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1 / 3).sub(C);
      const out = nrm.dot(mid) > 0; const order = (out !== flip) ? [0, 1, 2] : [0, 2, 1];
      for (const q of order) { pos[o++] = p[q].x; pos[o++] = p[q].y; pos[o++] = p[q].z; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo;
  };
  b.add(matOut, mk(outer, false)); b.add(matIn, mk(inner, true));
  // rims along the three edges
  const edge = (list) => { const pos = []; for (let s = 0; s < list.length - 1; s++) { const A = outer[list[s]], B2 = outer[list[s + 1]], Ai = inner[list[s]], Bi = inner[list[s + 1]]; pos.push(A, B2, Bi, A, Bi, Ai, A, Bi, B2, A, Ai, Bi); }
    const arr = new Float32Array(pos.length * 3); pos.forEach((p, i) => { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); geo.computeVertexNormals(); b.add(matEdge, geo); };
  edge(Array.from({ length: N + 1 }, (_, i) => idxOf[i][0]));            // P0..P2? (w1 = 0): P2 → P0
  edge(Array.from({ length: N + 1 }, (_, j) => idxOf[0][j]));            // w0 = 0: P2 → P1
  edge(Array.from({ length: N + 1 }, (_, i) => idxOf[i][N - i]));        // w2 = 0: P1 → P0
  return { C, edgePts: (from, to, n = 16) => Array.from({ length: n + 1 }, (_, s) => { const t = s / n; const dir = from.clone().sub(C).normalize().multiplyScalar(1 - t).add(to.clone().sub(C).normalize().multiplyScalar(t)).normalize(); return C.clone().addScaledVector(dir, R); }) };
}

// One shell = two mirrored halves meeting at the ridge; opens toward `face` (+1 north, -1 south).
function shell(b, mats, { x, z, H, W, L, foot = 0.42, face = 1, base = PODIUM, glass = true }) {
  const A = V(x, H, z), B = V(x, base + Math.max(2, H * 0.12), z - face * L), out = [];
  for (const s of [-1, 1]) {
    const F = V(x + s * W / 2, base, z - face * L * foot);
    const inward = V(-s, -0.6, 0).normalize();
    const res = sphTri(b, mats.tile, mats.under, mats.rib, A, F, B, inward);
    out.push({ F, res });
    if (glass) {
      // bronze glass wall hanging from the mouth edge (apex → foot) down to the podium, slanting inward
      const e = res.edgePts(A, F, 18); const pos = [];
      for (let i = 0; i < e.length - 1; i++) {
        const p0 = e[i], p1 = e[i + 1]; const q0 = V(p0.x - s * 0.5, base, p0.z - face * (p0.y - base) * 0.18), q1 = V(p1.x - s * 0.5, base, p1.z - face * (p1.y - base) * 0.18);
        pos.push(p0, q0, p1, p1, q0, q1);
        // mullions
        if (i % 2 === 0) b.inst(mats.mull, mats.unit, [beamMatrix(p0, q0, 0.18, 0.4)]);
      }
      const arr = new Float32Array(pos.length * 3); pos.forEach((p, i) => { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); geo.computeVertexNormals();
      b.add(mats.glass, geo, { uv: 'box' });
    }
  }
  return out;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const tile = floodlit(M.marble('#f2eee4', { roughness: 0.3 }), 0xfff4e0, 0.55);
  tile.envMapIntensity = 1.3;
  const under = M.concrete('#d9d2c2'); const rib = M.concrete('#cfc8b6');
  const granite = M.stone({ color: '#b49d86', bw: 1.6, bh: 0.8, weather: 0.25, seed: 62 });
  const pave = M.ground('paving'); const lawn = M.ground('lawn'); const quay = M.stone({ color: '#8f8577', bw: 1.2, bh: 0.6, seed: 63 });
  const glass = M.glass(0x5a4a38, { roughness: 0.08, env: 2.2 }); glass.emissive = new THREE.Color(0xffc27a); glass.emissiveIntensity = 0; glass.userData.night = 1.6;
  const mull = M.metal('#3a332c'); const unit = unitBox();
  const mats = { tile, under, rib, glass, mull, unit };

  // ---------- land ----------
  const land = (poly, mat = pave, y0 = -9) => { b.add(quay, prism(poly, y0, -0.05)); b.add(mat, prism(poly, -0.05, 0, 'top'), { uv: 'box' }); };
  const box = (x0, x1, z0, z1, mat) => land([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], mat);
  // Bennelong Point (forecourt + promenade)
  land([[-74, -240], [-72, 70], [-38, 108], [0, 118], [36, 108], [70, 72], [76, -240]]);
  box(-3200, -430, -3200, -150); box(-110, 90, -3200, -240); box(-430, -110, -3200, -430); // CBD, Circular Quay head
  box(-1400, -430, -150, 175); // The Rocks / Dawes Point
  box(90, 720, -3200, -170, lawn); box(620, 960, -170, 330, lawn); box(960, 3200, -3200, 200, lawn); // Botanic Garden, Mrs Macquarie's Point
  box(-3200, 3200, 700, 3200, lawn); // North Shore (Milsons Point, Kirribilli)

  // ---------- podium (granite, ~12 m) + monumental steps ----------
  const pod = [[-59, -96], [-59, 58], [-44, 84], [0, 96], [44, 84], [59, 58], [59, -96]];
  b.add(granite, prism(pod, 0, PODIUM - 0.4)); b.add(pave, prism(pod.map(([x, z]) => [x * 1.005, z * 1.003]), PODIUM - 0.4, PODIUM, 'top'));
  for (let s = 0; s < 28; s++) b.box(granite, 97, PODIUM / 28, 1.25, 0, s * PODIUM / 28, -96 - 35 + s * 1.25);
  b.box(granite, 97, 0.2, 2, 0, PODIUM - 0.2, -97); // top landing
  // broadwalk under the north overhang: glazed foyer base
  for (const sx of [-1, 1]) b.box(glass, 0.3, 8, 100, sx * 58.8, 0.5, -10);

  // ---------- shells ----------
  // Concert Hall (west, larger)
  const ch = -24, th = 24;
  shell(b, mats, { x: ch, z: 74, H: 46, W: 46, L: 36, foot: 0.4 });
  shell(b, mats, { x: ch, z: 52, H: 67, W: 60, L: 52, foot: 0.45 });
  shell(b, mats, { x: ch, z: 16, H: 58, W: 55, L: 44, foot: 0.45 });
  shell(b, mats, { x: ch, z: -46, H: 40, W: 41, L: 28, face: -1, foot: 0.42 }); // louvre shell facing south
  // Joan Sutherland Theatre (east)
  shell(b, mats, { x: th, z: 66, H: 42, W: 41, L: 32, foot: 0.4 });
  shell(b, mats, { x: th, z: 46, H: 61, W: 53, L: 48, foot: 0.45 });
  shell(b, mats, { x: th, z: 12, H: 53, W: 51, L: 40, foot: 0.45 });
  shell(b, mats, { x: th, z: -44, H: 36, W: 37, L: 26, face: -1, foot: 0.42 });
  // Bennelong restaurant (south-west, on its own low podium)
  b.add(granite, prism(rectPoly(30, 34).map(([x, z]) => [x - 44, z - 118]), 0, 6));
  b.add(pave, prism(rectPoly(30, 34).map(([x, z]) => [x - 44, z - 118]), 6, 6.2, 'top'));
  shell(b, mats, { x: -44, z: -104, H: 26, W: 21, L: 15, foot: 0.4, face: 1, base: 6 });
  shell(b, mats, { x: -44, z: -124, H: 22, W: 21, L: 13, foot: 0.4, face: -1, base: 6 });
  // hall boxes inside the shells (dark, mostly hidden)

  // ---------- Sydney Harbour Bridge (1932): arch span 503 m, crown 134 m, deck 49 m, 4 granite pylons 89 m ----------
  {
    const cx = -860, cz = 440, half = 251.5, steel = floodlit(M.paint('#7c8288', { roughness: 0.6 }), 0xe6ecff, 0.35);
    const pylonM = M.stone({ color: '#b4a58e', bw: 2, bh: 1, weather: 0.35, seed: 64 }); const deckM = M.concrete('#55575a');
    const yTop = (s) => 64 + 70 * (1 - s * s), yBot = (s) => 5 + 113 * Math.pow(1 - s * s, 0.92);
    const P = 28; const ms = [];
    for (const tx of [-15, 15]) {
      for (let i = 0; i < P; i++) {
        const s0 = -1 + 2 * i / P, s1 = -1 + 2 * (i + 1) / P; const z0 = cz + s0 * half, z1 = cz + s1 * half;
        const T0 = V(cx + tx, yTop(s0), z0), T1 = V(cx + tx, yTop(s1), z1), B0 = V(cx + tx, yBot(s0), z0), B1 = V(cx + tx, yBot(s1), z1);
        ms.push(beamMatrix(T0, T1, 2.4, 3.2), beamMatrix(B0, B1, 3.2, 4.2), beamMatrix(T0, B0, 1.2, 1.6), beamMatrix(i % 2 ? T0 : B0, i % 2 ? B1 : T1, 1.0, 1.2));
        if (tx > 0) { ms.push(beamMatrix(V(cx - 15, yTop(s0), z0), T0, 1.0, 1.4), beamMatrix(V(cx - 15, yBot(s0), z0), B0, 1.2, 1.4)); if (i % 2 === 0) ms.push(beamMatrix(V(cx - 15, yTop(s0), z0), V(cx + 15, yTop(s1), z1), 0.7, 0.7)); }
        const yb = yBot(s0); if (yb > 52) { ms.push(beamMatrix(V(cx + tx, yb, z0), V(cx + tx, 51.5, z0), 0.8, 0.8)); }
      }
    }
    b.inst(steel, unit, ms);
    // deck 49 m wide with side trusses on the approaches
    b.box(deckM, 49, 2.5, 1150, cx, 47.5, cz); b.box(steel, 49.5, 1.6, 1150, cx, 46, cz);
    const ap = []; for (let z = cz - 575; z < cz + 575; z += 16) { if (Math.abs(z - cz) < half + 20) continue; for (const tx of [-23, 23]) ap.push(beamMatrix(V(cx + tx, 44, z), V(cx + tx, 3 + 0 * z, z), 2.5, 2.5)); }
    b.inst(pylonM, unit, ap);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      const px = cx + sx * 34, pz = cz + sz * (half + 16);
      b.box(pylonM, 18, 78, 30, px, 0, pz); b.box(pylonM, 15, 8, 26, px, 78, pz); b.box(pylonM, 11, 3, 20, px, 86, pz);
    }
  }

  // ---------- city ----------
  const inBox = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
  const isLand = (x, z) => inBox(x, z, -3200, -430, -3200, -150) || inBox(x, z, -110, 90, -3200, -240) || inBox(x, z, -430, -110, -3200, -430) || inBox(x, z, -1400, -430, -150, 175)
    || inBox(x, z, 90, 720, -3200, -170) || inBox(x, z, 620, 960, -170, 330) || inBox(x, z, 960, 3200, -3200, 200) || z > 700 || inBox(x, z, -74, 76, -240, 118);
  const inWater = (x, z) => !isLand(x, z);
  const cbd = city({ center: [-760, -900], rInner: 0, rOuter: 820, block: 58, street: 20, seed: 71, hMin: 25, hMax: 120, tallChance: 0.18, tallMax: 300, density: 0.9,
    exclude: (x, z) => inWater(x, z) || z > -200 || (x > -470 && z > -470), groundMask: (x, z) => !inWater(x, z) && z < -170 && x < -440 });
  g.add(cbd);
  const rocks = city({ center: [-760, 0], rInner: 0, rOuter: 360, block: 40, street: 14, seed: 72, hMin: 8, hMax: 30, tallChance: 0.05, tallMax: 70, density: 0.7,
    exclude: (x, z) => inWater(x, z) || x > -450 || Math.abs(x - -860) < 40, groundMask: (x, z) => !inWater(x, z) && x < -450 && z < 160 });
  g.add(rocks);
  const north = city({ center: [-300, 1500], rInner: 0, rOuter: 1300, block: 70, street: 18, seed: 73, hMin: 8, hMax: 60, tallChance: 0.12, tallMax: 160, density: 0.55, groundKind: null,
    exclude: (x, z) => z < 760 || Math.abs(x - -860) < 50 });
  g.add(north);
  // Botanic Garden & North Shore trees, Circular Quay palms
  g.add(trees(scatter(1400, { r0: 0, r1: 700, cx: 450, cz: -500, seed: 74, test: (x, z) => !inWater(x, z) && x > 110 }), { kind: 'broadleaf', scale: 1.6, seed: 4, color: 0x45703a }));
  g.add(trees(scatter(500, { r0: 0, r1: 400, cx: 800, cz: 50, seed: 75, test: (x, z) => !inWater(x, z) && x > 640 }), { kind: 'broadleaf', scale: 1.5, seed: 5, color: 0x3f6a36 }));
  g.add(trees(scatter(1600, { r0: 0, r1: 1500, cx: 0, cz: 1400, seed: 76, test: (x, z) => z > 740 }), { kind: 'broadleaf', scale: 1.4, seed: 6 }));
  g.add(trees([[-62, 0, -150], [-62, 0, -170], [-62, 0, -190], [-62, 0, -210], [62, 0, -150], [62, 0, -170], [62, 0, -190], [62, 0, -210]], { kind: 'palm', scale: 1.1, seed: 7 }));
  // Circular Quay ferry wharves
  for (let i = 0; i < 5; i++) b.box(quay, 12, 2.6, 70, -400 + i * 60, -1.5, -400 + 0);

  b.finish({ group: g });
  return {
    group: g, ground: null,
    water: { size: 14000, y: -3.5, color: 0x1c4a5c, distortion: 2.2 },
    camera: { dist: 340, el: 8, az: 118, target: [-90, 24, 40], min: 30, max: 8000 },
    focus: new THREE.Box3(new THREE.Vector3(-60, 0, -130), new THREE.Vector3(60, 67, 96)), shadowRadius: 260, fogDensity: 1 / 6500, personAt: [0, PODIUM, -90],
  };
}
