// Louvre Pyramid (I. M. Pei, 1989): 21.6 m high on a 35.4 m square base; steel-and-cable frame holding 673 glass
// panes (603 rhombi + 70 triangles) in a diagonal grid; three 5 m pyramidions and seven triangular basins in the
// Cour Napoléon, framed by the Richelieu (north), Denon (south) and Sully (east) wings with their pavilions.
import * as THREE from 'three';
import { Builder, beamMatrix, unitBox, prism, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, rowPoints } from '../lib/env.js';
import { parisCity, mansard, pavilionDome } from '../lib/paris.js';
import { floodlit } from '../lib/lattice.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function pyramid(b, glassM, steelM, base, h, n, x = 0, z = 0) {
  const s = base / 2, T = V(x, h, z);
  const C = [V(x - s, 0, z + s), V(x + s, 0, z + s), V(x + s, 0, z - s), V(x - s, 0, z - s)];
  const pos = [];
  for (let i = 0; i < 4; i++) { const A = C[i], B = C[(i + 1) % 4]; pos.push(A.x, A.y, A.z, B.x, B.y, B.z, T.x, T.y, T.z); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  b.add(glassM, geo, { uv: 'keep' });
  const ms = []; const w = base > 20 ? 0.16 : 0.08;
  for (let f = 0; f < 4; f++) {
    const A = C[f], B = C[(f + 1) % 4]; const AT = T.clone().sub(A), BT = T.clone().sub(B), AB = B.clone().sub(A);
    // slight offset outward so the frame sits on the glass
    const nrm = AB.clone().cross(AT).normalize().multiplyScalar(-0.06);
    for (let i = 1; i < n; i++) {
      const P = A.clone().addScaledVector(AB, i / n);
      ms.push(beamMatrix(P.clone().add(nrm), P.clone().addScaledVector(AT, 1 - i / n).add(nrm), w, w));
      ms.push(beamMatrix(P.clone().add(nrm), P.clone().addScaledVector(BT, i / n).add(nrm), w, w));
    }
    ms.push(beamMatrix(A, T, w * 2.5, w * 2.5), beamMatrix(A, B, w * 2.5, w * 2.5));
  }
  b.inst(steelM, unitBox(), ms);
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const glassM = M.glass(0x9fb3bd, { opacity: 0.38, env: 1.4, side: THREE.DoubleSide, roughness: 0.04 });
  glassM.depthWrite = false; glassM.emissive = new THREE.Color(0xffd9a0); glassM.emissiveIntensity = 0; glassM.userData.night = 0.9;
  const steel = M.metal('#4e555c', { roughness: 0.4 });
  const granite = M.stone({ color: '#c9c3b8', bw: 1.2, bh: 1.2, cols: 4, mortar: 0.01, weather: 0.08, seed: 81 });
  pyramid(b, glassM, steel, 35.4, 21.6, 18);
  for (const [x, z] of [[0, -32], [0, 32], [32, 0]]) pyramid(b, glassM, steel, 8, 5, 5, x, z);
  // seven triangular basins with fountains + plaza
  const water = M.plain('#2c3f47', { roughness: 0.06, metalness: 0.35 });
  const tri = (p) => { const s = new THREE.Shape(); s.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) s.lineTo(q[0], q[1]); return s; };
  const basins = [
    [[-17.7, -17.7], [-17.7, -48], [-48, -17.7]], [[-17.7, 17.7], [-17.7, 48], [-48, 17.7]],
    [[-17.7, -17.7], [-48, -17.7], [-48, 0]].map(([a, c]) => [a, c]),
    [[-17.7, 17.7], [-48, 17.7], [-48, 0]],
    [[17.7, -17.7], [17.7, -48], [48, -17.7]], [[17.7, 17.7], [17.7, 48], [48, 17.7]],
    [[-6, -17.7], [-17.7, -17.7], [-17.7, -40]],
  ];
  for (const p of basins.slice(0, 6)) {
    const sh = tri(p); const rim = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }); rim.rotateX(Math.PI / 2); rim.translate(0, 0.5, 0); b.add(granite, rim);
    const w = new THREE.ShapeGeometry(tri(p.map(([a, c]) => [a, -c]))); w.rotateX(-Math.PI / 2); w.translate(0, 0.52, 0); b.add(water, w);
  }
  // jets in the basins
  const jet = M.plain('#e8f1f4', { roughness: 0.2 }); jet.transparent = true; jet.opacity = 0.55;
  for (const [x, z] of [[-27, -27], [-27, 27], [27, -27], [27, 27], [-38, -8], [-38, 8]]) b.add(jet, new THREE.ConeGeometry(0.35, 3, 8).translate(x, 2, z));
  // equestrian statue of Louis XIV (lead copy of Bernini), west of the pyramid
  b.box(granite, 3, 2.6, 6, -78, 0, 0); b.add(M.metal('#5e5e58'), new THREE.CapsuleGeometry(0.9, 2.8, 4, 8).rotateZ(Math.PI / 2).translate(-78, 4.2, 0));
  b.add(M.metal('#5e5e58'), new THREE.CapsuleGeometry(0.4, 1.4, 4, 8).translate(-78, 6, 0));
  b.add(M.ground('paving', {}), new THREE.PlaneGeometry(300, 140).rotateX(-Math.PI / 2).translate(-40, 0.03, 0));
  b.finish({ group: g });

  // ---- palace wings around the Cour Napoléon ----
  const pb = new Builder();
  const facade = floodlit(M.windows({ wall: '#dccfb3', glass: '#2b3036', frame: '#ece4d2', floorH: 7.2, bayW: 5.2, winW: 2.2, winH: 4.4, sill: 1.6, lit: 0.4, seed: 82 }), 0xffe0b0, 0.35);
  const stoneP = floodlit(M.stone({ color: '#d6c9ad', bw: 1.3, bh: 0.55, weather: 0.12, seed: 83 }), 0xffe0b0, 0.4);
  const slate = M.roof('#41474e');
  const gold = M.gold('#c89c40');
  const wing = (x0, x1, z0, z1, h = 20) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    pb.box(facade, w, h, d, cx, 0, cz); pb.box(stoneP, w + 0.8, 1.4, d + 0.8, cx, h, cz);
    pb.add(slate, mansard(w, d, h + 1.4, 8.5, { inset1: 2, inset2: Math.min(w, d) / 2 - 0.6 }).translate(cx, 0, cz), { uv: 'keep' });
    // dormers along the long sides
    const long = w > d; const L = long ? w : d; const nD = Math.floor(L / 5.2);
    for (let i = 0; i < nD; i++) { const t = -L / 2 + (i + 0.5) * L / nD; for (const s of [-1, 1]) { const px = long ? cx + t : cx + s * (w / 2 - 1.2), pz = long ? cz + s * (d / 2 - 1.2) : cz + t; pb.box(stoneP, long ? 1.8 : 1.4, 2.6, long ? 1.4 : 1.8, px, h + 2.2, pz); } }
  };
  const pavilion = (cx, cz, w, d, h = 24, dome = 14) => {
    pb.box(facade, w, h, d, cx, 0, cz); pb.box(stoneP, w + 1.2, 1.8, d + 1.2, cx, h, cz);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pb.box(stoneP, 1.6, h, 1.6, cx + sx * (w / 2 + 0.2), 0, cz + sz * (d / 2 + 0.2)); // coupled columns at corners
    pb.add(slate, pavilionDome(w - 1, d - 1, h + 1.8, dome).translate(cx, 0, cz), { uv: 'keep' });
    pb.add(gold, new THREE.CylinderGeometry(0.3, 0.6, 2.5, 8).translate(cx, h + 1.8 + dome + 1.2, cz));
  };
  // Sully wing (east) with Pavillon de l'Horloge at its centre
  wing(72, 98, -118, 118); pavilion(85, 0, 30, 30, 26, 12);
  // Richelieu (north) and Denon (south) wings, each with a central pavilion facing the court
  wing(-150, 72, -118, -92); wing(-150, 72, 92, 118);
  pavilion(-10, -105, 30, 32, 24, 10); pavilion(-10, 105, 30, 32, 24, 10);
  for (const x of [-70, 45]) { pavilion(x, -105, 22, 30, 23, 8); pavilion(x, 105, 22, 30, 23, 8); }
  // western ends (Pavillons de Rohan & des Lesdiguières) and the Grande Galerie running west along the Seine
  pavilion(-160, -105, 22, 30, 23, 11); pavilion(-160, 105, 22, 30, 23, 11);
  wing(-700, -171, 96, 120, 18);
  // Arc de Triomphe du Carrousel (19 m) at the west of the court
  const marbleR = M.marble('#e3c9c4'); const ac = pb;
  ac.box(stoneP, 19.5, 11.5, 6.7, -235, 0, 0); ac.box(stoneP, 20.5, 2.6, 7.5, -235, 11.5, 0);
  for (const s of [-1, 1]) for (const k of [-1, 1]) ac.add(marbleR, new THREE.CylinderGeometry(0.42, 0.42, 10, 14).translate(-235 + s * 3.6 * (k > 0 ? 2.1 : 1), 5.2, s * 3.6));
  ac.add(M.metal('#5a5248'), new THREE.BoxGeometry(5, 3.2, 2).translate(-235, 15.6, 0));
  pb.finish({ group: g });

  // Tuileries alleys to the west, the Seine (south) and the city
  const lb = new Builder(); const quay = M.stone({ color: '#b9ae99', bw: 1.2, bh: 0.5, seed: 84 }); const pave = M.ground('paving');
  const land = (x0, x1, z0, z1, mat = pave) => { lb.box(quay, x1 - x0, 5, z1 - z0, (x0 + x1) / 2, -5, (z0 + z1) / 2); lb.add(mat, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2)); };
  land(-3000, 3000, -3000, 150); land(-3000, 3000, 290, 3000);
  lb.add(M.ground('gravel'), new THREE.PlaneGeometry(600, 300).rotateX(-Math.PI / 2).translate(-560, 0.04, -40));
  g.add(lb.finish());
  g.add(trees([...rowPoints(-860, -160, -270, -160, 10), ...rowPoints(-860, 70, -270, 70, 10), ...rowPoints(-860, -40, -300, -40, 14).map(([x, y, z]) => [x, y, z - 25]), ...rowPoints(-860, -40, -300, -40, 14).map(([x, y, z]) => [x, y, z + 25]), ...rowPoints(-1500, 158, 1500, 158, 11)], { kind: 'broadleaf', scale: 1.3 }));
  g.add(parisCity({ rInner: 120, rOuter: 2300, seed: 151, groundKind: null, exclude: (x, z) => (z > 140 && z < 300) || (x > -880 && x < 110 && z > -135 && z < 140) }));
  return { group: g, ground: null, water: { size: 6000, y: -3.6, color: 0x3a4d48, distortion: 0.8 }, camera: { dist: 105, el: 9, az: 250, target: [0, 9, 0], max: 3500 }, focus: new THREE.Box3(new THREE.Vector3(-18, 0, -18), new THREE.Vector3(18, 21.6, 18)), shadowRadius: 170, fogDensity: 1 / 3500, personAt: [-22, 0, 0] };
}
