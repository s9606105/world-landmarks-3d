// Table Mountain, Cape Town — flat-topped sandstone massif; Maclear's Beacon 1,086 m, the level plateau ~3 km long,
// sheer north face above the City Bowl, flanked by Devil's Peak (1,000 m, east) and Lion's Head (669 m) / Signal Hill
// (west). Terrain from the open Terrarium DEM baked at build time. Aerial cableway (1929, Rotair cabins since 1997) from the
// lower station (363 m) to the upper station (1,067 m). Cape Town's City Bowl and Table Bay to the north.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { radialTerrain, city } from '../lib/env.js';
import { loadDEM } from '../lib/dem.js';
import { fbm2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group();
  const dem = await loadDEM('table-mountain');
  // fallback massif if the DEM is missing: a 3 km mesa at 1,060 m with cliffs, sloping to the sea in the north
  const mesa = (x, z) => { const d = Math.max(Math.abs(x - 300) / 1600, Math.abs(z + 200) / 650); return Math.max(0, 1060 - Math.max(0, d - 1) * 2600) + fbm2(x / 700, z / 700, 3) * 30; };
  const hr = dem ? (x, z) => Math.max(-6, dem.height(x, z)) + fbm2(x / 300, z / 300, 3) * 3 : mesa;
  const ter = radialTerrain({ rMax: 30000, rings: 330, segs: 480, power: 2.2, heightFn: hr, layers: { low: 'grass', mid: 'rock', rockSlope: 0.32, lowScale: 3, midScale: 1.5 } });
  ter.material.color.set(0xc9c09a); g.add(ter);
  // the City Bowl and the CBD foreshore between the mountain and Table Bay
  const lowland = (x, z) => { const y = hr(x, z); return y < 3 || y > 230; };
  g.add(city({ center: [1300, 4100], rInner: 0, rOuter: 1900, block: 64, street: 18, seed: 27, hMin: 7, hMax: 34, tallChance: 0.05, tallMax: 140, density: 0.8, exclude: lowland, heightAt: hr }));
  g.add(city({ center: [-1500, 2300], rInner: 0, rOuter: 900, block: 50, street: 14, seed: 28, hMin: 6, hMax: 16, tallChance: 0.0, density: 0.7, exclude: lowland, heightAt: hr })); // Tamboerskloof / Gardens
  // aerial cableway
  const b = new Builder(); const conc = M.concrete('#b7b1a6'); const steel = M.metal('#9aa0a6');
  const lo = [-620, 0, 1580], up = [-670, 0, 580]; lo[1] = hr(lo[0], lo[2]); up[1] = hr(up[0], up[2]);
  b.box(conc, 26, 12, 18, lo[0], lo[1] - 2, lo[2]); b.box(M.roof('#7a3b2e'), 28, 1.2, 20, lo[0], lo[1] + 10, lo[2]);
  b.box(conc, 30, 14, 20, up[0], up[1] - 4, up[2]); b.box(conc, 34, 1.2, 24, up[0], up[1] + 10, up[2]);
  b.box(M.concrete('#cfc9bc'), 60, 8, 22, up[0] + 70, hr(up[0] + 70, up[2] - 30) - 3, up[2] - 30); // café & visitor centre
  for (const dx of [-3, 3]) {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const x = lo[0] + (up[0] - lo[0]) * t + dx, z = lo[2] + (up[2] - lo[2]) * t; const y = lo[1] + 8 + (up[1] + 6 - lo[1] - 8) * t - Math.sin(t * Math.PI) * 55; pts.push(new THREE.Vector3(x, y, z)); }
    b.add(steel, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.6, 5));
  }
  // one Rotair cabin (round, 65 passengers) about a third of the way up, and one near the top
  for (const t of [0.34, 0.82]) {
    const x = lo[0] + (up[0] - lo[0]) * t, z = lo[2] + (up[2] - lo[2]) * t; const y = lo[1] + 8 + (up[1] + 6 - lo[1] - 8) * t - Math.sin(t * Math.PI) * 55;
    b.add(M.paint('#d43c2e'), lathe([[0.01, y - 8], [3.6, y - 7.8], [4.0, y - 6.4], [4.0, y - 4.2], [3.4, y - 3.6], [1.2, y - 3.3], [0.4, y - 1.2], [0.4, y + 0.6]], 24).translate(x, 0, z));
    b.add(M.glass(0x30495a), new THREE.CylinderGeometry(3.95, 3.95, 1.6, 24, 1, true).translate(x, y - 5.4, z));
  }
  b.finish({ group: g });
  return {
    group: g, ground: null,
    water: { size: 120000, x: 0, z: 0, y: 0.5, color: 0x1e4a62, distortion: 2, wave: 4 },
    camera: { dist: 8600, el: 5, az: 12, target: [200, 620, 200], min: 600, max: 40000, fov: 34, portrait: { dist: 9800, el: 6, az: 12, target: [200, 700, 200] } },
    focus: new THREE.Box3(new THREE.Vector3(-2500, 0, -1500), new THREE.Vector3(3000, 1086, 1500)), shadowRadius: 14000, fogDensity: 1 / 52000, personAt: [up[0] + 40, up[1] + 0.2, up[2] - 20],
  };
}
