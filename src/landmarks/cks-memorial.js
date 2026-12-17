// Chiang Kai-shek Memorial Hall, Taipei (1980). 70 m high; three-stepped white base 76 x 76 m; white marble cube with a
// tall bronze-framed entrance facing west over Liberty Square; double-eaved octagonal roof of blue glazed tiles with a
// gilt finial; 89 steps up the front. Liberty Square: National Theater and Concert Hall (golden-yellow roofs) north and
// south, the five-arched Liberty Square gate on Zhongshan South Road to the west.
import * as THREE from 'three';
import { Builder, asianRoof, regPoly, tube, wallWithOpenings } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { palette, hall, balustradeLine, dougongRing } from '../lib/china.js';
import { city, trees, scatter, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const P = palette({ tile: '#1b3784', ridge: 0x182e66 });
  const white = M.marble('#dcd9d1'); floodlit(white, '#fff3df', 0.35);
  const terr = M.marble('#dedbd3');
  const P2 = { ...P, marble: terr, base: terr };
  // ---- three-stepped base (front = -x)
  const tiers = [[76, 0, 5.4], [66, 5.4, 5.2], [56, 10.6, 5.4]];
  for (const [w, y, h] of tiers) {
    b.box(terr, w, h, w, 0, y, 0); b.box(white, w + 0.6, 0.5, w + 0.6, 0, y + h - 0.5, 0);
    const e = w / 2 - 0.2; for (const [x0, z0, x1, z1] of [[-e, -e, -e, -14], [-e, 14, -e, e], [-e, e, e, e], [e, e, e, -e], [e, -e, -e, -e]]) balustradeLine(b, white, x0, z0, x1, z1, y + h);
    // blue-grey recessed panels on the risers
    for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) b.box(M.plain(0x8d97a6), 0.1, h * 0.45, w / 9, s * (w / 2 + 0.02), y + h * 0.25, k * w / 8);
  }
  const yTop = 16;
  // front grand stair: two flights flanking a central carved slab, 89 steps over 16 m
  for (let i = 0; i < 89; i++) { const t = i / 89; const x = -76 / 2 - 14 + t * (76 / 2 + 14 - 28); for (const s of [-1, 1]) b.box(terr, 1.1, yTop * (i + 1) / 89 - 0, 10.5, x + 0.55, 0, s * 8.2); }
  b.add(white, new THREE.BoxGeometry(Math.hypot(24, yTop), 0.8, 5.4).rotateZ(Math.atan2(yTop, 24)).translate(-40, yTop / 2 + 0.1, 0));
  for (const s of [-1, 1]) for (const zz of [2.8, 13.5]) balustradeLine(b, white, -52, s * zz, -28, s * zz, 1.2, yTop);
  // ---- the hall body (square 40 m), huge entrance on the west
  const S = 40, H = 21;
  const front = wallWithOpenings(S, H, 1.2, [{ x: 0, w: 12, h: 16, arch: false }]); front.rotateY(Math.PI / 2); front.translate(-S / 2 + 0.6, yTop, 0); b.add(white, front);
  b.box(white, S - 2.4, H, S, 1.2, yTop, 0);
  b.box(M.metal('#3d3b36', { roughness: 0.4 }), 0.4, 16, 12.4, -S / 2 + 1.3, yTop, 0); // bronze door frame recess
  b.box(M.gold('#8c6c38', { roughness: 0.45 }), 0.2, 15.2, 11.2, -S / 2 + 1.0, yTop + 0.4, 0);
  b.box(M.plain(0x24459a), 0.3, 2.4, 9, -S / 2 - 0.05, yTop + 17.2, 0); // blue tablet band above the door
  // marble pilasters at the corners + cornice
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(white, 2.4, H, 2.4, sx * (S / 2 - 0.6), yTop, sz * (S / 2 - 0.6));
  b.box(white, S + 1.6, 1.2, S + 1.6, 0, yTop + H, 0);
  const yE = yTop + H + 1.2;
  b.box(P.beam, S + 0.6, 1.4, S + 0.6, 0, yE, 0);
  // ---- double-eaved octagonal roof
  const oct = (r) => regPoly(8, r, Math.PI / 8);
  const roofOct = (rE, rT, y, h, up, thick) => {
    const r = asianRoof({ eave: oct(rE), ridge: oct(rT), y0: y, h, pow: 1.6, up, out: up * 0.6, sub: 10, tSteps: 14, thick });
    b.add(P.roof, r.top, { uv: 'keep' }); b.add(P.under, r.under, { uv: 'keep' }); b.add(P.fascia, r.fascia, { uv: 'keep' });
    for (const hp of r.hips) b.add(P.ridge, tube(hp, 0.35, 18, 6));
  };
  dougongRing(b, P.beam, { r: S / 2 * 1.06, y: yE + 1.2, n: 64, h: 1.4 });
  roofOct(S / 2 * 1.08 / Math.cos(Math.PI / 8) + 5.5, 17.5, yE + 2.4, 6.5, 2.2, 0.8);
  const yD = yE + 8.2;
  b.add(white, new THREE.CylinderGeometry(16.6, 16.6, 6, 8, 1).rotateY(Math.PI / 8).translate(0, yD + 3, 0));
  b.add(P.beam, new THREE.CylinderGeometry(17.0, 17.0, 1.3, 8, 1).rotateY(Math.PI / 8).translate(0, yD + 6.5, 0));
  dougongRing(b, P.beam, { r: 17.2, y: yD + 7.1, n: 48, h: 1.2 });
  const yU = yD + 8.3;
  roofOct(23.5, 0.9, yU, 66 - yU, 1.8, 0.7);
  // gilt finial (baoding)
  const lathePts = [[0, 65.6], [1.6, 65.6], [1.9, 66.3], [1.3, 66.7], [2.0, 67.7], [1.4, 68.6], [0.6, 69.0], [0.35, 70], [0, 70.2]];
  b.add(P.gilt, new THREE.LatheGeometry(lathePts.map(([r, y]) => new THREE.Vector2(r, y)), 24));
  b.finish({ group: g });

  // ---- Liberty Square
  const b2 = new Builder();
  const yel = palette({ tile: '#d7a53a', ridge: 0xb8862a });
  const pave = M.ground('paving');
  b2.box(pave, 640, 0.2, 380, -250, -0.15, 0);
  b2.box(M.stone({ color: '#b8b1a3', seed: 12 }), 480, 0.12, 24, -290, -0.05, 0); // Liberty Boulevard axis
  // National Theater (south, z<0) and Concert Hall (north): palace-style halls on red-columned bases
  for (const s of [-1, 1]) {
    hall(b2, yel, { w: 110, d: 60, x: -260, z: s * 125, base: 6, colH: 13, bays: 11, roofH: 14, doubleEave: true, gable: true, rotY: 0 });
  }
  // Liberty Square main gate: five arches, blue double-eaved roof, white walls
  const gate = wallWithOpenings(80, 16, 14, [{ x: -30, w: 7, h: 9, arch: true }, { x: -15, w: 8, h: 11, arch: true }, { x: 0, w: 10, h: 13, arch: true }, { x: 15, w: 8, h: 11, arch: true }, { x: 30, w: 7, h: 9, arch: true }]);
  gate.rotateY(Math.PI / 2); gate.translate(-540, 0, 0); b2.add(white, gate);
  hall(b2, P, { w: 72, d: 12, x: -540, z: 0, y: 16 - 1.5, base: 1.5, colH: 0.1, bays: 9, roofH: 7, doubleEave: true, rotY: Math.PI / 2 });
  // enclosure wall with blue tiles around the memorial park
  const wallM = M.plaster('#f0efe9');
  for (const [w, d, x, z] of [[2, 600, -560, 0], [2, 600, 240, 0], [800, 2, -160, 300], [800, 2, -160, -300]]) { b2.box(wallM, w, 3.2, d, x, 0, z); b2.box(P.roof, w + 1.2, 0.9, d + 1.2, x, 3.2, z); }
  b2.box(M.ground('lawn'), 300, 0.1, 600, 90, -0.12, 0);
  b2.finish({ group: g });
  // trees: boulevards, gardens around the hall
  const rowT = [...rowPoints(-520, 40, -80, 40, 9), ...rowPoints(-520, -40, -80, -40, 9), ...rowPoints(-520, 20, -80, 20, 12), ...rowPoints(-520, -20, -80, -20, 12)];
  g.add(trees(rowT, { kind: 'broadleaf', scale: 0.9 }));
  g.add(trees(scatter(420, { r0: 60, r1: 300, seed: 71, cx: 60, test: (x, z) => x > -30 && Math.abs(x - 90) < 145 && Math.abs(z) < 290 && Math.hypot(x, z) > 62 }), { kind: 'broadleaf', scale: 1.15 }));
  g.add(trees(scatter(60, { r0: 0, r1: 300, seed: 72, test: (x, z) => x < 220 && x > -30 && Math.abs(z) < 290 && Math.hypot(x, z) > 62 }), { kind: 'palm', scale: 1.1 }));
  g.add(city({ rInner: 640, rOuter: 1700, seed: 13, hMin: 18, hMax: 70, tallChance: 0.1, tallMax: 160, center: [-160, 0], groundKind: 'asphalt' }));
  return {
    group: g, ground: { kind: 'asphalt' },
    camera: { dist: 175, el: 8, az: 252, target: [0, 32, 0], max: 1600 },
    focus: new THREE.Box3(new THREE.Vector3(-52, 0, -38), new THREE.Vector3(38, 70, 38)),
    shadowRadius: 160, fogDensity: 1 / 2400, personAt: [-56, 0, 18],
  };
}
