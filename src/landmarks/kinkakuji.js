// Kinkaku-ji (Rokuon-ji) Golden Pavilion, Kyoto (rebuilt 1955): 3 storeys, 12.5 m to the ridge, gilded phoenix on top.
// 1F Hōsui-in (shinden style, plain wood, white shutters), 2F Chōon-dō (buke style, gold leaf), 3F Kukkyō-chō (Zen style,
// gold leaf, cusped katōmado windows). Cypress-shingle roofs. Stands at the edge of the Kyōko-chi mirror pond.
import * as THREE from 'three';
import { Builder, asianRoof, rectRoofRings, tube } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { hipRoof } from '../lib/jp.js';
import { terrain, trees, scatter } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  // floodlit at night (as at the autumn light-ups): without it the pavilion was a black shape against lit houses
  const goldM = floodlit(M.gold('#e7bb4c', { roughness: 0.25 }), 0xffc864, 0.55);
  const wood = M.wood('#6a4b33');
  const shutter = M.plaster('#ece6d8');
  const shingle = M.roof('#4a3f37', { pitch: 0.09, course: 0.12, var: 0.2 });
  const under = M.wood('#5c4330');
  const rmats = { roof: shingle, under, fascia: goldM, ridge: M.plain(0x2e2824), wall: goldM };
  const y0 = 0.9; // raised floor above the pond
  // platform/stone base
  b.box(M.stone({ color: '#8a8478', seed: 6 }), 16.2, y0, 13.4, 0, -0.6, 0);
  // ---- 1F (Hōsui-in): 13.9 x 11.0, plain wood posts, white shitomido shutters, open veranda
  const W1 = 13.9, D1 = 11.0, H1 = 3.5;
  b.box(wood, W1 + 1.6, 0.25, D1 + 1.6, 0, y0, 0);
  const posts = (w, d, y, h, mat, r = 0.13) => { const nx = Math.round(w / 2.3), nz = Math.round(d / 2.3); for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) b.box(mat, r * 2, h, r * 2, -w / 2 + i * w / nx, y, s * d / 2); for (let i = 1; i < nz; i++) for (const s of [-1, 1]) b.box(mat, r * 2, h, r * 2, s * w / 2, y, -d / 2 + i * d / nz); };
  posts(W1, D1, y0 + 0.25, H1, wood);
  b.box(shutter, W1 - 2.3, H1 * 0.85, D1 - 0.6, 0.6, y0 + 0.25, 0);
  b.box(M.plain(0x1d1a17), 2.2, H1 * 0.85, D1 - 0.8, -W1 / 2 + 1.4, y0 + 0.25, 0); // open bay
  b.box(wood, W1 + 0.4, 0.45, D1 + 0.4, 0, y0 + 0.25 + H1, 0);
  // fishing pavilion (Sosei) jutting west over the water
  b.box(wood, 4, 0.25, 3, -W1 / 2 - 2.6, y0, 2.5); posts(4, 3, y0 + 0.25, 2.6, wood, 0.08); 
  // first roof (between 1F and 2F) — skirt roof around the 2F
  hipRoof(b, { w: W1, d: D1, y: y0 + 0.7 + H1, h: 1.6, over: 1.7, up: 0.45, out: 0.25, pow: 1.35, mats: { ...rmats, fascia: wood }, gableEnds: false, ridgeFrac: 0.6 });
  // ---- 2F (Chōon-dō): gilded walls and balcony, 11.0 x 8.8
  const W2 = 11.2, D2 = 8.8, y2 = y0 + H1 + 1.7, H2 = 3.0;
  b.box(goldM, W2, H2, D2, 0, y2, 0);
  b.box(goldM, W2 + 1.8, 0.2, D2 + 1.8, 0, y2 + 0.05, 0); // balcony floor
  for (const [len, ax] of [[W2 + 1.8, 'z'], [D2 + 1.8, 'x']]) for (const s of [-1, 1]) {
    b.add(goldM, new THREE.BoxGeometry(ax === 'z' ? len : 0.1, 0.1, ax === 'z' ? 0.1 : len).translate(ax === 'z' ? 0 : s * (W2 / 2 + 0.9), y2 + 0.95, ax === 'z' ? s * (D2 / 2 + 0.9) : 0));
    const n = Math.round(len / 0.7); for (let i = 0; i <= n; i++) { const t = i / n * len - len / 2; b.add(goldM, new THREE.BoxGeometry(0.06, 0.8, 0.06).translate(ax === 'z' ? t : s * (W2 / 2 + 0.9), y2 + 0.55, ax === 'z' ? s * (D2 / 2 + 0.9) : t)); }
  }
  // dark window lattice panels on 2F
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) b.box(M.plain(0x2c2318), 1.3, 1.6, 0.06, i * 2.1, y2 + 0.9, s * (D2 / 2 + 0.02));
  // 2F roof
  hipRoof(b, { w: W2, d: D2, y: y2 + H2, h: 1.9, over: 1.8, up: 0.6, out: 0.3, pow: 1.45, mats: rmats, gableEnds: false, ridgeFrac: 0.55 });
  // ---- 3F (Kukkyō-chō): 7.3 m square, gold inside and out, katōmado (bell) windows
  const W3 = 7.0, y3 = y2 + H2 + 1.75, H3 = 2.7;
  b.box(goldM, W3, H3, W3, 0, y3, 0);
  b.box(goldM, W3 + 1.4, 0.2, W3 + 1.4, 0, y3 + 0.05, 0);
  const bell = new THREE.Shape(); bell.moveTo(-0.55, 0); bell.lineTo(0.55, 0); bell.lineTo(0.55, 0.8); bell.quadraticCurveTo(0.55, 1.2, 0.25, 1.35); bell.quadraticCurveTo(0, 1.55, 0, 1.7); bell.quadraticCurveTo(0, 1.55, -0.25, 1.35); bell.quadraticCurveTo(-0.55, 1.2, -0.55, 0.8); bell.lineTo(-0.55, 0);
  const bellG = new THREE.ExtrudeGeometry(bell, { depth: 0.08, bevelEnabled: false });
  for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4().makeRotationY(k * Math.PI / 2); for (const x of [-1.8, 1.8]) b.add(M.plain(0x2a2016), bellG.clone().translate(x, y3 + 0.5, W3 / 2 - 0.02), { matrix: m }); }
  // pyramidal (hōgyō) roof with strong upturn
  const { eave, ridge } = rectRoofRings(W3 + 4.0, W3 + 4.0, { ridgeLen: 0.25, ridgeW: 0.25 });
  const r = asianRoof({ eave, ridge, y0: y3 + H3, h: 2.6, pow: 1.6, up: 0.75, out: 0.35, sub: 12, tSteps: 14, thick: 0.4 });
  b.add(shingle, r.top, { uv: 'keep' }); b.add(under, r.under, { uv: 'keep' }); b.add(goldM, r.fascia, { uv: 'keep' });
  for (const hp of r.hips) b.add(rmats.ridge, tube(hp, 0.13, 16, 6));
  // golden phoenix (hōō) on top
  const pt = y3 + H3 + 2.6;
  b.box(goldM, 0.5, 0.5, 0.5, 0, pt, 0);
  const body = new THREE.SphereGeometry(0.32, 12, 10).scale(0.8, 1, 1.5).translate(0, pt + 1.0, 0); b.add(goldM, body);
  b.add(goldM, tube([[0, pt + 0.5, 0], [0, pt + 0.8, 0]], 0.12, 4, 6));
  b.add(goldM, tube([[0, pt + 1.1, 0.4], [0, pt + 1.45, 0.55], [0, pt + 1.55, 0.75]], 0.08, 8, 6)); // neck/head
  for (const s of [-1, 1]) { const wing = new THREE.BoxGeometry(0.05, 0.75, 0.7); wing.rotateZ(s * 0.6); wing.translate(s * 0.4, pt + 1.35, -0.05); b.add(goldM, wing); }
  b.add(goldM, tube([[0, pt + 1.0, -0.4], [0, pt + 1.4, -0.9], [0, pt + 1.95, -1.05]], 0.09, 10, 6)); // tail
  b.finish({ group: g });

  // Kyōko-chi pond in front (south), wooded Kinugasa hills behind; islands with pines
  const ground = (x, z) => {
    const inPond = (x / 75) ** 2 + ((z - 40) / 48) ** 2;
    let y = inPond < 1 ? -1.6 : 0.2 + Math.max(0, -z - 30) * 0.08 + fbm2(x / 120, z / 120, 3) * 3;
    for (const [ix, iz, ir] of [[-25, 40, 9], [18, 52, 7], [40, 30, 4], [-45, 62, 5]]) { const d = Math.hypot(x - ix, z - iz); if (d < ir) y = Math.max(y, 0.6 * (1 - d / ir) + 0.2); }
    if (Math.abs(x) < 10 && z > -9 && z < 9) y = Math.min(y, -1.6);
    return y + Math.max(0, -z - 160) * 0.25;
  };
  g.add(terrain({ size: 1600, seg: 256, heightFn: ground, layers: { low: 'lawn', mid: 'forest', rockSlope: 0.12, lowScale: 1 } }));
  const isl = [[-25, 40], [18, 52], [40, 30], [-45, 62]];
  g.add(trees(isl.flatMap(([x, z]) => [[x, ground(x, z), z], [x + 2, ground(x + 2, z), z + 1]]), { kind: 'conifer', scale: 0.7 }));
  const offPond = (x, z) => (x / 80) ** 2 + ((z - 40) / 53) ** 2 > 1 && Math.hypot(x, z) > 16;
  g.add(trees(scatter(700, { r0: 18, r1: 520, seed: 31, test: offPond, heightAt: ground }), { kind: 'broadleaf', scale: 1.15 }));
  g.add(trees(scatter(400, { r0: 30, r1: 600, seed: 32, test: (x, z) => offPond(x, z) && z < -10, heightAt: ground }), { kind: 'conifer', scale: 1.3 }));
  return { group: g, ground: null, water: { size: 220, y: -0.4, x: 0, z: 40, color: 0x26393a, distortion: 0.25 }, camera: { dist: 48, el: 5, az: 20, target: [0, 6, 0], max: 900 }, focus: new THREE.Box3(new THREE.Vector3(-9, 0, -8), new THREE.Vector3(9, 13, 8)), shadowRadius: 60, fogDensity: 1 / 1500, personAt: [4, 1.15, 7.2] };
}
