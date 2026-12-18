// Hagia Sophia (Anthemius & Isidore, 532–537), Istanbul. Central dome ~31 m across, crown 55.6 m, carried on four
// pendentives and great arches; east and west semi-domes with their exedrae and the apse; north and south tympanum
// walls with rows of windows between the massive buttress piers; the 40-window drum; inner and outer narthex;
// four Ottoman minarets (the red-brick one at the south-east, the white stone ones at the other corners), the sultans'
// türbes to the south and the ablution fountain. Opposite: the Sultan Ahmed (Blue) Mosque with its six minarets,
// Sultanahmet Square between them, the old city, the Bosphorus, the Golden Horn and the Sea of Marmara.
// Authoring frame: east = +x, north = +z. The church's axis runs WNW–ESE (apse to the ESE).
import * as THREE from 'three';
import { Builder, prism, lathe, beamMatrix, unitCyl, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { minaret } from '../lib/islamic.js';
import { city, trees, scatter, rowPoints } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
// historic peninsula and the Asian shore
const EURO = [[-9000, -700], [-2500, -720], [-900, -760], [0, -720], [500, -640], [800, -420], [1000, -100], [1150, 300], [1250, 700], [1120, 900], [800, 1000], [300, 1150], [-600, 1300], [-1800, 1500], [-3200, 1700], [-9000, 1800], [-9000, -700]];
const PERA = [[-9000, 2350], [-1500, 2200], [-200, 2050], [700, 1900], [1500, 2050], [2100, 2700], [2600, 4200], [2900, 9000], [-9000, 9000]];
const ASIA = [[3200, -9000], [3000, -2600], [2750, -1200], [2900, 0], [3100, 1200], [3500, 2600], [3800, 4000], [4200, 9000], [9000, 9000], [9000, -9000]];
const dome = (R, H, y0, seg = 64, rings = 14) => { const p = []; for (let i = 0; i <= rings; i++) { const t = i / rings; p.push([R * Math.cos(t * Math.PI / 2), y0 + H * Math.sin(t * Math.PI / 2)]); } p[p.length - 1][0] = 0; return lathe(p, seg); };
const halfDome = (R, H, y0) => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([R * Math.cos(t * Math.PI / 2), y0 + H * Math.sin(t * Math.PI / 2)]); } p[12][0] = 0; return lathe(p, 32, -Math.PI / 2, Math.PI).rotateY(Math.PI / 2); }; // open side faces -x, bulges to +x
const halfWall = (R, y0, y1) => lathe([[R, y0], [R, y1]], 32, -Math.PI / 2, Math.PI).rotateY(Math.PI / 2);

function hagia(b, m) {
  const { wall, wallD, lead, win, brick, stone, gold } = m;
  // aisles & galleries block, narthexes
  b.add(wall, prism(rect(-33, 33, -36, 36), 0, 25), { uv: 'box' });
  b.add(lead, prism(rect(-33.5, 33.5, -36.5, 36.5), 25, 25.6, 'top'));
  b.add(wall, prism(rect(-45, -33, -31, 31), 0, 20), { uv: 'box' }); b.add(lead, prism(rect(-45.5, -33, -31.5, 31.5), 20, 20.6, 'top'));
  b.add(wall, prism(rect(-52, -45, -30, 30), 0, 13), { uv: 'box' }); b.add(lead, prism(rect(-52.5, -45, -30.5, 30.5), 13, 13.6, 'top'));
  // window rows on the aisle walls (gallery + ground)
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) for (const [y, h] of [[4, 4.2], [14.5, 5]]) b.box(win, 2.2, h, 0.3, -27 + i * 5.4, y, s * 36.1);
  for (let i = 0; i < 9; i++) b.box(win, 0.3, 4, 2.4, -52.1, 4, -24 + i * 6);
  // massive buttress piers north and south of the dome
  for (const s of [-1, 1]) for (const sx of [-1, 1]) {
    b.add(wallD, prism(rect(sx * 13 - 4.8, sx * 13 + 4.8, s * 19, s * 41), 0, 37), { uv: 'box' });
    const slope = new THREE.BufferGeometry(); // pent roof on each pier
    b.add(lead, prism(rect(sx * 13 - 5.2, sx * 13 + 5.2, s * 19 - 0.4, s * 41.4), 37, 37.6, 'top'));
    void slope;
  }
  // tympanum walls between the piers: great arch shape, windows in rows
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(-8.2, 25); sh.lineTo(8.2, 25); sh.lineTo(8.2, 30); sh.absarc(0, 30, 8.2, 0, Math.PI, false); sh.lineTo(-8.2, 25);
    const tg = new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false, curveSegments: 24 }); tg.translate(0, 0, -1.2); tg.rotateY(Math.PI / 2); tg.rotateY(-Math.PI / 2); tg.translate(0, 0, s * 16.6);
    b.add(wall, tg, { uv: 'box' });
    for (let i = 0; i < 7; i++) b.box(win, 1.5, 3.4, 0.3, -6.3 + i * 2.1, 26.6, s * 17.85);
    for (let i = 0; i < 5; i++) b.box(win, 1.5, 3.0, 0.3, -4.2 + i * 2.1, 31.2, s * 17.85);
    for (let i = 0; i < 3; i++) b.box(win, 1.3, 2.4, 0.3, -2.1 + i * 2.1, 35.2, s * 17.85);
    // relieving arch band
    const ab = new THREE.TorusGeometry(8.6, 0.55, 8, 32, Math.PI); ab.translate(0, 30, s * 17.4); b.add(stone, ab, { uv: 'keep' });
  }
  // square base of the dome rising over the pendentives
  b.add(wall, prism(rect(-16.6, 16.6, -16.6, 16.6), 25, 39.5), { uv: 'box' });
  // east & west semi-domes with exedrae, apse
  for (const sx of [-1, 1]) {
    const hd = halfDome(15.6, 12.5, 26.5); hd.rotateY(sx > 0 ? 0 : Math.PI); hd.translate(sx * 15.6, 0, 0); b.add(lead, hd, { uv: 'keep' });
    b.add(wall, halfWall(15.9, 22, 26.5).rotateY(sx > 0 ? 0 : Math.PI).translate(sx * 15.6, 0, 0), { uv: 'box' });
    for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI - Math.PI / 2; const cx = sx * 15.6 + sx * Math.cos(a) * 16, cz = Math.sin(a) * 16; b.box(win, 0.9, 1.9, 0.9, cx, 24.2, cz); }
    for (const sz of [-1, 1]) { const ex = halfDome(7.2, 6.4, 18.5); const cx = sx * 15.6 + sx * 11, cz = sz * 11; ex.rotateY(Math.atan2(-sz * 11, sx * 11)); ex.translate(cx, 0, cz); b.add(lead, ex, { uv: 'keep' });
      b.add(wall, lathe([[7.4, 0], [7.4, 18.5]], 24).translate(cx, 0, cz), { uv: 'box' }); }
  }
  { const ap = halfDome(7.6, 6.6, 20); ap.translate(33, 0, 0); b.add(lead, ap, { uv: 'keep' }); b.add(wall, halfWall(7.8, 0, 20).translate(33, 0, 0), { uv: 'box' });
    for (let k = 0; k < 5; k++) { const a = (k + 0.5) / 5 * Math.PI - Math.PI / 2; b.box(win, 1.2, 3.6, 1.2, 33 + Math.cos(a) * 7.9, 11, Math.sin(a) * 7.9); } }
  // drum with 40 windows and buttresses, then the main dome with ribs
  b.add(wall, lathe([[16.4, 39.5], [16.4, 44.2]], 80), { uv: 'box' });
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, a2 = (k + 0.5) / 40 * Math.PI * 2;
    b.add(win, new THREE.BoxGeometry(0.4, 2.6, 1.5).rotateY(-a).translate(Math.cos(a) * 16.42, 41.7, Math.sin(a) * 16.42), { uv: 'keep' });
    b.add(wallD, new THREE.BoxGeometry(2.2, 4.6, 0.9).rotateY(-a2).translate(Math.cos(a2) * 17.2, 41.8, Math.sin(a2) * 17.2), { uv: 'box' }); }
  b.add(lead, dome(16.7, 11.6, 44.1, 80), { uv: 'keep' });
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 0.97; pts.push(new THREE.Vector3(Math.cos(a) * 16.75 * Math.cos(t * Math.PI / 2), 44.1 + 11.65 * Math.sin(t * Math.PI / 2), Math.sin(a) * 16.75 * Math.cos(t * Math.PI / 2))); }
    for (let i = 0; i < 8; i++) b.add(lead, unitCyl(4), { matrix: beamMatrix(pts[i], pts[i + 1], 0.22), uv: 'keep' }); }
  b.add(gold, lathe([[0.5, 55.6], [0.4, 57], [0.6, 57.8], [0.15, 59.6], [0, 60.2]], 12), { uv: 'keep' });
  b.add(gold, new THREE.TorusGeometry(0.9, 0.12, 6, 20, Math.PI * 1.5).rotateZ(Math.PI * 0.25).translate(0, 61.3, 0), { uv: 'keep' });
  // Ottoman flying buttresses on the west and north
  for (const [x, z] of [[-33, -28], [-33, 28], [-20, 38], [20, 38]]) b.add(wallD, prism(rect(x - 2, x + 2, z - 2, z + 2), 0, 20), { uv: 'box' });
  // minarets: SE red brick (Mehmed II), NE white (Selim II), SW & NW (Murad III)
  minaret(b, brick, 31, -39, 0, 58, { r0: 2.6, r1: 2.1, balconies: [0.76], cap: 'cone', capMat: lead });
  minaret(b, stone, 31, 39, 0, 55, { r0: 2.4, r1: 1.9, balconies: [0.78], cap: 'cone', capMat: lead });
  for (const s of [-1, 1]) minaret(b, stone, -55, s * 33, 0, 60, { r0: 2.5, r1: 1.9, balconies: [0.62, 0.8], cap: 'cone', capMat: lead });
  // türbes in the south yard, ablution fountain in the west court
  for (const [x, z, r] of [[10, -55, 6.4], [24, -57, 5.6], [-4, -58, 5.0], [38, -55, 4.6]]) {
    b.add(stone, prism(regPoly(8, r, Math.PI / 8).map(([px, pz]) => [x + px, z + pz]), 0, r * 1.7), { uv: 'box' });
    b.add(lead, dome(r * 0.92, r * 0.7, r * 1.7, 24, 8).translate(x, 0, z), { uv: 'keep' });
  }
  b.add(stone, prism(regPoly(8, 4.2, Math.PI / 8).map(([px, pz]) => [-62 + px, pz - 22]), 0, 3.4), { uv: 'box' });
  b.add(lead, lathe([[5.8, 4.4], [5.2, 5.6], [1, 6.4], [0, 6.6]], 8, Math.PI / 8).translate(-62, 0, -22), { uv: 'keep' });
  // columns (unitCyl is centred) stand on the paving and rise into the roof, which is ~5.7 m up at r 4.8
  for (const [px, pz] of regPoly(8, 4.8, Math.PI / 8)) b.add(stone, unitCyl(8), { matrix: new THREE.Matrix4().compose(new THREE.Vector3(-62 + px, 2.875, -22 + pz), new THREE.Quaternion(), new THREE.Vector3(0.22, 5.75, 0.22)), uv: 'keep' });
}

function blueMosque(b, m) {
  const { gstone, lead, win, gold } = m;
  // prayer hall 53 × 51, mihrab at +x; courtyard to -x
  b.add(gstone, prism(rect(-26, 26, -25.5, 25.5), 0, 21), { uv: 'box' });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (const y of [3, 11, 16.5]) b.box(win, 1.6, y === 3 ? 3.4 : 2.6, 0.3, -21 + i * 5.25, y, s * 25.6);
  for (let i = 0; i < 9; i++) for (const y of [3, 11]) b.box(win, 0.3, y === 3 ? 3.4 : 2.6, 1.6, 26.1, y, -21 + i * 5.25);
  b.add(gstone, prism(rect(-12, 12, -12, 12), 21, 29), { uv: 'box' });
  for (const [x, z] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) { // weight turrets
    b.add(gstone, lathe([[3.2, 21], [3.2, 30], [2.6, 31.5]], 16).translate(x, 0, z), { uv: 'box' }); b.add(lead, dome(2.6, 2.4, 31.5, 16, 6).translate(x, 0, z), { uv: 'keep' }); b.add(gold, lathe([[0.15, 33.9], [0.08, 36], [0, 36.2]], 6).translate(x, 0, z), { uv: 'keep' }); }
  b.add(gstone, lathe([[12.4, 29], [12.4, 33]], 64), { uv: 'box' });
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; b.add(win, new THREE.BoxGeometry(0.4, 2.2, 1.2).rotateY(-a).translate(Math.cos(a) * 12.45, 31, Math.sin(a) * 12.45), { uv: 'keep' }); }
  b.add(lead, dome(12.6, 9.6, 33, 64), { uv: 'keep' }); b.add(gold, lathe([[0.3, 42.4], [0.2, 45], [0, 45.6]], 8), { uv: 'keep' });
  for (const [dx, dz, ry] of [[12, 0, 0], [-12, 0, Math.PI], [0, 12, -Math.PI / 2], [0, -12, Math.PI / 2]]) {
    const hd = halfDome(11.8, 8.2, 21); hd.rotateY(ry); hd.translate(dx, 0, dz); b.add(lead, hd, { uv: 'keep' });
    for (const s of [-1, 1]) { const ex = halfDome(5.2, 4.2, 19); const px = dx + (dz ? s * 7.6 : Math.sign(dx) * 7.6), pz = dz + (dx ? s * 7.6 : Math.sign(dz) * 7.6); ex.rotateY(Math.atan2(-pz, px)); ex.translate(px, 0, pz); b.add(lead, ex, { uv: 'keep' }); }
  }
  for (const [x, z] of [[-21, -21], [21, -21], [21, 21], [-21, 21]]) b.add(lead, dome(4, 3, 21, 20, 6).translate(x, 0, z), { uv: 'keep' });
  // courtyard with domed arcades
  b.add(gstone, prism(rect(-90, -26, -32, 32), 0, 0.4, 'top'), { uv: 'box' });
  for (const [x0, z0, x1, z1] of [[-90, -32, -26, -32], [-90, 32, -26, 32], [-90, -32, -90, 32]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 6.4);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; const ix = x0 === x1 ? (x0 < 0 ? 3.2 : -3.2) : 0, iz = z0 === z1 ? (z0 < 0 ? 3.2 : -3.2) : 0;
      b.add(gstone, prism(rect(x - 3.2 + ix * (x0 === x1 ? 1 : 0), x + 3.2 + ix * (x0 === x1 ? 1 : 0), z - 3.2 + iz, z + 3.2 + iz), 0.4, 7.8), { uv: 'box' });
      b.add(lead, dome(2.9, 2.0, 7.8, 16, 5).translate(x + ix, 0, z + iz), { uv: 'keep' }); }
  }
  b.add(gstone, prism(regPoly(6, 3.4).map(([px, pz]) => [-58 + px, pz]), 0.4, 3.2), { uv: 'box' }); b.add(lead, dome(3.8, 2.4, 3.2, 12, 5).translate(-58, 0, 0), { uv: 'keep' });
  // six minarets: four at the mosque corners (3 balconies), two at the far corners of the court (2 balconies)
  for (const [x, z, bal] of [[29, -29, [0.55, 0.7, 0.84]], [29, 29, [0.55, 0.7, 0.84]], [-29, -29, [0.55, 0.7, 0.84]], [-29, 29, [0.55, 0.7, 0.84]], [-93, -35, [0.62, 0.8]], [-93, 35, [0.62, 0.8]]])
    minaret(b, gstone, x, z, 0, 58, { r0: 2.3, r1: 1.8, balconies: bal, cap: 'cone', capMat: lead });
}

export async function build() {
  const g = new THREE.Group();
  const m = {
    wall: floodlit(M.stucco('#c98a66'), 0xffc890, 0.55), wallD: floodlit(M.stucco('#bb7c5a'), 0xffc890, 0.5),
    lead: floodlit(M.metal('#7b878c', { roughness: 0.55 }), 0xb8d0ff, 0.35), win: M.plain(0x2a2c30, { roughness: 0.4 }),
    brick: floodlit(M.brick('#a5553c'), 0xffc890, 0.5), stone: floodlit(M.stone({ color: '#d8d2c4', bw: 0.6, bh: 0.35, cols: 3, mortar: 0.006, weather: 0.4, seed: 537 }), 0xfff0d0, 0.7),
    gold: floodlit(M.gold('#d1a64a'), 0xffd080, 0.8),
    gstone: floodlit(M.stone({ color: '#c3beb3', bw: 0.7, bh: 0.4, cols: 3, mortar: 0.006, weather: 0.45, seed: 1616 }), 0xfff0d8, 0.65),
  };
  const b = new Builder(); hagia(b, m); const gh = new THREE.Group(); b.finish({ group: gh }); gh.rotation.y = THREE.MathUtils.degToRad(28); g.add(gh);
  const b2 = new Builder(); blueMosque(b2, m); const gb = new THREE.Group(); b2.finish({ group: gb }); gb.rotation.y = THREE.MathUtils.degToRad(62); gb.position.set(-290, 0, -355); g.add(gb);

  // ---------- Sultanahmet Square, park & fountain, Hippodrome ----------
  const s = new Builder(); const pave = M.ground('paving'), lawn = M.ground('lawn');
  s.add(pave, prism(rect(-260, 60, -330, -70), 0, 0.1, 'top')); s.add(lawn, prism(rect(-230, -40, -300, -110), 0.1, 0.2, 'top'));
  s.add(M.plain(0x6aa4b8, { roughness: 0.1 }), prism(regPoly(28, 22).map(([x, z]) => [x - 140, z - 205]), 0.2, 0.55, 'top'));
  s.add(m.stone, prism(regPoly(28, 23).map(([x, z]) => [x - 140, z - 205]).reverse(), 0.1, 0.9, 'none'));
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; s.add(M.plain(0xeef6fa, { opacity: 0.7 }), new THREE.ConeGeometry(0.5, 5, 6).translate(-140 + Math.cos(a) * 14, 2.8, -205 + Math.sin(a) * 14)); }
  s.add(M.plain(0xeef6fa, { opacity: 0.7 }), new THREE.ConeGeometry(1.0, 10, 8).translate(-140, 5.4, -205));
  { // Hippodrome: Obelisk of Theodosius, Serpent Column, Walled Obelisk
    const hx = -470, hz = -330; s.add(pave, prism([[hx - 40, hz + 120], [hx + 20, hz + 140], [hx + 90, hz - 160], [hx + 30, hz - 180]], 0, 0.1, 'top'));
    s.add(m.stone, prism(rect(hx + 22 - 3, hx + 22 + 3, hz - 3, hz + 3), 0, 6)); s.add(M.stone({ color: '#b78e7a', seed: 390 }), new THREE.CylinderGeometry(0.9, 1.6, 19.6, 4, 1).rotateY(Math.PI / 4).translate(hx + 22, 6 + 9.8, hz), { uv: 'box' });
    s.add(M.stone({ color: '#a3998b', seed: 391 }), new THREE.CylinderGeometry(1.2, 2.2, 32, 4, 1).rotateY(Math.PI / 4).translate(hx + 50, 16, hz - 90), { uv: 'box' });
    s.add(M.patina('#5b5e4e'), new THREE.CylinderGeometry(0.5, 0.6, 5.5, 10).translate(hx + 36, 2.75, hz - 45), { uv: 'keep' }); }
  s.finish({ group: g });

  // ---------- land, water, old city, Galata Tower across the Golden Horn ----------
  const landMat = M.ground('grass', { c0: '#8a8a6c' });
  for (const poly of [EURO, PERA, ASIA]) { const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))); const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2); const u = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), -p.getZ(i)); const mesh = new THREE.Mesh(geo, landMat); mesh.receiveShadow = true; g.add(mesh); }
  const edge = new Builder(); for (const poly of [EURO, PERA, ASIA]) edge.add(M.stone({ color: '#a59f92', seed: 1453 }), prism(poly, -3, 0.2, 'none'), { uv: 'box' }); edge.finish({ group: g });
  const onLand = (x, z, p = 20) => [[0, 0], [p, 0], [-p, 0], [0, p], [0, -p]].every(([dx, dz]) => inPoly(EURO, x + dx, z + dz) || inPoly(PERA, x + dx, z + dz) || inPoly(ASIA, x + dx, z + dz));
  const keep = (x, z) => (Math.hypot(x, z) < 110) || (Math.hypot(x + 290, z + 355) < 120) || (x > -280 && x < 70 && z > -340 && z < -60) || (x > -540 && x < -360 && z > -520 && z < -180) || (x > 200 && x < 1150 && z > 150 && z < 950);
  const roofs = [M.windows({ wall: '#d9cdb8', glass: '#2e3338', floorH: 3.2, bayW: 3, winW: 1.4, winH: 1.8, seed: 1601 }), M.windows({ wall: '#c9b394', glass: '#2b3035', floorH: 3.1, bayW: 2.8, winW: 1.3, winH: 1.8, seed: 1602 }), M.windows({ wall: '#e2ddd2', glass: '#2e3338', floorH: 3.2, bayW: 3.2, winW: 1.5, winH: 1.9, seed: 1603 }), M.windows({ wall: '#b98e70', glass: '#2b3035', floorH: 3.0, bayW: 2.8, winW: 1.3, winH: 1.7, seed: 1604 })];
  g.add(city({ rInner: 120, rOuter: 5200, block: 44, street: 14, seed: 1453, hMin: 7, hMax: 20, tallChance: 0.03, tallMax: 36, density: 0.85, groundKind: 'asphalt', styles: [...roofs, ...roofs],
    exclude: (x, z) => keep(x, z) || !onLand(x, z, 30), groundMask: (x, z) => !keep(x, z) && onLand(x, z, 25) }));
  { const t = new Builder(); const gx = 150, gz = 2420; // Galata Tower
    t.add(M.stone({ color: '#b3a48c', seed: 1348 }), lathe([[8.4, 0], [8, 50], [9.4, 51], [9.4, 56]], 32).translate(gx, 0, gz), { uv: 'box' });
    t.add(M.metal('#6f6c6a'), lathe([[9.6, 56], [6, 62], [1.4, 67], [0, 70]], 32).translate(gx, 0, gz), { uv: 'keep' });
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; t.box(m.win, 1.2, 3, 1.2, gx + Math.cos(a) * 9.4, 51.8, gz + Math.sin(a) * 9.4); }
    t.finish({ group: g }); }
  // Topkapı Palace grounds & Gülhane park trees, park trees between the mosques
  const pk = scatter(1600, { r0: 60, r1: 1300, seed: 1454, test: (x, z) => onLand(x, z, 15) && ((x > 200 && x < 1150 && z > 150 && z < 950) || (x > -230 && x < -40 && z > -300 && z < -110 && Math.hypot(x + 140, z + 205) > 30)) });
  g.add(trees(pk.filter((_, i) => i % 4 === 0), { kind: 'cypress', scale: 1.4, seed: 51 }));
  g.add(trees(pk.filter((_, i) => i % 4 !== 0), { kind: 'broadleaf', scale: 2.0, seed: 52, color: 0x4f7232 }));
  g.add(trees(rowPoints(-260, -60, 60, -60, 14), { kind: 'broadleaf', scale: 1.6, seed: 53 }));

  return {
    group: g, ground: null,
    water: { size: 30000, y: -1.4, color: 0x2a5866, distortion: 1.0, wave: 0.45 },
    camera: { dist: 215, el: 9, az: 214, target: [-12, 26, -8], min: 12, max: 14000, fov: 44 },
    focus: new THREE.Box3(new THREE.Vector3(-60, 0, -50), new THREE.Vector3(45, 61, 50)), shadowRadius: 420, shadowCenter: new THREE.Vector3(-130, 0, -170), fogDensity: 1 / 5200, personAt: [-60, 0.1, -80],
  };
}
