// Tokyo Skytree (2012): 634 m. Plan morphs from an equilateral triangle (side 68 m) at the base to a circle by ~320 m;
// steel tube diagrid around a concrete core (shinbashira); Tembo Deck 340–350 m, Tembo Galleria 445–450 m; gain tower to 634 m.
import * as THREE from 'three';
import { Builder, lathe, loft, regPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { diagrid, floodlit } from '../lib/lattice.js';
import { city, trees, scatter } from '../lib/env.js';

const N = 36;
// radius of the circle the section tends to; triangle circumradius at base 39.26 m
function R(y) {
  if (y <= 350) return 19.5 + 19.76 * Math.pow(1 - y / 350, 1.25);
  if (y <= 445) return 19.5 - (y - 350) * 0.03;
  if (y <= 497) return 16.6 - (y - 445) * 0.13;
  return Math.max(1.2, 9.8 - (y - 497) * 0.06);
}
// point on a triangle (circumradius r) at angle a, blended toward a circle by t
function section(y) {
  const r = R(y); const t = Math.min(1, Math.max(0, y / 320)); const s = t * t * (3 - 2 * t);
  return Array.from({ length: N }, (_, i) => {
    const a = i / N * Math.PI * 2 + Math.PI / 2;
    // polar triangle: r_tri(a) = r*cos(60°)/cos(((a mod 120°) - 60°))
    const m = ((a - Math.PI / 2) % (Math.PI * 2 / 3) + Math.PI * 2 / 3) % (Math.PI * 2 / 3);
    const rt = r * 0.5 / Math.cos(m - Math.PI / 3);
    const rr = rt * (1 - s) + r * s;
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  });
}

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const steel = floodlit(M.paint('#e8edf1', { roughness: 0.45 }), 0x8fd3ff, 1.1); // "Iki" pale blue light at night
  const core = M.concrete('#9fa4a8');
  const glass = M.curtain({ glass: '#40525e', spandrel: '#cfd6db', frame: '#e4e8ea', floorH: 5, panelW: 2.2, spandrelFrac: 0.22, lit: 0.8, warm: false, seed: 4 });
  const levels = []; for (let y = 0; y < 497; y += y < 120 ? 10 : 12) levels.push(y); levels.push(497);
  diagrid(b, { levels, ringAt: section, mat: steel, w: 1.0, verticalW: 0, every: 1, horizEvery: 2 });
  // three big corner legs (the triangle's vertices) up to where the section rounds out
  const legLv = levels.filter(y => y <= 330);
  for (const i of [0, 12, 24]) {
    const pts = legLv.map(y => { const p = section(y)[i]; return new THREE.Vector3(p[0], y, p[1]); });
    b.add(steel, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 2.2, 10));
  }
  // core
  b.add(core, lathe([[8, 0], [8, 375], [7, 497], [4.5, 500]], 24), { uv: 'keep' });
  // Tembo Deck (3 floors, 340–355 m), circular with full-height glass
  const deck = (y0, y1, r) => {
    b.add(glass, lathe([[r, y0], [r + 2.6, y0 + (y1 - y0) * 0.5], [r, y1]], 72), { uv: 'keep' });
    b.add(steel, lathe([[0.1, y0 - 1], [r + 0.6, y0 - 1], [r + 0.6, y0]], 72), { uv: 'keep' });
    b.add(steel, lathe([[r + 0.4, y1], [r + 0.4, y1 + 1.4], [0.1, y1 + 1.4]], 72), { uv: 'keep' });
  };
  deck(336, 352, R(344) + 5.5);
  // Tembo Galleria: inclined glass tube spiralling 445 → 450 m
  const gal = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; const r = R(447) + 4.2; gal.push(new THREE.Vector3(Math.cos(a) * r, 444.5 + 5 * i / 96, Math.sin(a) * r)); }
  b.add(glass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gal), 160, 2.4, 12, false), { uv: 'box' });
  b.add(steel, lathe([[0.1, 441], [R(447) + 2, 441], [R(447) + 2, 442.2], [0.1, 442.2]], 48), { uv: 'keep' });
  // gain tower: lattice to 625, mast to 634
  const lv2 = []; for (let y = 497; y <= 625; y += 8) lv2.push(y);
  diagrid(b, { levels: lv2, ringAt: (y) => regPoly(12, R(y)), mat: steel, w: 0.5, verticalW: 0.8, horizEvery: 1 });
  b.add(steel, lathe([[2.2, 497], [1.6, 590], [0.6, 625], [0.25, 634]], 16), { uv: 'keep' });
  const red = M.emissive(0xff2a1a, 4); red.userData.dayGlow = 0.6;
  b.add(red, new THREE.SphereGeometry(0.7, 8, 6).translate(0, 634.3, 0));
  // Tokyo Solamachi (base complex) stretching east–west
  const sol = M.curtain({ glass: '#5b6d78', spandrel: '#9aa3a8', frame: '#d0d3d4', floorH: 5, panelW: 3, seed: 6 });
  b.box(sol, 420, 32, 60, 140, 0, 30); b.box(sol, 140, 52, 70, -150, 0, 20); b.box(M.concrete('#b7b4ae'), 422, 1, 62, 140, 32, 30);
  b.finish({ group: g });
  g.add(trees(scatter(80, { r0: 60, r1: 400, seed: 14, test: (x, z) => z < -40 }), { kind: 'broadleaf', scale: 1.1 }));
  g.add(city({ rInner: 160, rOuter: 2600, block: 55, street: 16, seed: 61, hMin: 9, hMax: 40, tallChance: 0.05, tallMax: 140, exclude: (x, z) => (x > -240 && x < 380 && z > -10 && z < 90) }));
  return { group: g, ground: { kind: 'lawn' }, water: { size: 3000, y: -0.6, x: 0, z: 1300, color: 0x2c4550, distortion: 1 }, camera: { dist: 1150, el: 9, az: 200, target: [0, 300, 0], max: 9000 }, focus: new THREE.Box3(new THREE.Vector3(-40, 0, -40), new THREE.Vector3(40, 634, 40)), shadowRadius: 600, personAt: [0, 32.2, 40] };
}
