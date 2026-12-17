// Stonehenge (c. 3000–1500 BC), Salisbury Plain. Present-day state: sarsen circle 33 m across (originally 30
// uprights ~4.1 m tall with a continuous lintel ring; 17 uprights and 6 lintels stand today), five trilithons in a
// horseshoe opening to the NE (up to 7.3 m), bluestone circle and horseshoe, Altar Stone, Heel Stone 77 m out on
// the solstice axis (azimuth ~50°), surrounded by the circular bank & ditch (~110 m) and the Avenue.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { rng, fbm2 } from '../lib/noise.js';
import { radialTerrain } from '../lib/env.js';

const AX = 50 * Math.PI / 180;  // solstice axis azimuth (from north, clockwise); north = +z, east = +x
const dirAt = (az) => [Math.sin(az), Math.cos(az)];

// irregular dressed stone: subdivided box, tapered, with noise
function rock(w, h, d, seed, taper = 0.85, rough = 0.12) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 6, 3); const p = g.attributes.position; const R = rng(seed);
  const o = R() * 100;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (y / h + 0.5);
    const s = 1 - (1 - taper) * t; x *= s; z *= s;
    const n = fbm2(x * 0.7 + o, y * 0.5 + z * 0.6 + o, 3) - 0.5;
    const top = t > 0.98 ? (fbm2(x * 0.9 + o, z * 0.9, 2) - 0.5) * 0.3 : 0;
    p.setXYZ(i, x + n * rough * w, y + top, z + n * rough * d * 1.4);
  }
  g.translate(0, h / 2, 0); g.computeVertexNormals(); return g;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(41);
  const sarsen = M.ground('rock', { c0: '#5f5c55', c1: '#6f6b62', c2: '#4a4842', phys: 3, detail: 0.8 });
  const blue = M.ground('rock', { c0: '#45494b', c1: '#53585a', c2: '#383b3d', phys: 2, detail: 0.6 });
  const place = (geo, x, z, rotY, tiltX = 0, tiltZ = 0, y = -0.3) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, tiltZ, 'YXZ')), new THREE.Vector3(1, 1, 1)); return { matrix: m }; };
  // ---- sarsen circle (inner face diameter ~29.6 m, centre line r = 15.6 m) ----
  const r0 = 15.6; const standing = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 16, 21, 22, 27, 28, 29]);
  const lintels = new Set([0, 1, 2, 3, 4, 28]); const fallen = new Set([12, 15, 19, 23, 25]);
  for (let i = 0; i < 30; i++) {
    const a = AX - Math.PI / 30 + i / 30 * Math.PI * 2; const [sx, sz] = dirAt(a); const x = sx * r0, z = sz * r0;
    const lean = (R() - 0.5) * 0.06;
    if (standing.has(i)) b.add(sarsen, rock(2.1, 4.4 + R() * 0.3, 1.1, 100 + i, 0.9, 0.08), place(null, x, z, a, lean, (R() - 0.5) * 0.05));
    else if (fallen.has(i)) b.add(sarsen, rock(2.0, 4.2, 1.0, 100 + i, 0.9, 0.1), place(null, x + sx * 2.4, z + sz * 2.4, a, Math.PI / 2 * 0.97, 0.1, 0.25));
    else if (R() < 0.5) b.add(sarsen, rock(1.6, 0.6 + R() * 0.6, 0.9, 100 + i, 0.8, 0.2), place(null, x, z, a)); // stump
  }
  // lintels: curved to follow the ring, mortise-and-tenon seated on the uprights
  for (const i of lintels) {
    const a0 = AX - Math.PI / 30 + i / 30 * Math.PI * 2, a1 = a0 + Math.PI * 2 / 30; const am = (a0 + a1) / 2;
    const L = 2 * r0 * Math.sin(Math.PI / 30) + 1.6; const [sx, sz] = dirAt(am);
    const lg = rock(L, 0.8, 1.05, 300 + i, 1, 0.05); lg.translate(0, 0, 0);
    b.add(sarsen, lg, place(null, sx * r0 * Math.cos(Math.PI / 30), sz * r0 * Math.cos(Math.PI / 30), am + Math.PI / 2, 0, 0, 4.25));
  }
  // ---- trilithon horseshoe, open to the NE ----
  const tri = [
    { a: AX + Math.PI, r: 7.5, h: 7.0, both: false, lintel: false, fallenLintel: true },   // Great Trilithon (one upright leaning)
    { a: AX + Math.PI - 0.72, r: 8.6, h: 6.3, both: true, lintel: true },
    { a: AX + Math.PI + 0.72, r: 8.6, h: 6.3, both: false, lintel: false },
    { a: AX + Math.PI - 1.4, r: 9.2, h: 5.9, both: true, lintel: true },
    { a: AX + Math.PI + 1.4, r: 9.2, h: 5.9, both: true, lintel: true },
  ];
  tri.forEach((t, k) => {
    const [sx, sz] = dirAt(t.a); const tx = -sz, tz = sx; const cx = sx * t.r, cz = sz * t.r;
    for (const s of t.both ? [-1, 1] : [-1]) b.add(sarsen, rock(2.3, t.h, 1.3, 500 + k * 2 + (s > 0 ? 1 : 0), 0.88, 0.07), place(null, cx + tx * s * 1.4, cz + tz * s * 1.4, t.a + Math.PI / 2, k === 0 ? 0.12 : 0));
    if (!t.both) b.add(sarsen, rock(2.2, t.h, 1.2, 600 + k, 0.9, 0.08), place(null, cx + tx * 2.2 - sx * 3.5, cz + tz * 2.2 - sz * 3.5, t.a + 0.4, Math.PI / 2 * 0.96, 0, 0.4));
    if (t.lintel) b.add(sarsen, rock(4.9, 1.0, 1.2, 700 + k, 1, 0.05), place(null, cx, cz, t.a + Math.PI / 2, 0, 0, t.h - 0.3));
    if (t.fallenLintel) b.add(sarsen, rock(4.6, 1.0, 1.2, 777, 1, 0.06), place(null, cx - sx * 1.2, cz - sz * 1.2, t.a, Math.PI / 2 - 0.05, 0.2, 0.3));
  });
  // ---- bluestones: circle (r ~11.5) and inner horseshoe ----
  for (let i = 0; i < 60; i++) { if (R() < 0.45) continue; const a = i / 60 * Math.PI * 2; const [sx, sz] = dirAt(a); const h = 0.6 + R() * 1.6; b.add(blue, rock(0.9 + R() * 0.4, h, 0.6, 900 + i, 0.75, 0.15), place(null, sx * 11.6, sz * 11.6, a, (R() - 0.5) * 0.2, (R() - 0.5) * 0.2)); }
  for (let i = 0; i < 19; i++) { const a = AX + Math.PI + (i / 18 - 0.5) * 3.2; if (R() < 0.35) continue; const [sx, sz] = dirAt(a); b.add(blue, rock(0.7, 1.4 + R() * 0.8, 0.55, 1000 + i, 0.6, 0.1), place(null, sx * 5.6, sz * 5.6, a, (R() - 0.5) * 0.15)); }
  // Altar Stone (fallen, under the Great Trilithon) and the Slaughter & Heel stones on the axis
  { const [sx, sz] = dirAt(AX + Math.PI); b.add(M.ground('rock', { c0: '#5d5249', c1: '#6a5e53', c2: '#4a4139', phys: 2 }), rock(4.9, 0.5, 1.0, 1200, 1, 0.08), place(null, sx * 4.8, sz * 4.8, AX + Math.PI / 2, 0, 0, -0.1)); }
  { const [sx, sz] = dirAt(AX); b.add(sarsen, rock(2.4, 4.7, 2.0, 1300, 0.7, 0.16), place(null, sx * 77, sz * 77, AX, 0.27, 0)); b.add(sarsen, rock(2.1, 0.7, 6.4, 1301, 1, 0.1), place(null, sx * 33, sz * 33, AX, 0, 0, -0.2)); }
  // station stones (two survive)
  for (const k of [0.3, 3.45]) { const [sx, sz] = dirAt(AX + k); b.add(sarsen, rock(1.2, 1.6, 0.9, 1400 + k * 10, 0.8, 0.15), place(null, sx * 37, sz * 37, AX + k)); }
  b.finish({ group: g });

  // ---- Salisbury Plain: gentle chalk downland, the bank & ditch, the Avenue, visitor path ----
  const avDir = dirAt(AX);
  const heightFn = (x, z) => {
    let h = (fbm2(x / 900 + 3, z / 900 + 7, 4) - 0.5) * 26 + (fbm2(x / 160, z / 160, 3) - 0.5) * 2.2;
    const r = Math.hypot(x, z); h -= Math.max(0, 1 - r / 260) * 0 ;
    const along = x * avDir[0] + z * avDir[1], across = -x * avDir[1] + z * avDir[0];
    if (along > 52 && along < 600) for (const s of [-1, 1]) { const q = (across - s * 11) / 1.6; h += 0.45 * Math.exp(-q * q); }  // Avenue banks
    const f = THREE.MathUtils.smoothstep(r, 90, 450); const ring = (r - 52) / 3.2, bank = (r - 47) / 2.6; const ditchBank = -1.2 * Math.exp(-ring * ring) + 0.6 * Math.exp(-bank * bank); return h * (0.03 + 0.97 * f) + ditchBank;
  };
  g.add(radialTerrain({ rMax: 7000, rings: 300, segs: 360, power: 2.4, heightFn, layers: { low: 'grass', mid: 'grass' } }));
  // visitor path (gravel) circling the monument
  const pb = new Builder(); const gr = M.ground('dirt');
  pb.add(gr, new THREE.RingGeometry(29.2, 31, 160).rotateX(-Math.PI / 2).translate(0, 0.12, 0));
  g.add(pb.finish());
  return { group: g, ground: null, camera: { dist: 62, el: 12, az: 215, target: [0, 2.5, 0], max: 2500 }, focus: new THREE.Box3(new THREE.Vector3(-17, 0, -17), new THREE.Vector3(17, 7.3, 17)), shadowRadius: 90, fogDensity: 1 / 3200, personAt: [0, 0, -30] };
}
