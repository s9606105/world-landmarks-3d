// In-page checks run by scripts/qa.mjs through page.evaluate. Each function must be self-contained
// (Playwright serialises it); the app exposes window.__engine and window.__THREE for this.

/**
 * Draw calls and triangles for one plain frame of the current scene (shadow pass included, post-processing excluded).
 * Why: the composer's final pass is a single full-screen triangle, so renderer.info after a normal frame says 1 / 1.
 * @return {{calls:number, tris:number}}
 * Time: O(scene) / Space: O(1)
 */
export function renderBudget() {
  const E = window.__engine, r = E.renderer;
  r.info.autoReset = false; r.info.reset(); r.setRenderTarget(null);
  r.shadowMap.needsUpdate = true; r.render(E.scene, E.camera);
  const out = { calls: r.info.render.calls, tris: r.info.render.triangles };
  r.info.autoReset = true; return out;
}

/**
 * OSM layer checks: (1) no OSM building covers the landmark's focus box, (2) building walls neither float above
 * nor sink below the scene's ground.
 * @return {{osm:boolean, stats?:object, intersect?:number, sampled?:number, float03?:number, float1?:number, sunk?:number, worst?:object[]}}
 * Time: O(R·T) for R probe rays over T OSM triangles / Space: O(R)
 */
export function osmCheck() {
  const E = window.__engine, THREE = window.__THREE; const root = E.current.group; root.updateMatrixWorld(true);
  let osm = null; root.traverse((o) => { if (o.name === 'osm') osm = o; });
  if (!osm) return { osm: false };
  const mesh = osm.getObjectByName('osm-buildings'); if (!mesh) return { osm: true, stats: window.__osm, intersect: 0, sampled: 0, float03: 0, float1: 0, sunk: 0, worst: [] };
  // Why: E.current.focus is in world space (the engine mirrors z for north-up scenes); the OSM layer is
  // authored in the group-local frame, so bring the box into the OSM group's own frame before probing.
  osm.updateMatrixWorld(true); const Fw = E.current.focus, F = new THREE.Box3();
  for (let i = 0; i < 8; i++) F.expandByPoint(osm.worldToLocal(new THREE.Vector3(i & 1 ? Fw.max.x : Fw.min.x, i & 2 ? Fw.max.y : Fw.min.y, i & 4 ? Fw.max.z : Fw.min.z)));
  const ray = new THREE.Raycaster();
  const toW = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(osm.matrixWorld);
  // (1) intersection: probe a 7×7 grid over the focus box (authoring frame) from above against the OSM buildings
  let intersect = 0;
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    const x = F.min.x + (F.max.x - F.min.x) * i / 6, z = F.min.z + (F.max.z - F.min.z) * j / 6;
    ray.set(toW(x, F.max.y + 2000, z), new THREE.Vector3(0, -1, 0)); ray.far = 1e5;
    if (ray.intersectObject(mesh, false).length) intersect++;
  }
  const P = mesh.geometry.attributes.position.array, U = mesh.geometry.attributes.fuv.array, S = mesh.geometry.attributes.fsd.array;
  for (let k = 0; k < P.length / 3; k++) { // any OSM vertex inside the focus box footprint is an intersection too
    const x = P[k * 3], z = P[k * 3 + 2]; if (x > F.min.x && x < F.max.x && z > F.min.z && z < F.max.z && P[k * 3 + 1] < F.max.y) { intersect++; break; }
  }
  // (2) float / sink: wall-foot vertices (fuv.y <= 0, wall kinds) probed downward against the scene's own surfaces
  const targets = []; root.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o !== mesh && !o.isInstancedMesh && !(o.userData.veg || o.parent?.userData.veg)) { let p = o, inOsm = false; while (p) { if (p === osm) { inOsm = true; break; } p = p.parent; } if (!inOsm) targets.push(o); } });
  if (E.ground) targets.push(E.ground); if (E.water) targets.push(E.water);
  const feet = []; for (let k = 0; k < P.length / 3; k++) if (U[k * 2 + 1] <= 0 && S[k * 3 + 1] >= 0) feet.push(k);
  const step = Math.max(1, Math.floor(feet.length / 600)); let sampled = 0, float03 = 0, float1 = 0, sunk = 0; const worst = [], sunkAt = [];
  for (let n = 0; n < feet.length; n += step) {
    const k = feet[n]; const y = P[k * 3 + 1], h = S[k * 3 + 2], y0 = y - U[k * 2 + 1];
    // the top surface under this corner, seen from high above: on slopes the uphill feet are rightly buried in the hill
    // (a probe started a few metres above the foot begins underground and falls through to the sea plane below)
    ray.set(toW(P[k * 3], y + 400, P[k * 3 + 2]), new THREE.Vector3(0, -1, 0)); ray.far = 1500;
    const hit = ray.intersectObjects(targets, false)[0]; sampled++;
    const g = hit ? hit.point.y : -Infinity; const gap = y - g; // > 0: the wall foot hangs above the ground
    if (gap > 0.3) float03++; if (gap > 1.0) { float1++; if (worst.length < 5) worst.push({ x: +P[k * 3].toFixed(1), z: +P[k * 3 + 2].toFixed(1), gap: +gap.toFixed(2) }); }
    if (y0 + h < g + 1.5) { sunk++; if (sunkAt.length < 5) sunkAt.push({ x: +P[k * 3].toFixed(1), z: +P[k * 3 + 2].toFixed(1), top: +(y0 + h).toFixed(1), ground: +g.toFixed(1) }); } // < 1.5 m shows above ground here
  }
  return { osm: true, stats: window.__osm, intersect, sampled, float03, float1, sunk, worst, sunkAt };
}

/**
 * Estimated GPU memory of the current scene as a phone would hold it: unique textures (RGBA8 + mip chain), geometry
 * buffers, instance matrices, the shadow map and the post-processing render targets at the quality tier's pixel ratio.
 * Why: iOS kills a WebKit tab ("A problem repeatedly occurred") around 1–1.5 GB with no JS error to catch; Petronas
 * crashed at ~570 MB of textures alone. renderer.info only counts objects, not bytes, so estimate the bytes here.
 * @return {{texMB:number, geoMB:number, rtMB:number, totalMB:number, textures:number, geometries:number}}
 * Time: O(scene) / Space: O(unique textures + geometries)
 */
export function gpuMemory() {
  const E = window.__engine; const texs = new Set(), geos = new Set(); let tex = 0, geo = 0;
  const addTex = (t) => { if (!t || !t.isTexture || texs.has(t) || t.isRenderTargetTexture) return; texs.add(t); const im = t.image || {}; const w = im.width || 0, h = im.height || 0; tex += w * h * 4 * (t.generateMipmaps === false ? 1 : 4 / 3) * (t.isCubeTexture ? 6 : 1); };
  E.scene.traverse((o) => {
    if (o.geometry && !geos.has(o.geometry)) { geos.add(o.geometry); for (const a of Object.values(o.geometry.attributes)) geo += a.array.byteLength; if (o.geometry.index) geo += o.geometry.index.array.byteLength; }
    if (o.isInstancedMesh) geo += o.instanceMatrix.array.byteLength;
    for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
      for (const v of Object.values(m)) if (v && v.isTexture) addTex(v);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) addTex(u && u.value);
    }
  });
  const q = E.q, c = E.renderer.domElement; const dprNow = E.renderer.getPixelRatio();
  // render at the tier's pixel ratio a real phone would use (QA runs at devicePixelRatio 1)
  const px = (c.width / dprNow) * (c.height / dprNow) * q.dpr * q.dpr;
  const rt = q.shadow * q.shadow * 4 + px * 8 * (2 + (q.ao ? 3 : 0) + (q.bloom ? 2 : 0) + (q.smaa ? 2 : 0)) + (E.water ? q.water * q.water * 4 * 2 : 0);
  const MB = (b) => Math.round(b / 1e6);
  return { texMB: MB(tex), geoMB: MB(geo), rtMB: MB(rt), totalMB: MB(tex + geo + rt), textures: texs.size, geometries: geos.size };
}
