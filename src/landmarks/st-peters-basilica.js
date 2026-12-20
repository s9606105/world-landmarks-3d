// St. Peter's Basilica (1506–1626) and Bernini's St. Peter's Square (1656–1667), Vatican City.
// Facade (Maderno): 114.7 m wide, 45.5 m tall + 5.7 m statues of Christ, John the Baptist and 11 apostles; giant Corinthian
// order (8 columns + 4 pilasters, 27 m), central pediment, attic, two clocks. Michelangelo's dome: drum with 16 coupled
// buttress columns and 16 windows, outer shell ~42 m across on a 59 m drum, 16 ribs, 3 rows of lucarnes, lantern; cross at
// 136.57 m. Two minor (Vignola) domes. Square: oval 240 m wide with 4-row Tuscan colonnades (284 columns, 140 statues),
// Egyptian obelisk 25.5 m (41 m with base and cross) in the middle, two fountains (Maderno 1613, Bernini 1677).
// Authoring frame: the facade faces east (+x) toward the obelisk and Via della Conciliazione.
import * as THREE from 'three';
import { Builder, lathe, loft, merge, rectPoly } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { floodlit } from '../lib/lattice.js';
import { column, colonnade, pediment } from '../lib/classic.js';
import { trees, rowPoints } from '../lib/env.js';
import { rng } from '../lib/noise.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder(); const R = rng(4127);
  const trav = floodlit(M.stone({ color: '#f0e2c2', bw: 3.2, bh: 1.3, cols: 3, mortar: 0.0025, weather: 0.12, seed: 11 }), 0xffe8c0, 0.6);
  const travD = floodlit(M.plaster('#d8cdb5'), 0xffe8c0, 0.5);
  const lead = floodlit(M.plain(0x8c8f8c, { roughness: 0.75, metalness: 0.12 }), 0xd8e2f0, 0.35);
  const dark = M.plain(0x2a2620, { roughness: 0.8 });
  const glassD = M.plain(0x1c2228, { roughness: 0.3 });
  const goldM = floodlit(M.gold('#d9b552'), 0xffd88a, 0.6);
  const pave = M.ground('paving', { c0: '#9a948a', c1: '#aaa497', c2: '#827c72' });

  // ---------- facade (x = 0, facing +x), 114.7 × 45.5 m ----------
  const W = 114.7, FH = 45.5, FD = 12;
  b.box(trav, FD, FH - 6, W, -FD / 2, 0, 0); // main mass
  b.box(trav, 3, 2.2, W + 2, 0.3, 27.5, 0); // entablature
  b.box(trav, 4, 1.4, W + 3, 0.6, 29.7, 0); // cornice
  b.box(trav, FD, 10.5, W - 12, -FD / 2, 31, 0); // attic
  b.box(trav, 3, 1.2, W - 10, 0.2, 41.5, 0);
  b.box(travD, 2, 2.6, W - 10, -0.2, 42.7, 0); // balustrade band
  // giant order: 8 columns in front of the central five bays, 4 pilasters beyond; r 1.5 m, 27 m
  const colG = column({ r: 1.5, h: 27.5, order: 'corinthian', seg: 32 });
  const zc = [-28.5, -20.5, -12.5, -4.5, 4.5, 12.5, 20.5, 28.5];
  colonnade(b, trav, colG, zc.map((z) => [2.2, 0, z]));
  for (const z of [-50, -38, 38, 50]) b.box(trav, 1.2, 27.5, 3.2, 0.4, 0, z);
  // central pediment over the middle four columns
  pediment(b, trav, { w: 30, h: 7, depth: 4, x: 1.8, y: 31.3, z: 0, rotY: Math.PI / 2, cornice: 0.9 });
  b.box(trav, 4, 3.5, 30, 1.8, 27.8, 0);
  // doors (5) and windows: benediction loggia and attic windows
  for (const z of [-25, -12.5, 0, 12.5, 25]) { b.box(dark, 0.4, 10, 5.4, 0.15, 0, z); b.box(dark, 0.4, 5, 3.6, 0.15, 15, z); b.box(trav, 0.9, 0.8, 5.2, 0.4, 20.4, z); }
  for (const z of [-44, 44]) { b.box(dark, 0.4, 9, 5, 0.15, 0, z); b.box(dark, 0.4, 4.6, 3.4, 0.15, 14, z); }
  for (let i = 0; i < 9; i++) { const z = -40 + i * 10; b.box(dark, 0.4, 3.2, 3, 0.2, 34.5, z); }
  // clocks on the end bays (Valadier, 1790)
  for (const s of [-1, 1]) {
    b.box(trav, 10, 14, 12, -2, 30.5, s * 51.5);
    b.add(trav, new THREE.SphereGeometry(6.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(-2, 44.5, s * 51.5));
    b.add(goldM, new THREE.CylinderGeometry(2.4, 2.4, 0.4, 40).rotateZ(Math.PI / 2).translate(3.2, 36.5, s * 51.5));
    b.add(dark, new THREE.BoxGeometry(0.2, 1.8, 0.18).translate(3.45, 37.2, s * 51.5));
  }
  // 13 statues on the balustrade (Christ in the middle, 5.7 m)
  const saint = statueGeom(5.7);
  const sm = []; for (let i = 0; i < 13; i++) { const z = -42 + i * 7; const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + (R() - 0.5) * 0.3).setPosition(-0.2, 45.3, z); sm.push(m); }
  b.inst(travD, saint, sm);
  b.add(goldM, new THREE.BoxGeometry(0.3, 2.2, 0.3).translate(-0.2, 51.9, 0));

  // ---------- Maderno nave (x −12 … −85) and Michelangelo's Greek cross (centre x −135) ----------
  b.box(trav, 80, 40, 64, -52, 0, 0);
  b.add(lead, barrel(80, 32, 9, -52, 40, 0));
  for (const s of [-1, 1]) b.box(trav, 70, 30, 16, -48, 0, s * 39); // aisles & side chapels
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(lead, new THREE.SphereGeometry(5.5, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(-24 - i * 22, 30, s * 39));
  const DX = -135; // dome centre
  // cross arms with apses (north, south, west) and the solid square core; 46 m with attic
  const H = 40, AR = 20, L = 8; b.box(trav, 2 * H, 46, 2 * H, DX, 0, 0);
  for (const [ax, az] of [[0, 1], [0, -1], [-1, 0]]) {
    const ex = DX + ax * (H + L), ez = az * (H + L); const base = ax ? Math.PI : (az > 0 ? Math.PI / 2 : -Math.PI / 2);
    b.box(trav, ax ? L + 1 : 2 * AR, 46, az ? L + 1 : 2 * AR, DX + ax * (H + L / 2), 0, az * (H + L / 2));
    const apse = new THREE.CylinderGeometry(AR, AR, 46, 48, 1, false, 0, Math.PI).translate(0, 23, 0);
    apse.rotateY(ax ? Math.PI : (az > 0 ? -Math.PI / 2 : Math.PI / 2)); apse.translate(ex, 0, ez); b.add(trav, apse);
    // giant pilasters around the apse
    for (let k = 0; k <= 8; k++) { const a = base + (k / 8 - 0.5) * Math.PI; const x = ex + Math.cos(a) * (AR + 0.6), z = ez + Math.sin(a) * (AR + 0.6); b.add(travD, new THREE.BoxGeometry(2.4, 33, 2.4).rotateY(-a).translate(x, 16.5, z)); }
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const a = base + ((k + 0.5) / 4 - 0.5) * Math.PI; b.add(dark, new THREE.BoxGeometry(0.4, r ? 3.5 : 8, 3).rotateY(-a).translate(ex + Math.cos(a) * (AR + 0.1), r ? 38 : 18, ez + Math.sin(a) * (AR + 0.1))); }
    const half = new THREE.SphereGeometry(AR, 32, 10, 0, Math.PI, 0, Math.PI / 2).scale(1, 0.45, 1);
    half.rotateY(ax ? -Math.PI / 2 : (az > 0 ? 0 : Math.PI)); half.translate(ex, 45.8, ez); b.add(lead, half);
    // pitched lead roof over each arm
    const arm = barrel(L + H, 2 * AR, 8, 0, 0, 0); if (az) arm.rotateY(Math.PI / 2); arm.translate(DX + ax * (L + H) / 2, 46, az * (L + H) / 2); b.add(lead, arm);
  }
  b.box(trav, 2 * H, 3.2, 2 * H, DX, 45.8, 0);
  // minor (Vignola) domes over the Gregorian and Clementine chapels
  for (const s of [-1, 1]) minorDome(b, { trav, lead, goldM, dark }, DX + 30, s * 30, 48.8);

  // ---------- Michelangelo's dome ----------
  const y0 = 49; // drum base on the roof platform
  b.add(trav, new THREE.CylinderGeometry(30.5, 31.5, 4, 64).translate(DX, y0 + 2, 0)); // podium
  b.add(trav, new THREE.CylinderGeometry(26.5, 26.5, 18, 64).translate(DX, y0 + 4 + 9, 0)); // drum
  const pair = column({ r: 0.95, h: 14, order: 'corinthian', seg: 20 });
  const pm = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (const d of [-0.055, 0.055]) { const aa = a + d; pm.push(new THREE.Matrix4().makeTranslation(DX + Math.cos(aa) * 29.3, y0 + 4, Math.sin(aa) * 29.3)); } }
  b.inst(trav, pair, pm);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const buttress = new THREE.BoxGeometry(4.6, 15, 6.4).translate(28, y0 + 11.5, 0).rotateY(-a); buttress.translate(DX, 0, 0); b.add(trav, buttress);
    const ent = new THREE.BoxGeometry(6, 2.6, 7.4).translate(28.6, y0 + 19.3, 0).rotateY(-a); ent.translate(DX, 0, 0); b.add(trav, ent);
    const wa = a + Math.PI / 16; const win = new THREE.BoxGeometry(0.5, 7, 3.4).translate(26.6, y0 + 9.5, 0).rotateY(-wa); win.translate(DX, 0, 0); b.add(dark, win);
    const tym = new THREE.BoxGeometry(1.4, 1, 4.6).translate(26.9, y0 + 14.2, 0).rotateY(-wa); tym.translate(DX, 0, 0); b.add(trav, tym); }
  b.add(trav, new THREE.CylinderGeometry(29.6, 29.6, 2.6, 64).translate(DX, y0 + 21.9, 0)); // drum cornice
  b.add(trav, new THREE.CylinderGeometry(25.2, 25.8, 6.5, 64).translate(DX, y0 + 23.2 + 3.2, 0)); // attic with garlands
  b.add(trav, new THREE.CylinderGeometry(26.2, 26.2, 0.9, 64).translate(DX, y0 + 29.6, 0));
  // outer shell: raised (ogival) profile, base r 24.6 at y 79, oculus r 6.2 at y 116.5
  const yb = y0 + 30, yt = 116.5, rb = 24.6, rt = 6.2;
  const prof = []; for (let i = 0; i <= 28; i++) { const t = i / 28; const a = t * Math.PI / 2; prof.push([rt + (rb - rt) * Math.cos(a) ** 1.15, yb + (yt - yb) * Math.pow(Math.sin(a), 0.92)]); }
  b.add(lead, lathe(prof, 96).translate(DX, 0, 0));
  // 16 ribs with lucarnes in three tiers
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2; const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; const aa = t * Math.PI / 2; pts.push(new THREE.Vector3(rt + (rb - rt) * Math.cos(aa) ** 1.15 + 0.45, yb + (yt - yb) * Math.pow(Math.sin(aa), 0.92) + 0.25, 0)); }
    const rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.75, 5).scale(1, 1, 1.6).rotateY(-a); rib.translate(DX, 0, 0); b.add(trav, rib);
    const wa = a + Math.PI / 16;
    for (const [t, s] of [[0.16, 1], [0.45, 0.8], [0.7, 0.6]]) {
      const aa = t * Math.PI / 2; const rr = rt + (rb - rt) * Math.cos(aa) ** 1.15, yy = yb + (yt - yb) * Math.pow(Math.sin(aa), 0.92);
      const d = new THREE.BoxGeometry(2.4 * s, 2.8 * s, 2.2 * s).translate(rr - 0.2, yy + 0.6 * s, 0).rotateY(-wa); d.translate(DX, 0, 0); b.add(trav, d);
      const dw = new THREE.BoxGeometry(0.3, 1.6 * s, 1.1 * s).translate(rr + 0.95 * s, yy + 0.6 * s, 0).rotateY(-wa); dw.translate(DX, 0, 0); b.add(dark, dw);
      const cap = new THREE.ConeGeometry(1.7 * s, 1.2 * s, 4).rotateY(Math.PI / 4).scale(1, 1, 0.9).translate(rr - 0.2, yy + 2.6 * s, 0).rotateY(-wa); cap.translate(DX, 0, 0); b.add(lead, cap);
    }
  }
  // lantern: 16 coupled columns, cupola, ball and cross (136.57 m)
  b.add(trav, new THREE.CylinderGeometry(6.8, 7.2, 1.4, 48).translate(DX, yt + 0.4, 0));
  b.add(trav, new THREE.CylinderGeometry(4.4, 4.4, 8.6, 32).translate(DX, yt + 5.4, 0));
  const lcol = column({ r: 0.32, h: 7.2, order: 'corinthian', seg: 12 });
  const lm = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (const d of [-0.09, 0.09]) lm.push(new THREE.Matrix4().makeTranslation(DX + Math.cos(a + d) * 5.6, yt + 1.1, Math.sin(a + d) * 5.6)); }
  b.inst(trav, lcol, lm);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const bt = new THREE.BoxGeometry(1.6, 7.2, 1).translate(5.1, yt + 4.7, 0).rotateY(-a); bt.translate(DX, 0, 0); b.add(trav, bt); }
  b.add(trav, new THREE.CylinderGeometry(6.3, 6.3, 1.4, 48).translate(DX, yt + 9, 0));
  b.add(lead, lathe([[6.0, yt + 9.6], [5.2, yt + 11.5], [3.4, yt + 13.6], [1.3, yt + 14.6], [0.9, yt + 15.4], [0.01, yt + 15.6]], 48).translate(DX, 0, 0));
  b.add(goldM, new THREE.SphereGeometry(1.25, 24, 16).translate(DX, yt + 16.6, 0));
  b.add(goldM, new THREE.BoxGeometry(0.35, 3.0, 0.35).translate(DX, yt + 18.9, 0)); // top of cross 136.6
  b.add(goldM, new THREE.BoxGeometry(0.35, 0.35, 1.7).translate(DX, yt + 19.5, 0));

  // ---------- St. Peter's Square ----------
  const OX = 200; // obelisk
  b.add(pave, new THREE.CylinderGeometry(1, 1, 0.3, 96).scale(110, 1, 130).translate(OX, 0.05, 0), { scale: 0.4 });
  b.box(pave, 105, 0.6, 110, 52, 0, 0); // piazza retta, rises toward the steps
  for (let i = 0; i < 5; i++) b.box(trav, 3, 0.6 + i * 0.6, 70 - i * 4, 15 - i * 3, 0, 0); // steps
  // travertine radial stripes on the oval paving
  const stripe = M.plain(0xd8d1c2, { roughness: 0.9 });
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const st = new THREE.BoxGeometry(100, 0.06, 0.9).translate(52, 0, 0).rotateY(a).scale(1, 1, 1); st.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 1.15)); st.translate(OX, 0.22, 0); b.add(stripe, st); }
  b.add(stripe, new THREE.TorusGeometry(10, 0.5, 4, 48).rotateX(Math.PI / 2).translate(OX, 0.22, 0));
  // obelisk (25.5 m shaft) on lion pedestal, bronze cross: 41 m total
  b.box(trav, 7.2, 1.4, 7.2, OX, 0, 0); b.box(trav, 5.6, 5.8, 5.6, OX, 1.4, 0); b.box(trav, 6.4, 0.8, 6.4, OX, 7.2, 0);
  const red = M.stone({ color: '#b88a6e', bw: 3, bh: 3, cols: 1, mortar: 0.0, weather: 0.35, seed: 3 });
  b.add(red, loft([{ y: 8, poly: rectPoly(2.7, 2.7) }, { y: 31.5, poly: rectPoly(1.75, 1.75) }, { y: 33.5, poly: rectPoly(0.05, 0.05) }], { caps: 'bottom' }));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; b.add(M.patina('#4b5a4f'), new THREE.SphereGeometry(0.75, 12, 8).scale(1.4, 0.9, 1).translate(OX + Math.cos(a) * 1.8, 8.3, Math.sin(a) * 1.8)); }
  b.add(M.patina('#4b5a4f'), new THREE.SphereGeometry(0.9, 16, 12).translate(OX, 33.8, 0));
  b.add(M.patina('#4b5a4f'), new THREE.BoxGeometry(0.4, 5.6, 0.4).translate(OX, 37.2, 0)); b.add(M.patina('#4b5a4f'), new THREE.BoxGeometry(0.4, 0.4, 2.6).translate(OX, 38.6, 0));
  // two fountains on the long axis (north and south of the obelisk)
  for (const s of [-1, 1]) fountain(b, { trav, travD }, OX, s * 66);
  // Bernini's colonnades: two arcs of 4 rows (r 98…115 on the oval), 16 m Tuscan columns, entablature + balustrade + statues
  const tus = column({ r: 0.78, h: 16, order: 'tuscan', seg: 18 });
  const cm = []; const stat = []; const statG = statueGeom(3.1);
  const A0 = 0.55, A1 = Math.PI - 0.55; // arcs open toward the east (+x) and join the corridors to the west
  for (const s of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const n = 18 + row * 2; const rr = 1 + row * 0.055;
      for (let i = 0; i < n; i++) { const t = A0 + (A1 - A0) * i / (n - 1); cm.push(new THREE.Matrix4().makeTranslation(OX + Math.cos(t) * 92 * rr, 0.3, s * Math.sin(t) * 112 * rr)); }
    }
    // roof slab, entablature, balustrade
    const ring = []; for (let i = 0; i <= 40; i++) { const t = A0 + (A1 - A0) * i / 40; ring.push(t); }
    const inner = ring.map((t) => [OX + Math.cos(t) * 90.5, s * Math.sin(t) * 110.2]); const outer = ring.slice().reverse().map((t) => [OX + Math.cos(t) * 92 * 1.185, s * Math.sin(t) * 112 * 1.185]);
    const poly = inner.concat(outer); const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const [h0, h1, mat] of [[16.2, 19.4, trav], [19.4, 19.9, trav], [19.9, 21.5, travD]]) { const e = new THREE.ExtrudeGeometry(shape, { depth: h1 - h0, bevelEnabled: false, curveSegments: 1 }); e.rotateX(-Math.PI / 2); e.translate(0, h0, 0); b.add(mat, e); }
    for (let i = 0; i < 70; i++) { const t = A0 + (A1 - A0) * (i + 0.5) / 70; stat.push(new THREE.Matrix4().makeRotationY(-s * t + (s > 0 ? Math.PI / 2 : -Math.PI / 2)).setPosition(OX + Math.cos(t) * 92 * 1.09, 21.4, s * Math.sin(t) * 112 * 1.09)); }
    // end pavilions (temple fronts) at the east ends
    const tx = OX + Math.cos(A0) * 92 * 1.09, tz = s * Math.sin(A0) * 112 * 1.09;
    b.box(trav, 10, 21, 24, tx, 0, tz, -s * 0.5); pediment(b, trav, { w: 12, h: 3.6, depth: 2, x: tx + 5.3, y: 21.4, z: tz, rotY: Math.PI / 2, cornice: 0.5 });
    // straight corridors (Braccio di Costantino / Carlo Magno) toward the facade
    b.box(trav, 108, 18, 12, 68, 0, s * 60); b.box(lead, 108, 2.2, 12.6, 68, 18, s * 60);
  }
  b.inst(trav, tus, cm); b.inst(travD, statG, stat);
  b.finish({ group: g });
  g.add(trees(rowPoints(-330, -150, -240, 180, 16), { kind: 'broadleaf', scale: 1.6 }));
  g.add(trees(rowPoints(-300, -170, -180, -170, 16), { kind: 'broadleaf', scale: 1.5 }));
  return {
    group: g, ground: { kind: 'paving', tint: 0xd8d2c8 },
    camera: { dist: 400, el: 9, az: 74, target: [-70, 52, 0], max: 5000, portrait: { dist: 520, el: 10, az: 76, target: [-70, 58, 0] } },
    focus: new THREE.Box3(new THREE.Vector3(-200, 0, -70), new THREE.Vector3(5, 137, 70)), shadowRadius: 420, fogDensity: 1 / 4200, personAt: [120, 0.35, 8],
  };
}

// A barrel/pitched roof along x: length L, width w, rise h, at (x, y, z).
function barrel(L, w, h, x, y, z) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); for (let i = 0; i <= 12; i++) { const t = i / 12; s.lineTo(-w / 2 + w * t, Math.sin(t * Math.PI) * h); } s.lineTo(-w / 2, 0);
  const e = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); e.translate(0, 0, -L / 2); e.rotateY(Math.PI / 2); e.translate(x, y - 0.2, z); return e;
}
function minorDome(b, m, x, z, y) {
  b.add(m.trav, new THREE.CylinderGeometry(9.5, 9.5, 2, 24, 1).rotateY(Math.PI / 8).translate(x, y + 1, z));
  b.add(m.trav, new THREE.CylinderGeometry(8.2, 8.2, 8, 32).translate(x, y + 6, z));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; b.add(m.trav, new THREE.BoxGeometry(1.3, 8, 1.3).translate(x + Math.cos(a) * 8.6, y + 6, z + Math.sin(a) * 8.6)); b.add(m.dark, new THREE.BoxGeometry(0.4, 3.6, 1.6).rotateY(-a - Math.PI / 8).translate(x + Math.cos(a + Math.PI / 8) * 8.2, y + 6, z + Math.sin(a + Math.PI / 8) * 8.2)); }
  b.add(m.lead, lathe([[8.6, y + 10], [7.8, y + 14], [5.6, y + 17.5], [2.2, y + 19.4], [1.6, y + 19.6]], 32).translate(x, 0, z));
  b.add(m.trav, new THREE.CylinderGeometry(1.8, 2, 4, 16).translate(x, y + 21.4, z));
  b.add(m.lead, new THREE.ConeGeometry(2.2, 2.2, 16).translate(x, y + 24.4, z));
  b.add(m.goldM, new THREE.SphereGeometry(0.5, 12, 8).translate(x, y + 25.6, z)); b.add(m.goldM, new THREE.BoxGeometry(0.2, 1.8, 0.2).translate(x, y + 26.8, z));
}
function fountain(b, m, x, z) {
  b.add(m.trav, new THREE.CylinderGeometry(9, 9.4, 0.9, 48).translate(x, 0.45, z));
  b.add(M.plain(0x5c8798, { roughness: 0.15 }), new THREE.CylinderGeometry(8.4, 8.4, 0.2, 48).translate(x, 0.82, z));
  b.add(m.trav, lathe([[1.6, 0.8], [1.2, 2.5], [0.9, 4.2], [4.2, 4.6], [4.3, 5.2], [3.8, 5.3], [0.8, 5.4], [0.7, 6.6], [2.4, 7.0], [2.3, 7.5], [0.4, 7.7], [0.01, 7.7]], 40).translate(x, 0, z));
  b.add(M.glass(0xdff2ff, { opacity: 0.55, roughness: 0.1 }), lathe([[0.25, 7.6], [0.15, 9.2], [0.01, 9.4]], 12).translate(x, 0, z));
}
// Robed figure with raised arm (statue on a plinth), base at y=0.
function statueGeom(h) {
  const s = h / 5.7;
  const body = lathe([[0.9, 0], [0.85, 0.4], [0.7, 0.45], [0.62, 1.8], [0.55, 3.2], [0.6, 3.9], [0.5, 4.3], [0.18, 4.5], [0.3, 4.65], [0.32, 5.0], [0.22, 5.3], [0.01, 5.35]], 10);
  const arm = new THREE.CylinderGeometry(0.11, 0.13, 1.6, 6).rotateZ(-0.7).translate(0.75, 4.1, 0.1);
  return merge([body, arm]).scale(s, s, s);
}
