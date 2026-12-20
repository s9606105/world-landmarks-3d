// Al-Khazneh ("The Treasury"), Petra — 1st-century Nabataean tomb facade cut into the rose sandstone of Jabal al-Khubtha.
// Facade ~39.5 m tall × 25.3 m wide in a niche of the cliff, facing the end of the Siq. Lower order: six Corinthian columns
// (12.6 m) on a stepped podium, central pediment over the middle four, flanked by equestrian reliefs (Castor & Pollux).
// Upper order: central tholos (circular pavilion) with conical roof and 3.5 m urn, between two side pavilions with broken
// (half) pediments; reliefs of Amazons and Nike. Small plaza in front; the 1.2 km Siq gorge (3–12 m wide) opens opposite.
// Authoring frame: the facade faces +x (east); the Siq leaves the plaza toward +x/−z.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { column, colonnade, pediment } from '../lib/classic.js';
import { terrain, surfaceHeight } from '../lib/env.js';
import { fbm2, ridged2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const rock = floodlit(M.stone({ color: '#d39a7c', bw: 4, bh: 2.5, cols: 1, mortar: 0.0, weather: 0.6, seed: 21 }), 0xffc49a, 0.7);
  const rockD = floodlit(M.stone({ color: '#c6866a', bw: 2, bh: 1.5, cols: 1, mortar: 0.0, weather: 0.5, seed: 22 }), 0xffc49a, 0.6);
  const dark = M.plain(0x1e1410, { roughness: 0.95 });

  // ---------- terrain: cliffs around a plaza, niche for the facade, the Siq leaving east ----------
  const NZ = 15.5, NB = -7.5; // niche half-width and back wall x
  const siqZ = (x) => -14 - (x - 40) * 0.42 + Math.sin(x / 23) * 6; // canyon centreline east of the plaza
  const h = (x, z) => {
    let top = 72 + fbm2(x / 90, z / 90, 4) * 22 + ridged2(x / 40, z / 40, 3) * 8;
    // plaza pocket (ellipse ~55 × 60 m) in front of the facade
    const pe = Math.hypot((x - 26) / 30, z / 31);
    let open = pe < 1 || (Math.abs(z) < NZ && x > NB && x < 10) ? 1 : 0;
    // the Siq (narrow, winding)
    if (x > 30) { const w = 4 + 3 * fbm2(x / 60, 3.3, 2) ** 2 * 3; if (Math.abs(z - siqZ(x)) < w) open = 1; }
    // second exit toward the Street of Facades (north)
    if (x > 8 && x < 30 && z > 0 && Math.abs(x - 20 - z * 0.15) < 7) open = 1;
    // cliff face line: x = 0 except the facade niche
    const face = Math.abs(z) < NZ ? NB : 0.8 + fbm2(z / 20, 1.7, 3) * 2.5;
    if (x > face && open) return 0.2 * fbm2(x / 8, z / 8, 2) + (x > 30 ? (x - 30) * 0.015 : 0);
    if (x > face && !open && pe < 1.25 && x < 6 && Math.abs(z) >= NZ) return top; // walls flanking the niche
    // weathered cliff: rough vertical face with a short talus at its foot
    return open ? 0 : top;
  };
  const S = 900, SEG = 450;
  const ter = terrain({ size: S, seg: SEG, heightFn: h, layers: { low: 'sand', mid: 'desert', rockSlope: 0.5, lowScale: 1, midScale: 2 }, center: [60, 0] });
  ter.material.color.set(0xe0a08a); g.add(ter);
  const surf = surfaceHeight({ size: S, seg: SEG, heightFn: h, center: [60, 0] });

  // ---------- the facade (x from NB = −7.5 to −0.5) ----------
  const back = NB - 0.5;
  b.box(rock, 6, 42, 2 * NZ + 1, back - 2.6, -0.5, 0); // rock behind (fills the niche top-to-bottom)
  // podium steps
  for (let i = 0; i < 3; i++) b.box(rockD, 7 - i * 0.6, 0.4, 25.3 - i * 0.4, back + 3.5 - i * 0.3, i * 0.4, 0);
  const Y1 = 1.2;
  const colL = column({ r: 0.58, h: 12.6, order: 'corinthian', seg: 24 });
  const zs = [-11.1, -7.3, -2.4, 2.4, 7.3, 11.1];
  colonnade(b, rock, colL, zs.map((z) => [back + 4.3, Y1, z]));
  b.box(rock, 1.2, 12.6, 25.3, back + 1.0, Y1, 0); // rear wall of the portico
  for (const z of [-12.2, 12.2]) b.box(rock, 3.6, 12.6, 1.1, back + 2.6, Y1, z); // antae
  // portico entablature + frieze with griffins/vases (relief bumps) + cornice
  const Y2 = Y1 + 12.6;
  b.box(rock, 5.6, 1.3, 25.6, back + 2.8, Y2, 0); b.box(rockD, 5.2, 1.0, 25.4, back + 2.8, Y2 + 1.3, 0); b.box(rock, 6.2, 0.6, 26.2, back + 2.9, Y2 + 2.3, 0);
  for (let i = 0; i < 9; i++) b.add(rock, new THREE.SphereGeometry(0.42, 10, 8).scale(0.6, 1, 1).translate(back + 5.45, Y2 + 1.8, -10.8 + i * 2.7));
  pediment(b, rock, { w: 15.6, h: 3.4, depth: 2.8, x: back + 4.3, y: Y2 + 2.9, z: 0, rotY: Math.PI / 2, cornice: 0.45 });
  // door and side doorways, equestrian relief niches between the outer columns
  b.box(dark, 0.3, 7.6, 3.4, back + 1.65, Y1, 0); b.box(rock, 0.5, 0.8, 4.4, back + 1.8, Y1 + 7.6, 0);
  for (const s of [-1, 1]) { b.box(dark, 0.3, 4.6, 1.9, back + 1.65, Y1, s * 4.9);
    b.add(rockD, new THREE.SphereGeometry(1, 12, 8).scale(0.25, 1.4, 1.1).translate(back + 1.65, Y1 + 3.6, s * 9.2)); b.add(rockD, new THREE.CylinderGeometry(0.3, 0.35, 2.4, 8).translate(back + 1.75, Y1 + 6.1, s * 9.2)); }
  // attic between orders
  const Y3 = Y2 + 2.9 + 3.4 + 0.8;
  b.box(rock, 3.2, Y3 - (Y2 + 2.9), 25.3, back + 1.0, Y2 + 2.9, 0);
  // ---------- upper order ----------
  const UC = 9.2; const colU = column({ r: 0.46, h: UC, order: 'corinthian', seg: 20 });
  // central tholos (r 3.6), six columns visible around the front half
  const TX = back + 3.4; const tr = 3.4;
  b.add(rock, new THREE.CylinderGeometry(tr - 0.5, tr - 0.5, UC, 32).translate(TX, Y3 + UC / 2, 0));
  const tc = []; for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + k / 6 * Math.PI; tc.push([TX + Math.cos(a) * tr, Y3, Math.sin(a) * tr]); }
  colonnade(b, rock, colU, tc);
  b.add(rock, new THREE.CylinderGeometry(tr + 0.6, tr + 0.6, 1.4, 32).translate(TX, Y3 + UC + 0.7, 0));
  b.add(rockD, lathe([[tr + 0.4, Y3 + UC + 1.4], [tr * 0.55, Y3 + UC + 3.6], [0.9, Y3 + UC + 4.4], [0.6, Y3 + UC + 4.6]], 32).translate(TX, 0, 0));
  b.add(rock, lathe([[0.6, Y3 + UC + 4.5], [1.0, Y3 + UC + 4.9], [1.25, Y3 + UC + 5.9], [1.1, Y3 + UC + 6.8], [0.55, Y3 + UC + 7.3], [0.7, Y3 + UC + 7.7], [0.01, Y3 + UC + 7.9]], 24).translate(TX, 0, 0)); // the urn
  b.add(rockD, new THREE.SphereGeometry(0.9, 10, 8).scale(0.5, 1.9, 0.9).translate(TX + tr - 0.25, Y3 + 2.4, 0)); // Isis-Tyche relief
  // side pavilions with half (broken) pediments rising toward the tholos
  for (const s of [-1, 1]) {
    const zc = s * 9.6;
    colonnade(b, rock, colU, [[back + 3.6, Y3, s * 6.6], [back + 3.6, Y3, s * 12.2]]);
    b.box(rock, 1.3, UC, 7.2, back + 1.4, Y3, zc);
    b.box(rock, 4.4, 1.4, 7.6, back + 2.6, Y3 + UC, zc); b.box(rock, 4.8, 0.45, 8.0, back + 2.7, Y3 + UC + 1.4, zc);
    const sh = new THREE.Shape(); const zi = 5.6, zo = 13.2; // half pediment profile in (z, y)
    sh.moveTo(zi, 0); sh.lineTo(zo, 0); sh.lineTo(zi, 2.6); sh.lineTo(zi, 0);
    const hp = new THREE.ExtrudeGeometry(sh, { depth: 3.2, bevelEnabled: false }); hp.rotateY(-Math.PI / 2); hp.translate(back + 4.4, Y3 + UC + 1.85, 0); if (s < 0) hp.scale(1, 1, -1);
    b.add(rock, hp);
    for (const z of [s * 8.1, s * 10.9]) b.add(rockD, new THREE.SphereGeometry(0.8, 10, 8).scale(0.4, 1.9, 0.8).translate(back + 2.2, Y3 + 2.6, z)); // Amazons
    b.add(rockD, new THREE.SphereGeometry(0.55, 10, 8).scale(0.6, 1, 1.4).translate(back + 3.4, Y3 + UC + 2.9, s * 12.4)); // eagle
  }
  b.box(rock, 2.2, 3.4, 25.3, back + 0.4, Y3 + UC, 0); // rock between the upper elements
  b.finish({ group: g });
  // camels and a few visitors resting in the plaza
  const camelMat = M.plain(0x8a6440, { roughness: 0.95 });
  for (const [x, z, r] of [[24, 9, 0.6], [30, 13, 2.0], [19, -12, -0.4]]) { const c = camel(camelMat); c.rotation.y = r; c.position.set(x, surf(x, z), z); g.add(c); }
  return {
    group: g, ground: null,
    camera: { dist: 82, el: 9, az: 88, target: [-4, 19, 0], min: 8, max: 900, fov: 48, portrait: { dist: 92, el: 10, az: 88, target: [-4, 21, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-9, 0, -14), new THREE.Vector3(0, 40, 14)), shadowRadius: 160, fogDensity: 1 / 1800, personAt: [8, 0.3, 4], nightBoost: 2,
  };
}
function camel(mat) {
  const c = new THREE.Group(); const add = (geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; c.add(m); };
  add(new THREE.SphereGeometry(0.9, 12, 8).scale(1.4, 0.7, 0.6).translate(0, 1.85, 0));
  add(new THREE.SphereGeometry(0.5, 10, 8).scale(1, 0.9, 0.9).translate(0.1, 2.45, 0));
  add(new THREE.CylinderGeometry(0.18, 0.26, 1.3, 8).rotateZ(-0.7).translate(1.55, 2.5, 0));
  add(new THREE.SphereGeometry(0.25, 8, 6).scale(1.6, 0.8, 0.8).translate(2.1, 2.95, 0));
  for (const [x, z] of [[0.85, 0.3], [0.85, -0.3], [-0.85, 0.3], [-0.85, -0.3]]) add(new THREE.CylinderGeometry(0.09, 0.12, 1.6, 6).translate(x, 0.8, z));
  return c;
}
