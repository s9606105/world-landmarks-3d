// Eiffel Tower (1889): 300 m structure (330 m with antennas), 125 m square base, four lattice-girder legs on 25 m feet
// converging into one shaft; 1st platform 57.6 m, 2nd 115.7 m, 3rd 276.1 m; decorative arches between the legs;
// puddled iron painted "Eiffel Tower brown". Paris: Seine and Pont d'Iéna to the NW, Champ de Mars to the SE.
import * as THREE from 'three';
import { Builder, beamMatrix, unitBox, lathe, rectPoly, prism } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { quadLattice, squareLattice, floodlit } from '../lib/lattice.js';
import { trees, rowPoints } from '../lib/env.js';
import { parisCity } from '../lib/paris.js';

const W = (y) => 4.2 + 58.3 * Math.exp(-y / 92);       // outer half-width of the tower
const LEG = (y) => Math.max(0, 25 - 0.118 * y - 0.00002 * y * y); // leg width
const MERGE = 182;

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const iron = floodlit(M.paint('#5e4a38', { roughness: 0.62 }), 0xffb04a, 1.1);
  const ironDark = floodlit(M.paint('#4e3f31', { roughness: 0.65 }), 0xffa040, 0.9);
  // four legs, each a lattice pillar (outer corner, inner corner and two side corners)
  const levels = []; for (let y = 0; y < MERGE; y += y < 60 ? 5 : 6.5) levels.push(y); levels.push(MERGE);
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const cornersAt = (y) => { const w = W(y), L = Math.min(LEG(y), w); const i = w - L; return [[sx * i, sz * i], [sx * w, sz * i], [sx * w, sz * w], [sx * i, sz * w]]; };
    quadLattice(b, { levels, cornersAt, mat: iron, legW: (y) => (y < 60 ? 1.6 : 1.1), braceW: (y) => (y < 60 ? 0.42 : 0.32), panelsAt: (y, d) => Math.max(1, Math.round(d / 4.5)) });
  }
  // upper shaft
  const up = []; for (let y = MERGE; y < 276; y += 6.5) up.push(y); up.push(276);
  squareLattice(b, { levels: up, half: W, matAt: () => iron, legW: () => 1.0, braceW: () => 0.28, panelsAt: (y) => Math.max(1, Math.round(W(y) * 2 / 4)) });
  const top = []; for (let y = 276; y <= 300; y += 4) top.push(y);
  squareLattice(b, { levels: top, half: (y) => W(276) * (1 - (y - 276) / 24 * 0.55), matAt: () => iron, legW: () => 0.7, braceW: () => 0.22 });
  // decorative arches below the 1st platform (one per face)
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2);
    for (const off of [0, 1.6]) {
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI; const x = Math.cos(t) * (W(0) - LEG(0) + 2); const yy = Math.sin(t) * 39; const span = W(yy) - LEG(yy); pts.push(new THREE.Vector3(Math.cos(t) * Math.max(span, Math.abs(x) * 0) * 0.98 + 0 * x, yy, 0)); }
      // place arch in the face plane z = W(y) (follows the sloping face)
      const arched = pts.map(p => new THREE.Vector3(p.x, p.y, W(p.y) - LEG(p.y) * 0.15 - off));
      b.add(iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arched), 80, 0.75, 6), { matrix: m });
    }
    // lattice spandrel ribs above the arch
    for (let i = -6; i <= 6; i++) { const x = i * (W(39) - LEG(39)) / 6.5; const yA = 39 * Math.sqrt(Math.max(0, 1 - (x / (W(0) - LEG(0))) ** 2)); if (yA > 55) continue; b.add(iron, new THREE.BoxGeometry(0.35, 56 - yA, 0.35).translate(x, yA + (56 - yA) / 2, W(48) - LEG(48) * 0.15), { matrix: m }); }
  }
  // platforms
  const glassP = M.windows({ wall: '#5f5042', glass: '#33414a', frame: '#7a6a58', floorH: 5.5, bayW: 3, winW: 2.6, winH: 3.6, sill: 1, lit: 0.85, seed: 11 });
  const plat = (y, h, half, band) => {
    b.add(ironDark, prism(rectPoly(half * 2 + 2, half * 2 + 2), y - 1.5, y), { uv: 'keep' });
    if (band) { b.add(glassP, prism(rectPoly(half * 2 - 1, half * 2 - 1), y, y + h).clone(), { uv: 'box' }); }
    b.add(ironDark, prism(rectPoly(half * 2 + 2.6, half * 2 + 2.6), y + h, y + h + 1.2), { uv: 'keep' });
    // perimeter gallery railing
    for (const s of [-1, 1]) for (const ax of [0, 1]) { const len = half * 2 + 2.6; const gm = new THREE.BoxGeometry(ax ? 0.2 : len, 1.4, ax ? len : 0.2); gm.translate(ax ? s * (half + 1.3) : 0, y + h + 1.9, ax ? 0 : s * (half + 1.3)); b.add(ironDark, gm); }
  };
  // 1st floor: hollow ring of glazed pavilions around the opening
  const h1 = W(57.6);
  for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2); b.add(glassP, new THREE.BoxGeometry(h1 * 2 - 2, 6.5, 9).translate(0, 57.6 + 3.25, h1 - 4.5), { matrix: m, uv: 'box' }); b.add(ironDark, new THREE.BoxGeometry(h1 * 2 + 2, 1.5, 12).translate(0, 57.6 - 0.75, h1 - 5), { matrix: m }); b.add(ironDark, new THREE.BoxGeometry(h1 * 2 + 3, 1.0, 12.5).translate(0, 57.6 + 7, h1 - 5), { matrix: m }); }
  plat(115.7, 4.5, W(116) - 1, true);
  plat(276.1, 5, 7.5, true);
  // campanile, lighthouse beacon & antennas
  b.add(ironDark, lathe([[5, 282], [5, 288], [3.2, 292], [2.4, 300]], 4, Math.PI / 4), { uv: 'keep' });
  b.add(M.metal('#c9ccd0'), lathe([[1.4, 300], [1.2, 310], [0.6, 320], [0.25, 330]], 12), { uv: 'keep' });
  const beacon = M.emissive(0xfff0c8, 3); beacon.userData.dayGlow = 0.15; b.add(beacon, new THREE.CylinderGeometry(1.5, 1.5, 2.5, 16).translate(0, 296, 0));
  // leg feet: masonry piers
  const stoneM = M.stone({ color: '#b9b0a0', seed: 31 });
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) b.box(stoneM, 26, 2.5, 26, sx * (W(0) - 12.5), -0.5, sz * (W(0) - 12.5));
  b.finish({ group: g });

  // Paris: Haussmann blocks (cream limestone, ~22 m), Champ de Mars to +z, Seine to −z
  g.add(parisCity({ rInner: 280, rOuter: 2600, seed: 121, exclude: (x, z) => (Math.abs(x) < 160 && z > -120 && z < 1100) || (z < -140 && z > -300) }));
  g.add(trees(rowPoints(-130, 90, -130, 1000, 12), { kind: 'broadleaf', scale: 1.5 })); g.add(trees(rowPoints(130, 90, 130, 1000, 12), { kind: 'broadleaf', scale: 1.5 }));
  g.add(trees(rowPoints(-2000, -132, 2000, -132, 13), { kind: 'broadleaf', scale: 1.4 }));
  // Seine quays and Pont d'Iéna
  const quay = M.stone({ color: '#b8ad9a', seed: 41 }); const rb = new Builder();
  rb.box(quay, 5000, 1.0, 4, 0, 0, -152); rb.box(quay, 5000, 1.0, 4, 0, 0, -288);
  rb.box(quay, 35, 1.6, 140, 0, 0.3, -220); for (const z of [-185, -220, -255]) rb.box(quay, 36, 7, 4, 0, -6, z);
  // gravel paths of the Champ de Mars
  rb.box(M.ground('paving'), 70, 0.08, 900, 0, 0.02, 560);
  g.add(rb.finish());
  return { group: g, ground: { kind: 'lawn' }, water: { size: 5000, sizeZ: 132, y: 0.25, x: 0, z: -220, color: 0x3b524f, distortion: 0.6 }, camera: { dist: 560, el: 9, az: 200, target: [0, 135, 0], max: 6000 }, focus: new THREE.Box3(new THREE.Vector3(-63, 0, -63), new THREE.Vector3(63, 330, 63)), shadowRadius: 380, fogDensity: 1 / 5500, personAt: [0, 0, 70] };
}
