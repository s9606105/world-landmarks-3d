// Hallgrímskirkja, Reykjavík (Guðjón Samúelsson, built 1945–1986) — Lutheran church, 74.5 m. The facade's stepped wings of
// fluted concrete columns evoke the basalt columns of Svartifoss; the central tower holds the belfry and clock faces, a
// slim stepped spire on top. Behind: a 50 m nave with a steep pointed concrete roof and a round apse. Statue of Leif
// Erikson (A. Stirling Calder, 1930) on a granite prow pedestal in front. Faces down Skólavörðustígur (north-west).
// Authoring frame: the facade faces +x.
import * as THREE from 'three';
import { Builder, lathe, loft, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const conc = floodlit(M.concrete('#d3d1cb'), 0xeaf2ff, 0.65);
  const concD = floodlit(M.concrete('#bdbab3'), 0xeaf2ff, 0.5);
  const dark = M.plain(0x2a2f36, { roughness: 0.4 });
  const cu = M.patina('#5f8f86');
  // ---------- central tower: 9 × 9 m core with fluted ribs, 63 m, then the stepped spire to 74.5 m ----------
  const TW = 9.6, TOP = 62.5;
  b.box(conc, 9, TOP, TW, 0, 0, 0);
  const rib = (x, z, h, r = 0.55) => b.add(conc, new THREE.CylinderGeometry(r, r, h, 10, 1).translate(x, h / 2, z));
  for (let i = 0; i < 6; i++) { const z = -TW / 2 + 0.8 + i * (TW - 1.6) / 5; rib(4.55, z, TOP - 1); }
  // belfry louvres and clock faces
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const o of [-2.4, 0, 2.4]) b.add(dark, new THREE.BoxGeometry(nx ? 0.3 : 1.4, 6.5, nz ? 0.3 : 1.4).translate(nx * 4.75 + (nz ? o : 0), 47, nz * (TW / 2 + 0.05) + (nx ? o : 0)));
    b.add(M.plain(0xf4f1e8, { roughness: 0.5 }), new THREE.CylinderGeometry(1.7, 1.7, 0.25, 32).rotateX(Math.PI / 2).rotateY(nx ? Math.PI / 2 : 0).translate(nx * 4.85, 55.5, nz * (TW / 2 + 0.15)));
  }
  // stepped spire
  b.add(conc, loft([{ y: TOP, poly: rectPoly(8, TW - 0.6) }, { y: TOP + 2.4, poly: rectPoly(6, 7.2) }, { y: TOP + 2.4, poly: rectPoly(4.6, 5.4) }, { y: TOP + 6.5, poly: rectPoly(3.2, 3.6) }, { y: TOP + 9.5, poly: rectPoly(1.2, 1.4) }, { y: 72.6, poly: rectPoly(0.2, 0.2) }], { caps: 'bottom' }));
  b.add(cu, new THREE.BoxGeometry(0.18, 2.2, 0.18).translate(0, 73.4, 0)); b.add(cu, new THREE.BoxGeometry(0.18, 0.18, 1.0).translate(0, 73.9, 0));
  // ---------- stepped column wings (8 steps each side, 52 m down to ~12 m) ----------
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const z0 = TW / 2 + k * 2.15, hk = 51 - k * 5.4; const depth = 9 - k * 0.35;
      b.box(conc, depth, hk, 2.2, -depth / 2 + 4.3, 0, s * (z0 + 1.07));
      rib(4.3, s * (z0 + 0.55), hk - 0.6, 0.5); rib(4.3, s * (z0 + 1.6), hk - 0.6, 0.5);
      b.add(concD, new THREE.CylinderGeometry(1.1, 1.1, 0.5, 12, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).translate(4.3 - depth / 2, hk + 0.2, s * (z0 + 1.07)));
    }
  }
  // portal: tall pointed opening with the bronze doors
  const arch = new THREE.Shape(); arch.moveTo(-1.6, 0); arch.lineTo(1.6, 0); arch.lineTo(1.6, 5.2); arch.quadraticCurveTo(1.6, 7.2, 0, 8.6); arch.quadraticCurveTo(-1.6, 7.2, -1.6, 5.2);
  const door = new THREE.ExtrudeGeometry(arch, { depth: 0.4, bevelEnabled: false }).rotateY(Math.PI / 2).translate(5.15, 0, 0); b.add(dark, door);
  for (let i = 0; i < 4; i++) b.box(conc, 3.4, 0.22, 16 - i * 2, 6.2 + (3 - i) * 0.9, i * 0.22, 0); // entrance steps
  // tall slit windows up the tower face
  for (let r = 0; r < 4; r++) b.box(dark, 0.25, 4.5, 0.7, 4.7, 13 + r * 7.5, 0);
  // ---------- nave: 50 m long, 18 m wide, pointed (steep) concrete roof; round apse ----------
  const NX0 = -4.5, NL = 50, NW = 18;
  b.box(conc, NL, 13, NW, NX0 - NL / 2, 0, 0);
  const sh = new THREE.Shape(); sh.moveTo(-NW / 2 - 0.4, 0); sh.quadraticCurveTo(-NW / 2 + 1.5, 8, 0, 17); sh.quadraticCurveTo(NW / 2 - 1.5, 8, NW / 2 + 0.4, 0); sh.lineTo(-NW / 2 - 0.4, 0);
  const roofG = new THREE.ExtrudeGeometry(sh, { depth: NL, bevelEnabled: false }).rotateY(Math.PI / 2).translate(NX0 - NL, 12.9, 0); b.add(concD, roofG);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { b.box(dark, 1.2, 9, 0.25, NX0 - 4 - i * 5.2, 2.5, s * (NW / 2 + 0.05)); b.box(conc, 1.1, 13, 0.9, NX0 - 1.4 - i * 5.2, 0, s * (NW / 2 + 0.3)); }
  // apse with its own ribbed half dome
  b.add(conc, new THREE.CylinderGeometry(NW / 2, NW / 2, 13, 40, 1, false, Math.PI, Math.PI).translate(NX0 - NL, 6.5, 0));
  b.add(concD, new THREE.SphereGeometry(NW / 2 + 0.3, 32, 10, Math.PI / 2, Math.PI, 0, Math.PI / 2).scale(1, 1.5, 1).translate(NX0 - NL, 12.9, 0));
  for (let k = 0; k < 7; k++) { const a = Math.PI / 2 + (k + 0.5) / 7 * Math.PI; b.add(dark, new THREE.BoxGeometry(0.25, 8, 1.1).rotateY(-a).translate(NX0 - NL + Math.cos(a) * (NW / 2 + 0.05), 6.5, Math.sin(a) * (NW / 2 + 0.05))); }
  // ---------- plaza, Leif Erikson statue ----------
  b.box(M.ground('paving', { c0: '#7d7b77', c1: '#8b8984', c2: '#6c6a66' }), 70, 0.3, 64, 24, -0.2, 0, 0, { scale: 0.5 });
  const gran = M.stone({ color: '#8c8a86', bw: 0.9, bh: 0.6, seed: 5 });
  const LX = 42;
  b.add(gran, loft([{ y: 0, poly: [[-2.8, -1.8], [2.4, -1.8], [4.6, 0], [2.4, 1.8], [-2.8, 1.8]] }, { y: 4.6, poly: [[-2.1, -1.3], [2.0, -1.3], [4.4, 0], [2.0, 1.3], [-2.1, 1.3]] }], { caps: 'both' }).translate(LX, 0, 0));
  const bronze = M.patina('#4b6159');
  b.add(bronze, lathe([[0.7, 0], [0.55, 0.6], [0.5, 1.6], [0.62, 2.5], [0.4, 2.85], [0.25, 3.05], [0.28, 3.4], [0.01, 3.55]], 12).translate(LX, 4.6, 0));
  b.add(bronze, new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6).translate(LX + 0.7, 6.4, 0.3)); // axe/shaft
  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'asphalt', tint: 0xb8b8b8 },
    camera: { dist: 150, el: 10, az: 70, target: [-6, 30, 0], max: 3000, portrait: { dist: 190, el: 10, az: 70, target: [-6, 34, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-60, 0, -22), new THREE.Vector3(8, 74.5, 22)), shadowRadius: 180, fogDensity: 1 / 3200, personAt: [30, 0.1, 6],
  };
}
