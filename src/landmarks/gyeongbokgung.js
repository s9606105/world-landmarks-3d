// Gyeongbokgung (1395; rebuilt 1867), Seoul — Geunjeongjeon throne hall: 5 × 5 bays (~30 × 21 m), double-eaved
// hip-and-gable (paljak) roof of grey clay tiles with white lime-plastered ridges, red columns and green dancheong,
// raised on a two-tier granite terrace (woldae) with balustrades. In front: the granite-paved court (bakseok) with two
// rows of rank stones (pumgyeseok) flanking the royal path, enclosed by roofed corridors (haenggak) and Geunjeongmun.
// South: Heungnyemun court with Yeongjegyo bridge, then Gwanghwamun on its stone arched base facing Sejong-daero.
// North/west: Sajeongjeon, Gangnyeongjeon, Gyeonghoeru pavilion on its pond; Bugaksan and Inwangsan behind.
// Authoring frame: east = +x, north = +z. Geunjeongjeon centred at the origin.
import * as THREE from 'three';
import { Builder, prism, lathe, unitCyl, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { hall, compoundWall, balustradeLine } from '../lib/china.js';
import { city, trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2, rng } from '../lib/noise.js';

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const G = (x, z, cx, cz, sx, sz, h) => h * Math.exp(-(((x - cx) / sx) ** 2 + ((z - cz) / sz) ** 2));
export function heightAt(x, z) {
  let h = Math.max(G(x, z, 150, 1650, 650, 520, 290), G(x, z, -1350, 1000, 520, 700, 300), G(x, z, 900, 3600, 1800, 1500, 420));
  h = Math.max(h, G(x, z, 400, -3200, 900, 520, 230), G(x, z, 0, 9500, 4000, 2800, 780));
  if (h > 3) h += fbm2(x / 380, z / 380, 4) * Math.min(35, h * 0.12);
  return h < 0.5 ? 0 : h;
}
function koreanPalette() {
  return {
    roof: (() => { const r = M.roof('#3b3e41', { pitch: 0.32, course: 0.3, glaze: false, var: 0.12 }); r.envMapIntensity = 0.35; r.roughness = 0.85; return r; })(),
    under: M.paint('#2f7d62'), fascia: M.paint('#2c6f5c'), ridge: M.plaster('#dedad2'),
    red: M.lacquer('#7a2a1d'), redDoor: M.lacquer('#6e2418'), gilt: M.paint('#3d8a6c'),
    beam: M.paint('#2f7d66'), beamB: M.paint('#3a6fa0'), marble: M.stone({ color: '#c3bcb0', bw: 1.2, bh: 0.5, cols: 3, mortar: 0.006, weather: 0.4, seed: 1395 }),
    base: M.stone({ color: '#b2aa9d', bw: 1.0, bh: 0.45, cols: 3, mortar: 0.008, weather: 0.5, seed: 1396 }),
    wall: M.plaster('#8e3a2c'),
  };
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const P = koreanPalette();
  for (const k of ['red', 'redDoor', 'beam', 'under']) P[k] = floodlit(P[k], 0xffc98a, 0.35);
  const granite = M.stone({ color: '#9d978c', bw: 0.9, bh: 0.7, cols: 2, mortar: 0.012, weather: 0.6, seed: 1867 });
  const rail = floodlit(M.stone({ color: '#cfc9bd', bw: 0.6, bh: 0.3, cols: 2, mortar: 0.004, weather: 0.35, seed: 1868 }), 0xffe2b8, 0.5);
  const sand = M.ground('sand', { c0: '#b9ab92' });

  // ---------- Geunjeongjeon on its two-tier woldae ----------
  b.add(granite, prism(rect(-30, 30, -24, 22), 0, 1.7), { uv: 'box' });
  b.add(granite, prism(rect(-22.5, 22.5, -17, 15.5), 1.7, 3.4), { uv: 'box' });
  const ring = (x0, x1, z0, z1, y, gapW) => {
    balustradeLine(b, rail, x0, z1, x1, z1, y, y); balustradeLine(b, rail, x0, z0, x0, z1, y, y); balustradeLine(b, rail, x1, z0, x1, z1, y, y);
    balustradeLine(b, rail, x0, z0, -gapW / 2, z0, y, y); balustradeLine(b, rail, gapW / 2, z0, x1, z0, y, y);
  };
  ring(-29.5, 29.5, -23.5, 21.5, 1.7, 11); ring(-22, 22, -16.5, 15, 3.4, 11);
  // front stairs: three flights each tier, the centre one carrying the carved phoenix slab
  for (const [zA, y0, y1] of [[-24, 0, 1.7], [-17, 1.7, 3.4]]) for (const sx of [-3.6, 0, 3.6]) {
    for (let i = 0; i < 6; i++) b.box(granite, sx === 0 ? 2.2 : 2.6, (y1 - y0) / 6 * (i + 1), 0.42, sx, y0, zA - 2.6 + i * 0.42);
  }
  b.add(rail, prism(rect(-1.0, 1.0, -26.6, -24), 0, 1.75)); b.add(rail, prism(rect(-1.0, 1.0, -19.6, -17), 1.7, 3.45));
  // zodiac guardian figures on the balustrade posts
  const zod = M.stone({ color: '#c7c0b3', bw: 0.4, bh: 0.3, cols: 2, seed: 1869 });
  for (const [x, z, y] of [[-29.5, -23.5, 1.7], [29.5, -23.5, 1.7], [-22, -16.5, 3.4], [22, -16.5, 3.4], [-5.5, -23.5, 1.7], [5.5, -23.5, 1.7], [-5.5, -16.5, 3.4], [5.5, -16.5, 3.4]]) b.add(zod, new THREE.SphereGeometry(0.42, 10, 8).scale(1, 0.9, 1.3).translate(x, y + 1.45, z), { uv: 'keep' });
  // bronze cauldrons (deumu) at the corners of the upper terrace
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(M.patina('#4d5c4f'), lathe([[0.2, 0], [0.75, 0.2], [0.85, 0.75], [0.7, 0.95]], 20).translate(sx * 20, 3.4, sz * 13.5), { uv: 'keep' });
  const top = hall(b, P, { w: 30, d: 21, y: 3.4, base: 0.75, colH: 7.6, bays: 5, roofH: 7.2, doubleEave: true, gable: true, over: 3.2, up: 0.85, wallMat: P.redDoor });

  // ---------- the court: bakseok paving, royal path, rank stones, corridors and Geunjeongmun ----------
  const CX = 52, CS = -88, CN = 40;
  b.add(granite, prism(rect(-CX, CX, CS, CN), 0, 0.08, 'top'), { uv: 'box' });
  b.add(rail, prism(rect(-3, 3, CS, -24), 0.08, 0.24, 'top'), { uv: 'box' });
  b.add(rail, prism(rect(-7, -3.8, CS, -24), 0.08, 0.16, 'top'), { uv: 'box' }); b.add(rail, prism(rect(3.8, 7, CS, -24), 0.08, 0.16, 'top'), { uv: 'box' });
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const z = -30 - i * 4.6; b.add(rail, prism(rect(s * 11 - 0.5, s * 11 + 0.5, z - 0.35, z + 0.35), 0.08, 1.2)); b.add(rail, lathe([[0.55, 1.2], [0.3, 1.55], [0, 1.65]], 8).translate(s * 11, 0, z), { uv: 'keep' }); }
  // haenggak corridors (open on the court side), front faces inwards
  hall(b, P, { w: 2 * CX, d: 5.6, x: 0, z: CN + 2.8, rotY: Math.PI, base: 0.6, colH: 3.6, bays: 26, roofH: 2.6, gable: true, over: 1.3, up: 0.4 });
  for (const s of [-1, 1]) hall(b, P, { w: CN - CS, d: 5.6, x: s * (CX + 2.8), z: (CN + CS) / 2, rotY: s * Math.PI / 2, base: 0.6, colH: 3.6, bays: 32, roofH: 2.6, gable: true, over: 1.3, up: 0.4 });
  for (const s of [-1, 1]) hall(b, P, { w: CX - 14, d: 5.6, x: s * (14 + (CX - 14) / 2), z: CS - 2.8, base: 0.6, colH: 3.6, bays: 9, roofH: 2.6, gable: true, over: 1.3, up: 0.4 });
  hall(b, P, { w: 22, d: 10, x: 0, z: CS - 2.8, base: 1.0, colH: 4.6, bays: 3, roofH: 4.4, doubleEave: true, gable: true, over: 2.0, up: 0.6 }); // Geunjeongmun

  // ---------- Heungnyemun court, Yeongjegyo stream, Gwanghwamun ----------
  b.add(sand, prism(rect(-70, 70, -190, CS - 6), 0, 0.05, 'top'), { uv: 'box' });
  b.add(M.stone({ color: '#7f7c75', seed: 1870 }), prism(rect(-70, 70, -128, -122), -1.6, 0.0, 'top'), { uv: 'box' });
  b.add(granite, prism(rect(-6, 6, -131, -119), 0.0, 0.6), { uv: 'box' });
  for (const s of [-1, 1]) balustradeLine(b, rail, s * 5.8, -131, s * 5.8, -119, 0.6, 0.6);
  hall(b, P, { w: 26, d: 11, x: 0, z: -190, base: 1.2, colH: 4.8, bays: 5, roofH: 4.6, doubleEave: true, gable: true, over: 2.2, up: 0.6 }); // Heungnyemun
  for (const s of [-1, 1]) hall(b, P, { w: 52, d: 5.2, x: s * 41, z: -190, base: 0.6, colH: 3.4, bays: 12, roofH: 2.4, gable: true, over: 1.2, up: 0.4 });
  // Gwanghwamun: granite base with three arched gates, two-storey pavilion
  { const gz = -300; b.add(granite, prism(rect(-17, 17, gz - 7, gz + 7), 0, 7.6), { uv: 'box' });
    for (const ax of [-7.5, 0, 7.5]) { const w = ax === 0 ? 4.6 : 3.6; b.add(M.plain(0x1d1b19), prism(rect(ax - w / 2, ax + w / 2, gz - 7.05, gz + 7.05), 0, ax === 0 ? 5.2 : 4.4)); b.add(M.plain(0x1d1b19), new THREE.CylinderGeometry(w / 2, w / 2, 14.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(ax, ax === 0 ? 5.2 : 4.4, gz), { uv: 'keep' }); }
    hall(b, P, { w: 22, d: 10, x: 0, z: gz, y: 7.6, base: 0.4, colH: 4.0, bays: 3, roofH: 4.6, doubleEave: true, gable: true, over: 2.2, up: 0.7 });
    compoundWall(b, P, [[-17, gz], [-330, gz], [-330, 430], [330, 430], [330, gz], [17, gz]], { h: 5.4, t: 1.6, loop: false, tile: P.roof });
    for (const s of [-1, 1]) { b.add(rail, prism(rect(s * 24 - 1.2, s * 24 + 1.2, gz - 14, gz - 11), 0, 1.4)); b.add(rail, new THREE.SphereGeometry(1.2, 10, 8).scale(1.1, 1, 1.6).translate(s * 24, 2.4, gz - 12.5), { uv: 'keep' }); } // haechi
  }
  // Sejong-daero and Gwanghwamun Square
  b.add(M.ground('asphalt'), prism(rect(-60, 60, -1200, -320), 0, 0.05, 'top'), { uv: 'box' });
  b.add(M.ground('paving'), prism(rect(-14, 14, -1150, -330), 0.05, 0.15, 'top'), { uv: 'box' });
  b.add(M.patina('#6b6a52'), prism(rect(-4, 4, -505, -495), 0.15, 4.2)); b.add(M.gold('#b89548'), new THREE.CylinderGeometry(1.8, 2.2, 6.2, 14).translate(0, 7.3, -500), { uv: 'keep' });

  // ---------- inner halls: Sajeongjeon, Gangnyeongjeon, Gyotaejeon ----------
  hall(b, P, { w: 18, d: 12, x: 0, z: 78, base: 1.4, colH: 4.6, bays: 5, roofH: 5.2, gable: true, over: 2.0, up: 0.6 });
  for (const s of [-1, 1]) hall(b, P, { w: 12, d: 8, x: s * 28, z: 78, base: 1.0, colH: 3.8, bays: 3, roofH: 3.8, gable: true, over: 1.6, up: 0.5 });
  hall(b, P, { w: 34, d: 13, x: 0, z: 140, base: 1.6, colH: 4.2, bays: 11, roofH: 4.4, gable: false, over: 2.0, up: 0.5 });
  hall(b, P, { w: 30, d: 12, x: 0, z: 200, base: 1.4, colH: 4.0, bays: 9, roofH: 4.2, gable: false, over: 2.0, up: 0.5 });
  compoundWall(b, P, [[-CX - 6, CN + 6], [-CX - 6, 236], [CX + 6, 236], [CX + 6, CN + 6]], { h: 3.6, t: 1.2, loop: false, tile: P.roof });

  // ---------- Gyeonghoeru pavilion on its pond ----------
  { const px = -150, pz = 110; const pond = rect(px - 64, px + 64, pz - 56, pz + 56);
    b.add(granite, prism(pond.slice().reverse(), -2.2, 0.4, 'none'), { uv: 'box' });
    b.add(M.plain(0x2c4a4a, { roughness: 0.15, metalness: 0.1 }), prism(pond, -0.9, -0.85, 'top'));
    b.add(granite, prism(rect(px - 21, px + 21, pz - 18, pz + 18), -0.9, 0.5), { uv: 'box' });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { const x = px - 17 + j * 34 / 7, z = pz - 14 + i * 28 / 5; const outer = i === 0 || i === 5 || j === 0 || j === 7;
      b.add(granite, outer ? new THREE.BoxGeometry(1.0, 4.6, 1.0).translate(x, 0.5 + 2.3, z) : new THREE.CylinderGeometry(0.55, 0.6, 4.6, 14).translate(x, 0.5 + 2.3, z), { uv: 'box' }); }
    hall(b, P, { w: 34.4, d: 28.5, x: px, z: pz, y: 5.1, base: 0.5, colH: 4.4, bays: 7, roofH: 9, gable: true, over: 3.2, up: 0.9, wallMat: P.red });
    for (const s of [-1, 1]) b.add(granite, prism(rect(px - 3 + s * 0, px + 3, pz + s * 18, pz + s * 18 + s * 38).map(([x, z]) => [x + 50 * 0, z]), 0, 0.6), { uv: 'box' });
    for (const iz of [-30, 30]) b.add(M.stone({ color: '#b5ae9f', seed: 1871 }), prism(rect(px + 30, px + 40, pz + iz - 6, pz + iz + 6), -0.9, 0.6), { uv: 'box' });
    for (const [x, z] of [[px + 35, pz - 30], [px + 35, pz + 30], [px + 32, pz - 27]]) g.add(trees([[x, 0.6, z]], { kind: 'conifer', scale: 1.3, seed: 41 }));
  }
  b.finish({ group: g });

  // ---------- N Seoul Tower far south on Namsan (silhouette) ----------
  { const s = new Builder(); const tx = 400, tz = -3200, ty = heightAt(tx, tz) - 2; const w = floodlit(M.concrete('#e6e4df'), 0xc8dcff, 1.2);
    s.add(w, lathe([[6.4, ty], [5.0, ty + 116], [10.5, ty + 121], [13.8, ty + 132], [13.6, ty + 149], [8, ty + 154], [3.2, ty + 157], [0.6, ty + 236], [0, ty + 237]], 24).translate(tx, 0, tz), { uv: 'keep' });
    s.finish({ group: g }); }

  // ---------- terrain, palace grounds, city ----------
  const land = radialTerrain({ rMax: 22000, rings: 300, segs: 400, power: 2.4, center: [0, 0], heightFn: heightAt,
    layers: { low: 'sand', mid: 'rock', high: 'forest', snowLine: 9, snowBlend: 5, rockSlope: 0.78, lowScale: 1.5, midScale: 1.2 } });
  land.material.color.set(0xc8c0ad); g.add(land);
  const palace = (x, z) => x > -335 && x < 335 && z > -305 && z < 435;
  const road = (x, z) => Math.abs(x) < 64 && z < -300;
  g.add(city({ rInner: 340, rOuter: 4200, block: 74, street: 26, seed: 1395, hMin: 14, hMax: 70, tallChance: 0.14, tallMax: 140, density: 0.8, groundKind: 'asphalt',
    exclude: (x, z) => palace(x, z) || road(x, z) || heightAt(x, z) > 3 || (z > -300 && z > 400 - Math.abs(x) * 0.2), groundMask: (x, z) => !palace(x, z) && heightAt(x, z) < 2 && !(z > -300 && z > 400 - Math.abs(x) * 0.2) }));
  const inner = scatter(900, { r0: 70, r1: 330, seed: 1396, cz: 60, test: (x, z) => palace(x, z) && !(Math.abs(x) < CX + 12 && z > CS - 12 && z < 245) && !(Math.abs(x + 150) < 72 && Math.abs(z - 110) < 64) && !(Math.abs(x) < 75 && z < CS) && Math.abs(x) < 322 && z < 425 });
  g.add(trees(inner.filter((_, i) => i % 2 === 0), { kind: 'conifer', scale: 1.4, seed: 42, color: 0x2f5530 }));
  g.add(trees(inner.filter((_, i) => i % 2 === 1), { kind: 'broadleaf', scale: 1.7, seed: 43, color: 0x557a32 }));
  // seeded, not Math.random: the forest must be identical every load (screenshot baselines, and no reshuffle on revisit)
  const MR = rng(9171); const mt = []; for (let i = 0; i < 14000; i++) { const x = -2400 + MR() * 3600, z = 450 + MR() * 2300; const h = heightAt(x, z); if (h > 10) mt.push([x, h - 0.8, z]); }
  g.add(trees(mt, { kind: 'conifer', scale: 2.2, seed: 44, color: 0x2c4c2a }));
  void CS; void top;

  return {
    group: g, ground: null,
    camera: { dist: 112, el: 6.5, az: 168, target: [0, 13, 4], min: 8, max: 9000, fov: 44 },
    focus: new THREE.Box3(new THREE.Vector3(-35, 0, -28), new THREE.Vector3(35, 27, 22)), shadowRadius: 260, shadowCenter: new THREE.Vector3(-40, 0, 20), fogDensity: 1 / 4200, personAt: [6, 0.1, -40],
  };
}
