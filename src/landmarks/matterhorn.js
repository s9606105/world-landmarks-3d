// Matterhorn / Monte Cervino — 4,478 m pyramidal peak on the Swiss–Italian border, four faces (N, E, S, W) separated by the
// Hörnli (NE), Zmutt (NW), Lion (SW) and Furggen (SE) ridges; ~1,000 m of nearly vertical rock on each face above
// glaciers. Terrain from the open Terrarium DEM (baked at build time), sharpened at the summit where the ~30 m DEM rounds
// off the last ~120 m. Hörnli hut (3,260 m) on the NE ridge; Zermatt village 7 km north-east at ~1,600 m.
import * as THREE from 'three';
import { Builder } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { radialTerrain, city, trees, scatter } from '../lib/env.js';
import { loadDEM } from '../lib/dem.js';
import { fbm2, ridged2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group();
  const dem = await loadDEM('matterhorn');
  const H = 4478;
  // fallback: four-faced pyramid with ridges, glaciers at its foot
  const pyr = (x, z) => { const a = Math.atan2(z, x); const d = Math.hypot(x, z); const face = 1 + 0.18 * Math.abs(Math.cos(2 * (a - Math.PI / 4))); return Math.max(1800, H - d * 1.15 * face) + fbm2(x / 900, z / 900, 4) * 160; };
  const sharpen = (x, z) => { const d = Math.hypot(x, z); return d < 420 ? (H - 4354) * Math.pow(1 - d / 420, 1.6) : 0; };
  const hr = dem ? (x, z) => dem.height(x, z) + sharpen(x, z) + ridged2(x / 160, z / 160, 3) * 6 * Math.min(1, Math.hypot(x, z) / 600) : pyr;
  const ter = radialTerrain({ rMax: 40000, rings: 380, segs: 560, power: 2.3, heightFn: hr, layers: { low: 'grass', mid: 'rock', high: 'snow', snowLine: 3050, snowBlend: 260, rockSlope: 0.3, snowSlope: 0.22, rockLine: 2700, lowScale: 4, midScale: 1.2 } });
  ter.material.color.set(0xd8d4c8); g.add(ter);
  // Zermatt: chalets on the valley floor
  const zc = [7000, 4900]; const zy = hr(zc[0], zc[1]);
  g.add(city({ center: zc, rInner: 0, rOuter: 700, block: 34, street: 10, seed: 41, hMin: 7, hMax: 15, tallChance: 0, density: 0.55, heightAt: hr, exclude: (x, z) => Math.abs(hr(x, z) - zy) > 120,
    styles: [M.windows({ wall: '#8a6a4a', glass: '#2a2420', floorH: 2.9, bayW: 2.6, winW: 1.2, winH: 1.3, seed: 2 }), M.windows({ wall: '#efe9dd', glass: '#2a2420', floorH: 3, bayW: 2.8, winW: 1.2, winH: 1.4, seed: 3 }), M.windows({ wall: '#7a5a3c', glass: '#221d18', floorH: 2.8, bayW: 2.4, winW: 1.1, winH: 1.2, seed: 4 })] }));
  // larch forest on the lower valley slopes
  const tp = scatter(2400, { r0: 3500, r1: 11000, seed: 7, test: (x, z) => { const y = hr(x, z); return y > 1500 && y < 2250; }, heightAt: hr });
  g.add(trees(tp, { kind: 'conifer', scale: 2.2 }));
  // Hörnli hut (3,260 m) and the Solvay bivouac (4,003 m) on the Hörnli ridge
  const b = new Builder();
  const hx = 1120, hz = 640, hy = hr(hx, hz);
  b.box(M.stone({ color: '#8f877c', bw: 0.9, bh: 0.5, seed: 4 }), 26, 14, 12, hx, hy - 4, hz, 0.6); b.box(M.roof('#5d5f62'), 27, 1, 13, hx, hy + 10, hz, 0.6);
  const sx = 330, sz = 210, sy = hr(sx, sz); b.box(M.wood('#7c5a3a'), 4, 3.5, 3, sx, sy - 1, sz, 0.6);
  b.finish({ group: g });
  return {
    group: g, ground: null,
    camera: { dist: 7200, el: 9, az: 52, target: [0, 3650, 0], min: 800, max: 60000, fov: 36, portrait: { dist: 10200, el: 9, az: 52, target: [0, 3800, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-2600, 1800, -2600), new THREE.Vector3(2600, 4478, 2600)), shadowRadius: 16000, fogDensity: 1 / 70000, personAt: [hx + 20, hy + 0.1, hz + 8], nightBoost: 1.6,
  };
}
