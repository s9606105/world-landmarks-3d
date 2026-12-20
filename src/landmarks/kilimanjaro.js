// Mount Kilimanjaro, Tanzania — Africa's highest mountain and the world's highest free-standing mountain: Uhuru Peak on
// the rim of Kibo's summit crater, 5,895 m; Mawenzi (5,148 m) 11 km east, Shira plateau to the west. Rises ~4,900 m from
// the savanna. Terrain from the open Terrarium DEM baked at build time; remnant ice fields on the summit plateau;
// montane forest belt (~1,800–2,800 m), heath and alpine desert above; acacia savanna on the Amboseli side.
import * as THREE from 'three';
import { radialTerrain, trees, scatter } from '../lib/env.js';
import { loadDEM } from '../lib/dem.js';
import { fbm2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group();
  const dem = await loadDEM('kilimanjaro');
  // fallback: broad shield cone with a summit crater and Mawenzi to the east
  const cone = (x, z) => { const d = Math.hypot(x, z); let y = 1000 + 4895 * Math.exp(-Math.pow(d / 14000, 1.3)); if (d < 1300) y -= 180 * (1 - d / 1300); const dm = Math.hypot(x - 11000, z + 1500); y += 1400 * Math.exp(-Math.pow(dm / 3000, 2)); return y + fbm2(x / 4000, z / 4000, 4) * 120; };
  const hr = dem ? (x, z) => dem.height(x, z) + fbm2(x / 900, z / 900, 3) * 8 : cone;
  const ter = radialTerrain({ rMax: 60000, rings: 360, segs: 560, power: 2.2, heightFn: hr, layers: { low: 'grass', mid: 'volcanic', high: 'snow', snowLine: 5520, snowBlend: 160, rockSlope: 0.42, snowSlope: 0.18, rockLine: 3900, lowScale: 4, midScale: 2 } });
  ter.material.color.set(0xd8c890); g.add(ter);
  // montane forest belt and acacia savanna on the northern (Amboseli) side
  const forest = scatter(3600, { r0: 7000, r1: 20000, seed: 3, heightAt: hr, test: (x, z) => { const y = hr(x, z); return y > 1900 && y < 2900; } });
  g.add(trees(forest, { kind: 'broadleaf', scale: 7, color: 0x2c4a22 }));
  const acacia = scatter(1400, { r0: 18000, r1: 32000, seed: 4, heightAt: hr, test: (x, z) => hr(x, z) < 1400 });
  g.add(trees(acacia, { kind: 'broadleaf', scale: 4, color: 0x6f7a3a }));
  return {
    group: g, ground: null,
    camera: { dist: 26000, el: 6, az: 318, target: [1500, 3900, 0], min: 2500, max: 120000, fov: 32, portrait: { dist: 42000, el: 6, az: 318, target: [1500, 3900, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-14000, 0, -14000), new THREE.Vector3(16000, 5895, 14000)), shadowRadius: 50000, fogDensity: 1 / 150000, personAt: [0, dem ? hr(0, 0) : 5800, 0],
  };
}
