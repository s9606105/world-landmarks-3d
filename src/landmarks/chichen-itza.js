// Chichén Itzá, Yucatán, Mexico. El Castillo (Temple of Kukulcán, c. 1000 AD): square base 55.3 m, nine stepped
// terraces of talud-tablero with recessed panels, four stairways of 91 steps (+ the top platform = 365), the north
// stair's balustrades ending in feathered-serpent heads; temple on top to ~30 m with a serpent-column portico on the
// north. Around the Great Plaza: Temple of the Warriors and the Group of the Thousand Columns (east), the Great
// Ballcourt with the Temple of the Jaguars (north-west), the Tzompantli, the Platforms of Venus and of the Eagles and
// Jaguars, the sacbe to the Sacred Cenote (north), the Osario and El Caracol observatory (south). Flat limestone
// plain under low scrub forest. North = +z, east = +x.
import * as THREE from 'three';
import { Builder, prism, frustum, lathe, beamMatrix } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2, rng } from '../lib/noise.js';

const SQ = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const DIRS = { N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2 };
const ub = new THREE.BoxGeometry(1, 1, 1);

// Open ground of the archaeological zone (everything else is scrub forest)
const CLEAR = [
  [-235, 235, -150, 150],     // Great Plaza, ballcourt, Warriors
  [95, 330, -190, 30],        // Thousand Columns
  [-12, 12, 140, 395],        // sacbe to the cenote
  [-150, 90, -520, -150],     // Osario / Caracol group
];
const CEN = [20, 440, 30];
function clearDist(x, z) {
  let d = 1e9;
  for (const [x0, x1, z0, z1] of CLEAR) { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); d = Math.min(d, Math.hypot(dx, dz)); }
  d = Math.min(d, Math.max(0, Math.hypot(x - CEN[0], z - CEN[1]) - 60));
  return d;
}

// Stepped Mesoamerican pyramid: talud + recessed tablero panels + cornice per terrace; stairs on the given sides.
function stepPyramid(b, mat, matP, { cx = 0, cz = 0, y0 = 0, base, top, levels, H, stairs = [], stairW = 8.8, steps = 91, panel = 2.6, stairOut = null, balMat = null }) {
  const hT = H / levels, inset = (base / 2 - top / 2) / levels;
  for (let i = 0; i < levels; i++) {
    const s = base / 2 - i * inset, y = y0 + i * hT;
    const tal = frustum(SQ, y, y + 0.42 * hT, s, s - 0.32, 'none'); tal.translate(cx, 0, cz); b.add(mat, tal);
    const tab = prism(SQ.map(([a, c]) => [a * (s - 0.5), c * (s - 0.5)]), y + 0.42 * hT, y + 0.86 * hT, 'none'); tab.translate(cx, 0, cz); b.add(matP, tab);
    const band = prism(SQ.map(([a, c]) => [a * (s - 0.22), c * (s - 0.22)]), y + 0.86 * hT, y + hT); band.translate(cx, 0, cz); b.add(mat, band);
    // pilasters framing the recessed panels
    const n = Math.max(2, Math.round(2 * (s - 0.5) / panel));
    for (const [dn, ang] of Object.entries(DIRS)) {
      for (let k = 0; k <= n; k++) {
        const t = -(s - 0.5) + k * 2 * (s - 0.5) / n;
        if (stairs.includes(dn) && Math.abs(t) < stairW / 2 + 1.2) continue;
        const g = new THREE.BoxGeometry(0.5, 0.44 * hT, 0.3).translate(t, y + 0.64 * hT, s - 0.36).rotateY(ang).translate(cx, 0, cz);
        b.add(mat, g);
      }
    }
  }
  const yTop = y0 + H, rTop = top / 2, run = stairOut ?? H;
  for (const dn of stairs) {
    const ang = DIRS[dn], rise = H / steps, tread = run / steps, rS = rTop + run;
    for (let k = 0; k < steps; k++) {
      const front = rS - k * tread, back = rTop - 0.5;
      const g = new THREE.BoxGeometry(stairW, rise, front - back).translate(0, y0 + (k + 0.5) * rise, (front + back) / 2).rotateY(ang).translate(cx, 0, cz);
      b.add(mat, g);
    }
    // alfardas (balustrades)
    for (const sx of [-1, 1]) {
      const x = sx * (stairW / 2 + 0.55);
      const m = beamMatrix([x, y0 + 0.35, rS + 0.2], [x, yTop + 0.45, rTop - 0.2], 1.1, 1.25);
      const g = ub.clone().applyMatrix4(m).rotateY(ang).translate(cx, 0, cz); b.add(balMat || mat, g);
      // fill under the balustrade down to the terraces
      const fill = new THREE.BufferGeometry();
      const P = [[x - 0.55, y0, rS + 0.2], [x - 0.55, yTop, rTop - 0.2], [x - 0.55, y0, rTop - 0.2], [x + 0.55, y0, rS + 0.2], [x + 0.55, yTop, rTop - 0.2], [x + 0.55, y0, rTop - 0.2]];
      fill.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); fill.setIndex([0, 2, 1, 3, 4, 5]); fill.computeVertexNormals();
      fill.rotateY(ang).translate(cx, 0, cz); b.add(mat, fill);
    }
  }
  return yTop;
}

// feathered-serpent head at the foot of a balustrade, facing +z (local)
function serpentHead(b, mat, dark, x, y, z, ang, cx = 0, cz = 0, s = 1) {
  const parts = [
    [1.6, 0.75, 2.6, 0, 0.38, 1.0, mat],     // lower jaw
    [1.7, 0.95, 2.4, 0, 1.25, 0.9, mat],     // upper jaw / snout
    [1.75, 1.6, 1.4, 0, 1.15, -0.4, mat],    // head mass
    [1.2, 0.35, 1.6, 0, 0.88, 1.4, dark],    // open mouth
    [0.22, 0.12, 1.1, 0, 0.82, 2.5, M.plain(0xa0582f)], // tongue
    [1.9, 0.3, 0.35, 0, 1.9, -0.1, mat],     // brow plume
    [0.32, 0.32, 0.2, 0.55, 1.55, 1.3, dark], [0.32, 0.32, 0.2, -0.55, 1.55, 1.3, dark], // eyes
    [0.18, 0.45, 0.18, 0.45, 0.6, 2.05, M.plain(0xe8e2d4)], [0.18, 0.45, 0.18, -0.45, 0.6, 2.05, M.plain(0xe8e2d4)], // fangs
  ];
  for (const [w, h, d, px, py, pz, m] of parts) b.add(m, new THREE.BoxGeometry(w * s, h * s, d * s).translate(px * s + x, py * s + y, pz * s + z).rotateY(ang).translate(cx, 0, cz));
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const lime = floodlit(M.stone({ color: '#bdb39d', bw: 0.7, bh: 0.32, cols: 5, mortar: 0.02, weather: 0.85, seed: 7101 }), '#ffd6a0', 0.32);
  const limeP = floodlit(M.stone({ color: '#a79c86', bw: 0.6, bh: 0.3, cols: 5, mortar: 0.025, weather: 0.95, seed: 7102 }), '#ffcf96', 0.26);
  const limeT = floodlit(M.stone({ color: '#b3a891', bw: 0.5, bh: 0.28, cols: 6, mortar: 0.02, weather: 0.9, seed: 7103 }), '#ffd6a0', 0.32);
  const ruin = floodlit(M.stone({ color: '#a89f8c', bw: 0.55, bh: 0.3, cols: 5, mortar: 0.03, weather: 1, seed: 7104 }), '#ffd09a', 0.2);
  const relief = M.stone({ color: '#9a8f79', bw: 0.3, bh: 0.25, cols: 7, mortar: 0.04, weather: 0.9, seed: 7105 });
  const dark = M.plain(0x15120e, { roughness: 1 });
  const dirt = M.ground('dirt', { c0: '#9c8466', c1: '#ad987a', c2: '#857058' });
  const rnd = rng(7110);

  // ================= El Castillo =================
  const yTop = stepPyramid(b, lime, limeP, { base: 55.3, top: 19.3, levels: 9, H: 24, stairs: ['N', 'E', 'S', 'W'], stairW: 8.8, steps: 91, panel: 2.5, stairOut: 22 });
  // north stair: serpent heads at the foot of both balustrades
  for (const sx of [-1, 1]) serpentHead(b, limeT, dark, sx * (8.8 / 2 + 0.55), 0, 9.65 + 22 + 0.3, 0);
  // temple
  const T = 6.4, yt = yTop + 0.45;
  b.add(lime, prism(SQ.map(([a, c]) => [a * (T + 0.6), c * (T + 0.6)]), yTop, yt));
  b.add(limeT, frustum(SQ, yt, yt + 2.95, T, T - 0.1, 'none'));
  b.add(limeT, prism(SQ.map(([a, c]) => [a * (T + 0.12), c * (T + 0.12)]), yt + 2.95, yt + 3.35));        // medial moulding
  b.add(relief, prism(SQ.map(([a, c]) => [a * (T - 0.02), c * (T - 0.02)]), yt + 3.35, yt + 5.0, 'none'));  // frieze
  b.add(limeT, prism(SQ.map(([a, c]) => [a * (T + 0.18), c * (T + 0.18)]), yt + 5.0, yt + 5.4));          // upper cornice
  b.add(limeT, prism(SQ.map(([a, c]) => [a * (T - 0.4), c * (T - 0.4)]), yt + 5.4, yt + 5.75));
  // frieze panels: Chac masks over the doors, stepped frets elsewhere
  for (const [dn, ang] of Object.entries(DIRS)) {
    for (let k = -2; k <= 2; k++) b.add(limeT, new THREE.BoxGeometry(1.5, 0.9, 0.25).translate(k * 2.5, yt + 4.15, T + 0.02).rotateY(ang));
    if (dn === 'N') {
      b.add(dark, new THREE.BoxGeometry(7.2, 2.55, 0.25).translate(0, yt + 1.28, T + 0.02));
      for (const sx of [-1.25, 1.25]) {
        b.add(limeT, new THREE.CylinderGeometry(0.42, 0.42, 2.55, 12).translate(sx, yt + 1.28, T + 0.35));
        b.add(limeT, new THREE.BoxGeometry(1.0, 0.9, 1.6).translate(sx, yt + 0.45, T + 1.0));   // serpent heads at column feet
        b.add(limeT, new THREE.BoxGeometry(1.3, 0.55, 1.5).translate(sx, yt + 2.75, T + 0.6));  // rattle tails holding the lintel
      }
      b.add(limeT, new THREE.BoxGeometry(7.8, 0.45, 0.5).translate(0, yt + 2.72, T + 0.15));
    } else {
      b.add(dark, new THREE.BoxGeometry(1.9, 2.45, 0.25).translate(0, yt + 1.23, T + 0.02).rotateY(ang));
      b.add(limeT, new THREE.BoxGeometry(2.4, 0.35, 0.45).translate(0, yt + 2.6, T + 0.1).rotateY(ang));
    }
  }
  // roof cresting stubs
  for (let k = -3; k <= 3; k++) for (const ang of Object.values(DIRS)) b.add(limeT, new THREE.BoxGeometry(0.7, 0.5, 0.5).translate(k * 1.7, yt + 6.0, T - 0.8).rotateY(ang));

  // ================= Temple of the Warriors (east) =================
  const WX = 150, WZ = 38;
  const yW = stepPyramid(b, ruin, limeP, { cx: WX, cz: WZ, base: 40, top: 24, levels: 4, H: 11.4, stairs: ['W'], stairW: 10, steps: 40, panel: 3.2, stairOut: 12 });
  // temple on top: low ruined walls, square pillars, serpent columns at the west door, Chac Mool
  const tw = 11; b.add(ruin, prism(rect(WX - tw, WX + tw, WZ - tw, WZ + tw), yW, yW + 0.5));
  for (const [x0, x1, z0, z1] of [[WX - tw, WX + tw, WZ - tw, WZ - tw + 1], [WX - tw, WX + tw, WZ + tw - 1, WZ + tw], [WX + tw - 1, WX + tw, WZ - tw, WZ + tw], [WX - tw, WX - tw + 1, WZ - tw, WZ - 3], [WX - tw, WX - tw + 1, WZ + 3, WZ + tw]]) b.add(ruin, prism(rect(x0, x1, z0, z1), yW + 0.5, yW + 2.4 + rnd() * 1.2));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b.box(ruin, 0.9, 3.6 - rnd() * 1.4, 0.9, WX - 7 + i * 3.5, yW + 0.5, WZ - 5.25 + j * 3.5);
  for (const sz of [-1.8, 1.8]) {
    b.add(limeT, new THREE.CylinderGeometry(0.45, 0.45, 3.2, 12).translate(WX - tw - 0.2, yW + 2.1, WZ + sz));
    b.add(limeT, new THREE.BoxGeometry(2.0, 1.0, 1.1).translate(WX - tw - 1.0, yW + 1.0, WZ + sz));
  }
  b.add(limeT, new THREE.BoxGeometry(1.0, 0.8, 1.7).translate(WX - tw - 3.5, yW + 0.9, WZ)); // Chac Mool
  b.add(limeT, new THREE.BoxGeometry(0.6, 0.55, 0.55).translate(WX - tw - 3.8, yW + 1.55, WZ - 0.55));
  // Hall of Columns in front (west) and the Thousand Columns colonnade (south)
  b.add(ruin, prism(rect(WX - 48, WX - 20, WZ - 30, WZ + 30), 0, 1.1));
  const col = (x, z, y, h) => { b.add(ruin, new THREE.CylinderGeometry(0.42, 0.45, h, 10).translate(x, y + h / 2, z)); b.box(ruin, 1.05, 0.35, 1.05, x, y + h, z); b.box(ruin, 1.1, 0.3, 1.1, x, y, z); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) { const h = 2.8 - (rnd() < 0.15 ? rnd() * 1.6 : rnd() * 0.3); b.box(ruin, 0.95, h, 0.95, WX - 44 + i * 6.5, 1.1, WZ - 27 + j * 3.6); }
  b.add(ruin, prism(rect(WX + 18, WX + 38, -150, WZ - 22), 0, 1.0));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 38; j++) col(WX + 20.5 + i * 4, WZ - 25 - j * 3.3, 1.0, 2.9 - rnd() * (rnd() < 0.2 ? 1.6 : 0.3));
  b.add(ruin, prism(rect(WX + 18, 325, -170, -150), 0, 1.0));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 34; j++) col(WX + 40 + j * 3.9, -167 + i * 4.6, 1.0, 2.9 - rnd() * (rnd() < 0.2 ? 1.6 : 0.3));
  // market & small platforms in the colonnade court
  stepPyramid(b, ruin, limeP, { cx: 265, cz: -95, base: 18, top: 12, levels: 2, H: 3.2, stairs: ['N'], stairW: 5, steps: 12, panel: 2.6, stairOut: 3.4 });

  // ================= Great Ballcourt (north-west) =================
  const BX = -160, BZ = 60, L = 96, gap = 30, ww = 11, wh = 8.2;
  for (const sx of [-1, 1]) {
    const xc = BX + sx * (gap / 2 + ww / 2);
    b.add(ruin, prism(rect(xc - ww / 2, xc + ww / 2, BZ - L / 2, BZ + L / 2), 0, wh));
    // sloped bench along the alley
    const xi = BX + sx * gap / 2;
    const bench = new THREE.BufferGeometry();
    const P = [[xi, 0, BZ - L / 2], [xi, 0, BZ + L / 2], [xi - sx * 2.2, 0, BZ + L / 2], [xi - sx * 2.2, 0, BZ - L / 2], [xi, 1.6, BZ - L / 2], [xi, 1.6, BZ + L / 2]];
    bench.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
    bench.setIndex(sx > 0 ? [3, 2, 5, 3, 5, 4] : [3, 4, 5, 3, 5, 2]); bench.computeVertexNormals(); b.add(limeP, bench);
    b.add(limeT, new THREE.TorusGeometry(0.75, 0.22, 10, 24).rotateY(Math.PI / 2).translate(xi - sx * 0.25, 6.6, BZ));
    b.add(limeT, new THREE.BoxGeometry(0.5, 0.5, 2.0).translate(xi + sx * 0.05, 6.6, BZ));
  }
  // Temple of the Jaguars on the east wall (south end), facing the plaza
  const JX = BX + gap / 2 + ww / 2, JZ = BZ - 30;
  b.add(ruin, prism(rect(JX - 5, JX + 5, JZ - 7, JZ + 7), wh, wh + 4.8));
  b.add(relief, prism(rect(JX - 5.1, JX + 5.1, JZ - 7.1, JZ + 7.1), wh + 3.0, wh + 4.6, 'none'));
  b.add(dark, new THREE.BoxGeometry(0.2, 2.2, 6).translate(JX + 5.02, wh + 1.1, JZ));
  for (const sz of [-1.4, 1.4]) b.add(limeT, new THREE.CylinderGeometry(0.4, 0.4, 2.3, 10).translate(JX + 5.3, wh + 1.15, JZ + sz));
  b.add(ruin, prism(rect(JX + 5.5, JX + 16, JZ - 8, JZ + 8), 0, 3.0)); // lower Jaguar temple (plaza side)
  // end temples
  b.add(ruin, prism(rect(BX - 7, BX + 7, BZ + L / 2 + 22, BZ + L / 2 + 32), 0, 3.2));
  b.add(ruin, prism(rect(BX - 5, BX + 5, BZ + L / 2 + 24, BZ + L / 2 + 31), 3.2, 7.4));
  b.add(ruin, prism(rect(BX - 15, BX + 15, BZ - L / 2 - 30, BZ - L / 2 - 20), 0, 2.4));
  for (let i = 0; i < 7; i++) b.box(ruin, 0.8, 3.4, 0.8, BX - 12 + i * 4, 2.4, BZ - L / 2 - 21.5);
  // playing field
  b.add(dirt, prism(rect(BX - gap / 2 - ww, BX + gap / 2 + ww, BZ - L / 2 - 20, BZ + L / 2 + 22), 0, 0.06, 'top'));

  // ================= Plaza platforms =================
  b.add(ruin, prism(rect(-110, -55, 82, 96), 0, 1.8));                 // Tzompantli
  for (let i = 0; i < 18; i++) b.box(relief, 2.6, 1.3, 0.12, -108.5 + i * 3, 0.25, 81.95);
  stepPyramid(b, ruin, limeP, { cx: -45, cz: 115, base: 15, top: 11, levels: 2, H: 2.6, stairs: ['N', 'E', 'S', 'W'], stairW: 3.6, steps: 10, panel: 2.2, stairOut: 2.6 }); // Eagles & Jaguars
  stepPyramid(b, ruin, limeP, { cx: 0, cz: 100, base: 25, top: 20, levels: 2, H: 4, stairs: ['N', 'E', 'S', 'W'], stairW: 5, steps: 14, panel: 2.6, stairOut: 4 });       // Venus
  // sacbe and the Sacred Cenote
  b.add(dirt, prism(rect(-5, 5, 115, CEN[1] - 34), 0, 0.35));
  b.add(ruin, prism(rect(-6, 6, CEN[1] - 46, CEN[1] - 34), 0, 1.2));
  const cw = M.stone({ color: '#9b927f', bw: 1.4, bh: 0.6, cols: 3, mortar: 0.02, weather: 1, seed: 7106 }); cw.side = THREE.DoubleSide;
  b.add(cw, lathe([[CEN[2] + 1.5, -22], [CEN[2], -12], [CEN[2] - 0.6, -2], [CEN[2] + 0.3, 0.2]], 48).translate(CEN[0], 0, CEN[1]));
  const lip = new THREE.RingGeometry(CEN[2] + 0.2, CEN[2] + 16, 48, 2).rotateX(-Math.PI / 2).translate(CEN[0], 0.25, CEN[1]);
  b.add(M.ground('rock', { c0: '#8f8676', c1: '#a59c8a' }), lip);
  b.add(ruin, prism(rect(CEN[0] - 4, CEN[0] + 4, CEN[1] - CEN[2] - 4, CEN[1] - CEN[2] + 2), 0, 2.2)); // small sweat-bath ruin on the rim

  // ================= Osario & El Caracol (south) =================
  stepPyramid(b, ruin, limeP, { cx: 25, cz: -300, base: 31, top: 11, levels: 9, H: 9.5, stairs: ['N', 'E', 'S', 'W'], stairW: 4.2, steps: 36, panel: 2.2, stairOut: 9.5 });
  b.add(ruin, prism(rect(20, 30, -305, -295), 9.5, 12.5));
  const CX = -80, CZ = -440;
  b.add(ruin, prism(rect(CX - 26, CX + 26, CZ - 33, CZ + 33), 0, 6));
  b.add(ruin, prism(rect(CX - 34, CX - 26, CZ - 6, CZ + 6), 0, 0.6));
  for (let k = 0; k < 22; k++) b.box(ruin, 0.36 * (22 - k), 0.28, 9, CX - 26 - 0.18 * (22 - k), k * 0.27, CZ);
  b.add(ruin, prism(rect(CX - 12, CX + 12, CZ - 12, CZ + 12), 6, 10));
  b.add(ruin, lathe([[7.2, 10], [7.2, 11.6], [6.4, 11.6], [6.4, 13.2], [5.7, 13.2], [5.6, 17.4], [5.9, 17.5], [5.9, 18.1], [5.3, 18.2], [4.4, 18.3], [4.3, 21.4], [3.2, 22.4], [0, 22.6]], 40).translate(CX, 0, CZ));
  for (const a of [0.3, 1.9, 3.5]) b.add(dark, new THREE.BoxGeometry(0.9, 1.0, 0.4).translate(0, 20, 4.35).rotateY(a).translate(CX, 0, CZ));
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.add(dark, new THREE.BoxGeometry(1.2, 2.0, 0.4).translate(0, 14.2, 5.6).rotateY(a).translate(CX, 0, CZ));

  // ================= paths =================
  for (const [x0, x1, z0, z1] of [[-3, 3, -150, -30], [-3, 3, 30, 115], [30, 100, -4, 4], [-140, -30, -4, 4], [-60, -40, -440, -150], [-55, 25, -280, -272]]) b.add(dirt, prism(rect(x0, x1, z0, z1), 0, 0.05, 'top'));

  b.finish({ group: g });

  // ground: open plaza lawn, scrub-forest canopy beyond
  const land = radialTerrain({ rMax: 14000, rings: 260, segs: 320, power: 2.3, heightFn: (x, z) => {
    const dc = Math.hypot(x - CEN[0], z - CEN[1]);
    if (dc < CEN[2] + 10) return -22;
    if (dc < CEN[2] + 18) return -22 + 22 * (dc - CEN[2] - 10) / 8;
    const d = clearDist(x, z); const ramp = Math.min(1, Math.max(0, (d - 18) / 40));
    return ramp * (9 + 4 * fbm2(x / 60, z / 60, 3)) + 0.15 * fbm2(x / 25, z / 25, 2);
  }, layers: { low: 'lawn', mid: 'lawn', high: 'forest', snowLine: 5, snowBlend: 3, rockSlope: 9, lowScale: 1.5 } });
  land.material.color.set(0xb9bf8e); g.add(land);
  // forest edge and tree clumps in the zone
  const edge = scatter(4200, { r0: 0, r1: 650, seed: 7120, test: (x, z) => { const d = clearDist(x, z); return d > 2 && d < 90 && Math.hypot(x - CEN[0], z - CEN[1]) > CEN[2] + 18; } });
  g.add(trees(edge.slice(0, 2600), { kind: 'broadleaf', scale: 1.7, seed: 7121, color: 0x4a6a2c }));
  g.add(trees(edge.slice(2600), { kind: 'broadleaf', scale: 2.2, seed: 7122, color: 0x3c5c26 }));
  const inner = scatter(160, { r0: 70, r1: 520, seed: 7123, test: (x, z) => clearDist(x, z) === 0 && Math.abs(x) > 45 && !(x > 100 && x < 330 && z < 75 && z > -200) && !(x < -110 && x > -210 && z > -10 && z < 170) && !(Math.abs(x) < 20 && z > 80) });
  g.add(trees(inner, { kind: 'broadleaf', scale: 1.5, seed: 7124, color: 0x557a32 }));

  return {
    group: g, ground: null,
    water: { size: 70, x: CEN[0], z: CEN[1], y: -18.5, color: 0x2f5a4c, distortion: 0.6 },
    camera: { dist: 112, el: 5, az: 320, target: [0, 13, 0], min: 15, max: 5000, fov: 44 },
    focus: new THREE.Box3(new THREE.Vector3(-28, 0, -28), new THREE.Vector3(28, 30, 32)),
    shadowRadius: 230, fogDensity: 1 / 3400, personAt: [7, 0, 34],
  };
}
