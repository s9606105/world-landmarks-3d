// Oriental Pearl Radio & TV Tower, Lujiazui, Shanghai (1994), 468 m. Three vertical concrete columns (9 m) and three
// 60°-inclined legs (7 m) carry the lower sphere (Ø50 m, deck at 90 m); five small spheres along the columns; the upper
// sphere (Ø45 m, decks 259–267 m); the space module (Ø14 m, 351 m) and the antenna mast to 468 m.
// Setting: the bend of the Huangpu with the Bund across the river; Shanghai Tower, SWFC and Jin Mao behind.
import * as THREE from 'three';
import { Builder, lathe, loft, tube } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const conc = M.concrete('#d8d2cc'); floodlit(conc, '#ffd9c0', 0.25);
  const pink = M.glass('#a3245f', { roughness: 0.18, metalness: 0.55, env: 1.6 });
  pink.emissive = new THREE.Color('#ff3a92'); pink.emissiveIntensity = 0; pink.userData.night = 0.9;
  const steel = M.metal('#c9ccd0', { roughness: 0.3 });
  const pearl = (r, y, { band = true } = {}) => {
    b.add(pink, new THREE.SphereGeometry(r, 64, 40).translate(0, y, 0));
    // triangulated mullion grid: latitudes + meridians
    for (let k = 1; k < 10; k++) { const phi = k / 10 * Math.PI; const rr = Math.sin(phi) * r + 0.05; b.add(steel, new THREE.TorusGeometry(rr, 0.12 + r * 0.002, 4, 96).rotateX(Math.PI / 2).translate(0, y + Math.cos(phi) * r, 0)); }
    const nm = Math.round(r * 1.1); for (let k = 0; k < nm; k++) b.add(steel, new THREE.TorusGeometry(r + 0.05, 0.1 + r * 0.002, 4, 64, Math.PI).rotateZ(Math.PI / 2).rotateY(k / nm * Math.PI * 2).translate(0, y, 0));
    if (band) { b.add(steel, lathe([[r * 0.98, y - 1.2], [r + 0.6, y - 1.0], [r + 0.6, y + 1.0], [r * 0.98, y + 1.2]], 96)); }
  };
  // ---- three vertical columns (centres on a 7.5 m circle) from ground to the upper sphere
  const cr = 7.5, col = (a) => [Math.cos(a) * cr, Math.sin(a) * cr];
  const A = [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3];
  for (const a of A) { const [x, z] = col(a); b.add(conc, new THREE.CylinderGeometry(4.5, 4.5, 250, 32).translate(x, 125, z)); }
  // ring tie beams between the columns every ~25 m
  for (let y = 130; y < 240; y += 26) b.add(conc, lathe([[cr + 1.5, y], [cr + 4.9, y], [cr + 4.9, y + 1.2], [cr + 1.5, y + 1.2]], 48));
  // ---- three inclined legs from the ground to the lower sphere
  for (const a0 of A) {
    const a = a0 + Math.PI / 3; const p0 = new THREE.Vector3(Math.cos(a) * 52, 0, Math.sin(a) * 52), p1 = new THREE.Vector3(Math.cos(a) * 15, 72, Math.sin(a) * 15);
    b.add(conc, tube([p0.toArray(), p1.toArray()], 3.5, 2, 28));
    b.add(conc, new THREE.CylinderGeometry(5.5, 6.5, 3, 24).translate(p0.x, 1.5, p0.z));
  }
  // ---- spheres
  pearl(25, 93); // lower sphere (68–118 m)
  const small = [[140, A[0]], [158, A[1]], [176, A[2]], [196, A[0]], [214, A[1]]];
  for (const [y, a] of small) { const [x, z] = col(a); b.add(pink, new THREE.SphereGeometry(5.6, 32, 24).translate(x * 1.25, y, z * 1.25)); b.add(steel, new THREE.TorusGeometry(5.65, 0.1, 4, 48).rotateX(Math.PI / 2).translate(x * 1.25, y, z * 1.25)); }
  pearl(22.5, 263); // upper sphere (240–286 m)
  // revolving restaurant ring + glass skirt
  b.add(steel, lathe([[22, 266], [24.3, 266.5], [24.3, 269.5], [22, 270]], 96));
  // ---- single shaft to the space module and mast
  b.add(conc, lathe([[0, 280], [6.2, 280], [5.2, 343], [0, 343]], 40));
  pearl(7, 350, { band: false });
  const mast = [[3.6, 357], [3.2, 380], [2.6, 380.5], [2.4, 410], [1.8, 410.5], [1.5, 440], [0.9, 440.5], [0.6, 462], [0.25, 468]];
  b.add(steel, lathe([[0, 356], ...mast.map(([r, y]) => [r, y]), [0, 468]], 24));
  for (const y of [372, 395, 425, 452]) b.add(steel, lathe([[0, y], [4.2 - (y - 372) / 30, y], [4.2 - (y - 372) / 30, y + 0.8], [0, y + 0.8]], 24));
  const red = M.emissive('#ff2a1a', 3); b.add(red, new THREE.SphereGeometry(0.6, 10, 8).translate(0, 468.5, 0));
  // ---- base podium (museum) and plaza
  b.add(M.curtain({ glass: '#5a6e78', spandrel: '#3c464c', frame: '#c4c7c9', floorH: 5, panelW: 2.5 }), lathe([[0, 0], [38, 0], [38, 14], [30, 18], [0, 18]], 64));
  b.box(M.ground('paving'), 220, 0.3, 220, 0, -0.1, 0);
  b.finish({ group: g });

  // ---- Lujiazui trio (simplified massing)
  const b2 = new Builder();
  const glassT = M.curtain({ glass: '#7f99a8', spandrel: '#556670', frame: '#c8cdd0', floorH: 4.2, panelW: 2.2, seed: 77 });
  const glassS = M.curtain({ glass: '#647c8c', spandrel: '#3f4b52', frame: '#b5babd', floorH: 4.2, panelW: 3, seed: 78 });
  const jmM = M.curtain({ glass: '#5d6b6e', spandrel: '#8c8f88', frame: '#cfcfc8', floorH: 4, panelW: 1.6, seed: 79 });
  // Shanghai Tower (632 m): twisting rounded triangle, 120° over the height, tapering
  { const cx = 520, cz = -430; const rings = []; for (let i = 0; i <= 60; i++) { const t = i / 60, y = t * 580; const R = 42 * (1 - 0.45 * t) ; const rot = t * Math.PI * 2 / 3; const pts = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; const rr = R * (1 + 0.12 * Math.cos(3 * a)) * (k % 16 === 0 ? 0.97 : 1); pts.push([cx + Math.cos(a + rot) * rr, cz + Math.sin(a + rot) * rr]); } rings.push({ y, pts }); }
    b2.add(glassT, loft(rings.map(r => ({ y: r.y, poly: r.pts })), { caps: 'both', smooth: true }));
    b2.add(steel, new THREE.CylinderGeometry(20, 23, 52, 24, 1, true).translate(cx, 606, cz)); }
  // Shanghai World Financial Center (492 m): square base morphing to a blade, trapezoid aperture at the top
  { const cx = 720, cz = -500; const rings = []; for (let i = 0; i <= 20; i++) { const t = i / 20, y = t * 440; const a = 29, bb = 29 * (1 - t * 0.78); rings.push({ y, poly: [[cx + a, cz - bb], [cx + a, cz + bb], [cx - a, cz + bb], [cx - a, cz - bb]] }); }
    const geo = loft(rings, { caps: 'bottom' }); const m = new THREE.Matrix4().makeTranslation(cx, 0, cz).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)).multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz)); geo.applyMatrix4(m); b2.add(glassS, geo);
    for (const s of [-1, 1]) { const leg = new THREE.BoxGeometry(8, 52, 6.4); leg.translate(s * 25, 466, 0); leg.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 4)); leg.translate(cx, 0, cz); b2.add(glassS, leg); }
    const top = new THREE.BoxGeometry(58, 6, 6.4); top.translate(0, 489, 0); top.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 4)); top.translate(cx, 0, cz); b2.add(glassS, top); }
  // Jin Mao Tower (420 m): pagoda-like tiers with chamfered corners and a spire
  { const cx = 640, cz = -300; let y = 0; let w = 27; 
    for (let i = 0; i < 16; i++) { const h = i === 0 ? 200 : 13 - i * 0.4; const ring = (yy, ww) => { const c = ww * 0.32; return { y: yy, poly: [[ww, -(ww - c)], [ww, ww - c], [ww - c, ww], [-(ww - c), ww], [-ww, ww - c], [-ww, -(ww - c)], [-(ww - c), -ww], [ww - c, -ww]].map(([x, z]) => [cx + x, cz + z]) }; };
      b2.add(jmM, loft([ring(y, w), ring(y + h, w * (i === 0 ? 0.86 : 0.97))], { caps: 'both' })); y += h; w *= i === 0 ? 0.86 : 0.93; }
    b2.add(steel, lathe([[0, y], [5, y], [3, y + 20], [1.2, y + 40], [0.3, 420], [0, 420]], 16).translate(cx, 0, cz)); }
  b2.finish({ group: g });

  // ---- river (Huangpu bend) and banks: Pudong (x>-200, z<150), the Bund (x<-620), Hongkou (z>560)
  const land = new Builder(); const pave = M.ground('paving'), asph = M.ground('asphalt');
  land.box(asph, 6000, 10, 6000, 2800, -10, -2850);       // Pudong
  land.box(asph, 6000, 10, 8000, -620 - 3000, -10, 0);     // Puxi / Bund
  land.box(asph, 6000, 10, 6000, 2380, -10, 560 + 3000);   // north bank
  land.box(pave, 30, 0.2, 2600, -635, 0, -700);           // Bund promenade
  land.box(pave, 30, 0.2, 1800, -215, 0, -700);           // Pudong riverside walk
  land.finish({ group: g });
  const ex = (x, z) => Math.hypot(x, z) < 160 || (x > 380 && x < 860 && z > -620 && z < -180);
  g.add(city({ center: [0, 0], rInner: 330, rOuter: 2200, block: 80, street: 26, seed: 31, hMin: 30, hMax: 190, tallChance: 0.25, tallMax: 300, density: 0.8, groundKind: null, exclude: (x, z) => x < -180 || z > 120 || ex(x, z) }));
  const bund = [M.windows({ wall: '#b9a88a', glass: '#2a2f33', floorH: 4.2, bayW: 3.4, winW: 1.6, winH: 2.4, seed: 81 }), M.windows({ wall: '#c9bfae', glass: '#2a2f33', floorH: 4.0, bayW: 3.0, winW: 1.5, winH: 2.2, seed: 82 }), M.windows({ wall: '#9c8f7c', glass: '#262b30', floorH: 4.0, bayW: 3.2, winW: 1.7, winH: 2.4, seed: 83 })];
  g.add(city({ center: [-1100, -600], rInner: 0, rOuter: 1600, block: 60, street: 18, seed: 33, hMin: 22, hMax: 42, tallChance: 0.03, tallMax: 90, styles: bund, density: 0.95, groundKind: null, exclude: (x, z) => x > -680 }));
  g.add(city({ center: [500, 1300], rInner: 0, rOuter: 1300, block: 70, street: 22, seed: 35, hMin: 20, hMax: 90, tallChance: 0.15, tallMax: 180, groundKind: null, exclude: (x, z) => z < 620 }));
  const tp = []; for (let z = -1900; z < 500; z += 14) tp.push([-610, 0, z]); for (let z = -1900; z < 120; z += 14) tp.push([-228, 0, z]);
  g.add(trees(tp, { kind: 'broadleaf', scale: 0.8 }));

  return {
    group: g, ground: null,
    water: { size: 9000, y: -4, x: -400, z: 0, color: 0x4d5a4c, distortion: 1.2 },
    camera: { dist: 1100, el: 8, az: 300, target: [160, 200, -200], max: 4500, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-60, 0, -60), new THREE.Vector3(60, 468, 60)),
    shadowRadius: 900, fogDensity: 1 / 5000, personAt: [0, 0.2, -60],
  };
}
