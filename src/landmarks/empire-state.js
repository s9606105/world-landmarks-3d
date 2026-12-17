// Empire State Building (1931): 381 m roof / 443.2 m tip, 102 floors. Five-storey base filling the 129 x 61 m lot,
// setbacks at the 6th, 21st, 25th, 30th, 72nd, 81st and 85th floors, Indiana-limestone piers with aluminium spandrels,
// 86th-floor observation deck (320 m), art-deco mooring mast (to 373 m) and broadcast antenna.
import * as THREE from 'three';
import { Builder, prism, lathe, loft } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city } from '../lib/env.js';

const notched = (w, d, n) => [[-w / 2 + n, -d / 2], [w / 2 - n, -d / 2], [w / 2 - n, -d / 2 + n], [w / 2, -d / 2 + n], [w / 2, d / 2 - n], [w / 2 - n, d / 2 - n], [w / 2 - n, d / 2], [-w / 2 + n, d / 2], [-w / 2 + n, d / 2 - n], [-w / 2, d / 2 - n], [-w / 2, -d / 2 + n], [-w / 2 + n, -d / 2 + n]];

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const fac = M.windows({ wall: '#c9c1b1', glass: '#27303a', frame: '#a8aaa8', floorH: 3.75, bayW: 1.75, winW: 1.05, winH: 2.0, sill: 0.9, lit: 0.55, seed: 12 });
  const lime = M.stone({ color: '#cfc7b6', bw: 1.5, bh: 0.75, cols: 4, mortar: 0.005, weather: 0.25, seed: 13 });
  const alu = M.metal('#b8bcbf', { roughness: 0.3 });
  const glass = M.glass(0x8fb0c0);
  const tiers = [
    [0, 25, 129, 61, 0], [25, 82, 103, 55, 4], [82, 95, 85, 51, 5], [95, 110, 72, 49, 6],
    [110, 272, 58, 41.5, 6.5], [272, 299, 46, 33, 5], [299, 320, 37, 27, 3.5],
  ];
  for (const [y0, y1, w, d, n] of tiers) {
    b.add(fac, prism(n ? notched(w, d, n) : [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], y0, y1), { uv: 'keep' });
    b.add(lime, prism(n ? notched(w + 0.8, d + 0.8, n) : [[-w / 2 - 0.4, -d / 2 - 0.4], [w / 2 + 0.4, -d / 2 - 0.4], [w / 2 + 0.4, d / 2 + 0.4], [-w / 2 - 0.4, d / 2 + 0.4]], y1 - 1.2, y1), { uv: 'keep' });
  }
  // vertical aluminium/limestone piers emphasising height on the main shaft
  for (const [len, ax, half] of [[58, 'z', 41.5 / 2], [41.5, 'x', 58 / 2]]) for (const s of [-1, 1]) {
    const n = Math.round(len / 3.5); for (let i = 1; i < n; i++) { const t = -len / 2 + i * len / n; if (Math.abs(t) > len / 2 - 6.5) continue; b.add(lime, new THREE.BoxGeometry(ax === 'z' ? 0.55 : 0.5, 162, ax === 'z' ? 0.5 : 0.55).translate(ax === 'z' ? t : s * (half + 0.2), 191, ax === 'z' ? s * (half + 0.2) : t)); }
  }
  // 86th-floor observation deck parapet
  b.add(lime, prism(notched(39, 29, 3.5), 320, 321.5), { uv: 'keep' });
  // mooring mast: four-winged art-deco tower with glass bays, tapering cylinder, then dome and antenna
  const mast = [[11, 321.5], [11, 333], [9.6, 336], [9.6, 350], [8.2, 352], [8.2, 362], [6.2, 364], [4.6, 369], [2.8, 373]];
  b.add(alu, lathe(mast.map(([r, y]) => [r, y]), 8, Math.PI / 8), { uv: 'keep' });
  b.add(glass, lathe([[10.2, 324], [10.2, 332]], 8, Math.PI / 8), { uv: 'keep' });
  for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2); b.add(lime, new THREE.BoxGeometry(4, 30, 6).translate(0, 336, 9.5), { matrix: m }); b.add(alu, new THREE.BoxGeometry(2.2, 12, 4).translate(0, 351, 8.5), { matrix: m }); }
  b.add(alu, lathe([[2.4, 373], [1.8, 378], [1.2, 381]], 16), { uv: 'keep' });
  b.add(alu, lathe([[1.0, 381], [0.8, 400], [0.5, 420], [0.25, 443.2]], 12), { uv: 'keep' });
  for (const y of [395, 410, 425]) b.add(alu, new THREE.TorusGeometry(1.2, 0.12, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0));
  // night: colored floodlights on the top floors (shown as glow on the mast)
  const glow = M.emissive(0x9ad0ff, 1.6); b.add(glow, lathe([[10.95, 321.6], [10.95, 332.8]], 8, Math.PI / 8), { uv: 'keep' });
  const red = M.emissive(0xff2a1a, 4); red.userData.dayGlow = 0.6; b.add(red, new THREE.SphereGeometry(0.5, 8, 6).translate(0, 443.4, 0));
  // entrance marquee on 5th Avenue
  b.box(alu, 14, 1.2, 3, 0, 7, 31.5);
  b.finish({ group: g });
  // Midtown Manhattan grid (blocks 80 x 240 m, avenues 30 m, streets 18 m)
  g.add(city({ rInner: 90, rOuter: 2400, block: 62, street: 18, seed: 81, hMin: 20, hMax: 85, tallChance: 0.1, tallMax: 240, density: 0.9, exclude: (x, z) => Math.abs(x) < 75 && Math.abs(z) < 40 }));
  return { group: g, ground: { kind: 'gravel', tint: '#8a8a88' }, camera: { dist: 900, el: 16, az: 35, target: [0, 220, 0], max: 7000 }, focus: new THREE.Box3(new THREE.Vector3(-65, 0, -31), new THREE.Vector3(65, 443, 31)), shadowRadius: 500, fogDensity: 1 / 5500, personAt: [0, 0, 34] };
}
