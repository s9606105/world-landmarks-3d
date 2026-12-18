// Wat Arun (Temple of Dawn), Thonburi bank of the Chao Phraya, Bangkok (central prang raised in the early 19th c.).
// Khmer-style central prang ~70 m on three steep redented terraces with very steep stairs on the four axes; the
// prang body has a frieze of demon/monkey caryatids, niches with Indra on the three-headed elephant Erawan, a
// corn-cob tower of stacked redented tiers and a trident finial. Every surface is studded with broken Chinese
// porcelain. Four satellite prangs at the corners of the lower platform, four mondops on the axes. The temple faces
// EAST across the river to Wat Pho and the Grand Palace. North = +z, east = +x.
import * as THREE from 'three';
import { Builder, prism, loft, lathe, notchedSquare } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, scatter, city } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { rng } from '../lib/noise.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const red = (w) => notchedSquare(2 * w, 0.22 * w, 0.14 * w);           // redented plan of half-width w
const tr = (poly, cx, cz) => poly.map(([x, z]) => [x + cx, z + cz]);
const XW = (z) => 92 + 22 * Math.sin(z / 650 + 0.4);                  // west (Thonburi) bank
const XE = (z) => XW(z) + 238 + 14 * Math.sin(z / 400);                // east (Rattanakosin) bank
const DIRS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

function porcelain(seed, base = '#c4bba8', scale = 2.2) {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
  const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) { const v = 150 + r() * 70 | 0; c.fillStyle = `rgba(${v},${v - 6},${v - 18},0.35)`; c.fillRect(r() * N, r() * N, 2 + r() * 3, 2 + r() * 3); }
  const cols = ['#3d6fb0', '#c95a6a', '#e0b545', '#4f9a6c', '#f1ece2', '#8a5ab0', '#d77b3a', '#2f8fa5'];
  for (let i = 0; i < 1900; i++) {
    const x = r() * N, y = r() * N, rr = 3 + r() * 6; const col = cols[r() * cols.length | 0];
    for (let p = 0; p < 6; p++) { const a = p / 6 * Math.PI * 2; c.fillStyle = col; c.beginPath(); c.arc(x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr * 0.6, rr * 0.42, 0, 7); c.fill(); }
    c.fillStyle = '#f4e9c8'; c.beginPath(); c.arc(x, y, rr * 0.3, 0, 7); c.fill();
  }
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(60,55,48,0.10)'; c.fillRect(0, r() * N, N, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / scale, 1 / scale); t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.9 });
  m.emissive = new THREE.Color('#ffd49a'); m.emissiveMap = t; m.emissiveIntensity = 0; m.userData.night = 0.75;
  return m;
}

// One prang: H = height from its base y0 to the tip. Profile in units of a 49-unit tall prang (central one).
function prang(b, P, cx, cz, y0, H) {
  const s = H / 49, R = (rings) => rings.map(([y, w]) => ({ y: y0 + y * s, poly: tr(red(w * s), cx, cz) }));
  b.add(P.mos, loft(R([[0, 10], [3.6, 10], [3.6, 10.6], [4.4, 10.6], [4.4, 9.5]]), { caps: 'none' }));
  b.add(P.frieze, loft(R([[4.4, 9.5], [8.4, 9.5]]), { caps: 'none' }));                 // caryatid band
  b.add(P.mos, loft(R([[8.4, 9.5], [8.4, 10.1], [9.2, 10.1], [9.2, 8.7], [19.6, 8.5], [19.6, 9.3], [20.6, 9.3], [20.6, 8.3]]), { caps: 'none' }));
  // caryatid figures (dark guardian demons) around the band
  for (const a of DIRS) for (let k = -3; k <= 3; k++) {
    const g = new THREE.BoxGeometry(0.9 * s, 3.4 * s, 0.6 * s).translate(k * 2.4 * s, y0 + 6.4 * s, 9.6 * s).rotateY(a).translate(cx, 0, cz); b.add(P.fig, g);
  }
  // Indra-on-Erawan niches
  for (const a of DIRS) {
    b.add(P.dark, new THREE.BoxGeometry(5 * s, 6.4 * s, 0.4 * s).translate(0, y0 + 13.6 * s, 8.6 * s).rotateY(a).translate(cx, 0, cz));
    b.add(P.mos, new THREE.BoxGeometry(6.2 * s, 0.8 * s, 0.8 * s).translate(0, y0 + 17.2 * s, 8.7 * s).rotateY(a).translate(cx, 0, cz));
    for (const dx of [-1.1, 0, 1.1]) b.add(P.white, new THREE.SphereGeometry(0.75 * s, 10, 8).translate(dx * s, y0 + 12.2 * s, 9.0 * s).rotateY(a).translate(cx, 0, cz));
    b.add(P.white, new THREE.BoxGeometry(2.6 * s, 1.1 * s, 1.0 * s).translate(0, y0 + 11.1 * s, 9.0 * s).rotateY(a).translate(cx, 0, cz));
    b.add(P.gold, new THREE.ConeGeometry(0.45 * s, 2.2 * s, 8).translate(0, y0 + 14.4 * s, 9.1 * s).rotateY(a).translate(cx, 0, cz));
    // pointed niche gable
    b.add(P.mos, new THREE.ConeGeometry(3.4 * s, 4 * s, 4, 1).scale(1, 1, 0.18).rotateY(Math.PI / 4).translate(0, y0 + 19.2 * s, 8.75 * s).rotateY(a).translate(cx, 0, cz));
  }
  // corn-cob sikhara: 11 stacked redented tiers, convex outline
  const n = 11, yA = 20.6, yB = 41.5; const rings = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const w0 = 8.3 * Math.pow(1 - Math.pow(t0, 1.7), 0.85), w1 = 8.3 * Math.pow(1 - Math.pow(t1, 1.7), 0.85) + 0.15;
    const y0t = yA + (yB - yA) * t0, y1t = yA + (yB - yA) * t1;
    rings.push([y0t, w0 * 1.07], [y0t + 0.32, w0 * 1.07], [y0t + 0.4, w0 * 0.96], [y1t, Math.max(0.6, w1 * 0.96)]);
    // petal leaves in the innermost step of each redented corner (0.78·w of the tier's 0.96 ring); at 0.98·w they
    // sat in the notch's empty air
    for (const a of DIRS) for (const sx of [-1, 1]) {
      const g = new THREE.ConeGeometry(0.35 * s * (1 - t0 * 0.6), 1.5 * s * (1 - t0 * 0.5), 4).translate(sx * w0 * 0.77 * s, y0 + (y0t + 1.0) * s, w0 * 0.77 * s).rotateY(a).translate(cx, 0, cz);
      b.add(P.mos, g);
    }
  }
  b.add(P.mos, loft(R(rings), { caps: 'none' }));
  // finial: stem, discs, trident
  const yF = y0 + yB * s;
  b.add(P.mos, lathe([[0.9, 0], [0.75, 1.2], [1.05, 1.4], [0.6, 1.8], [0.5, 3.2], [0.75, 3.4], [0.35, 3.8], [0.25, 6.2], [0, 6.3]].map(([r, y]) => [r * s, y * s]), 16).translate(cx, yF, cz));
  b.add(P.gold, new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 2.4 * s, 6).translate(cx, yF + 7.2 * s, cz));
  for (const sx of [-1, 1]) b.add(P.gold, new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 1.4 * s, 6).rotateZ(-sx * 0.25).translate(cx + sx * 0.25 * s, yF + 7.6 * s, cz));
  b.add(P.gold, new THREE.BoxGeometry(0.8 * s, 0.1 * s, 0.1 * s).translate(cx, yF + 6.9 * s, cz));
}

// stepped terrace of redented plan, walls tapered slightly, with a parapet
function terrace(b, P, w0, w1, y0, y1, cx = 0, cz = 0, gaps = 0) {
  b.add(P.mos, loft([{ y: y0, poly: tr(red(w0), cx, cz) }, { y: y1, poly: tr(red(w1), cx, cz) }]));
  // parapet with gaps for the axis stairs
  const h = 0.9, t = 0.35, L = w1 - 0.3;
  for (const a of DIRS) for (const sgn of [-1, 1]) {
    const len = L - gaps; if (len <= 0) continue;
    const g = new THREE.BoxGeometry(len, h, t).translate(sgn * (gaps + len / 2), y1 + h / 2, L).rotateY(a).translate(cx, 0, cz);
    b.add(P.mos, g);
  }
}

// Thai roof: stacked steep gables along local x, with gold chofa finials
function thaiHall(b, P, x, z, len, wid, h, rot = 0, tiers = 3) {
  const grp = [];
  grp.push(new THREE.BoxGeometry(len, h, wid).translate(0, h / 2, 0));
  b.add(P.wall, grp[0].rotateY(rot).translate(x, 0, z));
  for (let i = 0; i < tiers; i++) {
    const L = len + 3 - i * 3.2, W = wid + 3 - i * 1.0, y = h + i * 0.15 * wid, rh = 0.62 * W;
    const sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, rh)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2).rotateY(Math.PI / 2).translate(0, y, 0);
    b.add(i % 2 ? P.roofG : P.roofO, g.rotateY(rot).translate(x, 0, z));
    for (const sx of [-1, 1]) b.add(P.gold, new THREE.BoxGeometry(0.25, 1.6, 0.25).translate(sx * L / 2, y + rh + 0.6, 0).rotateY(rot).translate(x, 0, z));
  }
}

function chedi(b, mat, gold, x, z, H) {
  const s = H / 41;
  b.add(mat, lathe([[9, 0], [9, 3], [8, 3], [8, 5.5], [7, 5.5], [7, 8], [6.4, 8], [6.6, 11], [6.2, 16], [5, 19.5], [3.2, 21], [3.2, 23], [2.4, 23], [2.2, 26], [1.4, 27], [1.0, 34], [0.4, 39], [0, 41]].map(([r, y]) => [r * s, y * s]), 32).translate(x, 0, z));
  b.add(gold, new THREE.SphereGeometry(0.5 * s, 8, 6).translate(x, 41 * s, z));
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const rnd = rng(8801);
  const P = {
    mos: porcelain(8811), mos2: porcelain(8812, '#cfc6b3'),
    frieze: floodlit(M.stucco('#a59a86', { seed: 8813 }), '#ffcf90', 0.5),
    fig: floodlit(M.paint('#5a5048'), '#ffc480', 0.4),
    dark: M.plain(0x1a1612, { roughness: 1 }),
    white: floodlit(M.stucco('#ece8e0', { seed: 8814 }), '#ffe0b0', 0.6),
    gold: floodlit(M.gold('#d9aa3e'), '#ffc060', 0.9),
    wall: floodlit(M.stucco('#efebe2', { seed: 8815 }), '#ffe2b8', 0.5),
    roofO: floodlit(M.roof('#b4552a', { pitch: 0.5, glaze: 0.6 }), '#ff9a50', 0.25),
    roofG: floodlit(M.roof('#3f7a4a', { pitch: 0.5, glaze: 0.6 }), '#7aff9a', 0.12),
  };

  // ================= the temple mountain =================
  b.add(M.stone({ color: '#a8a296', bw: 1.2, bh: 0.5, cols: 3, seed: 8816 }), prism(rect(-36, 36, -36, 36), 0, 1.2)); // courtyard platform
  terrace(b, P, 31, 30.5, 1.2, 4.2, 0, 0, 2.4);       // lower platform (satellites + mondops)
  terrace(b, P, 17.6, 16.8, 4.2, 13.0, 0, 0, 2.2);
  terrace(b, P, 14.2, 13.5, 13.0, 20.0, 0, 0, 2.0);
  terrace(b, P, 11.6, 11.0, 20.0, 25.5, 0, 0, 1.8);
  prang(b, P, 0, 0, 25.5, 46);
  // the famous steep stairs on each axis (two flights)
  for (const a of DIRS) {
    for (const [ya, yb, ra, rb, w] of [[4.2, 13.0, 23.0, 16.8, 3.0], [13.0, 25.5, 16.2, 11.0, 2.4]]) {
      const n = Math.round((yb - ya) / 0.3), rise = (yb - ya) / n, tread = (ra - rb) / n;
      for (let k = 0; k < n; k++) b.add(P.mos2, new THREE.BoxGeometry(w, rise, ra - k * tread - (rb - 0.6)).translate(0, ya + (k + 0.5) * rise, (ra - k * tread + rb - 0.6) / 2).rotateY(a));
      for (const sx of [-1, 1]) {
        const L = Math.hypot(yb - ya, ra - rb), ang = Math.atan2(yb - ya, ra - rb);
        b.add(P.mos, new THREE.BoxGeometry(0.4, 0.9, L).rotateX(ang).translate(sx * (w / 2 + 0.2), (ya + yb) / 2 + 0.45, (ra + rb) / 2).rotateY(a));
      }
    }
    // guardian figures at the foot
    for (const sx of [-1, 1]) b.add(P.fig, new THREE.CylinderGeometry(0.45, 0.6, 2.4, 8).translate(sx * 2.6, 5.4, 23.3).rotateY(a));
  }
  // satellite prangs at the corners and mondops on the axes of the lower platform
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    terrace(b, P, 5.6, 5.2, 4.2, 7.4, sx * 24.5, sz * 24.5, 0);
    prang(b, P, sx * 24.5, sz * 24.5, 7.4, 23);
  }
  for (const a of DIRS) {
    const mx = Math.sin(a) * 27.4, mz = Math.cos(a) * 27.4;
    b.add(P.mos, prism(tr(red(4.2), mx, mz), 4.2, 5.0));
    b.add(P.wall, prism(tr(red(3.3), mx, mz), 5.0, 10.2));
    b.add(P.dark, new THREE.BoxGeometry(1.6, 3.0, 0.2).translate(0, 5.0 + 1.5, 3.32).rotateY(a).translate(mx, 0, mz));
    b.add(P.mos, loft([[10.2, 3.9], [10.8, 3.9], [10.8, 3.2], [12.2, 2.9], [12.2, 3.3], [12.7, 3.3], [12.7, 2.6], [14.0, 2.3], [14.0, 2.6], [14.4, 2.6], [14.4, 1.9], [16.0, 1.2], [17.6, 0.55], [19.8, 0.15]].map(([y, w]) => ({ y, poly: tr(red(w), mx, mz) })), { caps: 'none' }));
    b.add(P.white, new THREE.BoxGeometry(1.2, 1.9, 1.0).translate(0, 5.9, 4.1).rotateY(a).translate(mx, 0, mz));    // Phra Phai statue
  }
  // courtyard wall, gates, frangipani & bodhi trees
  for (const [x0, x1, z0, z1] of [[-60, 60, -62, -60.5], [-60, 60, 60.5, 62], [-62, -60.5, -62, 62]]) b.add(P.wall, prism(rect(x0, x1, z0, z1), 0, 2.4));
  for (const z of [-62, 60.5]) for (let x = -58; x <= 58; x += 4) b.add(P.roofO, new THREE.BoxGeometry(4.2, 0.3, 1.9).translate(x, 2.5, z + 0.75));

  // ================= ubosot (ordination hall) and its gate guardians, west =================
  thaiHall(b, P, -105, 0, 34, 16, 9, 0, 3);
  b.add(M.stone({ color: '#b9b2a2', seed: 8817 }), prism(rect(-125, -85, -11, 11), 0, 1.4));
  for (const sz of [-5, 5]) { // giant yaksha guardians at the east gate
    b.add(P.fig, new THREE.CylinderGeometry(1.0, 1.4, 5.2, 10).translate(-80, 0.5 + 2.6, sz));
    b.add(P.gold, new THREE.ConeGeometry(0.9, 2.6, 10).translate(-80, 0.5 + 6.3, sz));
    b.add(P.white, new THREE.SphereGeometry(0.9, 10, 8).translate(-80, 0.5 + 5.6, sz));
  }
  b.add(P.wall, prism(rect(-140, -78, -24, -22.8), 0, 2.4)); b.add(P.wall, prism(rect(-140, -78, 22.8, 24), 0, 2.4));
  thaiHall(b, P, -105, -45, 26, 12, 7, 0, 2);
  thaiHall(b, P, -105, 45, 26, 12, 7, 0, 2);
  // riverfront: pier and salas
  b.add(M.wood('#5b4632'), prism(rect(XW(0) - 4, XW(0) + 16, -14, 14), -0.2, 0.9));
  for (const z of [-48, -20, 20, 48]) thaiHall(b, P, XW(z) - 8, z, 8, 5, 3.2, Math.PI / 2, 2);
  // boats
  for (const [x, z, r] of [[170, -60, 0.1], [210, 40, -0.2], [250, -130, 0.05], [140, 150, 0.3]]) {
    b.add(M.paint('#7b2f22'), new THREE.BoxGeometry(4, 1.4, 22).rotateY(r).translate(x, -0.2, z));
    b.add(M.paint('#e9e2d2'), new THREE.BoxGeometry(3.2, 2.2, 10).rotateY(r).translate(x, 1.2, z));
  }

  // ================= east bank: Wat Pho chedis, reclining-Buddha hall, Grand Palace =================
  const xe = XE(0);
  const tile = (c) => floodlit(M.paint(c), '#ffd090', 0.4);
  chedi(b, tile('#4f8f63'), P.gold, xe + 150, -150, 41); chedi(b, tile('#e7e2d5'), P.gold, xe + 175, -150, 41);
  chedi(b, tile('#d8b84d'), P.gold, xe + 150, -175, 41); chedi(b, tile('#4a74a8'), P.gold, xe + 175, -175, 41);
  thaiHall(b, P, xe + 95, -210, 54, 22, 11, 0, 3);
  thaiHall(b, P, xe + 230, -160, 40, 18, 10, Math.PI / 2, 3);
  for (let i = 0; i < 18; i++) chedi(b, P.white, P.gold, xe + 120 + (i % 6) * 18, -260 + Math.floor(i / 6) * 14, 7 + rnd() * 3);
  // Grand Palace: Phra Si Rattana chedi, prasat spires, Chakri Throne Hall, crenellated wall
  chedi(b, P.gold, P.gold, xe + 160, 420, 40);
  for (const [x, z, h] of [[xe + 120, 380, 36], [xe + 200, 380, 32], [xe + 260, 520, 45]]) {
    b.add(P.wall, prism(tr(red(6), x, z), 0, 10)); thaiHall(b, P, x, z, 16, 12, 10, 0, 3);
    b.add(P.gold, loft([[10, 4], [h * 0.6, 2.4], [h * 0.8, 1.0], [h, 0.1]].map(([y, w]) => ({ y, poly: tr(red(w), x, z) })), { caps: 'none' }));
  }
  thaiHall(b, P, xe + 220, 600, 60, 20, 14, 0, 3);
  b.add(P.wall, prism(rect(xe + 70, xe + 72, 280, 700), 0, 5));
  for (let z = 282; z < 700; z += 3) b.add(P.wall, new THREE.BoxGeometry(2.2, 1.0, 1.4).translate(xe + 71, 5.5, z));
  b.add(P.wall, prism(rect(xe + 70, xe + 340, 278, 280), 0, 5));

  // ================= land =================
  const bankPoly = (fn, side) => {
    const pts = []; for (let z = -7000; z <= 7000; z += 50) pts.push([fn(z), z]);
    const outer = side < 0 ? [[-9000, 7000], [-9000, -7000]] : [[9000, 7000], [9000, -7000]];
    let poly = side < 0 ? [...pts, ...outer] : [...pts, ...outer];
    let A = 0; for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; A += x0 * z1 - x1 * z0; }
    return A < 0 ? poly.reverse() : poly;
  };
  const pave = M.ground('paving'); const bank = M.concrete('#8d877c');
  for (const [fn, sd] of [[XW, -1], [XE, 1]]) {
    const poly = bankPoly(fn, sd);
    b.add(pave, prism(poly, 0.2, 0.25, 'top'), { uv: 'keep' });
    b.add(bank, prism(poly, -3, 0.2, 'none'));
  }
  b.add(M.ground('lawn'), prism(rect(-150, 70, -95, -64), 0.25, 0.3, 'top')); b.add(M.ground('lawn'), prism(rect(-150, 70, 64, 95), 0.25, 0.3, 'top'));
  b.finish({ group: g });
  // land uv for the paving prisms
  g.traverse((o) => { if (o.isMesh && o.material === pave) { const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / 4; uv[2 * i + 1] = p.getZ(i) / 4; } o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } });

  // Thonburi (west) and Rattanakosin / Bangkok (east) — low-rise, with the skyline of Silom/Sathorn far south-east
  const walls = [['#d9d2c4', 9101], ['#c8b9a0', 9102], ['#e2ddd2', 9103], ['#b9a98f', 9104]].map(([w, s]) => M.windows({ wall: w, glass: '#2b2c2c', floorH: 3.2, bayW: 3.4, winW: 1.5, winH: 1.5, seed: s }));
  const tall = [['#a7b4bd', 9111], ['#c5c3bb', 9112], ['#8e99a3', 9113]].map(([w, s]) => M.windows({ wall: w, glass: '#22313d', floorH: 3.4, bayW: 3.2, winW: 2.2, winH: 2.0, seed: s }));
  g.add(city({ rInner: 0, rOuter: 2600, center: [-1200, 0], block: 46, street: 12, seed: 9120, hMin: 5, hMax: 14, tallChance: 0.012, tallMax: 34, density: 0.85, groundKind: null, styles: walls,
    exclude: (x, z) => x > XW(z) - 40 || (x > -175 && Math.abs(z) < 120) }));
  g.add(city({ rInner: 0, rOuter: 2200, center: [XE(0) + 1100, 0], block: 52, street: 14, seed: 9121, hMin: 6, hMax: 20, tallChance: 0.02, tallMax: 45, density: 0.8, groundKind: null, styles: walls,
    exclude: (x, z) => x < XE(z) + 40 || (x < XE(0) + 360 && z > -320 && z < 720) }));
  g.add(city({ rInner: 0, rOuter: 1700, center: [3200, -2600], block: 70, street: 20, seed: 9122, hMin: 40, hMax: 160, tallChance: 0.25, tallMax: 300, density: 0.9, groundKind: null, styles: tall }));
  g.add(trees(scatter(260, { r0: 0, r1: 160, seed: 8820, test: (x, z) => x < XW(z) - 6 && !(Math.abs(x) < 64 && Math.abs(z) < 64) && !(x < -80 && x > -132 && Math.abs(z) < 60) }), { kind: 'broadleaf', scale: 1.3, seed: 8821, color: 0x4d7232 }));
  g.add(trees(scatter(90, { r0: 0, r1: 260, seed: 8822, test: (x, z) => x < XW(z) - 4 && x > XW(z) - 30 }), { kind: 'palm', scale: 1.2, seed: 8823 }));
  g.add(trees(scatter(140, { r0: 0, r1: 700, cx: XE(0) + 200, cz: 200, seed: 8824, test: (x, z) => x > XE(z) + 8 && x < XE(0) + 360 }), { kind: 'broadleaf', scale: 1.4, seed: 8825, color: 0x4a6e30 }));

  return {
    group: g, ground: null,
    water: { size: 16000, x: 210, y: -0.9, color: 0x6b6046, distortion: 1.2 },
    camera: { dist: 265, el: 2.4, az: 92, target: [0, 34, 0], min: 15, max: 7000, fov: 30 },
    focus: new THREE.Box3(new THREE.Vector3(-32, 0, -32), new THREE.Vector3(32, 70, 32)),
    shadowRadius: 260, fogDensity: 1 / 4200, personAt: [XW(0) + 4, 0.9, 6],
  };
}
