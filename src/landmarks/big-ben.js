// Elizabeth Tower ("Big Ben", 1859): 96 m, 12 m square shaft of brick clad in Anston limestone; four 7 m Great
// Clock dials centred 55 m up (Prussian-blue and gilt after the 2017–22 restoration); belfry, cast-iron spire with
// gilded tracery, Ayrton Light and cross. Palace of Westminster (265 m river front, Victoria Tower 98.5 m,
// Central Tower 91 m), the Thames, green-painted Westminster Bridge, and the London Eye on the South Bank.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { lancetAt } from '../lib/gothic.js';
import { floodlit } from '../lib/lattice.js';
import { trees, rowPoints } from '../lib/env.js';
import { londonCity } from '../lib/london.js';

const FACES = [['+z', 0], ['+x', Math.PI / 2], ['-z', Math.PI], ['-x', -Math.PI / 2]];
const onFace = (geo, ry, off) => { geo.translate(0, 0, off); geo.rotateY(ry); return geo; };

function gothicTower(b, mats, { x, z, w, h, pinH = 6, panelRows = 6, top = 'flat' }) {
  const { st, st2, glass } = mats;
  b.box(st, w, h, w, x, 0, z);
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { b.box(st2, 1.6, h + 1, 1.6, x + dx * (w / 2), 0, z + dz * (w / 2)); b.add(st2, new THREE.ConeGeometry(0.95, pinH, 8).translate(x + dx * w / 2, h + 1 + pinH / 2, z + dz * w / 2)); }
  for (const [dir, ry] of FACES) for (let r = 0; r < panelRows; r++) for (let c = -1; c <= 1; c++) { const gm = lancetAt(w / 5.2, h / panelRows * 0.62, c * w / 3.4, 4 + r * (h - 6) / panelRows, 0, '+z'); onFace(gm, ry, w / 2 + 0.05); gm.translate(x, 0, z); b.add(glass, gm); }
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const st = floodlit(M.stone({ color: '#d9c08c', bw: 0.9, bh: 0.42, cols: 4, mortar: 0.005, weather: 0.2, seed: 91 }), 0xffd79a, 0.7);
  const st2 = floodlit(M.stone({ color: '#cfb37c', bw: 0.6, bh: 0.4, cols: 3, weather: 0.25, seed: 92 }), 0xffd79a, 0.7);
  const glass = M.plain('#23282e', { roughness: 0.45, metalness: 0.2 });
  const iron = M.paint('#3a4048', { roughness: 0.5 }); const gilt = M.gold('#d6a840');
  const blueP = M.paint('#1f3557', { roughness: 0.5 });
  const dial = M.plain('#f4f1e6', { roughness: 0.35 }); dial.emissive = new THREE.Color(0xfff2cc); dial.emissiveIntensity = 0; dial.userData.night = 1.4;
  const H1 = 49, W = 12;
  // ---- shaft ----
  b.box(st, W, H1, W, 0, 0, 0); b.box(st2, W + 1.2, 2.2, W + 1.2, 0, 0, 0);
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.box(st2, 1.4, H1 + 1, 1.4, dx * W / 2, 0, dz * W / 2);
  for (const [dir, ry] of FACES) {
    for (const c of [-3, 3]) { const p = new THREE.BoxGeometry(0.6, H1, 0.5); onFace(p.translate(c, H1 / 2, 0), ry, W / 2 + 0.2); b.add(st2, p); }
    for (let r = 0; r < 9; r++) for (const c of [-1.5, 0, 1.5]) { const gm = lancetAt(1.0, 3.2, c, 6 + r * 4.7, 0, '+z'); onFace(gm, ry, W / 2 + 0.06); b.add(glass, gm); }
    for (let r = 0; r < 9; r++) { const band = new THREE.BoxGeometry(W - 1, 0.35, 0.4); onFace(band.translate(0, 5.4 + r * 4.7, 0), ry, W / 2 + 0.15); b.add(st2, band); }
  }
  // ---- clock stage 49–62 m (slightly projecting), dials 7 m, centre 55 m ----
  const CW = W + 1.4; b.box(st, CW, 13, CW, 0, H1, 0); b.box(st2, CW + 0.8, 1.0, CW + 0.8, 0, H1, 0); b.box(st2, CW + 1.0, 1.2, CW + 1.0, 0, H1 + 13, 0);
  for (const [dir, ry] of FACES) {
    const surround = new THREE.BoxGeometry(9.2, 9.2, 0.3); onFace(surround.translate(0, 55.3, 0), ry, CW / 2 + 0.12); b.add(blueP, surround);
    const ring = new THREE.TorusGeometry(3.55, 0.22, 8, 64); onFace(ring.translate(0, 55.3, 0), ry, CW / 2 + 0.4); b.add(gilt, ring);
    const face = new THREE.CircleGeometry(3.45, 64); onFace(face.translate(0, 55.3, 0), ry, CW / 2 + 0.32); b.add(dial, face);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const mk = new THREE.BoxGeometry(0.22, 0.75, 0.06); mk.translate(0, 2.85, 0); mk.rotateZ(a); onFace(mk.translate(0, 55.3, 0), ry, CW / 2 + 0.36); b.add(iron, mk); }
    for (let k = 0; k < 4; k++) { const sp = new THREE.CircleGeometry(0.55, 12); const a = Math.PI / 4 + k * Math.PI / 2; onFace(sp.translate(Math.cos(a) * 4.25, 55.3 + Math.sin(a) * 4.25, 0), ry, CW / 2 + 0.3); b.add(gilt, sp); }
    // hands (about 3:20 pm)
    const hh = new THREE.BoxGeometry(0.3, 1.9, 0.08); hh.translate(0, 0.95, 0); hh.rotateZ(-Math.PI / 2 * 1.11); onFace(hh.translate(0, 55.3, 0), ry, CW / 2 + 0.44); b.add(iron, hh);
    const mh = new THREE.BoxGeometry(0.2, 3.0, 0.08); mh.translate(0, 1.5, 0); mh.rotateZ(-Math.PI * 2 * 20 / 60); onFace(mh.translate(0, 55.3, 0), ry, CW / 2 + 0.48); b.add(iron, mh);
    // inscription band & gable with pinnacles above the dial
    const gf = new THREE.Shape(); gf.moveTo(-4.8, 0); gf.lineTo(4.8, 0); gf.lineTo(0, 3.6); gf.lineTo(-4.8, 0);
    const gb = new THREE.ExtrudeGeometry(gf, { depth: 0.6, bevelEnabled: false }); onFace(gb.translate(0, H1 + 14.2, -0.3), ry, CW / 2 - 0.2); b.add(st2, gb);
  }
  // ---- belfry 63–72 m: arcaded, then the spire ----
  b.box(st, W - 0.6, 9, W - 0.6, 0, 63, 0);
  for (const [dir, ry] of FACES) for (let c = -2; c <= 2; c++) { const gm = lancetAt(1.4, 6.2, c * 2.1, 64.2, 0, '+z'); onFace(gm, ry, (W - 0.6) / 2 + 0.06); b.add(glass, gm); const col = new THREE.CylinderGeometry(0.17, 0.17, 6.5, 6); onFace(col.translate(c * 2.1 + 1.05, 67.4, 0), ry, (W - 0.6) / 2 + 0.25); b.add(st2, col); }
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { b.box(st2, 1.5, 10, 1.5, dx * 6.2, 62, dz * 6.2); b.add(st2, new THREE.ConeGeometry(0.85, 5.5, 8).translate(dx * 6.2, 74.75, dz * 6.2)); b.add(gilt, new THREE.SphereGeometry(0.28, 8, 6).translate(dx * 6.2, 77.6, dz * 6.2)); }
  b.box(st2, W + 0.6, 1.0, W + 0.6, 0, 72, 0);
  // cast-iron spire (four-sided, steep, concave), with two tiers of gilded dormers
  b.add(iron, lathe([[7.2, 73], [6.4, 76], [4.6, 80], [2.6, 84.5], [1.8, 86.5]], 4, Math.PI / 4), { uv: 'keep' });
  // dormers stand on the sloping spire: front at the roof face where they start, with an iron cheek block behind
  // filling the wedge up to the roof (the faces sit at r * cos 45deg of the 4-sided lathe above)
  const spireFace = (y) => { const P = [[73, 7.2], [76, 6.4], [80, 4.6], [84.5, 2.6], [86.5, 1.8]]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return (P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t) * Math.SQRT1_2; } return 1.8 * Math.SQRT1_2; };
  for (const [dir, ry] of FACES) { for (const [y, s] of [[76.5, 1.3], [81.5, 0.9]]) { const f0 = spireFace(y), f1 = spireFace(y + s * 2.6), d = f0 - f1 + 0.3; const dm = lancetAt(s * 1.2, s * 2.6, 0, y, 0, '+z'); onFace(dm, ry, f0 + 0.05); b.add(gilt, dm); b.add(iron, onFace(new THREE.BoxGeometry(s * 1.2, s * 2.6, d).translate(0, y + s * 1.3, -d / 2), ry, f0)); } }
  // Ayrton Light lantern, then the upper spirelet and the cross
  b.add(glass, new THREE.CylinderGeometry(1.4, 1.4, 2.2, 8).translate(0, 87.6, 0)); b.add(gilt, new THREE.CylinderGeometry(1.55, 1.55, 0.25, 8).translate(0, 88.8, 0));
  b.add(iron, new THREE.ConeGeometry(1.5, 5.8, 4).rotateY(Math.PI / 4).translate(0, 91.8, 0));
  b.add(gilt, new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6).translate(0, 95.6, 0)); b.add(gilt, new THREE.BoxGeometry(1.0, 0.12, 0.12).translate(0, 96.1, 0));
  const ayrton = M.emissive(0xfff3d0, 3); ayrton.userData.dayGlow = 0; b.add(ayrton, new THREE.CylinderGeometry(1.2, 1.2, 1.8, 8).translate(0, 87.6, 0));
  b.finish({ group: g });

  // ---- Palace of Westminster (river front along x ≈ +4, from z = -12 south to z = -280) ----
  const pb = new Builder();
  const win = floodlit(M.windows({ wall: '#c2a46c', glass: '#262b30', frame: '#b89b65', floorH: 5.2, bayW: 3.2, winW: 1.5, winH: 3.6, sill: 1.0, seed: 93, lit: 0.6 }), 0xffd79a, 0.5);
  const slate = M.roof('#4f5a63');
  const mats = { st, st2, glass };
  const block = (x0, x1, z0, z1, h) => { const w = x1 - x0, d = z1 - z0; pb.box(win, w, h, d, (x0 + x1) / 2, 0, (z0 + z1) / 2); pb.box(st2, w + 0.6, 1.2, d + 0.6, (x0 + x1) / 2, h, (z0 + z1) / 2);
    // steep slate roof along the long axis
    const s = new THREE.Shape(); const span = Math.min(w, d); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(0, Math.min(9, span * 0.32)); s.lineTo(-span / 2, 0);
    const L = Math.max(w, d); const rg = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); rg.translate(0, h + 1.2, -L / 2); if (w > d) rg.rotateY(Math.PI / 2); rg.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); pb.add(slate, rg);
    // pinnacles along the parapet
    const n = Math.floor(L / 4.6); for (let i = 0; i <= n; i++) { const t = -L / 2 + i * L / n; for (const sd of [-1, 1]) { const px = w > d ? (x0 + x1) / 2 + t : (x0 + x1) / 2 + sd * w / 2, pz = w > d ? (z0 + z1) / 2 + sd * d / 2 : (z0 + z1) / 2 + t; pb.add(st2, new THREE.ConeGeometry(0.35, 3.2, 6).translate(px, h + 2.6, pz)); } } };
  block(-30, 4, -280, -14, 22); block(-75, -30, -265, -40, 19); block(-62, -12, -150, -110, 24);
  for (let i = 0; i < 9; i++) { const z = -26 - i * 29; pb.box(st2, 4, 26, 4, 5, 0, z); pb.add(st2, new THREE.ConeGeometry(2.0, 6, 8).translate(5, 29, z)); } // river-front turrets
  gothicTower(pb, mats, { x: -48, z: -262, w: 23, h: 87, pinH: 11, panelRows: 9 });                  // Victoria Tower
  pb.box(st2, 24.5, 2.2, 24.5, -48, 87, -262); pb.add(iron, new THREE.CylinderGeometry(0.25, 0.3, 14, 8).translate(-48, 96, -262));
  const flag = M.plain('#c8202f', { side: THREE.DoubleSide }); pb.add(flag, new THREE.PlaneGeometry(7, 3.5).translate(-44.4, 100.5, -262));
  // Central Tower: octagonal lantern and spire (91 m)
  pb.add(st, new THREE.CylinderGeometry(9, 9.5, 48, 8).translate(-37, 24, -130)); pb.add(st2, new THREE.CylinderGeometry(10.2, 10.2, 1.4, 8).translate(-37, 48.5, -130));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; const gm = lancetAt(2.6, 10, 0, 33, 0, '+z'); gm.translate(0, 0, 9.1); gm.rotateY(a); gm.translate(-37, 0, -130); pb.add(glass, gm); pb.add(st2, new THREE.ConeGeometry(0.8, 6, 6).translate(-37 + Math.sin(a + Math.PI / 8) * 10, 52, -130 + Math.cos(a + Math.PI / 8) * 10)); }
  pb.add(st2, new THREE.ConeGeometry(8.6, 42, 8).translate(-37, 70, -130));
  pb.finish({ group: g });

  // ---- the Thames, Westminster Bridge, South Bank, London Eye ----
  const lb = new Builder(); const quay = M.stone({ color: '#a9a294', bw: 1.2, bh: 0.6, seed: 94 }); const pave = M.ground('paving'); const asph = M.ground('asphalt');
  const land = (x0, x1, z0, z1) => { lb.box(quay, x1 - x0, 6, z1 - z0, (x0 + x1) / 2, -6, (z0 + z1) / 2); lb.add(pave, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2)); };
  land(-3000, 14, -3000, 3000); land(262, 3000, -3000, 3000);
  const green = M.paint('#4f7a5a', { roughness: 0.55 }); const bstone = M.stone({ color: '#b8b0a0', seed: 95 });
  lb.box(asph, 250, 0.4, 26, 138, 1.2, 28); lb.box(green, 250, 1.3, 0.5, 138, 1.6, 15.2); lb.box(green, 250, 1.3, 0.5, 138, 1.6, 40.8);
  for (let k = 0; k < 7; k++) { const cx = 14 + (k + 0.5) * 248 / 7; const sh = new THREE.Shape(); const span = 248 / 7; sh.moveTo(-span / 2, -6); sh.lineTo(span / 2, -6); sh.lineTo(span / 2, 1.6); sh.lineTo(-span / 2, 1.6); const hole = new THREE.Path(); hole.absellipse(0, -6, span / 2 - 3, 6, 0, Math.PI, false); sh.holes.push(hole); const ag = new THREE.ExtrudeGeometry(sh, { depth: 26, bevelEnabled: false }); ag.translate(cx, 0, 15); lb.add(green, ag); }
  for (let k = 0; k <= 7; k++) lb.box(bstone, 5, 8, 28, 14 + k * 248 / 7, -6, 28);
  for (let k = 0; k < 30; k++) for (const z of [16, 40]) lb.add(iron, new THREE.CylinderGeometry(0.12, 0.15, 5, 6).translate(20 + k * 8.2, 4, z));
  // London Eye (135 m, 120 m wheel, 32 capsules) on the South Bank
  const ex = 300, ez = 120, R = 60, ey = 75; const white = M.paint('#eef1f3', { roughness: 0.4 });
  const eye = new Builder();
  const rimM = new THREE.Matrix4().makeRotationY(Math.PI / 2 - 0.35).setPosition(ex, ey, ez);
  eye.add(white, new THREE.TorusGeometry(R, 0.9, 8, 128), { matrix: rimM }); eye.add(white, new THREE.TorusGeometry(R - 3, 0.5, 8, 128), { matrix: rimM });
  for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; const sp = new THREE.CylinderGeometry(0.06, 0.06, R, 4); sp.translate(0, R / 2, 0); sp.rotateZ(a); eye.add(iron, sp, { matrix: rimM }); }
  eye.add(white, new THREE.CylinderGeometry(2.5, 2.5, 10, 16).rotateX(Math.PI / 2), { matrix: rimM });
  const cap = M.glass(0xbcd2dc, { env: 1.4 });
  for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; const c = new THREE.SphereGeometry(2.4, 12, 8); c.scale(1, 0.75, 1.6); c.translate(Math.cos(a) * (R + 2.6), Math.sin(a) * (R + 2.6), 0); eye.add(cap, c, { matrix: rimM }); }
  const th = Math.PI / 2 - 0.35, nrm = [Math.sin(th), Math.cos(th)], inp = [Math.cos(th), -Math.sin(th)];
  for (const s of [-1, 1]) { const legA = new THREE.Vector3(ex + nrm[0] * 32 + inp[0] * s * 24, 0, ez + nrm[1] * 32 + inp[1] * s * 24), top = new THREE.Vector3(ex, ey, ez); const L = legA.distanceTo(top); const leg = new THREE.CylinderGeometry(0.9, 1.4, L, 10); leg.translate(0, L / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(legA).normalize()); leg.applyQuaternion(q); leg.translate(legA.x, legA.y, legA.z); eye.add(white, leg); }
  g.add(eye.finish()); g.add(lb.finish());
  g.add(trees([...rowPoints(-14, 40, -14, 200, 10), ...rowPoints(-180, 60, -60, 60, 10), ...rowPoints(272, -400, 272, 600, 11)], { kind: 'broadleaf', scale: 1.4 }));
  g.add(londonCity({ rInner: 100, rOuter: 2300, seed: 161, groundKind: null, exclude: (x, z) => (x > 6 && x < 270) || (x > -100 && x < 10 && z < 0 && z > -300) || (x > -200 && x < 10 && z > -10 && z < 110) || (x > 270 && x < 340 && z > 60 && z < 190) }));
  return { group: g, ground: null, water: { size: 6000, y: -4, color: 0x41524e, distortion: 1.2 }, camera: { dist: 190, el: 9, az: 305, target: [-5, 50, -30], max: 4500 }, focus: new THREE.Box3(new THREE.Vector3(-7, 0, -7), new THREE.Vector3(7, 96, 7)), shadowRadius: 320, fogDensity: 1 / 4200, personAt: [-12, 0, 0] };
}
