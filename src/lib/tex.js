// Procedural PBR textures, painted on canvas at load time (no image assets).
// Every texture's repeat is set so that geometry UVs are in metres: tex.repeat = 1/physicalSize.
import * as THREE from 'three';
import { fbm2, perlin2, rng } from './noise.js';

const cache = new Map();
let maxAniso = 8;
export function setMaxAnisotropy(a) { maxAniso = a; }
export let TEX_SIZE = 512;
export function setTexSize(s) { TEX_SIZE = s; }

const noiseCache = new Map();
// Tileable fbm field in [0,1], size N, base frequency `freq` cells.
export function noiseField(N, freq, oct = 5, seed = 0) {
  const k = `${N}|${freq}|${oct}|${seed}`;
  if (noiseCache.has(k)) return noiseCache.get(k);
  const f = new Float32Array(N * N);
  const ox = seed * 17.31, oy = seed * 9.77;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    f[y * N + x] = fbm2((x / N) * freq + ox * freq, (y / N) * freq + oy * freq, oct, freq) * 0.5 + 0.5;
  }
  noiseCache.set(k, f);
  return f;
}

function toTex(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// painter(x, y, out) → fills out.r,g,b (0..1 linear-ish sRGB), out.h (height 0..1), out.rough (0..1), out.e (emissive 0..1, optional)
export function paint(key, size, physical, painter, opts = {}) {
  const ck = key + '|' + size;
  if (cache.has(ck)) return cache.get(ck);
  const N = size;
  const cAlb = document.createElement('canvas'); cAlb.width = cAlb.height = N;
  const cNor = document.createElement('canvas'); cNor.width = cNor.height = N;
  const cRgh = document.createElement('canvas'); cRgh.width = cRgh.height = N;
  const a = cAlb.getContext('2d').createImageData(N, N);
  const n = cNor.getContext('2d').createImageData(N, N);
  const r = cRgh.getContext('2d').createImageData(N, N);
  const H = new Float32Array(N * N);
  let E = null, cEm = null, eImg = null;
  if (opts.emissive) { cEm = document.createElement('canvas'); cEm.width = cEm.height = N; eImg = cEm.getContext('2d').createImageData(N, N); }
  const o = { r: 0, g: 0, b: 0, h: 0, rough: 0.8, e: 0, er: 1, eg: 0.85, eb: 0.6, metal: 0 };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    o.e = 0; o.rough = 0.8; o.h = 0.5; o.er = 1; o.eg = 0.85; o.eb = 0.6; o.metal = 0;
    painter(x, y, o, N);
    const i = (y * N + x), j = i * 4;
    a.data[j] = clamp255(o.r); a.data[j + 1] = clamp255(o.g); a.data[j + 2] = clamp255(o.b); a.data[j + 3] = 255;
    r.data[j] = clamp255(0); r.data[j + 1] = clamp255(o.rough); r.data[j + 2] = clamp255(o.metal); r.data[j + 3] = 255;
    H[i] = o.h;
    if (eImg) { eImg.data[j] = clamp255(o.e * o.er); eImg.data[j + 1] = clamp255(o.e * o.eg); eImg.data[j + 2] = clamp255(o.e * o.eb); eImg.data[j + 3] = 255; }
  }
  const strength = opts.normalStrength ?? 2.0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xl = H[y * N + ((x - 1 + N) % N)], xr = H[y * N + ((x + 1) % N)];
    const yu = H[((y - 1 + N) % N) * N + x], yd = H[((y + 1) % N) * N + x];
    let nx = (xl - xr) * strength, ny = (yd - yu) * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const j = (y * N + x) * 4;
    n.data[j] = (nx * 0.5 + 0.5) * 255; n.data[j + 1] = (ny * 0.5 + 0.5) * 255; n.data[j + 2] = (nz * 0.5 + 0.5) * 255; n.data[j + 3] = 255;
  }
  cAlb.getContext('2d').putImageData(a, 0, 0);
  cNor.getContext('2d').putImageData(n, 0, 0);
  cRgh.getContext('2d').putImageData(r, 0, 0);
  const res = { map: toTex(cAlb, true), normalMap: toTex(cNor, false), roughnessMap: toTex(cRgh, false), physical };
  if (eImg) { cEm.getContext('2d').putImageData(eImg, 0, 0); res.emissiveMap = toTex(cEm, true); }
  const rep = 1 / physical;
  for (const t of Object.values(res)) if (t && t.isTexture) t.repeat.set(rep, rep);
  cache.set(ck, res);
  return res;
}
const clamp255 = (v) => Math.max(0, Math.min(255, v * 255));

function hex(c) { const col = new THREE.Color(c); return [col.r, col.g, col.b]; } // linear
function srgb(c) { const col = new THREE.Color(c); col.convertLinearToSRGB(); return [col.r, col.g, col.b]; }
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------- texture kinds ----------

// Natural ground/rock/sand/grass/snow: colour gradient over noise.
export function natural(kind, opts = {}) {
  const presets = {
    grass: { c0: '#4a6b2a', c1: '#6f8d3a', c2: '#8a8a4a', phys: 8, rough: 0.95, freq: 8, detail: 0.35 },
    lawn: { c0: '#3f6a28', c1: '#5d8a34', c2: '#6f9a3c', phys: 6, rough: 0.95, freq: 8, detail: 0.25 },
    sand: { c0: '#c9a66b', c1: '#e0c48c', c2: '#b8925a', phys: 10, rough: 0.98, freq: 6, detail: 0.2 },
    desert: { c0: '#c4955a', c1: '#dcb57a', c2: '#a87a45', phys: 30, rough: 0.98, freq: 5, detail: 0.3 },
    rock: { c0: '#6b6560', c1: '#8c857c', c2: '#4e4a46', phys: 12, rough: 0.92, freq: 6, detail: 0.6 },
    volcanic: { c0: '#4a3a34', c1: '#6e4f42', c2: '#2f2724', phys: 40, rough: 0.95, freq: 6, detail: 0.6 },
    snow: { c0: '#e9eef5', c1: '#ffffff', c2: '#cdd8e6', phys: 20, rough: 0.6, freq: 5, detail: 0.2 },
    dirt: { c0: '#7a6046', c1: '#8f7354', c2: '#5e4834', phys: 6, rough: 0.97, freq: 7, detail: 0.4 },
    forest: { c0: '#2c4a22', c1: '#3e5f2b', c2: '#253a1c', phys: 25, rough: 0.97, freq: 6, detail: 0.5 },
    paving: { c0: '#7a756c', c1: '#8a847a', c2: '#615d57', phys: 3, rough: 0.9, freq: 28, detail: 0.6 },
    asphalt: { c0: '#4b4b4c', c1: '#57585a', c2: '#3e3e40', phys: 6, rough: 0.92, freq: 20, detail: 0.35 },
    gravel: { c0: '#a29a8c', c1: '#bdb5a6', c2: '#857d70', phys: 4, rough: 0.95, freq: 24, detail: 0.7 },
  };
  const p = { ...presets[kind], ...opts };
  const N = TEX_SIZE;
  const big = noiseField(N, Math.max(2, Math.round(p.freq / 2)), 4, 3);
  const fine = noiseField(N, p.freq * 4, 3, 7);
  const c0 = srgb(p.c0), c1 = srgb(p.c1), c2 = srgb(p.c2);
  return paint('nat-' + kind + JSON.stringify(opts), N, p.phys, (x, y, o) => {
    const i = y * N + x; const b = big[i], f = fine[i];
    const t = smooth(0.3, 0.7, b);
    let r = mix(c0[0], c1[0], t), g = mix(c0[1], c1[1], t), bl = mix(c0[2], c1[2], t);
    const t2 = smooth(0.55, 0.8, f) * 0.5;
    r = mix(r, c2[0], t2); g = mix(g, c2[1], t2); bl = mix(bl, c2[2], t2);
    const d = 1 + (f - 0.5) * p.detail;
    o.r = r * d; o.g = g * d; o.b = bl * d; o.h = b * 0.4 + f * 0.6 * p.detail; o.rough = p.rough;
  }, { normalStrength: 3 });
}

// Cut-stone / ashlar blocks. bw x bh block size in metres, physical tile = cols*bw.
export function ashlar(opts = {}) {
  const p = { color: '#cfc6b4', var: 0.12, bw: 1.2, bh: 0.6, cols: 4, mortar: 0.025, mortarColor: '#9d9584', rough: 0.85, seed: 1, weather: 0.25, ...opts };
  const N = TEX_SIZE; const phys = p.bw * p.cols; const rows = Math.round(phys / p.bh);
  const c = srgb(p.color), m = srgb(p.mortarColor);
  const nf = noiseField(N, 16, 4, p.seed), big = noiseField(N, 3, 3, p.seed + 5);
  const R = rng(p.seed * 99 + 7); const blockVar = Array.from({ length: rows * p.cols * 2 }, () => R());
  return paint('ashlar' + JSON.stringify(p), N, phys, (x, y, o) => {
    const u = x / N * p.cols, v = y / N * rows; const row = Math.floor(v);
    const uu = u + (row % 2) * 0.5; const col = Math.floor(uu) % p.cols;
    const fx = uu - Math.floor(uu), fy = v - row;
    const mw = p.mortar / p.bw, mh = p.mortar / p.bh;
    const edge = Math.min(fx, 1 - fx) / mw, edgeY = Math.min(fy, 1 - fy) / mh;
    const inM = Math.min(edge, edgeY) < 1;
    const bv = blockVar[row * p.cols + col] - 0.5;
    const n = nf[y * N + x], bg = big[y * N + x];
    let k = 1 + bv * p.var + (n - 0.5) * 0.18 - (bg - 0.5) * p.weather;
    if (inM) { o.r = m[0]; o.g = m[1]; o.b = m[2]; o.h = 0.2; o.rough = 0.95; }
    else {
      const bev = Math.min(1, Math.min(edge, edgeY) / 3);
      o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; o.h = 0.45 + bev * 0.3 + n * 0.15; o.rough = p.rough;
    }
  }, { normalStrength: 2.5 });
}

// Smooth surfaces with subtle variation: plaster, concrete, marble, painted metal.
export function surface(kind, color, opts = {}) {
  const presets = {
    plaster: { var: 0.06, phys: 4, rough: 0.9, freq: 6, ns: 0.6 },
    concrete: { var: 0.12, phys: 6, rough: 0.88, freq: 10, ns: 1.0 },
    marble: { var: 0.08, phys: 3, rough: 0.35, freq: 4, ns: 0.3, veins: true },
    metal: { var: 0.05, phys: 4, rough: 0.45, freq: 6, ns: 0.4, metal: 0.6 },
    paint: { var: 0.04, phys: 4, rough: 0.55, freq: 6, ns: 0.3 },
    stucco: { var: 0.1, phys: 3, rough: 0.92, freq: 20, ns: 1.6 },
    gold: { var: 0.05, phys: 2, rough: 0.25, freq: 8, ns: 0.3, metal: 1 },
    patina: { var: 0.2, phys: 6, rough: 0.6, freq: 5, ns: 0.6, metal: 0.2, streaks: true },
    wood: { var: 0.18, phys: 2, rough: 0.7, freq: 6, ns: 0.7, grain: true },
    lacquer: { var: 0.05, phys: 3, rough: 0.4, freq: 6, ns: 0.3 },
  };
  const p = { ...presets[kind], ...opts };
  const N = TEX_SIZE; const c = srgb(color);
  const nf = noiseField(N, p.freq, 5, 11), fine = noiseField(N, p.freq * 8, 3, 13);
  const vein = p.veins ? noiseField(N, 3, 6, 21) : null;
  const st = p.streaks ? noiseField(N, 12, 3, 31) : null;
  return paint('surf' + kind + color + JSON.stringify(opts), N, p.phys, (x, y, o) => {
    const i = y * N + x; const n = nf[i], f = fine[i];
    let k = 1 + (n - 0.5) * p.var * 2 + (f - 0.5) * p.var;
    if (vein) { const v = Math.abs(Math.sin((vein[i] * 9 + x / N * 3) * Math.PI)); k *= 1 - Math.pow(1 - v, 18) * 0.35; }
    if (st) { const sv = st[(y >> 4) * N + x]; k *= 1 + (sv - 0.5) * 0.6; }
    if (p.grain) { k *= 0.9 + 0.1 * Math.sin((x / N * 40 + n * 6) * Math.PI); }
    o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; o.h = n * 0.3 + f * 0.7 * p.ns * 0.3; o.rough = p.rough + (f - 0.5) * 0.1; o.metal = p.metal || 0;
  }, { normalStrength: 1.5 * p.ns });
}

// Bricks.
export function brick(opts = {}) {
  const p = { color: '#9a4f36', var: 0.18, bw: 0.215, bh: 0.065, mortar: 0.01, mortarColor: '#b8b0a2', phys: 1.72, seed: 3, ...opts };
  const N = TEX_SIZE; const cols = Math.round(p.phys / (p.bw + p.mortar)); const rows = Math.round(p.phys / (p.bh + p.mortar));
  const c = srgb(p.color), m = srgb(p.mortarColor); const nf = noiseField(N, 24, 3, p.seed);
  const R = rng(p.seed); const bv = Array.from({ length: cols * rows }, () => R());
  return paint('brick' + JSON.stringify(p), N, p.phys, (x, y, o) => {
    const u = x / N * cols, v = y / N * rows, row = Math.floor(v);
    const uu = u + (row % 2) * 0.5; const col = Math.floor(uu) % cols;
    const fx = uu - Math.floor(uu), fy = v - row;
    const mx = (p.mortar / (p.bw + p.mortar)) / 2, my = (p.mortar / (p.bh + p.mortar)) / 2;
    const inM = fx < mx || fx > 1 - mx || fy < my || fy > 1 - my;
    const n = nf[y * N + x];
    if (inM) { o.r = m[0] * (0.9 + n * 0.2); o.g = m[1] * (0.9 + n * 0.2); o.b = m[2] * (0.9 + n * 0.2); o.h = 0.1; o.rough = 0.95; }
    else { const k = 1 + (bv[row * cols + col] - 0.5) * p.var * 2 + (n - 0.5) * 0.15; o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; o.h = 0.6 + n * 0.2; o.rough = 0.88; }
  }, { normalStrength: 3 });
}

// East-Asian roof tiles: ribs running along v (slope direction). Tile pitch in metres.
export function roofTiles(color = '#2e3f4f', opts = {}) {
  const p = { pitch: 0.3, course: 0.35, phys: 2.4, glaze: false, var: 0.08, ...opts };
  const N = TEX_SIZE; const c = srgb(color); const ribs = Math.round(p.phys / p.pitch); const courses = Math.round(p.phys / p.course);
  const nf = noiseField(N, 12, 3, 41);
  return paint('roof' + color + JSON.stringify(opts), N, p.phys, (x, y, o) => {
    const u = x / N * ribs, v = y / N * courses; const fu = u - Math.floor(u), fv = v - Math.floor(v);
    const rib = Math.pow(Math.sin(fu * Math.PI), 0.6); // round tile
    const step = smooth(0.85, 1.0, fv) * 0.5; // course overlap edge
    const n = nf[y * N + x];
    const k = (0.55 + rib * 0.5) * (1 - step * 0.4) * (1 + (n - 0.5) * p.var * 2);
    o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; o.h = rib * 0.8 - step * 0.3;
    o.rough = p.glaze ? 0.28 + (1 - rib) * 0.3 : 0.75;
  }, { normalStrength: 4 });
}

// Window curtain wall: mullion grid with floor bands. Emissive map lights random windows at night.
// floorH, panelW in metres; physical tile = cols*panelW x rows*floorH (square tile using lcm-ish approx)
export function curtainWall(opts = {}) {
  const p = { glass: '#5f7f86', frame: '#c9ccc9', spandrel: '#3d4c52', floorH: 4, panelW: 1.5, spandrelFrac: 0.28, frameW: 0.08, lit: 0.45, warm: true, tint: 0.85, seed: 5, reflect: 0.6, ...opts };
  const N = TEX_SIZE; const phys = 24; // 24 m tile (both axes) — floorH and panelW should divide approx.
  const cols = Math.max(1, Math.round(phys / p.panelW)), rows = Math.max(1, Math.round(phys / p.floorH));
  const g = srgb(p.glass), f = srgb(p.frame), s = srgb(p.spandrel);
  const R = rng(p.seed); const lit = Array.from({ length: cols * rows }, () => R() < p.lit ? 0.4 + R() * 0.6 : 0);
  const nf = noiseField(N, 6, 3, p.seed);
  return paint('cw' + JSON.stringify(p), N, phys, (x, y, o) => {
    const u = x / N * cols, v = (1 - y / N) * rows; const cu = Math.floor(u), cv = Math.floor(v);
    const fu = u - cu, fv = v - cv;
    const fw = p.frameW / p.panelW, fh = p.frameW / p.floorH;
    const isFrame = fu < fw || fu > 1 - fw || fv < fh || fv > 1 - fh;
    const isSpan = fv < p.spandrelFrac;
    const n = nf[y * N + x];
    if (isFrame) { o.r = f[0]; o.g = f[1]; o.b = f[2]; o.h = 0.8; o.rough = 0.4; o.metal = 0.8; }
    else if (isSpan) { o.r = s[0]; o.g = s[1]; o.b = s[2]; o.h = 0.55; o.rough = 0.35; o.metal = 0.3; }
    else {
      const k = 0.85 + n * 0.3; o.r = g[0] * k; o.g = g[1] * k; o.b = g[2] * k; o.h = 0.5; o.rough = 0.06 + n * 0.05; o.metal = p.reflect;
      const L = lit[cv * cols + cu]; if (L) { o.e = L * (0.7 + 0.3 * Math.sin(fu * 3.1)); if (p.warm) { o.er = 1; o.eg = 0.82; o.eb = 0.55; } else { o.er = 0.85; o.eg = 0.92; o.eb = 1; } }
    }
  }, { emissive: true, normalStrength: 1.2 });
}

// Punched windows in a masonry/plaster facade: window wxh in a bay of bayW x floorH.
export function punchedWindows(opts = {}) {
  const p = { wall: '#d8d0c0', glass: '#2b3540', frame: '#e8e4da', floorH: 4, bayW: 3, winW: 1.4, winH: 2.2, sill: 0.9, lit: 0.4, seed: 9, arch: false, ...opts };
  const N = TEX_SIZE; const phys = 24; const cols = Math.max(1, Math.round(phys / p.bayW)), rows = Math.max(1, Math.round(phys / p.floorH));
  const w = srgb(p.wall), gl = srgb(p.glass), fr = srgb(p.frame); const nf = noiseField(N, 10, 4, p.seed);
  const R = rng(p.seed); const lit = Array.from({ length: cols * rows }, () => R() < p.lit ? 0.5 + R() * 0.5 : 0);
  const bw = phys / cols, bh = phys / rows;
  return paint('pw' + JSON.stringify(p), N, phys, (x, y, o) => {
    const mx = x / N * phys, my = (1 - y / N) * phys; const cu = Math.floor(mx / bw), cv = Math.floor(my / bh);
    const lx = mx - cu * bw - bw / 2, ly = my - cv * bh - p.sill;
    const n = nf[y * N + x];
    let inWin = Math.abs(lx) < p.winW / 2 && ly > 0 && ly < p.winH;
    if (p.arch && ly > p.winH - p.winW / 2) { const cy = p.winH - p.winW / 2; inWin = Math.hypot(lx, ly - cy) < p.winW / 2 && ly > 0; }
    const inFrame = !inWin && Math.abs(lx) < p.winW / 2 + 0.12 && ly > -0.15 && ly < p.winH + 0.12;
    if (inWin) {
      const mull = Math.abs(lx) < 0.03 || Math.abs(ly - p.winH * 0.62) < 0.03;
      if (mull) { o.r = fr[0]; o.g = fr[1]; o.b = fr[2]; o.h = 0.4; o.rough = 0.5; }
      else { o.r = gl[0]; o.g = gl[1]; o.b = gl[2]; o.h = 0.2; o.rough = 0.08; o.metal = 0.5; const L = lit[cv * cols + cu]; if (L) o.e = L; }
    } else if (inFrame) { o.r = fr[0]; o.g = fr[1]; o.b = fr[2]; o.h = 0.7; o.rough = 0.6; }
    else { const k = 0.92 + n * 0.16; o.r = w[0] * k; o.g = w[1] * k; o.b = w[2] * k; o.h = 0.55 + n * 0.1; o.rough = 0.85; }
  }, { emissive: true, normalStrength: 2 });
}

// Water normal map (tileable), for animated water.
export function waterNormals() {
  const N = 512; const k = 'water|' + N; if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'); const img = ctx.createImageData(N, N);
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = fbm2(x / N * 8, y / N * 8, 5, 8) + 0.5 * fbm2(x / N * 32, y / N * 32, 3, 32);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x - 1 + N) % N], dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
    let nx = -dx * 6, ny = -dy * 6, nz = 1; const l = Math.hypot(nx, ny, nz);
    const j = (y * N + x) * 4; img.data[j] = (nx / l * 0.5 + 0.5) * 255; img.data[j + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[j + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  cache.set(k, t); return t;
}

export function clearTexCache() { for (const v of cache.values()) { if (v.isTexture) v.dispose(); else for (const t of Object.values(v)) if (t && t.isTexture) t.dispose(); } cache.clear(); }
