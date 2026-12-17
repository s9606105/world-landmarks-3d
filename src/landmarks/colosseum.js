// Colosseum (Flavian Amphitheatre, AD 70–80): ellipse 189 × 156 m, 48 m high; three arcaded storeys of 80 arches
// (Tuscan, Ionic, Corinthian engaged columns) and a pilastered attic with small windows; arena 87 × 55 m with the
// exposed hypogeum and a partial modern floor. Present state: the outer ring survives only on the north side; on
// the south the inner ring with its arcades is exposed. Arch of Constantine (21 m) to the south-west.
import * as THREE from 'three';
import { Builder, loft, archRing } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { trees, scatter, city } from '../lib/env.js';
import { column, colonnade, entablature } from '../lib/classic.js';
import { rng } from '../lib/noise.js';

const A = 94.5, B = 78;               // outer semi-axes
const ell = (a, b, n = 160) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [a * Math.cos(t), b * Math.sin(t)]; });
const P = (s, th) => [A * s * Math.cos(th), B * s * Math.sin(th)];
const tangentAngle = (s, th) => Math.atan2(B * s * Math.cos(th), -A * s * Math.sin(th)); // direction of the curve in xz

function bayFrame(s, th0, th1) {
  const [x0, z0] = P(s, th0), [x1, z1] = P(s, th1); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const w = Math.hypot(x1 - x0, z1 - z0); const ang = Math.atan2(z1 - z0, x1 - x0);
  return { cx, cz, w, rotY: -ang, x0, z0 };
}
// one arcaded storey on the ellipse ring of scale s over [th0, th1] with nb bays
function storey(b, mats, { s, th0, th1, nb, y, h, thick = 2.4, order, colR = 0.55, attic = false }) {
  const { trav, trav2, dark } = mats; const col = order ? column({ r: colR, h: h - 1.6, order, seg: 12, flutes: 0 }) : null; const cms = [];
  for (let i = 0; i < nb; i++) {
    const t0 = th0 + (th1 - th0) * i / nb, t1 = th0 + (th1 - th0) * (i + 1) / nb; const f = bayFrame(s, t0, t1);
    const m = new THREE.Matrix4().makeRotationY(f.rotY).setPosition(f.cx, 0, f.cz);
    if (attic) {
      b.add(trav, new THREE.BoxGeometry(f.w + 0.05, h, thick).translate(0, y + h / 2, 0), { matrix: m });
      b.add(trav2, new THREE.BoxGeometry(0.9, h - 1.2, 0.5).translate(-f.w / 2, y + h / 2 - 0.3, thick / 2 + 0.2), { matrix: m });
      if (i % 2 === 0) b.add(dark, new THREE.BoxGeometry(1.4, 2.2, 0.2).translate(0, y + h * 0.45, thick / 2 + 0.02), { matrix: m });
      for (const k of [-0.25, 0.25]) b.add(trav2, new THREE.BoxGeometry(0.5, 0.6, 1.2).translate(k * f.w, y + h - 3.2, thick / 2 + 0.4), { matrix: m }); // corbels for the velarium masts
      continue;
    }
    const open = f.w * 0.62, pier = (f.w - open) / 2; const ah = h - 3.2; const rr = open / 2;
    for (const sx of [-1, 1]) b.add(trav, new THREE.BoxGeometry(pier, h, thick).translate(sx * (open / 2 + pier / 2), y + h / 2, 0), { matrix: m });
    b.add(trav, new THREE.BoxGeometry(open, h - ah - rr + 0.4, thick).translate(0, y + ah + rr + (h - ah - rr + 0.4) / 2 - 0.4, 0), { matrix: m });
    const ar = archRing(rr, rr + 0.9, thick, 10); ar.translate(0, y + ah, 0); b.add(trav, ar, { matrix: m });
    const fill = new THREE.Shape(); fill.moveTo(-rr - 0.01, 0); fill.lineTo(-rr - 0.01, rr + 0.5); fill.lineTo(rr + 0.01, rr + 0.5); fill.lineTo(rr + 0.01, 0); const hole = new THREE.Path(); hole.absarc(0, 0, rr + 0.85, 0, Math.PI, false); hole.lineTo(-rr - 0.85, 0); fill.holes.push(hole);
    b.add(trav, new THREE.BoxGeometry(open, 0.5, thick).translate(0, y + ah - 0.25 + 0 * rr, thick * 0), { matrix: m.clone().multiply(new THREE.Matrix4().makeScale(1, 0.001, 1)) });
    // spandrel: fill the corners above the arch up to the entablature
    for (const sx of [-1, 1]) b.add(trav, new THREE.BoxGeometry(rr * 0.42, rr * 0.75, thick).translate(sx * (rr - rr * 0.21), y + ah + rr * 0.62, 0), { matrix: m });
    b.add(trav2, new THREE.BoxGeometry(f.w + 0.1, 1.3, thick + 0.8).translate(0, y + h - 0.65, 0), { matrix: m });   // entablature band
    if (col) { const p = new THREE.Vector3(-f.w / 2, y, thick / 2 + colR * 0.5).applyMatrix4(m); cms.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); }
  }
  if (col) b.inst(trav2, col, cms);
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(17);
  const trav = floodlit(M.stone({ color: '#cdb995', bw: 1.4, bh: 0.62, cols: 4, mortar: 0.01, weather: 0.55, seed: 121 }), 0xffc98a, 0.7);
  const trav2 = floodlit(M.stone({ color: '#c5b08a', bw: 0.9, bh: 0.5, cols: 3, weather: 0.6, seed: 122 }), 0xffc98a, 0.65);
  const brick = floodlit(M.brick({ color: '#9a6a4c', seed: 123 }), 0xffb070, 0.45);
  const dark = M.plain('#2a2520', { roughness: 0.95 });
  const brickD = M.brick({ color: '#9a6a4c', seed: 123, side: THREE.DoubleSide });
  const mats = { trav, trav2, dark };
  const NB = 80, step = Math.PI * 2 / NB;
  // ---- outer ring, surviving on the north side (bays 6..33 → roughly 27°..149°) ----
  const k0 = 6, k1 = 34; const th0 = k0 * step, th1 = k1 * step; const nb = k1 - k0;
  storey(b, mats, { s: 1, th0, th1, nb, y: 0, h: 10.5, order: 'tuscan', colR: 0.6 });
  storey(b, mats, { s: 1, th0, th1, nb, y: 10.5, h: 11.9, order: 'ionic', colR: 0.55 });
  storey(b, mats, { s: 1, th0, th1, nb, y: 22.4, h: 11.0, order: 'corinthian', colR: 0.5 });
  storey(b, mats, { s: 1, th0, th1, nb, y: 33.4, h: 14.6, attic: true });
  // stepped broken ends with the 19th-century brick buttresses (Stern east, Valadier west)
  for (const [th, sgn] of [[th0, -1], [th1, 1]]) for (let k = 0; k < 6; k++) { const t = th + sgn * (k + 0.5) * step * 0.55; const [x, z] = P(0.99, t); const hh = 46 - k * 8; const bx = new THREE.BoxGeometry(step * 0.55 * 86 + 0.3, hh, 3.4); bx.rotateY(-tangentAngle(1, t)); bx.translate(x, hh / 2, z); b.add(k === 0 ? brick : trav2, bx); }
  // ---- inner (second) ring exposed elsewhere: two storeys with ragged top ----
  const s2 = 0.885;
  storey(b, mats, { s: s2, th0: th1, th1: th0 + Math.PI * 2, nb: NB - nb, y: 0, h: 10.5, thick: 2.2 });
  storey(b, mats, { s: s2, th0: th1, th1: th0 + Math.PI * 2, nb: NB - nb, y: 10.5, h: 11.4, thick: 2.2 });
  for (let i = 0; i < NB - nb; i++) { const t = th1 + (i + 0.5) * step; const [x, z] = P(s2, t); const hh = 2 + R() * 9 * Math.abs(Math.sin(i * 0.7)); const bx = new THREE.BoxGeometry(5.4, hh, 2.2); bx.rotateY(-tangentAngle(s2, t)); bx.translate(x, 21.9 + hh / 2, z); b.add(brick, bx); }
  // ground-level stubs of the lost outer ring on the south side
  for (let i = 0; i < NB - nb; i++) { const t = th1 + (i + 0.5) * step; const [x, z] = P(1, t); const hh = 0.6 + R() * 1.6; const bx = new THREE.BoxGeometry(2.6, hh, 2.6); bx.rotateY(-tangentAngle(1, t)); bx.translate(x, hh / 2, z); b.add(trav, bx); }
  // ---- cavea: terraced brick/travertine bowl between the rings and the arena wall ----
  const rings = []; const N = 18; const yOf = (t) => 4.2 + 27 * Math.pow(t, 1.15);
  for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 1) / N; const a0 = 46 + (80 - 46) * t0, b0 = 30 + (66 - 30) * t0, a1 = 46 + (80 - 46) * t1, b1 = 30 + (66 - 30) * t1; rings.push({ y: yOf(t0), poly: ell(a0, b0) }, { y: yOf(t0) + 0.01, poly: ell(a1, b1) }); if (k < N - 1) rings.push({ y: yOf(t1) - 0.01, poly: ell(a1, b1) }); }
  b.add(brickD, loft(rings, { caps: 'none' }), { uv: 'box' });
  const outerBowl = loft([{ y: 0, poly: ell(80, 66) }, { y: 31.3, poly: ell(80, 66) }].reverse(), { caps: 'none' }); b.add(brickD, outerBowl);
  // radial vault walls (exposed ruin)
  for (let i = 0; i < NB; i++) { const t = i * step; const [xa, za] = P(0.49, t), [xb, zb] = P(0.85, t); const L = Math.hypot(xb - xa, zb - za); const wall = new THREE.BoxGeometry(L, 3 + R() * 3, 1.0); wall.translate(0, 0, 0); wall.rotateY(-Math.atan2(zb - za, xb - xa)); const tm = 0.5 + R() * 0.3; wall.translate(xa + (xb - xa) * 0.5, yOf(0.55) + (R() - 0.5) * 6, za + (zb - za) * 0.5); b.add(brick, wall); }
  // ---- arena: podium wall, the hypogeum, partial reconstructed floor ----
  b.add(trav, loft([{ y: 0, poly: ell(46, 30) }, { y: 4.4, poly: ell(46, 30) }], { caps: 'none' }));
  b.add(dark, new THREE.PlaneGeometry(88, 56).rotateX(-Math.PI / 2).translate(0, -1.5, 0));
  const hyp = []; for (let x = -40; x <= 40; x += 5) hyp.push([x, 0]);
  for (const [x] of hyp) { const half = 28 * Math.sqrt(Math.max(0, 1 - (x / 44) ** 2)); if (half > 2) b.box(brick, 1.1, 3.6 + R(), half * 2, x, -1.5, 0); }
  for (const z of [-20, -12, -4, 4, 12, 20]) { const half = 44 * Math.sqrt(Math.max(0, 1 - (z / 29) ** 2)); b.box(brick, half * 2, 3.2, 1.0, 0, -1.5, z); }
  b.box(M.wood('#7a5a3a'), 26, 0.5, 46, 32, 2.2, 0);   // modern stage floor at the east end
  b.finish({ group: g });

  // ---- Arch of Constantine (21 × 25.9 × 7.4 m), the Meta Sudans site, Palatine slope, Rome ----
  const ab = new Builder(); const marble = trav;
  const AX = -60, AZ = -150; const am = new THREE.Matrix4().makeRotationY(0.25).setPosition(AX, 0, AZ);
  const sh = new THREE.Shape(); sh.moveTo(-12.95, 0); sh.lineTo(12.95, 0); sh.lineTo(12.95, 15.2); sh.lineTo(-12.95, 15.2); sh.lineTo(-12.95, 0);
  for (const [x, w, h] of [[0, 6.5, 11.5], [-8.1, 3.4, 7.4], [8.1, 3.4, 7.4]]) { const p = new THREE.Path(); p.moveTo(x - w / 2, 0); p.lineTo(x + w / 2, 0); p.lineTo(x + w / 2, h - w / 2); p.absarc(x, h - w / 2, w / 2, 0, Math.PI, false); p.lineTo(x - w / 2, 0); sh.holes.push(p); }
  const ag = new THREE.ExtrudeGeometry(sh, { depth: 7.4, bevelEnabled: false, curveSegments: 16 }); ag.translate(0, 0, -3.7); ab.add(marble, ag, { matrix: am });
  ab.add(marble, new THREE.BoxGeometry(26.4, 5.8, 7.0).translate(0, 18.1, 0), { matrix: am }); ab.add(marble, new THREE.BoxGeometry(27, 0.9, 7.8).translate(0, 15.2, 0), { matrix: am });
  const cc = column({ r: 0.45, h: 8.2, order: 'corinthian', seg: 16 }); const cms = [];
  for (const x of [-11.2, -4.6, 4.6, 11.2]) for (const z of [-4.1, 4.1]) { cms.push(new THREE.Matrix4().makeTranslation(x, 3.3, z).premultiply(am)); ab.add(marble, new THREE.BoxGeometry(1.6, 3.3, 1.6).translate(x, 1.65, z), { matrix: am }); }
  ab.inst(marble, cc, cms);
  // travertine paving & the Via dei Fori Imperiali
  ab.add(M.ground('paving'), new THREE.RingGeometry(0, 120, 96).rotateX(-Math.PI / 2).scale(1.2, 1, 1).translate(0, 0.03, 0));
  ab.box(M.ground('asphalt'), 30, 0.05, 900, -260, 0.04, 380, 0.75);
  g.add(ab.finish());
  g.add(trees([...scatter(90, { r0: 200, r1: 420, seed: 5, test: (x, z) => z < -120 && x < 60 }).map(p => p), ...scatter(30, { r0: 190, r1: 260, seed: 6, test: (x, z) => x > 120 })], { kind: 'cypress', scale: 1.3 }));
  g.add(trees(scatter(80, { r0: 210, r1: 480, seed: 7, test: (x, z) => z < -150 }), { kind: 'broadleaf', scale: 1.6 }));
  const roman = [M.windows({ wall: '#c98d55', glass: '#2b2622', frame: '#e8d8bf', floorH: 3.6, bayW: 3.2, winW: 1.3, winH: 2.2, sill: 0.9, seed: 124 }), M.windows({ wall: '#d9b07a', glass: '#2b2622', frame: '#efe2cc', floorH: 3.5, bayW: 3.0, winW: 1.2, winH: 2.1, sill: 0.9, seed: 125 }), M.windows({ wall: '#b8673f', glass: '#2a2420', frame: '#e5d4b8', floorH: 3.4, bayW: 3.0, winW: 1.2, winH: 2.0, sill: 0.9, seed: 126 })];
  g.add(city({ rInner: 300, rOuter: 2400, block: 55, street: 14, seed: 181, hMin: 12, hMax: 24, tallChance: 0, styles: roman, density: 0.9, groundKind: null, exclude: (x, z) => (z < -150 && x < 300 && x > -700) }));
  return { group: g, ground: { kind: 'paving' }, camera: { dist: 330, el: 22, az: 300, target: [0, 14, 0], max: 4000 }, focus: new THREE.Box3(new THREE.Vector3(-95, 0, -78), new THREE.Vector3(95, 48, 78)), shadowRadius: 260, fogDensity: 1 / 4000, personAt: [-110, 0, 30] };
}
