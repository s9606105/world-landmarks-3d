import { floodlit } from '../lib/lattice.js';
// Statue of Liberty — ground to torch 93 m: star-shaped Fort Wood (11 points), pedestal top at 47 m, statue 46 m
// (heel→torch 46.05 m, heel→top of head 33.86 m, right arm 12.8 m, head 5.26 m, tablet 7.19 x 4.14 m). Copper verdigris, gilded flame.
import * as THREE from 'three';
import { Builder, lathe, prism, frustum, rectPoly, tube, scalePoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const granite = floodlit(M.stone({ color: '#b4aca0', bw: 1.6, bh: 0.8, cols: 4, mortar: 0.02, weather: 0.35, seed: 4 }), 0xffe0b0, 0.35);
  const concreteM = M.concrete('#a9a39a');
  const fortStone = M.stone({ color: '#9c9486', bw: 1.0, bh: 0.5, cols: 6, weather: 0.4, seed: 8 });
  const copper = floodlit(M.patina('#5f9e8f', { roughness: 0.55 }), 0x8fe0c8, 0.55);
  const copperDark = floodlit(M.patina('#4e877a', { roughness: 0.6 }), 0x7acfb6, 0.45);
  const goldM = M.gold('#e8b64c');
  const flame = M.gold('#f2c25a'); flame.emissive = new THREE.Color(0xffb040); flame.emissiveIntensity = 0; flame.userData.night = 3; flame.userData.dayGlow = 0.05;
  const lawn = M.ground('lawn'); const path = M.concrete('#cfc8bb');

  // ---- Liberty Island (approx 300 x 180 m) ----
  const island = new THREE.Shape(); const isl = [];
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; const r = 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); isl.push([Math.cos(a) * 165 * r - 20, Math.sin(a) * 95 * r]); }
  b.add(granite, prism(isl, -3, 1.2), { uv: 'keep' }); // seawall
  b.add(lawn, prism(scalePoly(isl, 0.985, 0.975), 1.2, 1.5, 'top'), { uv: 'keep' });
  b.box(path, 60, 0.12, 14, -95, 1.5, 0); b.box(path, 14, 0.12, 150, -20, 1.5, 0);

  // ---- Fort Wood: 11-point star, walls ~6.5 m ----
  const star = []; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 31 : 43; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  b.add(fortStone, prism(star, 1.5, 8), { uv: 'keep' });
  b.add(concreteM, prism(scalePoly(star, 1.02), 8, 8.6), { uv: 'keep' });

  // ---- Pedestal (foundation + granite pedestal) to 47 m ----
  const sq = (w) => rectPoly(w, w);
  b.add(concreteM, frustum(sq(1), 8.6, 14, 28.5, 27), { uv: 'keep' });
  b.add(concreteM, frustum(sq(1), 14, 20.5, 25, 23), { uv: 'keep' });
  b.add(granite, prism(sq(19.8), 20.5, 23.5), { uv: 'keep' });
  b.add(granite, frustum(sq(1), 23.5, 26, 19.8, 18.8), { uv: 'keep' });
  b.add(granite, prism(sq(17.8), 26, 38), { uv: 'keep' });
  // Doric pilasters + loggia (balcony) with 4 columns per face
  for (let k = 0; k < 4; k++) {
    const rot = k * Math.PI / 2; const m = new THREE.Matrix4().makeRotationY(rot);
    for (const s of [-1, 1]) { b.box(granite, 2.2, 12, 0.8, s * 7.6, 26, 9.2, 0, { matrix: m }); }
    // recessed loggia
    b.box(M.plain(0x2a2622), 9, 4.5, 0.4, 0, 31, 8.95, 0, { matrix: m });
    for (let i = 0; i < 4; i++) { const c = new THREE.CylinderGeometry(0.42, 0.45, 4.5, 16); c.translate(-3.3 + i * 2.2, 33.25, 9.3); c.applyMatrix4(m); b.add(granite, c); }
    b.box(granite, 10, 0.5, 1.6, 0, 30.6, 9.2, 0, { matrix: m });
    // shield discs (40 states' shields band) — small discs under cornice
    for (let i = 0; i < 5; i++) { const d = new THREE.CylinderGeometry(0.55, 0.55, 0.2, 16); d.rotateX(Math.PI / 2); d.translate(-4.4 + i * 2.2, 39.2, 9.05); d.applyMatrix4(m); b.add(granite, d); }
  }
  b.add(granite, prism(sq(19.2), 38, 40), { uv: 'keep' });
  b.add(granite, frustum(sq(1), 40, 41, 19.2, 20.2), { uv: 'keep' });
  b.add(granite, prism(sq(16.4), 41, 46), { uv: 'keep' });
  b.add(granite, prism(sq(17.2), 46, 47), { uv: 'keep' });
  // observation balcony rail on top
  for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2); b.box(granite, 17.2, 1.1, 0.4, 0, 47, 8.4, 0, { matrix: m }); }

  // ---- The statue (on top of pedestal, y0 = 47). Faces +z. ----
  const y0 = 47;
  // robe: lathe with drapery folds
  const robeProfile = [[4.6, 0], [4.9, 0.8], [4.7, 3], [4.3, 7], [3.9, 11], [3.7, 15], [3.75, 19], [3.85, 22], [3.9, 24.5], [3.4, 26.5], [2.2, 27.6], [1.15, 28.1]];
  const robe = lathe(robeProfile.map(([r, y]) => [r, y + y0]), 96);
  drape(robe, y0);
  b.add(copper, robe, { uv: 'keep' });
  // stola (diagonal mantle over left shoulder) – a band wrapping the torso
  const stola = tube([[-3.4, y0 + 26, 0.8], [-1.5, y0 + 23, 3.4], [1.8, y0 + 18.5, 3.6], [3.7, y0 + 15, 1.2]], 0.9, 40, 10);
  b.add(copperDark, stola);
  // right foot stepping forward (broken shackle at feet)
  b.add(copper, new THREE.SphereGeometry(1, 16, 10).scale(1.1, 0.6, 1.9).translate(1.6, y0 + 0.5, 3.9));
  b.add(copperDark, new THREE.TorusGeometry(1.2, 0.25, 8, 24, Math.PI * 1.5).rotateX(Math.PI / 2).translate(-1.8, y0 + 0.4, 4.4));
  // neck + head (head 5.26 m chin → crown band) — top of head at 33.86
  b.add(copper, new THREE.CylinderGeometry(1.0, 1.15, 1.8, 24).translate(0, y0 + 28.4, 0.1));
  const head = new THREE.SphereGeometry(1, 48, 32); head.scale(1.55, 2.25, 1.75); head.translate(0, y0 + 31.2, 0.25);
  sculptFace(head, y0 + 31.2);
  b.add(copper, head);
  // hair bun/back
  b.add(copper, new THREE.SphereGeometry(1, 24, 16).scale(1.4, 1.2, 1.1).translate(0, y0 + 30.4, -1.3));
  // crown: diadem band + 7 rays (~2.7 m) in a fan
  const band = new THREE.CylinderGeometry(1.75, 1.85, 0.9, 48, 1, true); band.scale(1, 1, 1.12); band.translate(0, y0 + 32.6, 0.25); b.add(copper, band);
  for (let i = 0; i < 25; i++) { const a = -Math.PI * 0.5 + i / 24 * Math.PI; const w = new THREE.BoxGeometry(0.42, 0.5, 0.25); w.translate(0, 0, 0); w.rotateY(-a); w.translate(Math.sin(a) * 1.85, y0 + 32.6, Math.cos(a) * 1.95 + 0.25); b.add(copperDark, w); }
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) / 3 * 1.25; // spread over ~±72°
    const ray = new THREE.ConeGeometry(0.42, 3.0, 6); ray.translate(0, 1.5, 0);
    ray.rotateX(Math.PI / 2 - 0.55 - Math.abs(a) * 0.05);
    ray.rotateY(a); ray.translate(Math.sin(a) * 1.7, y0 + 33.0, Math.cos(a) * 1.9 + 0.25);
    b.add(copper, ray);
  }
  // right arm raised: shoulder → hand, slightly forward/outward; sleeve drapes to elbow
  const sh = new THREE.Vector3(2.9, y0 + 27.2, 0.2), el = new THREE.Vector3(4.0, y0 + 33.5, 0.9), hand = new THREE.Vector3(4.4, y0 + 39.6, 1.5);
  b.add(copper, taperTube([sh, el, hand], 1.25, 0.62));
  b.add(copperDark, taperTube([sh.clone().add(new THREE.Vector3(0.2, -0.4, 0)), el.clone().add(new THREE.Vector3(0.1, -0.2, 0.05)), el.clone().lerp(hand, 0.35)], 1.6, 0.85)); // sleeve
  b.add(copper, new THREE.SphereGeometry(0.8, 16, 12).scale(1, 1.3, 1).translate(hand.x, hand.y, hand.z));
  // torch: handle, balcony, flame (top at 93 m)
  const torch = lathe([[0.5, 0], [0.55, 1.2], [0.65, 1.4], [0.55, 1.7], [0.6, 2.6], [1.0, 3.0], [1.25, 3.3]].map(([r, y]) => [r, y + hand.y + 0.5]), 32);
  torch.translate(hand.x, 0, hand.z); b.add(goldM.clone ? copper : copper, torch, { uv: 'keep' });
  const balcony = new THREE.TorusGeometry(2.1, 0.12, 6, 40); balcony.rotateX(Math.PI / 2); balcony.translate(hand.x, hand.y + 3.9, hand.z); b.add(copperDark, balcony);
  const floor = new THREE.CylinderGeometry(2.1, 1.4, 0.4, 40); floor.translate(hand.x, hand.y + 3.6, hand.z); b.add(copperDark, floor);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const p = new THREE.CylinderGeometry(0.05, 0.05, 0.9, 4); p.translate(hand.x + Math.cos(a) * 2.1, hand.y + 4.25, hand.z + Math.sin(a) * 2.1); b.add(copperDark, p); }
  const fl = lathe([[1.15, 0], [1.25, 0.6], [1.1, 1.5], [0.75, 2.3], [0.35, 2.9], [0.02, 3.2]].map(([r, y]) => [r, y + hand.y + 3.8]), 24);
  flameWobble(fl, hand); fl.translate(hand.x, 0, hand.z); b.add(flame, fl, { uv: 'keep' });
  // left arm bent holding tablet (7.19 x 4.14 m, inscribed JULY IV MDCCLXXVI)
  const lsh = new THREE.Vector3(-3.0, y0 + 26.6, 0.2), lel = new THREE.Vector3(-3.9, y0 + 21.0, 0.9), lhand = new THREE.Vector3(-3.4, y0 + 19.6, 2.6);
  b.add(copper, taperTube([lsh, lel, lhand], 1.15, 0.6));
  const tablet = new THREE.BoxGeometry(0.75, 7.19, 4.14); tablet.rotateZ(0.22); tablet.rotateX(-0.35); tablet.translate(-4.6, y0 + 22.2, 2.2);
  b.add(copper, tablet);
  const inscr = new THREE.BoxGeometry(0.1, 0.35, 2.8); inscr.rotateZ(0.22); inscr.rotateX(-0.35); inscr.translate(-4.2, y0 + 21.4, 2.5); b.add(copperDark, inscr);

  b.finish({ group: g });
  // rotate whole statue group so she faces south-east (toward the Narrows); island stays aligned
  // trees and walks
  g.add(trees(scatter(70, { r0: 60, r1: 140, seed: 9, test: (x, z) => (x + 20) ** 2 / 150 ** 2 + z ** 2 / 85 ** 2 < 1 && Math.abs(z) > 10, y: 1.5 }), { kind: 'broadleaf', scale: 1.2 }));
  // Lower Manhattan skyline ~2.6 km to the north-east, Jersey City to the west
  g.add(city({ center: [1200, -3400], rInner: 0, rOuter: 1300, block: 60, street: 18, seed: 31, hMin: 40, hMax: 180, tallChance: 0.18, tallMax: 400, groundKind: null }));
  g.add(city({ center: [-2600, -1800], rInner: 0, rOuter: 1100, block: 70, street: 20, seed: 32, hMin: 15, hMax: 70, tallChance: 0.12, tallMax: 200, groundKind: null }));
  g.add(landmass([[1200, -3400], [-2600, -1800]], [1500, 1300]));
  return { group: g, ground: null, water: { size: 30000, y: 0, color: 0x23404d, distortion: 3 }, camera: { dist: 210, el: 10, az: 205, target: [0, 55, 0], max: 9000 }, focus: new THREE.Box3(new THREE.Vector3(-45, 0, -45), new THREE.Vector3(45, 93, 45)), shadowRadius: 180, fogDensity: 1 / 9000, personAt: [0, 47, 7.5] };
}

// Drapery folds: radial ripples whose count/phase vary with height.
function drape(geo, y0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - y0, z = p.getZ(i); const a = Math.atan2(z, x); const r = Math.hypot(x, z);
    const k = Math.max(0, Math.min(1, (26 - y) / 26));
    const fold = Math.sin(a * 11 + fbm2(a, y / 6, 3) * 3) * 0.18 + Math.sin(a * 23 + y * 0.3) * 0.06;
    const lean = Math.sin(a) > 0 ? 0.25 * k : 0; // robe falls forward over the stepping leg
    const nr = r * (1 + fold * k) + lean;
    p.setXYZ(i, Math.cos(a) * nr, p.getY(i), Math.sin(a) * nr);
  }
  geo.computeVertexNormals();
}
// Simple face relief on an ellipsoid head: brow, nose, lips, chin (scaled to the 1.48 m nose)
function sculptFace(geo, cy) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i) - 0.25; if (z <= 0) continue;
    const f = z / 1.75; const ax = Math.abs(x);
    let dz = 0;
    dz += 0.55 * Math.exp(-((ax / 0.28) ** 2) - (((y + 0.15) / 0.65) ** 2)) * f; // nose
    dz += 0.18 * Math.exp(-((ax / 0.9) ** 2) - (((y - 0.55) / 0.18) ** 2)) * f; // brow
    dz -= 0.16 * Math.exp(-(((ax - 0.55) / 0.28) ** 2) - (((y - 0.25) / 0.2) ** 2)) * f; // eye sockets
    dz += 0.12 * Math.exp(-((ax / 0.45) ** 2) - (((y + 1.05) / 0.12) ** 2)) * f; // lips
    dz += 0.15 * Math.exp(-((ax / 0.5) ** 2) - (((y + 1.75) / 0.3) ** 2)) * f; // chin
    p.setZ(i, p.getZ(i) + dz);
  }
  geo.computeVertexNormals();
}
function taperTube(pts, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(curve, 24, 1, 16, false);
  const p = g.attributes.position; const seg = 24, rad = 16;
  for (let i = 0; i <= seg; i++) { const t = i / seg; const c = curve.getPointAt(t); const r = r0 + (r1 - r0) * t; for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; const v = new THREE.Vector3(p.getX(k), p.getY(k), p.getZ(k)).sub(c).multiplyScalar(r); p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z); } }
  g.computeVertexNormals(); return g;
}
function flameWobble(geo, hand) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) - hand.y; const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.12 * Math.sin(a * 5 + y * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); }
// land masses under the distant skylines
function landmass(centers, radii) {
  const grp = new THREE.Group(); const mat = M.concrete('#77766f');
  centers.forEach(([x, z], i) => { const geo = new THREE.CylinderGeometry(radii[i], radii[i] * 1.02, 4, 64); geo.translate(x, -1.5, z); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; grp.add(m); });
  return grp;
}
