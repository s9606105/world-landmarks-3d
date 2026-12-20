// Hassan II Mosque, Casablanca (Michel Pinseau, 1986–1993) — built partly over the Atlantic on reclaimed land. Minaret
// 210 m (25.3 m square, the tallest religious structure in Africa) clad in travertine and green zellige, with a lantern
// (jamour) topped by three gilded spheres and a laser pointing toward Mecca. Prayer hall ~200 × 100 m under green-tiled
// hipped roofs (the central 3,400 m² section retracts), arcaded galleries of horseshoe arches, a 9 ha esplanade.
// Authoring frame: the Atlantic lies to the north (+z) and west (−x); the esplanade opens to the south (−z).
import * as THREE from 'three';
import { Builder, lathe, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const trav = floodlit(M.stone({ color: '#e7dcc4', bw: 1.6, bh: 0.8, cols: 3, mortar: 0.003, weather: 0.2, seed: 61 }), 0xfff0d0, 0.75);
  const travL = floodlit(M.marble('#efe8d8'), 0xfff0d0, 0.7);
  const green = floodlit(M.roof('#24584a'), 0x9effd8, 0.25);
  const zell = floodlit(M.paint('#1b5a46'), 0x9effd8, 0.35);
  const dark = M.plain(0x2a2f2c, { roughness: 0.5 });
  const goldM = floodlit(M.gold('#dcb04c'), 0xffd070, 0.8);
  // horseshoe arch opening (front face at +z of the local frame)
  const hs = (w, h) => { const s = new THREE.Shape(); const r = w / 2; s.moveTo(-r * 0.85, 0); s.lineTo(r * 0.85, 0); s.lineTo(r * 0.85, h - r * 1.3); s.absarc(0, h - r * 1.05, r, -0.55, Math.PI + 0.55, false); s.lineTo(-r * 0.85, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 10 }); };
  const arch = (w, h, x, y, z, ry) => b.add(dark, hs(w, h).rotateY(ry).translate(x, y, z));
  // ---------- prayer hall: x −50…50, z −100…100, walls 26 m, green hipped roofs ----------
  b.box(trav, 100, 26, 200, 0, 0, 0);
  b.box(travL, 102, 1.4, 202, 0, 26, 0);
  b.add(green, loft([{ y: 27.4, poly: rectPoly(104, 204) }, { y: 37, poly: rectPoly(70, 170) }], { caps: 'top' }));
  b.add(green, loft([{ y: 37, poly: rectPoly(56, 120) }, { y: 46, poly: rectPoly(20, 84) }, { y: 46.3, poly: rectPoly(18, 82) }], { caps: 'top' })); // retractable central roof
  b.box(travL, 58, 1, 122, 0, 36.6, 0);
  // arched windows and doors on all sides, with zellige spandrel bands
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const z = -88 + i * 11; arch(7, 14, s * 50.1, 2, z, s * Math.PI / 2); arch(4, 6, s * 50.1, 18, z, s * Math.PI / 2); b.box(zell, 0.5, 2, 9, s * 50.2, 16, z); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = -38.5 + i * 11; arch(7, 14, x, 2, s * 100.1, s > 0 ? 0 : Math.PI); arch(4, 6, x, 18, s * 100.1, s > 0 ? 0 : Math.PI); b.box(zell, 9, 2, 0.5, x, 16, s * 100.2); }
  // arcaded galleries along the east and west flanks
  for (const s of [-1, 1]) {
    b.box(trav, 14, 15, 200, s * 57, 0, 0); b.box(green, 15, 1.2, 201, s * 57.5, 15, 0);
    for (let i = 0; i < 25; i++) { const z = -96 + i * 8; arch(5.2, 11, s * 64.1, 0, z, s * Math.PI / 2); }
  }
  // ---------- minaret: 25.3 m square, shaft to 176 m, crown, lantern, three spheres, 210 m ----------
  const MX = 0, MZ = -122, MW = 25.3, SH = 172;
  b.box(trav, MW, SH, MW, MX, 0, MZ);
  // green zellige panels in tall arched recesses on each face, in five registers
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ry = nx ? nx * Math.PI / 2 : (nz > 0 ? 0 : Math.PI);
    for (const [y0, h] of [[22, 26], [56, 26], [90, 26], [124, 22], [152, 14]]) {
      const px = MX + nx * (MW / 2 + 0.05), pz = MZ + nz * (MW / 2 + 0.05);
      b.add(zell, new THREE.BoxGeometry(nx ? 0.3 : 15, h, nz ? 0.3 : 15).translate(px, y0 + h / 2, pz));
      b.add(trav, new THREE.BoxGeometry(nx ? 0.6 : 2.2, h + 2, nz ? 0.6 : 2.2).translate(px + (nz ? -8.6 : 0), y0 + h / 2, pz + (nx ? -8.6 : 0)));
      b.add(trav, new THREE.BoxGeometry(nx ? 0.6 : 2.2, h + 2, nz ? 0.6 : 2.2).translate(px + (nz ? 8.6 : 0), y0 + h / 2, pz + (nx ? 8.6 : 0)));
      arch(5, 9, px + nx * 0.2, y0 + h - 10, pz + nz * 0.2, ry);
    }
    b.add(dark, hs(6, 12).rotateY(ry).translate(MX + nx * (MW / 2 + 0.1), 0, MZ + nz * (MW / 2 + 0.1)));
  }
  // crown with stepped merlons, terrace
  b.box(travL, MW + 1.4, 3, MW + 1.4, MX, SH, MZ); b.box(zell, MW + 1.5, 1.2, MW + 1.5, MX, SH - 2, MZ);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7 - 0.5; b.add(trav, new THREE.ConeGeometry(1.3, 3.2, 4).rotateY(Math.PI / 4).translate(MX + nx * (MW / 2 + 0.2) + (nz ? t * MW : 0), SH + 4.4, MZ + nz * (MW / 2 + 0.2) + (nx ? t * MW : 0))); }
  // lantern (jamour): 12 m square, arched openings, green ribbed dome
  const LW = 12.4, LY = SH + 3;
  b.box(trav, LW, 17, LW, MX, LY, MZ);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ry = nx ? nx * Math.PI / 2 : (nz > 0 ? 0 : Math.PI); arch(5, 10, MX + nx * (LW / 2 + 0.05), LY + 3, MZ + nz * (LW / 2 + 0.05), ry); b.add(zell, new THREE.BoxGeometry(nx ? 0.3 : LW, 1.6, nz ? 0.3 : LW).translate(MX + nx * (LW / 2 + 0.1), LY + 15, MZ + nz * (LW / 2 + 0.1))); }
  b.box(travL, LW + 1, 1, LW + 1, MX, LY + 17, MZ);
  b.add(green, loft([{ y: LY + 18, poly: rectPoly(LW, LW) }, { y: LY + 21, poly: rectPoly(LW * 0.8, LW * 0.8) }, { y: LY + 24, poly: rectPoly(LW * 0.4, LW * 0.4) }, { y: LY + 25.2, poly: rectPoly(0.8, 0.8) }], { caps: 'bottom' }).translate(MX, 0, MZ));
  b.add(goldM, new THREE.CylinderGeometry(0.25, 0.35, 8, 8).translate(MX, LY + 29, MZ));
  for (const [y, r] of [[LY + 27.2, 1.25], [LY + 29.6, 1.0], [LY + 31.6, 0.75]]) b.add(goldM, new THREE.SphereGeometry(r, 20, 14).translate(MX, y, MZ));
  // ---------- ablution halls under the esplanade (domes), esplanade with fountains, seawall ----------
  const pave = M.ground('paving', { c0: '#cfc6b4', c1: '#ddd5c4', c2: '#b9b09f' });
  b.box(pave, 340, 0.6, 260, 0, -0.5, -240, 0, { scale: 0.5 });
  b.box(pave, 160, 0.6, 260, 0, -0.5, 0, 0, { scale: 0.5 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (90 + (i % 2) * 18), z = -170 - Math.floor(i / 2) * 50; b.add(travL, new THREE.CylinderGeometry(4.2, 4.6, 0.8, 24).translate(x, 0.2, z)); b.add(M.plain(0x6fa3a8, { roughness: 0.1 }), new THREE.CylinderGeometry(3.8, 3.8, 0.1, 24).translate(x, 0.62, z)); }
  // galleries of arches framing the esplanade (west and east)
  for (const s of [-1, 1]) { b.box(trav, 10, 12, 220, s * 165, 0, -230); b.box(green, 11, 1, 221, s * 165, 12, -230); for (let i = 0; i < 27; i++) arch(5, 9, s * (165 - 5.1 * s), 0, -335 + i * 8, -s * Math.PI / 2); }
  const sea = M.stone({ color: '#8d8a82', bw: 2, bh: 1, seed: 6 });
  b.box(sea, 180, 8, 6, 0, -7.4, 133); b.box(sea, 6, 8, 280, -83, -7.4, -5); b.box(sea, 6, 8, 280, 83, -7.4, -5);
  b.box(M.ground('asphalt'), 2000, 4, 1400, 0, -4.4, -830, 0, { scale: 0.25 }); // city side (Casablanca)
  b.finish({ group: g });
  return {
    group: g, ground: null,
    water: { size: 30000, x: 0, z: 0, y: -2.2, color: 0x1c4a5e, distortion: 2.4, wave: 3 },
    camera: { dist: 420, el: 7, az: 215, target: [0, 70, -60], max: 6000, portrait: { dist: 520, el: 8, az: 215, target: [0, 85, -70] } },
    focus: new THREE.Box3(new THREE.Vector3(-65, 0, -135), new THREE.Vector3(65, 210, 100)), shadowRadius: 380, fogDensity: 1 / 6000, personAt: [12, 0.1, -150], nightBoost: 1.3,
  };
}
