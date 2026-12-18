// Kinderdijk, Alblasserwaard, South Holland (mills of 1738–1740). Nineteen drainage mills that lifted polder water
// into the raised storage canals (boezems) and on to the river Lek: eight round brick "Nederwaard" ground-sailers and
// eight thatched octagonal "Overwaard" ground-sailers lined up along two parallel canals, plus De Blokweer and two
// more near the canal mouths; ~28 m to the tip of the sails, 28–29 m sail span; tail poles and capstan wheels to
// turn the cap into the wind. The Wisboom and J.U. Smit pumping stations and the village dike on the Lek at the
// north-west end. Flat meadows cut by ditches. Some sails turn. Built in a local frame (u along the canals,
// heading east-south-east; v across) and rotated into place. North = +z, east = +x.
import * as THREE from 'three';
import { Builder, prism, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, scatter, city } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { rng } from '../lib/noise.js';

const ROT = 0.45;
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const CAN = [[-160, -112], [112, 160]];          // Nederwaard, Overwaard canals (v ranges)
const U0 = -150, U1 = 2700;

function sails(mats, cloth, seed) {
  const b = new Builder(); const r = rng(seed);
  for (let k = 0; k < 2; k++) b.add(mats.stock, new THREE.BoxGeometry(0.42, 28.6, 0.42).rotateZ(k * Math.PI / 2));
  b.add(mats.stock, new THREE.CylinderGeometry(0.55, 0.65, 1.4, 10).rotateX(Math.PI / 2).translate(0, 0, -0.5));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2; const parts = [];
    // lattice on the trailing side of each whip
    parts.push(new THREE.BoxGeometry(0.12, 12.2, 0.12).translate(2.35, 8.1, 0.15));
    parts.push(new THREE.BoxGeometry(0.1, 12.2, 0.1).translate(0.4, 8.1, 0.15));
    for (let i = 0; i <= 27; i++) parts.push(new THREE.BoxGeometry(2.5, 0.07, 0.07).translate(1.35, 2.0 + i * 0.452, 0.18));
    for (const p of parts) b.add(mats.lattice, p.rotateZ(a));
    b.add(mats.stockTip, new THREE.BoxGeometry(0.44, 3.4, 0.44).translate(0, 12.6, 0.0).rotateZ(a)); // painted tips
    if (cloth) {
      const reef = 0.45 + r() * 0.55;
      b.add(mats.cloth, new THREE.PlaneGeometry(2.0, 12 * reef).translate(1.4, 2.0 + 6 * reef, 0.24).rotateZ(a));
    }
  }
  const grp = b.finish({ group: new THREE.Group() });
  return grp;
}

function mill(b, mats, type, x, z, face, seed, L) {
  const r = rng(seed);
  const add = (mat, geo) => b.add(mat, geo.rotateY(face).translate(x, 0, z));
  const H = type === 'B' ? 9.5 : 15.6;   // cap seat height
  if (type === 'O') {        // octagonal thatched (Overwaard)
    add(mats.brick, new THREE.CylinderGeometry(5.3, 5.6, 1.2, 8).translate(0, 0.6, 0));
    add(mats.thatch, new THREE.CylinderGeometry(3.05, 5.05, H - 1.2, 8).translate(0, 1.2 + (H - 1.2) / 2, 0));
  } else if (type === 'R') { // round brick (Nederwaard)
    add(mats.brickR, lathe([[5.1, 0], [5.1, 0.9], [4.8, 1.1], [3.7, H - 0.3], [3.75, H]], 32));
    for (let i = 0; i < 3; i++) add(mats.white, new THREE.BoxGeometry(0.8, 1.0, 0.2).translate(0, 4 + i * 3.6, 4.65 - i * 0.37).rotateY(i * 0.9 + 0.4));
  } else {                   // De Blokweer: small thatched hollow-post
    add(mats.thatch, new THREE.CylinderGeometry(2.0, 3.4, H - 0.6, 8).translate(0, 0.6 + (H - 0.6) / 2, 0));
    add(mats.brick, new THREE.CylinderGeometry(3.5, 3.7, 0.6, 8).translate(0, 0.3, 0));
  }
  // doors and windows
  for (const s of [1, -1]) add(mats.green, new THREE.BoxGeometry(1.4, 2.2, 0.2).translate(0, 1.1 + (type === 'O' ? 0.6 : 0.4), s * (type === 'B' ? 3.4 : 5.0)));
  add(mats.window, new THREE.BoxGeometry(0.7, 0.8, 0.15).translate(1.6, H * 0.55, type === 'B' ? 2.6 : 3.9).rotateY(0.35));
  // cap ring and boat-shaped thatched cap
  const cr = type === 'B' ? 2.2 : 3.3;
  add(mats.wood, new THREE.CylinderGeometry(cr + 0.15, cr + 0.15, 0.45, 16).translate(0, H + 0.2, 0));
  add(mats.thatch, new THREE.SphereGeometry(cr, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1.32).translate(0, H + 0.4, 0));
  add(mats.white, new THREE.BoxGeometry(cr * 1.3, 1.6, 0.25).translate(0, H + 1.0, cr * 1.3));   // front gable board
  add(mats.wood, new THREE.BoxGeometry(0.5, 0.5, 2.2).rotateX(-0.17).translate(0, H + 1.3, cr * 1.2)); // windshaft
  // tail pole with braces down to the capstan wheel
  const s = type === 'B' ? 0.65 : 1;
  const P0 = new THREE.Vector3(0, H + 0.8, -cr * 1.25), P1 = new THREE.Vector3(0, 1.1, -15 * s);
  const beam = (A, B2, w) => { const d = B2.clone().sub(A); const m = new THREE.Matrix4().compose(A.clone().add(B2).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(w, d.length(), w)); add(mats.wood, new THREE.BoxGeometry(1, 1, 1).applyMatrix4(m)); };
  beam(P0, P1, 0.42);
  for (const sx of [-1, 1]) beam(new THREE.Vector3(sx * cr * 0.95, H + 0.6, -cr * 0.3), P0.clone().lerp(P1, 0.42), 0.26);
  add(mats.wood, new THREE.TorusGeometry(1.1, 0.09, 6, 14).translate(0, 1.5, -15 * s + 0.6));
  for (let i = 0; i < 4; i++) add(mats.wood, new THREE.BoxGeometry(0.08, 2.2, 0.08).rotateZ(i * Math.PI / 4).translate(0, 1.5, -15 * s + 0.6));
  // sails, mounted on the tilted windshaft
  const sg = sails(mats, r() < 0.4, seed + 1);
  const hub = new THREE.Vector3(0, H + 1.55, cr * 1.3 + 0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(new THREE.Vector3(x, 0, z));
  const holder = new THREE.Group(); holder.position.copy(hub); holder.rotation.order = 'YXZ'; holder.rotation.y = face; holder.rotation.x = -0.17;
  sg.rotation.z = r() * Math.PI; if (type === 'B') sg.scale.setScalar(0.62);
  holder.add(sg); L.add(holder);
  return sg;
}

function house(b, mats, x, z, w, d, h, ry, r) {
  const add = (mat, geo) => b.add(mat, geo.rotateY(ry).translate(x, 0, z));
  add(r() < 0.5 ? mats.brick : mats.brickR, new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0));
  const sh = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.4, 0), new THREE.Vector2(d / 2 + 0.4, 0), new THREE.Vector2(0, d * 0.75)]);
  add(r() < 0.6 ? mats.tileR : mats.tileG, new THREE.ExtrudeGeometry(sh, { depth: w + 0.6, bevelEnabled: false }).translate(0, 0, -(w + 0.6) / 2).rotateY(Math.PI / 2).translate(0, h, 0));
  for (const sx of [-1, 1]) add(mats.window, new THREE.BoxGeometry(1.1, 1.3, 0.15).translate(sx * w * 0.25, h * 0.5, d / 2 + 0.02));
  add(mats.white, new THREE.BoxGeometry(1.0, 2.1, 0.12).translate(0, 1.05, d / 2 + 0.03));
}

export async function build() {
  const g = new THREE.Group(); const L = new THREE.Group(); L.rotation.y = ROT; g.add(L);
  const b = new Builder(); const rnd = rng(3101);
  const win = M.plain(0x1e2428, { roughness: 0.3 }); win.emissive = new THREE.Color('#ffc977'); win.emissiveIntensity = 0; win.userData.night = 1.6;
  const mats = {
    thatch: floodlit(M.ground('dirt', { c0: '#4b4134', c1: '#5d503e', c2: '#3a3229' }), '#ffcf96', 0.12),
    brick: floodlit(M.brick({ color: '#7a3c2c', seed: 3102 }), '#ffc890', 0.15),
    brickR: floodlit(M.brick({ color: '#8a4b34', seed: 3103 }), '#ffc890', 0.18),
    wood: M.wood('#3e3127'), white: floodlit(M.paint('#ece8dd'), '#ffe2b8', 0.3), green: M.paint('#24483a'),
    stock: M.paint('#5a2a22'), stockTip: M.paint('#e8e4da'), lattice: floodlit(M.paint('#e4e0d4'), '#fff0d0', 0.25),
    cloth: (() => { const m = M.plain(0xe6dcc4, { roughness: 0.9 }); m.side = THREE.DoubleSide; return m; })(),
    tileR: M.roof('#8a3b26', { pitch: 0.4 }), tileG: M.roof('#3c3f44', { pitch: 0.4 }), window: win,
  };

  // ================= the mills =================
  const sailGroups = [];
  const face = -Math.PI / 2; // sails toward -u (into the westerly wind, facing the village)
  for (let i = 0; i < 8; i++) sailGroups.push(mill(b, mats, 'R', 140 + i * 178 + rnd() * 10, -176 - rnd() * 4, face, 3200 + i * 7, L));
  for (let i = 0; i < 8; i++) sailGroups.push(mill(b, mats, 'O', 230 + i * 176 + rnd() * 10, 176 + rnd() * 4, face, 3300 + i * 7, L));
  sailGroups.push(mill(b, mats, 'B', 70, -86, face, 3400, L));             // De Blokweer
  sailGroups.push(mill(b, mats, 'R', -40, -176, face, 3410, L));           // near the Nederwaard mouth
  sailGroups.push(mill(b, mats, 'O', 30, 176, face, 3420, L));             // near the Overwaard mouth
  const speeds = sailGroups.map((_, i) => (i % 3 === 0 ? 0.55 + (i % 5) * 0.05 : 0));

  // ================= village dike, pumping stations =================
  for (let v = -1000; v <= 1000; v += 20 + rnd() * 10) {
    if (Math.abs(v) > 95 && Math.abs(v) < 230) continue;
    house(b, mats, -172 + rnd() * 4, v, 8 + rnd() * 3, 7 + rnd() * 2, 4.5 + rnd() * 2, Math.PI / 2, rnd);
  }
  for (const [v, w, d, h, ch] of [[-136, 22, 14, 9, 28], [136, 28, 16, 11, 0]]) {
    b.add(mats.brick, prism(rect(-150, -150 + w, v - d / 2, v + d / 2), 0, h));
    b.add(mats.tileG, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2 - 0.5, 0), new THREE.Vector2(d / 2 + 0.5, 0), new THREE.Vector2(0, d * 0.4)]), { depth: w + 1, bevelEnabled: false }).translate(0, 0, -(w + 1) / 2).rotateY(Math.PI / 2).translate(-150 + w / 2, h, v));
    for (let k = 0; k < 4; k++) b.add(mats.window, new THREE.BoxGeometry(1.4, 3, 0.2).translate(-146 + k * (w - 8) / 3, h * 0.45, v + (v < 0 ? d / 2 : -d / 2)));
    if (ch) b.add(mats.brick, new THREE.CylinderGeometry(1.0, 1.6, ch, 12).translate(-150 + w - 4, ch / 2, v - 3));
  }
  // dike road along the Lek, path along the Nederwaard canal
  const road = M.ground('asphalt'), path = M.ground('paving', { c0: '#8a6a58', c1: '#9a7866', c2: '#735646' });
  b.add(road, prism(rect(-196, -184, -6000, 6000), 0, 2.2));
  b.add(path, prism(rect(-150, U1, -106, -100), 0, 0.5));
  b.add(path, prism(rect(-150, U1, 100, 106), 0, 0.5));
  // bridge over the canals' mouths
  for (const [v0, v1] of CAN) b.add(mats.wood, prism(rect(-160, -150, v0 - 2, v1 + 2), 1.4, 2.2));
  // barges on the Lek, a tour boat in the canal
  b.add(M.paint('#2a3a4a'), new THREE.BoxGeometry(90, 3, 11).translate(-330, 0.5, -400)); b.add(M.paint('#c9c3b6'), new THREE.BoxGeometry(10, 4, 9).translate(-372, 3.5, -400));
  b.add(M.paint('#e8e4da'), new THREE.BoxGeometry(18, 1.4, 4.5).translate(420, 0.0, -136));

  for (let i = 0; i < 26; i++) { const u = 300 + rnd() * 3600, v = (rnd() < 0.5 ? -1 : 1) * (300 + rnd() * 1300); const vv = Math.round(v / 110) * 110 + 50 * Math.sign(v); house(b, mats, u, vv, 12 + rnd() * 6, 9 + rnd() * 3, 4 + rnd() * 2, rnd() * 0.2, rnd); }
  // reeds along the canals
  const reed = M.plain(0x8c8f4a, { roughness: 0.95 });
  for (let i = 0; i < 2600; i++) {
    const c = CAN[i % 2], side = rnd() < 0.5 ? c[0] : c[1], u = U0 + 30 + rnd() * (U1 - U0 - 60);
    b.add(reed, new THREE.ConeGeometry(0.45 + rnd() * 0.3, 1.2 + rnd() * 1.0, 5).translate(u, 0.6, side + (side === c[0] ? -0.6 : 0.6) * rnd()), { uv: 'keep' });
  }

  // ================= land: meadows with ditches, canals and the Lek cut out =================
  const holes = [];
  for (const [v0, v1] of CAN) holes.push(rect(U0, U1, v0, v1));
  for (const v of [-50, 40]) holes.push(rect(20, U1 - 40, v, v + 2));
  for (const sgn of [-1, 1]) for (let v = 240; v < 1800; v += 110) holes.push(sgn > 0 ? rect(10, 4200, v, v + 2) : rect(10, 4200, -v - 2, -v));
  const shape = new THREE.Shape(rect(-184, 6000, -6000, 6000).map(([u, v]) => new THREE.Vector2(u, -v)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, -v))));
  const land = new THREE.ShapeGeometry(shape); land.rotateX(-Math.PI / 2);
  const far = new THREE.ShapeGeometry(new THREE.Shape(rect(-6000, -470, -6000, 6000).map(([u, v]) => new THREE.Vector2(u, -v)))); far.rotateX(-Math.PI / 2);
  const grass = M.ground('lawn'); grass.color.set(0xc6d8a0);
  for (const geo of [land, far]) {
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / 6; uv[2 * i + 1] = p.getZ(i) / 6; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    b.add(grass, geo, { uv: 'keep' });
  }
  const bank = M.ground('dirt', { c0: '#4f5a34', c1: '#5d6a3c', c2: '#44502e' });
  for (const [v0, v1] of CAN) b.add(bank, prism(rect(U0, U1, v0, v1).reverse(), -1.2, 0, 'none'));
  b.add(M.ground('sand'), prism(rect(-480, -470, -6000, 6000), -1.2, 0.3, 'top'));
  b.finish({ group: L });

  // trees: willows by the village and pumping stations, tree lines on the horizon
  const lp = (pts) => pts.map((p) => { const q = new THREE.Vector3(p.x ?? p[0], p.y ?? 0, p.z ?? p[1]); return q; });
  const villageTrees = scatter(260, { r0: 0, r1: 1100, seed: 3120, test: (u, v) => u < -150 && u > -200 && Math.abs(v) > 240 });
  L.add(trees(villageTrees, { kind: 'broadleaf', scale: 1.5, seed: 3121, color: 0x6f8a4a }));
  const rows = [];
  for (const v of [-2100, -1950, -680, 640, 1950, 2150]) for (let u = 0; u < 5200; u += 14 + rnd() * 10) rows.push(new THREE.Vector3(u, 0, v + rnd() * 20));
  for (const u of [4300, 4500]) for (let v = -2100; v < 2100; v += 14 + rnd() * 10) rows.push(new THREE.Vector3(u + rnd() * 20, 0, v));
  L.add(trees(rows, { kind: 'broadleaf', scale: 2.1, seed: 3122, color: 0x52703a }));
  L.add(trees(scatter(120, { r0: 0, r1: 2600, seed: 3123, test: (u, v) => u > 0 && Math.abs(v) > 260 && Math.abs(v) < 1700 && rnd() < 0.5 }), { kind: 'broadleaf', scale: 1.6, seed: 3124, color: 0x7a9450 }));
  void lp;
  // Alblasserdam / Nieuw-Lekkerland and Krimpen across the river: low brick suburbs on the horizon
  const walls = [['#8a4b34', 3130], ['#9c6a4f', 3131], ['#c9c0b0', 3132]].map(([w, s]) => M.windows({ wall: w, glass: '#262a2e', floorH: 3.0, bayW: 3.2, winW: 1.4, winH: 1.5, seed: s }));
  L.add(city({ rInner: 0, rOuter: 1600, center: [-1600, -1200], block: 50, street: 14, seed: 3133, hMin: 6, hMax: 14, tallChance: 0.02, tallMax: 40, density: 0.7, groundKind: null, styles: walls, exclude: (u) => u > -520 }));
  L.add(city({ rInner: 0, rOuter: 900, center: [400, 2900], block: 50, street: 14, seed: 3134, hMin: 6, hMax: 12, tallChance: 0.0, tallMax: 20, density: 0.6, groundKind: null, styles: walls }));

  const toWorld = (u, v) => new THREE.Vector3(u, 0, v).applyAxisAngle(new THREE.Vector3(0, 1, 0), ROT);
  const c0 = toWorld(700, 0);
  return {
    group: g, ground: null,
    water: { size: 16000, y: -0.45, color: 0x4a5e66, distortion: 0.5, wave: 0.4 },
    camera: { dist: 290, el: 1.3, az: 310, target: [toWorld(300, -170).x, 7, toWorld(300, -170).z], min: 12, max: 9000, fov: 30 },
    focus: new THREE.Box3(new THREE.Vector3(-80, 0, -280), new THREE.Vector3(420, 28, 120)),
    shadowRadius: 900, shadowCenter: c0, fogDensity: 1 / 9000, personAt: [toWorld(-60, -103).x, 0.5, toWorld(-60, -103).z],
    onFrame: (t, dt) => { for (let i = 0; i < sailGroups.length; i++) if (speeds[i]) sailGroups[i].rotation.z += dt * speeds[i]; },
  };
}
