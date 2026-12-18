// MODULE: fetch-dem
// Purpose: bake real terrain heights around selected landmarks into public/dem/<id>.json from the open
//          Terrarium elevation tiles (Mapzen/AWS Open Data, mostly SRTM/GMTED/NED).
// Use case: build-time only, so the site never depends on a tile server at runtime. Re-run when a landmark's
//           DEM window changes. Run: node scripts/fetch-dem.mjs [id ...]   (no ids = every geo entry with "dem")
// Output: { id, lat, lng, attribution, levels: [{ half, n, q, data }] } where data is base64 little-endian Int16
//         heights in metres × q, row-major with row j at north offset z = -half + j·step (north = +z) and column
//         i at east offset x = -half + i·step. levels go from widest/coarsest to narrowest/finest.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const GEO = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/geo.json'), 'utf8'));
const OUT = path.join(ROOT, 'public/dem');
const UA = 'world-landmarks-3d-build/1.0';
const TILE = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const N = 257; // samples per side; 256 cells

const cache = new Map();
/**
 * Fetch and decode one Terrarium tile (cached).
 * @param {number} z @param {number} x @param {number} y
 * @return {Promise<Float32Array>} 256×256 heights in metres
 * Time: O(network + 65536) / Space: O(65536)
 */
function tile(z, x, y) {
  // cache the promise, not the result: a row asks for the same tile hundreds of times before it arrives
  const k = `${z}/${x}/${y}`; if (!cache.has(k)) cache.set(k, load(z, x, y, k)); return cache.get(k);
}
async function load(z, x, y, k) {
  let last;
  for (let a = 0; a < 4; a++) {
    try {
      const res = await fetch(TILE(z, x, y), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${k}`);
      const png = PNG.sync.read(Buffer.from(await res.arrayBuffer()));
      const h = new Float32Array(256 * 256);
      for (let i = 0; i < 256 * 256; i++) h[i] = png.data[i * 4] * 256 + png.data[i * 4 + 1] + png.data[i * 4 + 2] / 256 - 32768;
      return h;
    } catch (e) { last = e; await new Promise((r) => setTimeout(r, 2000 * (a + 1))); }
  }
  throw last;
}

/**
 * Bilinear height at a WGS84 point from zoom-z tiles.
 * @param {number} lat @param {number} lng @param {number} z
 * @return {Promise<number>} metres
 * Time: O(1) after tiles are cached / Space: O(1)
 */
async function heightAt(lat, lng, z) {
  const n = 2 ** z;
  const fx = (lng + 180) / 360 * n * 256 - 0.5;
  const s = Math.sin(lat * Math.PI / 180);
  const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256 - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const px = async (X, Y) => { const t = await tile(z, Math.floor(X / 256), Math.floor(Y / 256)); return t[(Y & 255) * 256 + (X & 255)]; };
  const [a, b, c, d] = await Promise.all([px(x0, y0), px(x0 + 1, y0), px(x0, y0 + 1), px(x0 + 1, y0 + 1)]);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

async function bake(id) {
  const g = GEO[id]; const cfg = g.dem; const [lat, lng] = cfg.at || [g.lat, g.lng];
  const mx = 111320 * Math.cos(lat * Math.PI / 180), mz = 110574;
  const levels = [];
  for (const half of cfg.levels) {
    const step = 2 * half / (N - 1);
    // pick the zoom whose pixels are about half a grid step (Terrarium tops out at 15)
    const z = Math.max(1, Math.min(14, Math.ceil(Math.log2(156543.03 * Math.cos(lat * Math.PI / 180) / (step / 2)))));
    const h = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      const row = [];
      for (let i = 0; i < N; i++) row.push(heightAt(lat + (-half + j * step) / mz, lng + (-half + i * step) / mx, z));
      const r = await Promise.all(row); for (let i = 0; i < N; i++) h[j * N + i] = r[i];
    }
    // Terrarium has the odd void pixel (Seoul has a -1000 m pit by the Han): replace any sample that sits far from
    // the median of its 3×3 neighbours. 150 m per grid step is steeper than any real slope we bake at these steps.
    const fixed = h.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const nb = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) nb.push(h[(j + b) * N + i + a]);
      nb.sort((u, v) => u - v); const med = (nb[3] + nb[4]) / 2;
      if (Math.abs(h[j * N + i] - med) > 150) fixed[j * N + i] = med;
    }
    // below sea level is open water here; scenes draw the sea as a plane, so keep the sea floor just under it
    for (let k = 0; k < N * N; k++) h[k] = Math.max(fixed[k], -12);
    let max = 0; for (const v of h) max = Math.max(max, Math.abs(v));
    const q = max * 8 < 32767 ? 8 : max * 4 < 32767 ? 4 : 1; // 12.5 cm steps where the range allows
    const i16 = new Int16Array(N * N); for (let k = 0; k < N * N; k++) i16[k] = Math.round(h[k] * q);
    levels.push({ half, n: N, z, q, data: Buffer.from(i16.buffer).toString('base64') });
    console.log(`  ${id} half ${half} m, zoom ${z}, step ${step.toFixed(1)} m, range ${Math.min(...h).toFixed(0)}..${Math.max(...h).toFixed(0)} m`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify({ id, lat, lng, attribution: 'Terrain: Terrarium elevation tiles (Mapzen / AWS Open Data; SRTM, GMTED2010, NED, ETOPO1)', levels }));
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GEO).filter((k) => GEO[k].dem);
let failed = 0;
for (const id of ids) { try { await bake(id); } catch (e) { failed++; console.error(`${id}: FAILED ${e}`); } }
if (failed) process.exitCode = 1;
