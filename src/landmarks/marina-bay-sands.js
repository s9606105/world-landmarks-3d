// Marina Bay Sands (Moshe Safdie, 2010), Singapore. Three 55-storey hotel towers, 194 m, in a row along Bayfront
// Avenue; each tower is two legs – a straight eastern leg and a curved western leg that lean together like a
// deck of cards and merge at level 23 – joined by the 340 m SkyPark with its 150 m infinity pool and a 67 m
// cantilever to the north. Around it: The Shoppes podium and the bay promenade, the lotus-shaped ArtScience Museum,
// Helix Bridge, Gardens by the Bay with the Supertrees and the two cooled conservatories, the Singapore Flyer,
// the Esplanade "durians", and the CBD skyline across Marina Bay.
// Authoring frame: east = +x, north = +z. Ground y = 0, bay water y = -1.6.
import * as THREE from 'three';
import { Builder, prism, lathe, loft, beamMatrix, unitCyl } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { city, trees, scatter } from '../lib/env.js';
import { rng } from '../lib/noise.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// Marina Bay, the Singapore River mouth and the Marina Channel (CCW)
const BAY = [[-150, -120], [-150, 250], [-95, 410], [40, 560], [170, 760], [150, 980], [-120, 1180], [-480, 1160], [-640, 1060], [-700, 1120], [-900, 1150], [-920, 1040], [-760, 960], [-880, 820],
  [-1010, 520], [-980, 120], [-760, -90], [-470, -150], [-330, -260], [-250, -1600], [-120, -1600], [-170, -200]].reverse();
// Singapore Strait off Marina South and the East Coast
const SEA = [[620, -8800], [8800, -8800], [8800, 2200], [1700, 1600], [980, 420], [700, -120], [560, -900]].reverse();
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const TZ = [-92, 0, 92], ZW = 19; // tower centres along the row, half-length of each tower

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(2010);
  const glassE = M.curtain({ glass: '#7f99a8', spandrel: '#c9ced2', frame: '#d9dcdf', floorH: 3.45, panelW: 1.6, seed: 101 });
  const glassW = M.curtain({ glass: '#6f8c9e', spandrel: '#b9c0c6', frame: '#e3e5e7', floorH: 3.45, panelW: 2.0, seed: 102 });
  const steel = M.metal('#c6cbd0', { roughness: 0.3 }); const white = M.paint('#eef0f1', { roughness: 0.45 });
  const atrium = M.glass(0x9ab8c4, { roughness: 0.04, opacity: 0.55 });
  const pool = M.plain(0x2f9ccc, { roughness: 0.05, metalness: 0.1, env: 1.5 });
  const deck = M.wood('#9b7a58');
  const lights = M.emissive(0xfff0d0, 1.4); lights.color = new THREE.Color(0xd8dde2);

  // ---------- the three towers ----------
  const xIn = (y) => (y < 82 ? -2 - 39 * Math.pow(1 - y / 82, 1.55) : -2), T = 13;
  for (const zc of TZ) {
    // east leg (straight) and west leg (curved, leaning in)
    b.add(glassE, prism(rect(-2, 12, zc - ZW, zc + ZW), 0, 191));
    const rings = []; for (let i = 0; i <= 16; i++) { const y = 82 * i / 16, xi = xIn(y); rings.push({ y, poly: rect(xi - T, xi, zc - ZW, zc + ZW) }); }
    rings.push({ y: 191, poly: rect(-2 - T, -2, zc - ZW, zc + ZW) });
    b.add(glassW, loft(rings, { caps: 'both' }));
    // balcony fins on the curved west face, floor slabs on the gable ends
    for (let y = 4; y < 189; y += 3.45) { const xo = xIn(y) - T; b.add(white, new THREE.BoxGeometry(0.9, 0.22, 2 * ZW + 0.4).translate(xo - 0.4, y, zc)); }
    for (const s of [-1, 1]) for (let y = 4; y < 189; y += 6.9) b.add(white, new THREE.BoxGeometry(T + 14 + 2, 0.3, 0.5).translate(-2.5, y, zc + s * (ZW + 0.2)));
  }
  { // glazed lobby atrium between the legs, running through all three towers: section between the legs, extruded along the row
    const s = new THREE.Shape(); s.moveTo(-2, 0); s.lineTo(xIn(0) + 0.5, 0); for (let i = 1; i <= 10; i++) { const y = 46 * i / 10; s.lineTo(xIn(y) + 0.5, y); } s.lineTo(-2, 46); s.lineTo(-2, 0);
    const z0 = TZ[0] - ZW - 6, z1 = TZ[2] + ZW + 6;
    const ag = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 4 }); ag.translate(0, 0, z0); b.add(atrium, ag, { uv: 'keep' });
    for (let z = z0; z <= z1; z += 8) { b.add(steel, unitCyl(6), { matrix: beamMatrix([xIn(0) + 0.6, 0.3, z], [xIn(40) + 0.6, 40, z], 0.35, 0.35) }); }
  }
  // ---------- SkyPark: a 340 m "ship" with the infinity pool and the northern cantilever ----------
  const SZ0 = -150, SZ1 = 190, SY = 191;
  const hull = new THREE.Shape(); const hx0 = -21, hx1 = 18;
  hull.moveTo(hx0 + 3, SZ0); hull.lineTo(hx1 - 3, SZ0); hull.quadraticCurveTo(hx1, SZ0 + 2, hx1, SZ0 + 14); hull.lineTo(hx1, SZ1 - 60); hull.quadraticCurveTo(hx1 - 2, SZ1 - 8, (hx0 + hx1) / 2 + 4, SZ1);
  hull.quadraticCurveTo(hx0 + 1, SZ1 - 10, hx0, SZ1 - 62); hull.lineTo(hx0, SZ0 + 14); hull.quadraticCurveTo(hx0, SZ0 + 2, hx0 + 3, SZ0);
  const hullPts = hull.getPoints(10).map(p => [p.x, p.y]);
  const hullCCW = (() => { let a = 0; for (let i = 0; i < hullPts.length; i++) { const [x1, z1] = hullPts[i], [x2, z2] = hullPts[(i + 1) % hullPts.length]; a += x1 * z2 - x2 * z1; } return a > 0 ? hullPts : hullPts.slice().reverse(); })();
  const shrink = (pts, k, dx = 0) => pts.map(([x, z]) => [((x - (hx0 + hx1) / 2) * k) + (hx0 + hx1) / 2 + dx, (z - (SZ0 + SZ1) / 2) * (0.5 + k / 2) + (SZ0 + SZ1) / 2]);
  b.add(steel, loft([{ y: SY - 3.5, poly: shrink(hullCCW, 0.82) }, { y: SY + 1.2, poly: hullCCW }], { caps: 'both' }));
  b.add(white, prism(hullCCW, SY + 1.2, SY + 2.6));
  b.add(deck, prism(shrink(hullCCW, 0.96), SY + 2.6, SY + 2.9, 'top'));
  // infinity pool on the west (bay) side, three basins
  for (const [z0, z1] of [[-128, -78], [-74, -24], [-20, 30]]) { b.add(white, prism(rect(hx0 + 0.6, -7, z0, z1), SY + 2.6, SY + 3.4)); b.add(pool, prism(rect(hx0 + 0.9, -7.4, z0 + 0.4, z1 - 0.4), SY + 3.3, SY + 3.42, 'top')); }
  for (let z = -128; z < 30; z += 2.2) { const ch = new THREE.BoxGeometry(1.4, 0.35, 0.6); ch.translate(-5, SY + 3.1, z); b.add(white, ch); }
  // restaurants & pavilions on the east side, the observation deck on the cantilever
  for (const [z0, z1, h] of [[-120, -95, 5], [-60, -20, 6], [20, 60, 5.5], [95, 130, 6]]) { b.add(glassE, prism(rect(-2, hx1 - 2, z0, z1), SY + 2.9, SY + 2.9 + h)); b.add(white, prism(rect(-3, hx1 - 1, z0 - 1, z1 + 1), SY + 2.9 + h, SY + 3.5 + h)); }
  for (let z = SZ0 + 6; z < SZ1 - 12; z += 4.5) for (const x of [hx1 - 1.2, -6.2]) b.add(steel, new THREE.BoxGeometry(0.06, 1.2, 4.4).translate(x, SY + 3.5, z));
  // light strip along the bay side of the hull: set into the sloped side where it actually is at that z and height
  // (a straight line at hx0 hovered off the tapered ends and the inward-raked lower hull)
  { const mid = (hx0 + hx1) / 2, yL = SY + 0.4, k = 0.82 + 0.18 * (yL - (SY - 3.5)) / 4.7;
    const westAt = (z) => { let w = Infinity; for (let i = 0; i < hullCCW.length; i++) { const [x1, z1] = hullCCW[i], [x2, z2] = hullCCW[(i + 1) % hullCCW.length]; if ((z1 > z) !== (z2 > z)) w = Math.min(w, x1 + (x2 - x1) * (z - z1) / (z2 - z1)); } return w; };
    for (let z = SZ0 + 2; z < SZ1 - 8; z += 10) { const w = Math.max(westAt(z - 2), westAt(z + 2)); if (!isFinite(w) || w > hx0 + 2) continue; b.add(lights, new THREE.BoxGeometry(0.3, 0.3, 4).translate(mid + (w - mid) * k + 0.1, yL, z)); } }
  // ---------- podium: The Shoppes, Sands Expo, casino ----------
  const podium = M.curtain({ glass: '#879fae', spandrel: '#d5d9dc', frame: '#e8eaec', floorH: 5.5, panelW: 3, seed: 103 });
  b.add(podium, prism([[-148, -110], [-62, -110], [-62, 260], [-90, 330], [-148, 250]], 0, 18));
  for (let k = 0; k < 9; k++) { const z = -100 + k * 40; const r = new THREE.CylinderGeometry(20, 20, 82, 20, 1, false, -Math.PI / 2, Math.PI); r.rotateZ(Math.PI / 2); r.scale(1, 0.32, 1); r.translate(-105, 18, z); b.add(white, r); }
  b.add(podium, prism(rect(18, 150, -125, 125), 0, 34)); b.add(white, prism(rect(16, 152, -127, 127), 34, 36));
  b.add(M.ground('paving', { c0: '#c9c3b8' }), prism([[-150, -120], [-150, 250], [-95, 410], [40, 560], [170, 560], [170, -300], [-170, -300]], 0, 0.05, 'top'));
  // Crystal Pavilions in the bay
  for (const [x, z, s] of [[-210, 150, 1], [-215, 60, 0.85]]) { const pg = new THREE.ConeGeometry(22 * s, 24 * s, 5, 1); pg.rotateZ(0.25); pg.translate(x, 9, z); b.add(atrium, pg); b.add(steel, new THREE.BoxGeometry(44 * s, 2, 44 * s).translate(x, -1, z)); }
  // ---------- ArtScience Museum: lotus of ten "fingers" ----------
  {
    const ax = -95, az = 430; const pet = M.plain(0xf1f2f0, { roughness: 0.35, metalness: 0.15 });
    b.add(M.plain(0x5c8e9a, { roughness: 0.1, env: 1.2 }), lathe([[0, 0], [34, 0], [34, 0.6], [0, 0.6]], 32).translate(ax, 0, az));
    b.add(pet, lathe([[0, 3], [14, 3], [19, 9], [17, 15], [0, 16]], 24).translate(ax, 0, az));
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI * 0.05 + (k / 9) * Math.PI * 1.1, h = 28 + 22 * Math.sin((k / 9) * Math.PI), tilt = 0.55 - 0.25 * Math.sin((k / 9) * Math.PI);
      const p = new THREE.SphereGeometry(1, 16, 12); p.scale(5.2, h / 2, 9.5); p.translate(0, h / 2, 0); p.rotateX(0); p.rotateZ(-tilt); p.rotateY(-a);
      p.translate(ax + Math.cos(a) * 6, 8, az + Math.sin(a) * 6); b.add(pet, p);
    }
  }
  // ---------- Helix Bridge ----------
  {
    const p0 = new THREE.Vector3(10, 5, 545), p1 = new THREE.Vector3(250, 5, 760), L = p0.distanceTo(p1), dir = p1.clone().sub(p0).normalize(), n = new THREE.Vector3(-dir.z, 0, dir.x);
    b.add(steel, unitCyl(8), { matrix: beamMatrix(p0.toArray(), p1.toArray(), 7, 1.2) });
    for (let i = 0; i < 160; i++) for (const ph of [0, Math.PI]) { const t0 = i / 160, t1 = (i + 1) / 160; const pt = (t) => { const a = t * L / 6 + ph; return p0.clone().addScaledVector(dir, t * L).addScaledVector(n, Math.cos(a) * 5.5).add(new THREE.Vector3(0, 5.5 + Math.sin(a) * 5.5, 0)).toArray(); }; b.add(steel, unitCyl(5), { matrix: beamMatrix(pt(t0), pt(t1), 0.35, 0.35) }); }
  }
  // ---------- Gardens by the Bay: Supertrees and the two conservatories ----------
  {
    const trunk = M.plain(0x6c5a6e, { roughness: 0.7 }), canopy = M.plain(0x7a4f8a, { roughness: 0.6 }), green = M.plain(0x4e7a3a, { roughness: 0.9 });
    const glow = M.emissive(0xd36bff, 1.2); glow.color = new THREE.Color(0x7a4f8a);
    const grove = [[300, -330, 50], [255, -360, 42], [345, -300, 30], [270, -290, 30], [320, -380, 28], [230, -320, 26], [360, -350, 33], [290, -410, 25], [210, -380, 27], [380, -400, 26], [240, -440, 25], [330, -260, 25]];
    for (const [x, z, H] of grove) {
      b.add(trunk, lathe([[3.2, 0], [2.2, H * 0.2], [1.5, H * 0.6], [1.8, H * 0.86], [0, H * 0.86]], 12).translate(x, 0, z));
      b.add(green, lathe([[3.5, 0], [2.5, H * 0.2], [1.8, H * 0.6], [1.9, H * 0.84], [0, H * 0.84]], 8).translate(x, 0, z), { scale: 1 });
      const cr = lathe([[2, 0], [H * 0.28, H * 0.12], [H * 0.3, H * 0.15], [H * 0.27, H * 0.15], [1.8, 0.4]], 18); cr.translate(x, H * 0.85, z); b.add(canopy, cr);
      for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; b.add(glow, unitCyl(4), { matrix: beamMatrix([x + Math.cos(a) * 2, H * 0.86, z + Math.sin(a) * 2], [x + Math.cos(a) * H * 0.29, H * 0.98, z + Math.sin(a) * H * 0.29], 0.25, 0.25) }); }
    }
    // OCBC Skyway between the two tallest
    b.add(steel, unitCyl(6), { matrix: beamMatrix([300, 22, -330], [255, 22, -360], 1.6, 0.5) });
    const dome = (x, z, rx, rz, h, rot) => { const d = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2); d.scale(rx, h, rz); d.rotateY(rot); d.translate(x, 0, z); b.add(atrium, d, { uv: 'keep' });
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI; const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI; pts.push(new THREE.Vector3(Math.cos(t) * Math.cos(a) * rx, Math.sin(t) * h, Math.cos(t) * Math.sin(a) * rz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(new THREE.Vector3(x, 0, z))); } for (let i = 0; i < 10; i++) b.add(steel, unitCyl(5), { matrix: beamMatrix(pts[i].toArray(), pts[i + 1].toArray(), 0.6, 0.6) }); } };
    dome(80, -610, 95, 60, 38, 0.5); dome(-20, -520, 70, 52, 58, 0.3);
    b.add(green, prism(rect(-120, 520, -760, -180), 0.04, 0.1, 'top'));
  }
  // ---------- Singapore Flyer ----------
  {
    const fx = 330, fz = 1130, Rw = 75, cy = 90; const axis = new THREE.Vector3(Math.cos(0.4), 0, -Math.sin(0.4));
    const rim = new THREE.TorusGeometry(Rw, 0.9, 6, 96); rim.rotateY(Math.PI / 2 - 0.4 + Math.PI / 2); rim.translate(fx, cy, fz); b.add(steel, rim);
    const u = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3().crossVectors(axis, u);
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; const p = new THREE.Vector3(fx, cy, fz).addScaledVector(u, Math.cos(a) * Rw).addScaledVector(v, Math.sin(a) * Rw);
      b.add(steel, unitCyl(4), { matrix: beamMatrix([fx, cy, fz], p.toArray(), 0.25, 0.25) });
      const cap = new THREE.CapsuleGeometry(1.9, 4.5, 4, 10); cap.rotateX(Math.PI / 2); cap.translate(p.x, p.y - 2.5, p.z); b.add(atrium, cap); }
    for (const s of [-1, 1]) b.add(white, unitCyl(8), { matrix: beamMatrix([fx + axis.x * s * 14 + v.x * 30, 0, fz + axis.z * s * 14 + v.z * 30], [fx, cy, fz], 2.2, 2.2) });
    b.add(podium, prism(rect(fx - 70, fx + 70, fz - 40, fz + 40), 0, 12));
  }
  // ---------- Esplanade "durians" ----------
  for (const [x, z, rx, rz, h] of [[-470, 1270, 75, 55, 32], [-340, 1250, 60, 48, 28]]) {
    const d = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2); d.scale(rx, h, rz); d.translate(x, 0, z); b.add(M.metal('#8c8f84', { roughness: 0.55 }), d, { uv: 'keep' });
    const spikes = []; for (let i = 0; i < 700; i++) { const a = R() * Math.PI * 2, t = Math.acos(R() * 0.95); const p = new THREE.Vector3(Math.cos(a) * Math.sin(t) * rx, Math.cos(t) * h, Math.sin(a) * Math.sin(t) * rz); const nrm = new THREE.Vector3(p.x / rx / rx, p.y / h / h, p.z / rz / rz).normalize(); spikes.push(new THREE.Matrix4().compose(p.add(new THREE.Vector3(x, 0, z)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm), new THREE.Vector3(1, 1, 1))); }
    b.inst(M.metal('#7d8076', { roughness: 0.5 }), new THREE.ConeGeometry(1.1, 2.4, 3).translate(0, 1.1, 0), spikes);
  }
  // Merlion at the river mouth
  { const mx = -905, mz = 990; const mw = M.plain(0xe9e6df, { roughness: 0.6 });
    b.add(mw, lathe([[1.6, 0], [1.4, 4], [1.0, 5.5], [0, 6.2]], 10).translate(mx, 1, mz)); b.add(mw, new THREE.SphereGeometry(1.4, 12, 10).translate(mx, 7.4, mz)); b.add(M.paint('#d8dde0'), prism(rect(mx - 3, mx + 3, mz - 3, mz + 3), -1.6, 1)); }
  b.finish({ group: g });

  // ---------- land, CBD skyline, Marina Centre, trees ----------
  const land = new THREE.Shape([[-9000, -9000], [9000, -9000], [9000, 9000], [-9000, 9000]].map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const H of [BAY, SEA]) land.holes.push(new THREE.Path(H.map(([x, z]) => new THREE.Vector2(x, -z))));
  const lg = new THREE.ShapeGeometry(land); lg.rotateX(-Math.PI / 2); const uv = lg.attributes.uv, pa = lg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i), -pa.getZ(i));
  const lm = new THREE.Mesh(lg, M.ground('grass', { c0: '#6f8a4a' })); lm.receiveShadow = true; g.add(lm);
  // sea wall along the bay
  const wall = new Builder(); for (const H of [BAY, SEA]) wall.add(M.concrete('#b8b2a6'), prism(H.slice().reverse(), -1.6, 0.25, 'none')); wall.finish({ group: g });
  const wet = (x, z) => inPoly(BAY, x, z) || inPoly(SEA, x, z);
  const onLand = (x, z, pad = 25) => !wet(x, z) && !wet(x + pad, z) && !wet(x - pad, z) && !wet(x, z + pad) && !wet(x, z - pad);
  const cbd = (x, z) => (x < -1030 && x > -2100 && z > -350 && z < 1000) || (x > -780 && x < -360 && z > -760 && z < -200) || (x < -950 && z > 1000 && z < 1700);
  g.add(city({ rInner: 400, rOuter: 2600, block: 64, street: 22, seed: 65, hMin: 90, hMax: 245, tallChance: 0.25, tallMax: 290, density: 0.9, groundKind: 'asphalt',
    groundMask: (x, z) => cbd(x, z) && onLand(x, z, 40), exclude: (x, z) => !cbd(x, z) || !onLand(x, z, 45) }));
  g.add(city({ rInner: 700, rOuter: 3200, block: 70, street: 24, seed: 66, hMin: 25, hMax: 110, tallChance: 0.08, tallMax: 160, density: 0.75, groundKind: 'asphalt',
    groundMask: (x, z) => !cbd(x, z) && onLand(x, z, 40) && !(x > -200 && x < 1500 && z < 560 && z > -1800), exclude: (x, z) => cbd(x, z) || !onLand(x, z, 50) || (x > -250 && x < 1600 && z < 620 && z > -1900) || Math.hypot(x - 330, z - 1130) < 130 || Math.hypot(x + 400, z - 1260) < 140 }));
  const palms = scatter(900, { r0: 60, r1: 900, seed: 7, test: (x, z) => onLand(x, z, 8) && !cbd(x, z) && !(x > -150 && x < 155 && z > -130 && z < 330) && !(x > 15 && x < 155 && z > -130 && z < 130) && !(Math.hypot(x + 95, z - 430) < 40) && !(x > -125 && x < 525 && z < -500 && z > -770) });
  g.add(trees(palms.filter((_, i) => i % 3 === 0), { kind: 'palm', scale: 1.5, seed: 8 }));
  g.add(trees(palms.filter((_, i) => i % 3 !== 0), { kind: 'broadleaf', scale: 2.2, seed: 9, color: 0x3f6b2c }));

  return {
    group: g, ground: null,
    water: { size: 24000, y: -1.6, color: 0x24474f, distortion: 1.1, wave: 0.3 },
    camera: { dist: 760, el: 6, az: 302, target: [-50, 95, 40], min: 25, max: 12000, fov: 40 },
    focus: new THREE.Box3(new THREE.Vector3(-160, 0, -160), new THREE.Vector3(160, 200, 200)), shadowRadius: 520, shadowCenter: new THREE.Vector3(-60, 0, 60), fogDensity: 1 / 5000, personAt: [-145, 0.1, 30],
  };
}
