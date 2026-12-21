/**
 * MODULE: osm
 * Purpose: real surroundings: extruded buildings with procedural facades and night windows, roads, parks, and
 *          plausible filler blocks, built at runtime from the OpenStreetMap extract baked at build time
 *          (public/osm/<id>.json, made by scripts/fetch-osm.mjs; © OpenStreetMap contributors, ODbL).
 * Use case: main.js loads the extract next to the landmark module, calls prepare() before the landmark builds
 *           (so its generic city() leaves the OSM zone empty), then osmLayer() after it to add the layer.
 */
import * as THREE from 'three';
import { setOsmZone, cityRegions, trees } from './env.js';
import { rng } from './noise.js';

const cache = new Map();
/**
 * Fetch the baked extract once per landmark; missing files resolve to null (no OSM layer, scene as authored).
 * @param {string} id @return {Promise<object|null>}
 * Time: O(1) after the first call / Space: O(file)
 */
export function loadOSM(id) {
  if (cache.has(id)) return cache.get(id);
  const p = fetch(`./osm/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  cache.set(id, p);
  // Why: a parsed dense-city extract is tens of MB of JS objects; keep only the last two (current + back) so browsing
  // many scenes on a phone doesn't pile them up.
  while (cache.size > 2) cache.delete(cache.keys().next().value);
  return p;
}

/**
 * Map OSM metres (east = +x, north = +z around the extract's centre) into the scene's authoring frame.
 * The extract's anchor (the landmark's own OSM feature) lands on cfg.scene (default origin), rotated by cfg.yaw degrees.
 * @param {object} data extract @param {object} cfg geo.json entry
 * @return {{tx:(x:number,z:number)=>number[], center:number[]}} center = the extract centre in scene coordinates
 * Time: O(1) / Space: O(1)
 */
function placement(data, cfg) {
  // Why: the anchor maps an OSM feature onto the scene origin (the modelled landmark). Name matches also hit a police
  // box named after Tokyo Tower 125 m away, an office called One Tower Bridge, or a whole temple precinct whose
  // centroid is not the pavilion. Trust only building-sized footprints near the reference point, or a node right on it;
  // otherwise the surveyed lat/lng (origin) is the better anchor.
  const A = data.anchor, d = A ? Math.hypot(A.x, A.z) : Infinity;
  const ok = A && cfg.anchor !== false && ((A.area >= 300 && A.area <= 20000 && d < 150) || d < 40);
  const a = ok ? A : { x: 0, z: 0 };
  const [sx, sz] = cfg.scene || [0, 0]; const yaw = (cfg.yaw || 0) * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    tx: (x, z) => { const dx = x - a.x, dz = z - a.z; return [sx + dx * c - dz * s, sz + dx * s + dz * c]; },
    center: [sx - a.x * c + a.z * s, sz - a.x * s - a.z * c],
  };
}

/**
 * Tell env.city() where the OSM zone is before the landmark builds; null clears it.
 * @param {object|null} data @param {object} cfg @return {void}
 */
export function prepare(data, cfg) {
  if (!data) { setOsmZone(null); return; }
  const { center } = placement(data, cfg);
  setOsmZone({ x: center[0], z: center[1], r: data.radius });
}

// walls/roofs as sRGB hex; fl = typical floors when OSM gives no height; kind = default facade
const REGION = {
  asia: { walls: ['#cfcbc3', '#bdb7ab', '#dcd7cd', '#a9a6a0', '#c9bda8', '#979ca2', '#c2bba9', '#b5a691', '#8f9396'], roofs: ['#8d8a85', '#7b7d80', '#9a958c'], fl: [3, 12], kind: 0 },
  japan: { walls: ['#e4e1da', '#d3cfc6', '#c8c3b9', '#bfc2c4', '#e9e5dc', '#b7aa98'], roofs: ['#5d6166', '#6f6a63', '#8b8780'], fl: [2, 9], kind: 0, house: 2 },
  euroN: { walls: ['#d9cdb6', '#cbbd9f', '#e2d8c4', '#bfae92', '#a8988a', '#c9b99a'], roofs: ['#5f646b', '#6b6f75', '#7a7470'], fl: [4, 7], kind: 3 },
  euroS: { walls: ['#e0c9a0', '#d8b48a', '#e8d6b4', '#c99a6e', '#efe3cc', '#d6b98f'], roofs: ['#a4573a', '#b0643f', '#94503a', '#8d8780'], fl: [3, 6], kind: 3 },
  brick: { walls: ['#8f5a46', '#9c6a52', '#7f4e3e', '#b38a6e', '#a9a39a', '#c8bfae'], roofs: ['#4e5258', '#5b5f63'], fl: [3, 6], kind: 3 },
  america: { walls: ['#b9aa94', '#a89b8a', '#9a9da1', '#c4b59c', '#8c6e5a', '#d1c8b8'], roofs: ['#6f7174', '#7d7b77'], fl: [4, 14], kind: 0 },
  arid: { walls: ['#d8c29c', '#cfb48a', '#e2d2b2', '#c7a77c', '#efe5d0', '#bfa480'], roofs: ['#cbb995', '#bfa985'], fl: [2, 5], kind: 0 },
  gulf: { walls: ['#e4dccc', '#d8cdb8', '#c9c6c0', '#efe9dd'], roofs: ['#cfc7b6', '#bdb6a8'], fl: [4, 20], kind: 1 },
  tropic: { walls: ['#e3ddcf', '#d6cfbf', '#c7c2b8', '#e9d9b8', '#cbb79a', '#b9c0c2'], roofs: ['#8d5a44', '#7c7f82', '#a46a4c'], fl: [2, 8], kind: 0 },
  latam: { walls: ['#e8dcc4', '#d9b48c', '#c9a27c', '#efe6d6', '#b8c4bd', '#d8c8a8'], roofs: ['#a35d3c', '#8a8780'], fl: [2, 6], kind: 0 },
};
const COUNTRY_REGION = { TW: 'asia', CN: 'asia', KR: 'asia', SG: 'asia', MY: 'tropic', TH: 'tropic', ID: 'tropic', KH: 'tropic', JP: 'japan', FR: 'euroN', DE: 'euroN', RU: 'euroN', GB: 'brick', NL: 'brick', IT: 'euroS', ES: 'euroS', GR: 'euroS', TR: 'euroS', US: 'america', CA: 'america', AU: 'america', BR: 'latam', MX: 'latam', PE: 'latam', EG: 'arid', IN: 'arid', AE: 'gulf', VA: 'euroS', JO: 'arid', CL: 'latam', ZA: 'america', IS: 'euroN', PT: 'euroS', BE: 'brick', HU: 'euroN', CH: 'euroN', MM: 'tropic', MA: 'arid', NZ: 'america', CZ: 'euroN', NP: 'asia', AR: 'latam', CU: 'latam', VN: 'tropic', PH: 'tropic', AT: 'euroN', IE: 'brick', PL: 'euroN', SE: 'euroN', NO: 'euroN', DK: 'brick', FI: 'euroN', TZ: 'arid', KE: 'arid', SA: 'gulf', IR: 'arid', PK: 'arid', LK: 'tropic' };

// facade kinds (shader): 0 punched windows, 1 curtain wall, 2 small house, 3 tall historic windows, 4 industrial, 5 blank (religious/monument), -1 roof
function facadeKind(t, h, area, region) {
  if (/^(church|cathedral|chapel|mosque|temple|shrine|monastery|synagogue|ruins|monument|bunker|bridge|wall|tower)$/.test(t)) return 5;
  if (/^(industrial|warehouse|garage|garages|shed|hangar|storage_tank|silo|carport|roof|service|transformer_tower|greenhouse|farm_auxiliary|barn|stable|cowshed)$/.test(t)) return 4;
  if (h > 55) return 1;
  if (/^(house|detached|semidetached_house|terrace|bungalow|hut|cabin|farm)$/.test(t) || (area < 140 && h < 10)) return region.house ?? 2;
  return region.kind;
}
const SMALL = /^(garage|garages|shed|carport|roof|hut|kiosk|toilets|transformer_tower|service|greenhouse)$/;
/**
 * Height for a building: OSM height, else levels, else a type/region default.
 * @param {{h?:number, lv?:number, t:string}} b @param {object} region @param {()=>number} R @param {number} [area] footprint m²
 * @return {number} metres
 */
function heightOf(b, region, R, area) {
  if (b.h != null && b.h > 1) return b.h;
  if (b.lv != null && b.lv > 0) return b.lv * (region === REGION.euroN || region === REGION.euroS ? 3.4 : 3.2) + 1.2;
  if (SMALL.test(b.t)) return 2.6 + R() * 1.2;
  if (/^(house|detached|semidetached_house|terrace|bungalow|hut|cabin)$/.test(b.t)) return 5.5 + R() * 3;
  // Why: most OSM buildings carry no height or levels. A random 2-9 floors for all of them turned Kyoto's low houses
  // around Kinkaku-ji into towers; footprint size is the best cheap predictor, so small footprints stay low-rise.
  const [f0, f1] = region.fl; const a = area ?? 400;
  const hi = a < 120 ? Math.min(f1, 2) : a < 300 ? Math.min(f1, Math.max(f0, 3)) : a < 900 ? Math.min(f1, Math.max(f0 + 1, Math.round((f0 + f1) / 2))) : f1;
  const lo = Math.min(hi, a < 120 ? 1 : f0);
  return (lo + Math.floor(R() * (hi - lo + 1))) * 3.2 + 1;
}

/**
 * Top-down height map of the scene: one orthographic render, world Y packed into RGB at 1 cm.
 * Why: placing thousands of footprints needs ground and occupancy queries; raycasting them is far too slow.
 * @param {THREE.WebGLRenderer} renderer @param {THREE.Object3D} root @param {(o:THREE.Object3D)=>boolean} want meshes to include
 * @param {number} cx @param {number} cz @param {number} half @param {number} N resolution
 * @return {{get:(x:number,z:number)=>number|null}} null where nothing was drawn
 * Time: O(scene triangles + N²) / Space: O(N²)
 */
function heightMap(renderer, root, want, cx, cz, half, N = 1024) {
  const rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType, depthBuffer: true });
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 20000);
  cam.position.set(cx, 9000, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying float vWy;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpH = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wpH = instanceMatrix * wpH;
      #endif
      vWy = (modelMatrix * wpH).y;`);
    sh.fragmentShader = 'varying float vWy;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      float e = clamp((vWy + 1000.0) * 100.0, 0.0, 16777215.0);
      float r = floor(e / 65536.0); float g = floor((e - r * 65536.0) / 256.0); float b = e - r * 65536.0 - g * 256.0;
      gl_FragColor = vec4(r, g, b, 255.0) / 255.0;`);
  };
  mat.customProgramCacheKey = () => 'osm-height';
  const sc = new THREE.Scene(); sc.overrideMaterial = mat;
  const parent = root.parent; sc.add(root); root.updateMatrixWorld(true);
  const hidden = []; root.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible && !want(o)) { o.visible = false; hidden.push(o); } });
  const prevRT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam);
  const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevC, prevA);
  for (const o of hidden) o.visible = true;
  sc.remove(root); if (parent) parent.add(root); rt.dispose(); mat.dispose();
  const cell = 2 * half / N;
  return {
    get(x, z) {
      const i = Math.floor((x - (cx - half)) / cell), j = Math.floor((cz + half - z) / cell);
      if (i < 0 || j < 0 || i >= N || j >= N) return null; const k = (j * N + i) * 4;
      return px[k + 3] === 0 ? null : (px[k] * 65536 + px[k + 1] * 256 + px[k + 2]) / 100 - 1000;
    },
  };
}

const areaOf = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return a / 2; };
const centroidOf = (p) => { let a = 0, x = 0, z = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length], c = x0 * z1 - x1 * z0; a += c; x += (x0 + x1) * c; z += (z0 + z1) * c; } return a ? [x / (3 * a), z / (3 * a)] : p[0]; };

/** Interleaved buffers for one merged mesh: position, normal, colour, facade uv (fuv) and seed/kind/height (fsd). */
class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fac = []; this.sd = []; this.idx = []; this.n = 0; }
  v(x, y, z, nx, ny, nz, c, u, w, seed, kind, h) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r, c.g, c.b); this.fac.push(u, w); this.sd.push(seed, kind, h); return this.n++; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('fuv', new THREE.Float32BufferAttribute(this.fac, 2));
    g.setAttribute('fsd', new THREE.Float32BufferAttribute(this.sd, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

/**
 * Extrude one footprint: walls from yb (lowest ground under it) to y0 + h, then a flat, hipped or gabled roof.
 * Walls carry facade coordinates (u = metres along the perimeter, v = metres above the wall base).
 * @param {Mesher} M @param {number[][]} poly CCW footprint @param {number} y0 street level @param {number} yb wall foot
 * @param {number} h height above y0 @param {THREE.Color} wall @param {THREE.Color} roof @param {number} seed
 * @param {number} kind facade kind @param {string|null} roofShape 'hipped' | 'gabled' | null
 * @return {void}
 * Time: O(n log n) for the roof triangulation / Space: O(n)
 */
function extrude(M, poly, y0, yb, h, wall, roof, seed, kind, roofShape) {
  const n = poly.length; let u = 0; const top = y0 + h;
  for (let i = 0; i < n; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
    const nx = (bz - az) / L, nz = -(bx - ax) / L; // outward for a CCW ring in (x, z)
    // v counts from the street (y0); walls reach down to yb (lowest ground under the footprint) so slopes never show a gap
    const a = M.v(ax, yb, az, nx, 0, nz, wall, u, yb - y0, seed, kind, h), b = M.v(bx, yb, bz, nx, 0, nz, wall, u + L, yb - y0, seed, kind, h);
    const c = M.v(bx, top, bz, nx, 0, nz, wall, u + L, h, seed, kind, h), d = M.v(ax, top, az, nx, 0, nz, wall, u, h, seed, kind, h);
    // winding chosen so the face normal (d-a)x(b-a) points along (nx, 0, nz)
    M.idx.push(a, d, b, b, d, c); u += L;
  }
  if (roofShape && n === 4) { // hipped/gabled roofs on 4-cornered footprints (houses, sheds)
    const e01 = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]), e12 = Math.hypot(poly[2][0] - poly[1][0], poly[2][1] - poly[1][1]);
    const [p0, p1, p2, p3] = e01 >= e12 ? poly : [poly[1], poly[2], poly[3], poly[0]]; const short = Math.min(e01, e12), long = Math.max(e01, e12);
    const rh = Math.min(short * 0.42, 5.5), inset = roofShape === 'gabled' ? 0 : Math.min(short * 0.5, long * 0.3) / long;
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const m03 = mid(p0, p3), m12 = mid(p1, p2);
    const r0 = [m03[0] + (m12[0] - m03[0]) * inset, m03[1] + (m12[1] - m03[1]) * inset], r1 = [m12[0] + (m03[0] - m12[0]) * inset, m12[1] + (m03[1] - m12[1]) * inset];
    const tri = (A, B, C) => { // flat-shaded triangle, flipped if needed so it faces up/out
      let [ax, ay, az] = A, [bx, by, bz] = B, [cx, cy, cz] = C; let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (ny < 0) { [bx, by, bz, cx, cy, cz] = [cx, cy, cz, bx, by, bz]; nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1;
      const i0 = M.v(ax, ay, az, nx / l, ny / l, nz / l, roof, 0, 0, seed, -1, h), i1 = M.v(bx, by, bz, nx / l, ny / l, nz / l, roof, 0, 0, seed, -1, h), i2 = M.v(cx, cy, cz, nx / l, ny / l, nz / l, roof, 0, 0, seed, -1, h); M.idx.push(i0, i1, i2);
    };
    const P = (p, y) => [p[0], y, p[1]]; const R0 = P(r0, top + rh), R1 = P(r1, top + rh);
    tri(P(p0, top), P(p1, top), R1); tri(P(p0, top), R1, R0); tri(P(p2, top), P(p3, top), R0); tri(P(p2, top), R0, R1);
    tri(P(p1, top), P(p2, top), R1); tri(P(p3, top), P(p0, top), R0);
    return;
  }
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const base = M.n; for (const [x, z] of poly) M.v(x, top, z, 0, 1, 0, roof, 0, 0, seed, -1, h);
  const P = M.pos; for (const [i, j, k] of tris) { // keep whichever winding faces +y
    const a = (base + i) * 3, b = (base + j) * 3, c = (base + k) * 3; const ny = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]);
    if (ny >= 0) M.idx.push(base + i, base + j, base + k); else M.idx.push(base + i, base + k, base + j);
  }
}

// ---------- facade material ----------
let facadeMat = null;
// Why: the sky PMREM carries the HDR sun disk and scene.environmentIntensity overrides material.envMapIntensity for
// scene.environment, so walls lit by it read as pale sky blue; the layer binds the map itself at this fraction.
const ENV_K = 0.22;
/** One shared material: windows, floor slabs and shop fronts are drawn in the shader from the facade coordinates. */
function facadeMaterial() {
  if (facadeMat) return facadeMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, emissive: 0xffd9a0, emissiveIntensity: 0 });
  m.userData.night = 1.25; m.name = 'osm-facade';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec2 fuv; attribute vec3 fsd; varying vec2 vFuv; varying vec3 vFsd;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFuv = fuv; vFsd = fsd;');
    sh.fragmentShader = 'varying vec2 vFuv; varying vec3 vFsd; float wWin; float wLit;\nfloat h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        wWin = 0.0; wLit = 0.0;
        float kind = floor(vFsd.y + 0.5), H = vFsd.z, seed = vFsd.x;
        if (kind >= 0.0 && kind < 4.5 && vFuv.y > 0.0) {
          // per-kind grid: floor height, bay width, window width/height, sill
          float FH = 3.2, BW = 3.0, WW = 1.5, WH = 1.6, SL = 0.9;
          if (kind > 0.5 && kind < 1.5) { FH = 3.9; BW = 1.5; WW = 1.38; WH = 2.9; SL = 0.45; }
          else if (kind > 1.5 && kind < 2.5) { FH = 2.9; BW = 4.2; WW = 1.6; WH = 1.3; SL = 1.0; }
          else if (kind > 2.5 && kind < 3.5) { FH = 3.5; BW = 3.3; WW = 1.25; WH = 2.2; SL = 0.75; }
          else if (kind > 3.5) { FH = 6.0; BW = 6.0; WW = 4.5; WH = 0.9; SL = 4.2; }
          FH += (seed - 0.5) * 0.4; BW += (fract(seed * 7.3) - 0.5) * 0.6;
          float fl = floor(vFuv.y / FH), fv = fract(vFuv.y / FH) * FH, bx = floor(vFuv.x / BW), fu = fract(vFuv.x / BW) * BW;
          bool shop = (kind < 0.5 || kind > 2.5 && kind < 3.5) && fl < 0.5 && H > 9.0 && fract(seed * 13.1) < 0.55;
          float ww = shop ? BW - 0.5 : WW, sl = shop ? 0.35 : SL, wh = shop ? FH - 0.9 : WH;
          float inWin = step(abs(fu - BW * 0.5), ww * 0.5) * step(sl, fv) * step(fv, sl + wh);
          inWin *= step(vFuv.y, H - 0.7); // parapet stays solid
          // far away a bay shrinks below a pixel: fade the grid to its average glass coverage so it doesn't shimmer
          vec2 fw = fwidth(vFuv);
          float detail = 1.0 - smoothstep(0.2, 0.55, max(fw.x / BW, fw.y / FH));
          float cover = (ww / BW) * (wh / FH) * step(vFuv.y, H - 0.7);
          inWin = mix(cover, inWin, detail);
          wWin = inWin;
          float slab = (kind > 0.5 && kind < 1.5) ? step(fv, 0.9) : step(fv, 0.18) * 0.6;
          diffuseColor.rgb *= 1.0 - slab * 0.18;
          vec3 glassC = mix(vec3(0.10, 0.13, 0.16), vec3(0.20, 0.27, 0.32), fract(seed * 3.7));
          if (kind > 0.5 && kind < 1.5) glassC = mix(vec3(0.16, 0.24, 0.30), vec3(0.30, 0.36, 0.40), fract(seed * 5.1));
          diffuseColor.rgb = mix(diffuseColor.rgb, glassC, inWin);
          float r = h21(vec2(bx + seed * 97.0, fl + seed * 13.0));
          // far: the average glow of lit bays, varied per building; a flat 0.32 made distant glass towers read as solid
          // glowing slabs at night (Tokyo). 0.42 lit x 0.775 mean brightness ~ 0.33 up close, so ~0.12-0.3 far is in line.
          float farLit = inWin * mix(0.12, 0.30, fract(seed * 11.3)) * (kind > 0.5 && kind < 1.5 ? 0.12 : 1.0);
          // glass towers: offices at night keep far fewer bays lit, and their dense small bays alias into a solid glow
          float litP = shop ? 0.85 : (kind > 0.5 && kind < 1.5 ? 0.16 : 0.42);
          wLit = mix(farLit, inWin * step(r, litP) * (0.55 + 0.45 * fract(r * 17.0)), detail);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.18, wWin);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= wLit;');
  };
  m.customProgramCacheKey = () => 'osm-facade-6';
  return (facadeMat = m);
}

// ---------- spatial hash for road clearance ----------
class SegGrid {
  constructor(cell = 25) { this.c = cell; this.m = new Map(); }
  add(ax, az, bx, bz, w) {
    const s = [ax, az, bx, bz, w]; const c = this.c;
    const x0 = Math.floor((Math.min(ax, bx) - w) / c), x1 = Math.floor((Math.max(ax, bx) + w) / c), z0 = Math.floor((Math.min(az, bz) - w) / c), z1 = Math.floor((Math.max(az, bz) + w) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 100003 + j; let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(s); }
  }
  // distance from (x,z) to the nearest road edge (negative = on the road); Infinity when no road is near
  clear(x, z) {
    const a = this.m.get(Math.floor(x / this.c) * 100003 + Math.floor(z / this.c)); if (!a) return Infinity; let best = Infinity;
    for (const [ax, az, bx, bz, w] of a) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - w / 2; if (d < best) best = d; }
    return best;
  }
}
/**
 * Does a footprint overlap an axis-aligned box (x0..x1, z0..z1)? Vertex in box, box corner in polygon, or edge crossing.
 * @param {number[][]} p @return {boolean}
 * Time: O(n) / Space: O(1)
 */
function polyHitsBox(p, x0, z0, x1, z1) {
  for (const [x, z] of p) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) if (pip(x, z, p)) return true;
  const cross = (ax, az, bx, bz, cx, cz, dx, dz) => { const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
  const E = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length]; for (const e of E) if (cross(ax, az, bx, bz, ...e)) return true; }
  return false;
}
const pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

/**
 * Build the OSM layer for a mounted-to-be landmark.
 * @param {{data:object, cfg:object, country:string, result:object, renderer:THREE.WebGLRenderer, focus?:THREE.Box3}} o
 * @return {{group:THREE.Group, stats:object}|null}
 * Time: O(B·v + R·s) for B buildings with v vertices and R road segments / Space: O(output geometry)
 */
export function osmLayer({ data, cfg, country, result, renderer }) {
  if (!data || !data.b) return null;
  const t0 = performance.now();
  const region = REGION[cfg.region || COUNTRY_REGION[country] || 'asia'];
  const { tx, center } = placement(data, cfg); const Rz = data.radius;
  const root = result.group; const F = result.focus || new THREE.Box3().setFromObject(root);
  const regions = cityRegions(); setOsmZone(null);
  // keep the landmark and whatever the author modelled around it: no OSM inside the focus box + margin, and
  // where the scene used generic city, only where that city was allowed
  const fx0 = F.min.x - 35, fx1 = F.max.x + 35, fz0 = F.min.z - 35, fz1 = F.max.z + 35;
  const keepOut = cfg.keep ?? 0; // optional extra radius (m) of hand-made surroundings around the origin
  const allowed = (x, z) => !(x > fx0 && x < fx1 && z > fz0 && z < fz1) && Math.hypot(x, z) > keepOut && (!regions.length || regions.some((f) => f(x, z)));
  const half = Rz + 120;
  const isVeg = (o) => o.userData.veg || o.parent?.userData.veg; const isGround = (o) => o.userData.terrain || o.userData.cityGround;
  const S = heightMap(renderer, root, (o) => !isVeg(o) && !isGround(o) && !o.userData.filler, center[0], center[1], half);
  const G = heightMap(renderer, root, (o) => isGround(o), center[0], center[1], half);
  const hasEngineGround = !('ground' in result) || !!result.ground; const waterY = result.water ? (result.water.y ?? 0) : null;
  /** ground height at a point, or null where the scene has no land (open water / void) */
  const groundAt = (x, z) => {
    const g = G.get(x, z); if (g != null) return g;
    const s = S.get(x, z); if (s != null && s < 2.5 && (waterY == null || s > waterY + 0.3)) return s; // plazas / flat slabs count as ground
    return hasEngineGround ? 0 : null;
  };
  const occupied = (x, z, g) => { const s = S.get(x, z); return s != null && s > g + 2.2; };

  const water = (data.w || []).map((f) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push(tx(f[i], f[i + 1])); return p; });
  const parks = (data.p || []).map((f) => { const p = []; for (let i = 0; i < f.length; i += 2) p.push(tx(f[i], f[i + 1])); return p; });
  const inWater = (x, z) => water.some((p) => pip(x, z, p));

  const M = new Mesher(); const fac = facadeMaterial(); const R = rng(9173 + Math.round(center[0] * 7 + center[1] * 13));
  // real façades sit around 0.2–0.4 linear albedo; OSM colour tags and pale palettes would glow white in the sun
  const col = (hex, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k * 0.85); const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; return l > 0.5 ? c.multiplyScalar(0.5 / l) : c; };
  const foot = []; // footprints we placed: [minx, minz, maxx, maxz, poly]
  const FG = new Map(), FC = 30; // spatial grid over those footprints (tree clearing and fill overlap tests stay O(1) per query)
  const fgAdd = (f) => { for (let i = Math.floor(f[0] / FC); i <= Math.floor(f[2] / FC); i++) for (let j = Math.floor(f[1] / FC); j <= Math.floor(f[3] / FC); j++) { const k = i * 100003 + j; let a = FG.get(k); if (!a) FG.set(k, (a = [])); a.push(f); } };
  const near = (x, z) => FG.get(Math.floor(x / FC) * 100003 + Math.floor(z / FC)) || [];
  const stats = { osm: 0, skippedScene: 0, skippedZone: 0, fill: 0, roads: 0, box: [fx0, fz0, fx1, fz1].map(Math.round) };
  const zoneOK = (x, z) => Math.hypot(x - center[0], z - center[1]) <= Rz;

  const inFoot = (x, z) => near(x, z).some(([x0, z0, x1, z1, p]) => x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1 && pip(x, z, p));
  // --- keep the opening view clear -----------------------------------------------------------------------------
  // Why: real cities put tall blocks between the default camera and the landmark (Brandenburg Gate on a phone was
  // hidden behind a 6-storey OSM block). Model the sight line from the authored camera (and from the farther phone
  // pull-back) to the lower third of the landmark, and leave out any footprint that would rise into it.
  const cam = result.camera || {}; const fs = F.getSize(new THREE.Vector3()), fc = F.getCenter(new THREE.Vector3());
  const views = [cam, cam.portrait ? { ...cam, ...cam.portrait } : null].filter(Boolean);
  const sight = views.flatMap((cv) => {
    const az = THREE.MathUtils.degToRad(cv.az ?? 35), el = THREE.MathUtils.degToRad(cv.el ?? 18);
    const T = cv.target ? new THREE.Vector3(...cv.target) : new THREE.Vector3(fc.x, fs.y * 0.38, fc.z);
    const dist = cv.dist || Math.max(fs.x, fs.y, fs.z) * 0.6 * 2.6;
    // authored az: mirrorNorth() turns it into 180 - az in the z-south world, which is +cos(az) back in this z-north frame
    const dx = Math.sin(az) * Math.cos(el), dz = Math.cos(az) * Math.cos(el), dy = Math.sin(el);
    const aimY = Math.min(T.y, F.min.y + fs.y * 0.3);
    return [1, 2.2].map((k) => ({ cx: T.x + dx * dist * k, cz: T.z + dz * dist * k, cy: T.y + dy * dist * k, tx: T.x, tz: T.z, ty: aimY, half: Math.max(fs.x, fs.z) * 0.5 + 6 }));
  });
  /** @return {boolean} true when a footprint rising to `top` would cut a sight line. Time: O(views · vertices) */
  const blocksView = (poly, top) => sight.some((v) => {
    const ux = v.tx - v.cx, uz = v.tz - v.cz, L = Math.hypot(ux, uz) || 1;
    return poly.some(([x, z]) => {
      const t = ((x - v.cx) * ux + (z - v.cz) * uz) / (L * L); if (t <= 0.02 || t >= 1) return false;
      const lat = Math.abs((x - v.cx) * uz - (z - v.cz) * ux) / L; if (lat > v.half * t + 4) return false; // wedge widens toward the landmark
      return top > v.cy + (v.ty - v.cy) * t;
    });
  });
  const place = (poly, h, mh, t, colour, roofShape, isFill) => {
    // sample the footprint: centroid + vertices (pulled 0.6 m inward) for the scene and ground checks
    const [cx, cz] = centroidOf(poly); const pts = [[cx, cz], ...poly.map(([x, z]) => [x + (cx - x) * Math.min(0.6 / (Math.hypot(cx - x, cz - z) || 1), 0.5), z + (cz - z) * Math.min(0.6 / (Math.hypot(cx - x, cz - z) || 1), 0.5)])];
    // a big footprint can straddle the landmark with every sampled point outside it: test the whole outline
    if (polyHitsBox(poly, fx0, fz0, fx1, fz1)) { stats.skippedZone++; return false; }
    let gmin = Infinity, gmax = -Infinity;
    for (const [x, z] of pts) {
      if (!zoneOK(x, z) || !allowed(x, z)) { stats.skippedZone++; return false; }
      const g = groundAt(x, z); if (g == null) { stats.skippedZone++; return false; }
      if (occupied(x, z, g)) { stats.skippedScene++; return false; }
      gmin = Math.min(gmin, g); gmax = Math.max(gmax, g);
    }
    // Edge case: the height map has ~2 m texels and the samples above sit 0.6 m inside the outline, so on slopes the
    // real corners can be higher (roof sinks into the hill) or lower (wall foot hangs in the air) than sampled:
    // stretch the base up and the wall foot down to the ground found around each real corner
    // Edge case: the samples sit 0.6 m inside the outline, so a corner can still reach under a modelled structure
    // (Taj Mahal: a corner under the raised forecourt terrace); test the real corners against the scene too
    // (the height map's ~2 m texels can step over a thin modelled wall, so look a texel around each corner)
    for (const [x, z] of poly) for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (occupied(x + dx, z + dz, gmin)) { stats.skippedScene++; return false; }
    let gfoot = gmin;
    for (const [x, z] of poly) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const g = groundAt(x + dx, z + dz); const sl = S.get(x + dx, z + dz); if (sl != null && sl < gfoot && gmin - sl <= 12) gfoot = sl; /* sunken plaza / embankment step under an overhanging corner */ if (g == null && waterY != null && gmin - waterY <= 12) gfoot = Math.min(gfoot, waterY - 0.5); /* corner over the river: the wall goes down into the water like a quay */ if (g == null) continue; if (Math.abs(g - gmin) > 12) { stats.skippedZone++; return false; } /* a corner on a cliff or terrace edge (Taj Mahal riverside plinth): leave it out */ gmax = Math.max(gmax, g); gfoot = Math.min(gfoot, g); }
    // Edge case: the scene's terrain continues under its water (sea bed, tidal flat); a footprint whose ground is all
    // below the water line would be a drowned house, so leave it out (piers/over-water halls are modelled by hand)
    if (waterY != null && gmax < waterY + 0.3) { stats.skippedZone++; return false; }
    if (gmax - gmin > 12) { stats.skippedZone++; return false; } // cliff edge: the scene's terrain disagrees with OSM, leave it
    const a = Math.abs(areaOf(poly)); const kind = isFill ? region.kind : facadeKind(t, h, a, region);
    let wall = col(colour && /^#?[0-9a-f]{6}$/i.test(colour.replace('#', '')) ? '#' + colour.replace('#', '') : region.walls[Math.floor(R() * region.walls.length)], 0.92 + R() * 0.16);
    if (kind === 1) wall = col('#8f9aa3', 0.9 + R() * 0.2);
    const roof = col(roofShape ? region.roofs[Math.floor(R() * region.roofs.length)] : '#8c8a86', 0.85 + R() * 0.2);
    if (blocksView(poly, gmax + h)) { stats.skippedView = (stats.skippedView || 0) + 1; return false; }
    extrude(M, poly, gmax + mh, gfoot - 0.4, h - mh, wall, roof, R(), kind, roofShape);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of poly) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const f = [x0, z0, x1, z1, poly]; foot.push(f); fgAdd(f); return true;
  };

  for (const b of data.b) {
    if (b.n) continue; // the landmark itself: the scene models it
    const poly = []; for (let i = 0; i < b.p.length; i += 2) poly.push(tx(b.p[i], b.p[i + 1]));
    if (poly.length < 3) continue; if (areaOf(poly) < 0) poly.reverse();
    const h = heightOf(b, region, R, Math.abs(areaOf(poly))); if (h <= (b.mh || 0) + 0.5) continue;
    const rs = /^(gabled|hipped|pyramidal|half-hipped|gambrel|mansard)$/.test(b.rs || '') ? (b.rs === 'gabled' ? 'gabled' : 'hipped') : ((/^(house|detached|semidetached_house|bungalow|farm|cabin)$/.test(b.t) && region !== REGION.america && region !== REGION.arid && region !== REGION.gulf) ? 'hipped' : null);
    if (place(poly, h, b.mh || 0, b.t, b.c, rs && h < 14 ? rs : null, false)) stats.osm++;
  }

  // ---- roads: ribbons laid on the ground (only where the zone may change the scene) ----
  const seg = new SegGrid(30); const rp = [], ri = [], rc = []; let rn = 0;
  const roadCol = (k) => (/^(footway|path|pedestrian|steps|cycleway|track)$/.test(k) ? [0.55, 0.53, 0.5] : /^(service|living_street)$/.test(k) ? [0.25, 0.25, 0.26] : [0.17, 0.17, 0.18]);
  for (const [k, w, br, f] of data.r || []) {
    const pts = []; for (let i = 0; i < f.length; i += 2) pts.push(tx(f[i], f[i + 1]));
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; seg.add(ax, az, bx, bz, w);
      if (br !== 0) continue; // bridges and tunnels: the scene's own water/terrain decides; don't paint them on the ground
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue; const n = Math.max(1, Math.ceil(L / 12));
      const nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2; const c = roadCol(k);
      for (let s = 0; s < n; s++) {
        const xa = ax + (bx - ax) * s / n, za = az + (bz - az) * s / n, xb = ax + (bx - ax) * (s + 1) / n, zb = az + (bz - az) * (s + 1) / n, mx = (xa + xb) / 2, mz = (za + zb) / 2;
        if (!zoneOK(mx, mz) || !allowed(mx, mz)) continue; const g = groundAt(mx, mz); if (g == null || occupied(mx, mz, g)) continue;
        const ga = groundAt(xa, za) ?? g, gb = groundAt(xb, zb) ?? g; const lift = /^(footway|path|steps)$/.test(k) ? 0.07 : 0.1;
        rp.push(xa + nx, ga + lift, za + nz, xa - nx, ga + lift, za - nz, xb - nx, gb + lift, zb - nz, xb + nx, gb + lift, zb + nz); for (let q = 0; q < 4; q++) rc.push(...c);
        ri.push(rn, rn + 2, rn + 1, rn, rn + 3, rn + 2); rn += 4; stats.roads++;
      }
    }
  }

  // ---- procedural blocks where OSM has streets but no buildings (sparse mapping), never on roads/water/parks/scene ----
  // Why: filler stands in for missing blocks of a real town; where OSM maps almost no buildings at all (Stonehenge,
  // Golden Gate, Liberty Island) the place is countryside or parkland, and filler grew a town around the stones
  if (cfg.fill === true || (cfg.fill !== false && data.b.length >= 150)) {
    const cell = 60, occ = new Set();
    for (const [x0, z0, x1, z1] of foot) for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) occ.add(i * 100003 + j);
    const lot = 17; const n = Math.ceil(Rz / lot);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = center[0] + i * lot + (R() - 0.5) * 3, z = center[1] + j * lot + (R() - 0.5) * 3;
      if (occ.has(Math.floor(x / cell) * 100003 + Math.floor(z / cell))) continue; // this block already has real buildings
      const cl = seg.clear(x, z); if (!(cl > 7 && cl < 45)) continue; // fronts a street, but not on it (no streets = countryside: leave it)
      if (inWater(x, z) || parks.some((p) => pip(x, z, p))) continue;
      const w = 8 + R() * 4, d = 8 + R() * 4, a = Math.atan2(...(() => { // align the lot with the nearest street
        let best = null, bd = Infinity; const arr = seg.m.get(Math.floor(x / seg.c) * 100003 + Math.floor(z / seg.c)) || [];
        for (const s of arr) { const [ax, az, bx, bz] = s; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); const dd = Math.hypot(x - ax - dx * t, z - az - dz * t); if (dd < bd) { bd = dd; best = [dz, dx]; } }
        return best || [0, 1]; })());
      const ca = Math.cos(a), sa = Math.sin(a); const poly = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * ca - v * sa, z + u * sa + v * ca]);
      if (poly.some(([px, pz]) => seg.clear(px, pz) < 2.5) || [[x, z], ...poly].some(([px, pz]) => near(px, pz).some(([a0, b0, a1, b1]) => px > a0 - 1.5 && px < a1 + 1.5 && pz > b0 - 1.5 && pz < b1 + 1.5))) continue;
      // filler stands for an ordinary street-front building, sized like a mid footprint (no surprise towers)
      const h = heightOf({ t: 'yes' }, region, R, 250);
      if (place(poly, h, 0, 'yes', null, null, true)) stats.fill++;
    }
  }

  const group = new THREE.Group(); group.name = 'osm';
  if (M.n) {
    const mesh = new THREE.Mesh(M.geometry(), fac); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'osm-buildings';
    // Why: the sky PMREM carries the HDR sun disk, and scene.environmentIntensity overrides material.envMapIntensity
    // for scene.environment; with it, every wall reads as pale sky blue. Bind the environment as the material's own
    // map each frame (the engine rebuilds it when the time of day changes) so a lower intensity applies.
    mesh.onBeforeRender = (r, scene) => { if (fac.envMap !== scene.environment) { if (!fac.envMap) fac.needsUpdate = true; fac.envMap = scene.environment; } fac.envMapIntensity = scene.environmentIntensity * ENV_K; };
    group.add(mesh);
  }
  if (rn) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(rp.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ri);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'osm-roads'; group.add(m);
  }
  // parks: a few trees, never inside a building we placed
  const tp = [];
  for (const p of parks) {
    const a = Math.abs(areaOf(p)); let k = Math.min(400, Math.floor(a / 260)); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let tries = 0; k > 0 && tries < k * 6 && tp.length < 2500; tries++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (!pip(x, z, p) || !zoneOK(x, z) || !allowed(x, z) || seg.clear(x, z) < 1.5 || inFoot(x, z)) continue;
      const g = groundAt(x, z); if (g == null || occupied(x, z, g)) continue; tp.push([x, g, z]); k--;
    }
  }
  if (tp.length) group.add(trees(tp, { kind: 'broadleaf', scale: 1.1, seed: 77 }));
  // the scene's own trees that now stand inside an OSM building: shrink them away
  root.traverse((o) => {
    if (!o.isInstancedMesh || !(o.userData.veg)) return; const m = new THREE.Matrix4(), p = new THREE.Vector3(); let ch = false;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (inFoot(p.x, p.z)) { m.makeScale(0, 0, 0); o.setMatrixAt(i, m); ch = true; } }
    if (ch) o.instanceMatrix.needsUpdate = true;
  });
  stats.ms = Math.round(performance.now() - t0); stats.tris = M.idx.length / 3; stats.verts = M.n;
  group.userData.stats = stats; group.userData.osm = true;
  return { group, stats };
}
