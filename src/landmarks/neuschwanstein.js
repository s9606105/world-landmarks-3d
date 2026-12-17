// Neuschwanstein Castle (1869–86, for Ludwig II), Schwangau, Bavaria. A ~150 m long chain of buildings on a limestone
// crag ~165 m above the plain: red-plastered Gatehouse (west, towards the village), lower courtyard, Rectangular Tower, Knights' House and
// Bower (Kemenate) around the upper courtyard, and the 5-storey white limestone Palas (east, above the Pöllat gorge) with its slender
// 65 m stair tower and pointed turrets; dark slate roofs. Alpsee to the west, Hohenschwangau on its hill
// 1 km west, the Forggensee on the plain to the north, the Säuling massif behind.
// East = +x, north = +z. Courtyard level y = 0.
import * as THREE from 'three';
import { Builder, prism, lathe } from '../lib/geo.js';
import { triPrism } from '../lib/jp.js';
import * as M from '../lib/mat.js';
import { trees, scatter, radialTerrain } from '../lib/env.js';
import { fbm2, ridged2, rng } from '../lib/noise.js';
import { floodlit } from '../lib/lattice.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function heightAt(x, z) {
  const base = -160 + 7 * fbm2(x / 500, z / 500, 4);
  // castle crag: plateau under the buildings, near-vertical cliffs, talus below
  const e = Math.hypot((x + 1) / 96, (z + 2) / 39);
  const crag = e < 1 ? -1.5 - 3 * e * e : -4.5 - 165 * (1 - Math.exp(-(e - 1) * 2.1)) + 6 * fbm2(x / 30, z / 30, 3) * Math.min(1, e - 1);
  // spur running south to the mountain
  const sp = -6 - 0.42 * Math.max(0, -z - 30) - ((x + 20) / 70) ** 2 * 90 + 10 * fbm2(x / 90, z / 90, 3);
  // Säuling / Tegelberg massif to the south
  const s = ss(-160, -2900, z + 0.12 * x);
  const mtn = -160 + 1250 * Math.pow(s, 1.05) + 320 * s * ridged2(x / 650 + 3, z / 650, 5) + 60 * fbm2(x / 160, z / 160, 4) * s;
  // Hohenschwangau hill
  const hill = -160 + 58 * Math.exp(-((x + 1050) ** 2 + (z + 230) ** 2) / (190 * 190));
  let h = Math.max(base, crag, sp, mtn, hill);
  // Pöllat gorge east of the crag
  const gd = Math.abs(x - 150 - 0.25 * z);
  if (z < 80 && z > -900) h = Math.min(h, -150 + 140 * ss(0, 60, gd) + (h + 150) * ss(30, 110, gd));
  // lakes: Alpsee (south-west) and Forggensee (north)
  const la = Math.hypot((x + 2150) / 760, (z + 450) / 330), lf = Math.hypot((x - 300) / 2600, (z - 3600) / 1300);
  const lake = Math.min(la, lf);
  if (lake < 1.25) h = h * ss(0.85, 1.25, lake) + (-182) * (1 - ss(0.85, 1.25, lake));
  return h;
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder(), bh = new Builder();
  const lime = floodlit(M.windows({ wall: '#ece7dc', glass: '#3d434b', floorH: 4.7, bayW: 3.6, winW: 1.25, winH: 2.7, seed: 1869 }), 0xfff0d8, 0.4);
  const limeP = floodlit(M.stone({ color: '#e9e3d6', bw: 0.9, bh: 0.45, cols: 4, mortar: 0.006, weather: 0.35, seed: 1870 }), 0xfff0d8, 0.4);
  const rough = M.stone({ color: '#b9b2a4', bw: 1.1, bh: 0.6, cols: 3, mortar: 0.012, weather: 0.7, seed: 1871 });
  const red = floodlit(M.windows({ wall: '#b86e58', glass: '#3a3438', floorH: 4.2, bayW: 3.8, winW: 1.2, winH: 2.2, seed: 1872 }), 0xffd0b0, 0.35);
  const redP = M.stucco('#c4806a');
  const slate = M.roof('#4f5a66', { pitch: 0.1, course: 0.14, var: 0.15 });
  const gilt = M.gold('#d7b04e'); const dark = M.plain(0x26292d, { roughness: 0.8 });
  const pave = M.ground('paving', { c0: '#a49e92' });

  // gabled roof (ridge along z unless alongX), with stone gable walls at the ends
  const roof = (x, z, w, d, y, h, alongX = false, gable = lime) => {
    const ry = alongX ? Math.PI / 2 : 0; const W = alongX ? d : w, D = alongX ? w : d;
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    b.add(slate, triPrism(W + 1.2, h + 0.4, D - 0.6).translate(0, -0.2, 0), { matrix: m });
    for (const s of [-1, 1]) { const gw = triPrism(W, h + 1.2, 0.8); gw.translate(0, 0, s * (D / 2 - 0.4)); b.add(gable, gw, { matrix: m }); }
  };
  // the Builder's lathe parts are built at the origin: helper to place them
  const atXZ = (geom, x, z) => geom.translate(x, 0, z);
  const roundTower = (x, z, r, y0, y1, spire, o = {}) => {
    const mat = o.mat || limeP, gallery = o.gallery ?? true;
    b.add(mat, atXZ(lathe([[r, y0], [r, y1]], 28), x, z));
    if (gallery) b.add(mat, atXZ(lathe([[r, y1 - 2.4], [r + 0.6, y1 - 0.7], [r + 0.6, y1 + 0.5], [0, y1 + 0.5]], 28), x, z));
    const R = gallery ? r + 0.8 : r + 0.35;
    b.add(slate, atXZ(lathe([[R, y1 + 0.45], [R * 0.84, y1 + 0.45 + spire * 0.1], [R * 0.42, y1 + 0.45 + spire * 0.6], [0.08, y1 + 0.45 + spire]], 24), x, z));
    b.add(gilt, atXZ(lathe([[0.2, 0], [0.34, 0.5], [0.08, 1.0], [0.05, 2.4], [0, 2.5]], 10).translate(0, y1 + 0.25 + spire, 0), x, z));
    if (o.windows) for (let y = y0 + 4; y < y1 - 3; y += 5.2) for (let k = 0; k < o.windows; k++) { const a = (k / o.windows) * Math.PI * 2 + (o.wa || 0); b.box(dark, 0.6, 1.9, 0.9, x + Math.cos(a) * (r - 0.12), y, z + Math.sin(a) * (r - 0.12), -a); }
  };

  // ---------- foundations on the crag ----------
  b.add(rough, prism([[-66, -33], [-30, -34], [20, -27], [70, -29], [72, 28], [20, 25], [-30, 30], [-68, 29]], -34, -2.8));
  b.add(rough, prism(rect(-72, -38, -36, 32), -40, -1.0));

  // ---------- Palas (west) ----------
  const PX0 = -66, PX1 = -42, PZ0 = -30, PZ1 = 26, PH = 33;
  b.add(lime, prism(rect(PX0, PX1, PZ0, PZ1), -1, PH));
  b.box(limeP, PX1 - PX0 + 0.8, 0.7, PZ1 - PZ0 + 0.8, (PX0 + PX1) / 2, PH - 0.7, (PZ0 + PZ1) / 2); // cornice
  for (const y of [7.6, 12.3, 17.0, 21.7, 26.4]) b.box(limeP, PX1 - PX0 + 0.4, 0.3, PZ1 - PZ0 + 0.4, (PX0 + PX1) / 2, y, (PZ0 + PZ1) / 2);
  roof((PX0 + PX1) / 2, (PZ0 + PZ1) / 2, PX1 - PX0, PZ1 - PZ0, PH, 15);
  // stepped-gable dormers / cross gables on the long sides
  for (const z of [-14, 4, 18]) for (const s of [-1, 1]) { const x = s < 0 ? PX0 + 1.5 : PX1 - 1.5; b.add(lime, prism(rect(x - 2.2, x + 2.2, z - 3.2, z + 3.2), PH, PH + 5)); roof(x + s * 0.5, z, 6.6, 6, PH + 5, 4.5, true); }
  // west throne-hall bay with balconies, Sängerhalle balcony on the south gable
  b.add(lime, prism(rect(PX0 - 5, PX0, -8, 8), 6, PH + 2));
  roof(PX0 - 2.5, 0, 5.5, 16, PH + 2, 5.5);
  for (const y of [13, 22, 27.5]) { b.box(limeP, 2.4, 0.35, 18, PX0 - 6.2, y, 0); for (let z = -8.5; z <= 8.6; z += 1.0) b.box(limeP, 0.12, 1.05, 0.12, PX0 - 7.3, y + 0.35, z); b.box(limeP, 0.15, 0.12, 17.2, PX0 - 7.3, y + 1.4, 0); }
  b.box(limeP, 8, 0.4, 2.8, -54, 22, PZ0 - 1.4); for (let x = -57.8; x <= -50.2; x += 0.95) b.box(limeP, 0.12, 1.05, 0.12, x, 22.4, PZ0 - 2.7);
  // corner turrets and the great stair tower
  roundTower(PX0 + 0.5, PZ1 - 0.5, 3.4, -1, PH + 12, 13, { windows: 6 });
  roundTower(PX0 + 0.5, PZ0 + 0.5, 2.6, 14, PH + 5, 9, { gallery: false });
  b.add(limeP, prism([[PX0 + 0.5, PZ0 - 2], [PX0 + 3, PZ0 + 0.5], [PX0 + 0.5, PZ0 + 3], [PX0 - 2, PZ0 + 0.5]], 9, 14)); // corbel under the turret
  roundTower(PX1 + 3.6, PZ1 - 7, 4.6, -1, 52, 15, { windows: 5, wa: 0.3 }); // Treppenturm (~65 m)
  roundTower(PX1 + 7.2, PZ1 - 3.4, 1.7, 20, 57, 7, { gallery: false });   // its slender companion turret
  roundTower(PX1 + 0.5, PZ0 + 0.5, 2.4, 10, PH + 3, 8, { gallery: false });
  roundTower(PX1 + 0.5, PZ1 - 0.5, 2.2, 12, PH + 2, 7, { gallery: false });

  // ---------- upper courtyard: Knights' House (north), Bower (south), arcade wall ----------
  b.add(pave, prism(rect(PX1, 8, -18, 14), -0.3, 0.02, 'top'));
  b.add(lime, prism(rect(-36, 8, 14, 26), -1, 18)); roof(-14, 20, 44, 12, 18, 7.5, true);
  b.box(limeP, 44.6, 0.5, 12.6, -14, 17.5, 20);
  for (let x = -33; x <= 5; x += 3.4) b.box(dark, 1.8, 3.2, 0.3, x, 0.3, 13.9); // ground-floor arcade
  b.add(lime, prism(rect(-24, 8, -30, -18), -1, 21)); roof(-8, -24, 32, 12, 21, 7.5, true);
  b.add(lime, prism(rect(6, 12, -31, -17), -1, 23)); roof(9, -24, 6, 14, 23, 6); // stepped gable towards the lower court
  roundTower(-24, -30, 2.4, 6, 29, 8, { gallery: false });
  roundTower(8, -30.5, 2.0, 8, 27, 7, { gallery: false });
  // arcaded connecting wall Palas–Bower (south) with the Sängerhalle gallery
  b.add(limeP, prism(rect(PX1, -24, -30, -27), -1, 10));
  // ---------- Rectangular Tower ----------
  b.add(lime, prism(rect(6, 16, 9, 21), -1, 37));
  b.box(limeP, 11.6, 1.2, 13.6, 11, 37, 15);
  for (const [cx, cz] of [[6, 9], [16, 9], [6, 21], [16, 21]]) roundTower(cx, cz, 1.0, 34, 38.2, 3.6, { gallery: false });
  b.add(slate, prism(rect(7, 15, 10, 20), 38.2, 39));
  const pyr = new THREE.ConeGeometry(6.4, 8, 4, 1); pyr.rotateY(Math.PI / 4); pyr.scale(1, 1, 1.25); pyr.translate(11, 43, 15); b.add(slate, pyr);
  // ---------- lower courtyard, curtain walls, gatehouse ----------
  b.add(pave, prism(rect(12, 54, -21, 20), -3.3, -3.0, 'top'));
  b.add(limeP, prism(rect(8, 12, -18, 9), -3, 0)); // step up to the upper court
  for (const [z0, z1] of [[-23, -20], [19, 22]]) {
    b.add(limeP, prism(rect(16, 54, z0, z1), -3, 5.5));
    for (let x = 17; x < 54; x += 2.2) b.box(limeP, 1.1, 1.2, z1 - z0, x, 5.5, (z0 + z1) / 2);
  }
  b.add(limeP, prism(rect(30, 44, 4, 19), -3, 0.5)); // foundations of the unbuilt chapel keep
  // Gatehouse (Torbau): red plaster, ashlar trim, two stair towers flanking the gate, stepped gables
  b.add(red, prism(rect(52, 66, -26, 26), -6, 17));
  b.box(limeP, 14.6, 0.6, 52.6, 59, 16.6, 0);
  roof(59, -14, 14, 22, 17.2, 8.5, false, red); roof(59, 14, 14, 22, 17.2, 8.5, false, red);
  for (const s of [-1, 1]) {
    const z = s * 6.2;
    b.add(red, prism(rect(64, 70, z - 3, z + 3), -6, 27));
    b.box(limeP, 6.8, 0.8, 6.8, 67, 27, z);
    for (const [dx, dz] of [[-2.9, -2.9], [2.9, -2.9], [-2.9, 2.9], [2.9, 2.9], [0, -2.9], [0, 2.9], [-2.9, 0], [2.9, 0]]) b.box(limeP, 1.0, 1.4, 1.0, 67 + dx, 27.8, z + dz);
  }
  b.add(red, prism(rect(64, 70, -3.2, 3.2), -6, 16));
  b.box(dark, 0.4, 7.5, 4.2, 70.1, -6, 0); // gate arch
  b.add(limeP, lathe([[2.4, 0], [2.4, 0.6], [0, 0.6]], 20, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0).translate(70.2, 1.4, 0));
  for (let z = -3; z <= 3; z += 1.5) b.box(limeP, 1.0, 1.3, 0.9, 69.5, 16, z);
  // access road up the crag from the east
  b.add(M.ground('asphalt'), prism([[70, -5], [140, -30], [210, -40], [210, -30], [140, -20], [70, 5]], -7.5, -6.2, 'top'));

  // the castle is laid out above with the gatehouse at +x; mirror it so the Palas stands at the east end
  const gc = new THREE.Group(); b.finish({ group: gc }); gc.scale.x = -1; g.add(gc);
  // ---------- Hohenschwangau (yellow neo-Gothic castle) ----------
  {
    const b = bh;
    const hx = -1050, hz = -230, hy = -103; const ochre = M.windows({ wall: '#e6c36b', glass: '#3a3a3c', floorH: 3.8, bayW: 3.4, winW: 1.2, winH: 2.0, seed: 1833 });
    b.add(ochre, prism(rect(hx - 22, hx + 22, hz - 9, hz + 9), hy - 10, hy + 15));
    b.add(ochre, prism(rect(hx + 8, hx + 22, hz - 9, hz + 24), hy - 10, hy + 13));
    for (let x = hx - 21; x <= hx + 21; x += 2.2) for (const z of [hz - 9, hz + 9]) b.box(ochre, 1.1, 1.2, 0.8, x, hy + 15, z);
    for (const [x, z, r, h] of [[hx - 22, hz - 9, 3.2, 22], [hx - 22, hz + 9, 3.0, 20], [hx + 22, hz - 9, 3.4, 24], [hx + 15, hz + 25, 3.0, 19]]) {
      b.add(ochre, atXZ(lathe([[r, hy - 10], [r, hy + h], [r + 0.5, hy + h + 0.6], [r + 0.5, hy + h + 1.6], [0, hy + h + 1.6]], 20), x, z));
    }
  }
  bh.finish({ group: g });

  // ---------- landscape ----------
  const land = radialTerrain({ rMax: 18000, rings: 330, segs: 400, power: 2.4, center: [0, 0], heightFn: heightAt,
    layers: { low: 'grass', mid: 'rock', high: 'snow', snowLine: 760, snowBlend: 120, rockSlope: 0.62, lowScale: 2, midScale: 1.4 } });
  land.material.color.set(0xa3ae8c); g.add(land);
  const R = rng(9);
  const inLake = (x, z) => Math.min(Math.hypot((x + 2150) / 760, (z + 450) / 330), Math.hypot((x - 300) / 2600, (z - 3600) / 1300)) < 1.12;
  const treeOK = (x, z) => {
    if (inLake(x, z)) return false;
    if (Math.hypot((x + 1) / 96, (z + 2) / 39) < 1.12) return false;
    if (Math.hypot(x + 1050, z + 230) < 45) return false;
    const y = heightAt(x, z); if (y > 520) return false;
    if (z > 260 && y < -145) return R() < 0.12; // fields of the Schwangau plain
    const dx = heightAt(x + 6, z) - y, dz = heightAt(x, z + 6) - y; return Math.hypot(dx, dz) / 6 < 1.5;
  };
  const pts = scatter(7600, { r0: 70, r1: 2600, seed: 31, heightAt, test: treeOK });
  const con = [], brd = []; pts.forEach((p, i) => ((i % 3) ? con : brd).push(p));
  g.add(trees(con, { kind: 'conifer', scale: 2.6, seed: 32, color: 0x2b4a2c }));
  g.add(trees(brd, { kind: 'broadleaf', scale: 2.4, seed: 33, color: 0x4e6f34 }));

  return {
    group: g, ground: null,
    water: { size: 12000, y: -178, x: 0, z: 1200, color: 0x3e6a73, distortion: 2 },
    camera: { dist: 235, el: 7, az: 168, target: [8, 22, 0], min: 15, max: 14000, fov: 42 },
    focus: new THREE.Box3(new THREE.Vector3(-72, -10, -35), new THREE.Vector3(75, 68, 30)), shadowRadius: 160, fogDensity: 1 / 5200, personAt: [-30, -3, 0],
  };
}
