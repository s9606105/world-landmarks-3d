// Hungarian Parliament Building, Budapest (Imre Steindl, 1885–1904) — Gothic Revival, 268 m along the Danube, 123 m deep,
// central dome 96 m (16-sided drum ringed with pinnacles, ribbed dome, spire). Symmetric wings: the former Upper and Lower
// House chambers under steep roofs either side of the dome; a long arcaded river facade of white limestone with 365
// spires and turrets; red-tile roofs. The main entrance faces Kossuth Square (east) between two slender towers.
// Authoring frame: the Danube is to the west (−x); the long axis runs north–south (z).
import * as THREE from 'three';
import { Builder, lathe, loft, rectPoly, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { lancetAt } from '../lib/gothic.js';
import { trees, rowPoints } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const lime = floodlit(M.stone({ color: '#ece5d4', bw: 1.2, bh: 0.55, cols: 3, mortar: 0.004, weather: 0.25, seed: 51 }), 0xffd9a0, 0.85);
  const limeL = floodlit(M.plaster('#f1ebdd'), 0xffd9a0, 0.8);
  const tile = floodlit(M.roof('#8a3a2a'), 0xff9a70, 0.25);
  const domeM = floodlit(M.roof('#7d3222'), 0xff9a70, 0.3);
  const dark = M.plain(0x252a30, { roughness: 0.4 });
  const L = 268, D = 123, X0 = -61.5; // river facade at x = −61.5
  const H = 24;
  // ---------- pinnacles (instanced): slender octagonal shaft + crocketed spire ----------
  const pin = (h) => { const s = lathe([[0.55, 0], [0.55, h * 0.55], [0.7, h * 0.58], [0.6, h * 0.62], [0.01, h]], 8); return s; };
  const P1 = pin(9), P2 = pin(15), P3 = pin(26); const m1 = [], m2 = [], m3 = [];
  const at = (arr, x, y, z) => arr.push(new THREE.Matrix4().makeTranslation(x, y, z));
  // ---------- main body: river range, rear range, linking wings around courtyards ----------
  const wing = (x, z, w, d, h, ridge, ridgeAlongZ) => {
    b.box(lime, w, h, d, x, 0, z);
    const rl = ridgeAlongZ ? d : w, rw = ridgeAlongZ ? w : d;
    const r = loft([{ y: h, poly: rectPoly(ridgeAlongZ ? rw + 0.6 : rl + 0.6, ridgeAlongZ ? rl + 0.6 : rw + 0.6) }, { y: h + ridge, poly: rectPoly(ridgeAlongZ ? 0.4 : Math.max(0.4, rl - rw), ridgeAlongZ ? Math.max(0.4, rl - rw) : 0.4) }], { caps: 'none' });
    r.translate(x, 0, z); b.add(tile, r);
    b.box(limeL, w + 0.8, 1.0, d + 0.8, x, h - 1, z);
  };
  wing(X0 + 11, 0, 22, L, H, 9, true); // river range
  wing(X0 + D - 12, 0, 24, L - 40, H, 9, true); // rear range
  for (const z of [-L / 2 + 10, -66, 66, L / 2 - 10]) wing(X0 + D / 2, z, D - 30, 20, H, 8, false);
  wing(X0 + D / 2, 0, D - 30, 46, H, 8, false); // dome hall block
  // the two chamber halls (former Upper and Lower Houses) with tall roofs
  for (const s of [-1, 1]) {
    wing(X0 + 50, s * 44, 44, 34, H + 6, 20, false);
    // river-facing gable front of the chamber pavilion with a great traceried window
    b.add(lime, loft([{ y: H + 6, poly: rectPoly(4, 34) }, { y: H + 22, poly: rectPoly(4, 1) }], { caps: 'both' }).translate(X0 + 27, 0, s * 44));
    b.add(dark, lancetAt(9, 13, X0 + 24.9, H - 6, s * 44, '-x'));
    for (const dz of [-17, 17]) { at(m3, X0 + 27, H + 6, s * 44 + dz); }
  }
  // ---------- river facade: arcaded ground floor, rows of lancet windows, projecting pavilions ----------
  const fx = X0 - 0.1;
  for (let z = -L / 2 + 4; z <= L / 2 - 4; z += 4.4) {
    if (Math.abs(Math.abs(z) - 44) < 18) continue;
    b.add(dark, lancetAt(1.8, 4.2, fx, 3, z, '-x')); b.add(dark, lancetAt(1.6, 3.6, fx, 11, z, '-x')); b.add(dark, lancetAt(1.5, 3.0, fx, 17.5, z, '-x'));
    b.box(limeL, 1.2, H + 0.6, 0.7, fx - 0.3, 0, z + 2.2); // buttress / pilaster strips
    at(m1, fx - 0.3, H + 0.6, z + 2.2);
  }
  // corner and central pavilions on the river front, each with a pair of tall turrets
  for (const z of [-L / 2 + 8, -86, 86, L / 2 - 8, -20, 20]) {
    b.box(lime, 6, H + 8, 14, X0 - 2.5, 0, z);
    b.add(tile, loft([{ y: H + 8, poly: rectPoly(6.6, 14.6) }, { y: H + 20, poly: rectPoly(0.4, 0.4) }], { caps: 'none' }).translate(X0 - 2.5, 0, z));
    for (const dz of [-7.4, 7.4]) { b.add(lime, new THREE.CylinderGeometry(1.4, 1.4, H + 12, 8).translate(X0 - 5.2, (H + 12) / 2, z + dz)); at(m2, X0 - 5.2, H + 12, z + dz); }
  }
  // roofline pinnacles along the rear range and the cross wings
  for (let z = -L / 2 + 26; z <= L / 2 - 26; z += 8) { at(m1, X0 + D - 23.5, H + 0.6, z); at(m1, X0 + D - 0.5, H + 0.6, z); }
  for (const z of [-L / 2 + 10, -66, 66, L / 2 - 10]) for (let x = X0 + 26; x < X0 + D - 24; x += 9) { at(m1, x, H + 0.6, z - 10.3); at(m1, x, H + 0.6, z + 10.3); }
  // ---------- main entrance on Kossuth Square (east), flanking towers ----------
  b.box(lime, 14, H + 6, 34, X0 + D + 5, 0, 0);
  for (let i = 0; i < 8; i++) b.box(lime, 8 + i * 1.6, 0.7, 26 - i * 0.6, X0 + D + 12 + (7 - i) * 0.8, i * 0.7, 0); // grand stair
  for (const s of [-1, 1]) { b.add(lime, loft([{ y: 0, poly: regPoly(8, 3.4, Math.PI / 8) }, { y: 58, poly: regPoly(8, 3.0, Math.PI / 8) }], { caps: 'both' }).translate(X0 + D + 7, 0, s * 14)); at(m3, X0 + D + 7, 58, s * 14); b.add(dark, lancetAt(1.4, 5, X0 + D + 10.3, 44, s * 14, '+x')); }
  b.add(dark, lancetAt(5, 10, X0 + D + 12.1, 6, 0, '+x'));
  // ---------- the dome ----------
  const DX = X0 + D / 2, Hd = 96;
  b.add(lime, loft([{ y: H, poly: regPoly(16, 19.5, Math.PI / 16) }, { y: 52, poly: regPoly(16, 18.5, Math.PI / 16) }], { caps: 'both' }).translate(DX, 0, 0)); // 16-sided drum
  for (let k = 0; k < 16; k++) {
    const a = (k + 0.5) / 16 * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a);
    const w = new THREE.BoxGeometry(0.4, 12, 3.6).translate(18.7, 38, 0).rotateY(-a).translate(DX, 0, 0); b.add(dark, w);
    const c = k / 16 * Math.PI * 2; at(m2, DX + Math.cos(c) * 19.8, 52, Math.sin(c) * 19.8);
    b.add(limeL, new THREE.BoxGeometry(1.2, 28, 1.2).translate(DX + Math.cos(c) * 19.6, H + 14, Math.sin(c) * 19.6));
    b.add(lime, new THREE.ConeGeometry(2.2, 5, 4).scale(0.35, 1, 1).rotateY(-a).translate(DX + ca * 19, 52.4 + 2.5, sa * 19)); // gablets
  }
  const prof = []; for (let i = 0; i <= 20; i++) { const t = i / 20; prof.push([17.8 * Math.cos(t * Math.PI / 2) ** 0.85 + 0.6 * (1 - t), 52 + 31 * Math.sin(t * Math.PI / 2) ** 1.1]); }
  const dome = lathe(prof, 16); dome.rotateY(Math.PI / 16); b.add(domeM, dome.translate(DX, 0, 0));
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const pts = prof.map(([r, y]) => new THREE.Vector3(DX + Math.cos(a) * (r + 0.25), y, Math.sin(a) * (r + 0.25))); b.add(limeL, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.4, 4)); }
  b.add(lime, new THREE.CylinderGeometry(2.4, 3.0, 7, 16).translate(DX, 86, 0)); // lantern
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; b.add(dark, new THREE.BoxGeometry(0.3, 4, 0.9).translate(2.55, 86, 0).rotateY(-a).translate(DX, 0, 0)); }
  b.add(domeM, new THREE.ConeGeometry(2.6, 6.5, 16).translate(DX, 92.75, 0));
  b.add(M.gold('#d7b354'), new THREE.CylinderGeometry(0.12, 0.2, 2.2, 6).translate(DX, 96.8, 0));
  // instanced pinnacles
  b.inst(limeL, P1, m1); b.inst(limeL, P2, m2); b.inst(limeL, P3, m3);
  // ---------- embankment, Danube, Kossuth Square ----------
  b.box(M.stone({ color: '#a39d92', bw: 1.4, bh: 0.7, seed: 7 }), 30, 7.2, 3000, X0 - 22, -7, 0); // Pest embankment
  const land = M.ground('asphalt', { c0: '#6f6f70', c1: '#7b7b7c', c2: '#626263' });
  b.box(land, 3000, 6, 3000, X0 - 8 + 1500, -6.02, 0, 0, { scale: 0.25 }); b.box(land, 2000, 6, 3000, -480 - 1000, -6.02, 0, 0, { scale: 0.25 }); // Pest and Buda banks
  b.box(M.ground('paving', { c0: '#8d8a84', c1: '#9c9992', c2: '#7c7974' }), 150, 0.3, 300, X0 + D + 80, -0.25, 0, 0, { scale: 0.5 });
  b.finish({ group: g });
  g.add(trees(rowPoints(X0 + D + 40, -120, X0 + D + 40, 120, 12), { kind: 'broadleaf', scale: 1.3 }));
  return {
    group: g, ground: null,
    water: { size: 600, sizeZ: 6000, x: -280, z: 0, y: -3.6, color: 0x36525c, distortion: 2.2, wave: 2 },
    camera: { dist: 390, el: 6, az: 262, target: [-10, 40, 0], max: 5000, portrait: { dist: 470, el: 7, az: 258, target: [-10, 46, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-66, 0, -135), new THREE.Vector3(76, 97, 135)), shadowRadius: 320, fogDensity: 1 / 5200, personAt: [X0 - 12, 0.2, 30], nightBoost: 1.3,
  };
}
