/**
 * MODULE: qa
 * Purpose: the quality gate. Loads every landmark of the built site in headless Chromium at desktop and phone size
 *          and fails (exit 1) on: console errors, floating parts, OSM buildings that cover the landmark or float/sink,
 *          draw-call / triangle budgets, and screenshots that drift from the committed baselines.
 * Use case: GitHub Actions runs it against `vite preview` before deploying (a failure blocks the deploy);
 *           locally: `npm run build && npx vite preview --port 4173 & node scripts/qa.mjs`.
 *
 * Options: --base URL (default http://localhost:4173/)  --shard i/n  --only id,id  --out dir (default qa-out)  --leak (force the leak check)
 *          --from id (resume)  --no-float  --no-shots  --update (write screenshots as new baselines instead of comparing)
 * Env: CHROME = path to a Chromium binary (default: Playwright's bundled one)
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { floatCheck } from './qa/float-check.js';
import { renderBudget, osmCheck, gpuMemory } from './qa/page-checks.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const BASE = arg('base', 'http://localhost:4173/'); const OUT = path.resolve(arg('out', 'qa-out'));
const UPDATE = !!arg('update', false), FLOAT = !arg('no-float', false), SHOTS = !arg('no-shots', false);
const budgets = JSON.parse(fs.readFileSync(path.join(root, 'qa/budgets.json'), 'utf8'));
const BASEDIR = path.join(root, 'qa/baseline');

// landmark list = the modules on disk with their country from the registry (src/data/landmarks.js), read as text
const reg = fs.readFileSync(path.join(root, 'src/data/landmarks.js'), 'utf8');
let ids = [...reg.matchAll(/id:\s*'([a-z0-9-]+)'[^}]*?c:\s*'([A-Z]{2})'/g)].map((m) => ({ id: m[1], c: m[2] }));
if (!ids.length) ids = [...reg.matchAll(/c:\s*'([A-Z]{2})'[^}]*?id:\s*'([a-z0-9-]+)'/g)].map((m) => ({ id: m[2], c: m[1] }));
ids = ids.filter((l) => fs.existsSync(path.join(root, `src/landmarks/${l.id}.js`)));
const all = ids.slice();
const from = arg('from', ''); if (from) ids = ids.slice(Math.max(0, ids.findIndex((l) => l.id === from)));
const only = arg('only', ''); if (only) ids = ids.filter((l) => only.split(',').includes(l.id));
const shard = arg('shard', ''); if (shard) { const [i, n] = shard.split('/').map(Number); ids = ids.filter((_, k) => k % n === i - 1); }
if (!ids.length) { console.error('qa: no landmarks selected'); process.exit(2); }

const VIEWS = { desktop: { width: 1280, height: 720, isMobile: false }, phone: { width: 390, height: 844, isMobile: true } };

/**
 * Box-average a PNG down to 1/4 size. Baselines are stored at this size (a full set at full size is ~60 MB and
 * every OSM refresh rewrites it), and the comparison only ever looked at 4x4 cells anyway.
 * @param {Buffer} buf PNG @return {Buffer} PNG at 1/4 width and height
 * Time: O(pixels) / Space: O(pixels / 16)
 */
function quarter(buf) {
  const A = PNG.sync.read(buf), S = 4, W = Math.floor(A.width / S), H = Math.floor(A.height / S); const O = new PNG({ width: W, height: H });
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 4; c++) {
    let t = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) t += A.data[((j * S + y) * A.width + i * S + x) * 4 + c];
    O.data[(j * W + i) * 4 + c] = Math.round(t / (S * S));
  }
  return PNG.sync.write(O);
}

/**
 * Compare two quarter-size PNGs: the share of pixels (= 4x4 cells of the full image) whose mean RGB differs by > 24/255.
 * Why: swiftshader output and tiny float differences change single pixels; layout or geometry changes move whole areas.
 * @param {Buffer} a @param {Buffer} b @return {number} fraction 0..1 (1 when sizes differ)
 * Time: O(pixels) / Space: O(1)
 */
function imageDiff(a, b) {
  const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return 1;
  let bad = 0; const n = A.width * A.height;
  for (let k = 0; k < n * 4; k += 4) if ((Math.abs(A.data[k] - B.data[k]) + Math.abs(A.data[k + 1] - B.data[k + 1]) + Math.abs(A.data[k + 2] - B.data[k + 2])) / 3 > 24) bad++;
  return bad / n;
}

const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
let browser = await launch();
const failures = []; const report = [];
const fail = (id, view, msg) => { failures.push(`${id} [${view}] ${msg}`); console.log(`  FAIL ${msg}`); };

for (const { id, c } of ids) {
  for (const [view, vp] of Object.entries(VIEWS)) {
    const t0 = Date.now(); console.log(`${id} [${view}]`);
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.isMobile, hasTouch: vp.isMobile });
    const page = await ctx.newPage(); const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300)));
    // the world map's tiles are a third-party service; the gate checks the 3D scenes
    await page.route(/tiles\.openfreemap\.org/, (r) => r.abort());
    const row = { id, view };
    try {
      await page.goto(`${BASE}?qa#/${c.toLowerCase()}/${id}`, { waitUntil: 'load', timeout: 120000 });
      await page.waitForFunction(() => window.__engine && !window.__engine.loading && window.__engine.current, null, { timeout: 300000 });
      await page.waitForTimeout(1500);
      const real = errors.filter((e) => !/openfreemap|Failed to load resource|net::ERR_/.test(e));
      if (real.length) fail(id, view, 'console errors: ' + real.slice(0, 3).join(' | '));

      const bud = await page.evaluate(renderBudget); row.calls = bud.calls; row.tris = bud.tris;
      const B = { ...budgets[view], ...(budgets.overrides?.[id]?.[view] || {}) };
      if (bud.calls > B.calls) fail(id, view, `draw calls ${bud.calls} > budget ${B.calls}`);
      if (bud.tris > B.tris) fail(id, view, `triangles ${bud.tris} > budget ${B.tris}`);
      if (view === 'phone') {
        const mem = await page.evaluate(gpuMemory); row.mem = mem;
        if (B.memMB && mem.totalMB > B.memMB) fail(id, view, `estimated GPU memory ${mem.totalMB} MB > budget ${B.memMB} MB (textures ${mem.texMB}, geometry ${mem.geoMB}, render targets ${mem.rtMB})`);
        if (B.texMB && mem.texMB > B.texMB) fail(id, view, `texture memory ${mem.texMB} MB > budget ${B.texMB} MB (${mem.textures} textures)`);
      }

      if (view === 'desktop') {
        const o = await page.evaluate(osmCheck); row.osm = o;
        if (o.osm) {
          if (o.intersect) fail(id, view, `OSM buildings cover the landmark at ${o.intersect} probe(s)`);
          if (o.float1) fail(id, view, `OSM walls float > 1 m at ${o.float1}/${o.sampled} corners, e.g. ${JSON.stringify(o.worst)}`);
          if (o.sampled && o.float03 / o.sampled > 0.02) fail(id, view, `OSM walls float > 0.3 m at ${o.float03}/${o.sampled} corners`);
          if (o.sampled && o.sunk / o.sampled > 0.02) fail(id, view, `OSM buildings sunk into the ground at ${o.sunk}/${o.sampled} corners, e.g. ${JSON.stringify(o.sunkAt)}`);
        }
        if (FLOAT) {
          const f = await page.evaluate(floatCheck); row.float = { unreached: f.unreached, clusters: f.clusters?.length };
          if (f.err) fail(id, view, 'float check error: ' + f.err);
          else if (f.clusters?.length) fail(id, view, `${f.clusters.length} floating part(s): ${JSON.stringify(f.clusters.slice(0, 3))}`);
        }
      }

      if (SHOTS) {
        const shot = quarter(await page.locator('#view canvas').first().screenshot({ timeout: 120000 }));
        const rel = `${view}/${id}.png`; fs.mkdirSync(path.join(OUT, view), { recursive: true }); fs.writeFileSync(path.join(OUT, rel), shot);
        const basePath = path.join(BASEDIR, rel);
        if (UPDATE) { fs.mkdirSync(path.dirname(basePath), { recursive: true }); fs.writeFileSync(basePath, shot); row.shot = 'updated'; }
        else if (fs.existsSync(basePath)) {
          const d = imageDiff(fs.readFileSync(basePath), shot); row.shot = +d.toFixed(4);
          if (d > budgets.screenshotMaxDiff) fail(id, view, `screenshot differs from baseline in ${(d * 100).toFixed(1)}% of the image (max ${(budgets.screenshotMaxDiff * 100).toFixed(0)}%)`);
        } else { row.shot = 'no baseline'; console.log('  note: no baseline yet'); }
      }
    } catch (e) { fail(id, view, 'load/check error: ' + String(e.message || e).slice(0, 300)); }
    row.ms = Date.now() - t0; report.push(row); console.log('  ' + JSON.stringify({ calls: row.calls, tris: row.tris, mem: row.mem && row.mem.totalMB, shot: row.shot, float: row.float, osm: row.osm && { i: row.osm.intersect, f: row.osm.float03, s: row.osm.sunk, n: row.osm.sampled } }));
    await ctx.close().catch(() => {});
    // a software-GL crash takes the whole browser down: record the failure above and carry on with a fresh one
    if (!browser.isConnected()) browser = await launch();
  }
}
// Leak check (once, shard 1 or unsharded): browse several heavy scenes in one phone tab and come back; the GPU
// object counts must return to where they were. Why: the iPhone crash on Petronas came partly from every visited
// scene's textures staying on the GPU.
if (arg('leak', false) || (!only && !from && (!shard || shard.startsWith('1/')))) {
  console.log('leak check [phone]');
  const seq = ['petronas-towers', 'tokyo-skytree', 'taipei-101', 'kinkakuji', 'petronas-towers'].filter((x) => all.some((l) => l.id === x));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await page.route(/tiles\.openfreemap\.org/, (r) => r.abort());
  const counts = [];
  try {
    for (const [k, id] of seq.entries()) {
      const c = all.find((l) => l.id === id).c.toLowerCase();
      if (k === 0) await page.goto(`${BASE}?qa#/${c}/${id}`, { waitUntil: 'load', timeout: 120000 }); else await page.evaluate((h) => { location.hash = h; }, `#/${c}/${id}`);
      await page.waitForTimeout(800);
      await page.waitForFunction((id) => window.__engine && !window.__engine.loading && window.__engine.current && location.hash.endsWith(id), id, { timeout: 300000 });
      await page.waitForTimeout(800);
      counts.push(await page.evaluate(() => ({ ...window.__engine.renderer.info.memory })));
    }
    const a = counts[0], z = counts[counts.length - 1]; console.log('  ' + JSON.stringify(counts));
    if (z.textures - a.textures > budgets.leak.textures) fail('leak', 'phone', `textures grew ${a.textures} → ${z.textures} after visiting ${seq.join(' → ')}`);
    if (z.geometries - a.geometries > budgets.leak.geometries) fail('leak', 'phone', `geometries grew ${a.geometries} → ${z.geometries} after visiting ${seq.join(' → ')}`);
  } catch (e) { fail('leak', 'phone', 'load/check error: ' + String(e.message || e).slice(0, 300)); }
  await ctx.close().catch(() => {});
}
// 課本裡的世界 modes (same shard as the leak check): the quiz must offer 4 choices without revealing the answer, and the
// compare view (2–3 full scenes at once) must stay inside the phone memory budget even for the heaviest trio.
if (arg('leak', false) || (!only && !from && (!shard || shard.startsWith('1/')))) {
  for (const route of ['quiz', 'compare/taipei-101,burj-khalifa,eiffel-tower', 'compare/petronas-towers,cn-tower,n-seoul-tower']) {
    console.log(`mode ${route} [phone]`);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    await page.route(/tiles\.openfreemap\.org/, (r) => r.abort());
    try {
      await page.goto(`${BASE}?qa#/${route}`, { waitUntil: 'load', timeout: 120000 });
      await page.waitForFunction(() => window.__engine && !window.__engine.loading && window.__engine.current, null, { timeout: 300000 });
      await page.waitForTimeout(1200);
      const real = errors.filter((e) => !/openfreemap|Failed to load resource|net::ERR_/.test(e)); if (real.length) fail(route, 'phone', 'console errors: ' + real.slice(0, 3).join(' | '));
      if (route === 'quiz') {
        const q = await page.evaluate(() => ({ opts: document.querySelectorAll('#quizOpts button').length, title: document.title, hash: location.hash, info: getComputedStyle(document.getElementById('info')).display }));
        if (q.opts !== 4) fail(route, 'phone', `quiz shows ${q.opts} choices (want 4)`);
        if (q.info !== 'none' || q.hash !== '#/quiz') fail(route, 'phone', `quiz reveals the answer (info ${q.info}, hash ${q.hash})`);
      } else {
        const mem = await page.evaluate(gpuMemory); const B = budgets.phone; console.log('  ' + JSON.stringify(mem));
        if (mem.totalMB > B.memMB) fail(route, 'phone', `estimated GPU memory ${mem.totalMB} MB > budget ${B.memMB} MB`);
      }
    } catch (e) { fail(route, 'phone', 'load/check error: ' + String(e.message || e).slice(0, 300)); }
    await ctx.close().catch(() => {});
  }
}
await browser.close();
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `report${shard ? '-' + shard.replace('/', 'of') : ''}.json`), JSON.stringify({ failures, report }, null, 1));
if (failures.length) { console.log(`\nQA FAILED (${failures.length}):\n` + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
console.log(`\nQA passed: ${ids.length} landmark(s) × ${Object.keys(VIEWS).length} views`);
