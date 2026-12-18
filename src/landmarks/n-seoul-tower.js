// N Seoul Tower (1971/75, renovated 2005), on the summit of Namsan, Seoul. 236.7 m tower on a ~243 m peak.
// Tapered white concrete shaft, the multi-ring observatory (T1 lobby ring, the big T2–T3 observation drum, the n.Grill
// restaurant ring, the cap), and the red-and-white lattice broadcast mast. At the foot: N Plaza, the love-lock
// terraces, the Joseon beacon mounds (Bongsudae), the octagonal pavilion and the Namsan cable car.
// Around: the forested Namsan ridge, downtown Seoul to the north, the Han River to the south, Bugaksan and Bukhansan,
// Gwanaksan, and Lotte World Tower on the Jamsil skyline.
// Authoring frame: east = +x, north = +z. City level y = 0 (≈ 35 m above sea level).
import * as THREE from 'three';
import { Builder, prism, lathe, beamMatrix, unitCyl, regPoly, loft } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2, rng } from '../lib/noise.js';
import { loadDEM, blendCore } from '../lib/dem.js';

const G = (x, z, cx, cz, sx, sz, h) => h * Math.exp(-(((x - cx) / sx) ** 2 + ((z - cz) / sz) ** 2));
const riverZ = (x) => -2100 + 380 * Math.sin(x / 2600 + 0.6) - 0.06 * x;
const RW = 520; // half width of the Han
function namsan(x, z) {
  let h = Math.max(G(x, z, 0, 0, 760, 430, 214), G(x, z, -850, -120, 620, 300, 150), G(x, z, 700, -80, 520, 300, 120));
  return h;
}
export function heightAt(x, z) {
  let h = namsan(x, z);
  h += G(x, z, 0, 3600, 900, 700, 300) + G(x, z, -900, 4200, 1200, 900, 220); // Bugaksan / Inwangsan
  h += Math.max(G(x, z, 1500, 13500, 4200, 3000, 780), G(x, z, -2500, 12500, 2500, 2200, 640)); // Bukhansan massif
  h += G(x, z, -1500, -9200, 2600, 1800, 600) + G(x, z, 6500, -10500, 2600, 1800, 420); // Gwanaksan, Cheonggyesan
  h += G(x, z, 12000, 2500, 2500, 2000, 300) + G(x, z, -9000, 3000, 3000, 2600, 280);
  if (h > 3) h += fbm2(x / 420, z / 420, 4) * Math.min(40, h * 0.12);
  const ds = Math.hypot(x / 1.6, z); if (ds < 90) { const t = Math.max(0, (ds - 70) / 20); h = 212 * (1 - t) + h * t; }
  const dr = Math.abs(z - riverZ(x));
  if (dr < RW + 60) h = Math.min(h, -8 + Math.max(0, dr - RW) * 0.12);
  return h;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const top = heightAt(0, 0);
  const conc = floodlit(M.concrete('#e4e2dd'), 0xbfd6ff, 1.2);
  const white = floodlit(M.concrete('#efeeea'), 0xd5e3ff, 1.1);
  const win = M.curtain({ glass: '#33424d', spandrel: '#3a434b', frame: '#8a9298', floorH: 4, panelW: 1.2, spandrelFrac: 0.12, lit: 0.8, warm: true, seed: 2367, reflect: 0.9 });
  const red = floodlit(M.paint('#c43a2e'), 0xff4030, 1.3), wht = floodlit(M.paint('#eeeeee'), 0xffffff, 1.0);
  const steel = M.metal('#9aa2a8', { roughness: 0.4 });
  const Y = (y) => top + y;
  const P = (pts, mat, seg = 64) => b.add(mat, lathe(pts.map(([r, y]) => [r, Y(y)]), seg), { uv: 'keep' });

  // ---------- tower ----------
  P([[7.2, -2], [6.6, 20], [5.6, 80], [5.0, 116]], conc);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.add(white, unitCyl(6), { matrix: beamMatrix(new THREE.Vector3(Math.cos(a) * 7.3, Y(0), Math.sin(a) * 7.3), new THREE.Vector3(Math.cos(a) * 5.15, Y(116), Math.sin(a) * 5.15), 0.6), uv: 'keep' }); }
  P([[5.0, 116], [8.5, 119], [10.2, 121]], white);
  P([[10.2, 121], [10.4, 125.5]], win);                       // T1 ring
  P([[10.4, 125.5], [11, 126.5], [12.8, 128.5], [13.6, 130]], white);
  P([[13.6, 130], [13.8, 136], [13.6, 141]], win);           // T2/T3 observatory
  P([[13.6, 141], [14.2, 142], [13, 143.5]], white);
  P([[13, 143.5], [12.6, 149]], win);                         // n.Grill
  P([[12.6, 149], [12.8, 150.5], [11, 152.5], [8, 154], [4.2, 155.5], [3.4, 157]], white);
  // broadcast mast: red / white banded tapering tube with a ring of antenna panels
  const bands = 9; for (let i = 0; i < bands; i++) { const y0 = 157 + i * (79.7 / bands), y1 = y0 + 79.7 / bands; const r0 = 3.2 - 2.6 * (i / bands), r1 = 3.2 - 2.6 * ((i + 1) / bands); P([[r0, y0], [r1, y1]], i % 2 ? wht : red, 20); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; b.add(steel, new THREE.BoxGeometry(0.4, 7, 1.4).rotateY(-a).translate(Math.cos(a) * 3.4, Y(172), Math.sin(a) * 3.4), { uv: 'keep' }); }
  b.add(M.emissive(0xff2a1a, 5), new THREE.SphereGeometry(0.45, 8, 6).translate(0, Y(236.9), 0), { uv: 'keep' });

  // ---------- N Plaza, terraces, love-lock fences ----------
  const plazaM = floodlit(M.windows({ wall: '#e7e3da', glass: '#2c3a44', floorH: 5, bayW: 4, winW: 3.2, winH: 3, seed: 2005 }), 0xffe8c0, 0.4);
  b.add(plazaM, lathe([[34, Y(-12)], [34, Y(0)]], 72, Math.PI * 0.15, Math.PI * 1.25), { uv: 'box' });
  b.add(M.concrete('#d3cfc6'), lathe([[34.5, Y(0)], [34.5, Y(0.8)], [8, Y(0.8)]], 72), { uv: 'keep' });
  b.add(M.ground('paving'), prism(regPoly(24, 62), Y(-2.5), Y(-0.6), 'top'));
  const lockM = M.plain(0xd24a6a, { roughness: 0.6 });
  for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; const r = 61; b.add(k % 3 ? M.metal('#7d858a') : lockM, new THREE.BoxGeometry(4.2, 1.2, 0.25).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * r, Y(-0.0), Math.sin(a) * r), { uv: 'keep' }); }
  // Bongsudae beacon mounds (five, in a row to the east)
  const stoneM = M.stone({ color: '#a9a294', bw: 0.6, bh: 0.35, cols: 4, mortar: 0.01, weather: 0.5, seed: 1394 });
  for (let i = 0; i < 5; i++) { const x = 70 + i * 6, z = -30; const y = heightAt(x, z); b.add(stoneM, lathe([[2.4, y - 1], [2.2, y + 1.8], [1.0, y + 3.2], [0.5, y + 3.6]], 16).translate(x, 0, z), { uv: 'keep' }); }
  // Palgakjeong octagonal pavilion
  { const x = -60, z = 52, y = heightAt(x, z); const wood = M.lacquer('#8a2e24'), roofM = M.roof('#4c4f52', { pitch: 0.3 });
    b.add(stoneM, prism(regPoly(8, 6.5, Math.PI / 8).map(([px, pz]) => [x + px, z + pz]), y - 1, y + 0.8));
    // columns (unitCyl is centred) stand on the platform (y+0.8) and rise into the roof's underside, ~5.5 m up at r 5.4
    for (const [px, pz] of regPoly(8, 5.4, Math.PI / 8)) b.add(wood, unitCyl(10), { matrix: new THREE.Matrix4().compose(new THREE.Vector3(x + px, y + 3.2, z + pz), new THREE.Quaternion(), new THREE.Vector3(0.35, 4.8, 0.35)), uv: 'keep' });
    b.add(roofM, lathe([[7.6, y + 4.1], [6.6, y + 4.9], [3, y + 6.6], [0.3, y + 7.4], [0, y + 7.6]], 8, Math.PI / 8).translate(x, 0, z), { uv: 'keep' }); }
  // Namsan cable car: top station, two cables down the northwest slope, one cabin
  { const a = new THREE.Vector3(-95, top - 8, 110), c = new THREE.Vector3(-560, heightAt(-560, 520) + 16, 520);
    b.add(white, prism([[-104, 100], [-84, 100], [-84, 122], [-104, 122]], top - 18, top - 4)); b.add(M.concrete('#d9d4ca'), prism([[-572, 510], [-548, 510], [-548, 532], [-572, 532]], heightAt(-560, 520) - 2, heightAt(-560, 520) + 18));
    for (const off of [-2.5, 2.5]) { const o = new THREE.Vector3(off * 0.67, 0, off * 0.74); const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const p = a.clone().lerp(c, t).add(o); p.y -= Math.sin(Math.PI * t) * 18; pts.push(p); } for (let i = 0; i < 24; i++) b.add(steel, unitCyl(4), { matrix: beamMatrix(pts[i], pts[i + 1], 0.12), uv: 'keep' }); }
    const cab = a.clone().lerp(c, 0.42); cab.y -= Math.sin(Math.PI * 0.42) * 18 + 4; b.add(M.paint('#e0b02c'), new THREE.BoxGeometry(4.2, 3, 3).translate(cab.x, cab.y, cab.z), { uv: 'keep' }); }
  // road up the mountain
  b.finish({ group: g });

  // ---------- Lotte World Tower on the Jamsil skyline (555 m) ----------
  { const s = new Builder(); const lx = 10100, lz = -4300; const lg = M.curtain({ glass: '#8a9ba5', spandrel: '#a7b2b8', frame: '#d7dcdf', floorH: 4, panelW: 1.5, seed: 555 });
    const ring = (y, r) => ({ y, poly: regPoly(4, r, Math.PI / 4).map(([px, pz]) => [lx + px * (1 - 0.18 * Math.abs(Math.sign(px * pz))), lz + pz]) });
    const rs = []; for (let i = 0; i <= 12; i++) { const t = i / 12; rs.push({ y: t * 555, poly: regPoly(24, 1, Math.PI / 4).map(([px, pz]) => { const sq = 1 / Math.max(Math.abs(px), Math.abs(pz)); const r = (34 * (1 - t) ** 0.9 + 3.5); const k = 0.55 + 0.45 * Math.pow(1 - t, 0.5); return [lx + px * r * (k * sq + (1 - k)), lz + pz * r * (k * sq + (1 - k))]; }) }); }
    void ring; s.add(lg, loft(rs, { caps: 'both' }), { uv: 'box' }); s.finish({ group: g }); }

  // ---------- terrain, Han River, city ----------
  // the city basin stays modelled; from ~4 km out the mountains are the real ones (Terrarium DEM). SRTM reads the
  // city's roofs as ground, so the lowland is pushed down 25 m and the modelled Han is carved through everything.
  const dem = await loadDEM('n-seoul-tower');
  const carve = (x, z, h) => { const dr = Math.abs(z - riverZ(x)); return dr < RW + 60 ? Math.min(h, -8 + Math.max(0, dr - RW) * 0.12) : h; };
  const landAt = dem ? ((blend) => (x, z) => carve(x, z, blend(x, z)))(blendCore(heightAt, (x, z) => Math.max(0, dem.height(x, z) - 25), { r0: 4200, r1: 7200, datum: 0 })) : heightAt;
  const land = radialTerrain({ rMax: 26000, rings: 320, segs: 420, power: 2.3, center: [0, 0], heightFn: landAt,
    layers: { low: 'asphalt', mid: 'rock', high: 'forest', snowLine: 9, snowBlend: 5, rockSlope: 0.8, lowScale: 1.5, midScale: 1.2 } });
  g.add(land);
  const wet = (x, z) => Math.abs(z - riverZ(x)) < RW + 40;
  const hill = (x, z) => landAt(x, z) > (Math.hypot(x, z) > 4200 ? 30 : 2.5) || namsan(x, z) > 1;
  const dt = (x, z) => z > 650 && z < 3000 && x > -2600 && x < 2600;
  const gn = (x, z) => z < -3400 && z > -7600 && x > -1200 && x < 9000;
  const ap = [M.windows({ wall: '#dcd8cf', glass: '#2c3741', floorH: 2.9, bayW: 3.2, winW: 2.4, winH: 1.6, seed: 2101 }), M.windows({ wall: '#cfd2d3', glass: '#28333c', floorH: 2.9, bayW: 3.6, winW: 2.6, winH: 1.6, seed: 2102 })];
  g.add(city({ rInner: 650, rOuter: 3400, block: 70, street: 24, seed: 2103, hMin: 30, hMax: 95, tallChance: 0.12, tallMax: 150, density: 0.9, groundKind: 'asphalt',
    exclude: (x, z) => !dt(x, z) || hill(x, z), groundMask: () => false, heightAt: landAt }));
  g.add(city({ rInner: 3000, rOuter: 9500, block: 90, street: 30, seed: 2104, hMin: 50, hMax: 160, tallChance: 0.2, tallMax: 260, density: 0.85, groundKind: 'asphalt',
    exclude: (x, z) => !gn(x, z) || hill(x, z) || wet(x, z) || Math.hypot(x - 10100, z + 4300) < 120, groundMask: () => false, heightAt: landAt }));
  g.add(city({ rInner: 520, rOuter: 7000, block: 76, street: 26, seed: 2105, hMin: 18, hMax: 75, tallChance: 0.08, tallMax: 130, density: 0.82, groundKind: 'asphalt',
    styles: [M.curtain({ glass: '#5f7a88', spandrel: '#3c4a52', frame: '#b8bcbf', floorH: 3.8, panelW: 1.5, seed: 2106 }), M.curtain({ glass: '#4b6170', spandrel: '#2a3338', frame: '#5a5f63', floorH: 3.6, panelW: 2, seed: 2107 }), ...ap, ap[0], ap[1]],
    exclude: (x, z) => dt(x, z) || gn(x, z) || hill(x, z) || wet(x, z) || Math.abs(z - riverZ(x)) < RW + 110, groundMask: () => false, heightAt: landAt }));
  // forest on Namsan and the mountains
  const R = rng(2107);
  const forest = []; for (let i = 0; i < 26000; i++) { const x = (R() - 0.5) * 3600, z = (R() - 0.5) * 2000; const h = namsan(x, z); if (h < 6 || Math.hypot(x / 1.6, z) < 75 || (Math.hypot(x + 300, z - 300) < 290 && Math.abs(Math.atan2(z - 310, x + 330)) < 0)) continue; forest.push([x, heightAt(x, z) - 0.6, z]); }
  g.add(trees(forest.filter((_, i) => i % 3 === 0), { kind: 'conifer', scale: 2.3, seed: 31, color: 0x2e4f2a }));
  g.add(trees(forest.filter((_, i) => i % 3 !== 0), { kind: 'broadleaf', scale: 2.6, seed: 32, color: 0x456a2e }));

  return {
    group: g, ground: null,
    water: { size: 60000, y: -3, color: 0x2c5260, distortion: 0.8, wave: 0.4 },
    camera: { dist: 3600, el: 3.2, az: 202, target: [0, top + 20, 0], min: 30, max: 22000, fov: 16 },
    focus: new THREE.Box3(new THREE.Vector3(-40, top - 15, -40), new THREE.Vector3(40, top + 237, 40)), shadowRadius: 700, fogDensity: 1 / 9000, personAt: [0, top - 0.6, -50],
  };
}
