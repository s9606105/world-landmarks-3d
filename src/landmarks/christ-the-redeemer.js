// Christ the Redeemer — Corcovado summit (710 m a.s.l.), Rio de Janeiro. Statue 30 m on an 8 m pedestal (38 m total),
// arm span 28 m, head 3.75 m. Reinforced concrete clad in pale soapstone mosaic. Art Deco robe with vertical pleats,
// waist cord, Sacred Heart relief, open palms. Platform levels, Sugarloaf (396 m) and Guanabara Bay below.
// Local origin = top of the summit terrace; sea level is y = -704.
import * as THREE from 'three';
import { Builder, prism, rectPoly, regPoly, loft, tube } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2, ridged2 } from '../lib/noise.js';

const SEA = -704;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- landscape ----------
function hill(x, z, cx, cz, h, r, p = 1.6, sx = 1, sz = 1) { const d = Math.hypot((x - cx) / sx, (z - cz) / sz) / r; return d >= 1 ? 0 : h * Math.pow(1 - d, p); }
function waterMask(x, z) {
  // 1 = open water (Atlantic south, Guanabara Bay east, Lagoa lagoon)
  let w = 0;
  w = Math.max(w, smooth(-3900, -4500, z + 220 * Math.sin(x / 900)));
  w = Math.max(w, smooth(2300, 2900, x + 300 * Math.sin(z / 700)) * smooth(-4800, -3600, z) * (1 - smooth(5200, 5600, z)) );
  w = Math.max(w, 1 - smooth(380, 520, Math.hypot((x + 900) / 1.25, z + 1700)));
  return w;
}
function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  // Corcovado: sheer granite toward the south/east (−z, +x), long ridge toward the Tijuca massif (north-west, +z/−x)
  const front = smooth(0.2, -0.9, Math.sin(ang)); // 1 when facing −z
  const R = 900 - 380 * front + 120 * fbm2(Math.cos(ang) * 2, Math.sin(ang) * 2, 3);
  let y = SEA + 704 * Math.pow(Math.max(0, 1 - d / R), 1.25 + 0.9 * front);
  // ridge to Tijuca and the forest massif behind
  const along = (x * -0.6 + z * 0.8), across = (x * 0.8 + z * 0.6);
  { const rf = smooth(-200, 1400, along) * Math.exp(-((across / (900 + along * 0.25)) ** 2)); y = Math.max(y, SEA + rf * (520 + 260 * Math.sin(along / 1500) + 90 * ridged2(x / 700, z / 700, 4))); }
  y = Math.max(y, SEA + hill(x, z, -3900, 2600, 1020, 2600, 1.3)); // Pico da Tijuca
  y = Math.max(y, SEA + hill(x, z, -1900, -2900, 840, 1000, 1.5, 1.5, 1)); // Dois Irmãos / Gávea side ridges (generic)
  // Sugarloaf (Pão de Açúcar) + Urca
  y = Math.max(y, SEA + 410 * Math.pow(Math.max(0, 1 - Math.hypot((x - 2450) / 1.25, z + 3750) / 300), 0.55));
  y = Math.max(y, SEA + 225 * Math.pow(Math.max(0, 1 - Math.hypot(x - 2000, (z + 3550) / 1.3) / 330), 0.75));
  // lowlands with gentle noise, then carve water
  const land = SEA + 5 + 3 * fbm2(x / 400, z / 400, 3);
  y = Math.max(y, land);
  const w = waterMask(x, z);
  if (w > 0 && y < SEA + 40) y = y * (1 - w) + (SEA - 14) * w;
  // summit: flatten the platform
  if (d < 40) { const t = smooth(18, 40, d); y = -2.5 * (1 - t) + Math.min(y, -2.5) * t; }
  return y;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const soap = floodlit(M.stucco('#a3a197', { weather: 0.3, seed: 3, roughness: 0.85 }), 0xfff6e8, 0.9);
  const soapShade = floodlit(M.stucco('#96948a', { weather: 0.35, seed: 5, roughness: 0.9 }), 0xfff6e8, 0.8);
  const ped = floodlit(M.stone({ color: '#c9c3b6', bw: 1.2, bh: 0.6, weather: 0.35, seed: 11 }), 0xfff0dc, 0.5);
  const paving = M.ground('paving'); const rail = M.metal('#3c4146'); const concrete = M.concrete('#bdb8ae');
  const glassM = M.glass(0x8fb0c0);

  // ---------- summit terraces ----------
  b.add(paving, prism(rectPoly(26, 34), -9, 0), { uv: 'box' });
  b.add(concrete, prism(rectPoly(27, 35), -40, -0.4), { uv: 'box' });
  for (const [x, z, w, d, h] of [[0, -16.6, 26.6, 0.12, 1.1], [0, 16.6, 26.6, 0.12, 1.1], [-12.9, 0, 0.12, 34, 1.1], [12.9, 0, 0.12, 34, 1.1]]) {
    b.box(rail, w, 0.08, d || 0.08, x, h, z); b.box(rail, w, 0.05, d || 0.05, x, 0.55, z);
  }
  for (let i = -12; i <= 12; i += 1.5) { b.box(rail, 0.05, 1.1, 0.05, i, 0, -16.6); b.box(rail, 0.05, 1.1, 0.05, i, 0, 16.6); }
  for (let i = -16; i <= 16; i += 1.5) { b.box(rail, 0.05, 1.1, 0.05, -12.9, 0, i); b.box(rail, 0.05, 1.1, 0.05, 12.9, 0, i); }
  // lower plaza (north) reached by stairs; panoramic lifts and escalator housings
  b.add(paving, prism([[-18, 17], [18, 17], [22, 46], [-22, 46]], -14.6, -14)); b.add(concrete, prism([[-18, 17], [18, 17], [22, 46], [-22, 46]], -60, -14.6));
  for (let s = 0; s < 22; s++) b.box(concrete, 8, 0.25, 0.32, 0, -9 - 0.23 * (s + 1), 17 + 0.3 * s);
  b.box(concrete, 8.5, 6, 6, 15, -14, 40); b.box(glassM, 3.2, 14, 3.2, 15, -14, 34);
  b.box(concrete, 12, 4.5, 9, -13, -14, 38); b.box(M.roof('#8a4b33', { pitch: 0.3 }), 13, 0.5, 10, -13, -9.5, 38);
  // ---------- pedestal (8 m, chapel inside; Art Deco stepped cornices) ----------
  b.add(ped, prism(rectPoly(9.6, 9.6), 0, 6.2)); b.add(ped, prism(rectPoly(10.2, 10.2), 0, 0.6));
  b.add(ped, prism(rectPoly(10.0, 10.0), 6.2, 6.7)); b.add(ped, prism(rectPoly(9.0, 9.0), 6.7, 7.4)); b.add(ped, prism(rectPoly(7.8, 7.8), 7.4, 8.0));
  for (const s of [-1, 1]) { b.box(ped, 0.35, 6.2, 9.7, s * 3.2, 0, 0); b.box(ped, 9.7, 6.2, 0.35, 0, 0, s * 3.2); }
  b.box(M.wood('#4a3324'), 2.2, 3.4, 0.2, 0, 0, -4.85); // chapel door (front)
  b.box(ped, 3.2, 0.5, 0.6, 0, 3.4, -4.95);

  // ---------- statue ----------
  const Y0 = 8; // robe hem / feet
  // robe cross-sections: [y, halfWidth, halfDepth]
  const prof = [[0, 3.25, 2.45], [0.6, 3.2, 2.4], [4, 3.05, 2.3], [9, 2.85, 2.15], [13, 2.7, 1.95], [14.5, 2.75, 1.95], [18, 2.95, 2.0], [21.5, 3.05, 1.95], [23.0, 2.9, 1.85], [23.8, 2.3, 1.6], [24.4, 1.2, 1.2]];
  const pleat = (a, y) => {
    // deep vertical pleats on the lower robe, softer on chest; frontal central fold
    const lower = 1 - smooth(10, 16, y);
    return 1 + (0.045 + 0.05 * lower) * Math.cos(a * 18) * (0.6 + 0.4 * Math.cos(a * 5 + 1)) - 0.06 * Math.exp(-(((a + Math.PI / 2) / 0.25) ** 2)) * lower;
  };
  const rings = prof.map(([y, hw, hd]) => ({ y: Y0 + y, poly: Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2; const k = pleat(a, y); return [Math.cos(a) * hw * k, Math.sin(a) * hd * k]; }) }));
  b.add(soap, loft(rings, { smooth: true }));
  // waist cord + hanging tassel ends
  const cordPts = Array.from({ length: 65 }, (_, i) => { const a = i / 64 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 2.78, Y0 + 13.6 - 0.25 * Math.sin(a) ** 2, Math.sin(a) * 2.02); });
  b.add(soapShade, tube(cordPts, 0.16, 96, 8, true));
  b.add(soapShade, tube([new THREE.Vector3(-0.3, Y0 + 13.5, -2.0), new THREE.Vector3(-0.2, Y0 + 11, -2.05), new THREE.Vector3(-0.35, Y0 + 8.4, -2.1)], 0.13, 16, 6));
  b.add(soapShade, tube([new THREE.Vector3(0.3, Y0 + 13.5, -2.0), new THREE.Vector3(0.35, Y0 + 10.5, -2.08), new THREE.Vector3(0.5, Y0 + 7.8, -2.16)], 0.13, 16, 6));
  // feet peeking under the hem
  for (const s of [-1, 1]) { const f = new THREE.SphereGeometry(0.55, 16, 10); f.scale(0.9, 0.45, 1.5); f.translate(s * 0.75, Y0 + 0.15, -2.45); b.add(soap, f); }
  // Sacred Heart relief on the chest
  const hs = new THREE.Shape(); hs.moveTo(0, -0.5); hs.bezierCurveTo(0.55, -0.05, 0.55, 0.45, 0.25, 0.45); hs.bezierCurveTo(0.08, 0.45, 0, 0.3, 0, 0.22); hs.bezierCurveTo(0, 0.3, -0.08, 0.45, -0.25, 0.45); hs.bezierCurveTo(-0.55, 0.45, -0.55, -0.05, 0, -0.5);
  const heart = new THREE.ExtrudeGeometry(hs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, curveSegments: 10 });
  heart.scale(1.3, 1.3, 1); heart.translate(-0.75, Y0 + 20.2, -2.06); heart.rotateY(0); b.add(soapShade, heart, { uv: 'box' });

  // arms: shoulders at y ≈ 31.1, span 28 m tip to tip, gentle sag
  const SH = Y0 + 23.1;
  for (const s of [-1, 1]) {
    const pts = [new THREE.Vector3(s * 2.0, SH - 0.1, 0.05), new THREE.Vector3(s * 5.5, SH + 0.05, -0.05), new THREE.Vector3(s * 9.5, SH - 0.05, -0.1), new THREE.Vector3(s * 12.3, SH - 0.25, -0.12)];
    const curve = new THREE.CatmullRomCurve3(pts);
    const n = 40, rad = 12; const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; const p = curve.getPoint(t); const r = 1.05 - 0.42 * t;
      for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2; pos.push(p.x, p.y + Math.sin(a) * r * 1.05, p.z + Math.cos(a) * r * 0.95); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, c = a + rad + 1; if (s > 0) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c); }
    const arm = new THREE.BufferGeometry(); arm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); arm.setIndex(idx); arm.computeVertexNormals();
    b.add(soap, arm);
    // sleeve drapery hanging from the forearm down to the hip (the characteristic wedge in the silhouette)
    const sh = new THREE.Shape();
    sh.moveTo(1.9, SH + 0.3); sh.lineTo(5.0, SH + 0.1); sh.lineTo(8.6, SH - 0.5);
    sh.quadraticCurveTo(7.2, SH - 3.0, 4.7, SH - 4.7); sh.quadraticCurveTo(3.2, SH - 6.5, 2.7, SH - 9.5); sh.lineTo(1.9, SH - 9.0); sh.lineTo(1.9, SH + 0.3);
    const sl = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, curveSegments: 12 });
    sl.translate(0, 0, -0.55); if (s < 0) { sl.scale(-1, 1, 1); const ix = sl.index; if (ix) { const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } } else { const p = sl.attributes.position; const arr = p.array; for (let i = 0; i < arr.length; i += 9) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; } } sl.computeVertexNormals(); }
    b.add(soapShade, sl);
    // sleeve cuff folds
    for (let k = 0; k < 3; k++) { const tor = new THREE.TorusGeometry(0.85 - k * 0.04, 0.12, 8, 24); tor.rotateY(Math.PI / 2); tor.translate(s * (7.6 + k * 0.55), SH - 0.02 - k * 0.04, -0.08); b.add(soapShade, tor); }
    // open hand, palm facing forward, fingers out along the arm
    const hx = s * 12.9, hy = SH - 0.3;
    const palm = new THREE.BoxGeometry(1.3, 1.35, 0.42); palm.translate(hx, hy, -0.12); b.add(soap, palm);
    for (let f = 0; f < 4; f++) { const fg = new THREE.BoxGeometry(1.05 - Math.abs(f - 1.3) * 0.1, 0.26, 0.32); fg.translate(hx + s * (1.15 - Math.abs(f - 1.3) * 0.05), hy + 0.46 - f * 0.31, -0.12); b.add(soap, fg); }
    const th = new THREE.BoxGeometry(0.28, 0.85, 0.3); th.rotateZ(s * 0.5); th.translate(hx - s * 0.35, hy + 0.85, -0.2); b.add(soap, th);
    // nail-wound marks are tiny; omitted
  }
  // shoulders / chest mass blending arms into robe
  const yoke = new THREE.SphereGeometry(1, 32, 16); yoke.scale(3.1, 1.25, 1.85); yoke.translate(0, SH - 0.2, 0.05); b.add(soap, yoke);
  // neck + head (bowed ~12°), hair to the shoulders, short beard
  const headG = new Builder();
  const neck = new THREE.CylinderGeometry(0.85, 0.95, 2.2, 24); neck.translate(0, 1.0, 0); headG.add(soap, neck);
  const skull = new THREE.SphereGeometry(1, 40, 28); skull.scale(1.12, 1.55, 1.28); skull.translate(0, 3.15, 0); headG.add(soap, skull);
  const hair = new THREE.SphereGeometry(1, 40, 28); hair.scale(1.32, 1.72, 1.2); hair.translate(0, 3.0, 0.42); headG.add(soapShade, hair);
  const hairFall = new THREE.CylinderGeometry(1.3, 1.6, 2.2, 28, 1, true, Math.PI * 0.15, Math.PI * 1.7); hairFall.rotateY(Math.PI); hairFall.translate(0, 1.6, 0.35); headG.add(soapShade, hairFall);
  const parting = new THREE.BoxGeometry(0.08, 0.05, 1.2); parting.translate(0, 4.73, 0.1); headG.add(soapShade, parting);
  const beard = new THREE.SphereGeometry(1, 28, 16); beard.scale(0.95, 0.85, 0.7); beard.translate(0, 1.95, -0.75); headG.add(soapShade, beard);
  const nose = new THREE.BoxGeometry(0.3, 0.85, 0.42); nose.rotateX(-0.25); nose.translate(0, 3.05, -1.28); headG.add(soap, nose);
  const brow = new THREE.BoxGeometry(1.5, 0.18, 0.3); brow.translate(0, 3.55, -1.12); headG.add(soap, brow);
  for (const s of [-1, 1]) { const eye = new THREE.SphereGeometry(0.17, 10, 8); eye.scale(1.3, 0.6, 0.5); eye.translate(s * 0.4, 3.32, -1.14); headG.add(soapShade, eye); }
  const lips = new THREE.BoxGeometry(0.55, 0.1, 0.12); lips.translate(0, 2.45, -1.15); headG.add(soapShade, lips);
  const head = headG.finish(); head.rotation.x = 0.21; head.position.set(0, SH + 0.65, -0.1); g.add(head);

  // ---------- landscape ----------
  const land = radialTerrain({ rMax: 18000, rings: 320, segs: 420, power: 2.3, heightFn: heightAt, layers: { low: 'forest', mid: 'rock', rockSlope: 0.72, lowScale: 3, midScale: 2 } });
  land.material.color.set(0x9a978c); g.add(land);
  // Atlantic-forest canopy on the mountain flanks
  const near = scatter(3200, { r0: 28, r1: 650, seed: 21, heightAt, test: (x, z) => { const y = heightAt(x, z); const d = Math.hypot(x, z); return y > SEA + 40 && !(d < 50 && z > 10) && (heightAt(x + 4, z) - y) ** 2 + (heightAt(x, z + 4) - y) ** 2 < 60; } });
  g.add(trees(near, { kind: 'broadleaf', scale: 1.5, seed: 3, color: 0x3f6a32 }));
  g.add(trees(scatter(600, { r0: 20, r1: 220, seed: 5, heightAt, test: (x, z) => heightAt(x, z) > SEA + 300 && Math.hypot(x, z) > 30 }), { kind: 'palm', scale: 1.2, seed: 6 }));
  // Rio: dense mid-rise city on the lowlands (Botafogo, Flamengo, Copacabana, Lagoa, Centro)
  const rio = city({
    rInner: 600, rOuter: 5200, block: 80, street: 22, seed: 31, hMin: 10, hMax: 48, tallChance: 0.04, tallMax: 120, density: 0.8, center: [0, 0],
    styles: [
      M.windows({ wall: '#e8e2d4', glass: '#2a3640', floorH: 3.0, bayW: 3.0, winW: 1.9, winH: 1.6, seed: 41 }),
      M.windows({ wall: '#d9d2c2', glass: '#2b3a44', floorH: 3.0, bayW: 2.6, winW: 1.7, winH: 1.7, seed: 42 }),
      M.windows({ wall: '#f1ede4', glass: '#24303a', floorH: 2.9, bayW: 3.2, winW: 2.2, winH: 1.5, seed: 43 }),
      M.windows({ wall: '#cbbfa8', glass: '#2a333b', floorH: 3.1, bayW: 2.8, winW: 1.6, winH: 1.8, seed: 44 }),
      M.windows({ wall: '#b8c0c4', glass: '#26323c', floorH: 3.2, bayW: 3.0, winW: 2.0, winH: 1.8, seed: 45 }),
    ],
    groundMask: (x, z) => waterMask(x, z) < 0.05 && heightAt(x, z) < SEA + 9,
    exclude: (x, z) => { if (waterMask(x, z) > 0.05) return true; const y = heightAt(x, z); if (y > SEA + 12) return true; return Math.abs(heightAt(x + 40, z) - y) + Math.abs(heightAt(x, z + 40) - y) > 6; },
  });
  rio.position.y = SEA + 5; g.add(rio);
  // Sugarloaf cable car pylons/line (simplified) + lagoon-side palms
  b.add(rail, tube([new THREE.Vector3(2000, SEA + 225, -3550), new THREE.Vector3(2225, SEA + 330, -3650), new THREE.Vector3(2450, SEA + 408, -3750)], 0.6, 16, 4));
  for (const [x, z, y] of [[2000, -3550, SEA + 224], [2450, -3750, SEA + 405]]) b.box(concrete, 18, 9, 14, x, y - 2, z);

  b.finish({ group: g });
  const focus = new THREE.Box3(new THREE.Vector3(-15, -2, -6), new THREE.Vector3(15, 38, 6));
  return {
    group: g, ground: null,
    water: { size: 46000, y: SEA, color: 0x1d5566, distortion: 2.5 },
    camera: { dist: 185, el: 1, az: 245, target: [0, 6, 0], min: 14, max: 16000, fov: 36 },
    focus, shadowRadius: 70, fogDensity: 1 / 5200, personAt: [3, 0, -9],
  };
}
