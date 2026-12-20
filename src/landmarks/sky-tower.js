// Sky Tower, Auckland (Gordon Moller / Craig Craig Moller, 1997) — 328 m, the tallest free-standing structure in the
// Southern Hemisphere when built. A 12 m reinforced-concrete shaft on eight splayed legs; the pod holds the Sky Lounge,
// main observation level (186 m, glass floors), the revolving Orbit restaurant (190 m) and the Sky Deck (220 m); a steel
// mast with antennas rises to 328 m. SkyCity casino and hotel at its foot in the CBD.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const conc = floodlit(M.concrete('#cfccc6'), 0xcfe0ff, 0.6);
  const white = floodlit(M.paint('#e9ecef'), 0xcfe0ff, 0.6);
  const glassM = M.glass(0x2c4a5c, { roughness: 0.06, metalness: 0.3 });
  const steel = floodlit(M.metal('#b9bfc5'), 0xd8e6ff, 0.5);
  const red = M.emissive(0xff2a1a, 3); red.userData.dayGlow = 0.4;
  // shaft: 12 m diameter, slight taper, to the pod
  b.add(conc, new THREE.CylinderGeometry(5.6, 6.1, 182, 40).translate(0, 91, 0));
  // eight splayed legs at the base, linked to the shaft up to ~56 m
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a);
    const leg = new THREE.Shape(); leg.moveTo(5.5, 0); leg.lineTo(15.5, 0); leg.quadraticCurveTo(9, 18, 6, 56); leg.lineTo(5.5, 56);
    const geo = new THREE.ExtrudeGeometry(leg, { depth: 1.8, bevelEnabled: false }); geo.translate(0, 0, -0.9); geo.rotateY(-a); b.add(conc, geo);
  }
  // lift windows (glass-fronted lifts climb the shaft)
  b.add(glassM, new THREE.BoxGeometry(2.6, 120, 0.6).translate(0, 120, 5.9));
  // ---------- the pod (178–204 m) ----------
  const pod = lathe([[6.0, 176], [9.5, 178.5], [14.5, 182.5], [16.6, 185.5], [16.6, 197.5], [15.2, 200.5], [11.5, 203], [7.5, 204.5], [6.4, 206]], 64);
  b.add(white, pod);
  // glazing bands: Sky Lounge 182, main observation 186, Orbit restaurant 190
  for (const [y, hh, r] of [[186.3, 2.6, 16.65], [190.3, 2.8, 16.65], [194.3, 2.4, 16.65]]) b.add(glassM, new THREE.CylinderGeometry(r, r, hh, 64, 1, true).translate(0, y, 0));
  b.add(glassM, new THREE.CylinderGeometry(12.4, 15.0, 3, 48, 1, true).translate(0, 181, 0)); // slanted lower glazing
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; b.add(white, new THREE.BoxGeometry(0.5, 10.5, 0.5).translate(Math.cos(a) * 16.7, 190.8, Math.sin(a) * 16.7)); }
  // upper shaft to the Sky Deck (220 m)
  b.add(conc, new THREE.CylinderGeometry(4.4, 5.4, 16, 32).translate(0, 212, 0));
  b.add(white, lathe([[4.8, 217], [8.4, 218.6], [8.6, 223.6], [6.2, 225.4], [3.4, 226.2]], 48));
  b.add(glassM, new THREE.CylinderGeometry(8.65, 8.65, 3.6, 48, 1, true).translate(0, 221, 0));
  // ---------- steel mast to 328 m ----------
  b.add(steel, new THREE.CylinderGeometry(2.4, 3.2, 34, 24).translate(0, 243, 0));
  b.add(steel, new THREE.CylinderGeometry(1.7, 2.3, 30, 16).translate(0, 275, 0));
  b.add(steel, new THREE.CylinderGeometry(1.0, 1.6, 22, 12).translate(0, 301, 0));
  b.add(steel, new THREE.CylinderGeometry(0.35, 0.8, 16, 8).translate(0, 320, 0));
  for (const y of [232, 258, 288, 310]) b.add(steel, new THREE.CylinderGeometry(3.6 - (y - 232) / 40, 3.6 - (y - 232) / 40, 1.4, 16).translate(0, y, 0)); // antenna platforms
  for (const y of [208, 262, 300, 327]) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const r = y > 310 ? 0.6 : y > 290 ? 1.3 : y > 250 ? 2.1 : 5.1; b.add(red, new THREE.SphereGeometry(0.35, 8, 6).translate(Math.cos(a) * r, y, Math.sin(a) * r)); }
  // ---------- SkyCity podium at the base ----------
  const pod2 = M.curtain({ glass: '#4f6a78', spandrel: '#3a4650', frame: '#c4c8cc', floorH: 4, panelW: 1.8, seed: 9 });
  b.box(pod2, 70, 18, 46, 30, 0, -40); b.box(M.windows({ wall: '#b8b3a8', glass: '#2a3540', floorH: 3.3, bayW: 3, winW: 2, winH: 1.8, seed: 7 }), 34, 62, 22, -36, 0, -34);
  b.box(white, 40, 1, 40, 0, 18, 0); b.box(M.concrete('#bdb8ae'), 40, 18, 40, 0, 0, 0);
  b.finish({ group: g });
  return {
    group: g, ground: { kind: 'asphalt', tint: 0xbbbbbb },
    camera: { dist: 520, el: 10, az: 150, target: [0, 150, 0], max: 6000, portrait: { dist: 640, el: 10, az: 150, target: [0, 165, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-17, 0, -17), new THREE.Vector3(17, 328, 17)), shadowRadius: 420, fogDensity: 1 / 7000, personAt: [24, 18.6, 10],
  };
}
