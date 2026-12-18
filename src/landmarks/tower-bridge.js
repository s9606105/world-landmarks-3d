// Tower Bridge (1894): 244 m long; two 65 m Gothic towers on river piers, 61 m apart, carrying the 61 m double
// bascule span; high-level walkways 42 m above high water; 82 m suspension side spans hung from curved lattice
// chains anchored to shore towers. Steel painted blue and white; towers clad in Cornish granite & Portland stone.
// The Tower of London (White Tower) stands on the north bank to the west.
import * as THREE from 'three';
import { Builder, beamMatrix, unitBox, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { lancetAt } from '../lib/gothic.js';
import { floodlit } from '../lib/lattice.js';
import { trees, rowPoints } from '../lib/env.js';
import { londonCity } from '../lib/london.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DECK = 9, WALK = 42, TZ = 30.5 + 10; // tower centres at z = ±40.5 (61 m clear span between 20 m towers)

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const st = floodlit(M.stone({ color: '#cfc8b6', bw: 1.0, bh: 0.5, cols: 4, mortar: 0.006, weather: 0.25, seed: 101 }), 0xfff0d8, 0.6);
  const gran = M.stone({ color: '#8f8c86', bw: 1.6, bh: 0.8, cols: 3, weather: 0.25, seed: 102 });
  const blue = floodlit(M.paint('#3f7fb7', { roughness: 0.5 }), 0x8fc4ff, 0.7);
  const white = floodlit(M.paint('#eef0ef', { roughness: 0.5 }), 0xd8ecff, 0.5);
  const slate = M.roof('#4a535c'); const gilt = M.gold('#d2a646');
  const glass = M.plain('#22272d', { roughness: 0.4 });
  const asph = M.ground('asphalt');
  // ---- the two main towers ----
  for (const s of [-1, 1]) {
    const z = s * TZ;
    b.box(gran, 24, 13, 30, 0, -8, z);                                    // river pier (cutwater)
    b.add(gran, new THREE.CylinderGeometry(12, 12, 13, 3, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).translate(-12, -1.5, z));
    b.add(gran, new THREE.CylinderGeometry(12, 12, 13, 3, 1, false, 0, Math.PI).rotateY(Math.PI / 2).translate(12, -1.5, z));
    b.box(st, 20, WALK + 2 - DECK, 20, 0, DECK, z);                      // main shaft above the roadway
    b.box(gran, 21, DECK + 4, 21, 0, 0, z);
    // road arch through each tower (pointed), seen on both faces
    for (const d of ['+z', '-z']) b.add(glass, lancetAt(10.5, 12, 0, DECK, z + (d === '+z' ? 10.05 : -10.05), d));
    // corner turrets
    for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const tx = dx * 8.6, tz2 = z + dz * 8.6;
      b.add(st, new THREE.CylinderGeometry(2.6, 2.6, 52, 8).translate(tx, 26 + DECK / 2, tz2));
      b.add(slate, new THREE.ConeGeometry(3.1, 9, 8).translate(tx, 61, tz2)); b.add(gilt, new THREE.ConeGeometry(0.25, 3, 6).translate(tx, 67, tz2));
    }
    // upper storey above the walkways and the central pyramidal roof with dormers
    b.box(st, 16, 8, 16, 0, WALK + 2, z); b.box(st, 17.5, 1, 17.5, 0, WALK + 10, z);
    // lathe builds on the axis at z = 0: move the roof onto this tower (both roofs used to hang mid-span)
    b.add(slate, lathe([[8.6, WALK + 10.5], [5.5, WALK + 15], [0.3, WALK + 21.5]], 4, Math.PI / 4).translate(0, 0, z), { uv: 'keep' });
    b.add(gilt, new THREE.ConeGeometry(0.35, 4, 6).translate(0, WALK + 23, z).translate(0, 0, 0));
    for (const [dir, ry] of [['+x', Math.PI / 2], ['-x', -Math.PI / 2], ['+z', 0], ['-z', Math.PI]]) {
      for (let r = 0; r < 4; r++) for (const c of [-2.5, 2.5]) { const gm = lancetAt(1.8, 4.2, c, DECK + 14 + r * 7, 0, '+z'); gm.translate(0, 0, 10.05); gm.rotateY(ry); gm.translate(0, 0, z); b.add(glass, gm); }
      const dm = new THREE.BoxGeometry(3, 3.5, 2); dm.translate(0, WALK + 12.5, 6.2); dm.rotateY(ry); dm.translate(0, 0, z); b.add(st, dm);
      const dr = new THREE.ConeGeometry(2.1, 2.6, 4); dr.rotateY(Math.PI / 4); dr.translate(0, WALK + 15.5, 6.2); dr.rotateY(ry); dr.translate(0, 0, z); b.add(slate, dr);
    }
  }
  // ---- high-level walkways: two lattice girders between the towers ----
  const ms = []; const z0 = -TZ + 10, z1 = TZ - 10;
  for (const x of [-5.5, 5.5]) {
    for (const y of [WALK, WALK + 4.6]) ms.push(beamMatrix(V(x, y, z0), V(x, y, z1), 0.6, 0.9));
    const n = 16; for (let i = 0; i < n; i++) { const za = z0 + i * (z1 - z0) / n, zb = z0 + (i + 1) * (z1 - z0) / n; ms.push(beamMatrix(V(x, WALK, za), V(x, WALK + 4.6, zb), 0.3, 0.3), beamMatrix(V(x, WALK + 4.6, za), V(x, WALK, zb), 0.3, 0.3), beamMatrix(V(x, WALK, za), V(x, WALK + 4.6, za), 0.35, 0.35)); }
    // ornamental cantilever brackets under the walkways
    ms.push(beamMatrix(V(x, WALK - 4, z0), V(x, WALK, z0 + 6), 0.6, 0.6), beamMatrix(V(x, WALK - 4, z1), V(x, WALK, z1 - 6), 0.6, 0.6));
  }
  b.inst(blue, unitBox(), ms);
  b.box(white, 12, 0.5, z1 - z0, 0, WALK - 0.2, 0); b.box(glass, 10.6, 3.6, z1 - z0, 0, WALK + 0.4, 0); b.box(blue, 12.4, 0.5, z1 - z0, 0, WALK + 4.4, 0);
  // ---- bascules (lowered), with blue/white edge girders ----
  b.box(asph, 18, 0.5, z1 - z0, 0, DECK, 0); for (const x of [-9.2, 9.2]) { b.box(blue, 0.7, 1.8, z1 - z0, x, DECK - 1.2, 0); b.box(white, 0.6, 1.2, z1 - z0, x, DECK + 0.5, 0); }
  b.box(blue, 18, 1.6, 1.2, 0, DECK - 1.4, 0);
  // ---- suspension side spans: curved lattice chains from the towers to the shore towers ----
  for (const s of [-1, 1]) {
    const zA = s * (TZ + 10), zB = s * (TZ + 10 + 82);
    b.box(asph, 18, 0.5, 82, 0, DECK, (zA + zB) / 2);
    for (const x of [-9.2, 9.2]) b.box(white, 0.6, 1.2, 82, x, DECK + 0.5, (zA + zB) / 2);
    const chain = (t) => { const yTop = 34, yEnd = DECK + 9; const y = yTop + (yEnd - yTop) * t - 22 * Math.sin(Math.PI * t) * (1 - t * 0.3); return Math.max(DECK + 1.6, y); };
    for (const x of [-9.6, 9.6]) {
      const n = 22; const cm = [];
      for (let i = 0; i < n; i++) { const ta = i / n, tb = (i + 1) / n; const za = zA + (zB - zA) * ta, zb = zA + (zB - zA) * tb;
        cm.push(beamMatrix(V(x, chain(ta), za), V(x, chain(tb), zb), 0.7, 0.9)); cm.push(beamMatrix(V(x, chain(ta) + 2.6, za), V(x, chain(tb) + 2.6, zb), 0.5, 0.7));
        cm.push(beamMatrix(V(x, chain(ta), za), V(x, chain(tb) + 2.6, zb), 0.22, 0.22));
        if (i % 2 === 0 && chain(ta) > DECK + 2.5) cm.push(beamMatrix(V(x, DECK + 0.6, za), V(x, chain(ta), za), 0.16, 0.16)); }
      b.inst(white, unitBox(), cm);
    }
    // shore (abutment) towers, smaller with turrets
    const zs = s * (TZ + 10 + 82 + 6);
    b.box(gran, 20, DECK + 2, 12, 0, -4, zs); b.box(st, 20, 12, 12, 0, DECK + 2, zs);
    for (const dx of [-1, 1]) { b.add(st, new THREE.CylinderGeometry(1.8, 1.8, 18, 8).translate(dx * 9, DECK + 9, zs)); b.add(slate, new THREE.ConeGeometry(2.2, 5, 8).translate(dx * 9, DECK + 20.5, zs)); }
    // approach viaduct to street level
    b.box(asph, 18, 0.5, 120, 0, DECK * 0.5 - 0.3, s * (TZ + 10 + 82 + 12 + 60));
  }
  b.finish({ group: g });

  // ---- the Thames, banks, the Tower of London, the City skyline ----
  const lb = new Builder(); const quay = M.stone({ color: '#a39d90', bw: 1.2, bh: 0.6, seed: 103 }); const pave = M.ground('paving');
  const land = (x0, x1, z0, z1, mat = pave) => { lb.box(quay, x1 - x0, 6, z1 - z0, (x0 + x1) / 2, -6, (z0 + z1) / 2); lb.add(mat, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2)); };
  land(-3000, 3000, 140, 3000); land(-3000, 3000, -3000, -140);
  // Tower of London: White Tower (27 m, four corner turrets with lead cupolas) inside two rings of curtain walls
  const kent = M.stone({ color: '#d7d0bf', bw: 0.7, bh: 0.35, weather: 0.4, seed: 104 }); const lead = M.metal('#5b6268', { roughness: 0.7 });
  const tx = -230, tz = 250;
  lb.box(kent, 36, 27, 32, tx, 0, tz);
  for (const [dx, dz, round] of [[-1, -1, 0], [1, -1, 0], [-1, 1, 1], [1, 1, 0]]) { const px = tx + dx * 18, pz = tz + dz * 16; if (round) lb.add(kent, new THREE.CylinderGeometry(4, 4, 33, 16).translate(px, 16.5, pz)); else lb.box(kent, 6.5, 33, 6.5, px, 0, pz); lb.add(lead, lathe([[3.6, 33], [3.8, 34.5], [3.2, 36.5], [1.6, 38], [0.3, 39.5]], 16).translate(px, 0, pz), { uv: 'keep' }); lb.add(gilt, new THREE.ConeGeometry(0.2, 2.2, 6).translate(px, 40.5, pz)); }
  for (const [w, d, h] of [[118, 106, 9], [150, 140, 11]]) for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const L = sx ? d : w; lb.box(kent, sx ? 3 : L, h, sx ? L : 3, tx + sx * w / 2, 0, tz + sz * d / 2); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lb.add(kent, new THREE.CylinderGeometry(6, 6, 15, 16).translate(tx + sx * 75, 7.5, tz + sz * 70));
  lb.add(M.ground('lawn'), new THREE.PlaneGeometry(190, 180).rotateX(-Math.PI / 2).translate(tx, 0.05, tz));
  g.add(lb.finish());
  g.add(trees([...rowPoints(-1200, 150, -330, 150, 11), ...rowPoints(30, 150, 1200, 150, 11), ...rowPoints(-1200, -150, 1200, -150, 11)], { kind: 'broadleaf', scale: 1.3 }));
  g.add(londonCity({ rInner: 160, rOuter: 2400, seed: 171, groundKind: null, tallChance: 0.12, tallMax: 230, exclude: (x, z) => Math.abs(z) < 165 || (Math.abs(x) < 18) || (x > -330 && x < -130 && z > 150 && z < 350) }));
  return { group: g, ground: null, water: { size: 6000, y: -4, color: 0x41524e, distortion: 1.2 }, camera: { dist: 330, el: 8, az: 255, target: [0, 28, 0], max: 5000 }, focus: new THREE.Box3(new THREE.Vector3(-12, 0, -122), new THREE.Vector3(12, 65, 122)), shadowRadius: 300, fogDensity: 1 / 4500, personAt: [0, DECK + 0.5, -60] };
}
