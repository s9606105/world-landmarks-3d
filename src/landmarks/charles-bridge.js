// Charles Bridge (Karlův most), Prague (Peter Parler, 1357–1402) — Gothic stone bridge over the Vltava, 516 m long and
// ~9.5 m wide on 16 arches (spans 16.6–23.4 m) with pointed icebreaker cutwaters. 30 Baroque statues line the parapets.
// Old Town Bridge Tower (east, ~47 m, Gothic sculpted facade, steep roof with corner turrets); Lesser Town Bridge Towers
// (west): the tall tower (43.5 m) and the older, lower Judith Tower joined by a gateway. Authoring frame: the bridge runs
// along x (Old Town at +x, Malá Strana at −x); the river flows along z.
import * as THREE from 'three';
import { Builder, lathe, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { gableX } from '../lib/gothic.js';
import { rng } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(1357);
  const sand = floodlit(M.stone({ color: '#a8988a', bw: 1.2, bh: 0.6, cols: 3, mortar: 0.006, weather: 0.55, seed: 71 }), 0xffd7a0, 0.8);
  const sandD = floodlit(M.stone({ color: '#7e7268', bw: 1.0, bh: 0.5, cols: 3, mortar: 0.006, weather: 0.7, seed: 72 }), 0xffd7a0, 0.7);
  const slate = M.roof('#3f4448');
  const dark = M.plain(0x24221f, { roughness: 0.85 });
  const black = floodlit(M.plain(0x3a3632, { roughness: 0.6 }), 0xffd7a0, 0.6);
  const L = 516, W = 9.5, DECK = 12.5, X0 = -L / 2;
  // ---------- 16 arches and 15 piers ----------
  const spans = [16.6, 19.8, 21.4, 22.3, 23.4, 22.6, 21.6, 21.4, 22.0, 22.4, 21.9, 21.1, 20.5, 19.8, 19.2, 17.8];
  const pierW = (L - spans.reduce((a, c) => a + c, 0)) / 15;
  let x = X0; const piers = [];
  for (let i = 0; i < 16; i++) {
    const s = spans[i]; const cx = x + s / 2; const rise = s * 0.42;
    // arch barrel: wall with a segmental opening, extruded across the bridge width
    const sh = new THREE.Shape(); sh.moveTo(-s / 2 - 0.3, -3); sh.lineTo(s / 2 + 0.3, -3); sh.lineTo(s / 2 + 0.3, DECK); sh.lineTo(-s / 2 - 0.3, DECK); sh.lineTo(-s / 2 - 0.3, -3);
    const hole = new THREE.Path(); hole.moveTo(-s / 2, -3); hole.lineTo(-s / 2, 2.2);
    for (let k = 0; k <= 16; k++) { const t = k / 16; hole.lineTo(-s / 2 + s * t, 2.2 + Math.sin(t * Math.PI) * rise); }
    hole.lineTo(s / 2, -3); hole.lineTo(-s / 2, -3); sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false, curveSegments: 4 }); geo.translate(cx, 0, -W / 2); b.add(sand, geo);
    x += s; if (i < 15) { piers.push(x + pierW / 2); x += pierW; }
  }
  for (const px of piers) {
    b.box(sandD, pierW, DECK + 3, W, px, -3, 0);
    // pointed cutwaters (upstream, −z) and rounded downstream ends
    const cut = new THREE.Shape(); cut.moveTo(-pierW / 2, 0); cut.lineTo(pierW / 2, 0); cut.lineTo(0, -7.5); cut.lineTo(-pierW / 2, 0);
    const cg = new THREE.ExtrudeGeometry(cut, { depth: 9, bevelEnabled: false }); cg.rotateX(Math.PI / 2); cg.translate(px, 6, -W / 2); b.add(sandD, cg);
    b.add(sandD, new THREE.ConeGeometry(pierW * 0.72, 3, 4).scale(1, 1, 1.6).rotateY(Math.PI / 4).translate(px, 7.5, -W / 2 - 3.2));
    b.add(sandD, new THREE.CylinderGeometry(pierW / 2, pierW / 2, 8, 16, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).translate(px, 2, W / 2));
  }
  // deck, parapets with coping
  b.box(M.ground('paving', { c0: '#6d675f', c1: '#7c766d', c2: '#5d5851' }), L, 0.4, W - 1, 0, DECK, 0, 0, { scale: 0.5 });
  for (const s of [-1, 1]) { b.box(sand, L, 1.25, 0.55, 0, DECK, s * (W / 2 - 0.27)); b.box(sandD, L, 0.18, 0.8, 0, DECK + 1.25, s * (W / 2 - 0.27)); }
  // ---------- 30 Baroque statues on plinths above the piers (dark, weathered) and Baroque lamps ----------
  const statue = lathe([[0.55, 0], [0.45, 0.4], [0.42, 1.3], [0.52, 1.9], [0.38, 2.2], [0.18, 2.35], [0.22, 2.55], [0.01, 2.7]], 10);
  const sm = []; let n = 0;
  for (const px of piers) for (const s of [-1, 1]) { if (n++ >= 30) break; b.box(sand, 2.2, 2.6, 1.6, px, DECK + 1.4, s * (W / 2 + 0.1)); sm.push(new THREE.Matrix4().makeRotationY(R() * 6).setPosition(px, DECK + 4.0, s * (W / 2 + 0.1))); }
  b.inst(black, statue.scale(1.25, 1.25, 1.25), sm);
  const lampM = floodlit(M.metal('#2f2f2f'), 0xffc070, 0.0); const lampG = M.emissive(0xffc778, 3); lampG.userData.dayGlow = 0;
  for (let i = 0; i < 16; i++) { const lx = X0 + 16 + i * 32.6; for (const s of [-1, 1]) { b.add(lampM, new THREE.CylinderGeometry(0.06, 0.09, 4.2, 6).translate(lx, DECK + 3.4, s * (W / 2 - 0.27))); b.add(lampG, new THREE.BoxGeometry(0.35, 0.55, 0.35).translate(lx, DECK + 5.7, s * (W / 2 - 0.27))); } }
  // ---------- Old Town Bridge Tower (east end) ----------
  const OX = L / 2 + 6;
  towerGothic(b, { sand, sandD, slate, dark }, OX, 0, 13.5, 10.5, 33, 14, true);
  // ---------- Lesser Town towers (west end) ----------
  towerGothic(b, { sand, sandD, slate, dark }, -L / 2 - 8, 4, 11.5, 11, 30, 13.5, false);
  b.box(sandD, 10, 20, 9, -L / 2 - 8, 0, -9); b.add(slate, loft([{ y: 20, poly: rectPoly(10.6, 9.6) }, { y: 27, poly: rectPoly(0.4, 0.4) }], { caps: 'none' }).translate(-L / 2 - 8, 0, -9)); // Judith Tower
  b.box(sand, 6, 12, W + 3, -L / 2 - 8, 0, -2.2); b.add(slate, gableX(6.4, W + 3.4, 4, -L / 2 - 8, 12, -2.2));
  // ---------- banks: Old Town embankment and Malá Strana with Kampa ----------
  const land = M.ground('paving', { c0: '#76716a', c1: '#857f77', c2: '#66615b' });
  b.box(land, 1200, 16, 1600, L / 2 + 600, -4, 0, 0, { scale: 0.25 }); b.box(land, 1200, 16, 1600, -L / 2 - 600, -4, 0, 0, { scale: 0.25 });
  b.box(M.ground('lawn'), 90, 7, 220, -L / 2 + 50, -4, 40); // Kampa island lawns under the western arches
  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'sand' },
    water: { size: L - 8, sizeZ: 3000, x: 0, z: 0, y: 0.6, color: 0x3d5652, distortion: 1.5, wave: 1.4 },
    camera: { dist: 280, el: 8, az: 200, target: [40, 15, 0], max: 4000, portrait: { dist: 420, el: 10, az: 210, target: [60, 18, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-270, 0, -12), new THREE.Vector3(270, 47, 12)), shadowRadius: 340, fogDensity: 1 / 3600, personAt: [20, DECK + 0.4, 1.5], nightBoost: 1.4,
  };
}
// Gothic gate tower over the bridge deck: w (along x) × d (along z), walls to wallH, roof of roofH; gateway through x.
function towerGothic(b, m, x, z, w, d, wallH, roofH, turrets) {
  b.box(m.sand, w, wallH, d, x, 0, z);
  b.add(m.dark, new THREE.BoxGeometry(w + 0.2, 8.5, 5.8).translate(x, 12.5 + 4.25, z)); // carriageway through the tower
  for (const s of [-1, 1]) { b.box(m.sandD, 0.6, 0.6, d + 0.4, x + s * w / 2, 21, z); for (const zz of [-2.6, 2.6]) b.box(m.dark, 0.3, 4.2, 1.2, x + s * (w / 2 + 0.05), 24, z + zz); }
  b.box(m.sandD, w + 1, 1.2, d + 1, x, wallH - 1.2, z); // gallery cornice
  b.add(m.slate, loft([{ y: wallH, poly: rectPoly(w - 1.2, d - 1.2) }, { y: wallH + roofH, poly: rectPoly(0.6, 0.6) }], { caps: 'none' }).translate(x, 0, z));
  b.add(m.sandD, new THREE.ConeGeometry(0.4, 2.5, 6).translate(x, wallH + roofH + 1, z));
  if (turrets) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tx = x + sx * (w / 2 - 0.9), tz = z + sz * (d / 2 - 0.9); b.add(m.sand, new THREE.CylinderGeometry(0.9, 0.9, 3, 8).translate(tx, wallH + 1.5, tz)); b.add(m.slate, new THREE.ConeGeometry(1.1, 6.5, 8).translate(tx, wallH + 3 + 3.25, tz)); }
}
