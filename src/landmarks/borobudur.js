// Borobudur, Central Java (9th c., Sailendra dynasty). Andesite stepped mandala on a hilltop in the Kedu plain:
// 123 m square redented base, five square galleries whose balustrades hold 432 niche Buddhas under small stupa
// pinnacles, axial stairways with kala gateways on all four sides, then three circular terraces carrying 72
// perforated bell stupas (32 + 24 + 16), each with a seated Buddha inside (diamond lattice on the lower two rings,
// square on the top ring), around the great central stupa; ~35 m high today. Merapi, Merbabu, Sumbing, Sindoro and
// the Menoreh hills ring the plain. North = +z, east = +x.
import * as THREE from 'three';
import { Builder, loft, prism, lathe, notchedSquare } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, scatter, radialTerrain, coneHeight } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2 } from '../lib/noise.js';

const DIRS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const red = (s) => notchedSquare(2 * s, 0.075 * s, 0.05 * s);
// square levels: [half-width, y0, y1, niches per side on the balustrade at the edge of this level]
const LV = [[61.5, 0, 3.8, 26], [54.5, 3.8, 9.0, 26], [48.5, 9.0, 13.8, 22], [43, 13.8, 18.0, 18], [38, 18.0, 21.8, 16], [33, 21.8, 25.0, 0]];
const CT = [[27.5, 25.0, 26.2, 24.6, 32, 'd'], [21.5, 26.2, 27.6, 18.8, 24, 'd'], [15.5, 27.6, 29.0, 13.0, 16, 's']];

function latticeMats(stoneMap) {
  const mk = (kind) => {
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#000';
    const cols = 16, rows = 4;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const cx = (i + 0.5 + (kind === 'd' ? (j % 2) * 0.5 : 0)) * W / cols, cy = H * (0.2 + j * 0.17);
      const w = W / cols * 0.3, h = H * 0.065;
      c.beginPath();
      if (kind === 'd') { c.moveTo(cx, cy - h); c.lineTo(cx + w, cy); c.lineTo(cx, cy + h); c.lineTo(cx - w, cy); }
      else { c.rect(cx - w * 0.8, cy - h * 0.8, w * 1.6, h * 1.6); }
      c.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    const m = new THREE.MeshStandardMaterial({ color: 0x8c8474, map: stoneMap, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 });
    m.emissive = new THREE.Color('#ffcf96'); m.emissiveIntensity = 0; m.userData.night = 0.2;
    return m;
  };
  return { d: mk('d'), s: mk('s') };
}

function buddha(b, mat, x, y, z, s, ry = 0) {
  const parts = [
    new THREE.CylinderGeometry(0.42 * s, 0.48 * s, 0.22 * s, 10).translate(0, 0.11 * s, 0),          // lotus seat
    new THREE.SphereGeometry(0.42 * s, 10, 8).scale(1.1, 0.42, 0.8).translate(0, 0.3 * s, 0.03 * s), // crossed legs
    new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 0.55 * s, 10).translate(0, 0.62 * s, 0),             // torso
    new THREE.SphereGeometry(0.15 * s, 10, 8).translate(0, 1.02 * s, 0),                             // head
    new THREE.SphereGeometry(0.07 * s, 8, 6).translate(0, 1.18 * s, 0),                              // ushnisha
  ];
  for (const g of parts) b.add(mat, g.rotateY(ry).translate(x, y, z));
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const and = floodlit(M.stone({ color: '#867d6d', bw: 0.45, bh: 0.24, cols: 6, mortar: 0.012, weather: 1, seed: 6201 }), '#ffcf96', 0.22);
  const rel = floodlit(M.stone({ color: '#7a7264', bw: 0.28, bh: 0.2, cols: 8, mortar: 0.02, weather: 1, seed: 6202 }), '#ffcf96', 0.2);
  const dk = floodlit(M.stone({ color: '#655e53', bw: 0.5, bh: 0.26, cols: 5, mortar: 0.01, weather: 1, seed: 6203 }), '#ffcf96', 0.15);
  const bud = floodlit(M.stone({ color: '#8d8576', bw: 0.2, bh: 0.2, cols: 4, mortar: 0, weather: 0.8, seed: 6204 }), '#ffd8a8', 0.3);
  const dark = M.plain(0x15130f, { roughness: 1 });
  const lat = latticeMats(and.map);

  // ================= square levels =================
  for (let k = 0; k < LV.length; k++) {
    const [s, y0, y1] = LV[k];
    // main wall with base and crown mouldings (reliefs on the gallery walls)
    b.add(k === 0 ? dk : rel, loft([{ y: y0, poly: red(s + 0.4) }, { y: y0 + 0.6, poly: red(s + 0.4) }, { y: y0 + 0.75, poly: red(s) }, { y: y1 - 0.6, poly: red(s - 0.1) }, { y: y1 - 0.45, poly: red(s + 0.25) }, { y: y1, poly: red(s + 0.25) }]));
    // relief panel bands on the gallery walls
    if (k > 0) for (const a of DIRS) for (let t = -s + 6; t <= s - 6; t += 3.1) { if (Math.abs(t) < 4.5) continue; b.add(and, new THREE.BoxGeometry(2.7, (y1 - y0) * 0.32, 0.12).translate(t, y0 + (y1 - y0) * 0.45, s - 0.04).rotateY(a)); }
  }
  // balustrades with niche Buddhas and stupa pinnacles
  for (let k = 0; k < LV.length; k++) {
    const [s, , y1, n] = LV[k]; if (!n) continue;
    const bo = s - 0.4, bi = s - 1.3, h = k === 0 ? 2.2 : 2.6;
    const sh = new THREE.Shape(red(bo).map(([x, z]) => new THREE.Vector2(x, -z)));
    sh.holes.push(new THREE.Path(red(bi).map(([x, z]) => new THREE.Vector2(x, -z))));
    b.add(and, new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y1, 0));
    const ring = new THREE.Shape(red(bo + 0.15).map(([x, z]) => new THREE.Vector2(x, -z))); ring.holes.push(new THREE.Path(red(bi - 0.15).map(([x, z]) => new THREE.Vector2(x, -z))));
    b.add(rel, new THREE.ExtrudeGeometry(ring, { depth: 0.3, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y1 + h, 0));
    const L = s - 0.125 * s - 1.5;
    for (const a of DIRS) for (let i = 0; i < n; i++) {
      const t = -L + (i + 0.5) * (2 * L) / n; if (Math.abs(t) < 3.2) continue;
      const add = (mat, geo) => b.add(mat, geo.rotateY(a));
      add(dark, new THREE.BoxGeometry(1.05, 1.35, 0.1).translate(t, y1 + 0.45 + 0.68, bo + 0.02));
      add(and, new THREE.BoxGeometry(1.5, 0.25, 0.3).translate(t, y1 + 1.98, bo + 0.08));
      add(and, new THREE.ConeGeometry(0.55, 0.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.35).translate(t, y1 + 2.35, bo + 0.1));
      // pinnacle stupa atop the balustrade above each niche
      add(and, lathe([[0.38, 0], [0.38, 0.12], [0.3, 0.18], [0.34, 0.45], [0.22, 0.7], [0.1, 0.78], [0.1, 0.95], [0.04, 1.35], [0, 1.4]], 8).translate(t, y1 + h + 0.3, bo - 0.45));
    }
  }
  // the niche Buddhas (seated, facing outward)
  for (let k = 0; k < LV.length; k++) {
    const [s, , y1, n] = LV[k]; if (!n) continue; const bo = s - 0.4, L = s - 0.125 * s - 1.5;
    for (const a of DIRS) for (let i = 0; i < n; i++) {
      const t = -L + (i + 0.5) * (2 * L) / n; if (Math.abs(t) < 3.2) continue;
      const p = new THREE.Vector3(t, y1 + 0.5, bo + 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      buddha(b, bud, p.x, p.y, p.z, 0.75, a);
    }
  }
  // axial stairways: a steep flight up each level's wall, with kala gateways in the balustrades
  for (const a of DIRS) {
    const flights = [[0, LV[0][2], LV[0][0] + 3.6, LV[0][0] - 0.3]];
    for (let k = 1; k < LV.length; k++) flights.push([LV[k - 1][2], LV[k][2], LV[k][0] + (LV[k][2] - LV[k - 1][2]) * 0.8, LV[k][0] - 0.3]);
    for (const [ya, yb, ra, rb] of flights) {
      const n = Math.round((yb - ya) / 0.24), rise = (yb - ya) / n, tread = (ra - rb) / n;
      for (let k = 0; k < n; k++) { const f = ra - k * tread; b.add(dk, new THREE.BoxGeometry(3.0, rise, f - rb).translate(0, ya + (k + 0.5) * rise, (f + rb) / 2).rotateY(a)); }
      for (const sx of [-1, 1]) {
        const Ls = Math.hypot(yb - ya, ra - rb), ang = Math.atan2(yb - ya, ra - rb);
        b.add(and, new THREE.BoxGeometry(0.6, 0.9, Ls).rotateX(ang).translate(sx * 1.8, (ya + yb) / 2 + 0.45, (ra + rb) / 2).rotateY(a));
        b.add(and, new THREE.BoxGeometry(0.9, 1.6, 1.4).translate(sx * 1.85, ya + 0.8, ra + 0.2).rotateY(a));   // makara at the foot
      }
    }
    for (let k = 0; k < 5; k++) {
      const [s, , y1] = LV[k]; const r = s - 0.85;
      const add = (mat, geo) => b.add(mat, geo.rotateY(a));
      for (const sx of [-1, 1]) add(and, new THREE.BoxGeometry(1.0, 3.4, 1.4).translate(sx * 2.3, y1 + 1.7, r));
      add(and, new THREE.BoxGeometry(5.6, 1.1, 1.5).translate(0, y1 + 3.4 + 0.55, r));
      add(rel, new THREE.BoxGeometry(2.0, 1.3, 0.4).translate(0, y1 + 3.2, r + 0.8));       // kala head
      add(and, lathe([[1.0, 0], [0.95, 0.4], [0.6, 0.9], [0.3, 1.2], [0.08, 1.9], [0, 2.0]], 8).translate(0, y1 + 4.5, r));
      add(dark, new THREE.BoxGeometry(3.4, 3.0, 0.2).translate(0, y1 + 1.5, r - 0.6));
    }
  }

  // ================= circular terraces and the 72 perforated stupas =================
  for (const [R, y0, y1, rs, cnt, kind] of CT) {
    b.add(rel, lathe([[R + 0.3, y0], [R + 0.3, y0 + 0.35], [R, y0 + 0.45], [R - 0.05, y1 - 0.3], [R + 0.2, y1 - 0.2], [R + 0.2, y1], [0, y1]], 96));
    b.add(and, lathe([[R + 0.15, y1], [R + 0.15, y1 + 0.75], [R - 0.35, y1 + 0.75], [R - 0.35, y1]], 96));
    for (let i = 0; i < cnt; i++) {
      const a = (i + 0.5) / cnt * Math.PI * 2, x = Math.sin(a) * rs, z = Math.cos(a) * rs, sc = kind === 's' ? 1.08 : 1;
      b.add(dk, lathe([[1.95, 0], [1.95, 0.32], [1.72, 0.45], [1.85, 0.62], [1.62, 0.84], [1.66, 0.9]].map(([r, y]) => [r * sc, y * sc]), 24).translate(x, y1, z));
      const bell = new THREE.LatheGeometry([[1.66, 0.9], [1.72, 1.4], [1.64, 2.1], [1.35, 2.7], [0.85, 3.08], [0.3, 3.22], [0.01, 3.25]].map(([r, y]) => new THREE.Vector2(r * sc, y * sc)), 24);
      b.add(lat[kind], bell.translate(x, y1, z), { uv: 'keep' });
      b.add(and, new THREE.BoxGeometry(0.95 * sc, 0.5 * sc, 0.95 * sc).translate(x, y1 + 3.35 * sc, z));
      b.add(and, new THREE.CylinderGeometry(0.05, 0.3 * sc, 1.1 * sc, 8).translate(x, y1 + 4.15 * sc, z));
      buddha(b, bud, x, y1 + 0.85, z, 1.15, a);
    }
  }
  // central stupa
  b.add(dk, lathe([[8.2, 29.0], [8.2, 29.5], [7.2, 29.5], [6.6, 29.75], [5.9, 29.9], [6.2, 30.15], [5.5, 30.35]], 64));
  b.add(and, lathe([[5.5, 30.35], [5.55, 31.2], [5.3, 32.1], [4.6, 32.9], [3.3, 33.6], [1.6, 33.9], [0.01, 33.95]], 64));
  b.add(and, prism([[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]], 33.8, 34.45));
  b.add(rel, prism([[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]], 34.45, 34.65));
  b.add(and, new THREE.CylinderGeometry(0.45, 0.75, 0.9, 12).translate(0, 35.1, 0));
  b.finish({ group: g });

  // ================= the hill, lawns, palms, the volcanoes =================
  const volc = [
    coneHeight({ h: 2700, r: 15000, craterR: 260, craterDepth: 120, profile: 1.9, noise: 0.06, seed: 1, cx: 26700, cz: 7500 }),   // Merapi
    coneHeight({ h: 2900, r: 13500, craterR: 500, craterDepth: 80, profile: 1.7, noise: 0.08, seed: 2, cx: 26000, cz: 16900 }),  // Merbabu
    coneHeight({ h: 3130, r: 15000, craterR: 400, craterDepth: 100, profile: 2.0, noise: 0.07, seed: 3, cx: -14800, cz: 24800 }), // Sumbing
    coneHeight({ h: 2900, r: 13000, craterR: 300, craterDepth: 90, profile: 1.8, noise: 0.06, seed: 4, cx: -23600, cz: 34100 }),  // Sindoro
  ];
  const heightAt = (x, z) => {
    const r = Math.hypot(x, z);
    let y = r < 95 ? -0.2 : -0.2 - 13 * Math.min(1, (r - 95) / 140) ** 1.3;               // Borobudur hill
    y += Math.max(0, 1 - r / 4000) * 0 + 4 * fbm2(x / 500, z / 500, 3) * Math.min(1, r / 400);
    let v = 0; for (const f of volc) v = Math.max(v, f(x, z)); y += v;
    const mz = (-z - 4500) / 2500, mx = (x + 4000) / 9000;                                   // Menoreh hills to the south
    if (mz > -1 && Math.abs(mx) < 1.3) y += 520 * Math.max(0, 1 - mz * mz) * Math.max(0, 1 - mx * mx * 0.5) * (0.75 + 0.5 * fbm2(x / 1500, z / 1500, 4));
    return y;
  };
  const land = radialTerrain({ rMax: 60000, rings: 300, segs: 360, power: 2.5, heightFn: heightAt, layers: { low: 'lawn', mid: 'volcanic', high: 'forest', snowLine: 25, snowBlend: 20, rockSlope: 0.62, lowScale: 1.5, midScale: 1.5 } });
  land.material.color.set(0xb4bf8f); g.add(land);
  const path = M.ground('dirt', { c0: '#8a7b66', c1: '#9c8c74', c2: '#7a6b58' });
  const pb = new Builder();
  for (const a of DIRS) pb.add(path, new THREE.BoxGeometry(6, 0.3, 30).translate(0, -0.15, 61.5 + 22).rotateY(a));
  pb.add(path, new THREE.RingGeometry(67, 72, 96, 1).rotateX(-Math.PI / 2).translate(0, 0.02, 0));
  pb.finish({ group: g });
  const pts = scatter(2600, { r0: 85, r1: 900, seed: 6210, heightAt, test: (x, z) => !(Math.abs(x) < 8 || Math.abs(z) < 8) || Math.hypot(x, z) > 130 });
  g.add(trees(pts.slice(0, 1100), { kind: 'palm', scale: 1.35, seed: 6211 }));
  g.add(trees(pts.slice(1100), { kind: 'broadleaf', scale: 2.2, seed: 6212, color: 0x3f6a2c }));
  const far = scatter(3500, { r0: 900, r1: 3500, seed: 6213, heightAt });
  g.add(trees(far, { kind: 'broadleaf', scale: 2.6, seed: 6214, color: 0x3a6128 }));

  return {
    group: g, ground: null,
    camera: { dist: 185, el: 8.5, az: 250, target: [0, 13, 0], min: 15, max: 30000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-62, 0, -62), new THREE.Vector3(62, 35.5, 62)),
    shadowRadius: 120, fogDensity: 1 / 40000, farMin: 70000, personAt: [0, 0, -72],
  };
}
