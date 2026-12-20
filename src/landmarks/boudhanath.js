// Boudhanath Stupa, Kathmandu — one of the largest spherical stupas in the world (~36 m tall, ~100 m across the mandala
// base). Three stepped square terraces in a 20-sided mandala plan, the white hemispherical dome (anda), the gilded square
// harmika painted on all four sides with the Buddha's eyes and the "1"-shaped nose (Nepali numeral for unity), the
// 13-tier gilded spire (the 13 steps to enlightenment), canopy and pinnacle. Strings of prayer flags radiate from the
// spire; a ring of houses, monasteries and prayer wheels encloses the plaza.
import * as THREE from 'three';
import { Builder, lathe, loft } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { rng } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(108);
  const white = floodlit(M.plaster('#f4f2ec'), 0xfff2dc, 0.7);
  const whiteD = floodlit(M.plaster('#e6e1d6'), 0xfff2dc, 0.6);
  const gold = floodlit(new THREE.MeshStandardMaterial({ color: 0xe0a531, metalness: 0.75, roughness: 0.3, envMapIntensity: 0.7 }), 0xffc860, 0.9);
  const brick = M.brick({ color: '#8c4b32', seed: 9 });
  const dark = M.plain(0x1c1a18, { roughness: 0.7 });
  // mandala plan: square with stepped corners (20 sides) for each terrace
  const mandala = (s) => { const h = s / 2, n = s * 0.09; const q = [[h, h - 2 * n], [h - n, h - 2 * n], [h - n, h - n], [h - 2 * n, h - n], [h - 2 * n, h]]; const pts = [];
    for (const [sx, sz, flip] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]]) { const c = q.map(([x, z]) => [sx * x, sz * z]); pts.push(...(flip ? c.map(([x, z]) => [z * sx * sz, x * sx * sz]) : c)); }
    return pts.map(([x, z]) => [x, z]).sort((a, c) => Math.atan2(a[1], a[0]) - Math.atan2(c[1], c[0])); };
  let y = 0;
  for (const [s, h] of [[82, 2.6], [70, 2.6], [58, 2.6]]) { b.add(white, loft([{ y, poly: mandala(s) }, { y: y + h, poly: mandala(s) }], { caps: 'top' })); b.add(whiteD, loft([{ y: y + h - 0.35, poly: mandala(s + 0.8) }, { y: y + h, poly: mandala(s + 0.8) }], { caps: 'both' })); y += h; }
  // circular plinths and the dome (anda), ~ 36 m across
  b.add(white, lathe([[22, y], [22, y + 1.2], [20.5, y + 1.2], [20.5, y + 2.2], [19.6, y + 2.4]], 96));
  const d0 = y + 2.4; const dome = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; dome.push([19.6 * Math.cos(a) * 1.0 + 0.01, d0 + 13.2 * Math.sin(a)]); }
  b.add(white, lathe(dome, 96));
  // saffron water-splash arcs painted down the dome (lotus pattern) — thin raised bands
  const saff = M.plain(0xd9922e, { roughness: 0.8 });
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const pts = []; for (let i = 0; i <= 10; i++) { const t = 0.15 + i / 10 * 0.65; const ang = t * Math.PI / 2; pts.push(new THREE.Vector3(Math.cos(a) * (19.6 * Math.cos(ang) + 0.06), d0 + 13.2 * Math.sin(ang) + 0.06, Math.sin(a) * (19.6 * Math.cos(ang) + 0.06))); } b.add(saff, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.18, 4)); }
  // harmika: gilded cube with the Buddha's eyes on all four sides
  const hy = d0 + 12.8; b.add(white, new THREE.CylinderGeometry(5.6, 6.4, 1.2, 32).translate(0, hy + 0.6, 0));
  b.add(gold, new THREE.BoxGeometry(8.6, 5.4, 8.6).translate(0, hy + 1.2 + 2.7, 0));
  const eyeTex = eyesTexture(); const eyeM = new THREE.MeshStandardMaterial({ map: eyeTex, transparent: true, roughness: 0.6 });
  for (let k = 0; k < 4; k++) { const p = new THREE.PlaneGeometry(8.4, 5.2); p.translate(0, 0, 4.32); p.rotateY(k * Math.PI / 2); p.translate(0, hy + 3.9, 0); b.add(eyeM, p, { uv: 'keep' }); }
  b.add(gold, new THREE.BoxGeometry(9.6, 0.8, 9.6).translate(0, hy + 7.0, 0));
  // 13-step spire
  let sy = hy + 7.4; for (let i = 0; i < 13; i++) { const w = 7.6 - i * 0.42; b.add(gold, loft([{ y: sy, poly: [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]] }, { y: sy + 0.85, poly: [[-w * 0.46, -w * 0.46], [w * 0.46, -w * 0.46], [w * 0.46, w * 0.46], [-w * 0.46, w * 0.46]] }], { caps: 'both' })); sy += 0.9; }
  b.add(gold, lathe([[3.4, sy], [3.6, sy + 0.4], [2.4, sy + 1.2], [0.8, sy + 1.6], [0.6, sy + 3.6], [1.0, sy + 4.1], [0.2, sy + 5.0], [0.01, sy + 5.6]], 24)); // canopy and pinnacle
  const topY = sy + 5.6;
  // prayer flags radiating from the spire to the plaza edge (strings of coloured quads)
  const cols = [0x2a6ccf, 0xf2f2f2, 0xd33a2c, 0x2e9d4a, 0xf0c419];
  const flagMats = cols.map((c) => M.plain(c, { roughness: 0.9, side: THREE.DoubleSide }));
  const line = M.plain(0x777777);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2; const A = new THREE.Vector3(0, sy + 1, 0), B = new THREE.Vector3(Math.cos(a) * 44, 6.5, Math.sin(a) * 44);
    const N = 30; const pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector3().lerpVectors(A, B, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * 3, 0))); }
    b.add(line, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 3));
    for (let i = 2; i < N; i++) { const p = pts[i]; const q = new THREE.PlaneGeometry(0.5, 0.65).translate(0, -0.33, 0).rotateY(-a + Math.PI / 2).translate(p.x, p.y, p.z); b.add(flagMats[i % 5], q, { uv: 'keep' }); }
  }
  // poles at the flag-string ends on the outer terrace
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; b.add(line, new THREE.CylinderGeometry(0.08, 0.1, 6.6, 6).translate(Math.cos(a) * 44, 3.3, Math.sin(a) * 44)); }
  // prayer-wheel wall around the base
  b.add(brick, new THREE.CylinderGeometry(48, 48, 1.6, 96, 1, true).translate(0, 0.8, 0));
  const wheel = new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10); const wm = []; for (let i = 0; i < 147; i++) { const a = i / 147 * Math.PI * 2; wm.push(new THREE.Matrix4().makeTranslation(Math.cos(a) * 48.4, 0.9, Math.sin(a) * 48.4)); }
  b.inst(gold, wheel, wm);
  // houses and monasteries ringing the plaza (4–6 storeys, brick and whitewash, flat roofs)
  const walls = [M.windows({ wall: '#efe9dc', glass: '#3a2a20', frame: '#6e3a22', floorH: 3, bayW: 2.6, winW: 1.2, winH: 1.4, seed: 3 }), M.windows({ wall: '#8f4f36', glass: '#2a1f18', frame: '#5a3020', floorH: 3, bayW: 2.6, winW: 1.2, winH: 1.4, seed: 4 }), M.windows({ wall: '#d9c9a8', glass: '#2a2a2a', floorH: 3.1, bayW: 2.8, winW: 1.3, winH: 1.5, seed: 5 })];
  for (let i = 0; i < 52; i++) { const a = (i + R() * 0.3) / 52 * Math.PI * 2; const r = 66 + R() * 6; const h = 9 + Math.floor(R() * 4) * 3; const w = 7 + R() * 5;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 3), Math.cos(a - Math.PI / 3))) < 0.5) continue; // the street toward the camera stays open
    b.box(walls[Math.floor(R() * 3)], w, h, 11, Math.cos(a) * (r + 5), 0, Math.sin(a) * (r + 5), -a); }
  b.add(M.ground('paving', { c0: '#8f877c', c1: '#a1998d', c2: '#7c756b' }), new THREE.CylinderGeometry(66, 66, 0.2, 96).translate(0, 0.0, 0), { scale: 0.5 });
  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'asphalt', tint: 0x9c968c },
    camera: { dist: 125, el: 13, az: 30, target: [0, 15, 0], max: 2500, portrait: { dist: 150, el: 13, az: 30, target: [0, 17, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-42, 0, -42), new THREE.Vector3(42, topY, 42)), shadowRadius: 140, fogDensity: 1 / 2600, personAt: [52, 0.1, 10], nightBoost: 1.5,
  };
}
// The harmika's painted eyes, third eye and "1"-shaped nose on a transparent canvas.
function eyesTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const x = c.getContext('2d');
  x.strokeStyle = '#111'; x.fillStyle = '#111'; x.lineWidth = 9;
  for (const s of [-1, 1]) {
    const cx = 256 + s * 120;
    x.beginPath(); x.moveTo(cx - 92, 150); x.quadraticCurveTo(cx, 80, cx + 92, 150); x.quadraticCurveTo(cx, 200, cx - 92, 150); x.fillStyle = '#fbfbf8'; x.fill(); x.stroke();
    x.fillStyle = '#1b3f8f'; x.beginPath(); x.arc(cx + s * -6, 146, 28, 0, Math.PI * 2); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(cx + s * -6, 146, 14, 0, Math.PI * 2); x.fill();
    x.lineWidth = 12; x.beginPath(); x.moveTo(cx - 100, 92); x.quadraticCurveTo(cx, 40, cx + 100, 90); x.stroke(); x.lineWidth = 9; // brow
  }
  // nose: Nepali numeral one (a question-mark-like curl)
  x.strokeStyle = '#b8282a'; x.lineWidth = 14; x.beginPath(); x.moveTo(236, 170); x.quadraticCurveTo(286, 150, 262, 205); x.quadraticCurveTo(244, 240, 266, 290); x.stroke();
  x.fillStyle = '#b8282a'; x.beginPath(); x.arc(256, 70, 12, 0, Math.PI * 2); x.fill(); // third eye
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
