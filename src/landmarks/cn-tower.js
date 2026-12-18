// CN Tower (1976), Toronto. 553.3 m. Hexagonal hollow concrete core with three tapering wings (Y-plan), glass-fronted
// elevators on the wing faces, the 7-storey main pod (Glass Floor 342 m, LookOut 346 m, 360 Restaurant 351 m, the white
// former-radome ring), the slim upper shaft to the SkyPod at 447 m, and the 102 m steel broadcast antenna.
// Around: Rogers Centre (retractable dome), Ripley's Aquarium, the rail corridor, the Gardiner, the Financial District,
// Lake Ontario's harbourfront with piers and the Toronto Islands.
// Authoring frame: east = +x, north = +z.
import * as THREE from 'three';
import { Builder, loft, prism, lathe, beamMatrix, unitCyl, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
// harbour: open lake south of Queens Quay, with piers cut out as land
const SHORE = [[-9000, -560], [-1500, -560], [-1200, -600], [-900, -590], [-880, -700], [-820, -700], [-800, -600], [-500, -610], [-480, -720], [-420, -720], [-400, -615], [-150, -620], [-130, -740], [-60, -740], [-40, -625], [260, -630], [280, -760], [360, -760], [380, -635], [700, -640], [720, -780], [790, -780], [810, -645], [1300, -650], [1600, -700], [9000, -700]];
const LAKE = [...SHORE, [9000, -9000], [-9000, -9000]];
const ISLANDS = [[-1700, -1380], [-900, -1320], [-300, -1460], [500, -1500], [1300, -1450], [2000, -1300], [2400, -1420], [2200, -1700], [1200, -1760], [200, -1800], [-800, -1700], [-1600, -1660], [-1900, -1520]];

// Y-plan section of the shaft at height y: hexagonal core + three wings of length L(y), thickness T(y).
function ySection(y) {
  const t = Math.min(1, y / 335);
  const core = 5.4 - 1.2 * t, L = 19.5 - 12.5 * Math.pow(t, 0.8), T = 7.2 - 3.4 * t;
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 3; const ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
    const P = (r, s) => [ux * r + vx * s, uz * r + vz * s];
    pts.push(P(core, -T / 2), P(L - 1.2, -T / 2), P(L, -T / 2 + 1.2), P(L, T / 2 - 1.2), P(L - 1.2, T / 2), P(core, T / 2));
    const a2 = a + Math.PI / 3; pts.push([Math.cos(a2) * core * 1.05, Math.sin(a2) * core * 1.05]);
  }
  let area = 0; for (let i = 0; i < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; area += x0 * z1 - x1 * z0; }
  return area < 0 ? pts.reverse() : pts;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const conc = floodlit(M.concrete('#c9c4bb'), 0xb9a2ff, 1.1);
  const white = floodlit(M.concrete('#e6e4df'), 0xd8e4ff, 0.9);
  const podGlass = M.curtain({ glass: '#2e3c46', spandrel: '#2a3138', frame: '#6a737a', floorH: 6, panelW: 1.5, spandrelFrac: 0.15, lit: 0.85, warm: true, seed: 3421, reflect: 0.9 });
  const elevG = floodlit(M.glass(0x8fb0c0, { env: 2.2 }), 0xfff2d0, 0.8);
  const steel = floodlit(M.metal('#a9b0b6', { roughness: 0.35 }), 0xd8e0ff, 0.8);
  const red = M.emissive(0xff2b1a, 5);

  // ---------- Y shaft (to the pod), then the hexagonal upper shaft ----------
  const rings = []; for (let i = 0; i <= 24; i++) { const y = 335 * i / 24; rings.push({ y, poly: ySection(y) }); }
  b.add(conc, loft(rings, { caps: 'both' }), { uv: 'box' });
  // vertical recess lines + glass elevator strips on the wing tips (elevators on three faces, like the real six cars)
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 3; const ux = Math.cos(a), uz = Math.sin(a);
    const tip = (y) => { const t = Math.min(1, y / 335); return 19.5 - 12.5 * Math.pow(t, 0.8); };
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const y0 = 335 * i / segs, y1 = 335 * (i + 1) / segs;
      const p0 = new THREE.Vector3(ux * (tip(y0) + 0.5), y0 + 4, uz * (tip(y0) + 0.5)), p1 = new THREE.Vector3(ux * (tip(y1) + 0.5), y1, uz * (tip(y1) + 0.5));
      b.add(elevG, unitCyl(4), { matrix: beamMatrix(p0, p1, 2.2, 1.0, a), uv: 'keep' });
    }
    // a lit elevator cab halfway up
    const yc = 130 + k * 60; b.add(M.emissive(0xffd9a0, 3), new THREE.BoxGeometry(2, 3, 1.4).translate(ux * (tip(yc) + 1.1), yc, uz * (tip(yc) + 1.1)), { uv: 'keep' });
  }
  // base lobby / entrance pavilion (EdgeWalk-era podium glass box)
  b.add(M.glass(0x86a5b5, { opacity: 0.8 }), prism(regPoly(6, 34, Math.PI / 6), 0, 9));
  b.add(white, prism(regPoly(6, 35, Math.PI / 6), 9, 10.5));

  // ---------- main pod ----------
  const P = (pts, mat) => b.add(mat, lathe(pts, 72), { uv: 'keep' });
  P([[6, 326], [11, 329], [17, 333], [20.5, 336.5], [21.2, 338]], white);              // underside
  P([[21.2, 338], [21.6, 341], [21.6, 345]], podGlass);                                 // glass floor / lookout windows
  P([[21.6, 345], [22.2, 346], [22.2, 347.5], [21.6, 348]], white);                     // rim
  P([[21.6, 348], [21.0, 352], [20.8, 356]], podGlass);                                 // 360 restaurant
  P([[20.8, 356], [22.5, 357.5], [24.0, 360], [24.2, 362.5], [23.3, 365], [20, 367]], white); // ex-radome ring
  P([[20, 367], [17, 368], [17, 371]], podGlass);                                       // upper level
  P([[17, 371], [14, 372.5], [7, 374], [5.2, 375]], white);
  // EdgeWalk ledge and railings
  for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; b.add(steel, new THREE.BoxGeometry(0.08, 1.4, 0.08).translate(Math.cos(a) * 23.9, 366.2, Math.sin(a) * 23.9), { uv: 'keep' }); }
  // upper hexagonal shaft
  b.add(conc, loft([{ y: 330, poly: regPoly(6, 6.4, Math.PI / 6) }, { y: 444, poly: regPoly(6, 5.3, Math.PI / 6) }], { caps: 'none' }), { uv: 'box' });
  // SkyPod
  P([[5.3, 441], [8.2, 443.5], [9.2, 445.5]], white); P([[9.2, 445.5], [9.4, 448.5], [9.2, 451]], podGlass); P([[9.2, 451], [8, 453], [5, 455], [3.4, 457]], white);
  // ---------- broadcast antenna (102 m) ----------
  const ant = [[3.4, 457], [3.2, 470], [2.9, 471], [2.9, 490], [2.4, 491], [2.4, 512], [1.8, 513], [1.8, 532], [1.2, 533], [1.1, 548], [0.6, 551], [0.3, 553.3], [0, 553.3]];
  P(ant, steel);
  // beacons sit on the antenna skin just above each step (radius of the section they are on + 0.25)
  for (const [y, rr] of [[470, 3.15], [490, 2.65], [512, 2.05], [532, 1.45]]) for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.3; b.add(red, new THREE.SphereGeometry(0.35, 6, 4).translate(Math.cos(a) * rr, y + 1, Math.sin(a) * rr), { uv: 'keep' }); }
  b.add(red, new THREE.SphereGeometry(0.5, 8, 6).translate(0, 553.6, 0), { uv: 'keep' });

  // ---------- Rogers Centre ----------
  { const rx = -185, rz = -135, R = 108;
    const rc = M.concrete('#d9d6cf'); const roofM = floodlit(M.metal('#b7bcc0', { roughness: 0.4 }), 0xcfd8ff, 0.35);
    b.add(rc, lathe([[R, 0], [R, 30], [R - 2, 31]], 64).translate(rx, 0, rz), { uv: 'keep' });
    b.add(M.windows({ wall: '#cfcac0', glass: '#2c3742', floorH: 7.5, bayW: 9, winW: 5, winH: 3, seed: 1989 }), lathe([[R + 0.2, 4], [R + 0.2, 26]], 64).translate(rx, 0, rz), { uv: 'box' });
    // four retractable roof panels: three moving segments + fixed north arch, shown closed
    for (let i = 0; i < 4; i++) {
      const s0 = -R + i * R / 2, s1 = s0 + R / 2; const prof = [];
      for (let j = 0; j <= 16; j++) { const xx = -R + 2 * R * j / 16; const h = 31 + 52 * Math.sqrt(Math.max(0, 1 - (xx / R) ** 2)) * (1 - 0.12 * i); prof.push([xx, h]); }
      const sh = new THREE.Shape(); sh.moveTo(-R, 31); for (const [xx, h] of prof) sh.lineTo(xx, h); sh.lineTo(R, 31); sh.lineTo(-R, 31);
      const ge = new THREE.ExtrudeGeometry(sh, { depth: R / 2 - 1, bevelEnabled: false, curveSegments: 4 });
      ge.translate(0, 0, s0); ge.rotateY(Math.PI / 2); ge.translate(rx, 0, rz);
      const clip = ge.attributes.position; for (let v = 0; v < clip.count; v++) { const dx = clip.getX(v) - rx, dz = clip.getZ(v) - rz, d = Math.hypot(dx, dz); if (d > R) { clip.setX(v, rx + dx * R / d); clip.setZ(v, rz + dz * R / d); } }
      ge.computeVertexNormals(); b.add(roofM, ge, { uv: 'box' });
    }
  }
  // Ripley's Aquarium (wave roof) and the rail corridor / Gardiner
  b.add(M.concrete('#c0bcb4'), prism(rect(70, 190, -150, -60), 0, 12), { uv: 'box' });
  b.add(M.metal('#8d969c'), prism(rect(68, 192, -152, -58), 12, 15, 'top'));
  for (let i = 0; i < 9; i++) b.box(M.concrete('#9a958c'), 2600, 0.3, 4.4, 0, 0.1, 90 + i * 6.5);
  b.box(M.concrete('#a39e96'), 5000, 2, 24, 0, 13, -330); for (let i = -40; i <= 40; i++) b.box(M.concrete('#a39e96'), 2.2, 13, 2.2, i * 60, 0, -330);
  b.add(M.ground('paving'), prism(rect(-310, 320, -300, 60), 0, 0.12, 'top'));
  b.finish({ group: g });

  // ---------- land, islands, city ----------
  const land = new THREE.Shape([[-9000, -9000], [9000, -9000], [9000, 9000], [-9000, 9000]].map(([x, z]) => new THREE.Vector2(x, -z)));
  land.holes.push(new THREE.Path(LAKE.map(([x, z]) => new THREE.Vector2(x, -z))));
  const lg = new THREE.ShapeGeometry(land); lg.rotateX(-Math.PI / 2); const uv = lg.attributes.uv, pa = lg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i), -pa.getZ(i));
  const lm = new THREE.Mesh(lg, M.ground('grass', { c0: '#6e8250' })); lm.receiveShadow = true; g.add(lm);
  const isl = new THREE.ShapeGeometry(new THREE.Shape(ISLANDS.map(([x, z]) => new THREE.Vector2(x, -z)))); isl.rotateX(-Math.PI / 2); isl.translate(0, 0.4, 0);
  { const u = isl.attributes.uv, p = isl.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), -p.getZ(i)); }
  const im = new THREE.Mesh(isl, M.ground('grass', { c0: '#5f7a3c' })); im.receiveShadow = true; g.add(im);
  const edge = new Builder(); edge.add(M.concrete('#a9a398'), prism(LAKE.slice().reverse(), -2, 0.3, 'none')); edge.add(M.ground('sand'), prism(ISLANDS.slice().reverse(), -2, 0.4, 'none')); edge.finish({ group: g });
  const wet = (x, z) => inPoly(LAKE, x, z);
  const dry = (x, z, p = 30) => !wet(x, z) && !wet(x, z - p) && !wet(x + p, z) && !wet(x - p, z);
  const site = (x, z) => (x > -330 && x < 330 && z > -320 && z < 70) || z < -300 && z > -360;
  const fd = (x, z) => x > 650 && x < 1700 && z > 250 && z < 1100;
  g.add(city({ rInner: 350, rOuter: 3200, block: 70, street: 24, seed: 1976, hMin: 60, hMax: 240, tallChance: 0.3, tallMax: 298, density: 0.92, groundKind: 'asphalt',
    exclude: (x, z) => !fd(x, z), groundMask: (x, z) => fd(x, z) }));
  const hf = (x, z) => z < -340 && z > -700 && Math.abs(x) < 1600; // Harbourfront strip: keep it lower so the lake view reads
  g.add(city({ rInner: 380, rOuter: 1700, block: 58, street: 22, seed: 1979, hMin: 10, hMax: 45, tallChance: 0.15, tallMax: 110, density: 0.7, groundKind: 'asphalt',
    exclude: (x, z) => !hf(x, z) || !dry(x, z, 40), groundMask: (x, z) => hf(x, z) && dry(x, z, 30) }));
  g.add(city({ rInner: 330, rOuter: 3400, block: 66, street: 22, seed: 1977, hMin: 14, hMax: 120, tallChance: 0.18, tallMax: 200, density: 0.8, groundKind: 'asphalt',
    exclude: (x, z) => fd(x, z) || site(x, z) || hf(x, z) || !dry(x, z, 40), groundMask: (x, z) => !fd(x, z) && !site(x, z) && !hf(x, z) && dry(x, z, 30) }));
  g.add(trees(scatter(1600, { r0: 900, r1: 2600, cz: -1550, seed: 1978, test: (x, z) => inPoly(ISLANDS, x, z) && inPoly(ISLANDS, x, z + 40) && inPoly(ISLANDS, x, z - 40) }), { kind: 'broadleaf', scale: 2.2, seed: 21, color: 0x4a6e30 }));
  g.add(trees(rowPoints(-1400, -548, 1400, -548, 18).filter(([x]) => dry(x, -548, 6)), { kind: 'broadleaf', scale: 1.6, seed: 22 }));

  return {
    group: g, ground: null,
    water: { size: 18000, y: -1.2, z: -3000, color: 0x2a5260, distortion: 0.9, wave: 0.45 },
    camera: { dist: 1450, el: 1, az: 196, target: [0, 125, 0], min: 30, max: 14000, fov: 44 },
    focus: new THREE.Box3(new THREE.Vector3(-30, 0, -30), new THREE.Vector3(30, 553, 30)), shadowRadius: 650, shadowCenter: new THREE.Vector3(-80, 0, -60), fogDensity: 1 / 7000, personAt: [0, 0.2, -45],
  };
}
