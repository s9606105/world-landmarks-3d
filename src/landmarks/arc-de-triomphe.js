// Arc de Triomphe de l'Étoile (1806–1836): 50 m high, 45 m wide, 22 m deep. Main arch 29.19 m high × 14.62 m wide;
// transverse arches 18.68 m × 8.44 m. Four sculpture groups on the pillars (Le Départ de 1792 etc.), six bas-reliefs,
// frieze, cornice and attic with 30 shields. Centre of Place Charles-de-Gaulle, where 12 avenues meet.
import * as THREE from 'three';
import { Builder, wallWithOpenings, archRing } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { rng } from '../lib/noise.js';
import { trees, rowPoints } from '../lib/env.js';
import { parisCity } from '../lib/paris.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(5);
  const st = floodlit(M.stone({ color: '#d2c6ac', bw: 1.6, bh: 0.62, cols: 5, mortar: 0.004, weather: 0.12, seed: 61 }), 0xffe2b0, 0.5);
  const carve = floodlit(M.stone({ color: '#c8bca2', bw: 0.7, bh: 0.5, cols: 3, weather: 0.2, seed: 62 }), 0xffe2b0, 0.55);
  const W = 45, D = 22, MAINW = 14.62, MAINH = 29.19, PW = (W - MAINW) / 2, TW = 8.44, TH = 18.68, CORN = 36.5;
  // two pillars, each pierced by the transverse arch (rotated so the opening runs along x)
  for (const s of [-1, 1]) {
    const p = wallWithOpenings(D, CORN, PW, [{ x: 0, w: TW, h: TH, arch: true }]); p.rotateY(Math.PI / 2); p.translate(s * (MAINW / 2 + PW / 2), 0, 0);
    b.add(st, p);
    // transverse archivolt on the outer face
    const ar = archRing(TW / 2, TW / 2 + 1.1, 0.5, 24); ar.rotateY(Math.PI / 2); ar.translate(s * (W / 2 + 0.2), TH - TW / 2, 0); b.add(carve, ar);
  }
  // span over the main arch
  b.add(st, wallWithOpenings(MAINW + 1.4, CORN, D, [{ x: 0, w: MAINW, h: MAINH, arch: true }]));
  for (const z of [-1, 1]) { const ar = archRing(MAINW / 2, MAINW / 2 + 1.5, 0.6, 32); ar.translate(0, MAINH - MAINW / 2, z * (D / 2 + 0.25)); b.add(carve, ar);
    // keystone-level spandrel figures (Fame), as low reliefs
    for (const sx of [-1, 1]) b.box(carve, 6, 2.2, 0.6, sx * 7.2, MAINH - 2.5, z * (D / 2 + 0.3), sx * 0.35 * z); }
  // coffered barrel vault (rosettes) under the main arch
  for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI; for (let k = -4; k <= 4; k++) b.box(carve, 0.9, 0.25, 0.9, Math.cos(a) * (MAINW / 2 - 0.15), MAINH - MAINW / 2 + Math.sin(a) * (MAINW / 2 - 0.15), k * 2.2); }
  // impost band, plinth and the band of the frieze
  b.box(carve, W + 0.6, 1.0, D + 0.6, 0, TH - 0.6, 0); b.box(carve, W + 1.2, 3.2, D + 1.2, 0, 0, 0);
  b.box(carve, W + 0.8, 3.2, D + 0.8, 0, 31.8, 0);    // grand frieze (Departure/Return of the armies)
  for (let k = 0; k < 90; k++) { const t = k / 89; const x = -W / 2 + t * W; b.box(carve, 0.32, 1.9 + R() * 0.6, 0.4, x, 32.2, D / 2 + 0.55); b.box(carve, 0.32, 1.9 + R() * 0.6, 0.4, x, 32.2, -D / 2 - 0.55); }
  // cornice (with dentils) and attic
  b.box(st, W + 2.6, 1.5, D + 2.6, 0, 35, 0); b.box(st, W + 3.2, 0.9, D + 3.2, 0, CORN, 0);
  for (let k = 0; k < 60; k++) { const x = -W / 2 - 1 + k * (W + 2) / 59; for (const z of [-1, 1]) b.box(carve, 0.3, 0.35, 0.3, x, 34.7, z * (D / 2 + 1.15)); }
  b.box(st, W - 0.4, 11.3, D - 0.4, 0, CORN + 0.9, 0); b.box(st, W + 0.6, 0.9, D + 0.6, 0, 48.2, 0);
  // 30 shields on the attic (names of victories)
  for (let k = 0; k < 30; k++) {
    const per = 2 * (W + D); let s = (k + 0.5) / 30 * per; let x, z, ry;
    if (s < W) { x = -W / 2 + s; z = D / 2; ry = 0; } else if ((s -= W) < D) { x = W / 2; z = D / 2 - s; ry = Math.PI / 2; } else if ((s -= D) < W) { x = W / 2 - s; z = -D / 2; ry = 0; } else { s -= W; x = -W / 2; z = -D / 2 + s; ry = Math.PI / 2; }
    const sh = new THREE.CylinderGeometry(1.0, 1.0, 0.3, 20); sh.rotateX(Math.PI / 2); sh.rotateY(ry); sh.translate(x * 1.0 + Math.sign(x) * (ry ? 0.25 : 0), 43.5, z + Math.sign(z) * (ry ? 0 : 0.25)); b.add(carve, sh);
  }
  // four monumental sculpture groups on the pillar faces (11.6 m tall), plus six bas-relief panels
  for (const z of [-1, 1]) for (const sx of [-1, 1]) {
    const cx = sx * (MAINW / 2 + PW / 2), zz = z * (D / 2 + 1.6);
    b.box(carve, 8.5, 1.8, 3.2, cx, 3.2, z * (D / 2 + 1.4));                 // pedestal
    for (let k = 0; k < 26; k++) { const h = 1 + R() * 2.4; const gm = new THREE.SphereGeometry(0.7 + R() * 0.9, 8, 6); gm.scale(1, h, 0.8); gm.translate(cx + (R() - 0.5) * 6.5, 5 + R() * 8.5, zz + (R() - 0.5) * 1.4); b.add(carve, gm); }
    const wing = new THREE.BoxGeometry(4.5, 0.6, 0.6); wing.rotateZ(sx * 0.6); wing.translate(cx + sx * 1.5, 15.5, zz); b.add(carve, wing); // genius above the group
    b.box(carve, PW - 2.4, 5.4, 0.5, cx, 21.5, z * (D / 2 + 0.3));         // bas-relief panel
    for (let k = 0; k < 14; k++) b.box(carve, 0.6, 2 + R() * 2, 0.4, cx - (PW - 3.4) / 2 + k * (PW - 3.4) / 13, 22, z * (D / 2 + 0.65));
  }
  for (const s of [-1, 1]) { b.box(carve, D - 5, 5.4, 0.5, s * (W / 2 + 0.3), 21.5, 0, Math.PI / 2); }
  // Tomb of the Unknown Soldier with its eternal flame
  b.box(M.stone({ color: '#7f7b74', seed: 64 }), 2.2, 0.25, 4, 0, 0, 0);
  const flame = M.emissive(0xff9a3a, 3.5); flame.userData.dayGlow = 0.6; b.add(flame, new THREE.ConeGeometry(0.28, 1.1, 10).translate(0, 0.8, -2.4));
  b.finish({ group: g });

  // Place Charles-de-Gaulle (Étoile): 240 m roundabout, 12 avenues (Champs-Élysées toward +z, 70 m wide)
  const avenues = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6);
  const exclude = (x, z) => { const r = Math.hypot(x, z); if (r < 150) return true; const a = Math.atan2(x, z); return avenues.some((av, i) => { let d = Math.abs(((a - av + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return d * r < (i === 0 ? 48 : 22); }); };
  g.add(parisCity({ rInner: 145, rOuter: 2400, seed: 131, exclude }));
  const tb = []; for (const [i, av] of avenues.entries()) { const off = i === 0 ? 36 : 15; for (const s of [-1, 1]) { const nx = Math.cos(av) * s * off, nz = -Math.sin(av) * s * off; tb.push(...rowPoints(Math.sin(av) * 160 + nx, Math.cos(av) * 160 + nz, Math.sin(av) * 2300 + nx, Math.cos(av) * 2300 + nz, 11)); } }
  g.add(trees(tb, { kind: 'broadleaf', scale: 1.3 }));
  // paving rings of the roundabout
  const pb = new Builder(); const cob = M.ground('paving');
  pb.add(cob, new THREE.RingGeometry(26, 118, 96).rotateX(-Math.PI / 2).translate(0, 0.04, 0));
  pb.add(M.stone({ color: '#c9c1b0', seed: 65 }), new THREE.CylinderGeometry(26, 26, 0.12, 64).translate(0, 0.06, 0));
  g.add(pb.finish());
  return { group: g, ground: { kind: 'asphalt' }, camera: { dist: 150, el: 9, az: 212, target: [0, 22, 0], max: 4000 }, focus: new THREE.Box3(new THREE.Vector3(-24, 0, -12), new THREE.Vector3(24, 50, 12)), shadowRadius: 220, fogDensity: 1 / 4000, personAt: [0, 0, 16] };
}
