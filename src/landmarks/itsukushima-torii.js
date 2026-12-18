import { floodlit } from '../lib/lattice.js';
// Itsukushima Shrine's Great Torii (O-torii, 1875; restored 2022): ryōbu-style, 16.6 m tall, kasagi 24.2 m long,
// main camphor pillars ~10 m in girth set 10.9 m apart, four auxiliary pillars; stands free in the tidal bay.
// Behind it: the shrine's vermilion halls and corridors on piers, and Mount Misen (535 m).
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hipRoof } from '../lib/jp.js';
import { terrain, trees, scatter } from '../lib/env.js';
import { fbm2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const verm = floodlit(M.lacquer('#b52c18', { roughness: 0.55 }), 0xff6a30, 0.6);
  const black = M.lacquer('#1b1817', { roughness: 0.5 });
  const plaque = M.plain(0x1b2a3a, { roughness: 0.5 });
  const goldM = M.gold('#d9b046');
  const H = 16.6, span = 10.9;
  // main pillars (slightly tapered, natural camphor trunk ~3.1 m dia at foot)
  for (const s of [-1, 1]) b.add(verm, lathe([[1.62, 0], [1.55, 1], [1.42, 9], [1.35, 14.6]], 32).translate(s * span / 2, 0, 0), { uv: 'keep' });
  // auxiliary pillars (ryōbu), in front of and behind each main pillar, with tiny gabled caps
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const x = s * span / 2, z = f * 5.1;
    b.add(verm, lathe([[0.62, 0], [0.55, 9.2]], 20).translate(x, 0, z), { uv: 'keep' });
    b.box(black, 1.7, 0.45, 1.7, x, 9.2, z); b.box(black, 1.2, 0.35, 1.2, x, 9.65, z);
    // nuki between main and auxiliary pillars
    b.box(verm, 0.5, 0.75, 5.1, x, 7.4, f * 2.55); b.box(verm, 0.45, 0.55, 5.1, x, 3.0, f * 2.55);
  }
  // nuki (tie beam) through the main pillars, projecting
  b.box(verm, 17.6, 1.35, 1.0, 0, 11.3, 0);
  // kasagi + shimaki: lintel curved upward at both ends (sori), shimaki black on top
  const kasagi = (y0, h, d, len, rise, mat) => {
    const s = new THREE.Shape(); const N = 40; const top = [], bot = [];
    for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1; const lift = rise * Math.pow(Math.abs(t), 2.6); top.push([t * len / 2, y0 + h + lift]); bot.push([t * len / 2 * (1 - 0.02), y0 + lift * 0.9]); }
    s.moveTo(...bot[0]); bot.forEach(p => s.lineTo(...p)); for (let i = top.length - 1; i >= 0; i--) s.lineTo(...top[i]); s.lineTo(...bot[0]);
    const g2 = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }); g2.translate(0, 0, -d / 2); b.add(mat, g2);
  };
  kasagi(14.6, 1.0, 1.9, 23.6, 1.1, verm);
  kasagi(15.6, 0.95, 2.1, 24.2, 1.15, black);
  // ends of kasagi capped with gilded metal
  for (const s of [-1, 1]) b.box(goldM, 0.12, 1.6, 2.15, s * 12.1, 15.85, 0);
  // gakuzuka (strut) and plaque between nuki and kasagi
  b.box(verm, 0.9, 3.3, 0.9, 0, 12.0, 0);
  b.box(plaque, 2.2, 3.1, 0.25, 0, 12.0, 0.55); b.box(goldM, 2.5, 3.4, 0.12, 0, 11.85, 0.48);
  // pillar footings (rocks and stones placed against the base)
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(M.stone({ color: '#7a756c', seed: 3 }), new THREE.DodecahedronGeometry(0.6 + (i % 3) * 0.15).translate(s * span / 2 + Math.cos(a) * 2, 0.1, Math.sin(a) * 2)); }

  // ---- Shrine on piers ~200 m inland ----
  const wood = M.wood('#5a3e2a');
  const bark = M.roof('#5a4a3c', { pitch: 0.12, course: 0.2, var: 0.18 }); // hiwadabuki (cypress bark)
  const white = M.plaster('#f0ece3');
  const smats = { roof: bark, under: verm, fascia: white, ridge: M.plain(0x3a3028), wall: verm };
  const pierY = 1.8;
  const hall = (x, z, w, d, h, rh, rot = 0) => {
    const sub = new Builder();
    sub.box(wood, w + 2, 0.5, d + 2, 0, pierY, 0);
    for (let i = 0; i <= Math.floor(w / 3); i++) for (const s of [-1, 1]) sub.box(verm, 0.35, h, 0.35, -w / 2 + i * w / Math.floor(w / 3), pierY + 0.5, s * d / 2);
    sub.box(white, w - 0.6, h * 0.55, d - 0.6, 0, pierY + 0.5, 0);
    hipRoof(sub, { w, d, y: pierY + 0.5 + h, h: rh, over: 1.8, up: 0.5, out: 0.3, pow: 1.5, mats: smats, gableEnds: true, ridgeFrac: 0.7, ridgeH: 0.5 });
    const grp = sub.finish(); grp.position.set(x, 0, z); grp.rotation.y = rot; g.add(grp);
  };
  hall(0, -190, 24, 12, 5.2, 4.2); // haiden / honden
  hall(0, -165, 14, 9, 4.2, 3.2); // haraiden
  hall(0, -128, 16, 14, 1.2, 2.0); // hirabutai / stage (low)
  hall(-60, -175, 12, 8, 4, 3); hall(60, -175, 12, 8, 4, 3);
  // corridors (kairō) on piers: long low covered walkways
  const corridor = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0); const sub = new Builder();
    sub.box(wood, L, 0.4, 4.4, 0, pierY, 0);
    for (let i = 0; i <= L / 2.4; i++) for (const s of [-1, 1]) sub.box(verm, 0.25, 3.2, 0.25, -L / 2 + i * 2.4, pierY + 0.4, s * 1.9);
    hipRoof(sub, { w: L, d: 4, y: pierY + 3.6, h: 1.6, over: 0.6, up: 0, out: 0, pow: 1.2, mats: smats, gableEnds: false, ridgeFrac: 0.95, ridgeH: 0.3 });
    const grp = sub.finish(); grp.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); grp.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(grp);
  };
  corridor(-120, -150, -10, -150); corridor(10, -150, 120, -150); corridor(-120, -150, -140, -200); corridor(120, -150, 140, -200);
  corridor(-140, -200, -60, -205); corridor(60, -205, 140, -200);
  // piers under the shrine
  const pier = M.concrete('#6b655c');
  for (let x = -136; x <= 136; x += 6) for (let z = -208; z <= -120; z += 6) if (Math.abs(z + 150) < 3 || Math.abs(x) < 20 || (z < -170 && Math.abs(x) < 70)) b.box(pier, 0.5, pierY, 0.5, x, 0, z);
  b.finish({ group: g });

  // Miyajima: forested hills rising to Mt Misen (535 m) ~2 km behind the shrine; sea in front
  const hill = (x, z) => {
    const d = z + 230; if (d > 0) return -6 + Math.max(0, -d) * 0; // sea floor in front
    const t = Math.min(1, -d / 2200);
    return -3 + 535 * Math.pow(Math.sin(t * Math.PI / 2), 1.4) * (0.75 + 0.25 * Math.cos(x / 1800)) + fbm2(x / 400, z / 400, 4) * 60 * t + fbm2(x / 90, z / 90, 3) * 6;
  };
  const land = terrain({ size: 7000, seg: 320, center: [0, -2600], heightFn: (x, z) => Math.max(-6, hill(x, z)), layers: { low: 'forest', mid: 'rock', rockSlope: 0.75, lowScale: 3 } });
  g.add(land);
  // shore strip under the shrine
  const shore = new THREE.Mesh(new THREE.BoxGeometry(600, 4, 120), M.ground('sand')); shore.position.set(0, -2.6, -250); shore.receiveShadow = true; g.add(shore);
  g.add(trees(scatter(1400, { r0: 0, r1: 1800, cx: 0, cz: -900, seed: 17, test: (x, z) => z < -250, heightAt: (x, z) => Math.max(-6, hill(x, z)) }), { kind: 'conifer', scale: 1.4 }));
  g.add(trees(scatter(300, { r0: 0, r1: 600, cx: 0, cz: -500, seed: 18, test: (x, z) => z < -240, heightAt: (x, z) => Math.max(-6, hill(x, z)) }), { kind: 'broadleaf', scale: 1.3 }));
  return { group: g, ground: null, water: { size: 9000, y: 0.4, color: 0x2a4b56, distortion: 1.2 }, camera: { dist: 70, el: 6, az: 15, target: [0, 9, -10], max: 2500 }, focus: new THREE.Box3(new THREE.Vector3(-13, 0, -6), new THREE.Vector3(13, 17, 6)), shadowRadius: 260, shadowCenter: new THREE.Vector3(0, 0, -100), fogDensity: 1 / 4000, personAt: [7, 0.4, 6] };
}
