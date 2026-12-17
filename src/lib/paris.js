// Shared Parisian context: Haussmann blocks (cream limestone, 6–7 storeys, ~20–24 m cornices).
import * as M from './mat.js';
import { city } from './env.js';
export const hausStyles = () => [
  M.windows({ wall: '#cdbf a2'.replace(' ', ''), glass: '#2a3036', frame: '#e2dccd', floorH: 3.3, bayW: 2.6, winW: 1.25, winH: 2.3, sill: 0.8, seed: 101 }),
  M.windows({ wall: '#c6b79a', glass: '#283038', frame: '#d8cfbd', floorH: 3.4, bayW: 2.8, winW: 1.3, winH: 2.4, sill: 0.8, seed: 102 }),
  M.windows({ wall: '#d3c7ae', glass: '#2b3239', frame: '#e6e0d2', floorH: 3.2, bayW: 2.5, winW: 1.2, winH: 2.2, sill: 0.8, seed: 103 }),
];
export const parisCity = (o) => city({ block: 60, street: 18, hMin: 18, hMax: 25, tallChance: 0, density: 0.95, styles: hausStyles(), ...o });

import * as THREE from 'three';
import { loft, rectPoly } from './geo.js';
// Mansard roof over a w×d block starting at y: steep lower slope (brisis) then shallow upper (terrasson).
export function mansard(w, d, y, h, { inset1 = 1.8, inset2 = 4.5, steep = 0.78 } = {}) {
  const r = (a, b) => rectPoly(Math.max(0.2, a), Math.max(0.2, b));
  return loft([{ y, poly: r(w, d) }, { y: y + h * steep, poly: r(w - 2 * inset1, d - 2 * inset1) }, { y: y + h, poly: r(w - 2 * inset2, d - 2 * inset2) }]);
}
// Square "dome" roof of a French pavilion (curved profile), w×d at y, height h.
export function pavilionDome(w, d, y, h, steps = 8) {
  const rings = []; for (let i = 0; i <= steps; i++) { const t = i / steps; const s = Math.cos(t * Math.PI / 2 * 0.92); rings.push({ y: y + h * Math.sin(t * Math.PI / 2), poly: rectPoly(Math.max(0.3, w * s), Math.max(0.3, d * s)) }); }
  return loft(rings);
}
