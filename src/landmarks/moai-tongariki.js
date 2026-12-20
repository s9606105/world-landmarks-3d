// Ahu Tongariki, Rapa Nui (Easter Island) — the largest ceremonial platform: 15 moai on an ahu about 100 m long, restored
// 1992–1996 after the 1960 tsunami. The statues (tuff from Rano Raraku) stand 5.6–8.7 m (the tallest ~86 t) with their
// backs to the Pacific, facing inland toward Rano Raraku. One wears a pukao (red scoria topknot). Paved ramp (tahua) in
// front, boulder seawall behind; a lone "travelling moai" stands near the entrance.
// Authoring frame: the ahu runs along z; moai face +x (inland); the sea is at −x.
import * as THREE from 'three';
import { Builder, loft, merge } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { terrain, surfaceHeight, scatter } from '../lib/env.js';
import { fbm2, rng } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(1992);
  const tuff = floodlit(M.ground('rock', { c0: '#8f8170', c1: '#a59684', c2: '#71655a', freq: 9 }), 0xffd2a0, 0.7);
  const ahuM = M.stone({ color: '#857c72', bw: 1.1, bh: 0.7, cols: 2, mortar: 0.01, weather: 0.4, seed: 32 });
  const scoria = M.stone({ color: '#9a4b33', bw: 1, bh: 1, cols: 1, mortar: 0.0, weather: 0.5, seed: 33 });
  const lava = M.stone({ color: '#3d3936', bw: 0.8, bh: 0.6, cols: 1, mortar: 0.0, weather: 0.6, seed: 34 });

  // terrain: grassy coastal plain rising inland toward Rano Raraku (≈1.6 km NW, 160 m); rocky shore at −x
  const h = (x, z) => {
    const coast = -38 + fbm2(z / 120, 0.3, 3) * 10;
    const near = Math.min(1, Math.max(0, (Math.hypot(x, z * 0.6) - 60) / 140));
    let y = 3.2 + x * 0.012 + fbm2(x / 160, z / 160, 4) * 3.5 * near;
    const rr = Math.hypot(x - 1300, z + 900); y += 150 * Math.exp(-Math.pow(rr / 520, 2)) - 60 * Math.exp(-Math.pow(rr / 230, 2)); // Rano Raraku crater cone
    if (x < coast) y -= (coast - x) * 0.32 + 1.5;
    return y;
  };
  const S = 3600, SEG = 360, C = [1000, -300];
  const ter = terrain({ size: S, seg: SEG, heightFn: h, layers: { low: 'grass', mid: 'volcanic', rockSlope: 0.32, lowScale: 1.5 }, center: C });
  ter.material.color.set(0xd8e0b0); g.add(ter);
  const surf = surfaceHeight({ size: S, seg: SEG, heightFn: h, center: C });
  // the ahu: 100 m long, ~4 m tall facing wall of fitted basalt; paved tahua ramp sloping inland
  const L = 100, AH = 4.2, base = 2.6;
  b.box(ahuM, 8.5, AH + base, L, 0, -base + 0.6, 0);
  for (const s of [-1, 1]) b.box(ahuM, 14, AH * 0.75 + base, 16, -2, -base + 0.6, s * (L / 2 + 7)); // wings
  b.add(M.ground('gravel', { c0: '#5f5a52', c1: '#706a60', c2: '#4e4a44' }), loft([{ y: 1, poly: [[4, -L / 2 + 2], [9, -L / 2 + 2], [9, L / 2 - 2], [4, L / 2 - 2]] }, { y: 3.75, poly: [[4, -L / 2 + 2], [9, -L / 2 + 2], [9, L / 2 - 2], [4, L / 2 - 2]] }], { caps: 'top' }));
  // seawall boulders behind
  const bm = []; const bg = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 160; i++) { const z = -L / 2 - 8 + R() * (L + 16), x = -6 - R() * 18; const s = 0.6 + R() * 1.3; bm.push(new THREE.Matrix4().compose(new THREE.Vector3(x, surf(x, z) - 0.3 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)), new THREE.Vector3(s * 1.3, s * 0.8, s))); }
  b.inst(lava, bg, bm);
  // 15 moai; heights from the restoration survey (tallest near the middle-left), slight variation in lean and yaw
  const hs = [5.6, 6.4, 7.0, 6.6, 7.4, 8.1, 8.7, 7.9, 7.2, 6.9, 7.6, 6.2, 6.8, 5.9, 6.0];
  for (let i = 0; i < 15; i++) {
    const z = -L / 2 + 6 + i * (L - 12) / 14; const geo = moai(hs[i], R);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(0.6, AH + 0.6, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (R() - 0.5) * 0.12, (R() - 0.5) * 0.03)), new THREE.Vector3(1, 1, 1));
    b.add(tuff, geo, { matrix: m });
    if (i === 5) { const p = new THREE.CylinderGeometry(1.15, 1.25, 1.5, 24).translate(0, hs[i] * 1.0 + 0.62, 0).applyMatrix4(m); b.add(scoria, p); }
  }
  // the travelling moai near the entrance
  const tx = 70, tz = 75; b.add(tuff, moai(4.2, R), { matrix: new THREE.Matrix4().compose(new THREE.Vector3(tx, surf(tx, tz) - 0.3, tz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.6, 0)), new THREE.Vector3(1, 1, 1)) });
  // toppled pukao lying on the field
  for (const [x, z] of [[22, -58], [26, -61], [19, 62]]) b.add(scoria, new THREE.CylinderGeometry(0.95, 1.05, 1.3, 20).rotateX(Math.PI / 2).rotateY(R() * 3).translate(x, surf(x, z) + 0.8, z));
  b.finish({ group: g });
  // scattered lava stones in the grass
  const st = scatter(260, { r0: 30, r1: 600, seed: 9, test: (x) => x > -30, heightAt: surf });
  const sm = st.map(([x, y, z]) => { const s = 0.2 + R() * 0.6; return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, 0)), new THREE.Vector3(s, s * 0.6, s)); });
  const im = new THREE.InstancedMesh(bg, lava, sm.length); sm.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; g.add(im);
  return {
    group: g, ground: null,
    water: { size: 30000, x: -15000 - 38, y: 0, color: 0x1d4c66, distortion: 2.2, wave: 2.2 },
    camera: { dist: 92, el: 6, az: 76, target: [2, 8, 0], min: 6, max: 4000, portrait: { dist: 105, el: 7, az: 76, target: [2, 8, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-6, 0, -52), new THREE.Vector3(6, 14, 52)), shadowRadius: 160, fogDensity: 1 / 5000, personAt: [12, 1, 8], nightBoost: 2,
  };
}

// One moai, base at y=0 facing +x, total height h (torso buried to the hips as on the ahu).
function moai(h, R) {
  const s = h / 8; const parts = [];
  // torso: rounded rectangles from hips up to the shoulders and neck
  const rr = (w, d, r = 0.35) => { const p = []; const n = 6; for (const [cx, cz, a0] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, Math.PI / 2], [-w / 2 + r, -d / 2 + r, Math.PI], [w / 2 - r, -d / 2 + r, Math.PI * 1.5]]) for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return p; };
  // x = depth (front at +x), z = width
  parts.push(loft([{ y: 0, poly: rr(2.0, 2.9, 0.7) }, { y: 1.6, poly: rr(1.95, 3.0, 0.75) }, { y: 3.0, poly: rr(1.75, 2.75, 0.7) }, { y: 3.55, poly: rr(1.45, 2.2, 0.55) }, { y: 3.8, poly: rr(1.4, 1.9, 0.5) }], { caps: 'both' }));
  // head: tall, flat-topped, slightly forward, heavy brow
  const head = loft([{ y: 3.7, poly: rr(1.55, 1.85, 0.45) }, { y: 5.2, poly: rr(1.7, 1.95, 0.45) }, { y: 6.6, poly: rr(1.75, 1.95, 0.4) }, { y: 7.75, poly: rr(1.6, 1.75, 0.35) }, { y: 8.0, poly: rr(1.4, 1.6, 0.3) }], { caps: 'both' });
  head.translate(0.15, 0, 0); parts.push(head);
  parts.push(new THREE.BoxGeometry(0.42, 0.42, 1.75).translate(1.05, 6.85, 0)); // brow ridge
  const nose = new THREE.CylinderGeometry(0.02, 0.42, 1.75, 4, 1).rotateY(Math.PI / 4).scale(1.3, 1, 0.75).translate(1.18, 5.9, 0); parts.push(nose); // long nose
  parts.push(new THREE.BoxGeometry(0.35, 0.2, 0.9).translate(1.08, 4.85, 0)); // pursed upper lip
  parts.push(new THREE.BoxGeometry(0.4, 0.55, 1.2).translate(1.0, 4.2, 0)); // jutting chin
  for (const z of [-1, 1]) parts.push(new THREE.BoxGeometry(0.42, 2.4, 0.22).translate(0.15, 5.9, z * 1.0)); // long ears
  for (const z of [-1, 1]) { // arms down the sides, hands meeting over the belly
    parts.push(new THREE.BoxGeometry(0.4, 2.2, 0.28).rotateX(z * 0.08).translate(0.4, 2.2, z * 1.42));
    parts.push(new THREE.BoxGeometry(0.28, 0.3, 1.0).translate(0.95, 1.15, z * 0.78));
  }
  const g = merge(parts); g.scale(s, s, s);
  // weathering: small random dents so no two statues match
  const p = g.attributes.position; const k = R() * 100;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = fbm2(y * 0.9 + k, z * 0.9 + x * 0.5, 3) * 0.06 * s; p.setX(i, x + n); p.setZ(i, z + n * 0.5); }
  g.computeVertexNormals(); return g;
}
