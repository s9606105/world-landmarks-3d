// 85 Sky Tower (Tuntex Sky Tower), Kaohsiung (1997). 347.5 m roof, 85 floors, antenna to ~378 m. Shaped like the
// character 高: two wing towers rise to the 35th floor with a tall void between them, then merge into a single tower
// that steps back three times to a crowned top. Blue-green glass with pale granite fins. Kaohsiung Port to the west.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const glass = M.curtain({ glass: '#3f7a83', spandrel: '#2c4f57', frame: '#b8c0c2', floorH: 4.0, panelW: 1.6, seed: 85 });
  const glass2 = M.curtain({ glass: '#4f8c92', spandrel: '#335b62', frame: '#c9cfd0', floorH: 4.0, panelW: 1.6, seed: 86 });
  const stone = M.concrete('#c8c6c0'); floodlit(stone, '#cde8ff', 0.3);
  const steel = M.metal('#aab0b5');
  const fl = 4.05; // floor height
  const H35 = 35 * fl + 6; // top of the wings
  // ---- wings (legs of 高), each 24 x 44 m, gap 30 m
  for (const s of [-1, 1]) {
    b.box(glass, 24, H35, 44, s * 27, 0, 0);
    // granite fins on the outer faces and corners
    for (const zz of [-22, -11, 0, 11, 22]) b.box(stone, 1.4, H35 + 2, 1.4, s * 39.3, 0, zz);
    for (const xx of [-10, 0, 10]) for (const zs of [-1, 1]) b.box(stone, 1.2, H35 + 2, 1.2, s * 27 + xx, 0, zs * 22.4);
    b.box(stone, 26, 3, 46, s * 27, H35 - 3, 0);
  }
  // void between the wings: inner glass faces darker; lobby podium bridging at the base
  b.box(M.glass('#20393f', { roughness: 0.1 }), 30.2, 18, 40, 0, 0, 0);
  b.box(stone, 36, 2.4, 46, 0, 18, 0);
  // ---- merged tower: setbacks
  const steps = [[H35, 196, 78, 44], [196, 262, 62, 40], [262, 312, 46, 34], [312, 347.5, 30, 26]];
  for (const [y0, y1, w, d] of steps) {
    b.box(glass2, w, y1 - y0, d, 0, y0, 0);
    b.box(stone, w + 1.6, 2.2, d + 1.6, 0, y1 - 2.2, 0);
    const nf = Math.round(w / 8); for (let i = 0; i <= nf; i++) for (const zs of [-1, 1]) b.box(stone, 1.0, y1 - y0, 1.0, -w / 2 + i * w / nf, y0, zs * (d / 2 + 0.3));
    for (const xs of [-1, 1]) for (let i = 0; i <= 4; i++) b.box(stone, 1.0, y1 - y0, 1.0, xs * (w / 2 + 0.3), y0, -d / 2 + i * d / 4);
  }
  // sky lobby band at the junction (floor 35–37)
  b.box(M.glass('#a9d4d8', { roughness: 0.08, env: 2 }), 80, 7, 45, 0, H35, 0);
  // crown: open steel frame + antenna
  b.box(steel, 22, 10, 18, 0, 347.5, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(steel, 1.2, 14, 1.2, sx * 10, 347.5, sz * 8);
  b.add(steel, lathe([[0, 357], [1.6, 357], [1.2, 365], [0.6, 372], [0.2, 378], [0, 378]], 12));
  const lamp = M.emissive('#ff3020', 3); b.add(lamp, new THREE.SphereGeometry(0.5, 8, 6).translate(0, 378.3, 0));
  // night: glass crown band lights
  const band = M.emissive('#8fe6ff', 1.2); band.userData.dayGlow = 0;
  for (const [y0, y1, w, d] of steps) b.box(band, w + 1.7, 0.4, d + 1.7, 0, y1 - 0.6, 0);
  b.box(M.ground('paving'), 170, 0.3, 150, 0, -0.1, 0);
  b.finish({ group: g });

  // ---- Kaohsiung: port to the west (x < -380), city elsewhere; Ziqiang 3rd Road boulevard
  const land = new Builder(); const asph = M.ground('asphalt');
  land.box(asph, 5000, 10, 6000, 2500 - 380, -10, 0);
  land.box(asph, 600, 10, 120, -680, -10, 250); land.box(asph, 600, 10, 120, -680, -10, -300); // piers
  land.box(asph, 1800, 10, 6000, -1700 - 900, -10, 0); // Cijin side
  land.finish({ group: g });
  g.add(city({ rInner: 160, rOuter: 1800, seed: 85, hMin: 20, hMax: 85, tallChance: 0.08, tallMax: 170, groundKind: null, exclude: (x, z) => x < -330 }));
  g.add(trees([...rowPoints(-320, -90, 900, -90, 12), ...rowPoints(-320, 90, 900, 90, 12)], { kind: 'palm', scale: 1 }));
  return {
    group: g, ground: null,
    water: { size: 6000, y: -3, x: -800, z: 0, color: 0x2e5560, distortion: 1.2 },
    camera: { dist: 800, el: 7, az: 198, target: [0, 175, 0], max: 4000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-40, 0, -23), new THREE.Vector3(40, 378, 23)),
    shadowRadius: 500, fogDensity: 1 / 4500, personAt: [0, 0.2, -50],
  };
}
