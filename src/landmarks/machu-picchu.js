// Machu Picchu (c. 1450, Inca), Cusco Region, Peru. The citadel sits on the saddle of a ridge at 2,430 m between
// Machu Picchu mountain (3,082 m, south) and the sugar-loaf Huayna Picchu (2,720 m, north-north-west); the Urubamba
// River wraps around three sides 450 m below. Main plaza y = 0 (2,430 m); river ~ -462 m. North = +z.
// Modelled: agricultural terraces stepping down the south-east slope, the Guardhouse, Hanan (upper) sector with the
// Temple of the Sun (Torreón), the Sacred Plaza with the Main Temple and the Temple of the Three Windows, the
// Intihuatana pyramid, the long central plaza, Hurin (lower) residential compounds (kanchas) with gabled granite
// houses, a few re-thatched roofs, the Sacred Rock, terrace walls, Putucusi across the gorge, cloud forest and mist.
import * as THREE from 'three';
import { Builder, prism, lathe } from '../lib/geo.js';
import { triPrism } from '../lib/jp.js';
import * as M from '../lib/mat.js';
import { trees, scatter, radialTerrain, radialSurface } from '../lib/env.js';
import { fbm2, ridged2, rng } from '../lib/noise.js';
import { loadDEM, blendCore } from '../lib/dem.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const curve = (pts, z) => {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [z0, v0] = pts[i - 1], [z1, v1] = pts[i]; const t = (z - z0) / (z1 - z0); return v0 + (v1 - v0) * (1 - Math.cos(t * Math.PI)) / 2; }
  return pts[pts.length - 1][1];
};
const HR = [[-2600, 760], [-1500, 650], [-1000, 380], [-600, 150], [-330, 60], [-260, 51], [-200, 32], [-150, 12], [-115, 2], [0, -4], [120, -4], [200, -14], [262, -44], [320, -12], [400, 150], [470, 282], [520, 290], [580, 205], [700, -60], [850, -380], [1000, -480]];
const HW = [[-2600, 40], [-1500, 30], [-900, 25], [-420, 25], [-330, 12], [-120, 12], [-100, 70], [190, 62], [250, 16], [400, 30], [500, 26], [580, 30], [800, 40]];
const HK = [[-2600, 1.4], [-420, 1.5], [-330, 0.8], [-120, 0.8], [-90, 1.55], [350, 1.6], [420, 2.05], [600, 1.95], [760, 1.6]];
const RIVER = [[380, -2600], [400, -1500], [420, -600], [430, 0], [450, 500], [390, 880], [160, 1110], [-200, 1110], [-460, 860], [-500, 420], [-520, -250], [-720, -1200], [-950, -2600]];
const distRiver = (x, z) => { let d = 1e9; for (let i = 1; i < RIVER.length; i++) { const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i]; const vx = bx - ax, vz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t)); } return d; };
const rx = z => z > 200 ? -(z - 200) * 0.25 : (z < -400 ? (-400 - z) * 0.12 : 0);
const hA = z => curve([[-330, 58], [-262, 51], [-200, 31], [-150, 11], [-115, 1]], z); // agricultural crest
const AGRI = { z0: -312, z1: -116, xE: 78, xW: -70 };
const agri = (x, z) => hA(z) - (x > 0 ? 0.72 * x : x < -10 ? 0.85 * (-10 - x) : 0);
function natural(x, z) {
  const d = Math.abs(x - rx(z)), t = d - curve(HW, z), k = curve(HK, z);
  let y = curve(HR, z) - (t > 0 ? k * Math.pow(t, 1.12) : 0) + 9 * fbm2(x / 60, z / 60, 4) * Math.min(1, Math.max(0, t) / 60);
  y += 22 * ss(360, 440, z) * (1 - ss(620, 720, z)) * (ridged2(x / 70, z / 70, 4) - 0.35) * Math.min(1, Math.max(0, t + 20) / 40);
  const r = Math.hypot(x, z + 300), rm = ss(200, 640, distRiver(x, z));
  const mount = -470 + (1650 * ss(650, 2800, r) * (0.45 + 0.65 * ridged2(x / 1400 + 3, z / 1400, 5)) + 70 * ss(600, 1500, r) * (ridged2(x / 260, z / 260, 4) - 0.4)) * rm;
  const putu = -470 + 640 * Math.pow(Math.max(0, 1 - Math.hypot(x - 900, z - 230) / 420), 1.05) * rm;
  y = Math.max(y, mount, putu, -470 + 6 * fbm2(x / 200, z / 200, 2));
  const dr = distRiver(x, z); if (dr < 30) y = Math.min(y, -470 - 14 * (1 - dr / 30));
  return y;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const granite = M.stone({ color: '#8d897f', bw: 0.75, bh: 0.42, cols: 5, mortar: 0.03, weather: 0.8, seed: 1450 });
  const ashlar = M.stone({ color: '#a39e92', bw: 1.1, bh: 0.5, cols: 4, mortar: 0.008, weather: 0.5, seed: 1451 });
  const wallG = M.stone({ color: '#7e7a70', bw: 0.6, bh: 0.38, cols: 6, mortar: 0.035, weather: 0.9, seed: 1452 });
  const lawn = M.ground('lawn'); lawn.color.set(0xb8c4a4);
  const thatch = M.ground('dirt', { c0: '#7a5c30', c1: '#a2834c', c2: '#5d4322' });
  const dark = M.plain(0x14120f, { roughness: 1 });
  const platforms = [];
  // platform = terrace block with stone retaining walls and a lawn top
  const plat = (x0, x1, z0, z1, top, depth = 30, mat = wallG, grass = true) => {
    platforms.push([x0, x1, z0, z1, top]);
    b.add(mat, prism(rect(x0, x1, z0, z1), top - depth, top - (grass ? 0.05 : 0), grass ? 'none' : 'both'));
    if (grass) b.add(lawn, prism(rect(x0, x1, z0, z1), top - 0.05, top, 'top'));
  };
  const pbox = (mat, cx, cy, cz, ry, w, h, d, lx, ly, lz, rxx = 0) => {
    const q = new THREE.BoxGeometry(w, h, d); if (rxx) q.rotateX(rxx); q.translate(lx, ly + (rxx ? 0 : h / 2), lz); q.rotateY(ry); q.translate(cx, cy, cz); b.add(mat, q);
  };
  // gabled Inca house; L along local x, W along local z
  const house = (cx, cz, y, ry, L, W, roof, R) => {
    const H = 3.1 + R() * 0.4, t = 0.65, gh = W * 0.62;
    pbox(granite, cx, y, cz, ry, L, H, t, 0, 0, W / 2 - t / 2); pbox(granite, cx, y, cz, ry, L, H, t, 0, 0, -W / 2 + t / 2);
    for (const s of [-1, 1]) {
      pbox(granite, cx, y, cz, ry, t, H, W - 2 * t, s * (L / 2 - t / 2), 0, 0);
      const gg = triPrism(W, gh, t); gg.rotateY(Math.PI / 2); gg.translate(s * (L / 2 - t / 2), H, 0); gg.rotateY(ry); gg.translate(cx, y, cz); b.add(granite, gg);
      for (const p of [-0.25, 0.25]) pbox(dark, cx, y, cz, ry, 0.45, 0.6, t + 0.04, p * L, 1.6, s * (W / 2 - t / 2)); // niches / windows
    }
    pbox(dark, cx, y, cz, ry, 1.05, 2.0, t + 0.06, 0, 0, W / 2 - t / 2);
    if (roof) {
      const pitch = Math.atan2(gh, W / 2), sl = Math.hypot(gh, W / 2) + 0.9;
      for (const s of [-1, 1]) pbox(thatch, cx, y + H + gh / 2 - 0.15, cz, ry, L + 1.4, 0.45, sl, 0, 0, s * (W / 4 + 0.2), s * pitch);
    }
  };
  const kancha = (cx, cz, y, R, roofP = 0.12) => {
    const S = 16;
    if (R() > 0.12) house(cx, cz + S / 2 - 2.6, y, 0, 10, 5.2, R() < roofP, R);
    if (R() > 0.12) house(cx, cz - S / 2 + 2.6, y, Math.PI, 10, 5.2, R() < roofP, R);
    if (R() > 0.35) house(cx + S / 2 - 2.6, cz, y, Math.PI / 2, 7, 5, R() < roofP, R);
    if (R() > 0.35) house(cx - S / 2 + 2.6, cz, y, -Math.PI / 2, 7, 5, R() < roofP, R);
  };
  const fill = (x0, x1, z0, z1, y, seed, skip = () => false) => {
    const R = rng(seed);
    for (let z = z0 + 9; z <= z1 - 9; z += 18) for (let x = x0 + 9; x <= x1 - 9; x += 18) {
      if (skip(x, z) || R() < 0.05) continue; kancha(x, z, y, R);
    }
  };
  const stairs = (x, z, y0, y1, dir, w = 2.2) => { // dir: 'x+','x-','z+','z-' (descending direction)
    const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.25)), r = (y1 - y0) / n, run = 0.32;
    for (let i = 0; i < n; i++) {
      const yy = y1 - (i + 1) * r, o = (i + 0.5) * run;
      if (dir[0] === 'x') b.box(granite, run, (yy - (y0 - 2)) + r, w, x + (dir[1] === '+' ? o : -o), y0 - 2, z);
      else b.box(granite, w, (yy - (y0 - 2)) + r, run, x, y0 - 2, z + (dir[1] === '+' ? o : -o));
    }
  };

  // ---------- city platforms ----------
  plat(-84, -28, -118, -30, 3);   // W1: Temple of the Sun, royal residence
  plat(-84, -28, -30, 45, 5);     // W2: quarry & houses
  plat(-92, -28, 45, 142, 6);     // W3: Sacred Plaza, Intihuatana
  plat(-28, 30, -118, -60, -1);   // south plaza edge
  plat(-28, 22, -60, 20, -4);     // main plaza (upper)
  plat(-28, 22, 20, 112, -6);     // main plaza (lower)
  plat(-50, 40, 112, 192, -7);    // Sacred Rock terrace
  plat(22, 56, -118, 150, -6);    // E1
  plat(56, 86, -112, 140, -13);   // E2
  plat(86, 101, -80, 112, -20);   // E3
  for (const [x0, x1, top] of [[-101, -84, -2], [-112, -101, -9], [-121, -112, -16]]) plat(x0, x1, -112, 140, top);
  for (const [z0, z1, top] of [[192, 205, -12], [205, 216, -18]]) plat(-46, 34, z0, z1, top);
  for (const [x0, x1, top] of [[101, 110, -27], [110, 118, -34]]) plat(x0, x1, -70, 100, top);
  // compounds
  fill(-84, -28, -118, -30, 3, 7, (x, z) => Math.hypot(x + 46, z + 72) < 18);
  fill(-84, -28, -30, 45, 5, 8, (x, z) => x < -60 && z > 0);
  fill(22, 56, -118, 150, -6, 9); fill(56, 86, -112, 140, -13, 10);
  fill(-28, 22, -118, -60, -1, 11, (x, z) => x > 0);
  fill(-92, -28, 45, 142, 6, 12, (x, z) => x > -72 || z > 100); fill(-50, 40, 112, 192, -7, 13, (x, z) => Math.abs(x + 4) < 16 && z > 160); fill(86, 101, -80, 112, -20, 14);
  // ---------- Temple of the Sun (Torreón) on its granite outcrop ----------
  const TX = -46, TZ = -72, TY = 3;
  b.add(granite, prism([[TX - 9, TZ - 7], [TX + 6, TZ - 9], [TX + 9, TZ + 2], [TX + 2, TZ + 9], [TX - 8, TZ + 6]], TY - 4, TY + 2.2));
  b.add(dark, prism([[TX - 3, TZ - 2], [TX + 2, TZ - 3], [TX + 3, TZ + 1], [TX - 2, TZ + 3]], TY - 0.5, TY + 1.4)); // royal tomb cave
  b.add(ashlar, lathe([[5.0, 0], [6.0, 0], [6.0, 7], [5.0, 7], [5.0, 0]], 40, -0.6, 4.6).translate(TX, TY + 2.2, TZ), { uv: 'box' });
  b.box(ashlar, 12, 7, 1, TX - 1, TY + 2.2, TZ - 5.5); b.box(ashlar, 1, 7, 9, TX - 6.6, TY + 2.2, TZ - 1.5);
  b.box(dark, 0.9, 1.1, 1.2, TX + 5.7, TY + 6, TZ + 0.5);
  house(TX - 14, TZ - 6, TY, Math.PI / 2, 11, 6, true, rng(3)); // reconstructed thatched house beside the temple
  // ---------- Sacred Plaza: Main Temple, Temple of the Three Windows, Priest's House ----------
  const SY = 6;
  const ut = (x0, z0, w, d, h, open) => { // three-walled temple open to +x/-x/+z
    if (open !== 'x+') b.box(ashlar, 1.2, h, d, x0 + w / 2 - 0.6, SY, z0);
    if (open !== 'x-') b.box(ashlar, 1.2, h, d, x0 - w / 2 + 0.6, SY, z0);
    b.box(ashlar, w, h, 1.2, x0, SY, z0 + d / 2 - 0.6); b.box(ashlar, w, h, 1.2, x0, SY, z0 - d / 2 + 0.6);
    if (open !== 'z+' && open !== 'z-') b.box(ashlar, w, 1.2, d, x0, SY - 1.2, z0);
  };
  ut(-44, 82, 12, 9, 5.2, 'x+');
  b.box(granite, 3.5, 1.2, 2.2, -47, SY, 82); // altar stone
  // three windows facing the plaza (east)
  const wx = -31, wz = 102;
  for (const [z0, z1] of [[-5.5, -4.1], [-2.3, -0.7], [1.1, 2.5], [4.3, 5.5]]) b.box(ashlar, 1.3, 4.6, z1 - z0, wx, SY, wz + (z0 + z1) / 2);
  b.box(ashlar, 1.3, 1.3, 11, wx, SY, wz); b.box(ashlar, 1.3, 1.0, 11, wx, SY + 3.6, wz);
  b.box(ashlar, 9, 4.6, 1.2, wx - 4, SY, wz - 5.5); b.box(ashlar, 9, 4.6, 1.2, wx - 4, SY, wz + 5.5);
  house(-58, 98, SY, Math.PI / 2, 9, 5.5, false, rng(4));
  // ---------- Intihuatana pyramid ----------
  const IX = -60, IZ = 122; let iy = SY;
  for (const s of [26, 21, 16.5, 12.5, 9]) { b.add(wallG, prism(rect(IX - s / 2, IX + s / 2, IZ - s / 2 + 2, IZ + s / 2 - 2), iy, iy + 3.3, 'none')); b.add(lawn, prism(rect(IX - s / 2, IX + s / 2, IZ - s / 2 + 2, IZ + s / 2 - 2), iy + 3.25, iy + 3.3, 'top')); iy += 3.3; }
  b.add(ashlar, prism([[IX - 2.2, IZ - 1.4], [IX + 2.1, IZ - 1.6], [IX + 2.4, IZ + 1.5], [IX - 2.0, IZ + 1.7]], iy, iy + 0.9));
  b.add(ashlar, prism([[IX - 0.5, IZ - 0.5], [IX + 0.5, IZ - 0.5], [IX + 0.45, IZ + 0.45], [IX - 0.45, IZ + 0.5]], iy + 0.9, iy + 2.7));
  stairs(IX + 13, IZ, SY, SY + 13, 'x+');
  // ---------- Sacred Rock ----------
  const sr = new THREE.Shape(); const srp = [[-7.5, 0], [-6.5, 2.2], [-4.5, 3.4], [-2, 3.0], [0, 4.2], [2.2, 3.3], [4.5, 3.6], [6.5, 2.0], [7.4, 0]];
  sr.moveTo(...srp[0]); for (const p of srp.slice(1)) sr.lineTo(...p);
  const srg = new THREE.ExtrudeGeometry(sr, { depth: 1.3, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 2 }); srg.translate(0, 0, -0.65); srg.rotateY(0.15); srg.translate(-4, -7, 176); b.add(granite, srg);
  // ---------- stairs between levels ----------
  stairs(-28, -50, -4, 3, 'x+'); stairs(-28, 30, -6, 5, 'x+'); stairs(22, 0, -6, -4, 'x+', 4); stairs(56, 20, -13, -6, 'x+'); stairs(56, -60, -13, -6, 'x+');
  stairs(0, -60, -4, -1, 'z+', 6);
  // ---------- agricultural terraces (contour strips) ----------
  const LV = []; for (let yk = 56; yk > -60; yk -= 2.6) LV.push(yk);
  const zs = []; for (let z = AGRI.z0; z <= AGRI.z1 + 0.1; z += 4) zs.push(z);
  for (const yk of LV) {
    for (const side of [1, -1]) {
      // x position where agri() == y on this side
      const xAt = (z, y) => side > 0 ? (hA(z) - y) / 0.72 : -10 - (hA(z) - y) / 0.85;
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const up = run.map(([z, a]) => [a, z]), lo = run.map(([z, , c]) => [c, z]).reverse();
          const poly = side > 0 ? up.concat(lo) : lo.reverse().concat(up.reverse());
          // ensure CCW (increasing angle) for prism caps
          let area = 0; for (let i = 0; i < poly.length; i++) { const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length]; area += x1 * z2 - x2 * z1; }
          const P = area > 0 ? poly : poly.slice().reverse();
          b.add(wallG, prism(P, yk - 14, yk - 0.05, 'none')); b.add(lawn, prism(P, yk - 0.05, yk, 'top'));
        }
        run = [];
      };
      for (const z of zs) {
        let a = xAt(z, yk), c = xAt(z, yk - 2.6);
        if (side > 0) { a = Math.max(a, 0); c = Math.min(c, AGRI.xE); } else { a = Math.min(a, -10); c = Math.max(c, AGRI.xW); }
        if ((side > 0 && c - a > 0.6) || (side < 0 && a - c > 0.6)) run.push([z, a, c]); else flush();
      }
      flush();
    }
  }
  // Guardhouse (Casa del Guardián) on the crest
  const GZ = -262, GY = hA(GZ);
  plat(-12, 2, GZ - 9, GZ + 9, GY + 0.3, 8);
  house(-5, GZ, GY + 0.3, Math.PI / 2, 8.5, 5.5, true, rng(5));
  // main gate & city wall
  b.box(ashlar, 3.2, 3.6, 1.0, -68, 3, -118.5); b.box(dark, 1.6, 2.8, 1.1, -68, 3, -118.5);
  // llamas grazing on the terraces
  const llama = (x, z, y, ry, col) => {
    const m = M.plain(col, { roughness: 0.95 });
    pbox(m, x, y, z, ry, 1.3, 0.55, 0.45, 0, 0.75, 0); pbox(m, x, y, z, ry, 0.22, 0.85, 0.22, 0.55, 1.05, 0); pbox(m, x, y, z, ry, 0.42, 0.22, 0.2, 0.7, 1.85, 0);
    for (const [a, c] of [[-0.5, -0.16], [-0.5, 0.16], [0.5, -0.16], [0.5, 0.16]]) pbox(m, x, y, z, ry, 0.12, 0.78, 0.12, a, 0, c);
  };
  const LR = rng(77);
  for (let i = 0; i < 16; i++) { const z = -240 + LR() * 110, x = 8 + LR() * 50, yk = LV.find(v => v <= agri(x, z) + 1e-6) ?? 0; llama(x, z, yk, LR() * 6, LR() < 0.6 ? 0xf2ede2 : 0x8a6540); }
  for (let i = 0; i < 6; i++) llama(-20 + LR() * 36, -10 + LR() * 100, i < 3 ? -4 : -6, LR() * 6, LR() < 0.5 ? 0xf2ede2 : 0x5a3f2a);


  // ---------- terrain ----------
  const inAgri = (x, z) => z > AGRI.z0 - 2 && z < AGRI.z1 + 2 && x < AGRI.xE + 2 && x > AGRI.xW - 2 && (x > -0.5 || x < -9.5);
  const heightAt = (x, z) => {
    let y = natural(x, z);
    if (z > AGRI.z0 - 30 && z < AGRI.z1 + 10) { const a = agri(x, z); const s = ss(AGRI.xE - 2, AGRI.xE + 40, x) + ss(-AGRI.xW - 2, -AGRI.xW + 40, -x); y = y * Math.min(1, s) + a * (1 - Math.min(1, s)); }
    // earth embankments hugging the terraces so their walls are not left hanging
    const cx = Math.min(Math.max(x, AGRI.xW), AGRI.xE), cz = Math.min(Math.max(z, AGRI.z0), AGRI.z1);
    y = Math.max(y, agri(cx, cz) - 3.4 - 0.95 * Math.hypot(x - cx, z - cz));
    for (const [x0, x1, z0, z1, top] of platforms) { const px = Math.min(Math.max(x, x0), x1), pz = Math.min(Math.max(z, z0), z1); y = Math.max(y, top - 3.2 - 0.95 * Math.hypot(x - px, z - pz)); }
    if (inAgri(x, z)) y = Math.min(y, agri(x, z) - 3.4);
    for (const [x0, x1, z0, z1, top] of platforms) if (x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2) y = Math.min(y, top - 3);
    return y;
  };
  // beyond the modelled gorge the ridges are the real ones (Terrarium DEM, plaza = 2,430 m); the real valley floor
  // below the river's level reads as the Urubamba under the water plane
  const dem = await loadDEM('machu-picchu');
  const landAt = dem ? blendCore(heightAt, (x, z) => Math.max(dem.height(x, z), 1966), { r0: 1150, r1: 2600, cz: -60, datum: 2430 }) : heightAt;
  // city wall south of the main gate: it runs down the slope into the dry moat, so build it as 3 m stepped
  // segments seated on the terrain (one 30 m box hovered up to 30 m over the falling ground)
  for (let z = -148; z < -118; z += 3) {
    let lo = Infinity, hi = -Infinity; for (const [dx, dz] of [[-1, 0], [1, 0], [-1, 3], [1, 3], [0, 1.5]]) { const y = landAt(-86 + dx, z + dz); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const top = Math.min(7.2, hi + 4.2), bot = lo - 0.8; if (top - bot > 0.5) b.box(granite, 2, top - bot, 3.05, -86, bot, z + 1.5);
  }
  b.finish({ group: g });
  const TERRAIN = { rMax: 16000, rings: 340, segs: 420, power: 2.45, center: [0, -60], heightFn: landAt };
  const land = radialTerrain({ ...TERRAIN, layers: { low: 'forest', mid: 'grass', rockSlope: 0.55, lowScale: 2, midScale: 1.5 } });
  land.material.color.set(0x8fa07c); g.add(land);
  const notSite = (x, z) => !(x > -125 && x < 122 && z > -320 && z < 220);
  const slopeTrees = scatter(6200, { r0: 110, r1: 1600, cx: 0, cz: 0, seed: 21, heightAt: landAt,
    test: (x, z) => { if (!notSite(x, z) || distRiver(x, z) < 34 || landAt(x, z) < -455) return false; const y = landAt(x, z), dx = landAt(x + 8, z) - y, dz = landAt(x, z + 8) - y; return Math.hypot(dx, dz) / 8 < 1.9; } });
  // Edge case: the terrain mesh is linear between samples ~8-15 m apart, so on convex DEM ridges it sits below
  // landAt(); seat each trunk on the drawn surface (and never above landAt) so no tree hovers.
  const surf = radialSurface(TERRAIN);
  for (const p of slopeTrees) p[1] = Math.min(p[1], surf(p[0], p[2])) - 0.4;
  g.add(trees(slopeTrees.slice(0, 4200), { kind: 'broadleaf', scale: 2.0, seed: 22, color: 0x3f6a2e }));
  g.add(trees(slopeTrees.slice(4200), { kind: 'broadleaf', scale: 2.6, seed: 23, color: 0x2f5426 }));
  return {
    group: g, ground: null,
    water: { size: 9000, y: -462, color: 0x5d5a42, distortion: 2.5 },
    camera: { dist: 560, el: 12, az: 196, target: [-25, 55, 110], min: 15, max: 12000, fov: 42 },
    focus: new THREE.Box3(new THREE.Vector3(-120, -20, -300), new THREE.Vector3(120, 290, 560)), shadowRadius: 480, fogDensity: 1 / 3600, nightBoost: 4, personAt: [-1, GY + 0.3, GZ + 8],
  };
}
