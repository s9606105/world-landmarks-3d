import { floodlit } from '../lib/lattice.js';
// Himeji Castle ("White Heron"), 1609: main keep 31.5 m on a 14.85 m stone base (46.4 m), 5 roofs / 6 floors + basement,
// linked by watari-yagura to three smaller keeps (West, Inui, East) around a courtyard; all walls and roof joints in white plaster.
// Sits on Himeyama hill, ~45 m above the city.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hipRoof, chidori, karahafu, shachi, ishigaki, storey } from '../lib/jp.js';
import { terrain, trees, scatter, city } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';

const TOP = 45; // hilltop level

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const stoneM = M.stone({ color: '#a29c90', bw: 1.2, bh: 0.6, cols: 5, mortar: 0.01, weather: 0.4, seed: 33 });
  const wall = floodlit(M.plaster('#f6f5f1'), 0xfff6e6, 0.5);
  const roofM = floodlit(M.roof('#6f747a', { pitch: 0.27, course: 0.32, var: 0.1 }), 0xd8dde6, 0.18);
  const ridgeW = floodlit(M.plaster('#f3f2ee'), 0xfff6e6, 0.45); // white plaster on ridges and tile joints
  const winM = M.plain(0x2b2b2b, { roughness: 0.7 });
  const mats = { roof: roofM, under: wall, fascia: wall, ridge: ridgeW, wall, gable: wall, ornament: M.metal('#5d564b') };
  const shachiM = M.metal('#4a4640', { roughness: 0.5 });

  const keep = (cx, cz, base, levels, top, gables) => {
    const sub = new Builder();
    ishigaki(sub, stoneM, { w0: base.w0, d0: base.d0, w1: base.w1, d1: base.d1, y1: base.h, steps: 12 });
    for (const s of levels) {
      storey(sub, { w: s.w, d: s.d, y: base.h + s.y, h: s.h, mats, winMat: winM });
      if (s.roofH) hipRoof(sub, { w: s.w, d: s.d, y: base.h + s.y + s.h, h: s.roofH, over: s.over || 1.8, up: 0.9, out: 0.45, pow: 1.9, mats, gableEnds: !!s.irimoya, ridgeFrac: s.rf ?? 0.55, ridgeH: 0.8 });
    }
    for (const gb of gables) {
      const s = levels[gb.l]; const yTop = base.h + s.y + s.h;
      const rot = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }[gb.side];
      const off = (gb.side === 'S' || gb.side === 'N') ? s.d / 2 + (s.over || 1.8) * 0.55 : s.w / 2 + (s.over || 1.8) * 0.55;
      const x = gb.side === 'E' ? off : gb.side === 'W' ? -off : gb.o || 0, z = gb.side === 'S' ? off : gb.side === 'N' ? -off : gb.o || 0;
      if (gb.k === 'c') chidori(sub, { x, z, y: yTop + 0.2, rotY: rot, w: gb.w, h: gb.h, depth: 4.5, mats });
      else karahafu(sub, { x, z, y: yTop - 0.3, rotY: rot, w: gb.w, h: gb.h, depth: 3, mats });
    }
    if (top) { const tl = levels[levels.length - 1]; const yr = base.h + tl.y + tl.h + tl.roofH; const rl = Math.max(tl.w, tl.d) * 0.62 + 2; for (const s of [-1, 1]) shachi(sub, shachiM, s * rl / 2, yr + 0.5, 0, 1.1, s < 0 ? Math.PI / 2 : -Math.PI / 2); }
    const grp = sub.finish(); grp.position.set(cx, TOP, cz); g.add(grp);
  };
  // Main keep (Dai-tenshu): footprint ~23 x 20.6 m on the base top
  keep(0, 0, { w0: 30, d0: 27.5, w1: 23.8, d1: 21.4, h: 14.85 }, [
    { y: 0, w: 23, d: 20.6, h: 5.2, roofH: 2.6, over: 2.1 },
    { y: 7.9, w: 21, d: 18.6, h: 4.6, roofH: 2.4, over: 2.0 },
    { y: 15.0, w: 18.5, d: 16, h: 4.4, roofH: 2.3, over: 1.9 },
    { y: 21.8, w: 14.5, d: 12, h: 4.2, roofH: 2.2, over: 1.8 },
    { y: 28.3, w: 11.2, d: 9, h: 4.0, roofH: 4.4, over: 2.1, irimoya: true, rf: 0.62 },
  ], true, [
    { l: 0, side: 'S', k: 'c', w: 11, h: 4.2 }, { l: 0, side: 'N', k: 'c', w: 11, h: 4.2 }, { l: 0, side: 'E', o: 0, k: 'c', w: 9, h: 3.8 }, { l: 0, side: 'W', k: 'c', w: 9, h: 3.8 },
    { l: 1, side: 'S', k: 'k', w: 6, h: 2.4 }, { l: 1, side: 'E', k: 'c', w: 8, h: 3.4 }, { l: 1, side: 'W', k: 'c', w: 8, h: 3.4 },
    { l: 2, side: 'S', k: 'c', w: 8.5, h: 3.4 }, { l: 2, side: 'N', k: 'c', w: 8.5, h: 3.4 },
    { l: 3, side: 'E', k: 'k', w: 5.2, h: 2.1 }, { l: 3, side: 'W', k: 'k', w: 5.2, h: 2.1 }, { l: 3, side: 'S', k: 'c', w: 7, h: 3 },
  ]);
  // Small keeps (3 storeys each) and connecting watari-yagura
  const small = (x, z, w, d) => keep(x, z, { w0: w + 6, d0: d + 6, w1: w + 1, d1: d + 1, h: 11 }, [
    { y: 0, w, d, h: 4.5, roofH: 2.2, over: 1.6 },
    { y: 6.8, w: w - 3, d: d - 3, h: 4, roofH: 2.0, over: 1.5 },
    { y: 12.9, w: w - 6, d: d - 6, h: 3.8, roofH: 3.4, over: 1.7, irimoya: true },
  ], true, [{ l: 0, side: 'S', k: 'c', w: 6.5, h: 2.8 }, { l: 1, side: 'E', k: 'c', w: 5.5, h: 2.5 }]);
  small(-38, 4, 16, 13);   // West small keep
  small(-38, -30, 15, 12); // Inui small keep
  small(-4, -34, 14, 11);  // East small keep
  const wy = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0); const sub = new Builder();
    ishigaki(sub, stoneM, { w0: L, d0: 11, w1: L, d1: 8, y1: 11, steps: 6 });
    storey(sub, { w: L, d: 7, y: 11, h: 4.2, mats, winMat: winM }); hipRoof(sub, { w: L, d: 7, y: 15.2, h: 2.1, over: 1.4, up: 0.5, out: 0.2, mats, gableEnds: false, ridgeFrac: 0.95 });
    const grp = sub.finish(); grp.position.set((x0 + x1) / 2, TOP, (z0 + z1) / 2); grp.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(grp);
  };
  wy(-14, 2, -29, 3); wy(-38, -6, -38, -21); wy(-29, -32, -13, -33); wy(-2, -24, -1, -12);
  b.finish({ group: g });

  // Himeyama hill, city of Himeji around
  const hill = (x, z) => { const d = Math.hypot((x + 15) / 1.25, z + 10); const t = Math.min(1, Math.max(0, (d - 70) / 170)); return TOP * (1 - t * t * (3 - 2 * t)) + fbm2(x / 60, z / 60, 3) * 2.5 * (t > 0 && t < 1 ? 1 : 0); };
  g.add(terrain({ size: 900, seg: 200, heightFn: (x, z) => hill(x, z) - 0.05, layers: { low: 'forest', mid: 'rock', rockSlope: 0.85, lowScale: 2 } }));
  const onSlope = (x, z) => { const h = hill(x, z); return h > 2 && h < TOP - 1; };
  g.add(trees(scatter(1100, { r0: 70, r1: 280, cx: -15, cz: -10, seed: 41, test: onSlope, heightAt: hill }), { kind: 'broadleaf', scale: 1.2 }));
  g.add(trees(scatter(260, { r0: 70, r1: 280, cx: -15, cz: -10, seed: 42, test: onSlope, heightAt: hill }), { kind: 'sakura', scale: 1 }));
  g.add(city({ rInner: 420, rOuter: 2200, block: 55, street: 16, seed: 71, hMin: 8, hMax: 30, tallChance: 0.04, tallMax: 70 }));
  return { group: g, ground: { kind: 'lawn' }, camera: { dist: 190, el: 12, az: 25, target: [-10, TOP + 24, -6], max: 3000 }, focus: new THREE.Box3(new THREE.Vector3(-50, TOP, -45), new THREE.Vector3(20, TOP + 47, 20)), shadowRadius: 160, shadowCenter: new THREE.Vector3(-15, 0, -10), fogDensity: 1 / 4000, personAt: [8, TOP, 22] };
}
