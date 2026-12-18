// Pantheon, Rome (AD 113–125): rotunda with a 43.3 m inner diameter and the same height to the 8.2 m oculus;
// unreinforced concrete dome, lead-covered and stepped (7 rings) outside; brick-faced drum with three cornices.
// Portico of 16 granite Corinthian columns (11.8 m, 1.5 m diameter: 8 grey across the front, pink behind), the
// intermediate block with a second pediment. Faces north onto Piazza della Rotonda (fountain + obelisk).
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { column, colonnade, pediment, entablature } from '../lib/classic.js';
import { city } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const brick = floodlit(M.brick({ color: '#a8835f', seed: 131 }), 0xffc98a, 0.45);
  const trav = floodlit(M.stone({ color: '#cdbd9c', bw: 1.2, bh: 0.55, weather: 0.55, seed: 132 }), 0xffd9a0, 0.6);
  const greyG = M.stone({ color: '#8f8a84', bw: 4, bh: 4, cols: 1, mortar: 0, weather: 0.3, seed: 133 });
  const pinkG = M.stone({ color: '#a87f72', bw: 4, bh: 4, cols: 1, mortar: 0, weather: 0.3, seed: 134 });
  const lead = M.concrete('#8c8e8f', { roughness: 0.8 });
  const RO = 29.6, RZ = -26;                 // rotunda centre south of the portico
  // drum with three cornices
  b.add(brick, lathe([[RO, 0], [RO, 12.2]], 96).translate(0, 0, RZ), { uv: 'keep' });
  b.add(trav, lathe([[RO + 0.6, 12.2], [RO + 0.6, 13.2]], 96).translate(0, 0, RZ), { uv: 'keep' });
  b.add(brick, lathe([[RO, 13.2], [RO, 21.5]], 96).translate(0, 0, RZ), { uv: 'keep' });
  b.add(trav, lathe([[RO + 0.8, 21.5], [RO + 0.8, 22.6]], 96).translate(0, 0, RZ), { uv: 'keep' });
  b.add(M.brick({ color: '#b39575', seed: 139 }), lathe([[RO, 22.6], [RO, 29.4]], 96).translate(0, 0, RZ), { uv: 'keep' });
  b.add(trav, lathe([[RO + 1.0, 29.4], [RO + 1.0, 30.4], [RO, 30.4]], 96).translate(0, 0, RZ), { uv: 'keep' });
  // brick relieving arches visible in the drum (two rows)
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (Math.sin(a) > 0.8) continue; const ring = new THREE.TorusGeometry(3.2, 0.35, 4, 16, Math.PI); ring.rotateY(-a + Math.PI / 2); ring.translate(Math.cos(a) * (RO + 0.05), 6, RZ + Math.sin(a) * (RO + 0.05)); b.add(M.brick({ color: '#8f6a4c', seed: 135 }), ring); }
  // stepped rings and the lead dome with the oculus
  const steps = []; for (let k = 0; k <= 7; k++) { const r = RO - 0.6 - k * 0.85; steps.push([r, 30.4 + k * 0.9], [r - 0.85, 30.4 + k * 0.9]); }
  b.add(trav, lathe(steps, 96).translate(0, 0, RZ), { uv: 'keep' });
  const dome = []; const r0 = RO - 0.6 - 7.85, y0 = 30.4 + 7 * 0.9; for (let i = 0; i <= 16; i++) { const t = i / 16; const r = r0 + (4.6 - r0) * t; dome.push([r, y0 + (43.6 - y0) * Math.sin(t * Math.PI / 2)]); }
  dome.push([4.1, 43.6], [4.1, 42.6]);
  b.add(lead, lathe(dome, 96).translate(0, 0, RZ), { uv: 'keep' });
  const hole = M.plain('#1d1a17'); hole.userData.nofloat = true;
  b.add(hole, new THREE.CircleGeometry(4.1, 32).rotateX(-Math.PI / 2).translate(0, 41.5, RZ)); // dark disc seen through the oculus (stands in for the interior); tagged so the floating-part check skips it
  // intermediate block (with the upper, "ghost" pediment) and the portico
  b.box(brick, 34, 31, 8, 0, 0, -1); b.box(trav, 35, 1.4, 9, 0, 31, -1);
  pediment(b, trav, { w: 34, h: 6.4, depth: 2, x: 0, y: 32.4, z: 2.2, cornice: 0.6 });
  b.box(trav, 34.5, 1.3, 16.5, 0, 0, 10.6);                                  // podium of the portico
  for (let k = 0; k < 5; k++) b.box(trav, 26 - k * 0.4, 0.26, 1.2 + k * 0.4, 0, k * 0.26, 19.5 - k * 0.2);
  const colG = column({ r: 0.75, h: 11.8, order: 'corinthian', seg: 24, flutes: 0 });
  const front = []; for (let i = 0; i < 8; i++) front.push([-14.3 + i * 28.6 / 7, 1.3, 17.6]);
  colonnade(b, greyG, colG, front);
  const back = []; for (const z of [12.2, 6.8]) for (const x of [-14.3, -10.2, 10.2, 14.3]) back.push([x, 1.3, z]);
  colonnade(b, pinkG, colG, back);
  b.box(M.wood('#3b2a1e'), 6, 9, 0.4, 0, 1.3, 3.3); // bronze doors (dark)
  entablature(b, trav, { w: 32.5, d: 15.8, y: 13.1, h: 2.9, z: 10.6 });
  b.add(M.stone({ color: '#c4b293', seed: 136 }), new THREE.BoxGeometry(32.4, 0.5, 15.4).translate(0, 16.2, 10.6));
  pediment(b, trav, { w: 33, h: 7.2, depth: 1.5, x: 0, y: 16.4, z: 17.7, cornice: 0.6 });
  { const s = new THREE.Shape(); s.moveTo(-16.6, 0); s.lineTo(16.6, 0); s.lineTo(0, 7.4); s.lineTo(-16.6, 0); const rg = new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: false }); rg.translate(0, 16.5, 2.3); b.add(lead, rg); }
  // inscription band M·AGRIPPA (suggested by dark letters)
  for (let i = 0; i < 18; i++) b.box(M.plain('#5a4d3c'), 0.6, 0.9, 0.05, -8 + i * 0.95, 14.1, 18.55);
  // Piazza della Rotonda: paving, the fountain with Macuteo's obelisk
  b.add(M.ground('paving'), new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2).translate(0, 0.02, 48));
  b.add(trav, lathe([[6.4, 0], [6.4, 0.9], [6.0, 0.9], [6.0, 0.5], [1.6, 0.5], [1.6, 2.4], [2.2, 2.4], [2.2, 3.0], [1.0, 3.0], [1.0, 5.4]], 32).translate(0, 0, 50), { uv: 'keep' });
  b.add(M.plain('#2f4246', { roughness: 0.08, metalness: 0.3 }), new THREE.CircleGeometry(6.0, 32).rotateX(-Math.PI / 2).translate(0, 0.75, 50));
  b.add(M.stone({ color: '#b9a48f', bw: 2, bh: 2, cols: 1, seed: 137 }), new THREE.CylinderGeometry(0.35, 0.6, 6.3, 4).rotateY(Math.PI / 4).translate(0, 8.6, 50));
  b.add(trav, new THREE.ConeGeometry(0.45, 0.7, 4).rotateY(Math.PI / 4).translate(0, 12.1, 50));
  b.finish({ group: g });
  const roman = [M.windows({ wall: '#d29a5f', glass: '#2b2622', frame: '#eadcc4', floorH: 3.6, bayW: 3.2, winW: 1.3, winH: 2.2, sill: 0.9, seed: 138 }), M.windows({ wall: '#e0bb85', glass: '#2b2622', frame: '#f1e6d2', floorH: 3.5, bayW: 3.0, winW: 1.2, winH: 2.1, sill: 0.9, seed: 139 }), M.windows({ wall: '#c06e44', glass: '#2a2420', frame: '#e8d8bd', floorH: 3.4, bayW: 3.0, winW: 1.2, winH: 2.0, sill: 0.9, seed: 140 }), M.windows({ wall: '#e6cfa2', glass: '#2a2420', frame: '#f3ead8', floorH: 3.4, bayW: 2.8, winW: 1.2, winH: 2.0, sill: 0.9, seed: 141 })];
  g.add(city({ rInner: 40, rOuter: 1800, block: 34, street: 9, seed: 191, hMin: 14, hMax: 24, tallChance: 0, styles: roman, density: 1, exclude: (x, z) => (Math.abs(x) < 42 && z > -62 && z < 82) || Math.hypot(x, z + 26) < 40 }));
  return { group: g, ground: { kind: 'paving' }, camera: { dist: 95, el: 12, az: 322, target: [0, 16, 0], max: 2200 }, focus: new THREE.Box3(new THREE.Vector3(-30, 0, -56), new THREE.Vector3(30, 44, 20)), shadowRadius: 120, fogDensity: 1 / 2500, personAt: [-6, 0, 24] };
}
