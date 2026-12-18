// Chihkan Tower, Tainan. Built on the red-brick foundations of the Dutch Fort Provintia (1653); in 1886 two Qing
// pavilions were raised on the old platform: the Sea God Temple (Haishen Miao) and the Wenchang Pavilion, both with
// red walls, double eaves, orange-red tiles and swallowtail ridges (~17 m). Nine stone turtle-borne steles (bixi)
// stand in the front garden.
import * as THREE from 'three';
import { Builder, tube, wallWithOpenings } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hall, balustradeLine } from '../lib/china.js';
import { hipRoof } from '../lib/jp.js';
import { city, trees, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const P = {
    roof: M.roof('#a8492c', { pitch: 0.28, course: 0.26, var: 0.14 }), under: M.wood('#5b3a28'), fascia: M.paint('#2e5e66'), ridge: M.plain(0x8c3a24, { roughness: 0.6 }),
    red: M.lacquer('#a3301f'), redDoor: M.lacquer('#8c2a1c'), gilt: M.gold('#cfa24a'), beam: M.paint('#2f6a6e'), beamB: M.paint('#a3301f'),
    marble: M.stone({ color: '#b9b0a0', seed: 31 }), base: M.stone({ color: '#9a8e7c', seed: 32 }), wall: M.plaster('#c1583c'),
  };
  floodlit(P.red, '#ffc080', 0.4); floodlit(P.wall, '#ffb070', 0.3);
  const brick = M.brick({ color: '#9b4a32', var: 0.22 });
  // ---- Dutch-era brick platform (with arched vaults visible on the south face)
  const PW = 44, PD = 30, PH = 5.2;
  const face = wallWithOpenings(PW, PH, 1.6, [{ x: -12, w: 3.2, h: 3.4, arch: true }, { x: 12, w: 3.2, h: 3.4, arch: true }, { x: 0, w: 4.2, h: 4.0, arch: true }]);
  face.translate(0, 0, -PD / 2 + 0.8); b.add(brick, face);
  b.box(brick, PW, PH, PD - 1.6, 0, 0, 0.8);
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) b.box(M.plain(0x2a1e18), 2.8, 3.0, 0.3, k * 12 + (k === 0 ? 0 : 0), 0, -PD / 2 + 1.7);
  b.box(P.marble, PW + 0.6, 0.45, PD + 0.6, 0, PH, 0);
  // brick parapet with small openings
  for (const [x0, z0, x1, z1] of [[-PW / 2, -PD / 2, -6, -PD / 2], [6, -PD / 2, PW / 2, -PD / 2], [PW / 2, -PD / 2, PW / 2, PD / 2], [PW / 2, PD / 2, -PW / 2, PD / 2], [-PW / 2, PD / 2, -PW / 2, -PD / 2]]) balustradeLine(b, brick, x0 * 0.98, z0 * 0.97, x1 * 0.98, z1 * 0.97, PH + 0.45, PH + 0.45, 1.0);
  // stair up the south face (centre)
  for (let i = 0; i < 26; i++) b.box(P.marble, 8, (i + 1) * PH / 26, 0.6, 0, 0, -PD / 2 - 15.4 + i * 0.6);
  const y0 = PH + 0.45;
  // ---- Sea God Temple (west) and Wenchang Pavilion (east): two-storey, double eaves
  const pav = (x, w, d, topSquare) => {
    const t1 = hall(b, P, { w, d, x, z: 2, y: y0, base: 1.0, colH: 4.6, bays: 3, roofH: 3.0, over: 1.8, up: 0.9, doubleEave: true, gable: !topSquare, wallMat: P.wall });
    if (!topSquare) swallow(b, P.ridge, x, t1 + 0.55, 2, 2.6);
    return t1;
  };
  pav(-11.5, 14.5, 12, false);
  const tW = pav(11.5, 12, 12, true);
  // Wenchang Pavilion has a third tier: small square storey with a pyramidal roof
  { const y3 = tW - 1.9; b.box(P.red, 5.2, 3.0, 5.2, 11.5, y3, 2); b.box(P.beam, 5.8, 0.6, 5.8, 11.5, y3 + 3.0, 2);
    // hipRoof builds around the origin, so shift its geometry onto the pavilion (it used to float at x = 0)
    const at = { add: (m, geo, o) => b.add(m, geo.translate(11.5, 0, 2), o) };
    hipRoof(at, { w: 5.2, d: 5.2, y: y3 + 3.6, h: 2.8, over: 1.6, up: 0.9, out: 0.4, pow: 1.7, mats: { roof: P.roof, under: P.under, fascia: P.fascia, ridge: P.ridge, wall: P.red }, gableEnds: false, ridgeFrac: 0.05 });
    b.add(P.gilt, new THREE.SphereGeometry(0.5, 12, 8).translate(11.5, y3 + 6.3, 2)); }
  // ---- front garden: nine bixi steles in a row, banyans, ponds
  const stoneT = M.stone({ color: '#6f6a62', seed: 35 });
  for (let i = 0; i < 9; i++) { const x = -20 + i * 5; b.add(stoneT, new THREE.SphereGeometry(1.1, 12, 8).scale(1.1, 0.55, 1.5).translate(x, 0.5, -40)); b.box(stoneT, 1.4, 2.6, 0.35, x, 0.9, -40); b.add(stoneT, new THREE.SphereGeometry(0.4, 8, 6).translate(x, 0.6, -41.6)); }
  b.box(M.ground('paving'), 80, 0.2, 110, 0, -0.1, -10);
  b.finish({ group: g });
  g.add(trees(scatter(26, { r0: 26, r1: 50, seed: 77, test: (x, z) => Math.abs(x) < 38 && Math.abs(z + 10) < 52 && !(Math.abs(x) < 25 && z > -45 && z < 20) }), { kind: 'broadleaf', scale: 1.5, color: 0x2f5a26 }));
  g.add(city({ rInner: 75, rOuter: 900, block: 44, street: 14, seed: 41, hMin: 9, hMax: 26, tallChance: 0.04, tallMax: 70, density: 0.95, groundKind: 'asphalt', exclude: (x, z) => Math.abs(x) < 42 && z > -66 && z < 46 }));
  return {
    group: g, ground: { kind: 'asphalt' },
    camera: { dist: 72, el: 12, az: 215, target: [0, 9, 0], max: 900 },
    focus: new THREE.Box3(new THREE.Vector3(-22, 0, -15), new THREE.Vector3(22, 19, 15)),
    shadowRadius: 80, fogDensity: 1 / 1500, personAt: [4, 0, -38],
  };
}
// Swallowtail ridge ends (Southern Min style): curling horn-like tips at each end of the main ridge.
function swallow(b, mat, x, y, z, half) {
  for (const s of [-1, 1]) {
    const e = x + s * half;
    b.add(mat, tube([[e - s * 0.6, y, z], [e, y + 0.15, z], [e + s * 0.7, y + 0.7, z], [e + s * 0.9, y + 1.5, z]], 0.22, 10, 6));
    b.add(mat, tube([[e + s * 0.7, y + 0.7, z], [e + s * 1.1, y + 1.2, z + 0.35], [e + s * 1.2, y + 1.7, z + 0.5]], 0.1, 8, 5));
    b.add(mat, tube([[e + s * 0.7, y + 0.7, z], [e + s * 1.1, y + 1.2, z - 0.35], [e + s * 1.2, y + 1.7, z - 0.5]], 0.1, 8, 5));
  }
}
