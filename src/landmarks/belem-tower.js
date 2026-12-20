// Torre de Belém, Lisbon (Francisco de Arruda, 1514–1519) — Manueline fortress on the Tagus. A hexagonal bastion with
// shield-shaped merlons bearing the Cross of the Order of Christ and domed corner watchtowers (Moorish-style ribbed
// cupolas) projects into the river; behind it the four-storey square tower (~12 m wide, 30 m tall) with a Renaissance
// loggia on the river (south) face, the King's balcony, armillary spheres and roped stone cords, and corner turrets on
// the crenellated roof terrace. Authoring frame: the river is to the south (−z); north = +z.
import * as THREE from 'three';
import { Builder, lathe, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { column, colonnade } from '../lib/classic.js';
import { trees, rowPoints } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const lime = floodlit(M.stone({ color: '#e9e0cc', bw: 0.9, bh: 0.45, cols: 3, mortar: 0.006, weather: 0.35, seed: 41 }), 0xffe6c0, 0.7);
  const limeL = floodlit(M.plaster('#efe7d6'), 0xffe6c0, 0.6);
  const dark = M.plain(0x2a2622, { roughness: 0.8 });
  const red = M.plain(0x9b2a22, { roughness: 0.6 });
  // ---------- bastion (hexagonal prow into the river), walls 9 m above the water ----------
  const bast = [[-13, 8], [-13, -12], [-7.5, -23], [7.5, -23], [13, -12], [13, 8]];
  b.add(lime, loft([{ y: -2, poly: bast.map(([x, z]) => [x * 1.04, z * 1.03]) }, { y: 1.2, poly: bast }, { y: 9, poly: bast.map(([x, z]) => [x * 0.985, z * 0.985]) }], { caps: 'top' }));
  b.add(lime, loft([{ y: 6.6, poly: bast.map(([x, z]) => [x * 1.02, z * 1.015]) }, { y: 7.1, poly: bast.map(([x, z]) => [x * 1.02, z * 1.015]) }], { caps: 'both' })); // roped cord moulding
  // shield merlons with the cross of the Order of Christ along the bastion edge
  const shield = new THREE.Shape(); shield.moveTo(-0.55, 0); shield.lineTo(0.55, 0); shield.lineTo(0.55, 0.9); shield.quadraticCurveTo(0.55, 1.6, 0, 1.9); shield.quadraticCurveTo(-0.55, 1.6, -0.55, 0.9);
  const shG = new THREE.ExtrudeGeometry(shield, { depth: 0.55, bevelEnabled: false }).translate(0, 0, -0.275);
  for (let e = 0; e < bast.length; e++) {
    const [x0, z0] = bast[e], [x1, z1] = bast[(e + 1) % bast.length]; if (z0 === 8 && z1 === 8) continue;
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 1.6); const ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 1; i < n; i++) { const t = i / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; const m = new THREE.Matrix4().makeRotationY(-ang).setPosition(x * 0.97, 9, z * 0.97);
      b.add(lime, shG, { matrix: m }); b.add(red, new THREE.BoxGeometry(0.16, 0.9, 0.6).translate(0, 0.85, 0).applyMatrix4(m)); b.add(red, new THREE.BoxGeometry(0.6, 0.16, 0.6).translate(0, 1.05, 0).applyMatrix4(m)); }
  }
  // gun ports at water level and in the casemate
  for (const [x, z, a] of [[-13.1, -4, Math.PI / 2], [13.1, -4, Math.PI / 2], [0, -23.1, 0], [-10.3, -17.7, 1.1], [10.3, -17.7, -1.1]]) b.add(dark, new THREE.BoxGeometry(1.2, 1.0, 0.4).rotateY(a).translate(x, 3.4, z));
  // domed watchtowers (garitas) on the bastion corners
  for (const [x, z] of [[-12.6, -11.6], [-7.3, -22.4], [7.3, -22.4], [12.6, -11.6], [-12.6, 7.4], [12.6, 7.4]]) garita(b, { lime, dark }, x * 1.02, 6.2, z * 1.015);
  // ---------- the tower: 12 × 12.5 m, four storeys to the terrace at 27 m ----------
  const TX = 0, TZ = 10.5, TW = 12, TD = 12.5, TH = 27;
  b.box(lime, TW, TH, TD, TX, 0, TZ);
  for (const y of [9.2, 15.8, 21.6]) b.box(limeL, TW + 0.4, 0.4, TD + 0.4, TX, y, TZ); // roped string courses
  // south face loggia (Renaissance arcade) at the third level, with balustrade
  const LY = 14.8; b.box(lime, 10, 0.5, 2.6, TX, LY, TZ - TD / 2 - 1.25);
  colonnade(b, limeL, column({ r: 0.18, h: 3.4, order: 'ionic', seg: 12 }), [-4.6, -2.75, -0.9, 0.9, 2.75, 4.6].map((x) => [TX + x, LY + 0.5, TZ - TD / 2 - 2.35]));
  b.box(limeL, 10, 0.7, 0.3, TX, LY + 0.5, TZ - TD / 2 - 2.4); b.box(lime, 10.4, 0.8, 2.9, TX, LY + 3.9, TZ - TD / 2 - 1.25);
  b.box(dark, 8, 3.2, 0.2, TX, LY + 0.6, TZ - TD / 2 - 0.05);
  // King's balcony (fourth level) and windows with Manueline arches on all faces
  b.box(lime, 7, 0.4, 1.6, TX, 21.9, TZ - TD / 2 - 0.75); b.box(limeL, 7, 0.9, 0.2, TX, 22.3, TZ - TD / 2 - 1.5);
  for (const [nx, nz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) for (const [y, w, h] of [[10.2, 1.3, 2.6], [22.6, 1.4, 2.8]]) for (const o of nz ? [-2.5, 2.5] : [-2.8, 2.8]) {
    if (nz === -1 && y > 20 && Math.abs(o) < 3) { b.box(dark, 1.6, 3.0, 0.2, TX + o, y, TZ - TD / 2 - 0.05); continue; }
    b.add(dark, new THREE.BoxGeometry(nx ? 0.2 : w, h, nz ? 0.2 : w).translate(TX + nx * (TW / 2 + 0.05) + (nz ? o : 0), y + h / 2, TZ + nz * (TD / 2 + 0.05) + (nx ? o : 0)));
    b.add(limeL, new THREE.CylinderGeometry(w * 0.6, w * 0.6, 0.35, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(nx ? Math.PI / 2 : 0).translate(TX + nx * (TW / 2 + 0.1) + (nz ? o : 0), y + h, TZ + nz * (TD / 2 + 0.1) + (nx ? o : 0)));
  }
  // armillary spheres in relief on the side faces
  for (const nx of [-1, 1]) b.add(limeL, new THREE.TorusGeometry(0.8, 0.12, 6, 20).rotateY(Math.PI / 2).translate(TX + nx * (TW / 2 + 0.1), 18.6, TZ));
  // roof terrace: shield merlons and four corner turrets with ribbed cupolas, central lantern on the terrace
  for (const [nx, nz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const L = nz ? TW : TD; for (let i = 1; i < 7; i++) { const t = i / 7 - 0.5; const m = new THREE.Matrix4().makeRotationY(nx ? Math.PI / 2 : 0).setPosition(TX + nx * (TW / 2 - 0.3) + (nz ? t * L : 0), TH, TZ + nz * (TD / 2 - 0.3) + (nx ? t * L : 0)); b.add(lime, shG, { matrix: m }); } }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) garita(b, { lime, dark }, TX + sx * (TW / 2 - 0.2), TH - 2.4, TZ + sz * (TD / 2 - 0.2), 1.15);
  b.box(lime, 4, 3, 4, TX, TH, TZ); b.add(limeL, lathe([[2.4, TH + 3], [2.2, TH + 3.6], [1.4, TH + 4.6], [0.3, TH + 5.2], [0.01, TH + 5.3]], 16).translate(TX, 0, TZ));
  // Virgin of Safe Homecoming statue on the bastion terrace's north edge
  b.add(limeL, lathe([[0.45, 0], [0.35, 1.0], [0.3, 1.5], [0.12, 1.7], [0.18, 1.85], [0.01, 2.05]], 10).translate(0, 9, -6.5));
  // ---------- riverbank: lawn, promenade, entrance footbridge ----------
  const lawn = M.ground('lawn'); const pave = M.ground('paving', { c0: '#cbc4b6', c1: '#d8d2c6', c2: '#b4ad9f' });
  b.box(pave, 260, 2.2, 22, 0, -0.6, 27, 0, { scale: 0.5 });
  b.box(lawn, 600, 2.0, 300, 0, -0.6, 188);
  b.box(lime, 2.8, 0.5, 9, -3, 1.4, 20); // footbridge onto the bastion
  b.finish({ group: g });
  g.add(trees(rowPoints(-120, 48, 120, 48, 11), { kind: 'palm', scale: 1.1 }));
  return {
    group: g, ground: { kind: 'sand' },
    water: { size: 6000, sizeZ: 6000, x: 0, z: -2984, y: 0.2, color: 0x3a5a62, distortion: 1.8, wave: 1.6 },
    camera: { dist: 78, el: 9, az: 212, target: [0, 13, 1], min: 6, max: 2500, portrait: { dist: 96, el: 10, az: 212, target: [0, 14, 2] } },
    focus: new THREE.Box3(new THREE.Vector3(-14, 0, -24), new THREE.Vector3(14, 33, 17)), shadowRadius: 110, fogDensity: 1 / 3000, personAt: [4, 9.05, -8], nightBoost: 1.5,
  };
}
// Watchtower with a ribbed (melon) dome, base at y.
function garita(b, m, x, y, z, s = 1) {
  b.add(m.lime, new THREE.CylinderGeometry(1.1 * s, 0.6 * s, 2.2 * s, 16).translate(x, y + 1.1 * s, z));
  b.add(m.lime, new THREE.CylinderGeometry(1.15 * s, 1.15 * s, 2.4 * s, 16).translate(x, y + 3.4 * s, z));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; b.add(m.dark, new THREE.BoxGeometry(0.4 * s, 1.2 * s, 0.2).translate(0, 0, 1.15 * s).rotateY(a).translate(x, y + 3.5 * s, z)); }
  const dome = lathe([[1.3 * s, 0], [1.25 * s, 0.6 * s], [1.0 * s, 1.2 * s], [0.55 * s, 1.65 * s], [0.12 * s, 1.85 * s], [0.12 * s, 2.3 * s], [0.01, 2.4 * s]], 16);
  const p = dome.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + 0.07 * Math.abs(Math.sin(a * 4)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
  dome.computeVertexNormals(); b.add(m.lime, dome.translate(x, y + 4.6 * s, z));
}
