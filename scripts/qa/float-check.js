// In-page check (runs inside the app via page.evaluate): finds geometry that floats, i.e. surface clusters around the
// landmark that are not connected by touching surfaces to anything that reaches the ground.
// Method: sample every triangle surface near the focus box into a hash grid of spacing ~SP, union clusters that share
// or neighbour a cell, then report clusters that no chain of touching surfaces links to the ground.
// Meshes tagged userData.nofloat (or material.userData.nofloat) are intentional exceptions (e.g. the Pantheon oculus disc).
// @return {Promise<{H:number, comps:number, unreached:number, clusters:object[]}>}
// Time: O(surface area / SP² + components) / Space: O(samples)
export async function floatCheck() {
    const E = window.__engine; const root = E.current.group; root.updateMatrixWorld(true);
    const THREE = window.__THREE;
    const comps = []; // {min:[3], max:[3], mesh, tris}
    const v = { x: 0, y: 0, z: 0 };
    const app = (e, x, y, z) => { const nx = e[0] * x + e[4] * y + e[8] * z + e[12], ny = e[1] * x + e[5] * y + e[9] * z + e[13], nz = e[2] * x + e[6] * y + e[10] * z + e[14]; v.x = nx; v.y = ny; v.z = nz; };
    const mul = (a, b2) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b2[i * 4 + k]; o[i * 4 + j] = s; } return o; };
    const meshes = [];
    root.traverse((o) => { if (o.isMesh && o.visible !== false && o.geometry?.attributes?.position && !o.userData.nofloat && !o.material?.userData?.nofloat) meshes.push(o); });
    for (const m of meshes) {
      const pos = m.geometry.attributes.position; const n = pos.count; const W = m.matrixWorld.elements;
      const label = (m.material?.name || '') + '#' + (m.material?.color ? m.material.color.getHexString() : '?');
      if (m.isInstancedMesh) {
        m.__inst0 = comps.length; m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox; const im = m.instanceMatrix.array;
        for (let i = 0; i < m.count; i++) {
          const M = mul(W, Array.from(im.slice(i * 16, i * 16 + 16)));
          const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
          for (let c = 0; c < 8; c++) { app(M, c & 1 ? bb.max.x : bb.min.x, c & 2 ? bb.max.y : bb.min.y, c & 4 ? bb.max.z : bb.min.z); mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z); mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z); }
          comps.push({ min: mn, max: mx, label: label + ' inst', tris: 0 });
        }
        continue;
      }
      // union-find over vertices; merge by index (triangles) and by quantized position
      const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
      const f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      const u = (a, c) => { a = f(a); c = f(c); if (a !== c) par[a] = c; };
      const idx = m.geometry.index;
      if (idx) { const a = idx.array; for (let t = 0; t < a.length; t += 3) { u(a[t], a[t + 1]); u(a[t], a[t + 2]); } }
      else for (let t = 0; t < n; t += 3) { u(t, t + 1); u(t, t + 2); }
      const key = new Map(); const P = pos.array, st = pos.itemSize || 3; const isInter = pos.isInterleavedBufferAttribute;
      for (let i = 0; i < n; i++) {
        const x = isInter ? pos.getX(i) : P[i * st], y = isInter ? pos.getY(i) : P[i * st + 1], z = isInter ? pos.getZ(i) : P[i * st + 2];
        const k = Math.round(x * 50) + ',' + Math.round(y * 50) + ',' + Math.round(z * 50);
        const h = key.get(k); if (h === undefined) key.set(k, i); else u(i, h);
      }
      const map = new Map();
      for (let i = 0; i < n; i++) {
        const r = f(i); let c = map.get(r);
        if (!c) { c = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], label, mesh: m, tris: 0, key: m.uuid + ':' + r }; map.set(r, c); }
        const x = isInter ? pos.getX(i) : P[i * st], y = isInter ? pos.getY(i) : P[i * st + 1], z = isInter ? pos.getZ(i) : P[i * st + 2];
        app(W, x, y, z);
        if (v.x < c.min[0]) c.min[0] = v.x; if (v.y < c.min[1]) c.min[1] = v.y; if (v.z < c.min[2]) c.min[2] = v.z;
        if (v.x > c.max[0]) c.max[0] = v.x; if (v.y > c.max[1]) c.max[1] = v.y; if (v.z > c.max[2]) c.max[2] = v.z;
        c.tris++;
      }
      m.__root = new Int32Array(n); for (let i = 0; i < n; i++) m.__root[i] = f(i);
      for (const c of map.values()) comps.push(c);
    }
    const N = comps.length;
    // ---- precise contact test: sample every triangle surface inside the focus region into a 0.5 m hash
    const F = E.current.focus; const pad = 12;
    const R = { min: [F.min.x - pad - (F.max.x - F.min.x) * 0.25, -1e9, F.min.z - pad - (F.max.z - F.min.z) * 0.25], max: [F.max.x + pad + (F.max.x - F.min.x) * 0.25, 1e9, F.max.z + pad + (F.max.z - F.min.z) * 0.25] };
    const inR = (c) => !(c.max[0] < R.min[0] || c.min[0] > R.max[0] || c.max[2] < R.min[2] || c.min[2] > R.max[2]);
    let AREA = 0;
    for (const m of meshes) { const pos = m.geometry.attributes.position; const ix = m.geometry.index ? m.geometry.index.array : null; const nt = ix ? ix.length / 3 : pos.count / 3;
      const W = m.matrixWorld.elements; const ims = [];
      if (m.isInstancedMesh) { const im = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) ims.push(mul(W, Array.from(im.slice(i * 16, i * 16 + 16)))); } else ims.push(W);
      for (const M of ims) for (let t = 0; t < nt; t++) { const a = ix ? ix[t * 3] : t * 3, b2 = ix ? ix[t * 3 + 1] : t * 3 + 1, c = ix ? ix[t * 3 + 2] : t * 3 + 2;
        app(M, pos.getX(a), pos.getY(a), pos.getZ(a)); const ax = v.x, ay = v.y, az = v.z; if (ax < R.min[0] || ax > R.max[0] || az < R.min[2] || az > R.max[2]) continue;
        app(M, pos.getX(b2), pos.getY(b2), pos.getZ(b2)); const bx = v.x, by = v.y, bz = v.z; app(M, pos.getX(c), pos.getY(c), pos.getZ(c));
        const ux = bx - ax, uy = by - ay, uz = bz - az, wx = v.x - ax, wy = v.y - ay, wz = v.z - az;
        AREA += 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); } }
    const SP = Math.max(0.4, Math.sqrt(AREA / 6e6)); const H = SP / 0.8; const cells = new Map(); let samples = 0;
    const cp = new Int32Array(N); for (let i = 0; i < N; i++) cp[i] = i;
    const cf = (i) => { while (cp[i] !== i) { cp[i] = cp[cp[i]]; i = cp[i]; } return i; };
    const cu = (a, c) => { a = cf(a); c = cf(c); if (a !== c) cp[a] = c; };
    const put = (x, y, z, ci) => { if (x < R.min[0] || x > R.max[0] || z < R.min[2] || z > R.max[2]) return; const k = ((Math.floor(x / H) + 20000) * 40000 + (Math.floor(y / H) + 20000)) * 40000 + (Math.floor(z / H) + 20000); const r = cells.get(k); if (r === undefined) cells.set(k, ci); else if (r !== ci) cu(r, ci); samples++; };
    const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, ci) => {
      const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
      const area = 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
      const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz));
      if (L > 60 * SP) { // long triangle: split into 4 so its sample spacing stays at SP (a 60 cap alone left 4 m gaps on tall columns)
        const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2, nx = (bx + cx) / 2, ny = (by + cy) / 2, nz = (bz + cz) / 2, ox = (ax + cx) / 2, oy = (ay + cy) / 2, oz = (az + cz) / 2;
        tri(ax, ay, az, mx, my, mz, ox, oy, oz, ci); tri(mx, my, mz, bx, by, bz, nx, ny, nz, ci); tri(ox, oy, oz, nx, ny, nz, cx, cy, cz, ci); tri(mx, my, mz, nx, ny, nz, ox, oy, oz, ci); return;
      }
      const n = Math.max(1, Math.ceil(L / SP));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const a = i / n, c = j / n; put(ax + ux * a + wx * c, ay + uy * a + wy * c, az + uz * a + wz * c, ci); }
    };
    const idxOf = new Map(); comps.forEach((c, i) => { if (c.key !== undefined) idxOf.set(c.key, i); });
    for (const m of meshes) {
      const pos = m.geometry.attributes.position; const W = m.matrixWorld.elements; const ix = m.geometry.index ? m.geometry.index.array : null;
      const nt = ix ? ix.length / 3 : pos.count / 3;
      const mats = [];
      if (m.isInstancedMesh) { const im = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const ci = m.__inst0 + i; if (inR(comps[ci])) mats.push([mul(W, Array.from(im.slice(i * 16, i * 16 + 16))), ci]); } }
      else mats.push([W, -1]);
      for (const [M, ci0] of mats) for (let t = 0; t < nt; t++) {
        const a = ix ? ix[t * 3] : t * 3, b2 = ix ? ix[t * 3 + 1] : t * 3 + 1, c = ix ? ix[t * 3 + 2] : t * 3 + 2;
        const ci = ci0 >= 0 ? ci0 : idxOf.get(m.uuid + ':' + m.__root[a]);
        if (ci === undefined || !inR(comps[ci])) continue;
        app(M, pos.getX(a), pos.getY(a), pos.getZ(a)); const ax = v.x, ay = v.y, az = v.z;
        app(M, pos.getX(b2), pos.getY(b2), pos.getZ(b2)); const bx = v.x, by = v.y, bz = v.z;
        app(M, pos.getX(c), pos.getY(c), pos.getZ(c));
        tri(ax, ay, az, bx, by, bz, v.x, v.y, v.z, ci);
      }
    }
    for (const [k, r] of cells) {
      const gz = (k % 40000) - 20000, gy = (Math.floor(k / 40000) % 40000) - 20000, gx = Math.floor(k / 1600000000) - 20000;
      for (const [dx, dy, dz] of [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1],[1,-1,0],[0,1,-1],[1,0,-1],[1,-1,1],[1,1,-1],[1,-1,-1]]) { const r2 = cells.get(((gx + dx + 20000) * 40000 + (gy + dy + 20000)) * 40000 + (gz + dz + 20000)); if (r2 !== undefined) cu(r, r2); }
    }
    const fullIn = (c) => c.min[0] >= R.min[0] && c.max[0] <= R.max[0] && c.min[2] >= R.min[2] && c.max[2] <= R.max[2];
    const groundSet = new Set(); for (let i = 0; i < N; i++) if (!fullIn(comps[i]) || comps[i].min[1] < 0.35) groundSet.add(cf(i));
    const reached = new Uint8Array(N); for (let i = 0; i < N; i++) if (groundSet.has(cf(i))) reached[i] = 1;
    const touch = (a, c) => { for (let k = 0; k < 3; k++) if (a.min[k] > c.max[k] + 0.5 || c.min[k] > a.max[k] + 0.5) return false; return true; };
    // cluster unreached
    const left = []; for (let i = 0; i < N; i++) if (!reached[i]) left.push(i);
    const cl = []; const done = new Set();
    for (const i of left) {
      if (done.has(i)) continue; const q = [i]; done.add(i);
      const C = { min: [...comps[i].min], max: [...comps[i].max], n: 0, tris: 0, labels: new Map() };
      while (q.length) {
        const a = q.pop(); const c = comps[a]; C.n++; C.tris += c.tris; C.labels.set(c.label, (C.labels.get(c.label) || 0) + 1);
        for (let k = 0; k < 3; k++) { C.min[k] = Math.min(C.min[k], c.min[k]); C.max[k] = Math.max(C.max[k], c.max[k]); }
        for (const j of left) if (!done.has(j) && touch(c, comps[j])) { done.add(j); q.push(j); }
        if (C.n > 400) break;
      }
      const size = Math.max(C.max[0] - C.min[0], C.max[1] - C.min[1], C.max[2] - C.min[2]);
      if (size < 0.4) continue;
      cl.push({ n: C.n, size: +size.toFixed(1), bottom: +C.min[1].toFixed(1), top: +C.max[1].toFixed(1), x: +((C.min[0] + C.max[0]) / 2).toFixed(1), z: +(-(C.min[2] + C.max[2]) / 2).toFixed(1), labels: [...C.labels.keys()].slice(0, 3).join(' | ') });
    }
    cl.sort((a, c) => c.size - a.size);
    return { H, comps: N, unreached: left.length, threeOk: samples, clusters: cl.slice(0, 15) };
  }
