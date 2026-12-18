// MODULE: dem
// Purpose: read the terrain heights baked by scripts/fetch-dem.mjs (public/dem/<id>.json) and answer height(x, z)
//          in the landmark's authoring frame (metres, east = +x, north = +z, origin at the geo point).
// Use case: scenes whose surroundings are real mountains (Fuji, Machu Picchu, Namsan, Corcovado, the Great Wall)
//           blend this with their hand-modelled core so the far ridges are the real ones.
const cache = new Map();

/**
 * Load a baked DEM.
 * @param {string} id landmark id
 * @return {Promise<{height:(x:number,z:number)=>number, half:number, attribution:string}|null>} null when missing
 * Time: O(n²) decode per level, once / Space: O(n²) per level
 */
export function loadDEM(id) {
  if (!cache.has(id)) {
    cache.set(id, fetch(`./dem/${id}.json`).then((r) => (r.ok ? r.json() : null)).then((d) => (d ? make(d) : null)).catch(() => null));
  }
  return cache.get(id);
}

function make(d) {
  const levels = d.levels.map((l) => {
    const bin = atob(l.data); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const i16 = new Int16Array(u8.buffer);
    const h = new Float32Array(i16.length); for (let i = 0; i < h.length; i++) h[i] = i16[i] / l.q;
    return { half: l.half, n: l.n, step: (2 * l.half) / (l.n - 1), h };
  });
  const sample = (l, x, z) => {
    const fi = Math.min(l.n - 1.0001, Math.max(0, (x + l.half) / l.step)), fj = Math.min(l.n - 1.0001, Math.max(0, (z + l.half) / l.step));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, n = l.n, h = l.h;
    return (h[j * n + i] * (1 - u) + h[j * n + i + 1] * u) * (1 - v) + (h[(j + 1) * n + i] * (1 - u) + h[(j + 1) * n + i + 1] * u) * v;
  };
  /**
   * Height in metres above sea level. Finer levels win inside their window; the last 15 % of each window
   * blends into the coarser level so there is no step at the seam.
   * @param {number} x east (m) @param {number} z north (m)
   * @return {number}
   * Time: O(levels) / Space: O(1)
   */
  const height = (x, z) => {
    let y = sample(levels[0], x, z);
    for (let k = 1; k < levels.length; k++) {
      const l = levels[k]; const e = Math.max(Math.abs(x), Math.abs(z)) / l.half; if (e >= 1) break;
      const w = e < 0.85 ? 1 : (1 - e) / 0.15; y += (sample(l, x, z) - y) * w * w * (3 - 2 * w);
    }
    return y;
  };
  return { height, half: levels[0].half, attribution: d.attribution };
}

/**
 * Blend a hand-modelled core into real terrain.
 * @param {(x:number,z:number)=>number} core   the scene's own height function (its own vertical datum)
 * @param {(x:number,z:number)=>number} dem    real height above sea level
 * @param {{r0:number, r1:number, cx?:number, cz?:number, datum:number}} o  core radius r0, full DEM beyond r1;
 *        datum = the sea-level altitude of the core's y = 0, so dem − datum lands in the scene's frame
 * @return {(x:number,z:number)=>number}
 * Time: O(1) per call / Space: O(1)
 */
export function blendCore(core, dem, { r0, r1, cx = 0, cz = 0, datum }) {
  return (x, z) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d <= r0) return core(x, z);
    const real = dem(x, z) - datum; if (d >= r1) return real;
    const t = (d - r0) / (r1 - r0), w = t * t * (3 - 2 * t);
    return core(x, z) * (1 - w) + real * w;
  };
}
