// Taj Mahal, Agra (1653). White marble mausoleum on a 95 m square plinth (6.7 m); chamfered-square body ~57 m with a
// 33 m pishtaq (pointed iwan portal) on each face; onion dome (Ø ~17.7 m) on a tall drum, gilt finial at ~73 m; four
// corner chhatris; four 40 m minarets at the plinth corners (built leaning slightly outward). Red sandstone mosque
// (west) and jawab (east); charbagh garden with the long reflecting pool to the south and the Great Gate; Yamuna north.
import * as THREE from 'three';
import { Builder, loft, wallWithOpenings } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { onionDome, chhatri, pishtaq, minaret } from '../lib/islamic.js';
import { lancetAt } from '../lib/gothic.js';
import { trees, rowPoints, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const marble = M.marble('#efebe3'); floodlit(marble, '#fff1dc', 0.45);
  const shade = M.marble('#b9b1a4'); const inlay = M.plain(0x4a4640, { roughness: 0.5 });
  const red = M.stone({ color: '#9b4a38', seed: 61, weather: 0.2 }); floodlit(red, '#ffb080', 0.3);
  const gilt = M.gold('#c9a24c');
  // ---- jilaukhana terrace (red sandstone) and the marble plinth
  b.box(red, 300, 1.2, 112, 0, 0, 8);
  const yP = 1.2, PH = 6.7, yB = yP + PH;
  b.box(marble, 95, PH, 95, 0, yP, 0);
  for (const s of [-1, 1]) for (let k = -7; k <= 7; k++) { if (Math.abs(k) < 1) continue; b.add(shade, lancetAt(4.2, 4.8, k * 6, yP + 0.8, s * 47.55, s > 0 ? '+z' : '-z')); b.add(shade, lancetAt(4.2, 4.8, s * 47.55, yP + 0.8, k * 6, s > 0 ? '+x' : '-x')); }
  for (let i = 0; i < 16; i++) b.box(marble, 9, (i + 1) * PH / 16, 0.6, 0, yP, -47.5 - 9.6 + i * 0.6); // front stair
  // ---- body: chamfered square (irregular octagon), 56.6 m, 26.5 m high + parapet
  const S = 28.3, C = 9.4, BH = 26.5;
  const oct = [[S, -S + C], [S, S - C], [S - C, S], [-S + C, S], [-S, S - C], [-S, -S + C], [-S + C, -S], [S - C, -S]];
  b.add(marble, loft([{ y: yB, poly: oct }, { y: yB + BH, poly: oct }], { caps: 'both' }), { uv: 'keep' });
  const octP = oct.map(([x, z]) => [x * 1.015, z * 1.015]);
  b.add(marble, loft([{ y: yB + BH, poly: octP }, { y: yB + BH + 1.6, poly: octP }], { caps: 'both' }), { uv: 'keep' });
  // four pishtaqs
  const dirs = [[0, -1, Math.PI], [0, 1, 0], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]];
  for (const [dx, dz, ry] of dirs) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(dx * S, yB, dz * S);
    pishtaq(b, marble, shade, inlay, { w: 23, h: 33, t: 4.2, aw: 12.4, ah: 24, m });
    // flanking double-storey niches on the main face
    for (const s of [-1, 1]) for (const [yy, hh] of [[1.0, 10.5], [13.5, 10.5]]) {
      const ng = lancetAt(5.6, hh, s * 16.0, yy, 0.06, '+z'); b.add(shade, ng, { matrix: m });
    }
    // guldasta pinnacles at the pishtaq corners
    for (const s of [-1, 1]) b.add(marble, new THREE.CylinderGeometry(0.55, 0.7, 6, 8).translate(s * 11.2, 33 + 3, 2.1), { matrix: m });
    for (const s of [-1, 1]) b.add(marble, onionDome(0.75, 1.6, 39).translate(s * 11.2, 0, 2.1), { matrix: m });
  }
  // niches on the chamfered faces
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; const d = S - C / 2; const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(Math.cos(a) * d * Math.SQRT2, yB, Math.sin(a) * d * Math.SQRT2); // midpoint of the chamfer face (was inside the body)
    for (const [yy, hh] of [[1.0, 10.5], [13.5, 10.5]]) b.add(shade, lancetAt(6.2, hh, 0, yy, 0.08, '+z'), { matrix: m }); }
  // corner turret-pinnacles
  for (const [x, z] of oct) { b.add(marble, new THREE.CylinderGeometry(0.8, 0.9, 8, 8).translate(x, yB + BH + 4, z)); b.add(marble, onionDome(0.95, 2, yB + BH + 8).translate(x, 0, z)); }
  // ---- drum and onion dome
  const yD = yB + BH + 1.6;
  b.add(marble, new THREE.CylinderGeometry(10.4, 10.6, 2.2, 64).translate(0, yD + 1.1, 0));
  b.add(marble, new THREE.CylinderGeometry(9.5, 9.5, 6.6, 64).translate(0, yD + 2.2 + 3.3, 0));
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const ng = lancetAt(1.6, 4.4, 0, 0.9, 0.04, '+z'); ng.translate(0, 0, 9.5); ng.rotateY(-a + Math.PI / 2); ng.translate(0, yD + 2.2, 0); b.add(shade, ng); }
  b.add(marble, new THREE.CylinderGeometry(9.8, 9.8, 0.6, 64).translate(0, yD + 8.8 + 0.3, 0));
  const yO = yD + 9.4;
  b.add(marble, onionDome(8.9, 22.2, yO, { bulge: 1.1, seg: 96 }));
  // lotus crown + gilt finial (crescent)
  const yT = yO + 22.2;
  b.add(marble, new THREE.CylinderGeometry(1.4, 2.2, 1.0, 16).translate(0, yT - 0.6, 0));
  b.add(gilt, new THREE.CylinderGeometry(0.25, 0.5, 2.2, 10).translate(0, yT + 1.0, 0));
  for (const [yy, rr] of [[2.5, 0.75], [3.6, 0.6], [4.6, 0.5]]) b.add(gilt, new THREE.SphereGeometry(rr, 14, 10).translate(0, yT + yy, 0));
  b.add(gilt, new THREE.CylinderGeometry(0.08, 0.16, 2.2, 6).translate(0, yT + 6.0, 0));
  b.add(gilt, new THREE.TorusGeometry(0.45, 0.07, 6, 16, Math.PI).rotateZ(Math.PI).translate(0, yT + 7.4, 0));
  // ---- four roof chhatris
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatri(b, marble, sx * 16.5, yB + BH + 1.6, sz * 16.5, { r: 3.6, colH: 5.5, finial: gilt });
  // ---- minarets at the plinth corners, leaning ~0.25° outward
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) minaret(b, marble, sx * 43.5, sz * 43.5, yB, 40, { r0: 3.0, r1: 2.4, balconies: [0.36, 0.7, 0.96], lean: 0.004 });
  // ---- mosque (west) and jawab (east): red sandstone, three white domes
  for (const s of [-1, 1]) {
    const cx = s * 104; const L = 56, W = 23, Hh = 16;
    const front = wallWithOpenings(L, Hh, 1.2, [{ x: 0, w: 9, h: 13.5, pointed: true }, { x: -17, w: 6, h: 9, pointed: true }, { x: 17, w: 6, h: 9, pointed: true }, { x: -9.5, w: 3.6, h: 6, pointed: true }, { x: 9.5, w: 3.6, h: 6, pointed: true }]);
    front.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); front.translate(cx - s * W / 2, yP, 0); b.add(red, front);
    b.box(red, W - 1.2, Hh, L, cx + s * 0.6, yP, 0);
    b.box(M.plain(0x2b201b), 0.4, 13, 8.6, cx - s * (W / 2 - 1.0), yP, 0);
    b.box(red, 12, 20, 18, cx - s * (W / 2 - 4), yP, 0); // central pishtaq block
    for (const [z, R, Hd] of [[0, 6.2, 10], [-18, 4.2, 7], [18, 4.2, 7]]) { b.add(red, new THREE.CylinderGeometry(R + 0.3, R + 0.3, 2.4, 32).translate(cx, yP + Hh + 1.2, z)); b.add(marble, onionDome(R, Hd, yP + Hh + 2.4, { seg: 48 }).translate(cx, 0, z)); }
    for (const sz of [-1, 1]) { b.add(red, new THREE.CylinderGeometry(2.2, 2.4, Hh + 4, 8).translate(cx + s * 9, yP + (Hh + 4) / 2, sz * 27)); chhatri(b, red, cx + s * 9, yP + Hh + 4, sz * 27, { r: 2.2, colH: 3, domeMat: marble }); }
    b.box(red, W + 14, 0.9, L + 20, cx, yP, 0);
  }
  b.box(red, 4, 7, 112, -152, 0, 8); b.box(red, 4, 7, 112, 152, 0, 8);
  // ---- charbagh: garden 300 m square south of the terrace, crossing channels, central marble tank, reflecting pool
  const gz0 = -48, gz1 = -348, gc = (gz0 + gz1) / 2;
  b.box(M.stone({ color: '#b4876a', seed: 62 }), 300, 0.4, 300, 0, -0.3, gc); // garden walks
  for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(M.ground('lawn'), 138, 0.2, 138, qx * 76, -0.05, gc + qz * 76);
  b.box(marble, 7.5, 0.5, 300, 0, -0.1, gc); b.box(marble, 300, 0.5, 7.5, 0, -0.1, gc);
  b.box(marble, 26, 1.4, 26, 0, 0, gc);
  b.box(red, 6, 7, 300, -152, 0, gc); b.box(red, 6, 7, 300, 152, 0, gc); b.box(red, 300, 7, 4, 0, 0, gz1 - 2);
  // Great Gate (Darwaza-i Rauza): red sandstone with white inlay, pishtaq, row of 11 chhatris, corner towers
  { const zg = gz1 - 8; const gm = new THREE.Matrix4().makeRotationY(0).setPosition(0, 0, zg + 10);
    b.box(red, 46, 21, 20, 0, 0, zg);
    pishtaq(b, red, M.stone({ color: '#7f3c2e', seed: 63 }), marble, { w: 20, h: 23.5, t: 1.6, aw: 10.5, ah: 16, m: gm });
    for (let i = 0; i < 11; i++) chhatri(b, marble, -15 + i * 3, 21, zg + 9, { r: 1.2, colH: 1.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.add(red, new THREE.CylinderGeometry(2.6, 2.8, 23, 8).translate(sx * 23, 11.5, zg + sz * 10)); chhatri(b, red, sx * 23, 23, zg + sz * 10, { r: 2.6, colH: 3.2, domeMat: marble }); } }
  b.finish({ group: g });
  // ---- water: reflecting pool (planar mirror) along the axis + river to the north (as land/river boxes)
  const land = new Builder(); land.box(M.ground('dirt'), 3000, 8, 2600, 0, -8.2, 56 - 1300); land.box(M.ground('sand'), 3000, 8, 2400, 0, -8.2, 56 + 300 + 1200); land.finish({ group: g });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(3000, 300).rotateX(-Math.PI / 2).translate(0, -5.5, 56 + 150), M.plain(0x4f6461, { roughness: 0.15, metalness: 0.2 })); river.receiveShadow = true; g.add(river);
  g.add(trees([...rowPoints(-8, -60, -8, -340, 7.5), ...rowPoints(8, -60, 8, -340, 7.5)], { kind: 'cypress', scale: 1.2 }));
  g.add(trees(scatter(170, { r0: 0, r1: 150, cz: gc, seed: 64, test: (x, z) => Math.abs(x) > 40 && Math.abs(z - gc) > 6 && Math.abs(x) < 146 && z < gz0 - 4 && z > gz1 + 4 }), { kind: 'broadleaf', scale: 1.25 }));
  g.add(trees(scatter(500, { r0: 180, r1: 1200, cz: -300, seed: 65, test: (x, z) => z < 50 && !(Math.abs(x) < 160 && z > gz1 - 30) }), { kind: 'broadleaf', scale: 1.4 }));
  return {
    group: g, ground: null,
    water: { size: 6, sizeZ: 270, y: 0.35, x: 0, z: gc - 2, color: 0x3c5a62, distortion: 0.08 },
    camera: { dist: 210, el: 4, az: 194, target: [0, 34, -20], max: 1800 },
    focus: new THREE.Box3(new THREE.Vector3(-48, 0, -48), new THREE.Vector3(48, 73, 48)),
    shadowRadius: 180, fogDensity: 1 / 2600, personAt: [6, 0.2, -70],
  };
}
