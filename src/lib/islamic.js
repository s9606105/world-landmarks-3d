// Islamic / Mughal / Ottoman parts: onion and pendentive domes, chhatris, minarets, iwan (pointed-arch) facades.
import * as THREE from 'three';
import { wallWithOpenings, lathe } from './geo.js';

// Onion dome (Mughal) on a drum top at y, base radius R, height H. Returns lathe geometry.
export function onionDome(R, H, y = 0, { bulge = 1.09, seg = 64 } = {}) {
  const P = [[1, 0], [bulge - 0.03, 0.12], [bulge, 0.25], [bulge - 0.03, 0.4], [0.95, 0.55], [0.75, 0.7], [0.5, 0.82], [0.26, 0.92], [0.09, 0.98], [0, 1]];
  return lathe([[0, y], ...P.map(([r, t]) => [r * R, y + t * H])], seg);
}
// Shallow (Ottoman / Byzantine) dome: spherical cap of radius R rising h above y.
export function capDome(R, h, y = 0, seg = 64) {
  const rs = (R * R + h * h) / (2 * h); const pts = [[0, y]]; for (let i = 0; i <= 16; i++) { const t = i / 16; const r = R * (1 - t); pts.push([r, y + Math.sqrt(rs * rs - r * r) - (rs - h)]); }
  return lathe(pts, seg);
}
// Chhatri: small domed kiosk (n columns) with a chajja (sloped eave) and finial. Base centre at (x,y,z).
export function chhatri(b, mat, x, y, z, { r = 2.4, colH = 3.2, n = 8, domeMat = mat, finial = null } = {}) {
  b.add(mat, new THREE.CylinderGeometry(r * 1.1, r * 1.15, 0.6, n).translate(x, y + 0.3, z));
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; b.add(mat, new THREE.CylinderGeometry(0.16 * r / 2.4, 0.18 * r / 2.4, colH, 8).translate(x + Math.cos(a) * r * 0.9, y + 0.6 + colH / 2, z + Math.sin(a) * r * 0.9)); }
  const yc = y + 0.6 + colH;
  b.add(mat, new THREE.CylinderGeometry(r * 1.35, r * 1.0, 0.5, n * 2).translate(x, yc + 0.1, z)); // chajja
  b.add(mat, new THREE.CylinderGeometry(r, r, 0.6, n * 2).translate(x, yc + 0.6, z));
  b.add(domeMat, onionDome(r * 0.95, r * 1.6, yc + 0.9, { seg: 24 }).translate(x, 0, z));
  if (finial) b.add(finial, new THREE.CylinderGeometry(0.05, 0.12, r * 0.7, 6).translate(x, yc + 0.9 + r * 1.6 + r * 0.3, z));
}
// Pishtaq: rectangular frame with a deep pointed iwan, as a slab of width w, height h, thickness t, facing +z.
// Recess back wall and half-dome shade are added in `shade`. Returns nothing; adds into b with matrix m.
export function pishtaq(b, mat, shade, frame, { w, h, t = 3, aw, ah, m }) {
  const slab = wallWithOpenings(w, h, t, [{ x: 0, w: aw, h: ah, pointed: true }]); slab.translate(0, 0, t / 2); b.add(mat, slab, { matrix: m });
  const back = new THREE.BoxGeometry(aw, ah, 0.4); back.translate(0, ah / 2, 0.3); b.add(shade, back, { matrix: m });
  // sides of the recess (so the iwan reads deep)
  for (const s of [-1, 1]) { const sg = new THREE.BoxGeometry(0.3, ah, t); sg.translate(s * aw / 2, ah / 2, t / 2); b.add(shade, sg, { matrix: m }); }
  // calligraphy frame (dark inlay band around the arch)
  for (const [bw, bh, bx, by] of [[aw + 2.4, 0.5, 0, ah + 0.9], [0.5, ah + 1.4, -aw / 2 - 1.2, 0], [0.5, ah + 1.4, aw / 2 + 1.2, 0]]) { const g = new THREE.BoxGeometry(bw, bh, 0.12); g.translate(bx, by + bh / 2, t + 0.05); b.add(frame, g, { matrix: m }); }
  // door at the back of the iwan
  const door = new THREE.BoxGeometry(aw * 0.42, ah * 0.42, 0.1); door.translate(0, ah * 0.21, 0); door.translate(0, 0, 0.55); b.add(frame, door, { matrix: m });
}
// Minaret: tapered shaft with balconies at given fractions, topped by a chhatri.
export function minaret(b, mat, x, z, y0, h, { r0 = 3.4, r1 = 2.7, balconies = [0.33, 0.66, 0.92], lean = 0, cap = 'chhatri', capMat = mat } = {}) {
  const m = new THREE.Matrix4().makeTranslation(x, y0, z).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-z, 0, x).normalize(), lean));
  b.add(mat, new THREE.CylinderGeometry(r1, r0, h, 16).translate(0, h / 2, 0), { matrix: m });
  b.add(mat, new THREE.CylinderGeometry(r0 + 0.6, r0 + 0.8, 2, 16).translate(0, 1, 0), { matrix: m });
  for (const f of balconies) { const y = f * h; const r = r0 + (r1 - r0) * f; b.add(mat, new THREE.CylinderGeometry(r + 1.1, r + 0.2, 1.0, 16).translate(0, y - 0.5, 0), { matrix: m }); b.add(mat, new THREE.CylinderGeometry(r + 1.1, r + 1.1, 0.9, 16, 1, true).translate(0, y + 0.45, 0), { matrix: m }); }
  if (cap === 'chhatri') { const sub = { add: (mat2, g) => b.add(mat2, g, { matrix: m }) }; chhatri(sub, mat, 0, h, 0, { r: r1 * 0.95, colH: 2.8, domeMat: capMat }); }
  else if (cap === 'cone') b.add(capMat, new THREE.ConeGeometry(r1 * 1.1, h * 0.22, 16).translate(0, h + h * 0.11, 0), { matrix: m });
}
