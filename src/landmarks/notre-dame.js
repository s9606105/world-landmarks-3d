// Notre-Dame de Paris (1163–1345, restored 2019–2024): 128 m long, 48 m wide; vault 33 m, roof ridge 43 m.
// West front 41 m wide with three portals, Gallery of Kings (28 statues), 9.6 m west rose, grand gallery and twin
// 69 m flat-topped towers. Transept roses (13 m), 96 m lead spire at the crossing, chevet with flying buttresses.
// Site: Île de la Cité, Seine on both sides (quays ~5 m below street level), parvis to the west.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { lancetAt, gableX, rose, flyer } from '../lib/gothic.js';
import { floodlit } from '../lib/lattice.js';
import { trees, rowPoints, scatter } from '../lib/env.js';
import { parisCity } from '../lib/paris.js';
import { rng } from '../lib/noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(9);
  const st = floodlit(M.stone({ color: '#d8cdb4', bw: 1.1, bh: 0.5, cols: 4, mortar: 0.006, weather: 0.2, seed: 71 }), 0xffdcae, 0.5);
  const st2 = floodlit(M.stone({ color: '#cbbfa6', bw: 0.8, bh: 0.45, cols: 3, weather: 0.25, seed: 72 }), 0xffdcae, 0.5);
  const lead = M.metal('#565b60', { roughness: 0.72 });
  const glass = M.plain('#1c2232', { roughness: 0.55, metalness: 0.1 }); glass.emissive = new THREE.Color(0x5a63c8); glass.emissiveIntensity = 0; glass.userData.night = 0.45;
  const wood = M.wood('#4a3424');
  const X0 = -64, XT = -49, XA = 40;   // west front, back of towers, apse start
  // ---- nave & choir ----
  b.box(st, XA - XT, 33, 13, (XA + XT) / 2, 0, 0);                       // central vessel
  for (const s of [-1, 1]) {
    b.box(st, XA - XT, 21, 7.2, (XA + XT) / 2, 0, s * 9.9);              // inner aisle + gallery
    b.box(st, XA - XT, 11.5, 6.6, (XA + XT) / 2, 0, s * 16.8);            // outer aisle
    b.box(st2, XA - XT, 10, 4, (XA + XT) / 2, 0, s * 22);                 // side chapels
    b.add(lead, gableX(XA - XT, 7.6, 2.2, (XA + XT) / 2, 21, s * 9.9)); b.add(lead, gableX(XA - XT, 7, 1.6, (XA + XT) / 2, 11.5, s * 16.8));
    b.add(lead, gableX(XA - XT, 4.2, 1, (XA + XT) / 2, 10, s * 22));
  }
  b.box(st2, XA - XT + 1, 1.2, 14.4, (XA + XT) / 2, 32.6, 0);           // cornice
  b.add(lead, gableX(XA - XT, 14.2, 10.2, (XA + XT) / 2, 33.6, 0));      // great lead roof ("la forêt")
  b.box(lead, XA - XT, 0.5, 0.5, (XA + XT) / 2, 43.8, 0);                // ridge crest
  // ---- transept with rose windows ----
  const TX = 9;
  b.box(st, 14, 33, 48.4, TX, 0, 0); b.box(st2, 15, 1.2, 49.4, TX, 32.6, 0);
  const tr = gableX(48.4, 14.2, 10.2, 0, 33.6, 0); tr.rotateY(Math.PI / 2); tr.translate(TX, 0, 0); b.add(lead, tr);
  for (const s of [-1, 1]) {
    const gf = new THREE.Shape(); gf.moveTo(-7.4, 0); gf.lineTo(7.4, 0); gf.lineTo(0, 12); gf.lineTo(-7.4, 0);
    const gg = new THREE.ExtrudeGeometry(gf, { depth: 1.2, bevelEnabled: false }); gg.translate(TX, 33.4, s * 24.6 - 0.6); b.add(st2, gg);
    rose(b, glass, st2, { x: TX, y: 22, z: s * 24.35, r: 6.5, dir: s > 0 ? '+z' : '-z', spokes: 24 });
    for (const dz of [-1, 1]) b.box(st2, 2.2, 46, 2.6, TX + dz * 6.8, 0, s * 24.4);   // corner buttresses
    for (const dz of [-1, 1]) b.add(st2, new THREE.ConeGeometry(1.2, 6, 8).translate(TX + dz * 6.8, 49, s * 24.4));
    b.add(glass, lancetAt(9, 8, TX, 4, s * 24.3, s > 0 ? '+z' : '-z'));            // portal
  }
  // ---- chevet (apse) ----
  const half = (r, h, y = 0) => new THREE.CylinderGeometry(r, r, h, 28, 1, false, 0, Math.PI).translate(XA, y + h / 2, 0);
  b.add(st, half(6.5, 33)); b.add(st, half(13.5, 21)); b.add(st, half(20.2, 11.5)); b.add(st2, half(24, 10));
  b.add(lead, new THREE.ConeGeometry(7.1, 10.2, 28, 1, false, 0, Math.PI).translate(XA, 38.7, 0));
  b.add(lead, new THREE.ConeGeometry(14, 2.4, 28, 1, false, 0, Math.PI).translate(XA, 22.2, 0));
  b.add(lead, new THREE.ConeGeometry(20.8, 1.8, 28, 1, false, 0, Math.PI).translate(XA, 12.4, 0));
  // ---- clerestory & aisle windows (lancets) ----
  for (let x = XT + 4; x < XA - 2; x += 6.6) {
    if (Math.abs(x - TX) < 8) continue;
    for (const s of [-1, 1]) {
      const dir = s > 0 ? '+z' : '-z';
      b.add(glass, lancetAt(2.6, 7.5, x - 1.5, 24.5, s * 6.55, dir)); b.add(glass, lancetAt(2.6, 7.5, x + 1.5, 24.5, s * 6.55, dir));
      b.add(glass, lancetAt(3.6, 5.5, x, 3, s * 24.05, dir));
      // flying buttresses: outer pier → intermediate pier → clerestory
      const pz = s * 24.8; b.box(st2, 2, 22, 3, x + 3.3, 0, pz); b.add(st2, new THREE.ConeGeometry(1.1, 6, 8).translate(x + 3.3, 25, pz));
      b.box(st2, 1.6, 23, 2.2, x + 3.3, 0, s * 13.6); b.add(st2, new THREE.ConeGeometry(0.9, 4.5, 8).translate(x + 3.3, 25.2, s * 13.6));
      flyer(b, st2, V(x + 3.3, 20.5, pz), V(x + 3.3, 22.5, s * 13.6), 0.42, 0.12);
      flyer(b, st2, V(x + 3.3, 22.5, s * 13.6), V(x + 3.3, 29, s * 6.9), 0.42, 0.1);
    }
  }
  for (let k = 0; k <= 8; k++) {                     // radiating buttresses around the chevet
    const a = k / 8 * Math.PI; const dx = Math.sin(a), dz = Math.cos(a);
    const P = (r, y) => V(XA + dx * r, y, dz * r);
    const pier = new THREE.BoxGeometry(2, 22, 3); pier.rotateY(a); pier.translate(XA + dx * 25, 11, dz * 25); b.add(st2, pier);
    b.add(st2, new THREE.ConeGeometry(1.1, 6, 8).translate(XA + dx * 25, 25, dz * 25));
    flyer(b, st2, P(25, 20.5), P(14.5, 23), 0.42, 0.1); flyer(b, st2, P(14.5, 23), P(7, 29), 0.42, 0.1);
    if (k < 8) { const a2 = (k + 0.5) / 8 * Math.PI; b.add(glass, (() => { const gm = lancetAt(2.4, 7.5, 0, 24.5, 0, '+z'); gm.rotateY(a2); gm.translate(XA + Math.sin(a2) * 6.4, 0, Math.cos(a2) * 6.4); return gm; })()); }
  }
  // ---- the spire (Viollet-le-Duc, rebuilt 2024): 96 m ----
  b.add(lead, new THREE.CylinderGeometry(4.2, 4.6, 12, 8).translate(TX, 44, 0));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; const gm = lancetAt(1.6, 7, 0, 40, 0, '+z'); gm.rotateY(a); gm.translate(TX + Math.sin(a) * 4.45, 0, Math.cos(a) * 4.45); b.add(glass, gm); b.add(lead, new THREE.ConeGeometry(0.5, 7, 4).translate(TX + Math.sin(a) * 4.7, 52, Math.cos(a) * 4.7)); }
  b.add(lead, new THREE.CylinderGeometry(0.15, 3.8, 42, 8).translate(TX, 71, 0));
  b.add(M.gold('#c79a3c'), new THREE.SphereGeometry(0.45, 10, 8).translate(TX, 92.6, 0)); b.add(lead, new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6).translate(TX, 94.5, 0));
  b.add(M.gold('#d3a43f'), new THREE.ConeGeometry(0.4, 1.0, 6).rotateZ(Math.PI / 2).translate(TX, 96, 0));  // the rooster
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const st3 = new THREE.CapsuleGeometry(0.35, 1.6, 3, 6); st3.translate(TX + (k - 1) * 2.2, 36.5 + k * 1.3, s * (4.8 - k * 1.2)); b.add(M.patina('#5f8d7f'), st3); } // apostles
  // ---- west front ----
  const FX = (X0 + XT) / 2, FD = XT - X0;
  b.box(st, FD, 43, 41, FX, 0, 0);
  for (const z of [-20.5, -6.8, 6.8, 20.5]) b.box(st2, 3, 43, 3.2, X0 - 0.8, 0, z);   // four buttresses
  // three portals (Virgin, Last Judgement, St Anne) with stepped archivolts and dark doors
  for (const [z, w] of [[-13.7, 9], [0, 10.5], [13.7, 9]]) {
    b.add(wood, lancetAt(w * 0.55, 11.5, X0 - 0.05, 0, z, '-x'));
    for (let k = 0; k < 5; k++) { const ww = w * 0.6 + k * 0.85; const fr = lancetAt(ww, 12 + k * 0.85, X0 - 0.12 - k * 0.32, 0, z, '-x'); b.add(st2, fr); }
    b.add(st2, lancetAt(w, 13.8, X0 - 1.9, 0, z, '-x').translate(0, 0, 0));
    for (let k = 0; k < 6; k++) { const c = new THREE.CapsuleGeometry(0.32, 2, 3, 6); c.translate(X0 - 1.3, 2.4, z + (k < 3 ? -1 : 1) * (w * 0.33 + (k % 3) * 0.75)); b.add(st2, c); } // jamb statues
  }
  b.box(st2, 2.2, 1.0, 42, X0 - 1.1, 15.2, 0);
  for (let k = 0; k < 28; k++) { const z = -19.5 + k * 39 / 27; const c = new THREE.CapsuleGeometry(0.42, 2.2, 3, 6); c.translate(X0 - 0.9, 18, z); b.add(st2, c); b.add(st2, lancetAt(1.2, 3.6, X0 - 0.35, 16.3, z, '-x')); } // Gallery of Kings
  b.box(st2, 2.4, 0.9, 42, X0 - 1.2, 19.8, 0);
  rose(b, glass, st2, { x: X0 - 0.15, y: 27.5, z: 0, r: 4.8, dir: '-x', spokes: 12 });
  b.add(st2, new THREE.RingGeometry(4.95, 6.2, 40).rotateY(-Math.PI / 2).translate(X0 - 0.1, 27.5, 0));
  for (const s of [-1, 1]) for (const dz of [-2.3, 2.3]) b.add(glass, lancetAt(3.4, 10, X0 - 0.1, 21.5, s * 13.7 + dz, '-x'));
  b.box(st2, 2.6, 1.0, 42, X0 - 1.3, 33.6, 0);
  // grand gallery: open arcade of slender colonnettes with balustrade
  const col = new THREE.CylinderGeometry(0.22, 0.22, 6.2, 8); const ms = [];
  for (let k = 0; k <= 52; k++) ms.push(new THREE.Matrix4().makeTranslation(X0 - 1.0, 37.7, -20.4 + k * 40.8 / 52));
  b.inst(st2, col, ms); b.box(glass, 0.3, 6, 41, X0 + 0.2, 34.6, 0);
  b.box(st2, 2.8, 1.2, 42, X0 - 1.1, 40.8, 0); b.box(st2, 3.0, 1.2, 42, X0 - 1.2, 42, 0);
  // central gable of the nave behind the gallery
  { const gf = new THREE.Shape(); gf.moveTo(-6.8, 0); gf.lineTo(6.8, 0); gf.lineTo(0, 9.5); gf.lineTo(-6.8, 0); const gg = new THREE.ExtrudeGeometry(gf, { depth: 1.2, bevelEnabled: false }); gg.rotateY(Math.PI / 2); gg.translate(XT - 0.2, 43.2, 0); b.add(st, gg); }
  // twin towers 43 → 69 m with tall belfry lancets
  for (const s of [-1, 1]) {
    const zc = s * 13.6;
    b.box(st, 14.6, 26, 13.6, FX, 43, zc);
    for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.box(st2, 1.8, 26, 1.8, FX + dx * 7.1, 43, zc + dz * 6.6);
    for (const dz of [-2.9, 2.9]) { b.add(glass, lancetAt(3.6, 16.5, X0 - 0.05, 45.5, zc + dz, '-x')); b.add(glass, lancetAt(3.6, 16.5, XT + 0.05, 45.5, zc + dz, '+x')); b.add(glass, lancetAt(3.6, 16.5, FX + dz, 45.5, zc + s * 6.85, s > 0 ? '+z' : '-z')); }
    b.box(st2, 15.6, 1.4, 14.6, FX, 67.6, zc);
    for (let k = 0; k < 16; k++) { b.box(st2, 0.45, 1.2, 0.45, FX - 7.3 + k * 14.6 / 15, 69, zc - 6.9); b.box(st2, 0.45, 1.2, 0.45, FX - 7.3 + k * 14.6 / 15, 69, zc + 6.9); }
    b.box(lead, 12, 0.6, 11, FX, 68.9, zc);
  }
  // chimera gallery: little gargoyles on the corners at 43 m
  for (const [x, z] of [[X0 - 1, -20.5], [X0 - 1, 20.5], [X0 - 1, -6.8], [X0 - 1, 6.8]]) { const c = new THREE.SphereGeometry(0.6, 8, 6); c.scale(1.6, 1, 0.9); c.translate(x - 0.6, 43.6, z); b.add(st2, c); }
  b.finish({ group: g });

  // ---- Île de la Cité, the Seine and the Left/Right Banks ----
  const lb = new Builder(); const quay = M.stone({ color: '#b9ae99', bw: 1.2, bh: 0.5, seed: 73 }); const pave = M.ground('paving');
  const land = (x0, x1, z0, z1) => { lb.box(quay, x1 - x0, 5, z1 - z0, (x0 + x1) / 2, -5, (z0 + z1) / 2); lb.add(pave, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2)); };
  land(-3000, 3000, -3000, -95); land(-3000, 3000, 215, 3000); land(-430, 330, -45, 170);
  g.add(lb.finish());
  g.add(parisCity({ rInner: 110, rOuter: 2300, seed: 141, groundKind: null, exclude: (x, z) => { if (z > -110 && z < 230) { if (z < -40 || z > 160 || x < -420 || x > 320) return true; return x > -180 || (x > -230 && z < 40); } return false; } }));
  g.add(trees([...rowPoints(-1500, -100, 1500, -100, 11), ...rowPoints(-1500, 222, 1500, 222, 11), ...scatter(40, { r0: 0, r1: 60, seed: 4, cx: 100, cz: 0 }).filter(p => p[0] > 68), ...rowPoints(-80, -38, 300, -38, 10)], { kind: 'broadleaf', scale: 1.35 }));
  return { group: g, ground: null, water: { size: 6000, y: -3.6, color: 0x3a4d48, distortion: 0.8 }, camera: { dist: 230, el: 10, az: 238, target: [-10, 35, 0], max: 5000 }, focus: new THREE.Box3(new THREE.Vector3(-66, 0, -25), new THREE.Vector3(64, 96, 25)), shadowRadius: 200, fogDensity: 1 / 4500, personAt: [-72, 0, 0] };
}
