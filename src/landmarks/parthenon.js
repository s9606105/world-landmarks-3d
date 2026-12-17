// Parthenon (447–432 BC, Iktinos & Kallikrates) as it stands today on the Athenian Acropolis.
// Stylobate 69.5 x 30.9 m on a 3-step crepidoma; Doric peristyle 8 x 17 (46 columns, 10.43 m, lower Ø 1.9 m,
// corner columns thicker); entablature ~3.3 m with triglyphs & metopes; pediments to 13.7 m; roof gone,
// south colonnade breached by the 1687 explosion, cella reduced to the west wall and low courses.
// Also: Erechtheion with the Caryatid porch, Propylaea, Temple of Athena Nike, the rock and Athens below.
// East = +x, north = +z. Stylobate top y = 0; plateau ~ -1.7; city ~ -72.
import * as THREE from 'three';
import { Builder, prism, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { column, colonnade, peristyle, pediment } from '../lib/classic.js';
import { city, trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2 } from '../lib/noise.js';

const W = 69.5, D = 30.9, COL_H = 10.43, ENT = 3.3;
const PC = [-40, 25];
function heightAt(x, z) {
  // Acropolis rock: elongated super-ellipse plateau ~300 x 150 m with sheer limestone cliffs
  const dx = (x - PC[0]) / 165, dz = (z - PC[1]) / (78 + 10 * Math.sin(x / 60));
  const r = Math.pow(Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dz), 2.6), 1 / 2.6);
  const n = fbm2(x / 90, z / 90, 4);
  let y;
  if (r < 1) y = -1.7 - 4 * Math.max(0, r - 0.75) - (x < -150 ? (-150 - x) * 0.12 : 0) + n * 0.6;
  else y = -1.7 - 70 * (1 - Math.exp(-(((r - 1) / 0.12) ** 2) * 3)) + n * 8 * Math.min(1, (r - 1) * 4);
  // ramp up from the west (approach to the Propylaea)
  y = Math.max(y, -72 + 40 * Math.max(0, 1 - Math.hypot(x + 260, (z - 20) * 1.5) / 160));
  const base = -72 + 6 * fbm2(x / 500, z / 500, 3);
  y = Math.max(y, base);
  y = Math.max(y, -72 + 192 * Math.pow(Math.max(0, 1 - Math.hypot(x - 1300, z - 1700) / 520), 1.5)); // Lycabettus
  y = Math.max(y, -72 + 75 * Math.pow(Math.max(0, 1 - Math.hypot(x + 520, z + 720) / 420), 1.2)); // Philopappos hill
  return y;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const marble = floodlit(M.stone({ color: '#d9c8a8', bw: 1.25, bh: 0.55, cols: 4, mortar: 0.012, weather: 0.55, seed: 432 }), 0xffd9a0, 0.65);
  const marbleCol = floodlit(M.stone({ color: '#dccbac', bw: 3.0, bh: 1.05, cols: 1, mortar: 0.01, weather: 0.5, seed: 433 }), 0xffd9a0, 0.7);
  const marbleNew = floodlit(M.stone({ color: '#ece6d8', bw: 1.25, bh: 0.55, cols: 4, mortar: 0.01, weather: 0.15, seed: 434 }), 0xffe2b0, 0.6);
  const tri = M.stone({ color: '#b7a789', bw: 0.5, bh: 1.3, cols: 1, mortar: 0.02, weather: 0.6, seed: 435 });
  const rock = M.ground('rock');

  // ---------- crepidoma ----------
  for (let s = 0; s < 3; s++) { const e = (3 - s) * 0.72; b.add(marble, prism(rectPoly(W + e * 2, D + e * 2), -1.65 + s * 0.55, -1.1 + s * 0.55)); }
  b.add(rock, prism(rectPoly(W + 8, D + 8), -3.5, -1.65));
  // ---------- peristyle (with the 1687 breach on the south side) ----------
  const colG = column({ r: 0.955, h: COL_H, order: 'doric', seg: 40 });
  const colC = column({ r: 1.0, h: COL_H, order: 'doric', seg: 40 });
  const all = peristyle(W - 1.95 * 2 + 0.2, D - 1.95 * 2 + 0.2, 17, 8, 0);
  const halfW = (W - 1.95 * 2 + 0.2) / 2, halfD = (D - 1.95 * 2 + 0.2) / 2, stepX = halfW * 2 / 16;
  const missing = (x, z) => z < -halfD + 0.1 && Math.abs(x) < stepX * 3.6; // south flank breach
  const stub = (x, z) => z < -halfD + 0.1 && Math.abs(Math.abs(x) - stepX * 4) < 0.1; // broken columns flanking the gap
  const corner = all.filter(([x, , z]) => Math.abs(Math.abs(x) - halfW) < 0.05 && Math.abs(Math.abs(z) - halfD) < 0.05);
  const normal = all.filter(p => !corner.includes(p) && !missing(p[0], p[2]) && !stub(p[0], p[2]));
  colonnade(b, marbleCol, colG, normal); colonnade(b, marbleCol, colC, corner);
  // broken column drums
  for (const [x, , z] of all.filter(p => stub(p[0], p[2]))) { const dr = new THREE.CylinderGeometry(0.9, 0.95, 4.2, 20); dr.translate(x, 2.1, z); b.add(marbleCol, dr); }
  for (const [x, , z] of all.filter(p => missing(p[0], p[2]))) { const dr = new THREE.CylinderGeometry(0.92, 0.95, 0.9 + ((x * 7) % 3 + 3) % 3 * 0.5, 20); dr.translate(x, 0.6, z); b.add(marbleCol, dr); }

  // ---------- entablature: architrave, triglyph frieze, cornice (missing over the breach) ----------
  const Y = COL_H; const aH = 1.35, fH = 1.35, cH = 0.6;
  const entSeg = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.box(marble, w, aH, d, cx, Y, cz);
    b.box(marble, w * 0.995 + (w < d ? 0 : 0), fH, d, cx, Y + aH, cz);
    b.box(marble, w + (w > d ? 1.2 : 1.2), cH, d + 1.2, cx, Y + aH + fH, cz);
  };
  const t = 1.95; // depth of the entablature beam
  entSeg(-W / 2 + 0.6, W / 2 - 0.6, D / 2 - 0.6 - t, D / 2 - 0.6); // north
  entSeg(-W / 2 + 0.6, -stepX * 4.5, -D / 2 + 0.6, -D / 2 + 0.6 + t); entSeg(stepX * 4.5, W / 2 - 0.6, -D / 2 + 0.6, -D / 2 + 0.6 + t); // south (broken)
  entSeg(W / 2 - 0.6 - t, W / 2 - 0.6, -D / 2 + 0.6, D / 2 - 0.6); entSeg(-W / 2 + 0.6, -W / 2 + 0.6 + t, -D / 2 + 0.6, D / 2 - 0.6); // east, west
  // triglyphs: one over each column and one between
  const tg = [];
  const fy = Y + aH + fH / 2;
  for (let i = 0; i <= 32; i++) { const x = -halfW + i * stepX / 2; for (const z of [halfD + 0.98, -halfD - 0.98]) { if (z < 0 && Math.abs(x) < stepX * 4.5) continue; tg.push(new THREE.Matrix4().compose(new THREE.Vector3(x, fy, z), new THREE.Quaternion(), new THREE.Vector3(0.8, fH, 0.2))); } }
  const stepZ = halfD * 2 / 7; for (let i = 0; i <= 14; i++) { const z = -halfD + i * stepZ / 2; for (const x of [halfW + 0.98, -halfW - 0.98]) tg.push(new THREE.Matrix4().compose(new THREE.Vector3(x, fy, z), new THREE.Quaternion(), new THREE.Vector3(0.2, fH, 0.8))); }
  b.inst(tri, new THREE.BoxGeometry(1, 1, 1), tg);
  // ---------- pediments (east & west); west keeps fragments of its sculpture ----------
  const pY = Y + aH + fH + cH;
  for (const s of [-1, 1]) {
    pediment(b, marble, { w: D - 0.4, h: 3.45, depth: 1.4, x: s * (W / 2 - 1.3), y: pY, z: 0, rotY: s * Math.PI / 2, cornice: 0.55 });
    // tympanum recess back wall
  }
  for (const [z, h] of [[-9, 1.3], [-6.5, 1.9], [5.5, 2.0], [8.5, 1.4], [-11.5, 0.8]]) b.box(marbleNew, 1.4, h, 0.9, -W / 2 + 2.2, pY + 0.05, z);
  // ---------- cella remains ----------
  // west wall (opisthodomos / Parthenon room door wall) standing to entablature height, with the great doorway
  b.box(marble, 1.3, Y + aH, 19.2, -W / 2 + 15.6, 0, 0.0);
  b.box(marble, 1.4, Y + aH, 6.6, -W / 2 + 15.6, 0, 6.3); b.box(marble, 1.4, Y + aH, 6.6, -W / 2 + 15.6, 0, -6.3);
  // low courses of the long walls
  for (const z of [-9.6, 9.6]) b.box(marble, W - 22, 1.6, 1.2, 0.5, 0, z);
  b.box(marble, 1.2, 2.4, 19.2, W / 2 - 11.5, 0, 0);
  // inner prostyle porches: 6 columns west (standing, with architrave), east only stubs
  const inner = column({ r: 0.84, h: COL_H - 1.0, order: 'doric', seg: 32 });
  const ip = []; for (let i = 0; i < 6; i++) ip.push([-W / 2 + 9.3, 0.7, -8.3 + i * 3.32]);
  b.box(marble, 1.1, 0.7, 19.6, -W / 2 + 9.3, 0, 0); colonnade(b, marbleCol, inner, ip);
  b.box(marble, 1.7, 1.4, 19, -W / 2 + 9.3, COL_H - 0.3, 0);
  for (let i = 0; i < 6; i++) { if (i === 1 || i === 4) continue; const dr = new THREE.CylinderGeometry(0.78, 0.82, 1.2 + (i % 3) * 0.8, 18); dr.translate(W / 2 - 9.3, 1.0 + (i % 3) * 0.4, -8.3 + i * 3.32); b.add(marbleCol, dr); }
  // restoration: new marble infill and scattered blocks on the platform
  for (let i = 0; i < 40; i++) { const x = -20 + ((i * 37) % 60) - 10, z = ((i * 53) % 24) - 12; b.box(i % 3 ? marble : marbleNew, 1.2 + (i % 4) * 0.3, 0.55, 0.8 + (i % 3) * 0.3, x, 0, z, (i * 0.7) % 1.5); }

  // ---------- Erechtheion (north of the Parthenon) with the Caryatid porch ----------
  {
    const ex = -42, ez = 42; const ion = column({ r: 0.4, h: 7.6, order: 'ionic', seg: 28 });
    b.add(marble, prism(rectPoly(23.5, 11.6).map(([x, z]) => [x + ex, z + ez]), -1.7, -0.9));
    b.box(marble, 23.5, 8.7, 11.6, ex - 1, -0.9, ez);
    b.box(marble, 24.4, 1.6, 12.4, ex - 1, 7.8, ez);
    colonnade(b, marbleCol, ion, Array.from({ length: 6 }, (_, i) => [ex + 12.6, -0.9, ez - 5.0 + i * 2.0]));
    b.box(marble, 2.4, 1.3, 12.0, ex + 12.6, 6.7, ez);
    // north porch (deeper, taller) and the Caryatid porch on the south side
    b.add(marble, prism(rectPoly(10.6, 7.4).map(([x, z]) => [x + ex - 7, z + ez + 9.3]), -4.4, -3.6));
    colonnade(b, marbleCol, column({ r: 0.41, h: 7.6, order: 'ionic', seg: 28 }), [[-3.8, 0, 3.0], [-1.25, 0, 3.0], [1.25, 0, 3.0], [3.8, 0, 3.0], [-3.8, 0, 0], [3.8, 0, 0]].map(([x, , z]) => [ex - 7 + x, -3.6, ez + 9.3 + z]));
    b.box(marble, 11, 1.5, 7.6, ex - 7, 4.0, ez + 9.3); pediment(b, marble, { w: 10.6, h: 1.8, depth: 1, x: ex - 7, y: 5.5, z: ez + 12.6, cornice: 0.35 });
    b.box(marble, 6.3, 2.0, 4.6, ex - 6.5, -0.9, ez - 7.3);
    for (const [cx, cz] of [[-2.6, -8.9], [-0.9, -8.9], [0.9, -8.9], [2.6, -8.9], [-2.6, -7.2], [2.6, -7.2]]) {
      const kor = new Builder(); const body = new THREE.CylinderGeometry(0.33, 0.44, 2.3, 14); body.translate(0, 1.15, 0); kor.add(marbleNew, body);
      const torso = new THREE.CylinderGeometry(0.3, 0.33, 0.6, 14); torso.translate(0, 2.6, 0); kor.add(marbleNew, torso);
      const head = new THREE.SphereGeometry(0.17, 12, 8); head.translate(0, 3.05, 0); kor.add(marbleNew, head);
      const cap = new THREE.CylinderGeometry(0.3, 0.2, 0.3, 14); cap.translate(0, 3.35, 0); kor.add(marbleNew, cap);
      const k = kor.finish(); k.position.set(ex - 6.5 + cx, 1.1, ez + cz + 7.3 - 7.3); k.position.z = ez + cz; g.add(k);
    }
    b.box(marble, 6.6, 0.9, 4.8, ex - 6.5, 4.6, ez - 8.0);
  }
  // ---------- Propylaea (west gateway) and the Temple of Athena Nike ----------
  {
    const px = -175, pz = 18; const dor = column({ r: 0.78, h: 8.8, order: 'doric', seg: 28 });
    for (let s = 0; s < 4; s++) b.add(marble, prism(rectPoly(24, 20 - s).map(([x, z]) => [x + px + s * 0.6, z + pz]), -12 + s * 0.9 - 0, -11.1 + s * 0.9));
    const fy0 = -8.4;
    colonnade(b, marbleCol, dor, Array.from({ length: 6 }, (_, i) => [px - 9, fy0, pz - 8.4 + i * 3.36 + (i >= 3 ? 0.8 : 0) - (i < 3 ? 0.8 : 0)]));
    b.box(marble, 2.2, 2.6, 20, px - 9, fy0 + 8.8, pz); pediment(b, marble, { w: 20, h: 2.6, depth: 1.6, x: px - 9, y: fy0 + 11.4, z: pz, rotY: -Math.PI / 2 });
    b.box(marble, 18, 11, 1.4, px, fy0, pz - 10.5); b.box(marble, 18, 11, 1.4, px, fy0, pz + 10.5); b.box(marble, 1.4, 11, 20, px + 8, fy0, pz);
    b.box(marble, 15, 9, 12, px - 2, fy0, pz + 20); b.box(marble, 9, 7, 8, px - 5, fy0, pz - 18);
    // Nike temple on its bastion (SW)
    b.box(rock, 14, 14, 13, px - 14, -24, pz - 24);
    b.add(marble, prism(rectPoly(8.3, 5.6).map(([x, z]) => [x + px - 14, z + pz - 24]), -10, -9.4));
    colonnade(b, marbleCol, column({ r: 0.27, h: 4.1, order: 'ionic', seg: 20 }), [[-1.8, 0, 0], [-0.6, 0, 0], [0.6, 0, 0], [1.8, 0, 0]].map(([z]) => [px - 14 - 3.6, -9.4, pz - 24 + z]).concat([[-1.8], [-0.6], [0.6], [1.8]].map(([z]) => [px - 14 + 3.6, -9.4, pz - 24 + z])));
    b.box(marble, 4.6, 4.1, 4.4, px - 14, -9.4, pz - 24); b.box(marble, 8.6, 0.9, 5.8, px - 14, -5.3, pz - 24);
  }
  // ---------- the rock, Athens, olive & cypress trees ----------
  const land = radialTerrain({ rMax: 9000, rings: 300, segs: 360, power: 2.3, center: PC, heightFn: heightAt, layers: { low: 'dirt', mid: 'rock', rockSlope: 0.45, lowScale: 2, midScale: 1.5 } });
  land.material.color.set(0xeae2d2); g.add(land);
  const ath = city({ center: PC, rInner: 330, rOuter: 3000, block: 46, street: 12, seed: 47, hMin: 9, hMax: 24, tallChance: 0.012, tallMax: 60, density: 0.9,
    styles: [
      M.windows({ wall: '#e9e3d6', glass: '#33383d', floorH: 3.1, bayW: 3.2, winW: 2.2, winH: 1.7, seed: 48 }),
      M.windows({ wall: '#ddd3c0', glass: '#30373e', floorH: 3.0, bayW: 2.8, winW: 1.9, winH: 1.8, seed: 49 }),
      M.windows({ wall: '#f2efe8', glass: '#2c333a', floorH: 3.0, bayW: 3.4, winW: 2.4, winH: 1.6, seed: 50 }),
      M.windows({ wall: '#cfc4ae', glass: '#2b3036', floorH: 3.1, bayW: 3.0, winW: 2.0, winH: 1.8, seed: 51 }),
    ],
    groundMask: (x, z) => heightAt(x, z) < -63,
    exclude: (x, z) => { const y = heightAt(x, z); return y > -66 || Math.abs(heightAt(x + 30, z) - y) + Math.abs(heightAt(x, z + 30) - y) > 4; } });
  ath.position.y = -72 + 3; g.add(ath);
  // NB: city blocks sit on the mean plain; slopes around the rock are planted instead
  const slope = scatter(1600, { r0: 150, r1: 420, cx: PC[0], cz: PC[1], seed: 52, heightAt, test: (x, z) => { const y = heightAt(x, z); return y < -20 && y > -71; } });
  g.add(trees(slope, { kind: 'broadleaf', scale: 0.9, seed: 3, color: 0x6f7d4a }));
  g.add(trees(scatter(260, { r0: 150, r1: 420, cx: PC[0], cz: PC[1], seed: 53, heightAt, test: (x, z) => heightAt(x, z) < -30 }), { kind: 'cypress', scale: 1.1, seed: 4 }));

  b.finish({ group: g });
  return {
    group: g, ground: null,
    camera: { dist: 125, el: 9, az: 236, target: [-4, 6, 0], min: 12, max: 9000 },
    focus: new THREE.Box3(new THREE.Vector3(-36, -2, -17), new THREE.Vector3(36, 14, 17)), shadowRadius: 140, fogDensity: 1 / 7000, personAt: [-10, 0, -17.5],
  };
}
