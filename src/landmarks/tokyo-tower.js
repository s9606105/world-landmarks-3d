// Tokyo Tower (1958): 332.9 m lattice tower, base ~80 m square; Main Deck 145–150 m; Top Deck 250 m;
// painted in aviation "international orange" and white (11 bands); Foot Town building between the legs.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { squareLattice, floodlit } from '../lib/lattice.js';
import { city, trees, scatter } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const orange = floodlit(M.paint('#e85a1c', { roughness: 0.55 }), 0xff7a2a, 0.9);
  const white = floodlit(M.paint('#f2f0ea', { roughness: 0.55 }), 0xffc58a, 0.7);
  const band = 332.9 / 11; const matAt = (y) => (Math.floor(y / band) % 2 === 0 ? orange : white);
  const half = (y) => y < 253 ? 3.2 + 37.8 * Math.exp(-y / 92) : 3.2 - (y - 253) * 0.025;
  const levels = []; for (let y = 0; y < 253; y += y < 60 ? 6 : y < 160 ? 7.5 : 8.5) levels.push(y); levels.push(253);
  squareLattice(b, { levels, half, matAt, legW: (y) => (y < 100 ? 2.4 : y < 200 ? 1.6 : 1.0), braceW: (y) => (y < 100 ? 0.55 : 0.4), panelsAt: (y) => Math.max(1, Math.round(half(y) * 2 / 11)) });
  // legs: big curved arch members at the base for the four portal openings
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-36, 0, 41.3), new THREE.Vector3(0, 42, 33), new THREE.Vector3(36, 0, 41.3));
    const tg = new THREE.TubeGeometry(curve, 30, 1.1, 6); b.add(orange, tg, { matrix: m });
  }
  // upper antenna lattice (253 → 290) and cylindrical antenna mast to 332.9
  const lv2 = []; for (let y = 253; y <= 291; y += 4.75) lv2.push(y);
  squareLattice(b, { levels: lv2, half: (y) => 2.3 - (y - 253) * 0.035, matAt, legW: () => 0.6, braceW: () => 0.25 });
  b.add(white, lathe([[1.0, 291], [0.9, 300], [0.6, 312], [0.45, 322], [0.25, 332.9], [0.01, 333]], 16), { uv: 'keep' });
  b.add(orange, lathe([[1.15, 300], [1.15, 304], [0.6, 318], [0.6, 320]], 16), { uv: 'keep' });

  // Main Deck (145–150 m): two-storey square deck with continuous windows
  const glassBand = M.windows({ wall: '#d9d6cf', glass: '#2c3a44', floorH: 4.2, bayW: 2.6, winW: 2.4, winH: 3.0, lit: 0.9, seed: 3 });
  const deckW = half(147) * 2 + 7;
  b.box(white, deckW + 1.2, 1.1, deckW + 1.2, 0, 143.3, 0);
  b.box(glassBand, deckW, 8.4, deckW, 0, 144.4, 0);
  b.box(white, deckW + 1, 0.9, deckW + 1, 0, 148.6, 0);
  b.box(white, deckW + 1.5, 1.2, deckW + 1.5, 0, 152.8, 0);
  // Top Deck (~250 m)
  const tw = half(249) * 2 + 3.5; b.box(glassBand, tw, 5.5, tw, 0, 247, 0); b.box(white, tw + 0.8, 0.8, tw + 0.8, 0, 252.5, 0);
  // Foot Town (4-storey building under the tower)
  const ft = M.windows({ wall: '#cfcac2', glass: '#2a333b', floorH: 4.5, bayW: 3, winW: 2.4, winH: 2.4, seed: 8 });
  b.box(ft, 66, 18, 66, 0, 0, 0); b.box(M.concrete('#bdb8b0'), 68, 0.8, 68, 0, 18, 0);
  // aviation lights
  const red = M.emissive(0xff2a1a, 4); red.userData.dayGlow = 0.6;
  for (const y of [253, 291, 333]) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const h = y < 260 ? half(252) + 0.5 : y < 330 ? 2.3 - (y - 253) * 0.035 + 0.3 : 0.3; /* y=291 sits on the antenna lattice's corner legs */ b.add(red, new THREE.SphereGeometry(0.5, 8, 6).translate(sx * h, y + 0.3, sz * h)); if (y >= 330) break; }
  b.finish({ group: g });

  // Shiba Park greenery + Minato city
  const pts = scatter(220, { r0: 60, r1: 240, seed: 11, test: (x, z) => z > 40 || x < -60 });
  g.add(trees(pts, { kind: 'broadleaf', scale: 1.3 }));
  g.add(city({ rInner: 260, rOuter: 2200, block: 60, street: 18, seed: 51, hMin: 15, hMax: 70, tallChance: 0.14, tallMax: 210, exclude: (x, z) => (z > 40 && Math.abs(x) < 260 && z < 300) }));
  return { group: g, ground: { kind: 'lawn' }, camera: { dist: 640, el: 13, az: 160, target: [0, 150, 0], max: 6000 }, focus: new THREE.Box3(new THREE.Vector3(-42, 0, -42), new THREE.Vector3(42, 333, 42)), shadowRadius: 320, personAt: [0, 18.8, 30] };
}
