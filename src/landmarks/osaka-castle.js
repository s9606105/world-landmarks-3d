import { floodlit } from '../lib/lattice.js';
// Osaka Castle main tower (1931 reconstruction): 13.5 m ishigaki + 41.3 m tower ≈ 55 m; 5 outer roofs / 8 floors.
// White plaster walls, green copper-tile roofs, gilded shachihoko, black-lacquered top storey with gilded tigers & cranes.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hipRoof, chidori, karahafu, shachi, ishigaki, storey } from '../lib/jp.js';
import { city, trees, scatter } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const stoneM = M.stone({ color: '#9a958c', bw: 1.4, bh: 0.7, cols: 5, mortar: 0.01, weather: 0.45, irregular: true, seed: 21 });
  const wall = floodlit(M.plaster('#f1efe9'), 0xfff2dc, 0.45);
  const roofM = floodlit(M.roof('#3f6a5e', { pitch: 0.28, course: 0.33, var: 0.12 }), 0x9fe0cc, 0.22);
  const under = M.plaster('#e9e6de');
  const fascia = floodlit(M.plaster('#f4f2ec'), 0xfff2dc, 0.4);
  const ridgeM = M.patina('#557f73');
  const goldM = floodlit(M.gold('#e2b44a'), 0xffc860, 0.5);
  const black = M.lacquer('#151413', { roughness: 0.35 });
  const winM = M.plain(0x2a2c2c, { roughness: 0.6 });
  const mats = { roof: roofM, under, fascia, ridge: ridgeM, wall, gable: wall, ornament: goldM };
  const goldMats = { ...mats, fascia: goldM, gable: black };

  // Honmaru plateau with stone retaining walls, moat water below.
  b.add(stoneM, new THREE.BoxGeometry(330, 14, 300).translate(0, -7, 10));
  b.add(M.ground('lawn'), new THREE.BoxGeometry(328, 0.3, 298).translate(0, 0.15, 10), { uv: 'box' });
  b.add(M.concrete('#a39d92'), new THREE.BoxGeometry(80, 0.3, 74).translate(0, 0.3, 4), { uv: 'box' });
  b.add(M.concrete('#a39d92'), new THREE.BoxGeometry(14, 0.3, 120).translate(0, 0.3, 95), { uv: 'box' });
  // outer banks beyond the moat (the moat is ~90 m wide), topped with lawn
  const lawn = M.ground('lawn');
  for (const [x0, x1, z0, z1] of [[-4000, 4000, -4000, -240], [-4000, 4000, 270, 4000], [-4000, -260, -240, 270], [260, 4000, -240, 270]]) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.add(stoneM, new THREE.BoxGeometry(w, 13.9, d).translate(cx, -7, cz));
    b.add(lawn, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(cx, 0.02, cz), { uv: 'box' });
  }
  // Ishigaki of the main tower: 13.5 m concave stone base
  ishigaki(b, stoneM, { w0: 44, d0: 40, w1: 35, d1: 31, y1: 13.5 });
  b.box(stoneM, 35.4, 0.5, 31.4, 0, 13.5, 0);

  // Storeys
  const S = [
    { w: 33, d: 29, y: 13.8, h: 6.2, roofH: 3.2, over: 2.2 },
    { w: 31, d: 27, y: 23.0, h: 4.6, roofH: 2.6, over: 2.0 },
    { w: 27, d: 23, y: 30.0, h: 4.4, roofH: 2.5, over: 1.9 },
    { w: 22.5, d: 18.5, y: 36.6, h: 4.2, roofH: 2.4, over: 1.8 },
  ];
  for (const s of S) {
    storey(b, { w: s.w, d: s.d, y: s.y, h: s.h, mats, winMat: winM });
    hipRoof(b, { w: s.w, d: s.d, y: s.y + s.h, h: s.roofH, over: s.over, up: 1.0, out: 0.5, mats, gableEnds: false, ridgeFrac: 0.55 });
    // roof-to-next-storey skirt
  }
  // Gables per level (as on the real tower: big chidori on 1st/2nd roofs, kara-hafu on 3rd/4th long sides)
  const gab = (lvl, kind, side, offs, w, h) => {
    const s = S[lvl]; const top = s.y + s.h;
    for (const o of offs) {
      const rot = side === 'S' ? 0 : side === 'N' ? Math.PI : side === 'E' ? Math.PI / 2 : -Math.PI / 2;
      const nz = side === 'S' ? s.d / 2 + s.over * 0.6 : side === 'N' ? -(s.d / 2 + s.over * 0.6) : o;
      const nx = side === 'E' ? s.w / 2 + s.over * 0.6 : side === 'W' ? -(s.w / 2 + s.over * 0.6) : o;
      if (kind === 'c') chidori(b, { x: nx, z: nz, y: top + 0.2, rotY: rot, w, h, depth: 5, mats });
      else karahafu(b, { x: nx, z: nz, y: top - 0.3, rotY: rot, w, h, depth: 3.5, mats });
    }
  };
  gab(0, 'c', 'S', [-8, 8], 9, 3.6); gab(0, 'c', 'N', [-8, 8], 9, 3.6); gab(0, 'c', 'E', [0], 10, 4); gab(0, 'c', 'W', [0], 10, 4);
  gab(1, 'c', 'S', [0], 12, 4.4); gab(1, 'c', 'N', [0], 12, 4.4); gab(1, 'k', 'E', [0], 7, 2.6); gab(1, 'k', 'W', [0], 7, 2.6);
  gab(2, 'k', 'S', [0], 7, 2.4); gab(2, 'k', 'N', [0], 7, 2.4); gab(2, 'c', 'E', [0], 9, 3.4); gab(2, 'c', 'W', [0], 9, 3.4);
  gab(3, 'c', 'S', [0], 8.5, 3.2); gab(3, 'c', 'N', [0], 8.5, 3.2);

  // Top storey (5th roof): black walls, gold tiger & crane panels, balcony with railing, irimoya roof.
  const T = { w: 17, d: 13.4, y: 43.4, h: 4.8 };
  b.box(black, T.w, T.h, T.d, 0, T.y, 0);
  for (const [len, ax] of [[T.w, 'z'], [T.d, 'x']]) for (const sgn of [-1, 1]) {
    const n = Math.floor(len / 2.4);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * len - len / 2;
      const p = new THREE.BoxGeometry(ax === 'z' ? 1.5 : 0.1, 1.2, ax === 'z' ? 0.1 : 1.5);
      p.translate(ax === 'z' ? t : sgn * (T.w / 2 + 0.05), T.y + 3.3, ax === 'z' ? sgn * (T.d / 2 + 0.05) : t); b.add(goldM, p);
    }
    // gold horizontal bands
    const band = new THREE.BoxGeometry(ax === 'z' ? len : 0.12, 0.25, ax === 'z' ? 0.12 : len);
    for (const yy of [T.y + 2.4, T.y + 4.1]) b.add(goldM, band.clone().translate(ax === 'z' ? 0 : sgn * (T.w / 2 + 0.06), yy, ax === 'z' ? sgn * (T.d / 2 + 0.06) : 0));
  }
  // balcony
  b.box(black, T.w + 3, 0.35, T.d + 3, 0, T.y + 0.4, 0);
  for (const [len, ax] of [[T.w + 3, 'z'], [T.d + 3, 'x']]) for (const sgn of [-1, 1]) {
    b.add(black, new THREE.BoxGeometry(ax === 'z' ? len : 0.15, 0.12, ax === 'z' ? 0.15 : len).translate(ax === 'z' ? 0 : sgn * (T.w / 2 + 1.5), T.y + 1.6, ax === 'z' ? sgn * (T.d / 2 + 1.5) : 0));
    const n = Math.floor(len / 1.1); for (let i = 0; i <= n; i++) { const t = i / n * len - len / 2; b.add(black, new THREE.BoxGeometry(0.12, 1.2, 0.12).translate(ax === 'z' ? t : sgn * (T.w / 2 + 1.5), T.y + 1.0, ax === 'z' ? sgn * (T.d / 2 + 1.5) : t)); }
  }
  const top = hipRoof(b, { w: T.w, d: T.d, y: T.y + T.h, h: 4.6, over: 2.3, up: 1.4, out: 0.7, mats: goldMats, gableEnds: true, ridgeFrac: 0.62, ridgeH: 0.9 });
  // gold kara-hafu on the top roof's long sides
  karahafu(b, { x: 0, z: T.d / 2 + 2.2, y: T.y + T.h - 0.4, rotY: 0, w: 6, h: 2.3, depth: 3, mats: goldMats });
  karahafu(b, { x: 0, z: -(T.d / 2 + 2.2), y: T.y + T.h - 0.4, rotY: Math.PI, w: 6, h: 2.3, depth: 3, mats: goldMats });
  // shachihoko on the main ridge ends (≈ 3 m)
  for (const s of [-1, 1]) shachi(b, goldM, s * (top.ridgeLen / 2 + 0.2), top.top + 0.5, 0, 1.4, s < 0 ? Math.PI / 2 : -Math.PI / 2);
  // gilded ridge-end tiles on every hip end
  b.finish({ group: g });

  // park trees on the honmaru and banks, city to the north-east (Osaka Business Park)
  const inPlateau = (x, z) => Math.abs(x) < 155 && z > -130 && z < 150 && Math.hypot(x, z) > 45 && !(Math.abs(x) < 42 && z > -40 && z < 160);
  g.add(trees(scatter(260, { r0: 45, r1: 220, seed: 5, test: inPlateau, y: 0.3 }), { kind: 'broadleaf', scale: 1.05 }));
  g.add(trees(scatter(90, { r0: 45, r1: 200, seed: 6, test: inPlateau, y: 0.3 }), { kind: 'sakura', scale: 0.9 }));
  g.add(trees(scatter(500, { r0: 330, r1: 700, seed: 7, test: (x, z) => Math.abs(x) > 230 || z < -240 || z > 300, y: 0.2 }), { kind: 'broadleaf', scale: 1.2 }));
  g.add(city({ center: [800, -1400], rInner: 0, rOuter: 450, block: 70, street: 24, seed: 41, hMin: 40, hMax: 150, tallChance: 0.3, tallMax: 200, groundKind: null }));
  g.add(city({ rInner: 1300, rOuter: 3200, block: 70, street: 20, seed: 42, hMin: 10, hMax: 60, tallChance: 0.06, tallMax: 160, groundKind: null }));
  return {
    group: g, ground: null, water: { size: 700, y: -9, x: 0, z: 15, color: 0x2c4a44, distortion: 1 },
    camera: { dist: 150, el: 9, az: 200, target: [0, 30, 0], max: 3000 },
    focus: new THREE.Box3(new THREE.Vector3(-25, 0, -25), new THREE.Vector3(25, 56, 25)), shadowRadius: 140, fogDensity: 1 / 4500, personAt: [10, 13.8, 18],
  };
}
