// Leaning Tower of Pisa (1173–1372): 55.86 m on the low side, 56.67 m on the high side; base diameter 15.48 m;
// tilt about 3.97° to the south (after the 1990–2001 stabilisation). Eight storeys: blind arcade of 15 half
// columns, six open loggias of 30 columns each, and the narrower belfry. Piazza dei Miracoli with the Duomo and
// the Baptistery (34 m across, 54.86 m high) on its lawn.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { arcadeRing } from '../lib/italy.js';
import { floodlit } from '../lib/lattice.js';
import { trees, rowPoints } from '../lib/env.js';
import { column, colonnade } from '../lib/classic.js';

export async function build() {
  const g = new THREE.Group();
  const marble = floodlit(M.marble('#ece6d6'), 0xffe9c4, 0.55);
  const grey = floodlit(M.marble('#c9c3b5'), 0xffe9c4, 0.5);
  const dark = M.plain('#3b3833', { roughness: 0.9 });
  const tower = new Builder();
  // ground storey: solid drum with 15 engaged columns and blind arches
  tower.add(marble, lathe([[8.4, 0], [8.4, 0.5], [8.0, 0.5], [8.0, 1.0], [7.7, 1.0], [7.7, 11.3]], 64), { uv: 'keep' });
  arcadeRing(tower, marble, grey, { n: 15, r: 7.82, y: 1.0, h: 8.4, colR: 0.38, archDepth: 0.35 });
  for (let i = 0; i < 15; i++) { const a = (i + 0.5) / 15 * Math.PI * 2; tower.add(grey, new THREE.CircleGeometry(0.55, 16).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 7.74, 9.6, Math.sin(a) * 7.74)); }
  tower.add(dark, new THREE.BoxGeometry(1.8, 3.4, 0.4).translate(0, 2.7, 7.62));             // door
  let y = 11.3; const LH = 6.1;
  for (let f = 0; f < 6; f++) {
    tower.add(grey, lathe([[8.05, y], [8.05, y + 0.6], [7.8, y + 0.75]], 64), { uv: 'keep' });                 // cornice/floor
    tower.add(marble, lathe([[6.2, y], [6.2, y + LH]], 48), { uv: 'keep' });                                     // inner wall
    for (let k = 0; k < 6; k++) tower.add(grey, lathe([[6.22, y + 0.9 + k * 0.85], [6.22, y + 1.2 + k * 0.85]], 48), { uv: 'keep' }); // banding
    arcadeRing(tower, marble, marble, { n: 30, r: 7.55, y: y + 0.75, h: 4.1, colR: 0.2, archDepth: 0.4 });
    tower.add(marble, lathe([[7.9, y + LH - 0.55], [7.9, y + LH], [6.2, y + LH]], 64), { uv: 'keep' });
    // little doors from the inner stair to each loggia
    tower.add(dark, new THREE.BoxGeometry(0.9, 2.2, 0.3).translate(0, y + 1.9, 6.15));
    y += LH;
  }
  // belfry (narrower) with its arched openings and the iron balustrade
  tower.add(grey, lathe([[8.0, y], [8.0, y + 0.6], [7.6, y + 0.7]], 64), { uv: 'keep' });
  tower.add(marble, lathe([[5.2, y], [5.2, y + 7.2], [5.6, y + 7.4], [5.6, y + 7.9], [0, y + 8.0]], 48), { uv: 'keep' });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tower.add(dark, new THREE.BoxGeometry(1.5, 3.6, 0.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 5.15, y + 2.8, Math.sin(a) * 5.15)); }
  const rail = M.metal('#3e4044'); for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; tower.add(rail, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 4).translate(Math.cos(a) * 7.8, y + 1.25, Math.sin(a) * 7.8)); }
  tower.add(rail, new THREE.TorusGeometry(7.8, 0.04, 4, 64).rotateX(Math.PI / 2).translate(0, y + 1.8, 0));
  const tg = tower.finish();
  tg.rotation.x = -3.97 * Math.PI / 180; g.add(tg);   // top displaced ~3.9 m to the south (−z)

  // ---- Duomo (Latin cross, 100 m; four-tier arcaded facade 35 m; elliptical dome) ----
  const b = new Builder(); const stripe = floodlit(M.stone({ color: '#e4ddcc', bw: 1.6, bh: 0.6, cols: 3, weather: 0.15, seed: 111 }), 0xffe9c4, 0.4);
  const lead = M.metal('#6b6f72', { roughness: 0.6 }); const cor = column({ r: 0.32, h: 4.4, order: 'corinthian', seg: 16 });
  const DX = -78, DZ = 18;                                  // apse end near the tower
  b.box(stripe, 74, 27, 16, DX - 52, 0, DZ); for (const s of [-1, 1]) b.box(stripe, 74, 14, 9, DX - 52, 0, DZ + s * 12.5);
  b.box(stripe, 16, 27, 72, DX - 30, 0, DZ);               // transept
  b.add(stripe, new THREE.CylinderGeometry(8, 8, 27, 32, 1, false, 0, Math.PI).translate(DX - 22, 13.5, DZ));
  const roofG = (L, w, h, x, yy, z, rot = 0) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); const gg = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); gg.translate(0, 0, -L / 2); gg.rotateY(Math.PI / 2 + rot); gg.translate(x, yy, z); return gg; };
  b.add(lead, roofG(74, 17, 4.5, DX - 52, 27, DZ)); b.add(lead, roofG(72, 17, 4.5, DX - 30, 27, DZ, Math.PI / 2));
  for (const s of [-1, 1]) b.add(lead, roofG(74, 10, 2, DX - 52, 14, DZ + s * 12.5));
  b.add(stripe, new THREE.CylinderGeometry(7.5, 7.5, 8, 8).translate(DX - 30, 31, DZ)); b.add(lead, new THREE.SphereGeometry(7.6, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1.15).translate(DX - 30, 35, DZ));
  b.add(M.gold('#c49b45'), new THREE.ConeGeometry(0.5, 3, 8).translate(DX - 30, 42.8, DZ));
  // west facade: 4 tiers of arcades
  const FXp = DX - 89.2; b.box(stripe, 1.5, 34, 34, FXp, 0, DZ);
  for (const [yy, n, w] of [[2, 7, 32], [15, 19, 32], [21.5, 19, 32], [27.5, 8, 16], [31.5, 8, 16]]) { const pts = []; for (let i = 0; i < n; i++) pts.push([FXp - 1.2, yy, DZ - w / 2 + i * w / (n - 1)]); colonnade(b, marble, cor, pts); b.box(grey, 1.0, 0.6, w + 1, FXp - 1.2, yy + 4.4, DZ); }
  b.box(dark, 0.3, 7, 3.4, FXp - 0.8, 0, DZ); for (const s of [-1, 1]) b.box(dark, 0.3, 5.5, 2.4, FXp - 0.8, 0, DZ + s * 9);
  // ---- Baptistery (round, 34 m diameter, 54.86 m) ----
  const BX = DX - 150;
  b.add(stripe, lathe([[17.1, 0], [17.1, 18], [16.4, 18.3]], 64).translate(BX, 0, DZ), { uv: 'keep' });
  arcadeRing(b, marble, marble, { n: 60, r: 16.7, y: 18.3, h: 6, colR: 0.2, cx: BX, cz: DZ });
  b.add(stripe, lathe([[16.2, 18], [16.2, 30], [16.9, 30.5], [15.5, 31], [13.5, 34]], 64).translate(BX, 0, DZ), { uv: 'keep' });
  b.add(lead, lathe([[13.5, 34], [11, 39], [7, 45], [3, 50], [1.6, 51.5]], 48).translate(BX, 0, DZ), { uv: 'keep' });
  b.add(stripe, new THREE.CylinderGeometry(1.6, 1.8, 2.5, 16).translate(BX, 52.6, DZ)); b.add(M.gold('#c49b45'), new THREE.SphereGeometry(0.5, 10, 8).translate(BX, 54.4, DZ));
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; b.add(stripe, new THREE.ConeGeometry(0.6, 3.5, 6).translate(BX + Math.cos(a) * 16.6, 33.3, DZ + Math.sin(a) * 16.6)); }
  // lawn paths and the old city wall to the north
  const gp = M.ground('paving'); b.box(gp, 360, 0.06, 14, -90, 0, -24); b.box(gp, 14, 0.06, 80, 0, 0, -10);
  const wall = M.stone({ color: '#b69a78', bw: 0.9, bh: 0.45, seed: 112 }); b.box(wall, 600, 11, 3, -100, 0, 170);
  for (let i = 0; i < 6; i++) b.box(wall, 9, 14, 9, -390 + i * 120, 0, 170);
  b.finish({ group: g });
  g.add(trees(rowPoints(-400, -60, 200, -60, 12), { kind: 'broadleaf', scale: 1.2 }));
  return { group: g, ground: { kind: 'lawn' }, camera: { dist: 125, el: 9, az: 138, target: [0, 26, -2], max: 3000 }, focus: new THREE.Box3(new THREE.Vector3(-8, 0, -12), new THREE.Vector3(8, 57, 8)), shadowRadius: 220, fogDensity: 1 / 3200, personAt: [0, 0, 12] };
}
