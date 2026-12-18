// Basílica de la Sagrada Família (Antoni Gaudí, 1882 – under construction), Barcelona.
// Latin cross, 90 m long, 5-aisled nave 45 m wide, transept 60 m; nave vault 45 m. Of the 18 towers, 14 stand:
// 4 + 4 apostle towers on the Nativity (NE) and Passion (SW) facades (98–112 m, perforated parabolic spindles with
// Venetian-mosaic pinnacles), the 4 Evangelists (135 m), Mary (138 m, crowned by a 12-point glass star) and the
// tower of Jesus Christ (172.5 m, four-armed cross, topped out 2026). The Glory facade (SE) is still being built.
// Around it: Eixample grid of chamfered blocks (113.3 m + 20 m streets), Plaça de Gaudí with its pond (NE),
// Plaça de la Sagrada Família (SW), Torre Glòries 1.25 km east, Collserola & Tibidabo inland, the sea to the SE.
// Local church frame: axis along +z = towards the apse (NW); +x = Nativity (NE); rotated −45° into the world frame.
import * as THREE from 'three';
import { Builder, prism, lathe, loft, beamMatrix, unitCyl } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, radialTerrain } from '../lib/env.js';
import { fbm2, ridged2, rng } from '../lib/noise.js';
import { floodlit } from '../lib/lattice.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const S2 = Math.SQRT1_2;
const PITCH = 133.3, BLK = 113.3, CHAMF = 15;

function heightAt(x, z) {
  const nw = (-x + z) * S2, se = (x - z) * S2; // distance towards the mountains / the sea
  let h = 0;
  const col = 520 * ss(3200, 6600, nw) * (0.78 + 0.3 * ridged2(x / 1500, z / 1500, 4)) - 260 * ss(7500, 11000, nw);
  const mj = 175 * Math.exp(-((x + 2500) ** 2 + (z + 2400) ** 2) / (900 * 900)) * (0.85 + 0.25 * fbm2(x / 400, z / 400, 3));
  h = Math.max(h, col, mj);
  h += 4 * ss(1500, 3500, nw) * fbm2(x / 300, z / 300, 3);
  if (se > 2250) h = Math.min(h, -9 * ss(2250, 2450, se));
  return h;
}

export async function build() {
  const g = new THREE.Group(), local = new THREE.Group(); local.rotation.y = -Math.PI / 4; g.add(local);
  const b = new Builder(), bc = new Builder(), be = new Builder();
  const R = rng(1882);
  // ---------- materials ----------
  const oldSt = floodlit(M.stone({ color: '#7c6c55', bw: 0.7, bh: 0.4, cols: 5, mortar: 0.012, weather: 0.85, seed: 1891 }), 0xffe2b8, 0.42);
  const newSt = floodlit(M.stone({ color: '#b3a486', bw: 0.9, bh: 0.5, cols: 4, mortar: 0.008, weather: 0.35, seed: 1990 }), 0xffe2b8, 0.42);
  const pale = floodlit(M.stone({ color: '#cbc4b4', bw: 1.1, bh: 0.6, cols: 3, mortar: 0.006, weather: 0.2, seed: 2021 }), 0xfff2dc, 0.42);
  const perfOld = floodlit(M.windows({ wall: '#7f6e57', glass: '#211d1a', floorH: 2.0, bayW: 1.35, winW: 0.34, winH: 1.5, seed: 1925 }), 0xffe2b8, 0.42);
  const perfNew = floodlit(M.windows({ wall: '#ae9f80', glass: '#231f1b', floorH: 2.0, bayW: 1.35, winW: 0.34, winH: 1.5, seed: 1976 }), 0xffe2b8, 0.42);
  const naveWin = floodlit(M.windows({ wall: '#a79676', glass: '#34302c', floorH: 13, bayW: 7.5, winW: 2.6, winH: 9.5, seed: 2010 }), 0xffe2b8, 0.42);
  const mosaicR = M.paint('#b8322a', { roughness: 0.35 }), mosaicY = M.paint('#e2b23a', { roughness: 0.35 }), mosaicG = M.paint('#3f7d4a', { roughness: 0.35 });
  const whiteC = M.paint('#f1efe9', { roughness: 0.4 }), gold = M.gold('#d8b25a');
  const starGlass = M.emissive(0xfff3d0, 1.6); starGlass.color = new THREE.Color(0xe8ecf2); starGlass.userData.night = 1.6;
  const crossGlass = M.emissive(0xffffff, 1.8); crossGlass.color = new THREE.Color(0xf4f4f2); crossGlass.userData.night = 1.8;
  const cypress = M.plain(0x3b6a3c, { roughness: 0.8 });
  const dark = M.plain(0x2a2622, { roughness: 0.9 });

  // ---------- towers ----------
  // apostle bell tower: cylinder that turns into a paraboloid spindle, crowned by a mosaic pinnacle
  const bell = (x, z, H, r0, perf, stone, lean = 0) => {
    const p = []; const hs = H * 0.84;
    for (let i = 0; i <= 18; i++) { const t = i / 18, y = hs * t; const r = t < 0.38 ? r0 * (1 - 0.1 * t) : r0 * 0.962 * Math.sqrt(Math.max(0.012, 1 - ((t - 0.38) / 0.62) ** 1.6)); p.push([r, y]); }
    p.push([0, hs]);
    b.add(perf, lathe(p, 24).translate(x, 0, z));
    b.add(stone, lathe([[r0 * 1.06, 0], [r0 * 1.06, 6], [r0, 7]], 24).translate(x, 0, z));
    // pinnacle: stem, mitre with cross, white balls
    const y0 = hs - 1.2, L = H - y0;
    b.add(mosaicY, lathe([[r0 * 0.2, 0], [r0 * 0.24, L * 0.18], [r0 * 0.16, L * 0.26]], 10).translate(x, y0, z));
    const mitre = lathe([[r0 * 0.34, 0], [r0 * 0.4, L * 0.16], [r0 * 0.3, L * 0.38], [r0 * 0.12, L * 0.55], [0, L * 0.6]], 8); mitre.scale(1, 1, 0.55); mitre.rotateY(lean); mitre.translate(x, y0 + L * 0.24, z); b.add(mosaicR, mitre);
    for (const [a, c] of [[0, mosaicY], [Math.PI / 2, mosaicY]]) { const cr = new THREE.BoxGeometry(r0 * 0.9, r0 * 0.14, r0 * 0.14); cr.rotateY(a + lean); cr.translate(x, y0 + L * 0.62, z); b.add(c, cr); }
    // pin runs from inside the mitre up into the crowning ball, so the ball is carried, not hovering
    { const pb = y0 + L * 0.56, pt = H - r0 * 0.1; b.add(mosaicY, new THREE.CylinderGeometry(r0 * 0.07, r0 * 0.07, pt - pb, 6).translate(x, (pb + pt) / 2, z)); }
    // balls ring the mitre: follow its 0.55 squash and its lean so none hangs off the narrow side
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, lx = Math.cos(a) * r0 * 0.4, lz = Math.sin(a) * r0 * 0.4 * 0.55; const s = new THREE.SphereGeometry(r0 * 0.085, 8, 6); s.translate(x + lx * Math.cos(lean) + lz * Math.sin(lean), y0 + L * 0.42, z - lx * Math.sin(lean) + lz * Math.cos(lean)); b.add(whiteC, s); }
    const ball = new THREE.SphereGeometry(r0 * 0.11, 10, 8); ball.translate(x, H - r0 * 0.1, z); b.add(whiteC, ball);
  };
  // big central towers: ribbed tapering shafts (16 vertical ribs)
  const shaft = (x, z, H, r0, rTop, mat, ribs = 16) => {
    const rings = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, y = H * t, r = rTop + (r0 - rTop) * Math.sqrt(1 - t ** 1.7);
      const poly = []; for (let k = 0; k < ribs * 2; k++) { const a = k / (ribs * 2) * Math.PI * 2; const rr = r * (k % 2 ? 0.9 : 1); poly.push([x + Math.cos(a) * rr, z + Math.sin(a) * rr]); }
      rings.push({ y, poly });
    }
    b.add(mat, loft(rings, { caps: 'top' }));
  };

  // ---------- plan ----------
  const ZG = -45, ZT0 = -3, ZT1 = 27, ZA = 27, XT = 30;
  // nave + aisles, transept, apse walls
  b.add(naveWin, prism(rect(-22.5, 22.5, ZG, ZT0), 0, 30));
  b.add(naveWin, prism(rect(-XT, XT, ZT0, ZT1), 0, 30));
  const apse = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16; apse.push([22.5 * Math.cos(a), ZA + 18 * Math.sin(a)]); }
  b.add(naveWin, prism(apse, 0, 33));
  // clerestory of the central nave and transept (to 45 m) with steep roofs, ridge ~62 m
  b.add(naveWin, prism(rect(-8.5, 8.5, ZG, ZA), 30, 46)); b.add(naveWin, prism(rect(-XT + 1, XT - 1, 3.5, 20.5), 30, 46));
  const gable = (alongX, c0, c1, w, y, h, mat) => {
    const rings = [];
    for (const t of [c0, c1]) { const poly = alongX ? [[t, -w / 2], [t, w / 2]] : [[-w / 2, t], [w / 2, t]]; rings.push(poly); }
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: c1 - c0, bevelEnabled: false });
    if (alongX) { geo.rotateY(Math.PI / 2); geo.translate(c0, y, (rings[0][0][1] + rings[0][1][1]) / 2); } else geo.translate(0, y, c0);
    b.add(mat, geo);
  };
  gable(false, ZG, ZA, 17.4, 46, 16, newSt); gable(true, -XT + 1, XT - 1, 17.4, 46, 16, newSt);
  // aisle roofs: rows of pyramidal lanterns with fruit-basket pinnacles
  const lanterns = []; const fruitCols = [mosaicR, mosaicY, mosaicG];
  for (let z = ZG + 4; z < ZT0; z += 7.5) for (const x of [-16, 16]) lanterns.push([x, z]);
  for (let x = -26; x <= 26; x += 7.5) if (Math.abs(x) > 9) for (const z of [0.5, 23.5]) lanterns.push([x, z]);
  for (let k = 1; k < 8; k++) { const a = Math.PI * k / 8; lanterns.push([17 * Math.cos(a), ZA + 13.5 * Math.sin(a)]); }
  lanterns.forEach(([x, z], i) => {
    b.add(newSt, lathe([[3.4, 0], [3.2, 2], [1.6, 9], [0.6, 12], [0, 12.4]], 8).translate(x, 30, z));
    const f = new THREE.SphereGeometry(1.0, 10, 8); f.translate(x, 43.2, z); b.add(fruitCols[i % 3], f);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + i; const s = new THREE.SphereGeometry(0.55, 8, 6); s.translate(x + Math.cos(a) * 0.9, 42.4, z + Math.sin(a) * 0.9); b.add(fruitCols[(i + k + 1) % 3], s); }
  });
  // nave ridge pinnacles (hyperboloid lanterns)
  for (let z = ZG + 6; z < ZA; z += 9) b.add(newSt, lathe([[1.4, 0], [0.7, 3], [1.1, 6], [0.2, 9], [0, 9.5]], 10).translate(0, 59, z));

  // ---------- Nativity facade (local +x), weathered stone, melting sculpture, cypress ----------
  b.add(oldSt, prism(rect(XT - 1, XT + 4, ZT0 - 2, ZT1 + 2), 0, 44));
  const portals = [[ZT0 + 5, 9, 32], [12, 13, 44], [ZT1 - 5, 9, 32]];
  for (const [zc, w, h] of portals) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w * 0.44, h * 0.55); s.quadraticCurveTo(w * 0.2, h * 0.95, 0, h); s.quadraticCurveTo(-w * 0.2, h * 0.95, -w * 0.44, h * 0.55); s.lineTo(-w / 2, 0);
    const pg = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2 }); pg.rotateY(Math.PI / 2); pg.translate(XT + 4, 0, zc); b.add(oldSt, pg);
    b.add(dark, new THREE.BoxGeometry(0.4, h * 0.3, w * 0.42).translate(XT + 7.6, h * 0.15, zc));
  }
  // dripping sculpture (organic bumps) over the facade
  const blobs = []; for (let i = 0; i < 900; i++) { const [zc, w, h] = portals[i % 3]; const t = R(), y = 6 + t * (h - 8); const half = (w / 2 + 0.6) * (t < 0.55 ? 1 : 1 - (t - 0.55) / 0.5); const z = zc + (R() * 2 - 1) * half; const s = 0.22 + R() * 0.55; blobs.push(new THREE.Matrix4().compose(new THREE.Vector3(XT + 7.6 + R() * 0.8, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s * (1.2 + R() * 1.6), s))); }
  b.inst(oldSt, new THREE.IcosahedronGeometry(1, 1), blobs);
  b.add(cypress, lathe([[0, 0], [2.2, 1], [2.8, 4], [2.4, 7], [1.4, 10], [0, 12]], 12).translate(XT + 5, 41, 12));
  for (let i = 0; i < 14; i++) { const s = new THREE.SphereGeometry(0.32, 6, 5); s.translate(XT + 5 + (R() - 0.5) * 4.5, 42 + R() * 9, 12 + (R() - 0.5) * 4.5); b.add(whiteC, s); }
  [[ZT0 + 0.5, 98.4], [ZT0 + 9.5, 107], [ZT1 - 9.5, 107], [ZT1 - 0.5, 98.4]].forEach(([z, H]) => bell(XT + 1.5, z, H, 4.6, perfOld, oldSt, 0));

  // ---------- Passion facade (local −x): stark, inclined bone columns, porch, pediment ----------
  b.add(newSt, prism(rect(-XT - 4, -XT + 1, ZT0 - 2, ZT1 + 2), 0, 40));
  b.add(newSt, prism(rect(-XT - 15, -XT - 4, ZT0 - 1, ZT1 + 1), 19, 22.5)); // porch roof
  for (let k = 0; k < 6; k++) { const z = ZT0 + 1 + k * (ZT1 - ZT0 - 2) / 5; b.add(newSt, unitCyl(10), { matrix: beamMatrix([-XT - 6, 0, z + (k - 2.5) * 0.6], [-XT - 14, 19.5, z], 1.4, 1.4) }); b.add(newSt, new THREE.SphereGeometry(1.3, 10, 8).translate(-XT - 14, 19.5, z)); }
  for (let k = 0; k < 18; k++) { const t = (k + 0.5) / 18, z = ZT0 - 1 + t * (ZT1 - ZT0 + 2), H = 9 + 16 * (1 - Math.abs(t - 0.5) * 2); b.add(newSt, lathe([[0.75, 0], [0.55, H * 0.5], [0.7, H * 0.9], [0.35, H], [0, H + 0.3]], 8).translate(-XT - 11, 22.5, z)); }
  b.add(dark, new THREE.BoxGeometry(0.4, 9, 16).translate(-XT - 4.2, 4.5, 12));
  b.add(newSt, prism(rect(-XT - 2, -XT + 1, ZT0 + 9.5 - 1, ZT1 - 9.5 + 1), 58, 60)); // bridge between the central towers
  b.add(gold, lathe([[0.5, 0], [0.6, 2.2], [0.35, 3.2], [0.4, 3.6], [0, 3.8]], 10).translate(-XT - 0.5, 60, 12));
  [[ZT0 + 0.5, 98.4], [ZT0 + 9.5, 112], [ZT1 - 9.5, 112], [ZT1 - 0.5, 98.4]].forEach(([z, H]) => bell(-XT - 1.5, z, H, 4.6, perfNew, newSt, 0.3));

  // ---------- Glory facade (local −z): under construction ----------
  b.add(newSt, prism(rect(-24, 24, ZG - 6, ZG), 0, 36));
  for (let k = 0; k < 16; k++) { const x = -22.5 + k * 3; b.add(newSt, lathe([[0.8, 0], [0.8, 14], [1.4, 16], [0.4, 18], [0, 18.3]], 10).translate(x, 0, ZG - 14)); }
  b.add(newSt, prism(rect(-25, 25, ZG - 16, ZG - 6), 16, 17.5));
  // scaffolding & the stumps of the four Glory towers
  for (const x of [-15, -5, 5, 15]) b.add(newSt, lathe([[4.6, 0], [4.6, 46], [0, 46]], 20).translate(x, 0, ZG - 3));
  const scaf = M.metal('#8d9196', { roughness: 0.6 });
  for (let x = -26; x <= 26; x += 2.6) b.add(scaf, new THREE.BoxGeometry(0.15, 52, 0.15).translate(x, 26, ZG - 8.2));
  for (let y = 2; y <= 52; y += 2.2) b.add(scaf, new THREE.BoxGeometry(52.5, 0.12, 0.12).translate(0, y, ZG - 8.2));
  // tower cranes
  const craneM = M.paint('#d6a51e', { roughness: 0.5 }), craneR = M.paint('#b22d22', { roughness: 0.5 });
  for (const [cx, cz, H, rot, jib] of [[-30, -62, 150, 0.9, 58]]) {
    b.add(craneM, new THREE.BoxGeometry(2.2, H, 2.2).translate(cx, H / 2, cz));
    const jg = new THREE.BoxGeometry(jib + 18, 1.8, 1.6); jg.translate(jib / 2 - 9, 0, 0); jg.rotateY(rot); jg.translate(cx, H + 1, cz); b.add(craneM, jg);
    const cw = new THREE.BoxGeometry(5, 3, 2.4); cw.translate(-12, 0, 0); cw.rotateY(rot); cw.translate(cx, H - 0.5, cz); b.add(dark, cw);
    b.add(craneR, new THREE.BoxGeometry(3, 4, 3).translate(cx, H - 2.5, cz));
    b.add(craneM, new THREE.ConeGeometry(1.4, 9, 4).translate(cx, H + 6.5, cz));
  }

  // ---------- central towers ----------
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * 12.5, z = 12 + sz * 12.5;
    shaft(x, z, 122, 6.4, 2.2, pale);
    // symbol crowns (angel, lion, ox, eagle) abstracted as white sculpted clusters
    b.add(whiteC, lathe([[2.3, 0], [3.4, 3], [3.0, 7], [1.6, 11], [0.8, 13], [0, 13.5]], 12).translate(x, 121.5, z));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.add(whiteC, new THREE.SphereGeometry(1.1, 8, 6).translate(x + Math.cos(a) * 2.6, 127, z + Math.sin(a) * 2.6)); }
  }
  // Mary (138 m) above the apse, with the 12-point star
  shaft(0, 33, 125, 7.2, 2.4, pale, 12);
  b.add(pale, lathe([[2.2, 0], [1.4, 3], [0.8, 4]], 12).translate(0, 125, 33));
  { const pts = [];
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; for (const tilt of [0, 1]) { const c = new THREE.ConeGeometry(0.9, 4.6, 6); c.translate(0, 2.3, 0); if (tilt) c.rotateX(Math.PI / 2); c.rotateZ(-Math.PI / 2); c.rotateY(-a); pts.push(c); if (tilt) break; } }
    // the star sits on the tower tip (top of the cap at 129 m), not above it
    for (const c of pts) b.add(starGlass, c.translate(0, 131.2, 33)); b.add(starGlass, new THREE.IcosahedronGeometry(2.4, 1).translate(0, 131.2, 33)); }
  // Jesus Christ (172.5 m) at the crossing with its four-armed cross
  shaft(0, 12, 160, 9.4, 3.0, pale, 16);
  b.add(pale, lathe([[3.2, 0], [2.4, 2.5], [1.2, 4]], 16).translate(0, 160, 12));
  for (const [w, h, d, y] of [[1.6, 11, 1.6, 161], [8.4, 1.5, 1.5, 167], [1.5, 1.5, 8.4, 167]]) b.add(crossGlass, new THREE.BoxGeometry(w, h, d).translate(0, y + h / 2 - (h < 2 ? 0.75 : 0), 12));

  // ---------- site: block, squares, school ----------
  const pave = M.ground('paving', { c0: '#bfb4a2' }), sand = M.ground('sand', { c0: '#cdbb98' });
  bc.add(pave, prism(rect(-56.6, 56.6, -56.6, 56.6), -0.02, 0.06, 'top'));
  bc.add(sand, prism(rect(PITCH - 56.6, PITCH + 56.6, -56.6, 56.6), -0.02, 0.05, 'top'));
  bc.add(sand, prism(rect(-PITCH - 56.6, -PITCH + 56.6, -56.6, 56.6), -0.02, 0.05, 'top'));
  const pond = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; pond.push([PITCH - 8 + 34 * Math.cos(a), 6 + 22 * Math.sin(a)]); }
  bc.add(M.plain(0x3f6470, { roughness: 0.08, metalness: 0.2, env: 1.4 }), prism(pond, 0.06, 0.12, 'top'));
  bc.add(M.stucco('#e9e2d2'), prism(rect(-50, -38, -54, -44), 0, 5)); // Escoles de la Sagrada Família
  for (let x = -49.5; x <= -38.5; x += 1.8) bc.add(M.plain(0x9a8f80), new THREE.CylinderGeometry(0.9, 0.9, 10.5, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(x, 5.2 + 0.4 * Math.sin(x), -49));

  // ---------- Eixample: chamfered octagonal blocks with courtyards ----------
  const roofM = M.plain(0x6a5c50, { roughness: 0.95 });
  const fac = [
    M.windows({ wall: '#d8cbb3', glass: '#2c3238', floorH: 3.3, bayW: 3.1, winW: 1.4, winH: 2.3, seed: 81 }),
    M.windows({ wall: '#cbb79a', glass: '#2a3036', floorH: 3.4, bayW: 3.3, winW: 1.5, winH: 2.4, seed: 82 }),
    M.windows({ wall: '#e3dccd', glass: '#30363c', floorH: 3.2, bayW: 3.0, winW: 1.3, winH: 2.2, seed: 83 }),
    M.windows({ wall: '#bfae96', glass: '#282d33', floorH: 3.3, bayW: 3.2, winW: 1.5, winH: 2.3, seed: 84 }),
  ];
  const oct = (cx, cz, half, ch) => [[cx - half + ch, cz - half], [cx + half - ch, cz - half], [cx + half, cz - half + ch], [cx + half, cz + half - ch], [cx + half - ch, cz + half], [cx - half + ch, cz + half], [cx - half, cz + half - ch], [cx - half, cz - half + ch]];
  const glories = [1250, 0];
  const treePts = [];
  for (let i = -11; i <= 11; i++) for (let j = -11; j <= 11; j++) {
    if (Math.abs(j) <= 0 && Math.abs(i) <= 1) continue;
    const cx = i * PITCH, cz = j * PITCH; if (Math.hypot(cx, cz) > 1500) continue;
    // local → world position (rotation −45° about y), for exclusions only
    const wX = cx * Math.cos(-Math.PI / 4) + cz * Math.sin(-Math.PI / 4), wZ = -cx * Math.sin(-Math.PI / 4) + cz * Math.cos(-Math.PI / 4);
    if (Math.hypot(wX - glories[0], wZ - glories[1]) < 170) continue;
    const h = 19 + Math.floor(R() * 4) * 3.2 + (R() < 0.08 ? 12 : 0);
    const outer = oct(cx, cz, BLK / 2, CHAMF), inner = oct(cx, cz, BLK / 2 - 22, CHAMF * 0.6).reverse();
    const m = fac[(((i * 7 + j * 3) % 4) + 4) % 4];
    be.add(m, prism(outer, 0, h, 'none')); be.add(m, prism(inner, 0, h, 'none'));
    const sh = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z))); sh.holes.push(new THREE.Path(oct(cx, cz, BLK / 2 - 22, CHAMF * 0.6).map(([x, z]) => new THREE.Vector2(x, -z))));
    const rg = new THREE.ShapeGeometry(sh); rg.rotateX(-Math.PI / 2); rg.translate(0, h, 0); be.add(roofM, rg);
    if (Math.hypot(cx, cz) < 520) for (const s of [-1, 1]) for (let t = -46; t <= 46; t += 11) { treePts.push([cx + t, 0, cz + s * (BLK / 2 + 4)]); treePts.push([cx + s * (BLK / 2 + 4), 0, cz + t]); }
  }
  // trees of the two squares
  for (const sx of [-1, 1]) for (let k = 0; k < 70; k++) { const x = sx * PITCH + (R() - 0.5) * 100, z = (R() - 0.5) * 100; if (sx > 0 && ((x - PITCH + 8) / 36) ** 2 + ((z - 6) / 24) ** 2 < 1) continue; treePts.push([x, 0, z]); }
  b.finish({ group: local }); bc.finish({ group: local }); be.finish({ group: local });
  local.add(trees(treePts, { kind: 'broadleaf', scale: 1.9, seed: 5, color: 0x5b7a3a }));

  // ---------- world frame: Torre Glòries, terrain, Tibidabo ----------
  const bw = new Builder();
  const tg = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = 144 * t; tg.push([18.5 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (y - 70) / 74), 2.2))) + (i === 14 ? 0 : 0), y]); }
  tg.push([0, 144]); bw.add(M.curtain({ glass: '#7f8d99', spandrel: '#a2453c', frame: '#9b3c33', floorH: 4.2, panelW: 1.4, seed: 91 }), lathe(tg, 40).translate(1250, 0, 0));
  bw.add(M.stone({ color: '#b9ab94', seed: 92 }), lathe([[7, 0], [6, 30], [3, 42], [0, 44]], 12).translate(-5400, heightAt(-5400, 4300) - 2, 4300)); // Sagrat Cor on Tibidabo
  bw.add(M.metal('#c5c9cc'), lathe([[2.6, 0], [1.6, 160], [1.2, 260], [0, 268]], 10).translate(-5150, heightAt(-5150, 4650) - 2, 4650)); // Torre de Collserola
  bw.finish({ group: g });
  const land = radialTerrain({ rMax: 20000, rings: 300, segs: 360, power: 2.3, center: [0, 0], heightFn: heightAt,
    layers: { low: 'asphalt', mid: 'rock', high: 'forest', snowLine: 45, snowBlend: 30, rockSlope: 0.7 } });
  land.material.color.set(0xb4ada2); land.position.y = -0.05; g.add(land);

  return {
    group: g, ground: null,
    water: { size: 30000, y: -1.2, x: 9000, z: -9000, color: 0x2f5466, distortion: 2.5 },
    camera: { dist: 360, el: 5, az: 212, target: [0, 72, 0], min: 20, max: 14000, fov: 42 },
    focus: new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 172.5, 50)), shadowRadius: 230, fogDensity: 1 / 5200, personAt: [-30, 0, -40],
  };
}
