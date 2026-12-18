// Golden Gate Bridge (1937): main span 1,280 m, side spans 343 m, towers 227 m above water, deck ~67 m above water,
// 27.4 m wide; two 0.92 m main cables 27.4 m apart; suspenders every 15.2 m; 7.6 m deep Warren stiffening truss;
// art-deco towers with four portal struts above the deck and X-bracing below. "International Orange" (#C0362C).
import * as THREE from 'three';
import { Builder, beamMatrix, unitBox, unitCyl, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { terrain, trees, scatter, city } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';

const DECK = 67, HALF = 640, SIDE = 343, CX = 13.7, TOWER = 227, SADDLE = 222, MID = 69.5;
const cableY = (z) => {
  const a = Math.abs(z);
  if (a <= HALF) return MID + (SADDLE - MID) * (a / HALF) ** 2;
  const t = (a - HALF) / SIDE; return SADDLE + (DECK + 6 - SADDLE) * t - 26 * Math.sin(t * Math.PI); // side-span sag
};
export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const orange = floodlit(M.paint('#c0362c', { roughness: 0.6 }), 0xffa070, 0.6);
  const road = M.concrete('#4a4a4a');
  const conc = M.concrete('#a9a49b');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // ---- towers ----
  for (const tz of [-HALF, HALF]) {
    const legs = new Builder();
    for (const sx of [-1, 1]) {
      // stepped leg: 5 telescoping sections, cross-section shrinking with height
      const secs = [[0, 0, 10.4, 16.4], [DECK + 8, 0, 9.4, 14.6], [120, 0, 8.4, 12.8], [165, 0, 7.6, 11], [200, 0, 6.8, 9.6], [TOWER, 0, 6.2, 8.4]];
      for (let i = 0; i < secs.length - 1; i++) {
        const [y0, , w0, d0] = secs[i], [y1, , w1, d1] = secs[i + 1];
        legs.add(orange, loft([{ y: y0, poly: rectPoly(w0, d0) }, { y: y1 - 1.2, poly: rectPoly(w0 * 0.97, d0 * 0.97) }, { y: y1 - 1.2, poly: rectPoly(w1, d1) }, { y: y1, poly: rectPoly(w1, d1) }], { caps: i === secs.length - 2 ? 'top' : 'none' }).translate(sx * (CX + 1), 0, 0), { uv: 'keep' });
        // vertical fluting ribs (art-deco recesses)
        for (const sz of [-1, 1]) legs.add(orange, new THREE.BoxGeometry(w1 * 0.25, y1 - y0 - 2, 0.6).translate(sx * (CX + 1), (y0 + y1) / 2 - 1, sz * d1 / 2 * 0.99));
      }
      // cable saddle housing
      legs.add(orange, new THREE.BoxGeometry(5, 4, 10).translate(sx * CX, TOWER + 2, 0));
    }
    // portal struts above the deck with stepped art-deco facing
    for (const [y, h] of [[DECK + 30, 9], [DECK + 72, 8], [DECK + 112, 7.5], [TOWER - 12, 10]]) {
      legs.add(orange, new THREE.BoxGeometry(2 * CX - 6, h, 7).translate(0, y, 0));
      for (let k = 1; k <= 3; k++) legs.add(orange, new THREE.BoxGeometry(2 * CX - 6 - k * 3, h - k * 1.6, 7.8 + k * 0.4).translate(0, y + k * 0.3, 0));
    }
    // X-bracing below the deck
    const ms = []; for (const [y0, y1] of [[8, 34], [34, 60]]) for (const sz of [-1, 1]) { ms.push(beamMatrix(V(-CX + 3, y0, sz * 5), V(CX - 3, y1, sz * 5), 2.2, 2.2)); ms.push(beamMatrix(V(CX - 3, y0, sz * 5), V(-CX + 3, y1, sz * 5), 2.2, 2.2)); ms.push(beamMatrix(V(-CX, y1, sz * 5), V(CX, y1, sz * 5), 2.4, 2.4)); }
    legs.inst(orange, unitBox(), ms);
    // pier / fender
    legs.add(conc, loft([{ y: -12, poly: rectPoly(60, 46) }, { y: 6, poly: rectPoly(56, 42) }], { caps: 'top' }), { uv: 'keep' });
    const grp = legs.finish(); grp.position.z = tz; g.add(grp);
  }
  // ---- main cables, suspenders ----
  const cableM = M.metal('#b0392c', { roughness: 0.5 });
  for (const sx of [-1, 1]) {
    for (const seg of [[-HALF - SIDE, -HALF], [-HALF, HALF], [HALF, HALF + SIDE]]) {
      const pts = []; for (let i = 0; i <= 80; i++) { const z = seg[0] + (seg[1] - seg[0]) * i / 80; pts.push(V(sx * CX, cableY(z), z)); }
      b.add(cableM, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.46, 8));
    }
    const hs = []; for (let z = -HALF - SIDE + 15.2; z < HALF + SIDE; z += 15.24) { if (Math.abs(Math.abs(z) - HALF) < 8) continue; const top = cableY(z); if (top - DECK < 2) continue; hs.push(beamMatrix(V(sx * CX, DECK + 0.5, z), V(sx * CX, top, z), 0.12, 0.12)); }
    b.inst(cableM, unitCyl(6), hs);
  }
  // ---- deck: roadway + stiffening trusses ----
  const L = 2 * (HALF + SIDE) + 40;
  b.box(road, 2 * CX - 1, 0.6, L, 0, DECK - 0.6, 0);
  b.box(orange, 2 * CX + 2, 0.8, L, 0, DECK - 1.4, 0);
  b.box(orange, 2 * CX, 0.8, L, 0, DECK - 8.4, 0);
  const tr = []; const P = 7.6;
  for (const sx of [-1, 1]) for (let z = -L / 2; z < L / 2; z += P) {
    tr.push(beamMatrix(V(sx * CX, DECK - 8, z), V(sx * CX, DECK - 1, z + P / 2), 0.45, 0.6));
    tr.push(beamMatrix(V(sx * CX, DECK - 1, z + P / 2), V(sx * CX, DECK - 8, z + P), 0.45, 0.6));
    tr.push(beamMatrix(V(sx * CX, DECK - 4.5, z), V(sx * CX, DECK - 4.5, z + P), 0.3, 0.4));
  }
  for (const sx of [-1, 1]) { b.box(orange, 0.7, 1.1, L, sx * CX, DECK - 1.1, 0); b.box(orange, 0.7, 1.1, L, sx * CX, DECK - 8.6, 0); b.box(orange, 0.3, 1.25, L, sx * (CX + 1.6), DECK, 0); }
  b.inst(orange, unitBox(), tr);
  // lane markings
  const lane = M.plain(0xd8d8d0, { roughness: 0.6 }); for (const x of [-6.6, -3.3, 0, 3.3, 6.6]) b.box(lane, 0.12, 0.02, L, x, DECK, 0);
  // street lights
  const lamp = M.emissive(0xffd9a0, 2.5); for (let z = -L / 2; z < L / 2; z += 50) for (const sx of [-1, 1]) { b.box(M.metal('#888'), 0.18, 9, 0.18, sx * (CX - 0.5), DECK, z); b.add(lamp, new THREE.BoxGeometry(1.2, 0.3, 0.5).translate(sx * (CX - 1.1), DECK + 9, z)); }
  // anchorages
  for (const s of [-1, 1]) b.add(conc, loft([{ y: 0, poly: rectPoly(52, 60) }, { y: DECK + 6, poly: rectPoly(44, 46) }], { caps: 'top' }).translate(0, 0, s * (HALF + SIDE + 22)), { uv: 'keep' });
  b.finish({ group: g });
  // Marin Headlands (north, +z) and the Presidio / San Francisco (south, −z)
  const land = (x, z) => {
    const n = fbm2(x / 900, z / 900, 4), n2 = fbm2(x / 160, z / 160, 3);
    if (z > HALF + 300) { const t = Math.min(1, (z - HALF - 300) / 900); return -8 + t * 240 * (0.65 + 0.5 * n) + n2 * 12 + (x < -800 ? -t * 80 : 0); }
    if (z < -HALF - 300) { const t = Math.min(1, (-z - HALF - 300) / 700); return -8 + t * 85 * (0.7 + 0.5 * n) + n2 * 6; }
    return -30;
  };
  g.add(terrain({ size: 9000, seg: 300, heightFn: land, layers: { low: 'grass', mid: 'rock', rockSlope: 0.55, lowScale: 3 } }));
  g.add(trees(scatter(1200, { r0: 0, r1: 1600, cx: 0, cz: -1900, seed: 51, test: (x, z) => land(x, z) > 4 && z > -2600, heightAt: land }), { kind: 'conifer', scale: 1.8 }));
  g.add(city({ center: [2200, -3600], rInner: 0, rOuter: 1500, block: 80, street: 22, seed: 91, hMin: 10, hMax: 40, tallChance: 0.1, tallMax: 160, groundKind: null }));
  return { group: g, ground: null, water: { size: 12000, y: 0, color: 0x1f3d4a, distortion: 3 }, camera: { dist: 1450, el: 6, az: 128, target: [0, 120, -150], max: 9000, portrait: { dist: 2000, el: 7.5, az: 174, target: [0, 40, 250] } }, focus: new THREE.Box3(new THREE.Vector3(-20, 0, -1000), new THREE.Vector3(20, 227, 1000)), shadowRadius: 1300, fogDensity: 1 / 9000, personAt: [CX - 2, DECK, 300] };
}
