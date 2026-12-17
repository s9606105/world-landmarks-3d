// Angkor Wat (early 12th c., Suryavarman II), Siem Reap, Cambodia. The temple faces WEST (-x). North = +z.
// Moat 190 m wide around a 1025 x 800 m laterite enclosure; western sandstone causeway with naga balustrades;
// 235 m western gopura gallery with three (truncated) gate towers; 350 m raised inner causeway with two libraries
// and two reflecting ponds; cruciform Terrace of Honour; the temple-mountain itself:
//   3rd gallery 215 x 187 m (bas-relief gallery, pillared outer aisle, corner pavilions, triple west gopura),
//   cruciform cloister (Preah Poan), 2nd gallery 100 x 115 m, the 13 m-high Bakan with 12 steep stairs,
//   top gallery with the quincunx of lotus-bud towers; central tower rises 65 m above the ground.
import * as THREE from 'three';
import { Builder, prism, notchedSquare, lathe, loft, beamMatrix, unitCyl } from '../lib/geo.js';
import { triPrism } from '../lib/jp.js';
import * as M from '../lib/mat.js';
import { trees, scatter, radialTerrain } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';
import { fbm2, rng } from '../lib/noise.js';

const L1 = 3.2, L2 = 10.2, L3 = 23.4; // floor levels of the three galleries
const BUD = notchedSquare(1, 0.12, 0.08); // redented tower plan, unit size
const sc = (poly, s, cx, cz) => poly.map(([x, z]) => [cx + x * s, cz + z * s]);
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const mtx = (x, y, z, ry, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone().setFromAxisAngle(_up, ry), new THREE.Vector3(sx, sy, sz));

// Moat geometry (enclosure centred 40 m west of the central tower)
const EX = -40, EW = 1025 / 2, ED = 800 / 2;
const MOAT_IN = { x0: EX - EW - 30, x1: EX + EW + 30, z0: -ED - 30, z1: ED + 30 };
const MOAT_OUT = { x0: MOAT_IN.x0 - 190, x1: MOAT_IN.x1 + 190, z0: MOAT_IN.z0 - 190, z1: MOAT_IN.z1 + 190 };
const outsideMoat = (x, z) => { const dx = Math.max(MOAT_OUT.x0 - x, 0, x - MOAT_OUT.x1), dz = Math.max(MOAT_OUT.z0 - z, 0, z - MOAT_OUT.z1); return Math.hypot(dx, dz); };
const PONDS = [[-262, -198, 28, 84], [-262, -198, -84, -28]];

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const sand = floodlit(M.stone({ color: '#8f887a', bw: 1.1, bh: 0.48, cols: 4, mortar: 0.012, weather: 0.9, seed: 1113 }), 0xffb878, 0.16);
  const sandDk = floodlit(M.stone({ color: '#7b7466', bw: 0.9, bh: 0.42, cols: 4, mortar: 0.015, weather: 0.95, seed: 1114 }), 0xffb878, 0.13);
  const roofS = floodlit(M.stone({ color: '#6f695e', bw: 1.6, bh: 0.5, cols: 2, mortar: 0.02, weather: 1, seed: 1115 }), 0xffb878, 0.1);
  const relief = M.stone({ color: '#6e6656', bw: 0.35, bh: 0.3, cols: 6, mortar: 0.03, weather: 0.7, seed: 1116 });
  const later = M.stone({ color: '#8a5d42', bw: 0.8, bh: 0.42, cols: 4, mortar: 0.02, weather: 0.9, seed: 1117 });
  const dark = M.plain(0x15130f, { roughness: 1 });
  const grass = M.ground('lawn'), jungleFloor = M.ground('forest'), path = M.ground('dirt', { c0: '#8c6a4c', c1: '#a07b58' });
  const pondMat = M.plain(0x1f3326, { roughness: 0.3, metalness: 0.05, env: 0.25 }); const lotus = M.plain(0x4f7a34, { roughness: 0.8 });
  const road = M.ground('asphalt');
  const P = { bal: [], ante: [], post: [] };

  // ---------- helpers ----------
  const put = (mat, ax, c, u0, u1, v0, v1, ya, yb) => {
    if (yb - ya <= 0.001) return;
    if (ax === 'x') b.box(mat, Math.abs(u1 - u0), yb - ya, Math.abs(v1 - v0), (u0 + u1) / 2, ya, c + (v0 + v1) / 2);
    else b.box(mat, Math.abs(v1 - v0), yb - ya, Math.abs(u1 - u0), c + (v0 + v1) / 2, ya, (u0 + u1) / 2);
  };
  const vaultRoof = (ax, c, u0, u1, y, w, extend = 0.3) => {
    const L = [[w + 0.7, 0.45], [w * 0.86, 0.5], [w * 0.68, 0.55], [w * 0.48, 0.55], [w * 0.28, 0.5], [0.45, 0.35]];
    let yy = y;
    for (const [ww, hh] of L) { put(roofS, ax, c, u0 - extend, u1 + extend, -ww / 2, ww / 2, yy, yy + hh); yy += hh; }
    put(sandDk, ax, c, u0 - extend, u1 + extend, -w / 2 - 0.45, w / 2 + 0.45, y - 0.35, y); // cornice
    return yy;
  };
  // wall with balustered windows (openings every 3 m)
  const winWall = (ax, c, u0, u1, v0, v1, y, h) => {
    put(sand, ax, c, u0, u1, v0, v1, y, y + 1.0);
    put(sand, ax, c, u0, u1, v0, v1, y + 2.7, y + h);
    const L = u1 - u0, n = Math.max(1, Math.floor(L / 3)), step = L / n, ow = 1.15, vm = (v0 + v1) / 2;
    let prev = u0;
    for (let k = 0; k < n; k++) {
      const uc = u0 + step * (k + 0.5);
      put(sand, ax, c, prev, uc - ow / 2, v0, v1, y + 1.0, y + 2.7); prev = uc + ow / 2;
      for (let j = 0; j < 4; j++) {
        const uu = uc - ow / 2 + ow * (j + 0.5) / 4;
        P.bal.push(ax === 'x' ? mtx(uu, y + 1.0, c + vm, 0, 1) : mtx(c + vm, y + 1.0, uu, 0, 1));
      }
    }
    put(sand, ax, c, prev, u1, v0, v1, y + 1.0, y + 2.7);
  };
  // straight gallery: ax = run axis, c = fixed coordinate, [a0,a1] = extent, out = sign of the outer side
  const gallery = ({ ax, c, a0, a1, y, w = 5, h = 4.2, out = 1, inner = 'win', outer = 'win', aisle = 2.6 }) => {
    const t = 0.8;
    for (const [side, kind] of [[-out, inner], [out, outer]]) {
      const v0 = side > 0 ? w / 2 - t : -w / 2, v1 = v0 + t;
      if (kind === 'solid' || kind === 'relief') {
        put(kind === 'relief' ? relief : sand, ax, c, a0, a1, Math.min(v0, v1), Math.max(v0, v1), y, y + h);
      } else if (kind === 'win') winWall(ax, c, a0, a1, Math.min(v0, v1), Math.max(v0, v1), y, h);
      else if (kind === 'pillars') {
        const n = Math.floor((a1 - a0) / 2.9);
        for (const [vp, hp] of [[side * (w / 2 - 0.45), h], [side * (w / 2 + aisle - 0.35), h * 0.72]]) {
          for (let k = 0; k <= n; k++) {
            const u = a0 + (a1 - a0) * k / n;
            if (ax === 'x') { b.box(sandDk, 0.78, hp - 0.6, 0.78, u, y + 0.3, c + vp); b.box(sand, 1.05, 0.3, 1.05, u, y, c + vp); b.box(sand, 1.05, 0.3, 1.05, u, y + hp - 0.3, c + vp); }
            else { b.box(sandDk, 0.78, hp - 0.6, 0.78, c + vp, y + 0.3, u); b.box(sand, 1.05, 0.3, 1.05, c + vp, y, u); b.box(sand, 1.05, 0.3, 1.05, c + vp, y + hp - 0.3, u); }
          }
          put(sand, ax, c, a0, a1, vp - 0.5, vp + 0.5, y + hp, y + hp + 0.45);
        }
        // half-vault over the aisle, leaning on the main gallery
        const ya = y + h * 0.72 + 0.45, vin = side * (w / 2), vout = side * (w / 2 + aisle + 0.35);
        put(roofS, ax, c, a0, a1, Math.min(vin, vout), Math.max(vin, vout), ya, ya + 0.45);
        const vmid = side * (w / 2 + aisle * 0.45);
        put(roofS, ax, c, a0, a1, Math.min(vin, vmid), Math.max(vin, vmid), ya + 0.45, ya + 0.95);
        put(roofS, ax, c, a0, a1, Math.min(vin, side * (w / 2 + aisle * 0.15)), Math.max(vin, side * (w / 2 + aisle * 0.15)), ya + 0.95, y + h);
      }
    }
    vaultRoof(ax, c, a0, a1, y + h, w);
  };
  const ped = (x, y, z, ry, w, h, d = 0.6, mat = sand) => b.add(mat, triPrism(w, h, d), { matrix: mtx(x, y, z, ry, 1) });
  // lotus-bud tower (prasat)
  const prasat = ({ x, z, y0, H, s, cut = 1, porches = true }) => {
    b.add(sandDk, prism(sc(BUD, s * 1.14, x, z), y0, y0 + 0.7));
    b.add(sand, prism(sc(BUD, s * 1.07, x, z), y0 + 0.7, y0 + 1.1));
    const yb = y0 + 0.3 * H;
    b.add(sand, prism(sc(BUD, s, x, z), y0 + 1.1, yb, 'none'));
    b.add(sandDk, prism(sc(BUD, s * 1.1, x, z), yb, yb + 0.035 * H));
    if (porches) for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a), pw = s * 0.42, pd = s * 0.22, ph = 0.24 * H;
      const px = x + dx * (s / 2 + pd / 2 - 0.2), pz = z + dz * (s / 2 + pd / 2 - 0.2);
      b.box(sand, dx ? pd : pw, ph, dx ? pw : pd, px, y0 + 1.1, pz);
      b.box(dark, dx ? 0.15 : pw * 0.45, ph * 0.62, dx ? pw * 0.45 : 0.15, x + dx * (s / 2 + pd - 0.15), y0 + 1.1, z + dz * (s / 2 + pd - 0.15));
      ped(x + dx * (s / 2 + pd - 0.35), y0 + 1.1 + ph, z + dz * (s / 2 + pd - 0.35), a, pw * 1.1, pw * 0.55, 0.5);
      ped(x + dx * (s / 2 + pd * 0.4), y0 + 1.1 + ph + pw * 0.22, z + dz * (s / 2 + pd * 0.4), a, pw * 0.8, pw * 0.5, 0.5);
    }
    const T = 9, hU = y0 + H - yb - 0.035 * H, y1 = yb + 0.035 * H, rings = [];
    const wf = t => 0.9 * Math.pow(1 - Math.pow(t, 1.75), 0.6);
    for (let i = 0; i < T; i++) {
      const t0 = i / T, t1 = (i + 1) / T; if (t0 >= cut - 1e-6) break;
      const tt1 = Math.min(t1, cut), ya = y1 + t0 * hU, yz = y1 + tt1 * hU, dy = hU / T;
      const w0 = s * wf(t0), w1 = s * wf(tt1);
      rings.push({ y: ya, poly: sc(BUD, w0 * 1.07, x, z) }, { y: ya + dy * 0.26, poly: sc(BUD, w0 * 1.07, x, z) });
      rings.push({ y: ya + dy * 0.26, poly: sc(BUD, w0 * 0.95, x, z) }, { y: yz, poly: sc(BUD, Math.max(w1, s * 0.02) * 0.95, x, z) });
      // antefixes on the ledge
      const k = 0.12 * w0, ly = ya + dy * 0.26, r = w0 * 1.07;
      for (const [ux, uz] of [[0.5, 0], [0.5, 0.17], [0.5, -0.17], [0.4, 0.4]]) {
        for (let q = 0; q < 4; q++) {
          const ca = Math.cos(q * Math.PI / 2), sa = Math.sin(q * Math.PI / 2);
          const px = ux * ca - uz * sa, pz = ux * sa + uz * ca;
          const dir = (ux === 0.4) ? Math.atan2(px, pz) : Math.atan2(Math.round(0.5 * ca * 2) / 2 * 2 * ca, sa * 1);
          P.ante.push(mtx(x + px * r * 0.97, ly, z + pz * r * 0.97, ux === 0.4 ? dir : Math.atan2(ca, sa), k, k, k));
        }
      }
    }
    b.add(sand, loft(rings, { caps: 'top' }));
    if (cut >= 1) {
      const f = lathe([[0, 0], [0.4, 0], [0.5, 0.35], [0.34, 0.95], [0.18, 1.6], [0.06, 2.2], [0, 2.6]], 16).scale(s * 0.11, s * 0.11, s * 0.11).translate(x, y0 + H - 0.2, z);
      b.add(sandDk, f, { uv: 'keep' });
    }
  };
  // cruciform pavilion with stepped roof (gopura / corner pavilion / library core)
  const pavilion = ({ x, z, y, L = 14, w = 6.5, h = 5, tiers = 3, tower = null, doors = true }) => {
    b.box(sand, L, h, w, x, y, z); b.box(sand, w, h, L, x, y, z);
    for (const [ax, c] of [['x', z], ['z', x]]) vaultRoof(ax, c, (ax === 'x' ? x : z) - L / 2, (ax === 'x' ? x : z) + L / 2, y + h, w + 0.6, 0.2);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a);
      if (doors) b.box(dark, dx ? 0.12 : 1.9, 3.0, dx ? 1.9 : 0.12, x + dx * (L / 2 + 0.03), y, z + dz * (L / 2 + 0.03));
      ped(x + dx * (L / 2 + 0.2), y + h, z + dz * (L / 2 + 0.2), a, w * 1.05, w * 0.55, 0.55);
      ped(x + dx * (L / 2 - 0.4), y + h + w * 0.3, z + dz * (L / 2 - 0.4), a, w * 0.8, w * 0.5, 0.55);
    }
    if (tower) prasat({ x, z, y0: y, porches: false, ...tower });
    else {
      let yy = y + h + 0.3;
      for (let i = 0; i < tiers; i++) {
        const s = (w + 2.2) * (1 - i * 0.2);
        b.add(sandDk, prism(sc(BUD, s * 1.08, x, z), yy, yy + 0.3)); b.add(roofS, prism(sc(BUD, s, x, z), yy + 0.3, yy + 1.3));
        yy += 1.3;
      }
      b.add(sandDk, lathe([[0, 0], [0.5, 0], [0.4, 0.6], [0.15, 1.2], [0, 1.6]], 12).translate(x, yy, z), { uv: 'keep' });
    }
  };
  const terrace = (x0, x1, z0, z1, y0, y1, mat = sand, ledge = 0.6) => {
    const h = y1 - y0, Pq = (i, ya, yb) => b.add(mat, prism(rect(x0 - i, x1 + i, z0 - i, z1 + i), ya, yb));
    Pq(ledge, y0, y0 + h * 0.12); Pq(ledge * 0.5, y0 + h * 0.12, y0 + h * 0.2); Pq(0, y0 + h * 0.2, y1 - h * 0.16);
    Pq(ledge * 0.5, y1 - h * 0.16, y1 - h * 0.08); Pq(ledge, y1 - h * 0.08, y1);
  };
  // stair: (x,z) = foot of the wall at the top edge, dir = outward unit axis, slope = rise/run
  const stair = (x, z, dir, yTop, yBot, w, slope) => {
    const n = Math.max(2, Math.round((yTop - yBot) / 0.28)), r = (yTop - yBot) / n, run = r / slope;
    const [dx, dz] = dir;
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * run, cx = x + dx * d, cz = z + dz * d, hh = yTop - i * r - yBot;
      if (dx) { b.box(sand, run, hh, w, cx, yBot, cz); b.box(sandDk, run, hh + 0.55, 0.7, cx, yBot, cz + w / 2 + 0.35); b.box(sandDk, run, hh + 0.55, 0.7, cx, yBot, cz - w / 2 - 0.35); }
      else { b.box(sand, w, hh, run, cx, yBot, cz); b.box(sandDk, 0.7, hh + 0.55, run, cx + w / 2 + 0.35, yBot, cz); b.box(sandDk, 0.7, hh + 0.55, run, cx - w / 2 - 0.35, yBot, cz); }
    }
    return n * run;
  };
  const naga = (x0, z0, x1, z1, y, endHeads = [true, true]) => {
    const a = new THREE.Vector3(x0, y + 0.8, z0), c = new THREE.Vector3(x1, y + 0.8, z1);
    b.add(sand, unitCyl(10), { matrix: beamMatrix(a, c, 0.5, 0.5) });
    const L = a.distanceTo(c), n = Math.floor(L / 2.4);
    for (let k = 0; k <= n; k++) P.post.push(mtx(x0 + (x1 - x0) * k / n, y, z0 + (z1 - z0) * k / n, 0, 1));
    const ry = Math.atan2(x0 - x1, z0 - z1);
    endHeads.forEach((on, i) => { if (!on) return; const [hx, hz] = i ? [x1, z1] : [x0, z0]; b.add(sand, hood, { matrix: mtx(hx, y, hz, i ? ry + Math.PI : ry, 1) }); });
  };
  // seven-headed naga hood (fan), facing +z
  const hood = (() => {
    const s = new THREE.Shape(); s.moveTo(-0.5, 0);
    for (let k = 0; k <= 60; k++) { const t = k / 60, ang = Math.PI * (0.95 - 0.9 * t), lobe = 1 + 0.16 * Math.abs(Math.cos(t * 7 * Math.PI)); s.lineTo(Math.cos(ang) * 1.25 * lobe, 0.9 + Math.sin(ang) * 1.25 * lobe); }
    s.lineTo(0.5, 0); s.lineTo(-0.5, 0);
    const gg = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }); gg.translate(0, 0, -0.2); return gg;
  })();

  // ---------- temple platforms ----------
  terrace(-128.5, 99.5, -100, 100, 0, L1);
  terrace(-53, 53, -60.5, 60.5, L1, L2);
  terrace(-37.5, 37.5, -37.5, 37.5, L2, L2 + 4.4); terrace(-35.5, 35.5, -35.5, 35.5, L2 + 4.4, L2 + 8.8); terrace(-33.5, 33.5, -33.5, 33.5, L2 + 8.8, L3);
  // stairs
  for (const [dx, dz, x, z] of [[0, 1, 0, 100], [0, -1, 0, -100], [1, 0, 99.5, 0]]) stair(x, z, [dx, dz], L1, 0, 8, 0.9);
  for (const [dx, dz, x, z] of [[0, 1, 0, 60.5], [0, -1, 0, -60.5], [1, 0, 53, 0], [-1, 0, -53, 0]]) stair(x, z, [dx, dz], L2, L1, 5, 1.2);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const o of [0, -24, 24]) {
    const x = dx ? dx * 33.5 : o, z = dz ? dz * 33.5 : o; stair(x, z, [dx, dz], L3, L2, o ? 2.6 : 3.4, 2.75);
  }

  // ---------- 3rd gallery (bas-reliefs, pillared outer aisle) ----------
  const G3 = { x0: -122, x1: 93, z: 93.5 };
  gallery({ ax: 'x', c: G3.z, a0: G3.x0, a1: G3.x1, y: L1, w: 5.5, h: 4.4, out: 1, inner: 'relief', outer: 'pillars' });
  gallery({ ax: 'x', c: -G3.z, a0: G3.x0, a1: G3.x1, y: L1, w: 5.5, h: 4.4, out: -1, inner: 'relief', outer: 'pillars' });
  gallery({ ax: 'z', c: G3.x0, a0: -G3.z, a1: G3.z, y: L1, w: 5.5, h: 4.4, out: -1, inner: 'relief', outer: 'pillars' });
  gallery({ ax: 'z', c: G3.x1, a0: -G3.z, a1: G3.z, y: L1, w: 5.5, h: 4.4, out: 1, inner: 'relief', outer: 'pillars' });
  for (const x of [G3.x0, G3.x1]) for (const z of [-G3.z, G3.z]) pavilion({ x, z, y: L1, L: 15, w: 7, h: 5.2, tiers: 3 });
  pavilion({ x: G3.x0, z: 0, y: L1, L: 22, w: 8, h: 6.2, tiers: 4 });
  for (const z of [-28, 28]) pavilion({ x: G3.x0, z, y: L1, L: 15, w: 7, h: 5.4, tiers: 3 });
  for (const z of [-72, 72]) pavilion({ x: G3.x0, z, y: L1, L: 9, w: 5.8, h: 4.4, tiers: 2, doors: false });
  pavilion({ x: G3.x1, z: 0, y: L1, L: 16, w: 7, h: 5.6, tiers: 3 });
  for (const s of [-1, 1]) pavilion({ x: -15, z: s * G3.z, y: L1, L: 15, w: 7, h: 5.4, tiers: 3 });
  // ---------- cruciform cloister (Preah Poan) & two small libraries ----------
  gallery({ ax: 'x', c: 0, a0: G3.x0, a1: -50, y: L1, w: 5, h: 4.0 });
  for (const s of [-1, 1]) gallery({ ax: 'x', c: s * 38, a0: G3.x0, a1: -50, y: L1, w: 4.6, h: 3.8 });
  gallery({ ax: 'z', c: -86, a0: -38, a1: 38, y: L1, w: 4.6, h: 3.8 });
  pavilion({ x: -86, z: 0, y: L1, L: 10, w: 6, h: 4.8, tiers: 2 });
  for (const sx of [-104, -68]) for (const sz of [-19, 19]) b.add(dark, prism(rect(sx - 13, sx + 13, sz - 14, sz + 14), L1 - 2.2, L1 - 2.15, 'top'));
  for (const s of [-1, 1]) { terrace(-80, -60, s * 66 - 6, s * 66 + 6, L1, L1 + 1.2); pavilion({ x: -70, z: s * 66, y: L1 + 1.2, L: 12, w: 5.5, h: 4.2, tiers: 2 }); }

  // ---------- 2nd gallery ----------
  const G2x = 50, G2z = 57.5;
  for (const s of [-1, 1]) {
    gallery({ ax: 'x', c: s * G2z, a0: -G2x, a1: G2x, y: L2, w: 5, h: 4.2, out: s, inner: 'win', outer: 'solid' });
    gallery({ ax: 'z', c: s * G2x, a0: -G2z, a1: G2z, y: L2, w: 5, h: 4.2, out: s, inner: 'win', outer: 'solid' });
  }
  for (const x of [-G2x, G2x]) for (const z of [-G2z, G2z]) pavilion({ x, z, y: L2, L: 13, w: 6.5, h: 5.2, tiers: 3 });
  for (const [x, z] of [[-G2x, 0], [G2x, 0], [0, G2z], [0, -G2z]]) pavilion({ x, z, y: L2, L: 13, w: 6.5, h: 5.4, tiers: 3 });
  for (const s of [-1, 1]) { terrace(-26, -10, s * 46 - 5, s * 46 + 5, L2, L2 + 1.0); pavilion({ x: -18, z: s * 46, y: L2 + 1.0, L: 10, w: 5, h: 3.8, tiers: 2 }); }

  // ---------- Bakan: top gallery, cruciform galleries, quincunx ----------
  const GT = 28.5;
  for (const s of [-1, 1]) {
    gallery({ ax: 'x', c: s * GT, a0: -GT, a1: GT, y: L3, w: 4, h: 3.8, out: s });
    gallery({ ax: 'z', c: s * GT, a0: -GT, a1: GT, y: L3, w: 4, h: 3.8, out: s });
    gallery({ ax: 'x', c: 0, a0: s > 0 ? 8 : -GT, a1: s > 0 ? GT : -8, y: L3, w: 4.4, h: 4.2 });
    gallery({ ax: 'z', c: 0, a0: s > 0 ? 8 : -GT, a1: s > 0 ? GT : -8, y: L3, w: 4.4, h: 4.2 });
  }
  for (const [x, z] of [[-GT, 0], [GT, 0], [0, GT], [0, -GT]]) pavilion({ x, z, y: L3, L: 11, w: 5.8, h: 4.6, tiers: 3 });
  for (const x of [-GT, GT]) for (const z of [-GT, GT]) {
    b.box(sand, 11, 5, 11, x, L3, z);
    prasat({ x, z, y0: L3, H: 54 - L3, s: 10.4 });
  }
  prasat({ x: 0, z: 0, y0: L3, H: 65 - L3, s: 16.5 });

  // ---------- Terrace of Honour & inner causeway ----------
  const TH = 2.4;
  b.add(sand, prism(rect(-152, -128.5, -7, 7), 0, TH)); b.add(sand, prism(rect(-146, -134, -18, 18), 0, TH));
  for (let x = -151; x <= -129; x += 2.4) for (const z of [-6.4, 6.4]) b.box(sandDk, 0.6, TH - 0.4, 0.6, x, 0, z);
  naga(-152, -7.4, -128.5, -7.4, TH, [true, false]); naga(-152, 7.4, -128.5, 7.4, TH, [true, false]);
  naga(-146, -18.4, -134, -18.4, TH); naga(-146, 18.4, -134, 18.4, TH);
  stair(-152, 0, [-1, 0], TH, 1.5, 6, 0.8);
  for (const s of [-1, 1]) stair(-140, s * 18, [0, s], TH, 0, 6, 0.8);
  stair(-128.5, 0, [-1, 0], L1, TH, 8, 0.9);
  const CW = 4.75;
  b.add(sand, prism(rect(-552, -155, -CW, CW), 0, 1.5));
  for (let x = -548; x < -160; x += 3.2) for (const s of [-1, 1]) b.box(sandDk, 0.7, 1.2, 0.7, x, 0, s * (CW - 0.2));
  for (const s of [-1, 1]) { naga(-552, s * (CW - 0.3), -360, s * (CW - 0.3), 1.5); naga(-345, s * (CW - 0.3), -158, s * (CW - 0.3), 1.5, [false, true]); }
  for (const x of [-480, -400, -345, -290, -230]) for (const s of [-1, 1]) {
    b.add(sand, prism(rect(x - 5, x + 5, s > 0 ? CW : -CW - 7, s > 0 ? CW + 7 : -CW), 0, 1.5));
    stair(x, s * (CW + 7), [0, s], 1.5, 0, 6, 0.7);
  }
  // libraries (cruciform halls on raised platforms) & ponds
  for (const s of [-1, 1]) {
    const lx = -345, lz = s * 48;
    terrace(lx - 20, lx + 20, lz - 7, lz + 7, 0, 1.6); terrace(lx - 7, lx + 7, lz - 16, lz + 16, 0, 1.6);
    gallery({ ax: 'x', c: lz, a0: lx - 15, a1: lx + 15, y: 1.6, w: 8.5, h: 5.5, inner: 'solid', outer: 'solid' });
    pavilion({ x: lx, z: lz, y: 1.6, L: 18, w: 8.5, h: 6, tiers: 2 });
    b.add(sand, prism(rect(lx - 3, lx + 3, s > 0 ? CW : lz + 16, s > 0 ? lz - 16 : -CW), 0, 1.2));
  }
  for (const [x0, x1, z0, z1] of PONDS) {
    for (let i = 0; i < 4; i++) {
      const o = i * 1.2;
      b.add(later, prism(rect(x0 + o, x1 - o, z0 + o, z0 + o + 1.2), -0.6 * (i + 1), -0.6 * i));
      b.add(later, prism(rect(x0 + o, x1 - o, z1 - o - 1.2, z1 - o), -0.6 * (i + 1), -0.6 * i));
      b.add(later, prism(rect(x0 + o, x0 + o + 1.2, z0 + o, z1 - o), -0.6 * (i + 1), -0.6 * i));
      b.add(later, prism(rect(x1 - o - 1.2, x1 - o, z0 + o, z1 - o), -0.6 * (i + 1), -0.6 * i));
    }
    b.add(pondMat, prism(rect(x0 + 4.8, x1 - 4.8, z0 + 4.8, z1 - 4.8), -2.6, -2.15, 'top'));
    const R = rng(Math.round(z0 * 7 + 1000)); const pads = [];
    for (let k = 0; k < 140; k++) { const px = x0 + 7 + R() * (x1 - x0 - 14), pz = z0 + 7 + R() * (z1 - z0 - 14); if (R() < 0.55 && Math.abs(px - (x0 + x1) / 2) < (x1 - x0) * 0.3) continue; pads.push(mtx(px, -2.13, pz, R() * 6, 0.6 + R() * 0.9, 1, 0.6 + R() * 0.9)); }
    b.inst(lotus, new THREE.CylinderGeometry(1, 1, 0.04, 9), pads, { cast: false });
  }

  // ---------- outer enclosure wall & western gopura ----------
  const WX0 = EX - EW, WX1 = EX + EW;
  const wallSeg = (x0, x1, z0, z1) => { b.add(later, prism(rect(x0, x1, z0, z1), 0, 4.5)); b.add(sandDk, prism(rect(x0 - 0.25, x1 + 0.25, z0 - 0.25, z1 + 0.25), 4.5, 4.9)); };
  wallSeg(WX0 - 0.7, WX1 + 0.7, ED - 0.7, ED + 0.7); wallSeg(WX0 - 0.7, WX1 + 0.7, -ED - 0.7, -ED + 0.7);
  wallSeg(WX1 - 0.7, WX1 + 0.7, -ED, ED);
  wallSeg(WX0 - 0.7, WX0 + 0.7, 120, ED); wallSeg(WX0 - 0.7, WX0 + 0.7, -ED, -120);
  for (const [x, z] of [[EX, ED], [EX, -ED], [WX1, 0]]) pavilion({ x, z, y: 0, L: 16, w: 7, h: 5.6, tiers: 3 });
  terrace(WX0 - 9, WX0 + 7, -121, 121, 0, 1.0);
  gallery({ ax: 'z', c: WX0, a0: -117, a1: 117, y: 1.0, w: 5, h: 4.2, out: -1, inner: 'win', outer: 'pillars', aisle: 2.4 });
  pavilion({ x: WX0, z: 0, y: 1.0, L: 22, w: 8, h: 6, tower: { H: 27, s: 11.5, cut: 0.62 } });
  for (const z of [-40, 40]) pavilion({ x: WX0, z, y: 1.0, L: 16, w: 7, h: 5.4, tower: { H: 22, s: 9.5, cut: 0.55 } });
  for (const z of [-117, 117]) pavilion({ x: WX0, z, y: 0, L: 14, w: 7.5, h: 6, tiers: 2 });

  // ---------- western causeway across the moat ----------
  const cx0 = MOAT_OUT.x0 - 30, cx1 = MOAT_IN.x0 + 4;
  b.add(sand, prism(rect(cx0, cx1, -6.5, 6.5), -4, 0.9));
  for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) b.add(sandDk, prism(rect(cx0 + 30, cx1 - 2, s > 0 ? 6.5 + (i - 1) * 0.9 : -6.5 - i * 0.9, s > 0 ? 6.5 + i * 0.9 : -6.5 - (i - 1) * 0.9), -4, 0.9 - i * 0.75));
  for (const s of [-1, 1]) naga(cx0 + 12, s * 6.1, cx1 - 2, s * 6.1, 0.9);
  b.add(sand, prism(rect(cx0 - 12, cx0 + 12, -16, 16), 0, 0.9)); // landing terrace with lions
  for (const s of [-1, 1]) {
    b.box(sandDk, 1.2, 1.1, 2.2, cx0 - 8, 0.9, s * 9); b.box(sandDk, 1.1, 1.0, 1.0, cx0 - 8, 1.7, s * 9 - s * 0.2);
    b.box(sandDk, 1.0, 1.5, 1.0, cx0 - 8.1, 2.0, s * 9 + s * 0.8 - s * 1.6);
  }
  b.add(path, prism(rect(cx1, WX0 - 9, -6, 6), -0.02, 0.06, 'top'));

  // ---------- land, moat lining, ring road ----------
  const island = new THREE.Shape(rect(MOAT_IN.x0, MOAT_IN.x1, MOAT_IN.z0, MOAT_IN.z1).map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const [x0, x1, z0, z1] of PONDS) island.holes.push(new THREE.Path(rect(x0, x1, z0, z1).reverse().map(([x, z]) => new THREE.Vector2(x, -z))));
  const top = new THREE.ShapeGeometry(island); top.rotateX(-Math.PI / 2);
  b.add(grass, top);
  b.add(later, prism(rect(MOAT_IN.x0, MOAT_IN.x1, MOAT_IN.z0, MOAT_IN.z1), -6, -0.01, 'none'));
  const lining = (o) => { // stepped sandstone lining of the moat (inner bank steps outward, outer bank inward)
    for (let i = 1; i <= 4; i++) {
      const d = o * i * 1.1, y1 = -i * 0.55, y0 = -6;
      const R = { x0: MOAT_IN.x0 - (o > 0 ? d : 0), x1: MOAT_IN.x1 + (o > 0 ? d : 0), z0: MOAT_IN.z0 - (o > 0 ? d : 0), z1: MOAT_IN.z1 + (o > 0 ? d : 0) };
      if (o > 0) b.add(sandDk, prism(rect(R.x0, R.x1, R.z0, R.z1), y0, y1, 'top'));
    }
  };
  lining(1);
  const far = 7000;
  const outer = [[-far, far, MOAT_OUT.z1, far], [-far, far, -far, MOAT_OUT.z0], [-far, MOAT_OUT.x0, MOAT_OUT.z0, MOAT_OUT.z1], [MOAT_OUT.x1, far, MOAT_OUT.z0, MOAT_OUT.z1]];
  for (const [x0, x1, z0, z1] of outer) { b.add(jungleFloor, prism(rect(x0, x1, z0, z1), -6, 0, 'top')); }
  for (const [x0, x1, z0, z1, ax] of [[MOAT_OUT.x0, MOAT_OUT.x1, MOAT_OUT.z1, MOAT_OUT.z1 + 0.1], [MOAT_OUT.x0, MOAT_OUT.x1, MOAT_OUT.z0 - 0.1, MOAT_OUT.z0], [MOAT_OUT.x0 - 0.1, MOAT_OUT.x0, MOAT_OUT.z0, MOAT_OUT.z1], [MOAT_OUT.x1, MOAT_OUT.x1 + 0.1, MOAT_OUT.z0, MOAT_OUT.z1]]) {
    b.add(later, prism(rect(x0, x1, z0, z1), -6, 0, 'none'));
    void ax;
  }
  // ring road on the outer bank and the western approach road
  const RW = 9, RO = 14;
  for (const [x0, x1, z0, z1] of [[MOAT_OUT.x0 - RO - RW, MOAT_OUT.x1 + RO + RW, MOAT_OUT.z1 + RO, MOAT_OUT.z1 + RO + RW], [MOAT_OUT.x0 - RO - RW, MOAT_OUT.x1 + RO + RW, MOAT_OUT.z0 - RO - RW, MOAT_OUT.z0 - RO], [MOAT_OUT.x0 - RO - RW, MOAT_OUT.x0 - RO, MOAT_OUT.z0 - RO, MOAT_OUT.z1 + RO], [MOAT_OUT.x1 + RO, MOAT_OUT.x1 + RO + RW, MOAT_OUT.z0 - RO, MOAT_OUT.z1 + RO]])
    b.add(road, prism(rect(x0, x1, z0, z1), -0.02, 0.05, 'top'));
  b.add(road, prism(rect(-4000, cx0 - 12, -5, 5), -0.02, 0.05, 'top'));

  // ---------- instanced details ----------
  const balG = lathe([[0.13, 0], [0.07, 0.3], [0.13, 0.85], [0.07, 1.4], [0.13, 1.7]], 6);
  b.inst(sandDk, balG, P.bal);
  const anteG = triPrism(1, 1.6, 0.28); b.inst(sand, anteG, P.ante);
  const postG = new THREE.BoxGeometry(0.4, 0.8, 0.4).translate(0, 0.4, 0); b.inst(sandDk, postG, P.post);

  grass.color.set(0x9aa58a);
  b.finish({ group: g });

  // ---------- jungle ----------
  const inEnclosure = (x, z) => x > WX0 + 6 && x < WX1 - 6 && Math.abs(z) < ED - 6;
  const freeInside = (x, z) => {
    if (!inEnclosure(x, z)) return false;
    if (x > -172 && x < 125 && Math.abs(z) < 122) return false; // temple platform
    if (x < -150 && Math.abs(z) < 125) return false;             // open western lawns
    return true;
  };
  g.add(trees(scatter(900, { r0: 0, r1: 700, cx: EX, seed: 71, test: freeInside }), { kind: 'broadleaf', scale: 2.4, seed: 72, color: 0x3d5f29 }));
  g.add(trees(scatter(70, { r0: 0, r1: 700, cx: EX, seed: 73, test: (x, z) => inEnclosure(x, z) && x < -175 && Math.abs(z) > 14 && Math.abs(z) < 125 && !PONDS.some(([a, c, d, e]) => x > a - 6 && x < c + 6 && z > d - 6 && z < e + 6) && !(Math.abs(x + 345) < 26 && Math.abs(Math.abs(z) - 48) < 22) }), { kind: 'palm', scale: 1.5, seed: 74 }));
  g.add(trees(scatter(140, { r0: 0, r1: 760, cx: EX, seed: 75, test: (x, z) => !inEnclosure(x, z) && x > MOAT_IN.x0 + 3 && x < MOAT_IN.x1 - 3 && Math.abs(z) < MOAT_IN.z1 - 3 && Math.abs(z) > 10 }), { kind: 'palm', scale: 1.4, seed: 76 }));
  const jungle = (x, z) => { const d = outsideMoat(x, z); if (d < 26 || (d > RO - 2 && d < RO + RW + 2)) return false; if (x < MOAT_OUT.x0 && Math.abs(z) < 20) return false; return d < 520; };
  g.add(trees(scatter(2600, { r0: 600, r1: 1500, cx: EX, seed: 77, test: jungle }), { kind: 'broadleaf', scale: 2.8, seed: 78, color: 0x355a26 }));
  g.add(trees(scatter(900, { r0: 600, r1: 1500, cx: EX, seed: 79, test: jungle }), { kind: 'broadleaf', scale: 3.4, seed: 80, color: 0x2e4f22 }));
  g.add(trees(scatter(260, { r0: 600, r1: 1400, cx: EX, seed: 81, test: (x, z) => { const d = outsideMoat(x, z); return d > 4 && d < 60 && !(x < MOAT_OUT.x0 && Math.abs(z) < 20); } }), { kind: 'palm', scale: 1.6, seed: 82 }));
  // canopy carpet to the horizon, with Phnom Bakheng to the north-west
  const canopy = radialTerrain({ rMax: 14000, rings: 260, segs: 300, power: 2.2, center: [EX, 0], heightFn: (x, z) => {
    const d = outsideMoat(x, z);
    const ramp = Math.min(1, Math.max(0, (d - 380) / 260));
    const hill = 62 * Math.pow(Math.max(0, 1 - Math.hypot(x + 950, z - 1350) / 260), 1.3);
    return -1 + ramp * (17 + 9 * fbm2(x / 70, z / 70, 3)) + hill;
  }, layers: { low: 'forest', mid: 'forest', rockSlope: 5, lowScale: 3, midScale: 3 } });
  canopy.material.color.set(0x7d9a6c); g.add(canopy);

  return {
    group: g, ground: null,
    water: { size: 3200, x: EX, y: -2.3, color: 0x34503f, distortion: 1.4 },
    camera: { dist: 430, el: 4.5, az: 261, target: [-60, 27, 0], min: 18, max: 9000, fov: 30 },
    focus: new THREE.Box3(new THREE.Vector3(-130, 0, -101), new THREE.Vector3(100, 65, 101)), shadowRadius: 280, fogDensity: 1 / 3600, personAt: [-162, 1.5, 2],
  };
}
