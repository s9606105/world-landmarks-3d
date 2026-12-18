// Great Wall at Badaling (Ming, 1505). Wall ~7.8 m high, 6.5 m wide at the base, 5.8 m walkway, crenellated outer
// parapet (~1.7 m) and a low inner parapet; two-storey watchtowers (~11 m square, ~12 m high) every few hundred metres,
// following the mountain crest. The gate tower "Beimen Suoyao" sits in the pass; the north section climbs to the
// highest tower (~1,015 m a.s.l., ~250 m above the pass).
import * as THREE from 'three';
import { Builder, wallWithOpenings } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hipRoof } from '../lib/jp.js';
import { terrain, trees, scatter, surfaceHeight } from '../lib/env.js';
import { fbm2, ridged2 } from '../lib/noise.js';
import { floodlit } from '../lib/lattice.js';
import { loadDEM, blendCore } from '../lib/dem.js';

// control points: x (east), z (north), crest height above the pass
const CP = [[-1150, 420, 150], [-980, 360, 175], [-820, 240, 128], [-660, 220, 96], [-520, 140, 74], [-380, 110, 52], [-250, 40, 26], [-120, 12, 8], [0, 0, 0],
  [110, -48, 14], [220, -40, 46], [320, -120, 78], [410, -215, 64], [520, -270, 96], [640, -250, 140], [760, -330, 176], [880, -300, 164], [1000, -390, 212], [1130, -430, 250], [1260, -380, 236]];

export async function build() {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(CP.map(([x, z, h]) => new THREE.Vector3(x, h, z)), false, 'centripetal');
  const L = curve.getLength(); const N = Math.round(L / 2);
  const S = curve.getSpacedPoints(N);
  // smooth the crest height a little so the walkway has no kinks
  const crest = S.map((p, i) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const q = S[Math.min(N, Math.max(0, i + k))]; const wt = 5 - Math.abs(k); s += q.y * wt; w += wt; } return s / w; });
  // coarse polyline for distance queries
  const C = []; for (let i = 0; i <= N; i += 5) C.push([S[i].x, S[i].z, crest[i]]);
  const near = (x, z) => {
    let best = 1e9, bh = 0;
    for (let i = 0; i < C.length - 1; i++) {
      const [ax, az, ah] = C[i], [bx, bz, bh2] = C[i + 1]; const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz;
      let t = ((x - ax) * dx + (z - az) * dz) / l2; t = Math.max(0, Math.min(1, t)); const px = ax + dx * t, pz = az + dz * t; const d = (x - px) ** 2 + (z - pz) ** 2;
      if (d < best) { best = d; bh = ah + (bh2 - ah) * t; }
    }
    return [Math.sqrt(best), bh];
  };
  const H = (x, z) => {
    const [d, hr] = near(x, z);
    const ridge = hr - 0.42 * d - 0.0016 * d * d + ridged2(x / 260, z / 260, 3) * 10 * Math.min(1, d / 60);
    const far = Math.min(1, Math.max(0, (d - 60) / 400));
    const base = (fbm2(x / 900, z / 900, 5) * 0.5 + 0.55) * 260 * far + ridged2(x / 500 + 3, z / 500, 4) * 120 * far - 70 + fbm2(x / 120, z / 120, 3) * 8;
    // the pass: valley running roughly north-south through the gate
    const valley = Math.exp(-(((x + z * 0.25) / 90) ** 2)) * 60 * far;
    return Math.max(ridge, base - valley);
  };
  // past ~1.5 km from the wall the hills are the real ones around the pass (Terrarium DEM; pass ≈ the geo point)
  const dem = await loadDEM('great-wall');
  const HL = dem ? blendCore(H, dem.height, { r0: 1450, r1: 2150, cx: 100, cz: -40, datum: dem.height(0, 0) - H(0, 0) }) : H;
  const TS = { size: 4400, seg: 560, heightFn: HL, center: [100, -40] }, Hs = surfaceHeight(TS);
  const ter = terrain({ size: 4400, seg: 560, heightFn: HL, center: [100, -40], layers: { low: 'forest', mid: 'rock', rockSlope: 0.62, lowScale: 1.5 } }); ter.material.color.set(0x8a9878); g.add(ter);

  const b = new Builder();
  const stone = M.stone({ color: '#8f897d', seed: 21, weather: 0.25 });
  const brick = M.brick({ color: '#7d776d', bw: 0.4, bh: 0.1, mortarColor: '#9a958a', phys: 2.6 });
  const walk = M.ground('gravel');
  floodlit(stone, '#ffcf8a', 0.25);
  // frames: tangent, lateral normal
  const T = S.map((p, i) => { const a = S[Math.max(0, i - 1)], c = S[Math.min(N, i + 1)]; return new THREE.Vector3(c.x - a.x, 0, c.z - a.z).normalize(); });
  const Nn = T.map(t => new THREE.Vector3(t.z, 0, -t.x)); // +lateral = outer (north-west) side
  // sweep a profile [[lateral, dy]] along the path; dy relative to crest
  const sweep = (mat, prof, i0 = 0, i1 = N) => {
    const pos = [], uv = [], idx = []; let u = 0;
    const vlen = [0]; for (let k = 1; k < prof.length; k++) vlen.push(vlen[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
    for (let i = i0; i <= i1; i++) {
      if (i > i0) u += S[i].distanceTo(S[i - 1]);
      for (let k = 0; k < prof.length; k++) { const [l, dy] = prof[k]; pos.push(S[i].x + Nn[i].x * l, crest[i] + dy, S[i].z + Nn[i].z * l); uv.push(u, vlen[k]); }
    }
    const P = prof.length; for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < P - 1; k++) { const a = i * P + k, c = a + P; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    b.add(mat, geo, { uv: 'keep' });
  };
  const HW = 7.8;
  // wall body: outer face, inner face (battered), and the walkway on top
  sweep(stone, [[3.3, -4], [2.95, HW]]);
  sweep(stone, [[-2.95, HW], [-3.3, -4]]);
  sweep(walk, [[2.9, HW], [-2.9, HW]]);
  // outer parapet: solid lower part + crenels; inner parapet solid 1.0 m
  sweep(brick, [[2.95, HW], [2.95, HW + 1.0], [2.45, HW + 1.0], [2.45, HW]]);
  sweep(brick, [[-2.45, HW], [-2.45, HW + 1.0], [-2.95, HW + 1.0], [-2.95, HW]]);
  // merlons (with loopholes as darker inset) every 2.6 m
  { const ms = []; let acc = 0; for (let i = 1; i <= N; i++) { acc += S[i].distanceTo(S[i - 1]); if (acc >= 2.6) { acc = 0; const m = new THREE.Matrix4().makeBasis(Nn[i], new THREE.Vector3(0, 1, 0), T[i]); m.setPosition(S[i].x + Nn[i].x * 2.7, crest[i] + HW + 1.0, S[i].z + Nn[i].z * 2.7); ms.push(m); } }
    const mg = new THREE.BoxGeometry(0.5, 0.85, 1.7); mg.translate(0, 0.425, 0); b.inst(brick, mg, ms);
    const hole = new THREE.BoxGeometry(0.52, 0.22, 0.22); hole.translate(0, 0.45, 0); b.inst(M.plain(0x2a2622), hole, ms); }
  // steps where the walkway is steep
  { const ms = []; let last = crest[0]; for (let i = 1; i <= N; i++) { const sl = Math.abs(crest[Math.min(N, i + 2)] - crest[Math.max(0, i - 2)]) / 8; if (sl < 0.1) { last = crest[i]; continue; } if (Math.abs(crest[i] - last) >= 0.28) { last = crest[i]; const m = new THREE.Matrix4().makeBasis(Nn[i], new THREE.Vector3(0, 1, 0), T[i]); m.setPosition(S[i].x, crest[i] + HW, S[i].z); ms.push(m); } }
    const sg = new THREE.BoxGeometry(5.0, 0.3, 0.75); sg.translate(0, 0.06, 0); b.inst(M.stone({ color: '#9b958a', seed: 23 }), sg, ms); }
  // ---- watchtowers
  const roofMats = { roof: M.roof('#5a5a58', { pitch: 0.3, course: 0.3 }), under: M.wood('#5c4a38'), fascia: M.wood('#4a3a2c'), ridge: M.plain(0x3b3b3a), wall: brick };
  const towerAt = []; { let acc = 0; for (let i = 1; i <= N; i++) { acc += S[i].distanceTo(S[i - 1]); if (acc > 175 && i > 40 && i < N - 20 && Math.abs(i - Math.round(N * 0.49)) > 40) { acc = 0; towerAt.push(i); } } }
  const dark = M.plain(0x1f1c19);
  for (const [n, i] of towerAt.entries()) {
    const grp = new Builder(); const m = new THREE.Matrix4().makeBasis(Nn[i], new THREE.Vector3(0, 1, 0), T[i]); m.setPosition(S[i].x, crest[i], S[i].z);
    const tw = 11 + (n % 3) * 1.2, th = 12;
    grp.box(stone, tw + 0.8, th - 5, tw + 0.8, 0, -4, 0);
    grp.box(brick, tw, 6.5, tw, 0, th - 9, 0);
    for (const [dx, dz, rot] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]) for (let k = -1; k <= 1; k++) {
      const o = k * tw * 0.3; grp.box(dark, rot ? 1.2 : 0.3, 2.0, rot ? 0.3 : 1.2, dx * tw / 2 + (rot ? o : 0), th - 6.2, dz * tw / 2 + (rot ? 0 : o));
    }
    grp.box(brick, tw + 0.4, 0.4, tw + 0.4, 0, th - 2.5, 0);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { const t = -tw / 2 + 0.6 + j * (tw - 1.2) / 5; const [x, z] = [[t, tw / 2], [t, -tw / 2], [tw / 2, t], [-tw / 2, t]][k]; grp.box(brick, 1.1, 1.6, 1.1, x * 0.97, th - 2.1, z * 0.97); }
    if (n % 2 === 1) { grp.box(brick, tw * 0.45, 2.6, tw * 0.35, 0, th - 2.1, 0); hipRoof(grp, { w: tw * 0.45, d: tw * 0.35, y: th + 0.5, h: 1.8, over: 0.8, up: 0.25, out: 0.1, pow: 1.3, mats: roofMats, gableEnds: true }); }
    { const sub = grp.finish(); sub.applyMatrix4(m); g.add(sub); }
  }
  // ---- gate tower in the pass (Beimen Suoyao)
  { const i = Math.round(N * 0.49); const m = new THREE.Matrix4().makeBasis(Nn[i], new THREE.Vector3(0, 1, 0), T[i]); m.setPosition(S[i].x, crest[i], S[i].z);
    const gb = new Builder();
    const gate = wallWithOpenings(20, 9, 16, [{ x: 0, w: 5.2, h: 7.2, arch: true }]); gate.rotateY(Math.PI / 2); gate.translate(0, -1, 0); gb.add(stone, gate);
    // the gate body is 16 m through (x, across the wall) by 20 m wide (z) after the rotation; keep the top and the doors on it
    gb.box(brick, 16, 1.6, 20, 0, 8, 0);
    gb.box(dark, 0.2, 7.0, 5.0, 8.05, -1, 0); gb.box(dark, 0.2, 7.0, 5.0, -8.05, -1, 0);
    gb.box(M.stone({ color: '#d8d0bf', seed: 3 }), 0.15, 1.4, 4.2, 8.1, 6.6, 0); // name tablet
    for (let j = 0; j < 7; j++) for (const s of [-1, 1]) gb.box(brick, 1.0, 1.6, 1.4, s * 7.6, 9.6, -9 + j * 3);
    { const sub = gb.finish(); sub.applyMatrix4(m); g.add(sub); } }

  b.finish({ group: g });
  // vegetation: dense scrub forest on the slopes, keep the wall clear
  const okTree = (x, z) => near(x, z)[0] > 9;
  g.add(trees(scatter(5000, { r0: 0, r1: 1500, seed: 61, cx: 100, cz: -40, test: okTree, heightAt: (x, z) => Hs(x, z) - 0.2 }), { kind: 'broadleaf', scale: 1.3, color: 0x3f5f28 }));
  g.add(trees(scatter(1400, { r0: 0, r1: 1500, seed: 62, cx: 100, cz: -40, test: okTree, heightAt: (x, z) => Hs(x, z) - 0.2 }), { kind: 'conifer', scale: 0.8 }));

  const tgt = curve.getPointAt(0.62);
  return {
    group: g, ground: null,
    camera: { dist: 620, el: 11, az: 150, target: [tgt.x, tgt.y + 10, tgt.z], max: 3200, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-300, -10, -400), new THREE.Vector3(800, 220, 100)),
    shadowRadius: 900, fogDensity: 1 / 3200, personAt: [S[Math.round(N * 0.47)].x, crest[Math.round(N * 0.47)] + HW, S[Math.round(N * 0.47)].z],
  };
}
