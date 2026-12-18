// Washington Monument (1848–1884): 169.29 m marble obelisk; 16.80 m square at the base, 10.51 m at 152.4 m, 16.8 m pyramidion
// with aluminium apex. Colour change at ~46 m where construction resumed in 1879 with marble from a different quarry.
// Ring of 50 U.S. flags; National Mall: Reflecting Pool & Lincoln Memorial to the west, Capitol to the east.
import * as THREE from 'three';
import { Builder, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { trees, rowPoints, scatter } from '../lib/env.js';
import { column, colonnade, peristyle } from '../lib/classic.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const lower = floodlit(M.stone({ color: '#e4ddd0', bw: 1.6, bh: 0.6, cols: 4, mortar: 0.006, weather: 0.2, seed: 2 }), 0xfff4e4, 0.55);
  const upper = floodlit(M.stone({ color: '#d6cdbd', bw: 1.6, bh: 0.6, cols: 4, mortar: 0.006, weather: 0.25, seed: 3 }), 0xfff4e4, 0.55);
  const w = (y) => 16.8 - (16.8 - 10.51) * (y / 152.4);
  b.add(lower, loft([{ y: 0, poly: rectPoly(w(0), w(0)) }, { y: 46, poly: rectPoly(w(46), w(46)) }], { caps: 'bottom' }), { uv: 'keep' });
  b.add(upper, loft([{ y: 46, poly: rectPoly(w(46), w(46)) }, { y: 152.4, poly: rectPoly(w(152.4), w(152.4)) }, { y: 169.0, poly: rectPoly(0.3, 0.3) }], { caps: 'none' }), { uv: 'keep' });
  b.add(M.metal('#c8ccd0', { roughness: 0.3 }), new THREE.ConeGeometry(0.22, 0.3, 4).rotateY(Math.PI / 4).translate(0, 169.14, 0));
  // observation windows (2 per face) at ~150 m
  const dark = M.plain(0x1a1a1a);
  for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2); for (const x of [-1.1, 1.1]) b.add(dark, new THREE.BoxGeometry(0.6, 0.9, 0.1).translate(x, 151, w(151) / 2 + 0.01), { matrix: m }); }
  // red aviation lights at the pyramidion
  const red = M.emissive(0xff2a1a, 3); red.userData.dayGlow = 0.4;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; b.add(red, new THREE.SphereGeometry(0.2, 8, 6).translate(Math.cos(a) * 4.9, 155, Math.sin(a) * 4.9)); }
  // circular plaza, flags
  b.add(M.concrete('#cfc9bd'), new THREE.CylinderGeometry(42, 44, 1.2, 96).translate(0, -0.4, 0));
  b.add(M.concrete('#d9d3c7'), new THREE.CylinderGeometry(15, 15, 0.3, 48).translate(0, 0.2, 0));
  const pole = M.metal('#d0d0d0'); const flagMat = makeFlagMat();
  for (let i = 0; i < 50; i++) { const a = i / 50 * Math.PI * 2; const x = Math.cos(a) * 38, z = Math.sin(a) * 38; b.add(pole, new THREE.CylinderGeometry(0.06, 0.09, 12, 6).translate(x, 6, z)); const f = new THREE.PlaneGeometry(2.4, 1.3, 6, 1); wave(f); f.translate(1.25, 11.2, 0); f.rotateY(0.35); f.translate(x, 0, z); b.add(flagMat, f, { uv: 'keep' }); }
  // Reflecting Pool (618 x 51 m) and Lincoln Memorial far to the west (−x)
  const coping = M.stone({ color: '#d5cfc3', seed: 9 });
  b.box(coping, 630, 0.7, 3, -1000, 0, 27); b.box(coping, 630, 0.7, 3, -1000, 0, -27); b.box(coping, 3, 0.7, 57, -1316, 0, 0); b.box(coping, 3, 0.7, 57, -684, 0, 0);
  // Lincoln Memorial: 36 Doric columns, 57.8 x 36.1 m, 30 m tall
  const lm = new Builder(); const marble = M.marble('#efebe4');
  lm.box(marble, 62, 7, 42, 0, 0, 0); lm.box(marble, 56, 1.4, 36, 0, 7, 0);
  colonnade(lm, marble, column({ r: 1.13, h: 13.4, order: 'doric' }), peristyle(54, 33, 12, 8, 8.4));
  lm.box(marble, 57.8, 3.4, 36.1, 0, 21.8, 0); lm.box(marble, 50, 5, 28, 0, 25.2, 0); lm.box(marble, 47, 26, 25, 0, 2, 0);
  const lg = lm.finish(); lg.position.set(-1490, 0, 0); g.add(lg);
  // U.S. Capitol (simplified, 2.4 km east) — full model is its own landmark
  const cap = new Builder();
  cap.box(marble, 229, 22, 107, 0, 0, 0); cap.add(marble, new THREE.CylinderGeometry(24, 26, 18, 48).translate(0, 31, 0)); cap.add(marble, new THREE.SphereGeometry(30, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.72, 1.05, 0.72).translate(0, 40, 0)); cap.add(marble, new THREE.CylinderGeometry(3.5, 4, 14, 16).translate(0, 78, 0));
  const cg = cap.finish(); cg.position.set(2300, 0, 0); g.add(cg);
  b.finish({ group: g });
  // elm rows along the Mall
  for (const z of [-140, -125, 125, 140]) g.add(trees(rowPoints(-1300, z, -250, z, 14), { kind: 'broadleaf', scale: 1.5 }));
  for (const z of [-140, -125, 125, 140]) g.add(trees(rowPoints(260, z, 2100, z, 14), { kind: 'broadleaf', scale: 1.5 }));
  g.add(trees(scatter(160, { r0: 120, r1: 450, seed: 5, test: (x, z) => Math.abs(z) > 160 }), { kind: 'broadleaf', scale: 1.4 }));
  return { group: g, ground: { kind: 'lawn' }, water: { size: 618, y: 0.3, x: -1000, z: 0, color: 0x3d5560, distortion: 0.2, sizeZ: 51 }, camera: { dist: 520, el: 6, az: 98, target: [-120, 60, 0], max: 6000 }, focus: new THREE.Box3(new THREE.Vector3(-9, 0, -9), new THREE.Vector3(9, 170, 9)), shadowRadius: 260, fogDensity: 1 / 6000, personAt: [12, 0.35, 0] };
}
function wave(geo) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.2; p.setZ(i, Math.sin(x * 2.2) * 0.12 * (x / 2.4)); } geo.computeVertexNormals(); }
function makeFlagMat() {
  const c = document.createElement('canvas'); c.width = 190; c.height = 100; const x = c.getContext('2d');
  for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#b22234'; x.fillRect(0, i * 100 / 13, 190, 100 / 13 + 0.5); }
  x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 76, 54); x.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) x.fillRect(5 + k * 12.5 + (r % 2 ? 6 : 0), 4 + r * 5.5, 2, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 });
}
