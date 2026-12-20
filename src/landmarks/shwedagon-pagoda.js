// Shwedagon Pagoda, Yangon — gilded stupa ~99 m tall on Singuttara Hill (~58 m above the city). Profile from the ground up:
// octagonal plinth terraces ringed by 64 small stupas, the bell (khaung laung pon), inverted alms bowl (thabeik), turban
// band, ornamental bands, lotus petals, the banana bud (plantain bud), the hti umbrella crown with its vane and diamond orb.
// The marble platform (~5 ha) is crowded with shrines (tazaungs) with tiered pyatthat roofs; four covered stairways
// climb the hill from the cardinal directions.
import * as THREE from 'three';
import { Builder, lathe, loft, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { terrain, surfaceHeight, trees, scatter } from '../lib/env.js';
import { fbm2, rng } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(588);
  const gold = floodlit(new THREE.MeshStandardMaterial({ color: 0xe0a531, metalness: 0.75, roughness: 0.28, envMapIntensity: 0.7 }), 0xffc860, 1.0);
  const goldD = floodlit(new THREE.MeshStandardMaterial({ color: 0xc98f28, metalness: 0.7, roughness: 0.35, envMapIntensity: 0.7 }), 0xffc860, 0.8);
  const white = floodlit(M.plaster('#f3efe6'), 0xfff0d8, 0.6);
  const red = M.lacquer('#8d2a20');
  const marble = M.marble('#d6cec0');
  // ---------- Singuttara Hill: platform at y = 0, slopes down to the city ~50 m below ----------
  const h = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)) * 0.6 + Math.hypot(x, z) * 0.4; const t = Math.min(1, Math.max(0, (d - 150) / 190)); return -50 * (t * t * (3 - 2 * t)) + fbm2(x / 120, z / 120, 3) * 6 * t - 0.3; };
  const S = 2400, SEG = 300; const ter = terrain({ size: S, seg: SEG, heightFn: h, layers: { low: 'forest', mid: 'dirt', rockSlope: 0.7, lowScale: 2 } }); g.add(ter);
  const surf = surfaceHeight({ size: S, seg: SEG, heightFn: h });
  b.add(marble, new THREE.BoxGeometry(300, 1.5, 300).translate(0, -0.7, 0), { scale: 0.3 }); // marble platform
  // ---------- the main stupa ----------
  const oct = (r) => regPoly(8, r / Math.cos(Math.PI / 8), Math.PI / 8);
  b.add(gold, loft([{ y: 0, poly: oct(46) }, { y: 2.2, poly: oct(46) }, { y: 2.2, poly: oct(42) }, { y: 4.4, poly: oct(42) }, { y: 4.4, poly: oct(38) }, { y: 6.8, poly: oct(38) }, { y: 6.8, poly: oct(34.5) }, { y: 8.6, poly: oct(34.5) }], { caps: 'top' }));
  const prof = [[34, 8.5], [33.2, 9.6], [33.6, 10.4], [32.6, 11.4], [32.9, 12.2], [31.8, 13.2], // mouldings
    [31.3, 14], [31.6, 16.5], [31.0, 20], [29.4, 24], [26.6, 28.5], [22.8, 33], [19.0, 37.2], [16.4, 40], // the bell
    [16.9, 40.6], [16.0, 41.2], [15.2, 44.2], [14.6, 45.2], // inverted bowl
    [13.8, 45.6], [13.9, 46.6], [12.9, 47.2], [13.0, 48.2], [11.9, 48.8], [12.0, 49.8], [10.9, 50.4], // turban band
    [10.0, 51.2], [10.2, 52.2], [9.2, 52.8], [9.3, 53.8], [8.4, 54.4], [8.5, 55.4], [7.6, 56], // ornamental bands
    [8.6, 56.6], [8.2, 58.4], [6.9, 59.6], [7.4, 60.2], [6.8, 61.6], [5.8, 62.6], // lotus petals (upturned / downturned)
    [5.9, 64], [5.7, 67.5], [5.0, 72], [4.0, 77], [2.9, 82], [1.9, 86.4], [1.2, 89.4], [0.9, 90.4]]; // banana bud
  b.add(gold, lathe(prof, 72));
  // lotus petal scallops around the petal bands
  for (const [y, r, n] of [[57.6, 8.5, 32], [60.9, 7.2, 28]]) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; b.add(goldD, new THREE.SphereGeometry(0.9, 8, 6).scale(0.5, 1.6, 1).rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r)); }
  // hti: seven gilded umbrella tiers with bells, vane, diamond orb
  for (let i = 0; i < 7; i++) { const y = 90.2 + i * 0.95, r = 2.5 - i * 0.28; b.add(goldD, lathe([[0.4, y], [r, y + 0.15], [r, y + 0.35], [0.4, y + 0.75]], 24)); }
  b.add(gold, new THREE.CylinderGeometry(0.15, 0.25, 1.5, 8).translate(0, 97.3, 0));
  b.add(gold, new THREE.BoxGeometry(0.1, 0.9, 1.4).translate(0, 97.6, 0.5)); // vane
  b.add(M.glass(0xffffff, { roughness: 0.02, metalness: 0.2 }), new THREE.IcosahedronGeometry(0.45, 1).translate(0, 98.55, 0)); // diamond orb
  // 64 small stupas ringing the plinth (4 large at the cardinals, 4 medium at the corners, the rest small)
  const mini = (s) => lathe([[2.6, 0], [2.6, 1.4], [2.3, 1.6], [2.1, 2.4], [1.9, 3.6], [1.3, 5], [0.9, 5.6], [0.7, 6.2], [0.55, 7.6], [0.2, 9.4], [0.01, 9.8]], 20).scale(s, s, s);
  const sm = []; const mg = mini(1); const lg = mini(2.1), md = mini(1.5);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; b.add(gold, lg.clone().translate(Math.cos(a) * 41, 2.2, Math.sin(a) * 41)); const c = a + Math.PI / 4; b.add(gold, md.clone().translate(Math.cos(c) * 50, 2.2, Math.sin(c) * 50)); }
  for (let k = 0; k < 56; k++) { const a = (k + 0.5) / 56 * Math.PI * 2; if (Math.abs(Math.sin(a * 2)) < 0.12) continue; const r = 44 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.25; sm.push(new THREE.Matrix4().makeTranslation(Math.cos(a) * 49, 0, Math.sin(a) * 49)); }
  b.inst(gold, mg, sm);
  // ---------- shrines (tazaungs) with tiered pyatthat roofs around the platform ----------
  const pyat = (x, z, s, rot) => {
    b.box(red, 6 * s, 4.5 * s, 6 * s, x, 0, z, rot); b.box(white, 6.6 * s, 0.6 * s, 6.6 * s, x, 4.5 * s, z, rot);
    for (let i = 0; i < 5; i++) { const w = (7 - i * 1.15) * s; b.add(goldD, new THREE.ConeGeometry(w * 0.72, 1.9 * s, 4).rotateY(Math.PI / 4 + rot).translate(x, (5.8 + i * 1.6) * s, z)); }
    b.add(gold, new THREE.ConeGeometry(0.5 * s, 4 * s, 8).translate(x, 14.6 * s, z));
  };
  for (let i = 0; i < 48; i++) { const a = R() * Math.PI * 2; const r = 68 + R() * 62; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.min(Math.abs(x), Math.abs(z)) < 12) continue; pyat(x, z, 0.8 + R() * 0.6, R()); }
  // ---------- four covered stairways (zaungdan) descending the hill ----------
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, ca = Math.round(Math.cos(a)), sa = Math.round(Math.sin(a));
    pyat(ca * 152, sa * 152, 2.0, 0); // entrance pavilion at the platform edge
    for (let i = 0; i < 18; i++) { const d = 160 + i * 11; const y = surf(ca * d, sa * d); const m = new THREE.Matrix4().makeRotationY(-a).setPosition(ca * d, y, sa * d);
      b.add(red, new THREE.BoxGeometry(11, 5, 0.5).translate(0, 2.5, 5).applyMatrix4(m)); b.add(red, new THREE.BoxGeometry(11, 5, 0.5).translate(0, 2.5, -5).applyMatrix4(m));
      b.add(goldD, new THREE.ConeGeometry(8.2, 3, 4).rotateY(Math.PI / 4).scale(1, 1, 0.9).translate(0, 6.3, 0).applyMatrix4(m)); }
    // chinthe guardian lions at the foot of each stair
    const fd = 160 + 18 * 11; for (const s of [-1, 1]) { const x = ca * fd - sa * s * 9, z = sa * fd + ca * s * 9; const y = surf(x, z); b.box(white, 4, 4, 4, x, y, z); b.add(white, new THREE.SphereGeometry(2.6, 12, 8).scale(1, 1.6, 1).translate(x, y + 7, z)); }
  }
  b.finish({ group: g });
  // tropical trees on the hill slopes
  g.add(trees(scatter(900, { r0: 165, r1: 520, seed: 4, heightAt: surf, test: (x, z) => Math.min(Math.abs(x), Math.abs(z)) > 14 }), { kind: 'broadleaf', scale: 2.0 }));
  g.add(trees(scatter(120, { r0: 165, r1: 420, seed: 5, heightAt: surf }), { kind: 'palm', scale: 1.4 }));
  return {
    group: g, ground: null,
    camera: { dist: 260, el: 10, az: 35, target: [0, 42, 0], min: 10, max: 5000, portrait: { dist: 320, el: 10, az: 35, target: [0, 46, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-55, 0, -55), new THREE.Vector3(55, 99, 55)), shadowRadius: 330, fogDensity: 1 / 4200, personAt: [60, 0.1, 20], nightBoost: 1.4,
  };
}
