// Giza pyramid complex, as it stands today. Khufu: 230.3 m base, 146.6 m originally, now 138.5 m with the casing gone
// and a flat top (survey mast marks the original apex). Khafre: 215.3 m base, 136.4 m, keeps a patch of its smooth
// casing at the summit and stands on higher ground. Menkaure: 102.2 x 104.6 m, 65 m. Queens' pyramids beside Khufu and
// Menkaure; the Great Sphinx (73 m long, 20 m high) in its quarry pit facing east. North = +z.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { terrain, trees, scatter, city } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const lime = M.stone({ color: '#c3a57a', seed: 51, weather: 0.35 });
  const lime2 = M.stone({ color: '#b89b6f', seed: 52, weather: 0.4 });
  const casing = M.stone({ color: '#c9b693', seed: 53, weather: 0.25 });
  for (const m of [lime, lime2, casing]) floodlit(m, '#ffc890', 0.3);
  const H = (x, z) => {
    // plateau rising gently to the west/south-west, eroded edges; Sphinx pit carved below
    let y = Math.max(0, Math.min(40, (-x - z * 0.3 - 200) * 0.03)) + fbm2(x / 400, z / 400, 4) * 4;
    const dx = x - 328, dz = z + 434; if (Math.abs(dx) < 70 && Math.abs(dz) < 45) y = Math.min(y, -6);
    return y;
  };
  const yAt = (x, z) => { let s = 0; for (const [a, c] of [[0, 0], [8, 8], [-8, 8], [8, -8], [-8, -8]]) s += H(x + a, z + c); return s / 5; };
  // stepped pyramid: courses of height ch; 'cap' = keep smooth casing above capFrac
  const pyramid = (cx, cz, base, hOrig, hNow, ch, mat, { cap = 0, rot = 0 } = {}) => {
    const y0 = yAt(cx, cz) - 1.5; const slope = base / 2 / hOrig;
    const n = Math.round(hNow / ch);
    for (let i = 0; i < n; i++) {
      const y = i * ch; if (cap && y > hOrig * (1 - cap)) break;
      const half = (hOrig - y) * slope + 0.25 * (i % 2);
      // uneven, eroded courses: shave a little randomly
      const sh = 0.3 * Math.abs(Math.sin(i * 12.9898) * 43758.5 % 1);
      b.box(i % 7 === 3 ? lime2 : mat, 2 * (half - sh), ch * 1.01, 2 * (half - sh * 0.7), cx, y0 + y, cz, rot);
    }
    if (cap) { const yc = hOrig * (1 - cap); const g2 = new THREE.ConeGeometry(Math.SQRT2 * (hOrig - yc) * slope, hOrig - yc, 4, 1); g2.rotateY(Math.PI / 4 + rot); g2.translate(cx, y0 + yc + (hOrig - yc) / 2, cz); b.add(casing, g2); }
    return y0;
  };
  // Khufu (Great Pyramid), slightly rotated, 138.5 m now
  const yK = pyramid(0, 0, 230.3, 146.6, 138.5, 1.45, lime);
  b.add(M.metal('#8a8c8e'), new THREE.CylinderGeometry(0.12, 0.2, 9.5, 6).translate(0, yK + 138.5 + 4.75, 0));
  for (const a of [0, 2.1, 4.2]) b.add(M.metal('#8a8c8e'), new THREE.CylinderGeometry(0.08, 0.08, 9.8, 5).rotateZ(0.13).rotateY(a).translate(0, yK + 138.5 + 4.8, 0));
  // Khafre (on bedrock ~10 m higher), casing cap on top ~22 %
  pyramid(-328, -345, 215.3, 136.4, 136.4, 1.5, lime2, { cap: 0.22 });
  // Menkaure
  pyramid(-589, -745, 103.4, 65.5, 61, 1.2, lime);
  // queens' pyramids
  for (const [x, z, s, h] of [[148, -28, 49, 30], [146, -88, 47, 29], [144, -140, 46, 28], [-560, -870, 44, 28], [-608, -870, 31, 21], [-652, -870, 31, 21]]) pyramid(x, z, s, h, h * 0.8, 1.0, lime2);
  // mortuary temple ruins + causeways
  for (const [x0, z0, x1, z1] of [[0, -118, 290, -420], [-328, -455, 300, -440]]) { const L = Math.hypot(x1 - x0, z1 - z0); const ang = Math.atan2(x1 - x0, z1 - z0); const geo = new THREE.BoxGeometry(5, 1.4, L); geo.rotateY(ang); geo.translate((x0 + x1) / 2, yAt((x0 + x1) / 2, (z0 + z1) / 2) - 0.6, (z0 + z1) / 2); b.add(lime2, geo); }
  b.box(lime2, 55, 4, 40, -328, yAt(-328, -480) - 1, -480);
  // ---- Great Sphinx (faces east, +x), body ~57 m + paws; in its pit
  const sx = 328, sz = -434, sy = -6;
  const sph = M.stone({ color: '#c09a68', seed: 57, weather: 0.6 }); floodlit(sph, '#ffcc95', 0.45);
  b.add(sph, new THREE.CapsuleGeometry(9.5, 34, 8, 16).rotateZ(Math.PI / 2).scale(1, 0.95, 1).translate(sx - 12, sy + 9.0, sz));
  b.add(sph, new THREE.BoxGeometry(40, 6, 18).translate(sx - 14, sy + 3, sz)); // ground-hugging belly / bedrock
  b.add(sph, new THREE.SphereGeometry(8.5, 16, 12).scale(1.2, 1.2, 1).translate(sx - 32, sy + 9, sz)); // haunch
  for (const s of [-1, 1]) b.add(sph, new THREE.BoxGeometry(22, 2.8, 4).translate(sx + 18, sy + 1.4, sz + s * 4.5)); // forepaws
  b.add(sph, new THREE.BoxGeometry(9, 9, 10).translate(sx + 8, sy + 11, sz)); // chest
  // head with nemes headdress
  b.add(sph, new THREE.BoxGeometry(4.6, 9.4, 9.5).translate(sx + 10, sy + 18.5, sz)); // nemes lappets
  b.add(sph, new THREE.SphereGeometry(3.6, 14, 12).scale(1, 1.25, 1).translate(sx + 12, sy + 20.6, sz)); // face
  b.add(sph, new THREE.BoxGeometry(5.4, 2.5, 6.6).translate(sx + 10, sy + 23.6, sz)); // headdress top
  b.add(sph, new THREE.BoxGeometry(1.0, 1.6, 1.1).translate(sx + 15.6, sy + 20.4, sz)); // nose (worn)
  // pit walls and the Sphinx & Valley temples
  b.box(lime2, 140, 7, 3, sx, sy, sz - 46); b.box(lime2, 140, 7, 3, sx, sy, sz + 46); b.box(lime2, 3, 7, 92, sx - 70, sy, sz);
  b.box(lime2, 46, 6, 40, sx + 58, sy, sz - 12); b.box(lime2, 45, 7, 44, sx + 62, sy, sz - 60);
  b.finish({ group: g });
  g.add(terrain({ size: 6000, seg: 300, heightFn: H, layers: { low: 'desert', mid: 'rock', rockSlope: 0.5, lowScale: 1 } }));
  // Cairo suburbs (Nazlet el-Samman) to the east, palms
  g.add(city({ rInner: 0, rOuter: 1600, center: [1500, -300], block: 50, street: 14, seed: 91, hMin: 8, hMax: 22, tallChance: 0.02, tallMax: 40, density: 0.9, groundKind: null, exclude: (x, z) => x < 620,
    styles: [M.windows({ wall: '#b59a76', glass: '#2a2622', floorH: 3.0, bayW: 3, winW: 1.3, winH: 1.5, seed: 92 }), M.windows({ wall: '#c7b08c', glass: '#2a2622', floorH: 3.0, bayW: 3.2, winW: 1.4, winH: 1.5, seed: 93 }), M.windows({ wall: '#9c8064', glass: '#2a2622', floorH: 3.0, bayW: 2.8, winW: 1.2, winH: 1.4, seed: 94 })] }));
  g.add(trees(scatter(260, { r0: 0, r1: 900, cx: 1300, cz: -300, seed: 95, test: (x) => x > 560 }), { kind: 'palm', scale: 1.1 }));
  return {
    group: g, ground: null,
    camera: { dist: 950, el: 5, az: 222, target: [-260, 55, -380], max: 6000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-650, 0, -800), new THREE.Vector3(360, 147, 120)),
    shadowRadius: 1000, fogDensity: 1 / 6500, personAt: [130, yAt(130, -10), -10],
  };
}
