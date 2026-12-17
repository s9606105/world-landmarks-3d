// Taipei 101 — roof 449.2 m, spire 508 m. Base frustum floors 1–26 (0–122 m), 8 flared "dou" modules of 8 floors (33.6 m),
// top section floors 91–101, pinnacle 60 m. Double-notched corners, blue-green glazing, ruyi ornaments.
import * as THREE from 'three';
import { Builder, notchedSquare, loft, scalePoly, lathe, prism, cylinder, tube } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter, terrain, coneHeight } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const glass = M.curtain({ glass: '#3d6a68', spandrel: '#2f4a4c', frame: '#9aa6a6', floorH: 4.2, panelW: 1.4, spandrelFrac: 0.22, lit: 0.5, warm: false, seed: 101, reflect: 0.7 });
  const frame = M.metal('#9da7a8', { roughness: 0.4 });
  const dark = M.metal('#4a5759', { roughness: 0.5 });
  const stoneM = M.stone({ color: '#b9b2a4', bw: 1.5, bh: 0.75, cols: 4 });
  const ornament = M.metal('#8e9a9b', { roughness: 0.35 });
  const lightBand = M.emissive(0xfff2d0, 3); lightBand.userData.night = 4;

  const plan = (w) => notchedSquare(w, w * 0.045, w * 0.03);

  // Base frustum 0–122 m, slight inward taper, with stepped plinth
  b.add(stoneM, prism(plan(66), 0, 8), { uv: 'keep' });
  b.add(glass, loft([{ y: 8, poly: plan(62) }, { y: 122, poly: plan(47) }], { caps: 'none' }), { uv: 'keep' });
  // vertical mullion fins on base corners
  const fins = (y0, y1, w0, w1, n = 4) => {
    const p0 = plan(w0), p1 = plan(w1);
    for (let i = 0; i < p0.length; i += 1) {
      const a = p0[i], c = p1[i]; const out0 = Math.hypot(...a) * 1.006 / Math.hypot(...a), out1 = Math.hypot(...c) * 1.006 / Math.hypot(...c);
      const geo = tube([[a[0] * out0, y0, a[1] * out0], [c[0] * out1, y1, c[1] * out1]], 0.22, 2, 4);
      b.add(frame, geo);
    }
  };
  fins(8, 122, 62, 47);
  // big ruyi "coin" ornaments near the top of the base, one per face (approx 26F)
  for (let k = 0; k < 4; k++) {
    const ring = new THREE.TorusGeometry(5.2, 0.55, 12, 48); const disc = new THREE.CylinderGeometry(4.6, 4.6, 0.5, 48); disc.rotateX(Math.PI / 2);
    const hole = new THREE.BoxGeometry(2.6, 2.6, 0.9);
    for (const geo of [ring, disc, hole]) { geo.translate(0, 112, 24.2); geo.rotateY(k * Math.PI / 2); }
    b.add(ornament, ring); b.add(ornament, disc); b.add(dark, hole);
  }

  // 8 dou modules
  const m0 = 122, mh = 33.6, wBot = 42, wTop = 50.5;
  for (let i = 0; i < 8; i++) {
    const y0 = m0 + i * mh, y1 = y0 + mh;
    b.add(glass, loft([{ y: y0, poly: plan(wBot) }, { y: y1 - 1.6, poly: plan(wTop - 0.3) }], { caps: 'none' }), { uv: 'keep' });
    // cornice band at top of module + soffit
    b.add(frame, loft([{ y: y1 - 1.6, poly: plan(wTop) }, { y: y1, poly: plan(wTop) }], { caps: 'both' }), { uv: 'keep' });
    b.add(lightBand, loft([{ y: y1 - 1.75, poly: plan(wTop + 0.15) }, { y: y1 - 1.6, poly: plan(wTop + 0.15) }], { caps: 'none' }), { uv: 'keep' });
    // floor-line bands every 4.2 m are in the texture; add 4 slender corner fins per module
    fins(y0, y1 - 1.6, wBot, wTop - 0.3);
    // ruyi corner ornaments at module base (curled scroll)
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const c = wBot / 2 + 0.8; const scroll = new THREE.TorusGeometry(1.4, 0.32, 8, 20, Math.PI * 1.5);
      scroll.rotateY(Math.atan2(sz, sx) + Math.PI / 2); scroll.translate(sx * c * 0.98, y0 + 2.2, sz * c * 0.98);
      b.add(ornament, scroll);
    }
  }
  const topY = m0 + 8 * mh; // ≈ 390.8 (floor 91 outdoor deck)
  // top section floors 91–101
  b.add(frame, prism(plan(44), topY, topY + 2.5), { uv: 'keep' });
  b.add(glass, loft([{ y: topY + 2.5, poly: plan(36) }, { y: topY + 12, poly: plan(35) }], { caps: 'none' }), { uv: 'keep' });
  b.add(frame, prism(plan(38), topY + 12, topY + 14), { uv: 'keep' });
  b.add(glass, loft([{ y: topY + 14, poly: plan(30) }, { y: topY + 40, poly: plan(27) }], { caps: 'none' }), { uv: 'keep' });
  fins(topY + 14, topY + 40, 30, 27);
  b.add(frame, prism(plan(29), topY + 40, topY + 42.5), { uv: 'keep' });
  b.add(glass, loft([{ y: topY + 42.5, poly: plan(22) }, { y: 446, poly: plan(19) }], { caps: 'none' }), { uv: 'keep' });
  b.add(frame, prism(plan(21), 446, 449.2), { uv: 'keep' });
  b.add(lightBand, loft([{ y: topY + 40.2, poly: plan(29.2) }, { y: topY + 40.4, poly: plan(29.2) }], { caps: 'none' }), { uv: 'keep' });
  // pinnacle 449 → 508 m
  const spire = lathe([[6.5, 449.2], [6, 452], [4.2, 453], [4.2, 462], [3.2, 463], [3.0, 472], [2.2, 473], [2.0, 486], [1.4, 487], [1.2, 498], [0.6, 499], [0.35, 507], [0.05, 508]], 32);
  b.add(frame, spire, { uv: 'keep' });
  for (const y of [455, 466, 476, 489, 500]) { const r = new THREE.TorusGeometry(y < 460 ? 4.6 : y < 470 ? 3.4 : y < 480 ? 2.5 : y < 495 ? 1.7 : 1.0, 0.25, 6, 32); r.rotateX(Math.PI / 2); r.translate(0, y, 0); b.add(ornament, r); }
  const beacon = M.emissive(0xff2a1a, 6); beacon.userData.night = 8; beacon.userData.dayGlow = 0.4;
  const bm = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), beacon); bm.position.y = 508.3; g.add(bm);

  // Podium: Taipei 101 Mall (5 storeys) to the east/south of the tower
  const podGlass = M.curtain({ glass: '#7ea3a6', spandrel: '#596e70', frame: '#c4cbcb', floorH: 6, panelW: 2, spandrelFrac: 0.15, lit: 0.8, seed: 7 });
  const podStone = M.stone({ color: '#c9c0ae', bw: 1.2, bh: 0.6 });
  b.box(podStone, 150, 32, 76, 40, 0, 46);
  b.box(podGlass, 40, 30, 1, 0, 0, 84.6);
  b.box(podStone, 152, 1.5, 78, 40, 32, 46);
  b.box(podGlass, 60, 6, 40, 60, 33.5, 40);
  // plaza paving
  const paving = M.stone({ color: '#a8a296', bw: 0.6, bh: 0.6, cols: 8, mortar: 0.01, weather: 0.1 });
  b.box(paving, 240, 0.3, 220, 20, -0.25, 20);

  b.finish({ group: g });
  // surrounding Xinyi district
  g.add(city({ rInner: 175, rOuter: 1500, block: 80, street: 26, seed: 11, hMin: 14, hMax: 75, tallChance: 0.07, tallMax: 200, exclude: (x, z) => Math.abs(x - 20) < 140 && Math.abs(z - 20) < 130 }));
  g.add(trees(scatter(90, { r0: 120, r1: 150, seed: 5 }), { kind: 'broadleaf', scale: 1.1 }));
  // Elephant Mountain / Four Beasts Mountain to the south-east
  const hills = coneHeight({ h: 183, r: 900, noise: 0.25, profile: 1.2, cx: 1500, cz: 1700, seed: 2 });
  const hills2 = coneHeight({ h: 320, r: 1500, noise: 0.25, profile: 1.3, cx: 2800, cz: 2400, seed: 5 });
  g.add(terrain({ size: 7000, seg: 180, center: [1800, 1800], heightFn: (x, z) => Math.max(-3, hills(x, z), hills2(x, z)) - 3, layers: { low: 'forest', mid: 'rock', rockSlope: 0.75 } }));

  return { group: g, ground: { kind: 'grass' }, camera: { dist: 900, el: 12, az: 210, target: [0, 230, 0], max: 6000 }, focus: new THREE.Box3(new THREE.Vector3(-35, 0, -35), new THREE.Vector3(35, 508, 35)), shadowRadius: 600, personAt: [0, 0, 60] };
}
