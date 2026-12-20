// Atomium, Brussels (André & Jean Polak, A. Waterkeyn; Expo 58) — an iron crystal unit cell magnified 165 billion times:
// nine stainless-steel-clad spheres of 18 m diameter at the corners and centre of a body-centred cube standing on one
// corner, its body diagonal vertical. 102 m tall. Tubes 3.3 m across: 12 along the cube's edges (~29 m) and 8 from the
// centre to the corners; the vertical one holds the lift to the top sphere (restaurant). Three bipod pylons carry the
// lower spheres. Since the 2006 renovation the spheres are clad in triangular stainless panels with lights at night.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { trees, scatter } from '../lib/env.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe4e8, metalness: 0.95, roughness: 0.16, envMapIntensity: 1.25 });
  const tubeM = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.9, roughness: 0.28 });
  const lights = M.emissive(0xfff3d8, 4); lights.userData.dayGlow = 0; lights.color.set(0xb8bec4); lights.metalness = 0.6;
  const win = M.plain(0x1e2a33, { roughness: 0.2 });
  const E = 46.8, R = 9, cy = 52.5; // cube edge, sphere radius, centre sphere height
  // rotate the cube so its (1,1,1) diagonal points straight up
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6);
  const P = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) P.push(new THREE.Vector3(x, y, z).multiplyScalar(E / 2).applyQuaternion(q).applyQuaternion(spin).add(new THREE.Vector3(0, cy, 0)));
  const C = new THREE.Vector3(0, cy, 0);
  // spheres with a faceted panel pattern (icosphere) and rows of lights
  const sph = new THREE.IcosahedronGeometry(R, 5);
  const dot = new THREE.SphereGeometry(0.16, 6, 4); const dm = [];
  const centres = [...P, C];
  for (const c of centres) {
    b.add(steel, sph.clone().translate(c.x, c.y, c.z), { uv: 'keep' });
    for (let i = 0; i < 9; i++) for (let k = 0; k < 18; k++) { const th = (i + 0.5) / 9 * Math.PI, ph = k / 18 * Math.PI * 2 + i * 0.17; dm.push(new THREE.Matrix4().makeTranslation(c.x + Math.sin(th) * Math.cos(ph) * (R + 0.05), c.y + Math.cos(th) * (R + 0.05), c.z + Math.sin(th) * Math.sin(ph) * (R + 0.05))); }
  }
  b.inst(lights, dot, dm, { cast: false });
  // window bands: the top sphere (restaurant & panorama) and the centre sphere
  const top = P.reduce((a, p) => (p.y > a.y ? p : a));
  for (const c of [top, C]) b.add(win, new THREE.CylinderGeometry(R + 0.06, R + 0.06, 1.6, 48, 1, true).translate(c.x, c.y + 1.5, c.z));
  // tubes: 12 edges + 8 diagonals
  const tube = (a, c, r = 1.65) => { const d = new THREE.Vector3().subVectors(c, a); const L = d.length(); const geo = new THREE.CylinderGeometry(r, r, L, 20, 1, true); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const mid = new THREE.Vector3().addVectors(a, c).multiplyScalar(0.5); geo.translate(mid.x, mid.y, mid.z); b.add(tubeM, geo, { uv: 'keep' }); };
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (Math.abs(P[i].distanceTo(P[j]) - E) < 0.5) tube(P[i], P[j]);
  for (const p of P) tube(C, p);
  // lift shaft from the ground to the bottom sphere, entrance pavilion
  const bot = P.reduce((a, p) => (p.y < a.y ? p : a));
  b.add(tubeM, new THREE.CylinderGeometry(2.0, 2.4, bot.y, 24).translate(bot.x, bot.y / 2, bot.z));
  b.add(M.glass(0x3e5664, { roughness: 0.1 }), new THREE.CylinderGeometry(7.5, 7.5, 4.2, 40).translate(bot.x, 2.1, bot.z));
  b.add(M.concrete('#d9d6cf'), new THREE.CylinderGeometry(8.2, 8.2, 0.6, 40).translate(bot.x, 4.5, bot.z));
  // three bipods carrying the three lower ring spheres
  const ring = P.filter((p) => p !== bot && p.y < cy);
  for (const p of ring) {
    const dir = new THREE.Vector3(p.x, 0, p.z).normalize(); const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (const s of [-1, 1]) { const foot = new THREE.Vector3(p.x, 0, p.z).add(dir.clone().multiplyScalar(6)).add(side.clone().multiplyScalar(s * 7)); const geo = beam(foot, new THREE.Vector3(p.x, p.y - R + 0.8, p.z), 1.1); b.add(tubeM, geo); }
  }
  // Heysel esplanade
  b.add(M.ground('paving', { c0: '#a7a49c', c1: '#b8b5ae', c2: '#908d86' }), new THREE.CylinderGeometry(70, 70, 0.3, 64).translate(0, 0.05, 0), { scale: 0.4 });
  b.finish({ group: g });
  g.add(trees(scatter(140, { r0: 85, r1: 380, seed: 12, test: (x, z) => Math.abs(z) > 30 || x < 0 }), { kind: 'broadleaf', scale: 1.5 }));
  return {
    group: g, ground: { kind: 'lawn' },
    camera: { dist: 210, el: 12, az: 40, target: [0, 46, 0], max: 3000, portrait: { dist: 250, el: 12, az: 40, target: [0, 50, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-45, 0, -45), new THREE.Vector3(45, 102, 45)), shadowRadius: 200, fogDensity: 1 / 4000, personAt: [14, 0.2, 12],
  };
}
function beam(a, c, r) { const d = new THREE.Vector3().subVectors(c, a); const L = d.length(); const geo = new THREE.CylinderGeometry(r * 0.8, r, L, 12); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = new THREE.Vector3().addVectors(a, c).multiplyScalar(0.5); geo.translate(m.x, m.y, m.z); return geo; }
