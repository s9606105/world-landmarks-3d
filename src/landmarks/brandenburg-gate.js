// Brandenburg Gate (Carl Gotthard Langhans, 1788–91), Berlin. 26 m high incl. the Quadriga, 65.5 m wide incl. the
// two gatehouses, 11 m deep; 12 Doric columns (6 a side, Ø 1.75 m, ~13.5 m) dividing five passages (central 5.65 m,
// the others 3.8 m); Doric entablature with triglyphs, attic with relief panel, stepped plinth and Schadow's
// copper Quadriga driven by Victoria, facing east down Unter den Linden.
// Also: Pariser Platz, Unter den Linden, Tiergarten & Straße des 17. Juni with the Victory Column far west,
// the Reichstag with its glass dome to the north, the Fernsehturm on the eastern skyline.
// East = +x, north = +z. Ground y = 0.
import * as THREE from 'three';
import { Builder, prism, lathe, beamMatrix, unitCyl } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { column, colonnade, pediment, entablature } from '../lib/classic.js';
import { city, trees, scatter, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { rng } from '../lib/noise.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const COLZ = [-14.8, -9.25, -3.7, 3.7, 9.25, 14.8], DX = 5.5, ST = 1.2, CH = 13.5;
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const mtx = (x, y, z, ry, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone().setFromAxisAngle(_up, ry), new THREE.Vector3(s, s, s));

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const sand = floodlit(M.stone({ color: '#e2cfab', bw: 1.2, bh: 0.55, cols: 4, mortar: 0.008, weather: 0.45, seed: 1791 }), 0xffd7a0, 0.45);
  const sandCol = floodlit(M.stone({ color: '#e4d2b0', bw: 2.75, bh: 1.1, cols: 1, mortar: 0.006, weather: 0.4, seed: 1792 }), 0xffd7a0, 0.5);
  const shade = M.stone({ color: '#bba98a', bw: 1.2, bh: 0.55, cols: 4, mortar: 0.01, weather: 0.6, seed: 1793 });
  const cu = floodlit(M.patina('#5e9884'), 0x9fe0c8, 0.25);
  const pave = M.ground('paving'); const granite = M.stone({ color: '#7d7a76', bw: 0.6, bh: 0.6, cols: 6, mortar: 0.01, weather: 0.3, seed: 1794 });
  const asphalt = M.ground('asphalt'); const lawn = M.ground('lawn');

  // ---------- the gate ----------
  b.box(granite, 2 * DX + 4.6, 0.6, 33.4, 0, 0, 0); b.box(sand, 2 * DX + 3.2, 0.6, 32.6, 0, 0.6, 0);
  const colG = column({ r: 0.875, h: CH, order: 'doric', seg: 32 });
  colonnade(b, sandCol, colG, COLZ.flatMap(z => [[DX, ST, z], [-DX, ST, z]]));
  // partition walls between passages, solid end pylons with niches
  for (const z of COLZ) {
    const end = Math.abs(z) > 14;
    b.box(sand, 2 * DX - 1.4, CH, end ? 1.9 : 1.6, 0, ST, z + (end ? Math.sign(z) * 0.15 : 0));
    if (!end) for (const s of [-1, 1]) b.box(shade, 0.12, 4.2, 1.1, s * 1.8, ST + 4.5, z); // relief panels in the passages
  }
  b.box(sand, 2 * DX + 1.9, 0.9, 31.6 + 1.9, 0, ST + CH - 0.9, 0); // ceiling slab over the passages
  // entablature with triglyphs
  const EY = ST + CH, EH = 3.0;
  entablature(b, sand, { w: 2 * DX + 1.9, d: 31.6 + 1.9, y: EY, h: EH, over: 0.55 });
  const tri = new THREE.BoxGeometry(0.16, EH * 0.37 * 0.96, 0.78), triMs = [];
  for (const s of [-1, 1]) for (let k = 0; k <= 34; k++) { const z = -16.5 + 33 * k / 34; triMs.push(new THREE.Matrix4().makeTranslation(s * (DX + 1.03), EY + EH * 0.38 + EH * 0.185, z)); }
  b.inst(shade, tri.clone().rotateY(Math.PI / 2), triMs);
  // attic with relief panel and stepped plinth
  const AY = EY + EH;
  b.box(sand, 2 * DX + 1.6, 0.35, 33.2, 0, AY, 0);
  b.box(sand, 2 * DX + 1.0, 3.1, 31.8, 0, AY + 0.35, 0);
  b.box(sand, 2 * DX + 1.8, 0.4, 32.6, 0, AY + 3.45, 0);
  for (const s of [-1, 1]) { b.box(shade, 0.14, 1.9, 11.5, s * (DX + 0.57), AY + 0.9, 0); for (const z of [-11.5, 11.5]) b.box(shade, 0.14, 1.9, 6.5, s * (DX + 0.57), AY + 0.9, z); }
  let py = AY + 3.85;
  for (const [w, d, h] of [[9.6, 14, 0.75], [8.4, 11.6, 0.7], [7.0, 8.8, 0.65]]) { b.box(sand, w, h, d, 0, py, 0); b.box(sand, w + 0.3, 0.12, d + 0.3, 0, py + h - 0.12, 0); py += h; }
  // ---------- Quadriga ----------
  const QY = py;
  const horse = (x, z, front) => {
    const m = mtx(x, QY, z, 0, 1);
    const add = (geo) => b.add(cu, geo, { matrix: m, uv: 'box' });
    const body = new THREE.SphereGeometry(1, 14, 10); body.scale(1.3, 0.56, 0.46); body.translate(0, 1.75, 0); add(body);
    const chest = new THREE.SphereGeometry(0.55, 12, 8); chest.translate(0.85, 1.85, 0); add(chest);
    const rump = new THREE.SphereGeometry(0.52, 12, 8); rump.translate(-0.9, 1.85, 0); add(rump);
    b.add(cu, unitCyl(10), { matrix: m.clone().multiply(beamMatrix([0.95, 2.0, 0], [1.45, 2.85, 0], 0.5, 0.42)) });
    const head = new THREE.SphereGeometry(1, 10, 8); head.scale(0.42, 0.2, 0.17); head.rotateZ(-0.9); head.translate(1.72, 2.72, 0); add(head);
    b.add(cu, new THREE.BoxGeometry(1, 1, 1), { matrix: m.clone().multiply(beamMatrix([0.85, 2.25, 0], [1.38, 3.05, 0], 0.08, 0.2)) }); // mane
    const legs = front
      ? [[[0.85, 1.45, 0.2], [1.35, 1.35, 0.2], [1.5, 0.85, 0.2]], [[0.8, 1.45, -0.2], [1.25, 1.1, -0.2], [1.2, 0.6, -0.2]], [[-0.95, 1.45, 0.2], [-1.25, 0.75, 0.2], [-1.05, 0.0, 0.2]], [[-0.9, 1.45, -0.2], [-0.8, 0.75, -0.2], [-1.0, 0.0, -0.2]]]
      : [[[0.85, 1.45, 0.2], [0.95, 0.75, 0.2], [0.9, 0.0, 0.2]], [[0.8, 1.45, -0.2], [1.2, 1.05, -0.2], [1.4, 0.5, -0.2]], [[-0.95, 1.45, 0.2], [-1.15, 0.75, 0.2], [-1.0, 0.0, 0.2]], [[-0.9, 1.45, -0.2], [-0.8, 0.75, -0.2], [-1.0, 0.0, -0.2]]];
    for (const [a, c, d] of legs) { b.add(cu, unitCyl(8), { matrix: m.clone().multiply(beamMatrix(a, c, 0.22, 0.22)) }); b.add(cu, unitCyl(8), { matrix: m.clone().multiply(beamMatrix(c, d, 0.14, 0.14)) }); }
    b.add(cu, unitCyl(8), { matrix: m.clone().multiply(beamMatrix([-1.25, 1.95, 0], [-1.6, 0.9, 0], 0.16, 0.16)) });
  };
  [[-2.3, true], [-0.78, false], [0.78, false], [2.3, true]].forEach(([z, f]) => horse(1.4, z, f));
  // chariot with wheels, Victoria with wings and the staff (wreath, Iron Cross, eagle)
  const CX = -1.3;
  b.add(cu, prism([[CX - 0.9, -0.9], [CX + 0.5, -1.0], [CX + 0.9, 0], [CX + 0.5, 1.0], [CX - 0.9, 0.9]], QY + 0.6, QY + 1.6));
  for (const s of [-1, 1]) { const w = new THREE.TorusGeometry(0.62, 0.07, 6, 20); w.translate(CX - 0.3, QY + 0.62, s * 1.05); b.add(cu, w, { uv: 'box' }); }
  b.add(cu, lathe([[0.42, 0], [0.38, 0.8], [0.28, 1.45], [0.2, 1.7], [0.14, 1.85], [0.17, 2.0], [0.13, 2.18], [0, 2.25]], 14).translate(CX, QY + 1.05, 0), { uv: 'box' });
  for (const s of [-1, 1]) {
    const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.bezierCurveTo(0.3, 0.6, 0.5, 1.4, 0.25, 2.0); ws.bezierCurveTo(0.05, 1.5, -0.15, 0.9, -0.1, 0.0); ws.lineTo(0, 0);
    const wg = new THREE.ExtrudeGeometry(ws, { depth: 0.06, bevelEnabled: false }); wg.rotateY(Math.PI / 2); wg.rotateX(-s * 0.55); wg.translate(CX - 0.25, QY + 2.4, s * 0.25); b.add(cu, wg, { uv: 'box' });
  }
  b.add(cu, unitCyl(6), { matrix: beamMatrix([CX + 0.2, QY + 2.6, 0.3], [CX + 0.35, QY + 4.9, 0.45], 0.07, 0.07) }); // raised arm & staff
  const wr = new THREE.TorusGeometry(0.38, 0.06, 6, 16); wr.rotateY(Math.PI / 2); wr.translate(CX + 0.36, QY + 5.0, 0.46); b.add(cu, wr, { uv: 'box' });
  b.box(cu, 0.06, 0.5, 0.14, CX + 0.36, QY + 4.75, 0.46); b.box(cu, 0.06, 0.14, 0.5, CX + 0.36, QY + 4.93, 0.46);
  const eg = new THREE.SphereGeometry(0.2, 8, 6); eg.translate(CX + 0.36, QY + 5.55, 0.46); b.add(cu, eg, { uv: 'box' });
  b.box(cu, 0.08, 0.08, 0.8, CX + 0.36, QY + 5.55, 0.46);
  // ---------- gatehouses (Torhäuser) with Doric porticos ----------
  const smallCol = column({ r: 0.5, h: 7.2, order: 'doric', seg: 24 });
  for (const s of [-1, 1]) {
    const zc = s * 26;
    b.box(sand, 2 * DX + 1.0, 6.6, 4.4, 0, 0, s * 18.6); b.box(sand, 2 * DX + 1.4, 0.5, 4.8, 0, 6.6, s * 18.6); // connecting wall
    b.box(granite, 16, 0.8, 10.4, 0, 0, zc); b.box(sand, 10, 8.9, 8.8, 0, 0.8, zc);
    colonnade(b, sandCol, smallCol, [-3.3, -1.1, 1.1, 3.3].flatMap(z => [[7.4, 0.8, zc + z], [-7.4, 0.8, zc + z]]));
    for (const sx of [-1, 1]) { b.box(sand, 5.2, 1.6, 9.6, sx * 5.9, 8.0, zc); pediment(b, sand, { w: 9.8, h: 1.9, depth: 4.4, x: sx * 6.2, y: 9.6, z: zc, rotY: Math.PI / 2, cornice: 0.35 }); }
    b.box(sand, 10.4, 1.2, 9.4, 0, 9.6, zc); b.box(shade, 9, 0.6, 8, 0, 10.8, zc);
  }
  // ---------- Pariser Platz & approaches ----------
  b.add(pave, prism(rect(-60, 130, -62, 62), -0.02, 0.04, 'top'));
  for (const s of [-1, 1]) { b.add(lawn, prism(rect(32, 98, s > 0 ? 16 : -46, s > 0 ? 46 : -16), 0.04, 0.12, 'top')); const f = lathe([[0, 0], [4.2, 0], [4.2, 0.6], [3.9, 0.6], [3.9, 0.2], [0, 0.2]], 32); f.translate(65, 0.1, s * 31); b.add(granite, f, { uv: 'box' }); b.add(M.glass(0x6f8fa0, { roughness: 0.05 }), new THREE.CylinderGeometry(3.85, 3.85, 0.1, 32).translate(65, 0.55, s * 31));
    // Pariser Platz fountains: a centre bowl and a jet, so the basin reads as a fountain and not a dark disc up close
    b.add(granite, lathe([[0.5, 0], [0.35, 0.5], [0.3, 0.9], [1.1, 1.1], [1.15, 1.3], [0, 1.3]], 24).translate(65, 0.5, s * 31), { uv: 'box' });
    b.add(M.glass(0xe8f2f6, { roughness: 0.02 }), lathe([[0.12, 0], [0.08, 1.2], [0.03, 2.0], [0, 2.1]], 12).translate(65, 1.75, s * 31)); }
  b.add(asphalt, prism(rect(-2600, -60, -26, 26), -0.02, 0.05, 'top'));
  b.add(asphalt, prism(rect(130, 2800, -30, 30), -0.02, 0.05, 'top'));
  b.add(asphalt, prism(rect(-60, -30, -900, 900), -0.01, 0.045, 'top'));
  // buildings framing the square (Adlon, Academy of Arts, DZ Bank, embassies, Haus Liebermann/Sommer)
  const facade = [
    M.windows({ wall: '#e6dcc6', glass: '#2d3640', floorH: 3.6, bayW: 3.4, winW: 1.7, winH: 2.2, seed: 61 }),
    M.windows({ wall: '#d3c7b0', glass: '#2a333c', floorH: 3.5, bayW: 3.0, winW: 1.6, winH: 2.3, seed: 62 }),
    M.windows({ wall: '#efe9dc', glass: '#323b44', floorH: 3.7, bayW: 3.6, winW: 2.2, winH: 2.0, seed: 63 }),
    M.curtain({ glass: '#5f7886', spandrel: '#3a464c', frame: '#a9adb0', floorH: 3.6, panelW: 1.6, seed: 64 }),
  ];
  const roofM = M.roof('#5a5c5f');
  const bld = (x0, x1, z0, z1, h, k) => { b.add(facade[k % facade.length], prism(rect(x0, x1, z0, z1), 0, h)); b.add(roofM, prism(rect(x0 + 2, x1 - 2, z0 + 2, z1 - 2), h, h + 3.5, 'both')); };
  bld(16, 22, 48, 70, 14, 0); bld(16, 22, -70, -48, 14, 1);           // Haus Liebermann & Haus Sommer
  bld(26, 60, 62, 100, 22, 3); bld(60, 92, 62, 100, 22, 1); bld(92, 130, 62, 100, 24, 0);   // north side
  bld(26, 58, -100, -62, 22, 2); bld(58, 92, -100, -62, 22, 3); bld(92, 130, -100, -62, 24, 1); // south side (Adlon at the corner)
  bld(134, 175, 30, 80, 22, 2); bld(134, 175, -80, -30, 22, 0);
  // Reichstag with its glass dome
  const RX = -125, RZ = 265;
  const rsand = M.stone({ color: '#c9bea5', bw: 1.3, bh: 0.6, cols: 4, mortar: 0.008, weather: 0.6, seed: 1894 });
  b.add(M.windows({ wall: '#cdbf a2'.replace(' ', ''), glass: '#3a4046', floorH: 6.5, bayW: 5.2, winW: 2.3, winH: 3.8, seed: 1895 }), prism(rect(RX - 47, RX + 47, RZ - 66, RZ + 66), 0, 27));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(rsand, prism(rect(RX + sx * 47 - 11, RX + sx * 47 + 11, RZ + sz * 66 - 11, RZ + sz * 66 + 11), 0, 40));
  colonnade(b, rsand, column({ r: 0.9, h: 16, order: 'corinthian', seg: 20 }), [-15, -9, -3, 3, 9, 15].map(z => [RX - 51, 6, RZ + z]));
  b.box(rsand, 8, 6, 36, RX - 51, 0, RZ); b.box(rsand, 6, 4, 36, RX - 51, 22, RZ);
  pediment(b, rsand, { w: 36, h: 5, depth: 5, x: RX - 51, y: 26, z: RZ, rotY: -Math.PI / 2, cornice: 0.6 });
  const dome = lathe(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [20 * Math.cos(t * Math.PI / 2 * 0.92), 27 + 23.5 * Math.sin(t * Math.PI / 2)]; }), 48);
  dome.translate(RX, 0, RZ); b.add(M.glass(0x9fb3bd, { roughness: 0.06, metalness: 0.3, opacity: 0.55 }), dome, { uv: 'keep' });
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; b.add(M.metal('#a0a4a8'), unitCyl(5), { matrix: beamMatrix([RX + Math.cos(a) * 20, 27, RZ + Math.sin(a) * 20], [RX + Math.cos(a) * 3, 50, RZ + Math.sin(a) * 3], 0.25, 0.25) }); }
  // Victory Column (Siegessäule) at the Großer Stern, ~1.9 km west
  const VX = -1900;
  b.add(M.stone({ color: '#a0503f', bw: 1, bh: 0.5, seed: 1873 }), prism(rect(VX - 10, VX + 10, -10, 10), 0, 7));
  b.add(sand, lathe([[3.6, 0], [3.4, 0], [3.4, 9], [3.9, 9.5], [3.0, 10], [3.0, 20], [3.5, 20.5], [2.6, 21], [2.6, 31], [3.1, 31.5], [2.3, 32], [2.3, 42], [3.2, 42.5], [3.2, 44], [0, 44]], 24).translate(VX, 7, 0), { uv: 'box' });
  b.add(M.gold(), lathe([[0.9, 0], [0.7, 4], [0.5, 7.5], [0.2, 8.3], [0, 8.4]], 12).translate(VX, 51, 0), { uv: 'box' });
  for (const s of [-1, 1]) b.add(M.gold(), new THREE.BoxGeometry(0.3, 3.2, 1.4).rotateX(s * 0.5).translate(VX - 0.3, 56.5, s * 0.8));
  // Fernsehturm on the eastern skyline (Alexanderplatz)
  const TX = 2450, TZ = 380;
  b.add(M.concrete('#cfcfcf'), lathe([[16, 0], [9, 20], [5.5, 60], [4.6, 190], [4.4, 250], [0, 250]], 24).translate(TX, 0, TZ), { uv: 'box' });
  const ball = new THREE.SphereGeometry(16, 32, 20); ball.translate(TX, 212, TZ); b.add(M.metal('#b9bfc4', { roughness: 0.25 }), ball, { uv: 'box' });
  b.add(M.paint('#c8312a'), new THREE.CylinderGeometry(1.6, 2.2, 40, 10).translate(TX, 250, TZ), { uv: 'box' });
  b.add(M.paint('#e8e8e8'), new THREE.CylinderGeometry(0.6, 1.4, 78, 8).translate(TX, 309, TZ), { uv: 'box' });

  b.finish({ group: g });

  // ---------- Berlin, Tiergarten, Unter den Linden ----------
  const tier = (x, z) => x < -30 && x > -2700 && z > -900 && z < 620 && !(x > -200 && z > 170);
  const berlin = city({ rInner: 120, rOuter: 3000, block: 72, street: 22, seed: 1990, hMin: 18, hMax: 30, tallChance: 0.02, tallMax: 90, density: 0.9,
    styles: [
      M.windows({ wall: '#dcd2bf', glass: '#2a333c', floorH: 3.6, bayW: 3.2, winW: 1.7, winH: 2.1, seed: 71 }),
      M.windows({ wall: '#c9c2b5', glass: '#2d3640', floorH: 3.4, bayW: 3.0, winW: 1.6, winH: 2.0, seed: 72 }),
      M.windows({ wall: '#ece5d6', glass: '#323a44', floorH: 3.5, bayW: 3.4, winW: 1.8, winH: 2.2, seed: 73 }),
      M.windows({ wall: '#b8b3aa', glass: '#28313a', floorH: 3.2, bayW: 2.8, winW: 1.7, winH: 1.8, seed: 74 }),
      M.curtain({ glass: '#5c7684', spandrel: '#36424a', frame: '#a3a7aa', floorH: 3.7, panelW: 1.6, seed: 75 }),
    ],
    groundMask: (x, z) => !tier(x, z),
    exclude: (x, z) => tier(x, z) || (x > -80 && x < 180 && Math.abs(z) < 110) || (Math.abs(z) < 40 && x > 0) || (x > -210 && x < -30 && z > 150 && z < 400) || Math.hypot(x - TX, z - TZ) < 60 });
  g.add(berlin);
  const TR = rng(5);
  g.add(trees(scatter(5200, { r0: 40, r1: 2800, seed: 81, test: (x, z) => tier(x, z) && Math.abs(z) > 34 && !(x > -70 && x < -20 && Math.abs(z) < 900 && Math.abs(x + 45) < 18) && !(Math.hypot(x - VX, z) < 60) }), { kind: 'broadleaf', scale: 2.4, seed: 82, color: 0x46692f }));
  const linden = []; for (const z of [-24, -16, 16, 24]) linden.push(...rowPoints(185, z, 1400, z, 9));
  g.add(trees(linden, { kind: 'broadleaf', scale: 1.7, seed: 83, color: 0x58783a }));
  void TR;

  return {
    group: g, ground: { kind: 'grass' },
    camera: { dist: 95, el: 6, az: 118, target: [0, 13, 0], min: 12, max: 8000 },
    focus: new THREE.Box3(new THREE.Vector3(-8, 0, -32), new THREE.Vector3(8, 26, 32)), shadowRadius: 120, fogDensity: 1 / 4500, personAt: [9, 0, 6.5],
  };
}
