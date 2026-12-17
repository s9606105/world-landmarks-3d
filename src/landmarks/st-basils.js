// Cathedral of Vasily the Blessed (St Basil's), Red Square, Moscow (1555–61, Barma & Postnik). 47.5 m.
// Nine churches on one podium: central Intercession church with a tall octagonal tent roof and gilded cupola;
// four big octagonal pillar churches on the axes, four smaller ones on the diagonals, each with kokoshnik tiers,
// a drum and a patterned onion dome (spirals, zigzags, diamonds, scales); arcaded gallery, 17th-c. tented
// bell tower at the south-east, St Basil chapel to the north-east. Red brick with white stone trim.
// Context: Red Square (north), Kremlin wall + Spasskaya Tower (west), GUM (east), Moskva River (south).
import * as THREE from 'three';
import { Builder, prism, regPoly, rectPoly, lathe, loft } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

// Procedural dome skins (canvas): u wraps around, v runs up the dome.
function domeTex(kind, c1, c2, c3 = null) {
  const S = 512; const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, S, S);
  if (kind === 'spiral') {
    const n = 12; x.fillStyle = c2;
    for (let i = -n; i < n * 2; i++) { x.beginPath(); const w = S / n; x.moveTo(i * w, S); x.lineTo(i * w + w * 0.5, S); x.lineTo(i * w + w * 0.5 + S * 0.6, 0); x.lineTo(i * w + S * 0.6, 0); x.closePath(); x.fill(); }
    if (c3) { x.fillStyle = c3; for (let i = -n; i < n * 2; i++) { x.fillRect(0, 0, 0, 0); x.beginPath(); const w = S / n; x.moveTo(i * w + w * 0.42, S); x.lineTo(i * w + w * 0.5, S); x.lineTo(i * w + w * 0.5 + S * 0.6, 0); x.lineTo(i * w + w * 0.42 + S * 0.6, 0); x.closePath(); x.fill(); } }
  } else if (kind === 'zigzag') {
    const rows = 12, cols = 16; for (let r = 0; r < rows; r++) { x.fillStyle = r % 2 ? c2 : (c3 || c1); x.beginPath(); for (let c = 0; c <= cols; c++) { const xx = c * S / cols, yy = r * S / rows + (c % 2 ? S / rows * 0.6 : 0); c ? x.lineTo(xx, yy) : x.moveTo(xx, yy); } for (let c = cols; c >= 0; c--) { const xx = c * S / cols, yy = (r + 0.5) * S / rows + (c % 2 ? S / rows * 0.6 : 0); x.lineTo(xx, yy); } x.closePath(); x.fill(); }
  } else if (kind === 'diamond') {
    const n = 14; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const cx = (c + (r % 2) * 0.5) * S / n, cy = r * S / n; x.fillStyle = (r + c) % 3 === 0 ? c2 : (c3 && (r + c) % 3 === 1 ? c3 : c1); x.beginPath(); x.moveTo(cx, cy - S / n * 0.55); x.lineTo(cx + S / n * 0.45, cy); x.lineTo(cx, cy + S / n * 0.55); x.lineTo(cx - S / n * 0.45, cy); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 2; x.stroke(); }
  } else if (kind === 'scales') {
    const n = 18, rows = 16; for (let r = rows; r >= 0; r--) for (let c = -1; c <= n; c++) { const cx = (c + (r % 2) * 0.5) * S / n, cy = r * S / rows; x.fillStyle = (r % 4 < 2) ? c2 : c1; x.beginPath(); x.arc(cx, cy, S / n * 0.55, 0, Math.PI); x.fill(); x.strokeStyle = c3 || '#f4efe0'; x.lineWidth = 2; x.stroke(); }
  } else if (kind === 'ribs') {
    const n = 16; for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(i * S / n, 0, S / n, S); }
    x.fillStyle = c3 || '#f2e8c8'; for (let i = 0; i < n; i++) x.fillRect(i * S / n - 2, 0, 4, S);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const domeMat = (tex, rough = 0.45) => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0.05 }); m.emissive = new THREE.Color(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = 0; m.userData.night = 0.35; return m; };

// Onion with a pointed tip, lathe UVs: u around, v up the profile.
function onion(R, H, y, bulge = 1.32) {
  const P = [[0.62, 0], [0.86, 0.06], [bulge * 0.98, 0.2], [bulge, 0.3], [bulge * 0.95, 0.42], [0.82, 0.55], [0.56, 0.7], [0.32, 0.82], [0.14, 0.92], [0.05, 0.98], [0, 1]];
  const geo = lathe(P.map(([r, t]) => [r * R, y + t * H]), 48);
  const uv = geo.attributes.uv; let um = 0, vm = 0; for (let i = 0; i < uv.count; i++) { um = Math.max(um, uv.getX(i)); vm = Math.max(vm, uv.getY(i)); }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / um * 2, uv.getY(i) / vm);
  return geo;
}
function cross(b, mat, x, y, z, s = 1) {
  b.box(mat, 0.14 * s, 2.6 * s, 0.14 * s, x, y, z); b.box(mat, 1.2 * s, 0.12 * s, 0.12 * s, x, y + 1.75 * s, z); b.box(mat, 0.7 * s, 0.1 * s, 0.1 * s, x, y + 2.15 * s, z); b.box(mat, 0.8 * s, 0.1 * s, 0.1 * s, x, y + 0.8 * s, z, 0.0);
  b.add(mat, new THREE.SphereGeometry(0.28 * s, 10, 8).translate(x, y, z));
}
// Kokoshnik tier: ring of round-arched gables on an octagon of radius r at height y.
function kokoshniks(b, mat, trim, x, z, r, y, n, h, rot = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i + 0.5) / n * Math.PI * 2; const w = 2 * r * Math.sin(Math.PI / n) * 0.96;
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h * 0.35); sh.absarc(0, h * 0.35, w / 2, 0, Math.PI, false); sh.lineTo(-w / 2, 0);
    const k = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false, curveSegments: 10 }); k.translate(0, 0, -0.3);
    const m = new THREE.Matrix4().makeRotationY(-a + Math.PI / 2).setPosition(x + Math.cos(a) * r * Math.cos(Math.PI / n), y, z + Math.sin(a) * r * Math.cos(Math.PI / n));
    b.add(mat, k, { matrix: m });
    const inner = new THREE.Shape(); inner.moveTo(-w / 2 + 0.25, 0.1); inner.lineTo(w / 2 - 0.25, 0.1); inner.lineTo(w / 2 - 0.25, h * 0.35); inner.absarc(0, h * 0.35, w / 2 - 0.25, 0, Math.PI, false);
    const ki = new THREE.ExtrudeGeometry(inner, { depth: 0.1, bevelEnabled: false, curveSegments: 10 }); ki.translate(0, 0, 0.3); b.add(trim, ki, { matrix: m });
  }
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const brick = floodlit(M.brick({ color: '#9b3a2a', bw: 0.27, bh: 0.075, mortarColor: '#c9b8a6', var: 0.12 }), 0xffd0a0, 0.55);
  const white = floodlit(M.stucco('#ece6da', { weather: 0.2 }), 0xffe8c0, 0.6);
  const ochre = floodlit(M.stucco('#d9a64a', { weather: 0.2 }), 0xffd8a0, 0.55);
  const green = floodlit(M.stucco('#3d6b4a', { weather: 0.2 }), 0xd8ffd0, 0.4);
  const gilt = M.gold('#e2b54e'); gilt.userData.night = 0.4; gilt.emissive = new THREE.Color(0xffc060);
  const cobble = M.ground('paving');
  const domes = {
    W: domeMat(domeTex('spiral', '#2f7a3e', '#e2c341', '#b8312a')),
    N: domeMat(domeTex('spiral', '#c33a2e', '#f1ece0')),
    E: domeMat(domeTex('zigzag', '#c43d31', '#f2eee2', '#2e7a46')),
    S: domeMat(domeTex('diamond', '#e5c24a', '#2e7a46', '#c33a2e')),
    NW: domeMat(domeTex('scales', '#2f6f8f', '#e0c650')),
    NE: domeMat(domeTex('ribs', '#2d7a48', '#d7b545')),
    SE: domeMat(domeTex('spiral', '#e2bb3f', '#2f6a8a')),
    SW: domeMat(domeTex('zigzag', '#2c7a44', '#f0eadc', '#d4b03c')),
    bell: domeMat(domeTex('diamond', '#3f7a4c', '#e8e2d2', '#c9a640')),
  };

  // ---------- podium with arcaded gallery ----------
  const podH = 6.4;
  b.add(brick, prism(rectPoly(46, 42), 0, podH));
  b.add(white, prism(rectPoly(46.8, 42.8), podH - 0.5, podH - 0.1)); b.add(M.roof('#4c6a4e', { pitch: 0.4 }), prism(rectPoly(46.4, 42.4), podH - 0.1, podH + 0.1));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    const x = -19 + i * 3.8; const ar = new THREE.CylinderGeometry(1.2, 1.2, 0.5, 16, 1, false, 0, Math.PI); ar.rotateZ(Math.PI / 2); ar.rotateY(Math.PI / 2); ar.translate(x, 3.2, s * 21.1); b.add(white, ar);
    b.box(M.plain('#2a1f1a'), 2.3, 3.2, 0.3, x, 0.4, s * 21.05);
  }
  // covered stair porches (north & south) with tented tops
  for (const s of [-1, 1]) { b.box(brick, 6, 6, 9, 16 * s, 0, s * 23); b.add(green, loft([{ y: 6, poly: rectPoly(6.6, 9.6) }, { y: 9.5, poly: rectPoly(0.6, 0.6) }], { caps: 'bottom' }).translate(16 * s, 0, s * 23)); }

  // ---------- churches ----------
  const church = (key, x, z, r, h, drumR, drumH, domeR, domeH, oct = 8) => {
    const rot = Math.PI / oct;
    b.add(brick, prism(regPoly(oct, r, rot).map(([a, c]) => [a + x, c + z]), podH, podH + h));
    // white trim bands + pilaster corners
    for (const yy of [podH + h * 0.35, podH + h * 0.7]) b.add(white, prism(regPoly(oct, r + 0.15, rot).map(([a, c]) => [a + x, c + z]), yy, yy + 0.45));
    for (let i = 0; i < oct; i++) { const a = rot + i / oct * Math.PI * 2; b.box(white, 0.35, h, 0.35, x + Math.cos(a) * r, podH, z + Math.sin(a) * r); }
    // windows (dark with white surrounds)
    for (let i = 0; i < oct; i++) { const a = (i + 0.5) / oct * Math.PI * 2 + rot - Math.PI / oct; const rr = r * Math.cos(Math.PI / oct) + 0.05; b.box(white, 1.3, 2.4, 0.2, x + Math.cos(a) * rr, podH + h * 0.45, z + Math.sin(a) * rr, -a + Math.PI / 2); b.box(M.plain('#1e1a18'), 0.8, 1.8, 0.25, x + Math.cos(a) * (rr + 0.02), podH + h * 0.47, z + Math.sin(a) * (rr + 0.02), -a + Math.PI / 2); }
    const top = podH + h;
    kokoshniks(b, brick, white, x, z, r, top, oct, 2.6, rot - Math.PI / oct);
    kokoshniks(b, brick, white, x, z, r * 0.78, top + 1.8, oct, 2.2, rot);
    b.add(brick, prism(regPoly(oct, r * 0.8, rot).map(([a, c]) => [a + x, c + z]), top, top + 2.2));
    // drum
    const dy = top + 3.6; b.add(white, new THREE.CylinderGeometry(drumR, drumR * 1.05, drumH, 24).translate(x, dy + drumH / 2, z));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.box(brick, 0.3, drumH * 0.7, 0.3, x + Math.cos(a) * drumR, dy + drumH * 0.15, z + Math.sin(a) * drumR); }
    b.add(ochre, new THREE.CylinderGeometry(drumR * 1.08, drumR * 1.08, 0.35, 24).translate(x, dy + drumH, z));
    const oy = dy + drumH + 0.3; b.add(domes[key], onion(domeR, domeH, oy).translate(x, 0, z), { uv: 'keep' });
    cross(b, gilt, x, oy + domeH, z, domeR / 2.6);
    return oy + domeH;
  };
  // axial (large) and diagonal (small) churches; west one is the largest
  church('W', -15, 0, 5.2, 15, 3.3, 5.5, 3.6, 8.5);
  church('N', 0, 13.5, 4.8, 14, 3.0, 5, 3.3, 7.8);
  church('S', 0, -13.5, 4.8, 14, 3.0, 5, 3.3, 7.8);
  church('E', 14, 0, 4.8, 14, 3.0, 5, 3.3, 7.8);
  church('NW', -10, 10.5, 3.2, 10, 2.2, 3.4, 2.4, 5.8);
  church('SW', -10, -10.5, 3.2, 10, 2.2, 3.4, 2.4, 5.8);
  church('NE', 10, 10.5, 3.2, 10, 2.2, 3.4, 2.4, 5.8);
  church('SE', 10, -10.5, 3.2, 10, 2.2, 3.4, 2.4, 5.8);
  // ---------- central Intercession church: tall octagonal tent ----------
  {
    const r = 6.4, h0 = podH + 15; b.add(brick, prism(regPoly(8, r, Math.PI / 8), podH, h0));
    for (const yy of [podH + 6, podH + 11]) b.add(white, prism(regPoly(8, r + 0.15, Math.PI / 8), yy, yy + 0.45));
    kokoshniks(b, brick, white, 0, 0, r, h0, 8, 3.2, 0); kokoshniks(b, brick, white, 0, 0, r * 0.88, h0 + 2.2, 8, 2.6, Math.PI / 8);
    b.add(brick, prism(regPoly(8, r * 0.9, Math.PI / 8), h0, h0 + 4.4));
    const t0 = h0 + 4.4, t1 = 41.5;
    b.add(white, loft([{ y: t0, poly: regPoly(8, r * 0.9, Math.PI / 8) }, { y: t1, poly: regPoly(8, 1.1, Math.PI / 8) }], { caps: 'none' }));
    // the tent's diamond lattice: brick ribs & ochre stars
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; const p0 = new THREE.Vector3(Math.cos(a) * r * 0.92, t0, Math.sin(a) * r * 0.92), p1 = new THREE.Vector3(Math.cos(a) * 1.15, t1, Math.sin(a) * 1.15); const d = p1.clone().sub(p0); const m = new THREE.Matrix4().lookAt(p0, p1, new THREE.Vector3(0, 1, 0)); const bx = new THREE.BoxGeometry(0.3, 0.3, d.length()); bx.applyMatrix4(m); bx.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2); b.add(brick, bx); }
    for (let k = 0; k < 6; k++) { const yy = t0 + (t1 - t0) * (k + 0.5) / 6; const rr = r * 0.9 + (1.1 - r * 0.9) * (k + 0.5) / 6; b.add(ochre, prism(regPoly(8, rr + 0.12, Math.PI / 8), yy, yy + 0.3)); }
    b.add(white, new THREE.CylinderGeometry(1.0, 1.1, 1.6, 16).translate(0, t1 + 0.8, 0));
    b.add(gilt, onion(1.05, 2.6, t1 + 1.6, 1.3)); cross(b, gilt, 0, t1 + 4.2, 0, 0.6);
  }
  // ---------- bell tower (SE) and St Basil chapel (NE annex, green dome) ----------
  {
    const bx = 22, bz = -17; b.box(brick, 7.5, 12, 7.5, bx, 0, bz);
    b.add(brick, prism(regPoly(8, 3.6, Math.PI / 8).map(([a, c]) => [a + bx, c + bz]), 12, 20));
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; b.box(white, 0.5, 5, 0.5, bx + Math.cos(a) * 3.3, 20, bz + Math.sin(a) * 3.3); }
    b.add(white, prism(regPoly(8, 3.8, Math.PI / 8).map(([a, c]) => [a + bx, c + bz]), 25, 26));
    b.add(domes.bell, loft([{ y: 26, poly: regPoly(8, 3.6, Math.PI / 8).map(([a, c]) => [a + bx, c + bz]) }, { y: 34, poly: regPoly(8, 0.4, Math.PI / 8).map(([a, c]) => [a + bx, c + bz]) }], { caps: 'none' }), { uv: 'box', scale: 0.2 });
    b.add(gilt, onion(0.7, 1.6, 34, 1.3).translate(bx, 0, bz)); cross(b, gilt, bx, 35.6, bz, 0.45);
    b.box(brick, 9, 8, 7, 21, 0, 15); b.add(green, new THREE.CylinderGeometry(1.3, 1.4, 2.5, 16).translate(21, 9.2, 15)); b.add(domes.NE, onion(1.4, 3, 10.4).translate(21, 0, 15), { uv: 'keep' }); cross(b, gilt, 21, 13.4, 15, 0.45);
  }

  // ---------- Red Square, Kremlin wall, Spasskaya Tower, GUM, river ----------
  b.add(cobble, prism(rectPoly(150, 330).map(([x, z]) => [x + 5, z + 190]), 0, 0.05, 'top'));
  const kbrick = floodlit(M.brick({ color: '#9a3b2c', bw: 0.28, bh: 0.08, mortarColor: '#b9a593', var: 0.15 }), 0xffc090, 0.4);
  const wallLine = [[-75, -110], [-75, 400]]; const wH = 14;
  b.box(kbrick, 6, wH, wallLine[1][1] - wallLine[0][1], -75, 0, (wallLine[0][1] + wallLine[1][1]) / 2);
  const merl = []; for (let z = wallLine[0][1]; z < wallLine[1][1]; z += 2.6) merl.push(new THREE.Matrix4().makeTranslation(-73.8, wH + 1.1, z));
  const mg = new THREE.BoxGeometry(0.8, 2.2, 1.6); { const p = mg.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setZ(i, p.getZ(i) * 1.25); } b.inst(kbrick, mg, merl); b.inst(kbrick, mg, merl.map(m => m.clone().multiply(new THREE.Matrix4().makeTranslation(-2.4, 0, 0))));
  // Spasskaya Tower (71 m): square body, clock, tiers, green tent, ruby star
  {
    const sx = -75, sz = 70; b.box(kbrick, 16, 24, 16, sx, 0, sz); b.box(white, 16.6, 1, 16.6, sx, 24, sz);
    b.box(kbrick, 12, 12, 12, sx, 25, sz); for (const [dx, dz] of [[0, 6.1], [6.1, 0], [0, -6.1], [-6.1, 0]]) { const cl = new THREE.CylinderGeometry(2.6, 2.6, 0.3, 32); cl.rotateX(Math.PI / 2); if (dx) cl.rotateY(Math.PI / 2); cl.translate(sx + dx, 31, sz + dz); b.add(M.plain('#20262c'), cl); }
    b.box(white, 9, 6, 9, sx, 37, sz); b.add(kbrick, prism(regPoly(8, 3.8, Math.PI / 8).map(([a, c]) => [a + sx, c + sz]), 43, 50));
    b.add(green, loft([{ y: 50, poly: regPoly(8, 4.0, Math.PI / 8).map(([a, c]) => [a + sx, c + sz]) }, { y: 66, poly: regPoly(8, 0.4, Math.PI / 8).map(([a, c]) => [a + sx, c + sz]) }], { caps: 'none' }));
    const star = M.emissive(0xff2a1a, 4); star.userData.dayGlow = 0.6; const st = new THREE.OctahedronGeometry(1.8, 0); st.scale(1, 1, 0.3); st.translate(sx, 68.5, sz); b.add(star, st);
  }
  // GUM (east side of the square): 242 m long, three arcades with glass roofs
  const gumM = M.windows({ wall: '#d8cbb8', glass: '#2a3138', floorH: 5.5, bayW: 4.2, winW: 2.2, winH: 3.0, seed: 66 });
  b.box(gumM, 90, 19, 242, 125, 0, 200); for (let i = 0; i < 9; i++) b.add(green, loft([{ y: 19, poly: rectPoly(10, 10) }, { y: 25, poly: rectPoly(0.8, 0.8) }], { caps: 'bottom' }).translate(82, 0, 95 + i * 26));
  // Moscow around (low-rise, pastel), Zaryadye park to the east, Kremlin gardens to the west
  const mos = city({ rInner: 260, rOuter: 2200, block: 70, street: 22, seed: 67, hMin: 14, hMax: 34, tallChance: 0.03, tallMax: 120, density: 0.85, groundKind: null,
    styles: [
      M.windows({ wall: '#e1c98e', glass: '#2b3238', floorH: 3.6, bayW: 3.4, winW: 1.6, winH: 2.2, seed: 68 }),
      M.windows({ wall: '#d6d2c8', glass: '#2a3138', floorH: 3.5, bayW: 3.2, winW: 1.7, winH: 2.1, seed: 69 }),
      M.windows({ wall: '#c99b84', glass: '#2a3138', floorH: 3.4, bayW: 3.0, winW: 1.6, winH: 2.0, seed: 70 }),
      M.windows({ wall: '#b9c2b2', glass: '#283036', floorH: 3.5, bayW: 3.3, winW: 1.8, winH: 2.0, seed: 71 }),
    ],
    exclude: (x, z) => (z < -100 && z > -260) || (x < -60 && z > -100 && x > -700 && z < 600) || (x > -60 && x < 200 && z > -100 && z < 340) || (x > 30 && x < 400 && z < -30 && z > -100) });
  g.add(mos);
  g.add(trees(scatter(900, { r0: 0, r1: 380, cx: -330, cz: 220, seed: 72, test: (x, z) => x < -90 && z > -90 && z < 560 }), { kind: 'broadleaf', scale: 1.3, seed: 2 }));
  g.add(trees(scatter(240, { r0: 0, r1: 180, cx: 160, cz: -40, seed: 73, test: (x, z) => z < -25 && z > -95 && x > 40 }), { kind: 'conifer', scale: 1.1, seed: 3 }));
  // Ivan the Great Bell Tower inside the Kremlin (81 m, white with gilded dome)
  { const ix = -260, iz = 150; for (const [r, y0, y1] of [[7, 0, 22], [6, 22, 40], [5, 40, 56], [4, 56, 64]]) b.add(white, prism(regPoly(8, r, Math.PI / 8).map(([a, c]) => [a + ix, c + iz]), y0, y1)); b.add(gilt, onion(3.4, 9, 64, 1.25).translate(ix, 0, iz)); cross(b, gilt, ix, 73, iz, 1.2); }
  // river embankment wall
  b.box(M.stone({ color: '#9b958a', bw: 1.4, bh: 0.7 }), 3000, 1.2, 2, 0, 0, -102);

  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'paving' },
    water: { size: 3000, sizeZ: 150, z: -180, y: 0.15, color: 0x34474c, distortion: 1.2 },
    camera: { dist: 112, el: 9, az: 238, target: [0, 18, 0], min: 15, max: 5000 },
    focus: new THREE.Box3(new THREE.Vector3(-24, 0, -22), new THREE.Vector3(24, 47.5, 22)), shadowRadius: 160, fogDensity: 1 / 4000, personAt: [-28, 0, 10],
  };
}
