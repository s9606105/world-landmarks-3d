// United States Capitol, Washington D.C.: 229 m long, 107 m deep; cast-iron dome (1866) 88 m to the top of the
// Statue of Freedom (5.9 m). Dome: drum peristyle of 36 Corinthian columns, attic, ribbed dome, tholos lantern (13 columns).
// Central block (Bulfinch) with east portico; Senate (north) and House (south) wings with their own porticos.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { column, colonnade, ringPts, pediment, entablature, peristyle } from '../lib/classic.js';
import { floodlit } from '../lib/lattice.js';
import { trees, scatter, rowPoints } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const marble = M.marble('#f1eee8');
  const sand = M.stone({ color: '#e9e4da', bw: 1.4, bh: 0.6, cols: 4, mortar: 0.004, weather: 0.15, seed: 7 });
  const win = M.windows({ wall: '#efebe3', glass: '#2a3138', frame: '#f3f1ec', floorH: 6.5, bayW: 4.2, winW: 1.6, winH: 3.2, sill: 1.6, lit: 0.6, seed: 4 });
  const iron = floodlit(M.paint('#f2f0eb', { roughness: 0.45 }), 0xfff0d8, 0.35);
  const bronze = M.metal('#5a4a38', { roughness: 0.5 });
  // terrace/basement and main blocks (x: north–south length, z: east +)
  b.box(sand, 236, 6, 112, 0, 0, 0);
  const block = (x, w, d, h) => { b.box(win, w, h, d, x, 6, 0); entablature(b, marble, { w, d, y: 6 + h, h: 2.6, x }); b.box(marble, w - 2, 2.2, d - 2, x, 8.6 + h, 0); };
  block(0, 110, 75, 16);         // central (Bulfinch) block
  block(-82, 46, 100, 16); block(82, 46, 100, 16); // House (south, −x) & Senate (north, +x) wings
  b.box(win, 16, 16, 40, -48, 6, 0); b.box(win, 16, 16, 40, 48, 6, 0); // connectors
  // porticos on the east front (+z)
  const cor = column({ r: 0.85, h: 13.5, order: 'corinthian' });
  const portico = (x, n, w) => {
    const pts = []; for (let i = 0; i < n; i++) pts.push([x - w / 2 + i * w / (n - 1), 8, 0]);
    const z0 = 42; colonnade(b, marble, cor, pts.map(([px, py]) => [px, py, z0 + 5.5]));
    colonnade(b, marble, cor, pts.filter((_, i) => i % 2 === 0).map(([px, py]) => [px, py, z0 + 1]));
    b.box(marble, w + 4, 2, 9, x, 6, z0 + 3.5); entablature(b, marble, { w: w + 2, d: 8, y: 21.5, h: 2.8, x, z: z0 + 3.5 });
    pediment(b, marble, { w: w + 3, h: 5.5, depth: 7, x, y: 24.5, z: z0 + 3.8 });
    // grand stair
    for (let k = 0; k < 12; k++) b.box(marble, w + 6 - k * 0.2, 0.5, 2 + (12 - k) * 1.1, x, 6 - 0.5 * (12 - k) + 0.5 * 0, z0 + 9 + (12 - k) * 0.55);
  };
  portico(0, 8, 38); portico(-82, 8, 34); portico(82, 8, 34);
  // ---- the dome ----
  const base = 26.4; // roof level of the central block
  b.add(marble, lathe([[33, base], [33, base + 5], [30.5, base + 5], [30.5, base + 6]], 72), { uv: 'keep' }); // octagonal base approximated round
  // drum with 36-column peristyle
  b.add(iron, lathe([[25.5, base + 6], [25.5, base + 22]], 72), { uv: 'keep' });
  b.add(iron, lathe([[29.6, base + 6], [29.6, base + 7]], 72), { uv: 'keep' });
  colonnade(b, iron, column({ r: 0.55, h: 13, order: 'corinthian' }), ringPts(36, 28.3, base + 7));
  b.add(iron, lathe([[29.8, base + 20], [30.4, base + 21.5], [30.4, base + 22.5], [26, base + 22.5]], 72), { uv: 'keep' });
  // windows on the drum
  const dk = M.plain(0x2a2f33); for (let i = 0; i < 36; i++) { const a = (i + 0.5) / 36 * Math.PI * 2; b.add(dk, new THREE.BoxGeometry(1.3, 5.5, 0.2).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 25.6, base + 12, Math.sin(a) * 25.6)); }
  // attic (with pilasters & small windows)
  b.add(iron, lathe([[24.2, base + 22.5], [24.2, base + 31], [25, base + 31.5], [23.2, base + 32.4]], 72), { uv: 'keep' });
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; b.add(iron, new THREE.BoxGeometry(1.0, 8.5, 0.6).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 24.3, base + 26.7, Math.sin(a) * 24.3)); }
  // ribbed dome
  const dome = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const a = t * Math.PI / 2; dome.push([23 * Math.cos(a) * (1 - 0.06 * t), base + 32.4 + 22.5 * Math.sin(a)]); }
  dome[dome.length - 1][0] = 5.4;
  b.add(iron, lathe(dome, 96), { uv: 'keep' });
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; const pts = dome.slice(0, 22).map(([r, y]) => new THREE.Vector3(Math.cos(a) * (r + 0.25), y, Math.sin(a) * (r + 0.25))); b.add(iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.3, 4)); }
  // dome windows rows
  for (const [yy, rr, n] of [[base + 37, 22.0, 36], [base + 44, 18.8, 36], [base + 50, 13.5, 36]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; b.add(dk, new THREE.BoxGeometry(0.9, 1.6, 0.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * rr, yy, Math.sin(a) * rr)); }
  // tholos lantern: 13 columns, small dome, then the Statue of Freedom on a globe
  const ty = base + 54.6;
  b.add(iron, lathe([[6.3, ty], [6.3, ty + 1]], 32), { uv: 'keep' });
  colonnade(b, iron, column({ r: 0.32, h: 7, order: 'corinthian' }), ringPts(13, 5.4, ty + 1));
  b.add(iron, lathe([[4.2, ty + 1], [4.2, ty + 8]], 32), { uv: 'keep' });
  b.add(iron, lathe([[6.2, ty + 8], [6.2, ty + 9], [5, ty + 9.4], [3.5, ty + 11.5], [1.4, ty + 12.6], [1.2, ty + 13.2]], 32), { uv: 'keep' });
  // Statue of Freedom (5.9 m) on a 1.2 m globe pedestal
  const sy = ty + 13.2;
  b.add(bronze, new THREE.SphereGeometry(0.8, 16, 12).translate(0, sy + 0.8, 0));
  b.add(bronze, lathe([[0.9, sy + 1.5], [1.1, sy + 2.2], [0.75, sy + 4.2], [0.5, sy + 5.2], [0.25, sy + 5.4]], 16), { uv: 'keep' });
  b.add(bronze, new THREE.SphereGeometry(0.33, 12, 10).translate(0, sy + 5.75, 0));
  b.add(bronze, new THREE.ConeGeometry(0.35, 1.1, 8).translate(0, sy + 6.5, 0)); // eagle-feather helmet crest
  b.add(bronze, new THREE.CylinderGeometry(0.06, 0.06, 4.5, 6).translate(0.75, sy + 3.2, 0.2));
  // floodlight glow at night on the dome
  b.finish({ group: g });
  // grounds: lawns, trees, reflecting pool to the west
  g.add(trees(scatter(260, { r0: 110, r1: 420, seed: 7, test: (x, z) => Math.abs(z) > 70 || Math.abs(x) > 140 }), { kind: 'broadleaf', scale: 1.6 }));
  for (const z of [-140, 140]) g.add(trees(rowPoints(-1500, z, -260, z, 14), { kind: 'broadleaf', scale: 1.5 }));
  return { group: g, ground: { kind: 'lawn' }, water: { size: 140, sizeZ: 100, y: 0.2, x: 0, z: -130, color: 0x3b5561, distortion: 0.2 }, camera: { dist: 360, el: 10, az: 20, target: [0, 40, 0], max: 4000 }, focus: new THREE.Box3(new THREE.Vector3(-118, 0, -56), new THREE.Vector3(118, 88, 56)), shadowRadius: 240, personAt: [0, 6, 52] };
}
