// Mount Fuji — 3,776 m stratovolcano. Concave profile fitted to: summit 3776, ~3150 at 1 km, ~2050 at 5 km, ~1460 at 10 km,
// ~1000 m base plain at 20 km. Summit crater ~500 m across / ~200 m deep; Hōei crater on the south-east flank (~2,700 m);
// radial erosion gullies; Lake Kawaguchi to the north (833 m).
import * as THREE from 'three';
import { radialTerrain } from '../lib/env.js';
import { loadDEM } from '../lib/dem.js';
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
  // real terrain (Terrarium DEM, baked at build time) when available; the fitted profile above is the fallback
  const dem = await loadDEM('mount-fuji');
  const hReal = dem && ((x, z) => dem.height(x, z) + fbm2(x / 1500, z / 1500, 3) * 6);
  const lakeAt = dem ? [2050, 17300] : lake; // Lake Kawaguchi, 17 km north of Kengamine
  if (dem) { // Suruga Bay and Sagami Bay to the south: sea level plane under the clamped sea floor
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(130000, 130000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f4a5e, roughness: 0.25, metalness: 0.1 }));
    sea.position.y = -2; g.add(sea);
  }
  const mountain = radialTerrain({ rMax: 60000, rings: 360, segs: 512, power: 2.1, heightFn: hReal || h, layers: { low: 'forest', mid: 'volcanic', high: 'snow', snowLine: 2550, snowBlend: 220, rockSlope: 0.42, lowScale: 4, midScale: 3 } });
  g.add(mountain);
  return {
    group: g, ground: null,
    water: { size: dem ? 5200 : 9000, x: lakeAt[0], z: lakeAt[1], y: dem ? 831 : 828, color: 0x23465a, distortion: 1.5 },
    camera: { dist: 19000, el: 5, az: 12, target: [0, 2100, 0], min: 1500, max: 60000, fov: 30 },
    focus: new THREE.Box3(new THREE.Vector3(-9000, 0, -9000), new THREE.Vector3(9000, 3776, 9000)),
    shadowRadius: 30000, fogDensity: 1 / 50000, personAt: [0, dem ? hReal(0, 0) : 3555, 0],
  };
}
