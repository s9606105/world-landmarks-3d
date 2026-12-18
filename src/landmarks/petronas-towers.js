// Petronas Twin Towers (César Pelli, 1998), Kuala Lumpur. 451.9 m to the pinnacle, 88 floors, roof ~378 m.
// Floor plate: two overlapping squares (8-point Rub el Hizb star) with the inner corners filled by semicircular lobes
// — 16 points/lobes, ~46 m across. Setbacks at levels 60, 72, 82, 85 and 88, then a stack of drums, the pinnacle
// with its ball and ring, and the spire. Stainless steel sun-shade ribbons and glass. A 44-storey circular "bustle"
// annex leans against each tower. Double-deck skybridge at levels 41–42 (170 m), 58.4 m long, propped by a two-hinged
// inverted-V of legs from level 29. Around: Suria KLCC mall, KLCC Park with Lake Symphony, Menara KL on Bukit Nanas,
// Merdeka 118 and Exchange 106 on the skyline.
// Authoring frame: east = +x, north = +z. Tower 1 west, Tower 2 east.
import * as THREE from 'three';
import { Builder, loft, prism, lathe, beamMatrix, unitCyl, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { rng } from '../lib/noise.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const TX = 52; // tower centres at x = ±52 (58.4 m bridge between the facades)
const LAKE = [[-120, -170], [-40, -150], [60, -175], [150, -165], [215, -205], [210, -265], [120, -300], [10, -285], [-80, -300], [-150, -260], [-165, -205]];
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

// 16-lobed star plan, point radius R, sampled by ray casting so lofts line up point-to-point.
function starPlan(R, n = 192) {
  const a = R / Math.SQRT2, c = R * 0.628, rl = R * 0.286;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2;
    const sq = (th) => a / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
    let r = Math.max(sq(t), sq(t - Math.PI / 4));
    for (let k = 0; k < 8; k++) {
      const phi = (k + 0.5) * Math.PI / 4; const d = t - phi; const s = c * Math.sin(d);
      if (Math.abs(s) <= rl && Math.cos(d) > 0) r = Math.max(r, c * Math.cos(d) + Math.sqrt(rl * rl - s * s));
    }
    pts.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  return pts;
}
const tr = (poly, x, z, s = 1) => poly.map(([px, pz]) => [x + px * s, z + pz * s]);

function tower(b, { x, bustleDir }, mats) {
  const { skin, skinB, steel, spike, crown, lit } = mats;
  const plan = starPlan(23.1);
  // tiers: [y0, y1, scale]
  const tiers = [[0, 258, 1], [258, 310, 0.86], [310, 353, 0.73], [353, 366, 0.6], [366, 378, 0.5]];
  for (const [y0, y1, s] of tiers) {
    b.add(skin, loft([{ y: y0, poly: tr(plan, x, 0, s) }, { y: y1, poly: tr(plan, x, 0, s * (y0 === 0 ? 1 : 0.985)) }], { caps: 'top' }), { uv: 'box' });
    // setback parapet band + ring of pointed finials along the tier edge
    if (y0 > 0) {
      const prev = tiers.find(t => t[1] === y0)[2];
      b.add(steel, loft([{ y: y0 - 0.2, poly: tr(plan, x, 0, prev * 1.005) }, { y: y0 + 2.2, poly: tr(plan, x, 0, prev * 1.005) }], { caps: 'top' }), { uv: 'box' });
    }
    const top = y1, sc = s * (y0 === 0 ? 1 : 0.985);
    const pts = tr(plan, x, 0, sc).filter((_, i) => i % 6 === 0);
    const cg = new THREE.ConeGeometry(0.55, 5.5 * sc, 6).translate(0, 2.75 * sc, 0);
    for (const [px, pz] of pts) b.add(spike, cg.clone().translate(px, top + 2.2, pz), { uv: 'keep' });
    b.add(steel, loft([{ y: top, poly: tr(plan, x, 0, sc * 1.01) }, { y: top + 2.2, poly: tr(plan, x, 0, sc * 1.01) }], { caps: 'top' }), { uv: 'box' });
  }
  // vertical stainless mullion ribs at every star point & lobe crest (pick the extreme radii of the plan)
  const rib = (y0, y1, s) => { for (let i = 0; i < plan.length; i += 12) { const [px, pz] = plan[i]; const L = Math.hypot(px, pz); b.add(steel, unitCyl(6), { matrix: new THREE.Matrix4().compose(new THREE.Vector3(x + px * s * 1.004, y0, pz * s * 1.004), new THREE.Quaternion(), new THREE.Vector3(0.28, y1 - y0, 0.28)), uv: 'keep' }); } };
  for (const [y0, y1, s] of tiers) rib(y0 + 0.5, y1, s * (y0 === 0 ? 1 : 0.985));
  // crown: stack of drums with spike rings, pinnacle with ball & ring, spire
  const drums = [[380, 386, 9.5], [386, 391, 8], [391, 395.5, 6.4]];
  for (const [y0, y1, r] of drums) {
    // capped: the next drum and the pinnacle stand on this lid (an open rim left the pinnacle hovering inside it)
    b.add(crown, lathe([[r, y0], [r, y1 - 0.6], [r * 0.92, y1], [0, y1]], 48).translate(x, 0, 0), { uv: 'keep' });
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; b.add(spike, new THREE.ConeGeometry(0.35, 3.2, 6).translate(x + Math.cos(a) * r, y1 + 1.6, Math.sin(a) * r), { uv: 'keep' }); }
  }
  b.add(crown, lathe([[10.6, 378], [10.6, 380], [9.5, 380.4]], 48).translate(x, 0, 0), { uv: 'keep' });
  b.add(steel, lathe([[3.4, 395.5], [2.9, 404], [2.2, 418], [1.4, 428], [0.9, 434]], 24).translate(x, 0, 0), { uv: 'keep' });
  b.add(steel, new THREE.SphereGeometry(3.3, 24, 16).translate(x, 410, 0), { uv: 'keep' });
  b.add(steel, new THREE.TorusGeometry(4.6, 0.35, 8, 40).rotateX(Math.PI / 2).translate(x, 416, 0), { uv: 'keep' });
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; b.add(steel, unitCyl(6), { matrix: beamMatrix(new THREE.Vector3(x + Math.cos(a) * 4.6, 416, Math.sin(a) * 4.6), new THREE.Vector3(x + Math.cos(a) * 1.8, 422, Math.sin(a) * 1.8), 0.22), uv: 'keep' }); }
  b.add(steel, lathe([[0.9, 434], [0.55, 440], [0.25, 451.9], [0, 451.9]], 12).translate(x, 0, 0), { uv: 'keep' });
  b.add(lit, new THREE.SphereGeometry(0.6, 10, 8).translate(x, 452, 0), { uv: 'keep' });

  // bustle annex: 44-storey round tower nestled into the lobe facing bustleDir (±1 in z), dome-cone top
  const bz = bustleDir * 27.5, bx = x + bustleDir * -6;
  b.add(skinB, lathe([[11.8, 0], [11.8, 186], [11, 189]], 64).translate(bx, 0, bz), { uv: 'box' });
  b.add(steel, lathe([[12.1, 186], [12.1, 189], [10.5, 190], [7, 196], [3, 202], [0.6, 207], [0, 214]], 48).translate(bx, 0, bz), { uv: 'keep' });
  for (const yy of [60, 120, 150]) b.add(steel, lathe([[12.05, yy], [12.05, yy + 1.4]], 64).translate(bx, 0, bz), { uv: 'keep' });

  // entrance pavilion at the base on the north side (towards the mall)
  b.add(steel, prism(regPoly(8, 10, Math.PI / 8).map(([px, pz]) => [x + px, 26 + pz]), 0, 9));
  b.add(crown, lathe([[10.5, 9], [8, 12], [4, 15], [0, 17]], 8, Math.PI / 8).translate(x, 0, 26), { uv: 'keep' });
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const skin = floodlit(M.curtain({ glass: '#5e6c76', spandrel: '#b9bec2', frame: '#d6d9dc', floorH: 4, panelW: 1.5, spandrelFrac: 0.46, lit: 0.5, warm: true, seed: 1998, reflect: 0.8 }), 0xeef2ff, 1.9);
  const skinB = floodlit(M.curtain({ glass: '#5b6872', spandrel: '#b5babe', frame: '#d2d5d8', floorH: 4, panelW: 1.5, spandrelFrac: 0.46, lit: 0.5, warm: true, seed: 1999, reflect: 0.8 }), 0xeef2ff, 1.7);
  for (const m of [skin, skinB]) { m.emissiveMap = m.map; m.userData.night = 0.9; } // floodlit silver skin: glow follows the facade pattern
  const steel = floodlit(M.metal('#d4d8dc', { roughness: 0.22 }), 0xf0f4ff, 1.1);
  const spike = floodlit(M.metal('#dde1e5', { roughness: 0.2 }), 0xf6f8ff, 1.6);
  const crown = floodlit(M.metal('#c9ced3', { roughness: 0.28 }), 0xf0f4ff, 1.3);
  const lit = M.emissive(0xff3a2a, 4);
  const mats = { skin, skinB, steel, spike, crown, lit };
  tower(b, { x: -TX, bustleDir: -1 }, mats);
  tower(b, { x: TX, bustleDir: 1 }, mats);

  // ---------- skybridge (levels 41–42) and its inverted-V legs from level 29 ----------
  const bw = 2 * TX - 2 * 22.4;
  const bglass = floodlit(M.curtain({ glass: '#66808f', spandrel: '#b9bfc4', frame: '#d8dcdf', floorH: 4.5, panelW: 1.2, spandrelFrac: 0.35, lit: 0.6, seed: 4142 }), 0xe8ecff, 0.8);
  b.box(bglass, bw + 4, 9.6, 5.6, 0, 170, 0);
  b.box(steel, bw + 4, 0.8, 6.4, 0, 169.4, 0); b.box(steel, bw + 4, 0.8, 6.4, 0, 179.6, 0); b.box(steel, bw + 4, 0.3, 6.0, 0, 174.6, 0);
  for (let i = 0; i <= 12; i++) b.box(steel, 0.25, 9.6, 5.8, -bw / 2 - 2 + i * (bw + 4) / 12, 170, 0);
  for (const s of [-1, 1]) for (const zz of [-2.4, 2.4]) {
    const a = new THREE.Vector3(s * (TX - 21.5), 124, zz * 1.6), c = new THREE.Vector3(0, 168.6, zz);
    b.add(steel, unitCyl(10), { matrix: beamMatrix(a, c, 1.5), uv: 'keep' });
    b.add(steel, new THREE.SphereGeometry(1.3, 12, 8).translate(a.x, a.y, a.z), { uv: 'keep' });
  }
  b.add(steel, new THREE.SphereGeometry(1.4, 12, 8).translate(0, 168.4, 0), { uv: 'keep' });
  b.box(steel, 3, 1.4, 7, 0, 167.6, 0);

  // ---------- podium: Suria KLCC crescent mall to the north, concourse between the towers ----------
  const stoneM = M.stone({ color: '#c7beb0', bw: 1.6, bh: 0.8, cols: 3, mortar: 0.006, weather: 0.25, seed: 1801 });
  const mallM = M.windows({ wall: '#cfc7b8', glass: '#2d3a44', floorH: 6, bayW: 6, winW: 4.6, winH: 3.8, seed: 1802 });
  const pave = M.ground('paving'); const lawn = M.ground('lawn');
  const crescent = []; for (let i = 0; i <= 40; i++) { const t = Math.PI * (0.06 + 0.88 * i / 40); crescent.push([Math.cos(t) * 230, 330 - Math.sin(t) * 250]); }
  for (let i = 40; i >= 0; i--) { const t = Math.PI * (0.06 + 0.88 * i / 40); crescent.push([Math.cos(t) * 140, 330 - Math.sin(t) * 165]); }
  b.add(mallM, prism(crescent.slice().reverse(), 0, 36), { uv: 'box' });
  b.add(M.concrete('#bdb8ae'), prism(crescent.slice().reverse().map(([px, pz]) => [px, pz]), 36, 37.5, 'top'));
  for (let i = 0; i < 10; i++) { const t = Math.PI * (0.12 + 0.76 * i / 9); const cx = Math.cos(t) * 185, cz = 330 - Math.sin(t) * 207; b.add(M.glass(0x9fc0cf, { opacity: 0.6 }), new THREE.SphereGeometry(13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx, 37.5, cz)); }
  // concourse podium wrapping the tower bases
  b.add(stoneM, prism(rect(-95, 95, -40, 70), 0, 6), { uv: 'box' });
  b.add(pave, prism(rect(-95, 95, -40, 70), 6, 6.3, 'top'));
  b.add(M.glass(0x8eb0c0, { opacity: 0.7 }), prism(rect(-28, 28, 10, 60), 6.3, 14), {});
  // esplanade stepping down to Lake Symphony
  for (let i = 0; i < 5; i++) b.add(stoneM, prism(rect(-110 + i * 3, 110 - i * 3, -40 - (i + 1) * 4, -40 - i * 4), 0, 6 - i * 1.2), { uv: 'box' });
  b.add(pave, prism(rect(-220, 230, -150, -60), 0, 0.15, 'top'));
  // fountain jets in the lake
  const jet = M.plain(0xf4f8fb, { opacity: 0.72, roughness: 0.2 });
  for (let i = 0; i < 9; i++) b.add(jet, new THREE.ConeGeometry(1.2, 10 + (i % 3) * 6, 8).translate(-40 + i * 12, 5 + (i % 3) * 3 - 1.2, -225));
  b.finish({ group: g });

  // ---------- skyline: Menara KL on Bukit Nanas, Merdeka 118, Exchange 106 ----------
  const s = new Builder();
  const hill = (x, z) => Math.max(0, 75 * Math.exp(-(((x + 870) / 230) ** 2 + ((z + 570) / 180) ** 2)));
  const hillG = new THREE.PlaneGeometry(900, 800, 60, 60).rotateX(-Math.PI / 2).translate(-870, 0, -570);
  { const p = hillG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)) - 0.5); hillG.computeVertexNormals(); }
  s.add(M.ground('forest'), hillG, { uv: 'keep' });
  { const kx = -870, kz = -570, ky = hill(kx, kz) - 1; const conc = floodlit(M.concrete('#d6d2ca'), 0xdfe6ff, 0.7);
    s.add(conc, lathe([[8, ky], [5.5, ky + 20], [5, ky + 230], [5.2, ky + 240]], 24).translate(kx, 0, kz), { uv: 'keep' });
    s.add(M.glass(0x4a6a7c), lathe([[5.2, ky + 240], [17, ky + 252], [20, ky + 262], [20, ky + 274], [16, ky + 286], [9, ky + 292]], 32).translate(kx, 0, kz), { uv: 'keep' });
    s.add(conc, lathe([[9, ky + 292], [10, ky + 296], [4, ky + 300], [2.4, ky + 306]], 24).translate(kx, 0, kz), { uv: 'keep' });
    s.add(M.metal('#c8ccd0'), lathe([[1.6, ky + 306], [0.8, ky + 325], [0.2, ky + 338], [0, ky + 338]], 8).translate(kx, 0, kz), { uv: 'keep' });
    s.add(lit, new THREE.SphereGeometry(0.8, 8, 6).translate(kx, ky + 338, kz), { uv: 'keep' }); }
  { // Merdeka 118: faceted glass tower narrowing into a spire (678.9 m)
    const mx = -1290, mz = -1790; const mg = M.curtain({ glass: '#5d7a8e', spandrel: '#4c5d68', frame: '#aeb8bf', floorH: 4, panelW: 1.5, seed: 118 });
    const ring = (r, y) => ({ y, poly: regPoly(4, r, Math.PI / 4).flatMap(([px, pz], i, arr) => { const [qx, qz] = arr[(i + 1) % 4]; return [[mx + px, mz + pz], [mx + px * 0.55 + qx * 0.45 - pz * 0.08, mz + pz * 0.55 + qz * 0.45 + px * 0.08]]; }) });
    s.add(mg, loft([ring(36, 0), ring(35, 200), ring(30, 360), ring(22, 470), ring(12, 530)], { caps: 'top' }), { uv: 'box' });
    s.add(M.metal('#b9c2c8'), loft([{ y: 530, poly: regPoly(8, 9).map(([px, pz]) => [mx + px, mz + pz]) }, { y: 678.9, poly: regPoly(8, 0.3).map(([px, pz]) => [mx + px, mz + pz]) }], { caps: 'both' }), { uv: 'box' }); }
  { // Exchange 106 (453.6 m): tapering glass box with the TRX crown
    const ex = 890, ez = -1720; const eg = M.curtain({ glass: '#7891a2', spandrel: '#66808f', frame: '#c6ccd0', floorH: 4.2, panelW: 1.6, seed: 106 });
    s.add(eg, loft([{ y: 0, poly: regPoly(4, 46, Math.PI / 4).map(([px, pz]) => [ex + px, ez + pz]) }, { y: 380, poly: regPoly(4, 38, Math.PI / 4).map(([px, pz]) => [ex + px, ez + pz]) }, { y: 445, poly: regPoly(4, 22, Math.PI / 4).map(([px, pz]) => [ex + px, ez + pz]) }], { caps: 'top' }), { uv: 'box' }); }
  s.finish({ group: g });

  // ---------- land with Lake Symphony, KLCC Park, city ----------
  const land = new THREE.Shape([[-9000, -9000], [9000, -9000], [9000, 9000], [-9000, 9000]].map(([x, z]) => new THREE.Vector2(x, -z)));
  land.holes.push(new THREE.Path(LAKE.map(([x, z]) => new THREE.Vector2(x, -z))));
  const lg = new THREE.ShapeGeometry(land); lg.rotateX(-Math.PI / 2); const uv = lg.attributes.uv, pa = lg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i), -pa.getZ(i));
  const lm = new THREE.Mesh(lg, M.ground('grass', { c0: '#5f7f3e' })); lm.receiveShadow = true; g.add(lm);
  const edge = new Builder(); edge.add(M.concrete('#b9b3a8'), prism(LAKE.slice().reverse(), -1.6, 0.3, 'none')); edge.finish({ group: g });
  const park = (x, z) => x > -330 && x < 360 && z > -560 && z < -40;
  const site = (x, z) => (x > -250 && x < 250 && z > -60 && z < 360) || park(x, z);
  const view = (x, z) => { const a = Math.atan2(x, z) * 180 / Math.PI, d = Math.hypot(x, z); return Math.abs(((a - 152 + 540) % 360) - 180) < 32 && d < 1250; };
  g.add(city({ rInner: 280, rOuter: 3400, block: 72, street: 24, seed: 1957, hMin: 18, hMax: 105, tallChance: 0.12, tallMax: 230, density: 0.78, groundKind: 'asphalt',
    exclude: (x, z) => site(x, z) || view(x, z) || Math.hypot(x + 870, z + 570) < 300 || Math.hypot(x + 1290, z + 1790) < 90 || Math.hypot(x - 890, z + 1720) < 90,
    groundMask: (x, z) => !site(x, z) && Math.hypot(x + 870, z + 570) > 290 }));
  g.add(city({ rInner: 400, rOuter: 1300, block: 60, street: 22, seed: 1960, hMin: 8, hMax: 28, tallChance: 0.05, tallMax: 50, density: 0.8, groundKind: 'asphalt',
    exclude: (x, z) => !view(x, z) || site(x, z), groundMask: (x, z) => view(x, z) && !site(x, z) }));
  const wet = (x, z) => inPoly(LAKE, x, z);
  const pk = scatter(1400, { r0: 40, r1: 560, seed: 1958, test: (x, z) => park(x, z) && !wet(x, z) && !wet(x, z + 12) && !wet(x, z - 12) && !(z > -150 && z < -40 && Math.abs(x) < 230) });
  g.add(trees(pk.filter((_, i) => i % 5 === 0), { kind: 'palm', scale: 1.5, seed: 12 }));
  g.add(trees(pk.filter((_, i) => i % 5 !== 0), { kind: 'broadleaf', scale: 2.3, seed: 13, color: 0x3a6a2a }));
  const hillT = scatter(700, { r0: 0, r1: 300, cx: -870, cz: -570, seed: 1959, test: (x, z) => Math.hypot(x + 870, z + 570) > 30, heightAt: (x, z) => hill(x, z) - 1.5 });
  g.add(trees(hillT, { kind: 'broadleaf', scale: 2.4, seed: 14, color: 0x2f5a24 }));
  g.add(trees([...rowPoints(-260, 60, 260, 60, 22), ...rowPoints(-260, -55, 260, -55, 22)].filter(([x]) => Math.abs(x) > 100), { kind: 'palm', scale: 1.4, seed: 15 }));

  return {
    group: g, ground: null,
    water: { size: 400, sizeZ: 160, x: 25, z: -230, y: -0.6, color: 0x2e5a5e, distortion: 0.6, wave: 0.4 },
    camera: { dist: 780, el: 8, az: 152, target: [0, 215, 0], min: 30, max: 12000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-90, 0, -50), new THREE.Vector3(90, 452, 50)), shadowRadius: 560, shadowCenter: new THREE.Vector3(0, 0, 40), fogDensity: 1 / 6500, personAt: [0, 6.3, -30],
  };
}
