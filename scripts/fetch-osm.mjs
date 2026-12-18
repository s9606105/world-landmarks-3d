// MODULE: fetch-osm
// Purpose: bake OpenStreetMap buildings, roads and water around every landmark into static JSON (public/osm/<id>.json).
// Use case: run in GitHub Actions (workflow "OSM data"); the site never calls Overpass at runtime, so there is no
// third-party runtime dependency and the data is versioned with the code. Data (c) OpenStreetMap contributors, ODbL.
//
// Run: node scripts/fetch-osm.mjs [id ...]      (no ids = all landmarks in src/data/geo.json)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const GEO = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/geo.json'), 'utf8'));
const OUT = path.join(ROOT, 'public/osm');
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const dead = new Set(); // mirrors whose database is broken this run ("open64 ... osm3s"): stop wasting retries on them
const UA = 'world-landmarks-3d-build/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Metres per degree at a latitude (WGS84 series), so the local frame is accurate to centimetres over 1 km.
 * @param {number} lat degrees
 * @return {{mx:number, mz:number}} metres per degree of longitude (east) and latitude (north)
 * Time: O(1) / Space: O(1)
 */
function metresPerDeg(lat) {
  const p = lat * Math.PI / 180;
  return { mz: 111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p), mx: 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) };
}

/**
 * POST one Overpass query, rotating endpoints with backoff (the public servers rate-limit with 429/504).
 * @param {string} q Overpass QL
 * @return {Promise<object>} parsed JSON
 * Time: O(network) / Space: O(response)
 */
async function overpass(q) {
  let last;
  for (let attempt = 0; attempt < 8; attempt++) {
    const live = ENDPOINTS.filter((u) => !dead.has(u)); if (!live.length) throw last || new Error('no Overpass endpoint left');
    const url = live[attempt % live.length];
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(200000) });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) { const j = JSON.parse(text); if (!j.remark || !/error|timed out|out of memory/i.test(j.remark)) return j; last = new Error(`${url} remark: ${j.remark}`); }
      else {
        const msg = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        if (/No such file or directory/.test(msg)) dead.add(url); // Edge case: mirror answers 200 with a missing database; a 504 "Dispatcher_Client ... timeout" is only overload
        last = new Error(`${url} HTTP ${res.status}: ${msg.slice(-220)}`);
      }
    } catch (e) { last = e; }
    console.warn('  retry', attempt + 1, String(last));
    await sleep(Math.min(30000 * (attempt + 1), 150000)); // Why: overpass-api.de sheds load with 502/504; short retries just queue again
  }
  throw last;
}

/** Douglas-Peucker on a closed or open ring of [x,z]. Time: O(n log n) avg / Space: O(n) */
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let dmax = 0, idx = -1;
    const [ax, az] = pts[a], [bx, bz] = pts[b], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    // closed rings start and end on the same point: measure distance to that point, not to a zero-length line
    for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - az) : Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L; if (d > dmax) { dmax = d; idx = i; } }
    if (dmax > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; s += x1 * z2 - x2 * z1; } return s / 2; };
const centroid = (p) => { let a = 0, cx = 0, cz = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; const c = x1 * z2 - x2 * z1; a += c; cx += (x1 + x2) * c; cz += (z1 + z2) * c; } return a ? [cx / (3 * a), cz / (3 * a)] : p[0]; };
// principal axis (degrees from east, counter-clockwise) of a polygon's vertices: used to check that a scene is aligned with OSM
const axisDeg = (p) => { const [mx, mz] = centroid(p); let xx = 0, zz = 0, xz = 0; for (const [x, z] of p) { xx += (x - mx) ** 2; zz += (z - mz) ** 2; xz += (x - mx) * (z - mz); } return 0.5 * Math.atan2(2 * xz, xx - zz) * 180 / Math.PI; };

/** Parse an OSM length ("12", "12 m", "40'", "12.5;14") to metres, or null. */
function len(v) {
  if (v == null) return null; const s = String(v).split(';')[0].trim();
  const ft = s.match(/^([\d.]+)\s*(ft|')/); if (ft) return +ft[1] * 0.3048;
  const m = s.match(/^([\d.]+)/); return m ? +m[1] : null;
}

/** Join member ways of a multipolygon into closed outer rings (ways may be split and reversed). */
function joinRings(ways) {
  const segs = ways.map((w) => w.slice()); const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    for (let guard = 0; guard < 1000 && !(ring.length > 3 && ring[0].lat === ring.at(-1).lat && ring[0].lon === ring.at(-1).lon); guard++) {
      const end = ring.at(-1); const i = segs.findIndex((s) => (s[0].lat === end.lat && s[0].lon === end.lon) || (s.at(-1).lat === end.lat && s.at(-1).lon === end.lon));
      if (i < 0) break; const s = segs.splice(i, 1)[0]; ring = ring.concat((s[0].lat === end.lat && s[0].lon === end.lon ? s : s.reverse()).slice(1));
    }
    if (ring.length > 3) rings.push(ring);
  }
  return rings;
}

const ROAD_W = { motorway: 16, trunk: 14, primary: 13, secondary: 11, tertiary: 9, unclassified: 7, residential: 7, living_street: 6, service: 4.5, pedestrian: 6, footway: 2.5, path: 2, cycleway: 2.5, steps: 2.5, track: 3.5, motorway_link: 8, trunk_link: 8, primary_link: 8, secondary_link: 7, tertiary_link: 7 };

async function bake(id) {
  const g = GEO[id]; const R = g.radius || 1000;
  // two smaller queries instead of one: dense centres (Paris) ran the shared servers out of memory in one go
  const qb = `[out:json][timeout:180][maxsize:1073741824];
(
  way["building"](around:${R + 100},${g.lat},${g.lng});
  relation["building"]["type"="multipolygon"](around:${R + 100},${g.lat},${g.lng});
);
out geom tags;`;
  const q = `[out:json][timeout:180][maxsize:1073741824];
(
  way["highway"](around:${R},${g.lat},${g.lng});
  way["natural"="water"](around:${R + 300},${g.lat},${g.lng});
  relation["natural"="water"](around:${R + 300},${g.lat},${g.lng});
  way["waterway"="riverbank"](around:${R + 300},${g.lat},${g.lng});
  way["leisure"~"^(park|garden)$"](around:${R},${g.lat},${g.lng});
${['name', 'name:en', 'name:zh', 'name:ja', 'name:ko'].map((k) => `  nwr["${k}"~"${g.name.replace(/"/g, '\\"')}",i](around:700,${g.lat},${g.lng});`).join('\n')}
);
out geom tags;`;
  const data = { elements: [...(await overpass(qb)).elements, ...(await overpass(q)).elements] };
  const { mx, mz } = metresPerDeg(g.lat);
  const P = (n) => [(n.lon - g.lng) * mx, (n.lat - g.lat) * mz];
  const nameRe = new RegExp(g.name, 'i');
  const out = { id, lat: g.lat, lng: g.lng, radius: R, attribution: '© OpenStreetMap contributors (ODbL)', fetched: new Date().toISOString().slice(0, 10), anchor: null, b: [], r: [], w: [], p: [] };
  const anchors = [];
  const q1 = (v) => Math.round(v * 10) / 10;
  for (const el of data.elements) {
    const t = el.tags || {};
    let rings = [];
    if (el.type === 'way' && el.geometry) rings = [el.geometry];
    else if (el.type === 'relation' && el.members) rings = joinRings(el.members.filter((m) => m.role !== 'inner' && m.geometry).map((m) => m.geometry));
    const nm = t.name || t['name:en'] || '';
    const named = ['name', 'name:en', 'name:zh', 'name:ja', 'name:ko'].some((k) => t[k] && nameRe.test(t[k]));
    if (named) {
      if (el.type === 'node') anchors.push({ name: nm, area: 0, c: P(el), tags: t });
      for (const r of rings) { const p = r.map(P); if (p.length > 3) anchors.push({ name: nm, area: Math.abs(area(p)), c: centroid(p), axis: axisDeg(p), tags: t }); }
    }
    if (t.highway && el.type === 'way' && el.geometry) {
      const w = len(t.width) || ROAD_W[t.highway]; if (!w) continue;
      const p = simplify(el.geometry.map(P), 0.5); out.r.push([t.highway, q1(w), t.bridge ? 1 : t.tunnel ? -1 : 0, p.flatMap(([x, z]) => [q1(x), q1(z)])]);
      continue;
    }
    const isWater = t.natural === 'water' || t.waterway === 'riverbank', isPark = t.leisure === 'park' || t.leisure === 'garden';
    for (const r of rings) {
      let p = r.map(P); if (p.length < 4) continue; p = simplify(p, isWater ? 1.5 : 0.25); if (p.at(-1)[0] === p[0][0] && p.at(-1)[1] === p[0][1]) p.pop();
      const a = area(p); if (Math.abs(a) < 6) continue; if (a < 0) p.reverse(); // store counter-clockwise (seen from +y, x east, z north)
      const flat = p.flatMap(([x, z]) => [q1(x), q1(z)]);
      if (isWater) { out.w.push(flat); continue; }
      if (isPark) { out.p.push(flat); continue; }
      if (!t.building) continue;
      const lv = len(t['building:levels']), mlv = len(t['building:min_level']);
      out.b.push({ p: flat, h: len(t.height) ?? null, mh: len(t.min_height) ?? (mlv != null ? q1(mlv * 3.2) : 0), lv: lv ?? null, t: t.building, rs: t['roof:shape'] || undefined, c: t['building:colour'] || undefined, m: t['building:material'] || undefined, n: named ? 1 : undefined });
    }
  }
  // Why: a name match can be a railway, road or route that merely mentions the landmark (Stonehenge matched a
  // military railway 1.4 km away); only accept places/buildings within 600 m of the reference point.
  const bad = (t) => t.railway || t.highway || t.route || t.public_transport || t.aeroway || t.boundary;
  for (let i = anchors.length - 1; i >= 0; i--) { const a = anchors[i]; if (bad(a.tags) || Math.hypot(a.c[0], a.c[1]) > 600) anchors.splice(i, 1); }
  anchors.sort((a, b) => b.area - a.area);
  if (anchors.length) { const a = anchors[0]; out.anchor = { name: a.name, x: q1(a.c[0]), z: q1(a.c[1]), area: Math.round(a.area), axis: a.axis != null ? Math.round(a.axis * 10) / 10 : null }; }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(out));
  console.log(`${id}: ${out.b.length} buildings, ${out.r.length} roads, ${out.w.length} water, ${out.p.length} parks; anchor ${out.anchor ? `${out.anchor.name} @ (${out.anchor.x}, ${out.anchor.z}) area ${out.anchor.area} axis ${out.anchor.axis}` : 'NOT FOUND'}`);
}

const args = process.argv.slice(2), missing = args.includes('--missing');
let ids = args.filter((a) => !a.startsWith('-') && !a.startsWith('_'));
if (!ids.length) ids = Object.keys(GEO).filter((k) => !k.startsWith('_'));
if (missing) ids = ids.filter((id) => !fs.existsSync(path.join(OUT, id + '.json'))); // resumable: Overpass is slow, runs time out
console.log(`baking ${ids.length} landmark(s): ${ids.join(' ')}`);
let failed = 0;
for (const id of ids) {
  try { await bake(id); } catch (e) { failed++; console.error(`${id}: FAILED ${e}`); }
  await sleep(4000); // be polite to the shared Overpass servers
}
if (failed) { console.error(`${failed} landmark(s) failed`); process.exitCode = 1; }
