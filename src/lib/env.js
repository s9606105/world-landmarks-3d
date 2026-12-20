// Surroundings: procedural city blocks, trees, terrain with height/slope-blended materials, people for scale.
import * as THREE from 'three';
import { Builder } from './geo.js';
import * as M from './mat.js';
import * as T from './tex.js';
import { rng, fbm2 } from './noise.js';

// ---- OSM zone hooks (set by main.js around a landmark's build) ----
// While a zone is set, city() leaves the zone to the OSM layer (no filler lots inside it) and records where it would have
// built, so the OSM layer only goes where the scene author allowed generic city (never onto hand-made surroundings).
let ZONE = null; const REGIONS = [];
export function setOsmZone(z) { ZONE = z; REGIONS.length = 0; }
export function cityRegions() { return REGIONS.slice(); }

// Procedural city: buildings between rInner and rOuter on a street grid, skipping `exclude(x,z)` areas.
export function city({ rInner = 150, rOuter = 900, block = 70, street = 22, seed = 1, hMin = 12, hMax = 90, tallChance = 0.08, tallMax = 220, styles = null, exclude = null, groundKind = 'asphalt', density = 0.85, center = [0, 0], groundMask = null, heightAt = null } = {}) {
  const R = rng(seed); const b = new Builder();
  REGIONS.push((x, z) => { const d = Math.hypot(x - center[0], z - center[1]); return d >= rInner && d <= rOuter * 1.15 && !(exclude && exclude(x, z)) && !(groundMask && !groundMask(x, z)); });
  const inZone = (x, z) => ZONE && Math.hypot(x - ZONE.x, z - ZONE.z) < ZONE.r;
  const mats = styles || [
    M.curtain({ glass: '#6c8794', spandrel: '#3c4a52', frame: '#b8bcbf', floorH: 3.8, panelW: 1.5, seed: seed + 1 }),
    M.curtain({ glass: '#4a6070', spandrel: '#2a3338', frame: '#2a2d30', floorH: 3.6, panelW: 2, seed: seed + 2 }),
    M.windows({ wall: '#a89f90', glass: '#26313a', floorH: 3.3, bayW: 3.2, winW: 1.9, winH: 1.9, seed: seed + 3 }),
    M.windows({ wall: '#8f8d88', glass: '#2a3540', floorH: 3.2, bayW: 2.8, winW: 1.6, winH: 1.8, seed: seed + 4 }),
    M.windows({ wall: '#c4b8a2', glass: '#222b33', floorH: 3.0, bayW: 3.0, winW: 2.0, winH: 1.6, seed: seed + 5 }),
    M.windows({ wall: '#7d7f82', glass: '#1f2830', frame: '#9a9a9a', floorH: 3.4, bayW: 2.4, winW: 1.8, winH: 2.2, seed: seed + 6 }),
  ];
  const roofMat = M.concrete('#8f8c86');
  for (const m of mats) m.envMapIntensity = Math.min(m.envMapIntensity, 0.55); // keep distant blocks from washing out under the sky
  const pitch = block + street; const n = Math.ceil(rOuter / pitch);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const cx = center[0] + i * pitch, cz = center[1] + j * pitch; const d = Math.hypot(cx - center[0], cz - center[1]);
    if (d < rInner || d > rOuter) continue;
    // subdivide block into 1-4 lots
    const lots = R() < 0.5 ? 1 : R() < 0.5 ? 2 : 4;
    const sub = lots === 1 ? [[0, 0, block, block]] : lots === 2 ? [[-block / 4, 0, block / 2 - 3, block], [block / 4, 0, block / 2 - 3, block]] : [[-block / 4, -block / 4, block / 2 - 3, block / 2 - 3], [block / 4, -block / 4, block / 2 - 3, block / 2 - 3], [-block / 4, block / 4, block / 2 - 3, block / 2 - 3], [block / 4, block / 4, block / 2 - 3, block / 2 - 3]];
    for (const [ox, oz, w0, d0] of sub) {
      if (R() > density) continue;
      const x = cx + ox, z = cz + oz; if ((exclude && exclude(x, z)) || inZone(x, z)) continue;
      const fall = 1 - Math.min(1, (d - rInner) / (rOuter - rInner)) * 0.5;
      let h = (hMin + R() * (hMax - hMin)) * fall; if (R() < tallChance) h = hMax + R() * (tallMax - hMax);
      const w = w0 * (0.7 + R() * 0.3), dd = d0 * (0.7 + R() * 0.3);
      const mat = h > 60 ? mats[Math.floor(R() * 2)] : mats[2 + Math.floor(R() * (mats.length - 2))];
      // on real terrain: stand on the lowest corner, rise by the slope so the roofline stays level
      let y0 = 0;
      if (heightAt) { let lo = Infinity, hi = -Infinity; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const y = heightAt(x + sx * w / 2, z + sz * dd / 2); lo = Math.min(lo, y); hi = Math.max(hi, y); } y0 = lo - 0.4; h += hi - lo; }
      b.box(mat, w, h, dd, x, y0, z);
      b.box(roofMat, w * 0.98, 0.6, dd * 0.98, x, y0 + h, z);
      if (h > 40 && R() < 0.6) b.box(roofMat, w * 0.3, 3 + R() * 4, dd * 0.3, x + (R() - 0.5) * w * 0.4, y0 + h + 0.6, z + (R() - 0.5) * dd * 0.4);
      if (h > 50 && R() < 0.4) { const h2 = h * (0.2 + R() * 0.3); b.box(mat, w * 0.7, h2, dd * 0.7, x, y0 + h + 0.6, z); }
    }
  }
  const g = b.finish(); g.traverse((o) => { if (o.isMesh) o.userData.filler = true; });
  // streets
  if (groundKind) {
    const sMat = streetMaterial(pitch, street); const S = rOuter * 2.2;
    if (groundMask) {
      // only street tiles where the mask allows (keeps water / hills clear)
      const pos = [], uvs = [], idx = []; const c = pitch; const m = Math.ceil(rOuter * 1.05 / c);
      for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) {
        const x0 = center[0] + (i - 0.5) * c, z0 = center[1] + (j - 0.5) * c;
        if (Math.hypot(x0 + c / 2 - center[0], z0 + c / 2 - center[1]) > rOuter * 1.05 || !groundMask(x0 + c / 2, z0 + c / 2)) continue;
        const k = pos.length / 3;
        for (const [x, z] of [[x0, z0], [x0 + c, z0], [x0 + c, z0 + c], [x0, z0 + c]]) { pos.push(x, heightAt ? heightAt(x, z) + 0.3 : 0.03, z); uvs.push(x, -z); }
        idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 2);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setIndex(idx);
      const mm = new THREE.Mesh(geo, sMat); mm.receiveShadow = true; mm.userData.cityGround = true; g.add(mm); return g;
    }
    const plane = new THREE.PlaneGeometry(S, S); plane.rotateX(-Math.PI / 2);
    const uv = plane.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * S + center[0], (uv.getY(i) - 0.5) * S - center[1]);
    const m = new THREE.Mesh(plane, sMat); m.position.set(center[0], 0.03, center[1]); m.receiveShadow = true; m.userData.cityGround = true; g.add(m);
  }
  return g;
}
// street grid texture: asphalt roads + concrete sidewalks/lots, aligned to the city grid
function streetMaterial(pitch, street) {
  const N = 512;
  const set = T.paint('streets' + pitch + '|' + street, N, pitch, (x, y, o) => {
    const u = x / N * pitch, v = y / N * pitch; const du = Math.min(u, pitch - u), dv = Math.min(v, pitch - v);
    const half = street / 2; const road = du < half || dv < half;
    const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    if (road) {
      const lane = (Math.abs(du - half / 2) < 0.12 && dv > half) || (Math.abs(dv - half / 2) < 0.12 && du > half);
      const center = (du < 0.15 && dv > half) || (dv < 0.15 && du > half);
      const zebra = (du < half && dv < half + 4 && dv > half && Math.floor(u * 1.2) % 2 === 0) || (dv < half && du < half + 4 && du > half && Math.floor(v * 1.2) % 2 === 0);
      if (center) { o.r = 0.75; o.g = 0.6; o.b = 0.15; o.rough = 0.6; o.h = 0.5; }
      else if (lane || zebra) { o.r = o.g = o.b = 0.72; o.rough = 0.6; o.h = 0.5; }
      else { const k = 0.16 + Math.abs(n) * 0.04; o.r = o.g = k; o.b = k * 1.05; o.rough = 0.92; o.h = 0.4 + Math.abs(n) * 0.2; }
    } else if (du < half + 4 || dv < half + 4) { const k = 0.55 + Math.abs(n) * 0.05; o.r = k; o.g = k * 0.98; o.b = k * 0.94; o.rough = 0.85; o.h = 0.7; }
    else { o.r = 0.42; o.g = 0.44; o.b = 0.4; o.rough = 0.9; o.h = 0.6; }
  }, { normalStrength: 1 });
  return M.fromSet(set, { metalness: 0 });
}

// Instanced trees. kind: 'broadleaf' | 'conifer' | 'palm' | 'cypress' | 'sakura'
export function trees(points, { kind = 'broadleaf', scale = 1, seed = 2, color = null } = {}) {
  const R = rng(seed); const g = new THREE.Group();
  const trunkMat = M.plain(kind === 'palm' ? 0x8a7458 : 0x4b3a2a, { roughness: 0.95 });
  const leafCol = color ?? { broadleaf: 0x3e6b2c, conifer: 0x27482a, palm: 0x4f7a32, cypress: 0x2d4a2a, sakura: 0xf2b8c8 }[kind];
  const leafMat = M.plain(leafCol, { roughness: 0.9, flat: true });
  let trunk, crown;
  if (kind === 'conifer') { trunk = new THREE.CylinderGeometry(0.15, 0.25, 3, 6); trunk.translate(0, 1.5, 0); crown = new THREE.ConeGeometry(2.2, 8, 8, points.length > 2500 ? 2 : 3); crown.translate(0, 6.5, 0); jitter(crown, 0.25, R); }
  else if (kind === 'cypress') { trunk = new THREE.CylinderGeometry(0.12, 0.2, 1.5, 6); trunk.translate(0, 0.75, 0); crown = new THREE.SphereGeometry(1, 8, 10); crown.scale(1.1, 5, 1.1); crown.translate(0, 6, 0); jitter(crown, 0.12, R); }
  else if (kind === 'palm') { trunk = new THREE.CylinderGeometry(0.18, 0.3, 9, 7); trunk.translate(0, 4.5, 0); crown = palmCrown(); crown.translate(0, 9, 0); }
  else { trunk = new THREE.CylinderGeometry(0.2, 0.32, 3.2, 6); trunk.translate(0, 1.6, 0); crown = new THREE.IcosahedronGeometry(2.6, points.length > 2500 ? 1 : 2); /* Why: big forests dominate the triangle budget (main + shadow pass) */ crown.scale(1, 0.85, 1); crown.translate(0, 4.8, 0); jitter(crown, 0.45, R); }
  const n = points.length; const ti = new THREE.InstancedMesh(trunk, trunkMat, n), ci = new THREE.InstancedMesh(crown, leafMat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  points.forEach(([x, y, z], i) => { const k = scale * (0.75 + R() * 0.5); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); s.set(k, k * (0.85 + R() * 0.3), k); p.set(x, y, z); m.compose(p, q, s); ti.setMatrixAt(i, m); ci.setMatrixAt(i, m); c.set(leafCol).offsetHSL((R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.12); ci.setColorAt(i, c); });
  for (const im of [ti, ci]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
  g.add(ti, ci); g.userData.veg = true; ti.userData.veg = ci.userData.veg = true; return g;
}
function jitter(geo, amt, R) { const p = geo.attributes.position; const map = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!map.has(k)) map.set(k, [(R() - 0.5) * amt * 2, (R() - 0.5) * amt * 2, (R() - 0.5) * amt * 2]); const d = map.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } geo.computeVertexNormals(); }
function palmCrown() { const parts = []; for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(0.9, 5, 1, 6); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j) + 2.5; p.setY(j, y); p.setZ(j, -0.08 * y * y); } g.rotateX(-0.9); g.rotateY(i / 9 * Math.PI * 2); parts.push(g); } const m = mergeG(parts); return m; }
function mergeG(list) { const pos = [], nor = [], idx = []; let off = 0; for (const g of list) { const gi = g.index ? g : g; const p = gi.attributes.position.array; pos.push(...p); g.computeVertexNormals(); nor.push(...g.attributes.normal.array); for (const k of gi.index.array) idx.push(k + off); off += gi.attributes.position.count; } const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out; }

// Scatter points in an annulus / polygon with rejection.
export function scatter(n, { r0 = 0, r1 = 100, seed = 3, test = null, y = 0, cx = 0, cz = 0, heightAt = null } = {}) {
  const R = rng(seed); const pts = []; let tries = 0;
  while (pts.length < n && tries < n * 30) { tries++; const a = R() * Math.PI * 2, r = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)); const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (test && !test(x, z)) continue; pts.push([x, heightAt ? heightAt(x, z) : y, z]); }
  return pts;
}
export function rowPoints(x0, z0, x1, z1, spacing, y = 0) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(L / spacing)); return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n]); }

// Terrain: heightFn(x,z) → y. Material blends grass/rock/snow by height & slope (layers optional).
// Height of the triangulated terrain() surface itself (not the smooth heightFn), so things placed on it never float
// over a steep cell. Mirrors PlaneGeometry's grid and diagonal (b-d) after rotateX(-90deg).
export function surfaceHeight({ size = 4000, seg = 256, heightFn, center = [0, 0] }) {
  const step = size / seg;
  return (x, z) => {
    const gx = (x - center[0] + size / 2) / step, gz = (z - center[1] + size / 2) / step;
    const ix = Math.min(seg - 1, Math.max(0, Math.floor(gx))), iz = Math.min(seg - 1, Math.max(0, Math.floor(gz)));
    const u = gx - ix, v = gz - iz, X = (i) => i * step - size / 2 + center[0], Z = (i) => i * step - size / 2 + center[1];
    const ha = heightFn(X(ix), Z(iz)), hb = heightFn(X(ix), Z(iz + 1)), hc = heightFn(X(ix + 1), Z(iz + 1)), hd = heightFn(X(ix + 1), Z(iz));
    return u + v <= 1 ? ha + (hd - ha) * u + (hb - ha) * v : hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
  };
}
export function terrain({ size = 4000, seg = 256, heightFn, layers = {}, center = [0, 0] }) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + center[0], z = p.getZ(i) + center[1]; p.setXYZ(i, x, heightFn(x, z), z); }
  geo.computeVertexNormals();
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
  const mat = terrainMaterial(layers);
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.castShadow = true; mesh.userData.terrain = true; return mesh;
}
// layers: { low: 'grass', mid: 'rock', high: 'snow', snowLine, snowBlend, rockSlope }
export function terrainMaterial({ low = 'grass', mid = 'rock', high = null, snowLine = 1e9, snowBlend = 100, rockSlope = 0.6, lowScale = 1, midScale = 1, snowSlope = 0.55, rockLine = 1e9 } = {}) {
  const A = T.natural(low), B = T.natural(mid), C = high ? T.natural(high) : null;
  const mat = new THREE.MeshStandardMaterial({ map: A.map, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.mapB = { value: B.map }; sh.uniforms.mapC = { value: (C || B).map };
    sh.uniforms.repA = { value: 1 / A.physical / lowScale }; sh.uniforms.repB = { value: 1 / B.physical / midScale }; sh.uniforms.repC = { value: 1 / (C || B).physical };
    sh.uniforms.snowLine = { value: snowLine }; sh.uniforms.snowSlope = { value: snowSlope }; sh.uniforms.rockLine = { value: rockLine }; sh.uniforms.snowBlend = { value: snowBlend }; sh.uniforms.rockSlope = { value: rockSlope };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNor;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz; vWNor = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNor; uniform sampler2D mapB; uniform sampler2D mapC; uniform float repA, repB, repC, snowLine, snowBlend, rockSlope, snowSlope, rockLine;')
      .replace('#include <map_fragment>', `
        vec2 wuv = vWPos.xz;
        vec3 ca = texture2D(map, wuv*repA).rgb * 0.6 + texture2D(map, wuv*repA*0.13).rgb*0.4;
        // triplanar for the rock layer: steep faces would otherwise smear the top-down projection into vertical streaks
        vec3 tw = pow(abs(normalize(vWNor)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
        vec3 cb = (texture2D(mapB, vWPos.xz*repB).rgb * 0.6 + texture2D(mapB, vWPos.xz*repB*0.11).rgb*0.4) * tw.y
                + (texture2D(mapB, vWPos.zy*repB).rgb * 0.6 + texture2D(mapB, vWPos.zy*repB*0.11).rgb*0.4) * tw.x
                + (texture2D(mapB, vWPos.xy*repB).rgb * 0.6 + texture2D(mapB, vWPos.xy*repB*0.11).rgb*0.4) * tw.z;
        vec3 cc = texture2D(mapC, wuv*repC).rgb;
        float slope = 1.0 - clamp(vWNor.y, 0.0, 1.0);
        float rock = smoothstep(rockSlope - 0.12, rockSlope + 0.08, slope);
        rock = max(rock, smoothstep(rockLine - 250.0, rockLine + 250.0, vWPos.y)); // above the vegetation line: bare rock / alpine desert
        vec3 col = mix(ca, cb, rock);
        float snow = smoothstep(snowLine - snowBlend, snowLine + snowBlend, vWPos.y + (sin(wuv.x*0.013 + sin(wuv.y*0.007)*2.0) + sin(wuv.y*0.017 + sin(wuv.x*0.009)*2.0) + 0.5*sin((wuv.x+wuv.y)*0.041))*0.2*snowBlend) * (1.0 - smoothstep(snowSlope, snowSlope + 0.3, slope));
        col = mix(col, cc, snow);
        diffuseColor.rgb *= col;`);
  };
  mat.map = A.map; // ensures USE_MAP + uv
  return mat;
}

// 1.75 m human for scale (simple figure).
export function person(color = 0x2d4f7a) {
  const g = new THREE.Group(); const skin = M.plain(0xd9b08c), cloth = M.plain(color), dark = M.plain(0x222222);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.85, 8), dark); legs.position.y = 0.43;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.62, 10), cloth); body.position.y = 1.16;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), skin); head.position.y = 1.62;
  g.add(legs, body, head); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}

// Height-field sampler helper for mountains: radial cone with noise.
export function coneHeight({ h, r, craterR = 0, craterDepth = 0, noise = 0.05, profile = 1.6, seed = 0, cx = 0, cz = 0 }) {
  return (x, z) => {
    const dx = x - cx, dz = z - cz; const d = Math.hypot(dx, dz); const t = Math.min(1, d / r);
    let y = h * Math.pow(1 - t, profile);
    const ang = Math.atan2(dz, dx);
    y *= 1 + fbm2(Math.cos(ang) * 3 + seed, Math.sin(ang) * 3 + t * 6, 5) * noise * 2;
    if (craterR && d < craterR * 1.2) { const c = Math.max(0, 1 - d / craterR); y -= craterDepth * c * c; }
    return y;
  };
}

// Polar-grid terrain: ring radii grow quadratically so detail concentrates near the centre (mountains).
/**
 * Exact height of the radialTerrain() mesh surface (what is actually drawn), not of heightFn: the mesh is linear
 * between samples tens of metres apart, so props seated with heightFn can hover over convex ridges.
 * @param {{rMax:number, rings:number, segs:number, power:number, center:number[], heightFn:(x:number,z:number)=>number}} o same values as radialTerrain()
 * @return {(x:number, z:number) => number} surface height (heightFn outside rMax)
 * Time: O(1) per query (4 heightFn calls) / Space: O(1)
 */
export function radialSurface({ rMax = 20000, rings = 220, segs = 360, heightFn, power = 2, center = [0, 0] }) {
  const vert = (i, j) => { if (i === 0) return [center[0], center[1]]; const r = rMax * Math.pow(i / rings, power), a = ((j % segs) + segs) % segs / segs * Math.PI * 2; return [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]; };
  const bary = (p, A, B, C) => { const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (!d) return null; const l1 = ((B[1] - C[1]) * (p[0] - C[0]) + (C[0] - B[0]) * (p[1] - C[1])) / d, l2 = ((C[1] - A[1]) * (p[0] - C[0]) + (A[0] - C[0]) * (p[1] - C[1])) / d; return [l1, l2, 1 - l1 - l2]; };
  const H = (V) => heightFn(V[0], V[1]);
  return (x, z) => {
    const dx = x - center[0], dz = z - center[1], r = Math.hypot(dx, dz); if (r >= rMax) return heightFn(x, z);
    const i = Math.min(rings - 1, Math.floor(Math.pow(r / rMax, 1 / power) * rings)); let a = Math.atan2(dz, dx); if (a < 0) a += Math.PI * 2;
    const j = Math.floor(a / (Math.PI * 2) * segs); const p = [x, z];
    const A = vert(i, j), B = vert(i, j + 1), C = vert(i + 1, j), D = vert(i + 1, j + 1);
    // Edge case: the chord between two ring vertices cuts inside the circle, so test both triangles and fall back
    for (const [P, Q, S] of (i === 0 ? [[A, D, C]] : [[A, B, C], [B, D, C]])) { const w = bary(p, P, Q, S); if (w && w[0] >= -1e-6 && w[1] >= -1e-6 && w[2] >= -1e-6) return w[0] * H(P) + w[1] * H(Q) + w[2] * H(S); }
    return Math.min(H(A), H(B), H(C), H(D));
  };
}

export function radialTerrain({ rMax = 20000, rings = 220, segs = 360, heightFn, layers = {}, power = 2, center = [0, 0] }) {
  const pos = [], idx = [];
  pos.push(center[0], heightFn(center[0], center[1]), center[1]);
  for (let i = 1; i <= rings; i++) {
    const r = rMax * Math.pow(i / rings, power);
    for (let j = 0; j < segs; j++) { const a = j / segs * Math.PI * 2; const x = center[0] + Math.cos(a) * r, z = center[1] + Math.sin(a) * r; pos.push(x, heightFn(x, z), z); }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j);
  for (let i = 1; i < rings; i++) { const a0 = 1 + (i - 1) * segs, b0 = 1 + i * segs; for (let j = 0; j < segs; j++) { const j1 = (j + 1) % segs; idx.push(a0 + j, a0 + j1, b0 + j, a0 + j1, b0 + j1, b0 + j); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const n = geo.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getY(i); if (s < 0) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } geo.computeVertexNormals(); }
  const uv = new Float32Array(pos.length / 3 * 2); for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3]; uv[i * 2 + 1] = pos[i * 3 + 2]; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, terrainMaterial(layers)); mesh.receiveShadow = true; mesh.castShadow = true; mesh.userData.terrain = true; return mesh;
}
