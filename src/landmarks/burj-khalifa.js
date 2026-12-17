// Burj Khalifa (2010, SOM / Adrian Smith) — 828 m. Y-shaped "buttressed core" plan from the Hymenocallis flower:
// three wings at 120°, 27 setbacks spiralling anticlockwise up the tower so one wing shortens at each step;
// occupied top ~585 m, then the central core rises to ~640 m and the telescoping spire reaches 828 m.
// Reflective silver glazing with vertical stainless fins. Burj Lake (Dubai Fountain) wraps the south side,
// Sheikh Zayed Road skyscraper row to the north-west, Downtown Dubai around. North = +z.
import * as THREE from 'three';
import { Builder, loft, prism, regPoly, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

const WING_A = [Math.PI / 2, Math.PI / 2 + Math.PI * 2 / 3, Math.PI / 2 + Math.PI * 4 / 3];

// Y plan: three wings (half-width hw, lengths L[k] from the centre, slightly bulging sides, rounded nose).
function yPlan(L, hw) {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const a = WING_A[k], ux = Math.cos(a), uz = Math.sin(a), px = -uz, pz = ux; // axis + left normal
    const an = WING_A[(k + 1) % 3]; const inner = hw / Math.sin(Math.PI / 3); const bis = (a + Math.PI / 3);
    // start at inner corner between wing k-1 and k ... we walk: right side of wing k (from inner corner k-1/k) → nose → left side → inner corner k/k+1
    const aPrev = a - Math.PI / 3; const c0 = [Math.cos(aPrev) * inner, Math.sin(aPrev) * inner];
    const tipD = L[k] - hw * 0.65; const n = 8;
    for (let i = 0; i <= n; i++) { const t = i / n; const d = (inner * Math.cos(Math.PI / 3)) + (tipD - inner * Math.cos(Math.PI / 3)) * t; const bulge = hw * (1 + 0.06 * Math.sin(t * Math.PI)); pts.push([ux * d - px * bulge, uz * d - pz * bulge]); }
    for (let i = 1; i < 10; i++) { const t = -Math.PI / 2 + i / 10 * Math.PI; const r = hw; pts.push([ux * (tipD + Math.cos(t) * r * 0.65) + px * Math.sin(t) * r, uz * (tipD + Math.cos(t) * r * 0.65) + pz * Math.sin(t) * r]); }
    for (let i = n; i >= 1; i--) { const t = i / n; const d = (inner * Math.cos(Math.PI / 3)) + (tipD - inner * Math.cos(Math.PI / 3)) * t; const bulge = hw * (1 + 0.06 * Math.sin(t * Math.PI)); pts.push([ux * d + px * bulge, uz * d + pz * bulge]); }
    void an; void bis; void c0;
  }
  return pts;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const glass = M.curtain({ glass: '#6d889c', spandrel: '#8d989f', frame: '#d3d8dc', floorH: 3.9, panelW: 1.3, spandrelFrac: 0.3, lit: 0.45, warm: true, seed: 828, reflect: 0.85 });
  const fin = floodlit(M.metal('#cdd3d8', { roughness: 0.25 }), 0xdfe8ff, 0.5);
  const terraceM = M.concrete('#c9c5bd');
  const spireM = floodlit(M.metal('#d8dde2', { roughness: 0.2 }), 0xe8f0ff, 1.2);
  const beacon = M.emissive(0xff3a2a, 6); beacon.userData.dayGlow = 0.2;

  // ---------- tiers ----------
  const L = [61, 61, 61]; let hw = 17.5; const TOP = 585; const steps = 27;
  const ys = [0]; for (let i = 1; i <= steps; i++) ys.push(Math.round(TOP * Math.pow(i / steps, 0.82) * 10) / 10);
  const floors = [];
  for (let i = 0; i < steps; i++) {
    const y0 = ys[i], y1 = ys[i + 1]; const hw0 = 17.5 - 5.5 * (y0 / TOP), hw1 = 17.5 - 5.5 * (y1 / TOP);
    const p0 = yPlan(L, hw0), p1 = yPlan(L, hw1);
    b.add(glass, loft([{ y: y0, poly: p0 }, { y: y1, poly: p1 }], { caps: 'none' }), { uv: 'box' });
    b.add(terraceM, prism(p1, y1 - 0.01, y1 + 0.7, 'top'));
    floors.push([y0, y1, L.slice(), hw0]);
    // vertical fins on the three noses
    for (let k = 0; k < 3; k++) { const a = WING_A[k]; const d = L[k] - 0.2; b.box(fin, 1.2, y1 - y0, 1.2, Math.cos(a) * d, y0, Math.sin(a) * d, -a); }
    // the spiral: one wing shortens per setback (anticlockwise), ending near the core
    const k = i % 3; L[k] = Math.max(hw1 + 2, L[k] - (61 - 15) / 9);
    hw = hw1;
  }
  // stainless fins along the wing sides (instanced thin boxes)
  const fm = [];
  for (const [y0, y1, Ls, hw0] of floors) for (let k = 0; k < 3; k++) {
    const a = WING_A[k], ux = Math.cos(a), uz = Math.sin(a), px = -uz, pz = ux;
    for (let d = 12; d < Ls[k] - hw0 * 0.6; d += 4.2) for (const s of [-1, 1]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(ux * d + s * px * (hw0 + 0.35), (y0 + y1) / 2, uz * d + s * pz * (hw0 + 0.35)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(0.6, y1 - y0, 0.25));
      fm.push(m);
    }
  }
  b.inst(fin, new THREE.BoxGeometry(1, 1, 1), fm);
  // ---------- core, crown and spire ----------
  b.add(glass, loft([{ y: TOP, poly: regPoly(6, 15, Math.PI / 6) }, { y: 640, poly: regPoly(6, 10, Math.PI / 6) }], { caps: 'top' }), { uv: 'box' });
  for (let y = TOP; y < 640; y += 5.5) b.add(fin, prism(regPoly(6, 15 - 5 * (y - TOP) / 55 + 0.6, Math.PI / 6), y, y + 0.5));
  for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; b.box(fin, 1.2, 70, 1.2, Math.cos(a) * 13, TOP, Math.sin(a) * 13, -a); }
  const spire = new THREE.CylinderGeometry(0.5, 6.5, 828 - 640, 24, 12); spire.translate(0, (828 + 640) / 2, 0); b.add(spireM, spire);
  for (let y = 650; y < 800; y += 22) { const r = 6.5 - 6 * (y - 640) / 188; const ring = new THREE.TorusGeometry(r + 0.5, 0.45, 8, 32); ring.rotateX(Math.PI / 2); ring.translate(0, y, 0); b.add(spireM, ring); }
  const top = new THREE.SphereGeometry(1.3, 12, 8); top.translate(0, 826, 0); b.add(beacon, top);
  // podium entrances (Armani hotel / residences) + plaza
  b.add(terraceM, prism(yPlan([75, 75, 75], 24), 0, 0.6, 'top'));
  for (let k = 0; k < 3; k++) { const a = WING_A[k] + Math.PI / 3; b.box(glass, 26, 12, 22, Math.cos(a) * 52, 0, Math.sin(a) * 52, -a); b.box(terraceM, 30, 1, 26, Math.cos(a) * 52, 12, Math.sin(a) * 52, -a); }

  // ---------- Downtown Dubai ----------
  const lake = { x: 160, z: -230, w: 560, d: 190 };
  const inLake = (x, z) => Math.abs(x - lake.x) < lake.w / 2 + 25 && Math.abs(z - lake.z) < lake.d / 2 + 25;
  b.box(terraceM, lake.w + 16, 0.6, 8, lake.x, 0, lake.z + lake.d / 2 + 4); b.box(terraceM, lake.w + 16, 0.6, 8, lake.x, 0, lake.z - lake.d / 2 - 4);
  // Dubai Mall (low, huge) south of the lake; Souk Al Bahar on the boardwalk
  b.box(M.windows({ wall: '#d9cfbd', glass: '#3a4650', floorH: 6, bayW: 6, winW: 4, winH: 3, seed: 81 }), 420, 30, 220, 200, 0, -520);
  b.box(M.stucco('#d8c29a'), 90, 14, 50, 470, 0, -230);
  const down = city({ rInner: 400, rOuter: 2600, block: 100, street: 30, seed: 82, hMin: 15, hMax: 80, tallChance: 0.1, tallMax: 280, density: 0.5, groundKind: 'asphalt',
    exclude: (x, z) => inLake(x, z) || (Math.abs(x - 200) < 240 && Math.abs(z + 520) < 140) || Math.abs((x + 520) * 0.70 - (z - 520) * 0.71) < 110,
    styles: [
      M.curtain({ glass: '#5d7d90', spandrel: '#45525a', frame: '#c4c9cc', floorH: 3.8, panelW: 1.5, seed: 83 }),
      M.curtain({ glass: '#6f8a8c', spandrel: '#3c4848', frame: '#8e9496', floorH: 3.6, panelW: 2, seed: 84 }),
      M.windows({ wall: '#d8cbb3', glass: '#2a3640', floorH: 3.4, bayW: 3.2, winW: 2.0, winH: 2.0, seed: 85 }),
      M.windows({ wall: '#e6dfd0', glass: '#2b3842', floorH: 3.3, bayW: 3.0, winW: 2.2, winH: 1.8, seed: 86 }),
      M.windows({ wall: '#c5b496', glass: '#243039', floorH: 3.2, bayW: 3.0, winW: 1.8, winH: 1.9, seed: 87 }),
    ] });
  g.add(down);
  // Sheikh Zayed Road: a wall of 200–350 m towers along the highway north-west of the tower
  const szr = [M.curtain({ glass: '#4f7286', spandrel: '#33424a', frame: '#c0c6ca', floorH: 3.9, panelW: 1.4, seed: 88 }), M.curtain({ glass: '#7e98a2', spandrel: '#55626a', frame: '#d0d4d6', floorH: 3.8, panelW: 1.6, seed: 89 })];
  for (let i = -26; i <= 26; i++) {
    const t = i * 85; const x = -520 + t * 0.71, z = 520 + t * 0.70; // road runs NE–SW, north-west of the tower
    for (const side of [-1, 1]) {
      const h = 150 + ((i * 37 + side * 11 + 100) % 23) * 9; const w = 32 + ((i * 7 + 50) % 5) * 4;
      const ox = x + side * 70 * 0.70, oz = z - side * 70 * 0.71; const m = szr[(i + side + 60) % 2];
      b.box(m, w, h, w * 0.9, ox, 0, oz, Math.PI / 4); b.box(terraceM, w * 0.6, 8, w * 0.55, ox, h, oz, Math.PI / 4);
    }
  }
  b.box(M.concrete('#3f4042'), 5600, 0.15, 60, -520, 0.04, 520, -Math.PI / 4);
  g.add(trees(scatter(500, { r0: 90, r1: 480, seed: 91, test: (x, z) => !inLake(x, z) && Math.hypot(x, z) > 95 }), { kind: 'palm', scale: 1.2, seed: 9 }));

  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'sand' },
    water: { size: lake.w, sizeZ: lake.d, x: lake.x, z: lake.z, y: 0.3, color: 0x2a5866, distortion: 0.8 },
    camera: { dist: 1700, el: 9, az: 200, target: [0, 360, 0], min: 60, max: 9000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-60, 0, -60), new THREE.Vector3(60, 828, 60)), shadowRadius: 900, fogDensity: 1 / 9000, personAt: [0, 0.6, -70],
  };
}
