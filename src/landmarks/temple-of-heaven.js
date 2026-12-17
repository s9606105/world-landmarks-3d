// Temple of Heaven, Beijing — Hall of Prayer for Good Harvests (Qiniandian, 1420, rebuilt 1890).
// Round hall 32.7 m across, triple-eaved conical roof of blue glazed tiles, gilt finial, 38 m to the top,
// standing on the three-tier white marble Altar of Prayer (~6 m). Inside its walled court: Gate of Prayer to the
// south, east/west annex halls; the Danbi (Vermilion Steps) bridge runs south through the cypress forest.
import * as THREE from 'three';
import { Builder, lathe } from '../lib/geo.js';
import * as M from '../lib/mat.js';
import { roundRoof, dougongRing, roundTier, balustradeLine, palette, hall, compoundWall } from '../lib/china.js';
import { terrain, trees, scatter } from '../lib/env.js';
import { floodlit } from '../lib/lattice.js';

export async function build() {
  const g = new THREE.Group(); const b = new Builder();
  const P = palette({ tile: '#1c3870' });
  const green = palette({ tile: '#2f6b3c', ridge: 0x234a2c });
  floodlit(P.red, '#ffb070', 0.35); floodlit(P.marble, '#ffe8c8', 0.25);

  // ---- Altar of Prayer: three round tiers, 2 m each, with stairways on 4 sides (south one triple)
  const tiers = [[34, 0], [28.5, 2], [23.5, 4]]; const yTop = 6;
  for (const [r, y] of tiers) roundTier(b, P, { r, y, h: 2, posts: Math.round(r * 2.4) });
  for (const [ang, triple] of [[-Math.PI / 2, true], [Math.PI / 2, false], [0, false], [Math.PI, false]]) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let t = 0; t < 3; t++) {
      const r1 = tiers[t][0], y0 = tiers[t][1]; const len = 5.5; const W = triple ? 13 : 6;
      for (let s = 0; s < 8; s++) {
        const gS = new THREE.BoxGeometry(W, (s + 1) * 0.25, len * (1 - s / 8)); gS.translate(0, (s + 1) * 0.125 + y0, r1 + len * (1 - s / 8) / 2 - 0.3);
        gS.rotateY(Math.PI / 2 - ang); b.add(P.marble, gS);
      }
      if (triple) { // carved dragon-phoenix ramp in the middle (as a sloped slab)
        const ramp = new THREE.BoxGeometry(3.2, 0.3, Math.hypot(len, 2)); ramp.rotateX(Math.atan2(2, len)); ramp.translate(0, y0 + 1.05, r1 + len / 2 - 0.3); ramp.rotateY(Math.PI / 2 - ang); b.add(M.marble('#dedad0'), ramp);
      }
      for (const sx of [-1, 1]) {
        const off = W / 2 + 0.1; const px = -sa * off * sx, pz = ca * off * sx;
        balustradeLine(b, P.marble, ca * (r1 - 0.3) + px, sa * (r1 - 0.3) + pz, ca * (r1 + len - 0.3) + px, sa * (r1 + len - 0.3) + pz, y0 + 2, y0);
      }
    }
  }
  // ---- the hall
  const R0 = 16.4; // outer column ring radius
  const ys = yTop + 0.6;
  b.add(P.marble, lathe([[0, yTop], [R0 + 2.4, yTop], [R0 + 2.4, ys], [0, ys]], 96));
  // 12 outer columns + continuous lattice door wall between them (24 bays of gilt-mullioned doors)
  const H1 = 7.6;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.add(P.red, new THREE.CylinderGeometry(0.42, 0.46, H1, 16).translate(Math.cos(a) * R0, ys + H1 / 2, Math.sin(a) * R0)); }
  b.add(P.redDoor, lathe([[0, ys], [R0 - 0.35, ys], [R0 - 0.35, ys + H1], [0, ys + H1]], 96));
  // gilt lattice: horizontal rails and vertical mullions on the door wall
  for (const yy of [0.6, 2.4, 4.6, 6.3]) b.add(P.gilt, new THREE.TorusGeometry(R0 - 0.3, 0.06, 4, 128).rotateX(Math.PI / 2).translate(0, ys + yy, 0));
  { const ms = []; for (let i = 0; i < 24 * 6; i++) { const a = (i + 0.5) / 144 * Math.PI * 2; ms.push(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (R0 - 0.3), ys + 3.4, Math.sin(a) * (R0 - 0.3))); } b.inst(P.gilt, new THREE.BoxGeometry(0.06, 5.6, 0.06), ms); }
  // painted beam bands + gold trim + bracket ring
  const yb = ys + H1;
  b.add(P.beam, lathe([[0, yb], [R0 + 0.5, yb], [R0 + 0.5, yb + 1.1], [0, yb + 1.1]], 96));
  b.add(P.beamB, lathe([[0, yb + 1.1], [R0 + 0.65, yb + 1.1], [R0 + 0.65, yb + 1.5], [0, yb + 1.5]], 96));
  b.add(P.gilt, new THREE.TorusGeometry(R0 + 0.52, 0.06, 4, 128).rotateX(Math.PI / 2).translate(0, yb + 0.55, 0));
  dougongRing(b, P.beam, { r: R0 + 0.8, y: yb + 1.5, n: 72, h: 1.2 });
  // lower eave
  const y1 = yb + 2.6;
  roundRoof(b, P, { rE: R0 + 4.6, rT: 12.6, y: y1, h: 4.6, pow: 1.5, thick: 0.6 });
  // second drum with clerestory lattice windows
  const R1 = 12.1, y2 = y1 + 3.9, H2 = 4.6;
  b.add(P.red, lathe([[0, y2], [R1, y2], [R1, y2 + H2], [0, y2 + H2]], 96));
  b.add(P.redDoor, lathe([[0, y2 + 0.9], [R1 + 0.06, y2 + 0.9], [R1 + 0.06, y2 + 2.6], [0, y2 + 2.6]], 96));
  { const ms = []; for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 2; ms.push(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (R1 + 0.1), y2 + 1.75, Math.sin(a) * (R1 + 0.1))); } b.inst(P.gilt, new THREE.BoxGeometry(0.05, 1.7, 0.05), ms); }
  b.add(P.beam, lathe([[0, y2 + H2 - 1.4], [R1 + 0.4, y2 + H2 - 1.4], [R1 + 0.4, y2 + H2 - 0.4], [0, y2 + H2 - 0.4]], 96));
  dougongRing(b, P.beam, { r: R1 + 0.6, y: y2 + H2 - 0.4, n: 56, h: 1.0 });
  // middle eave
  const y3 = y2 + H2 + 0.6;
  roundRoof(b, P, { rE: R1 + 3.9, rT: 8.6, y: y3, h: 3.9, pow: 1.5, thick: 0.55 });
  // top drum
  const R2 = 8.2, y4 = y3 + 3.3, H3 = 4.2;
  b.add(P.red, lathe([[0, y4], [R2, y4], [R2, y4 + H3], [0, y4 + H3]], 80));
  b.add(P.redDoor, lathe([[0, y4 + 0.8], [R2 + 0.06, y4 + 0.8], [R2 + 0.06, y4 + 2.4], [0, y4 + 2.4]], 80));
  { const ms = []; for (let i = 0; i < 110; i++) { const a = i / 110 * Math.PI * 2; ms.push(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (R2 + 0.1), y4 + 1.6, Math.sin(a) * (R2 + 0.1))); } b.inst(P.gilt, new THREE.BoxGeometry(0.05, 1.6, 0.05), ms); }
  b.add(P.beam, lathe([[0, y4 + H3 - 1.3], [R2 + 0.4, y4 + H3 - 1.3], [R2 + 0.4, y4 + H3 - 0.3], [0, y4 + H3 - 0.3]], 80));
  dougongRing(b, P.beam, { r: R2 + 0.6, y: y4 + H3 - 0.3, n: 40, h: 0.9 });
  // top roof up to the finial
  const y5 = y4 + H3 + 0.5; const topY = 38.2 - 3.0;
  roundRoof(b, P, { rE: R2 + 3.6, rT: 0.6, y: y5, h: topY - y5, pow: 1.35, thick: 0.5 });
  // gilt finial (bao ding): drum, bulb, spire
  b.add(P.gilt, lathe([[0, topY - 0.3], [0.9, topY - 0.3], [1.1, topY + 0.1], [0.7, topY + 0.4], [1.15, topY + 1.0], [1.2, topY + 1.5], [0.9, topY + 2.1], [0.35, topY + 2.4], [0.25, topY + 2.8], [0.05, topY + 3.1], [0, topY + 3.1]], 32));
  // eave fascia trim in gold for the three roofs
  b.finish({ group: g });

  // ---- courtyard: walls 190 x 165, Gate of Prayer (south, z<0), annex halls east & west
  const b2 = new Builder();
  const cw = 95, cn = 92, cs = -92;
  compoundWall(b2, P, [[-cw, cs], [cw, cs], [cw, cn], [-cw, cn]], { h: 4.8, t: 1.8, gaps: [{ seg: 0, at: cw, w: 34 }] });
  hall(b2, P, { w: 32, d: 13.5, z: cs + 2, base: 2.6, colH: 6.2, bays: 5, roofH: 6.5, gable: false });
  for (const s of [-1, 1]) hall(b2, green, { w: 40, d: 11, x: s * 62, z: 8, base: 1.2, colH: 5, bays: 9, roofH: 4.6, gable: true, rotY: Math.PI / 2 });
  // Hall of Imperial Heaven (Huangqiandian) behind, north
  compoundWall(b2, P, [[-40, cn], [40, cn], [40, cn + 55], [-40, cn + 55]], { h: 4.2, t: 1.6, gaps: [{ seg: 0, at: 40, w: 14 }] });
  hall(b2, P, { w: 30, d: 14, z: cn + 32, base: 2.2, colH: 6, bays: 7, roofH: 6.2 });
  // paving in the courtyard + central sacred way
  b2.box(M.ground('paving'), 2 * cw - 2, 0.12, cn - cs - 2, 0, -0.08, 0);
  b2.box(M.stone({ color: '#b8b2a6', seed: 4 }), 10, 0.16, cn - cs, 0, -0.06, 0);
  // Danbi bridge: 30 m wide raised walkway running south 360 m, slightly ramped
  b2.box(M.ground('paving'), 30, 0.3, 360, 0, -0.2, cs - 190);
  b2.box(M.stone({ color: '#b8b2a6', seed: 5 }), 6, 0.1, 360, 0, -0.06 - 0.5, cs - 190);
  b2.finish({ group: g });

  // ---- park: flat lawn with dense ancient cypress groves; city glimpsed far away
  g.add(terrain({ size: 2600, seg: 96, heightFn: (x, z) => (Math.abs(x) < cw + 1 && z > cs - 1 && z < cn + 56 && (z < cn + 1 || Math.abs(x) < 41)) || (Math.abs(x) < 16 && z < cs && z > cs - 372) ? -0.3 : -0.2, layers: { low: 'lawn', mid: 'dirt', rockSlope: 0.9 } }));
  const outside = (x, z) => !(Math.abs(x) < cw + 8 && z > cs - 8 && z < cn + 62) && !(Math.abs(x) < 22 && z < cs);
  g.add(trees(scatter(1800, { r0: 100, r1: 900, seed: 41, test: outside, y: -0.2 }), { kind: 'conifer', scale: 1.15, color: 0x2e4a2c }));
  g.add(trees(scatter(500, { r0: 100, r1: 900, seed: 42, test: outside, y: -0.2 }), { kind: 'broadleaf', scale: 1.2 }));

  return {
    group: g, ground: null,
    camera: { dist: 120, el: 9, az: 140, target: [0, 17, 0], max: 1200 },
    focus: new THREE.Box3(new THREE.Vector3(-34, 0, -34), new THREE.Vector3(34, 38, 34)),
    shadowRadius: 130, fogDensity: 1 / 1800, personAt: [3, yTop, -20],
  };
}
