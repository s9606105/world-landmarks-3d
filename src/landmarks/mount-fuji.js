// Mount Fuji — 3,776 m stratovolcano. Concave profile fitted to: summit 3776, ~3150 at 1 km, ~2050 at 5 km, ~1460 at 10 km,
// ~1000 m base plain at 20 km. Summit crater ~500 m across / ~200 m deep; Hōei crater on the south-east flank (~2,700 m);
// radial erosion gullies; Lake Kawaguchi to the north (833 m).
import * as THREE from 'three';
import { radialTerrain } from '../lib/env.js';
import { fbm2, ridged2 } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group();
  const H = 3776, base = 800;
  const hoei = [2300, 3000]; // x (east), z (south) offset of Hōei crater
  const lake = [1500, -14500];
  const h = (x, z) => {
    const d = Math.hypot(x, z); const a = Math.atan2(z, x);
    let y = base + (H - base) * Math.exp(-Math.pow(d / 6000, 0.8));
    // asymmetry: slightly longer gentle slope to the south-west
    y += 120 * Math.cos(a - 2.4) * Math.min(1, d / 8000);
    // radial gullies, strongest on the upper/middle cone
    const band = Math.exp(-Math.pow((d - 3500) / 2600, 2));
    const gully = Math.pow(Math.abs(Math.sin(a * 46 + fbm2(d / 1500, a * 3, 3) * 3)), 0.35);
    y -= band * 60 * (1 - gully) + band * 18 * ridged2(a * 9, 0.5, 3);
    // summit crater
    if (d < 380) { const c = 1 - d / 380; y -= 230 * Math.pow(c, 1.4); }
    else if (d < 520) { y += 25 * Math.sin((d - 380) / 140 * Math.PI); }
    // Hōei crater + Hōei-zan bump
    const dh = Math.hypot(x - hoei[0], z - hoei[1]);
    if (dh < 1100) { y += 110 * Math.exp(-Math.pow((dh - 700) / 160, 2)) - 190 * Math.max(0, 1 - Math.pow(dh / 620, 2)); }
    // foothills & plains noise
    y += fbm2(x / 9000, z / 9000, 4) * 260 * Math.min(1, d / 14000) + fbm2(x / 1500, z / 1500, 3) * 25;
    // lake basin
    const dl = Math.hypot((x - lake[0]) / 3.2, z - lake[1]);
    if (dl < 1600) y = Math.min(y, 820 - 40 * (1 - dl / 1600)) ;
    return y;
  };
  const mountain = radialTerrain({ rMax: 60000, rings: 360, segs: 512, power: 2.1, heightFn: h, layers: { low: 'forest', mid: 'volcanic', high: 'snow', snowLine: 2550, snowBlend: 220, rockSlope: 0.42, lowScale: 4, midScale: 3 } });
  g.add(mountain);
  return {
    group: g, ground: null,
    water: { size: 9000, x: lake[0], z: lake[1], y: 828, color: 0x23465a, distortion: 1.5 },
    camera: { dist: 19000, el: 5, az: 12, target: [0, 2100, 0], min: 1500, max: 60000, fov: 30 },
    focus: new THREE.Box3(new THREE.Vector3(-9000, 0, -9000), new THREE.Vector3(9000, 3776, 9000)),
    shadowRadius: 30000, fogDensity: 1 / 50000, personAt: [0, 3555, 0],
  };
}
